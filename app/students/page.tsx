"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Search, SlidersHorizontal, Users } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import {
  PLACEHOLDER_BATCHES,
  PLACEHOLDER_STUDENTS,
  type PlaceholderStudent,
} from "@/lib/mock-data";
import { formatINR, getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";

const studentSchema = z.object({
  name: z.string().min(2, "Enter student full name"),
  guardian: z.string().min(2, "Enter parent or guardian name"),
  phone: z.string().min(10, "Enter a valid 10-digit phone number"),
  batch: z.string().min(1, "Select an assigned group"),
});

type StudentFormValues = z.infer<typeof studentSchema>;

export default function StudentsPage() {
  const { terminology } = useInstituteConfig();
  const [students, setStudents] = React.useState<PlaceholderStudent[]>(PLACEHOLDER_STUDENTS);
  const [query, setQuery] = React.useState("");
  const [tab, setTab] = React.useState<"all" | "active" | "trial" | "overdue">("all");
  const [showSkeleton, setShowSkeleton] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);

  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      name: "",
      guardian: "",
      phone: "+91 ",
      batch: PLACEHOLDER_BATCHES[0]?.name ?? "",
    },
  });

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (tab === "active" && s.status !== "active") return false;
      if (tab === "trial" && s.status !== "trial") return false;
      if (tab === "overdue" && s.feeStatus !== "overdue") return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.batch.toLowerCase().includes(q) ||
        s.guardian.toLowerCase().includes(q)
      );
    });
  }, [students, query, tab]);

  const onSubmit = (values: StudentFormValues) => {
    const nextIndex = students.length + 50;
    const nextStudent: PlaceholderStudent = {
      id: `stu-local-${nextIndex}`,
      rollNo: `CF-2026-0${nextIndex}`,
      name: values.name,
      batch: values.batch,
      guardian: values.guardian,
      phone: values.phone,
      attendancePct: 100,
      feeStatus: "pending",
      feeDue: 12000,
      status: "active",
    };
    setStudents((prev) => [nextStudent, ...prev]);
    setDialogOpen(false);
    form.reset();
    toast.success(`${values.name} added (local preview)`, {
      description: `Assigned to ${values.batch}. Not persisted until Supabase is wired.`,
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={terminology.students}
        description={`Directory of enrolled ${terminology.students.toLowerCase()}, ${terminology.batch.toLowerCase()} assignments, attendance, and fee status.`}
        badge={
          <Badge variant="neutral" className="tabular-nums">
            {students.length} total
          </Badge>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSkeleton((s) => !s)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {showSkeleton ? "Show Data" : "Preview Skeleton"}
            </Button>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  Add {terminology.student}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add {terminology.student}</DialogTitle>
                  <DialogDescription>
                    Validated with React Hook Form + Zod. Saves optimistically in
                    UI preview mode.
                  </DialogDescription>
                </DialogHeader>
                <form
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="space-y-4 py-1"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="student-name">Full name</Label>
                    <Input
                      id="student-name"
                      placeholder="e.g., Aarav Verma"
                      {...form.register("name")}
                    />
                    {form.formState.errors.name && (
                      <p className="text-[11px] text-destructive">
                        {form.formState.errors.name.message}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="guardian-name">Parent / Guardian</Label>
                      <Input
                        id="guardian-name"
                        placeholder="e.g., Suresh Verma"
                        {...form.register("guardian")}
                      />
                      {form.formState.errors.guardian && (
                        <p className="text-[11px] text-destructive">
                          {form.formState.errors.guardian.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="student-phone">Phone number</Label>
                      <Input
                        id="student-phone"
                        placeholder="+91 98201 44120"
                        {...form.register("phone")}
                      />
                      {form.formState.errors.phone && (
                        <p className="text-[11px] text-destructive">
                          {form.formState.errors.phone.message}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Assign {terminology.batch}</Label>
                    <Controller
                      control={form.control}
                      name="batch"
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={`Select ${terminology.batch}`} />
                          </SelectTrigger>
                          <SelectContent>
                            {PLACEHOLDER_BATCHES.map((b) => (
                              <SelectItem key={b.id} value={b.name}>
                                {b.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                  <DialogFooter className="pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit">Add {terminology.student}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </>
        }
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as typeof tab)}
          className="w-full sm:w-auto"
        >
          <TabsList className="w-full sm:w-auto grid grid-cols-4 sm:inline-flex">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="trial">Trial</TabsTrigger>
            <TabsTrigger value="overdue">Fee Due</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Filter by name, ID, ${terminology.batch.toLowerCase()}...`}
            className="pl-8 text-xs"
          />
        </div>
      </div>

      {showSkeleton ? (
        <Card className="p-5 space-y-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="space-y-1.5 flex-1">
                <Skeleton className="h-3.5 w-44" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="hidden sm:block h-4 w-24" />
              <Skeleton className="h-5 w-16 rounded-md" />
            </div>
          ))}
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={`No ${terminology.students.toLowerCase()} found`}
          description="Try clearing your search query or switching filter tabs."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("");
                setTab("all");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{terminology.student}</TableHead>
                  <TableHead>{terminology.batch}</TableHead>
                  <TableHead>Guardian</TableHead>
                  <TableHead className="text-right">Attendance</TableHead>
                  <TableHead className="text-right">Balance (₹)</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-[10px] font-semibold bg-zinc-100 dark:bg-zinc-800">
                            {getInitials(student.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium text-foreground">
                            {student.name}
                          </div>
                          <div className="text-[11px] text-muted-foreground tabular-nums">
                            {student.rollNo}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {student.batch}
                    </TableCell>
                    <TableCell>
                      <div className="text-xs text-foreground">
                        {student.guardian}
                      </div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {student.phone}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {student.attendancePct}%
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatINR(student.feeDue)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={
                          student.feeStatus === "paid"
                            ? "success"
                            : student.feeStatus === "overdue"
                            ? "destructive"
                            : "warning"
                        }
                        className="capitalize"
                      >
                        {student.feeStatus}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile Card List */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((student) => (
              <Card key={student.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarFallback className="text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-800">
                        {getInitials(student.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">
                        {student.name}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {student.batch} • <span className="tabular-nums">{student.rollNo}</span>
                      </div>
                    </div>
                  </div>
                  <Badge
                    variant={
                      student.feeStatus === "paid"
                        ? "success"
                        : student.feeStatus === "overdue"
                        ? "destructive"
                        : "warning"
                    }
                    className="capitalize shrink-0"
                  >
                    {student.feeStatus}
                  </Badge>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-2.5 text-xs">
                  <span className="text-muted-foreground">
                    Attendance:{" "}
                    <span className="font-semibold text-foreground tabular-nums">
                      {student.attendancePct}%
                    </span>
                  </span>
                  <span className="text-muted-foreground">
                    Due:{" "}
                    <span className="font-semibold text-foreground tabular-nums">
                      {formatINR(student.feeDue)}
                    </span>
                  </span>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
