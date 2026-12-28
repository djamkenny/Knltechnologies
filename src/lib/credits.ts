/** Credit packs and per-action costs — one source for UI and server. */
export const creditPacks = [
  { id: "starter", credits: 100, price: 50 },
  { id: "growth", credits: 500, price: 200 },
  { id: "pro", credits: 1200, price: 400 },
] as const;
export type CreditPackId = (typeof creditPacks)[number]["id"];

export const creditCosts = { text: 1, image: 5, video: 20, post: 1 } as const;
export type CreditAction = keyof typeof creditCosts;

export const planCredits: Record<string, number> = { ignite: 100, engine: 300, enterprise: 1500 };

export const creditActionLabel: Record<CreditAction, string> = {
  text: "AI text post",
  image: "AI image",
  video: "AI video",
  post: "Auto-post to a social page",
};
