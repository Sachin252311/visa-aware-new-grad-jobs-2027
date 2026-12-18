/**
 * Title classification, U.S. location checks, and posting-language screening.
 * Pure functions so the daily fetcher and the unit tests share one implementation.
 */

const WHITESPACE = /\s+/g;

const NOT_A_ROLE =
  /\b(interest forms?|talent community|talent network|expressions? of interest|general consideration|future opportunities|job application|alumni)\b/i;
const HIGH_SCHOOL = /\bhigh school\b/i;
const RECRUITER = /\b(recruiters?|recruiting|sourcers?|talent acquisition)\b/i;
const EVENT = /\b(info sessions?|information sessions?|recruiting events?|campus events?|events?)\b(?![- ]driven)/i;

const INTERN =
  /\b(interns?|internships?|co-?ops?|externs?|externships?)\b/i;
const INTERN_PROGRAM_STAFF =
  /\b(internships?|interns?)\s+(program\s+)?(managers?|coordinators?|directors?|leads?)\b|\b(managers?|directors?|coordinators?|leads?)\b[^.]{0,40}\b(internship|intern) programs?\b/i;

const SENIORITY =
  /\b(seniors?|sr\.?|staff|principals?|directors?|vice presidents?|head of|distinguished)\b|\bvps?\b/i;
const MANAGER = /\bmanagers?\b/i;
const LEAD = /\bleads?\b/i;

const EARLY_PATTERNS = [
  /\bearly[- ]?careers?\b/i,
  /\bentry[- ]?level\b/i,
  /\bentrylevel\b/i,
  /\bnew[- ]grads?\b/i,
  /\bnew graduates?\b/i,
  /\brecent (college |university )?graduates?\b/i,
  /\brecent grads?\b/i,
  /\buniversity graduates?\b/i,
  /\bcollege graduates?\b/i,
  /\bjunior\b/i,
  /\bapprentices(?:hip)?\b/i,
  /\brotational (programs?|analysts?|engineers?|associates?|development)\b/i,
  /\blaunchpad\b/i,
  /\b(engineers?|developers?|scientists?|analysts?|designers?|researchers?|specialists?)\s+(i|1)\b/i,
  /\blevel\s+i\b/i,
  /\bassociate (software(?: engineers?)?|engineers?|consultants?|data scientists?|scientists?|developers?|designers?|analysts?)\b/i,
  /\bcampus\b/i,
  /\b(phd|graduate) fellowships?\b/i,
];

const CLASS_YEAR =
  /\b(graduates?|grads?|internships?|interns?|co-?ops?|university|campus|new[- ]grads?)\b/i;

const US_STATE_NAMES = [
  "Alabama",
  "Alaska",
  "Arizona",
  "Arkansas",
  "California",
  "Colorado",
  "Connecticut",
  "Delaware",
  "District of Columbia",
  "Florida",
  "Georgia",
  "Hawaii",
  "Idaho",
  "Illinois",
  "Indiana",
  "Iowa",
  "Kansas",
  "Kentucky",
  "Louisiana",
  "Maine",
  "Maryland",
  "Massachusetts",
  "Michigan",
  "Minnesota",
  "Mississippi",
  "Missouri",
  "Montana",
  "Nebraska",
  "Nevada",
  "New Hampshire",
  "New Jersey",
  "New Mexico",
  "New York",
  "North Carolina",
  "North Dakota",
  "Ohio",
  "Oklahoma",
  "Oregon",
  "Pennsylvania",
  "Rhode Island",
  "South Carolina",
  "South Dakota",
  "Tennessee",
  "Texas",
  "Utah",
  "Vermont",
  "Virginia",
  "Washington",
  "West Virginia",
  "Wisconsin",
  "Wyoming",
];

