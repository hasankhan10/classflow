"use client";

import * as React from "react";
import Link from "next/link";
import { Mail, Phone, Plus, SlidersHorizontal } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { PLACEHOLDER_FACULTY } from "@/lib/mock-data";
import { getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/sonner";

export default function FacultyPage() {
  const { config, terminology } = useInstituteConfig();

  if (!config.flags.multiTeacher) {
    return (
      <EmptyState
        icon={SlidersHorizontal}
        title={`Multi-${terminology.teacher} mode is disabled`}
        description="Home Tuition presets default to solo tutor mode. Enable Multi-Teacher Roster in Settings if your team grows."
        action={
          <Button size="sm" asChild>
            <Link href="/admin/settings">Open Settings</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={terminology.teachers}
        description={`Manage ${terminology.teacher.toLowerCase()} profiles, subjects, and assigned ${terminology.batches.toLowerCase()}.`}
        actions={
          <Button
            size="sm"
            onClick={() => toast(`Invite ${terminology.teacher} (preview)`)}
          >
            <Plus className="h-3.5 w-3.5" />
            Add {terminology.teacher}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {PLACEHOLDER_FACULTY.map((member) => (
          <Card key={member.id}>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarFallback className="bg-brand-soft text-brand text-xs font-semibold">
                      {getInitials(member.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-foreground">
                      {member.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {member.role}
                    </div>
                  </div>
                </div>
                <Badge
                  variant={member.status === "active" ? "success" : "warning"}
                >
                  {member.status === "active" ? "Active" : "On Leave"}
                </Badge>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {member.subjects.map((subj) => (
                  <Badge key={subj} variant="secondary">
                    {subj}
                  </Badge>
                ))}
                <Badge variant="outline" className="tabular-nums">
                  {member.batchesCount} {terminology.batches}
                </Badge>
              </div>

              <div className="grid grid-cols-1 gap-1.5 border-t border-border/70 pt-3 text-xs text-muted-foreground sm:grid-cols-2">
                <div className="flex items-center gap-2 tabular-nums">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{member.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{member.email}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
