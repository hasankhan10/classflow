"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  Calendar,
  FileSpreadsheet,
  Loader2,
  Send,
  Trash2,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { useTeacherData } from "@/components/providers/teacher-data-provider";
import { cn, getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/sonner";

function TeacherAcademicsContent() {
  const searchParams = useSearchParams();
  const { terminology } = useInstituteConfig();
  const {
    defaultToday,
    groups,
    academics,
    getStudentsInGroup,
    postHomework,
    saveTestMarks,
    deleteAcademicItem,
  } = useTeacherData();

  const initialTab =
    searchParams.get("tab") === "marks" ? "marks" : "homework";
  const initialGroup = searchParams.get("group");

  const [tab, setTab] = React.useState<"homework" | "marks">(initialTab);
  const [groupId, setGroupId] = React.useState<string>(() =>
    initialGroup && groups.some((g) => g.id === initialGroup)
      ? initialGroup
      : groups[0]?.id ?? ""
  );

  const activeGroupId =
    groups.some((g) => g.id === groupId) ? groupId : groups[0]?.id ?? "";

  const groupStudents = React.useMemo(
    () => (activeGroupId ? getStudentsInGroup(activeGroupId) : []),
    [activeGroupId, getStudentsInGroup]
  );

  // Daily Homework state
  const [hwTitle, setHwTitle] = React.useState("");
  const [hwContent, setHwContent] = React.useState("");
  const [hwDueDate, setHwDueDate] = React.useState(defaultToday);
  const [postingHw, setPostingHw] = React.useState(false);

  // Test Marks state (keyboard-friendly Tab / Enter grid)
  const [testTitle, setTestTitle] = React.useState("");
  const [maxMarks, setMaxMarks] = React.useState("100");
  const [testDate, setTestDate] = React.useState(defaultToday);
  const [scoreDrafts, setScoreDrafts] = React.useState<Record<string, string>>(
    {}
  );
  const [savingMarks, setSavingMarks] = React.useState(false);
  const scoreInputRefs = React.useRef<Array<HTMLInputElement | null>>([]);

  const numericMaxMarks = Math.max(1, Number(maxMarks) || 100);

  const markStats = React.useMemo(() => {
    const filled = groupStudents
      .map((s) => {
        const raw = scoreDrafts[`${activeGroupId}:${s.id}`];
        if (!raw || raw.trim() === "") return null;
        const val = Number(raw);
        return Number.isNaN(val) ? null : val;
      })
      .filter((v): v is number => v !== null);

    if (filled.length === 0) {
      return { count: 0, avg: null as number | null, top: null as number | null };
    }
    const avg = filled.reduce((a, b) => a + b, 0) / filled.length;
    const top = Math.max(...filled);
    return { count: filled.length, avg, top };
  }, [groupStudents, scoreDrafts, activeGroupId]);

  const handlePostHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim()) {
      toast.error("Enter a homework title");
      return;
    }
    setPostingHw(true);
    try {
      await postHomework({
        groupId: activeGroupId,
        title: hwTitle,
        content: hwContent,
        dueDate: hwDueDate,
      });
      setHwTitle("");
      setHwContent("");
      toast.success("Homework posted", {
        description: "Immediately visible on the Parent/Student portal.",
      });
    } catch {
      toast.error("Could not post homework");
    } finally {
      setPostingHw(false);
    }
  };

  const handleSaveMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testTitle.trim()) {
      toast.error(`Enter a ${terminology.test.toLowerCase()} title`);
      return;
    }

    const numericScores: Record<string, number> = {};
    for (const s of groupStudents) {
      const raw = scoreDrafts[`${activeGroupId}:${s.id}`];
      if (raw !== undefined && raw.trim() !== "") {
        const num = Number(raw);
        if (Number.isNaN(num) || num < 0 || num > numericMaxMarks) {
          toast.error(
            `Score for ${s.fullName} must be between 0 and ${numericMaxMarks}`
          );
          return;
        }
        numericScores[s.id] = num;
      }
    }

    if (Object.keys(numericScores).length === 0) {
      toast.error(`Enter at least one ${terminology.student.toLowerCase()} score`);
      return;
    }

    setSavingMarks(true);
    try {
      await saveTestMarks({
        groupId: activeGroupId,
        title: testTitle,
        maxMarks: numericMaxMarks,
        scores: numericScores,
        date: testDate,
      });
      setTestTitle("");
      setScoreDrafts({});
      toast.success(`${terminology.test} marks published`, {
        description: `Saved ${Object.keys(numericScores).length} score(s) for parents.`,
      });
    } catch {
      toast.error("Could not save marks");
    } finally {
      setSavingMarks(false);
    }
  };

  const handleScoreKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    idx: number
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const next = scoreInputRefs.current[idx + 1];
      if (next) {
        next.focus();
        next.select();
      }
    }
  };

  const homeworkItems = academics.filter((a) => a.type === "homework");
  const testItems = academics.filter((a) => a.type === "test_mark");

  return (
    <div className="space-y-5">
      <PageHeader
        title="Marks & Homework"
        description={`Post daily homework and enter ${terminology.test.toLowerCase()} marks quickly with keyboard shortcuts (Tab / Enter).`}
      />

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "homework" | "marks")}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex">
            <TabsTrigger value="homework" className="gap-1.5">
              <BookOpen className="h-3.5 w-3.5" />
              Daily Homework
            </TabsTrigger>
            <TabsTrigger value="marks" className="gap-1.5">
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Test Marks
            </TabsTrigger>
          </TabsList>

          <div className="w-full sm:w-56">
            <Select value={activeGroupId} onValueChange={setGroupId}>
              <SelectTrigger className="h-9 text-xs font-medium">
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
        </div>

        {/* Tab 1: Daily Homework */}
        <TabsContent value="homework" className="space-y-5 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Post Daily Homework</CardTitle>
              <CardDescription>
                Appears immediately on the Parent/Student portal for{" "}
                {groups.find((g) => g.id === activeGroupId)?.name ??
                  `selected ${terminology.batch.toLowerCase()}`}
                .
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePostHomework} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="space-y-1.5 sm:col-span-8">
                    <Label htmlFor="hw-title">Title *</Label>
                    <Input
                      id="hw-title"
                      value={hwTitle}
                      onChange={(e) => setHwTitle(e.target.value)}
                      placeholder="e.g., Electrostatics Exercise Sheet 04"
                      className="h-10"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-4">
                    <Label htmlFor="hw-due">Due Date</Label>
                    <Input
                      id="hw-due"
                      type="date"
                      value={hwDueDate}
                      onChange={(e) => setHwDueDate(e.target.value)}
                      className="h-10 tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="hw-note">Note / Worksheet Link</Label>
                  <textarea
                    id="hw-note"
                    value={hwContent}
                    onChange={(e) => setHwContent(e.target.value)}
                    rows={3}
                    placeholder="Instructions, textbook pages, or Google Drive / PDF link..."
                    className="flex w-full rounded-md border border-input bg-surface px-3 py-2 text-sm text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
                  />
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={postingHw}
                    className="w-full sm:w-auto h-10"
                  >
                    {postingHw ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Post Homework
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
              Recent Homework ({homeworkItems.length})
            </h3>
            {homeworkItems.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No homework posted yet"
                description="Use the quick form above to share daily assignments with parents."
              />
            ) : (
              homeworkItems.map((item) => {
                const grpName =
                  groups.find((g) => g.id === item.groupId)?.name ??
                  terminology.batch;
                return (
                  <Card key={item.id}>
                    <CardContent className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-semibold text-foreground">
                            {item.title}
                          </h4>
                          <Badge variant="secondary" className="text-[10px]">
                            {grpName}
                          </Badge>
                        </div>
                        {item.content && (
                          <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">
                            {item.content}
                          </p>
                        )}
                        {item.dueDate && (
                          <div className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                            <Calendar className="h-3 w-3" />
                            Due {item.dueDate}
                          </div>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                        aria-label="Delete homework"
                        onClick={async () => {
                          await deleteAcademicItem(item.id);
                          toast("Homework removed");
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>

        {/* Tab 2: Fast Keyboard-Friendly Test Marks Grid */}
        <TabsContent value="marks" className="space-y-5 mt-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Enter {terminology.test} Marks</CardTitle>
                  <CardDescription className="mt-1">
                    Press <kbd className="rounded border border-border bg-muted px-1 py-0.5 text-[10px]">Enter</kbd> or{" "}
                    <kbd className="rounded border border-border bg-muted px-1 py-0.5 text-[10px]">Tab</kbd> to jump to the next {terminology.student.toLowerCase()}.
                  </CardDescription>
                </div>
                {markStats.count > 0 && (
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <Badge variant="outline">
                      Avg: {markStats.avg?.toFixed(1)}/{numericMaxMarks}
                    </Badge>
                    <Badge variant="success">
                      Top: {markStats.top}/{numericMaxMarks}
                    </Badge>
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSaveMarks} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="space-y-1.5 sm:col-span-6">
                    <Label htmlFor="test-title">{terminology.test} Title *</Label>
                    <Input
                      id="test-title"
                      value={testTitle}
                      onChange={(e) => setTestTitle(e.target.value)}
                      placeholder="e.g., Unit Test #5 — Current Electricity"
                      className="h-10"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-3">
                    <Label htmlFor="test-max">Max Marks</Label>
                    <Input
                      id="test-max"
                      type="number"
                      min={1}
                      value={maxMarks}
                      onChange={(e) => setMaxMarks(e.target.value)}
                      className="h-10 tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-3">
                    <Label htmlFor="test-date">Test Date</Label>
                    <Input
                      id="test-date"
                      type="date"
                      value={testDate}
                      onChange={(e) => setTestDate(e.target.value)}
                      className="h-10 tabular-nums"
                    />
                  </div>
                </div>

                {/* Keyboard-Friendly Student Score Grid */}
                <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                  {groupStudents.map((student, idx) => {
                    const key = `${activeGroupId}:${student.id}`;
                    const raw = scoreDrafts[key] ?? "";
                    const num = raw.trim() !== "" ? Number(raw) : NaN;
                    const valid =
                      !Number.isNaN(num) && num >= 0 && num <= numericMaxMarks;
                    const pct = valid
                      ? Math.round((num / numericMaxMarks) * 100)
                      : null;

                    return (
                      <div
                        key={student.id}
                        className="flex flex-col gap-2.5 px-3.5 py-3 bg-surface hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar className="h-8 w-8 shrink-0">
                            <AvatarFallback className="bg-zinc-100 dark:bg-zinc-800 text-[10px] font-semibold">
                              {getInitials(student.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-foreground">
                              {student.fullName}
                            </div>
                            <div className="text-[11px] text-muted-foreground tabular-nums">
                              {student.admissionNo}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 shrink-0 sm:pl-2">
                          <Input
                            ref={(el) => {
                              scoreInputRefs.current[idx] = el;
                            }}
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={numericMaxMarks}
                            step="0.5"
                            value={raw}
                            onChange={(e) =>
                              setScoreDrafts((prev) => ({
                                ...prev,
                                [key]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => handleScoreKeyDown(e, idx)}
                            placeholder="—"
                            className={cn(
                              "h-10 w-24 sm:w-20 text-right font-semibold tabular-nums",
                              raw !== "" && !valid && "border-destructive ring-1 ring-destructive/30"
                            )}
                            aria-label={`Marks for ${student.fullName}`}
                          />
                          <span className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
                            / {numericMaxMarks}
                          </span>
                          <div className="w-12 text-right">
                            {pct !== null ? (
                              <Badge
                                variant={
                                  pct >= 75
                                    ? "success"
                                    : pct >= 45
                                    ? "warning"
                                    : "destructive"
                                }
                                className="tabular-nums text-[10px] px-1.5"
                              >
                                {pct}%
                              </Badge>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">
                                —
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={savingMarks}
                    className="w-full sm:w-auto h-10"
                  >
                    {savingMarks ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="h-4 w-4" />
                    )}
                    Publish Marks
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Recently Published Tests */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-0.5">
              Published {terminology.tests} ({testItems.length})
            </h3>
            {testItems.map((test) => {
              const vals = Object.values(test.scores);
              const avg =
                vals.length > 0
                  ? vals.reduce((a, b) => a + b, 0) / vals.length
                  : null;
              const top = vals.length > 0 ? Math.max(...vals) : null;
              const grpName =
                groups.find((g) => g.id === test.groupId)?.name ??
                terminology.batch;

              return (
                <Card key={test.id}>
                  <CardContent className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-foreground">
                          {test.title}
                        </h4>
                        <Badge variant="secondary" className="text-[10px]">
                          {grpName}
                        </Badge>
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                        {test.dueDate ?? "—"} • {vals.length} graded • Max{" "}
                        {test.maxMarks} marks
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {avg !== null && test.maxMarks && (
                        <Badge variant="outline" className="tabular-nums">
                          Avg {Math.round((avg / test.maxMarks) * 100)}%
                        </Badge>
                      )}
                      {top !== null && test.maxMarks && (
                        <Badge variant="success" className="tabular-nums">
                          Top {top}/{test.maxMarks}
                        </Badge>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive"
                        aria-label="Delete test"
                        onClick={async () => {
                          await deleteAcademicItem(test.id);
                          toast(`${terminology.test} removed`);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function TeacherAcademicsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[240px] items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <TeacherAcademicsContent />
    </Suspense>
  );
}
