import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <Card className="w-full max-w-md text-center">
        <CardContent className="p-6 space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
            <Compass className="h-5 w-5" />
          </div>
          <h1 className="text-base font-semibold text-foreground">
            Page not found
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            The page you requested does not exist or may have been moved.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <Button size="sm" asChild>
              <Link href="/admin">Admin Dashboard</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/login">Staff Login</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
