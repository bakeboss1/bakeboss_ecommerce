# 🎂 Bake Boss — Setup Guide

## Project Structure

```
bakeboss/
├── index.html              ← Homepage
├── category.html           ← Category page (Cakes/Cookies/Brownies)
├── cart.html               ← Cart page
├── checkout.html           ← Checkout + Razorpay
├── success.html            ← Order confirmation
├── css/
│   └── styles.css          ← All styles
├── js/
│   ├── supabaseClient.js   ← Supabase SDK init
│   ├── products.js         ← Product fetch & render
│   ├── cart.js             ← Cart (localStorage)
│   └── checkout.js         ← Checkout + Razorpay flow
└── supabase/
    ├── schema.sql          ← Run this in Supabase SQL Editor
    └── functions/
        ├── create-order/   ← Edge Function 1
        └── verify-payment/ ← Edge Function 2
```

---

## Step 1 — Create Supabase Project

1. Go to [supabase.com](https://supabase.com) → New Project
2. Note your **Project URL** and **anon (public) key** from:
   Settings → API → Project API keys
3. Open SQL Editor → paste contents of `supabase/schema.sql` → Run

---

## Step 2 — Configure Frontend

Open `js/supabaseClient.js` and replace:
```js
const SUPABASE_URL  = 'https://YOUR_PROJECT_ID.supabase.co';
const SUPABASE_ANON = 'YOUR_ANON_PUBLIC_KEY';
```

Open `js/checkout.js` and replace:
```js
const RAZORPAY_KEY_ID        = 'rzp_test_YOUR_KEY_ID';       // from Razorpay dashboard
const SUPABASE_FUNCTIONS_URL = 'https://YOUR_PROJECT_ID.supabase.co/functions/v1';
const SUPABASE_ANON          = 'YOUR_ANON_PUBLIC_KEY';
```

---

## Step 3 — Razorpay Setup

1. Sign up at [razorpay.com](https://razorpay.com)
2. Go to Settings → API Keys → Generate Test Key
3. Copy **Key ID** (starts with `rzp_test_`) → paste in `checkout.js`
4. Copy **Key Secret** → you'll need it in Step 5

---

## Step 4 — Resend Email Setup

1. Sign up at [resend.com](https://resend.com)
2. Add and verify your sender domain
3. Go to API Keys → Create API Key → copy it

---

## Step 5 — Deploy Edge Functions

Install Supabase CLI:
```bash
npm install -g supabase
```

Login and link your project:
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_ID
```

Set secrets (environment variables for Edge Functions):
```bash
supabase secrets set RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxx
supabase secrets set RAZORPAY_KEY_SECRET=your_razorpay_secret
supabase secrets set RESEND_API_KEY=re_xxxxxxxxxxxxxxxx
supabase secrets set ADMIN_EMAIL=you@yourdomain.com
supabase secrets set SENDER_EMAIL=orders@bakeboss.in
```

Deploy both functions:
```bash
supabase functions deploy create-order
supabase functions deploy verify-payment
```

---

## Step 6 — Run Locally

No build step needed. Just open `index.html` in your browser, or use a simple server:

```bash
# Option A: Python
python3 -m http.server 3000

# Option B: Node
npx serve .

# Option C: VS Code → Install "Live Server" extension → Right click index.html → Open with Live Server
```

Open: http://localhost:3000

---

## Step 7 — Test Payment

1. Add items to cart
2. Go to checkout, fill in details
3. Click "Pay Securely"
4. Razorpay opens → Use test card:
   - Card: `4111 1111 1111 1111`
   - Expiry: Any future date
   - CVV: Any 3 digits
   - OTP: `1234` (test)
5. On success → redirected to success.html
6. Check Supabase → orders table should have the new order
7. Check your email → confirmation should arrive

---

## Going Live

1. In Razorpay dashboard → switch from Test to Live mode → get Live keys
2. Replace `rzp_test_` key with `rzp_live_` key in `checkout.js`
3. Update Supabase secrets with live Razorpay secret
4. Deploy your frontend to:
   - **Vercel** (recommended, free): `vercel deploy`
   - **Netlify**: Drag & drop the folder
   - **GitHub Pages**: Push to a repo

---

## Optional: WhatsApp via Twilio

In `verify-payment/index.ts`, after saving the order, add:

```typescript
// Twilio WhatsApp
const TWILIO_SID   = Deno.env.get('TWILIO_SID')!;
const TWILIO_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN')!;
const TWILIO_FROM  = 'whatsapp:+14155238886'; // Twilio sandbox number

await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`, {
  method: 'POST',
  headers: {
    'Authorization': `Basic ${btoa(`${TWILIO_SID}:${TWILIO_TOKEN}`)}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  },
  body: new URLSearchParams({
    From: TWILIO_FROM,
    To: `whatsapp:+91${customer.phone}`,
    Body: `🎂 Bake Boss: Hi ${customer.name}! Your order #${order.id} is confirmed. Total: ₹${total_amount}. Delivering soon! 🍰`,
  }),
});
```

Set secrets: `supabase secrets set TWILIO_SID=... TWILIO_AUTH_TOKEN=...`

---

## Support

For issues, check:
- Supabase Logs: Dashboard → Edge Functions → Logs
- Browser Console (F12) for frontend errors
- Razorpay Dashboard → Payments for payment status
