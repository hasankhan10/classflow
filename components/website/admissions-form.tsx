"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Loader2, MessageCircle, Send } from "lucide-react";
import type { PublicSiteGroup } from "@/lib/website/data";
import { normalizeIndianPhone } from "@/lib/admin/whatsapp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";

const admissionsSchema = z.object({
  studentName: z.string().trim().min(2, "Enter the student's full name"),
  phone: z.string().trim().min(10, "Enter a valid 10-digit phone or WhatsApp number"),
  demoDate: z.string().optional(),
  notes: z.string().optional(),
});

type AdmissionsValues = z.infer<typeof admissionsSchema>;

interface AdmissionsFormProps {
  instituteName: string;
  institutePhone: string;
  groupLabel: string;
  groups: PublicSiteGroup[];
  defaultGroup?: string;
}

export function AdmissionsForm({
  instituteName,
  institutePhone,
  groupLabel,
  groups,
  defaultGroup,
}: AdmissionsFormProps) {
  const [selectedGroup, setSelectedGroup] = React.useState<string>(
    defaultGroup && groups.some((g) => g.name === defaultGroup)
      ? defaultGroup
      : groups[0]?.name ?? ""
  );
  const [submitted, setSubmitted] = React.useState<{
    name: string;
    group: string;
  } | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<AdmissionsValues>({
    resolver: zodResolver(admissionsSchema),
    defaultValues: {
      studentName: "",
      phone: "+91 ",
      demoDate: "",
      notes: "",
    },
  });

  const onSubmit = async (values: AdmissionsValues) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: values.studentName,
          phone: values.phone,
          interestedGroup: selectedGroup,
          demoDate: values.demoDate || undefined,
          notes: values.notes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit your enquiry.");
        return;
      }
      setSubmitted({ name: values.studentName, group: selectedGroup });
      form.reset();
      toast.success("Enquiry submitted!", {
        description: "Our admissions desk will call you shortly.",
      });
    } catch {
      toast.error("Network error. Please try again or contact us on WhatsApp.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    const waHref = `https://wa.me/${normalizeIndianPhone(
      institutePhone
    )}?text=${encodeURIComponent(
      `Hello ${instituteName}, I just submitted an admission enquiry for ${submitted.name}${
        submitted.group ? ` (${submitted.group})` : ""
      }.`
    )}`;

    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-zinc-950">
            Enquiry Received!
          </h3>
          <p className="text-sm text-zinc-600 max-w-sm mx-auto">
            Thank you for reaching out regarding{" "}
            <span className="font-semibold text-zinc-950">{submitted.name}</span>.
            Our counseling desk will contact you shortly to confirm your slot.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Button asChild>
            <a href={waHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4" />
              Message on WhatsApp
            </a>
          </Button>
          <Button
            variant="outline"
            className="bg-white text-zinc-900 border-zinc-200"
            onClick={() => setSubmitted(null)}
          >
            Submit Another
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-xs space-y-5"
      noValidate
    >
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-zinc-950">
          Request Admission or Free Demo
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          Takes 30 seconds. Our admissions team responds within 1 business day.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="web-student-name" className="text-zinc-800">
          Student Full Name *
        </Label>
        <Input
          id="web-student-name"
          placeholder="e.g., Aarav Deshmukh"
          className="h-10 bg-white text-zinc-950 border-zinc-200"
          {...form.register("studentName")}
        />
        {form.formState.errors.studentName && (
          <p className="text-[11px] text-red-600">
            {form.formState.errors.studentName.message}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="web-phone" className="text-zinc-800">
            Parent Phone / WhatsApp *
          </Label>
          <Input
            id="web-phone"
            placeholder="+91 98201 44120"
            className="h-10 bg-white text-zinc-950 border-zinc-200 tabular-nums"
            {...form.register("phone")}
          />
          {form.formState.errors.phone && (
            <p className="text-[11px] text-red-600">
              {form.formState.errors.phone.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label className="text-zinc-800">Preferred {groupLabel}</Label>
          <Select value={selectedGroup} onValueChange={setSelectedGroup}>
            <SelectTrigger className="h-10 bg-white text-zinc-950 border-zinc-200">
              <SelectValue placeholder={`Select ${groupLabel}`} />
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
        <Label htmlFor="web-demo-date" className="text-zinc-800">
          Preferred Demo / Visit Date (optional)
        </Label>
        <Input
          id="web-demo-date"
          type="date"
          className="h-10 bg-white text-zinc-950 border-zinc-200 tabular-nums"
          {...form.register("demoDate")}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="web-notes" className="text-zinc-800">
          Questions or Current Grade (optional)
        </Label>
        <textarea
          id="web-notes"
          rows={3}
          placeholder="Tell us the student's current class, board (CBSE/ICSE/State), or preferred batch timing..."
          className="flex w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          {...form.register("notes")}
        />
      </div>

      <Button type="submit" disabled={submitting} className="w-full h-11 text-sm font-semibold">
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Send className="h-4 w-4" />
        )}
        Submit Admission Enquiry
      </Button>
    </form>
  );
}
