"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Edit2,
  Trash2,
  Save,
  X,
  Mail,
  Phone,
  ChevronRight,
  Copy,
  Check,
  MessageSquare,
  MessageCircle,
  FileText,
  Workflow,
  Sparkles,
  Share2,
  Users,
  Globe,
  Tag,
  Plus,
  ArrowUpRight,
} from "lucide-react";
import {
  DirectoryContact,
  SourceIconKey,
  classifyLeadSource,
  formatPhoneDisplay,
  getPackageBadgeClasses,
} from "@/lib/contacts-utils";

interface ContactsDirectoryTableProps {
  contacts: DirectoryContact[];
  packages: any[];
  editingId: number | null;
  editForm: Partial<DirectoryContact>;
  confirmDeleteId: number | null;
  onStartEdit: (contact: DirectoryContact) => void;
  onCancelEdit: () => void;
  onChangeEditForm: (next: Partial<DirectoryContact>) => void;
  onSaveEdit: (contactId: number) => void;
  onDeleteContact: (contactId: number) => void;
  onClearFilters?: () => void;
  hasActiveFilters?: boolean;
}

function SourceIcon({ iconKey }: { iconKey: SourceIconKey }) {
  switch (iconKey) {
    case "form":
      return <FileText size={11} className="shrink-0" aria-hidden="true" />;
    case "funnel":
      return <Workflow size={11} className="shrink-0" aria-hidden="true" />;
    case "ai":
      return <Sparkles size={11} className="shrink-0" aria-hidden="true" />;
    case "social":
      return <Share2 size={11} className="shrink-0" aria-hidden="true" />;
    case "referral":
      return <Users size={11} className="shrink-0" aria-hidden="true" />;
    case "globe":
      return <Globe size={11} className="shrink-0" aria-hidden="true" />;
    default:
      return <Tag size={11} className="shrink-0" aria-hidden="true" />;
  }
}

