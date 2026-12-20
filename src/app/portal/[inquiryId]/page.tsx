"use client";

import React, { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import {
  Calendar,
  FileText,
  DollarSign,
  CheckCircle2,
  Clock,
  MessageSquare,
  ListTodo,
  DownloadCloud,
  Send,
  ExternalLink,
  X,
  ArrowRight,
  Lock,
  ShieldCheck,
  LogOut,
  Printer,
} from "lucide-react";
import PayPalCheckoutButton from "@/components/PayPalCheckoutButton";
import SquareCheckoutButton from "@/components/SquareCheckoutButton";
import CurrencySwitcher, { useCurrencyConverter } from "@/components/CurrencySwitcher";
import MessagesView from "@/components/portal/MessagesView";
import TimelineShotListView from "@/components/portal/TimelineShotListView";
import type { ShotListItem, TimelineBlock } from "@/lib/portal-planning-utils";
import { printInvoicePdf } from "@/lib/pdf-document";
import PdfPreviewModal, { type PdfPreviewSource } from "@/components/PdfPreviewModal";
import PortalClientFilesSection from "@/components/portal/PortalClientFilesSection";
import {
  calculateInvoiceTotals,
  isInvoicePastGracePeriod,
  type StudioPromoCode,
} from "@/lib/invoice-pricing";

function parseLocalDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (m) {
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatReadableDate(dateStr?: string | null): string {
  if (!dateStr) return "TBD";
  const d = parseLocalDate(dateStr);
  if (!d) return dateStr;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ClientPortal() {
  const params = useParams();
  const inquiryId = params.inquiryId as string;
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isLocked, setIsLocked] = useState(false);
  const [lockPreview, setLockPreview] = useState<any>(null);
  const [activePin, setActivePin] = useState<string>("");
  const [isStudioPreview, setIsStudioPreview] = useState(false);
  const [studioPin, setStudioPin] = useState("");
  const [pinDigits, setPinDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [pinError, setPinError] = useState("");
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [feedbackNotes, setFeedbackNotes] = useState<Record<number, string>>({});
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);
  const [payingInvoice, setPayingInvoice] = useState<any>(null);
  const [pdfPreview, setPdfPreview] = useState<PdfPreviewSource | null>(null);
  const [tipAmount, setTipAmount] = useState<number>(0);
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [validatedPromo, setValidatedPromo] = useState<StudioPromoCode | null>(null);
  const [promoError, setPromoError] = useState("");
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [saveAutoPay, setSaveAutoPay] = useState(true);
  const [startingStripeCheckout, setStartingStripeCheckout] = useState(false);
  const {
    currency,
    setCurrency,
    fx,
    enabled: fxEnabled,
    supportedCurrencies,
    convert: convertPrice,
    format: formatPrice,
    isConverted,
  } = useCurrencyConverter({ inquiryId });

  const showToast = (msg: string, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast(null), 3500);
  };

  // Message State
  const [newMessage, setNewMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!inquiryId) return;
    const savedPin =
      typeof window !== "undefined"
        ? sessionStorage.getItem(`portal_pin_${inquiryId}`) || ""
        : "";
    fetchPortalData(savedPin).then(async (unlocked) => {
      if (unlocked && typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const stripeSessionId = params.get("stripe_session_id");
        if (stripeSessionId) {
          try {
            const vRes = await fetch("/api/stripe/verify-session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sessionId: stripeSessionId, inquiryId }),
            });
            const vData = await vRes.json();
            if (vData.success && vData.paid) {
              showToast("Payment completed! Thank you.");
              fetchPortalData(savedPin);
            }
          } catch {
            // ignore
          }
          const nextUrl = new URL(window.location.href);
          nextUrl.searchParams.delete("stripe_session_id");
          window.history.replaceState({}, "", nextUrl.toString());
        }
      }
    });
  }, [inquiryId]);

  const fetchPortalData = (pinOverride?: string) => {
    const pinToUse = pinOverride !== undefined ? pinOverride : activePin;
    const headers: Record<string, string> = {};
    if (pinToUse) headers["x-portal-pin"] = pinToUse;

    return fetch(`/api/portal?inquiryId=${inquiryId}`, {
      cache: "no-store",
      headers,
    })
      .then((res) => res.json())
      .then((res) => {
        if (!res.success) {
          setError(res.error || "Portal not found.");
          return false;
        }
        if (res.locked) {
          setIsLocked(true);
          setData(null);
          setLockPreview(res.preview || null);
          if (res.invalidPin) {
            setPinError("Incorrect 6-digit PIN. Please check your confirmation email and try again.");
            setPinDigits(["", "", "", "", "", ""]);
            setTimeout(() => pinInputRefs.current[0]?.focus(), 40);
            if (typeof window !== "undefined") {
              sessionStorage.removeItem(`portal_pin_${inquiryId}`);
            }
          }
          return false;
        }
        setIsLocked(false);
        setPinError("");
        setIsStudioPreview(Boolean(res.isStudioPreview));
        if (res.studioPortalPin) {
          setStudioPin(String(res.studioPortalPin));
        }
        const resolvedPin = pinToUse || (res.isStudioPreview ? String(res.studioPortalPin || "") : "");
        setActivePin(resolvedPin);
        setData(res.portal);
        if (pinToUse && typeof window !== "undefined") {
          sessionStorage.setItem(`portal_pin_${inquiryId}`, pinToUse);
        }
        return true;
      })
      .catch(() => {
        setError("Failed to load portal.");
        return false;
      })
      .finally(() => setLoading(false));
  };

  const verifyEnteredPin = async (pinString: string) => {
    if (pinString.length !== 6) {
      setPinError("Please enter all 6 digits of your PIN.");
      return;
    }
    setIsVerifyingPin(true);
    setPinError("");
    await fetchPortalData(pinString);
    setIsVerifyingPin(false);
  };

  const handlePinDigitChange = (index: number, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, "");
    if (!digitsOnly) {
      const next = [...pinDigits];
      next[index] = "";
      setPinDigits(next);
      return;
    }

    // Support pasting full 6-digit PIN into any box
    if (digitsOnly.length > 1) {
      const sliced = digitsOnly.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      sliced.forEach((d, i) => {
        next[i] = d;
      });
      setPinDigits(next);
      const focusIdx = Math.min(sliced.length, 5);
      pinInputRefs.current[focusIdx]?.focus();
      if (sliced.length === 6) {
        verifyEnteredPin(next.join(""));
      }
      return;
    }

    const next = [...pinDigits];
    next[index] = digitsOnly;
    setPinDigits(next);
    setPinError("");

    if (index < 5) {
      pinInputRefs.current[index + 1]?.focus();
    } else if (next.every((d) => d.length === 1)) {
      verifyEnteredPin(next.join(""));
    }
  };

  const handlePinKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !pinDigits[index] && index > 0) {
      pinInputRefs.current[index - 1]?.focus();
    }
  };

  const handleLockPortal = () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(`portal_pin_${inquiryId}`);
    }
    setActivePin("");
    setPinDigits(["", "", "", "", "", ""]);
    setPinError("");
    setData(null);
    setIsLocked(true);
    fetchPortalData("");
  };

  useEffect(() => {
    if (data?.vendor?.companyName) {
      document.title = `Client Portal | ${data.vendor.companyName}`;
    }
  }, [data]);

  useEffect(() => {
    if (activeTab === "messages") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeTab, data?.communications]);

  useEffect(() => {
    setTipAmount(0);
    setPromoCodeInput("");
    setValidatedPromo(null);
    setPromoError("");
    if (!payingInvoice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPayingInvoice(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [payingInvoice]);

  const handleApplyPromoCode = async () => {
    if (!payingInvoice || !promoCodeInput.trim()) return;
    setApplyingPromo(true);
    setPromoError("");
    try {
      const res = await fetch("/api/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-portal-pin": activePin },
        body: JSON.stringify({
          action: "validate_promo",
          inquiryId,
          payload: {
            invoiceId: payingInvoice.Invoice_ID,
            promoCode: promoCodeInput.trim(),
            tipAmount,
          },
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setValidatedPromo(null);
        setPromoError(json.error || "Invalid promo code.");
      } else {
        setValidatedPromo(json.promo);
        showToast(`Promo code ${json.promo.code} applied!`);
      }
    } catch {
      setPromoError("Could not validate promo code.");
    } finally {
      setApplyingPromo(false);
    }
  };

  const handleStartStripeCheckout = async () => {
    if (!payingInvoice) return;
    setStartingStripeCheckout(true);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-portal-pin": activePin,
        },
        body: JSON.stringify({
          kind: "invoice",
          inquiryId,
          invoiceId: payingInvoice.Invoice_ID,
          pin: activePin,
          tipAmount: vendor.billingDefaults?.enableTips ? tipAmount : 0,
          promoCode: validatedPromo?.code || "",
          saveAutoPay: Boolean(vendor.enableAutoPay && saveAutoPay),
          currency,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.url) {
        showToast(json.error || "Unable to open Stripe checkout.", true);
        return;
      }
      window.location.href = json.url;
    } catch {
      showToast("Error starting Stripe checkout.", true);
    } finally {
      setStartingStripeCheckout(false);
    }
  };

  const handleSendPortalMessage = async (messageText: string): Promise<boolean> => {
    if (!messageText.trim() || !data) return false;
    setSendingMessage(true);
    try {
      const res = await fetch("/api/portal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-portal-pin": activePin,
        },
        body: JSON.stringify({
          action: "send_message",
          inquiryId,
          payload: { message: messageText, clientName: data.client.name },
        }),
      });
      if (res.ok) {
        fetchPortalData();
        return true;
      } else {
        showToast("Failed to send message.", true);
        return false;
      }
    } catch {
      showToast("Failed to send message.", true);
      return false;
    } finally {
      setSendingMessage(false);
    }
  };

  const submitFeedback = async (deliverableId: number, status: string) => {
    const notes = feedbackNotes[deliverableId] || "";
    try {
      const res = await fetch("/api/deliverables", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-portal-pin": activePin,
        },
        body: JSON.stringify({
          id: deliverableId,
          clientStatus: status,
          clientNotes: notes,
          inquiryId,
        }),
      });
      if (res.ok) {
        showToast(
          status === "approved"
            ? "Deliverable approved!"
            : "Revision request sent!"
        );
        setFeedbackNotes((prev) => ({ ...prev, [deliverableId]: "" }));
        fetchPortalData();
      } else {
        showToast("Could not submit feedback. Please try again.", true);
      }
    } catch (err) {
      console.error(err);
      showToast("Error submitting feedback.", true);
    }
  };

  const handleSavePlanning = async (
    weddingTimeline: TimelineBlock[],
    shotList: ShotListItem[]
  ): Promise<boolean> => {
    if (!data) return false;
    try {
      const res = await fetch("/api/portal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-portal-pin": activePin,
        },
        body: JSON.stringify({
          action: "save_planning",
          inquiryId,
          payload: {
            weddingTimeline,
            shotList,
            clientName: data.client?.name,
          },
        }),
      });
      if (res.ok) {
        showToast("Timeline & shot list saved!");
        fetchPortalData();
        return true;
      }
      showToast("Failed to save planning details.", true);
      return false;
    } catch {
      showToast("Failed to save planning details.", true);
      return false;
    }
  };

  const handleInvoicePayment = async (paypalDetails?: any) => {
    if (!payingInvoice) return;
    try {
      const res = await fetch("/api/portal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-portal-pin": activePin,
        },
        body: JSON.stringify({
          action: "mark_paid",
          inquiryId,
          payload: {
            invoiceId: payingInvoice.Invoice_ID,
            paypalOrderId: paypalDetails?.id || null,
            paypalStatus: paypalDetails?.status || null,
          },
        }),
      });
      if (res.ok) {
        showToast("Payment successful!");
        setPayingInvoice(null);
        fetchPortalData();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Payment verification failed.", true);
      }
    } catch {
      showToast("Error verifying payment.", true);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] text-sm text-slate-500">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-[3px] border-slate-200 border-t-teal-700 animate-spin" />
          <span>Loading your client portal...</span>
        </div>
      </div>
    );
  }

  if (isLocked) {
    const previewColor = lockPreview?.brandColor || "#0f766e";
    const previewName = lockPreview?.companyName || "Client Portal";

    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-4 sm:p-6">
        <div className="crm-card max-w-[440px] w-full p-6 sm:p-9 text-center">
          <div className="flex justify-center mb-5">
            {lockPreview?.businessLogo ? (
              <img
                src={lockPreview.businessLogo}
                alt={previewName}
                className="h-11 max-w-[180px] object-contain"
              />
            ) : (
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-sm"
                style={{ backgroundColor: previewColor }}
              >
                <Lock size={24} />
              </div>
            )}
          </div>

          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400 mb-1">
            {previewName}
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-2">
            Enter Your Access PIN
          </h1>
          <p className="text-sm text-slate-500 mb-6 leading-relaxed">
            For your privacy, please enter the unique 6-digit PIN from your booking confirmation email to unlock your portal.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyEnteredPin(pinDigits.join(""));
            }}
            className="space-y-5"
          >
            <div className="flex items-center justify-center gap-2 sm:gap-2.5">
              {pinDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    pinInputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus={idx === 0}
                  value={digit}
                  onChange={(e) => handlePinDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handlePinKeyDown(idx, e)}
                  aria-label={`PIN digit ${idx + 1}`}
                  className="w-11 h-13 sm:w-12 sm:h-14 text-center text-xl font-extrabold text-slate-900 rounded-xl border-2 border-slate-200 focus:border-teal-700 focus:outline-none bg-slate-50/70 focus:bg-white transition-colors"
                />
              ))}
            </div>

            {pinError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {pinError}
              </div>
            )}

            <button
              type="submit"
              disabled={isVerifyingPin || pinDigits.join("").length < 6}
              className="w-full py-3 rounded-xl text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: previewColor }}
            >
              <ShieldCheck size={17} />
              {isVerifyingPin ? "Verifying PIN..." : "Unlock Client Portal"}
            </button>
          </form>

          <p className="text-xs text-slate-400 mt-5">
            Lost your PIN? Reach out to {previewName} and they can resend it right away.
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50 p-6">
        <div className="crm-card p-8 max-w-md w-full text-center">
          <div className="text-base font-semibold text-red-600">{error}</div>
          <p className="text-sm text-slate-500 mt-2 mb-0">
            Please verify your portal link or reach out to your studio contact.
          </p>
        </div>
      </div>
    );
  }

  const {
    vendor,
    client,
    event,
    contracts,
    invoices,
    deliverables,
    communications,
    uploadedDocs,
  } = data;
  const firstName = client?.name?.split(" ")[0] || "there";
  const brandColor = vendor.brandColor || "#0f766e";

  const calculateDaysUntil = (dateStr: string) => {
    const d = parseLocalDate(dateStr);
    if (!d) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.ceil((d.getTime() - today.getTime()) / (1000 * 3600 * 24));
  };
  const daysUntil = calculateDaysUntil(event.eventDate);

  const pendingContracts = (contracts || []).filter(
    (c: any) => c.Status !== "Signed" && c.Type !== "Proposal"
  );
  const pendingProposals = (contracts || []).filter(
    (c: any) => c.Status !== "Signed" && c.Type === "Proposal"
  );
  const pendingInvoices = (invoices || []).filter(
    (i: any) => i.Status !== "Paid"
  );
  const milestones = event.deliverableMilestones || [];

  const tabs = [
    { id: "overview", label: "Overview", icon: Calendar },
    { id: "planning", label: "Timeline & Shots", icon: ListTodo },
    { id: "messages", label: "Messages", icon: MessageSquare },
    { id: "documents", label: "Documents", icon: FileText },
    { id: "deliverables", label: "Deliverables", icon: DownloadCloud },
  ];

  const actionItems: { text: string; tab: string; action?: () => void }[] = [];
  pendingProposals.forEach((p: any) => {
    actionItems.push({ text: `Review ${p.Contract_Title || "Proposal"}`, tab: "documents" });
  });
  pendingContracts.forEach((c: any) => {
    actionItems.push({
      text: `Sign ${c.Contract_Title || "Contract"}`,
      tab: "documents",
      action: c.Sign_Token
        ? () => window.open(`/sign/${c.Sign_Token}`, "_blank")
        : undefined,
    });
  });
  pendingInvoices.forEach((inv: any) => {
    actionItems.push({
      text: `Pay Invoice #${inv.Invoice_ID} ($${inv.Total_Amount})`,
      tab: "documents",
      action: () => setPayingInvoice(inv),
    });
  });

  const openDocumentWindow = (title: string, htmlBody: string) => {
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(
        `<html><head><title>${title}</title></head><body style="padding:32px;font-family:sans-serif;max-width:800px;margin:0 auto;line-height:1.6;">${htmlBody}</body></html>`
      );
      win.document.close();
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row bg-[#f8f9fb]">
      {/* Mobile Top Header */}
      <header
        className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 flex items-center justify-between gap-3"
        style={{
          paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))",
          paddingBottom: "0.75rem",
        }}
      >
        <div className="min-w-0 flex items-center gap-2">
          {vendor.businessLogo ? (
            <img
              src={vendor.businessLogo}
              alt={vendor.companyName}
              className="h-7 max-w-[140px] object-contain"
            />
          ) : (
            <span
              className="text-base font-bold truncate"
              style={{ color: brandColor }}
            >
              {vendor.companyName}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-medium text-slate-500 truncate max-w-[120px]">
            {client.name}
          </span>
          <button
            type="button"
            onClick={handleLockPortal}
            title="Lock portal"
            aria-label="Lock portal"
            className="w-8 h-8 rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0 cursor-pointer"
          >
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-[100dvh]">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center">
          {vendor.businessLogo ? (
            <img
              src={vendor.businessLogo}
              alt={vendor.companyName}
              className="max-h-9 max-w-[160px] object-contain"
            />
          ) : (
            <div
              className="text-lg font-bold tracking-tight truncate"
              style={{ color: brandColor }}
            >
              {vendor.companyName}
            </div>
          )}
        </div>

        <div className="p-3.5 flex-1 overflow-y-auto">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 mb-2">
            Client Portal
          </div>
          <nav className="flex flex-col gap-1" aria-label="Client portal navigation">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium border-0 cursor-pointer transition-colors text-left"
                  style={{
                    backgroundColor: isActive ? `${brandColor}14` : "transparent",
                    color: isActive ? brandColor : "#475569",
                    fontWeight: isActive ? 600 : 500,
                  }}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Client
          </div>
          <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
            {client.name}
          </div>
          {client.email && (
            <div className="text-xs text-slate-500 truncate">{client.email}</div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main
        className="flex-1 min-w-0 p-4 sm:p-6 lg:p-10"
        style={{
          paddingBottom:
            "calc(5.5rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        {isStudioPreview && (
          <div className="max-w-4xl mx-auto mb-5 rounded-xl bg-teal-50 border border-teal-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-teal-900">
              <ShieldCheck size={15} className="text-teal-700 shrink-0" />
              <span>
                <strong>Studio Preview Mode</strong> — You are viewing this portal as the studio owner.
                {studioPin && (
                  <> Client Access PIN: <span className="font-mono font-extrabold tracking-widest bg-white px-2 py-0.5 rounded border border-teal-200 ml-1">{studioPin}</span></>
                )}
              </span>
            </div>
            {studioPin && (
              <button
                type="button"
                onClick={() => {
                  const url = typeof window !== "undefined" ? window.location.href : "";
                  navigator.clipboard?.writeText(`Client Portal: ${url}\nAccess PIN: ${studioPin}`);
                  showToast("Copied portal link & PIN!");
                }}
                className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold border-0 cursor-pointer shrink-0"
              >
                Copy Link &amp; PIN
              </button>
            )}
          </div>
        )}
        <div className="max-w-4xl mx-auto">
          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="animate-fade-in space-y-6">
              {/* Hero Card */}
              <div
                className="rounded-2xl p-6 sm:p-8 text-white shadow-sm"
                style={{ backgroundColor: brandColor }}
              >
                <h1 className="text-2xl sm:text-3xl font-bold text-white m-0">
                  Welcome back, {firstName}
                </h1>
                <p className="text-sm sm:text-[15px] text-white/85 mt-1.5 mb-0">
                  Your project hub with {vendor.companyName}.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6 pt-5 border-t border-white/15">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">
                      Event Date
                    </div>
                    <div className="text-base sm:text-lg font-bold mt-0.5 tabular-nums">
                      {formatReadableDate(event.eventDate)}
                    </div>
                  </div>
                  {daysUntil !== null && daysUntil >= 0 && (
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">
                        Countdown
                      </div>
                      <div className="text-base sm:text-lg font-bold mt-0.5 tabular-nums">
                        {daysUntil} {daysUntil === 1 ? "Day" : "Days"} Left
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-white/75 font-semibold">
                      Status
                    </div>
                    <div className="text-base sm:text-lg font-bold mt-0.5">
                      {event.stage || "Active"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Items & Timeline */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 m-0">
                    <ListTodo size={17} style={{ color: brandColor }} />
                    Action Items
                  </h2>

                  {actionItems.length === 0 ? (
                    <div className="crm-card p-6 text-center">
                      <CheckCircle2
                        size={24}
                        className="text-emerald-600 mx-auto mb-2"
                      />
                      <div className="text-sm font-medium text-slate-700">
                        You&apos;re all caught up
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 mb-0">
                        No pending tasks right now.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {actionItems.map((item, idx) => (
                        <div
                          key={idx}
                          className="crm-card p-4 flex items-center justify-between gap-3"
                          style={{ borderLeft: `3px solid ${brandColor}` }}
                        >
                          <div className="text-sm font-semibold text-slate-900 min-w-0 truncate">
                            {item.text}
                          </div>
                          <button
                            type="button"
                            onClick={
                              item.action || (() => setActiveTab(item.tab))
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold bg-transparent border-0 cursor-pointer shrink-0"
                            style={{ color: brandColor }}
                          >
                            View <ArrowRight size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 m-0">
                    <Clock size={17} style={{ color: brandColor }} />
                    Project Timeline
                  </h2>
                  <div className="crm-card p-5">
                    {milestones.length === 0 ? (
                      <div className="text-sm text-slate-500">
                        No timeline milestones added yet.
                      </div>
                    ) : (
                      <div className="relative pl-5 space-y-5">
                        <div className="absolute top-1 bottom-1 left-[7px] w-0.5 bg-slate-200" />
                        {milestones.map((m: any, i: number) => {
                          const isCompleted = m.status === "completed";
                          const days =
                            !isCompleted && m.dueDate
                              ? calculateDaysUntil(m.dueDate)
                              : null;
                          return (
                            <div key={i} className="relative flex items-start gap-3">
                              <div
                                className="absolute -left-5 top-0.5 w-4 h-4 rounded-full flex items-center justify-center border-2"
                                style={{
                                  backgroundColor: isCompleted
                                    ? brandColor
                                    : "#fff",
                                  borderColor: isCompleted
                                    ? brandColor
                                    : "#cbd5e1",
                                }}
                              >
                                {isCompleted && (
                                  <CheckCircle2 size={10} color="#fff" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`text-sm font-semibold ${
                                      isCompleted
                                        ? "text-slate-900"
                                        : "text-slate-600"
                                    }`}
                                  >
                                    {m.name}
                                  </span>
                                  {days !== null && (
                                    <span className="badge text-[10px]">
                                      {days < 0
                                        ? "Overdue"
                                        : days === 0
                                          ? "Due Today"
                                          : `${days}d left`}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-400 mt-0.5">
                                  {isCompleted
                                    ? "Completed"
                                    : m.dueDate
                                      ? formatReadableDate(m.dueDate)
                                      : "Pending"}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              </div>

              {/* Deliverables Summary */}
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 m-0">
                  <DownloadCloud size={17} style={{ color: brandColor }} />
                  Deliverables
                </h2>
                <div className="crm-card p-5">
                  {deliverables?.length === 0 ? (
                    <div className="text-sm text-slate-500">
                      No deliverables available yet.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2.5">
                      {deliverables.map((d: any) => (
                        <a
                          key={d.Deliverable_ID}
                          href={d.Link_URL || "#"}
                          target={d.Link_URL ? "_blank" : "_self"}
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: `${brandColor}14`,
                            color: brandColor,
                          }}
                        >
                          <DownloadCloud size={15} />
                          <span>{d.Title}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* MESSAGES TAB */}
          {activeTab === "messages" && (
            <MessagesView
              studioName={vendor.companyName}
              clientName={client.name}
              clientEmail={client.email}
              clientPhone={client.phone}
              serviceType={event.serviceType}
              eventDate={event.eventDate}
              questionnaireData={event.questionnaireData}
              initialMessages={communications || []}
              onSendMessage={handleSendPortalMessage}
              isSending={sendingMessage}
            />
          )}

          {/* DOCUMENTS TAB */}
          {activeTab === "documents" && (
            <div className="animate-fade-in space-y-6">
              <div>
                <h1 className="page-title">Documents</h1>
                <p className="page-subtitle">
                  Review your proposals, contracts, and invoices.
                </p>
              </div>

              {/* Proposals */}
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 m-0">
                  <FileText size={16} style={{ color: brandColor }} /> Proposals
                </h2>
                {contracts.filter((c: any) => c.Type === "Proposal").length ===
                0 ? (
                  <div className="crm-card p-5 text-sm text-slate-500">
                    No proposals available.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {contracts
                      .filter((c: any) => c.Type === "Proposal")
                      .map((c: any) => (
                        <div
                          key={c.Contract_ID}
                          className="crm-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {c.Contract_Title}
                            </div>
                            <div className="text-xs text-slate-500 mt-1">
                              Status:{" "}
                              <span
                                className={
                                  c.Status === "Signed"
                                    ? "text-emerald-700 font-semibold"
                                    : "text-amber-600 font-semibold"
                                }
                              >
                                {c.Status}
                              </span>
                            </div>
                          </div>
                          {c.Status !== "Signed" ? (
                            <a
                              href={`/booking?userId=${vendor.id}&contractId=${c.Contract_ID}`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn text-white w-full sm:w-auto"
                              style={{ backgroundColor: brandColor }}
                            >
                              Review Proposal
                            </a>
                          ) : (
                            <div className="flex items-center gap-2.5">
                              <span className="badge badge-green">Signed</span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (c.Contract_Text) {
                                    setPdfPreview({
                                      kind: "contract",
                                      options: {
                                        title: c.Contract_Title || "Proposal",
                                        companyName: vendor.companyName,
                                        businessLogo: vendor.businessLogo,
                                        clientName: client.name,
                                        clientEmail: client.email,
                                        serviceType: event.serviceType,
                                        status: c.Status,
                                        sentDate: c.Sent_Date,
                                        signedDate: c.Signed_Date,
                                        contractHtml: c.Contract_Text,
                                        providerSignature: c.Provider_Signature,
                                        clientSignature: c.Client_Signature,
                                        accentColor: brandColor,
                                        documentType: "Proposal",
                                      },
                                    });
                                  } else if (c.Sign_Token) {
                                    window.open(`/sign/${c.Sign_Token}`, "_blank");
                                  }
                                }}
                                className="btn btn-outline min-h-[34px] text-xs inline-flex items-center gap-1"
                              >
                                <Printer size={13} /> View PDF
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </section>

              {/* Contracts */}
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 m-0">
                  <FileText size={16} style={{ color: brandColor }} /> Contracts
                </h2>
                {contracts.filter((c: any) => c.Type !== "Proposal").length ===
                0 ? (
                  <div className="crm-card p-5 text-sm text-slate-500">
                    No contracts available.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {contracts
                      .filter((c: any) => c.Type !== "Proposal")
                      .map((c: any) => (
                        <div
                          key={c.Contract_ID}
                          className="crm-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {c.Contract_Title}
                            </div>
                            <div className="text-xs text-slate-500 mt-1">
                              Status:{" "}
                              <span
                                className={
                                  c.Status === "Signed"
                                    ? "text-emerald-700 font-semibold"
                                    : "text-amber-600 font-semibold"
                                }
                              >
                                {c.Status}
                              </span>
                            </div>
                          </div>
                          {c.Status !== "Signed" ? (
                            c.Sign_Token ? (
                              <a
                                href={`/sign/${c.Sign_Token}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn text-white w-full sm:w-auto"
                                style={{ backgroundColor: brandColor }}
                              >
                                Review & Sign
                              </a>
                            ) : (
                              <span className="text-xs text-amber-600 font-semibold">
                                Signing link pending
                              </span>
                            )
                          ) : (
                            <div className="flex items-center gap-2.5">
                              <span className="badge badge-green">Signed</span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (c.Contract_Text) {
                                    setPdfPreview({
                                      kind: "contract",
                                      options: {
                                        title: c.Contract_Title || "Contract",
                                        companyName: vendor.companyName,
                                        businessLogo: vendor.businessLogo,
                                        clientName: client.name,
                                        clientEmail: client.email,
                                        serviceType: event.serviceType,
                                        status: c.Status,
                                        sentDate: c.Sent_Date,
                                        signedDate: c.Signed_Date,
                                        contractHtml: c.Contract_Text,
                                        providerSignature: c.Provider_Signature,
                                        clientSignature: c.Client_Signature,
                                        accentColor: brandColor,
                                        documentType: c.Type || "Contract",
                                      },
                                    });
                                  } else if (c.Sign_Token) {
                                    window.open(`/sign/${c.Sign_Token}`, "_blank");
                                  }
                                }}
                                className="btn btn-outline min-h-[34px] text-xs inline-flex items-center gap-1"
                              >
                                <Printer size={13} /> View PDF
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </section>

              {/* Uploaded Contracts */}
              {uploadedDocs?.filter((d: any) => d.Type === "Contract").length >
                0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 m-0">
                    <FileText size={16} style={{ color: brandColor }} /> Uploaded
                    Contracts
                  </h2>
                  <div className="space-y-2.5">
                    {uploadedDocs
                      .filter((d: any) => d.Type === "Contract")
                      .map((doc: any) => (
                        <div
                          key={doc.Document_ID}
                          className="crm-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {doc.Title}
                            </div>
                            <div className="text-xs text-slate-500 mt-1">
                              Uploaded {formatReadableDate(doc.Upload_Date)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPdfPreview({
                                kind: "uploaded",
                                title: doc.Title || "Uploaded Document",
                                fileData: doc.File_Data,
                              })
                            }
                            className="btn text-white w-full sm:w-auto"
                            style={{ backgroundColor: brandColor }}
                          >
                            View
                          </button>
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {/* Invoices */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 m-0">
                    <DollarSign size={16} style={{ color: brandColor }} /> Payment Schedule &amp; Invoices
                  </h2>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {event.autoPay?.enabled && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                        <ShieldCheck size={12} /> Auto-Pay Active ({event.autoPay.brand} •••• {event.autoPay.last4})
                      </span>
                    )}
                    <CurrencySwitcher
                      currency={currency}
                      onChange={setCurrency}
                      supportedCurrencies={supportedCurrencies}
                      fx={fx}
                      enabled={fxEnabled}
                      compact
                    />
                  </div>
                </div>
                {invoices.length > 0 && (() => {
                  const totalScheduled = invoices.reduce((s: number, i: any) => s + Number(i.Total_Amount || 0), 0);
                  const totalPaid = invoices
                    .filter((i: any) => i.Status === "Paid")
                    .reduce((s: number, i: any) => s + Number(i.Total_Amount || 0), 0);
                  const remaining = Math.max(0, totalScheduled - totalPaid);
                  const pctPaid = totalScheduled > 0 ? Math.min(100, Math.round((totalPaid / totalScheduled) * 100)) : 0;
                  return (
                    <div className="crm-card p-4 sm:p-5 bg-[#FAF9F6] border-[#E6E3DC] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800">
                          Paid {formatPrice(totalPaid, { decimals: 2 })} of {formatPrice(totalScheduled, { decimals: 2 })}
                        </span>
                        <span className="font-semibold text-slate-600">
                          {remaining > 0
                            ? `${formatPrice(remaining, { decimals: 2 })} remaining`
                            : "Paid in full"}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pctPaid}%`, backgroundColor: brandColor }}
                        />
                      </div>
                    </div>
                  );
                })()}
                {invoices.length === 0 ? (
                  <div className="crm-card p-5 text-sm text-slate-500">
                    No invoices available.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {invoices.map((inv: any) => (
                      <div
                        key={inv.Invoice_ID}
                        className="crm-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {inv.Invoice_Items?.[0]?.Description || `Invoice #${inv.Invoice_ID}`}
                          </div>
                          <div className="text-xs text-slate-500 mt-1 tabular-nums">
                            Invoice #{inv.Invoice_ID} • Due {formatReadableDate(inv.Due_Date)} • {formatPrice(Number(inv.Total_Amount || 0), { decimals: 2 })}
                          </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-3">
                          <span
                            className={`badge ${
                              inv.Status === "Paid"
                                ? "badge-green"
                                : inv.Status === "Overdue"
                                  ? "bg-red-100 text-red-700"
                                  : "badge-orange"
                            }`}
                          >
                            {inv.Status}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPayingInvoice(inv)}
                            className="btn text-white min-h-[36px] text-xs"
                            style={{ backgroundColor: brandColor }}
                          >
                            {inv.Status === "Paid"
                              ? "View Receipt"
                              : "View & Pay"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Uploaded Invoices */}
              {uploadedDocs?.filter((d: any) => d.Type === "Invoice").length >
                0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2 m-0">
                    <DollarSign size={16} style={{ color: brandColor }} />{" "}
                    Uploaded Invoices
                  </h2>
                  <div className="space-y-2.5">
                    {uploadedDocs
                      .filter((d: any) => d.Type === "Invoice")
                      .map((doc: any) => (
                        <div
                          key={doc.Document_ID}
                          className="crm-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {doc.Title}
                            </div>
                            <div className="text-xs text-slate-500 mt-1">
                              Uploaded {formatReadableDate(doc.Upload_Date)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPdfPreview({
                                kind: "uploaded",
                                title: doc.Title || "Uploaded Document",
                                fileData: doc.File_Data,
                              })
                            }
                            className="btn text-white w-full sm:w-auto"
                            style={{ backgroundColor: brandColor }}
                          >
                            View
                          </button>
                        </div>
                      ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TIMELINE & SHOT LIST TAB */}
          {activeTab === "planning" && (
            <TimelineShotListView
              initialTimeline={event.weddingTimeline || []}
              initialShotList={event.shotList || []}
              eventTitle={`${client.name || "Client"} — ${event.serviceType || "Event"}`}
              eventDate={event.eventDate}
              brandColor={brandColor}
              onSave={handleSavePlanning}
            />
          )}

          {/* DELIVERABLES TAB */}
          {activeTab === "deliverables" && (
            <div className="animate-fade-in space-y-5">
              <div>
                <h1 className="page-title">Deliverables</h1>
                <p className="page-subtitle">
                  Access your galleries, timelines, and final files.
                </p>
              </div>

              {deliverables?.length === 0 ? (
                <div className="crm-card p-10 text-center">
                  <DownloadCloud
                    size={36}
                    className="text-slate-300 mx-auto mb-3"
                  />
                  <div className="text-sm font-semibold text-slate-800">
                    No deliverables yet
                  </div>
                  <p className="text-xs text-slate-500 mt-1 mb-0">
                    Your files and galleries will appear here once ready.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {deliverables?.map((d: any) => (
                    <div key={d.Deliverable_ID} className="crm-card p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${brandColor}16` }}
                          >
                            <DownloadCloud
                              size={20}
                              style={{ color: brandColor }}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-base font-semibold text-slate-900">
                                {d.Title}
                              </span>
                              {d.Client_Status === "approved" && (
                                <span className="badge badge-green">
                                  Approved
                                </span>
                              )}
                              {d.Client_Status === "revision" && (
                                <span className="badge badge-orange">
                                  Revision Requested
                                </span>
                              )}
                            </div>
                            {d.Description && (
                              <p className="text-sm text-slate-600 mt-1 mb-0">
                                {d.Description}
                              </p>
                            )}
                          </div>
                        </div>

                        {d.Link_URL ? (
                          <a
                            href={d.Link_URL}
                            target="_blank"
                            rel="noreferrer"
                            className="btn text-white w-full sm:w-auto shrink-0"
                            style={{ backgroundColor: brandColor }}
                          >
                            Access Link <ExternalLink size={15} />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400 font-medium">
                            Pending link
                          </span>
                        )}
                      </div>

                      <div className="pt-4 border-t border-dashed border-slate-200 space-y-3">
                        {d.Client_Status !== "pending" && d.Client_Notes && (
                          <div className="bg-slate-50 p-3 rounded-lg border-l-2 border-slate-300 text-xs text-slate-600 whitespace-pre-wrap">
                            <div className="font-semibold text-slate-800 mb-1">
                              {d.Client_Status === "approved"
                                ? "Approval notes:"
                                : "Revision notes:"}
                            </div>
                            {d.Client_Notes}
                          </div>
                        )}

                        {d.Client_Status !== "approved" ? (
                          <>
                            <textarea
                              placeholder="Add your notes or revision requests..."
                              value={feedbackNotes[d.Deliverable_ID] || ""}
                              onChange={(e) =>
                                setFeedbackNotes({
                                  ...feedbackNotes,
                                  [d.Deliverable_ID]: e.target.value,
                                })
                              }
                              rows={2}
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  submitFeedback(d.Deliverable_ID, "approved")
                                }
                                className="btn bg-emerald-600 hover:bg-emerald-700 text-white min-h-[36px] text-xs"
                              >
                                <CheckCircle2 size={14} /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  submitFeedback(d.Deliverable_ID, "revision")
                                }
                                className="btn btn-outline border-amber-300 text-amber-700 hover:bg-amber-50 min-h-[36px] text-xs"
                              >
                                Request Revision
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
                            <CheckCircle2 size={14} /> You have approved this
                            deliverable.
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <PortalClientFilesSection
                inquiryId={inquiryId}
                pin={activePin}
                clientName={client?.name || "Client"}
                initialFiles={data.clientFiles || []}
                onFilesUpdated={(nextFiles) =>
                  setData((prev: any) => (prev ? { ...prev, clientFiles: nextFiles } : prev))
                }
              />
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 bg-white/95 backdrop-blur border-t border-slate-200"
        style={{
          paddingTop: "0.375rem",
          paddingBottom: "max(0.375rem, env(safe-area-inset-bottom, 0px))",
        }}
        aria-label="Portal mobile navigation"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] bg-transparent border-0 cursor-pointer"
              style={{
                color: isActive ? brandColor : "#64748b",
                fontWeight: isActive ? 600 : 500,
              }}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 px-5 py-2.5 rounded-full text-sm font-semibold text-white shadow-lg z-[1100] ${
            toast.err ? "bg-red-600" : "bg-emerald-600"
          }`}
          style={{
            bottom: "calc(5rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          {toast.msg}
        </div>
      )}

      {/* Invoice Modal */}
      {payingInvoice && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Invoice #${payingInvoice.Invoice_ID}`}
          onClick={() => setPayingInvoice(null)}
        >
          <div
            className="modal-box modal-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 className="modal-title">
                  Invoice #{payingInvoice.Invoice_ID}
                </h2>
                <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>Issued {formatReadableDate(payingInvoice.Issue_Date)}</span>
                  <span
                    className={
                      payingInvoice.Status === "Paid"
                        ? "text-emerald-700 font-semibold"
                        : "text-amber-600 font-semibold"
                    }
                  >
                    {payingInvoice.Status}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printInvoicePdf({
                      invoiceNumber: payingInvoice.Invoice_ID,
                      companyName: vendor.companyName,
                      businessLogo: vendor.businessLogo,
                      clientName: client.name,
                      clientEmail: client.email,
                      serviceType: event.serviceType,
                      issueDate: payingInvoice.Issue_Date,
                      dueDate: payingInvoice.Due_Date,
                      status: payingInvoice.Status,
                      lineItems: (payingInvoice.Invoice_Items || []).map((it: any) => ({
                        description: it.Description,
                        quantity: Number(it.Quantity || 1),
                        price: Number(it.Price || 0),
                      })),
                      totalAmount: Number(payingInvoice.Total_Amount || 0),
                      accentColor: brandColor,
                    })
                  }
                  className="btn btn-outline !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                >
                  <Printer size={14} /> {payingInvoice.Status === "Paid" ? "Receipt PDF" : "Download PDF"}
                </button>
                <button
                  type="button"
                  onClick={() => setPayingInvoice(null)}
                  aria-label="Close invoice"
                  className="modal-close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="modal-body space-y-5">
              <div
                className="table-wrapper border border-slate-200"
                tabIndex={0}
                role="region"
                aria-label="Invoice line items"
              >
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 text-center">Qty</th>
                      <th className="py-2.5 px-3 text-right">Price</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payingInvoice.Invoice_Items?.length > 0 ? (
                      payingInvoice.Invoice_Items.map((item: any) => (
                        <tr key={item.Item_ID}>
                          <td className="py-2.5 px-3 text-slate-900">
                            {item.Description}
                          </td>
                          <td className="py-2.5 px-3 text-center text-slate-600 tabular-nums">
                            {item.Quantity}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 tabular-nums">
                            ${item.Price}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-900 tabular-nums">
                            ${(item.Price * item.Quantity).toFixed(2)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-4 px-3 text-center text-slate-400"
                        >
                          No line items listed.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {(() => {
                const bd = vendor.billingDefaults || {};
                const applyLate =
                  payingInvoice.Status !== "Paid" &&
                  bd.lateFeeEnabled &&
                  Number(bd.lateFeeAmount) > 0 &&
                  isInvoicePastGracePeriod(
                    payingInvoice.Due_Date,
                    Number(bd.lateFeeGraceDays) || 0,
                    payingInvoice.Status
                  );

                const pricing = calculateInvoiceTotals({
                  subtotal: Number(payingInvoice.Total_Amount || 0),
                  taxRatePct: Number(bd.defaultTaxRatePct) || 0,
                  tipAmount: bd.enableTips && payingInvoice.Status !== "Paid" ? tipAmount : 0,
                  promoCode: validatedPromo?.code,
                  availablePromoCodes: validatedPromo ? [validatedPromo] : [],
                  lateFeeAmount: applyLate ? Number(bd.lateFeeAmount) || 0 : 0,
                });

                return (
                  <>
                    {/* Optional Promo Code & Tip Controls for Unpaid Invoices */}
                    {payingInvoice.Status !== "Paid" && (bd.hasPromoCodes || bd.enableTips) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl border border-[#E6E3DC] bg-[#FAF9F6]">
                        {bd.hasPromoCodes && (
                          <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                              Promo Code
                            </label>
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={promoCodeInput}
                                onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                                placeholder="Enter code"
                                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs uppercase"
                              />
                              <button
                                type="button"
                                onClick={handleApplyPromoCode}
                                disabled={applyingPromo || !promoCodeInput.trim()}
                                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {applyingPromo ? "..." : "Apply"}
                              </button>
                            </div>
                            {promoError && <p className="text-[11px] text-red-600 mt-1 mb-0">{promoError}</p>}
                            {validatedPromo && (
                              <p className="text-[11px] text-emerald-700 font-semibold mt-1 mb-0">
                                {validatedPromo.code} applied (-${pricing.discountAmount.toFixed(2)})
                              </p>
                            )}
                          </div>
                        )}

                        {bd.enableTips && (
                          <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                              Add Studio Gratuity / Tip
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              {[0, 10, 15, 20].map((pct) => {
                                const amt = Math.round(((Number(payingInvoice.Total_Amount || 0) * pct) / 100) * 100) / 100;
                                const active = Math.abs(tipAmount - amt) < 0.01;
                                return (
                                  <button
                                    key={pct}
                                    type="button"
                                    onClick={() => setTipAmount(amt)}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                      active
                                        ? "bg-slate-900 text-white border-slate-900"
                                        : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                                    }`}
                                  >
                                    {pct === 0 ? "None" : `${pct}%`}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <div className="w-full sm:w-72 space-y-1.5 text-sm">
                        <div className="flex justify-between text-slate-500">
                          <span>Subtotal</span>
                          <span className="tabular-nums">{formatPrice(pricing.subtotal, { decimals: 2 })}</span>
                        </div>
                        {pricing.discountAmount > 0 && (
                          <div className="flex justify-between text-emerald-700">
                            <span>Promo ({pricing.appliedPromoCode})</span>
                            <span className="tabular-nums">-{formatPrice(pricing.discountAmount, { decimals: 2 })}</span>
                          </div>
                        )}
                        {pricing.taxAmount > 0 && (
                          <div className="flex justify-between text-slate-500">
                            <span>Sales Tax ({pricing.taxRatePct}%)</span>
                            <span className="tabular-nums">{formatPrice(pricing.taxAmount, { decimals: 2 })}</span>
                          </div>
                        )}
                        {pricing.lateFeeAmount > 0 && (
                          <div className="flex justify-between text-red-600 font-medium">
                            <span>Late Fee</span>
                            <span className="tabular-nums">{formatPrice(pricing.lateFeeAmount, { decimals: 2 })}</span>
                          </div>
                        )}
                        {pricing.tipAmount > 0 && (
                          <div className="flex justify-between text-slate-500">
                            <span>Gratuity / Tip</span>
                            <span className="tabular-nums">{formatPrice(pricing.tipAmount, { decimals: 2 })}</span>
                          </div>
                        )}
                        <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-bold text-slate-900">
                          <span>Total</span>
                          <div className="text-right">
                            <span className="tabular-nums">{formatPrice(pricing.grandTotal, { decimals: 2 })}</span>
                            {isConverted && (
                              <div className="text-[11px] font-normal text-slate-400 tabular-nums">
                                ${pricing.grandTotal.toFixed(2)} USD base
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {payingInvoice.Status !== "Paid" && (
                      <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 text-center space-y-4">
                        <div className="flex flex-col items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 m-0">
                            Complete your payment securely
                          </h3>
                          <CurrencySwitcher
                            currency={currency}
                            onChange={setCurrency}
                            supportedCurrencies={supportedCurrencies}
                            fx={fx}
                            enabled={fxEnabled}
                            compact
                          />
                        </div>

                        {vendor.enableStripe && (
                          <div className="max-w-sm mx-auto space-y-2.5">
                            {vendor.enableAutoPay && (
                              <label className="flex items-center justify-center gap-2 text-xs text-slate-600 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={saveAutoPay}
                                  onChange={(e) => setSaveAutoPay(e.target.checked)}
                                />
                                Save card for Auto-Pay on remaining installments
                              </label>
                            )}
                            <button
                              type="button"
                              onClick={handleStartStripeCheckout}
                              disabled={startingStripeCheckout}
                              className="w-full py-3 px-5 rounded-full bg-[#1C1D22] hover:bg-slate-800 text-white text-sm font-bold border-0 cursor-pointer disabled:opacity-60 transition-colors"
                            >
                              {startingStripeCheckout
                                ? "Opening Secure Checkout..."
                                : `Pay ${formatPrice(pricing.grandTotal, { decimals: 2 })} with Card / Apple Pay`}
                            </button>
                          </div>
                        )}

                        {vendor.enableSquare &&
                        vendor.squareAppId &&
                        vendor.squareLocationId ? (
                          <div className="max-w-sm mx-auto">
                            <SquareCheckoutButton
                              appId={vendor.squareAppId}
                              locationId={vendor.squareLocationId}
                              currency={currency}
                              onSuccess={async (paymentToken) => {
                                const res = await fetch("/api/portal", {
                                  method: "POST",
                                  headers: {
                                    "Content-Type": "application/json",
                                    "x-portal-pin": activePin,
                                  },
                                  body: JSON.stringify({
                                    action: "pay_invoice_square",
                                    inquiryId,
                                    payload: {
                                      invoiceId: payingInvoice.Invoice_ID,
                                      squareToken: paymentToken,
                                      currency,
                                    },
                                  }),
                                });
                                const apiData = await res.json();
                                if (!apiData.success) {
                                  showToast("Payment failed: " + apiData.error, true);
                                  throw new Error(apiData.error);
                                }
                                showToast("Payment successful!");
                                setPayingInvoice(null);
                                fetchPortalData();
                              }}
                              onError={(err) =>
                                showToast("Square payment failed: " + err.message, true)
                              }
                              amount={convertPrice(Number(payingInvoice.Total_Amount))}
                            />
                          </div>
                        ) : vendor.enablePaypal && vendor.paypalClientId ? (
                          <PayPalCheckoutButton
                            clientId={vendor.paypalClientId}
                            amount={convertPrice(Number(payingInvoice.Total_Amount))}
                            currency={currency}
                            description={`Invoice #${payingInvoice.Invoice_ID}`}
                            onSuccess={handleInvoicePayment}
                            onError={() =>
                              showToast(
                                "PayPal payment failed. Please try again.",
                                true
                              )
                            }
                          />
                        ) : !vendor.enableStripe ? (
                          <p className="text-sm text-slate-500 m-0">
                            Please contact <strong>{vendor.companyName}</strong> to
                            arrange payment for this invoice.
                          </p>
                        ) : null}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      <PdfPreviewModal source={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
