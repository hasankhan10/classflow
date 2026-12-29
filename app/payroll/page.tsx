"use client";

import * as React from "react";
import {
  CheckCircle2,
  Loader2,
  Pencil,
  Printer,
  RotateCcw,
  Wallet,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatINR } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/sonner";

type StaffMember = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: "teacher" | "clerk";
  monthly_salary: number;
};

type PayrollRecord = {
  id: string;
  staff_id: string;
  month: string;
  base_salary: number;
  present_days: number;
  late_days: number;
  half_days: number;
  absent_days: number;
  leave_days: number;
  bonus: number;
  deduction: number;
  net_pay: number;
  payment_mode: "cash" | "upi" | "bank";
  paid_at: string;
  notes: string | null;
};

type AttendanceCounts = {
  present: number;
  late: number;
  half_day: number;
  absent: number;
  leave: number;
};

type RowData = {
  staff: StaffMember;
  counts: AttendanceCounts;
  record: PayrollRecord | null;
};

export default function StaffPayrollPage() {
  const isLive = isSupabaseConfigured();
  const [month, setMonth] = React.useState(() => new Date().toISOString().slice(0, 7));
  const [staff, setStaff] = React.useState<StaffMember[]>([]);
  const [attendance, setAttendance] = React.useState<Array<{ staff_id: string; status: string }>>([]);
  const [payroll, setPayroll] = React.useState<PayrollRecord[]>([]);
  const [institute, setInstitute] = React.useState({
    name: "ClassFlow Academy",
    address: "",
    phone: "",
  });
  const [loading, setLoading] = React.useState(isLive);

  // Edit base salary dialog
  const [salaryTarget, setSalaryTarget] = React.useState<StaffMember | null>(null);
  const [salaryInput, setSalaryInput] = React.useState("");
  const [savingSalary, setSavingSalary] = React.useState(false);

  // Pay dialog
  const [payTarget, setPayTarget] = React.useState<RowData | null>(null);
  const [bonusInput, setBonusInput] = React.useState("0");
  const [deductionInput, setDeductionInput] = React.useState("0");
  const [paymentMode, setPaymentMode] = React.useState<"cash" | "upi" | "bank">("bank");
  const [notesInput, setNotesInput] = React.useState("");
  const [paying, setPaying] = React.useState(false);

  // Print slip
  const [slipRow, setSlipRow] = React.useState<RowData | null>(null);

  // Undo dialog
  const [undoTarget, setUndoTarget] = React.useState<PayrollRecord | null>(null);
  const [undoing, setUndoing] = React.useState(false);

  const loadData = React.useCallback(async () => {
    if (!isLive) return;
    const res = await fetch(`/api/payroll?month=${encodeURIComponent(month)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not load payroll");
    setStaff((data.staff ?? []) as StaffMember[]);
    setAttendance(data.attendance ?? []);
    setPayroll((data.payroll ?? []) as PayrollRecord[]);
    if (data.institute) setInstitute(data.institute);
  }, [isLive, month]);

  React.useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoading(true);
        return loadData();
      })
      .catch((err) => {
        if (!cancelled) toast.error(err instanceof Error ? err.message : "Could not load payroll");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, loadData]);

  const rows = React.useMemo<RowData[]>(() => {
    const payMap = new Map(payroll.map((p) => [p.staff_id, p]));
    return staff.map((s) => {
      const att = attendance.filter((a) => a.staff_id === s.id);
      return {
        staff: s,
        counts: {
          present: att.filter((a) => a.status === "present").length,
          late: att.filter((a) => a.status === "late").length,
          half_day: att.filter((a) => a.status === "half_day").length,
          absent: att.filter((a) => a.status === "absent").length,
          leave: att.filter((a) => a.status === "leave").length,
        },
        record: payMap.get(s.id) ?? null,
      };
    });
  }, [staff, attendance, payroll]);

  const totals = React.useMemo(() => {
    const totalBase = rows.reduce((sum, r) => sum + Number(r.staff.monthly_salary || 0), 0);
    const totalPaid = rows.reduce((sum, r) => sum + (r.record ? Number(r.record.net_pay) : 0), 0);
    const pendingCount = rows.filter((r) => !r.record).length;
    return { totalBase, totalPaid, pendingCount };
  }, [rows]);

  const openPayDialog = (row: RowData) => {
    const base = Number(row.staff.monthly_salary || 0);
    const perDay = base / 30;
    const suggestedDeduction = row.record
      ? Number(row.record.deduction)
      : Math.round((row.counts.absent + row.counts.half_day * 0.5) * perDay);

    setPayTarget(row);
    setBonusInput(String(row.record ? Number(row.record.bonus) : 0));
    setDeductionInput(String(suggestedDeduction));
    setPaymentMode(row.record?.payment_mode ?? "bank");
    setNotesInput(row.record?.notes ?? "");
  };

  const handleSaveSalary = async () => {
    if (!salaryTarget) return;
    const amount = Number(salaryInput);
    if (Number.isNaN(amount) || amount < 0) {
      toast.error("Enter a valid salary amount");
      return;
    }
    setSavingSalary(true);
    try {
      const res = await fetch("/api/payroll", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staff_id: salaryTarget.id, monthly_salary: amount }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update salary");
      toast.success("Monthly salary updated");
      setSalaryTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update salary");
    } finally {
      setSavingSalary(false);
    }
  };

  const handlePay = async () => {
    if (!payTarget) return;
    setPaying(true);
    try {
      const res = await fetch("/api/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staff_id: payTarget.staff.id,
          month,
          base_salary: Number(payTarget.staff.monthly_salary || 0),
          present_days: payTarget.counts.present,
          late_days: payTarget.counts.late,
          half_days: payTarget.counts.half_day,
          absent_days: payTarget.counts.absent,
          leave_days: payTarget.counts.leave,
          bonus: Math.max(0, Number(bonusInput) || 0),
          deduction: Math.max(0, Number(deductionInput) || 0),
          payment_mode: paymentMode,
          notes: notesInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not process payout");
      toast.success(`Paid ${payTarget.staff.full_name} & logged to Expenses`);
      setPayTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process payout");
    } finally {
      setPaying(false);
    }
  };

  const handleUndo = async () => {
    if (!undoTarget) return;
    setUndoing(true);
    try {
      const res = await fetch(`/api/payroll?id=${encodeURIComponent(undoTarget.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not undo payout");
      toast.success("Payout removed & linked expense deleted");
      setUndoTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not undo payout");
    } finally {
      setUndoing(false);
    }
  };

  const handlePrintSlip = (row: RowData) => {
    setSlipRow(row);
    setTimeout(() => window.print(), 100);
  };

  const previewNet = payTarget
    ? Math.max(
        0,
        Number(payTarget.staff.monthly_salary || 0) +
          (Number(bonusInput) || 0) -
          (Number(deductionInput) || 0)
      )
    : 0;

  return (
    <div className="space-y-5">
      <div className="space-y-5 print:hidden">
        <PageHeader
          title="Staff Payroll"
          description="Set monthly salaries, auto-calculate deductions from staff attendance, log payouts to expenses, and print salary slips."
        />

        <div className="flex flex-wrap items-center gap-3">
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-full sm:w-48"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium text-muted-foreground">
                Total Base Payroll
              </div>
              <div className="mt-1 text-xl font-semibold tabular-nums">
                {loading ? <Skeleton className="h-6 w-24" /> : formatINR(totals.totalBase)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium text-muted-foreground">
                Paid in {month}
              </div>
              <div className="mt-1 text-xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {loading ? <Skeleton className="h-6 w-24" /> : formatINR(totals.totalPaid)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium text-muted-foreground">
                Pending Staff
              </div>
              <div className="mt-1 text-xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                {loading ? <Skeleton className="h-6 w-12" /> : totals.pendingCount}
              </div>
            </CardContent>
          </Card>
        </div>

        {loading ? (
          <Card className="p-4 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </Card>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No active staff found"
            description="Add Teacher or Clerk accounts in Staff Management first."
          />
        ) : (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Staff Member</TableHead>
                  <TableHead className="hidden md:table-cell">Attendance ({month})</TableHead>
                  <TableHead className="text-right">Base Salary</TableHead>
                  <TableHead className="text-right">Status / Net Pay</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.staff.id}>
                    <TableCell>
                      <div className="text-xs font-semibold text-foreground">
                        {row.staff.full_name}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Badge variant="outline" className="capitalize text-[10px]">
                          {row.staff.role}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex flex-wrap gap-1 text-[10px] tabular-nums">
                        <Badge variant="success">P: {row.counts.present}</Badge>
                        {row.counts.late > 0 && (
                          <Badge variant="warning">L: {row.counts.late}</Badge>
                        )}
                        {row.counts.half_day > 0 && (
                          <Badge variant="neutral">H: {row.counts.half_day}</Badge>
                        )}
                        {row.counts.absent > 0 && (
                          <Badge variant="destructive">A: {row.counts.absent}</Badge>
                        )}
                        {row.counts.leave > 0 && (
                          <Badge variant="outline">Lv: {row.counts.leave}</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <button
                        type="button"
                        onClick={() => {
                          setSalaryTarget(row.staff);
                          setSalaryInput(String(row.staff.monthly_salary || 0));
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:text-brand cursor-pointer"
                        title="Edit base monthly salary"
                      >
                        {formatINR(Number(row.staff.monthly_salary || 0))}
                        <Pencil className="h-3 w-3 text-muted-foreground" />
                      </button>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.record ? (
                        <div className="inline-flex flex-col items-end gap-0.5">
                          <Badge variant="success" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Paid
                          </Badge>
                          <span className="text-xs font-semibold text-foreground">
                            {formatINR(Number(row.record.net_pay))}
                          </span>
                        </div>
                      ) : (
                        <Badge variant="warning">Pending</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {row.record ? (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs"
                              onClick={() => handlePrintSlip(row)}
                            >
                              <Printer className="h-3.5 w-3.5" />
                              Slip
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => setUndoTarget(row.record)}
                              title="Undo payout"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            className="h-8 text-xs"
                            onClick={() => openPayDialog(row)}
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            Pay
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      {/* Edit Salary Dialog */}
      <Dialog open={Boolean(salaryTarget)} onOpenChange={(o) => !o && setSalaryTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Set Monthly Salary</DialogTitle>
            <DialogDescription>
              Base salary for {salaryTarget?.full_name}.
            </DialogDescription>
          </DialogHeader>
          <Input
            type="number"
            min="0"
            value={salaryInput}
            onChange={(e) => setSalaryInput(e.target.value)}
            placeholder="e.g. 15000"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setSalaryTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveSalary} disabled={savingSalary}>
              {savingSalary && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pay Salary Dialog */}
      <Dialog open={Boolean(payTarget)} onOpenChange={(o) => !o && setPayTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Process Salary — {payTarget?.staff.full_name}</DialogTitle>
            <DialogDescription>
              {month} • Base {formatINR(Number(payTarget?.staff.monthly_salary || 0))} • Absent:{" "}
              {payTarget?.counts.absent ?? 0}, Half-day: {payTarget?.counts.half_day ?? 0}, Late:{" "}
              {payTarget?.counts.late ?? 0}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Bonus (₹)</label>
                <Input
                  type="number"
                  min="0"
                  value={bonusInput}
                  onChange={(e) => setBonusInput(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Deduction (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={deductionInput}
                  onChange={(e) => setDeductionInput(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Payment Mode</label>
              <Select
                value={paymentMode}
                onValueChange={(v) => setPaymentMode(v as "cash" | "upi" | "bank")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank">Bank Transfer</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Notes (optional)</label>
              <Input
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="e.g. NEFT ref or remarks"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2.5">
              <span className="text-xs font-medium text-muted-foreground">Net Payout</span>
              <span className="text-base font-bold text-foreground tabular-nums">
                {formatINR(previewNet)}
              </span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handlePay} disabled={paying}>
              {paying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Mark Paid & Log Expense
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Undo Confirmation */}
      <ConfirmDeleteDialog
        open={Boolean(undoTarget)}
        onOpenChange={(o) => !o && setUndoTarget(null)}
        title="Undo Salary Payout"
        description="This deletes the payroll record and its automatically logged Salary expense from the ledger."
        loading={undoing}
        onConfirm={handleUndo}
      />

      {/* Isolated Printable Salary Slip */}
      {slipRow?.record && (
        <div
          id="salary-slip-print"
          className="hidden print:block mx-auto max-w-lg rounded-xl border border-zinc-300 bg-white p-8 text-zinc-900 space-y-5"
        >
          <div className="border-b border-zinc-200 pb-4 text-center">
            <h1 className="text-xl font-bold uppercase tracking-tight">{institute.name}</h1>
            {institute.address && (
              <p className="text-xs text-zinc-600 mt-0.5">{institute.address}</p>
            )}
            {institute.phone && <p className="text-xs text-zinc-600">{institute.phone}</p>}
            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
              Salary Slip • {slipRow.record.month}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-zinc-500">Employee:</span>{" "}
              <strong className="text-zinc-900">{slipRow.staff.full_name}</strong>
            </div>
            <div>
              <span className="text-zinc-500">Role:</span>{" "}
              <strong className="capitalize text-zinc-900">{slipRow.staff.role}</strong>
            </div>
            <div>
              <span className="text-zinc-500">Paid On:</span>{" "}
              {new Date(slipRow.record.paid_at).toLocaleDateString()}
            </div>
            <div>
              <span className="text-zinc-500">Mode:</span>{" "}
              <span className="uppercase">{slipRow.record.payment_mode}</span>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-center text-[11px]">
            <div>
              <div className="text-zinc-500">Present</div>
              <div className="font-bold">{slipRow.record.present_days}</div>
            </div>
            <div>
              <div className="text-zinc-500">Late</div>
              <div className="font-bold">{slipRow.record.late_days}</div>
            </div>
            <div>
              <div className="text-zinc-500">Half-day</div>
              <div className="font-bold">{slipRow.record.half_days}</div>
            </div>
            <div>
              <div className="text-zinc-500">Absent</div>
              <div className="font-bold">{slipRow.record.absent_days}</div>
            </div>
            <div>
              <div className="text-zinc-500">Leave</div>
              <div className="font-bold">{slipRow.record.leave_days}</div>
            </div>
          </div>

          <div className="space-y-1.5 text-sm border-t border-zinc-200 pt-3">
            <div className="flex justify-between">
              <span className="text-zinc-600">Base Monthly Salary</span>
              <span className="tabular-nums">{formatINR(Number(slipRow.record.base_salary))}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Bonus / Allowance</span>
              <span className="tabular-nums">+ {formatINR(Number(slipRow.record.bonus))}</span>
            </div>
            <div className="flex justify-between text-red-700">
              <span>Deduction</span>
              <span className="tabular-nums">- {formatINR(Number(slipRow.record.deduction))}</span>
            </div>
            <div className="flex justify-between border-t border-zinc-300 pt-2 text-base font-bold">
              <span>Net Salary Paid</span>
              <span className="tabular-nums">{formatINR(Number(slipRow.record.net_pay))}</span>
            </div>
          </div>

          {slipRow.record.notes && (
            <p className="text-xs text-zinc-600">Notes: {slipRow.record.notes}</p>
          )}

          <div className="flex justify-between pt-8 text-xs text-zinc-500">
            <div className="border-t border-zinc-400 px-4 pt-1">Authorised Signatory</div>
            <div className="border-t border-zinc-400 px-4 pt-1">Employee Signature</div>
          </div>
        </div>
      )}

      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 15mm;
          }
          body * {
            visibility: hidden !important;
          }
          #salary-slip-print,
          #salary-slip-print * {
            visibility: visible !important;
          }
          #salary-slip-print {
            position: fixed !important;
            inset: 0 !important;
            margin: 24px auto !important;
            box-shadow: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>
    </div>
  );
}
