"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Download,
  X,
  Lock,
  Share2,
  Heart,
  Mail,
  Image as ImageIcon,
  Check,
  Copy,
  ExternalLink,
  Archive,
  MessageCircle,
  Loader2,
  UserCheck,
  Clock,
  ShoppingBag,
  KeyRound,
} from "lucide-react";
import {
  coverFocusToObjectPosition,
  formatGalleryAlbumName,
  formatMediaCount,
  type GalleryLayoutMode,
  type GalleryViewMode,
  type PublicGalleryAlbum,
  type PublicGalleryData,
  type PublicGalleryMedia,
} from "@/lib/gallery-display-utils";
import GalleryStickyHeader from "@/components/gallery-public/GalleryStickyHeader";
import GalleryFilmGrid from "@/components/gallery-public/GalleryFilmGrid";
import GalleryLightboxModal from "@/components/gallery-public/GalleryLightboxModal";
import GalleryFilmPlayerModal from "@/components/gallery-public/GalleryFilmPlayerModal";
import GalleryEditorialFooter from "@/components/gallery-public/GalleryEditorialFooter";
import GalleryInstallAppModal from "@/components/gallery-public/GalleryInstallAppModal";
import ExtraPhotosPaymentModal, {
  type ExtraPhotosModalData,
} from "@/components/gallery-public/ExtraPhotosPaymentModal";

type LayoutMode = GalleryLayoutMode;

