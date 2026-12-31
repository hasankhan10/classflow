import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeFinalExamRanks } from "@/lib/admin/exam-ranks";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ ranks: {} });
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

  if (!profile || !profile.is_active) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const groupId = searchParams.get("groupId")?.trim();
  if (!groupId) return NextResponse.json({ ranks: {} });

  const admin = createAdminClient();
  if (profile.role === "teacher") {
    const { data: group } = await admin
      .from("learning_groups")
      .select("id")
      .eq("id", groupId)
      .eq("teacher_id", user.id)
      .maybeSingle();
    if (!group) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const ranks = await computeFinalExamRanks(admin, [groupId]);
  return NextResponse.json({ ranks });
}
