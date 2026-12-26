"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { DbEnquiryStatus } from "@/lib/supabase/types";

const ENQUIRY_STORE_KEY = "classflow:clerk-enquiries:v1";

export interface ClerkEnquiry {
  id: string;
  studentName: string;
  phone: string;
  interestedGroup: string;
  source: string;
  demoDate: string;
  status: DbEnquiryStatus;
  notes: string;
  createdAt: string;
}

const SEED_ENQUIRIES: ClerkEnquiry[] = [
  {
    id: "70000000-0000-4000-8000-000000000001",
    studentName: "Riya Deshpande",
    phone: "+91 98220 11042",
    interestedGroup: "Batch A - Physics",
    source: "Walk-in",
    demoDate: "2026-12-28",
    status: "demo_scheduled",
    notes: "Requested evening timing; father will attend counseling.",
    createdAt: "2026-12-23T10:15:00Z",
  },
  {
    id: "70000000-0000-4000-8000-000000000002",
    studentName: "Siddharth Rao",
    phone: "+91 99801 77421",
    interestedGroup: "Batch B - NEET Biology",
    source: "Referral",
    demoDate: "",
    status: "new",
    notes: "Referred by Diya Sharma's parent.",
    createdAt: "2026-12-24T12:20:00Z",
  },
  {
    id: "70000000-0000-4000-8000-000000000003",
    studentName: "Tanvi Kapoor",
    phone: "+91 98111 33902",
    interestedGroup: "Class 10 - A",
    source: "Website",
    demoDate: "2026-12-26",
    status: "demo_scheduled",
    notes: "Needs CBSE Maths + Science revision batch.",
    createdAt: "2026-12-22T14:40:00Z",
  },
  {
    id: "70000000-0000-4000-8000-000000000004",
    studentName: "Arnav Mehta",
    phone: "+91 98712 45601",
    interestedGroup: "Foundation 9A",
    source: "WhatsApp",
    demoDate: "2026-12-12",
    status: "admitted",
    notes: "Admission completed; fee receipt issued.",
    createdAt: "2026-12-12T09:10:00Z",
  },
  {
    id: "70000000-0000-4000-8000-000000000005",
    studentName: "Kriti Bhosale",
    phone: "+91 97650 88210",
    interestedGroup: "Batch A - Physics",
    source: "Instagram",
    demoDate: "",
    status: "new",
    notes: "Asked for scholarship criteria and weekend batch timing.",
    createdAt: "2026-12-25T05:30:00Z",
  },
];

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

interface ClerkEnquiryContextValue {
  enquiries: ClerkEnquiry[];
  addEnquiry: (input: {
    studentName: string;
    phone: string;
    interestedGroup: string;
    source: string;
    demoDate: string;
    notes: string;
  }) => Promise<ClerkEnquiry>;
  updateEnquiryStatus: (id: string, status: DbEnquiryStatus) => Promise<void>;
}

const ClerkEnquiryContext = React.createContext<ClerkEnquiryContextValue | null>(
  null
);

export function ClerkEnquiryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const isLiveSupabase = isSupabaseConfigured();
  const [enquiries, setEnquiries] = React.useState<ClerkEnquiry[]>(() =>
    isLiveSupabase ? [] : SEED_ENQUIRIES
  );

  React.useEffect(() => {
    if (!isLiveSupabase) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (cancelled) return;
        try {
          const saved = localStorage.getItem(ENQUIRY_STORE_KEY);
          if (saved) {
            setEnquiries(JSON.parse(saved) as ClerkEnquiry[]);
          }
        } catch {
          // Ignore storage errors
        }
      });
      return () => {
        cancelled = true;
      };
    }

    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from("enquiries")
          .select("*")
          .order("created_at", { ascending: false });

        if (!cancelled && data) {
          setEnquiries(
            (
              data as Array<{
                id: string;
                student_name: string;
                phone: string;
                interested_group: string | null;
                source: string | null;
                demo_date: string | null;
                status: DbEnquiryStatus;
                notes: string | null;
                created_at: string;
              }>
            ).map((row) => ({
              id: row.id,
              studentName: row.student_name,
              phone: row.phone,
              interestedGroup: row.interested_group ?? "",
              source: row.source ?? "Walk-in",
              demoDate: row.demo_date ?? "",
              status: row.status,
              notes: row.notes ?? "",
              createdAt: row.created_at,
            }))
          );
        }
      } catch {
        // Keep safe state
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLiveSupabase]);

  const commit = React.useCallback(
    (updater: (prev: ClerkEnquiry[]) => ClerkEnquiry[]) => {
      setEnquiries((prev) => {
        const next = updater(prev);
        if (!isLiveSupabase) {
          try {
            localStorage.setItem(ENQUIRY_STORE_KEY, JSON.stringify(next));
          } catch {
            // Ignore storage errors
          }
        }
        return next;
      });
    },
    [isLiveSupabase]
  );

  const addEnquiry = React.useCallback(
    async (input: {
      studentName: string;
      phone: string;
      interestedGroup: string;
      source: string;
      demoDate: string;
      notes: string;
    }): Promise<ClerkEnquiry> => {
      const status: DbEnquiryStatus = input.demoDate ? "demo_scheduled" : "new";
      const enquiry: ClerkEnquiry = {
        id: makeUuid(),
        studentName: input.studentName.trim(),
        phone: input.phone.trim(),
        interestedGroup: input.interestedGroup,
        source: input.source,
        demoDate: input.demoDate,
        status,
        notes: input.notes.trim(),
        createdAt: new Date().toISOString(),
      };

      if (isLiveSupabase) {
        const supabase = createClient();
        const { error } = await supabase.from("enquiries").insert({
          id: enquiry.id,
          student_name: enquiry.studentName,
          phone: enquiry.phone,
          interested_group: enquiry.interestedGroup || null,
          source: enquiry.source || null,
          demo_date: enquiry.demoDate || null,
          status: enquiry.status,
          notes: enquiry.notes || null,
        });
        if (error) {
          throw new Error(error.message);
        }
      }

      commit((prev) => [enquiry, ...prev]);
      return enquiry;
    },
    [commit, isLiveSupabase]
  );

  const updateEnquiryStatus = React.useCallback(
    async (id: string, status: DbEnquiryStatus) => {
      if (isLiveSupabase) {
        const supabase = createClient();
        const { error } = await supabase
          .from("enquiries")
          .update({ status })
          .eq("id", id);
        if (error) {
          throw new Error(error.message);
        }
      }

      commit((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status } : item))
      );
    },
    [commit, isLiveSupabase]
  );

  const value = React.useMemo(
    () => ({ enquiries, addEnquiry, updateEnquiryStatus }),
    [enquiries, addEnquiry, updateEnquiryStatus]
  );

  return (
    <ClerkEnquiryContext.Provider value={value}>
      {children}
    </ClerkEnquiryContext.Provider>
  );
}

export function useClerkEnquiries(): ClerkEnquiryContextValue {
  const ctx = React.useContext(ClerkEnquiryContext);
  if (!ctx) {
    throw new Error(
      "useClerkEnquiries must be used inside <ClerkEnquiryProvider>."
    );
  }
  return ctx;
}
