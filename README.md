# Oasis HR System

Independent recruitment agency application. This app owns its own Supabase project and
auth domain.

## Setup

1. Create a new Supabase project.
2. Copy `.env.example` to `.env` and fill in the new project's values.
3. Apply `supabase/migrations/` to the new project.
4. Run `npm install` or `bun install`.
5. Run `npm run dev`.

This workspace does not use the main Oasis/KnL Supabase project or credentials.

## Team feature access

Agency owners grant pages to each login from **Team & Logins → Features**.
Recruiters and employees can load agency records only through pages enabled for
their account; those records stay scoped to their agency.

KnL admins manage agency billing from **Admin → HR agencies**. They can record a
paid month or grant ongoing free access; free access stays enabled until an admin
turns it off.

## Cloudflare Workers deployment

The Wrangler configuration deploys this app to the existing `careeredupersonnel`
Worker. For Cloudflare Builds, use `npm run build` as the build command and
`npx wrangler deploy` as the deploy command. For a local deploy, run
`npm run deploy`.

Configure the following values for the `careeredupersonnel` Worker:

- **Build variables:** `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
  These are read while building the browser bundle.
- **Worker runtime variables/secrets:** `SUPABASE_URL`,
  `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Add
  `PUBLIC_APP_URL=https://hr.careeredupersonnel.com` as well.
- Mark `SUPABASE_SERVICE_ROLE_KEY` as a secret. Never use it in a `VITE_*`
  variable.

In the Cloudflare dashboard, select **Workers & Pages → careeredupersonnel →
Settings → Variables and Secrets** to configure runtime values. Save the
variables and redeploy the Worker after changing them.

Verify that `hr.careeredupersonnel.com` is attached to the `careeredupersonnel`
Worker.

Set the Supabase Auth **Site URL** to `https://hr.careeredupersonnel.com` and
allow the matching redirect URLs for that domain.
