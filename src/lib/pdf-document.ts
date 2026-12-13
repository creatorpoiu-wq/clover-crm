"use client";

import {
  getSignerList,
  normalizeSignersMeta,
  type ContractSignerRecord,
  type ContractSignersMetadata,
} from "@/lib/contract-signing";

export interface ContractPdfOptions {
  title?: string;
  companyName?: string;
  businessLogo?: string | null;
  businessAddress?: string | null;
  clientName?: string | null;
  clientEmail?: string | null;
  serviceType?: string | null;
  status?: string | null;
  sentDate?: string | null;
  signedDate?: string | null;
  contractHtml?: string | null;
  providerSignature?: string | null;
  clientSignature?: string | null;
  accentColor?: string | null;
  documentType?: string | null;
  signersMeta?: ContractSignersMetadata | null;
  rawSigners?: unknown;
}

export interface InvoicePdfLineItem {
  description: string;
  quantity: number;
  price: number;
}

export interface InvoicePdfPaymentMethod {
  name: string;
  details?: string;
  qrCode?: string;
  paymentLink?: string;
}

export interface InvoicePdfOptions {
  invoiceNumber?: string | number;
  title?: string;
  companyName?: string;
  businessLogo?: string | null;
  businessAddress?: string | null;
  clientName?: string | null;
  clientEmail?: string | null;
  serviceType?: string | null;
  issueDate?: string | null;
  dueDate?: string | null;
  status?: string | null;
  bodyHtml?: string | null;
  lineItems?: InvoicePdfLineItem[];
  totalAmount?: number;
  depositEnabled?: boolean;
  depositType?: "percentage" | "fixed" | string;
  depositValue?: number;
  depositAmount?: number;
  balanceDue?: number;
  paymentMethods?: InvoicePdfPaymentMethod[];
  accentColor?: string | null;
}

function escapeHtml(raw?: string | null): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMoney(val: number): string {
  const num = Number(val);
  return (Number.isFinite(num) ? num : 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDisplayDate(raw?: string | null): string {
  if (!raw) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  const d = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function sanitizeFileTitle(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9\s\-_]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80) || "Clover-Document";
}

function normalizeContractHtmlForPrint(html: string): string {
  if (!html) return "<p>No document content provided.</p>";
  if (typeof window === "undefined") return html;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");

    // Convert text inputs into clean underlined inline text for crisp PDF output
    doc.querySelectorAll("input[type='text'], input:not([type])").forEach((el) => {
      const input = el as HTMLInputElement;
      const val = input.getAttribute("value") || input.value || "";
      const span = doc.createElement("span");
      span.style.borderBottom = "1px solid #64748b";
      span.style.padding = "0 6px";
      span.style.minWidth = "110px";
      span.style.display = "inline-block";
      span.style.fontWeight = val ? "600" : "400";
      span.style.color = val ? "#0f172a" : "#94a3b8";
      span.textContent = val || input.getAttribute("placeholder") || "_______________";
      input.replaceWith(span);
    });

    // Convert checkboxes into clean unicode glyphs so browsers never drop unchecked/checked states
    doc.querySelectorAll("input[type='checkbox']").forEach((el) => {
      const cb = el as HTMLInputElement;
      const isChecked = cb.hasAttribute("checked") || cb.checked;
      const box = doc.createElement("span");
      box.style.display = "inline-block";
      box.style.marginRight = "5px";
      box.style.fontSize = "14px";
      box.style.lineHeight = "1";
      box.textContent = isChecked ? "☑" : "☐";
      cb.replaceWith(box);
    });

    return doc.body.innerHTML;
  } catch {
    return html;
  }
}

/**
 * Prints a standalone HTML document via an isolated hidden iframe so the browser
 * generates a crisp multi-page vector PDF with zero CRM chrome or clipping.
 */
