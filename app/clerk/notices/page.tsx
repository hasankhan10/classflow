"use client";

import * as React from "react";
import { FileText, Loader2, Megaphone, Plus, Trash2, Upload, X } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";

type NoticeCategory = "general" | "holiday" | "exam" | "ptm";

interface NoticeRow {
  id: string;
  title: string;
  body: string;
  category: NoticeCategory;
  attachment_url: string | null;
  attachment_name: string | null;
  created_at: string;
}

const CAT_BADGE: Record<NoticeCategory, "neutral" | "warning" | "default" | "success"> = {
  general: "neutral",
  holiday: "success",
  exam: "warning",
  ptm: "default",
};

export default function ClerkNoticesPage() {
  const isLive = isSupabaseConfigured();
  const [notices, setNotices] = React.useState<NoticeRow[]>([]);
  const [loading, setLoading] = React.useState(isLive);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [category, setCategory] = React.useState<NoticeCategory>("general");
  const [pdfFile, setPdfFile] = React.useState<File | null>(null);
  const [posting, setPosting] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const loadNotices = React.useCallback(async () => {
    if (!isLive) return;
    setLoading(true);
    try {
      const res = await fetch("/api/notices");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load notices");
      setNotices((data.notices ?? []) as NoticeRow[]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load notices");
    } finally {
      setLoading(false);
    }
  }, [isLive]);

  React.useEffect(() => {
    const id = setTimeout(() => void loadNotices(), 0);
    return () => clearTimeout(id);
  }, [loadNotices]);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setPosting(true);
    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("body", body);
      fd.append("category", category);
      if (pdfFile) fd.append("file", pdfFile);

      const res = await fetch("/api/notices", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not post notice");
      setTitle("");
      setBody("");
      setCategory("general");
      setPdfFile(null);
      toast.success("Notice published");
      await loadNotices();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not post notice");
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch("/api/notices", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleteTarget.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not delete notice");
      setNotices((prev) => prev.filter((n) => n.id !== deleteTarget.id));
      toast.success("Notice deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete notice");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notice Board"
        description="Post circulars, holiday alerts, PTM reminders, and exam notices."
      />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form onSubmit={handlePost} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="notice-title">Title</Label>
                <Input
                  id="notice-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Winter Vacation Notice"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as NoticeCategory)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="holiday">Holiday</SelectItem>
                    <SelectItem value="exam">Exam</SelectItem>
                    <SelectItem value="ptm">PTM</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notice-body">Message</Label>
              <Input
                id="notice-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write the announcement details..."
                required
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-muted touch-manipulation">
                  <Upload className="h-3.5 w-3.5" />
                  Attach PDF (optional)
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setPdfFile(f);
                      e.target.value = "";
                    }}
                    className="sr-only"
                  />
                </label>
                {pdfFile && (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-xs text-foreground">
                    <FileText className="h-3.5 w-3.5 text-brand" />
                    <span className="max-w-[180px] truncate">{pdfFile.name}</span>
                    <button
                      type="button"
                      onClick={() => setPdfFile(null)}
                      className="text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-label="Remove PDF"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
              </div>
              <Button type="submit" size="sm" disabled={posting}>
                {posting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Publish Notice
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : notices.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No notices published yet"
          description="Use the form above to post your first announcement."
        />
      ) : (
        <div className="space-y-3">
          {notices.map((n) => (
            <Card key={n.id}>
              <CardContent className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {n.title}
                    </h3>
                    <Badge variant={CAT_BADGE[n.category]} className="capitalize">
                      {n.category}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {n.body}
                  </p>
                  {n.attachment_url && (
                    <a
                      href={n.attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2.5 py-1.5 text-[11px] font-medium text-foreground hover:bg-muted transition-colors"
                    >
                      <FileText className="h-3.5 w-3.5 text-brand shrink-0" />
                      <span className="max-w-[220px] truncate">
                        {n.attachment_name || "View Notice PDF"}
                      </span>
                    </a>
                  )}
                  <div className="text-[10px] text-muted-foreground tabular-nums">
                    {n.created_at.slice(0, 10)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ id: n.id, title: n.title })}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-red-500/10 hover:text-destructive cursor-pointer touch-manipulation"
                  aria-label={`Delete ${n.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete Notice"
        itemName={deleteTarget?.title}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
