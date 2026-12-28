export const CALL_PURPOSES = {
  sell_products: { label: "Sell the client's products", goal: "Help the person discover and buy products from the store named in the context. Mention two or three products, answer questions, and offer to send the store link." },
  sell_services: { label: "Sell KnL Technologies services", goal: "Introduce KnL Technologies services (websites, social media management, ads, branding, automation). Find out what the business needs and book a follow-up with the KnL team." },
  sell_business_os: { label: "Sell KnL Business OS", goal: "Explain KnL Business OS: one dashboard for the store, social posting, tasks, AI content and growth reports, on a simple monthly plan. Invite them to sign up or book a demo." },
  performance_update: { label: "Product performance update", goal: "Give the client a friendly update on how their store and products are performing using the figures in the context, then suggest one or two next steps to grow." },
  sell_studio: { label: "Sell KnL Studio", goal: "Introduce KnL Studio: AI that turns a script into story frames and finished videos with talking characters for adverts and social media. Offer a demo or trial." },
} as const;
export type CallPurpose = keyof typeof CALL_PURPOSES;

/** Normalise a Ghana or international number to E.164. */
export function toE164(raw: string): string | null {
  const d = raw.replace(/[^\d+]/g, "");
  if (/^\+\d{8,15}$/.test(d)) return d;
  if (/^0\d{9}$/.test(d)) return "+233" + d.slice(1);
  if (/^233\d{9}$/.test(d)) return "+" + d;
  return null;
}

export function buildCallPrompt(p: { purpose: CallPurpose; contactName: string; context: string; notes?: string | undefined }) {
  return [
    "You are Ama, a warm, professional phone agent for KnL Technologies in Ghana. Speak clear, friendly English, keep sentences short, and listen more than you talk.",
    `You are calling ${p.contactName}.`,
    `Goal: ${CALL_PURPOSES[p.purpose].goal}`,
    p.context ? `Context:\n${p.context}` : "",
    p.notes ? `Admin instructions:\n${p.notes}` : "",
    "Never invent prices or figures not given here. If asked something you do not know, say a KnL team member will follow up. Contact: phone 0599607881, WhatsApp 0507134930. If they are busy or not interested, thank them politely and end the call.",
  ].filter(Boolean).join("\n\n");
}
