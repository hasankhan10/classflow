"use client";

import * as React from "react";
import { CalendarClock, Clock, MapPin } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/sonner";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

type RoutineRow = {
  id: string;
  group_id: string;
  subject_id: string;
  day_of_week: (typeof DAYS)[number];
  start_time: string;
  end_time: string;
  room: string | null;
};

function to12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  if (!Number.isFinite(h)) return hhmm;
  return `${h % 12 || 12}:${mStr ?? "00"} ${h >= 12 ? "PM" : "AM"}`;
}

export default function TeacherRoutinePage() {
  const { terminology } = useInstituteConfig();
  const isLive = isSupabaseConfigured();

  const [loading, setLoading] = React.useState(isLive);
  const [routines, setRoutines] = React.useState<RoutineRow[]>([]);
  const [groups, setGroups] = React.useState<Array<{ id: string; name: string }>>([]);
  const [subjects, setSubjects] = React.useState<Array<{ id: string; name: string }>>([]);

  React.useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    fetch("/api/routines")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setRoutines(data.routines ?? []);
        setGroups(data.groups ?? []);
        setSubjects(data.subjects ?? []);
      })
      .catch(() => toast.error("Could not load routine"))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive]);

  const groupMap = React.useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);
  const subjectMap = React.useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Routine"
        description="Your weekly assigned classes, subjects, timings, and rooms."
      />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : routines.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No periods assigned yet"
          description="Your weekly timetable will appear here once Admin or Clerk assigns you a slot."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {DAYS.map((day) => {
            const slots = routines.filter((r) => r.day_of_week === day);
            if (slots.length === 0) return null;
            return (
              <Card key={day}>
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-border/70 pb-2">
                    <span className="text-sm font-semibold text-foreground">{day}</span>
                    <Badge variant="neutral" className="tabular-nums">
                      {slots.length} period{slots.length === 1 ? "" : "s"}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {slots.map((slot) => (
                      <div
                        key={slot.id}
                        className="rounded-lg border border-border bg-zinc-50/70 dark:bg-zinc-900/50 p-3 space-y-1"
                      >
                        <div className="text-xs font-semibold text-foreground">
                          {subjectMap.get(slot.subject_id) ?? "Subject"}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {groupMap.get(slot.group_id) ?? terminology.batch}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground pt-0.5">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {to12h(slot.start_time)}–{to12h(slot.end_time)}
                          </span>
                          {slot.room && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {slot.room}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
