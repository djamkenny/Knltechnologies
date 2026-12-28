# SEO roadmap

# Agency customer-named review links
- [x] Save an editable customer name in employer links and reuse it when copying older shares
- [x] Redirect customer-named links to the correct private candidate review; preserve existing links
- [x] Verify 21 sharing/redirect/store regression checks and unavailable-link handling in the running app; signed-in agency sharing not exercised live

# Admin Meta Ads dashboard
- [x] Build saved campaign drafts, product selection, review and paused campaign creation
- [x] Add campaign controls, account-currency performance and Meta billing access
- [x] Add client ad requests with own-listing selection, GHS budgets and status tracking
- [x] Hand reviewed requests into the admin composer without creating or activating ads
- [x] Show clients only their own campaign performance; hold vendor charging for the payment decision
- [x] Verify 47 regression tests, green preview build and signed-out protection
- [ ] Verify signed-in request submission and admin handoff (external Supabase session unavailable)
- [ ] Add vendor MoMo/wallet charging only after the payment approach is chosen

# Luxury shopping presentation
- [x] Refine store and listing cards with editorial typography and polished image framing
- [x] Restyle purchase requests and the cart with a coordinated luxury finish
- [x] Verify public shopping controls and phone/tablet layouts; no live order or payment submitted

# Client social connections
- [x] Simplify platform connection controls, reconnect and account status
- [x] Correct remix callbacks, LinkedIn member permissions and callback result handling
- [x] Verify callback rule tests, missing-code rejection and preview build
- [ ] Verify signed-in client connection and layouts (external Supabase session unavailable)
- [ ] Complete TikTok client setup and provider consent (no workspace TikTok client configured)
- [ ] Set up per-user LinkedIn connector (no workspace client configured; existing personal OAuth retained)

# Add worker earnings
- [x] Replace the hour-entry form with an earned amount in GHS, date and reason
- [x] Include money additions in worker totals and payout calculations without adding hours
- [x] Verify calculation tests and preview build; private access rules preserved
- [ ] Verify signed-in add/read-back flow (external Supabase session unavailable; browser reaches sign-in)

# Worker account setup
- [x] Add private worker contact and payment preferences with self-service editing
- [x] Show saved destinations to admin and preserve payout details
- [x] Verify payment validation tests and applied schema; preview build passes
- [x] Verify worker save/read-back and phone layout (checked as a worker login; test details cleared afterwards)

# Reel cover uploads
- [x] Add optional uploaded cover pictures and persist them with each reel
- [ ] Verify admin upload and public poster read-back (blocked: preview signed out and session mint failed; admin must sign in)

# Reel interactions
- [x] Enable visitor likes; verify count changes, reload persistence and unlike without sign-in
- [x] Enable visitor comments with atomic spam limits; verify posting and reload read-back without sign-in on desktop/phone
- [x] Add persisted likes, comments and individual reel sharing
- [x] Verify public controls, comment loading, canonical sharing and reel targeting on desktop/phone
- [ ] Verify signed-in like/comment save and removal (blocked: preview session mint failed; user must sign in)

# Mobile dashboards
- [ ] Improve partner and admin dashboard phone layouts and navigation
- [ ] Verify signed-in phone layouts, menu actions and desktop preservation

# Dashboard channel logos and guided introduction

- [x] Replace channel initials with genuine service logos
- [x] Add a toggleable animated tour with optional free browser speech
- [x] Verify signed-in tour navigation, dismissal, logo loading, and audio fallback (headless browser has no working voice)

# Account-specific dashboard banners

- [x] Create individual images for every configured business industry and a neutral fallback
- [x] Match Home and Content banners and empty previews to the loaded account industry
- [x] Verify all 12 distinct images load and authenticated Home and Content banners render without page errors

# Modular Business OS dashboard

- [x] Approve the account-specific module and access-control plan
- [x] Implement shared module eligibility and safe existing-account migration
- [x] Apply enabled modules to navigation, pages, actions and business summaries
- [x] Verify approved-store and content disable/restore flows, direct-call rejection, saved choices and phone layout
- [ ] Verify fresh no-store registration, pending/declined approval and admin flows (requires additional account-flow testing)

# Simple storefront editor

- [x] Replace cluttered storefront customisation with essential details and listing management
- [x] Preserve existing store data, automation and customer requests
- [x] Verify authenticated storefront actions and layout

# Budget-conscious platform cleanup

- [ ] Audit duplicated and unused platform code without changing live data
- [ ] Agree a bounded first cleanup pass before visual polishing
- [ ] Implement approved removals and consolidations
- [ ] Verify affected shopping, account, admin and Studio flows

- [x] Audit public metadata and crawler foundations
- [x] Add dedicated product and service pages
- [x] Add Product, Service, Store, breadcrumb, and KnL Technologies structured data
- [x] Replace non-crawlable marketplace navigation with real links
- [x] Preserve old listing deep links with redirects
- [x] Include published stores and active listings in the sitemap
- [x] Verify representative pages, sitemap XML, and final SEO scan

