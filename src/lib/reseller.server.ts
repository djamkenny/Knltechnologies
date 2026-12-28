import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Releases the units of a paid combo order into the buyer's resale stock.
 * Safe to call twice — it does nothing once the order is already released.
 */
export async function releaseComboOrder(
  admin: SupabaseClient,
  orderId: string,
  reference?: string,
): Promise<{ ok: boolean; error?: string }> {
  const { data: order } = await admin
    .from("combo_orders")
    .select("id, buyer_id, combo_id, qty, released, status")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return { ok: false, error: "Order not found" };
  const row = order as {
    id: string;
    buyer_id: string;
    combo_id: string;
    qty: number;
    released: boolean;
  };
  if (row.released) return { ok: true };

  const { data: items } = await admin
    .from("combo_items")
    .select("product_id, name, image_url, qty, suggested_unit_price")
    .eq("combo_id", row.combo_id);

  const { data: combo } = await admin
    .from("combos")
    .select("id, name, currency, suggested_unit_price, stock")
    .eq("id", row.combo_id)
    .maybeSingle();
  const comboRow = combo as {
    name: string;
    currency: string;
    suggested_unit_price: number;
    stock: number;
  } | null;

  const lines = (items ?? []) as {
    product_id: string | null;
    name: string;
    image_url: string | null;
    qty: number;
    suggested_unit_price: number;
  }[];

  if (lines.length) {
    const productIds = lines.map((l) => l.product_id).filter((id): id is string => Boolean(id));
    const { data: products } = productIds.length
      ? await admin
          .from("supermarket_products")
          .select("id, description")
          .in("id", productIds)
      : { data: [] };
    const descriptions = new Map(
      ((products ?? []) as { id: string; description: string | null }[]).map((p) => [
        p.id,
        p.description ?? "",
      ]),
    );

    await admin.from("reseller_inventory").insert(
      lines.map((line) => ({
        owner_id: row.buyer_id,
        order_id: row.id,
        combo_id: row.combo_id,
        product_id: line.product_id,
        name: line.name,
        description: line.product_id ? (descriptions.get(line.product_id) ?? "") : "",
        image_url: line.image_url,
        suggested_price: Number(line.suggested_unit_price || comboRow?.suggested_unit_price || 0),
        currency: comboRow?.currency ?? "GHS",
        qty_total: Math.max(1, line.qty) * Math.max(1, row.qty),
      })) as never,
    );
  }

  await admin
    .from("combo_orders")
    .update({
      released: true,
      status: "paid",
      paid_at: new Date().toISOString(),
      ...(reference ? { payment_ref: reference } : {}),
    })
    .eq("id", row.id);

  if (comboRow) {
    await admin
      .from("combos")
      .update({ stock: Math.max(0, Number(comboRow.stock ?? 0) - Math.max(1, row.qty)) })
      .eq("id", row.combo_id);
  }

  return { ok: true };
}
