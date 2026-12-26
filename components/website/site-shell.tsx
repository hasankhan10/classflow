"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Lock, Mail, MapPin, Menu, Phone, X } from "lucide-react";
import type { PublicSiteData } from "@/lib/website/data";
import { cn, getBrandCssVars } from "@/lib/utils";
import { normalizeIndianPhone } from "@/lib/admin/whatsapp";
import { Button } from "@/components/ui/button";

interface SiteShellProps {
  site: PublicSiteData;
  children: React.ReactNode;
}

export function SiteShell({ site, children }: SiteShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const brandVars = React.useMemo(
    () => getBrandCssVars(site.themeColor) as React.CSSProperties,
    [site.themeColor]
  );

  const navLinks = React.useMemo(
    () => [
      { href: "/", label: "Home" },
      { href: "/about", label: "About" },
      { href: "/programs", label: site.terminology.batches },
      { href: "/results", label: "Results" },
      { href: "/admissions", label: "Admissions" },
      { href: "/contact", label: "Contact" },
    ],
    [site.terminology.batches]
  );

  const waDigits = normalizeIndianPhone(site.phone);
  const waHref = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    `Hello ${site.instituteName}, I would like to enquire about admissions.`
  )}`;

  return (
    <div
      style={brandVars}
      className="flex min-h-dvh flex-col bg-[#FCFCFB] text-zinc-950 selection:bg-brand-soft selection:text-brand"
    >
      {/* Sticky editorial header */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-[#FCFCFB]/90 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <Link
            href="/"
            className="flex items-center gap-2.5 min-w-0 group"
            onClick={() => setMobileOpen(false)}
          >
            {site.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={site.logoUrl}
                alt={site.instituteName}
                className="h-9 w-9 rounded-lg object-cover border border-zinc-200 bg-white"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground text-xs font-semibold shadow-xs transition-transform group-hover:scale-[1.03]">
                {site.shortName}
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight text-zinc-950 leading-tight">
                {site.instituteName}
              </div>
              <div className="text-[11px] text-zinc-500 leading-tight mt-0.5 capitalize">
                {site.mode === "school"
                  ? "K–12 School"
                  : site.mode === "tuition"
                  ? "Personal Mentorship"
                  : "Coaching Institute"}
              </div>
            </div>
          </Link>

          {/* Desktop nav */}
          <nav
            aria-label="Website navigation"
            className="hidden md:flex items-center gap-1"
          >
            {navLinks.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
                    active
                      ? "text-zinc-950 bg-zinc-100"
                      : "text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/70"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right CTAs */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="h-9 text-xs font-medium text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100"
            >
              <Link href="/login">
                <Lock className="h-3.5 w-3.5" />
                Portal Login
              </Link>
            </Button>
            <Button size="sm" asChild className="h-9 px-4 text-xs font-medium">
              <Link href="/admissions">
                Apply Now
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="relative z-10 flex md:hidden h-11 w-11 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-800 active:bg-zinc-100 cursor-pointer touch-manipulation"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile dropdown menu */}
        {mobileOpen && (
          <div className="border-t border-zinc-200 bg-white px-4 py-4 md:hidden space-y-3 shadow-lg">
            <nav className="flex flex-col space-y-1">
              {navLinks.map((link) => {
                const active =
                  link.href === "/"
                    ? pathname === "/"
                    : pathname === link.href ||
                      pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-brand-soft text-brand"
                        : "text-zinc-700 hover:bg-zinc-100"
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100">
              <Button variant="outline" asChild className="h-10 text-xs bg-white text-zinc-900 border-zinc-200">
                <Link href="/login" onClick={() => setMobileOpen(false)}>
                  <Lock className="h-3.5 w-3.5" />
                  Portal Login
                </Link>
              </Button>
              <Button asChild className="h-10 text-xs">
                <Link href="/admissions" onClick={() => setMobileOpen(false)}>
                  Apply Now
                </Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Refined dark architectural footer */}
      <footer className="border-t border-zinc-900 bg-zinc-950 text-zinc-400">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            {/* Brand column */}
            <div className="md:col-span-4 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-brand-foreground text-xs font-semibold">
                  {site.shortName}
                </div>
                <span className="text-base font-semibold tracking-tight text-white">
                  {site.instituteName}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-zinc-400 max-w-xs">
                {site.tagline}. Committed to transparent parent communication,
                rigorous academic tracking, and genuine mentorship.
              </p>
              <div className="space-y-2 pt-1 text-xs text-zinc-400">
                {site.address && (
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <span>{site.address}</span>
                  </div>
                )}
                {site.phone && (
                  <div className="flex items-center gap-2 tabular-nums">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <a
                      href={`tel:${site.phone.replace(/\s+/g, "")}`}
                      className="hover:text-white transition-colors"
                    >
                      {site.phone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Explore */}
            <div className="md:col-span-2 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                Explore
              </div>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link href="/" className="hover:text-white transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-white transition-colors">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link href="/programs" className="hover:text-white transition-colors">
                    {site.terminology.batches}
                  </Link>
                </li>
                <li>
                  <Link href="/results" className="hover:text-white transition-colors">
                    Results &amp; Achievers
                  </Link>
                </li>
              </ul>
            </div>

            {/* Admissions */}
            <div className="md:col-span-3 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                Admissions
              </div>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link href="/admissions" className="hover:text-white transition-colors">
                    Apply / Book Free Demo
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-white transition-colors">
                    Contact Office
                  </Link>
                </li>
                <li>
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-white transition-colors"
                  >
                    <Mail className="h-3 w-3" />
                    WhatsApp Admissions
                  </a>
                </li>
              </ul>
            </div>

            {/* Management Software Login */}
            <div className="md:col-span-3 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                Management Portal
              </div>
              <p className="text-xs leading-relaxed text-zinc-400">
                Role-based workspace for Principals, {site.terminology.teachers},
                and Front Desk staff.
              </p>
              <Link
                href="/login"
                className="inline-flex h-9 items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors hover:border-zinc-700 hover:bg-zinc-800"
              >
                <Lock className="h-3.5 w-3.5 text-zinc-400" />
                Staff &amp; Admin Login
                <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
              </Link>
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-zinc-800/80 pt-6 text-[11px] text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
            <span>
              © {new Date().getFullYear()} {site.instituteName}. All rights
              reserved.
            </span>
            <span>
              Powered by{" "}
              <span className="font-medium text-zinc-300">ClassFlow</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
