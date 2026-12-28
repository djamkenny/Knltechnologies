import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveTarget } from "@/lib/business.functions";
import { setupDone } from "@/lib/business-os";

type T = { internal?: boolean | undefined };
const tgt = (d: unknown): T => ({ internal: Boolean((d as T | undefined)?.internal) });

export type OsTask = { id: string; title: string; detail: string | null; module: string; priority: string; week: number; done: boolean };

export const getOsHome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(tgt)
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const t = await resolveTarget(sb, context.userId, data);
    const { modulesForPartner } = await import("./business-modules.server");
    const modules = await modulesForPartner(t.partnerId);
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const [prof, tasks, sales, prods, leads, chans, me] = await Promise.all([
      sb.from("business_profiles").select("*").eq("partner_id", t.partnerId).maybeSingle(),
      sb.from("business_tasks").select("id,title,detail,module,priority,week,done").eq("partner_id", t.partnerId).order("week").order("created_at"),
      sb.from("business_sales").select("amount,status,customer_phone,customer_name").eq("partner_id", t.partnerId).gte("sold_on", since.slice(0, 10)),
      sb.from("business_products").select("id", { count: "exact", head: true }).eq("partner_id", t.partnerId),
      sb.from("leads").select("id", { count: "exact", head: true }).eq("partner_id", t.partnerId).gte("created_at", since),
      sb.from("social_channels").select("platform,account_label,status").eq("partner_id", t.partnerId),
      sb.from("profiles").select("full_name,email").eq("id", context.userId).maybeSingle(),
    ]);
    const s = (modules.enabled.some(x => ["orders","finance","reports"].includes(x)) ? sales.data ?? [] : []).filter((x) => x.status !== "cancelled");
    const customers = new Set(s.map((x) => x.customer_phone || x.customer_name).filter(Boolean));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const meRow = me.data as any;
    return {
      modules,
      partnerName: t.partnerName,
      userName: String(meRow?.full_name || meRow?.email || "there").split(/[\s@]/)[0],
      profile: prof.data ? { business_type: prof.data.industry || prof.data.business_type, stage: prof.data.stage, location: prof.data.location, industry: prof.data.industry, account: (prof.data.account ?? {}) as Record<string, string>, documents: (prof.data.documents ?? []) as { name: string; at: string; summary: string }[], completed: setupDone(prof.data) } : null,
      tasks: ((tasks.data ?? []) as OsTask[]).filter(x => modules.enabled.includes(x.module as typeof modules.enabled[number])),
      stats: { sales: s.reduce((a, x) => a + Number(x.amount), 0), customers: customers.size, products: modules.enabled.includes("products") ? prods.count ?? 0 : 0, leads: modules.enabled.includes("leads") ? leads.count ?? 0 : 0 },
      channels: (modules.enabled.includes("social") ? chans.data ?? [] : []).map((c) => ({ platform: c.platform, label: c.account_label, status: c.status })),
    };
  });

export const toggleOsTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; done: boolean }) => d)
  .handler(async ({ data, context }) => {
    const { data: task, error: readError } = await context.supabase.from("business_tasks").select("module,partner_id").eq("id", data.id).maybeSingle();
    if (readError || !task) throw new Error("Task not available.");
    const target = await resolveTarget(context.supabase, context.userId, {partnerId:task.partner_id});
    if (target.partnerId !== task.partner_id) throw new Error("Task not available.");
    const { assertUserModule } = await import("./business-modules.server");
    const { moduleCatalogue } = await import("./business-modules");
    const module = moduleCatalogue.find(x => x.key === task.module);
    if (!module) throw new Error("Task module is not available.");
    await assertUserModule(context.supabase, context.userId, module.key);
    const { error } = await context.supabase.from("business_tasks").update({ done: Boolean(data.done) }).eq("id", data.id);
    return { ok: !error };
  });

export const getAgentMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(tgt)
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "agent");
    const t = await resolveTarget(context.supabase, context.userId, data);
    const { data: rows } = await context.supabase.from("agent_messages").select("id,role,content,created_at").eq("partner_id", t.partnerId).order("created_at").limit(200);
    return rows ?? [];
  });

