-- ============================================
-- Bake Boss — Supabase Database Setup
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================

-- ─── 1. Products Table ───
CREATE TABLE IF NOT EXISTS products (
  id          BIGSERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL CHECK (category IN ('Cakes', 'Cookies', 'Brownies')),
  price       INTEGER NOT NULL,          -- in INR (whole number)
  image_url   TEXT NOT NULL,
  description TEXT,
  badge       TEXT,                      -- e.g. 'Bestseller', 'New', null
  in_stock    BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── 2. Orders Table ───
CREATE TABLE IF NOT EXISTS orders (
  id                  BIGSERIAL PRIMARY KEY,
  customer_name       TEXT NOT NULL,
  phone               TEXT NOT NULL,
  email               TEXT NOT NULL,
  address             TEXT NOT NULL,
  total_amount        INTEGER NOT NULL,  -- in INR
  payment_status      TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','failed','refunded')),
  razorpay_order_id   TEXT,
  razorpay_payment_id TEXT,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ─── 3. Order Items Table ───
CREATE TABLE IF NOT EXISTS order_items (
  id         BIGSERIAL PRIMARY KEY,
  order_id   BIGINT REFERENCES orders(id) ON DELETE CASCADE,
  product_id BIGINT REFERENCES products(id),
  quantity   INTEGER NOT NULL DEFAULT 1,
  price      INTEGER NOT NULL,           -- price at time of purchase
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ─── 4. Row Level Security (RLS) ───

-- Products: anyone can read, only service_role can write
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read products"
  ON products FOR SELECT USING (true);

-- Orders: only service_role (Edge Functions) can insert/read
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role only for orders"
  ON orders USING (auth.role() = 'service_role');

-- Order Items: same
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role only for order_items"
  ON order_items USING (auth.role() = 'service_role');


-- ─── 5. Sample Products ───
INSERT INTO products (name, category, price, image_url, description, badge) VALUES
(
  'Chocolate Truffle Cake',
  'Cakes',
  799,
  'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&q=80',
  'Rich dark chocolate layers with velvety ganache and hand-rolled truffles on top.',
  'Bestseller'
),
(
  'Red Velvet Cake',
  'Cakes',
  749,
  'https://images.unsplash.com/photo-1616541823729-00fe0aacd32c?w=600&q=80',
  'Classic red velvet with cream cheese frosting and a hint of cocoa.',
  NULL
),
(
  'Vanilla Dream Cake',
  'Cakes',
  649,
  'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?w=600&q=80',
  'Light vanilla sponge layered with whipped cream and fresh berries.',
  'New'
),
(
  'Choco Chip Cookies',
  'Cookies',
  249,
  'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=600&q=80',
  'Thick, chewy cookies loaded with premium semi-sweet chocolate chips. Pack of 6.',
  'Bestseller'
),
(
  'Butter Almond Cookies',
  'Cookies',
  279,
  'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=600&q=80',
  'Melt-in-mouth butter cookies with toasted almonds and icing sugar.',
  NULL
),
(
  'Lemon Zest Cookies',
  'Cookies',
  259,
  'https://images.unsplash.com/photo-1621236378699-8597faf6a176?w=600&q=80',
  'Bright, tangy lemon cookies with a soft center and crinkly sugar-dusted top.',
  NULL
),
(
  'Fudge Brownies',
  'Brownies',
  349,
  'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&q=80',
  'Dense, fudgy brownies with a crackly top and gooey chocolate center. Box of 4.',
  'Bestseller'
),
(
  'Nutella Swirl Brownies',
  'Brownies',
  399,
  'https://images.unsplash.com/photo-1589375679750-03e3f1e52b72?w=600&q=80',
  'Fudgy brownies swirled with Nutella, topped with chopped hazelnuts.',
  'New'
);

-- ─── Done! ───
-- You should now see 8 products in the products table.
-- Orders and order_items will be populated when customers place orders.
