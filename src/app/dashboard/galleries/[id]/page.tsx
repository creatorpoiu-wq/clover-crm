"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ChevronLeft,
  Plus,
  Image as ImageIcon,
  Video,
  Settings,
  ExternalLink,
  Trash2,
  GripVertical,
  Check,
  Eye,
  EyeOff,
  Heart,
  Copy,
  UploadCloud,
  Star,
  Pencil,
  CheckSquare,
  Square,
  FolderInput,
  X,
  Download,
  ArrowUp,
  ArrowDown,
  Lock,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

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
  const [activeTab, setActiveTab] = useState<"media" | "settings" | "proofing">("media");
  const [selectedAlbumId, setSelectedAlbumId] = useState<number | "all">("all");
  const [proofingFavorites, setProofingFavorites] = useState<Record<string, any[]>>({});
  const [selectedClientEmail, setSelectedClientEmail] = useState<string | null>(null);
  const [copiedNames, setCopiedNames] = useState(false);

  // Album rename & drag-reorder
  const [renamingAlbumId, setRenamingAlbumId] = useState<number | null>(null);
  const [renameAlbumText, setRenameAlbumText] = useState("");
  const [draggingAlbumId, setDraggingAlbumId] = useState<number | null>(null);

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
        setGallery(data.data);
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
      await fetch(`/api/gallery-albums`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          galleryId: gallery.Gallery_ID,
          orderedIds: nextAlbums.map((a) => a.Album_ID),
        }),
      });
    } catch (err) {
      console.error(err);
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

  const handleDropAlbum = (targetAlbumId: number) => {
    if (!draggingAlbumId || draggingAlbumId === targetAlbumId) return;
    const fromIdx = albums.findIndex((a) => a.Album_ID === draggingAlbumId);
    const toIdx = albums.findIndex((a) => a.Album_ID === targetAlbumId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...albums];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setDraggingAlbumId(null);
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
        const destName = albums.find((a) => a.Album_ID === targetAlbumId)?.Name || "album";
        showToast(`Moved ${selectedMediaIds.length} item${selectedMediaIds.length !== 1 ? "s" : ""} to ${destName}`);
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
  const allCurrentSelected =
    currentAlbumMedia.length > 0 &&
    currentAlbumMedia.every((m) => selectedMediaIds.includes(m.Media_ID));

  return (
    <div className="min-h-[calc(100dvh-4rem)] flex flex-col bg-[#f8f9fb]">
      {/* Top Workspace Header */}
      <div className="bg-white border-b border-slate-200/80 sticky top-0 z-20 px-4 sm:px-6 py-3">
        <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/dashboard/galleries"
              className="w-8 h-8 rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 shrink-0 transition-colors"
              title="Back to Galleries"
            >
              <ChevronLeft size={17} />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {gallery.Title}
                </h1>
                {gallery.Password && (
                  <span
                    title="Password protected"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold shrink-0"
                  >
                    <Lock size={11} /> Locked
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 truncate">
                {media.length} item{media.length !== 1 ? "s" : ""} across {albums.length} album
                {albums.length !== 1 ? "s" : ""}
                {gallery.Client_Name ? ` • ${gallery.Client_Name}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Primary Workspace Tabs */}
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveTab("media")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "media"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ImageIcon size={14} /> Media
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("settings")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "settings"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Settings size={14} /> Settings
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("proofing")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "proofing"
                    ? "bg-white text-rose-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Heart size={14} /> Proofing
              </button>
            </div>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            <button
              type="button"
              onClick={() => handleUpdateGallery({ Is_Published: !gallery.Is_Published })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                gallery.Is_Published
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {gallery.Is_Published ? (
                <>
                  <Check size={14} /> Published
                </>
              ) : (
                <>
                  <EyeOff size={14} /> Draft
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(`${getBaseUrl()}/gallery/${gallery.Slug}`);
                showToast("Client gallery link copied");
              }}
              className="btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              <Copy size={13} /> Copy Link
            </button>

            <Link
              href={`${getBaseUrl()}/gallery/${gallery.Slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
            >
              View Live <ExternalLink size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5">
        {activeTab === "media" && (
          <div className="flex flex-col lg:flex-row gap-5 items-start">
            {/* Mobile Horizontal Album Strip */}
            <div className="lg:hidden w-full flex items-center gap-2">
              <div className="tabs-scroll border-b-0 flex-1 gap-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAlbumId("all");
                    setSelectedMediaIds([]);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                    selectedAlbumId === "all"
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  All ({media.length})
                </button>
                {albums.map((album) => {
                  const count = media.filter((m) => m.Album_ID === album.Album_ID).length;
                  return (
                    <button
                      key={album.Album_ID}
                      type="button"
                      onClick={() => {
                        setSelectedAlbumId(album.Album_ID);
                        setSelectedMediaIds([]);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                        selectedAlbumId === album.Album_ID
                          ? "bg-teal-700 text-white border-teal-700"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {album.Name} ({count})
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setIsAddAlbumOpen(true)}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 inline-flex items-center justify-center text-teal-700 shrink-0 cursor-pointer"
                title="Add Album"
              >
                <Plus size={15} />
              </button>
            </div>

            {/* Desktop Left Albums Panel */}
            <aside className="hidden lg:block w-64 shrink-0 crm-card p-3 sticky top-20">
              <div className="flex items-center justify-between px-2 py-1.5 mb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Albums
                </span>
                <button
                  type="button"
                  onClick={() => setIsAddAlbumOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-800 cursor-pointer"
                >
                  <Plus size={14} /> Add
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedAlbumId("all");
                  setSelectedMediaIds([]);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm mb-1 transition-colors cursor-pointer ${
                  selectedAlbumId === "all"
                    ? "bg-teal-50 text-teal-800 font-bold"
                    : "text-slate-600 hover:bg-slate-50 font-medium"
                }`}
              >
                <span className="truncate">All Media</span>
                <span className="text-xs opacity-70 tabular-nums">{media.length}</span>
              </button>

              <div className="space-y-1 mt-1">
                {albums.map((album, idx) => {
                  const count = media.filter((m) => m.Album_ID === album.Album_ID).length;
                  const isActive = selectedAlbumId === album.Album_ID;
                  const isRenaming = renamingAlbumId === album.Album_ID;

                  return (
                    <div
                      key={album.Album_ID}
                      draggable={!isRenaming}
                      onDragStart={() => setDraggingAlbumId(album.Album_ID)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropAlbum(album.Album_ID)}
                      onClick={() => {
                        if (!isRenaming) {
                          setSelectedAlbumId(album.Album_ID);
                          setSelectedMediaIds([]);
                        }
                      }}
                      className={`group flex items-center justify-between gap-1.5 px-2 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                        isActive
                          ? "bg-teal-50 text-teal-800 font-bold"
                          : "text-slate-600 hover:bg-slate-50 font-medium"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <GripVertical
                          size={14}
                          className="text-slate-300 group-hover:text-slate-400 shrink-0 cursor-grab"
                        />
                        {isRenaming ? (
                          <input
                            autoFocus
                            value={renameAlbumText}
                            onChange={(e) => setRenameAlbumText(e.target.value)}
                            onBlur={() => handleRenameAlbum(album.Album_ID)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleRenameAlbum(album.Album_ID);
                              if (e.key === "Escape") setRenamingAlbumId(null);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="w-full px-1.5 py-0.5 text-xs bg-white border border-teal-500 rounded outline-none text-slate-900"
                          />
                        ) : (
                          <span className="truncate">{album.Name}</span>
                        )}
                      </div>

                      {!isRenaming && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <span className="text-xs opacity-60 tabular-nums mr-1">{count}</span>
                          <button
                            type="button"
                            title="Move up"
                            disabled={idx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveAlbum(idx, -1);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-white/80 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            title="Move down"
                            disabled={idx === albums.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              moveAlbum(idx, 1);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-white/80 text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            title="Rename album"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRenamingAlbumId(album.Album_ID);
                              setRenameAlbumText(album.Name);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-white/80 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            title="Delete album"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteAlbum(album);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {albums.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-4">No albums yet.</p>
              )}
              <p className="text-[11px] text-slate-400 px-2 pt-3 mt-3 border-t border-slate-100">
                Tip: Drag albums to reorder how they appear in the client gallery.
              </p>
            </aside>

            {/* Right Media Grid Canvas */}
            <div
              className={`flex-1 min-w-0 w-full transition-all rounded-2xl ${
                isDraggingFiles ? "ring-2 ring-teal-600 ring-offset-2 bg-teal-50/40" : ""
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFiles(true);
              }}
              onDragLeave={() => setIsDraggingFiles(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingFiles(false);
                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                  handleUploadFiles(e.dataTransfer.files);
                }
              }}
            >
              {/* Album Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                    {selectedAlbumId === "all"
                      ? "All Media"
                      : albums.find((a) => a.Album_ID === selectedAlbumId)?.Name || "Album"}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-600 text-xs font-bold tabular-nums">
                    {currentAlbumMedia.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {currentAlbumMedia.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (allCurrentSelected) setSelectedMediaIds([]);
                        else setSelectedMediaIds(currentAlbumMedia.map((m) => m.Media_ID));
                      }}
                      className="btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                    >
                      {allCurrentSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                      {allCurrentSelected ? "Deselect All" : "Select All"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setUploadTab("upload");
                      setIsAddMediaOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 bg-teal-700 hover:bg-teal-800 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <UploadCloud size={15} /> Upload / Add Media
                  </button>
                </div>
              </div>

              {/* Bulk Selection Bar */}
              {selectedMediaIds.length > 0 && (
                <div className="crm-card p-3 mb-4 bg-slate-900 text-white border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs font-bold">
                    <span className="px-2.5 py-1 rounded-full bg-teal-600 text-white tabular-nums">
                      {selectedMediaIds.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedMediaIds([])}
                      className="text-slate-300 hover:text-white underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {albums.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <FolderInput size={14} className="text-slate-400" />
                        <select
                          value={bulkMoveTarget}
                          disabled={isBulkWorking}
                          onChange={(e) => {
                            setBulkMoveTarget(e.target.value);
                            handleBulkMove(e.target.value);
                          }}
                          className="bg-slate-800 border border-slate-700 text-white text-xs rounded-lg px-2.5 py-1.5 outline-none"
                        >
                          <option value="">Move to album...</option>
                          {albums.map((a) => (
                            <option key={a.Album_ID} value={a.Album_ID}>
                              {a.Name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isBulkWorking}
                      onClick={handleBulkDelete}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={13} /> Delete ({selectedMediaIds.length})
                    </button>
                  </div>
                </div>
              )}

              {/* Empty State / Dropzone */}
              {currentAlbumMedia.length === 0 ? (
                <div
                  onClick={() => {
                    setUploadTab("upload");
                    setIsAddMediaOpen(true);
                  }}
                  className="crm-card border-2 border-dashed border-slate-300 hover:border-teal-600 p-10 sm:p-16 text-center cursor-pointer transition-colors"
                >
                  <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-4">
                    <UploadCloud size={28} />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1">
                    Drop photos or videos here to upload
                  </h3>
                  <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
                    Upload multiple files in parallel directly to R2, or add external links from Google Drive, YouTube, or Vimeo.
                  </p>
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold">
                    <Plus size={14} /> Select Files or Paste URL
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                  {currentAlbumMedia.map((item) => {
                    const isSelected = selectedMediaIds.includes(item.Media_ID);
                    const isCover = gallery.Cover_Image && gallery.Cover_Image === item.Url;

                    return (
                      <div
                        key={item.Media_ID}
                        onClick={() => openEditMedia(item)}
                        className={`group relative rounded-xl overflow-hidden bg-slate-200 cursor-pointer border-2 transition-all ${
                          item.Media_Type === "video" ? "aspect-video" : "aspect-square"
                        } ${
                          isSelected
                            ? "border-teal-600 ring-2 ring-teal-500/30"
                            : "border-transparent hover:border-slate-300"
                        }`}
                      >
                        <img
                          src={item.Thumbnail_Url || item.Url}
                          alt={item.File_Name || ""}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />

                        {item.Media_Type === "video" && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20 pointer-events-none">
                            <div className="w-10 h-10 rounded-full bg-black/65 text-white flex items-center justify-center">
                              <Video size={18} />
                            </div>
                          </div>
                        )}

                        {/* Select Checkbox */}
                        <button
                          type="button"
                          aria-label={isSelected ? "Deselect item" : "Select item"}
                          onClick={(e) => toggleSelectMedia(item.Media_ID, e)}
                          className={`absolute top-2 left-2 w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                            isSelected
                              ? "bg-teal-600 text-white opacity-100"
                              : "bg-black/45 text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100 hover:bg-black/70"
                          }`}
                        >
                          {isSelected ? <Check size={14} /> : <Square size={14} />}
                        </button>

                        {/* Cover Badge */}
                        {isCover && (
                          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider shadow-xs">
                            Cover
                          </span>
                        )}

                        {/* Quick Hover Actions */}
                        <div className="absolute top-2 right-2 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                          {item.Media_Type === "photo" && !isCover && (
                            <button
                              type="button"
                              title="Set as gallery cover"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUpdateGallery({ Cover_Image: item.Url });
                              }}
                              className="w-7 h-7 rounded-lg bg-black/55 hover:bg-amber-400 hover:text-slate-950 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Star size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Delete media"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSingleMedia(item.Media_ID);
                            }}
                            className="w-7 h-7 rounded-lg bg-black/55 hover:bg-red-600 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>

                        {/* Filename / Caption Footer */}
                        {(item.Caption || item.File_Name) && (
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-2.5 pt-6 pb-1.5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                            <p className="text-[11px] font-medium text-white truncate">
                              {item.Caption || item.File_Name}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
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
                      Client_Name: gallery.Client_Name,
                      Event_Date: gallery.Event_Date || null,
                      Download_Url: gallery.Download_Url || null,
                      Password: gallery.Password || null,
                      Is_Published: gallery.Is_Published,
                      Enable_Proofing: Boolean(gallery.Enable_Proofing),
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
                          <h3 className="text-base font-extrabold text-slate-900">
                            {selectedClientEmail}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {proofingFavorites[selectedClientEmail].length} selected item
                            {proofingFavorites[selectedClientEmail].length !== 1 ? "s" : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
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
                            <div className="px-2.5 py-2 text-[11px] font-medium text-slate-700 truncate">
                              {fav.fileName || `media-${fav.mediaId}`}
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
                      ? albums.find((a) => a.Album_ID === selectedAlbumId)?.Name
                      : albums[0]?.Name || "Unassigned"}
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
                      {a.Name}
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
              Deleting <strong>{confirmDeleteAlbum.Name}</strong> will remove the album and its media items.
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
