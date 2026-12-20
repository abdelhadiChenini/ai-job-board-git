import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Read how Ameel AI collects, uses, and protects your information when you use our website and services.",
  alternates: { canonical: "/privacy" },
};

const sections = [
  {
    title: "Information we collect",
    body: [
      "Information you provide directly, such as your name, email address, profile details, and messages you send to us.",
      "Account and usage information, such as saved opportunities, application activity, and preferences you choose on Ameel AI.",
      "Technical data like browser type, device information, and approximate location collected through cookies and similar technologies to operate and improve the site.",
    ],
  },
  {
    title: "How we use your information",
    body: [
      "To operate Ameel AI, including creating accounts, showing relevant opportunities, and enabling features like saved jobs and alerts.",
      "To communicate with you about your account, support requests, and important service updates.",
      "To improve our listings, safety, and user experience, and to understand how the site is used in aggregate.",
    ],
  },
  {
    title: "Cookies and advertising",
    body: [
      "We use cookies to keep the site working, remember preferences, and measure performance.",
      "We may display ads served by Google and other partners. Google, as a third-party vendor, uses cookies (including the DART cookie) to serve ads based on visits to this and other websites. You can opt out of personalized advertising by visiting Google Ads Settings.",
    ],
  },
  {
    title: "Sharing of information",
    body: [
      "We do not sell your personal information. We may share limited data with trusted service providers who help us run Ameel AI (such as hosting, analytics, and email delivery), under appropriate safeguards.",
      "When you choose to apply for an opportunity, you may be directed to a third-party platform with its own privacy practices.",
    ],
  },
  {
    title: "Data retention and security",
    body: [
      "We keep personal information only as long as needed to provide our services and meet legal obligations. We use reasonable technical and organizational measures to protect your data.",
    ],
  },
  {
    title: "Your choices",
    body: [
      "You can access or update your profile information from your account, and you may request deletion of your account by contacting us. You can also control cookies through your browser settings.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
      <header className="flex flex-col gap-4 border-b border-white/10 pb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
          Legal
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Privacy Policy
        </h1>
        <p className="max-w-3xl text-lg leading-relaxed text-slate-400">
          This Privacy Policy explains how Ameel AI (&quot;we&quot;, &quot;us&quot;) collects,
          uses, and protects information when you visit ameelai.com or use our
          services.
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
            If you have questions about this Privacy Policy or your data, contact
            us at{" "}
            <a
              href="mailto:contact@ameelai.com"
              className="font-semibold text-blue-400 hover:text-blue-300"
            >
              contact@ameelai.com
            </a>
            . You can also reach us through our{" "}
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
