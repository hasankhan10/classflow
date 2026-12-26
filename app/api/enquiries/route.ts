import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/env";

const publicEnquirySchema = z.object({
  studentName: z.string().trim().min(2, "Enter the student's full name").max(120),
  phone: z
    .string()
    .trim()
    .min(10, "Enter a valid 10-digit phone or WhatsApp number")
    .max(24),
  interestedGroup: z.string().trim().max(120).optional(),
  demoDate: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(500).optional(),
});

/**
 * Public website Admissions & Demo Enquiry submission endpoint.
 * Validates input strictly with Zod and writes into `public.enquiries`
 * so submissions appear live inside the Clerk's /clerk/enquiries Kanban board.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = publicEnquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid enquiry details." },
        { status: 400 }
      );
    }

    const { studentName, phone, interestedGroup, demoDate, notes } = parsed.data;
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit phone number." },
        { status: 400 }
      );
    }

    const validDemoDate =
      demoDate && /^\d{4}-\d{2}-\d{2}$/.test(demoDate) ? demoDate : null;

    if (!isServiceRoleConfigured()) {
      return NextResponse.json({
        ok: true,
        demo: true,
        message: "Enquiry received in demo preview mode.",
      });
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("enquiries")
      .insert({
        student_name: studentName,
        phone,
        interested_group: interestedGroup || null,
        source: "Website",
        demo_date: validDemoDate,
        status: validDemoDate ? "demo_scheduled" : "new",
        notes: notes || null,
      })
      .select("id, status")
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Could not submit your enquiry right now. Please call us directly." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      id: data.id,
      status: data.status,
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
