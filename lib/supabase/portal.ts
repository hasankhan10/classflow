import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/env";
import {
  SEED_ATTENDANCE,
  SEED_ENROLLMENTS,
  SEED_GROUPS,
  SEED_INSTITUTE_PROFILE,
  SEED_PAYMENTS,
  SEED_STUDENTS,
} from "@/lib/admin/seed-store";
import type {
  DbAttendanceStatus,
  DbInstituteMode,
  DbPaymentMode,
} from "@/lib/supabase/types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface PortalPayload {
  isDemoPreview: boolean;
  institute: {
    instituteName: string;
    logoUrl: string | null;
    address: string;
    phone: string;
    upiId: string;
    themeColor: string;
    mode: DbInstituteMode;
  };
  student: {
    id: string;
    admissionNo: string;
    fullName: string;
    photoUrl: string | null;
    guardianName: string;
    guardianPhone: string;
    joinDate: string;
    status: string;
  };
  groups: Array<{
    id: string;
    name: string;
    timing: string;
    feeDue: number;
  }>;
  fees: {
    totalCycleFee: number;
    totalPaidCycle: number;
    pendingDue: number;
  };
  attendance: {
    totalSessions: number;
    presentCount: number;
    lateCount: number;
    absentCount: number;
    attendancePct: number;
    records: Array<{
      id: string;
      date: string;
      status: DbAttendanceStatus;
      groupName: string;
    }>;
  };
  payments: Array<{
    id: string;
    receiptNo: string;
    groupId: string | null;
    groupName: string;
    amountPaid: number;
    paymentMode: DbPaymentMode;
    paymentDate: string;
    notes: string;
  }>;
  homework: Array<{
    id: string;
    groupName: string;
    title: string;
    content: string;
    dueDate: string | null;
    createdAt: string;
  }>;
  testMarks: Array<{
    id: string;
    groupName: string;
    title: string;
    maxMarks: number;
    studentScore: number | null;
    date: string | null;
  }>;
  routines: Array<{
    id: string;
    groupName: string;
    subjectName: string;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    room: string | null;
  }>;
  notices: Array<{
    id: string;
    title: string;
    body: string;
    category: "general" | "holiday" | "exam" | "ptm";
    attachmentUrl: string | null;
    attachmentName: string | null;
    createdAt: string;
  }>;
  marksheets: Array<{
    id: string;
    groupId: string;
    groupName: string;
    session: string;
    term: "term1" | "term2" | "term3" | "final";
    entries: Array<{
      subject: string;
      maxMarks: number;
      obtained: number;
      term1?: number;
      term2?: number;
      term3?: number;
    }>;
    totalObtained: number;
    totalMax: number;
    percentage: number;
    grade: string;
    rank: number | null;
    remarks: string | null;
    updatedAt: string;
  }>;
}

export async function loadPortalByToken(
  rawToken: string
): Promise<
  | { status: "ok"; data: PortalPayload }
  | { status: "invalid" }
  | { status: "not_found" }
