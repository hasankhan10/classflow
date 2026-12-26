import { Suspense } from "react";
import { CheckCircle2, Phone } from "lucide-react";
import { getPublicSiteData } from "@/lib/website/data";
import { SiteShell } from "@/components/website/site-shell";
import { AdmissionsForm } from "@/components/website/admissions-form";
import { Skeleton } from "@/components/ui/skeleton";

const STEPS = [
  {
    step: "01",
    title: "Submit Enquiry",
    desc: "Fill out the short form on this page with your preferred batch or grade.",
  },
  {
    step: "02",
    title: "Attend Free Demo & Counseling",
    desc: "Meet our faculty, experience a live class, and discuss the study roadmap.",
  },
  {
    step: "03",
    title: "Enroll & Unlock Parent Portal",
    desc: "Receive your instant PDF fee receipt and zero-app parent portal magic link.",
  },
];

async function AdmissionsContent({
  searchParams,
}: {
  searchParams: Promise<{ group?: string }>;
}) {
  const [site, sp] = await Promise.all([getPublicSiteData(), searchParams]);

  return (
    <SiteShell site={site}>
      <section className="border-b border-zinc-200/70 bg-white py-14 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
            Admissions 2026–27
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 sm:text-5xl leading-[1.1]">
            Start with a free counseling session.
          </h1>
          <p className="text-base leading-relaxed text-zinc-600 max-w-2xl">
            Every enquiry submitted here goes directly into {site.instituteName}
            &apos;s admissions desk so our team can respond promptly.
          </p>
        </div>
      </section>

      <section className="py-14 md:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Process column */}
            <div className="lg:col-span-5 space-y-8">
              <div className="space-y-4">
                <h2 className="text-lg font-semibold tracking-tight text-zinc-950">
                  Simple 3-step admission process
                </h2>
                <div className="space-y-4">
                  {STEPS.map((item) => (
                    <div
                      key={item.step}
                      className="flex gap-4 rounded-xl border border-zinc-200 bg-white p-4"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand text-xs font-semibold tabular-nums">
                        {item.step}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-zinc-950">
                          {item.title}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 space-y-3">
                <div className="text-xs font-semibold text-zinc-950">
                  What to bring on counseling day
                </div>
                <ul className="space-y-2 text-xs text-zinc-600">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    Latest school / test progress sheet
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    Student passport photo (for ID &amp; portal)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    Parent&apos;s active WhatsApp number
                  </li>
                </ul>
                {site.phone && (
                  <div className="pt-2 border-t border-zinc-200 flex items-center gap-2 text-xs text-zinc-700 tabular-nums">
                    <Phone className="h-3.5 w-3.5 text-brand" />
                    <span>Admissions Helpline:</span>
                    <a
                      href={`tel:${site.phone.replace(/\s+/g, "")}`}
                      className="font-semibold text-zinc-950 hover:text-brand"
                    >
                      {site.phone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Live Form */}
            <div className="lg:col-span-7">
              <AdmissionsForm
                instituteName={site.instituteName}
                institutePhone={site.phone}
                groupLabel={site.terminology.batch}
                groups={site.groups}
                defaultGroup={sp.group}
              />
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}

export default function AdmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ group?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl p-8 space-y-6">
          <Skeleton className="h-16 w-64" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      }
    >
      <AdmissionsContent searchParams={searchParams} />
    </Suspense>
  );
}
