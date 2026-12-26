"use client";

import * as React from "react";
import {
  CheckCircle2,
  Download,
  IndianRupee,
  MessageCircle,
  Search,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { buildWhatsAppDueReminderUrl } from "@/lib/admin/whatsapp";
import { generateFeeReceiptPdf } from "@/lib/admin/pdf-receipt";
import { formatINR, getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { CollectFeeDialog } from "@/components/admin/collect-fee-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/sonner";

export default function ClerkFeesPage() {
  const { terminology } = useInstituteConfig();
  const { institute, groups, students, payments, studentSummaries } =
    useAdminData();

  const [query, setQuery] = React.useState("");
  const [collectOpen, setCollectOpen] = React.useState(false);
  const [selectedStudentId, setSelectedStudentId] = React.useState<
    string | null
  >(null);

  // Overdue & Pending dues sorted highest pending amount first
  const overdueList = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return studentSummaries
      .filter((s) => s.pendingDue > 0)
      .filter(
        (s) =>
          !q ||
          s.student.fullName.toLowerCase().includes(q) ||
          s.student.admissionNo.toLowerCase().includes(q) ||
          s.student.guardianName.toLowerCase().includes(q)
      )
      .sort((a, b) => b.pendingDue - a.pendingDue);
  }, [studentSummaries, query]);

  const studentMap = React.useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const totalDue = overdueList.reduce((sum, s) => sum + s.pendingDue, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fee Collection & Dues"
        description="Collect fees with dynamic UPI QR receipts and send 1-tap WhatsApp reminders for overdue accounts."
        badge={
          <Badge variant="warning" className="tabular-nums">
            {formatINR(totalDue)} pending
          </Badge>
        }
        actions={
          <Button
            size="sm"
            onClick={() => {
              setSelectedStudentId(null);
              setCollectOpen(true);
            }}
          >
            <IndianRupee className="h-3.5 w-3.5" />
            Collect Fee
          </Button>
        }
      />

      {/* Search bar */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search overdue ${terminology.students.toLowerCase()}...`}
          className="pl-8 text-xs"
        />
      </div>

      {/* Overdue Dues List (sorted highest pending amount first) */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Overdue &amp; Pending Dues ({overdueList.length})</CardTitle>
          <CardDescription>
            Sorted by highest pending balance. Reminders open WhatsApp with
            pre-filled amount and UPI details.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {overdueList.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={CheckCircle2}
                title="All dues cleared!"
                description="No pending or overdue student balances remain for this cycle."
              />
            </div>
          ) : (
            <div className="divide-y divide-border/80">
              {overdueList.map((summary) => {
                const phone =
                  summary.student.guardianPhone || summary.student.phone;
                const waUrl = buildWhatsAppDueReminderUrl({
                  phone,
                  instituteName: institute.instituteName,
                  studentName: summary.student.fullName,
                  guardianName: summary.student.guardianName,
                  pendingAmount: summary.pendingDue,
                  upiId: institute.upiId,
                  groupName: summary.groupNames[0],
                });

                return (
                  <div
                    key={summary.student.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar className="h-9 w-9 shrink-0">
                        <AvatarFallback className="bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold">
                          {getInitials(summary.student.fullName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {summary.student.fullName}
                          </span>
                          <Badge
                            variant={
                              summary.feeStatus === "overdue"
                                ? "destructive"
                                : "warning"
                            }
                            className="capitalize text-[10px]"
                          >
                            {summary.feeStatus}
                          </Badge>
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground truncate tabular-nums">
                          {summary.groupNames.join(", ")} •{" "}
                          {summary.student.guardianName || "Parent"} ({phone})
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end shrink-0">
                      <div className="mr-1 text-left sm:text-right">
                        <div className="text-sm font-semibold text-destructive tabular-nums">
                          {formatINR(summary.pendingDue)}
                        </div>
                        <div className="text-[10px] text-muted-foreground tabular-nums">
                          Paid {formatINR(summary.totalPaid)} of{" "}
                          {formatINR(summary.totalFee)}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="h-8 text-xs border-emerald-500/30 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
                      >
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp Reminder
                        </a>
                      </Button>
                      <Button
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => {
                          setSelectedStudentId(summary.student.id);
                          setCollectOpen(true);
                        }}
                      >
                        <IndianRupee className="h-3.5 w-3.5" />
                        Collect
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Receipts Ledger (Read-only — Clerk cannot delete payments per RLS) */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle>Recent Payment Receipts</CardTitle>
          <CardDescription>
            Clerks can record receipts and download PDFs (deletions restricted
            to Admin).
          </CardDescription>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Receipt</TableHead>
              <TableHead>{terminology.student}</TableHead>
              <TableHead className="hidden sm:table-cell">Mode</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">PDF</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.slice(0, 8).map((p) => {
              const student = studentMap.get(p.studentId);
              const grp = groups.find((g) => g.id === p.groupId) ?? null;
              return (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="text-xs font-medium tabular-nums">
                      {p.receiptNo}
                    </div>
                    <div className="text-[11px] text-muted-foreground tabular-nums">
                      {p.paymentDate}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs font-medium">
                    {student?.fullName ?? "Student"}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Badge variant="outline" className="uppercase text-[10px]">
                      {p.paymentMode}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-xs font-semibold tabular-nums">
                    {formatINR(p.amountPaid)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={!student}
                      aria-label="Download PDF receipt"
                      onClick={() => {
                        if (!student) return;
                        generateFeeReceiptPdf({
                          institute,
                          student,
                          payment: p,
                          group: grp,
                        });
                        toast.success(`Downloaded ${p.receiptNo}.pdf`);
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      <CollectFeeDialog
        open={collectOpen}
        onOpenChange={setCollectOpen}
        defaultStudentId={selectedStudentId}
      />
    </div>
  );
}
