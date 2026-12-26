import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const createSubjectSchema = z.object({
  kind: z.literal("subject"),
  name: z.string().min(1),
  code: z.string().nullable().optional(),
});

const createRoutineSchema = z.object({
  kind: z.literal("routine"),
  group_id: z.string().uuid(),
  subject_id: z.string().uuid(),
  teacher_id: z.string().uuid().nullable().optional(),
  day_of_week: z.enum(DAYS),
  start_time: z.string().min(1),
  end_time: z.string().min(1),
  room: z.string().nullable().optional(),
});

const patchRoutineSchema = z.object({
  id: z.string().uuid(),
  group_id: z.string().uuid(),
  subject_id: z.string().uuid(),
  teacher_id: z.string().uuid().nullable().optional(),
  day_of_week: z.enum(DAYS),
  start_time: z.string().min(1),
  end_time: z.string().min(1),
  room: z.string().nullable().optional(),
});

const deleteSchema = z.object({
  kind: z.enum(["subject", "routine"]),
  id: z.string().uuid(),
});

async function requireUser(allowTeacher = false) {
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

  const ok =
    profile &&
    profile.is_active &&
    (profile.role === "admin" ||
      profile.role === "clerk" ||
      (allowTeacher && profile.role === "teacher"));
  if (!ok) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { userId: user.id, role: profile.role };
}

export async function GET() {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({
      subjects: [],
      routines: [],
      groups: [],
      teachers: [],
    });
  }
  const auth = await requireUser(true);
  if ("error" in auth) return auth.error;

  const admin = createAdminClient();
  const routineQuery = admin
    .from("routines")
    .select("*")
    .order("start_time", { ascending: true });
  if (auth.role === "teacher") {
    routineQuery.eq("teacher_id", auth.userId);
  }

  const [subjectsRes, routinesRes, groupsRes, teachersRes] = await Promise.all([
    admin.from("subjects").select("*").order("name"),
    routineQuery,
    admin.from("learning_groups").select("id, name").order("name"),
    admin
      .from("profiles")
      .select("id, full_name")
      .in("role", ["teacher", "admin"])
      .order("full_name"),
  ]);

  if (subjectsRes.error || routinesRes.error) {
    return NextResponse.json(
      { error: subjectsRes.error?.message || routinesRes.error?.message },
      { status: 400 }
    );
  }

  return NextResponse.json({
    subjects: subjectsRes.data ?? [],
    routines: routinesRes.data ?? [],
    groups: groupsRes.data ?? [],
    teachers: teachersRes.data ?? [],
  });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase service role not configured yet." },
      { status: 503 }
    );
  }
  const auth = await requireUser(false);
  if ("error" in auth) return auth.error;

  const body = await request.json();
  const admin = createAdminClient();

  if (body?.kind === "subject") {
    const parsed = createSubjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subject name" }, { status: 400 });
    }
    const { error } = await admin.from("subjects").insert({
      name: parsed.data.name.trim(),
      code: parsed.data.code?.trim() || null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const parsed = createRoutineSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid routine slot details" }, { status: 400 });
  }
  const { error } = await admin.from("routines").insert({
    group_id: parsed.data.group_id,
    subject_id: parsed.data.subject_id,
    teacher_id: parsed.data.teacher_id || null,
    day_of_week: parsed.data.day_of_week,
    start_time: parsed.data.start_time,
    end_time: parsed.data.end_time,
    room: parsed.data.room?.trim() || null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase service role not configured yet." },
      { status: 503 }
    );
  }
  const auth = await requireUser(false);
  if ("error" in auth) return auth.error;

  const parsed = patchRoutineSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid routine slot update" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { id, ...fields } = parsed.data;
  const { error } = await admin
    .from("routines")
    .update({
      ...fields,
      teacher_id: fields.teacher_id || null,
      room: fields.room?.trim() || null,
    })
    .eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase service role not configured yet." },
      { status: 503 }
    );
  }
  const auth = await requireUser(false);
  if ("error" in auth) return auth.error;

  const parsed = deleteSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid delete payload" }, { status: 400 });
  }

  const admin = createAdminClient();
  const table = parsed.data.kind === "subject" ? "subjects" : "routines";
  const { error } = await admin.from(table).delete().eq("id", parsed.data.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
