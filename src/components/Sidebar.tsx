"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import {
  LayoutDashboard,
  Kanban,
  Calendar,
  Settings,
  LogOut,
  ExternalLink,
  DollarSign,
  Package,
  Zap,
  PieChart,
  ChevronDown,
  ChevronRight,
  Users,
  PenTool,
  LayoutTemplate,
  X,
  Image as ImageIcon,
  ShoppingCart,
  Inbox,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

type SubItem = {
  name: string;
  href: string;
  external?: boolean;
};

type NavItem = {
  name: string;
  href?: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  subItems?: SubItem[];
};

type NavSection = {
  label?: string;
  items: NavItem[];
};

export default function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [companyName, setCompanyName] = useState("Clover");
  const [businessLogo, setBusinessLogo] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [userDisplay, setUserDisplay] = useState({ name: "Account", email: "" });
  const [currentSearch, setCurrentSearch] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const syncSearch = () => {
      if (typeof window !== "undefined") {
        setCurrentSearch(window.location.search);
      }
    };
    syncSearch();
    window.addEventListener("popstate", syncSearch);
    window.addEventListener("clover:nav-search", syncSearch);
    return () => {
      window.removeEventListener("popstate", syncSearch);
      window.removeEventListener("clover:nav-search", syncSearch);
    };
  }, [pathname]);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.push("/login");
        return;
      }
      setUserId(user.id);
      const fallbackName =
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "Account";
      setUserDisplay({ name: fallbackName, email: user.email || "" });

      fetch("/api/settings", { cache: "no-store" })
        .then((r) => r.json())
        .then((data) => {
          if (data.config?.companyName) setCompanyName(data.config.companyName);
          if (data.config?.businessLogo) setBusinessLogo(data.config.businessLogo);
          const fullName = [data.config?.firstName, data.config?.lastName]
            .filter(Boolean)
            .join(" ");
          if (fullName) {
            setUserDisplay((prev) => ({ ...prev, name: fullName }));
          }
        })
        .catch(() => {});
    });
  }, [router]);

  const sections: NavSection[] = useMemo(
    () => [
      {
        items: [
          { name: "Home", href: "/dashboard", icon: LayoutDashboard },
          { name: "Projects", href: "/dashboard/pipeline", icon: Kanban },
          { name: "Calendar", href: "/dashboard/calendar", icon: Calendar },
          { name: "Inbox & Hub", href: "/dashboard/hub", icon: Inbox },
        ],
      },
      {
        label: "Clients & Studio",
        items: [
          { name: "Contacts", href: "/dashboard/contacts", icon: Users },
          { name: "Galleries", href: "/dashboard/galleries", icon: ImageIcon },
          { name: "Print Store", href: "/dashboard/store", icon: ShoppingCart },
          { name: "Finance", href: "/dashboard/finance", icon: DollarSign },
        ],
      },
      {
        label: "Growth & Booking",
        items: [
          {
            name: "Booking",
            icon: Package,
            subItems: [
              { name: "Submissions", href: "/dashboard/bookings" },
              { name: "Custom Proposals", href: "/dashboard/proposals" },
              { name: "Services", href: "/dashboard/services" },
              { name: "Portrait Funnel", href: "/dashboard/portrait-settings" },
              { name: "Wedding Funnel", href: "/dashboard/booking" },
              { name: "Questionnaires", href: "/dashboard/questionnaire" },
              {
                name: "Live Wedding Funnel",
                href: userId ? `/booking?userId=${userId}` : "/booking",
                external: true,
              },
              {
                name: "Live Portrait Funnel",
                href: userId ? `/portrait/inquiry?userId=${userId}` : "/portrait/inquiry",
                external: true,
              },
            ],
          },
          {
            name: "Lead Capture",
            icon: Zap,
            subItems: [
              { name: "Forms", href: "/dashboard/forms" },
              { name: "Email Campaigns", href: "/dashboard/marketing" },
              { name: "Lead Popups", href: "/dashboard/marketing?tab=popups" },
            ],
          },
          {
            name: "Templates",
            icon: LayoutTemplate,
            subItems: [
              { name: "Email Templates", href: "/dashboard/templates?tab=email" },
              { name: "Smart Files (Contracts)", href: "/dashboard/templates?tab=contracts" },
              { name: "Email Design", href: "/dashboard/email-settings" },
            ],
          },
        ],
      },
      {
        label: "Operations",
        items: [
          {
            name: "Tools",
            icon: PenTool,
            subItems: [
              { name: "AI Team", href: "/dashboard/agents" },
              { name: "Meetings", href: "/dashboard/meetings" },
              { name: "Availability", href: "/dashboard/settings/scheduling" },
            ],
          },
          { name: "Automations", href: "/dashboard/automations", icon: Zap },
          { name: "Reports", href: "/dashboard/reports", icon: PieChart },
        ],
      },
    ],
    [userId]
  );

  // Auto-expand the accordion containing the active route
  useEffect(() => {
    const activeGroups: Record<string, boolean> = {};
    for (const section of sections) {
      for (const item of section.items) {
        if (item.subItems) {
          const hasActiveChild = item.subItems.some((sub) => {
            if (sub.external) return false;
            const basePath = sub.href.split("?")[0];
            return pathname === basePath || pathname.startsWith(`${basePath}/`);
          });
          if (hasActiveChild) {
            activeGroups[item.name] = true;
          }
        }
      }
    }
    if (Object.keys(activeGroups).length > 0) {
      setExpanded((prev) => ({ ...prev, ...activeGroups }));
    }
  }, [pathname, sections]);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  };

  const toggleExpand = (name: string) => {
    setExpanded((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const isSubActive = (href: string) => {
    const [basePath, query] = href.split("?");

    // Dedicated matching for Lead Popups vs Email Campaigns under /dashboard/marketing
    if (href === "/dashboard/marketing?tab=popups") {
      return (
        pathname.startsWith("/dashboard/marketing/popups") ||
        (pathname === "/dashboard/marketing" && currentSearch.includes("tab=popups"))
      );
    }
    if (href === "/dashboard/marketing") {
      if (pathname.startsWith("/dashboard/marketing/popups")) return false;
      if (pathname === "/dashboard/marketing" && currentSearch.includes("tab=popups")) {
        return false;
      }
      return pathname === "/dashboard/marketing" || pathname.startsWith("/dashboard/marketing/");
    }

    if (pathname !== basePath && !pathname.startsWith(`${basePath}/`)) return false;
    if (!query) return true;
    return currentSearch.includes(query);
  };

  const initials = userDisplay.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <aside
      id="crm-sidebar"
      aria-label="Workspace navigation"
      className={`sidebar ${isOpen ? "open" : ""}`}
    >
      {/* Brand Header */}
      <div className="sidebar-header">
        <Link
          href="/dashboard"
          onClick={onClose}
          className="flex items-center gap-2 min-w-0"
        >
          {businessLogo ? (
            <img
              src={businessLogo}
              alt={companyName}
              className="h-7 max-w-[155px] object-contain"
            />
          ) : (
            <span className="sidebar-title truncate">
              {companyName.toLowerCase()}
              <span className="text-teal-600">.</span>
            </span>
          )}
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="mobile-only inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer shrink-0"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        {sections.map((section, sIdx) => (
          <div key={section.label || `section-${sIdx}`} className="flex flex-col gap-0.5">
            {section.label && (
              <div className="sidebar-section-label">{section.label}</div>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              if (item.subItems) {
                const isExpanded = !!expanded[item.name];
                const hasActiveChild = item.subItems.some(
                  (sub) => !sub.external && isSubActive(sub.href)
                );
                return (
                  <div key={item.name} className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => toggleExpand(item.name)}
                      aria-expanded={isExpanded}
                      className={`nav-item justify-between ${
                        hasActiveChild && !isExpanded ? "active" : ""
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon size={16} strokeWidth={1.9} className="shrink-0" />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="text-slate-400 shrink-0">
                        {isExpanded ? (
                          <ChevronDown size={14} />
                        ) : (
                          <ChevronRight size={14} />
                        )}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="flex flex-col gap-0.5 mt-0.5 mb-1">
                        {item.subItems.map((sub) => {
                          const active = !sub.external && isSubActive(sub.href);
                          return (
                            <Link
                              key={sub.name}
                              href={sub.href}
                              onClick={() => {
                                if (!sub.external) {
                                  const nextSearch = sub.href.includes("?")
                                    ? `?${sub.href.split("?")[1]}`
                                    : "";
                                  setCurrentSearch(nextSearch);
                                  if (typeof window !== "undefined") {
                                    window.dispatchEvent(
                                      new CustomEvent("clover:nav-search", {
                                        detail: { search: nextSearch },
                                      })
                                    );
                                  }
                                }
                                onClose?.();
                              }}
                              target={sub.external ? "_blank" : undefined}
                              rel={sub.external ? "noopener noreferrer" : undefined}
                              aria-current={active ? "page" : undefined}
                              className={`sub-nav-item ${active ? "active" : ""}`}
                            >
                              <span className="truncate">{sub.name}</span>
                              {sub.external && (
                                <ExternalLink size={12} className="opacity-45 shrink-0" />
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : !!item.href &&
                    (pathname === item.href || pathname.startsWith(`${item.href}/`));

              return (
                <Link
                  key={item.name}
                  href={item.href || "#"}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={`nav-item ${active ? "active" : ""}`}
                >
                  <Icon size={16} strokeWidth={active ? 2.2 : 1.9} className="shrink-0" />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="sidebar-footer">
        <Link
          href="/dashboard/settings"
          onClick={onClose}
          aria-current={pathname === "/dashboard/settings" ? "page" : undefined}
          className={`nav-item ${pathname === "/dashboard/settings" ? "active" : ""}`}
        >
          <Settings size={16} strokeWidth={1.9} className="shrink-0" />
          <span>Settings</span>
        </Link>

        <div className="flex items-center gap-2.5 px-2 py-2 mt-1 border-t border-slate-200/80">
          <div className="w-8 h-8 rounded-full bg-teal-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
            {initials || "U"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {userDisplay.name}
            </div>
            {userDisplay.email && (
              <div className="text-[11px] text-slate-500 truncate">
                {userDisplay.email}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 bg-transparent border-0 cursor-pointer transition-colors shrink-0"
          >
            <LogOut size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
