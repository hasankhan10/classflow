"use client";

import * as React from "react";
import {
  BookOpen,
  CalendarClock,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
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

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
type Day = (typeof DAYS)[number];

const DEFAULT_PERIODS = [
  { label: "Period 1", start: "09:00", end: "09:45" },
  { label: "Period 2", start: "09:45", end: "10:30" },
  { label: "Period 3", start: "10:45", end: "11:30" },
  { label: "Period 4", start: "11:30", end: "12:15" },
  { label: "Period 5", start: "13:00", end: "13:45" },
  { label: "Period 6", start: "13:45", end: "14:30" },
] as const;

type SubjectRow = { id: string; name: string; code: string | null };
type GroupOption = { id: string; name: string };
type TeacherOption = { id: string; full_name: string };
type RoutineRow = {
  id: string;
  group_id: string;
  subject_id: string;
  teacher_id: string | null;
  day_of_week: Day;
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

export default function RoutinesPage() {
  const { terminology } = useInstituteConfig();
  const isLive = isSupabaseConfigured();

  const [tab, setTab] = React.useState<"routine" | "subjects">("routine");
  const [loading, setLoading] = React.useState(isLive);
  const [subjects, setSubjects] = React.useState<SubjectRow[]>([]);
  const [routines, setRoutines] = React.useState<RoutineRow[]>([]);
  const [groups, setGroups] = React.useState<GroupOption[]>([]);
  const [teachers, setTeachers] = React.useState<TeacherOption[]>([]);
  const [filterGroup, setFilterGroup] = React.useState<string>("all");

  // Subject form
  const [subjectName, setSubjectName] = React.useState("");
  const [subjectCode, setSubjectCode] = React.useState("");
  const [savingSubject, setSavingSubject] = React.useState(false);

  // Routine dialog
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [groupId, setGroupId] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [teacherId, setTeacherId] = React.useState("none");
  const [day, setDay] = React.useState<Day>("Mon");
  const [startTime, setStartTime] = React.useState("09:00");
  const [endTime, setEndTime] = React.useState("10:00");
  const [room, setRoom] = React.useState("");
  const [savingRoutine, setSavingRoutine] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<{
    kind: "subject" | "routine";
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    if (!isLive) return;
    setLoading(true);
    try {
      const res = await fetch("/api/routines");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load routines");
      setSubjects(data.subjects ?? []);
      setRoutines(data.routines ?? []);
      const nextGroups = (data.groups ?? []) as GroupOption[];
      setGroups(nextGroups);
      setFilterGroup((prev) =>
        prev === "all" && nextGroups.length > 0 ? nextGroups[0].id : prev
      );
      setTeachers(data.teachers ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load routines");
    } finally {
      setLoading(false);
    }
  }, [isLive]);

  React.useEffect(() => {
    const id = setTimeout(() => void loadData(), 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const subjectMap = React.useMemo(
    () => new Map(subjects.map((s) => [s.id, s.name])),
    [subjects]
  );
  const teacherMap = React.useMemo(
    () => new Map(teachers.map((t) => [t.id, t.full_name])),
    [teachers]
  );

  const openCreate = (preset?: { day?: Day; start?: string; end?: string }) => {
    setEditingId(null);
    setGroupId(filterGroup !== "all" ? filterGroup : groups[0]?.id ?? "");
    setSubjectId(subjects[0]?.id ?? "");
    setTeacherId("none");
    setDay(preset?.day ?? "Mon");
    setStartTime(preset?.start ?? "09:00");
    setEndTime(preset?.end ?? "09:45");
    setRoom("");
    setDialogOpen(true);
  };

  const openEdit = (r: RoutineRow) => {
    setEditingId(r.id);
    setGroupId(r.group_id);
    setSubjectId(r.subject_id);
    setTeacherId(r.teacher_id ?? "none");
    setDay(r.day_of_week);
    setStartTime(r.start_time);
    setEndTime(r.end_time);
    setRoom(r.room ?? "");
    setDialogOpen(true);
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) return;
    setSavingSubject(true);
    try {
      const res = await fetch("/api/routines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "subject",
          name: subjectName.trim(),
          code: subjectCode.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add subject");
      setSubjectName("");
      setSubjectCode("");
      toast.success("Subject added");
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add subject");
    } finally {
      setSavingSubject(false);
    }
  };

  const handleSaveRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId || !subjectId) {
      toast.error(`Select a ${terminology.batch.toLowerCase()} and a subject`);
      return;
    }
    setSavingRoutine(true);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : { kind: "routine" }),
        group_id: groupId,
        subject_id: subjectId,
        teacher_id: teacherId === "none" ? null : teacherId,
        day_of_week: day,
        start_time: startTime,
        end_time: endTime,
        room: room.trim() || null,
      };
      const res = await fetch("/api/routines", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save routine slot");
      toast.success(editingId ? "Routine updated" : "Period added to routine");
      setDialogOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save routine");
    } finally {
      setSavingRoutine(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch("/api/routines", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: deleteTarget.kind, id: deleteTarget.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not delete");
      toast.success(`${deleteTarget.label} deleted`);
      if (deleteTarget.kind === "routine") setDialogOpen(false);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete");
    } finally {
      setDeleting(false);
    }
  };

  const filteredRoutines = routines.filter(
    (r) => filterGroup === "all" || r.group_id === filterGroup
  );

  // Merge default periods with any custom time slots already saved for this batch
  const timeColumns = React.useMemo(() => {
    const map = new Map<string, { label: string; start: string; end: string }>();
    DEFAULT_PERIODS.forEach((p) => {
      map.set(`${p.start}-${p.end}`, { label: p.label, start: p.start, end: p.end });
    });
    filteredRoutines.forEach((r) => {
      const key = `${r.start_time}-${r.end_time}`;
      if (!map.has(key)) {
        map.set(key, {
          label: "Custom",
          start: r.start_time,
          end: r.end_time,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.start.localeCompare(b.start));
  }, [filteredRoutines]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Routine & Subjects"
        description={`Manage reusable subjects and the weekly timetable for every ${terminology.batch.toLowerCase()}.`}
        actions={
          <Button
            size="sm"
            onClick={() => (tab === "routine" ? openCreate() : setTab("subjects"))}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Period
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList>
          <TabsTrigger value="routine" className="gap-1.5">
            <CalendarClock className="h-3.5 w-3.5" />
            Routine
          </TabsTrigger>
          <TabsTrigger value="subjects" className="gap-1.5">
            <BookOpen className="h-3.5 w-3.5" />
            Subjects ({subjects.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="routine" className="space-y-4 mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Select value={filterGroup} onValueChange={setFilterGroup}>
              <SelectTrigger className="w-full sm:w-64">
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
            {subjects.length === 0 && !loading && (
              <Button size="sm" variant="outline" onClick={() => setTab("subjects")}>
                <BookOpen className="h-3.5 w-3.5" />
                Add Subjects First
              </Button>
            )}
          </div>

          {loading ? (
            <Card className="overflow-hidden">
              <div className="p-4 space-y-2.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="grid grid-cols-7 gap-2">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ))}
              </div>
            </Card>
          ) : groups.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title={`No ${terminology.batches.toLowerCase()} yet`}
              description={`Create a ${terminology.batch.toLowerCase()} first to build its weekly timetable.`}
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[780px] border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-zinc-50/90 dark:bg-zinc-900/70">
                      <th className="sticky left-0 z-10 w-20 border-r border-border bg-zinc-50 dark:bg-zinc-900 px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Day
                      </th>
                      {timeColumns.map((col) => (
                        <th
                          key={`${col.start}-${col.end}`}
                          className="border-r border-border/70 last:border-r-0 px-2.5 py-2 text-center font-medium text-foreground min-w-[130px]"
                        >
                          <div className="text-[11px] font-semibold">{col.label}</div>
                          <div className="text-[10px] font-normal text-muted-foreground tabular-nums">
                            {to12h(col.start)}–{to12h(col.end)}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS.map((d) => (
                      <tr key={d} className="border-b border-border/70 last:border-b-0">
                        <td className="sticky left-0 z-10 border-r border-border bg-surface px-3 py-3 font-semibold text-foreground align-middle">
                          {d}
                        </td>
                        {timeColumns.map((col) => {
                          const slot = filteredRoutines.find(
                            (r) =>
                              r.day_of_week === d &&
                              r.start_time === col.start &&
                              r.end_time === col.end
                          );
                          return (
                            <td
                              key={`${d}-${col.start}-${col.end}`}
                              className="border-r border-border/60 last:border-r-0 p-1.5 align-top"
                            >
                              {slot ? (
                                <button
                                  type="button"
                                  onClick={() => openEdit(slot)}
                                  className="group flex h-full min-h-[76px] w-full flex-col justify-between rounded-lg border border-brand/25 bg-brand-soft/60 p-2 text-left transition-colors hover:border-brand hover:bg-brand-soft cursor-pointer touch-manipulation"
                                >
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="text-xs font-semibold text-foreground leading-tight line-clamp-2">
                                      {subjectMap.get(slot.subject_id) ?? "Subject"}
                                    </span>
                                    <Pencil className="h-3 w-3 shrink-0 text-muted-foreground opacity-60 group-hover:opacity-100" />
                                  </div>
                                  <div className="mt-1.5 space-y-0.5 text-[10px] text-muted-foreground">
                                    <div className="flex items-center gap-1 truncate">
                                      <User className="h-2.5 w-2.5 shrink-0" />
                                      <span className="truncate">
                                        {slot.teacher_id
                                          ? teacherMap.get(slot.teacher_id) ?? "—"
                                          : "Unassigned"}
                                      </span>
                                    </div>
                                    {slot.room && (
                                      <div className="flex items-center gap-1 truncate">
                                        <MapPin className="h-2.5 w-2.5 shrink-0" />
                                        <span className="truncate">{slot.room}</span>
                                      </div>
                                    )}
                                  </div>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCreate({ day: d, start: col.start, end: col.end })
                                  }
                                  className="flex h-full min-h-[76px] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border/80 bg-transparent p-2 text-[11px] font-medium text-muted-foreground/70 transition-colors hover:border-brand/50 hover:bg-muted/60 hover:text-foreground cursor-pointer touch-manipulation"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Set</span>
                                </button>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="subjects" className="space-y-4 mt-4">
          <Card>
            <CardContent className="p-4">
              <form
                onSubmit={handleAddSubject}
                className="flex flex-col gap-3 sm:flex-row sm:items-end"
              >
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="subj-name">Subject Name</Label>
                  <Input
                    id="subj-name"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    placeholder="e.g., Mathematics, Physics, English"
                    required
                  />
                </div>
                <div className="w-full sm:w-40 space-y-1.5">
                  <Label htmlFor="subj-code">Code (optional)</Label>
                  <Input
                    id="subj-code"
                    value={subjectCode}
                    onChange={(e) => setSubjectCode(e.target.value)}
                    placeholder="e.g., MATH-10"
                  />
                </div>
                <Button type="submit" disabled={savingSubject} className="w-full sm:w-auto">
                  {savingSubject ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Add Subject
                </Button>
              </form>
            </CardContent>
          </Card>

          {subjects.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No subjects yet"
              description="Add subjects above so you can reuse them across every class or batch routine."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.map((s) => (
                <Card key={s.id}>
                  <CardContent className="flex items-center justify-between gap-2 p-4">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">
                        {s.name}
                      </div>
                      {s.code && (
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {s.code}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({ kind: "subject", id: s.id, label: s.name })
                      }
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-red-500/10 hover:text-destructive cursor-pointer touch-manipulation"
                      aria-label={`Delete ${s.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Period" : "Add Period"}</DialogTitle>
            <DialogDescription>
              Schedule a subject, {terminology.teacher.toLowerCase()}, and time slot.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveRoutine} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{terminology.batch}</Label>
                <Select value={groupId} onValueChange={setGroupId}>
                  <SelectTrigger>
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
              <div className="space-y-1.5">
                <Label>Subject</Label>
                <Select value={subjectId} onValueChange={setSubjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Day</Label>
                <Select value={day} onValueChange={(v) => setDay(v as Day)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DAYS.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{terminology.teacher}</Label>
                <Select value={teacherId} onValueChange={setTeacherId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {teachers.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="r-start">Start Time</Label>
                <Input
                  id="r-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="r-end">End Time</Label>
                <Input
                  id="r-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="r-room">Room (optional)</Label>
              <Input
                id="r-room"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="e.g., Room 204"
              />
            </div>

            <DialogFooter className="sm:justify-between">
              {editingId ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() =>
                    setDeleteTarget({
                      kind: "routine",
                      id: editingId,
                      label: subjectMap.get(subjectId) ?? "Period",
                    })
                  }
                >
                  <Trash2 className="h-4 w-4" />
                  Clear Slot
                </Button>
              ) : (
                <span />
              )}
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={savingRoutine || groups.length === 0 || subjects.length === 0}
                >
                  {savingRoutine && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingId ? "Save Changes" : "Add Period"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={deleteTarget?.kind === "subject" ? "Delete Subject" : "Delete Period"}
        itemName={deleteTarget?.label}
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
