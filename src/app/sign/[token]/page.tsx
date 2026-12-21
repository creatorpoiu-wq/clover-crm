"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import SignaturePad from "signature_pad";
import { CheckCircle2, AlertTriangle, PenTool, Printer, Users, Copy, Check, ShieldCheck } from "lucide-react";
import { formatDate } from "@/lib/formatDate";
import { printContractPdf } from "@/lib/pdf-document";
import { sanitizeHtml } from "@/lib/sanitize-html";
import {
  syncContractFormDOM,
  validateRequiredInputs,
} from "@/lib/processContract";
import type { ContractSignersMetadata } from "@/lib/contract-signing";

export default function SignPage() {
  const { token } = useParams<{ token: string }>();
  const [contract, setContract] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [alreadySigned, setAlreadySigned] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signed, setSigned] = useState(false);
  const [signedDate, setSignedDate] = useState("");
  const [companyName, setCompanyName] = useState("Clover");
  const [year, setYear] = useState("");

  const contractContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);
  const [showSigPad, setShowSigPad] = useState(false);
  const [signature, setSignature] = useState("");
  const [signersMeta, setSignersMeta] = useState<ContractSignersMetadata | null>(null);
  const [signerRole, setSignerRole] = useState<"client_1" | "client_2">("client_1");
  const [signerName, setSignerName] = useState("");
  const [signerEmail, setSignerEmail] = useState("");
  const [initials, setInitials] = useState("");
  const [partialSignedMsg, setPartialSignedMsg] = useState(false);
  const [copiedPartnerLink, setCopiedPartnerLink] = useState(false);

  useEffect(() => {
    setYear(String(new Date().getFullYear()));
  }, []);

  useEffect(() => {
    const querySigner =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("signer")
        : null;
    const qs = querySigner ? `&signer=${encodeURIComponent(querySigner)}` : "";
    fetch(`/api/sign?token=${token}${qs}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!data.success) {
          setError(data.error || "Invalid link.");
        } else {
          if (data.alreadySigned) setAlreadySigned(true);
          setContract(data.contract);
          if (data.companyName) setCompanyName(data.companyName);
          if (data.signersMeta) {
            const meta: ContractSignersMetadata = data.signersMeta;
            setSignersMeta(meta);
            const role: "client_1" | "client_2" =
              data.suggestedRole === "client_2" ? "client_2" : "client_1";
            setSignerRole(role);
            const target = role === "client_2" ? meta.client2 : meta.client1;
            setSignerName(target?.name || "");
            setSignerEmail(target?.email || "");
          }
        }
      })
      .catch(() => setError("Failed to load contract."))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    if (contract) {
      document.title = `${
        contract.Contract_Title || contract.Title || "Contract"
      } | ${companyName || "Sign"}`;
    }
  }, [contract, companyName]);

  useEffect(() => {
    if (!showSigPad || !canvasRef.current) return;
    const canvas = canvasRef.current;

    const resizeCanvas = () => {
      const existingData = padRef.current?.toData();
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      canvas.width = canvas.offsetWidth * ratio;
      canvas.height = canvas.offsetHeight * ratio;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.scale(ratio, ratio);
      if (padRef.current) {
        padRef.current.clear();
        if (existingData && existingData.length > 0) {
          padRef.current.fromData(existingData);
        }
      }
    };

    resizeCanvas();
    if (padRef.current) padRef.current.off();
    padRef.current = new SignaturePad(canvas, {
      minWidth: 1,
      maxWidth: 2.5,
      penColor: "#0f172a",
      backgroundColor: "rgba(0,0,0,0)",
    });

    window.addEventListener("resize", resizeCanvas);
    return () => {
      window.removeEventListener("resize", resizeCanvas);
      padRef.current?.off();
      padRef.current = null;
    };
  }, [showSigPad]);

  const handleSubmit = async () => {
    setFormError("");
    if (!signature || !signature.startsWith("data:image")) {
      setFormError("Please draw and save your signature before submitting.");
      return;
    }
    syncContractFormDOM(contractContainerRef.current);
    if (!validateRequiredInputs(contractContainerRef.current)) {
      return;
    }
    const contractHtml = contractContainerRef.current
      ? contractContainerRef.current.innerHTML
      : null;

    setSubmitting(true);
    try {
      const res = await fetch("/api/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          signatureDataUrl: signature,
          contractHtml,
          signerRole,
          signerName: signerName.trim() || undefined,
          signerEmail: signerEmail.trim() || undefined,
          initials: initials.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.signersMeta) setSignersMeta(data.signersMeta);
        if (data.status === "Partially Signed") {
          setPartialSignedMsg(true);
        } else {
          setPartialSignedMsg(false);
        }
        setSigned(true);
        setSignedDate(formatDate(data.signedDate || new Date().toISOString()));
      } else {
        setFormError(data.error || "Failed to submit signature.");
      }
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleSwitch = (nextRole: "client_1" | "client_2") => {
    if (!signersMeta) return;
    setSignerRole(nextRole);
    setSignature("");
    setShowSigPad(false);
    setFormError("");
    const rec = nextRole === "client_2" ? signersMeta.client2 : signersMeta.client1;
    setSignerName(rec?.name || "");
    setSignerEmail(rec?.email || "");
    setInitials(rec?.initials || "");
  };

  const partnerShareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/sign/${token}?signer=client_2`
      : `/sign/${token}?signer=client_2`;

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-6">
        <div className="crm-card p-10 max-w-sm w-full text-center">
          <div className="w-9 h-9 rounded-full border-2 border-slate-200 border-t-teal-600 animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-500 m-0">Loading contract...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-6">
        <div className="crm-card p-8 max-w-md w-full text-center">
          <AlertTriangle size={38} className="text-red-500 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-slate-900 mb-1.5">
            Link Invalid or Expired
          </h1>
          <p className="text-sm text-slate-500 m-0">{error}</p>
        </div>
      </div>
    );
  }

  if (signed) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-6">
        <div className="crm-card p-8 sm:p-10 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={32} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            {partialSignedMsg ? "Signature Recorded" : "Contract Signed"}
          </h1>
          <p className="text-sm text-slate-600 m-0">
            {partialSignedMsg
              ? "Your signature has been recorded. One remaining signature is required to finalize this agreement."
              : "Thank you. All required signatures have been securely recorded."}
          </p>
          <p className="text-xs text-slate-400 mt-1 mb-0">
            Recorded on {signedDate}
          </p>
          {partialSignedMsg && signersMeta?.requireDualClientSigners && (
            <div className="mt-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-left space-y-2.5">
              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <Users size={14} /> Partner / Co-Signer Required
              </div>
              <p className="text-xs text-amber-800 m-0 leading-relaxed">
                Share this link with {signersMeta.client2?.name || "your partner"} so they can add their signature:
              </p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(partnerShareUrl);
                  setCopiedPartnerLink(true);
                  setTimeout(() => setCopiedPartnerLink(false), 2000);
                }}
                className="w-full py-2 px-3 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedPartnerLink ? <Check size={14} /> : <Copy size={14} />}
                {copiedPartnerLink ? "Copied Partner Signing Link" : "Copy Partner 2 Signing Link"}
              </button>
            </div>
          )}
          <div className="mt-5 p-4 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-800 leading-relaxed">
            A tamper-evident SHA-256 audit certificate has been attached to this agreement. Download a PDF copy below.
          </div>
          <button
            type="button"
            onClick={() =>
              printContractPdf({
                title: contract?.Contract_Title || "Signed Agreement",
                companyName,
                status: partialSignedMsg ? "Partially Signed" : "Signed",
                signedDate: signedDate || new Date().toISOString(),
                contractHtml: contract?.Contract_Text || "",
                providerSignature: contract?.Provider_Signature || null,
                clientSignature: signature || contract?.Client_Signature || null,
                documentType: contract?.Type || "Contract",
                signersMeta,
                rawSigners: contract?.Signers,
              })
            }
            className="mt-4 w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 border-0 cursor-pointer"
          >
            <Printer size={15} /> Download / Print Signed PDF
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#f8f9fb] flex flex-col">
      {/* Sticky Header */}
      <header
        className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 py-3 flex items-center justify-between gap-3"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-teal-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
            {companyName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm text-slate-900 truncate">
              {companyName}
            </div>
            <div className="text-[11px] text-slate-400">
              Digital Contract Signing
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              printContractPdf({
                title: contract?.Contract_Title || "Contract",
                companyName,
                status: alreadySigned ? "Signed" : contract?.Status || "Pending Signature",
                signedDate: contract?.Signed_Date || null,
                contractHtml: contractContainerRef.current?.innerHTML || contract?.Contract_Text || "",
                providerSignature: contract?.Provider_Signature || null,
                clientSignature: contract?.Client_Signature || signature || null,
                documentType: contract?.Type || "Contract",
                signersMeta,
                rawSigners: contract?.Signers,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <Printer size={14} /> PDF
          </button>
          <span
            className={`badge shrink-0 ${
              alreadySigned ? "badge-green" : "badge-orange"
            }`}
          >
            {alreadySigned ? "Completed" : "Action Required"}
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
        <div>
          <h1 className="page-title">
            {contract?.Contract_Title || "Contract for Review & Signature"}
          </h1>
          <p className="page-subtitle">
            {alreadySigned
              ? "This agreement has been signed and finalized."
              : "Review the full agreement below, then add your digital signature at the bottom."}
          </p>
        </div>

        {/* Multi-Signer Progress & Role Selector */}
        {signersMeta && (
          <div className="crm-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <ShieldCheck size={15} className="text-teal-700" />
                Signing Checklist
              </div>
              {signersMeta.documentHashSha256 && (
                <span className="text-[10px] font-mono text-slate-400">
                  SHA-256: {signersMeta.documentHashSha256.slice(0, 12)}…
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                signersMeta.client1,
                ...(signersMeta.requireDualClientSigners && signersMeta.client2 ? [signersMeta.client2] : []),
                signersMeta.provider,
              ].map((rec) => (
                <div
                  key={rec.id}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                    rec.status === "signed"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-slate-50 border-slate-200 text-slate-600"
                  }`}
                >
                  <span>{rec.status === "signed" ? "✓" : "○"}</span>
                  <span className="font-semibold">{rec.name || rec.roleLabel}</span>
                  <span className="text-[11px] opacity-75">({rec.roleLabel})</span>
                </div>
              ))}
            </div>
            {!alreadySigned && signersMeta.requireDualClientSigners && signersMeta.client2 && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">Signing as:</span>
                  {(["client_1", "client_2"] as const).map((r) => {
                    const rec = r === "client_2" ? signersMeta.client2! : signersMeta.client1;
                    const disabled = rec.status === "signed";
                    return (
                      <button
                        key={r}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleRoleSwitch(r)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          signerRole === r
                            ? "bg-teal-700 text-white border-teal-700"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {rec.name || (r === "client_2" ? "Partner 2" : "Partner 1")}
                        {disabled ? " ✓" : ""}
                      </button>
                    );
                  })}
                </div>
                {signersMeta.client2.status !== "signed" && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(partnerShareUrl);
                      setCopiedPartnerLink(true);
                      setTimeout(() => setCopiedPartnerLink(false), 2000);
                    }}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 bg-transparent border-0 cursor-pointer p-0"
                  >
                    {copiedPartnerLink ? <Check size={13} /> : <Copy size={13} />}
                    {copiedPartnerLink ? "Copied Partner 2 link" : "Share link with Partner 2"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Contract Document */}
        <div
          ref={contractContainerRef}
          onChange={() => syncContractFormDOM(contractContainerRef.current)}
          onInput={() => syncContractFormDOM(contractContainerRef.current)}
          className={`crm-card p-5 sm:p-10 font-serif text-sm sm:text-[15px] leading-relaxed text-slate-800 overflow-x-auto ${
            alreadySigned ? "pointer-events-none select-text" : ""
          }`}
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(contract?.Contract_Text || "") }}
        />

        {/* Signatures Panel */}
        <section className="crm-card p-5 sm:p-7 space-y-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 m-0">
            Signatures
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {contract?.Provider_Signature && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Service Provider
                </div>
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 relative">
                  <img
                    src={contract.Provider_Signature}
                    alt="Provider signature"
                    className="max-h-16 max-w-full object-contain block"
                  />
                  <span className="absolute top-2 right-2.5 text-[10px] font-semibold text-teal-700">
                    ✓ Pre-signed
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {signersMeta?.requireDualClientSigners
                  ? signerRole === "client_2"
                    ? "Partner 2 / Co-Signer Signature"
                    : "Primary Client Signature"
                  : "Your Signature"}
              </div>

              {!alreadySigned && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="Your Full Name"
                    className="sm:col-span-2 px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                  />
                  <input
                    type="text"
                    value={initials}
                    onChange={(e) => setInitials(e.target.value.toUpperCase())}
                    maxLength={8}
                    placeholder="Initials (e.g. JD)"
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-teal-600 uppercase"
                  />
                  <input
                    type="email"
                    value={signerEmail}
                    onChange={(e) => setSignerEmail(e.target.value)}
                    placeholder="Your Email Address (for audit receipt)"
                    className="sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                  />
                </div>
              )}

              {alreadySigned ? (
                <div>
                  <div className="border border-slate-200 rounded-xl bg-slate-50 p-3 relative">
                    {contract?.Client_Signature ? (
                      <img
                        src={contract.Client_Signature}
                        alt="Your signature"
                        className="max-h-16 max-w-full object-contain block"
                      />
                    ) : (
                      <div className="h-16 flex items-center justify-center text-slate-400 text-xs">
                        Signature captured
                      </div>
                    )}
                    <span className="absolute top-2 right-2.5 text-[10px] font-semibold text-emerald-700">
                      ✓ Signed
                    </span>
                  </div>
                  {contract?.Signed_Date && (
                    <p className="text-xs text-slate-500 mt-1.5 mb-0">
                      Signed on {formatDate(contract.Signed_Date)}
                    </p>
                  )}
                </div>
              ) : signature && signature.startsWith("data:image") ? (
                <div className="space-y-2.5">
                  <div className="border-2 border-slate-200 rounded-xl bg-white p-2 h-28 flex items-center justify-center">
                    <img
                      src={signature}
                      alt="Client Signature"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      syncContractFormDOM(contractContainerRef.current);
                      setSignature("");
                      setShowSigPad(true);
                    }}
                    className="btn btn-outline w-full text-xs"
                  >
                    Re-sign Document
                  </button>
                </div>
              ) : showSigPad ? (
                <div className="space-y-2.5">
                  <div className="border-2 border-dashed border-teal-600 rounded-xl h-32 relative bg-teal-50/40 cursor-crosshair touch-none">
                    <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-xs text-teal-600/40 pointer-events-none font-semibold">
                      Sign here
                    </span>
                    <canvas
                      ref={canvasRef}
                      className="w-full h-full rounded-xl block"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!padRef.current || padRef.current.isEmpty()) {
                          setFormError("Please draw your signature first.");
                          return;
                        }
                        setFormError("");
                        setSignature(padRef.current.toDataURL("image/png"));
                        setShowSigPad(false);
                      }}
                      className="btn btn-primary flex-[2]"
                    >
                      Save Signature
                    </button>
                    <button
                      type="button"
                      onClick={() => padRef.current?.clear()}
                      className="btn btn-outline flex-1"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFormError("");
                    syncContractFormDOM(contractContainerRef.current);
                    if (!validateRequiredInputs(contractContainerRef.current))
                      return;
                    setShowSigPad(true);
                  }}
                  className="w-full py-5 px-4 border-2 border-dashed border-teal-600 rounded-xl bg-teal-50/50 hover:bg-teal-50 text-teal-800 text-sm font-semibold cursor-pointer flex items-center justify-center gap-2 transition-colors"
                >
                  <PenTool size={16} /> Click here to sign
                </button>
              )}
            </div>
          </div>

          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {formError}
            </div>
          )}
        </section>

        {/* Submit */}
        {!alreadySigned && (
          <div className="text-center space-y-2.5 pb-4">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || !signature}
              className="btn btn-primary w-full sm:w-auto sm:px-10 min-h-[46px] text-sm"
            >
              {submitting ? "Submitting..." : "Submit My Signature"}
            </button>
            <p className="text-xs text-slate-400 m-0 leading-relaxed">
              By submitting, you agree this digital signature is legally binding
              under ESIGN and UETA.
            </p>
          </div>
        )}
      </main>

      <footer
        className="text-center px-4 py-5 border-t border-slate-200 text-xs text-slate-400"
        style={{
          paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))",
        }}
      >
        Powered by {companyName} {year ? `· ${year}` : ""}
      </footer>
    </div>
  );
}
