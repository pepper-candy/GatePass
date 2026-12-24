import { createClient } from "@supabase/supabase-js";

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
export const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const url = supabaseUrl;
const key = supabasePublishableKey;

export const supabaseConfigured = Boolean(url && key);

// Vite inlines these at build time. Empty strings crash createClient before React
// can show MissingConfigScreen (that is what the Vercel deploy looked like).
export const supabase = createClient(url || "https://unconfigured.invalid", key || "unconfigured", {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
