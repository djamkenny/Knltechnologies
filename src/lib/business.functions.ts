import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireScope } from "@/lib/account-scope.server";

/**
 * Business management data for one partner account (sales, stock, customers,
 * expenses). Partners are locked to their own account; admins may pass
 * `partnerId`, or `internal: true` for KnL's own workspace (which also folds in
 * Home & Style shop orders and products).
 */
type Target = { partnerId?: string | undefined; internal?: boolean | undefined };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function resolveTarget(supabase: any, userId: string, t: Target) {
  let scope;
  try {
    scope = await requireScope(supabase, userId);
  } catch (e) {
    // Verified self-registered users get their workspace on first visit.
    const { ensureWorkspace } = await import("@/lib/workspace.server");
    if (!(await ensureWorkspace(userId))) throw e;
    scope = await requireScope(supabase, userId);
  }
  if (!scope.isAdmin && (t.internal || (t.partnerId && t.partnerId !== scope.partnerId))) throw new Error("You can only access your own account.");
  let partnerId = scope.partnerId;
  if (scope.isAdmin && t.partnerId) partnerId = t.partnerId;
  if (scope.isAdmin && t.internal) {
    const { data } = await supabase.from("partners").select("id").eq("is_internal", true).limit(1).maybeSingle();
    partnerId = data?.id ?? partnerId;
  }
  if (!partnerId) throw new Error("No business account linked to this login.");
  const { data: p } = await supabase.from("partners").select("id, name, is_internal").eq("id", partnerId).maybeSingle();
  return { partnerId, partnerName: (p?.name as string) ?? "Business", internal: Boolean(p?.is_internal) && scope.isAdmin };
}

export type BizSale = { id: string; source: "manual" | "shop" | "storefront"; customer: string | null; phone: string | null; item: string; qty: number; amount: number; currency: string; status: string; date: string };
export type BizProduct = { id: string; source: "manual" | "storefront" | "shop"; name: string; sku: string | null; unit_cost: number; price: number; stock: number | null; reorder_level: number; currency: string };
export type BizExpense = { id: string; category: string; description: string; amount: number; currency: string; date: string };
export type BizCustomer = { key: string; name: string; phone: string | null; email: string | null; orders: number; spent: number; last: string; lead: boolean };

export const getBusinessOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: Target) => ({ partnerId: typeof d?.partnerId === "string" ? d.partnerId : undefined, internal: Boolean(d?.internal) }))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const t = await resolveTarget(sb, context.userId, data);

    const { modulesForPartner } = await import("./business-modules.server");
    const modules = await modulesForPartner(t.partnerId);
    const [salesR, expR, prodR, usersR, leadsR] = await Promise.all([
      sb.from("business_sales").select("*").eq("partner_id", t.partnerId).order("sold_on", { ascending: false }).limit(500),
      sb.from("business_expenses").select("*").eq("partner_id", t.partnerId).order("spent_on", { ascending: false }).limit(500),
      sb.from("business_products").select("*").eq("partner_id", t.partnerId).order("name"),
      sb.from("profiles").select("id").eq("partner_id", t.partnerId),
      sb.from("leads").select("id, contact_name, company, email, phone, status, created_at, listing_id, payload").eq("partner_id", t.partnerId).order("created_at", { ascending: false }).limit(300),
    ]);

    const sales: BizSale[] = (modules.enabled.includes("orders") || modules.enabled.includes("reports") || modules.enabled.includes("finance") ? salesR.data ?? [] : []).map((s) => ({
      id: s.id, source: "manual", customer: s.customer_name, phone: s.customer_phone, item: s.item, qty: s.qty,
      amount: Number(s.amount), currency: s.currency, status: s.status, date: s.sold_on,
    }));
    const products: BizProduct[] = (modules.enabled.includes("products") || modules.enabled.includes("reports") ? prodR.data ?? [] : []).map((p) => ({
      id: p.id, source: "manual", name: p.name, sku: p.sku, unit_cost: Number(p.unit_cost), price: Number(p.price),
      stock: p.stock, reorder_level: p.reorder_level, currency: p.currency,
    }));

    // Storefront listings owned by this account's logins.
    const userIds = (usersR.data ?? []).map((u) => u.id);
    if (userIds.length && modules.enabled.includes("store") && (modules.enabled.includes("products") || modules.enabled.includes("reports"))) {
      const { data: stores } = await sb.from("storefronts").select("id").in("user_id", userIds);
      const storeIds = (stores ?? []).map((s) => s.id);
      if (storeIds.length) {
        const { data: listings } = await sb.from("store_services").select("id, title, price, currency, stock, kind").in("store_id", storeIds).eq("active", true).limit(500);
        for (const l of listings ?? [])
          products.push({ id: l.id, source: "storefront", name: l.title, sku: null, unit_cost: 0, price: Number(l.price ?? 0), stock: l.stock, reorder_level: 3, currency: l.currency ?? "GHS" });
      }
    }

    // Storefront purchase requests become pending storefront orders.
    const leads = modules.enabled.includes("leads") || modules.enabled.includes("orders") ? leadsR.data ?? [] : [];
    for (const l of leads) {
      if (!l.listing_id || !modules.enabled.includes("store") || !modules.enabled.includes("orders")) continue;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const payload = (l.payload ?? {}) as any;
      sales.push({
        id: `lead-${l.id}`, source: "storefront", customer: l.contact_name, phone: l.phone,
        item: String(payload.listing_title ?? payload.item ?? "Storefront request"), qty: Number(payload.qty ?? 1) || 1,
        amount: Number(payload.price ?? payload.total ?? 0) || 0, currency: String(payload.currency ?? "GHS"),
        status: l.status === "won" ? "paid" : "pending", date: l.created_at.slice(0, 10),
      });
    }

    // KnL's own workspace also runs the Home & Style shop.
    if (t.internal) {
      const [ordersR, shopR] = await Promise.all([
        sb.from("supermarket_orders").select("id, customer_name, phone, items, total, currency, status, created_at").order("created_at", { ascending: false }).limit(500),
        sb.from("supermarket_products").select("id, name, price, currency, stock").eq("active", true).limit(1000),
      ]);
      for (const o of ordersR.data ?? []) {
        const items = Array.isArray(o.items) ? (o.items as { name?: string; qty?: number }[]) : [];
        sales.push({
          id: `shop-${o.id}`, source: "shop", customer: o.customer_name, phone: o.phone,
          item: items.map((i) => i.name).filter(Boolean).join(", ") || "Home & Style order",
          qty: items.reduce((a, i) => a + (Number(i.qty) || 1), 0) || 1, amount: Number(o.total), currency: o.currency,
          status: o.status === "delivered" ? "delivered" : o.status === "cancelled" ? "cancelled" : o.status === "pending" ? "pending" : "paid",
          date: o.created_at.slice(0, 10),
        });
      }
      for (const p of shopR.data ?? [])
        products.push({ id: p.id, source: "shop", name: p.name, sku: null, unit_cost: 0, price: Number(p.price), stock: p.stock, reorder_level: 5, currency: p.currency });
    }
    sales.sort((a, b) => b.date.localeCompare(a.date));

    const expenses: BizExpense[] = (modules.enabled.includes("finance") || modules.enabled.includes("reports") ? expR.data ?? [] : []).map((e) => ({
      id: e.id, category: e.category, description: e.description, amount: Number(e.amount), currency: e.currency, date: e.spent_on,
    }));

    // Customers derived from sales and non-purchase leads.
    const map = new Map<string, BizCustomer>();
    for (const s of sales) {
      if (!s.customer && !s.phone) continue;
      const key = (s.phone || s.customer || "").toLowerCase();
      const c = map.get(key) ?? { key, name: s.customer ?? s.phone ?? "Customer", phone: s.phone, email: null, orders: 0, spent: 0, last: s.date, lead: false };
      c.orders += 1;
      if (s.status !== "cancelled") c.spent += s.amount;
      if (s.date > c.last) c.last = s.date;
      map.set(key, c);
    }
    for (const l of leads) {
      if (l.listing_id) continue;
      const key = (l.phone || l.email || l.contact_name || l.id).toLowerCase();
      if (map.has(key)) continue;
      map.set(key, { key, name: l.contact_name || l.company || "Lead", phone: l.phone, email: l.email, orders: 0, spent: 0, last: l.created_at.slice(0, 10), lead: true });
    }

    return { modules, partnerName: t.partnerName, partnerId: t.partnerId, internal: t.internal, sales, products, expenses, customers: [...map.values()].sort((a, b) => b.last.localeCompare(a.last)) };
  });

