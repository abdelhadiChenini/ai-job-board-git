import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "The terms that govern your use of Ameel AI, including listings, accounts, and acceptable use.",
  alternates: { canonical: "/terms" },
};

const sections = [
  {
    title: "Using Ameel AI",
    body: [
      "Ameel AI provides a curated directory of remote AI opportunities and related resources. You may use the site for personal, lawful purposes.",
      "You agree not to misuse the site, including attempting to disrupt service, scrape at abusive rates, or submit false or misleading information.",
    ],
  },
  {
    title: "Accounts",
    body: [
      "You are responsible for maintaining the confidentiality of your account credentials and for activity under your account.",
      "You must provide accurate information and keep your profile up to date. We may suspend or terminate accounts that violate these terms.",
    ],
  },
  {
    title: "Listings and third-party platforms",
    body: [
      "Opportunities on Ameel AI are provided for informational purposes. Many roles are offered by third-party platforms, and applications are completed on those external sites.",
      "We review and vet listings for relevance and clarity, but we do not control third-party hiring decisions, payments, or availability. You should evaluate each opportunity independently before applying.",
    ],
  },
  {
    title: "Content and intellectual property",
    body: [
      "The Ameel AI name, branding, and original site content are owned by Ameel AI. You may not copy or reuse our content without permission, except for personal, non-commercial use.",
      "By submitting content (such as a profile or message), you grant us a limited license to display and process it to operate the service.",
    ],
  },
  {
    title: "Disclaimers and liability",
    body: [
      "Ameel AI is provided on an \"as is\" basis. To the fullest extent permitted by law, we disclaim warranties of any kind and are not liable for indirect, incidental, or consequential damages arising from your use of the site or third-party opportunities.",
    ],
  },
  {
    title: "Changes to these terms",
    body: [
      "We may update these Terms from time to time. Continued use of the site after changes take effect means you accept the updated Terms.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
      <header className="flex flex-col gap-4 border-b border-white/10 pb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
          Legal
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Terms of Service
        </h1>
        <p className="max-w-3xl text-lg leading-relaxed text-slate-400">
          These Terms of Service govern your access to and use of Ameel AI. By
          using our website, you agree to these terms.
        </p>
        <p className="text-sm text-slate-500">Last updated: March 20, 2026</p>
      </header>

      <div className="space-y-8">
        {sections.map((section) => (
          <section key={section.title} className="space-y-3">
            <h2 className="text-2xl font-bold text-slate-100">{section.title}</h2>
            <ul className="list-disc space-y-2 pl-5 text-slate-300">
              {section.body.map((item) => (
                <li key={item} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="space-y-3">
          <h2 className="text-2xl font-bold text-slate-100">Contact</h2>
          <p className="leading-relaxed text-slate-300">
            Questions about these Terms? Contact us at{" "}
            <a
              href="mailto:contact@ameelai.com"
              className="font-semibold text-blue-400 hover:text-blue-300"
            >
              contact@ameelai.com
            </a>{" "}
            or visit our{" "}
            <Link href="/contact" className="font-semibold text-blue-400 hover:text-blue-300">
              contact page
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
