"use client";

import * as React from "react";
import { jsPDF } from "jspdf";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Save,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/sonner";

type SingleTerm = "term1" | "term2" | "term3";
type TermKey = SingleTerm | "final";

interface StudentRow {
  id: string;
  admission_no: string | null;
  full_name: string;
  guardian_name: string | null;
  phone: string | null;
  guardian_phone: string | null;
}
interface GroupRow {
  id: string;
  name: string;
}
interface EnrollmentRow {
  student_id: string;
  group_id: string;
}
interface SubjectRow {
  id: string;
  name: string;
  code: string | null;
}
interface TestRow {
  id: string;
  group_id: string;
  title: string;
  max_marks: number | null;
  scores: Record<string, number> | null;
  due_date: string | null;
}
interface MarksheetEntry {
  subject: string;
  maxMarks: number;
  obtained: number;
}
interface MarksheetRecord {
  id: string;
  student_id: string;
  group_id: string;
  session: string;
  term: SingleTerm;
  entries: MarksheetEntry[];
  total_obtained: number;
  total_max: number;
  percentage: number;
  grade: string;
  remarks: string | null;
  updated_at: string;
}

const SINGLE_TERMS: SingleTerm[] = ["term1", "term2", "term3"];
const TERM_LABEL: Record<TermKey, string> = {
  term1: "First Term Exam",
  term2: "Second Term Exam",
  term3: "Third Term Exam",
  final: "Final Consolidated Marksheet",
};

function getGrade(pct: number): string {
  if (pct >= 91) return "A1";
  if (pct >= 81) return "A2";
  if (pct >= 71) return "B1";
  if (pct >= 61) return "B2";
  if (pct >= 51) return "C1";
  if (pct >= 41) return "C2";
  if (pct >= 33) return "D";
  return "E";
}

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace("#", "");
  if (c.length !== 6) return [79, 70, 229];
  return [
    parseInt(c.slice(0, 2), 16),
    parseInt(c.slice(2, 4), 16),
    parseInt(c.slice(4, 6), 16),
  ];
}

function assignRanks<T extends { id: string; score: number | null; pct: number }>(
  items: T[]
): Map<string, number> {
  const ranked = items
    .filter((i) => i.score !== null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.pct - a.pct);
  const map = new Map<string, number>();
  let prevScore: number | null = null;
  let prevPct = -1;
  let rank = 0;
  ranked.forEach((item, idx) => {
    if (item.score !== prevScore || item.pct !== prevPct) {
      rank = idx + 1;
      prevScore = item.score;
      prevPct = item.pct;
    }
    map.set(item.id, rank);
  });
  return map;
}