> {
  const token = rawToken?.trim() ?? "";
  if (!UUID_REGEX.test(token)) {
    return { status: "invalid" };
  }

  // Fallback demo preview when Supabase service role key isn't configured yet
  if (!isServiceRoleConfigured()) {
    const student = SEED_STUDENTS.find((s) => s.portalToken === token);
    if (!student) {
      return { status: "not_found" };
    }

    const groupMap = new Map(SEED_GROUPS.map((g) => [g.id, g]));
    const enrollments = SEED_ENROLLMENTS.filter(
      (e) => e.studentId === student.id && e.status === "active"
    );
    const groupIds = new Set(enrollments.map((e) => e.groupId));

    const totalCycleFee = enrollments.reduce((sum, e) => {
      const def = groupMap.get(e.groupId)?.defaultFee ?? 0;
      return sum + (e.customFee !== null ? e.customFee : def);
    }, 0);

    const payments = SEED_PAYMENTS.filter((p) => p.studentId === student.id)
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))
      .map((p) => ({
        id: p.id,
        receiptNo: p.receiptNo,
        groupId: p.groupId,
        groupName: p.groupId ? groupMap.get(p.groupId)?.name ?? "" : "",
        amountPaid: p.amountPaid,
        paymentMode: p.paymentMode,
        paymentDate: p.paymentDate,
        notes: p.notes,
      }));

    const totalPaidCycle = payments
      .filter((p) => p.paymentDate >= "2026-12-01")
      .reduce((sum, p) => sum + p.amountPaid, 0);

    const attRecords = SEED_ATTENDANCE.filter((a) => a.studentId === student.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((a) => ({
        id: a.id,
        date: a.date,
        status: a.status,
        groupName: groupMap.get(a.groupId)?.name ?? "",
      }));

    // Add a few realistic earlier days for a clean 7-day calendar strip
    const paddedRecords =
      attRecords.length >= 6
        ? attRecords
        : [
            ...attRecords,
            { id: "pad-1", date: "2026-12-22", status: "present" as const, groupName: "Class" },
            { id: "pad-2", date: "2026-12-20", status: "present" as const, groupName: "Class" },
            { id: "pad-3", date: "2026-12-18", status: "late" as const, groupName: "Class" },
            { id: "pad-4", date: "2026-12-16", status: "present" as const, groupName: "Class" },
            { id: "pad-5", date: "2026-12-14", status: "present" as const, groupName: "Class" },
          ].slice(0, 7);

    const presentCount = paddedRecords.filter((a) => a.status === "present").length;
    const lateCount = paddedRecords.filter((a) => a.status === "late").length;
    const absentCount = paddedRecords.filter((a) => a.status === "absent").length;
    const totalSessions = paddedRecords.length;
    const attendancePct =
      totalSessions > 0
        ? Math.round(((presentCount + lateCount) / totalSessions) * 100)
        : 100;

    return {
      status: "ok",
      data: {
        isDemoPreview: true,
        institute: { ...SEED_INSTITUTE_PROFILE },
        student: {
          id: student.id,
          admissionNo: student.admissionNo,
          fullName: student.fullName,
          photoUrl: student.photoUrl,
          guardianName: student.guardianName,
          guardianPhone: student.guardianPhone,
          joinDate: student.joinDate,
          status: student.status,
        },
        groups: enrollments.map((e) => {
          const g = groupMap.get(e.groupId);
          return {
            id: e.groupId,
            name: g?.name ?? "Batch",
            timing: g?.timing ?? "",
            feeDue: e.customFee !== null ? e.customFee : g?.defaultFee ?? 0,
          };
        }),
        fees: {
          totalCycleFee,
          totalPaidCycle,
          pendingDue: Math.max(0, totalCycleFee - totalPaidCycle),
        },
        attendance: {
          totalSessions,
          presentCount,
          lateCount,
          absentCount,
          attendancePct,
          records: paddedRecords,
        },
        payments,
        homework: [
          {
            id: "demo-hw-1",
            groupName:
              Array.from(groupIds)
                .map((id) => groupMap.get(id)?.name)
                .filter(Boolean)[0] ?? "Batch",
            title: "Practice Sheet 03 — Key Derivations",
            content:
              "Complete Questions 1–18 in your notebook and review solved examples before the next session.",
            dueDate: "2026-12-27",
            createdAt: "2026-12-24T11:30:00Z",
          },
          {
            id: "demo-hw-2",
            groupName:
              Array.from(groupIds)
                .map((id) => groupMap.get(id)?.name)
                .filter(Boolean)[0] ?? "Batch",
            title: "Previous Year Board Worksheet",
            content: "Attempt Section B & C timed for 45 minutes.",
            dueDate: "2026-12-29",
            createdAt: "2026-12-22T09:15:00Z",
          },
        ],
        testMarks: [
          {
            id: "demo-test-1",
            groupName:
              Array.from(groupIds)
                .map((id) => groupMap.get(id)?.name)
                .filter(Boolean)[0] ?? "Batch",
            title: "Electrostatics & Gauss Law Mock #4",
            maxMarks: 100,
            studentScore: 89,
            date: "2026-12-18",
          },
          {
            id: "demo-test-2",
            groupName:
              Array.from(groupIds)
                .map((id) => groupMap.get(id)?.name)
                .filter(Boolean)[0] ?? "Batch",
            title: "Monthly Unit Evaluation #3",
            maxMarks: 80,
            studentScore: 67,
            date: "2026-12-08",
          },
        ],
        routines: [],
        notices: [],
        marksheets: [],
      },
    };
  }

  // Live Supabase server-side validation via service role key
  const admin = createAdminClient();
  const { data: studentRow } = await admin
    .from("students")
    .select(
      "id, admission_no, full_name, photo_url, guardian_name, guardian_phone, join_date, status"
    )
    .eq("portal_token", token)
    .neq("status", "archived")
    .maybeSingle();

  const student = studentRow as {
    id: string;
    admission_no: string | null;
    full_name: string;
    photo_url: string | null;
    guardian_name: string | null;
    guardian_phone: string | null;
    join_date: string;
    status: string;
  } | null;

  if (!student) {
    return { status: "not_found" };
  }

  const [settingsRes, enrollmentsRes, attendanceRes, paymentsRes] =
    await Promise.all([
      admin
        .from("settings")
        .select("institute_name, logo_url, address, phone, upi_id, theme_color, mode")
        .limit(1)
        .maybeSingle(),
      admin
        .from("enrollments")
        .select("group_id, custom_fee, status, learning_groups(id, name, timing, default_fee)")
        .eq("student_id", student.id)
        .eq("status", "active"),
      admin
        .from("attendance")
        .select("id, group_id, date, status")
        .eq("student_id", student.id)
        .order("date", { ascending: false })
        .limit(60),
      admin
        .from("payments")
        .select("id, receipt_no, group_id, amount_paid, payment_mode, payment_date, notes")
        .eq("student_id", student.id)
        .order("payment_date", { ascending: false })
        .limit(50),
    ]);

  const settings = settingsRes.data as {
    institute_name: string;
    logo_url: string | null;
    address: string | null;
    phone: string | null;
    upi_id: string | null;
    theme_color: string;
    mode: DbInstituteMode;
  } | null;

  const enrollments = (enrollmentsRes.data ?? []) as Array<{
    group_id: string;
    custom_fee: number | null;
    learning_groups: {
      id: string;
      name: string;
      timing: string | null;
      default_fee: number;
    } | null;
  }>;

  const groupMap = new Map(
    enrollments.map((e) => [e.group_id, e.learning_groups?.name ?? "Batch"])
  );
  const groupIds = enrollments.map((e) => e.group_id);

  const totalCycleFee = enrollments.reduce((sum, e) => {
    const def = Number(e.learning_groups?.default_fee ?? 0);
    return sum + (e.custom_fee !== null ? Number(e.custom_fee) : def);
  }, 0);

  const payments = (
    (paymentsRes.data ?? []) as Array<{
      id: string;
      receipt_no: string;
      group_id: string | null;
      amount_paid: number;
      payment_mode: DbPaymentMode;
      payment_date: string;
      notes: string | null;
    }>
  ).map((p) => ({
    id: p.id,
    receiptNo: p.receipt_no,
    groupId: p.group_id,
    groupName: p.group_id ? groupMap.get(p.group_id) ?? "" : "",
    amountPaid: Number(p.amount_paid),
    paymentMode: p.payment_mode,
    paymentDate: p.payment_date,
    notes: p.notes ?? "",
  }));

  const currentMonthPrefix = new Date().toISOString().slice(0, 7);
  const totalPaidCycle = payments
    .filter((p) => p.paymentDate.startsWith(currentMonthPrefix))
    .reduce((sum, p) => sum + p.amountPaid, 0);

  const attRows = (
    (attendanceRes.data ?? []) as Array<{
      id: string;
      group_id: string;
      date: string;
      status: DbAttendanceStatus;
    }>
  ).map((a) => ({
    id: a.id,
    date: a.date,
    status: a.status,
    groupName: groupMap.get(a.group_id) ?? "",
  }));

  const presentCount = attRows.filter((a) => a.status === "present").length;
  const lateCount = attRows.filter((a) => a.status === "late").length;
  const absentCount = attRows.filter((a) => a.status === "absent").length;
  const totalSessions = attRows.length;
  const attendancePct =
    totalSessions > 0
      ? Math.round(((presentCount + lateCount) / totalSessions) * 100)
      : 100;

  let homework: PortalPayload["homework"] = [];
  let testMarks: PortalPayload["testMarks"] = [];

  if (groupIds.length > 0) {
    const { data: hmRows } = await admin
      .from("homework_and_marks")
      .select("id, group_id, type, title, max_marks, scores, content, due_date, created_at")
      .in("group_id", groupIds)
      .order("created_at", { ascending: false })
      .limit(40);

    const rows = (hmRows ?? []) as Array<{
      id: string;
      group_id: string;
      type: "homework" | "test_mark";
      title: string;
      max_marks: number | null;
      scores: Record<string, number> | null;
      content: string | null;
      due_date: string | null;
      created_at: string;
    }>;

    homework = rows
      .filter((r) => r.type === "homework")
      .map((r) => ({
        id: r.id,
        groupName: groupMap.get(r.group_id) ?? "Batch",
        title: r.title,
        content: r.content ?? "",
        dueDate: r.due_date,
        createdAt: r.created_at,
      }));

    testMarks = rows
      .filter((r) => r.type === "test_mark")
      .map((r) => ({
        id: r.id,
        groupName: groupMap.get(r.group_id) ?? "Batch",
        title: r.title,
        maxMarks: Number(r.max_marks ?? 100),
        studentScore:
          r.scores && typeof r.scores[student.id] === "number"
            ? r.scores[student.id]
            : null,
        date: r.due_date,
      }));
  }

  // Load live weekly routine for student's enrolled groups & latest notices
  let routines: PortalPayload["routines"] = [];
  if (groupIds.length > 0) {
    const [routineRes, subjectRes] = await Promise.all([
      admin
        .from("routines")
        .select("id, group_id, subject_id, day_of_week, start_time, end_time, room")
        .in("group_id", groupIds)
        .order("start_time", { ascending: true }),
      admin.from("subjects").select("id, name"),
    ]);
    const subjMap = new Map((subjectRes.data ?? []).map((s) => [s.id, s.name]));
    routines = (routineRes.data ?? []).map((r) => ({
      id: r.id,
      groupName: groupMap.get(r.group_id) ?? "Batch",
      subjectName: subjMap.get(r.subject_id) ?? "Subject",
      dayOfWeek: r.day_of_week,
      startTime: r.start_time,
      endTime: r.end_time,
      room: r.room,
    }));
  }

  const { data: noticeData } = await admin
    .from("notices")
    .select("id, title, body, category, attachment_url, attachment_name, created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  const notices: PortalPayload["notices"] = (noticeData ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    category: n.category,
    attachmentUrl: n.attachment_url,
    attachmentName: n.attachment_name,
    createdAt: n.created_at,
  }));

  // Load saved term marksheets (graceful if migration 010 isn't applied yet)
  const marksheets: PortalPayload["marksheets"] = [];
  if (groupIds.length > 0) {
    const { data: msAll, error: msErr } = await admin
      .from("marksheets")
      .select(
        "id, student_id, group_id, session, term, entries, total_obtained, total_max, percentage, grade, remarks, updated_at"
      )
      .in("group_id", groupIds);

    if (!msErr && msAll && msAll.length > 0) {
      const rankOf = (
        rows: Array<{ student_id: string; total: number; pct: number }>,
        targetId: string
      ): number | null => {
        const sorted = [...rows].sort(
          (a, b) => b.total - a.total || b.pct - a.pct
        );
        let prevTotal = -1;
        let prevPct = -1;
        let rank = 0;
        for (let i = 0; i < sorted.length; i++) {
          if (sorted[i].total !== prevTotal || sorted[i].pct !== prevPct) {
            rank = i + 1;
            prevTotal = sorted[i].total;
            prevPct = sorted[i].pct;
          }
          if (sorted[i].student_id === targetId) return rank;
        }
        return null;
      };

      const gradeOf = (pct: number) =>
        pct >= 91 ? "A1" : pct >= 81 ? "A2" : pct >= 71 ? "B1" : pct >= 61 ? "B2" : pct >= 51 ? "C1" : pct >= 41 ? "C2" : pct >= 33 ? "D" : "E";

      const termOrder: Record<string, number> = { term1: 1, term2: 2, term3: 3 };
      const studentRows = msAll
        .filter((m) => m.student_id === student.id)
        .sort(
          (a, b) =>
            b.session.localeCompare(a.session) ||
            (termOrder[a.term] ?? 9) - (termOrder[b.term] ?? 9)
        );

      // Push single-term marksheets with cohort rank (no classmate PII exposed)
      for (const m of studentRows) {
        const cohort = msAll
          .filter(
            (x) =>
              x.group_id === m.group_id &&
              x.session === m.session &&
              x.term === m.term
          )
          .map((x) => ({
            student_id: x.student_id,
            total: Number(x.total_obtained) || 0,
            pct: Number(x.percentage) || 0,
          }));
        const entries = Array.isArray(m.entries)
          ? (m.entries as Array<{ subject?: string; maxMarks?: number; obtained?: number }>).map(
              (e) => ({
                subject: String(e.subject ?? ""),
                maxMarks: Number(e.maxMarks) || 100,
                obtained: Number(e.obtained) || 0,
              })
            )
          : [];
        marksheets.push({
          id: m.id,
          groupId: m.group_id,
          groupName: groupMap.get(m.group_id) ?? "Batch",
          session: m.session,
          term: m.term,
          entries,
          totalObtained: Number(m.total_obtained) || 0,
          totalMax: Number(m.total_max) || 0,
          percentage: Number(m.percentage) || 0,
          grade: m.grade,
          rank: rankOf(cohort, student.id),
          remarks: m.remarks,
          updatedAt: m.updated_at,
        });
      }

      // Auto-calculate Final marksheet for any (group_id, session) with all 3 terms saved
      const gsKeys = Array.from(
        new Set(studentRows.map((m) => `${m.group_id}::${m.session}`))
      );
      for (const key of gsKeys) {
        const [gId, sess] = key.split("::");
        const t1 = studentRows.find((m) => m.group_id === gId && m.session === sess && m.term === "term1");
        const t2 = studentRows.find((m) => m.group_id === gId && m.session === sess && m.term === "term2");
        const t3 = studentRows.find((m) => m.group_id === gId && m.session === sess && m.term === "term3");
        if (!t1 || !t2 || !t3) continue;

        const subjMap = new Map<
          string,
          { subject: string; term1: number; term2: number; term3: number; maxMarks: number }
        >();
        const merge = (rec: typeof t1, tk: "term1" | "term2" | "term3") => {
          const list = Array.isArray(rec.entries)
            ? (rec.entries as Array<{ subject?: string; maxMarks?: number; obtained?: number }>)
            : [];
          for (const e of list) {
            const name = String(e.subject ?? "").trim();
            if (!name) continue;
            const k = name.toLowerCase();
            const cur = subjMap.get(k) ?? { subject: name, term1: 0, term2: 0, term3: 0, maxMarks: 0 };
            cur[tk] += Number(e.obtained) || 0;
            cur.maxMarks += Number(e.maxMarks) || 0;
            subjMap.set(k, cur);
          }
        };
        merge(t1, "term1");
        merge(t2, "term2");
        merge(t3, "term3");

        const entries = Array.from(subjMap.values()).map((e) => ({
          ...e,
          obtained: e.term1 + e.term2 + e.term3,
        }));
        const totalObtained = entries.reduce((s, e) => s + e.obtained, 0);
        const totalMax = entries.reduce((s, e) => s + e.maxMarks, 0);
        const pct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;

        // Final cohort rank across students who have all 3 terms saved
        const byStudent = new Map<string, { terms: Set<string>; total: number; max: number }>();
        msAll
          .filter((x) => x.group_id === gId && x.session === sess)
          .forEach((x) => {
            const b = byStudent.get(x.student_id) ?? { terms: new Set(), total: 0, max: 0 };
            b.terms.add(x.term);
            b.total += Number(x.total_obtained) || 0;
            b.max += Number(x.total_max) || 0;
            byStudent.set(x.student_id, b);
          });
        const finalCohort = Array.from(byStudent.entries())
          .filter(([, v]) => v.terms.size === 3)
          .map(([sid, v]) => ({
            student_id: sid,
            total: v.total,
            pct: v.max > 0 ? Math.round((v.total / v.max) * 1000) / 10 : 0,
          }));

        marksheets.unshift({
          id: `final-${gId}-${sess}`,
          groupId: gId,
          groupName: groupMap.get(gId) ?? "Batch",
          session: sess,
          term: "final",
          entries,
          totalObtained,
          totalMax,
          percentage: pct,
          grade: gradeOf(pct),
          rank: rankOf(finalCohort, student.id),
          remarks: null,
          updatedAt: t3.updated_at,
        });
      }
    }
  }

  return {
    status: "ok",
    data: {
      isDemoPreview: false,
      institute: {
        instituteName: settings?.institute_name ?? "ClassFlow Academy",
        logoUrl: settings?.logo_url ?? null,
        address: settings?.address ?? "",
        phone: settings?.phone ?? "",
        upiId: settings?.upi_id ?? "",
        themeColor: settings?.theme_color ?? "#4F46E5",
        mode: settings?.mode ?? "coaching",
      },
      student: {
        id: student.id,
        admissionNo: student.admission_no ?? "—",
        fullName: student.full_name,
        photoUrl: student.photo_url,
        guardianName: student.guardian_name ?? "",
        guardianPhone: student.guardian_phone ?? "",
        joinDate: student.join_date,
        status: student.status,
      },
      groups: enrollments.map((e) => ({
        id: e.group_id,
        name: e.learning_groups?.name ?? "Batch",
        timing: e.learning_groups?.timing ?? "",
        feeDue:
          e.custom_fee !== null
            ? Number(e.custom_fee)
            : Number(e.learning_groups?.default_fee ?? 0),
      })),
      fees: {
        totalCycleFee,
        totalPaidCycle,
        pendingDue: Math.max(0, totalCycleFee - totalPaidCycle),
      },
      attendance: {
        totalSessions,
        presentCount,
        lateCount,
        absentCount,
        attendancePct,
        records: attRows,
      },
      payments,
      homework,
      testMarks,
      routines,
      notices,
      marksheets,
    },
  };
}
