"use client";

import * as React from "react";
import { Download, IndianRupee, Plus, ReceiptText } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { PLACEHOLDER_INVOICES, type PlaceholderInvoice } from "@/lib/mock-data";
import { formatINR } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/sonner";

export default function FeesPage() {
  const { terminology } = useInstituteConfig();
  const [invoices, setInvoices] = React.useState<PlaceholderInvoice[]>(
    PLACEHOLDER_INVOICES
  );
  const [tab, setTab] = React.useState<"all" | "paid" | "pending" | "overdue">("all");

  const filtered = invoices.filter((i) =>
    tab === "all" ? true : i.status === tab
  );

  const totals = React.useMemo(() => {
    return {
      collected: invoices
        .filter((i) => i.status === "paid")
        .reduce((a, b) => a + b.amount, 0),
      pending: invoices
        .filter((i) => i.status === "pending")
        .reduce((a, b) => a + b.amount, 0),
      overdue: invoices
        .filter((i) => i.status === "overdue")
        .reduce((a, b) => a + b.amount, 0),
    };
  }, [invoices]);

  const markPaid = (inv: PlaceholderInvoice) => {
    setInvoices((prev) =>
      prev.map((item) =>
        item.id === inv.id ? { ...item, status: "paid" } : item
      )
    );
    toast.success(`Payment recorded for ${inv.studentName}`, {
      description: `${formatINR(inv.amount)} marked as paid (UI preview).`,
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fees & Dues"
        description={`Track ${terminology.feePlan.toLowerCase()} invoices, collections, and overdue reminders in INR (₹).`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => toast("Export CSV ready in next phase")}
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </Button>
            <Button
              size="sm"
              onClick={() =>
                toast("Create invoice modal", {
                  description: "Supabase billing tables will be connected next.",
                })
              }
            >
              <Plus className="h-3.5 w-3.5" />
              New Invoice
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-medium text-muted-foreground">
              Collected This Month
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatINR(totals.collected)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-medium text-muted-foreground">
              Pending Upcoming
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatINR(totals.pending)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-medium text-muted-foreground">
              Overdue Balance
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight text-destructive tabular-nums">
              {formatINR(totals.overdue)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="paid">Paid</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="overdue">Overdue</TabsTrigger>
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="No invoices match this filter"
          description="All invoices under this status have been cleared."
          action={
            <Button variant="outline" size="sm" onClick={() => setTab("all")}>
              Show all invoices
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>{terminology.student}</TableHead>
                <TableHead className="hidden md:table-cell">
                  {terminology.feePlan}
                </TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell>
                    <div className="font-medium text-xs tabular-nums">
                      {inv.invoiceNo}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Due {inv.dueDate}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{inv.studentName}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {inv.batch}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                    {inv.plan}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatINR(inv.amount)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant={
                        inv.status === "paid"
                          ? "success"
                          : inv.status === "overdue"
                          ? "destructive"
                          : "warning"
                      }
                      className="capitalize"
                    >
                      {inv.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {inv.status === "paid" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => toast(`Receipt ${inv.invoiceNo} preview`)}
                      >
                        Receipt
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => markPaid(inv)}
                      >
                        <IndianRupee className="h-3 w-3" />
                        Mark Paid
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
