"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  CalendarCheck2,
  Check,
  CheckCheck,
  Loader2,
  MessageCircle,
  Table2,
  Users,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { useTeacherData } from "@/components/providers/teacher-data-provider";
import { buildWhatsAppAbsentAlertUrl } from "@/lib/admin/whatsapp";
import type { DbAttendanceStatus } from "@/lib/supabase/types";
import { cn, getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/sonner";

function TeacherAttendanceContent() {
  const searchParams = useSearchParams();
  const { config, terminology } = useInstituteConfig();
  const {
    defaultToday,
    groups,
    attendance,
    getStudentsInGroup,
    saveAttendanceBatch,
  } = useTeacherData();

  const initialGroup = searchParams.get("group");
  const [groupId, setGroupId] = React.useState<string>(() =>
    initialGroup && groups.some((g) => g.id === initialGroup)
      ? initialGroup
      : groups[0]?.id ?? ""
  );
  const [date, setDate] = React.useState<string>(defaultToday);
  const [viewMode, setViewMode] = React.useState<"mark" | "monthly">("mark");
  const [saving, setSaving] = React.useState(false);

  const activeGroupId =
    groups.some((g) => g.id === groupId) ? groupId : groups[0]?.id ?? "";

  const [ranks, setRanks] = React.useState<Record<string, number>>({});
  React.useEffect(() => {
    if (!activeGroupId) return;
    let cancelled = false;
    fetch(`/api/attendance/ranks?groupId=${encodeURIComponent(activeGroupId)}`)
      .then((r) => (r.ok ? r.json() : { ranks: {} }))
      .then((d) => {
        if (!cancelled) setRanks((d.ranks ?? {}) as Record<string, number>);
      })
      .catch(() => {
        if (!cancelled) setRanks({});
      });
    return () => {
      cancelled = true;
    };
  }, [activeGroupId]);

  const groupStudents = React.useMemo(() => {
    if (!activeGroupId) return [];
    const list = getStudentsInGroup(activeGroupId);
    return [...list].sort((a, b) => {
      const ra = ranks[`${activeGroupId}:${a.id}`] ?? Number.MAX_SAFE_INTEGER;
      const rb = ranks[`${activeGroupId}:${b.id}`] ?? Number.MAX_SAFE_INTEGER;
      if (ra !== rb) return ra - rb;
      return a.fullName.localeCompare(b.fullName);
    });
  }, [activeGroupId, getStudentsInGroup, ranks]);

  // Track user overrides relative to saved/default state so switching date/group resets cleanly
  const [overrides, setOverrides] = React.useState<
    Record<string, DbAttendanceStatus>
  >({});

  const effectiveStatuses = React.useMemo(() => {
    const map: Record<string, DbAttendanceStatus> = {};
    groupStudents.forEach((student) => {
      const overrideKey = `${student.id}:${activeGroupId}:${date}`;
      if (overrides[overrideKey]) {
        map[student.id] = overrides[overrideKey];
        return;
      }
      const existing = attendance.find(
        (a) =>
          a.studentId === student.id &&
          a.groupId === activeGroupId &&
          a.date === date
      );
      // Everyone defaults to Present (teacher only taps Absent or Late!)
      map[student.id] = existing?.status ?? "present";
    });
    return map;
  }, [groupStudents, activeGroupId, date, overrides, attendance]);

  const counts = React.useMemo(() => {
    const vals = Object.values(effectiveStatuses);
    return {
      present: vals.filter((v) => v === "present").length,
      late: vals.filter((v) => v === "late").length,
      absent: vals.filter((v) => v === "absent").length,
    };
  }, [effectiveStatuses]);

  const setStudentStatus = (studentId: string, status: DbAttendanceStatus) => {
    const key = `${studentId}:${activeGroupId}:${date}`;
    setOverrides((prev) => ({ ...prev, [key]: status }));
  };

  const markAllPresent = () => {
    const next: Record<string, DbAttendanceStatus> = {};
    groupStudents.forEach((s) => {
      next[`${s.id}:${activeGroupId}:${date}`] = "present";
    });
    setOverrides((prev) => ({ ...prev, ...next }));
    toast.success("All set to Present");
  };

  const handleSave = async () => {
    if (!activeGroupId || groupStudents.length === 0) return;
    setSaving(true);
    try {
      await saveAttendanceBatch(activeGroupId, date, effectiveStatuses);
      const groupName =
        groups.find((g) => g.id === activeGroupId)?.name ?? terminology.batch;
      toast.success(`Saved attendance for ${groupName}`, {
        description: `${counts.present} Present • ${counts.late} Late • ${counts.absent} Absent`,
      });
    } catch {
      toast.error("Could not save attendance. Please retry.");
    } finally {
      setSaving(false);
    }
  };

  // Monthly attendance summary matrix for selected month (YYYY-MM)
  const selectedMonth = date.slice(0, 7);
  const monthDates = React.useMemo(() => {
    const set = new Set<string>();
    attendance.forEach((a) => {
      if (a.groupId === activeGroupId && a.date.startsWith(selectedMonth)) {
        set.add(a.date);
      }
    });
    return Array.from(set).sort();
  }, [attendance, activeGroupId, selectedMonth]);

  return (
    <div className="space-y-4 pb-24 md:pb-24">
      <PageHeader
        title="Attendance"
        description="Everyone defaults to Present. Tap only Absent or Late students, then save."
        actions={
          <Tabs
            value={viewMode}
            onValueChange={(v) => setViewMode(v as "mark" | "monthly")}
          >
            <TabsList className="h-9">
              <TabsTrigger value="mark" className="gap-1.5 text-xs">
                <CalendarCheck2 className="h-3.5 w-3.5" />
                Roll Call
              </TabsTrigger>
              <TabsTrigger value="monthly" className="gap-1.5 text-xs">
                <Table2 className="h-3.5 w-3.5" />
                Monthly %
              </TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />

      {/* Batch & Date Selector */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-12 sm:items-center">
          <div className="sm:col-span-5">
            <Select value={activeGroupId} onValueChange={setGroupId}>
              <SelectTrigger className="h-10 text-xs font-medium">
                <SelectValue placeholder={`Select ${terminology.batch}`} />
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
          <div className="sm:col-span-4">
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-10 text-xs tabular-nums"
              aria-label="Attendance date"
            />
          </div>
          {viewMode === "mark" && (
            <div className="sm:col-span-3 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={markAllPresent}
                className="w-full sm:w-auto h-10 text-xs"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                All Present
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {groupStudents.length === 0 ? (
        <EmptyState
          icon={Users}
          title={`No ${terminology.students.toLowerCase()} in this ${terminology.batch.toLowerCase()}`}
          description="Choose another assigned group above."
        />
      ) : viewMode === "mark" ? (
        <div className="space-y-2.5">
          {groupStudents.map((student) => {
            const status = effectiveStatuses[student.id] ?? "present";
            const parentPhone = student.guardianPhone || student.phone;
            const waUrl =
              status === "absent" && parentPhone
                ? buildWhatsAppAbsentAlertUrl({
                    phone: parentPhone,
                    instituteName: config.name,
                    studentName: student.fullName,
                    guardianName: student.guardianName || undefined,
                    groupName: groups.find((g) => g.id === activeGroupId)?.name,
                    date,
                  })
                : "";
            return (
              <Card
                key={student.id}
                className={cn(
                  "p-3.5 transition-colors",
                  status === "absent" &&
                    "border-red-500/30 bg-red-500/[0.03]",
                  status === "late" &&
                    "border-amber-500/30 bg-amber-500/[0.03]"
                )}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="h-10 w-10 shrink-0">
                      <AvatarFallback
                        className={cn(
                          "text-xs font-semibold",
                          status === "present" &&
                            "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
                          status === "late" &&
                            "bg-amber-500/15 text-amber-700 dark:text-amber-400",
                          status === "absent" &&
                            "bg-red-500/12 text-red-700 dark:text-red-400"
                        )}
                      >
                        {getInitials(student.fullName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {ranks[`${activeGroupId}:${student.id}`] && (
                          <Badge variant="outline" className="font-mono text-[10px] font-bold shrink-0 px-1.5">
                            #{ranks[`${activeGroupId}:${student.id}`]}
                          </Badge>
                        )}
                        <span className="truncate text-sm font-semibold text-foreground">
                          {student.fullName}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground tabular-nums">
                        {student.admissionNo} •{" "}
                        {student.guardianName || "Parent"}
                      </div>
                    </div>
                  </div>

                  {/* Large thumb-friendly P / L / A pills */}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
                      {(
                        [
                          { key: "present", label: "Present" },
                          { key: "late", label: "Late" },
                          { key: "absent", label: "Absent" },
                        ] as const
                      ).map((opt) => {
                        const active = status === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setStudentStatus(student.id, opt.key)}
                            className={cn(
                              "inline-flex h-11 sm:w-[96px] items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer active:scale-[0.97]",
                              active &&
                                opt.key === "present" &&
                                "border-emerald-600 bg-emerald-600 text-white shadow-xs",
                              active &&
                                opt.key === "late" &&
                                "border-amber-500 bg-amber-500 text-white shadow-xs",
                              active &&
                                opt.key === "absent" &&
                                "border-red-600 bg-red-600 text-white shadow-xs",
                              !active &&
                                "border-border bg-surface text-muted-foreground hover:bg-muted hover:text-foreground"
                            )}
                          >
                            {active && <Check className="h-3.5 w-3.5" />}
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    {waUrl && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-10 sm:h-11 gap-1.5 text-xs border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
                        asChild
                      >
                        <a href={waUrl} target="_blank" rel="noopener noreferrer">
                          <MessageCircle className="h-3.5 w-3.5" />
                          Alert Parent
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Compact Monthly Attendance % Matrix */
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/80 px-4 py-3">
            <div className="text-xs font-semibold text-foreground">
              Monthly Summary — {selectedMonth}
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

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-zinc-50/80 dark:bg-zinc-900/60 border-b border-border">
                <tr>
                  <th className="sticky left-0 z-10 bg-zinc-50/95 dark:bg-zinc-900/95 px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    {terminology.student}
                  </th>
                  {monthDates.map((d) => (
                    <th
                      key={d}
                      className="px-2.5 py-2.5 text-center text-[11px] font-medium text-muted-foreground tabular-nums"
                    >
                      {d.slice(8, 10)}
                    </th>
                  ))}
                  <th className="px-4 py-2.5 text-right text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    %
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {groupStudents.map((student) => {
                  const rowStatuses = monthDates.map((d) =>
                    attendance.find(
                      (a) =>
                        a.studentId === student.id &&
                        a.groupId === activeGroupId &&
                        a.date === d
                    )?.status
                  );
                  const recorded = rowStatuses.filter(Boolean);
                  const attended = recorded.filter(
                    (s) => s === "present" || s === "late"
                  ).length;
                  const pct =
                    recorded.length > 0
                      ? Math.round((attended / recorded.length) * 100)
                      : 0;

                  return (
                    <tr key={student.id}>
                      <td className="sticky left-0 z-10 bg-surface px-4 py-3 font-medium text-foreground whitespace-nowrap">
                        {ranks[`${activeGroupId}:${student.id}`] && (
                          <span className="mr-1.5 font-mono text-[10px] font-bold text-muted-foreground">
                            #{ranks[`${activeGroupId}:${student.id}`]}
                          </span>
                        )}
                        {student.fullName}
                      </td>
                      {monthDates.map((d, idx) => {
                        const st = rowStatuses[idx];
                        return (
                          <td key={d} className="px-2.5 py-3 text-center">
                            {st ? (
                              <span
                                className={cn(
                                  "inline-flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-bold uppercase",
                                  st === "present" &&
                                    "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
                                  st === "late" &&
                                    "bg-amber-500/15 text-amber-700 dark:text-amber-400",
                                  st === "absent" &&
                                    "bg-red-500/12 text-red-700 dark:text-red-400"
                                )}
                              >
                                {st[0]}
                              </span>
                            ) : (
                              <span className="text-muted-foreground/40">–</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-4 py-3 text-right">
                        <Badge
                          variant={
                            pct >= 85
                              ? "success"
                              : pct >= 65
                              ? "warning"
                              : "destructive"
                          }
                          className="tabular-nums"
                        >
                          {recorded.length > 0 ? `${pct}%` : "—"}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Sticky Bottom Save Bar (adapts cleanly to mobile bottom nav & expanded/collapsed desktop sidebar) */}
      {viewMode === "mark" && groupStudents.length > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-20 border-t border-border bg-surface/95 px-4 py-3 shadow-[0_-6px_20px_-10px_rgba(9,9,11,0.12)] backdrop-blur-md md:sticky md:bottom-0 md:mt-4 md:rounded-xl md:border md:shadow-sm md:px-5">
          <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-3">
            <div className="min-w-0 text-xs font-medium text-foreground tabular-nums">
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                {counts.present} Present
              </span>
              {counts.late > 0 && (
                <>
                  <span className="mx-1.5 text-muted-foreground">•</span>
                  <span className="text-amber-700 dark:text-amber-400 font-semibold">
                    {counts.late} Late
                  </span>
                </>
              )}
              <span className="mx-1.5 text-muted-foreground">•</span>
              <span className="text-red-700 dark:text-red-400 font-semibold">
                {counts.absent} Absent
              </span>
            </div>

            <Button
              onClick={handleSave}
              disabled={saving}
              size="lg"
              className="h-11 px-5 text-sm font-semibold shrink-0"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CalendarCheck2 className="h-4 w-4" />
              )}
              Save Attendance
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TeacherAttendancePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[240px] items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <TeacherAttendanceContent />
    </Suspense>
  );
}
