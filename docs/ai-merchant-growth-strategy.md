# KnL AI Merchant Growth Strategy

**Status:** Implementation blueprint  
**Scope:** KnL Mall merchants, KnL Engine, and the KnL administration team  
**Primary outcome:** Help merchants acquire, convert, retain, and learn from customers more effectively through responsible AI and automation.

## Executive summary

KnL already has strong building blocks: merchant storefronts, products and services, lead capture and scoring, plan limits, brand profiles, AI-assisted social content, image and video generation, connected social channels, publishing records, marketplace orders, contact-click tracking, and operational dashboards.

The main limitation is not a lack of AI generation. It is the absence of a **closed growth loop**. Today, the system can create and distribute content, capture leads, and receive orders, but it cannot reliably connect a particular post or campaign to a click, lead, order, revenue amount, repeat purchase, or profit outcome. Without that connection, AI cannot learn what genuinely grows each merchant's business.

The recommended direction is therefore an **AI Merchant Growth Operating System**, not another standalone content generator. It should continuously:

1. understand the merchant and its customers;
2. identify the highest-value growth opportunity;
3. create fact-grounded campaigns and assets;
4. distribute them through connected channels;
5. answer and qualify enquiries quickly;
6. attribute conversions and verified revenue;
7. learn from results and recommend the next action.

The objective of “more than 1,000% growth” should be treated as a **long-term 10x ambition**, not a promise. No credible evidence supports guaranteeing that outcome for every merchant. KnL should measure actual lifts with controlled pilots, disclose sample sizes and time windows, and optimize for verified merchant revenue rather than vanity metrics.

---

## 1. What exists today

### 1.1 Merchant and commerce foundation

- Public, searchable merchant storefronts support products and services, merchant-controlled colors, light/dark presentation, and font styles.
- New published stores can appear in the market before they have active listings.
- Store purchase and booking requests are saved as seller-owned leads and delivered only to that store's configured destination.
- Public store and listing pages already have dedicated metadata, structured data, canonical links, and sitemap inclusion.
- Store reviews and WhatsApp contact clicks provide early trust and intent signals.

**Evidence:** `src/lib/market.functions.ts`, `src/lib/market-orders.functions.ts`, `src/routes/_authenticated/store.tsx`, `src/components/market/contact-clicks-panel.tsx`.

### 1.2 Lead intelligence and automation

- Leads are scored and assigned to three tiers using contact, business, intent, and message-quality signals.
- The engine records lead status, score, tier, reasoning, destination, delivery time, and operational events.
- Routing configuration is account-scoped and supports merchant-specific destinations.
- Tenant-owned store requests explicitly remove platform-level destinations, preventing another merchant's configuration from receiving them.
- The live dashboard already derives lead volume, qualification rate, tier share, delivery speed, channel quality, queues, throughput, and exceptions.

**Evidence:** `src/lib/lead-scoring.ts`, `src/lib/engine.server.ts`, `src/lib/oasis-live.ts`, `docs/automation-workflow.md`.

### 1.3 AI content and media

- Brand profiles supply audience, voice, tone, value propositions, calls to action, hashtags, language, and prohibited wording.
- Social copy generation uses structured briefs and factual listing/store context.
- Product image and vertical promotional video generation can use an exact product reference.
- Generated content is stored for review and can be edited before publishing.
- Content credits and monthly plan limits already provide a starting point for cost control.

**Evidence:** `src/lib/social.server.ts`, `src/lib/social.functions.ts`, `src/lib/marketing.functions.ts`, `src/lib/marketing.server.ts`, `src/lib/plans.ts`, `src/lib/entitlements.server.ts`.

### 1.4 Distribution and autonomous operation

- Connected pages support multiple delivery modes and server-side credential resolution.
- Posts can be sent to all connected pages or selected destinations.
- Publication attempts preserve status, error, external URL, and channel.
- A retry queue exists for failed automation deliveries.
- The Awareness Engine can create text, images, and videos on a schedule and optionally publish automatically.

