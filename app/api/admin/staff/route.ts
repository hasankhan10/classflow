import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const createStaffSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  role: z.enum(["teacher", "clerk"]),
  password: z.string().min(6),
});

const patchStaffSchema = z.object({
  id: z.string().uuid(),
  isActive: z.boolean().optional(),
  role: z.enum(["admin", "teacher", "clerk"]).optional(),
});

const deleteStaffSchema = z.object({
  id: z.string().uuid(),
});

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile || !profile.is_active || profile.role !== "admin") {
    return { error: NextResponse.json({ error: "Admin access required" }, { status: 403 }) };
  }

  return { userId: user.id };
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase service role not configured yet." },
      { status: 503 }
    );
  }

  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  try {
    const body = await request.json();
    const parsed = createStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid staff details", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email: parsed.data.email.trim(),
        password: parsed.data.password,
        email_confirm: true,
        app_metadata: { role: parsed.data.role },
        user_metadata: {
          full_name: parsed.data.fullName.trim(),
          phone: parsed.data.phone?.trim() ?? null,
        },
      });

    if (createError || !created.user) {
      return NextResponse.json(
        { error: createError?.message ?? "Failed to create staff account." },
        { status: 400 }
      );
    }

    const { error: upsertError } = await admin.from("profiles").upsert({
      id: created.user.id,
      full_name: parsed.data.fullName.trim(),
      email: parsed.data.email.trim(),
      phone: parsed.data.phone?.trim() ?? null,
      role: parsed.data.role,
      is_active: true,
    });

    if (upsertError) {
      return NextResponse.json(
        { error: upsertError.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      member: {
        id: created.user.id,
        fullName: parsed.data.fullName.trim(),
        email: parsed.data.email.trim(),
        phone: parsed.data.phone?.trim() ?? "",
        role: parsed.data.role,
        isActive: true,
        createdAt: new Date().toISOString(),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to create staff account." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase service role not configured yet." },
      { status: 503 }
    );
  }

  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  try {
    const body = await request.json();
    const parsed = patchStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload" },
        { status: 400 }
      );
    }

    if (parsed.data.id === auth.userId && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own admin account." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const patch: { is_active?: boolean; role?: "admin" | "teacher" | "clerk" } = {};
    if (typeof parsed.data.isActive === "boolean") {
      patch.is_active = parsed.data.isActive;
    }
    if (parsed.data.role) {
      patch.role = parsed.data.role;
      const { error: metaError } = await admin.auth.admin.updateUserById(
        parsed.data.id,
        { app_metadata: { role: parsed.data.role } }
      );
      if (metaError) {
        return NextResponse.json({ error: metaError.message }, { status: 400 });
      }
    }

    const { error } = await admin
      .from("profiles")
      .update(patch)
      .eq("id", parsed.data.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to update staff account." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase service role not configured yet." },
      { status: 503 }
    );
  }

  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  try {
    const body = await request.json();
    const parsed = deleteStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid staff ID" },
        { status: 400 }
      );
    }

    if (parsed.data.id === auth.userId) {
      return NextResponse.json(
        { error: "You cannot delete your own admin account." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(parsed.data.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to delete staff account." },
      { status: 500 }
    );
  }
}
