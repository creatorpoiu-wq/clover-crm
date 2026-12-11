"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Save,
  Type,
  CheckCircle,
  FileText,
  Settings,
  Image as ImageIcon,
  DollarSign,
  HelpCircle,
  Camera,
  Package,
  ArrowRight,
  CreditCard,
  Plus,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  Link2,
  RotateCcw,
  ClipboardList,
  FileSignature,
  Eye,
} from "lucide-react";
import ImageDropzone from "@/components/ui/ImageDropzone";
import FunnelTabBar, {
  FunnelTabItem,
} from "@/components/booking-settings/FunnelTabBar";
import PortraitPaymentEditor from "@/components/portrait-settings/PortraitPaymentEditor";
import PortraitStepTextEditor from "@/components/portrait-settings/PortraitStepTextEditor";
import {
  PORTRAIT_FUNNEL_DEFAULTS,
  PortraitSettingsState,
} from "@/lib/portrait-funnel-defaults";

const TAB_DEFS = [
  { id: "general", label: "General Intro", icon: Settings },
  { id: "questions", label: "Custom Questions", icon: HelpCircle },
  { id: "sessions", label: "Session Types", icon: ImageIcon },
  { id: "style", label: "Signature Style", icon: Camera },
  { id: "packages", label: "Investment", icon: Package },
  { id: "whatsnext", label: "What's Next", icon: ArrowRight },
  { id: "payment", label: "Payment Methods", icon: CreditCard },
  { id: "steps", label: "Funnel Step Text", icon: Type },
  { id: "contract", label: "Contract Template", icon: FileText },
  { id: "confirm", label: "Confirmation", icon: CheckCircle },
];

