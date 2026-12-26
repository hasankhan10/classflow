"use client";

import * as React from "react";
import { jsPDF } from "jspdf";
import {
  Award,
  Download,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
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
import { toast } from "@/components/ui/sonner";

type TermKey = "term1" | "term2" | "term3" | "final";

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

interface MarkEntry {
  subject: string;
  maxMarks: number;
  term1: number;
  term2: number;
  term3: number;
}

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

export default function MarksheetsPage() {
  const { config, terminology } = useInstituteConfig();
  const isLive = isSupabaseConfigured();

  const [loading, setLoading] = React.useState(isLive);
  const [students, setStudents] = React.useState<StudentRow[]>([]);
  const [groups, setGroups] = React.useState<GroupRow[]>([]);
  const [enrollments, setEnrollments] = React.useState<EnrollmentRow[]>([]);
  const [subjects, setSubjects] = React.useState<SubjectRow[]>([]);
  const [tests, setTests] = React.useState<TestRow[]>([]);

  const [term, setTerm] = React.useState<TermKey>("term1");
  const [session, setSession] = React.useState("2026–27");
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [selectedStudentId, setSelectedStudentId] = React.useState("");
  const [remarks, setRemarks] = React.useState("");
  const [rows, setRows] = React.useState<MarkEntry[]>([]);
  const [exporting, setExporting] = React.useState(false);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    fetch("/api/marksheets")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setStudents(data.students ?? []);
        setGroups(data.groups ?? []);
        setEnrollments(data.enrollments ?? []);
        const subjList = (data.subjects ?? []) as SubjectRow[];
        setSubjects(subjList);
        setTests(data.tests ?? []);
        if (subjList.length > 0) {
          setRows(
            subjList.map((s) => ({
              subject: s.name,
              maxMarks: 100,
              term1: 0,
              term2: 0,
              term3: 0,
            }))
          );
        } else {
          setRows([
            { subject: "Mathematics", maxMarks: 100, term1: 0, term2: 0, term3: 0 },
            { subject: "Science", maxMarks: 100, term1: 0, term2: 0, term3: 0 },
            { subject: "English", maxMarks: 100, term1: 0, term2: 0, term3: 0 },
          ]);
        }
      })
      .catch(() => toast.error("Could not load marksheet data"))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive]);

  const groupMap = React.useMemo(
    () => new Map(groups.map((g) => [g.id, g.name])),
    [groups]
  );

  // Type-to-search only (never dumps full student list)
  const q = debouncedQuery.trim().toLowerCase();
  const matchingStudents = React.useMemo(() => {
    if (!q) return [];
    return students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        (s.admission_no ?? "").toLowerCase().includes(q) ||
        (s.phone ?? "").toLowerCase().includes(q)
    );
  }, [students, q]);

  const selectedStudent =
    students.find((s) => s.id === selectedStudentId) ?? null;

  const studentBatchNames = React.useMemo(() => {
    if (!selectedStudent) return "—";
    const ids = enrollments
      .filter((e) => e.student_id === selectedStudent.id)
      .map((e) => groupMap.get(e.group_id))
      .filter(Boolean);
    return ids.join(", ") || "—";
  }, [selectedStudent, enrollments, groupMap]);

  // Pre-fill matching scores from saved tests when selecting a student
  const handleSelectStudent = (s: StudentRow) => {
    setSelectedStudentId(s.id);
    setQuery("");
    setDebouncedQuery("");

    const studentGroupIds = new Set(
      enrollments.filter((e) => e.student_id === s.id).map((e) => e.group_id)
    );
    const studentTests = tests.filter((t) => studentGroupIds.has(t.group_id));
    if (studentTests.length === 0) return;

    const baseSubjects =
      subjects.length > 0
        ? subjects.map((subj) => subj.name)
        : Array.from(new Set(studentTests.map((t) => t.title)));

    setRows(
      baseSubjects.map((subjName) => {
        const matched = studentTests.filter((t) =>
          t.title.toLowerCase().includes(subjName.toLowerCase())
        );
        const pickScore = (idx: number) => {
          const item = matched[idx];
          if (!item?.scores) return 0;
          return Number(item.scores[s.id] ?? 0);
        };
        return {
          subject: subjName,
          maxMarks: Number(matched[0]?.max_marks ?? 100),
          term1: pickScore(0),
          term2: pickScore(1),
          term3: pickScore(2),
        };
      })
    );
  };

  const updateRow = (index: number, patch: Partial<MarkEntry>) => {
    setRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, ...patch } : r))
    );
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      { subject: "", maxMarks: 100, term1: 0, term2: 0, term3: 0 },
    ]);
  };

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const computed = React.useMemo(() => {
    const entries = rows.map((r) => {
      const obtained =
        term === "term1"
          ? r.term1
          : term === "term2"
          ? r.term2
          : term === "term3"
          ? r.term3
          : r.term1 + r.term2 + r.term3;
      const max = term === "final" ? r.maxMarks * 3 : r.maxMarks;
      const pct = max > 0 ? Math.round((obtained / max) * 1000) / 10 : 0;
      return { ...r, obtained, max, pct, grade: getGrade(pct) };
    });
    const totalObtained = entries.reduce((s, e) => s + e.obtained, 0);
    const totalMax = entries.reduce((s, e) => s + e.max, 0);
    const overallPct =
      totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    const passed = overallPct >= 33 && entries.every((e) => e.pct >= 33 || e.max === 0);
    return {
      entries,
      totalObtained,
      totalMax,
      overallPct,
      overallGrade: getGrade(overallPct),
      status: passed ? "PASS" : "NEEDS IMPROVEMENT",
    };
  }, [rows, term]);

  const handleDownloadPdf = () => {
    if (!selectedStudent) return;
    setExporting(true);
    try {
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const [r, g, b] = hexToRgb(config.brandColor || "#4F46E5");

      // White-label border
      doc.setDrawColor(r, g, b);
      doc.setLineWidth(0.8);
      doc.rect(10, 10, 190, 277);
      doc.setLineWidth(0.2);
      doc.rect(12, 12, 186, 273);

      // Header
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

      // Student metadata
      doc.setTextColor(24, 24, 27);
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text(`Student Name:`, 20, 52);
      doc.setFont("helvetica", "normal");
      doc.text(selectedStudent.full_name, 52, 52);

      doc.setFont("helvetica", "bold");
      doc.text(`Admission No:`, 128, 52);
      doc.setFont("helvetica", "normal");
      doc.text(selectedStudent.admission_no || "—", 158, 52);

      doc.setFont("helvetica", "bold");
      doc.text(`${terminology.batch}:`, 20, 60);
      doc.setFont("helvetica", "normal");
      doc.text(studentBatchNames, 52, 60);

      doc.setFont("helvetica", "bold");
      doc.text(`Guardian:`, 128, 60);
      doc.setFont("helvetica", "normal");
      doc.text(selectedStudent.guardian_name || "—", 158, 60);

      // Table header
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
      computed.entries.forEach((entry) => {
        doc.text(entry.subject || "—", 22, y);
        if (term === "final") {
          doc.text(String(entry.term1), 92, y, { align: "right" });
          doc.text(String(entry.term2), 108, y, { align: "right" });
          doc.text(String(entry.term3), 124, y, { align: "right" });
          doc.text(`${entry.obtained}/${entry.max}`, 145, y, { align: "right" });
        } else {
          doc.text(String(entry.max), 112, y, { align: "right" });
          doc.text(String(entry.obtained), 142, y, { align: "right" });
        }
        doc.text(`${entry.pct}%`, 164, y, { align: "right" });
        doc.text(entry.grade, 186, y, { align: "right" });
        doc.setDrawColor(228, 228, 231);
        doc.line(18, y + 3, 192, y + 3);
        y += 9;
      });

      // Summary box
      y += 6;
      doc.setFillColor(244, 244, 245);
      doc.rect(18, y, 174, 18, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text(
        `Total: ${computed.totalObtained} / ${computed.totalMax}`,
        24,
        y + 11
      );
      doc.text(`Percentage: ${computed.overallPct}%`, 88, y + 11);
      doc.text(`Grade: ${computed.overallGrade}`, 136, y + 11);
      doc.text(computed.status, 186, y + 11, { align: "right" });

      if (remarks.trim()) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.text(`Remarks: ${remarks.trim()}`, 20, y + 30);
      }

      // Signature footer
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marksheet Generator"
        description="White-label Indian exam marksheets supporting First Term, Second Term, Third Term, and Final Consolidated reports."
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button
              variant="outline"
              size="sm"
              disabled={!selectedStudent}
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </Button>
            <Button
              size="sm"
              disabled={!selectedStudent || exporting}
              onClick={handleDownloadPdf}
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Download PDF
            </Button>
          </div>
        }
      />

      <Tabs
        value={term}
        onValueChange={(v) => setTerm(v as TermKey)}
        className="print:hidden"
      >
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="term1">1st Exam</TabsTrigger>
          <TabsTrigger value="term2">2nd Exam</TabsTrigger>
          <TabsTrigger value="term3">3rd Exam</TabsTrigger>
          <TabsTrigger value="final">Final Marksheet</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 lg:col-span-5 rounded-xl" />
          <Skeleton className="h-96 lg:col-span-7 rounded-xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Student Picker & Marks Editor */}
          <Card className="lg:col-span-5 print:hidden">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Student &amp; Marks Entry</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ms-search">Search {terminology.student}</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="ms-search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Type name, ID, or phone..."
                    className="pl-9"
                  />
                </div>
                {q.length > 0 && (
                  <div className="max-h-44 overflow-y-auto rounded-md border border-border bg-surface divide-y divide-border/70">
                    {matchingStudents.length === 0 ? (
                      <div className="px-3 py-3 text-center text-xs text-muted-foreground">
                        No matching students found.
                      </div>
                    ) : (
                      matchingStudents.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handleSelectStudent(s)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-muted cursor-pointer touch-manipulation"
                        >
                          <span className="truncate font-medium text-foreground">
                            {s.full_name}
                          </span>
                          <Badge variant="outline" className="font-mono text-[10px] shrink-0">
                            {s.admission_no || "—"}
                          </Badge>
                        </button>
                      ))
                    )}
                  </div>
                )}
                {selectedStudent && (
                  <div className="flex items-center justify-between rounded-md border border-brand/25 bg-brand-soft/50 px-3 py-2 text-xs">
                    <span className="font-semibold text-foreground truncate">
                      {selectedStudent.full_name}
                    </span>
                    <span className="text-[11px] text-muted-foreground truncate ml-2">
                      {studentBatchNames}
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                <div className="space-y-1.5">
                  <Label htmlFor="ms-remarks">Remarks</Label>
                  <Input
                    id="ms-remarks"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g., Excellent progress"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Subject Marks</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addRow} className="h-7 text-xs">
                    <Plus className="h-3 w-3" />
                    Add Subject
                  </Button>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {rows.map((r, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-border p-2.5 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <Input
                          value={r.subject}
                          onChange={(e) => updateRow(i, { subject: e.target.value })}
                          placeholder="Subject name"
                          className="h-8 text-xs flex-1"
                        />
                        <Input
                          type="number"
                          min={1}
                          value={r.maxMarks}
                          onChange={(e) =>
                            updateRow(i, { maxMarks: Math.max(1, Number(e.target.value) || 100) })
                          }
                          className="h-8 w-16 text-xs tabular-nums"
                          title="Max Marks per term"
                        />
                        <button
                          type="button"
                          onClick={() => removeRow(i)}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-red-500/10 hover:text-destructive cursor-pointer touch-manipulation"
                          aria-label="Remove subject"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(["term1", "term2", "term3"] as const).map((tk, idx) => (
                          <div key={tk} className="space-y-0.5">
                            <span className="text-[10px] text-muted-foreground">
                              Exam {idx + 1}
                            </span>
                            <Input
                              type="number"
                              min={0}
                              max={r.maxMarks}
                              value={r[tk]}
                              onChange={(e) =>
                                updateRow(i, { [tk]: Number(e.target.value) || 0 })
                              }
                              className="h-8 text-xs tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Right: White-Label Live Marksheet Preview */}
          <div className="lg:col-span-7">
            <div
              id="marksheet-print-area"
              className="rounded-xl border-2 bg-white text-zinc-950 p-5 sm:p-7 shadow-sm space-y-5"
              style={{ borderColor: config.brandColor }}
            >
              {/* Header */}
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

              {/* Student Details */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
                <div>
                  <span className="text-zinc-500">Student: </span>
                  <span className="font-semibold">
                    {selectedStudent?.full_name || "Select a student"}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500">Admission No: </span>
                  <span className="font-mono font-semibold">
                    {selectedStudent?.admission_no || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500">{terminology.batch}: </span>
                  <span className="font-semibold">{studentBatchNames}</span>
                </div>
                <div>
                  <span className="text-zinc-500">Guardian: </span>
                  <span className="font-semibold">
                    {selectedStudent?.guardian_name || "—"}
                  </span>
                </div>
              </div>

              {/* Marks Table */}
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
                    {computed.entries.map((entry, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-2.5 font-medium text-zinc-900">
                          {entry.subject || "—"}
                        </td>
                        {term === "final" ? (
                          <>
                            <td className="py-2 px-2 text-right">{entry.term1}</td>
                            <td className="py-2 px-2 text-right">{entry.term2}</td>
                            <td className="py-2 px-2 text-right">{entry.term3}</td>
                            <td className="py-2 px-2 text-right font-semibold">
                              {entry.obtained}/{entry.max}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-2 px-2 text-right">{entry.max}</td>
                            <td className="py-2 px-2 text-right font-semibold">
                              {entry.obtained}
                            </td>
                          </>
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

              {/* Overall Result Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs">
                <div className="tabular-nums">
                  <span className="text-zinc-500">Grand Total: </span>
                  <span className="font-bold text-zinc-950">
                    {computed.totalObtained} / {computed.totalMax}
                  </span>
                </div>
                <div className="tabular-nums">
                  <span className="text-zinc-500">Percentage: </span>
                  <span className="font-bold text-zinc-950">
                    {computed.overallPct}%
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500">Grade: </span>
                  <span className="font-bold text-zinc-950">
                    {computed.overallGrade}
                  </span>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                    computed.status === "PASS"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-700"
                  )}
                >
                  <Award className="h-3 w-3" />
                  {computed.status}
                </span>
              </div>

              {remarks.trim() && (
                <div className="text-xs text-zinc-700">
                  <span className="font-semibold">Remarks: </span>
                  {remarks}
                </div>
              )}

              {/* Signatures */}
              <div className="grid grid-cols-3 gap-4 pt-10 text-center text-[11px] text-zinc-500">
                <div className="border-t border-zinc-400 pt-1.5">Class Teacher</div>
                <div className="border-t border-zinc-400 pt-1.5">Parent / Guardian</div>
                <div className="border-t border-zinc-400 pt-1.5">Principal / Director</div>
              </div>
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
