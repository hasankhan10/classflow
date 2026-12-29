import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const salarySchema = z.object({
  staff_id: z.string().uuid(),
  monthly_salary: z.number().min(0).max(10_000_000),
});

const paySchema = z.object({
  staff_id: z.string().uuid(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  base_salary: z.number().min(0),
  present_days: z.number().int().min(0),
  late_days: z.number().int().min(0),
  half_days: z.number().int().min(0),
  absent_days: z.number().int().min(0),
  leave_days: z.number().int().min(0),
  bonus: z.number().min(0).default(0),
  deduction: z.number().min(0).default(0),
  payment_mode: z.enum(["cash", "upi", "bank"]).default("bank"),
  notes: z.string().max(300).optional(),
});

async function requireAdmin() {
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

  if (!profile || !profile.is_active || profile.role !== "admin") {
    return { error: NextResponse.json({ error: "Admin access required" }, { status: 403 }) };
  }
  return { userId: user.id };
}

export async function GET(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({
      staff: [],
      attendance: [],
      payroll: [],
      institute: { name: "ClassFlow Academy", address: "", phone: "" },
    });
  }

  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month") || new Date().toISOString().slice(0, 7);
  const monthStart = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);

  const admin = createAdminClient();
  const [staffRes, attRes, payrollRes, settingsRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, email, phone, role, monthly_salary")
      .in("role", ["teacher", "clerk"])
      .eq("is_active", true)
      .order("full_name"),
    admin
      .from("staff_attendance")
      .select("staff_id, status")
      .gte("date", monthStart)
      .lt("date", nextMonth),
    admin.from("staff_payroll").select("*").eq("month", month),
    admin
      .from("settings")
      .select("institute_name, address, phone")
      .limit(1)
      .maybeSingle(),
  ]);

  if (staffRes.error) {
    return NextResponse.json({ error: staffRes.error.message }, { status: 400 });
  }
  if (payrollRes.error) {
    return NextResponse.json({ error: payrollRes.error.message }, { status: 400 });
  }

  return NextResponse.json({
    staff: staffRes.data ?? [],
    attendance: attRes.data ?? [],
    payroll: payrollRes.data ?? [],
    institute: {
      name: settingsRes.data?.institute_name ?? "ClassFlow Academy",
      address: settingsRes.data?.address ?? "",
      phone: settingsRes.data?.phone ?? "",
    },
  });
}

// Update base monthly salary for a staff member
export async function PATCH(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const parsed = salarySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid salary value" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ monthly_salary: parsed.data.monthly_salary })
    .eq("id", parsed.data.staff_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

// Mark salary Paid and auto-log an entry in public.expenses
export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const parsed = paySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payroll payload" }, { status: 400 });
  }

  const d = parsed.data;
  const netPay = Math.max(0, Math.round((d.base_salary + d.bonus - d.deduction) * 100) / 100);
  const admin = createAdminClient();

  const [{ data: staffRow }, { data: existing }] = await Promise.all([
    admin.from("profiles").select("full_name").eq("id", d.staff_id).maybeSingle(),
    admin
      .from("staff_payroll")
      .select("id, expense_id")
      .eq("staff_id", d.staff_id)
      .eq("month", d.month)
      .maybeSingle(),
  ]);

  const expenseTitle = `Salary: ${staffRow?.full_name ?? "Staff"} (${d.month})`;
  let expenseId = existing?.expense_id ?? null;

  if (expenseId) {
    await admin
      .from("expenses")
      .update({
        title: expenseTitle,
        amount: netPay,
        notes: d.notes || `Paid via ${d.payment_mode.toUpperCase()}`,
      })
      .eq("id", expenseId);
  } else {
    const { data: exp, error: expErr } = await admin
      .from("expenses")
      .insert({
        title: expenseTitle,
        category: "Salary",
        amount: netPay,
        expense_date: new Date().toISOString().slice(0, 10),
        notes: d.notes || `Paid via ${d.payment_mode.toUpperCase()}`,
        logged_by: auth.userId,
      })
      .select("id")
      .single();
    if (expErr) {
      return NextResponse.json({ error: expErr.message }, { status: 400 });
    }
    expenseId = exp.id;
  }

  const { data: saved, error } = await admin
    .from("staff_payroll")
    .upsert(
      {
        staff_id: d.staff_id,
        month: d.month,
        base_salary: d.base_salary,
        present_days: d.present_days,
        late_days: d.late_days,
        half_days: d.half_days,
        absent_days: d.absent_days,
        leave_days: d.leave_days,
        bonus: d.bonus,
        deduction: d.deduction,
        net_pay: netPay,
        status: "paid",
        payment_mode: d.payment_mode,
        paid_at: new Date().toISOString(),
        paid_by: auth.userId,
        expense_id: expenseId,
        notes: d.notes?.trim() || null,
      },
      { onConflict: "staff_id,month" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ payroll: saved });
}

// Undo a payroll payout and remove its linked expense
export async function DELETE(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing payroll id" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("staff_payroll")
    .select("expense_id")
    .eq("id", id)
    .maybeSingle();

  const { error } = await admin.from("staff_payroll").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (existing?.expense_id) {
    await admin.from("expenses").delete().eq("id", existing.expense_id);
  }

  return NextResponse.json({ ok: true });
}
