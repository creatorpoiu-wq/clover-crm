"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Save,
  Plus,
  Trash2,
  Settings,
  Package,
  CreditCard,
  CheckCircle,
  Type,
  Mail,
  Camera,
  ArrowRight,
  FileText,
  RotateCcw,
  ExternalLink,
  Copy,
  Check,
  ClipboardList,
  FileSignature,
  AlertCircle,
  Eye,
  Link2,
} from "lucide-react";
import ImageDropzone from "@/components/ui/ImageDropzone";
import FunnelTabBar, {
  FunnelTabItem,
} from "@/components/booking-settings/FunnelTabBar";
import StepTextEditor from "@/components/booking-settings/StepTextEditor";
import ProposalEmailEditor from "@/components/booking-settings/ProposalEmailEditor";
import {
  BOOKING_FUNNEL_DEFAULTS,
  BookingFunnelSettingsState,
  PROPOSAL_EMAIL_DEFAULTS,
} from "@/lib/booking-funnel-defaults";

const TAB_DEFS = [
  { id: "general", label: "General Intro", icon: Settings },
  { id: "style", label: "Signature Style", icon: Camera },
  { id: "investment", label: "Investment", icon: Package },
  { id: "addons", label: "Add-Ons", icon: Package },
  { id: "forms", label: "Forms", icon: FileText },
  { id: "whatsnext", label: "What's Next", icon: ArrowRight },
  { id: "payment", label: "Payment", icon: CreditCard },
  { id: "steps", label: "Step Text", icon: Type },
  { id: "confirm", label: "Confirmation", icon: CheckCircle },
  { id: "email", label: "Proposal Email", icon: Mail },
];

