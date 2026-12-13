"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Check,
  DollarSign,
  Edit3,
  Image as ImageIcon,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingUp,
  Truck,
  UploadCloud,
  X,
} from "lucide-react";
import DynamicMockup from "@/components/store/DynamicMockup";
import StoreLabSettingsPanel from "@/components/store/StoreLabSettingsPanel";
import {
  ORDER_STATUSES,
  STARTER_PRINT_PRODUCTS,
  STORE_CATEGORIES,
  computeProfitMargin,
  defaultVariantsForCategory,
  encodeStoreDescriptionWithMeta,
  parseStoreProduct,
  type ParsedStoreProduct,
  type StoreOrderRecord,
  type StoreVariant,
} from "@/lib/store-utils";

export default function StoreDashboard() {
  const [activeTab, setActiveTab] = useState<"products" | "orders" | "lab">("products");
  const [products, setProducts] = useState<ParsedStoreProduct[]>([]);
  const [orders, setOrders] = useState<StoreOrderRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Product Editor Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Prints");
  const [basePrice, setBasePrice] = useState("35.00");
  const [labCost, setLabCost] = useState("10.00");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [variants, setVariants] = useState<StoreVariant[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [seedingStarters, setSeedingStarters] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    Promise.all([fetchProducts(), fetchOrders()]).finally(() =>
      setLoading(false)
    );
  }, []);

  const fetchProducts = async () => {
    try {
      const res = await fetch("/api/store/products");
      const data = await res.json();
      if (data.success) {
        setProducts((data.data || []).map(parseStoreProduct));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch("/api/store/orders");
      const data = await res.json();
      if (data.success) {
        setOrders(data.orders || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const openModal = (product?: ParsedStoreProduct) => {
    if (product) {
      setEditingId(product.Product_ID);
      setName(product.Name);
      setCategory(product.Category);
      setBasePrice(product.Base_Price.toFixed(2));
      setLabCost(product.labCost.toFixed(2));
      setDescription(product.Description || "");
      setImageUrl(product.Image_Url || "");
      setVariants(product.variants);
    } else {
      setEditingId(null);
      setName("");
      setCategory("Prints");
      setBasePrice("35.00");
      setLabCost("10.00");
      setDescription("");
      setImageUrl("");
      setVariants(defaultVariantsForCategory("Prints", 35));
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const parsedBase = parseFloat(basePrice) || 0;
      const parsedLab = parseFloat(labCost) || 0;
      const cleanVariants = variants
        .filter((v) => v.label.trim())
        .map((v) => ({
          ...v,
          price: Number(v.price) || parsedBase,
          labCost: Number(v.labCost) || parsedLab,
        }));

      const finalBase = cleanVariants[0]?.price ?? parsedBase;
      const encodedDescription = encodeStoreDescriptionWithMeta(
        description,
        parsedLab,
        cleanVariants
      );

      const url = editingId
        ? `/api/store/products/${editingId}`
        : "/api/store/products";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          Name: name.trim(),
          Category: category,
          Base_Price: finalBase,
          Description: encodedDescription,
          Image_Url: imageUrl.trim() || null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setIsModalOpen(false);
        fetchProducts();
        showToast(editingId ? "Product updated" : "Product added to Print Store");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSeedStarterCatalog = async () => {
    setSeedingStarters(true);
    try {
      for (const starter of STARTER_PRINT_PRODUCTS) {
        const starterVars = defaultVariantsForCategory(
          starter.Category,
          starter.Base_Price
        );
        await fetch("/api/store/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            Name: starter.Name,
            Category: starter.Category,
            Base_Price: starter.Base_Price,
            Description: encodeStoreDescriptionWithMeta(
              starter.Description,
              starter.labCost,
              starterVars
            ),
            Image_Url: null,
          }),
        });
      }
      await fetchProducts();
      showToast("Added 4 starter print products");
    } finally {
      setSeedingStarters(false);
    }
  };

  const handleDelete = async (id: string | number) => {
    if (!confirm("Delete this product from your Print Store?")) return;
    try {
      await fetch(`/api/store/products/${id}`, { method: "DELETE" });
      setProducts((prev) => prev.filter((p) => p.Product_ID !== id));
      showToast("Product removed");
    } catch (err) {
      console.error(err);
    }
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setIsUploading(true);
    try {
      const res = await fetch("/api/store/products/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
        }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", data.uploadUrl);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error("Upload failed"));
        };
        xhr.onerror = () => reject(new Error("Network error"));
        xhr.send(file);
      });

      setImageUrl(data.publicUrl);
    } catch (err) {
      console.error(err);
      showToast("Failed to upload mockup image");
    } finally {
      setIsUploading(false);
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    status: StoreOrderRecord["status"],
    trackingNumber?: string
  ) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await fetch("/api/store/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, status, trackingNumber }),
      });
      const data = await res.json();
      if (data.success) {
        setOrders((prev) =>
          prev.map((o) =>
            o.orderId === orderId
              ? {
                  ...o,
                  status,
                  trackingNumber:
                    trackingNumber !== undefined
                      ? trackingNumber
                      : o.trackingNumber,
                }
              : o
          )
        );
        showToast(`Order ${orderId} updated to ${status}`);
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleProdigiOrderAction = async (
    orderId: string,
    action: "fulfill_prodigi" | "sync_prodigi"
  ) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await fetch("/api/store/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Prodigi lab action failed");
        return;
      }
      showToast(
        action === "fulfill_prodigi"
          ? `Sent ${orderId} to Prodigi Lab (${json.prodigi?.id || "queued"})`
          : `Synced tracking for ${orderId}`
      );
      await fetchOrders();
    } catch {
      showToast("Error communicating with Prodigi Lab");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const stats = useMemo(() => {
    const printRevenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
    const pendingOrders = orders.filter(
      (o) => o.status === "Pending" || o.status === "In Production"
    ).length;
    const avgMargin =
      products.length > 0
        ? Math.round(
            products.reduce(
              (sum, p) =>
                sum + computeProfitMargin(p.Base_Price, p.labCost).marginPct,
              0
            ) / products.length
          )
        : 0;
    return { printRevenue, pendingOrders, avgMargin };
  }, [products, orders]);

  const modalMargin = computeProfitMargin(
    parseFloat(basePrice) || 0,
    parseFloat(labCost) || 0
  );

  const visibleProducts =
    categoryFilter === "All"
      ? products
      : products.filter((p) => p.Category === categoryFilter);

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto space-y-4 animate-pulse">
        <div className="h-8 w-48 rounded-lg bg-slate-200" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="crm-card h-24 bg-slate-100" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="crm-card h-64 bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto pb-16 animate-fade-in overflow-x-clip">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <h1 className="page-title !mb-1">Print Store</h1>
          <p className="page-subtitle !mb-0">
            Configure gallery print products, size pricing, profit margins, and fulfill client orders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/dashboard/galleries"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <ImageIcon size={14} /> Galleries
          </Link>
          <Link
            href="/dashboard/finance"
            className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
          >
            <DollarSign size={14} /> Finance
          </Link>
          <button
            type="button"
            onClick={() => openModal()}
            className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5"
          >
            <Plus size={15} /> Add Product
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        <div className="crm-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0">
            Catalog Products
          </p>
          <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1 mb-0">
            {products.length}
          </p>
        </div>
        <div className="crm-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0">
            Print Orders
          </p>
          <p className="text-2xl font-extrabold text-teal-700 tabular-nums mt-1 mb-0">
            {orders.length}
          </p>
        </div>
        <div className="crm-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0">
            Print Revenue
          </p>
          <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1 mb-0">
            ${stats.printRevenue.toFixed(0)}
          </p>
        </div>
        <div className="crm-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 m-0">
            Avg Profit Margin
          </p>
          <p className="text-2xl font-extrabold text-indigo-700 tabular-nums mt-1 mb-0">
            {products.length > 0 ? `${stats.avgMargin}%` : "—"}
          </p>
        </div>
      </div>

      {/* Tabs: Products | Orders */}
      <div className="tabs-scroll border-b border-slate-200 mb-6 gap-5">
        <button
          type="button"
          onClick={() => setActiveTab("products")}
          className={`inline-flex items-center gap-2 pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer bg-transparent border-t-0 border-x-0 ${
            activeTab === "products"
              ? "border-teal-700 text-teal-800"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Package size={15} />
          <span>Products</span>
          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold tabular-nums">
            {products.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("orders")}
          className={`inline-flex items-center gap-2 pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer bg-transparent border-t-0 border-x-0 ${
            activeTab === "orders"
              ? "border-teal-700 text-teal-800"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <ShoppingBag size={15} />
          <span>Client Orders</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
              stats.pendingOrders > 0
                ? "bg-amber-100 text-amber-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {orders.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("lab")}
          className={`inline-flex items-center gap-2 pb-3 text-sm font-bold border-b-2 transition-colors cursor-pointer bg-transparent border-t-0 border-x-0 ${
            activeTab === "lab"
              ? "border-teal-700 text-teal-800"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Truck size={15} />
          <span>Lab &amp; Promotions</span>
        </button>
      </div>

      {/* PRODUCTS TAB */}
      {activeTab === "products" && (
        <>
          {products.length === 0 ? (
            <div className="crm-card border-dashed border-2 border-slate-300 bg-slate-50/60 p-10 sm:p-14 text-center">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center mx-auto mb-4">
                <ShoppingBag size={26} />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 mb-1">
                Your Print Store catalog is empty
              </h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
                Add museum prints, framed wall art, and heirloom wedding albums so clients can order directly from their galleries.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={seedingStarters}
                  onClick={handleSeedStarterCatalog}
                  className="btn btn-primary inline-flex items-center gap-1.5"
                >
                  <Sparkles size={15} />
                  {seedingStarters ? "Adding Starters…" : "Import 4 Photography Starters"}
                </button>
                <button
                  type="button"
                  onClick={() => openModal()}
                  className="btn btn-outline inline-flex items-center gap-1.5"
                >
                  <Plus size={15} /> Create Custom Product
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {["All", ...STORE_CATEGORIES].map((cat) => {
                  const count =
                    cat === "All"
                      ? products.length
                      : products.filter((p) => p.Category === cat).length;
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? "bg-slate-900 border-slate-900 text-white"
                          : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      {cat} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Product Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleProducts.map((product) => {
                  const { profit, marginPct } = computeProfitMargin(
                    product.Base_Price,
                    product.labCost
                  );
                  return (
                    <article
                      key={product.Product_ID}
                      className="crm-card overflow-hidden flex flex-col hover:border-slate-300 transition-all"
                    >
                      <div className="h-44 bg-slate-100 relative flex items-center justify-center overflow-hidden">
                        {product.Image_Url ? (
                          <img
                            src={product.Image_Url}
                            alt={product.Name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon size={32} className="text-slate-300" />
                        )}
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-xs text-[10px] font-extrabold uppercase tracking-wider text-slate-700 shadow-xs">
                          {product.Category}
                        </span>
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openModal(product)}
                            aria-label={`Edit ${product.Name}`}
                            className="w-8 h-8 rounded-lg bg-white/95 hover:bg-teal-700 text-slate-700 hover:text-white inline-flex items-center justify-center shadow-xs cursor-pointer transition-colors"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(product.Product_ID)}
                            aria-label={`Delete ${product.Name}`}
                            className="w-8 h-8 rounded-lg bg-white/95 hover:bg-red-600 text-red-600 hover:text-white inline-flex items-center justify-center shadow-xs cursor-pointer transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-extrabold text-slate-900 m-0">
                              {product.Name}
                            </h3>
                            <span className="text-sm font-extrabold text-teal-700 tabular-nums shrink-0">
                              From ${product.Base_Price.toFixed(2)}
                            </span>
                          </div>
                          {product.Description && (
                            <p className="text-xs text-slate-500 mt-1 mb-0 line-clamp-2">
                              {product.Description}
                            </p>
                          )}

                          {/* Variant Tags */}
                          <div className="flex flex-wrap gap-1 mt-2.5">
                            {product.variants.slice(0, 3).map((v) => (
                              <span
                                key={v.id}
                                className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-semibold text-slate-600"
                              >
                                {v.label} • ${v.price}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">
                            Lab cost: ${product.labCost.toFixed(2)}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                            <TrendingUp size={12} /> +${profit.toFixed(2)} ({marginPct}% margin)
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* ORDERS TAB */}
      {activeTab === "orders" && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="crm-card border-dashed border-2 border-slate-300 bg-slate-50/60 p-12 text-center">
              <Truck size={36} className="mx-auto mb-3 text-slate-300" />
              <h3 className="text-base font-extrabold text-slate-900 mb-1">
                No print orders yet
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                When clients check out from any gallery&apos;s Print Store, their print items, photo filenames, and shipping details will appear here automatically.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <article key={order.orderId} className="crm-card p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-xs font-mono font-extrabold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                        {order.orderId}
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 m-0">
                        {order.clientName}
                      </h3>
                      <span className="text-xs text-slate-500">
                        {order.clientEmail}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 m-0">
                      Gallery:{" "}
                      <strong className="text-slate-700">
                        {order.galleryTitle || order.gallerySlug || "Client Gallery"}
                      </strong>{" "}
                      • Ship to: {order.shippingAddress}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="text-lg font-extrabold text-slate-900 tabular-nums mr-1">
                      ${order.totalAmount.toFixed(2)}
                    </span>
                    <select
                      aria-label={`Fulfillment status for ${order.orderId}`}
                      disabled={updatingOrderId === order.orderId}
                      value={order.status}
                      onChange={(e) =>
                        handleUpdateOrder(
                          order.orderId,
                          e.target.value as StoreOrderRecord["status"]
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    {!order.prodigiOrderId ? (
                      <button
                        type="button"
                        disabled={updatingOrderId === order.orderId}
                        onClick={() => handleProdigiOrderAction(order.orderId, "fulfill_prodigi")}
                        className="px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Truck size={13} /> Send to Lab
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={updatingOrderId === order.orderId}
                        onClick={() => handleProdigiOrderAction(order.orderId, "sync_prodigi")}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Truck size={13} /> Sync Tracking
                      </button>
                    )}
                  </div>
                </div>

                {(order.prodigiOrderId || order.trackingNumber) && (
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
                    {order.prodigiOrderId && (
                      <span>
                        Lab Order: <strong className="font-mono text-slate-700">{order.prodigiOrderId}</strong>
                      </span>
                    )}
                    {order.trackingNumber && (
                      <span>
                        Tracking:{" "}
                        {order.trackingUrl ? (
                          <a href={order.trackingUrl} target="_blank" rel="noreferrer" className="text-teal-700 underline font-semibold">
                            {order.trackingNumber}
                          </a>
                        ) : (
                          <strong className="font-mono text-slate-700">{order.trackingNumber}</strong>
                        )}
                      </span>
                    )}
                  </div>
                )}

                {/* Ordered Print Items */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100">
                  {order.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80"
                    >
                      {item.photoUrl && (
                        <img
                          src={item.photoUrl}
                          alt=""
                          className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {item.quantity}× {item.productName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {item.variantLabel}
                          {item.photoFileName ? ` • ${item.photoFileName}` : ""}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-700 tabular-nums shrink-0">
                        ${(item.unitPrice * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* LAB & PROMOTIONS TAB */}
      {activeTab === "lab" && <StoreLabSettingsPanel onToast={showToast} />}

      {/* Product Editor Modal with Variants, Margin Calculator & Mockup Preview */}
      {isModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? "Edit Product" : "New Product"}
          onClick={() => setIsModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[760px] w-full p-0 overflow-hidden flex flex-col max-h-[90dvh]"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 m-0">
                {editingId ? "Edit Print Product" : "New Print Product"}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-[1fr_240px] gap-6"
            >
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Product Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Fine Art Framed Print"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Category *
                    </label>
                    <select
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value);
                        if (!editingId) {
                          setVariants(
                            defaultVariantsForCategory(
                              e.target.value,
                              parseFloat(basePrice) || 35
                            )
                          );
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                    >
                      {STORE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Price + Lab Cost + Live Profit Margin */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Base Price ($)
                    </label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Lab Cost ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={labCost}
                      onChange={(e) => setLabCost(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-center">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      Net Profit
                    </div>
                    <div className="text-sm font-extrabold text-emerald-800 tabular-nums">
                      ${modalMargin.profit.toFixed(2)} ({modalMargin.marginPct}%)
                    </div>
                  </div>
                </div>

                {/* Size & Price Variants */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Sizes &amp; Variants
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setVariants((prev) => [
                          ...prev,
                          {
                            id: `v-${Date.now()}`,
                            label: "New Size",
                            price: parseFloat(basePrice) || 35,
                            labCost: parseFloat(labCost) || 10,
                          },
                        ])
                      }
                      className="text-xs font-bold text-teal-700 hover:underline cursor-pointer"
                    >
                      + Add Size
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {variants.map((v, idx) => (
                      <div key={v.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={v.label}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item
                              )
                            )
                          }
                          placeholder='8×10" Print'
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          value={v.price}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, price: parseFloat(e.target.value) || 0 }
                                  : item
                              )
                            )
                          }
                          aria-label="Variant price"
                          className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setVariants((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove variant"
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Paper stock, frame material, or archival details…"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                    Frame / Mockup Image URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://…"
                      className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                    <label className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadFiles(e.target.files)}
                        className="hidden"
                        disabled={isUploading}
                      />
                      <UploadCloud size={14} />
                      {isUploading ? "…" : "Upload"}
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="btn btn-outline !py-2 !px-4 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="btn btn-primary !py-2 !px-4 text-xs"
                  >
                    {isSaving ? "Saving…" : "Save Product"}
                  </button>
                </div>
              </div>

              {/* Right Column: Live Mockup Preview */}
              <div className="space-y-2">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Storefront Preview
                </span>
                <div className="aspect-[4/5] rounded-xl bg-slate-100 border border-slate-200 p-3 flex items-center justify-center overflow-hidden">
                  <DynamicMockup
                    frameUrl={imageUrl || undefined}
                    productName={name || "Product Preview"}
                    insetTopBottom={category === "Prints" ? "0%" : "12%"}
                    insetLeftRight={category === "Prints" ? "0%" : "12%"}
                  />
                </div>
                <p className="text-[11px] text-slate-400 text-center m-0">
                  Client gallery photos automatically render inside this mockup.
                </p>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2">
          <Check size={14} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