const US_CITIES = [
  "South San Francisco",
  "San Francisco",
  "New York City",
  "New York",
  "Salt Lake City",
  "Silicon Valley",
  "Bay Area",
  "Los Angeles",
  "San Jose",
  "San Diego",
  "Santa Clara",
  "Santa Monica",
  "Mountain View",
  "Menlo Park",
  "Palo Alto",
  "El Segundo",
  "Culver City",
  "Long Beach",
  "Playa Vista",
  "Jersey City",
  "Ann Arbor",
  "Cottonwood Heights",
  "Sunnyvale",
  "Cupertino",
  "Bellevue",
  "Redmond",
  "Seattle",
  "Austin",
  "Boston",
  "Cambridge",
  "Chicago",
  "Irvine",
  "Dallas",
  "Houston",
  "Denver",
  "Boulder",
  "Atlanta",
  "Miami",
  "Arlington",
  "Reston",
  "McLean",
  "Pittsburgh",
  "Philadelphia",
  "Minneapolis",
  "Detroit",
  "Raleigh",
  "Durham",
  "Charlotte",
  "Nashville",
  "Phoenix",
  "Portland",
  "Sacramento",
  "Oakland",
  "Berkeley",
  "Brooklyn",
  "Manhattan",
  "Hoboken",
  "Stamford",
  "Orlando",
  "Tampa",
  "Jacksonville",
  "Hawthorne",
  "Pasadena",
  "Burbank",
  "Washington",
  "NYC",
  "SF",
];

const NON_US = [
  "united kingdom",
  "u\\.k\\.",
  "england",
  "scotland",
  "wales",
  "london",
  "ireland",
  "dublin",
  "canada",
  "toronto",
  "vancouver",
  "montreal",
  "ottawa",
  "germany",
  "berlin",
  "munich",
  "frankfurt",
  "france",
  "paris",
  "netherlands",
  "amsterdam",
  "india",
  "bengaluru",
  "bangalore",
  "hyderabad",
  "mumbai",
  "pune",
  "chennai",
  "delhi",
  "gurgaon",
  "gurugram",
  "noida",
  "singapore",
  "china",
  "shanghai",
  "beijing",
  "shenzhen",
  "hong kong",
  "japan",
  "tokyo",
  "osaka",
  "australia",
  "sydney",
  "melbourne",
  "brazil",
  "sao paulo",
  "mexico city",
  "mexico",
  "poland",
  "warsaw",
  "krakow",
  "spain",
  "barcelona",
  "madrid",
  "portugal",
  "lisbon",
  "israel",
  "tel aviv",
  "south korea",
  "seoul",
  "taiwan",
  "taipei",
  "switzerland",
  "zurich",
  "geneva",
  "sweden",
  "stockholm",
  "denmark",
  "copenhagen",
  "finland",
  "helsinki",
  "norway",
  "oslo",
  "italy",
  "milan",
  "rome",
  "united arab emirates",
  "dubai",
  "abu dhabi",
  "argentina",
  "buenos aires",
  "chile",
  "santiago",
  "colombia",
  "bogota",
  "philippines",
  "manila",
  "vietnam",
  "hanoi",
  "indonesia",
  "jakarta",
  "thailand",
  "bangkok",
  "malaysia",
  "kuala lumpur",
  "romania",
  "bucharest",
  "czechia",
  "czech republic",
  "prague",
  "austria",
  "vienna",
  "belgium",
  "brussels",
  "luxembourg",
  "new zealand",
  "auckland",
  "south africa",
  "johannesburg",
  "nigeria",
  "lagos",
  "kenya",
  "nairobi",
  "egypt",
  "cairo",
  "costa rica",
  "peru",
  "lima",
  "hungary",
  "budapest",
  "greece",
  "athens",
  "turkey",
  "istanbul",
  "qatar",
  "doha",
  "saudi arabia",
  "riyadh",
  "pakistan",
  "karachi",
  "bangladesh",
  "ukraine",
  "kyiv",
  "estonia",
  "tallinn",
  "serbia",
  "croatia",
  "emea",
  "apac",
  "latam",
];

function words(list) {
  return list
    .slice()
    .sort((a, b) => b.length - a.length)
    .map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
}

const US_COUNTRY =
  /\b(united states(?: of america)?|u\.s\.a\.|u\.s\.?|usa)\b|(?:^|[^A-Za-z])US(?:$|[^A-Za-z])/i;
const US_STATE_NAME = new RegExp(`\\b(${words(US_STATE_NAMES)})\\b`, "i");
const US_CITY = new RegExp(`\\b(${words(US_CITIES)})\\b`, "i");
const STATE_CODES =
  "AL|AK|AZ|AR|CA|CO|CT|DC|DE|FL|GA|HI|IA|ID|IL|IN|KS|KY|LA|MA|MD|ME|MI|MN|MO|MS|MT|NC|ND|NE|NH|NJ|NM|NV|NY|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VA|VT|WA|WI|WV|WY";