function triggerIsolatedPrint(htmlDoc: string, suggestedFilename: string) {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const cleanTitle = sanitizeFileTitle(suggestedFilename);
  const originalTitle = document.title;

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!iframeDoc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    // Fallback to popup print window
    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(htmlDoc);
      win.document.close();
      setTimeout(() => {
        win.focus();
        win.print();
      }, 350);
    }
    return;
  }

  iframeDoc.open();
  iframeDoc.write(htmlDoc);
  iframeDoc.close();

  const waitForImages = (): Promise<void> => {
    const imgs = Array.from(iframeDoc.images || []);
    if (imgs.length === 0) return Promise.resolve();
    return Promise.race([
      Promise.all(
        imgs.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise<void>((resolve) => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => resolve(), { once: true });
          });
        })
      ).then(() => undefined),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
  };

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.title = originalTitle;
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  waitForImages().then(() => {
    try {
      document.title = cleanTitle;
      const win = iframe.contentWindow;
      if (!win) {
        cleanup();
        return;
      }
      win.addEventListener("afterprint", cleanup, { once: true });
      win.focus();
      win.print();
      // Safety cleanup in case afterprint isn't fired in some browsers
      setTimeout(cleanup, 60000);
    } catch {
      cleanup();
      const win = window.open("", "_blank");
      if (win) {
        win.document.open();
        win.document.write(htmlDoc);
        win.document.close();
        setTimeout(() => {
          win.focus();
          win.print();
        }, 350);
      }
    }
  });
}

const SHARED_PRINT_CSS = `
  @page {
    size: letter;
    margin: 0.6in 0.65in;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #1e293b;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    font-size: 13.5px;
    line-height: 1.65;
  }
  .doc-root {
    width: 100%;
    max-width: 100%;
    margin: 0 auto;
    padding: 0.55in 0.6in;
  }
  @media print {
    .doc-root {
      padding: 0;
    }
  }
  .avoid-break {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  h1, h2, h3, h4 {
    break-after: avoid;
    page-break-after: avoid;
  }
  table {
    border-collapse: collapse;
    width: 100%;
  }
  tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  img {
    max-width: 100%;
  }
`;

export function printHtmlDocument(htmlDoc: string, suggestedFilename: string) {
  triggerIsolatedPrint(htmlDoc, suggestedFilename);
}