**Evidence:** `src/components/oasis/social-channels.tsx`, `src/lib/social-publish.server.ts`, `src/lib/marketing-dispatch.server.ts`, `src/lib/webhook-queue.server.ts`, `src/lib/awareness.server.ts`.

### 1.5 Commercial controls

KnL Engine has three monthly plans with feature and usage limits:

| Plan | Current relevant allowance |
|---|---|
| Ignite | Manual drafts, 8 content items/month, 5 listings, 2 destinations |
| Engine | Automated AI content, 16 content items/month, 25 listings, 3 destinations |
| Enterprise | Unlimited content, listings, destinations, and history |

This is a solid base for packaging new growth capabilities. AI media and automatic campaigns, however, need their own explicit cost and frequency limits rather than relying only on a general content count.

---

## 2. The strategic gap

### 2.1 Content is generated, but outcomes are not learned

`social_publications` records whether a post was delivered and sometimes its public URL. It does not yet store reach, views, watch time, engagement, link clicks, attributed enquiries, conversions, revenue, or creative cost. The content engine therefore cannot distinguish a post that merely published successfully from one that produced profitable growth.

### 2.2 Admin marketing is centralized

The main Marketing Studio intentionally resolves to a designated KnL house account. It can promote shops and listings across the marketplace, but it is not yet a complete merchant self-service growth workspace. The partner-scoped content board is a useful foundation, but merchant-level campaign intelligence, attribution, recommendations, and ROI are still missing.

### 2.3 Data is operational rather than customer-lifecycle oriented

The system tracks leads and delivery well, but the commercial lifecycle needs explicit stages such as contacted, qualified, quoted, won, fulfilled, refunded, and repeat customer. Orders need line values, payment and fulfilment states, and a stable link back to campaign, click, and lead.

### 2.4 Automation is not yet adaptive

The Awareness Engine rotates through fixed themes. It does not rank topics, offers, products, audiences, posting times, or creative formats using observed results. Automatic publishing can repeat activity, but it cannot yet compound learning.

### 2.5 Merchant outcomes are not the primary dashboard

Current dashboards excel at pipeline operations. Merchants also need a compact commercial answer to four questions:

- What generated revenue?
- What should I do next?
- Which customers need attention?
- Is KnL producing more value than it costs?

---

## 3. North Star and the responsible 10x ambition

### 3.1 North Star

Use **Verified Merchant Revenue Delivered (VMRD)** per active merchant per month as the primary metric.

```text
VMRD = sum of paid, non-refunded order value and merchant-confirmed won lead value
       that carries a valid KnL attribution trail
```

“Verified” is essential. A submitted order form, generated post, or WhatsApp click is not revenue. Revenue becomes verified only after payment confirmation or a merchant-confirmed won outcome.

### 3.2 Metric tree

```text
Verified Merchant Revenue Delivered
├── Qualified demand
│   ├── Store and listing views
│   ├── Product/service enquiries
│   ├── Qualified lead rate
│   └── Cost per qualified lead
├── Conversion
│   ├── Median first-response time
│   ├── Enquiry → order rate
│   ├── Checkout/payment completion
│   └── Average order value
├── Retention
│   ├── Fulfilment completion
│   ├── Verified review rating
│   ├── Repeat-purchase rate
│   └── Reactivation rate
├── Marketing efficiency
│   ├── Attributed revenue per campaign
│   ├── Cost per creative and campaign
│   ├── Return on marketing spend
│   └── Incremental lift against control
└── Platform health
    ├── Active merchants
    ├── Merchant retention and upgrades
    ├── Publish/delivery success
    └── Zero cross-merchant data incidents
```

### 3.3 How to frame 1,000% growth

Use this language internally and externally:

> KnL's 10x growth objective is a long-term platform ambition achieved through compounding improvements across discovery, response speed, conversion, repeat purchase, and merchant retention. It is not a guaranteed result for any individual merchant.

A possible route to large growth is multiplicative, not a single “AI lift.” For example, more qualified traffic multiplied by better conversion, larger orders, and more repeat purchases can produce a large cumulative effect over several years. Every stage must nevertheless be proven independently.

