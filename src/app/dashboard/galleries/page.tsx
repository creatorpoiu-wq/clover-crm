"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Image as ImageIcon,
  Video,
  Layers,
  Check,
  X,
  FolderOpen,
  ShoppingCart,
  Kanban,
  ExternalLink,
  Copy,
  Download,
  KeyRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import GalleriesFilterBar, {
  GalleryStatusFilter,
  GalleryTypeFilter,
} from "@/components/galleries/GalleriesFilterBar";
import GalleryCollectionCard, {
  GalleryCollectionRecord,
  formatMediaCount,
} from "@/components/galleries/GalleryCollectionCard";
import AssignGalleryClientModal from "@/components/galleries/AssignGalleryClientModal";

export default function GalleriesList() {
  const [galleries, setGalleries] = useState<GalleryCollectionRecord[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<GalleryTypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<GalleryStatusFilter>("all");
  const [customDomain, setCustomDomain] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [copiedGalleryId, setCopiedGalleryId] = useState<number | null>(null);

  // Create modal state
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [newEventDate, setNewEventDate] = useState("");
  const [newType, setNewType] = useState<"photos" | "videos" | "both">(
    "photos"
  );
  const [newSlug, setNewSlug] = useState("");
  const [createError, setCreateError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Assign client modal state
  const [assigningGallery, setAssigningGallery] =
    useState<GalleryCollectionRecord | null>(null);

  // Delete confirmation modal
  const [deletingGallery, setDeletingGallery] =
    useState<GalleryCollectionRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Lightroom Classic Plugin modal
  const [isLrModalOpen, setIsLrModalOpen] = useState(false);
  const [lrKeyHint, setLrKeyHint] = useState<string | null>(null);
  const [lrFullToken, setLrFullToken] = useState<string>("");
  const [lrGeneratingKey, setLrGeneratingKey] = useState(false);
  const [lrCopied, setLrCopied] = useState(false);

  const router = useRouter();

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    fetchGalleries();
    fetch("/api/contacts")
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.contacts)) {
          setContacts(d.contacts);
        }
      })
      .catch(() => {});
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
        setGalleries((prev) =>
          prev.filter((g) => g.Gallery_ID !== deletingGallery.Gallery_ID)
        );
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
      return customDomain.startsWith("http")
        ? customDomain
        : `https://${customDomain}`;
    }
    return typeof window !== "undefined" ? window.location.origin : "";
  };

  const copyLink = (gallery: GalleryCollectionRecord) => {
    const url = `${getBaseUrl()}/gallery/${gallery.Slug}`;
    navigator.clipboard.writeText(url);
    setCopiedGalleryId(gallery.Gallery_ID);
    setTimeout(() => {
      setCopiedGalleryId((prev) =>
        prev === gallery.Gallery_ID ? null : prev
      );
    }, 2000);
    showToast("Gallery link copied to clipboard");
  };

  const stats = useMemo(() => {
    const published = galleries.filter((g) => g.Is_Published).length;
    const draft = galleries.length - published;
    const totalPhotos = galleries.reduce(
      (sum, g) => sum + (g.Photo_Count || 0),
      0
    );
    const totalVideos = galleries.reduce(
      (sum, g) => sum + (g.Video_Count || 0),
      0
    );
    const unassigned = galleries.filter((g) => !g.Client_Name?.trim()).length;

    const typeCounts = {
      all: galleries.length,
      photos: galleries.filter((g) => g.Gallery_Type === "photos").length,
      videos: galleries.filter((g) => g.Gallery_Type === "videos").length,
      both: galleries.filter((g) => g.Gallery_Type === "both").length,
    };

    return {
      total: galleries.length,
      published,
      draft,
      totalPhotos,
      totalVideos,
      unassigned,
      statusCounts: { all: galleries.length, published, draft },
      typeCounts,
    };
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

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setTypeFilter("all");
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 overflow-x-clip">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 m-0">
            Galleries
          </h1>
          <p className="text-sm text-slate-500 mt-1 mb-0">
            Deliver curated photo and film collections with proofing, downloads,
            and print sales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsLrModalOpen(true);
              fetch("/api/widget/token")
                .then((r) => r.json())
                .then((d) => {
                  if (d.success && d.hint) setLrKeyHint(d.hint);
                })
                .catch(() => {});
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
          >
            <Download size={14} /> Lightroom Plugin
          </button>
          <Link
            href="/dashboard/store"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold no-underline transition-colors"
          >
            <ShoppingCart size={13} className="text-teal-700" />
            <span>Print Store</span>
            <ExternalLink size={11} className="text-slate-400" />
          </Link>
          <Link
            href="/dashboard/pipeline"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold no-underline transition-colors"
          >
            <Kanban size={13} className="text-teal-700" />
            <span>Projects</span>
            <ExternalLink size={11} className="text-slate-400" />
          </Link>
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
            className="inline-flex items-center justify-center gap-2 bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-xs border-0 transition-colors cursor-pointer shrink-0"
          >
            <Plus size={17} /> New Gallery
          </button>
        </div>
      </div>

      {/* Top Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="crm-card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Collections
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {stats.total}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {stats.unassigned > 0
              ? `${stats.unassigned} unassigned`
              : "All linked to clients"}
          </div>
        </div>

        <div className="crm-card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Published
          </div>
          <div className="text-2xl font-extrabold text-teal-700 mt-1 tabular-nums">
            {stats.published}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {formatMediaCount(stats.draft, "draft", "drafts")} pending
          </div>
        </div>

        <div className="crm-card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Total Photos
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {stats.totalPhotos.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {formatMediaCount(stats.totalPhotos, "photo", "photos")} delivered
          </div>
        </div>

        <div className="crm-card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Total Films
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {stats.totalVideos.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {formatMediaCount(stats.totalVideos, "film", "films")} uploaded
          </div>
        </div>
      </div>

      {/* Disambiguated Search & Filters Bar */}
      <GalleriesFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        typeFilter={typeFilter}
        onTypeChange={setTypeFilter}
        totalCount={stats.total}
        filteredCount={filteredGalleries.length}
        statusCounts={stats.statusCounts}
        typeCounts={stats.typeCounts}
        onClearFilters={clearFilters}
      />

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
            {galleries.length === 0
              ? "No galleries yet"
              : "No matching galleries"}
          </h3>
          <p className="text-sm text-slate-500 max-w-sm mx-auto mb-5">
            {galleries.length === 0
              ? "Create your first client gallery to upload photos, enable proofing, and share a branded link."
              : "Try adjusting your search query or clearing active filters."}
          </p>
          {galleries.length === 0 ? (
            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 rounded-xl text-sm font-semibold border-0 cursor-pointer"
            >
              <Plus size={16} /> Create Gallery
            </button>
          ) : (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-semibold border-0 cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGalleries.map((gallery) => (
            <GalleryCollectionCard
              key={gallery.Gallery_ID}
              gallery={gallery}
              liveUrl={`${getBaseUrl()}/gallery/${gallery.Slug}`}
              isCopied={copiedGalleryId === gallery.Gallery_ID}
              onCopyLink={copyLink}
              onAssignClient={setAssigningGallery}
              onRequestDelete={setDeletingGallery}
            />
          ))}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-full shadow-lg text-sm font-medium flex items-center gap-2"
        >
          <Check size={15} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Assign Client Modal */}
      {assigningGallery && (
        <AssignGalleryClientModal
          gallery={assigningGallery}
          contacts={contacts}
          onClose={() => setAssigningGallery(null)}
          onSaved={(updatedClientName) => {
            setGalleries((prev) =>
              prev.map((g) =>
                g.Gallery_ID === assigningGallery.Gallery_ID
                  ? { ...g, Client_Name: updatedClientName }
                  : g
              )
            );
            setAssigningGallery(null);
            showToast(
              updatedClientName
                ? `Assigned to ${updatedClientName}`
                : "Client unassigned"
            );
          }}
        />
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
          <div
            className="modal-box max-w-[500px] w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 m-0">
                  Create New Gallery
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                  A starter album is created automatically so you can upload
                  right away.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setIsNewModalOpen(false)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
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
                    list="gallery-client-suggestions"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="e.g. Emma & Alex"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                  />
                  {contacts.length > 0 && (
                    <datalist id="gallery-client-suggestions">
                      {contacts.map((c) => (
                        <option key={c.Contact_ID} value={c.Name} />
                      ))}
                    </datalist>
                  )}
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
                      {
                        id: "photos",
                        label: "Photos",
                        icon: <ImageIcon size={18} />,
                      },
                      {
                        id: "videos",
                        label: "Videos",
                        icon: <Video size={18} />,
                      },
                      {
                        id: "both",
                        label: "Both",
                        icon: <Layers size={18} />,
                      },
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
                  className="px-5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold border-0 cursor-pointer disabled:opacity-60"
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
          <div
            className="modal-box max-w-[420px] w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-extrabold text-slate-900 mb-2 mt-0">
              Delete Gallery?
            </h2>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              This will permanently remove{" "}
              <strong>{deletingGallery.Title}</strong> along with its albums and
              media entries. This action cannot be undone.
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
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold border-0 cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightroom Classic Plugin Modal */}
      {isLrModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Lightroom Classic Plugin"
          onClick={() => setIsLrModalOpen(false)}
        >
          <div
            className="modal-box max-w-[480px] w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 m-0">
                  Lightroom Classic Uploader
                </h2>
                <p className="text-xs text-slate-500 mt-1 m-0">
                  Export photos directly from Adobe Lightroom Classic into any Clover Gallery with automatic 1200px WebP thumbnails.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsLrModalOpen(false)}
                className="bg-transparent border-0 text-slate-400 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <KeyRound size={14} className="text-teal-700" />
                  Step 1: Studio API Key
                </span>
                {lrKeyHint && !lrFullToken && (
                  <span className="text-[11px] font-mono text-slate-500">
                    Active ending ••••{lrKeyHint}
                  </span>
                )}
              </div>

              {lrFullToken ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={lrFullToken}
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(lrFullToken);
                      setLrCopied(true);
                      setTimeout(() => setLrCopied(false), 2000);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1 border-0 cursor-pointer"
                  >
                    {lrCopied ? <Check size={13} /> : <Copy size={13} />}
                    {lrCopied ? "Copied" : "Copy"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={lrGeneratingKey}
                  onClick={async () => {
                    setLrGeneratingKey(true);
                    try {
                      const res = await fetch("/api/widget/token", { method: "POST" });
                      const d = await res.json();
                      if (d.success && d.token) {
                        setLrFullToken(d.token);
                        setLrKeyHint(d.hint || null);
                      }
                    } finally {
                      setLrGeneratingKey(false);
                    }
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  {lrGeneratingKey
                    ? "Generating..."
                    : lrKeyHint
                    ? "Rotate / Reveal New Studio API Key"
                    : "Generate Studio API Key"}
                </button>
              )}
            </div>

            <div className="bg-teal-50/70 border border-teal-200 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-teal-900">
                Step 2: Download &amp; Install Plugin
              </div>
              <p className="text-[11px] text-teal-800 m-0 leading-relaxed">
                Unzip the download, open Lightroom Classic &rarr; File &rarr; Plug-in Manager &rarr; Add{" "}
                <code>CloverUpload.lrplugin</code>, then select <strong>Clover Galleries</strong> in Export.
              </p>
              <a
                href="/api/lightroom/plugin"
                download="CloverUpload.lrplugin.zip"
                className="w-full py-2.5 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 no-underline"
              >
                <Download size={14} /> Download CloverUpload.lrplugin.zip
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
