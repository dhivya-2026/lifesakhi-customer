import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const APP_CONFIG = {
  appEnv: import.meta.env.VITE_APP_ENV || "development",
  websiteUrl: import.meta.env.VITE_WEBSITE_URL || "https://apna-care.vercel.app",
  supabaseUrl,
  isConfigured: Boolean(supabaseUrl && supabaseAnonKey),
};

export const supabase: SupabaseClient | null = APP_CONFIG.isConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;
