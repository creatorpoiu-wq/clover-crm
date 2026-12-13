"use client";

import { useEffect, useState } from "react";
import { Download, Eye, Users, FileSpreadsheet, RefreshCw } from "lucide-react";

interface GuestRecord {
  email: string;
  name?: string;
  capturedAt?: string;
  lastSeenAt?: string;
  visitCount?: number;
}

interface DownloadLogRecord {
  email: string;
  resolution: string;
  scope: string;
  count: number;
  downloadedAt: string;
}

interface GalleryAnalyticsData {
  totalViews: number;
  uniqueGuests: number;
  totalDownloads: number;
  guests: GuestRecord[];
  downloadLogs: DownloadLogRecord[];
}

export default function GalleryAnalyticsTab({
  galleryId,
  galleryTitle,
}: {
  galleryId: string | number;
  galleryTitle?: string;
}) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<GalleryAnalyticsData>({
    totalViews: 0,
    uniqueGuests: 0,
    totalDownloads: 0,
    guests: [],
    downloadLogs: [],
  });

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/gallery-analytics?galleryId=${galleryId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success && json.analytics) {
        setData(json.analytics);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [galleryId]);

  const exportGuestsCsv = () => {
    const header = ["Email", "Name", "Visits", "Captured At", "Last Seen At"];
    const rows = data.guests.map((g) => [
      g.email,
      g.name || "",
      String(g.visitCount || 1),
      g.capturedAt || "",
      g.lastSeenAt || "",
    ]);
    const csv = [header, ...rows]
      .map((cols) =>
        cols.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(galleryTitle || "gallery").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-guests.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 m-0">
            Visitor &amp; Download Analytics
          </h2>
          <p className="text-xs text-slate-500 m-0 mt-0.5">
            Track gallery opens, captured guest emails, and high-res/web download activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {data.guests.length > 0 && (
            <button
              type="button"
              onClick={exportGuestsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <FileSpreadsheet size={14} /> Export Guests CSV
            </button>
          )}
          <button
            type="button"
            onClick={loadAnalytics}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Total Views
            <Eye size={15} className="text-teal-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {data.totalViews}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Captured Guests
            <Users size={15} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {data.uniqueGuests}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Photos Downloaded
            <Download size={15} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5">
            {data.totalDownloads}
          </div>
        </div>
      </div>

      {/* Captured Guests */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 m-0">
            Captured Visitors &amp; Guests ({data.guests.length})
          </h3>
        </div>
        {data.guests.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            No captured guest emails yet. Enable the Guest Email Gate in Settings to collect visitor emails.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-4 font-semibold">Guest</th>
                  <th className="py-2.5 px-4 font-semibold">Email</th>
                  <th className="py-2.5 px-4 font-semibold">Visits</th>
                  <th className="py-2.5 px-4 font-semibold">Last Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.guests.map((g) => (
                  <tr key={g.email}>
                    <td className="py-2.5 px-4 font-medium text-slate-800">
                      {g.name || "Guest"}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{g.email}</td>
                    <td className="py-2.5 px-4 text-slate-500">{g.visitCount || 1}</td>
                    <td className="py-2.5 px-4 text-slate-400">
                      {g.lastSeenAt ? new Date(g.lastSeenAt).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Download Logs */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 m-0">
            Recent Download Activity ({data.downloadLogs.length})
          </h3>
        </div>
        {data.downloadLogs.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            No downloads recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-4 font-semibold">Visitor</th>
                  <th className="py-2.5 px-4 font-semibold">Scope</th>
                  <th className="py-2.5 px-4 font-semibold">Resolution</th>
                  <th className="py-2.5 px-4 font-semibold">Items</th>
                  <th className="py-2.5 px-4 font-semibold">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.downloadLogs.map((log, i) => (
                  <tr key={`${log.downloadedAt}-${i}`}>
                    <td className="py-2.5 px-4 font-medium text-slate-800">
                      {log.email || "guest"}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 capitalize">{log.scope}</td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold uppercase text-[10px]">
                        {log.resolution === "web" ? "Web (2048px)" : "High-Res"}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{log.count || 1}</td>
                    <td className="py-2.5 px-4 text-slate-400">
                      {log.downloadedAt ? new Date(log.downloadedAt).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
