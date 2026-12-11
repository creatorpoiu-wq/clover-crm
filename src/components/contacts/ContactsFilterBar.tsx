"use client";

import React from "react";
import { Search, X } from "lucide-react";

interface OptionWithCount {
  value: string;
  label: string;
  count: number;
}

interface ContactsFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusChange: (value: string) => void;
  sourceFilter: string;
  onSourceChange: (value: string) => void;
  packageFilter: string;
  onPackageChange: (value: string) => void;
  totalCount: number;
  leadsCount: number;
  clientsCount: number;
  withPackageCount: number;
  withoutPackageCount: number;
  sourceOptions: OptionWithCount[];
  packageOptions: OptionWithCount[];
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

export default function ContactsFilterBar({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  sourceFilter,
  onSourceChange,
  packageFilter,
  onPackageChange,
  totalCount,
  leadsCount,
  clientsCount,
  withPackageCount,
  withoutPackageCount,
  sourceOptions,
  packageOptions,
  hasActiveFilters,
  onClearFilters,
}: ContactsFilterBarProps) {
  return (
    <div className="crm-card p-3.5 sm:p-4 flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 min-w-0">
      {/* Search Input */}
      <div className="relative flex-1 min-w-0">
        <Search
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          placeholder="Search by name, email, or phone..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9 w-full"
        />
      </div>

      {/* Filters Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:items-center gap-2 shrink-0">
        <select
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
          aria-label="Filter by status"
          className="lg:w-44 text-sm"
        >
          <option value="All">All Statuses ({totalCount})</option>
          <option value="Lead">Leads ({leadsCount})</option>
          <option value="Client">Clients ({clientsCount})</option>
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => onSourceChange(e.target.value)}
          aria-label="Filter by lead source"
          className="lg:w-48 text-sm"
        >
          <option value="All">All Sources</option>
          {sourceOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label} ({opt.count})
            </option>
          ))}
        </select>

        <select
          value={packageFilter}
          onChange={(e) => onPackageChange(e.target.value)}
          aria-label="Filter by package"
          className="lg:w-48 text-sm"
        >
          <option value="All">All Packages</option>
          <option value="with_package">
            With Package ({withPackageCount})
          </option>
          <option value="without_package">
            No Package ({withoutPackageCount})
          </option>
          {packageOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label} ({opt.count})
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border-0 cursor-pointer whitespace-nowrap transition-colors"
          >
            <X size={13} aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>
    </div>
  );
}