const num = (v: unknown) => Math.max(0, Number(v) || 0);
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const saveBusinessRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: "sale" | "expense" | "product"; target?: Target; values: Record<string, unknown>; id?: string | undefined }) => {
    if (!["sale", "expense", "product"].includes(d?.kind)) throw new Error("Invalid record");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,data.kind === "sale" ? "orders" : data.kind === "expense" ? "finance" : "products");
    const sb = context.supabase;
    const t = await resolveTarget(sb, context.userId, data.target ?? {});
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const v = (data.values ?? {}) as any;
    let res;
    if (data.kind === "sale") {
      const status = ["pending", "paid", "delivered", "cancelled"].includes(String(v.status)) ? String(v.status) : "pending";
      const row = { partner_id: t.partnerId, item: str(v.item) || "Sale", customer_name: str(v.customer) || null, customer_phone: str(v.phone, 40) || null, qty: Math.max(1, Math.round(num(v.qty))), amount: num(v.amount), status, sold_on: str(v.date, 10) || new Date().toISOString().slice(0, 10), created_by: context.userId };
      res = data.id ? await sb.from("business_sales").update({ status }).eq("id", data.id).eq("partner_id", t.partnerId) : await sb.from("business_sales").insert(row);
    } else if (data.kind === "expense") {
      const row = { partner_id: t.partnerId, category: str(v.category, 40) || "other", description: str(v.description) || "Expense", amount: num(v.amount), spent_on: str(v.date, 10) || new Date().toISOString().slice(0, 10), created_by: context.userId };
      res = await sb.from("business_expenses").insert(row);
    } else {
      const row = { partner_id: t.partnerId, name: str(v.name) || "Product", sku: str(v.sku, 60) || null, unit_cost: num(v.unit_cost), price: num(v.price), stock: Math.round(Number(v.stock) || 0), reorder_level: Math.round(num(v.reorder_level)) };
      res = data.id ? await sb.from("business_products").update(row).eq("id", data.id).eq("partner_id", t.partnerId) : await sb.from("business_products").insert(row);
    }
    if (res.error) return { ok: false, error: "Could not save this record." };
    return { ok: true, error: null };
  });

export const deleteBusinessRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: "sale" | "expense" | "product"; id: string; target?: Target }) => d)
  .handler(async ({ data, context }) => {
    const { assertUserModule } = await import("./business-modules.server");
    await assertUserModule(context.supabase,context.userId,data.kind === "sale" ? "orders" : data.kind === "expense" ? "finance" : "products");
    const sb = context.supabase;
    const t = await resolveTarget(sb, context.userId, data.target ?? {});
    const table = data.kind === "sale" ? "business_sales" : data.kind === "expense" ? "business_expenses" : "business_products";
    const { error } = await sb.from(table).delete().eq("id", data.id).eq("partner_id", t.partnerId);
    return { ok: !error, error: error ? "Could not delete." : null };
  });
