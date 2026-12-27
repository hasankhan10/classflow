"use client";

import * as React from "react";
import { FileText, Megaphone } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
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

export default function TeacherNoticesPage() {
  const isLive = isSupabaseConfigured();
  const [notices, setNotices] = React.useState<NoticeRow[]>([]);
  const [loading, setLoading] = React.useState(isLive);

  React.useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    fetch("/api/notices")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setNotices((data.notices ?? []) as NoticeRow[]);
      })
      .catch(() => toast.error("Could not load notices"))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLive]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notice Board"
        description="Official circulars, holiday announcements, exam dates, and PTM updates."
      />

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : notices.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No notices yet"
          description="Announcements posted by Admin or Clerk will appear here."
        />
      ) : (
        <div className="space-y-3">
          {notices.map((n) => (
            <Card key={n.id}>
              <CardContent className="p-4 space-y-1.5">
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
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
