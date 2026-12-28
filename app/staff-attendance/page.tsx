"use client";

import * as React from "react";
import QRCode from "qrcode";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Printer,
  QrCode,
  RefreshCw,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

type StaffStatus = "present" | "late" | "absent" | "half_day" | "leave";

interface StaffRow {
  id: string;
  full_name: string;
  email: string;
  role: "teacher" | "clerk";
}

interface DailyRow {
  staff_id: string;
  status: StaffStatus;
  method: "qr" | "manual";
  checked_in_at: string | null;
}

const STATUS_OPTIONS: Array<{
  key: StaffStatus;
  label: string;
  activeClass: string;
}> = [
  {
    key: "present",
    label: "Present",
    activeClass: "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  },
  {
    key: "late",
    label: "Late",
    activeClass: "border-orange-500/40 bg-orange-500/12 text-orange-700 dark:text-orange-400",
  },
  {
    key: "absent",
    label: "Absent",
    activeClass: "border-red-500/40 bg-red-500/12 text-red-700 dark:text-red-400",
  },
  {
    key: "half_day",
    label: "Half-day",
    activeClass: "border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-400",
  },
  {
    key: "leave",
    label: "Leave",
    activeClass: "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400",
  },
];

function formatTime(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function StaffAttendancePage() {
  const isLive = isSupabaseConfigured();
  const [tab, setTab] = React.useState<"daily" | "qr" | "monthly">("daily");
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [month, setMonth] = React.useState(() => new Date().toISOString().slice(0, 7));

  const [staff, setStaff] = React.useState<StaffRow[]>([]);
  const [dailyRows, setDailyRows] = React.useState<DailyRow[]>([]);
  const [monthlyRows, setMonthlyRows] = React.useState<Array<{ staff_id: string; status: StaffStatus }>>([]);
  const [classMarkerIds, setClassMarkerIds] = React.useState<string[]>([]);
  const [qrToken, setQrToken] = React.useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = React.useState<string>("");
  const [instituteName, setInstituteName] = React.useState("ClassFlow Academy");
  const [openTime, setOpenTime] = React.useState("09:00");
  const [closeTime, setCloseTime] = React.useState("17:00");
  const [isOpen, setIsOpen] = React.useState(true);
  const [savingHours, setSavingHours] = React.useState(false);

  const [loading, setLoading] = React.useState(isLive);
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [regenOpen, setRegenOpen] = React.useState(false);
  const [regenerating, setRegenerating] = React.useState(false);

  const loadData = React.useCallback(async () => {
    if (!isLive) return;
    const params = new URLSearchParams({ date, month });
    const res = await fetch(`/api/staff-attendance?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not load staff attendance");
    setStaff((data.staff ?? []) as StaffRow[]);
    setDailyRows((data.daily ?? []) as DailyRow[]);
    setMonthlyRows(data.monthly ?? []);
    setClassMarkerIds((data.classMarkerIds ?? []) as string[]);
    setQrToken(data.qrToken ?? null);
    if (data.instituteName) setInstituteName(data.instituteName);
    if (data.openTime) setOpenTime(data.openTime);
    if (data.closeTime) setCloseTime(data.closeTime);
    if (typeof data.isOpen === "boolean") setIsOpen(data.isOpen);
  }, [isLive, date, month]);

  React.useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoading(true);
        return loadData();
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : "Could not load data");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, loadData]);

  // Generate print-ready QR code encoding the wall check-in URL
  React.useEffect(() => {
    if (!qrToken || typeof window === "undefined") return;
    let cancelled = false;
    const checkInUrl = `${window.location.origin}/staff-checkin?token=${qrToken}`;
    QRCode.toDataURL(checkInUrl, { width: 320, margin: 2 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [qrToken]);

  const dailyMap = React.useMemo(
    () => new Map(dailyRows.map((r) => [r.staff_id, r])),
    [dailyRows]
  );
  const classMarkerSet = React.useMemo(
    () => new Set(classMarkerIds),
    [classMarkerIds]
  );

  const handleOverride = async (staffId: string, status: StaffStatus) => {
    setSavingId(staffId);
    try {
      const res = await fetch("/api/staff-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staff_id: staffId, date, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update attendance");
      toast.success(`Marked as ${status.replace("_", " ")}`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update attendance");
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveHours = async () => {
    setSavingHours(true);
    try {
      const res = await fetch("/api/staff-attendance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          open_time: openTime,
          close_time: closeTime,
          is_open: isOpen,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update institute hours");
      toast.success("Institute hours updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update institute hours");
    } finally {
      setSavingHours(false);
    }
  };

  const handleRegenerateQr = async () => {
    setRegenerating(true);
    try {
      const res = await fetch("/api/staff-attendance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerateQr: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not regenerate QR");
      setQrToken(data.qrToken);
      setRegenOpen(false);
      toast.success("New wall QR generated — print & replace the old poster.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not regenerate QR");
    } finally {
      setRegenerating(false);
    }
  };

  const monthlySummary = React.useMemo(() => {
    return staff.map((s) => {
      const rows = monthlyRows.filter((r) => r.staff_id === s.id);
      const present = rows.filter((r) => r.status === "present").length;
      const late = rows.filter((r) => r.status === "late").length;
      const halfDay = rows.filter((r) => r.status === "half_day").length;
      const absent = rows.filter((r) => r.status === "absent").length;
      const leave = rows.filter((r) => r.status === "leave").length;
      return {
        staff: s,
        present,
        late,
        halfDay,
        absent,
        leave,
        effectiveDays: present + late + halfDay * 0.5,
      };
    });
  }, [staff, monthlyRows]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff Attendance"
        description="QR wall check-in with automatic student-class cross-check and manual Admin override."
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="print:hidden">
        <TabsList>
          <TabsTrigger value="daily">Daily Check-Ins</TabsTrigger>
          <TabsTrigger value="qr" className="gap-1.5">
            <QrCode className="h-3.5 w-3.5" />
            Wall QR Poster
          </TabsTrigger>
          <TabsTrigger value="monthly">Monthly Summary</TabsTrigger>
        </TabsList>

        <TabsContent value="daily" className="space-y-4 mt-4">
          <div className="flex flex-wrap items-center gap-3">
            <Input
              type="date"
              value={date}
              onChange={(e) => {
                const v = e.target.value;
                setDate(v);
                if (v) setMonth(v.slice(0, 7));
              }}
              className="w-full sm:w-44"
            />
            <span className="text-xs text-muted-foreground tabular-nums">
              {dailyRows.length} / {staff.length} checked in
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : staff.length === 0 ? (
            <EmptyState
              icon={QrCode}
              title="No active staff found"
              description="Add Teacher or Clerk accounts in Staff Management first."
            />
          ) : (
            <div className="space-y-3">
              {staff.map((member) => {
                const rec = dailyMap.get(member.id);
                const tookClass = classMarkerSet.has(member.id);
                const qrWithoutClass =
                  member.role === "teacher" &&
                  rec?.method === "qr" &&
                  (rec.status === "present" || rec.status === "late") &&
                  !tookClass;

                return (
                  <Card key={member.id}>
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="h-9 w-9 shrink-0">
                          <AvatarFallback className="bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold">
                            {getInitials(member.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-foreground">
                              {member.full_name}
                            </span>
                            <Badge variant="outline" className="capitalize text-[10px]">
                              {member.role}
                            </Badge>
                            {rec?.method === "qr" && (
                              <Badge variant="neutral" className="text-[10px] tabular-nums">
                                QR {formatTime(rec.checked_in_at)}
                              </Badge>
                            )}
                            {rec?.method === "manual" && (
                              <Badge variant="outline" className="text-[10px]">
                                Manual
                              </Badge>
                            )}
                            {tookClass && (
                              <Badge variant="success" className="gap-1 text-[10px]">
                                <CheckCircle2 className="h-3 w-3" />
                                Marked class today
                              </Badge>
                            )}
                            {qrWithoutClass && (
                              <Badge variant="warning" className="gap-1 text-[10px]">
                                <AlertTriangle className="h-3 w-3" />
                                No class check yet
                              </Badge>
                            )}
                          </div>
                          <div className="truncate text-[11px] text-muted-foreground">
                            {member.email}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:shrink-0">
                        {STATUS_OPTIONS.map((opt) => {
                          const active = rec?.status === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              disabled={savingId === member.id}
                              onClick={() => handleOverride(member.id, opt.key)}
                              className={cn(
                                "h-9 rounded-md border px-2 sm:px-3 text-[11px] font-medium transition-colors cursor-pointer touch-manipulation disabled:opacity-50",
                                active
                                  ? opt.activeClass
                                  : "border-border bg-surface text-muted-foreground hover:bg-muted hover:text-foreground"
                              )}
                            >
                              {savingId === member.id && active ? (
                                <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin" />
                              ) : (
                                opt.label
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="qr" className="mt-4 space-y-5">
          <Card className="mx-auto max-w-xl print:hidden">
            <CardContent className="p-4 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    Institute Hours & Check-In Gate
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Staff can scan Self Attendance only when open. Check-ins more than 3 hours after opening time are automatically marked Late.
                  </p>
                </div>
                <Switch
                  checked={isOpen}
                  onCheckedChange={setIsOpen}
                  aria-label="Institute open for attendance"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Open Time (IST)
                  </label>
                  <Input
                    type="time"
                    value={openTime}
                    onChange={(e) => setOpenTime(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Close Time (IST)
                  </label>
                  <Input
                    type="time"
                    value={closeTime}
                    onChange={(e) => setCloseTime(e.target.value)}
                  />
                </div>
                <Button
                  size="sm"
                  onClick={handleSaveHours}
                  disabled={savingHours}
                  className="h-9"
                >
                  {savingHours && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Hours
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-col items-center gap-4">
            <div
              id="staff-qr-print-area"
              className="w-full max-w-sm rounded-2xl border-2 border-brand bg-white p-6 text-center text-zinc-950 shadow-sm space-y-4"
            >
              <div>
                <div className="text-lg font-bold tracking-tight uppercase text-zinc-950">
                  {instituteName}
                </div>
                <div className="mt-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                  Staff Attendance Check-In
                </div>
              </div>

              <div className="flex justify-center">
                {qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt="Staff Attendance Wall QR"
                    className="h-56 w-56 rounded-xl border border-zinc-200 p-2"
                  />
                ) : (
                  <Skeleton className="h-56 w-56 rounded-xl" />
                )}
              </div>

              <div className="space-y-1 text-xs text-zinc-600">
                <p className="font-medium text-zinc-900">
                  Scan with your phone camera to mark Present
                </p>
                <p className="text-[11px]">
                  You must be signed in to your Teacher or Clerk account.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2 print:hidden">
              <Button size="sm" onClick={() => window.print()} disabled={!qrDataUrl}>
                <Printer className="h-3.5 w-3.5" />
                Print Wall Poster
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRegenOpen(true)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate QR
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="monthly" className="space-y-4 mt-4">
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-full sm:w-48"
          />

          {loading ? (
            <Card className="p-4 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </Card>
          ) : monthlySummary.length === 0 ? (
            <EmptyState
              icon={QrCode}
              title="No staff records"
              description="Add staff accounts to view monthly attendance totals."
            />
          ) : (
            <Card className="overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Member</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="text-right">Present</TableHead>
                    <TableHead className="text-right">Late</TableHead>
                    <TableHead className="text-right">Half-day</TableHead>
                    <TableHead className="text-right">Absent</TableHead>
                    <TableHead className="text-right">Leave</TableHead>
                    <TableHead className="text-right">Effective Days</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {monthlySummary.map((row) => (
                    <TableRow key={row.staff.id}>
                      <TableCell>
                        <div className="text-xs font-medium text-foreground">
                          {row.staff.full_name}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {row.staff.email}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {row.staff.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
                        {row.present}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-orange-600 dark:text-orange-400 font-medium">
                        {row.late}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-amber-600 dark:text-amber-400">
                        {row.halfDay}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-red-600 dark:text-red-400">
                        {row.absent}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-blue-600 dark:text-blue-400">
                        {row.leave}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-semibold text-foreground">
                        {row.effectiveDays}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDeleteDialog
        open={regenOpen}
        onOpenChange={setRegenOpen}
        title="Regenerate Wall QR Code"
        description="This immediately invalidates the old printed QR poster. You will need to print and put up the new QR code."
        loading={regenerating}
        onConfirm={handleRegenerateQr}
      />

      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 15mm;
          }
          body * {
            visibility: hidden !important;
          }
          #staff-qr-print-area,
          #staff-qr-print-area * {
            visibility: visible !important;
          }
          #staff-qr-print-area {
            position: fixed !important;
            left: 50% !important;
            top: 50% !important;
            transform: translate(-50%, -50%) !important;
            box-shadow: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>
    </div>
  );
}
