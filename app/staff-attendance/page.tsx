"use client";

import * as React from "react";
import {
  CheckCheck,
  CheckCircle2,
  Loader2,
  Save,
  UserCheck,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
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

type StaffStatus = "present" | "absent" | "half_day" | "leave";

interface StaffRow {
  id: string;
  full_name: string;
  email: string;
  role: "teacher" | "clerk";
}

interface DailyRow {
  staff_id: string;
  status: StaffStatus;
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

export default function StaffAttendancePage() {
  const isLive = isSupabaseConfigured();
  const [tab, setTab] = React.useState<"daily" | "monthly">("daily");
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [month, setMonth] = React.useState(() => new Date().toISOString().slice(0, 7));

  const [staff, setStaff] = React.useState<StaffRow[]>([]);
  const [marks, setMarks] = React.useState<Record<string, StaffStatus>>({});
  const [monthlyRows, setMonthlyRows] = React.useState<DailyRow[]>([]);
  const [classMarkerIds, setClassMarkerIds] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(isLive);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    const params = new URLSearchParams({ date, month });
    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoading(true);
        return fetch(`/api/staff-attendance?${params.toString()}`);
      })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setStaff((data.staff ?? []) as StaffRow[]);
        const nextMarks: Record<string, StaffStatus> = {};
        ((data.daily ?? []) as DailyRow[]).forEach((row) => {
          nextMarks[row.staff_id] = row.status;
        });
        setMarks(nextMarks);
        setMonthlyRows((data.monthly ?? []) as DailyRow[]);
        setClassMarkerIds((data.classMarkerIds ?? []) as string[]);
      })
      .catch(() => toast.error("Could not load staff attendance"))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, date, month]);

  const classMarkerSet = React.useMemo(
    () => new Set(classMarkerIds),
    [classMarkerIds]
  );

  const handleMarkAllPresent = () => {
    const next: Record<string, StaffStatus> = {};
    staff.forEach((s) => {
      next[s.id] = "present";
    });
    setMarks(next);
  };

  const handleSave = async () => {
    const entries = staff
      .filter((s) => marks[s.id])
      .map((s) => ({ staff_id: s.id, status: marks[s.id] }));
    if (entries.length === 0) {
      toast.error("Mark attendance for at least one staff member");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/staff-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, entries }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save attendance");
      toast.success(`Staff attendance saved for ${date}`);
      // Refresh monthly summary silently
      const refreshed = await fetch(`/api/staff-attendance?date=${date}&month=${month}`).then((r) => r.json());
      setMonthlyRows((refreshed.monthly ?? []) as DailyRow[]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save attendance");
    } finally {
      setSaving(false);
    }
  };

  const monthlySummary = React.useMemo(() => {
    return staff.map((s) => {
      const rows = monthlyRows.filter((r) => r.staff_id === s.id);
      const present = rows.filter((r) => r.status === "present").length;
      const absent = rows.filter((r) => r.status === "absent").length;
      const halfDay = rows.filter((r) => r.status === "half_day").length;
      const leave = rows.filter((r) => r.status === "leave").length;
      const effectiveDays = present + halfDay * 0.5;
      return { staff: s, present, absent, halfDay, leave, effectiveDays };
    });
  }, [staff, monthlyRows]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff Attendance"
        description="Track daily Teacher & Clerk attendance with automatic student-class cross-check and monthly salary summary."
        actions={
          tab === "daily" && staff.length > 0 ? (
            <>
              <Button variant="outline" size="sm" onClick={handleMarkAllPresent}>
                <CheckCheck className="h-3.5 w-3.5" />
                Mark All Present
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Attendance
              </Button>
            </>
          ) : undefined
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList>
          <TabsTrigger value="daily">Daily Register</TabsTrigger>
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
              {Object.keys(marks).length} / {staff.length} marked
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full rounded-xl" />
              ))}
            </div>
          ) : staff.length === 0 ? (
            <EmptyState
              icon={UserCheck}
              title="No active staff found"
              description="Add Teacher or Clerk accounts in Staff Management to start tracking attendance."
            />
          ) : (
            <div className="space-y-3">
              {staff.map((member) => {
                const selected = marks[member.id];
                const tookClass = classMarkerSet.has(member.id);
                return (
                  <Card key={member.id}>
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="h-9 w-9 shrink-0">
                          <AvatarFallback className="bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold">
                            {getInitials(member.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold text-foreground">
                              {member.full_name}
                            </span>
                            <Badge variant="outline" className="capitalize text-[10px]">
                              {member.role}
                            </Badge>
                            {tookClass && (
                              <Badge variant="success" className="gap-1 text-[10px]">
                                <CheckCircle2 className="h-3 w-3" />
                                Marked class today
                              </Badge>
                            )}
                          </div>
                          <div className="truncate text-[11px] text-muted-foreground">
                            {member.email}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 sm:flex sm:shrink-0">
                        {STATUS_OPTIONS.map((opt) => {
                          const active = selected === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() =>
                                setMarks((prev) => ({
                                  ...prev,
                                  [member.id]: opt.key,
                                }))
                              }
                              className={cn(
                                "h-9 rounded-md border px-2 sm:px-3 text-[11px] font-medium transition-colors cursor-pointer touch-manipulation",
                                active
                                  ? opt.activeClass
                                  : "border-border bg-surface text-muted-foreground hover:bg-muted hover:text-foreground"
                              )}
                            >
                              {opt.label}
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

        <TabsContent value="monthly" className="space-y-4 mt-4">
          <div className="flex items-center gap-3">
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full sm:w-48"
            />
          </div>

          {loading ? (
            <Card className="p-4 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </Card>
          ) : monthlySummary.length === 0 ? (
            <EmptyState
              icon={UserCheck}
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
    </div>
  );
}