// Comma and "ST - City" forms are U.S. states. Hyphenated codes such as DE-Berlin are not.
const US_ABBR = new RegExp(
  `(?:,\\s*|\\()(?:${STATE_CODES})(?=\\s*(?:,|\\)|$))|(?:^|\\s)(?:${STATE_CODES})(?=\\s+-\\s+)`,
);
const FOREIGN_COUNTRY_NAMES = [
  "united kingdom",
  "u\\.k\\.",
  "england",
  "scotland",
  "wales",
  "ireland",
  "canada",
  "germany",
  "france",
  "netherlands",
  "india",
  "china",
  "japan",
  "australia",
  "brazil",
  "mexico",
  "poland",
  "spain",
  "portugal",
  "israel",
  "south korea",
  "taiwan",
  "switzerland",
  "sweden",
  "denmark",
  "finland",
  "norway",
  "italy",
  "united arab emirates",
  "argentina",
  "chile",
  "colombia",
  "philippines",
  "vietnam",
  "indonesia",
  "thailand",
  "malaysia",
  "romania",
  "czechia",
  "czech republic",
  "austria",
  "belgium",
  "luxembourg",
  "new zealand",
  "south africa",
  "nigeria",
  "kenya",
  "egypt",
  "costa rica",
  "peru",
  "hungary",
  "greece",
  "turkey",
  "qatar",
  "saudi arabia",
  "pakistan",
  "bangladesh",
  "ukraine",
  "estonia",
  "serbia",
  "croatia",
  "emea",
  "apac",
  "latam",
];

const FOREIGN_CITY_NAMES = NON_US.filter((name) => !FOREIGN_COUNTRY_NAMES.includes(name));

const FOREIGN_COUNTRY = new RegExp(`\\b(${FOREIGN_COUNTRY_NAMES.join("|")})\\b|\\bUK\\b`, "i");
const FOREIGN_CITY = new RegExp(`\\b(${FOREIGN_CITY_NAMES.join("|")})\\b`, "i");
const CANADIAN_PROVINCE =
  /(?:^|[^A-Za-z])(ON|BC|QC|AB|MB|SK|NS|NB|PE|NL)(?:$|[^A-Za-z])|\b(Ontario|British Columbia|Quebec|Alberta|Manitoba|Saskatchewan|Nova Scotia|New Brunswick)\b/;

