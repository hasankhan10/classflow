"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  ExternalLink,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import {
  MODE_METADATA,
  ROLE_METADATA,
  type InstituteMode,
} from "@/lib/config";
import { getInitials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/sonner";

interface TopHeaderProps {
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  onRefresh: () => void;
}

const MODE_ICONS: Record<InstituteMode, typeof GraduationCap> = {
  coaching: GraduationCap,
  school: Building2,
  tuition: Home,
};

export function TopHeader({ onOpenMobileMenu, onOpenSearch, onRefresh }: TopHeaderProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { config, role, setMode, setRole } = useInstituteConfig();
  const [refreshing, setRefreshing] = React.useState(false);
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const [liveUser, setLiveUser] = React.useState<{
    name: string;
    email: string;
  } | null>(null);

  React.useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, email, role")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (profile) {
        setLiveUser({
          name: profile.full_name || user.email || "User",
          email: profile.email || user.email || "",
        });
        if (profile.role !== role) setRole(profile.role);
      } else {
        setLiveUser({
          name:
            (user.user_metadata?.full_name as string | undefined) ||
            user.email ||
            "User",
          email: user.email || "",
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [role, setRole]);

  const currentUser = liveUser ?? (isSupabaseConfigured()
    ? { name: "", email: "" }
    : ROLE_METADATA[role].mockUser);
  const ModeIcon = MODE_ICONS[config.mode];

  const handleModeChange = (nextMode: InstituteMode) => {
    if (nextMode === config.mode) return;
    setMode(nextMode, true);
    toast.success(`Mode changed to ${MODE_METADATA[nextMode].label}`, {
      description: "Labels and enabled modules adapted automatically.",
    });
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 overflow-hidden border-b border-border bg-surface/90 px-2.5 backdrop-blur-md sm:gap-3 sm:px-4 md:px-6">
      {/* Mobile menu trigger & brand */}
      <div className="flex min-w-0 flex-1 items-center gap-2 md:hidden">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-foreground transition-colors hover:bg-muted active:bg-muted cursor-pointer touch-manipulation"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/" className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brand text-brand-foreground text-[10px] font-semibold">
            {config.shortName}
          </div>
          <span className="truncate text-sm font-semibold tracking-tight text-foreground">
            {config.name}
          </span>
        </Link>
      </div>

      {/* Global Search Bar */}
      <button
        type="button"
        onClick={onOpenSearch}
        className="hidden md:flex h-9 w-full max-w-sm items-center gap-2 rounded-md border border-border bg-zinc-50/80 dark:bg-zinc-900/70 px-3 text-xs text-muted-foreground transition-colors hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-surface cursor-pointer"
      >
        <Search className="h-3.5 w-3.5 shrink-0" />
        <span className="flex-1 text-left truncate">
          Search students, fees, pages...
        </span>
        <kbd className="inline-flex h-5 items-center gap-0.5 rounded border border-border bg-surface px-1.5 font-sans text-[10px] font-medium text-muted-foreground">
          ⌘K
        </kbd>
      </button>

      {/* Right actions */}
      <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2">
        {/* Mobile search icon */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex md:hidden h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer touch-manipulation"
          aria-label="Search"
        >
          <Search className="h-4 w-4" />
        </button>

        {/* Interactive Mode Badge */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="hidden sm:inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 rounded-md cursor-pointer"
              aria-label="Switch white-label mode"
            >
              <Badge
                variant="default"
                className="h-7 gap-1.5 px-2.5 text-[11px] font-medium hover:bg-brand-soft-strong transition-colors"
              >
                <ModeIcon className="h-3 w-3" />
                <span>{MODE_METADATA[config.mode].shortLabel}</span>
                <ChevronDown className="h-3 w-3 opacity-70" />
              </Badge>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel>White-Label Mode</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {(Object.keys(MODE_METADATA) as InstituteMode[]).map((modeKey) => {
              const Icon = MODE_ICONS[modeKey];
              const active = config.mode === modeKey;
              return (
                <DropdownMenuItem
                  key={modeKey}
                  onClick={() => handleModeChange(modeKey)}
                  className="items-start py-2"
                >
                  <Icon className="mt-0.5 text-muted-foreground" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                      <span>{MODE_METADATA[modeKey].label}</span>
                      {active && <Check className="ml-auto h-3.5 w-3.5 text-brand" />}
                    </div>
                    <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">
                      {modeKey === "school"
                        ? "Class & Section • Teacher • Exam"
                        : "Batch • Faculty • Exam Management"}
                    </p>
                  </div>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Refresh database data */}
        <button
          type="button"
          onClick={() => {
            if (refreshing) return;
            setRefreshing(true);
            onRefresh();
            router.refresh();
            toast.success("Data refreshed");
            window.setTimeout(() => setRefreshing(false), 600);
          }}
          className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer touch-manipulation"
          aria-label="Refresh data"
          title="Refresh data"
        >
          <RefreshCw className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
        </button>

        {/* Dark mode toggle */}
        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer touch-manipulation"
          aria-label="Toggle color theme"
        >
          {mounted && theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {/* Notifications */}
        <button
          type="button"
          onClick={() =>
            toast("You're all caught up", {
              description: "No unread notifications in UI preview mode.",
            })
          }
          className="relative flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer touch-manipulation"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute right-2 top-2 sm:right-2.5 sm:top-2.5 h-1.5 w-1.5 rounded-full bg-brand ring-2 ring-surface" />
        </button>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex shrink-0 items-center gap-2 rounded-full p-0.5 sm:pl-0.5 sm:pr-2 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 cursor-pointer touch-manipulation"
              aria-label="Open user menu"
            >
              <Avatar className="h-8 w-8 sm:h-7 sm:w-7">
                <AvatarFallback className="bg-brand-soft text-brand text-[11px] font-semibold">
                  {getInitials(currentUser.name)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden lg:block text-left leading-tight">
                <div className="text-xs font-medium text-foreground">
                  {currentUser.name}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {ROLE_METADATA[role].label}
                </div>
              </div>
              <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <div className="px-2 py-2">
              <div className="text-xs font-semibold text-foreground">
                {currentUser.name}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {currentUser.email}
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/">
                <ExternalLink className="text-muted-foreground" />
                View Public Website
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/settings">
                <Settings className="text-muted-foreground" />
                Institute Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={async () => {
                if (!isSupabaseConfigured()) {
                  router.push("/login");
                  return;
                }
                const supabase = createClient();
                await supabase.auth.signOut();
                toast("Signed out");
                router.replace("/login");
                router.refresh();
              }}
            >
              <LogOut className="text-muted-foreground" />
              {isSupabaseConfigured() ? "Sign out" : "Go to Login"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
