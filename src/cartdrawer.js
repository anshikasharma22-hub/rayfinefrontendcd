import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

const SUPABASE_URL = "https://ajqqaeejotlghgilgajy.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFqcXFhZWVqb3RsZ2hnaWxnYWp5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwNjU2MTUsImV4cCI6MjA5NTY0MTYxNX0.fZ1MmCpMiQnwu7HsaK3zP4HXjxrLK6JseEZSUvIkreY";

async function fetchCoupon(code) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/coupons?code=eq.${encodeURIComponent(code.trim().toUpperCase())}&active=eq.true&select=*`,
    { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }
  );
  if (!res.ok) throw new Error("lookup failed");
  const data = await res.json();
  return Array.isArray(data) && data[0] ? data[0] : null;
}

// ✅ appliedCoupon + setAppliedCoupon ab PROPS hain (App.js se lifted) — CartDrawer aur
// Checkout dono ab isi shared state ko dekhte hain, taaki coupon checkout tak carry ho.
function CartDrawer({ cart, setCart, open, onClose, appliedCoupon, setAppliedCoupon }) {
  const navigate = useNavigate();
  const [coupon, setCoupon] = useState("");
  const [couponMsg, setCouponMsg] = useState("");
  const [checking, setChecking] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const itemCount = cart.reduce((s, i) => s + i.quantity, 0);

  // ✅ discount ab ek stored number nahi — har render pe LIVE calculate hota hai
  // current 'total' se, isliye cart change hone pe automatically sahi rehta hai.
  const discount = appliedCoupon
    ? appliedCoupon.discount_type === "percent"
      ? Math.round(total * (Number(appliedCoupon.discount_value) / 100))
      : Math.min(Number(appliedCoupon.discount_value), total)
    : 0;

  // ✅ cart empty ho jaaye toh coupon bhi clear kar do — stale state na reh jaaye
  useEffect(() => {
    if (cart.length === 0 && appliedCoupon) {
      setAppliedCoupon(null);
      setCoupon("");
      setCouponMsg("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.length]);

  const updateQty = (itemId, delta) => {
    setCart((prev) =>
      prev
        .map((p) => {
          if ((p._id || p.id) !== itemId) return p;
          const maxQty = Math.max(0, Number(p.stock) || 0);
          const nextQty = p.quantity + delta;
          const clamped = maxQty > 0 ? Math.min(nextQty, maxQty) : nextQty;
          return { ...p, quantity: clamped };
        })
        .filter((p) => p.quantity > 0)
    );
  };

  const removeItem = (itemId) => {
    setRemovingId(itemId);
    setTimeout(() => {
      setCart((prev) => prev.filter((p) => (p._id || p.id) !== itemId));
      setRemovingId(null);
    }, 220);
  };

  const applyCoupon = async () => {
    if (!coupon.trim() || checking) return;
    setChecking(true);
    setCouponMsg("");
    try {
      const found = await fetchCoupon(coupon);
      if (!found) {
        setAppliedCoupon(null);
        setCouponMsg("Invalid or expired coupon");
      } else {
        setAppliedCoupon(found); // ✅ pura coupon object store — code, discount_type, discount_value sab
        setCouponMsg("");
      }
    } catch {
      setAppliedCoupon(null);
      setCouponMsg("Could not verify coupon — try again");
    } finally {
      setChecking(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCoupon("");
    setCouponMsg("");
  };

  const proceedToCheckout = () => {
    onClose();
    navigate("/checkout");
  };

  return (
    <>
      <div className={`cart-overlay ${open ? "show" : ""}`} onClick={onClose} />

      <div className={`cart-drawer cart-drawer-v2 ${open ? "open" : ""}`}>
        <div className="cart-header cart-header-v2">
          <div>
            <h3 style={{ margin: 0 }}>Your Cart</h3>
            <span className="cart-header-count">
              {itemCount} item{itemCount !== 1 ? "s" : ""}
            </span>
          </div>
          <button className="cart-close" onClick={onClose}>✕</button>
        </div>

        <div style={{ flex: 1, overflowY: "auto" }}>
          {cart.length === 0 ? (
            <div className="cart-empty" style={{ padding: "60px 24px", textAlign: "center" }}>
              <div style={{ fontSize: 46, marginBottom: 14, opacity: 0.6 }}>🛍️</div>
              <h3 style={{ fontFamily: "Cormorant Garamond, serif", fontWeight: 500, marginBottom: 8 }}>
                Your cart is empty
              </h3>
              <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 20 }}>
                Looks like you haven't added anything yet.
              </p>
              <Link to="/shop" onClick={onClose} className="btn-primary" style={{ display: "inline-block" }}>
                Shop Now
              </Link>
            </div>
          ) : (
            <>
              <div style={{ padding: "6px 16px" }}>
                {cart.map((item) => {
                  const id = item._id || item.id;
                  return (
                    <div
                      className="cart-item cart-item-v2"
                      key={id + (item.selectedVariant || "")}
                      style={{
                        opacity: removingId === id ? 0 : 1,
                        transform: removingId === id ? "translateX(24px)" : "translateX(0)",
                      }}
                    >
                      <div className="cart-item-img-wrap">
                        <img src={item.image} alt={item.name} />
                      </div>
                      <div className="cart-item-info">
                        <p className="cart-item-name">{item.name}</p>
                        {item.selectedVariant && (
                          <span className="cart-item-variant">{item.selectedVariant}</span>
                        )}
                        <p className="cart-item-price">₹{(item.price * item.quantity).toLocaleString()}</p>
                        <div className="qty-controls qty-controls-v2">
                          <button onClick={() => updateQty(id, -1)}>−</button>
                          <span>{item.quantity}</span>
                          <button
                            onClick={() => updateQty(id, 1)}
                            disabled={Number(item.stock) > 0 && item.quantity >= Number(item.stock)}
                          >
                            +
                          </button>
                        </div>
                        {Number(item.stock) > 0 && item.quantity >= Number(item.stock) && (
                          <p style={{ fontSize: 10, color: "#c0392b", fontWeight: 600, marginTop: 4 }}>
                            Only {item.stock} in stock
                          </p>
                        )}
                      </div>
                      <button
                        className="cart-item-remove cart-item-remove-v2"
                        onClick={() => removeItem(id)}
                        title="Remove"
                      >
                        🗑
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="cart-coupon-v2">
                <p className="cart-coupon-label">Have a coupon?</p>
                {appliedCoupon ? (
                  <div className="cart-coupon-applied">
                    <span>🏷 <strong>{appliedCoupon.code}</strong> applied · saved ₹{discount.toLocaleString()}</span>
                    <button onClick={removeCoupon}>Remove</button>
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        placeholder="Enter coupon code"
                        value={coupon}
                        onChange={(e) => { setCoupon(e.target.value); setCouponMsg(""); }}
                        onKeyDown={(e) => e.key === "Enter" && applyCoupon()}
                        className="cart-coupon-input"
                      />
                      <button onClick={applyCoupon} disabled={checking} className="cart-coupon-btn">
                        {checking ? "…" : "Apply"}
                      </button>
                    </div>
                    {couponMsg && <p className="cart-coupon-msg">{couponMsg}</p>}
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="cart-footer cart-footer-v2">
            <div className="cart-savings">
              <span>Subtotal</span>
              <span>₹{total.toLocaleString()}</span>
            </div>
            {discount > 0 && (
              <div className="cart-savings" style={{ color: "#27ae60", fontWeight: 700 }}>
                <span>Discount</span>
                <span>−₹{discount.toLocaleString()}</span>
              </div>
            )}
            <div className="cart-total cart-total-v2">
              <span>Total</span>
              <strong>₹{(total - discount).toLocaleString()}</strong>
            </div>
            <button className="btn-checkout btn-checkout-v2" onClick={proceedToCheckout}>
              Proceed to Checkout →
            </button>
          </div>
        )}
      </div>

      <style>{`
        .cart-drawer-v2 { display:flex; flex-direction:column; }
        .cart-header-v2 { display:flex; justify-content:space-between; align-items:center; padding:18px 20px; border-bottom:1px solid var(--border-light); }
        .cart-header-count { font-size:11px; color:var(--text-muted); font-weight:600; letter-spacing:0.5px; }
        .cart-item-v2 { display:flex; gap:12px; padding:14px 4px; border-bottom:1px solid var(--border-light); align-items:flex-start; transition: opacity .2s ease, transform .2s ease; }
        .cart-item-img-wrap { width:68px; height:68px; border-radius:10px; overflow:hidden; flex-shrink:0; background:var(--cream); box-shadow:0 2px 8px rgba(44,36,24,0.08); }
        .cart-item-img-wrap img { width:100%; height:100%; object-fit:cover; }
        .cart-item-name { font-size:13px; font-weight:700; color:var(--text); margin-bottom:2px; }
        .cart-item-variant { font-size:10px; color:var(--text-muted); background:var(--cream); padding:2px 8px; border-radius:10px; display:inline-block; margin-bottom:4px; }
        .cart-item-price { font-size:13px; font-weight:700; color:var(--primary); margin:4px 0 8px; }
        .qty-controls-v2 { display:inline-flex; align-items:center; border:1.5px solid var(--border); border-radius:20px; overflow:hidden; }
        .qty-controls-v2 button { width:26px; height:26px; border:none; background:#fff; cursor:pointer; font-size:14px; color:var(--text); }
        .qty-controls-v2 button:hover { background:var(--cream); }
        .qty-controls-v2 span { width:28px; text-align:center; font-size:12px; font-weight:700; }
        .cart-item-remove-v2 { background:none; border:none; cursor:pointer; font-size:14px; color:var(--text-light); padding:6px; border-radius:6px; transition:all .15s; }
        .cart-item-remove-v2:hover { color:#c0392b; background:#fde8e8; }
        .cart-coupon-v2 { padding:16px 20px; border-top:1px dashed var(--border-light); }
        .cart-coupon-label { font-size:10px; font-weight:700; letter-spacing:1.5px; text-transform:uppercase; color:var(--text-muted); margin-bottom:8px; }
        .cart-coupon-input { flex:1; padding:10px 12px; font-size:12px; border:1.5px solid var(--border); border-radius:8px; outline:none; font-family:inherit; background:#fff; text-transform:uppercase; }
        .cart-coupon-input:focus { border-color:var(--primary); }
        .cart-coupon-btn { padding:10px 16px; background:var(--primary); color:#fff; border:none; border-radius:8px; font-size:11px; font-weight:700; cursor:pointer; white-space:nowrap; }
        .cart-coupon-btn:disabled { opacity:.6; cursor:not-allowed; }
        .cart-coupon-msg { font-size:11px; margin-top:6px; color:#c0392b; font-weight:600; }
        .cart-coupon-applied { display:flex; justify-content:space-between; align-items:center; gap:8px; background:#eafaf0; border:1px solid #cdeedb; padding:10px 14px; border-radius:8px; font-size:12px; color:#1e7a45; }
        .cart-coupon-applied button { background:none; border:none; color:#c0392b; font-size:11px; font-weight:700; cursor:pointer; }
        .cart-footer-v2 { padding:18px 20px 20px; border-top:1px solid var(--border-light); background:linear-gradient(180deg, #fff, var(--cream)); }
        .cart-savings { display:flex; justify-content:space-between; font-size:12px; color:var(--text-muted); margin-bottom:6px; }
        .cart-total-v2 { display:flex; justify-content:space-between; align-items:center; margin:10px 0 16px; padding-top:10px; border-top:1px solid var(--border-light); }
        .cart-total-v2 strong { font-family:"Cormorant Garamond", serif; font-size:26px; color:var(--primary); }
        .btn-checkout-v2 { width:100%; }
      `}</style>
    </>
  );
}

export default CartDrawer;
