"use client";

import { useEffect, useState, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import {
  Plus,
  Users,
  Download,
  Trash2,
  Search,
  X,
  UserPlus,
  LayoutGrid,
  Megaphone,
  Inbox,
  Zap,
  Check,
  Copy,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import MarketingPopupsPanel, {
  type MarketingPopupRecord,
} from "@/components/marketing/MarketingPopupsPanel";
import MarketingCampaignsPanel, {
  type MarketingCampaignRecord,
} from "@/components/marketing/MarketingCampaignsPanel";

type Tab = "campaigns" | "popups" | "subscribers";

interface Subscriber {
  id: number;
  email: string;
  first_name?: string;
  last_name?: string;
  source?: string;
  status?: string;
  subscribed_at: string;
  tags?: string[];
}

export default function MarketingDashboard() {
  const [activeTab, setActiveTab] = useState<Tab>("campaigns");
  const [campaigns, setCampaigns] = useState<MarketingCampaignRecord[]>([]);
  const [popups, setPopups] = useState<MarketingPopupRecord[]>([]);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [customDomain, setCustomDomain] = useState("");
  const [userId, setUserId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [subSearch, setSubSearch] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    email: "",
    first_name: "",
    last_name: "",
  });
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState("");
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [embedCopied, setEmbedCopied] = useState(false);
  const [togglingPopupId, setTogglingPopupId] = useState<string | null>(null);
  const [deletingPopupId, setDeletingPopupId] = useState<string | null>(null);

  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const syncTabFromUrl = () => {
    if (typeof window === "undefined") return;
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (
      tabParam === "popups" ||
      tabParam === "subscribers" ||
      tabParam === "campaigns"
    ) {
      setActiveTab(tabParam);
    } else {
      setActiveTab("campaigns");
    }
  };

  useEffect(() => {
    const syncFromEvent = (ev?: Event) => {
      const customSearch = (ev as CustomEvent<{ search?: string }> | undefined)?.detail?.search;
      const searchStr =
        typeof customSearch === "string"
          ? customSearch
          : typeof window !== "undefined"
            ? window.location.search
            : "";
      const tabParam = new URLSearchParams(searchStr).get("tab");
      if (
        tabParam === "popups" ||
        tabParam === "subscribers" ||
        tabParam === "campaigns"
      ) {
        setActiveTab(tabParam);
      } else {
        setActiveTab("campaigns");
      }
    };
    syncTabFromUrl();
    fetchAll();
    window.addEventListener("popstate", syncTabFromUrl);
    window.addEventListener("clover:nav-search", syncFromEvent);
    return () => {
      window.removeEventListener("popstate", syncTabFromUrl);
      window.removeEventListener("clover:nav-search", syncFromEvent);
    };
  }, []);

  const handleTabChange = (nextTab: Tab) => {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const nextUrl =
        nextTab === "campaigns"
          ? "/dashboard/marketing"
          : `/dashboard/marketing?tab=${nextTab}`;
      window.history.replaceState(null, "", nextUrl);
      window.dispatchEvent(new Event("clover:nav-search"));
    }
  };

  const fetchAll = async () => {
    setIsLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }
    setUserId(user.id);

    const [campaignRes, popupRes, settingsRes, subRes] = await Promise.all([
      supabase
        .from("Marketing_Campaigns")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("Marketing_Popups")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      fetch("/api/settings")
        .then((r) => r.json())
        .catch(() => ({ success: false })),
      fetch("/api/newsletter-subscribers")
        .then((r) => r.json())
        .catch(() => ({ success: false })),
    ]);

    if (!campaignRes.error && campaignRes.data) setCampaigns(campaignRes.data);
    if (!popupRes.error && popupRes.data) setPopups(popupRes.data);
    if (settingsRes.success && settingsRes.config?.customDomain) {
      setCustomDomain(settingsRes.config.customDomain);
    }
    if (subRes.success) setSubscribers(subRes.subscribers || []);
    setIsLoading(false);
  };

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3200);
  };

  // ── Popup Active / Pause Toggle ─────────────────────────────────────────────
  const handleTogglePopupActive = async (popup: MarketingPopupRecord) => {
    setTogglingPopupId(popup.id);
    const nextActive = !popup.active;
    try {
      const { error } = await supabase
        .from("Marketing_Popups")
        .update({ active: nextActive })
        .eq("id", popup.id);
      if (error) throw error;
      setPopups((prev) =>
        prev.map((p) => (p.id === popup.id ? { ...p, active: nextActive } : p))
      );
      showToast(
        nextActive
          ? `"${popup.internal_name}" is now Active`
          : `"${popup.internal_name}" paused`
      );
    } catch {
      showToast("Failed to update popup status.", false);
    } finally {
      setTogglingPopupId(null);
    }
  };

  // ── Delete Popup ────────────────────────────────────────────────────────────
  const handleDeletePopup = async (popup: MarketingPopupRecord) => {
    if (
      !confirm(
        `Delete "${popup.internal_name}"? Any website still embedding this script will stop showing the popup.`
      )
    ) {
      return;
    }
    setDeletingPopupId(popup.id);
    try {
      const { error } = await supabase
        .from("Marketing_Popups")
        .delete()
        .eq("id", popup.id);
      if (error) throw error;
      setPopups((prev) => prev.filter((p) => p.id !== popup.id));
      showToast(`Deleted "${popup.internal_name}"`);
    } catch {
      showToast("Failed to delete popup.", false);
    } finally {
      setDeletingPopupId(null);
    }
  };

  // ── Add subscriber ──────────────────────────────────────────────────────────
  const handleAddSubscriber = async () => {
    setAddError("");
    if (!addForm.email || !addForm.email.includes("@")) {
      setAddError("Please enter a valid email address.");
      return;
    }
    setAddLoading(true);
    const res = await fetch("/api/newsletter-subscribers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...addForm, source: "manual" }),
    }).then((r) => r.json());
    setAddLoading(false);
    if (res.success) {
      setSubscribers((prev) => [
        res.subscriber,
        ...prev.filter((s) => s.id !== res.subscriber.id),
      ]);
      setAddForm({ email: "", first_name: "", last_name: "" });
      setShowAddModal(false);
      showToast("Subscriber added!");
    } else {
      setAddError(res.error || "Failed to add subscriber.");
    }
  };

  // ── Delete subscriber ───────────────────────────────────────────────────────
  const handleDelete = async (id: number) => {
    if (!confirm("Remove this subscriber?")) return;
    const res = await fetch("/api/newsletter-subscribers", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).then((r) => r.json());
    if (res.success) {
      setSubscribers((prev) => prev.filter((s) => s.id !== id));
      showToast("Subscriber removed.");
    }
  };

  // ── Export CSV ──────────────────────────────────────────────────────────────
  const exportCSV = () => {
    const header = "Email,First Name,Last Name,Source,Status,Subscribed At";
    const rows = subscribers.map((s) =>
      [
        s.email,
        s.first_name || "",
        s.last_name || "",
        s.source || "manual",
        s.status || "active",
        new Date(s.subscribed_at).toLocaleDateString(),
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "newsletter-subscribers.csv";
    a.click();
  };

  const filteredSubs = subscribers.filter(
    (s) =>
      !subSearch ||
      `${s.email} ${s.first_name ?? ""} ${s.last_name ?? ""}`
        .toLowerCase()
        .includes(subSearch.toLowerCase())
  );

  const siteBaseUrl = customDomain
    ? customDomain.startsWith("http")
      ? customDomain
      : `https://${customDomain}`
    : typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_SITE_URL || "https://clover-crm.vercel.app";

  const activePopupCount = popups.filter((p) => p.active).length;
  const draftCampaignCount = campaigns.filter((c) => c.status === "Draft").length;

  const sourceBadgeClass: Record<string, string> = {
    manual: "bg-blue-50 text-blue-700 border-blue-200",
    popup: "bg-violet-50 text-violet-700 border-violet-200",
    form: "bg-emerald-50 text-emerald-700 border-emerald-200",
    import: "bg-amber-50 text-amber-800 border-amber-200",
  };

  return (
    <div className="max-w-[1200px] mx-auto pb-16 animate-fade-in overflow-x-clip">
      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            className={`fixed top-5 right-5 z-[9999] px-4 py-2.5 rounded-xl text-white font-semibold text-xs sm:text-sm shadow-lg flex items-center gap-2 ${
              toast.ok ? "bg-emerald-600" : "bg-red-600"
            }`}
          >
            <span>{toast.ok ? "✓" : "✕"}</span>
            <span>{toast.msg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Subscriber Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Add subscriber"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowAddModal(false);
            }}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="modal-box max-w-[460px] w-full p-6"
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-extrabold text-slate-900 m-0">
                  Add Subscriber
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  aria-label="Close modal"
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {addError && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {addError}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    placeholder="jane@example.com"
                    value={addForm.email}
                    onChange={(e) =>
                      setAddForm((f) => ({ ...f, email: e.target.value }))
                    }
                    onKeyDown={(e) => e.key === "Enter" && handleAddSubscriber()}
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      First Name
                    </label>
                    <input
                      placeholder="Jane"
                      value={addForm.first_name}
                      onChange={(e) =>
                        setAddForm((f) => ({ ...f, first_name: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Last Name
                    </label>
                    <input
                      placeholder="Doe"
                      value={addForm.last_name}
                      onChange={(e) =>
                        setAddForm((f) => ({ ...f, last_name: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn btn-outline !py-2 !px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAddSubscriber}
                  disabled={addLoading}
                  className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <UserPlus size={14} /> {addLoading ? "Adding…" : "Add Subscriber"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header + Studio Workflow Shortcuts + Primary CTA */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
        <div className="min-w-0">
          <h1 className="page-title !mb-1">Marketing</h1>
          <p className="page-subtitle !mb-0">
            Email campaigns, lead capture popups, and newsletter subscribers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/dashboard/contacts"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <Users size={14} /> Contacts
          </Link>
          <Link
            href="/dashboard/hub"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <Inbox size={14} /> Inbox &amp; Hub
          </Link>
          <Link
            href="/dashboard/automations"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <Zap size={14} /> Automations
          </Link>

          {activeTab === "campaigns" && (
            <Link
              href="/dashboard/marketing/new"
              className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5"
            >
              <Plus size={15} /> New Campaign
            </Link>
          )}
          {activeTab === "popups" && (
            <Link
              href="/dashboard/marketing/popups/new"
              className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5"
            >
              <Plus size={15} /> New Popup
            </Link>
          )}
          {activeTab === "subscribers" && (
            <>
              {subscribers.length > 0 && (
                <button
                  type="button"
                  onClick={exportCSV}
                  className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
                >
                  <Download size={14} /> Export CSV
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5"
              >
                <UserPlus size={15} /> Add Subscriber
              </button>
            </>
          )}
        </div>
      </div>

      {/* Marketing Section Tabs with Live Count & Status Cues */}
      <div
        role="tablist"
        aria-label="Marketing sections"
        className="tabs-scroll border-b border-slate-200 mb-6 gap-5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "campaigns"}
          onClick={() => handleTabChange("campaigns")}
          className={`inline-flex items-center gap-2 pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer bg-transparent border-t-0 border-x-0 whitespace-nowrap ${
            activeTab === "campaigns"
              ? "border-teal-700 text-teal-800"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Megaphone size={15} />
          <span>Email Campaigns</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums leading-none ${
              activeTab === "campaigns"
                ? "bg-teal-50 text-teal-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {campaigns.length}
          </span>
          {draftCampaignCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold leading-none">
              {draftCampaignCount} draft
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "popups"}
          onClick={() => handleTabChange("popups")}
          className={`inline-flex items-center gap-2 pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer bg-transparent border-t-0 border-x-0 whitespace-nowrap ${
            activeTab === "popups"
              ? "border-teal-700 text-teal-800"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <LayoutGrid size={15} />
          <span>Website Popups</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums leading-none ${
              activeTab === "popups"
                ? "bg-teal-50 text-teal-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {popups.length}
          </span>
          {activePopupCount > 0 && (
            <span className="w-2 h-2 rounded-full bg-emerald-500" title={`${activePopupCount} active`} />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "subscribers"}
          onClick={() => handleTabChange("subscribers")}
          className={`inline-flex items-center gap-2 pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer bg-transparent border-t-0 border-x-0 whitespace-nowrap ${
            activeTab === "subscribers"
              ? "border-teal-700 text-teal-800"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Users size={15} />
          <span>Newsletter</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums leading-none ${
              activeTab === "subscribers"
                ? "bg-teal-700 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {subscribers.length}
          </span>
        </button>
      </div>

      {/* Main Tab Content */}
      {isLoading ? (
        <div className="space-y-4 animate-pulse">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="crm-card h-24 bg-slate-100" />
            ))}
          </div>
          <div className="crm-card h-44 bg-slate-100" />
          <div className="crm-card h-44 bg-slate-100" />
        </div>
      ) : activeTab === "campaigns" ? (
        <MarketingCampaignsPanel
          campaigns={campaigns}
          subscriberCount={subscribers.length}
          onOpenNewsletterTab={() => handleTabChange("subscribers")}
        />
      ) : activeTab === "popups" ? (
        <MarketingPopupsPanel
          popups={popups}
          siteBaseUrl={siteBaseUrl}
          togglingId={togglingPopupId}
          deletingId={deletingPopupId}
          onToggleActive={handleTogglePopupActive}
          onDeletePopup={handleDeletePopup}
          onCopySuccess={(msg) => showToast(msg, true)}
        />
      ) : (
        /* Newsletter Subscribers Tab */
        <div className="space-y-5">
          {userId && (() => {
            const snippet = `<script src="${siteBaseUrl}/api/newsletter-widget/${userId}"></script>`;
            return (
              <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-teal-300 m-0">
                      Website Footer Widget
                    </p>
                    <p className="text-xs text-slate-300 mt-0.5 mb-0">
                      Paste this script into your website HTML where you want the newsletter signup form to appear.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(snippet);
                      setEmbedCopied(true);
                      showToast("Newsletter embed script copied!");
                      setTimeout(() => setEmbedCopied(false), 2500);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors shrink-0 ${
                      embedCopied
                        ? "bg-emerald-600 text-white"
                        : "bg-white/15 hover:bg-white/25 text-white"
                    }`}
                  >
                    {embedCopied ? <Check size={13} /> : <Copy size={13} />}
                    {embedCopied ? "Copied!" : "Copy Code"}
                  </button>
                </div>
                <div
                  onClick={() => {
                    navigator.clipboard.writeText(snippet);
                    setEmbedCopied(true);
                    showToast("Newsletter embed script copied!");
                    setTimeout(() => setEmbedCopied(false), 2500);
                  }}
                  title="Click to copy"
                  className="bg-black/30 rounded-xl px-3.5 py-2.5 font-mono text-xs text-cyan-200 break-all cursor-pointer"
                >
                  {snippet}
                </div>
              </div>
            );
          })()}

          {/* Subscriber Stats Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                label: "Total Subscribers",
                value: subscribers.length,
                colorClass: "text-slate-900",
              },
              {
                label: "Active",
                value: subscribers.filter((s) => s.status !== "unsubscribed").length,
                colorClass: "text-emerald-700",
              },
              {
                label: "From Popups",
                value: subscribers.filter(
                  (s) =>
                    s.source === "popup" ||
                    String(s.source || "").toLowerCase().startsWith("popup:")
                ).length,
                colorClass: "text-violet-700",
              },
              {
                label: "Added Manually",
                value: subscribers.filter((s) => s.source === "manual").length,
                colorClass: "text-amber-700",
              },
            ].map((stat) => (
              <div key={stat.label} className="crm-card p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0">
                  {stat.label}
                </p>
                <p
                  className={`text-2xl font-extrabold tabular-nums mt-1 mb-0 ${stat.colorClass}`}
                >
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          {/* Search Bar */}
          {subscribers.length > 0 && (
            <div className="relative max-w-sm">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                placeholder="Search by name or email…"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
              />
            </div>
          )}

          {/* Subscribers Empty State or Responsive Table */}
          {subscribers.length === 0 ? (
            <div className="crm-card border-dashed border-2 border-slate-300 bg-slate-50/60 p-10 sm:p-14 text-center">
              <Users size={40} className="mx-auto mb-3 text-slate-300" />
              <h3 className="text-lg font-extrabold text-slate-900 mb-1">
                No subscribers yet
              </h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
                Manually add subscribers or embed a website popup to grow your studio newsletter list automatically.
              </p>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="btn btn-primary inline-flex items-center gap-2"
              >
                <UserPlus size={16} /> Add Your First Subscriber
              </button>
            </div>
          ) : filteredSubs.length === 0 ? (
            <div className="crm-card p-8 text-center text-sm text-slate-500">
              No subscribers match &ldquo;{subSearch}&rdquo;
            </div>
          ) : (
            <div className="crm-card overflow-hidden">
              <div
                className="table-wrapper"
                tabIndex={0}
                role="region"
                aria-label="Newsletter subscribers"
              >
                <table className="w-full border-collapse text-left min-w-[620px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4">Joined</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSubs.map((s) => {
                      const srcKey = String(s.source || "manual").toLowerCase().startsWith("popup")
                        ? "popup"
                        : String(s.source || "manual").toLowerCase();
                      const badgeStyle =
                        sourceBadgeClass[srcKey] ||
                        "bg-slate-100 text-slate-700 border-slate-200";
                      return (
                        <tr
                          key={s.id}
                          className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-3 px-4 text-sm font-medium text-slate-900">
                            {s.email}
                          </td>
                          <td className="py-3 px-4 text-sm text-slate-600">
                            {s.first_name || s.last_name ? (
                              `${s.first_name ?? ""} ${s.last_name ?? ""}`.trim()
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeStyle}`}
                            >
                              {s.source ?? "manual"}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                            {new Date(s.subscribed_at).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleDelete(s.id)}
                              aria-label={`Remove ${s.email}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