export const sendAgentMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { text: string; internal?: boolean }) => {
    const text = String(d?.text ?? "").trim().slice(0, 2000);
    if (!text) throw new Error("Type a message first.");
    return { text, internal: Boolean(d.internal) };
  })
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase, context.userId, "agent");
    const t = await resolveTarget(sb, context.userId, data);
    await sb.from("agent_messages").insert({ partner_id: t.partnerId, role: "user", content: data.text });
    const [hist, prof, sales, prods, tasks] = await Promise.all([
      sb.from("agent_messages").select("role,content").eq("partner_id", t.partnerId).order("created_at", { ascending: false }).limit(20),
      sb.from("business_profiles").select("industry,stage,location,account,doc_analysis").eq("partner_id", t.partnerId).maybeSingle(),
      sb.from("business_sales").select("item,amount,status,sold_on").eq("partner_id", t.partnerId).order("sold_on", { ascending: false }).limit(30),
      sb.from("business_products").select("name,price,unit_cost,stock").eq("partner_id", t.partnerId).limit(40),
      sb.from("business_tasks").select("title,done,module").eq("partner_id", t.partnerId).limit(40),
    ]);
    const { modulesForPartner } = await import("./business-modules.server");
    const modules = await modulesForPartner(t.partnerId);
    const ctx = JSON.stringify({ enabledModules: modules.enabled, instruction: "Never recommend or execute disabled modules", business: t.partnerName, profile: prof.data, recentSales: modules.enabled.includes("orders") ? sales.data : [], products: modules.enabled.includes("products") ? prods.data : [], roadmap: (tasks.data ?? []).filter(task => modules.enabled.some(module => module === task.module)) }).slice(0, 12000);
    let reply: string;
    try {
      reply = await runAgent(ctx, (hist.data ?? []).reverse());
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      return { ok: false, error: /402|credit/i.test(msg) ? "AI credits are used up. Please top up to keep using the agent." : /429/.test(msg) ? "The agent is busy. Try again in a minute." : "The agent could not answer right now." };
    }
    const newTasks = [...reply.matchAll(/^TASK:\s*(.+)$/gim)].map((m) => (m[1] ?? "").trim().slice(0, 140)).slice(0, 8);
    const clean = reply.replace(/^TASK:.*$/gim, "").trim();
    const content = newTasks.length ? `${clean}\n\n**Added to your roadmap:**\n${newTasks.map((x) => `- ${x}`).join("\n")}` : clean;
    await sb.from("agent_messages").insert({ partner_id: t.partnerId, role: "assistant", content });
    if (newTasks.length) await sb.from("business_tasks").insert(newTasks.map((title) => ({ partner_id: t.partnerId, title, module: "agent", priority: "medium", week: 1, source: "agent" })));
    return { ok: true, error: null };
  });

async function runAgent(ctx: string, history: { role: string; content: string }[]) {
  const { runBusinessAgent } = await import("@/lib/business-agent.server");
  return runBusinessAgent(ctx, history);
}

export type ClientDeliverable = { id: string; title: string; category: string; done_at: string; note: string | null; files: { id: string; kind: string; name: string | null; url: string | null; note: string | null }[] };

export const getClientDeliverables = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(tgt)
  .handler(async ({ data, context }) => {
    const t = await resolveTarget(context.supabase, context.userId, data);
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await sb.from("client_project_tasks").select("id,title,category,status,updated_at,review_note").eq("partner_id", t.partnerId).order("updated_at", { ascending: false }).limit(50);
    const all = rows ?? [];
    const doneRows = all.filter((r) => r.status === "done").slice(0, 12);
    const inProgress = all.filter((r) => r.status !== "done").length;
    const ids = doneRows.map((r) => r.id);
    const { data: files } = ids.length ? await sb.from("team_task_files").select("id,task_id,kind,file_name,link_url,storage_path,note").in("task_id", ids) : { data: [] };
    const signed = await Promise.all((files ?? []).map(async (f) => ({
      id: f.id as string, task_id: f.task_id as string, kind: f.kind as string, name: f.file_name as string | null, note: f.note as string | null,
      url: f.storage_path ? (await sb.storage.from("team-work").createSignedUrl(f.storage_path, 3600)).data?.signedUrl ?? null : (f.link_url as string | null),
    })));
    const items: ClientDeliverable[] = doneRows.map((r) => ({ id: r.id, title: r.title, category: r.category, done_at: r.updated_at, note: r.review_note, files: signed.filter((f) => f.task_id === r.id).map(({ task_id: _t, ...f }) => f) }));
    return { items, inProgress };
  });