export default function MarksheetsPage() {
  const { config, terminology } = useInstituteConfig();
  const isLive = isSupabaseConfigured();

  const [loading, setLoading] = React.useState(isLive);
  const [storageReady, setStorageReady] = React.useState(true);
  const [students, setStudents] = React.useState<StudentRow[]>([]);
  const [groups, setGroups] = React.useState<GroupRow[]>([]);
  const [enrollments, setEnrollments] = React.useState<EnrollmentRow[]>([]);
  const [subjects, setSubjects] = React.useState<SubjectRow[]>([]);
  const [tests, setTests] = React.useState<TestRow[]>([]);
  const [marksheets, setMarksheets] = React.useState<MarksheetRecord[]>([]);

  // Step 1 state: Batch + Session + Term
  const [groupId, setGroupId] = React.useState("");
  const [session, setSession] = React.useState("2026–27");
  const [term, setTerm] = React.useState<TermKey>("term1");

  // Step 2 state: Selected student editor
  const [selectedStudentId, setSelectedStudentId] = React.useState<string | null>(
    null
  );
  const [rows, setRows] = React.useState<MarksheetEntry[]>([]);
  const [remarks, setRemarks] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);

  React.useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    fetch("/api/marksheets")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const gList = (data.groups ?? []) as GroupRow[];
        setStudents(data.students ?? []);
        setGroups(gList);
        setEnrollments(data.enrollments ?? []);
        setSubjects(data.subjects ?? []);
        setTests(data.tests ?? []);
        setMarksheets(
          Array.isArray(data.marksheets)
            ? (data.marksheets as MarksheetRecord[]).map((m) => ({
                ...m,
                total_obtained: Number(m.total_obtained) || 0,
                total_max: Number(m.total_max) || 0,
                percentage: Number(m.percentage) || 0,
                entries: Array.isArray(m.entries)
                  ? m.entries.map((e) => ({
                      subject: String(e.subject ?? ""),
                      maxMarks: Number(e.maxMarks) || 100,
                      obtained: Number(e.obtained) || 0,
                    }))
                  : [],
              }))
            : []
        );
        setStorageReady(data.storageReady !== false);
        if (gList.length > 0) setGroupId((prev) => prev || gList[0].id);
      })
      .catch(() => toast.error("Could not load marksheet data"))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive]);

  const selectedGroup = groups.find((g) => g.id === groupId) ?? null;

  // Students enrolled in selected batch
  const batchStudents = React.useMemo(() => {
    if (!groupId) return [];
    const enrolledIds = new Set(
      enrollments.filter((e) => e.group_id === groupId).map((e) => e.student_id)
    );
    return students.filter((s) => enrolledIds.has(s.id));
  }, [groupId, enrollments, students]);

  // Index marksheets for the selected batch + session: studentId -> term -> record
  const msIndex = React.useMemo(() => {
    const map = new Map<string, Partial<Record<SingleTerm, MarksheetRecord>>>();
    marksheets.forEach((m) => {
      if (m.group_id !== groupId || m.session !== session) return;
      const bucket = map.get(m.student_id) ?? {};
      bucket[m.term] = m;
      map.set(m.student_id, bucket);
    });
    return map;
  }, [marksheets, groupId, session]);

  // Build rows + ranks for the student list
  const studentRows = React.useMemo(() => {
    const base = batchStudents.map((student) => {
      const saved = msIndex.get(student.id) ?? {};
      const hasT1 = Boolean(saved.term1);
      const hasT2 = Boolean(saved.term2);
      const hasT3 = Boolean(saved.term3);
      const allThreeDone = hasT1 && hasT2 && hasT3;

      if (term === "final") {
        if (allThreeDone) {
          const total =
            (saved.term1?.total_obtained ?? 0) +
            (saved.term2?.total_obtained ?? 0) +
            (saved.term3?.total_obtained ?? 0);
          const max =
            (saved.term1?.total_max ?? 0) +
            (saved.term2?.total_max ?? 0) +
            (saved.term3?.total_max ?? 0);
          const pct = max > 0 ? Math.round((total / max) * 1000) / 10 : 0;
          return {
            student,
            saved,
            hasT1,
            hasT2,
            hasT3,
            ready: true,
            total,
            max,
            pct,
            grade: getGrade(pct),
          };
        }
        return {
          student,
          saved,
          hasT1,
          hasT2,
          hasT3,
          ready: false,
          total: null as number | null,
          max: 0,
          pct: 0,
          grade: "—",
        };
      }

      const rec = saved[term];
      return {
        student,
        saved,
        hasT1,
        hasT2,
        hasT3,
        ready: Boolean(rec),
        total: rec ? rec.total_obtained : null,
        max: rec ? rec.total_max : 0,
        pct: rec ? rec.percentage : 0,
        grade: rec ? rec.grade : "—",
      };
    });

    const rankMap = assignRanks(
      base.map((r) => ({ id: r.student.id, score: r.total, pct: r.pct }))
    );

    return base
      .map((r) => ({ ...r, rank: rankMap.get(r.student.id) ?? null }))
      .sort((a, b) => {
        if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
        if (a.rank !== null) return -1;
        if (b.rank !== null) return 1;
        return a.student.full_name.localeCompare(b.student.full_name);
      });
  }, [batchStudents, msIndex, term]);

  const savedCount = studentRows.filter((r) => r.ready).length;
  const selectedStudent =
    batchStudents.find((s) => s.id === selectedStudentId) ?? null;
  const selectedRecord =
    selectedStudent && term !== "final"
      ? msIndex.get(selectedStudent.id)?.[term] ?? null
      : null;
  const selectedRank =
    selectedStudent
      ? studentRows.find((r) => r.student.id === selectedStudent.id)?.rank ?? null
      : null;

  // Open Step 2 for a student
  const openStudent = (student: StudentRow) => {
    setSelectedStudentId(student.id);
    if (term === "final") {
      setRows([]);
      setRemarks("");
      return;
    }

    const existing = msIndex.get(student.id)?.[term];
    if (existing) {
      setRows(
        existing.entries.length > 0
          ? existing.entries.map((e) => ({ ...e }))
          : [{ subject: "Mathematics", maxMarks: 100, obtained: 0 }]
      );
      setRemarks(existing.remarks ?? "");
      return;
    }

    // New marksheet: pre-fill from subjects & any matching saved test scores
    const termIdx = term === "term1" ? 0 : term === "term2" ? 1 : 2;
    const groupTests = tests.filter((t) => t.group_id === groupId);
    const baseSubjects =
      subjects.length > 0
        ? subjects.map((s) => s.name)
        : groupTests.length > 0
        ? Array.from(new Set(groupTests.map((t) => t.title)))
        : ["Mathematics", "Science", "English"];

    setRows(
      baseSubjects.map((subjName) => {
        const matched = groupTests.filter((t) =>
          t.title.toLowerCase().includes(subjName.toLowerCase())
        );
        const testItem = matched[termIdx];
        return {
          subject: subjName,
          maxMarks: Number(testItem?.max_marks ?? matched[0]?.max_marks ?? 100),
          obtained: testItem?.scores ? Number(testItem.scores[student.id] ?? 0) : 0,
        };
      })
    );
    setRemarks("");
  };

  // Auto-calculated Final consolidated subject rows for the selected student
  const finalConsolidated = React.useMemo(() => {
    if (!selectedStudent || term !== "final") return null;
    const saved = msIndex.get(selectedStudent.id) ?? {};
    const t1 = saved.term1;
    const t2 = saved.term2;
    const t3 = saved.term3;
    if (!t1 || !t2 || !t3) return null;

    const subjectMap = new Map<
      string,
      {
        subject: string;
        term1: number;
        term2: number;
        term3: number;
        max: number;
      }
    >();

    const merge = (rec: MarksheetRecord, key: "term1" | "term2" | "term3") => {
      rec.entries.forEach((e) => {
        const k = e.subject.trim().toLowerCase();
        const cur = subjectMap.get(k) ?? {
          subject: e.subject.trim(),
          term1: 0,
          term2: 0,
          term3: 0,
          max: 0,
        };
        cur[key] += Number(e.obtained) || 0;
        cur.max += Number(e.maxMarks) || 0;
        subjectMap.set(k, cur);
      });
    };
    merge(t1, "term1");
    merge(t2, "term2");
    merge(t3, "term3");

    const entries = Array.from(subjectMap.values()).map((e) => {
      const obtained = e.term1 + e.term2 + e.term3;
      const pct = e.max > 0 ? Math.round((obtained / e.max) * 1000) / 10 : 0;
      return { ...e, obtained, pct, grade: getGrade(pct) };
    });

    const totalObtained = entries.reduce((s, e) => s + e.obtained, 0);
    const totalMax = entries.reduce((s, e) => s + e.max, 0);
    const overallPct =
      totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    const passed =
      overallPct >= 33 && entries.every((e) => e.pct >= 33 || e.max === 0);

    return {
      entries,
      totalObtained,
      totalMax,
      overallPct,
      overallGrade: getGrade(overallPct),
      status: passed ? "PASS" : "NEEDS IMPROVEMENT",
    };
  }, [selectedStudent, term, msIndex]);

  // Live computed totals for single-term editor
  const singleComputed = React.useMemo(() => {
    const entries = rows.map((r) => {
      const pct =
        r.maxMarks > 0 ? Math.round((r.obtained / r.maxMarks) * 1000) / 10 : 0;
      return { ...r, pct, grade: getGrade(pct) };
    });
    const totalObtained = entries.reduce((s, e) => s + e.obtained, 0);
    const totalMax = entries.reduce((s, e) => s + e.maxMarks, 0);
    const overallPct =
      totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    const passed =
      overallPct >= 33 && entries.every((e) => e.pct >= 33 || e.maxMarks === 0);
    return {
      entries,
      totalObtained,
      totalMax,
      overallPct,
      overallGrade: getGrade(overallPct),
      status: passed ? "PASS" : "NEEDS IMPROVEMENT",
    };
  }, [rows]);

  const updateRow = (index: number, patch: Partial<MarksheetEntry>) => {
    setRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, ...patch } : r))
    );
  };

  const handleSave = async () => {
    if (!selectedStudent || !groupId || term === "final") return;
    const validEntries = rows.filter((r) => r.subject.trim().length > 0);
    if (validEntries.length === 0) {
      toast.error("Add at least one subject before saving");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/marksheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudent.id,
          groupId,
          session,
          term,
          entries: validEntries,
          remarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save marksheet");
        return;
      }

      const savedMs = data.marksheet as MarksheetRecord;
      const normalized: MarksheetRecord = {
        ...savedMs,
        total_obtained: Number(savedMs.total_obtained) || 0,
        total_max: Number(savedMs.total_max) || 0,
        percentage: Number(savedMs.percentage) || 0,
        entries: Array.isArray(savedMs.entries)
          ? savedMs.entries.map((e) => ({
              subject: String(e.subject ?? ""),
              maxMarks: Number(e.maxMarks) || 100,
              obtained: Number(e.obtained) || 0,
            }))
          : [],
      };

      setMarksheets((prev) => {
        const filtered = prev.filter(
          (m) =>
            !(
              m.student_id === normalized.student_id &&
              m.group_id === normalized.group_id &&
              m.session === normalized.session &&
              m.term === normalized.term
            )
        );
        return [...filtered, normalized];
      });
      setStorageReady(true);
      toast.success(
        selectedRecord
          ? `Updated ${TERM_LABEL[term]} for ${selectedStudent.full_name}`
          : `Saved ${TERM_LABEL[term]} for ${selectedStudent.full_name}`
      );
      setSelectedStudentId(null);
    } catch {
      toast.error("Network error while saving marksheet");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!selectedStudent) return;
    if (term === "final" && !finalConsolidated) return;

    setExporting(true);
    try {
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const [r, g, b] = hexToRgb(config.brandColor || "#4F46E5");

      doc.setDrawColor(r, g, b);
      doc.setLineWidth(0.8);
      doc.rect(10, 10, 190, 277);
      doc.setLineWidth(0.2);
      doc.rect(12, 12, 186, 273);

      doc.setFillColor(r, g, b);
      doc.rect(12, 12, 186, 28, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.text(config.name.toUpperCase(), 105, 24, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`${TERM_LABEL[term]}  •  Session ${session}`, 105, 32, {
        align: "center",
      });

      doc.setTextColor(24, 24, 27);
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("Student Name:", 20, 52);
      doc.setFont("helvetica", "normal");
      doc.text(selectedStudent.full_name, 52, 52);

      doc.setFont("helvetica", "bold");
      doc.text("Admission No:", 128, 52);
      doc.setFont("helvetica", "normal");
      doc.text(selectedStudent.admission_no || "—", 158, 52);

      doc.setFont("helvetica", "bold");
      doc.text(`${terminology.batch}:`, 20, 60);
      doc.setFont("helvetica", "normal");
      doc.text(selectedGroup?.name || "—", 52, 60);

      doc.setFont("helvetica", "bold");
      doc.text("Rank:", 128, 60);
      doc.setFont("helvetica", "normal");
      doc.text(selectedRank ? `#${selectedRank}` : "—", 158, 60);

      let y = 74;
      doc.setFillColor(244, 244, 245);
      doc.rect(18, y - 6, 174, 9, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text("Subject", 22, y);
      if (term === "final") {
        doc.text("T1", 92, y, { align: "right" });
        doc.text("T2", 108, y, { align: "right" });
        doc.text("T3", 124, y, { align: "right" });
        doc.text("Total", 145, y, { align: "right" });
      } else {
        doc.text("Max Marks", 112, y, { align: "right" });
        doc.text("Obtained", 142, y, { align: "right" });
      }
      doc.text("%", 164, y, { align: "right" });
      doc.text("Grade", 186, y, { align: "right" });

      y += 9;
      doc.setFont("helvetica", "normal");

      const entries =
        term === "final" ? finalConsolidated!.entries : singleComputed.entries;
      entries.forEach((entry) => {
        doc.text(entry.subject || "—", 22, y);
        if (term === "final") {
          const fe = entry as NonNullable<typeof finalConsolidated>["entries"][number];
          doc.text(String(fe.term1), 92, y, { align: "right" });
          doc.text(String(fe.term2), 108, y, { align: "right" });
          doc.text(String(fe.term3), 124, y, { align: "right" });
          doc.text(`${fe.obtained}/${fe.max}`, 145, y, { align: "right" });
        } else {
          const se = entry as (typeof singleComputed)["entries"][number];
          doc.text(String(se.maxMarks), 112, y, { align: "right" });
          doc.text(String(se.obtained), 142, y, { align: "right" });
        }
        doc.text(`${entry.pct}%`, 164, y, { align: "right" });
        doc.text(entry.grade, 186, y, { align: "right" });
        doc.setDrawColor(228, 228, 231);
        doc.line(18, y + 3, 192, y + 3);
        y += 9;
      });

      const summary = term === "final" ? finalConsolidated! : singleComputed;
      y += 6;
      doc.setFillColor(244, 244, 245);
      doc.rect(18, y, 174, 18, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text(`Total: ${summary.totalObtained} / ${summary.totalMax}`, 24, y + 11);
      doc.text(`Percentage: ${summary.overallPct}%`, 84, y + 11);
      doc.text(`Grade: ${summary.overallGrade}`, 132, y + 11);
      doc.text(summary.status, 186, y + 11, { align: "right" });

      if (term !== "final" && remarks.trim()) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.text(`Remarks: ${remarks.trim()}`, 20, y + 30);
      }

      const sigY = 258;
      doc.setDrawColor(113, 113, 122);
      doc.line(22, sigY, 68, sigY);
      doc.line(82, sigY, 128, sigY);
      doc.line(142, sigY, 188, sigY);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text("Class Teacher", 45, sigY + 6, { align: "center" });
      doc.text("Parent / Guardian", 105, sigY + 6, { align: "center" });
      doc.text("Principal / Director", 165, sigY + 6, { align: "center" });

      const safe = selectedStudent.full_name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      doc.save(`marksheet-${term}-${safe}.pdf`);
      toast.success("Marksheet PDF downloaded");
    } finally {
      setExporting(false);
    }
  };

  const previewSummary = term === "final" ? finalConsolidated : singleComputed;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marksheet Generator"
        description={
          selectedStudent
            ? `${selectedStudent.full_name} • ${selectedGroup?.name || ""} • ${TERM_LABEL[term]}`
            : `Select a ${terminology.batch.toLowerCase()} and exam term to manage student marksheets and auto-ranked final results.`
        }
        actions={
          selectedStudent ? (
            <div className="flex flex-wrap gap-2 print:hidden">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedStudentId(null)}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to List
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={term === "final" && !finalConsolidated}
                onClick={() => window.print()}
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={exporting || (term === "final" && !finalConsolidated)}
                onClick={handleDownloadPdf}
              >
                {exporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                PDF
              </Button>
              {term !== "final" && (
                <Button size="sm" disabled={saving} onClick={handleSave}>
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save &amp; Back to List
                </Button>
              )}
            </div>
          ) : undefined
        }
      />

      {!storageReady && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 print:hidden">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            To save and rank marksheets in Supabase, run{" "}
            <code className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono">
              supabase/migrations/010_marksheets.sql
            </code>{" "}
            in your Supabase SQL Editor, then refresh this page.
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : !selectedStudent ? (
        /* ═══ STEP 1: Select Batch & Exam Term → Ranked Student List ═══ */
        <div className="space-y-5">
          <Card>
            <CardContent className="pt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>{terminology.batch}</Label>
                  <Select value={groupId} onValueChange={setGroupId}>
                    <SelectTrigger>
                      <SelectValue placeholder={`Select ${terminology.batch.toLowerCase()}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {groups.map((g) => (
                        <SelectItem key={g.id} value={g.id}>
                          {g.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Academic Session</Label>
                  <Select value={session} onValueChange={setSession}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2025–26">2025–26</SelectItem>
                      <SelectItem value="2026–27">2026–27</SelectItem>
                      <SelectItem value="2027–28">2027–28</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                  <Label>Progress</Label>
                  <div className="flex h-10 items-center gap-3 rounded-md border border-border bg-muted/40 px-3 text-xs tabular-nums">
                    <span className="font-semibold text-foreground">
                      {batchStudents.length} {terminology.students}
                    </span>
                    <span className="text-muted-foreground">•</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      {savedCount} {term === "final" ? "Complete (3/3)" : "Saved"}
                    </span>
                    <span className="text-muted-foreground">•</span>
                    <span className="text-muted-foreground">
                      {Math.max(0, batchStudents.length - savedCount)} Pending
                    </span>
                  </div>
                </div>
              </div>

              <Tabs value={term} onValueChange={(v) => setTerm(v as TermKey)}>
                <TabsList className="flex-wrap h-auto">
                  <TabsTrigger value="term1">1st Exam</TabsTrigger>
                  <TabsTrigger value="term2">2nd Exam</TabsTrigger>
                  <TabsTrigger value="term3">3rd Exam</TabsTrigger>
                  <TabsTrigger value="final" className="gap-1.5">
                    <Trophy className="h-3.5 w-3.5" />
                    Final Marksheet (Auto Rank)
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center justify-between gap-2">
                <span>
                  {selectedGroup ? `${selectedGroup.name} — ` : ""}
                  {TERM_LABEL[term]}
                </span>
                {term === "final" && (
                  <span className="text-[11px] font-normal text-muted-foreground">
                    Auto-calculated &amp; ranked when all 3 exams are saved
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {!groupId ? (
                <div className="p-8">
                  <EmptyState
                    icon={Users}
                    title={`Select a ${terminology.batch.toLowerCase()}`}
                    description={`Choose a ${terminology.batch.toLowerCase()} above to see its enrolled students.`}
                  />
                </div>
              ) : batchStudents.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon={Users}
                    title={`No ${terminology.students.toLowerCase()} in this ${terminology.batch.toLowerCase()}`}
                    description="Enroll students into this batch first to generate marksheets."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-y border-border bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 px-4 text-left w-16">Rank</th>
                        <th className="py-2.5 px-4 text-left">{terminology.student}</th>
                        {term === "final" && (
                          <th className="py-2.5 px-4 text-center">Exams</th>
                        )}
                        <th className="py-2.5 px-4 text-right">Marks</th>
                        <th className="py-2.5 px-4 text-right">% / Grade</th>
                        <th className="py-2.5 px-4 text-center">Status</th>
                        <th className="py-2.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {studentRows.map((row) => {
                        const { student, rank, ready, total, max, pct, grade } = row;
                        return (
                          <tr
                            key={student.id}
                            className="hover:bg-muted/40 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono tabular-nums">
                              {rank !== null ? (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "font-bold text-[11px]",
                                    rank === 1 &&
                                      "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
                                    rank === 2 &&
                                      "border-slate-400/50 bg-slate-500/15 text-slate-700 dark:text-slate-200",
                                    rank === 3 &&
                                      "border-orange-500/40 bg-orange-500/15 text-orange-700 dark:text-orange-300"
                                  )}
                                >
                                  #{rank}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-foreground">
                                {student.full_name}
                              </div>
                              <div className="text-[11px] font-mono text-muted-foreground">
                                {student.admission_no || "—"}
                              </div>
                            </td>
                            {term === "final" && (
                              <td className="py-3 px-4">
                                <div className="flex items-center justify-center gap-1">
                                  {SINGLE_TERMS.map((tk, idx) => {
                                    const done = Boolean(row.saved[tk]);
                                    return (
                                      <span
                                        key={tk}
                                        className={cn(
                                          "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                                          done
                                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                            : "bg-muted text-muted-foreground"
                                        )}
                                      >
                                        T{idx + 1}
                                      </span>
                                    );
                                  })}
                                </div>
                              </td>
                            )}
                            <td className="py-3 px-4 text-right tabular-nums font-medium">
                              {total !== null ? `${total} / ${max}` : "—"}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums">
                              {ready ? (
                                <span>
                                  <span className="font-semibold">{pct}%</span>
                                  <span className="text-muted-foreground"> • {grade}</span>
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              {ready ? (
                                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15 gap-1">
                                  <CheckCircle2 className="h-3 w-3" />
                                  {term === "final" ? "Ready" : "Saved"}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-muted-foreground">
                                  {term === "final" ? "Incomplete" : "Pending"}
                                </Badge>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <Button
                                size="sm"
                                variant={ready ? "outline" : "default"}
                                disabled={term === "final" && !ready}
                                onClick={() => openStudent(student)}
                                className="h-8 text-xs"
                              >
                                {term === "final" ? (
                                  <>
                                    <Award className="h-3.5 w-3.5" />
                                    View
                                  </>
                                ) : ready ? (
                                  <>
                                    <Pencil className="h-3.5 w-3.5" />
                                    Edit
                                  </>
                                ) : (
                                  <>
                                    <Plus className="h-3.5 w-3.5" />
                                    Generate
                                  </>
                                )}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        /* ═══ STEP 2: Marksheet Editor / Preview ═══ */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {term !== "final" && (
            <Card className="lg:col-span-5 print:hidden">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center justify-between gap-2">
                  <span>{selectedRecord ? "Edit Saved Marks" : "Enter Marks"}</span>
                  {selectedRecord && (
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15 text-[10px]">
                      Saved
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ms-remarks">Remarks (optional)</Label>
                  <Input
                    id="ms-remarks"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g., Excellent progress"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Subject Marks</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setRows((prev) => [
                          ...prev,
                          { subject: "", maxMarks: 100, obtained: 0 },
                        ])
                      }
                      className="h-7 text-xs"
                    >
                      <Plus className="h-3 w-3" />
                      Add Subject
                    </Button>
                  </div>

                  <div className="grid grid-cols-12 gap-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <div className="col-span-6">Subject</div>
                    <div className="col-span-2 text-right">Max</div>
                    <div className="col-span-3 text-right">Obtained</div>
                    <div className="col-span-1" />
                  </div>

                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    {rows.map((r, i) => (
                      <div key={i} className="grid grid-cols-12 items-center gap-2">
                        <Input
                          value={r.subject}
                          onChange={(e) => updateRow(i, { subject: e.target.value })}
                          placeholder="Subject"
                          className="col-span-6 h-8 text-xs"
                        />
                        <Input
                          type="number"
                          min={1}
                          value={r.maxMarks}
                          onChange={(e) =>
                            updateRow(i, {
                              maxMarks: Math.max(1, Number(e.target.value) || 100),
                            })
                          }
                          className="col-span-2 h-8 text-xs text-right tabular-nums"
                        />
                        <Input
                          type="number"
                          min={0}
                          max={r.maxMarks}
                          value={r.obtained}
                          onChange={(e) =>
                            updateRow(i, {
                              obtained: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="col-span-3 h-8 text-xs text-right tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="col-span-1 inline-flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:bg-red-500/10 hover:text-destructive cursor-pointer touch-manipulation"
                          aria-label="Remove subject"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* White-Label Live Marksheet Preview */}
          <div className={term === "final" ? "lg:col-span-12 max-w-4xl mx-auto w-full" : "lg:col-span-7"}>
            <div
              id="marksheet-print-area"
              className="rounded-xl border-2 bg-white text-zinc-950 p-5 sm:p-7 shadow-sm space-y-5"
              style={{ borderColor: config.brandColor }}
            >
              <div
                className="rounded-lg px-4 py-4 text-center text-white"
                style={{ backgroundColor: config.brandColor }}
              >
                <div className="text-lg sm:text-xl font-bold tracking-wide uppercase">
                  {config.name}
                </div>
                <div className="mt-1 text-xs uppercase tracking-widest opacity-90">
                  {TERM_LABEL[term]} • Session {session}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
                <div>
                  <span className="text-zinc-500">Student: </span>
                  <span className="font-semibold">{selectedStudent.full_name}</span>
                </div>
                <div>
                  <span className="text-zinc-500">Admission No: </span>
                  <span className="font-mono font-semibold">
                    {selectedStudent.admission_no || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500">{terminology.batch}: </span>
                  <span className="font-semibold">{selectedGroup?.name || "—"}</span>
                </div>
                <div>
                  <span className="text-zinc-500">Rank: </span>
                  <span className="font-bold">
                    {selectedRank ? `#${selectedRank}` : "—"}
                  </span>
                </div>
              </div>

              {term === "final" && !finalConsolidated ? (
                <div className="py-10 text-center text-xs text-zinc-500">
                  All 3 term marksheets (1st, 2nd, 3rd) must be saved to auto-calculate
                  the Final Marksheet.
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="border-y border-zinc-300 bg-zinc-100 text-[11px] uppercase tracking-wider text-zinc-600">
                          <th className="py-2 px-2.5 text-left">Subject</th>
                          {term === "final" ? (
                            <>
                              <th className="py-2 px-2 text-right">T1</th>
                              <th className="py-2 px-2 text-right">T2</th>
                              <th className="py-2 px-2 text-right">T3</th>
                              <th className="py-2 px-2 text-right">Total</th>
                            </>
                          ) : (
                            <>
                              <th className="py-2 px-2 text-right">Max</th>
                              <th className="py-2 px-2 text-right">Obtained</th>
                            </>
                          )}
                          <th className="py-2 px-2 text-right">%</th>
                          <th className="py-2 px-2.5 text-right">Grade</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 tabular-nums">
                        {(term === "final"
                          ? finalConsolidated!.entries
                          : singleComputed.entries
                        ).map((entry, idx) => (
                          <tr key={idx}>
                            <td className="py-2 px-2.5 font-medium text-zinc-900">
                              {entry.subject || "—"}
                            </td>
                            {term === "final" ? (
                              (() => {
                                const fe = entry as NonNullable<
                                  typeof finalConsolidated
                                >["entries"][number];
                                return (
                                  <>
                                    <td className="py-2 px-2 text-right">{fe.term1}</td>
                                    <td className="py-2 px-2 text-right">{fe.term2}</td>
                                    <td className="py-2 px-2 text-right">{fe.term3}</td>
                                    <td className="py-2 px-2 text-right font-semibold">
                                      {fe.obtained}/{fe.max}
                                    </td>
                                  </>
                                );
                              })()
                            ) : (
                              (() => {
                                const se = entry as (typeof singleComputed)["entries"][number];
                                return (
                                  <>
                                    <td className="py-2 px-2 text-right">
                                      {se.maxMarks}
                                    </td>
                                    <td className="py-2 px-2 text-right font-semibold">
                                      {se.obtained}
                                    </td>
                                  </>
                                );
                              })()
                            )}
                            <td className="py-2 px-2 text-right">{entry.pct}%</td>
                            <td className="py-2 px-2.5 text-right font-bold">
                              {entry.grade}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {previewSummary && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs">
                      <div className="tabular-nums">
                        <span className="text-zinc-500">Grand Total: </span>
                        <span className="font-bold text-zinc-950">
                          {previewSummary.totalObtained} / {previewSummary.totalMax}
                        </span>
                      </div>
                      <div className="tabular-nums">
                        <span className="text-zinc-500">Percentage: </span>
                        <span className="font-bold text-zinc-950">
                          {previewSummary.overallPct}%
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Grade: </span>
                        <span className="font-bold text-zinc-950">
                          {previewSummary.overallGrade}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                          previewSummary.status === "PASS"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        )}
                      >
                        <Award className="h-3 w-3" />
                        {previewSummary.status}
                      </span>
                    </div>
                  )}

                  {term !== "final" && remarks.trim() && (
                    <div className="text-xs text-zinc-700">
                      <span className="font-semibold">Remarks: </span>
                      {remarks}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-4 pt-10 text-center text-[11px] text-zinc-500">
                    <div className="border-t border-zinc-400 pt-1.5">Class Teacher</div>
                    <div className="border-t border-zinc-400 pt-1.5">
                      Parent / Guardian
                    </div>
                    <div className="border-t border-zinc-400 pt-1.5">
                      Principal / Director
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body * {
            visibility: hidden !important;
          }
          #marksheet-print-area,
          #marksheet-print-area * {
            visibility: visible !important;
          }
          #marksheet-print-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            box-shadow: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>
    </div>
  );
}
