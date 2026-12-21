import React, { useState, useRef, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useCurrency } from "./App";

const API_BASE = process.env.REACT_APP_API_URL || "https://rayfinesite-3.onrender.com";

// Same Supabase project used everywhere else in the app.
const SUPABASE_URL = "https://ajqqaeejotlghgilgajy.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFqcXFhZWVqb3RsZ2hnaWxnYWp5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwNjU2MTUsImV4cCI6MjA5NTY0MTYxNX0.fZ1MmCpMiQnwu7HsaK3zP4HXjxrLK6JseEZSUvIkreY";

// Stripe publishable key — set this in your .env as REACT_APP_STRIPE_PUBLISHABLE_KEY
const STRIPE_PUBLISHABLE_KEY = process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY || "";

const PENDING_ORDER_KEY = "rf_pending_stripe_order";

// Default shipping country for each currency in the currency switcher.
const CURRENCY_COUNTRY = {
  INR: "India",
  USD: "United States",
  AED: "United Arab Emirates",
  GBP: "United Kingdom",
  AUD: "Australia",
};

const COUNTRIES = [
  "India",
  "United States",
  "United Arab Emirates",
  "United Kingdom",
  "Australia",
  "Canada",
  "Singapore",
  "Germany",
  "Other",
];

async function readApiError(res) {
  try {
    const data = await res.json();
    return data.error || data.message || `Server error (${res.status})`;
  } catch {
    return `Server error (${res.status})`;
  }
}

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

