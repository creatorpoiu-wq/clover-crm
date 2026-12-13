export interface StoreVariant {
  id: string;
  label: string;
  price: number;
  labCost: number;
}

export interface ParsedStoreProduct {
  Product_ID: number | string;
  Name: string;
  Category: string;
  Base_Price: number;
  Image_Url?: string | null;
  Description: string;
  labCost: number;
  variants: StoreVariant[];
}

export interface StoreOrderItem {
  productId: number | string;
  productName: string;
  category: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  photoId?: number | null;
  photoUrl?: string | null;
  photoFileName?: string | null;
}

export interface StoreOrderRecord {
  orderId: string;
  source: "table" | "invoice";
  gallerySlug?: string | null;
  galleryTitle?: string | null;
  clientName: string;
  clientEmail: string;
  shippingAddress: string;
  notes?: string;
  status: "Pending" | "Paid" | "In Production" | "Shipped" | "Delivered";
  trackingNumber?: string;
  prodigiOrderId?: string;
  trackingUrl?: string;
  totalAmount: number;
  items: StoreOrderItem[];
  createdAt: string;
}

export const STORE_CATEGORIES = [
  "Prints",
  "Wall Art",
  "Cards",
  "Albums & Books",
] as const;

export const ORDER_STATUSES: StoreOrderRecord["status"][] = [
  "Pending",
  "Paid",
  "In Production",
  "Shipped",
  "Delivered",
];

const META_DELIMITER = "\n<!--CLOVER_STORE_META:";
const META_END = "-->";

export function defaultVariantsForCategory(
  category: string,
  basePrice: number
): StoreVariant[] {
  const base = Math.max(1, Number(basePrice) || 25);
  if (category === "Wall Art") {
    return [
      { id: "16x24", label: '16×24" Framed', price: base, labCost: Math.round(base * 0.35) },
      { id: "20x30", label: '20×30" Framed', price: Math.round(base * 1.45), labCost: Math.round(base * 0.5) },
      { id: "24x36", label: '24×36" Statement', price: Math.round(base * 1.9), labCost: Math.round(base * 0.65) },
    ];
  }
  if (category === "Albums & Books") {
    return [
      { id: "8x8", label: '8×8" Linen Album', price: base, labCost: Math.round(base * 0.32) },
      { id: "10x10", label: '10×10" Heirloom Album', price: Math.round(base * 1.4), labCost: Math.round(base * 0.45) },
      { id: "12x12", label: '12×12" Signature Album', price: Math.round(base * 1.85), labCost: Math.round(base * 0.58) },
    ];
  }
  if (category === "Cards") {
    return [
      { id: "25pack", label: "Set of 25 Cards", price: base, labCost: Math.round(base * 0.3) },
      { id: "50pack", label: "Set of 50 Cards", price: Math.round(base * 1.7), labCost: Math.round(base * 0.5) },
      { id: "100pack", label: "Set of 100 Cards", price: Math.round(base * 3.0), labCost: Math.round(base * 0.85) },
    ];
  }
  return [
    { id: "5x7", label: '5×7" Fine Art Print', price: base, labCost: Math.round(base * 0.25) },
    { id: "8x10", label: '8×10" Fine Art Print', price: Math.round(base * 1.5), labCost: Math.round(base * 0.35) },
    { id: "11x14", label: '11×14" Fine Art Print', price: Math.round(base * 2.2), labCost: Math.round(base * 0.5) },
    { id: "16x20", label: '16×20" Fine Art Print', price: Math.round(base * 3.4), labCost: Math.round(base * 0.75) },
  ];
}

export function parseStoreProduct(raw: any): ParsedStoreProduct {
  const rawDesc = typeof raw.Description === "string" ? raw.Description : "";
  let visibleDesc = rawDesc;
  let meta: { labCost?: number; variants?: StoreVariant[] } = {};

  const idx = rawDesc.indexOf(META_DELIMITER);
  if (idx !== -1) {
    visibleDesc = rawDesc.slice(0, idx).trim();
    const jsonPart = rawDesc
      .slice(idx + META_DELIMITER.length)
      .replace(new RegExp(`${META_END}\\s*$`), "");
    try {
      meta = JSON.parse(jsonPart);
    } catch {
      meta = {};
    }
  }

  const basePrice = Number(raw.Base_Price) || 0;
  const variants =
    Array.isArray(raw.Variants) && raw.Variants.length > 0
      ? raw.Variants
      : Array.isArray(meta.variants) && meta.variants.length > 0
        ? meta.variants
        : defaultVariantsForCategory(raw.Category || "Prints", basePrice);

  const labCost =
    typeof raw.Lab_Cost === "number"
      ? raw.Lab_Cost
      : typeof meta.labCost === "number"
        ? meta.labCost
        : variants[0]?.labCost ?? Math.round(basePrice * 0.3);

  return {
    Product_ID: raw.Product_ID,
    Name: raw.Name || "Print Product",
    Category: raw.Category || "Prints",
    Base_Price: basePrice,
    Image_Url: raw.Image_Url || null,
    Description: visibleDesc,
    labCost,
    variants,
  };
}

export function encodeStoreDescriptionWithMeta(
  visibleDescription: string,
  labCost: number,
  variants: StoreVariant[]
): string {
  const cleanDesc = visibleDescription.trim();
  const payload = JSON.stringify({ labCost, variants });
  return `${cleanDesc}${META_DELIMITER}${payload}${META_END}`;
}

export function computeProfitMargin(price: number, labCost: number): {
  profit: number;
  marginPct: number;
} {
  const p = Number(price) || 0;
  const c = Number(labCost) || 0;
  const profit = p - c;
  const marginPct = p > 0 ? Math.round((profit / p) * 100) : 0;
  return { profit, marginPct };
}

export const STARTER_PRINT_PRODUCTS = [
  {
    Name: "Museum Fine Art Print",
    Category: "Prints",
    Base_Price: 35,
    Description: "Archival cotton rag matte fine art print with rich tonal depth.",
    labCost: 9,
  },
  {
    Name: "Gallery Framed Wall Art",
    Category: "Wall Art",
    Base_Price: 195,
    Description: "Handcrafted solid wood frame with anti-glare museum glass and archival mat.",
    labCost: 68,
  },
  {
    Name: "Heirloom Linen Wedding Album",
    Category: "Albums & Books",
    Base_Price: 480,
    Description: "Lay-flat thick archival pages wrapped in European bookcloth linen.",
    labCost: 155,
  },
  {
    Name: "Thank You & Holiday Cards",
    Category: "Cards",
    Base_Price: 65,
    Description: "Press-printed heavyweight cotton cards with matching envelopes.",
    labCost: 20,
  },
];
