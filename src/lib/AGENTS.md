# HR operations
- Candidate records use a stable register with read-only status indicators; original responses are linked by response_id and rendered separately from editable agency details so application answers stay unchanged.
- HR operations use hr-operations.functions/server with active-agency and per-member feature checks; this isolates agency records.
- Documents are private service-only Storage records with signed downloads; never expose durable public document URLs.
- Application CV links resolve through response_id to candidate documents within the active agency and the requested candidate/forms feature; refresh short-lived attachment URLs while the record is open.
- Salary fees snapshot first-month salary and spread a fixed total over collection_months; installments never generate recurring fees.
- Employer approvals complete hiring through the `record_employer_hire` database trigger: one Hired candidate, employee and hiring event; keep the write atomic and duplicate-safe.
- HR add-ons: catalog in `src/lib/hr-addons.ts`, owner buys via Paystack MoMo into service-only `hr_addon_purchases`; activate only after server amount/currency verification, 30 days.

# Credits
- Credits: wallet/ledger/purchases tables with SECURITY DEFINER credits_* SQL functions (service-role only); costs/packs live in src/lib/credits.ts and charging goes through credits.server.ts (charge before AI/post, refund on failure) — one atomic, auditable balance path.
- HR monthly plan: `hr-plan.server.ts` `assertAgencyPlan` gates every agency scope helper from service-only `hr_plan_payments` or the KnL-admin `hr_agencies.free_access` override; only `getHrHome` and plan pay/verify calls skip it — one lock no direct call can bypass.
