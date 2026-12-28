import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveTarget } from "@/lib/business.functions";
import { roadmapFor, setupDone } from "@/lib/business-os";

const accountSchema = z.object({
  owner_name: z.string().trim().max(120).default(""),
  phone: z.string().trim().max(30).default(""),
  whatsapp: z.string().trim().max(30).default(""),
  location: z.string().trim().max(120).default(""),
  goal: z.string().trim().max(300).default(""),
});

async function ensureRoadmap(sb: any, partnerId: string) {
  const { data: p } = await sb.from("business_profiles").select("*").eq("partner_id", partnerId).maybeSingle();
  if (!p || setupDone(p).length < 4 || p.plan_started_on) return;
  const a = (p.account ?? {}) as Record<string, string>;
  const tasks = roadmapFor({ 1: { location: a["location"] ?? "", category: p.industry }, 5: { whatsapp: a["whatsapp"] ?? "" }, 6: { focus: a["goal"] ?? "" } });
  const { modulesForPartner } = await import("./business-modules.server");
  const modules = await modulesForPartner(partnerId);
  const enabledTasks = tasks.filter(x => modules.enabled.includes(x.module as typeof modules.enabled[number]));
  await sb.from("business_tasks").delete().eq("partner_id", partnerId).eq("source", "plan");
  await sb.from("business_tasks").insert(enabledTasks.map((x) => ({ ...x, partner_id: partnerId, source: "plan" })));
  await sb.from("business_profiles").update({ plan_started_on: new Date().toISOString().slice(0, 10) }).eq("partner_id", partnerId);
}

/** Save any part of the new account setup: account details, stage or industry. */
export const saveOsSetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    account: accountSchema.optional(),
    stage: z.string().trim().max(60).optional(),
    industry: z.string().trim().max(80).optional(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const t = await resolveTarget(sb, context.userId, {});
    const row: Record<string, unknown> = { partner_id: t.partnerId, updated_at: new Date().toISOString() };
    if (data.account) { row["account"] = data.account; row["location"] = data.account.location; }
    if (data.stage !== undefined) row["stage"] = data.stage;
    if (data.industry !== undefined) { row["industry"] = data.industry; row["business_type"] = data.industry; }
    const { error } = await sb.from("business_profiles").upsert(row as never);
    if (error) return { ok: false, error: "Could not save. Try again." };
    await ensureRoadmap(sb, t.partnerId);
    return { ok: true, error: null };
  });

/** Read an uploaded business document (PDF or image) with AI and store what it learned. */
export const analyseBusinessDoc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    filename: z.string().trim().min(1).max(200),
    mime: z.enum(["application/pdf", "image/png", "image/jpeg", "image/webp"]),
    base64: z.string().min(10).max(14_000_000),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const t = await resolveTarget(sb, context.userId, {});
    const { data: p } = await sb.from("business_profiles").select("*").eq("partner_id", t.partnerId).maybeSingle();
    const { ownSdkModel } = await import("@/lib/ai-routing.server");
    let own: Awaited<ReturnType<typeof ownSdkModel>> = null;
    try { own = await ownSdkModel(); } catch (e) { return { ok: false, error: (e as Error).message }; }
    const apiKey = process.env["LOVABLE_API_KEY"] ?? "";
    if (!own && !apiKey) return { ok: false, error: "The AI service is not configured." };
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText } = await import("ai");
    const provider = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey, headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
    const part = data.mime === "application/pdf"
      ? { type: "file" as const, filename: data.filename, data: data.base64, mediaType: "application/pdf" }
      : { type: "image" as const, image: new URL(`data:${data.mime};base64,${data.base64}`) };
    const prior = (p?.doc_analysis as string | undefined) ?? "";
    let summary = "";
    try {
      const r = streamText({
        model: own ?? provider.responses("openai/gpt-6-astra"),
        system: "You analyse small-business documents (registration certificates, business plans, price lists, invoices, financial records) for businesses in Ghana. Extract only what the document shows. Never invent facts.",
        messages: [{ role: "user", content: [
          { type: "text", text: `Document "${data.filename}" for ${t.partnerName}.${prior ? ` Earlier notes about this business:\n${prior.slice(0, 3000)}` : ""}\n\nWrite a concise markdown brief with these headings: Document type, What the business does, Products/services & prices, Customers & market, Registration/compliance details, Money (revenue, costs, figures), Risks or gaps, 3 recommended next steps. Write "Not shown" where the document has nothing.` },
          part,
        ] }] as never,
        providerOptions: own ? {} : { openai: { forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", store: false, include: ["reasoning.encrypted_content"] } },
      });
      summary = (await r.text).trim();
    } catch (e) {
      const msg = String((e as Error).message);
      return { ok: false, error: /402|credit/i.test(msg) ? "AI credits are used up. Please top up to analyse documents." : /429/.test(msg) ? "The AI is busy. Try again in a minute." : "The document could not be analysed. Try a clearer PDF or photo." };
    }
    if (!summary) return { ok: false, error: "The AI returned nothing for this document." };
    const docs = [...(((p?.documents ?? []) as { name: string; at: string; summary: string }[])), { name: data.filename, at: new Date().toISOString(), summary }].slice(-10);
    const combined = docs.map((d) => `### ${d.name}\n${d.summary}`).join("\n\n").slice(-20000);
    const { error } = await sb.from("business_profiles").upsert({ partner_id: t.partnerId, documents: docs, doc_analysis: combined, updated_at: new Date().toISOString() } as never);
    if (error) return { ok: false, error: "Could not save the analysis." };
    await ensureRoadmap(sb, t.partnerId);
    return { ok: true, error: null, summary };
  });

export const removeBusinessDoc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ index: z.number().int().min(0).max(20) }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const t = await resolveTarget(sb, context.userId, {});
    const { data: p } = await sb.from("business_profiles").select("documents").eq("partner_id", t.partnerId).maybeSingle();
    const docs = ((p?.documents ?? []) as { name: string; summary: string }[]).filter((_, i) => i !== data.index);
    await sb.from("business_profiles").update({ documents: docs, doc_analysis: docs.map((d) => `### ${d.name}\n${d.summary}`).join("\n\n") } as never).eq("partner_id", t.partnerId);
    return { ok: true };
  });
