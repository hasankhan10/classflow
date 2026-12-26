"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Download,
  IndianRupee,
  Plus,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { exportAllAdminData } from "@/lib/admin/csv";
import { MODE_METADATA } from "@/lib/config";
import { cn, formatINR, formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { FinancialChart } from "@/components/admin/financial-chart";
import { AddStudentDialog } from "@/components/admin/add-student-dialog";
import { CollectFeeDialog } from "@/components/admin/collect-fee-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "@/components/ui/sonner";

function formatRelativeDate(iso: string, todayIso: string): string {
  const datePart = iso.slice(0, 10);
  if (datePart === todayIso) return "Today";
  const y = new Date(`${todayIso}T00:00:00Z`);
  y.setUTCDate(y.getUTCDate() - 1);
  if (datePart === y.toISOString().slice(0, 10)) return "Yesterday";
  return datePart;
}

export default function AdminDashboardPage() {
  const { config, terminology } = useInstituteConfig();
  const {
    isLiveSupabase,
    isLoading,
    kpis,
    monthlySeries,
    activityFeed,
    students,
    payments,
    attendance,
    expenses,
    groups,
  } = useAdminData();

  const [addStudentOpen, setAddStudentOpen] = React.useState(false);
  const [collectFeeOpen, setCollectFeeOpen] = React.useState(false);

  const handleExportAll = () => {
    exportAllAdminData({ students, payments, attendance, expenses, groups });
    toast.success("Exporting 4 CSV files", {
      description: "Students, Payments, Attendance, and Expenses downloads started.",
    });
  };

  const kpiCards = [
    {
      label: "Collected This Month (₹)",
      value: formatINR(kpis.collectedThisMonth),
      trend: `${kpis.collectedDeltaPct >= 0 ? "+" : ""}${kpis.collectedDeltaPct}% vs last month`,
      positive: kpis.collectedDeltaPct >= 0,
      icon: IndianRupee,
      href: "/admin/students",
    },
    {
      label: "Total Pending Dues (₹)",
      value: formatINR(kpis.totalPendingDues),
      trend: `${kpis.pendingStudentsCount} ${terminology.students.toLowerCase()} pending`,
      positive: kpis.totalPendingDues === 0,
      icon: Wallet,
      href: "/admin/students",
    },
    {
      label: `Active ${terminology.students}`,
      value: formatNumber(kpis.activeStudentsCount),
      trend: `${groups.length} active ${terminology.batches.toLowerCase()}`,
      positive: true,
      icon: Users,
      href: "/admin/students",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Overview"
        description={`${config.name} • ${MODE_METADATA[config.mode].label} command center`}
        badge={
          <Badge variant={isLiveSupabase ? "success" : "outline"} className="text-[10px]">
            {isLiveSupabase ? "Live Supabase" : "Demo Data"}
          </Badge>
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExportAll}>
              <Download className="h-3.5 w-3.5" />
              Export All Data (CSV)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCollectFeeOpen(true)}
            >
              <IndianRupee className="h-3.5 w-3.5" />
              + Collect Fee
            </Button>
            <Button size="sm" onClick={() => setAddStudentOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add {terminology.student}
            </Button>
          </>
        }
      />

      {/* 3 Crisp KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-3.5 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-7 w-7 rounded-md" />
                  </div>
                  <Skeleton className="h-7 w-24" />
                  <Skeleton className="h-3 w-32" />
                </CardContent>
              </Card>
            ))
          : kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} href={kpi.href} className="group block min-w-0">
              <Card className="h-full transition-all duration-150 hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-xs">
                <CardContent className="p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                      {kpi.label}
                    </span>
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-zinc-50 dark:bg-zinc-900 text-muted-foreground group-hover:text-brand transition-colors">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <div className="mt-2.5 sm:mt-3 text-lg sm:text-2xl font-semibold tracking-tight text-foreground tabular-nums truncate">
                    {kpi.value}
                  </div>
                  <div className="mt-1 sm:mt-1.5 flex items-center gap-1 text-[10px] sm:text-[11px] min-w-0">
                    {kpi.positive ? (
                      <TrendingUp className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <TrendingDown className="h-3 w-3 text-amber-600 dark:text-amber-400 shrink-0" />
                    )}
                    <span className="truncate text-muted-foreground tabular-nums">
                      {kpi.trend}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Main Analytics + Recent Activity Feed */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 xl:col-span-8">
          <FinancialChart data={monthlySeries} />
        </div>

        <Card className="lg:col-span-5 xl:col-span-4 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription className="mt-1">
                Last 10 payments &amp; attendance logs.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild className="h-7 px-2 text-xs">
              <Link href="/admin/students">
                Ledger
                <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto max-h-[340px] divide-y divide-border/70 px-5 pt-0 pb-3">
            {activityFeed.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 py-2.5 first:pt-1"
              >
                <div
                  className={cn(
                    "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border",
                    item.kind === "payment"
                      ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      : item.status === "absent"
                      ? "border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-400"
                      : item.status === "late"
                      ? "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                      : "border-border bg-zinc-50 dark:bg-zinc-900 text-muted-foreground"
                  )}
                >
                  {item.kind === "payment" ? (
                    <IndianRupee className="h-3.5 w-3.5" />
                  ) : (
                    <UserCheck className="h-3.5 w-3.5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-foreground">
                    {item.title}
                  </div>
                  <div className="truncate text-[11px] text-muted-foreground mt-0.5">
                    {item.subtitle}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  {item.amount !== undefined ? (
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      +{formatINR(item.amount)}
                    </div>
                  ) : (
                    <Badge
                      variant={
                        item.status === "absent"
                          ? "destructive"
                          : item.status === "late"
                          ? "warning"
                          : "secondary"
                      }
                      className="text-[9px] capitalize px-1.5 py-0"
                    >
                      {item.status}
                    </Badge>
                  )}
                  <div className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
                    {formatRelativeDate(
                      item.timestamp,
                      isLiveSupabase
                        ? new Date().toISOString().slice(0, 10)
                        : "2026-12-25"
                    )}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Modals */}
      <AddStudentDialog
        open={addStudentOpen}
        onOpenChange={setAddStudentOpen}
      />
      <CollectFeeDialog
        open={collectFeeOpen}
        onOpenChange={setCollectFeeOpen}
      />
    </div>
  );
}
