import { Suspense } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { loadPortalByToken } from "@/lib/supabase/portal";
import { PortalClient } from "@/components/portal/portal-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

async function PortalLoader({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await loadPortalByToken(token);

  if (result.status !== "ok") {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-4">
        <Card className="w-full max-w-sm text-center">
          <CardContent className="p-6 space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-destructive">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <h1 className="text-base font-semibold text-foreground">
              {result.status === "invalid"
                ? "Invalid Portal Link"
                : "Portal Link Not Found"}
            </h1>
            <p className="text-xs leading-relaxed text-muted-foreground">
              This parent magic link is either invalid, expired, or deactivated.
              Please request a fresh link from your institute office.
            </p>
            <Button variant="outline" size="sm" asChild className="mt-2">
              <Link href="/login">Staff Login</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <PortalClient data={result.data} />;
}

export default function ParentPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg p-4 space-y-4">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      }
    >
      <PortalLoader params={params} />
    </Suspense>
  );
}
