# KnL Engine — Automation Engine Workflow Specification

How the automation workflow must be built so it can consume the payload KnL Engine sends at
intake and deliver each lead to the destination the customer configured on the Setup page.

The existing workflow —

```text
Webhook → Code in JavaScript → AI Agent (Gemini chat model) → Code in JavaScript2
        → Switch (Rules) ──┬─ Append row in sheet  → HTTP Request
                           ├─ Append row in sheet1 → HTTP Request1
                           └─ Append row in sheet2 → HTTP Request2
```

— already has the right shape. Two things change:

1. Scoring thresholds and the destination for each tier are no longer hardcoded in the
   workflow. They arrive inside every lead payload, under `config`.
2. The three hardcoded "Append row in sheet" nodes become one generic dispatcher that
   reads the destination (and its credentials) the customer picked for that tier.

---

## 1. Round trip

```text
Landing page / API  ──▶  KnL Engine intake  ──▶  POST  ENGINE_INTAKE_URL   (this workflow)
                                                        │
                        score → tier → destination ─────┤
                                                        ▼
KnL Engine dashboard  ◀──  POST /api/public/engine/lead-status  (one call per stage)
```

KnL Engine stores the lead as `captured` before it calls the workflow, so `lead_id` always
exists. Every stage the workflow completes must be reported back, otherwise the live
flow panel on the dashboard stalls at Intake.

Base URL of the app: `https://lead-oasis-hub.lovable.app`

---

## 2. Inbound payload contract

`POST` to the intake webhook, `Content-Type: application/json`.

```jsonc
{
  "event": "lead.captured",
  "lead_id": "3f6c9f2e-1c4a-4a17-9d1b-9a4d2f7e5b10",  // UUID — echo this in every callback

  // Flat lead fields (also duplicated under "lead" for convenience)
  "company": "Northwind Realty",
  "contact_name": "Ada Mensah",
  "email": "ada@northwind.co",
  "phone": "+44 7700 900123",
  "team_size": "120",
  "message": "We need pricing and a demo before Q3.",
  "source": "oasis-landing",
  "channel": "Landing page",

  "lead": {
    "company": "Northwind Realty",
    "contact_name": "Ada Mensah",
    "email": "ada@northwind.co",
    "phone": "+44 7700 900123",
    "team_size": "120",
    "message": "We need pricing and a demo before Q3.",
    "source": "oasis-landing",
    "channel": "Landing page"
  },

  // Everything the customer configured on the Setup page
  "config": {
    "thresholds": { "tier1": 80, "tier2": 50 },

    // Which destination/queue each tier goes to. Keys are set by the Setup page.
    "routing": {
      "tier1": { "destination": "HubSpot CRM", "queue": "AE pod · Alpha" },
      "tier2": { "destination": "Airtable",    "queue": "Nurture" },
      "tier3": { "destination": "Google Sheets", "queue": "Archive" }
    },

    // Follow-up rules per tier
    "messaging": {
      "tier1": { "channel": "Brevo (Sendinblue)", "template": "Hi {{first_name}} …", "booking": "Cal.com" },
      "tier2": { "channel": "Brevo (Sendinblue)", "template": "Hi {{first_name}} …" },
      "tier3": { "channel": "Brevo (Sendinblue)", "template": "Thanks for getting in touch …" }
    },

    "sources": [
      { "provider": "landing", "label": "Custom Landing Pages / Webhooks",
        "status": "online", "config": { "endpoint": "https://…" },
        "credentials": { "secret": "whsec_…" } }
    ],

    "destinations": [
      { "provider": "HubSpot CRM", "label": "HubSpot CRM", "status": "online",
        "config": { "pipeline_id": "default", "owner_id": "1029384" },
        "credentials": { "token": "pat-na1-…" } },
      { "provider": "Airtable", "label": "Airtable", "status": "online",
        "config": { "base_id": "appXXXXXXXXXXXXXX", "table": "Warm pipeline" },
        "credentials": { "api_key": "pat…" } },
      { "provider": "Google Sheets", "label": "Google Sheets", "status": "online",
        "config": { "spreadsheet_id": "1BxiMVs0…", "tab": "leads" },
        "credentials": { "service_account": "{\"type\":\"service_account\",…}" } }
    ],

    "messaging_channels": [
      { "provider": "Brevo (Sendinblue)", "label": "Brevo", "status": "online",
        "config": { "list": "warm" }, "credentials": { "api_key": "xkeysib-…" } }
    ]
  }
}
```

