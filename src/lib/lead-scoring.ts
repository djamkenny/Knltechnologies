// Deterministic fallback scoring used when the automation engine is not
// wired up yet, so the pipeline still moves end to end during testing.

export type LeadTier = 1 | 2 | 3;

const FREE_MAIL = [
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "proton.me",
];

const HOT_WORDS = [
  "demo",
  "pricing",
  "quote",
  "buy",
  "urgent",
  "asap",
  "contract",
  "budget",
  "migrate",
  "trial",
];

export interface ScoreInput {
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  channel?: string | null;
  message?: string | null;
  teamSize?: string | null;
}

export function scoreLead(input: ScoreInput): { score: number; reasoning: string[] } {
  const reasoning: string[] = [];
  let score = 18;

  const domain = (input.email ?? "").split("@")[1]?.toLowerCase() ?? "";
  if (domain && !FREE_MAIL.includes(domain)) {
    score += 22;
    reasoning.push(`Business domain @${domain} (+22 firmographic)`);
  } else if (domain) {
    reasoning.push("Free mailbox domain (+0 firmographic)");
  }

  if (input.company && input.company.trim().length > 2) {
    score += 10;
    reasoning.push("Company name supplied (+10)");
  }
  if (input.phone && input.phone.replace(/\D/g, "").length >= 7) {
    score += 8;
    reasoning.push("Direct phone provided (+8 reachability)");
  }

  const size = Number.parseInt(input.teamSize ?? "", 10);
  if (Number.isFinite(size)) {
    if (size >= 200) {
      score += 20;
      reasoning.push(`Enterprise headcount ~${size} (+20)`);
    } else if (size >= 50) {
      score += 12;
      reasoning.push(`Mid-market headcount ~${size} (+12)`);
    } else {
      score += 4;
      reasoning.push(`SMB headcount ~${size} (+4)`);
    }
  }

  const msg = (input.message ?? "").toLowerCase();
  const hits = HOT_WORDS.filter((w) => msg.includes(w));
  if (hits.length) {
    const gain = Math.min(24, hits.length * 8);
    score += gain;
    reasoning.push(`Intent language: ${hits.join(", ")} (+${gain} AI intent)`);
  } else if (msg.length > 40) {
    score += 6;
    reasoning.push("Detailed enquiry body (+6 AI intent)");
  }

  score = Math.max(0, Math.min(100, score));
  return { score, reasoning };
}

export function tierFromScore(score: number): LeadTier {
  if (score >= 75) return 1;
  if (score >= 45) return 2;
  return 3;
}

export function routeForTier(tier: LeadTier): string {
  if (tier === 1) return "AE pod · Alpha — instant meeting invite";
  if (tier === 2) return "Nurture sequence — ROI worksheet";
  return "Archive & re-score — self-serve guide";
}

export function deliveryForTier(tier: LeadTier): string {
  if (tier === 1) return "Meeting invite sent + rep paged";
  if (tier === 2) return "ROI worksheet queued to messaging rail";
  return "Self-serve guide sent, re-score in 30 days";
}
