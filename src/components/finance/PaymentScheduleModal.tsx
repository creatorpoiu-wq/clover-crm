"use client";

import { useState, useMemo } from "react";
import { X, Calendar, Bell, Split, Plus, Trash2, CheckCircle2 } from "lucide-react";

export interface ScheduleInquiryOption {
  Inquiry_ID: number;
  Contact_Name: string;
  Service_Type: string;
  Event_Date?: string;
  Estimated_Value?: number;
}

interface MilestoneRow {
  id: string;
  label: string;
  percent: number;
  dueDate: string;
  sendReminder: boolean;
  reminderDaysBefore: number;
}

interface PaymentScheduleModalProps {
  inquiries: ScheduleInquiryOption[];
  onClose: () => void;
  onCreated: () => void;
}

function addDaysIso(baseDateStr: string | undefined, offsetDays: number): string {
  const base = baseDateStr && /^\d{4}-\d{2}-\d{2}/.test(baseDateStr)
    ? new Date(`${baseDateStr.slice(0, 10)}T12:00:00Z`)
    : new Date();
  base.setUTCDate(base.getUTCDate() + offsetDays);
  const todayStr = new Date().toISOString().split("T")[0];
  const candidate = base.toISOString().split("T")[0];
  return candidate < todayStr ? todayStr : candidate;
}

