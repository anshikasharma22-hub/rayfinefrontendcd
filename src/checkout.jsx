import React, { useState, useRef, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useCurrency } from "./App";

const API_BASE = process.env.REACT_APP_API_URL || "https://rayfinesite-3.onrender.com";

// Same Supabase project used everywhere else in the app.
const SUPABASE_URL = "https://ajqqaeejotlghgilgajy.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFqcXFhZWVqb3RsZ2hnaWxnYWp5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwNjU2MTUsImV4cCI6MjA5NTY0MTYxNX0.fZ1MmCpMiQnwu7HsaK3zP4HXjxrLK6JseEZSUvIkreY";

// Stripe publishable key — set this in your .env as REACT_APP_STRIPE_PUBLISHABLE_KEY
const STRIPE_PUBLISHABLE_KEY = process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY || "";

// localStorage key used to survive the full-page redirect to Stripe's hosted checkout.
const PENDING_ORDER_KEY = "rf_pending_stripe_order";

// Reads the real error message from a failed backend response so we can
// show / log WHY it failed (e.g. Razorpay 401 "Authentication failed")
// instead of a generic "could not reach server".
async function readApiError(res) {
  try {
    const data = await res.json();
    return data.error || data.message || `Server error (${res.status})`;
  } catch {
    return `Server error (${res.status})`;
  }
}

