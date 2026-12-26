import Papa from "papaparse";
import type {
  AdminAttendance,
  AdminExpense,
  AdminGroup,
  AdminPayment,
  AdminStudent,
} from "@/lib/admin/types";

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<unknown>>
): void {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  // Add UTF-8 BOM so Microsoft Excel properly renders Indian Rupee (₹) characters
  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAllAdminData(payload: {
  students: AdminStudent[];
  payments: AdminPayment[];
  attendance: AdminAttendance[];
  expenses: AdminExpense[];
  groups: AdminGroup[];
}): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const studentMap = new Map(payload.students.map((s) => [s.id, s.fullName]));
  const groupMap = new Map(payload.groups.map((g) => [g.id, g.name]));

  // 1. Students CSV
  downloadCsv(
    `classflow-students-${stamp}.csv`,
    [
      "Admission No",
      "Full Name",
      "Phone",
      "Guardian Name",
      "Guardian Phone",
      "Address",
      "Join Date",
      "Status",
      "Portal Token",
    ],
    payload.students.map((s) => [
      s.admissionNo,
      s.fullName,
      s.phone,
      s.guardianName,
      s.guardianPhone,
      s.address,
      s.joinDate,
      s.status,
      s.portalToken,
    ])
  );

  // Stagger subsequent downloads slightly so browsers allow all 4 files cleanly
  setTimeout(() => {
    downloadCsv(
      `classflow-payments-${stamp}.csv`,
      [
        "Receipt No",
        "Student",
        "Batch/Class",
        "Amount (INR)",
        "Mode",
        "Date",
        "Notes",
      ],
      payload.payments.map((p) => [
        p.receiptNo,
        studentMap.get(p.studentId) ?? p.studentId,
        p.groupId ? groupMap.get(p.groupId) ?? "" : "",
        p.amountPaid,
        p.paymentMode.toUpperCase(),
        p.paymentDate,
        p.notes,
      ])
    );
  }, 220);

  setTimeout(() => {
    downloadCsv(
      `classflow-attendance-${stamp}.csv`,
      ["Date", "Student", "Batch/Class", "Status"],
      payload.attendance.map((a) => [
        a.date,
        studentMap.get(a.studentId) ?? a.studentId,
        groupMap.get(a.groupId) ?? a.groupId,
        a.status,
      ])
    );
  }, 440);

  setTimeout(() => {
    downloadCsv(
      `classflow-expenses-${stamp}.csv`,
      ["Date", "Title", "Category", "Amount (INR)", "Notes"],
      payload.expenses.map((e) => [
        e.expenseDate,
        e.title,
        e.category,
        e.amount,
        e.notes,
      ])
    );
  }, 660);
}

export function downloadStudentImportTemplate(defaultGroupName: string): void {
  downloadCsv(
    "classflow-student-import-template.csv",
    [
      "full_name",
      "phone",
      "guardian_name",
      "guardian_phone",
      "address",
      "group_name",
      "custom_fee",
    ],
    [
      [
        "Pranav Deshmukh",
        "+91 98201 11223",
        "Rajesh Deshmukh",
        "+91 98201 11224",
        "Kothrud, Pune",
        defaultGroupName,
        "",
      ],
      [
        "Shruti Agarwal",
        "+91 98112 33445",
        "Pankaj Agarwal",
        "+91 98112 33446",
        "Baner, Pune",
        defaultGroupName,
        "4000",
      ],
    ]
  );
}

export interface ParsedStudentRow {
  rowNumber: number;
  fullName: string;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  groupName: string;
  customFee: number | null;
  error?: string;
}

export function parseStudentImportCsv(
  file: File
): Promise<ParsedStudentRow[]> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => header.trim().toLowerCase().replace(/\s+/g, "_"),
      complete: (results) => {
        const rows: ParsedStudentRow[] = results.data.map((raw, idx) => {
          const fullName = (raw.full_name || raw.name || "").trim();
          const phone = (raw.phone || raw.student_phone || "").trim();
          const guardianName = (raw.guardian_name || raw.guardian || "").trim();
          const guardianPhone = (raw.guardian_phone || phone).trim();
          const address = (raw.address || "").trim();
          const groupName = (raw.group_name || raw.batch || raw.class || "").trim();
          const feeRaw = (raw.custom_fee || "").trim();
          const feeNum = feeRaw ? Number(feeRaw.replace(/[₹,\s]/g, "")) : NaN;

          let error: string | undefined;
          if (!fullName || fullName.length < 2) {
            error = "Missing full_name";
          } else if (!guardianPhone || guardianPhone.replace(/\D/g, "").length < 10) {
            error = "Invalid guardian_phone / phone";
          } else if (feeRaw && (Number.isNaN(feeNum) || feeNum < 0)) {
            error = "Invalid custom_fee";
          }

          return {
            rowNumber: idx + 2,
            fullName,
            phone,
            guardianName,
            guardianPhone,
            address,
            groupName,
            customFee: feeRaw && !Number.isNaN(feeNum) ? feeNum : null,
            error,
          };
        });
        resolve(rows);
      },
      error: (err) => reject(err),
    });
  });
}
