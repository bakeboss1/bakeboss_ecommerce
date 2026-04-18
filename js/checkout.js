// ============================================
// checkout.js — Checkout flow & Razorpay
// ============================================

import { getCart, getCartTotal, clearCart, showToast } from "./cart.js";

// ══════════════════════════════════════════════
// 🔧 CONFIGURATION — Fill in your values here
// ══════════════════════════════════════════════

// Step 1: Paste your Razorpay KEY ID from:
// razorpay.com → Settings → API Keys → Key ID (starts with rzp_test_ or rzp_live_)
const RAZORPAY_KEY_ID = "rzp_test_SesNd2DzFZhDAH";

// ─── Your Supabase project URL (for Edge Functions) ───
const SUPABASE_FUNCTIONS_URL =
  "https://nbdsmnvaxjgfwjuutshw.supabase.co/functions/v1";
const SUPABASE_ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5iZHNtbnZheGpnZndqdXV0c2h3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY0ODMzMjYsImV4cCI6MjA5MjA1OTMyNn0.rL3jj9K8m5aH2qXJ1M0BbQFTVcuGDpyzYOl_Xp4m09I";

// Auto-detect which mode to use
const HAS_RAZORPAY = RAZORPAY_KEY_ID && !RAZORPAY_KEY_ID.includes("YOUR_KEY");
const HAS_SUPABASE =
  SUPABASE_FUNCTIONS_URL && !SUPABASE_FUNCTIONS_URL.includes("YOUR_PROJECT");

