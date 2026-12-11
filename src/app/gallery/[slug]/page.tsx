"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import {
  Download,
  Play,
  Pause,
  X,
  Lock,
  MonitorPlay,
  Share2,
  ChevronRight,
  ChevronLeft,
  Heart,
  ShoppingCart,
  Mail,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  Columns3,
  Square,
  Check,
  Copy,
  ExternalLink,
  Archive,
  MessageCircle,
  Loader2,
  UserCheck,
} from "lucide-react";
import dynamic from "next/dynamic";

const ReactPlayer = dynamic(() => import("react-player"), { ssr: false });

type LayoutMode = "masonry" | "grid" | "editorial";

export default function PublicGallery() {
  const params = useParams();
  const slug = params.slug as string;

  const [gallery, setGallery] = useState<any>(null);
  const [albums, setAlbums] = useState<any[]>([]);
  const [media, setMedia] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [companyName, setCompanyName] = useState("");

  // Server-verified password state
  const [isLocked, setIsLocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);

  // Navigation & layout state
  const [activeAlbumId, setActiveAlbumId] = useState<number | "all">("all");
  const [viewMode, setViewMode] = useState<"photos" | "films">("photos");
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("masonry");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Lightbox & video state
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [playingVideo, setPlayingVideo] = useState<any | null>(null);
  const [isSlideshowPlaying, setIsSlideshowPlaying] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const activeThumbRef = useRef<HTMLButtonElement>(null);

  // Proofing / favorites state
  const [clientEmail, setClientEmail] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [tempEmail, setTempEmail] = useState("");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [favoriteActionMediaId, setFavoriteActionMediaId] = useState<number | null>(null);

  // Share & Download modals
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // JSZip Download Progress
  const [zipStatus, setZipStatus] = useState<{
    active: boolean;
    label: string;
    current: number;
    total: number;
    phase: "fetching" | "zipping";
  } | null>(null);
  const zipCancelledRef = useRef(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    setShareUrl(window.location.href);
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const loadGalleryFromServer = useCallback(
    async (passwordAttempt?: string) => {
      try {
        const headers: Record<string, string> = {};
        if (passwordAttempt) {
          headers["x-gallery-password"] = passwordAttempt;
        }
        const res = await fetch(`/api/galleries/${slug}?public=true`, { headers });
        const data = await res.json();

        if (!data.success || !data.data?.Is_Published) {
          setError("Gallery not found or is not published yet.");
          return false;
        }

        setGallery(data.data);
        setCompanyName(data.companyName || "");

        if (data.locked) {
          setIsLocked(true);
          if (data.invalidPassword) {
            setPasswordError("Incorrect password. Please try again.");
            if (typeof window !== "undefined") {
              sessionStorage.removeItem(`gallery_pw_${slug}`);
            }
          }
          return false;
        }

        setIsLocked(false);
        setPasswordError("");
        setAlbums(data.data.albums || []);
        setMedia(data.data.media || []);

        if (data.data.Gallery_Type === "videos") {
          setViewMode("films");
        }

        if (passwordAttempt && typeof window !== "undefined") {
          sessionStorage.setItem(`gallery_pw_${slug}`, passwordAttempt);
        }
        return true;
      } catch {
        setError("Error loading gallery. Please refresh to try again.");
        return false;
      } finally {
        setLoading(false);
      }
    },
    [slug]
  );

  useEffect(() => {
    const savedPw =
      typeof window !== "undefined" ? sessionStorage.getItem(`gallery_pw_${slug}`) || undefined : undefined;
    loadGalleryFromServer(savedPw);
  }, [slug, loadGalleryFromServer]);

  useEffect(() => {
    if (gallery) {
      document.title = `${gallery.Client_Name || gallery.Title} | ${companyName || "Gallery"}`;
    }
  }, [gallery, companyName]);

  // Load client proofing email from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedEmail = localStorage.getItem(`gallery_email_${slug}`);
      if (savedEmail) {
        setClientEmail(savedEmail);
        setTempEmail(savedEmail);
      }
    }
  }, [slug]);

  useEffect(() => {
    if (clientEmail && gallery?.Gallery_ID && !isLocked) {
      fetch(`/api/gallery-favorites?galleryId=${gallery.Gallery_ID}&email=${encodeURIComponent(clientEmail)}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success) setFavorites(data.data || []);
        })
        .catch(() => {});
    }
  }, [clientEmail, gallery?.Gallery_ID, isLocked]);

  const allPhotos = useMemo(() => media.filter((m) => m.Media_Type === "photo"), [media]);
  const allVideos = useMemo(() => media.filter((m) => m.Media_Type === "video"), [media]);
  const hasPhotos = allPhotos.length > 0;
  const hasVideos = allVideos.length > 0;

  const visibleAlbums = useMemo(() => {
    return albums.filter((album) => media.some((m) => m.Album_ID === album.Album_ID));
  }, [albums, media]);

  const photos = useMemo(() => {
    return media.filter((m) => {
      const matchesAlbum = activeAlbumId === "all" ? true : m.Album_ID === activeAlbumId;
      const matchesFavorites = showFavoritesOnly ? favorites.includes(m.Media_ID) : true;
      return m.Media_Type === "photo" && matchesAlbum && matchesFavorites;
    });
  }, [media, activeAlbumId, showFavoritesOnly, favorites]);

  const videos = useMemo(() => {
    return media.filter((m) => {
      const matchesAlbum = activeAlbumId === "all" ? true : m.Album_ID === activeAlbumId;
      const matchesFavorites = showFavoritesOnly ? favorites.includes(m.Media_ID) : true;
      return m.Media_Type === "video" && matchesAlbum && matchesFavorites;
    });
  }, [media, activeAlbumId, showFavoritesOnly, favorites]);

  // Auto-switch viewMode if active album strictly has only photos or only videos
  useEffect(() => {
    if (activeAlbumId === "all") return;
    const albumMedia = media.filter((m) => m.Album_ID === activeAlbumId);
    const albumHasPhotos = albumMedia.some((m) => m.Media_Type === "photo");
    const albumHasVideos = albumMedia.some((m) => m.Media_Type === "video");
    if (albumHasVideos && !albumHasPhotos && viewMode !== "films") {
      setViewMode("films");
    } else if (albumHasPhotos && !albumHasVideos && viewMode !== "photos") {
      setViewMode("photos");
    }
  }, [activeAlbumId, media, viewMode]);

  const handleToggleFavorite = useCallback(
    async (mediaId: number, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (!clientEmail) {
        setFavoriteActionMediaId(mediaId);
        setIsEmailModalOpen(true);
        return;
      }

      const isFav = favorites.includes(mediaId);
      setFavorites((prev) => (isFav ? prev.filter((id) => id !== mediaId) : [...prev, mediaId]));

      try {
        const res = await fetch("/api/gallery-favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            galleryId: gallery.Gallery_ID,
            mediaId,
            email: clientEmail,
          }),
        });
        const data = await res.json();
        if (!data.success) {
          setFavorites((prev) => (isFav ? [...prev, mediaId] : prev.filter((id) => id !== mediaId)));
        }
      } catch {
        setFavorites((prev) => (isFav ? [...prev, mediaId] : prev.filter((id) => id !== mediaId)));
      }
    },
    [clientEmail, favorites, gallery?.Gallery_ID]
  );

  // Lightbox keyboard shortcuts + modal Escape handling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
        setIsSlideshowPlaying(false);
        setPlayingVideo(null);
        setIsShareModalOpen(false);
        setIsEmailModalOpen(false);
        if (!zipStatus?.active) setIsDownloadModalOpen(false);
        return;
      }

      if (lightboxIndex !== null && photos.length > 0) {
        if (e.key === "ArrowLeft") {
          setLightboxIndex((prev) => (prev === null ? 0 : prev > 0 ? prev - 1 : photos.length - 1));
          setIsSlideshowPlaying(false);
        } else if (e.key === "ArrowRight") {
          setLightboxIndex((prev) => (prev === null ? 0 : prev < photos.length - 1 ? prev + 1 : 0));
          setIsSlideshowPlaying(false);
        } else if (e.key === " ") {
          e.preventDefault();
          setIsSlideshowPlaying((p) => !p);
        } else if ((e.key === "f" || e.key === "F") && gallery?.Enable_Proofing) {
          const activePhoto = photos[lightboxIndex];
          if (activePhoto) handleToggleFavorite(activePhoto.Media_ID);
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, photos, gallery?.Enable_Proofing, handleToggleFavorite, zipStatus?.active]);

  // Keep active filmstrip thumbnail centered
  useEffect(() => {
    if (lightboxIndex !== null && activeThumbRef.current) {
      activeThumbRef.current.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [lightboxIndex]);

  // Slideshow timer
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isSlideshowPlaying && lightboxIndex !== null && photos.length > 1) {
      interval = setInterval(() => {
        setLightboxIndex((prev) => (prev === null ? 0 : prev < photos.length - 1 ? prev + 1 : 0));
      }, 3200);
    }
    return () => clearInterval(interval);
  }, [isSlideshowPlaying, lightboxIndex, photos.length]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim()) return;
    setIsUnlocking(true);
    setPasswordError("");
    await loadGalleryFromServer(passwordInput);
    setIsUnlocking(false);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempEmail || !tempEmail.includes("@")) return;
    const email = tempEmail.toLowerCase().trim();
    localStorage.setItem(`gallery_email_${slug}`, email);
    setClientEmail(email);
    setIsEmailModalOpen(false);

    if (favoriteActionMediaId !== null && gallery?.Gallery_ID) {
      const mediaId = favoriteActionMediaId;
      setFavoriteActionMediaId(null);
      const isFav = favorites.includes(mediaId);
      setFavorites((prev) => (isFav ? prev.filter((id) => id !== mediaId) : [...prev, mediaId]));
      fetch("/api/gallery-favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ galleryId: gallery.Gallery_ID, mediaId, email }),
      }).catch(() => {});
    }
  };

  const handleAlbumChange = (albumId: number | "all") => {
    if (activeAlbumId === albumId) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setActiveAlbumId(albumId);
      const nav = document.getElementById("gallery-content");
      if (nav) {
        const rect = nav.getBoundingClientRect();
        if (rect.top < 0) {
          nav.scrollIntoView({ behavior: "smooth" });
        }
      }
      setTimeout(() => setIsTransitioning(false), 60);
    }, 150);
  };

  const handleDownloadSingle = (photo: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const filename = photo.File_Name || `photo-${photo.Media_ID}.jpg`;
    const link = document.createElement("a");
    link.href = `/api/gallery-download?url=${encodeURIComponent(photo.Url)}&filename=${encodeURIComponent(filename)}`;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadZip = async (items: any[], archiveLabel: string) => {
    if (items.length === 0) {
      showToast("No photos available in this selection");
      return;
    }

    zipCancelledRef.current = false;
    setZipStatus({
      active: true,
      label: archiveLabel,
      current: 0,
      total: items.length,
      phase: "fetching",
    });

    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const usedNames = new Map<string, number>();
      let addedCount = 0;

      for (let i = 0; i < items.length; i++) {
        if (zipCancelledRef.current) {
          setZipStatus(null);
          return;
        }
        const item = items[i];
        setZipStatus({
          active: true,
          label: archiveLabel,
          current: i + 1,
          total: items.length,
          phase: "fetching",
        });

        try {
          const baseName = item.File_Name || `photo-${i + 1}.jpg`;
          const res = await fetch(
            `/api/gallery-download?url=${encodeURIComponent(item.Url)}&filename=${encodeURIComponent(baseName)}`
          );
          if (!res.ok) continue;
          const blob = await res.blob();

          // Deduplicate filenames inside the ZIP
          const count = usedNames.get(baseName) || 0;
          usedNames.set(baseName, count + 1);
          let finalName = baseName;
          if (count > 0) {
            const dotIdx = baseName.lastIndexOf(".");
            finalName =
              dotIdx > 0
                ? `${baseName.slice(0, dotIdx)}_${count + 1}${baseName.slice(dotIdx)}`
                : `${baseName}_${count + 1}`;
          }
          if (!finalName.includes(".")) {
            finalName += ".jpg";
          }

          zip.file(finalName, blob);
          addedCount++;
        } catch {
          // Skip failed individual photo and keep going
        }
      }

      if (zipCancelledRef.current) {
        setZipStatus(null);
        return;
      }

      if (addedCount === 0) {
        setZipStatus(null);
        showToast("Could not package photos for download");
        return;
      }

      setZipStatus({
        active: true,
        label: archiveLabel,
        current: items.length,
        total: items.length,
        phase: "zipping",
      });

      const content = await zip.generateAsync({ type: "blob" });
      const blobUrl = URL.createObjectURL(content);
      const safeTitle = (gallery.Title || slug || "gallery")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      const safeScope = archiveLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${safeTitle}-${safeScope}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

      setZipStatus(null);
      setIsDownloadModalOpen(false);
      showToast(`Downloaded ${addedCount} photo${addedCount !== 1 ? "s" : ""}`);
    } catch (err) {
      console.error("ZIP error:", err);
      setZipStatus(null);
      showToast("Failed to create ZIP archive");
    }
  };

  const formatLocalEventDate = (dateStr?: string | null) => {
    if (!dateStr) return null;
    const parts = String(dateStr).split("T")[0].split("-").map(Number);
    if (parts.length === 3 && parts.every(Number.isFinite)) {
      return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });
    }
    return null;
  };

  // Lightbox touch swipe handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null || lightboxIndex === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      setIsSlideshowPlaying(false);
      if (dx < 0) {
        setLightboxIndex(lightboxIndex < photos.length - 1 ? lightboxIndex + 1 : 0);
      } else {
        setLightboxIndex(lightboxIndex > 0 ? lightboxIndex - 1 : photos.length - 1);
      }
    }
  };

  const scrollToContent = () => {
    document.getElementById("gallery-content")?.scrollIntoView({ behavior: "smooth" });
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 rounded-full border-[3px] border-slate-200 border-t-slate-900 animate-spin" />
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500 font-semibold">
            Loading Collection
          </p>
        </div>
      </div>
    );
  }

  if (error || !gallery) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-4">
        <div className="crm-card max-w-md w-full p-8 text-center">
          <ImageIcon size={36} className="mx-auto mb-3 text-slate-300" />
          <h1 className="text-lg font-extrabold text-slate-900 mb-1">Collection Unavailable</h1>
          <p className="text-sm text-slate-500">{error || "Gallery not found."}</p>
        </div>
      </div>
    );
  }

  // Server-enforced password lock screen
  if (isLocked) {
    return (
      <div className="relative min-h-[100dvh] flex items-center justify-center bg-slate-950 p-4 overflow-hidden">
        {gallery.Cover_Image && (
          <img
            src={gallery.Cover_Image}
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-35 blur-md scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/60 to-black/80" />

        <div className="relative z-10 bg-white/95 backdrop-blur-md p-7 sm:p-10 rounded-2xl shadow-2xl text-center max-w-[420px] w-full border border-white/20">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-4">
            <Lock size={20} />
          </div>
          {companyName && (
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400 mb-1.5">
              {companyName}
            </p>
          )}
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-2">
            {gallery.Client_Name || gallery.Title}
          </h1>
          <p className="text-sm text-slate-500 mb-6">
            This collection is private. Enter the gallery password to continue.
          </p>

          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <input
              autoFocus
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Enter password"
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-center tracking-widest text-sm bg-white"
            />
            {passwordError && (
              <p className="text-red-600 text-xs font-semibold">{passwordError}</p>
            )}
            <button
              type="submit"
              disabled={isUnlocking}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold tracking-wide transition-colors cursor-pointer disabled:opacity-60"
            >
              {isUnlocking ? "Verifying..." : "Unlock Gallery"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const eventDateLabel = formatLocalEventDate(gallery.Event_Date);
  const currentAlbumName =
    activeAlbumId === "all"
      ? "All"
      : albums.find((a) => a.Album_ID === activeAlbumId)?.Name || "Album";
  const favoritedPhotos = allPhotos.filter((p) => favorites.includes(p.Media_ID));

  return (
    <div className="bg-[#fafafa] min-h-[100dvh] text-slate-900 overflow-x-hidden">
      {/* Editorial Full-Bleed Hero */}
      <section className="relative h-[92dvh] sm:h-[100dvh] w-full bg-slate-950 flex items-center justify-center overflow-hidden">
        {gallery.Cover_Image && (
          <img
            src={gallery.Cover_Image}
            alt={gallery.Title}
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/30" />

        <div className="relative z-10 text-center text-white px-5 max-w-4xl mx-auto flex flex-col items-center">
          {eventDateLabel && (
            <span className="inline-block mb-4 px-3.5 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/90">
              {eventDateLabel}
            </span>
          )}

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-[0.12em] uppercase leading-[1.08] mb-5 text-white drop-shadow-md text-balance">
            {gallery.Client_Name || gallery.Title}
          </h1>

          <p className="text-xs sm:text-sm uppercase tracking-[0.22em] text-white/75 mb-8">
            {hasPhotos ? `${allPhotos.length} Photo${allPhotos.length !== 1 ? "s" : ""}` : ""}
            {hasPhotos && hasVideos ? "  •  " : ""}
            {hasVideos ? `${allVideos.length} Film${allVideos.length !== 1 ? "s" : ""}` : ""}
          </p>

          <button
            type="button"
            onClick={scrollToContent}
            className="bg-white/10 hover:bg-white text-white hover:text-slate-950 border border-white/75 px-8 py-3.5 text-xs font-bold tracking-[0.22em] uppercase backdrop-blur-sm transition-all cursor-pointer"
          >
            View Gallery
          </button>
        </div>

        {companyName && (
          <div className="absolute bottom-7 inset-x-0 text-center z-10 px-4">
            <p className="text-white/85 text-[11px] tracking-[0.3em] uppercase font-medium">
              {companyName}
            </p>
          </div>
        )}
      </section>

      {/* Main Sticky Toolbar */}
      <header
        id="gallery-content"
        className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap justify-between items-center gap-3"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
      >
        {/* Left: Branding */}
        <div className="flex flex-col min-w-0">
          <span className="font-extrabold text-sm sm:text-base tracking-wide text-slate-900 uppercase truncate">
            {gallery.Client_Name || gallery.Title}
          </span>
          {companyName && (
            <span className="text-[10px] tracking-[0.2em] text-slate-400 uppercase mt-0.5 truncate">
              {companyName}
            </span>
          )}
        </div>

        {/* Center/Right: View Controls & Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap shrink-0">
          {/* Photos / Films Switcher (when both exist) */}
          {hasPhotos && hasVideos && (
            <div className="inline-flex rounded-full bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode("photos")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === "photos"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ImageIcon size={13} /> Photos
              </button>
              <button
                type="button"
                onClick={() => setViewMode("films")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === "films"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Film size={13} /> Films
              </button>
            </div>
          )}

          {/* Layout Mode Switcher (Photos only) */}
          {viewMode === "photos" && photos.length > 0 && (
            <div className="hidden md:inline-flex items-center rounded-full bg-slate-100 p-0.5 border border-slate-200">
              <button
                type="button"
                title="Masonry layout"
                aria-label="Masonry layout"
                onClick={() => setLayoutMode("masonry")}
                className={`w-8 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                  layoutMode === "masonry" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Columns3 size={14} />
              </button>
              <button
                type="button"
                title="Uniform grid"
                aria-label="Uniform grid"
                onClick={() => setLayoutMode("grid")}
                className={`w-8 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                  layoutMode === "grid" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                title="Editorial showcase"
                aria-label="Editorial showcase"
                onClick={() => setLayoutMode("editorial")}
                className={`w-8 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                  layoutMode === "editorial" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Square size={13} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => (window.location.href = `/gallery/${slug}/store`)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ShoppingCart size={14} /> Print Store
          </button>

          <div className="flex items-center gap-1 text-slate-600">
            <button
              type="button"
              onClick={() => (window.location.href = `/gallery/${slug}/store`)}
              aria-label="Open print store"
              title="Print Store"
              className="sm:hidden inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <ShoppingCart size={18} />
            </button>

            {gallery.Enable_Proofing && (
              <button
                type="button"
                onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                aria-label="Toggle favorites filter"
                title="Favorites"
                className={`inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-full transition-colors cursor-pointer ${
                  showFavoritesOnly
                    ? "text-red-600 bg-red-50 font-bold"
                    : "hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Heart size={17} fill={showFavoritesOnly ? "#dc2626" : "none"} />
                {favorites.length > 0 && (
                  <span className="text-xs font-bold tabular-nums">{favorites.length}</span>
                )}
              </button>
            )}

            {gallery.Allow_Download !== false && (
              <button
                type="button"
                onClick={() => setIsDownloadModalOpen(true)}
                aria-label="Download gallery"
                title="Download Options"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <Download size={18} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              aria-label="Share gallery"
              title="Share"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <Share2 size={18} />
            </button>

            {viewMode === "photos" && photos.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setLightboxIndex(0);
                  setIsSlideshowPlaying(true);
                }}
                aria-label="Play slideshow"
                title="Play Slideshow"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <MonitorPlay size={18} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Album Navigation Bar */}
      {visibleAlbums.length > 0 && (
        <div id="gallery-album-nav" className="bg-slate-50/90 border-b border-slate-200/80 px-4 sm:px-6">
          <div className="tabs-scroll border-b-0 justify-start sm:justify-center gap-5 sm:gap-7 py-3">
            {visibleAlbums.length > 1 && (
              <button
                type="button"
                onClick={() => handleAlbumChange("all")}
                className={`relative pb-1 text-xs uppercase tracking-[0.18em] cursor-pointer whitespace-nowrap transition-colors ${
                  activeAlbumId === "all"
                    ? "font-bold text-slate-950 border-b-2 border-slate-900"
                    : "font-medium text-slate-500 hover:text-slate-900"
                }`}
              >
                All
              </button>
            )}
            {visibleAlbums.map((album) => {
              const isCurrent = activeAlbumId === album.Album_ID;
              return (
                <button
                  key={album.Album_ID}
                  type="button"
                  onClick={() => handleAlbumChange(album.Album_ID)}
                  className={`relative pb-1 text-xs uppercase tracking-[0.18em] cursor-pointer whitespace-nowrap transition-colors ${
                    isCurrent
                      ? "font-bold text-slate-950 border-b-2 border-slate-900"
                      : "font-medium text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {album.Name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Media Canvas */}
      <main
        ref={contentRef}
        className="p-2.5 sm:p-4 lg:p-6 max-w-[2000px] mx-auto min-h-[75dvh] transition-opacity duration-200 pb-28"
        style={{ opacity: isTransitioning ? 0 : 1 }}
      >
        {viewMode === "photos" ? (
          photos.length === 0 ? (
            <div className="py-24 text-center">
              <ImageIcon size={36} className="mx-auto mb-3 text-slate-300" />
              <p className="text-sm text-slate-500 font-medium">
                {showFavoritesOnly
                  ? "No favorited photos in this album yet."
                  : "No photos available in this section."}
              </p>
              {showFavoritesOnly && (
                <button
                  type="button"
                  onClick={() => setShowFavoritesOnly(false)}
                  className="mt-4 px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  Show All Photos
                </button>
              )}
            </div>
          ) : layoutMode === "masonry" ? (
            <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-2.5 sm:gap-3.5">
              {photos.map((photo, index) => (
                <div
                  key={photo.Media_ID}
                  onClick={() => setLightboxIndex(index)}
                  className="group mb-2.5 sm:mb-3.5 relative break-inside-avoid cursor-pointer overflow-hidden rounded-sm bg-slate-200/70"
                >
                  <img
                    src={photo.Url}
                    alt={photo.Caption || photo.File_Name || ""}
                    loading="lazy"
                    className="w-full block bg-slate-100 transition-transform duration-500 group-hover:scale-[1.015]"
                  />
                  {gallery.Enable_Proofing && (
                    <button
                      type="button"
                      aria-label={favorites.includes(photo.Media_ID) ? "Remove favorite" : "Add favorite"}
                      onClick={(e) => handleToggleFavorite(photo.Media_ID, e)}
                      className={`absolute top-3 left-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white flex items-center justify-center cursor-pointer shadow-sm z-10 transition-all hover:scale-105 ${
                        favorites.includes(photo.Media_ID)
                          ? "opacity-100"
                          : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                      }`}
                    >
                      <Heart
                        size={16}
                        fill={favorites.includes(photo.Media_ID) ? "#ef4444" : "none"}
                        color={favorites.includes(photo.Media_ID) ? "#ef4444" : "#334155"}
                      />
                    </button>
                  )}
                  {gallery.Allow_Download !== false && (
                    <button
                      type="button"
                      aria-label="Download photo"
                      onClick={(e) => handleDownloadSingle(photo, e)}
                      className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity absolute bottom-3 right-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white flex items-center justify-center cursor-pointer shadow-sm"
                    >
                      <Download size={16} className="text-slate-900" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : layoutMode === "grid" ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
              {photos.map((photo, index) => (
                <div
                  key={photo.Media_ID}
                  onClick={() => setLightboxIndex(index)}
                  className="group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-md bg-slate-200/70"
                >
                  <img
                    src={photo.Thumbnail_Url || photo.Url}
                    alt={photo.Caption || photo.File_Name || ""}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  {gallery.Enable_Proofing && (
                    <button
                      type="button"
                      aria-label={favorites.includes(photo.Media_ID) ? "Remove favorite" : "Add favorite"}
                      onClick={(e) => handleToggleFavorite(photo.Media_ID, e)}
                      className={`absolute top-2.5 left-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center cursor-pointer shadow-sm z-10 ${
                        favorites.includes(photo.Media_ID)
                          ? "opacity-100"
                          : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                      }`}
                    >
                      <Heart
                        size={15}
                        fill={favorites.includes(photo.Media_ID) ? "#ef4444" : "none"}
                        color={favorites.includes(photo.Media_ID) ? "#ef4444" : "#334155"}
                      />
                    </button>
                  )}
                  {gallery.Allow_Download !== false && (
                    <button
                      type="button"
                      aria-label="Download photo"
                      onClick={(e) => handleDownloadSingle(photo, e)}
                      className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center cursor-pointer shadow-sm"
                    >
                      <Download size={15} className="text-slate-900" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            /* Editorial Showcase Layout */
            <div className="max-w-[1320px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 py-4">
              {photos.map((photo, index) => (
                <figure
                  key={photo.Media_ID}
                  onClick={() => setLightboxIndex(index)}
                  className={`group relative cursor-pointer overflow-hidden bg-white shadow-xs ${
                    index % 3 === 0 ? "md:col-span-2" : ""
                  }`}
                >
                  <div className="relative overflow-hidden bg-slate-100">
                    <img
                      src={photo.Url}
                      alt={photo.Caption || photo.File_Name || ""}
                      loading="lazy"
                      className="w-full max-h-[82dvh] object-cover block transition-transform duration-700 group-hover:scale-[1.015]"
                    />
                    {gallery.Enable_Proofing && (
                      <button
                        type="button"
                        aria-label={favorites.includes(photo.Media_ID) ? "Remove favorite" : "Add favorite"}
                        onClick={(e) => handleToggleFavorite(photo.Media_ID, e)}
                        className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/90 hover:bg-white flex items-center justify-center cursor-pointer shadow-sm z-10"
                      >
                        <Heart
                          size={17}
                          fill={favorites.includes(photo.Media_ID) ? "#ef4444" : "none"}
                          color={favorites.includes(photo.Media_ID) ? "#ef4444" : "#334155"}
                        />
                      </button>
                    )}
                    {gallery.Allow_Download !== false && (
                      <button
                        type="button"
                        aria-label="Download photo"
                        onClick={(e) => handleDownloadSingle(photo, e)}
                        className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity absolute bottom-4 right-4 w-10 h-10 rounded-full bg-white/90 hover:bg-white flex items-center justify-center cursor-pointer shadow-sm"
                      >
                        <Download size={17} className="text-slate-900" />
                      </button>
                    )}
                  </div>
                  {photo.Caption && (
                    <figcaption className="px-4 py-3 text-xs text-slate-500 text-center tracking-wide">
                      {photo.Caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          )
        ) : (
          /* Films / Videos Grid */
          <div className="max-w-[1400px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 py-4">
            {videos.map((video) => (
              <div
                key={video.Media_ID}
                onClick={() => setPlayingVideo(video)}
                className="group cursor-pointer rounded-xl overflow-hidden bg-slate-900 shadow-sm"
              >
                <div className="relative aspect-video overflow-hidden">
                  <img
                    src={video.Thumbnail_Url}
                    alt={video.Caption || video.File_Name || "Film"}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/30 group-hover:bg-black/15 flex items-center justify-center transition-colors">
                    <div className="w-14 h-14 rounded-full bg-white/95 flex items-center justify-center shadow-xl transition-transform group-hover:scale-110">
                      <Play size={22} fill="#0f172a" className="text-slate-900 ml-0.5" />
                    </div>
                  </div>
                </div>
                {(video.Caption || video.File_Name) && (
                  <div className="px-4 py-3 bg-white border-t border-slate-100">
                    <p className="text-sm font-semibold text-slate-800 truncate">
                      {video.Caption || video.File_Name}
                    </p>
                  </div>
                )}
              </div>
            ))}
            {videos.length === 0 && (
              <div className="col-span-full py-20 text-center text-sm text-slate-400">
                No films available in this section.
              </div>
            )}
          </div>
        )}
      </main>

      {/* Upgraded Photo Lightbox with Swipe, Filmstrip, Caption & Slideshow */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo lightbox"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="fixed inset-0 bg-black/95 z-[100] flex flex-col overflow-hidden"
        >
          {/* Top Bar */}
          <div
            className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 text-white shrink-0 border-b border-white/10"
            style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xs font-bold text-white/75 tabular-nums shrink-0">
                {lightboxIndex + 1} / {photos.length}
              </span>
              {photos[lightboxIndex].File_Name && (
                <span className="hidden md:inline text-xs text-white/50 truncate">
                  {photos[lightboxIndex].File_Name}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setIsSlideshowPlaying((p) => !p)}
                  title={isSlideshowPlaying ? "Pause slideshow" : "Play slideshow"}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                    isSlideshowPlaying
                      ? "bg-white text-slate-950 border-white"
                      : "border-white/25 bg-transparent text-white hover:bg-white/10"
                  }`}
                >
                  {isSlideshowPlaying ? <Pause size={13} /> : <Play size={13} />}
                  <span className="hidden sm:inline">{isSlideshowPlaying ? "Pause" : "Slideshow"}</span>
                </button>
              )}

              {gallery.Enable_Proofing && (
                <button
                  type="button"
                  onClick={(e) => handleToggleFavorite(photos[lightboxIndex].Media_ID, e)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/25 bg-transparent text-white text-xs font-semibold cursor-pointer hover:bg-white/10"
                >
                  <Heart
                    size={14}
                    fill={favorites.includes(photos[lightboxIndex].Media_ID) ? "#ef4444" : "none"}
                    color={favorites.includes(photos[lightboxIndex].Media_ID) ? "#ef4444" : "white"}
                  />
                  <span className="hidden sm:inline">
                    {favorites.includes(photos[lightboxIndex].Media_ID) ? "Favorited" : "Favorite"}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => (window.location.href = `/gallery/${slug}/store`)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/25 bg-transparent text-white text-xs font-semibold cursor-pointer hover:bg-white/10"
              >
                <ShoppingCart size={13} /> Buy Print
              </button>

              {gallery.Allow_Download !== false && (
                <button
                  type="button"
                  onClick={(e) => handleDownloadSingle(photos[lightboxIndex], e)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/25 bg-transparent text-white text-xs font-semibold cursor-pointer hover:bg-white/10"
                >
                  <Download size={14} />
                  <span className="hidden sm:inline">Download</span>
                </button>
              )}

              <button
                type="button"
                aria-label="Close lightbox"
                onClick={() => {
                  setLightboxIndex(null);
                  setIsSlideshowPlaying(false);
                }}
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Image Stage */}
          <div className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-16 py-4">
            {photos.length > 1 && (
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => {
                  setLightboxIndex(lightboxIndex > 0 ? lightboxIndex - 1 : photos.length - 1);
                  setIsSlideshowPlaying(false);
                }}
                className="absolute left-2 sm:left-4 z-10 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronLeft size={22} />
              </button>
            )}

            <img
              src={photos[lightboxIndex].Url}
              alt={photos[lightboxIndex].Caption || photos[lightboxIndex].File_Name || ""}
              className="max-h-full max-w-full object-contain select-none"
            />

            {photos.length > 1 && (
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => {
                  setLightboxIndex(lightboxIndex < photos.length - 1 ? lightboxIndex + 1 : 0);
                  setIsSlideshowPlaying(false);
                }}
                className="absolute right-2 sm:right-4 z-10 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronRight size={22} />
              </button>
            )}
          </div>

          {/* Caption + Bottom Filmstrip */}
          <div
            className="shrink-0 border-t border-white/10 bg-black/70 backdrop-blur-sm px-4 pt-2.5"
            style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
          >
            {photos[lightboxIndex].Caption && (
              <p className="text-center text-xs sm:text-sm text-white/85 mb-2.5 max-w-2xl mx-auto">
                {photos[lightboxIndex].Caption}
              </p>
            )}

            {photos.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 justify-start sm:justify-center">
                {photos.map((p, idx) => {
                  const isCurrent = idx === lightboxIndex;
                  return (
                    <button
                      key={p.Media_ID}
                      ref={isCurrent ? activeThumbRef : null}
                      type="button"
                      onClick={() => {
                        setLightboxIndex(idx);
                        setIsSlideshowPlaying(false);
                      }}
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                        isCurrent
                          ? "border-white opacity-100 scale-105"
                          : "border-transparent opacity-45 hover:opacity-80"
                      }`}
                    >
                      <img
                        src={p.Thumbnail_Url || p.Url}
                        alt=""
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Responsive Video Lightbox */}
      {playingVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Video player"
          className="fixed inset-0 bg-black/95 z-[100] flex flex-col overflow-hidden"
        >
          <div
            className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 text-white shrink-0 border-b border-white/10"
            style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
          >
            <span className="text-sm font-semibold truncate">
              {playingVideo.Caption || playingVideo.File_Name || "Film"}
            </span>
            <div className="flex items-center gap-2">
              {gallery.Download_Url && gallery.Allow_Download !== false && (
                <button
                  type="button"
                  onClick={() => window.open(gallery.Download_Url, "_blank")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/25 text-white text-xs font-semibold hover:bg-white/10 cursor-pointer"
                >
                  <Download size={14} /> Download
                </button>
              )}
              <button
                type="button"
                aria-label="Close video"
                onClick={() => setPlayingVideo(null)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8">
            <div className="w-full max-w-[1100px] aspect-video bg-black rounded-xl overflow-hidden shadow-2xl">
              {(() => {
                const Player = ReactPlayer as any;
                return (
                  <Player
                    url={playingVideo.Url}
                    playing={true}
                    controls={true}
                    width="100%"
                    height="100%"
                    onEnded={() => setPlayingVideo(null)}
                    config={{
                      youtube: { playerVars: { modestbranding: 1, rel: 0 } },
                      vimeo: { playerOptions: { byline: false, portrait: false, title: false } },
                    }}
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Floating Proofing Favorites Bar */}
      {gallery.Enable_Proofing && favorites.length > 0 && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 backdrop-blur-md text-white px-4 sm:px-5 py-2.5 rounded-full shadow-2xl border border-white/10 flex items-center gap-3 sm:gap-4 max-w-[94vw]"
          style={{ bottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="flex items-center gap-1.5 shrink-0">
            <Heart size={16} fill="#ef4444" color="#ef4444" />
            <span className="text-xs sm:text-sm font-bold tabular-nums">{favorites.length} Selected</span>
          </div>
          <div className="w-px h-4 bg-slate-700" />
          <button
            type="button"
            onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
            className={`text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              showFavoritesOnly ? "text-rose-400" : "text-slate-300 hover:text-white"
            }`}
          >
            {showFavoritesOnly ? "Show All" : "View Selected"}
          </button>
          {clientEmail && (
            <>
              <div className="w-px h-4 bg-slate-700 hidden sm:block" />
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(true)}
                title={`Signed in as ${clientEmail}`}
                className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer max-w-[140px] truncate"
              >
                <UserCheck size={13} className="shrink-0" />
                <span className="truncate">{clientEmail}</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Built-in ZIP & External Download Modal */}
      {isDownloadModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Download gallery"
          onClick={() => !zipStatus?.active && setIsDownloadModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[460px] w-full p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Archive size={18} className="text-teal-700" />
                <h2 className="text-base font-extrabold text-slate-900">Download Photos</h2>
              </div>
              {!zipStatus?.active && (
                <button
                  type="button"
                  onClick={() => setIsDownloadModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={18} />
                </button>
              )}
            </div>

            {zipStatus?.active ? (
              <div className="py-6 text-center space-y-4">
                <Loader2 size={32} className="mx-auto text-teal-700 animate-spin" />
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {zipStatus.phase === "zipping"
                      ? "Finalizing ZIP archive..."
                      : `Fetching photo ${zipStatus.current} of ${zipStatus.total}...`}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Packaging <strong>{zipStatus.label}</strong> — please keep this tab open.
                  </p>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-teal-600 transition-all duration-200"
                    style={{
                      width: `${Math.round((zipStatus.current / Math.max(zipStatus.total, 1)) * 100)}%`,
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    zipCancelledRef.current = true;
                    setZipStatus(null);
                  }}
                  className="btn-outline px-4 py-1.5 text-xs"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {gallery.Download_Url && (
                  <a
                    href={gallery.Download_Url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full p-3.5 rounded-xl border-2 border-teal-700 bg-teal-50/50 hover:bg-teal-50 flex items-center justify-between gap-3 text-left transition-colors"
                  >
                    <div>
                      <div className="text-sm font-bold text-teal-900">Full Resolution Folder</div>
                      <div className="text-xs text-teal-700">Open studio&apos;s external high-res archive</div>
                    </div>
                    <ExternalLink size={16} className="text-teal-700 shrink-0" />
                  </a>
                )}

                {allPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleDownloadZip(allPhotos, "All Photos")}
                    className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-slate-400 bg-white flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">Download All Photos (ZIP)</div>
                      <div className="text-xs text-slate-500">
                        {allPhotos.length} photo{allPhotos.length !== 1 ? "s" : ""} packaged directly in your browser
                      </div>
                    </div>
                    <Download size={16} className="text-slate-600 shrink-0" />
                  </button>
                )}

                {activeAlbumId !== "all" && photos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleDownloadZip(photos, currentAlbumName)}
                    className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-slate-400 bg-white flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        Download &ldquo;{currentAlbumName}&rdquo; (ZIP)
                      </div>
                      <div className="text-xs text-slate-500">
                        {photos.length} photo{photos.length !== 1 ? "s" : ""} from current album
                      </div>
                    </div>
                    <Download size={16} className="text-slate-600 shrink-0" />
                  </button>
                )}

                {gallery.Enable_Proofing && favoritedPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleDownloadZip(favoritedPhotos, "Favorites")}
                    className="w-full p-3.5 rounded-xl border border-rose-200 hover:border-rose-400 bg-rose-50/40 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-rose-900">Download My Favorites (ZIP)</div>
                      <div className="text-xs text-rose-700">
                        {favoritedPhotos.length} favorited photo{favoritedPhotos.length !== 1 ? "s" : ""}
                      </div>
                    </div>
                    <Heart size={16} fill="#e11d48" className="text-rose-600 shrink-0" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Email Proofing Modal */}
      {isEmailModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsEmailModalOpen(false)}
        >
          <form
            onSubmit={handleEmailSubmit}
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[400px] w-full p-6 text-center"
          >
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-3">
              <Heart size={22} fill="#f43f5e" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900 mb-1">Save Your Favorites</h2>
            <p className="text-xs text-slate-500 mb-5 leading-relaxed">
              Enter your email so your selections sync across visits and can be viewed by your photographer.
            </p>
            <input
              autoFocus
              required
              type="email"
              placeholder="your.email@example.com"
              value={tempEmail}
              onChange={(e) => setTempEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-sm text-center mb-4"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                className="flex-1 btn-outline py-2.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Continue
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Share Modal */}
      {isShareModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsShareModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[460px] w-full p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-wider">
                Share Gallery
              </h2>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-stretch rounded-xl overflow-hidden border border-slate-200 bg-slate-50 mb-5">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 min-w-0 px-3.5 py-2.5 bg-transparent text-xs text-slate-700 outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl);
                  setIsCopied(true);
                  setTimeout(() => setIsCopied(false), 2000);
                }}
                className={`px-4 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isCopied ? "bg-emerald-600" : "bg-slate-900 hover:bg-teal-700"
                }`}
              >
                {isCopied ? <Check size={14} /> : <Copy size={14} />}
                {isCopied ? "Copied" : "Copy"}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Check out this gallery: ${shareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-3 rounded-xl border border-slate-200 hover:bg-slate-50 flex flex-col items-center gap-1.5 text-slate-700 text-xs font-semibold"
              >
                <MessageCircle size={18} /> WhatsApp
              </a>
              <a
                href={`mailto:?subject=${encodeURIComponent(gallery.Client_Name || gallery.Title)}&body=${encodeURIComponent(`View the gallery here: ${shareUrl}`)}`}
                className="p-3 rounded-xl border border-slate-200 hover:bg-slate-50 flex flex-col items-center gap-1.5 text-slate-700 text-xs font-semibold"
              >
                <Mail size={18} /> Email
              </a>
              {canNativeShare ? (
                <button
                  type="button"
                  onClick={() => {
                    navigator.share({
                      title: gallery.Client_Name || gallery.Title,
                      text: "Check out this gallery!",
                      url: shareUrl,
                    }).catch(() => {});
                  }}
                  className="p-3 rounded-xl border border-slate-200 hover:bg-slate-50 flex flex-col items-center gap-1.5 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <Share2 size={18} /> More
                </button>
              ) : (
                <a
                  href={`sms:?&body=${encodeURIComponent(`Check out this gallery: ${shareUrl}`)}`}
                  className="p-3 rounded-xl border border-slate-200 hover:bg-slate-50 flex flex-col items-center gap-1.5 text-slate-700 text-xs font-semibold"
                >
                  <MessageCircle size={18} /> SMS
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[120] bg-slate-900 text-white px-4 py-2.5 rounded-full shadow-lg text-xs font-semibold flex items-center gap-2">
          <Check size={14} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
