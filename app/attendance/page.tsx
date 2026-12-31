"use client";

import * as React from "react";
import { CalendarCheck2, MessageCircle, X } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { buildWhatsAppAbsentAlertUrl } from "@/lib/admin/whatsapp";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

type AttendanceRow = {
  id: string;
  student_id: string;
  group_id: string;
  date: string;
  status: "present" | "absent" | "late";
};
type GroupOption = { id: string; name: string };
type StudentOption = {
  id: string;
  full_name: string;
  admission_no: string | null;
  phone: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
};

export default function AttendanceOverviewPage() {
  const { config, terminology } = useInstituteConfig();
  const isLive = isSupabaseConfigured();

  const [records, setRecords] = React.useState<AttendanceRow[]>([]);
  const [groups, setGroups] = React.useState<GroupOption[]>([]);
  const [students, setStudents] = React.useState<StudentOption[]>([]);
  const [ranks, setRanks] = React.useState<Record<string, number>>({});
  const [groupId, setGroupId] = React.useState("all");
  const [date, setDate] = React.useState("");
  const [loading, setLoading] = React.useState(isLive);

  React.useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (groupId !== "all") params.set("groupId", groupId);
    if (date) params.set("date", date);

    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoading(true);
        return fetch(`/api/attendance?${params.toString()}`);
      })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setRecords((data.records ?? []) as AttendanceRow[]);
        setGroups((data.groups ?? []) as GroupOption[]);
        setStudents((data.students ?? []) as StudentOption[]);
        setRanks((data.ranks ?? {}) as Record<string, number>);
      })
      .catch(() => toast.error("Could not load attendance"))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive, groupId, date]);

  const groupMap = React.useMemo(
    () => new Map(groups.map((g) => [g.id, g.name])),
    [groups]
  );
  const studentMap = React.useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  // Sort records by date desc, batch, then Final Exam Rank asc (unranked last)
  const sortedRecords = React.useMemo(() => {
    return [...records].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      if (a.group_id !== b.group_id) return a.group_id.localeCompare(b.group_id);
      const ra = ranks[`${a.group_id}:${a.student_id}`] ?? Number.MAX_SAFE_INTEGER;
      const rb = ranks[`${b.group_id}:${b.student_id}`] ?? Number.MAX_SAFE_INTEGER;
      if (ra !== rb) return ra - rb;
      return (studentMap.get(a.student_id)?.full_name ?? "").localeCompare(
        studentMap.get(b.student_id)?.full_name ?? ""
      );
    });
  }, [records, ranks, studentMap]);

  const stats = React.useMemo(() => {
    const present = records.filter((r) => r.status === "present").length;
    const absent = records.filter((r) => r.status === "absent").length;
    const late = records.filter((r) => r.status === "late").length;
    const total = records.length;
    const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return { present, absent, late, total, pct };
  }, [records]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance Overview"
        description={`View all attendance records across every ${terminology.batch.toLowerCase()}.`}
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={groupId} onValueChange={setGroupId}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder={`All ${terminology.batches}`} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All {terminology.batches}</SelectItem>
            {groups.map((g) => (
              <SelectItem key={g.id} value={g.id}>
                {g.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full sm:w-44"
        />

        {date && (
          <Button variant="ghost" size="sm" onClick={() => setDate("")}>
            <X className="h-3.5 w-3.5" />
            All dates
          </Button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Present", value: stats.present, color: "text-emerald-600 dark:text-emerald-400" },
          { label: "Absent", value: stats.absent, color: "text-red-600 dark:text-red-400" },
          { label: "Late", value: stats.late, color: "text-amber-600 dark:text-amber-400" },
          { label: "Attendance Rate", value: `${stats.pct}%`, color: "text-foreground" },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="p-4">
              <div className="text-[11px] font-medium text-muted-foreground">
                {item.label}
              </div>
              <div className={`mt-1 text-xl font-semibold tabular-nums ${item.color}`}>
                {loading ? <Skeleton className="h-6 w-12" /> : item.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {loading ? (
        <Card className="p-4 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </Card>
      ) : records.length === 0 ? (
        <EmptyState
          icon={CalendarCheck2}
          title="No attendance records found"
          description={
            date || groupId !== "all"
              ? "Try clearing the filters to view other records."
              : "Attendance marked by teachers will appear here automatically."
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Rank</TableHead>
                <TableHead>{terminology.student}</TableHead>
                <TableHead className="hidden sm:table-cell">{terminology.batch}</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Status</TableHead>
                <TableHead className="text-right">Parent Alert</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedRecords.map((rec) => {
                const s = studentMap.get(rec.student_id);
                const rank = ranks[`${rec.group_id}:${rec.student_id}`];
                const parentPhone = s?.guardian_phone || s?.phone || "";
                const waUrl =
                  rec.status === "absent" && parentPhone
                    ? buildWhatsAppAbsentAlertUrl({
                        phone: parentPhone,
                        instituteName: config.name,
                        studentName: s?.full_name ?? "Student",
                        guardianName: s?.guardian_name ?? undefined,
                        groupName: groupMap.get(rec.group_id),
                        date: rec.date,
                      })
                    : "";
                return (
                  <TableRow key={rec.id}>
                    <TableCell className="font-mono text-xs tabular-nums">
                      {rank ? (
                        <Badge variant="outline" className="text-[10px] font-bold">
                          #{rank}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-medium text-foreground">
                        {s?.full_name ?? "Student"}
                      </div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {s?.admission_no ?? "—"}
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                      {groupMap.get(rec.group_id) ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums text-muted-foreground">
                      {rec.date}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={
                          rec.status === "present"
                            ? "success"
                            : rec.status === "late"
                            ? "warning"
                            : "destructive"
                        }
                        className="capitalize"
                      >
                        {rec.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {waUrl ? (
                        <Button variant="outline" size="sm" className="h-7 px-2 text-[11px]" asChild>
                          <a href={waUrl} target="_blank" rel="noopener noreferrer">
                            <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                            WhatsApp
                          </a>
                        </Button>
                      ) : rec.status === "absent" ? (
                        <span className="text-[11px] text-muted-foreground">No phone</span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
