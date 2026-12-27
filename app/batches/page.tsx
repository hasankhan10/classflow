"use client";

import * as React from "react";
import { Clock, IndianRupee, Layers, Loader2, Pencil, Plus, Trash2, User } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatINR } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

type BatchRow = {
  id: string;
  name: string;
  timing: string | null;
  default_fee: number;
  teacher_id: string | null;
  status: "active" | "upcoming" | "archived";
  enrolledCount: number;
  teacherName: string;
};

type TeacherOption = { id: string; full_name: string };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function to12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${mStr ?? "00"} ${suffix}`;
}

function to24h(label: string): string {
  const m = label.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return "";
  let h = Number(m[1]);
  if (m[3].toUpperCase() === "PM" && h < 12) h += 12;
  if (m[3].toUpperCase() === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

function formatTiming(days: string[], start: string, end: string): string | null {
  const dayStr = days.length === 7 ? "Daily" : days.join(", ");
  const timeStr = start && end ? `${to12h(start)}–${to12h(end)}` : start ? to12h(start) : "";
  return [dayStr, timeStr].filter(Boolean).join(" • ") || null;
}

function parseTiming(timing: string | null): { days: string[]; start: string; end: string } {
  if (!timing) return { days: ["Mon", "Tue", "Wed", "Thu", "Fri"], start: "09:00", end: "10:30" };
  const days = timing.includes("Daily")
    ? [...DAYS]
    : DAYS.filter((d) => timing.includes(d));
  const times = timing.match(/\d{1,2}:\d{2}\s*(?:AM|PM)/gi) ?? [];
  return {
    days: days.length ? days : [],
    start: times[0] ? to24h(times[0]) : "",
    end: times[1] ? to24h(times[1]) : "",
  };
}

export default function BatchesPage() {
  const { terminology } = useInstituteConfig();
  const isLive = isSupabaseConfigured();

  const [tab, setTab] = React.useState<"active" | "upcoming" | "archived">("active");
  const [batches, setBatches] = React.useState<BatchRow[]>([]);
  const [teachers, setTeachers] = React.useState<TeacherOption[]>([]);
  const [loading, setLoading] = React.useState(isLive);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const [name, setName] = React.useState("");
  const [selectedDays, setSelectedDays] = React.useState<string[]>(["Mon", "Tue", "Wed", "Thu", "Fri"]);
  const [startTime, setStartTime] = React.useState("09:00");
  const [endTime, setEndTime] = React.useState("10:30");
  const [defaultFee, setDefaultFee] = React.useState("0");
  const [status, setStatus] = React.useState<"active" | "upcoming" | "archived">("active");
  const [teacherId, setTeacherId] = React.useState("none");

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setSelectedDays(["Mon", "Tue", "Wed", "Thu", "Fri"]);
    setStartTime("09:00");
    setEndTime("10:30");
    setDefaultFee("0");
    setStatus("active");
    setTeacherId("none");
    setDialogOpen(true);
  };

  const openEdit = (batch: BatchRow) => {
    const parsed = parseTiming(batch.timing);
    setEditingId(batch.id);
    setName(batch.name);
    setSelectedDays(parsed.days);
    setStartTime(parsed.start);
    setEndTime(parsed.end);
    setDefaultFee(String(batch.default_fee));
    setStatus(batch.status);
    setTeacherId(batch.teacher_id ?? "none");
    setDialogOpen(true);
  };

  const toggleDay = (day: string) => {
    setSelectedDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : DAYS.filter((d) => prev.includes(d) || d === day)
    );
  };

  const loadData = React.useCallback(async () => {
    if (!isLive) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const [groupsRes, enrollmentsRes, profilesRes] = await Promise.all([
        supabase.from("learning_groups").select("*").order("created_at", { ascending: false }),
        supabase.from("enrollments").select("group_id"),
        supabase.from("profiles").select("id, full_name").in("role", ["teacher", "admin"]),
      ]);

      const teacherMap = new Map<string, string>();
      const teacherList = (profilesRes.data ?? []) as TeacherOption[];
      teacherList.forEach((p) => teacherMap.set(p.id, p.full_name));
      setTeachers(teacherList);

      const countMap = new Map<string, number>();
      (enrollmentsRes.data ?? []).forEach((e: { group_id: string }) => {
        countMap.set(e.group_id, (countMap.get(e.group_id) ?? 0) + 1);
      });

      setBatches(
        (groupsRes.data ?? []).map((g) => ({
          id: g.id,
          name: g.name,
          timing: g.timing,
          default_fee: Number(g.default_fee ?? 0),
          teacher_id: g.teacher_id,
          status: g.status,
          enrolledCount: countMap.get(g.id) ?? 0,
          teacherName: g.teacher_id ? teacherMap.get(g.teacher_id) ?? "Unassigned" : "Unassigned",
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [isLive]);

  React.useEffect(() => {
    const id = setTimeout(() => void loadData(), 0);
    return () => clearTimeout(id);
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error(`Enter a ${terminology.batch.toLowerCase()} name`);
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        name: name.trim(),
        timing: formatTiming(selectedDays, startTime, endTime),
        default_fee: Math.max(0, Number(defaultFee) || 0),
        status,
        teacher_id: teacherId === "none" ? null : teacherId,
      };
      const { error } = editingId
        ? await supabase.from("learning_groups").update(payload).eq("id", editingId)
        : await supabase.from("learning_groups").insert(payload);
      if (error) throw error;
      toast.success(editingId ? `${terminology.batch} updated` : `${terminology.batch} created`);
      setDialogOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not save ${terminology.batch.toLowerCase()}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("learning_groups").delete().eq("id", deleteTarget.id);
      if (error) throw error;
      setBatches((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      toast.success(`${deleteTarget.name} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete batch");
    } finally {
      setDeleting(false);
    }
  };

  const items = batches.filter((b) => b.status === tab);

  return (
    <div className="space-y-5">
      <PageHeader
        title={terminology.batches}
        description={`Create and manage schedules, fees, and assigned ${terminology.teachers.toLowerCase()}.`}
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            New {terminology.batch}
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3.5 w-48" />
                  <Skeleton className="h-3.5 w-28" />
                </div>
                <div className="flex items-center justify-between border-t border-border/70 pt-3">
                  <Skeleton className="h-3 w-24" />
                  <div className="flex gap-1">
                    <Skeleton className="h-8 w-8 rounded-md" />
                    <Skeleton className="h-8 w-8 rounded-md" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Layers}
          title={`No ${tab} ${terminology.batches.toLowerCase()}`}
          description={`Create your first ${terminology.batch.toLowerCase()} to start enrolling ${terminology.students.toLowerCase()}.`}
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              New {terminology.batch}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((batch) => (
            <Card key={batch.id} className="flex flex-col justify-between">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-foreground">
                      {batch.name}
                    </h3>
                  </div>
                  <Badge
                    variant={batch.status === "active" ? "success" : "secondary"}
                    className="capitalize shrink-0"
                  >
                    {batch.status}
                  </Badge>
                </div>

                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <User className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {terminology.teacher}:{" "}
                      <span className="font-medium text-foreground">
                        {batch.teacherName}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>{batch.timing || "Schedule not set"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <IndianRupee className="h-3.5 w-3.5 shrink-0" />
                    <span className="tabular-nums">
                      Fee: <span className="font-medium text-foreground">{formatINR(batch.default_fee)}</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border/70 pt-3">
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {batch.enrolledCount} {terminology.students.toLowerCase()} enrolled
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(batch)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer touch-manipulation"
                      aria-label={`Edit ${batch.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: batch.id, name: batch.name })}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-destructive cursor-pointer touch-manipulation"
                      aria-label={`Delete ${batch.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId ? `Edit ${terminology.batch}` : `New ${terminology.batch}`}
            </DialogTitle>
            <DialogDescription>
              Saved directly to your Supabase database.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="batch-name">Name</Label>
              <Input
                id="batch-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., JEE Morning Batch A"
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Schedule Days</Label>
                <div className="flex gap-1.5">
                  {[
                    { label: "Mon–Fri", days: ["Mon", "Tue", "Wed", "Thu", "Fri"] },
                    { label: "Daily", days: [...DAYS] },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setSelectedDays(preset.days)}
                      className="rounded border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer touch-manipulation"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {DAYS.map((day) => {
                  const active = selectedDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={cn(
                        "flex h-9 items-center justify-center rounded-md border text-[11px] font-medium transition-colors cursor-pointer touch-manipulation",
                        active
                          ? "border-brand bg-brand text-brand-foreground"
                          : "border-border bg-surface text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="batch-start">Start Time</Label>
                <Input
                  id="batch-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="batch-end">End Time</Label>
                <Input
                  id="batch-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="batch-fee">Default Fee (₹)</Label>
                <Input
                  id="batch-fee"
                  type="number"
                  min="0"
                  value={defaultFee}
                  onChange={(e) => setDefaultFee(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="upcoming">Upcoming</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Assign {terminology.teacher}</Label>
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

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingId ? "Save Changes" : `Create ${terminology.batch}`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete ${terminology.batch}`}
        itemName={deleteTarget?.name}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
