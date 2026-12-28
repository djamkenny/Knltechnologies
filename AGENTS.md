<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- KNL Studio uses a gated Script → Frames → Video workflow; approving a script generates its story frames, and approved frames are the video continuity source.
- KNL Studio shows real generated/uploaded imagery and simple pending states only; do not restore wireframe overlays or wireframe filters.
- KNL Studio speech is natural dialogue spoken by the visible character with lip sync; never use narration or voice-over.
- KNL Studio treats the user's people, roles, setting and situation as fixed story facts; never replace them with fantasy, fairy-tale elements or an unrelated plot.
- Product advertising images use a shared premium commercial-photography direction; stores may enable a custom brief and independently include scene, people, headline, offer, CTA, and custom instructions, while product identity and factual accuracy remain fixed and customer-order scenes stay excluded by default.
- KNL Studio access = admin role or `studio_members` row (`has_studio_access`); testers must use their own encrypted provider keys via `studio-providers.server.ts`, admins use the Lovable AI Gateway — keeps tester spend off workspace credits.
- Studio projects persist in `studio_projects.data` (JSON, returned as text over RPC); the editor timeline lives in `edit.timeline` and preview/export share one canvas compositor in `studio-timeline.ts`.
- Partner dashboard is KnL Business OS at `/os?m=<module>` (standalone shell, excluded from engine sidebar in __root); data in business_profiles/business_tasks/agent_messages scoped by partner — one guided workspace for every partner, admins keep /dashboard.
- Business OS setup is 4 steps (account, stage, industry, AI-analysed documents) defined in `business-os.ts`; progress is derived by `setupDone()` from business_profiles columns, not stored step JSON — one source of truth.
- Storefront management uses separate listing, details, requests and automation tabs with an on-demand listing editor; saving essential details preserves hidden legacy settings to avoid breaking existing storefronts and integrations.
- Store automation lists, validates and publishes social targets only within the store owner's partner scope; admin management never grants cross-account posting, and repost outputs must belong to the authorized store.
- Business OS module preferences are partner-scoped; the shared business-modules server resolver combines selections, real subscription eligibility and seller approval for navigation and protected actions, so hidden modules cannot grant access through direct calls.
- Shared chrome follows the router's mounted route matches; store, account and billing always use Business OS chrome without a role-query fallback, preventing legacy dashboard flashes during navigation.
- Public mall categories live in `src/lib/mall-categories.ts` (store `mall_category`, inferred from business type when unset); category drives listing labels and food/fashion fields — one source for mall navigation and editor behaviour.
- Dashboard banner and empty content-preview imagery use the shared browser-safe business-imagery resolver with the loaded account industry; this keeps all surfaces consistent without extra account requests.
- Dashboard guidance is a browser-only, enabled-section-aware tour with per-user local dismissal and opt-in browser speech; it introduces no paid generation calls or account actions.
- Admin email marketing sends through the Brevo connector via email-marketing.server.ts, never the built-in app email — app email is transactional-only and must keep its sender reputation.
- Account payments use shared server checkout/verification helpers and existing atomic purchase RPCs; provider checks must match saved references, amounts and currencies before granting credits or passes.
- TikTok uses App User Connectors with encrypted server-only per-user keys and a consent-based video publisher; legacy dispatch rejects TikTok to prevent shared-account fallback and missing audience consent.
- Business OS uses a phone/tablet navigation drawer below the lg breakpoint; constrain workspace children and keep wide record tables in local scroll regions so dashboard pages never widen the viewport.
- Platform AI generation routes through ai-routing.server.ts (admin-chosen own keys vs Lovable gateway, settings in ai_business_settings/ai_business_keys) — one switch controls who pays.
- Public reels and active admin ads share one snap-scrolling feed; cycle approved reels when ads outnumber them so every ad is shown without consecutive ad slides.
- Reel cover pictures persist in public_reels.thumbnail_url and share the private reels bucket's stable media delivery path; public videos use them as native posters rather than relying on iPhone frame extraction.
- Reel likes support authenticated owners and guest browser identifiers in HTTP-only cookies through a service-only idempotent RPC; visitor comments use a service-only approved-reel RPC with atomic network-based spam limits, no anonymous accounts or direct public writes. Public reads expose approved comments and aggregate like counts, never liker identities; share individual reels on the canonical domain.
- Worker account details live separately from customer profiles, with worker-own writes and admin-only cross-worker reads; payout records snapshot matching payment destinations so later profile edits cannot change historical payment details.
- Team workers are staff, never clients: ensureWorkspace in src/lib/workspace.server.ts refuses to create a business account for anyone on client_team, and only the store-approval and HR-agency-registration flows force one — the clients table stays free of worker rows.
- Manual earnings live in team_pay_hours.amount_ghs, separate from shifts; shared team-pay summarise includes amounts in worker/admin totals and payout snapshots without inventing hours, while preserving legacy hour entries.
- Social OAuth uses a validated PUBLIC_APP_URL or the current request origin; the exact callback is saved with single-use state and reused for token exchange so remixes never default to another project's domain.
- Admin Team approved history derives from signed-off task records, independently of current team membership; this preserves historical work after staff changes.
- KnL Manager: daily growth-task assignment and reporting run entirely in SQL (`manager_daily_run()` via pg_cron, results in `manager_reports`) — no external callback or secret needed; the job skips clients that already have the same task open or recently done.
- Shopping presentation shares global luxe tokens and the luxury Button variant across seller cards, listing cards, cart and request dialogs; keep checkout logic separate from appearance.
- Paid Meta ads use the linked connector only, separate from organic social tokens; admin-scoped drafts retain each remote ID, claim creation once, create paused and require separate activation so partial writes cannot be blindly replayed. Cache scoped Insights for 15 minutes.
- KNL Studio production types (film, music video, ad, social short, explainer) live in `src/lib/studio-productions.ts`; they add planning context and switch speech to sung lip-sync for music videos, and a per-project `characterImage` is the identity reference for the first frame — one place to add new production modes.
- YouTube audio imports use SaveAPI through its gateway-backed connector; keep both credentials server-side and store extracted audio in private user folders.
- Recruitment tools (`recruit_*`) belong only to agencies in `hr_agencies`, registered by admins at /admin/hr-agencies; agency accounts and staff are redirected to `/hr` from every signed-in page; public forms `/f/$slug` write only via server validation. HR agencies get a separate `/hr` workspace (`hr_members`, `hr_tasks`, `hr.functions.ts`); members never get their own business account — keeps agency staff isolated.
- Store short links: `$brand.tsx` redirects `/<handle>` to `/market/<handle>`; reserved app-page names live in `src/lib/store-link.ts` — a store link never shadows an app page.
