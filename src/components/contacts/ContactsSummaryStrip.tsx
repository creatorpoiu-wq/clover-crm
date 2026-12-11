"use client";

import React from "react";
import { Users, Sparkles, UserCheck, Package } from "lucide-react";

interface PackageCount {
  name: string;
  count: number;
}

interface ContactsSummaryStripProps {
  totalCount: number;
  leadsCount: number;
  clientsCount: number;
  bookedPackagesCount: number;
  topPackages: PackageCount[];
  activeStatusFilter: string;
  activePackageFilter: string;
  onSelectAll: () => void;
  onSelectStatus: (status: "Lead" | "Client") => void;
  onToggleBookedPackages: () => void;
}

export default function ContactsSummaryStrip({
  totalCount,
  leadsCount,
  clientsCount,
  bookedPackagesCount,
  topPackages,
  activeStatusFilter,
  activePackageFilter,
  onSelectAll,
  onSelectStatus,
  onToggleBookedPackages,
}: ContactsSummaryStripProps) {
  const isAllActive =
    activeStatusFilter === "All" && activePackageFilter === "All";
  const isLeadsActive = activeStatusFilter === "Lead";
  const isClientsActive = activeStatusFilter === "Client";
  const isPackagesActive =
    activePackageFilter === "with_package" ||
    (activePackageFilter !== "All" && activePackageFilter !== "without_package");

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 min-w-0">
      {/* Total Contacts */}
      <button
        type="button"
        onClick={onSelectAll}
        className={`text-left rounded-xl p-3.5 sm:p-4 border transition-all cursor-pointer min-w-0 ${
          isAllActive
            ? "bg-white border-teal-500/70 ring-1 ring-teal-500/20 shadow-xs"
            : "bg-white border-slate-200/90 hover:border-slate-300"
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">
            Total Contacts
          </span>
          <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 inline-flex items-center justify-center shrink-0">
            <Users size={14} aria-hidden="true" />
          </span>
        </div>
        <div className="text-2xl font-extrabold text-slate-900 tabular-nums leading-none">
          {totalCount}
        </div>
        <div className="text-[11px] text-slate-400 mt-1.5 truncate">
          All directory records
        </div>
      </button>

      {/* Leads */}
      <button
        type="button"
        onClick={() => onSelectStatus("Lead")}
        className={`text-left rounded-xl p-3.5 sm:p-4 border transition-all cursor-pointer min-w-0 ${
          isLeadsActive
            ? "bg-amber-50/40 border-amber-400/80 ring-1 ring-amber-400/20 shadow-xs"
            : "bg-white border-slate-200/90 hover:border-slate-300"
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">
            Leads
          </span>
          <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 inline-flex items-center justify-center shrink-0">
            <Sparkles size={14} aria-hidden="true" />
          </span>
        </div>
        <div className="text-2xl font-extrabold text-slate-900 tabular-nums leading-none">
          {leadsCount}
        </div>
        <div className="text-[11px] text-slate-400 mt-1.5 truncate">
          {totalCount > 0
            ? `${Math.round((leadsCount / totalCount) * 100)}% of directory`
            : "Active prospects"}
        </div>
      </button>

      {/* Clients */}
      <button
        type="button"
        onClick={() => onSelectStatus("Client")}
        className={`text-left rounded-xl p-3.5 sm:p-4 border transition-all cursor-pointer min-w-0 ${
          isClientsActive
            ? "bg-emerald-50/40 border-emerald-500/70 ring-1 ring-emerald-500/20 shadow-xs"
            : "bg-white border-slate-200/90 hover:border-slate-300"
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">
            Clients
          </span>
          <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 inline-flex items-center justify-center shrink-0">
            <UserCheck size={14} aria-hidden="true" />
          </span>
        </div>
        <div className="text-2xl font-extrabold text-slate-900 tabular-nums leading-none">
          {clientsCount}
        </div>
        <div className="text-[11px] text-slate-400 mt-1.5 truncate">
          {totalCount > 0
            ? `${Math.round((clientsCount / totalCount) * 100)}% converted`
            : "Booked clients"}
        </div>
      </button>

      {/* Booked Packages */}
      <button
        type="button"
        onClick={onToggleBookedPackages}
        className={`text-left rounded-xl p-3.5 sm:p-4 border transition-all cursor-pointer min-w-0 ${
          isPackagesActive
            ? "bg-teal-50/40 border-teal-500/70 ring-1 ring-teal-500/20 shadow-xs"
            : "bg-white border-slate-200/90 hover:border-slate-300"
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">
            Booked Packages
          </span>
          <span className="w-7 h-7 rounded-lg bg-teal-50 text-teal-700 inline-flex items-center justify-center shrink-0">
            <Package size={14} aria-hidden="true" />
          </span>
        </div>
        <div className="text-2xl font-extrabold text-slate-900 tabular-nums leading-none">
          {bookedPackagesCount}
        </div>
        <div className="flex flex-wrap items-center gap-1 mt-1.5 min-w-0">
          {topPackages.length > 0 ? (
            topPackages.slice(0, 2).map((pkg) => (
              <span
                key={pkg.name}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-600 uppercase tracking-wide max-w-[115px] truncate"
              >
                <span className="truncate">{pkg.name}</span>
                <span className="text-slate-400">{pkg.count}</span>
              </span>
            ))
          ) : (
            <span className="text-[11px] text-slate-400 truncate">
              No packages assigned
            </span>
          )}
        </div>
      </button>
    </div>
  );
}