function getInitials(name?: string | null): string {
  return (name || "?")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const BASE_SOURCE_OPTIONS = [
  "Website",
  "Booking Funnel",
  "Embedded Form",
  "Instagram",
  "Referral",
  "ChatGPT",
  "Other",
];

export default function ContactsDirectoryTable({
  contacts,
  packages,
  editingId,
  editForm,
  confirmDeleteId,
  onStartEdit,
  onCancelEdit,
  onChangeEditForm,
  onSaveEdit,
  onDeleteContact,
  onClearFilters,
  hasActiveFilters = false,
}: ContactsDirectoryTableProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1600);
    } catch {
      // ignore restricted clipboard errors
    }
  };

  const getSourceSelectOptions = (currentSource?: string) => {
    const opts = [...BASE_SOURCE_OPTIONS];
    if (currentSource && !opts.includes(currentSource)) {
      opts.unshift(currentSource);
    }
    return opts;
  };

  return (
    <>
      <span className="sr-only" aria-live="polite">
        {copiedKey ? "Copied to clipboard" : ""}
      </span>

      {/* Desktop Table View (md and up) */}
      <div className="crm-card overflow-hidden hidden md:block">
        <div
          className="table-wrapper overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Contacts directory"
        >
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs">
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th scope="col" className="py-3 px-4">
                  Name
                </th>
                <th scope="col" className="py-3 px-3">
                  Status
                </th>
                <th scope="col" className="py-3 px-3">
                  Email
                </th>
                <th scope="col" className="py-3 px-3">
                  Phone
                </th>
                <th scope="col" className="py-3 px-3">
                  Source
                </th>
                <th scope="col" className="py-3 px-3">
                  Package
                </th>
                <th scope="col" className="py-3 px-4 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {contacts.map((c) => {
                const isEditing = editingId === c.Contact_ID;
                const formattedPhone = formatPhoneDisplay(c.Phone);
                const sourceInfo = classifyLeadSource(c.Lead_Source);
                const emailCopyKey = `email-${c.Contact_ID}`;
                const phoneCopyKey = `phone-${c.Contact_ID}`;

                return (
                  <tr
                    key={c.Contact_ID}
                    className="group hover:bg-slate-50/80 transition-colors"
                  >
                    {/* Name */}
                    <th
                      scope="row"
                      className="py-3 px-4 font-semibold text-left align-middle"
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          value={editForm.Name || ""}
                          onChange={(e) =>
                            onChangeEditForm({
                              ...editForm,
                              Name: e.target.value,
                            })
                          }
                          className="w-full min-w-[140px]"
                        />
                      ) : (
                        <Link
                          href={`/dashboard/contacts/${c.Contact_ID}`}
                          className="inline-flex items-center gap-2.5 text-slate-900 hover:text-teal-700 transition-colors no-underline max-w-[210px]"
                        >
                          <span className="w-7 h-7 rounded-full bg-[#f4efe9] text-[#6b5443] text-[11px] font-bold inline-flex items-center justify-center shrink-0 border border-[#ebe3da]">
                            {getInitials(c.Name)}
                          </span>
                          <span className="truncate font-semibold text-teal-800 hover:underline">
                            {c.Name || "Unnamed"}
                          </span>
                        </Link>
                      )}
                    </th>

                    {/* Status */}
                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                      {isEditing ? (
                        <select
                          value={editForm.Status || "Lead"}
                          onChange={(e) =>
                            onChangeEditForm({
                              ...editForm,
                              Status: e.target.value,
                            })
                          }
                          className="min-w-[92px]"
                        >
                          <option value="Lead">Lead</option>
                          <option value="Client">Client</option>
                        </select>
                      ) : (
                        <span
                          className={`badge ${
                            c.Status === "Client" ? "badge-green" : ""
                          }`}
                        >
                          {c.Status || "Lead"}
                        </span>
                      )}
                    </td>

                    {/* Email */}
                    <td className="py-3 px-3 align-middle max-w-[230px]">
                      {isEditing ? (
                        <input
                          type="email"
                          value={editForm.Email || ""}
                          onChange={(e) =>
                            onChangeEditForm({
                              ...editForm,
                              Email: e.target.value,
                            })
                          }
                          placeholder="Email address"
                          className="w-full min-w-[160px]"
                        />
                      ) : c.Email ? (
                        <div className="flex items-center gap-1.5 min-w-0">
                          <a
                            href={`mailto:${c.Email}`}
                            className="text-slate-600 hover:text-teal-700 truncate text-xs sm:text-[13px] no-underline"
                            title={c.Email}
                          >
                            {c.Email}
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopy(emailCopyKey, c.Email)}
                            aria-label={`Copy email for ${c.Name}`}
                            title={
                              copiedKey === emailCopyKey ? "Copied" : "Copy email"
                            }
                            className={`p-1 rounded bg-transparent border-0 cursor-pointer shrink-0 transition-opacity ${
                              copiedKey === emailCopyKey
                                ? "text-emerald-600 opacity-100"
                                : "text-slate-400 hover:text-slate-700 opacity-0 group-hover:opacity-100 focus:opacity-100"
                            }`}
                          >
                            {copiedKey === emailCopyKey ? (
                              <Check size={12} />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400 italic">
                          <Mail
                            size={11}
                            className="text-slate-300"
                            aria-hidden="true"
                          />
                          No email
                        </span>
                      )}
                    </td>

                    {/* Phone */}
                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                      {isEditing ? (
                        <input
                          type="tel"
                          value={editForm.Phone || ""}
                          onChange={(e) =>
                            onChangeEditForm({
                              ...editForm,
                              Phone: e.target.value,
                            })
                          }
                          placeholder="Phone number"
                          className="w-full min-w-[130px]"
                        />
                      ) : formattedPhone ? (
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={formattedPhone.telHref}
                            className="text-slate-600 hover:text-teal-700 tabular-nums text-xs sm:text-[13px] no-underline"
                            title={`Call ${formattedPhone.raw}`}
                          >
                            {formattedPhone.display}
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(phoneCopyKey, formattedPhone.raw)
                            }
                            aria-label={`Copy phone for ${c.Name}`}
                            title={
                              copiedKey === phoneCopyKey
                                ? "Copied"
                                : "Copy raw phone"
                            }
                            className={`p-1 rounded bg-transparent border-0 cursor-pointer transition-opacity ${
                              copiedKey === phoneCopyKey
                                ? "text-emerald-600 opacity-100"
                                : "text-slate-400 hover:text-slate-700 opacity-0 group-hover:opacity-100 focus:opacity-100"
                            }`}
                          >
                            {copiedKey === phoneCopyKey ? (
                              <Check size={12} />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                          {formattedPhone.whatsappHref && (
                            <a
                              href={formattedPhone.whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`WhatsApp ${c.Name}`}
                              title="Message on WhatsApp"
                              className="p-1 rounded text-emerald-600 hover:bg-emerald-50 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                            >
                              <MessageCircle size={12} />
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400 italic">
                          <Phone
                            size={11}
                            className="text-slate-300"
                            aria-hidden="true"
                          />
                          No phone
                        </span>
                      )}
                    </td>

                    {/* Source */}
                    <td className="py-3 px-3 align-middle max-w-[200px]">
                      {isEditing ? (
                        <select
                          value={editForm.Lead_Source || "Website"}
                          onChange={(e) =>
                            onChangeEditForm({
                              ...editForm,
                              Lead_Source: e.target.value,
                            })
                          }
                          className="w-full min-w-[130px]"
                        >
                          {getSourceSelectOptions(editForm.Lead_Source).map(
                            (opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            )
                          )}
                        </select>
                      ) : (
                        <span
                          title={sourceInfo.label}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border max-w-full ${sourceInfo.badgeClass}`}
                        >
                          <SourceIcon iconKey={sourceInfo.iconKey} />
                          <span className="truncate">{sourceInfo.label}</span>
                        </span>
                      )}
                    </td>

                    {/* Package */}
                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                      {isEditing ? (
                        <select
                          value={editForm.Package_ID || ""}
                          onChange={(e) =>
                            onChangeEditForm({
                              ...editForm,
                              Package_ID: parseInt(e.target.value, 10) || null,
                            })
                          }
                          className="min-w-[125px]"
                        >
                          <option value="">No Package</option>
                          {packages.map((pkg) => (
                            <option key={pkg.Package_ID} value={pkg.Package_ID}>
                              {pkg.Name}
                            </option>
                          ))}
                        </select>
                      ) : c.Package_Name ? (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide border ${getPackageBadgeClasses(
                            c.Package_Name
                          )}`}
                        >
                          {c.Package_Name}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onStartEdit(c)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-teal-700 bg-transparent border border-dashed border-slate-200 hover:border-teal-300 px-2 py-0.5 rounded-full cursor-pointer transition-colors"
                          title="Assign a package"
                        >
                          <Plus size={11} aria-hidden="true" />
                          <span>Assign</span>
                        </button>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right align-middle whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 justify-end">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={onCancelEdit}
                              className="btn btn-outline px-2.5 min-h-[32px]"
                              aria-label="Cancel edit"
                            >
                              <X size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onSaveEdit(c.Contact_ID)}
                              className="btn btn-primary px-2.5 min-h-[32px]"
                              aria-label="Save contact"
                            >
                              <Save size={14} />
                            </button>
                          </>
                        ) : (
                          <>
                            <Link
                              href={`/dashboard/hub?contactId=${c.Contact_ID}`}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-50 border border-transparent hover:border-teal-200/80 transition-colors"
                              aria-label={`Open ${c.Name} in Inbox and Hub`}
                              title="Open in Inbox & Hub"
                            >
                              <MessageSquare size={14} />
                            </Link>
                            <Link
                              href={`/dashboard/contacts/${c.Contact_ID}`}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors"
                              aria-label={`View profile for ${c.Name}`}
                              title="View Contact Profile"
                            >
                              <ArrowUpRight size={14} />
                            </Link>
                            <button
                              type="button"
                              onClick={() => onStartEdit(c)}
                              className="btn btn-outline px-2.5 min-h-[32px]"
                              aria-label={`Edit ${c.Name}`}
                              title="Edit contact"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteContact(c.Contact_ID)}
                              className={
                                confirmDeleteId === c.Contact_ID
                                  ? "btn-danger-solid px-2.5 min-h-[32px] text-xs"
                                  : "btn btn-outline px-2.5 min-h-[32px] text-red-600 border-red-200 hover:bg-red-50"
                              }
                              aria-label={`Delete ${c.Name}`}
                              title="Delete contact"
                            >
                              {confirmDeleteId === c.Contact_ID ? (
                                "Confirm?"
                              ) : (
                                <Trash2 size={14} />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {contacts.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-sm text-slate-500"
                  >
                    <p className="m-0 mb-2">No contacts match your filters.</p>
                    {hasActiveFilters && onClearFilters && (
                      <button
                        type="button"
                        onClick={onClearFilters}
                        className="text-xs font-semibold text-teal-700 hover:underline bg-transparent border-0 cursor-pointer"
                      >
                        Reset filters
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card List View (below md) */}
      <div className="md:hidden space-y-2.5">
        {contacts.length > 0 ? (
          contacts.map((c) => {
            const isEditing = editingId === c.Contact_ID;
            const formattedPhone = formatPhoneDisplay(c.Phone);
            const sourceInfo = classifyLeadSource(c.Lead_Source);

            return (
              <div key={c.Contact_ID} className="crm-card p-4 space-y-3 min-w-0">
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="form-group">
                      <label className="form-label">Name</label>
                      <input
                        type="text"
                        value={editForm.Name || ""}
                        onChange={(e) =>
                          onChangeEditForm({ ...editForm, Name: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Email</label>
                      <input
                        type="email"
                        value={editForm.Email || ""}
                        onChange={(e) =>
                          onChangeEditForm({
                            ...editForm,
                            Email: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Phone</label>
                      <input
                        type="tel"
                        value={editForm.Phone || ""}
                        onChange={(e) =>
                          onChangeEditForm({
                            ...editForm,
                            Phone: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="form-group">
                        <label className="form-label">Status</label>
                        <select
                          value={editForm.Status || "Lead"}
                          onChange={(e) =>
                            onChangeEditForm({
                              ...editForm,
                              Status: e.target.value,
                            })
                          }
                        >
                          <option value="Lead">Lead</option>
                          <option value="Client">Client</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Source</label>
                        <select
                          value={editForm.Lead_Source || "Website"}
                          onChange={(e) =>
                            onChangeEditForm({
                              ...editForm,
                              Lead_Source: e.target.value,
                            })
                          }
                        >
                          {getSourceSelectOptions(editForm.Lead_Source).map(
                            (opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Package</label>
                      <select
                        value={editForm.Package_ID || ""}
                        onChange={(e) =>
                          onChangeEditForm({
                            ...editForm,
                            Package_ID: parseInt(e.target.value, 10) || null,
                          })
                        }
                      >
                        <option value="">No Package</option>
                        {packages.map((pkg) => (
                          <option key={pkg.Package_ID} value={pkg.Package_ID}>
                            {pkg.Name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={onCancelEdit}
                        className="btn-cancel"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => onSaveEdit(c.Contact_ID)}
                        className="btn-save"
                      >
                        <Save size={14} /> Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <Link
                        href={`/dashboard/contacts/${c.Contact_ID}`}
                        className="min-w-0 flex-1 group no-underline"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-[#f4efe9] text-[#6b5443] text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                            {getInitials(c.Name)}
                          </span>
                          <span className="text-[15px] font-semibold text-slate-900 group-hover:text-teal-700 truncate">
                            {c.Name || "Unnamed"}
                          </span>
                          <ChevronRight
                            size={15}
                            className="text-slate-400 shrink-0"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span
                            className={`badge ${
                              c.Status === "Client" ? "badge-green" : ""
                            }`}
                          >
                            {c.Status || "Lead"}
                          </span>

                          {c.Package_Name ? (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${getPackageBadgeClasses(
                                c.Package_Name
                              )}`}
                            >
                              {c.Package_Name}
                            </span>
                          ) : null}

                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border max-w-full ${sourceInfo.badgeClass}`}
                          >
                            <SourceIcon iconKey={sourceInfo.iconKey} />
                            <span className="truncate max-w-[160px]">
                              {sourceInfo.label}
                            </span>
                          </span>
                        </div>
                      </Link>

                      <div className="flex items-center gap-1 shrink-0">
                        <Link
                          href={`/dashboard/hub?contactId=${c.Contact_ID}`}
                          aria-label={`Open ${c.Name} in Inbox and Hub`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-md text-teal-700 hover:bg-teal-50 border border-teal-200/80"
                        >
                          <MessageSquare size={14} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => onStartEdit(c)}
                          aria-label={`Edit ${c.Name}`}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-500 hover:bg-slate-100 bg-transparent border border-slate-200 cursor-pointer"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteContact(c.Contact_ID)}
                          aria-label={`Delete ${c.Name}`}
                          className={`inline-flex items-center justify-center h-8 rounded-md border cursor-pointer text-xs font-semibold ${
                            confirmDeleteId === c.Contact_ID
                              ? "px-2 bg-red-600 text-white border-red-600"
                              : "w-8 text-red-600 bg-transparent border-red-200 hover:bg-red-50"
                          }`}
                        >
                          {confirmDeleteId === c.Contact_ID ? (
                            "Delete?"
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2.5 border-t border-slate-100 text-xs">
                      {c.Email ? (
                        <a
                          href={`mailto:${c.Email}`}
                          className="inline-flex items-center gap-1.5 text-slate-600 hover:text-teal-700 truncate max-w-full no-underline"
                        >
                          <Mail
                            size={12}
                            className="shrink-0 text-slate-400"
                          />
                          <span className="truncate">{c.Email}</span>
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400 italic">
                          <Mail size={12} className="text-slate-300" />
                          No email
                        </span>
                      )}

                      {formattedPhone ? (
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={formattedPhone.telHref}
                            className="inline-flex items-center gap-1.5 text-slate-600 hover:text-teal-700 tabular-nums no-underline"
                          >
                            <Phone
                              size={12}
                              className="shrink-0 text-slate-400"
                            />
                            <span>{formattedPhone.display}</span>
                          </a>
                          {formattedPhone.whatsappHref && (
                            <a
                              href={formattedPhone.whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold no-underline"
                            >
                              <MessageCircle size={11} />
                              WhatsApp
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400 italic">
                          <Phone size={12} className="text-slate-300" />
                          No phone
                        </span>
                      )}

                      {!c.Package_Name && (
                        <button
                          type="button"
                          onClick={() => onStartEdit(c)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 bg-transparent border-0 p-0 cursor-pointer ml-auto"
                        >
                          <Plus size={11} />
                          Assign package
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })
        ) : (
          <div className="crm-card p-8 text-center text-sm text-slate-500">
            <p className="m-0 mb-2">No contacts match your filters.</p>
            {hasActiveFilters && onClearFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="text-xs font-semibold text-teal-700 hover:underline bg-transparent border-0 cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
