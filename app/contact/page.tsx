import Link from "next/link";
import { ArrowRight, Clock, Lock, MapPin, MessageCircle, Phone } from "lucide-react";
import { getPublicSiteData } from "@/lib/website/data";
import { SiteShell } from "@/components/website/site-shell";
import { normalizeIndianPhone } from "@/lib/admin/whatsapp";
import { Button } from "@/components/ui/button";

export default async function ContactPage() {
  const site = await getPublicSiteData();
  const waHref = `https://wa.me/${normalizeIndianPhone(
    site.phone
  )}?text=${encodeURIComponent(
    `Hello ${site.instituteName}, I have a question about admissions and schedules.`
  )}`;

  return (
    <SiteShell site={site}>
      <section className="border-b border-zinc-200/70 bg-white py-14 md:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
            Contact Us
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-950 sm:text-5xl leading-[1.1]">
            We&apos;d love to hear from your family.
          </h1>
          <p className="text-base leading-relaxed text-zinc-600 max-w-2xl">
            Visit our campus, call our front desk, or send a quick message on
            WhatsApp for batch schedules, fee details, or counseling appointments.
          </p>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <MapPin className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold text-zinc-950">Campus Address</h2>
            <p className="text-xs leading-relaxed text-zinc-600">
              {site.address || "Address available on request"}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Phone className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold text-zinc-950">Phone &amp; WhatsApp</h2>
            <a
              href={`tel:${site.phone.replace(/\s+/g, "")}`}
              className="block text-sm font-semibold text-zinc-950 hover:text-brand tabular-nums"
            >
              {site.phone}
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:underline"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Chat on WhatsApp
            </a>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Clock className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold text-zinc-950">Office Hours</h2>
            <div className="space-y-1 text-xs text-zinc-600">
              <div>Mon – Sat: 9:00 AM – 7:30 PM</div>
              <div>Sunday: By prior appointment</div>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-7 flex flex-col justify-between space-y-5">
            <div className="space-y-1.5">
              <h3 className="text-lg font-semibold text-zinc-950">
                Interested in admission?
              </h3>
              <p className="text-xs leading-relaxed text-zinc-600">
                Submit a quick online enquiry and book a complimentary demo class
                for any active {site.terminology.batch.toLowerCase()}.
              </p>
            </div>
            <Button asChild className="self-start h-10 px-5 text-xs font-semibold">
              <Link href="/admissions">
                Open Admission Form
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-zinc-950 p-7 text-white flex flex-col justify-between space-y-5">
            <div className="space-y-1.5">
              <h3 className="text-lg font-semibold">
                Staff &amp; Management Login
              </h3>
              <p className="text-xs leading-relaxed text-zinc-400">
                Authorized Admins, {site.terminology.teachers}, and Front Desk
                Clerks can sign in here to manage the institute.
              </p>
            </div>
            <Button
              variant="outline"
              asChild
              className="self-start h-10 px-5 text-xs font-semibold border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800"
            >
              <Link href="/login">
                <Lock className="h-3.5 w-3.5 text-zinc-400" />
                Go to Portal Login
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
