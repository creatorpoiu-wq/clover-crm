"use client";

import React, { useState, useRef } from "react";
import { Paperclip, Send, X, Loader2 } from "lucide-react";

interface MessageComposerProps {
  onSend: (text: string, attachmentNames?: string[]) => Promise<void> | void;
  disabled?: boolean;
  isSending?: boolean;
  placeholder?: string;
}

export default function MessageComposer({
  onSend,
  disabled = false,
  isSending = false,
  placeholder = "Write a message or share venue details...",
}: MessageComposerProps) {
  const [text, setText] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setAttachedFiles((prev) => [...prev, ...Array.from(files)].slice(0, 4));
    e.target.value = "";
  };

  const handleRemoveFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if ((!trimmed && attachedFiles.length === 0) || isSending || disabled) return;

    const names = attachedFiles.map((f) => f.name);
    const outgoingText =
      names.length > 0
        ? trimmed
          ? `${trimmed}\n\n[Shared files: ${names.join(", ")}]`
          : `[Shared files: ${names.join(", ")}]`
        : trimmed;

    await onSend(outgoingText, names);
    setText("");
    setAttachedFiles([]);
  };

  const canSubmit = (text.trim().length > 0 || attachedFiles.length > 0) && !isSending && !disabled;

  return (
    <div className="border-t border-[#E6E3DC] bg-white px-4 sm:px-6 py-3.5 shrink-0">
      <div className="max-w-[760px] mx-auto w-full">
        {attachedFiles.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {attachedFiles.map((file, idx) => (
              <span
                key={`${file.name}-${idx}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF9F6] border border-[#E6E3DC] text-xs font-medium text-[#1C1D22]"
              >
                <Paperclip size={11} className="text-[#7C7F87]" />
                <span className="max-w-[160px] truncate">{file.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => handleRemoveFile(idx)}
                  className="text-[#7C7F87] hover:text-[#1C1D22] bg-transparent border-0 p-0 cursor-pointer inline-flex"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 rounded-full bg-[#FAF9F6] border border-[#E6E3DC] focus-within:border-[#1C1D22]/40 focus-within:bg-white px-2 py-1.5 transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSending || disabled}
            aria-label="Attach files"
            title="Attach inspiration, timeline, or venue details"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-[#6B6E76] hover:text-[#1C1D22] hover:bg-[#EFECE6] bg-transparent border-0 cursor-pointer transition-colors shrink-0 disabled:opacity-40"
          >
            <Paperclip size={17} />
          </button>

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholder}
            disabled={isSending || disabled}
            className="flex-1 min-w-0 bg-transparent border-0 focus:outline-none focus:ring-0 px-1.5 py-1.5 text-sm text-[#1C1D22] placeholder:text-[#7C7F87]"
          />

          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 h-9 rounded-full bg-[#1C1D22] hover:bg-[#2C2E36] text-white text-xs sm:text-sm font-medium border-0 cursor-pointer transition-colors shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isSending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Send size={14} />
            )}
            <span className="hidden sm:inline">{isSending ? "Sending" : "Send"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
