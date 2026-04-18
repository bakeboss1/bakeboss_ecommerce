// ============================================
// checkout.js — Checkout flow & Razorpay
// ============================================

import { getCart, getCartTotal, clearCart, showToast } from './cart.js';

// ─── Replace with your Razorpay Key ID (public — safe to expose) ───
const RAZORPAY_KEY_ID = 'rzp_test_YOUR_KEY_ID';

// ─── Your Supabase project URL (for Edge Functions) ───
const SUPABASE_FUNCTIONS_URL = 'https://YOUR_PROJECT_ID.supabase.co/functions/v1';
const SUPABASE_ANON = 'YOUR_ANON_PUBLIC_KEY';

// ─── Render order review sidebar ───
export function renderOrderReview() {
  const cart = getCart();
  const container = document.getElementById('order-items-list');
  if (!container) return;

  if (cart.length === 0) {
    window.location.href = 'cart.html';
    return;
  }

  container.innerHTML = cart.map(item => `
    <div class="order-item-row">
      <img src="${item.image_url}" alt="${item.name}"
           onerror="this.src='https://images.unsplash.com/photo-1587668178277-295251f900ce?w=100&q=60'">
      <div class="info">
        <div class="name">${item.name}</div>
        <div class="qty">Qty: ${item.quantity}</div>
      </div>
      <div class="price">₹${(item.price * item.quantity).toLocaleString('en-IN')}</div>
    </div>
  `).join('');

  const subtotal = getCartTotal();
  const delivery = subtotal >= 500 ? 0 : 60;
  const total = subtotal + delivery;

  const summaryEl = document.getElementById('checkout-summary-totals');
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="summary-row">
        <span class="label">Subtotal</span>
        <span class="value">₹${subtotal.toLocaleString('en-IN')}</span>
      </div>
      <div class="summary-row">
        <span class="label">Delivery</span>
        <span class="value">${delivery === 0 ? '<span style="color:#6BCB77">FREE</span>' : '₹' + delivery}</span>
      </div>
      <div class="summary-row total">
        <span class="label">Total</span>
        <span class="value">₹${total.toLocaleString('en-IN')}</span>
      </div>
    `;
  }
}

// ─── Form validation ───
function validateForm() {
  const fields = ['name', 'phone', 'email', 'address'];
  let valid = true;

  fields.forEach(id => {
    const input = document.getElementById(id);
    const error = document.getElementById(`${id}-error`);
    const val = input?.value.trim();

    if (!val) {
      if (error) { error.textContent = 'This field is required.'; error.classList.add('show'); }
      valid = false;
    } else if (id === 'phone' && !/^[6-9]\d{9}$/.test(val)) {
      if (error) { error.textContent = 'Enter a valid 10-digit Indian mobile number.'; error.classList.add('show'); }
      valid = false;
    } else if (id === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
      if (error) { error.textContent = 'Enter a valid email address.'; error.classList.add('show'); }
      valid = false;
    } else {
      if (error) error.classList.remove('show');
    }
  });

  return valid;
}

// ─── Step 1: Create Razorpay order via Supabase Edge Function ───
async function createRazorpayOrder(amountInPaise) {
  const response = await fetch(`${SUPABASE_FUNCTIONS_URL}/create-order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${SUPABASE_ANON}`
    },
    body: JSON.stringify({ amount: amountInPaise })
  });

  if (!response.ok) throw new Error('Failed to create order');
  return response.json(); // { razorpay_order_id }
}

// ─── Step 2: Open Razorpay checkout ───
function openRazorpay(orderData, customerInfo, totalAmount) {
  const options = {
    key: RAZORPAY_KEY_ID,
    amount: totalAmount * 100, // paise
    currency: 'INR',
    name: 'Bake Boss',
    description: 'Crafting Sweet Perfection',
    image: '', // optional logo URL
    order_id: orderData.razorpay_order_id,
    prefill: {
      name: customerInfo.name,
      email: customerInfo.email,
      contact: customerInfo.phone
    },
    theme: { color: '#3B1F0E' },
    handler: async function(response) {
      // Step 3: Verify payment on backend
      await verifyAndSaveOrder(response, customerInfo, totalAmount);
    },
    modal: {
      ondismiss: function() {
        showToast('Payment cancelled.', 'error');
        resetPayButton();
      }
    }
  };

  const rzp = new Razorpay(options);
  rzp.on('payment.failed', function(response) {
    showToast(`Payment failed: ${response.error.description}`, 'error');
    resetPayButton();
  });
  rzp.open();
}

// ─── Step 3: Verify payment + save order via Edge Function ───
async function verifyAndSaveOrder(razorpayResponse, customerInfo, totalAmount) {
  const cart = getCart();

  try {
    const response = await fetch(`${SUPABASE_FUNCTIONS_URL}/verify-payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON}`
      },
      body: JSON.stringify({
        razorpay_order_id: razorpayResponse.razorpay_order_id,
        razorpay_payment_id: razorpayResponse.razorpay_payment_id,
        razorpay_signature: razorpayResponse.razorpay_signature,
        customer: customerInfo,
        total_amount: totalAmount,
        cart_items: cart.map(i => ({
          product_id: i.id,
          quantity: i.quantity,
          price: i.price
        }))
      })
    });

    const result = await response.json();

    if (response.ok && result.order_id) {
      clearCart();
      // Redirect to success page
      window.location.href = `success.html?order_id=${result.order_id}&name=${encodeURIComponent(customerInfo.name)}`;
    } else {
      showToast('Payment verified but order save failed. Contact support.', 'error');
      resetPayButton();
    }
  } catch (err) {
    console.error('Verification error:', err);
    showToast('Network error during verification. Please contact support.', 'error');
    resetPayButton();
  }
}

function resetPayButton() {
  const btn = document.getElementById('pay-btn');
  if (btn) {
    btn.disabled = false;
    btn.textContent = '🔒 Pay Securely';
  }
}

// ─── Main: init checkout page ───
export function initCheckout() {
  renderOrderReview();

  const form = document.getElementById('checkout-form');
  if (!form) return;

  // Clear errors on input
  form.querySelectorAll('input, textarea').forEach(input => {
    input.addEventListener('input', () => {
      const error = document.getElementById(`${input.id}-error`);
      if (error) error.classList.remove('show');
    });
  });

  form.addEventListener('submit', async function(e) {
    e.preventDefault();
    if (!validateForm()) return;

    const cart = getCart();
    if (cart.length === 0) {
      showToast('Your cart is empty!', 'error');
      return;
    }

    const subtotal = getCartTotal();
    const delivery = subtotal >= 500 ? 0 : 60;
    const total = subtotal + delivery;

    const customerInfo = {
      name:    document.getElementById('name').value.trim(),
      phone:   document.getElementById('phone').value.trim(),
      email:   document.getElementById('email').value.trim(),
      address: document.getElementById('address').value.trim()
    };

    const btn = document.getElementById('pay-btn');
    btn.disabled = true;
    btn.textContent = 'Creating order…';

    try {
      const orderData = await createRazorpayOrder(total * 100);
      openRazorpay(orderData, customerInfo, total);
      btn.textContent = 'Opening payment…';
    } catch (err) {
      console.error(err);
      showToast('Could not initiate payment. Please try again.', 'error');
      resetPayButton();
    }
  });
}
