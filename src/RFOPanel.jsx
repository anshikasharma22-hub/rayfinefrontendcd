import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";

// ── Config ────────────────────────────────────
const SUPABASE_URL = "https://ajqqaeejotlghgilgajy.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFqcXFhZWVqb3RsZ2hnaWxnYWp5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwNjU2MTUsImV4cCI6MjA5NTY0MTYxNX0.fZ1MmCpMiQnwu7HsaK3zP4HXjxrLK6JseEZSUvIkreY";
const SUPABASE_TABLE = "rayfinedatabase";

const PRODUCT_COLUMNS = [
  "name",
  "price",
  "original_price",
  "image",
  "image2",
  "image3",
  "image4",
  "image5",
  "image6",
  "image7",
  "image8",
  "image9",
  "image10",

  "description",
  "category",
  "in_stock",
  "stock",
 "variant_stock",
  "variants",

  "variation1_type",
  "variation1_name",
  "variation1_values",

  "variation2_type",
  "variation2_name",
  "variation2_values",
  "variant_sku",

  "material",
  "occasion",

  "tags",
  "taxonomy_id",
  "section",
  "state",
  "who_made",
  "when_made",
  "video",

  "is_bestseller",
  "is_trending",
  "is_new",
  "is_visible",

  "sku",
  "exclude_from_meta"
];
function sanitizeProduct(p) {
  const out = {};
  for (const k of PRODUCT_COLUMNS) { if (p[k] !== undefined) out[k] = p[k]; }
  return out;
}

// ── Gallery image helpers ──────────────────────
const IMAGE_KEYS = ["image", "image2", "image3", "image4", "image5", "image6", "image7", "image8", "image9", "image10"];

function getGalleryUrls(obj) {
  return IMAGE_KEYS.map(k => (obj?.[k] || "").trim()).filter(Boolean);
}
function gallerySlotsFromUrls(urls) {
  const slots = {};
  IMAGE_KEYS.forEach((k, i) => { slots[k] = (urls[i] || "").trim(); });
  return slots;
}

function toDbRow(p) {
  let originalPrice = p.originalPrice ?? null;
  if (p.onSale && !originalPrice && p.price)
    originalPrice = Math.round(p.price * 1.25);
  if (!p.onSale) originalPrice = p.originalPrice || null;

  return sanitizeProduct({
    name: p.name,
    price: p.price,
    original_price: originalPrice,
    ...gallerySlotsFromUrls(getGalleryUrls(p)),

    description: p.description,
    category: p.category,

    in_stock: p.inStock,
    stock: Math.max(0, p.stock || 0),
 variant_stock: JSON.stringify(p.variantStock || {}),
    variant_sku: JSON.stringify(p.variantSku || {}),
    sku: p.sku || "",

    variants: Array.isArray(p.variants)
      ? p.variants.join(", ")
      : (p.variants || ""),

    material: p.material || "",
    occasion: p.occasion || "",
    tags: p.tags || "",

    variation1_type: p.variation1_type || "",
    variation1_name: p.variation1_name || "",
    variation1_values: p.variation1_values || "",

    variation2_type: p.variation2_type || "",
    variation2_name: p.variation2_name || "",
    variation2_values: p.variation2_values || "",

    section: p.section || "",
    state: p.state || "",
    taxonomy_id: p.taxonomy_id || "",

    who_made: p.who_made || "",
    when_made: p.when_made || "",

    video: p.video || "",

    is_bestseller: !!p.isBestseller,
    is_trending: !!p.isTrending,
    is_new: !!p.isNew,
    is_visible: p.isVisible !== false,

    exclude_from_meta: !!p.excludeFromMeta,
  });
}

function fromDbRow(r) {
  const stockVal = r.stock || 0;

  return {
    ...r,

    id: r.id,

    sku: r.sku || "",
    originalPrice: r.original_price,

    image: r.image || "",
    image2: r.image2 || "",
    image3: r.image3 || "",
    image4: r.image4 || "",
    image5: r.image5 || "",
    image6: r.image6 || "",
    image7: r.image7 || "",
    image8: r.image8 || "",
    image9: r.image9 || "",
    image10: r.image10 || "",

    tags: r.tags || "",

    variation1_type: r.variation1_type || "",
    variation1_name: r.variation1_name || "",
    variation1_values: r.variation1_values || "",

    variation2_type: r.variation2_type || "",
    variation2_name: r.variation2_name || "",
    variation2_values: r.variation2_values || "",

    section: r.section || "",
    state: r.state || "",
    taxonomy_id: r.taxonomy_id || "",

    who_made: r.who_made || "",
    when_made: r.when_made || "",

    video: r.video || "",

    inStock: r.in_stock && stockVal > 0,
    stock: stockVal,
variantStock: parseVariantStock(r.variant_stock),

variantSku: parseVariantStock(r.variant_sku),
    
    isBestseller: !!r.is_bestseller,
    isTrending: !!r.is_trending,
    isNew: !!r.is_new,
    isVisible: r.is_visible !== false,

    onSale: !!r.original_price,

    excludeFromMeta: !!r.exclude_from_meta,
  };
}

const USD_TO_INR_DEFAULT = 83.5;
const API = "https://rayfinesite-3.onrender.com/api";
const ADMIN_PASSWORD = "rayfine@20";
// NOTE: this is a client-side-only gate (visible in bundled JS, bypassable via
// devtools). It keeps casual visitors out but is NOT real access control.
// Real protection needs Supabase Auth (or another server-side check) — flag
// this to the client as a follow-up, don't rely on it for sensitive data.

async function supabaseQuery(path, method = "GET", body = null) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: method === "POST" ? "return=representation" : method === "PATCH" ? "return=representation" : "",
    },
    body: body ? JSON.stringify(body) : null,
  });
  if (!res.ok) {
    const e = await res.text();
    throw new Error(e || `HTTP ${res.status}`);
  }
  const text = await res.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch { return null; }
}

// Fetches every row for a query, paging past PostgREST's default row cap
// (commonly 1000) instead of silently truncating large catalogs.
async function supabaseQueryAll(path, pageSize = 1000) {
  let all = [];
  let offset = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const sep = path.includes("?") ? "&" : "?";
    const page = await supabaseQuery(`${path}${sep}limit=${pageSize}&offset=${offset}`);
    const rows = Array.isArray(page) ? page : [];
    all = all.concat(rows);
    if (rows.length < pageSize) break;
    offset += pageSize;
  }
  return all;
}

// Upsert a row into a Supabase table using an on-conflict key, so tile settings
// (image / visibility) actually persist instead of living only in local state.
async function supabaseUpsert(table, rows, onConflictCols) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?on_conflict=${onConflictCols}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    const e = await res.text();
    throw new Error(e || `HTTP ${res.status}`);
  }
  const text = await res.text();
  if (!text) return null;
  try { return JSON.parse(text); } catch { return null; }
}
function sanitizeImageUrl(url) {
  if (!url) return url;
  if (url.startsWith("data:")) return url;
  return url.replace(/^http:\/\//i, "https://").split(",")[0].trim();
}
function formatINR(n) {
  return "₹" + Number(n || 0).toLocaleString("en-IN");
}
function parseVariantStock(v) {
  if (!v) return {};
  if (typeof v === "object") return v;
  try { const parsed = JSON.parse(v); return parsed && typeof parsed === "object" ? parsed : {}; }
  catch { return {}; }
}
function sumVariantStock(vs) {
  return Object.values(vs || {}).reduce((s, n) => s + (Number(n) || 0), 0);
}
const CATEGORIES = ["Earring", "Necklace", "Anklet", "Gemstone Charm", "Bangles", "Bracelet", "Pendants", "Ring", "Nose Ring", "Temple Accessories"];
const OCCASIONS = ["Festive", "Gifting", "Bridal", "Everyday", "Vacation", "Party", "Traditional","Deity"];

const CAT_COLORS = {
  Earring: "#d4a574", Necklace: "#b07a5a", Bangles: "#c4956a", Bracelet: "#8fac88",
  Ring: "#9b8bb5", Anklet: "#7fb3c8", Pendants: "#c47a8a", "Gemstone Charm": "#6bb5a0",
  "Nose Ring": "#d19a9a", "Temple Accessories": "#c4a574",
};
// ── NAV ────────────────────────────────────────
const NAV = [
  { id: "dashboard", icon: "◈", label: "Dashboard" },
  { id: "products", icon: "✦", label: "Products" },
  { id: "add", icon: "＋", label: "Add Product" },
  { id: "bulk", icon: "⊞", label: "Bulk Upload" },
  { id: "sku-import", icon: "🔖", label: "Import SKUs" },
  { id: "title-cleanup", icon: "🧹", label: "Clean Titles" },
  { id: "hero", icon: "🖼", label: "Hero Banner" },
  { id: "coupons", icon: "🏷", label: "Coupons" },
  { id: "occasions", icon: "✿", label: "Shop by Occasion" },
  { id: "categories", icon: "◉", label: "Shop by Category" },
  { id: "orders", icon: "◻", label: "Orders" },
  { id: "tracking", icon: "◎", label: "Order Tracking" },
  { id: "meta", icon: "📡", label: "Meta Feed" },
];
const TAG_TO_CATEGORY = {
  earring: "Earring", jhumka: "Earring", stud_earring: "Earring", dangle_earring: "Earring", ear_stud: "Earring", hoop: "Earring", chandbali: "Earring",
  necklace: "Necklace", choker: "Necklace", locket: "Necklace", pendant: "Pendants", pendent: "Pendants", haar: "Necklace",
  anklet: "Anklet", payal: "Anklet",
  bangle: "Bangles", bangle_set: "Bangles", kangan: "Bangles",
  bracelet: "Bracelet", kada: "Bracelet",
  ring: "Ring", adjustable_ring: "Ring",
  gemstone: "Gemstone Charm", charm: "Gemstone Charm",
};

const TAG_TO_OCCASION = {
  bridal: "Bridal", wedding: "Bridal", bride: "Bridal",
  festive: "Festive", diwali: "Festive", navratri: "Festive", eid: "Festive", festival: "Festive",
  gift: "Gifting", gifting: "Gifting", gift_for_her: "Gifting", return_gift: "Gifting",
  party: "Party", party_wear: "Party",
  everyday: "Everyday", daily_wear: "Everyday", office: "Everyday",
  vacation: "Vacation", travel: "Vacation", boho: "Vacation",
  traditional: "Traditional", ethnic: "Traditional", saree: "Traditional",
  deity:"Deity",
};

const BESTSELLER_TAGS = ["bestseller", "best_seller", "popular", "top_seller", "most_loved"];
const TRENDING_TAGS = ["trending", "new_arrival", "new_launch", "viral", "hot"];
const NEW_TAGS = ["new", "new_arrival", "new_launch", "just_arrived", "newly_listed"];

function detectFromTags(tagsStr = "") {
  const tags = tagsStr.toLowerCase().replace(/\s/g, "_").split(",").map(t => t.trim());
  let category = "", occasion = "", isBestseller = false, isTrending = false, isNew = false;
  for (const tag of tags) {
    if (!category) for (const [k, v] of Object.entries(TAG_TO_CATEGORY)) { if (tag.includes(k)) { category = v; break; } }
    if (!occasion) for (const [k, v] of Object.entries(TAG_TO_OCCASION)) { if (tag.includes(k)) { occasion = v; break; } }
    if (!isBestseller && BESTSELLER_TAGS.some(k => tag.includes(k))) isBestseller = true;
    if (!isTrending && TRENDING_TAGS.some(k => tag.includes(k))) isTrending = true;
    if (!isNew && NEW_TAGS.some(k => tag.includes(k))) isNew = true;
  }
  return { category, occasion, isBestseller, isTrending, isNew };
}

function guessCategoryFromTitle(title = "") {
  const t = title.toLowerCase();
  if (t.includes("earring") || t.includes("jhumka") || t.includes("stud") || t.includes("chandbali")) return "Earring";
  if (t.includes("necklace") || t.includes("haar") || t.includes("choker")) return "Necklace";
  if (t.includes("bracelet") || t.includes("kada")) return "Bracelet";
  if (t.includes("bangle")) return "Bangles";
  if (t.includes("ring") && !t.includes("nose")) return "Ring";
  if (t.includes("anklet") || t.includes("payal")) return "Anklet";
  if (t.includes("pendant") || t.includes("pendent") || t.includes("locket")) return "Pendants";
  
  if (t.includes("temple") || t.includes("mukut") || t.includes("deity")) return "Temple Accessories";
  return "";
}


function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQ = false;
  const t = text.replace(/\r\n/g, "\n");
  for (let i = 0; i < t.length; i++) {
    const ch = t[i], next = t[i + 1];
    if (inQ) {
      if (ch === '"' && next === '"') { field += '"'; i++; }
      else if (ch === '"') { inQ = false; }
      else field += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else field += ch;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  const filtered = rows.filter(r => r.some(c => c.trim() !== ""));
  if (!filtered.length) return { headers: [], rows: [] };
  const headers = filtered[0].map(h => h.trim());
  const dataRows = filtered.slice(1).map(r => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (r[idx] ?? "").trim(); });
    return obj;
  });
  return { headers, rows: dataRows };
}

const PRODUCT_FIELDS = [
  { key: "name", label: "Product Name", required: true, type: "text" },
  { key: "description", label: "Description", required: false, type: "text" },
  { key: "price", label: "Price", required: true, type: "number" },
  { key: "originalPrice", label: "Original Price", required: false, type: "number" },
  { key: "stock", label: "Stock / Quantity", required: false, type: "number" },

  { key: "category", label: "Category", required: false, type: "category" },
  { key: "occasion", label: "Occasion", required: false, type: "occasion" },
  { key: "material", label: "Material", required: false, type: "text" },

  { key: "image", label: "Image URL", required: false, type: "text" },
  { key: "image2", label: "Image 2", required: false, type: "text" },
  { key: "image3", label: "Image 3", required: false, type: "text" },
  { key: "image4", label: "Image 4", required: false, type: "text" },
  { key: "image5", label: "Image 5", required: false, type: "text" },
  { key: "image6", label: "Image 6", required: false, type: "text" },
  { key: "image7", label: "Image 7", required: false, type: "text" },
  { key: "image8", label: "Image 8", required: false, type: "text" },
  { key: "image9", label: "Image 9", required: false, type: "text" },
  { key: "image10", label: "Image 10", required: false, type: "text" },

  { key: "sku", label: "SKU", required: false, type: "text" },
  { key: "tags", label: "Tags", required: false, type: "text" },

  { key: "variation1_type", label: "Variation 1 Type", required: false, type: "text" },
  { key: "variation1_name", label: "Variation 1 Name", required: false, type: "text" },
  { key: "variation1_values", label: "Variation 1 Values", required: false, type: "text" },

  { key: "variation2_type", label: "Variation 2 Type", required: false, type: "text" },
  { key: "variation2_name", label: "Variation 2 Name", required: false, type: "text" },
  { key: "variation2_values", label: "Variation 2 Values", required: false, type: "text" },

  { key: "taxonomy_id", label: "Taxonomy ID", required: false, type: "text" },
  { key: "section", label: "Section", required: false, type: "text" },
  { key: "state", label: "State", required: false, type: "text" },

  { key: "who_made", label: "Who Made", required: false, type: "text" },
  { key: "when_made", label: "When Made", required: false, type: "text" },

  { key: "video", label: "Video", required: false, type: "text" },
];

function autoMapHeaders(headers) {
  const map = {};
  const norm = h => h.toLowerCase().replace(/[^a-z0-9]/g, "");

  const aliases = {
    name: ["title", "name", "productname", "itemname"],
    description: ["description", "desc"],
    price: ["price", "amount", "cost"],
    originalPrice: ["originalprice", "compareatprice", "mrp", "listprice"],
    stock: ["quantity", "qty", "stock", "inventory", "available"],

    category: ["category", "type", "producttype"],
    occasion: ["occasion"],
    material: ["materials", "material"],

    image: ["image1", "image", "imageurl", "mainimage", "photo"],
    image2: ["image2"],
    image3: ["image3"],
    image4: ["image4"],
    image5: ["image5"],
    image6: ["image6"],
    image7: ["image7"],
    image8: ["image8"],
    image9: ["image9"],
    image10: ["image10"],

    sku: ["sku", "skucode", "productcode", "itemcode"],
    tags: ["tags", "tag", "keywords"],

    variation1_type: ["variation1type"],
    variation1_name: ["variation1name"],
    variation1_values: ["variation1values"],

    variation2_type: ["variation2type"],
    variation2_name: ["variation2name"],
    variation2_values: ["variation2values"],

    who_made: ["whomade"],
    when_made: ["whenmade"],
    section: ["section"],
    state: ["state"],
    taxonomy_id: ["taxonomyid"],
    video: ["video"]
  };

  for (const field of PRODUCT_FIELDS) {
    const opts = aliases[field.key] || [field.key];
    const found = headers.find(h => opts.includes(norm(h)));
    map[field.key] = found || "";
  }

  return map;
}
function isUSDPriceCSV(headers) {
  return headers.some(h => /currency/i.test(h)) || headers.some(h => /^TITLE$/i.test(h));
}

