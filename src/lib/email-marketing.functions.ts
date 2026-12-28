import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminScope } from "@/lib/account-scope.server";
import { BRANDS, brevo, sanitize, wrapHtml, writeEmail, type BrandKey } from "@/lib/email-marketing.server";

const BRAND_KEYS = Object.keys(BRANDS) as BrandKey[];
export const AUDIENCES = ["clients", "studio", "newsletter", "import"] as const;
type Audience = (typeof AUDIENCES)[number];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function brandOf(v: unknown): BrandKey {
  if (typeof v !== "string" || !BRAND_KEYS.includes(v as BrandKey)) throw new Error("Unknown brand");
  return v as BrandKey;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function admin(context: any) {
  await requireAdminScope(context.supabase, context.userId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const getEmailOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    const [{ data: campaigns }, { data: contacts }] = await Promise.all([
      db.from("email_campaigns").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("email_contacts").select("id,email,name,brand,source,created_at").order("created_at", { ascending: false }).limit(2000),
    ]);
    let senders: { email: string; name: string; active: boolean }[] = [];
    let domains: { domain_name: string; authenticated: boolean; verified: boolean }[] = [];
    let brevoError: string | null = null;
    try {
      const [s, d] = await Promise.all([
        brevo<{ senders: { email: string; name: string; active: boolean }[] }>("/senders"),
        brevo<{ domains: { domain_name: string; authenticated: boolean; verified: boolean }[] }>("/senders/domains"),
      ]);
      senders = s.senders ?? [];
      domains = d.domains ?? [];
    } catch (e) {
      brevoError = e instanceof Error ? e.message : "Brevo unavailable";
    }
    return { campaigns: campaigns ?? [], contacts: contacts ?? [], senders, domains, brevoError };
  });

export const saveCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id?: string | undefined; brand: string; name: string; subject: string; preheader: string; body_html: string; sender_email: string | null; audiences: string[]; scheduled_at: string | null }) => ({
    ...d,
    brand: brandOf(d.brand),
    name: String(d.name || "Untitled campaign").slice(0, 160),
    subject: String(d.subject ?? "").slice(0, 200),
    preheader: String(d.preheader ?? "").slice(0, 200),
    body_html: sanitize(String(d.body_html ?? "")).slice(0, 100_000),
    audiences: (d.audiences ?? []).filter((a): a is Audience => (AUDIENCES as readonly string[]).includes(a)),
  }))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const row = { brand: data.brand, name: data.name, subject: data.subject, preheader: data.preheader, body_html: data.body_html, sender_email: data.sender_email, audiences: data.audiences, scheduled_at: data.scheduled_at, updated_at: new Date().toISOString() };
    if (data.id) {
      const { data: cur } = await db.from("email_campaigns").select("status").eq("id", data.id).maybeSingle();
      if (cur && cur.status !== "draft" && cur.status !== "failed") throw new Error("Sent or scheduled campaigns can't be edited.");
      const { error } = await db.from("email_campaigns").update({ ...row, status: "draft", error: null }).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: ins, error } = await db.from("email_campaigns").insert({ ...row, created_by: context.userId }).select("id").single();
    if (error) throw new Error(error.message);
    return { id: ins.id as string };
  });

export const deleteCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { data: c } = await db.from("email_campaigns").select("brevo_campaign_id,status").eq("id", data.id).maybeSingle();
    if (c?.brevo_campaign_id && c.status === "scheduled") {
      await brevo(`/emailCampaigns/${c.brevo_campaign_id}`, { method: "DELETE" }).catch(() => null);
    }
    await db.from("email_campaigns").delete().eq("id", data.id);
    return { ok: true };
  });

export const generateEmailCopy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { brand: string; brief: string }) => ({ brand: brandOf(d.brand), brief: String(d.brief ?? "").slice(0, 3000) }))
  .handler(async ({ data, context }) => {
    await admin(context);
    if (data.brief.trim().length < 5) throw new Error("Describe what the email is about.");
    return writeEmail(data.brand, data.brief);
  });

export const importContacts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { brand: string; rows: { email: string; name?: string | undefined }[] }) => ({
    brand: brandOf(d.brand),
    rows: (d.rows ?? []).slice(0, 5000).map((r) => ({ email: String(r.email ?? "").trim().toLowerCase(), name: r.name ? String(r.name).slice(0, 120) : null })).filter((r) => EMAIL_RE.test(r.email)),
  }))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    if (!data.rows.length) throw new Error("No valid email addresses found.");
    const uniq = [...new Map(data.rows.map((r) => [r.email, r])).values()];
    const { error } = await db.from("email_contacts").upsert(uniq.map((r) => ({ ...r, brand: data.brand, source: "import" })), { onConflict: "email,brand", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return { added: uniq.length };
  });

