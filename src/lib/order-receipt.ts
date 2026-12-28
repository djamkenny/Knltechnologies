import { KNL_PHONE, KNL_WHATSAPP } from "@/lib/knl-contact";
import { money } from "@/lib/market-embed";

export interface ReceiptData {
  id: string;
  customer_name: string;
  email: string;
  phone?: string;
  address?: string;
  note?: string;
  currency: string;
  items: { name: string; qty: number; unit_price: number }[];
}

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Builds and downloads the buyer's order receipt as an HTML file. */
export function downloadOrderReceipt(o: ReceiptData) {
  const origin = window.location.origin;
  const total = o.items.reduce((s, i) => s + i.unit_price * i.qty, 0);
  const rows = o.items
    .map((i) => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>${esc(money(i.unit_price, o.currency))}</td></tr>`)
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>KnL Mall receipt ${esc(o.id)}</title><style>body{font-family:Arial,sans-serif;max-width:640px;margin:32px auto;color:#111;padding:0 16px}h1{margin:0}table{width:100%;border-collapse:collapse;margin:16px 0}td,th{border:1px solid #ccc;padding:6px;text-align:left}.box{border:2px solid #111;padding:12px;margin:16px 0;word-break:break-all}</style></head><body>
<h1>KnL Mall — Order receipt</h1><p>Phone: ${KNL_PHONE} · WhatsApp: ${KNL_WHATSAPP}<br>${esc(origin)}</p>
<div class="box"><strong>Order ID:</strong> ${esc(o.id)}<br><strong>Date:</strong> ${esc(new Date().toLocaleString())}</div>
<h3>Customer</h3><p>${esc(o.customer_name)}<br>${esc(o.email)}${o.phone ? "<br>" + esc(o.phone) : ""}${o.address ? "<br>" + esc(o.address) : ""}</p>
<table><tr><th>Item</th><th>Qty</th><th>Unit price</th></tr>${rows}</table>
<p><strong>Total: ${esc(money(total, o.currency))}</strong></p>${o.note ? `<p>Note: ${esc(o.note)}</p>` : ""}
<p>Track your order, no account needed: ${esc(origin)}/track?id=${esc(o.id)}</p></body></html>`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  a.download = `knlmall-receipt-${o.id.slice(0, 8)}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