Rules for the workflow:

- `config.destinations[]` is the only place credentials live. Never store provider
  credentials inside the workflow itself — a customer can change them at any time from
  Setup and the next lead will carry the new values.
- `config.routing.tierN.destination` matches a `destinations[].provider` string exactly.
- Any block may be empty (`{}` / `[]`) if the customer has not finished Setup. Fall back
  to defaults (see §4) and still report the stage back.

---

## 3. Node-by-node build

### 3.1 Webhook

- Method `POST`, path `realestate-inbound-leads`.
- Response mode: **immediately** (`{"ok":true}`). Scoring must not hold the HTTP call
  open — KnL Engine awaits this request during lead submission.
- Optional hardening: require an `apikey` header and compare against a static value.

### 3.2 Normalize (Code)

Flatten the payload once so every later node reads the same shape.

```js
const b = $json.body ?? $json;
const lead = b.lead ?? b;
const cfg  = b.config ?? {};

return [{
  json: {
    lead_id: b.lead_id,
    lead: {
      company:      lead.company      ?? '',
      contact_name: lead.contact_name ?? '',
      email:        lead.email        ?? '',
      phone:        lead.phone        ?? '',
      team_size:    lead.team_size    ?? '',
      message:      lead.message      ?? '',
      channel:      lead.channel      ?? 'unknown',
      source:       lead.source       ?? '',
    },
    thresholds: { tier1: cfg.thresholds?.tier1 ?? 75, tier2: cfg.thresholds?.tier2 ?? 45 },
    routing:    cfg.routing    ?? {},
    messaging:  cfg.messaging  ?? {},
    destinations: cfg.destinations ?? [],
    channels:     cfg.messaging_channels ?? [],
  }
}];
```

Guard: if `lead_id` is missing, branch straight to the error callback (§6) and stop.

### 3.3 AI Agent + Gemini chat model

The agent produces the intent score and the human-readable reasoning shown in the
dashboard's lead drawer. It must return **strict JSON only**.

System prompt:

```text
You are a B2B lead qualification engine. Score the lead 0-100 for buying intent and
fit, and explain each contribution in short factual lines.

Grading rubric (start at 18):
+22  business email domain (not gmail/yahoo/outlook/hotmail/icloud/proton)
+10  company name supplied
+8   reachable direct phone (7+ digits)
+20  headcount >= 200   |  +12  headcount 50-199   |  +4  headcount < 50
+8   per intent keyword in the message, capped at +24
     (demo, pricing, quote, buy, urgent, asap, contract, budget, migrate, trial)
+6   detailed enquiry body (>40 chars) when no keyword hit
Clamp the final score to 0-100.

Return ONLY this JSON, no prose, no code fences:
{"score": <int 0-100>, "reasoning": ["<line>", "..."]}
Maximum 6 reasoning lines, each under 200 characters.
```

User message: the normalized `lead` object as JSON.

Keep the rubric in the prompt — it mirrors the fallback scorer inside KnL Engine, so scores
stay consistent whether or not the workflow is running.

### 3.4 Parse & tier (Code)

```js
const raw = $json.output ?? $json.text ?? '';
let ai; try { ai = JSON.parse(String(raw).replace(/```json|```/g, '').trim()); }
catch { ai = { score: 30, reasoning: ['AI response unparseable — default score applied'] }; }

const prev  = $('Normalize').first().json;
const score = Math.max(0, Math.min(100, Math.round(Number(ai.score) || 0)));
const t     = prev.thresholds;
const tier  = score >= t.tier1 ? 1 : score >= t.tier2 ? 2 : 3;

return [{ json: { ...prev, score, reasoning: (ai.reasoning ?? []).slice(0, 6), tier } }];
```

