"use client";

import { useState, useEffect } from "react";
import {
  UserPlus,
  Edit2,
  Trash2,
  Save,
  X,
  Search,
  Mail,
  Phone,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";
import { createPortal } from "react-dom";
import NewContactInquiryForm from "@/components/NewContactInquiryForm";

interface Contact {
  Contact_ID: number;
  Name: string;
  Email: string;
  Phone: string;
  Lead_Source: string;
  Package_ID?: number | null;
  Package_Name?: string | null;
  Company?: string;
  Address?: string;
  Status?: string;
}

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  // Edit State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<Partial<Contact>>({});
  const [showNewContactModal, setShowNewContactModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const showFeedback = (text: string, type: "ok" | "err" = "ok") => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 3200);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "true") {
      setShowNewContactModal(true);
      window.history.replaceState({}, "", "/dashboard/contacts");
    }
  }, []);

  useEffect(() => {
    fetch("/api/packages?type=packages")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setPackages(data.packages || []);
      })
      .catch(() => {});
    fetchContacts();
  }, []);

  useEffect(() => {
    if (!showNewContactModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowNewContactModal(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showNewContactModal]);

  const fetchContacts = () => {
    setLoadingContacts(true);
    fetch("/api/contacts", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.contacts) {
          setContacts(data.contacts);
        }
      })
      .finally(() => setLoadingContacts(false));
  };

  const startEdit = (c: Contact) => {
    setEditingId(c.Contact_ID);
    setEditForm({ ...c });
  };

  const saveEdit = async (id: number) => {
    try {
      const payload = {
        id,
        name: editForm.Name,
        email: editForm.Email,
        phone: editForm.Phone,
        leadSource: editForm.Lead_Source,
        packageId: editForm.Package_ID,
        company: editForm.Company,
        address: editForm.Address,
        status: editForm.Status,
      };
      const res = await fetch("/api/contacts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setEditingId(null);
        fetchContacts();
        showFeedback("Contact updated");
      } else {
        const errorData = await res.json();
        showFeedback(errorData.error || "Failed to save contact", "err");
      }
    } catch (err: any) {
      showFeedback(err.message || "Network error", "err");
    }
  };

  const deleteContact = async (id: number) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      setTimeout(() => setConfirmDeleteId(null), 3000);
      return;
    }
    setConfirmDeleteId(null);
    try {
      const res = await fetch(`/api/contacts?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchContacts();
        showFeedback("Contact deleted");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredContacts = contacts.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (c.Name || "").toLowerCase().includes(q) ||
      (c.Email || "").toLowerCase().includes(q) ||
      (c.Phone || "").toLowerCase().includes(q);
    const matchesStatus = statusFilter === "All" || c.Status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="animate-fade-in flex flex-col gap-5 min-w-0">
      {/* Header */}
      <div className="page-header mb-0">
        <div>
          <h1 className="page-title">Contacts</h1>
          <p className="page-subtitle">
            {filteredContacts.length}{" "}
            {filteredContacts.length === 1 ? "contact" : "contacts"} in your directory
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewContactModal(true)}
          className="btn btn-primary shrink-0"
        >
          <UserPlus size={16} aria-hidden="true" />
          New Contact
        </button>
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-lg text-sm font-medium border ${
            feedback.type === "err"
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-teal-50 text-teal-800 border-teal-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Filter Bar */}
      <div className="crm-card p-3.5 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Search by name, email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="sm:w-40 shrink-0"
        >
          <option value="All">All Statuses</option>
          <option value="Lead">Leads</option>
          <option value="Client">Clients</option>
        </select>
      </div>

      {/* Loading */}
      {loadingContacts ? (
        <div className="crm-card p-8 text-center text-sm text-slate-500">
          Loading contacts...
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="crm-card overflow-hidden hidden md:block">
            <div
              className="table-wrapper"
              tabIndex={0}
              role="region"
              aria-label="Contacts directory"
            >
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Email</th>
                    <th className="py-3 px-3">Phone</th>
                    <th className="py-3 px-3">Source</th>
                    <th className="py-3 px-3">Package</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredContacts.map((c) => {
                    const isEditing = editingId === c.Contact_ID;
                    return (
                      <tr
                        key={c.Contact_ID}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3 px-4 font-semibold">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editForm.Name || ""}
                              onChange={(e) =>
                                setEditForm({ ...editForm, Name: e.target.value })
                              }
                            />
                          ) : (
                            <Link
                              href={`/dashboard/contacts/${c.Contact_ID}`}
                              className="text-teal-700 hover:text-teal-800 hover:underline"
                            >
                              {c.Name || "Unnamed"}
                            </Link>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {isEditing ? (
                            <select
                              value={editForm.Status || "Lead"}
                              onChange={(e) =>
                                setEditForm({ ...editForm, Status: e.target.value })
                              }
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
                        <td className="py-3 px-3 text-slate-600">
                          {isEditing ? (
                            <input
                              type="email"
                              value={editForm.Email || ""}
                              onChange={(e) =>
                                setEditForm({ ...editForm, Email: e.target.value })
                              }
                            />
                          ) : (
                            c.Email || <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="tel"
                              value={editForm.Phone || ""}
                              onChange={(e) =>
                                setEditForm({ ...editForm, Phone: e.target.value })
                              }
                            />
                          ) : (
                            c.Phone || <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={editForm.Lead_Source || "Website"}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  Lead_Source: e.target.value,
                                })
                              }
                            >
                              <option value="Website">Website</option>
                              <option value="Referral">Referral</option>
                              <option value="Instagram">Instagram</option>
                              <option value="Other">Other</option>
                            </select>
                          ) : (
                            c.Lead_Source || "Website"
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {isEditing ? (
                            <select
                              value={editForm.Package_ID || ""}
                              onChange={(e) =>
                                setEditForm({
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
                          ) : c.Package_Name ? (
                            <span className="badge badge-blue">{c.Package_Name}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="btn btn-outline px-2.5 min-h-[32px]"
                                  aria-label="Cancel edit"
                                >
                                  <X size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveEdit(c.Contact_ID)}
                                  className="btn btn-primary px-2.5 min-h-[32px]"
                                  aria-label="Save contact"
                                >
                                  <Save size={14} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEdit(c)}
                                  className="btn btn-outline px-2.5 min-h-[32px]"
                                  aria-label={`Edit ${c.Name}`}
                                >
                                  <Edit2 size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteContact(c.Contact_ID)}
                                  className={
                                    confirmDeleteId === c.Contact_ID
                                      ? "btn-danger-solid px-2.5 min-h-[32px] text-xs"
                                      : "btn btn-outline px-2.5 min-h-[32px] text-red-600 border-red-200 hover:bg-red-50"
                                  }
                                  aria-label={`Delete ${c.Name}`}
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
                  {filteredContacts.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-12 text-center text-sm text-slate-500"
                      >
                        No contacts match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List View */}
          <div className="md:hidden space-y-2.5">
            {filteredContacts.length > 0 ? (
              filteredContacts.map((c) => {
                const isEditing = editingId === c.Contact_ID;
                return (
                  <div key={c.Contact_ID} className="crm-card p-4 space-y-3">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="form-group">
                          <label className="form-label">Name</label>
                          <input
                            type="text"
                            value={editForm.Name || ""}
                            onChange={(e) =>
                              setEditForm({ ...editForm, Name: e.target.value })
                            }
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Email</label>
                          <input
                            type="email"
                            value={editForm.Email || ""}
                            onChange={(e) =>
                              setEditForm({ ...editForm, Email: e.target.value })
                            }
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Phone</label>
                          <input
                            type="tel"
                            value={editForm.Phone || ""}
                            onChange={(e) =>
                              setEditForm({ ...editForm, Phone: e.target.value })
                            }
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="form-group">
                            <label className="form-label">Status</label>
                            <select
                              value={editForm.Status || "Lead"}
                              onChange={(e) =>
                                setEditForm({ ...editForm, Status: e.target.value })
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
                                setEditForm({
                                  ...editForm,
                                  Lead_Source: e.target.value,
                                })
                              }
                            >
                              <option value="Website">Website</option>
                              <option value="Referral">Referral</option>
                              <option value="Instagram">Instagram</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="btn-cancel"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(c.Contact_ID)}
                            className="btn-save"
                          >
                            <Save size={14} /> Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/dashboard/contacts/${c.Contact_ID}`}
                            className="min-w-0 flex-1 group"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="text-[15px] font-semibold text-slate-900 group-hover:text-teal-700 truncate">
                                {c.Name || "Unnamed"}
                              </span>
                              <ChevronRight
                                size={15}
                                className="text-slate-400 shrink-0"
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span
                                className={`badge ${
                                  c.Status === "Client" ? "badge-green" : ""
                                }`}
                              >
                                {c.Status || "Lead"}
                              </span>
                              {c.Package_Name && (
                                <span className="badge badge-blue">
                                  {c.Package_Name}
                                </span>
                              )}
                              {c.Lead_Source && (
                                <span className="text-xs text-slate-400">
                                  {c.Lead_Source}
                                </span>
                              )}
                            </div>
                          </Link>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEdit(c)}
                              aria-label={`Edit ${c.Name}`}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-500 hover:bg-slate-100 bg-transparent border border-slate-200 cursor-pointer"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteContact(c.Contact_ID)}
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

                        {(c.Email || c.Phone) && (
                          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-xs">
                            {c.Email && (
                              <a
                                href={`mailto:${c.Email}`}
                                className="inline-flex items-center gap-1.5 text-slate-600 hover:text-teal-700 truncate max-w-full"
                              >
                                <Mail size={13} className="shrink-0 text-slate-400" />
                                <span className="truncate">{c.Email}</span>
                              </a>
                            )}
                            {c.Phone && (
                              <a
                                href={`tel:${c.Phone}`}
                                className="inline-flex items-center gap-1.5 text-slate-600 hover:text-teal-700 tabular-nums"
                              >
                                <Phone size={13} className="shrink-0 text-slate-400" />
                                <span>{c.Phone}</span>
                              </a>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="crm-card p-8 text-center text-sm text-slate-500">
                No contacts match your search.
              </div>
            )}
          </div>
        </>
      )}

      {/* New Contact Modal */}
      {showNewContactModal &&
        typeof window !== "undefined" &&
        createPortal(
          <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Create New Contact"
            onClick={() => setShowNewContactModal(false)}
          >
            <div
              className="modal-box modal-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h2 className="modal-title">Create New Contact</h2>
                <button
                  type="button"
                  onClick={() => setShowNewContactModal(false)}
                  aria-label="Close modal"
                  className="modal-close"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="modal-body">
                <NewContactInquiryForm
                  onSuccess={() => {
                    setShowNewContactModal(false);
                    fetchContacts();
                    showFeedback("Contact created");
                  }}
                  onCancel={() => setShowNewContactModal(false)}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
