"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Image as ImageIcon,
  Video,
  Layers,
  Copy,
  ExternalLink,
  Calendar,
  Search,
  Lock,
  Check,
  Trash2,
  X,
  ArrowUpRight,
  FolderOpen,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Gallery {
  Gallery_ID: number;
  Title: string;
  Client_Name: string | null;
  Event_Date: string | null;
  Gallery_Type: "photos" | "videos" | "both";
  Cover_Image: string | null;
  Slug: string;
  Is_Published: boolean;
  Password?: string | null;
  Photo_Count: number;
  Video_Count: number;
}

export default function GalleriesList() {
  const [galleries, setGalleries] = useState<Gallery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "photos" | "videos" | "both">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [customDomain, setCustomDomain] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  // Create modal state
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [newEventDate, setNewEventDate] = useState("");
  const [newType, setNewType] = useState<"photos" | "videos" | "both">("photos");
  const [newSlug, setNewSlug] = useState("");
  const [createError, setCreateError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Delete confirmation modal
  const [deletingGallery, setDeletingGallery] = useState<Gallery | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const router = useRouter();

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    fetchGalleries();
  }, []);

  useEffect(() => {
    if (!isNewModalOpen && !deletingGallery) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsNewModalOpen(false);
        setDeletingGallery(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isNewModalOpen, deletingGallery]);

  const fetchGalleries = async () => {
    try {
      const res = await fetch("/api/galleries");
      const data = await res.json();
      if (data.success) {
        setGalleries(data.data || []);
        if (data.customDomain) setCustomDomain(data.customDomain);
      } else {
        setError(data.error || "Failed to load galleries.");
      }
    } catch {
      setError("Failed to fetch galleries.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError("");
    if (!newTitle.trim() || !newSlug.trim()) {
      setCreateError("Please enter a title and URL slug.");
      return;
    }

    setIsCreating(true);
    try {
      const res = await fetch("/api/galleries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          Title: newTitle.trim(),
          Client_Name: newClientName.trim() || null,
          Event_Date: newEventDate || null,
          Slug: newSlug.trim(),
          Gallery_Type: newType,
        }),
      });
      const data = await res.json();

      if (data.success) {
        setIsNewModalOpen(false);
        router.push(`/dashboard/galleries/${data.data.Gallery_ID}`);
      } else {
        setCreateError(data.error || "Failed to create gallery.");
      }
    } catch {
      setCreateError("Network error occurred while creating gallery.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteGallery = async () => {
    if (!deletingGallery) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/galleries/${deletingGallery.Gallery_ID}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setGalleries((prev) => prev.filter((g) => g.Gallery_ID !== deletingGallery.Gallery_ID));
        setDeletingGallery(null);
        showToast("Gallery deleted");
      } else {
        showToast(data.error || "Failed to delete gallery");
      }
    } catch {
      showToast("Failed to delete gallery");
    } finally {
      setIsDeleting(false);
    }
  };

  const generateSlug = (title: string) => {
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");
    setNewSlug(slug);
  };

  const getBaseUrl = () => {
    if (customDomain) {
      return customDomain.startsWith("http") ? customDomain : `https://${customDomain}`;
    }
    return typeof window !== "undefined" ? window.location.origin : "";
  };

  const copyLink = (slug: string) => {
    const url = `${getBaseUrl()}/gallery/${slug}`;
    navigator.clipboard.writeText(url);
    showToast("Gallery link copied to clipboard");
  };

  const formatLocalDate = (dateStr: string) => {
    const dateOnly = dateStr.split("T")[0];
    const parts = dateOnly.split("-").map(Number);
    if (parts.length === 3 && parts.every(Number.isFinite)) {
      return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
    return new Date(dateStr).toLocaleDateString();
  };

  const stats = useMemo(() => {
    const published = galleries.filter((g) => g.Is_Published).length;
    const totalPhotos = galleries.reduce((sum, g) => sum + (g.Photo_Count || 0), 0);
    const totalVideos = galleries.reduce((sum, g) => sum + (g.Video_Count || 0), 0);
    return { total: galleries.length, published, totalPhotos, totalVideos };
  }, [galleries]);

  const filteredGalleries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return galleries.filter((g) => {
      const matchesType = typeFilter === "all" || g.Gallery_Type === typeFilter;
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "published" ? g.Is_Published : !g.Is_Published);
      const matchesSearch =
        !q ||
        g.Title?.toLowerCase().includes(q) ||
        g.Client_Name?.toLowerCase().includes(q) ||
        g.Slug?.toLowerCase().includes(q);
      return matchesType && matchesStatus && matchesSearch;
    });
  }, [galleries, typeFilter, statusFilter, searchQuery]);

  const getIconForType = (type: string) => {
    if (type === "photos") return <ImageIcon size={13} />;
    if (type === "videos") return <Video size={13} />;
    return <Layers size={13} />;
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Client Galleries
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Deliver curated photo and film collections with proofing, downloads, and print sales.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreateError("");
            setNewTitle("");
            setNewClientName("");
            setNewEventDate("");
            setNewSlug("");
            setNewType("photos");
            setIsNewModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus size={17} /> New Gallery
        </button>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="crm-card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Collections</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{stats.total}</div>
        </div>
        <div className="crm-card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Published</div>
          <div className="text-2xl font-extrabold text-teal-700 mt-1 tabular-nums">{stats.published}</div>
        </div>
        <div className="crm-card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Photos</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{stats.totalPhotos.toLocaleString()}</div>
        </div>
        <div className="crm-card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Films</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{stats.totalVideos.toLocaleString()}</div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="crm-card p-3 sm:p-4 mb-6 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search galleries by title, client, or URL slug..."
            className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-teal-600 focus:outline-none text-sm text-slate-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(["all", "published", "draft"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  statusFilter === status
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="tabs-scroll border-b-0 gap-1.5">
            {(["all", "photos", "videos", "both"] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(type)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize border transition-colors cursor-pointer whitespace-nowrap ${
                  typeFilter === type
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          {error}
        </div>
      )}

      {/* Gallery Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="crm-card overflow-hidden animate-pulse">
              <div className="aspect-[16/10] bg-slate-200/70" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 bg-slate-200 rounded w-2/3" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredGalleries.length === 0 ? (
        <div className="crm-card p-10 sm:p-16 text-center border-dashed">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
            <FolderOpen size={28} />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-1">
            {galleries.length === 0 ? "No galleries yet" : "No matching galleries"}
          </h3>
          <p className="text-sm text-slate-500 max-w-sm mx-auto mb-5">
            {galleries.length === 0
              ? "Create your first client gallery to upload photos, enable proofing, and share a branded link."
              : "Try adjusting your search query or filters."}
          </p>
          {galleries.length === 0 && (
            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
            >
              <Plus size={16} /> Create Gallery
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGalleries.map((gallery) => (
            <div
              key={gallery.Gallery_ID}
              className="crm-card overflow-hidden flex flex-col group hover:border-slate-300 hover:shadow-md transition-all"
            >
              <Link
                href={`/dashboard/galleries/${gallery.Gallery_ID}`}
                className="block relative aspect-[16/10] bg-slate-100 overflow-hidden"
              >
                {gallery.Cover_Image ? (
                  <img
                    src={gallery.Cover_Image}
                    alt={gallery.Title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-300">
                    <ImageIcon size={36} />
                    <span className="text-xs font-medium mt-1.5 text-slate-400">No cover photo</span>
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent pointer-events-none" />

                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  {gallery.Password && (
                    <span
                      title="Password protected"
                      className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-900/75 text-white backdrop-blur-xs"
                    >
                      <Lock size={12} />
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${
                      gallery.Is_Published
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-white/90 text-slate-700"
                    }`}
                  >
                    {gallery.Is_Published ? "Published" : "Draft"}
                  </span>
                </div>

                <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 bg-black/60 backdrop-blur-xs text-white px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize">
                  {getIconForType(gallery.Gallery_Type)}
                  <span>{gallery.Gallery_Type}</span>
                </div>
              </Link>

              <div className="p-4 flex-1 flex flex-col">
                <Link
                  href={`/dashboard/galleries/${gallery.Gallery_ID}`}
                  className="text-base font-bold text-slate-900 hover:text-teal-700 transition-colors truncate"
                >
                  {gallery.Title}
                </Link>

                <div className="text-xs text-slate-500 mt-1 flex items-center flex-wrap gap-x-2 gap-y-1">
                  <span className="truncate">{gallery.Client_Name || "No client assigned"}</span>
                  {gallery.Event_Date && (
                    <>
                      <span className="text-slate-300">•</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={11} />
                        {formatLocalDate(gallery.Event_Date)}
                      </span>
                    </>
                  )}
                </div>

                <div className="mt-auto pt-3.5 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-xs font-medium text-slate-500 tabular-nums">
                    {(gallery.Gallery_Type === "photos" || gallery.Gallery_Type === "both") && (
                      <span>{gallery.Photo_Count || 0} photos</span>
                    )}
                    {gallery.Gallery_Type === "both" && <span className="mx-1.5 text-slate-300">•</span>}
                    {(gallery.Gallery_Type === "videos" || gallery.Gallery_Type === "both") && (
                      <span>{gallery.Video_Count || 0} films</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => copyLink(gallery.Slug)}
                      title="Copy client link"
                      aria-label="Copy client link"
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <Copy size={15} />
                    </button>
                    {gallery.Is_Published && (
                      <Link
                        href={`${getBaseUrl()}/gallery/${gallery.Slug}`}
                        target="_blank"
                        title="Open live gallery"
                        aria-label="Open live gallery"
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                      >
                        <ExternalLink size={15} />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeletingGallery(gallery)}
                      title="Delete gallery"
                      aria-label="Delete gallery"
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                    <Link
                      href={`/dashboard/galleries/${gallery.Gallery_ID}`}
                      className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                    >
                      Manage <ArrowUpRight size={13} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-full shadow-lg text-sm font-medium flex items-center gap-2">
          <Check size={15} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Create New Gallery Modal */}
      {isNewModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Create new gallery"
          onClick={() => setIsNewModalOpen(false)}
        >
          <div className="modal-box max-w-[500px] w-full p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Create New Gallery</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  A starter album is created automatically so you can upload right away.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setIsNewModalOpen(false)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {createError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateGallery} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Collection Title *
                </label>
                <input
                  autoFocus
                  required
                  type="text"
                  value={newTitle}
                  onChange={(e) => {
                    setNewTitle(e.target.value);
                    generateSlug(e.target.value);
                  }}
                  placeholder="e.g. Emma & Alex Wedding"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Client Name
                  </label>
                  <input
                    type="text"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="e.g. Emma & Alex"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Event Date
                  </label>
                  <input
                    type="date"
                    value={newEventDate}
                    onChange={(e) => setNewEventDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  URL Slug *
                </label>
                <div className="flex items-stretch">
                  <span className="px-3 py-2.5 bg-slate-100 border border-slate-300 border-r-0 rounded-l-lg text-slate-500 text-xs font-medium flex items-center">
                    /gallery/
                  </span>
                  <input
                    required
                    type="text"
                    value={newSlug}
                    onChange={(e) => setNewSlug(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-r-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Gallery Type
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: "photos", label: "Photos", icon: <ImageIcon size={18} /> },
                      { id: "videos", label: "Videos", icon: <Video size={18} /> },
                      { id: "both", label: "Both", icon: <Layers size={18} /> },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewType(opt.id)}
                      className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                        newType === opt.id
                          ? "border-teal-700 bg-teal-50/60 text-teal-800"
                          : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                      }`}
                    >
                      {opt.icon}
                      <span className="text-xs font-bold">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="btn-outline px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {isCreating ? "Creating..." : "Create Gallery"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingGallery && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Delete gallery"
          onClick={() => !isDeleting && setDeletingGallery(null)}
        >
          <div className="modal-box max-w-[420px] w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-extrabold text-slate-900 mb-2">Delete Gallery?</h2>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              This will permanently remove <strong>{deletingGallery.Title}</strong> along with its albums and media entries. This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingGallery(null)}
                className="btn-outline px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDeleteGallery}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
