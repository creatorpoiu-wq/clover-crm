"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import SignaturePad from "signature_pad";
import { CheckCircle2, AlertTriangle, PenTool, Printer } from "lucide-react";
import { formatDate } from "@/lib/formatDate";
import { printContractPdf } from "@/lib/pdf-document";
import {
  syncContractFormDOM,
  validateRequiredInputs,
} from "@/lib/processContract";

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

  useEffect(() => {
    setYear(String(new Date().getFullYear()));
  }, []);

  useEffect(() => {
    fetch(`/api/sign?token=${token}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!data.success) {
          setError(data.error || "Invalid link.");
        } else {
          if (data.alreadySigned) setAlreadySigned(true);
          setContract(data.contract);
          if (data.companyName) setCompanyName(data.companyName);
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
        body: JSON.stringify({ token, signatureDataUrl: signature, contractHtml }),
      });
      const data = await res.json();
      if (data.success) {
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
            Contract Signed
          </h1>
          <p className="text-sm text-slate-600 m-0">
            Thank you. Your signature has been securely recorded.
          </p>
          <p className="text-xs text-slate-400 mt-1 mb-0">
            Signed on {signedDate}
          </p>
          <div className="mt-6 p-4 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-800 leading-relaxed">
            A copy of this signed agreement has been saved. You can download a PDF copy below or close this window.
          </div>
          <button
            type="button"
            onClick={() =>
              printContractPdf({
                title: contract?.Contract_Title || "Signed Agreement",
                companyName,
                status: "Signed",
                signedDate: signedDate || new Date().toISOString(),
                contractHtml: contract?.Contract_Text || "",
                providerSignature: contract?.Provider_Signature || null,
                clientSignature: signature || contract?.Client_Signature || null,
                documentType: contract?.Type || "Contract",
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

        {/* Contract Document */}
        <div
          ref={contractContainerRef}
          onChange={() => syncContractFormDOM(contractContainerRef.current)}
          onInput={() => syncContractFormDOM(contractContainerRef.current)}
          className={`crm-card p-5 sm:p-10 font-serif text-sm sm:text-[15px] leading-relaxed text-slate-800 overflow-x-auto ${
            alreadySigned ? "pointer-events-none select-text" : ""
          }`}
          dangerouslySetInnerHTML={{ __html: contract?.Contract_Text || "" }}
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

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Your Signature
              </div>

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
