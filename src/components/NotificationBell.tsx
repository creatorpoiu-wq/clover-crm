"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import {
  Bell,
  X,
  Mail,
  DollarSign,
  CheckCircle,
  ClipboardList,
  Calendar,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";

function timeAgo(dateStr: string) {
  const ts = new Date(dateStr).getTime();
  if (Number.isNaN(ts)) return "";
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hrs < 24) return `${hrs}h ago`;
  return `${days}d ago`;
}

const iconMap: Record<string, React.ReactNode> = {
  mail: <Mail size={15} />,
  form: <ClipboardList size={15} />,
  check: <CheckCircle size={15} />,
  dollar: <DollarSign size={15} />,
  calendar: <Calendar size={15} />,
  alert: <AlertTriangle size={15} />,
  bell: <Bell size={15} />,
};

const colorMap: Record<string, string> = {
  email: "#2563eb",
  form: "#7c3aed",
  contract: "#0f766e",
  proposal: "#0f766e",
  payment: "#16a34a",
  overdue: "#dc2626",
  booking: "#d97706",
  alert: "#0f766e",
};

type FilterTab = "all" | "messages" | "bookings" | "alerts";

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [localDismissed, setLocalDismissed] = useState<Set<string>>(new Set());
  const ref = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      const data = await res.json();
      if (data.success) setNotifications(data.notifications || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 90000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const activeNotifications = useMemo(
    () => notifications.filter((n) => !localDismissed.has(n.id)),
    [notifications, localDismissed]
  );

  const filtered = useMemo(() => {
    if (filterTab === "all") return activeNotifications;
    return activeNotifications.filter((n) => n.category === filterTab);
  }, [activeNotifications, filterTab]);

  const unreadCount = activeNotifications.length;

  const dismiss = (id: string) => {
    setLocalDismissed((prev) => new Set(prev).add(id));
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  };

  const dismissAll = () => {
    const allIds = activeNotifications.map((n) => n.id);
    if (allIds.length === 0) return;
    setLocalDismissed((prev) => new Set([...prev, ...allIds]));
    setNotifications([]);
    fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: allIds, markAllRead: true }),
    }).catch(() => {});
  };

  return (
    <div ref={ref} className="relative z-50">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) fetchNotifications();
        }}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : "Notifications"
        }
        aria-expanded={open}
        className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 bg-transparent border-0 cursor-pointer transition-colors"
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center leading-none ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications panel"
          className="absolute top-[calc(100%+8px)] right-0 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
          style={{ width: "min(390px, calc(100dvw - 24px))" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[11px] font-bold tabular-nums">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={fetchNotifications}
                disabled={loading}
                aria-label="Refresh notifications"
                title="Refresh notifications"
                className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
              >
                <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={dismissAll}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 bg-transparent border-0 cursor-pointer px-1"
                >
                  Clear all
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Filter pills */}
          {unreadCount > 0 && (
            <div className="flex items-center gap-1 px-3 py-2 bg-slate-50/70 border-b border-slate-100 overflow-x-auto">
              {[
                { id: "all" as const, label: "All" },
                { id: "messages" as const, label: "Messages" },
                { id: "bookings" as const, label: "Bookings & Pay" },
                { id: "alerts" as const, label: "Studio" },
              ].map((t) => {
                const count =
                  t.id === "all"
                    ? activeNotifications.length
                    : activeNotifications.filter((n) => n.category === t.id).length;
                if (t.id !== "all" && count === 0) return null;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFilterTab(t.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border-0 cursor-pointer whitespace-nowrap transition-colors ${
                      filterTab === t.id
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {t.label} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {/* List */}
          <div className="max-h-[min(420px,65dvh)] overflow-y-auto divide-y divide-slate-100">
            {loading && filtered.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                Loading notifications...
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-500">
                <Bell size={26} className="mx-auto mb-2.5 opacity-30" />
                <div className="text-sm font-semibold text-slate-700">
                  All caught up
                </div>
                <div className="text-xs mt-1">No new notifications</div>
              </div>
            ) : (
              filtered.map((n) => {
                const color = colorMap[n.type] || "#0f766e";
                return (
                  <div
                    key={n.id}
                    className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                  >
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: `${color}15`, color }}
                    >
                      {iconMap[n.icon] || <Bell size={14} />}
                    </div>
                    <Link
                      href={n.href || "/dashboard"}
                      onClick={() => {
                        dismiss(n.id);
                        setOpen(false);
                      }}
                      className="flex-1 min-w-0"
                    >
                      <div className="text-[13px] font-semibold text-slate-900 truncate">
                        {n.title}
                      </div>
                      <div className="text-xs text-slate-500 leading-snug mt-0.5 line-clamp-2">
                        {n.subtitle}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {timeAgo(n.time)}
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => dismiss(n.id)}
                      aria-label="Dismiss notification"
                      className="inline-flex items-center justify-center w-6 h-6 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 bg-transparent border-0 cursor-pointer shrink-0"
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
