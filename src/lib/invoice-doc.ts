import { formatMoney } from "@/lib/plans";

export interface InvoiceDoc {
  id: string;
  label: string;
  amount: number;
  currency: string;
  due_date: string | null;
  status: string;
  reference?: string | null;
  clientName: string;
  clientContact?: string | null;
  issuer?: string;
}

const issuerDefault = "KnL Technologies";

function esc(v: string) {
  return v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

export function invoiceNumber(doc: InvoiceDoc) {
  return `INV-${doc.id.slice(0, 8).toUpperCase()}`;
}

/** A self-contained printable invoice page (Save as PDF from the print dialog). */
export function invoiceHtml(doc: InvoiceDoc) {
  const issuer = doc.issuer ?? issuerDefault;
  const money = formatMoney(doc.amount, doc.currency);
  const rows: [string, string][] = [
    ["Invoice", invoiceNumber(doc)],
    ["Issued to", doc.clientName],
    ...(doc.clientContact ? ([["Contact", doc.clientContact]] as [string, string][]) : []),
    ["Due date", doc.due_date ?? "On receipt"],
    ["Status", doc.status.replace(/_/g, " ")],
    ...(doc.reference ? ([["Reference", doc.reference]] as [string, string][]) : []),
  ];

  return `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<title>${esc(invoiceNumber(doc))} — ${esc(issuer)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  * { box-sizing: border-box; }
  body { margin:0; padding:48px; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color:#111; background:#fff; }
  .sheet { max-width:720px; margin:0 auto; border:1px solid #e5e5e5; padding:40px; }
  h1 { font-size:20px; letter-spacing:-0.01em; margin:0; }
  .muted { color:#6b7280; }
  .label { font-size:10px; letter-spacing:.16em; text-transform:uppercase; color:#6b7280; }
  table { width:100%; border-collapse:collapse; margin-top:28px; font-size:14px; }
  td { padding:10px 0; border-bottom:1px solid #eee; vertical-align:top; }
  td:last-child { text-align:right; font-variant-numeric: tabular-nums; }
  .total { margin-top:28px; display:flex; justify-content:space-between; align-items:baseline; border-top:2px solid #111; padding-top:14px; }
  .total strong { font-size:22px; font-variant-numeric: tabular-nums; }
  footer { margin-top:36px; font-size:11px; color:#6b7280; line-height:1.6; }
  @media print { body { padding:0; } .sheet { border:0; } }
</style></head><body>
<div class="sheet">
  <div class="label">${esc(issuer)}</div>
  <h1>${esc(doc.label)}</h1>
  <p class="muted" style="margin:6px 0 0;font-size:13px;">${esc(invoiceNumber(doc))}</p>
  <table>
    ${rows.map(([k, v]) => `<tr><td class="muted">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}
  </table>
  <div class="total"><span class="label">Amount due</span><strong>${esc(money)}</strong></div>
  <footer>
    Payable by mobile money, bank transfer or card. Quote ${esc(invoiceNumber(doc))} on your payment
    so it can be matched to your account.<br />Thank you for working with ${esc(issuer)}.
  </footer>
</div>
<script>window.addEventListener("load", function () { setTimeout(function(){ window.print(); }, 250); });</script>
</body></html>`;
}

/** Opens the printable invoice so the user can save it as a PDF. */
export function downloadInvoice(doc: InvoiceDoc) {
  const w = window.open("", "_blank", "noopener,width=880,height=1000");
  if (!w) return false;
  w.document.write(invoiceHtml(doc));
  w.document.close();
  return true;
}

export function invoiceSummary(doc: InvoiceDoc) {
  return [
    `${invoiceNumber(doc)} — ${doc.label}`,
    `Amount: ${formatMoney(doc.amount, doc.currency)}`,
    `Due: ${doc.due_date ?? "on receipt"}`,
    `Billed to: ${doc.clientName}`,
  ].join("\n");
}

/** Share via the device share sheet, falling back to the clipboard. */
export async function shareInvoice(doc: InvoiceDoc): Promise<"shared" | "copied" | "failed"> {
  const text = invoiceSummary(doc);
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (nav.share) {
    try {
      await nav.share({ title: invoiceNumber(doc), text });
      return "shared";
    } catch {
      /* user cancelled or unsupported — fall through to copy */
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
