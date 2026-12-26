"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { getNavItems } from "@/lib/config";
import { NAV_ICONS } from "@/components/shell/nav-icons";
import { cn } from "@/lib/utils";

interface MobileBottomNavProps {
  onOpenMore: () => void;
}

export function MobileBottomNav({ onOpenMore }: MobileBottomNavProps) {
  const pathname = usePathname();
  const { config, role } = useInstituteConfig();

  const primaryItems = React.useMemo(
    () =>
      getNavItems(config, role)
        .filter((item) => item.mobilePrimary)
        .slice(0, 4),
    [config, role]
  );

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-border bg-surface/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {primaryItems.map((item) => {
        const Icon = NAV_ICONS[item.icon];
        const isActive =
          item.href === "/" ||
          item.href === "/admin" ||
          item.href === "/teacher"
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const isAttendance =
          item.id === "attendance" || item.id === "teacher-attendance";

        return (
          <Link
            key={item.id}
            href={item.href}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium transition-colors",
              isActive ? "text-brand" : "text-muted-foreground"
            )}
          >
            <span
              className={cn(
                "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                isActive
                  ? "bg-brand-soft text-brand"
                  : isAttendance
                  ? "bg-zinc-100 dark:bg-zinc-800 text-foreground"
                  : ""
              )}
            >
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span className="truncate max-w-[74px]">
              {item.id === "fees"
                ? "Fees"
                : item.id === "admin-students"
                ? "Students"
                : item.id === "teacher-academics"
                ? "Academics"
                : item.id === "teacher-groups"
                ? item.label.replace(/^My\s+/, "")
                : item.id === "clerk-enquiries"
                ? "Enquiries"
                : item.id === "clerk-fees"
                ? "Fees"
                : item.id === "clerk-cashbook"
                ? "Cashbook"
                : item.label}
            </span>
          </Link>
        );
      })}

      <button
        type="button"
        onClick={onOpenMore}
        className="flex flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
        aria-label="Open more navigation options"
      >
        <span className="flex h-7 w-10 items-center justify-center rounded-full">
          <MoreHorizontal className="h-[18px] w-[18px]" />
        </span>
        <span>More</span>
      </button>
    </nav>
  );
}