export function buildContractPdfDocument(opts: ContractPdfOptions): {
  html: string;
  filename: string;
} {
  const accent = opts.accentColor || "#0f766e";
  const docLabel = opts.documentType === "Proposal" ? "Proposal" : "Contract";
  const title = opts.title || `${docLabel} Agreement`;
  const company = opts.companyName || "Studio Agreement";
  const isSigned = String(opts.status || "").toLowerCase() === "signed";
  const bodyHtml = normalizeContractHtmlForPrint(opts.contractHtml || "");

  const statusBadgeBg = isSigned ? "#dcfce7" : "#fef3c7";
  const statusBadgeFg = isSigned ? "#15803d" : "#92400e";
  const statusText = isSigned
    ? `✓ Signed${opts.signedDate ? ` • ${formatDisplayDate(opts.signedDate)}` : ""}`
    : opts.status || "Draft";

  const signersMeta = normalizeSignersMeta(opts.signersMeta ?? opts.rawSigners, {
    clientName: opts.clientName,
    clientEmail: opts.clientEmail,
    clientSignature: opts.clientSignature,
    providerName: company,
    providerSignature: opts.providerSignature,
    signedDate: opts.signedDate,
    status: opts.status,
  });
  const signerRecords: ContractSignerRecord[] = getSignerList(signersMeta);
  const hasAuditDetails =
    Boolean(signersMeta.documentHashSha256) ||
    signersMeta.auditEvents.length > 0 ||
    signerRecords.some((s) => Boolean(s.ipAddress || s.signedAt));

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    ${SHARED_PRINT_CSS}
    .header-bar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      padding-bottom: 18px;
      border-bottom: 2px solid ${escapeHtml(accent)};
      margin-bottom: 24px;
    }
    .studio-logo {
      max-height: 54px;
      max-width: 180px;
      object-fit: contain;
      display: block;
      margin-bottom: 8px;
    }
    .doc-title {
      font-size: 22px;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 6px;
      letter-spacing: -0.02em;
    }
    .status-pill {
      display: inline-block;
      padding: 4px 11px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      background: ${statusBadgeBg};
      color: ${statusBadgeFg};
    }
    .meta-block {
      text-align: right;
      font-size: 12px;
      color: #475569;
    }
    .meta-studio {
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .contract-body {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 13.5px;
      line-height: 1.75;
      color: #1f2937;
    }
    .contract-body h1 { font-size: 19px; color: #0f172a; margin: 18px 0 8px; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .contract-body h2 { font-size: 16px; color: #0f172a; margin: 16px 0 6px; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .contract-body h3 { font-size: 14px; color: #0f172a; margin: 14px 0 4px; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .contract-body p { margin: 0 0 11px; }
    .contract-body ul, .contract-body ol { margin: 0 0 12px; padding-left: 22px; }
    .contract-body hr { border: none; border-top: 1px solid #e2e8f0; margin: 18px 0; }
    .sig-section {
      margin-top: 30px;
      padding-top: 20px;
      border-top: 1.5px solid #e2e8f0;
    }
    .sig-heading {
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #64748b;
      margin: 0 0 14px;
    }
    .sig-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
    }
    .sig-card {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 14px 16px;
      background: #f8fafc;
    }
    .sig-role {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
      margin-bottom: 8px;
    }
    .sig-img-wrap {
      min-height: 64px;
      display: flex;
      align-items: center;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 6px;
      margin-bottom: 6px;
    }
    .sig-img {
      max-height: 60px;
      max-width: 100%;
      object-fit: contain;
    }
    .sig-caption {
      font-size: 11px;
      color: #475569;
    }
    .legal-note {
      margin-top: 14px;
      font-size: 10.5px;
      color: #94a3b8;
    }
    .audit-cert {
      margin-top: 24px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 14px 16px;
      background: #ffffff;
    }
    .audit-title {
      font-size: 10.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #0f172a;
      margin: 0 0 8px;
    }
    .audit-hash {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 9.5px;
      color: #334155;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 6px 8px;
      word-break: break-all;
      margin-bottom: 10px;
    }
    .audit-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10px;
      color: #475569;
    }
    .audit-table th, .audit-table td {
      text-align: left;
      padding: 5px 6px;
      border-top: 1px solid #f1f5f9;
      vertical-align: top;
    }
    .audit-table th {
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      font-size: 9px;
      letter-spacing: 0.05em;
    }
  </style>
</head>
<body>
  <div class="doc-root">
    <div class="header-bar">
      <div>
        ${opts.businessLogo ? `<img src="${escapeHtml(opts.businessLogo)}" alt="${escapeHtml(company)}" class="studio-logo" />` : ""}
        <h1 class="doc-title">${escapeHtml(title)}</h1>
        <span class="status-pill">${escapeHtml(statusText)}</span>
      </div>
      <div class="meta-block">
        <div class="meta-studio">${escapeHtml(company)}</div>
        ${opts.businessAddress ? `<div style="white-space:pre-line;margin-bottom:6px;">${escapeHtml(opts.businessAddress)}</div>` : ""}
        ${opts.clientName ? `<div><strong>Client:</strong> ${escapeHtml(opts.clientName)}</div>` : ""}
        ${opts.clientEmail ? `<div>${escapeHtml(opts.clientEmail)}</div>` : ""}
        ${opts.serviceType ? `<div><strong>Project:</strong> ${escapeHtml(opts.serviceType)}</div>` : ""}
        ${opts.sentDate ? `<div><strong>Sent:</strong> ${escapeHtml(formatDisplayDate(opts.sentDate))}</div>` : ""}
      </div>
    </div>

    <div class="contract-body">
      ${bodyHtml}
    </div>

    <div class="sig-section avoid-break">
      <div class="sig-heading">Signatures</div>
      <div class="sig-grid">
        ${signerRecords
          .map((rec) => {
            const sigSrc =
              rec.signatureDataUrl ||
              (rec.id === "provider"
                ? opts.providerSignature
                : rec.id === "client_1"
                ? opts.clientSignature
                : null);
            const fallbackPlaceholder =
              rec.id === "provider"
                ? "Authorized studio representative"
                : "Awaiting signature";
            const signedWhen = rec.signedAt
              ? formatDisplayDate(rec.signedAt)
              : rec.id === "client_1" && opts.signedDate && isSigned
              ? formatDisplayDate(opts.signedDate)
              : "";
            return `
        <div class="sig-card">
          <div class="sig-role">${escapeHtml(rec.roleLabel)}</div>
          <div class="sig-img-wrap">
            ${
              sigSrc
                ? `<img src="${escapeHtml(sigSrc)}" alt="${escapeHtml(rec.roleLabel)} signature" class="sig-img" />`
                : `<span style="font-size:12px;color:#94a3b8;font-style:italic;">${escapeHtml(fallbackPlaceholder)}</span>`
            }
          </div>
          <div class="sig-caption">
            <strong>${escapeHtml(rec.name || (rec.id === "provider" ? company : "Client"))}</strong>
            ${rec.initials ? ` · Initials: ${escapeHtml(rec.initials)}` : ""}
            ${signedWhen ? ` • Signed ${escapeHtml(signedWhen)}` : ""}
          </div>
        </div>`;
          })
          .join("")}
      </div>
      <p class="legal-note">
        Digital signatures executed on this document are legally binding under the U.S. ESIGN Act and UETA.
      </p>
      ${
        hasAuditDetails
          ? `
      <div class="audit-cert avoid-break">
        <div class="audit-title">Electronic Signature &amp; Integrity Audit Certificate</div>
        ${
          signersMeta.documentHashSha256
            ? `<div class="audit-hash"><strong>Document SHA-256:</strong> ${escapeHtml(signersMeta.documentHashSha256)}</div>`
            : ""
        }
        <table class="audit-table">
          <thead>
            <tr>
              <th>Signer / Event</th>
              <th>Identity</th>
              <th>Timestamp (UTC)</th>
              <th>IP / Details</th>
            </tr>
          </thead>
          <tbody>
            ${
              signersMeta.auditEvents.length > 0
                ? signersMeta.auditEvents
                    .map(
                      (ev) => `
              <tr>
                <td><strong>${escapeHtml(ev.event.toUpperCase())}</strong>${ev.role ? ` (${escapeHtml(ev.role)})` : ""}</td>
                <td>${escapeHtml(ev.actor)}</td>
                <td>${escapeHtml(ev.timestamp ? new Date(ev.timestamp).toUTCString() : "—")}</td>
                <td>${escapeHtml([ev.ipAddress ? `IP: ${ev.ipAddress}` : "", ev.note || ""].filter(Boolean).join(" · ") || "Verified")}</td>
              </tr>`
                    )
                    .join("")
                : signerRecords
                    .filter((r) => r.status === "signed")
                    .map(
                      (r) => `
              <tr>
                <td><strong>SIGNED</strong> (${escapeHtml(r.roleLabel)})</td>
                <td>${escapeHtml(r.name || "Signer")}${r.email ? ` &lt;${escapeHtml(r.email)}&gt;` : ""}</td>
                <td>${escapeHtml(r.signedAt ? new Date(r.signedAt).toUTCString() : "Recorded")}</td>
                <td>${escapeHtml(r.ipAddress ? `IP: ${r.ipAddress}` : "Verified signature capture")}</td>
              </tr>`
                    )
                    .join("")
            }
          </tbody>
        </table>
      </div>`
          : ""
      }
    </div>
  </div>
</body>
</html>`;

  const filename = sanitizeFileTitle(`${docLabel}-${opts.clientName || title}`);
  return { html, filename };
}

export function printContractPdf(opts: ContractPdfOptions) {
  const { html, filename } = buildContractPdfDocument(opts);
  triggerIsolatedPrint(html, filename);
}

export function buildInvoicePdfDocument(opts: InvoicePdfOptions): {
  html: string;
  filename: string;
} {
  const accent = opts.accentColor || "#0f766e";
  const company = opts.companyName || "Studio Invoice";
  const status = opts.status || "Sent";
  const isPaid = status.toLowerCase() === "paid";
  const isOverdue = status.toLowerCase() === "overdue";
  const invoiceNumStr = opts.invoiceNumber
    ? String(opts.invoiceNumber).startsWith("INV-") || String(opts.invoiceNumber).startsWith("#")
      ? String(opts.invoiceNumber)
      : `INV-${String(opts.invoiceNumber).padStart(4, "0")}`
    : "INV-0001";

  const items: InvoicePdfLineItem[] =
    opts.lineItems && opts.lineItems.length > 0
      ? opts.lineItems
      : [
          {
            description: opts.serviceType || opts.title || "Photography Services",
            quantity: 1,
            price: Number(opts.totalAmount || 0),
          },
        ];

  const computedSubtotal = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.price || 0),
    0
  );
  const displayTotal =
    opts.totalAmount !== undefined && Number(opts.totalAmount) > 0 && opts.lineItems?.length === 0
      ? Number(opts.totalAmount)
      : computedSubtotal;

  const depositEnabled = Boolean(opts.depositEnabled);
  const depositAmount =
    opts.depositAmount !== undefined
      ? Number(opts.depositAmount)
      : depositEnabled
        ? opts.depositType === "percentage"
          ? (displayTotal * Number(opts.depositValue || 0)) / 100
          : Number(opts.depositValue || 0)
        : 0;
  const balanceDue =
    opts.balanceDue !== undefined
      ? Number(opts.balanceDue)
      : Math.max(0, displayTotal - depositAmount);

  const badgeBg = isPaid ? "#dcfce7" : isOverdue ? "#fee2e2" : "#fef3c7";
  const badgeFg = isPaid ? "#15803d" : isOverdue ? "#b91c1c" : "#92400e";

  const rowsHtml = items
    .map(
      (item, idx) => `
      <tr style="background:${idx % 2 === 0 ? "#ffffff" : "#f8fafc"};border-bottom:1px solid #e2e8f0;">
        <td style="padding:11px 14px;color:#1e293b;font-weight:500;">${escapeHtml(item.description || "Service")}</td>
        <td style="padding:11px 14px;text-align:right;color:#475569;">${Number(item.quantity || 1)}</td>
        <td style="padding:11px 14px;text-align:right;color:#475569;">${formatMoney(Number(item.price || 0))}</td>
        <td style="padding:11px 14px;text-align:right;font-weight:700;color:#0f172a;">${formatMoney(
          Number(item.quantity || 1) * Number(item.price || 0)
        )}</td>
      </tr>`
    )
    .join("");

  const paymentMethodsHtml =
    opts.paymentMethods && opts.paymentMethods.length > 0 && !isPaid
      ? `
      <div class="payment-section avoid-break">
        <div class="section-label" style="color:${escapeHtml(accent)};">Payment Options</div>
        <div class="payment-grid">
          ${opts.paymentMethods
            .map(
              (m) => `
            <div class="payment-card">
              <div style="font-size:12px;font-weight:800;color:#0f172a;margin-bottom:4px;">${escapeHtml(m.name)}</div>
              ${m.details ? `<div style="font-size:12px;color:#475569;white-space:pre-line;">${escapeHtml(m.details)}</div>` : ""}
              ${m.qrCode ? `<img src="${escapeHtml(m.qrCode)}" alt="${escapeHtml(m.name)} QR" style="width:74px;height:74px;object-fit:contain;margin-top:8px;display:block;border-radius:4px;" />` : ""}
              ${m.paymentLink ? `<div style="margin-top:6px;font-size:11.5px;color:${escapeHtml(accent)};word-break:break-all;">${escapeHtml(m.paymentLink)}</div>` : ""}
            </div>`
            )
            .join("")}
        </div>
      </div>`
      : "";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(invoiceNumStr)}</title>
  <style>
    ${SHARED_PRINT_CSS}
    .inv-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      padding-bottom: 22px;
      border-bottom: 2px solid ${escapeHtml(accent)};
      margin-bottom: 24px;
    }
    .studio-logo {
      max-height: 60px;
      max-width: 190px;
      object-fit: contain;
      display: block;
      margin-bottom: 10px;
    }
    .inv-wordmark {
      font-size: 28px;
      font-weight: 900;
      letter-spacing: -0.02em;
      color: ${escapeHtml(accent)};
      margin: 0;
      line-height: 1.1;
    }
    .inv-num {
      font-size: 13px;
      font-weight: 700;
      color: #64748b;
      margin-top: 4px;
    }
    .status-pill {
      display: inline-block;
      margin-top: 8px;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      background: ${badgeBg};
      color: ${badgeFg};
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-bottom: 24px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px 18px;
    }
    .meta-label {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
      margin-bottom: 4px;
    }
    .inv-notes {
      margin-bottom: 22px;
      color: #334155;
      font-size: 13px;
      line-height: 1.65;
    }
    .inv-notes p { margin: 0 0 8px; }
    .inv-notes h1, .inv-notes h2 { color: #0f172a; margin: 10px 0 6px; }
    .totals-wrap {
      margin-top: 18px;
      display: flex;
      justify-content: flex-end;
    }
    .totals-box {
      width: 300px;
      border-top: 2px solid ${escapeHtml(accent)};
      padding-top: 10px;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      font-size: 13px;
      color: #475569;
    }
    .totals-grand {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      padding: 10px 12px;
      margin-top: 6px;
      border-radius: 8px;
      background: ${isPaid ? "#dcfce7" : "#f1f5f9"};
      font-weight: 800;
      font-size: 16px;
      color: ${isPaid ? "#15803d" : escapeHtml(accent)};
    }
    .payment-section {
      margin-top: 28px;
      padding-top: 18px;
      border-top: 1.5px solid #e2e8f0;
    }
    .section-label {
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      margin-bottom: 10px;
    }
    .payment-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .payment-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .inv-footer {
      margin-top: 32px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 11px;
      color: #94a3b8;
    }
  </style>
</head>
<body>
  <div class="doc-root">
    <div class="inv-header">
      <div>
        ${opts.businessLogo ? `<img src="${escapeHtml(opts.businessLogo)}" alt="${escapeHtml(company)}" class="studio-logo" />` : ""}
        <h1 class="inv-wordmark">${isPaid ? "RECEIPT" : "INVOICE"}</h1>
        <div class="inv-num">${escapeHtml(invoiceNumStr)}</div>
        <span class="status-pill">${escapeHtml(status)}</span>
      </div>
      <div style="text-align:right;font-size:12.5px;color:#475569;">
        <div style="font-size:15px;font-weight:800;color:#0f172a;margin-bottom:4px;">${escapeHtml(company)}</div>
        ${opts.businessAddress ? `<div style="white-space:pre-line;">${escapeHtml(opts.businessAddress)}</div>` : ""}
      </div>
    </div>

    <div class="meta-grid avoid-break">
      <div>
        <div class="meta-label">Bill To</div>
        <div style="font-size:14px;font-weight:700;color:#0f172a;">${escapeHtml(opts.clientName || "Valued Client")}</div>
        ${opts.clientEmail ? `<div style="font-size:12.5px;color:#475569;">${escapeHtml(opts.clientEmail)}</div>` : ""}
        ${opts.serviceType ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">${escapeHtml(opts.serviceType)}</div>` : ""}
      </div>
      <div style="text-align:right;">
        <div class="meta-label">Invoice Details</div>
        ${opts.issueDate ? `<div style="font-size:12.5px;color:#475569;">Issued: <strong>${escapeHtml(formatDisplayDate(opts.issueDate))}</strong></div>` : ""}
        ${opts.dueDate ? `<div style="font-size:12.5px;color:${isPaid ? "#15803d" : escapeHtml(accent)};margin-top:2px;">Due Date: <strong>${escapeHtml(formatDisplayDate(opts.dueDate))}</strong></div>` : ""}
        ${opts.title && opts.title !== "New Invoice" ? `<div style="font-size:12px;color:#64748b;margin-top:2px;">${escapeHtml(opts.title)}</div>` : ""}
      </div>
    </div>

    ${opts.bodyHtml ? `<div class="inv-notes">${opts.bodyHtml}</div>` : ""}

    <table>
      <thead>
        <tr style="background:${escapeHtml(accent)};color:#ffffff;">
          <th style="padding:11px 14px;text-align:left;font-size:11.5px;text-transform:uppercase;letter-spacing:0.05em;">Description</th>
          <th style="padding:11px 14px;text-align:right;font-size:11.5px;text-transform:uppercase;letter-spacing:0.05em;">Qty</th>
          <th style="padding:11px 14px;text-align:right;font-size:11.5px;text-transform:uppercase;letter-spacing:0.05em;">Unit Price</th>
          <th style="padding:11px 14px;text-align:right;font-size:11.5px;text-transform:uppercase;letter-spacing:0.05em;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="totals-wrap avoid-break">
      <div class="totals-box">
        <div class="totals-row">
          <span>Subtotal</span>
          <strong style="color:#0f172a;">${formatMoney(displayTotal)}</strong>
        </div>
        ${
          depositEnabled && !isPaid
            ? `
          <div class="totals-row" style="color:${escapeHtml(accent)};font-weight:700;">
            <span>Deposit Due Now${opts.depositType === "percentage" ? ` (${opts.depositValue}%)` : ""}</span>
            <span>${formatMoney(depositAmount)}</span>
          </div>
          <div class="totals-row">
            <span>Balance Remaining</span>
            <span>${formatMoney(balanceDue)}</span>
          </div>`
            : ""
        }
        <div class="totals-grand">
          <span>${isPaid ? "AMOUNT PAID" : depositEnabled ? "DUE NOW" : "TOTAL DUE"}</span>
          <span>${formatMoney(isPaid ? displayTotal : depositEnabled ? depositAmount : displayTotal)}</span>
        </div>
      </div>
    </div>

    ${paymentMethodsHtml}

    <div class="inv-footer">
      Thank you for your business — ${escapeHtml(company)}
    </div>
  </div>
</body>
</html>`;

  const filename = sanitizeFileTitle(`${invoiceNumStr}-${opts.clientName || company}`);
  return { html, filename };
}

export function printInvoicePdf(opts: InvoicePdfOptions) {
  const { html, filename } = buildInvoicePdfDocument(opts);
  triggerIsolatedPrint(html, filename);
}
