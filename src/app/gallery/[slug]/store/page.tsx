"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import DynamicMockup from "@/components/store/DynamicMockup";

export default function Storefront() {
  const params = useParams();
  const slug = params.slug as string;

  const [gallery, setGallery] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [companyName, setCompanyName] = useState("");
  const [heroImage, setHeroImage] = useState<string | undefined>(undefined);

  const categories = ["Prints", "Wall Art", "Cards", "Albums & Books"];

  useEffect(() => {
    const fetchData = async () => {
      try {
        const resGal = await fetch(`/api/galleries/${slug}?public=true`);
        const dataGal = await resGal.json();
        if (dataGal.success && dataGal.data) {
          setGallery(dataGal.data);
          setCompanyName(dataGal.companyName || "");
          const mediaList = dataGal.data.media || dataGal.media || [];
          const urlPhotoId =
            typeof window !== "undefined"
              ? new URLSearchParams(window.location.search).get("photoId")
              : null;
          const requestedPhoto = urlPhotoId
            ? mediaList.find(
                (m: any) =>
                  String(m.Media_ID) === urlPhotoId && m.Media_Type === "photo"
              )
            : null;
          const firstPhoto =
            requestedPhoto ||
            mediaList.find((m: any) => m.Media_Type === "photo") ||
            mediaList[0];
          if (firstPhoto?.Url) {
            setHeroImage(firstPhoto.Url);
          }

          const resProd = await fetch(
            `/api/store/products?userId=${dataGal.data.User_ID}`
          );
          const dataProd = await resProd.json();
          if (dataProd.success) {
            setProducts(dataProd.data || []);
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

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] text-sm text-slate-500">
        Loading store...
      </div>
    );
  }

  if (!gallery) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#f8f9fb] p-6 text-sm text-slate-500">
        Store not found.
      </div>
    );
  }

  const activeCategories = categories.filter((cat) =>
    products.some((p) => p.Category === cat)
  );

  return (
    <div className="min-h-[100dvh] bg-[#f8f9fb] text-slate-900">
      {/* Sticky Header */}
      <header
        className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap justify-between items-center gap-3"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
      >
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-bold tracking-wide uppercase text-slate-900 truncate m-0">
            {gallery.Client_Name || gallery.Title}
          </h1>
          {companyName && (
            <div className="text-[11px] tracking-widest uppercase text-slate-400 truncate">
              {companyName}
            </div>
          )}
        </div>

        <Link
          href={`/gallery/${slug}`}
          className="btn btn-outline min-h-[36px] text-xs shrink-0"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to Gallery
        </Link>
      </header>

      {/* Hero / Categories Nav */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-6 text-center">
        <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 mb-3">
          Print Store
        </h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
          Museum-quality prints, wall art, and keepsake albums featuring photos from your gallery.
        </p>

        {activeCategories.length > 0 && (
          <div className="tabs-scroll border-b-0 justify-start sm:justify-center gap-2 pb-2">
            {activeCategories.map((cat) => (
              <a
                key={cat}
                href={`#${cat.replace(/ /g, "-")}`}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:border-teal-600 hover:text-teal-700 transition-colors"
              >
                {cat}
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Main Content */}
      <main
        className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12"
        style={{
          paddingBottom: "max(4rem, env(safe-area-inset-bottom, 0px))",
        }}
      >
        {activeCategories.map((cat) => {
          const catProducts = products.filter((p) => p.Category === cat);
          return (
            <section
              key={cat}
              id={cat.replace(/ /g, "-")}
              className="scroll-mt-20 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-lg font-bold text-slate-900 m-0">{cat}</h3>
                <span className="text-xs text-slate-400 font-medium">
                  {catProducts.length}{" "}
                  {catProducts.length === 1 ? "item" : "items"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-7">
                {catProducts.map((product) => (
                  <div
                    key={product.Product_ID}
                    className="crm-card overflow-hidden group transition-shadow hover:shadow-md"
                  >
                    <div className="aspect-[4/5] bg-slate-100 overflow-hidden flex items-center justify-center p-4">
                      <DynamicMockup
                        frameUrl={product.Image_Url}
                        photoUrl={heroImage}
                        productName={product.Name}
                        insetTopBottom={
                          product.Category === "Prints" ? "0%" : "12%"
                        }
                        insetLeftRight={
                          product.Category === "Prints" ? "0%" : "12%"
                        }
                      />
                    </div>
                    <div className="p-4 text-center">
                      <h4 className="text-sm font-semibold text-slate-900 m-0">
                        {product.Name}
                      </h4>
                      {product.Description && (
                        <p className="text-xs text-slate-500 mt-1 mb-0 line-clamp-2">
                          {product.Description}
                        </p>
                      )}
                      <p className="text-sm font-bold text-teal-700 mt-2 mb-0 tabular-nums">
                        From ${Number(product.Base_Price).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}

        {products.length === 0 && (
          <div className="crm-card p-12 text-center text-sm text-slate-500">
            No print products available at the moment.
          </div>
        )}
      </main>
    </div>
  );
}
