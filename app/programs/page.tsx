import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, IndianRupee } from "lucide-react";
import { getPublicSiteData } from "@/lib/website/data";
import { SiteShell } from "@/components/website/site-shell";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function ProgramsPage() {
  const site = await getPublicSiteData();

  const included = [
    `Live attendance tracking synced with Parent Portal`,
    `Printed chapter-wise notes & practice worksheets`,
    `Weekly ${site.terminology.tests.toLowerCase()} with score analytics`,
    `Dedicated doubt-clearing & 1:1 mentor check-ins`,
  ];

  return (
    <SiteShell site={site}>
      <section className="border-b border-zinc-200/70 bg-white py-14 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
            Academic Offerings
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 sm:text-5xl leading-[1.1]">
            {site.terminology.batches} &amp; Fee Schedule
          </h1>
          <p className="text-base leading-relaxed text-zinc-600 max-w-2xl">
            Every active {site.terminology.batch.toLowerCase()} listed below is
            synced live from our admissions system. Select one to request a free
            demo class.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {site.groups.map((group) => (
              <div
                key={group.id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 sm:p-7 transition-all hover:border-zinc-300 hover:shadow-sm"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <Badge
                        variant={group.status === "active" ? "success" : "secondary"}
                        className="capitalize text-[10px]"
                      >
                        {group.status === "active"
                          ? "Admissions Open"
                          : "Starting Soon"}
                      </Badge>
                      <h2 className="text-xl font-semibold tracking-tight text-zinc-950">
                        {group.name}
                      </h2>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="inline-flex items-center gap-0.5 text-lg font-semibold text-zinc-950 tabular-nums">
                        <IndianRupee className="h-4 w-4 text-zinc-500" />
                        {formatINR(group.defaultFee).replace("₹", "")}
                      </div>
                      <div className="text-[11px] text-zinc-500">Standard fee</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 rounded-lg border border-zinc-100 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700">
                    <Clock className="h-4 w-4 text-zinc-400 shrink-0" />
                    <span>{group.timing}</span>
                  </div>

                  <ul className="space-y-2 pt-1">
                    {included.map((line) => (
                      <li
                        key={line}
                        className="flex items-start gap-2 text-xs text-zinc-600"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex items-center gap-2.5 pt-4 border-t border-zinc-100">
                  <Button asChild className="flex-1 h-10 text-xs font-semibold">
                    <Link
                      href={`/admissions?group=${encodeURIComponent(group.name)}`}
                    >
                      Enquire / Book Demo
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    asChild
                    className="h-10 text-xs bg-white text-zinc-900 border-zinc-200"
                  >
                    <Link href="/contact">Call Office</Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
