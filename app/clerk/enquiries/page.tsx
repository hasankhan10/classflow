"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  Calendar,
  Columns3,
  List,
  Loader2,
  Phone,
  Plus,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { useAdminData } from "@/components/providers/admin-data-provider";
import {
  useClerkEnquiries,
  type ClerkEnquiry,
} from "@/components/providers/clerk-enquiry-provider";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { toast } from "@/components/ui/sonner";

const enquirySchema = z.object({
  studentName: z.string().min(2, "Enter student name"),
  phone: z.string().min(10, "Enter a valid phone number"),
  demoDate: z.string().optional(),
  notes: z.string().optional(),
});

type EnquiryFormValues = z.infer<typeof enquirySchema>;

const COLUMNS: Array<{
  key: "new" | "demo_scheduled" | "admitted";
  label: string;
  badgeVariant: "neutral" | "warning" | "success";
}> = [
  { key: "new", label: "New Enquiry", badgeVariant: "neutral" },
  { key: "demo_scheduled", label: "Demo Scheduled", badgeVariant: "warning" },
  { key: "admitted", label: "Admitted", badgeVariant: "success" },
];

export default function ClerkEnquiriesPage() {
  const { terminology } = useInstituteConfig();
  const { groups, addStudent } = useAdminData();
  const { enquiries, addEnquiry, updateEnquiryStatus } = useClerkEnquiries();

  const [view, setView] = React.useState<"kanban" | "list">("kanban");
  const [newOpen, setNewOpen] = React.useState(false);
  const [interestedGroup, setInterestedGroup] = React.useState<string>("");
  const [creating, setCreating] = React.useState(false);

  // Convert-to-Student modal pre-filled from enquiry
  const [convertTarget, setConvertTarget] = React.useState<ClerkEnquiry | null>(
    null
  );
  const [convertName, setConvertName] = React.useState("");
  const [convertPhone, setConvertPhone] = React.useState("");
  const [convertGuardian, setConvertGuardian] = React.useState("");
  const [convertGroupId, setConvertGroupId] = React.useState("");
  const [convertFee, setConvertFee] = React.useState("");
  const [converting, setConverting] = React.useState(false);

  const form = useForm<EnquiryFormValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      studentName: "",
      phone: "+91 ",
      demoDate: "",
      notes: "",
    },
  });

  const openConvert = (enq: ClerkEnquiry) => {
    setConvertTarget(enq);
    setConvertName(enq.studentName);
    setConvertPhone(enq.phone);
    setConvertGuardian("");
    const matched =
      groups.find(
        (g) => g.name.toLowerCase() === enq.interestedGroup.toLowerCase()
      ) ?? groups[0];
    setConvertGroupId(matched?.id ?? "");
    setConvertFee("");
  };

  const handleAddEnquiry = async (values: EnquiryFormValues) => {
    setCreating(true);
    try {
      const created = await addEnquiry({
        studentName: values.studentName,
        phone: values.phone,
        interestedGroup: interestedGroup || groups[0]?.name || "",
        source: "Direct",
        demoDate: values.demoDate ?? "",
        notes: values.notes ?? "",
      });
      toast.success(`Enquiry added for ${created.studentName}`, {
        description:
          created.status === "demo_scheduled"
            ? `Added to Demo Scheduled (${created.demoDate}).`
            : "Added to New Enquiry.",
      });
      form.reset();
      setInterestedGroup("");
      setNewOpen(false);
    } catch {
      toast.error("Could not add enquiry");
    } finally {
      setCreating(false);
    }
  };

  const handleConvertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertTarget || !convertName.trim() || !convertGroupId) return;

    setConverting(true);
    try {
      const parsedFee = convertFee.trim() ? Number(convertFee) : null;
      const createdStudent = await addStudent({
        fullName: convertName.trim(),
        phone: convertPhone.trim(),
        guardianName: convertGuardian.trim() || "Parent",
        guardianPhone: convertPhone.trim(),
        address: "",
        groupIds: [convertGroupId],
        customFee:
          parsedFee !== null && !Number.isNaN(parsedFee) ? parsedFee : null,
      });
      await updateEnquiryStatus(convertTarget.id, "admitted");
      toast.success(`${createdStudent.fullName} admitted!`, {
        description: `Created admission ${createdStudent.admissionNo} and enrolled cleanly.`,
      });
      setConvertTarget(null);
    } catch {
      toast.error("Could not convert enquiry to student");
    } finally {
      setConverting(false);
    }
  };

  const visibleEnquiries = enquiries.filter((e) => e.status !== "closed");

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${terminology.enquiries} & Admissions`}
        description="Track walk-ins, schedule demos, and convert leads into enrolled students in one click."
        badge={
          <Badge variant="neutral" className="tabular-nums">
            {visibleEnquiries.length} active
          </Badge>
        }
        actions={
          <>
            <div className="inline-flex h-9 items-center rounded-lg border border-border bg-zinc-100/80 dark:bg-zinc-900 p-0.5">
              <button
                type="button"
                onClick={() => setView("kanban")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium cursor-pointer transition-colors ${
                  view === "kanban"
                    ? "bg-surface text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                Kanban
              </button>
              <button
                type="button"
                onClick={() => setView("list")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium cursor-pointer transition-colors ${
                  view === "list"
                    ? "bg-surface text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
            </div>
            <Button size="sm" onClick={() => setNewOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New {terminology.enquiry}
            </Button>
          </>
        }
      />

      {visibleEnquiries.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title={`No active ${terminology.enquiries.toLowerCase()}`}
          description="Add a walk-in or phone enquiry to start tracking admissions."
          action={
            <Button size="sm" onClick={() => setNewOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New {terminology.enquiry}
            </Button>
          }
        />
      ) : view === "kanban" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const colItems = visibleEnquiries.filter(
              (e) => e.status === col.key
            );
            return (
              <div
                key={col.key}
                className="flex flex-col rounded-xl border border-border bg-zinc-50/70 dark:bg-zinc-900/40 p-3 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-foreground">
                    {col.label}
                  </span>
                  <Badge variant={col.badgeVariant} className="tabular-nums">
                    {colItems.length}
                  </Badge>
                </div>

                {colItems.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border/80 px-3 py-8 text-center text-xs text-muted-foreground">
                    No leads here
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {colItems.map((enq) => (
                      <Card key={enq.id} className="bg-surface shadow-xs">
                        <CardContent className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-foreground">
                                {enq.studentName}
                              </div>
                              <div className="text-[11px] text-muted-foreground truncate">
                                {enq.interestedGroup || terminology.batch}
                              </div>
                            </div>
                            <Badge variant="outline" className="text-[10px] shrink-0">
                              {enq.source}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {enq.phone}
                            </span>
                            {enq.demoDate && (
                              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                                <Calendar className="h-3 w-3" />
                                Demo {enq.demoDate}
                              </span>
                            )}
                          </div>

                          {enq.notes && (
                            <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                              {enq.notes}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/70">
                            {enq.status === "new" && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-[11px] flex-1"
                                onClick={async () => {
                                  await updateEnquiryStatus(
                                    enq.id,
                                    "demo_scheduled"
                                  );
                                  toast.success(
                                    `Moved ${enq.studentName} to Demo Scheduled`
                                  );
                                }}
                              >
                                Schedule Demo
                                <ArrowRight className="h-3 w-3" />
                              </Button>
                            )}

                            {enq.status !== "admitted" ? (
                              <Button
                                size="sm"
                                className="h-7 text-[11px] flex-1"
                                onClick={() => openConvert(enq)}
                              >
                                <UserCheck className="h-3 w-3" />
                                Convert to {terminology.student}
                              </Button>
                            ) : (
                              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                                <UserCheck className="h-3.5 w-3.5" />
                                Enrolled
                              </span>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lead</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead className="hidden sm:table-cell">
                  Interested {terminology.batch}
                </TableHead>
                <TableHead>Stage</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleEnquiries.map((enq) => (
                <TableRow key={enq.id}>
                  <TableCell>
                    <div className="font-medium text-xs text-foreground">
                      {enq.studentName}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {enq.source}
                      {enq.demoDate ? ` • Demo ${enq.demoDate}` : ""}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs tabular-nums">
                    {enq.phone}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                    {enq.interestedGroup}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        enq.status === "admitted"
                          ? "success"
                          : enq.status === "demo_scheduled"
                          ? "warning"
                          : "neutral"
                      }
                    >
                      {enq.status === "demo_scheduled"
                        ? "Demo Scheduled"
                        : enq.status === "admitted"
                        ? "Admitted"
                        : "New Enquiry"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {enq.status !== "admitted" ? (
                      <Button
                        size="sm"
                        className="h-7 text-[11px]"
                        onClick={() => openConvert(enq)}
                      >
                        Convert
                      </Button>
                    ) : (
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                        Admitted
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* + New Enquiry Modal */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New {terminology.enquiry}</DialogTitle>
            <DialogDescription>
              Log a walk-in, phone, or WhatsApp admission lead.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={form.handleSubmit(handleAddEnquiry)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="enq-name">Student Name *</Label>
              <Input
                id="enq-name"
                placeholder="e.g., Riya Deshpande"
                {...form.register("studentName")}
              />
              {form.formState.errors.studentName && (
                <p className="text-[11px] text-destructive">
                  {form.formState.errors.studentName.message}
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="enq-phone">Phone / WhatsApp *</Label>
                <Input
                  id="enq-phone"
                  placeholder="+91 98220 11042"
                  {...form.register("phone")}
                />
                {form.formState.errors.phone && (
                  <p className="text-[11px] text-destructive">
                    {form.formState.errors.phone.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Interested {terminology.batch}</Label>
                <Select
                  value={interestedGroup}
                  onValueChange={setInterestedGroup}
                  disabled={groups.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={
                        groups.length === 0
                          ? `No ${terminology.batches.toLowerCase()} in database`
                          : `Select ${terminology.batch.toLowerCase()}`
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={g.name}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="enq-demo">Demo Date (optional)</Label>
              <Input
                id="enq-demo"
                type="date"
                className="tabular-nums"
                {...form.register("demoDate")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="enq-notes">Notes</Label>
              <Input
                id="enq-notes"
                placeholder="Preferred timing, referral name, etc."
                {...form.register("notes")}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                Save {terminology.enquiry}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 1-Click Convert to Student Modal */}
      <Dialog
        open={Boolean(convertTarget)}
        onOpenChange={(open) => {
          if (!open) setConvertTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convert to {terminology.student}</DialogTitle>
            <DialogDescription>
              Pre-filled from enquiry. Creates the student record, enrolls in
              the selected {terminology.batch.toLowerCase()}, and marks this
              lead Admitted.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConvertSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="conv-name">Student Full Name</Label>
              <Input
                id="conv-name"
                value={convertName}
                onChange={(e) => setConvertName(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="conv-guardian">Guardian Name</Label>
                <Input
                  id="conv-guardian"
                  value={convertGuardian}
                  onChange={(e) => setConvertGuardian(e.target.value)}
                  placeholder="Parent name"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conv-phone">Guardian Phone</Label>
                <Input
                  id="conv-phone"
                  value={convertPhone}
                  onChange={(e) => setConvertPhone(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Enroll in {terminology.batch}</Label>
                <Select
                  value={convertGroupId}
                  onValueChange={setConvertGroupId}
                >
                  <SelectTrigger>
                    <SelectValue />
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
              <div className="space-y-1.5">
                <Label htmlFor="conv-fee">Custom Fee Override (₹)</Label>
                <Input
                  id="conv-fee"
                  type="number"
                  min={0}
                  value={convertFee}
                  onChange={(e) => setConvertFee(e.target.value)}
                  placeholder="Default fee"
                  className="tabular-nums"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConvertTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={converting}>
                {converting && <Loader2 className="h-4 w-4 animate-spin" />}
                Admit &amp; Enroll
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
