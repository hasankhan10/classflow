"use client";

import * as React from "react";
import { jsPDF } from "jspdf";
import {
  BadgeCheck,
  Download,
  GraduationCap,
  IdCard,
  Loader2,
  Printer,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/sonner";

type CardType = "student" | "teacher";

interface TeacherProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [79, 70, 229];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export default function ClerkIdMakerPage() {
  const { config, terminology } = useInstituteConfig();
  const { institute, studentSummaries, isLiveSupabase } = useAdminData();

  const [cardType, setCardType] = React.useState<CardType>("student");
  const [teachers, setTeachers] = React.useState<TeacherProfile[]>([]);
  const [loadingTeachers, setLoadingTeachers] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [selectedId, setSelectedId] = React.useState("");

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const [photoOverride, setPhotoOverride] = React.useState<string | null>(null);
  const [validUntil, setValidUntil] = React.useState("2027-03-31");
  const [extraLabel, setExtraLabel] = React.useState("");
  const [exporting, setExporting] = React.useState(false);

  React.useEffect(() => {
    if (!isLiveSupabase && !isSupabaseConfigured()) return;
    let cancelled = false;
    (async () => {
      try {
        await Promise.resolve();
        if (!cancelled) setLoadingTeachers(true);
        const supabase = createClient();
        const { data } = await supabase
          .from("profiles")
          .select("id, full_name, email, phone")
          .eq("role", "teacher")
          .order("full_name");
        if (!cancelled) setTeachers((data ?? []) as TeacherProfile[]);
      } finally {
        if (!cancelled) setLoadingTeachers(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLiveSupabase]);

  const q = debouncedQuery.trim().toLowerCase();

  const allPeople = React.useMemo(() => {
    if (cardType === "student") {
      return studentSummaries.map((s) => ({
        id: s.student.id,
        name: s.student.fullName,
        code: s.student.admissionNo || "—",
        subtitle: s.groupNames.join(", ") || terminology.student,
        phone: s.student.guardianPhone || s.student.phone || "—",
        email: "",
        photoUrl: s.student.photoUrl,
      }));
    }
    return teachers.map((t) => ({
      id: t.id,
      name: t.full_name,
      code: `FAC-${t.id.slice(0, 6).toUpperCase()}`,
      subtitle: extraLabel.trim() || "Senior Faculty",
      phone: t.phone || "—",
      email: t.email,
      photoUrl: null as string | null,
    }));
  }, [cardType, studentSummaries, teachers, terminology.student, extraLabel]);

  const people = React.useMemo(() => {
    if (!q) return [];
    return allPeople.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (cardType === "teacher" ? p.email : p.subtitle).toLowerCase().includes(q)
    );
  }, [allPeople, q, cardType]);

  const selected = allPeople.find((p) => p.id === selectedId) ?? null;
  const activePhoto = photoOverride ?? selected?.photoUrl ?? null;
  const accentHex = institute.themeColor || config.brandColor || "#4F46E5";
  const instShort = institute.instituteName
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoOverride(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleDownloadPdf = async () => {
    if (!selected) return;
    setExporting(true);
    try {
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [54, 85.6],
      });

      if (cardType === "student") {
        // ── STUDENT ID: Crisp Modern Scholar (Light + Brand Accent) ──
        const [r, g, b] = hexToRgb(accentHex);

        doc.setFillColor(255, 255, 255);
        doc.rect(0, 0, 54, 85.6, "F");

        // Header band
        doc.setFillColor(r, g, b);
        doc.rect(0, 0, 54, 24, "F");
        // Subtle lighter accent corner
        doc.setFillColor(Math.min(255, r + 28), Math.min(255, g + 28), Math.min(255, b + 28));
        doc.triangle(36, 0, 54, 0, 54, 24, "F");

        // Lanyard slot
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(22, 2.5, 10, 2, 1, 1, "F");

        // Institute name
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.2);
        doc.text(institute.instituteName.slice(0, 26).toUpperCase(), 27, 10.5, {
          align: "center",
        });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(5);
        doc.text(`ACADEMIC IDENTITY  •  ${terminology.student.toUpperCase()}`, 27, 14.5, {
          align: "center",
        });

        // Photo overlapping header
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(16, 17, 22, 24, 3, 3, "F");
        doc.setFillColor(244, 244, 245);
        doc.setDrawColor(228, 228, 231);
        doc.roundedRect(17, 18, 20, 22, 2.5, 2.5, "FD");
        if (activePhoto && activePhoto.startsWith("data:image/")) {
          const fmt = activePhoto.includes("image/png") ? "PNG" : "JPEG";
          doc.addImage(activePhoto, fmt, 17, 18, 20, 22);
        } else {
          doc.setTextColor(r, g, b);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(12);
          doc.text(getInitials(selected.name), 27, 31, { align: "center" });
        }

        // Role pill
        doc.setFillColor(r, g, b);
        doc.roundedRect(18, 42.5, 18, 4, 2, 2, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(4.6);
        doc.text(terminology.student.toUpperCase(), 27, 45.2, { align: "center" });

        // Name & Batch
        doc.setTextColor(9, 9, 11);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.text(selected.name.slice(0, 22), 27, 52, { align: "center" });
        doc.setTextColor(113, 113, 122);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6);
        doc.text(selected.subtitle.slice(0, 32), 27, 56, { align: "center" });

        // Divider
        doc.setDrawColor(228, 228, 231);
        doc.line(6, 58.5, 48, 58.5);

        // Info grid
        let y = 63;
        const rows: Array<[string, string]> = [
          ["ID NO", selected.code],
          ["PHONE", selected.phone],
          ["VALID", validUntil || "—"],
        ];
        if (extraLabel.trim()) rows.push(["BLOOD", extraLabel.trim().slice(0, 10)]);
        rows.forEach(([k, v]) => {
          doc.setTextColor(140, 140, 150);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(5);
          doc.text(k, 8, y);
          doc.setTextColor(9, 9, 11);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(6.5);
          doc.text(v, 21, y);
          y += 4.2;
        });

        // Bottom accent strip
        doc.setFillColor(r, g, b);
        doc.rect(0, 79.6, 54, 6, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(4.8);
        doc.text(institute.phone || institute.address || "Official Student ID", 27, 83.4, {
          align: "center",
        });
      } else {
        // ── TEACHER ID: Executive Obsidian + Gold Faculty Pass ──
        doc.setFillColor(15, 23, 42); // Slate-900
        doc.rect(0, 0, 54, 85.6, "F");

        // Gold foil top stripe & side edge
        doc.setFillColor(217, 119, 6); // Amber-600 gold
        doc.rect(0, 0, 54, 1.8, "F");
        doc.rect(0, 0, 2, 85.6, "F");

        // Lanyard slot
        doc.setFillColor(2, 6, 23);
        doc.setDrawColor(100, 116, 139);
        doc.roundedRect(22, 4, 10, 2, 1, 1, "FD");

        // Institute header
        doc.setTextColor(248, 250, 252);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.text(institute.instituteName.slice(0, 26).toUpperCase(), 27.5, 11.5, {
          align: "center",
        });
        doc.setTextColor(251, 191, 36); // Gold text
        doc.setFont("helvetica", "bold");
        doc.setFontSize(4.8);
        doc.text(`OFFICIAL  •  ${terminology.teacher.toUpperCase()} PASS`, 27.5, 15.2, {
          align: "center",
        });

        // Thin gold rule
        doc.setDrawColor(217, 119, 6);
        doc.setLineWidth(0.3);
        doc.line(10, 17.5, 45, 17.5);

        // Circular gold-ringed photo
        doc.setFillColor(217, 119, 6);
        doc.circle(27.5, 30.5, 11, "F");
        doc.setFillColor(30, 41, 59);
        doc.circle(27.5, 30.5, 10, "F");
        if (activePhoto && activePhoto.startsWith("data:image/")) {
          const fmt = activePhoto.includes("image/png") ? "PNG" : "JPEG";
          doc.addImage(activePhoto, fmt, 18.5, 21.5, 18, 18);
        } else {
          doc.setTextColor(251, 191, 36);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(11);
          doc.text(getInitials(selected.name), 27.5, 32.5, { align: "center" });
        }

        // Name & Designation
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.text(selected.name.slice(0, 22), 27.5, 47, { align: "center" });
        doc.setTextColor(251, 191, 36);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(5.8);
        doc.text(selected.subtitle.slice(0, 28).toUpperCase(), 27.5, 51, {
          align: "center",
        });

        // Executive info panel
        doc.setFillColor(30, 41, 59);
        doc.roundedRect(5, 54, 44.5, 17.5, 1.8, 1.8, "F");

        let y = 58.2;
        const rows: Array<[string, string]> = [
          ["EMP ID", selected.code],
          ["PHONE", selected.phone],
          ["EMAIL", selected.email.slice(0, 20)],
          ["VALID", validUntil || "—"],
        ];
        rows.forEach(([k, v]) => {
          doc.setTextColor(148, 163, 184);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(4.4);
          doc.text(k, 7.5, y);
          doc.setTextColor(248, 250, 252);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(5.2);
          doc.text(v, 17.5, y);
          y += 3.6;
        });

        // Footer bar with signatory
        doc.setFillColor(2, 6, 23);
        doc.rect(2, 73.5, 52, 12.1, "F");
        doc.setTextColor(203, 213, 225);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(5);
        doc.text("VERIFIED FACULTY", 28, 78.6, { align: "center" });
        doc.setDrawColor(71, 85, 105);
        doc.line(15, 81.2, 41, 81.2);
        doc.setTextColor(100, 116, 139);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(4.2);
        doc.text("Authorized Signatory", 28, 83.6, { align: "center" });
      }

      const safeName = selected.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      doc.save(`${cardType}-id-${safeName}.pdf`);
      toast.success(
        `${cardType === "student" ? "Student" : "Teacher"} ID PDF downloaded`
      );
    } catch {
      toast.error("Could not generate PDF");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="ID Maker"
        description={`Two distinct, print-ready CR80 designs: Modern Scholar for ${terminology.students.toLowerCase()} and Executive Faculty Pass for ${terminology.teachers.toLowerCase()}.`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={!selected}
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </Button>
            <Button
              size="sm"
              disabled={!selected || exporting}
              onClick={handleDownloadPdf}
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Download PDF
            </Button>
          </>
        }
      />

      <Tabs
        value={cardType}
        onValueChange={(v) => {
          setCardType(v as CardType);
          setSelectedId("");
          setQuery("");
          setDebouncedQuery("");
          setPhotoOverride(null);
          setExtraLabel("");
        }}
      >
        <TabsList>
          <TabsTrigger value="student" className="gap-1.5">
            <GraduationCap className="h-3.5 w-3.5" />
            {terminology.student} ID
          </TabsTrigger>
          <TabsTrigger value="teacher" className="gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            {terminology.teacher} Pass
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Controls */}
        <Card className="lg:col-span-7 print:hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">
              Select {cardType === "student" ? terminology.student : terminology.teacher}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, ID, or batch..."
                className="pl-9"
              />
            </div>

            {loadingTeachers && cardType === "teacher" ? (
              <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading {terminology.teachers.toLowerCase()}...
              </div>
            ) : !q ? (
              <div className="rounded-md border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                Start typing a name, ID, or{" "}
                {cardType === "teacher" ? "email" : terminology.batch.toLowerCase()}{" "}
                to search.
              </div>
            ) : people.length === 0 ? (
              <EmptyState
                icon={IdCard}
                title={`No ${cardType === "student" ? terminology.students.toLowerCase() : terminology.teachers.toLowerCase()} found`}
                description={
                  cardType === "student"
                    ? "Add a student first to generate their ID card."
                    : "Ask the Admin to create a teacher account first."
                }
              />
            ) : (
              <div className="max-h-56 overflow-y-auto rounded-md border border-border divide-y divide-border/70">
                {people.map((person) => {
                  const active = selected?.id === person.id;
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(person.id);
                        setPhotoOverride(null);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs transition-colors hover:bg-muted cursor-pointer touch-manipulation",
                        active && "bg-brand-soft/60"
                      )}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-foreground">
                          {person.name}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          {cardType === "teacher" ? person.email : person.subtitle}
                        </div>
                      </div>
                      <Badge variant="outline" className="shrink-0 font-mono text-[10px]">
                        {person.code}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="id-valid">Valid Until</Label>
                <Input
                  id="id-valid"
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="id-extra">
                  {cardType === "student"
                    ? "Blood Group (optional)"
                    : "Designation / Subject"}
                </Label>
                <Input
                  id="id-extra"
                  value={extraLabel}
                  onChange={(e) => setExtraLabel(e.target.value)}
                  placeholder={
                    cardType === "student" ? "e.g., O+" : "e.g., Senior Physics"
                  }
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border p-3">
              <div className="text-xs text-muted-foreground">
                Upload a passport photo (included in preview &amp; PDF).
              </div>
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-muted touch-manipulation">
                <Upload className="h-3.5 w-3.5" />
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Right: Distinct Premium Live Preview */}
        <div className="lg:col-span-5 flex flex-col items-center justify-start gap-3">
          {!selected ? (
            <Card className="w-full p-8 text-center text-xs text-muted-foreground">
              Select a {cardType} to preview their ID card.
            </Card>
          ) : (
            <div id="id-card-print-area">
              {cardType === "student" ? (
            /* ═══ STUDENT ID: Modern Scholar Edition ═══ */
            <div className="relative w-[278px] overflow-hidden rounded-[22px] border border-zinc-200 bg-white text-zinc-950 shadow-[0_24px_60px_-20px_rgba(9,9,11,0.35)] print:shadow-none">
              {/* Layered Brand Header */}
              <div
                className="relative px-5 pt-4 pb-12 text-center text-white overflow-hidden"
                style={{ backgroundColor: accentHex }}
              >
                <div
                  className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/15"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute -left-8 bottom-0 h-20 w-20 rounded-full bg-white/10"
                  aria-hidden="true"
                />
                {/* Lanyard slot */}
                <div className="mx-auto mb-3 h-2 w-12 rounded-full bg-white/85 shadow-inner" />
                <div className="relative text-sm font-bold tracking-wide uppercase truncate">
                  {institute.instituteName}
                </div>
                <div className="relative mt-0.5 text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/85">
                  Academic Identity Card
                </div>
              </div>

              {/* Overlapping Framed Photo */}
              <div className="relative -mt-10 flex justify-center">
                <div className="h-[108px] w-[96px] overflow-hidden rounded-2xl border-4 border-white bg-zinc-100 shadow-lg ring-1 ring-zinc-200 flex items-center justify-center">
                  {activePhoto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={activePhoto}
                      alt={selected.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span
                      className="text-2xl font-bold tracking-tight"
                      style={{ color: accentHex }}
                    >
                      {getInitials(selected.name)}
                    </span>
                  )}
                </div>
              </div>

              {/* Student Badge */}
              <div className="mt-3 flex justify-center">
                <span
                  className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-white shadow-xs"
                  style={{ backgroundColor: accentHex }}
                >
                  <GraduationCap className="h-3 w-3" />
                  {terminology.student}
                </span>
              </div>

              {/* Identity */}
              <div className="px-5 pt-2.5 text-center">
                <div className="text-[17px] font-bold leading-tight tracking-tight text-zinc-950 truncate">
                  {selected.name}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-zinc-500 truncate">
                  {selected.subtitle}
                </div>
              </div>

              {/* Details */}
              <div className="mx-5 mt-4 space-y-2 border-t border-zinc-200/90 pt-3.5 pb-4 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
                    ID No
                  </span>
                  <span className="font-mono font-bold text-zinc-900 truncate">
                    {selected.code}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
                    Phone
                  </span>
                  <span className="font-semibold text-zinc-900 tabular-nums truncate">
                    {selected.phone}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
                    Valid Thru
                  </span>
                  <span className="font-semibold text-zinc-900 tabular-nums">
                    {validUntil || "—"}
                  </span>
                </div>
                {extraLabel.trim() && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
                      Blood Group
                    </span>
                    <span className="font-bold text-rose-600">{extraLabel}</span>
                  </div>
                )}
              </div>

              {/* Brand Footer Strip */}
              <div
                className="flex items-center justify-between px-4 py-2 text-[9.5px] font-medium text-white/95"
                style={{ backgroundColor: accentHex }}
              >
                <span className="font-bold tracking-wider">{instShort}</span>
                <span className="truncate pl-2 tabular-nums">
                  {institute.phone || institute.address || "Official Student ID"}
                </span>
              </div>
            </div>
          ) : (
            /* ═══ TEACHER PASS: Executive Obsidian & Gold Edition ═══ */
            <div className="relative w-[278px] overflow-hidden rounded-[22px] border border-amber-500/35 bg-slate-950 text-white shadow-[0_26px_65px_-20px_rgba(2,6,23,0.65)] print:shadow-none">
              {/* Gold top trim + vertical side bar */}
              <div className="h-1.5 w-full bg-gradient-to-r from-amber-600 via-amber-300 to-amber-600" />
              <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-amber-500 via-amber-300 to-amber-700" />

              {/* Subtle radial sheen */}
              <div
                className="pointer-events-none absolute -right-12 -top-10 h-40 w-40 rounded-full bg-amber-400/10 blur-2xl"
                aria-hidden="true"
              />

              {/* Lanyard slot */}
              <div className="pt-3.5">
                <div className="mx-auto h-2 w-12 rounded-full border border-slate-600 bg-slate-900 shadow-inner" />
              </div>

              {/* Institute Header */}
              <div className="px-5 pt-3 text-center">
                <div className="text-[13px] font-bold tracking-[0.06em] uppercase text-white truncate">
                  {institute.instituteName}
                </div>
                <div className="mt-1 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.22em] text-amber-400">
                  <BadgeCheck className="h-3 w-3" />
                  Official {terminology.teacher} Pass
                </div>
                <div className="mx-auto mt-2.5 h-px w-24 bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />
              </div>

              {/* Circular Gold-Ringed Photo */}
              <div className="mt-4 flex justify-center">
                <div className="rounded-full bg-gradient-to-tr from-amber-600 via-amber-300 to-amber-500 p-[3px] shadow-[0_8px_28px_-8px_rgba(245,158,11,0.45)]">
                  <div className="flex h-[96px] w-[96px] items-center justify-center overflow-hidden rounded-full border-2 border-slate-950 bg-slate-800">
                    {activePhoto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activePhoto}
                        alt={selected.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl font-bold tracking-tight text-amber-300">
                        {getInitials(selected.name)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Name & Designation */}
              <div className="px-5 pt-3 text-center">
                <div className="text-[17px] font-bold leading-tight tracking-tight text-white truncate">
                  {selected.name}
                </div>
                <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-400/95 truncate">
                  {selected.subtitle}
                </div>
              </div>

              {/* Dark Glass Details Panel */}
              <div className="mx-4 mt-4 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-3 space-y-1.5 text-[10.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">
                    Emp ID
                  </span>
                  <span className="font-mono font-bold text-amber-300">
                    {selected.code}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">
                    Phone
                  </span>
                  <span className="font-medium text-slate-100 tabular-nums truncate">
                    {selected.phone}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">
                    Email
                  </span>
                  <span className="font-medium text-slate-100 truncate">
                    {selected.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] uppercase tracking-wider text-slate-400">
                    Valid Thru
                  </span>
                  <span className="font-medium text-slate-100 tabular-nums">
                    {validUntil || "—"}
                  </span>
                </div>
              </div>

              {/* Executive Footer w/ Signatory */}
              <div className="mt-4 flex flex-col items-center border-t border-slate-800 bg-black/50 px-4 py-3 text-center">
                <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider text-amber-400">
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                  Verified Faculty
                </div>
                <div className="mt-2.5 w-32 border-t border-slate-700 pt-1 text-[8.5px] text-slate-400">
                  Authorized Signatory
                </div>
              </div>
            </div>
              )}
            </div>
          )}

          <p className="text-[11px] text-muted-foreground print:hidden">
            CR80 Portrait • 54 × 85.6 mm •{" "}
            {cardType === "student"
              ? "Modern Scholar Edition"
              : "Executive Obsidian & Gold Edition"}
          </p>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          @page {
            size: auto;
            margin: 8mm;
          }
          body * {
            visibility: hidden !important;
          }
          #id-card-print-area,
          #id-card-print-area * {
            visibility: visible !important;
          }
          #id-card-print-area {
            position: fixed !important;
            left: 50% !important;
            top: 50% !important;
            transform: translate(-50%, -50%) !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>
    </div>
  );
}
