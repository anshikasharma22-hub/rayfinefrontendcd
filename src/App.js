import React, { useEffect, useState, useCallback, createContext, useContext, useRef } from "react";
import {BrowserRouter,Routes, Route, Link,Navigate, useLocation, useSearchParams, useNavigate, useParams } from "react-router-dom";
import "./App.css";
import Login from "./login";
import RFOPanel from "./RFOPanel";
import Chatbot from "./Chatbot";
import Checkout from "./checkout";
import CartDrawer from "./cartdrawer";
 // ── BODY LOCK HOOK ──
function useBodyLock(isLocked) {
  useEffect(() => {
    if (!isLocked) return;
    const scrollbarW = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.paddingRight = `${scrollbarW}px`;
    document.body.classList.add('modal-open');
    return () => {
      document.body.style.paddingRight = '0px';
      document.body.classList.remove('modal-open');
    };
  }, [isLocked]);
} 

// ── LAZY IMAGE ──
function LazyImage({ src, alt, style = {}, eager = false, ...props }) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const safeSrc = sanitizeImageUrl(src) || '';
  const fallback = 'https://placehold.co/400x400/EDE5D8/8A7968?text=✦';

  useEffect(() => {
    setLoaded(false);
    setError(false);
  }, [src]);

  return (
    <img
      key={src}
      src={error ? fallback : safeSrc}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={() => { setError(true); setLoaded(true); }}
      style={{ transition: 'opacity 0.3s ease', opacity: loaded ? 1 : 0, ...style }}
      {...props}
    />
  );
}

// ── SKELETON CARD ──
function SkeletonCard() {
  return (
    <div className="skeleton-card">
      <div className="skeleton-img" />
      <div className="skeleton-line" style={{ width: '75%' }} />
      <div className="skeleton-line short" />
      <div className="skeleton-line price" style={{ width: '50%' }} />
      <div className="skeleton-line btn" />
    </div>
  );
}
// ─────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────
const ANNOUNCEMENT_MESSAGES = [
  "✨ Free Delivery on All Orders",
  "💎 Handcrafted in Jaipur, India",
  "🌍 Worldwide Shipping Available",
  
  "🔄 Easy Exchanges",
];

const HERO_SLIDES = [
  {
    bg: "https://rayfinesite-3.onrender.com/images/wallpaper-1.jpg",
    eyebrow: "Festive Season",
    title: ["Celebrate in", "Style"],
    desc: "Adorn yourself for every celebration — from weddings to festivals, we have the perfect piece.",
  },
  {
    bg: "https://rayfinesite-3.onrender.com/images/wallpaper-pink.jpg",
    eyebrow: "Gift Someone Special",
    title: ["Gifted with", "Love"],
    desc: "Find the perfect jewellery gift for every occasion. Beautifully packaged, always cherished.",
  },
  {
    bg: "https://rayfinesite-3.onrender.com/images/wallpaper1.jpg.jpeg",
    eyebrow: "Ships Worldwide",
    title: ["Crafted with", "Love"],
    desc: "From Jaipur to your doorstep — across 140+ countries.",
  },
];

const OCCASIONS = [
  { name: "Festive",        key: "festive",     emoji: "🎉", img: "https://rayfinesite-3.onrender.com/images/festive.jpg",     path: "/shop?occasion=Festive" },
  { name: "Gifting",        key: "gifting",     emoji: "🎁", img: "https://rayfinesite-3.onrender.com/images/gifting.jpg",     path: "/shop?occasion=Gifting" },
  { name: "Party",          key: "party",       emoji: "✨", img: "https://rayfinesite-3.onrender.com/images/party.jpg",       path: "/shop?occasion=Party" },
  { name: "Traditional",   key: "traditional", emoji: "🌸", img: "https://rayfinesite-3.onrender.com/images/traditional.jpg", path: "/shop?occasion=Traditional" },
  { name: "Vacation Ready", key: "vacation",    emoji: "🌴", img: "https://rayfinesite-3.onrender.com/images/vacation.jpg",    path: "/shop?occasion=Vacation" },
  { name: "Bridal",         key: "bridal",      emoji: "💍", img: "https://rayfinesite-3.onrender.com/images/1000128664.jpg",  path: "/shop?occasion=Bridal" },
  { name: "Everyday",       key: "everyday",    emoji: "☀️", img: "https://rayfinesite-3.onrender.com/images/bracelet.jpg",    path: "/shop?occasion=Everyday" },
 { name: "Deity",       key: "deity",    emoji: "🛕", img: "https://rayfinesite-3.onrender.com/images/Deity.jpg",    path: "/shop?occasion=Deity" },
];
const CATEGORIES = [
  { name: "Earrings",        img: "https://rayfinesite-3.onrender.com/images/1000128648.jpg", path: "/shop?cat=Earring" },
  { name: "Necklaces",       img: "https://rayfinesite-3.onrender.com/images/necklace.jpg",   path: "/shop?cat=Necklace" },
  { name: "Pendants",        img: "https://rayfinesite-3.onrender.com/images/pendant-2.jpg",  path: "/shop?cat=Pendants" },
  { name: "Rings",           img: "https://rayfinesite-3.onrender.com/images/ring-cateo.jpg", path: "/shop?cat=Ring" },
  { name: "Bracelet",        img: "https://rayfinesite-3.onrender.com/images/1000128686.jpg", path: "/shop?cat=Bracelet" },
  { name: "Bangles",         img: "https://rayfinesite-3.onrender.com/images/bangles.jpg",    path: "/shop?cat=Bangles" },
  { name: "Gemstone Charms", img: "https://rayfinesite-3.onrender.com/images/pendant-3.jpg", path: "/shop?cat=Gemstone Charm" },
 
  { name: "Temple Accessories", img: "https://rayfinesite-3.onrender.com/images/temple accessories.jpg",    path: "/shop?cat=Temple Accessories" },
];
const TESTIMONIALS = [
  { name: "Ms. Heena Gupta",           text: "When it arrived, it was exactly as shown. So pretty. Very happy with my purchase!", product: "Katherine Bracelet",        rating: 5 },
  { name: "Ms. Bhavika Kakurlawala",   text: "The earrings are awesome & the bracelet is so elegant and easy to wear! Both pieces are just lovely.", product: "Swarovski Pearl Bracelet", rating: 5 },
  { name: "Ms. Tanya",                 text: "Found the most perfect gift! The moonstone was her sunshine stone. She was so happy.", product: "Multi Moonlight Bracelet",  rating: 5 },
  { name: "Ms. Priya Sharma",          text: "Absolutely stunning quality! The necklace looked even better in person. Will definitely order again.", product: "Gold Layered Necklace",    rating: 5 },
  { name: "Ms. Riya Patel",            text: "Fast delivery, beautiful packaging and the ring is gorgeous. Love it so much!", product: "Floral Statement Ring",      rating: 5 },
  { name: "Ms. Anika Mehta",           text: "The craftsmanship is incredible. You can tell it's made with so much care and love.", product: "Jaipur Heritage Earrings",   rating: 5 },
];

// ─────────────────────────────────────────────
// CURRENCY CONTEXT
// ─────────────────────────────────────────────
const CURRENCIES = [
  { code: "INR", symbol: "₹",    rate: 1 },
  { code: "USD", symbol: "$",    rate: 0.012 },
  { code: "AED", symbol: "AED ", rate: 0.044 },
  { code: "GBP", symbol: "£",    rate: 0.0095 },
  { code: "AUD", symbol: "A$",   rate: 0.018 },
];

 export const CurrencyContext = createContext({ currency: CURRENCIES[0], setCurrency: () => {} });
export function useCurrency() 
{ return useContext(CurrencyContext); }

function formatPrice(inr, currency) {
  if (!currency) return `₹${inr.toLocaleString()}`;
  const val = inr * currency.rate;
  return `${currency.symbol}${currency.code === "INR" ? Math.round(val).toLocaleString() : val.toFixed(2)}`;
}
function sanitizeImageUrl(url) {
  if (!url) return url;
  if (url.startsWith("data:")) return url; // base64 image — don't split/trim
  return url.replace(/^http:\/\//i, "https://").split(",")[0].trim();
}

// ✅ Already achha hai but ensure id is always string + consistent

function useAdminAuth() {
  const [isAdmin, setIsAdmin] = useState(() => !!localStorage.getItem("admin_token"));
  const syncAdmin = useCallback(() => setIsAdmin(!!localStorage.getItem("admin_token")), []);
  const logoutAdmin = useCallback(() => {
    localStorage.removeItem("admin_token");
    setIsAdmin(false);
  }, []);
  return { isAdmin, syncAdmin, logoutAdmin };
}
// ─────────────────────────────────────────────
// RECENTLY VIEWED CONTEXT
// ─────────────────────────────────────────────
function parseVariantGroups(raw, p = {}) {
  let groups = [];
  if (raw) {
    const str = Array.isArray(raw) ? raw.join(" | ") : String(raw);
    if (str.includes(":")) {
      groups = str.split("|").map(s => s.trim()).filter(Boolean).map(group => {
        const [name, valuesStr] = group.split(":");
        if (!valuesStr) return null;
        return { name: name.trim(), values: valuesStr.split(",").map(v => v.trim()).filter(Boolean) };
      }).filter(Boolean);
    } else {
      const values = str.split(/[\/,]/).map(s => s.trim()).filter(Boolean);
      if (values.length) groups = [{ name: "Option", values }];
    }
  }
  // ── FALLBACK: "variants" text khaali/unparsed ho toh
  // dedicated variation1 / variation2 columns se group banao ──
  if (!groups.length) {
    [[p.variation1_name, p.variation1_values], [p.variation2_name, p.variation2_values]]
      .forEach(([name, valuesStr]) => {
        if (name && valuesStr) {
          const values = String(valuesStr).split(",").map(v => v.trim()).filter(Boolean);
          if (values.length) groups.push({ name: name.trim(), values });
        }
      });
  }
  return groups;
}

function normalizeProduct(p) {
  const stockVal = p.stock || 0;
  const variantGroups = parseVariantGroups(p.variants, p);
  return {
    ...p,
    id: String(p._id || p.id),
    inStock: p.in_stock && stockVal > 0,
    stock: stockVal,
    originalPrice: p.original_price || p.originalPrice || null,
    isBestseller: !!(p.is_bestseller ?? p.isBestseller),
    isTrending: !!(p.is_trending ?? p.isTrending),
    isNew: !!(p.is_new ?? p.isNew),
    image: sanitizeImageUrl(p.image),
    variants: variantGroups.flatMap(g => g.values), // old flat list, still used for chips
    variantGroups,                                  // NEW: labelled groups for selectors
  };
}

// ─────────────────────────────────────────────
// PRODUCTS CONTEXT — single shared fetch
// ─────────────────────────────────────────────
const ProductsContext = createContext({ products: [], loading: true, refetch: () => {} });

// ── PRODUCT RATINGS CONTEXT — real aggregated review data per product ──
const ProductRatingsContext = createContext({});
function useProductRatings() { return useContext(ProductRatingsContext); }

function ProductRatingsProvider({ children }) {
  const [ratings, setRatings] = useState({});
  useEffect(() => {
    fetch("https://rayfinesite-3.onrender.com/api/reviews")
      .then(res => {
        if (!res.ok) throw new Error(`Reviews fetch failed: ${res.status}`);
        return res.json();
      })
      .then(data => {
        const list = Array.isArray(data?.data) ? data.data : [];
        const grouped = {};
        list.forEach(r => {
          const key = (r.product || "").toLowerCase().trim();
          if (!key) return;
          if (!grouped[key]) grouped[key] = { sum: 0, count: 0 };
          grouped[key].sum += r.rating || 5;
          grouped[key].count += 1;
        });
        const out = {};
        Object.entries(grouped).forEach(([k, v]) => { out[k] = { avg: v.sum / v.count, count: v.count }; });
        setRatings(out);
      })
      .catch(err => console.error("Ratings load failed:", err));
  }, []);
  return <ProductRatingsContext.Provider value={ratings}>{children}</ProductRatingsContext.Provider>;
}

function useProducts() { return useContext(ProductsContext); }
const CartUIContext = createContext({ openCart: () => {} });
function useCartUI() { return useContext(CartUIContext); }
const RecentlyViewedContext = createContext({ viewed: [], addViewed: () => {} });
function useRecentlyViewed() { return useContext(RecentlyViewedContext); }

// ── PRODUCTS CONTEXT ──
function ProductsProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchProducts = useCallback(() => {
    setLoading(true);
    fetch("https://rayfinesite-3.onrender.com/api/products")
      .then(res => {
        if (!res.ok) throw new Error(`Products fetch failed: ${res.status}`);
        return res.json();
      })
      .then(data => {
        const list = Array.isArray(data?.data) ? data.data : [];
        setProducts(list.map(normalizeProduct));
        setLoading(false);
      })
      .catch(err => {
        console.error("Products load failed:", err);
        setLoading(false);
      });
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  return (
    <ProductsContext.Provider value={{ products, loading, refetch: fetchProducts }}>
      {children}
    </ProductsContext.Provider>
  );
}
// ─────────────────────────────────────────────
// TOAST NOTIFICATION
// ─────────────────────────────────────────────
const ToastContext = createContext({ showToast: () => {} });
function useToast() { return useContext(ToastContext); }

function ToastContainer({ toasts }) {
  return (
    <div style={{
      position: "fixed", bottom: "90px", right: "20px", zIndex: 99999,
      display: "flex", flexDirection: "column", gap: "10px",
    }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          background: t.type === "success" ? "#2C2418" : "#c0392b",
          color: "#fff", padding: "12px 20px", borderRadius: "6px",
          fontSize: "13px", fontWeight: 600, letterSpacing: "0.5px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
          display: "flex", alignItems: "center", gap: "8px",
        }}>
          <span>{t.type === "success" ? "✓" : "✕"}</span>
          {t.message}
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────
// CURRENCY DROPDOWN
// ─────────────────────────────────────────────
function CurrencyDropdown() {
  const { currency, setCurrency } = useCurrency();
  return (
    <select
      id="currencySelect"
      name="currencySelect"
      value={currency.code}
      onChange={e => setCurrency(CURRENCIES.find(c => c.code === e.target.value))}
      style={{
        background: "transparent", border: "1px solid var(--border-light)",
        color: "var(--text)", fontSize: "11px", padding: "5px 7px",
        borderRadius: "4px", cursor: "pointer", fontFamily: "inherit",
        fontWeight: 600, letterSpacing: "0.5px", outline: "none",
      }}
    >
      {CURRENCIES.map(c => (
        <option key={c.code} value={c.code} style={{ background: "#fff", color: "#2C2418" }}>
          {c.code}
        </option>
      ))}
    </select>
  );
}

// ─────────────────────────────────────────────
// PINCODE CHECKER
// ─────────────────────────────────────────────
function PincodeChecker() {
  const [pin, setPin] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const check = async () => {
    if (pin.length !== 6 || isNaN(pin)) {
      setResult({ ok: false, msg: "Enter a valid 6-digit pincode" });
      return;
    }
    setLoading(true);
    await new Promise(r => setTimeout(r, 800));
    setLoading(false);
    const serviceable = parseInt(pin) % 7 !== 0;
    setResult({
      ok: serviceable,
      msg: serviceable
        ? `✓ Delivery available to ${pin} in 3-5 days`
        : `✕ Sorry, we don't deliver to ${pin} yet. Try WhatsApp ordering.`,
    });
  };

  return (
    <div style={{ marginBottom: 20 }}>
      <p style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 8 }}>
        Check Delivery
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          id="pincode"
          name="pincode"
          placeholder="Enter Pincode"
          value={pin}
          maxLength={6}
          onChange={e => { setPin(e.target.value); setResult(null); }}
          onKeyDown={e => e.key === "Enter" && check()}
          style={{
            flex: 1, padding: "9px 12px", borderRadius: "4px", fontSize: "13px",
            border: "1.5px solid var(--border)", outline: "none", fontFamily: "inherit",
            color: "var(--text)", background: "#fff",
          }}
        />
        <button
          onClick={check}
          disabled={loading}
          style={{
            padding: "9px 16px", borderRadius: "4px", fontSize: "11px", fontWeight: 700,
            letterSpacing: "1px", textTransform: "uppercase", cursor: "pointer",
            background: "var(--text)", color: "#fff", border: "none",
          }}
        >
          {loading ? "..." : "Check"}
        </button>
      </div>
      {result && (
        <p style={{ fontSize: "12px", marginTop: 6, color: result.ok ? "#27ae60" : "#c0392b", fontWeight: 600 }}>
          {result.msg}
        </p>
      )}
    </div>
  );
}


// ─────────────────────────────────────────────
// ANNOUNCEMENT BAR
// ─────────────────────────────────────────────
function AnnouncementBar() {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIdx(p => (p + 1) % ANNOUNCEMENT_MESSAGES.length), 3200);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="announcement-bar">
      <span key={idx} className="announcement-text">{ANNOUNCEMENT_MESSAGES[idx]}</span>
    </div>
  );
}