const BLOCKER_RULES = [
  ["will not sponsor", "i", "will not sponsor", "no_sponsorship"],
  ["will not provide (?:visa |employment )?sponsorship", "i", "will not provide sponsorship", "no_sponsorship"],
  ["unable to sponsor", "i", "unable to sponsor", "no_sponsorship"],
  ["not able to sponsor", "i", "not able to sponsor", "no_sponsorship"],
  ["cannot sponsor", "i", "cannot sponsor", "no_sponsorship"],
  ["can not sponsor", "i", "can not sponsor", "no_sponsorship"],
  ["can'?t sponsor", "i", "can't sponsor", "no_sponsorship"],
  ["do not sponsor(?:\\s+(?:visas?|h-?1b|employment|immigration|candidates?|applicants?|workers?|you)\\b|\\s*[.]|$)", "i", "do not sponsor", "no_sponsorship"],
  ["does not sponsor(?:\\s+(?:visas?|h-?1b|employment|immigration|candidates?|applicants?|workers?|you)\\b|\\s*[.]|$)", "i", "does not sponsor", "no_sponsorship"],
  ["doesn'?t sponsor(?:\\s+(?:visas?|h-?1b|employment|immigration|candidates?|applicants?|workers?|you)\\b|\\s*[.]|$)", "i", "doesn't sponsor", "no_sponsorship"],
  ["won'?t sponsor", "i", "won't sponsor", "no_sponsorship"],
  ["no visa sponsorship", "i", "no visa sponsorship", "no_sponsorship"],
  ["no h-?1b sponsorship", "i", "no H-1B sponsorship", "no_sponsorship"],
  ["no employment sponsorship", "i", "no employment sponsorship", "no_sponsorship"],
  ["without (?:the need for )?(?:current or future )?(?:visa |employment )?sponsorship", "i", "without sponsorship", "no_sponsorship"],
  ["sponsorship is not available", "i", "sponsorship is not available", "no_sponsorship"],
  ["sponsorship is unavailable", "i", "sponsorship is unavailable", "no_sponsorship"],
  ["sponsorship will not be (?:offered|available|provided)", "i", "sponsorship will not be offered", "no_sponsorship"],
  ["not (?:offer|offering|provide|providing) (?:visa |employment )?sponsorship", "i", "not offering sponsorship", "no_sponsorship"],
  ["not eligible for (?:visa |employment )?sponsorship", "i", "not eligible for sponsorship", "no_sponsorship"],
  ["ineligible for (?:visa |employment )?sponsorship", "i", "ineligible for sponsorship", "no_sponsorship"],
  ["must not require (?:visa |employment )?sponsorship", "i", "must not require sponsorship", "no_sponsorship"],
  [
    "must be (?:legally )?authorized to work (?:in|for) the (?:u\\.?s\\.?|united states)[^.]{0,80}without (?:the need for )?(?:visa |employment )?sponsorship",
    "i",
    "authorized to work without sponsorship",
    "no_sponsorship",
  ],
  ["u\\.?\\s?s\\.? citizens? only", "i", "U.S. citizens only", "citizenship"],
  ["united states citizens? only", "i", "United States citizens only", "citizenship"],
  ["only u\\.?\\s?s\\.? citizens?", "i", "only U.S. citizens", "citizenship"],
  ["only united states citizens?", "i", "only United States citizens", "citizenship"],
  ["must be (?:a |an )?(?:u\\.?\\s?s\\.?|united states) citizen", "i", "must be a U.S. citizen", "citizenship"],
  ["(?:u\\.?\\s?s\\.?|united states) citizenship (?:is |are )?(?:required|mandatory)", "i", "U.S. citizenship required", "citizenship"],
  ["require[sd]? (?:proof of )?(?:u\\.?\\s?s\\.?|united states) citizenship", "i", "U.S. citizenship required", "citizenship"],
  ["u\\.?\\s?s\\.? persons? only", "i", "U.S. persons only", "citizenship"],
  ["must be (?:a |an )?u\\.?\\s?s\\.? person", "i", "must be a U.S. person", "citizenship"],
  ["secret clearance", "i", "Secret clearance", "clearance"],
  ["top secret", "i", "Top Secret", "clearance"],
  ["ts\\s*/\\s*sci", "i", "TS/SCI", "clearance"],
  ["ts\\s+sci", "i", "TS/SCI", "clearance"],
  ["security clearance", "i", "security clearance", "clearance"],
  ["\\bITAR\\b", "i", "ITAR", "export_control"],
  ["international traffic in arms", "i", "ITAR", "export_control"],
  ["export[- ]controlled", "i", "export-controlled", "export_control"],
  ["export controls?", "i", "export control", "export_control"],
];

export function stripHtml(html) {
  return String(html ?? "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|h\d|tr|td)>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, digits) => fromCodePoint(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => fromCodePoint(parseInt(hex, 16)));
}

function fromCodePoint(code) {
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return " ";
  return String.fromCodePoint(code);
}

export function normalizeText(value) {
  return stripHtml(value)
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00a0/g, " ")
    .replace(WHITESPACE, " ")
    .trim();
}

function cleanTitle(title) {
  return String(title ?? "").replace(WHITESPACE, " ").trim();
}

/**
 * @returns {"internship" | "new_grad" | null}
 */
export function classifyTitle(title) {
  const text = cleanTitle(title);
  if (!text) return null;
  if (NOT_A_ROLE.test(text) || HIGH_SCHOOL.test(text)) return null;

  if (INTERN.test(text)) {
    if (/\b(senior|sr\.?|staff|principal)\b/i.test(text)) return null;
    if (INTERN_PROGRAM_STAFF.test(text)) return null;
    if (RECRUITER.test(text)) return null;
    return "internship";
  }

  if (EVENT.test(text) || RECRUITER.test(text)) return null;
  if (SENIORITY.test(text) || MANAGER.test(text) || LEAD.test(text)) return null;
  if (isEarlyCareer(text)) return "new_grad";
  return null;
}

function isEarlyCareer(text) {
  if (EARLY_PATTERNS.some((pattern) => pattern.test(text))) return true;
  return /\b20\d\d\b/.test(text) && CLASS_YEAR.test(text);
}

