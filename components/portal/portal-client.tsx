"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { jsPDF } from "jspdf";
import {
  Award,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Megaphone,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
  Trophy,
  UserCheck,
} from "lucide-react";
import type { PortalPayload } from "@/lib/supabase/portal";
import { generateFeeReceiptPdf } from "@/lib/admin/pdf-receipt";
import { getBrandCssVars, cn, formatINR, getInitials } from "@/lib/utils";
import { UpiQrCode } from "@/components/admin/upi-qr-code";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/sonner";

type PortalTab = "overview" | "fees" | "academics" | "updates";

export function PortalClient({ data }: { data: PortalPayload }) {
  const { theme, setTheme } = useTheme();
  const [tab, setTab] = React.useState<PortalTab>("overview");
  const [upiModalOpen, setUpiModalOpen] = React.useState(false);
  const [activeMarksheet, setActiveMarksheet] = React.useState<
    PortalPayload["marksheets"][number] | null
  >(null);

  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  // Apply institute white-label theme accent strictly from server settings
  React.useEffect(() => {
    const vars = getBrandCssVars(data.institute.themeColor);
    const root = document.documentElement;
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
  }, [data.institute.themeColor]);

  const { institute, student, groups, fees, attendance, payments, homework, testMarks, routines, notices, marksheets } =
    data;

  const TERM_LABELS: Record<PortalPayload["marksheets"][number]["term"], string> = {
    term1: "1st Term Exam",
    term2: "2nd Term Exam",
    term3: "3rd Term Exam",
    final: "Final Consolidated Marksheet",
  };

  const handleDownloadMarksheetPdf = (ms: PortalPayload["marksheets"][number]) => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const hex = (institute.themeColor || "#4F46E5").replace("#", "");
    const r = hex.length === 6 ? parseInt(hex.slice(0, 2), 16) : 79;
    const g = hex.length === 6 ? parseInt(hex.slice(2, 4), 16) : 70;
    const b = hex.length === 6 ? parseInt(hex.slice(4, 6), 16) : 229;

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
    doc.text(institute.instituteName.toUpperCase(), 105, 24, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`${TERM_LABELS[ms.term]}  •  Session ${ms.session}`, 105, 32, { align: "center" });

    doc.setTextColor(24, 24, 27);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Student:", 20, 52);
    doc.setFont("helvetica", "normal");
    doc.text(student.fullName, 44, 52);
    doc.setFont("helvetica", "bold");
    doc.text("ID:", 128, 52);
    doc.setFont("helvetica", "normal");
    doc.text(student.admissionNo || "—", 140, 52);
    doc.setFont("helvetica", "bold");
    doc.text("Batch:", 20, 60);
    doc.setFont("helvetica", "normal");
    doc.text(ms.groupName, 44, 60);
    doc.setFont("helvetica", "bold");
    doc.text("Rank:", 128, 60);
    doc.setFont("helvetica", "normal");
    doc.text(ms.rank ? `#${ms.rank}` : "—", 140, 60);

    let y = 74;
    doc.setFillColor(244, 244, 245);
    doc.rect(18, y - 6, 174, 9, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("Subject", 22, y);
    if (ms.term === "final") {
      doc.text("T1", 92, y, { align: "right" });
      doc.text("T2", 108, y, { align: "right" });
      doc.text("T3", 124, y, { align: "right" });
      doc.text("Total", 148, y, { align: "right" });
    } else {
      doc.text("Max", 112, y, { align: "right" });
      doc.text("Obtained", 145, y, { align: "right" });
    }
    doc.text("%", 168, y, { align: "right" });
    doc.text("Grade", 186, y, { align: "right" });

    y += 9;
    doc.setFont("helvetica", "normal");
    ms.entries.forEach((e) => {
      const pct = e.maxMarks > 0 ? Math.round((e.obtained / e.maxMarks) * 1000) / 10 : 0;
      const gr = pct >= 91 ? "A1" : pct >= 81 ? "A2" : pct >= 71 ? "B1" : pct >= 61 ? "B2" : pct >= 51 ? "C1" : pct >= 41 ? "C2" : pct >= 33 ? "D" : "E";
      doc.text(e.subject || "—", 22, y);
      if (ms.term === "final") {
        doc.text(String(e.term1 ?? 0), 92, y, { align: "right" });
        doc.text(String(e.term2 ?? 0), 108, y, { align: "right" });
        doc.text(String(e.term3 ?? 0), 124, y, { align: "right" });
        doc.text(`${e.obtained}/${e.maxMarks}`, 148, y, { align: "right" });
      } else {
        doc.text(String(e.maxMarks), 112, y, { align: "right" });
        doc.text(String(e.obtained), 145, y, { align: "right" });
      }
      doc.text(`${pct}%`, 168, y, { align: "right" });
      doc.text(gr, 186, y, { align: "right" });
      doc.setDrawColor(228, 228, 231);
      doc.line(18, y + 3, 192, y + 3);
      y += 9;
    });

    y += 6;
    doc.setFillColor(244, 244, 245);
    doc.rect(18, y, 174, 18, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(`Total: ${ms.totalObtained} / ${ms.totalMax}`, 24, y + 11);
    doc.text(`Percentage: ${ms.percentage}%`, 88, y + 11);
    doc.text(`Grade: ${ms.grade}`, 140, y + 11);
    doc.text(ms.percentage >= 33 ? "PASS" : "IMPROVE", 186, y + 11, { align: "right" });
    if (ms.remarks) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text(`Remarks: ${ms.remarks}`, 20, y + 30);
    }

    const safe = student.fullName.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    doc.save(`marksheet-${ms.term}-${safe}.pdf`);
    toast.success("Marksheet PDF downloaded");
  };

  // SVG Attendance Progress Ring geometry
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference -
    (Math.min(100, Math.max(0, attendance.attendancePct)) / 100) *
      ringCircumference;

  const shortInst = institute.instituteName
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleDownloadPdf = (payment: PortalPayload["payments"][number]) => {
    generateFeeReceiptPdf({
      institute,
      student: {
        id: student.id,
        admissionNo: student.admissionNo,
        fullName: student.fullName,
        photoUrl: student.photoUrl,
        phone: student.guardianPhone,
        guardianName: student.guardianName,
        guardianPhone: student.guardianPhone,
        address: "",
        joinDate: student.joinDate,
        portalToken: "",
        status: "active",
        createdAt: "",
      },
      payment: {
        id: payment.id,
        receiptNo: payment.receiptNo,
        studentId: student.id,
        groupId: payment.groupId,
        amountPaid: payment.amountPaid,
        paymentMode: payment.paymentMode,
        paymentDate: payment.paymentDate,
        notes: payment.notes,
        collectedBy: null,
        createdAt: "",
      },
      group: payment.groupName
        ? {
            id: payment.groupId ?? "",
            name: payment.groupName,
            timing: "",
            defaultFee: 0,
            teacherId: null,
            status: "active",
          }
        : null,
    });
    toast.success(`Downloaded ${payment.receiptNo}.pdf`);
  };

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      {/* Native-like sticky mobile header */}
      <header className="sticky top-0 z-20 border-b border-border bg-surface/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground text-xs font-semibold">
              {shortInst}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight text-foreground leading-tight">
                {institute.instituteName}
              </div>
              <div className="flex items-center gap-1 text-[10px] text-muted-foreground leading-tight mt-0.5">
                <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                <span>Parent Portal</span>
                {data.isDemoPreview && <span>• Demo</span>}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-muted-foreground hover:text-foreground cursor-pointer"
            aria-label="Toggle theme"
          >
            {mounted && theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Scrollable Mobile-App Body */}
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-5 pb-24 space-y-4">
        {/* TAB 1: Overview & Attendance */}
        {tab === "overview" && (
          <>
            {/* Student Profile Hero Card */}
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center gap-3.5">
                  <Avatar className="h-14 w-14 shrink-0 border-2 border-brand-border">
                    {student.photoUrl && (
                      <AvatarImage
                        src={student.photoUrl}
                        alt={student.fullName}
                      />
                    )}
                    <AvatarFallback className="bg-brand-soft text-brand text-base font-semibold">
                      {getInitials(student.fullName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">
                      {student.fullName}
                    </h1>
                    <div className="text-xs text-muted-foreground tabular-nums mt-0.5">
                      {student.admissionNo} • Guardian:{" "}
                      {student.guardianName || "—"}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {groups.map((g) => (
                        <Badge
                          key={g.id}
                          variant="default"
                          className="text-[10px]"
                        >
                          {g.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Attendance % Ring Card */}
            <Card>
              <CardContent className="p-5 flex items-center gap-5">
                <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                  <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--muted)"
                      strokeWidth="8"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke={
                        attendance.attendancePct >= 75
                          ? "#059669"
                          : attendance.attendancePct >= 50
                          ? "#D97706"
                          : "#DC2626"
                      }
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-semibold text-foreground tabular-nums leading-none">
                      {attendance.attendancePct}%
                    </span>
                    <span className="text-[9px] text-muted-foreground mt-0.5">
                      Monthly
                    </span>
                  </div>
                </div>

                <div className="flex-1 space-y-2">
                  <div className="text-xs font-semibold text-foreground">
                    Attendance Summary
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-emerald-500/10 py-1.5 px-1">
                      <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {attendance.presentCount}
                      </div>
                      <div className="text-[9px] text-muted-foreground">
                        Present
                      </div>
                    </div>
                    <div className="rounded-lg bg-amber-500/10 py-1.5 px-1">
                      <div className="text-sm font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {attendance.lateCount}
                      </div>
                      <div className="text-[9px] text-muted-foreground">
                        Late
                      </div>
                    </div>
                    <div className="rounded-lg bg-red-500/10 py-1.5 px-1">
                      <div className="text-sm font-semibold text-red-700 dark:text-red-400 tabular-nums">
                        {attendance.absentCount}
                      </div>
                      <div className="text-[9px] text-muted-foreground">
                        Absent
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Color-Coded Recent Calendar Strip */}
            <Card>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-foreground">
                    Recent Attendance Strip
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" /> P
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-amber-500" /> L
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-red-500" /> A
                    </span>
                  </div>
                </div>

                {attendance.records.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No attendance sessions marked yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
                    {attendance.records.slice(0, 7).map((rec) => (
                      <div
                        key={rec.id}
                        className={cn(
                          "flex flex-col items-center justify-center rounded-xl border py-2.5 px-1 text-center",
                          rec.status === "present" &&
                            "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                          rec.status === "late" &&
                            "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
                          rec.status === "absent" &&
                            "border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-400"
                        )}
                      >
                        <span className="text-[10px] opacity-80 tabular-nums">
                          {rec.date.slice(5, 7)}/{rec.date.slice(8, 10)}
                        </span>
                        <span className="mt-0.5 text-sm font-bold uppercase">
                          {rec.status[0]}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {/* TAB 2: Fees & Receipts */}
        {tab === "fees" && (
          <>
            {/* Pending Dues Banner */}
            {fees.pendingDue > 0 ? (
              <Card className="border-amber-500/30 bg-amber-500/[0.06]">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
                        Pending Dues
                      </div>
                      <div className="mt-1 text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                        {formatINR(fees.pendingDue)}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                        Paid {formatINR(fees.totalPaidCycle)} of{" "}
                        {formatINR(fees.totalCycleFee)} this cycle
                      </p>
                    </div>
                    <Badge variant="warning">Due</Badge>
                  </div>

                  <Button
                    className="w-full h-11 font-semibold"
                    onClick={() => setUpiModalOpen(true)}
                  >
                    <QrCode className="h-4 w-4" />
                    Pay via UPI QR
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-emerald-500/25 bg-emerald-500/[0.06]">
                <CardContent className="p-5 flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      All Fees Paid
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      {formatINR(fees.totalPaidCycle)} received for this cycle.
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Past Payment Receipts */}
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
                Payment History ({payments.length})
              </h2>

              {payments.length === 0 ? (
                <EmptyState
                  icon={IndianRupee}
                  title="No receipts yet"
                  description="Payment receipts will appear here immediately after fee collection."
                />
              ) : (
                payments.map((payment) => (
                  <Card key={payment.id}>
                    <CardContent className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-base font-semibold text-foreground tabular-nums">
                            {formatINR(payment.amountPaid)}
                          </span>
                          <Badge
                            variant="outline"
                            className="uppercase text-[9px] px-1.5"
                          >
                            {payment.paymentMode}
                          </Badge>
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums truncate">
                          {payment.receiptNo} • {payment.paymentDate}
                        </div>
                        {payment.groupName && (
                          <div className="text-[11px] text-muted-foreground truncate">
                            {payment.groupName}
                          </div>
                        )}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 shrink-0 text-xs"
                        onClick={() => handleDownloadPdf(payment)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </Button>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </>
        )}

        {/* TAB 3: Homework & Marks */}
        {tab === "academics" && (
          <div className="space-y-5">
            {/* Term Exam Marksheets */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
                Term Exam Marksheets
              </h2>
              {marksheets.length === 0 ? (
                <EmptyState
                  icon={Award}
                  title="No marksheets published yet"
                  description="1st, 2nd, 3rd term and Final consolidated marksheets will appear here once saved."
                />
              ) : (
                marksheets.map((ms) => (
                  <Card
                    key={ms.id}
                    className={cn(
                      ms.term === "final" && "border-brand/40 bg-brand-soft/30"
                    )}
                  >
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                            {ms.term === "final" && (
                              <Trophy className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                            )}
                            <span className="truncate">{TERM_LABELS[ms.term]}</span>
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">
                            {ms.groupName} • Session {ms.session}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {ms.rank && (
                            <Badge variant="outline" className="font-mono text-[10px]">
                              Rank #{ms.rank}
                            </Badge>
                          )}
                          <Badge
                            variant={
                              ms.percentage >= 75
                                ? "success"
                                : ms.percentage >= 50
                                ? "warning"
                                : "destructive"
                            }
                            className="tabular-nums"
                          >
                            {ms.percentage}%
                          </Badge>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-muted-foreground">
                          Total: <span className="font-semibold text-foreground">{ms.totalObtained} / {ms.totalMax}</span> • Grade <span className="font-semibold text-foreground">{ms.grade}</span>
                        </span>
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => setActiveMarksheet(ms)}
                          >
                            View
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            onClick={() => handleDownloadMarksheetPdf(ms)}
                          >
                            <Download className="h-3 w-3" />
                            PDF
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </section>

            {/* Test Scorecards */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
                Recent Test Scorecards
              </h2>

              {testMarks.length === 0 ? (
                <EmptyState
                  icon={FileSpreadsheet}
                  title="No test marks yet"
                  description="Published test scores and percentages will appear here."
                />
              ) : (
                testMarks.map((t) => {
                  const pct =
                    t.studentScore !== null && t.maxMarks > 0
                      ? Math.round((t.studentScore / t.maxMarks) * 100)
                      : null;

                  return (
                    <Card key={t.id}>
                      <CardContent className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-foreground">
                              {t.title}
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              {t.groupName}
                              {t.date ? ` • ${t.date}` : ""}
                            </div>
                          </div>
                          {pct !== null ? (
                            <Badge
                              variant={
                                pct >= 75
                                  ? "success"
                                  : pct >= 50
                                  ? "warning"
                                  : "destructive"
                              }
                              className="tabular-nums shrink-0"
                            >
                              {pct}%
                            </Badge>
                          ) : (
                            <Badge variant="outline">Pending</Badge>
                          )}
                        </div>

                        {t.studentScore !== null && (
                          <div className="space-y-1.5">
                            <div className="flex justify-between text-xs tabular-nums">
                              <span className="text-muted-foreground">Score</span>
                              <span className="font-semibold text-foreground">
                                {t.studentScore} / {t.maxMarks}
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                              <div
                                className="h-full rounded-full bg-brand transition-all duration-300"
                                style={{ width: `${pct ?? 0}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </section>

            {/* Daily Homework Feed */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
                Daily Homework &amp; Notes
              </h2>

              {homework.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No homework posted"
                  description="Assignments shared by teachers will appear right here."
                />
              ) : (
                homework.map((hw) => (
                  <Card key={hw.id}>
                    <CardContent className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-foreground">
                          {hw.title}
                        </h3>
                        <Badge variant="secondary" className="text-[10px]">
                          {hw.groupName}
                        </Badge>
                      </div>
                      {hw.content && (
                        <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">
                          {hw.content}
                        </p>
                      )}
                      {hw.dueDate && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                          <Calendar className="h-3 w-3" />
                          Due {hw.dueDate}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </section>
          </div>
        )}

        {tab === "updates" && (
          <div className="space-y-6">
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <CalendarClock className="h-4 w-4 text-brand" />
                Class Routine
              </h2>
              {routines.length === 0 ? (
                <EmptyState
                  icon={CalendarClock}
                  title="No timetable published yet"
                  description="Weekly class timings will appear here once scheduled."
                />
              ) : (
                <div className="space-y-2.5">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => {
                    const daySlots = routines.filter((r) => r.dayOfWeek === day);
                    if (daySlots.length === 0) return null;
                    return (
                      <Card key={day}>
                        <CardContent className="p-3.5 space-y-2">
                          <div className="text-xs font-semibold text-foreground border-b border-border/70 pb-1.5">
                            {day}
                          </div>
                          {daySlots.map((slot) => (
                            <div
                              key={slot.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-medium text-foreground truncate">
                                  {slot.subjectName}
                                </div>
                                <div className="text-[11px] text-muted-foreground truncate">
                                  {slot.groupName}
                                  {slot.room ? ` • ${slot.room}` : ""}
                                </div>
                              </div>
                              <span className="shrink-0 inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                                <Clock className="h-3 w-3" />
                                {slot.startTime}–{slot.endTime}
                              </span>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Megaphone className="h-4 w-4 text-brand" />
                Notices &amp; Circulars
              </h2>
              {notices.length === 0 ? (
                <EmptyState
                  icon={Megaphone}
                  title="No notices yet"
                  description="Holidays, exam dates, and PTM announcements will appear here."
                />
              ) : (
                <div className="space-y-2.5">
                  {notices.map((n) => (
                    <Card key={n.id}>
                      <CardContent className="p-3.5 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-semibold text-foreground">
                            {n.title}
                          </div>
                          <Badge variant="outline" className="capitalize text-[10px]">
                            {n.category}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {n.body}
                        </p>
                        {n.attachmentUrl && (
                          <a
                            href={n.attachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2.5 py-1.5 text-[11px] font-medium text-foreground hover:bg-muted transition-colors"
                          >
                            <FileText className="h-3.5 w-3.5 text-brand shrink-0" />
                            <span className="max-w-[220px] truncate">
                              {n.attachmentName || "View Notice PDF"}
                            </span>
                          </a>
                        )}
                        <div className="text-[10px] text-muted-foreground tabular-nums">
                          {n.createdAt.slice(0, 10)}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Native-like Fixed 4-Tab Bottom Nav */}
      <nav
        aria-label="Parent portal navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-4 px-1">
          {(
            [
              { key: "overview", label: "Overview", icon: UserCheck },
              { key: "fees", label: "Fees", icon: IndianRupee },
              { key: "academics", label: "Marks", icon: BookOpen },
              { key: "updates", label: "Routine", icon: CalendarClock },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors cursor-pointer",
                  active ? "text-brand" : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    active && "bg-brand-soft text-brand"
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate max-w-[104px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Marksheet Detail Dialog */}
      <Dialog
        open={Boolean(activeMarksheet)}
        onOpenChange={(open) => !open && setActiveMarksheet(null)}
      >
        <DialogContent className="max-w-md max-h-[85dvh] overflow-y-auto">
          {activeMarksheet && (
            <>
              <DialogHeader>
                <DialogTitle>{TERM_LABELS[activeMarksheet.term]}</DialogTitle>
                <DialogDescription>
                  {activeMarksheet.groupName} • Session {activeMarksheet.session}
                  {activeMarksheet.rank ? ` • Rank #${activeMarksheet.rank}` : ""}
                </DialogDescription>
              </DialogHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-y border-border text-[10px] uppercase text-muted-foreground">
                      <th className="py-2 text-left">Subject</th>
                      {activeMarksheet.term === "final" ? (
                        <>
                          <th className="py-2 text-right px-1">T1</th>
                          <th className="py-2 text-right px-1">T2</th>
                          <th className="py-2 text-right px-1">T3</th>
                        </>
                      ) : (
                        <th className="py-2 text-right px-1">Max</th>
                      )}
                      <th className="py-2 text-right">Marks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 tabular-nums">
                    {activeMarksheet.entries.map((e, idx) => (
                      <tr key={idx}>
                        <td className="py-2 font-medium">{e.subject}</td>
                        {activeMarksheet.term === "final" ? (
                          <>
                            <td className="py-2 text-right px-1">{e.term1 ?? 0}</td>
                            <td className="py-2 text-right px-1">{e.term2 ?? 0}</td>
                            <td className="py-2 text-right px-1">{e.term3 ?? 0}</td>
                          </>
                        ) : (
                          <td className="py-2 text-right px-1">{e.maxMarks}</td>
                        )}
                        <td className="py-2 text-right font-semibold">
                          {e.obtained}
                          {activeMarksheet.term === "final" ? `/${e.maxMarks}` : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2.5 text-xs tabular-nums">
                <span>
                  Total: <strong>{activeMarksheet.totalObtained}/{activeMarksheet.totalMax}</strong>
                </span>
                <span>
                  <strong>{activeMarksheet.percentage}%</strong> ({activeMarksheet.grade})
                </span>
              </div>
              {activeMarksheet.remarks && (
                <p className="text-xs text-muted-foreground">
                  Remarks: {activeMarksheet.remarks}
                </p>
              )}
              <Button
                className="w-full"
                onClick={() => handleDownloadMarksheetPdf(activeMarksheet)}
              >
                <Download className="h-4 w-4" />
                Download PDF
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dynamic UPI QR Payment Modal */}
      <Dialog open={upiModalOpen} onOpenChange={setUpiModalOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Pay Fee via UPI</DialogTitle>
            <DialogDescription>
              Scan with GPay, PhonePe, Paytm, or any UPI app. Share the payment
              screenshot with the institute office for your receipt.
            </DialogDescription>
          </DialogHeader>
          <UpiQrCode
            upiId={institute.upiId}
            payeeName={institute.instituteName}
            amount={fees.pendingDue}
            note={`Fee - ${student.fullName} (${student.admissionNo})`}
          />
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setUpiModalOpen(false)}
          >
            Close
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
