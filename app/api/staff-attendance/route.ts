import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const saveSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  entries: z.array(
    z.object({
      staff_id: z.string().uuid(),
      status: z.enum(["present", "absent", "half_day", "leave"]),
    })
  ),
});

async function requireAdminOrClerk() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile ||
    !profile.is_active ||
    (profile.role !== "admin" && profile.role !== "clerk")
  ) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { userId: user.id, role: profile.role };
}

export async function GET(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({
      staff: [],
      daily: [],
      monthly: [],
      classMarkerIds: [],
    });
  }

  const auth = await requireAdminOrClerk();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") || new Date().toISOString().slice(0, 10);
  const month = searchParams.get("month") || date.slice(0, 7);
  const monthStart = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);

  const admin = createAdminClient();
  const [staffRes, dailyRes, monthlyRes, classAttRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, email, role, is_active")
      .in("role", ["teacher", "clerk"])
      .eq("is_active", true)
      .order("full_name"),
    admin
      .from("staff_attendance")
      .select("staff_id, status")
      .eq("date", date),
    admin
      .from("staff_attendance")
      .select("staff_id, status")
      .gte("date", monthStart)
      .lt("date", nextMonth),
    admin
      .from("attendance")
      .select("marked_by")
      .eq("date", date)
      .not("marked_by", "is", null),
  ]);

  if (staffRes.error || dailyRes.error || monthlyRes.error) {
    return NextResponse.json(
      {
        error:
          staffRes.error?.message ||
          dailyRes.error?.message ||
          monthlyRes.error?.message,
      },
      { status: 400 }
    );
  }

  const classMarkerIds = Array.from(
    new Set(
      (classAttRes.data ?? [])
        .map((r) => r.marked_by)
        .filter((id): id is string => Boolean(id))
    )
  );

  return NextResponse.json({
    staff: staffRes.data ?? [],
    daily: dailyRes.data ?? [],
    monthly: monthlyRes.data ?? [],
    classMarkerIds,
  });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const auth = await requireAdminOrClerk();
  if ("error" in auth) return auth.error;

  const parsed = saveSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid attendance payload" }, { status: 400 });
  }

  if (parsed.data.entries.length === 0) {
    return NextResponse.json({ ok: true });
  }

  const admin = createAdminClient();
  const rows = parsed.data.entries.map((entry) => ({
    staff_id: entry.staff_id,
    date: parsed.data.date,
    status: entry.status,
    marked_by: auth.userId,
  }));

  const { error } = await admin
    .from("staff_attendance")
    .upsert(rows, { onConflict: "staff_id,date" });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
