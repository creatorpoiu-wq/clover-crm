"use client";

import { useState, useEffect, useMemo, use } from "react";
import {
  ArrowLeft,
  Save,
  Send,
  Eye,
  Link as LinkIcon,
  Package,
  FileSignature,
  CheckCircle,
  Plus,
  List,
  User,
  Mail,
  Phone,
  Calendar,
  ExternalLink,
  ClipboardList,
  Check,
  Clock,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import ProposalClientJourneySidebar from "@/components/proposals/ProposalClientJourneySidebar";
import ProposalPersonalizationCard from "@/components/proposals/ProposalPersonalizationCard";
import {
  ProposalPackageRecord,
  ReadinessItem,
  formatCurrency,
  formatPackageOptionLabel,
  getDuplicatePackageNames,
  getPackageHighlights,
} from "@/lib/proposal-builder-utils";

export default function ProposalBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const [proposal, setProposal] = useState<any>(null);
  const [config, setConfig] = useState<any>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [packages, setPackages] = useState<ProposalPackageRecord[]>([]);
  const [qTemplates, setQTemplates] = useState<any[]>([]);
  const [qFieldCounts, setQFieldCounts] = useState<Record<number, number>>({});
  const [cTemplates, setCTemplates] = useState<any[]>([]);

  // Custom package toggle
  const [useCustomPackage, setUseCustomPackage] = useState(false);
  const [customPkg, setCustomPkg] = useState({
    name: "",
    price: "",
    duration: "",
    items: "",
  });

  // Unsaved tracking
  const [savedSnapshot, setSavedSnapshot] = useState<string>("");

  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<{
    msg: string;
    type: "success" | "error";
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildSnapshot = (
    prop: any,
    customEnabled: boolean,
    customVal: typeof customPkg
  ) =>
    JSON.stringify({
      Title: prop?.Title || "",
      Contact_ID: prop?.Contact_ID ? String(prop.Contact_ID) : "",
      Inquiry_ID: prop?.Inquiry_ID ? String(prop.Inquiry_ID) : "",
      Package_ID: prop?.Package_ID ? String(prop.Package_ID) : "",
      Questionnaire_Template_ID: prop?.Questionnaire_Template_ID
        ? String(prop.Questionnaire_Template_ID)
        : "",
      Contract_Template_ID: prop?.Contract_Template_ID
        ? String(prop.Contract_Template_ID)
        : "",
      Cover_Image: prop?.Cover_Image || "",
      Custom_Notes: prop?.Custom_Notes || "",
      useCustomPackage: customEnabled,
      customPkg: customEnabled ? customVal : null,
    });

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/proposals/${id}`)
        .then((r) =>
          r
            .json()
            .catch(() => ({ success: false, error: "Invalid JSON response" }))
        ),
      fetch("/api/contacts")
        .then((r) => r.json().catch(() => ({ success: false }))),
      fetch("/api/inquiries")
        .then((r) => r.json().catch(() => ({ success: false }))),
      fetch("/api/packages?type=packages")
        .then((r) => r.json().catch(() => ({ success: false }))),
      fetch("/api/questionnaire?type=templates")
        .then((r) => r.json().catch(() => ({ success: false }))),
      fetch("/api/questionnaire?type=fields")
        .then((r) => r.json().catch(() => ({ success: false }))),
      fetch("/api/contract-templates")
        .then((r) => r.json().catch(() => ({ success: false }))),
    ])
      .then(([propData, contData, inqData, pkgData, qData, qFieldsData, cData]) => {
        if (!active) return;

        if (propData.success && propData.proposal) {
          const hydrated = {
            ...propData.proposal,
            Package_ID:
              propData.proposal.Package_ID ??
              propData.proposal.Packages?.Package_ID ??
              null,
          };
          setProposal(hydrated);
          if (propData.config) setConfig(propData.config);

          let customEnabled = false;
          let restoredCustom = {
            name: "",
            price: "",
            duration: "",
            items: "",
          };
          if (hydrated.Custom_Package) {
            customEnabled = true;
            restoredCustom = {
              name: hydrated.Custom_Package.name || "",
              price: String(hydrated.Custom_Package.price ?? ""),
              duration: hydrated.Custom_Package.duration || "",
              items: hydrated.Custom_Package.items || "",
            };
            setUseCustomPackage(true);
            setCustomPkg(restoredCustom);
          }

          setSavedSnapshot(buildSnapshot(hydrated, customEnabled, restoredCustom));
        } else {
          setErrorMsg(propData.error || "Failed to load proposal data.");
        }

        if (contData.success) setContacts(contData.contacts || []);
        if (inqData.success) setInquiries(inqData.inquiries || []);
        if (pkgData.success) setPackages(pkgData.packages || []);
        if (qData.success) setQTemplates(qData.templates || []);
        if (qFieldsData.success && Array.isArray(qFieldsData.fields)) {
          const counts: Record<number, number> = {};
          qFieldsData.fields.forEach((f: any) => {
            const tid = Number(f.Template_ID);
            if (Number.isFinite(tid)) {
              counts[tid] = (counts[tid] || 0) + 1;
            }
          });
          setQFieldCounts(counts);
        }
        if (cData.success) setCTemplates(cData.templates || []);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(
            err.message || "An unexpected error occurred while loading."
          );
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  const currentSnapshot = useMemo(
    () => (proposal ? buildSnapshot(proposal, useCustomPackage, customPkg) : ""),
    [proposal, useCustomPackage, customPkg]
  );

  const hasUnsavedChanges =
    Boolean(savedSnapshot) && currentSnapshot !== savedSnapshot;

  const duplicatePkgNames = useMemo(
    () => getDuplicatePackageNames(packages),
    [packages]
  );

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const handleSave = async (): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await fetch(`/api/proposals/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: proposal.Title,
          contactId: proposal.Contact_ID,
          inquiryId: proposal.Inquiry_ID,
          packageId: useCustomPackage ? null : proposal.Package_ID || null,
          customPackage: useCustomPackage
            ? {
                ...customPkg,
                price:
                  Number(String(customPkg.price).replace(/[^0-9.-]+/g, "")) ||
                  0,
              }
            : null,
          coverImage: proposal.Cover_Image,
          customNotes: proposal.Custom_Notes,
          questionnaireTemplateId: proposal.Questionnaire_Template_ID,
          contractTemplateId: proposal.Contract_Template_ID,
          addons: proposal.Addons || [],
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSavedSnapshot(buildSnapshot(proposal, useCustomPackage, customPkg));
        showToast("Proposal saved successfully");
        return true;
      } else {
        showToast(data.error || "Failed to save", "error");
        return false;
      }
    } catch (err: any) {
      showToast(err.message, "error");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSend = async () => {
    if (!proposal.Contact_ID) return alert("Please select a client first.");
    if (!useCustomPackage && !proposal.Package_ID)
      return alert("Please select a package or create a custom package.");
    if (useCustomPackage && (!customPkg.name || !customPkg.price))
      return alert("Please fill in the custom package name and price.");
    if (!proposal.Questionnaire_Template_ID)
      return alert("Please select a questionnaire template.");
    if (!proposal.Contract_Template_ID)
      return alert("Please select a contract template.");

    setSending(true);
    try {
      const savedOk = await handleSave();
      if (!savedOk) {
        setSending(false);
        return;
      }
      const res = await fetch("/api/send-proposal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: proposal.Contact_ID,
          proposalId: proposal.Proposal_ID || id,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setProposal((prev: any) => ({
          ...prev,
          Status: "Sent",
          Sent_At: new Date().toISOString(),
        }));
        showToast("Proposal sent successfully!");
      } else {
        showToast(data.error || "Failed to send", "error");
      }
    } catch (err: any) {
      showToast(err.message, "error");
    } finally {
      setSending(false);
    }
  };

  const urlIdentifier = proposal?.Slug || id;
  const proposalUrl = config?.Custom_Domain
    ? `https://${config.Custom_Domain}/proposal/${urlIdentifier}`
    : typeof window !== "undefined"
    ? `${window.location.origin}/proposal/${urlIdentifier}`
    : `/proposal/${urlIdentifier}`;

  const copyLink = () => {
    navigator.clipboard.writeText(proposalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (errorMsg) {
    return (
      <div className="p-12 text-center text-red-500 text-sm">
        Error: {errorMsg}
      </div>
    );
  }
  if (!proposal) {
    return (
      <div className="p-12 text-center text-slate-500 text-sm">
        Loading proposal...
      </div>
    );
  }

  const selectedContact = contacts.find(
    (c) => String(c.Contact_ID) === String(proposal.Contact_ID)
  );
  const contactInquiries = inquiries.filter(
    (i) => String(i.Contact_ID) === String(proposal.Contact_ID)
  );
  const selectedInquiry = contactInquiries.find(
    (i) => String(i.Inquiry_ID) === String(proposal.Inquiry_ID)
  );
  const primaryClientEvent = selectedInquiry || contactInquiries[0] || null;

  const selectedPkg = packages.find(
    (p) => String(p.Package_ID) === String(proposal.Package_ID)
  );
  const selectedQTemplate = qTemplates.find(
    (q) =>
      String(q.Template_ID) === String(proposal.Questionnaire_Template_ID)
  );
  const selectedCTemplate = cTemplates.find(
    (c) => String(c.Template_ID) === String(proposal.Contract_Template_ID)
  );

  const isCustomPkgReady = Boolean(
    useCustomPackage && customPkg.name.trim() && Number(customPkg.price) > 0
  );
  const isPackageReady = useCustomPackage
    ? isCustomPkgReady
    : Boolean(selectedPkg);

  const selectedPackageSummary = useCustomPackage
    ? isCustomPkgReady
      ? `${customPkg.name.trim()} — ${formatCurrency(customPkg.price)}${
          customPkg.duration ? ` (${customPkg.duration})` : ""
        }`
      : undefined
    : selectedPkg
    ? `${selectedPkg.Name} — ${formatCurrency(selectedPkg.Price)}${
        selectedPkg.Duration ? ` (${selectedPkg.Duration})` : ""
      }`
    : undefined;

  const selectedQQuestionCount = selectedQTemplate
    ? qFieldCounts[Number(selectedQTemplate.Template_ID)]
    : undefined;

  const readinessItems: ReadinessItem[] = [
    {
      id: "client",
      label: "Client Recipient",
      ready: Boolean(selectedContact),
      detail: selectedContact
        ? `${selectedContact.Name}${
            selectedContact.Email ? ` • ${selectedContact.Email}` : ""
          }`
        : "Choose who will receive this proposal",
      warning:
        selectedContact && !selectedContact.Email
          ? "No email address on file for this contact"
          : undefined,
      targetSectionId: "section-client",
    },
    {
      id: "package",
      label: "Package & Price",
      ready: isPackageReady,
      detail:
        selectedPackageSummary ||
        (useCustomPackage
          ? "Enter a custom package name and price"
          : "Select an existing or custom package"),
      targetSectionId: "section-package",
    },
    {
      id: "questionnaire",
      label: "Questionnaire Template",
      ready: Boolean(selectedQTemplate),
      detail: selectedQTemplate
        ? `${selectedQTemplate.Name}${
            typeof selectedQQuestionCount === "number"
              ? ` (${selectedQQuestionCount} ${
                  selectedQQuestionCount === 1 ? "question" : "questions"
                })`
              : ""
          }`
        : "Required for Step 2 of client checkout",
      targetSectionId: "section-workflow",
    },
    {
      id: "contract",
      label: "Contract Template",
      ready: Boolean(selectedCTemplate),
      detail: selectedCTemplate
        ? selectedCTemplate.Name
        : "Required for Step 3 digital signature",
      targetSectionId: "section-workflow",
    },
  ];

  const statusBadgeClasses =
    proposal.Status === "Accepted"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
      : proposal.Status === "Sent"
      ? "bg-sky-50 text-sky-700 border-sky-200/80"
      : proposal.Status === "Declined"
      ? "bg-red-50 text-red-700 border-red-200/80"
      : "bg-slate-100 text-slate-600 border-slate-200/80";

  const inputClass =
    "w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors";
  const labelClass =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5";

  const selectedPkgHighlights = getPackageHighlights(selectedPkg?.Items);

  return (
    <div className="animate-fade-in w-full max-w-[1220px] mx-auto pb-20 overflow-x-clip">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-7">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <Link
            href="/dashboard/proposals"
            aria-label="Back to Proposals"
            className="w-9 h-9 rounded-full bg-white border border-slate-200 hover:border-slate-300 flex items-center justify-center text-slate-500 hover:text-slate-900 shrink-0 transition-colors"
          >
            <ArrowLeft size={17} />
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <input
                aria-label="Proposal Title"
                value={proposal.Title || ""}
                onChange={(e) =>
                  setProposal({ ...proposal, Title: e.target.value })
                }
                placeholder="Proposal Title"
                className="text-xl sm:text-2xl font-black text-slate-900 bg-transparent border-0 border-b border-transparent hover:border-slate-200 focus:border-teal-600 focus:outline-none px-0 py-0.5 min-w-[200px] max-w-full sm:max-w-[380px] transition-colors"
              />
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border shrink-0 ${statusBadgeClasses}`}
              >
                {proposal.Status || "Draft"}
              </span>
              {hasUnsavedChanges && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold shrink-0">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"
                    aria-hidden="true"
                  />
                  Unsaved changes
                </span>
              )}
            </div>
            {proposal.Sent_At && (
              <div className="text-xs text-slate-400 mt-1">
                Sent: {new Date(proposal.Sent_At).toLocaleString()}
              </div>
            )}
          </div>
        </div>

        {/* Top Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={proposalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm no-underline transition-colors"
          >
            <Eye size={15} />
            <span>Preview</span>
          </a>

          <button
            type="button"
            onClick={copyLink}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border font-semibold text-xs sm:text-sm cursor-pointer transition-colors ${
              copied
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-white hover:bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            {copied ? (
              <CheckCircle size={15} className="text-emerald-600" />
            ) : (
              <LinkIcon size={15} />
            )}
            <span>{copied ? "Copied" : "Copy Link"}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border-0 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm cursor-pointer transition-colors disabled:opacity-60"
          >
            <Save size={15} />
            <span>{saving ? "Saving..." : "Save"}</span>
          </button>

          <button
            type="button"
            onClick={handleSend}
            disabled={sending || proposal.Status === "Accepted"}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border-0 bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs sm:text-sm cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={15} />
            <span>{sending ? "Sending..." : "Send to Client"}</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Builder Structure */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Configuration Cards */}
        <div className="lg:col-span-7 space-y-5 min-w-0">
          {/* 1. Client & Proposal Details */}
          <section
            id="section-client"
            className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
          >
            <div className="flex items-center gap-2 mb-4">
              <span className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 inline-flex items-center justify-center shrink-0">
                <User size={15} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 m-0">
                  Client &amp; Proposal Details
                </h3>
                <p className="text-xs text-slate-400 m-0">
                  Select the client and optionally link an existing inquiry.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className={labelClass}>Select Client</label>
                <select
                  value={proposal.Contact_ID || ""}
                  onChange={(e) =>
                    setProposal({
                      ...proposal,
                      Contact_ID: e.target.value || null,
                      Inquiry_ID: null,
                    })
                  }
                  className={inputClass}
                >
                  <option value="">-- Choose a contact --</option>
                  {contacts.map((c) => (
                    <option key={c.Contact_ID} value={c.Contact_ID}>
                      {c.Name}
                      {c.Email ? ` (${c.Email})` : " (No email)"}
                    </option>
                  ))}
                </select>
              </div>

              {/* Compact Client Summary Chip */}
              {selectedContact && (
                <div className="rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {selectedContact.Name}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          selectedContact.Status === "Client"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-200/80 text-slate-600"
                        }`}
                      >
                        {selectedContact.Status || "Lead"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 min-w-0">
                        <Mail size={11} className="text-slate-400 shrink-0" />
                        <span className="truncate">
                          {selectedContact.Email || "No email on file"}
                        </span>
                      </span>
                      {selectedContact.Phone && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Phone size={11} className="text-slate-400 shrink-0" />
                          <span>{selectedContact.Phone}</span>
                        </span>
                      )}
                      {primaryClientEvent && (
                        <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                          <Calendar size={11} className="shrink-0" />
                          <span>
                            {primaryClientEvent.Service_Type}
                            {primaryClientEvent.Event_Date
                              ? ` • ${new Date(
                                  primaryClientEvent.Event_Date
                                ).toLocaleDateString()}`
                              : ""}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <Link
                    href={`/dashboard/contacts/${selectedContact.Contact_ID}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-teal-700 no-underline shrink-0 transition-colors"
                  >
                    <span>Profile</span>
                    <ExternalLink size={11} />
                  </Link>
                </div>
              )}

              {proposal.Contact_ID && contactInquiries.length > 0 && (
                <div>
                  <label className={labelClass}>
                    Link to Inquiry (Optional)
                  </label>
                  <select
                    value={proposal.Inquiry_ID || ""}
                    onChange={(e) =>
                      setProposal({
                        ...proposal,
                        Inquiry_ID: e.target.value || null,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="">-- No specific inquiry --</option>
                    {contactInquiries.map((i) => (
                      <option key={i.Inquiry_ID} value={i.Inquiry_ID}>
                        {i.Service_Type} —{" "}
                        {i.Event_Date
                          ? new Date(i.Event_Date).toLocaleDateString()
                          : "Date TBD"}{" "}
                        ({i.Pipeline_Stage})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </section>

          {/* 2. Package & Price (with Duplicate Disambiguation + Services Shortcut) */}
          <section
            id="section-package"
            className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 inline-flex items-center justify-center shrink-0">
                  <Package size={15} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 m-0">
                    Package &amp; Price
                  </h3>
                  <p className="text-xs text-slate-400 m-0">
                    Choose from your catalog or build a bespoke package.
                  </p>
                </div>
              </div>

              <Link
                href="/dashboard/services"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 no-underline transition-colors"
              >
                <span>Services</span>
                <ExternalLink size={11} className="text-slate-400" />
              </Link>
            </div>

            {/* Mode Toggle */}
            <div className="flex gap-1.5 mb-5 bg-slate-100 rounded-lg p-1">
              <button
                type="button"
                onClick={() => setUseCustomPackage(false)}
                className={`flex-1 py-2 px-3 rounded-md border-0 text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 transition-all ${
                  !useCustomPackage
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "bg-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <List size={14} />
                <span>Select Existing</span>
              </button>
              <button
                type="button"
                onClick={() => setUseCustomPackage(true)}
                className={`flex-1 py-2 px-3 rounded-md border-0 text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 transition-all ${
                  useCustomPackage
                    ? "bg-white text-violet-700 shadow-2xs"
                    : "bg-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Plus size={14} />
                <span>Custom Package</span>
              </button>
            </div>

            {!useCustomPackage ? (
              <div className="space-y-4">
                <div>
                  <label className={labelClass}>Select Package</label>
                  <select
                    value={proposal.Package_ID || ""}
                    onChange={(e) =>
                      setProposal({
                        ...proposal,
                        Package_ID: e.target.value || null,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="">-- Choose a package --</option>
                    {packages.map((p) => (
                      <option key={p.Package_ID} value={p.Package_ID}>
                        {formatPackageOptionLabel(p, duplicatePkgNames)}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedPkg && (
                  <div className="rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-sm text-slate-900">
                            {selectedPkg.Name}
                          </span>
                          {(selectedPkg.Sessions?.Service_Type ||
                            selectedPkg.Sessions?.Session_Type) && (
                            <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200/80 text-[10px] font-bold uppercase tracking-wide">
                              {selectedPkg.Sessions?.Service_Type ||
                                selectedPkg.Sessions?.Session_Type}
                            </span>
                          )}
                        </div>
                        {selectedPkg.Duration && (
                          <div className="inline-flex items-center gap-1 text-xs text-slate-500 mt-1">
                            <Clock size={12} className="text-slate-400" />
                            <span>{selectedPkg.Duration}</span>
                          </div>
                        )}
                      </div>

                      <div className="text-xl font-black text-violet-700 tabular-nums">
                        {formatCurrency(selectedPkg.Price)}
                      </div>
                    </div>

                    {selectedPkgHighlights.length > 0 && (
                      <ul className="list-none p-0 m-0 pt-2.5 border-t border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {selectedPkgHighlights.slice(0, 6).map((item, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-1.5 text-xs text-slate-600"
                          >
                            <Check
                              size={12}
                              className="text-teal-600 shrink-0 mt-0.5"
                            />
                            <span className="break-words">{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg bg-violet-50 border border-violet-200/80 px-3.5 py-2.5 text-xs text-violet-800 font-medium flex items-center gap-2">
                  <Sparkles size={14} className="shrink-0" />
                  <span>
                    This custom package is exclusive to this proposal and will
                    auto-populate on the contract.
                  </span>
                </div>

                <div>
                  <label className={labelClass}>Package Name *</label>
                  <input
                    value={customPkg.name}
                    onChange={(e) =>
                      setCustomPkg((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="e.g. Bespoke Full-Day Wedding Collection"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className={labelClass}>Price ($) *</label>
                    <input
                      type="number"
                      value={customPkg.price}
                      onChange={(e) =>
                        setCustomPkg((p) => ({ ...p, price: e.target.value }))
                      }
                      placeholder="e.g. 2800"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Duration</label>
                    <input
                      value={customPkg.duration}
                      onChange={(e) =>
                        setCustomPkg((p) => ({
                          ...p,
                          duration: e.target.value,
                        }))
                      }
                      placeholder="e.g. 8 Hours"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>
                    What&apos;s Included (one item per line)
                  </label>
                  <textarea
                    value={customPkg.items}
                    onChange={(e) =>
                      setCustomPkg((p) => ({ ...p, items: e.target.value }))
                    }
                    placeholder={
                      "Ceremony Coverage\nReception Highlights\n400 High-Res Photos\nOnline Gallery"
                    }
                    rows={5}
                    className={`${inputClass} resize-y leading-relaxed`}
                  />
                </div>

                {customPkg.name && customPkg.price && (
                  <div className="rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm text-slate-900">
                        {customPkg.name}
                      </div>
                      {customPkg.duration && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          {customPkg.duration}
                        </div>
                      )}
                    </div>
                    <div className="text-xl font-black text-violet-700 tabular-nums">
                      {formatCurrency(customPkg.price)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 3. Workflow Templates (with Question Counts + Related Builder Shortcuts) */}
          <section
            id="section-workflow"
            className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-pink-50 text-pink-600 inline-flex items-center justify-center shrink-0">
                  <FileSignature size={15} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 m-0">
                    Workflow
                  </h3>
                  <p className="text-xs text-slate-400 m-0">
                    Assign the questionnaire (Step 2) and contract (Step 3).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  href="/dashboard/questionnaire"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 no-underline transition-colors"
                >
                  <ClipboardList size={12} className="text-teal-700" />
                  <span>Questionnaires</span>
                  <ExternalLink size={10} className="text-slate-400" />
                </Link>
                <Link
                  href="/dashboard/templates?tab=contracts"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 no-underline transition-colors"
                >
                  <FileSignature size={12} className="text-teal-700" />
                  <span>Contracts</span>
                  <ExternalLink size={10} className="text-slate-400" />
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>
                  Questionnaire Template (Required)
                </label>
                <select
                  value={proposal.Questionnaire_Template_ID || ""}
                  onChange={(e) =>
                    setProposal({
                      ...proposal,
                      Questionnaire_Template_ID: e.target.value || null,
                    })
                  }
                  className={inputClass}
                >
                  <option value="">-- Select questionnaire --</option>
                  {qTemplates.map((q) => {
                    const count = qFieldCounts[Number(q.Template_ID)];
                    return (
                      <option key={q.Template_ID} value={q.Template_ID}>
                        {q.Name}
                        {typeof count === "number"
                          ? ` (${count} ${count === 1 ? "question" : "questions"})`
                          : ""}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className={labelClass}>
                  Contract Template (Required)
                </label>
                <select
                  value={proposal.Contract_Template_ID || ""}
                  onChange={(e) =>
                    setProposal({
                      ...proposal,
                      Contract_Template_ID: e.target.value || null,
                    })
                  }
                  className={inputClass}
                >
                  <option value="">-- Select contract --</option>
                  {cTemplates.map((c) => (
                    <option key={c.Template_ID} value={c.Template_ID}>
                      {c.Name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* 4. Personalization (Cover Preview + Note Starters) */}
          <ProposalPersonalizationCard
            proposalTitle={proposal.Title || ""}
            coverImage={proposal.Cover_Image || ""}
            customNotes={proposal.Custom_Notes || ""}
            selectedClientFirstName={
              selectedContact?.Name?.split(" ")[0] || undefined
            }
            onChangeCoverImage={(url) =>
              setProposal({ ...proposal, Cover_Image: url })
            }
            onChangeNotes={(notes) =>
              setProposal({ ...proposal, Custom_Notes: notes })
            }
          />
        </div>

        {/* Right Column (5 cols): Readiness Checklist + Dynamic Client Journey */}
        <div className="lg:col-span-5 min-w-0">
          <ProposalClientJourneySidebar
            readinessItems={readinessItems}
            hasUnsavedChanges={hasUnsavedChanges}
            proposalStatus={proposal.Status || "Draft"}
            selectedClientName={selectedContact?.Name}
            selectedPackageSummary={selectedPackageSummary}
            selectedQuestionnaireName={
              selectedQTemplate
                ? `${selectedQTemplate.Name}${
                    typeof selectedQQuestionCount === "number"
                      ? ` (${selectedQQuestionCount} questions)`
                      : ""
                  }`
                : undefined
            }
            selectedContractName={selectedCTemplate?.Name}
            hasPersonalization={Boolean(
              proposal.Cover_Image?.trim() || proposal.Custom_Notes?.trim()
            )}
          />
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-fade-in fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-bold text-white ${
            toast.type === "success" ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          <span>{toast.type === "success" ? "✓" : "✕"}</span>
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
