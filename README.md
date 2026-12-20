# Makeup By Nitya — Website Starter

## Included
- Responsive emerald-green / ivory / champagne-gold customer website.
- Service catalogue preloaded with the supplied nail, makeup, hair, draping, facial and waxing prices.
- WhatsApp appointment-request entry point (booking + WhatsApp selected; payments intentionally deferred).
- Admin login page and Supabase schema for multiple invited team accounts (`owner`, `admin`, `staff`).
- Supabase tables and Row Level Security for services, bookings, gallery and team profiles.
- Custom-domain-ready deployment configuration.

## Setup
1. Install Node.js 20+.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and enter your Supabase project URL and anon key.
4. In Supabase SQL Editor, run `supabase/schema.sql`.
5. In Supabase Authentication, turn off public sign-ups and invite the owner and team members.
6. Add profiles for invited accounts. Example:
   `insert into public.profiles(id,full_name,role) select id,'Nitya','owner' from auth.users where email='OWNER_EMAIL';`
   Add other accounts with role `admin` or `staff`.
7. Run `npm run dev` and open http://localhost:3000.

## Deploy
Push to GitHub, import the repository in Vercel, add the `.env.local` variables, and deploy.
For a custom domain, add the purchased domain in Vercel → Settings → Domains and use the exact DNS records shown by Vercel.

## Important implementation notes
- This is a working starter/scaffold, not a deployed live website.
- The customer catalogue currently renders from `lib/services.ts`; wire it to the Supabase `services` table for live admin-driven updates before launch.
- Admin page currently provides authentication entry only; full CRUD screens for services, gallery, booking management, offers and settings remain to be completed.
- Booking request UI currently routes to WhatsApp; persistent booking insertion needs to be connected before launch.
- Replace graphic placeholders with Nitya's approved logo and real portfolio photos.
- Verify all prices before publishing. Payments are not implemented.
- Add anti-spam controls, privacy policy and terms before launch.
