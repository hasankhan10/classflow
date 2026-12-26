"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  SEED_ATTENDANCE,
  SEED_ENROLLMENTS,
  SEED_EXPENSES,
  SEED_GROUPS,
  SEED_INSTITUTE_PROFILE,
  SEED_PAYMENTS,
  SEED_STAFF,
  SEED_STUDENTS,
  TODAY_ISO,
} from "@/lib/admin/seed-store";
import type {
  ActivityFeedItem,
  AdminAttendance,
  AdminEnrollment,
  AdminExpense,
  AdminGroup,
  AdminInstituteProfile,
  AdminPayment,
  AdminStaffMember,
  AdminStudent,
  ComputedStudentSummary,
  FeeStatus,
  MonthlyFinancialPoint,
} from "@/lib/admin/types";
import type { DbPaymentMode, DbUserRole } from "@/lib/supabase/types";
import { useInstituteConfig } from "@/components/providers/institute-provider";

const DEMO_STORE_KEY = "classflow:admin-demo-store:v1";

interface DemoStoreState {
  institute: AdminInstituteProfile;
  groups: AdminGroup[];
  students: AdminStudent[];
  enrollments: AdminEnrollment[];
  payments: AdminPayment[];
  expenses: AdminExpense[];
  attendance: AdminAttendance[];
  staff: AdminStaffMember[];
}

