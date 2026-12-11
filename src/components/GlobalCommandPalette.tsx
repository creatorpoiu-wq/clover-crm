"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  User,
  Kanban,
  Image as ImageIcon,
  FileText,
  ArrowRight,
  Zap,
  BarChart3,
  ShoppingBag,
  Calendar,
  Inbox,
  DollarSign,
} from "lucide-react";

interface SearchResultItem {
  id: string;
  category: "Contact" | "Project" | "Gallery" | "Template" | "Jump";
  title: string;
  subtitle: string;
  href: string;
}

const QUICK_JUMPS: SearchResultItem[] = [
  { id: "j-hub", category: "Jump", title: "Inbox & Hub", subtitle: "Messages & AI drafts", href: "/dashboard/hub" },
  { id: "j-pipeline", category: "Jump", title: "Projects Pipeline", subtitle: "Kanban & bookings", href: "/dashboard/pipeline" },
  { id: "j-contacts", category: "Jump", title: "Contacts Directory", subtitle: "Leads & clients", href: "/dashboard/contacts" },
  { id: "j-proposals", category: "Jump", title: "New Wedding Proposal", subtitle: "Build & send custom proposal", href: "/dashboard/proposals" },
  { id: "j-galleries", category: "Jump", title: "Client Galleries", subtitle: "Upload, proof & deliver", href: "/dashboard/galleries" },
  { id: "j-store", category: "Jump", title: "Print Store & Orders", subtitle: "Products, margins & orders", href: "/dashboard/store" },
  { id: "j-finance", category: "Jump", title: "Finance & Split Invoices", subtitle: "Schedules, invoices & expenses", href: "/dashboard/finance" },
  { id: "j-automations", category: "Jump", title: "Automations", subtitle: "Studio workflow rules", href: "/dashboard/automations" },
  { id: "j-reports", category: "Jump", title: "Reports & P&L Analytics", subtitle: "Revenue, expenses & ROI", href: "/dashboard/reports" },
  { id: "j-calendar", category: "Jump", title: "Calendar & Availability", subtitle: "Events & blocked dates", href: "/dashboard/calendar" },
];

export default function GlobalCommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery("");
      setResults([]);
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.results)) {
          setResults(data.results);
          setActiveIndex(0);
        }
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, open]);

  const filteredJumps = query.trim()
    ? QUICK_JUMPS.filter(
        (j) =>
          j.title.toLowerCase().includes(query.trim().toLowerCase()) ||
          j.subtitle.toLowerCase().includes(query.trim().toLowerCase())
      )
    : QUICK_JUMPS;

  const displayedItems = [...results, ...filteredJumps].slice(0, 12);

  const navigateTo = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (displayedItems.length > 0 ? (prev + 1) % displayedItems.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        displayedItems.length > 0 ? (prev - 1 + displayedItems.length) % displayedItems.length : 0
      );
    } else if (e.key === "Enter" && displayedItems[activeIndex]) {
      e.preventDefault();
      navigateTo(displayedItems[activeIndex].href);
    }
  };

  const renderIcon = (item: SearchResultItem) => {
    if (item.category === "Contact") return <User size={15} className="text-teal-700" />;
    if (item.category === "Project") return <Kanban size={15} className="text-indigo-600" />;
    if (item.category === "Gallery") return <ImageIcon size={15} className="text-amber-600" />;
    if (item.category === "Template") return <FileText size={15} className="text-slate-600" />;
    if (item.id === "j-hub") return <Inbox size={15} className="text-slate-500" />;
    if (item.id === "j-store") return <ShoppingBag size={15} className="text-slate-500" />;
    if (item.id === "j-finance") return <DollarSign size={15} className="text-slate-500" />;
    if (item.id === "j-automations") return <Zap size={15} className="text-slate-500" />;
    if (item.id === "j-reports") return <BarChart3 size={15} className="text-slate-500" />;
    if (item.id === "j-calendar") return <Calendar size={15} className="text-slate-500" />;
    return <ArrowRight size={15} className="text-slate-500" />;
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Quick search (Command K)"
        className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-800 text-xs font-medium cursor-pointer transition-colors"
      >
        <Search size={14} aria-hidden="true" />
        <span className="hidden sm:inline">Quick search...</span>
        <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-400">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[1200] bg-slate-900/45 backdrop-blur-xs flex items-start justify-center pt-[10vh] px-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden">
            <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-200">
              <Search size={17} className="text-slate-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search clients, projects, galleries, or jump to a page..."
                className="flex-1 bg-transparent border-0 outline-none text-sm text-slate-900 placeholder:text-slate-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-slate-400 hover:text-slate-700 bg-transparent border-0 cursor-pointer p-1"
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-500 border-0 cursor-pointer"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2">
              {loading && (
                <div className="px-3 py-4 text-xs text-slate-400 text-center">
                  Searching studio records...
                </div>
              )}

              {!loading && displayedItems.length === 0 ? (
                <div className="px-3 py-8 text-xs text-slate-500 text-center">
                  No matching clients, projects, galleries, or pages found.
                </div>
              ) : (
                <div className="space-y-0.5">
                  {displayedItems.map((item, idx) => {
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => navigateTo(item.href)}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left border-0 cursor-pointer transition-colors ${
                          active ? "bg-teal-50 text-teal-950" : "bg-transparent hover:bg-slate-50 text-slate-800"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                            {renderIcon(item)}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{item.title}</div>
                            <div className="text-xs text-slate-500 truncate">{item.subtitle}</div>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 shrink-0">
                          {item.category}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
              <span>↑↓ navigate • ↵ open • esc close</span>
              <span>Clover Quick Search</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
