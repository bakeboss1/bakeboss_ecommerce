// ============================================
// supabaseClient.js — Supabase SDK init
// Replace YOUR_SUPABASE_URL and YOUR_ANON_KEY
// with your actual project values from:
// https://supabase.com/dashboard → Settings → API
// ============================================

const SUPABASE_URL   = 'https://YOUR_PROJECT_ID.supabase.co';
const SUPABASE_ANON  = 'YOUR_ANON_PUBLIC_KEY';

// Using Supabase CDN client (loaded via <script> in HTML)
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON);

export { supabase };
