// ============================================
// products.js — Fetch & render products
// ============================================

import { supabase } from './supabaseClient.js';
import { addToCart } from './cart.js';

// ─── Fallback sample data (shown if Supabase isn't configured yet) ───
const SAMPLE_PRODUCTS = [
  {
    id: 1,
    name: 'Chocolate Truffle Cake',
    category: 'Cakes',
    price: 799,
    image_url: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&q=80',
    description: 'Rich dark chocolate layers with velvety ganache and hand-rolled truffles on top.',
    badge: 'Bestseller'
  },
  {
    id: 2,
    name: 'Red Velvet Cake',
    category: 'Cakes',
    price: 749,
    image_url: 'https://images.unsplash.com/photo-1616541823729-00fe0aacd32c?w=600&q=80',
    description: 'Classic red velvet with cream cheese frosting and a hint of cocoa.',
    badge: null
  },
  {
    id: 3,
    name: 'Vanilla Dream Cake',
    category: 'Cakes',
    price: 649,
    image_url: 'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=600&q=80',
    description: 'Light vanilla sponge layered with whipped cream and fresh berries.',
    badge: 'New'
  },
  {
    id: 4,
    name: 'Choco Chip Cookies',
    category: 'Cookies',
    price: 249,
    image_url: 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=600&q=80',
    description: 'Thick, chewy cookies loaded with premium semi-sweet chocolate chips. Pack of 6.',
    badge: 'Bestseller'
  },
  {
    id: 5,
    name: 'Butter Almond Cookies',
    category: 'Cookies',
    price: 279,
    image_url: 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=600&q=80',
    description: 'Melt-in-mouth butter cookies with toasted almonds and a dusting of icing sugar.',
    badge: null
  },
  {
    id: 6,
    name: 'Fudge Brownies',
    category: 'Brownies',
    price: 349,
    image_url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&q=80',
    description: 'Dense, fudgy brownies with a crackly top and gooey chocolate center. Box of 4.',
    badge: 'Bestseller'
  },
  {
    id: 7,
    name: 'Nutella Swirl Brownies',
    category: 'Brownies',
    price: 399,
    image_url: 'https://images.unsplash.com/photo-1589375679750-03e3f1e52b72?w=600&q=80',
    description: 'Fudgy brownies swirled with Nutella, topped with chopped hazelnuts.',
    badge: 'New'
  },
  {
    id: 8,
    name: 'Lemon Zest Cookies',
    category: 'Cookies',
    price: 259,
    image_url: 'https://images.unsplash.com/photo-1621236378699-8597faf6a176?w=600&q=80',
    description: 'Bright, tangy lemon cookies with a soft center and crinkly sugar-dusted top.',
    badge: null
  }
];

// ─── Fetch from Supabase, fallback to sample ───
export async function fetchProducts(category = null) {
  try {
    let query = supabase.from('products').select('*').order('id');
    if (category) query = query.eq('category', category);

    const { data, error } = await query;

    if (error || !data || data.length === 0) {
      console.warn('Using sample products (Supabase not configured or empty)');
      return category
        ? SAMPLE_PRODUCTS.filter(p => p.category === category)
        : SAMPLE_PRODUCTS;
    }
    return data;
  } catch {
    return category
      ? SAMPLE_PRODUCTS.filter(p => p.category === category)
      : SAMPLE_PRODUCTS;
  }
}

// ─── Render product cards into a container ───
export function renderProducts(products, container) {
  if (!container) return;

  if (products.length === 0) {
    container.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding: 60px 0; color: var(--text-light);">
        <div style="font-size:3rem; margin-bottom:12px;">🍰</div>
        <p>No products found in this category.</p>
      </div>`;
    return;
  }

  container.innerHTML = products.map(p => `
    <div class="product-card" data-id="${p.id}">
      <div class="product-card-img-wrap">
        <img src="${p.image_url}" alt="${p.name}" loading="lazy"
             onerror="this.src='https://images.unsplash.com/photo-1587668178277-295251f900ce?w=600&q=80'">
        ${p.badge ? `<span class="product-badge">${p.badge}</span>` : ''}
      </div>
      <div class="product-card-body">
        <div class="product-category">${p.category}</div>
        <h3 class="product-name">${p.name}</h3>
        <p class="product-desc">${p.description}</p>
        <div class="product-footer">
          <div class="product-price">₹${p.price} <span>/ piece</span></div>
          <button class="add-to-cart-btn" onclick="handleAddToCart(${JSON.stringify(p).replace(/"/g, '&quot;')})">
            🛒 Add
          </button>
        </div>
      </div>
    </div>
  `).join('');
}

// ─── Render skeletons while loading ───
export function renderSkeletons(container, count = 8) {
  if (!container) return;
  container.innerHTML = Array(count).fill(`
    <div class="skeleton-card">
      <div class="skeleton skeleton-img"></div>
      <div class="skeleton-body">
        <div class="skeleton skeleton-line short"></div>
        <div class="skeleton skeleton-line medium" style="margin-bottom:14px"></div>
        <div class="skeleton skeleton-line" style="height:8px"></div>
        <div class="skeleton skeleton-line" style="height:8px"></div>
      </div>
    </div>
  `).join('');
}

// Global handler (for onclick in rendered HTML)
window.handleAddToCart = function(product) {
  addToCart(product);
};
