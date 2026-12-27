"use client";

import * as React from "react";
import { FileSpreadsheet, Loader2, Plus, Trash2 } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

type TestRow = {
  id: string;
  group_id: string;
  groupName: string;
  title: string;
  max_marks: number | null;
  due_date: string | null;
  scoresCount: number;
};

type GroupOption = { id: string; name: string };

export default function TestsPage() {
  const { terminology } = useInstituteConfig();
  const isLive = isSupabaseConfigured();

  const [tests, setTests] = React.useState<TestRow[]>([]);
  const [groups, setGroups] = React.useState<GroupOption[]>([]);
  const [loading, setLoading] = React.useState(isLive);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [groupId, setGroupId] = React.useState("");
  const [maxMarks, setMaxMarks] = React.useState("100");
  const [dueDate, setDueDate] = React.useState("");

  const loadData = React.useCallback(async () => {
    if (!isLive) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const [testsRes, groupsRes] = await Promise.all([
        supabase
          .from("homework_and_marks")
          .select("*")
          .eq("type", "test_mark")
          .order("created_at", { ascending: false }),
        supabase.from("learning_groups").select("id, name").order("name"),
      ]);

      const groupList = (groupsRes.data ?? []) as GroupOption[];
      setGroups(groupList);
      const groupMap = new Map(groupList.map((g) => [g.id, g.name]));

      setTests(
        (testsRes.data ?? []).map((t) => ({
          id: t.id,
          group_id: t.group_id,
          groupName: groupMap.get(t.group_id) ?? "—",
          title: t.title,
          max_marks: t.max_marks,
          due_date: t.due_date,
          scoresCount: t.scores ? Object.keys(t.scores).length : 0,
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !groupId) {
      toast.error(`Enter a title and select a ${terminology.batch.toLowerCase()}`);
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("homework_and_marks").insert({
        group_id: groupId,
        type: "test_mark",
        title: title.trim(),
        max_marks: Math.max(1, Number(maxMarks) || 100),
        due_date: dueDate || null,
        scores: {},
      });
      if (error) throw error;
      toast.success(`${terminology.test} created`);
      setTitle("");
      setGroupId("");
      setMaxMarks("100");
      setDueDate("");
      setDialogOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create test");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("homework_and_marks").delete().eq("id", deleteTarget.id);
      if (error) throw error;
      setTests((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      toast.success(`${deleteTarget.name} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete test");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={terminology.tests}
        description={`Schedule ${terminology.tests.toLowerCase()} and track scores saved in Supabase.`}
        actions={
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Schedule {terminology.test}
          </Button>
        }
      />

      {loading ? (
        <Card className="overflow-hidden">
          <div className="divide-y divide-border/70">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="hidden sm:block h-3.5 w-20" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </Card>
      ) : tests.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title={`No ${terminology.tests.toLowerCase()} yet`}
          description={`Create a ${terminology.batch.toLowerCase()} first, then schedule your first ${terminology.test.toLowerCase()}.`}
          action={
            <Button size="sm" onClick={() => setDialogOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Schedule {terminology.test}
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{terminology.test}</TableHead>
                <TableHead>{terminology.batch}</TableHead>
                <TableHead className="hidden sm:table-cell">Date</TableHead>
                <TableHead className="text-right">Max Marks</TableHead>
                <TableHead className="text-right">Status</TableHead>
                <TableHead className="text-right">Delete</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tests.map((test) => (
                <TableRow key={test.id}>
                  <TableCell className="font-medium text-foreground">
                    {test.title}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {test.groupName}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-xs tabular-nums text-muted-foreground">
                    {test.due_date || "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {test.max_marks ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant={test.scoresCount > 0 ? "success" : "default"}>
                      {test.scoresCount > 0 ? `${test.scoresCount} graded` : "Scheduled"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: test.id, name: test.title })}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-destructive cursor-pointer touch-manipulation"
                      aria-label={`Delete ${test.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule {terminology.test}</DialogTitle>
            <DialogDescription>
              Creates a real assessment record in Supabase.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="test-title">Title</Label>
              <Input
                id="test-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Unit Test 1 — Kinematics"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>{terminology.batch}</Label>
              <Select value={groupId} onValueChange={setGroupId}>
                <SelectTrigger>
                  <SelectValue placeholder={`Select ${terminology.batch.toLowerCase()}`} />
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="test-marks">Max Marks</Label>
                <Input
                  id="test-marks"
                  type="number"
                  min="1"
                  value={maxMarks}
                  onChange={(e) => setMaxMarks(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="test-date">Date</Label>
                <Input
                  id="test-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || groups.length === 0}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save {terminology.test}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete ${terminology.test}`}
        itemName={deleteTarget?.name}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
