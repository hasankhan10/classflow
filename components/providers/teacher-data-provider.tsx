"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  SEED_ATTENDANCE,
  SEED_ENROLLMENTS,
  SEED_GROUPS,
  SEED_STUDENTS,
  TODAY_ISO,
} from "@/lib/admin/seed-store";
import type {
  DbAttendanceStatus,
  DbHomeworkOrMarkType,
} from "@/lib/supabase/types";

const TEACHER_STORE_KEY = "classflow:teacher-demo-store:v1";
const DEMO_TEACHER_ID = "prof-teacher-1"; // Rohan Kulkarni

export interface TeacherGroup {
  id: string;
  name: string;
  timing: string;
  status: "active" | "upcoming" | "archived";
}

export interface TeacherStudent {
  id: string;
  admissionNo: string;
  fullName: string;
  photoUrl: string | null;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  groupIds: string[];
}

export interface TeacherAttendanceRecord {
  studentId: string;
  groupId: string;
  date: string;
  status: DbAttendanceStatus;
}

export interface TeacherAcademicItem {
  id: string;
  groupId: string;
  type: DbHomeworkOrMarkType;
  title: string;
  maxMarks: number | null;
  scores: Record<string, number>;
  content: string;
  dueDate: string | null;
  createdAt: string;
}

interface TeacherStoreState {
  teacherName: string;
  groups: TeacherGroup[];
  students: TeacherStudent[];
  attendance: TeacherAttendanceRecord[];
  academics: TeacherAcademicItem[];
}

const DEMO_EXTRA_ATTENDANCE: TeacherAttendanceRecord[] = [
  // Extra December dates so Monthly % Matrix looks authentic right away
  { studentId: "20000000-0000-4000-8000-000000000001", groupId: "10000000-0000-4000-8000-000000000001", date: "2026-12-16", status: "present" },
  { studentId: "20000000-0000-4000-8000-000000000004", groupId: "10000000-0000-4000-8000-000000000001", date: "2026-12-16", status: "present" },
  { studentId: "20000000-0000-4000-8000-000000000009", groupId: "10000000-0000-4000-8000-000000000001", date: "2026-12-16", status: "late" },
  { studentId: "20000000-0000-4000-8000-000000000001", groupId: "10000000-0000-4000-8000-000000000001", date: "2026-12-18", status: "present" },
  { studentId: "20000000-0000-4000-8000-000000000004", groupId: "10000000-0000-4000-8000-000000000001", date: "2026-12-18", status: "absent" },
  { studentId: "20000000-0000-4000-8000-000000000009", groupId: "10000000-0000-4000-8000-000000000001", date: "2026-12-18", status: "present" },
  { studentId: "20000000-0000-4000-8000-000000000001", groupId: "10000000-0000-4000-8000-000000000001", date: "2026-12-21", status: "present" },
  { studentId: "20000000-0000-4000-8000-000000000004", groupId: "10000000-0000-4000-8000-000000000001", date: "2026-12-21", status: "present" },
  { studentId: "20000000-0000-4000-8000-000000000009", groupId: "10000000-0000-4000-8000-000000000001", date: "2026-12-21", status: "present" },

  { studentId: "20000000-0000-4000-8000-000000000001", groupId: "10000000-0000-4000-8000-000000000003", date: "2026-12-21", status: "present" },
  { studentId: "20000000-0000-4000-8000-000000000003", groupId: "10000000-0000-4000-8000-000000000003", date: "2026-12-21", status: "present" },
  { studentId: "20000000-0000-4000-8000-000000000007", groupId: "10000000-0000-4000-8000-000000000003", date: "2026-12-21", status: "absent" },
  { studentId: "20000000-0000-4000-8000-000000000001", groupId: "10000000-0000-4000-8000-000000000003", date: "2026-12-22", status: "present" },
  { studentId: "20000000-0000-4000-8000-000000000003", groupId: "10000000-0000-4000-8000-000000000003", date: "2026-12-22", status: "late" },
  { studentId: "20000000-0000-4000-8000-000000000007", groupId: "10000000-0000-4000-8000-000000000003", date: "2026-12-22", status: "present" },
];

