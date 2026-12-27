import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) {
    return NextResponse.json(
      {
        error:
          "GROQ_API_KEY is not set. Add a free key from console.groq.com to .env.local to enable voice transcription.",
      },
      { status: 503 }
    );
  }

  // Strictly Admin & Clerk only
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

  if (
    !profile ||
    !profile.is_active ||
    (profile.role !== "admin" && profile.role !== "clerk")
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const isLivePreview = searchParams.get("mode") === "live";

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json({ error: "No audio recorded" }, { status: 400 });
  }

  const upstreamForm = new FormData();
  upstreamForm.append("file", file, "recording.webm");
  upstreamForm.append(
    "model",
    isLivePreview ? "whisper-large-v3-turbo" : "whisper-large-v3"
  );
  upstreamForm.append("response_format", "json");
  upstreamForm.append("temperature", "0");
  upstreamForm.append(
    "prompt",
    "ClassFlow school coaching institute assistant. Terms: student, teacher, clerk, admin, batch, class, fees, pending dues, attendance, staff attendance, exam, marksheet, routine, subject, notice, enquiry, admission, ID card, certificate, WhatsApp, ₹. Languages: English, বাংলা (Bengali), हिन्दी (Hindi), Banglish, Hinglish."
  );

  const upstream = await fetch(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${groqKey}` },
      body: upstreamForm,
    }
  );

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => "");
    return NextResponse.json(
      { error: `Transcription failed (${upstream.status}): ${errText.slice(0, 150)}` },
      { status: 502 }
    );
  }

  const data = (await upstream.json()) as { text?: string };
  const rawText = (data.text ?? "").trim();
  if (!rawText || isLivePreview) return NextResponse.json({ text: rawText });

  // Fast smart cleanup pass: fix jargon, spelling, fillers, and preserve spoken language
  const nvidiaKey = process.env.NVIDIA_API_KEY?.trim();
  const nvidiaModel =
    process.env.NVIDIA_MODEL?.trim() || "nvidia/nemotron-3.5-lightning-30b-a3b";

  if (!nvidiaKey) return NextResponse.json({ text: rawText });

  try {
    const cleanupRes = await fetch(
      "https://integrate.api.nvidia.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${nvidiaKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: nvidiaModel,
          messages: [
            {
              role: "system",
              content:
                "You clean up raw speech-to-text transcripts for a school/coaching management app (ClassFlow). Fix phonetic errors, jargon, spelling, punctuation, and remove filler words (um, uh, ah, repetitions). Keep the EXACT language spoken: Bengali stays natural Bengali (বাংলা), Hindi stays natural Hindi (हिन्दी), Banglish/Hinglish stays natural mixed style, English stays clean English. Do NOT translate and do NOT answer the question. Output ONLY the cleaned transcript sentence with zero extra words or quotes.",
            },
            { role: "user", content: rawText },
          ],
          temperature: 0.1,
          max_tokens: 300,
          chat_template_kwargs: { enable_thinking: false },
          stream: false,
        }),
      }
    );
    if (!cleanupRes.ok) return NextResponse.json({ text: rawText });
    const cleaned = (await cleanupRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = cleaned.choices?.[0]?.message?.content?.trim() || rawText;
    return NextResponse.json({ text });
  } catch {
    return NextResponse.json({ text: rawText });
  }
}
