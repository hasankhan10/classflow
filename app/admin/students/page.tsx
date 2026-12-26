"use client";

import * as React from "react";
import {
  IndianRupee,
  Plus,
  Search,
  Upload,
  Users,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { useAdminData } from "@/components/providers/admin-data-provider";
import type { ComputedStudentSummary, FeeStatus } from "@/lib/admin/types";
import { formatINR, getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { AddStudentDialog } from "@/components/admin/add-student-dialog";
import { CollectFeeDialog } from "@/components/admin/collect-fee-dialog";
import { StudentProfileDrawer } from "@/components/admin/student-profile-drawer";
import { BulkImportDialog } from "@/components/admin/bulk-import-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";

export default function AdminStudentsPage() {
  const { terminology } = useInstituteConfig();
  const { groups, studentSummaries, isLiveSupabase } = useAdminData();

  const [query, setQuery] = React.useState("");
  const [groupFilter, setGroupFilter] = React.useState<string>("all");
  const [feeFilter, setFeeFilter] = React.useState<"all" | FeeStatus>("all");

  const [addOpen, setAddOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [collectOpen, setCollectOpen] = React.useState(false);
  const [collectStudentId, setCollectStudentId] = React.useState<string | null>(
    null
  );
  const [drawerStudentId, setDrawerStudentId] = React.useState<string | null>(
    null
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return studentSummaries.filter((s) => {
      if (groupFilter !== "all" && !s.groupIds.includes(groupFilter)) {
        return false;
      }
      if (feeFilter !== "all" && s.feeStatus !== feeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.student.fullName.toLowerCase().includes(q) ||
        s.student.admissionNo.toLowerCase().includes(q) ||
        s.student.guardianName.toLowerCase().includes(q) ||
        s.student.guardianPhone.toLowerCase().includes(q) ||
        s.groupNames.some((g) => g.toLowerCase().includes(q))
      );
    });
  }, [studentSummaries, query, groupFilter, feeFilter]);

  const activeDrawerSummary: ComputedStudentSummary | null = React.useMemo(
    () =>
      studentSummaries.find((s) => s.student.id === drawerStudentId) ?? null,
    [studentSummaries, drawerStudentId]
  );

  const openCollectFor = (studentId: string) => {
    setCollectStudentId(studentId);
    setCollectOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${terminology.students} & Fees`}
        description={`High-density ledger with dynamic UPI QR receipts, parent portal magic links, and bulk CSV import.`}
        badge={
          <Badge variant={isLiveSupabase ? "success" : "neutral"} className="tabular-nums">
            {studentSummaries.length} enrolled
          </Badge>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(true)}
            >
              <Upload className="h-3.5 w-3.5" />
              Bulk CSV Import
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setCollectStudentId(null);
                setCollectOpen(true);
              }}
            >
              <IndianRupee className="h-3.5 w-3.5" />
              Collect Fee
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add {terminology.student}
            </Button>
          </>
        }
      />

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={feeFilter}
          onValueChange={(v) => setFeeFilter(v as "all" | FeeStatus)}
          className="w-full lg:w-auto"
        >
          <TabsList className="w-full lg:w-auto grid grid-cols-4 lg:inline-flex">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="paid">Paid</TabsTrigger>
            <TabsTrigger value="partial">Partial</TabsTrigger>
            <TabsTrigger value="overdue">Overdue</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="w-full sm:w-52">
            <Select value={groupFilter} onValueChange={setGroupFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder={`All ${terminology.batches}`} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All {terminology.batches}</SelectItem>
                {groups.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, ID, guardian..."
              className="pl-8 text-xs"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={`No ${terminology.students.toLowerCase()} match these filters`}
          description="Try resetting search or fee status filters, or import a CSV batch."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("");
                setGroupFilter("all");
                setFeeFilter("all");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop High-Density Table */}
          <Card className="hidden md:block overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{terminology.student}</TableHead>
                  <TableHead>{terminology.batches}</TableHead>
                  <TableHead className="text-right">Attendance</TableHead>
                  <TableHead className="text-right">Paid (₹)</TableHead>
                  <TableHead className="text-right">Due (₹)</TableHead>
                  <TableHead className="text-right">Fee Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((summary) => (
                  <TableRow
                    key={summary.student.id}
                    onClick={() => setDrawerStudentId(summary.student.id)}
                    className="cursor-pointer"
                  >
                    <TableCell className="py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar className="h-8 w-8">
                          {summary.student.photoUrl && (
                            <AvatarImage
                              src={summary.student.photoUrl}
                              alt={summary.student.fullName}
                            />
                          )}
                          <AvatarFallback className="bg-zinc-100 dark:bg-zinc-800 text-[10px] font-semibold">
                            {getInitials(summary.student.fullName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="font-medium text-xs text-foreground truncate">
                            {summary.student.fullName}
                          </div>
                          <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                            {summary.student.admissionNo} •{" "}
                            {summary.student.guardianName}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-2.5">
                      <div className="flex flex-wrap gap-1 max-w-[230px]">
                        {summary.groupNames.map((name) => (
                          <Badge
                            key={name}
                            variant="secondary"
                            className="text-[10px] font-normal px-1.5 py-0"
                          >
                            {name}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="py-2.5 text-right text-xs font-medium tabular-nums">
                      {summary.attendancePct}%
                    </TableCell>
                    <TableCell className="py-2.5 text-right text-xs tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                      {formatINR(summary.totalPaid)}
                    </TableCell>
                    <TableCell
                      className={`py-2.5 text-right text-xs tabular-nums font-semibold ${
                        summary.pendingDue > 0
                          ? "text-destructive"
                          : "text-muted-foreground"
                      }`}
                    >
                      {formatINR(summary.pendingDue)}
                    </TableCell>
                    <TableCell className="py-2.5 text-right">
                      <Badge
                        variant={
                          summary.feeStatus === "paid"
                            ? "success"
                            : summary.feeStatus === "partial"
                            ? "warning"
                            : "destructive"
                        }
                        className="capitalize"
                      >
                        {summary.feeStatus}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className="py-2.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant={summary.pendingDue > 0 ? "outline" : "ghost"}
                        size="sm"
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => openCollectFor(summary.student.id)}
                      >
                        <IndianRupee className="h-3 w-3" />
                        Collect
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile Stacked Cards */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((summary) => (
              <Card
                key={summary.student.id}
                className="p-4 cursor-pointer active:scale-[0.99] transition-transform"
                onClick={() => setDrawerStudentId(summary.student.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarFallback className="bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold">
                        {getInitials(summary.student.fullName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">
                        {summary.student.fullName}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground tabular-nums">
                        {summary.student.admissionNo} •{" "}
                        {summary.groupNames.join(", ")}
                      </div>
                    </div>
                  </div>
                  <Badge
                    variant={
                      summary.feeStatus === "paid"
                        ? "success"
                        : summary.feeStatus === "partial"
                        ? "warning"
                        : "destructive"
                    }
                    className="capitalize shrink-0"
                  >
                    {summary.feeStatus}
                  </Badge>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-2.5 text-xs">
                  <span className="text-muted-foreground tabular-nums">
                    Due:{" "}
                    <span className="font-semibold text-foreground">
                      {formatINR(summary.pendingDue)}
                    </span>
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-[11px]"
                    onClick={(e) => {
                      e.stopPropagation();
                      openCollectFor(summary.student.id);
                    }}
                  >
                    Collect Fee
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Drawers & Modals */}
      <StudentProfileDrawer
        summary={activeDrawerSummary}
        open={Boolean(activeDrawerSummary)}
        onOpenChange={(open) => {
          if (!open) setDrawerStudentId(null);
        }}
        onCollectFee={openCollectFor}
      />

      <AddStudentDialog open={addOpen} onOpenChange={setAddOpen} />
      <BulkImportDialog open={importOpen} onOpenChange={setImportOpen} />
      <CollectFeeDialog
        open={collectOpen}
        onOpenChange={setCollectOpen}
        defaultStudentId={collectStudentId}
      />
    </div>
  );
}
