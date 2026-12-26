"use client";

import * as React from "react";
import {
  Building2,
  Download,
  GraduationCap,
  Home,
  Loader2,
  Save,
  Upload,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { exportAllAdminData } from "@/lib/admin/csv";
import { MODE_METADATA, type InstituteMode } from "@/lib/config";
import { cn } from "@/lib/utils";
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
import { toast } from "@/components/ui/sonner";

const MODE_ICON_MAP: Record<InstituteMode, typeof GraduationCap> = {
  coaching: GraduationCap,
  school: Building2,
  tuition: Home,
};

export default function AdminSettingsPage() {
  const { config, terminology, setMode } = useInstituteConfig();
  const {
    institute,
    students,
    payments,
    attendance,
    expenses,
    groups,
    isLiveSupabase,
    saveInstituteProfile,
  } = useAdminData();

  const [nameDraft, setNameDraft] = React.useState<string | null>(null);
  const [addressDraft, setAddressDraft] = React.useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = React.useState<string | null>(null);
  const [upiDraft, setUpiDraft] = React.useState<string | null>(null);
  const [logoFile, setLogoFile] = React.useState<File | null>(null);
  const [logoPreviewDraft, setLogoPreviewDraft] = React.useState<string | null>(
    null
  );
  const [savingProfile, setSavingProfile] = React.useState(false);

  const name = nameDraft ?? institute.instituteName;
  const address = addressDraft ?? institute.address;
  const phone = phoneDraft ?? institute.phone;
  const upiId = upiDraft ?? institute.upiId;
  const logoPreview = logoPreviewDraft ?? institute.logoUrl;

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = () => setLogoPreviewDraft(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await saveInstituteProfile(
        {
          instituteName: name.trim() || institute.instituteName,
          address: address.trim(),
          phone: phone.trim(),
          upiId: upiId.trim(),
          themeColor: config.brandColor.toUpperCase(),
          mode: config.mode,
        },
        logoFile
      );
      setNameDraft(null);
      setAddressDraft(null);
      setPhoneDraft(null);
      setUpiDraft(null);
      setLogoFile(null);
      setLogoPreviewDraft(null);
      toast.success("Institute settings saved", {
        description: isLiveSupabase
          ? "Updated in Supabase settings table."
          : "Saved locally (preview mode).",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleExportAll = () => {
    exportAllAdminData({ students, payments, attendance, expenses, groups });
    toast.success("Exporting all data as CSV", {
      description: "Students, Payments, Attendance, and Expenses downloads started.",
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Configure institute branding, white-label mode, and full CSV backups."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExportAll}>
              <Download className="h-3.5 w-3.5" />
              Export All Data (CSV)
            </Button>
            <Button size="sm" onClick={handleSaveProfile} disabled={savingProfile}>
              {savingProfile ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Profile
            </Button>
          </>
        }
      />

      {/* Institute Profile & Branding */}
      <Card>
          <CardHeader>
            <CardTitle>Institute Profile</CardTitle>
            <CardDescription>
              Shown on PDF receipts, dynamic UPI QR codes, WhatsApp messages,
              and the parent magic portal.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4 rounded-lg border border-dashed border-border bg-zinc-50/70 dark:bg-zinc-900/40 p-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-brand text-brand-foreground text-sm font-semibold">
                {logoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoPreview}
                    alt="Institute logo"
                    className="h-full w-full object-cover bg-white"
                  />
                ) : (
                  config.shortName
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-foreground">
                  Institute Logo
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Square PNG or SVG recommended. Stored in Supabase Storage.
                </p>
              </div>
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted">
                <Upload className="h-3.5 w-3.5" />
                Upload Logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="set-inst-name">Institute Name</Label>
                <Input
                  id="set-inst-name"
                  value={name}
                  onChange={(e) => setNameDraft(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-phone">Phone Number</Label>
                <Input
                  id="set-phone"
                  value={phone}
                  onChange={(e) => setPhoneDraft(e.target.value)}
                  placeholder="+91 98201 44000"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-upi">Institute UPI ID (for QR codes)</Label>
                <Input
                  id="set-upi"
                  value={upiId}
                  onChange={(e) => setUpiDraft(e.target.value)}
                  placeholder="yourinstitute@icici"
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="set-address">Address</Label>
                <Input
                  id="set-address"
                  value={address}
                  onChange={(e) => setAddressDraft(e.target.value)}
                  placeholder="Street, Area, City, PIN"
                />
              </div>
            </div>
          </CardContent>
        </Card>

      {/* Mode Toggle */}
      <Card>
        <CardHeader>
          <CardTitle>Operating Mode</CardTitle>
          <CardDescription>
            Immediately updates terminology across the entire app ({terminology.batch},{" "}
            {terminology.teacher}, {terminology.test}, {terminology.student}).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(["tuition", "coaching", "school"] as InstituteMode[]).map((m) => {
            const Icon = MODE_ICON_MAP[m];
            const active = config.mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m, true);
                  toast.success(`Switched to ${MODE_METADATA[m].label}`);
                }}
                className={cn(
                  "flex flex-col items-start rounded-xl border p-4 text-left transition-all cursor-pointer",
                  active
                    ? "border-brand bg-brand-soft/60 ring-1 ring-brand/25"
                    : "border-border bg-surface hover:border-zinc-300 dark:hover:border-zinc-700"
                )}
              >
                <div className="flex w-full items-center justify-between">
                  <div
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-lg",
                      active
                        ? "bg-brand text-brand-foreground"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  {active && <Badge variant="default">Active</Badge>}
                </div>
                <div className="mt-3 text-sm font-semibold text-foreground">
                  {MODE_METADATA[m].shortLabel}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {MODE_METADATA[m].description}
                </p>
              </button>
            );
          })}
        </CardContent>
      </Card>

      {/* 1-Click Backup Card */}
      <Card className="bg-zinc-50/70 dark:bg-zinc-900/40">
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-sm font-semibold text-foreground">
              1-Click Export All Data
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              Downloads clean Excel-ready CSVs for {students.length} students,{" "}
              {payments.length} payments, {attendance.length} attendance logs,
              and {expenses.length} expenses.
            </p>
          </div>
          <Button variant="outline" onClick={handleExportAll}>
            <Download className="h-4 w-4" />
            Download 4 CSV Backups
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
