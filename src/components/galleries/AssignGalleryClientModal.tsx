"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { X, UserCheck, ExternalLink, Loader2 } from "lucide-react";
import { GalleryCollectionRecord } from "./GalleryCollectionCard";

interface ContactOption {
  Contact_ID: number;
  Name: string;
  Email?: string;
}

interface AssignGalleryClientModalProps {
  gallery: GalleryCollectionRecord;
  contacts: ContactOption[];
  onClose: () => void;
  onSaved: (updatedClientName: string | null) => void;
}

export default function AssignGalleryClientModal({
  gallery,
  contacts,
  onClose,
  onSaved,
}: AssignGalleryClientModalProps) {
  const [clientName, setClientName] = useState(gallery.Client_Name || "");
  const [selectedContactId, setSelectedContactId] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const match = contacts.find(
      (c) =>
        c.Name?.trim().toLowerCase() ===
        (gallery.Client_Name || "").trim().toLowerCase()
    );
    if (match) setSelectedContactId(String(match.Contact_ID));
  }, [contacts, gallery.Client_Name]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, saving]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    try {
      const cleaned = clientName.trim() || null;
      const res = await fetch(`/api/galleries/${gallery.Gallery_ID}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ Client_Name: cleaned }),
      });
      const data = await res.json();
      if (data.success) {
        onSaved(cleaned);
      } else {
        setErrorMsg(data.error || "Could not update client assignment.");
      }
    } catch {
      setErrorMsg("Network error while saving.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-client-modal-title"
      onClick={() => !saving && onClose()}
    >
      <div
        className="modal-box max-w-[460px] w-full p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="min-w-0">
            <h2
              id="assign-client-modal-title"
              className="text-lg font-extrabold text-slate-900 m-0"
            >
              Assign Client to Gallery
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-0 truncate">
              {gallery.Title}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            disabled={saving}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="assign-gallery-contact-select"
                className="text-xs font-bold text-slate-700 uppercase tracking-wider"
              >
                Choose from Contacts
              </label>
              <Link
                href="/dashboard/contacts"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline no-underline"
              >
                Open Contacts
                <ExternalLink size={10} />
              </Link>
            </div>
            <select
              id="assign-gallery-contact-select"
              value={selectedContactId}
              onChange={(e) => {
                const cid = e.target.value;
                setSelectedContactId(cid);
                const found = contacts.find((c) => String(c.Contact_ID) === cid);
                if (found) setClientName(found.Name);
              }}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white focus:border-teal-600 focus:outline-none text-sm"
            >
              <option value="">-- Select a CRM contact (optional) --</option>
              {contacts.map((c) => (
                <option key={c.Contact_ID} value={c.Contact_ID}>
                  {c.Name}
                  {c.Email ? ` (${c.Email})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="assign-gallery-client-name"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Display Client / Couple Name
            </label>
            <input
              id="assign-gallery-client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Ella & Royle"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
            />
            <p className="text-[11px] text-slate-400 mt-1 mb-0">
              Shown on your gallery card and client delivery header. Leave blank
              to unassign.
            </p>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="btn-outline px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold border-0 cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <UserCheck size={14} />
              )}
              <span>{saving ? "Saving..." : "Save Client"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
