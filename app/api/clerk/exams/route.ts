import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const createExamSchema = z.object({
  group_id: z.string().uuid(),
  title: z.string().min(2),
  max_marks: z.number().positive(),
  due_date: z.string().nullable().optional(),
});

const deleteExamSchema = z.object({
  id: z.string().uuid(),
});

async function requireStaffForExams() {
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
  return { userId: user.id };
}

export async function GET() {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ exams: [], groups: [] });
  }
  const auth = await requireStaffForExams();
  if ("error" in auth) return auth.error;

  const admin = createAdminClient();
  const [examsRes, groupsRes] = await Promise.all([
    admin
      .from("homework_and_marks")
      .select("id, group_id, title, max_marks, due_date, scores")
      .eq("type", "test_mark")
      .order("created_at", { ascending: false }),
    admin.from("learning_groups").select("id, name").order("name"),
  ]);

  if (examsRes.error) {
    return NextResponse.json({ error: examsRes.error.message }, { status: 400 });
  }
  return NextResponse.json({
    exams: examsRes.data ?? [],
    groups: groupsRes.data ?? [],
  });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase service role not configured yet." },
      { status: 503 }
    );
  }
  const auth = await requireStaffForExams();
  if ("error" in auth) return auth.error;

  const parsed = createExamSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid exam details" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin.from("homework_and_marks").insert({
    group_id: parsed.data.group_id,
    type: "test_mark",
    title: parsed.data.title.trim(),
    max_marks: parsed.data.max_marks,
    due_date: parsed.data.due_date || null,
    scores: {},
    created_by: auth.userId,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase service role not configured yet." },
      { status: 503 }
    );
  }
  const auth = await requireStaffForExams();
  if ("error" in auth) return auth.error;

  const parsed = deleteExamSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid exam ID" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("homework_and_marks")
    .delete()
    .eq("id", parsed.data.id)
    .eq("type", "test_mark");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
