export interface PlaceholderStudent {
  id: string;
  rollNo: string;
  name: string;
  batch: string;
  guardian: string;
  phone: string;
  attendancePct: number;
  feeStatus: "paid" | "pending" | "overdue";
  feeDue: number;
  status: "active" | "trial" | "inactive";
}

export interface PlaceholderBatch {
  id: string;
  name: string;
  subject: string;
  teacher: string;
  schedule: string;
  room: string;
  enrolled: number;
  capacity: number;
  attendanceAvg: number;
  status: "active" | "upcoming";
}

export interface PlaceholderInvoice {
  id: string;
  invoiceNo: string;
  studentName: string;
  batch: string;
  plan: string;
  amount: number;
  dueDate: string;
  status: "paid" | "pending" | "overdue";
}

export interface PlaceholderTest {
  id: string;
  title: string;
  batch: string;
  subject: string;
  date: string;
  maxMarks: number;
  avgScore?: number;
  topScore?: number;
  status: "upcoming" | "graded" | "draft";
}

export interface PlaceholderEnquiry {
  id: string;
  name: string;
  target: string;
  phone: string;
  source: string;
  followUp: string;
  stage: "new" | "follow_up" | "trial" | "converted";
}

export interface PlaceholderFaculty {
  id: string;
  name: string;
  role: string;
  subjects: string[];
  batchesCount: number;
  phone: string;
  email: string;
  status: "active" | "on_leave";
}

export const PLACEHOLDER_STUDENTS: PlaceholderStudent[] = [
  {
    id: "stu-1",
    rollNo: "CF-2026-014",
    name: "Aarav Verma",
    batch: "JEE Aspire A",
    guardian: "Suresh Verma",
    phone: "+91 98201 44120",
    attendancePct: 96,
    feeStatus: "paid",
    feeDue: 0,
    status: "active",
  },
  {
    id: "stu-2",
    rollNo: "CF-2026-019",
    name: "Diya Sharma",
    batch: "NEET Zenith B",
    guardian: "Meera Sharma",
    phone: "+91 98112 78204",
    attendancePct: 92,
    feeStatus: "pending",
    feeDue: 18500,
    status: "active",
  },
  {
    id: "stu-3",
    rollNo: "CF-2026-022",
    name: "Kabir Iyer",
    batch: "Class 10 – Sec A",
    guardian: "Ramesh Iyer",
    phone: "+91 99401 30519",
    attendancePct: 84,
    feeStatus: "overdue",
    feeDue: 12000,
    status: "active",
  },
  {
    id: "stu-4",
    rollNo: "CF-2026-027",
    name: "Anika Patel",
    batch: "JEE Aspire A",
    guardian: "Hitesh Patel",
    phone: "+91 97250 11890",
    attendancePct: 98,
    feeStatus: "paid",
    feeDue: 0,
    status: "active",
  },
  {
    id: "stu-5",
    rollNo: "CF-2026-031",
    name: "Vihaan Reddy",
    batch: "Foundation 9A",
    guardian: "Kavita Reddy",
    phone: "+91 90001 67234",
    attendancePct: 88,
    feeStatus: "pending",
    feeDue: 9500,
    status: "trial",
  },
  {
    id: "stu-6",
    rollNo: "CF-2026-035",
    name: "Meera Krishnan",
    batch: "NEET Zenith B",
    guardian: "Arjun Krishnan",
    phone: "+91 94440 52910",
    attendancePct: 95,
    feeStatus: "paid",
    feeDue: 0,
    status: "active",
  },
  {
    id: "stu-7",
    rollNo: "CF-2026-041",
    name: "Dev Malhotra",
    batch: "Class 10 – Sec A",
    guardian: "Nitin Malhotra",
    phone: "+91 98104 90421",
    attendancePct: 79,
    feeStatus: "overdue",
    feeDue: 15000,
    status: "active",
  },
  {
    id: "stu-8",
    rollNo: "CF-2026-048",
    name: "Ishita Chatterjee",
    batch: "Foundation 9A",
    guardian: "Subrata Chatterjee",
    phone: "+91 98301 22876",
    attendancePct: 94,
    feeStatus: "paid",
    feeDue: 0,
    status: "active",
  },
];

export const PLACEHOLDER_BATCHES: PlaceholderBatch[] = [
  {
    id: "b-1",
    name: "JEE Aspire A",
    subject: "Physics, Chemistry & Maths",
    teacher: "Rohan Kulkarni",
    schedule: "Mon, Wed, Fri • 04:30 PM",
    room: "Room 201",
    enrolled: 38,
    capacity: 42,
    attendanceAvg: 94,
    status: "active",
  },
  {
    id: "b-2",
    name: "NEET Zenith B",
    subject: "Biology, Physics & Chemistry",
    teacher: "Dr. Sneha Joshi",
    schedule: "Tue, Thu, Sat • 05:00 PM",
    room: "Room 104",
    enrolled: 34,
    capacity: 40,
    attendanceAvg: 91,
    status: "active",
  },
  {
    id: "b-3",
    name: "Class 10 – Sec A",
    subject: "Mathematics & Science",
    teacher: "Amitava Sengupta",
    schedule: "Mon–Fri • 09:00 AM",
    room: "Hall B",
    enrolled: 29,
    capacity: 30,
    attendanceAvg: 89,
    status: "active",
  },
  {
    id: "b-4",
    name: "Foundation 9A",
    subject: "Core STEM & Olympiad",
    teacher: "Neha Bansal",
    schedule: "Tue, Thu • 03:30 PM",
    room: "Lab 02",
    enrolled: 24,
    capacity: 32,
    attendanceAvg: 92,
    status: "active",
  },
  {
    id: "b-5",
    name: "Crash Course – Boards",
    subject: "All Core Subjects",
    teacher: "Rohan Kulkarni",
    schedule: "Starts Jan 12 • 06:00 PM",
    room: "Room 204",
    enrolled: 16,
    capacity: 35,
    attendanceAvg: 0,
    status: "upcoming",
  },
];

