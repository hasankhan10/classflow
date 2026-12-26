"use client";

import * as React from "react";
import {
  Check,
  Copy,
  Download,
  IndianRupee,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { generateFeeReceiptPdf } from "@/lib/admin/pdf-receipt";
import { buildWhatsAppPortalUrl } from "@/lib/admin/whatsapp";
import type { ComputedStudentSummary } from "@/lib/admin/types";
import { formatINR, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/sonner";

interface StudentProfileDrawerProps {
  summary: ComputedStudentSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCollectFee: (studentId: string) => void;
}

export function StudentProfileDrawer({
  summary,
  open,
  onOpenChange,
  onCollectFee,
}: StudentProfileDrawerProps) {
  const { terminology } = useInstituteConfig();
  const { institute, groups } = useAdminData();
  const [copied, setCopied] = React.useState(false);

  if (!summary) return null;

  const { student } = summary;
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://classflow.app";
  const portalUrl = `${origin}/portal/${student.portalToken}`;

  const handleCopyPortalLink = async () => {
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopied(true);
      toast.success("Parent magic portal link copied", {
        description: "Share directly on WhatsApp — zero app or login needed.",
      });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy link");
    }
  };

  const whatsappPortalUrl = buildWhatsAppPortalUrl({
    phone: student.guardianPhone || student.phone,
    instituteName: institute.instituteName,
    studentName: student.fullName,
    guardianName: student.guardianName,
    portalUrl,
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[440px] flex flex-col p-0 overflow-hidden"
      >
        <SheetHeader className="border-b border-border/80 p-5 pb-4">
          <div className="flex items-start gap-3.5 pr-6">
            <Avatar className="h-12 w-12 shrink-0">
              {student.photoUrl && (
                <AvatarImage src={student.photoUrl} alt={student.fullName} />
              )}
              <AvatarFallback className="bg-brand-soft text-brand text-sm font-semibold">
                {getInitials(student.fullName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <SheetTitle className="text-base truncate">
                {student.fullName}
              </SheetTitle>
              <SheetDescription className="mt-0.5 flex flex-wrap items-center gap-1.5 tabular-nums">
                <span>{student.admissionNo}</span>
                <span>•</span>
                <span className="capitalize">{student.status}</span>
              </SheetDescription>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {summary.groupNames.map((name) => (
                  <Badge key={name} variant="secondary" className="text-[10px]">
                    {name}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Primary Financial & Attendance Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/40 p-3">
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Attendance
              </div>
              <div className="mt-1 text-lg font-semibold text-foreground tabular-nums">
                {summary.attendancePct}%
              </div>
              <div className="text-[10px] text-muted-foreground tabular-nums">
                {summary.presentDays}/{summary.totalDays} days
              </div>
            </div>
            <div className="rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/40 p-3">
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Paid
              </div>
              <div className="mt-1 text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {formatINR(summary.totalPaid, { compact: true })}
              </div>
              <div className="text-[10px] text-muted-foreground tabular-nums">
                of {formatINR(summary.totalFee, { compact: true })}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/40 p-3">
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Due
              </div>
              <div
                className={`mt-1 text-lg font-semibold tabular-nums ${
                  summary.pendingDue > 0
                    ? "text-destructive"
                    : "text-foreground"
                }`}
              >
                {formatINR(summary.pendingDue, { compact: true })}
              </div>
              <div className="text-[10px] capitalize text-muted-foreground">
                {summary.feeStatus}
              </div>
            </div>
          </div>

          {/* Parent Magic Portal Link Card */}
          <div className="rounded-xl border border-brand-border bg-brand-soft/45 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-brand" />
                Parent Magic Portal Link
              </div>
              <Badge variant="default" className="text-[10px]">
                No login needed
              </Badge>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Read-only link showing attendance, marks, and fee receipts for{" "}
              {student.fullName}.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyPortalLink}
                className="flex-1 bg-surface h-8 text-xs"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied!" : "Copy Magic Link"}
              </Button>
              <Button size="sm" asChild className="flex-1 h-8 text-xs">
                <a
                  href={whatsappPortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp Share
                </a>
              </Button>
            </div>
          </div>

          {/* Contact Details */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Contact Information
            </h4>
            <div className="space-y-2 rounded-lg border border-border p-3 text-xs">
              <div className="flex items-center gap-2.5">
                <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Guardian:</span>
                <span className="font-medium text-foreground ml-auto text-right">
                  {student.guardianName || "—"}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Guardian Phone:</span>
                <span className="font-medium text-foreground tabular-nums ml-auto">
                  {student.guardianPhone || "—"}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">{terminology.student} Phone:</span>
                <span className="font-medium text-foreground tabular-nums ml-auto">
                  {student.phone || "—"}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Address:</span>
                <span className="font-medium text-foreground ml-auto text-right">
                  {student.address || "—"}
                </span>
              </div>
            </div>
          </div>

          <Separator />

          {/* Payment Ledger */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Payment Ledger ({summary.payments.length})
              </h4>
            </div>

            {summary.payments.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                No payments recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                {summary.payments.map((payment) => {
                  const grp =
                    groups.find((g) => g.id === payment.groupId) ?? null;
                  return (
                    <div
                      key={payment.id}
                      className="flex items-center justify-between gap-3 p-3 bg-surface hover:bg-muted/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-foreground tabular-nums">
                            {formatINR(payment.amountPaid)}
                          </span>
                          <Badge
                            variant="outline"
                            className="text-[9px] uppercase px-1.5 py-0"
                          >
                            {payment.paymentMode}
                          </Badge>
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums truncate">
                          {payment.receiptNo} • {payment.paymentDate}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Download PDF Receipt"
                        onClick={() => {
                          generateFeeReceiptPdf({
                            institute,
                            student,
                            payment,
                            group: grp,
                          });
                          toast.success(`Downloaded ${payment.receiptNo}.pdf`);
                        }}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-border p-4 bg-surface">
          <Button
            className="w-full"
            onClick={() => {
              onOpenChange(false);
              onCollectFee(student.id);
            }}
          >
            <IndianRupee className="h-4 w-4" />
            Collect Fee
            {summary.pendingDue > 0 && (
              <span className="tabular-nums opacity-90">
                ({formatINR(summary.pendingDue)} due)
              </span>
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
