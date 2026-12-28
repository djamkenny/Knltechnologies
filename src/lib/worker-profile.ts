import { z } from "zod";

export const WORKER_PAYMENT_METHODS = ["mtn_momo", "telecel_cash", "airteltigo_money", "bank", "cash"] as const;
export const PAYMENT_LABELS: Record<(typeof WORKER_PAYMENT_METHODS)[number], string> = {
  mtn_momo: "MTN MoMo", telecel_cash: "Telecel Cash", airteltigo_money: "AirtelTigo Money", bank: "Bank transfer", cash: "Cash",
};
const phone = z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, "Enter a valid phone number.");
export const workerProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(120), phone,
  location: z.string().trim().min(2).max(200),
  emergency_name: z.string().trim().max(120).default(""),
  emergency_phone: z.union([z.literal(""), phone]).default(""),
  skills: z.string().trim().max(1000).default(""), availability: z.string().trim().max(500).default(""),
  payment_method: z.enum(WORKER_PAYMENT_METHODS),
  account_name: z.string().trim().max(120).default(""),
  account_number: z.string().trim().max(40).default(""),
  bank_name: z.string().trim().max(120).default(""), bank_branch: z.string().trim().max(120).default(""),
}).superRefine((p, ctx) => {
  if (p.payment_method === "cash") return;
  if (p.account_name.length < 2) ctx.addIssue({ code: "custom", path: ["account_name"], message: "Enter the recipient's registered name." });
  if (p.payment_method === "bank") {
    if (!p.bank_name) ctx.addIssue({ code: "custom", path: ["bank_name"], message: "Enter your bank name." });
    if (!/^[\dA-Za-z -]{4,40}$/.test(p.account_number)) ctx.addIssue({ code: "custom", path: ["account_number"], message: "Enter a valid bank account number." });
  } else if (!phone.safeParse(p.account_number).success) ctx.addIssue({ code: "custom", path: ["account_number"], message: "Enter your mobile money number." });
});
export type WorkerProfileInput = z.infer<typeof workerProfileSchema>;
export function paymentDestination(p: WorkerProfileInput) {
  return { method: p.payment_method, account_name: p.payment_method === "cash" ? "" : p.account_name, account_number: p.payment_method === "cash" ? "" : p.account_number, bank_name: p.payment_method === "bank" ? p.bank_name : "", bank_branch: p.payment_method === "bank" ? p.bank_branch : "" };
}