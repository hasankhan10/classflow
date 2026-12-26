"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { MODE_METADATA } from "@/lib/config";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { DbUserRole } from "@/lib/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/sonner";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginValues = z.infer<typeof loginSchema>;

const ROLE_HOME: Record<DbUserRole, string> = {
  admin: "/admin",
  teacher: "/teacher",
  clerk: "/clerk/enquiries",
};

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, setTheme } = useTheme();
  const { config, setRole } = useInstituteConfig();

  const [showPassword, setShowPassword] = React.useState(false);
  const [authError, setAuthError] = React.useState<string | null>(
    searchParams.get("error") === "inactive"
      ? "Your account has been deactivated. Contact your institute admin."
      : null
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const supabaseReady = isSupabaseConfigured();

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const handleSubmit = async (values: LoginValues) => {
    setAuthError(null);

    if (!supabaseReady) {
      toast("Supabase not connected yet", {
        description:
          "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local to enable live sign-in.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password,
      });

      if (error || !data.user) {
        setAuthError(error?.message || "Invalid email or password.");
        return;
      }

      const { data: profileData } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", data.user.id)
        .maybeSingle();

      const profile = profileData as {
        role: DbUserRole;
        is_active: boolean;
      } | null;

      if (profile && !profile.is_active) {
        await supabase.auth.signOut();
        setAuthError(
          "Your account has been deactivated. Contact your institute admin."
        );
        return;
      }

      const userRole: DbUserRole = profile?.role ?? "teacher";
      setRole(userRole);

      const nextPath = searchParams.get("next");
      const safeNext =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : ROLE_HOME[userRole];

      toast.success("Welcome back", {
        description: `Signed in as ${userRole}.`,
      });
      router.replace(safeNext);
      router.refresh();
    } catch {
      setAuthError("Something went wrong while signing in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-background">
      {/* Subtle top bar */}
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground touch-manipulation"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to website</span>
        </Link>

        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="relative z-10 flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer touch-manipulation"
          aria-label="Toggle color theme"
        >
          {mounted && theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </header>

      {/* Centered auth card */}
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-[400px] space-y-6">
          {/* Institute Brand */}
          <div className="flex flex-col items-center text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-brand-foreground text-sm font-semibold shadow-sm">
              {config.shortName}
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
              Sign in to {config.name}
            </h1>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {config.tagline} •{" "}
              <span className="font-medium text-foreground">
                {MODE_METADATA[config.mode].shortLabel}
              </span>
            </p>
          </div>

          <Card className="shadow-[0_4px_20px_-8px_rgba(9,9,11,0.08)]">
            <CardContent className="p-6 space-y-5">
              {!supabaseReady && (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/8 px-3 py-2.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <div>
                    <span className="font-semibold">Auth setup pending:</span>{" "}
                    Configure Supabase keys in{" "}
                    <code className="font-mono text-[10px]">.env.local</code> to
                    activate live email &amp; password sign-in.
                  </div>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-500/25 bg-red-500/8 px-3 py-2.5 text-[11px] leading-relaxed text-red-700 dark:text-red-400"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <form
                onSubmit={form.handleSubmit(handleSubmit)}
                className="space-y-4"
                noValidate
              >
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Work email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@institute.in"
                    {...form.register("email")}
                  />
                  {form.formState.errors.email && (
                    <p className="text-[11px] text-destructive">
                      {form.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password">Password</Label>
                    <button
                      type="button"
                      onClick={() =>
                        toast("Contact your administrator", {
                          description:
                            "Staff password resets are managed from Supabase Auth or by your institute admin.",
                        })
                      }
                      className="min-h-9 px-1 text-[11px] font-medium text-muted-foreground hover:text-brand transition-colors cursor-pointer touch-manipulation"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="h-10 pr-11"
                      {...form.register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-0.5 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground active:bg-muted transition-colors cursor-pointer touch-manipulation"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {form.formState.errors.password && (
                    <p className="text-[11px] text-destructive">
                      {form.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full h-9.5"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Sign in
                    </>
                  )}
                </Button>
              </form>

              <div className="flex flex-wrap items-center justify-center gap-1.5 border-t border-border/80 pt-4">
                <Badge variant="outline" className="text-[10px]">
                  Admin
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  Teacher
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  Clerk
                </Badge>
                <span className="text-[10px] text-muted-foreground ml-1">
                  Role-based access
                </span>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-col items-center gap-1.5 text-center text-[11px] text-muted-foreground">
            <div className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Protected with Supabase Auth &amp; Row Level Security</span>
            </div>
            <p className="text-[10px] text-muted-foreground/80">
              Parents &amp; students use a secure magic link — no login required.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-background">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
