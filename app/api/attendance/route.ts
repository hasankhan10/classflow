import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeFinalExamRanks } from "@/lib/admin/exam-ranks";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ records: [], groups: [], students: [], ranks: {} });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId");
  const date = searchParams.get("date");

  const admin = createAdminClient();
  let attQuery = admin
    .from("attendance")
    .select("id, student_id, group_id, date, status")
    .order("date", { ascending: false })
    .limit(500);

  if (groupId && groupId !== "all") attQuery = attQuery.eq("group_id", groupId);
  if (date) attQuery = attQuery.eq("date", date);

  const [attRes, groupsRes, studentsRes, ranks] = await Promise.all([
    attQuery,
    admin.from("learning_groups").select("id, name").order("name"),
    admin.from("students").select("id, full_name, admission_no, phone, guardian_name, guardian_phone"),
    computeFinalExamRanks(admin, groupId && groupId !== "all" ? [groupId] : undefined),
  ]);

  if (attRes.error) {
    return NextResponse.json({ error: attRes.error.message }, { status: 400 });
  }

  return NextResponse.json({
    records: attRes.data ?? [],
    groups: groupsRes.data ?? [],
    students: studentsRes.data ?? [],
    ranks,
  });
}
