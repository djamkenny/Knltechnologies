import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { CALL_PURPOSES, buildCallPrompt, toE164, type CallPurpose } from "@/lib/voice-calls";

const VAPI = "https://api.vapi.ai";

export const listVoiceCalls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: calls }, { data: partners }, { data: stores }] = await Promise.all([
      supabaseAdmin.from("voice_calls").select("*").order("created_at", { ascending: false }).limit(50),
      supabaseAdmin.from("partners").select("id, name, contact_name, sector, plan").order("name").limit(500),
      supabaseAdmin.from("storefronts").select("id, display_name, whatsapp_number").order("display_name").limit(500),
    ]);
    return { calls: calls ?? [], partners: partners ?? [], stores: stores ?? [], ready: Boolean(process.env["VAPI_PRIVATE_KEY"] && process.env["VAPI_PHONE_NUMBER_ID"]) };
  });

export const startVoiceCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({
    partner_id: z.string().uuid().nullable(),
    store_id: z.string().uuid().nullable(),
    contact_name: z.string().trim().min(1).max(120),
    phone: z.string().trim().min(6).max(30),
    purpose: z.enum(Object.keys(CALL_PURPOSES) as [CallPurpose, ...CallPurpose[]]),
    notes: z.string().max(2000).optional(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const key = process.env["VAPI_PRIVATE_KEY"];
    const phoneNumberId = process.env["VAPI_PHONE_NUMBER_ID"];
    if (!key || !phoneNumberId) throw new Error("Calling isn't set up yet: the Vapi phone number is missing.");
    const number = toE164(data.phone);
    if (!number) throw new Error("That phone number doesn't look right.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let ctx = "";
    if (data.partner_id) {
      const { data: p } = await supabaseAdmin.from("partners").select("name, sector, plan").eq("id", data.partner_id).maybeSingle();
      if (p) ctx += `Business: ${p.name}${p.sector ? ` (${p.sector})` : ""}, plan: ${p.plan}.\n`;
    }
    if (data.store_id) {
      const { data: s } = await supabaseAdmin.from("storefronts").select("id, display_name, handle").eq("id", data.store_id).maybeSingle();
      if (s) {
        ctx += `Store: ${s.display_name} — https://knlmall.knltechnologies.com/market/${s.handle}\nProducts:\n`;
        const { data: items } = await supabaseAdmin.from("store_services").select("title, price, currency, stock").eq("store_id", s.id).order("sort").limit(10);
        for (const it of items ?? []) ctx += `- ${it.title} (${it.currency} ${it.price}${it.stock != null ? `, ${it.stock} in stock` : ""})\n`;
      }
    }

    const res = await fetch(`${VAPI}/call`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        phoneNumberId,
        customer: { number, name: data.contact_name },
        assistant: {
          firstMessage: `Hello, is this ${data.contact_name}? This is Ama calling from KnL Technologies. Do you have a quick minute?`,
          model: { provider: "openai", model: "gpt-4o-mini", messages: [{ role: "system", content: buildCallPrompt({ purpose: data.purpose, contactName: data.contact_name, context: ctx, notes: data.notes }) }] },
          voice: { provider: "vapi", voiceId: "Elliot" },
          endCallFunctionEnabled: true,
          maxDurationSeconds: 600,
        },
      }),
    });
    const body = await res.text();
    if (!res.ok) { console.error(`Vapi call failed [${res.status}]: ${body}`); throw new Error(`Vapi refused the call [${res.status}]: ${body.slice(0, 300)}`); }
    const call = JSON.parse(body) as { id: string; status?: string };
    await supabaseAdmin.from("voice_calls").insert({
      partner_id: data.partner_id, contact_name: data.contact_name, phone: number, purpose: data.purpose,
      notes: data.notes ?? null, vapi_call_id: call.id, status: call.status ?? "queued", created_by: context.userId,
    });
    return { ok: true };
  });

/** Refresh status/summary of recent unfinished calls from Vapi. */
export const refreshVoiceCalls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdminScope(context.supabase, context.userId);
    const key = process.env["VAPI_PRIVATE_KEY"];
    if (!key) return { updated: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: open } = await supabaseAdmin.from("voice_calls").select("id, vapi_call_id").neq("status", "ended").not("vapi_call_id", "is", null).limit(20);
    let updated = 0;
    for (const c of open ?? []) {
      const r = await fetch(`${VAPI}/call/${c.vapi_call_id}`, { headers: { Authorization: `Bearer ${key}` } });
      if (!r.ok) continue;
      const v = (await r.json()) as { status?: string; analysis?: { summary?: string }; endedReason?: string };
      await supabaseAdmin.from("voice_calls").update({ status: v.status ?? "unknown", summary: v.analysis?.summary ?? v.endedReason ?? null, updated_at: new Date().toISOString() }).eq("id", c.id);
      updated++;
    }
    return { updated };
  });
