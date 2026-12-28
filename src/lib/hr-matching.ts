/** Job categories agencies group companies' vacancies and applicants by. */
export const jobCategories = ["Driver", "Cleaner", "Cook", "Security", "Caregiver / Nanny", "Housekeeper", "Gardener", "Sales", "Office / Admin", "Hospitality", "Construction", "Other"] as const;

const keywords: Record<string, string[]> = {
  Driver: ["driver", "driving", "chauffeur", "rider", "dispatch"],
  Cleaner: ["cleaner", "cleaning", "janitor", "laundry"],
  Cook: ["cook", "cooking", "chef", "kitchen", "caterer", "catering"],
  Security: ["security", "guard", "watchman"],
  "Caregiver / Nanny": ["nanny", "caregiver", "childcare", "babysit", "elderly care", "care giver"],
  Housekeeper: ["housekeeper", "housekeeping", "house help", "househelp", "maid", "domestic"],
  Gardener: ["gardener", "gardening", "landscap"],
  Sales: ["sales", "shop attendant", "cashier", "marketing"],
  "Office / Admin": ["admin", "secretary", "receptionist", "office", "clerk", "accountant"],
  Hospitality: ["waiter", "waitress", "hotel", "barista", "bartender", "steward"],
  Construction: ["mason", "carpenter", "plumber", "electrician", "welder", "labourer", "laborer", "painter"],
};
/** Guesses a category from a job title or skills text; null when nothing recognisable is written. */
export function inferCategory(text: string | null | undefined): string | null {
  const t = (text ?? "").toLowerCase();
  if (!t.trim()) return null;
  for (const [cat, words] of Object.entries(keywords)) if (words.some((w) => t.includes(w))) return cat;
  return null;
}

