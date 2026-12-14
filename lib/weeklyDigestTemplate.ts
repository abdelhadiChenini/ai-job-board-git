import type { WeeklyDigestOpportunity } from "@/lib/weeklyDigest";

/**
 * Inline-CSS HTML + plain-text version of the weekly opportunity digest.
 *
 * Email clients do not load external stylesheets reliably, so every rule that
 * matters lives on the element itself. The layout uses presentation tables
 * rather than flex/grid because Outlook's renderer does not support them.
 */

const SITE_URL = "https://ameelai.com";
const PROFILE_URL = `${SITE_URL}/dashboard/edit`;
const BRAND = "Ameel AI";
const BRAND_LOGO_URL =
  "https://res.cloudinary.com/db3tn33x3/image/upload/v1790600936/backfill/site-assets/clbhhzkx3dnrrjfkvo7x.png";

export type WeeklyDigestEmailInput = {
  firstName: string;
  jobs: WeeklyDigestOpportunity[];
  isFallback: boolean;
  unsubscribeUrl: string;
};

export type WeeklyDigestEmail = {
  subject: string;
  html: string;
  text: string;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
};

function decodeEntities(value: string): string {
  return value.replace(
    /&(#x?[0-9a-f]+|[a-z][a-z0-9]+);/gi,
    (match, code: string) => {
      const key = code.toLowerCase();

      if (key === "#39") return "'";

      if (key.startsWith("#x")) {
        const parsed = Number.parseInt(key.slice(2), 16);
        return Number.isFinite(parsed) ? String.fromCodePoint(parsed) : match;
      }

      if (key.startsWith("#")) {
        const parsed = Number.parseInt(key.slice(1), 10);
        return Number.isFinite(parsed) ? String.fromCodePoint(parsed) : match;
      }

      return NAMED_ENTITIES[key] ?? match;
    },
  );
}

/**
 * Turns a mixed HTML/Markdown description into one clean sentence.
 *
 * Every tag and block marker is replaced with a space (not deleted) so words on
 * either side of `<p>`, `</li>` or `##` never fuse into a single token. The
 * result is then collapsed, decoded and cut on a word boundary.
 */
export function toDigestSnippet(
  description: string | null | undefined,
  maxLength = 160,
): string {
  let text = (description ?? "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s*/gm, " ")
    .replace(/^\s{0,3}>\s?/gm, " ")
    .replace(/`{1,3}/g, " ")
    .replace(/[*_~]{1,3}/g, "")
    .replace(/^\s*[-+*]\s+/gm, " ")
    .replace(/\r?\n/g, " ");

  text = decodeEntities(text).replace(/\s+/g, " ").trim();

  if (text.length <= maxLength) {
    return text;
  }

  const truncated = text.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(" ");
  const cut =
    lastSpace > maxLength * 0.6 ? truncated.slice(0, lastSpace) : truncated;

  return `${cut.trim().replace(/[,.;:!?-]+$/, "")}…`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * A display name is safe to greet only when it does not look like an account
 * handle. The sender-side helper already handles this, but the template keeps
 * its own guard so a raw username can never leak into an email greeting.
 */
function greetingName(value: string | null | undefined): string {
  const trimmed = value?.trim();
  if (!trimmed || /[@\d_]/.test(trimmed)) {
    return "there";
  }
  return trimmed;
}

function formatPay(job: WeeklyDigestOpportunity): string {
  const currency = (job.currency || "USD").toUpperCase();
  const symbols: Record<string, string> = {
    USD: "$",
    EUR: "€",
    GBP: "£",
    CAD: "CA$",
    AUD: "A$",
    INR: "₹",
  };
  const symbol = symbols[currency] ?? "";
  const amount = (value: number) =>
    symbol
      ? `${symbol}${value.toLocaleString("en-US")} ${currency}`
      : `${value.toLocaleString("en-US")} ${currency}`;

  if (job.salaryMin !== null && job.salaryMax !== null) {
    return `${amount(job.salaryMin)} – ${amount(job.salaryMax)}`;
  }
  if (job.salaryMin !== null) {
    return `From ${amount(job.salaryMin)}`;
  }
  if (job.salaryMax !== null) {
    return `Up to ${amount(job.salaryMax)}`;
  }
  return "Rate on request";
}

function formatLocation(job: WeeklyDigestOpportunity): string {
  return job.region?.trim() || job.jobLocationType?.trim() || "Remote · Global";
}

function formatWorkType(job: WeeklyDigestOpportunity): string {
  return job.jobLocationType?.trim() || "Remote";
}

function companyName(job: WeeklyDigestOpportunity): string {
  return job.platform.name?.trim() || job.aiLabName?.trim() || BRAND;
}

function companyInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function jobUrl(job: WeeklyDigestOpportunity): string {
  const slug = job.slug ? encodeURIComponent(job.slug) : "";
  const path = slug ? `/opportunities/${slug}` : "/opportunities";
  return `${SITE_URL}${path}?utm_source=weekly_digest&utm_medium=email`;
}

function renderLogo(job: WeeklyDigestOpportunity): string {
  const name = companyName(job);

  if (job.platform.logoUrl) {
    return `<img src="${escapeHtml(
      job.platform.logoUrl,
    )}" alt="${escapeHtml(
      name,
    )} logo" width="40" height="40" style="display:block;width:40px;height:40px;border-radius:10px;object-fit:contain;background-color:#f8fafc;border:1px solid #e2e8f0;" />`;
  }

  return `<span style="display:inline-block;width:40px;height:40px;line-height:40px;text-align:center;border-radius:10px;background-color:#eff6ff;color:#2563eb;font-size:14px;font-weight:700;">${escapeHtml(
    companyInitials(name),
  )}</span>`;
}

