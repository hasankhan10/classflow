"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyFinancialPoint } from "@/lib/admin/types";
import { formatINR } from "@/lib/utils";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface FinancialChartProps {
  data: MonthlyFinancialPoint[];
}

export function FinancialChart({ data }: FinancialChartProps) {
  const { config } = useInstituteConfig();
  const [chartType, setChartType] = React.useState<"area" | "bar">("area");
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const brandColor = config.brandColor || "#4F46E5";

  const totals = React.useMemo(
    () => ({
      collection: data.reduce((sum, d) => sum + d.collection, 0),
      expenses: data.reduce((sum, d) => sum + d.expenses, 0),
    }),
    [data]
  );

  const net = totals.collection - totals.expenses;

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between pb-2">
        <div>
          <CardTitle>Fee Collection vs Expenses</CardTitle>
          <CardDescription className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>Last 6 months</span>
            <span className="tabular-nums text-foreground font-medium">
              Net: {formatINR(net)}
            </span>
          </CardDescription>
        </div>

        <div className="inline-flex h-8 items-center rounded-lg border border-border bg-zinc-100/80 dark:bg-zinc-900 p-0.5 self-start">
          {(["area", "bar"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setChartType(mode)}
              className={cn(
                "h-7 rounded-md px-2.5 text-[11px] font-medium capitalize transition-all cursor-pointer",
                chartType === mode
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {mode}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="pt-2">
        <div className="mb-3 flex flex-wrap items-center gap-4 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: brandColor }}
            />
            <span className="text-muted-foreground">Collection</span>
            <span className="font-semibold text-foreground tabular-nums">
              {formatINR(totals.collection, { compact: true })}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-zinc-400 dark:bg-zinc-500" />
            <span className="text-muted-foreground">Expenses</span>
            <span className="font-semibold text-foreground tabular-nums">
              {formatINR(totals.expenses, { compact: true })}
            </span>
          </div>
        </div>

        <div className="h-[270px] w-full">
          {!mounted ? (
            <div className="h-full w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {chartType === "area" ? (
                <AreaChart
                  data={data}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="cfCollectionGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={brandColor} stopOpacity={0.22} />
                      <stop offset="95%" stopColor={brandColor} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="cfExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#71717A" stopOpacity={0.14} />
                      <stop offset="95%" stopColor="#71717A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    dy={6}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    width={46}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="rounded-lg border border-border bg-surface px-3 py-2 shadow-popover text-xs">
                          <div className="font-semibold text-foreground mb-1.5">
                            {label}
                          </div>
                          {payload.map((entry) => (
                            <div
                              key={String(entry.dataKey)}
                              className="flex items-center justify-between gap-4 py-0.5"
                            >
                              <span className="flex items-center gap-1.5 text-muted-foreground capitalize">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: entry.color }}
                                />
                                {String(entry.name)}
                              </span>
                              <span className="font-semibold text-foreground tabular-nums">
                                {formatINR(Number(entry.value ?? 0))}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="collection"
                    name="Collection"
                    stroke={brandColor}
                    strokeWidth={2}
                    fill="url(#cfCollectionGrad)"
                    activeDot={{ r: 4, strokeWidth: 0, fill: brandColor }}
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses"
                    stroke="#71717A"
                    strokeWidth={1.75}
                    strokeDasharray="4 3"
                    fill="url(#cfExpenseGrad)"
                    activeDot={{ r: 3.5, strokeWidth: 0, fill: "#71717A" }}
                  />
                </AreaChart>
              ) : (
                <BarChart
                  data={data}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  barGap={6}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    dy={6}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                    width={46}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="rounded-lg border border-border bg-surface px-3 py-2 shadow-popover text-xs">
                          <div className="font-semibold text-foreground mb-1.5">
                            {label}
                          </div>
                          {payload.map((entry) => (
                            <div
                              key={String(entry.dataKey)}
                              className="flex items-center justify-between gap-4 py-0.5"
                            >
                              <span className="flex items-center gap-1.5 text-muted-foreground capitalize">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: entry.color }}
                                />
                                {String(entry.name)}
                              </span>
                              <span className="font-semibold text-foreground tabular-nums">
                                {formatINR(Number(entry.value ?? 0))}
                              </span>
                            </div>
                          ))}
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="collection"
                    name="Collection"
                    fill={brandColor}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Expenses"
                    fill="#A1A1AA"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
