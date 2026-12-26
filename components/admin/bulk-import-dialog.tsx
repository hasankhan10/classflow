"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Download, Loader2, Upload } from "lucide-react";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import {
  downloadStudentImportTemplate,
  parseStudentImportCsv,
  type ParsedStudentRow,
} from "@/lib/admin/csv";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/sonner";

interface BulkImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BulkImportDialog({
  open,
  onOpenChange,
}: BulkImportDialogProps) {
  const { terminology } = useInstituteConfig();
  const { groups, bulkImportStudents } = useAdminData();
  const [rows, setRows] = React.useState<ParsedStudentRow[]>([]);
  const [fileName, setFileName] = React.useState<string>("");
  const [importing, setImporting] = React.useState(false);

  const validRows = rows.filter((r) => !r.error);
  const errorRows = rows.filter((r) => r.error);

  const handleClose = (next: boolean) => {
    if (!next) {
      setRows([]);
      setFileName("");
    }
    onOpenChange(next);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    try {
      const parsed = await parseStudentImportCsv(file);
      setRows(parsed);
    } catch {
      toast.error("Could not parse CSV file. Use the downloadable template.");
    }
  };

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    try {
      const count = await bulkImportStudents(validRows);
      toast.success(`Imported ${count} ${terminology.students.toLowerCase()}`, {
        description:
          errorRows.length > 0
            ? `${errorRows.length} invalid row(s) were skipped.`
            : "All rows validated and added cleanly.",
      });
      handleClose(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Import {terminology.students}</DialogTitle>
          <DialogDescription>
            Upload a CSV file (exported from Excel or Google Sheets). Download
            the sample template first for exact column headers.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border bg-zinc-50/70 dark:bg-zinc-900/40 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-foreground">
                {fileName || "Choose a .csv file to preview"}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Columns: full_name, phone, guardian_name, guardian_phone,
                address, group_name, custom_fee
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadStudentImportTemplate(
                    groups[0]?.name ?? "Batch A - Physics"
                  )
                }
              >
                <Download className="h-3.5 w-3.5" />
                Template CSV
              </Button>
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-brand px-3 text-xs font-medium text-brand-foreground transition-colors hover:bg-brand-hover">
                <Upload className="h-3.5 w-3.5" />
                Upload CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFile}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="success" className="gap-1 tabular-nums">
                  <CheckCircle2 className="h-3 w-3" />
                  {validRows.length} valid
                </Badge>
                {errorRows.length > 0 && (
                  <Badge variant="destructive" className="gap-1 tabular-nums">
                    <AlertCircle className="h-3 w-3" />
                    {errorRows.length} skipped
                  </Badge>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Guardian Phone</TableHead>
                      <TableHead>{terminology.batch}</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => (
                      <TableRow key={r.rowNumber}>
                        <TableCell className="text-xs tabular-nums text-muted-foreground">
                          #{r.rowNumber}
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          {r.fullName || "—"}
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {r.guardianPhone || "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {r.groupName || groups[0]?.name || "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {r.error ? (
                            <Badge variant="destructive" className="text-[10px]">
                              {r.error}
                            </Badge>
                          ) : (
                            <Badge variant="success" className="text-[10px]">
                              Ready
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)}>
            Cancel
          </Button>
          <Button
            disabled={validRows.length === 0 || importing}
            onClick={handleImport}
          >
            {importing && <Loader2 className="h-4 w-4 animate-spin" />}
            Import {validRows.length > 0 ? `${validRows.length} ` : ""}
            {terminology.students}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
