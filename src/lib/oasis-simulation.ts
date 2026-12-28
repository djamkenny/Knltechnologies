// Synthetic lead movement used by the workflow simulation mode.
// No network, no persistence — purely a preview of pipeline mechanics.

export type SimTier = 1 | 2 | 3;

export interface SimPacket {
  id: string;
  ref: string;
  company: string;
  channel: string;
  score: number;
  tier: SimTier;
  stage: number; // 0 intake · 1 scoring · 2 routing · 3 delivery
}

export interface SimEvent {
  id: string;
  ref: string;
  text: string;
  tier: SimTier;
}

const companies = [
  "Northwind Freight",
  "Halcyon Bio",
  "Orbit Payments",
  "Cedarline Legal",
  "Vantage Robotics",
  "Ashford Retail",
  "Kestrel Analytics",
  "Meridian Health",
  "Silverpine Energy",
  "Tallow & Co.",
];

const channels = [
  "Landing pages",
  "Meta lead ads",
  "LinkedIn forms",
  "Embedded forms",
  "Partner referral",
];

const routes: Record<SimTier, string> = {
  1: "AE pod · Alpha",
  2: "Nurture sequence",
  3: "Archive & re-score",
};

const delivery: Record<SimTier, string> = {
  1: "meeting invite sent",
  2: "ROI worksheet queued",
  3: "self-serve guide sent",
};

export const stageLabels = ["Intake", "Scoring", "Routing", "Delivery"];

function pick<T>(list: T[], seed: number) {
  return list[seed % list.length]!;
}

export function tierFor(score: number): SimTier {
  if (score >= 75) return 1;
  if (score >= 50) return 2;
  return 3;
}

let counter = 0;

export function spawnPacket(): SimPacket {
  counter += 1;
  const n = counter;
  const score = 22 + ((n * 37 + ((n * 17) % 29)) % 76);
  return {
    id: `p-${n}-${Math.random().toString(36).slice(2, 7)}`,
    ref: `LD-${String(4820 + n).padStart(5, "0")}`,
    company: pick(companies, n * 3 + 1),
    channel: pick(channels, n * 2),
    score,
    tier: tierFor(score),
    stage: 0,
  };
}

export function eventFor(p: SimPacket, stage: number): SimEvent {
  const text =
    stage === 0
      ? `captured · ${p.channel}`
      : stage === 1
        ? `scored ${p.score}/100 · tier ${p.tier}`
        : stage === 2
          ? `routed → ${routes[p.tier]}`
          : `delivered · ${delivery[p.tier]}`;
  return { id: `${p.id}-${stage}`, ref: p.ref, text, tier: p.tier };
}
