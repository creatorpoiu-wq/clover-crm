"use client";

import { useEffect, useMemo, useRef, useState, use } from "react";
import {
  ArrowLeft,
  ChevronDown,
  Edit2,
  Plus,
  Trash2,
  Save,
  X,
  Briefcase,
  MapPin,
  Package,
  Calendar,
  DollarSign,
  Images,
  ArrowUpRight,
  ExternalLink,
  Copy,
  Check,
  Lock,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { slugifyName } from "@/lib/slugify";
import ContractBuilder from "@/components/ContractBuilder";
import InvoiceBuilder from "@/components/InvoiceBuilder";
import DeliverablesManager from "@/components/DeliverablesManager";
import { DatePicker } from "@/components/ui/DatePicker";
import LeadInquiryBriefCard, {
  ContactCommunicationItem,
} from "@/components/contacts/LeadInquiryBriefCard";
import ContactProjectsSection, {
  ContactInquiryItem,
} from "@/components/contacts/ContactProjectsSection";
import ContactInfoSidebar, {
  ContactProfile,
} from "@/components/contacts/ContactInfoSidebar";
import DraftReplyModal from "@/components/contacts/DraftReplyModal";
import { parseContactFormSubmission } from "@/lib/contact-inquiry-parser";
import PdfPreviewModal, { type PdfPreviewSource } from "@/components/PdfPreviewModal";
import SignaturePad from "signature_pad";
import { normalizeSignersMeta } from "@/lib/contract-signing";
import PortalClientFilesSection from "@/components/portal/PortalClientFilesSection";

interface Invoice {
  Invoice_ID: number;
  Inquiry_ID?: number;
  Status: string;
  Issue_Date: string;
  Due_Date: string;
  Total_Amount: number;
  Invoice_Items?: { Item_ID: number; Description: string; Quantity: number; Price: number }[];
}

interface Contract {
  Contract_ID: number;
  Inquiry_ID?: number;
  Contract_Title: string;
  Status: string;
  Sent_Date: string;
  Signed_Date: string;
  Contract_Text?: string;
  Provider_Signature?: string;
  Client_Signature?: string;
  Signers?: unknown;
  Type?: string;
}

export default function ContactDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const unwrappedParams = use(params);
  const { id } = unwrappedParams;

  const [contact, setContact] = useState<ContactProfile | null>(null);
  const [inquiries, setInquiries] = useState<ContactInquiryItem[]>([]);
  const [communications, setCommunications] = useState<
    ContactCommunicationItem[]
  >([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [uploadedDocs, setUploadedDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");

  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [editForm, setEditForm] = useState<Partial<ContactProfile>>({});
  const [isSaving, setIsSaving] = useState(false);

  const [showLogCommModal, setShowLogCommModal] = useState(false);
  const [commInquiryId, setCommInquiryId] = useState("");
  const [commDate, setCommDate] = useState(
    new Date().toISOString().slice(0, 16)
  );
  const [commBy, setCommBy] = useState("Me");
  const [commMessage, setCommMessage] = useState("");
  const [commLoading, setCommLoading] = useState(false);

  const [draftReplyContext, setDraftReplyContext] = useState<{
    inquiryId?: number | null;
    subject?: string;
  } | null>(null);
  const [creatingProposalForId, setCreatingProposalForId] = useState<
    number | null
  >(null);
  const [showGalleryInfo, setShowGalleryInfo] = useState(false);

  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [noteText, setNoteText] = useState("");

  const [showContractBuilder, setShowContractBuilder] = useState(false);
  const [showInvoiceBuilder, setShowInvoiceBuilder] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfPreviewSource | null>(null);
  const [copiedPortalId, setCopiedPortalId] = useState<number | null>(null);
  const [countersignContract, setCountersignContract] = useState<Contract | null>(null);
  const [countersignSaving, setCountersignSaving] = useState(false);
  const countersignCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const countersignPadRef = useRef<SignaturePad | null>(null);
  const [coSignerContract, setCoSignerContract] = useState<Contract | null>(null);
  const [coSignerName, setCoSignerName] = useState("");
  const [coSignerEmail, setCoSignerEmail] = useState("");
  const [coSignerSaving, setCoSignerSaving] = useState(false);
  const [studioBranding, setStudioBranding] = useState<{
    companyName: string;
    businessLogo: string | null;
    businessAddress: string;
    brandColor: string;
  }>({ companyName: "", businessLogo: null, businessAddress: "", brandColor: "#0f766e" });
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [showCreateDropdown, setShowCreateDropdown] = useState(false);
  const createDropdownRef = useRef<HTMLDivElement | null>(null);

  const [showNewInquiryModal, setShowNewInquiryModal] = useState(false);
  const [newSessionForm, setNewSessionForm] = useState({
    Service_Type: "",
    Event_Date: "",
  });
  const [newInquiryForm, setNewInquiryForm] = useState({
    serviceType: "Wedding Photography",
    eventDate: "",
    estimatedValue: "",
    pipelineStage: "New Inquiry",
  });
  const [isCreatingInquiry, setIsCreatingInquiry] = useState(false);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadForm, setUploadForm] = useState({ title: "", type: "Contract" });
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const [selectedInquiry, setSelectedInquiry] =
    useState<ContactInquiryItem | null>(null);
  const [isEditingInquiry, setIsEditingInquiry] = useState(false);
  const [editInquiryForm, setEditInquiryForm] = useState<any>({});
  const [packages, setPackages] = useState<any[]>([]);
  const STAGES = [
    "New Inquiry",
    "Consultation",
    "Proposal Sent",
    "Booked",
    "Lost/Archived",
  ];

  const fetchContactData = () => {
    fetch(`/api/contacts/${id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setContact(data.contact);
          setEditForm(data.contact);
          const inqs: ContactInquiryItem[] = data.inquiries || [];
          setInquiries(inqs);
          if (inqs.length > 0 && !commInquiryId) {
            setCommInquiryId(String(inqs[0].Inquiry_ID));
          }
          setCommunications(data.communications || []);
          setInvoices(data.invoices || []);
          setContracts(data.contracts || []);
          setProposals(data.proposals || []);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  const fetchUploadedDocs = () => {
    fetch(`/api/contacts/${id}/documents`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setUploadedDocs(data.documents || []);
      })
      .catch(console.error);
  };

  useEffect(() => {
    fetchContactData();
    fetchUploadedDocs();
    fetch("/api/packages?type=packages")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setPackages(data.packages || []);
      })
      .catch(console.error);
    fetch("/api/settings")
      .then((res) => res.json())
      .then((d) => {
        const cfg = d.config || d;
        setStudioBranding({
          companyName: cfg.companyName || cfg.Company_Name || "",
          businessLogo: cfg.businessLogo || cfg.Business_Logo || null,
          businessAddress: cfg.businessAddress || cfg.Business_Address || "",
          brandColor: cfg.brandColor || cfg.Brand_Color || "#0f766e",
        });
      })
      .catch(() => {});
  }, [id]);

  // Close Create New dropdown on outside click or Escape
  useEffect(() => {
    if (!showCreateDropdown) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        createDropdownRef.current &&
        !createDropdownRef.current.contains(e.target as Node)
      ) {
        setShowCreateDropdown(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowCreateDropdown(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showCreateDropdown]);

  const getPortalHref = (inquiryId: number) => {
    const slug = slugifyName(contact?.Name || "client");
    return `/portal/${slug}-${inquiryId}`;
  };

  const handleCopyPortalLink = async (inq: ContactInquiryItem) => {
    const path = getPortalHref(inq.Inquiry_ID);
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const fullUrl = `${origin}${path}`;
    let pin: string | null = inq.Questionnaire_Data?._portalPin || null;
    if (!pin) {
      try {
        const res = await fetch("/api/inquiries", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: inq.Inquiry_ID, ensurePortalPinFlag: true }),
        });
        const json = await res.json();
        if (json.success && json.portalPin) {
          pin = String(json.portalPin);
          setInquiries((prev) =>
            prev.map((row) =>
              row.Inquiry_ID === inq.Inquiry_ID
                ? { ...row, Questionnaire_Data: { ...(row.Questionnaire_Data || {}), _portalPin: pin } }
                : row
            )
          );
        }
      } catch {
        // Fallback to URL only
      }
    }
    const text = pin ? `Client Portal: ${fullUrl}\nAccess PIN: ${pin}` : fullUrl;
    navigator.clipboard?.writeText(text);
    setCopiedPortalId(inq.Inquiry_ID);
    setTimeout(() => setCopiedPortalId(null), 2000);
  };

  // Infer best Lead Source from contact record or parsed form submissions
  const resolvedLeadSource = useMemo(() => {
    if (contact?.Lead_Source && contact.Lead_Source.trim()) {
      return contact.Lead_Source.trim();
    }
    for (const c of communications) {
      const parsed = parseContactFormSubmission(c.Message);
      if (parsed.leadSource) return parsed.leadSource;
    }
    return null;
  }, [contact?.Lead_Source, communications]);

  // Compute sub-tab item counts
  const tabDefinitions = useMemo(() => {
    const uploadedContractCount = uploadedDocs.filter(
      (d) => d.Type === "Contract"
    ).length;
    const uploadedInvoiceCount = uploadedDocs.filter(
      (d) => d.Type === "Invoice"
    ).length;

    return [
      { id: "overview", label: "Overview", count: 0 },
      { id: "proposals", label: "Proposals", count: proposals.length },
      {
        id: "communications",
        label: "Communications",
        count: communications.length,
      },
      {
        id: "documents",
        label: "Documents",
        count: contracts.length + uploadedContractCount,
      },
      {
        id: "payments",
        label: "Payments",
        count: invoices.length + uploadedInvoiceCount,
      },
      { id: "sessions", label: "Sessions", count: inquiries.length },
      { id: "deliverables", label: "Deliverables", count: inquiries.length },
    ];
  }, [
    proposals.length,
    communications.length,
    contracts.length,
    invoices.length,
    inquiries.length,
    uploadedDocs,
  ]);

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        Loading contact details...
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="p-8 text-center text-red-500 text-sm">
        Contact not found.
      </div>
    );
  }

  const handleUploadDocument = async () => {
    if (!uploadFile || !uploadForm.title)
      return alert("Please select a file and provide a title.");
    setIsUploading(true);

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const fileData = e.target?.result as string;

        const res = await fetch(`/api/contacts/${id}/documents`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: uploadForm.title,
            type: uploadForm.type,
            fileType: uploadFile.type,
            fileData: fileData,
          }),
        });

        const data = await res.json();
        if (data.success) {
          setUploadedDocs([data.document, ...uploadedDocs]);
          setShowUploadModal(false);
          setUploadForm({ title: "", type: "Contract" });
          setUploadFile(null);
        } else {
          alert("Error: " + data.error);
        }
        setIsUploading(false);
      };
      reader.readAsDataURL(uploadFile);
    } catch (err) {
      console.error(err);
      setIsUploading(false);
    }
  };

  const handleDeleteUploadedDoc = async (docId: number) => {
    if (!confirm("Delete this uploaded document?")) return;
    try {
      const res = await fetch(`/api/contacts/${id}/documents?docId=${docId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setUploadedDocs(uploadedDocs.filter((d) => d.Document_ID !== docId));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteCommunication = async (commId: number) => {
    if (!confirm("Are you sure you want to delete this communication?")) return;
    try {
      const res = await fetch(`/api/communications/${commId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setCommunications((prev) =>
          prev.filter((c) => c.Communication_ID !== commId)
        );
      } else {
        alert("Failed to delete communication.");
      }
    } catch (e) {
      console.error(e);
      alert("Error deleting communication.");
    }
  };

  const handleCreateProposalQuick = async (
    inquiryId?: number | null,
    serviceHint?: string | null,
    sourceKey?: number
  ) => {
    setCreatingProposalForId(sourceKey ?? -1);
    try {
      const firstName = contact.Name.split(" ")[0] || "Client";
      const cleanService = (serviceHint || "Photography")
        .replace(/^Form Submission:\s*/i, "")
        .trim();
      const res = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${firstName}'s ${cleanService} Proposal`,
          contactId: contact.Contact_ID,
          inquiryId: inquiryId || inquiries[0]?.Inquiry_ID || null,
        }),
      });
      const data = await res.json();
      if (data.success && data.proposal?.Proposal_ID) {
        router.push(`/dashboard/proposals/${data.proposal.Proposal_ID}`);
      } else {
        router.push(`/dashboard/proposals?client=${contact.Contact_ID}`);
      }
    } catch {
      router.push(`/dashboard/proposals?client=${contact.Contact_ID}`);
    } finally {
      setCreatingProposalForId(null);
    }
  };

  const handleDraftReplyForComm = (comm: ContactCommunicationItem) => {
    const linkedInq =
      inquiries.find((i) => i.Inquiry_ID === comm.Inquiry_ID) || inquiries[0];
    const parsed = parseContactFormSubmission(comm.Message);
    const topic = parsed.service || linkedInq?.Service_Type || "Photography";
    setDraftReplyContext({
      inquiryId: linkedInq?.Inquiry_ID || null,
      subject: `Re: ${topic} Inquiry`,
    });
  };

  const handleSaveInfo = async () => {
    setIsSaving(true);
    try {
      const res = await fetch(`/api/contacts/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      if (res.ok) {
        setContact(editForm as ContactProfile);
        setIsEditingInfo(false);
      } else {
        const err = await res.json();
        alert(
          "Could not save: " +
            err.error +
            ". Have you added Company/Address columns to the database?"
        );
      }
    } catch (error) {
      console.error(error);
      alert("Failed to update contact info");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingInquiry(true);
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: id,
          serviceType: newInquiryForm.serviceType,
          eventDate: newInquiryForm.eventDate,
          estimatedValue: newInquiryForm.estimatedValue,
          pipelineStage: newInquiryForm.pipelineStage,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowNewInquiryModal(false);
        setNewInquiryForm({
          serviceType: "Wedding Photography",
          eventDate: "",
          estimatedValue: "",
          pipelineStage: "New Inquiry",
        });
        fetchContactData();
      } else {
        alert("Failed to create inquiry: " + data.error);
      }
    } catch (error) {
      console.error(error);
      alert("Failed to create inquiry");
    } finally {
      setIsCreatingInquiry(false);
    }
  };

  const handleUpdateInquiry = async () => {
    if (!selectedInquiry) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/inquiries", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedInquiry.Inquiry_ID,
          Contact_ID: id,
          Package_ID: editInquiryForm.Package_ID,
          Service_Type: editInquiryForm.Service_Type,
          Pipeline_Stage: editInquiryForm.Pipeline_Stage,
          Estimated_Value: editInquiryForm.Estimated_Value,
          Event_Date: editInquiryForm.Event_Date,
        }),
      });
      if (res.ok) {
        setSelectedInquiry(null);
        setIsEditingInquiry(false);
        fetchContactData();
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteInquiryById = async (inquiryId: number) => {
    if (!confirm("Delete this project/inquiry?")) return;
    try {
      const res = await fetch(`/api/inquiries?id=${inquiryId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        if (selectedInquiry?.Inquiry_ID === inquiryId) {
          setSelectedInquiry(null);
          setIsEditingInquiry(false);
        }
        fetchContactData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveNote = async () => {
    setIsSaving(true);
    try {
      const updatedNotes = contact?.Notes
        ? `${contact.Notes}\n\n${noteText}`
        : noteText;
      const res = await fetch(`/api/contacts/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...contact, Notes: updatedNotes }),
      });
      if (res.ok) {
        setContact({ ...contact, Notes: updatedNotes } as ContactProfile);
        setEditForm({ ...editForm, Notes: updatedNotes });
        setIsNoteModalOpen(false);
        setNoteText("");
      } else {
        const err = await res.json();
        alert(
          "Could not save note: " +
            err.error +
            ". Have you added the Notes column to the database?"
        );
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogComm = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetInquiryId =
      commInquiryId || (inquiries[0] ? String(inquiries[0].Inquiry_ID) : "");
    if (!targetInquiryId) {
      alert("Please create or select a project/inquiry first.");
      return;
    }
    setCommLoading(true);
    try {
      const res = await fetch("/api/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquiryId: parseInt(targetInquiryId, 10),
          contactDate: commDate.replace("T", " ") + ":00",
          contactBy: commBy,
          message: commMessage,
        }),
      });
      if (res.ok) {
        setShowLogCommModal(false);
        setCommMessage("");
        fetchContactData();
      } else {
        alert("Failed to log communication.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCommLoading(false);
    }
  };

  const handleCreateSession = async () => {
    setIsSaving(true);
    try {
      const res = await fetch(`/api/inquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: id,
          Service_Type: newSessionForm.Service_Type,
          Event_Date: newSessionForm.Event_Date,
        }),
      });
      if (res.ok) {
        setShowSessionModal(false);
        setNewSessionForm({ Service_Type: "", Event_Date: "" });
        fetchContactData();
      } else {
        const err = await res.json();
        alert("Could not create session: " + err.error);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  const getLinkedInquiryForComm = (comm: ContactCommunicationItem) => {
    if (comm.Inquiry_ID != null) {
      const match = inquiries.find(
        (inq) => Number(inq.Inquiry_ID) === Number(comm.Inquiry_ID)
      );
      if (match) return match;
    }
    return inquiries[0] || null;
  };

  return (
    <>
      <div className="animate-fade-in w-full max-w-[1400px] mx-auto px-3 sm:px-5 lg:px-6 py-4 overflow-x-clip">
        {/* Top Breadcrumb + Contact Header */}
        <div className="mb-1.5">
          <Link
            href="/dashboard/contacts"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-700 no-underline transition-colors"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            <span>Contacts</span>
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <h1 className="text-2xl sm:text-[1.75rem] font-semibold text-slate-900 m-0 break-words leading-tight">
              {contact.Name}
            </h1>
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shrink-0 ${
                contact.Status === "Client"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {contact.Status || "LEAD"}
            </span>
          </div>

          <div
            className="flex items-center gap-2.5 relative shrink-0"
            ref={createDropdownRef}
          >
            {inquiries.length > 0 && (
              <a
                href={getPortalHref(inquiries[0].Inquiry_ID)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d5ece3] bg-[#e8f5f0] hover:bg-[#d5ece3] text-[#2f7d61] text-sm font-semibold no-underline transition-colors"
                title="Open latest project's Client Portal"
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>Client Portal</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setShowCreateDropdown((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={showCreateDropdown}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4da685] hover:bg-[#3f8f71] text-white text-sm font-semibold border-0 cursor-pointer transition-colors shadow-xs"
            >
              <span>Create New</span>
              <ChevronDown
                size={15}
                className={`transition-transform duration-150 ${
                  showCreateDropdown ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>

            {showCreateDropdown && (
              <div
                role="menu"
                className="absolute top-full right-0 mt-2 w-44 rounded-xl bg-white shadow-lg border border-[#efede7] z-50 overflow-hidden py-1"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowCreateDropdown(false);
                    setShowNewInquiryModal(true);
                  }}
                  className="block w-full text-left px-4 py-2.5 bg-transparent hover:bg-slate-50 border-0 border-b border-[#f0efe9] text-sm text-slate-900 cursor-pointer"
                >
                  New Project
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowCreateDropdown(false);
                    setShowSessionModal(true);
                  }}
                  className="block w-full text-left px-4 py-2.5 bg-transparent hover:bg-slate-50 border-0 border-b border-[#f0efe9] text-sm text-slate-900 cursor-pointer"
                >
                  New Session
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowCreateDropdown(false);
                    setShowInvoiceBuilder(true);
                  }}
                  className="block w-full text-left px-4 py-2.5 bg-transparent hover:bg-slate-50 border-0 border-b border-[#f0efe9] text-sm text-slate-900 cursor-pointer"
                >
                  New Invoice
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowCreateDropdown(false);
                    setShowContractBuilder(true);
                  }}
                  className="block w-full text-left px-4 py-2.5 bg-transparent hover:bg-slate-50 border-0 text-sm text-slate-900 cursor-pointer"
                >
                  New Contract
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Sub-Navigation Tabs (single-row scrollable with count badges) */}
        <div
          role="tablist"
          aria-label="Contact sections"
          className="flex flex-nowrap items-center gap-6 sm:gap-7 border-b border-[#f0efe9] mb-7 overflow-x-auto no-scrollbar"
          style={{ scrollSnapType: "inline proximity" }}
        >
          {tabDefinitions.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`contact-tab-${tab.id}`}
                aria-selected={isSelected}
                onClick={(e) => {
                  setActiveTab(tab.id);
                  e.currentTarget.scrollIntoView({
                    block: "nearest",
                    inline: "nearest",
                  });
                }}
                style={{ scrollSnapAlign: "start" }}
                className={`relative flex-none inline-flex items-center gap-1.5 py-2.5 bg-transparent border-0 text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  isSelected
                    ? "text-slate-900 after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-[#4da685]"
                    : "text-slate-400 hover:text-slate-700"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`inline-flex items-center justify-center min-w-[20px] h-[18px] px-1.5 rounded-full text-[11px] font-semibold tabular-nums ${
                      isSelected
                        ? "bg-[#e8f5f0] text-[#2b7a5e]"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div
            role="tabpanel"
            aria-labelledby="contact-tab-overview"
            className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-10 items-start"
          >
            {/* Left Column (2/3) */}
            <div className="lg:col-span-2 min-w-0 space-y-9">
              {/* 1. Richer Projects Section */}
              <ContactProjectsSection
                contactName={contact.Name}
                contactLeadSource={resolvedLeadSource}
                inquiries={inquiries}
                communications={communications}
                onAddProject={() => setShowNewInquiryModal(true)}
                onSelectProject={(inq, openEdit = false) => {
                  setSelectedInquiry(inq);
                  setEditInquiryForm(inq);
                  setIsEditingInquiry(openEdit);
                }}
                onCreateProposalForProject={(inq) =>
                  handleCreateProposalQuick(
                    inq.Inquiry_ID,
                    inq.Service_Type,
                    inq.Inquiry_ID
                  )
                }
                onOpenDeliverablesTab={() => setActiveTab("deliverables")}
                onCopyPortalLink={handleCopyPortalLink}
                onDeleteProject={(inq) =>
                  handleDeleteInquiryById(inq.Inquiry_ID)
                }
              />

              {/* 2. Recent Conversations with Structured Lead Inquiry Briefs */}
              <section aria-labelledby="recent-conversations-heading" className="min-w-0">
                <div className="flex items-center justify-between border-b border-[#f0efe9] pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    <h2
                      id="recent-conversations-heading"
                      className="text-base font-semibold text-slate-900 m-0"
                    >
                      Recent Conversations
                    </h2>
                    {communications.length > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600 tabular-nums">
                        {communications.length}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {communications.length > 3 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab("communications")}
                        className="text-xs font-semibold text-[#4da685] hover:text-[#358567] bg-transparent border-0 cursor-pointer"
                      >
                        View all ({communications.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (inquiries[0] && !commInquiryId) {
                          setCommInquiryId(String(inquiries[0].Inquiry_ID));
                        }
                        setShowLogCommModal(true);
                      }}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#4da685] hover:bg-emerald-50 bg-transparent border-0 cursor-pointer transition-colors"
                      title="Log Communication"
                      aria-label="Log new conversation"
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </div>

                {communications.length > 0 ? (
                  <div className="space-y-4">
                    {communications.slice(0, 3).map((comm) => {
                      const linkedInq = getLinkedInquiryForComm(comm);
                      const parsed = parseContactFormSubmission(comm.Message);
                      return (
                        <LeadInquiryBriefCard
                          key={comm.Communication_ID}
                          comm={comm}
                          contactName={contact.Name}
                          fallbackEventDate={linkedInq?.Event_Date}
                          fallbackLeadSource={resolvedLeadSource}
                          questionnaireData={linkedInq?.Questionnaire_Data}
                          onDelete={handleDeleteCommunication}
                          onDraftReply={handleDraftReplyForComm}
                          onCreateProposal={(c) =>
                            handleCreateProposalQuick(
                              c.Inquiry_ID || linkedInq?.Inquiry_ID,
                              parsed.service || linkedInq?.Service_Type,
                              c.Communication_ID
                            )
                          }
                          isCreatingProposal={
                            creatingProposalForId === comm.Communication_ID
                          }
                        />
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#e5e3db] bg-[#fafaf8] px-4 py-6 text-center">
                    <p className="text-sm text-slate-400 m-0">
                      No conversations from this contact yet.
                    </p>
                  </div>
                )}
              </section>

              {/* 3. Actionable Client Gallery Collections */}
              <section aria-labelledby="client-galleries-heading" className="min-w-0">
                <div className="flex items-center justify-between border-b border-[#f0efe9] pb-3 mb-4">
                  <h2
                    id="client-galleries-heading"
                    className="text-base font-semibold text-slate-900 m-0"
                  >
                    Client Gallery Collections
                  </h2>
                  <Link
                    href="/dashboard/galleries"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#faf9f6] hover:bg-emerald-50 text-[#2b7a5e] border border-[#dcece5] text-xs font-semibold no-underline transition-colors"
                  >
                    <Images size={13} aria-hidden="true" />
                    <span>Open Galleries</span>
                    <ArrowUpRight size={12} aria-hidden="true" />
                  </Link>
                </div>

                <div className="rounded-xl border border-[#efede7] bg-[#fafaf8] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-sm text-slate-500 m-0">
                      No collections linked to this contact yet.{" "}
                      <button
                        type="button"
                        onClick={() => setShowGalleryInfo((prev) => !prev)}
                        className="text-[#4da685] hover:underline font-medium bg-transparent border-0 p-0 cursor-pointer"
                      >
                        Learn more
                      </button>
                    </p>
                    {showGalleryInfo && (
                      <p className="text-xs text-slate-500 leading-relaxed m-0 pt-1">
                        Create a photo or video gallery collection in Galleries
                        and assign it to{" "}
                        <span className="font-semibold text-slate-700">
                          {contact.Name}
                        </span>{" "}
                        to deliver high-resolution downloads, favorites, and
                        print store access.
                      </p>
                    )}
                  </div>

                  <Link
                    href="/dashboard/galleries"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-semibold no-underline shrink-0 transition-colors"
                  >
                    <Plus size={14} className="text-[#4da685]" aria-hidden="true" />
                    <span>Link or Create Gallery</span>
                  </Link>
                </div>
              </section>
            </div>

            {/* Right Column (1/3) — Actionable Contact Info Sidebar */}
            <div className="lg:col-span-1 min-w-0">
              <ContactInfoSidebar
                contact={contact}
                resolvedLeadSource={resolvedLeadSource}
                isEditingInfo={isEditingInfo}
                editForm={editForm}
                isSaving={isSaving}
                onStartEdit={() => setIsEditingInfo(true)}
                onCancelEdit={() => {
                  setIsEditingInfo(false);
                  setEditForm(contact);
                }}
                onSaveEdit={handleSaveInfo}
                onChangeEditForm={setEditForm}
                onOpenNoteModal={() => setIsNoteModalOpen(true)}
              />
            </div>
          </div>
        )}

        {/* DOCUMENTS TAB */}
        {activeTab === "documents" && (
          <div
            role="tabpanel"
            aria-labelledby="contact-tab-documents"
            className="bg-white p-5 sm:p-8 rounded-xl border border-[#f0efe9]"
          >
            <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
              <h2 className="text-lg font-semibold text-slate-900 m-0">
                Documents &amp; Contracts
              </h2>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setUploadForm({ title: "", type: "Contract" });
                    setShowUploadModal(true);
                  }}
                  className="bg-white text-[#4da685] border border-[#4da685] px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer hover:bg-emerald-50 transition-colors"
                >
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => setShowContractBuilder(true)}
                  className="bg-[#4da685] hover:bg-[#3f8f71] text-white border-0 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors"
                >
                  New Contract
                </button>
              </div>
            </div>

            {contracts.length > 0 ? (
              <div className="space-y-4">
                {contracts.map((c) => (
                  <div
                    key={c.Contract_ID}
                    className="flex flex-wrap justify-between items-center gap-4 p-4 sm:p-5 border border-[#f0efe9] rounded-xl"
                  >
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 m-0 mb-1">
                        {c.Contract_Title || "Untitled Contract"}
                      </h3>
                      <div className="text-xs sm:text-sm text-slate-400">
                        {c.Sent_Date
                          ? `Sent: ${new Date(c.Sent_Date).toLocaleDateString()}`
                          : "Not Sent"}
                        {c.Signed_Date &&
                          ` • Signed: ${new Date(
                            c.Signed_Date
                          ).toLocaleDateString()}`}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`text-xs font-bold px-3 py-1 rounded-full uppercase ${
                          c.Status === "Signed"
                            ? "bg-[#e8f5f0] text-[#4da685]"
                            : c.Status === "Partially Signed"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-[#fff8f0] text-[#d97706]"
                        }`}
                      >
                        {c.Status}
                      </span>
                      {!c.Provider_Signature && (
                        <button
                          type="button"
                          onClick={() => {
                            setCountersignContract(c);
                            setTimeout(() => {
                              if (countersignCanvasRef.current) {
                                const cnv = countersignCanvasRef.current;
                                const ratio = Math.max(window.devicePixelRatio || 1, 1);
                                cnv.width = cnv.offsetWidth * ratio;
                                cnv.height = cnv.offsetHeight * ratio;
                                const ctx = cnv.getContext("2d");
                                if (ctx) ctx.scale(ratio, ratio);
                                countersignPadRef.current = new SignaturePad(cnv, {
                                  minWidth: 1,
                                  maxWidth: 2.5,
                                  penColor: "#0f172a",
                                });
                              }
                            }, 50);
                          }}
                          className="bg-transparent border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs px-2.5 py-1 rounded-lg cursor-pointer"
                        >
                          Countersign
                        </button>
                      )}
                      {c.Status !== "Signed" && !normalizeSignersMeta(c.Signers).requireDualClientSigners && (
                        <button
                          type="button"
                          onClick={() => {
                            setCoSignerContract(c);
                            setCoSignerName("");
                            setCoSignerEmail("");
                          }}
                          className="bg-transparent border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs px-2.5 py-1 rounded-lg cursor-pointer"
                        >
                          + Partner 2
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (c.Contract_Text) {
                            const linkedInq = inquiries.find(
                              (i) => i.Inquiry_ID === c.Inquiry_ID
                            );
                            setPdfPreview({
                              kind: "contract",
                              options: {
                                title: c.Contract_Title || "Contract",
                                companyName: studioBranding.companyName || "Your Studio",
                                businessLogo: studioBranding.businessLogo,
                                businessAddress: studioBranding.businessAddress,
                                clientName: contact?.Name || "",
                                clientEmail: contact?.Email || "",
                                serviceType: linkedInq?.Service_Type || "",
                                status: c.Status,
                                sentDate: c.Sent_Date,
                                signedDate: c.Signed_Date,
                                contractHtml: c.Contract_Text,
                                providerSignature: c.Provider_Signature || null,
                                clientSignature: c.Client_Signature || null,
                                accentColor: studioBranding.brandColor,
                                documentType: c.Type || "Contract",
                                rawSigners: c.Signers,
                              },
                            });
                          } else {
                            router.push("/dashboard/finance");
                          }
                        }}
                        className="bg-transparent border-0 text-[#4da685] font-semibold text-sm cursor-pointer hover:underline"
                      >
                        View
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400 text-sm text-center py-10 m-0">
                No contracts have been generated for this contact.
              </p>
            )}

            {uploadedDocs.filter((d) => d.Type === "Contract").length > 0 && (
              <div className="mt-8 pt-6 border-t border-[#f0efe9]">
                <h3 className="text-base font-semibold text-slate-900 mb-4">
                  Uploaded Contracts
                </h3>
                <div className="space-y-3">
                  {uploadedDocs
                    .filter((d) => d.Type === "Contract")
                    .map((doc) => (
                      <div
                        key={doc.Document_ID}
                        className="flex flex-wrap justify-between items-center gap-3 p-4 border border-[#f0efe9] rounded-xl bg-[#fafafa]"
                      >
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold m-0 mb-0.5 text-slate-900 break-words">
                            {doc.Title}
                          </h4>
                          <div className="text-xs text-slate-400">
                            Uploaded:{" "}
                            {new Date(doc.Upload_Date).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="flex gap-4">
                          <button
                            type="button"
                            onClick={() =>
                              setPdfPreview({
                                kind: "uploaded",
                                title: doc.Title || "Uploaded Document",
                                fileData: doc.File_Data,
                              })
                            }
                            className="bg-transparent border-0 text-[#4da685] font-semibold cursor-pointer text-sm hover:underline"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteUploadedDoc(doc.Document_ID)
                            }
                            className="bg-transparent border-0 text-red-500 font-semibold cursor-pointer text-sm"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* PAYMENTS TAB */}
        {activeTab === "payments" && (
          <div
            role="tabpanel"
            aria-labelledby="contact-tab-payments"
            className="bg-white p-5 sm:p-8 rounded-xl border border-[#f0efe9]"
          >
            <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
              <h2 className="text-lg font-semibold text-slate-900 m-0">
                Invoices &amp; Payments
              </h2>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setUploadForm({ title: "", type: "Invoice" });
                    setShowUploadModal(true);
                  }}
                  className="bg-white text-[#4da685] border border-[#4da685] px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer hover:bg-emerald-50 transition-colors"
                >
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => setShowInvoiceBuilder(true)}
                  className="bg-[#4da685] hover:bg-[#3f8f71] text-white border-0 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors"
                >
                  New Invoice
                </button>
              </div>
            </div>

            {invoices.length > 0 ? (
              <div className="space-y-4">
                {invoices.map((inv) => (
                  <div
                    key={inv.Invoice_ID}
                    className="flex flex-wrap justify-between items-center gap-4 p-4 sm:p-5 border border-[#f0efe9] rounded-xl"
                  >
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 m-0 mb-1">
                        Invoice #{inv.Invoice_ID}
                      </h3>
                      <div className="text-xs sm:text-sm text-slate-400">
                        {inv.Issue_Date
                          ? `Issued: ${new Date(
                              inv.Issue_Date
                            ).toLocaleDateString()}`
                          : "Draft"}
                        {inv.Due_Date &&
                          ` • Due: ${new Date(
                            inv.Due_Date
                          ).toLocaleDateString()}`}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                      <div className="text-lg font-bold text-slate-900 tabular-nums">
                        ${(inv.Total_Amount || 0).toFixed(2)}
                      </div>
                      <span
                        className={`text-xs font-bold px-3 py-1 rounded-full uppercase ${
                          inv.Status === "Paid"
                            ? "bg-[#e8f5f0] text-[#4da685]"
                            : inv.Status === "Draft"
                            ? "bg-slate-100 text-slate-500"
                            : "bg-[#fff8f0] text-[#d97706]"
                        }`}
                      >
                        {inv.Status}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const linkedInq = inquiries.find(
                            (i) => i.Inquiry_ID === inv.Inquiry_ID
                          );
                          setPdfPreview({
                            kind: "invoice",
                            options: {
                              invoiceNumber: inv.Invoice_ID,
                              companyName: studioBranding.companyName || "Your Studio",
                              businessLogo: studioBranding.businessLogo,
                              businessAddress: studioBranding.businessAddress,
                              clientName: contact?.Name || "",
                              clientEmail: contact?.Email || "",
                              serviceType: linkedInq?.Service_Type || "",
                              issueDate: inv.Issue_Date,
                              dueDate: inv.Due_Date,
                              status: inv.Status,
                              lineItems: (inv.Invoice_Items || []).map((it) => ({
                                description: it.Description,
                                quantity: Number(it.Quantity || 1),
                                price: Number(it.Price || 0),
                              })),
                              totalAmount: Number(inv.Total_Amount || 0),
                              accentColor: studioBranding.brandColor,
                            },
                          });
                        }}
                        className="bg-transparent border-0 text-[#4da685] font-semibold text-sm cursor-pointer hover:underline"
                      >
                        View
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400 text-sm text-center py-10 m-0">
                No invoices exist for this contact.
              </p>
            )}

            {uploadedDocs.filter((d) => d.Type === "Invoice").length > 0 && (
              <div className="mt-8 pt-6 border-t border-[#f0efe9]">
                <h3 className="text-base font-semibold text-slate-900 mb-4">
                  Uploaded Invoices
                </h3>
                <div className="space-y-3">
                  {uploadedDocs
                    .filter((d) => d.Type === "Invoice")
                    .map((doc) => (
                      <div
                        key={doc.Document_ID}
                        className="flex flex-wrap justify-between items-center gap-3 p-4 border border-[#f0efe9] rounded-xl bg-[#fafafa]"
                      >
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold m-0 mb-0.5 text-slate-900 break-words">
                            {doc.Title}
                          </h4>
                          <div className="text-xs text-slate-400">
                            Uploaded:{" "}
                            {new Date(doc.Upload_Date).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="flex gap-4">
                          <button
                            type="button"
                            onClick={() =>
                              setPdfPreview({
                                kind: "uploaded",
                                title: doc.Title || "Uploaded Document",
                                fileData: doc.File_Data,
                              })
                            }
                            className="bg-transparent border-0 text-[#4da685] font-semibold cursor-pointer text-sm hover:underline"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteUploadedDoc(doc.Document_ID)
                            }
                            className="bg-transparent border-0 text-red-500 font-semibold cursor-pointer text-sm"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SESSIONS TAB */}
        {activeTab === "sessions" && (
          <div
            role="tabpanel"
            aria-labelledby="contact-tab-sessions"
            className="bg-white p-5 sm:p-8 rounded-xl border border-[#f0efe9]"
          >
            <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
              <h2 className="text-lg font-semibold text-slate-900 m-0">
                Booked Sessions
              </h2>
              <button
                type="button"
                onClick={() => setShowSessionModal(true)}
                className="bg-[#4da685] hover:bg-[#3f8f71] text-white border-0 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors"
              >
                New Session
              </button>
            </div>

            {inquiries.length > 0 ? (
              <div className="space-y-4">
                {inquiries.map((inq) => (
                  <div
                    key={inq.Inquiry_ID}
                    className="flex flex-wrap justify-between items-center gap-4 p-4 sm:p-5 border border-[#f0efe9] rounded-xl hover:shadow-sm transition-shadow"
                  >
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 m-0 mb-1">
                        {inq.Service_Type || "Custom Project"}
                      </h3>
                      <div className="text-xs text-slate-500 flex flex-wrap gap-3">
                        {inq.Event_Date && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={12} className="text-slate-400" />
                            {new Date(inq.Event_Date).toLocaleDateString()}
                          </span>
                        )}
                        {inq.Estimated_Value && (
                          <span className="inline-flex items-center gap-1">
                            <DollarSign size={12} className="text-[#4da685]" />
                            {Number(inq.Estimated_Value).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-bold px-3 py-1 rounded-full uppercase bg-[#e8f0fe] text-[#1a73e8]">
                        {inq.Pipeline_Stage}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedInquiry(inq);
                          setEditInquiryForm(inq);
                          setIsEditingInquiry(false);
                        }}
                        className="bg-[#4da685] hover:bg-[#3f8f71] text-white border-0 px-3.5 py-1.5 rounded-lg font-semibold cursor-pointer text-xs transition-colors"
                      >
                        Manage
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400 text-sm text-center py-10 m-0">
                No sessions booked yet.
              </p>
            )}
          </div>
        )}

        {/* PROPOSALS TAB */}
        {activeTab === "proposals" && (
          <div
            role="tabpanel"
            aria-labelledby="contact-tab-proposals"
            className="flex flex-col gap-6"
          >
            <div className="bg-white p-5 sm:p-8 rounded-xl border border-[#f0efe9]">
              <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
                <h2 className="text-lg font-semibold text-slate-900 m-0">
                  Proposals Sent
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    handleCreateProposalQuick(
                      inquiries[0]?.Inquiry_ID,
                      inquiries[0]?.Service_Type,
                      -2
                    )
                  }
                  className="bg-[#4da685] hover:bg-[#3f8f71] text-white border-0 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors"
                >
                  New Proposal
                </button>
              </div>

              {proposals.length > 0 ? (
                <div className="space-y-4">
                  {proposals.map((p) => (
                    <div
                      key={p.Proposal_ID}
                      className="flex flex-wrap justify-between items-center gap-4 p-4 sm:p-5 border border-[#f0efe9] rounded-xl"
                    >
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-900 m-0 mb-1 break-words">
                          {p.Title || "Untitled Proposal"}
                        </h3>
                        <div className="text-xs sm:text-sm text-slate-400">
                          {p.Sent_At
                            ? `Sent: ${new Date(
                                p.Sent_At
                              ).toLocaleDateString()}`
                            : "Draft"}
                          {p.Accepted_At &&
                            ` • Accepted: ${new Date(
                              p.Accepted_At
                            ).toLocaleDateString()}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span
                          className={`text-xs font-bold px-3 py-1 rounded-full uppercase ${
                            p.Status === "Accepted"
                              ? "bg-[#e8f5f0] text-[#4da685]"
                              : p.Status === "Declined"
                              ? "bg-red-50 text-red-500"
                              : "bg-[#fff8f0] text-[#d97706]"
                          }`}
                        >
                          {p.Status}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            router.push(`/dashboard/proposals/${p.Proposal_ID}`)
                          }
                          className="bg-transparent border-0 text-[#4da685] font-semibold text-sm cursor-pointer hover:underline"
                        >
                          View
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 text-sm text-center py-10 m-0">
                  No proposals have been generated for this contact.
                </p>
              )}
            </div>

            {/* Questionnaire Answers */}
            <div className="bg-white p-5 sm:p-8 rounded-xl border border-[#f0efe9]">
              <h2 className="text-lg font-semibold text-slate-900 mb-5 mt-0">
                Questionnaire Answers
              </h2>
              {inquiries.filter(
                (inq) =>
                  inq.Questionnaire_Data &&
                  Object.keys(inq.Questionnaire_Data).length > 0
              ).length > 0 ? (
                <div className="space-y-5">
                  {inquiries
                    .filter(
                      (inq) =>
                        inq.Questionnaire_Data &&
                        Object.keys(inq.Questionnaire_Data).length > 0
                    )
                    .map((inq) => (
                      <div
                        key={inq.Inquiry_ID}
                        className="p-5 bg-slate-50 rounded-xl border border-slate-200"
                      >
                        <h3 className="text-base font-bold text-slate-900 mb-4 pb-2 border-b border-slate-200 mt-0">
                          {inq.Service_Type} -{" "}
                          {inq.Event_Date
                            ? new Date(inq.Event_Date).toLocaleDateString()
                            : "No Date"}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {Object.entries(inq.Questionnaire_Data || {})
                            .filter(
                              ([key]) =>
                                !key.startsWith("_") &&
                                key !== "Deliverable_Milestones"
                            )
                            .map(([key, value]) => (
                              <div key={key} className="min-w-0">
                                <div className="text-xs font-semibold text-slate-500 mb-0.5">
                                  {key}
                                </div>
                                <div className="text-sm text-slate-900 break-words">
                                  {String(value) || "-"}
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-slate-400 text-sm text-center py-10 m-0">
                  No questionnaire answers submitted yet.
                </p>
              )}
            </div>
          </div>
        )}

        {/* COMMUNICATIONS TAB */}
        {activeTab === "communications" && (
          <div
            role="tabpanel"
            aria-labelledby="contact-tab-communications"
            className="bg-white p-5 sm:p-8 rounded-xl border border-[#f0efe9]"
          >
            <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
              <h2 className="text-lg font-semibold text-slate-900 m-0">
                Communication History
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (inquiries[0] && !commInquiryId) {
                    setCommInquiryId(String(inquiries[0].Inquiry_ID));
                  }
                  setShowLogCommModal(true);
                }}
                className="bg-[#4da685] hover:bg-[#3f8f71] text-white border-0 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors"
              >
                Log Communication
              </button>
            </div>

            {communications.length > 0 ? (
              <div className="space-y-4">
                {communications.map((comm) => {
                  const linkedInq = getLinkedInquiryForComm(comm);
                  const parsed = parseContactFormSubmission(comm.Message);
                  return (
                    <LeadInquiryBriefCard
                      key={comm.Communication_ID}
                      comm={comm}
                      contactName={contact.Name}
                      fallbackEventDate={linkedInq?.Event_Date}
                      fallbackLeadSource={resolvedLeadSource}
                      questionnaireData={linkedInq?.Questionnaire_Data}
                      onDelete={handleDeleteCommunication}
                      onDraftReply={handleDraftReplyForComm}
                      onCreateProposal={(c) =>
                        handleCreateProposalQuick(
                          c.Inquiry_ID || linkedInq?.Inquiry_ID,
                          parsed.service || linkedInq?.Service_Type,
                          c.Communication_ID
                        )
                      }
                      isCreatingProposal={
                        creatingProposalForId === comm.Communication_ID
                      }
                    />
                  );
                })}
              </div>
            ) : (
              <p className="text-slate-400 text-sm text-center py-10 m-0">
                No communication history yet.
              </p>
            )}
          </div>
        )}

        {/* DELIVERABLES TAB */}
        {activeTab === "deliverables" && (
          <div
            role="tabpanel"
            aria-labelledby="contact-tab-deliverables"
            className="animate-fade-in flex flex-col gap-6"
          >
            {inquiries.length === 0 ? (
              <div className="p-10 text-center bg-[#fafafa] rounded-2xl border border-dashed border-slate-200 text-slate-500 text-sm">
                No projects found. Create a project/inquiry first to manage
                deliverables.
              </div>
            ) : (
              inquiries.map((inq) => (
                <div
                  key={inq.Inquiry_ID}
                  className="glass-panel p-5 sm:p-7 border border-[#f0efe9] rounded-2xl bg-white"
                >
                  <div className="mb-5 pb-4 border-b border-slate-100">
                    <h3 className="text-lg font-extrabold text-slate-900 m-0">
                      {inq.Service_Type || "Project"}
                    </h3>
                    <div className="text-sm text-slate-500 mt-1 flex flex-wrap gap-3">
                      <span>Stage: {inq.Pipeline_Stage}</span>
                      <span>•</span>
                      <span>
                        Date:{" "}
                        {inq.Event_Date
                          ? new Date(inq.Event_Date).toLocaleDateString()
                          : "TBD"}
                      </span>
                    </div>
                  </div>
                  <DeliverablesManager inquiryId={inq.Inquiry_ID} />
                  <div className="mt-5 pt-5 border-t border-slate-100">
                    <PortalClientFilesSection
                      inquiryId={inq.Inquiry_ID}
                      clientName="Studio"
                      initialFiles={
                        (() => {
                          try {
                            const raw = inq.Questionnaire_Data;
                            const parsed =
                              typeof raw === "string" ? JSON.parse(raw) : raw || {};
                            return Array.isArray(parsed?._client_files)
                              ? parsed._client_files
                              : [];
                          } catch {
                            return [];
                          }
                        })()
                      }
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Draft Reply Modal */}
      {draftReplyContext && (
        <DraftReplyModal
          contactId={contact.Contact_ID}
          contactName={contact.Name}
          contactEmail={contact.Email}
          inquiryId={draftReplyContext.inquiryId}
          defaultSubject={draftReplyContext.subject}
          onClose={() => setDraftReplyContext(null)}
          onSent={() => fetchContactData()}
        />
      )}

      {/* Log Communication Modal */}
      {showLogCommModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
          onClick={() => setShowLogCommModal(false)}
        >
          <div
            className="bg-white p-6 rounded-xl w-full max-w-md border border-slate-200 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900 m-0">
                Log Communication
              </h2>
              <button
                type="button"
                onClick={() => setShowLogCommModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 bg-transparent border-0 cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleLogComm} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Project / Inquiry
                </label>
                <select
                  value={commInquiryId}
                  onChange={(e) => setCommInquiryId(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">Select a project...</option>
                  {inquiries.map((inq) => (
                    <option key={inq.Inquiry_ID} value={inq.Inquiry_ID}>
                      {inq.Service_Type} ({inq.Pipeline_Stage})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Direction
                  </label>
                  <select
                    value={commBy}
                    onChange={(e) => setCommBy(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Me">You (Outgoing)</option>
                    <option value="Client">Client (Incoming)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Date &amp; Time
                  </label>
                  <input
                    type="datetime-local"
                    value={commDate}
                    onChange={(e) => setCommDate(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Notes / Message
                </label>
                <textarea
                  rows={4}
                  value={commMessage}
                  onChange={(e) => setCommMessage(e.target.value)}
                  placeholder="Summary of call, text, or email..."
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg resize-y"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLogCommModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-500 bg-transparent border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={commLoading}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#4da685] hover:bg-[#3f8f71] border-0 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {commLoading ? "Saving..." : "Log Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Note Modal */}
      {isNoteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 bg-slate-900/45 flex items-center justify-center p-4 z-50"
          onClick={() => {
            setIsNoteModalOpen(false);
            setNoteText("");
          }}
        >
          <div
            className="bg-white p-6 rounded-xl w-full max-w-md border border-slate-200 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold text-slate-900 mb-3 mt-0">
              Add a Note
            </h2>
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Type your note here..."
              className="w-full min-h-[120px] p-3 border border-[#e5e3db] rounded-lg mb-5 resize-y text-sm focus:outline-none focus:border-[#4da685]"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsNoteModalOpen(false);
                  setNoteText("");
                }}
                className="px-4 py-2 bg-transparent border border-slate-200 rounded-lg text-slate-500 cursor-pointer text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveNote}
                disabled={isSaving || !noteText.trim()}
                className="bg-[#4da685] hover:bg-[#3f8f71] text-white border-0 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {isSaving ? "Saving..." : "Save Note"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Session Modal */}
      {showSessionModal && (
        <div
          className="mobile-overlay open"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            zIndex: 100,
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: "100%",
              maxWidth: "400px",
              padding: "2rem",
              backgroundColor: "white",
            }}
          >
            <h2 className="text-lg font-semibold mb-5 text-slate-900 mt-0">
              New Session
            </h2>
            <div className="mb-4">
              <label className="block text-sm font-semibold mb-1.5 text-slate-700">
                Service Type
              </label>
              <input
                type="text"
                value={newSessionForm.Service_Type}
                onChange={(e) =>
                  setNewSessionForm({
                    ...newSessionForm,
                    Service_Type: e.target.value,
                  })
                }
                className="w-full p-2 border border-[#e5e3db] rounded-lg text-sm"
              />
            </div>
            <div className="mb-6">
              <label className="block text-sm font-semibold mb-1.5 text-slate-700">
                Event Date
              </label>
              <DatePicker
                value={newSessionForm.Event_Date}
                onChange={(val) =>
                  setNewSessionForm({ ...newSessionForm, Event_Date: val })
                }
                style={{
                  width: "100%",
                  padding: "0.5rem",
                  border: "1px solid #e5e3db",
                  borderRadius: "0.5rem",
                }}
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowSessionModal(false)}
                className="flex-1 py-2 bg-transparent border border-[#e5e3db] rounded-lg cursor-pointer font-semibold text-sm text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateSession}
                disabled={isSaving}
                className="flex-1 py-2 bg-[#4da685] text-white border-0 rounded-lg cursor-pointer font-semibold text-sm"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inquiry Preview / Edit Modal */}
      {selectedInquiry && (
        <div
          className="mobile-overlay open"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            zIndex: 100,
            backgroundColor: "rgba(15, 23, 42, 0.4)",
            backdropFilter: "blur(4px)",
            animation: "fadeIn 0.2s ease",
          }}
          onClick={() => setSelectedInquiry(null)}
        >
          <div
            className="glass-panel"
            style={{
              width: "100%",
              maxWidth: "550px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "2rem",
              backgroundColor: "white",
              position: "relative",
              borderRadius: "1.25rem",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedInquiry(null)}
              style={{
                position: "absolute",
                top: "1.25rem",
                right: "1.25rem",
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "var(--muted)",
              }}
              aria-label="Close modal"
            >
              <X size={20} />
            </button>

            <h2
              className="section-header"
              style={{
                border: "none",
                marginBottom: "1.5rem",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              {isEditingInquiry ? "Edit Inquiry" : "Inquiry Details"}
            </h2>

            {isEditingInquiry ? (
              <div className="flex flex-col gap-4">
                <div>
                  <label className="label">Service Type</label>
                  <input
                    type="text"
                    className="input"
                    value={editInquiryForm.Service_Type || ""}
                    onChange={(e) =>
                      setEditInquiryForm({
                        ...editInquiryForm,
                        Service_Type: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="label">Pipeline Stage</label>
                  <select
                    className="input"
                    value={editInquiryForm.Pipeline_Stage || ""}
                    onChange={(e) =>
                      setEditInquiryForm({
                        ...editInquiryForm,
                        Pipeline_Stage: e.target.value,
                      })
                    }
                  >
                    {STAGES.map((stage) => (
                      <option key={stage} value={stage}>
                        {stage}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Assigned Package</label>
                  <select
                    className="input"
                    value={editInquiryForm.Package_ID || ""}
                    onChange={(e) =>
                      setEditInquiryForm({
                        ...editInquiryForm,
                        Package_ID: e.target.value
                          ? Number(e.target.value)
                          : null,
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
                <div>
                  <label className="label">Event Date</label>
                  <DatePicker
                    className="input"
                    value={editInquiryForm.Event_Date || ""}
                    onChange={(val) =>
                      setEditInquiryForm({
                        ...editInquiryForm,
                        Event_Date: val,
                      })
                    }
                  />
                </div>
                <div>
                  <label className="label">Estimated Value ($)</label>
                  <input
                    type="number"
                    className="input"
                    value={editInquiryForm.Estimated_Value || ""}
                    onChange={(e) =>
                      setEditInquiryForm({
                        ...editInquiryForm,
                        Estimated_Value: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="flex gap-3 mt-2">
                  <button
                    type="button"
                    className="btn btn-primary flex-1"
                    onClick={handleUpdateInquiry}
                    disabled={isSaving}
                  >
                    <Save size={16} />{" "}
                    {isSaving ? "Saving..." : "Save Changes"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline flex-1"
                    onClick={() => setIsEditingInquiry(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                <div className="flex items-center gap-4 pb-5 border-b border-[#f0efe9]">
                  <div
                    style={{
                      width: "52px",
                      height: "52px",
                      borderRadius: "50%",
                      background:
                        "linear-gradient(135deg, var(--primary) 0%, #2dd4bf 100%)",
                      color: "white",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.35rem",
                      fontWeight: 800,
                    }}
                  >
                    {contact.Name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-extrabold text-xl text-slate-900">
                      {contact.Name}
                    </div>
                    <div className="text-xs text-slate-500 font-medium">
                      Project Details &amp; Status
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex items-start gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <div className="p-2.5 bg-sky-100 text-sky-600 rounded-lg">
                      <Briefcase size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">
                        Service Type
                      </div>
                      <div className="font-bold text-slate-900 text-sm break-words">
                        {selectedInquiry.Service_Type}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <div className="p-2.5 bg-amber-100 text-amber-600 rounded-lg">
                      <MapPin size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">
                        Stage
                      </div>
                      <div className="font-bold text-slate-900 text-sm">
                        {selectedInquiry.Pipeline_Stage}
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-2 flex items-start gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <div className="p-2.5 bg-purple-100 text-purple-600 rounded-lg">
                      <Package size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">
                        Assigned Package
                      </div>
                      <div className="font-bold text-slate-900 text-sm">
                        {packages.find(
                          (p) => p.Package_ID === selectedInquiry.Package_ID
                        )?.Name || "No Package Assigned"}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <div className="p-2.5 bg-emerald-100 text-emerald-600 rounded-lg">
                      <Calendar size={18} />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">
                        Event Date
                      </div>
                      <div className="font-bold text-slate-900 text-sm">
                        {selectedInquiry.Event_Date
                          ? new Date(
                              selectedInquiry.Event_Date
                            ).toLocaleDateString()
                          : "TBD"}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <div className="p-2.5 bg-pink-100 text-pink-600 rounded-lg">
                      <DollarSign size={18} />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5">
                        Estimated Value
                      </div>
                      <div className="font-bold text-slate-900 text-sm">
                        $
                        {Number(
                          selectedInquiry.Estimated_Value || 0
                        ).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 bg-teal-50/70 p-4 rounded-xl border border-teal-200/80">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-teal-800 uppercase tracking-wider">
                        <Lock size={12} /> Private Client Portal
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        Access PIN:{" "}
                        <span className="font-mono font-extrabold tracking-widest bg-white px-2 py-0.5 rounded border border-teal-200 text-slate-900">
                          {selectedInquiry.Questionnaire_Data?._portalPin || "Auto on open"}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyPortalLink(selectedInquiry)}
                        className="px-3 py-1.5 rounded-lg border border-teal-300 bg-white hover:bg-teal-50 text-teal-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedPortalId === selectedInquiry.Inquiry_ID ? <Check size={13} /> : <Copy size={13} />}
                        {copiedPortalId === selectedInquiry.Inquiry_ID ? "Copied Link & PIN" : "Copy Link & PIN"}
                      </button>
                      <a
                        href={getPortalHref(selectedInquiry.Inquiry_ID)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[#4da685] hover:bg-[#3f8f71] text-white text-xs font-bold inline-flex items-center gap-1.5 no-underline"
                      >
                        <ExternalLink size={13} /> Open Portal
                      </a>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-4 border-t border-[#f0efe9]">
                  <button
                    type="button"
                    className="btn btn-primary flex-1 min-w-[140px]"
                    onClick={() => setIsEditingInquiry(true)}
                  >
                    <Edit2 size={16} /> Edit Details
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline flex-1 min-w-[140px]"
                    style={{ color: "#ef4444", borderColor: "#ef4444" }}
                    onClick={() =>
                      handleDeleteInquiryById(selectedInquiry.Inquiry_ID)
                    }
                  >
                    <Trash2 size={16} /> Delete Project
                  </button>
                </div>

                <DeliverablesManager inquiryId={selectedInquiry.Inquiry_ID} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Contract Builder Portal */}
      {showContractBuilder && (
        <ContractBuilder
          initialClient={{
            Contact_ID: contact.Contact_ID,
            Name: contact.Name,
            Email: contact.Email,
          }}
          onClose={() => setShowContractBuilder(false)}
          onSave={() => {
            setShowContractBuilder(false);
            fetchContactData();
          }}
          onDraftSaved={() => fetchContactData()}
        />
      )}

      {/* Invoice Builder Portal */}
      {showInvoiceBuilder && (
        <InvoiceBuilder
          initialClient={{
            Contact_ID: contact.Contact_ID,
            Name: contact.Name,
            Email: contact.Email,
          }}
          onClose={() => setShowInvoiceBuilder(false)}
          onDraftSaved={() => fetchContactData()}
        />
      )}

      {/* New Inquiry Modal */}
      {showNewInquiryModal && (
        <div
          className="fixed inset-0 bg-slate-900/45 z-50 flex justify-center items-center p-4"
          onClick={() => setShowNewInquiryModal(false)}
        >
          <div
            className="bg-white p-6 sm:p-7 rounded-xl w-full max-w-md border border-slate-200 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-lg font-semibold text-slate-900 m-0">
                New Project / Inquiry
              </h2>
              <button
                type="button"
                onClick={() => setShowNewInquiryModal(false)}
                className="bg-transparent border-0 cursor-pointer text-slate-400 hover:text-slate-700"
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleCreateInquiry}
              className="flex flex-col gap-4"
            >
              <div>
                <label className="label">Service Type</label>
                <select
                  className="input-field"
                  value={newInquiryForm.serviceType}
                  onChange={(e) =>
                    setNewInquiryForm({
                      ...newInquiryForm,
                      serviceType: e.target.value,
                    })
                  }
                  required
                >
                  <option value="Wedding Photography">
                    Wedding Photography
                  </option>
                  <option value="Portrait Session">Portrait Session</option>
                  <option value="Commercial">Commercial</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="label">Pipeline Stage</label>
                <select
                  className="input-field"
                  value={newInquiryForm.pipelineStage}
                  onChange={(e) =>
                    setNewInquiryForm({
                      ...newInquiryForm,
                      pipelineStage: e.target.value,
                    })
                  }
                  required
                >
                  <option value="New Inquiry">New Inquiry</option>
                  <option value="Discovery/Consultation">
                    Discovery/Consultation
                  </option>
                  <option value="Proposal Drafted">Proposal Drafted</option>
                  <option value="Proposal Sent">Proposal Sent</option>
                  <option value="Negotiation/Revision">
                    Negotiation/Revision
                  </option>
                  <option value="Booked">Booked</option>
                </select>
              </div>
              <div>
                <label className="label">Event Date (Optional)</label>
                <DatePicker
                  className="input-field"
                  value={newInquiryForm.eventDate}
                  onChange={(val) =>
                    setNewInquiryForm({ ...newInquiryForm, eventDate: val })
                  }
                />
              </div>
              <div>
                <label className="label">Estimated Value ($) (Optional)</label>
                <input
                  type="number"
                  step="0.01"
                  className="input-field"
                  placeholder="e.g. 1500"
                  value={newInquiryForm.estimatedValue}
                  onChange={(e) =>
                    setNewInquiryForm({
                      ...newInquiryForm,
                      estimatedValue: e.target.value,
                    })
                  }
                />
              </div>

              <div className="flex justify-end gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => setShowNewInquiryModal(false)}
                  className="btn btn-outline"
                  disabled={isCreatingInquiry}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isCreatingInquiry}
                >
                  {isCreatingInquiry ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Document Modal */}
      {showUploadModal && (
        <div
          className="fixed inset-0 bg-slate-900/45 z-50 flex items-center justify-center p-4"
          onClick={() => setShowUploadModal(false)}
        >
          <div
            className="bg-white p-6 rounded-xl w-full max-w-md border border-slate-200 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold mb-5 text-slate-900 mt-0">
              Upload Document
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-slate-700">
                  Title
                </label>
                <input
                  type="text"
                  value={uploadForm.title}
                  onChange={(e) =>
                    setUploadForm({ ...uploadForm, title: e.target.value })
                  }
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm"
                  placeholder="e.g. Old Contract 2023"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-slate-700">
                  Type
                </label>
                <select
                  value={uploadForm.type}
                  onChange={(e) =>
                    setUploadForm({ ...uploadForm, type: e.target.value })
                  }
                  className="w-full p-2 border border-slate-200 rounded-lg bg-white text-sm"
                >
                  <option value="Contract">Contract</option>
                  <option value="Invoice">Invoice</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-slate-700">
                  File (PDF/Image)
                </label>
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2 bg-transparent border border-slate-200 rounded-lg text-slate-500 cursor-pointer font-semibold text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUploadDocument}
                disabled={isUploading || !uploadFile}
                className="bg-[#4da685] text-white border-0 px-4 py-2 rounded-lg font-semibold text-sm cursor-pointer disabled:opacity-50"
              >
                {isUploading ? "Uploading..." : "Upload"}
              </button>
            </div>
          </div>
        </div>
      )}

      <PdfPreviewModal source={pdfPreview} onClose={() => setPdfPreview(null)} />

      {/* Studio Countersign Modal */}
      {countersignContract && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 m-0">
                Studio Countersignature
              </h3>
              <button
                type="button"
                onClick={() => {
                  countersignPadRef.current?.off();
                  countersignPadRef.current = null;
                  setCountersignContract(null);
                }}
                className="bg-transparent border-0 text-slate-400 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-500 m-0">
              Sign below as {studioBranding.companyName || "Service Provider"} on{" "}
              <strong>{countersignContract.Contract_Title || "Contract"}</strong>.
            </p>
            <div className="border-2 border-dashed border-teal-600 rounded-xl h-36 bg-teal-50/30 relative">
              <canvas
                ref={countersignCanvasRef}
                className="w-full h-full rounded-xl block touch-none"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => countersignPadRef.current?.clear()}
                className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg bg-white text-slate-600 cursor-pointer"
              >
                Clear
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    countersignPadRef.current?.off();
                    countersignPadRef.current = null;
                    setCountersignContract(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-lg bg-white text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={countersignSaving}
                  onClick={async () => {
                    if (!countersignPadRef.current || countersignPadRef.current.isEmpty()) {
                      alert("Please draw your countersignature first.");
                      return;
                    }
                    setCountersignSaving(true);
                    try {
                      const sigData = countersignPadRef.current.toDataURL("image/png");
                      const res = await fetch("/api/contract-actions", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "countersign",
                          contractId: countersignContract.Contract_ID,
                          signatureDataUrl: sigData,
                          providerName: studioBranding.companyName || "Studio",
                        }),
                      });
                      const json = await res.json();
                      if (json.success) {
                        setContracts((prev) =>
                          prev.map((row) =>
                            row.Contract_ID === countersignContract.Contract_ID
                              ? {
                                  ...row,
                                  Provider_Signature: sigData,
                                  Signers: json.signersMeta,
                                  Status: json.status || row.Status,
                                }
                              : row
                          )
                        );
                        countersignPadRef.current?.off();
                        countersignPadRef.current = null;
                        setCountersignContract(null);
                      } else {
                        alert(json.error || "Failed to save countersignature.");
                      }
                    } finally {
                      setCountersignSaving(false);
                    }
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#4da685] text-white border-0 cursor-pointer disabled:opacity-50"
                >
                  {countersignSaving ? "Saving..." : "Save Countersignature"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Partner 2 / Co-Signer Modal */}
      {coSignerContract && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 m-0">
                Add Partner / Co-Signer
              </h3>
              <button
                type="button"
                onClick={() => setCoSignerContract(null)}
                className="bg-transparent border-0 text-slate-400 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-500 m-0">
              Require a second signature on{" "}
              <strong>{coSignerContract.Contract_Title || "Contract"}</strong>.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Partner Full Name *
                </label>
                <input
                  type="text"
                  value={coSignerName}
                  onChange={(e) => setCoSignerName(e.target.value)}
                  placeholder="e.g. Jordan Taylor"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Partner Email (optional)
                </label>
                <input
                  type="email"
                  value={coSignerEmail}
                  onChange={(e) => setCoSignerEmail(e.target.value)}
                  placeholder="partner@example.com"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCoSignerContract(null)}
                className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-lg bg-white text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={coSignerSaving || !coSignerName.trim()}
                onClick={async () => {
                  setCoSignerSaving(true);
                  try {
                    const res = await fetch("/api/contract-actions", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "add_co_signer",
                        contractId: coSignerContract.Contract_ID,
                        coSignerName: coSignerName.trim(),
                        coSignerEmail: coSignerEmail.trim() || undefined,
                      }),
                    });
                    const json = await res.json();
                    if (json.success) {
                      setContracts((prev) =>
                        prev.map((row) =>
                          row.Contract_ID === coSignerContract.Contract_ID
                            ? {
                                ...row,
                                Signers: json.signersMeta,
                                Status: json.status || row.Status,
                              }
                            : row
                        )
                      );
                      setCoSignerContract(null);
                    } else {
                      alert(json.error || "Failed to add co-signer.");
                    }
                  } finally {
                    setCoSignerSaving(false);
                  }
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#4da685] text-white border-0 cursor-pointer disabled:opacity-50"
              >
                {coSignerSaving ? "Adding..." : "Add Co-Signer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