Never publish a growth claim without the baseline, cohort, period, sample size, and whether the result is absolute or relative.

---

## 4. Target operating model: the Merchant Growth Loop

```text
Merchant facts and consent
          ↓
Growth diagnosis → campaign plan → assets and offers → approved distribution
      ↑                                                   ↓
Next-best action ← learning and experiments ← revenue attribution ← sales/fulfilment
```

### 4.1 Understand

Build a **Merchant Growth Profile** from verified facts:

- business category, location, target customers, products/services, pricing, margins, stock and fulfilment constraints;
- brand voice, approved claims, prohibited wording, logos, colors, reference media;
- connected channels, audience size, past campaign results and best posting windows;
- sales stages, typical deal value, response capacity and repeat-purchase cycle;
- explicit permissions for generation, personalization, messaging, and automatic publishing.

AI may suggest missing values, but the merchant must confirm material business facts. Generated claims should never be treated as facts.

### 4.2 Diagnose

Create a daily **Growth Opportunity Score** across the funnel:

- discovery gap: weak listing quality, low impressions, poor search terms;
- conversion gap: high views but low enquiries or orders;
- response gap: slow replies or unworked high-intent leads;
- retention gap: customers due for repurchase or reactivation;
- content gap: stale channels, poor format mix, or creative fatigue;
- trust gap: incomplete profile, missing proof, weak review coverage;
- operational gap: low stock, delivery failures, disconnected channels.

The score should produce no more than three ranked, plain-language next actions. Recommendations must state the supporting evidence and expected metric—not just “AI says so.”

### 4.3 Plan

The **Growth Planner** converts merchant goals and constraints into a rolling four-week plan:

- campaign objective and measurable hypothesis;
- target audience and offer;
- selected products or services;
- channel and format mix;
- publishing calendar and follow-up sequence;
- expected cost and plan/credit consumption;
- primary outcome and guardrail metrics.

The plan should distinguish organic content, direct messaging, marketplace merchandising, retention campaigns, and paid media. These are different growth mechanisms and must not share one undifferentiated success score.

### 4.4 Create

Evolve the current content generator into a **Creative Studio with variants**:

- create text, image, video, carousel/storyboard, listing copy, offer pages, and response scripts;
- ground every output in the merchant profile and selected listing;
- preserve exact product appearance when a reference image is supplied;
- generate small purposeful variants—headline, hook, CTA, format, or offer—each linked to one hypothesis;
- run pre-publication checks for unsupported claims, price mismatch, missing CTA, unsafe wording, incorrect aspect ratio, and brand inconsistency;
- preserve a human-editable draft and a record of what the merchant approved.

Do not generate dozens of arbitrary variants. Generate the minimum needed to learn one decision.

### 4.5 Distribute

Use the existing connected-channel layer as the single publishing system:

- publish to all or selected connected destinations;
- generate channel-specific copy and media dimensions;
- append campaign and creative attribution parameters to every KnL-owned link;
- enforce per-channel frequency limits and quiet periods;
- use approval by default, then allow explicit campaign-level automatic publishing;
- pause all automated publishing immediately from one merchant control;
- use idempotency keys so retries cannot double-post.

High-impact additions should prioritize the channels merchants actually use for discovery and conversion. WhatsApp Business and Google Business Profile deserve first-class evaluation alongside the existing Facebook, Instagram, LinkedIn, X, and TikTok routes.

### 4.6 Convert

Create an **AI Sales Concierge** for enquiries and orders:

- draft an immediate acknowledgement using the correct product, price, availability, location, and merchant policy;
- answer only from merchant-approved knowledge;
- qualify need, timing, budget, and contact preference;
- assign and escalate high-intent leads;
- remind the merchant when a lead is unworked;
- suggest a reply, quote, or next action rather than silently changing commercial terms;
- hand off to a person on uncertainty, complaint, refund, payment, or sensitive request.

The key operational goal is to respond in minutes rather than hours, while preserving merchant control and avoiding invented promises.