# AI merchant growth strategy

- [x] Audit merchant, marketing, content, marketplace, automation, and measurement capabilities
- [x] Define a responsible 10x ambition and verified-revenue north star
- [x] Design the Merchant Growth Loop, safeguards, packaging, and data requirements
- [x] Produce a phased implementation roadmap and first 90-day sequence
- [x] Validate the completed strategy document

# Mobile marketplace responsiveness

- [x] Audit marketplace at common phone and tablet widths
- [x] Fix orbit, navigation, filters, cards, and footer layout issues
- [x] Verify the marketplace and a merchant storefront without horizontal overflow

# Marketplace retail redesign

- [x] Rebuild the homepage shopping shell and discovery hierarchy
- [x] Carry the retail system into merchant storefront pages
- [x] Rework listing details into a gallery, information, and purchase layout
- [x] Verify desktop and mobile shopping flows

# Homepage orbit and store banners

- [x] Position the merchant orbit in the upper-left of the shopping area
- [x] Add store-sourced promotional banners that rotate every minute
- [x] Verify desktop and mobile layouts without overflow

# Homepage promotional banner

- [x] Recreate the three-panel retail banner from the supplied reference
- [x] Fill every panel with live store listing images
- [x] Keep the one-minute automatic image rotation

# Homepage orbit correction

- [x] Restore the merchant orbit to the upper-left
- [x] Size two promotional cards to its right
- [x] Add one full-width landscape store banner with text and imagery below
- [x] Verify desktop and mobile layouts

# Home & Style product automation

- [x] Add a dedicated admin control page and one-product queue
- [x] Generate premium fact-checked text and product-photo flyers
- [x] Include genuine free-gift details in every eligible campaign
- [x] Keep every result in review and video generation manual
- [x] Connect due runs to the existing secure schedule
- [x] Separate Home & Style products from the general awareness engine
- [x] Verify the admin page on desktop and mobile

# Admin dashboard reference redesign

- [x] Replace the admin header with the reference-style dark navigation rail
- [x] Rebuild the dashboard workflow and three-column workspace
- [x] Preserve live partner, plan, invoice, marketing, and publishing links
- [x] Verify desktop, tablet, and mobile presentation

# Reseller combos and seller registration

- [x] Seller registration form replacing plain sign-up
- [x] Admin review, approval and automatic store creation
- [x] Admin combo builder (bundles and packs) with margin view
- [x] Public wholesale page with Paystack checkout and manual fallback
- [x] Verified payment webhook releasing stock to the buyer
- [x] Seller "My stock" page with manual listing into their own store

# Story-first KNL Studio

- [x] Generate an editable three-scene script, character bible, camera plan and voice-over
- [x] Require script approval before frame generation
- [x] Generate or upload and approve one continuity-aware frame per shot
- [x] Require approved frames before sequential video rendering
- [x] Verify desktop, phone and production build
- [x] Build YouTube song importer controls, SaveAPI audio extraction and saved-project Music track placement
- [x] Add imported song source details and audio preview in the Edit page inspector
- [x] Connect the SaveAPI account through its gateway-backed connector
- [x] Verify a licensed test video returns a downloadable M4A through the app's credential path
- [ ] Verify a complete signed-in YouTube import and exported mix (external Supabase session unavailable)

# Store automation image brief controls

- [x] Add per-store scene, people, exact text, offer, CTA and custom prompt controls
- [x] Persist image briefs with each store's automation settings
- [x] Keep generated images product-focused and exclude customer-order scenes by default
- [x] Verify saved controls round-trip and render correctly in the live store automation page on desktop and mobile

# Selectable store image brief details

- [x] Add a master switch that restores the original premium image design
- [x] Add individual include switches for every custom image detail
- [x] Verify saved switches and both image-generation modes on desktop and mobile
- Email marketing (admin /admin/email, Brevo): awaiting domain DNS approval in Brevo

# User account payment options
- [x] Add Stripe and Paystack choices for Mall credits/invoices and Studio credits/pass
- [x] Verify Mall payment choices, Paystack checkout handoff, amount/currency checks and Stripe signature rejection
- [ ] Verify Studio payment UI with an authorized Studio user (both available sessions lack Studio access)
- [ ] Verify successful Stripe checkout and live settlement (configured Stripe rejects checkout; no payment submitted)

# Individual TikTok accounts
- [x] Add and verify TikTok per-user setup instructions in the signed-in admin social dashboard
- [x] Link the TikTok App User Connector client
- [x] Enable individual TikTok consent, encrypted storage, video publishing and status checks
- [x] Verify signed-in controls, TikTok authorization handoff and reset after closing popup
- [ ] Verify real TikTok consent, saved connection and completed video (requires account-owner consent and TikTok posting/domain approval)