// ─── Render order review sidebar ───
export function renderOrderReview() {
  const cart = getCart();
  const container = document.getElementById("order-items-list");
  if (!container) return;

  if (cart.length === 0) {
    window.location.href = "cart.html";
    return;
  }

  container.innerHTML = cart
    .map(
      (item) => `
    <div class="order-item-row">
      <img src="${item.image_url}" alt="${item.name}"
           onerror="this.src='https://images.unsplash.com/photo-1587668178277-295251f900ce?w=100&q=60'">
      <div class="info">
        <div class="name">${item.name}</div>
        <div class="qty">Qty: ${item.quantity}</div>
      </div>
      <div class="price">₹${(item.price * item.quantity).toLocaleString("en-IN")}</div>
    </div>
  `,
    )
    .join("");

  const subtotal = getCartTotal();
  const delivery = subtotal >= 500 ? 0 : 60;
  const total = subtotal + delivery;

  const summaryEl = document.getElementById("checkout-summary-totals");
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="summary-row">
        <span class="label">Subtotal</span>
        <span class="value">₹${subtotal.toLocaleString("en-IN")}</span>
      </div>
      <div class="summary-row">
        <span class="label">Delivery</span>
        <span class="value">${delivery === 0 ? '<span style="color:#6BCB77;font-weight:600;">FREE</span>' : "₹" + delivery}</span>
      </div>
      <div class="summary-row total">
        <span class="label">Total</span>
        <span class="value">₹${total.toLocaleString("en-IN")}</span>
      </div>
    `;
  }
}

// ─── Form validation ───
function validateForm() {
  const fields = ["name", "phone", "email", "address"];
  let valid = true;

  fields.forEach((id) => {
    const input = document.getElementById(id);
    const error = document.getElementById(`${id}-error`);
    const val = input?.value.trim();

    if (!val) {
      if (error) {
        error.textContent = "This field is required.";
        error.classList.add("show");
      }
      valid = false;
    } else if (id === "phone" && !/^[6-9]\d{9}$/.test(val)) {
      if (error) {
        error.textContent = "Enter a valid 10-digit mobile number.";
        error.classList.add("show");
      }
      valid = false;
    } else if (id === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      if (error) {
        error.textContent = "Enter a valid email address.";
        error.classList.add("show");
      }
      valid = false;
    } else {
      if (error) error.classList.remove("show");
    }
  });

  return valid;
}

// ══════════════════════════════════════════════
// MODE A: DIRECT (no backend needed)
// Works immediately once you paste your Razorpay key.
// ══════════════════════════════════════════════
function openRazorpayDirect(customerInfo, totalAmount) {
  if (!window.Razorpay) {
    showToast(
      "Razorpay SDK not loaded. Check your internet connection.",
      "error",
    );
    resetPayButton();
    return;
  }

  const options = {
    key: RAZORPAY_KEY_ID,
    amount: totalAmount * 100,
    currency: "INR",
    name: "Bake Boss",
    description: "Crafting Sweet Perfection",
    prefill: {
      name: customerInfo.name,
      email: customerInfo.email,
      contact: customerInfo.phone,
    },
    notes: {
      address: customerInfo.address,
    },
    theme: { color: "#3B1F0E" },

    handler: function (response) {
      console.log("Payment success (direct mode):", response);
      const localOrderId = "BB-" + Date.now();
      clearCart();
      window.location.href = `success.html?order_id=${localOrderId}&name=${encodeURIComponent(customerInfo.name)}`;
    },

    modal: {
      ondismiss: function () {
        showToast("Payment cancelled.", "error");
        resetPayButton();
      },
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.on("payment.failed", function (response) {
    console.error("Payment failed:", response.error);
    showToast("Payment failed: " + response.error.description, "error");
    resetPayButton();
  });
  rzp.open();
}

// ══════════════════════════════════════════════
// MODE B: FULL BACKEND (Supabase Edge Functions)
// ══════════════════════════════════════════════
async function createBackendOrder(amountInPaise) {
  const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/create-order`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SUPABASE_ANON}`,
    },
    body: JSON.stringify({ amount: amountInPaise }),
  });
  if (!res.ok) throw new Error("Backend order creation failed: " + res.status);
  return res.json();
}

function openRazorpayWithOrder(orderData, customerInfo, totalAmount) {
  const options = {
    key: RAZORPAY_KEY_ID,
    amount: totalAmount * 100,
    currency: "INR",
    name: "Bake Boss",
    description: "Crafting Sweet Perfection",
    order_id: orderData.razorpay_order_id,
    prefill: {
      name: customerInfo.name,
      email: customerInfo.email,
      contact: customerInfo.phone,
    },
    theme: { color: "#3B1F0E" },
    handler: async function (response) {
      await verifyAndSaveOrder(response, customerInfo, totalAmount);
    },
    modal: {
      ondismiss: function () {
        showToast("Payment cancelled.", "error");
        resetPayButton();
      },
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.on("payment.failed", function (response) {
    showToast("Payment failed: " + response.error.description, "error");
    resetPayButton();
  });
  rzp.open();
}

async function verifyAndSaveOrder(razorpayResponse, customerInfo, totalAmount) {
  const cart = getCart();
  try {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/verify-payment`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${SUPABASE_ANON}`,
      },
      body: JSON.stringify({
        razorpay_order_id: razorpayResponse.razorpay_order_id,
        razorpay_payment_id: razorpayResponse.razorpay_payment_id,
        razorpay_signature: razorpayResponse.razorpay_signature,
        customer: customerInfo,
        total_amount: totalAmount,
        cart_items: cart.map((i) => ({
          product_id: i.id,
          quantity: i.quantity,
          price: i.price,
        })),
      }),
    });

    const result = await res.json();

    if (res.ok && result.order_id) {
      clearCart();
      window.location.href = `success.html?order_id=${result.order_id}&name=${encodeURIComponent(customerInfo.name)}`;
    } else {
      showToast(
        "Payment done but save failed. Contact support with Payment ID: " +
          razorpayResponse.razorpay_payment_id,
        "error",
      );
      resetPayButton();
    }
  } catch (err) {
    console.error("Verification error:", err);
    showToast(
      "Network error. Contact support with Payment ID: " +
        razorpayResponse.razorpay_payment_id,
      "error",
    );
    resetPayButton();
  }
}

// ─── Reset pay button ───
function resetPayButton() {
  const btn = document.getElementById("pay-btn");
  if (btn) {
    btn.disabled = false;
    btn.textContent = "🔒 Pay Securely";
  }
}

// ══════════════════════════════════════════════
// MAIN: Init checkout page
// ══════════════════════════════════════════════
export function initCheckout() {
  renderOrderReview();

  // Show warning banner if Razorpay key is missing
  if (!HAS_RAZORPAY) {
    const banner = document.createElement("div");
    banner.style.cssText =
      "background:#fff3cd;border:1px solid #ffc107;border-radius:8px;" +
      "padding:12px 16px;margin-bottom:20px;font-size:.85rem;color:#856404;";
    banner.innerHTML =
      "⚠️ <strong>Razorpay key not configured.</strong> " +
      "Open <code>js/checkout.js</code> and paste your <code>RAZORPAY_KEY_ID</code>.";
    document.getElementById("checkout-form")?.prepend(banner);
  }

  const form = document.getElementById("checkout-form");
  if (!form) return;

  form.querySelectorAll("input, textarea").forEach((input) => {
    input.addEventListener("input", () => {
      const error = document.getElementById(`${input.id}-error`);
      if (error) error.classList.remove("show");
    });
  });

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!validateForm()) return;

    const cart = getCart();
    if (cart.length === 0) {
      showToast("Your cart is empty!", "error");
      return;
    }

    if (!HAS_RAZORPAY) {
      showToast(
        "Please set your Razorpay Key ID in js/checkout.js first.",
        "error",
      );
      return;
    }

    const subtotal = getCartTotal();
    const delivery = subtotal >= 500 ? 0 : 60;
    const total = subtotal + delivery;

    const customerInfo = {
      name: document.getElementById("name").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      email: document.getElementById("email").value.trim(),
      address: document.getElementById("address").value.trim(),
    };

    const btn = document.getElementById("pay-btn");
    btn.disabled = true;
    btn.textContent = "Opening payment…";

    if (HAS_SUPABASE) {
      // Full backend flow with signature verification
      try {
        btn.textContent = "Creating order…";
        const orderData = await createBackendOrder(total * 100);
        openRazorpayWithOrder(orderData, customerInfo, total);
        btn.textContent = "Opening payment…";
      } catch (err) {
        console.error(
          "Backend order error — falling back to direct mode:",
          err,
        );
        // Graceful fallback
        openRazorpayDirect(customerInfo, total);
      }
    } else {
      // Direct mode — no backend, works immediately
      openRazorpayDirect(customerInfo, total);
    }
  });
}
