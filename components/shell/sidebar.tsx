"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { getNavItems, MODE_METADATA, ROLE_METADATA, type NavItem } from "@/lib/config";
import { NAV_ICONS } from "@/components/shell/nav-icons";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate?: () => void;
  mobile?: boolean;
}

const GROUP_LABELS: Record<NavItem["group"], string> = {
  core: "Core",
  operations: "Operations",
  system: "System",
};

export function Sidebar({
  collapsed,
  onToggleCollapse,
  onNavigate,
  mobile = false,
}: SidebarProps) {
  const pathname = usePathname();
  const { config, role } = useInstituteConfig();
  const items = React.useMemo(() => getNavItems(config, role), [config, role]);

  const grouped = React.useMemo(() => {
    const order: NavItem["group"][] = ["core", "operations", "system"];
    return order
      .map((group) => ({
        group,
        label: GROUP_LABELS[group],
        items: items.filter((item) => item.group === group),
      }))
      .filter((g) => g.items.length > 0);
  }, [items]);

  const isCollapsed = mobile ? false : collapsed;

  return (
    <aside
      className={cn(
        "flex h-full flex-col bg-surface transition-[width] duration-200 ease-out select-none",
        mobile ? "w-full" : isCollapsed ? "w-[68px] border-r border-border" : "w-[248px] border-r border-border"
      )}
    >
      {/* Brand header */}
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-border/80",
          isCollapsed ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        <Link
          href="/"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2.5 group"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground text-xs font-semibold shadow-xs transition-transform group-hover:scale-[1.03]">
            {config.shortName}
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold tracking-tight text-foreground leading-tight">
                {config.name}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground leading-tight mt-0.5">
                <span className="truncate">{MODE_METADATA[config.mode].shortLabel}</span>
                <span>•</span>
                <span className="tabular-nums">{config.academicSession}</span>
              </div>
            </div>
          )}
        </Link>

        {!mobile && !isCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {!mobile && isCollapsed && (
        <div className="flex justify-center pt-2.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggleCollapse}
                className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        </div>
      )}

      {/* Navigation groups */}
      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5"
      >
        {grouped.map((section) => (
          <div key={section.group}>
            {!isCollapsed && (
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                {section.label}
              </div>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                const isActive =
                  item.href === "/" ||
                  item.href === "/admin" ||
                  item.href === "/teacher"
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);

                const linkContent = (
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "group relative flex items-center rounded-md text-[13px] font-medium transition-colors duration-150",
                      isCollapsed
                        ? "h-9 w-9 mx-auto justify-center"
                        : "h-9 gap-2.5 px-2.5",
                      isActive
                        ? "bg-brand-soft text-brand"
                        : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                    )}
                  >
                    {isActive && !isCollapsed && (
                      <span
                        className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-brand"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        isActive
                          ? "text-brand"
                          : "text-muted-foreground group-hover:text-foreground"
                      )}
                    />
                    {!isCollapsed && (
                      <>
                        <span className="truncate">{item.label}</span>
                        {item.badge && (
                          <span
                            className={cn(
                              "ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-md px-1.5 text-[10px] font-semibold tabular-nums",
                              isActive
                                ? "bg-brand/15 text-brand"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </Link>
                );

                return (
                  <li key={item.id}>
                    {isCollapsed ? (
                      <Tooltip>
                        <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                        <TooltipContent side="right" className="flex items-center gap-2">
                          <span>{item.label}</span>
                          {item.badge && (
                            <span className="tabular-nums opacity-75">{item.badge}</span>
                          )}
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      linkContent
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer status card */}
      <div className="shrink-0 border-t border-border/80 p-2.5">
        {isCollapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href={role === "admin" ? "/settings" : "/"}
                onClick={onNavigate}
                className="flex h-9 w-9 mx-auto items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label="White-label settings"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right">
              {ROLE_METADATA[role].label}
            </TooltipContent>
          </Tooltip>
        ) : (
          <div className="rounded-lg border border-border/80 bg-zinc-50/70 dark:bg-zinc-900/60 p-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-semibold text-foreground">
                  {ROLE_METADATA[role].label}
                </div>
                <div className="truncate text-[10px] text-muted-foreground">
                  UI Shell • No DB connected
                </div>
              </div>
            </div>
            {role === "admin" && (
              <Link
                href="/admin/settings"
                onClick={onNavigate}
                className="mt-2 flex h-7 items-center justify-center gap-1.5 rounded-md border border-border bg-surface text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
              >
                <SlidersHorizontal className="h-3 w-3 text-muted-foreground" />
                Institute Settings
              </Link>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