# Workers are staff, not clients
- [x] Stop a worker's login from creating a client account (workspace guard + tests)
- [x] Remove the two client entries created for workers; real clients untouched
- [x] Land a worker's login on their workspace instead of a client dashboard
- [x] Verify the live clients list, the worker sign-in path and the build

# Approved task history
- [x] Show older admin-approved tasks in a dedicated history on the Admin Team page
- [x] Verify historical-task selection tests and preview build; database contains two approved tasks
- [ ] Verify signed-in Admin Team history and proof display (external Supabase session unavailable)

# HR hiring operations
- [x] Build screening and employer interview desk with recruiter assignment
- [x] Add private company/candidate/employee document upload and download
- [x] Add salary percentage fee ledger and payment records
- [x] Verify owner and recruiter workflows, downloads and fee calculation
- [x] Confirm fee collection frequency: first month or installments of the same total
- [x] Support first-month salary fee installments without recurring extra charges

# Organise KnL Admin
- [x] Group all admin tools into clear business areas and add a page finder
- [x] Replace the content-first landing page with a practical account and billing overview
- [x] Verify the preview build, code-quality checks and signed-out admin protection
- [ ] Verify signed-in navigation, search, account links, and phone/desktop layouts (external Supabase session cannot be minted)

# Professional candidate records
- [x] Add clickable private CV downloads to candidate records and original form responses
- [x] Verify CV download page checks and both running agency views with an actual upload; remove temporary test records
- [x] Replace stage columns with a stable candidate register and status indicators
- [x] Show complete original applications read-only in candidate records and form responses
- [x] Verify candidate records and application display with page tests and a green preview build
- [x] Verify the signed-in candidate screen with live agency data and a real record-specific assignment

# HR team assignments and progress
- [x] Link assignments to candidates, companies, jobs, employees, forms, documents or general work
- [x] Show owners the assignee, status and latest progress on records and across the HR workspace
- [x] Let assigned staff start work, post progress and submit completed work
- [x] Verify assignment page checks, preview build and signed-in owner/recruiter workflow; remove all temporary test records

# HR visual profiles, AI shortlisting and employer sharing
- [x] Add candidate profile facts, AI score fields, employer shortlist links and employer replies to the database
- [x] Add server actions for candidate photos/CV previews, list moves, AI screening, shortlists and the employer link
- [x] Sell AI screening as a paid add-on at GHS 200 per 30 days
- [x] Build the candidate list tabs, photo profile cards and in-app CV/photo viewer
- [x] Build AI screening and "Shortlist top 10" controls on the candidates page
- [x] Build WhatsApp sending and the employer review page at /shortlist/<link>
- [x] Add requirement tests and verify the signed-in and employer flows
- [ ] Confirm a real AI score once workspace AI credits are topped up (gateway answered 402, out of credits)

# AI screening guide
- [x] Store the agency's screening documents and written rules, owner-only editing
- [x] Feed the guide to AI with every applicant; ignore personal-trait rules
- [x] Verify saving rules, uploading and removing a document as the test agency owner
- [ ] Check the recruiter's read-only view live (the saved recruiter test password no longer signs in)

# In-app notifications
- [x] Preserve existing alerts and add HR applications, assignments, progress and employer replies
- [x] Add seller requests, worker assignments and payment confirmation alerts
- [x] Add HR bell and improve unread totals, older alerts and error recovery
- [ ] Verify database triggers, recipient isolation and notification inbox actions
- [ ] Test the signed-in HR bell and save all changes

# Branded store links
- [x] Short link /<store-handle> opens the seller's storefront; app pages keep priority
- [x] "Copy store link" and the store details page use the short link
- [x] Verified with a live store, an unknown link and existing pages in the preview

# HR agency monthly plan (GHS 600)
- [x] Lock an unpaid agency's workspace; owner pays GHS 600 by Mobile Money for 30 days
- [x] KnL Admin shows paid-until dates and can add a paid month by hand
- [x] Checks for the payment rule; fixed the salary-fee and assignment checks
- [x] Tested the locked screen and Mobile Money checkout opening as the test agency owner
- [ ] Complete one real GHS 600 Mobile Money payment and try "Add paid month" in KnL Admin
- [ ] Owner to decide: should public application forms and employer links also lock for unpaid agencies?

# Employer approval completes hiring
- [x] Atomically mark employer-approved candidates Hired and create their active placement and hiring-desk outcome
- [x] Prevent duplicate placements and hiring events when an approval is repeated
- [x] Repair the existing approved candidate and preserve the original approval date
- [x] Verify all 55 requirement checks and the real employer review; signed-in agency browser session unavailable

# Business OS social media sequences
- [x] Confirm one item daily at a chosen time and save private sequence records
- [ ] Add multi-media uploads, ordering, individual captions and daily schedule preview
- [ ] Save and reopen sequences; pause/resume and post the next item safely
- [ ] Verify page requirement checks, server checks and preview
- [ ] Enable unattended daily posting (awaits a scheduler connection; Inngest connection was declined)