const DEMO_ACADEMICS: TeacherAcademicItem[] = [
  {
    id: "hm-1",
    groupId: "10000000-0000-4000-8000-000000000001",
    type: "homework",
    title: "Capacitance Practice Sheet 03",
    maxMarks: null,
    scores: {},
    content:
      "Solve HC Verma Ch. 31 Exercise Q1–Q18 and bring derivations to Friday's class. Reference PDF: https://classflow.in/sheets/cap-03",
    dueDate: "2026-12-27",
    createdAt: "2026-12-24T11:30:00Z",
  },
  {
    id: "hm-2",
    groupId: "10000000-0000-4000-8000-000000000001",
    type: "test_mark",
    title: "Electrostatics & Gauss Law Mock #4",
    maxMarks: 100,
    scores: {
      "20000000-0000-4000-8000-000000000001": 89,
      "20000000-0000-4000-8000-000000000004": 94,
      "20000000-0000-4000-8000-000000000009": 72,
    },
    content: "JEE Main pattern — 25 numerical & MCQ questions.",
    dueDate: "2026-12-18",
    createdAt: "2026-12-18T16:00:00Z",
  },
  {
    id: "hm-3",
    groupId: "10000000-0000-4000-8000-000000000003",
    type: "homework",
    title: "Trigonometry Identities Worksheet",
    maxMarks: null,
    scores: {},
    content: "Complete Board PYQs from 2021–2025 (Questions 1–12).",
    dueDate: "2026-12-28",
    createdAt: "2026-12-23T09:45:00Z",
  },
];

