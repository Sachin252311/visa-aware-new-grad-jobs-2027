/**
 * Fetch live U.S. new-grad and internship roles from public ATS boards,
 * screen posting text, and rewrite README.md plus data/jobs.json.
 *
 * One board that times out or 404s is skipped. The files are left unchanged
 * when every board fails, so a network outage cannot blank the list.
 */

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classifyTitle, findBlockers, usLocationDisplay } from "./lib/screen.mjs";
import { renderReadme } from "./lib/render.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const companiesPath = path.join(root, "data", "companies.json");
const jobsPath = path.join(root, "data", "jobs.json");
const readmePath = path.join(root, "README.md");

const HEADERS = {
  accept: "application/json",
  "user-agent": "visa-aware-new-grad-jobs-2027",
};

const LIST_CONCURRENCY = 8;
const DETAIL_CONCURRENCY = 12;
const REQUEST_TIMEOUT_MS = 20000;

function sponsorUrl(slug) {
  return `https://vistarapath.com/sponsors/${slug}`;
}

function boardUrl(company) {
  if (company.ats === "greenhouse") {
    return `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(company.token)}/jobs?content=true`;
  }
  if (company.ats === "lever") {
    return `https://api.lever.co/v0/postings/${encodeURIComponent(company.token)}?mode=json`;
  }
  if (company.ats === "ashby") {
    return `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(company.token)}`;
  }
  throw new Error(`Unknown ATS "${company.ats}" for ${company.name}`);
}

function greenhouseJobUrl(company, id) {
  return `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(company.token)}/jobs/${encodeURIComponent(id)}`;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mapPool(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  }
  const width = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: width }, () => run()));
  return results;
}

async function fetchJson(url) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, { signal: controller.signal, headers: HEADERS });
      if (response.status === 429 || response.status >= 500) {
        lastError = Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
      } else if (!response.ok) {
        throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
      } else {
        return await response.json();
      }
    } catch (error) {
      if (error.status && error.status < 500 && error.status !== 429) throw error;
      lastError = error;
    } finally {
      clearTimeout(timer);
    }
    await delay(400 * (attempt + 1));
  }
  throw lastError ?? new Error("Request failed");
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

