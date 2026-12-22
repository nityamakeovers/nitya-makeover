# Makeup By Nitya — Website Starter

## Included
- Responsive emerald-green / ivory / champagne-gold customer website.
- Service catalogue preloaded with the supplied nail, makeup, hair, draping, facial and waxing prices.
- WhatsApp appointment-request entry point (booking + WhatsApp selected; payments intentionally deferred).
- Owner-only admin dashboard for services, gallery, bookings, offers and website settings.
- Supabase tables and owner-only Row Level Security for dashboard data and image storage.
- Custom-domain-ready deployment configuration.

## Setup
1. Install Node.js 20+.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and enter your Supabase project URL and anon key.
4. In Supabase SQL Editor, run `supabase/schema.sql`, then run `supabase/migrations/20261220_owner_dashboard.sql`.
5. In Supabase Authentication settings, disable public sign-ups. Create the single owner user privately in the Supabase dashboard (do not add staff users).
6. Register that existing Auth user as the sole owner in the SQL Editor:
   `insert into public.owner_accounts(user_id) select id from auth.users where email='OWNER_EMAIL';`
7. Run `npm run dev` and open http://localhost:3000. The owner dashboard is at `/admin`; sign in at `/admin/login`.

## Deploy
Push to GitHub, import the repository in Vercel, add the `.env.local` variables, and deploy.
For a custom domain, add the purchased domain in Vercel → Settings → Domains and use the exact DNS records shown by Vercel.

## Important implementation notes
- The dashboard uses the configured Supabase project directly with the anon key and owner-authenticated RLS. Never add a service-role key to browser configuration.
- The migration seeds the existing service list and creates the owner account, variant prices, offers and website settings structures. Existing catalog prices should be reviewed before publishing.
- Customer requests are stored as `pending` and then opened in WhatsApp. Staff must confirm them manually; the site does not auto-confirm appointments.
- Owner authorization depends on the singleton `owner_accounts` row. The unique singleton key prevents adding another owner.
- Replace graphic placeholders with Nitya's approved logo and real portfolio photos.
- Verify all prices before publishing. Payments are not implemented.
- Add anti-spam controls, privacy policy and terms before launch.
