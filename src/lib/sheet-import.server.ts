/**
 * Server-only helper: read a public Google Sheet and map its rows into
 * product/listing records. Shared by the store-owner sheet import and the
 * admin Home & Style catalogue import.
 */
import { parseSheetShareUrl, readSheetFromShareUrl } from "./destinations.server";

export interface SheetProduct {
  name: string;
  description: string | null;
  price: number;
  currency: "GHS" | "USD";
  category: string | null;
  image_url: string | null;
  stock: number | null;
}

const NAME_KEYS = ["name", "title", "product", "product name", "item", "item name"];
const DESC_KEYS = ["description", "details", "about", "desc"];
const PRICE_KEYS = ["price", "price (ghs)", "price (usd)", "amount", "cost", "ghs", "usd", "price ghs", "price usd"];
const CATEGORY_KEYS = ["category", "aisle", "section", "collection", "type"];
const IMAGE_KEYS = ["image", "image url", "image_url", "photo", "picture", "img"];
const STOCK_KEYS = ["stock", "qty", "quantity", "in stock", "available"];
const CURRENCY_KEYS = ["currency", "curr"];

function indexOf(headers: string[], keys: string[]): number {
  const lowered = headers.map((h) => h.trim().toLowerCase());
  for (const key of keys) {
    const exact = lowered.indexOf(key);
    if (exact >= 0) return exact;
  }
  // Fall back to a "starts with" match so "Price (GHS)" still maps.
  for (const key of keys) {
    const partial = lowered.findIndex((h) => h.startsWith(key));
    if (partial >= 0) return partial;
  }
  return -1;
}

function money(v: string | undefined): number {
  const n = Number(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function cell(row: string[], idx: number): string {
  return idx >= 0 ? (row[idx] ?? "").trim() : "";
}

export function mapSheetProducts(headers: string[], rows: string[][]): SheetProduct[] {
  const nameIdx = indexOf(headers, NAME_KEYS);
  if (nameIdx < 0) return [];
  const descIdx = indexOf(headers, DESC_KEYS);
  const priceIdx = indexOf(headers, PRICE_KEYS);
  const catIdx = indexOf(headers, CATEGORY_KEYS);
  const imgIdx = indexOf(headers, IMAGE_KEYS);
  const stockIdx = indexOf(headers, STOCK_KEYS);
  const currIdx = indexOf(headers, CURRENCY_KEYS);
  const priceHeader = (headers[priceIdx] ?? "").toLowerCase();

  const out: SheetProduct[] = [];
  for (const row of rows.slice(0, 300)) {
    const name = cell(row, nameIdx);
    if (!name || name.length < 2) continue;
    const currencyRaw = cell(row, currIdx).toLowerCase();
    const currency: "GHS" | "USD" =
      currencyRaw.includes("usd") || currencyRaw === "$" || (!currencyRaw && priceHeader.includes("usd"))
        ? "USD"
        : "GHS";
    const stockRaw = cell(row, stockIdx);
    const stock = stockRaw ? Math.max(0, Math.floor(money(stockRaw))) : null;
    const image = cell(row, imgIdx);
    out.push({
      name: name.slice(0, 120),
      description: cell(row, descIdx).slice(0, 800) || null,
      price: money(cell(row, priceIdx)),
      currency,
      category: cell(row, catIdx).slice(0, 60) || null,
      image_url: /^https?:\/\//i.test(image) ? image.slice(0, 600) : null,
      stock,
    });
  }
  return out;
}

export async function fetchSheetProducts(
  url: string,
): Promise<{ ok: true; products: SheetProduct[] } | { ok: false; error: string }> {
  const parsed = parseSheetShareUrl(url);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const result = await readSheetFromShareUrl(url);
  if (!result.ok) return { ok: false, error: result.error };
  if (result.data.headers.length === 0) {
    return { ok: false, error: "That sheet looks empty — add a header row and your products." };
  }
  const products = mapSheetProducts(result.data.headers, result.data.rows);
  if (products.length === 0) {
    return {
      ok: false,
      error: 'No product rows found. The sheet needs a "Name" column, plus Price, Description, Category, Image and Stock columns.',
    };
  }
  return { ok: true, products };
}