function dateString(value) {
  if (value == null || value === "") return "";
  const numeric = typeof value === "number" ? value : /^\d+$/.test(String(value)) ? Number(value) : null;
  const date = numeric == null ? new Date(value) : new Date(numeric < 1e12 ? numeric * 1000 : numeric);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function joinLocations(parts) {
  return parts
    .map((part) => String(part ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("; ");
}

function greenhouseLocation(job) {
  const primary = job.location?.name ?? "";
  if (usLocationDisplay(primary)) return primary;
  const extras = [];
  for (const office of job.offices ?? []) {
    extras.push(office?.name, office?.location);
  }
  return joinLocations([primary, ...extras]);
}

function ashbyPostal(address) {
  const postal = address?.postalAddress;
  if (!postal) return "";
  return [postal.addressLocality, postal.addressRegion, postal.addressCountry].filter(Boolean).join(", ");
}

function ashbyLocation(job) {
  const parts = [job.location, ashbyPostal(job.address)];
  for (const secondary of job.secondaryLocations ?? []) {
    parts.push(secondary?.location, ashbyPostal(secondary?.address));
  }
  return joinLocations(parts);
}

function leverLocation(job) {
  const location = job.categories?.location ?? "";
  const country = String(job.country ?? "").toUpperCase();
  if (country === "US" || country === "USA") {
    return location ? `${location}, United States` : "United States";
  }
  if (Array.isArray(job.categories?.allLocations) && job.categories.allLocations.length > 0) {
    return joinLocations(job.categories.allLocations);
  }
  return location;
}

function leverText(job) {
  const parts = [];
  if (job.descriptionPlain) parts.push(job.descriptionPlain);
  else if (job.description) parts.push(job.description);
  for (const list of job.lists ?? []) {
    parts.push(list?.text || "", list?.content || "");
  }
  return parts.join("\n");
}

function makeRole(company, fields) {
  const location = usLocationDisplay(fields.location);
  const category = classifyTitle(fields.title);
  const url = safeHttpUrl(fields.url);
  if (!location || !category || !url) return null;
  return {
    company: company.name,
    slug: company.slug,
    sponsorUrl: sponsorUrl(company.slug),
    title: String(fields.title).replace(/\s+/g, " ").trim(),
    url,
    location,
    category,
    updated: dateString(fields.updated),
    ats: company.ats,
    sourceId: String(fields.id ?? ""),
    text: fields.text ?? null,
  };
}

function rolesFromBoard(company, payload) {
  if (company.ats === "greenhouse") {
    const jobs = Array.isArray(payload?.jobs) ? payload.jobs : null;
    if (!jobs) throw new Error("Greenhouse payload did not include jobs");
    return jobs
      .map((job) =>
        makeRole(company, {
          id: job.id,
          title: job.title,
          url: job.absolute_url,
          location: greenhouseLocation(job),
          updated: job.updated_at || job.first_published,
          text: job.content || null,
        }),
      )
      .filter(Boolean);
  }

  if (company.ats === "lever") {
    const jobs = Array.isArray(payload) ? payload : null;
    if (!jobs) throw new Error("Lever payload was not a list");
    return jobs
      .map((job) =>
        makeRole(company, {
          id: job.id,
          title: job.text,
          url: job.hostedUrl || job.applyUrl,
          location: leverLocation(job),
          updated: job.createdAt,
          text: leverText(job),
        }),
      )
      .filter(Boolean);
  }

  const jobs = Array.isArray(payload?.jobs) ? payload.jobs : null;
  if (!jobs) throw new Error("Ashby payload did not include jobs");
  return jobs
    .map((job) =>
      makeRole(company, {
        id: job.id,
        title: job.title,
        url: job.jobUrl || job.applyUrl,
        location: ashbyLocation(job),
        updated: job.publishedAt,
        text: job.descriptionPlain || job.descriptionHtml || "",
      }),
    )
    .filter(Boolean);
}

async function loadCompanies() {
  const raw = await readFile(companiesPath, "utf8");
  const companies = JSON.parse(raw);
  if (!Array.isArray(companies) || companies.length === 0) {
    throw new Error("data/companies.json must be a non-empty array");
  }
  const slugs = new Set();
  for (const company of companies) {
    if (!company?.name || !/^[a-z0-9-]+$/.test(company.slug ?? "")) {
      throw new Error(`Invalid company entry: ${JSON.stringify(company)}`);
    }
    if (!["greenhouse", "lever", "ashby"].includes(company.ats) || !company.token) {
      throw new Error(`Invalid ATS for ${company.name}`);
    }
    if (slugs.has(company.slug)) throw new Error(`Duplicate slug ${company.slug}`);
    slugs.add(company.slug);
  }
  return companies;
}

function dedupe(roles) {
  const byKey = new Map();
  for (const role of roles) {
    const key = `${role.slug}|${role.title.toLowerCase()}|${role.location.toLowerCase()}|${role.category}`;
    const existing = byKey.get(key);
    if (!existing || (role.updated || "") > (existing.updated || "")) byKey.set(key, role);
  }
  return [...byKey.values()];
}

function publicRole(role, extra = {}) {
  return {
    company: role.company,
    slug: role.slug,
    sponsorUrl: role.sponsorUrl,
    title: role.title,
    url: role.url,
    location: role.location,
    category: role.category,
    updated: role.updated,
    ats: role.ats,
    ...extra,
  };
}

async function main() {
  const started = Date.now();
  const companies = await loadCompanies();
  const generatedAt = new Date().toISOString();
  const skippedBoards = [];
  const listed = [];
  const filtered = [];
  let unscreenedCount = 0;

  const boards = await mapPool(companies, LIST_CONCURRENCY, async (company) => {
    try {
      const payload = await fetchJson(boardUrl(company));
      const roles = rolesFromBoard(company, payload);
      console.log(`${company.name}: ${roles.length} U.S. early-career roles on the board`);
      return { company, roles };
    } catch (error) {
      const reason = error.name === "AbortError" ? "timeout" : error.message;
      console.warn(`Skipped ${company.name}: ${reason}`);
      skippedBoards.push({ name: company.name, slug: company.slug, reason });
      return { company, roles: [] };
    }
  });

  const needsDetail = [];
  for (const board of boards) {
    if (!board) continue;
    for (const role of board.roles) {
      const titleScreen = findBlockers(role.title);
      if (titleScreen.blocked) {
        filtered.push(publicRole(role, { postingCheck: "blocker_in_posting", blockers: titleScreen.blockers }));
        continue;
      }
      if (role.text && String(role.text).trim()) {
        const screen = findBlockers(`${role.title}\n${role.text}`);
        if (screen.blocked) {
          filtered.push(publicRole(role, { postingCheck: "blocker_in_posting", blockers: screen.blockers }));
        } else {
          listed.push(publicRole(role, { postingCheck: "no_blocker_in_posting" }));
        }
      } else if (role.ats === "greenhouse") {
        needsDetail.push(role);
      } else {
        unscreenedCount += 1;
      }
    }
  }

  await mapPool(needsDetail, DETAIL_CONCURRENCY, async (role) => {
    const company = companies.find((item) => item.slug === role.slug);
    try {
      const detail = await fetchJson(greenhouseJobUrl(company, role.sourceId));
      const content = detail?.content || "";
      if (!String(content).trim()) {
        unscreenedCount += 1;
        return;
      }
      const screen = findBlockers(`${role.title}\n${content}`);
      if (screen.blocked) {
        filtered.push(publicRole(role, { postingCheck: "blocker_in_posting", blockers: screen.blockers }));
      } else {
        listed.push(publicRole(role, { postingCheck: "no_blocker_in_posting" }));
      }
    } catch (error) {
      const reason = error.name === "AbortError" ? "timeout" : error.message;
      console.warn(`Unscreened ${role.company} / ${role.title}: ${reason}`);
      unscreenedCount += 1;
    }
  });

  if (skippedBoards.length === companies.length) {
    console.error("Every board failed. Leaving README.md and data/jobs.json unchanged.");
    process.exitCode = 1;
    return;
  }

  const listedRoles = dedupe(listed);
  const filteredRoles = dedupe(filtered);
  const newGrad = listedRoles.filter((role) => role.category === "new_grad");
  const internships = listedRoles.filter((role) => role.category === "internship");

  const report = {
    generatedAt,
    companyCount: companies.length,
    newGrad,
    internships,
    filteredOutCount: filteredRoles.length,
    unscreenedCount,
    skippedBoards,
  };

  const jobs = {
    generatedAt,
    companyCount: companies.length,
    listedCount: listedRoles.length,
    newGradCount: newGrad.length,
    internshipCount: internships.length,
    filteredOutCount: filteredRoles.length,
    unscreenedCount,
    skippedBoards,
    roles: listedRoles,
    filteredOut: filteredRoles,
  };

  await writeFile(jobsPath, `${JSON.stringify(jobs, null, 2)}\n`);
  await writeFile(readmePath, renderReadme(report));

  const elapsedSeconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    `Wrote ${listedRoles.length} roles (${newGrad.length} new grad, ${internships.length} internships). Filtered out ${filteredRoles.length}. Unscreened ${unscreenedCount}. Skipped boards ${skippedBoards.length}. Runtime ${elapsedSeconds}s.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
