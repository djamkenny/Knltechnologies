export type HrAddonKey = "marketing" | "reports" | "messaging" | "payroll" | "ai_screening";
export const HR_ADDON_DAYS = 30;
export const hrAddons: { key: HrAddonKey; name: string; price: number; blurb: string; perks: string[] }[] = [
  { key: "marketing", name: "Marketing Kit", price: 150, blurb: "Turn open jobs into ready-to-post adverts.", perks: ["Job adverts for WhatsApp, Facebook & LinkedIn", "Application link added automatically", "One-tap share and copy"] },
  { key: "reports", name: "Reports & Exports", price: 100, blurb: "See how your pipeline converts and export your records.", perks: ["Pipeline conversion by stage", "Placements per client", "Download candidates & employees as CSV"] },
  { key: "messaging", name: "Candidate Messaging", price: 80, blurb: "Message many candidates at once.", perks: ["Pick candidates by stage or job", "Personalised {name} messages", "WhatsApp and email in one place"] },
  { key: "payroll", name: "Payroll & Margins", price: 120, blurb: "Know what each placement pays and earns you.", perks: ["Monthly pay vs. bill per employee", "Agency margin totals", "Payroll sheet download"] },
  { key: "ai_screening", name: "AI Screening", price: 200, blurb: "Let AI read every application and CV, score applicants and shortlist your best.", perks: ["Scores each applicant against the job, with reasons", "Shortlists your top 10 in one click", "Judges skills and experience only — you make the final decision"] },
];
export const hrAddon = (k: string) => hrAddons.find((a) => a.key === k);

type Purchase = { addon: string; status: string; active_until: string | null };
/** An add-on is active only while a paid purchase's end date is in the future. */
export function activeAddons(rows: Purchase[], now = new Date()): Partial<Record<HrAddonKey, string>> {
  const out: Partial<Record<HrAddonKey, string>> = {};
  for (const r of rows) {
    if (r.status !== "paid" || !r.active_until || !hrAddon(r.addon) || new Date(r.active_until) <= now) continue;
    const k = r.addon as HrAddonKey;
    if (!out[k] || out[k]! < r.active_until) out[k] = r.active_until;
  }
  return out;
}
/** Renewing adds 30 days after the current end date, or from now when expired. */
export function renewedUntil(current: string | undefined, now = new Date()) {
  const base = current && new Date(current) > now ? new Date(current) : now;
  return new Date(base.getTime() + HR_ADDON_DAYS * 86400000).toISOString();
}