export default function PortraitSettingsPage() {
  const [tab, setTab] = useState("general");
  const [settings, setSettings] = useState<PortraitSettingsState>(
    PORTRAIT_FUNNEL_DEFAULTS
  );
  const [savedSnapshot, setSavedSnapshot] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  const [cTemplates, setCTemplates] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    msg: string;
    type: "success" | "error";
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [customDomain, setCustomDomain] = useState("");
  const [newSessionType, setNewSessionType] = useState("");

  const baseOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://clover-crm.vercel.app";
  const baseUrl = customDomain ? `https://${customDomain}` : baseOrigin;
  const publicLink = settings.userId
    ? customDomain
      ? `${baseUrl}/portrait`
      : `${baseUrl}/portrait?userId=${settings.userId}`
    : null;
  const liveInquiryLink = settings.userId
    ? customDomain
      ? `${baseUrl}/portrait/inquiry`
      : `/portrait/inquiry?userId=${settings.userId}`
    : "/portrait/inquiry";

  const copyLink = () => {
    if (!publicLink) return;
    navigator.clipboard.writeText(publicLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/portrait-settings").then((r) => r.json()).catch(() => null),
      fetch("/api/contract-templates").then((r) => r.json()).catch(() => null),
      fetch("/api/settings").then((r) => r.json()).catch(() => null),
    ]).then(([pRes, cRes, sRes]) => {
      if (!active) return;
      const loaded: PortraitSettingsState = pRes?.success
        ? { ...PORTRAIT_FUNNEL_DEFAULTS, ...pRes.settings }
        : PORTRAIT_FUNNEL_DEFAULTS;
      setSettings(loaded);
      setSavedSnapshot(JSON.stringify(loaded));
      setHydrated(true);

      if (cRes?.success) setCTemplates(cRes.templates || []);
      if (sRes?.success && sRes.config?.customDomain) {
        setCustomDomain(sRes.config.customDomain);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const currentSnapshot = useMemo(() => JSON.stringify(settings), [settings]);
  const hasUnsavedChanges =
    hydrated && savedSnapshot !== "" && currentSnapshot !== savedSnapshot;

  const showToast = (msg: string, type: "success" | "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/portrait-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });

      const data = await res.json();
      if (data.success) {
        setSavedSnapshot(JSON.stringify(settings));
        showToast("Settings saved!", "success");
      } else {
        showToast(data.error || "Save failed.", "error");
      }
    } catch {
      showToast("Network error.", "error");
    } finally {
      setSaving(false);
    }
  };

  // Compute configured status & counts for all 10 tabs
  const tabsWithStatus: FunnelTabItem[] = useMemo(() => {
    const d = PORTRAIT_FUNNEL_DEFAULTS;
    const generalConfigured =
      Boolean(settings.welcomeHeroPhotoUrl) ||
      settings.welcomeHeroHeadline !== d.welcomeHeroHeadline ||
      settings.welcomeHeroSubheadline !== d.welcomeHeroSubheadline ||
      settings.heroHeadline !== d.heroHeadline ||
      settings.heroSubheadline !== d.heroSubheadline;

    const styleConfigured =
      settings.styleHeading !== d.styleHeading ||
      settings.styleDescription !== d.styleDescription ||
      settings.stylePhotoUrl !== d.stylePhotoUrl ||
      JSON.stringify(settings.styleBullets || []) !==
        JSON.stringify(d.styleBullets);

    const whatsNextConfigured =
      settings.whatsNextHeading !== d.whatsNextHeading ||
      settings.whatsNextSub !== d.whatsNextSub ||
      JSON.stringify(settings.whatsNextSteps || []) !==
        JSON.stringify(d.whatsNextSteps);

    const paymentConfigured =
      (settings.paymentMethods || []).length > 0 ||
      Boolean(settings.venmoHandle?.trim()) ||
      Boolean(settings.paypalLink?.trim()) ||
      Boolean(settings.zelleContact?.trim());

    const stepsConfigured = (settings.steps || []).some((st, idx) => {
      const def = d.steps[idx];
      return def && (st.title !== def.title || st.subtitle !== def.subtitle);
    });

    const confirmConfigured =
      settings.confirmationTitle !== d.confirmationTitle ||
      settings.confirmationMessage !== d.confirmationMessage ||
      settings.showWelcomePage === false;

    const statusMap: Record<string, { isConfigured?: boolean; count?: number }> =
      {
        general: { isConfigured: generalConfigured },
        questions: {
          isConfigured: (settings.customQuestions || []).length > 0,
          count: (settings.customQuestions || []).length,
        },
        sessions: {
          isConfigured:
            JSON.stringify(settings.sessionTypes || []) !==
              JSON.stringify(d.sessionTypes) ||
            settings.retainerAmount !== d.retainerAmount,
          count: (settings.sessionTypes || []).length,
        },
        style: { isConfigured: styleConfigured },
        packages: {
          isConfigured:
            JSON.stringify(settings.packages || []) !==
            JSON.stringify(d.packages),
          count: (settings.packages || []).length,
        },
        whatsnext: { isConfigured: whatsNextConfigured },
        payment: {
          isConfigured: paymentConfigured,
          count: (settings.paymentMethods || []).length,
        },
        steps: { isConfigured: stepsConfigured },
        contract: { isConfigured: Boolean(settings.contractTemplateId) },
        confirm: { isConfigured: confirmConfigured },
      };

    return TAB_DEFS.map((t) => ({
      ...t,
      ...statusMap[t.id],
    }));
  }, [settings]);

  const inputClass =
    "w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors";
  const labelClass =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5";

  const addSessionType = () => {
    const clean = newSessionType.trim();
    if (!clean || settings.sessionTypes.includes(clean)) return;
    setSettings((s) => ({
      ...s,
      sessionTypes: [...s.sessionTypes, clean],
    }));
    setNewSessionType("");
  };

  return (
    <div className="animate-fade-in w-full max-w-[1280px] mx-auto pb-16 overflow-x-clip">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h1 className="page-title m-0">Portrait Funnel Settings</h1>
          <p className="page-subtitle m-0 mt-1">
            Customize the design, steps, and payment flow for your public
            Portrait Booking Page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {hasUnsavedChanges && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
              <span
                className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"
                aria-hidden="true"
              />
              Unsaved changes
            </span>
          )}
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="btn btn-primary inline-flex items-center gap-2 !w-auto px-5 py-2.5"
          >
            <Save size={16} />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </div>

      {/* Public Link Banner */}
      {publicLink && (
        <div
          className="rounded-xl p-4 sm:p-5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm"
          style={{
            background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-slate-400 mb-1">
              <Link2 size={12} aria-hidden="true" />
              <span>Your Public Portrait Booking Page</span>
            </div>
            <div className="font-mono text-xs sm:text-sm text-slate-100 truncate">
              {publicLink}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={copyLink}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border-0 cursor-pointer transition-colors whitespace-nowrap ${
                copied
                  ? "bg-emerald-500 text-white"
                  : "bg-white/10 hover:bg-white/20 text-white"
              }`}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? "Copied!" : "Copy Link"}</span>
            </button>
            <a
              href={publicLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-teal-600 hover:bg-teal-500 text-white no-underline transition-colors whitespace-nowrap"
            >
              <span>Preview</span>
              <ExternalLink size={13} />
            </a>
          </div>
        </div>
      )}

      {/* Single-Row Clean Tab Bar (eliminates 2-row wrapping / orphan row) */}
      <FunnelTabBar
        tabs={tabsWithStatus}
        activeTab={tab}
        onSelectTab={setTab}
      />

      {/* Main Content Card */}
      <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0">
        {/* 1. GENERAL INTRO TAB */}
        {tab === "general" && (
          <div
            role="tabpanel"
            aria-labelledby="funnel-tab-general"
            className="space-y-6 min-w-0"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  Welcome Page Hero &amp; Inquiry Intro
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Customize the Welcome Guide hero section and the opening copy
                  shown above your Portrait Inquiry form.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSettings((s) => ({
                      ...s,
                      welcomeHeroPhotoUrl:
                        PORTRAIT_FUNNEL_DEFAULTS.welcomeHeroPhotoUrl,
                      welcomeHeroHeadline:
                        PORTRAIT_FUNNEL_DEFAULTS.welcomeHeroHeadline,
                      welcomeHeroSubheadline:
                        PORTRAIT_FUNNEL_DEFAULTS.welcomeHeroSubheadline,
                      heroHeadline: PORTRAIT_FUNNEL_DEFAULTS.heroHeadline,
                      heroSubheadline: PORTRAIT_FUNNEL_DEFAULTS.heroSubheadline,
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
                >
                  <RotateCcw size={12} />
                  Reset to Default
                </button>
                <a
                  href={liveInquiryLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
                >
                  Live Portrait Funnel
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <ImageDropzone
                  label="Hero Background Photo"
                  value={settings.welcomeHeroPhotoUrl}
                  onChange={(val) =>
                    setSettings((s) => ({ ...s, welcomeHeroPhotoUrl: val }))
                  }
                  aspectRatio="video"
                  maxDimension={2000}
                  quality={0.95}
                />
                <p className="text-xs text-slate-400 mt-1.5 mb-0">
                  If no photo is uploaded, a refined dark studio gradient will
                  be displayed instead.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Welcome Hero Headline</label>
                  <input
                    className={inputClass}
                    value={settings.welcomeHeroHeadline}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        welcomeHeroHeadline: e.target.value,
                      }))
                    }
                    placeholder="e.g. Welcome to the Experience."
                  />
                </div>
                <div>
                  <label className={labelClass}>Inquiry Form Headline</label>
                  <input
                    className={inputClass}
                    value={settings.heroHeadline}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        heroHeadline: e.target.value,
                      }))
                    }
                    placeholder="e.g. Let's plan your perfect session."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Welcome Hero Subheadline</label>
                  <textarea
                    className={`${inputClass} resize-y`}
                    rows={3}
                    value={settings.welcomeHeroSubheadline}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        welcomeHeroSubheadline: e.target.value,
                      }))
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Inquiry Form Subheadline</label>
                  <textarea
                    className={`${inputClass} resize-y`}
                    rows={3}
                    value={settings.heroSubheadline}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        heroSubheadline: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. CUSTOM QUESTIONS TAB */}
        {tab === "questions" && (
          <div
            role="tabpanel"
            aria-labelledby="funnel-tab-questions"
            className="space-y-5 min-w-0"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  Custom Inquiry Questions
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Add custom prompts to your initial Portrait Inquiry form.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/dashboard/questionnaire"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 bg-white border border-slate-200 no-underline transition-colors"
                >
                  <ClipboardList size={12} className="text-teal-700" />
                  Questionnaires
                  <ExternalLink size={11} />
                </Link>
                <a
                  href={liveInquiryLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
                >
                  Live Portrait Funnel
                  <ExternalLink size={11} />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    setSettings((s) => ({
                      ...s,
                      customQuestions: [
                        ...s.customQuestions,
                        {
                          label: "New Question",
                          type: "text",
                          options: [],
                          required: false,
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                >
                  <Plus size={13} /> Add Question
                </button>
              </div>
            </div>

            {settings.customQuestions.length > 0 ? (
              <div className="space-y-3">
                {settings.customQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      <div className="md:col-span-6">
                        <label className={labelClass}>Question Label</label>
                        <input
                          className={inputClass}
                          value={q.label}
                          onChange={(e) => {
                            const qs = [...settings.customQuestions];
                            qs[idx] = { ...qs[idx], label: e.target.value };
                            setSettings((s) => ({ ...s, customQuestions: qs }));
                          }}
                        />
                      </div>
                      <div className="md:col-span-3">
                        <label className={labelClass}>Answer Type</label>
                        <select
                          className={inputClass}
                          value={q.type}
                          onChange={(e) => {
                            const qs = [...settings.customQuestions];
                            qs[idx] = { ...qs[idx], type: e.target.value };
                            setSettings((s) => ({ ...s, customQuestions: qs }));
                          }}
                        >
                          <option value="text">Short Text</option>
                          <option value="textarea">Long Text</option>
                          <option value="select">Dropdown</option>
                        </select>
                      </div>
                      <div className="md:col-span-3 flex items-center justify-between gap-2 pb-1.5">
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={q.required}
                            onChange={(e) => {
                              const qs = [...settings.customQuestions];
                              qs[idx] = {
                                ...qs[idx],
                                required: e.target.checked,
                              };
                              setSettings((s) => ({
                                ...s,
                                customQuestions: qs,
                              }));
                            }}
                          />
                          Required
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const qs = [...settings.customQuestions];
                            qs.splice(idx, 1);
                            setSettings((s) => ({ ...s, customQuestions: qs }));
                          }}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 bg-transparent border-0 cursor-pointer transition-colors"
                          aria-label={`Delete question ${idx + 1}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    {q.type === "select" && (
                      <div>
                        <label className={labelClass}>
                          Dropdown Options (comma separated)
                        </label>
                        <input
                          className={inputClass}
                          value={q.options?.join(", ") || ""}
                          onChange={(e) => {
                            const qs = [...settings.customQuestions];
                            qs[idx] = {
                              ...qs[idx],
                              options: e.target.value
                                .split(",")
                                .map((o) => o.trim())
                                .filter(Boolean),
                            };
                            setSettings((s) => ({ ...s, customQuestions: qs }));
                          }}
                          placeholder="e.g. Studio, Outdoor, In-Home"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-400">
                No custom questions added yet. Click &ldquo;Add Question&rdquo;
                above to personalize your inquiry form.
              </div>
            )}
          </div>
        )}

        {/* 3. SESSION TYPES TAB */}
        {tab === "sessions" && (
          <div
            role="tabpanel"
            aria-labelledby="funnel-tab-sessions"
            className="space-y-6 min-w-0"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  Session Types &amp; Retainer
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Available portrait session options clients can select on the
                  inquiry form, plus your fixed retainer deposit amount.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/dashboard/services"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
                >
                  <Package size={12} />
                  Services
                  <ExternalLink size={11} />
                </Link>
                <a
                  href={liveInquiryLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 bg-white border border-slate-200 no-underline transition-colors"
                >
                  Live Portrait Funnel
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>

            <div>
              <label className={labelClass}>Active Session Types</label>
              <div className="flex flex-wrap gap-2 mb-3">
                {settings.sessionTypes.map((type) => (
                  <span
                    key={type}
                    className="inline-flex items-center gap-1.5 bg-teal-700 text-white px-3 py-1.5 rounded-full text-xs font-semibold"
                  >
                    <span>{type}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((s) => ({
                          ...s,
                          sessionTypes: s.sessionTypes.filter(
                            (t) => t !== type
                          ),
                        }))
                      }
                      aria-label={`Remove ${type}`}
                      className="bg-transparent border-0 text-white/80 hover:text-white cursor-pointer p-0 leading-none text-sm"
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2 max-w-lg">
                <input
                  className={inputClass}
                  value={newSessionType}
                  onChange={(e) => setNewSessionType(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSessionType();
                    }
                  }}
                  placeholder="Add a session type (e.g. Branding Mini)..."
                />
                <button
                  type="button"
                  onClick={addSessionType}
                  className="btn btn-outline shrink-0 inline-flex items-center justify-center gap-1.5 px-4"
                >
                  <Plus size={14} /> Add
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 m-0 mb-3">
                Retainer Settings
              </h3>
              <div className="max-w-[220px]">
                <label className={labelClass}>Retainer Amount ($)</label>
                <div className="relative">
                  <DollarSign
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    type="number"
                    className={`${inputClass} pl-8`}
                    value={settings.retainerAmount}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        retainerAmount: parseFloat(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. SIGNATURE STYLE TAB */}
        {tab === "style" && (
          <div
            role="tabpanel"
            aria-labelledby="funnel-tab-style"
            className="space-y-5 min-w-0"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  Signature Style Section
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Appears on the Welcome Guide to communicate your editing style
                  and session approach.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    styleHeading: PORTRAIT_FUNNEL_DEFAULTS.styleHeading,
                    styleDescription: PORTRAIT_FUNNEL_DEFAULTS.styleDescription,
                    stylePhotoUrl: PORTRAIT_FUNNEL_DEFAULTS.stylePhotoUrl,
                    styleBullets: [...PORTRAIT_FUNNEL_DEFAULTS.styleBullets],
                  }))
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
              >
                <RotateCcw size={12} />
                Reset to Default
              </button>
            </div>

            <div>
              <label className={labelClass}>Heading</label>
              <input
                className={inputClass}
                value={settings.styleHeading}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, styleHeading: e.target.value }))
                }
              />
            </div>

            <div>
              <label className={labelClass}>Description</label>
              <textarea
                className={`${inputClass} resize-y`}
                rows={4}
                value={settings.styleDescription}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    styleDescription: e.target.value,
                  }))
                }
              />
            </div>

            <div>
              <ImageDropzone
                label="Style Photo"
                value={settings.stylePhotoUrl}
                onChange={(val) =>
                  setSettings((s) => ({ ...s, stylePhotoUrl: val }))
                }
                aspectRatio="auto"
                maxDimension={2000}
                quality={0.95}
              />
              <div className="text-[11px] mt-1.5 text-slate-400">
                Recommended: portrait/vertical orientation
              </div>
            </div>

            <div>
              <label className={labelClass}>Style Bullets</label>
              <div className="space-y-2 mb-3">
                {settings.styleBullets.map((bullet, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      className={inputClass}
                      value={bullet}
                      onChange={(e) => {
                        const b = [...settings.styleBullets];
                        b[idx] = e.target.value;
                        setSettings((s) => ({ ...s, styleBullets: b }));
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const b = [...settings.styleBullets];
                        b.splice(idx, 1);
                        setSettings((s) => ({ ...s, styleBullets: b }));
                      }}
                      className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0 transition-colors"
                      aria-label="Remove bullet"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    styleBullets: [...s.styleBullets, "New bullet point"],
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
              >
                <Plus size={14} /> Add Bullet
              </button>
            </div>
          </div>
        )}

        {/* 5. INVESTMENT PACKAGES TAB */}
        {tab === "packages" && (
          <div
            role="tabpanel"
            aria-labelledby="funnel-tab-packages"
            className="space-y-5 min-w-0"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  Investment Packages
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Configure the portrait collections shown on your Welcome Guide.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/dashboard/services"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 bg-white border border-slate-200 no-underline transition-colors"
                >
                  <Package size={12} className="text-teal-700" />
                  Services Catalog
                  <ExternalLink size={11} />
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    setSettings((s) => ({
                      ...s,
                      packages: [
                        ...s.packages,
                        {
                          name: "New Package",
                          price: 500,
                          description: "Custom portrait session collection.",
                          features: [],
                          featured: false,
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold border-0 cursor-pointer transition-colors"
                >
                  <Plus size={13} /> Add Package
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {settings.packages.map((pkg, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-4 sm:p-5 relative space-y-3.5 min-w-0 ${
                    pkg.featured
                      ? "bg-teal-50/30 border-2 border-teal-600/80"
                      : "bg-[#f8f9fb] border border-slate-200/90"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      const p = [...settings.packages];
                      p.splice(idx, 1);
                      setSettings((s) => ({ ...s, packages: p }));
                    }}
                    aria-label={`Delete ${pkg.name}`}
                    className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 bg-transparent border-0 cursor-pointer transition-colors"
                  >
                    <Trash2 size={15} />
                  </button>

                  <div className="pr-8">
                    <label className={labelClass}>Package Name</label>
                    <input
                      className={inputClass}
                      value={pkg.name}
                      onChange={(e) => {
                        const p = [...settings.packages];
                        p[idx] = { ...p[idx], name: e.target.value };
                        setSettings((s) => ({ ...s, packages: p }));
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 items-end">
                    <div>
                      <label className={labelClass}>Price ($)</label>
                      <input
                        type="number"
                        className={inputClass}
                        value={pkg.price}
                        onChange={(e) => {
                          const p = [...settings.packages];
                          p[idx] = {
                            ...p[idx],
                            price: parseFloat(e.target.value) || 0,
                          };
                          setSettings((s) => ({ ...s, packages: p }));
                        }}
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pb-2.5">
                      <input
                        type="checkbox"
                        checked={pkg.featured}
                        onChange={(e) => {
                          const p = [...settings.packages];
                          p[idx] = { ...p[idx], featured: e.target.checked };
                          setSettings((s) => ({ ...s, packages: p }));
                        }}
                      />
                      Most Popular
                    </label>
                  </div>

                  <div>
                    <label className={labelClass}>Description</label>
                    <textarea
                      className={`${inputClass} resize-y`}
                      rows={2}
                      value={pkg.description}
                      onChange={(e) => {
                        const p = [...settings.packages];
                        p[idx] = { ...p[idx], description: e.target.value };
                        setSettings((s) => ({ ...s, packages: p }));
                      }}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>
                      Features (comma separated)
                    </label>
                    <input
                      className={inputClass}
                      value={pkg.features.join(", ")}
                      onChange={(e) => {
                        const p = [...settings.packages];
                        p[idx] = {
                          ...p[idx],
                          features: e.target.value
                            .split(",")
                            .map((f) => f.trim())
                            .filter(Boolean),
                        };
                        setSettings((s) => ({ ...s, packages: p }));
                      }}
                      placeholder="e.g. 1 Hour, 50 Images, Online Gallery"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. WHAT'S NEXT TAB */}
        {tab === "whatsnext" && (
          <div
            role="tabpanel"
            aria-labelledby="funnel-tab-whatsnext"
            className="space-y-5 min-w-0"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  What&apos;s Next Section
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Configure the 3-step booking summary shown at the bottom of
                  your Portrait Welcome Guide.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    whatsNextHeading: PORTRAIT_FUNNEL_DEFAULTS.whatsNextHeading,
                    whatsNextSub: PORTRAIT_FUNNEL_DEFAULTS.whatsNextSub,
                    whatsNextSteps:
                      PORTRAIT_FUNNEL_DEFAULTS.whatsNextSteps.map((step) => ({
                        ...step,
                      })),
                  }))
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
              >
                <RotateCcw size={12} />
                Reset to Default
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Section Heading</label>
                <input
                  className={inputClass}
                  value={settings.whatsNextHeading}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      whatsNextHeading: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Section Subheading</label>
                <input
                  className={inputClass}
                  value={settings.whatsNextSub}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, whatsNextSub: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {settings.whatsNextSteps.map((step, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 space-y-3 min-w-0"
                >
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-teal-700">
                    Step {idx + 1}
                  </div>
                  <div>
                    <label className={labelClass}>Title</label>
                    <input
                      className={inputClass}
                      value={step.title}
                      onChange={(e) => {
                        const ws = [...settings.whatsNextSteps];
                        ws[idx] = { ...ws[idx], title: e.target.value };
                        setSettings((s) => ({ ...s, whatsNextSteps: ws }));
                      }}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Description</label>
                    <textarea
                      className={`${inputClass} resize-y`}
                      rows={3}
                      value={step.description}
                      onChange={(e) => {
                        const ws = [...settings.whatsNextSteps];
                        ws[idx] = { ...ws[idx], description: e.target.value };
                        setSettings((s) => ({ ...s, whatsNextSteps: ws }));
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 7. PAYMENT METHODS TAB */}
        {tab === "payment" && (
          <div role="tabpanel" aria-labelledby="funnel-tab-payment">
            <PortraitPaymentEditor
              paymentMethods={settings.paymentMethods}
              paymentInstructions={settings.paymentInstructions}
              venmoHandle={settings.venmoHandle}
              paypalLink={settings.paypalLink}
              zelleContact={settings.zelleContact}
              liveFunnelHref={liveInquiryLink}
              onToggleMethod={(method) => {
                setSettings((s) => {
                  const active = s.paymentMethods.includes(method);
                  const nextMethods = active
                    ? s.paymentMethods.filter((m) => m !== method)
                    : [...s.paymentMethods, method];
                  return { ...s, paymentMethods: nextMethods };
                });
              }}
              onChangeField={(field, value) =>
                setSettings((s) => ({ ...s, [field]: value }))
              }
            />
          </div>
        )}

        {/* 8. FUNNEL STEP TEXT TAB */}
        {tab === "steps" && (
          <div role="tabpanel" aria-labelledby="funnel-tab-steps">
            <PortraitStepTextEditor
              steps={settings.steps}
              liveFunnelHref={liveInquiryLink}
              onUpdateStep={(i, field, val) => {
                const nextSteps = [...settings.steps];
                nextSteps[i] = { ...nextSteps[i], [field]: val };
                setSettings((s) => ({ ...s, steps: nextSteps }));
              }}
              onResetStep={(i) => {
                const nextSteps = [...settings.steps];
                nextSteps[i] = { ...PORTRAIT_FUNNEL_DEFAULTS.steps[i] };
                setSettings((s) => ({ ...s, steps: nextSteps }));
              }}
              onResetAll={() =>
                setSettings((s) => ({
                  ...s,
                  steps: PORTRAIT_FUNNEL_DEFAULTS.steps.map((st) => ({ ...st })),
                }))
              }
            />
          </div>
        )}

        {/* 9. CONTRACT TEMPLATE TAB */}
        {tab === "contract" && (
          <div
            role="tabpanel"
            aria-labelledby="funnel-tab-contract"
            className="space-y-5 min-w-0"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  Contract Template
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Select the agreement shown in Step 2 of the Portrait Funnel.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/dashboard/templates?tab=contracts"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
                >
                  <FileSignature size={12} />
                  Smart Files (Contracts)
                  <ExternalLink size={11} />
                </Link>
                <a
                  href={liveInquiryLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 bg-white border border-slate-200 no-underline transition-colors"
                >
                  Live Portrait Funnel
                  <ExternalLink size={11} />
                </a>
              </div>
            </div>

            <div className="max-w-xl">
              <label className={labelClass}>Selected Contract Template</label>
              <select
                value={settings.contractTemplateId || ""}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    contractTemplateId: e.target.value
                      ? parseInt(e.target.value, 10)
                      : null,
                  }))
                }
                className={`${inputClass} cursor-pointer`}
              >
                <option value="">
                  -- No Contract Selected (Will use default text) --
                </option>
                {cTemplates.map((t) => (
                  <option key={t.Template_ID} value={t.Template_ID}>
                    {t.Name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* 10. CONFIRMATION TAB */}
        {tab === "confirm" && (
          <div
            role="tabpanel"
            aria-labelledby="funnel-tab-confirm"
            className="space-y-5 min-w-0"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  Booking Confirmation Screen
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Control post-submission routing and the confirmation copy
                  clients see once booked.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    confirmationTitle:
                      PORTRAIT_FUNNEL_DEFAULTS.confirmationTitle,
                    confirmationMessage:
                      PORTRAIT_FUNNEL_DEFAULTS.confirmationMessage,
                    showWelcomePage: PORTRAIT_FUNNEL_DEFAULTS.showWelcomePage,
                  }))
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
              >
                <RotateCcw size={12} />
                Reset to Default
              </button>
            </div>

            <label className="flex items-start justify-between gap-4 rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 cursor-pointer">
              <div>
                <div className="font-bold text-sm text-slate-900">
                  Redirect to Welcome Guide after Submission
                </div>
                <div className="text-xs text-slate-500 mt-1 leading-relaxed">
                  If unchecked, clients will see the confirmation screen below
                  immediately instead of navigating to the Welcome Guide page.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.showWelcomePage !== false}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    showWelcomePage: e.target.checked,
                  }))
                }
                className="w-4 h-4 mt-1 shrink-0 cursor-pointer"
              />
            </label>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4 min-w-0">
                <div>
                  <label className={labelClass}>Confirmation Heading</label>
                  <input
                    className={inputClass}
                    value={settings.confirmationTitle}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        confirmationTitle: e.target.value,
                      }))
                    }
                    placeholder="e.g. Booking Confirmed!"
                  />
                </div>
                <div>
                  <label className={labelClass}>Confirmation Message</label>
                  <textarea
                    value={settings.confirmationMessage}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        confirmationMessage: e.target.value,
                      }))
                    }
                    rows={5}
                    placeholder="e.g. Thank you! Your deposit has been received..."
                    className={`${inputClass} resize-y leading-relaxed`}
                  />
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 min-w-0">
                <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                  <Eye size={12} />
                  <span>Confirmation Preview</span>
                </div>
                <div className="rounded-xl bg-white border border-slate-200/70 p-6 text-center">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                    <CheckCircle size={26} />
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900 m-0 mb-2 break-words">
                    {settings.confirmationTitle || "Booking Confirmed!"}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed m-0 break-words">
                    {settings.confirmationMessage}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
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
