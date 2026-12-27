"use client";

import * as React from "react";
import { Loader2, Phone, Plus, Trash2, UserPlus } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { DbEnquiryStatus } from "@/lib/supabase/types";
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

type EnquiryRow = {
  id: string;
  student_name: string;
  phone: string;
  interested_group: string | null;
  source: string | null;
  demo_date: string | null;
  status: DbEnquiryStatus;
  notes: string | null;
};

const STATUS_LABEL: Record<DbEnquiryStatus, string> = {
  new: "New",
  demo_scheduled: "Demo Scheduled",
  admitted: "Admitted",
  closed: "Closed",
};

export default function EnquiriesPage() {
  const { terminology } = useInstituteConfig();
  const isLive = isSupabaseConfigured();

  const [enquiries, setEnquiries] = React.useState<EnquiryRow[]>([]);
  const [stage, setStage] = React.useState<"all" | DbEnquiryStatus>("all");
  const [loading, setLoading] = React.useState(isLive);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const [studentName, setStudentName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [interestedGroup, setInterestedGroup] = React.useState("");
  const [source, setSource] = React.useState("Walk-in");
  const [demoDate, setDemoDate] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const loadData = React.useCallback(async () => {
    if (!isLive) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from("enquiries")
        .select("*")
        .order("created_at", { ascending: false });
      setEnquiries((data ?? []) as EnquiryRow[]);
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
    if (!studentName.trim() || !phone.trim()) {
      toast.error("Enter name and phone number");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("enquiries").insert({
        student_name: studentName.trim(),
        phone: phone.trim(),
        interested_group: interestedGroup.trim() || null,
        source: source.trim() || null,
        demo_date: demoDate || null,
        notes: notes.trim() || null,
        status: "new",
      });
      if (error) throw error;
      toast.success(`${terminology.enquiry} added`);
      setStudentName("");
      setPhone("");
      setInterestedGroup("");
      setSource("Walk-in");
      setDemoDate("");
      setNotes("");
      setDialogOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add enquiry");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatus: DbEnquiryStatus) => {
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("enquiries")
        .update({ status: nextStatus })
        .eq("id", id);
      if (error) throw error;
      setEnquiries((prev) =>
        prev.map((e) => (e.id === id ? { ...e, status: nextStatus } : e))
      );
      toast.success(`Updated to ${STATUS_LABEL[nextStatus]}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update status");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("enquiries").delete().eq("id", deleteTarget.id);
      if (error) throw error;
      setEnquiries((prev) => prev.filter((e) => e.id !== deleteTarget.id));
      toast.success(`${deleteTarget.name} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete enquiry");
    } finally {
      setDeleting(false);
    }
  };

  const filtered = enquiries.filter((e) =>
    stage === "all" ? true : e.status === stage
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title={terminology.enquiries}
        description="Track prospective walk-ins, phone leads, demo sessions, and admissions."
        actions={
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New {terminology.enquiry}
          </Button>
        }
      />

      <Tabs value={stage} onValueChange={(v) => setStage(v as typeof stage)}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="new">New</TabsTrigger>
          <TabsTrigger value="demo_scheduled">Demo Scheduled</TabsTrigger>
          <TabsTrigger value="admitted">Admitted</TabsTrigger>
          <TabsTrigger value="closed">Closed</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <Skeleton className="h-3.5 w-28" />
                <div className="flex items-center justify-between border-t border-border/70 pt-3">
                  <Skeleton className="h-8 w-32 rounded-md" />
                  <Skeleton className="h-8 w-8 rounded-md" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title={`No ${terminology.enquiries.toLowerCase()} yet`}
          description="Add an enquiry manually or submit one from the public Admissions form."
          action={
            <Button size="sm" onClick={() => setDialogOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New {terminology.enquiry}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((lead) => (
            <Card key={lead.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground truncate">
                      {lead.student_name}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5 truncate">
                      {lead.interested_group || "General enquiry"}
                    </div>
                  </div>
                  <Badge
                    variant={
                      lead.status === "admitted"
                        ? "success"
                        : lead.status === "demo_scheduled"
                        ? "default"
                        : lead.status === "closed"
                        ? "secondary"
                        : "neutral"
                    }
                  >
                    {STATUS_LABEL[lead.status]}
                  </Badge>
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>{lead.phone}</span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                  <Select
                    value={lead.status}
                    onValueChange={(v) =>
                      handleStatusChange(lead.id, v as DbEnquiryStatus)
                    }
                  >
                    <SelectTrigger className="h-8 text-xs w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="demo_scheduled">Demo Scheduled</SelectItem>
                      <SelectItem value="admitted">Admitted</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ id: lead.id, name: lead.student_name })}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-destructive cursor-pointer touch-manipulation"
                    aria-label={`Delete ${lead.student_name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New {terminology.enquiry}</DialogTitle>
            <DialogDescription>
              Saved directly to your Supabase enquiries table.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="enq-name">Student Name</Label>
                <Input
                  id="enq-name"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="enq-phone">Phone</Label>
                <Input
                  id="enq-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98201 00000"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="enq-group">Interested {terminology.batch}</Label>
                <Input
                  id="enq-group"
                  value={interestedGroup}
                  onChange={(e) => setInterestedGroup(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="enq-source">Source</Label>
                <Input
                  id="enq-source"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="enq-date">Demo Date</Label>
                <Input
                  id="enq-date"
                  type="date"
                  value={demoDate}
                  onChange={(e) => setDemoDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="enq-notes">Notes</Label>
                <Input
                  id="enq-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save {terminology.enquiry}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete ${terminology.enquiry}`}
        itemName={deleteTarget?.name}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