### 4.7 Retain

Create a **Lifecycle and Retention Agent** only after consent and order status are reliable:

- post-purchase thank-you and fulfilment updates;
- review requests tied to verified orders;
- replenishment reminders for repeatable products;
- service renewal and rebooking reminders;
- win-back campaigns for lapsed customers;
- cross-sell recommendations constrained by catalogue, stock, and merchant rules.

Each message must include purpose, consent basis, suppression handling, frequency limits, and an unsubscribe path where required.

### 4.8 Learn

The **Growth Analyst** should turn results into decisions:

- connect publication → click/session → enquiry → order → payment → repeat purchase;
- compare results against the merchant's own baseline, not only marketplace averages;
- identify winning product, audience, message, format, channel, and time combinations;
- separate correlation from experiment-confirmed lift;
- recommend scaling, revising, or stopping a campaign;
- retain reusable learnings as structured merchant facts, not unreviewed free-text model memory.

---

## 5. Recommended AI capabilities by priority

| Priority | Capability | Merchant value | Existing foundation | What must be added |
|---|---|---|---|---|
| P0 | Attribution spine | Proves what creates revenue | publications, clicks, leads, orders | campaign/creative IDs, sessions, conversion events, payment/fulfilment value |
| P0 | Merchant growth dashboard | Shows revenue, funnel leaks, next actions | live lead dashboard | verified revenue, conversion, repeat rate, campaign ROI |
| P0 | Safety and automation controls | Prevents costly or harmful automation | review status, channel status, cadence | consent, pause-all, caps, dedupe lock, approval policy |
| P1 | AI listing optimizer | Improves discovery and conversion | products/services, SEO pages, brand kit | quality score, factual rewrite, keyword intent, image checklist |
| P1 | Speed-to-lead concierge | Converts more existing demand | scoring, routing, messaging config | approved knowledge, reply drafts, SLA escalation, outcome capture |
| P1 | Campaign planner | Replaces disconnected one-off posts | Marketing Studio, content board | goals, hypotheses, calendar, budget/credit forecast |
| P1 | Creative experiments | Learns what works | text/image/video generation | variants, assignments, exposure/outcome records |
| P2 | Organic performance ingestion | Optimizes content using results | publication URLs/status | platform insights, normalized metrics, scheduled collection |
| P2 | Customer segmentation | Enables useful personalization | lead/order/customer data | consent-aware identity, lifecycle segments, recency/frequency/value |
| P2 | Retention agent | Drives repeat purchases | messages and orders | fulfilment states, consent, suppression, scheduled journeys |
| P3 | Recommendation and merchandising | Improves marketplace discovery/AOV | catalogue and categories | behavior events, availability, ranking evaluation, diversity rules |
| P3 | Paid media optimizer | Improves budget efficiency | plan promise references ads | ad connectors, spend/conversion import, budget guardrails, approval |

---

## 6. Data and measurement design

### 6.1 Canonical attribution chain

Every merchant-facing link created by KnL should carry opaque identifiers, not personal information:

```text
campaign_id → creative_id → publication_id → session_id
            → lead_id or order_id → payment/merchant-confirmed revenue
```

Attribution should support first-touch, last-touch, and assisted views. For product decisions, use a primary declared model—recommended: last non-direct KnL touch within a documented window—while retaining raw events for later analysis.

### 6.2 Proposed additive data objects

| Object | Purpose | Essential fields |
|---|---|---|
| `growth_campaigns` | Goal and campaign container | partner, objective, hypothesis, budget, dates, status, approval policy |
| `growth_creatives` | Versioned assets and prompts | campaign, content item, variant, format, facts snapshot, cost, approval |
| `growth_events` | Normalized behavioral outcomes | partner, campaign, creative, publication, anonymous session, event, value, currency, source time |
| `customer_consents` | Permission and suppression record | partner, customer identity hash, purpose, channel, state, source, timestamps |
| `commerce_outcomes` | Verified commercial result | lead/order, stage, amount, currency, payment status, fulfilment, refund |
| `content_metrics` | Channel outcome snapshots | publication, impressions, reach, views, watch time, clicks, engagement, collected time |
| `experiments` | Hypothesis and decision record | partner, primary metric, variants, status, start/end, stopping rule |
| `experiment_assignments` | Stable treatment allocation | experiment, partner or anonymous unit, variant, assigned time |
| `ai_action_log` | Audit and cost trail | actor, partner, action, model class, input facts hash, approval, result, cost |