function defaultDemoState(): DemoStoreState {
  return {
    institute: { ...SEED_INSTITUTE_PROFILE },
    groups: [...SEED_GROUPS],
    students: [...SEED_STUDENTS],
    enrollments: [...SEED_ENROLLMENTS],
    payments: [...SEED_PAYMENTS],
    expenses: [...SEED_EXPENSES],
    attendance: [...SEED_ATTENDANCE],
    staff: [...SEED_STAFF],
  };
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export interface AddStudentInput {
  fullName: string;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  groupIds: string[];
  customFee: number | null;
  photoFile?: File | null;
}

export interface CollectFeeInput {
  studentId: string;
  groupId: string | null;
  amountPaid: number;
  paymentMode: DbPaymentMode;
  paymentDate?: string;
  notes?: string;
}

export interface AddStaffInput {
  fullName: string;
  email: string;
  phone: string;
  role: Extract<DbUserRole, "teacher" | "clerk">;
  password: string;
}

interface AdminDataContextValue {
  isLiveSupabase: boolean;
  isLoading: boolean;
  institute: AdminInstituteProfile;
  groups: AdminGroup[];
  students: AdminStudent[];
  enrollments: AdminEnrollment[];
  payments: AdminPayment[];
  expenses: AdminExpense[];
  attendance: AdminAttendance[];
  staff: AdminStaffMember[];
  studentSummaries: ComputedStudentSummary[];
  monthlySeries: MonthlyFinancialPoint[];
  activityFeed: ActivityFeedItem[];
  kpis: {
    collectedThisMonth: number;
    collectedDeltaPct: number;
    totalPendingDues: number;
    pendingStudentsCount: number;
    todaysAbsentCount: number;
    activeStudentsCount: number;
  };
  addStudent: (input: AddStudentInput) => Promise<AdminStudent>;
  bulkImportStudents: (
    rows: Array<{
      fullName: string;
      phone: string;
      guardianName: string;
      guardianPhone: string;
      address: string;
      groupName: string;
      customFee: number | null;
    }>
  ) => Promise<number>;
  collectFee: (input: CollectFeeInput) => Promise<AdminPayment>;
  logExpense: (input: {
    title: string;
    category: string;
    amount: number;
    expenseDate: string;
    notes?: string;
  }) => Promise<AdminExpense>;
  saveInstituteProfile: (
    patch: Partial<AdminInstituteProfile>,
    logoFile?: File | null
  ) => Promise<void>;
  addStaffMember: (input: AddStaffInput) => Promise<AdminStaffMember>;
  toggleStaffActive: (id: string, isActive: boolean) => Promise<void>;
  deleteStaffMember: (id: string) => Promise<void>;
  resetDemoData: () => void;
}

const AdminDataContext = React.createContext<AdminDataContextValue | null>(null);

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function getLastSixMonthsKeys(anchorYear = 2026, anchorMonth = 11): Array<{
  key: string;
  label: string;
}> {
  const result: Array<{ key: string; label: string }> = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(anchorYear, anchorMonth - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    result.push({
      key: `${y}-${String(m + 1).padStart(2, "0")}`,
      label: MONTH_LABELS[m],
    });
  }
  return result;
}

export function AdminDataProvider({ children }: { children: React.ReactNode }) {
  const isLiveSupabase = isSupabaseConfigured();
  const { setBrandColor, setInstituteName, setMode, config, toggleFlag } =
    useInstituteConfig();

  const [state, setState] = React.useState<DemoStoreState>(() =>
    isLiveSupabase
      ? {
          institute: { ...SEED_INSTITUTE_PROFILE },
          groups: [],
          students: [],
          enrollments: [],
          payments: [],
          expenses: [],
          attendance: [],
          staff: [],
        }
      : defaultDemoState()
  );
  const [isLoading, setIsLoading] = React.useState<boolean>(false);

  // Sync demo store from localStorage or live Supabase on mount
  React.useEffect(() => {
    if (!isLiveSupabase) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (cancelled) return;
        try {
          const saved = localStorage.getItem(DEMO_STORE_KEY);
          if (saved) {
            const parsed = JSON.parse(saved) as Partial<DemoStoreState>;
            setState((prev) => ({
              ...prev,
              ...parsed,
            }));
          }
        } catch {
          // Ignore storage errors
        }
      });
      return () => {
        cancelled = true;
      };
    }

    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setIsLoading(true);
    });

    (async () => {
      try {
        const supabase = createClient();
        const [
          settingsRes,
          groupsRes,
          studentsRes,
          enrollmentsRes,
          paymentsRes,
          expensesRes,
          attendanceRes,
          profilesRes,
        ] = await Promise.all([
          supabase.from("settings").select("*").limit(1).maybeSingle(),
          supabase.from("learning_groups").select("*").order("created_at", { ascending: false }),
          supabase.from("students").select("*").order("created_at", { ascending: false }),
          supabase.from("enrollments").select("*"),
          supabase.from("payments").select("*").order("payment_date", { ascending: false }),
          supabase.from("expenses").select("*").order("expense_date", { ascending: false }),
          supabase.from("attendance").select("*").order("date", { ascending: false }).limit(500),
          supabase.from("profiles").select("*").order("created_at", { ascending: true }),
        ]);

        if (cancelled) return;

        const settingsRow = settingsRes.data as {
          institute_name: string;
          logo_url: string | null;
          address: string | null;
          phone: string | null;
          upi_id: string | null;
          theme_color: string;
          mode: "tuition" | "coaching" | "school";
          modules: Record<string, boolean>;
        } | null;

        if (settingsRow) {
          setInstituteName(settingsRow.institute_name);
          setBrandColor(settingsRow.theme_color);
          setMode(settingsRow.mode, false);
          if (settingsRow.modules && typeof settingsRow.modules === "object") {
            (
              [
                "parentPortal",
                "multiTeacher",
                "frontDesk",
                "mockTests",
                "enquiries",
              ] as const
            ).forEach((key) => {
              if (typeof settingsRow.modules[key] === "boolean") {
                toggleFlag(key, settingsRow.modules[key]);
              }
            });
          }
        }

        setState({
          institute: settingsRow
            ? {
                instituteName: settingsRow.institute_name,
                logoUrl: settingsRow.logo_url,
                address: settingsRow.address ?? "",
                phone: settingsRow.phone ?? "",
                upiId: settingsRow.upi_id ?? "",
                themeColor: settingsRow.theme_color,
                mode: settingsRow.mode,
              }
            : SEED_INSTITUTE_PROFILE,
          groups: ((groupsRes.data ?? []) as Array<{
            id: string;
            name: string;
            timing: string | null;
            default_fee: number;
            teacher_id: string | null;
            status: "active" | "upcoming" | "archived";
          }>).map((g) => ({
            id: g.id,
            name: g.name,
            timing: g.timing ?? "",
            defaultFee: Number(g.default_fee ?? 0),
            teacherId: g.teacher_id,
            status: g.status,
          })),
          students: ((studentsRes.data ?? []) as Array<{
            id: string;
            admission_no: string | null;
            full_name: string;
            photo_url: string | null;
            phone: string | null;
            guardian_name: string | null;
            guardian_phone: string | null;
            address: string | null;
            join_date: string;
            portal_token: string;
            status: "active" | "inactive" | "archived";
            created_at: string;
          }>).map((s) => ({
            id: s.id,
            admissionNo: s.admission_no ?? "—",
            fullName: s.full_name,
            photoUrl: s.photo_url,
            phone: s.phone ?? "",
            guardianName: s.guardian_name ?? "",
            guardianPhone: s.guardian_phone ?? "",
            address: s.address ?? "",
            joinDate: s.join_date,
            portalToken: s.portal_token,
            status: s.status,
            createdAt: s.created_at,
          })),
          enrollments: ((enrollmentsRes.data ?? []) as Array<{
            id: string;
            student_id: string;
            group_id: string;
            custom_fee: number | null;
            joined_at: string;
            status: "active" | "paused" | "completed" | "withdrawn";
          }>).map((e) => ({
            id: e.id,
            studentId: e.student_id,
            groupId: e.group_id,
            customFee: e.custom_fee !== null ? Number(e.custom_fee) : null,
            joinedAt: e.joined_at,
            status: e.status,
          })),
          payments: ((paymentsRes.data ?? []) as Array<{
            id: string;
            receipt_no: string;
            student_id: string;
            group_id: string | null;
            amount_paid: number;
            payment_mode: DbPaymentMode;
            payment_date: string;
            notes: string | null;
            collected_by: string | null;
            created_at: string;
          }>).map((p) => ({
            id: p.id,
            receiptNo: p.receipt_no,
            studentId: p.student_id,
            groupId: p.group_id,
            amountPaid: Number(p.amount_paid),
            paymentMode: p.payment_mode,
            paymentDate: p.payment_date,
            notes: p.notes ?? "",
            collectedBy: p.collected_by,
            createdAt: p.created_at,
          })),
          expenses: ((expensesRes.data ?? []) as Array<{
            id: string;
            title: string;
            category: string;
            amount: number;
            expense_date: string;
            notes: string | null;
            logged_by: string | null;
            created_at: string;
          }>).map((e) => ({
            id: e.id,
            title: e.title,
            category: e.category,
            amount: Number(e.amount),
            expenseDate: e.expense_date,
            notes: e.notes ?? "",
            loggedBy: e.logged_by,
            createdAt: e.created_at,
          })),
          attendance: ((attendanceRes.data ?? []) as Array<{
            id: string;
            student_id: string;
            group_id: string;
            date: string;
            status: "present" | "absent" | "late";
            created_at: string;
          }>).map((a) => ({
            id: a.id,
            studentId: a.student_id,
            groupId: a.group_id,
            date: a.date,
            status: a.status,
            createdAt: a.created_at,
          })),
          staff: ((profilesRes.data ?? []) as Array<{
            id: string;
            full_name: string;
            email: string;
            phone: string | null;
            role: DbUserRole;
            is_active: boolean;
            created_at: string;
          }>).map((p) => ({
            id: p.id,
            fullName: p.full_name,
            email: p.email,
            phone: p.phone ?? "",
            role: p.role,
            isActive: p.is_active,
            createdAt: p.created_at,
          })),
        });
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLiveSupabase, setBrandColor, setInstituteName, setMode, toggleFlag]);

  // Persist demo state changes locally
  const commitDemo = React.useCallback(
    (updater: (prev: DemoStoreState) => DemoStoreState) => {
      setState((prev) => {
        const next = updater(prev);
        if (!isLiveSupabase) {
          try {
            localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(next));
          } catch {
            // Ignore quota errors
          }
        }
        return next;
      });
    },
    [isLiveSupabase]
  );

  // Compute student fee ledgers & attendance percentages
  const studentSummaries = React.useMemo<ComputedStudentSummary[]>(() => {
    const groupMap = new Map(state.groups.map((g) => [g.id, g]));

    return state.students
      .filter((s) => s.status !== "archived")
      .map((student) => {
        const studentEnrollments = state.enrollments.filter(
          (e) => e.studentId === student.id && e.status === "active"
        );
        const groupIds = studentEnrollments.map((e) => e.groupId);
        const groupNames = groupIds
          .map((id) => groupMap.get(id)?.name)
          .filter((name): name is string => Boolean(name));

        const totalFee = studentEnrollments.reduce((sum, e) => {
          const gFee = groupMap.get(e.groupId)?.defaultFee ?? 0;
          return sum + (e.customFee !== null ? e.customFee : gFee);
        }, 0);

        // Current cycle payments (December 2026 in demo, or all current-year cycle)
        const studentPayments = state.payments
          .filter((p) => p.studentId === student.id)
          .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));

        const currentMonthStart = isLiveSupabase
          ? `${new Date().toISOString().slice(0, 7)}-01`
          : "2026-12-01";
        const cyclePayments = studentPayments.filter(
          (p) => p.paymentDate >= currentMonthStart
        );
        const totalPaid = cyclePayments.reduce(
          (sum, p) => sum + p.amountPaid,
          0
        );
        const pendingDue = Math.max(0, totalFee - totalPaid);

        let feeStatus: FeeStatus = "paid";
        if (pendingDue > 0) {
          feeStatus = totalPaid > 0 ? "partial" : "overdue";
        }

        const studentAttendance = state.attendance.filter(
          (a) => a.studentId === student.id
        );
        const totalDays = studentAttendance.length;
        const presentDays = studentAttendance.filter(
          (a) => a.status === "present" || a.status === "late"
        ).length;
        const attendancePct =
          totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 100;

        return {
          student,
          groupIds,
          groupNames,
          totalFee,
          totalPaid,
          pendingDue,
          feeStatus,
          attendancePct,
          payments: studentPayments,
          presentDays,
          totalDays,
        };
      });
  }, [
    isLiveSupabase,
    state.students,
    state.enrollments,
    state.groups,
    state.payments,
    state.attendance,
  ]);

  const monthlySeries = React.useMemo<MonthlyFinancialPoint[]>(() => {
    const now = new Date();
    const anchorYear = isLiveSupabase ? now.getFullYear() : 2026;
    const anchorMonth = isLiveSupabase ? now.getMonth() : 11;
    const months = getLastSixMonthsKeys(anchorYear, anchorMonth);
    return months.map(({ key, label }) => {
      const collection = state.payments
        .filter((p) => p.paymentDate.startsWith(key))
        .reduce((sum, p) => sum + p.amountPaid, 0);
      const expenses = state.expenses
        .filter((e) => e.expenseDate.startsWith(key))
        .reduce((sum, e) => sum + e.amount, 0);
      return { month: label, collection, expenses };
    });
  }, [isLiveSupabase, state.payments, state.expenses]);

  const kpis = React.useMemo(() => {
    const activeToday = isLiveSupabase
      ? new Date().toISOString().slice(0, 10)
      : TODAY_ISO;
    const now = new Date();
    const currentMonthPrefix = isLiveSupabase
      ? activeToday.slice(0, 7)
      : "2026-12";
    const prevDate = isLiveSupabase
      ? new Date(now.getFullYear(), now.getMonth() - 1, 1)
      : new Date(2026, 10, 1);
    const prevMonthPrefix = `${prevDate.getFullYear()}-${String(
      prevDate.getMonth() + 1
    ).padStart(2, "0")}`;

    const collectedThisMonth = state.payments
      .filter((p) => p.paymentDate.startsWith(currentMonthPrefix))
      .reduce((sum, p) => sum + p.amountPaid, 0);
    const collectedPrevMonth = state.payments
      .filter((p) => p.paymentDate.startsWith(prevMonthPrefix))
      .reduce((sum, p) => sum + p.amountPaid, 0);
    const collectedDeltaPct =
      collectedPrevMonth > 0
        ? Math.round(
            ((collectedThisMonth - collectedPrevMonth) / collectedPrevMonth) * 100
          )
        : 0;

    const totalPendingDues = studentSummaries.reduce(
      (sum, s) => sum + s.pendingDue,
      0
    );
    const pendingStudentsCount = studentSummaries.filter(
      (s) => s.pendingDue > 0
    ).length;

    const todaysAbsentCount = state.attendance.filter(
      (a) => a.date === activeToday && a.status === "absent"
    ).length;

    const activeStudentsCount = state.students.filter(
      (s) => s.status === "active"
    ).length;

    return {
      collectedThisMonth,
      collectedDeltaPct,
      totalPendingDues,
      pendingStudentsCount,
      todaysAbsentCount,
      activeStudentsCount,
    };
  }, [
    isLiveSupabase,
    state.payments,
    state.attendance,
    state.students,
    studentSummaries,
  ]);

  const activityFeed = React.useMemo<ActivityFeedItem[]>(() => {
    const studentMap = new Map(state.students.map((s) => [s.id, s.fullName]));
    const groupMap = new Map(state.groups.map((g) => [g.id, g.name]));

    const payItems: ActivityFeedItem[] = state.payments
      .slice(0, 12)
      .map((p) => ({
        id: `act-pay-${p.id}`,
        kind: "payment",
        title: `${studentMap.get(p.studentId) ?? "Student"} paid fee`,
        subtitle: `${p.receiptNo} • ${p.paymentMode.toUpperCase()}${
          p.groupId ? ` • ${groupMap.get(p.groupId) ?? ""}` : ""
        }`,
        amount: p.amountPaid,
        status: "paid",
        timestamp: p.createdAt || `${p.paymentDate}T12:00:00Z`,
      }));

    const attItems: ActivityFeedItem[] = state.attendance
      .slice(0, 12)
      .map((a) => ({
        id: `act-att-${a.id}`,
        kind: "attendance",
        title: `${studentMap.get(a.studentId) ?? "Student"} marked ${a.status}`,
        subtitle: `${groupMap.get(a.groupId) ?? "Group"} • ${a.date}`,
        status: a.status,
        timestamp: a.createdAt || `${a.date}T09:00:00Z`,
      }));

    return [...payItems, ...attItems]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 10);
  }, [state.payments, state.attendance, state.students, state.groups]);

  // Upload asset to Supabase Storage (or fallback to local data URL in preview mode)
  const uploadAsset = React.useCallback(
    async (file: File, folder: "students" | "branding"): Promise<string> => {
      if (!isLiveSupabase) {
        return readFileAsDataUrl(file);
      }
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const path = `${folder}/${makeUuid()}.${ext}`;
      const { error } = await supabase.storage
        .from("classflow-assets")
        .upload(path, file, { upsert: true });
      if (error) {
        return readFileAsDataUrl(file);
      }
      const { data } = supabase.storage
        .from("classflow-assets")
        .getPublicUrl(path);
      return data.publicUrl;
    },
    [isLiveSupabase]
  );

  const addStudent = React.useCallback(
    async (input: AddStudentInput): Promise<AdminStudent> => {
      let photoUrl: string | null = null;
      if (input.photoFile) {
        photoUrl = await uploadAsset(input.photoFile, "students");
      }

      const nextNo = `CF-2026-${String(state.students.length + 1).padStart(
        3,
        "0"
      )}`;
      const studentId = makeUuid();
      const portalToken = makeUuid();
      const today = new Date().toISOString().slice(0, 10);

      const newStudent: AdminStudent = {
        id: studentId,
        admissionNo: nextNo,
        fullName: input.fullName.trim(),
        photoUrl,
        phone: input.phone.trim(),
        guardianName: input.guardianName.trim(),
        guardianPhone: input.guardianPhone.trim(),
        address: input.address.trim(),
        joinDate: today,
        portalToken,
        status: "active",
        createdAt: new Date().toISOString(),
      };

      const newEnrollments: AdminEnrollment[] = input.groupIds.map((groupId) => ({
        id: makeUuid(),
        studentId,
        groupId,
        customFee: input.customFee,
        joinedAt: today,
        status: "active",
      }));

      if (isLiveSupabase) {
        const supabase = createClient();
        const { error: stuErr } = await supabase.from("students").insert({
          id: newStudent.id,
          admission_no: newStudent.admissionNo,
          full_name: newStudent.fullName,
          photo_url: newStudent.photoUrl,
          phone: newStudent.phone || null,
          guardian_name: newStudent.guardianName || null,
          guardian_phone: newStudent.guardianPhone || null,
          address: newStudent.address || null,
          join_date: newStudent.joinDate,
          portal_token: newStudent.portalToken,
          status: newStudent.status,
        });
        if (stuErr) throw new Error(stuErr.message);

        if (newEnrollments.length > 0) {
          const { error: enrErr } = await supabase.from("enrollments").insert(
            newEnrollments.map((e) => ({
              id: e.id,
              student_id: e.studentId,
              group_id: e.groupId,
              custom_fee: e.customFee,
              joined_at: e.joinedAt,
              status: e.status,
            }))
          );
          if (enrErr) throw new Error(enrErr.message);
        }
      }

      commitDemo((prev) => ({
        ...prev,
        students: [newStudent, ...prev.students],
        enrollments: [...newEnrollments, ...prev.enrollments],
      }));

      return newStudent;
    },
    [commitDemo, isLiveSupabase, state.students.length, uploadAsset]
  );

  const bulkImportStudents = React.useCallback(
    async (
      rows: Array<{
        fullName: string;
        phone: string;
        guardianName: string;
        guardianPhone: string;
        address: string;
        groupName: string;
        customFee: number | null;
      }>
    ): Promise<number> => {
      const today = new Date().toISOString().slice(0, 10);
      const year = today.slice(0, 4);
      const createdStudents: AdminStudent[] = [];
      const createdEnrollments: AdminEnrollment[] = [];

      rows.forEach((row, idx) => {
        const studentId = makeUuid();
        const admissionNo = `CF-${year}-${String(
          state.students.length + idx + 1
        ).padStart(3, "0")}`;
        createdStudents.push({
          id: studentId,
          admissionNo,
          fullName: row.fullName,
          photoUrl: null,
          phone: row.phone,
          guardianName: row.guardianName,
          guardianPhone: row.guardianPhone,
          address: row.address,
          joinDate: today,
          portalToken: makeUuid(),
          status: "active",
          createdAt: new Date().toISOString(),
        });

        const matchedGroup =
          state.groups.find(
            (g) => g.name.toLowerCase() === row.groupName.toLowerCase()
          ) ?? state.groups[0];
        if (matchedGroup) {
          createdEnrollments.push({
            id: makeUuid(),
            studentId,
            groupId: matchedGroup.id,
            customFee: row.customFee,
            joinedAt: today,
            status: "active",
          });
        }
      });

      if (isLiveSupabase && createdStudents.length > 0) {
        const supabase = createClient();
        const { error: stuErr } = await supabase.from("students").insert(
          createdStudents.map((s) => ({
            id: s.id,
            admission_no: s.admissionNo,
            full_name: s.fullName,
            photo_url: null,
            phone: s.phone || null,
            guardian_name: s.guardianName || null,
            guardian_phone: s.guardianPhone || null,
            address: s.address || null,
            join_date: s.joinDate,
            portal_token: s.portalToken,
            status: s.status,
          }))
        );
        if (stuErr) throw new Error(stuErr.message);

        if (createdEnrollments.length > 0) {
          const { error: enrErr } = await supabase.from("enrollments").insert(
            createdEnrollments.map((e) => ({
              id: e.id,
              student_id: e.studentId,
              group_id: e.groupId,
              custom_fee: e.customFee,
              joined_at: e.joinedAt,
              status: e.status,
            }))
          );
          if (enrErr) throw new Error(enrErr.message);
        }
      }

      commitDemo((prev) => ({
        ...prev,
        students: [...createdStudents, ...prev.students],
        enrollments: [...createdEnrollments, ...prev.enrollments],
      }));

      return createdStudents.length;
    },
    [commitDemo, isLiveSupabase, state.groups, state.students.length]
  );

  const collectFee = React.useCallback(
    async (input: CollectFeeInput): Promise<AdminPayment> => {
      const paymentDate =
        input.paymentDate ||
        (isLiveSupabase ? new Date().toISOString().slice(0, 10) : TODAY_ISO);
      const year = paymentDate.slice(0, 4);
      const uniqueSuffix = isLiveSupabase
        ? makeUuid().replace(/-/g, "").slice(0, 6).toUpperCase()
        : String(1009 + state.payments.length);
      const receiptNo = `RCP-${year}-${uniqueSuffix}`;

      const newPayment: AdminPayment = {
        id: makeUuid(),
        receiptNo,
        studentId: input.studentId,
        groupId: input.groupId,
        amountPaid: input.amountPaid,
        paymentMode: input.paymentMode,
        paymentDate,
        notes: input.notes?.trim() ?? "",
        collectedBy: null,
        createdAt: new Date().toISOString(),
      };

      if (isLiveSupabase) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const { error } = await supabase.from("payments").insert({
          id: newPayment.id,
          receipt_no: newPayment.receiptNo,
          student_id: newPayment.studentId,
          group_id: newPayment.groupId,
          amount_paid: newPayment.amountPaid,
          payment_mode: newPayment.paymentMode,
          payment_date: newPayment.paymentDate,
          notes: newPayment.notes || null,
          collected_by: user?.id ?? null,
        });
        if (error) throw new Error(error.message);
      }

      commitDemo((prev) => ({
        ...prev,
        payments: [newPayment, ...prev.payments],
      }));

      return newPayment;
    },
    [commitDemo, isLiveSupabase, state.payments.length]
  );

  const saveInstituteProfile = React.useCallback(
    async (patch: Partial<AdminInstituteProfile>, logoFile?: File | null) => {
      let logoUrl = patch.logoUrl;
      if (logoFile) {
        logoUrl = await uploadAsset(logoFile, "branding");
      }

      const nextProfile: AdminInstituteProfile = {
        ...state.institute,
        ...patch,
        ...(logoUrl !== undefined ? { logoUrl } : {}),
      };

      if (isLiveSupabase) {
        const res = await fetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            institute_name: nextProfile.instituteName,
            logo_url: nextProfile.logoUrl,
            address: nextProfile.address || null,
            phone: nextProfile.phone || null,
            upi_id: nextProfile.upiId || null,
            theme_color: nextProfile.themeColor,
            mode: nextProfile.mode,
            modules: config.flags,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Could not save settings.");
        }
      }

      if (nextProfile.instituteName) setInstituteName(nextProfile.instituteName);
      if (nextProfile.themeColor) setBrandColor(nextProfile.themeColor);
      if (nextProfile.mode) setMode(nextProfile.mode, false);

      commitDemo((prev) => ({
        ...prev,
        institute: nextProfile,
      }));
    },
    [
      commitDemo,
      config.flags,
      isLiveSupabase,
      setBrandColor,
      setInstituteName,
      setMode,
      state.institute,
      uploadAsset,
    ]
  );

  const addStaffMember = React.useCallback(
    async (input: AddStaffInput): Promise<AdminStaffMember> => {
      if (isLiveSupabase) {
        const res = await fetch("/api/admin/staff", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to create staff member.");
        }
        const member = data.member as AdminStaffMember;
        commitDemo((prev) => ({ ...prev, staff: [...prev.staff, member] }));
        return member;
      }

      const member: AdminStaffMember = {
        id: makeUuid(),
        fullName: input.fullName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        role: input.role,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      commitDemo((prev) => ({ ...prev, staff: [...prev.staff, member] }));
      return member;
    },
    [commitDemo, isLiveSupabase]
  );

  const toggleStaffActive = React.useCallback(
    async (id: string, isActive: boolean) => {
      if (isLiveSupabase) {
        const res = await fetch("/api/admin/staff", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, isActive }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update staff status.");
        }
      }
      commitDemo((prev) => ({
        ...prev,
        staff: prev.staff.map((m) =>
          m.id === id ? { ...m, isActive } : m
        ),
      }));
    },
    [commitDemo, isLiveSupabase]
  );

  const deleteStaffMember = React.useCallback(
    async (id: string) => {
      if (isLiveSupabase) {
        const res = await fetch("/api/admin/staff", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to delete staff member.");
        }
      }
      commitDemo((prev) => ({
        ...prev,
        staff: prev.staff.filter((m) => m.id !== id),
      }));
    },
    [commitDemo, isLiveSupabase]
  );

  const logExpense = React.useCallback(
    async (input: {
      title: string;
      category: string;
      amount: number;
      expenseDate: string;
      notes?: string;
    }): Promise<AdminExpense> => {
      const expense: AdminExpense = {
        id: makeUuid(),
        title: input.title.trim(),
        category: input.category,
        amount: input.amount,
        expenseDate:
          input.expenseDate ||
          (isLiveSupabase ? new Date().toISOString().slice(0, 10) : TODAY_ISO),
        notes: input.notes?.trim() ?? "",
        loggedBy: null,
        createdAt: new Date().toISOString(),
      };

      if (isLiveSupabase) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const { error } = await supabase.from("expenses").insert({
          id: expense.id,
          title: expense.title,
          category: expense.category,
          amount: expense.amount,
          expense_date: expense.expenseDate,
          notes: expense.notes || null,
          logged_by: user?.id ?? null,
        });
        if (error) throw new Error(error.message);
      }

      commitDemo((prev) => ({
        ...prev,
        expenses: [expense, ...prev.expenses],
      }));
      return expense;
    },
    [commitDemo, isLiveSupabase]
  );

  const resetDemoData = React.useCallback(() => {
    const fresh = defaultDemoState();
    setState(fresh);
    try {
      localStorage.removeItem(DEMO_STORE_KEY);
    } catch {
      // Ignore errors
    }
  }, []);

  const value = React.useMemo<AdminDataContextValue>(
    () => ({
      isLiveSupabase,
      isLoading,
      institute: state.institute,
      groups: state.groups,
      students: state.students,
      enrollments: state.enrollments,
      payments: state.payments,
      expenses: state.expenses,
      attendance: state.attendance,
      staff: state.staff,
      studentSummaries,
      monthlySeries,
      activityFeed,
      kpis,
      addStudent,
      bulkImportStudents,
      collectFee,
      logExpense,
      saveInstituteProfile,
      addStaffMember,
      toggleStaffActive,
      deleteStaffMember,
      resetDemoData,
    }),
    [
      isLiveSupabase,
      isLoading,
      state,
      studentSummaries,
      monthlySeries,
      activityFeed,
      kpis,
      addStudent,
      bulkImportStudents,
      collectFee,
      logExpense,
      saveInstituteProfile,
      addStaffMember,
      toggleStaffActive,
      deleteStaffMember,
      resetDemoData,
    ]
  );

  return (
    <AdminDataContext.Provider value={value}>
      {children}
    </AdminDataContext.Provider>
  );
}

export function useAdminData(): AdminDataContextValue {
  const ctx = React.useContext(AdminDataContext);
  if (!ctx) {
    throw new Error("useAdminData must be used inside <AdminDataProvider>.");
  }
  return ctx;
}
