"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileText, Printer, X, ZoomIn, ZoomOut } from "lucide-react";
import {
  buildContractPdfDocument,
  buildInvoicePdfDocument,
  printHtmlDocument,
  type ContractPdfOptions,
  type InvoicePdfOptions,
} from "@/lib/pdf-document";

export type PdfPreviewSource =
  | { kind: "contract"; options: ContractPdfOptions }
  | { kind: "invoice"; options: InvoicePdfOptions }
  | { kind: "uploaded"; title: string; fileData: string };

interface PdfPreviewModalProps {
  source: PdfPreviewSource | null;
  onClose: () => void;
}

export default function PdfPreviewModal({ source, onClose }: PdfPreviewModalProps) {
  const [zoom, setZoom] = useState(100);
  const [iframeHeight, setIframeHeight] = useState(1056);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (!source) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [source, onClose]);

  useEffect(() => {
    setZoom(100);
    setIframeHeight(1056);
  }, [source]);

  const builtDoc = useMemo(() => {
    if (!source || source.kind === "uploaded") return null;
    if (source.kind === "contract") {
      return buildContractPdfDocument(source.options);
    }
    return buildInvoicePdfDocument(source.options);
  }, [source]);

  if (!source || typeof window === "undefined") return null;

  const displayTitle =
    source.kind === "uploaded"
      ? source.title || "Uploaded Document"
      : source.kind === "contract"
        ? source.options.title || "Contract"
        : source.options.title ||
          (source.options.invoiceNumber
            ? `Invoice #${String(source.options.invoiceNumber).padStart(4, "0")}`
            : "Invoice");

  const statusText =
    source.kind === "uploaded"
      ? "FILE"
      : source.kind === "contract"
        ? source.options.status || "Draft"
        : source.options.status || "Sent";

  const isGreenStatus = ["signed", "paid"].includes(statusText.toLowerCase());
  const filenameLabel = builtDoc ? `${builtDoc.filename}.pdf` : `${displayTitle}.pdf`;

  const syncIframeHeight = () => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      const measured = Math.max(
        doc.documentElement?.scrollHeight || 0,
        doc.body?.scrollHeight || 0,
        1056
      );
      setIframeHeight(measured + 12);
    } catch {
      // ignore cross-origin
    }
  };

  const handleSaveAsPdf = () => {
    if (source.kind === "uploaded") {
      const a = document.createElement("a");
      a.href = source.fileData;
      a.download = source.title || "document.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    if (!builtDoc) return;
    printHtmlDocument(builtDoc.html, builtDoc.filename);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`PDF preview: ${displayTitle}`}
      className="fixed inset-0 z-[1200] flex flex-col bg-slate-950/80 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* PDF Viewer Top Toolbar */}
      <div className="shrink-0 bg-[#1e2227] text-white border-b border-white/10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-teal-600/20 text-teal-300 flex items-center justify-center shrink-0">
            <FileText size={16} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white m-0 truncate max-w-[240px] sm:max-w-[380px]">
                {displayTitle}
              </h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                  isGreenStatus
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                    : "bg-amber-500/20 text-amber-200 border border-amber-400/30"
                }`}
              >
                {statusText}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">{filenameLabel}</div>
          </div>
        </div>

        {/* Zoom + Save as PDF + Close */}
        <div className="flex items-center gap-2 shrink-0">
          {source.kind !== "uploaded" && (
            <div className="hidden sm:inline-flex items-center rounded-lg bg-white/10 border border-white/10 overflow-hidden mr-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(70, z - 10))}
                aria-label="Zoom out"
                className="px-2 py-1.5 text-slate-200 hover:bg-white/10 bg-transparent border-0 cursor-pointer"
              >
                <ZoomOut size={14} />
              </button>
              <span className="px-2 text-xs font-semibold tabular-nums text-slate-200 min-w-[44px] text-center">
                {zoom}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(130, z + 10))}
                aria-label="Zoom in"
                className="px-2 py-1.5 text-slate-200 hover:bg-white/10 bg-transparent border-0 cursor-pointer"
              >
                <ZoomIn size={14} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleSaveAsPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold border-0 cursor-pointer transition-colors"
          >
            {source.kind === "uploaded" ? <Download size={14} /> : <Printer size={14} />}
            <span>{source.kind === "uploaded" ? "Download File" : "Save as PDF"}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDF preview"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white border-0 cursor-pointer transition-colors"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* PDF Page Canvas */}
      <div
        className="flex-1 overflow-auto bg-[#525659] p-4 sm:p-8 flex justify-center items-start"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {source.kind === "uploaded" ? (
          <div className="w-full max-w-4xl h-[82vh] bg-white rounded-md shadow-2xl overflow-hidden flex items-center justify-center">
            {source.fileData.startsWith("data:application/pdf") ? (
              <iframe
                src={source.fileData}
                title={displayTitle}
                className="w-full h-full border-0"
              />
            ) : (
              <img
                src={source.fileData}
                alt={displayTitle}
                className="max-w-full max-h-full object-contain"
              />
            )}
          </div>
        ) : (
          <div
            className="origin-top transition-transform duration-150"
            style={{
              width: "min(816px, 100%)",
              transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
              marginBottom: zoom > 100 ? `${((zoom - 100) / 100) * iframeHeight}px` : undefined,
            }}
          >
            <div className="bg-white rounded-[2px] shadow-[0_12px_40px_rgba(0,0,0,0.45)] overflow-hidden">
              <iframe
                ref={iframeRef}
                title={displayTitle}
                srcDoc={builtDoc?.html || ""}
                onLoad={syncIframeHeight}
                style={{
                  width: "100%",
                  height: `${iframeHeight}px`,
                  border: "none",
                  display: "block",
                  background: "#ffffff",
                }}
              />
            </div>
            <p className="text-center text-[11px] text-white/65 mt-3 mb-0">
              US Letter preview • Click <strong>Save as PDF</strong> above and choose &ldquo;Save as PDF&rdquo; to export cleanly with all pages and signatures.
            </p>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
