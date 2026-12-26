import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const settingsSchema = z.object({
  institute_name: z.string().min(1),
  logo_url: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  upi_id: z.string().nullable().optional(),
  theme_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  mode: z.enum(["tuition", "coaching", "school"]),
  modules: z.record(z.string(), z.boolean()).optional(),
});

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase service role not configured yet." },
      { status: 503 }
    );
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

  if (!profile || !profile.is_active || profile.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const parsed = settingsSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("settings")
      .select("id")
      .limit(1)
      .maybeSingle();

    const payload = {
      ...parsed.data,
      updated_at: new Date().toISOString(),
    };

    const { error } = existing?.id
      ? await admin.from("settings").update(payload).eq("id", existing.id)
      : await admin.from("settings").insert(payload);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    revalidateTag("public-site", { expire: 0 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to save institute settings." },
      { status: 500 }
    );
  }
}
