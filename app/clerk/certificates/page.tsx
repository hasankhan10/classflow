"use client";

import * as React from "react";
import { jsPDF } from "jspdf";
import { Download, Loader2, Printer, Search } from "lucide-react";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/sonner";

type CertType = "bonafide" | "transfer" | "character";

const CERT_META: Record<CertType, { title: string; heading: string }> = {
  bonafide: { title: "Bonafide", heading: "BONAFIDE CERTIFICATE" },
  transfer: { title: "Transfer (TC)", heading: "TRANSFER CERTIFICATE" },
  character: { title: "Character", heading: "CHARACTER CERTIFICATE" },
};

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace("#", "");
  if (c.length !== 6) return [79, 70, 229];
  return [
    parseInt(c.slice(0, 2), 16),
    parseInt(c.slice(2, 4), 16),
    parseInt(c.slice(4, 6), 16),
  ];
}

export default function ClerkCertificatesPage() {
  const { config, terminology } = useInstituteConfig();
  const { institute, studentSummaries } = useAdminData();

  const [certType, setCertType] = React.useState<CertType>("bonafide");
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [selectedId, setSelectedId] = React.useState("");
  const [issueDate, setIssueDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [purpose, setPurpose] = React.useState("");
  const [exporting, setExporting] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  const q = debouncedQuery.trim().toLowerCase();
  const matches = React.useMemo(() => {
    if (!q) return [];
    return studentSummaries.filter(
      (s) =>
        s.student.fullName.toLowerCase().includes(q) ||
        s.student.admissionNo.toLowerCase().includes(q)
    );
  }, [studentSummaries, q]);

  const selected =
    studentSummaries.find((s) => s.student.id === selectedId) ?? null;

  const instName = institute.instituteName || config.name;
  const batchName = selected?.groupNames.join(", ") || terminology.batch;

  const bodyText = React.useMemo(() => {
    if (!selected) return "";
    const s = selected.student;
    if (certType === "bonafide") {
      return `This is to certify that ${s.fullName} (Admission No: ${s.admissionNo})${s.guardianName ? `, ward of ${s.guardianName}` : ""}, is a bonafide student of ${instName}, currently enrolled in ${batchName}.${purpose.trim() ? ` This certificate is issued for ${purpose.trim()}.` : ""}`;
    }
    if (certType === "transfer") {
      return `This is to certify that ${s.fullName} (Admission No: ${s.admissionNo})${s.guardianName ? `, ward of ${s.guardianName}` : ""}, was enrolled at ${instName} in ${batchName} (joined ${s.joinDate}). All institutional dues are verified and this Transfer Certificate is issued upon request.${purpose.trim() ? ` Reason: ${purpose.trim()}.` : ""}`;
    }
    return `This is to certify that ${s.fullName} (Admission No: ${s.admissionNo}) has been a student of ${instName} in ${batchName}. To the best of our knowledge, their conduct and character have been good and satisfactory during their association with the institute.`;
  }, [selected, certType, instName, batchName, purpose]);

  const handleDownloadPdf = () => {
    if (!selected) return;
    setExporting(true);
    try {
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const [r, g, b] = hexToRgb(config.brandColor || "#4F46E5");

      doc.setDrawColor(r, g, b);
      doc.setLineWidth(1);
      doc.rect(12, 12, 186, 273);
      doc.setLineWidth(0.3);
      doc.rect(15, 15, 180, 267);

      doc.setTextColor(r, g, b);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.text(instName.toUpperCase(), 105, 42, { align: "center" });

      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text(institute.address || institute.phone || "", 105, 50, {
        align: "center",
      });

      doc.setDrawColor(r, g, b);
      doc.line(30, 58, 180, 58);

      doc.setTextColor(24, 24, 27);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text(CERT_META[certType].heading, 105, 82, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Date: ${issueDate}`, 175, 102, { align: "right" });

      doc.setFontSize(12);
      const wrapped = doc.splitTextToSize(bodyText, 150);
      doc.text(wrapped, 30, 124, { lineHeightFactor: 1.8 });

      doc.setFontSize(10);
      doc.text("We wish them all the very best for their future endeavors.", 30, 190);

      doc.setDrawColor(113, 113, 122);
      doc.line(30, 245, 78, 245);
      doc.line(132, 245, 180, 245);
      doc.setFontSize(9.5);
      doc.text("Institute Seal", 54, 252, { align: "center" });
      doc.text("Principal / Director", 156, 252, { align: "center" });

      const safe = selected.student.fullName.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      doc.save(`${certType}-certificate-${safe}.pdf`);
      toast.success("Certificate PDF downloaded");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Certificates Generator"
        description="Generate white-label Bonafide, Transfer (TC), and Character Certificates."
        actions={
          <div className="flex gap-2 print:hidden">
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
          </div>
        }
      />

      <Tabs
        value={certType}
        onValueChange={(v) => setCertType(v as CertType)}
        className="print:hidden"
      >
        <TabsList>
          <TabsTrigger value="bonafide">Bonafide</TabsTrigger>
          <TabsTrigger value="transfer">Transfer (TC)</TabsTrigger>
          <TabsTrigger value="character">Character</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 print:hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Certificate Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cert-search">Search {terminology.student}</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="cert-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Type name or admission ID..."
                  className="pl-9"
                />
              </div>
              {q.length > 0 && (
                <div className="max-h-44 overflow-y-auto rounded-md border border-border divide-y divide-border/70">
                  {matches.length === 0 ? (
                    <div className="px-3 py-3 text-center text-xs text-muted-foreground">
                      No matching students found.
                    </div>
                  ) : (
                    matches.map((s) => (
                      <button
                        key={s.student.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(s.student.id);
                          setQuery("");
                          setDebouncedQuery("");
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-muted cursor-pointer touch-manipulation"
                      >
                        <span className="truncate font-medium">
                          {s.student.fullName}
                        </span>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {s.student.admissionNo}
                        </Badge>
                      </button>
                    ))
                  )}
                </div>
              )}
              {selected && (
                <div className="rounded-md border border-brand/25 bg-brand-soft/50 px-3 py-2 text-xs font-semibold">
                  {selected.student.fullName} ({selected.student.admissionNo})
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cert-date">Issue Date</Label>
              <Input
                id="cert-date"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cert-purpose">Purpose / Reason (optional)</Label>
              <Input
                id="cert-purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g., Scholarship / Passport / Relocation"
              />
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-7">
          <div
            id="certificate-print-area"
            className="rounded-xl border-2 bg-white p-6 sm:p-10 text-zinc-950 shadow-sm space-y-6"
            style={{ borderColor: config.brandColor }}
          >
            <div className="text-center border-b pb-4" style={{ borderColor: config.brandColor }}>
              <div
                className="text-xl sm:text-2xl font-bold uppercase tracking-wide"
                style={{ color: config.brandColor }}
              >
                {instName}
              </div>
              {(institute.address || institute.phone) && (
                <div className="mt-1 text-xs text-zinc-500">
                  {[institute.address, institute.phone].filter(Boolean).join(" • ")}
                </div>
              )}
            </div>

            <div className="text-center">
              <h2 className="text-base sm:text-lg font-bold tracking-[0.14em] uppercase underline underline-offset-8">
                {CERT_META[certType].heading}
              </h2>
            </div>

            <div className="text-right text-xs text-zinc-500 tabular-nums">
              Date: {issueDate}
            </div>

            <p className="text-sm leading-8 text-zinc-800 min-h-[120px]">
              {selected
                ? bodyText
                : `Search and select a ${terminology.student.toLowerCase()} on the left to preview the certificate.`}
            </p>

            <p className="text-xs text-zinc-600">
              We wish them all the very best for their future endeavors.
            </p>

            <div className="grid grid-cols-2 gap-8 pt-14 text-center text-xs text-zinc-500">
              <div className="border-t border-zinc-400 pt-1.5">Institute Seal</div>
              <div className="border-t border-zinc-400 pt-1.5">Principal / Director</div>
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body * {
            visibility: hidden !important;
          }
          #certificate-print-area,
          #certificate-print-area * {
            visibility: visible !important;
          }
          #certificate-print-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            box-shadow: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>
    </div>
  );
}
