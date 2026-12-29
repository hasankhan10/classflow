export function normalizeIndianPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length > 10 && digits.startsWith("0")) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export function buildUpiUri(params: {
  upiId: string;
  payeeName: string;
  amount: number;
  note?: string;
}): string {
  const cleanUpi = params.upiId.trim();
  const query = new URLSearchParams({
    pa: cleanUpi,
    pn: params.payeeName.trim(),
    am: params.amount > 0 ? params.amount.toFixed(2) : "0",
    cu: "INR",
  });
  if (params.note) {
    query.set("tn", params.note.slice(0, 60));
  }
  return `upi://pay?${query.toString()}`;
}

export function buildWhatsAppReceiptUrl(params: {
  phone: string;
  instituteName: string;
  studentName: string;
  receiptNo: string;
  amount: number;
  paymentMode: string;
  paymentDate: string;
  groupName?: string;
}): string {
  const formattedAmt = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(params.amount);

  const message = [
    `Hello! Payment received at *${params.instituteName}*.`,
    ``,
    `Student: ${params.studentName}`,
    params.groupName ? `Group: ${params.groupName}` : null,
    `Receipt No: ${params.receiptNo}`,
    `Amount Paid: *${formattedAmt}*`,
    `Mode: ${params.paymentMode.toUpperCase()}`,
    `Date: ${params.paymentDate}`,
    ``,
    `Thank you!`,
  ]
    .filter(Boolean)
    .join("\n");

  const phone = normalizeIndianPhone(params.phone);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppPortalUrl(params: {
  phone: string;
  instituteName: string;
  studentName: string;
  guardianName?: string;
  portalUrl: string;
}): string {
  const greeting = params.guardianName
    ? `Dear ${params.guardianName},`
    : `Hello,`;

  const message = [
    greeting,
    ``,
    `Here is the live parent portal link for *${params.studentName}* at *${params.instituteName}*.`,
    `View attendance, test marks, homework, and fee receipts anytime (no app or login needed):`,
    ``,
    params.portalUrl,
  ].join("\n");

  const phone = normalizeIndianPhone(params.phone);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppDueReminderUrl(params: {
  phone: string;
  instituteName: string;
  studentName: string;
  guardianName?: string;
  pendingAmount: number;
  upiId?: string;
  groupName?: string;
}): string {
  const formattedAmt = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(params.pendingAmount);

  const greeting = params.guardianName
    ? `Dear ${params.guardianName},`
    : `Hello,`;

  const message = [
    greeting,
    ``,
    `Friendly fee reminder from *${params.instituteName}*.`,
    ``,
    `Student: ${params.studentName}`,
    params.groupName ? `Group: ${params.groupName}` : null,
    `Pending Amount: *${formattedAmt}*`,
    params.upiId ? `Pay via UPI: ${params.upiId}` : null,
    ``,
    `Kindly clear the pending dues at your earliest convenience. Please ignore if already paid.`,
  ]
    .filter(Boolean)
    .join("\n");

  const phone = normalizeIndianPhone(params.phone);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppAbsentAlertUrl(params: {
  phone: string;
  instituteName: string;
  studentName: string;
  guardianName?: string;
  groupName?: string;
  date: string;
}): string {
  const greeting = params.guardianName
    ? `Dear ${params.guardianName},`
    : `Hello,`;

  const message = [
    greeting,
    ``,
    `This is to inform you from *${params.instituteName}* that *${params.studentName}*${params.groupName ? ` (${params.groupName})` : ""} was marked *ABSENT* on *${params.date}*.`,
    ``,
    `If this was unexpected, please contact the institute office. Thank you!`,
  ].join("\n");

  const phone = normalizeIndianPhone(params.phone);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