export default function PaymentScheduleModal({
  inquiries,
  onClose,
  onCreated,
}: PaymentScheduleModalProps) {
  const today = new Date().toISOString().split("T")[0];
  const [selectedInquiryId, setSelectedInquiryId] = useState<string>(
    inquiries[0] ? String(inquiries[0].Inquiry_ID) : ""
  );
  const selectedInquiry = useMemo(
    () => inquiries.find((i) => String(i.Inquiry_ID) === selectedInquiryId) || null,
    [inquiries, selectedInquiryId]
  );

  const [totalAmount, setTotalAmount] = useState<string>(
    inquiries[0]?.Estimated_Value ? String(inquiries[0].Estimated_Value) : "2500"
  );
  const [preset, setPreset] = useState<"30_70" | "50_50" | "30_35_35">("30_70");
  const [milestones, setMilestones] = useState<MilestoneRow[]>(() => [
    {
      id: "m-1",
      label: "Booking Retainer",
      percent: 30,
      dueDate: today,
      sendReminder: true,
      reminderDaysBefore: 2,
    },
    {
      id: "m-2",
      label: "Final Balance",
      percent: 70,
      dueDate: selectedInquiry?.Event_Date
        ? addDaysIso(selectedInquiry.Event_Date, -30)
        : addDaysIso(today, 30),
      sendReminder: true,
      reminderDaysBefore: 7,
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (
    nextPreset: "30_70" | "50_50" | "30_35_35",
    eventDate?: string
  ) => {
    setPreset(nextPreset);
    const evDate = eventDate ?? selectedInquiry?.Event_Date;
    if (nextPreset === "30_70") {
      setMilestones([
        {
          id: "m-1",
          label: "Booking Retainer",
          percent: 30,
          dueDate: today,
          sendReminder: true,
          reminderDaysBefore: 2,
        },
        {
          id: "m-2",
          label: "Final Balance",
          percent: 70,
          dueDate: evDate ? addDaysIso(evDate, -30) : addDaysIso(today, 30),
          sendReminder: true,
          reminderDaysBefore: 7,
        },
      ]);
    } else if (nextPreset === "50_50") {
      setMilestones([
        {
          id: "m-1",
          label: "50% Booking Deposit",
          percent: 50,
          dueDate: today,
          sendReminder: true,
          reminderDaysBefore: 2,
        },
        {
          id: "m-2",
          label: "50% Final Payment",
          percent: 50,
          dueDate: evDate ? addDaysIso(evDate, -14) : addDaysIso(today, 30),
          sendReminder: true,
          reminderDaysBefore: 5,
        },
      ]);
    } else {
      setMilestones([
        {
          id: "m-1",
          label: "Booking Retainer",
          percent: 30,
          dueDate: today,
          sendReminder: true,
          reminderDaysBefore: 2,
        },
        {
          id: "m-2",
          label: "Second Installment",
          percent: 35,
          dueDate: evDate ? addDaysIso(evDate, -90) : addDaysIso(today, 30),
          sendReminder: true,
          reminderDaysBefore: 7,
        },
        {
          id: "m-3",
          label: "Final Balance",
          percent: 35,
          dueDate: evDate ? addDaysIso(evDate, -30) : addDaysIso(today, 60),
          sendReminder: true,
          reminderDaysBefore: 7,
        },
      ]);
    }
  };

  const handleInquiryChange = (nextId: string) => {
    setSelectedInquiryId(nextId);
    const found = inquiries.find((i) => String(i.Inquiry_ID) === nextId);
    if (found) {
      if (found.Estimated_Value && found.Estimated_Value > 0) {
        setTotalAmount(String(found.Estimated_Value));
      }
      applyPreset(preset, found.Event_Date);
    }
  };

  const parsedTotal = Math.max(0, Number(totalAmount) || 0);
  const totalPercent = milestones.reduce((acc, m) => acc + (Number(m.percent) || 0), 0);
  const isPercentValid = Math.abs(totalPercent - 100) < 0.05;

  const updateMilestone = (id: string, patch: Partial<MilestoneRow>) => {
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const addMilestone = () => {
    setMilestones((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        label: `Installment ${prev.length + 1}`,
        percent: Math.max(0, Math.round((100 - totalPercent) * 10) / 10),
        dueDate: addDaysIso(today, 30 * prev.length),
        sendReminder: true,
        reminderDaysBefore: 7,
      },
    ]);
  };

  const removeMilestone = (id: string) => {
    if (milestones.length <= 1) return;
    setMilestones((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedInquiryId) {
      setError("Please select a client project.");
      return;
    }
    if (parsedTotal <= 0) {
      setError("Please enter a valid total package amount.");
      return;
    }
    if (!isPercentValid) {
      setError(`Split percentages must total 100% (currently ${totalPercent.toFixed(1)}%).`);
      return;
    }

    setSubmitting(true);
    try {
      const payloadMilestones = milestones.map((m, idx) => {
        const computed =
          idx === milestones.length - 1
            ? Math.round(
                (parsedTotal -
                  milestones
                    .slice(0, -1)
                    .reduce((s, x) => s + Math.round((parsedTotal * x.percent) / 100 * 100) / 100, 0)) *
                  100
              ) / 100
            : Math.round(((parsedTotal * m.percent) / 100) * 100) / 100;
        return {
          label: m.label,
          percent: m.percent,
          amount: computed,
          dueDate: m.dueDate,
          sendReminder: m.sendReminder,
          reminderDaysBefore: m.reminderDaysBefore,
        };
      });

      const res = await fetch("/api/invoices/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquiryId: Number(selectedInquiryId),
          totalAmount: parsedTotal,
          milestones: payloadMilestones,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to generate payment schedule.");
      }
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.message || "Could not create payment schedule.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Split size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 m-0">
                Create Split Payment Schedule
              </h2>
              <p className="text-xs text-slate-500 m-0">
                Auto-generate retainer &amp; balance invoices with scheduled email reminders.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer border-0 bg-transparent"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Client Project
              </label>
              <select
                value={selectedInquiryId}
                onChange={(e) => handleInquiryChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:border-teal-600"
                required
              >
                <option value="">Select a project...</option>
                {inquiries.map((inq) => (
                  <option key={inq.Inquiry_ID} value={inq.Inquiry_ID}>
                    {inq.Contact_Name} — {inq.Service_Type}
                    {inq.Event_Date ? ` (${inq.Event_Date})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Total Package Amount ($)
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:border-teal-600"
                required
              />
            </div>
          </div>

          {/* Preset selector */}
          <div>
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Quick Split Presets
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: "30_70" as const, title: "30% / 70% Wedding", sub: "Retainer + 30d prior" },
                { id: "50_50" as const, title: "50% / 50% Standard", sub: "Deposit + 14d prior" },
                { id: "30_35_35" as const, title: "3-Part Plan", sub: "30% / 35% / 35%" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    preset === p.id
                      ? "border-teal-600 bg-teal-50/70 text-teal-900"
                      : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                  }`}
                >
                  <div className="text-xs font-bold">{p.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{p.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Milestones */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Payment Milestones ({milestones.length})
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                  isPercentValid
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                Total: {totalPercent.toFixed(0)}% (
                ${parsedTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
              </span>
            </div>

            {milestones.map((m, idx) => {
              const dollarAmt = Math.round(((parsedTotal * m.percent) / 100) * 100) / 100;
              return (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Milestone {idx + 1} Label
                      </label>
                      <input
                        type="text"
                        value={m.label}
                        onChange={(e) => updateMilestone(m.id, { label: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900"
                        required
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Split %
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        step="1"
                        value={m.percent}
                        onChange={(e) =>
                          updateMilestone(m.id, { percent: Number(e.target.value) || 0 })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900"
                        required
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Due Date
                      </label>
                      <div className="relative">
                        <input
                          type="date"
                          value={m.dueDate}
                          onChange={(e) => updateMilestone(m.id, { dueDate: e.target.value })}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900"
                          required
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      {milestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMilestone(m.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 border-0 bg-transparent cursor-pointer"
                          title="Remove milestone"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={m.sendReminder}
                        onChange={(e) =>
                          updateMilestone(m.id, { sendReminder: e.target.checked })
                        }
                        className="rounded accent-teal-700"
                      />
                      <Bell size={13} className="text-teal-700" />
                      <span>Auto email reminder</span>
                      {m.sendReminder && (
                        <select
                          value={m.reminderDaysBefore}
                          onChange={(e) =>
                            updateMilestone(m.id, {
                              reminderDaysBefore: Number(e.target.value),
                            })
                          }
                          className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-700"
                        >
                          <option value={0}>on due date</option>
                          <option value={2}>2 days before</option>
                          <option value={5}>5 days before</option>
                          <option value={7}>7 days before</option>
                          <option value={14}>14 days before</option>
                        </select>
                      )}
                    </label>
                    <span className="font-bold text-slate-900 tabular-nums">
                      ${dollarAmt.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={addMilestone}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 bg-transparent border-0 cursor-pointer"
            >
              <Plus size={14} /> Add another installment
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-outline !py-2 !px-4 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !isPercentValid || !selectedInquiryId}
              className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2 size={15} />
              {submitting
                ? "Generating Invoices..."
                : `Create ${milestones.length} Split Invoices`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
