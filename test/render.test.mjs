import assert from "node:assert/strict";
import test from "node:test";
import { renderReadme } from "../scripts/lib/render.mjs";

const report = {
  generatedAt: "2026-12-18T21:20:00.000Z",
  companyCount: 2,
  filteredOutCount: 3,
  unscreenedCount: 0,
  skippedBoards: [],
  newGrad: [
    {
      company: "Stripe",
      slug: "stripe",
      sponsorUrl: "https://vistarapath.com/sponsors/stripe",
      title: "Software Engineer, New Grad",
      url: "https://stripe.com/jobs/search?gh_jid=1",
      location: "New York, NY",
      category: "new_grad",
      updated: "2026-12-15",
    },
  ],
  internships: [
    {
      company: "Waymo",
      slug: "waymo",
      sponsorUrl: "https://vistarapath.com/sponsors/waymo",
      title: "Software Engineer Intern | Perception",
      url: "https://boards.greenhouse.io/waymo/jobs/2",
      location: "Mountain View, CA",
      category: "internship",
      updated: "2026-12-10",
    },
  ],
};

test("readme counts match the roles and links to Vistara Path", () => {
  const readme = renderReadme(report);
  assert.match(readme, /^# Vistara Path Daily Visa-Aware New Grad & Internship Jobs/m);
  assert.match(readme, /2\*\* employer boards scanned/);
  assert.match(readme, /\*\*2\*\* live roles listed \(\*\*1\*\* new grad \/ entry-level, \*\*1\*\* internships\)/);
  assert.match(readme, /\*\*3\*\* matching roles were filtered out/);
  assert.match(readme, /https:\/\/vistarapath\.com\)/);
  assert.match(readme, /https:\/\/vistarapath\.com\/sponsors\)/);
  assert.match(readme, /\[Stripe\]\(https:\/\/vistarapath\.com\/sponsors\/stripe\)/);
  assert.match(readme, /\[Software Engineer, New Grad\]\(https:\/\/stripe\.com\/jobs\/search\?gh_jid=1\)/);
  assert.match(readme, /\[H-1B history\]\(https:\/\/vistarapath\.com\/sponsors\/waymo\)/);
  assert.match(readme, /not a guarantee of sponsorship/);
  assert.match(readme, /\[MIT License\]\(LICENSE\)/);
  assert.match(readme, /Copyright 2026 Vistara Path/);
  assert.equal(readme.includes("Marist"), false);
  assert.equal(readme.includes("Sachin"), false);
  const rows = readme.split("\n").filter((line) => line.startsWith("| ["));
  assert.equal(rows.length, 2);
  assert.match(rows[1], /Software Engineer Intern \\| Perception/);
});

test("readme mentions skipped boards and unscreened roles only when they exist", () => {
  const readme = renderReadme({
    ...report,
    newGrad: [],
    internships: [],
    filteredOutCount: 0,
    unscreenedCount: 2,
    skippedBoards: [{ name: "Example", slug: "example", reason: "timeout" }],
  });
  assert.match(readme, /Example/);
  assert.match(readme, /\*\*2\*\* matching roles were left off/);
  assert.match(readme, /_No live U\.S\. roles in this category today\._/);
});
