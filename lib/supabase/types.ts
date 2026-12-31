export type DbInstituteMode = "tuition" | "coaching" | "school";
export type DbUserRole = "admin" | "teacher" | "clerk";
export type DbStudentStatus = "active" | "inactive" | "archived";
export type DbAttendanceStatus = "present" | "absent" | "late";
export type DbPaymentMode = "cash" | "upi" | "bank";
export type DbHomeworkOrMarkType = "homework" | "test_mark";
export type DbEnquiryStatus = "new" | "demo_scheduled" | "admitted" | "closed";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      settings: {
        Row: {
          id: string;
          institute_name: string;
          logo_url: string | null;
          address: string | null;
          phone: string | null;
          upi_id: string | null;
          theme_color: string;
          mode: DbInstituteMode;
          attendance_qr_token: string | null;
          open_time: string;
          close_time: string;
          is_open: boolean;
          modules: {
            parentPortal?: boolean;
            multiTeacher?: boolean;
            frontDesk?: boolean;
            mockTests?: boolean;
            enquiries?: boolean;
            [key: string]: boolean | undefined;
          };
          updated_at: string;
        };
        Insert: {
          id?: string;
          institute_name?: string;
          logo_url?: string | null;
          address?: string | null;
          phone?: string | null;
          upi_id?: string | null;
          theme_color?: string;
          mode?: DbInstituteMode;
          attendance_qr_token?: string | null;
          open_time?: string;
          close_time?: string;
          is_open?: boolean;
          modules?: {
            parentPortal?: boolean;
            multiTeacher?: boolean;
            frontDesk?: boolean;
            mockTests?: boolean;
            enquiries?: boolean;
          };
          updated_at?: string;
        };
        Update: {
          institute_name?: string;
          logo_url?: string | null;
          address?: string | null;
          phone?: string | null;
          upi_id?: string | null;
          theme_color?: string;
          mode?: DbInstituteMode;
          attendance_qr_token?: string | null;
          open_time?: string;
          close_time?: string;
          is_open?: boolean;
          modules?: {
            parentPortal?: boolean;
            multiTeacher?: boolean;
            frontDesk?: boolean;
            mockTests?: boolean;
            enquiries?: boolean;
          };
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          phone: string | null;
          role: DbUserRole;
          is_active: boolean;
          monthly_salary: number;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          phone?: string | null;
          role?: DbUserRole;
          is_active?: boolean;
          monthly_salary?: number;
          created_at?: string;
        };
        Update: {
          full_name?: string;
          email?: string;
          phone?: string | null;
          role?: DbUserRole;
          is_active?: boolean;
          monthly_salary?: number;
        };
        Relationships: [];
      };
      learning_groups: {
        Row: {
          id: string;
          name: string;
          timing: string | null;
          default_fee: number;
          teacher_id: string | null;
          status: "active" | "upcoming" | "archived";
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          timing?: string | null;
          default_fee?: number;
          teacher_id?: string | null;
          status?: "active" | "upcoming" | "archived";
          created_at?: string;
        };
        Update: {
          name?: string;
          timing?: string | null;
          default_fee?: number;
          teacher_id?: string | null;
          status?: "active" | "upcoming" | "archived";
        };
        Relationships: [];
      };
      students: {
        Row: {
          id: string;
          admission_no: string | null;
          full_name: string;
          photo_url: string | null;
          phone: string | null;
          guardian_name: string | null;
          guardian_phone: string | null;
          address: string | null;
          join_date: string;
          portal_token: string;
          status: DbStudentStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          admission_no?: string | null;
          full_name: string;
          photo_url?: string | null;
          phone?: string | null;
          guardian_name?: string | null;
          guardian_phone?: string | null;
          address?: string | null;
          join_date?: string;
          portal_token?: string;
          status?: DbStudentStatus;
          created_at?: string;
        };
        Update: {
          admission_no?: string | null;
          full_name?: string;
          photo_url?: string | null;
          phone?: string | null;
          guardian_name?: string | null;
          guardian_phone?: string | null;
          address?: string | null;
          join_date?: string;
          portal_token?: string;
          status?: DbStudentStatus;
        };
        Relationships: [];
      };
      enrollments: {
        Row: {
          id: string;
          student_id: string;
          group_id: string;
          custom_fee: number | null;
          joined_at: string;
          status: "active" | "paused" | "completed" | "withdrawn";
        };
        Insert: {
          id?: string;
          student_id: string;
          group_id: string;
          custom_fee?: number | null;
          joined_at?: string;
          status?: "active" | "paused" | "completed" | "withdrawn";
        };
        Update: {
          custom_fee?: number | null;
          joined_at?: string;
          status?: "active" | "paused" | "completed" | "withdrawn";
        };
        Relationships: [];
      };
      attendance: {
        Row: {
          id: string;
          student_id: string;
          group_id: string;
          date: string;
          status: DbAttendanceStatus;
          marked_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          group_id: string;
          date: string;
          status: DbAttendanceStatus;
          marked_by?: string | null;
          created_at?: string;
        };
        Update: {
          status?: DbAttendanceStatus;
          marked_by?: string | null;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          receipt_no: string;
          student_id: string;
          group_id: string | null;
          amount_paid: number;
          payment_mode: DbPaymentMode;
          payment_date: string;
          notes: string | null;
          collected_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          receipt_no: string;
          student_id: string;
          group_id?: string | null;
          amount_paid: number;
          payment_mode: DbPaymentMode;
          payment_date?: string;
          notes?: string | null;
          collected_by?: string | null;
          created_at?: string;
        };
        Update: {
          receipt_no?: string;
          student_id?: string;
          group_id?: string | null;
          amount_paid?: number;
          payment_mode?: DbPaymentMode;
          payment_date?: string;
          notes?: string | null;
          collected_by?: string | null;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          id: string;
          title: string;
          category: string;
          amount: number;
          expense_date: string;
          notes: string | null;
          logged_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          category: string;
          amount: number;
          expense_date?: string;
          notes?: string | null;
          logged_by?: string | null;
          created_at?: string;
        };
        Update: {
          title?: string;
          category?: string;
          amount?: number;
          expense_date?: string;
          notes?: string | null;
        };
        Relationships: [];
      };
      homework_and_marks: {
        Row: {
          id: string;
          group_id: string;
          type: DbHomeworkOrMarkType;
          title: string;
          max_marks: number | null;
          scores: Record<string, number>;
          content: string | null;
          due_date: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          type: DbHomeworkOrMarkType;
          title: string;
          max_marks?: number | null;
          scores?: Json;
          content?: string | null;
          due_date?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          type?: DbHomeworkOrMarkType;
          title?: string;
          max_marks?: number | null;
          scores?: Json;
          content?: string | null;
          due_date?: string | null;
        };
        Relationships: [];
      };
      enquiries: {
        Row: {
          id: string;
          student_name: string;
          phone: string;
          interested_group: string | null;
          source: string | null;
          demo_date: string | null;
          status: DbEnquiryStatus;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_name: string;
          phone: string;
          interested_group?: string | null;
          source?: string | null;
          demo_date?: string | null;
          status?: DbEnquiryStatus;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          student_name?: string;
          phone?: string;
          interested_group?: string | null;
          source?: string | null;
          demo_date?: string | null;
          status?: DbEnquiryStatus;
          notes?: string | null;
        };
        Relationships: [];
      };
      subjects: {
        Row: {
          id: string;
          name: string;
          code: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          code?: string | null;
          created_at?: string;
        };
        Update: {
          name?: string;
          code?: string | null;
        };
        Relationships: [];
      };
      routines: {
        Row: {
          id: string;
          group_id: string;
          subject_id: string;
          teacher_id: string | null;
          day_of_week: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
          start_time: string;
          end_time: string;
          room: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          subject_id: string;
          teacher_id?: string | null;
          day_of_week: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
          start_time: string;
          end_time: string;
          room?: string | null;
          created_at?: string;
        };
        Update: {
          group_id?: string;
          subject_id?: string;
          teacher_id?: string | null;
          day_of_week?: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
          start_time?: string;
          end_time?: string;
          room?: string | null;
        };
        Relationships: [];
      };
      notices: {
        Row: {
          id: string;
          title: string;
          body: string;
          category: "general" | "holiday" | "exam" | "ptm";
          attachment_url: string | null;
          attachment_name: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          body: string;
          category?: "general" | "holiday" | "exam" | "ptm";
          attachment_url?: string | null;
          attachment_name?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          title?: string;
          body?: string;
          category?: "general" | "holiday" | "exam" | "ptm";
          attachment_url?: string | null;
          attachment_name?: string | null;
        };
        Relationships: [];
      };
      staff_attendance: {
        Row: {
          id: string;
          staff_id: string;
          date: string;
          status: "present" | "late" | "absent" | "half_day" | "leave";
          method: "qr" | "manual";
          checked_in_at: string | null;
          marked_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          staff_id: string;
          date: string;
          status: "present" | "late" | "absent" | "half_day" | "leave";
          method?: "qr" | "manual";
          checked_in_at?: string | null;
          marked_by?: string | null;
          created_at?: string;
        };
        Update: {
          status?: "present" | "late" | "absent" | "half_day" | "leave";
          method?: "qr" | "manual";
          checked_in_at?: string | null;
          marked_by?: string | null;
        };
        Relationships: [];
      };
      staff_payroll: {
        Row: {
          id: string;
          staff_id: string;
          month: string;
          base_salary: number;
          present_days: number;
          late_days: number;
          half_days: number;
          absent_days: number;
          leave_days: number;
          bonus: number;
          deduction: number;
          net_pay: number;
          status: "paid";
          payment_mode: DbPaymentMode;
          paid_at: string;
          paid_by: string | null;
          expense_id: string | null;
          notes: string | null;
        };
        Insert: {
          id?: string;
          staff_id: string;
          month: string;
          base_salary?: number;
          present_days?: number;
          late_days?: number;
          half_days?: number;
          absent_days?: number;
          leave_days?: number;
          bonus?: number;
          deduction?: number;
          net_pay?: number;
          status?: "paid";
          payment_mode?: DbPaymentMode;
          paid_at?: string;
          paid_by?: string | null;
          expense_id?: string | null;
          notes?: string | null;
        };
        Update: {
          base_salary?: number;
          present_days?: number;
          late_days?: number;
          half_days?: number;
          absent_days?: number;
          leave_days?: number;
          bonus?: number;
          deduction?: number;
          net_pay?: number;
          status?: "paid";
          payment_mode?: DbPaymentMode;
          paid_at?: string;
          paid_by?: string | null;
          expense_id?: string | null;
          notes?: string | null;
        };
        Relationships: [];
      };
      marksheets: {
        Row: {
          id: string;
          student_id: string;
          group_id: string;
          session: string;
          term: "term1" | "term2" | "term3";
          entries: Json;
          total_obtained: number;
          total_max: number;
          percentage: number;
          grade: string;
          remarks: string | null;
          created_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          group_id: string;
          session: string;
          term: "term1" | "term2" | "term3";
          entries?: Json;
          total_obtained?: number;
          total_max?: number;
          percentage?: number;
          grade?: string;
          remarks?: string | null;
          created_by?: string | null;
          updated_at?: string;
        };
        Update: {
          entries?: Json;
          total_obtained?: number;
          total_max?: number;
          percentage?: number;
          grade?: string;
          remarks?: string | null;
          created_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
