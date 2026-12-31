import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

type TermValue = "term1" | "term2" | "term3";

interface EntryInput {
  subject: string;
  maxMarks: number;
  obtained: number;
}

function getGrade(pct: number): string {
  if (pct >= 91) return "A1";
  if (pct >= 81) return "A2";
  if (pct >= 71) return "B1";
  if (pct >= 61) return "B2";
  if (pct >= 51) return "C1";
  if (pct >= 41) return "C2";
  if (pct >= 33) return "D";
  return "E";
}

async function requireAdminOrClerk() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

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

  return { user };
}

export async function GET() {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({
      students: [],
      groups: [],
      enrollments: [],
      subjects: [],
      tests: [],
      marksheets: [],
      storageReady: false,
    });
  }

  const auth = await requireAdminOrClerk();
  if (auth.error) return auth.error;

  const admin = createAdminClient();
  const [studentsRes, groupsRes, enrollmentsRes, subjectsRes, testsRes, marksheetsRes] =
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
      admin
        .from("marksheets")
        .select("id, student_id, group_id, session, term, entries, total_obtained, total_max, percentage, grade, remarks, updated_at"),
    ]);

  const storageReady = !marksheetsRes.error;

  return NextResponse.json({
    students: studentsRes.data ?? [],
    groups: groupsRes.data ?? [],
    enrollments: enrollmentsRes.data ?? [],
    subjects: subjectsRes.data ?? [],
    tests: testsRes.data ?? [],
    marksheets: storageReady ? (marksheetsRes.data ?? []) : [],
    storageReady,
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const auth = await requireAdminOrClerk();
  if (auth.error) return auth.error;

  const body = (await request.json().catch(() => null)) as {
    studentId?: string;
    groupId?: string;
    session?: string;
    term?: string;
    entries?: EntryInput[];
    remarks?: string;
  } | null;

  const studentId = body?.studentId?.trim();
  const groupId = body?.groupId?.trim();
  const session = body?.session?.trim();
  const term = body?.term as TermValue;
  const rawEntries = Array.isArray(body?.entries) ? body.entries : [];

  if (
    !studentId ||
    !groupId ||
    !session ||
    (term !== "term1" && term !== "term2" && term !== "term3")
  ) {
    return NextResponse.json({ error: "Invalid marksheet payload" }, { status: 400 });
  }

  const entries = rawEntries
    .map((e) => ({
      subject: String(e.subject ?? "").trim(),
      maxMarks: Math.max(1, Number(e.maxMarks) || 100),
      obtained: Math.max(0, Number(e.obtained) || 0),
    }))
    .filter((e) => e.subject.length > 0);

  if (entries.length === 0) {
    return NextResponse.json(
      { error: "Add at least one subject with marks" },
      { status: 400 }
    );
  }

  const totalObtained = entries.reduce((sum, e) => sum + e.obtained, 0);
  const totalMax = entries.reduce((sum, e) => sum + e.maxMarks, 0);
  const percentage =
    totalMax > 0 ? Math.round((totalObtained / totalMax) * 10000) / 100 : 0;
  const grade = getGrade(percentage);

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("marksheets")
    .upsert(
      {
        student_id: studentId,
        group_id: groupId,
        session,
        term,
        entries,
        total_obtained: totalObtained,
        total_max: totalMax,
        percentage,
        grade,
        remarks: body?.remarks?.trim() || null,
        created_by: auth.user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "student_id,group_id,session,term" }
    )
    .select("id, student_id, group_id, session, term, entries, total_obtained, total_max, percentage, grade, remarks, updated_at")
    .single();

  if (error) {
    const missingTable =
      error.code === "42P01" || error.message.toLowerCase().includes("marksheets");
    return NextResponse.json(
      {
        error: missingTable
          ? "Marksheets table not found. Please run migration 010_marksheets.sql in Supabase."
          : error.message,
      },
      { status: missingTable ? 503 : 500 }
    );
  }

  return NextResponse.json({ marksheet: data });
}