function renderJobCard(job: WeeklyDigestOpportunity): string {
  const name = companyName(job);
  const url = jobUrl(job);
  const snippet = toDigestSnippet(job.description);

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;border-collapse:separate;border-spacing:0;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
  <tr>
    <td style="padding:22px 24px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td width="40" style="width:40px;vertical-align:middle;">${renderLogo(
            job,
          )}</td>
          <td style="padding-left:12px;vertical-align:middle;">
            <p style="margin:0;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#64748b;">${escapeHtml(
              name,
            )}</p>
          </td>
        </tr>
      </table>

      <h2 style="margin:16px 0 0;font-size:19px;line-height:1.35;font-weight:700;color:#0f172a;">${escapeHtml(
        job.title,
      )}</h2>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 0;border-collapse:collapse;">
        <tr>
          <td width="33.33%" style="padding:0 8px 0 0;vertical-align:top;">
            <p style="margin:0 0 3px;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#94a3b8;">Pay</p>
            <p style="margin:0;font-size:13px;line-height:1.4;font-weight:600;color:#334155;">${escapeHtml(
              formatPay(job),
            )}</p>
          </td>
          <td width="33.33%" style="padding:0 8px;vertical-align:top;">
            <p style="margin:0 0 3px;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#94a3b8;">Location</p>
            <p style="margin:0;font-size:13px;line-height:1.4;font-weight:600;color:#334155;">${escapeHtml(
              formatLocation(job),
            )}</p>
          </td>
          <td width="33.33%" style="padding:0 0 0 8px;vertical-align:top;">
            <p style="margin:0 0 3px;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#94a3b8;">Work Type</p>
            <p style="margin:0;font-size:13px;line-height:1.4;font-weight:600;color:#334155;">${escapeHtml(
              formatWorkType(job),
            )}</p>
          </td>
        </tr>
      </table>

      <p style="margin:16px 0 0;font-size:14px;line-height:1.6;color:#475569;">${escapeHtml(
        snippet,
      )}</p>

      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0 0;">
        <tr>
          <td style="border-radius:8px;background-color:#2563eb;">
            <a href="${escapeHtml(
              url,
            )}" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:600;line-height:1.2;color:#ffffff;text-decoration:none;border-radius:8px;">View Job &amp; Apply →</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;
}

