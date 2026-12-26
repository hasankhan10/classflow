"use client";

import * as React from "react";
import QRCode from "qrcode";
import { buildUpiUri } from "@/lib/admin/whatsapp";
import { formatINR } from "@/lib/utils";

interface UpiQrCodeProps {
  upiId: string;
  payeeName: string;
  amount: number;
  note?: string;
}

export function UpiQrCode({ upiId, payeeName, amount, note }: UpiQrCodeProps) {
  const [dataUrl, setDataUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const uri = React.useMemo(
    () =>
      upiId.trim()
        ? buildUpiUri({ upiId, payeeName, amount, note })
        : "",
    [upiId, payeeName, amount, note]
  );

  React.useEffect(() => {
    if (!uri) return;
    let cancelled = false;
    QRCode.toDataURL(uri, {
      width: 220,
      margin: 1,
      color: { dark: "#09090B", light: "#FFFFFF" },
    })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not generate QR code");
      });
    return () => {
      cancelled = true;
    };
  }, [uri]);

  if (!upiId.trim()) {
    return (
      <div className="rounded-lg border border-dashed border-amber-500/40 bg-amber-500/8 p-4 text-center text-xs text-amber-800 dark:text-amber-300">
        Add your institute <strong>UPI ID</strong> in Settings to enable live
        dynamic QR codes.
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-3.5 rounded-xl border border-border bg-white p-3 text-center sm:text-left shadow-xs">
      <div className="flex h-[112px] w-[112px] shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5">
        {error ? (
          <span className="text-[11px] text-red-600">{error}</span>
        ) : dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dataUrl}
            alt={`UPI QR Code for ${formatINR(amount)}`}
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="h-24 w-24 animate-pulse rounded bg-zinc-100" />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
          Scan &amp; Pay via any UPI App
        </div>
        <div className="text-lg font-semibold text-zinc-900 tabular-nums leading-tight">
          {formatINR(amount > 0 ? amount : 0)}
        </div>
        <div className="font-mono text-[11px] text-zinc-600 break-all">
          {upiId}
        </div>
        <div className="text-[10px] text-zinc-400">
          GPay • PhonePe • Paytm • BHIM
        </div>
      </div>
    </div>
  );
}
