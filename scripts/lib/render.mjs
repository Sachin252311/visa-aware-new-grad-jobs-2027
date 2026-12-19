/**
 * Render the repository README from a fetch report. Counts come only from that report.
 */

const SPONSOR_DIRECTORY = "https://vistarapath.com/sponsors";
const VISTARA_HOME = "https://vistarapath.com";

function zoneParts(date, timeZone, hour12) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12,
    timeZoneName: "short",
  }).formatToParts(date);
}

function part(parts, type) {
  return parts.find((item) => item.type === type)?.value ?? "";
}

export function formatTimestamps(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid timestamp: ${iso}`);
  }
  const utcParts = zoneParts(date, "UTC", false);
  const etParts = zoneParts(date, "America/New_York", true);
  const utc = `${part(utcParts, "month")} ${part(utcParts, "day")}, ${part(utcParts, "year")}, ${part(utcParts, "hour").padStart(2, "0")}:${part(utcParts, "minute")} UTC`;
  const et = `${part(etParts, "month")} ${part(etParts, "day")}, ${part(etParts, "year")}, ${part(etParts, "hour")}:${part(etParts, "minute")} ${part(etParts, "dayPeriod")} ${part(etParts, "timeZoneName")}`;
  return { utc, et };
}

function escapeCell(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/</g, "&lt;")
    .trim();
}

function link(text, url) {
  const safe = safeHttpUrl(url);
  if (!safe) return escapeCell(text);
  return `[${escapeCell(text)}](${safe})`;
}

function safeHttpUrl(url) {
  try {
    const parsed = new URL(String(url));
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function displayLocation(location) {
  const clean = String(location ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= 90) return clean;
  const shortened = clean.slice(0, 87).replace(/[,;]\s*[^,;]*$/, "");
  return `${shortened || clean.slice(0, 87)}...`;
}

function table(roles) {
  if (roles.length === 0) {
    return "_No live U.S. roles in this category today._\n";
  }
  const lines = [
    "| Company | Role | Location | Sponsor History | Updated |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const role of roles) {
    const sponsor = role.sponsorUrl || `${SPONSOR_DIRECTORY}/${role.slug}`;
    lines.push(
      `| ${link(role.company, sponsor)} | ${link(role.title, role.url)} | ${escapeCell(displayLocation(role.location))} | ${link("H-1B history", sponsor)} | ${escapeCell(role.updated || "—")} |`,
    );
  }
  return `${lines.join("\n")}\n`;
}

function sorted(roles) {
  return roles.slice().sort((a, b) => {
    const company = a.company.localeCompare(b.company, "en", { sensitivity: "base" });
    if (company !== 0) return company;
    return a.title.localeCompare(b.title, "en", { sensitivity: "base" });
  });
}

export function renderReadme(report) {
  const { utc, et } = formatTimestamps(report.generatedAt);
  const newGrad = sorted(report.newGrad ?? []);
  const internships = sorted(report.internships ?? []);
  const listed = newGrad.length + internships.length;
  const filtered = report.filteredOutCount ?? 0;
  const scanned = report.companyCount ?? 0;
  const skipped = report.skippedBoards ?? [];
  const unscreened = report.unscreenedCount ?? 0;

  const lines = [
    "# Vistara Path Daily Visa-Aware New Grad & Internship Jobs",
    "",
    "Live U.S. new grad, early-career, and internship roles from public Greenhouse, Lever, and Ashby job boards. Every posting is read for citizenship, security-clearance, export-control, and no-sponsorship language, and every company links to its H-1B sponsor history.",
    "",
    `**Last updated:** ${et} (${utc})`,
    "",
    `**${scanned}** employer boards scanned. **${listed}** live roles listed (**${newGrad.length}** new grad / entry-level, **${internships.length}** internships). **${filtered}** matching roles were filtered out because the posting text included citizenship, clearance, export-control, or no-sponsorship language.`,
    "",
    `> [Vistara Path](${VISTARA_HOME}) is a free visa-aware job search for international students. Look up historical H-1B filings in the [5,000+ H-1B Sponsor Directory](${SPONSOR_DIRECTORY}) before you apply.`,
    "",
  ];

  if (skipped.length > 0) {
    const names = skipped.map((board) => board.name).join(", ");
    lines.push(
      `Boards unreachable this run were skipped and were not treated as empty: ${names}.`,
      "",
    );
  }
  if (unscreened > 0) {
    lines.push(
      `**${unscreened}** matching roles were left off the list because the job description could not be read, so they were not screened.`,
      "",
    );
  }

  lines.push(
    "## New Grad / Entry-Level Roles",
    "",
    table(newGrad),
    "## Internships",
    "",
    table(internships),
    "## Disclaimer",
    "",
    "Posting-language checks and historical DOL H-1B filings are factual signals, not a guarantee of sponsorship. Employers change policy, and a posting with no blocker phrase can still be unwilling to sponsor. Always confirm work authorization and visa sponsorship with the employer before you apply.",
    "",
    "## How this list is built",
    "",
    "Roles are fetched from each employer's public, unauthenticated ATS JSON API:",
    "",
    "- Greenhouse: `https://boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true`",
    "- Lever: `https://api.lever.co/v0/postings/{slug}?mode=json`",
    "- Ashby: `https://api.ashbyhq.com/posting-api/job-board/{slug}`",
    "",
    "A role is listed only when the title is an internship, co-op, new grad, early-career, university, or other entry-level role, the location is in the United States, and the title is not senior, staff, director, or manager. An internship such as Product Manager Intern stays, because the internship is the role. Descriptions are scanned for explicit no-sponsorship, citizenship, clearance, and export-control phrases. Roles with those phrases are left out of the tables and counted above. One board that times out or returns an error is skipped for that run so it does not erase the rest of the list.",
    "",
    "Company names are the brands students apply to. Sponsor History links open the matching employer page on Vistara Path, using the legal entity that appears in DOL H-1B filings.",
    "",
    "The date on each row is the posting's last updated or published date from the ATS, when the board provides one.",
    "",
    "This repository updates itself daily at 13:00 UTC (8:00 AM Eastern Standard Time, 9:00 AM Eastern Daylight Time) via GitHub Actions. To refresh locally on Node.js 22, run `node scripts/update_jobs.mjs`.",
    "",
    "## License",
    "",
    "This project is open source under the [MIT License](LICENSE). Copyright 2026 Vistara Path.",
    "",
  );

  return lines.join("\n");
}
