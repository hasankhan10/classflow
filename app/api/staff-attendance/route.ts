import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const overrideSchema = z.object({
  staff_id: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["present", "late", "absent", "half_day", "leave"]),
});

const patchSchema = z.object({
  regenerateQr: z.boolean().optional(),
  open_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  close_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  is_open: z.boolean().optional(),
});

async function requireAdmin() {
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

  if (!profile || !profile.is_active || profile.role !== "admin") {
    return { error: NextResponse.json({ error: "Admin access required" }, { status: 403 }) };
  }
  return { userId: user.id };
}

export async function GET(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({
      staff: [],
      daily: [],
      monthly: [],
      classMarkerIds: [],
      qrToken: null,
      instituteName: "ClassFlow Academy",
      openTime: "09:00",
      closeTime: "17:00",
      isOpen: true,
    });
  }

  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") || new Date().toISOString().slice(0, 10);
  const month = searchParams.get("month") || date.slice(0, 7);
  const monthStart = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);

  const admin = createAdminClient();
  const [staffRes, dailyRes, monthlyRes, classAttRes, settingsRes] =
    await Promise.all([
      admin
        .from("profiles")
        .select("id, full_name, email, role, is_active")
        .in("role", ["teacher", "clerk"])
        .eq("is_active", true)
        .order("full_name"),
      admin
        .from("staff_attendance")
        .select("staff_id, status, method, checked_in_at")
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
      admin
        .from("settings")
        .select("id, institute_name, attendance_qr_token, open_time, close_time, is_open")
        .limit(1)
        .maybeSingle(),
    ]);

  let qrToken = settingsRes.data?.attendance_qr_token ?? null;
  if (!qrToken && settingsRes.data?.id) {
    const newToken = crypto.randomUUID();
    await admin
      .from("settings")
      .update({ attendance_qr_token: newToken })
      .eq("id", settingsRes.data.id);
    qrToken = newToken;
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
    qrToken,
    instituteName: settingsRes.data?.institute_name ?? "ClassFlow Academy",
    openTime: settingsRes.data?.open_time ?? "09:00",
    closeTime: settingsRes.data?.close_time ?? "17:00",
    isOpen: settingsRes.data?.is_open ?? true,
  });
}

// Admin manual override
export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const parsed = overrideSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin.from("staff_attendance").upsert(
    {
      staff_id: parsed.data.staff_id,
      date: parsed.data.date,
      status: parsed.data.status,
      method: "manual",
      checked_in_at: new Date().toISOString(),
      marked_by: auth.userId,
    },
    { onConflict: "staff_id,date" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

// Update institute hours / open toggle OR regenerate wall QR token
export async function PATCH(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => ({}));
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings update" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: settings } = await admin
    .from("settings")
    .select("id")
    .limit(1)
    .maybeSingle();

  if (!settings?.id) {
    return NextResponse.json({ error: "Settings row missing" }, { status: 404 });
  }

  const updatePayload: {
    attendance_qr_token?: string;
    open_time?: string;
    close_time?: string;
    is_open?: boolean;
  } = {};

  if (parsed.data.regenerateQr) {
    updatePayload.attendance_qr_token = crypto.randomUUID();
  }
  if (parsed.data.open_time) updatePayload.open_time = parsed.data.open_time;
  if (parsed.data.close_time) updatePayload.close_time = parsed.data.close_time;
  if (typeof parsed.data.is_open === "boolean") updatePayload.is_open = parsed.data.is_open;

  const { error } = await admin
    .from("settings")
    .update(updatePayload)
    .eq("id", settings.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    ...(updatePayload.attendance_qr_token
      ? { qrToken: updatePayload.attendance_qr_token }
      : {}),
  });
}
