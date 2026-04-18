// ============================================
// cart.js — Cart management via localStorage
// ============================================

const CART_KEY = 'bakeboss_cart';

// ─── Show toast notification ───
export function showToast(message, type = 'success') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span>${type === 'success' ? '✅' : '❌'}</span>
    <span>${message}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('hiding');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ─── Get cart from localStorage ───
export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch {
    return [];
  }
}

// ─── Save cart to localStorage ───
function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
}

// ─── Add item to cart ───
export function addToCart(product) {
  const cart = getCart();
  const existing = cart.find(i => i.id === product.id);

  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ ...product, quantity: 1 });
  }

  saveCart(cart);
  showToast(`${product.name} added to cart!`);

  // Animate button
  const btn = document.querySelector(`.product-card[data-id="${product.id}"] .add-to-cart-btn`);
  if (btn) {
    btn.classList.add('added');
    btn.textContent = '✓ Added';
    setTimeout(() => {
      btn.classList.remove('added');
      btn.innerHTML = '🛒 Add';
    }, 1500);
  }
}

// ─── Remove item from cart ───
export function removeFromCart(productId) {
  const cart = getCart().filter(i => i.id !== productId);
  saveCart(cart);
}

// ─── Update item quantity ───
export function updateQuantity(productId, delta) {
  const cart = getCart();
  const item = cart.find(i => i.id === productId);
  if (!item) return;

  item.quantity += delta;
  if (item.quantity <= 0) {
    removeFromCart(productId);
    return;
  }
  saveCart(cart);
}

// ─── Get cart total ───
export function getCartTotal() {
  return getCart().reduce((sum, i) => sum + i.price * i.quantity, 0);
}

// ─── Get cart item count ───
export function getCartCount() {
  return getCart().reduce((sum, i) => sum + i.quantity, 0);
}

// ─── Clear cart ───
export function clearCart() {
  localStorage.removeItem(CART_KEY);
  updateCartBadge();
}

// ─── Update cart badge in navbar ───
export function updateCartBadge() {
  const badges = document.querySelectorAll('.cart-badge');
  const count = getCartCount();
  badges.forEach(b => {
    b.textContent = count;
    b.style.display = count > 0 ? 'flex' : 'none';
  });
}

// ─── Render cart page ───
export function renderCartPage() {
  const cart = getCart();
  const itemsContainer = document.getElementById('cart-items');
  const summaryContainer = document.getElementById('cart-summary');
  const emptyState = document.getElementById('empty-cart');

  if (!itemsContainer) return;

  if (cart.length === 0) {
    itemsContainer.innerHTML = '';
    if (summaryContainer) summaryContainer.style.display = 'none';
    if (emptyState) emptyState.style.display = 'block';
    return;
  }

  if (emptyState) emptyState.style.display = 'none';
  if (summaryContainer) summaryContainer.style.display = 'block';

  // Render items
  itemsContainer.innerHTML = cart.map(item => `
    <div class="cart-item" id="cart-item-${item.id}">
      <img class="cart-item-img"
           src="${item.image_url}"
           alt="${item.name}"
           onerror="this.src='https://images.unsplash.com/photo-1587668178277-295251f900ce?w=200&q=60'">
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-cat">${item.category}</div>
        <div class="cart-item-price">₹${(item.price * item.quantity).toLocaleString('en-IN')}</div>
      </div>
      <div class="qty-control">
        <button class="qty-btn" onclick="changeQty(${item.id}, -1)">−</button>
        <span class="qty-value">${item.quantity}</span>
        <button class="qty-btn" onclick="changeQty(${item.id}, 1)">+</button>
      </div>
      <button class="remove-btn" onclick="deleteItem(${item.id})">Remove</button>
    </div>
  `).join('');

  // Render summary
  const subtotal = getCartTotal();
  const delivery = subtotal >= 500 ? 0 : 60;
  const total = subtotal + delivery;

  const summaryEl = document.getElementById('summary-details');
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="summary-row">
        <span class="label">Subtotal (${getCartCount()} items)</span>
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

// Global handlers for cart page onclick
window.changeQty = function(id, delta) {
  updateQuantity(id, delta);
  renderCartPage();
};
window.deleteItem = function(id) {
  removeFromCart(id);
  renderCartPage();
  showToast('Item removed from cart', 'error');
};
