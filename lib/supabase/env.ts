const PLACEHOLDER_URLS = new Set([
  "https://your-project-ref.supabase.co",
  "http://localhost:54321/placeholder",
]);

const PLACEHOLDER_KEYS = new Set([
  "your-supabase-anon-key",
  "your-supabase-service-role-key",
]);

export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabaseEnv();
  if (!url || !anonKey) return false;
  if (PLACEHOLDER_URLS.has(url) || PLACEHOLDER_KEYS.has(anonKey)) return false;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export function isServiceRoleConfigured(): boolean {
  if (!isSupabaseConfigured()) return false;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  return Boolean(serviceKey && !PLACEHOLDER_KEYS.has(serviceKey));
}
