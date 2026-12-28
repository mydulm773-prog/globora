import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

function getSupabaseClient(): SupabaseClient {
  if (client) return client;

  // Office has an isolated Supabase project and intentionally uses its own
  // environment-variable namespace. Other products use the standard names.
  const supabaseUrl =
    process.env.NEXT_PUBLIC_OFFICE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_OFFICE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Supabase configuration is missing for this deployment. Set the product's own NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (or the matching OFFICE-prefixed variables for GLOBORA Office)."
    );
  }

  client = createClient(supabaseUrl, supabaseKey);
  return client;
}

function bindNestedMethods<T>(value: T): T {
  if (!value || typeof value !== "object") return value;

  return new Proxy(value as object, {
    get(target, property, receiver) {
      const result = Reflect.get(target, property, receiver);
      if (typeof result === "function") return result.bind(target);
      if (result && typeof result === "object") return bindNestedMethods(result);
      return result;
    },
  }) as T;
}

// Defer client creation until the browser actually uses Supabase. This keeps
// Next.js static prerender/build from failing when a deployment does not need
// Supabase at build time, while preserving a clear runtime configuration error.
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, property) {
    const instance = getSupabaseClient();
    const result = Reflect.get(instance, property, instance);
    if (typeof result === "function") return result.bind(instance);
    if (result && typeof result === "object") return bindNestedMethods(result);
    return result;
  },
});
