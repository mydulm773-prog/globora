import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_OFFICE_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_OFFICE_SUPABASE_ANON_KEY;

export const officeSupabaseConfigured = Boolean(url && key);

// Keep Next.js static prerender/build independent from deployment secrets.
// The auth gate blocks use of this inert client until real Office credentials exist.
export const supabase = createClient(
  url || "https://office-config-missing.invalid",
  key || "office-config-missing",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "globora-office-auth",
    },
  },
);
