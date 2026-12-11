"use client";

import React, { useState } from "react";
import {
  Edit2,
  Copy,
  Check,
  MessageCircle,
  Mail,
  Phone,
  Building2,
  MapPin,
  Tag,
  StickyNote,
  Plus,
} from "lucide-react";

export interface ContactProfile {
  Contact_ID: number;
  Name: string;
  Email: string;
  Phone: string;
  Lead_Source: string;
  Company?: string;
  Address?: string;
  Notes?: string;
  Status?: string;
}

interface ContactInfoSidebarProps {
  contact: ContactProfile;
  resolvedLeadSource?: string | null;
  isEditingInfo: boolean;
  editForm: Partial<ContactProfile>;
  isSaving: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onChangeEditForm: (next: Partial<ContactProfile>) => void;
  onOpenNoteModal: () => void;
}

function getInitials(name: string): string {
  return (name || "?")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}

export default function ContactInfoSidebar({
  contact,
  resolvedLeadSource,
  isEditingInfo,
  editForm,
  isSaving,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onChangeEditForm,
  onOpenNoteModal,
}: ContactInfoSidebarProps) {
  const [copiedField, setCopiedField] = useState<"email" | "phone" | null>(null);

  const handleCopy = async (field: "email" | "phone", value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 1800);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopiedField(field);
      setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 1800);
    }
  };

  const whatsappDigits = (contact.Phone || "").replace(/[^0-9]/g, "");
  const displayLeadSource = resolvedLeadSource || contact.Lead_Source || "";

  return (
    <aside
      aria-labelledby="contact-info-heading"
      className="rounded-xl bg-white border border-[#efede7] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#f0efe9] pb-3 mb-5">
        <h2
          id="contact-info-heading"
          className="text-base font-semibold text-slate-900 m-0"
        >
          Contact Info
        </h2>
        {!isEditingInfo ? (
          <button
            type="button"
            onClick={onStartEdit}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold text-[#4da685] hover:bg-emerald-50 bg-transparent border-0 cursor-pointer transition-colors"
            title="Edit Contact Info"
            aria-label="Edit contact info"
          >
            <Edit2 size={14} />
            <span>Edit</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-500 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSaveEdit}
              disabled={isSaving}
              className="px-3 py-1 rounded-md text-xs font-semibold text-white bg-[#4da685] hover:bg-[#3f8f71] border-0 cursor-pointer disabled:opacity-60"
            >
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>
        )}
      </div>

      {/* Screen reader live region for copy confirmations */}
      <span className="sr-only" aria-live="polite">
        {copiedField === "email"
          ? "Email copied to clipboard"
          : copiedField === "phone"
          ? "Phone number copied to clipboard"
          : ""}
      </span>

      {/* Avatar & Identity */}
      <div className="flex items-center gap-3.5 mb-5 min-w-0">
        <div className="w-12 h-12 rounded-full bg-[#f9eee5] text-[#6b5443] font-bold text-sm flex items-center justify-center shrink-0 border border-[#f0dfd1]">
          {getInitials(contact.Name)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sm text-slate-900 truncate">
            {contact.Name}
          </div>
          <div className="text-xs text-slate-400 truncate mt-0.5">
            {contact.Email || "No email provided"}
          </div>
        </div>
      </div>

      {/* Prominent Quick Outreach Row (WhatsApp + Email) */}
      {!isEditingInfo && (whatsappDigits || contact.Email) && (
        <div className="flex flex-wrap gap-2 mb-5 pb-5 border-b border-[#f0efe9]">
          {whatsappDigits && (
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#e8f8ee] hover:bg-[#d8f3e3] text-[#15803d] border border-[#bbf0cf] text-xs font-semibold no-underline transition-colors"
              title="Send WhatsApp Message"
            >
              <MessageCircle size={14} aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          )}
          {contact.Email && (
            <a
              href={`mailto:${contact.Email}`}
              className="flex-1 min-w-[110px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#faf9f6] hover:bg-slate-100 text-slate-700 border border-[#e6e3dc] text-xs font-semibold no-underline transition-colors"
            >
              <Mail size={14} className="text-slate-500" aria-hidden="true" />
              <span>Email</span>
            </a>
          )}
        </div>
      )}

      {/* Structured Field Rows */}
      <div className="space-y-4 text-sm">
        {/* Email */}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            <Mail size={11} aria-hidden="true" />
            <span>Email</span>
          </div>
          {isEditingInfo ? (
            <input
              type="email"
              value={editForm.Email || ""}
              onChange={(e) =>
                onChangeEditForm({ ...editForm, Email: e.target.value })
              }
              className="w-full px-2.5 py-1.5 text-sm border border-[#e5e3db] rounded-lg focus:outline-none focus:border-[#4da685]"
            />
          ) : contact.Email ? (
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="text-slate-900 font-medium truncate text-sm">
                {contact.Email}
              </span>
              <button
                type="button"
                onClick={() => handleCopy("email", contact.Email)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border shrink-0 cursor-pointer transition-colors ${
                  copiedField === "email"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 border-slate-200"
                }`}
                aria-label="Copy email address"
                title="Copy email"
              >
                {copiedField === "email" ? (
                  <>
                    <Check size={11} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={11} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-400 italic">Not provided</span>
          )}
        </div>

        {/* Phone */}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            <Phone size={11} aria-hidden="true" />
            <span>Phone</span>
          </div>
          {isEditingInfo ? (
            <input
              type="tel"
              value={editForm.Phone || ""}
              onChange={(e) =>
                onChangeEditForm({ ...editForm, Phone: e.target.value })
              }
              className="w-full px-2.5 py-1.5 text-sm border border-[#e5e3db] rounded-lg focus:outline-none focus:border-[#4da685]"
            />
          ) : contact.Phone ? (
            <div className="flex items-center justify-between gap-2 min-w-0">
              <a
                href={`tel:${contact.Phone}`}
                className="text-slate-900 hover:text-[#4da685] font-medium truncate text-sm no-underline"
              >
                {contact.Phone}
              </a>
              <button
                type="button"
                onClick={() => handleCopy("phone", contact.Phone)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border shrink-0 cursor-pointer transition-colors ${
                  copiedField === "phone"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 border-slate-200"
                }`}
                aria-label="Copy phone number"
                title="Copy phone"
              >
                {copiedField === "phone" ? (
                  <>
                    <Check size={11} />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={11} />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-400 italic">Not provided</span>
          )}
        </div>

        {/* Status & Lead Source */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Status
            </div>
            {isEditingInfo ? (
              <select
                value={editForm.Status || "Lead"}
                onChange={(e) =>
                  onChangeEditForm({ ...editForm, Status: e.target.value })
                }
                className="w-full px-2 py-1.5 text-sm border border-[#e5e3db] rounded-lg bg-white focus:outline-none focus:border-[#4da685]"
              >
                <option value="Lead">Lead</option>
                <option value="Client">Client</option>
              </select>
            ) : (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                  contact.Status === "Client"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {contact.Status || "Lead"}
              </span>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              <Tag size={10} aria-hidden="true" />
              <span>Lead Source</span>
            </div>
            <div className="text-xs font-medium text-slate-800 truncate">
              {displayLeadSource || "Direct"}
            </div>
          </div>
        </div>

        {/* Company */}
        <div className="pt-3 border-t border-[#f0efe9] min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            <Building2 size={11} aria-hidden="true" />
            <span>Company</span>
          </div>
          {isEditingInfo ? (
            <input
              type="text"
              placeholder="Add company..."
              value={editForm.Company || ""}
              onChange={(e) =>
                onChangeEditForm({ ...editForm, Company: e.target.value })
              }
              className="w-full px-2.5 py-1.5 text-sm border border-[#e5e3db] rounded-lg focus:outline-none focus:border-[#4da685]"
            />
          ) : contact.Company ? (
            <div className="text-slate-800 text-sm break-words">
              {contact.Company}
            </div>
          ) : (
            <button
              type="button"
              onClick={onStartEdit}
              className="text-xs text-slate-400 hover:text-[#4da685] bg-transparent border-0 p-0 cursor-pointer transition-colors"
            >
              + Add company
            </button>
          )}
        </div>

        {/* Address */}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            <MapPin size={11} aria-hidden="true" />
            <span>Address</span>
          </div>
          {isEditingInfo ? (
            <input
              type="text"
              placeholder="Add address..."
              value={editForm.Address || ""}
              onChange={(e) =>
                onChangeEditForm({ ...editForm, Address: e.target.value })
              }
              className="w-full px-2.5 py-1.5 text-sm border border-[#e5e3db] rounded-lg focus:outline-none focus:border-[#4da685]"
            />
          ) : contact.Address ? (
            <div className="text-slate-800 text-sm break-words">
              {contact.Address}
            </div>
          ) : (
            <button
              type="button"
              onClick={onStartEdit}
              className="text-xs text-slate-400 hover:text-[#4da685] bg-transparent border-0 p-0 cursor-pointer transition-colors"
            >
              + Add address
            </button>
          )}
        </div>

        {/* Note */}
        <div className="pt-3 border-t border-[#f0efe9] min-w-0">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <StickyNote size={11} aria-hidden="true" />
              <span>Note</span>
            </div>
            <button
              type="button"
              onClick={onOpenNoteModal}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#4da685] hover:text-[#358567] bg-transparent border-0 p-0 cursor-pointer transition-colors"
            >
              <Plus size={12} />
              <span>Add Note</span>
            </button>
          </div>
          {contact.Notes ? (
            <div className="rounded-lg bg-[#faf9f6] border border-[#efede7] px-3 py-2.5 text-xs text-slate-600 leading-relaxed whitespace-pre-wrap break-words">
              {contact.Notes}
            </div>
          ) : (
            <p className="text-xs text-slate-400 m-0">
              No internal notes yet.
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
