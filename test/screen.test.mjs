import assert from "node:assert/strict";
import test from "node:test";
import { classifyTitle, findBlockers, usLocationDisplay } from "../scripts/lib/screen.mjs";

test("classifies internships and keeps functional manager intern titles", () => {
  assert.equal(classifyTitle("Software Engineer Intern"), "internship");
  assert.equal(classifyTitle("Data Analyst, Intern"), "internship");
  assert.equal(classifyTitle("Product Manager Intern"), "internship");
  assert.equal(classifyTitle("Software Engineer, Internship - 2027"), "internship");
  assert.equal(classifyTitle("Electrical Engineering Co-Op"), "internship");
  assert.equal(classifyTitle("Backend Software Engineering Intern 2027"), "internship");
});

test("does not treat internal, international, or staff intern programs as internships", () => {
  assert.equal(classifyTitle("Product Designer, Internal Tools"), null);
  assert.equal(classifyTitle("International Employee Relations Lead"), null);
  assert.equal(classifyTitle("Backend Engineer, Internationalisation"), null);
  assert.equal(classifyTitle("Internship Program Manager"), null);
  assert.equal(classifyTitle("Campus Recruiter"), null);
  assert.equal(classifyTitle("High School Internship, Software Engineering"), null);
  assert.equal(classifyTitle("2027 Talent Community Interest Form"), null);
});

test("classifies new grad and early-career titles and drops senior roles", () => {
  assert.equal(classifyTitle("Software Engineer, New Grad"), "new_grad");
  assert.equal(classifyTitle("Software Engineer, Early Career (AI)"), "new_grad");
  assert.equal(classifyTitle("Entry-Level Production Technician"), "new_grad");
  assert.equal(classifyTitle("Junior Quantitative Researcher"), "new_grad");
  assert.equal(classifyTitle("Software Engineer I"), "new_grad");
  assert.equal(classifyTitle("University Graduate 2027"), "new_grad");
  assert.equal(classifyTitle("Sales Development Representative - Summer 2027 Graduates"), "new_grad");
  assert.equal(classifyTitle("Cybersecurity Software Engineer - New Grad (2027)"), "new_grad");
  assert.equal(classifyTitle("Associate Software Engineer"), "new_grad");
  assert.equal(classifyTitle("Software Engineer II"), null);
  assert.equal(classifyTitle("Software Engineer"), null);
  assert.equal(classifyTitle("Senior Software Engineer"), null);
  assert.equal(classifyTitle("Staff Software Engineer"), null);
  assert.equal(classifyTitle("Engineering Manager"), null);
  assert.equal(classifyTitle("Junior Sales and Account Manager"), null);
  assert.equal(classifyTitle("Director of Engineering"), null);
  assert.equal(classifyTitle("Senior Software Engineer Intern"), null);
  assert.equal(classifyTitle("Technical Lead"), null);
});

test("keeps U.S. locations and drops roles that are only outside the U.S.", () => {
  assert.equal(usLocationDisplay("San Francisco, CA"), "San Francisco, CA");
  assert.equal(usLocationDisplay("Long Beach, California, United States"), "Long Beach, California, United States");
  assert.equal(usLocationDisplay("CA - San Francisco"), "CA - San Francisco");
  assert.equal(usLocationDisplay("Remote - US"), "Remote - US");
  assert.equal(usLocationDisplay("Remote, United States"), "Remote, United States");
  assert.equal(usLocationDisplay("New York, Seattle, South San Francisco HQ"), "New York, Seattle, South San Francisco HQ");
  assert.equal(usLocationDisplay("Paris, TX"), "Paris, TX");
  assert.equal(usLocationDisplay("Dublin, OH"), "Dublin, OH");
  assert.equal(usLocationDisplay("New Mexico"), "New Mexico");
  assert.equal(usLocationDisplay("Cambridge, MA"), "Cambridge, MA");
  assert.equal(usLocationDisplay("London; New York, NY"), "New York, NY");
  assert.equal(usLocationDisplay("London, United Kingdom"), null);
  assert.equal(usLocationDisplay("Cambridge, United Kingdom"), null);
  assert.equal(usLocationDisplay("Paris, France"), null);
  assert.equal(usLocationDisplay("Toronto, Canada"), null);
  assert.equal(usLocationDisplay("Mexico City"), null);
  assert.equal(usLocationDisplay("Bengaluru"), null);
  assert.equal(usLocationDisplay("Remote"), null);
  assert.equal(usLocationDisplay("Washington, United Kingdom"), null);
  assert.equal(usLocationDisplay(""), null);
  assert.equal(usLocationDisplay("Fins Only-DE-Munich-MSO"), null);
  assert.equal(usLocationDisplay("DE-Berlin-Trion Building"), null);
  assert.equal(usLocationDisplay("CA-Ontario-Toronto"), null);
  assert.equal(usLocationDisplay("Toronto, ON, CA"), null);
  assert.equal(usLocationDisplay("UT - Cottonwood Heights"), "UT - Cottonwood Heights");
  assert.equal(
    usLocationDisplay("Sunnyvale; Sunnyvale, California, United States"),
    "Sunnyvale, California, United States",
  );
  assert.equal(
    usLocationDisplay("US-CA-Menlo Park; Menlo Park, California, United States"),
    "Menlo Park, California, United States",
  );
});

test("does not treat associate product titles as new grad", () => {
  assert.equal(classifyTitle("Associate Product Design"), null);
  assert.equal(classifyTitle("Associate Software Engineer"), "new_grad");
});

test("flags explicit sponsorship, citizenship, clearance, and export-control blockers", () => {
  const samples = [
    "We will not sponsor work visas.",
    "The company is unable to sponsor employment visas.",
    "No visa sponsorship is available for this role.",
    "Applicants must already be authorized without sponsorship now or in the future.",
    "You must be authorized to work in the U.S. without sponsorship.",
    "U.S. citizens only.",
    "US citizenship required.",
    "Must be a U.S. citizen.",
    "An active Secret clearance is required.",
    "This role requires a Top Secret clearance.",
    "Applicants need TS/SCI.",
    "<li>This position is subject to ITAR.</li>",
    "Work is controlled under the EAR.",
    "We do not sponsor visas for this position.",
  ];
  for (const sample of samples) {
    const result = findBlockers(sample);
    assert.equal(result.blocked, true, sample);
    assert.ok(result.blockers.length > 0, sample);
  }
});

test("does not flag sponsorship-friendly text, trade secrets, or ordinary words", () => {
  const samples = [
    "Visa sponsorship is available for this role.",
    "We sponsor H-1B visas.",
    "This role is eligible for visa sponsorship.",
    "We welcome candidates who require visa sponsorship.",
    "A background check is required.",
    "We protect trade secrets.",
    "This is an early career role for the coming year.",
    "Security clearance is not required.",
    "We do not sponsor events or hackathons.",
    "The team does not sponsor employee resource groups.",
    "International candidates are encouraged to apply.",
    "Our research team is hiring.",
  ];
  for (const sample of samples) {
    assert.equal(findBlockers(sample).blocked, false, sample);
  }
});

test("scans HTML and does not treat EAR as a substring of ordinary words", () => {
  assert.equal(findBlockers("<p>U.S.&nbsp;citizens only</p>").blocked, true);
  assert.equal(findBlockers("YEAR EARLY research bear hearing Earth").blocked, false);
  assert.equal(findBlockers("Exports are subject to the EAR.").blocked, true);
  const both = findBlockers("Subject to ITAR and the EAR.");
  assert.equal(both.blocked, true);
  assert.ok(both.categories.includes("export_control"));
});
