"use client";

import * as React from "react";
import Link from "next/link";
import {
  BookOpen,
  CalendarCheck2,
  ChevronRight,
  Clock,
  MessageCircle,
  Phone,
  Users,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import {
  useTeacherData,
  type TeacherGroup,
} from "@/components/providers/teacher-data-provider";
import { normalizeIndianPhone } from "@/lib/admin/whatsapp";
import { getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { EmptyState } from "@/components/ui/empty-state";

export default function TeacherClassesPage() {
  const { terminology, config } = useInstituteConfig();
  const {
    isLiveSupabase,
    teacherName,
    groups,
    getStudentsInGroup,
    attendance,
  } = useTeacherData();

  const [selectedGroup, setSelectedGroup] = React.useState<TeacherGroup | null>(
    null
  );

  const rosterStudents = React.useMemo(
    () => (selectedGroup ? getStudentsInGroup(selectedGroup.id) : []),
    [selectedGroup, getStudentsInGroup]
  );

  const getGroupAvgAttendance = (groupId: string): number | null => {
    const records = attendance.filter((a) => a.groupId === groupId);
    if (records.length === 0) return null;
    const present = records.filter(
      (r) => r.status === "present" || r.status === "late"
    ).length;
    return Math.round((present / records.length) * 100);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`My ${terminology.batches}`}
        description={`Assigned ${terminology.batches.toLowerCase()} for ${teacherName}. Tap any card to view roster and call or WhatsApp parents.`}
        badge={
          <Badge variant={isLiveSupabase ? "success" : "outline"} className="text-[10px]">
            {isLiveSupabase ? "Live • RLS Scoped" : "Assigned Only (Demo)"}
          </Badge>
        }
      />

      {groups.length === 0 ? (
        <EmptyState
          icon={Users}
          title={`No ${terminology.batches.toLowerCase()} assigned yet`}
          description="Ask your institute admin to assign you to a batch or class."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {groups.map((group) => {
            const members = getStudentsInGroup(group.id);
            const avg = getGroupAvgAttendance(group.id);

            return (
              <Card
                key={group.id}
                onClick={() => setSelectedGroup(group)}
                className="group cursor-pointer transition-all duration-150 hover:border-zinc-300 dark:hover:border-zinc-700 active:scale-[0.99]"
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="truncate text-base font-semibold tracking-tight text-foreground">
                          {group.name}
                        </h2>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{group.timing}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant="success" className="capitalize">
                        {group.status}
                      </Badge>
                      <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </div>

                  {/* Stats strip */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-lg border border-border/80 bg-zinc-50/70 dark:bg-zinc-900/40 px-3 py-2.5">
                      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        {terminology.students}
                      </div>
                      <div className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
                        {members.length}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/80 bg-zinc-50/70 dark:bg-zinc-900/40 px-3 py-2.5">
                      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        Avg Attendance
                      </div>
                      <div className="mt-0.5 text-lg font-semibold text-foreground tabular-nums">
                        {avg !== null ? `${avg}%` : "—"}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions (stopPropagation so tapping buttons navigates directly) */}
                  <div
                    className="grid grid-cols-2 gap-2 pt-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button size="sm" asChild className="h-10 text-xs">
                      <Link href={`/teacher/attendance?group=${group.id}`}>
                        <CalendarCheck2 className="h-3.5 w-3.5" />
                        Mark Attendance
                      </Link>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                      className="h-10 text-xs"
                    >
                      <Link
                        href={`/teacher/academics?group=${group.id}&tab=homework`}
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Post Homework
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Slide-over Roster Sheet with 1-tap Call / WhatsApp Parent buttons */}
      <Sheet
        open={Boolean(selectedGroup)}
        onOpenChange={(open) => {
          if (!open) setSelectedGroup(null);
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-[420px] flex flex-col p-0 overflow-hidden"
        >
          {selectedGroup && (
            <>
              <SheetHeader className="border-b border-border/80 p-5 pb-4">
                <SheetTitle className="text-base pr-6">
                  {selectedGroup.name}
                </SheetTitle>
                <SheetDescription className="flex flex-wrap items-center gap-1.5">
                  <span>{selectedGroup.timing}</span>
                  <span>•</span>
                  <span className="tabular-nums font-medium text-foreground">
                    {rosterStudents.length} {terminology.students.toLowerCase()}
                  </span>
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto divide-y divide-border/80">
                {rosterStudents.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground">
                    No active {terminology.students.toLowerCase()} enrolled in
                    this {terminology.batch.toLowerCase()}.
                  </div>
                ) : (
                  rosterStudents.map((student) => {
                    const parentNumber = student.guardianPhone || student.phone;
                    const waDigits = normalizeIndianPhone(parentNumber);
                    const waMsg = encodeURIComponent(
                      `Hello ${
                        student.guardianName || "Parent"
                      }, this is ${teacherName} from ${config.name} regarding ${
                        student.fullName
                      } (${selectedGroup.name}).`
                    );
                    const telHref = `tel:${parentNumber.replace(/\s+/g, "")}`;
                    const waHref = `https://wa.me/${waDigits}?text=${waMsg}`;

                    return (
                      <div
                        key={student.id}
                        className="flex items-center justify-between gap-3 p-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="h-10 w-10 shrink-0">
                            <AvatarFallback className="bg-brand-soft text-brand text-xs font-semibold">
                              {getInitials(student.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-foreground">
                              {student.fullName}
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground tabular-nums">
                              {student.guardianName || "Guardian"} •{" "}
                              {parentNumber || "No phone"}
                            </div>
                          </div>
                        </div>

                        {parentNumber && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              variant="outline"
                              size="icon"
                              asChild
                              className="h-10 w-10 rounded-full"
                              title={`Call ${student.guardianName || "parent"}`}
                            >
                              <a href={telHref} aria-label="Call parent">
                                <Phone className="h-4 w-4 text-foreground" />
                              </a>
                            </Button>
                            <Button
                              variant="soft"
                              size="icon"
                              asChild
                              className="h-10 w-10 rounded-full border-emerald-500/25 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
                              title={`WhatsApp ${student.guardianName || "parent"}`}
                            >
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="WhatsApp parent"
                              >
                                <MessageCircle className="h-4 w-4" />
                              </a>
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="border-t border-border p-4 grid grid-cols-2 gap-2 bg-surface">
                <Button asChild className="h-10">
                  <Link href={`/teacher/attendance?group=${selectedGroup.id}`}>
                    <CalendarCheck2 className="h-4 w-4" />
                    Attendance
                  </Link>
                </Button>
                <Button variant="outline" asChild className="h-10">
                  <Link
                    href={`/teacher/academics?group=${selectedGroup.id}&tab=homework`}
                  >
                    <BookOpen className="h-4 w-4" />
                    Homework
                  </Link>
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
