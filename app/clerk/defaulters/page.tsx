"use client";

import * as React from "react";
import { AlertCircle, MessageCircle, Printer, Search } from "lucide-react";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { normalizeIndianPhone } from "@/lib/admin/whatsapp";
import { formatINR } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";

export default function ClerkDefaultersPage() {
  const { config, terminology } = useInstituteConfig();
  const { institute, studentSummaries, isLoading } = useAdminData();
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  const defaulters = React.useMemo(() => {
    const overdue = studentSummaries.filter((s) => s.pendingDue > 0);
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return overdue;
    return overdue.filter(
      (s) =>
        s.student.fullName.toLowerCase().includes(q) ||
        s.student.admissionNo.toLowerCase().includes(q) ||
        s.student.guardianPhone.toLowerCase().includes(q) ||
        s.groupNames.some((g) => g.toLowerCase().includes(q))
    );
  }, [studentSummaries, debouncedQuery]);

  const totalPending = defaulters.reduce((sum, s) => sum + s.pendingDue, 0);

  const buildReminderUrl = (
    phone: string,
    studentName: string,
    due: number
  ) => {
    const digits = normalizeIndianPhone(phone);
    if (!digits) return "";
    const text = `Hello, this is a gentle fee reminder from ${institute.instituteName || config.name}. Pending fee balance for ${studentName} is ${formatINR(due)}.${institute.upiId ? ` UPI ID: ${institute.upiId}` : ""} Thank you!`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fee Defaulters"
        description={`Overdue ${terminology.students.toLowerCase()} with 1-click WhatsApp fee reminders.`}
        badge={
          <Badge variant="warning" className="tabular-nums">
            {defaulters.length} pending • {formatINR(totalPending)}
          </Badge>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            disabled={defaulters.length === 0}
          >
            <Printer className="h-3.5 w-3.5" />
            Print Due List
          </Button>
        }
      />

      <div className="relative max-w-sm print:hidden">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by name, ID, phone, or batch..."
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <Card className="p-4 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </Card>
      ) : defaulters.length === 0 ? (
        <EmptyState
          icon={AlertCircle}
          title="No pending fee defaulters"
          description="All enrolled students are caught up on fees."
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{terminology.student}</TableHead>
                <TableHead className="hidden sm:table-cell">{terminology.batch}</TableHead>
                <TableHead className="hidden md:table-cell">Phone</TableHead>
                <TableHead className="text-right">Pending Due</TableHead>
                <TableHead className="text-right print:hidden">Reminder</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {defaulters.map((s) => {
                const phone = s.student.guardianPhone || s.student.phone;
                const url = buildReminderUrl(phone, s.student.fullName, s.pendingDue);
                return (
                  <TableRow key={s.student.id}>
                    <TableCell>
                      <div className="font-medium text-xs text-foreground">
                        {s.student.fullName}
                      </div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {s.student.admissionNo}
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                      {s.groupNames.join(", ") || "—"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs tabular-nums text-muted-foreground">
                      {phone || "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                      {formatINR(s.pendingDue)}
                    </TableCell>
                    <TableCell className="text-right print:hidden">
                      {url ? (
                        <Button variant="outline" size="sm" className="h-8 text-xs" asChild>
                          <a href={url} target="_blank" rel="noopener noreferrer">
                            <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                            WhatsApp
                          </a>
                        </Button>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">No phone</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
