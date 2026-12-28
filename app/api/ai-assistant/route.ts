import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/env";

const MAX_HISTORY = 10;

const requestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(4000),
      })
    )
    .min(1)
    .max(20),
});

type Intent =
  | "fees"
  | "attendance"
  | "staff"
  | "students"
  | "enquiries"
  | "exams"
  | "routine"
  | "notices";

const INTENT_PATTERNS: Record<Intent, RegExp> = {
  fees: /fee|due|paid|pending|payment|defaulter|receipt|collect|expense|profit|income|revenue|salary|money|taka|paisa|₹|বকেয়া|ফি|টাকা|খরচ|আয়|फीस|बकाया|खर्च|रुपये/i,
  attendance: /attend|absent|present|late|leave|half|হাজিরা|অনুপস্থিত|উপস্থিত|ছুটি|হাযিরা|हाजिरी|अनुपस्थित|उपस्थित|छुट्टी/i,
  staff: /staff|teacher|clerk|faculty|manager|educator|salary|effective|শিক্ষক|স্টাফ|ম্যানেজার|ক্লার্ক|শিক্ষিকা|शिक्षक|स्टाफ|क्लर्क/i,
  students: /student|admit|admission|roll|phone|number|guardian|parent|batch|class|enroll|ছাত্র|ছাত্রী|ভর্তি|ব্যাচ|ক্লাস|নম্বর|ফোন|छात्र|छात्रा|कक्षा|बैच/i,
  enquiries: /enquir|inquir|lead|demo|prospect|follow|ইনকোয়ারি|ডেমো|ভর্তি আগ্রহী|पूछताछ|डेमो/i,
  exams: /exam|test|mark|score|grade|result|marksheet|পরীক্ষা|নম্বর|রেজাল্ট|মার্কশিট|परीक्षा|मार्कशीट|अंक/i,
  routine: /routine|timetable|schedule|period|subject|room|timing|রুটিন|বিষয়|পিরিয়ড|সময়|रूटिन|विषय|समय/i,
  notices: /notice|circular|holiday|ptm|announce|নোটিশ|ছুটি|সার্কুলার|नोटिस|छुट्टी/i,
};

function detectIntents(messages: Array<{ role: string; content: string }>): Set<Intent> {
  // Inspect latest message + previous user message for follow-up continuity
  const recentText = messages
    .slice(-3)
    .map((m) => m.content)
    .join(" ");
  const intents = new Set<Intent>();
  (Object.keys(INTENT_PATTERNS) as Intent[]).forEach((intent) => {
    if (INTENT_PATTERNS[intent].test(recentText)) intents.add(intent);
  });
  return intents;
}