export default function PublicGallery() {
  const params = useParams();
  const slug = params.slug as string;

  const [gallery, setGallery] = useState<PublicGalleryData | null>(null);
  const [albums, setAlbums] = useState<PublicGalleryAlbum[]>([]);
  const [media, setMedia] = useState<PublicGalleryMedia[]>([]);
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
  const [viewMode, setViewMode] = useState<GalleryViewMode>("photos");
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("masonry");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Lightbox & video state
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [playingVideo, setPlayingVideo] = useState<PublicGalleryMedia | null>(null);
  const [isSlideshowPlaying, setIsSlideshowPlaying] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const activeThumbRef = useRef<HTMLButtonElement>(null);

  // Proofing / favorites state
  const [clientEmail, setClientEmail] = useState<string | null>(null);
  const [guestName, setGuestName] = useState("");
  const [favorites, setFavorites] = useState<number[]>([]);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [tempEmail, setTempEmail] = useState("");
  const [tempGuestName, setTempGuestName] = useState("");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [favoriteActionMediaId, setFavoriteActionMediaId] = useState<number | null>(null);
  const [proofingLists, setProofingLists] = useState<Record<string, number[]>>({ Favorites: [] });
  const [activeProofingList, setActiveProofingList] = useState("Favorites");
  const [proofingNotes, setProofingNotes] = useState<Record<string, string>>({});
  const [proofingLocked, setProofingLocked] = useState(false);
  const [maxProofingSelections, setMaxProofingSelections] = useState(0);
  const [submittingProofing, setSubmittingProofing] = useState(false);
  const [showNewListInput, setShowNewListInput] = useState(false);
  const [newListName, setNewListName] = useState("");

  // PWA install & Analytics state
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const viewTrackedRef = useRef(false);

  // Share & Download modals
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [downloadPinUnlocked, setDownloadPinUnlocked] = useState(false);
  const [verifiedDownloadPin, setVerifiedDownloadPin] = useState("");
  const [downloadResolution, setDownloadResolution] = useState<"high" | "web">("high");
  const [downloadLimitInfo, setDownloadLimitInfo] = useState<{
    limitReached: boolean;
    maxFreeDownloads: number;
    usedCount?: number;
    remaining: number;
    extraPhotoPrice: number;
    fullGalleryDigitalPrice: number;
    extraCountNeeded?: number;
    extraMediaIdsNeeded?: number[];
    extraTotalUsd?: number;
  } | null>(null);
  const [downloadAllowance, setDownloadAllowance] = useState<{
    maxFreeDownloads: number;
    usedCount: number;
    remaining: number | null;
    fullUnlocked: boolean;
    downloadedMediaIds: number[];
    unlockedMediaIds: number[];
    extraPhotoPrice: number;
    fullGalleryDigitalPrice: number;
  } | null>(null);
  const [extraPaymentModal, setExtraPaymentModal] = useState<ExtraPhotosModalData | null>(null);
  const [unlockingDigital, setUnlockingDigital] = useState(false);
  const [unlockedPassword, setUnlockedPassword] = useState("");
  const [isDownloadPinModalOpen, setIsDownloadPinModalOpen] = useState(false);
  const [downloadPinInput, setDownloadPinInput] = useState("");
  const [downloadPinError, setDownloadPinError] = useState("");
  const [isVerifyingDownloadPin, setIsVerifyingDownloadPin] = useState(false);
  const [pendingDownloadAction, setPendingDownloadAction] = useState<(() => void) | null>(null);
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
    if (typeof window !== "undefined") {
      if (sessionStorage.getItem(`gallery_dlpin_${slug}`) === "1") {
        setDownloadPinUnlocked(true);
        setVerifiedDownloadPin(sessionStorage.getItem(`gallery_dlpin_val_${slug}`) || "");
      }
      const savedPass = sessionStorage.getItem(`gallery_pw_${slug}`) || "";
      if (savedPass) setUnlockedPassword(savedPass);

      // Verify Stripe digital download unlock on return
      const params = new URLSearchParams(window.location.search);
      const sessionId = params.get("stripe_session_id");
      if (sessionId) {
        fetch("/api/stripe/verify-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, slug }),
        })
          .then((r) => r.json())
          .then((res) => {
            if (res.success && res.paid) {
              setDownloadLimitInfo(null);
              showToast("Full gallery downloads unlocked!");
            }
          })
          .catch(() => {});
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete("stripe_session_id");
        window.history.replaceState({}, "", nextUrl.toString());
      }
    }
  }, [slug]);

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

        if (passwordAttempt) {
          setUnlockedPassword(passwordAttempt);
          if (typeof window !== "undefined") {
            sessionStorage.setItem(`gallery_pw_${slug}`, passwordAttempt);
          }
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

  // Load client proofing email from localStorage + register PWA prompt + log view
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedEmail = localStorage.getItem(`gallery_email_${slug}`);
      const savedName = localStorage.getItem(`gallery_name_${slug}`) || "";
      if (savedEmail) {
        setClientEmail(savedEmail);
        setTempEmail(savedEmail);
      }
      if (savedName) {
        setGuestName(savedName);
        setTempGuestName(savedName);
      }
      const onBeforeInstall = (e: Event) => {
        e.preventDefault();
        setDeferredInstallPrompt(e);
      };
      window.addEventListener("beforeinstallprompt", onBeforeInstall);
      return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    }
  }, [slug]);

  useEffect(() => {
    if (gallery?.Gallery_ID && !isLocked && !viewTrackedRef.current) {
      viewTrackedRef.current = true;
      const savedEmail =
        typeof window !== "undefined" ? localStorage.getItem(`gallery_email_${slug}`) : null;
      fetch("/api/gallery-analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          eventType: "view",
          email: savedEmail || undefined,
        }),
      }).catch(() => {});
    }
  }, [gallery?.Gallery_ID, isLocked, slug]);

  useEffect(() => {
    if (clientEmail && gallery?.Gallery_ID && !isLocked) {
      fetch(`/api/gallery-favorites?galleryId=${gallery.Gallery_ID}&email=${encodeURIComponent(clientEmail)}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setFavorites(data.data || []);
            if (data.proofingMeta) {
              setProofingLists(data.proofingMeta.lists || { Favorites: data.data || [] });
              setProofingNotes(data.proofingMeta.notes || {});
              setProofingLocked(Boolean(data.proofingMeta.locked));
              setMaxProofingSelections(Number(data.proofingMeta.maxSelections || 0));
            }
          }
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

  const activeListIds = useMemo(() => {
    if (activeProofingList === "Favorites") return favorites;
    return proofingLists[activeProofingList] || [];
  }, [activeProofingList, favorites, proofingLists]);

  const photos = useMemo(() => {
    return media.filter((m) => {
      const matchesAlbum = activeAlbumId === "all" ? true : m.Album_ID === activeAlbumId;
      const matchesFavorites = showFavoritesOnly ? activeListIds.includes(m.Media_ID) : true;
      return m.Media_Type === "photo" && matchesAlbum && matchesFavorites;
    });
  }, [media, activeAlbumId, showFavoritesOnly, activeListIds]);

  const videos = useMemo(() => {
    return media.filter((m) => {
      const matchesAlbum = activeAlbumId === "all" ? true : m.Album_ID === activeAlbumId;
      const matchesFavorites = showFavoritesOnly ? activeListIds.includes(m.Media_ID) : true;
      return m.Media_Type === "video" && matchesAlbum && matchesFavorites;
    });
  }, [media, activeAlbumId, showFavoritesOnly, activeListIds]);

  // Smart Photos / Films switcher: resets incompatible single-type album filters cleanly
  const handleViewModeChange = (nextMode: GalleryViewMode) => {
    const needsAlbumReset =
      activeAlbumId !== "all" &&
      !media.some(
        (m) =>
          m.Album_ID === activeAlbumId &&
          (nextMode === "photos" ? m.Media_Type === "photo" : m.Media_Type === "video")
      );

    if (nextMode === viewMode && !needsAlbumReset) return;

    setIsTransitioning(true);
    setTimeout(() => {
      if (needsAlbumReset) {
        setActiveAlbumId("all");
      }
      setViewMode(nextMode);
      const nav = document.getElementById("gallery-content");
      if (nav) {
        const rect = nav.getBoundingClientRect();
        if (rect.top < 0) {
          nav.scrollIntoView({ behavior: "smooth" });
        }
      }
      setTimeout(() => setIsTransitioning(false), 60);
    }, 120);
  };

  const handleToggleFavorite = useCallback(
    async (mediaId: number, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (!clientEmail) {
        setFavoriteActionMediaId(mediaId);
        setIsEmailModalOpen(true);
        return;
      }
      if (proofingLocked) {
        showToast("Proofing selection is locked.");
        return;
      }

      const isCustomList = activeProofingList !== "Favorites";
      const currentSet = isCustomList ? proofingLists[activeProofingList] || [] : favorites;
      const isFav = currentSet.includes(mediaId);

      if (!isFav && maxProofingSelections > 0 && currentSet.length >= maxProofingSelections) {
        showToast(`Selection limit (${maxProofingSelections}) reached`);
        return;
      }

      if (isCustomList) {
        setProofingLists((prev) => ({
          ...prev,
          [activeProofingList]: isFav
            ? currentSet.filter((id) => id !== mediaId)
            : [...currentSet, mediaId],
        }));
      } else {
        setFavorites((prev) => (isFav ? prev.filter((id) => id !== mediaId) : [...prev, mediaId]));
      }

      try {
        if (!gallery?.Gallery_ID) return;
        const res = await fetch("/api/gallery-favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isCustomList
              ? {
                  action: "toggle_list_item",
                  listName: activeProofingList,
                  galleryId: gallery.Gallery_ID,
                  mediaId,
                  email: clientEmail,
                }
              : {
                  galleryId: gallery.Gallery_ID,
                  mediaId,
                  email: clientEmail,
                }
          ),
        });
        const data = await res.json();
        if (!data.success) {
          if (data.error) showToast(data.error);
          if (isCustomList) {
            setProofingLists((prev) => ({ ...prev, [activeProofingList]: currentSet }));
          } else {
            setFavorites((prev) => (isFav ? [...prev, mediaId] : prev.filter((id) => id !== mediaId)));
          }
        }
      } catch {
        if (isCustomList) {
          setProofingLists((prev) => ({ ...prev, [activeProofingList]: currentSet }));
        } else {
          setFavorites((prev) => (isFav ? [...prev, mediaId] : prev.filter((id) => id !== mediaId)));
        }
      }
    },
    [clientEmail, favorites, proofingLists, activeProofingList, proofingLocked, maxProofingSelections, gallery?.Gallery_ID]
  );

  const handleSaveProofingNote = useCallback(
    async (mediaId: number, note: string) => {
      if (!clientEmail || !gallery?.Gallery_ID) return;
      const trimmed = note.trim();
      setProofingNotes((prev) => {
        const next = { ...prev };
        if (trimmed) next[String(mediaId)] = trimmed;
        else delete next[String(mediaId)];
        return next;
      });
      const res = await fetch("/api/gallery-favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_note",
          galleryId: gallery.Gallery_ID,
          mediaId,
          email: clientEmail,
          note: trimmed,
        }),
      });
      const data = await res.json();
      if (data.success) showToast("Comment saved for studio");
    },
    [clientEmail, gallery?.Gallery_ID]
  );

  const handleCreateProofingList = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newListName.trim();
    if (!trimmed || !clientEmail || !gallery?.Gallery_ID) return;
    const res = await fetch("/api/gallery-favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_list",
        galleryId: gallery.Gallery_ID,
        email: clientEmail,
        listName: trimmed,
      }),
    });
    const data = await res.json();
    if (data.success) {
      setProofingLists((prev) => ({ ...prev, [trimmed]: prev[trimmed] || [] }));
      setActiveProofingList(trimmed);
      setNewListName("");
      setShowNewListInput(false);
      showToast(`Created "${trimmed}" list`);
    }
  };

  const handleSubmitProofingSelection = async () => {
    if (!clientEmail || !gallery?.Gallery_ID || proofingLocked) return;
    setSubmittingProofing(true);
    try {
      const res = await fetch("/api/gallery-favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_selection",
          galleryId: gallery.Gallery_ID,
          email: clientEmail,
          listName: activeProofingList,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setProofingLocked(true);
        showToast("Final selection submitted & locked!");
      }
    } finally {
      setSubmittingProofing(false);
    }
  };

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
    const cleanGuestName = tempGuestName.trim();
    localStorage.setItem(`gallery_email_${slug}`, email);
    if (cleanGuestName) {
      localStorage.setItem(`gallery_name_${slug}`, cleanGuestName);
      setGuestName(cleanGuestName);
    }
    setClientEmail(email);
    setIsEmailModalOpen(false);

    fetch("/api/gallery-analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        eventType: "guest_capture",
        email,
        name: cleanGuestName || undefined,
      }),
    }).catch(() => {});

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
      if (albumId !== "all") {
        const albumMedia = media.filter((m) => m.Album_ID === albumId);
        const albumHasPhotos = albumMedia.some((m) => m.Media_Type === "photo");
        const albumHasVideos = albumMedia.some((m) => m.Media_Type === "video");
        if (albumHasVideos && !albumHasPhotos) {
          setViewMode("films");
        } else if (albumHasPhotos && !albumHasVideos) {
          setViewMode("photos");
        }
      }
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

  const requireDownloadPinOrRun = (action: () => void) => {
    if (gallery?.protection?.hasDownloadPin && !downloadPinUnlocked) {
      setPendingDownloadAction(() => action);
      setDownloadPinInput("");
      setDownloadPinError("");
      setIsDownloadPinModalOpen(true);
      return;
    }
    action();
  };

  const handleVerifyDownloadPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!downloadPinInput.trim()) return;
    setIsVerifyingDownloadPin(true);
    setDownloadPinError("");
    try {
      const res = await fetch(`/api/galleries/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: downloadPinInput.trim() }),
      });
      const data = await res.json();
      if (data.success && data.verified) {
        setDownloadPinUnlocked(true);
        setVerifiedDownloadPin(downloadPinInput.trim());
        if (typeof window !== "undefined") {
          sessionStorage.setItem(`gallery_dlpin_${slug}`, "1");
          sessionStorage.setItem(`gallery_dlpin_val_${slug}`, downloadPinInput.trim());
        }
        setIsDownloadPinModalOpen(false);
        const fn = pendingDownloadAction;
        setPendingDownloadAction(null);
        if (fn) fn();
      } else {
        setDownloadPinError(data.error || "Incorrect download PIN. Please try again.");
      }
    } catch {
      setDownloadPinError("Unable to verify PIN right now. Please try again.");
    } finally {
      setIsVerifyingDownloadPin(false);
    }
  };

  const handleUnlockFullGalleryDigital = async () => {
    setUnlockingDigital(true);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "digital_unlock",
          slug,
          email: clientEmail || tempEmail || "",
          mediaId: "all",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.url) {
        showToast(json.error || "Online unlock is unavailable; please visit the Print Store.");
        return;
      }
      window.location.href = json.url;
    } catch {
      showToast("Could not start digital unlock checkout.");
    } finally {
      setUnlockingDigital(false);
    }
  };

  const refreshDownloadAllowance = useCallback(async () => {
    if (!slug) return;
    try {
      const qs = new URLSearchParams({ slug });
      if (clientEmail) qs.set("email", clientEmail);
      const res = await fetch(`/api/gallery-download/allowance?${qs.toString()}`);
      const json = await res.json();
      if (json?.success && json.allowance) {
        setDownloadAllowance(json.allowance);
      }
    } catch {
      // ignore non-fatal allowance preview fetch errors
    }
  }, [slug, clientEmail]);

  useEffect(() => {
    if (gallery?.protection?.maxFreeDownloads && gallery.protection.maxFreeDownloads > 0) {
      refreshDownloadAllowance();
    }
  }, [gallery?.protection?.maxFreeDownloads, refreshDownloadAllowance]);

  const handleDownloadSingle = async (photo: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    requireDownloadPinOrRun(async () => {
      const filename = photo.File_Name || `photo-${photo.Media_ID}.jpg`;
      const size = gallery?.protection?.allowHighRes === false ? "web" : downloadResolution;
      const dlUrl = `/api/gallery-download?url=${encodeURIComponent(photo.Url)}&filename=${encodeURIComponent(filename)}&slug=${encodeURIComponent(slug)}&mediaId=${photo.Media_ID}&size=${size}&email=${encodeURIComponent(clientEmail || "")}`;

      if (gallery?.protection?.maxFreeDownloads && gallery.protection.maxFreeDownloads > 0) {
        const res = await fetch(dlUrl);
        if (res.status === 402) {
          const errJson = await res.json().catch(() => ({}));
          const modalPayload: ExtraPhotosModalData = {
            maxFreeDownloads: errJson.maxFreeDownloads || gallery.protection.maxFreeDownloads,
            usedCount: errJson.usedCount ?? gallery.protection.maxFreeDownloads,
            remaining: errJson.remaining ?? 0,
            extraPhotoPrice: errJson.extraPhotoPrice || gallery.protection.extraPhotoPrice || 15,
            fullGalleryDigitalPrice:
              errJson.fullGalleryDigitalPrice || gallery.protection.fullGalleryDigitalPrice || 149,
            extraCountNeeded: errJson.extraCountNeeded || 1,
            extraMediaIdsNeeded:
              Array.isArray(errJson.extraMediaIdsNeeded) && errJson.extraMediaIdsNeeded.length > 0
                ? errJson.extraMediaIdsNeeded
                : [Number(photo.Media_ID)],
            extraTotalUsd:
              errJson.extraTotalUsd || errJson.extraPhotoPrice || gallery.protection.extraPhotoPrice || 15,
          };
          setDownloadLimitInfo({
            limitReached: true,
            ...modalPayload,
          });
          setExtraPaymentModal(modalPayload);
          return;
        }
        if (!res.ok) {
          showToast("Download failed");
          return;
        }
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
        refreshDownloadAllowance();
        return;
      }

      const link = document.createElement("a");
      link.href = dlUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  };

  const handleDownloadZip = async (
    items: any[],
    archiveLabel: string,
    scope: "all" | "album" | "favorites" = "all"
  ) => {
    if (items.length === 0) {
      showToast("No photos available in this selection");
      return;
    }

    setDownloadLimitInfo(null);
    zipCancelledRef.current = false;
    setZipStatus({
      active: true,
      label: archiveLabel,
      current: 0,
      total: items.length,
      phase: "zipping",
    });

    try {
      const res = await fetch("/api/gallery-download/zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          scope,
          albumId: scope === "album" && activeAlbumId !== "all" ? activeAlbumId : undefined,
          mediaIds: scope === "favorites" ? items.map((i) => i.Media_ID) : undefined,
          resolution:
            gallery?.protection?.allowHighRes === false ? "web" : downloadResolution,
          email: clientEmail || undefined,
          downloadPin:
            verifiedDownloadPin ||
            (typeof window !== "undefined" ? sessionStorage.getItem(`gallery_dlpin_val_${slug}`) : "") ||
            undefined,
          password:
            unlockedPassword ||
            (typeof window !== "undefined" ? sessionStorage.getItem(`gallery_pw_${slug}`) : "") ||
            undefined,
        }),
      });

      if (zipCancelledRef.current) {
        setZipStatus(null);
        return;
      }

      if (res.status === 402) {
        const errJson = await res.json().catch(() => ({}));
        setZipStatus(null);
        const modalPayload: ExtraPhotosModalData = {
          maxFreeDownloads: errJson.maxFreeDownloads || gallery?.protection?.maxFreeDownloads || 0,
          usedCount: errJson.usedCount ?? 0,
          remaining: errJson.remaining ?? 0,
          extraPhotoPrice: errJson.extraPhotoPrice || gallery?.protection?.extraPhotoPrice || 15,
          fullGalleryDigitalPrice:
            errJson.fullGalleryDigitalPrice || gallery?.protection?.fullGalleryDigitalPrice || 149,
          extraCountNeeded: errJson.extraCountNeeded || 1,
          extraMediaIdsNeeded: Array.isArray(errJson.extraMediaIdsNeeded)
            ? errJson.extraMediaIdsNeeded
            : [],
          extraTotalUsd: errJson.extraTotalUsd || 0,
        };
        setDownloadLimitInfo({
          limitReached: true,
          ...modalPayload,
        });
        setIsDownloadModalOpen(false);
        setExtraPaymentModal(modalPayload);
        return;
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Failed to generate ZIP archive");
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const safeTitle = (gallery?.Title || slug || "gallery")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      const safeScope = archiveLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${safeTitle}-${safeScope}-${downloadResolution}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

      setZipStatus(null);
      setIsDownloadModalOpen(false);
      refreshDownloadAllowance();
      showToast(`Downloaded ${items.length} photo${items.length !== 1 ? "s" : ""}`);
    } catch (err: any) {
      console.error("ZIP error:", err);
      setZipStatus(null);
      showToast(err?.message || "Failed to create ZIP archive");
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
            style={{ objectPosition: coverFocusToObjectPosition(gallery.coverFocus) }}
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
  const collectionTitle = gallery.Client_Name || gallery.Title;
  const rawAlbumName =
    activeAlbumId === "all"
      ? "All"
      : albums.find((a) => a.Album_ID === activeAlbumId)?.Name || "Album";
  const currentAlbumName =
    activeAlbumId === "all" ? "All" : formatGalleryAlbumName(rawAlbumName);
  const favoritedPhotos = allPhotos.filter((p) => favorites.includes(p.Media_ID));

  return (
    <div className="bg-[#faf9f6] min-h-[100dvh] text-stone-900 overflow-x-clip">
      {/* Editorial Full-Bleed Hero */}
      <section className="relative h-[92dvh] sm:h-[100dvh] w-full bg-stone-950 flex items-center justify-center overflow-hidden">
        {gallery.Cover_Image && (
          <img
            src={gallery.Cover_Image}
            alt={gallery.Title}
            className="absolute inset-0 w-full h-full object-cover opacity-80"
            style={{ objectPosition: coverFocusToObjectPosition(gallery.coverFocus) }}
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
            {collectionTitle}
          </h1>

          <p className="text-xs sm:text-sm uppercase tracking-[0.22em] text-white/80 mb-8">
            {hasPhotos ? formatMediaCount(allPhotos.length, "Photo", "Photos") : ""}
            {hasPhotos && hasVideos ? "  •  " : ""}
            {hasVideos ? formatMediaCount(allVideos.length, "Film", "Films") : ""}
          </p>

          <button
            type="button"
            onClick={scrollToContent}
            className="bg-white/10 hover:bg-white text-white hover:text-stone-950 border border-white/75 px-8 py-3.5 text-xs font-bold tracking-[0.22em] uppercase backdrop-blur-sm transition-all cursor-pointer"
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

      {/* Unified Sticky Navigation + Category Filter Bar */}
      <GalleryStickyHeader
        slug={slug}
        collectionTitle={collectionTitle}
        companyName={companyName}
        hasPhotos={hasPhotos}
        hasVideos={hasVideos}
        totalPhotosCount={allPhotos.length}
        totalVideosCount={allVideos.length}
        visiblePhotosCount={photos.length}
        viewMode={viewMode}
        onSelectViewMode={handleViewModeChange}
        layoutMode={layoutMode}
        onSelectLayoutMode={setLayoutMode}
        visibleAlbums={visibleAlbums}
        allMedia={media}
        activeAlbumId={activeAlbumId}
        onSelectAlbum={handleAlbumChange}
        enableProofing={gallery.Enable_Proofing}
        allowDownload={gallery.Allow_Download !== false}
        favoritesCount={activeListIds.length}
        showFavoritesOnly={showFavoritesOnly}
        onToggleFavoritesOnly={() => setShowFavoritesOnly(!showFavoritesOnly)}
        onOpenDownloadModal={() => requireDownloadPinOrRun(() => setIsDownloadModalOpen(true))}
        onOpenShareModal={() => setIsShareModalOpen(true)}
        onOpenInstallModal={() => setIsInstallModalOpen(true)}
        onStartSlideshow={() => {
          setLightboxIndex(0);
          setIsSlideshowPlaying(true);
        }}
      />

      {/* Early-Bird Print Store Sale Banner */}
      {gallery.saleBanner?.enabled && (
        <div className="bg-[#1C1D22] text-white px-4 py-2.5 border-b border-stone-800">
          <div className="max-w-[2000px] mx-auto flex flex-wrap items-center justify-center sm:justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-center sm:text-left">
              <ShoppingBag size={13} className="text-amber-300 shrink-0" />
              <span>
                <strong className="text-amber-200">{gallery.saleBanner.headline}</strong>
                {gallery.saleBanner.couponCode ? (
                  <> — Use code <code className="px-1.5 py-0.5 rounded bg-white/15 text-white font-bold">{gallery.saleBanner.couponCode}</code></>
                ) : null}
              </span>
            </div>
            <Link
              href={`/gallery/${slug}/store`}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-stone-950 font-bold text-[11px] hover:bg-stone-200 transition-colors shrink-0"
            >
              Shop Print Store
            </Link>
          </div>
        </div>
      )}

      {/* Expiration Countdown Banner */}
      {gallery.protection?.expiresAt && (() => {
        const expDate = new Date(`${gallery.protection.expiresAt.slice(0, 10)}T23:59:59`);
        if (Number.isNaN(expDate.getTime())) return null;
        const diffDays = Math.ceil((expDate.getTime() - Date.now()) / (1000 * 3600 * 24));
        const formattedExp = expDate.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
        return (
          <div className="bg-stone-900 text-stone-100 border-b border-stone-800 px-4 py-2.5">
            <div className="max-w-[2000px] mx-auto flex flex-wrap items-center justify-center sm:justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-center sm:text-left">
                <Clock size={14} className="text-amber-300 shrink-0" />
                <span>
                  {diffDays > 0
                    ? `Gallery archives in ${diffDays} ${diffDays === 1 ? "day" : "days"} (${formattedExp}) — Download your favorites or order heirloom prints.`
                    : `Gallery archive date reached (${formattedExp}) — Order prints or download your keepsakes soon.`}
                </span>
              </div>
              <Link
                href={`/gallery/${slug}/store`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-stone-950 font-bold text-[11px] tracking-wide hover:bg-stone-200 transition-colors shrink-0"
              >
                <ShoppingBag size={12} /> Order Prints
              </Link>
            </div>
          </div>
        );
      })()}

      {/* Main Media Canvas */}
      <main
        ref={contentRef}
        className="px-3 sm:px-5 lg:px-8 pt-5 sm:pt-7 pb-20 max-w-[2000px] mx-auto min-h-[70dvh] transition-opacity duration-200"
        style={{ opacity: isTransitioning ? 0 : 1 }}
      >
        {viewMode === "photos" ? (
          <>
            {photos.length === 0 ? (
              <div className="py-24 text-center">
                <ImageIcon size={36} className="mx-auto mb-3 text-stone-300" />
                <p className="text-sm text-stone-500 font-medium">
                  {showFavoritesOnly
                    ? "No favorited photos in this section yet."
                    : "No photos available in this section."}
                </p>
                {showFavoritesOnly && (
                  <button
                    type="button"
                    onClick={() => setShowFavoritesOnly(false)}
                    className="mt-4 px-4 py-2 rounded-full bg-stone-900 text-white text-xs font-bold cursor-pointer"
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
                    onContextMenu={gallery.protection?.watermarkEnabled ? (e) => e.preventDefault() : undefined}
                    className="group mb-2.5 sm:mb-3.5 relative break-inside-avoid cursor-pointer overflow-hidden rounded-sm bg-stone-200/70"
                  >
                    <img
                      src={photo.Url}
                      alt={photo.Caption || photo.File_Name || ""}
                      loading="lazy"
                      draggable={!gallery.protection?.watermarkEnabled}
                      className="w-full block bg-stone-100 transition-transform duration-500 group-hover:scale-[1.015]"
                    />
                    {gallery.protection?.watermarkEnabled && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
                      >
                        <span className="-rotate-24 text-white/40 text-xs sm:text-sm font-bold tracking-[0.26em] uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)] px-2 text-center">
                          {gallery.protection.watermarkText || companyName || "PROOF"}
                        </span>
                      </div>
                    )}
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
                        <Download size={16} className="text-stone-900" />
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
                    onContextMenu={gallery.protection?.watermarkEnabled ? (e) => e.preventDefault() : undefined}
                    className="group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-md bg-stone-200/70"
                  >
                    <img
                      src={photo.Thumbnail_Url || photo.Url}
                      alt={photo.Caption || photo.File_Name || ""}
                      loading="lazy"
                      draggable={!gallery.protection?.watermarkEnabled}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    {gallery.protection?.watermarkEnabled && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
                      >
                        <span className="-rotate-24 text-white/40 text-[11px] font-bold tracking-[0.24em] uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)] px-2 text-center">
                          {gallery.protection.watermarkText || companyName || "PROOF"}
                        </span>
                      </div>
                    )}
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
                        <Download size={15} className="text-stone-900" />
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
                    <div
                      className="relative overflow-hidden bg-stone-100"
                      onContextMenu={gallery.protection?.watermarkEnabled ? (e) => e.preventDefault() : undefined}
                    >
                      <img
                        src={photo.Url}
                        alt={photo.Caption || photo.File_Name || ""}
                        loading="lazy"
                        draggable={!gallery.protection?.watermarkEnabled}
                        className="w-full max-h-[82dvh] object-cover block transition-transform duration-700 group-hover:scale-[1.015]"
                      />
                      {gallery.protection?.watermarkEnabled && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
                        >
                          <span className="-rotate-24 text-white/40 text-sm sm:text-base font-bold tracking-[0.28em] uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]">
                            {gallery.protection.watermarkText || companyName || "PROOF"}
                          </span>
                        </div>
                      )}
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
                          <Download size={17} className="text-stone-900" />
                        </button>
                      )}
                    </div>
                    {photo.Caption && (
                      <figcaption className="px-4 py-3 text-xs text-stone-500 text-center tracking-wide">
                        {photo.Caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            )}

            {/* Featured Films Showcase when browsing All */}
            {activeAlbumId === "all" && !showFavoritesOnly && allVideos.length > 0 && (
              <GalleryFilmGrid
                videos={allVideos}
                albums={albums}
                fallbackPosterUrl={gallery.Cover_Image}
                onPlayVideo={(video) => setPlayingVideo(video)}
                compactSectionHeader={true}
                onViewAllFilmsTab={() => handleViewModeChange("films")}
              />
            )}
          </>
        ) : (
          /* Dedicated Films View */
          <GalleryFilmGrid
            videos={videos}
            albums={albums}
            fallbackPosterUrl={gallery.Cover_Image}
            onPlayVideo={(video) => setPlayingVideo(video)}
          />
        )}
      </main>

      {/* Editorial Studio Footer */}
      <GalleryEditorialFooter
        slug={slug}
        collectionTitle={collectionTitle}
        companyName={companyName}
        eventDateLabel={eventDateLabel}
        studioUserId={gallery.User_ID}
        hasFloatingBar={Boolean(gallery.Enable_Proofing && favorites.length > 0)}
      />

      {/* Upgraded Photo Lightbox */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <GalleryLightboxModal
          slug={slug}
          photos={photos}
          albums={albums}
          lightboxIndex={lightboxIndex}
          favorites={activeListIds}
          enableProofing={gallery.Enable_Proofing}
          allowDownload={gallery.Allow_Download !== false}
          watermarkEnabled={Boolean(gallery.protection?.watermarkEnabled)}
          watermarkText={gallery.protection?.watermarkText || companyName || "PROOF"}
          proofingNotes={proofingNotes}
          isProofingLocked={proofingLocked}
          onSaveProofingNote={handleSaveProofingNote}
          isSlideshowPlaying={isSlideshowPlaying}
          activeThumbRef={activeThumbRef}
          onSelectIndex={(idx) => {
            setLightboxIndex(idx);
            setIsSlideshowPlaying(false);
          }}
          onToggleSlideshow={() => setIsSlideshowPlaying((p) => !p)}
          onToggleFavorite={handleToggleFavorite}
          onDownloadSingle={handleDownloadSingle}
          onClose={() => {
            setLightboxIndex(null);
            setIsSlideshowPlaying(false);
          }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        />
      )}

      {/* Upgraded Film Player Modal */}
      {playingVideo && (
        <GalleryFilmPlayerModal
          playingVideo={playingVideo}
          allVideos={allVideos}
          albums={albums}
          downloadUrl={gallery.Download_Url}
          allowDownload={gallery.Allow_Download !== false}
          onSelectVideo={(video) => setPlayingVideo(video)}
          onClose={() => setPlayingVideo(null)}
        />
      )}

      {/* Floating Proofing Favorites Bar */}
      {gallery.Enable_Proofing && (activeListIds.length > 0 || Object.keys(proofingLists).length > 1 || proofingLocked) && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 backdrop-blur-md text-white px-4 sm:px-5 py-2.5 rounded-full shadow-2xl border border-white/10 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 max-w-[96vw]"
          style={{ bottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="flex items-center gap-1.5 shrink-0">
            <Heart size={16} fill="#ef4444" color="#ef4444" />
            <span className="text-xs sm:text-sm font-bold tabular-nums">
              {activeListIds.length}
              {maxProofingSelections > 0 ? ` / ${maxProofingSelections}` : ""} Selected
            </span>
          </div>

          {Object.keys(proofingLists).length > 0 && (
            <>
              <div className="w-px h-4 bg-slate-700" />
              <select
                value={activeProofingList}
                onChange={(e) => setActiveProofingList(e.target.value)}
                aria-label="Proofing List"
                className="bg-slate-800 text-white text-xs font-semibold rounded-full px-2.5 py-1 border border-slate-700 focus:outline-none cursor-pointer"
              >
                {Object.keys(proofingLists).map((name) => (
                  <option key={name} value={name}>
                    {name} ({name === "Favorites" ? favorites.length : (proofingLists[name] || []).length})
                  </option>
                ))}
              </select>
              {!proofingLocked && (
                showNewListInput ? (
                  <form onSubmit={handleCreateProofingList} className="flex items-center gap-1">
                    <input
                      type="text"
                      value={newListName}
                      onChange={(e) => setNewListName(e.target.value)}
                      placeholder="List name..."
                      className="w-24 bg-slate-800 text-white text-xs rounded-full px-2.5 py-1 border border-slate-600 focus:outline-none"
                    />
                    <button type="submit" className="text-[11px] font-bold bg-teal-600 text-white px-2.5 py-1 rounded-full border-0 cursor-pointer">Add</button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowNewListInput(true)}
                    className="text-[11px] font-semibold text-slate-300 hover:text-white bg-transparent border border-slate-700 rounded-full px-2.5 py-1 cursor-pointer"
                  >
                    + List
                  </button>
                )
              )}
            </>
          )}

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

          {clientEmail && !proofingLocked && activeListIds.length > 0 && (
            <>
              <div className="w-px h-4 bg-slate-700" />
              <button
                type="button"
                disabled={submittingProofing}
                onClick={handleSubmitProofingSelection}
                className="text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1 rounded-full border-0 cursor-pointer whitespace-nowrap"
              >
                {submittingProofing ? "Submitting..." : "Submit Final"}
              </button>
            </>
          )}

          {proofingLocked && (
            <span className="text-[11px] font-bold bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full border border-emerald-500/30">
              ✓ Submitted &amp; Locked
            </span>
          )}

          {clientEmail && (
            <>
              <div className="w-px h-4 bg-slate-700 hidden sm:block" />
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(true)}
                title={`Signed in as ${guestName || clientEmail}`}
                className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer max-w-[140px] truncate"
              >
                <UserCheck size={13} className="shrink-0" />
                <span className="truncate">{clientEmail}</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Download PIN Verification Modal */}
      {isDownloadPinModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Enter download PIN"
          onClick={() => setIsDownloadPinModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[400px] w-full p-6 text-center"
          >
            <div className="w-11 h-11 rounded-2xl bg-stone-100 text-stone-800 flex items-center justify-center mx-auto mb-3">
              <KeyRound size={20} />
            </div>
            <h2 className="text-base font-extrabold text-slate-900 mb-1">
              Enter Download PIN
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              High-resolution downloads for this gallery are protected with a client PIN.
            </p>
            <form onSubmit={handleVerifyDownloadPin} className="space-y-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                placeholder="Enter PIN (e.g. 2468)"
                value={downloadPinInput}
                onChange={(e) => setDownloadPinInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-full text-center text-lg font-mono font-bold tracking-[0.35em] px-4 py-2.5 rounded-xl border-2 border-slate-200 focus:border-stone-900 focus:outline-none"
              />
              {downloadPinError && (
                <div className="text-xs font-semibold text-red-600">{downloadPinError}</div>
              )}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsDownloadPinModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 bg-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isVerifyingDownloadPin || downloadPinInput.length < 4}
                  className="flex-1 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold border-0 cursor-pointer disabled:opacity-50"
                >
                  {isVerifyingDownloadPin ? "Verifying..." : "Unlock Downloads"}
                </button>
              </div>
            </form>
          </div>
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
              <div className="space-y-3">
                {/* Resolution Choice (High-Res vs Web-Size) */}
                {(gallery.protection?.allowHighRes !== false || gallery.protection?.allowWebSize !== false) && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Download Resolution
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {gallery.protection?.allowHighRes !== false && (
                        <button
                          type="button"
                          onClick={() => setDownloadResolution("high")}
                          className={`p-2 rounded-lg text-left border transition-colors cursor-pointer ${
                            downloadResolution === "high"
                              ? "border-teal-700 bg-teal-50 text-teal-900"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          <div className="text-xs font-bold">High Resolution</div>
                          <div className="text-[10.5px] opacity-80">Original print quality</div>
                        </button>
                      )}
                      {gallery.protection?.allowWebSize !== false && (
                        <button
                          type="button"
                          onClick={() => setDownloadResolution("web")}
                          className={`p-2 rounded-lg text-left border transition-colors cursor-pointer ${
                            downloadResolution === "web" || gallery.protection?.allowHighRes === false
                              ? "border-teal-700 bg-teal-50 text-teal-900"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          <div className="text-xs font-bold">Web Size (2048px)</div>
                          <div className="text-[10.5px] opacity-80">Fast mobile &amp; social sharing</div>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {gallery.protection?.maxFreeDownloads && gallery.protection.maxFreeDownloads > 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
                    <div className="font-bold flex items-center justify-between gap-2">
                      <span>
                        {downloadAllowance?.fullUnlocked
                          ? "Full Gallery Downloads Unlocked"
                          : `${downloadAllowance?.usedCount ?? 0} / ${gallery.protection.maxFreeDownloads} Included Photos Downloaded`}
                      </span>
                      {!downloadAllowance?.fullUnlocked && (
                        <span className="text-[11px] font-semibold text-amber-700">
                          {downloadAllowance?.remaining ?? gallery.protection.maxFreeDownloads} left
                        </span>
                      )}
                    </div>
                    {!downloadAllowance?.fullUnlocked && (
                      <p className="text-[11px] text-amber-800/90 m-0">
                        Already downloaded photos can be re-downloaded free anytime. Additional photos are{" "}
                        <strong>${gallery.protection.extraPhotoPrice || 15}/photo</strong>.
                      </p>
                    )}
                    {downloadLimitInfo?.limitReached && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {gallery.stripeEnabled ? (
                          <button
                            type="button"
                            disabled={unlockingDigital}
                            onClick={handleUnlockFullGalleryDigital}
                            className="px-3.5 py-2 rounded-lg bg-[#35885B] hover:bg-[#2A704A] text-white text-xs font-bold cursor-pointer border-0"
                          >
                            {unlockingDigital
                              ? "Opening Checkout..."
                              : `Unlock All Downloads ($${downloadLimitInfo.fullGalleryDigitalPrice})`}
                          </button>
                        ) : (
                          <Link
                            href={`/gallery/${slug}/store`}
                            className="px-3.5 py-2 rounded-lg bg-stone-900 text-white text-xs font-bold"
                          >
                            Unlock in Print Store
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                ) : null}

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
                    onClick={() => handleDownloadZip(allPhotos, "All Photos", "all")}
                    className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-slate-400 bg-white flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">Download All Photos (ZIP)</div>
                      <div className="text-xs text-slate-500">
                        {allPhotos.length} photo{allPhotos.length !== 1 ? "s" : ""} •{" "}
                        {downloadResolution === "web" || gallery.protection?.allowHighRes === false
                          ? "Web Size (2048px)"
                          : "Original High-Res"}
                      </div>
                    </div>
                    <Download size={16} className="text-slate-600 shrink-0" />
                  </button>
                )}

                {activeAlbumId !== "all" && photos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleDownloadZip(photos, currentAlbumName, "album")}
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
                    onClick={() => handleDownloadZip(favoritedPhotos, "Favorites", "favorites")}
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

      {/* Guest Email Gate (Mandatory when requireGuestEmail is enabled and no visitor email is recorded) */}
      {gallery.protection?.requireGuestEmail && !clientEmail && !isLocked && (
        <div className="fixed inset-0 z-[105] bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleEmailSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-7 text-center shadow-2xl border border-[#e6e3dc]"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#f7f6f2] text-[#1c1d22] flex items-center justify-center mx-auto mb-3.5">
              <Mail size={22} />
            </div>
            <h2 className="text-xl font-serif text-[#1c1d22] mb-1.5">
              {gallery.protection.guestGateHeadline || `Welcome to ${collectionTitle}`}
            </h2>
            <p className="text-xs text-[#6b6e76] mb-5 leading-relaxed">
              Please enter your name and email address to enter this gallery{companyName ? ` curated by ${companyName}` : ""}.
            </p>
            <div className="space-y-3 text-left mb-5">
              <input
                type="text"
                placeholder="Your Full Name (optional)"
                value={tempGuestName}
                onChange={(e) => setTempGuestName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-sm"
              />
              <input
                autoFocus
                required
                type="email"
                placeholder="your.email@example.com"
                value={tempEmail}
                onChange={(e) => setTempEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#1c1d22] hover:bg-black text-white text-xs font-bold uppercase tracking-[0.14em] border-0 cursor-pointer"
            >
              Enter Gallery
            </button>
          </form>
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
              type="text"
              placeholder="Your Name (optional)"
              value={tempGuestName}
              onChange={(e) => setTempGuestName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-slate-900 focus:outline-none text-sm text-center mb-2.5"
            />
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

      <GalleryInstallAppModal
        open={isInstallModalOpen}
        galleryTitle={collectionTitle}
        companyName={companyName}
        canNativePrompt={Boolean(deferredInstallPrompt)}
        onTriggerNativeInstall={async () => {
          if (!deferredInstallPrompt) return;
          deferredInstallPrompt.prompt();
          await deferredInstallPrompt.userChoice;
          setDeferredInstallPrompt(null);
          setIsInstallModalOpen(false);
        }}
        onClose={() => setIsInstallModalOpen(false)}
      />

      <ExtraPhotosPaymentModal
        open={Boolean(extraPaymentModal)}
        slug={slug}
        clientEmail={clientEmail || tempEmail || ""}
        stripeEnabled={Boolean(gallery?.stripeEnabled)}
        data={extraPaymentModal}
        allMedia={allPhotos}
        onClose={() => setExtraPaymentModal(null)}
        onError={(msg) => showToast(msg)}
      />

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
