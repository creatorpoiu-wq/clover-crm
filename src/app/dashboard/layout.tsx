"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  LayoutDashboard,
  Kanban,
  Calendar,
  Inbox,
  MoreHorizontal,
} from "lucide-react";
import Sidebar from "@/components/Sidebar";
import NotificationBell from "@/components/NotificationBell";
import GlobalCommandPalette from "@/components/GlobalCommandPalette";

const PAGE_TITLES: { prefix: string; title: string }[] = [
  { prefix: "/dashboard/pipeline", title: "Projects" },
  { prefix: "/dashboard/contacts", title: "Contacts" },
  { prefix: "/dashboard/calendar", title: "Calendar" },
  { prefix: "/dashboard/hub", title: "Inbox & Hub" },
  { prefix: "/dashboard/finance", title: "Finance" },
  { prefix: "/dashboard/galleries", title: "Galleries" },
  { prefix: "/dashboard/store", title: "Print Store" },
  { prefix: "/dashboard/forms", title: "Forms" },
  { prefix: "/dashboard/marketing", title: "Marketing" },
  { prefix: "/dashboard/bookings", title: "Booking Submissions" },
  { prefix: "/dashboard/proposals", title: "Proposals" },
  { prefix: "/dashboard/services", title: "Services & Packages" },
  { prefix: "/dashboard/packages", title: "Packages" },
  { prefix: "/dashboard/portrait-settings", title: "Portrait Funnel" },
  { prefix: "/dashboard/booking", title: "Wedding Funnel" },
  { prefix: "/dashboard/questionnaire", title: "Questionnaires" },
  { prefix: "/dashboard/templates", title: "Templates" },
  { prefix: "/dashboard/email-settings", title: "Email Design" },
  { prefix: "/dashboard/agents", title: "AI Team" },
  { prefix: "/dashboard/meetings", title: "Meetings" },
  { prefix: "/dashboard/automations", title: "Automations" },
  { prefix: "/dashboard/reports", title: "Reports" },
  { prefix: "/dashboard/settings/scheduling", title: "Availability" },
  { prefix: "/dashboard/settings", title: "Settings" },
];

function getPageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Home";
  const match = PAGE_TITLES.find((item) => pathname.startsWith(item.prefix));
  return match ? match.title : "Workspace";
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const pathname = usePathname();
  const pageTitle = getPageTitle(pathname);

  // Close mobile drawer on route change
  useEffect(() => {
    setIsSidebarOpen(false);
  }, [pathname]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!isSidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsSidebarOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isSidebarOpen]);

  const bottomTabs = [
    { name: "Home", href: "/dashboard", icon: LayoutDashboard, exact: true },
    { name: "Projects", href: "/dashboard/pipeline", icon: Kanban, exact: false },
    { name: "Calendar", href: "/dashboard/calendar", icon: Calendar, exact: false },
    { name: "Inbox", href: "/dashboard/hub", icon: Inbox, exact: false },
  ];

  return (
    <div className="dashboard-layout">
      {/* Mobile Backdrop */}
      <div
        className={`mobile-overlay ${isSidebarOpen ? "open" : ""}`}
        onClick={() => setIsSidebarOpen(false)}
        aria-hidden="true"
      />

      {/* Sidebar / Mobile Drawer */}
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Top Navigation Bar */}
      <header className="dashboard-topbar">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={isSidebarOpen}
            aria-controls="crm-sidebar"
            className="mobile-only inline-flex items-center justify-center w-9 h-9 -ml-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer bg-transparent border-0 shrink-0"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
          <span className="text-[0.9375rem] font-semibold tracking-tight text-slate-900 truncate">
            {pageTitle}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <GlobalCommandPalette />
          <NotificationBell />
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        <div className="dashboard-container">{children}</div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="mobile-bottom-nav" aria-label="Primary mobile navigation">
        {bottomTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.exact
            ? pathname === tab.href
            : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.name}
              href={tab.href}
              aria-current={isActive ? "page" : undefined}
              className={`mobile-bottom-tab ${isActive ? "active" : ""}`}
            >
              <Icon size={20} strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" />
              <span>{tab.name}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setIsSidebarOpen((prev) => !prev)}
          aria-label="More navigation options"
          aria-expanded={isSidebarOpen}
          aria-controls="crm-sidebar"
          className={`mobile-bottom-tab ${isSidebarOpen ? "active" : ""}`}
        >
          <MoreHorizontal size={20} strokeWidth={2} aria-hidden="true" />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
