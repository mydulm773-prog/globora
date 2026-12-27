import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_OFFICE_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_OFFICE_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error("GLOBORA Office Supabase configuration is missing. Set NEXT_PUBLIC_OFFICE_SUPABASE_URL and NEXT_PUBLIC_OFFICE_SUPABASE_ANON_KEY.");
}

export const supabase = createClient(url, key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: "globora-office-auth",
  },
});
