import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateCompleteness } from "@/lib/completeness";
import DashboardSidebar from "./DashboardSidebar";
import SafeImage from "@/components/SafeImage";
import ProfileAvailability from "./ProfileAvailability";
import RecommendedForYou from "./RecommendedForYou";
import Activity from "./Activity";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login?callbackUrl=/dashboard");
  }

  let profile: Awaited<
    ReturnType<typeof prisma.expertProfile.findUnique>
  > | null = null;

  if (session.user.id) {
    try {
      profile = await prisma.expertProfile.findUnique({
        where: { userId: session.user.id },
      });
    } catch (error) {
      console.error("Failed to load expert profile:", error);
      profile = {
        id: "",
        fullName: session.user.email ?? "Expert",
        profilePicture: null,
        headline: null,
        country: null,
        skills: [],
        isPublic: false,
        verificationStatus: "PENDING",
        bio: null,
        stateRegion: null,
        areasOfExpertise: null,
        languages: null,
        yearsOfExperience: null,
        availability: null,
        workPreference: null,
        hourlyRate: null,
        education: null,
        certifications: null,
        linkedin: null,
        xUrl: null,
        github: null,
        youtube: null,
        website: null,
        linkedInUrl: null,
        twitterUrl: null,
        githubUrl: null,
        websiteUrl: null,
        phoneNumber: null,
        showEmail: false,
        showPhone: false,
        emailUpdates: true,
        userId: session.user.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }
  }

  const fullName = profile?.fullName ?? session.user.email ?? "Expert";
  const headline = profile?.headline ?? "";
  const country = profile?.country ?? "";
  const skills = Array.isArray(profile?.skills)
    ? (profile.skills as string[])
    : [];
  const photo = profile?.profilePicture ?? null;

  const completeness = calculateCompleteness(profile);

  const verified = profile?.verificationStatus === "APPROVED";
  const publicProfileUrl = profile ? `/experts/${profile.id}` : null;

  const activitySelect = {
    id: true,
    slug: true,
    title: true,
    aiLabName: true,
    affiliateUrl: true,
    platform: {
      select: { name: true, logoUrl: true },
    },
  } as const;

  const [savedRows, appliedRows, badges, languages, recentAttempts] = await Promise.all([
    prisma.savedOpportunity.findMany({
      where: { userId: session.user.id },
      select: {
        createdAt: true,
        opportunity: { select: activitySelect },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.appliedOpportunity.findMany({
      where: { userId: session.user.id },
      select: {
        createdAt: true,
        opportunity: { select: activitySelect },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.verificationBadge.findMany({
      where: { userId: session.user.id },
      orderBy: { issuedAt: "desc" },
    }),
    prisma.expertLanguage.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "asc" },
      select: { language: true, dialect: true, proficiency: true },
    }),
    prisma.assessmentAttempt.findMany({
      where: { userId: session.user.id, status: { in: ["FLAGGED", "APPEALED"] } },
      select: { status: true },
      take: 1,
    }),
  ]);

  const topVetted = badges.some((badge) => badge.topVetted || badge.score >= 90);
  const verificationLabel =
    badges.length > 0
      ? "Assessment Verified"
      : recentAttempts.length > 0
        ? "Pending Review"
        : "Unverified";
  const verificationTone =
    badges.length > 0
      ? "bg-emerald-500/15 text-emerald-400"
      : recentAttempts.length > 0
        ? "bg-amber-500/15 text-amber-400"
        : "bg-slate-500/15 text-slate-300";

  const savedJobs = savedRows.map((row) => ({
    ...row.opportunity,
    date: row.createdAt,
  }));

  const appliedJobs = appliedRows.map((row) => ({
    ...row.opportunity,
    date: row.createdAt,
  }));

  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
      <DashboardSidebar />

      <div className="min-w-0 flex-1">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 shadow-xl backdrop-blur-xl sm:p-8">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            {photo ? (
               
              <SafeImage
                src={photo}
                alt={fullName}
                width={64}
                height={64}
                className="h-16 w-16 rounded-full object-cover ring-2 ring-slate-700"
              />
            ) : (
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-xl font-bold text-white">
                {initials || "AI"}
              </span>
            )}
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-100">
                {fullName}
              </h1>
              {headline ? (
                <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-slate-400">
                  {headline}
                </p>
              ) : (
                <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-slate-400">
                  AI Expert
                </p>
              )}
            </div>
          </div>
        </section>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Verification Status
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-3.5 py-1.5 text-sm font-semibold ${verificationTone}`}
              >
                {verificationLabel}
              </span>
              {topVetted && (
                <span className="inline-flex items-center rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-300 ring-1 ring-inset ring-amber-400/40">
                  Top Vetted
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {badges.length} earned badge{badges.length === 1 ? "" : "s"}
              {verified ? " · manual review approved" : ""}
            </p>
            <Link
              href="/dashboard/assessments"
              className="mt-3 inline-flex items-center justify-center rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
            >
              Take an available test
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Profile Completeness
            </p>
            <p className="mt-3 text-4xl font-bold tracking-tight text-slate-100">
              {completeness}%
            </p>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-800 ring-1 ring-white/10">
              <div
                className="h-2 rounded-full bg-blue-600"
                style={{ width: `${completeness}%` }}
              />
            </div>
            {completeness < 100 && (
              <Link
                href="/dashboard/edit"
                className="mt-4 inline-block text-xs font-semibold text-blue-400 transition-colors hover:text-blue-300"
              >
                Complete your profile to unlock more opportunities
              </Link>
            )}
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Public Profile
            </p>
            {publicProfileUrl ? (
              <Link
                href={publicProfileUrl}
                className="mt-3 inline-flex items-center justify-center rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
              >
                View Profile
              </Link>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                Complete and publish your profile to get a public link.
              </p>
            )}
          </div>
        </div>

        <div className="mt-6">
          <ProfileAvailability
            initialProfile={{
              hourlyRate: profile?.hourlyRate ?? "",
              skills,
              bio: profile?.bio ?? "",
              availability: profile?.availability ?? "Not Looking",
              expertLanguages: languages,
            }}
          />
        </div>

        <div className="mt-6">
          <RecommendedForYou skills={skills} />
        </div>

        <div className="mt-6">
          <Activity savedJobs={savedJobs} appliedJobs={appliedJobs} />
        </div>

        <div className="mt-6">
          <section className="rounded-card border border-white/10 bg-slate-800 p-6">
            <h2 className="text-lg font-bold tracking-tight text-white">
              Profile Overview
            </h2>

            {country || skills.length > 0 || languages.length > 0 || badges.length > 0 ? (
              <div className="mt-4 flex flex-col gap-4">
                {country && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Location
                    </p>
                    <p className="mt-1 text-sm text-slate-200">{country}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Skills
                  </p>
                  {skills.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full bg-blue-600/15 px-2.5 py-1 text-xs font-semibold text-blue-400"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-slate-500">
                      No skills added yet.
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Languages &amp; Dialects
                  </p>
                  {languages.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {languages.map((entry) => (
                        <span
                          key={`${entry.language}-${entry.dialect ?? ""}`}
                          className="rounded-full bg-emerald-600/15 px-2.5 py-1 text-xs font-semibold text-emerald-400"
                        >
                          {entry.language}
                          {entry.dialect ? ` (${entry.dialect})` : ""} · {entry.proficiency}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-slate-500">
                      No languages added yet.
                    </p>
                  )}
                </div>
                {badges.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Verification Badges
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {badges.map((badge) => (
                        <span
                          key={badge.id}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300"
                        >
                          ✓ {badge.label}
                          <span className="text-emerald-500/80">{badge.score}</span>
                          {badge.topVetted && <span className="text-amber-300">★</span>}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-400">
                Complete your profile to showcase your location and skills to
                AI labs and platforms.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}