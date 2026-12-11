"use client";

import Link from "next/link";
import { ArrowUpRight, Inbox, Users, Zap } from "lucide-react";

interface PostSubmissionRoutingCardProps {
  compact?: boolean;
  formTitle?: string;
}

export default function PostSubmissionRoutingCard({
  compact = false,
  formTitle,
}: PostSubmissionRoutingCardProps) {
  const steps = [
    {
      title: "Creates LEAD in Contacts",
      detail: formTitle
        ? `Tagged as "Embedded Form: ${formTitle}"`
        : "Deduplicates by email & logs phone and source",
      href: "/dashboard/contacts",
      linkLabel: "Contacts",
      icon: Users,
      iconBg: "bg-teal-50 text-teal-700",
    },
    {
      title: "Opens Thread in Inbox & Hub",
      detail: "Parses event date, venue & coverage + prepares AI draft",
      href: "/dashboard/hub",
      linkLabel: "Inbox & Hub",
      icon: Inbox,
      iconBg: "bg-indigo-50 text-indigo-700",
    },
    {
      title: "Triggers Automations",
      detail: "Runs form_submitted follow-up sequences & auto-reply",
      href: "/dashboard/automations",
      linkLabel: "Automations",
      icon: Zap,
      iconBg: "bg-amber-50 text-amber-700",
    },
  ];

  if (compact) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
          Automatic Post-Submission Routing
        </div>
        <div className="space-y-2">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="flex items-start justify-between gap-2.5 bg-white rounded-lg border border-slate-200/80 p-2.5"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 ${step.iconBg}`}
                  >
                    <Icon size={14} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">
                      {step.title}
                    </div>
                    <div className="text-[11px] text-slate-500 leading-snug mt-0.5">
                      {step.detail}
                    </div>
                  </div>
                </div>
                <Link
                  href={step.href}
                  className="text-[11px] font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-0.5 shrink-0"
                >
                  {step.linkLabel}
                  <ArrowUpRight size={11} />
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="crm-card p-4 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
          Post-Submission Routing
        </span>
        <span className="text-[11px] text-slate-500">
          Every embedded form submission flows automatically through Clover
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <Link
              key={step.title}
              href={step.href}
              className="group flex items-start gap-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-teal-300 transition-all"
            >
              <span
                className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${step.iconBg}`}
              >
                <Icon size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-900 group-hover:text-teal-800 truncate">
                    {step.title}
                  </span>
                  <ArrowUpRight
                    size={13}
                    className="text-slate-400 group-hover:text-teal-700 shrink-0"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 mb-0 leading-relaxed">
                  {step.detail}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
