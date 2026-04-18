// ============================================
// supabaseClient.js — Supabase SDK init
// Replace YOUR_SUPABASE_URL and YOUR_ANON_KEY
// with your actual project values from:
// https://supabase.com/dashboard → Settings → API
// ============================================

const SUPABASE_URL = "https://nbdsmnvaxjgfwjuutshw.supabase.co";
const SUPABASE_ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5iZHNtbnZheGpnZndqdXV0c2h3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY0ODMzMjYsImV4cCI6MjA5MjA1OTMyNn0.rL3jj9K8m5aH2qXJ1M0BbQFTVcuGDpyzYOl_Xp4m09I";

// Using Supabase CDN client (loaded via <script> in HTML)
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON);

export { supabase };
