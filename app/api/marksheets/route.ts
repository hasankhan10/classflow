import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET() {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({
      students: [],
      groups: [],
      enrollments: [],
      subjects: [],
      tests: [],
    });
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

  const admin = createAdminClient();
  const [studentsRes, groupsRes, enrollmentsRes, subjectsRes, testsRes] =
    await Promise.all([
      admin
        .from("students")
        .select("id, admission_no, full_name, guardian_name, phone, guardian_phone")
        .eq("status", "active")
        .order("full_name"),
      admin.from("learning_groups").select("id, name").order("name"),
      admin.from("enrollments").select("student_id, group_id").eq("status", "active"),
      admin.from("subjects").select("id, name, code").order("name"),
      admin
        .from("homework_and_marks")
        .select("id, group_id, title, max_marks, scores, due_date")
        .eq("type", "test_mark")
        .order("due_date", { ascending: true }),
    ]);

  return NextResponse.json({
    students: studentsRes.data ?? [],
    groups: groupsRes.data ?? [],
    enrollments: enrollmentsRes.data ?? [],
    subjects: subjectsRes.data ?? [],
    tests: testsRes.data ?? [],
  });
}
