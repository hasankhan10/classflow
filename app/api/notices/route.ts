import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const createNoticeSchema = z.object({
  title: z.string().min(2),
  body: z.string().min(2),
  category: z.enum(["general", "holiday", "exam", "ptm"]).default("general"),
});

const deleteSchema = z.object({ id: z.string().uuid() });

async function requireUser(allowTeacher = false) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  const ok =
    profile &&
    profile.is_active &&
    (profile.role === "admin" || profile.role === "clerk" || (allowTeacher && profile.role === "teacher"));
  if (!ok) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: user.id };
}

export async function GET() {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ notices: [] });
  }
  const auth = await requireUser(true);
  if ("error" in auth) return auth.error;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("notices")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ notices: data ?? [] });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const auth = await requireUser(false);
  if ("error" in auth) return auth.error;
  const parsed = createNoticeSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid notice" }, { status: 400 });
  const admin = createAdminClient();
  const { error } = await admin.from("notices").insert({
    ...parsed.data,
    title: parsed.data.title.trim(),
    body: parsed.data.body.trim(),
    created_by: auth.userId,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const auth = await requireUser(false);
  if ("error" in auth) return auth.error;
  const parsed = deleteSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  const admin = createAdminClient();
  const { error } = await admin.from("notices").delete().eq("id", parsed.data.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
