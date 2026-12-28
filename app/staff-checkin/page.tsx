"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

function CheckInContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [status, setStatus] = React.useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = React.useState("");
  const [details, setDetails] = React.useState<{
    name?: string;
    instituteName?: string;
    date?: string;
    time?: string;
  }>({});

  React.useEffect(() => {
    if (!token) {
      const id = setTimeout(() => {
        setStatus("error");
        setMessage("Missing QR code token. Please scan the wall QR poster again.");
      }, 0);
      return () => clearTimeout(id);
    }

    let cancelled = false;
    fetch("/api/staff-attendance/checkin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setStatus("error");
          setMessage(data.error || "Could not record attendance.");
          return;
        }
        setDetails({
          name: data.name,
          instituteName: data.instituteName,
          date: data.date,
          time: data.checkedInAt
            ? new Date(data.checkedInAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "",
        });
        setStatus("ok");
      })
      .catch(() => {
        if (!cancelled) {
          setStatus("error");
          setMessage("Network error. Please try scanning again.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="flex min-h-[70dvh] items-center justify-center px-4">
      <Card className="w-full max-w-sm">
        <CardContent className="p-6 text-center space-y-4">
          {status === "loading" && (
            <>
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand" />
              <div className="text-sm font-semibold">Recording your attendance...</div>
            </>
          )}
          {status === "ok" && (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div className="space-y-1">
                <h1 className="text-lg font-semibold text-foreground">
                  Attendance Marked!
                </h1>
                <p className="text-xs text-muted-foreground">
                  {details.name} • {details.instituteName}
                </p>
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 tabular-nums pt-1">
                  Recorded • {details.date} at {details.time}
                </p>
              </div>
              <Button asChild className="w-full">
                <Link href="/teacher">Go to Dashboard</Link>
              </Button>
            </>
          )}
          {status === "error" && (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-500/12 text-red-600 dark:text-red-400">
                <AlertCircle className="h-8 w-8" />
              </div>
              <div className="space-y-1">
                <h1 className="text-base font-semibold text-foreground">
                  Check-In Failed
                </h1>
                <p className="text-xs text-muted-foreground">{message}</p>
              </div>
              <Button variant="outline" asChild className="w-full">
                <Link href="/login">Sign In Again</Link>
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function StaffCheckInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[70dvh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand" />
        </div>
      }
    >
      <CheckInContent />
    </Suspense>
  );
}
