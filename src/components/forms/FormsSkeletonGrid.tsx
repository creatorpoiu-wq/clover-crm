"use client";

export default function FormsSkeletonGrid() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading forms">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-4 w-24 rounded-full bg-slate-200" />
          <div className="h-7 w-52 rounded-lg bg-slate-200" />
          <div className="h-4 w-80 max-w-full rounded bg-slate-100" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-24 rounded-lg bg-slate-200" />
          <div className="h-9 w-28 rounded-lg bg-slate-300" />
        </div>
      </div>

      {/* Routing Summary Skeleton */}
      <div className="crm-card p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-200 shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3.5 w-32 rounded bg-slate-200" />
              <div className="h-3 w-44 max-w-full rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>

      {/* Form Cards Skeleton Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="crm-card overflow-hidden flex flex-col justify-between min-h-[240px]"
          >
            <div className="h-1.5 w-full bg-slate-200" />
            <div className="p-5 space-y-4 flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2 flex-1">
                  <div className="h-5 w-40 rounded bg-slate-200" />
                  <div className="h-3.5 w-full rounded bg-slate-100" />
                  <div className="h-3.5 w-2/3 rounded bg-slate-100" />
                </div>
                <div className="h-5 w-16 rounded-full bg-slate-200 shrink-0" />
              </div>

              <div className="flex items-center gap-2">
                <div className="h-5 w-24 rounded-full bg-slate-100" />
                <div className="h-5 w-20 rounded-full bg-slate-100" />
              </div>

              <div className="mt-auto pt-4 border-t border-slate-100 flex items-center gap-2">
                <div className="h-8 flex-1 rounded-lg bg-slate-200" />
                <div className="h-8 flex-1 rounded-lg bg-slate-100" />
                <div className="h-8 w-8 rounded-lg bg-slate-100" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