export function buildWeeklyDigestEmail({
  firstName,
  jobs,
  isFallback,
  unsubscribeUrl,
}: WeeklyDigestEmailInput): WeeklyDigestEmail {
  const safeFirstName = greetingName(firstName);
  const count = jobs.length;

  const intro = isFallback
    ? `We picked ${count} of the newest remote AI ${
        count === 1 ? "opportunity" : "opportunities"
      } for you this week.`
    : `Here are ${count} ${
        count === 1 ? "opportunity" : "opportunities"
      } matched to your location, languages, and expertise this week.`;

  const subject = isFallback
    ? "This week's top remote AI opportunities"
    : "Your weekly Ameel AI opportunity digest";

  const fallbackCallout = isFallback
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;border-collapse:separate;border-spacing:0;background-color:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;">
  <tr>
    <td style="padding:18px 20px;">
      <p style="margin:0 0 6px;font-size:14px;font-weight:700;color:#1e3a8a;">Want matches picked just for you?</p>
      <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#1e40af;">Complete your AI CV profile with your location, languages, and skills, and next week's digest will be tailored to your expertise.</p>
      <a href="${PROFILE_URL}" style="font-size:13px;font-weight:700;color:#2563eb;text-decoration:underline;">Complete your profile →</a>
    </td>
  </tr>
</table>`
    : "";

  const cards = jobs.map(renderJobCard).join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light only" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
            <tr>
              <td style="background-color:#0f172a;padding:32px 32px 28px;">
                <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                  <tr>
                    <td style="vertical-align:middle;">
                      <img src="${BRAND_LOGO_URL}" alt="Ameel AI" width="44" height="44" style="display:block;width:44px;height:44px;border-radius:10px;object-fit:contain;" />
                    </td>
                    <td style="padding-left:14px;vertical-align:middle;">
                      <p style="margin:0;font-size:21px;font-weight:700;letter-spacing:-0.02em;color:#ffffff;">${BRAND}</p>
                      <p style="margin:6px 0 0;font-size:13px;letter-spacing:0.02em;color:#94a3b8;">Curated AI &amp; remote opportunities</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 8px;font-size:18px;font-weight:700;color:#0f172a;">Hi ${escapeHtml(
                  safeFirstName,
                )},</p>
                <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#475569;">${escapeHtml(
                  intro,
                )} Take a look and apply to the ones that fit.</p>

                ${fallbackCallout}

                ${cards}

                <p style="margin:26px 0 0;font-size:14px;line-height:1.6;color:#475569;">Good luck this week,<br />The ${BRAND} team</p>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;">
                <p style="margin:0 0 8px;font-size:12px;line-height:1.6;color:#64748b;">You're receiving this weekly digest because you have an ${BRAND} expert account with digest emails enabled.</p>
                <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                  <a href="${escapeHtml(
                    unsubscribeUrl,
                  )}" style="color:#2563eb;text-decoration:underline;">Unsubscribe from the weekly digest</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const textLines: string[] = [
    `Hi ${safeFirstName},`,
    "",
    intro + " Take a look and apply to the ones that fit.",
    "",
  ];

  if (isFallback) {
    textLines.push(
      "Want matches picked just for you?",
      "Complete your AI CV profile with your location, languages, and skills, and next week's digest will be tailored to your expertise.",
      PROFILE_URL,
      "",
    );
  }

  jobs.forEach((job, index) => {
    const name = companyName(job);
    textLines.push(
      `${index + 1}. ${job.title} — ${name}`,
      `Pay: ${formatPay(job)}`,
      `Location: ${formatLocation(job)}`,
      `Work Type: ${formatWorkType(job)}`,
      toDigestSnippet(job.description),
      `View Job & Apply: ${jobUrl(job)}`,
      "",
    );
  });

  textLines.push(
    `Good luck this week,`,
    `The ${BRAND} team`,
    "",
    "You're receiving this weekly digest because you have an Ameel AI expert account with digest emails enabled.",
    `Unsubscribe: ${unsubscribeUrl}`,
  );

  return {
    subject,
    html,
    text: textLines.join("\n"),
  };
}