export const deleteContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    await db.from("email_contacts").delete().eq("id", data.id);
    return { ok: true };
  });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function collectAudience(db: any, brand: BrandKey, audiences: Audience[]) {
  const out = new Map<string, string | null>();
  const add = (email?: string | null, name?: string | null) => {
    const e = (email ?? "").trim().toLowerCase();
    if (EMAIL_RE.test(e) && !out.has(e)) out.set(e, name ?? null);
  };
  if (audiences.includes("clients")) {
    const { data: p } = await db.from("partners").select("contact_email,contact_name").eq("is_internal", false);
    (p ?? []).forEach((r: { contact_email: string | null; contact_name: string | null }) => add(r.contact_email, r.contact_name));
    const { data: pr } = await db.from("profiles").select("email,full_name").not("partner_id", "is", null);
    (pr ?? []).forEach((r: { email: string | null; full_name: string | null }) => add(r.email, r.full_name));
  }
  if (audiences.includes("studio")) {
    const [{ data: m }, { data: r }] = await Promise.all([
      db.from("studio_members").select("email"),
      db.from("studio_access_requests").select("email,name"),
    ]);
    (m ?? []).forEach((x: { email: string }) => add(x.email));
    (r ?? []).forEach((x: { email: string; name: string }) => add(x.email, x.name));
  }
  const src = audiences.filter((a) => a === "newsletter" || a === "import");
  if (src.length) {
    const { data: c } = await db.from("email_contacts").select("email,name").eq("brand", brand).in("source", src);
    (c ?? []).forEach((x: { email: string; name: string | null }) => add(x.email, x.name));
  }
  return [...out].map(([email, name]) => ({ email, name }));
}

export const previewAudienceSize = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { brand: string; audiences: string[] }) => ({ brand: brandOf(d.brand), audiences: (d.audiences ?? []).filter((a): a is Audience => (AUDIENCES as readonly string[]).includes(a)) }))
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    return { count: (await collectAudience(db, data.brand, data.audiences)).length };
  });

async function ensureFolder() {
  const f = await brevo<{ folders?: { id: number; name: string }[] }>("/contacts/folders?limit=50&offset=0");
  const hit = f.folders?.find((x) => x.name === "KnL campaigns");
  if (hit) return hit.id;
  return (await brevo<{ id: number }>("/contacts/folders", { method: "POST", body: { name: "KnL campaigns" } })).id;
}

export const sendCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const db = await admin(context);
    const { data: c } = await db.from("email_campaigns").select("*").eq("id", data.id).maybeSingle();
    if (!c) throw new Error("Campaign not found");
    if (c.status === "sent" || c.status === "scheduled") throw new Error("This campaign was already sent or scheduled.");
    if (!c.subject || !c.body_html) throw new Error("Add a subject and email body first.");
    if (!c.sender_email) throw new Error("Choose a sender address.");
    if (!c.audiences.length) throw new Error("Choose at least one audience.");
    const brand = c.brand as BrandKey;
    try {
      const people = await collectAudience(db, brand, c.audiences as Audience[]);
      if (!people.length) throw new Error("The chosen audiences have no contacts yet.");
      const folderId = await ensureFolder();
      const list = await brevo<{ id: number }>("/contacts/lists", { method: "POST", body: { name: `${BRANDS[brand].name} · ${c.name} · ${new Date().toISOString().slice(0, 16)}`, folderId } });
      for (let i = 0; i < people.length; i += 1000) {
        await brevo("/contacts/import", {
          method: "POST",
          body: {
            listIds: [list.id],
            updateExistingContacts: true,
            emptyContactsAttributes: false,
            jsonBody: people.slice(i, i + 1000).map((p) => ({ email: p.email, attributes: p.name ? { FIRSTNAME: p.name.split(" ")[0] } : {} })),
          },
        });
      }
      // Contact import is processed by Brevo in the background; leave at least 10 minutes.
      const earliest = Date.now() + 10 * 60_000;
      const when = new Date(Math.max(earliest, c.scheduled_at ? new Date(c.scheduled_at).getTime() : 0));
      const camp = await brevo<{ id: number }>("/emailCampaigns", {
        method: "POST",
        body: {
          name: `${BRANDS[brand].name} · ${c.name}`,
          subject: c.subject,
          previewText: c.preheader || undefined,
          sender: { name: BRANDS[brand].name, email: c.sender_email },
          htmlContent: wrapHtml(brand, c.preheader, c.body_html),
          recipients: { listIds: [list.id] },
          scheduledAt: when.toISOString(),
        },
      });
      await db.from("email_campaigns").update({ status: "scheduled", brevo_campaign_id: camp.id, recipients: people.length, scheduled_at: when.toISOString(), error: null, updated_at: new Date().toISOString() }).eq("id", c.id);
      return { ok: true, recipients: people.length, scheduled_at: when.toISOString() };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Send failed";
      await db.from("email_campaigns").update({ status: "failed", error: msg }).eq("id", c.id);
      throw new Error(msg);
    }
  });

