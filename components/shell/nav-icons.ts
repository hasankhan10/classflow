import {
  LayoutDashboard,
  Users,
  Layers,
  CalendarCheck2,
  IndianRupee,
  FileSpreadsheet,
  UserPlus,
  GraduationCap,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import type { NavIconKey } from "@/lib/config";

export const NAV_ICONS: Record<NavIconKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  students: Users,
  batches: Layers,
  attendance: CalendarCheck2,
  fees: IndianRupee,
  tests: FileSpreadsheet,
  enquiries: UserPlus,
  faculty: GraduationCap,
  settings: Settings,
  assistant: Sparkles,
};
