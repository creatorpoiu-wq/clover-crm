"use client";

import { useState, useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Image as ImageIcon,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import DynamicMockup from "@/components/store/DynamicMockup";
import CurrencySwitcher, { useCurrencyConverter } from "@/components/CurrencySwitcher";
import {
  STORE_CATEGORIES,
  parseStoreProduct,
  type ParsedStoreProduct,
  type StoreOrderItem,
} from "@/lib/store-utils";
import { calculateInvoiceTotals, type StudioPromoCode } from "@/lib/invoice-pricing";

interface GalleryPhoto {
  Media_ID: number;
  Url: string;
  Thumbnail_Url?: string | null;
  File_Name?: string | null;
  Caption?: string | null;
  Media_Type: string;
}

export default function Storefront() {
  const params = useParams();
  const slug = params.slug as string;
  const {
    currency,
    setCurrency,
    fx,
    enabled: fxEnabled,
    supportedCurrencies,
    format: formatPrice,
  } = useCurrencyConverter({ gallerySlug: slug });

  const [gallery, setGallery] = useState<any>(null);
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<GalleryPhoto | null>(null);
  const [products, setProducts] = useState<ParsedStoreProduct[]>([]);
  const [selectedVariantByProduct, setSelectedVariantByProduct] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [companyName, setCompanyName] = useState("");

  // Cart & Checkout State
  const [cart, setCart] = useState<StoreOrderItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [checkoutForm, setCheckoutForm] = useState({
    clientName: "",
    clientEmail: "",
    shippingAddress: "",
    notes: "",
  });
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [completedOrder, setCompletedOrder] = useState<{
    orderId: string;
    totalAmount: number;
    paidOnline?: boolean;
  } | null>(null);
  const [publicSettings, setPublicSettings] = useState<any>(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<StudioPromoCode | null>(null);
  const [couponError, setCouponError] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const resGal = await fetch(`/api/galleries/${slug}?public=true`);
        const dataGal = await resGal.json();
        if (dataGal.success && dataGal.data) {
          setGallery(dataGal.data);
          setCompanyName(dataGal.companyName || "");
          const mediaList: GalleryPhoto[] = (
            dataGal.data.media ||
            dataGal.media ||
            []
          ).filter((m: any) => m.Media_Type === "photo");
          setPhotos(mediaList);

          const urlPhotoId =
            typeof window !== "undefined"
              ? new URLSearchParams(window.location.search).get("photoId")
              : null;
          const requestedPhoto = urlPhotoId
            ? mediaList.find((m) => String(m.Media_ID) === urlPhotoId)
            : null;
          setSelectedPhoto(requestedPhoto || mediaList[0] || null);

          const [resProd, resStoreCfg] = await Promise.all([
            fetch(`/api/store/products?userId=${dataGal.data.User_ID}`),
            fetch(`/api/store/settings?slug=${encodeURIComponent(slug)}`),
          ]);
          const dataProd = await resProd.json();
          if (dataProd.success) {
            const parsed = (dataProd.data || []).map(parseStoreProduct);
            setProducts(parsed);
            const defaults: Record<string, string> = {};
            parsed.forEach((p: ParsedStoreProduct) => {
              if (p.variants[0]) defaults[String(p.Product_ID)] = p.variants[0].id;
            });
            setSelectedVariantByProduct(defaults);
          }

          const storeCfgJson = await resStoreCfg.json().catch(() => null);
          if (storeCfgJson?.success && storeCfgJson.publicSettings) {
            setPublicSettings(storeCfgJson.publicSettings);
            const banner = storeCfgJson.publicSettings.saleBanner;
            if (banner?.enabled && banner?.couponCode && banner?.discountPct) {
              setCouponInput(String(banner.couponCode).toUpperCase());
              setAppliedCoupon({
                code: String(banner.couponCode).toUpperCase(),
                type: "percent",
                value: Number(banner.discountPct),
                active: true,
              });
            }
          }

          // Verify completed Stripe checkout on return
          if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            const sessionId = params.get("stripe_session_id");
            const orderIdParam = params.get("orderId") || "";
            if (sessionId) {
              const verifyRes = await fetch("/api/stripe/verify-session", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sessionId, slug }),
              }).then((r) => r.json()).catch(() => null);
              if (verifyRes?.success && verifyRes.paid) {
                setCompletedOrder({
                  orderId: orderIdParam || "Paid Order",
                  totalAmount: 0,
                  paidOnline: true,
                });
                setIsCartOpen(true);
              }
              const nextUrl = new URL(window.location.href);
              nextUrl.searchParams.delete("stripe_session_id");
              nextUrl.searchParams.delete("orderId");
              window.history.replaceState({}, "", nextUrl.toString());
            }
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [slug]);

  useEffect(() => {
    if (gallery) {
      document.title = `${gallery.Client_Name || gallery.Title} Print Store${
        companyName ? ` | ${companyName}` : ""
      }`;
    }
  }, [gallery, companyName]);

  const cartItemCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const cartPricing = useMemo(() => {
    return calculateInvoiceTotals({
      subtotal: cartSubtotal,
      taxRatePct: Number(publicSettings?.taxRatePct) || 0,
      promoCode: appliedCoupon?.code || null,
      availablePromoCodes: appliedCoupon ? [appliedCoupon] : [],
    });
  }, [cartSubtotal, publicSettings?.taxRatePct, appliedCoupon]);

  const handleAddDigitalDownload = (mode: "single" | "full") => {
    const dp = publicSettings?.digitalPricing || { singlePhotoPrice: 15, fullGalleryPrice: 149 };
    const price = mode === "single" ? Number(dp.singlePhotoPrice) || 15 : Number(dp.fullGalleryPrice) || 149;
    const item: StoreOrderItem = {
      productId: mode === "single" ? "digital-single" : "digital-full",
      productName: mode === "single" ? "High-Res Digital Photo" : "Full Gallery Digital Download",
      category: "Digital",
      variantLabel: mode === "single" ? "Original High-Res JPEG" : "Full Collection Unlock",
      unitPrice: price,
      quantity: 1,
      photoId: mode === "single" ? selectedPhoto?.Media_ID ?? null : null,
      photoUrl: mode === "single" ? selectedPhoto?.Thumbnail_Url || selectedPhoto?.Url || null : null,
      photoFileName: mode === "single" ? selectedPhoto?.File_Name || null : null,
    };
    setCart((prev) => [...prev, item]);
    setJustAddedId(String(item.productId));
    setTimeout(() => setJustAddedId(null), 1600);
  };

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) return;
    setApplyingCoupon(true);
    setCouponError("");
    try {
      const res = await fetch("/api/store/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          validateCouponOnly: true,
          gallerySlug: slug,
          couponCode: clean,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setAppliedCoupon(null);
        setCouponError(json.error || "Invalid coupon code.");
      } else {
        setAppliedCoupon(json.coupon);
      }
    } catch {
      setCouponError("Unable to check coupon code.");
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleAddToCart = (product: ParsedStoreProduct) => {
    const selectedVarId = selectedVariantByProduct[String(product.Product_ID)];
    const variant =
      product.variants.find((v) => v.id === selectedVarId) || product.variants[0];
    const unitPrice = variant ? variant.price : product.Base_Price;
    const variantLabel = variant ? variant.label : "Standard";

    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (i) =>
          String(i.productId) === String(product.Product_ID) &&
          i.variantLabel === variantLabel &&
          i.photoId === (selectedPhoto?.Media_ID ?? null)
      );
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + 1,
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.Product_ID,
          productName: product.Name,
          category: product.Category,
          variantLabel,
          unitPrice,
          quantity: 1,
          photoId: selectedPhoto?.Media_ID ?? null,
          photoUrl: selectedPhoto?.Thumbnail_Url || selectedPhoto?.Url || null,
          photoFileName: selectedPhoto?.File_Name || null,
        },
      ];
    });

    setJustAddedId(String(product.Product_ID));
    setTimeout(() => setJustAddedId(null), 1600);
  };

  const updateCartQty = (idx: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item, i) =>
          i === idx ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError("");
    setIsSubmittingOrder(true);
    try {
      const res = await fetch("/api/store/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gallerySlug: slug,
          ...checkoutForm,
          couponCode: appliedCoupon?.code || "",
          paymentMethod: publicSettings?.enableStripe ? "stripe" : "manual",
          items: cart,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not place order.");
      }

      // If Stripe checkout is enabled, redirect client straight to Stripe Card / Apple Pay checkout
      if (publicSettings?.enableStripe) {
        const stripeRes = await fetch("/api/stripe/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "store_order",
            gallerySlug: slug,
            orderId: data.orderId,
            couponCode: appliedCoupon?.code || "",
            currency,
          }),
        });
        const stripeJson = await stripeRes.json();
        if (stripeRes.ok && stripeJson.success && stripeJson.url) {
          setCart([]);
          window.location.href = stripeJson.url;
          return;
        }
      }

      setCompletedOrder({
        orderId: data.orderId,
        totalAmount: data.totalAmount,
      });
      setCart([]);
      setCheckoutForm({
        clientName: "",
        clientEmail: "",
        shippingAddress: "",
        notes: "",
      });
    } catch (err: any) {
      setCheckoutError(err.message || "Failed to place order.");
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#faf9f6] text-sm text-stone-500">
        Loading print store…
      </div>
    );
  }

  if (!gallery) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#faf9f6] p-6 text-sm text-stone-500">
        Store not found.
      </div>
    );
  }

  const activeCategories = STORE_CATEGORIES.filter((cat) =>
    products.some((p) => p.Category === cat)
  );
  const saleBanner = publicSettings?.saleBanner;

  return (
    <div className="min-h-[100dvh] bg-[#faf9f6] text-stone-900 overflow-x-clip">
      {/* Early-Bird Sale Countdown Banner */}
      {saleBanner?.enabled && (
        <div className="bg-[#1C1D22] text-white px-4 py-2.5 text-center text-xs sm:text-sm font-medium flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
            <Sparkles size={13} />
            {saleBanner.headline}
          </span>
          {saleBanner.couponCode && (
            <button
              type="button"
              onClick={() => {
                setCouponInput(saleBanner.couponCode);
                setAppliedCoupon({
                  code: saleBanner.couponCode,
                  type: "percent",
                  value: Number(saleBanner.discountPct) || 0,
                  active: true,
                });
                setIsCartOpen(true);
              }}
              className="px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold tracking-wider uppercase border-0 cursor-pointer"
            >
              Code: {saleBanner.couponCode}
            </button>
          )}
          {saleBanner.expiresAt && (
            <span className="text-[11px] text-white/75">
              Ends {new Date(saleBanner.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </span>
          )}
        </div>
      )}
      {/* Sticky Header */}
      <header
        className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap justify-between items-center gap-3"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={`/gallery/${slug}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-stone-200 hover:border-stone-400 text-xs font-semibold text-stone-700 shrink-0 transition-colors"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            <span className="hidden sm:inline">Back to Gallery</span>
            <span className="sm:hidden">Gallery</span>
          </Link>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold tracking-[0.12em] uppercase text-stone-900 truncate m-0">
              {gallery.Client_Name || gallery.Title}
            </h1>
            {companyName && (
              <div className="text-[10px] tracking-[0.22em] uppercase text-stone-400 truncate">
                {companyName} • Print Store
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setCompletedOrder(null);
            setIsCartOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold tracking-wider uppercase cursor-pointer transition-colors shrink-0"
        >
          <ShoppingBag size={14} />
          <span>Cart</span>
          {cartItemCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-white text-stone-950 text-[10px] font-extrabold tabular-nums leading-none">
              {cartItemCount}
            </span>
          )}
        </button>
      </header>

      {/* Hero + Interactive Photo Picker Strip */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-9 pb-6">
        <div className="text-center max-w-xl mx-auto mb-6">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-stone-900 mb-2">
            Heirloom Print Store
          </h2>
          <p className="text-sm text-stone-500 m-0">
            Select any favorite photograph below to preview museum-quality prints, framed wall art, and keepsake albums.
          </p>
          <div className="mt-4 flex justify-center">
            <CurrencySwitcher
              currency={currency}
              onChange={setCurrency}
              supportedCurrencies={supportedCurrencies}
              fx={fx}
              enabled={fxEnabled}
              compact
            />
          </div>
        </div>

        {/* Gallery Photo Selector Strip */}
        {photos.length > 0 && (
          <div className="bg-white rounded-2xl border border-stone-200/90 p-3.5 sm:p-4 mb-6 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-stone-500 inline-flex items-center gap-1.5">
                <ImageIcon size={13} /> Choose Photo to Print
              </span>
              {selectedPhoto && (
                <span className="text-xs text-stone-400 truncate max-w-[220px]">
                  Selected: {selectedPhoto.File_Name || `Photo #${selectedPhoto.Media_ID}`}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {photos.map((photo) => {
                const isSelected = selectedPhoto?.Media_ID === photo.Media_ID;
                return (
                  <button
                    key={photo.Media_ID}
                    type="button"
                    onClick={() => setSelectedPhoto(photo)}
                    className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                      isSelected
                        ? "border-stone-900 ring-2 ring-stone-900/20 scale-[1.03]"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={photo.Thumbnail_Url || photo.Url}
                      alt={photo.File_Name || ""}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    {isSelected && (
                      <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-stone-900 text-white flex items-center justify-center">
                        <Check size={11} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Category Jump Pills */}
        {activeCategories.length > 1 && (
          <div className="tabs-scroll border-b-0 justify-start sm:justify-center gap-2 pb-2">
            {activeCategories.map((cat) => (
              <a
                key={cat}
                href={`#${cat.replace(/ /g, "-")}`}
                className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-white border border-stone-200 text-stone-700 hover:border-stone-900 hover:text-stone-950 transition-colors"
              >
                {cat}
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Main Catalog */}
      <main
        className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12"
        style={{
          paddingBottom: "max(5rem, env(safe-area-inset-bottom, 0px))",
        }}
      >
        {products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-sm text-stone-500">
            No print products are currently available in this store yet.
          </div>
        ) : (
          activeCategories.map((cat) => {
            const catProducts = products.filter((p) => p.Category === cat);
            return (
              <section
                key={cat}
                id={cat.replace(/ /g, "-")}
                className="scroll-mt-24 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                  <h3 className="text-lg font-extrabold text-stone-900 m-0">
                    {cat}
                  </h3>
                  <span className="text-xs text-stone-400 font-semibold">
                    {catProducts.length}{" "}
                    {catProducts.length === 1 ? "option" : "options"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {catProducts.map((product) => {
                    const activeVarId =
                      selectedVariantByProduct[String(product.Product_ID)];
                    const activeVariant =
                      product.variants.find((v) => v.id === activeVarId) ||
                      product.variants[0];
                    const price = activeVariant
                      ? activeVariant.price
                      : product.Base_Price;
                    const added = justAddedId === String(product.Product_ID);

                    return (
                      <article
                        key={product.Product_ID}
                        className="bg-white rounded-2xl border border-stone-200/90 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
                      >
                        <div className="aspect-[4/5] bg-stone-100 overflow-hidden flex items-center justify-center p-4">
                          <DynamicMockup
                            frameUrl={product.Image_Url || undefined}
                            photoUrl={selectedPhoto?.Url}
                            productName={product.Name}
                            insetTopBottom={
                              product.Category === "Prints" ? "0%" : "12%"
                            }
                            insetLeftRight={
                              product.Category === "Prints" ? "0%" : "12%"
                            }
                          />
                        </div>

                        <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between gap-4">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="text-sm font-extrabold text-stone-900 m-0">
                                {product.Name}
                              </h4>
                              <span className="text-sm font-extrabold text-stone-900 tabular-nums shrink-0">
                                {formatPrice(Number(price), { decimals: 2 })}
                              </span>
                            </div>
                            {product.Description && (
                              <p className="text-xs text-stone-500 mt-1 mb-0 line-clamp-2">
                                {product.Description}
                              </p>
                            )}

                            {/* Size / Finish Variant Selector */}
                            {product.variants.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {product.variants.map((variant) => {
                                  const selected =
                                    activeVariant?.id === variant.id;
                                  return (
                                    <button
                                      key={variant.id}
                                      type="button"
                                      onClick={() =>
                                        setSelectedVariantByProduct((prev) => ({
                                          ...prev,
                                          [String(product.Product_ID)]:
                                            variant.id,
                                        }))
                                      }
                                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                                        selected
                                          ? "bg-stone-900 border-stone-900 text-white"
                                          : "bg-stone-50 border-stone-200 text-stone-700 hover:border-stone-400"
                                      }`}
                                    >
                                      {variant.label}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleAddToCart(product)}
                            className={`w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              added
                                ? "bg-emerald-600 text-white"
                                : "bg-stone-900 hover:bg-stone-800 text-white"
                            }`}
                          >
                            {added ? (
                              <>
                                <Check size={14} /> Added to Cart
                              </>
                            ) : (
                              <>
                                <ShoppingBag size={14} /> Add to Cart •{" "}
                                {formatPrice(Number(price), { decimals: 2 })}
                              </>
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })
        )}

        {/* Instant Digital Downloads Section */}
        <section id="Digital-Downloads" className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-stone-200 pb-2.5">
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-stone-900 m-0">
              Digital Downloads
            </h3>
            <span className="text-xs text-stone-400 font-semibold">Instant High-Res Delivery</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <article className="bg-white rounded-2xl border border-stone-200/90 p-5 flex items-center justify-between gap-4 shadow-xs">
              <div>
                <h4 className="text-base font-extrabold text-stone-900 m-0">
                  Single High-Resolution Photo
                </h4>
                <p className="text-xs text-stone-500 mt-1 m-0">
                  Original unwatermarked JPEG for{" "}
                  <strong>{selectedPhoto?.File_Name || "selected photo"}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleAddDigitalDownload("single")}
                className="shrink-0 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer"
              >
                {justAddedId === "digital-single"
                  ? "Added!"
                  : `Add • ${formatPrice(publicSettings?.digitalPricing?.singlePhotoPrice || 15, { decimals: 2 })}`}
              </button>
            </article>
            <article className="bg-white rounded-2xl border border-stone-200/90 p-5 flex items-center justify-between gap-4 shadow-xs">
              <div>
                <h4 className="text-base font-extrabold text-stone-900 m-0">
                  Full Gallery Digital Archive
                </h4>
                <p className="text-xs text-stone-500 mt-1 m-0">
                  Unlimited high-resolution downloads for all {photos.length} photos in this gallery.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleAddDigitalDownload("full")}
                className="shrink-0 px-4 py-2.5 rounded-xl bg-[#35885B] hover:bg-[#2A704A] text-white text-xs font-bold cursor-pointer"
              >
                {justAddedId === "digital-full"
                  ? "Added!"
                  : `Unlock All • ${formatPrice(publicSettings?.digitalPricing?.fullGalleryPrice || 149, { decimals: 2 })}`}
              </button>
            </article>
          </div>
        </section>
      </main>

      {/* Slide-Over Cart & Checkout Drawer */}
      {isCartOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Print Store Cart"
          onClick={() => setIsCartOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag size={17} className="text-stone-900" />
                <h3 className="text-base font-extrabold text-stone-900 m-0">
                  Your Print Order
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                aria-label="Close cart"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {completedOrder ? (
                <div className="py-10 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 size={28} />
                  </div>
                  <h4 className="text-lg font-extrabold text-stone-900 m-0">
                    {completedOrder.paidOnline ? "Order Confirmed & Paid!" : "Order Request Received!"}
                  </h4>
                  <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                    {completedOrder.paidOnline ? (
                      <>
                        Thank you! Order <strong>{completedOrder.orderId}</strong> has been paid and sent for fulfillment by{" "}
                        {companyName || "your studio"}.
                      </>
                    ) : (
                      <>
                        Order <strong>{completedOrder.orderId}</strong> ($
                        {completedOrder.totalAmount.toFixed(2)}) has been sent to{" "}
                        {companyName || "your photographer"}. They will confirm payment and shipping details shortly.
                      </>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsCartOpen(false)}
                    className="mt-3 px-5 py-2.5 rounded-full bg-stone-900 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Continue Browsing
                  </button>
                </div>
              ) : cart.length === 0 ? (
                <div className="py-16 text-center text-sm text-stone-400">
                  Your print cart is empty. Select a photo and add prints or wall art to get started.
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Cart Items */}
                  <div className="space-y-3">
                    {cart.map((item, idx) => (
                      <div
                        key={`${item.productId}-${item.variantLabel}-${item.photoId}-${idx}`}
                        className="flex items-start gap-3 p-3 rounded-xl border border-stone-200 bg-stone-50/50"
                      >
                        {item.photoUrl && (
                          <img
                            src={item.photoUrl}
                            alt=""
                            className="w-14 h-14 rounded-lg object-cover border border-stone-200 shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-stone-900 truncate">
                            {item.productName}
                          </div>
                          <div className="text-[11px] text-stone-500">
                            {item.variantLabel}
                            {item.photoFileName ? ` • ${item.photoFileName}` : ""}
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-2">
                            <div className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-1 py-0.5">
                              <button
                                type="button"
                                onClick={() => updateCartQty(idx, -1)}
                                aria-label="Decrease quantity"
                                className="p-1 text-stone-600 hover:text-stone-950 cursor-pointer"
                              >
                                <Minus size={12} />
                              </button>
                              <span className="text-xs font-bold tabular-nums px-1.5">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(idx, 1)}
                                aria-label="Increase quantity"
                                className="p-1 text-stone-600 hover:text-stone-950 cursor-pointer"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-extrabold text-stone-900 tabular-nums">
                                ${(item.unitPrice * item.quantity).toFixed(2)}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(idx, -item.quantity)}
                                aria-label="Remove item"
                                className="text-stone-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Checkout Details Form */}
                  <form
                    id="store-checkout-form"
                    onSubmit={handleSubmitOrder}
                    className="space-y-3 pt-4 border-t border-stone-200"
                  >
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-stone-500 m-0">
                      Shipping &amp; Contact Details
                    </h4>

                    {checkoutError && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                        {checkoutError}
                      </div>
                    )}

                    <input
                      required
                      type="text"
                      placeholder="Full Name *"
                      value={checkoutForm.clientName}
                      onChange={(e) =>
                        setCheckoutForm((p) => ({
                          ...p,
                          clientName: e.target.value,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:border-stone-900 focus:outline-none"
                    />

                    <input
                      required
                      type="email"
                      placeholder="Email Address *"
                      value={checkoutForm.clientEmail}
                      onChange={(e) =>
                        setCheckoutForm((p) => ({
                          ...p,
                          clientEmail: e.target.value,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:border-stone-900 focus:outline-none"
                    />

                    <textarea
                      required
                      rows={2}
                      placeholder="Shipping Address (Street, City, State/Province, Postal Code) *"
                      value={checkoutForm.shippingAddress}
                      onChange={(e) =>
                        setCheckoutForm((p) => ({
                          ...p,
                          shippingAddress: e.target.value,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:border-stone-900 focus:outline-none resize-none"
                    />

                    <input
                      type="text"
                      placeholder="Optional framing, crop, or gift notes…"
                      value={checkoutForm.notes}
                      onChange={(e) =>
                        setCheckoutForm((p) => ({ ...p, notes: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:border-stone-900 focus:outline-none"
                    />
                  </form>
                </div>
              )}
            </div>

            {/* Cart Footer */}
            {!completedOrder && cart.length > 0 && (
              <div className="p-5 border-t border-stone-200 bg-stone-50 space-y-3">
                {/* Coupon Code */}
                <div className="space-y-1">
                  <div className="flex gap-1.5">
                    <div className="relative flex-1">
                      <Tag size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        placeholder="Coupon code"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs uppercase"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={applyingCoupon || !couponInput.trim()}
                      className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-xs font-bold text-stone-800 cursor-pointer disabled:opacity-50"
                    >
                      {applyingCoupon ? "..." : "Apply"}
                    </button>
                  </div>
                  {couponError && <p className="text-[11px] text-red-600 m-0">{couponError}</p>}
                  {appliedCoupon && (
                    <p className="text-[11px] text-emerald-700 font-semibold m-0">
                      Coupon {appliedCoupon.code} applied (-{formatPrice(cartPricing.discountAmount, { decimals: 2 })})
                    </p>
                  )}
                </div>

                <div className="space-y-1 text-xs text-stone-600">
                  <div className="flex justify-between">
                    <span>Subtotal ({cartItemCount} {cartItemCount === 1 ? "item" : "items"})</span>
                    <span className="tabular-nums">{formatPrice(cartPricing.subtotal, { decimals: 2 })}</span>
                  </div>
                  {cartPricing.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Discount ({cartPricing.appliedPromoCode})</span>
                      <span className="tabular-nums">-{formatPrice(cartPricing.discountAmount, { decimals: 2 })}</span>
                    </div>
                  )}
                  {cartPricing.taxAmount > 0 && (
                    <div className="flex justify-between">
                      <span>Tax ({cartPricing.taxRatePct}%)</span>
                      <span className="tabular-nums">{formatPrice(cartPricing.taxAmount, { decimals: 2 })}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-sm pt-1.5 border-t border-stone-200">
                    <span className="font-bold text-stone-900">Total</span>
                    <span className="text-lg font-extrabold text-stone-900 tabular-nums">
                      {formatPrice(cartPricing.grandTotal, { decimals: 2 })}
                    </span>
                  </div>
                </div>
                <button
                  type="submit"
                  form="store-checkout-form"
                  disabled={isSubmittingOrder}
                  className="w-full py-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {isSubmittingOrder
                    ? "Processing…"
                    : publicSettings?.enableStripe
                      ? `Checkout & Pay ${formatPrice(cartPricing.grandTotal, { decimals: 2 })}`
                      : "Place Print Order"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