All merchant records must be account-scoped. Secrets remain server-only and outside general client-readable tables. New tables need explicit grants and row-level access rules in the same migration.

### 6.3 Events to capture first

1. `store_viewed`
2. `listing_viewed`
3. `contact_clicked`
4. `enquiry_started`
5. `enquiry_submitted`
6. `lead_contacted`
7. `quote_sent`
8. `order_requested`
9. `payment_confirmed`
10. `order_fulfilled`
11. `refund_recorded`
12. `repeat_order_confirmed`

Capture server-side commercial events where possible. Browser events are useful for funnel diagnosis but should not be accepted as proof of revenue.

### 6.4 Growth reporting

Every merchant report should show:

- verified revenue and number of verified orders;
- qualified leads, conversion rate, average order value, and response time;
- new versus repeat customers;
- campaign-attributed revenue and marketing cost;
- top and underperforming products, services, channels, and creatives;
- three recommended next actions with expected metric and confidence;
- data completeness warnings where attribution is missing.

---

## 7. Experimentation system

### 7.1 Rules

- Pre-register one primary metric and a small set of guardrails.
- Assign at merchant level when treatment changes brand, automation, or sales behavior.
- Keep a stable control group.
- Run shadow tests before allowing side effects.
- Do not stop experiments simply when a favorable number appears.
- Report absolute and relative changes, sample size, confidence interval, and run period.
- Exclude synthetic, staff, failed delivery, and incomplete-attribution traffic.

### 7.2 Rollout ladder

1. **Offline replay:** evaluate new logic on historical, de-identified events.
2. **Shadow mode:** produce recommendations without changing customer-facing behavior.
3. **KnL internal account:** use the existing internal-account concept for real operational testing.
4. **Opt-in pilot:** recruit a small, representative set of merchants per plan and category.
5. **Staged release:** 10% → 25% → 50% → 100% with rollback thresholds.

### 7.3 Suitable first experiments

- listing-title and description quality versus current merchant copy;
- immediate AI-drafted acknowledgement versus normal response process;
- one controlled creative variation at a time;
- product-first versus merchant-story campaign framing;
- review-request timing after confirmed fulfilment;
- recommended posting window versus merchant's historical schedule.

Do not begin with autonomous price changes, ad-budget changes, or customer-specific discounts.

---

## 8. Safety, trust, and governance

### 8.1 Human control levels

| Level | Behavior | Appropriate uses |
|---|---|---|
| Assist | AI recommends; person acts | pricing, claims, customer disputes, paid spend |
| Draft | AI prepares; person approves | posts, replies, listing edits, campaigns |
| Execute within policy | AI acts inside explicit limits | approved scheduling, reminders, lead acknowledgements |
| Stop and escalate | AI cannot proceed | low confidence, sensitive data, payment/refund, policy conflict |

Automatic publishing must be opt-in per merchant and campaign. A global merchant “Pause AI actions” control must override every schedule and queue.

### 8.2 Content safeguards

- Generate only from catalog, brand profile, merchant-confirmed facts, and approved policy documents.
- Prohibit invented availability, price, certification, testimonial, performance, medical, financial, or legal claims.
- Re-check live price, stock, listing status, and link immediately before publishing.
- Preserve a versioned fact snapshot with each generated creative.
- Detect duplicate or near-duplicate posts and platform frequency violations.
- Label AI-generated assets where a channel or law requires it.

### 8.3 Customer data safeguards

