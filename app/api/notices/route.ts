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
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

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

  const contentType = request.headers.get("content-type") ?? "";
  let raw: { title: unknown; body: unknown; category: unknown };
  let pdfFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    const fd = await request.formData();
    raw = {
      title: fd.get("title"),
      body: fd.get("body"),
      category: fd.get("category") ?? "general",
    };
    const maybeFile = fd.get("file");
    if (maybeFile instanceof File && maybeFile.size > 0) {
      if (maybeFile.type !== "application/pdf" && !maybeFile.name.toLowerCase().endsWith(".pdf")) {
        return NextResponse.json({ error: "Only PDF files are allowed." }, { status: 400 });
      }
      if (maybeFile.size > MAX_PDF_BYTES) {
        return NextResponse.json({ error: "PDF must be 10 MB or smaller." }, { status: 400 });
      }
      pdfFile = maybeFile;
    }
  } else {
    raw = await request.json();
  }

  const parsed = createNoticeSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid notice" }, { status: 400 });
  }

  const admin = createAdminClient();
  let attachmentUrl: string | null = null;
  let attachmentName: string | null = null;

  if (pdfFile) {
    const path = `notices/${crypto.randomUUID()}.pdf`;
    const buffer = Buffer.from(await pdfFile.arrayBuffer());
    const { error: uploadErr } = await admin.storage
      .from("classflow-assets")
      .upload(path, buffer, {
        contentType: "application/pdf",
        upsert: false,
      });
    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 400 });
    }
    const { data: pub } = admin.storage.from("classflow-assets").getPublicUrl(path);
    attachmentUrl = pub.publicUrl;
    attachmentName = pdfFile.name;
  }

  const { error } = await admin.from("notices").insert({
    title: parsed.data.title.trim(),
    body: parsed.data.body.trim(),
    category: parsed.data.category,
    attachment_url: attachmentUrl,
    attachment_name: attachmentName,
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
  const { data: existing } = await admin
    .from("notices")
    .select("attachment_url")
    .eq("id", parsed.data.id)
    .maybeSingle();

  const { error } = await admin.from("notices").delete().eq("id", parsed.data.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (existing?.attachment_url) {
    const marker = "/classflow-assets/";
    const idx = existing.attachment_url.indexOf(marker);
    if (idx !== -1) {
      const storagePath = decodeURIComponent(existing.attachment_url.slice(idx + marker.length));
      await admin.storage.from("classflow-assets").remove([storagePath]);
    }
  }

  return NextResponse.json({ ok: true });
}
