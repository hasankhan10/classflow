import type {
  DbAttendanceStatus,
  DbInstituteMode,
  DbPaymentMode,
  DbStudentStatus,
  DbUserRole,
} from "@/lib/supabase/types";

export type FeeStatus = "paid" | "partial" | "overdue";

export interface AdminGroup {
  id: string;
  name: string;
  timing: string;
  defaultFee: number;
  teacherId: string | null;
  status: "active" | "upcoming" | "archived";
}

export interface AdminEnrollment {
  id: string;
  studentId: string;
  groupId: string;
  customFee: number | null;
  joinedAt: string;
  status: "active" | "paused" | "completed" | "withdrawn";
}

export interface AdminStudent {
  id: string;
  admissionNo: string;
  fullName: string;
  photoUrl: string | null;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  joinDate: string;
  portalToken: string;
  status: DbStudentStatus;
  createdAt: string;
}

export interface AdminPayment {
  id: string;
  receiptNo: string;
  studentId: string;
  groupId: string | null;
  amountPaid: number;
  paymentMode: DbPaymentMode;
  paymentDate: string;
  notes: string;
  collectedBy: string | null;
  createdAt: string;
}

export interface AdminExpense {
  id: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  notes: string;
  loggedBy: string | null;
  createdAt: string;
}

export interface AdminAttendance {
  id: string;
  studentId: string;
  groupId: string;
  date: string;
  status: DbAttendanceStatus;
  createdAt: string;
}

export interface AdminStaffMember {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: DbUserRole;
  isActive: boolean;
  createdAt: string;
}

export interface AdminInstituteProfile {
  instituteName: string;
  logoUrl: string | null;
  address: string;
  phone: string;
  upiId: string;
  themeColor: string;
  mode: DbInstituteMode;
}

export interface ComputedStudentSummary {
  student: AdminStudent;
  groupIds: string[];
  groupNames: string[];
  totalFee: number;
  totalPaid: number;
  pendingDue: number;
  feeStatus: FeeStatus;
  attendancePct: number;
  payments: AdminPayment[];
  presentDays: number;
  totalDays: number;
}

export interface MonthlyFinancialPoint {
  month: string;
  collection: number;
  expenses: number;
}

export interface ActivityFeedItem {
  id: string;
  kind: "payment" | "attendance";
  title: string;
  subtitle: string;
  amount?: number;
  status: "paid" | "present" | "absent" | "late";
  timestamp: string;
}
