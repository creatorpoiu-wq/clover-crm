"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { sanitizeHtml } from "@/lib/sanitize-html";
import {
  Check,
  Copy,
  Download,
  Edit2,
  Eye,
  FileSignature,
  FileText,
  LayoutGrid,
  List as ListIcon,
  Mail,
  Palette,
  Plus,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import {
  PRE_DESIGNED_TEMPLATES,
  type PreDesignedTemplate,
} from "./libraryData";
import ContractBuilder from "@/components/ContractBuilder";
import TemplateGalleryCard, {
  type TemplateGalleryItem,
} from "@/components/templates/TemplateGalleryCard";
import TemplateLibraryModal from "@/components/templates/TemplateLibraryModal";

type TemplateFilter = "All" | "Invoice" | "Contract" | "Email";

interface EmailTemplate {
  Template_ID: number;
  Title: string;
  Subject: string;
  Body: string;
}

interface PreviewTarget {
  title: string;
  type: "email" | "contract" | "invoice";
  subject?: string;
  html: string;
  savedItem?: TemplateGalleryItem;
}

function parseFilterFromSearch(searchStr: string): TemplateFilter {
  const tab = new URLSearchParams(searchStr).get("tab");
  if (tab === "email") return "Email";
  if (tab === "contracts" || tab === "contract") return "Contract";
  if (tab === "invoice" || tab === "invoices") return "Invoice";
  return "All";
}

export default function TemplatesPage() {
  // Data State
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [contractTemplates, setContractTemplates] = useState<any[]>([]);
  const [invoiceTemplates, setInvoiceTemplates] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // UI State
  const [filter, setFilter] = useState<TemplateFilter>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showCreateDropdown, setShowCreateDropdown] = useState(false);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [duplicatingKey, setDuplicatingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  // Email Editor Modal State
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<{
    title: string;
    subject: string;
    body: string;
  }>({ title: "", subject: "", body: "" });

  // Document Editor Modal State (Contracts & Invoices)
  const [isDocumentModalOpen, setIsDocumentModalOpen] = useState(false);
  const [docType, setDocType] = useState<"contract" | "invoice">("contract");
  const [docForm, setDocForm] = useState<{
    id: number | null;
    name: string;
    content: string;
  }>({ id: null, name: "", content: "" });

  // Send Email State
  const [showSendModal, setShowSendModal] = useState(false);
  const [sendFormData, setSendFormData] = useState({
    contactId: "",
    templateId: "",
  });
  const [isSending, setIsSending] = useState(false);

  // Kebab Menu State
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Library Modal State
  const [isLibraryModalOpen, setIsLibraryModalOpen] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);

  // Preview Modal State
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);

  useEffect(() => {
    const syncFromUrl = (ev?: Event) => {
      const customSearch = (
        ev as CustomEvent<{ search?: string }> | undefined
      )?.detail?.search;
      const searchStr =
        typeof customSearch === "string"
          ? customSearch
          : typeof window !== "undefined"
            ? window.location.search
            : "";
      setFilter(parseFilterFromSearch(searchStr));
    };

    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("clover:nav-search", syncFromUrl);

    Promise.all([
      fetchTemplates(),
      fetchContractTemplates(),
      fetchInvoiceTemplates(),
      fetchContacts(),
    ]).finally(() => setLoading(false));

    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("clover:nav-search", syncFromUrl);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveMenuId(null);
        setShowCreateDropdown(false);
        setPreviewTarget(null);
        setIsEmailModalOpen(false);
        setShowSendModal(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleFilterChange = (nextFilter: TemplateFilter) => {
    setFilter(nextFilter);
    setActiveMenuId(null);
    if (typeof window !== "undefined") {
      const nextUrl =
        nextFilter === "Email"
          ? "/dashboard/templates?tab=email"
          : nextFilter === "Contract"
            ? "/dashboard/templates?tab=contracts"
            : nextFilter === "Invoice"
              ? "/dashboard/templates?tab=invoice"
              : "/dashboard/templates";
      window.history.replaceState(null, "", nextUrl);
      window.dispatchEvent(new Event("clover:nav-search"));
    }
  };

  const fetchContacts = async () => {
    try {
      const res = await fetch("/api/contacts");
      const data = await res.json();
      if (data.success) setContacts(data.contacts || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchTemplates = async () => {
    try {
      const res = await fetch("/api/templates");
      const data = await res.json();
      if (data.success) setTemplates(data.templates || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchContractTemplates = async () => {
    try {
      const res = await fetch("/api/contract-templates");
      const data = await res.json();
      if (data.success) setContractTemplates(data.templates || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchInvoiceTemplates = async () => {
    try {
      const res = await fetch("/api/invoice-actions?type=templates");
      const data = await res.json();
      if (data.success) setInvoiceTemplates(data.templates || []);
    } catch (err) {
      console.error(err);
    }
  };

  const showToast = (message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Gallery Normalization
  const galleryItems = useMemo<TemplateGalleryItem[]>(() => {
    const items: TemplateGalleryItem[] = [
      ...templates.map((t) => ({
        id: t.Template_ID,
        type: "email" as const,
        title: t.Title,
        subtitle: "Email Template",
        image: "/templates/email.png",
        original: t,
        date: null,
      })),
      ...contractTemplates.map((t) => ({
        id: t.Template_ID,
        type: "contract" as const,
        title: t.Name,
        subtitle: "Contract Template",
        image: "/templates/contract.png",
        original: t,
        date: t.Created_At ? new Date(t.Created_At) : null,
      })),
      ...invoiceTemplates.map((t) => ({
        id: t.Template_ID,
        type: "invoice" as const,
        title: t.Name,
        subtitle: "Invoice Template",
        image: "/templates/invoice.png",
        original: t,
        date: t.Created_At ? new Date(t.Created_At) : null,
      })),
    ];
    return items.sort((a, b) => {
      if (a.date && b.date) return b.date.getTime() - a.date.getTime();
      return 0;
    });
  }, [templates, contractTemplates, invoiceTemplates]);

  const categoryCounts: Record<TemplateFilter, number> = useMemo(
    () => ({
      All: galleryItems.length,
      Invoice: invoiceTemplates.length,
      Contract: contractTemplates.length,
      Email: templates.length,
    }),
    [galleryItems.length, invoiceTemplates.length, contractTemplates.length, templates.length]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return galleryItems.filter((item) => {
      if (filter !== "All" && item.type.toLowerCase() !== filter.toLowerCase()) {
        return false;
      }
      if (q) {
        const matchesTitle = (item.title || "").toLowerCase().includes(q);
        const matchesType = item.subtitle.toLowerCase().includes(q);
        const matchesSubject =
          item.type === "email" &&
          String(item.original?.Subject || "")
            .toLowerCase()
            .includes(q);
        if (!matchesTitle && !matchesType && !matchesSubject) return false;
      }
      return true;
    });
  }, [galleryItems, filter, searchQuery]);

  // Starter suggestions when viewing a sparse category (e.g., Email with 1 item)
  const recommendedStarters = useMemo(() => {
    if (searchQuery.trim()) return [];
    const matching =
      filter === "All"
        ? PRE_DESIGNED_TEMPLATES.slice(0, 3)
        : PRE_DESIGNED_TEMPLATES.filter(
            (t) => t.type.toLowerCase() === filter.toLowerCase()
          ).slice(0, 3);
    const existingTitles = new Set(
      galleryItems.map((g) => g.title.trim().toLowerCase())
    );
    return matching.filter((t) => !existingTitles.has(t.title.trim().toLowerCase()));
  }, [filter, searchQuery, galleryItems]);

  const showStarterShelf =
    !searchQuery.trim() &&
    recommendedStarters.length > 0 &&
    (filteredItems.length <= 2 || filter === "Email");

  // Email Actions
  const openNewEmailModal = () => {
    setShowCreateDropdown(false);
    setEditingId(null);
    setEditForm({ title: "", subject: "", body: "" });
    setIsEmailModalOpen(true);
  };

  const openEditEmailModal = (tmpl: EmailTemplate) => {
    setActiveMenuId(null);
    setEditingId(tmpl.Template_ID);
    setEditForm({
      title: tmpl.Title,
      subject: tmpl.Subject,
      body: tmpl.Body,
    });
    setIsEmailModalOpen(true);
  };

  const saveEmailTemplate = async () => {
    if (
      !editForm.title.trim() ||
      !editForm.subject.trim() ||
      !editForm.body.trim()
    ) {
      showToast("Please fill in title, subject, and body.", "error");
      return;
    }
    try {
      const method = editingId ? "PUT" : "POST";
      const body = editingId ? { id: editingId, ...editForm } : editForm;
      const res = await fetch("/api/templates", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setIsEmailModalOpen(false);
        fetchTemplates();
        showToast(
          `Template ${editingId ? "updated" : "created"} successfully!`,
          "success"
        );
      } else {
        showToast("Failed to save template.", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to save template.", "error");
    }
  };

  // Document Actions
  const openNewDocModal = (type: "contract" | "invoice") => {
    setShowCreateDropdown(false);
    setDocType(type);
    setDocForm({
      id: null,
      name: `New ${type === "contract" ? "Contract" : "Invoice"} Template`,
      content: "",
    });
    setIsDocumentModalOpen(true);
  };

  const openEditDocModal = (tmpl: any, type: "contract" | "invoice") => {
    setActiveMenuId(null);
    setDocType(type);
    setDocForm({
      id: tmpl.Template_ID,
      name: tmpl.Name,
      content: tmpl.Content,
    });
    setIsDocumentModalOpen(true);
  };

  const saveDocumentTemplate = async (content: string, title?: string) => {
    const finalTitle = title || docForm.name || "Untitled Template";
    if (!content) {
      showToast("Please provide content for the template.", "error");
      return;
    }
    try {
      let res;
      if (docType === "contract") {
        res = await fetch("/api/contract-templates", {
          method: docForm.id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: docForm.id,
            name: finalTitle,
            content,
          }),
        });
      } else {
        res = await fetch("/api/invoice-actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: docForm.id ? "update_template" : "save_template",
            id: docForm.id,
            name: finalTitle,
            content,
          }),
        });
      }

      if (res?.ok) {
        setIsDocumentModalOpen(false);
        if (docType === "contract") fetchContractTemplates();
        else fetchInvoiceTemplates();
        showToast(
          `Template ${docForm.id ? "updated" : "created"} successfully!`,
          "success"
        );
      } else {
        showToast("Failed to save.", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to save.", "error");
    }
  };

  // Unified Edit / Preview / Duplicate / Delete handlers
  const handleEditItem = (item: TemplateGalleryItem) => {
    setActiveMenuId(null);
    if (item.type === "email") openEditEmailModal(item.original);
    else openEditDocModal(item.original, item.type);
  };

  const handlePreviewItem = (item: TemplateGalleryItem) => {
    setActiveMenuId(null);
    if (item.type === "email") {
      const rawBody = String(item.original?.Body || "");
      const html = /<[a-z][\s\S]*>/i.test(rawBody)
        ? rawBody
        : rawBody.replace(/\r?\n/g, "<br/>");
      setPreviewTarget({
        title: item.title,
        type: "email",
        subject: item.original?.Subject || "",
        html,
        savedItem: item,
      });
    } else {
      setPreviewTarget({
        title: item.title,
        type: item.type,
        html: item.original?.Content || "<p>No content yet.</p>",
        savedItem: item,
      });
    }
  };

  const handlePreviewLibraryTemplate = (tmpl: PreDesignedTemplate) => {
    setPreviewTarget({
      title: tmpl.title,
      type: tmpl.type,
      subject: tmpl.subject,
      html:
        tmpl.type === "email"
          ? tmpl.body || ""
          : tmpl.content || "<p>No preview available.</p>",
    });
  };

  const handleDuplicateItem = async (item: TemplateGalleryItem) => {
    const key = `${item.type}-${item.id}`;
    setDuplicatingKey(key);
    setActiveMenuId(null);
    try {
      let res;
      if (item.type === "email") {
        res = await fetch("/api/templates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: `${item.title} (Copy)`,
            subject: item.original?.Subject || item.title,
            body: item.original?.Body || "",
          }),
        });
      } else if (item.type === "contract") {
        res = await fetch("/api/contract-templates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: `${item.title} (Copy)`,
            content: item.original?.Content || "",
          }),
        });
      } else {
        res = await fetch("/api/invoice-actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save_template",
            name: `${item.title} (Copy)`,
            content: item.original?.Content || "",
          }),
        });
      }

      if (res?.ok) {
        if (item.type === "email") fetchTemplates();
        else if (item.type === "contract") fetchContractTemplates();
        else fetchInvoiceTemplates();
        showToast(`Duplicated "${item.title}"`, "success");
      } else {
        showToast("Failed to duplicate template.", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to duplicate template.", "error");
    } finally {
      setDuplicatingKey(null);
    }
  };

  const handleDelete = async (
    id: number,
    type: "email" | "contract" | "invoice"
  ) => {
    const key = `${type}-${id}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      setTimeout(
        () => setConfirmDeleteKey((prev) => (prev === key ? null : prev)),
        3200
      );
      return;
    }
    setConfirmDeleteKey(null);
    setActiveMenuId(null);

    try {
      let res;
      if (type === "email") {
        res = await fetch(`/api/templates?id=${id}`, { method: "DELETE" });
      } else if (type === "contract") {
        res = await fetch(`/api/contract-templates?id=${id}`, {
          method: "DELETE",
        });
      } else {
        res = await fetch(`/api/invoice-actions?id=${id}&type=template`, {
          method: "DELETE",
        });
      }

      if (res?.ok) {
        if (type === "email") fetchTemplates();
        else if (type === "contract") fetchContractTemplates();
        else fetchInvoiceTemplates();
        showToast("Template deleted.", "success");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to delete.", "error");
    }
  };

  const importTemplate = async (tmpl: PreDesignedTemplate) => {
    setImportingId(tmpl.id);
    try {
      let res;
      if (tmpl.type === "email") {
        res = await fetch("/api/templates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: tmpl.title,
            subject: tmpl.subject,
            body: tmpl.body,
          }),
        });
      } else if (tmpl.type === "contract") {
        res = await fetch("/api/contract-templates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: tmpl.title, content: tmpl.content }),
        });
      } else {
        res = await fetch("/api/invoice-actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save_template",
            name: tmpl.title,
            content: tmpl.content,
          }),
        });
      }

      if (res?.ok) {
        if (tmpl.type === "email") fetchTemplates();
        else if (tmpl.type === "contract") fetchContractTemplates();
        else fetchInvoiceTemplates();
        showToast(`Imported "${tmpl.title}"!`, "success");
        setIsLibraryModalOpen(false);
      } else {
        showToast("Failed to import template.", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to import template.", "error");
    } finally {
      setImportingId(null);
    }
  };

  const handleCopyEmailBody = (item: TemplateGalleryItem) => {
    navigator.clipboard.writeText(
      `Subject: ${item.original?.Subject || ""}\n\n${item.original?.Body || ""}`
    );
    setActiveMenuId(null);
    showToast("Email template copied to clipboard!", "success");
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sendFormData.contactId || !sendFormData.templateId) {
      showToast("Please select a contact and an email template.", "error");
      return;
    }
    setIsSending(true);
    try {
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sendFormData),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowSendModal(false);
        setSendFormData({ contactId: "", templateId: "" });
        showToast("Email sent successfully!", "success");
      } else {
        showToast(`Failed: ${data.error}`, "error");
      }
    } catch {
      showToast("Network error while sending.", "error");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="animate-fade-in pb-16 max-w-[1280px] mx-auto overflow-x-clip"
      onClick={() => {
        if (activeMenuId) setActiveMenuId(null);
        if (showCreateDropdown) setShowCreateDropdown(false);
      }}
    >
      {/* Header + Connected Workflow Shortcuts + Primary Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
        <div className="min-w-0">
          <h1 className="page-title !mb-1">Template Gallery</h1>
          <p className="page-subtitle !mb-0">
            Manage reusable email replies, photography contracts, and invoice templates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/dashboard/email-settings"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <Palette size={14} /> Email Design
          </Link>
          <button
            type="button"
            onClick={() => handleFilterChange("Contract")}
            className={`btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5 ${
              filter === "Contract"
                ? "border-indigo-300 bg-indigo-50/70 text-indigo-800"
                : ""
            }`}
          >
            <FileSignature size={14} /> Smart Files
          </button>
          <Link
            href="/dashboard/automations"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <Zap size={14} /> Automations
          </Link>
        </div>
      </div>

      {/* Main Toolbar: Category Pills with Counts, Search, View Switcher & Create/Import */}
      <div className="crm-card p-3.5 sm:p-4 mb-5 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Category Filter Pills with Live Item Counts */}
          <div
            role="tablist"
            aria-label="Template category filter"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(["All", "Invoice", "Contract", "Email"] as const).map((tab) => {
              const active = filter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleFilterChange(tab)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-900 border-slate-900 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-white hover:border-slate-300"
                  }`}
                >
                  <span>{tab}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? "text-white/75" : "text-slate-400"
                    }`}
                  >
                    ({categoryCounts[tab]})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Controls: Search + Grid/List + Import + Create New */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Search Input */}
            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search templates…"
                aria-label="Search templates"
                className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 bg-slate-50/80 focus:bg-white text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Grid / List Toggle */}
            <div className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                  viewMode === "grid"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-400 hover:text-slate-700"
                }`}
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                  viewMode === "list"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-400 hover:text-slate-700"
                }`}
              >
                <ListIcon size={16} />
              </button>
            </div>

            {/* Import from Library */}
            <button
              type="button"
              onClick={() => setIsLibraryModalOpen(true)}
              className="btn btn-outline !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5 shrink-0"
            >
              <Download size={14} /> Import from Library
            </button>

            {/* + Create New Dropdown */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowCreateDropdown((prev) => !prev);
                }}
                className="btn btn-primary !py-1.5 !px-3.5 text-xs inline-flex items-center gap-1.5"
              >
                <Plus size={14} /> Create new
              </button>
              {showCreateDropdown && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-1.5 w-52 rounded-xl bg-white border border-slate-200 shadow-xl py-1 z-50"
                >
                  <button
                    type="button"
                    onClick={openNewEmailModal}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-teal-50 hover:text-teal-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Mail size={15} className="text-teal-700" /> Email Template
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewDocModal("contract")}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-800 flex items-center gap-2 cursor-pointer"
                  >
                    <FileSignature size={15} className="text-indigo-700" />{" "}
                    Contract Template
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewDocModal("invoice")}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-amber-50 hover:text-amber-800 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText size={15} className="text-amber-700" /> Invoice
                    Template
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Results Count Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 px-0.5 text-xs text-slate-500">
        <span>
          Showing <strong className="text-slate-800">{filteredItems.length}</strong>{" "}
          {filter === "All" ? "smart file" : filter.toLowerCase()}{" "}
          {filteredItems.length === 1 ? "template" : "templates"}
          {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ""}
        </span>
        {filter === "Email" && templates.length > 0 && (
          <button
            type="button"
            onClick={() => setShowSendModal(true)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:text-teal-800 cursor-pointer"
          >
            <Send size={13} /> Send an Email Template
          </button>
        )}
      </div>

      {/* Loading Skeleton OR Gallery Grid / List */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="crm-card h-72 bg-slate-100" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="crm-card border-dashed border-2 border-slate-300 bg-slate-50/60 p-10 text-center">
          <p className="text-sm font-bold text-slate-700 mb-1">
            {searchQuery.trim()
              ? `No templates match "${searchQuery.trim()}"`
              : `No ${filter === "All" ? "" : `${filter.toLowerCase()} `}templates yet`}
          </p>
          <p className="text-xs text-slate-500 mb-4">
            {searchQuery.trim()
              ? "Try a different keyword or switch back to All."
              : "Import a ready-to-use photography template from the library or create your own."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {searchQuery.trim() ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  handleFilterChange("All");
                }}
                className="btn btn-outline !py-1.5 !px-3.5 text-xs"
              >
                Reset Filters
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIsLibraryModalOpen(true)}
                  className="btn btn-outline !py-2 !px-3.5 text-xs inline-flex items-center gap-1.5"
                >
                  <Download size={14} /> Import from Library
                </button>
                <button
                  type="button"
                  onClick={() =>
                    filter === "Contract"
                      ? openNewDocModal("contract")
                      : filter === "Invoice"
                        ? openNewDocModal("invoice")
                        : openNewEmailModal()
                  }
                  className="btn btn-primary !py-2 !px-3.5 text-xs inline-flex items-center gap-1.5"
                >
                  <Plus size={14} /> Create New
                </button>
              </>
            )}
          </div>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item) => {
            const uid = `${item.type}-${item.id}`;
            return (
              <TemplateGalleryCard
                key={uid}
                item={item}
                isMenuOpen={activeMenuId === uid}
                isConfirmingDelete={confirmDeleteKey === uid}
                isDuplicating={duplicatingKey === uid}
                onToggleMenu={(id) =>
                  setActiveMenuId((prev) => (prev === id ? null : id))
                }
                onEdit={handleEditItem}
                onPreview={handlePreviewItem}
                onDuplicate={handleDuplicateItem}
                onCopyBody={handleCopyEmailBody}
                onSendEmail={(emailItem) => {
                  setActiveMenuId(null);
                  setSendFormData((prev) => ({
                    ...prev,
                    templateId: String(emailItem.id),
                  }));
                  setShowSendModal(true);
                }}
                onDelete={handleDelete}
              />
            );
          })}
        </div>
      ) : (
        /* Responsive List View */
        <div className="crm-card overflow-hidden">
          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Template list"
          >
            <table className="w-full border-collapse text-left min-w-[640px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Template Name</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const uid = `${item.type}-${item.id}`;
                  const isConfirming = confirmDeleteKey === uid;
                  return (
                    <tr
                      key={uid}
                      className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-sm text-slate-900">
                          {item.title}
                        </div>
                        {item.type === "email" && item.original?.Subject && (
                          <div className="text-xs text-slate-500 truncate max-w-md">
                            Subject: {item.original.Subject}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                            item.type === "email"
                              ? "bg-teal-50 text-teal-800 border-teal-200"
                              : item.type === "contract"
                                ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {item.type === "email" && <Mail size={12} />}
                          {item.type === "contract" && <FileSignature size={12} />}
                          {item.type === "invoice" && <FileText size={12} />}
                          {item.subtitle}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePreviewItem(item)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye size={13} /> Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditItem(item)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={duplicatingKey === uid}
                            onClick={() => handleDuplicateItem(item)}
                            title="Duplicate template"
                            aria-label={`Duplicate ${item.title}`}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-50"
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id, item.type)}
                            className={`px-2 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              isConfirming
                                ? "bg-red-600 border-red-600 text-white"
                                : "border-red-200 bg-red-50/60 text-red-600 hover:bg-red-600 hover:text-white"
                            }`}
                          >
                            <Trash2 size={13} />
                            {isConfirming && "Confirm?"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Helpful Photography Starter Shelf (shown when viewing Email or a sparse category) */}
      {showStarterShelf && (
        <section className="mt-8 pt-6 border-t border-slate-200/80">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-teal-700">
                <Sparkles size={12} /> Ready-to-Import Photography Starters
              </span>
              <p className="text-xs text-slate-500 mt-0.5 mb-0">
                Add inquiry replies, retainer confirmations, and gallery follow-ups in one click.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsLibraryModalOpen(true)}
              className="text-xs font-bold text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              Browse full library →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recommendedStarters.map((tmpl) => (
              <div
                key={tmpl.id}
                className="crm-card p-4 flex flex-col justify-between gap-3 bg-white hover:border-teal-400 transition-colors"
              >
                <div>
                  <span className="inline-block px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 text-[10px] font-bold uppercase tracking-wider mb-1.5">
                    {tmpl.tag || tmpl.subtitle}
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900 m-0">
                    {tmpl.title}
                  </h3>
                  {tmpl.description && (
                    <p className="text-xs text-slate-500 mt-1 mb-0 line-clamp-2">
                      {tmpl.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handlePreviewLibraryTemplate(tmpl)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    disabled={importingId === tmpl.id}
                    onClick={() => importTemplate(tmpl)}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <Download size={13} />
                    {importingId === tmpl.id ? "Importing…" : "Import"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Email Editor Modal */}
      {isEmailModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? "Edit Email Template" : "New Email Template"}
          onClick={() => setIsEmailModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[680px] w-full p-0 overflow-hidden flex flex-col max-h-[90dvh]"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 m-0">
                {editingId ? "Edit Email Template" : "New Email Template"}
              </h2>
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Template Title
                </label>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm({ ...editForm, title: e.target.value })
                  }
                  placeholder="e.g. Wedding Inquiry Reply"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={editForm.subject}
                  onChange={(e) =>
                    setEditForm({ ...editForm, subject: e.target.value })
                  }
                  placeholder="e.g. Following up on your inquiry"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Email Body
                </label>
                <textarea
                  value={editForm.body}
                  onChange={(e) =>
                    setEditForm({ ...editForm, body: e.target.value })
                  }
                  placeholder="Hi [Client Name], ..."
                  rows={10}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm resize-y"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                className="btn btn-outline !py-2 !px-4 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEmailTemplate}
                className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5"
              >
                <Save size={14} /> {editingId ? "Save Changes" : "Create Template"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Send Email Modal */}
      {showSendModal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Send email template"
          onClick={() => setShowSendModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[480px] w-full p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-teal-50 text-teal-700 inline-flex items-center justify-center">
                  <Send size={16} />
                </span>
                <h2 className="text-base font-extrabold text-slate-900 m-0">
                  Send Email Template
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSendModal(false)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSendEmail} className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Select Contact
                  </label>
                  <select
                    value={sendFormData.contactId}
                    onChange={(e) =>
                      setSendFormData((p) => ({ ...p, contactId: e.target.value }))
                    }
                    required
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    <option value="">-- Choose a Client --</option>
                    {contacts.map((c) => (
                      <option key={c.Contact_ID} value={c.Contact_ID}>
                        {c.Name} ({c.Email || "No Email"})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Select Template
                  </label>
                  <select
                    value={sendFormData.templateId}
                    onChange={(e) =>
                      setSendFormData((p) => ({
                        ...p,
                        templateId: e.target.value,
                      }))
                    }
                    required
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm"
                  >
                    <option value="">-- Choose a Template --</option>
                    {templates.map((t) => (
                      <option key={t.Template_ID} value={t.Template_ID}>
                        {t.Title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSendModal(false)}
                  disabled={isSending}
                  className="btn btn-outline !py-2 !px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSending}
                  className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Send size={14} /> {isSending ? "Sending…" : "Send Email"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Universal Preview Modal (Email, Contract & Invoice) */}
      {previewTarget && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview: ${previewTarget.title}`}
          onClick={() => setPreviewTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[820px] w-full p-0 overflow-hidden flex flex-col max-h-[88dvh]"
          >
            <div className="px-6 py-4 border-b border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900 truncate m-0">
                  {previewTarget.title}
                </h3>
                {previewTarget.type === "email" && previewTarget.subject && (
                  <p className="text-xs text-slate-500 truncate mt-0.5 mb-0">
                    Subject: {previewTarget.subject}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewTarget.savedItem && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewTarget.savedItem!;
                      setPreviewTarget(null);
                      handleEditItem(target);
                    }}
                    className="btn btn-primary !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                  >
                    <Edit2 size={13} /> Edit Template
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewTarget(null)}
                  aria-label="Close preview"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-8 bg-slate-50">
              <div className="bg-white p-6 sm:p-8 rounded-xl border border-slate-200 shadow-xs">
                <div
                  className="prose prose-sm max-w-none text-slate-700"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(previewTarget.html) }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Contract/Invoice Builder */}
      {isDocumentModalOpen && (
        <ContractBuilder
          documentType={docType === "contract" ? "Contract" : "Invoice"}
          isTemplateMode={true}
          initialTitle={docForm.name}
          initialContent={docForm.content}
          onClose={() => setIsDocumentModalOpen(false)}
          onSave={(htmlContent, title) => saveDocumentTemplate(htmlContent, title)}
        />
      )}

      {/* Template Library Modal */}
      <TemplateLibraryModal
        isOpen={isLibraryModalOpen}
        defaultFilter={filter}
        importingId={importingId}
        onClose={() => setIsLibraryModalOpen(false)}
        onImport={importTemplate}
        onPreview={handlePreviewLibraryTemplate}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-20 sm:bottom-6 right-5 z-[10000] px-4 py-2.5 rounded-xl text-white font-bold text-xs sm:text-sm shadow-lg flex items-center gap-2 ${
            toast.type === "success" ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          {toast.type === "success" ? <Check size={16} /> : <X size={16} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
