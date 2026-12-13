"use client";

import { useEffect, useState, useMemo } from "react";
import {
  Calendar,
  Phone,
  Mail,
  DollarSign,
  Edit,
  Trash2,
  X,
  Save,
  Link as LinkIcon,
  Plus,
  Briefcase,
  MapPin,
  Package,
  Search,
  LayoutGrid,
  List,
  Check,
  Lock,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { formatDate } from "@/lib/formatDate";
import DeliverablesManager from "@/components/DeliverablesManager";
import { DatePicker } from "@/components/ui/DatePicker";
import { slugifyName } from "@/lib/slugify";

interface InquiryData {
  Inquiry_ID: number;
  Contact_ID: number;
  Contact_Name: string;
  Email: string;
  Phone: string;
  Service_Type: string;
  Pipeline_Stage: string;
  Estimated_Value: number;
  Status_Flag: string;
  Package_ID?: number | null;
  Event_Date?: string | null;
  Questionnaire_Data?: any;
  Portal_Pin?: string | null;
}

const STAGES = [
  "New Inquiry",
  "Discovery/Consultation",
  "Proposal Drafted",
  "Proposal Sent",
  "Negotiation/Revision",
  "Booked",
];

function formatFieldKey(key: string): string {
  if (/^FIELD_\d+_\d+$/.test(key)) return key;
  if (/[a-z][A-Z]/.test(key)) {
    return key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
  }
  return key;
}

function normalizeStage(stage: string): string {
  if (STAGES.includes(stage)) return stage;
  const s = (stage || "").toLowerCase();
  if (s.includes("sign") || s.includes("book")) return "Booked";
  if (s.includes("consult")) return "Discovery/Consultation";
  if (s.includes("contract") || s.includes("invoice") || s.includes("sent"))
    return "Proposal Sent";
  return "New Inquiry";
}

export default function PipelinePage() {
  const [inquiries, setInquiries] = useState<InquiryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeStageFilter, setActiveStageFilter] = useState<string>("All");
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Modal State
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryData | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<InquiryData>>({});
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<number | null>(null);
  const [packages, setPackages] = useState<any[]>([]);
  const [customDomain, setCustomDomain] = useState("");

  useEffect(() => {
    fetch("/api/packages?type=packages")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setPackages(data.packages || []);
      })
      .catch(() => {});

    fetch("/api/settings", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.config?.customDomain)
          setCustomDomain(data.config.customDomain);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const closeDropdown = () => setOpenDropdownId(null);
    document.addEventListener("click", closeDropdown);
    return () => document.removeEventListener("click", closeDropdown);
  }, []);

  useEffect(() => {
    if (!selectedInquiry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedInquiry(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [selectedInquiry]);

  const fetchInquiries = () => {
    setLoading(true);
    fetch("/api/inquiries", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setInquiries(data.inquiries || []);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchInquiries();
  }, []);

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((inq) => {
      if (!q) return true;
      return (
        (inq.Contact_Name || "").toLowerCase().includes(q) ||
        (inq.Service_Type || "").toLowerCase().includes(q) ||
        (inq.Email || "").toLowerCase().includes(q)
      );
    });
  }, [inquiries, searchQuery]);

  const handleUpdate = async () => {
    if (!selectedInquiry) return;
    try {
      const res = await fetch("/api/inquiries", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedInquiry.Inquiry_ID,
          Contact_ID: selectedInquiry.Contact_ID,
          Package_ID: editForm.Package_ID,
          Service_Type: editForm.Service_Type,
          Pipeline_Stage: editForm.Pipeline_Stage,
          Estimated_Value: editForm.Estimated_Value,
          Event_Date: editForm.Event_Date,
        }),
      });
      if (res.ok) {
        setSelectedInquiry(null);
        setIsEditing(false);
        fetchInquiries();
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async () => {
    if (!selectedInquiry) return;
    if (confirmDeleteId !== selectedInquiry.Inquiry_ID) {
      setConfirmDeleteId(selectedInquiry.Inquiry_ID);
      setTimeout(() => setConfirmDeleteId(null), 3000);
      return;
    }
    setConfirmDeleteId(null);
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/inquiries?id=${selectedInquiry.Inquiry_ID}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setSelectedInquiry(null);
        fetchInquiries();
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsDeleting(false);
    }
  };

  const getPortalHref = (inq: InquiryData) => {
    const slug = slugifyName(inq.Contact_Name || "client");
    return `/portal/${slug}-${inq.Inquiry_ID}`;
  };

  const copyPortalUrl = async (inq: InquiryData, includePin = true) => {
    const cleanDomain = customDomain.replace(/^https?:\/\//i, "");
    const baseUrl = cleanDomain ? `https://${cleanDomain}` : window.location.origin;
    const slug = slugifyName(inq.Contact_Name || "client");
    const portalUrl = `${baseUrl}/portal/${slug}-${inq.Inquiry_ID}`;

    let pin = inq.Portal_Pin || null;
    if (includePin && !pin) {
      try {
        const res = await fetch("/api/inquiries", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: inq.Inquiry_ID, ensurePortalPinFlag: true }),
        });
        const data = await res.json();
        if (data.success && data.portalPin) {
          pin = data.portalPin;
          setInquiries((prev) =>
            prev.map((item) =>
              item.Inquiry_ID === inq.Inquiry_ID ? { ...item, Portal_Pin: pin } : item
            )
          );
          if (selectedInquiry?.Inquiry_ID === inq.Inquiry_ID) {
            setSelectedInquiry((prev) => (prev ? { ...prev, Portal_Pin: pin } : prev));
          }
        }
      } catch (err) {
        console.error(err);
      }
    }

    const clipboardText =
      includePin && pin ? `Client Portal: ${portalUrl}\nAccess PIN: ${pin}` : portalUrl;
    navigator.clipboard.writeText(clipboardText);
    setCopiedId(inq.Inquiry_ID);
    setTimeout(() => setCopiedId(null), 2200);
  };

  const regeneratePortalPin = async (inq: InquiryData) => {
    try {
      const res = await fetch("/api/inquiries", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: inq.Inquiry_ID, regeneratePortalPin: true }),
      });
      const data = await res.json();
      if (data.success && data.portalPin) {
        setInquiries((prev) =>
          prev.map((item) =>
            item.Inquiry_ID === inq.Inquiry_ID ? { ...item, Portal_Pin: data.portalPin } : item
          )
        );
        if (selectedInquiry?.Inquiry_ID === inq.Inquiry_ID) {
          setSelectedInquiry((prev) => (prev ? { ...prev, Portal_Pin: data.portalPin } : prev));
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(val || 0);

  if (loading && inquiries.length === 0) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="h-12 w-56 rounded-lg bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 rounded-xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  const visibleStages =
    activeStageFilter === "All"
      ? STAGES
      : STAGES.filter((s) => s === activeStageFilter);

  const listInquiries =
    activeStageFilter === "All"
      ? filteredInquiries
      : filteredInquiries.filter(
          (i) => normalizeStage(i.Pipeline_Stage) === activeStageFilter
        );

  return (
    <div className="animate-fade-in flex flex-col gap-5 min-w-0">
      {/* Header + Controls */}
      <div className="page-header mb-0">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">
            Track deals across stages ({filteredInquiries.length} active)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none sm:w-60 min-w-[180px]">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search client or service..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 min-h-[38px] text-sm"
            />
          </div>

          <div
            className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer border-0 transition-colors ${
                viewMode === "board"
                  ? "bg-teal-50 text-teal-700"
                  : "bg-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer border-0 transition-colors ${
                viewMode === "list"
                  ? "bg-teal-50 text-teal-700"
                  : "bg-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              <List size={14} aria-hidden="true" />
              List
            </button>
          </div>
        </div>
      </div>

      {/* Stage Filter Bar (scrollable single row on mobile) */}
      <div className="tabs-scroll pb-2 border-b-0 gap-1.5" role="tablist" aria-label="Filter by stage">
        {["All", ...STAGES].map((stage) => {
          const count =
            stage === "All"
              ? filteredInquiries.length
              : filteredInquiries.filter(
                  (i) => normalizeStage(i.Pipeline_Stage) === stage
                ).length;
          const active = activeStageFilter === stage;
          return (
            <button
              key={stage}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveStageFilter(stage)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                active
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              <span>{stage}</span>
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded-full tabular-nums ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* BOARD VIEW */}
      {viewMode === "board" ? (
        <div className="flex flex-row overflow-x-auto gap-4 pb-4 snap-x snap-mandatory -mx-1 px-1">
          {visibleStages.map((stage) => {
            const stageInquiries = filteredInquiries.filter(
              (i) => normalizeStage(i.Pipeline_Stage) === stage
            );
            const stageTotal = stageInquiries.reduce(
              (sum, i) => sum + (Number(i.Estimated_Value) || 0),
              0
            );

            return (
              <div
                key={stage}
                className="flex flex-col bg-slate-100/70 border border-slate-200/80 rounded-xl min-h-[380px] w-[min(310px,84dvw)] shrink-0 snap-start"
              >
                {/* Column Header */}
                <div className="px-3.5 py-3 border-b border-slate-200/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600 truncate">
                      {stage}
                    </span>
                    <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 tabular-nums">
                      {stageInquiries.length}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-teal-700 tabular-nums shrink-0">
                    {formatCurrency(stageTotal)}
                  </span>
                </div>

                {/* Cards */}
                <div className="p-2.5 flex-1 overflow-y-auto flex flex-col gap-2.5">
                  {stageInquiries.length > 0 ? (
                    stageInquiries.map((inq) => (
                      <div
                        key={inq.Inquiry_ID}
                        onClick={() => {
                          setSelectedInquiry(inq);
                          setEditForm(inq);
                          setIsEditing(false);
                        }}
                        className="bg-white border border-slate-200 hover:border-teal-500/60 hover:shadow-sm rounded-lg p-3.5 cursor-pointer transition-all relative"
                        style={{ zIndex: openDropdownId === inq.Inquiry_ID ? 40 : 1 }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="badge text-[11px]">{inq.Status_Flag}</span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            #{inq.Inquiry_ID}
                          </span>
                        </div>

                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {inq.Contact_Name}
                        </div>
                        <div className="text-xs text-slate-500 truncate mt-0.5">
                          {inq.Service_Type}
                        </div>

                        {inq.Event_Date && (
                          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded mt-2">
                            <Calendar size={11} aria-hidden="true" />
                            {formatDate(inq.Event_Date)}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-slate-100">
                          <span className="text-sm font-bold text-teal-700 tabular-nums">
                            {formatCurrency(inq.Estimated_Value)}
                          </span>

                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {inq.Email && (
                              <a
                                href={`mailto:${inq.Email}`}
                                aria-label={`Email ${inq.Contact_Name}`}
                                title={`Email ${inq.Email}`}
                                className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition-colors"
                              >
                                <Mail size={14} aria-hidden="true" />
                              </a>
                            )}
                            {inq.Phone && (
                              <a
                                href={`tel:${inq.Phone}`}
                                aria-label={`Call ${inq.Contact_Name}`}
                                title={`Call ${inq.Phone}`}
                                className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                              >
                                <Phone size={14} aria-hidden="true" />
                              </a>
                            )}
                            <a
                              href={getPortalHref(inq)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Open client portal for ${inq.Contact_Name}`}
                              title="Open Client Portal"
                              className="inline-flex items-center gap-1 px-2 h-7 rounded-md text-[11px] font-semibold bg-teal-50 hover:bg-teal-100 text-teal-700 transition-colors no-underline"
                            >
                              <ExternalLink size={12} aria-hidden="true" />
                              Portal
                            </a>
                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenDropdownId(
                                    openDropdownId === inq.Inquiry_ID
                                      ? null
                                      : inq.Inquiry_ID
                                  );
                                }}
                                className="inline-flex items-center gap-1 px-2 h-7 rounded-md text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border-0 cursor-pointer transition-colors"
                              >
                                <Plus size={12} aria-hidden="true" />
                                Create
                              </button>
                              {openDropdownId === inq.Inquiry_ID && (
                                <div className="absolute top-full right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-50 min-w-[175px] py-1 overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={async (e) => {
                                      e.stopPropagation();
                                      setOpenDropdownId(null);
                                      const res = await fetch("/api/proposals", {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          title: `${inq.Contact_Name} - ${inq.Service_Type || "Project"} Proposal`,
                                          contactId: inq.Contact_ID,
                                          inquiryId: inq.Inquiry_ID,
                                          packageId: inq.Package_ID,
                                        }),
                                      });
                                      const data = await res.json();
                                      if (data.success)
                                        window.location.href = `/dashboard/proposals/${data.proposal.Proposal_ID}`;
                                    }}
                                    className="block w-full text-left px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 bg-transparent border-0 cursor-pointer"
                                  >
                                    Send Custom Proposal
                                  </button>
                                  <a
                                    href={`/dashboard/finance?tab=contracts&create=contract&client=${inq.Contact_ID}`}
                                    className="block px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    New Contract
                                  </a>
                                  <a
                                    href={`/dashboard/finance?tab=invoices&create=invoice&client=${inq.Contact_ID}`}
                                    className="block px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    New Invoice
                                  </a>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-10 text-xs text-slate-400">
                      No deals in this stage
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* LIST VIEW — Crisp responsive table */
        <div className="crm-card overflow-hidden">
          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Projects list"
          >
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Event Date</th>
                  <th className="py-3 px-4 text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {listInquiries.length > 0 ? (
                  listInquiries.map((inq) => (
                    <tr
                      key={inq.Inquiry_ID}
                      onClick={() => {
                        setSelectedInquiry(inq);
                        setEditForm(inq);
                        setIsEditing(false);
                      }}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {inq.Contact_Name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {inq.Service_Type}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="badge">{inq.Pipeline_Stage}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                        {inq.Event_Date ? formatDate(inq.Event_Date) : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-teal-700 whitespace-nowrap tabular-nums">
                        <div className="inline-flex items-center justify-end gap-2.5">
                          <a
                            href={getPortalHref(inq)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold no-underline"
                          >
                            <ExternalLink size={12} /> Portal
                          </a>
                          <span>{formatCurrency(inq.Estimated_Value)}</span>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      No matching projects found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inquiry Preview / Edit Modal */}
      {selectedInquiry && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={isEditing ? "Edit Inquiry" : "Project Details"}
          onClick={() => setSelectedInquiry(null)}
        >
          <div
            className="modal-box modal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">
                {isEditing ? "Edit Project" : selectedInquiry.Contact_Name}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedInquiry(null)}
                aria-label="Close modal"
                className="modal-close"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="modal-body">
              {isEditing ? (
                <div className="space-y-4">
                  <div className="form-group">
                    <label className="form-label">Service Type</label>
                    <input
                      type="text"
                      value={editForm.Service_Type || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, Service_Type: e.target.value })
                      }
                    />
                  </div>
                  <div className="dashboard-form-row cols-2">
                    <div className="form-group">
                      <label className="form-label">Pipeline Stage</label>
                      <select
                        value={editForm.Pipeline_Stage || ""}
                        onChange={(e) =>
                          setEditForm({ ...editForm, Pipeline_Stage: e.target.value })
                        }
                      >
                        {STAGES.map((stage) => (
                          <option key={stage} value={stage}>
                            {stage}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Estimated Value ($)</label>
                      <input
                        type="number"
                        value={editForm.Estimated_Value ?? ""}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            Estimated_Value: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="dashboard-form-row cols-2">
                    <div className="form-group">
                      <label className="form-label">Assigned Package</label>
                      <select
                        value={editForm.Package_ID || ""}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            Package_ID: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                      >
                        <option value="">No Package Assigned</option>
                        {packages.map((pkg) => (
                          <option key={pkg.Package_ID} value={pkg.Package_ID}>
                            {pkg.Name} (${pkg.Price})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Event Date</label>
                      <DatePicker
                        value={editForm.Event_Date || ""}
                        onChange={(val) =>
                          setEditForm({ ...editForm, Event_Date: val })
                        }
                        className="input"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-start gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                      <div className="p-2 rounded-md bg-blue-50 text-blue-700 shrink-0">
                        <Briefcase size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Service Type
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-0.5">
                          {selectedInquiry.Service_Type}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                      <div className="p-2 rounded-md bg-amber-50 text-amber-700 shrink-0">
                        <MapPin size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Stage
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-0.5">
                          {selectedInquiry.Pipeline_Stage}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                      <div className="p-2 rounded-md bg-emerald-50 text-emerald-700 shrink-0">
                        <Calendar size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Event Date
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                          {selectedInquiry.Event_Date
                            ? formatDate(selectedInquiry.Event_Date)
                            : "Not set"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                      <div className="p-2 rounded-md bg-teal-50 text-teal-700 shrink-0">
                        <DollarSign size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Estimated Value
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                          {formatCurrency(selectedInquiry.Estimated_Value)}
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-2 flex items-start gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                      <div className="p-2 rounded-md bg-purple-50 text-purple-700 shrink-0">
                        <Package size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Assigned Package
                        </div>
                        <div className="text-sm font-semibold text-slate-900 mt-0.5">
                          {packages.find(
                            (p) => p.Package_ID === selectedInquiry.Package_ID
                          )?.Name || "No package assigned"}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick Contact & Portal Actions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedInquiry.Email && (
                      <a
                        href={`mailto:${selectedInquiry.Email}`}
                        className="btn btn-outline"
                      >
                        <Mail size={15} /> Email
                      </a>
                    )}
                    {selectedInquiry.Phone && (
                      <a
                        href={`tel:${selectedInquiry.Phone}`}
                        className="btn btn-outline"
                      >
                        <Phone size={15} /> Call
                      </a>
                    )}
                  </div>

                  {/* Client Portal Security Card */}
                  <div className="p-4 rounded-xl bg-teal-50/60 border border-teal-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-800">
                        <Lock size={12} /> Private Client Portal
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-slate-600 font-medium">Access PIN:</span>
                        <span className="font-mono text-sm font-extrabold tracking-[0.2em] text-slate-900 bg-white px-2.5 py-0.5 rounded-md border border-teal-200">
                          {selectedInquiry.Portal_Pin || "Not generated"}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={getPortalHref(selectedInquiry)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn bg-teal-700 hover:bg-teal-800 text-white text-xs py-1.5 px-3 no-underline inline-flex items-center gap-1.5"
                      >
                        <ExternalLink size={13} /> Open Portal
                      </a>
                      <button
                        type="button"
                        className="btn btn-outline bg-white text-teal-800 border-teal-300 hover:bg-teal-50 text-xs py-1.5 px-3"
                        onClick={() => copyPortalUrl(selectedInquiry, true)}
                      >
                        {copiedId === selectedInquiry.Inquiry_ID ? (
                          <>
                            <Check size={14} /> Copied Link &amp; PIN
                          </>
                        ) : (
                          <>
                            <LinkIcon size={14} /> Copy Link &amp; PIN
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        title="Generate a new 6-digit PIN"
                        className="btn btn-outline bg-white text-slate-600 hover:text-slate-900 text-xs py-1.5 px-2.5"
                        onClick={() => regeneratePortalPin(selectedInquiry)}
                      >
                        <RefreshCw size={13} /> Rotate PIN
                      </button>
                    </div>
                  </div>

                  {/* Questionnaire Answers */}
                  {selectedInquiry.Questionnaire_Data &&
                    Object.keys(selectedInquiry.Questionnaire_Data).length > 0 && (
                      <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 space-y-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 m-0">
                          Questionnaire Answers
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {Object.entries(selectedInquiry.Questionnaire_Data).map(
                            ([key, value]) => {
                              if (key === "customAnswers" && value && typeof value === "object") {
                                return Object.entries(value as object).map(([q, a]) => (
                                  <div key={q}>
                                    <div className="text-[11px] font-semibold text-slate-500">
                                      {formatFieldKey(q)}
                                    </div>
                                    <div className="text-sm text-slate-900 mt-0.5">
                                      {String(a) || "N/A"}
                                    </div>
                                  </div>
                                ));
                              }
                              if (
                                !value ||
                                value === false ||
                                key === "Deliverable_Milestones" ||
                                key.startsWith("_")
                              )
                                return null;
                              const displayValue = Array.isArray(value)
                                ? (value as any[]).join(", ")
                                : String(value);
                              return (
                                <div key={key}>
                                  <div className="text-[11px] font-semibold text-slate-500">
                                    {formatFieldKey(key)}
                                  </div>
                                  <div className="text-sm text-slate-900 mt-0.5">
                                    {displayValue}
                                  </div>
                                </div>
                              );
                            }
                          )}
                        </div>
                      </div>
                    )}

                  {/* Deliverables */}
                  <DeliverablesManager inquiryId={selectedInquiry.Inquiry_ID} />
                </div>
              )}
            </div>

            <div className="modal-footer justify-between flex-wrap">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={() => setIsEditing(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-save"
                    onClick={handleUpdate}
                  >
                    <Save size={15} /> Save Changes
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className={
                      confirmDeleteId === selectedInquiry.Inquiry_ID
                        ? "btn-danger-solid"
                        : "btn btn-danger"
                    }
                    onClick={handleDelete}
                    disabled={isDeleting}
                  >
                    <Trash2 size={15} />
                    {isDeleting
                      ? "Deleting..."
                      : confirmDeleteId === selectedInquiry.Inquiry_ID
                        ? "Confirm Delete?"
                        : "Delete"}
                  </button>
                  <button
                    type="button"
                    className="btn-save"
                    onClick={() => setIsEditing(true)}
                  >
                    <Edit size={15} /> Edit Details
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
