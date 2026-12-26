import Link from "next/link";
import { ArrowRight, Compass, HeartHandshake, Sparkles, Target } from "lucide-react";
import { getPublicSiteData } from "@/lib/website/data";
import { SiteShell } from "@/components/website/site-shell";
import { Button } from "@/components/ui/button";

export default async function AboutPage() {
  const site = await getPublicSiteData();

  const values = [
    {
      icon: Target,
      title: "Conceptual Mastery",
      description:
        "We teach the 'why' behind every formula and concept so students thrive in competitive exams and real life alike.",
    },
    {
      icon: HeartHandshake,
      title: "Personal Mentorship",
      description: `Every learner is paired with dedicated ${site.terminology.teachers.toLowerCase()} who monitor attendance, mindset, and steady improvement.`,
    },
    {
      icon: Compass,
      title: "Disciplined Routine",
      description:
        "Structured schedules, regular practice sheets, and timely revision cycles remove last-minute exam anxiety.",
    },
    {
      icon: Sparkles,
      title: "Parent Partnership",
      description:
        "Open communication through our live parent portal ensures school, home, and student work as one cohesive team.",
    },
  ];

  return (
    <SiteShell site={site}>
      {/* Page Intro */}
      <section className="border-b border-zinc-200/70 bg-white py-14 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
              About {site.instituteName}
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 sm:text-5xl leading-[1.1]">
              Academic rigor guided by genuine human care.
            </h1>
            <p className="text-base leading-relaxed text-zinc-600">
              Founded to raise the standard of everyday education,{" "}
              {site.instituteName} blends thoughtful small-group instruction with
              transparent digital reporting so no student is ever left behind.
            </p>
          </div>
        </div>
      </section>

      {/* Principal / Director Message */}
      <section className="py-16 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/principal-portrait.jpg"
                  alt="Principal and Academic Director"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
                Director&apos;s Message
              </div>
              <blockquote className="text-xl font-medium tracking-tight text-zinc-950 leading-snug sm:text-2xl">
                &ldquo;Great education isn&apos;t measured by how loud a classroom
                is, or how many hours students sit — it&apos;s measured by quiet
                confidence when a student faces an unfamiliar problem.&rdquo;
              </blockquote>
              <p className="text-sm leading-relaxed text-zinc-600">
                Over the past decade, we have seen thousands of bright students
                struggle simply because they lacked consistent feedback and calm
                guidance. That is why every {site.terminology.batch.toLowerCase()}{" "}
                at {site.instituteName} is intentionally structured around small
                cohorts, regular check-ins, and clear progress visibility for
                parents.
              </p>
              <div className="pt-2">
                <div className="text-sm font-semibold text-zinc-950">
                  Dr. Ananya Deshmukh
                </div>
                <div className="text-xs text-zinc-500">
                  Principal &amp; Academic Director, {site.instituteName}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="border-y border-zinc-200/70 bg-white py-16 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-xl space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
              Our Philosophy
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
              Four pillars behind every student outcome
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v) => {
              const Icon = v.icon;
              return (
                <div
                  key={v.title}
                  className="rounded-2xl border border-zinc-200 bg-[#FCFCFB] p-6 space-y-3"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-brand">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-950">
                    {v.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-zinc-600">
                    {v.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Visit CTA */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-white p-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight text-zinc-950">
              See our learning environment in person
            </h2>
            <p className="text-sm text-zinc-600">
              Schedule a guided visit or attend a complimentary trial session.
            </p>
          </div>
          <Button asChild className="shrink-0 h-10 px-5">
            <Link href="/admissions">
              Book a Campus Visit
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </SiteShell>
  );
}
