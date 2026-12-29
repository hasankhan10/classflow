import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database, DbUserRole } from "@/lib/supabase/types";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";

const PUBLIC_PREFIXES = [
  "/about",
  "/programs",
  "/results",
  "/admissions",
  "/contact",
  "/login",
  "/portal",
  "/api/portal",
  "/api/enquiries",
];

const ROLE_HOME: Record<DbUserRole, string> = {
  admin: "/admin",
  teacher: "/teacher",
  clerk: "/clerk/enquiries",
};

/**
 * Route-level RBAC matrix matching our Supabase RLS policies.
 * Teachers cannot access expenses, payments, enquiries, faculty, admin, clerk, or settings.
 * Clerks cannot access global admin profit reports, teacher-only portals, or modify institute settings.
 */
const RESTRICTED_PREFIXES: Record<DbUserRole, string[]> = {
  admin: [],
  teacher: ["/admin", "/clerk", "/fees", "/enquiries", "/faculty", "/settings", "/assistant", "/staff-attendance", "/payroll"],
  clerk: ["/admin", "/teacher", "/settings", "/staff-attendance", "/payroll"],
};

function isPublicPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function getRoleHomePath(role: DbUserRole): string {
  return ROLE_HOME[role] ?? "/";
}

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Never block public API endpoints (read-only portal & admissions enquiry form)
  if (
    pathname.startsWith("/api/portal") ||
    pathname.startsWith("/api/enquiries")
  ) {
    return NextResponse.next();
  }

  // Graceful fallback when Supabase credentials are not yet configured locally
  // so the UI shell and /login page can still be previewed without crashing.
  if (!isSupabaseConfigured()) {
    const response = NextResponse.next({ request });
    response.headers.set("x-classflow-auth-mode", "unconfigured");
    return response;
  }

  let supabaseResponse = NextResponse.next({ request });
  const { url, anonKey } = getSupabaseEnv();

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always call getUser() (validates JWT against Supabase Auth server)
  let user = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (!error) user = data.user;
  } catch {
    user = null;
  }

  // Unauthenticated request to a protected page -> redirect to /login
  if (!user && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (user) {
    const { data: profileData } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    const profile = profileData as {
      role: DbUserRole;
      is_active: boolean;
    } | null;

    // Inactive staff accounts cannot access the app
    if (profile && !profile.is_active && pathname !== "/login") {
      await supabase.auth.signOut();
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("error", "inactive");
      return NextResponse.redirect(loginUrl);
    }

    const role: DbUserRole = profile?.role ?? "teacher";

    // Authenticated user visiting /login -> redirect to their role landing page
    if (pathname === "/login") {
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = getRoleHomePath(role);
      targetUrl.search = "";
      return NextResponse.redirect(targetUrl);
    }

    // Enforce role-based route restrictions
    const forbidden = RESTRICTED_PREFIXES[role].some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
    if (forbidden) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = getRoleHomePath(role);
      redirectUrl.searchParams.set("restricted", "1");
      return NextResponse.redirect(redirectUrl);
    }
  }

  return supabaseResponse;
}