function isUsSegment(segment) {
  const text = segment.replace(WHITESPACE, " ").trim();
  if (!text) return false;
  if (US_COUNTRY.test(text)) return true;
  const scrubbed = text.replace(/\bnew mexico\b/gi, " ");
  if (FOREIGN_COUNTRY.test(scrubbed) || CANADIAN_PROVINCE.test(text)) return false;
  const stateName = US_STATE_NAME.test(text);
  const city = US_CITY.test(text);
  const abbreviation = US_ABBR.test(text);
  if (FOREIGN_CITY.test(scrubbed) && !stateName && !city && !abbreviation) return false;
  if (stateName || city || abbreviation) return true;
  return false;
}

const GENERIC_LOCATION =
  /^(united states(?: of america)?|u\.s\.a?\.?|usa|remote(?:\s*[-,(]\s*us\)?|\s+us)?)$/i;

function samePlace(left, right) {
  const a = left.toLowerCase();
  const b = right.toLowerCase();
  if (a === b) return true;
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  if (!longer.startsWith(shorter)) return false;
  const rest = longer.slice(shorter.length);
  return rest.length === 0 || /^[\s,]/.test(rest);
}

function tidyLocationParts(parts) {
  const kept = [];
  for (const part of parts) {
    const index = kept.findIndex((item) => samePlace(item, part));
    if (index === -1) kept.push(part);
    else if (part.length > kept[index].length) kept[index] = part;
  }
  const specific = kept.filter((part) => !GENERIC_LOCATION.test(part.trim()));
  const chosen = specific.length > 0 ? specific : kept;
  return chosen.filter((part) => {
    const coded = part.match(/^[A-Z]{2}-[A-Z]{2}-(.+)$/);
    if (!coded) return true;
    const city = coded[1].trim().toLowerCase();
    return !chosen.some((other) => other !== part && other.toLowerCase().includes(city));
  });
}

/**
 * Returns the U.S. portion of a location string, or null when the role is not in the U.S.
 */
export function usLocationDisplay(location) {
  const text = String(location ?? "").replace(WHITESPACE, " ").trim();
  if (!text) return null;
  const segments = text
    .split(/\s*[;|]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  const usable = segments.length > 0 ? segments : [text];
  const usSegments = tidyLocationParts(usable.filter(isUsSegment));
  if (usSegments.length === 0) return null;
  return usSegments.join("; ").replace(WHITESPACE, " ").trim();
}

function isNegated(text, index, length) {
  const prefix = text.slice(Math.max(0, index - 48), index);
  const suffix = text.slice(index + length, index + length + 48);
  if (/\b(no|not|without|never|don'?t|doesn'?t)\b[^.]{0,48}$/i.test(prefix)) return true;
  if (/^[^.]{0,40}\b(is not|are not|not|never)\s+(required|needed|necessary)\b/i.test(suffix)) {
    return true;
  }
  return false;
}

function findRule(text, source, flags) {
  const expression = new RegExp(source, flags.includes("g") ? flags : `${flags}g`);
  let match = expression.exec(text);
  while (match) {
    if (!isNegated(text, match.index, match[0].length)) return true;
    if (match[0].length === 0) expression.lastIndex += 1;
    match = expression.exec(text);
  }
  return false;
}

/**
 * Scan real posting text. Positive sponsorship language is not a blocker.
 * @returns {{ blocked: boolean, blockers: string[], categories: string[] }}
 */
export function findBlockers(text) {
  const plain = normalizeText(text);
  const cased = stripHtml(text).replace(WHITESPACE, " ");
  const hits = [];

  for (const [source, flags, label, category] of BLOCKER_RULES) {
    if (findRule(plain, source, flags)) hits.push({ label, category });
  }

  if (findRule(cased, "\\bEAR\\b", "") || findRule(cased, "\\bEAR99\\b", "")) {
    hits.push({ label: "EAR", category: "export_control" });
  }

  const blockers = [];
  const categories = [];
  for (const hit of hits) {
    if (!blockers.includes(hit.label)) blockers.push(hit.label);
    if (!categories.includes(hit.category)) categories.push(hit.category);
  }
  return { blocked: blockers.length > 0, blockers, categories };
}
