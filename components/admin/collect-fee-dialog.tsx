"use client";

import * as React from "react";
import {
  Banknote,
  Building2,
  CheckCircle2,
  Download,
  Loader2,
  MessageCircle,
  Printer,
  QrCode,
  Search,
  X,
} from "lucide-react";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { generateFeeReceiptPdf } from "@/lib/admin/pdf-receipt";
import { buildWhatsAppReceiptUrl } from "@/lib/admin/whatsapp";
import type { AdminPayment } from "@/lib/admin/types";
import type { DbPaymentMode } from "@/lib/supabase/types";
import { cn, formatINR } from "@/lib/utils";
import { UpiQrCode } from "@/components/admin/upi-qr-code";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";

interface CollectFeeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStudentId?: string | null;
}

const PAYMENT_MODES: Array<{
  key: DbPaymentMode;
  label: string;
  icon: typeof Banknote;
}> = [
  { key: "upi", label: "UPI", icon: QrCode },
  { key: "cash", label: "Cash", icon: Banknote },
  { key: "bank", label: "Bank", icon: Building2 },
];

export function CollectFeeDialog({
  open,
  onOpenChange,
  defaultStudentId,
}: CollectFeeDialogProps) {
  const { terminology } = useInstituteConfig();
  const { institute, groups, studentSummaries, collectFee, isLiveSupabase } =
    useAdminData();

  const [studentId, setStudentId] = React.useState<string>("");
  const [studentQuery, setStudentQuery] = React.useState<string>("");
  const [debouncedStudentQuery, setDebouncedStudentQuery] = React.useState<string>("");
  const [studentMenuOpen, setStudentMenuOpen] = React.useState<boolean>(false);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedStudentQuery(studentQuery), 250);
    return () => clearTimeout(timer);
  }, [studentQuery]);
  const [groupId, setGroupId] = React.useState<string>("");
  const [amount, setAmount] = React.useState<string>("");
  const [mode, setMode] = React.useState<DbPaymentMode>("upi");
  const [notes, setNotes] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);
  const [savedReceipt, setSavedReceipt] = React.useState<AdminPayment | null>(
    null
  );

  // Sync defaults when opening the modal for a specific student (no refs during render)
  const [prevOpen, setPrevOpen] = React.useState(false);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      const target =
        studentSummaries.find((s) => s.student.id === defaultStudentId) ??
        studentSummaries.find((s) => s.pendingDue > 0) ??
        studentSummaries[0];
      if (target) {
        setStudentId(target.student.id);
        setGroupId(target.groupIds[0] ?? "");
        setAmount(
          target.pendingDue > 0
            ? String(target.pendingDue)
            : String(target.totalFee || 5000)
        );
      }
      setStudentQuery("");
      setDebouncedStudentQuery("");
      setStudentMenuOpen(false);
      setSavedReceipt(null);
    }
  }

  const selectedSummary = studentSummaries.find(
    (s) => s.student.id === studentId
  );
  const selectedGroup = groups.find((g) => g.id === groupId) ?? null;
  const numericAmount = Number(amount) || 0;

  const normalizedQuery = debouncedStudentQuery.trim().toLowerCase();
  const filteredStudents = normalizedQuery
    ? studentSummaries.filter(
        (s) =>
          s.student.fullName.toLowerCase().includes(normalizedQuery) ||
          s.student.admissionNo.toLowerCase().includes(normalizedQuery) ||
          s.student.phone.toLowerCase().includes(normalizedQuery) ||
          s.student.guardianPhone.toLowerCase().includes(normalizedQuery) ||
          s.groupNames.some((g) => g.toLowerCase().includes(normalizedQuery))
      )
    : [];

  const handleStudentChange = (nextId: string) => {
    setStudentId(nextId);
    setStudentQuery("");
    setDebouncedStudentQuery("");
    setStudentMenuOpen(false);
    const next = studentSummaries.find((s) => s.student.id === nextId);
    if (next) {
      setGroupId(next.groupIds[0] ?? "");
      setAmount(
        next.pendingDue > 0
          ? String(next.pendingDue)
          : String(next.totalFee || 5000)
      );
    }
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) {
      setSavedReceipt(null);
      setNotes("");
    }
    onOpenChange(nextOpen);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSummary) {
      toast.error(`Select a ${terminology.student.toLowerCase()}`);
      return;
    }
    if (numericAmount <= 0) {
      toast.error("Enter a valid fee amount greater than ₹0");
      return;
    }

    setSaving(true);
    try {
      const payment = await collectFee({
        studentId: selectedSummary.student.id,
        groupId: groupId || null,
        amountPaid: numericAmount,
        paymentMode: mode,
        notes,
      });
      setSavedReceipt(payment);
      toast.success(`Payment recorded — ${payment.receiptNo}`, {
        description: isLiveSupabase
          ? "Saved to Supabase. Receipt ready to download or share."
          : "Saved locally (preview mode). Receipt ready to download or share.",
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not record payment"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!savedReceipt || !selectedSummary) return;
    generateFeeReceiptPdf({
      institute,
      student: selectedSummary.student,
      payment: savedReceipt,
      group: selectedGroup,
    });
    toast.success(`Downloaded Receipt-${savedReceipt.receiptNo}.pdf`);
  };

  const whatsappUrl =
    savedReceipt && selectedSummary
      ? buildWhatsAppReceiptUrl({
          phone:
            selectedSummary.student.guardianPhone ||
            selectedSummary.student.phone,
          instituteName: institute.instituteName,
          studentName: selectedSummary.student.fullName,
          receiptNo: savedReceipt.receiptNo,
          amount: savedReceipt.amountPaid,
          paymentMode: savedReceipt.paymentMode,
          paymentDate: savedReceipt.paymentDate,
          groupName: selectedGroup?.name,
        })
      : "";

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        {savedReceipt && selectedSummary ? (
          <div className="space-y-5 py-2">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-base font-semibold text-foreground">
                Payment Recorded
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Receipt{" "}
                <span className="font-mono font-semibold text-foreground">
                  {savedReceipt.receiptNo}
                </span>{" "}
                issued for {selectedSummary.student.fullName}
              </p>
              <div className="mt-3 text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                {formatINR(savedReceipt.amountPaid)}
              </div>
              <Badge variant="success" className="mt-2 uppercase">
                {savedReceipt.paymentMode} • {savedReceipt.paymentDate}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button onClick={handleDownloadPdf} className="w-full">
                <Download className="h-4 w-4" />
                Download PDF Receipt
              </Button>
              <Button
                variant="outline"
                onClick={() => window.print()}
                className="w-full"
              >
                <Printer className="h-4 w-4" />
                Print Receipt
              </Button>
            </div>

            {whatsappUrl && (
              <Button
                variant="soft"
                className="w-full"
                asChild
              >
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className="h-4 w-4" />
                  Send Receipt on WhatsApp
                </a>
              </Button>
            )}

            <DialogFooter>
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => handleClose(false)}
              >
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Collect Fee</DialogTitle>
              <DialogDescription>
                Record payment, display a live UPI QR code, and generate a
                printable PDF receipt.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="fee-student-search">{terminology.student}</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="fee-student-search"
                    value={studentQuery}
                    onChange={(e) => {
                      setStudentQuery(e.target.value);
                      setStudentMenuOpen(true);
                    }}
                    onFocus={() => setStudentMenuOpen(true)}
                    placeholder={
                      selectedSummary
                        ? `${selectedSummary.student.fullName} — search to change`
                        : `Search ${terminology.student.toLowerCase()} by name, ID, or phone...`
                    }
                    className="pl-9 pr-9"
                    autoComplete="off"
                  />
                  {studentQuery && (
                    <button
                      type="button"
                      onClick={() => setStudentQuery("")}
                      className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer touch-manipulation"
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {selectedSummary && !studentMenuOpen && (
                  <div className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
                    <div className="min-w-0 truncate font-medium text-foreground">
                      {selectedSummary.student.fullName}
                      <span className="ml-1.5 font-normal text-muted-foreground">
                        {selectedSummary.student.admissionNo}
                      </span>
                    </div>
                    <Badge
                      variant={selectedSummary.pendingDue > 0 ? "warning" : "success"}
                      className="shrink-0 ml-2 tabular-nums"
                    >
                      {selectedSummary.pendingDue > 0
                        ? `Due ${formatINR(selectedSummary.pendingDue)}`
                        : "Paid"}
                    </Badge>
                  </div>
                )}

                {studentMenuOpen && normalizedQuery.length > 0 && (
                  <div className="max-h-44 overflow-y-auto rounded-md border border-border bg-surface shadow-sm divide-y divide-border/60">
                    {filteredStudents.length === 0 ? (
                      <div className="px-3 py-3 text-center text-xs text-muted-foreground">
                        No matching {terminology.students.toLowerCase()} found.
                      </div>
                    ) : (
                      filteredStudents.map((s) => {
                        const isSelected = s.student.id === studentId;
                        return (
                          <button
                            key={s.student.id}
                            type="button"
                            onClick={() => handleStudentChange(s.student.id)}
                            className={cn(
                              "flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors hover:bg-muted cursor-pointer touch-manipulation",
                              isSelected && "bg-brand-soft/60"
                            )}
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium text-foreground">
                                {s.student.fullName}
                              </div>
                              <div className="truncate text-[11px] text-muted-foreground">
                                {s.student.admissionNo}
                                {s.groupNames.length > 0
                                  ? ` • ${s.groupNames.join(", ")}`
                                  : ""}
                              </div>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 text-[11px] font-medium tabular-nums",
                                s.pendingDue > 0
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-emerald-600 dark:text-emerald-400"
                              )}
                            >
                              {s.pendingDue > 0
                                ? `Due ${formatINR(s.pendingDue)}`
                                : "Paid"}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {selectedSummary && selectedSummary.groupIds.length > 0 && (
                <div className="space-y-1.5">
                  <Label>{terminology.batch}</Label>
                  <Select value={groupId} onValueChange={setGroupId}>
                    <SelectTrigger>
                      <SelectValue placeholder={`Select ${terminology.batch}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedSummary.groupIds.map((gid) => {
                        const g = groups.find((item) => item.id === gid);
                        if (!g) return null;
                        return (
                          <SelectItem key={g.id} value={g.id}>
                            {g.name}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="fee-amount">Amount Paid (₹)</Label>
                  <Input
                    id="fee-amount"
                    type="number"
                    min={1}
                    step="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g., 5000"
                    className="tabular-nums font-medium"
                  />
                  {selectedSummary && (
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      Pending balance: {formatINR(selectedSummary.pendingDue)}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label>Payment Mode</Label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PAYMENT_MODES.map((m) => {
                      const Icon = m.icon;
                      const active = mode === m.key;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() => setMode(m.key)}
                          className={cn(
                            "flex h-9 items-center justify-center gap-1 rounded-md border text-xs font-medium transition-all cursor-pointer",
                            active
                              ? "border-brand bg-brand-soft text-brand"
                              : "border-border bg-surface text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Dynamic UPI QR Code preview when UPI is selected */}
              {mode === "upi" && (
                <UpiQrCode
                  upiId={institute.upiId}
                  payeeName={institute.instituteName}
                  amount={numericAmount}
                  note={
                    selectedSummary
                      ? `Fee - ${selectedSummary.student.fullName}`
                      : "Institute Fee"
                  }
                />
              )}

              <div className="space-y-1.5">
                <Label htmlFor="fee-notes">Notes (optional)</Label>
                <Input
                  id="fee-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., GPay Ref / Q3 installment"
                />
              </div>

              <DialogFooter className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleClose(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving || numericAmount <= 0}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Payment ({formatINR(numericAmount)})
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
