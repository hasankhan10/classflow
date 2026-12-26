"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Loader2, Upload, User } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { cn, formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";

const addStudentSchema = z.object({
  fullName: z.string().min(2, "Enter student's full name"),
  phone: z.string().optional(),
  guardianName: z.string().min(2, "Enter parent or guardian name"),
  guardianPhone: z
    .string()
    .min(10, "Enter a valid 10-digit WhatsApp/phone number"),
  address: z.string().optional(),
  customFee: z.string().optional(),
});

type AddStudentForm = z.infer<typeof addStudentSchema>;

interface AddStudentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddStudentDialog({
  open,
  onOpenChange,
}: AddStudentDialogProps) {
  const { config, terminology } = useInstituteConfig();
  const { groups, addStudent, isLiveSupabase } = useAdminData();
  const isSchoolMode = config.mode === "school";

  const [selectedGroupIds, setSelectedGroupIds] = React.useState<string[]>(() =>
    groups[0] ? [groups[0].id] : []
  );
  const [groupError, setGroupError] = React.useState<string | null>(null);
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const form = useForm<AddStudentForm>({
    resolver: zodResolver(addStudentSchema),
    defaultValues: {
      fullName: "",
      phone: "+91 ",
      guardianName: "",
      guardianPhone: "+91 ",
      address: "",
      customFee: "",
    },
  });

  const [prevOpen, setPrevOpen] = React.useState(false);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open && selectedGroupIds.length === 0 && groups[0]) {
      setSelectedGroupIds([groups[0].id]);
    }
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      form.reset();
      setPhotoFile(null);
      setPhotoPreview(null);
      setGroupError(null);
      setSelectedGroupIds(groups[0] ? [groups[0].id] : []);
    }
    onOpenChange(next);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error("Photo must be under 4 MB");
      return;
    }
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const toggleGroup = (id: string) => {
    setGroupError(null);
    setSelectedGroupIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const onSubmit = async (values: AddStudentForm) => {
    if (selectedGroupIds.length === 0) {
      setGroupError(`Select at least one ${terminology.batch.toLowerCase()}`);
      return;
    }

    const rawFee = values.customFee?.trim();
    const parsedFee = rawFee ? Number(rawFee) : null;
    if (rawFee && (Number.isNaN(parsedFee) || (parsedFee ?? 0) < 0)) {
      form.setError("customFee", { message: "Enter a valid non-negative amount" });
      return;
    }

    setSaving(true);
    try {
      const created = await addStudent({
        fullName: values.fullName,
        phone: values.phone ?? "",
        guardianName: values.guardianName,
        guardianPhone: values.guardianPhone,
        address: values.address ?? "",
        groupIds: isSchoolMode ? selectedGroupIds.slice(0, 1) : selectedGroupIds,
        customFee: parsedFee,
        photoFile,
      });
      toast.success(`${created.fullName} enrolled`, {
        description: isLiveSupabase
          ? `Admission ${created.admissionNo} saved to Supabase.`
          : `Admission ${created.admissionNo} saved locally (preview mode).`,
      });
      handleOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not add student"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New {terminology.student}</DialogTitle>
          <DialogDescription>
            {isSchoolMode
              ? "Assign to one Class & Section with optional fee override."
              : "Enroll in one or multiple Batches with optional custom fee override."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {/* Photo upload */}
          <div className="flex items-center gap-4 rounded-lg border border-dashed border-border bg-zinc-50/70 dark:bg-zinc-900/40 p-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface">
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoPreview}
                  alt="Preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-6 w-6 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-foreground">
                Student Photo (optional)
              </div>
              <p className="text-[11px] text-muted-foreground">
                Uploads to Supabase Storage (JPG/PNG, max 4 MB).
              </p>
            </div>
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted">
              <Upload className="h-3.5 w-3.5" />
              <span>{photoFile ? "Change" : "Upload"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="adm-full-name">Full Name *</Label>
              <Input
                id="adm-full-name"
                placeholder="e.g., Pranav Deshmukh"
                {...form.register("fullName")}
              />
              {form.formState.errors.fullName && (
                <p className="text-[11px] text-destructive">
                  {form.formState.errors.fullName.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adm-guardian-name">Guardian Name *</Label>
              <Input
                id="adm-guardian-name"
                placeholder="e.g., Rajesh Deshmukh"
                {...form.register("guardianName")}
              />
              {form.formState.errors.guardianName && (
                <p className="text-[11px] text-destructive">
                  {form.formState.errors.guardianName.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adm-guardian-phone">Guardian WhatsApp *</Label>
              <Input
                id="adm-guardian-phone"
                placeholder="+91 98201 44120"
                {...form.register("guardianPhone")}
              />
              {form.formState.errors.guardianPhone && (
                <p className="text-[11px] text-destructive">
                  {form.formState.errors.guardianPhone.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adm-phone">Student Phone</Label>
              <Input
                id="adm-phone"
                placeholder="+91 98201 44121"
                {...form.register("phone")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adm-custom-fee">Custom Fee Override (₹)</Label>
              <Input
                id="adm-custom-fee"
                type="number"
                min={0}
                placeholder="Leave blank for default fee"
                className="tabular-nums"
                {...form.register("customFee")}
              />
              {form.formState.errors.customFee && (
                <p className="text-[11px] text-destructive">
                  {form.formState.errors.customFee.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="adm-address">Address</Label>
              <Input
                id="adm-address"
                placeholder="Locality, City"
                {...form.register("address")}
              />
            </div>
          </div>

          {/* Mode-aware Group Assignment: Single select (school) vs Multi select (coaching/tuition) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>
                Assign {isSchoolMode ? terminology.batch : terminology.batches} *
              </Label>
              <Badge variant="outline" className="text-[10px]">
                {isSchoolMode ? "Single Select" : "Multi Select"}
              </Badge>
            </div>

            {isSchoolMode ? (
              <Select
                value={selectedGroupIds[0] ?? ""}
                onValueChange={(value) => {
                  setGroupError(null);
                  setSelectedGroupIds([value]);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={`Select ${terminology.batch}`} />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name} ({formatINR(g.defaultFee)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {groups.map((g) => {
                  const active = selectedGroupIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGroup(g.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg border p-2.5 text-left transition-all cursor-pointer",
                        active
                          ? "border-brand bg-brand-soft/60"
                          : "border-border bg-surface hover:bg-muted/60"
                      )}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-foreground">
                          {g.name}
                        </div>
                        <div className="text-[10px] text-muted-foreground tabular-nums">
                          {formatINR(g.defaultFee)} • {g.timing}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                          active
                            ? "border-brand bg-brand text-brand-foreground"
                            : "border-border bg-background"
                        )}
                      >
                        {active && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {groupError && (
              <p className="text-[11px] text-destructive">{groupError}</p>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Enroll {terminology.student}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
