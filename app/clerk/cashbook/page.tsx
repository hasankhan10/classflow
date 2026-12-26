"use client";

import * as React from "react";
import { Banknote, Loader2, Plus, QrCode, Receipt, Wallet } from "lucide-react";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { TODAY_ISO } from "@/lib/admin/seed-store";
import { formatINR } from "@/lib/utils";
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
import { toast } from "@/components/ui/sonner";

const EXPENSE_CATEGORIES = [
  "Rent",
  "Electricity",
  "Stationery",
  "Refreshments",
  "Maintenance",
  "Other",
];

export default function ClerkCashbookPage() {
  const { isLiveSupabase, payments, expenses, logExpense } = useAdminData();
  const today = isLiveSupabase
    ? new Date().toISOString().slice(0, 10)
    : TODAY_ISO;

  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState("Stationery");
  const [amount, setAmount] = React.useState("");
  const [expenseDate, setExpenseDate] = React.useState(today);
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  // Today's Closing Summary (strictly daily handover — NO global profit reports)
  const summary = React.useMemo(() => {
    const todaysPayments = payments.filter((p) => p.paymentDate === today);
    const todaysExpenses = expenses.filter((e) => e.expenseDate === today);

    const cashCollected = todaysPayments
      .filter((p) => p.paymentMode === "cash")
      .reduce((sum, p) => sum + p.amountPaid, 0);
    const digitalCollected = todaysPayments
      .filter((p) => p.paymentMode === "upi" || p.paymentMode === "bank")
      .reduce((sum, p) => sum + p.amountPaid, 0);
    const expensesToday = todaysExpenses.reduce((sum, e) => sum + e.amount, 0);
    const netCashHandover = cashCollected - expensesToday;

    return { cashCollected, digitalCollected, expensesToday, netCashHandover };
  }, [payments, expenses, today]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = Number(amount);
    if (!title.trim()) {
      toast.error("Enter an expense description");
      return;
    }
    if (!numericAmt || numericAmt <= 0) {
      toast.error("Enter a valid amount greater than ₹0");
      return;
    }
    setSaving(true);
    try {
      await logExpense({
        title,
        category,
        amount: numericAmt,
        expenseDate,
        notes,
      });
      setTitle("");
      setAmount("");
      setNotes("");
      toast.success(`Logged ${formatINR(numericAmt)} expense`, {
        description: `${category} added to Today's Cashbook.`,
      });
    } catch {
      toast.error("Could not log expense");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Cash & Expenses"
        description="Log petty front-desk expenses and review today's closing cash handover."
        badge={
          <Badge variant="outline" className="tabular-nums">
            Closing: {today}
          </Badge>
        }
      />

      {/* Today's Closing Summary Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Today&apos;s Closing Summary</CardTitle>
          <CardDescription>
            Daily counter reconciliation separating cash vs digital collections
            and petty cash expenses.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-zinc-50/70 dark:bg-zinc-900/40 p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Cash Collected Today</span>
              <Banknote className="h-3.5 w-3.5" />
            </div>
            <div className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
              {formatINR(summary.cashCollected)}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-zinc-50/70 dark:bg-zinc-900/40 p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>UPI / Bank Today</span>
              <QrCode className="h-3.5 w-3.5" />
            </div>
            <div className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
              {formatINR(summary.digitalCollected)}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-zinc-50/70 dark:bg-zinc-900/40 p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Expenses Logged Today</span>
              <Receipt className="h-3.5 w-3.5" />
            </div>
            <div className="mt-2 text-2xl font-semibold text-destructive tabular-nums">
              {formatINR(summary.expensesToday)}
            </div>
          </div>

          <div className="rounded-xl border border-brand-border bg-brand-soft/60 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-brand">
              <span>Net Cash Handover</span>
              <Wallet className="h-3.5 w-3.5" />
            </div>
            <div className="mt-2 text-2xl font-semibold text-foreground tabular-nums">
              {formatINR(summary.netCashHandover)}
            </div>
            <div className="mt-0.5 text-[10px] text-muted-foreground">
              Cash Collected − Expenses
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Log Petty Expense + Recent Entries */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Log Petty Expense</CardTitle>
            <CardDescription>
              Rent, electricity, stationery, refreshments, or maintenance.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="exp-title">Expense Title *</Label>
                <Input
                  id="exp-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Tea & snacks for faculty"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EXPENSE_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-amount">Amount (₹) *</Label>
                  <Input
                    id="exp-amount"
                    type="number"
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g., 450"
                    className="tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="exp-date">Date</Label>
                  <Input
                    id="exp-date"
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-notes">Notes (optional)</Label>
                  <Input
                    id="exp-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Bill / vendor name"
                  />
                </div>
              </div>

              <Button type="submit" disabled={saving} className="w-full">
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Add Expense Entry
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle>Recent Expense Log</CardTitle>
            <CardDescription>
              Daily operational vouchers logged by the front desk.
            </CardDescription>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Expense</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="hidden sm:table-cell">Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {expenses.slice(0, 10).map((exp) => (
                <TableRow key={exp.id}>
                  <TableCell>
                    <div className="text-xs font-medium text-foreground">
                      {exp.title}
                    </div>
                    {exp.notes && (
                      <div className="text-[11px] text-muted-foreground">
                        {exp.notes}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px]">
                      {exp.category}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-xs tabular-nums text-muted-foreground">
                    {exp.expenseDate}
                  </TableCell>
                  <TableCell className="text-right text-xs font-semibold tabular-nums text-foreground">
                    {formatINR(exp.amount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  );
}
