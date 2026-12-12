"use client";

import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, Laptop, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";

export default function MacWidgetSettingsCard() {
  const [loading, setLoading] = useState(true);
  const [hasToken, setHasToken] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [freshToken, setFreshToken] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);

  const baseUrl =
    typeof window !== "undefined" ? window.location.origin : "https://your-clover-domain.com";

  useEffect(() => {
    fetch("/api/widget/token", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setHasToken(Boolean(d.hasToken));
          setHint(d.hint || null);
          setCreatedAt(d.createdAt || null);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const copyText = (value: string, label: string) => {
    navigator.clipboard.writeText(value);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleGenerate = async () => {
    if (
      hasToken &&
      !confirm("Generate a new macOS widget token? Your previous widget token will stop working immediately.")
    ) {
      return;
    }
    setWorking(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/widget/token", { method: "POST" });
      const data = await res.json();
      if (data.success && data.token) {
        setFreshToken(data.token);
        setHasToken(true);
        setHint(data.hint);
        setCreatedAt(data.createdAt);
      }
    } finally {
      setWorking(false);
    }
  };

  const handleRevoke = async () => {
    if (!confirm("Revoke your macOS desktop widget token?")) return;
    setWorking(true);
    try {
      const res = await fetch("/api/widget/token", { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        setHasToken(false);
        setHint(null);
        setCreatedAt(null);
        setFreshToken(null);
        setTestResult(null);
      }
    } finally {
      setWorking(false);
    }
  };

  const handleTestEndpoint = async () => {
    setWorking(true);
    setTestResult(null);
    try {
      const headers: Record<string, string> = {};
      if (freshToken) {
        headers["Authorization"] = `Bearer ${freshToken}`;
      }
      const res = await fetch("/api/widget/summary", { headers, cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestResult(
          `Connected! ${data.pendingInquiries?.totalCount || 0} pending inquiries • ${data.calendar?.upcomingCount || 0} upcoming events • ${data.notifications?.unreadCount || 0} unread notifications.`
        );
      } else {
        setTestResult(`Error: ${data.error || res.statusText}`);
      }
    } catch {
      setTestResult("Network error testing widget endpoint.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="glass-panel" style={{ padding: "2rem" }}>
      <div className="flex items-center gap-2 section-header">
        <Laptop size={20} className="text-[var(--primary)]" />
        <h2>macOS Desktop Widget</h2>
      </div>

      <p className="text-sm text-slate-500 mb-4 leading-relaxed">
        Connect the native macOS Clover Desktop Widget (<code>WidgetKit</code>) to see your{" "}
        <strong>Pending Inquiries</strong>, <strong>Upcoming Calendar</strong>, and{" "}
        <strong>Notifications</strong> right on your Mac desktop.
      </p>

      {/* Status pill */}
      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 mb-4 text-xs font-semibold text-slate-700">
        <ShieldCheck
          size={16}
          className={hasToken ? "text-emerald-600 shrink-0" : "text-slate-400 shrink-0"}
        />
        {loading ? (
          <span>Checking widget token status...</span>
        ) : hasToken ? (
          <span>
            Active read-only token ending in <code className="font-mono">••••{hint}</code>
            {createdAt ? ` • created ${new Date(createdAt).toLocaleDateString()}` : ""}
          </span>
        ) : (
          <span>No widget token generated yet</span>
        )}
      </div>

      {/* Base URL helper */}
      <div className="mb-4">
        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
          Clover Base URL (paste into macOS Widget App)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            readOnly
            value={baseUrl}
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-700"
          />
          <button
            type="button"
            onClick={() => copyText(baseUrl, "url")}
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            {copiedField === "url" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            {copiedField === "url" ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {/* Newly generated token banner (shown once) */}
      {freshToken && (
        <div className="mb-4 p-3.5 rounded-xl bg-teal-50 border border-teal-200 space-y-2">
          <div className="text-xs font-bold text-teal-900">
            Save this widget token now — for your security, it will only be shown once:
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={freshToken}
              className="flex-1 rounded-lg border border-teal-200 bg-white px-3 py-2 text-xs font-mono text-slate-900"
            />
            <button
              type="button"
              onClick={() => copyText(freshToken, "token")}
              className="btn btn-primary !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
            >
              {copiedField === "token" ? <Check size={14} /> : <Copy size={14} />}
              {copiedField === "token" ? "Copied!" : "Copy Token"}
            </button>
          </div>
        </div>
      )}

      {testResult && (
        <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700">
          {testResult}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={working}
          onClick={handleGenerate}
          className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5"
        >
          <KeyRound size={14} />
          {hasToken ? "Rotate Widget Token" : "Generate Widget Token"}
        </button>

        <button
          type="button"
          disabled={working}
          onClick={handleTestEndpoint}
          className="btn btn-outline !py-2 !px-3.5 text-xs inline-flex items-center gap-1.5"
        >
          <RefreshCw size={14} /> Test Summary Feed
        </button>

        {hasToken && (
          <button
            type="button"
            disabled={working}
            onClick={handleRevoke}
            className="btn btn-outline !py-2 !px-3 text-xs text-red-600 border-red-200 hover:bg-red-50 inline-flex items-center gap-1.5"
          >
            <Trash2 size={14} /> Revoke
          </button>
        )}
      </div>
    </div>
  );
}