- Collect the minimum data needed for a stated purpose.
- Store consent, revocation, and suppression state.
- Never use one merchant's customer-level data to target or expose another merchant's customers.
- Cross-merchant learning should use aggregated, privacy-preserving signals with minimum cohort sizes.
- Define retention windows for leads, social credentials, prompts, generated media, behavioral events, and model logs.
- Provide export and deletion workflows consistent with the existing public data-deletion policy.

### 8.4 Reliability and cost safeguards

- Add idempotency and a lock before every scheduled campaign run.
- Move long-running media generation polling out of scheduled request paths into durable jobs.
- Cap posts, images, videos, insight polling, and paid spend independently by plan.
- Meter every AI action and show the expected credit/cost before it runs.
- Apply bounded retries only to transient failures; terminal failures must remain visible.
- Keep a dead-letter queue and merchant-visible recovery state.

### 8.5 Security observation

Historical migrations contain broad policies that were subsequently tightened. The current migration history shows partner access restricted to the current account or administrators, and commercial administration tables further restricted in the later security migration. Before adding growth tables, run a fresh policy audit against the live database rather than inferring current exposure from an early migration alone.

The engine bridge also carries destination credentials to the automation engine by design. This trust boundary should use signed requests, replay protection, redacted logs, least-privilege credentials, rotation, and an auditable allowlist of destinations.

---

## 9. Plan and credit packaging

Keep the monthly subscription model. Do not introduce revenue share.

### Ignite — AI setup and assisted growth

- merchant growth profile and listing quality checks;
- monthly opportunity report;
- manual, AI-assisted content within existing allowance;
- reply suggestions and lead reminders;
- basic attribution and revenue dashboard.

### Engine — automated growth loops

- campaign planner and approved scheduling;
- content variants and experimentation;
- channel insights and campaign ROI;
- lead acknowledgement and nurture within merchant rules;
- retention journeys;
- controlled automatic publishing;
- larger media and analytics allowances.

### Enterprise — custom optimization

- multi-location and multi-team policies;
- advanced experiments and paid media optimization;
- custom data connections and revenue models;
- dedicated strategy oversight, service levels, and governance reporting.

### Metering principles

- Count text, image, and video generation separately because costs differ materially.
- Do not charge merchants for failed generations, shadow experiments, or internal quality tests.
- Forecast the cost before an automatic campaign begins.
- Enforce plan frequency limits even if a merchant has additional credits.
- Show outcome per credit and verified revenue per credit once attribution is available.

---

## 10. Implementation roadmap

### Phase 0 — Measurement and control foundation (weeks 1–3)

**Build**

- Define event and revenue semantics.
- Add campaign and creative identifiers to generated content and outbound links.
- Link clicks, enquiries, leads, orders, and commercial outcomes.
- Add payment/fulfilment/refund and merchant-confirmed win states.
- Add consent, audit, pause-all, idempotency, and scheduled-run locking.
- Audit live access policies and external automation trust boundaries.

**Acceptance criteria**

- A test campaign can be traced from publication to verified revenue.
- A retry cannot produce a duplicate post or message.
- A merchant can pause every automatic action immediately.
- No account can read another merchant's growth records.

### Phase 1 — Merchant Growth Console (weeks 4–7)

**Build**

- Merchant-facing revenue and funnel dashboard.
- Merchant Growth Profile completeness score.
- Listing optimizer with factual rewrite suggestions.
- Daily opportunity diagnosis and top-three next actions.
- Data-quality warnings and baseline period.

**Acceptance criteria**

- Merchants can see verified revenue, conversion, response time, and attribution completeness.
- Every recommendation displays evidence, expected metric, and action.
- Listing suggestions never overwrite merchant content without approval.

### Phase 2 — Sales conversion loop (weeks 8–11)

**Build**

- Approved knowledge base from storefront, listings, policies, and FAQs.
- AI-drafted first response and follow-up sequence.
- SLA alerts and escalation for high-intent leads.
- Lead outcome and won-value capture.

**Acceptance criteria**

- Median response time and lead-to-order conversion are measurable by cohort.
- Unsupported questions escalate rather than inventing an answer.
- Merchants can inspect, edit, and disable every sequence.

