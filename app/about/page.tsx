import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About Ameel AI",
  description:
    "Learn how Ameel AI curates remote AI opportunities and vets roles for quality, transparency, and relevance.",
  alternates: { canonical: "/about" },
};

const values = [
  {
    title: "Quality over volume",
    body: "We review listings before they go live so experts see real, relevant AI work instead of noisy job feeds.",
  },
  {
    title: "Transparency first",
    body: "Each opportunity includes clear context about the role, platform, location, and how to apply so you can make informed decisions.",
  },
  {
    title: "Built for AI talent",
    body: "Ameel AI focuses on remote AI work like evaluation, annotation, RLHF, data quality, and domain-expert review.",
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
      <header className="flex flex-col gap-4 border-b border-white/10 pb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
          About Ameel AI
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
          A trusted place to find real remote AI work
        </h1>
        <p className="max-w-3xl text-lg leading-relaxed text-slate-400">
          Ameel AI connects skilled professionals with vetted remote AI
          opportunities from trusted platforms and AI teams. Our goal is simple:
          make it easier to discover legitimate work in AI training, evaluation,
          and data quality without the noise.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-slate-100">What we do</h2>
        <p className="leading-relaxed text-slate-300">
          We curate opportunities across areas like LLM evaluation, data
          annotation, prompt review, coding review, linguistics, and subject-
          matter expert projects. Every listing published on Ameel AI is checked
          for clarity, source credibility, and relevance to remote AI talent.
        </p>
        <p className="leading-relaxed text-slate-300">
          Beyond listings, Ameel AI helps experts understand how to prepare for
          applications with practical guidance, role context, and resources so
          they can apply with confidence.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-slate-100">How we vet remote AI opportunities</h2>
        <ul className="space-y-3 text-slate-300">
          <li className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <span className="font-semibold text-slate-100">Source review:</span>{" "}
            We prioritize opportunities from known platforms and verified hiring
            partners, and we avoid listings with unclear ownership.
          </li>
          <li className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <span className="font-semibold text-slate-100">Role clarity check:</span>{" "}
            We look for clear descriptions, work type, location/region, and an
            application path before publishing.
          </li>
          <li className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <span className="font-semibold text-slate-100">Ongoing maintenance:</span>{" "}
            We refresh listings and remove or de-emphasize stale opportunities
            to keep the board useful and trustworthy.
          </li>
        </ul>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {values.map((value) => (
          <div
            key={value.title}
            className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5"
          >
            <h3 className="text-base font-semibold text-slate-100">
              {value.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {value.body}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-blue-900/40 bg-slate-900/50 p-6">
        <h2 className="text-xl font-bold text-slate-100">Get in touch</h2>
        <p className="mt-2 leading-relaxed text-slate-300">
          Have a question, partnership idea, or a listing to report? Reach us at{" "}
          <a
            href="mailto:contact@ameelai.com"
            className="font-semibold text-blue-400 hover:text-blue-300"
          >
            contact@ameelai.com
          </a>
          .
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/contact"
            className="inline-flex items-center justify-center rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
          >
            Contact us
          </Link>
          <Link
            href="/opportunities"
            className="inline-flex items-center justify-center rounded-full border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-600 hover:text-white"
          >
            Browse opportunities
          </Link>
        </div>
      </section>
    </div>
  );
}
