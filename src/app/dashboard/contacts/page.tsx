"use client";

import { useState, useEffect, useMemo } from "react";
import { UserPlus, X } from "lucide-react";
import { createPortal } from "react-dom";
import NewContactInquiryForm from "@/components/NewContactInquiryForm";
import ContactsSummaryStrip from "@/components/contacts/ContactsSummaryStrip";
import ContactsFilterBar from "@/components/contacts/ContactsFilterBar";
import ContactsDirectoryTable from "@/components/contacts/ContactsDirectoryTable";
import {
  DirectoryContact,
  classifyLeadSource,
} from "@/lib/contacts-utils";

export default function ContactsPage() {
  const [contacts, setContacts] = useState<DirectoryContact[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState("All");
  const [packageFilter, setPackageFilter] = useState("All");

  // Edit / Modal State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<Partial<DirectoryContact>>({});
  const [showNewContactModal, setShowNewContactModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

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

  const startEdit = (c: DirectoryContact) => {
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

  // Summary metrics & dynamic filter options
  const summary = useMemo(() => {
    let leadsCount = 0;
    let clientsCount = 0;
    let withPackageCount = 0;
    const sourceCounts = new Map<string, number>();
    const packageCounts = new Map<string, number>();

    contacts.forEach((c) => {
      const status = c.Status || "Lead";
      if (status === "Client") clientsCount++;
      else leadsCount++;

      const sourceCategory = classifyLeadSource(c.Lead_Source).category;
      sourceCounts.set(
        sourceCategory,
        (sourceCounts.get(sourceCategory) || 0) + 1
      );

      if (c.Package_Name) {
        withPackageCount++;
        packageCounts.set(
          c.Package_Name,
          (packageCounts.get(c.Package_Name) || 0) + 1
        );
      }
    });

    const sourceOptions = Array.from(sourceCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([category, count]) => ({
        value: category,
        label: category,
        count,
      }));

    const packageOptions = Array.from(packageCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({
        value: name,
        label: name,
        count,
      }));

    return {
      totalCount: contacts.length,
      leadsCount,
      clientsCount,
      withPackageCount,
      withoutPackageCount: contacts.length - withPackageCount,
      sourceOptions,
      packageOptions,
      topPackages: packageOptions.map((p) => ({
        name: p.label,
        count: p.count,
      })),
    };
  }, [contacts]);

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");

    return contacts.filter((c) => {
      const contactStatus = c.Status || "Lead";
      const matchesStatus =
        statusFilter === "All" || contactStatus === statusFilter;
      if (!matchesStatus) return false;

      if (sourceFilter !== "All") {
        const sourceCategory = classifyLeadSource(c.Lead_Source).category;
        if (sourceCategory !== sourceFilter) return false;
      }

      if (packageFilter === "with_package") {
        if (!c.Package_Name) return false;
      } else if (packageFilter === "without_package") {
        if (c.Package_Name) return false;
      } else if (packageFilter !== "All") {
        if (c.Package_Name !== packageFilter) return false;
      }

      if (!q) return true;
      const phoneDigits = (c.Phone || "").replace(/\D/g, "");
      return (
        (c.Name || "").toLowerCase().includes(q) ||
        (c.Email || "").toLowerCase().includes(q) ||
        (c.Phone || "").toLowerCase().includes(q) ||
        (qDigits.length >= 3 && phoneDigits.includes(qDigits)) ||
        (c.Lead_Source || "").toLowerCase().includes(q) ||
        (c.Package_Name || "").toLowerCase().includes(q)
      );
    });
  }, [contacts, searchQuery, statusFilter, sourceFilter, packageFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "All" ||
    sourceFilter !== "All" ||
    packageFilter !== "All";

  const clearAllFilters = () => {
    setSearchQuery("");
    setStatusFilter("All");
    setSourceFilter("All");
    setPackageFilter("All");
  };

  return (
    <div className="animate-fade-in flex flex-col gap-5 min-w-0">
      {/* Header */}
      <div className="page-header mb-0">
        <div>
          <h1 className="page-title">Contacts</h1>
          <p className="page-subtitle">
            {hasActiveFilters ? (
              <>
                Showing{" "}
                <span className="font-semibold text-slate-700">
                  {filteredContacts.length}
                </span>{" "}
                of {summary.totalCount}{" "}
                {summary.totalCount === 1 ? "contact" : "contacts"}
              </>
            ) : (
              <>
                {summary.totalCount}{" "}
                {summary.totalCount === 1 ? "contact" : "contacts"} in your
                directory
              </>
            )}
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
          role="status"
          aria-live="polite"
          className={`px-4 py-2.5 rounded-lg text-sm font-medium border ${
            feedback.type === "err"
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-teal-50 text-teal-800 border-teal-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Top Summary Strip */}
      <ContactsSummaryStrip
        totalCount={summary.totalCount}
        leadsCount={summary.leadsCount}
        clientsCount={summary.clientsCount}
        bookedPackagesCount={summary.withPackageCount}
        topPackages={summary.topPackages}
        activeStatusFilter={statusFilter}
        activePackageFilter={packageFilter}
        onSelectAll={clearAllFilters}
        onSelectStatus={(status) =>
          setStatusFilter((prev) => (prev === status ? "All" : status))
        }
        onToggleBookedPackages={() =>
          setPackageFilter((prev) =>
            prev === "with_package" ? "All" : "with_package"
          )
        }
      />

      {/* Search & Filter Controls */}
      <ContactsFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        sourceFilter={sourceFilter}
        onSourceChange={setSourceFilter}
        packageFilter={packageFilter}
        onPackageChange={setPackageFilter}
        totalCount={summary.totalCount}
        leadsCount={summary.leadsCount}
        clientsCount={summary.clientsCount}
        withPackageCount={summary.withPackageCount}
        withoutPackageCount={summary.withoutPackageCount}
        sourceOptions={summary.sourceOptions}
        packageOptions={summary.packageOptions}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearAllFilters}
      />

      {/* Directory Content */}
      {loadingContacts ? (
        <div className="crm-card p-8 text-center text-sm text-slate-500">
          Loading contacts...
        </div>
      ) : (
        <ContactsDirectoryTable
          contacts={filteredContacts}
          packages={packages}
          editingId={editingId}
          editForm={editForm}
          confirmDeleteId={confirmDeleteId}
          onStartEdit={startEdit}
          onCancelEdit={() => setEditingId(null)}
          onChangeEditForm={setEditForm}
          onSaveEdit={saveEdit}
          onDeleteContact={deleteContact}
          onClearFilters={clearAllFilters}
          hasActiveFilters={hasActiveFilters}
        />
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
