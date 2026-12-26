import Link from "next/link";
import { ArrowRight, Award, Trophy } from "lucide-react";
import { getPublicSiteData } from "@/lib/website/data";
import { SiteShell } from "@/components/website/site-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const ACHIEVERS = [
  { name: "Anika Patel", program: "JEE Aspire", score: "99.1 %ile", note: "Physics Topper" },
  { name: "Aarav Verma", program: "JEE Aspire", score: "98.6 %ile", note: "Mathematics Distinction" },
  { name: "Meera Krishnan", program: "NEET Zenith", score: "682 / 720", note: "Biology 355/360" },
  { name: "Diya Sharma", program: "NEET Zenith", score: "665 / 720", note: "Consistent Top 5" },
  { name: "Ishita Chatterjee", program: "Class 10 Boards", score: "97.4%", note: "School Merit Scholar" },
  { name: "Dev Malhotra", program: "Class 10 Boards", score: "95.8%", note: "100/100 in Maths" },
];

const OUTCOMES = [
  { year: "2024", distinction: "89%", topScore: "97.2%" },
  { year: "2025", distinction: "93%", topScore: "98.5%" },
  { year: "2026", distinction: "96.4%", topScore: "99.1%" },
];

export default async function ResultsPage() {
  const site = await getPublicSiteData();

  return (
    <SiteShell site={site}>
      <section className="border-b border-zinc-200/70 bg-white py-14 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
            Academic Outcomes
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 sm:text-5xl leading-[1.1]">
            Consistent results built on steady preparation.
          </h1>
          <p className="text-base leading-relaxed text-zinc-600 max-w-2xl">
            We celebrate both top rankers and every learner who surpasses their
            own personal benchmark year after year.
          </p>
        </div>
      </section>

      {/* Year-on-year trajectory */}
      <section className="py-14 border-b border-zinc-200/70 bg-[#FCFCFB]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {OUTCOMES.map((row) => (
              <div
                key={row.year}
                className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Academic Year {row.year}
                  </span>
                  <Trophy className="h-4 w-4 text-brand" />
                </div>
                <div className="text-3xl font-semibold tracking-tight text-zinc-950 tabular-nums">
                  {row.distinction}
                </div>
                <div className="text-xs text-zinc-600">
                  Students scoring above 75% distinction • Highest:{" "}
                  <span className="font-semibold text-zinc-950 tabular-nums">
                    {row.topScore}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Achievers Grid */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-950">
                2026 Roll of Honor
              </h2>
              <p className="text-sm text-zinc-600">
                Representative achievers showcase — customize with your own
                client&apos;s toppers.
              </p>
            </div>
            <Button asChild size="sm">
              <Link href="/admissions">
                Join Next Cohort
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ACHIEVERS.map((a) => (
              <div
                key={a.name}
                className="rounded-2xl border border-zinc-200 bg-white p-6 flex flex-col justify-between space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-semibold text-zinc-950">
                      {a.name}
                    </div>
                    <div className="text-xs text-zinc-500 mt-0.5">
                      {a.program}
                    </div>
                  </div>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand shrink-0">
                    <Award className="h-4 w-4" />
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-zinc-100 pt-3.5">
                  <span className="text-xl font-semibold text-zinc-950 tabular-nums">
                    {a.score}
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    {a.note}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
