import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { getSupabaseEnv, isServiceRoleConfigured } from "@/lib/supabase/env";

/**
 * SERVER-ONLY Supabase admin client using the service role key.
 * NEVER import this module into Client Components.
 * Intended strictly for dedicated server routes such as /api/portal/[token].
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("createAdminClient() cannot be called in the browser.");
  }

  if (!isServiceRoleConfigured()) {
    throw new Error(
      "Supabase service role key is not configured. Set SUPABASE_SERVICE_ROLE_KEY in .env.local."
    );
  }

  const { url } = getSupabaseEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();

  return createSupabaseClient<Database>(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
