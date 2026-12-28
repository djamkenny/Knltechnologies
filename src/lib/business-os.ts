/** Shared definitions for KnL Business OS (browser-safe). */
export type OsSteps = Record<number, Record<string, string>>;

export type Field = { key: string; label: string; type?: "text" | "number" | "select"; options?: string[]; placeholder?: string };

export const osSteps: { n: number; title: string; short: string; intro: string }[] = [
  { n: 1, title: "Set up your account", short: "Account", intro: "Who runs the business and how customers reach you." },
  { n: 2, title: "Choose your business stage", short: "Business Stage", intro: "Where you are today decides what we recommend first." },
  { n: 3, title: "Choose your industry", short: "Industry", intro: "Your industry shapes content, pricing advice and your plan." },
  { n: 4, title: "Upload your business documents", short: "Documents & AI", intro: "Our AI reads your documents to understand your business better." },
];

export const osStages = [
  { v: "Idea", d: "Planning, not selling yet" },
  { v: "Just started", d: "First sales in the last few months" },
  { v: "Growing", d: "Regular customers, ready to scale" },
  { v: "Established", d: "Steady business, want more efficiency" },
] as const;

export const osIndustries = ["Clothing & Fashion", "Beauty & Cosmetics", "Food & Groceries", "Restaurants & Catering", "Electronics & Phones", "Home & Living", "Health & Pharmacy", "Automotive", "Agriculture", "Education & Training", "Professional Services", "Other"] as const;

type SetupRow = { account?: unknown; stage?: string | null; industry?: string | null; doc_analysis?: string | null };
/** Which of the 4 setup steps are complete. */
export function setupDone(p: SetupRow | null | undefined): number[] {
  if (!p) return [];
  const a = (p.account ?? {}) as Record<string, string>;
  const d: number[] = [];
  if ((a["owner_name"] ?? "").trim() && (a["phone"] ?? "").trim()) d.push(1);
  if ((p.stage ?? "").trim()) d.push(2);
  if ((p.industry ?? "").trim()) d.push(3);
  if ((p.doc_analysis ?? "").trim()) d.push(4);
  return d;
}

type TaskSeed = { title: string; detail: string; module: string; priority: "high" | "medium" | "low"; week: number };

export function roadmapFor(s: OsSteps): TaskSeed[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p: any = s[1] ?? {}, b: any = s[2] ?? {}, pr: any = s[3] ?? {}, r: any = s[4] ?? {}, c: any = s[5] ?? {}, g: any = s[6] ?? {};
  const cost = Number(pr.avg_cost) || 0, price = Number(pr.avg_price) || 0;
  const margin = price > 0 ? Math.round(((price - cost) / price) * 100) : 0;
  const target = Number(b.target) || 0;
  const units = price > 0 && target > 0 ? Math.ceil(target / price) : 0;
  const t: TaskSeed[] = [
    { week: 1, module: "products", priority: "high", title: "Add your first products", detail: `List ${pr.products || "your best sellers"} with photos and prices in Products & Services.` },
    { week: 1, module: "finance", priority: margin && margin < 30 ? "high" : "medium", title: "Check your pricing", detail: margin ? `Your margin is about ${margin}%. Aim for 35%+ after transport and packaging.` : "Record your cost and selling price for every item." },
    { week: 1, module: "social", priority: "high", title: "Connect WhatsApp Business", detail: c.whatsapp ? `Set up a catalogue on ${c.whatsapp}.` : "Get a WhatsApp Business number for customer enquiries." },
    { week: 2, module: "setup", priority: r.registration === "Not registered yet" || !r.registration ? "medium" : "low", title: "Register your business name", detail: "Prepare your Ghana Card and apply through the Office of the Registrar of Companies (ORC)." },
    { week: 2, module: "social", priority: "medium", title: "Post 3 times this week", detail: `Share product photos on ${c.instagram || c.tiktok || "your social pages"} with price and WhatsApp number.` },
    { week: 2, module: "leads", priority: "medium", title: "Message 10 past or potential buyers", detail: "Friends, colleagues and WhatsApp contacts — record each as a customer." },
    { week: 3, module: "marketing", priority: "medium", title: `Launch a small campaign in ${p.location || "your area"}`, detail: `Use part of your GHS ${b.monthly_costs || "budget"} for a boosted post or giveaway.` },
    { week: 3, module: "orders", priority: "medium", title: "Set up delivery", detail: "Agree prices with a dispatch rider and note delivery fees per area." },
    { week: 3, module: "finance", priority: "low", title: "Track every expense", detail: "Record transport, packaging and data in Finance & Expenses." },
    { week: 4, module: "reports", priority: "medium", title: "Review your first month", detail: units ? `Target: about ${units} sales to reach GHS ${target}. Compare with Reports & Insights.` : "Compare sales and expenses in Reports & Insights." },
    { week: 4, module: "setup", priority: r.tin === "Yes" ? "low" : "medium", title: "Get your TIN from GRA", detail: "Your Ghana Card number works as your TIN; confirm with the Ghana Revenue Authority." },
    { week: 4, module: "agent", priority: "low", title: "Plan month 2 with the AI agent", detail: `Ask the agent how to grow ${g.focus ? g.focus.toLowerCase() : "sales"}.` },
  ];
  if (c.storefront === "Yes") t.splice(1, 0, { week: 1, module: "products", priority: "high", title: "Open your KnL Mall storefront", detail: "Add your logo, banner and first listings." });
  return t;
}

export const osModules = [
  { key: "home", label: "Home" },
  { key: "work", label: "Work Delivered" },
  { key: "setup", label: "Business Setup" },
  { key: "agent", label: "AI Business Agent" },
  { key: "social", label: "Social Media" },
  { key: "marketing", label: "Marketing & Ads" },
  { key: "content", label: "Content Generation" },
  { key: "leads", label: "Leads & Customers" },
  { key: "finance", label: "Finance & Expenses" },
  { key: "products", label: "Products & Services" },
  { key: "orders", label: "Orders & Delivery" },
  { key: "assistants", label: "Virtual Assistants" },
  { key: "reports", label: "Reports & Insights" },
  { key: "rclients", label: "Clients & Job Orders" },
  { key: "candidates", label: "Candidates & Pipeline" },
  { key: "workforce", label: "Employees & Placements" },
  { key: "forms", label: "Forms & Sharing" },
] as const;
/** Recruitment-agency modules: only for HR agencies registered by KnL admins. */
export const recruitModules = ["rclients", "candidates", "workforce", "forms"] as const;
export const isRecruitIndustry = (v?: string | null) => /recruit|staffing|\bhr\b|human resource|manpower|employment/i.test(v ?? "");
export type OsModule = (typeof osModules)[number]["key"];