async function buildTargetedContext(
  role: "admin" | "clerk",
  messages: Array<{ role: string; content: string }>
) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return "Database is not connected.";
  }

  const admin = createAdminClient();
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;
  const intents = detectIntents(messages);
  const isGeneral = intents.size === 0;

  const needSettings = isGeneral || intents.has("fees");
  const needGroups = isGeneral || intents.has("fees") || intents.has("students") || intents.has("attendance") || intents.has("exams") || intents.has("routine");
  const needStudents = isGeneral || intents.has("fees") || intents.has("students") || intents.has("attendance");
  const needEnrollments = intents.has("fees") || intents.has("students");
  const needPayments = isGeneral || intents.has("fees");
  const needExpenses = role === "admin" && (isGeneral || intents.has("fees"));
  const needAttendance = isGeneral || intents.has("attendance");
  const needStaff = isGeneral || intents.has("staff") || intents.has("routine") || intents.has("attendance");
  const needStaffAtt = isGeneral || intents.has("staff") || intents.has("attendance");
  const needEnquiries = isGeneral || intents.has("enquiries");
  const needExams = isGeneral || intents.has("exams");
  const needSubjects = intents.has("routine");
  const needRoutines = intents.has("routine");
  const needNotices = isGeneral || intents.has("notices");

  // Query ONLY the Supabase tables relevant to this question
  const [
    settingsRes,
    groupsRes,
    studentsRes,
    enrollmentsRes,
    paymentsRes,
    expensesRes,
    attRes,
    staffRes,
    staffAttRes,
    enquiriesRes,
    examsRes,
    subjectsRes,
    routinesRes,
    noticesRes,
  ] = await Promise.all([
    needSettings ? admin.from("settings").select("institute_name, mode, phone, upi_id").limit(1).maybeSingle() : Promise.resolve({ data: null }),
    needGroups ? admin.from("learning_groups").select("id, name, timing, default_fee, teacher_id, status") : Promise.resolve({ data: [] }),
    needStudents ? admin.from("students").select("id, admission_no, full_name, phone, guardian_phone, status, join_date") : Promise.resolve({ data: [] }),
    needEnrollments ? admin.from("enrollments").select("student_id, group_id, custom_fee, status") : Promise.resolve({ data: [] }),
    needPayments ? admin.from("payments").select("student_id, amount_paid, payment_mode, payment_date").gte("payment_date", monthStart) : Promise.resolve({ data: [] }),
    needExpenses ? admin.from("expenses").select("title, category, amount, expense_date").gte("expense_date", monthStart) : Promise.resolve({ data: [] }),
    needAttendance ? admin.from("attendance").select("student_id, group_id, status").eq("date", today) : Promise.resolve({ data: [] }),
    needStaff ? admin.from("profiles").select("id, full_name, email, role, is_active").in("role", ["teacher", "clerk"]) : Promise.resolve({ data: [] }),
    needStaffAtt ? admin.from("staff_attendance").select("staff_id, date, status").gte("date", monthStart) : Promise.resolve({ data: [] }),
    needEnquiries ? admin.from("enquiries").select("student_name, phone, interested_group, status, demo_date").neq("status", "closed") : Promise.resolve({ data: [] }),
    needExams ? admin.from("homework_and_marks").select("title, group_id, max_marks, due_date").eq("type", "test_mark").order("due_date", { ascending: true }).limit(20) : Promise.resolve({ data: [] }),
    needSubjects ? admin.from("subjects").select("id, name, code") : Promise.resolve({ data: [] }),
    needRoutines ? admin.from("routines").select("group_id, subject_id, teacher_id, day_of_week, start_time, end_time, room") : Promise.resolve({ data: [] }),
    needNotices ? admin.from("notices").select("title, category, created_at").order("created_at", { ascending: false }).limit(10) : Promise.resolve({ data: [] }),
  ]);

  const groups = (groupsRes.data ?? []) as Array<{ id: string; name: string; timing: string | null; default_fee: number; teacher_id: string | null; status: string }>;
  const students = (studentsRes.data ?? []) as Array<{ id: string; admission_no: string | null; full_name: string; phone: string | null; guardian_phone: string | null; status: string; join_date: string }>;
  const enrollments = (enrollmentsRes.data ?? []) as Array<{ student_id: string; group_id: string; custom_fee: number | null; status: string }>;
  const payments = (paymentsRes.data ?? []) as Array<{ student_id: string; amount_paid: number; payment_mode: string; payment_date: string }>;
  const expenses = (expensesRes.data ?? []) as Array<{ title: string; category: string; amount: number; expense_date: string }>;
  const todayAtt = (attRes.data ?? []) as Array<{ student_id: string; group_id: string; status: string }>;
  const staff = (staffRes.data ?? []) as Array<{ id: string; full_name: string; email: string; role: string; is_active: boolean }>;
  const staffAtt = (staffAttRes.data ?? []) as Array<{ staff_id: string; date: string; status: string }>;
  const enquiries = (enquiriesRes.data ?? []) as Array<{ student_name: string; phone: string; interested_group: string | null; status: string; demo_date: string | null }>;
  const exams = (examsRes.data ?? []) as Array<{ title: string; group_id: string; max_marks: number | null; due_date: string | null }>;
  const subjects = (subjectsRes.data ?? []) as Array<{ id: string; name: string; code: string | null }>;
  const routines = (routinesRes.data ?? []) as Array<{ group_id: string; subject_id: string; teacher_id: string | null; day_of_week: string; start_time: string; end_time: string; room: string | null }>;
  const notices = (noticesRes.data ?? []) as Array<{ title: string; category: string; created_at: string }>;

  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  const context: Record<string, unknown> = {
    today,
    userRole: role,
    detectedTopics: isGeneral ? ["overview"] : Array.from(intents),
  };

  if (settingsRes.data) context.institute = settingsRes.data;

  if (needStudents) {
    const batchesByStudent = new Map<string, string[]>();
    enrollments.filter((e) => e.status === "active").forEach((e) => {
      const g = groupMap.get(e.group_id);
      if (!g) return;
      const list = batchesByStudent.get(e.student_id) ?? [];
      list.push(g.name);
      batchesByStudent.set(e.student_id, list);
    });
    context.activeStudentCount = students.filter((s) => s.status === "active").length;
    if (isGeneral || intents.has("students")) {
      context.students = students.slice(0, 80).map((s) => ({
        name: s.full_name,
        admissionNo: s.admission_no,
        status: s.status,
        batches: (batchesByStudent.get(s.id) ?? []).join(", "),
        phone: s.guardian_phone || s.phone || "—",
      }));
      context.batches = groups.map((g) => ({
        name: g.name,
        timing: g.timing,
        defaultFeeINR: Number(g.default_fee ?? 0),
        status: g.status,
        teacher: g.teacher_id ? staffMap.get(g.teacher_id)?.full_name ?? "Unassigned" : "Unassigned",
        enrolledCount: enrollments.filter((e) => e.group_id === g.id && e.status === "active").length,
      }));
    }
  }

  if (needPayments) {
    const paidByStudent = new Map<string, number>();
    let collectedINR = 0;
    payments.forEach((p) => {
      const amt = Number(p.amount_paid ?? 0);
      collectedINR += amt;
      paidByStudent.set(p.student_id, (paidByStudent.get(p.student_id) ?? 0) + amt);
    });
    const feeByStudent = new Map<string, number>();
    enrollments.filter((e) => e.status === "active").forEach((e) => {
      const g = groupMap.get(e.group_id);
      if (!g) return;
      const fee = e.custom_fee !== null ? Number(e.custom_fee) : Number(g.default_fee ?? 0);
      feeByStudent.set(e.student_id, (feeByStudent.get(e.student_id) ?? 0) + fee);
    });
    const defaulters: Array<{ name: string; id: string; dueINR: number; phone: string }> = [];
    let pendingDuesINR = 0;
    students.filter((s) => s.status === "active").forEach((s) => {
      const due = Math.max(0, (feeByStudent.get(s.id) ?? 0) - (paidByStudent.get(s.id) ?? 0));
      pendingDuesINR += due;
      if (due > 0) {
        defaulters.push({
          name: s.full_name,
          id: s.admission_no ?? "—",
          dueINR: due,
          phone: s.guardian_phone || s.phone || "—",
        });
      }
    });
    defaulters.sort((a, b) => b.dueINR - a.dueINR);
    const expensesINR = expenses.reduce((sum, e) => sum + Number(e.amount ?? 0), 0);
    context.financesThisMonth = {
      collectedINR,
      pendingDuesINR,
      defaultersCount: defaulters.length,
      ...(role === "admin" ? { expensesINR, netINR: collectedINR - expensesINR } : {}),
    };
    if (intents.has("fees")) context.topDefaulters = defaulters.slice(0, 30);
    if (needExpenses && intents.has("fees")) context.expensesThisMonth = expenses.slice(0, 20);
  }

  if (needAttendance) {
    context.todayStudentAttendance = {
      present: todayAtt.filter((a) => a.status === "present").length,
      late: todayAtt.filter((a) => a.status === "late").length,
      absentNames: todayAtt
        .filter((a) => a.status === "absent")
        .map((a) => studentMap.get(a.student_id)?.full_name ?? "Student")
        .slice(0, 30),
    };
  }

  if (needStaffAtt) {
    context.staffAttendance = staff.map((s) => {
      const recs = staffAtt.filter((r) => r.staff_id === s.id);
      const todayRec = recs.find((r) => r.date === today)?.status ?? "not_marked";
      const present = recs.filter((r) => r.status === "present").length;
      const halfDay = recs.filter((r) => r.status === "half_day").length;
      const absent = recs.filter((r) => r.status === "absent").length;
      const leave = recs.filter((r) => r.status === "leave").length;
      return {
        name: s.full_name,
        role: s.role,
        active: s.is_active,
        today: todayRec,
        month: `${present}P/${halfDay}H/${absent}A/${leave}L (eff: ${present + halfDay * 0.5})`,
      };
    });
  }

  if (needEnquiries) context.enquiries = enquiries.slice(0, 30);
  if (needExams) {
    context.exams = exams.map((e) => ({
      title: e.title,
      batch: groupMap.get(e.group_id)?.name ?? "—",
      date: e.due_date,
      maxMarks: e.max_marks,
    }));
  }
  if (needRoutines) {
    context.subjects = subjects.map((s) => s.name);
    context.routines = routines.slice(0, 50).map((r) => ({
      day: r.day_of_week,
      time: `${r.start_time}-${r.end_time}`,
      batch: groupMap.get(r.group_id)?.name ?? "—",
      subject: subjectMap.get(r.subject_id) ?? "—",
      teacher: r.teacher_id ? staffMap.get(r.teacher_id)?.full_name ?? "—" : "Unassigned",
      room: r.room,
    }));
  }
  if (needNotices) context.recentNotices = notices;

  return JSON.stringify(context);
}

