"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ChevronLeft,
  Image as ImageIcon,
  Trash2,
  Check,
  Eye,
  EyeOff,
  Heart,
  Copy,
  UploadCloud,
  Star,
  X,
  Download,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import {
  coverFocusToObjectPosition,
  formatGalleryAlbumTitle,
  formatMediaCount,
  normalizeCoverFocus,
} from "@/lib/gallery-display-utils";
import GalleryWorkspaceHeader from "@/components/galleries/GalleryWorkspaceHeader";
import GalleryAlbumSidebar from "@/components/galleries/GalleryAlbumSidebar";
import GalleryMediaGrid, {
  type ProofingItemSummary,
} from "@/components/galleries/GalleryMediaGrid";
import CoverFocusPicker from "@/components/galleries/CoverFocusPicker";
import GalleryAnalyticsTab from "@/components/galleries/GalleryAnalyticsTab";

interface UploadItem {
  id: string;
  name: string;
  progress: number;
  status: "pending" | "uploading" | "success" | "error";
  error?: string;
}

export default function GalleryManager() {
  const params = useParams();
  const router = useRouter();
  const galleryId = params.id as string;

  const [gallery, setGallery] = useState<any>(null);
  const [albums, setAlbums] = useState<any[]>([]);
  const [media, setMedia] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [customDomain, setCustomDomain] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  // Navigation & filter state
  const [activeTab, setActiveTab] = useState<"media" | "settings" | "proofing" | "analytics">("media");
  const [selectedAlbumId, setSelectedAlbumId] = useState<number | "all">("all");
  const [proofingFavorites, setProofingFavorites] = useState<Record<string, any[]>>({});
  const [proofingStatuses, setProofingStatuses] = useState<Record<string, any>>({});
  const [selectedClientEmail, setSelectedClientEmail] = useState<string | null>(null);
  const [copiedNames, setCopiedNames] = useState(false);

  // Album rename & reorder feedback
  const [renamingAlbumId, setRenamingAlbumId] = useState<number | null>(null);
  const [renameAlbumText, setRenameAlbumText] = useState("");
  const [orderSavedPulse, setOrderSavedPulse] = useState(false);

  // Studio starred picks (persisted per gallery in localStorage)
  const [starredMediaIds, setStarredMediaIds] = useState<number[]>([]);

  // Bulk selection state
  const [selectedMediaIds, setSelectedMediaIds] = useState<number[]>([]);
  const [bulkMoveTarget, setBulkMoveTarget] = useState<string>("");
  const [isBulkWorking, setIsBulkWorking] = useState(false);

  // Media detail/caption modal
  const [editingMedia, setEditingMedia] = useState<any | null>(null);
  const [editCaption, setEditCaption] = useState("");
  const [editFileName, setEditFileName] = useState("");
  const [editAlbumId, setEditAlbumId] = useState<string>("");
  const [isSavingMedia, setIsSavingMedia] = useState(false);

  // Add album / Add media / Confirm delete modals
  const [isAddAlbumOpen, setIsAddAlbumOpen] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState("");
  const [isAddMediaOpen, setIsAddMediaOpen] = useState(false);
  const [newMediaUrl, setNewMediaUrl] = useState("");
  const [newMediaType, setNewMediaType] = useState<"photo" | "video">("photo");
  const [uploadTab, setUploadTab] = useState<"upload" | "url">("upload");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<UploadItem[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [confirmDeleteGallery, setConfirmDeleteGallery] = useState(false);
  const [confirmDeleteAlbum, setConfirmDeleteAlbum] = useState<any | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  useEffect(() => {
    fetchGallery();
    fetchProofingFavorites();
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`gallery_studio_stars_${galleryId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setStarredMediaIds(parsed.filter(Number.isFinite));
        }
      } catch {
        // Ignore invalid local storage
      }
    }
  }, [galleryId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsAddAlbumOpen(false);
        if (!isUploading) setIsAddMediaOpen(false);
        setEditingMedia(null);
        setConfirmDeleteGallery(false);
        setConfirmDeleteAlbum(null);
        setRenamingAlbumId(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isUploading]);

  const fetchGallery = async () => {
    try {
      const res = await fetch(`/api/galleries/${galleryId}`);
      const data = await res.json();
      if (data.success) {
        setGallery(data.data);
        setAlbums(data.data.albums || []);
        setMedia(data.data.media || []);
        if (data.customDomain) setCustomDomain(data.customDomain);
        if (data.data.albums?.length > 0 && selectedAlbumId === "all") {
          setSelectedAlbumId(data.data.albums[0].Album_ID);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateGallery = async (updates: any, silent = false) => {
    setIsSaving(true);
    try {
      const finalUpdates = { ...updates };
      if (finalUpdates.Cover_Image && finalUpdates.Cover_Image.includes("drive.google.com/file/d/")) {
        const match = finalUpdates.Cover_Image.match(/\/d\/([a-zA-Z0-9_-]+)/);
        if (match && match[1]) {
          finalUpdates.Cover_Image = `https://drive.google.com/thumbnail?id=${match[1]}&sz=w2500`;
        }
      }
      if (typeof finalUpdates.Slug === "string") {
        finalUpdates.Slug = finalUpdates.Slug.toLowerCase()
          .trim()
          .replace(/[^a-z0-9-]+/g, "-")
          .replace(/(^-|-$)+/g, "");
      }

      const res = await fetch(`/api/galleries/${galleryId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(finalUpdates),
      });
      const data = await res.json();
      if (data.success) {
        setGallery((prev: any) => ({ ...(prev || {}), ...data.data }));
        if (!silent) {
          setSaveSuccess(true);
          setTimeout(() => setSaveSuccess(false), 2600);
          showToast("Gallery updated");
        }
      } else {
        showToast(data.error || "Failed to save changes");
      }
    } catch (err) {
      console.error(err);
      showToast("Error saving gallery");
    } finally {
      setIsSaving(false);
    }
  };

  const fetchProofingFavorites = async () => {
    try {
      const res = await fetch(`/api/gallery-favorites/admin?galleryId=${galleryId}`);
      const data = await res.json();
      if (data.success) {
        setProofingFavorites(data.data || {});
        setProofingStatuses(data.clientStatuses || {});
        const emails = Object.keys(data.data || {});
        if (emails.length > 0 && !selectedClientEmail) {
          setSelectedClientEmail(emails[0]);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (activeTab === "proofing") {
      fetchProofingFavorites();
    }
  }, [activeTab]);

  const handleDeleteGallery = async () => {
    try {
      const res = await fetch(`/api/galleries/${galleryId}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        router.push("/dashboard/galleries");
      } else {
        showToast("Failed to delete gallery");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to delete gallery");
    }
  };

  // --- Album Management ---
  const handleAddAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlbumName.trim()) return;
    try {
      const res = await fetch(`/api/gallery-albums`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          Gallery_ID: gallery.Gallery_ID,
          Name: newAlbumName.trim(),
          Sort_Order: albums.length,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setAlbums((prev) => [...prev, data.data]);
        setSelectedAlbumId(data.data.Album_ID);
        setIsAddAlbumOpen(false);
        setNewAlbumName("");
        showToast(`Album "${data.data.Name}" created`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRenameAlbum = async (albumId: number) => {
    const trimmed = renameAlbumText.trim();
    if (!trimmed) {
      setRenamingAlbumId(null);
      return;
    }
    try {
      const res = await fetch(`/api/gallery-albums`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ Album_ID: albumId, Name: trimmed }),
      });
      const data = await res.json();
      if (data.success) {
        setAlbums((prev) => prev.map((a) => (a.Album_ID === albumId ? { ...a, Name: trimmed } : a)));
        showToast("Album renamed");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setRenamingAlbumId(null);
    }
  };

  const persistAlbumOrder = async (nextAlbums: any[]) => {
    setAlbums(nextAlbums);
    try {
      const res = await fetch(`/api/gallery-albums`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          galleryId: gallery.Gallery_ID,
          orderedIds: nextAlbums.map((a) => a.Album_ID),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setOrderSavedPulse(true);
        setTimeout(() => setOrderSavedPulse(false), 2200);
        showToast("Album order saved");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to save album order");
    }
  };

  const moveAlbum = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= albums.length) return;
    const next = [...albums];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    persistAlbumOrder(next);
  };

  const handleReorderByDrop = (fromAlbumId: number, toAlbumId: number) => {
    if (!fromAlbumId || fromAlbumId === toAlbumId) return;
    const fromIdx = albums.findIndex((a) => a.Album_ID === fromAlbumId);
    const toIdx = albums.findIndex((a) => a.Album_ID === toAlbumId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...albums];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    persistAlbumOrder(next);
  };

  const handleDeleteAlbum = async () => {
    if (!confirmDeleteAlbum) return;
    const albumId = confirmDeleteAlbum.Album_ID;
    try {
      await fetch(`/api/gallery-albums?id=${albumId}`, { method: "DELETE" });
      const remainingAlbums = albums.filter((a) => a.Album_ID !== albumId);
      setAlbums(remainingAlbums);
      setMedia((prev) => prev.filter((m) => m.Album_ID !== albumId));
      if (selectedAlbumId === albumId) {
        setSelectedAlbumId(remainingAlbums[0]?.Album_ID ?? "all");
      }
      setConfirmDeleteAlbum(null);
      showToast("Album deleted");
    } catch (err) {
      console.error(err);
    }
  };

  // --- Media Upload (Concurrent R2) & Add via URL ---
  const handleAddMediaUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMediaUrl.trim()) return;

    let thumbnailUrl = newMediaUrl.trim();
    let finalMediaType = newMediaType;
    let finalUrl = newMediaUrl.trim();

    if (finalUrl.includes("youtube.com") || finalUrl.includes("youtu.be")) {
      const videoId = finalUrl.includes("v=")
        ? finalUrl.split("v=")[1].split("&")[0]
        : finalUrl.split("/").pop();
      thumbnailUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
      finalMediaType = "video";
    }

    if (finalUrl.includes("drive.google.com/file/d/")) {
      const match = finalUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        finalUrl = `https://drive.google.com/thumbnail?id=${match[1]}&sz=w2500`;
        thumbnailUrl = `https://drive.google.com/thumbnail?id=${match[1]}&sz=w800`;
      }
    }

    if (finalUrl.includes("vimeo.com")) {
      finalMediaType = "video";
      try {
        const vRes = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(finalUrl)}`);
        if (vRes.ok) {
          const vData = await vRes.json();
          if (vData?.thumbnail_url) thumbnailUrl = vData.thumbnail_url;
        }
      } catch (err) {
        console.error("Failed to fetch Vimeo thumbnail", err);
      }
    }

    const targetAlbumId =
      selectedAlbumId !== "all" ? selectedAlbumId : albums[0]?.Album_ID ?? null;

    try {
      const res = await fetch(`/api/gallery-media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          Gallery_ID: gallery.Gallery_ID,
          Album_ID: targetAlbumId,
          Media_Type: finalMediaType,
          Url: finalUrl,
          Thumbnail_Url: thumbnailUrl,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMedia((prev) => [...prev, data.data]);
        if (!gallery.Cover_Image && finalMediaType === "photo") {
          handleUpdateGallery({ Cover_Image: finalUrl }, true);
        }
        setNewMediaUrl("");
        setIsAddMediaOpen(false);
        showToast("Media added");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(
      (f) => f.type.startsWith("image/") || f.type.startsWith("video/")
    );
    if (files.length === 0) return;

    setIsUploading(true);
    setIsAddMediaOpen(true);
    setUploadTab("upload");

    const queueItems: UploadItem[] = files.map((f, idx) => ({
      id: `${Date.now()}-${idx}-${f.name}`,
      name: f.name,
      progress: 0,
      status: "pending",
    }));
    setUploadQueue(queueItems);

    const targetAlbumId =
      selectedAlbumId !== "all" ? selectedAlbumId : albums[0]?.Album_ID ?? null;

    let uploadHasError = false;
    let firstPhotoUrl: string | null = null;
    let cursor = 0;
    const CONCURRENCY = 4;

    const uploadSingle = async (idx: number) => {
      const file = files[idx];
      const itemId = queueItems[idx].id;

      setUploadQueue((prev) =>
        prev.map((it) => (it.id === itemId ? { ...it, status: "uploading" } : it))
      );

      try {
        const res = await fetch("/api/gallery-media/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            galleryId: gallery.Gallery_ID,
            albumId: targetAlbumId,
            filename: file.name,
            contentType: file.type || "application/octet-stream",
          }),
        });

        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Failed to get upload URL");

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("PUT", data.uploadUrl);
          xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              const percentage = Math.round((event.loaded / event.total) * 100);
              setUploadQueue((prev) =>
                prev.map((it) => (it.id === itemId ? { ...it, progress: percentage } : it))
              );
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else reject(new Error(`Upload failed (HTTP ${xhr.status}). Check R2 CORS.`));
          };
          xhr.onerror = () =>
            reject(new Error("Network error — R2 bucket may need CORS configured for PUT."));
          xhr.send(file);
        });

        const mediaType = file.type.startsWith("video/") ? "video" : "photo";
        const dbRes = await fetch("/api/gallery-media", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            Gallery_ID: gallery.Gallery_ID,
            Album_ID: targetAlbumId,
            Media_Type: mediaType,
            Url: data.publicUrl,
            Thumbnail_Url: data.publicUrl,
            File_Name: data.originalFilename || file.name,
          }),
        });

        const dbData = await dbRes.json();
        if (!dbData.success) throw new Error(dbData.error || "Failed to save media record");

        if (mediaType === "photo" && !firstPhotoUrl) {
          firstPhotoUrl = data.publicUrl;
        }

        setMedia((prev) => [...prev, dbData.data]);
        if (mediaType === "photo" && dbData.data?.Media_ID) {
          fetch("/api/gallery-media/optimize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mediaId: dbData.data.Media_ID }),
          })
            .then((r) => r.json())
            .then((opt) => {
              if (opt.success && opt.thumbnailUrl) {
                setMedia((prev) =>
                  prev.map((m) =>
                    m.Media_ID === dbData.data.Media_ID
                      ? { ...m, Thumbnail_Url: opt.thumbnailUrl }
                      : m
                  )
                );
              }
            })
            .catch(() => {});
        }
        setUploadQueue((prev) =>
          prev.map((it) =>
            it.id === itemId ? { ...it, status: "success", progress: 100 } : it
          )
        );
      } catch (err: any) {
        console.error(err);
        uploadHasError = true;
        setUploadQueue((prev) =>
          prev.map((it) =>
            it.id === itemId
              ? { ...it, status: "error", error: err.message || "Upload failed" }
              : it
          )
        );
      }
    };

    const workers = Array.from({ length: Math.min(CONCURRENCY, files.length) }, async () => {
      while (cursor < files.length) {
        const current = cursor++;
        await uploadSingle(current);
      }
    });

    await Promise.all(workers);

    // Auto-assign Cover Image if gallery doesn't have one yet
    if (!gallery.Cover_Image && firstPhotoUrl) {
      await handleUpdateGallery({ Cover_Image: firstPhotoUrl }, true);
    }

    setIsUploading(false);
    if (!uploadHasError) {
      showToast(`Uploaded ${files.length} file${files.length !== 1 ? "s" : ""}`);
      setTimeout(() => {
        setIsAddMediaOpen(false);
        setUploadQueue([]);
      }, 900);
    }
  };

  const handleUploadCoverToR2 = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setIsUploadingCover(true);
    try {
      const res = await fetch("/api/gallery-media/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          galleryId: gallery.Gallery_ID,
          albumId: "cover",
          filename: file.name,
          contentType: file.type,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to prepare cover upload");

      const putRes = await fetch(data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok) throw new Error(`Cover upload failed (${putRes.status})`);

      await handleUpdateGallery({ Cover_Image: data.publicUrl });
    } catch (err: any) {
      showToast(err.message || "Failed to upload cover image");
    } finally {
      setIsUploadingCover(false);
    }
  };

  // --- Bulk & Single Media Operations ---
  const toggleSelectMedia = (mediaId: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedMediaIds((prev) =>
      prev.includes(mediaId) ? prev.filter((id) => id !== mediaId) : [...prev, mediaId]
    );
  };

  const handleToggleStarMedia = (mediaId: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setStarredMediaIds((prev) => {
      const exists = prev.includes(mediaId);
      const next = exists ? prev.filter((id) => id !== mediaId) : [...prev, mediaId];
      if (typeof window !== "undefined") {
        localStorage.setItem(`gallery_studio_stars_${galleryId}`, JSON.stringify(next));
      }
      return next;
    });
  };

  const handleMoveSingleMedia = async (mediaId: number, targetAlbumId: number) => {
    if (!gallery?.Gallery_ID) return;
    try {
      const res = await fetch("/api/gallery-media", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          galleryId: gallery.Gallery_ID,
          mediaIds: [mediaId],
          albumId: targetAlbumId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMedia((prev) =>
          prev.map((m) => (m.Media_ID === mediaId ? { ...m, Album_ID: targetAlbumId } : m))
        );
        const rawName = albums.find((a) => a.Album_ID === targetAlbumId)?.Name;
        const destName = rawName ? formatGalleryAlbumTitle(rawName) : "album";
        showToast(`Moved to ${destName}`);
      } else {
        showToast(data.error || "Failed to move item");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to move item");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedMediaIds.length === 0) return;
    setIsBulkWorking(true);
    try {
      const res = await fetch(`/api/gallery-media?ids=${selectedMediaIds.join(",")}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setMedia((prev) => prev.filter((m) => !selectedMediaIds.includes(m.Media_ID)));
        showToast(`Deleted ${selectedMediaIds.length} item${selectedMediaIds.length !== 1 ? "s" : ""}`);
        setSelectedMediaIds([]);
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to delete selected items");
    } finally {
      setIsBulkWorking(false);
    }
  };

  const handleBulkMove = async (targetAlbumIdStr: string) => {
    if (!targetAlbumIdStr || selectedMediaIds.length === 0) return;
    const targetAlbumId = Number(targetAlbumIdStr);
    setIsBulkWorking(true);
    try {
      const res = await fetch("/api/gallery-media", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          galleryId: gallery.Gallery_ID,
          mediaIds: selectedMediaIds,
          albumId: targetAlbumId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMedia((prev) =>
          prev.map((m) =>
            selectedMediaIds.includes(m.Media_ID) ? { ...m, Album_ID: targetAlbumId } : m
          )
        );
        const rawDestName = albums.find((a) => a.Album_ID === targetAlbumId)?.Name;
        const destName = rawDestName ? formatGalleryAlbumTitle(rawDestName) : "album";
        showToast(
          `Moved ${formatMediaCount(selectedMediaIds.length, "item", "items")} to ${destName}`
        );
        setSelectedMediaIds([]);
        setBulkMoveTarget("");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to move items");
    } finally {
      setIsBulkWorking(false);
    }
  };

  const handleDeleteSingleMedia = async (mediaId: number) => {
    try {
      const res = await fetch(`/api/gallery-media?id=${mediaId}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        setMedia((prev) => prev.filter((m) => m.Media_ID !== mediaId));
        setSelectedMediaIds((prev) => prev.filter((id) => id !== mediaId));
        if (editingMedia?.Media_ID === mediaId) setEditingMedia(null);
        showToast("Media removed");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const openEditMedia = (item: any) => {
    setEditingMedia(item);
    setEditCaption(item.Caption || "");
    setEditFileName(item.File_Name || "");
    setEditAlbumId(item.Album_ID ? String(item.Album_ID) : "");
  };

  const handleSaveMediaEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMedia) return;
    setIsSavingMedia(true);
    try {
      const updates: any = {
        Media_ID: editingMedia.Media_ID,
        Caption: editCaption.trim() || null,
        File_Name: editFileName.trim() || editingMedia.File_Name,
        Album_ID: editAlbumId ? Number(editAlbumId) : null,
      };
      const res = await fetch("/api/gallery-media", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (data.success) {
        setMedia((prev) =>
          prev.map((m) => (m.Media_ID === editingMedia.Media_ID ? data.data : m))
        );
        setEditingMedia(null);
        showToast("Photo details saved");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to save photo details");
    } finally {
      setIsSavingMedia(false);
    }
  };

  const handleExportProofingCsv = () => {
    if (!selectedClientEmail || !proofingFavorites[selectedClientEmail]) return;
    const rows = [
      ["#", "Filename", "Type", "Media ID"],
      ...proofingFavorites[selectedClientEmail].map((f, idx) => [
        String(idx + 1),
        f.fileName || `media-${f.mediaId}`,
        f.mediaType || "photo",
        String(f.mediaId),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${gallery.Slug || "gallery"}-favorites-${selectedClientEmail}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentAlbumMedia = useMemo(() => {
    if (selectedAlbumId === "all") return media;
    return media.filter((m) => m.Album_ID === selectedAlbumId);
  }, [media, selectedAlbumId]);

  const { proofingByMediaId, totalProofingSelections, proofingClientCount } = useMemo(() => {
    const map = new Map<number, ProofingItemSummary>();
    let total = 0;
    const clients = Object.keys(proofingFavorites);
    clients.forEach((email) => {
      const list = proofingFavorites[email] || [];
      total += list.length;
      list.forEach((fav: any) => {
        const existing = map.get(fav.mediaId);
        if (existing) {
          existing.count += 1;
          if (!existing.clients.includes(email)) existing.clients.push(email);
        } else {
          map.set(fav.mediaId, { count: 1, clients: [email] });
        }
      });
    });
    return {
      proofingByMediaId: map,
      totalProofingSelections: total,
      proofingClientCount: clients.length,
    };
  }, [proofingFavorites]);

  const overallUploadProgress = useMemo(() => {
    if (uploadQueue.length === 0) return 0;
    const total = uploadQueue.reduce((acc, item) => acc + item.progress, 0);
    return Math.round(total / uploadQueue.length);
  }, [uploadQueue]);

  const getBaseUrl = () => {
    if (customDomain) {
      return customDomain.startsWith("http") ? customDomain : `https://${customDomain}`;
    }
    return typeof window !== "undefined" ? window.location.origin : "";
  };

  if (loading) {
    return (
      <div className="min-h-[60dvh] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-[3px] border-slate-200 border-t-teal-700 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading gallery workspace...</p>
        </div>
      </div>
    );
  }

  if (!gallery) {
    return (
      <div className="max-w-md mx-auto my-16 crm-card p-8 text-center">
        <h2 className="text-lg font-bold text-slate-900 mb-2">Gallery Not Found</h2>
        <p className="text-sm text-slate-500 mb-5">This gallery may have been deleted or moved.</p>
        <Link href="/dashboard/galleries" className="btn-outline px-4 py-2 text-sm inline-flex items-center gap-1.5">
          <ChevronLeft size={15} /> Back to Galleries
        </Link>
      </div>
    );
  }

  const supportsAllowDownload = Object.prototype.hasOwnProperty.call(gallery, "Allow_Download");
  const liveUrl = `${getBaseUrl()}/gallery/${gallery.Slug}`;

  return (
    <div className="min-h-[calc(100dvh-4rem)] flex flex-col bg-[#f8f9fb] overflow-x-clip">
      {/* Top Workspace Header */}
      <GalleryWorkspaceHeader
        gallery={gallery}
        mediaCount={media.length}
        albumCount={albums.length}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        totalProofingSelections={totalProofingSelections}
        proofingClientCount={proofingClientCount}
        liveUrl={liveUrl}
        onTogglePublish={() => handleUpdateGallery({ Is_Published: !gallery.Is_Published })}
        onCopyLink={() => {
          navigator.clipboard.writeText(liveUrl);
          showToast("Client gallery link copied");
        }}
      />

      {/* Main Content */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5">
        {activeTab === "media" && (
          <div className="flex flex-col lg:flex-row gap-5 items-start">
            <GalleryAlbumSidebar
              albums={albums}
              media={media}
              selectedAlbumId={selectedAlbumId}
              onSelectAlbum={(albumId) => {
                setSelectedAlbumId(albumId);
                setSelectedMediaIds([]);
              }}
              renamingAlbumId={renamingAlbumId}
              renameAlbumText={renameAlbumText}
              onStartRename={(album) => {
                setRenamingAlbumId(album.Album_ID);
                setRenameAlbumText(album.Name);
              }}
              onChangeRenameText={setRenameAlbumText}
              onCommitRename={handleRenameAlbum}
              onCancelRename={() => setRenamingAlbumId(null)}
              onMoveAlbum={moveAlbum}
              onReorderByDrop={handleReorderByDrop}
              onRequestDeleteAlbum={(album) => setConfirmDeleteAlbum(album)}
              onOpenAddAlbum={() => setIsAddAlbumOpen(true)}
              orderSavedPulse={orderSavedPulse}
            />

            <GalleryMediaGrid
              albums={albums}
              selectedAlbumId={selectedAlbumId}
              currentAlbumMedia={currentAlbumMedia}
              coverImage={gallery.Cover_Image}
              selectedMediaIds={selectedMediaIds}
              starredMediaIds={starredMediaIds}
              proofingByMediaId={proofingByMediaId}
              bulkMoveTarget={bulkMoveTarget}
              isBulkWorking={isBulkWorking}
              isDraggingFiles={isDraggingFiles}
              onDragFilesStateChange={setIsDraggingFiles}
              onDropFiles={handleUploadFiles}
              onToggleSelectMedia={toggleSelectMedia}
              onToggleSelectAllVisible={(visibleIds) => {
                const allSelected =
                  visibleIds.length > 0 &&
                  visibleIds.every((id) => selectedMediaIds.includes(id));
                if (allSelected) {
                  setSelectedMediaIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
                } else {
                  setSelectedMediaIds(Array.from(new Set([...selectedMediaIds, ...visibleIds])));
                }
              }}
              onClearSelection={() => setSelectedMediaIds([])}
              onBulkMove={(target) => {
                setBulkMoveTarget(target);
                handleBulkMove(target);
              }}
              onBulkDelete={handleBulkDelete}
              onMoveSingleMedia={handleMoveSingleMedia}
              onToggleStarMedia={handleToggleStarMedia}
              onSetCoverImage={(url) => handleUpdateGallery({ Cover_Image: url })}
              onDeleteSingleMedia={handleDeleteSingleMedia}
              onOpenEditMedia={openEditMedia}
              onOpenUploadModal={() => {
                setUploadTab("upload");
                setIsAddMediaOpen(true);
              }}
            />
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === "settings" && (
          <div className="max-w-[780px] mx-auto space-y-6">
            <div className="crm-card p-5 sm:p-8 space-y-6">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Gallery Settings</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure branding, access privacy, downloads, and client proofing.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Gallery Title
                  </label>
                  <input
                    type="text"
                    value={gallery.Title || ""}
                    onChange={(e) => setGallery({ ...gallery, Title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    URL Slug
                  </label>
                  <div className="flex items-stretch">
                    <span className="px-2.5 py-2.5 bg-slate-100 border border-slate-300 border-r-0 rounded-l-lg text-slate-500 text-xs font-medium flex items-center">
                      /gallery/
                    </span>
                    <input
                      type="text"
                      value={gallery.Slug || ""}
                      onChange={(e) => setGallery({ ...gallery, Slug: e.target.value })}
                      className="flex-1 min-w-0 px-3 py-2.5 rounded-r-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Gallery Type
                  </label>
                  <select
                    value={gallery.Gallery_Type || "photos"}
                    onChange={(e) => setGallery({ ...gallery, Gallery_Type: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white focus:border-teal-600 focus:outline-none text-sm"
                  >
                    <option value="photos">Photos Only</option>
                    <option value="videos">Films / Videos Only</option>
                    <option value="both">Photos &amp; Films</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Client Name
                  </label>
                  <input
                    type="text"
                    value={gallery.Client_Name || ""}
                    onChange={(e) => setGallery({ ...gallery, Client_Name: e.target.value })}
                    placeholder="e.g. Sarah & Mike"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Event Date
                  </label>
                  <input
                    type="date"
                    value={gallery.Event_Date ? String(gallery.Event_Date).split("T")[0] : ""}
                    onChange={(e) => setGallery({ ...gallery, Event_Date: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                  />
                </div>
              </div>

              {/* Cover Image Upload or URL */}
              <div className="pt-4 border-t border-slate-100">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Cover Image
                </label>
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <div className="w-full sm:w-44 aspect-[16/10] rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {gallery.Cover_Image ? (
                      <img
                        src={gallery.Cover_Image}
                        alt="Cover preview"
                        className="w-full h-full object-cover"
                        style={{
                          objectPosition: coverFocusToObjectPosition(gallery.coverFocus),
                        }}
                      />
                    ) : (
                      <ImageIcon size={28} className="text-slate-300" />
                    )}
                  </div>
                  <div className="flex-1 w-full space-y-2.5">
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadCoverToR2(file);
                        }}
                      />
                      <button
                        type="button"
                        disabled={isUploadingCover}
                        onClick={() => coverInputRef.current?.click()}
                        className="btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                      >
                        <UploadCloud size={14} />
                        {isUploadingCover ? "Uploading..." : "Upload Cover Photo"}
                      </button>
                      {gallery.Cover_Image && (
                        <button
                          type="button"
                          onClick={() => setGallery({ ...gallery, Cover_Image: "" })}
                          className="text-xs font-semibold text-red-600 hover:text-red-700 px-2 py-1.5 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Or paste cover image URL (Google Drive, Cloudinary, R2)..."
                      value={gallery.Cover_Image || ""}
                      onChange={(e) => setGallery({ ...gallery, Cover_Image: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-xs"
                    />
                    <p className="text-[11px] text-slate-400">
                      You can also hover any photo in the Media tab and click the star icon to set it as cover.
                    </p>
                  </div>
                </div>

                {gallery.Cover_Image && (
                  <CoverFocusPicker
                    imageUrl={gallery.Cover_Image}
                    title={gallery.Client_Name || gallery.Title}
                    focus={normalizeCoverFocus(gallery.coverFocus)}
                    onChange={(nextFocus) =>
                      setGallery((prev: any) => ({ ...prev, coverFocus: nextFocus }))
                    }
                    onQuickSave={(nextFocus) =>
                      handleUpdateGallery({ coverFocus: nextFocus })
                    }
                    isSaving={isSaving}
                  />
                )}
              </div>

              {/* Privacy & Downloads */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Gallery Password (Server-Verified)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Leave blank for public access"
                      value={gallery.Password || ""}
                      onChange={(e) => setGallery({ ...gallery, Password: e.target.value })}
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Photos and albums remain hidden on the server until the visitor enters the correct password.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    External High-Res Download URL (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="https://drive.google.com/drive/folders/..."
                    value={gallery.Download_Url || ""}
                    onChange={(e) => setGallery({ ...gallery, Download_Url: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Clients already get built-in ZIP downloads for all photos, albums, and favorites. Add a Google Drive or Dropbox link here as an optional full-resolution mirror.
                  </p>
                </div>

                <div className="space-y-2.5 pt-1">
                  <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(gallery.Enable_Proofing)}
                      onChange={(e) => setGallery({ ...gallery, Enable_Proofing: e.target.checked })}
                      className="mt-0.5 w-4 h-4 accent-teal-700 cursor-pointer"
                    />
                    <div>
                      <div className="text-sm font-bold text-slate-900">Enable Client Proofing (Favorites)</div>
                      <div className="text-xs text-slate-500">
                        Allow clients to heart their favorite images and sync selections back to your Proofing tab.
                      </div>
                    </div>
                  </label>

                  {supportsAllowDownload && (
                    <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={gallery.Allow_Download !== false}
                        onChange={(e) => setGallery({ ...gallery, Allow_Download: e.target.checked })}
                        className="mt-0.5 w-4 h-4 accent-teal-700 cursor-pointer"
                      />
                      <div>
                        <div className="text-sm font-bold text-slate-900">Allow Client Downloads</div>
                        <div className="text-xs text-slate-500">
                          Show single-photo downloads and built-in ZIP downloads in the client gallery.
                        </div>
                      </div>
                    </label>
                  )}

                  {/* Gallery Protection: Watermarking, Download PIN & Expiration */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-4">
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-teal-800">
                        Proofing Watermark, Download PIN &amp; Expiration
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 mb-0">
                        Protect unpurchased proofs, restrict downloads to clients with a PIN, and create print-order urgency with an expiration countdown.
                      </p>
                    </div>

                    <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(gallery.protection?.watermarkEnabled)}
                        onChange={(e) =>
                          setGallery({
                            ...gallery,
                            protection: {
                              ...(gallery.protection || {}),
                              watermarkEnabled: e.target.checked,
                            },
                          })
                        }
                        className="mt-0.5 w-4 h-4 accent-teal-700 cursor-pointer"
                      />
                      <div className="flex-1">
                        <div className="text-sm font-bold text-slate-900">Enable Proofing Watermark</div>
                        <div className="text-xs text-slate-500">
                          Overlay a subtle diagonal studio watermark on gallery previews and lightbox images.
                        </div>
                      </div>
                    </label>

                    {gallery.protection?.watermarkEnabled && (
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Watermark Text
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. PROOF — C.R MARX PHOTOGRAPHY"
                          value={gallery.protection?.watermarkText || ""}
                          onChange={(e) =>
                            setGallery({
                              ...gallery,
                              protection: {
                                ...(gallery.protection || {}),
                                watermarkText: e.target.value,
                              },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Download PIN (4–6 Digits, Optional)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="e.g. 2468 (blank = no PIN)"
                          value={gallery.protection?.downloadPin || ""}
                          onChange={(e) =>
                            setGallery({
                              ...gallery,
                              protection: {
                                ...(gallery.protection || {}),
                                downloadPin: e.target.value.replace(/\D/g, "").slice(0, 6),
                              },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm font-mono tracking-widest"
                        />
                        <p className="text-[11px] text-slate-400 mt-1 mb-0">
                          Guests can browse freely; only clients with this PIN can download files or ZIPs.
                        </p>
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Gallery Expiration Date (Optional)
                        </label>
                        <input
                          type="date"
                          value={gallery.protection?.expiresAt || ""}
                          onChange={(e) =>
                            setGallery({
                              ...gallery,
                              protection: {
                                ...(gallery.protection || {}),
                                expiresAt: e.target.value,
                              },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                        />
                        <p className="text-[11px] text-slate-400 mt-1 mb-0">
                          Displays an editorial countdown banner encouraging clients to order prints before archiving.
                        </p>
                      </div>
                    </div>

                    {/* Download Allowances & Digital Sales */}
                    <div className="pt-3 border-t border-slate-100 space-y-3">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                        Download Resolution, Limits &amp; Digital Sales
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={gallery.protection?.allowHighRes !== false}
                            onChange={(e) =>
                              setGallery({
                                ...gallery,
                                protection: { ...(gallery.protection || {}), allowHighRes: e.target.checked },
                              })
                            }
                            className="w-4 h-4 accent-teal-600"
                          />
                          Allow High-Res Original Downloads
                        </label>
                        <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={gallery.protection?.allowWebSize !== false}
                            onChange={(e) =>
                              setGallery({
                                ...gallery,
                                protection: { ...(gallery.protection || {}), allowWebSize: e.target.checked },
                              })
                            }
                            className="w-4 h-4 accent-teal-600"
                          />
                          Allow Web-Size (2048px) Downloads
                        </label>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Included Photo Limit (0 = unlimited)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={gallery.protection?.maxFreeDownloads ?? 0}
                            onChange={(e) =>
                              setGallery({
                                ...gallery,
                                protection: { ...(gallery.protection || {}), maxFreeDownloads: Math.max(0, Number(e.target.value) || 0) },
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Price Per Extra Photo ($)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={gallery.protection?.extraPhotoPrice ?? 15}
                            onChange={(e) =>
                              setGallery({
                                ...gallery,
                                protection: { ...(gallery.protection || {}), extraPhotoPrice: Math.max(1, Number(e.target.value) || 15) },
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Full Gallery Unlock ($)
                          </label>
                          <input
                            type="number"
                            min={5}
                            value={gallery.protection?.fullGalleryDigitalPrice ?? 149}
                            onChange={(e) =>
                              setGallery({
                                ...gallery,
                                protection: { ...(gallery.protection || {}), fullGalleryDigitalPrice: Math.max(5, Number(e.target.value) || 149) },
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 m-0">
                        Clients can re-download any photo they&apos;ve already downloaded for free. Selecting additional new photos beyond the limit automatically opens the Extra Photos payment modal at your per-photo price.
                      </p>
                    </div>

                    {/* Guest Email Capture Gate & Proofing Cap */}
                    <div className="pt-3 border-t border-slate-100 space-y-3">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                        Guest Email Gate &amp; Proofing Cap
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(gallery.protection?.requireGuestEmail)}
                            onChange={(e) =>
                              setGallery({
                                ...gallery,
                                protection: { ...(gallery.protection || {}), requireGuestEmail: e.target.checked },
                              })
                            }
                            className="mt-0.5 w-4 h-4 accent-teal-600"
                          />
                          <span className="text-xs text-slate-700">
                            <strong className="block">Require Guest Email Before Entering</strong>
                            Capture wedding/event guests into Analytics &amp; Newsletter.
                          </span>
                        </label>
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={gallery.protection?.autoAddGuestsToNewsletter !== false}
                            onChange={(e) =>
                              setGallery({
                                ...gallery,
                                protection: { ...(gallery.protection || {}), autoAddGuestsToNewsletter: e.target.checked },
                              })
                            }
                            className="mt-0.5 w-4 h-4 accent-teal-600"
                          />
                          <span className="text-xs text-slate-700">
                            <strong className="block">Sync Captured Guests to Newsletter</strong>
                            Automatically enroll captured guests as active subscribers.
                          </span>
                        </label>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Email Gate Headline (Optional)
                          </label>
                          <input
                            type="text"
                            placeholder="Welcome! Enter your email to view photos"
                            value={gallery.protection?.guestGateHeadline || ""}
                            onChange={(e) =>
                              setGallery({
                                ...gallery,
                                protection: { ...(gallery.protection || {}), guestGateHeadline: e.target.value },
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Max Proofing Selections (0 = unlimited)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={gallery.protection?.maxProofingSelections ?? 0}
                            onChange={(e) =>
                              setGallery({
                                ...gallery,
                                protection: { ...(gallery.protection || {}), maxProofingSelections: Math.max(0, Number(e.target.value) || 0) },
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                {saveSuccess && (
                  <span className="text-emerald-600 text-xs font-bold inline-flex items-center gap-1">
                    <Check size={15} /> Saved
                  </span>
                )}
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    const payload: any = {
                      Title: gallery.Title,
                      Slug: gallery.Slug,
                      Gallery_Type: gallery.Gallery_Type,
                      Cover_Image: gallery.Cover_Image,
                      coverFocus: normalizeCoverFocus(gallery.coverFocus),
                      Client_Name: gallery.Client_Name,
                      Event_Date: gallery.Event_Date || null,
                      Download_Url: gallery.Download_Url || null,
                      Password: gallery.Password || null,
                      Is_Published: gallery.Is_Published,
                      Enable_Proofing: Boolean(gallery.Enable_Proofing),
                      protection: {
                        watermarkEnabled: Boolean(gallery.protection?.watermarkEnabled),
                        watermarkText: gallery.protection?.watermarkText || "",
                        downloadPin: gallery.protection?.downloadPin || "",
                        expiresAt: gallery.protection?.expiresAt || "",
                        maxFreeDownloads: Math.max(0, Number(gallery.protection?.maxFreeDownloads) || 0),
                        allowWebSize: gallery.protection?.allowWebSize !== false,
                        allowHighRes: gallery.protection?.allowHighRes !== false,
                        extraPhotoPrice: Math.max(1, Number(gallery.protection?.extraPhotoPrice) || 15),
                        fullGalleryDigitalPrice: Math.max(5, Number(gallery.protection?.fullGalleryDigitalPrice) || 149),
                        requireGuestEmail: Boolean(gallery.protection?.requireGuestEmail),
                        guestGateHeadline: gallery.protection?.guestGateHeadline || "",
                        autoAddGuestsToNewsletter: gallery.protection?.autoAddGuestsToNewsletter !== false,
                        maxProofingSelections: Math.max(0, Number(gallery.protection?.maxProofingSelections) || 0),
                      },
                    };
                    if (supportsAllowDownload) {
                      payload.Allow_Download = gallery.Allow_Download !== false;
                    }
                    handleUpdateGallery(payload);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </div>

            {/* Danger Zone */}
            <div className="crm-card p-5 sm:p-6 border-red-200 bg-red-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-extrabold text-red-900">Delete Gallery</h3>
                <p className="text-xs text-red-700/80 mt-0.5">
                  Permanently remove this gallery, all albums, and media records.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteGallery(true)}
                className="px-4 py-2 rounded-lg bg-white border border-red-300 text-red-600 hover:bg-red-600 hover:text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        )}

        {/* CLIENT PROOFING TAB */}
        {activeTab === "proofing" && (
          <div className="max-w-[1100px] mx-auto">
            {!gallery.Enable_Proofing && (
              <div className="crm-card p-4 mb-5 bg-amber-50 border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-amber-900 font-medium">
                  Client proofing is currently turned off for this gallery. Turn it on so clients can favorite photos.
                </div>
                <button
                  type="button"
                  onClick={() => handleUpdateGallery({ Enable_Proofing: true })}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Enable Proofing
                </button>
              </div>
            )}

            {Object.keys(proofingFavorites).length === 0 ? (
              <div className="crm-card p-12 text-center border-dashed">
                <Heart size={40} className="mx-auto mb-3 text-slate-300" />
                <h3 className="text-base font-bold text-slate-900 mb-1">No client favorites yet</h3>
                <p className="text-sm text-slate-500 max-w-sm mx-auto">
                  When clients heart photos in the live gallery, their selections will appear here ready for Lightroom export.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-5 items-start">
                <div className="crm-card p-3 space-y-1">
                  <div className="px-2 py-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    Clients ({Object.keys(proofingFavorites).length})
                  </div>
                  {Object.keys(proofingFavorites).map((email) => (
                    <button
                      key={email}
                      type="button"
                      onClick={() => setSelectedClientEmail(email)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        selectedClientEmail === email
                          ? "bg-teal-50 text-teal-800 font-bold"
                          : "text-slate-600 hover:bg-slate-50 font-medium"
                      }`}
                    >
                      <span className="truncate">{email}</span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-bold tabular-nums shrink-0">
                        {proofingFavorites[email].length}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="crm-card p-5">
                  {selectedClientEmail && proofingFavorites[selectedClientEmail] ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-extrabold text-slate-900">
                              {selectedClientEmail}
                            </h3>
                            {proofingStatuses[selectedClientEmail]?.locked && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold uppercase">
                                Submitted &amp; Locked
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {formatMediaCount(
                              proofingFavorites[selectedClientEmail].length,
                              "selected item",
                              "selected items"
                            )}
                            {proofingStatuses[selectedClientEmail]?.submittedAt
                              ? ` • Submitted ${new Date(proofingStatuses[selectedClientEmail].submittedAt).toLocaleDateString()}`
                              : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {proofingStatuses[selectedClientEmail]?.locked && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch("/api/gallery-favorites/admin", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "unlock_selection",
                                    galleryId: gallery.Gallery_ID,
                                    clientEmail: selectedClientEmail,
                                  }),
                                });
                                const json = await res.json();
                                if (json.success) {
                                  setProofingStatuses((prev) => ({
                                    ...prev,
                                    [selectedClientEmail]: {
                                      ...(prev[selectedClientEmail] || {}),
                                      locked: false,
                                    },
                                  }));
                                  showToast("Proofing selection unlocked");
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold cursor-pointer"
                            >
                              Unlock Selection
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const names = proofingFavorites[selectedClientEmail]
                                .map((f) => f.fileName || `media-${f.mediaId}`)
                                .join(", ");
                              navigator.clipboard.writeText(names);
                              setCopiedNames(true);
                              setTimeout(() => setCopiedNames(false), 2000);
                            }}
                            className={`btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5 ${
                              copiedNames ? "border-emerald-500 text-emerald-700 bg-emerald-50" : ""
                            }`}
                          >
                            {copiedNames ? <Check size={14} /> : <Copy size={14} />}
                            {copiedNames ? "Copied for Lightroom!" : "Copy Filenames"}
                          </button>
                          <button
                            type="button"
                            onClick={handleExportProofingCsv}
                            className="btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                          >
                            <Download size={14} /> Export CSV
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                        {proofingFavorites[selectedClientEmail].map((fav, idx) => (
                          <div
                            key={fav.favoriteId}
                            className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50"
                          >
                            <div className="aspect-square bg-slate-200 relative">
                              <img
                                src={fav.thumbnailUrl}
                                alt={fav.fileName || ""}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold">
                                #{idx + 1}
                              </span>
                            </div>
                            <div className="px-2.5 py-2 space-y-1">
                              <div className="text-[11px] font-medium text-slate-700 truncate">
                                {fav.fileName || `media-${fav.mediaId}`}
                              </div>
                              {fav.note && (
                                <div className="text-[10px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-1 leading-snug">
                                  &ldquo;{fav.note}&rdquo;
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="py-16 text-center text-sm text-slate-500">
                      Select a client on the left to view their selections.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* VISITOR & DOWNLOAD ANALYTICS TAB */}
        {activeTab === "analytics" && (
          <div className="max-w-[1100px] mx-auto">
            <GalleryAnalyticsTab
              galleryId={gallery.Gallery_ID}
              galleryTitle={gallery.Title}
            />
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-full shadow-lg text-sm font-medium flex items-center gap-2">
          <Sparkles size={14} className="text-teal-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Add Album Modal */}
      {isAddAlbumOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setIsAddAlbumOpen(false)}
        >
          <form
            onSubmit={handleAddAlbum}
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[400px] w-full p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-extrabold text-slate-900">New Album</h2>
              <button
                type="button"
                onClick={() => setIsAddAlbumOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <input
              autoFocus
              required
              type="text"
              placeholder="e.g. Getting Ready, Ceremony, Portraits"
              value={newAlbumName}
              onChange={(e) => setNewAlbumName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm mb-5"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddAlbumOpen(false)}
                className="btn-outline px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
              >
                Create Album
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Upload Media Modal */}
      {isAddMediaOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => !isUploading && setIsAddMediaOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[540px] w-full p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Add Media</h2>
                <p className="text-xs text-slate-500">
                  Target album:{" "}
                  <strong className="text-slate-800">
                    {selectedAlbumId !== "all"
                      ? formatGalleryAlbumTitle(
                          albums.find((a) => a.Album_ID === selectedAlbumId)?.Name
                        )
                      : albums[0]?.Name
                        ? formatGalleryAlbumTitle(albums[0].Name)
                        : "Unassigned"}
                  </strong>
                </p>
              </div>
              {!isUploading && (
                <button
                  type="button"
                  onClick={() => setIsAddMediaOpen(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={18} />
                </button>
              )}
            </div>

            <div className="flex border-b border-slate-200 mb-5">
              <button
                type="button"
                onClick={() => setUploadTab("upload")}
                className={`flex-1 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  uploadTab === "upload"
                    ? "border-teal-700 text-teal-800"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Upload Files (Fast Parallel)
              </button>
              <button
                type="button"
                onClick={() => setUploadTab("url")}
                className={`flex-1 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  uploadTab === "url"
                    ? "border-teal-700 text-teal-800"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Add via URL
              </button>
            </div>

            {uploadTab === "upload" ? (
              <div>
                <div
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!isUploading && e.dataTransfer.files?.length > 0) {
                      handleUploadFiles(e.dataTransfer.files);
                    }
                  }}
                  className={`border-2 border-dashed border-slate-300 hover:border-teal-600 rounded-xl p-8 text-center bg-slate-50/70 transition-colors ${
                    isUploading ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    disabled={isUploading}
                    onChange={(e) => e.target.files && handleUploadFiles(e.target.files)}
                    className="hidden"
                  />
                  <UploadCloud size={32} className="mx-auto mb-2 text-teal-700 opacity-80" />
                  <p className="text-sm font-bold text-slate-800">
                    Click to choose files or drag &amp; drop
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Uploads 4 files simultaneously • JPEG, PNG, WEBP, MP4
                  </p>
                </div>

                {uploadQueue.length > 0 && (
                  <div className="mt-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>
                        Uploading {uploadQueue.filter((i) => i.status === "success").length} of{" "}
                        {uploadQueue.length}
                      </span>
                      <span className="tabular-nums">{overallUploadProgress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-teal-600 transition-all duration-200"
                        style={{ width: `${overallUploadProgress}%` }}
                      />
                    </div>
                    <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                      {uploadQueue.map((item) => (
                        <div key={item.id} className="px-3 py-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-medium text-slate-700">{item.name}</span>
                            <span
                              className={`font-bold shrink-0 ${
                                item.status === "success"
                                  ? "text-emerald-600"
                                  : item.status === "error"
                                  ? "text-red-600"
                                  : "text-teal-700"
                              }`}
                            >
                              {item.status === "uploading"
                                ? `${item.progress}%`
                                : item.status === "success"
                                ? "Done"
                                : item.status === "error"
                                ? "Failed"
                                : "Queued"}
                            </span>
                          </div>
                          {item.error && (
                            <p className="text-[11px] text-red-600 mt-0.5">{item.error}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end mt-5">
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => {
                      setIsAddMediaOpen(false);
                      setUploadQueue([]);
                    }}
                    className="btn-outline px-4 py-2 text-xs disabled:opacity-50"
                  >
                    {isUploading ? "Uploading..." : "Close"}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleAddMediaUrl} className="space-y-4">
                {gallery.Gallery_Type === "both" && (
                  <div className="grid grid-cols-2 gap-2">
                    {(["photo", "video"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setNewMediaType(t)}
                        className={`py-2 rounded-lg text-xs font-bold capitalize border-2 cursor-pointer ${
                          newMediaType === t
                            ? "border-teal-700 bg-teal-50 text-teal-800"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {newMediaType === "photo"
                      ? "Image URL (Google Drive, Cloudinary, R2)"
                      : "Video URL (YouTube or Vimeo)"}
                  </label>
                  <input
                    autoFocus
                    required
                    type="url"
                    placeholder="https://"
                    value={newMediaUrl}
                    onChange={(e) => setNewMediaUrl(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-sm"
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    {newMediaType === "photo"
                      ? "Google Drive share links are converted automatically."
                      : "YouTube and Vimeo thumbnails are fetched automatically."}
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddMediaOpen(false)}
                    className="btn-outline px-4 py-2 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                  >
                    Add Media
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Edit Media / Caption Modal */}
      {editingMedia && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingMedia(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[680px] w-full overflow-hidden p-0 flex flex-col sm:flex-row"
          >
            <div className="sm:w-1/2 bg-slate-950 flex items-center justify-center p-4 min-h-[220px]">
              <img
                src={editingMedia.Thumbnail_Url || editingMedia.Url}
                alt={editingMedia.File_Name || ""}
                className="max-h-[340px] max-w-full object-contain rounded"
              />
            </div>

            <form onSubmit={handleSaveMediaEdit} className="sm:w-1/2 p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">Media Details</h3>
                <button
                  type="button"
                  onClick={() => setEditingMedia(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Filename
                </label>
                <input
                  type="text"
                  value={editFileName}
                  onChange={(e) => setEditFileName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Caption (Shown in Lightbox)
                </label>
                <textarea
                  rows={3}
                  placeholder="Optional story or caption..."
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-teal-600 focus:outline-none text-xs resize-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Album
                </label>
                <select
                  value={editAlbumId}
                  onChange={(e) => setEditAlbumId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:border-teal-600 focus:outline-none text-xs"
                >
                  <option value="">Unassigned</option>
                  {albums.map((a) => (
                    <option key={a.Album_ID} value={a.Album_ID}>
                      {formatGalleryAlbumTitle(a.Name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 mt-auto">
                {editingMedia.Media_Type === "photo" && (
                  <button
                    type="button"
                    onClick={() => handleUpdateGallery({ Cover_Image: editingMedia.Url })}
                    className="btn-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                  >
                    <Star size={13} /> Set Cover
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteSingleMedia(editingMedia.Media_ID)}
                  className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 size={13} /> Delete
                </button>
                <button
                  type="submit"
                  disabled={isSavingMedia}
                  className="ml-auto px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {isSavingMedia ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Album Modal */}
      {confirmDeleteAlbum && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDeleteAlbum(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[400px] w-full p-6"
          >
            <h3 className="text-base font-extrabold text-slate-900 mb-2">Delete Album?</h3>
            <p className="text-sm text-slate-600 mb-5">
              Deleting <strong>{formatGalleryAlbumTitle(confirmDeleteAlbum.Name)}</strong> will remove the album and its media items.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteAlbum(null)}
                className="btn-outline px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAlbum}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                Delete Album
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Gallery Modal */}
      {confirmDeleteGallery && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDeleteGallery(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[420px] w-full p-6"
          >
            <h3 className="text-base font-extrabold text-slate-900 mb-2">Delete Gallery Permanently?</h3>
            <p className="text-sm text-slate-600 mb-5">
              This will permanently remove <strong>{gallery.Title}</strong> and all of its albums and photos. This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteGallery(false)}
                className="btn-outline px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteGallery}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                Delete Gallery
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
