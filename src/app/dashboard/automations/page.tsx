"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Zap,
  ArrowRight,
  Mail,
  CheckSquare,
  Bell,
  Clock,
  Sparkles,
  FileText,
  Palette,
  CalendarClock,
  Receipt,
  Image as ImageIcon,
} from "lucide-react";

const TRIGGERS: Record<string, { label: string; category: string; isDateRelative?: boolean }> = {
  form_submitted: { label: "When a Public Inquiry Form is Submitted", category: "Lead Capture" },
  popup_submitted: { label: "When a Website Popup Lead is Captured", category: "Lead Capture" },
  stage_proposal_sent: { label: "When Pipeline Stage becomes 'Proposal Sent'", category: "Sales" },
  contract_signed: { label: "When a Client Contract is Signed", category: "Booking" },
  stage_booked: { label: "When Pipeline Stage becomes 'Booked'", category: "Booking" },
  invoice_paid: { label: "When an Invoice is Paid", category: "Finance" },
  questionnaire_completed: { label: "When Client Questionnaire is Completed", category: "Planning" },
  gallery_published: { label: "When a Client Gallery is Published", category: "Delivery" },
  days_before_event: { label: "X Days Before Event / Shoot Date", category: "Schedule", isDateRelative: true },
  days_after_event: { label: "X Days After Event / Shoot Date", category: "Schedule", isDateRelative: true },
  days_before_invoice_due: { label: "X Days Before Unpaid Invoice Due Date", category: "Schedule", isDateRelative: true },
  anniversary_after_event: { label: "1-Year (Annual) Event Anniversary", category: "Schedule", isDateRelative: true },
};

const DELAY_OPTIONS = [
  { value: 0, label: "Immediately" },
  { value: 1, label: "1 day later" },
  { value: 3, label: "3 days later" },
  { value: 7, label: "7 days later" },
  { value: 14, label: "14 days later" },
  { value: 30, label: "30 days later" },
];

const WORKFLOW_RECIPES: Array<{
  title: string;
  description: string;
  trigger: string;
  action: string;
  delayDays: number;
  offsetDays?: number;
  reminderText: string;
}> = [
  {
    title: "60d Pre-Wedding Timeline Questionnaire",
    description: "Automatically email the Client Portal & Shoot-Day Timeline 60 days before the event.",
    trigger: "days_before_event",
    action: "send_questionnaire",
    delayDays: 0,
    offsetDays: 60,
    reminderText: "Your wedding date is approaching! Open your Client Portal to fill out your shoot-day timeline and shot list.",
  },
  {
    title: "14d Unpaid Balance Reminder",
    description: "Send a branded payment reminder 14 days before any unpaid invoice due date (skips if paid).",
    trigger: "days_before_invoice_due",
    action: "send_invoice_reminder",
    delayDays: 0,
    offsetDays: 14,
    reminderText: "Friendly reminder that your upcoming invoice milestone is due in 14 days.",
  },
  {
    title: "2d Post-Shoot Sneak Peek & Review Request",
    description: "Follow up automatically 2 days after the session/wedding date.",
    trigger: "days_after_event",
    action: "create_reminder",
    delayDays: 0,
    offsetDays: 2,
    reminderText: "Send sneak peek photos & thank-you note to the couple!",
  },
  {
    title: "1-Year Anniversary Print Store Promo",
    description: "Celebrate their wedding anniversary with a direct link & coupon for heirloom prints.",
    trigger: "anniversary_after_event",
    action: "send_gallery_promo",
    delayDays: 0,
    offsetDays: 365,
    reminderText: "Happy Anniversary! Your gallery & Print Store are open if you'd like framed wall art or keepsake prints.",
  },
  {
    title: "24h Lead Follow-Up Reminder",
    description: "Never let a warm wedding inquiry slip through the cracks.",
    trigger: "form_submitted",
    action: "create_reminder",
    delayDays: 1,
    reminderText: "Follow up on new inquiry if client hasn't replied yet",
  },
  {
    title: "Contract Signed → Welcome & Planning Check",
    description: "Prompt a studio check-in 3 days after booking to review timeline & portal.",
    trigger: "contract_signed",
    action: "create_reminder",
    delayDays: 3,
    reminderText: "Send welcome gift / verify client unlocked their Client Portal & timeline",
  },
  {
    title: "Gallery Published → Print Store Follow-Up",
    description: "Email a print promotion automatically 7 days after gallery delivery.",
    trigger: "gallery_published",
    action: "create_reminder",
    delayDays: 7,
    reminderText: "Follow up on gallery favorites and share heirloom album / print store options",
  },
  {
    title: "Instant Team Alert on Popup Leads",
    description: "Post a studio notification immediately when a website popup captures a lead.",
    trigger: "popup_submitted",
    action: "create_notification",
    delayDays: 0,
    reminderText: "New website popup lead captured — send welcome guide or inquiry reply",
  },
];