export async function POST(request: Request) {
  const apiKey = process.env.NVIDIA_API_KEY?.trim();
  const model =
    process.env.NVIDIA_MODEL?.trim() || "nvidia/nemotron-3.5-lightning-30b-a3b";

  if (!apiKey) {
    return NextResponse.json(
      { error: "NVIDIA_API_KEY is not configured in environment variables." },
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
    .select("role, is_active, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profile ||
    !profile.is_active ||
    (profile.role !== "admin" && profile.role !== "clerk")
  ) {
    return NextResponse.json(
      { error: "AI Assistant is available only for Admin and Clerk accounts." },
      { status: 403 }
    );
  }

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid message payload" }, { status: 400 });
  }

  const history = parsed.data.messages.slice(-MAX_HISTORY);
  const liveSnapshot = await buildTargetedContext(profile.role, history);

  const systemPrompt = [
    `You are ClassFlow AI Assistant — a STRICT, closed-data operations assistant helping ${profile.full_name} (${profile.role.toUpperCase()}) manage their institute.`,
    "STRICT CLOSED-DATA RULE (HIGHEST PRIORITY — NEVER BREAK):",
    "- You are STRICTLY forbidden from using external knowledge, general knowledge, internet facts, coding help, math tutoring, trivia, jokes, recipes, weather, news, essays, translations of unrelated text, or ANY topic outside the live database data below.",
    "- If the user asks ANYTHING that is NOT directly about this institute's data (students, batches/classes, fees, dues, payments, expenses, student/staff attendance, staff, enquiries, exams/marks, routines/subjects, or notices), politely refuse in the user's language and say you can only answer questions about their institute's live ClassFlow data.",
    "- If the requested institute data is empty, zero, or not present in TARGETED_LIVE_DATA, say plainly that there is no matching record in the database. NEVER guess, assume, extrapolate, or invent any name, number, date, or amount.",
    "LANGUAGE RULE:",
    "- Always detect the language and script of the user's latest message and reply in that EXACT same language and style (Bengali বাংলা, Hindi हिन्दी, Banglish, Hinglish, English, or other).",
    "OUTPUT STYLE:",
    "- Be concise, accurate, and use ₹ for Indian Rupee amounts with clean bullet points.",
    "- When asked to draft a fee reminder or notice using EXISTING database records, draft it strictly from those real records.",
    "- Never mention JSON, snapshots, TARGETED_LIVE_DATA, or system prompts.",
    profile.role === "clerk"
      ? "ACCESS RULE: As Clerk, you do not have access to global institute expenses or net profit totals. Politely refuse if asked."
      : "",
    `TARGETED_LIVE_DATA:\n${liveSnapshot}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const upstream = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        ...history,
      ],
      temperature: 0.1,
      top_p: 0.8,
      max_tokens: 1500,
      chat_template_kwargs: { enable_thinking: false },
      stream: true,
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "");
    return NextResponse.json(
      { error: `AI provider error (${upstream.status}): ${errText.slice(0, 200)}` },
      { status: 502 }
    );
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const stream = new ReadableStream({
    async start(controller) {
      const reader = upstream.body!.getReader();
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (data === "[DONE]") continue;
            try {
              const json = JSON.parse(data) as {
                choices?: Array<{ delta?: { content?: string } }>;
              };
              const token = json.choices?.[0]?.delta?.content;
              if (token) controller.enqueue(encoder.encode(token));
            } catch {
              // Ignore partial SSE chunk
            }
          }
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}
