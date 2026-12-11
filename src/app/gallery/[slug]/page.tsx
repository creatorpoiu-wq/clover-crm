"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useParams } from "next/navigation";
import { Download, Play, X, Lock, MonitorPlay, CloudDownload, Share2, ArrowLeft, ChevronRight, ChevronLeft, Heart, ShoppingCart, MessageCircle, Mail, Film, Image as ImageIcon } from "lucide-react";
import dynamic from "next/dynamic";
const ReactPlayer = dynamic(() => import("react-player"), { ssr: false });

export default function PublicGallery() {
  const params = useParams();
  const slug = params.slug as string;

  const [gallery, setGallery] = useState<any>(null);
  const [albums, setAlbums] = useState<any[]>([]);
  const [media, setMedia] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [companyName, setCompanyName] = useState("");

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [activeAlbumId, setActiveAlbumId] = useState<number | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [playingVideoUrl, setPlayingVideoUrl] = useState<string | null>(null);
  const [isSlideshowPlaying, setIsSlideshowPlaying] = useState(false);

  const [viewMode, setViewMode] = useState<'photos' | 'films'>('photos');
  const [clientEmail, setClientEmail] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [tempEmail, setTempEmail] = useState("");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [favoriteActionMediaId, setFavoriteActionMediaId] = useState<number | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    setShareUrl(window.location.href);
  }, []);

  const photos = media.filter(m => {
    const matchesAlbum = activeAlbumId ? m.Album_ID === activeAlbumId : true;
    const matchesFavorites = showFavoritesOnly ? favorites.includes(m.Media_ID) : true;
    return m.Media_Type === 'photo' && matchesAlbum && matchesFavorites;
  });
  const videos = media.filter(m => {
    const matchesAlbum = activeAlbumId ? m.Album_ID === activeAlbumId : true;
    const matchesFavorites = showFavoritesOnly ? favorites.includes(m.Media_ID) : true;
    return m.Media_Type === 'video' && matchesAlbum && matchesFavorites;
  });
  const hasVideos = media.some(m => m.Media_Type === 'video'); // compute on all media
  const hasPhotos = media.some(m => m.Media_Type === 'photo');

  useEffect(() => {
    if (lightboxIndex === null && !playingVideoUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
        setIsSlideshowPlaying(false);
        setPlayingVideoUrl(null);
      } else if (lightboxIndex !== null && photos.length > 0) {
        if (e.key === "ArrowLeft") {
          setLightboxIndex((prev) =>
            prev === null ? 0 : prev > 0 ? prev - 1 : photos.length - 1
          );
          setIsSlideshowPlaying(false);
        } else if (e.key === "ArrowRight") {
          setLightboxIndex((prev) =>
            prev === null ? 0 : prev < photos.length - 1 ? prev + 1 : 0
          );
          setIsSlideshowPlaying(false);
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, playingVideoUrl, photos.length]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isSlideshowPlaying && lightboxIndex !== null && photos.length > 0) {
      interval = setInterval(() => {
        setLightboxIndex(prev => {
          if (prev === null) return 0;
          return prev < photos.length - 1 ? prev + 1 : 0;
        });
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [isSlideshowPlaying, lightboxIndex, photos.length]);

  useEffect(() => {
    const fetchGallery = async () => {
      try {
        const res = await fetch(`/api/galleries/${slug}?public=true`);
        const data = await res.json();
        if (data.success && data.data.Is_Published) {
          setGallery(data.data);
          setAlbums(data.data.albums);
          setMedia(data.data.media);
          setCompanyName(data.companyName || "");
          if (data.data.albums.length > 0) {
            setActiveAlbumId(data.data.albums[0].Album_ID);
          }
          if (!data.data.Password) {
            setIsAuthenticated(true);
          }
          
          // Default viewmode if gallery is strictly films
          if (data.data.Gallery_Type === 'videos') {
            setViewMode('films');
          }
        } else {
          setError("Gallery not found or is not published yet.");
        }
      } catch (err) {
        setError("Error loading gallery");
      } finally {
        setLoading(false);
      }
    };
    fetchGallery();
  }, [slug]);

  useEffect(() => {
    if (gallery) {
      document.title = `${gallery.Client_Name || gallery.Title} | ${companyName || 'Gallery'}`;
    }
  }, [gallery, companyName]);

  // Load email from local storage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedEmail = localStorage.getItem(`gallery_email_${slug}`);
      if (savedEmail) {
        setClientEmail(savedEmail);
      }
    }
  }, [slug]);

  // Fetch favorites when email or gallery changes
  useEffect(() => {
    if (clientEmail && gallery?.Gallery_ID) {
      fetchFavorites();
    }
  }, [clientEmail, gallery]);

  const fetchFavorites = async () => {
    try {
      const res = await fetch(`/api/gallery-favorites?galleryId=${gallery.Gallery_ID}&email=${encodeURIComponent(clientEmail || '')}`);
      const data = await res.json();
      if (data.success) {
        setFavorites(data.data);
      }
    } catch (err) {
      console.error("Error loading favorites:", err);
    }
  };

  const handleToggleFavorite = async (mediaId: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    
    if (!clientEmail) {
      setFavoriteActionMediaId(mediaId);
      setIsEmailModalOpen(true);
      return;
    }

    try {
      const isFav = favorites.includes(mediaId);
      setFavorites(prev => isFav ? prev.filter(id => id !== mediaId) : [...prev, mediaId]);

      const res = await fetch('/api/gallery-favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          galleryId: gallery.Gallery_ID,
          mediaId,
          email: clientEmail
        })
      });
      const data = await res.json();
      if (!data.success) {
        setFavorites(prev => isFav ? [...prev, mediaId] : prev.filter(id => id !== mediaId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleFavoriteDirect = async (mediaId: number, email: string) => {
    try {
      const isFav = favorites.includes(mediaId);
      setFavorites(prev => isFav ? prev.filter(id => id !== mediaId) : [...prev, mediaId]);

      const res = await fetch('/api/gallery-favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          galleryId: gallery.Gallery_ID,
          mediaId,
          email
        })
      });
      const data = await res.json();
      if (!data.success) {
        setFavorites(prev => isFav ? [...prev, mediaId] : prev.filter(id => id !== mediaId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempEmail || !tempEmail.includes('@')) return;
    
    const email = tempEmail.toLowerCase().trim();
    localStorage.setItem(`gallery_email_${slug}`, email);
    setClientEmail(email);
    setIsEmailModalOpen(false);
    
    if (favoriteActionMediaId !== null) {
      const mediaId = favoriteActionMediaId;
      setFavoriteActionMediaId(null);
      setTimeout(() => {
        handleToggleFavoriteDirect(mediaId, email);
      }, 100);
    }
  };

  // We use direct <a> tags for social sharing now to prevent popup blockers,
  // but we keep handleShare for 'More' to use the native Web Share API
  const handleShareMore = () => {
    if (navigator.share) {
      navigator.share({
        title: 'Gallery',
        text: 'Check out this gallery!',
        url: shareUrl
      }).catch(console.error);
    } else {
      alert('Native sharing is not supported on this device.');
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === gallery.Password) {
      setIsAuthenticated(true);
      setPasswordError("");
    } else {
      setPasswordError("Incorrect password");
    }
  };

  const handleAlbumChange = (albumId: number) => {
    if (activeAlbumId === albumId) return;
    
    // Synchronously lock height in DOM bypassing React render cycle
    const contentEl = contentRef.current;
    if (contentEl) {
      contentEl.style.minHeight = `${contentEl.offsetHeight}px`;
    }

    setIsTransitioning(true);
    
    setTimeout(() => {
      setActiveAlbumId(albumId);
      
      // If user scrolled down far, snap scroll back to album nav seamlessly while opacity is 0
      const albumNav = document.getElementById('gallery-album-nav');
      if (albumNav) {
        const rect = albumNav.getBoundingClientRect();
        if (rect.top < 80) {
           window.scrollTo({ top: window.scrollY + rect.top - 80, behavior: 'instant' });
        }
      }

      setTimeout(() => {
        setIsTransitioning(false);
        // Release the height lock after new images have established their heights
        setTimeout(() => {
          if (contentEl) contentEl.style.minHeight = '100vh';
        }, 800);
      }, 50);
    }, 200);
  };

  const handleDownloadSingle = (url: string, e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(`/api/gallery-download?url=${encodeURIComponent(url)}`, '_blank');
  };

  const visibleAlbums = useMemo(() => {
    return albums.filter(album => {
      return media.some(m => m.Album_ID === album.Album_ID);
    });
  }, [albums, media]);

  useEffect(() => {
    if (visibleAlbums.length > 0 && !visibleAlbums.some(a => a.Album_ID === activeAlbumId)) {
      setActiveAlbumId(visibleAlbums[0].Album_ID);
    } else if (visibleAlbums.length === 0 && activeAlbumId !== null) {
      setActiveAlbumId(null);
    }
  }, [visibleAlbums, activeAlbumId]);

  // Auto-switch viewMode if the active album strictly contains only one media type
  useEffect(() => {
    if (activeAlbumId) {
      const albumMedia = media.filter(m => m.Album_ID === activeAlbumId);
      const hasPhotos = albumMedia.some(m => m.Media_Type === 'photo');
      const hasVideos = albumMedia.some(m => m.Media_Type === 'video');
      
      if (hasVideos && !hasPhotos && viewMode !== 'films') {
        setViewMode('films');
      } else if (hasPhotos && !hasVideos && viewMode !== 'photos') {
        setViewMode('photos');
      }
    }
  }, [activeAlbumId, media, viewMode]);

  const handleDownloadAll = () => {
    if (gallery.Download_Url) {
      window.open(gallery.Download_Url, '_blank');
    } else {
      alert("The photographer has not provided a download link for this entire gallery.");
    }
  };

  if (loading) return <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#fafafa", color: "#64748b" }}>Loading collection...</div>;
  if (error || !gallery) return <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#fafafa", color: "#64748b" }}>{error}</div>;

  if (!isAuthenticated) {
    return (
      <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#fafafa" }}>
        <div style={{ backgroundColor: "white", padding: "3rem", borderRadius: "1rem", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.1)", textAlign: "center", maxWidth: "400px", width: "100%" }}>
          <Lock size={32} style={{ margin: "0 auto 1rem auto", color: "#0f172a" }} />
          <h1 style={{ fontSize: "1.5rem", fontWeight: "bold", margin: "0 0 0.5rem 0", color: "#0f172a" }}>Protected Gallery</h1>
          <p style={{ color: "#64748b", margin: "0 0 2rem 0" }}>Please enter the password to view {gallery.Client_Name ? `${gallery.Client_Name}'s` : 'this'} collection.</p>
          <form onSubmit={handlePasswordSubmit}>
            <input 
              type="password" 
              value={passwordInput}
              onChange={e => setPasswordInput(e.target.value)}
              placeholder="Enter password"
              style={{ width: "100%", padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #cbd5e1", marginBottom: "1rem", textAlign: "center", letterSpacing: "0.1em" }}
            />
            {passwordError && <p style={{ color: "#ef4444", fontSize: "0.875rem", margin: "0 0 1rem 0" }}>{passwordError}</p>}
            <button type="submit" style={{ width: "100%", padding: "0.75rem", borderRadius: "0.5rem", border: "none", backgroundColor: "#0f172a", color: "white", fontWeight: 600, cursor: "pointer" }}>
              Enter
            </button>
          </form>
        </div>
      </div>
    );
  }







 
  const scrollToContent = () => {
    document.getElementById('gallery-content')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div style={{ backgroundColor: "#fafafa", minHeight: "100vh", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      
      {/* Hero Section */}
      <div style={{ position: "relative", height: "100vh", width: "100%", backgroundColor: "black", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {gallery.Cover_Image && (
          <img src={gallery.Cover_Image} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.85 }} alt="Cover" />
        )}
        
        {/* Subtle gradient overlay at bottom for text readability */}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "40%", background: "linear-gradient(to top, rgba(0,0,0,0.6), transparent)", zIndex: 5 }}></div>

        {/* Title in Center */}
        <div style={{ position: "relative", zIndex: 10, textAlign: "center", color: "white", padding: "0 1rem", width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
           <h1 style={{ fontSize: "clamp(3rem, 10vw, 6rem)", fontFamily: "system-ui, -apple-system, sans-serif", fontWeight: 700, letterSpacing: "0.15em", textTransform: "uppercase", margin: "0 0 1.5rem 0", textShadow: "0 4px 20px rgba(0,0,0,0.3)" }}>
             {gallery.Client_Name || gallery.Title}
           </h1>
           
           <button 
             onClick={scrollToContent}
             style={{ 
               background: "transparent", 
               border: "1px solid rgba(255,255,255,0.7)", 
               color: "white", 
               padding: "0.75rem 2.5rem", 
               fontSize: "0.75rem", 
               fontWeight: 500,
               letterSpacing: "0.2em", 
               textTransform: "uppercase", 
               cursor: "pointer",
               transition: "background-color 0.3s, color 0.3s",
               backdropFilter: "blur(4px)"
             }}
             onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "white"; e.currentTarget.style.color = "black"; }}
             onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "transparent"; e.currentTarget.style.color = "white"; }}
           >
             View Gallery
           </button>
        </div>

        <div style={{ position: "absolute", bottom: "2rem", left: 0, right: 0, textAlign: "center", zIndex: 10 }}>
          {companyName && (
            <p style={{ color: "white", fontSize: "0.7rem", letterSpacing: "0.3em", textTransform: "uppercase", margin: 0, opacity: 0.9 }}>
              {companyName}
            </p>
          )}
        </div>
      </div>

      {/* Main Navigation Bar */}
      <header
        id="gallery-content"
        className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap justify-between items-center gap-3"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
      >
        {/* Left: Branding */}
        <div className="flex flex-col min-w-0">
          <span className="font-bold text-sm sm:text-base tracking-wide text-slate-900 uppercase truncate">
            {gallery.Client_Name || gallery.Title}
          </span>
          {companyName && (
            <span className="text-[10px] tracking-[0.2em] text-slate-400 uppercase mt-0.5 truncate">
              {companyName}
            </span>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <button
            type="button"
            onClick={() => (window.location.href = `/gallery/${slug}/store`)}
            className="hidden sm:inline-flex text-xs font-semibold tracking-wider uppercase text-slate-500 hover:text-slate-900 bg-transparent border-0 cursor-pointer transition-colors"
          >
            Print Store
          </button>

          <div className="flex items-center gap-1 sm:gap-2 text-slate-500">
            <button
              type="button"
              onClick={() => (window.location.href = `/gallery/${slug}/store`)}
              aria-label="Open print store"
              title="Print Store"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-100 hover:text-slate-900 bg-transparent border-0 cursor-pointer transition-colors"
            >
              <ShoppingCart size={18} />
            </button>
            {gallery.Enable_Proofing && (
              <button
                type="button"
                onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                aria-label="Filter favorites"
                title="Favorites"
                className={`inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-100 bg-transparent border-0 cursor-pointer transition-colors ${showFavoritesOnly ? "text-red-500 bg-red-50" : "hover:text-slate-900"}`}
              >
                <Heart size={18} fill={showFavoritesOnly ? "#ef4444" : "none"} />
              </button>
            )}
            {gallery.Allow_Download !== false && (
              <button
                type="button"
                onClick={handleDownloadAll}
                aria-label="Download gallery"
                title="Download Gallery"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-100 hover:text-slate-900 bg-transparent border-0 cursor-pointer transition-colors"
              >
                <Download size={18} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              aria-label="Share gallery"
              title="Share"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-100 hover:text-slate-900 bg-transparent border-0 cursor-pointer transition-colors"
            >
              <Share2 size={18} />
            </button>
            {photos.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setLightboxIndex(0);
                  setIsSlideshowPlaying(true);
                }}
                aria-label="Play slideshow"
                title="Slideshow"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-100 hover:text-slate-900 bg-transparent border-0 cursor-pointer transition-colors"
              >
                <MonitorPlay size={18} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Album Navigation (Secondary) */}
      {visibleAlbums.length > 1 && (
        <div id="gallery-album-nav" className="bg-slate-50/80 border-b border-slate-200 px-4 sm:px-6">
          <div className="tabs-scroll border-b-0 justify-start sm:justify-center gap-6 py-3">
            {visibleAlbums.map(album => (
              <button
                key={album.Album_ID}
                type="button"
                onClick={() => handleAlbumChange(album.Album_ID)}
                className={`bg-transparent border-0 text-xs uppercase tracking-widest cursor-pointer whitespace-nowrap transition-colors ${activeAlbumId === album.Album_ID ? "font-semibold text-slate-900" : "font-normal text-slate-500 hover:text-slate-900"}`}
              >
                {album.Name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Content Area */}
      <div ref={contentRef} className="p-2 sm:p-4 max-w-[2200px] mx-auto min-h-[100dvh] transition-opacity duration-200" style={{ opacity: isTransitioning ? 0 : 1 }}>
        
        {viewMode === 'photos' ? (
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-2 sm:gap-3">
            {photos.map((photo, index) => (
              <div 
                key={photo.Media_ID} 
                className="group mb-2 sm:mb-3 relative break-inside-avoid cursor-pointer overflow-hidden rounded-sm bg-slate-100"
                onClick={() => setLightboxIndex(index)}
              >
                <img src={photo.Url} alt="" loading="lazy" className="w-full block bg-slate-100" />
                {gallery.Enable_Proofing && (
                  <button
                    type="button"
                    aria-label={favorites.includes(photo.Media_ID) ? "Remove favorite" : "Add favorite"}
                    onClick={(e) => handleToggleFavorite(photo.Media_ID, e)}
                    className="absolute top-3 left-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white border-0 flex items-center justify-center cursor-pointer shadow-sm z-10 transition-transform hover:scale-105"
                  >
                    <Heart size={16} fill={favorites.includes(photo.Media_ID) ? "#ef4444" : "none"} color={favorites.includes(photo.Media_ID) ? "#ef4444" : "#475569"} />
                  </button>
                )}
                {gallery.Allow_Download !== false && (
                  <button 
                    type="button"
                    aria-label="Download photo"
                    onClick={(e) => handleDownloadSingle(photo.Url, e)}
                    className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity absolute bottom-3 right-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white border-0 flex items-center justify-center cursor-pointer shadow-sm"
                  >
                    <Download size={16} color="#0f172a" />
                  </button>
                )}
              </div>
            ))}
            {photos.length === 0 && (
              <div className="text-center py-16 text-slate-400 text-sm col-span-full">No photos available.</div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-2 sm:p-4">
            {videos.map(video => (
              <div 
                key={video.Media_ID} 
                className="group cursor-pointer relative overflow-hidden aspect-video rounded-lg bg-slate-900"
                onClick={() => setPlayingVideoUrl(video.Url)}
              >
                <img src={video.Thumbnail_Url} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-black/25 group-hover:bg-black/15 flex items-center justify-center transition-colors">
                  <div className="w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-lg">
                    <Play size={22} fill="black" className="ml-0.5" />
                  </div>
                </div>
              </div>
            ))}
            {videos.length === 0 && (
              <div className="text-center py-16 text-slate-400 text-sm col-span-full">No films available.</div>
            )}
          </div>
        )}
      </div>

      {/* Photo Lightbox */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo lightbox"
          className="fixed inset-0 bg-black/95 z-[100] flex flex-col overflow-hidden"
        >
          {/* Responsive Top Bar */}
          <div
            className="flex items-center justify-between gap-2 px-4 py-3 text-white shrink-0"
            style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
          >
            <span className="text-xs font-medium text-white/70 tabular-nums">
              {lightboxIndex + 1} / {photos.length}
            </span>
            <div className="flex items-center gap-2">
              {gallery.Enable_Proofing && (
                <button
                  type="button"
                  onClick={(e) => handleToggleFavorite(photos[lightboxIndex].Media_ID, e)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/30 bg-transparent text-white text-xs font-medium cursor-pointer hover:bg-white/10"
                >
                  <Heart size={14} fill={favorites.includes(photos[lightboxIndex].Media_ID) ? "#ef4444" : "none"} color={favorites.includes(photos[lightboxIndex].Media_ID) ? "#ef4444" : "white"} />
                  <span className="hidden sm:inline">{favorites.includes(photos[lightboxIndex].Media_ID) ? "Favorited" : "Favorite"}</span>
                </button>
              )}
              {gallery.Allow_Download !== false && (
                <button
                  type="button"
                  onClick={(e) => handleDownloadSingle(photos[lightboxIndex].Url, e)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/30 bg-transparent text-white text-xs font-medium cursor-pointer hover:bg-white/10"
                >
                  <Download size={14} />
                  <span className="hidden sm:inline">Download</span>
                </button>
              )}
              <button
                type="button"
                aria-label="Close lightbox"
                onClick={() => { setLightboxIndex(null); setIsSlideshowPlaying(false); }}
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border-0 text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Image + Prev/Next */}
          <div className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-16 pb-6">
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => { setLightboxIndex(lightboxIndex > 0 ? lightboxIndex - 1 : photos.length - 1); setIsSlideshowPlaying(false); }}
              className="absolute left-2 sm:left-4 z-10 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/15 hover:bg-white/25 border-0 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft size={22} />
            </button>

            <img src={photos[lightboxIndex].Url} alt="" className="max-h-full max-w-full object-contain select-none" />

            <button
              type="button"
              aria-label="Next photo"
              onClick={() => { setLightboxIndex(lightboxIndex < photos.length - 1 ? lightboxIndex + 1 : 0); setIsSlideshowPlaying(false); }}
              className="absolute right-2 sm:right-4 z-10 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/15 hover:bg-white/25 border-0 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronRight size={22} />
            </button>
          </div>
        </div>
      )}

      {/* Video Lightbox */}
      {playingVideoUrl && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.95)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", touchAction: "none" }}>
          <button onClick={() => setPlayingVideoUrl(null)} style={{ position: "absolute", top: "1.5rem", right: "1.5rem", background: "none", border: "none", color: "white", cursor: "pointer" }}><X size={32} /></button>
          
          {gallery.Download_Url && (
            <button 
              onClick={() => window.open(gallery.Download_Url, '_blank')}
              style={{ position: "absolute", top: "1.5rem", right: "5rem", background: "none", border: "1px solid rgba(255,255,255,0.3)", borderRadius: "2rem", padding: "0.5rem 1.5rem", color: "white", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", zIndex: 110 }}
            >
              <Download size={16} /> Download
            </button>
          )}
          
          <div style={{ width: "90vw", height: "80vh", maxWidth: "1200px" }}>
            {(() => {
              const Player = ReactPlayer as any;
              return (
                <Player 
                  url={playingVideoUrl} 
                  playing={true} 
                  controls={true}
                  width="100%"
                  height="100%"
                  onEnded={() => setPlayingVideoUrl(null)}
                  config={{
                    youtube: {
                      playerVars: { modestbranding: 1, rel: 0 }
                    },
                    vimeo: {
                      playerOptions: { byline: false, portrait: false, title: false }
                    }
                  }}
                />
              );
            })()}
          </div>
        </div>
      )}

      {/* Floating Favorites Bar */}
      {gallery.Enable_Proofing && favorites.length > 0 && (
        <div style={{
          position: "fixed",
          bottom: "2rem",
          left: "50%",
          transform: "translateX(-50%)",
          backgroundColor: "#0f172a",
          color: "white",
          padding: "0.75rem 1.5rem",
          borderRadius: "9999px",
          display: "flex",
          alignItems: "center",
          gap: "1.5rem",
          boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.3)",
          zIndex: 45,
          fontFamily: "system-ui, -apple-system, sans-serif"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Heart size={18} fill="#ef4444" color="#ef4444" />
            <span style={{ fontSize: "0.875rem", fontWeight: 600 }}>{favorites.length} Selected</span>
          </div>
          <div style={{ width: "1px", height: "16px", backgroundColor: "#334155" }} />
          <button 
            onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
            style={{
              background: "none",
              border: "none",
              color: showFavoritesOnly ? "#ef4444" : "#94a3b8",
              cursor: "pointer",
              fontSize: "0.875rem",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: "0.25rem"
            }}
          >
            {showFavoritesOnly ? "Show All" : "View Selected Only"}
          </button>
        </div>
      )}

      {/* Email Collection Modal */}
      {isEmailModalOpen && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 110 }}>
          <form onSubmit={handleEmailSubmit} style={{ backgroundColor: "white", padding: "2rem", borderRadius: "1rem", width: "100%", maxWidth: "400px", textAlign: "center", boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)" }}>
            <Heart size={32} fill="#ef4444" color="#ef4444" style={{ margin: "0 auto 1rem auto" }} />
            <h2 style={{ fontSize: "1.25rem", fontWeight: "bold", color: "#0f172a", margin: "0 0 0.5rem 0" }}>Favorite this Photo</h2>
            <p style={{ color: "#64748b", fontSize: "0.875rem", margin: "0 0 1.5rem 0" }}>
              Please enter your email to create a favorites list. This allows the photographer to view your selections.
            </p>
            <input 
              required
              type="email" 
              placeholder="your.email@example.com"
              value={tempEmail}
              onChange={e => setTempEmail(e.target.value)}
              style={{ width: "100%", padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #cbd5e1", marginBottom: "1.5rem", textAlign: "center" }}
            />
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button type="button" onClick={() => setIsEmailModalOpen(false)} style={{ flex: 1, padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #cbd5e1", background: "white", cursor: "pointer" }}>Cancel</button>
              <button type="submit" style={{ flex: 1, padding: "0.75rem", borderRadius: "0.5rem", border: "none", backgroundColor: "#0f172a", color: "white", fontWeight: 600, cursor: "pointer" }}>Submit</button>
            </div>
          </form>
        </div>
      )}

      {/* Share Modal */}
      {isShareModalOpen && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 110 }}>
          <div style={{ backgroundColor: "white", padding: "2.5rem", borderRadius: "0", width: "100%", maxWidth: "500px", boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
              <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#111", margin: 0, letterSpacing: "0.1em", textTransform: "uppercase" }}>Share</h2>
              <button onClick={() => setIsShareModalOpen(false)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}><X size={24} color="#737373" /></button>
            </div>
            
            <div style={{ display: "flex", marginBottom: "2.5rem", backgroundColor: "#f5f5f5" }}>
              <input 
                type="text" 
                readOnly 
                value={shareUrl} 
                style={{ flex: 1, padding: "1rem", border: "none", backgroundColor: "transparent", color: "#333", fontSize: "0.875rem" }}
              />
              <button 
                onClick={() => { 
                  navigator.clipboard.writeText(shareUrl); 
                  setIsCopied(true);
                  setTimeout(() => setIsCopied(false), 2000);
                }}
                style={{ backgroundColor: isCopied ? "#10b981" : "#333", color: "white", border: "none", padding: "0 2rem", fontWeight: 500, letterSpacing: "0.1em", cursor: "pointer", transition: "background-color 0.2s" }}
              >
                {isCopied ? "COPIED" : "COPY"}
              </button>
            </div>
            
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "1.5rem", textAlign: "center" }}>
              {[
                { name: 'Messenger', href: `fb-messenger://share/?link=${encodeURIComponent(shareUrl)}`, icon: <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg> },
                { name: 'WhatsApp', href: `https://api.whatsapp.com/send?text=${encodeURIComponent(shareUrl)}`, icon: <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"></path><path d="M9 10a.5.5 0 0 0 1 0v-1a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"></path></svg> },
                { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, icon: <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg> },
                { name: 'Email', href: `mailto:?subject=${encodeURIComponent('Check out this gallery')}&body=${encodeURIComponent(shareUrl)}`, icon: <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path></svg> },
                { name: 'X (Twitter)', href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}`, icon: <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4l11.733 16h4.267l-11.733 -16z"></path><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"></path></svg> },
                { name: 'Pinterest', href: `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(shareUrl)}`, icon: <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M8 20l4-9"></path><path d="M10.7 14c.437 1.263 1.43 2 2.55 2 2.071 0 3.75-1.554 3.75-4a5 5 0 1 0-9.7 1.7"></path><circle cx="12" cy="12" r="9"></circle></svg> },
                { name: 'Threads', href: `https://threads.net/intent/post?text=${encodeURIComponent(shareUrl)}`, icon: <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20z"></path><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"></path><path d="M16 12l0 1a4 4 0 0 1-8 0"></path></svg> },
                { name: 'More', href: '#', isMore: true, icon: <Share2 size={24} /> },
              ].map(item => (
                <a 
                  key={item.name} 
                  href={item.href} 
                  target={item.isMore ? "_self" : "_blank"} 
                  rel={item.isMore ? "" : "noopener noreferrer"}
                  onClick={item.isMore ? (e) => { e.preventDefault(); handleShareMore(); } : undefined}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem", cursor: "pointer", textDecoration: "none" }}
                >
                  <div style={{ width: "48px", height: "48px", borderRadius: "50%", backgroundColor: "#737373", color: "white", display: "flex", alignItems: "center", justifyContent: "center", transition: "background-color 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "#111"} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "#737373"}>
                    {item.icon}
                  </div>
                  <span style={{ fontSize: "0.75rem", color: "#737373" }}>{item.name}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