function buildDefaultTeacherState(): TeacherStoreState {
  // Scope strictly to groups assigned to Rohan Kulkarni (DEMO_TEACHER_ID)
  const assignedGroups: TeacherGroup[] = SEED_GROUPS.filter(
    (g) => g.teacherId === DEMO_TEACHER_ID
  ).map((g) => ({
    id: g.id,
    name: g.name,
    timing: g.timing,
    status: g.status,
  }));

  const assignedGroupIds = new Set(assignedGroups.map((g) => g.id));

  const studentGroupMap = new Map<string, string[]>();
  SEED_ENROLLMENTS.forEach((e) => {
    if (e.status === "active" && assignedGroupIds.has(e.groupId)) {
      const list = studentGroupMap.get(e.studentId) ?? [];
      list.push(e.groupId);
      studentGroupMap.set(e.studentId, list);
    }
  });

  const assignedStudents: TeacherStudent[] = SEED_STUDENTS.filter((s) =>
    studentGroupMap.has(s.id)
  ).map((s) => ({
    id: s.id,
    admissionNo: s.admissionNo,
    fullName: s.fullName,
    photoUrl: s.photoUrl,
    phone: s.phone,
    guardianName: s.guardianName,
    guardianPhone: s.guardianPhone,
    groupIds: studentGroupMap.get(s.id) ?? [],
  }));

  // Deduplicate combined attendance logs for assigned groups
  const attMap = new Map<string, TeacherAttendanceRecord>();
  [...SEED_ATTENDANCE, ...DEMO_EXTRA_ATTENDANCE].forEach((a) => {
    if (assignedGroupIds.has(a.groupId)) {
      attMap.set(`${a.studentId}:${a.groupId}:${a.date}`, {
        studentId: a.studentId,
        groupId: a.groupId,
        date: a.date,
        status: a.status,
      });
    }
  });

  return {
    teacherName: "Rohan Kulkarni",
    groups: assignedGroups,
    students: assignedStudents,
    attendance: Array.from(attMap.values()),
    academics: DEMO_ACADEMICS,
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

interface TeacherDataContextValue {
  isLiveSupabase: boolean;
  defaultToday: string;
  teacherName: string;
  groups: TeacherGroup[];
  students: TeacherStudent[];
  attendance: TeacherAttendanceRecord[];
  academics: TeacherAcademicItem[];
  getStudentsInGroup: (groupId: string) => TeacherStudent[];
  saveAttendanceBatch: (
    groupId: string,
    date: string,
    entries: Record<string, DbAttendanceStatus>
  ) => Promise<void>;
  postHomework: (input: {
    groupId: string;
    title: string;
    content: string;
    dueDate: string;
  }) => Promise<TeacherAcademicItem>;
  saveTestMarks: (input: {
    groupId: string;
    title: string;
    maxMarks: number;
    scores: Record<string, number>;
    date: string;
  }) => Promise<TeacherAcademicItem>;
  deleteAcademicItem: (id: string) => Promise<void>;
}

const TeacherDataContext = React.createContext<TeacherDataContextValue | null>(
  null
);

export function TeacherDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const isLiveSupabase = isSupabaseConfigured();
  const [state, setState] = React.useState<TeacherStoreState>(() =>
    isLiveSupabase
      ? {
          teacherName: "",
          groups: [],
          students: [],
          attendance: [],
          academics: [],
        }
      : buildDefaultTeacherState()
  );

  React.useEffect(() => {
    if (!isLiveSupabase) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (cancelled) return;
        try {
          const saved = localStorage.getItem(TEACHER_STORE_KEY);
          if (saved) {
            const parsed = JSON.parse(saved) as Partial<TeacherStoreState>;
            setState((prev) => ({ ...prev, ...parsed }));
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
    (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user || cancelled) return;

        // RLS strictly restricts all queries below to this teacher's assigned groups
        const [profileRes, groupsRes, enrollmentsRes, studentsRes, attRes, hmRes] =
          await Promise.all([
            supabase
              .from("profiles")
              .select("full_name")
              .eq("id", user.id)
              .maybeSingle(),
            supabase
              .from("learning_groups")
              .select("id, name, timing, status")
              .order("name", { ascending: true }),
            supabase
              .from("enrollments")
              .select("student_id, group_id, status")
              .eq("status", "active"),
            supabase
              .from("students")
              .select(
                "id, admission_no, full_name, photo_url, phone, guardian_name, guardian_phone"
              )
              .eq("status", "active"),
            supabase
              .from("attendance")
              .select("student_id, group_id, date, status")
              .order("date", { ascending: false })
              .limit(600),
            supabase
              .from("homework_and_marks")
              .select(
                "id, group_id, type, title, max_marks, scores, content, due_date, created_at"
              )
              .order("created_at", { ascending: false })
              .limit(100),
          ]);

        if (cancelled) return;

        const enrollmentMap = new Map<string, string[]>();
        (
          (enrollmentsRes.data ?? []) as Array<{
            student_id: string;
            group_id: string;
          }>
        ).forEach((e) => {
          const list = enrollmentMap.get(e.student_id) ?? [];
          list.push(e.group_id);
          enrollmentMap.set(e.student_id, list);
        });

        setState({
          teacherName:
            (profileRes.data as { full_name: string } | null)?.full_name ??
            "Faculty",
          groups: (
            (groupsRes.data ?? []) as Array<{
              id: string;
              name: string;
              timing: string | null;
              status: "active" | "upcoming" | "archived";
            }>
          ).map((g) => ({
            id: g.id,
            name: g.name,
            timing: g.timing ?? "",
            status: g.status,
          })),
          students: (
            (studentsRes.data ?? []) as Array<{
              id: string;
              admission_no: string | null;
              full_name: string;
              photo_url: string | null;
              phone: string | null;
              guardian_name: string | null;
              guardian_phone: string | null;
            }>
          ).map((s) => ({
            id: s.id,
            admissionNo: s.admission_no ?? "—",
            fullName: s.full_name,
            photoUrl: s.photo_url,
            phone: s.phone ?? "",
            guardianName: s.guardian_name ?? "",
            guardianPhone: s.guardian_phone ?? "",
            groupIds: enrollmentMap.get(s.id) ?? [],
          })),
          attendance: (
            (attRes.data ?? []) as Array<{
              student_id: string;
              group_id: string;
              date: string;
              status: DbAttendanceStatus;
            }>
          ).map((a) => ({
            studentId: a.student_id,
            groupId: a.group_id,
            date: a.date,
            status: a.status,
          })),
          academics: (
            (hmRes.data ?? []) as Array<{
              id: string;
              group_id: string;
              type: DbHomeworkOrMarkType;
              title: string;
              max_marks: number | null;
              scores: Record<string, number> | null;
              content: string | null;
              due_date: string | null;
              created_at: string;
            }>
          ).map((h) => ({
            id: h.id,
            groupId: h.group_id,
            type: h.type,
            title: h.title,
            maxMarks: h.max_marks !== null ? Number(h.max_marks) : null,
            scores: h.scores ?? {},
            content: h.content ?? "",
            dueDate: h.due_date,
            createdAt: h.created_at,
          })),
        });
      } catch {
        // Keep safe initial state on error
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLiveSupabase]);

  const commit = React.useCallback(
    (updater: (prev: TeacherStoreState) => TeacherStoreState) => {
      setState((prev) => {
        const next = updater(prev);
        if (!isLiveSupabase) {
          try {
            localStorage.setItem(TEACHER_STORE_KEY, JSON.stringify(next));
          } catch {
            // Ignore quota errors
          }
        }
        return next;
      });
    },
    [isLiveSupabase]
  );

  const getStudentsInGroup = React.useCallback(
    (groupId: string) =>
      state.students.filter((s) => s.groupIds.includes(groupId)),
    [state.students]
  );

  const saveAttendanceBatch = React.useCallback(
    async (
      groupId: string,
      date: string,
      entries: Record<string, DbAttendanceStatus>
    ) => {
      const records: TeacherAttendanceRecord[] = Object.entries(entries).map(
        ([studentId, status]) => ({ studentId, groupId, date, status })
      );

      // Optimistic local state update first
      commit((prev) => {
        const merged = new Map<string, TeacherAttendanceRecord>();
        prev.attendance.forEach((a) =>
          merged.set(`${a.studentId}:${a.groupId}:${a.date}`, a)
        );
        records.forEach((r) =>
          merged.set(`${r.studentId}:${r.groupId}:${r.date}`, r)
        );
        return { ...prev, attendance: Array.from(merged.values()) };
      });

      if (isLiveSupabase) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const { error } = await supabase.from("attendance").upsert(
          records.map((r) => ({
            student_id: r.studentId,
            group_id: r.groupId,
            date: r.date,
            status: r.status,
            marked_by: user?.id ?? null,
          })),
          { onConflict: "student_id,group_id,date" }
        );
        if (error) {
          throw new Error(error.message);
        }
      }
    },
    [commit, isLiveSupabase]
  );

  const postHomework = React.useCallback(
    async (input: {
      groupId: string;
      title: string;
      content: string;
      dueDate: string;
    }): Promise<TeacherAcademicItem> => {
      const item: TeacherAcademicItem = {
        id: makeUuid(),
        groupId: input.groupId,
        type: "homework",
        title: input.title.trim(),
        maxMarks: null,
        scores: {},
        content: input.content.trim(),
        dueDate: input.dueDate || null,
        createdAt: new Date().toISOString(),
      };

      if (isLiveSupabase) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const { error } = await supabase.from("homework_and_marks").insert({
          id: item.id,
          group_id: item.groupId,
          type: "homework",
          title: item.title,
          max_marks: null,
          scores: {},
          content: item.content || null,
          due_date: item.dueDate,
          created_by: user?.id ?? null,
        });
        if (error) {
          throw new Error(error.message);
        }
      }

      commit((prev) => ({ ...prev, academics: [item, ...prev.academics] }));
      return item;
    },
    [commit, isLiveSupabase]
  );

  const saveTestMarks = React.useCallback(
    async (input: {
      groupId: string;
      title: string;
      maxMarks: number;
      scores: Record<string, number>;
      date: string;
    }): Promise<TeacherAcademicItem> => {
      const item: TeacherAcademicItem = {
        id: makeUuid(),
        groupId: input.groupId,
        type: "test_mark",
        title: input.title.trim(),
        maxMarks: input.maxMarks,
        scores: input.scores,
        content: "",
        dueDate: input.date || null,
        createdAt: new Date().toISOString(),
      };

      if (isLiveSupabase) {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const { error } = await supabase.from("homework_and_marks").insert({
          id: item.id,
          group_id: item.groupId,
          type: "test_mark",
          title: item.title,
          max_marks: item.maxMarks,
          scores: item.scores,
          content: null,
          due_date: item.dueDate,
          created_by: user?.id ?? null,
        });
        if (error) {
          throw new Error(error.message);
        }
      }

      commit((prev) => ({ ...prev, academics: [item, ...prev.academics] }));
      return item;
    },
    [commit, isLiveSupabase]
  );

  const deleteAcademicItem = React.useCallback(
    async (id: string) => {
      if (isLiveSupabase) {
        const supabase = createClient();
        const { error } = await supabase
          .from("homework_and_marks")
          .delete()
          .eq("id", id);
        if (error) {
          throw new Error(error.message);
        }
      }
      commit((prev) => ({
        ...prev,
        academics: prev.academics.filter((h) => h.id !== id),
      }));
    },
    [commit, isLiveSupabase]
  );

  const defaultToday = isLiveSupabase
    ? new Date().toISOString().slice(0, 10)
    : TODAY_ISO;

  const value = React.useMemo<TeacherDataContextValue>(
    () => ({
      isLiveSupabase,
      defaultToday,
      teacherName: state.teacherName,
      groups: state.groups,
      students: state.students,
      attendance: state.attendance,
      academics: state.academics,
      getStudentsInGroup,
      saveAttendanceBatch,
      postHomework,
      saveTestMarks,
      deleteAcademicItem,
    }),
    [
      isLiveSupabase,
      defaultToday,
      state,
      getStudentsInGroup,
      saveAttendanceBatch,
      postHomework,
      saveTestMarks,
      deleteAcademicItem,
    ]
  );

  return (
    <TeacherDataContext.Provider value={value}>
      {children}
    </TeacherDataContext.Provider>
  );
}

export function useTeacherData(): TeacherDataContextValue {
  const ctx = React.useContext(TeacherDataContext);
  if (!ctx) {
    throw new Error("useTeacherData must be used inside <TeacherDataProvider>.");
  }
  return ctx;
}
