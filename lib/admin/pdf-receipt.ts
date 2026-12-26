import { jsPDF } from "jspdf";
import type {
  AdminGroup,
  AdminInstituteProfile,
  AdminPayment,
  AdminStudent,
} from "@/lib/admin/types";

function hexToRgb(hex: string): [number, number, number] {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#4F46E5";
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

function formatInrPlain(amount: number): string {
  // jsPDF built-in Helvetica doesn't include the ₹ glyph cleanly, so use "INR"
  return `INR ${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export function generateFeeReceiptPdf(params: {
  institute: AdminInstituteProfile;
  student: AdminStudent;
  payment: AdminPayment;
  group?: AdminGroup | null;
}): void {
  const { institute, student, payment, group } = params;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a5" });
  const [r, g, b] = hexToRgb(institute.themeColor);
  const pageWidth = doc.internal.pageSize.getWidth();

  // Top brand accent strip
  doc.setFillColor(r, g, b);
  doc.rect(0, 0, pageWidth, 6, "F");

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(institute.instituteName || "ClassFlow Academy", 14, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const addressLines = doc.splitTextToSize(
    institute.address || "Official Fee Receipt",
    88
  );
  doc.text(addressLines, 14, 24);
  if (institute.phone) {
    doc.text(`Tel: ${institute.phone}`, 14, 24 + addressLines.length * 4 + 1);
  }

  // Receipt pill (top right)
  doc.setFillColor(244, 244, 245);
  doc.roundedRect(pageWidth - 52, 13, 38, 16, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text("FEE RECEIPT", pageWidth - 33, 18.5, { align: "center" });
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(payment.receiptNo, pageWidth - 33, 25, { align: "center" });

  // Divider
  doc.setDrawColor(228, 228, 231);
  doc.line(14, 38, pageWidth - 14, 38);

  // Student & Payment Metadata Grid
  doc.setFontSize(7.5);
  doc.setTextColor(113, 113, 122);
  doc.setFont("helvetica", "bold");
  doc.text("RECEIVED FROM", 14, 46);
  doc.text("PAYMENT DETAILS", pageWidth / 2 + 4, 46);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(9, 9, 11);
  doc.text(student.fullName, 14, 52);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(63, 63, 70);
  doc.text(`ID: ${student.admissionNo}`, 14, 57.5);
  if (student.guardianName) {
    doc.text(`Guardian: ${student.guardianName}`, 14, 62.5);
  }
  if (student.guardianPhone || student.phone) {
    doc.text(`Phone: ${student.guardianPhone || student.phone}`, 14, 67.5);
  }

  doc.text(`Date: ${payment.paymentDate}`, pageWidth / 2 + 4, 52);
  doc.text(
    `Mode: ${payment.paymentMode.toUpperCase()}`,
    pageWidth / 2 + 4,
    57.5
  );
  if (group) {
    doc.text(`Group: ${group.name}`, pageWidth / 2 + 4, 62.5);
  }
  if (institute.upiId && payment.paymentMode === "upi") {
    doc.text(`UPI: ${institute.upiId}`, pageWidth / 2 + 4, 67.5);
  }

  // Line Item Table
  const tableTop = 78;
  doc.setFillColor(244, 244, 245);
  doc.rect(14, tableTop, pageWidth - 28, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(82, 82, 91);
  doc.text("DESCRIPTION", 18, tableTop + 5.8);
  doc.text("AMOUNT", pageWidth - 18, tableTop + 5.8, { align: "right" });

  doc.setDrawColor(228, 228, 231);
  doc.rect(14, tableTop, pageWidth - 28, 24);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(9, 9, 11);
  const desc = group
    ? `Tuition Fee — ${group.name}`
    : "Tuition / Institute Fee Payment";
  doc.text(desc, 18, tableTop + 16);
  doc.setFont("helvetica", "bold");
  doc.text(formatInrPlain(payment.amountPaid), pageWidth - 18, tableTop + 16, {
    align: "right",
  });

  if (payment.notes) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(113, 113, 122);
    doc.text(`Note: ${payment.notes}`, 18, tableTop + 21);
  }

  // Total Paid Highlight Box
  const totalTop = tableTop + 32;
  doc.setFillColor(r, g, b);
  doc.roundedRect(14, totalTop, pageWidth - 28, 15, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text("TOTAL AMOUNT PAID", 19, totalTop + 9.5);
  doc.setFontSize(12);
  doc.text(formatInrPlain(payment.amountPaid), pageWidth - 19, totalTop + 9.8, {
    align: "right",
  });

  // Footer & Signature
  doc.setDrawColor(212, 212, 216);
  doc.line(pageWidth - 56, 174, pageWidth - 14, 174);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Authorized Signatory", pageWidth - 35, 179, { align: "center" });

  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(
    "This is a computer-generated receipt issued by ClassFlow.",
    14,
    194
  );

  doc.save(`Receipt-${payment.receiptNo}.pdf`);
}
