import { isValidHexColor } from "@/lib/utils";

export type InstituteMode = "coaching" | "school" | "tuition";

export type UserRole = "admin" | "teacher" | "clerk" | "parent";

export interface ModuleFlags {
  parentPortal: boolean;
  multiTeacher: boolean;
  frontDesk: boolean;
  mockTests: boolean;
  enquiries: boolean;
}

export interface Terminology {
  batch: string;
  batches: string;
  teacher: string;
  teachers: string;
  test: string;
  tests: string;
  student: string;
  students: string;
  enquiry: string;
  enquiries: string;
  feePlan: string;
  rollLabel: string;
}

export interface InstituteConfig {
  name: string;
  shortName: string;
  tagline: string;
  mode: InstituteMode;
  brandColor: string;
  academicSession: string;
  currency: "INR";
  flags: ModuleFlags;
  logoUrl?: string;
}

export interface BrandAccentPreset {
  name: string;
  hex: string;
}

export const BRAND_ACCENT_PRESETS: BrandAccentPreset[] = [
  { name: "Indigo", hex: "#4F46E5" },
  { name: "Blue", hex: "#2563EB" },
  { name: "Emerald", hex: "#059669" },
  { name: "Teal", hex: "#0D9488" },
  { name: "Amber", hex: "#D97706" },
  { name: "Rose", hex: "#E11D48" },
  { name: "Slate", hex: "#18181B" },
];

export const MODE_METADATA: Record<
  InstituteMode,
  {
    label: string;
    shortLabel: string;
    description: string;
    defaultName: string;
    defaultTagline: string;
    defaultFlags: ModuleFlags;
  }
> = {
  coaching: {
    label: "Coaching Institute",
    shortLabel: "Coaching",
    description: "Built for JEE/NEET, foundation & test-prep academies with batches, mock tests, and enquiry pipelines.",
    defaultName: "ClassFlow Academy",
    defaultTagline: "JEE, NEET & Foundation Prep",
    defaultFlags: {
      parentPortal: true,
      multiTeacher: true,
      frontDesk: true,
      mockTests: true,
      enquiries: true,
    },
  },
  school: {
    label: "School (K–12)",
    shortLabel: "School",
    description: "Tailored for small-to-mid schools with classes & sections, teachers, term exams, and parent portal.",
    defaultName: "Greenwood Public School",
    defaultTagline: "CBSE Affiliated • Est. 2012",
    defaultFlags: {
      parentPortal: true,
      multiTeacher: true,
      frontDesk: true,
      mockTests: true,
      enquiries: true,
    },
  },
  tuition: {
    label: "Home Tuition",
    shortLabel: "Tuition",
    description: "Streamlined workspace for solo tutors and small home tuitions—focused on batches, attendance, and fees.",
    defaultName: "Mehta Maths Tuition",
    defaultTagline: "Classes 9–12 • Personal Mentorship",
    defaultFlags: {
      parentPortal: true,
      multiTeacher: false,
      frontDesk: false,
      mockTests: true,
      enquiries: false,
    },
  },
};

const COACHING_TUITION_TERMS: Terminology = {
  batch: "Batch",
  batches: "Batches",
  teacher: "Faculty",
  teachers: "Faculty",
  test: "Exam",
  tests: "Exam Management",
  student: "Student",
  students: "Students",
  enquiry: "Enquiry",
  enquiries: "Enquiries",
  feePlan: "Fee Plan",
  rollLabel: "Student ID",
};

const SCHOOL_TERMS: Terminology = {
  batch: "Class & Section",
  batches: "Classes & Sections",
  teacher: "Teacher",
  teachers: "Teachers",
  test: "Exam",
  tests: "Exam Management",
  student: "Student",
  students: "Students",
  enquiry: "Admission",
  enquiries: "Admissions",
  feePlan: "Fee Structure",
  rollLabel: "Admission No.",
};

export function getTerminology(mode: InstituteMode): Terminology {
  return mode === "school" ? SCHOOL_TERMS : COACHING_TUITION_TERMS;
}

export const ROLE_METADATA: Record<
  UserRole,
  {
    label: string;
    description: string;
    mockUser: { name: string; email: string; subtitle: string };
  }
