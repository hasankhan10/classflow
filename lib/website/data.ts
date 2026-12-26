import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/supabase/env";
import { getTerminology, type InstituteMode, type Terminology } from "@/lib/config";
import { SEED_GROUPS, SEED_INSTITUTE_PROFILE } from "@/lib/admin/seed-store";

export interface PublicSiteGroup {
  id: string;
  name: string;
  timing: string;
  defaultFee: number;
  status: "active" | "upcoming" | "archived";
}

export interface PublicSiteData {
  instituteName: string;
  shortName: string;
  logoUrl: string | null;
  address: string;
  phone: string;
  themeColor: string;
  mode: InstituteMode;
  tagline: string;
  terminology: Terminology;
  groups: PublicSiteGroup[];
  activeStudentCount: number;
}

const MODE_TAGLINE: Record<InstituteMode, string> = {
  school: "Nurturing Curious Minds & Lifelong Character",
  coaching: "Structured Preparation for JEE, NEET & Board Excellence",
  tuition: "Focused Small-Group Mentorship for Lasting Clarity",
};

function makeShortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getFallbackSiteData(): PublicSiteData {
  const mode: InstituteMode = SEED_INSTITUTE_PROFILE.mode;
  const instituteName = SEED_INSTITUTE_PROFILE.instituteName;
  return {
    instituteName,
    shortName: makeShortName(instituteName),
    logoUrl: null,
    address: SEED_INSTITUTE_PROFILE.address,
    phone: SEED_INSTITUTE_PROFILE.phone,
    themeColor: SEED_INSTITUTE_PROFILE.themeColor,
    mode,
    tagline: MODE_TAGLINE[mode],
    terminology: getTerminology(mode),
    groups: SEED_GROUPS.map((g) => ({
      id: g.id,
      name: g.name,
      timing: g.timing,
      defaultFee: g.defaultFee,
      status: g.status,
    })),
    activeStudentCount: 10,
  };
}

/**
 * Loads strictly public, non-sensitive institute branding & active programs
 * for the bundled client website. Never exposes UPI ID, student PII, payments,
 * expenses, or staff accounts.
 */
async function fetchPublicSiteDataRaw(): Promise<PublicSiteData> {
  "use cache";
  cacheTag("public-site");
  cacheLife("minutes");

  if (!isServiceRoleConfigured()) {
    return getFallbackSiteData();
  }

  try {
    const admin = createAdminClient();
    const [settingsRes, groupsRes, studentCountRes] = await Promise.all([
      admin
        .from("settings")
        .select("institute_name, logo_url, address, phone, theme_color, mode")
        .limit(1)
        .maybeSingle(),
      admin
        .from("learning_groups")
        .select("id, name, timing, default_fee, status")
        .neq("status", "archived")
        .order("created_at", { ascending: true }),
      admin
        .from("students")
        .select("id", { count: "exact", head: true })
        .eq("status", "active"),
    ]);

    const settings = settingsRes.data;
    const mode: InstituteMode =
      settings?.mode === "school" ||
      settings?.mode === "tuition" ||
      settings?.mode === "coaching"
        ? settings.mode
        : SEED_INSTITUTE_PROFILE.mode;

    const instituteName =
      settings?.institute_name?.trim() || SEED_INSTITUTE_PROFILE.instituteName;

    const groups: PublicSiteGroup[] = (groupsRes.data ?? []).map((g) => ({
      id: g.id,
      name: g.name,
      timing: g.timing ?? "Schedule shared at counseling",
      defaultFee: Number(g.default_fee ?? 0),
      status: g.status,
    }));

    return {
      instituteName,
      shortName: makeShortName(instituteName),
      logoUrl: settings?.logo_url ?? null,
      address: settings?.address ?? SEED_INSTITUTE_PROFILE.address,
      phone: settings?.phone ?? SEED_INSTITUTE_PROFILE.phone,
      themeColor: settings?.theme_color ?? SEED_INSTITUTE_PROFILE.themeColor,
      mode,
      tagline: MODE_TAGLINE[mode],
      terminology: getTerminology(mode),
      groups: groups.length > 0 ? groups : getFallbackSiteData().groups,
      activeStudentCount: studentCountRes.count ?? 0,
    };
  } catch {
    return getFallbackSiteData();
  }
}

export const getPublicSiteData = cache(fetchPublicSiteDataRaw);