// Auto-generate a readable SKU from category + a short random suffix,
// e.g. "EAR-4F82". Used as a starting suggestion — always editable.
const SKU_PREFIX = {
  Earring: "EAR", Necklace: "NCK", Anklet: "ANK", "Gemstone Charm": "GEM",
  Bangles: "BNG", Bracelet: "BRC", Pendants: "PND", Ring: "RNG",
  "Nose Ring": "NSR", "Temple Accessories": "TMP",
};
function generateSKU(category) {
  const prefix = SKU_PREFIX[category] || "RFO";
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${suffix}`;
}

function Toast({ msg, type, onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 3200); return () => clearTimeout(t); }, [onDone]);
  return (
    <div style={{ position: "fixed", bottom: 24, right: 24, left: 24, maxWidth: 360, margin: "0 auto", zIndex: 99999, background: type === "error" ? "#3d1515" : "#1a2e1a", color: "#f5f0eb", padding: "14px 18px", borderRadius: 12, fontSize: 13, fontWeight: 500, boxShadow: "0 8px 32px rgba(0,0,0,0.5)", display: "flex", alignItems: "center", gap: 10, fontFamily: "'DM Sans',sans-serif", borderLeft: `3px solid ${type === "error" ? "#e07070" : "#7dba7d"}`, animation: "slideUp .3s ease" }}>
      <span style={{ fontSize: 15 }}>{type === "error" ? "✕" : "✓"}</span>{msg}
    </div>
  );
}

// ── DATE RANGE HELPERS (for Revenue dashboard) ─
const DATE_RANGES = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "Last 7 Days" },
  { key: "mtd", label: "Month to Date" },
  { key: "custom", label: "Custom" },
];

function rangeToDates(rangeKey, customFrom, customTo) {
  const now = new Date();
  const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  let from, to;
  if (rangeKey === "today") { from = startOfDay(now); to = now; }
  else if (rangeKey === "yesterday") {
    const y = new Date(now); y.setDate(y.getDate() - 1);
    from = startOfDay(y); to = startOfDay(now);
  } else if (rangeKey === "7d") {
    from = new Date(now); from.setDate(from.getDate() - 7); to = now;
  } else if (rangeKey === "mtd") {
    from = new Date(now.getFullYear(), now.getMonth(), 1); to = now;
  } else {
    from = customFrom ? new Date(customFrom) : startOfDay(now);
    to = customTo ? new Date(customTo) : now;
  }
  return { from, to };
}

// ── REVENUE / FINANCE DASHBOARD ────────────────
// Reads from an `orders` table. Expects (all optional/defensive):
//   amount, status, payment_status, payment_method, discount_amount,
//   refund_amount, created_at
function RevenueMetrics({ showToast }) {
  const [range, setRange] = useState("7d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const { from, to } = useMemo(() => rangeToDates(range, customFrom, customTo), [range, customFrom, customTo]);

  useEffect(() => {
    setLoading(true);
    supabaseQuery(
      `orders?select=*&created_at=gte.${from.toISOString()}&created_at=lte.${to.toISOString()}`
    )
      .then(data => { setOrders(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(err => { setOrders([]); setLoading(false); showToast?.("Could not load orders for revenue: " + err.message, "error"); });
  }, [from, to, showToast]);

  const completed = orders.filter(o => o.status !== "cancelled" && o.payment_status !== "failed");
  const grossRevenue = completed.reduce((s, o) => s + (Number(o.amount) || 0), 0);
  const refunds = completed.reduce((s, o) => s + (Number(o.refund_amount) || 0), 0);
  const discounts = completed.reduce((s, o) => s + (Number(o.discount_amount) || 0), 0);
  const cancelledAmount = orders.filter(o => o.status === "cancelled").reduce((s, o) => s + (Number(o.amount) || 0), 0);
  const netRevenue = grossRevenue - refunds - discounts;
  const orderCount = completed.length;
  const aov = orderCount ? netRevenue / orderCount : 0;

  const gatewayBreakdown = {};
  completed.forEach(o => {
    const g = o.payment_method || "Unknown";
    gatewayBreakdown[g] = (gatewayBreakdown[g] || 0) + (Number(o.amount) || 0);
  });

  const cardStyle = { background: "#fff", border: "1px solid #ede8e3", borderRadius: 14, padding: "18px" };
  const labelStyle = { fontSize: 11, color: "#b8a898", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.6px", marginBottom: 8, display: "block" };
  const valStyle = { fontSize: 26, fontFamily: "'Playfair Display',serif", color: "#2d2018", fontWeight: 400 };

  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap", alignItems: "center" }}>
        {DATE_RANGES.map(r => (
          <button key={r.key} onClick={() => setRange(r.key)}
            style={{ padding: "7px 14px", borderRadius: 20, border: "1px solid", cursor: "pointer", fontSize: 11, fontWeight: 600, fontFamily: "inherit", background: range === r.key ? "#2d2018" : "transparent", color: range === r.key ? "#fff" : "#8a7a6e", borderColor: range === r.key ? "#2d2018" : "#e8e0d8" }}>
            {r.label}
          </button>
        ))}
        {range === "custom" && (
          <>
            <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)}
              style={{ padding: "6px 10px", border: "1.5px solid #e8e0d8", borderRadius: 8, fontSize: 12 }} />
            <span style={{ color: "#c8b8a8", fontSize: 12 }}>to</span>
            <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)}
              style={{ padding: "6px 10px", border: "1.5px solid #e8e0d8", borderRadius: 8, fontSize: 12 }} />
          </>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 12 }} className="grid-4">
        <div style={cardStyle}>
          <span style={labelStyle}>Gross Revenue</span>
          <div style={valStyle}>{loading ? "…" : formatINR(grossRevenue)}</div>
        </div>
        <div style={cardStyle}>
          <span style={labelStyle}>Net Revenue</span>
          <div style={valStyle}>{loading ? "…" : formatINR(netRevenue)}</div>
          {!loading && (refunds > 0 || discounts > 0) && (
            <div style={{ fontSize: 10, color: "#c8b8a8", marginTop: 4 }}>
              −{formatINR(refunds)} refunds · −{formatINR(discounts)} discounts
            </div>
          )}
        </div>
        <div style={cardStyle}>
          <span style={labelStyle}>Completed Orders</span>
          <div style={valStyle}>{loading ? "…" : orderCount}</div>
          {!loading && cancelledAmount > 0 && (
            <div style={{ fontSize: 10, color: "#c8b8a8", marginTop: 4 }}>{formatINR(cancelledAmount)} cancelled (excluded)</div>
          )}
        </div>
        <div style={cardStyle}>
          <span style={labelStyle}>Avg. Order Value</span>
          <div style={valStyle}>{loading ? "…" : formatINR(Math.round(aov))}</div>
        </div>
      </div>

      <div style={cardStyle}>
        <span style={labelStyle}>Payment Gateway Breakdown</span>
        {loading ? <p style={{ color: "#c8b8a8", fontSize: 12 }}>Loading…</p>
          : Object.keys(gatewayBreakdown).length === 0 ? <p style={{ color: "#c8b8a8", fontSize: 12 }}>No orders in this range.</p>
          : (
            <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
              {Object.entries(gatewayBreakdown).map(([gateway, amt]) => (
                <div key={gateway}>
                  <div style={{ fontSize: 12, color: "#5a4a3e", fontWeight: 600 }}>{gateway}</div>
                  <div style={{ fontSize: 16, color: "#2d2018", fontFamily: "'Playfair Display',serif" }}>{formatINR(amt)}</div>
                  <div style={{ fontSize: 10, color: "#c8b8a8" }}>{Math.round((amt / (grossRevenue || 1)) * 100)}% of gross</div>
                </div>
              ))}
            </div>
          )}
      </div>
    </div>
  );
}

// ── META CATALOG & CAPI HEALTH PAGE ────────────
const META_CATALOG_FEED_URL = `${API}/catalog.xml`; // adjust to your real generated-feed route

function MetaCatalogPage({ products, setProducts, showToast }) {
  const [capiStatus, setCapiStatus] = useState(null);
  const [capiLoading, setCapiLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch(`${API}/capi-status`)
      .then(r => r.json())
      .then(data => { setCapiStatus(data); setCapiLoading(false); })
      .catch(() => { setCapiStatus(null); setCapiLoading(false); });
  }, []);

  const copyFeedUrl = () => {
    navigator.clipboard?.writeText(META_CATALOG_FEED_URL);
    showToast("Feed URL copied — paste into Meta Commerce Manager");
  };

  const toggleExclude = async (p) => {
    const next = !p.excludeFromMeta;
    try {
      await supabaseQuery(`${SUPABASE_TABLE}?id=eq.${p.id}`, "PATCH", { exclude_from_meta: next });
      setProducts(prev => prev.map(x => x.id === p.id ? { ...x, excludeFromMeta: next } : x));
      showToast(next ? "Excluded from Meta catalog" : "Included in Meta catalog");
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

  const filtered = products.filter(p => !search || p.name?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <div className="am-card" style={{ marginBottom: 16 }}>
        <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, fontWeight: 400, color: "#2d2018", marginBottom: 12 }}>Dynamic Product Feed</h3>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
          <input readOnly value={META_CATALOG_FEED_URL}
            style={{ flex: 1, padding: "10px 12px", border: "1.5px solid #e8e0d8", borderRadius: 8, fontSize: 12, fontFamily: "monospace", background: "#faf7f4", color: "#5a4a3e" }} />
          <button onClick={copyFeedUrl} className="am-btn-pri" style={{ padding: "10px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}>📋 Copy</button>
        </div>
        <p style={{ fontSize: 11, color: "#b8a898" }}>Paste this URL into Meta Commerce Manager → Catalog → Data Sources → Scheduled Feed.</p>
      </div>

      <div className="am-card" style={{ marginBottom: 16 }}>
        <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, fontWeight: 400, color: "#2d2018", marginBottom: 12 }}>Conversions API (CAPI) Health</h3>
        {capiLoading ? <p style={{ color: "#c8b8a8", fontSize: 12 }}>Checking…</p>
          : !capiStatus ? (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#c8b8a8" }} />
              <span style={{ fontSize: 13, color: "#8a7a6e" }}>Status unavailable — backend endpoint /api/capi-status not responding.</span>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: capiStatus.healthy ? "#7dba7d" : "#e07070" }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: "#2d2018" }}>
                CAPI Status: {capiStatus.healthy ? "Healthy" : "Degraded"} ({capiStatus.synced_pct ?? "—"}% synced)
              </span>
              {capiStatus.last_error && <span style={{ fontSize: 11, color: "#c44a4a" }}>Last error: {capiStatus.last_error}</span>}
            </div>
          )}
      </div>

      <div className="am-card table-wrap" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ padding: 14, borderBottom: "1px solid #ede8e3" }}>
          <input placeholder="Search products…" value={search} onChange={e => setSearch(e.target.value)}
            style={{ width: "100%", padding: "9px 12px", border: "1.5px solid #e8e0d8", borderRadius: 8, fontSize: 12 }} />
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr style={{ background: "#faf7f4" }}>
            {["Product", "In Stock", "Exclude from Meta"].map(h => (
              <th key={h} style={{ fontSize: 10, color: "#c8b8a8", fontWeight: 700, textAlign: "left", padding: "10px 14px", borderBottom: "1px solid #ede8e3", textTransform: "uppercase" }}>{h}</th>
            ))}
          </tr></thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p.id} style={{ borderBottom: "1px solid #f5f0ea" }}>
                <td style={{ padding: "10px 14px", fontSize: 13, color: "#2d2018" }}>{p.name}</td>
                <td style={{ padding: "10px 14px" }}>{p.inStock ? "Yes" : "No"}</td>
                <td style={{ padding: "10px 14px" }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                    <input type="checkbox" checked={!!p.excludeFromMeta} onChange={() => toggleExclude(p)} style={{ accentColor: "#d4a574", width: 16, height: 16 }} />
                    <span style={{ fontSize: 11, color: "#8a7a6e" }}>{p.excludeFromMeta ? "Excluded" : "Included"}</span>
                  </label>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── ORDER TRACKING PAGE ────────────────────────
function OrderTrackingPage({ showToast }) {
  const [orderId, setOrderId] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [trackingMode, setTrackingMode] = useState("search"); // "search" or "track"

  const [trackingForm, setTrackingForm] = useState({
    orderId: "",
    courierName: "",
    trackingNumber: "",
    estimatedDelivery: "",
    notifyCustomer: true,
  });

  useEffect(() => {
    supabaseQuery("orders?select=*&order=created_at.desc&limit=100")
      .then(data => { setOrders(Array.isArray(data) ? data : []); setLoadingOrders(false); })
      .catch(() => { setOrders([]); setLoadingOrders(false); });
  }, []);

  const STEPS = [
    { label: "Order Placed", icon: "🛍️" },
    { label: "Payment Confirmed", icon: "✅" },
    { label: "Packed & Dispatched", icon: "📦" },
    { label: "In Transit", icon: "🚚" },
    { label: "Out for Delivery", icon: "🏠" },
    { label: "Delivered", icon: "🎉" },
  ];

  const STATUS_STEP = { new: 1, processing: 2, shipped: 3, out_for_delivery: 4, delivered: 5, cancelled: -1 };

  const searchOrder = async () => {
    if (!orderId.trim() && !phone.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      let query = "orders?select=*";
      if (orderId.trim()) query += `&id=eq.${encodeURIComponent(orderId.trim())}`;
      else if (phone.trim()) query += `&phone=eq.${encodeURIComponent(phone.trim())}`;
      const data = await supabaseQuery(query);
      const list = Array.isArray(data) ? data : [];
      setResult({ found: list.length > 0, orders: list });
    } catch {
      setResult({ found: false, orders: [] });
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await supabaseQuery(`orders?id=eq.${id}`, "PATCH", { status });
      setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o));
      if (result?.orders) {
        setResult(prev => ({ ...prev, orders: prev.orders.map(o => o.id === id ? { ...o, status } : o) }));
      }
      showToast("Order status updated!");
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

  // Quick one-click action: marks the order shipped and, if courier +
  // tracking number are already on file, fires the same dispatch email
  // used by the manual "Add Tracking Info" flow.
  const markAsShipped = async (order) => {
    if (!order.courier_name || !order.tracking_number) {
      showToast("Add courier + tracking number before marking shipped", "error");
      return;
    }
    await updateStatus(order.id, "shipped");
    if (!order.customer_email) return;
    try {
      const emailRes = await fetch("https://rayfinesite-3.onrender.com/api/send-tracking-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: order.customer_email,
          orderId: order.id,
          courierName: order.courier_name,
          trackingNumber: order.tracking_number,
          estimatedDelivery: order.estimated_delivery,
          customerName: order.customer_name || order.customer,
        }),
      });
      showToast(emailRes.ok ? "✓ Marked shipped & customer notified" : "Marked shipped, but notification email failed", emailRes.ok ? "success" : "error");
    } catch {
      showToast("Marked shipped, but notification email failed", "error");
    }
  };

  const addTrackingInfo = async () => {
    if (!trackingForm.orderId.trim()) {
      showToast("Order ID required", "error");
      return;
    }
    if (!trackingForm.courierName.trim()) {
      showToast("Courier name required", "error");
      return;
    }
    if (!trackingForm.trackingNumber.trim()) {
      showToast("Tracking number required", "error");
      return;
    }

    try {
      await supabaseQuery(
        `orders?id=eq.${trackingForm.orderId}`,
        "PATCH",
        {
          courier_name: trackingForm.courierName,
          tracking_number: trackingForm.trackingNumber,
          estimated_delivery: trackingForm.estimatedDelivery,
        }
      );

      // Track whether the notification emails actually succeeded instead of
      // assuming success just because the fetch() call didn't throw.
      let warning = "";

      if (trackingForm.notifyCustomer) {
        const order = orders.find(o => o.id === trackingForm.orderId);
        if (order && order.customer_email) {
          try {
            const emailRes = await fetch("https://rayfinesite-3.onrender.com/api/send-tracking-email", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                email: order.customer_email,
                orderId: trackingForm.orderId,
                courierName: trackingForm.courierName,
                trackingNumber: trackingForm.trackingNumber,
                estimatedDelivery: trackingForm.estimatedDelivery,
                customerName: order.customer_name || order.customer,
              }),
            });
            if (!emailRes.ok) warning = " — customer email failed to send";
          } catch {
            warning = " — customer email failed to send";
          }
        }
      }

      try {
        const adminRes = await fetch("https://rayfinesite-3.onrender.com/api/send-admin-notification", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: "bhaveshgemsonline@gmail.com",
            orderId: trackingForm.orderId,
            courierName: trackingForm.courierName,
            trackingNumber: trackingForm.trackingNumber,
            estimatedDelivery: trackingForm.estimatedDelivery,
          }),
        });
        if (!adminRes.ok && !warning) warning = " — admin notification failed";
      } catch {
        if (!warning) warning = " — admin notification failed";
      }

      showToast(warning ? `✓ Tracking info saved${warning}` : "✓ Tracking info added & email sent!", warning ? "error" : "success");
      setTrackingForm({
        orderId: "",
        courierName: "",
        trackingNumber: "",
        estimatedDelivery: "",
        notifyCustomer: true,
      });
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

  const STATUS_COLORS = {
    new: { bg: "#e8f0fd", color: "#5a7fc4" },
    processing: { bg: "#fdf3e3", color: "#c47a2a" },
    shipped: { bg: "#e8f5e8", color: "#4a8f4a" },
    out_for_delivery: { bg: "#f0e8ff", color: "#7a4ab0" },
    delivered: { bg: "#d4edda", color: "#2a6a2a" },
    cancelled: { bg: "#fde8e8", color: "#c44a4a" },
  };

  const filteredOrders = orders.filter(o => statusFilter === "all" || o.status === statusFilter);

  const inp = {
    padding: "11px 14px", borderRadius: "8px", border: "1.5px solid var(--border-color, #e8e0d8)",
    fontSize: "13px", fontFamily: "'DM Sans',sans-serif", outline: "none",
    background: "#fff", color: "#2d2018", width: "100%", boxSizing: "border-box",
  };

  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <style>{`@keyframes fadeIn{from{opacity:0}to{opacity:1}}`}</style>

      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <button onClick={() => setTrackingMode("search")}
          style={{ padding: "10px 18px", borderRadius: 8, border: "none", background: trackingMode === "search" ? "linear-gradient(135deg,#d4a574,#b07a5a)" : "#f0ebe5", color: trackingMode === "search" ? "#fff" : "#8a7a6e", cursor: "pointer", fontFamily: "inherit", fontWeight: 600, fontSize: 12 }}>
          🔍 Search Orders
        </button>
        <button onClick={() => setTrackingMode("track")}
          style={{ padding: "10px 18px", borderRadius: 8, border: "none", background: trackingMode === "track" ? "linear-gradient(135deg,#d4a574,#b07a5a)" : "#f0ebe5", color: trackingMode === "track" ? "#fff" : "#8a7a6e", cursor: "pointer", fontFamily: "inherit", fontWeight: 600, fontSize: 12 }}>
          📦 Add Tracking Info
        </button>
      </div>

      {trackingMode === "search" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20 }}>
          <div style={{ background: "#fff", border: "1px solid #ede8e3", borderRadius: 14, padding: "24px" }}>
            <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, fontWeight: 400, color: "#2d2018", marginBottom: 4 }}>Track an Order</h3>
            <p style={{ fontSize: 12, color: "#b8a898", marginBottom: 16 }}>Search by Order ID or phone number</p>
            <div style={{ marginBottom: 10 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>Order ID</label>
              <input style={inp} placeholder="e.g. RFO-2024-1234" value={orderId}
                onChange={e => { setOrderId(e.target.value); setPhone(""); }}
                onKeyDown={e => e.key === "Enter" && searchOrder()} />
            </div>
            <div style={{ textAlign: "center", fontSize: 11, color: "#b8a898", letterSpacing: "1px", margin: "8px 0" }}>— OR —</div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>Phone Number</label>
              <input style={inp} placeholder="Registered phone" value={phone}
                onChange={e => { setPhone(e.target.value); setOrderId(""); }}
                onKeyDown={e => e.key === "Enter" && searchOrder()} />
            </div>
            <button onClick={searchOrder} disabled={loading}
              style={{ width: "100%", padding: "12px", background: loading ? "#c4a98a" : "linear-gradient(135deg,#d4a574,#b07a5a)", color: "#fff", border: "none", borderRadius: 8, fontSize: 12, fontWeight: 600, letterSpacing: "1px", cursor: loading ? "not-allowed" : "pointer", fontFamily: "inherit" }}>
              {loading ? "Searching…" : "Track Order →"}
            </button>

            {result && !result.found && (
              <div style={{ marginTop: 14, background: "#fff8f5", border: "1px solid #f0ddd0", borderRadius: 10, padding: "16px", textAlign: "center" }}>
                <p style={{ fontWeight: 600, color: "#2d2018", marginBottom: 4 }}>Order not found</p>
                <p style={{ fontSize: 12, color: "#b8a898" }}>Check the ID or contact support.</p>
              </div>
            )}

            {result?.found && result.orders.map(order => {
              const step = STATUS_STEP[order.status] ?? 0;
              const sc = STATUS_COLORS[order.status] || STATUS_COLORS.new;
              return (
                <div key={order.id} style={{ marginTop: 14, background: "#fdf8f4", border: "1px solid #ede8e3", borderRadius: 10, padding: "16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                    <div>
                      <p style={{ fontWeight: 700, color: "#2d2018", fontSize: 14 }}>{order.id}</p>
                      <p style={{ fontSize: 12, color: "#b8a898" }}>{order.customer_name || order.customer} · {order.city}</p>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 20, background: sc.bg, color: sc.color }}>
                      {order.status}
                    </span>
                  </div>

                  {order.status !== "cancelled" ? (
                    <div style={{ position: "relative", paddingLeft: 28 }}>
                      <div style={{ position: "absolute", left: 11, top: 8, bottom: 8, width: 2, background: "#e8e0d8", borderRadius: 2 }} />
                      {STEPS.map((s, i) => {
                        const done = i < step;
                        const active = i === step;
                        return (
                          <div key={i} style={{ position: "relative", paddingBottom: i < STEPS.length - 1 ? 12 : 0, display: "flex", alignItems: "flex-start", gap: 10 }}>
                            <div style={{ position: "absolute", left: -28, top: 0, width: 22, height: 22, borderRadius: "50%", background: done ? "#7dba7d" : active ? "#d4a574" : "#e8e0d8", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, zIndex: 1 }}>
                              {done ? "✓" : s.icon}
                            </div>
                            <div>
                              <p style={{ fontSize: 12, fontWeight: active ? 700 : 400, color: done || active ? "#2d2018" : "#c8b8a8" }}>{s.label}</p>
                              {active && <p style={{ fontSize: 11, color: "#d4a574" }}>Current stage</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p style={{ fontSize: 12, color: "#c44a4a", fontWeight: 600, textAlign: "center", padding: "8px 0" }}>✕ This order was cancelled</p>
                  )}

                  {order.courier_name && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #e8e0d8", background: "#f9f6f2", borderRadius: 8, padding: "10px 12px" }}>
                      <p style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", marginBottom: 6 }}>📦 TRACKING INFO</p>
                      <p style={{ fontSize: 12, color: "#2d2018", marginBottom: 4 }}><strong>Courier:</strong> {order.courier_name}</p>
                      <p style={{ fontSize: 12, color: "#2d2018", marginBottom: 4 }}><strong>Tracking #:</strong> {order.tracking_number}</p>
                      {order.estimated_delivery && <p style={{ fontSize: 12, color: "#2d2018" }}><strong>Est. Delivery:</strong> {order.estimated_delivery}</p>}
                    </div>
                  )}

                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #e8e0d8", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", whiteSpace: "nowrap" }}>Update status:</label>
                    <select value={order.status} onChange={e => updateStatus(order.id, e.target.value)}
                      style={{ flex: 1, padding: "7px 10px", border: "1.5px solid #e8e0d8", borderRadius: 8, fontSize: 12, fontFamily: "inherit", color: "#2d2018", background: "#fff" }}>
                      {["new", "processing", "shipped", "out_for_delivery", "delivered", "cancelled"].map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {order.status !== "shipped" && order.status !== "delivered" && order.status !== "cancelled" && (
                      <button onClick={() => markAsShipped(order)}
                        style={{ padding: "7px 12px", border: "1px solid #d4a574", borderRadius: 8, background: "#fdf5ee", color: "#b07a5a", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" }}>
                        🚚 Mark Shipped
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ background: "#fff", border: "1px solid #ede8e3", borderRadius: 14, padding: "24px" }}>
            <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, fontWeight: 400, color: "#2d2018", marginBottom: 4 }}>All Shipments</h3>
            <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
              {["all", "new", "processing", "shipped", "out_for_delivery", "delivered", "cancelled"].map(s => (
                <button key={s} onClick={() => setStatusFilter(s)}
                  style={{ padding: "4px 10px", borderRadius: 20, border: "1px solid", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", letterSpacing: "0.5px", background: statusFilter === s ? "#2d2018" : "transparent", color: statusFilter === s ? "#fff" : "#8a7a6e", borderColor: statusFilter === s ? "#2d2018" : "#e8e0d8" }}>
                  {s === "all" ? `All (${orders.length})` : s}
                </button>
              ))}
            </div>
            {loadingOrders ? (
              <p style={{ textAlign: "center", color: "#c8b8a8", fontSize: 13, padding: "40px 0", fontStyle: "italic" }}>Loading…</p>
            ) : (
              <div style={{ overflowY: "auto", maxHeight: 420 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: "#faf7f4" }}>
                      {["Order", "Customer", "City", "Amount", "Status", "Tracking", "Update"].map(h => (
                        <th key={h} style={{ fontSize: 10, color: "#c8b8a8", fontWeight: 700, textAlign: "left", padding: "8px 10px", borderBottom: "1px solid #ede8e3", textTransform: "uppercase", letterSpacing: "0.8px", whiteSpace: "nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.length === 0 ? (
                      <tr><td colSpan={7} style={{ textAlign: "center", padding: "30px", color: "#c8b8a8" }}>No orders found</td></tr>
                    ) : filteredOrders.map(o => {
                      const sc = STATUS_COLORS[o.status] || STATUS_COLORS.new;
                      return (
                        <tr key={o.id} style={{ borderBottom: "1px solid #f5f0ea" }}>
                          <td style={{ padding: "8px 10px", color: "#b07a5a", fontWeight: 600 }}>{o.id}</td>
                          <td style={{ padding: "8px 10px" }}>{o.customer_name || o.customer || "—"}</td>
                          <td style={{ padding: "8px 10px", color: "#b8a898" }}>{o.city || "—"}</td>
                          <td style={{ padding: "8px 10px", fontWeight: 600 }}>{formatINR(o.amount)}</td>
                          <td style={{ padding: "8px 10px" }}>
                            <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 20, background: sc.bg, color: sc.color }}>{o.status}</span>
                          </td>
                          <td style={{ padding: "8px 10px", fontSize: 11, color: "#b8a898" }}>
                            {o.tracking_number ? `📦 ${o.tracking_number.slice(0, 8)}...` : "—"}
                          </td>
                          <td style={{ padding: "8px 10px" }}>
                            <select value={o.status} onChange={e => updateStatus(o.id, e.target.value)}
                              style={{ padding: "5px 8px", border: "1.5px solid #e8e0d8", borderRadius: 6, fontSize: 11, fontFamily: "inherit", color: "#2d2018", background: "#fff", cursor: "pointer" }}>
                              {["new", "processing", "shipped", "out_for_delivery", "delivered", "cancelled"].map(s => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {trackingMode === "track" && (
        <div style={{ maxWidth: 600, margin: "0 auto" }}>
          <div style={{ background: "#fff", border: "1px solid #ede8e3", borderRadius: 14, padding: "28px" }}>
            <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 20, fontWeight: 400, color: "#2d2018", marginBottom: 20 }}>📦 Add Tracking Info</h3>
            <p style={{ fontSize: 12, color: "#b8a898", marginBottom: 18 }}>Enter tracking details aur customer ko notification bhej do</p>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 6 }}>Order ID *</label>
              <input
                placeholder="e.g. RFO-2024-1234"
                value={trackingForm.orderId}
                onChange={e => setTrackingForm({ ...trackingForm, orderId: e.target.value })}
                style={{ ...inp, marginBottom: 0 }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 6 }}>Courier Name *</label>
              <select
                value={trackingForm.courierName}
                onChange={e => setTrackingForm({ ...trackingForm, courierName: e.target.value })}
                style={{ ...inp, marginBottom: 0 }}>
                <option value="">— Select Courier —</option>
                <option value="DHL">DHL</option>
                <option value="FedEx">FedEx</option>
                <option value="BlueDart">Blue Dart</option>
                <option value="DTDC">DTDC</option>
                <option value="Delhivery">Delhivery</option>
                <option value="India Post">India Post</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 6 }}>Tracking Number *</label>
              <input
                placeholder="e.g. 1234567890"
                value={trackingForm.trackingNumber}
                onChange={e => setTrackingForm({ ...trackingForm, trackingNumber: e.target.value })}
                style={{ ...inp, marginBottom: 0 }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 6 }}>Estimated Delivery Date</label>
              <input
                type="date"
                value={trackingForm.estimatedDelivery}
                onChange={e => setTrackingForm({ ...trackingForm, estimatedDelivery: e.target.value })}
                style={{ ...inp, marginBottom: 0 }}
              />
            </div>

            <div style={{ marginBottom: 20, display: "flex", alignItems: "center", gap: 10 }}>
              <input
                type="checkbox"
                checked={trackingForm.notifyCustomer}
                onChange={e => setTrackingForm({ ...trackingForm, notifyCustomer: e.target.checked })}
                style={{ width: 18, height: 18, accentColor: "#d4a574", cursor: "pointer" }}
              />
              <label style={{ fontSize: 13, color: "#5a4a3e", cursor: "pointer" }}>
                ✉️ Send email notification to customer
              </label>
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={addTrackingInfo}
                style={{ flex: 1, padding: "13px", background: "linear-gradient(135deg,#d4a574,#b07a5a)", border: "none", borderRadius: 8, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", letterSpacing: "0.8px" }}>
                ✓ Add Tracking & Send Email
              </button>
              <button onClick={() => setTrackingForm({ orderId: "", courierName: "", trackingNumber: "", estimatedDelivery: "", notifyCustomer: true })}
                style={{ padding: "13px 20px", background: "none", border: "1.5px solid #e8e0d8", borderRadius: 8, color: "#b8a898", fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>
                Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── SHOP BY OCCASION PAGE ──────────────────────

const OCCASION_DEFAULTS = [
  { key: "Festive", emoji: "🎉", img: "https://rayfinesite-3.onrender.com/images/festive.jpg", path: "/shop?occasion=Festive" },
  { key: "Gifting", emoji: "🎁", img: "https://rayfinesite-3.onrender.com/images/gifting.jpg", path: "/shop?occasion=Gifting" },
  { key: "Party", emoji: "✨", img: "https://rayfinesite-3.onrender.com/images/party.jpg", path: "/shop?occasion=Party" },
  { key: "Traditional", emoji: "🌸", img: "https://rayfinesite-3.onrender.com/images/traditional.jpg", path: "/shop?occasion=Traditional" },
  { key: "Vacation", emoji: "🌴", img: "https://rayfinesite-3.onrender.com/images/vacation.jpg", path: "/shop?occasion=Vacation" },
  { key: "Bridal", emoji: "💍", img: "https://rayfinesite-3.onrender.com/images/1000128664.jpg", path: "/shop?occasion=Bridal" },
  { key: "Everyday", emoji: "☀️", img: "https://rayfinesite-3.onrender.com/images/bracelet.jpg", path: "/shop?occasion=Everyday" },
  { key: "Deity", emoji: "🛕", img: "https://rayfinesite-3.onrender.com/images/deity.jpg", path: "/shop?occasion=Deity" },
];

function OccasionManagerPage({ showToast }) {
  const [tiles, setTiles] = useState(OCCASION_DEFAULTS.map(o => ({ ...o, visible: true, uploading: false })));
  const [loading, setLoading] = useState(true);
  const fileRefs = useRef({});

  useEffect(() => {
    supabaseQuery("site_tiles?select=*&tile_type=eq.occasion")
      .then(data => {
        const overrides = Array.isArray(data) ? data : [];
        setTiles(prev => prev.map(t => {
          const o = overrides.find(x => x.tile_key === t.key);
          return o ? { ...t, img: o.image || t.img, visible: o.visible !== false } : t;
        }));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const persistTile = async (key, patch) => {
    const tile = { ...tiles.find(t => t.key === key), ...patch };
    try {
      await supabaseUpsert("site_tiles", [{
        tile_type: "occasion", tile_key: key,
        image: tile.img, visible: tile.visible,
      }], "tile_type,tile_key");
      return true;
    } catch (err) {
      showToast("Could not save live: " + err.message, "error");
      return false;
    }
  };

  const toggleVisible = async (key) => {
    const next = !tiles.find(t => t.key === key).visible;
    setTiles(prev => prev.map(t => t.key === key ? { ...t, visible: next } : t));
    const ok = await persistTile(key, { visible: next });
    showToast(ok ? "Visibility updated live!" : "Saved locally only");
  };

  const handleWallpaperFile = (key, file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast("Image too large (max 5MB)", "error"); return; }
    setTiles(prev => prev.map(t => t.key === key ? { ...t, uploading: true } : t));
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = e.target.result;
      setTiles(prev => prev.map(t => t.key === key ? { ...t, img: base64, uploading: false } : t));
      const ok = await persistTile(key, { img: base64 });
      showToast(ok ? "✓ Wallpaper changed — live now!" : "Wallpaper changed locally, but live save failed");
    };
    reader.onerror = () => {
      setTiles(prev => prev.map(t => t.key === key ? { ...t, uploading: false } : t));
      showToast("Could not read image file", "error");
    };
    reader.readAsDataURL(file);
  };

  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <p style={{ fontSize: 13, color: "#b8a898", marginBottom: 20 }}>
        Tap "Change wallpaper" to pick an image straight from your device — no URL needed. It saves and goes live instantly.
      </p>
      {loading && <p style={{ fontSize: 12, color: "#c8b8a8", marginBottom: 12 }}>Loading saved wallpapers…</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 16 }}>
        {tiles.map(tile => (
          <div key={tile.key} style={{ background: "#fff", border: `1px solid ${tile.visible ? "#ede8e3" : "#fde8e8"}`, borderRadius: 14, overflow: "hidden", opacity: tile.visible ? 1 : 0.6, transition: "all .2s" }}>
            <div style={{ position: "relative", height: 140 }}>
              <img src={tile.img} alt={tile.key} style={{ width: "100%", height: "100%", objectFit: "cover" }}
                onError={e => { e.target.src = `https://placehold.co/200x140/EDE5D8/8A7968?text=${tile.key}`; }} />
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.5), transparent)", display: "flex", alignItems: "flex-end", padding: "10px 12px" }}>
                <span style={{ color: "#fff", fontFamily: "'Playfair Display',serif", fontSize: 16, fontWeight: 400 }}>{tile.emoji} {tile.key}</span>
              </div>
              {!tile.visible && (
                <div style={{ position: "absolute", top: 8, right: 8, background: "#c44a4a", color: "#fff", fontSize: 9, fontWeight: 700, padding: "3px 8px", borderRadius: 4, letterSpacing: "1px" }}>HIDDEN</div>
              )}
              {tile.uploading && (
                <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 11, fontWeight: 700 }}>Uploading…</div>
              )}
            </div>
            <div style={{ padding: "12px" }}>
              <input
                ref={el => (fileRefs.current[tile.key] = el)}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={e => handleWallpaperFile(tile.key, e.target.files[0])}
              />
              <div style={{ display: "flex", gap: 6 }}>
                <button onClick={() => fileRefs.current[tile.key]?.click()} disabled={tile.uploading}
                  style={{ flex: 1, padding: "7px", border: "1px solid #d4a574", borderRadius: 6, fontSize: 11, cursor: tile.uploading ? "not-allowed" : "pointer", background: "#fdf5ee", fontFamily: "inherit", color: "#b07a5a", fontWeight: 700 }}>
                  📸 Change wallpaper
                </button>
                <button onClick={() => toggleVisible(tile.key)}
                  style={{ padding: "7px 10px", border: `1px solid ${tile.visible ? "#e8e0d8" : "#fde8e8"}`, borderRadius: 6, fontSize: 11, cursor: "pointer", background: tile.visible ? "none" : "#fde8e8", fontFamily: "inherit", color: tile.visible ? "#5a4a3e" : "#c44a4a" }}>
                  {tile.visible ? "👁 Hide" : "👁 Show"}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── SHOP BY CATEGORY PAGE ──────────────────────
