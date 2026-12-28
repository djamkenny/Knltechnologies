import type { SupermarketProduct } from "./supermarket.functions";
import { parseCsv } from "./destinations.server";

/** Owner-hosted Home & Style catalogue (public Google Sheet, USD prices). */
const SHEET_ID = "17ZBILD9YpIgX4vGO2G12Rpd8kSNX-43R";
const GHS_PER_USD = 12;
const TTL_MS = 5 * 60 * 1000;

let cache: { at: number; rows: SupermarketProduct[] } | null = null;

function money(v: string | undefined) {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

async function skuToUuid(sku: string) {
  const buf = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`knl-sheet:${sku}`)),
  );
  buf[6] = (buf[6]! & 0x0f) | 0x50;
  buf[8] = (buf[8]! & 0x3f) | 0x80;
  const h = Array.from(buf.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

export async function listSheetProducts(): Promise<SupermarketProduct[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows;
  try {
    const res = await fetch(
      `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv`,
    );
    if (!res.ok) throw new Error(`Sheet ${res.status}`);
    const table = parseCsv(await res.text());
    const headerIdx = table.findIndex((r) => (r[0] ?? "").trim().startsWith("SKU"));
    if (headerIdx < 0) throw new Error("Header row not found");
    const out: SupermarketProduct[] = [];
    let sort = 1000;
    for (const r of table.slice(headerIdx + 1)) {
      const sku = (r[0] ?? "").trim();
      const name = (r[1] ?? "").trim();
      if (!/^SKU-/i.test(sku) || !name) continue;
      const category = (r[3] ?? "").trim();
      const [top, sub] = category.split(">").map((s) => s.trim());
      out.push({
        id: await skuToUuid(sku),
        name,
        description: [(r[2] ?? "").trim(), sub].filter(Boolean).join(" · ") || null,
        aisle: top || "Electronics",
        brand: null,
        unit: sku,
        price: Math.round(money(r[4]) * GHS_PER_USD * 100) / 100,
        currency: "GHS",
        image_url: null,
        stock: Math.max(0, Math.floor(money(r[6]))),
        featured: false,
        sort: sort++,
        active: true,
        giveaway_product_id: null,
      });
    }
    cache = { at: Date.now(), rows: out };
    return out;
  } catch (err) {
    console.error("Home & Style sheet read failed:", (err as Error).message);
    return cache?.rows ?? [];
  }
}
