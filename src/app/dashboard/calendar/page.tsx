"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  Bell,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  RefreshCw,
  Ban,
  SlidersHorizontal,
  Video,
} from "lucide-react";
import { DatePicker } from "@/components/ui/DatePicker";
import { formatDate } from "@/lib/formatDate";
import BlockTimeModal from "@/components/BlockTimeModal";
import { createPortal } from "react-dom";

interface EventData {
  Inquiry_ID: number;
  Contact_Name: string;
  Event_Date: string;
  Pipeline_Stage: string;
  Service_Type: string;
  Event_Type?: string;
}

interface ReminderData {
  Reminder_ID: number;
  Inquiry_ID: number;
  Contact_Name: string;
  Reminder_Type: string;
  Due_Date: string;
  Notes: string;
  Is_Completed: number;
  Channel: string;
}

interface BlockedDate {
  Block_ID: number;
  Date: string;
  Is_All_Day: boolean;
  Start_Time?: string;
  End_Time?: string;
}

function toLocalYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function CalendarPage() {
  const [events, setEvents] = useState<EventData[]>([]);
  const [reminders, setReminders] = useState<ReminderData[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmUnblockId, setConfirmUnblockId] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Current month & selected day (client-safe)
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [todayStr, setTodayStr] = useState("");
  const [selectedDayStr, setSelectedDayStr] = useState("");

  // Modals
  const [showAddReminder, setShowAddReminder] = useState(false);
  const [newReminder, setNewReminder] = useState({
    inquiryId: "",
    dueDate: "",
    notes: "",
    channel: "Email",
  });
  const [addingReminder, setAddingReminder] = useState(false);
  const [showBlockTimeModal, setShowBlockTimeModal] = useState(false);

  const showFeedback = (text: string, type: "ok" | "err" = "ok") => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 3500);
  };

  useEffect(() => {
    const today = toLocalYMD(new Date());
    setTodayStr(today);
    setSelectedDayStr(today);
  }, []);

  const fetchCalendarData = () => {
    setLoading(true);
    fetch("/api/calendar", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setEvents(data.events || []);
          setReminders(data.reminders || []);
          setBlockedDates(data.blockedDates || []);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCalendarData();
  }, []);

  useEffect(() => {
    if (!showAddReminder && !showBlockTimeModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAddReminder(false);
        setShowBlockTimeModal(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showAddReminder, showBlockTimeModal]);

  const handleDeleteEvent = async (inquiryId: number) => {
    if (confirmDeleteId !== inquiryId) {
      setConfirmDeleteId(inquiryId);
      setTimeout(() => setConfirmDeleteId(null), 3000);
      return;
    }
    setConfirmDeleteId(null);
    try {
      const res = await fetch(`/api/calendar?id=${inquiryId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchCalendarData();
        showFeedback("Event removed from calendar");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleReminder = async (id: number, currentStatus: number) => {
    try {
      const res = await fetch("/api/calendar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reminderId: id,
          isCompleted: currentStatus === 0 ? 1 : 0,
        }),
      });
      if (res.ok) fetchCalendarData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingReminder(true);
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newReminder),
      });
      if (res.ok) {
        setShowAddReminder(false);
        setNewReminder({ inquiryId: "", dueDate: "", notes: "", channel: "Email" });
        fetchCalendarData();
        showFeedback("Reminder saved");
      } else {
        const d = await res.json();
        showFeedback(d.error || "Failed to add reminder", "err");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setAddingReminder(false);
    }
  };

  const handleSyncGoogleCalendar = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/calendar/sync", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        showFeedback(`Synced ${data.count} events to Google Calendar`);
      } else {
        showFeedback(data.error || "Failed to sync with Google Calendar", "err");
      }
    } catch {
      showFeedback("An error occurred during sync", "err");
    } finally {
      setSyncing(false);
    }
  };

  const handleDeleteBlock = async (blockId: number) => {
    if (confirmUnblockId !== blockId) {
      setConfirmUnblockId(blockId);
      setTimeout(() => setConfirmUnblockId(null), 3000);
      return;
    }
    setConfirmUnblockId(null);
    try {
      const res = await fetch(`/api/blocked-dates?id=${blockId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchCalendarData();
        showFeedback("Date unblocked");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getEventColors = (stage: string) => {
    if (stage === "Booked") return { bg: "#e0e7ff", text: "#3730a3" };
    if (stage === "Meeting") return { bg: "#fef3c7", text: "#b45309" };
    if (stage === "Session Booking") return { bg: "#dbeafe", text: "#1d4ed8" };
    if (stage === "Proposal Drafted" || stage === "Proposal Sent")
      return { bg: "#fce7f3", text: "#be185d" };
    if (stage === "Negotiation/Revision") return { bg: "#f3e8ff", text: "#6b21a8" };
    if (stage === "New Inquiry" || stage === "Discovery/Consultation")
      return { bg: "#ccfbf1", text: "#0f766e" };
    return { bg: "#f1f5f9", text: "#334155" };
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="h-12 w-56 rounded-lg bg-slate-200/70 animate-pulse" />
        <div className="h-[480px] rounded-xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();

  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const setToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDayStr(toLocalYMD(now));
  };

  const next4MonthsDate = new Date();
  next4MonthsDate.setMonth(next4MonthsDate.getMonth() + 4);
  const next4MonthsStr = toLocalYMD(next4MonthsDate);

  const upcomingEvents = events
    .filter((ev) => ev.Event_Date >= todayStr && ev.Event_Date <= next4MonthsStr)
    .sort((a, b) => a.Event_Date.localeCompare(b.Event_Date));

  const inquiryOnlyEvents = events.filter(
    (ev) => !ev.Event_Type || ev.Event_Type === "Inquiry"
  );

  const selectedDayEvents = events.filter((e) => e.Event_Date === selectedDayStr);
  const selectedDayBlocks = blockedDates.filter((b) => b.Date === selectedDayStr);

  return (
    <div className="animate-fade-in flex flex-col gap-5 min-w-0">
      {/* Header & Controls */}
      <div className="page-header mb-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="page-title">
            {monthNames[month]} {year}
          </h1>
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="p-2 text-slate-600 hover:bg-slate-50 bg-transparent border-0 cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={setToday}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 bg-transparent border-x border-slate-200 border-y-0 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="p-2 text-slate-600 hover:bg-slate-50 bg-transparent border-0 cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/settings/scheduling"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            Availability
          </Link>
          <Link
            href="/dashboard/meetings"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <Video size={14} aria-hidden="true" />
            Meetings
          </Link>
          <button
            type="button"
            onClick={() => setShowBlockTimeModal(true)}
            className="btn btn-outline"
          >
            <Ban size={15} aria-hidden="true" />
            Block Time
          </button>
          <button
            type="button"
            onClick={handleSyncGoogleCalendar}
            disabled={syncing}
            className="btn btn-outline"
          >
            <RefreshCw
              size={15}
              className={syncing ? "animate-spin" : ""}
              aria-hidden="true"
            />
            {syncing ? "Syncing..." : "Sync Google"}
          </button>
          <button
            type="button"
            onClick={() => setShowAddReminder(true)}
            className="btn btn-primary"
          >
            <Plus size={15} aria-hidden="true" />
            Reminder
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-lg text-sm font-medium border ${
            feedback.type === "err"
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-teal-50 text-teal-800 border-teal-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Main Responsive Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5 items-start">
        {/* Calendar Grid */}
        <div className="xl:col-span-3 space-y-4 min-w-0">
          <div className="crm-card overflow-hidden">
            {/* Weekday Header */}
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
              {dayNames.map((d) => (
                <div
                  key={d}
                  className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-r border-slate-200/70 last:border-r-0"
                >
                  {d}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7">
              {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                <div
                  key={`empty-${i}`}
                  className="min-h-[60px] sm:min-h-[108px] bg-slate-50/60 border-r border-b border-slate-200/70"
                />
              ))}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const d = idx + 1;
                const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                const dayEvents = events.filter((e) => e.Event_Date === dateStr);
                const dayBlocks = blockedDates.filter((b) => b.Date === dateStr);
                const isToday = dateStr === todayStr;
                const isSelected = dateStr === selectedDayStr;
                const isAllDayBlocked = dayBlocks.some((b) => b.Is_All_Day);

                return (
                  <div
                    key={dateStr}
                    onClick={() => setSelectedDayStr(dateStr)}
                    className={`min-h-[60px] sm:min-h-[108px] p-1.5 sm:p-2 border-r border-b border-slate-200/70 flex flex-col cursor-pointer transition-colors ${
                      isAllDayBlocked ? "bg-slate-100/80" : "bg-white hover:bg-slate-50/70"
                    } ${isSelected ? "ring-2 ring-inset ring-teal-600/50" : ""}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 text-xs font-semibold rounded-full tabular-nums ${
                          isToday
                            ? "bg-teal-700 text-white"
                            : "text-slate-700"
                        }`}
                      >
                        {d}
                      </span>
                      {(dayEvents.length > 0 || dayBlocks.length > 0) && (
                        <span className="sm:hidden flex gap-0.5">
                          {dayBlocks.length > 0 && (
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                          )}
                          {dayEvents.slice(0, 3).map((_, eIdx) => (
                            <span
                              key={eIdx}
                              className="w-1.5 h-1.5 rounded-full bg-teal-600"
                            />
                          ))}
                        </span>
                      )}
                    </div>

                    {/* Desktop/Tablet Pills */}
                    <div className="hidden sm:flex flex-col gap-1 flex-1 min-w-0">
                      {dayBlocks.map((b) => (
                        <div
                          key={`b-${b.Block_ID}`}
                          className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[11px] font-semibold"
                        >
                          <span className="truncate">
                            {b.Is_All_Day
                              ? "Blocked"
                              : `${b.Start_Time || ""}–${b.End_Time || ""}`}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteBlock(b.Block_ID);
                            }}
                            aria-label="Unblock date"
                            className="bg-transparent border-0 p-0 text-slate-600 hover:text-red-600 cursor-pointer shrink-0"
                          >
                            {confirmUnblockId === b.Block_ID ? (
                              <span className="text-[10px] text-red-700">OK?</span>
                            ) : (
                              <X size={11} />
                            )}
                          </button>
                        </div>
                      ))}

                      {dayEvents.map((ev, eIdx) => {
                        const colors = getEventColors(ev.Pipeline_Stage);
                        return (
                          <div
                            key={`${ev.Event_Type || "inq"}-${ev.Inquiry_ID}-${eIdx}`}
                            title={`${ev.Contact_Name} — ${ev.Service_Type} (${ev.Pipeline_Stage})`}
                            style={{ backgroundColor: colors.bg, color: colors.text }}
                            className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold"
                          >
                            <span className="truncate">{ev.Contact_Name}</span>
                            {(!ev.Event_Type || ev.Event_Type === "Inquiry") && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteEvent(ev.Inquiry_ID);
                                }}
                                aria-label="Remove event from calendar"
                                className={`bg-transparent border-0 p-0 cursor-pointer shrink-0 ${
                                  confirmDeleteId === ev.Inquiry_ID
                                    ? "text-red-700 font-bold text-[10px]"
                                    : "opacity-65 hover:opacity-100"
                                }`}
                                style={{ color: confirmDeleteId === ev.Inquiry_ID ? "#b91c1c" : colors.text }}
                              >
                                {confirmDeleteId === ev.Inquiry_ID ? (
                                  "OK?"
                                ) : (
                                  <Trash2 size={11} />
                                )}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Selected-Day Agenda Drawer */}
          {selectedDayStr && (
            <div className="sm:hidden crm-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 m-0">
                  {formatDate(selectedDayStr)}
                </h2>
                <span className="text-xs text-slate-500">
                  {selectedDayEvents.length + selectedDayBlocks.length} items
                </span>
              </div>
              {selectedDayBlocks.map((b) => (
                <div
                  key={`mb-${b.Block_ID}`}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700"
                >
                  <span>
                    {b.Is_All_Day
                      ? "Blocked All Day"
                      : `Blocked ${b.Start_Time || ""} – ${b.End_Time || ""}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteBlock(b.Block_ID)}
                    className="text-red-600 bg-transparent border-0 cursor-pointer text-xs font-semibold"
                  >
                    {confirmUnblockId === b.Block_ID ? "Confirm?" : "Unblock"}
                  </button>
                </div>
              ))}
              {selectedDayEvents.map((ev, idx) => (
                <div
                  key={`mev-${idx}`}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/80"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {ev.Contact_Name}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {ev.Service_Type} • {ev.Pipeline_Stage}
                    </div>
                  </div>
                  {(!ev.Event_Type || ev.Event_Type === "Inquiry") && (
                    <button
                      type="button"
                      onClick={() => handleDeleteEvent(ev.Inquiry_ID)}
                      className="text-xs font-semibold text-red-600 bg-transparent border-0 cursor-pointer shrink-0 ml-2"
                    >
                      {confirmDeleteId === ev.Inquiry_ID ? "Confirm?" : "Remove"}
                    </button>
                  )}
                </div>
              ))}
              {selectedDayEvents.length === 0 && selectedDayBlocks.length === 0 && (
                <p className="text-xs text-slate-400 m-0">
                  No events or blocked time on this date.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Upcoming Events + Reminders */}
        <div className="space-y-5 min-w-0">
          <section className="crm-card p-5">
            <div className="flex items-center gap-2 pb-3 mb-3 border-b border-slate-100">
              <CalendarIcon size={16} className="text-teal-700" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900 m-0">
                Upcoming (4 Months)
              </h2>
            </div>

            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {upcomingEvents.length > 0 ? (
                upcomingEvents.map((ev, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg border border-slate-200/80 bg-slate-50/70"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-teal-700 tabular-nums">
                        {formatDate(ev.Event_Date)}
                      </span>
                      <span className="badge text-[10px]">{ev.Pipeline_Stage}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {ev.Contact_Name}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {ev.Service_Type}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 py-3 m-0">
                  No upcoming events in the next 4 months.
                </p>
              )}
            </div>
          </section>

          <section className="crm-card p-5">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Bell size={16} className="text-teal-700" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 m-0">
                  Active Reminders
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddReminder(true)}
                className="text-xs font-semibold text-teal-700 hover:text-teal-800 bg-transparent border-0 cursor-pointer"
              >
                + Add
              </button>
            </div>

            <div className="space-y-3">
              {reminders.length > 0 ? (
                reminders.map((rem) => (
                  <div
                    key={rem.Reminder_ID}
                    className="p-3 rounded-lg border border-slate-200/80 bg-slate-50/70 space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="badge badge-orange text-[10px]">
                        {rem.Reminder_Type}
                      </span>
                      <span className="badge text-[10px]">{rem.Channel}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {rem.Contact_Name}
                    </div>
                    {rem.Notes && (
                      <div className="text-xs text-slate-600">{rem.Notes}</div>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline w-full min-h-[32px] text-xs"
                      onClick={() =>
                        handleToggleReminder(rem.Reminder_ID, rem.Is_Completed)
                      }
                    >
                      Mark Completed
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 py-2 m-0">
                  No active reminders.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Add Reminder Modal */}
      {showAddReminder &&
        typeof window !== "undefined" &&
        createPortal(
          <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Add Reminder"
            onClick={() => setShowAddReminder(false)}
          >
            <div
              className="modal-box modal-sm"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h2 className="modal-title">Add Reminder</h2>
                <button
                  type="button"
                  onClick={() => setShowAddReminder(false)}
                  aria-label="Close modal"
                  className="modal-close"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleAddReminder} className="flex flex-col flex-1 min-h-0">
                <div className="modal-body">
                  <div className="form-group">
                    <label className="form-label required">Select Inquiry</label>
                    <select
                      value={newReminder.inquiryId}
                      onChange={(e) =>
                        setNewReminder({ ...newReminder, inquiryId: e.target.value })
                      }
                      required
                    >
                      <option value="">-- Select Contact --</option>
                      {inquiryOnlyEvents.map((ev) => (
                        <option key={ev.Inquiry_ID} value={ev.Inquiry_ID}>
                          {ev.Contact_Name} ({ev.Service_Type})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label required">Due Date</label>
                    <DatePicker
                      className="input"
                      value={newReminder.dueDate}
                      onChange={(val) =>
                        setNewReminder({ ...newReminder, dueDate: val || "" })
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Delivery Channel</label>
                    <select
                      value={newReminder.channel}
                      onChange={(e) =>
                        setNewReminder({ ...newReminder, channel: e.target.value })
                      }
                    >
                      <option value="Email">Email Only</option>
                      <option value="SMS">SMS Only</option>
                      <option value="Both">Email & SMS</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Notes</label>
                    <textarea
                      value={newReminder.notes}
                      onChange={(e) =>
                        setNewReminder({ ...newReminder, notes: e.target.value })
                      }
                      placeholder="Reminder details..."
                      rows={3}
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={() => setShowAddReminder(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-save"
                    disabled={addingReminder}
                  >
                    {addingReminder ? "Saving..." : "Save Reminder"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Block Time Modal */}
      {showBlockTimeModal &&
        typeof window !== "undefined" &&
        createPortal(
          <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Block Out Time"
            onClick={() => setShowBlockTimeModal(false)}
          >
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[540px]">
              <BlockTimeModal
                onSuccess={() => {
                  setShowBlockTimeModal(false);
                  fetchCalendarData();
                  showFeedback("Time blocked on calendar");
                }}
                onCancel={() => setShowBlockTimeModal(false)}
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