Immediately after this node, fire the **`scored` callback** (§5).

### 3.5 Switch (mode: Rules)

Three outputs, on `{{ $json.tier }}`: `1`, `2`, `3` (fallback output → 3).
This replaces the previously hardcoded branches; the numbers now come from the
customer's own thresholds.

### 3.6 Resolve destination (Code — one per branch, or shared before Switch)

```js
const tier = $json.tier;
const want = $json.routing?.[`tier${tier}`]?.destination;
const dest = ($json.destinations ?? []).find(d => d.provider === want)
          ?? ($json.destinations ?? [])[0]        // fallback: first connected system
          ?? null;

return [{ json: { ...$json, destination: dest,
  routed_to: dest ? `${dest.label} · ${$json.routing?.[`tier${tier}`]?.queue ?? `Tier ${tier}`}`
                  : `Tier ${tier} — no destination connected` } }];
```

Fire the **`routed` callback** here (§5) with `routed_to`.

### 3.7 Deliver (HTTP Request per provider)

Switch again on `destination.provider` (or use one HTTP Request node with expressions).
All values come from `destination.config` / `destination.credentials`.

**Airtable**
```
POST https://api.airtable.com/v0/{{ $json.destination.config.base_id }}/{{ encodeURIComponent($json.destination.config.table) }}
Authorization: Bearer {{ $json.destination.credentials.api_key }}
{ "fields": { "Company": "…", "Name": "…", "Email": "…", "Phone": "…",
              "Score": {{ $json.score }}, "Tier": {{ $json.tier }},
              "Reasoning": "{{ $json.reasoning.join(' | ') }}", "Source": "…" } }
```

**Google Sheets** — use the Sheets node with a service-account credential built from
`destination.credentials.service_account`; spreadsheet `config.spreadsheet_id`, sheet
`config.tab`. Column order: created_at, company, contact_name, email, phone, channel,
source, score, tier, reasoning, routed_to.

**HubSpot CRM**
```
POST https://api.hubapi.com/crm/v3/objects/contacts
Authorization: Bearer {{ $json.destination.credentials.token }}
{ "properties": { "email": "…", "firstname": "…", "company": "…", "phone": "…",
                  "hs_lead_status": "NEW", "oasis_score": "{{ $json.score }}",
                  "oasis_tier": "{{ $json.tier }}", "hubspot_owner_id": "{{ $json.destination.config.owner_id }}" } }
```

**Notion Database**
```
POST https://api.notion.com/v1/pages
Authorization: Bearer {{ $json.destination.credentials.token }}
Notion-Version: 2022-06-28
{ "parent": { "database_id": "{{ $json.destination.config.database_id }}" },
  "properties": { "Name": { "title": [{ "text": { "content": "…" } }] },
                  "Email": { "email": "…" }, "Score": { "number": {{ $json.score }} },
                  "Tier": { "select": { "name": "Tier {{ $json.tier }}" } } } }
```

**Webhook / Custom CRM**
```
POST {{ $json.destination.config.url }}
Authorization: {{ $json.destination.credentials.auth_header }}
{ full normalized lead + score + tier + reasoning + routed_to }
```

If no destination resolved, skip delivery and post an `error` callback explaining that
no CRM is connected for that tier.

### 3.8 Follow-up messaging (optional branch)

`config.messaging.tierN` gives `channel`, `template` and (tier 1) `booking`. Look the
channel up in `config.messaging_channels` by `provider` and send with its
`credentials.api_key`. Replace `{{first_name}}` (first token of `contact_name`) and
`{{meeting_link}}` (booking link) before sending. Skip silently when no channel is
connected.

### 3.9 Delivered callback

After the destination call returns 2xx, fire the **`delivered` callback** (§5).

---

## 4. Defaults when Setup is incomplete

| Missing | Use |
|---|---|
| `thresholds` | tier1 = 75, tier2 = 45 |
| `routing.tierN` | first entry in `destinations` |
| `destinations` empty | skip delivery, post `error` with message "No destination connected" |
| `messaging` | skip follow-up |