### Phase 3 — Campaign planner and learning loop (weeks 12–16)

**Build**

- Four-week campaign plans tied to goals and products.
- Controlled creative variants and experiment assignment.
- Publication insight collection.
- Winning-pattern library and weekly learning report.

**Acceptance criteria**

- Every campaign has a hypothesis, primary metric, cost budget, and stopping rule.
- Performance can be compared with a stable control or baseline.
- The engine can recommend scale/stop decisions without executing paid-spend changes.

### Phase 4 — Retention and personalization (weeks 17–22)

**Build**

- Consent-aware customer lifecycle segments.
- Fulfilment-triggered review requests.
- Repurchase, rebooking, and win-back journeys.
- Catalog-constrained cross-sell recommendations.

**Acceptance criteria**

- Repeat purchase and reactivation are measurable.
- Suppressed customers receive no automated outreach.
- Recommendations never include inactive or unavailable listings.

### Phase 5 — Marketplace intelligence and paid growth (after validated pilots)

**Build**

- Marketplace recommendation and merchandising models.
- Privacy-safe category benchmarks.
- Paid media spend/conversion imports and tightly bounded recommendations.
- Advanced multi-merchant learning using aggregated signals.

**Acceptance criteria**

- Ranking quality is evaluated for conversion, merchant diversity, and customer relevance.
- Paid-budget changes require approval and hard daily/monthly caps.
- Benchmarks cannot reveal an individual merchant's commercially sensitive data.

---

## 11. First 90 days

### Days 1–30: establish truth

- Name the accountable growth owner and data owner.
- Finalize event definitions, attribution window, and verified-revenue rules.
- Instrument publication, click, enquiry, lead, order, payment, fulfilment, and refund linkage.
- Add merchant consent and automatic-action controls.
- Baseline active merchants by category and plan.
- Select 5–10 pilot merchants with enough activity to measure.

### Days 31–60: improve conversion before increasing traffic

- Launch the Merchant Growth Console to the pilot.
- Introduce listing optimization and profile-quality recommendations.
- Start AI-drafted lead acknowledgements with human approval.
- Measure response-time and conversion changes.
- Fix data gaps before adding more generation volume.

### Days 61–90: begin controlled learning

- Launch the campaign planner and one-variable creative experiments.
- Ingest channel performance for supported connections.
- Publish weekly pilot reports with baseline, result, confidence, failures, and next decision.
- Graduate only experiments that improve verified revenue or conversion without guardrail regressions.
- Decide the next 90-day priorities from measured pilot bottlenecks, not assumptions.

### 90-day exit criteria

- At least 90% of pilot orders have a valid source path or are explicitly marked unattributed.
- Verified revenue and lead conversion are visible per merchant.
- Publish and delivery success are at least 98% for supported channels.
- Automatic actions have consent, rate limits, dedupe, audit logs, and pause controls.
- At least one growth intervention has a measured incremental result; a negative result is acceptable if it produces a clear stop decision.

---

## 12. Decision rules

1. **Optimize outcomes, not output.** More posts are not success unless they create qualified demand, revenue, or retention.
2. **Fix conversion before buying traffic.** A merchant with slow replies, weak listings, or broken fulfilment should not be pushed into more promotion first.
3. **Use merchant facts as the source of truth.** AI must not invent product or business details.
4. **Keep merchants in control.** Approval is the default; autonomy is explicit, bounded, visible, and reversible.
5. **Learn at the right level.** Personalize within a merchant; share only aggregate, privacy-safe learning across merchants.
6. **Prove every major feature.** Use pilots and controls before broad release.
7. **Stop what does not work.** The system should recommend reducing wasted activity, not merely creating more activity.
8. **Never guarantee 10x growth.** Report measured outcomes transparently and make uncertainty visible.

---

## 13. Technical implementation map

### Reuse

