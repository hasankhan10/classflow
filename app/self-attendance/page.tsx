"use client";

import * as React from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  StopCircle,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/sonner";

export default function SelfAttendancePage() {
  const [scanning, setScanning] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<{
    ok: boolean;
    message: string;
    time?: string;
  } | null>(null);

  const scannerRef = React.useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);

  const stopScanner = React.useCallback(async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        await inst.stop();
        inst.clear();
      } catch {
        // Ignore stop errors if already stopped
      }
    }
    setScanning(false);
  }, []);

  React.useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, [stopScanner]);

  const submitToken = React.useCallback(async (decodedText: string) => {
    let token = decodedText.trim();
    try {
      const url = new URL(decodedText);
      token = url.searchParams.get("token") ?? token;
    } catch {
      // Raw UUID token
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/staff-attendance/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult({ ok: false, message: data.error || "Check-in failed." });
        toast.error(data.error || "Check-in failed.");
        return;
      }
      const time = data.checkedInAt
        ? new Date(data.checkedInAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "";
      setResult({
        ok: true,
        message: `Your attendance has been recorded for ${data.date}.`,
        time,
      });
      toast.success("Attendance recorded!");
    } catch {
      setResult({ ok: false, message: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }, []);

  const startScanner = async () => {
    setResult(null);
    setScanning(true);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("self-attendance-qr-reader");
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          await stopScanner();
          await submitToken(decodedText);
        },
        () => {}
      );
    } catch {
      setScanning(false);
      toast.error("Camera permission denied or unavailable on this device.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Self Attendance"
        description="Scan the institute wall QR poster during open hours to mark your attendance."
      />

      <Card className="mx-auto max-w-md">
        <CardContent className="p-5 sm:p-6 space-y-5 text-center">
          <div
            id="self-attendance-qr-reader"
            className="mx-auto w-full overflow-hidden rounded-xl border border-dashed border-border bg-zinc-50 dark:bg-zinc-900 min-h-[240px] flex items-center justify-center"
          >
            {!scanning && !submitting && (
              <div className="p-6 text-xs text-muted-foreground space-y-2">
                <Camera className="mx-auto h-10 w-10 opacity-40" />
                <p>Tap &ldquo;Start QR Scan&rdquo; and point your camera at the wall QR poster.</p>
              </div>
            )}
            {submitting && (
              <div className="p-6 flex flex-col items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-8 w-8 animate-spin text-brand" />
                <span>Verifying attendance...</span>
              </div>
            )}
          </div>

          {result && (
            <div
              className={`rounded-xl border p-4 text-left text-xs flex items-start gap-2.5 ${
                result.ok
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
              }`}
            >
              {result.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div>
                <div className="font-semibold">
                  {result.ok ? "Attendance Recorded" : "Unable to Check In"}
                </div>
                <p className="mt-0.5">
                  {result.message}
                  {result.time ? ` (${result.time})` : ""}
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-center">
            {scanning ? (
              <Button variant="destructive" onClick={() => void stopScanner()} className="w-full sm:w-auto">
                <StopCircle className="h-4 w-4" />
                Stop Scanner
              </Button>
            ) : (
              <Button onClick={startScanner} disabled={submitting} className="w-full sm:w-auto">
                <Camera className="h-4 w-4" />
                Start QR Scan
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
