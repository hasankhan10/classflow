"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/shell/sidebar";
import { TopHeader } from "@/components/shell/top-header";
import { MobileBottomNav } from "@/components/shell/mobile-bottom-nav";
import { CommandSearch } from "@/components/shell/command-search";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";

const CHROME_FREE_PREFIXES = [
  "/login",
  "/portal",
  "/about",
  "/programs",
  "/results",
  "/admissions",
  "/contact",
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [refreshKey, setRefreshKey] = React.useState(0);

  if (
    pathname === "/" ||
    CHROME_FREE_PREFIXES.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`)
    )
  ) {
    return <>{children}</>;
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      {/* Desktop persistent sidebar */}
      <div className="hidden md:flex shrink-0">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />
      </div>

      {/* Mobile slide-over drawer */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" hideClose className="p-0 w-[272px]">
          <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
          <SheetDescription className="sr-only">
            Access institute routes and settings.
          </SheetDescription>
          <Sidebar
            collapsed={false}
            mobile
            onToggleCollapse={() => {}}
            onNavigate={() => setMobileMenuOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Main content column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopHeader
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onRefresh={() => setRefreshKey((k) => k + 1)}
        />

        <main className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 pb-24 sm:px-4 md:px-6 md:py-6 md:pb-8 lg:px-8">
          <div key={refreshKey} className="mx-auto w-full max-w-[1360px]">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <MobileBottomNav onOpenMore={() => setMobileMenuOpen(true)} />

      {/* Global Cmd+K search */}
      <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