const CATEGORY_DEFAULTS = [
  { key: "Earrings", img: "https://rayfinesite-3.onrender.com/images/1000128648.jpg", path: "/shop?cat=Earring" },
  { key: "Necklaces", img: "https://rayfinesite-3.onrender.com/images/necklace.jpg", path: "/shop?cat=Necklace" },
  { key: "Pendants", img: "https://rayfinesite-3.onrender.com/images/pendant-2.jpg", path: "/shop?cat=Pendants" },
  { key: "Rings", img: "https://rayfinesite-3.onrender.com/images/ring-cateo.jpg", path: "/shop?cat=Ring" },
  { key: "Bracelets", img: "https://rayfinesite-3.onrender.com/images/1000128686.jpg", path: "/shop?cat=Bracelet" },
  { key: "Bangles", img: "https://rayfinesite-3.onrender.com/images/bangles.jpg", path: "/shop?cat=Bangles" },
  { key: "Gemstone Charms", img: "https://rayfinesite-3.onrender.com/images/pendant-3.jpg", path: "/shop?cat=Gemstone Charm" },
  { key: "Nose Rings", img: "https://rayfinesite-3.onrender.com/images/nose-ring.jpg", path: "/shop?cat=Nose Ring" },
  { key: "Temple Accessories", img: "https://rayfinesite-3.onrender.com/images/temple.jpg", path: "/shop?cat=Temple Accessories" },
];