const norm = (v: string | null | undefined) => (v ?? "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
/** Two places match when one names the other: "Accra" matches "East Legon, Accra". */
export function sameLocation(a: string | null | undefined, b: string | null | undefined) {
  const x = norm(a), y = norm(b);
  return !!x && !!y && (x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `));
}

/** A company's requirements, one per line (or separated by ; or •). */
export function requirementItems(text: string | null | undefined): string[] {
  return (text ?? "").split(/[\n;•]+/).map((s) => s.replace(/^[\s\-*\d.)]+/, "").trim()).filter((s) => s.length >= 3).slice(0, 12);
}
const stop = new Set(["must", "have", "with", "years", "year", "experience", "good", "able", "should", "need", "needs", "and", "the", "for", "least", "minimum", "from", "that", "will", "know", "valid", "work", "working"]);
type Person = { skills?: string | null; experience?: string | null; notes?: string | null; years_experience?: number | string | null };
/** Checks one requirement against skills, experience and application answers only, never age, family or hometown. */
export function meetsRequirement(item: string, c: Person): boolean {
  const years = /(\d+)\s*\+?\s*(?:years|yrs|year)/i.exec(item);
  const text = ` ${norm(`${c.skills ?? ""} ${c.experience ?? ""} ${c.notes ?? ""}`)} `;
  const words = norm(item).split(" ").filter((w) => w.length > 2 && !stop.has(w) && !/^\d+$/.test(w));
  const hit = words.filter((w) => text.includes(w.length > 5 ? w.slice(0, w.length - 2) : w)).length;
  const wordsOk = !words.length || hit / words.length >= 0.5;
  if (years) return c.years_experience != null && c.years_experience !== "" && Number(c.years_experience) >= Number(years[1]) && (hit > 0 || !words.length);
  return words.length > 0 && wordsOk;
}

export type MatchJob = { id: string; title: string; client_id?: string | null; location?: string | null; category?: string | null; status?: string | null };
export type MatchClient = { id: string; name: string; location?: string | null; requirements?: string | null };
export type MatchCandidate = Person & { id: string; name: string; job_id?: string | null; job_category?: string | null; preferred_location?: string | null; stage?: string | null; ai_score?: number | null };
export type Match = { jobId: string; jobTitle: string; clientId: string | null; company: string; location: string | null; category: string | null; score: number; applied: boolean; locationMatch: boolean | null; met: string[]; missing: string[]; aiScore: number | null };

export const jobCategoryOf = (j: MatchJob) => j.category || inferCategory(j.title);
/** The job type a candidate wants: what they chose, else the job they applied for, else their skills. */
export function candidateCategory(c: MatchCandidate, jobs: MatchJob[]): string | null {
  if (c.job_category) return c.job_category;
  const applied = jobs.find((j) => j.id === c.job_id);
  return (applied && jobCategoryOf(applied)) || inferCategory(c.skills);
}

function score(c: MatchCandidate, j: MatchJob, client: MatchClient | undefined, applied: boolean): Match {
  const location = j.location || client?.location || null;
  const locationMatch = location && c.preferred_location ? sameLocation(location, c.preferred_location) : null;
  const items = requirementItems(client?.requirements);
  const met = items.filter((i) => meetsRequirement(i, c));
  const possible = 50 + (locationMatch === null ? 0 : 25) + (items.length ? 25 : 0);
  const earned = 50 + (locationMatch ? 25 : 0) + (items.length ? (25 * met.length) / items.length : 0);
  return { jobId: j.id, jobTitle: j.title, clientId: client?.id ?? null, company: client?.name ?? "No company set", location, category: jobCategoryOf(j), score: Math.round((100 * earned) / possible), applied, locationMatch, met, missing: items.filter((i) => !met.includes(i)), aiScore: applied && c.ai_score != null ? Number(c.ai_score) : null };
}
const fits = (c: MatchCandidate, j: MatchJob, cat: string | null) => c.job_id === j.id || (!!cat && (jobCategoryOf(j) ?? "").toLowerCase() === cat.toLowerCase());

/** Every open vacancy a candidate could fill: same job type (or the job they applied for), best fit first. */
export function matchCompanies(c: MatchCandidate, jobs: MatchJob[], clients: MatchClient[]): Match[] {
  const cat = candidateCategory(c, jobs);
  return jobs.filter((j) => (j.status ?? "open") === "open" && fits(c, j, cat))
    .map((j) => score(c, j, clients.find((x) => x.id === j.client_id), c.job_id === j.id)).sort((a, b) => b.score - a.score);
}
/** Candidates who could fill one company's open vacancies, best fit first; hired and rejected people are left out. */
export function matchCandidates(client: MatchClient, jobs: MatchJob[], candidates: MatchCandidate[]): (Match & { candidateId: string; name: string })[] {
  const open = jobs.filter((j) => j.client_id === client.id && (j.status ?? "open") === "open");
  return candidates.filter((c) => !["placed", "rejected"].includes(c.stage ?? "new")).flatMap((c) => {
    const cat = candidateCategory(c, jobs);
    const best = open.filter((j) => fits(c, j, cat)).map((j) => score(c, j, client, c.job_id === j.id)).sort((a, b) => b.score - a.score)[0];
    return best ? [{ ...best, candidateId: c.id, name: c.name }] : [];
  }).sort((a, b) => b.score - a.score);
}

export type LocationGroup = { location: string; companies: { client: MatchClient; categories: string[]; openJobs: number }[]; byCategory: { category: string; candidates: MatchCandidate[] }[] };
const NONE = "No location set";
/** Locations with the companies based there and the candidates who want to work there, grouped by job type. */
export function groupByLocation(clients: MatchClient[], jobs: MatchJob[], candidates: MatchCandidate[]): LocationGroup[] {
  const labels = new Map<string, string>();
  const add = (v: string | null | undefined) => { const k = norm(v); if (k && !labels.has(k)) labels.set(k, v!.trim()); };
  clients.forEach((c) => add(c.location));
  const live = candidates.filter((c) => !["placed", "rejected"].includes(c.stage ?? "new"));
  for (const c of live) if (c.preferred_location && ![...labels.values()].some((l) => sameLocation(l, c.preferred_location))) add(c.preferred_location);
  const group = (location: string, cs: MatchClient[], people: MatchCandidate[]): LocationGroup => {
    const cats = new Map<string, MatchCandidate[]>();
    for (const p of people) { const k = candidateCategory(p, jobs) ?? "Not categorised"; cats.set(k, [...(cats.get(k) ?? []), p]); }
    return {
      location,
      companies: cs.map((client) => { const open = jobs.filter((j) => j.client_id === client.id && (j.status ?? "open") === "open"); return { client, openJobs: open.length, categories: [...new Set(open.map((j) => jobCategoryOf(j)).filter((x): x is string => !!x))] }; }),
      byCategory: [...cats.entries()].map(([category, list]) => ({ category, candidates: list })).sort((a, b) => b.candidates.length - a.candidates.length),
    };
  };
  const out = [...labels.entries()].map(([k, l]) => group(l, clients.filter((c) => norm(c.location) === k), live.filter((p) => sameLocation(l, p.preferred_location)))).sort((a, b) => a.location.localeCompare(b.location));
  const lostClients = clients.filter((c) => !norm(c.location)), lostPeople = live.filter((p) => !norm(p.preferred_location));
  if (lostClients.length || lostPeople.length) out.push(group(NONE, lostClients, lostPeople));
  return out;
}