export const refreshCampaignStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin(context);
    const { data: rows } = await db.from("email_campaigns").select("id,brevo_campaign_id").in("status", ["scheduled", "sent"]).not("brevo_campaign_id", "is", null).limit(50);
    for (const r of rows ?? []) {
      try {
        const info = await brevo<{ status: string; statistics?: { globalStats?: Partial<Record<'sent'|'delivered'|'uniqueViews'|'uniqueClicks'|'unsubscriptions'|'hardBounces'|'softBounces', number>> } }>(`/emailCampaigns/${r.brevo_campaign_id}?statistics=globalStats`);
        const g = info.statistics?.globalStats ?? {};
        await db.from("email_campaigns").update({
          status: info.status === "sent" ? "sent" : "scheduled",
          stats: { sent: g.sent ?? 0, delivered: g.delivered ?? 0, opened: g.uniqueViews ?? 0, clicked: g.uniqueClicks ?? 0, unsubscribed: g.unsubscriptions ?? 0, bounced: (g.hardBounces ?? 0) + (g.softBounces ?? 0) },
        }).eq("id", r.id);
      } catch { /* keep last stats */ }
    }
    return { ok: true };
  });

export const addSenderDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { domain: string }) => ({ domain: String(d.domain ?? "").trim().toLowerCase() }))
  .handler(async ({ data, context }) => {
    await admin(context);
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(data.domain)) throw new Error("Enter a domain like knltechnologies.com");
    try {
      await brevo("/senders/domains", { method: "POST", body: { name: data.domain } });
    } catch (e) {
      if (!/already/i.test(String(e))) throw e;
    }
    const info = await brevo<{ dns_records?: Record<string, { type: string; host_name: string; value: string; status: boolean }> }>(`/senders/domains/${data.domain}`);
    return { records: Object.values(info.dns_records ?? {}) };
  });

export const getDomainRecords = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { domain: string }) => d)
  .handler(async ({ data, context }) => {
    await admin(context);
    await brevo(`/senders/domains/${encodeURIComponent(data.domain)}/authenticate`, { method: "PUT" }).catch(() => null);
    const info = await brevo<{ authenticated?: boolean; dns_records?: Record<string, { type: string; host_name: string; value: string; status: boolean }> }>(`/senders/domains/${encodeURIComponent(data.domain)}`);
    return { authenticated: Boolean(info.authenticated), records: Object.values(info.dns_records ?? {}) };
  });

export const addSender = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { email: string; name: string }) => ({ email: String(d.email ?? "").trim().toLowerCase(), name: String(d.name ?? "").slice(0, 80) }))
  .handler(async ({ data, context }) => {
    await admin(context);
    if (!EMAIL_RE.test(data.email)) throw new Error("Enter a valid email");
    await brevo("/senders", { method: "POST", body: { email: data.email, name: data.name || "KnL" } });
    return { ok: true };
  });

/** Public newsletter signup. Inserts only; never reveals whether an email exists. */
export const subscribeNewsletter = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string; name?: string; brand: string }) => ({
    email: String(d.email ?? "").trim().toLowerCase().slice(0, 200),
    name: d.name ? String(d.name).slice(0, 120) : null,
    brand: brandOf(d.brand),
  }))
  .handler(async ({ data }) => {
    if (!EMAIL_RE.test(data.email)) throw new Error("Please enter a valid email address.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("email_contacts").upsert({ ...data, source: "newsletter" }, { onConflict: "email,brand", ignoreDuplicates: true });
    return { ok: true };
  });