export const PLACEHOLDER_INVOICES: PlaceholderInvoice[] = [
  {
    id: "inv-1",
    invoiceNo: "INV-2026-1048",
    studentName: "Aarav Verma",
    batch: "JEE Aspire A",
    plan: "Q3 Installment",
    amount: 24500,
    dueDate: "15 Dec 2026",
    status: "paid",
  },
  {
    id: "inv-2",
    invoiceNo: "INV-2026-1049",
    studentName: "Diya Sharma",
    batch: "NEET Zenith B",
    plan: "Q3 Installment",
    amount: 18500,
    dueDate: "28 Dec 2026",
    status: "pending",
  },
  {
    id: "inv-3",
    invoiceNo: "INV-2026-1050",
    studentName: "Kabir Iyer",
    batch: "Class 10 – Sec A",
    plan: "Term 2 Tuition Fee",
    amount: 12000,
    dueDate: "10 Dec 2026",
    status: "overdue",
  },
  {
    id: "inv-4",
    invoiceNo: "INV-2026-1051",
    studentName: "Vihaan Reddy",
    batch: "Foundation 9A",
    plan: "Monthly Fee — Dec",
    amount: 9500,
    dueDate: "30 Dec 2026",
    status: "pending",
  },
  {
    id: "inv-5",
    invoiceNo: "INV-2026-1052",
    studentName: "Dev Malhotra",
    batch: "Class 10 – Sec A",
    plan: "Term 2 Tuition Fee",
    amount: 15000,
    dueDate: "05 Dec 2026",
    status: "overdue",
  },
  {
    id: "inv-6",
    invoiceNo: "INV-2026-1053",
    studentName: "Anika Patel",
    batch: "JEE Aspire A",
    plan: "Q3 Installment",
    amount: 24500,
    dueDate: "15 Dec 2026",
    status: "paid",
  },
];

export const PLACEHOLDER_TESTS: PlaceholderTest[] = [
  {
    id: "tst-1",
    title: "Electrostatics & Capacitance",
    batch: "JEE Aspire A",
    subject: "Physics",
    date: "29 Dec 2026",
    maxMarks: 100,
    status: "upcoming",
  },
  {
    id: "tst-2",
    title: "Human Physiology Unit Test",
    batch: "NEET Zenith B",
    subject: "Biology",
    date: "02 Jan 2027",
    maxMarks: 180,
    status: "upcoming",
  },
  {
    id: "tst-3",
    title: "Trigonometry & Quadratics",
    batch: "Class 10 – Sec A",
    subject: "Mathematics",
    date: "18 Dec 2026",
    maxMarks: 80,
    avgScore: 64.5,
    topScore: 79,
    status: "graded",
  },
  {
    id: "tst-4",
    title: "Chemical Bonding Evaluation",
    batch: "JEE Aspire A",
    subject: "Chemistry",
    date: "12 Dec 2026",
    maxMarks: 100,
    avgScore: 76.2,
    topScore: 96,
    status: "graded",
  },
  {
    id: "tst-5",
    title: "Pre-Board Diagnostic #1",
    batch: "Foundation 9A",
    subject: "Combined",
    date: "08 Jan 2027",
    maxMarks: 100,
    status: "draft",
  },
];

export const PLACEHOLDER_ENQUIRIES: PlaceholderEnquiry[] = [
  {
    id: "enq-1",
    name: "Riya Deshpande",
    target: "JEE Aspire A",
    phone: "+91 98220 11042",
    source: "Walk-in",
    followUp: "Today, 4:00 PM",
    stage: "new",
  },
  {
    id: "enq-2",
    name: "Siddharth Rao",
    target: "NEET Zenith B",
    phone: "+91 99801 77421",
    source: "Referral",
    followUp: "Tomorrow",
    stage: "follow_up",
  },
  {
    id: "enq-3",
    name: "Tanvi Kapoor",
    target: "Class 10 – Sec A",
    phone: "+91 98111 33902",
    source: "Website",
    followUp: "27 Dec, 11:00 AM",
    stage: "trial",
  },
  {
    id: "enq-4",
    name: "Arnav Mehta",
    target: "Foundation 9A",
    phone: "+91 98712 45601",
    source: "WhatsApp",
    followUp: "Enrolled",
    stage: "converted",
  },
];

export const PLACEHOLDER_FACULTY: PlaceholderFaculty[] = [
  {
    id: "fac-1",
    name: "Rohan Kulkarni",
    role: "Senior Faculty",
    subjects: ["Physics", "Mechanics"],
    batchesCount: 3,
    phone: "+91 98201 99310",
    email: "rohan.k@classflow.in",
    status: "active",
  },
  {
    id: "fac-2",
    name: "Dr. Sneha Joshi",
    role: "Department Head",
    subjects: ["Biology", "Botany"],
    batchesCount: 2,
    phone: "+91 98450 22190",
    email: "sneha.j@classflow.in",
    status: "active",
  },
  {
    id: "fac-3",
    name: "Amitava Sengupta",
    role: "Lead Teacher",
    subjects: ["Mathematics", "Statistics"],
    batchesCount: 4,
    phone: "+91 98300 44120",
    email: "amitava.s@classflow.in",
    status: "active",
  },
  {
    id: "fac-4",
    name: "Neha Bansal",
    role: "Associate Faculty",
    subjects: ["Chemistry", "Foundation"],
    batchesCount: 2,
    phone: "+91 98180 65214",
    email: "neha.b@classflow.in",
    status: "on_leave",
  },
];
