import { NextResponse } from "next/server";
import { loadPortalByToken } from "@/lib/supabase/portal";
import { isServiceRoleConfigured } from "@/lib/supabase/env";

/**
 * Read-only Parent/Student zero-app magic-link portal API endpoint.
 * Shares the exact server-side validation & scoping logic in loadPortalByToken().
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const trimmed = token?.trim() ?? "";

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      trimmed
    )
  ) {
    return NextResponse.json(
      { error: "Invalid portal token format." },
      { status: 400 }
    );
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      {
        error: "Portal API is not connected to Supabase yet.",
        configured: false,
      },
      { status: 503 }
    );
  }

  try {
    const result = await loadPortalByToken(trimmed);
    if (result.status !== "ok") {
      return NextResponse.json(
        { error: "Portal link is invalid or inactive." },
        { status: result.status === "invalid" ? 400 : 404 }
      );
    }

    return NextResponse.json(result.data, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch {
    return NextResponse.json(
      { error: "Unexpected error while loading portal." },
      { status: 500 }
    );
  }
}