// ─────────────────────────────────────────────
// WORLDWIDE STRIP
// ─────────────────────────────────────────────
function WorldwideStrip() {
  const items = [
    "🇮🇳 India", "🇺🇸 USA", "🇬🇧 UK", "🇦🇪 UAE", "🇦🇺 Australia",
    "🇨🇦 Canada", "🇩🇪 Germany", "🇸🇬 Singapore", "🇯🇵 Japan", "🇳🇿 New Zealand",
    "🇿🇦 South Africa", "🌍 140+ Countries",
  ];
  const doubled = [...items, ...items];
  return (
    <div className="worldwide-strip">
      <div className="worldwide-track">
        {doubled.map((item, i) => (
          <span key={i}>
            <span style={{ color: "var(--primary)", marginRight: 4 }}>✦</span>
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// NAVBAR
// ─────────────────────────────────────────────

function Navbar({ cart, wishlist, onCartOpen, user }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchVal, setSearchVal] = useState("");
  const loc = useLocation();
  const navigate = useNavigate();
  const searchRef = useRef(null);
  useBodyLock(searchOpen || menuOpen);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => { setMenuOpen(false); setSearchOpen(false); }, [loc]);
  useEffect(() => { if (searchOpen && searchRef.current) searchRef.current.focus(); }, [searchOpen]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchVal.trim()) {
      navigate(`/shop?search=${encodeURIComponent(searchVal.trim())}`);
      setSearchOpen(false);
      setSearchVal("");
    }
  };

  return (
    <>
      {searchOpen && (
        <div
          onClick={() => setSearchOpen(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(44,36,24,0.5)", zIndex: 10000, display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: "80px", backdropFilter: "blur(4px)" }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ background: "#fff", width: "min(600px, 90vw)", borderRadius: "8px", padding: "20px", boxShadow: "0 20px 60px rgba(44,36,24,0.2)" }}
          >
            <form onSubmit={handleSearch} style={{ display: "flex", gap: 10 }}>
              <input
                ref={searchRef}
                id="navSearch"
                name="navSearch"
                value={searchVal}
                onChange={e => setSearchVal(e.target.value)}
                placeholder="Search jewellery, categories..."
                style={{ flex: 1, padding: "14px 16px", fontSize: "16px", border: "1.5px solid var(--border)", borderRadius: "4px", outline: "none", fontFamily: "inherit", color: "var(--text)" }}
              />
              <button type="submit" style={{ padding: "14px 20px", background: "var(--text)", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontWeight: 700, fontSize: "13px" }}>Search</button>
            </form>
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
            {["Earrings", "Necklace", "Bracelet", "Ring", "Anklet",  "Temple Accessories"].map(tag => (
                <button
                  key={tag}
                  onClick={() => { navigate(`/shop?cat=${tag}`); setSearchOpen(false); }}
                  style={{ padding: "6px 14px", borderRadius: "20px", background: "var(--cream)", border: "1px solid var(--border-light)", fontSize: "12px", cursor: "pointer", color: "var(--text-muted)", fontWeight: 600 }}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <nav className="navbar" style={scrolled ? { boxShadow: "0 2px 20px rgba(176,122,90,0.10)" } : {}}>
     <Link
  to="/"
  className="navbar-logo"
  onClick={() => setMenuOpen(false)}
>
  <span className="logo-script">Ray</span>
  <span className="logo-text">FINE ORNATES</span>
</Link>
        

        <div className={`nav-links ${menuOpen ? "open" : ""}`}>
          <Link to="/"       className={loc.pathname === "/"        ? "active" : ""}>Home</Link>
          <Link to="/shop"   className={loc.pathname === "/shop"    ? "active" : ""}>Shop</Link>
          <Link to="/shop?cat=sale">Sale</Link>
          <Link to="/about"  className={loc.pathname === "/about"   ? "active" : ""}>About</Link>
          <Link to="/contact" className={loc.pathname === "/contact" ? "active" : ""}>Contact</Link>
          <Link to="/track"  className={loc.pathname === "/track"   ? "active" : ""}>Track Order</Link>
        </div>

        {/* Replace the nav-actions block in Navbar() with this */}
<div className="nav-actions">
  <CurrencyDropdown />
  <button className="nav-icon" onClick={() => setSearchOpen(true)} title="Search" style={{ background: "none", border: "none", cursor: "pointer" }}>
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  </button>
  <Link to="/wishlist" className="nav-icon" title="Wishlist">
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
    <span className="badge">{wishlist.length}</span>
  </Link>
  <button className="nav-icon" onClick={onCartOpen} title="Cart">
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
    <span className="badge">{cart.reduce((s, i) => s + i.quantity, 0)}</span>
  </button>
  <Link to="/account" className="nav-icon" title={user ? `Hi, ${user.name || "Account"}` : "Account"}>
    {user
      ? <span style={{ fontSize: "15px", fontWeight: 700, color: "var(--primary)" }}>{(user.name || user.email)[0].toUpperCase()}</span>
      : (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      )}
  </Link>
  <button className="hamburger" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
    {menuOpen ? (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    ) : (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" />
      </svg>
    )}
  </button>
</div>
      </nav>
    </>
  );
}


// ─────────────────────────────────────────────
// STAR RATING (small reusable display)
// ─────────────────────────────────────────────
function StarRating({ avg = 0, count = 0, size = 12 }) {
  if (!avg) return null;
  const rounded = Math.round(avg);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 6 }}>
      <span style={{ color: "#E8B84B", fontSize: size, letterSpacing: 1 }}>
        {"★".repeat(rounded)}{"☆".repeat(5 - rounded)}
      </span>
      {count > 0 && (
        <span style={{ fontSize: size - 1, color: "var(--text-light)" }}>({count})</span>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// SECTION DIVIDER
// ─────────────────────────────────────────────
function SectionDivider({ subtitle, title }) {
  return (
    <div style={{ textAlign: "center", marginBottom: "52px" }}>
      <p className="section-subtitle">{subtitle}</p>
      <h2 className="section-title">{title}</h2>
      <div className="section-divider">
        <div className="section-divider-line"></div>
        <div className="section-divider-diamond"></div>
        <div className="section-divider-line"></div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// TRUST STRIP
// ─────────────────────────────────────────────
function TrustStrip() {
  return (
    <div className="trust-strip">
      {[
        { icon: "🚚", title: "Free Delivery",    sub: "On all orders" },
        { icon: "💎", title: "Handcrafted",      sub: "Jaipur artisans" },
        { icon: "🌍", title: "Shipped Globally", sub: "140+ countries" },
        { icon: "🔒", title: "Secure Payment",   sub: "100% safe" },
      ].map(item => (
        <div className="trust-item" key={item.title}>
          <div className="trust-item-icon">{item.icon}</div>
          <div className="trust-item-title">{item.title}</div>
          <div className="trust-item-sub">{item.sub}</div>
        </div>
      ))}
    </div>
  );
}
function HeroTrustRow() {
  const items = [
    { icon: "🔒", label: "Secure Checkout" },
    { icon: "↩", label: "Easy Returns" },
    { icon: "🌍", label: "Worldwide Shipping" },
  ];
  return (
    <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 20 }}>
      {items.map(i => (
        <span key={i.label} style={{
          display: "flex", alignItems: "center", gap: 6,
          fontSize: 11, fontWeight: 600, letterSpacing: "0.5px",
          color: "var(--text-muted)", background: "rgba(255,255,255,0.6)",
          padding: "5px 12px", borderRadius: 20, border: "1px solid var(--border-light)",
        }}>
          <span>{i.icon}</span>{i.label}
        </span>
      ))}
    </div>
  );
}
// ─────────────────────────────────────────────
// PLATFORMS SECTION
// ─────────────────────────────────────────────
function PlatformsSection() {
  const platforms = [
    { icon: "📸", name: "Instagram", handle: "@rayfineornates",     url: "https://www.instagram.com/rayfineornates/" },
    { icon: "👍", name: "Facebook",  handle: "Ray Fine Ornates",    url: "https://www.facebook.com/rayfineornatesjewellery" },
    { icon: "📌", name: "Pinterest", handle: "rayfineornates",      url: "https://in.pinterest.com/rayfineornates/" },
  ];
  return (
    <div className="platforms-section">
   <div style={{ textAlign: "center", marginBottom: "36px" }}>
  <h2 className="section-title" style={{ fontSize: "clamp(20px,2.5vw,30px)", fontWeight: 700, fontStyle: "normal" }}>
    Find Us On
  </h2>
</div>
      <div className="platforms-grid" style={{ gap: "28px", flexWrap: "wrap" }}>
        {platforms.map(p => (
          <a key={p.name} href={p.url} target="_blank" rel="noreferrer" className="platform-item" style={{ textDecoration: "none" }}>
            <div className="platform-icon">{p.icon}</div>
            <span style={{ fontWeight: 600, color: "var(--text)", fontSize: "13px" }}>{p.name}</span>
            <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>{p.handle}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// HERO SLIDER
// ─────────────────────────────────────────────
function HeroSlider() {
  const [current, setCurrent] = useState(0);
  const next = useCallback(() => setCurrent(p => (p + 1) % HERO_SLIDES.length), []);
  useEffect(() => {
    const t = setInterval(next, 5000);
    return () => clearInterval(t);
  }, [next]);
  const slide = HERO_SLIDES[current];
  return (
    <section className="hero">
      {HERO_SLIDES.map((s, i) => (
        <div
          key={i}
          className={`hero-bg ${i === current ? "active" : "inactive"}`}
          style={{ backgroundImage: `url(${s.bg})` }}
        />
      ))}
      <div className="hero-overlay">
        <div className="hero-eyebrow" key={current + "eyebrow"}>
          <div className="hero-eyebrow-line" />
          <span className="hero-sub">{slide.eyebrow}</span>
        </div>
        <h1 key={current + "h1"}>{slide.title[0]}<br /><span>{slide.title[1]}</span></h1>
        <p className="hero-desc" key={current + "desc"}>{slide.desc}</p>
        <HeroTrustRow />
        <div className="hero-btns" key={current + "btns"}>
          <Link to="/shop" className="btn-primary">Explore Collection</Link>
          <Link to="/about" className="btn-outline">Our Story</Link>
        </div>
      </div>
      <div className="hero-dots">
        {HERO_SLIDES.map((_, i) => (
          <div key={i} className={`dot ${i === current ? "active" : ""}`} onClick={() => setCurrent(i)} />
        ))}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────
// ORDER TRACKING — connected to real Supabase `orders` table
// (previously this always returned found:false, regardless of input)
// ─────────────────────────────────────────────
const TRACK_SUPABASE_URL = "https://ajqqaeejotlghgilgajy.supabase.co";
const TRACK_SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFqcXFhZWVqb3RsZ2hnaWxnYWp5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwNjU2MTUsImV4cCI6MjA5NTY0MTYxNX0.fZ1MmCpMiQnwu7HsaK3zP4HXjxrLK6JseEZSUvIkreY";

async function fetchOrdersByIdOrPhone({ orderId, phone }) {
  let query = "orders?select=*";
  if (orderId.trim()) query += `&id=eq.${encodeURIComponent(orderId.trim())}`;
  else if (phone.trim()) query += `&phone=eq.${encodeURIComponent(phone.trim())}`;

  const res = await fetch(`${TRACK_SUPABASE_URL}/rest/v1/${query}`, {
    headers: {
      apikey: TRACK_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${TRACK_SUPABASE_ANON_KEY}`,
    },
  });
  if (!res.ok) throw new Error(`Lookup failed (${res.status})`);
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

const TRACK_STEPS = [
  { label: "Order Placed", icon: "🛍️" },
  { label: "Payment Confirmed", icon: "✅" },
  { label: "Packed & Dispatched", icon: "📦" },
  { label: "In Transit", icon: "🚚" },
  { label: "Out for Delivery", icon: "🏠" },
  { label: "Delivered", icon: "🎉" },
];
const TRACK_STATUS_STEP = { new: 1, processing: 2, shipped: 3, out_for_delivery: 4, delivered: 5, cancelled: -1 };

function OrderTracking() {
  const [orderId, setOrderId] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const trackOrder = async () => {
    if (!orderId.trim() && !phone.trim()) {
      setError("Please enter your Order ID or Phone Number.");
      return;
    }
    setError("");
    setLoading(true);
    setResult(null);
    try {
      const orders = await fetchOrdersByIdOrPhone({ orderId, phone });
      setResult({ found: orders.length > 0, orders });
    } catch (err) {
      setError("Could not check your order right now. Please try again or WhatsApp us.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    padding: "13px 16px", borderRadius: "6px", border: "1.5px solid var(--border, #d9ccc2)",
    fontSize: "14px", fontFamily: "inherit", outline: "none", background: "#fff",
    color: "var(--text, #2C2418)", transition: "border-color 0.2s", width: "100%", boxSizing: "border-box",
  };

  return (
    <div style={{ background: "linear-gradient(135deg, #fdf8f4 0%, #f5ede4 100%)", border: "1px solid var(--border-light)", borderRadius: "16px", padding: "36px 32px", maxWidth: "540px", margin: "0 auto" }}>
      <div style={{ textAlign: "center", marginBottom: "28px" }}>
        <div style={{ fontSize: "36px", marginBottom: "10px" }}>📦</div>
        <h3 style={{ fontFamily: "Cormorant Garamond, serif", fontSize: "26px", fontWeight: 500, color: "var(--text)", marginBottom: "6px" }}>Track Your Order</h3>
        <p style={{ fontSize: "13px", color: "var(--text-muted)", lineHeight: 1.6 }}>Enter your Order ID or registered phone number to check your delivery status.</p>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "16px" }}>
        <input
          id="trackOrderId"
          name="trackOrderId"
          placeholder="Order ID (e.g. RFO-2024-1234)"
          value={orderId}
          onChange={e => { setOrderId(e.target.value); setPhone(""); }}
          onKeyDown={e => e.key === "Enter" && trackOrder()}
          style={inputStyle}
          onFocus={e => e.target.style.borderColor = "var(--primary)"}
          onBlur={e => e.target.style.borderColor = "var(--border)"}
        />
        <div style={{ textAlign: "center", fontSize: "11px", color: "var(--text-muted)", letterSpacing: "1px" }}>— OR —</div>
        <input
          id="trackPhone"
          name="trackPhone"
          placeholder="Registered Phone Number"
          value={phone}
          onChange={e => { setPhone(e.target.value); setOrderId(""); }}
          onKeyDown={e => e.key === "Enter" && trackOrder()}
          style={inputStyle}
          onFocus={e => e.target.style.borderColor = "var(--primary)"}
          onBlur={e => e.target.style.borderColor = "var(--border)"}
        />
      </div>
      {error && <p style={{ color: "#c0392b", fontSize: "13px", marginBottom: "12px", textAlign: "center" }}>{error}</p>}
      <button
        onClick={trackOrder}
        disabled={loading}
        style={{ width: "100%", padding: "14px", background: loading ? "#c4a98a" : "var(--primary)", color: "#fff", border: "none", borderRadius: "6px", fontSize: "12px", fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase", cursor: loading ? "not-allowed" : "pointer", transition: "background 0.3s", marginBottom: "16px" }}
      >
        {loading ? "Tracking..." : "Track Order →"}
      </button>

      {result && !result.found && (
        <div style={{ background: "#fff8f5", border: "1px solid #f0ddd0", borderRadius: "10px", padding: "20px", textAlign: "center" }}>
          <div style={{ fontSize: "28px", marginBottom: "8px" }}>🔍</div>
          <p style={{ fontWeight: 600, color: "var(--text)", marginBottom: "6px", fontSize: "15px" }}>Order Not Found</p>
          <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "14px", lineHeight: 1.6 }}>We couldn't find this order. Please double-check your details or contact us on WhatsApp.</p>
          <a href="https://wa.me/918690666771" target="_blank" rel="noreferrer" style={{ display: "inline-block", padding: "10px 24px", background: "#25D366", color: "#fff", borderRadius: "6px", fontSize: "12px", fontWeight: 700, letterSpacing: "1.5px", textDecoration: "none", textTransform: "uppercase" }}>💬 WhatsApp Us</a>
        </div>
      )}

      {result?.found && result.orders.map(order => {
        const step = TRACK_STATUS_STEP[order.status] ?? 0;
        return (
          <div key={order.id} style={{ background: "#fff", border: "1px solid var(--border-light)", borderRadius: "12px", padding: "20px", marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
              <div>
                <p style={{ fontWeight: 700, color: "var(--text)", fontSize: 15 }}>{order.id}</p>
                <p style={{ fontSize: 12, color: "var(--text-muted)" }}>{order.customer_name || order.customer}</p>
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 20, background: "var(--cream)", color: "var(--primary)", textTransform: "capitalize" }}>
                {(order.status || "new").replace("_", " ")}
              </span>
            </div>

            {order.status !== "cancelled" ? (
              <div style={{ position: "relative", paddingLeft: 28 }}>
                <div style={{ position: "absolute", left: 11, top: 8, bottom: 8, width: 2, background: "var(--border-light)", borderRadius: 2 }} />
                {TRACK_STEPS.map((s, i) => {
                  const done = i < step;
                  const active = i === step;
                  return (
                    <div key={i} style={{ position: "relative", paddingBottom: i < TRACK_STEPS.length - 1 ? 12 : 0 }}>
                      <div style={{ position: "absolute", left: -28, top: 0, width: 22, height: 22, borderRadius: "50%", background: done ? "#7dba7d" : active ? "var(--primary)" : "var(--border-light)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, zIndex: 1 }}>
                        {done ? "✓" : s.icon}
                      </div>
                      <p style={{ fontSize: 12, fontWeight: active ? 700 : 400, color: done || active ? "var(--text)" : "var(--text-light)" }}>{s.label}</p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ fontSize: 12, color: "#c0392b", fontWeight: 600, textAlign: "center", padding: "6px 0" }}>✕ This order was cancelled</p>
            )}

            {order.courier_name && (
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--border-light)", background: "var(--cream)", borderRadius: 8, padding: "10px 12px" }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", marginBottom: 6 }}>📦 TRACKING INFO</p>
                <p style={{ fontSize: 12, color: "var(--text)", marginBottom: 4 }}><strong>Courier:</strong> {order.courier_name}</p>
                <p style={{ fontSize: 12, color: "var(--text)", marginBottom: 4 }}><strong>Tracking #:</strong> {order.tracking_number}</p>
                {order.estimated_delivery && <p style={{ fontSize: 12, color: "var(--text)" }}><strong>Est. Delivery:</strong> {order.estimated_delivery}</p>}
              </div>
            )}
          </div>
        );
      })}

      <p style={{ textAlign: "center", fontSize: "12px", color: "var(--text-muted)", marginTop: "14px" }}>
        Need help?{" "}
        <a href="https://wa.me/918690666771" target="_blank" rel="noreferrer" style={{ color: "var(--primary)", fontWeight: 600, textDecoration: "none" }}>WhatsApp us</a>
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────
// TRACK ORDER PAGE
// ─────────────────────────────────────────────
function TrackOrderPage() {
  return (
    <div className="page-content">
      <div className="shop-hero">
        <p className="section-subtitle" style={{ marginBottom: "12px" }}>Real-Time Updates</p>
        <h1>Track Your Order</h1>
        <p>Know exactly where your jewellery is</p>
      </div>
      <div style={{ padding: "60px 24px 100px" }}><OrderTracking /></div>
    </div>
  );
}



// ─────────────────────────────────────────────
// BESTSELLERS SECTION — horizontal scroll
// ─────────────────────────────────────────────
// ─────────────────────────────────────────────
function dedupeProducts(list) {
  const seen = new Set();
  return list.filter(p => {
    const key = `${(p.name || "").trim().toLowerCase()}-${p.price}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}


  function BestsellersSection({ cart, setCart, wishlist, setWishlist }) {
  const { products, loading } = useProducts();
  const MIN_TILES = 6;

  let products_bestsellers = dedupeProducts(
    products.filter(p => p.inStock && p.isBestseller)
  );

  // Fallback: top up with other in-stock products (trending first, then anything)
  // so the section never renders half-empty if fewer items are tagged "Bestseller".
  if (products_bestsellers.length < MIN_TILES) {
    const usedIds = new Set(products_bestsellers.map(p => p.id));
    const fillers = dedupeProducts(
      products.filter(p => p.inStock && !usedIds.has(p.id))
    ).sort((a, b) => (b.isTrending === a.isTrending ? 0 : b.isTrending ? 1 : -1));
    products_bestsellers = [...products_bestsellers, ...fillers].slice(0, MIN_TILES);
  } else {
    products_bestsellers = products_bestsellers.slice(0, 10);
  }
  return (
    <section style={{
      padding: "60px 0",
      background: "var(--cream)",
      minHeight: loading ? "400px" : "auto"
    }}>
  
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        padding: "0 40px 28px",
        minHeight: "80px"

 
      }}>
        <div>
          <p style={{ fontSize: "11px", letterSpacing: "2px", textTransform: "uppercase", color: "var(--primary)", fontWeight: 600, marginBottom: 6 }}>Most Loved</p>
          <h2 style={{ fontFamily: "Cormorant Garamond, serif", fontSize: "clamp(24px,3vw,36px)", fontWeight: 400, color: "var(--text)", lineHeight: 1.2 }}>Our Best Sellers</h2>
        </div>
        {!loading && (
          <Link to="/shop" style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", color: "var(--primary)", textDecoration: "none", borderBottom: "1px solid var(--primary)", paddingBottom: 2, whiteSpace: "nowrap" }}>View All</Link>
        )}
      </div>




         
        <div style={{
        display: "flex",
        gap: 14,
        overflowX: "auto",
        padding: "0 40px 16px",
        scrollSnapType: "x mandatory",
        WebkitOverflowScrolling: "touch",
        minHeight: loading ? "300px" : "auto"
      }}>
        {loading ? (
          [...Array(5)].map((_, i) => (
            <div key={i} style={{ minWidth: 200, maxWidth: 200, flexShrink: 0 }}>
              <SkeletonCard />
            </div>
          ))
       ) : (
          products_bestsellers.map(p => (
            <div key={p._id || p.id} style={{ minWidth: 200, maxWidth: 200, flexShrink: 0, scrollSnapAlign: "start", display: "flex", flexDirection: "column", height: "100%" }}>
              <ProductCard product={p} cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />
            </div>
          ))
        )}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────
// SHOP BY OCCASION — horizontal scroll
// ─────────────────────────────────────────────
function OccasionSection() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, []);

  return (
    <section style={{ padding: "60px 0", background: "#fff" }}>
      <style>{`
        @keyframes shimmer {
          0%   { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        .occ-tile {
          min-width: 150px;
          max-width: 150px;
          flex-shrink: 0;
          scroll-snap-align: start;
          position: relative;
          border-radius: 12px;
          overflow: hidden;
          aspect-ratio: 3/4;
          text-decoration: none;
          display: block;
          box-shadow: 0 4px 16px rgba(44,36,24,0.10);
          transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1),
                      box-shadow 0.3s ease;
        }
        .occ-tile:hover {
          transform: translateY(-6px) scale(1.03);
          box-shadow: 0 16px 36px rgba(44,36,24,0.20);
        }
        .occ-tile img {
          width: 100%; height: 100%;
          object-fit: cover; display: block;
          transition: transform 0.4s ease;
        }
        .occ-tile:hover img {
          transform: scale(1.06);
        }
        .occ-scroll::-webkit-scrollbar { display: none; }
      `}</style>

      {/* Header */}
      <div style={{
        display: "flex", justifyContent: "space-between",
        alignItems: "flex-end", padding: "0 24px 24px"
      }}>
        <div>
          <p style={{
            fontSize: "11px", letterSpacing: "2px", textTransform: "uppercase",
            color: "var(--primary)", fontWeight: 600, marginBottom: 6
          }}>
            Find Your Perfect Piece
          </p>
          <h2 style={{
            fontFamily: "Cormorant Garamond, serif",
            fontSize: "clamp(22px,3vw,34px)", fontWeight: 400,
            color: "var(--text)", lineHeight: 1.2, margin: 0
          }}>
            Shop by Occasion
          </h2>
        </div>
        <Link to="/shop" style={{
          fontSize: "11px", fontWeight: 700, letterSpacing: "1.5px",
          textTransform: "uppercase", color: "var(--primary)",
          textDecoration: "none", borderBottom: "1px solid var(--primary)",
          paddingBottom: 2, whiteSpace: "nowrap"
        }}>
          View All
        </Link>
      </div>

      {/* Tiles */}
      <div
        className="occ-scroll"
        style={{
          display: "flex", gap: 12,
          overflowX: "auto", padding: "4px 24px 16px",
          scrollSnapType: "x mandatory",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
        }}
      >
        {loading ? (
          [...Array(5)].map((_, i) => (
            <div key={i} style={{ minWidth: 150, maxWidth: 150, flexShrink: 0, scrollSnapAlign: "start" }}>
              <div style={{
                background: "linear-gradient(90deg,#e8dfd5 25%,#f0e8df 50%,#e8dfd5 75%)",
                backgroundSize: "200% 100%",
                animation: "shimmer 1.5s infinite",
                aspectRatio: "3/4", borderRadius: 12
              }} />
              <div style={{ height: 14, borderRadius: 6, background: "#e8dfd5", marginTop: 8, width: "60%", marginLeft: "auto", marginRight: "auto" }} />
            </div>
          ))
        ) : (
          OCCASIONS.map(occ => (
            <Link
              key={occ.key}
              to={occ.path}
              className="occ-tile"
            >
              <img
                src={occ.img}
                alt={occ.name}
                loading="lazy"
                onError={e => { e.target.src = `https://placehold.co/150x200/EDE5D8/8A7968?text=${occ.name}`; }}
              />

              {/* Gradient */}
              <div style={{
                position: "absolute", inset: 0,
                background: "linear-gradient(to top, rgba(30,22,14,0.82) 0%, rgba(30,22,14,0.10) 50%, transparent 100%)",
                pointerEvents: "none",
              }} />

              {/* Text */}
              <div style={{
                position: "absolute", bottom: 0, left: 0, right: 0,
                padding: "20px 10px 16px",
                display: "flex", flexDirection: "column",
                alignItems: "center", gap: 6,
                pointerEvents: "none",
              }}>
                <span style={{
                  fontFamily: "Cormorant Garamond, serif",
                  fontSize: 16, fontWeight: 600,
                  color: "#fff", letterSpacing: "0.3px",
                  textAlign: "center", lineHeight: 1.2,
                }}>
                  {occ.name}
                </span>
                <span style={{
                  fontFamily: "DM Sans, sans-serif",
                  fontSize: 9, fontWeight: 700,
                  letterSpacing: "2px", textTransform: "uppercase",
                  color: "rgba(255,255,255,0.75)",
                }}>
                  Shop Now ›
                </span>
              </div>
            </Link>
          ))
        )}
      </div>
    </section>
  );
}
// ─────────────────────────────────────────────
// SHOP BY CATEGORY — cat-square-grid (inline on home)
// ─────────────────────────────────────────────
function CategorySection() {
  return (
    <section className="categories-section">
      <SectionDivider subtitle="Browse by Style" title="Shop by Category" />
      <div className="cat-square-grid">
        {CATEGORIES.map(cat => (
          <Link to={cat.path} key={cat.name} className="cat-square-card">
            <LazyImage src={cat.img} alt={cat.name} />
            <div className="cat-square-overlay">
              <span className="cat-square-name">{cat.name}</span>
              <span className="cat-square-cta">Shop Now →</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
// ─────────────────────────────────────────────
// WRITE REVIEW MODAL
// ─────────────────────────────────────────────
function WriteReviewModal({ onClose, onSubmitted, defaultProduct }) {
  const [form, setForm] = useState({ name: "", product: defaultProduct || "", rating: 5, text: "" });
  const [sending, setSending] = useState(false);   
  const [error, setError] = useState("");  
  useBodyLock(true);

  const submit = async () => {
  if (!form.name.trim() || !form.text.trim()) {
    setError("Please fill in your name and review.");
    return;
  }
  setSending(true);
  setError("");
  try {
    const res = await fetch("https://rayfinesite-3.onrender.com/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (data.success) {
      onSubmitted(form); // ← form data wapas bhejo taaki turant dikhaya ja sake
    } else {
      setError(data.error || "Something went wrong. Please try again.");
    }
  } catch (err) {
    setError("Network error. Please try again.");
  }
  setSending(false);
};
  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(44,36,24,0.5)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px", backdropFilter: "blur(4px)" }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{ background: "#fff", width: "min(480px, 100%)", borderRadius: "12px", padding: "28px", boxShadow: "0 20px 60px rgba(44,36,24,0.2)" }}
      >
        <h3 style={{ fontFamily: "Playfair Display, serif", fontSize: "22px", fontWeight: 400, color: "var(--text)", marginBottom: "6px" }}>Write a Review</h3>
        <p style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "20px" }}>Your review will appear after approval.</p>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <input
            id="reviewerName"
            name="reviewerName"
            placeholder="Your Name *"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            style={{ padding: "12px 14px", border: "1.5px solid var(--border)", borderRadius: "6px", fontSize: "14px", outline: "none", fontFamily: "inherit" }}
          />
          <input
            id="reviewProduct"
            name="reviewProduct"
            placeholder="Product (optional, e.g. Kundan Jhumka Set)"
            value={form.product}
            onChange={e => setForm({ ...form, product: e.target.value })}
            style={{ padding: "12px 14px", border: "1.5px solid var(--border)", borderRadius: "6px", fontSize: "14px", outline: "none", fontFamily: "inherit" }}
          />
          <div>
            <label htmlFor="reviewRating" style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "1px", textTransform: "uppercase", color: "var(--text-muted)", display: "block", marginBottom: "6px" }}>Rating</label>
            <div id="reviewRating" style={{ display: "flex", gap: "6px" }}>
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  onClick={() => setForm({ ...form, rating: n })}
                  style={{ background: "none", border: "none", cursor: "pointer", fontSize: "26px", color: n <= form.rating ? "#E8B84B" : "#e0d8d0", padding: 0, lineHeight: 1 }}
                >★</button>
              ))}
            </div>
          </div>
          <textarea
            id="reviewText"
            name="reviewText"
            placeholder="Share your experience... *"
            rows={4}
            value={form.text}
            onChange={e => setForm({ ...form, text: e.target.value })}
            style={{ padding: "12px 14px", border: "1.5px solid var(--border)", borderRadius: "6px", fontSize: "14px", outline: "none", fontFamily: "inherit", resize: "vertical" }}
          />
        </div>

        {error && <p style={{ color: "#c0392b", fontSize: "12px", marginTop: "10px", fontWeight: 600 }}>{error}</p>}

        <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
          <button
            onClick={onClose}
            style={{ flex: 1, padding: "12px", border: "1.5px solid var(--border)", background: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: 600, color: "var(--text-muted)" }}
          >Cancel</button>
          <button
            onClick={submit}
            disabled={sending}
            className="am-btn-pri"
            style={{ flex: 1, padding: "12px", border: "none", background: "var(--primary)", color: "#fff", borderRadius: "6px", cursor: sending ? "not-allowed" : "pointer", fontSize: "12px", fontWeight: 700, letterSpacing: "1px" }}
          >{sending ? "Sending..." : "Submit Review"}</button>
        </div>
      </div>
    </div>
  );
}
// ─────────────────────────────────────────────
// REVIEWS SECTION — NEW, enhanced carousel
// ─────────────────────────────────────────────
function ReviewsSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showWriteModal, setShowWriteModal] = useState(false);
  const [realReviews, setRealReviews] = useState([]);
  const { showToast } = useToast();
  const VISIBLE = 3; // cards visible at once on desktop

   useEffect(() => {
    fetch("https://rayfinesite-3.onrender.com/api/reviews")
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data?.data) ? data.data : [];
        setRealReviews(list.map(r => ({
          name: r.name,
          text: r.text,
          product: r.product || "Ray Fine Ornates",
          rating: r.rating || 5,
        })));
      })
      .catch(() => {});
  }, []);

 

  // Real approved reviews first, then fallback hardcoded testimonials
  const allReviews = [...realReviews, ...TESTIMONIALS];
  const total = allReviews.length;

 // ✅ Fix — useCallback lagao
const goTo = useCallback((idx) => {
  setIsAnimating(prev => {
    if (prev) return prev; // already animating, skip
    return true;
  });
  setActiveIdx(prev => (idx + total) % total);
  setTimeout(() => setIsAnimating(false), 400);
}, [total]);

useEffect(() => {
  const t = setInterval(() => goTo(activeIdx + 1), 4500);
  return () => clearInterval(t);
}, [activeIdx, goTo]);
  const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

  return (
    <section style={{ padding: "80px 0", background: "linear-gradient(135deg, #fdf8f4 0%, #f0e8df 100%)", overflow: "hidden" }}>
      <SectionDivider subtitle="Customer Love" title="What They Say" />

      {/* Stats row */}
      <div style={{
        display: "flex", justifyContent: "center", gap: "60px",
        marginBottom: "32px", flexWrap: "wrap", padding: "0 40px",
      }}>
        {[
          { value: "10,000+", label: "Happy Customers" },
          { value: "4.9★",    label: "Average Rating" },
          { value: "140+",    label: "Countries Served" },
        ].map(stat => (
          <div key={stat.label} style={{ textAlign: "center" }}>
            <div style={{ fontFamily: "Cormorant Garamond, serif", fontSize: "clamp(28px, 4vw, 42px)", fontWeight: 500, color: "var(--primary)", lineHeight: 1 }}>{stat.value}</div>
            <div style={{ fontSize: "11px", letterSpacing: "2px", textTransform: "uppercase", color: "var(--text-muted)", marginTop: 6, fontWeight: 600 }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Write a review CTA */}
      <div style={{ textAlign: "center", marginBottom: "48px" }}>
        <button
          onClick={() => setShowWriteModal(true)}
          style={{
            padding: "10px 24px", borderRadius: "20px", border: "1.5px solid var(--primary)",
            background: "transparent", color: "var(--primary)", fontSize: "12px", fontWeight: 700,
            letterSpacing: "1px", cursor: "pointer", fontFamily: "inherit",
          }}
        >
          ✎ Write a Review
        </button>
      </div>

      {/* Carousel */}
      <div style={{ position: "relative", padding: "0 60px" }}>
        <div style={{
          display: "grid",
          gridTemplateColumns: `repeat(${VISIBLE}, 1fr)`,
          gap: "20px",
          transition: "opacity 0.4s ease",
          opacity: isAnimating ? 0.7 : 1,
        }}
          className="reviews-grid-responsive"
        >
          {Array.from({ length: VISIBLE }).map((_, offset) => {
            const review = allReviews[(activeIdx + offset) % total];
            return (
              <div
                key={(review.name || "") + offset}
                style={{
                  background: "#fff",
                  borderRadius: "16px",
                  padding: "32px 28px",
                  boxShadow: offset === 1
                    ? "0 16px 48px rgba(44,36,24,0.14)"
                    : "0 4px 20px rgba(44,36,24,0.07)",
                  border: offset === 1
                    ? "1.5px solid var(--primary)"
                    : "1px solid var(--border-light)",
                  transform: offset === 1 ? "translateY(-8px)" : "translateY(0)",
                  transition: "all 0.4s ease",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {offset === 1 && (
                  <div style={{
                    position: "absolute", top: 0, right: 0,
                    background: "var(--primary)", color: "#fff",
                    fontSize: "9px", fontWeight: 700, letterSpacing: "1.5px",
                    textTransform: "uppercase", padding: "5px 12px",
                    borderRadius: "0 0 0 8px",
                  }}>
                    ★ Featured
                  </div>
                )}
                <div style={{
                  fontSize: "64px", lineHeight: "40px", color: "var(--primary)",
                  opacity: 0.12, fontFamily: "Georgia, serif", marginBottom: 12,
                  fontWeight: 700,
                }}>
                  "
                </div>
                <div style={{ color: "#E8B84B", fontSize: "16px", marginBottom: 12, letterSpacing: "2px" }}>
                  {stars(review.rating)}
                </div>
                <p style={{
                  color: "var(--text-muted)", lineHeight: "1.75", fontSize: "14px",
                  fontStyle: "italic", marginBottom: 20, minHeight: "80px",
                }}>
                  "{review.text}"
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: "50%",
                    background: "linear-gradient(135deg, var(--primary), #E8B84B)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    color: "#fff", fontWeight: 700, fontSize: "16px",
                    fontFamily: "Cormorant Garamond, serif", flexShrink: 0,
                  }}>
                    {(review.name || "?")[0].toUpperCase()}
                  </div>
                  <div>
                    <p style={{ fontWeight: 700, color: "var(--text)", fontSize: "13px", marginBottom: 2 }}>{review.name}</p>
                    <p style={{ fontSize: "11px", color: "var(--primary)", fontWeight: 600 }}>Bought: {review.product}</p>
                  </div>
                </div>
                <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--border-light)", display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: "12px", color: "#27ae60", fontWeight: 700 }}>✓ Verified Purchase</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Prev / Next arrows */}
        {[
          { dir: -1, style: { left: 12 }, label: "←" },
          { dir:  1, style: { right: 12 }, label: "→" },
        ].map(({ dir, style, label }) => (
          <button
            key={label}
            onClick={() => goTo(activeIdx + dir)}
            style={{
              position: "absolute", top: "50%", transform: "translateY(-50%)",
              ...style,
              width: 40, height: 40, borderRadius: "50%",
              background: "#fff", border: "1.5px solid var(--border)",
              cursor: "pointer", fontSize: "18px", color: "var(--primary)",
              boxShadow: "0 4px 12px rgba(44,36,24,0.12)",
              display: "flex", alignItems: "center", justifyContent: "center",
              transition: "all 0.2s",
            }}
            onMouseEnter={e => { e.currentTarget.style.background = "var(--primary)"; e.currentTarget.style.color = "#fff"; }}
            onMouseLeave={e => { e.currentTarget.style.background = "#fff"; e.currentTarget.style.color = "var(--primary)"; }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Dots */}
      <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 32 }}>
        {allReviews.map((_, i) => (
          <button
            key={i}
            onClick={() => goTo(i)}
            style={{
              width: i === activeIdx ? 24 : 8,
              height: 8, borderRadius: "4px", border: "none",
              cursor: "pointer", transition: "all 0.3s",
              background: i === activeIdx ? "var(--primary)" : "rgba(176,122,90,0.25)",
            }}
          />
        ))}
      </div>

      {/* CTA */}
      <div style={{ textAlign: "center", marginTop: 48 }}>
        <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: 16 }}>
          Join 10,000+ happy customers across 140 countries
        </p>
        <Link to="/shop" className="btn-primary">Shop Our Collection</Link>
      </div>

    {showWriteModal && (
        <WriteReviewModal
          onClose={() => setShowWriteModal(false)}
          onSubmitted={(formData) => {
            // Customer ka original review turant list ke top pe daal do
            setRealReviews(prev => [{
              name: formData.name,
              text: formData.text,
              product: formData.product || "Ray Fine Ornates",
              rating: formData.rating,
            }, ...prev]);
            setActiveIdx(0); 
            setShowWriteModal(false);
            showToast("Thank you! Your review is now live.", "success");
          }}
        />
      )}


      {/* Responsive style override */}
      <style>{`
        @media (max-width: 768px) {
          .reviews-grid-responsive {
            grid-template-columns: 1fr !important;
          }
          .reviews-grid-responsive > *:not(:first-child) {
            display: none;
          }
        }
        @media (min-width: 769px) and (max-width: 1024px) {
          .reviews-grid-responsive {
            grid-template-columns: 1fr 1fr !important;
          }
          .reviews-grid-responsive > *:nth-child(3) {
            display: none;
          }
        }
      `}</style>
    </section>
  );
}
// ─────────────────────────────────────────────
// TRENDING SECTION — full grid from API
// ─────────────────────────────────────────────
function TrendingSection({ cart, setCart, wishlist, setWishlist }) {
  const { products, loading } = useProducts();
  const featured = dedupeProducts(
    products.filter(p => p.inStock && p.isTrending)
  )
  .map((p, i) => ({ ...p, isNew: i < 4 }))
  .slice(0, 8);
  
 return (
    <section className="featured-section" style={{ minHeight: loading ? "600px" : "auto" }}>
      <SectionDivider subtitle="Curated For You" title="Trending Now" />
      
      {loading ? (
        <div className="products-grid" style={{ padding: "0 40px 80px" }}>
          {[...Array(8)].map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : (
        <>
          <div className="products-grid" style={{ padding: "0 40px 80px" }}>
            {featured.map(p => (
              <ProductCard key={p._id || p.id} product={p} cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />
            ))}
          </div>
          <div style={{ textAlign: "center", marginBottom: "52px" }}>
            <Link to="/shop" className="btn-primary">View All Products</Link>
          </div>
        </>
      )}
 <style>{`
        @keyframes loading {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
    </section>
  );
}

// ─────────────────────────────────────────────
// RECENTLY VIEWED — shows products the customer already opened
// ─────────────────────────────────────────────
function RecentlyViewedSection({ cart, setCart, wishlist, setWishlist }) {
  const { viewed } = useRecentlyViewed();

  if (!viewed || viewed.length === 0) return null;

  return (
    <section style={{ padding: "60px 0", background: "var(--cream)" }}>
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "flex-end",
        padding: "0 40px 28px",
      }}>
        <div>
          <p style={{ fontSize: "11px", letterSpacing: "2px", textTransform: "uppercase", color: "var(--primary)", fontWeight: 600, marginBottom: 6 }}>
            Pick Up Where You Left Off
          </p>
          <h2 style={{ fontFamily: "Cormorant Garamond, serif", fontSize: "clamp(24px,3vw,36px)", fontWeight: 400, color: "var(--text)", lineHeight: 1.2 }}>
            Recently Viewed
          </h2>
        </div>
      </div>

      <div style={{
        display: "flex", gap: 14, overflowX: "auto",
        padding: "0 40px 16px", scrollSnapType: "x mandatory",
        WebkitOverflowScrolling: "touch",
      }}>
        {viewed.map(p => (
          <div key={p._id || p.id} style={{ minWidth: 200, maxWidth: 200, flexShrink: 0, scrollSnapAlign: "start" }}>
            <ProductCard product={p} cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />
          </div>
        ))}
      </div>
    </section>
  );
}

// ── PRODUCT-SPECIFIC REVIEWS ──
function ProductReviews({ product }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showWriteModal, setShowWriteModal] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    fetch("https://rayfinesite-3.onrender.com/api/reviews")
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data?.data) ? data.data : [];
        const productReviews = list.filter(r =>
          (r.product || "").toLowerCase().trim() === (product.name || "").toLowerCase().trim()
        );
        setReviews(productReviews);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [product.name]);

  const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "60px 24px 100px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28, flexWrap: "wrap", gap: 12 }}>
        <h3 style={{ fontFamily: "Cormorant Garamond, serif", fontSize: 26, fontWeight: 500, color: "var(--text)" }}>
          Reviews {reviews.length > 0 && `(${reviews.length})`}
        </h3>
        <button
          onClick={() => setShowWriteModal(true)}
          style={{ padding: "10px 22px", borderRadius: 20, border: "1.5px solid var(--primary)", background: "transparent", color: "var(--primary)", fontSize: 12, fontWeight: 700, letterSpacing: 1, cursor: "pointer", fontFamily: "inherit" }}
        >
          ✎ Write a Review
        </button>
      </div>

      {loading ? (
        <p style={{ color: "var(--text-muted)" }}>Loading reviews...</p>
      ) : reviews.length === 0 ? (
        <p style={{ color: "var(--text-muted)", fontStyle: "italic" }}>No reviews yet for this product. Be the first to write one!</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {reviews.map((r, i) => (
            <div key={i} style={{ background: "#fff", border: "1px solid var(--border-light)", borderRadius: 10, padding: "20px 22px" }}>
              <div style={{ color: "#E8B84B", fontSize: 14, marginBottom: 8 }}>{stars(r.rating || 5)}</div>
              <p style={{ color: "var(--text-muted)", lineHeight: 1.7, fontSize: 14, marginBottom: 10 }}>{r.text}</p>
              <p style={{ fontWeight: 700, fontSize: 13, color: "var(--text)" }}>{r.name}</p>
            </div>
          ))}
        </div>
      )}

      {showWriteModal && (
        <WriteReviewModal
          defaultProduct={product.name}
          onClose={() => setShowWriteModal(false)}
          onSubmitted={(formData) => {
            setReviews(prev => [{ name: formData.name, text: formData.text, product: formData.product, rating: formData.rating }, ...prev]);
            setShowWriteModal(false);
            showToast("Thank you! Your review is now live.", "success");
          }}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// QUICK VIEW MODAL
// ─────────────────────────────────────────────
function QuickViewModal({ product, onClose, cart, setCart, wishlist, setWishlist }) {
  const { currency } = useCurrency();
  const { showToast } = useToast();
  const { openCart } = useCartUI();
  const navigate = useNavigate();
  const ratings = useProductRatings();
  useBodyLock(true);
  const rating = ratings[(product.name || "").toLowerCase().trim()];
  const inCart = cart.find(c => c.id === product.id);
  const discount = product.originalPrice
    ? Math.round((1 - product.price / product.originalPrice) * 100)
    : null;
 
 const addToCart = () => {
    if (!product.inStock) return;
    const currentQty = inCart ? inCart.quantity : 0;
    if (product.stock > 0 && currentQty >= product.stock) {
      showToast(`Only ${product.stock} in stock — max reached`, "error");
      return;
    }
    if (inCart) {
      setCart(cart.map(c => c.id === product.id ? { ...c, quantity: c.quantity + 1 } : c));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
    showToast(`${product.name} added!`, "success");
    openCart();
    onClose();
  };
 
  return (
    <div
      onClick={(e) => { e.stopPropagation(); onClose(); }}
      style={{ position: "fixed", inset: 0, background: "rgba(44,36,24,0.55)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, backdropFilter: "blur(4px)" }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{ background: "#fff", width: "min(720px, 100%)", maxHeight: "90vh", overflowY: "auto", borderRadius: 14, display: "grid", gridTemplateColumns: "1fr 1fr", boxShadow: "0 24px 70px rgba(44,36,24,0.25)" }}
        className="quick-view-grid"
      >
        <div style={{ position: "relative", aspectRatio: "1/1" }}>
          <LazyImage src={product.image} alt={product.name} eager style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          {discount && <div className="sale-badge">-{discount}%</div>}
        </div>
        <div style={{ padding: 28, display: "flex", flexDirection: "column" }}>
          <button onClick={onClose} style={{ alignSelf: "flex-end", background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "var(--text-muted)" }}>✕</button>
          <p style={{ fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: "var(--primary)", fontWeight: 700, marginBottom: 8 }}>{product.category}</p>
          <h2 style={{ fontFamily: "Playfair Display, serif", fontSize: 24, fontWeight: 400, marginBottom: 8 }}>{product.name}</h2>
          {rating && <StarRating avg={rating.avg} count={rating.count} size={13} />}
          <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "10px 0 16px" }}>
            <span style={{ fontSize: 20, fontWeight: 700, color: "var(--primary)" }}>{formatPrice(product.price, currency)}</span>
            {product.originalPrice && <span style={{ fontSize: 14, color: "var(--text-light)", textDecoration: "line-through" }}>{formatPrice(product.originalPrice, currency)}</span>}
          </div>
          <p style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.7, marginBottom: 20, flex: 1 }}>
            {product.description?.substring(0, 180)}
          </p>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn-checkout" onClick={addToCart} disabled={!product.inStock} style={{ opacity: product.inStock ? 1 : 0.5 }}>
              {!product.inStock ? "Out of Stock" : inCart ? "✓ Added — Add More" : "Add to Cart"}
            </button>
            <button
              onClick={() => { onClose(); navigate(`/product/${product.id}`); }}
              style={{ padding: "0 18px", border: "1.5px solid var(--border)", background: "none", borderRadius: 2, fontSize: 11, fontWeight: 700, letterSpacing: 1, cursor: "pointer", color: "var(--text-muted)", whiteSpace: "nowrap" }}
            >
              Full Details
            </button>
          </div>
        </div>
      </div>
      <style>{`
        @media (max-width: 640px) {
          .quick-view-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

// ─────────────────────────────────────────────
// PRODUCT CARD (single source of truth — badges, ratings, wishlist, quick view)
// ─────────────────────────────────────────────
function ProductCard({ product, cart, setCart, wishlist, setWishlist }) {
  const { currency } = useCurrency();
  const { showToast } = useToast();
  const { openCart } = useCartUI();
  const navigate = useNavigate();
  const ratings = useProductRatings();
  const [hovered, setHovered] = useState(false);
  const [quickView, setQuickView] = useState(false);

  const rating = ratings[(product.name || "").toLowerCase().trim()];
  const inWishlist = wishlist.find(w => w.id === product.id);
  const inCart = cart.find(c => c.id === product.id);
  const discount = product.originalPrice
    ? Math.round((1 - product.price / product.originalPrice) * 100)
    : null;

const addToCart = (e) => {
    e.stopPropagation();
    if (!product.inStock) return;
    const currentQty = inCart ? inCart.quantity : 0;
    if (product.stock > 0 && currentQty >= product.stock) {
      showToast(`Only ${product.stock} in stock — max reached`, "error");
      return;
    }
    if (inCart) {
      setCart(cart.map(c => c.id === product.id ? { ...c, quantity: c.quantity + 1 } : c));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
    showToast(`${product.name} added!`, "success");
    openCart();
  };

  const toggleWishlist = (e) => {
    e.stopPropagation();
    if (inWishlist) {
      setWishlist(wishlist.filter(w => w.id !== product.id));
      showToast("Removed from wishlist", "error");
    } else {
      setWishlist([...wishlist, product]);
      showToast("Added to wishlist ♥", "success");
    }
  };

  return (
    <div
      className="product-card"
      onClick={() => navigate(`/product/${product.id}`)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ cursor: "pointer", opacity: product.inStock ? 1 : 0.7 }}
    >
      <div className="product-img-wrap">
        <LazyImage src={product.image} alt={product.name} />
        <button className={`wishlist-btn ${inWishlist ? "active" : ""}`} onClick={toggleWishlist}>
          {inWishlist ? "❤️" : "🤍"}
        </button>
        <button
          className="eye-btn"
          onClick={(e) => { e.stopPropagation(); setQuickView(true); }}
          title="Quick View"
        >
          👁
        </button>

        {/* Badge priority: Out of stock > Sale > New > Bestseller */}
        {!product.inStock && <div className="sale-badge" style={{ background: "#555" }}>Out of Stock</div>}
        {discount && product.inStock && <div className="sale-badge">-{discount}%</div>}
        {!discount && product.isNew && product.inStock && <div className="sale-badge" style={{ background: "#2C2418" }}>✨ New</div>}
        {!discount && !product.isNew && product.isBestseller && product.inStock && <div className="sale-badge" style={{ background: "#8B6914" }}>⭐ Bestseller</div>}

        <div className="product-category-tag">{product.category}</div>
        {product.inStock && (
          <button
            className="quick-add-btn"
            onClick={addToCart}
            style={{
              position: "absolute", bottom: 0, left: 0, right: 0,
              padding: "12px", background: "rgba(44,36,24,0.9)", color: "#fff",
              border: "none", cursor: "pointer", fontSize: "11px", fontWeight: 700,
              letterSpacing: "2px", textTransform: "uppercase",
              transform: hovered ? "translateY(0)" : "translateY(100%)",
              transition: "transform 0.3s ease",
            }}
          >
            {inCart ? "✓ Added" : "Quick Add +"}
          </button>
        )}
      </div>
      <div className="product-info">
        <h4>{product.name}</h4>
        {rating ? (
          <StarRating avg={rating.avg} count={rating.count} />
        ) : (
          <p style={{ fontSize: 11, color: "var(--text-light)", marginBottom: 6 }}>No reviews yet</p>
        )}
        <p className="product-desc">{product.description?.substring(0, 75)}...</p>
        {product.variants && (
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 10 }}>
            {product.variants.slice(0, 3).map(v => (
              <span key={v} style={{ fontSize: "10px", background: "var(--cream)", padding: "2px 8px", borderRadius: "10px", color: "var(--text-muted)" }}>{v}</span>
            ))}
          </div>
        )}
        <div className="price-wrap">
          <span className="price-current">{formatPrice(product.price, currency)}</span>
          {product.originalPrice && <span className="price-original">{formatPrice(product.originalPrice, currency)}</span>}
        </div>

        {/* AUDIT FIX (Grid-Level Urgency): low-stock signal on the tile itself,
            matching the same threshold used on the PDP. */}
        {product.inStock && product.stock > 0 && product.stock <= 5 && (
          <p style={{ fontSize: 10, fontWeight: 700, color: "#c0392b", marginBottom: 6 }}>
            ⚡ Only {product.stock} left
          </p>
        )}

        {/* AUDIT FIX (Collection — CTA contrast + Buy Now): filled Add to Cart
            (was low-contrast outline) + a WhatsApp quick-buy button, matching
            the dual Add to Cart / WhatsApp pattern already on the PDP. */}
        <div style={{ display: "flex", gap: 6 }}>
          <button
            className={`btn-add-cart ${inCart ? "added" : ""}`}
            onClick={addToCart}
            disabled={!product.inStock}
            style={{ flex: 1 }}
          >
            {!product.inStock ? "Out of Stock" : inCart ? "✓ Added" : "Add to Cart"}
          </button>
          {product.inStock && (
            <a
              href={`https://wa.me/918690666771?text=${encodeURIComponent(`Hi, I'm interested in ${product.name} (${formatPrice(product.price, currency)})`)}`}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              title="Buy via WhatsApp"
              style={{
                width: 36, height: 36, flexShrink: 0, borderRadius: 2,
                background: "#25D366", display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: 14, color: "#fff",
              }}
            >
              💬
            </a>
          )}
        </div>
      </div>

      {quickView && (
        <QuickViewModal
          product={product}
          onClose={() => setQuickView(false)}
          cart={cart} setCart={setCart}
          wishlist={wishlist} setWishlist={setWishlist}
        />
      )}
    </div>
  );
}
// ─────────────────────────────────────────────
// HOME PAGE
// ─────────────────────────────────────────────
function Home({ cart, setCart, wishlist, setWishlist }) {
  return (
    <>
      <HeroSlider />

      <div className="sale-banner">
        <span>🔥 SALE IS LIVE — Shop Now!</span>
        <Link to="/shop?cat=sale" className="sale-banner-btn">Shop Sale</Link>
      </div>

      <TrustStrip />
      <WorldwideStrip />

      {/* 1. Shop by Occasion — horizontal scroll */}
     <OccasionSection />
      {/* 2. Best Sellers — horizontal scroll */}
      <BestsellersSection cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />

      {/* 3. Shop by Category — grid */}
      <CategorySection />

      {/* 4. Trending Now — product grid */}
      <TrendingSection cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />

      {/* 4.5. Recently Viewed */}
      <RecentlyViewedSection cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />

      {/* 5. Reviews / Testimonials — carousel */}
      <ReviewsSection />

      {/* 6. Social Platforms */}
      <PlatformsSection />
    </>
  );
}

// ─────────────────────────────────────────────
// SHOP PAGE
// ─────────────────────────────────────────────
function Shop({ cart, setCart, wishlist, setWishlist }) {
  const [searchParams] = useSearchParams();
  const { currency } = useCurrency();
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [occasion, setOccasion] = useState("All");
  const [sort, setSort] = useState("default");
  const [showInStock, setShowInStock] = useState(false);
  const [priceRange, setPriceRange] = useState([0, 50000]);
  const [showFilters, setShowFilters] = useState(false);
  const { products, loading } = useProducts();

  useEffect(() => {
    const cat = searchParams.get("cat");
    const occ = searchParams.get("occasion");
    const q   = searchParams.get("search");

    if (occ) {
      setOccasion(occ);
      setCategory("All");
    } else if (cat) {
      setCategory(cat);
      setOccasion("All");
    } else {
      setCategory("All");
      setOccasion("All");
    }
    if (q) setSearch(q); else setSearch("");
  }, [searchParams]);

  let filtered = products.filter(p => {
    
    // Category filter
    const matchCat =
      category === "All"   ? true :
      category === "sale"  ? !!p.originalPrice :
      (p.category || "").toLowerCase().trim() === category.toLowerCase().trim();

    // Occasion filter — case-insensitive exact match on p.occasion
    const matchOccasion =
      occasion === "All"
        ? true
        : (p.occasion || "").toLowerCase().trim() === occasion.toLowerCase().trim();

    const matchSearch = (p.name || "").toLowerCase().includes(search.toLowerCase());
    const matchStock  = showInStock ? p.inStock : true;
    const matchPrice  = p.price >= priceRange[0] && p.price <= priceRange[1];

    return matchCat && matchOccasion && matchSearch && matchStock && matchPrice;
  });

  if (sort === "low")    filtered = [...filtered].sort((a, b) => a.price - b.price);
  if (sort === "high")   filtered = [...filtered].sort((a, b) => b.price - a.price);
  if (sort === "newest") filtered = [...filtered].reverse();

  const clearAll = () => {
    setSearch(""); setCategory("All");
    setOccasion("All"); setPriceRange([0, 50000]);
  };

  return (
    <div className="shop-page">
      <div className="shop-hero">
        <p className="section-subtitle" style={{ marginBottom: "12px" }}>Handcrafted in Jaipur</p>
        <h1>Our Collection</h1>
        <p>
          {occasion !== "All"
            ? `✨ ${occasion} Jewellery`
            : "Discover timeless pieces crafted with love"}
        </p>
      </div>

      {/* Active occasion pill — easy dismiss */}
      {occasion !== "All" && (
        <div style={{ padding: "12px 40px 0", display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            background: "var(--cream)", border: "1.5px solid var(--primary)",
            color: "var(--primary)", padding: "6px 14px", borderRadius: "20px",
            fontSize: "12px", fontWeight: 700, letterSpacing: "1px"
          }}>
            Occasion: {occasion}
            <button
              onClick={clearAll}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--primary)", fontSize: "14px", padding: 0, lineHeight: 1 }}
            >✕</button>
          </span>
        </div>
      )}

      <div className="shop-controls">
        <input
          id="shopSearch"
          name="shopSearch"
          className="shop-search"
          placeholder="🔍 Search jewellery..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select id="shopSort" name="shopSort" className="shop-sort" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="default">Sort: Featured</option>
          <option value="newest">Sort: Newest</option>
          <option value="low">Price: Low to High</option>
          <option value="high">Price: High to Low</option>
        </select>
        <button
          onClick={() => setShowInStock(!showInStock)}
          style={{ padding: "10px 18px", borderRadius: "2px", border: "none", cursor: "pointer", background: showInStock ? "var(--text)" : "var(--cream)", color: showInStock ? "#fff" : "var(--text-muted)", fontWeight: 600, fontSize: "11px", letterSpacing: "1.5px", textTransform: "uppercase", minHeight: "44px" }}
        >
          {showInStock ? "✓ In Stock" : "All Products"}
        </button>
        <button
          onClick={() => setShowFilters(!showFilters)}
          style={{ padding: "10px 18px", borderRadius: "2px", border: "1.5px solid var(--border)", cursor: "pointer", background: showFilters ? "var(--cream)" : "transparent", color: "var(--text-muted)", fontWeight: 600, fontSize: "11px", letterSpacing: "1.5px", textTransform: "uppercase", minHeight: "44px" }}
        >
          ⚙ Filters
        </button>
      </div>

    {showFilters && (
  <div style={{ padding: "20px 40px", background: "var(--cream)", borderBottom: "1px solid var(--border-light)" }}>
    <p style={{ fontSize: "12px", fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 12 }}>
      Price Range: {formatPrice(priceRange[0], currency)} – {formatPrice(priceRange[1], currency)}
    </p>
          <div style={{ display: "flex", gap: 16, alignItems: "center", maxWidth: 400 }}>
            <input
              id="priceRange"
              name="priceRange"
              type="range" min={0} max={50000} step={500} value={priceRange[1]}
              onChange={e => setPriceRange([priceRange[0], Number(e.target.value)])}
              style={{ flex: 1, accentColor: "var(--primary)" }}
            />
            <button
              onClick={() => setPriceRange([0, 50000])}
              style={{ padding: "6px 14px", fontSize: "11px", fontWeight: 700, letterSpacing: "1px", textTransform: "uppercase", background: "transparent", border: "1.5px solid var(--border)", borderRadius: "2px", cursor: "pointer", color: "var(--text-muted)" }}
            >Reset</button>
          </div>
        </div>
      )}

      {/* Category tabs — only show when no occasion filter active */}
      {occasion === "All" && (
        <div className="category-tabs">
        {["All", "Earring", "Necklace", "Pendants", "Bracelet", "Bangles", "Ring", "Anklet", "Gemstone Charms","Temple Accessories", "Sale"].map(cat => (
            <button
              key={cat}
              className={`cat-tab ${(cat === "Sale" ? category === "sale" : category === cat) ? "active" : ""}`}
              onClick={() => setCategory(cat === "Sale" ? "sale" : cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {!loading && (
        <p style={{ textAlign: "right", padding: "0 40px 16px", fontSize: "12px", color: "var(--text-muted)", fontWeight: 600 }}>
          {filtered.length} piece{filtered.length !== 1 ? "s" : ""} found
        </p>
      )}

      {loading && (
        <p style={{ textAlign: "center", padding: "80px", color: "var(--text-muted)", fontFamily: "Cormorant Garamond, serif", fontSize: "22px", fontStyle: "italic" }}>
          Loading collection...
        </p>
      )}

      {!loading && (
        <div className="products-grid" style={{ padding: "0 40px 80px" }}>
          {filtered.map(p => (
            <ProductCard
              key={p._id || p.id} product={p}
              cart={cart} setCart={setCart}
              wishlist={wishlist} setWishlist={setWishlist}
            />
          ))}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div style={{ textAlign: "center", padding: "80px 20px" }}>
          <div style={{ fontSize: "48px", marginBottom: 16 }}>🔍</div>
          <p style={{ color: "var(--text-muted)", fontFamily: "Cormorant Garamond, serif", fontSize: "22px", fontStyle: "italic", marginBottom: 20 }}>
            No pieces found for "{occasion !== "All" ? occasion : category}".
          </p>
          <button onClick={clearAll} className="btn-primary">Clear Filters</button>
        </div>
      )}
    </div>
  );
}
// ─────────────────────────────────────────────
// WISHLIST
// ─────────────────────────────────────────────
function Wishlist({ wishlist, setWishlist, cart, setCart }) {
  return (
    <div className="shop-page">
      <div className="shop-hero">
        <h1>Your Wishlist</h1>
        <p>{wishlist.length} item{wishlist.length !== 1 ? "s" : ""} saved</p>
      </div>
      {wishlist.length === 0 ? (
        <div style={{ textAlign: "center", padding: "100px 20px" }}>
          <div style={{ fontSize: "56px", marginBottom: "20px" }}>🤍</div>
          <p style={{ color: "var(--text-muted)", fontSize: "18px", marginBottom: "28px", fontFamily: "Cormorant Garamond, serif", fontStyle: "italic" }}>No items saved yet</p>
          <Link to="/shop" className="btn-primary">Explore Collection</Link>
        </div>
      ) : (
        <>
          <div className="products-grid" style={{ padding: "40px" }}>
            {wishlist.map(p => (
              <ProductCard key={p._id || p.id} product={p} cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />
            ))}
          </div>
          <div style={{ textAlign: "center", padding: "0 0 60px" }}>
            <button
              onClick={() => {
                wishlist.forEach(p => {
                  if (p.inStock) {
                    setCart(prev => {
                      const exists = prev.find(c => c.id === (p._id || p.id));
                      return exists
                        ? prev.map(c => c.id === (p._id || p.id) ? { ...c, quantity: c.quantity + 1 } : c)
                        : [...prev, { ...p, id: p._id || p.id, quantity: 1 }];
                    });
                  }
                });
              }}
              className="btn-primary"
            >
              Add All to Cart
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// ABOUT
// ─────────────────────────────────────────────
function About() {
  const aboutPlatforms = [
    { icon: "📸", name: "Instagram", url: "https://www.instagram.com/rayfineornates/",             handle: "@rayfineornates" },
    { icon: "👍", name: "Facebook",  url: "https://www.facebook.com/rayfineornatesjewellery",      handle: "Ray Fine Ornates" },
    { icon: "📌", name: "Pinterest", url: "https://in.pinterest.com/rayfineornates/",              handle: "rayfineornates" },
  ];
  return (
    <div className="page-content">
      <div className="shop-hero">
        <p className="section-subtitle" style={{ marginBottom: "12px" }}>Est. 2021 · Jaipur, India</p>
        <h1>Our Story</h1>
        <p>Crafting elegance since 2021</p>
      </div>
      <div className="about-grid">
        <div className="about-text">
          <h2>Who We Are</h2>
          <p>Ray Fine Ornates is a luxury fashion jewellery brand based in the heart of Johari Bazar, Jaipur — India's jewellery capital. We believe every woman deserves to feel like royalty.</p>
          <p>Our pieces are crafted with precision, using the finest materials to create jewellery that is both timeless and contemporary. From delicate studs to statement necklaces, each piece tells a story.</p>
          <h2>Our Promise</h2>
          <p>Quality you can feel. Beauty you can see. Service you can trust. We stand behind every piece we create with our dedication to craftsmanship and customer satisfaction.</p>
          <h2>Worldwide Reach</h2>
          <p>We ship to 140+ countries across the globe. From India to the USA, UAE to Australia — our jewellery reaches every corner of the world.</p>
        </div>
        <div className="about-image">
          <img src="https://images.unsplash.com/photo-1602173574767-37ac01994b2a?w=800&q=80" alt="Ray Fine Ornates" />
        </div>
      </div>
      <div style={{ background: "var(--cream)", padding: "60px 40px", borderTop: "1px solid var(--border-light)", borderBottom: "1px solid var(--border-light)" }}>
        <div style={{ textAlign: "center", marginBottom: "36px" }}>
          <p className="section-subtitle">Find Us Everywhere</p>
          <h2 className="section-title" style={{ fontSize: "clamp(22px, 3vw, 36px)" }}>Available On</h2>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "20px", maxWidth: "960px", margin: "0 auto" }}>
          {aboutPlatforms.map(p => (
            <a
              key={p.name}
              href={p.url}
              target="_blank"
              rel="noreferrer"
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "24px 20px", background: "#fff", border: "1px solid var(--border-light)", borderRadius: "12px", textDecoration: "none", minWidth: "120px", flex: "1 1 120px", maxWidth: "140px", transition: "all 0.3s" }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = "var(--primary)"; e.currentTarget.style.transform = "translateY(-4px)"; e.currentTarget.style.boxShadow = "0 8px 24px rgba(176,122,90,0.15)"; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--border-light)"; e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
            >
              <div style={{ fontSize: "28px" }}>{p.icon}</div>
              <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text)", textAlign: "center" }}>{p.name}</span>
              <span style={{ fontSize: "10px", color: "var(--text-muted)", textAlign: "center", letterSpacing: "0.5px" }}>{p.handle}</span>
            </a>
          ))}
        </div>
      </div>
      <div className="about-stats">
        {[["2021", "Founded"], ["10,000+", "Happy Customers"], ["140+", "Countries Shipped"]].map(([n, l]) => (
          <div className="stat-box" key={l}><h3>{n}</h3><p>{l}</p></div>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// CONTACT
// ─────────────────────────────────────────────
function Contact() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(null); // "success" | "error" | null

  const handleSend = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setStatus({ type: "error", text: "Please fill in all fields." });
      return;
    }
    setSending(true);
    setStatus(null);
    try {
      const res = await fetch("https://rayfinesite-3.onrender.com/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        setStatus({ type: "success", text: "Message sent! We'll get back to you soon." });
        setForm({ name: "", email: "", message: "" });
      } else {
        setStatus({ type: "error", text: data.error || "Something went wrong. Please try again." });
      }
    } catch (err) {
      setStatus({ type: "error", text: "Network error. Please try again or WhatsApp us directly." });
    }
    setSending(false);
  };

  return (
    <div className="page-content">
      <div className="shop-hero">
        <h1>Get in Touch</h1>
        <p>We'd love to hear from you</p>
      </div>
      <div className="contact-grid">
        <div className="contact-info">
          <h2>Contact Information</h2>
          <div className="contact-item">📧 <a href="mailto:info@rayfineornates.com">info@rayfineornates.com</a></div>
          <div className="contact-item">📍 223, 1st Floor, Haldiyon Ka Rasta, Johari Bazar, Jaipur 302003<br />(Mon–Sat, 10:00 AM – 7:00 PM)</div>
          <div className="contact-item" style={{ marginTop: "12px" }}>
            <Link to="/track" style={{ color: "var(--primary)", fontWeight: 700, textDecoration: "none", fontSize: "14px" }}>📦 Track Your Order →</Link>
          </div>
          <div className="social-links">
            <a href="https://www.instagram.com/rayfineornates/" target="_blank" rel="noreferrer">Instagram</a>
            <a href="https://www.facebook.com/rayfineornatesjewellery" target="_blank" rel="noreferrer">Facebook</a>
            <a href="https://in.pinterest.com/rayfineornates/" target="_blank" rel="noreferrer">Pinterest</a>
          </div>
        </div>
        <div className="contact-form">
          <input id="contactName" name="contactName" placeholder="Your Name"    value={form.name}    onChange={e => setForm({ ...form, name: e.target.value })} />
          <input id="contactEmail" name="contactEmail" placeholder="Your Email"   value={form.email}   onChange={e => setForm({ ...form, email: e.target.value })} />
          <textarea id="contactMessage" name="contactMessage" placeholder="Your Message" rows={5} value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} />
          {status && (
            <p style={{ color: status.type === "success" ? "#27ae60" : "#c0392b", fontSize: "13px", fontWeight: 600, margin: "-4px 0 4px" }}>
              {status.text}
            </p>
          )}
          <button className="btn-primary" onClick={handleSend} disabled={sending}>
            {sending ? "Sending..." : "Send Message"}
          </button>
        </div>
      </div>
    </div>
  );
}
// ─────────────────────────────────────────────
// TERMS
// ─────────────────────────────────────────────
function Terms() {
  return (
    <div className="page-content">
      <div className="shop-hero">
        <h1>Terms &amp; Conditions</h1>
        <p>Ray Fine Ornates Policies &amp; Information</p>
      </div>
      <div style={{ maxWidth: "1000px", margin: "40px auto", padding: "20px 40px", lineHeight: "1.8" }}>
        <h2 style={{ fontFamily: "Cormorant Garamond, serif", color: "var(--primary)", fontSize: "32px", fontWeight: 400, marginBottom: "24px" }}>Terms &amp; Conditions</h2>
        {[
          ["1. General Information",    "Ray Fine Ornates is a Jaipur-based jewelry brand specializing in handcrafted jewelry made with precious, semi-precious, natural, and lab-created stones. All products are handcrafted and may have slight variations, making each piece unique."],
          ["2. Product Information",    "We make every effort to display product images, colors, materials, and descriptions accurately. However, slight differences may occur due to lighting, screen settings, photography, and the handmade nature of our jewelry."],
          ["3. Pricing",               "All prices displayed on the website are subject to change without prior notice."],
          ["4. Orders & Payments",     "Orders are confirmed only after successful payment verification."],
          ["5. Shipping & Delivery",   "We aim to dispatch orders within the mentioned processing time. Delivery timelines may vary."],
          ["6. Returns & Exchanges",   "We accept returns or exchanges only according to our Return Policy."],
          ["7. Handmade Disclaimer",   "Slight irregularities are natural characteristics of handmade jewelry and should not be considered defects."],
          ["8. Intellectual Property", "All website content belongs to Ray Fine Ornates and may not be copied without written permission."],
          ["9. Privacy",               "Customer information is kept secure and used only for order processing and communication."],
          ["10. Governing Law",        "These Terms are governed by the laws of India. Disputes are subject to Jaipur jurisdiction."],
        ].map(([title, text]) => (
          <div key={title} style={{ marginBottom: "24px" }}>
            <h3 style={{ fontFamily: "Cormorant Garamond, serif", color: "var(--text)", fontSize: "20px", fontWeight: 500, marginBottom: "8px" }}>{title}</h3>
            <p style={{ color: "var(--text-muted)", lineHeight: "1.9" }}>{text}</p>
          </div>
        ))}
        <hr style={{ margin: "48px 0", borderColor: "var(--border-light)" }} />
        <h2 style={{ fontFamily: "Cormorant Garamond, serif", color: "var(--primary)", fontSize: "32px", fontWeight: 400, marginBottom: "24px" }}>Refund &amp; Cancellation Policy</h2>
        <p style={{ color: "var(--text-muted)", marginBottom: "16px" }}>Customers may request order cancellation within 24 hours by contacting us at <strong>+91 8690666771</strong>. Refunds are accepted only in genuine cases such as damaged packages or incorrect products.</p>
        <hr style={{ margin: "48px 0", borderColor: "var(--border-light)" }} />
        <h2 style={{ fontFamily: "Cormorant Garamond, serif", color: "var(--primary)", fontSize: "32px", fontWeight: 400, marginBottom: "24px" }}>Frequently Asked Questions</h2>
        {[
          ["What type of jewelry does Ray Fine Ornates offer?", "We specialize in handcrafted gold-plated jewelry featuring precious, semi-precious, natural, and lab-created stones."],
          ["Do you ship internationally?", "Yes, we ship worldwide to 140+ countries."],
          ["Can I cancel my order?", "Yes, within 24 hours of placing the order by contacting us at +91 8690666771."],
          ["How should I care for my jewelry?", "Keep away from water and perfumes, store in a dry airtight pouch."],
          ["Where is your store located?", "223, 1st Floor, Memiyon Ka Darwaja, Haldiyon Ka Rasta, Johari Bazar, Jaipur – 302003."],
        ].map(([q, a]) => (
          <details key={q} style={{ marginBottom: "10px", padding: "14px 18px", border: "1px solid var(--border-light)", borderRadius: "8px", background: "#fff" }}>
            <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: "15px", color: "var(--text)" }}>{q}</summary>
            <p style={{ marginTop: "12px", color: "var(--text-muted)", lineHeight: "1.7" }}>{a}</p>
          </details>
        ))}
        <hr style={{ margin: "48px 0", borderColor: "var(--border-light)" }} />
        <div style={{ background: "var(--cream)", padding: "24px", borderRadius: "8px", border: "1px solid var(--border-light)" }}>
          <h3 style={{ fontFamily: "Cormorant Garamond, serif", color: "var(--primary)", fontSize: "22px", marginBottom: "12px" }}>Contact Information</h3>
          <p style={{ color: "var(--text-muted)" }}><strong>Phone:</strong> +91 8690666771</p>
          <p style={{ color: "var(--text-muted)" }}><strong>Address:</strong> 223, 1st Floor, Haldiyon Ka Rasta, Johari Bazar, Jaipur – 302003</p>
          <p style={{ color: "var(--text-muted)", marginBottom: "16px" }}><strong>Hours:</strong> Monday–Saturday, 10:00 AM–7:00 PM</p>
          <a href="https://wa.me/918690666771" target="_blank" rel="noreferrer" className="btn-primary">WhatsApp Us</a>
        </div>
      </div>
    </div>
  );
}
// ─────────────────────────────────────────────
// NOT FOUND (404)
// ─────────────────────────────────────────────
function NotFound() {
  return (
    <div className="page-content" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh", textAlign: "center", padding: "60px 20px" }}>
      <div>
        <div style={{ fontSize: "56px", marginBottom: "16px" }}>💎</div>
        <h1 style={{ fontFamily: "Playfair Display, serif", fontSize: "clamp(32px, 5vw, 48px)", fontWeight: 300, fontStyle: "italic", color: "var(--text)", marginBottom: "12px" }}>
          Page Not Found
        </h1>
        <p style={{ color: "var(--text-muted)", fontSize: "14px", marginBottom: "32px", maxWidth: "400px", margin: "0 auto 32px" }}>
          The page you're looking for doesn't exist or may have been moved.
        </p>
        <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
          <Link to="/" className="btn-primary">Back to Home</Link>
          <Link to="/shop" className="btn-outline" style={{ color: "var(--primary)", borderColor: "var(--primary)" }}>Shop Collection</Link>
        </div>
      </div>
    </div>
  );
}
// ─────────────────────────────────────────────
// FOOTER
// ─────────────────────────────────────────────
function Footer() {
  const navigate = useNavigate();
  return (
    <footer className="footer">
      <div className="footer-grid">
        <div>
          <h4>Ray Fine Ornates</h4>
          <p className="footer-brand-desc">Luxury fashion jewellery crafted for the modern woman. Handmade by artisans in the jewellery capital of India — Jaipur.</p>
          <p className="footer-brand-desc" style={{ marginTop: "8px", color: "var(--primary)", fontSize: "12px", letterSpacing: "1px" }}>Est. 2021 · Johari Bazar, Jaipur</p>
          <div className="footer-social">
            <a href="https://www.instagram.com/rayfineornates/" target="_blank" rel="noreferrer">Instagram</a>
            <a href="https://www.facebook.com/rayfineornatesjewellery" target="_blank" rel="noreferrer">Facebook</a>
            <a href="https://in.pinterest.com/rayfineornates/" target="_blank" rel="noreferrer">Pinterest</a>
          </div>
          <div style={{ marginTop: "14px", display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {[
              { name: "Etsy", url: "https://www.etsy.com/in-en/shop/Rayfineornates" },
              { name: "eBay", url: "https://www.ebay.com/str/rayjewelrystore?_trksid=p4429486.m3561.l161211" },
              { name: "Alibaba", url: "https://in1106006028sfve.m.trustpass.alibaba.com/?wx_navbar_transparent=true&wx_screen_direc=portrait&productId=10000043022219&from=detail_company_card" },
              { name: "Amazon", url: "https://www.amazon.com/dp/B0H3KYLX1C" },
            ].map(p => (
              <a
                key={p.name}
                href={p.url}
                target="_blank"
                rel="noreferrer"
                style={{
                  fontSize: "10px", padding: "4px 12px", borderRadius: "2px",
                  border: "1px solid var(--border-light)", color: "var(--text-light)",
                  fontFamily: "DM Sans, sans-serif", letterSpacing: "1px",
                  textDecoration: "none", transition: "all 0.2s ease",
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = "var(--primary)"; e.currentTarget.style.color = "var(--primary)"; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--border-light)"; e.currentTarget.style.color = "var(--text-light)"; }}
              >
                {p.name}
              </a>
            ))}
</div>
 </div>

        <div>
          <h4>Quick Links</h4>
          <Link to="/">Home</Link>
          <Link to="/shop">Shop</Link>
          <Link to="/shop?cat=sale">Sale</Link>
          <Link to="/about">About Us</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/track">Track Order</Link>
          <Link to="/terms">Terms &amp; Conditions</Link>
        </div>

        <div>
          <h4>Categories</h4>
          {[
            { label: "Earrings", cat: "Earring" },
            { label: "Necklaces", cat: "Necklace" },
            { label: "Bracelets", cat: "Bracelet" },
            { label: "Rings", cat: "Ring" },
            { label: "Anklets", cat: "Anklet" },
            { label: "Gemstone Charms", cat: "Gemstone Charm" },
            { label: "Bangles", cat: "Bangles" },
            { label: "Pendants", cat: "Pendants" },
            
            { label: "Temple Accessories", cat: "Temple Accessories" },
                       
          ].map(c => (
            <Link to={`/shop?cat=${c.cat}`} key={c.label}>{c.label}</Link>
          ))}
        </div>

        <div>
          <h4>Contact Us</h4>
          <div className="footer-contact-item"><span className="footer-contact-icon">✉</span><span style={{ fontSize: "13px", color: "var(--text-muted)" }}>info@rayfineornates.com</span></div>
          <div className="footer-contact-item"><span className="footer-contact-icon">📍</span><span style={{ fontSize: "13px", color: "var(--text-muted)" }}>223, 1st Floor, Haldiyon Ka Rasta, Johari Bazar, Jaipur 302003</span></div>
          <div style={{ marginTop: "8px", color: "var(--text-muted)", fontSize: "12px" }}>Mon–Sat · 10:00 AM – 7:00 PM</div>
        </div>
      </div>

      <div
        className="footer-bottom"
        onClick={e => { if (e.detail === 3) navigate("/rfo-panel"); }}
        style={{ cursor: "default" }}
      >
        © 2021 Ray Fine Ornates. All rights reserved. &nbsp;|&nbsp; Designed with ❤️ in Jaipur
      </div>
    </footer>
  );
}
// ─────────────────────────────────────────────
// WHATSAPP FLOAT
// ─────────────────────────────────────────────
function WhatsAppFloat({ onOpenChat }) {
  return (
    <>
      <a href="https://wa.me/918690666771" target="_blank" rel="noreferrer" className="whatsapp-float" title="WhatsApp">
        <span style={{ fontSize: "28px" }}>💬</span>
      </a>
      <button className="chat-float-btn" onClick={onOpenChat} title="AI Chat">🤖</button>
    </>
  );
}

// ─────────────────────────────────────────────
// USER AUTH
// ─────────────────────────────────────────────
function useUserAuth() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("rfo_user")) || null; }
    catch { return null; }
  });
  const login = (userData) => { localStorage.setItem("rfo_user", JSON.stringify(userData)); setUser(userData); };
  const logout = () => { localStorage.removeItem("rfo_user"); setUser(null); };
  const signup = (userData) => {
    const users = JSON.parse(localStorage.getItem("rfo_users") || "[]");
    const exists = users.find(u => u.email === userData.email);
    if (exists) return { error: "Email already registered." };
    const newUser = { ...userData, id: Date.now() };
    users.push(newUser);
    localStorage.setItem("rfo_users", JSON.stringify(users));
    login(newUser);
    return { success: true };
  };
  const loginWithCredentials = (email, password) => {
    const users = JSON.parse(localStorage.getItem("rfo_users") || "[]");
    const found = users.find(u => u.email === email && u.password === password);
    if (!found) return { error: "Incorrect email or password." };
    login(found);
    return { success: true };
  };
  return { user, login, logout, signup, loginWithCredentials };
}

// ─────────────────────────────────────────────
// CUSTOMER ACCOUNT
// ─────────────────────────────────────────────
function CustomerAccount({ userAuth }) {
  const { user, logout, signup, loginWithCredentials } = userAuth;
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError("");
    if (!form.email || !form.password) { setError("Please fill all required fields."); return; }
    if (mode === "signup" && !form.name) { setError("Please enter your name."); return; }
    if (form.password.length < 6) { setError("Password must be at least 6 characters."); return; }
    setLoading(true);
    await new Promise(r => setTimeout(r, 500));
    const result = mode === "signup" ? signup(form) : loginWithCredentials(form.email, form.password);
    setLoading(false);
    if (result?.error) setError(result.error);
  };

  const inputStyle = {
    width: "100%", padding: "13px 16px", borderRadius: "6px",
    border: "1.5px solid var(--border)", fontSize: "14px", fontFamily: "inherit",
    outline: "none", background: "#fff", color: "var(--text)",
    boxSizing: "border-box", transition: "border-color 0.2s",
  };

  if (user) {
    return (
      <div className="page-content">
        <div className="shop-hero"><h1>My Account</h1><p>Welcome back, {user.name || user.email}</p></div>
        <div style={{ maxWidth: 480, margin: "60px auto", padding: "0 24px 80px" }}>
          <div style={{ background: "linear-gradient(135deg, #fdf8f4, #f5ede4)", border: "1px solid var(--border-light)", borderRadius: 16, padding: "40px 36px", textAlign: "center" }}>
            <div style={{ width: 72, height: 72, borderRadius: "50%", background: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, margin: "0 auto 20px", color: "#fff", fontFamily: "Cormorant Garamond, serif" }}>
              {(user.name || user.email)[0].toUpperCase()}
            </div>
            <h2 style={{ fontFamily: "Cormorant Garamond, serif", fontSize: 26, fontWeight: 500, color: "var(--text)", marginBottom: 6 }}>{user.name || "Valued Customer"}</h2>
            <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 32 }}>{user.email}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Link to="/track" style={{ display: "block", padding: "13px", background: "var(--primary)", color: "#fff", borderRadius: 6, fontSize: 12, fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", textDecoration: "none" }}>📦 Track My Order</Link>
              <Link to="/wishlist" style={{ display: "block", padding: "13px", background: "var(--cream)", color: "var(--text)", borderRadius: 6, fontSize: 12, fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", textDecoration: "none", border: "1.5px solid var(--border)" }}>🤍 My Wishlist</Link>
              <button onClick={logout} style={{ width: "100%", padding: 13, background: "transparent", color: "#c0392b", border: "1.5px solid #f5c6c6", borderRadius: 6, fontSize: 12, fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", cursor: "pointer" }}>Sign Out</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="shop-hero">
        <h1>{mode === "login" ? "Welcome Back" : "Create Account"}</h1>
        <p>{mode === "login" ? "Sign in to your account" : "Join Ray Fine Ornates"}</p>
      </div>
      <div style={{ maxWidth: 440, margin: "60px auto", padding: "0 24px 80px" }}>
        <div style={{ background: "linear-gradient(135deg, #fdf8f4, #f5ede4)", border: "1px solid var(--border-light)", borderRadius: 16, padding: "40px 36px" }}>
          <div style={{ display: "flex", background: "#fff", borderRadius: 8, padding: 4, marginBottom: 28, border: "1px solid var(--border-light)" }}>
            {["login", "signup"].map(m => (
              <button
                key={m}
                onClick={() => { setMode(m); setError(""); }}
                style={{ flex: 1, padding: "10px", borderRadius: 6, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 12, letterSpacing: "1.5px", textTransform: "uppercase", transition: "all 0.2s", background: mode === m ? "var(--primary)" : "transparent", color: mode === m ? "#fff" : "var(--text-muted)" }}
              >
                {m === "login" ? "Sign In" : "Sign Up"}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {mode === "signup" && (
              <input
                id="accName"
                name="accName"
                placeholder="Full Name *"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                style={inputStyle}
                onFocus={e => e.target.style.borderColor = "var(--primary)"}
                onBlur={e => e.target.style.borderColor = "var(--border)"}
              />
            )}
            <input
              id="accEmail"
              name="accEmail"
              placeholder="Email Address *"
              type="email"
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = "var(--primary)"}
              onBlur={e => e.target.style.borderColor = "var(--border)"}
            />
            <input
              id="accPassword"
              name="accPassword"
              placeholder="Password *"
              type="password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = "var(--primary)"}
              onBlur={e => e.target.style.borderColor = "var(--border)"}
              onKeyDown={e => e.key === "Enter" && handleSubmit()}
            />
          </div>
          {error && <p style={{ color: "#c0392b", fontSize: 13, marginTop: 12, textAlign: "center" }}>{error}</p>}
          <button
            onClick={handleSubmit}
            disabled={loading}
            style={{ width: "100%", marginTop: 20, padding: 14, background: loading ? "#c4a98a" : "var(--primary)", color: "#fff", border: "none", borderRadius: 6, fontSize: 12, fontWeight: 700, letterSpacing: "2px", textTransform: "uppercase", cursor: loading ? "not-allowed" : "pointer" }}
          >
            {loading ? "Please wait..." : mode === "login" ? "Sign In →" : "Create Account →"}
          </button>
          <p style={{ textAlign: "center", fontSize: 12, color: "var(--text-muted)", marginTop: 16 }}>
            {mode === "login" ? "New here? " : "Already have an account? "}
            <button
              onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}
              style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 700, cursor: "pointer", fontSize: 12 }}
            >
              {mode === "login" ? "Create account" : "Sign in"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}



// ─────────────────────────────────────────────
// PRODUCT GALLERY HELPER
// ─────────────────────────────────────────────
  const GALLERY_IMAGE_KEYS = ["image", "image2", "image3", "image4", "image5", "image6", "image7", "image8", "image9", "image10"];
function getProductGalleryUrls(product) {
  if (!product) return [];

  const fromSlots = GALLERY_IMAGE_KEYS
    .map(k => (product?.[k] || "").trim())
    .filter(Boolean);

  if (fromSlots.length) return fromSlots;

  // Fallback 1: comma-joined legacy field
  const legacy = (product?.image || "").split(",").map(s => s.trim()).filter(Boolean);
  if (legacy.length) return legacy;

  // Fallback 2: guaranteed — agar upar dono khaali hain, toh bhi
  // product.image ko as-is use karo (chahe khaali string hi kyun na ho)
  return product?.image ? [product.image] : [];
}

function ProductGallery({ product }) {
  const images = getProductGalleryUrls(product);
  const [active, setActive] = useState(0);

  const displayImages = images.length ? images : [""];

  return (
    <div>
      <div style={{ position: "relative", borderRadius: 12, overflow: "hidden", aspectRatio: "1/1" }}>
        <LazyImage src={displayImages[active]} alt="" eager style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
      {displayImages.length > 1 && (
        <div style={{ display: "flex", gap: 8, marginTop: 10, overflowX: "auto" }}>
          {displayImages.map((img, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              style={{
                width: 60, height: 60, flexShrink: 0, borderRadius: 6, overflow: "hidden",
                border: i === active ? "2px solid var(--primary)" : "1.5px solid var(--border-light)",
                padding: 0, cursor: "pointer", background: "none",
              }}
            >
              <LazyImage src={img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// RELATED PRODUCTS HELPER
// ─────────────────────────────────────────────
function RelatedProducts({ product, cart, setCart, wishlist, setWishlist }) {
  const { products } = useProducts();
  const related = products
    .filter(p => p.id !== product.id && p.category === product.category && p.inStock)
    .slice(0, 8);
    
  if (!related.length) return null;

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px 60px" }}>
      <h3 style={{ fontFamily: "Cormorant Garamond, serif", fontSize: 24, marginBottom: 20 }}>You May Also Like</h3>
      <div style={{ display: "flex", gap: 14, overflowX: "auto" }}>
        {related.map(p => (
          <div key={p.id} style={{ minWidth: 200, maxWidth: 200, flexShrink: 0 }}>
            <ProductCard product={p} cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// MAIN PRODUCT PAGE COMPONENT
// ─────────────────────────────────────────────
function ProductPage({ cart, setCart, wishlist, setWishlist }) {
  const { id } = useParams();
  const { products, loading } = useProducts();
  const { currency } = useCurrency();
  const { showToast } = useToast();
  const { openCart } = useCartUI();
  const ratings = useProductRatings();
  const { addViewed } = useRecentlyViewed();

  const product = products.find(p => p.id === id);
  const [selectedVariants, setSelectedVariants] = useState({});

  useEffect(() => {
    if (!product?.variantGroups) return;
    const defaults = {};
    product.variantGroups.forEach(g => { defaults[g.name] = g.values[0]; });
    setSelectedVariants(defaults);
  }, [product?.id]);

  useEffect(() => {
    if (product) addViewed(product);
    window.scrollTo(0, 0);
  }, [product, addViewed]);

  // ✅ GUARDS YAHAN — product.xxx ko chhoone se PEHLE
  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "120px 20px", fontFamily: "Cormorant Garamond, serif", fontSize: 22, fontStyle: "italic", color: "var(--text-muted)" }}>
        Loading product...
      </div>
    );
  }

  if (!product) {
    return (
      <div style={{ textAlign: "center", padding: "100px 20px" }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>💎</div>
        <p style={{ color: "var(--text-muted)", fontFamily: "Cormorant Garamond, serif", fontSize: 22, fontStyle: "italic", marginBottom: 20 }}>
          Product not found.
        </p>
        <Link to="/shop" className="btn-primary">Back to Shop</Link>
      </div>
    );
  }

  // ✅ ab yahan se product.xxx safe hai
  const rating = ratings[(product.name || "").toLowerCase().trim()];
  const inCart = cart.find(c => c.id === product.id);
  const inWishlist = wishlist.find(w => w.id === product.id);

  const discountPct = product.originalPrice
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : null;

  const badges = [];
  if (product.isBestseller) badges.push({ label: "Bestseller", bg: "#c0392b" });
  if (product.isNew) badges.push({ label: "New", bg: "#2c7a4b" });
  if (discountPct) badges.push({ label: `${discountPct}% OFF`, bg: "var(--primary)" });

const addToCart = (e) => {
    e.stopPropagation();
    if (!product.inStock) return;
    const currentQty = inCart ? inCart.quantity : 0;
    if (product.stock > 0 && currentQty >= product.stock) {
      showToast(`Only ${product.stock} in stock — max reached`, "error");
      return;
    }
    if (inCart) {
      setCart(cart.map(c => c.id === product.id ? { ...c, quantity: c.quantity + 1 } : c));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
    showToast(`${product.name} added!`, "success");
    openCart();
  };

  const toggleWishlist = () => {
    if (inWishlist) {
      setWishlist(wishlist.filter(w => w.id !== product.id));
      showToast("Removed from wishlist", "error");
    } else {
      setWishlist([...wishlist, product]);
      showToast("Added to wishlist ♥", "success");
    }
  };

  return (
    <div className="page-content">
      {/* Breadcrumb */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 24px 20px", fontSize: 12, color: "var(--text-muted)" }}>
        <Link to="/" style={{ color: "var(--text-muted)", textDecoration: "none" }}>Home</Link>
        {" / "}
        <Link to="/shop" style={{ color: "var(--text-muted)", textDecoration: "none" }}>Shop</Link>
        {" / "}
        <span style={{ color: "var(--text)" }}>{product.name}</span>
      </div>

      {/* Product Main Grid */}
      <div
        className="product-page-grid"
        style={{
          maxWidth: 1100, margin: "0 auto", padding: "0 24px 60px",
          display: "grid", gridTemplateColumns: "1fr 1fr", gap: 48,
        }}
      >
        <div style={{ position: "relative" }}>
          {/* AUDIT FIX (Tier 1 - Visual Content): badge overlay on the gallery,
              matching homepage tile treatment (top-left, stacked if multiple). */}
          {badges.length > 0 && (
            <div style={{ position: "absolute", top: 12, left: 12, zIndex: 2, display: "flex", flexDirection: "column", gap: 6 }}>
              {badges.map(b => (
                <span key={b.label} style={{
                  background: b.bg, color: "#fff", fontSize: 10, fontWeight: 700,
                  letterSpacing: 1, textTransform: "uppercase", padding: "4px 10px", borderRadius: 3,
                }}>
                  {b.label}
                </span>
              ))}
            </div>
          )}
          {/* NOTE: gallery still needs to expand from single image to 6+ images
              per product per audit Fix #9 — that's a content/data task, not a template one. */}
          <ProductGallery product={product} />
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <p style={{ fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: "var(--primary)", fontWeight: 700, marginBottom: 10 }}>
            {product.category}
          </p>
          <h1 style={{ fontFamily: "Playfair Display, serif", fontSize: "clamp(26px,3vw,36px)", fontWeight: 400, color: "var(--text)", marginBottom: 10 }}>
            {product.name}
          </h1>

          {/* AUDIT FIX (Tier 4 - Reviews & Social Proof): always render a rating
              line. Falls back to a clickable "Be the first to review" prompt instead
              of silently disappearing when a product has no reviews yet — closes the
              "zero reviews visible" gap flagged as CRITICAL. */}
          {rating ? (
            <StarRating avg={rating.avg} count={rating.count} size={14} />
          ) : (
            <a href="#reviews" style={{ fontSize: 12, color: "var(--text-muted)", textDecoration: "underline" }}>
              Be the first to review this piece
            </a>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "14px 0 6px" }}>
            <span style={{ fontSize: 26, fontWeight: 700, color: "var(--primary)" }}>
              {formatPrice(product.price, currency)}
            </span>
            {product.originalPrice && (
              <span style={{ fontSize: 16, color: "var(--text-light)", textDecoration: "line-through" }}>
                {formatPrice(product.originalPrice, currency)}
              </span>
            )}
            {/* AUDIT FIX (Sale/Promo Consistency): explicit discount % shown
                at the point of decision, not just the homepage hero. */}
            {discountPct && (
              <span style={{ fontSize: 11, fontWeight: 700, color: "#c0392b" }}>
                {discountPct}% OFF
              </span>
            )}
          </div>
{product.variantGroups?.length > 0 && (
  <div style={{ marginBottom: 24 }}>
    {product.variantGroups.map(g => (
      <div key={g.name} style={{ marginBottom: 14 }}>
        <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 8 }}>
          {g.name}: <span style={{ color: "var(--text)", textTransform: "none" }}>{selectedVariants[g.name]}</span>
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {g.values.map(v => (
            <button key={v} onClick={() => setSelectedVariants(prev => ({ ...prev, [g.name]: v }))}
              style={{
                padding: "8px 16px", borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                border: selectedVariants[g.name] === v ? "1.5px solid var(--primary)" : "1.5px solid var(--border)",
                background: selectedVariants[g.name] === v ? "var(--primary)" : "#fff",
                color: selectedVariants[g.name] === v ? "#fff" : "var(--text-muted)",
              }}>{v}</button>
          ))}
        </div>
      </div>
    ))}
  </div>
)}
          {/* AUDIT FIX (Tier 6 - Urgency & Scarcity): was previously the only
              urgency signal on the page and only fired at stock<=5. Kept, plus a
              gentle always-on shipping-cutoff line for products with healthy stock,
              so the "Urgency & Scarcity: MISSING (0/10)" tier has something above the fold. */}
          {product.inStock && product.stock <= 5 && (
            <p style={{ fontSize: 12, fontWeight: 700, color: "#c0392b", marginBottom: 4 }}>
              ⚡ Only {product.stock} left in stock — order soon
            </p>
          )}
          {product.inStock && (
            <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 16 }}>
              🚚 Order within {product.dispatchCutoffHours || 12} hrs for next-day dispatch
            </p>
          )}

          <PincodeChecker />

          <p style={{ fontSize: 14, color: "var(--text-muted)", lineHeight: 1.8, marginBottom: 24 }}>
            {product.description}
          </p>

          {product.variants && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 24 }}>
              {product.variants.map(v => (
                <span key={v} style={{ fontSize: 11, background: "var(--cream)", padding: "5px 12px", borderRadius: 14, color: "var(--text-muted)", fontWeight: 600 }}>
                  {v}
                </span>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            <a
              href={`https://wa.me/918690666771?text=${encodeURIComponent(`Hi, I'm interested in ${product.name} (${formatPrice(product.price, currency)})`)}`}
              target="_blank"
              rel="noreferrer"
              style={{
                flex: 1, textAlign: "center", padding: "14px", background: "#25D366",
                color: "#fff", borderRadius: 4, fontSize: 11, fontWeight: 700,
                letterSpacing: 2, textTransform: "uppercase", textDecoration: "none",
                display: "inline-flex", alignItems: "center", justifyContent: "center"
              }}
            >
              💬 Buy via WhatsApp
            </a>

            {/* AUDIT FIX (CTA contrast): filled, high-contrast button instead of
                the low-contrast outline style flagged on homepage/collection tiles. */}
            <button
              onClick={addToCart}
              disabled={!product.inStock}
              className="btn-checkout"
              style={{
                flex: 1, opacity: product.inStock ? 1 : 0.5,
                background: "var(--primary)", color: "#fff", border: "none",
              }}
            >
              {!product.inStock ? "Out of Stock" : inCart ? "✓ Added — Add More" : "Add to Cart"}
            </button>

            <button
              onClick={toggleWishlist}
              title="Wishlist"
              style={{
                width: 52, height: 48, border: "1.5px solid var(--border)",
                background: inWishlist ? "var(--cream)" : "#fff",
                borderRadius: 6, cursor: "pointer", fontSize: 18,
              }}
            >
              {inWishlist ? "❤️" : "🤍"}
            </button>
          </div>

          {/* AUDIT FIX (Tier 3 - Trust & Security Badges): sits directly below
              the CTA row (not just after a big description block) since this is
              the moment a buyer is deciding whether to trust the checkout. */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
            {[
              { icon: "🔒", label: "Secure Payment" },
              { icon: "🔄", label: "Easy Exchange" },
              { icon: "🌍", label: "Ships Worldwide" },
              { icon: "✅", label: "Certified Authentic" },
            ].map(b => (
              <span key={b.label} style={{
                display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600,
                color: "var(--text-muted)", background: "var(--blush)", padding: "6px 12px",
                borderRadius: 20, border: "1px solid var(--border-light)",
              }}>
                {b.icon} {b.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Related Products Section */}
      <RelatedProducts
        product={product}
        cart={cart}
        setCart={setCart}
        wishlist={wishlist}
        setWishlist={setWishlist}
      />

      {/* AUDIT FIX (Tier 4 - Reviews & Social Proof): ProductReviews component
          already existed in the file but was never mounted on the PDP, so the
          "Be the first to review this piece" link above had nowhere to go. */}
      <div id="reviews">
        <ProductReviews product={product} />
      </div>

      <style>{`
        @media (max-width: 768px) {
          .product-page-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

// ─────────────────────────────────────────────
// APP INNER
// ─────────────────────────────────────────────
function AppInner() {
  const loc = useLocation();
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [currency, setCurrency] = useState(CURRENCIES[0]);
  const [viewed, setViewed] = useState([]);
 const [appliedCoupon, setAppliedCoupon] = useState(null);
  const userAuth = useUserAuth();
  const adminAuth = useAdminAuth();
  const isAdminPage = loc.pathname === "/rfo-panel" || loc.pathname === "/login";

  const addViewed = useCallback((product) => {
    setViewed(prev => {
      const filtered = prev.filter(p => p.id !== product.id);
      return [product, ...filtered].slice(0, 10);
    });
  }, []);

  const showToast = useCallback((message, type = "success") => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  const openCart = useCallback(() => setCartOpen(true), []);

  useEffect(() => {
    const keys = [];
    const handler = (e) => {
      keys.push(e.key);
      if (keys.length > 3) keys.shift();
      if (keys.join("") === "rfo") window.location.href = "/login";
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency }}>
      <CartUIContext.Provider value={{ openCart }}>
        <RecentlyViewedContext.Provider value={{ viewed, addViewed }}>
          <ToastContext.Provider value={{ showToast }}>

            {!isAdminPage && (
              <div style={{ position: "sticky", top: 0, zIndex: 1001 }}>
                <AnnouncementBar />
                <Navbar cart={cart} wishlist={wishlist} onCartOpen={openCart} user={userAuth.user}  />
  
             
              </div>
            )}

            {!isAdminPage && <CartDrawer cart={cart} setCart={setCart} open={cartOpen} onClose={() => setCartOpen(false)} appliedCoupon={appliedCoupon}
    setAppliedCoupon={setAppliedCoupon} />
)}
          <Routes>
  <Route path="/"           element={<Home     cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />} />
  <Route path="/shop"       element={<Shop     cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />} />
  <Route path="/wishlist"   element={<Wishlist wishlist={wishlist} setWishlist={setWishlist} cart={cart} setCart={setCart} />} />
  <Route path="/account"    element={<CustomerAccount userAuth={userAuth} />} />
  <Route path="/about"      element={<About />} />
  <Route path="/contact"    element={<Contact />} />
  <Route path="/track"      element={<TrackOrderPage />} />
  <Route path="/terms"      element={<Terms />} />
  <Route
    path="/checkout"
    element={
      <Checkout
        cart={cart}
        setCart={setCart}
        appliedCoupon={appliedCoupon}
        setAppliedCoupon={setAppliedCoupon}
      />
    }
  />
  <Route path="/product/:id" element={<ProductPage cart={cart} setCart={setCart} wishlist={wishlist} setWishlist={setWishlist} />} />
  <Route path="/login"      element={<Login adminAuth={adminAuth} />} />
  <Route
    path="/rfo-panel"
    element={
      adminAuth.isAdmin
        ? <RFOPanel onLogout={adminAuth.logoutAdmin} />
        : <Navigate to="/login" replace />
    }
  />
  <Route path="*" element={<NotFound />} />
</Routes>

            {!isAdminPage && <Footer />}
            {!isAdminPage && chatOpen && !cartOpen && <Chatbot onClose={() => setChatOpen(false)} />}
            {!isAdminPage && <WhatsAppFloat onOpenChat={() => setChatOpen(true)} />}
            <ToastContainer toasts={toasts} />

          </ToastContext.Provider>
        </RecentlyViewedContext.Provider>
      </CartUIContext.Provider>
    </CurrencyContext.Provider>
  );
}
// ─────────────────────────────────────────────
// APP ROOT
// ─────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <ProductsProvider>
        <ProductRatingsProvider>
          <AppInner />
        </ProductRatingsProvider>
      </ProductsProvider>
    </BrowserRouter>
  );
}
