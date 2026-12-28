/** Ready-made agency task packs loaded onto a client's project desk in one click. */
export type TemplateTask = { title: string; category: "content" | "ads" | "storefront" | "whatsapp_crm" | "setup" | "reporting"; priority: "low" | "medium" | "high" | "urgent"; dueInDays: number; notes: string };
export type CampaignTemplate = { id: string; name: string; summary: string; tasks: TemplateTask[] };

export const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
  {
    id: "onboarding_48h",
    name: "48-hour onboarding pack",
    summary: "Get a new client fully set up within two days.",
    tasks: [
      { title: "Kick-off call with client (record and upload the call)", category: "setup", priority: "high", dueInDays: 0, notes: "Confirm buyer, starter offer and trust proof. Upload the call recording." },
      { title: "Connect client's Facebook, Instagram and TikTok", category: "setup", priority: "high", dueInDays: 1, notes: "Client logs in and approves; screenshot the connected channels." },
      { title: "Collect brand assets (logo, photos, price list)", category: "setup", priority: "medium", dueInDays: 1, notes: "Save to the brand assets folder link in the brief." },
      { title: "Review and complete KnL Mall storefront", category: "storefront", priority: "medium", dueInDays: 2, notes: "Check listings, photos, prices and WhatsApp number. Screenshot the live store." },
      { title: "Write the starter offer and WhatsApp reply scripts", category: "whatsapp_crm", priority: "medium", dueInDays: 2, notes: "" },
    ],
  },
  {
    id: "weekly_social",
    name: "Weekly social batch sprint",
    summary: "Plan, create and schedule a week of posts.",
    tasks: [
      { title: "Plan 5 posts (proof, education, offer mix)", category: "content", priority: "high", dueInDays: 0, notes: "40% proof, 30% education, 30% direct offer." },
      { title: "Design graphics / edit videos for 5 posts", category: "content", priority: "high", dueInDays: 1, notes: "Upload drafts as screenshots for review." },
      { title: "Write captions and hashtags", category: "content", priority: "medium", dueInDays: 1, notes: "" },
      { title: "Get client approval on the week's posts", category: "content", priority: "medium", dueInDays: 2, notes: "" },
      { title: "Schedule all 5 posts", category: "content", priority: "medium", dueInDays: 3, notes: "Screenshot the scheduled queue." },
      { title: "Reply to comments and DMs (Fri–Sun)", category: "whatsapp_crm", priority: "medium", dueInDays: 6, notes: "" },
    ],
  },
  {
    id: "call_sprint",
    name: "Lead follow-up call sprint",
    summary: "Call leads, record calls and move hot leads forward.",
    tasks: [
      { title: "Make 20 follow-up calls", category: "whatsapp_crm", priority: "high", dueInDays: 1, notes: "Upload each call recording." },
      { title: "Log outcome of every call", category: "whatsapp_crm", priority: "medium", dueInDays: 1, notes: "Interested / not now / no answer." },
      { title: "Send WhatsApp follow-up to interested leads", category: "whatsapp_crm", priority: "medium", dueInDays: 2, notes: "" },
      { title: "Weekly call summary for the client", category: "reporting", priority: "low", dueInDays: 3, notes: "" },
    ],
  },
];

/** Turns a template into dated tasks starting from `start` (YYYY-MM-DD). */
export function expandTemplate(id: string, start: string, assignee: string | null) {
  const tpl = CAMPAIGN_TEMPLATES.find((t) => t.id === id);
  if (!tpl) throw new Error("Unknown template.");
  const base = Date.parse(`${start}T00:00:00Z`);
  return tpl.tasks.map((t) => ({
    title: t.title, category: t.category, priority: t.priority, status: "backlog" as const,
    assignee, notes: t.notes || null,
    due_date: new Date(base + t.dueInDays * 86_400_000).toISOString().slice(0, 10),
  }));
}
