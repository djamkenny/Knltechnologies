// Server-only: Brevo (via connector gateway) + AI writer for admin email marketing.
const GATEWAY = "https://connector-gateway.lovable.dev/brevo";

export const BRANDS = {
  knl_tech: { name: "KnL Technology", url: "https://knlmall.knltechnologies.com/knl", accent: "#0f766e" },
  knl_mall: { name: "KnL Mall", url: "https://knlmall.knltechnologies.com", accent: "#b45309" },
  knl_studio: { name: "KNL Studio", url: "https://knlmall.knltechnologies.com/knl-studio", accent: "#111827" },
} as const;
export type BrandKey = keyof typeof BRANDS;

export async function brevo<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const lovable = process.env["LOVABLE_API_KEY"];
  const key = process.env["BREVO_API_KEY"];
  if (!lovable || !key) throw new Error("Brevo is not connected yet.");
  const res = await fetch(`${GATEWAY}${path}`, {
    method: init.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${lovable}`,
      "X-Connection-Api-Key": key,
    },
    body: init.body === undefined ? null : JSON.stringify(init.body),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error(`Brevo ${path} [${res.status}]: ${text}`);
    let msg = text;
    try { msg = (JSON.parse(text) as { message?: string }).message ?? text; } catch { /* raw */ }
    throw new Error(`Brevo [${res.status}]: ${msg.slice(0, 300)}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Wrap campaign body in the brand frame with the required unsubscribe link. */
export function wrapHtml(brand: BrandKey, preheader: string, body: string) {
  const b = BRANDS[brand];
  return `<!doctype html><html><body style="margin:0;background:#ffffff;font-family:Arial,sans-serif;color:#1f2937">
<span style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</span>
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">
<tr><td style="border-top:4px solid ${b.accent};padding:20px 0 8px;font-size:18px;font-weight:bold">${b.name}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;padding:8px 0 24px">${body}</td></tr>
<tr><td style="border-top:1px solid #e5e7eb;padding-top:14px;font-size:12px;color:#6b7280">
You are receiving this from ${b.name}. <a href="${b.url}" style="color:#6b7280">Visit us</a> · <a href="{{ unsubscribe }}" style="color:#6b7280">Unsubscribe</a>
</td></tr></table></td></tr></table></body></html>`;
}

/** Strip scripts/handlers from AI or admin-written HTML. */
export function sanitize(html: string) {
  return html
    .replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

export async function writeEmail(brand: BrandKey, brief: string) {
  const b = BRANDS[brand];
  {
    const { ownChat } = await import("@/lib/ai-routing.server");
    const own = await ownChat(
      `You write marketing emails for ${b.name} (Ghana-based; ${b.url}). Warm, clear, concrete, no hype, no invented prices or facts beyond the brief. Body HTML uses only <p>, <h2>, <ul>, <li>, <strong>, <a href> and one call-to-action link styled as a button (inline style, background ${b.accent}, white text, padding 12px 20px, border-radius 4px, text-decoration none). Reply with ONLY a JSON object: {"subject": string, "preheader": string, "body_html": string}.`,
      brief,
    );
    if (own !== null) {
      const m = own.match(/\{[\s\S]*\}/);
      const j = JSON.parse(m?.[0] ?? "{}") as { subject?: string; preheader?: string; body_html?: string };
      if (!j.subject || !j.body_html) throw new Error("Your AI provider returned an unusable email. Try again.");
      return { subject: j.subject, preheader: j.preheader ?? "", body_html: sanitize(j.body_html) };
    }
  }
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("The AI writer is not configured.");
  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: "openai/gpt-6-astra",
      stream: true,
      store: false,
      reasoning: { effort: "low" },
      input: [
        {
          role: "system",
          content: `You write marketing emails for ${b.name} (Ghana-based; ${b.url}). KnL Technology = business automation & growth services; KnL Mall = online marketplace of local stores; KNL Studio = AI film/video creation studio. Warm, clear, concrete, no hype, no invented prices or facts beyond the brief. Body HTML uses only <p>, <h2>, <ul>, <li>, <strong>, <a href> and one call-to-action link styled as a button (inline style, background ${b.accent}, white text, padding 12px 20px, border-radius 4px, text-decoration none). No <html>/<body>, no unsubscribe text.`,
        },
        { role: "user", content: brief },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "email",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["subject", "preheader", "body_html"],
            properties: { subject: { type: "string" }, preheader: { type: "string" }, body_html: { type: "string" } },
          },
        },
      },
    }),
  });
  if (!res.ok || !res.body) {
    const t = await res.text().catch(() => "");
    if (res.status === 402) throw new Error("AI credits are exhausted. Top up in Settings → Plans & credits.");
    if (res.status === 429) throw new Error("The AI writer is busy — try again in a minute.");
    throw new Error(`AI writer failed (${res.status}). ${t.slice(0, 160)}`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const l of lines) {
      if (!l.startsWith("data: ")) continue;
      try {
        const e = JSON.parse(l.slice(6)) as { type?: string; delta?: string };
        if (e.type === "response.output_text.delta" && e.delta) out += e.delta;
      } catch { /* keepalive */ }
    }
  }
  const parsed = JSON.parse(out) as { subject: string; preheader: string; body_html: string };
  return { ...parsed, body_html: sanitize(parsed.body_html) };
}