// NOTE: ideally this should happen atomically on the backend inside verify-payment.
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
// `amount` is always the INR total. The currency the customer actually paid in
// is stored in extra columns (currency, charged_amount, country). If those
// columns don't exist yet, we retry without them so the order is never lost.
//   alter table orders add column if not exists currency text,
//     add column if not exists charged_amount numeric,
//     add column if not exists country text;
async function saveOrderToSupabase({
  orderId, customer, cart, total, giftWrap, giftNote, couponCode, couponDiscount,
  paymentMethod, currencyCode, chargeAmount,
}) {
  const itemsSummary = cart.map(i => `${i.name} x${i.quantity}`).join(", ");
  const country = customer.country || "India";
  const base = {
    id: orderId,
    customer_name: customer.name,
    customer: customer.name,
    phone: customer.phone,
    customer_email: customer.email || null,
    city: customer.city,
    state: customer.state,
    pincode: customer.pincode,
    address: country !== "India" ? `${customer.address}, ${country}` : customer.address,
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
  const extended = {
    ...base,
    currency: currencyCode || "INR",
    charged_amount: chargeAmount ?? total,
    country,
  };

  const post = (body) =>
    fetch(`${SUPABASE_URL}/rest/v1/orders`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(body),
    });

  let res = await post(extended);
  if (!res.ok) res = await post(base); // columns missing → retry without them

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
const PINCODE_REGEX = /^[1-9][0-9]{5}$/;                       // India
const INTL_POSTAL_REGEX = /^[A-Za-z0-9][A-Za-z0-9\s-]{1,9}$/;  // other countries
const INTL_PHONE_REGEX = /^\d{7,15}$/;

function Checkout({ cart, setCart, appliedCoupon, setAppliedCoupon }) {
  const navigate = useNavigate();
  const { currency } = useCurrency();
  const orderIdRef = useRef(null);
  const countryTouched = useRef(false);

  const currencyCode = currency?.code || "INR";
  const currencyRate = currency?.rate || 1;

  // 1 = Delivery details, 2 = Review & Pay
  const [step, setStep] = useState(1);

  const [customer, setCustomer] = useState({
    name: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    country: CURRENCY_COUNTRY[currency?.code] || "India",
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
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  // Razorpay is the primary gateway for every currency.
  // Stripe stays as a manual fallback for non-INR customers.
  const isInternational = currencyCode !== "INR";
  const [paymentMethod, setPaymentMethod] = useState("razorpay");

  const isIndia = customer.country === "India";

  const GIFT_WRAP_PRICE = 99;

  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const savings = cart.reduce((s, i) => s + ((i.originalPrice || i.price) - i.price) * i.quantity, 0);
  const giftCost = giftWrap ? GIFT_WRAP_PRICE : 0;
  const couponDiscount = appliedCoupon
    ? appliedCoupon.discount_type === "percent"
      ? Math.round(subtotal * (Number(appliedCoupon.discount_value) / 100))
      : Math.min(Number(appliedCoupon.discount_value), subtotal)
    : 0;
  const total = subtotal + giftCost - couponDiscount; // always INR

  // Amount the customer is actually charged, in the selected currency.
  // Rounded exactly like formatPrice() so the number on screen == number charged.
  const chargeAmount = currencyCode === "INR"
    ? Math.round(total * 100) / 100
    : Number((total * currencyRate).toFixed(2));

  const formatPrice = (inr) => {
    if (!currency) return `₹${inr.toLocaleString()}`;
    const val = inr * currency.rate;
    return `${currency.symbol}${currency.code === "INR" ? Math.round(val).toLocaleString() : val.toFixed(2)}`;
  };

  // Hide floating chat / WhatsApp bubbles on mobile checkout.
  useEffect(() => {
    document.body.classList.add("rf-on-checkout");
    return () => document.body.classList.remove("rf-on-checkout");
  }, []);

  // Wake the Render backend (cold start) as soon as checkout opens.
  useEffect(() => {
    fetch(API_BASE, { method: "GET", mode: "no-cors" }).catch(() => {});
  }, []);

  // Always start each step at the top of the page.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  // When the currency changes, suggest the matching country
  // (unless the customer already picked one manually).
  useEffect(() => {
    if (countryTouched.current) return;
    setCustomer(prev => ({ ...prev, country: CURRENCY_COUNTRY[currencyCode] || "India" }));
  }, [currencyCode]);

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

  const handleCountryChange = (e) => {
    countryTouched.current = true;
    const nextCountry = e.target.value;
    setCustomer(prev => ({
      ...prev,
      country: nextCountry,
      phone: "",
      pincode: "",
    }));
    setFieldErrors({});
  };

  const handlePhoneChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, isIndia ? 10 : 15);
    updateField("phone", digitsOnly);
  };

  const handlePincodeChange = (e) => {
    const v = isIndia
      ? e.target.value.replace(/\D/g, "").slice(0, 6)
      : e.target.value.replace(/[^A-Za-z0-9\s-]/g, "").slice(0, 10);
    updateField("pincode", v);
  };

  const validate = () => {
    const errors = {};
    if (!customer.name.trim()) errors.name = "Name is required";

    if (isIndia) {
      if (customer.phone.length !== 10) errors.phone = "Enter a valid 10-digit phone number";
    } else if (!INTL_PHONE_REGEX.test(customer.phone)) {
      errors.phone = "Enter phone with country code (7–15 digits)";
    }

    if (customer.email.trim() && !EMAIL_REGEX.test(customer.email.trim())) errors.email = "Enter a valid email address";
    if (!customer.address.trim()) errors.address = "Delivery address is required";
    if (!customer.city.trim()) errors.city = "City is required";
    if (!customer.state.trim()) errors.state = isIndia ? "State is required" : "State / Province is required";

    if (isIndia) {
      if (!PINCODE_REGEX.test(customer.pincode.trim())) errors.pincode = "Enter a valid 6-digit pincode";
    } else if (!INTL_POSTAL_REGEX.test(customer.pincode.trim())) {
      errors.pincode = "Enter a valid postal / ZIP code";
    }

    // International customers: email is needed for receipt + tracking
    if (!isIndia && !customer.email.trim()) errors.email = "Email is required for international orders";

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Step 1 → Step 2
  const goToReview = () => {
    setFormError("");
    setPaymentError("");
    if (!validate()) {
      setFormError("Please fix the highlighted fields to continue.");
      return;
    }
    setStep(2);
  };

  const finalizeOrder = () => {
    setOrderPlaced(true);
    setTimeout(() => {
      setCart([]);
      if (setAppliedCoupon) setAppliedCoupon(null);
      navigate("/");
    }, 2000);
  };

  // Shared payload sent to the backend for both gateways.
  const buildOrderPayload = () => ({
    amount: total,                 // INR total (backend re-verifies from DB)
    currencyCode,                  // "INR" | "USD" | "AED" | "GBP" | "AUD"
    currencyRate,
    chargeAmount,                  // what the customer sees / is charged, in currencyCode
    giftWrap,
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
      country: customer.country,
    },
  });

  // ---- Stripe: resume flow after redirect back from Stripe Checkout ----
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stripeStatus = params.get("stripe");
    const sessionId = params.get("session_id");

    if (stripeStatus === "cancelled") {
      setStep(2);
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
      setStep(2);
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
    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded) {
      setLoading(false);
      setPaymentError("Could not load payment gateway. Check your internet connection.");
      return;
    }

    let orderRes;
    try {
      orderRes = await fetch(`${API_BASE}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildOrderPayload()),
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

    // SAFETY CHECK: never open the payment window if the backend created the
    // order in a different currency / amount than what the customer saw.
    const expectedMinor = Math.round(chargeAmount * 100);
    if (
      (orderData.currency && orderData.currency !== currencyCode) ||
      Math.abs(Number(orderData.amount) - expectedMinor) > 1
    ) {
      console.error("Currency/amount mismatch", {
        expected: { currencyCode, expectedMinor },
        got: { currency: orderData.currency, amount: orderData.amount },
      });
      setLoading(false);
      setPaymentError(
        `Payment could not be started in ${currencyCode}. Please switch to INR or contact support on WhatsApp.`
      );
      return;
    }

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
        contact: isIndia ? customer.phone : `+${customer.phone}`,
      },
      notes: {
        address: `${customer.address}, ${customer.city}, ${customer.state} - ${customer.pincode}, ${customer.country}`,
        addressType: customer.addressType,
        giftWrap: giftWrap ? "Yes" : "No",
        giftNote: giftWrap ? giftNote : "",
        orderNotes: customer.orderNotes,
      },
      theme: { color: "#C4607A" },
      handler: async function (response) {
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
                currencyCode,
                chargeAmount,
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

  // Stripe Checkout flow (fallback for non-INR customers).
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
        body: JSON.stringify(buildOrderPayload()),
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
        currencyCode,
        chargeAmount,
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

    // Safety net: if details somehow became invalid, send the customer back to step 1.
    if (!validate()) {
      setStep(1);
      setFormError("Please fix the highlighted fields to continue.");
      return;
    }
    orderIdRef.current = `RFO-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    setLoading(true);

    try {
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

  // Progress indicator shown at the top of both steps.
  const StepIndicator = () => (
    <div className="rf-steps">
      {[
        { n: 1, label: "Delivery" },
        { n: 2, label: "Review & Pay" },
      ].map((s, i) => (
        <React.Fragment key={s.n}>
          {i > 0 && <div className={`rf-step-line ${step >= s.n ? "done" : ""}`} />}
          <div className={`rf-step ${step === s.n ? "active" : step > s.n ? "done" : ""}`}>
            <span className="rf-step-num">{step > s.n ? "✓" : s.n}</span>
            <span className="rf-step-label">{s.label}</span>
          </div>
        </React.Fragment>
      ))}
    </div>
  );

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
        <p>{step === 1 ? "Where should we deliver?" : "Review your order & pay"}</p>
      </div>

      <div className="rf-checkout-wrap">
        <StepIndicator />

        {/* ─────────────── STEP 1: DELIVERY ─────────────── */}
        {step === 1 && (
          <div key="step1" style={{ animation: "fadeSlideIn 0.35s ease" }}>
            <h2 className="rf-section-title">Delivery Information</h2>

            <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginBottom: "24px" }}>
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
                    placeholder={isIndia ? "Email" : "Email *"}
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
                    placeholder={isIndia ? "Phone Number *" : "Phone (with country code) *"}
                    value={customer.phone}
                    onChange={handlePhoneChange}
                    inputMode="numeric"
                    autoComplete="tel"
                    maxLength={isIndia ? 10 : 15}
                    style={inputStyle("phone")}
                    {...focusHandlers("phone")}
                  />
                  <ErrorText field="phone" />
                </div>
              </div>

              <div>
                <select
                  value={customer.country}
                  onChange={handleCountryChange}
                  autoComplete="country-name"
                  style={{ ...inputStyle("country"), appearance: "auto" }}
                  {...focusHandlers("country")}
                >
                  {COUNTRIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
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
                    placeholder={isIndia ? "State *" : "State / Province *"}
                    value={customer.state}
                    onChange={e => updateField("state", e.target.value)}
                    style={inputStyle("state")}
                    {...focusHandlers("state")}
                  />
                  <ErrorText field="state" />
                </div>
                <div className="rf-pincode">
                  <input
                    placeholder={isIndia ? "Pincode *" : "Postal / ZIP Code *"}
                    value={customer.pincode}
                    onChange={handlePincodeChange}
                    inputMode={isIndia ? "numeric" : "text"}
                    autoComplete="postal-code"
                    maxLength={isIndia ? 6 : 10}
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

            {formError && (
              <p style={{ fontSize: "12px", color: "#c0392b", fontWeight: 600, marginBottom: "14px", textAlign: "center", animation: "fadeSlideIn 0.2s ease" }}>
                {formError}
              </p>
            )}

            <button type="button" onClick={goToReview} className="rf-primary-btn">
              Continue to Review →
            </button>

            <Link to="/shop" className="rf-secondary-btn">← Continue Shopping</Link>

            {/* Trust Icons */}
            <div style={{ display: "flex", justifyContent: "space-around", padding: "20px", background: "var(--cream)", borderRadius: "12px", border: "1px solid var(--border-light)", marginTop: "24px" }}>
              {[["🚚", "Free Delivery"], ["🔒", "Secure"], ["🔄", "Easy Return"]].map(([icon, label]) => (
                <div key={label} style={{ textAlign: "center", fontSize: "11px", color: "var(--text-muted)" }}>
                  <div style={{ fontSize: "24px", marginBottom: "4px" }}>{icon}</div>
                  <div style={{ fontWeight: 600 }}>{label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─────────────── STEP 2: REVIEW & PAY ─────────────── */}
        {step === 2 && (
          <div key="step2" style={{ animation: "fadeSlideIn 0.35s ease" }}>
            <button
              type="button"
              onClick={() => { if (!loading) { setPaymentError(""); setStep(1); } }}
              disabled={loading}
              className="rf-back-link"
            >
              ← Edit delivery details
            </button>

            {/* Delivery recap */}
            <div className="rf-card" style={{ marginBottom: "20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "1px", textTransform: "uppercase", color: "var(--text-muted)", marginBottom: "8px" }}>
                    Delivering to · {customer.addressType}
                  </p>
                  <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--text)", marginBottom: "4px" }}>{customer.name}</p>
                  <p style={{ fontSize: "13px", color: "var(--text-muted)", lineHeight: 1.6, wordBreak: "break-word" }}>
                    {customer.address}, {customer.city}, {customer.state} - {customer.pincode}, {customer.country}
                  </p>
                  <p style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "4px" }}>
                    {isIndia ? customer.phone : `+${customer.phone}`}{customer.email ? ` · ${customer.email}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => { if (!loading) { setPaymentError(""); setStep(1); } }}
                  disabled={loading}
                  style={{ background: "none", border: "none", color: "var(--primary)", fontSize: "12px", fontWeight: 700, cursor: "pointer", flexShrink: 0, padding: 0 }}
                >
                  Edit
                </button>
              </div>
            </div>

            <div className="rf-card">
              <h3 style={{ fontFamily: "Cormorant Garamond, serif", fontSize: "24px", color: "var(--primary)", marginBottom: "20px" }}>Order Summary</h3>

              {/* Items */}
              <div style={{ maxHeight: "320px", overflowY: "auto", marginBottom: "20px", paddingBottom: "8px", borderBottom: "1px solid var(--border-light)" }}>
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

              {/* Gift Wrap */}
              <div style={{ background: "var(--cream)", padding: "16px", borderRadius: "12px", border: "1px solid var(--border-light)", marginBottom: "20px" }}>
                <label style={{ display: "flex", alignItems: "flex-start", gap: "12px", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={giftWrap}
                    onChange={e => setGiftWrap(e.target.checked)}
                    disabled={loading}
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
                <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-muted)" }}>
                  <span>Shipping</span>
                  <span style={{ color: "#27ae60", fontWeight: 700 }}>Free</span>
                </div>
              </div>

              {/* Total */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: isInternational ? "8px" : "20px" }}>
                <span style={{ fontWeight: 700, fontSize: "14px", color: "var(--text-muted)" }}>TOTAL</span>
                <span style={{ fontFamily: "Cormorant Garamond, serif", fontSize: "32px", fontWeight: 600, color: "var(--primary)" }}>{formatPrice(total)}</span>
              </div>
              {isInternational && (
                <p style={{ fontSize: "11px", color: "var(--text-muted)", textAlign: "right", marginBottom: "20px" }}>
                  You'll be charged in {currencyCode}
                </p>
              )}

              {/* Payment method selector — only for non-INR currencies. */}
              {isInternational && (
                <div style={{ marginBottom: "20px" }}>
                  <p style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "10px" }}>
                    Pay With
                  </p>
                  <div style={{ display: "flex", gap: "10px" }}>
                    {[
                      { id: "razorpay", label: "💳 Card (Razorpay)" },
                      { id: "stripe", label: "💳 Card (Stripe)" },
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        disabled={loading}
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
                className="rf-primary-btn"
                style={{ background: loading ? "#c4a98a" : "var(--text)", cursor: loading ? "not-allowed" : "pointer" }}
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
                {loading ? "Processing..." : `Pay ${formatPrice(total)} →`}
              </button>

              <Link to="/shop" className="rf-secondary-btn">← Continue Shopping</Link>

              <p style={{ fontSize: "11px", color: "var(--text-muted)", textAlign: "center", marginTop: "16px", lineHeight: "1.6" }}>
                Need help? <a href="https://wa.me/918690666771" target="_blank" rel="noreferrer" style={{ color: "var(--primary)", fontWeight: 700, textDecoration: "none" }}>WhatsApp us</a>
              </p>
            </div>
          </div>
        )}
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

        /* ---------- Layout: one centered column, every screen size ---------- */
        .rf-checkout-wrap {
          width: 100%;
          max-width: 640px;
          margin: 0 auto;
          padding: 40px 24px 120px;
          box-sizing: border-box;
        }
        .rf-section-title {
          font-family: Cormorant Garamond, serif;
          font-size: 28px;
          color: var(--primary);
          margin: 0 0 24px;
        }
        .rf-row-2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }
        .rf-row-3 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr); gap: 12px; }

        .rf-card {
          background: #fff;
          border: 1.5px solid var(--border-light);
          border-radius: 14px;
          padding: 24px;
          box-shadow: 0 4px 20px rgba(44,36,24,0.08);
          box-sizing: border-box;
        }

        /* ---------- Step indicator ---------- */
        .rf-steps {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-bottom: 32px;
        }
        .rf-step { display: flex; align-items: center; gap: 8px; color: var(--text-light, #a89888); }
        .rf-step-num {
          width: 26px; height: 26px; border-radius: 50%;
          display: inline-flex; align-items: center; justify-content: center;
          font-size: 12px; font-weight: 700;
          border: 1.5px solid var(--border);
          background: #fff;
        }
        .rf-step-label { font-size: 12px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; }
        .rf-step.active { color: var(--text); }
        .rf-step.active .rf-step-num { background: var(--primary); border-color: var(--primary); color: #fff; }
        .rf-step.done { color: var(--primary); }
        .rf-step.done .rf-step-num { background: #fff; border-color: var(--primary); color: var(--primary); }
        .rf-step-line { width: 36px; height: 2px; background: var(--border); border-radius: 2px; }
        .rf-step-line.done { background: var(--primary); }

        /* ---------- Buttons ---------- */
        .rf-primary-btn {
          width: 100%;
          padding: 16px;
          background: var(--text);
          color: #fff;
          border: none;
          border-radius: 6px;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 2px;
          text-transform: uppercase;
          cursor: pointer;
          margin-bottom: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          font-family: inherit;
          transition: transform 0.15s ease, background 0.25s ease;
        }
        .rf-primary-btn:active { transform: scale(0.99); }
        .rf-secondary-btn {
          display: block;
          text-align: center;
          padding: 13px;
          background: var(--cream);
          color: var(--text);
          border: 1.5px solid var(--border);
          border-radius: 6px;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 1.5px;
          text-transform: uppercase;
          text-decoration: none;
        }
        .rf-back-link {
          background: none;
          border: none;
          padding: 0;
          margin-bottom: 18px;
          color: var(--text-muted);
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          font-family: inherit;
        }

        /* ---------- Phones ---------- */
        @media (max-width: 600px) {
          .rf-checkout-wrap { padding: 28px 16px 120px; }
          .rf-section-title { font-size: 24px; margin-bottom: 20px; }
          .rf-card { padding: 18px; }
          .rf-step-label { font-size: 11px; letter-spacing: 0.5px; }
          .rf-step-line { width: 22px; }
        }
        @media (max-width: 480px) {
          .rf-row-2 { grid-template-columns: minmax(0, 1fr); }
          .rf-row-3 { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
          .rf-row-3 .rf-pincode { grid-column: 1 / -1; }
        }

        /* Hide floating chatbot / WhatsApp bubbles on checkout (mobile only)
           so they don't cover the form or the Pay button. */
        @media (max-width: 900px) {
          body.rf-on-checkout .chatbot-fab,
          body.rf-on-checkout .chatbot-toggle,
          body.rf-on-checkout .chat-fab,
          body.rf-on-checkout .chat-float-btn,
          body.rf-on-checkout .whatsapp-fab,
          body.rf-on-checkout .whatsapp-float,
          body.rf-on-checkout .wa-float { display: none !important; }
        }
      `}</style>
    </div>
  );
}

export default Checkout;