// Checks the LATEST stock straight from Supabase.
async function fetchLatestStock(ids) {
  if (!ids.length) return {};
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/rayfinedatabase?id=in.(${ids.join(",")})&select=id,stock,in_stock`,
    { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }
  );
  if (!res.ok) throw new Error("stock check failed");
  const rows = await res.json();
  const map = {};
  (Array.isArray(rows) ? rows : []).forEach(r => { map[r.id] = r; });
  return map;
}

// Decrements stock in Supabase for each cart item after a successful order.
// NOTE: ideally this should happen atomically on the backend inside
// /api/verify-payment / /api/verify-stripe-session.
async function decrementStockAfterOrder(cartItems) {
  await Promise.allSettled(
    cartItems.map(async (item) => {
      const id = item._id || item.id;
      const latest = await fetchLatestStock([id]);
      const row = latest[id];
      if (!row) return;
      const newStock = Math.max(0, (row.stock || 0) - item.quantity);
      await fetch(`${SUPABASE_URL}/rest/v1/rayfinedatabase?id=eq.${id}`, {
        method: "PATCH",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({ stock: newStock, in_stock: newStock > 0 }),
      });
    })
  );
}

// Writes the order into Supabase `orders` table.
async function saveOrderToSupabase({ orderId, customer, cart, total, giftWrap, giftNote, couponCode, couponDiscount, paymentMethod }) {
  const itemsSummary = cart.map(i => `${i.name} x${i.quantity}`).join(", ");
  const payload = {
    id: orderId,
    customer_name: customer.name,
    customer: customer.name,
    phone: customer.phone,
    customer_email: customer.email || null,
    city: customer.city,
    state: customer.state,
    pincode: customer.pincode,
    address: customer.address,
    address_type: customer.addressType,
    order_notes: customer.orderNotes || null,
    gift_wrap: !!giftWrap,
    gift_note: giftWrap ? (giftNote || null) : null,
    coupon_code: couponCode || null,
    coupon_discount: couponDiscount || 0,
    items: itemsSummary,
    amount: total,
    payment_method: paymentMethod || "razorpay",
    status: "new",
    created_at: new Date().toISOString(),
  };

  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(errText || `Order save failed (${res.status})`);
  }
}

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);

    const existingScript = document.getElementById("razorpay-checkout-script");
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(true));
      existingScript.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.id = "razorpay-checkout-script";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function loadStripeScript() {
  return new Promise((resolve) => {
    if (window.Stripe) return resolve(true);

    const existingScript = document.getElementById("stripe-checkout-script");
    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(true));
      existingScript.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.id = "stripe-checkout-script";
    script.src = "https://js.stripe.com/v3/";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

function Checkout({ cart, setCart, appliedCoupon, setAppliedCoupon }) {
  const navigate = useNavigate();
  const { currency } = useCurrency();
  const orderIdRef = useRef(null);
  const [customer, setCustomer] = useState({
    name: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    addressType: "Home",
    phone: "",
    email: "",
    orderNotes: "",
  });
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftNote, setGiftNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  // Razorpay is now the PRIMARY gateway for everyone (domestic + international).
  // Stripe stays available as a manual fallback for international customers
  // until Razorpay international is fully verified.
  const isInternational = !!currency && currency.code !== "INR";
  const [paymentMethod, setPaymentMethod] = useState("razorpay");

  const GIFT_WRAP_PRICE = 99;

  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const savings = cart.reduce((s, i) => s + ((i.originalPrice || i.price) - i.price) * i.quantity, 0);
  const giftCost = giftWrap ? GIFT_WRAP_PRICE : 0;
  const couponDiscount = appliedCoupon
    ? appliedCoupon.discount_type === "percent"
      ? Math.round(subtotal * (Number(appliedCoupon.discount_value) / 100))
      : Math.min(Number(appliedCoupon.discount_value), subtotal)
    : 0;
  const total = subtotal + giftCost - couponDiscount;

  const formatPrice = (inr) => {
    if (!currency) return `₹${inr.toLocaleString()}`;
    const val = inr * currency.rate;
    return `${currency.symbol}${currency.code === "INR" ? Math.round(val).toLocaleString() : val.toFixed(2)}`;
  };

  // Mark <body> while on checkout so floating chat / WhatsApp buttons can be
  // hidden on mobile (see CSS below) — they were covering the Pay button.
  useEffect(() => {
    document.body.classList.add("rf-on-checkout");
    return () => document.body.classList.remove("rf-on-checkout");
  }, []);

  // Wake the Render backend (cold start) as soon as the checkout page opens,
  // so the first "Pay" click doesn't hit a sleeping server.
  useEffect(() => {
    fetch(API_BASE, { method: "GET", mode: "no-cors" }).catch(() => {});
  }, []);

  const updateField = (field, value) => {
    setCustomer(prev => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handlePhoneChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 10);
    updateField("phone", digitsOnly);
  };

  const handlePincodeChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 6);
    updateField("pincode", digitsOnly);
  };

  const validate = () => {
    const errors = {};
    if (!customer.name.trim()) errors.name = "Name is required";
    if (!customer.phone.trim() || customer.phone.length !== 10) errors.phone = "Enter a valid 10-digit phone number";
    if (customer.email.trim() && !EMAIL_REGEX.test(customer.email.trim())) errors.email = "Enter a valid email address";
    if (!customer.address.trim()) errors.address = "Delivery address is required";
    if (!customer.city.trim()) errors.city = "City is required";
    if (!customer.state.trim()) errors.state = "State is required";
    if (!customer.pincode.trim() || !PINCODE_REGEX.test(customer.pincode.trim())) errors.pincode = "Enter a valid 6-digit pincode";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const finalizeOrder = () => {
    setOrderPlaced(true);
    setTimeout(() => {
      setCart([]);
      if (setAppliedCoupon) setAppliedCoupon(null);
      navigate("/");
    }, 2000);
  };

  // ---- Stripe: resume flow after redirect back from Stripe Checkout ----
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stripeStatus = params.get("stripe");
    const sessionId = params.get("session_id");

    if (stripeStatus === "cancelled") {
      setPaymentError("Payment cancelled.");
      window.history.replaceState({}, "", window.location.pathname);
      return;
    }

    if (stripeStatus === "success" && sessionId) {
      const pendingRaw = localStorage.getItem(PENDING_ORDER_KEY);
      if (!pendingRaw) {
        window.history.replaceState({}, "", window.location.pathname);
        return;
      }

      const pending = JSON.parse(pendingRaw);
      setLoading(true);

      (async () => {
        try {
          const verifyRes = await fetch(`${API_BASE}/api/verify-stripe-session`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ session_id: sessionId, clientOrderId: pending.orderId }),
          });

          if (!verifyRes.ok) {
            setLoading(false);
            setPaymentError("Payment verification failed. Please contact support.");
            return;
          }

          const verifyData = await verifyRes.json();
          if (!verifyData.success) {
            setLoading(false);
            setPaymentError(verifyData.error || "Payment verification failed. Please contact support.");
            return;
          }

          try {
            await saveOrderToSupabase({ ...pending, paymentMethod: "stripe" });
          } catch (saveErr) {
            console.error("Order save failed:", saveErr);
          }

          decrementStockAfterOrder(pending.cart).catch(() => {});
          localStorage.removeItem(PENDING_ORDER_KEY);
          orderIdRef.current = pending.orderId;
          setCustomer(pending.customer);
          setLoading(false);
          finalizeOrder();
        } catch (err) {
          setLoading(false);
          setPaymentError("Payment verification failed. Please contact support.");
        } finally {
          window.history.replaceState({}, "", window.location.pathname);
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const payWithRazorpay = async () => {
    // 1. Load Razorpay checkout script
    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded) {
      setLoading(false);
      setPaymentError("Could not load payment gateway. Check your internet connection.");
      return;
    }

    // 2. Create order on backend (amount sent in INR rupees, backend converts)
    let orderRes;
    try {
      orderRes = await fetch(`${API_BASE}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: total,
          currencyCode: currency?.code || "INR",
          cartItems: cart.map(i => ({ id: i._id || i.id, qty: i.quantity })),
          clientOrderId: orderIdRef.current,
          couponCode: appliedCoupon?.code || null,
          couponDiscount: couponDiscount || 0,
          customer: {
            name: customer.name,
            phone: customer.phone,
            email: customer.email,
            address: customer.address,
            city: customer.city,
            state: customer.state,
            pincode: customer.pincode,
          },
        }),
      });
    } catch (netErr) {
      console.error("create-order network error:", netErr);
      setLoading(false);
      setPaymentError("Server is waking up or unreachable. Please wait 20 seconds and try again.");
      return;
    }

    if (!orderRes.ok) {
      const msg = await readApiError(orderRes);
      console.error("create-order failed:", orderRes.status, msg);
      setLoading(false);
      setPaymentError(`Could not start payment: ${msg}`);
      return;
    }

    const orderData = await orderRes.json();

    if (!orderData.success) {
      console.error("create-order error:", orderData);
      setLoading(false);
      setPaymentError(orderData.error || "Could not create payment order.");
      return;
    }

    // 3. Open Razorpay checkout modal
    const options = {
      key: orderData.key_id,
      amount: orderData.amount,
      currency: orderData.currency,
      name: "Ray Fine Ornates",
      description: "Handcrafted Jewelry Order",
      order_id: orderData.id,
      prefill: {
        name: customer.name,
        email: customer.email,
        contact: customer.phone,
      },
      notes: {
        address: `${customer.address}, ${customer.city}, ${customer.state} - ${customer.pincode}`,
        addressType: customer.addressType,
        giftWrap: giftWrap ? "Yes" : "No",
        giftNote: giftWrap ? giftNote : "",
        orderNotes: customer.orderNotes,
      },
      theme: { color: "#C4607A" },
      handler: async function (response) {
        // 4. Verify payment on backend
        try {
          const verifyRes = await fetch(`${API_BASE}/api/verify-payment`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              clientOrderId: orderIdRef.current,
            }),
          });

          if (!verifyRes.ok) {
            const msg = await readApiError(verifyRes);
            console.error("verify-payment failed:", verifyRes.status, msg);
            setLoading(false);
            setPaymentError(`Payment verification failed (${msg}). Please contact support with payment ID ${response.razorpay_payment_id}.`);
            return;
          }

          const verifyData = await verifyRes.json();

          if (verifyData.success) {
            // 5. Payment confirmed — save the order, decrement stock, then finalize.
            try {
              await saveOrderToSupabase({
                orderId: orderIdRef.current,
                customer,
                cart,
                total,
                giftWrap,
                giftNote,
                couponCode: appliedCoupon?.code,
                couponDiscount,
                paymentMethod: "razorpay",
              });
            } catch (saveErr) {
              console.error("Order save failed:", saveErr);
            }

            decrementStockAfterOrder(cart).catch(() => {});
            setLoading(false);
            finalizeOrder();
          } else {
            setLoading(false);
            setPaymentError(verifyData.error || `Payment verification failed. Please contact support with payment ID ${response.razorpay_payment_id}.`);
          }
        } catch (err) {
          console.error("verify-payment exception:", err);
          setLoading(false);
          setPaymentError(`Payment verification failed. Please contact support with payment ID ${response.razorpay_payment_id}.`);
        }
      },
      modal: {
        ondismiss: function () {
          setLoading(false);
          setPaymentError("Payment cancelled.");
        },
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on("payment.failed", function (response) {
      console.error("Razorpay payment.failed:", response.error);
      setLoading(false);
      const desc = response.error?.description || "Payment failed.";
      setPaymentError(`${desc} Please try another card / UPI or contact support.`);
    });
    rzp.open();
  };

  // Stripe Checkout flow (fallback for international customers).
  const payWithStripe = async () => {
    if (!STRIPE_PUBLISHABLE_KEY) {
      setLoading(false);
      setPaymentError("Stripe is not configured yet. Please use Razorpay or contact support.");
      return;
    }

    const scriptLoaded = await loadStripeScript();
    if (!scriptLoaded) {
      setLoading(false);
      setPaymentError("Could not load payment gateway. Check your internet connection.");
      return;
    }

    let sessionRes;
    try {
      sessionRes = await fetch(`${API_BASE}/api/create-stripe-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: total,
          currencyCode: currency?.code || "USD",
          cartItems: cart.map(i => ({ id: i._id || i.id, qty: i.quantity })),
          clientOrderId: orderIdRef.current,
          couponCode: appliedCoupon?.code || null,
          couponDiscount: couponDiscount || 0,
          customer: {
            name: customer.name,
            phone: customer.phone,
            email: customer.email,
            address: customer.address,
            city: customer.city,
            state: customer.state,
            pincode: customer.pincode,
          },
        }),
      });
    } catch (netErr) {
      setLoading(false);
      setPaymentError("Server is waking up or unreachable. Please wait 20 seconds and try again.");
      return;
    }

    if (!sessionRes.ok) {
      const msg = await readApiError(sessionRes);
      setLoading(false);
      setPaymentError(`Could not start payment: ${msg}`);
      return;
    }

    const sessionData = await sessionRes.json();
    if (!sessionData.success) {
      setLoading(false);
      setPaymentError(sessionData.error || "Could not create payment session.");
      return;
    }

    localStorage.setItem(
      PENDING_ORDER_KEY,
      JSON.stringify({
        orderId: orderIdRef.current,
        customer,
        cart,
        total,
        giftWrap,
        giftNote,
        couponCode: appliedCoupon?.code,
        couponDiscount,
      })
    );

    const stripe = window.Stripe(STRIPE_PUBLISHABLE_KEY);
    const { error } = await stripe.redirectToCheckout({ sessionId: sessionData.id });
    if (error) {
      localStorage.removeItem(PENDING_ORDER_KEY);
      setLoading(false);
      setPaymentError(error.message || "Could not open Stripe checkout.");
    }
  };

  const placeOrder = async () => {
    setPaymentError("");

    if (!validate()) {
      setPaymentError("Please fix the highlighted fields before continuing.");
      return;
    }
    orderIdRef.current = `RFO-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    setLoading(true);

    try {
      // Final stock check against live DB.
      const ids = cart.map(i => i._id || i.id);
      let latestStock;
      try {
        latestStock = await fetchLatestStock(ids);
      } catch {
        setLoading(false);
        setPaymentError("Could not verify stock. Please try again.");
        return;
      }
      const shortItem = cart.find(item => {
        const id = item._id || item.id;
        const row = latestStock[id];
        if (!row) return false;
        return !row.in_stock || row.stock < item.quantity;
      });
      if (shortItem) {
        setLoading(false);
        setPaymentError(`Sorry, "${shortItem.name}" no longer has enough stock. Please update your cart.`);
        return;
      }

      if (paymentMethod === "stripe") {
        await payWithStripe();
      } else {
        await payWithRazorpay();
      }
    } catch (err) {
      console.error("placeOrder exception:", err);
      setLoading(false);
      setPaymentError("Something went wrong. Please try again.");
    }
  };

  const inputStyle = (field) => ({
    padding: "13px 16px",
    borderRadius: "6px",
    border: `1.5px solid ${fieldErrors[field] ? "#c0392b" : "var(--border)"}`,
    fontSize: "16px", // 16px stops iOS Safari auto-zoom on focus
    fontFamily: "inherit",
    outline: "none",
    background: "#fff",
    color: "var(--text)",
    boxSizing: "border-box",
    width: "100%",
    minWidth: 0,
    transition: "border-color 0.2s ease, box-shadow 0.2s ease",
  });

  const focusHandlers = (field) => ({
    onFocus: e => {
      e.target.style.borderColor = "var(--primary)";
      e.target.style.boxShadow = "0 0 0 3px rgba(196,96,122,0.12)";
    },
    onBlur: e => {
      e.target.style.borderColor = fieldErrors[field] ? "#c0392b" : "var(--border)";
      e.target.style.boxShadow = "none";
    },
  });

  const ErrorText = ({ field }) =>
    fieldErrors[field] ? (
      <p style={{ fontSize: "11px", color: "#c0392b", marginTop: "6px", fontWeight: 600, animation: "fadeSlideIn 0.2s ease" }}>
        {fieldErrors[field]}
      </p>
    ) : null;

  if (cart.length === 0 && !orderPlaced) {
    return (
      <div className="page-content" style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", animation: "fadeSlideIn 0.4s ease" }}>
          <div style={{ fontSize: "64px", marginBottom: "20px" }}>🛒</div>
          <h2 style={{ fontFamily: "Cormorant Garamond, serif", fontSize: "32px", color: "var(--text)", marginBottom: "12px" }}>Your cart is empty</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "28px" }}>Add items to proceed with checkout</p>
          <Link to="/shop" className="btn-primary">Continue Shopping</Link>
        </div>
      </div>
    );
  }

  if (orderPlaced) {
    return (
      <div className="page-content" style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "60px 20px" }}>
        <div style={{ textAlign: "center", maxWidth: "500px", animation: "fadeSlideIn 0.4s ease" }}>
          <div style={{ fontSize: "80px", marginBottom: "20px", animation: "bounce 0.6s ease" }}>✨</div>
          <h2 style={{ fontFamily: "Cormorant Garamond, serif", fontSize: "36px", color: "var(--primary)", marginBottom: "12px" }}>Order Confirmed!</h2>
          <p style={{ fontSize: "16px", color: "var(--text-muted)", lineHeight: "1.8", marginBottom: "24px" }}>
            Thank you for your order, <strong>{customer.name}</strong>! We'll send you updates on WhatsApp at <strong>{customer.phone}</strong>.
          </p>
          <div style={{ background: "var(--cream)", padding: "24px", borderRadius: "12px", border: "1px solid var(--border-light)", marginBottom: "28px" }}>
            <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--primary)", marginBottom: "10px" }}>
              Order ID: {orderIdRef.current}
            </p>
            <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "12px" }}>Order will be dispatched within 2-3 days.</p>
            <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--primary)" }}>Use <strong>/track</strong> to monitor your delivery</p>
          </div>
          <Link to="/" className="btn-primary">Back to Home</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="shop-hero">
        <h1>Checkout</h1>
        <p>Complete your order</p>
      </div>

      <div className="rf-checkout-grid">
        {/* LEFT: FORM */}
        <div className="rf-checkout-form" style={{ animation: "fadeSlideIn 0.35s ease" }}>
          <h2 className="rf-section-title">Delivery Information</h2>

          <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginBottom: "28px" }}>
            <div>
              <input
                placeholder="Full Name *"
                value={customer.name}
                onChange={e => updateField("name", e.target.value)}
                autoComplete="name"
                style={inputStyle("name")}
                {...focusHandlers("name")}
              />
              <ErrorText field="name" />
            </div>

            <div className="rf-row-2">
              <div>
                <input
                  placeholder="Email"
                  type="email"
                  value={customer.email}
                  onChange={e => updateField("email", e.target.value)}
                  autoComplete="email"
                  style={inputStyle("email")}
                  {...focusHandlers("email")}
                />
                <ErrorText field="email" />
              </div>
              <div>
                <input
                  placeholder="Phone Number *"
                  value={customer.phone}
                  onChange={handlePhoneChange}
                  inputMode="numeric"
                  autoComplete="tel"
                  maxLength={10}
                  style={inputStyle("phone")}
                  {...focusHandlers("phone")}
                />
                <ErrorText field="phone" />
              </div>
            </div>

            <div>
              <textarea
                placeholder="Delivery Address (House No, Street, Landmark) *"
                value={customer.address}
                onChange={e => updateField("address", e.target.value)}
                rows={3}
                autoComplete="street-address"
                style={{ ...inputStyle("address"), resize: "vertical" }}
                {...focusHandlers("address")}
              />
              <ErrorText field="address" />
            </div>

            <div className="rf-row-3">
              <div>
                <input
                  placeholder="City *"
                  value={customer.city}
                  onChange={e => updateField("city", e.target.value)}
                  style={inputStyle("city")}
                  {...focusHandlers("city")}
                />
                <ErrorText field="city" />
              </div>
              <div>
                <input
                  placeholder="State *"
                  value={customer.state}
                  onChange={e => updateField("state", e.target.value)}
                  style={inputStyle("state")}
                  {...focusHandlers("state")}
                />
                <ErrorText field="state" />
              </div>
              <div className="rf-pincode">
                <input
                  placeholder="Pincode *"
                  value={customer.pincode}
                  onChange={handlePincodeChange}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  style={inputStyle("pincode")}
                  {...focusHandlers("pincode")}
                />
                <ErrorText field="pincode" />
              </div>
            </div>

            {/* Address type */}
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {["Home", "Work", "Other"].map(type => (
                <button
                  key={type}
                  type="button"
                  onClick={() => updateField("addressType", type)}
                  style={{
                    padding: "9px 18px",
                    borderRadius: "20px",
                    border: `1.5px solid ${customer.addressType === type ? "var(--primary)" : "var(--border)"}`,
                    background: customer.addressType === type ? "var(--primary)" : "#fff",
                    color: customer.addressType === type ? "#fff" : "var(--text)",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                  }}
                >
                  {type}
                </button>
              ))}
            </div>

            <textarea
              placeholder="Order Notes (optional) — e.g. delivery instructions"
              value={customer.orderNotes}
              onChange={e => updateField("orderNotes", e.target.value)}
              rows={2}
              style={{ ...inputStyle("orderNotes"), resize: "vertical" }}
              {...focusHandlers("orderNotes")}
            />
          </div>

          {/* Gift Wrap */}
          <div style={{ background: "var(--cream)", padding: "20px", borderRadius: "12px", border: "1px solid var(--border-light)", marginBottom: "28px", transition: "box-shadow 0.2s ease" }}>
            <label style={{ display: "flex", alignItems: "flex-start", gap: "12px", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={giftWrap}
                onChange={e => setGiftWrap(e.target.checked)}
                style={{ marginTop: "3px", accentColor: "var(--primary)", width: "18px", height: "18px", flexShrink: 0 }}
              />
              <div>
                <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--text)", marginBottom: "4px" }}>🎁 Add Gift Wrapping (+{formatPrice(GIFT_WRAP_PRICE)})</p>
                <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>Premium box with ribbon & handwritten note</p>
              </div>
            </label>
            {giftWrap && (
              <textarea
                placeholder="Add a personal gift message (optional)"
                value={giftNote}
                onChange={e => setGiftNote(e.target.value)}
                rows={2}
                style={{ width: "100%", marginTop: "12px", padding: "10px 12px", borderRadius: "6px", border: "1.5px solid var(--border)", fontSize: "16px", fontFamily: "inherit", outline: "none", resize: "vertical", boxSizing: "border-box", color: "var(--text)", animation: "fadeSlideIn 0.2s ease" }}
              />
            )}
          </div>

          {/* Trust Icons */}
          <div style={{ display: "flex", justifyContent: "space-around", padding: "20px", background: "var(--cream)", borderRadius: "12px", border: "1px solid var(--border-light)" }}>
            {[["🚚", "Free Delivery"], ["🔒", "Secure"], ["🔄", "Easy Return"]].map(([icon, label]) => (
              <div key={label} style={{ textAlign: "center", fontSize: "11px", color: "var(--text-muted)" }}>
                <div style={{ fontSize: "24px", marginBottom: "4px" }}>{icon}</div>
                <div style={{ fontWeight: 600 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: ORDER SUMMARY */}
        <div className="rf-summary" style={{ animation: "fadeSlideIn 0.45s ease" }}>
          <div className="rf-summary-card" style={{ background: "#fff", border: "1.5px solid var(--border-light)", borderRadius: "14px", padding: "32px", boxShadow: "0 4px 20px rgba(44,36,24,0.08)", transition: "box-shadow 0.3s ease" }}>
            <h3 style={{ fontFamily: "Cormorant Garamond, serif", fontSize: "24px", color: "var(--primary)", marginBottom: "24px" }}>Order Summary</h3>

            {/* Items */}
            <div style={{ maxHeight: "300px", overflowY: "auto", marginBottom: "20px", paddingBottom: "20px", borderBottom: "1px solid var(--border-light)" }}>
              {cart.map(item => (
                <div key={item._id || item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "14px", fontSize: "13px" }}>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontWeight: 600, color: "var(--text)", marginBottom: "3px", wordBreak: "break-word" }}>{item.name}</p>
                    {item.selectedVariant && <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>{item.selectedVariant}</p>}
                    <p style={{ fontSize: "11px", color: "var(--primary)", fontWeight: 700 }}>× {item.quantity}</p>
                  </div>
                  <div style={{ textAlign: "right", fontWeight: 700, color: "var(--text)", whiteSpace: "nowrap" }}>
                    {formatPrice(item.price * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            {/* Breakdown */}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "13px", marginBottom: "16px", paddingBottom: "16px", borderBottom: "1px solid var(--border-light)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-muted)" }}>
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              {savings > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "#27ae60", fontWeight: 700 }}>
                  <span>Savings</span>
                  <span>-{formatPrice(savings)}</span>
                </div>
              )}
              {giftWrap && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-muted)" }}>
                  <span>🎁 Gift Wrapping</span>
                  <span>{formatPrice(GIFT_WRAP_PRICE)}</span>
                </div>
              )}
              {appliedCoupon && couponDiscount > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", color: "#27ae60", fontWeight: 700 }}>
                  <span>🏷 Coupon ({appliedCoupon.code})</span>
                  <span>-{formatPrice(couponDiscount)}</span>
                </div>
              )}
            </div>

            {/* Total */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", paddingBottom: "16px", borderBottom: "1px solid var(--border-light)" }}>
              <span style={{ fontWeight: 700, fontSize: "14px", color: "var(--text-muted)" }}>TOTAL</span>
              <span style={{ fontFamily: "Cormorant Garamond, serif", fontSize: "32px", fontWeight: 600, color: "var(--primary)" }}>{formatPrice(total)}</span>
            </div>

            {/* Payment method selector — only for non-INR currencies.
                Razorpay is first/default; Stripe is the fallback. */}
            {isInternational && (
              <div style={{ marginBottom: "20px" }}>
                <p style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "10px" }}>
                  Pay With
                </p>
                <div style={{ display: "flex", gap: "10px" }}>
                  {[
                    { id: "razorpay", label: "💳 Card / UPI (Razorpay)" },
                    { id: "stripe", label: "💳 Card (Stripe)" },
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id)}
                      style={{
                        flex: 1,
                        padding: "10px 12px",
                        borderRadius: "8px",
                        border: `1.5px solid ${paymentMethod === opt.id ? "var(--primary)" : "var(--border)"}`,
                        background: paymentMethod === opt.id ? "rgba(196,96,122,0.08)" : "#fff",
                        color: "var(--text)",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {paymentError && (
              <p style={{ fontSize: "12px", color: "#c0392b", fontWeight: 600, marginBottom: "16px", textAlign: "center", lineHeight: 1.5, animation: "fadeSlideIn 0.2s ease" }}>
                {paymentError}
              </p>
            )}

            {/* CTA */}
            <button
              onClick={placeOrder}
              disabled={loading}
              style={{
                width: "100%",
                padding: "16px",
                background: loading ? "#c4a98a" : "var(--text)",
                color: "#fff",
                border: "none",
                borderRadius: "6px",
                fontSize: "13px",
                fontWeight: 700,
                letterSpacing: "2px",
                textTransform: "uppercase",
                cursor: loading ? "not-allowed" : "pointer",
                marginBottom: "12px",
                transition: "background 0.25s ease, transform 0.15s ease",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
              }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.transform = "translateY(-2px)"; }}
              onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; }}
            >
              {loading && (
                <span
                  style={{
                    width: "14px",
                    height: "14px",
                    border: "2px solid rgba(255,255,255,0.4)",
                    borderTopColor: "#fff",
                    borderRadius: "50%",
                    display: "inline-block",
                    animation: "spin 0.7s linear infinite",
                  }}
                />
              )}
              {loading
                ? "Processing..."
                : paymentMethod === "stripe"
                ? "Pay with Card →"
                : "Pay & Place Order →"}
            </button>

            <Link
              to="/shop"
              style={{ display: "block", textAlign: "center", padding: "13px", background: "var(--cream)", color: "var(--text)", border: "1.5px solid var(--border)", borderRadius: "6px", fontSize: "12px", fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", textDecoration: "none", transition: "all 0.2s" }}
              onMouseEnter={e => { e.currentTarget.style.background = "#fff"; e.currentTarget.style.borderColor = "var(--text)"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "var(--cream)"; e.currentTarget.style.borderColor = "var(--border)"; }}
            >
              ← Continue Shopping
            </Link>

            <p style={{ fontSize: "11px", color: "var(--text-muted)", textAlign: "center", marginTop: "16px", lineHeight: "1.6" }}>
              Need help? <a href="https://wa.me/918690666771" target="_blank" rel="noreferrer" style={{ color: "var(--primary)", fontWeight: 700, textDecoration: "none" }}>WhatsApp us</a>
            </p>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.1); }
        }
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        /* ---------- Checkout layout (responsive) ---------- */
        .rf-checkout-grid {
          max-width: 1200px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          gap: 40px;
          padding: 60px 40px 100px;
          align-items: start;
          box-sizing: border-box;
        }
        .rf-checkout-form,
        .rf-summary { min-width: 0; }
        .rf-summary { position: sticky; top: 100px; }
        .rf-section-title {
          font-family: Cormorant Garamond, serif;
          font-size: 28px;
          color: var(--primary);
          margin-bottom: 28px;
        }
        .rf-row-2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
        .rf-row-3 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }

        /* Tablet + mobile: single column, summary below the form */
        @media (max-width: 900px) {
          .rf-checkout-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 28px;
            padding: 32px 16px 120px;
          }
          .rf-summary { position: static; }
          .rf-section-title { font-size: 24px; margin-bottom: 20px; }
          .rf-summary-card { padding: 22px !important; }
        }

        /* Small phones: stack email/phone, City+State side by side, Pincode full width */
        @media (max-width: 480px) {
          .rf-row-2 { grid-template-columns: minmax(0, 1fr); }
          .rf-row-3 { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
          .rf-row-3 .rf-pincode { grid-column: 1 / -1; }
        }

        /* Hide floating chatbot / WhatsApp bubbles on checkout (mobile only)
           so they don't cover the form, summary or Pay button.
           >>> Replace/add your real class names here if these don't match. <<< */
        @media (max-width: 900px) {
          body.rf-on-checkout .chatbot-fab,
          body.rf-on-checkout .chatbot-toggle,
          body.rf-on-checkout .chat-fab,
          body.rf-on-checkout .whatsapp-fab,
          body.rf-on-checkout .whatsapp-float,
          body.rf-on-checkout .wa-float { display: none !important; }
        }
      `}</style>
    </div>
  );
}

export default Checkout;
