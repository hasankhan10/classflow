import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const checkinSchema = z.object({
  token: z.string().uuid(),
});

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function getCurrentIst(): { date: string; minutes: number; timeStr: string } {
  const now = new Date();
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return {
    date,
    minutes: h * 60 + m,
    timeStr: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
  };
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    return NextResponse.json({ error: "Account is inactive." }, { status: 403 });
  }

  const parsed = checkinSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid QR code." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: settings } = await admin
    .from("settings")
    .select("attendance_qr_token, institute_name, open_time, close_time, is_open")
    .limit(1)
    .maybeSingle();

  if (
    !settings?.attendance_qr_token ||
    settings.attendance_qr_token !== parsed.data.token
  ) {
    return NextResponse.json(
      { error: "This QR code is expired or invalid. Please scan the current wall QR." },
      { status: 403 }
    );
  }

  // Enforce institute open toggle & working hours (IST)
  if (!settings.is_open) {
    return NextResponse.json(
      { error: "Institute is currently closed. Attendance is disabled." },
      { status: 403 }
    );
  }

  const ist = getCurrentIst();
  const openMin = toMinutes(settings.open_time || "09:00");
  const closeMin = toMinutes(settings.close_time || "17:00");

  if (ist.minutes < openMin || ist.minutes > closeMin) {
    return NextResponse.json(
      {
        error: `Institute is closed right now (${ist.timeStr} IST). Attendance is accepted only between ${settings.open_time} and ${settings.close_time}.`,
      },
      { status: 403 }
    );
  }

  // Auto-calculate late: more than 3 hours (180 mins) after open_time
  const status = ist.minutes - openMin > 180 ? "late" : "present";
  const nowIso = new Date().toISOString();

  const { error } = await admin.from("staff_attendance").upsert(
    {
      staff_id: user.id,
      date: ist.date,
      status,
      method: "qr",
      checked_in_at: nowIso,
      marked_by: user.id,
    },
    { onConflict: "staff_id,date" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Return minimal confirmation only (attendance records remain strictly Admin-only)
  return NextResponse.json({
    ok: true,
    name: profile.full_name,
    instituteName: settings.institute_name,
    date: ist.date,
    checkedInAt: nowIso,
  });
}
