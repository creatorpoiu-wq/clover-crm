"use client";

import { useState, useRef } from "react";
import { Upload, FileText, Trash2, ExternalLink, Loader2, FolderHeart } from "lucide-react";

export interface PortalClientFile {
  id: string;
  name: string;
  category: string;
  url: string;
  size: number;
  mimeType: string;
  uploadedBy?: string;
  uploadedAt?: string;
}

const CATEGORIES = [
  "Moodboard",
  "Venue Floorplan",
  "Family Shot List",
  "Timeline",
  "Other",
];

function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function PortalClientFilesSection({
  inquiryId,
  pin,
  clientName,
  initialFiles = [],
  onFilesUpdated,
}: {
  inquiryId: string | number;
  pin?: string | null;
  clientName?: string;
  initialFiles?: PortalClientFile[];
  onFilesUpdated?: (files: PortalClientFile[]) => void;
}) {
  const [files, setFiles] = useState<PortalClientFile[]>(initialFiles);
  const [category, setCategory] = useState("Moodboard");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError("File exceeds 15MB limit.");
      return;
    }

    setError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("inquiryId", String(inquiryId));
      fd.append("category", category);
      if (pin) fd.append("pin", pin);
      if (clientName) fd.append("uploadedBy", clientName);

      const res = await fetch("/api/portal/files", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Upload failed");
        return;
      }
      setFiles(data.files || []);
      onFilesUpdated?.(data.files || []);
    } catch {
      setError("Network error while uploading file.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleDelete = async (fileId: string) => {
    const qs = new URLSearchParams({
      inquiryId: String(inquiryId),
      fileId,
      ...(pin ? { pin } : {}),
    });
    const res = await fetch(`/api/portal/files?${qs.toString()}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setFiles(data.files || []);
      onFilesUpdated?.(data.files || []);
    }
  };

  return (
    <div className="bg-white border border-[#E6E3DC] rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#7C7F87]">
            <FolderHeart size={14} className="text-[#3F624D]" />
            Share With Your Studio
          </div>
          <h3 className="text-base font-semibold text-[#1C1D22] m-0 mt-1">
            Moodboards, Floorplans &amp; Shot Lists
          </h3>
          <p className="text-xs text-[#6B6E76] m-0 mt-0.5">
            Upload inspiration boards, venue layouts, or family photo lists (up to 15MB each).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="File category"
            className="px-3 py-2 rounded-lg border border-[#E6E3DC] bg-[#FAF9F6] text-xs font-medium text-[#1C1D22] focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            ref={inputRef}
            type="file"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C1D22] hover:bg-black text-white text-xs font-semibold border-0 cursor-pointer disabled:opacity-60"
          >
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            <span>{uploading ? "Uploading..." : "Upload File"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {files.length === 0 ? (
        <div className="bg-[#FAF9F6] border border-dashed border-[#E6E3DC] rounded-xl p-6 text-center text-xs text-[#7C7F87]">
          No files shared yet. Select a category above and click <strong>Upload File</strong> to share inspiration or floorplans.
        </div>
      ) : (
        <div className="space-y-2">
          {files.map((f) => (
            <div
              key={f.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-[#ECE9E2] bg-[#FAF9F6]/70"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-white border border-[#E6E3DC] flex items-center justify-center shrink-0 text-[#3F624D]">
                  <FileText size={16} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#1C1D22] truncate">
                    {f.name}
                  </div>
                  <div className="text-[11px] text-[#7C7F87] flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-[#EEF4F0] text-[#3F624D] font-semibold text-[10px]">
                      {f.category}
                    </span>
                    <span>{formatFileSize(f.size)}</span>
                    {f.uploadedAt && (
                      <span>• {new Date(f.uploadedAt).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={f.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E6E3DC] bg-white hover:bg-stone-50 text-xs font-medium text-[#1C1D22] no-underline"
                >
                  <ExternalLink size={12} /> View
                </a>
                <button
                  type="button"
                  onClick={() => handleDelete(f.id)}
                  aria-label={`Remove ${f.name}`}
                  className="p-1.5 rounded-lg border border-transparent hover:border-red-200 hover:bg-red-50 text-[#7C7F87] hover:text-red-600 bg-transparent cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
