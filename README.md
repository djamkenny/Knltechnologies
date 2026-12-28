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

## Netlify deployment

- Build command: `npm run build`
- Publish directory: `dist`
- Production domain: `https://hr.careeredupersonnel.com`
- Configure the Supabase URL, publishable key and service role key as Netlify environment variables.
- Add `hr.careeredupersonnel.com` as a custom domain in the Netlify site.
