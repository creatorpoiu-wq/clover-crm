"use client";

import React from "react";
import { Check } from "lucide-react";

export interface FunnelTabItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  isConfigured?: boolean;
  count?: number;
}

interface FunnelTabBarProps {
  tabs: FunnelTabItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
}

export default function FunnelTabBar({
  tabs,
  activeTab,
  onSelectTab,
}: FunnelTabBarProps) {
  return (
    <div className="mb-6 border-b border-slate-200/90 min-w-0">
      <div
        role="tablist"
        aria-label="Booking funnel sections"
        className="flex flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar pb-0.5"
        style={{ scrollSnapType: "inline proximity" }}
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const isSelected = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`funnel-tab-${t.id}`}
              aria-selected={isSelected}
              onClick={(e) => {
                onSelectTab(t.id);
                e.currentTarget.scrollIntoView({
                  block: "nearest",
                  inline: "nearest",
                });
              }}
              style={{ scrollSnapAlign: "start" }}
              className={`relative flex-none inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[13px] font-semibold whitespace-nowrap bg-transparent border-0 rounded-t-lg cursor-pointer transition-colors ${
                isSelected
                  ? "text-teal-800 bg-teal-50/50 after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-teal-600"
                  : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              <Icon
                size={14}
                className={isSelected ? "text-teal-700 shrink-0" : "text-slate-400 shrink-0"}
              />
              <span>{t.label}</span>

              {typeof t.count === "number" && t.count > 0 ? (
                <span
                  className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-bold tabular-nums ${
                    isSelected
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {t.count}
                </span>
              ) : t.isConfigured ? (
                <span
                  title="Custom value configured"
                  className={`inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0 ${
                    isSelected
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-emerald-50 text-emerald-600"
                  }`}
                >
                  <Check size={10} strokeWidth={3} aria-hidden="true" />
                  <span className="sr-only">Configured</span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