function formatDelayLabel(delayDays?: number, trigger?: string, offsetDays?: number): string {
  if (trigger && TRIGGERS[trigger]?.isDateRelative) {
    if (trigger === "anniversary_after_event") return "On Anniversary Date";
    const off = Number(offsetDays ?? delayDays ?? 7);
    if (trigger === "days_after_event") return `${off} day${off === 1 ? "" : "s"} after`;
    return `${off} day${off === 1 ? "" : "s"} before`;
  }
  const d = Number(delayDays || 0);
  if (d <= 0) return "Immediately";
  if (d === 1) return "Wait 1 day";
  return `Wait ${d} days`;
}

export default function AutomationsPage() {
  const [automations, setAutomations] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [newAction, setNewAction] = useState({
    trigger: "form_submitted",
    action: "send_email",
    delayDays: 0,
    offsetDays: 14,
    templateId: "",
    reminderText: "Follow up with client on next steps",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const fetchData = async () => {
    try {
      const [autoRes, tempRes] = await Promise.all([
        fetch("/api/automations").then((r) => r.json()),
        fetch("/api/templates").then((r) => r.json()),
      ]);
      if (autoRes.success && autoRes.automations) setAutomations(autoRes.automations);
      if (tempRes.success && tempRes.templates) setTemplates(tempRes.templates);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const emailTemplates = useMemo(
    () =>
      templates.filter(
        (t) =>
          !t.Type ||
          String(t.Type).toLowerCase() === "email" ||
          Boolean(t.Subject)
      ),
    [templates]
  );

  const summary = useMemo(() => {
    const active = automations.filter((a) => a.Is_Active).length;
    const delayed = automations.filter((a) => Number(a.Action_Payload?.delay_days || 0) > 0).length;
    return { total: automations.length, active, delayed };
  }, [automations]);

  const handleCreate = async (override?: {
    trigger: string;
    action: string;
    delayDays: number;
    offsetDays?: number;
    templateId?: string;
    reminderText?: string;
  }) => {
    const src = override || newAction;
    if (src.action === "send_email" && !src.templateId) {
      flashStatus("Please select an email template first.");
      return;
    }

    setCreating(true);
    try {
      const isRel = Boolean(TRIGGERS[src.trigger]?.isDateRelative);
      const offsetVal = Number(src.offsetDays ?? newAction.offsetDays ?? 14);
      const payload: any = {
        Trigger_Event: src.trigger,
        Action: src.action,
        Action_Payload: {
          delay_days: isRel ? 0 : Number(src.delayDays || 0),
          due_in_days: isRel ? 0 : Number(src.delayDays || 0),
          ...(isRel ? { offset_days: offsetVal } : {}),
          ...(src.reminderText ? { reminder_text: src.reminderText.trim() } : {}),
        },
      };

      if (src.action === "send_email") {
        payload.Template_ID = src.templateId;
      }

      const res = await fetch("/api/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then((r) => r.json());

      if (res.success) {
        await fetchData();
        flashStatus("Automation rule added!");
        if (!override) {
          setNewAction({
            trigger: "form_submitted",
            action: "send_email",
            delayDays: 0,
            offsetDays: 14,
            templateId: "",
            reminderText: "Follow up with client on next steps",
          });
        }
      } else {
        flashStatus(res.error || res.message || "Error creating automation.");
      }
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (id: string, current: boolean) => {
    await fetch("/api/automations", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, Is_Active: !current }),
    });
    fetchData();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this automation rule?")) return;
    await fetch(`/api/automations?id=${id}`, { method: "DELETE" });
    fetchData();
  };

  return (
    <div className="animate-fade-in max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="page-title !mb-1">Automations</h1>
          <p className="page-subtitle !mb-0">
            Put inquiry follow-ups, booking welcomes, and post-delivery check-ins on studio autopilot.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/templates?tab=email"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <FileText size={14} /> Email Templates
          </Link>
          <Link
            href="/dashboard/email-settings"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <Palette size={14} /> Email Design
          </Link>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="crm-card p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Workflows
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {summary.total}
          </div>
        </div>
        <div className="crm-card p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Active Autopilot Rules
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {summary.active}
          </div>
        </div>
        <div className="crm-card p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Scheduled Delay Steps
          </div>
          <div className="text-2xl font-extrabold text-teal-700 mt-1 tabular-nums">
            {summary.delayed}
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className="px-4 py-2.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold">
          {statusMessage}
        </div>
      )}

      {/* Active Rules List */}
      <div className="crm-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
            <Zap size={18} className="text-amber-500" /> Active Studio Rules
          </h2>
          <span className="text-xs text-slate-500">
            {summary.active} of {summary.total} running
          </span>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : automations.length === 0 ? (
          <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50">
            <Zap size={28} className="text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700 mb-1">
              No automations configured yet
            </p>
            <p className="text-xs text-slate-500 mb-0">
              Add a custom rule below or enable one of the photography studio recipes in one click.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {automations.map((auto) => {
              const triggerInfo = TRIGGERS[auto.Trigger_Event];
              const delayDays = Number(auto.Action_Payload?.delay_days || 0);
              return (
                <div
                  key={auto.Automation_ID}
                  className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-opacity ${
                    auto.Is_Active
                      ? "border-slate-200 bg-white"
                      : "border-slate-200/70 bg-slate-50/70 opacity-65"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm min-w-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 font-semibold">
                      {triggerInfo?.label || auto.Trigger_Event}
                    </span>
                    <ArrowRight size={14} className="text-slate-400 shrink-0" />
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold">
                      <Clock size={12} />{" "}
                      {formatDelayLabel(
                        delayDays,
                        auto.Trigger_Event,
                        auto.Action_Payload?.offset_days
                      )}
                    </span>
                    <ArrowRight size={14} className="text-slate-400 shrink-0" />
                    {auto.Action === "send_email" ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-semibold">
                        <Mail size={13} /> Send: {auto.EmailTemplates?.Title || "Email Template"}
                      </span>
                    ) : auto.Action === "send_questionnaire" ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-semibold">
                        <FileText size={13} /> Send Client Portal Questionnaire
                      </span>
                    ) : auto.Action === "send_invoice_reminder" ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-semibold">
                        <Receipt size={13} /> Send Unpaid Balance Reminder
                      </span>
                    ) : auto.Action === "send_contract" ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-semibold">
                        <FileText size={13} /> Send Contract Signing Link
                      </span>
                    ) : auto.Action === "send_gallery_promo" ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-50 text-violet-800 font-semibold">
                        <ImageIcon size={13} /> Send Gallery &amp; Print Promo
                      </span>
                    ) : auto.Action === "create_notification" ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold">
                        <Bell size={13} /> Alert: {auto.Action_Payload?.reminder_text || "Studio Notification"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-50 text-orange-800 font-semibold">
                        <CheckSquare size={13} /> Task: {auto.Action_Payload?.reminder_text || "Reminder"}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(auto.Is_Active)}
                        onChange={() => handleToggle(auto.Automation_ID, auto.Is_Active)}
                        className="accent-teal-700"
                      />
                      <span
                        className={`text-xs font-bold ${
                          auto.Is_Active ? "text-emerald-700" : "text-slate-500"
                        }`}
                      >
                        {auto.Is_Active ? "ON" : "PAUSED"}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDelete(auto.Automation_ID)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 bg-transparent border-0 cursor-pointer"
                      title="Delete automation"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Two-Column Builder + 1-Click Recipes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Custom Rule Builder */}
        <div className="lg:col-span-7 crm-card p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
            <Plus size={18} className="text-teal-700" /> Create Custom Automation
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                1. Trigger (When this happens...)
              </label>
              <select
                className="input-field"
                value={newAction.trigger}
                onChange={(e) => setNewAction({ ...newAction, trigger: e.target.value })}
              >
                {Object.entries(TRIGGERS).map(([key, info]) => (
                  <option key={key} value={key}>
                    [{info.category}] {info.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                2. Timing / Offset
              </label>
              {TRIGGERS[newAction.trigger]?.isDateRelative ? (
                newAction.trigger === "anniversary_after_event" ? (
                  <div className="px-3.5 py-2.5 rounded-xl bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-800 inline-flex items-center gap-2">
                    <CalendarClock size={14} /> Fires automatically on each annual wedding/event anniversary date.
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {[1, 3, 7, 14, 30, 60].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setNewAction({ ...newAction, offsetDays: d })}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                          newAction.offsetDays === d
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        {d} day{d === 1 ? "" : "s"}
                      </button>
                    ))}
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={newAction.offsetDays}
                      onChange={(e) =>
                        setNewAction({ ...newAction, offsetDays: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="input-field !w-20 !py-1.5 text-xs"
                    />
                  </div>
                )
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {DELAY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setNewAction({ ...newAction, delayDays: opt.value })}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                        newAction.delayDays === opt.value
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                3. Action (Do this...)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { id: "send_email", label: "Send Email", icon: Mail },
                  { id: "send_questionnaire", label: "Send Questionnaire", icon: FileText },
                  { id: "send_invoice_reminder", label: "Balance Reminder", icon: Receipt },
                  { id: "send_contract", label: "Send Contract", icon: FileText },
                  { id: "send_gallery_promo", label: "Gallery Print Promo", icon: ImageIcon },
                  { id: "create_reminder", label: "Create Task", icon: CheckSquare },
                  { id: "create_notification", label: "Team Alert", icon: Bell },
                ].map((act) => {
                  const Icon = act.icon;
                  const active = newAction.action === act.id;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => setNewAction({ ...newAction, action: act.id })}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col sm:flex-row items-center justify-center gap-1.5 cursor-pointer transition-all ${
                        active
                          ? "border-teal-600 bg-teal-50 text-teal-800"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      <Icon size={15} /> {act.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {newAction.action === "send_email" ? (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Email Template
                </label>
                <select
                  className="input-field"
                  value={newAction.templateId}
                  onChange={(e) => setNewAction({ ...newAction, templateId: e.target.value })}
                >
                  <option value="">-- Select Email Template --</option>
                  {emailTemplates.map((t) => (
                    <option key={t.Template_ID} value={t.Template_ID}>
                      {t.Title} {t.Subject ? `(Subject: ${t.Subject})` : ""}
                    </option>
                  ))}
                </select>
                {emailTemplates.length === 0 && (
                  <p className="text-xs text-slate-500 mt-1.5 mb-0">
                    No email templates yet —{" "}
                    <Link href="/dashboard/templates?tab=email" className="text-teal-700 font-semibold">
                      create or import starter templates
                    </Link>
                    .
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  {newAction.action === "create_notification" ? "Notification Message" : "Reminder / Task Note"}
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={newAction.reminderText}
                  onChange={(e) => setNewAction({ ...newAction, reminderText: e.target.value })}
                  placeholder="e.g. Follow up with couple on wedding timeline"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => handleCreate()}
              disabled={creating}
              className="btn btn-primary !py-2.5 !px-5 text-xs inline-flex items-center gap-1.5"
            >
              <Plus size={15} /> {creating ? "Saving..." : "Add Automation Rule"}
            </button>
          </div>
        </div>

        {/* 1-Click Photography Workflow Recipes */}
        <div className="lg:col-span-5 crm-card p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
              <Sparkles size={17} className="text-teal-700" /> Photography Studio Recipes
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              Enable proven photography workflows in one click.
            </p>
          </div>

          <div className="space-y-3">
            {WORKFLOW_RECIPES.map((recipe) => (
              <div
                key={recipe.title}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{recipe.title}</div>
                    <p className="text-[11px] text-slate-500 mt-0.5 mb-0">{recipe.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() =>
                      handleCreate({
                        trigger: recipe.trigger,
                        action: recipe.action,
                        delayDays: recipe.delayDays,
                        offsetDays: recipe.offsetDays,
                        reminderText: recipe.reminderText,
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-teal-500 hover:text-teal-700 text-[11px] font-bold text-slate-700 cursor-pointer shrink-0"
                  >
                    + Add
                  </button>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                  <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                    {TRIGGERS[recipe.trigger]?.category}
                  </span>
                  <span>•</span>
                  <span>{formatDelayLabel(recipe.delayDays, recipe.trigger, recipe.offsetDays)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