---

## 5. Callback contract

```
POST https://lead-oasis-hub.lovable.app/api/public/engine/lead-status
Content-Type: application/json
apikey: sb_publishable_ior-HVvFUzLLaT83KPIgZw_8-y2xCFp
```

```jsonc
{
  "lead_id":  "3f6c9f2e-…",                 // required, UUID from intake
  "stage":    "scored",                      // scored | routed | delivered | error
  "score":    82,                            // scored only, 0-100 int
  "reasoning": ["Business domain @northwind.co (+22)", "…"],  // scored only, max 20
  "routed_to": "HubSpot CRM · AE pod · Alpha",                // routed only, max 120
  "message":  "Contact created in HubSpot"   // optional, max 400 — shown in the event log
}
```

Effect in the dashboard:

| stage | what KnL Engine does |
|---|---|
| `scored` | writes `score`, derives tier (≥75 → 1, ≥45 → 2, else 3), stores `reasoning`, moves the packet to Scoring |
| `routed` | writes `routed_to`, moves the packet to Routing |
| `delivered` | stamps `delivered_at`, moves the packet to Delivery |
| `error` | flags the lead and writes an error line into the event log |

Missing `apikey` → `401`. Bad body → `400`. Unknown `lead_id` → `500`.

---

## 6. Provisioning webhook (`ENGINE_PROVISION_URL`)

Pressing **Connect** on the Setup page posts this to the provisioning webhook:

```jsonc
{
  "event": "integration.connect",
  "kind": "source" | "destination" | "messaging",
  "provider": "HubSpot CRM",
  "label": "HubSpot CRM",
  "config":      { "pipeline_id": "default", "owner_id": "1029384" },
  "credentials": { "token": "pat-na1-…" }
}
```

The workflow should validate the credentials (a cheap authenticated GET against the
provider) and respond:

- `200` → KnL Engine marks the integration **online**.
- any non-2xx, with a short text body → KnL Engine marks it **error** and shows that body as
  the reason on the Setup card.

No response (endpoint unset) → the integration stays **pending**.

---

## 7. Error handling, retries, idempotency

- Put an error branch on every HTTP node: post `stage: "error"` with a `message` that
  names the provider and the status code.
- Retries: 3 attempts, exponential back-off, on 429/5xx only. Never retry a 4xx auth error —
  report it so the customer can fix the credential in Setup.
- Idempotency: key on `lead_id`. Re-running a lead must not create a duplicate CRM record —
  look up by email/`lead_id` first for HubSpot/Notion, or write the `lead_id` into a column
  for sheet-style destinations.
- Do not log credentials in workflow execution data.

---

## 8. Testing end to end

Submit a lead through the public intake endpoint:

```bash
curl -X POST https://lead-oasis-hub.lovable.app/api/public/engine/intake \
  -H 'Content-Type: application/json' \
  -H 'apikey: sb_publishable_ior-HVvFUzLLaT83KPIgZw_8-y2xCFp' \
  -d '{
    "company": "Northwind Realty",
    "contact_name": "Ada Mensah",
    "email": "ada@northwind.co",
    "phone": "+44 7700 900123",
    "channel": "API test",
    "source": "curl",
    "payload": { "message": "Need pricing and a demo urgently", "team_size": "120" }
  }'
```

Or use the landing page at `/capture`. Then watch the Overview → **Live data flow**
panel: the packet should step Intake → Scoring → Routing → Delivery as each callback
lands, with the reasoning lines visible in the lead drawer.

Simulate a callback by hand:

```bash
curl -X POST https://lead-oasis-hub.lovable.app/api/public/engine/lead-status \
  -H 'Content-Type: application/json' \
  -H 'apikey: sb_publishable_ior-HVvFUzLLaT83KPIgZw_8-y2xCFp' \
  -d '{"lead_id":"<uuid>","stage":"scored","score":82,"reasoning":["Business domain (+22)"]}'
```
