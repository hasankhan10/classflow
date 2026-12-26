"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Search,
  Moon,
  Sun,
  GraduationCap,
  Building2,
  Home,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { getNavItems, type InstituteMode } from "@/lib/config";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PLACEHOLDER_STUDENTS } from "@/lib/mock-data";
import { NAV_ICONS } from "@/components/shell/nav-icons";
import { toast } from "@/components/ui/sonner";

interface CommandSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommandSearch({ open, onOpenChange }: CommandSearchProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { config, role, setMode, terminology } = useInstituteConfig();
  const [query, setQuery] = React.useState("");
  const [liveStudents, setLiveStudents] = React.useState<
    Array<{ id: string; name: string; rollNo: string; phone: string }>
  >([]);
  const isLive = isSupabaseConfigured();

  const navItems = React.useMemo(() => getNavItems(config, role), [config, role]);

  React.useEffect(() => {
    if (!isLive || !open) return;
    const q = query.trim();
    let cancelled = false;
    if (!q) {
      const clearTimer = setTimeout(() => {
        if (!cancelled) setLiveStudents([]);
      }, 0);
      return () => {
        cancelled = true;
        clearTimeout(clearTimer);
      };
    }
    const timer = setTimeout(async () => {
      const supabase = createClient();
      const pattern = `%${q}%`;
      const { data } = await supabase
        .from("students")
        .select("id, full_name, admission_no, phone")
        .or(`full_name.ilike.${pattern},admission_no.ilike.${pattern},phone.ilike.${pattern},guardian_phone.ilike.${pattern}`)
        .limit(6);
      if (cancelled) return;
      setLiveStudents(
        (data ?? []).map((s) => ({
          id: s.id,
          name: s.full_name,
          rollNo: s.admission_no ?? "—",
          phone: s.phone ?? "",
        }))
      );
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isLive, open, query]);

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  const handleDialogOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) setQuery("");
      onOpenChange(nextOpen);
    },
    [onOpenChange]
  );

  const normalized = query.trim().toLowerCase();

  const filteredNav = navItems.filter((item) =>
    item.label.toLowerCase().includes(normalized)
  );

  const filteredStudents = isLive
    ? liveStudents.map((s) => ({
        id: s.id,
        name: s.name,
        subtitle: [s.rollNo, s.phone].filter(Boolean).join(" • "),
      }))
    : PLACEHOLDER_STUDENTS.filter(
        (s) =>
          normalized.length > 0 &&
          (s.name.toLowerCase().includes(normalized) ||
            s.batch.toLowerCase().includes(normalized) ||
            s.rollNo.toLowerCase().includes(normalized))
      )
        .slice(0, 4)
        .map((s) => ({
          id: s.id,
          name: s.name,
          subtitle: `${s.batch} • ${s.rollNo}`,
        }));

  const studentRoute =
    role === "clerk"
      ? "/clerk/fees"
      : role === "teacher"
      ? "/teacher"
      : "/admin/students";

  const handleNavigate = (href: string) => {
    handleDialogOpenChange(false);
    router.push(href);
  };

  const handleSwitchMode = (mode: InstituteMode, label: string) => {
    setMode(mode, true);
    handleDialogOpenChange(false);
    toast.success(`Switched to ${label} mode`, {
      description: "Sidebar and UI labels updated dynamically.",
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent hideClose className="max-w-lg gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Global Search</DialogTitle>
        <DialogDescription className="sr-only">
          Search pages, students, or quick actions.
        </DialogDescription>
        <div className="flex items-center border-b border-border px-3.5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${terminology.students.toLowerCase()}, ${terminology.batches.toLowerCase()}, or pages...`}
            className="h-12 w-full bg-transparent px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex h-5 items-center rounded border border-border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2 space-y-3">
          {filteredNav.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Navigation
              </div>
              <div className="space-y-0.5">
                {filteredNav.map((item) => {
                  const Icon = NAV_ICONS[item.icon];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.href)}
                      className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
                    >
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      <span>{item.label}</span>
                      <ArrowRight className="ml-auto h-3.5 w-3.5 text-muted-foreground/60" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filteredStudents.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {terminology.students}
              </div>
              <div className="space-y-0.5">
                {filteredStudents.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleNavigate(studentRoute)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted cursor-pointer touch-manipulation"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">{s.name}</div>
                      <div className="truncate text-[11px] text-muted-foreground tabular-nums">
                        {s.subtitle}
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Quick Actions
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setTheme(theme === "dark" ? "light" : "dark");
                  onOpenChange(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <Moon className="h-4 w-4 text-muted-foreground" />
                )}
                <span>Toggle {theme === "dark" ? "Light" : "Dark"} Mode</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode("coaching", "Coaching")}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
              >
                <GraduationCap className="h-4 w-4 text-muted-foreground" />
                <span>Switch to Coaching Mode</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode("school", "School")}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
              >
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <span>Switch to School Mode</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode("tuition", "Home Tuition")}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
              >
                <Home className="h-4 w-4 text-muted-foreground" />
                <span>Switch to Home Tuition Mode</span>
              </button>
              {role === "admin" && (
                <button
                  type="button"
                  onClick={() => handleNavigate("/admin/settings")}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
                >
                  <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
                  <span>Open White-Label Settings</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
