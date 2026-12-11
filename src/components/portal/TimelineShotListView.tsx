"use client";

import { useState } from "react";
import {
  Clock,
  Camera,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Printer,
  Sparkles,
  CheckCircle2,
  MapPin,
  Users,
} from "lucide-react";
import {
  DEFAULT_SHOT_LIST,
  DEFAULT_WEDDING_TIMELINE,
  SHOT_LIST_GROUPS,
  type ShotListItem,
  type TimelineBlock,
} from "@/lib/portal-planning-utils";

interface TimelineShotListViewProps {
  initialTimeline: TimelineBlock[];
  initialShotList: ShotListItem[];
  eventTitle: string;
  eventDate?: string | null;
  brandColor: string;
  onSave: (timeline: TimelineBlock[], shotList: ShotListItem[]) => Promise<boolean>;
}

export default function TimelineShotListView({
  initialTimeline,
  initialShotList,
  eventTitle,
  eventDate,
  brandColor,
  onSave,
}: TimelineShotListViewProps) {
  const [subTab, setSubTab] = useState<"timeline" | "shots">("timeline");
  const [timeline, setTimeline] = useState<TimelineBlock[]>(initialTimeline || []);
  const [shotList, setShotList] = useState<ShotListItem[]>(initialShotList || []);
  const [saving, setSaving] = useState(false);
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Quick-add shot state
  const [newShotGroup, setNewShotGroup] = useState<string>(SHOT_LIST_GROUPS[3]);
  const [newShotTitle, setNewShotTitle] = useState("");
  const [newShotPeople, setNewShotPeople] = useState("");

  const markDirty = () => {
    setHasUnsaved(true);
    setSavedNotice(false);
  };

  const addTimelineBlock = () => {
    setTimeline((prev) => [
      ...prev,
      {
        id: `tl-${Date.now()}`,
        time: "3:00 PM",
        title: "",
        location: "",
        notes: "",
      },
    ]);
    markDirty();
  };

  const updateBlock = (id: string, patch: Partial<TimelineBlock>) => {
    setTimeline((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    markDirty();
  };

  const removeBlock = (id: string) => {
    setTimeline((prev) => prev.filter((b) => b.id !== id));
    markDirty();
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= timeline.length) return;
    setTimeline((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
    markDirty();
  };

  const loadSampleTimeline = () => {
    setTimeline(
      DEFAULT_WEDDING_TIMELINE.map((b, i) => ({ ...b, id: `tl-${Date.now()}-${i}` }))
    );
    markDirty();
  };

  const loadSampleShots = () => {
    setShotList(
      DEFAULT_SHOT_LIST.map((s, i) => ({ ...s, id: `sh-${Date.now()}-${i}` }))
    );
    markDirty();
  };

  const addShot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShotTitle.trim()) return;
    setShotList((prev) => [
      ...prev,
      {
        id: `sh-${Date.now()}`,
        group: newShotGroup,
        title: newShotTitle.trim(),
        people: newShotPeople.trim(),
        checked: false,
      },
    ]);
    setNewShotTitle("");
    setNewShotPeople("");
    markDirty();
  };

  const toggleShot = (id: string) => {
    setShotList((prev) =>
      prev.map((s) => (s.id === id ? { ...s, checked: !s.checked } : s))
    );
    markDirty();
  };

  const removeShot = (id: string) => {
    setShotList((prev) => prev.filter((s) => s.id !== id));
    markDirty();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const ok = await onSave(timeline, shotList);
      if (ok) {
        setHasUnsaved(false);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3500);
      }
    } finally {
      setSaving(false);
    }
  };

  const openPrintableSheet = () => {
    const win = window.open("", "_blank");
    if (!win) return;
    const tlRows = timeline
      .map(
        (b) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-weight:700;white-space:nowrap;width:110px;">${b.time || "TBD"}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;">
          <div style="font-weight:700;">${b.title || "Untitled"}</div>
          ${b.location ? `<div style="font-size:12px;color:#64748b;">Location: ${b.location}</div>` : ""}
          ${b.notes ? `<div style="font-size:12px;color:#475569;margin-top:2px;">${b.notes}</div>` : ""}
        </td>
      </tr>`
      )
      .join("");

    const shotRows = shotList
      .map(
        (s) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;width:28px;">${s.checked ? "&#9745;" : "&#9744;"}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:12px;color:#64748b;white-space:nowrap;">${s.group}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-weight:600;">${s.title}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-size:12px;color:#475569;">${s.people || "—"}</td>
      </tr>`
      )
      .join("");

    win.document.write(`<!doctype html><html><head><title>${eventTitle} — Timeline & Shot List</title></head>
      <body style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;max-width:820px;margin:32px auto;padding:0 20px;color:#1c1d22;">
        <h1 style="margin:0 0 4px;">${eventTitle} — Shoot Day Plan</h1>
        <p style="margin:0 0 24px;color:#64748b;font-size:14px;">${eventDate ? `Event Date: ${eventDate}` : "Event Planning Sheet"}</p>
        <h2 style="font-size:16px;border-bottom:2px solid #1c1d22;padding-bottom:6px;margin-top:24px;">Event Day Timeline</h2>
        <table style="width:100%;border-collapse:collapse;margin-bottom:28px;">${tlRows || "<tr><td style='padding:12px;color:#64748b;'>No timeline blocks added yet.</td></tr>"}</table>
        <h2 style="font-size:16px;border-bottom:2px solid #1c1d22;padding-bottom:6px;">Must-Have Family &amp; Detail Shot List</h2>
        <table style="width:100%;border-collapse:collapse;">${shotRows || "<tr><td style='padding:12px;color:#64748b;'>No shots added yet.</td></tr>"}</table>
        <script>window.print();</script>
      </body></html>`);
    win.document.close();
  };

  const completedShots = shotList.filter((s) => s.checked).length;

  return (
    <div className="animate-fade-in space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1C1D22] tracking-tight m-0">
            Timeline &amp; Shot List
          </h1>
          <p className="text-sm text-[#6B6E76] mt-1 mb-0">
            Collaborate directly with your photographer on your day-of schedule and must-have family portraits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openPrintableSheet}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E6E3DC] bg-white text-xs font-semibold text-[#1C1D22] hover:bg-[#FAF9F6] cursor-pointer"
          >
            <Printer size={14} /> Print Sheet
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white border-0 cursor-pointer disabled:opacity-60 transition-opacity"
            style={{ backgroundColor: brandColor || "#1C1D22" }}
          >
            <Save size={14} />
            {saving ? "Saving..." : hasUnsaved ? "Save Changes" : "Saved"}
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-[#EEF4F0] border border-[#D4E5DA] text-[#2F533E] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={15} /> Your timeline &amp; shot list have been saved and shared with your photographer.
        </div>
      )}

      {/* Sub-tab switcher */}
      <div className="inline-flex p-1 rounded-full bg-[#F3F1EC] border border-[#E6E3DC]">
        <button
          type="button"
          onClick={() => setSubTab("timeline")}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold border-0 cursor-pointer transition-colors ${
            subTab === "timeline"
              ? "bg-[#1C1D22] text-white"
              : "bg-transparent text-[#6B6E76] hover:text-[#1C1D22]"
          }`}
        >
          <Clock size={13} /> Day-Of Timeline ({timeline.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("shots")}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold border-0 cursor-pointer transition-colors ${
            subTab === "shots"
              ? "bg-[#1C1D22] text-white"
              : "bg-transparent text-[#6B6E76] hover:text-[#1C1D22]"
          }`}
        >
          <Camera size={13} /> Must-Have Shots ({completedShots}/{shotList.length})
        </button>
      </div>

      {/* TIMELINE BUILDER */}
      {subTab === "timeline" && (
        <div className="bg-white rounded-2xl border border-[#E8E6E1] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFECE6]">
            <div>
              <div className="text-[11px] uppercase tracking-[0.06em] font-semibold text-[#7C7F87]">
                Event Schedule
              </div>
              <div className="text-sm font-semibold text-[#1C1D22]">
                {timeline.length === 0
                  ? "Start from scratch or load a classic wedding timeline"
                  : `${timeline.length} scheduled ${timeline.length === 1 ? "block" : "blocks"}`}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {timeline.length === 0 && (
                <button
                  type="button"
                  onClick={loadSampleTimeline}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF9F6] border border-[#E6E3DC] text-xs font-semibold text-[#1C1D22] hover:bg-[#F1EFE9] cursor-pointer"
                >
                  <Sparkles size={13} /> Load Sample Wedding Timeline
                </button>
              )}
              <button
                type="button"
                onClick={addTimelineBlock}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1C1D22] text-white text-xs font-semibold border-0 cursor-pointer hover:opacity-90"
              >
                <Plus size={13} /> Add Time Block
              </button>
            </div>
          </div>

          {timeline.length === 0 ? (
            <div className="py-10 text-center bg-[#FAF9F6] rounded-xl border border-dashed border-[#DFDCD4]">
              <Clock size={28} className="text-[#A8ABB2] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#1C1D22] mb-1">
                No timeline blocks yet
              </p>
              <p className="text-xs text-[#6B6E76] mb-4 max-w-sm mx-auto">
                Map out getting ready, ceremony, golden hour portraits, and reception highlights so everyone stays stress-free.
              </p>
              <button
                type="button"
                onClick={loadSampleTimeline}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1C1D22] text-white text-xs font-semibold border-0 cursor-pointer"
              >
                <Sparkles size={13} /> Start with Classic 8-Hour Timeline
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {timeline.map((block, index) => (
                <div
                  key={block.id}
                  className="rounded-xl border border-[#E6E3DC] bg-[#FAF9F6] p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] uppercase tracking-[0.06em] font-semibold text-[#7C7F87] mb-1">
                        Time
                      </label>
                      <input
                        type="text"
                        value={block.time}
                        placeholder="e.g. 2:30 PM"
                        onChange={(e) => updateBlock(block.id, { time: e.target.value })}
                        className="w-full rounded-lg border border-[#E6E3DC] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#1C1D22]"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-[10px] uppercase tracking-[0.06em] font-semibold text-[#7C7F87] mb-1">
                        Moment / Activity
                      </label>
                      <input
                        type="text"
                        value={block.title}
                        placeholder="e.g. First Look & Portraits"
                        onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                        className="w-full rounded-lg border border-[#E6E3DC] bg-white px-2.5 py-1.5 text-sm font-medium text-[#1C1D22]"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] uppercase tracking-[0.06em] font-semibold text-[#7C7F87] mb-1">
                        Location
                      </label>
                      <div className="relative">
                        <MapPin
                          size={13}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7C7F87]"
                        />
                        <input
                          type="text"
                          value={block.location}
                          placeholder="Suite, Chapel, Lawn..."
                          onChange={(e) => updateBlock(block.id, { location: e.target.value })}
                          className="w-full rounded-lg border border-[#E6E3DC] bg-white pl-7 pr-2.5 py-1.5 text-sm text-[#1C1D22]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
                    <input
                      type="text"
                      value={block.notes}
                      placeholder="Notes for photographer (who should be present, special items...)"
                      onChange={(e) => updateBlock(block.id, { notes: e.target.value })}
                      className="flex-1 rounded-lg border border-[#E6E3DC] bg-white px-2.5 py-1.5 text-xs text-[#6B6E76]"
                    />
                    <div className="flex items-center gap-1 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={() => moveBlock(index, -1)}
                        disabled={index === 0}
                        className="p-1.5 rounded-lg border border-[#E6E3DC] bg-white text-[#6B6E76] hover:text-[#1C1D22] disabled:opacity-35 cursor-pointer"
                        title="Move earlier"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(index, 1)}
                        disabled={index === timeline.length - 1}
                        className="p-1.5 rounded-lg border border-[#E6E3DC] bg-white text-[#6B6E76] hover:text-[#1C1D22] disabled:opacity-35 cursor-pointer"
                        title="Move later"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBlock(block.id)}
                        className="p-1.5 rounded-lg border border-[#E6E3DC] bg-white text-[#6B6E76] hover:text-red-600 cursor-pointer"
                        title="Remove block"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SHOT LIST BUILDER */}
      {subTab === "shots" && (
        <div className="bg-white rounded-2xl border border-[#E8E6E1] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFECE6]">
            <div>
              <div className="text-[11px] uppercase tracking-[0.06em] font-semibold text-[#7C7F87]">
                Family &amp; Priority Shot List
              </div>
              <div className="text-sm font-semibold text-[#1C1D22]">
                List important family groupings and meaningful moments so nothing is missed.
              </div>
            </div>
            {shotList.length === 0 && (
              <button
                type="button"
                onClick={loadSampleShots}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF9F6] border border-[#E6E3DC] text-xs font-semibold text-[#1C1D22] hover:bg-[#F1EFE9] cursor-pointer"
              >
                <Sparkles size={13} /> Load Essential Shot List
              </button>
            )}
          </div>

          {/* Add new shot form */}
          <form
            onSubmit={addShot}
            className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
          >
            <div className="sm:col-span-3">
              <label className="block text-[10px] uppercase tracking-[0.06em] font-semibold text-[#7C7F87] mb-1">
                Category
              </label>
              <select
                value={newShotGroup}
                onChange={(e) => setNewShotGroup(e.target.value)}
                className="w-full rounded-lg border border-[#E6E3DC] bg-white px-2.5 py-2 text-xs font-medium text-[#1C1D22]"
              >
                {SHOT_LIST_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[10px] uppercase tracking-[0.06em] font-semibold text-[#7C7F87] mb-1">
                Photo / Grouping
              </label>
              <input
                type="text"
                value={newShotTitle}
                onChange={(e) => setNewShotTitle(e.target.value)}
                placeholder="e.g. Couple with Aunt Maria & cousins"
                className="w-full rounded-lg border border-[#E6E3DC] bg-white px-2.5 py-2 text-xs text-[#1C1D22]"
                required
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[10px] uppercase tracking-[0.06em] font-semibold text-[#7C7F87] mb-1">
                Names / Notes
              </label>
              <input
                type="text"
                value={newShotPeople}
                onChange={(e) => setNewShotPeople(e.target.value)}
                placeholder="Names for photographer"
                className="w-full rounded-lg border border-[#E6E3DC] bg-white px-2.5 py-2 text-xs text-[#1C1D22]"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#1C1D22] text-white text-xs font-semibold border-0 cursor-pointer hover:opacity-90"
              >
                <Plus size={14} /> Add Shot
              </button>
            </div>
          </form>

          {shotList.length === 0 ? (
            <div className="py-10 text-center bg-[#FAF9F6] rounded-xl border border-dashed border-[#DFDCD4]">
              <Camera size={28} className="text-[#A8ABB2] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#1C1D22] mb-1">
                No shots added yet
              </p>
              <p className="text-xs text-[#6B6E76] mb-4 max-w-sm mx-auto">
                Add key family combinations or load our studio checklist to customize.
              </p>
              <button
                type="button"
                onClick={loadSampleShots}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1C1D22] text-white text-xs font-semibold border-0 cursor-pointer"
              >
                <Sparkles size={13} /> Load Essential Shot List
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {SHOT_LIST_GROUPS.map((group) => {
                const items = shotList.filter((s) => s.group === group);
                if (items.length === 0) return null;
                return (
                  <div key={group} className="space-y-2">
                    <div className="text-[11px] uppercase tracking-[0.06em] font-bold text-[#7C7F87] flex items-center justify-between">
                      <span>{group}</span>
                      <span>
                        {items.filter((i) => i.checked).length}/{items.length}
                      </span>
                    </div>
                    <div className="divide-y divide-[#EFECE6] rounded-xl border border-[#E6E3DC] bg-[#FAF9F6] overflow-hidden">
                      {items.map((shot) => (
                        <div
                          key={shot.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-[#FAF9F6] transition-colors"
                        >
                          <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={shot.checked}
                              onChange={() => toggleShot(shot.id)}
                              className="mt-1 rounded accent-[#1C1D22]"
                            />
                            <div className="min-w-0">
                              <div
                                className={`text-sm font-medium ${
                                  shot.checked
                                    ? "line-through text-[#9A9DA6]"
                                    : "text-[#1C1D22]"
                                }`}
                              >
                                {shot.title}
                              </div>
                              {shot.people && (
                                <div className="text-xs text-[#6B6E76] flex items-center gap-1 mt-0.5">
                                  <Users size={11} /> {shot.people}
                                </div>
                              )}
                            </div>
                          </label>
                          <button
                            type="button"
                            onClick={() => removeShot(shot.id)}
                            className="p-1.5 rounded-lg text-[#9A9DA6] hover:text-red-600 bg-transparent border-0 cursor-pointer shrink-0"
                            title="Remove shot"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
