"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  Star,
  Clock,
  Camera,
  Heart,
  AlertTriangle,
  ArrowRight,
  X,
} from "lucide-react";
import CurrencySwitcher, { useCurrencyConverter } from "@/components/CurrencySwitcher";

export default function ProposalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [proposal, setProposal] = useState<any>(null);
  const [config, setConfig] = useState<any>({});
  const [funnelSettings, setFunnelSettings] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [showDeclineModal, setShowDeclineModal] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [declining, setDeclining] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [done, setDone] = useState<"accepted" | "declined" | null>(null);
  const { currency, setCurrency, fx, enabled: fxEnabled, supportedCurrencies, format: formatPrice, isConverted } =
    useCurrencyConverter({ userId: proposal?.user_id });

  useEffect(() => {
    fetch(`/api/proposals/${id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setProposal(data.proposal);
          setConfig(data.config || {});
          setFunnelSettings(data.funnelSettings || {});
        } else {
          setNotFound(true);
        }
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (config?.Company_Name) {
      document.title = `Proposal | ${config.Company_Name}`;
    }
  }, [config]);

  useEffect(() => {
    if (!showDeclineModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowDeclineModal(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showDeclineModal]);

  const bookingUrl = `/booking?proposalId=${id}&skipWelcome=true${
    proposal?.user_id ? `&userId=${proposal.user_id}` : ""
  }`;

  const handleAccept = async () => {
    setAccepting(true);
    setActionError("");
    try {
      const res = await fetch(`/api/proposals/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Accepted" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.error || "Failed to accept proposal.");
      }
      setDone("accepted");
      setTimeout(() => router.push(bookingUrl), 1400);
    } catch (err: any) {
      setActionError(err.message || "Something went wrong. Please try again.");
    } finally {
      setAccepting(false);
    }
  };

  const handleDecline = async () => {
    setDeclining(true);
    setActionError("");
    try {
      const res = await fetch(`/api/proposals/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Declined", declineReason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.error || "Failed to submit response.");
      }
      setShowDeclineModal(false);
      setDone("declined");
    } catch (err: any) {
      setActionError(err.message || "Something went wrong. Please try again.");
    } finally {
      setDeclining(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-950 p-6">
        <div className="text-center">
          <div className="w-10 h-10 rounded-full border-2 border-white/15 border-t-white animate-spin mx-auto mb-3" />
          <p className="text-sm text-white/60 m-0">Loading your proposal...</p>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-950 p-6">
        <div className="text-center text-white max-w-sm">
          <AlertTriangle size={42} className="text-amber-400 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white mb-1.5">
            Proposal Not Found
          </h1>
          <p className="text-sm text-white/60 m-0">
            This link may have expired or been removed.
          </p>
        </div>
      </div>
    );
  }

  const pkg = (() => {
    if (Array.isArray(proposal.Packages)) return proposal.Packages[0];
    if (proposal.Packages) return proposal.Packages;
    if (proposal.Custom_Package)
      return {
        ...proposal.Custom_Package,
        Name: proposal.Custom_Package.name,
        Price: proposal.Custom_Package.price,
        Duration: proposal.Custom_Package.duration,
        Items: proposal.Custom_Package.items,
      };
    return null;
  })();

  const clientName = proposal.Contacts?.Name?.split(" ")[0] || "there";
  const companyName = config.Company_Name || "Your Studio";
  const coverImage =
    proposal.Cover_Image ||
    funnelSettings.Cover_Image ||
    funnelSettings.Style_Photo_Url ||
    "";
  const addons: any[] = proposal.Addons || [];
  const totalPrice = pkg
    ? Number(pkg.Price || 0) +
      addons.reduce((s: number, a: any) => s + Number(a.price || 0), 0)
    : 0;

  const isAlreadyResolved =
    proposal.Status === "Accepted" || proposal.Status === "Declined";

  if (done === "accepted") {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-gradient-to-br from-slate-950 to-teal-950 p-6">
        <div className="text-center text-white max-w-md">
          <div className="w-16 h-16 rounded-full bg-teal-600 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-teal-600/30">
            <CheckCircle2 size={32} color="white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">
            Proposal Accepted!
          </h1>
          <p className="text-sm sm:text-base text-white/75 m-0">
            Redirecting you to complete your booking...
          </p>
        </div>
      </div>
    );
  }

  if (done === "declined") {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-slate-950 p-6">
        <div className="text-center text-white max-w-md">
          <Heart size={42} className="text-rose-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">
            Thank you for letting us know
          </h1>
          <p className="text-sm text-white/65 m-0 leading-relaxed">
            We appreciate you taking the time to review the proposal. If you
            change your mind or have questions, feel free to reply to our email.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#f8f9fb]">
      {/* Hero */}
      <div className="relative h-[56dvh] min-h-[380px] sm:h-[64dvh] sm:min-h-[460px] overflow-hidden">
        {coverImage ? (
          <img
            src={coverImage}
            alt="Proposal cover"
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/50 to-black/75" />

        {/* Branding */}
        <div
          className="absolute top-0 inset-x-0 px-5 sm:px-8 flex items-center z-10"
          style={{ paddingTop: "max(1.25rem, env(safe-area-inset-top, 0px))" }}
        >
          {config.Business_Logo ? (
            <img
              src={config.Business_Logo}
              alt={companyName}
              className="h-8 sm:h-9 object-contain brightness-0 invert"
            />
          ) : (
            <span className="text-white/90 font-bold text-sm tracking-wide">
              {companyName}
            </span>
          )}
        </div>

        {/* Hero Copy */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 sm:px-8 z-10">
          <h1
            className="font-bold text-white leading-tight tracking-tight mb-3 max-w-2xl"
            style={{ fontSize: "clamp(1.75rem, 1.2rem + 2.5vw, 3.25rem)" }}
          >
            {proposal.Title}
          </h1>
          <p className="text-sm sm:text-base text-white/80 max-w-xl leading-relaxed m-0">
            Hi {clientName}, we&apos;ve put together a tailored proposal just for
            you. Review everything included below.
          </p>
        </div>
      </div>

      {/* Main Content */}
      <main
        className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12"
        style={{
          paddingBottom: "max(3.5rem, env(safe-area-inset-bottom, 0px))",
        }}
      >
        {isAlreadyResolved && (
          <div
            className={`rounded-xl px-4 py-3.5 mb-6 border flex flex-wrap items-center justify-between gap-3 ${
              proposal.Status === "Accepted"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              {proposal.Status === "Accepted" ? (
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
              ) : (
                <XCircle size={18} className="text-red-600 shrink-0" />
              )}
              <span>
                {proposal.Status === "Accepted"
                  ? "You have accepted this proposal."
                  : "You have declined this proposal."}
              </span>
            </div>
            {proposal.Status === "Accepted" && (
              <button
                type="button"
                onClick={() => router.push(bookingUrl)}
                className="btn btn-primary min-h-[34px] text-xs"
              >
                Continue to Booking <ArrowRight size={14} />
              </button>
            )}
          </div>
        )}

        {actionError && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
            {actionError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Package & Notes */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            {pkg && (
              <div className="bg-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg">
                <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-teal-400">
                    Your Package
                  </div>
                  <CurrencySwitcher
                    currency={currency}
                    onChange={setCurrency}
                    supportedCurrencies={supportedCurrencies}
                    fx={fx}
                    enabled={fxEnabled}
                    theme="dark"
                    compact
                  />
                </div>
                <h2 className="text-2xl font-bold text-white m-0 mb-1.5">
                  {pkg.Name}
                </h2>
                {pkg.Duration && (
                  <p className="text-sm text-white/60 font-medium flex items-center gap-1.5 mt-0 mb-5">
                    <Clock size={14} /> {pkg.Duration}
                  </p>
                )}

                {pkg.Items && (
                  <ul className="list-none p-0 m-0 mb-6 space-y-2.5">
                    {pkg.Items.split("\n")
                      .filter(Boolean)
                      .map((item: string, i: number) => (
                        <li
                          key={i}
                          className="flex items-start gap-2.5 text-sm text-white/85"
                        >
                          <CheckCircle2
                            size={16}
                            className="text-teal-400 shrink-0 mt-0.5"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                  </ul>
                )}

                {addons.length > 0 && (
                  <div className="border-t border-white/10 pt-5 mb-5 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-widest text-white/50 mb-2">
                      Add-Ons Included
                    </div>
                    {addons.map((a: any, i: number) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 text-sm text-white/85"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Star size={12} className="text-amber-400 shrink-0" />
                          <span className="truncate">{a.name}</span>
                        </span>
                        <span className="text-teal-400 font-semibold tabular-nums shrink-0">
                          +{formatPrice(Number(a.price) || 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-t border-white/15 pt-5 flex items-center justify-between gap-4">
                  <span className="text-sm font-medium text-white/60">
                    Total Investment
                  </span>
                  <div className="text-right">
                    <span className="text-2xl sm:text-3xl font-bold tabular-nums">
                      {formatPrice(totalPrice)}
                    </span>
                    {isConverted && (
                      <div className="text-xs text-white/50 mt-0.5 tabular-nums">
                        ${totalPrice.toLocaleString()} USD base
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {proposal.Custom_Notes && (
              <div className="crm-card p-6">
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <Camera size={15} />
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    A Note from {companyName}
                  </div>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap m-0">
                  {proposal.Custom_Notes}
                </p>
              </div>
            )}
          </div>

          {/* Right: Action Card */}
          <aside className="lg:col-span-5 lg:sticky lg:top-6 space-y-4">
            <div className="crm-card p-6 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 m-0">
                  Ready to move forward?
                </h3>
                <p className="text-sm text-slate-500 mt-1.5 mb-0 leading-relaxed">
                  Accepting this proposal takes you straight to your
                  questionnaire, contract, and booking confirmation.
                </p>
              </div>

              {!isAlreadyResolved ? (
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleAccept}
                    disabled={accepting}
                    className="btn btn-primary w-full min-h-[44px]"
                  >
                    <CheckCircle2 size={17} />
                    {accepting ? "Accepting..." : "Accept Proposal & Continue"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowDeclineModal(true)}
                    className="btn btn-outline w-full min-h-[42px] text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50"
                  >
                    Decline Proposal
                  </button>
                </div>
              ) : (
                <div className="text-center p-4 bg-slate-50 rounded-xl text-sm text-slate-600 space-y-3">
                  <div>
                    {proposal.Status === "Accepted"
                      ? "You have accepted this proposal."
                      : "You have declined this proposal."}
                  </div>
                  {proposal.Status === "Accepted" && (
                    <button
                      type="button"
                      onClick={() => router.push(bookingUrl)}
                      className="btn btn-primary w-full"
                    >
                      Resume Booking <ArrowRight size={15} />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl bg-slate-100/80 border border-slate-200/80 text-center text-xs text-slate-500 leading-relaxed">
              Questions? Reply directly to the email you received and we&apos;ll
              be happy to help.
            </div>
          </aside>
        </div>
      </main>

      {/* Decline Modal */}
      {showDeclineModal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Decline proposal"
          onClick={() => setShowDeclineModal(false)}
        >
          <div
            className="modal-box modal-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title">Decline Proposal</h3>
              <button
                type="button"
                onClick={() => setShowDeclineModal(false)}
                aria-label="Close modal"
                className="modal-close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p className="text-sm text-slate-600 m-0">
                Would you mind sharing why this proposal wasn&apos;t the right
                fit? (Optional)
              </p>
              <textarea
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                placeholder="Share a reason..."
                rows={4}
              />
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn-cancel"
                onClick={() => setShowDeclineModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger-solid"
                onClick={handleDecline}
                disabled={declining}
              >
                {declining ? "Submitting..." : "Decline Proposal"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
