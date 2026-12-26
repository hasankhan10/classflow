import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Lock,
  Quote,
  ShieldCheck,
  Users,
} from "lucide-react";
import { getPublicSiteData } from "@/lib/website/data";
import { SiteShell } from "@/components/website/site-shell";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function PublicHomePage() {
  const site = await getPublicSiteData();

  const stats = [
    { value: "12+", label: "Years of Excellence" },
    {
      value: `${Math.max(120, site.activeStudentCount * 24)}+`,
      label: `${site.terminology.students} Mentored`,
    },
    { value: "96.4%", label: "Distinction & Pass Rate" },
    { value: "1 : 18", label: "Faculty-to-Student Ratio" },
  ];

  const pillars = [
    {
      icon: Users,
      title: "Small, Focused Groups",
      description: `Every ${site.terminology.batch.toLowerCase()} is capped to guarantee personal attention, live doubt resolution, and genuine mentorship.`,
    },
    {
      icon: CalendarCheck2,
      title: "Daily Attendance & Parent Portal",
      description:
        "Parents track attendance, test scorecards, homework, and fee receipts anytime via a private magic link — no app install needed.",
    },
    {
      icon: BookOpen,
      title: "Structured Weekly Assessments",
      description: `Regular ${site.terminology.tests.toLowerCase()} with clear analytics help students catch weak topics months before final exams.`,
    },
    {
      icon: ShieldCheck,
      title: "Transparent Administration",
      description:
        "Instant digital fee receipts, UPI payments, and dedicated academic coordinators keep families completely informed.",
    },
  ];

  const testimonials = [
    {
      quote:
        "The weekly test feedback and instant attendance updates gave us complete peace of mind. Our son gained real confidence before boards.",
      author: "Meera Sharma",
      role: "Parent • Class 12 Science",
    },
    {
      quote:
        "Unlike crowded institutes, teachers here actually know every student by name and follow up immediately when a concept feels shaky.",
      author: "Hitesh Patel",
      role: "Parent • Foundation Program",
    },
    {
      quote:
        "From structured notes to calm exam strategy, the mentorship transformed how I approach Physics and Mathematics every single day.",
      author: "Aarav Verma",
      role: "Student • Top 2% Scorer",
    },
  ];

  return (
    <SiteShell site={site}>
      {/* Editorial Hero */}
      <section className="border-b border-zinc-200/70 bg-[#FCFCFB]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-medium text-zinc-700 shadow-xs">
                <Award className="h-3.5 w-3.5 text-brand" />
                <span>Admissions Open • Academic Session 2026–27</span>
              </div>

              <h1 className="text-4xl font-semibold tracking-[-0.035em] text-zinc-950 leading-[1.08] sm:text-5xl">
                {site.tagline}.
              </h1>

              <p className="text-base leading-relaxed text-zinc-600 max-w-xl">
                Welcome to <strong className="font-semibold text-zinc-900">{site.instituteName}</strong> — combining disciplined classroom mentorship with modern digital transparency for families and educators.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" asChild className="h-11 px-6 text-sm font-semibold">
                  <Link href="/admissions">
                    Apply for Admission
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  asChild
                  className="h-11 px-5 text-sm font-medium bg-white text-zinc-900 border-zinc-300 hover:bg-zinc-50"
                >
                  <Link href="/login">
                    <Lock className="h-4 w-4 text-zinc-500" />
                    Management Login
                  </Link>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Free Demo Class
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Live Parent Portal
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Experienced {site.terminology.teachers}
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-100 shadow-[0_24px_60px_-24px_rgba(9,9,11,0.22)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/hero-campus.jpg"
                  alt={`${site.instituteName} modern sunlit campus and study library`}
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Trust Strip */}
      <section className="border-b border-zinc-200/70 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="space-y-1">
                <div className="text-3xl font-semibold tracking-tight text-zinc-950 tabular-nums sm:text-4xl">
                  {stat.value}
                </div>
                <div className="text-xs font-medium text-zinc-500">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Programs / Batches / Classes Preview */}
      <section className="py-16 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2 max-w-xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
                Academic Programs
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
                Active {site.terminology.batches} for 2026–27
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                Live schedules synced straight from our institute desk. Choose a{" "}
                {site.terminology.batch.toLowerCase()} to request a free demo.
              </p>
            </div>
            <Button
              variant="outline"
              asChild
              className="self-start sm:self-auto bg-white text-zinc-900 border-zinc-300"
            >
              <Link href="/programs">
                View All {site.terminology.batches}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {site.groups.slice(0, 4).map((group) => (
              <div
                key={group.id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 transition-all hover:border-zinc-300 hover:shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={group.status === "active" ? "success" : "secondary"}
                      className="capitalize text-[10px]"
                    >
                      {group.status === "active" ? "Enrolling" : "Upcoming"}
                    </Badge>
                    <span className="text-xs font-semibold text-zinc-900 tabular-nums">
                      {formatINR(group.defaultFee)}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold tracking-tight text-zinc-950 leading-snug">
                    {group.name}
                  </h3>
                  <div className="flex items-start gap-1.5 text-xs text-zinc-500">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span>{group.timing}</span>
                  </div>
                </div>

                <Link
                  href={`/admissions?group=${encodeURIComponent(group.name)}`}
                  className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  Book free demo
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us Editorial Section */}
      <section className="border-y border-zinc-200/70 bg-white py-16 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/study-mentorship.jpg"
                  alt="Small group mentorship with faculty"
                  className="aspect-[16/11] w-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
                  The {site.instituteName} Advantage
                </div>
                <h2 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
                  Built for calm focus, measurable progress, and parent trust.
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {pillars.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="space-y-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-brand">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-950">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-zinc-600">
                        {item.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
                Voices from Our Community
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
                Trusted by families across the city
              </h2>
            </div>
            <Link
              href="/results"
              className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-800 hover:text-brand transition-colors"
            >
              Explore 2026 results
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {testimonials.map((t) => (
              <div
                key={t.author}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 space-y-5"
              >
                <div className="space-y-3">
                  <Quote className="h-5 w-5 text-brand/50" />
                  <p className="text-sm leading-relaxed text-zinc-700">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                </div>
                <div className="border-t border-zinc-100 pt-4">
                  <div className="text-sm font-semibold text-zinc-950">
                    {t.author}
                  </div>
                  <div className="text-xs text-zinc-500">{t.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final Admission & Portal CTA */}
      <section className="pb-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-zinc-950 px-6 py-12 text-white sm:px-12 sm:py-16 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2.5 max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Begin the 2026–27 academic journey with {site.instituteName}.
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Book a free demo session or campus counseling visit — or sign in
                below if you are a staff member running ClassFlow.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button size="lg" asChild className="h-11 px-6 text-sm font-semibold">
                <Link href="/admissions">
                  Book Free Demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                variant="outline"
                size="lg"
                asChild
                className="h-11 px-5 text-sm border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800"
              >
                <Link href="/login">
                  <Lock className="h-4 w-4 text-zinc-400" />
                  Staff Login
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