> = {
  admin: {
    label: "Institute Admin",
    description: "Full access to academics, fees, staff, and white-label settings.",
    mockUser: {
      name: "Ananya Deshmukh",
      email: "ananya@classflow.in",
      subtitle: "Principal / Owner",
    },
  },
  teacher: {
    label: "Teacher / Faculty",
    description: "Mark attendance, view assigned groups, and publish assessments.",
    mockUser: {
      name: "Rohan Kulkarni",
      email: "rohan.k@classflow.in",
      subtitle: "Senior Physics",
    },
  },
  clerk: {
    label: "Front Desk",
    description: "Manage enquiries, admissions, student profiles, and fee receipts.",
    mockUser: {
      name: "Priya Nair",
      email: "desk@classflow.in",
      subtitle: "Admissions Coordinator",
    },
  },
  parent: {
    label: "Parent Portal",
    description: "Track ward attendance, upcoming assessments, and fee invoices.",
    mockUser: {
      name: "Suresh Verma",
      email: "suresh.verma@gmail.com",
      subtitle: "Parent of Aarav Verma",
    },
  },
};

export function getDefaultInstituteConfig(): InstituteConfig {
  const envMode = process.env.NEXT_PUBLIC_INSTITUTE_MODE as InstituteMode | undefined;
  const mode: InstituteMode =
    envMode === "school" || envMode === "tuition" || envMode === "coaching"
      ? envMode
      : "coaching";

  const preset = MODE_METADATA[mode];
  const envName = process.env.NEXT_PUBLIC_INSTITUTE_NAME?.trim();
  const envColor = process.env.NEXT_PUBLIC_BRAND_COLOR?.trim();
  const name = envName && envName.length > 0 ? envName : preset.defaultName;

  return {
    name,
    shortName: name
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    tagline: preset.defaultTagline,
    mode,
    brandColor: envColor && isValidHexColor(envColor) ? envColor : "#4F46E5",
    academicSession: "2026–27",
    currency: "INR",
    flags: { ...preset.defaultFlags },
  };
}

export type NavIconKey =
  | "dashboard"
  | "students"
  | "batches"
  | "attendance"
  | "fees"
  | "tests"
  | "enquiries"
  | "faculty"
  | "settings"
  | "assistant";

export interface NavItem {
  id: string;
  href: string;
  label: string;
  icon: NavIconKey;
  group: "core" | "operations" | "system";
  badge?: string;
  roles: UserRole[];
  requiredFlag?: keyof ModuleFlags;
  mobilePrimary?: boolean;
}

