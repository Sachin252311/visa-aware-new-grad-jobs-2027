import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const companiesPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "data",
  "companies.json",
);

test("companies.json is a curated list of public ATS boards with sponsor slugs", async () => {
  const companies = JSON.parse(await readFile(companiesPath, "utf8"));
  assert.ok(companies.length >= 100, `expected at least 100 boards, got ${companies.length}`);
  const slugs = new Set();
  const tokens = new Set();
  for (const company of companies) {
    assert.match(company.name, /\S/);
    assert.match(company.slug, /^[a-z0-9-]+$/);
    assert.ok(["greenhouse", "lever", "ashby"].includes(company.ats));
    assert.match(company.token, /^[A-Za-z0-9_-]+$/);
    assert.equal(slugs.has(company.slug), false);
    const tokenKey = `${company.ats}:${company.token}`;
    assert.equal(tokens.has(tokenKey), false, tokenKey);
    slugs.add(company.slug);
    tokens.add(tokenKey);
  }
});