- Account isolation: `src/lib/account-scope.server.ts`
- Plans and limits: `src/lib/plans.ts`, `src/lib/entitlements.server.ts`
- Brand and brief controls: `src/lib/social.ts`, `src/lib/social.server.ts`
- Content persistence: `content_items`, `content_events`
- Media generation: `src/lib/marketing.server.ts`
- Distribution: `src/lib/marketing-dispatch.server.ts`, `src/lib/social-publish.server.ts`
- Delivery retries: `src/lib/webhook-queue.server.ts`
- Lead routing and configuration: `src/lib/engine.server.ts`
- Operational analytics: `src/lib/oasis-live.ts`
- Commerce capture: `src/lib/market-orders.functions.ts`

### Refactor before expansion

- Replace the hard-coded house-account lookup in `src/lib/marketing.functions.ts` with an explicit account/campaign scope before exposing the full Growth Console to merchants.
- Split long-running video generation from `src/lib/awareness.server.ts` into a durable job and callback/poll worker.
- Add scheduled-run locking and idempotency before scaling automatic campaigns.
- Normalize publication results and provider metrics into one analytics contract.
- Extend plan limits with separate text/image/video, auto-publish, insight-polling, and outreach allowances.
- Keep prompts, credentials, attribution validation, and commercial mutations server-side.

### Suggested service boundaries

```text
Growth Console
  ├─ Growth profile and recommendations
  ├─ Campaign planner and experiments
  ├─ Creative studio
  ├─ Connected-channel publishing
  ├─ Sales and retention journeys
  └─ Revenue and attribution analytics

Server-side services
  ├─ Merchant facts and policy resolver
  ├─ AI generation and evaluation
  ├─ Durable job/queue runner
  ├─ Channel adapters and insight collectors
  ├─ Attribution/event processor
  └─ Experiment assignment and analysis
```

---

## 14. External evidence and interpretation

- McKinsey, *Unlocking the next frontier of personalized marketing* (2025): supports generative personalization and workflow redesign, not guaranteed revenue multipliers.  
  https://www.mckinsey.com/capabilities/growth-marketing-and-sales/our-insights/unlocking-the-next-frontier-of-personalized-marketing
- McKinsey, *Agents for growth: Turning AI promise into impact* (2025): supports end-to-end, governed AI workflows rather than isolated productivity tools.  
  https://www.mckinsey.com.br/capabilities/growth-marketing-and-sales/our-insights/agents-for-growth-turning-ai-promise-into-impact
- McKinsey, *The value of getting personalization right—or wrong—is multiplying*: supports the strategic value of customer intimacy and personalization while offering no universal 10x promise.  
  https://www.mckinsey.com/~/media/mckinsey/business%20functions/marketing%20and%20sales/our%20insights/the%20value%20of%20getting%20personalization%20right%20or%20wrong%20is%20multiplying/the-value-of-getting-personalization-right-or-wrong-is-multiplying.pdf
- Harvard Business Review, *The Short Life of Online Sales Leads* (2011): supports prioritizing rapid lead response. Use the directional conclusion—minutes matter—without repeating unsupported modern multipliers.  
  https://hbr.org/2011/03/the-short-life-of-online-sales-leads
- Tinuiti, *Digital Ads Benchmark Report Q4 2025*: useful external context for channel trends, but KnL decisions should rely on merchant-specific incremental results.  
  https://tinuiti.com/research-insights/research/digital-ads-benchmark-report-q4-2025/

Industry case studies about AI creative volume, win-back, or return on ad spend are useful for hypothesis formation, but they are not proof that KnL merchants will achieve the same result. KnL should treat its own controlled, attributable merchant outcomes as the final evidence.

---

## Final recommendation

Do not build another isolated “AI tool.” Build the attribution and control foundation first, then turn the existing storefront, content, publishing, lead, and order systems into one measurable Merchant Growth Loop. The first product promise should be modest and provable:

> KnL helps each merchant understand what drives qualified demand and verified revenue, then safely automates more of what works.

If KnL executes this sequence well, substantial compounding growth is plausible for merchants with a strong offer and operational capacity. The system should make that growth measurable; it should never manufacture certainty or guarantee a percentage.