function CategoryManagerPage({ showToast }) {
  const [tiles, setTiles] = useState(CATEGORY_DEFAULTS.map(c => ({ ...c, visible: true, uploading: false })));
  const [loading, setLoading] = useState(true);
  const fileRefs = useRef({});

  useEffect(() => {
    supabaseQuery("site_tiles?select=*&tile_type=eq.category")
      .then(data => {
        const overrides = Array.isArray(data) ? data : [];
        setTiles(prev => prev.map(t => {
          const o = overrides.find(x => x.tile_key === t.key);
          return o ? { ...t, img: o.image || t.img, visible: o.visible !== false } : t;
        }));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const persistTile = async (key, patch) => {
    const tile = { ...tiles.find(t => t.key === key), ...patch };
    try {
      await supabaseUpsert("site_tiles", [{
        tile_type: "category", tile_key: key,
        image: tile.img, visible: tile.visible,
      }], "tile_type,tile_key");
      return true;
    } catch (err) {
      showToast("Could not save live: " + err.message, "error");
      return false;
    }
  };

  const toggleVisible = async (key) => {
    const next = !tiles.find(t => t.key === key).visible;
    setTiles(prev => prev.map(t => t.key === key ? { ...t, visible: next } : t));
    const ok = await persistTile(key, { visible: next });
    showToast(ok ? "Visibility updated live!" : "Saved locally only");
  };

  const handleWallpaperFile = (key, file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast("Image too large (max 5MB)", "error"); return; }
    setTiles(prev => prev.map(t => t.key === key ? { ...t, uploading: true } : t));
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = e.target.result;
      setTiles(prev => prev.map(t => t.key === key ? { ...t, img: base64, uploading: false } : t));
      const ok = await persistTile(key, { img: base64 });
      showToast(ok ? "✓ Wallpaper changed — live now!" : "Wallpaper changed locally, but live save failed");
    };
    reader.onerror = () => {
      setTiles(prev => prev.map(t => t.key === key ? { ...t, uploading: false } : t));
      showToast("Could not read image file", "error");
    };
    reader.readAsDataURL(file);
  };

  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <p style={{ fontSize: 13, color: "#b8a898", marginBottom: 20 }}>
        Tap "Change wallpaper" to pick an image straight from your device — no URL needed. It saves and goes live instantly.
      </p>
      {loading && <p style={{ fontSize: 12, color: "#c8b8a8", marginBottom: 12 }}>Loading saved wallpapers…</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 14 }}>
        {tiles.map(tile => (
          <div key={tile.key} style={{ background: "#fff", border: `1px solid ${tile.visible ? "#ede8e3" : "#fde8e8"}`, borderRadius: 12, overflow: "hidden", opacity: tile.visible ? 1 : 0.6 }}>
            <div style={{ position: "relative", height: 120 }}>
              <img src={tile.img} alt={tile.key} style={{ width: "100%", height: "100%", objectFit: "cover" }}
                onError={e => { e.target.src = `https://placehold.co/180x120/EDE5D8/8A7968?text=${tile.key}`; }} />
              {!tile.visible && (
                <div style={{ position: "absolute", top: 6, right: 6, background: "#c44a4a", color: "#fff", fontSize: 9, fontWeight: 700, padding: "3px 8px", borderRadius: 4 }}>HIDDEN</div>
              )}
              {tile.uploading && (
                <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 10, fontWeight: 700 }}>Uploading…</div>
              )}
            </div>
            <div style={{ padding: "10px 12px" }}>
              <p style={{ fontFamily: "'Playfair Display',serif", fontSize: 14, color: "#2d2018", marginBottom: 8 }}>{tile.key}</p>
              <input
                ref={el => (fileRefs.current[tile.key] = el)}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={e => handleWallpaperFile(tile.key, e.target.files[0])}
              />
              <div style={{ display: "flex", gap: 5 }}>
                <button onClick={() => fileRefs.current[tile.key]?.click()} disabled={tile.uploading}
                  style={{ flex: 1, padding: "6px", border: "1px solid #d4a574", borderRadius: 5, fontSize: 10, cursor: tile.uploading ? "not-allowed" : "pointer", background: "#fdf5ee", fontFamily: "inherit", color: "#b07a5a", fontWeight: 700 }}>
                  📸 Change
                </button>
                <button onClick={() => toggleVisible(tile.key)}
                  style={{ padding: "6px 8px", border: `1px solid ${tile.visible ? "#e8e0d8" : "#fde8e8"}`, borderRadius: 5, fontSize: 10, cursor: "pointer", background: tile.visible ? "none" : "#fde8e8", color: tile.visible ? "#5a4a3e" : "#c44a4a" }}>
                  {tile.visible ? "👁" : "👁‍🗨"}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


function CouponsPage({ showToast }) {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [couponStats, setCouponStats] = useState({});
  const [form, setForm] = useState({ code: "", discount_type: "percent", discount_value: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    supabaseQuery("coupons?select=*&order=created_at.desc")
      .then(data => { setCoupons(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(() => { setCoupons([]); setLoading(false); });
  }, []);

  useEffect(() => { load(); }, [load]);

  // Redemption count + revenue attribution per coupon code, pulled from
  // orders that carry a coupon_code. Renders "—" gracefully if that column
  // doesn't exist on `orders` yet.
  useEffect(() => {
    supabaseQuery("orders?select=coupon_code,amount&coupon_code=not.is.null")
      .then(data => {
        const stats = {};
        (Array.isArray(data) ? data : []).forEach(o => {
          const c = o.coupon_code;
          if (!c) return;
          if (!stats[c]) stats[c] = { count: 0, revenue: 0 };
          stats[c].count += 1;
          stats[c].revenue += Number(o.amount) || 0;
        });
        setCouponStats(stats);
      })
      .catch(() => setCouponStats({}));
  }, [coupons]);

  const createCoupon = async () => {
    if (!form.code.trim()) { showToast("Coupon code required", "error"); return; }
    if (!form.discount_value || Number(form.discount_value) <= 0) { showToast("Enter a valid discount value", "error"); return; }
    setSaving(true);
    try {
      await supabaseQuery("coupons", "POST", [{
        code: form.code.trim().toUpperCase(),
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        active: true,
      }]);
      showToast("✓ Coupon created!");
      setForm({ code: "", discount_type: "percent", discount_value: "" });
      load();
    } catch (err) {
      showToast("Failed: " + err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c) => {
    try {
      await supabaseQuery(`coupons?id=eq.${c.id}`, "PATCH", { active: !c.active });
      setCoupons(prev => prev.map(x => x.id === c.id ? { ...x, active: !x.active } : x));
      showToast(c.active ? "Coupon disabled" : "Coupon enabled");
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

  const del = async (id) => {
    if (!window.confirm("Delete this coupon?")) return;
    try {
      await supabaseQuery(`coupons?id=eq.${id}`, "DELETE");
      setCoupons(prev => prev.filter(c => c.id !== id));
      showToast("Coupon deleted");
    } catch (err) {
      showToast("Delete failed: " + err.message, "error");
    }
  };

  const inp = { padding: "11px 14px", borderRadius: 10, border: "1.5px solid #e8e0d8", fontSize: 13, fontFamily: "inherit", background: "#faf7f4", color: "#2d2018", width: "100%", boxSizing: "border-box" };

  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <div className="am-card" style={{ maxWidth: 500, marginBottom: 20 }}>
        <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 18, fontWeight: 400, color: "#2d2018", marginBottom: 16 }}>Create Coupon</h3>
        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>Coupon Code</label>
          <input style={inp} placeholder="e.g. FESTIVE20" value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>Discount Type</label>
            <select style={inp} value={form.discount_type} onChange={e => setForm({ ...form, discount_type: e.target.value })}>
              <option value="percent">% Percentage</option>
              <option value="flat">₹ Flat Amount</option>
            </select>
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>
              {form.discount_type === "percent" ? "Discount %" : "Discount ₹"}
            </label>
            <input style={inp} type="number" placeholder={form.discount_type === "percent" ? "e.g. 20" : "e.g. 200"} value={form.discount_value} onChange={e => setForm({ ...form, discount_value: e.target.value })} />
          </div>
        </div>
        <button onClick={createCoupon} disabled={saving} className="am-btn-pri" style={{ width: "100%", padding: "13px", borderRadius: 10, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600, letterSpacing: "0.8px", fontFamily: "inherit" }}>
          {saving ? "Creating…" : "＋ Create Coupon"}
        </button>
      </div>

      <div className="am-card table-wrap" style={{ padding: 0, overflow: "hidden" }}>
        {loading ? <p style={{ padding: 40, textAlign: "center", color: "#c8b8a8", fontStyle: "italic" }}>Loading coupons…</p> : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr style={{ background: "#faf7f4" }}>
              {["Code", "Type", "Value", "Redemptions", "Revenue", "Status", ""].map(h => (
                <th key={h} style={{ fontSize: 10, color: "#c8b8a8", fontWeight: 700, textAlign: "left", padding: "10px 14px", borderBottom: "1px solid #ede8e3", textTransform: "uppercase", letterSpacing: "0.8px" }}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {coupons.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: "center", padding: 30, color: "#c8b8a8" }}>No coupons yet.</td></tr>
              ) : coupons.map(c => (
                <tr key={c.id} className="am-tr" style={{ borderBottom: "1px solid #f5f0ea" }}>
                  <td style={{ padding: "10px 14px", fontWeight: 700, color: "#b07a5a", letterSpacing: "0.5px" }}>{c.code}</td>
                  <td style={{ padding: "10px 14px", fontSize: 12, color: "#5a4a3e" }}>{c.discount_type === "percent" ? "Percentage" : "Flat"}</td>
                  <td style={{ padding: "10px 14px", fontSize: 13, fontWeight: 600, color: "#2d2018" }}>{c.discount_type === "percent" ? `${c.discount_value}%` : formatINR(c.discount_value)}</td>
                  <td style={{ padding: "10px 14px", fontSize: 13, color: "#2d2018" }}>{couponStats[c.code]?.count ?? 0}</td>
                  <td style={{ padding: "10px 14px", fontSize: 13, fontWeight: 600, color: "#2d2018" }}>{formatINR(couponStats[c.code]?.revenue ?? 0)}</td>
                  <td style={{ padding: "10px 14px" }}>
                    <button onClick={() => toggleActive(c)} style={{ fontSize: 10, fontWeight: 700, padding: "4px 10px", borderRadius: 20, border: "none", cursor: "pointer", background: c.active ? "#e8f5e8" : "#fde8e8", color: c.active ? "#4a8f4a" : "#c44a4a" }}>
                      {c.active ? "Active" : "Inactive"}
                    </button>
                  </td>
                  <td style={{ padding: "10px 14px" }}>
                    <button onClick={() => del(c.id)} style={{ padding: "5px 10px", border: "1px solid #e8d8d8", borderRadius: 6, background: "none", cursor: "pointer", fontSize: 11, color: "#c44a4a", fontFamily: "inherit" }}>🗑</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
// ── SKU IMPORT FROM CSV ────────────────────────
function normalizeTitle(s) {
  return (s || "").toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
}
function matchScore(a, b) {
  const na = normalizeTitle(a), nb = normalizeTitle(b);
  if (!na || !nb) return 0;
  if (na === nb) return 100;
  const shorter = na.length <= nb.length ? na : nb;
  const longer = na.length <= nb.length ? nb : na;
  if (longer.includes(shorter) && shorter.length / longer.length >= 0.6) return 80;
  return 0;
}

function SkuImportPage({ products, setProducts, showToast }) {
  const fileRef = useRef();
  const [rows, setRows] = useState([]);
  const [applying, setApplying] = useState(false);

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      const { headers, rows: csvRows } = parseCSV(e.target.result);
      if (!headers.length) { showToast("Empty/unreadable CSV", "error"); return; }
      const mapping = autoMapHeaders(headers);
      const titleKey = mapping.name, skuKey = mapping.sku;
      if (!titleKey) { showToast("Couldn't find a title column", "error"); return; }
      if (!skuKey) { showToast("Couldn't find an SKU column", "error"); return; }
      const built = csvRows.map(r => {
        const csvTitle = (r[titleKey] || "").trim();
        const sku = (r[skuKey] || "").split(",")[0].trim().toUpperCase();
        let best = null, bestScore = 0;
        for (const p of products) {
          const score = matchScore(p.name, csvTitle);
          if (score > bestScore) { bestScore = score; best = p; }
        }
        return { csvTitle, sku, product: bestScore >= 80 ? best : null, matched: bestScore >= 80 };
      }).filter(r => r.sku);
      setRows(built);
      showToast(`${built.length} SKU rows found, ${built.filter(r => r.matched).length} matched`);
    };
    reader.readAsText(file);
  };

  const matchedRows = rows.filter(r => r.matched && r.product);

  const applyAll = async () => {
    if (!matchedRows.length) { showToast("No matched rows to update", "error"); return; }
    setApplying(true);
    const results = await Promise.allSettled(
      matchedRows.map(r => supabaseQuery(`${SUPABASE_TABLE}?id=eq.${r.product.id}`, "PATCH", { sku: r.sku }))
    );
    const ok = results.filter(r => r.status === "fulfilled").length;
    const fail = results.length - ok;
    setProducts(prev => prev.map(p => {
      const match = matchedRows.find(r => r.product.id === p.id);
      return match ? { ...p, sku: match.sku } : p;
    }));
    setApplying(false);
    showToast(fail ? `${ok} updated, ${fail} failed` : `${ok} SKUs updated!`);
  };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", animation: "fadeIn .3s ease" }}>
      <div className="am-card" style={{ marginBottom: 16 }}>
        <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 20, fontWeight: 400, color: "#2d2018", marginBottom: 6 }}>Import SKUs from CSV</h3>
        <p style={{ fontSize: 12, color: "#b8a898", marginBottom: 16 }}>
          Upload your Etsy CSV — it matches each row to an existing product by name and fills in the SKU only. No duplicates created.
        </p>
        <div onClick={() => fileRef.current?.click()}
          style={{ border: "2px dashed #e8e0d8", borderRadius: 14, padding: "28px 20px", textAlign: "center", cursor: "pointer", background: "#faf7f4" }}>
          <input ref={fileRef} type="file" accept=".csv" style={{ display: "none" }} onChange={e => handleFile(e.target.files[0])} />
          <div style={{ fontSize: 32, marginBottom: 8 }}>📄</div>
          <p style={{ fontSize: 13, color: "#5a4a3e" }}>Click to select CSV file</p>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="am-card table-wrap" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #ede8e3" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "#2d2018" }}>{matchedRows.length} matched / {rows.length} total</span>
            <button onClick={applyAll} disabled={applying || !matchedRows.length} className="am-btn-pri"
              style={{ padding: "9px 18px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}>
              {applying ? "Updating…" : `✓ Apply ${matchedRows.length} SKU(s)`}
            </button>
          </div>
          <div style={{ overflowX: "auto", maxHeight: 480, overflowY: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead><tr style={{ background: "#faf7f4" }}>
                {["CSV Title", "SKU", "Matched Product", "Status"].map(h => (
                  <th key={h} style={{ fontSize: 10, color: "#c8b8a8", fontWeight: 700, textAlign: "left", padding: "8px 12px", borderBottom: "1px solid #ede8e3", textTransform: "uppercase" }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #f5f0ea", background: r.matched ? "transparent" : "#fdf3f0" }}>
                    <td style={{ padding: "8px 12px", maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.csvTitle}</td>
                    <td style={{ padding: "8px 12px", fontFamily: "monospace", fontWeight: 700, color: "#b07a5a" }}>{r.sku}</td>
                    <td style={{ padding: "8px 12px", color: "#5a4a3e" }}>{r.product?.name || "—"}</td>
                    <td style={{ padding: "8px 12px" }}>
                      {r.matched
                        ? <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 20, background: "#e8f5e8", color: "#4a8f4a" }}>Matched</span>
                        : <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 20, background: "#fde8e8", color: "#c44a4a" }}>No match</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
function cleanTitleSuggestion(name = "") {
  const parts = name.split("|").map(s => s.trim()).filter(Boolean);
  if (parts.length <= 1) return { clean: name, extras: [] };
  const sorted = [...parts].sort((a, b) => a.length - b.length);
  const clean = sorted.find(p => p.length >= 8) || parts[0];
  const extras = parts.filter(p => p !== clean);
  return { clean, extras };
}
// ── HERO SLIDES MANAGER ──
const HERO_DEFAULTS = [
  { key: "slide1", img: "https://rayfinesite-3.onrender.com/images/wallpaper-1.jpg", eyebrow: "Festive Season", title1: "Celebrate in", title2: "Style", desc: "Adorn yourself for every celebration — from weddings to festivals, we have the perfect piece." },
  { key: "slide2", img: "https://rayfinesite-3.onrender.com/images/wallpaper-pink.jpg", eyebrow: "Gift Someone Special", title1: "Gifted with", title2: "Love", desc: "Find the perfect jewellery gift for every occasion. Beautifully packaged, always cherished." },
  { key: "slide3", img: "https://rayfinesite-3.onrender.com/images/wallpaper1.jpg.jpeg", eyebrow: "Ships Worldwide", title1: "Crafted with", title2: "Love", desc: "From Jaipur to your doorstep — across 140+ countries. Use code GIFT15 for 15% off your order." },
];

function HeroManagerPage({ showToast }) {
  const [slides, setSlides] = useState(HERO_DEFAULTS.map(s => ({ ...s, uploading: false })));
  const [loading, setLoading] = useState(true);
  const fileRefs = useRef({});

  useEffect(() => {
    supabaseQuery("site_tiles?select=*&tile_type=eq.hero")
      .then(data => {
        const overrides = Array.isArray(data) ? data : [];
        setSlides(prev => prev.map(s => {
          const o = overrides.find(x => x.tile_key === s.key);
          if (!o) return s;
          let extra = {};
          try { extra = JSON.parse(o.meta || "{}"); } catch {}
          return { ...s, img: o.image || s.img, eyebrow: extra.eyebrow ?? s.eyebrow, title1: extra.title1 ?? s.title1, title2: extra.title2 ?? s.title2, desc: extra.desc ?? s.desc };
        }));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const persist = async (key, patch) => {
    const slide = { ...slides.find(s => s.key === key), ...patch };
    try {
      await supabaseUpsert("site_tiles", [{
        tile_type: "hero", tile_key: key,
        image: slide.img,
        meta: JSON.stringify({ eyebrow: slide.eyebrow, title1: slide.title1, title2: slide.title2, desc: slide.desc }),
      }], "tile_type,tile_key");
      return true;
    } catch (err) {
      showToast("Save failed: " + err.message, "error");
      return false;
    }
  };

  const updateField = (key, field, value) => {
    setSlides(prev => prev.map(s => s.key === key ? { ...s, [field]: value } : s));
  };

  const saveSlide = async (key) => {
    const ok = await persist(key, {});
    showToast(ok ? "✓ Hero slide updated live!" : "Saved locally only");
  };

  const handleImageFile = (key, file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast("Image too large (max 5MB)", "error"); return; }
    setSlides(prev => prev.map(s => s.key === key ? { ...s, uploading: true } : s));
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = e.target.result;
      setSlides(prev => prev.map(s => s.key === key ? { ...s, img: base64, uploading: false } : s));
      const ok = await persist(key, { img: base64 });
      showToast(ok ? "✓ Hero image updated live!" : "Image changed locally, but live save failed");
    };
    reader.onerror = () => {
      setSlides(prev => prev.map(s => s.key === key ? { ...s, uploading: false } : s));
      showToast("Could not read image file", "error");
    };
    reader.readAsDataURL(file);
  };

  const inp = { width: "100%", padding: "8px 10px", border: "1.5px solid #e8e0d8", borderRadius: 8, fontSize: 12, fontFamily: "inherit", color: "#2d2018", background: "#fff", marginBottom: 8 };

  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <p style={{ fontSize: 13, color: "#b8a898", marginBottom: 20 }}>
        Edit the homepage hero banner directly — upload a product-forward image, adjust the copy, and save. Goes live instantly.
      </p>
      {loading && <p style={{ fontSize: 12, color: "#c8b8a8", marginBottom: 12 }}>Loading saved hero slides…</p>}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {slides.map(slide => (
          <div key={slide.key} className="am-card" style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 18 }}>
            <div style={{ position: "relative" }}>
              <img src={slide.img} alt="" style={{ width: "100%", height: 160, objectFit: "cover", borderRadius: 10, border: "1px solid #ede8e3" }}
                onError={e => { e.target.src = "https://placehold.co/220x160/EDE5D8/8A7968?text=Hero"; }} />
              {slide.uploading && (
                <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.45)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 11, fontWeight: 700 }}>Uploading…</div>
              )}
              <input ref={el => (fileRefs.current[slide.key] = el)} type="file" accept="image/*" style={{ display: "none" }}
                onChange={e => handleImageFile(slide.key, e.target.files[0])} />
              <button onClick={() => fileRefs.current[slide.key]?.click()} disabled={slide.uploading}
                style={{ marginTop: 8, width: "100%", padding: "8px", border: "1px solid #d4a574", borderRadius: 8, fontSize: 11, cursor: slide.uploading ? "not-allowed" : "pointer", background: "#fdf5ee", fontFamily: "inherit", color: "#b07a5a", fontWeight: 700 }}>
                📸 Change Image
              </button>
            </div>
            <div>
              <label style={{ fontSize: 10, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.6px" }}>Eyebrow</label>
              <input style={inp} value={slide.eyebrow} onChange={e => updateField(slide.key, "eyebrow", e.target.value)} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div>
                  <label style={{ fontSize: 10, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.6px" }}>Title Line 1</label>
                  <input style={inp} value={slide.title1} onChange={e => updateField(slide.key, "title1", e.target.value)} />
                </div>
                <div>
                  <label style={{ fontSize: 10, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.6px" }}>Title Line 2</label>
                  <input style={inp} value={slide.title2} onChange={e => updateField(slide.key, "title2", e.target.value)} />
                </div>
              </div>
              <label style={{ fontSize: 10, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.6px" }}>Description</label>
              <textarea rows={2} style={{ ...inp, resize: "vertical" }} value={slide.desc} onChange={e => updateField(slide.key, "desc", e.target.value)} />
              <button onClick={() => saveSlide(slide.key)} className="am-btn-pri"
                style={{ padding: "9px 18px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "inherit" }}>
                ✓ Save Slide
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
function TitleCleanupPage({ products, setProducts, showToast }) {
  const stacked = products.filter(p => (p.name || "").includes("|"));
  const [edits, setEdits] = useState({});

  const applyOne = async (p) => {
    const { clean, extras } = cleanTitleSuggestion(p.name);
    const finalName = edits[p.id]?.name?.trim() || clean;
    const keywordNote = extras.length ? `\n\nAlso known as: ${extras.join(", ")}` : "";
    try {
      await supabaseQuery(`${SUPABASE_TABLE}?id=eq.${p.id}`, "PATCH", {
        name: finalName,
        description: (p.description || "") + keywordNote,
      });
      setProducts(prev => prev.map(x => x.id === p.id ? { ...x, name: finalName, description: (x.description || "") + keywordNote } : x));
      showToast("✓ Title cleaned!");
    } catch (err) {
      showToast("Failed: " + err.message, "error");
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", animation: "fadeIn .3s ease" }}>
      <div className="am-card" style={{ marginBottom: 16 }}>
        <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 20, fontWeight: 400, color: "#2d2018", marginBottom: 6 }}>
          Clean Up SEO-Stacked Titles
        </h3>
        <p style={{ fontSize: 12, color: "#b8a898" }}>
          Found {stacked.length} product{stacked.length !== 1 ? "s" : ""} with "|" stacked keywords in the name.
          Suggested clean name is pre-filled — edit if needed, then apply. The rest gets saved into the description as searchable keywords.
        </p>
      </div>

      {stacked.length === 0 ? (
        <p style={{ textAlign: "center", color: "#c8b8a8", padding: 40 }}>🎉 No stacked titles found — all clean!</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {stacked.map(p => {
            const { clean, extras } = cleanTitleSuggestion(p.name);
            const val = edits[p.id]?.name ?? clean;
            return (
              <div key={p.id} className="am-card" style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                <img src={p.image || "https://placehold.co/50x50"} alt="" style={{ width: 50, height: 50, objectFit: "cover", borderRadius: 8, flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 11, color: "#c8b8a8", marginBottom: 6, wordBreak: "break-word" }}>
                    Original: <span style={{ color: "#8a7a6e" }}>{p.name}</span>
                  </p>
                  <input
                    value={val}
                    onChange={e => setEdits(prev => ({ ...prev, [p.id]: { name: e.target.value } }))}
                    style={{ width: "100%", padding: "9px 12px", border: "1.5px solid #e8e0d8", borderRadius: 8, fontSize: 13, fontFamily: "'Playfair Display',serif", color: "#2d2018", marginBottom: 6 }}
                  />
                  {extras.length > 0 && (
                    <p style={{ fontSize: 11, color: "#b8a898" }}>Will move to description: {extras.join(", ")}</p>
                  )}
                </div>
                <button onClick={() => applyOne(p)} className="am-btn-pri"
                  style={{ padding: "9px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "inherit", whiteSpace: "nowrap" }}>
                  ✓ Apply
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
// ── MAIN EXPORT ───────────────────────────────
export default function RFOAdmin() {
  const [authed, setAuthed] = useState(() => sessionStorage.getItem("rfo_auth") === "yes");
  const [pw, setPw] = useState("");
  const [pwErr, setPwErr] = useState("");
  const [page, setPage] = useState("dashboard");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const showToast = useCallback((msg, type = "success") => setToast({ msg, type }), []);

  const loadProducts = useCallback(() => {
    setLoading(true);
    supabaseQueryAll(`${SUPABASE_TABLE}?select=*&order=id.desc`)
      .then(list => {
        setProducts(list.map(r => {
          const p = fromDbRow(r);
          return { ...p, image: sanitizeImageUrl(p.image) };
        }));
        setLoading(false);
      })
      .catch(() => {
        fetch(`${API}/products`).then(r => r.json()).then(data => {
          const list = Array.isArray(data?.data) ? data.data : [];
          setProducts(list.map(r => {
  const p = fromDbRow(r);
  return { ...p, id: p._id || p.id, image: sanitizeImageUrl(p.image) };
}));
          setLoading(false);
        }).catch(() => { setLoading(false); showToast("Could not load products", "error"); });
      });
  }, [showToast]);

  useEffect(() => { if (authed) loadProducts(); }, [authed, loadProducts]);

  const tryLogin = () => {
    if (pw === ADMIN_PASSWORD) { sessionStorage.setItem("rfo_auth", "yes"); setAuthed(true); }
    else setPwErr("Incorrect password");
  };

  if (!authed) {
    return (
      <div style={{ minHeight: "100svh", background: "#faf7f4", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Sans',sans-serif", padding: 20 }}>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;1,400&display=swap');
          @keyframes slideUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
          *{box-sizing:border-box;margin:0;padding:0;}
        `}</style>
        <div style={{ background: "#fff", borderRadius: 20, padding: "48px 40px", maxWidth: 380, width: "100%", textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,0.08)", border: "1px solid #ede8e3", animation: "slideUp .5s ease" }}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ width: 52, height: 52, borderRadius: "50%", background: "linear-gradient(135deg,#d4a574,#b07a5a)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, margin: "0 auto 16px" }}>✦</div>
            <h1 style={{ fontFamily: "'Playfair Display',serif", fontSize: 26, fontWeight: 400, color: "#2d2018", marginBottom: 4 }}>Ray Fine Ornates</h1>
            <p style={{ fontSize: 11, color: "#b8a898", letterSpacing: "2.5px", textTransform: "uppercase" }}>Admin Panel</p>
          </div>
          <input type="password" placeholder="Enter admin password" value={pw}
            onChange={e => { setPw(e.target.value); setPwErr(""); }}
            onKeyDown={e => e.key === "Enter" && tryLogin()}
            style={{ width: "100%", padding: "13px 16px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 14, fontFamily: "inherit", color: "#2d2018", outline: "none", background: "#faf7f4", marginBottom: 8 }}
          />
          {pwErr && <p style={{ color: "#d46060", fontSize: 12, marginBottom: 10 }}>{pwErr}</p>}
          <button onClick={tryLogin}
            style={{ width: "100%", padding: 14, background: "linear-gradient(135deg,#d4a574,#b07a5a)", border: "none", borderRadius: 10, color: "#fff", fontSize: 13, fontWeight: 600, letterSpacing: "1px", cursor: "pointer", fontFamily: "inherit" }}>
            Sign In →
          </button>
          <p style={{ marginTop: 18, fontSize: 11, color: "#c8b8a8" }}>Ray Fine Ornates · Jewellery</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100svh", background: "#faf7f4", fontFamily: "'DM Sans',sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;1,400&display=swap');
        @keyframes slideUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        *{box-sizing:border-box;margin:0;padding:0;}
        ::-webkit-scrollbar{width:4px;height:4px}
        ::-webkit-scrollbar-track{background:#f0ebe5}
        ::-webkit-scrollbar-thumb{background:#d4a574;border-radius:4px}
        .am-nav:hover{background:#f5ede5!important;}
        .am-nav.active{background:#fdf0e6!important;color:#b07a5a!important;}
        .am-tr:hover td{background:#fdf8f4!important;}
        .am-inp:focus{border-color:#d4a574!important;outline:none;}
        .am-btn-pri{background:linear-gradient(135deg,#d4a574,#b07a5a)!important;color:#fff!important;}
        .am-btn-pri:hover{opacity:.92!important;}
        .am-btn-pri:disabled{opacity:.5!important;cursor:not-allowed!important;}
        .am-card{background:#fff;border:1px solid #ede8e3;border-radius:14px;padding:20px;}
        input,select,textarea{font-family:'DM Sans',sans-serif;}
        @media(max-width:768px){
          .sidebar-desktop{display:none!important;}
          .mobile-nav{display:flex!important;}
          .main-content{padding:16px!important;}
          .grid-4{grid-template-columns:1fr 1fr!important;}
          .grid-2{grid-template-columns:1fr!important;}
          .topbar-actions{display:none!important;}
          .table-wrap{overflow-x:auto;}
        }
        @media(min-width:769px){
          .mobile-nav{display:none!important;}
          .mobile-topbar-hamburger{display:none!important;}
        }
      `}</style>

      <nav className="mobile-nav" style={{ display: "none", position: "fixed", bottom: 0, left: 0, right: 0, background: "#fff", borderTop: "1px solid #ede8e3", zIndex: 1000, padding: "6px 0 env(safe-area-inset-bottom)", justifyContent: "space-around", overflowX: "auto" }}>
        {NAV.map(n => (
          <button key={n.id} onClick={() => setPage(n.id)} style={{ background: "none", border: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "4px 6px", cursor: "pointer", color: page === n.id ? "#b07a5a" : "#b8a898", flex: 1, minWidth: 52 }}>
            <span style={{ fontSize: 16 }}>{n.icon}</span>
            <span style={{ fontSize: 8, fontWeight: 600, letterSpacing: "0.3px", textTransform: "uppercase", whiteSpace: "nowrap" }}>{n.label.split(" ")[0]}</span>
          </button>
        ))}
      </nav>

      <div style={{ display: "flex", height: "100svh", overflow: "hidden" }}>
        <aside className="sidebar-desktop" style={{ width: 230, background: "#fff", borderRight: "1px solid #ede8e3", display: "flex", flexDirection: "column", flexShrink: 0 }}>
          <div style={{ padding: "22px 20px 16px", borderBottom: "1px solid #f0ebe5" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg,#d4a574,#b07a5a)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, flexShrink: 0 }}>✦</div>
              <div>
                <div style={{ fontFamily: "'Playfair Display',serif", fontSize: 16, color: "#2d2018", fontWeight: 400 }}>Ray Fine Ornates</div>
                <div style={{ fontSize: 9, color: "#c8b8a8", letterSpacing: "1.5px", textTransform: "uppercase" }}>Admin</div>
              </div>
            </div>
          </div>
          <nav style={{ flex: 1, padding: "10px 0", overflowY: "auto" }}>
            {NAV.map(n => (
              <div key={n.id} className={`am-nav ${page === n.id ? "active" : ""}`}
                onClick={() => setPage(n.id)}
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 20px", cursor: "pointer", color: page === n.id ? "#b07a5a" : "#8a7a6e", fontSize: 13, borderRight: page === n.id ? "3px solid #b07a5a" : "3px solid transparent", fontWeight: page === n.id ? 600 : 400 }}>
                <span style={{ fontSize: 15, flexShrink: 0 }}>{n.icon}</span>
                <span>{n.label}</span>
              </div>
            ))}
          </nav>
          <div style={{ padding: "12px 20px", borderTop: "1px solid #f0ebe5" }}>
            <button onClick={() => { sessionStorage.removeItem("rfo_auth"); setAuthed(false); }}
              style={{ width: "100%", padding: "9px", borderRadius: 8, border: "1px solid #e8e0d8", background: "none", cursor: "pointer", fontSize: 12, color: "#b8a898", fontFamily: "inherit" }}>
              Sign out
            </button>
          </div>
        </aside>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <header style={{ background: "#fff", borderBottom: "1px solid #ede8e3", padding: "0 20px", height: 56, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className="mobile-topbar-hamburger" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 28, height: 28, borderRadius: "50%", background: "linear-gradient(135deg,#d4a574,#b07a5a)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>✦</div>
                <span style={{ fontFamily: "'Playfair Display',serif", fontSize: 15, color: "#2d2018" }}>Ray Fine Ornates</span>
              </div>
              <h2 style={{ fontFamily: "'Playfair Display',serif", fontSize: 17, fontWeight: 400, color: "#2d2018" }}>{NAV.find(n => n.id === page)?.label}</h2>
            </div>
            <div className="topbar-actions" style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setPage("add")} className="am-btn-pri" style={{ padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 11, fontWeight: 600, letterSpacing: "0.8px", fontFamily: "inherit" }}>+ Add Product</button>
              <button onClick={() => setPage("bulk")} style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #e8e0d8", background: "none", cursor: "pointer", fontSize: 11, color: "#8a7a6e", fontFamily: "inherit" }}>⊞ Bulk Upload</button>
            </div>
          </header>

          <main className="main-content" style={{ flex: 1, overflowY: "auto", padding: "20px", paddingBottom: 80 }}>
            {page === "dashboard" && <DashboardPage products={products} loading={loading} setPage={setPage} showToast={showToast} />}
            {page === "products" && <ProductsPage products={products} loading={loading} showToast={showToast} setProducts={setProducts} />}
            {page === "add" && <AddProductPage showToast={showToast} onSave={p => { setProducts(prev => [p, ...prev]); showToast("Product saved!"); setPage("products"); }} />}
            {page === "bulk" && <BulkImportPage showToast={showToast} onImport={() => { showToast("Import complete!"); loadProducts(); setPage("products"); }} />}
            {page === "coupons" && <CouponsPage showToast={showToast} />}
            {page === "occasions" && <OccasionManagerPage showToast={showToast} />}
            {page === "categories" && <CategoryManagerPage showToast={showToast} />}
            {page === "orders" && <OrdersPage showToast={showToast} />}
            
            {page === "tracking" && <OrderTrackingPage showToast={showToast} />}
            {page === "sku-import" && <SkuImportPage products={products} setProducts={setProducts} showToast={showToast} />}
            {page === "title-cleanup" && <TitleCleanupPage products={products} setProducts={setProducts} showToast={showToast} />}
            {page === "hero" && <HeroManagerPage showToast={showToast} />}
            {page === "meta" && <MetaCatalogPage products={products} setProducts={setProducts} showToast={showToast} />}
          </main>
          
      
      </div>
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
    </div>
  );
}

// ── DASHBOARD ─────────────────────────────────
function DashboardPage({ products, loading, setPage, showToast }) {
  const inStock = products.filter(p => p.inStock).length;
  const outOfStock = products.filter(p => !p.inStock).length;
  const onSale = products.filter(p => p.onSale || p.originalPrice).length;
  const bestsellers = products.filter(p => p.isBestseller).length;
  const trending = products.filter(p => p.isTrending).length;
  const catCounts = {};
  products.forEach(p => { const k = p.category || "Other"; catCounts[k] = (catCounts[k] || 0) + 1; });
  const catArr = Object.entries(catCounts).sort((a, b) => b[1] - a[1]).slice(0, 7);
  const maxCat = catArr[0]?.[1] || 1;
  const stats = [
    { label: "Total Products", val: loading ? "…" : products.length, color: "#d4a574", icon: "✦" },
    { label: "In Stock", val: loading ? "…" : inStock, color: "#7dba7d", icon: "✓" },
    { label: "Out of Stock", val: loading ? "…" : outOfStock, color: "#e07070", icon: "!" },
    { label: "On Sale", val: loading ? "…" : onSale, color: "#b07a5a", icon: "🏷" },
    { label: "Bestsellers", val: loading ? "…" : bestsellers, color: "#e0b070", icon: "⭐" },
    { label: "Trending", val: loading ? "…" : trending, color: "#c4706a", icon: "🔥" },
  ];
  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <RevenueMetrics showToast={showToast} />

      <div className="grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 20 }}>
        {stats.map(s => (
          <div key={s.label} className="am-card" style={{ padding: "18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <span style={{ fontSize: 11, color: "#b8a898", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.6px" }}>{s.label}</span>
              <span style={{ width: 28, height: 28, borderRadius: "50%", background: `${s.color}22`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: s.color, flexShrink: 0 }}>{s.icon}</span>
            </div>
            <div style={{ fontSize: 32, fontFamily: "'Playfair Display',serif", color: "#2d2018", fontWeight: 400 }}>{s.val}</div>
          </div>
        ))}
      </div>
      <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <div className="am-card">
          <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 16, fontWeight: 400, color: "#2d2018", marginBottom: 16 }}>By Category</h3>
          {loading ? <p style={{ color: "#c8b8a8", fontSize: 13, textAlign: "center", padding: 20 }}>Loading…</p>
            : catArr.length === 0 ? <p style={{ color: "#c8b8a8", fontSize: 13, textAlign: "center", padding: 20 }}>No products yet.</p>
            : catArr.map(([cat, cnt]) => (
              <div key={cat} style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                  <span style={{ color: "#5a4a3e" }}>{cat}</span>
                  <span style={{ color: "#c8b8a8", fontWeight: 600 }}>{cnt}</span>
                </div>
                <div style={{ height: 5, background: "#f0ebe5", borderRadius: 4 }}>
                  <div style={{ height: "100%", background: `linear-gradient(90deg,${CAT_COLORS[cat] || "#d4a574"},${CAT_COLORS[cat] || "#b07a5a"})`, width: `${(cnt / maxCat) * 100}%`, borderRadius: 4, transition: "width .6s" }} />
                </div>
              </div>
            ))
          }
        </div>
        <div className="am-card">
          <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 16, fontWeight: 400, color: "#2d2018", marginBottom: 16 }}>Quick Actions</h3>
          {[
            { label: "Add new product", icon: "＋", desc: "Single product entry", id: "add" },
            { label: "Bulk CSV upload", icon: "⊞", desc: "Import products by CSV", id: "bulk" },
            { label: "View all products", icon: "✦", desc: "Browse & manage catalogue", id: "products" },
            { label: "Manage coupons", icon: "🏷", desc: "Create & manage discount codes", id: "coupons" },
            { label: "Order tracking", icon: "◎", desc: "Track & update shipments", id: "tracking" },
            { label: "Meta catalog feed", icon: "📡", desc: "Feed URL & CAPI health", id: "meta" },
          ].map(a => (
            <button key={a.id} onClick={() => setPage(a.id)}
              style={{ width: "100%", padding: "11px 14px", background: "#faf7f4", border: "1px solid #ede8e3", borderRadius: 10, cursor: "pointer", textAlign: "left", marginBottom: 8, display: "flex", alignItems: "center", gap: 12, fontFamily: "inherit", transition: "all .15s" }}
              onMouseEnter={e => e.currentTarget.style.borderColor = "#d4a574"}
              onMouseLeave={e => e.currentTarget.style.borderColor = "#ede8e3"}>
              <span style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(135deg,#d4a574,#b07a5a)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 14, flexShrink: 0 }}>{a.icon}</span>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#2d2018" }}>{a.label}</div>
                <div style={{ fontSize: 11, color: "#b8a898" }}>{a.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
// ── ADD PRODUCT PAGE ───────────────────────────
function AddProductPage({ showToast, onSave }) {
  const [form, setForm] = useState({
    name: "", description: "", price: "", originalPrice: "", stock: "0",
    category: "", occasion: "", material: "", tags: "", sku: "",
    variation1_type: "", variation1_name: "", variation1_values: "",
    variation2_type: "", variation2_name: "", variation2_values: "",
    section: "", state: "", taxonomy_id: "", who_made: "", when_made: "", video: "",
    isBestseller: false, isTrending: false, isNew: false, isVisible: true, onSale: false,
  });
  const [images, setImages] = useState([]); // array of urls/base64
  const [saving, setSaving] = useState(false);
  const fileRef = useRef();

  const set = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  const handleFiles = (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    const remaining = 10 - images.length;
    const toRead = list.slice(0, Math.max(0, remaining));
    if (!toRead.length) { showToast("Max 10 images reached", "error"); return; }
    let pending = toRead.length;
    const newImgs = [];
    toRead.forEach(file => {
      if (file.size > 5 * 1024 * 1024) { pending--; showToast(`${file.name} too large (max 5MB)`, "error"); return; }
      const reader = new FileReader();
      reader.onload = e => {
        newImgs.push(e.target.result);
        pending--;
        if (pending === 0) setImages(prev => [...prev, ...newImgs]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (i) => setImages(prev => prev.filter((_, idx) => idx !== i));

  const save = async () => {
    if (!form.name.trim()) { showToast("Product name required", "error"); return; }
    if (!form.price || Number(form.price) <= 0) { showToast("Enter a valid price", "error"); return; }

    setSaving(true);
    try {
      const stockVal = Math.max(0, parseInt(form.stock) || 0);
      const payload = {
        name: form.name.trim(),
        description: form.description,
        price: Number(form.price),
        originalPrice: form.onSale ? (Number(form.originalPrice) || Math.round(Number(form.price) * 1.25)) : null,
        onSale: form.onSale,
        inStock: stockVal > 0,
        stock: stockVal,
        variantStock: {},
        sku: (form.sku || generateSKU(form.category)).toUpperCase(),
        category: form.category,
        occasion: form.occasion,
        material: form.material,
        tags: form.tags,
        variation1_type: form.variation1_type,
        variation1_name: form.variation1_name,
        variation1_values: form.variation1_values,
        variation2_type: form.variation2_type,
        variation2_name: form.variation2_name,
        variation2_values: form.variation2_values,
        section: form.section,
        state: form.state,
        taxonomy_id: form.taxonomy_id,
        who_made: form.who_made,
        when_made: form.when_made,
        video: form.video,
        isBestseller: form.isBestseller,
        isTrending: form.isTrending,
        isNew: form.isNew,
        isVisible: form.isVisible,
        excludeFromMeta: false,
        ...gallerySlotsFromUrls(images),
      };
      const row = toDbRow(payload);
      const result = await supabaseQuery(SUPABASE_TABLE, "POST", [row]);
      const saved = Array.isArray(result) && result[0] ? fromDbRow(result[0]) : { ...payload, id: Date.now() };
      onSave(saved);
    } catch (err) {
      showToast("Save failed: " + err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const inp = { width: "100%", padding: "11px 13px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#faf7f4", color: "#2d2018", fontFamily: "inherit" };
  const lbl = { fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 };

  return (
    <div style={{ maxWidth: 800, margin: "0 auto", animation: "fadeIn .3s ease" }}>
      <div className="am-card">
        <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 20, fontWeight: 400, color: "#2d2018", marginBottom: 20 }}>
          Add New Product
        </h3>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
          <div style={{ gridColumn: "span 2" }}>
            <label style={lbl}>Product Name *</label>
            <input style={inp} value={form.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Kundan Jhumka Earrings" />
          </div>

          <div>
            <label style={lbl}>Price (₹) *</label>
            <input style={inp} type="number" value={form.price} onChange={e => set("price", e.target.value)} />
          </div>
          <div>
            <label style={lbl}>Stock</label>
            <input style={inp} type="number" min={0} value={form.stock} onChange={e => set("stock", e.target.value)} />
          </div>

          <div>
            <label style={lbl}>Category</label>
            <select style={inp} value={form.category} onChange={e => set("category", e.target.value)}>
              <option value="">Select category</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Occasion</label>
            <select style={inp} value={form.occasion} onChange={e => set("occasion", e.target.value)}>
              <option value="">Select occasion</option>
              {OCCASIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>

          <div>
            <label style={lbl}>Material</label>
            <input style={inp} value={form.material} onChange={e => set("material", e.target.value)} placeholder="e.g. Gold Plated Brass" />
          </div>
          <div>
            <label style={lbl}>SKU</label>
            <div style={{ display: "flex", gap: 6 }}>
              <input style={{ ...inp, fontFamily: "monospace", fontWeight: 700 }} value={form.sku}
                onChange={e => set("sku", e.target.value.toUpperCase())} placeholder="Auto-generated if blank" />
              <button onClick={() => set("sku", generateSKU(form.category))} type="button"
                style={{ padding: "0 14px", borderRadius: 10, border: "1px solid #d4a574", background: "#fdf5ee", color: "#b07a5a", cursor: "pointer", fontWeight: 700 }}>↻</button>
            </div>
          </div>

          <div style={{ gridColumn: "span 2" }}>
            <label style={lbl}>Tags (comma separated)</label>
            <input style={inp} value={form.tags} onChange={e => set("tags", e.target.value)} placeholder="e.g. bestseller, festive, gifting" />
          </div>

          <div>
            <label style={lbl}>Bangle Size Variation (comma separated)</label>
            <input style={inp} value={form.variation1_values}
              onChange={e => setForm(prev => ({ ...prev, variation1_type: "Size", variation1_name: "Size", variation1_values: e.target.value }))}
              placeholder="e.g. 2.4, 2.6, 2.8" />
          </div>
          <div>
            <label style={lbl}>Colour (comma separated)</label>
            <input style={inp} value={form.variation2_values}
              onChange={e => setForm(prev => ({ ...prev, variation2_type: "Colour", variation2_name: "Colour", variation2_values: e.target.value }))}
              placeholder="e.g. Gold, Silver, Rose Gold" />
          </div>

          <div style={{ gridColumn: "span 2" }}>
            <label style={lbl}>Description</label>
            <textarea rows={4} style={{ ...inp, resize: "vertical" }} value={form.description} onChange={e => set("description", e.target.value)} />
          </div>

          <div style={{ gridColumn: "span 2" }}>
            <label style={lbl}>Gallery Images ({images.length})</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
              {images.map((img, i) => (
                <div key={i} style={{ position: "relative", width: 64, height: 64 }}>
                  <img src={img} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: "1px solid #ede8e3" }}
                    onError={e => { e.target.src = "https://placehold.co/64x64"; }} />
                  <button onClick={() => removeImage(i)}
                    style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: "50%", background: "#c44a4a", color: "#fff", border: "2px solid #fff", cursor: "pointer", fontSize: 11, padding: 0 }}>✕</button>
                  {i === 0 && <span style={{ position: "absolute", bottom: -6, left: 0, right: 0, textAlign: "center", fontSize: 8, fontWeight: 700, color: "#b07a5a", background: "#fdf5ee", borderRadius: 4 }}>MAIN</span>}
                </div>
              ))}
              {images.length < 10 && (
                <label style={{ width: 64, height: 64, border: "2px dashed #e8e0d8", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 20, color: "#c8b8a8", background: "#faf7f4" }}>
                  ＋
                  <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={e => handleFiles(e.target.files)} />
                </label>
              )}
            </div>
            <p style={{ fontSize: 10, color: "#c8b8a8" }}>First image is the main tile image. Add up to 10.</p>
          </div>
        </div>

        <div style={{ marginBottom: 20, display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[["isBestseller", "⭐ Bestseller"], ["isTrending", "🔥 Trending"], ["isNew", "✨ New"], ["onSale", "🏷 On Sale"], ["isVisible", "👁 Visible"]].map(([k, label]) => (
            <label key={k} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer", color: "#5a4a3e" }}>
              <input type="checkbox" checked={!!form[k]} onChange={e => set(k, e.target.checked)} style={{ accentColor: "#d4a574", width: 15, height: 15 }} />
              {label}
            </label>
          ))}
        </div>

        {form.onSale && (
          <div style={{ marginBottom: 16, maxWidth: 240 }}>
            <label style={lbl}>Original Price (₹)</label>
            <input style={inp} type="number" value={form.originalPrice} onChange={e => set("originalPrice", e.target.value)} placeholder="Leave blank to auto-calc +25%" />
          </div>
        )}

        <button onClick={save} disabled={saving} className="am-btn-pri"
          style={{ width: "100%", padding: 14, borderRadius: 10, border: "none", cursor: saving ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 700, letterSpacing: "1px", fontFamily: "inherit" }}>
          {saving ? "Saving…" : "✓ Save Product"}
        </button>
      </div>
    </div>
  );
}

// ── BULK IMPORT PAGE ───────────────────────────
function BulkImportPage({ showToast, onImport }) {
  const fileRef = useRef();
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [usdMode, setUsdMode] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      const { headers: h, rows: r } = parseCSV(e.target.result);
      if (!h.length) { showToast("Empty/unreadable CSV", "error"); return; }
      setHeaders(h);
      setRows(r);
      setMapping(autoMapHeaders(h));
      setUsdMode(isUSDPriceCSV(h));
      showToast(`${r.length} rows loaded from CSV`);
    };
    reader.readAsText(file);
  };

  const updateMapping = (field, header) => setMapping(prev => ({ ...prev, [field]: header }));

  const buildRow = (csvRow) => {
    const get = (key) => (mapping[key] ? (csvRow[mapping[key]] || "").trim() : "");
    const name = get("name");
    if (!name) return null;

    let price = parseFloat(get("price")) || 0;
    let originalPrice = parseFloat(get("originalPrice")) || null;
    if (usdMode) {
      price = Math.round(price * USD_TO_INR_DEFAULT);
      if (originalPrice) originalPrice = Math.round(originalPrice * USD_TO_INR_DEFAULT);
    }

    const tagsStr = get("tags");
    const detected = detectFromTags(tagsStr);
    const category = get("category") || detected.category || guessCategoryFromTitle(name);
    const occasion = get("occasion") || detected.occasion;
    const stockVal = Math.max(0, parseInt(get("stock")) || 0);

    const images = ["image","image2","image3","image4","image5","image6","image7","image8","image9","image10"]
      .map(k => get(k)).filter(Boolean);

    return toDbRow({
      name,
      description: get("description"),
      price,
      originalPrice,
      onSale: !!originalPrice,
      inStock: stockVal > 0,
      stock: stockVal,
      variantStock: {},
      sku: get("sku") || generateSKU(category),
      category, occasion,
      material: get("material"),
      tags: tagsStr,
      isBestseller: detected.isBestseller,
      isTrending: detected.isTrending,
      isNew: detected.isNew,
      isVisible: true,
      variation1_type: get("variation1_type"),
      variation1_name: get("variation1_name"),
      variation1_values: get("variation1_values"),
      variation2_type: get("variation2_type"),
      variation2_name: get("variation2_name"),
      variation2_values: get("variation2_values"),
      taxonomy_id: get("taxonomy_id"),
      section: get("section"),
      state: get("state"),
      who_made: get("who_made"),
      when_made: get("when_made"),
      video: get("video"),
      ...gallerySlotsFromUrls(images),
    });
  };

  const runImport = async () => {
    const built = rows.map(buildRow).filter(Boolean);
    if (!built.length) { showToast("No valid rows to import — check your column mapping", "error"); return; }

    setImporting(true);
    setProgress(0);
    const CHUNK = 50;
    let imported = 0, failed = 0;
    for (let i = 0; i < built.length; i += CHUNK) {
      const chunk = built.slice(i, i + CHUNK);
      try {
        await supabaseQuery(SUPABASE_TABLE, "POST", chunk);
        imported += chunk.length;
      } catch (err) {
        failed += chunk.length;
      }
      setProgress(Math.round(((i + chunk.length) / built.length) * 100));
    }
    setImporting(false);
    showToast(failed ? `${imported} imported, ${failed} failed` : `${imported} products imported!`, failed ? "error" : "success");
    if (imported > 0) onImport();
  };

  const validCount = rows.map(buildRow).filter(Boolean).length;

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", animation: "fadeIn .3s ease" }}>
      <div className="am-card" style={{ marginBottom: 16 }}>
        <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 20, fontWeight: 400, color: "#2d2018", marginBottom: 6 }}>Bulk Upload Products</h3>
        <p style={{ fontSize: 12, color: "#b8a898", marginBottom: 16 }}>Upload a CSV — map your columns below, preview, then import all at once.</p>
        <div onClick={() => fileRef.current?.click()}
          style={{ border: "2px dashed #e8e0d8", borderRadius: 14, padding: "28px 20px", textAlign: "center", cursor: "pointer", background: "#faf7f4" }}>
          <input ref={fileRef} type="file" accept=".csv" style={{ display: "none" }} onChange={e => handleFile(e.target.files[0])} />
          <div style={{ fontSize: 32, marginBottom: 8 }}>📄</div>
          <p style={{ fontSize: 13, color: "#5a4a3e" }}>Click to select CSV file</p>
        </div>
      </div>

      {headers.length > 0 && (
        <>
          <div className="am-card" style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h4 style={{ fontFamily: "'Playfair Display',serif", fontSize: 16, fontWeight: 400, color: "#2d2018" }}>Column Mapping</h4>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer", color: "#5a4a3e" }}>
                <input type="checkbox" checked={usdMode} onChange={e => setUsdMode(e.target.checked)} style={{ accentColor: "#d4a574" }} />
                Prices are in USD (convert to ₹ at {USD_TO_INR_DEFAULT})
              </label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
              {PRODUCT_FIELDS.map(f => (
                <div key={f.key}>
                  <label style={{ fontSize: 10, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", display: "block", marginBottom: 4 }}>
                    {f.label}{f.required && " *"}
                  </label>
                  <select value={mapping[f.key] || ""} onChange={e => updateMapping(f.key, e.target.value)}
                    style={{ width: "100%", padding: "6px 8px", border: "1.5px solid #e8e0d8", borderRadius: 6, fontSize: 11, background: "#fff", color: "#2d2018" }}>
                    <option value="">— Not mapped —</option>
                    {headers.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="am-card table-wrap" style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #ede8e3", flexWrap: "wrap", gap: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: "#2d2018" }}>
                {validCount} valid / {rows.length} total rows
              </span>
              <button onClick={runImport} disabled={importing || !validCount} className="am-btn-pri"
                style={{ padding: "9px 18px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}>
                {importing ? `Importing… ${progress}%` : `✓ Import ${validCount} Product(s)`}
              </button>
            </div>
            <div style={{ overflowX: "auto", maxHeight: 420, overflowY: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead><tr style={{ background: "#faf7f4" }}>
                  {["Name", "Price", "Category", "Stock", "Status"].map(h => (
                    <th key={h} style={{ fontSize: 10, color: "#c8b8a8", fontWeight: 700, textAlign: "left", padding: "8px 12px", borderBottom: "1px solid #ede8e3", textTransform: "uppercase" }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {rows.slice(0, 200).map((r, i) => {
                    const built = buildRow(r);
                    return (
                      <tr key={i} style={{ borderBottom: "1px solid #f5f0ea", background: built ? "transparent" : "#fdf3f0" }}>
                        <td style={{ padding: "8px 12px", maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{built?.name || "—"}</td>
                        <td style={{ padding: "8px 12px" }}>{built ? formatINR(built.price) : "—"}</td>
                        <td style={{ padding: "8px 12px" }}>{built?.category || "—"}</td>
                        <td style={{ padding: "8px 12px" }}>{built?.stock ?? "—"}</td>
                        <td style={{ padding: "8px 12px" }}>
                          {built
                            ? <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 20, background: "#e8f5e8", color: "#4a8f4a" }}>Ready</span>
                            : <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 20, background: "#fde8e8", color: "#c44a4a" }}>Missing name</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {rows.length > 200 && <p style={{ padding: 12, fontSize: 11, color: "#c8b8a8", textAlign: "center" }}>Showing first 200 of {rows.length} rows.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── ORDERS PAGE ────────────────────────────────
const ORDER_STATUSES = ["new", "processing", "shipped", "out_for_delivery", "delivered", "cancelled"];
const ORDER_STATUS_COLORS = {
  new: { bg: "#e8f0fd", color: "#5a7fc4" },
  processing: { bg: "#fdf3e3", color: "#c47a2a" },
  shipped: { bg: "#e8f5e8", color: "#4a8f4a" },
  out_for_delivery: { bg: "#f0e8ff", color: "#7a4ab0" },
  delivered: { bg: "#d4edda", color: "#2a6a2a" },
  cancelled: { bg: "#fde8e8", color: "#c44a4a" },
};

function OrdersPage({ showToast }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewOrder, setViewOrder] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    supabaseQuery("orders?select=*&order=created_at.desc&limit=500")
      .then(data => { setOrders(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(err => { setOrders([]); setLoading(false); showToast?.("Could not load orders: " + err.message, "error"); });
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id, status) => {
    try {
      await supabaseQuery(`orders?id=eq.${id}`, "PATCH", { status });
      setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o));
      showToast("Order status updated!");
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

  const deleteOrder = async (id) => {
    if (!window.confirm("Delete this order? This can't be undone.")) return;
    try {
      await supabaseQuery(`orders?id=eq.${id}`, "DELETE");
      setOrders(prev => prev.filter(o => o.id !== id));
      showToast("Order deleted");
    } catch (err) {
      showToast("Delete failed: " + err.message, "error");
    }
  };

  const filtered = orders.filter(o => {
    const q = search.toLowerCase();
    const matchSearch = !q || String(o.id).toLowerCase().includes(q)
      || (o.customer_name || o.customer || "").toLowerCase().includes(q)
      || (o.phone || "").toLowerCase().includes(q)
      || (o.customer_email || "").toLowerCase().includes(q);
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalRevenue = filtered.filter(o => o.status !== "cancelled").reduce((s, o) => s + (Number(o.amount) || 0), 0);

  return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <input placeholder="Search order ID, customer, phone, email…" value={search} onChange={e => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: 220, padding: "10px 14px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#fff", color: "#2d2018" }} />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          style={{ padding: "10px 12px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#fff", color: "#2d2018" }}>
          <option value="all">All Statuses</option>
          {ORDER_STATUSES.map(s => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
        <span style={{ fontSize: 12, color: "#c8b8a8", whiteSpace: "nowrap" }}>{filtered.length} orders · {formatINR(totalRevenue)}</span>
      </div>

      <div className="am-card table-wrap" style={{ padding: 0, overflow: "hidden" }}>
        {loading ? (
          <p style={{ padding: 40, textAlign: "center", color: "#c8b8a8", fontStyle: "italic" }}>Loading orders…</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
              <thead><tr style={{ background: "#faf7f4" }}>
                {["Order ID", "Customer", "City", "Amount", "Status", "Date", ""].map(h => (
                  <th key={h} style={{ fontSize: 10, color: "#c8b8a8", fontWeight: 700, textAlign: "left", padding: "10px 14px", borderBottom: "1px solid #ede8e3", textTransform: "uppercase", letterSpacing: "0.8px", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: "center", padding: 30, color: "#c8b8a8" }}>No orders found.</td></tr>
                ) : filtered.map(o => {
                  const sc = ORDER_STATUS_COLORS[o.status] || ORDER_STATUS_COLORS.new;
                  return (
                    <tr key={o.id} className="am-tr" style={{ borderBottom: "1px solid #f5f0ea" }}>
                      <td style={{ padding: "10px 14px", fontWeight: 700, color: "#b07a5a", cursor: "pointer" }} onClick={() => setViewOrder(o)}>{o.id}</td>
                      <td style={{ padding: "10px 14px" }}>{o.customer_name || o.customer || "—"}</td>
                      <td style={{ padding: "10px 14px", color: "#b8a898" }}>{o.city || "—"}</td>
                      <td style={{ padding: "10px 14px", fontWeight: 600 }}>{formatINR(o.amount)}</td>
                      <td style={{ padding: "10px 14px" }}>
                        <select value={o.status} onChange={e => updateStatus(o.id, e.target.value)}
                          style={{ fontSize: 11, fontWeight: 700, padding: "4px 8px", borderRadius: 20, border: "none", background: sc.bg, color: sc.color, cursor: "pointer" }}>
                          {ORDER_STATUSES.map(s => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: "10px 14px", color: "#b8a898", fontSize: 11 }}>
                        {o.created_at ? new Date(o.created_at).toLocaleDateString() : "—"}
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button onClick={() => setViewOrder(o)} style={{ padding: "5px 10px", border: "1px solid #d4a574", borderRadius: 6, background: "#fff", cursor: "pointer", fontSize: 11, color: "#b07a5a", fontFamily: "inherit" }}>View</button>
                          <button onClick={() => deleteOrder(o.id)} style={{ padding: "5px 10px", border: "1px solid #e8d8d8", borderRadius: 6, background: "none", cursor: "pointer", fontSize: 11, color: "#c44a4a", fontFamily: "inherit" }}>🗑</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {viewOrder && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
          onClick={() => setViewOrder(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background: "#fff", borderRadius: 16, padding: 28, maxWidth: 480, width: "100%", maxHeight: "85vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 20, fontWeight: 400, color: "#2d2018" }}>Order {viewOrder.id}</h3>
              <button onClick={() => setViewOrder(null)} style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "#b8a898" }}>✕</button>
            </div>
            {Object.entries(viewOrder).map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "6px 0", borderBottom: "1px solid #f5f0ea", fontSize: 12 }}>
                <span style={{ color: "#b8a898", fontWeight: 600, textTransform: "capitalize" }}>{k.replace(/_/g, " ")}</span>
                <span style={{ color: "#2d2018", textAlign: "right", wordBreak: "break-word" }}>{String(v ?? "—")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
// ── PRODUCTS PAGE (per-row category/occasion/sale/bestseller/trending toggles) ──
function ProductsPage({ products, loading, showToast, setProducts }) {
  const [search, setSearch] = useState("");
  const [catF, setCatF] = useState("All");
  const [selected, setSelected] = useState(new Set());
  const [editingProduct, setEditingProduct] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [stockEdits, setStockEdits] = useState({});
  const [skuEdits, setSkuEdits] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filtered = products.filter(p => {
    const q = search.toLowerCase();
    return (!q || p.name?.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q))
      && (catF === "All" || p.category?.toLowerCase() === catF.toLowerCase());
  });

  const toggleSelect = (id) => {
    const newSelected = new Set(selected);
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
    setSelected(newSelected);
  };

  const toggleSelectAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map(p => p.id)));
  };

  const del = async (id) => {
    if (!window.confirm("Delete this product?")) return;
    try {
      await supabaseQuery(`${SUPABASE_TABLE}?id=eq.${id}`, "DELETE");
      setProducts(prev => prev.filter(p => p.id !== id));
      setSelected(prev => { const s = new Set(prev); s.delete(id); return s; });
      showToast("Product deleted");
    } catch (err) {
      showToast("Delete failed: " + err.message, "error");
    }
  };

  const bulkDelete = async () => {
    if (!selected.size) { showToast("No products selected", "error"); return; }
    const ids = [...selected];
    try {
      await supabaseQuery(`${SUPABASE_TABLE}?id=in.(${ids.join(",")})`, "DELETE");
      setProducts(prev => prev.filter(p => !selected.has(p.id)));
      setSelected(new Set());
      setConfirmDelete(false);
      showToast(`${ids.length} product(s) deleted!`);
    } catch (err) {
      setConfirmDelete(false);
      showToast("Delete failed: " + err.message, "error");
    }
  };

  const saveStock = async (id, newStock) => {
    const val = Math.max(0, parseInt(newStock) || 0);
    try {
      await supabaseQuery(`${SUPABASE_TABLE}?id=eq.${id}`, "PATCH", { stock: val, in_stock: val > 0 });
      setProducts(prev => prev.map(p => p.id === id ? { ...p, stock: val, inStock: val > 0 } : p));
      setStockEdits(prev => { const n = { ...prev }; delete n[id]; return n; });
      showToast("Stock updated!");
    } catch (err) {
      showToast("Stock update failed: " + err.message, "error");
    }
  };

  const saveSku = async (id, newSku) => {
    const val = (newSku || "").trim().toUpperCase();
    try {
      await supabaseQuery(`${SUPABASE_TABLE}?id=eq.${id}`, "PATCH", { sku: val });
      setProducts(prev => prev.map(p => p.id === id ? { ...p, sku: val } : p));
      setSkuEdits(prev => { const n = { ...prev }; delete n[id]; return n; });
      showToast("SKU updated!");
    } catch (err) {
      showToast("SKU update failed: " + err.message, "error");
    }
  };

  const copySku = (sku) => {
    if (!sku) return;
    navigator.clipboard?.writeText(sku);
    showToast(`Copied "${sku}"`);
  };

  const toggleVisibility = async (id, currentVisibility) => {
    try {
      await supabaseQuery(`${SUPABASE_TABLE}?id=eq.${id}`, "PATCH", { is_visible: !currentVisibility });
      setProducts(prev => prev.map(p => p.id === id ? { ...p, isVisible: !p.isVisible } : p));
      showToast(currentVisibility ? "Hidden from shop" : "Visible in shop");
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

  const toggleFlag = async (id, field, dbField, currentVal) => {
    try {
      await supabaseQuery(`${SUPABASE_TABLE}?id=eq.${id}`, "PATCH", { [dbField]: !currentVal });
      setProducts(prev => prev.map(p => p.id === id ? { ...p, [field]: !currentVal } : p));
      showToast("Updated!");
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

  const toggleSale = async (p) => {
    const newOriginal = p.onSale ? null : (p.originalPrice || Math.round(p.price * 1.25));
    try {
      await supabaseQuery(`${SUPABASE_TABLE}?id=eq.${p.id}`, "PATCH", { original_price: newOriginal });
      setProducts(prev => prev.map(x => x.id === p.id ? { ...x, originalPrice: newOriginal, onSale: !!newOriginal } : x));
      showToast(newOriginal ? "On sale!" : "Sale removed");
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

  const updateField = async (id, field, dbField, value) => {
    try {
      await supabaseQuery(`${SUPABASE_TABLE}?id=eq.${id}`, "PATCH", { [dbField]: value });
      setProducts(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
      showToast("Updated!");
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

  const openEdit = (product) => {
    setEditingProduct(product.id);
    setEditForm({ ...product });
  };

  const saveEdit = async () => {
    if (!editForm.name.trim()) { showToast("Name required", "error"); return; }
    if (!editForm.price) { showToast("Price required", "error"); return; }
    try {
      const row = { ...toDbRow(editForm), sku: (editForm.sku || "").trim().toUpperCase() };
      await supabaseQuery(`${SUPABASE_TABLE}?id=eq.${editForm.id}`, "PATCH", row);
      setProducts(prev => prev.map(p => p.id === editForm.id ? { ...editForm, sku: row.sku } : p));
      setEditingProduct(null);
      setEditForm(null);
      showToast("Product updated!");
    } catch (err) {
      showToast("Update failed: " + err.message, "error");
    }
  };

return (
    <div style={{ animation: "fadeIn .3s ease" }}>
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
        <input className="am-inp" placeholder="Search products or SKU…" value={search} onChange={e => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: 180, padding: "10px 14px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#fff", color: "#2d2018" }} />
        <select className="am-inp" value={catF} onChange={e => setCatF(e.target.value)}
          style={{ padding: "10px 12px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#fff", color: "#2d2018", minWidth: 140 }}>
          <option value="All">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <span style={{ alignSelf: "center", fontSize: 12, color: "#c8b8a8", whiteSpace: "nowrap" }}>{filtered.length} items</span>
      </div>

      {selected.size > 0 && (
        <div style={{
          position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)",
          zIndex: 5000, background: "#2d2018", color: "#fff",
          borderRadius: 14, padding: "12px 16px", display: "flex", alignItems: "center", gap: 14,
          boxShadow: "0 12px 40px rgba(0,0,0,0.35)", animation: "slideUp .25s ease",
          maxWidth: "calc(100vw - 32px)",
        }}>
          <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}>{selected.size} selected</span>
          <button onClick={() => setSelected(new Set())}
            style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.25)", background: "transparent", cursor: "pointer", fontSize: 12, color: "#fff", fontFamily: "inherit", whiteSpace: "nowrap" }}>
            Clear
          </button>
          <button onClick={() => setConfirmDelete(true)}
            style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: "#e07070", cursor: "pointer", fontSize: 12, color: "#fff", fontFamily: "inherit", fontWeight: 700, whiteSpace: "nowrap" }}>
            🗑 Delete
          </button>
        </div>
      )}

      {confirmDelete && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 10001, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
          onClick={() => setConfirmDelete(false)}>
          <div onClick={e => e.stopPropagation()} style={{ background: "#fff", borderRadius: 16, padding: "28px", maxWidth: 360, width: "100%", boxShadow: "0 20px 60px rgba(0,0,0,0.2)", textAlign: "center", animation: "slideUp .25s ease" }}>
            <div style={{ fontSize: 34, marginBottom: 10 }}>🗑</div>
            <h3 style={{ fontFamily: "'Playfair Display',serif", fontSize: 19, fontWeight: 400, color: "#2d2018", marginBottom: 8 }}>Delete {selected.size} product{selected.size !== 1 ? "s" : ""}?</h3>
            <p style={{ fontSize: 13, color: "#b8a898", marginBottom: 22 }}>This can't be undone.</p>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setConfirmDelete(false)} style={{ flex: 1, padding: "12px", borderRadius: 10, border: "1px solid #e8e0d8", background: "#fff", cursor: "pointer", fontSize: 12, fontWeight: 600, color: "#8a7a6e", fontFamily: "inherit" }}>Cancel</button>
              <button onClick={bulkDelete} style={{ flex: 1, padding: "12px", borderRadius: 10, border: "none", background: "#e07070", cursor: "pointer", fontSize: 12, fontWeight: 700, color: "#fff", fontFamily: "inherit" }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      <div className="am-card table-wrap" style={{ padding: 0, overflow: "hidden" }}>
        {loading ? <p style={{ padding: 40, textAlign: "center", color: "#c8b8a8", fontFamily: "'Playfair Display',serif", fontSize: 16, fontStyle: "italic" }}>Loading collection…</p> : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1180 }}>
              <thead><tr style={{ background: "#faf7f4" }}>
                <th style={{ fontSize: 10, color: "#c8b8a8", fontWeight: 700, textAlign: "center", padding: "10px 10px", borderBottom: "1px solid #ede8e3", width: 40 }}>
                  <input type="checkbox" checked={filtered.length > 0 && selected.size === filtered.length}
                    onChange={toggleSelectAll} style={{ accentColor: "#d4a574", width: 16, height: 16, cursor: "pointer" }} />
                </th>
                {["Image", "Product", "SKU", "Category", "Occasion", "Price", "Stock (editable)", "Tags", "Status", "Visibility", ""].map(h => (
                  <th key={h} style={{ fontSize: 10, color: "#c8b8a8", fontWeight: 700, textAlign: "left", padding: "10px 14px", borderBottom: "1px solid #ede8e3", textTransform: "uppercase", letterSpacing: "0.8px", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {filtered.map(p => {
                  const stockVal = stockEdits[p.id] !== undefined ? stockEdits[p.id] : p.stock;
                  const skuVal = skuEdits[p.id] !== undefined ? skuEdits[p.id] : (p.sku || "");
                  return (
                    <tr key={p.id} className="am-tr" style={{ borderBottom: "1px solid #f5f0ea", background: selected.has(p.id) ? "#fdf5ee" : "transparent" }}>
                      <td style={{ padding: "10px", textAlign: "center" }}>
                        <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelect(p.id)}
                          style={{ accentColor: "#d4a574", width: 16, height: 16, cursor: "pointer" }} />
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <img src={p.image || "https://placehold.co/44x44/f5f0ea/c8b8a8?text=%E2%9C%A6"} alt={p.name} style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 8, border: "1px solid #ede8e3", background: "#f5f0ea" }} onError={e => { e.target.src = "https://placehold.co/44x44/f5f0ea/c8b8a8?text=%E2%9C%A6"; }} />
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ fontFamily: "'Playfair Display',serif", fontSize: 14, color: "#2d2018" }}>{p.name}</div>
                        {p.material && <div style={{ fontSize: 11, color: "#c8b8a8", marginTop: 1 }}>{p.material}</div>}
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <input
                            value={skuVal}
                            placeholder="—"
                            onChange={e => setSkuEdits(prev => ({ ...prev, [p.id]: e.target.value }))}
                            style={{ width: 90, padding: "5px 8px", border: "1.5px solid #e8e0d8", borderRadius: 6, fontSize: 11, fontFamily: "monospace", fontWeight: 700, color: "#b07a5a", background: "#fff", textTransform: "uppercase" }}
                          />
                          {skuEdits[p.id] !== undefined ? (
                            <button onClick={() => saveSku(p.id, skuEdits[p.id])}
                              style={{ padding: "5px 8px", background: "linear-gradient(135deg,#d4a574,#b07a5a)", border: "none", borderRadius: 6, color: "#fff", fontSize: 10, cursor: "pointer", fontFamily: "inherit", fontWeight: 700 }}>Save</button>
                          ) : p.sku ? (
                            <button onClick={() => copySku(p.sku)} title="Copy SKU"
                              style={{ padding: "5px 7px", background: "#f0ebe5", border: "none", borderRadius: 6, color: "#8a7a6e", fontSize: 11, cursor: "pointer" }}>📋</button>
                          ) : null}
                        </div>
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <select value={p.category || ""} onChange={e => updateField(p.id, "category", "category", e.target.value)}
                          style={{ fontSize: 11, fontWeight: 600, padding: "5px 8px", borderRadius: 20, border: "1px solid #ede8e3", background: `${CAT_COLORS[p.category] || "#d4a574"}18`, color: CAT_COLORS[p.category] || "#d4a574", cursor: "pointer" }}>
                          <option value="">—</option>
                          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <select value={p.occasion || ""} onChange={e => updateField(p.id, "occasion", "occasion", e.target.value)}
                          style={{ fontSize: 11, fontWeight: 600, padding: "5px 8px", borderRadius: 20, border: "1px solid #ede8e3", background: "#f5f0ea", color: "#5a4a3e", cursor: "pointer" }}>
                          <option value="">—</option>
                          {OCCASIONS.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: "10px 14px", fontSize: 13, color: "#2d2018", fontWeight: 600, whiteSpace: "nowrap" }}>
                        {formatINR(p.price)}
                        {p.originalPrice && <div style={{ fontSize: 10, color: "#c8b8a8", textDecoration: "line-through" }}>{formatINR(p.originalPrice)}</div>}
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <input
                            type="number"
                            min={0}
                            value={stockVal}
                            onChange={e => setStockEdits(prev => ({ ...prev, [p.id]: e.target.value }))}
                            style={{ width: 60, padding: "5px 8px", border: "1.5px solid #e8e0d8", borderRadius: 6, fontSize: 12, fontFamily: "inherit", color: "#2d2018", background: "#fff" }}
                          />
                          {stockEdits[p.id] !== undefined && (
                            <button onClick={() => saveStock(p.id, stockEdits[p.id])}
                              style={{ padding: "5px 8px", background: "linear-gradient(135deg,#d4a574,#b07a5a)", border: "none", borderRadius: 6, color: "#fff", fontSize: 10, cursor: "pointer", fontFamily: "inherit", fontWeight: 700 }}>Save</button>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ display: "flex", gap: 4 }}>
                          <button onClick={() => toggleFlag(p.id, "isBestseller", "is_bestseller", p.isBestseller)}
                            title={p.isBestseller ? "Remove bestseller" : "Mark bestseller"}
                            style={{ fontSize: 12, padding: "4px 7px", borderRadius: 6, border: "none", cursor: "pointer", background: p.isBestseller ? "#e0b07033" : "#f0ebe5", color: p.isBestseller ? "#b07a2a" : "#c8b8a8" }}>⭐</button>
                          <button onClick={() => toggleFlag(p.id, "isTrending", "is_trending", p.isTrending)}
                            title={p.isTrending ? "Remove trending" : "Mark trending"}
                            style={{ fontSize: 12, padding: "4px 7px", borderRadius: 6, border: "none", cursor: "pointer", background: p.isTrending ? "#c4706a33" : "#f0ebe5", color: p.isTrending ? "#c4706a" : "#c8b8a8" }}>🔥</button>
                          <button onClick={() => toggleSale(p)}
                            title={p.onSale ? "Remove from sale" : "Put on sale"}
                            style={{ fontSize: 12, padding: "4px 7px", borderRadius: 6, border: "none", cursor: "pointer", background: p.onSale ? "#d4a57433" : "#f0ebe5", color: p.onSale ? "#b07a5a" : "#c8b8a8" }}>🏷</button>
                        </div>
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        {p.inStock ? <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 9px", borderRadius: 20, background: "#e8f5e8", color: "#4a8f4a" }}>In Stock</span>
                          : <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 9px", borderRadius: 20, background: "#fde8e8", color: "#c44a4a" }}>Out</span>}
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <button onClick={() => toggleVisibility(p.id, p.isVisible)} style={{ padding: "6px 10px", border: "1px solid #d4a574", borderRadius: 6, background: p.isVisible ? "#fdf5ee" : "#f5f0ea", cursor: "pointer", fontSize: 14, color: p.isVisible ? "#b07a5a" : "#c8b8a8", fontFamily: "inherit" }} title={p.isVisible ? "Click to hide" : "Click to show"}>
                          {p.isVisible ? "👁" : "👁‍🗨"}
                        </button>
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button onClick={() => openEdit(p)} style={{ padding: "5px 10px", border: "1px solid #d4a574", borderRadius: 6, background: "#fff", cursor: "pointer", fontSize: 11, color: "#b07a5a", fontFamily: "inherit", fontWeight: 600 }}>✏ Edit</button>
                          <button onClick={() => del(p.id)} style={{ padding: "5px 10px", border: "1px solid #e8d8d8", borderRadius: 6, background: "none", cursor: "pointer", fontSize: 11, color: "#c44a4a", fontFamily: "inherit" }}>🗑</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && <p style={{ padding: 30, textAlign: "center", color: "#c8b8a8", fontSize: 13 }}>No products found.</p>}
          </div>
        )}
      </div>

      {editingProduct && editForm && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.4)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ background: "#fff", borderRadius: 16, padding: "32px", maxWidth: 600, width: "100%", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.15)", animation: "slideUp .3s ease" }}>
            <h2 style={{ fontFamily: "'Playfair Display',serif", fontSize: 22, fontWeight: 400, color: "#2d2018", marginBottom: 20 }}>Edit Product</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
              {[["Product Name", "name", "text"], ["Price (₹)", "price", "number"], ["Original Price (₹)", "originalPrice", "number"], ["Stock", "stock", "number"]].map(([lbl, key, type]) => (
                <div key={key}>
                  <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>{lbl}</label>
                  <input type={type} value={editForm[key] || ""} onChange={e => {
                    const val = type === "number" ? (Number(e.target.value) || 0) : e.target.value;
                    setEditForm(prev => ({ ...prev, [key]: val, ...(key === "stock" ? { inStock: val > 0 } : {}) }));
                  }} style={{ width: "100%", padding: "11px 13px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#faf7f4", color: "#2d2018" }} />
                </div>
              ))}
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>SKU</label>
                <div style={{ display: "flex", gap: 6 }}>
                  <input value={editForm.sku || ""} onChange={e => setEditForm({ ...editForm, sku: e.target.value.toUpperCase() })}
                    placeholder="e.g. EAR-1234" style={{ flex: 1, padding: "11px 13px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#faf7f4", color: "#2d2018", fontFamily: "monospace", fontWeight: 700 }} />
                  <button onClick={() => setEditForm({ ...editForm, sku: generateSKU(editForm.category) })}
                    title="Auto-generate SKU" style={{ padding: "0 14px", borderRadius: 10, border: "1px solid #d4a574", background: "#fdf5ee", color: "#b07a5a", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>↻</button>
                </div>
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>Category</label>
                <select value={editForm.category || ""} onChange={e => setEditForm({ ...editForm, category: e.target.value })}
                  style={{ width: "100%", padding: "11px 13px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#faf7f4", color: "#2d2018" }}>
                  <option value="">Select category</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>Occasion</label>
                <select value={editForm.occasion || ""} onChange={e => setEditForm({ ...editForm, occasion: e.target.value })}
                  style={{ width: "100%", padding: "11px 13px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#faf7f4", color: "#2d2018" }}>
                  <option value="">Select occasion</option>
                  {OCCASIONS.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>Material</label>
                <input value={editForm.material || ""} onChange={e => setEditForm({ ...editForm, material: e.target.value })}
                  style={{ width: "100%", padding: "11px 13px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#faf7f4", color: "#2d2018" }} />
              </div>

              <div style={{ gridColumn: "span 2" }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>
                  Bangle Size Variation (comma separated)
                </label>
                <input
                  value={editForm.variation1_values || ""}
                  onChange={e => setEditForm({
                    ...editForm,
                    variation1_type: "Size",
                    variation1_name: "Size",
                    variation1_values: e.target.value,
                  })}
                  placeholder="e.g. 2.4, 2.6, 2.8"
                  style={{ width: "100%", padding: "11px 13px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#faf7f4", color: "#2d2018" }}
                />
              </div>

              <div style={{ gridColumn: "span 2" }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>
                  Colour (comma separated)
                </label>
                <input
                  value={editForm.variation2_values || ""}
                  onChange={e => setEditForm({
                    ...editForm,
                    variation2_type: "Colour",
                    variation2_name: "Colour",
                    variation2_values: e.target.value,
                  })}
                  placeholder="e.g. Gold, Silver, Rose Gold"
                  style={{ width: "100%", padding: "11px 13px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#faf7f4", color: "#2d2018" }}
                />
              </div>

             {(() => {
  const sizes = (editForm.variation1_values || "").split(",").map(s => s.trim()).filter(Boolean);
  const colours = (editForm.variation2_values || "").split(",").map(c => c.trim()).filter(Boolean);
  if (!sizes.length && !colours.length) return null;
  const rows = sizes.length ? sizes : ["Default"];
  const cols = colours.length ? colours : ["Default"];
  const vs = editForm.variantStock || {};
  const vsku = editForm.variantSku || {};

  const setQty = (size, colour, val) => {
    const key = `${size}|${colour}`;
    const newVs = { ...vs, [key]: Math.max(0, parseInt(val) || 0) };
    const total = sumVariantStock(newVs);
    setEditForm(prev => ({ ...prev, variantStock: newVs, stock: total, inStock: total > 0 }));
  };

  const setSku = (size, colour, val) => {
    const key = `${size}|${colour}`;
    setEditForm(prev => ({ ...prev, variantSku: { ...vsku, [key]: val.toUpperCase() } }));
  };

  const autoFillSkus = () => {
    const newSku = { ...vsku };
    rows.forEach(size => cols.forEach(colour => {
      const key = `${size}|${colour}`;
      if (!newSku[key]) {
        const suffix = `${size}-${colour}`.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase();
        newSku[key] = `${generateSKU(editForm.category).split("-")[0]}-${suffix}`;
      }
    }));
    setEditForm(prev => ({ ...prev, variantSku: newSku }));
  };

  return (
    <div style={{ gridColumn: "span 2" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px" }}>
          Stock &amp; SKU per Size × Colour
        </label>
        <button type="button" onClick={autoFillSkus}
          style={{ fontSize: 10, fontWeight: 700, padding: "5px 10px", borderRadius: 6, border: "1px solid #d4a574", background: "#fdf5ee", color: "#b07a5a", cursor: "pointer" }}>
          ↻ Auto-fill empty SKUs
        </button>
      </div>
      <div style={{ overflowX: "auto", border: "1px solid #ede8e3", borderRadius: 10 }}>
        <table style={{ borderCollapse: "collapse", fontSize: 12, width: "100%" }}>
          <thead>
            <tr style={{ background: "#faf7f4" }}>
              <th style={{ padding: "8px 10px", fontSize: 10, color: "#c8b8a8", textAlign: "left" }}>Size ↓ / Colour →</th>
              {cols.map(c => (
                <th key={c} style={{ padding: "8px 10px", fontSize: 11, color: "#5a4a3e", fontWeight: 700, whiteSpace: "nowrap" }}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(size => (
              <tr key={size} style={{ borderTop: "1px solid #f5f0ea" }}>
                <td style={{ fontWeight: 700, fontSize: 12, color: "#b07a5a", padding: "6px 10px", whiteSpace: "nowrap" }}>{size}</td>
                {cols.map(colour => {
                  const key = `${size}|${colour}`;
                  return (
                    <td key={colour} style={{ padding: "4px 6px" }}>
                      <input
                        type="number"
                        min={0}
                        value={vs[key] ?? ""}
                        placeholder="Qty"
                        onChange={e => setQty(size, colour, e.target.value)}
                        style={{ width: 70, padding: "5px 7px", border: "1.5px solid #e8e0d8", borderRadius: 6, fontSize: 12, background: "#fff", color: "#2d2018", marginBottom: 4, display: "block" }}
                      />
                      <input
                        type="text"
                        value={vsku[key] ?? ""}
                        placeholder="SKU"
                        onChange={e => setSku(size, colour, e.target.value)}
                        style={{ width: 70, padding: "4px 6px", border: "1.5px solid #e8e0d8", borderRadius: 6, fontSize: 10, fontFamily: "monospace", fontWeight: 700, background: "#fff", color: "#b07a5a", textTransform: "uppercase" }}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 11, color: "#b07a5a", fontWeight: 600, marginTop: 6 }}>
        Total stock (auto-calculated): {sumVariantStock(vs)} pieces
      </p>
    </div>
  );
})()}

              <div style={{ gridColumn: "span 2" }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 8 }}>
                  Gallery Images ({getGalleryUrls(editForm).length})
                </label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                  {getGalleryUrls(editForm).map((img, i) => (
                    <div key={i} style={{ position: "relative", width: 64, height: 64 }}>
                      <img src={img} alt="" style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: "1px solid #ede8e3" }}
                        onError={e => { e.target.src = "https://placehold.co/64x64"; }} />
                      <button
                        onClick={() => {
                          const urls = getGalleryUrls(editForm);
                          urls.splice(i, 1);
                          setEditForm({ ...editForm, ...gallerySlotsFromUrls(urls) });
                        }}
                        style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: "50%", background: "#c44a4a", color: "#fff", border: "2px solid #fff", cursor: "pointer", fontSize: 11, lineHeight: "16px", padding: 0 }}
                      >✕</button>
                      {i === 0 && (
                        <span style={{ position: "absolute", bottom: -6, left: 0, right: 0, textAlign: "center", fontSize: 8, fontWeight: 700, color: "#b07a5a", background: "#fdf5ee", borderRadius: 4 }}>MAIN</span>
                      )}
                    </div>
                  ))}
                  {getGalleryUrls(editForm).length < 10 && (
                    <label style={{ width: 64, height: 64, border: "2px dashed #e8e0d8", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 20, color: "#c8b8a8", background: "#faf7f4" }}>
                      ＋
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        style={{ display: "none" }}
                        onChange={e => {
                          const files = Array.from(e.target.files || []);
                          if (!files.length) return;
                          const existing = getGalleryUrls(editForm);
                          const remainingSlots = 10 - existing.length;
                          const toRead = files.slice(0, Math.max(0, remainingSlots));
                          if (!toRead.length) { showToast("Max 10 images reached", "error"); return; }
                          let pending = toRead.length;
                          const newImgs = [];
                          toRead.forEach(file => {
                            if (file.size > 5 * 1024 * 1024) { pending--; return; }
                            const reader = new FileReader();
                            reader.onload = ev => {
                              newImgs.push(ev.target.result);
                              pending--;
                              if (pending === 0) {
                                setEditForm(f => ({ ...f, ...gallerySlotsFromUrls([...getGalleryUrls(f), ...newImgs]) }));
                              }
                            };
                            reader.readAsDataURL(file);
                          });
                        }}
                      />
                    </label>
                  )}
                </div>
                <p style={{ fontSize: 10, color: "#c8b8a8" }}>First image is the main tile image. Add up to 10 for a full gallery.</p>
              </div>

            </div>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#b8a898", textTransform: "uppercase", letterSpacing: "0.8px", display: "block", marginBottom: 5 }}>Description</label>
              <textarea rows={3} value={editForm.description || ""} onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                style={{ width: "100%", padding: "11px 13px", border: "1.5px solid #e8e0d8", borderRadius: 10, fontSize: 13, background: "#faf7f4", color: "#2d2018", resize: "vertical" }} />
            </div>
            <div style={{ marginBottom: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[["inStock", "📦 In Stock"], ["isBestseller", "⭐ Bestseller"], ["isTrending", "🔥 Trending"], ["isNew", "✨ New"], ["onSale", "🏷 On Sale"], ["isVisible", "👁 Visible"], ["excludeFromMeta", "🚫 Exclude from Meta"]].map(([k, lbl]) => (
                <label key={k} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer", color: "#5a4a3e" }}>
                  <input type="checkbox" checked={!!editForm[k]} onChange={e => setEditForm({ ...editForm, [k]: e.target.checked })} style={{ accentColor: "#d4a574", width: 15, height: 15 }} />{lbl}
                </label>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button onClick={() => { setEditingProduct(null); setEditForm(null); }} style={{ padding: "11px 20px", borderRadius: 10, border: "1px solid #e8e0d8", background: "#fff", cursor: "pointer", fontSize: 12, fontWeight: 600, color: "#b8a898", fontFamily: "inherit" }}>Cancel</button>
              <button onClick={saveEdit} style={{ padding: "11px 20px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#d4a574,#b07a5a)", cursor: "pointer", fontSize: 12, fontWeight: 600, color: "#fff", fontFamily: "inherit" }}>Save Changes →</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