export default function BookingSettingsPage() {
  const [tab, setTab] = useState("steps");
  const [settings, setSettings] = useState<BookingFunnelSettingsState>(
    BOOKING_FUNNEL_DEFAULTS
  );
  const [emailSettings, setEmailSettings] = useState<any>({});
  const [savedSnapshot, setSavedSnapshot] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    msg: string;
    type: "success" | "error";
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [customDomain, setCustomDomain] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [qTemplates, setQTemplates] = useState<any[]>([]);
  const [cTemplates, setCTemplates] = useState<any[]>([]);

  // Input states for list additions
  const [newAddon, setNewAddon] = useState({ name: "", desc: "", price: "" });
  const [newPayment, setNewPayment] = useState({
    name: "",
    details: "",
    enabled: true,
  });

  const baseOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://clover-crm.vercel.app";
  const baseUrl = customDomain ? `https://${customDomain}` : baseOrigin;
  const publicLink = settings.userId
    ? customDomain
      ? `${baseUrl}/booking`
      : `${baseUrl}/booking?userId=${settings.userId}`
    : null;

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
      fetch("/api/funnel-settings").then((r) => r.json()).catch(() => null),
      fetch("/api/email-settings").then((r) => r.json()).catch(() => null),
      fetch("/api/settings").then((r) => r.json()).catch(() => null),
      fetch("/api/questionnaire?type=templates")
        .then((r) => r.json())
        .catch(() => null),
      fetch("/api/contract-templates").then((r) => r.json()).catch(() => null),
    ]).then(([funnelRes, emailRes, configRes, qRes, cRes]) => {
      if (!active) return;

      const loadedSettings: BookingFunnelSettingsState = funnelRes?.success
        ? { ...BOOKING_FUNNEL_DEFAULTS, ...funnelRes.settings }
        : BOOKING_FUNNEL_DEFAULTS;
      const loadedEmail = emailRes?.success ? emailRes.settings : {};

      setSettings(loadedSettings);
      setEmailSettings(loadedEmail);
      setSavedSnapshot(
        JSON.stringify({ settings: loadedSettings, emailSettings: loadedEmail })
      );
      setHydrated(true);

      if (configRes?.success && configRes.config) {
        if (configRes.config.customDomain) {
          setCustomDomain(configRes.config.customDomain);
        }
        if (configRes.config.companyName) {
          setCompanyName(configRes.config.companyName);
        }
      }
      if (qRes?.success) setQTemplates(qRes.templates || []);
      if (cRes?.success) setCTemplates(cRes.templates || []);
    });

    return () => {
      active = false;
    };
  }, []);

  const currentSnapshot = useMemo(
    () => JSON.stringify({ settings, emailSettings }),
    [settings, emailSettings]
  );

  const hasUnsavedChanges =
    hydrated && savedSnapshot !== "" && currentSnapshot !== savedSnapshot;

  const showToast = (msg: string, type: "success" | "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const save = async () => {
    setSaving(true);
    try {
      const p1 = fetch("/api/funnel-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const p2 = fetch("/api/email-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(emailSettings),
      });

      const [res1, res2] = await Promise.all([p1, p2]);
      const d1 = await res1.json();
      const d2 = await res2.json();

      if (d1.success && d2.success) {
        setSavedSnapshot(JSON.stringify({ settings, emailSettings }));
        showToast("Settings saved!", "success");
      } else {
        showToast(d1.error || d2.error || "Save failed.", "error");
      }
    } catch {
      showToast("Network error.", "error");
    } finally {
      setSaving(false);
    }
  };

  const updateStep = (i: number, field: "title" | "subtitle", val: string) => {
    const steps = [...(settings.steps || BOOKING_FUNNEL_DEFAULTS.steps)];
    steps[i] = { ...steps[i], [field]: val };
    setSettings((s) => ({ ...s, steps }));
  };

  const resetStep = (i: number) => {
    const steps = [...(settings.steps || BOOKING_FUNNEL_DEFAULTS.steps)];
    steps[i] = { ...BOOKING_FUNNEL_DEFAULTS.steps[i] };
    setSettings((s) => ({ ...s, steps }));
  };

  const resetAllSteps = () => {
    setSettings((s) => ({
      ...s,
      steps: BOOKING_FUNNEL_DEFAULTS.steps.map((st) => ({ ...st })),
    }));
  };

  const updateEmail = (field: "subject" | "greeting" | "body", val: string) => {
    setEmailSettings((s: any) => ({
      ...s,
      proposal: {
        ...s?.proposal,
        [field]: val,
      },
    }));
  };

  const resetEmailField = (field: "subject" | "greeting" | "body") => {
    updateEmail(field, PROPOSAL_EMAIL_DEFAULTS[field]);
  };

  const resetAllEmail = () => {
    setEmailSettings((s: any) => ({
      ...s,
      proposal: {
        ...s?.proposal,
        subject: PROPOSAL_EMAIL_DEFAULTS.subject,
        greeting: PROPOSAL_EMAIL_DEFAULTS.greeting,
        body: PROPOSAL_EMAIL_DEFAULTS.body,
      },
    }));
  };

  const addAddon = () => {
    if (!newAddon.name.trim() || !newAddon.price) return;
    const addon = {
      id: `a${Date.now()}`,
      name: newAddon.name.trim(),
      desc: newAddon.desc.trim(),
      price: parseFloat(newAddon.price) || 0,
    };
    setSettings((s) => ({ ...s, addons: [...(s.addons || []), addon] }));
    setNewAddon({ name: "", desc: "", price: "" });
  };

  const removeAddon = (id: string) => {
    setSettings((s) => ({
      ...s,
      addons: (s.addons || []).filter((a: any) => a.id !== id),
    }));
  };

  const addPayment = () => {
    if (!newPayment.name.trim()) return;
    const pm = {
      id: `pm${Date.now()}`,
      name: newPayment.name.trim(),
      details: newPayment.details.trim(),
      enabled: true,
    };
    setSettings((s) => ({
      ...s,
      paymentMethods: [...(s.paymentMethods || []), pm],
    }));
    setNewPayment({ name: "", details: "", enabled: true });
  };

  const removePayment = (id: string) => {
    setSettings((s) => ({
      ...s,
      paymentMethods: (s.paymentMethods || []).filter((p: any) => p.id !== id),
    }));
  };

  const togglePayment = (id: string) => {
    setSettings((s) => ({
      ...s,
      paymentMethods: (s.paymentMethods || []).map((p: any) =>
        p.id === id ? { ...p, enabled: !p.enabled } : p
      ),
    }));
  };

  // Compute configured status & counts for all 10 tabs
  const tabsWithStatus: FunnelTabItem[] = useMemo(() => {
    const d = BOOKING_FUNNEL_DEFAULTS;
    const generalConfigured =
      Boolean(settings.coverImage) ||
      settings.welcomeHeroHeadline !== d.welcomeHeroHeadline ||
      settings.welcomeHeroSubheadline !== d.welcomeHeroSubheadline;

    const styleConfigured =
      settings.styleHeading !== d.styleHeading ||
      settings.styleDescription !== d.styleDescription ||
      settings.styleMediaType === "video" ||
      settings.stylePhotoUrl !== d.stylePhotoUrl ||
      JSON.stringify(settings.styleBullets || []) !==
        JSON.stringify(d.styleBullets);

    const investmentConfigured =
      settings.investmentHeadline !== d.investmentHeadline ||
      settings.investmentDescription !== d.investmentDescription;

    const formsConfigured =
      Boolean(settings.questionnaireTemplateId) ||
      Boolean(settings.contractTemplateId);

    const whatsNextConfigured =
      settings.whatsNextHeading !== d.whatsNextHeading ||
      settings.whatsNextSub !== d.whatsNextSub ||
      JSON.stringify(settings.whatsNextSteps || []) !==
        JSON.stringify(d.whatsNextSteps);

    const stepsConfigured = (settings.steps || []).some((st, idx) => {
      const def = d.steps[idx];
      return def && (st.title !== def.title || st.subtitle !== def.subtitle);
    });

    const confirmConfigured =
      settings.confirmationTitle !== d.confirmationTitle ||
      settings.confirmationMessage !== d.confirmationMessage;

    const pEmail = emailSettings?.proposal || {};
    const emailConfigured =
      (pEmail.subject && pEmail.subject !== PROPOSAL_EMAIL_DEFAULTS.subject) ||
      (pEmail.greeting &&
        pEmail.greeting !== PROPOSAL_EMAIL_DEFAULTS.greeting) ||
      (pEmail.body && pEmail.body !== PROPOSAL_EMAIL_DEFAULTS.body);

    const statusMap: Record<string, { isConfigured?: boolean; count?: number }> =
      {
        general: { isConfigured: generalConfigured },
        style: { isConfigured: styleConfigured },
        investment: { isConfigured: investmentConfigured },
        addons: {
          isConfigured: (settings.addons || []).length > 0,
          count: (settings.addons || []).length,
        },
        forms: { isConfigured: formsConfigured },
        whatsnext: { isConfigured: whatsNextConfigured },
        payment: {
          isConfigured:
            (settings.paymentMethods || []).length > 0 ||
            Boolean(settings.requireReceiptUpload),
          count: (settings.paymentMethods || []).length,
        },
        steps: { isConfigured: stepsConfigured },
        confirm: { isConfigured: confirmConfigured },
        email: { isConfigured: Boolean(emailConfigured) },
      };

    return TAB_DEFS.map((t) => ({
      ...t,
      ...statusMap[t.id],
    }));
  }, [settings, emailSettings]);

  const inputClass =
    "w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors";
  const labelClass =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5";

  const whatsNextCount = (settings.whatsNextSteps || []).length;
  const whatsNextNeedsAlignment =
    whatsNextCount !== 4 ||
    /3-step/i.test(settings.whatsNextSub || "");

  return (
    <div className="animate-fade-in w-full max-w-[1280px] mx-auto pb-12 overflow-x-clip">
      {/* Top Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h1 className="page-title m-0">Booking Funnel Settings</h1>
          <p className="page-subtitle m-0 mt-1">
            Customize every section and step of your client-facing Wedding
            Booking Funnel.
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

      {/* Public Booking Link Banner */}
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
              <span>Your Public Booking Page</span>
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

      {/* Single-Row Clean Tab Navigation with Configured Indicators */}
      <FunnelTabBar
        tabs={tabsWithStatus}
        activeTab={tab}
        onSelectTab={setTab}
      />

      {/* 1. GENERAL INTRO TAB */}
      {tab === "general" && (
        <div
          role="tabpanel"
          aria-labelledby="funnel-tab-general"
          className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900 m-0">
                Welcome Hero Section
              </h2>
              <p className="text-xs text-slate-500 mt-1 mb-0">
                The opening screen clients see when opening your wedding booking
                link or proposal.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    welcomeHeroHeadline:
                      BOOKING_FUNNEL_DEFAULTS.welcomeHeroHeadline,
                    welcomeHeroSubheadline:
                      BOOKING_FUNNEL_DEFAULTS.welcomeHeroSubheadline,
                    coverImage: BOOKING_FUNNEL_DEFAULTS.coverImage,
                  }))
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
              >
                <RotateCcw size={12} />
                Reset to Default
              </button>
              {publicLink && (
                <a
                  href={publicLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
                >
                  Live Wedding Funnel
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4 min-w-0">
              <div>
                <label className={labelClass}>Headline</label>
                <input
                  className={inputClass}
                  value={settings.welcomeHeroHeadline}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      welcomeHeroHeadline: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Subheadline</label>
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
                <ImageDropzone
                  label="Hero Cover Photo (Desktop / Landscape recommended)"
                  value={settings.coverImage || ""}
                  onChange={(val) =>
                    setSettings((s) => ({ ...s, coverImage: val }))
                  }
                  aspectRatio="auto"
                  maxDimension={2000}
                  quality={0.95}
                />
              </div>
            </div>

            {/* Mini Hero Preview */}
            <div className="lg:col-span-5 rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 min-w-0">
              <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
                <Eye size={12} />
                <span>Hero Preview</span>
              </div>
              <div
                className="relative rounded-xl overflow-hidden min-h-[210px] flex items-center justify-center p-6 text-center bg-slate-900"
                style={{
                  backgroundImage: settings.coverImage
                    ? `linear-gradient(to bottom, rgba(15,23,42,0.45), rgba(15,23,42,0.72)), url(${settings.coverImage})`
                    : "linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0f172a 100%)",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              >
                <div className="relative z-10 max-w-xs space-y-2">
                  <div className="text-lg font-extrabold text-white leading-tight break-words">
                    {settings.welcomeHeroHeadline ||
                      BOOKING_FUNNEL_DEFAULTS.welcomeHeroHeadline}
                  </div>
                  <p className="text-xs text-white/80 leading-relaxed m-0 line-clamp-3">
                    {settings.welcomeHeroSubheadline ||
                      BOOKING_FUNNEL_DEFAULTS.welcomeHeroSubheadline}
                  </p>
                  <div className="pt-2">
                    <span className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white text-slate-900 text-[11px] font-bold">
                      Explore Details →
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. SIGNATURE STYLE TAB */}
      {tab === "style" && (
        <div
          role="tabpanel"
          aria-labelledby="funnel-tab-style"
          className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900 m-0">
                Signature Style Section
              </h2>
              <p className="text-xs text-slate-500 mt-1 mb-0">
                Appears right after the Welcome Hero to showcase your
                photographic approach and visual style.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({
                  ...s,
                  styleHeading: BOOKING_FUNNEL_DEFAULTS.styleHeading,
                  styleDescription: BOOKING_FUNNEL_DEFAULTS.styleDescription,
                  styleBullets: [...BOOKING_FUNNEL_DEFAULTS.styleBullets],
                  styleMediaType: BOOKING_FUNNEL_DEFAULTS.styleMediaType,
                  stylePhotoUrl: BOOKING_FUNNEL_DEFAULTS.stylePhotoUrl,
                  styleVideo1Url: BOOKING_FUNNEL_DEFAULTS.styleVideo1Url,
                  styleVideo2Url: BOOKING_FUNNEL_DEFAULTS.styleVideo2Url,
                }))
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
            >
              <RotateCcw size={12} />
              Reset to Default
            </button>
          </div>

          <div className="space-y-5">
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
              <label className={labelClass}>Media Type</label>
              <div className="flex flex-wrap gap-4 mb-4">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="mediaType"
                    value="image"
                    checked={settings.styleMediaType !== "video"}
                    onChange={() =>
                      setSettings((s) => ({ ...s, styleMediaType: "image" }))
                    }
                  />
                  Signature Photo
                </label>
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="mediaType"
                    value="video"
                    checked={settings.styleMediaType === "video"}
                    onChange={() =>
                      setSettings((s) => ({ ...s, styleMediaType: "video" }))
                    }
                  />
                  Featured Videos (2)
                </label>
              </div>

              {settings.styleMediaType === "video" ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>
                      Video 1 URL (YouTube embed or .mp4)
                    </label>
                    <input
                      className={inputClass}
                      placeholder="e.g. https://www.youtube.com/embed/..."
                      value={settings.styleVideo1Url || ""}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          styleVideo1Url: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className={labelClass}>
                      Video 2 URL (YouTube embed or .mp4)
                    </label>
                    <input
                      className={inputClass}
                      placeholder="e.g. https://www.youtube.com/embed/..."
                      value={settings.styleVideo2Url || ""}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          styleVideo2Url: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <ImageDropzone
                    label="Style Photo"
                    value={settings.stylePhotoUrl || ""}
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
              )}
            </div>

            <div>
              <label className={labelClass}>Style Bullets</label>
              <div className="space-y-2 mb-3">
                {(settings.styleBullets || []).map(
                  (bullet: string, idx: number) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        className={inputClass}
                        value={bullet}
                        onChange={(e) => {
                          const b = [...(settings.styleBullets || [])];
                          b[idx] = e.target.value;
                          setSettings((s) => ({ ...s, styleBullets: b }));
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const b = [...(settings.styleBullets || [])];
                          b.splice(idx, 1);
                          setSettings((s) => ({ ...s, styleBullets: b }));
                        }}
                        className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0 transition-colors"
                        aria-label="Remove bullet"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    styleBullets: [
                      ...(s.styleBullets || []),
                      "New bullet point",
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
              >
                <Plus size={14} />
                Add Bullet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. INVESTMENT TAB */}
      {tab === "investment" && (
        <div
          role="tabpanel"
          aria-labelledby="funnel-tab-investment"
          className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900 m-0">
                Investment Section
              </h2>
              <p className="text-xs text-slate-500 mt-1 mb-0">
                Introduces your wedding packages on the Welcome Guide before
                clients start the 4-step booking flow.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    investmentHeadline:
                      BOOKING_FUNNEL_DEFAULTS.investmentHeadline,
                    investmentDescription:
                      BOOKING_FUNNEL_DEFAULTS.investmentDescription,
                  }))
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
              >
                <RotateCcw size={12} />
                Reset to Default
              </button>
              <Link
                href="/dashboard/services"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
              >
                <Package size={12} />
                Edit Packages in Services
                <ExternalLink size={11} />
              </Link>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className={labelClass}>Investment Headline</label>
              <input
                className={inputClass}
                value={settings.investmentHeadline || ""}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    investmentHeadline: e.target.value,
                  }))
                }
                placeholder={BOOKING_FUNNEL_DEFAULTS.investmentHeadline}
              />
            </div>
            <div>
              <label className={labelClass}>Investment Description</label>
              <textarea
                className={`${inputClass} resize-y`}
                rows={3}
                value={settings.investmentDescription || ""}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    investmentDescription: e.target.value,
                  }))
                }
                placeholder={BOOKING_FUNNEL_DEFAULTS.investmentDescription}
              />
            </div>
          </div>
        </div>
      )}

      {/* 4. ADD-ONS TAB */}
      {tab === "addons" && (
        <div
          role="tabpanel"
          aria-labelledby="funnel-tab-addons"
          className="space-y-5 min-w-0"
        >
          <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  Add New Add-On
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Optional upgrades clients can toggle right below their
                  selected wedding package.
                </p>
              </div>
              <Link
                href="/dashboard/services"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
              >
                <Package size={12} />
                Manage Base Packages
                <ExternalLink size={11} />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-3">
                <label className={labelClass}>Name</label>
                <input
                  className={inputClass}
                  value={newAddon.name}
                  onChange={(e) =>
                    setNewAddon((a) => ({ ...a, name: e.target.value }))
                  }
                  placeholder="e.g. Drone Footage"
                />
              </div>
              <div className="lg:col-span-5">
                <label className={labelClass}>Description</label>
                <input
                  className={inputClass}
                  value={newAddon.desc}
                  onChange={(e) =>
                    setNewAddon((a) => ({ ...a, desc: e.target.value }))
                  }
                  placeholder="Short description..."
                />
              </div>
              <div className="lg:col-span-2">
                <label className={labelClass}>Price ($)</label>
                <input
                  className={inputClass}
                  type="number"
                  value={newAddon.price}
                  onChange={(e) =>
                    setNewAddon((a) => ({ ...a, price: e.target.value }))
                  }
                  placeholder="300"
                />
              </div>
              <div className="lg:col-span-2">
                <button
                  type="button"
                  onClick={addAddon}
                  className="btn btn-primary w-full inline-flex items-center justify-center gap-1.5 py-2.5"
                >
                  <Plus size={16} /> Add
                </button>
              </div>
            </div>
          </div>

          {(settings.addons || []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-400">
              No add-ons configured yet. Add your first upgrade above.
            </div>
          ) : (
            <div className="space-y-3">
              {settings.addons.map((a: any) => (
                <div
                  key={a.id}
                  className="rounded-xl bg-white border border-slate-200/90 px-5 py-4 flex items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 flex flex-wrap items-center gap-2">
                      <span>{a.name}</span>
                      <span className="text-xs font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
                        +${a.price}
                      </span>
                    </div>
                    {a.desc && (
                      <div className="text-xs text-slate-500 mt-1 break-words">
                        {a.desc}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAddon(a.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 bg-transparent border-0 cursor-pointer shrink-0 transition-colors"
                    aria-label={`Remove ${a.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. FORMS TAB */}
      {tab === "forms" && (
        <div
          role="tabpanel"
          aria-labelledby="funnel-tab-forms"
          className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900 m-0">
                Forms &amp; Templates Configuration
              </h2>
              <p className="text-xs text-slate-500 mt-1 mb-0">
                Assign the default Questionnaire (Step 2) and Contract (Step 3)
                templates used in your wedding booking flow.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/dashboard/questionnaire"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
              >
                <ClipboardList size={12} />
                Questionnaires
                <ExternalLink size={11} />
              </Link>
              <Link
                href="/dashboard/templates?tab=contracts"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 bg-white border border-slate-200 no-underline transition-colors"
              >
                <FileSignature size={12} className="text-teal-700" />
                Contract Templates
                <ExternalLink size={11} />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className={labelClass}>
                Default Questionnaire Template (Step 2)
              </label>
              <select
                className={inputClass}
                value={settings.questionnaireTemplateId || ""}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    questionnaireTemplateId: e.target.value
                      ? parseInt(e.target.value, 10)
                      : null,
                  }))
                }
              >
                <option value="">-- No Questionnaire Selected --</option>
                {qTemplates.map((t) => (
                  <option key={t.Template_ID} value={t.Template_ID}>
                    {t.Name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-400 mt-1.5 mb-0">
                Need to add or reorder questions?{" "}
                <Link
                  href="/dashboard/questionnaire"
                  className="text-teal-700 font-semibold hover:underline"
                >
                  Open Questionnaire Builder
                </Link>
              </p>
            </div>

            <div>
              <label className={labelClass}>
                Default Contract Template (Step 3)
              </label>
              <select
                className={inputClass}
                value={settings.contractTemplateId || ""}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    contractTemplateId: e.target.value
                      ? parseInt(e.target.value, 10)
                      : null,
                  }))
                }
              >
                <option value="">-- No Contract Selected --</option>
                {cTemplates.map((t) => (
                  <option key={t.Template_ID} value={t.Template_ID}>
                    {t.Name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-400 mt-1.5 mb-0">
                Edit agreement clauses and smart fields in{" "}
                <Link
                  href="/dashboard/templates?tab=contracts"
                  className="text-teal-700 font-semibold hover:underline"
                >
                  Smart Files (Contracts)
                </Link>
              </p>
            </div>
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
          {whatsNextNeedsAlignment && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle
                  size={16}
                  className="text-amber-600 shrink-0 mt-0.5"
                />
                <p className="text-xs text-amber-900 m-0 leading-relaxed">
                  Your live checkout has <strong>4 steps</strong> (Client Info,
                  Questionnaire, Contract, Payment), while this section
                  currently shows{" "}
                  <strong>{whatsNextCount} step card(s)</strong>. Sync to match
                  the 4-step flow so clients see consistent expectations.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({
                    ...s,
                    whatsNextHeading: BOOKING_FUNNEL_DEFAULTS.whatsNextHeading,
                    whatsNextSub: BOOKING_FUNNEL_DEFAULTS.whatsNextSub,
                    whatsNextSteps: BOOKING_FUNNEL_DEFAULTS.whatsNextSteps.map(
                      (item) => ({ ...item })
                    ),
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold border-0 cursor-pointer shrink-0 transition-colors"
              >
                <RotateCcw size={12} />
                Sync to 4-Step Flow
              </button>
            </div>
          )}

          <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  What&apos;s Next Section
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Configure the step overview shown at the bottom of the Welcome
                  Guide right above &ldquo;Book Your Wedding Now&rdquo;.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSettings((s) => ({
                      ...s,
                      whatsNextHeading:
                        BOOKING_FUNNEL_DEFAULTS.whatsNextHeading,
                      whatsNextSub: BOOKING_FUNNEL_DEFAULTS.whatsNextSub,
                      whatsNextSteps:
                        BOOKING_FUNNEL_DEFAULTS.whatsNextSteps.map((item) => ({
                          ...item,
                        })),
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
                >
                  <RotateCcw size={12} />
                  Reset to Default
                </button>
                {whatsNextCount < 4 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        whatsNextSteps: [
                          ...(s.whatsNextSteps || []),
                          {
                            title: `Step ${(s.whatsNextSteps || []).length + 1}`,
                            description: "Describe what happens in this step.",
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 cursor-pointer transition-colors"
                  >
                    <Plus size={12} />
                    Add Step Card
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {(settings.whatsNextSteps || []).map((step: any, idx: number) => (
                <div
                  key={idx}
                  className="rounded-xl bg-[#f8f9fb] border border-slate-200/80 p-4 space-y-3 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-700">
                      Step {idx + 1}
                    </span>
                    {(settings.whatsNextSteps || []).length > 3 && (
                      <button
                        type="button"
                        onClick={() => {
                          const ws = [...(settings.whatsNextSteps || [])];
                          ws.splice(idx, 1);
                          setSettings((s) => ({ ...s, whatsNextSteps: ws }));
                        }}
                        className="p-1 text-slate-400 hover:text-red-500 bg-transparent border-0 cursor-pointer"
                        aria-label={`Remove step ${idx + 1}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Title</label>
                    <input
                      className={inputClass}
                      value={step.title}
                      onChange={(e) => {
                        const ws = [...(settings.whatsNextSteps || [])];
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
                        const ws = [...(settings.whatsNextSteps || [])];
                        ws[idx] = { ...ws[idx], description: e.target.value };
                        setSettings((s) => ({ ...s, whatsNextSteps: ws }));
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7. PAYMENT TAB */}
      {tab === "payment" && (
        <div
          role="tabpanel"
          aria-labelledby="funnel-tab-payment"
          className="space-y-5 min-w-0"
        >
          <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  Add Payment Method
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Add manual transfer instructions (Zelle, Wire, Cash App) to
                  appear alongside PayPal or Square in Step 4.
                </p>
              </div>
              <Link
                href="/dashboard/settings"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-700 hover:bg-teal-50 bg-white border border-teal-200/80 no-underline transition-colors"
              >
                <CreditCard size={12} />
                PayPal &amp; Square Settings
                <ExternalLink size={11} />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label className={labelClass}>Method Name</label>
                <input
                  className={inputClass}
                  value={newPayment.name}
                  onChange={(e) =>
                    setNewPayment((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="e.g. Zelle, Bank Transfer"
                />
              </div>
              <div className="md:col-span-6">
                <label className={labelClass}>Instructions / Details</label>
                <input
                  className={inputClass}
                  value={newPayment.details}
                  onChange={(e) =>
                    setNewPayment((p) => ({ ...p, details: e.target.value }))
                  }
                  placeholder="e.g. payments@studio.com or routing details..."
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={addPayment}
                  className="btn btn-primary w-full inline-flex items-center justify-center gap-1.5 py-2.5"
                >
                  <Plus size={16} /> Add
                </button>
              </div>
            </div>
          </div>

          {(settings.paymentMethods || []).length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-400">
              No custom payment methods configured. The booking funnel will show
              default options and any enabled online gateways.
            </div>
          ) : (
            <div className="space-y-3">
              {settings.paymentMethods.map((pm: any) => (
                <div
                  key={pm.id}
                  className="rounded-xl bg-white border border-slate-200/90 px-5 py-4 flex items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
                >
                  <label className="flex items-start gap-3 cursor-pointer min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={pm.enabled}
                      onChange={() => togglePayment(pm.id)}
                      className="w-4 h-4 mt-1 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900">
                        {pm.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 break-words">
                        {pm.details}
                      </div>
                    </div>
                  </label>
                  <button
                    type="button"
                    onClick={() => removePayment(pm.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 bg-transparent border-0 cursor-pointer shrink-0 transition-colors"
                    aria-label={`Remove ${pm.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <h3 className="text-sm font-bold text-slate-900 m-0 mb-3">
              Payment Proof Options
            </h3>
            <label className="flex items-start gap-3 cursor-pointer rounded-lg bg-[#f8f9fb] p-4 border border-slate-200/80">
              <input
                type="checkbox"
                checked={settings.requireReceiptUpload || false}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    requireReceiptUpload: e.target.checked,
                  }))
                }
                className="w-4 h-4 mt-0.5 shrink-0"
              />
              <div>
                <div className="font-semibold text-sm text-slate-900">
                  Require Receipt Upload
                </div>
                <div className="text-xs text-slate-500 mt-1 leading-relaxed">
                  If enabled, clients must upload a screenshot or PDF receipt of
                  their payment before completing booking (applies to manual
                  payment methods only; PayPal and Square bypass automatically).
                </div>
              </div>
            </label>
          </div>
        </div>
      )}

      {/* 8. STEP TEXT TAB */}
      {tab === "steps" && (
        <div role="tabpanel" aria-labelledby="funnel-tab-steps">
          <StepTextEditor
            steps={settings.steps || BOOKING_FUNNEL_DEFAULTS.steps}
            publicLink={publicLink}
            onUpdateStep={updateStep}
            onResetStep={resetStep}
            onResetAllSteps={resetAllSteps}
          />
        </div>
      )}

      {/* 9. CONFIRMATION TAB */}
      {tab === "confirm" && (
        <div
          role="tabpanel"
          aria-labelledby="funnel-tab-confirm"
          className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900 m-0">
                Booking Confirmation Screen
              </h2>
              <p className="text-xs text-slate-500 mt-1 mb-0">
                Displayed right after payment succeeds alongside the client
                portal link and 6-digit security PIN.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({
                  ...s,
                  confirmationTitle: BOOKING_FUNNEL_DEFAULTS.confirmationTitle,
                  confirmationMessage:
                    BOOKING_FUNNEL_DEFAULTS.confirmationMessage,
                }))
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
            >
              <RotateCcw size={12} />
              Reset to Default
            </button>
          </div>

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
                  placeholder={BOOKING_FUNNEL_DEFAULTS.confirmationTitle}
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
                  placeholder={BOOKING_FUNNEL_DEFAULTS.confirmationMessage}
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
                  {settings.confirmationTitle ||
                    BOOKING_FUNNEL_DEFAULTS.confirmationTitle}
                </h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed m-0 break-words">
                  {settings.confirmationMessage ||
                    BOOKING_FUNNEL_DEFAULTS.confirmationMessage}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 10. PROPOSAL EMAIL TAB */}
      {tab === "email" && (
        <div role="tabpanel" aria-labelledby="funnel-tab-email">
          <ProposalEmailEditor
            proposalEmail={emailSettings?.proposal || {}}
            companyName={companyName}
            onUpdateField={updateEmail}
            onResetField={resetEmailField}
            onResetAll={resetAllEmail}
          />
        </div>
      )}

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