export function getNavItems(config: InstituteConfig, role: UserRole): NavItem[] {
  const t = getTerminology(config.mode);

  // Admin / Owner / Principal: 3 locked mandatory tabs
  if (role === "admin") {
    const adminItems: NavItem[] = [
      {
        id: "admin-dashboard",
        href: "/admin",
        label: "Dashboard",
        icon: "dashboard",
        group: "core",
        roles: ["admin"],
        mobilePrimary: true,
      },
      {
        id: "admin-assistant",
        href: "/assistant",
        label: "AI Assistant",
        icon: "assistant",
        group: "core",
        roles: ["admin"],
      },
      {
        id: "admin-students",
        href: "/admin/students",
        label: `${t.students} & Fees`,
        icon: "students",
        group: "core",
        roles: ["admin"],
        mobilePrimary: true,
      },
      {
        id: "admin-staff",
        href: "/admin/staff",
        label: "Staff Management",
        icon: "faculty",
        group: "core",
        roles: ["admin"],
      },
      {
        id: "admin-settings",
        href: "/admin/settings",
        label: "Settings",
        icon: "settings",
        group: "core",
        roles: ["admin"],
        mobilePrimary: true,
      },
      // Secondary module links filtered by feature flags
      {
        id: "batches",
        href: "/batches",
        label: t.batches,
        icon: "batches",
        group: "operations",
        roles: ["admin"],
      },
      {
        id: "routines",
        href: "/routines",
        label: "Routine & Subjects",
        icon: "attendance",
        group: "operations",
        roles: ["admin"],
      },
      {
        id: "admin-attendance",
        href: "/attendance",
        label: "Attendance",
        icon: "attendance",
        group: "operations",
        roles: ["admin"],
      },
      {
        id: "admin-staff-attendance",
        href: "/staff-attendance",
        label: "Staff Attendance",
        icon: "faculty",
        group: "operations",
        roles: ["admin"],
      },
      {
        id: "admin-payroll",
        href: "/payroll",
        label: "Staff Payroll",
        icon: "fees",
        group: "operations",
        roles: ["admin"],
      },
      {
        id: "admin-notices",
        href: "/admin/notices",
        label: "Notice Board",
        icon: "enquiries",
        group: "operations",
        roles: ["admin"],
      },
      {
        id: "tests",
        href: "/tests",
        label: t.tests,
        icon: "tests",
        group: "operations",
        roles: ["admin"],
        requiredFlag: "mockTests",
      },
      {
        id: "marksheets",
        href: "/marksheets",
        label: "Marksheets",
        icon: "tests",
        group: "operations",
        roles: ["admin"],
      },
      {
        id: "admin-id-maker",
        href: "/admin/id-maker",
        label: "ID Maker",
        icon: "faculty",
        group: "operations",
        roles: ["admin"],
      },
      {
        id: "admin-certificates",
        href: "/admin/certificates",
        label: "Certificates",
        icon: "tests",
        group: "operations",
        roles: ["admin"],
      },
      {
        id: "enquiries",
        href: "/enquiries",
        label: t.enquiries,
        icon: "enquiries",
        group: "operations",
        roles: ["admin"],
        requiredFlag: "enquiries",
      },
    ];

    return adminItems.filter(
      (item) => !item.requiredFlag || config.flags[item.requiredFlag]
    );
  }

  // Teacher / Faculty: 3 locked mandatory tabs (optimized for mobile)
  if (role === "teacher") {
    return [
      {
        id: "teacher-groups",
        href: "/teacher",
        label: `My ${t.batches}`,
        icon: "batches",
        group: "core",
        roles: ["teacher"],
        mobilePrimary: true,
      },
      {
        id: "teacher-attendance",
        href: "/teacher/attendance",
        label: "Attendance",
        icon: "attendance",
        group: "core",
        roles: ["teacher"],
        mobilePrimary: true,
      },
      {
        id: "teacher-academics",
        href: "/teacher/academics",
        label: "Marks & Homework",
        icon: "tests",
        group: "core",
        roles: ["teacher"],
        mobilePrimary: true,
      },
      {
        id: "teacher-routine",
        href: "/teacher/routine",
        label: "My Routine",
        icon: "attendance",
        group: "operations",
        roles: ["teacher"],
      },
      {
        id: "teacher-notices",
        href: "/teacher/notices",
        label: "Notice Board",
        icon: "enquiries",
        group: "operations",
        roles: ["teacher"],
      },
      {
        id: "teacher-self-attendance",
        href: "/self-attendance",
        label: "Self Attendance",
        icon: "attendance",
        group: "operations",
        roles: ["teacher"],
      },
    ];
  }

  // Front Desk / Accountant / Clerk: 3 locked mandatory tabs (no global profit/settings)
  if (role === "clerk") {
    return [
      {
        id: "clerk-enquiries",
        href: "/clerk/enquiries",
        label: `${t.enquiries} & Admissions`,
        icon: "enquiries",
        group: "core",
        roles: ["clerk"],
        mobilePrimary: true,
      },
      {
        id: "clerk-assistant",
        href: "/assistant",
        label: "AI Assistant",
        icon: "assistant",
        group: "core",
        roles: ["clerk"],
      },
      {
        id: "clerk-fees",
        href: "/clerk/fees",
        label: "Fee Collection & Dues",
        icon: "fees",
        group: "core",
        roles: ["clerk"],
        mobilePrimary: true,
      },
      {
        id: "clerk-cashbook",
        href: "/clerk/cashbook",
        label: "Daily Cash & Expenses",
        icon: "dashboard",
        group: "core",
        roles: ["clerk"],
        mobilePrimary: true,
      },
      {
        id: "clerk-exams",
        href: "/clerk/exams",
        label: t.tests,
        icon: "tests",
        group: "core",
        roles: ["clerk"],
      },
      {
        id: "clerk-marksheets",
        href: "/marksheets",
        label: "Marksheets",
        icon: "tests",
        group: "core",
        roles: ["clerk"],
      },
      {
        id: "clerk-routines",
        href: "/routines",
        label: "Routine & Subjects",
        icon: "attendance",
        group: "core",
        roles: ["clerk"],
      },
      {
        id: "clerk-id-maker",
        href: "/clerk/id-maker",
        label: "ID Maker",
        icon: "faculty",
        group: "core",
        roles: ["clerk"],
      },
      {
        id: "clerk-defaulters",
        href: "/clerk/defaulters",
        label: "Fee Defaulters",
        icon: "fees",
        group: "operations",
        roles: ["clerk"],
      },
      {
        id: "clerk-students",
        href: "/clerk/students",
        label: `${t.student} Directory`,
        icon: "students",
        group: "operations",
        roles: ["clerk"],
      },
      {
        id: "clerk-certificates",
        href: "/clerk/certificates",
        label: "Certificates",
        icon: "tests",
        group: "operations",
        roles: ["clerk"],
      },
      {
        id: "clerk-notices",
        href: "/clerk/notices",
        label: "Notice Board",
        icon: "enquiries",
        group: "operations",
        roles: ["clerk"],
      },
      {
        id: "clerk-attendance",
        href: "/attendance",
        label: "Attendance",
        icon: "attendance",
        group: "operations",
        roles: ["clerk"],
      },
      {
        id: "clerk-self-attendance",
        href: "/self-attendance",
        label: "Self Attendance",
        icon: "attendance",
        group: "operations",
        roles: ["clerk"],
      },
    ];
  }

  // Parent / Student Zero-App Portal preview (direct magic link)
  if (role === "parent") {
    return [
      {
        id: "parent-portal",
        href: "/portal/aaaaaaaa-0000-4000-8000-000000000001",
        label: "My Ward Portal",
        icon: "students",
        group: "core",
        roles: ["parent"],
        mobilePrimary: true,
      },
      {
        id: "parent-home",
        href: "/",
        label: "Back to Overview",
        icon: "dashboard",
        group: "system",
        roles: ["parent"],
        mobilePrimary: true,
      },
    ];
  }

  const allItems: NavItem[] = [
    {
      id: "dashboard",
      href: "/",
      label: "Dashboard",
      icon: "dashboard",
      group: "core",
      roles: ["admin", "teacher", "clerk", "parent"],
      mobilePrimary: true,
    },
    {
      id: "students",
      href: "/students",
      label: role === "parent" ? "My Ward" : t.students,
      icon: "students",
      group: "core",
      badge: role === "parent" ? undefined : "248",
      roles: ["admin", "teacher", "clerk", "parent"],
      mobilePrimary: true,
    },
    {
      id: "attendance",
      href: "/attendance",
      label: "Attendance",
      icon: "attendance",
      group: "core",
      roles: ["admin", "teacher", "clerk", "parent"],
      mobilePrimary: true,
    },
    {
      id: "batches",
      href: "/batches",
      label: t.batches,
      icon: "batches",
      group: "core",
      roles: ["admin", "teacher", "clerk"],
    },
    {
      id: "tests",
      href: "/tests",
      label: t.tests,
      icon: "tests",
      group: "operations",
      roles: ["admin", "teacher", "parent"],
      requiredFlag: "mockTests",
    },
    {
      id: "fees",
      href: "/fees",
      label: "Fees & Dues",
      icon: "fees",
      group: "operations",
      badge: role === "clerk" ? "14" : undefined,
      roles: ["admin", "clerk", "parent"],
      mobilePrimary: true,
    },
    {
      id: "enquiries",
      href: "/enquiries",
      label: t.enquiries,
      icon: "enquiries",
      group: "operations",
      badge: "9",
      roles: ["admin", "clerk"],
      requiredFlag: "enquiries",
    },
    {
      id: "faculty",
      href: "/faculty",
      label: t.teachers,
      icon: "faculty",
      group: "operations",
      roles: ["admin", "clerk"],
      requiredFlag: "multiTeacher",
    },
    {
      id: "settings",
      href: "/settings",
      label: "Settings",
      icon: "settings",
      group: "system",
      roles: ["admin"],
    },
  ];

  return allItems.filter((item) => {
    if (!item.roles.includes(role)) return false;
    if (item.requiredFlag && !config.flags[item.requiredFlag]) return false;
    if (item.id === "enquiries" && role === "clerk" && !config.flags.frontDesk) {
      return false;
    }
    return true;
  });
}

export const MODULE_FLAG_LABELS: Record<
  keyof ModuleFlags,
  { label: string; description: string }
> = {
  parentPortal: {
    label: "Parent Portal",
    description: "Allow parents to view attendance, test scores, and fee receipts.",
  },
  multiTeacher: {
    label: "Multi-Teacher Roster",
    description: "Enable staff management and per-teacher group assignments.",
  },
  frontDesk: {
    label: "Front Desk Role",
    description: "Dedicated admissions and fee counter access for reception staff.",
  },
  mockTests: {
    label: "Exam Management",
    description: "Schedule exams and publish scorecards.",
  },
  enquiries: {
    label: "Enquiry Pipeline",
    description: "Track walk-ins, trial classes, and admission follow-ups.",
  },
};
