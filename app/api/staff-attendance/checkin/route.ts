import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const checkinSchema = z.object({
  token: z.string().uuid(),
});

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
    .select("attendance_qr_token, institute_name")
    .limit(1)
    .maybeSingle();

  if (
    !settings?.attendance_qr_token ||
    settings.attendance_qr_token !== parsed.data.token
  ) {
    return NextResponse.json(
      { error: "This QR code is expired or invalid. Please ask Admin for the current wall QR." },
      { status: 403 }
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();

  const { error } = await admin.from("staff_attendance").upsert(
    {
      staff_id: user.id,
      date: today,
      status: "present",
      method: "qr",
      checked_in_at: nowIso,
      marked_by: user.id,
    },
    { onConflict: "staff_id,date" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    name: profile.full_name,
    role: profile.role,
    instituteName: settings.institute_name,
    date: today,
    checkedInAt: nowIso,
  });
}
