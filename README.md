# SASTA Devotee Community Portal

Mobile-friendly SASTA portal built with React + Vite + Supabase and deployed on Vercel.

## Main features
- Email/password login required for all devotees
- Upcoming Poojai and event calendar/list
- Event date, time, temple/venue and full address
- Open venue directions in Google Maps
- Devotee RSVP with one RSVP per account per event
- Announcements for Poojai updates, Yatra notices and community news
- Dedicated Guru Swamy directory with formal spiritual title, conferring temple/institution, title date and location, Guru Parampara, years of Perum Pathai and Sirum Pathai participation, total Mala Dharanam count, Sabarimala pilgrimage count, devotees guided, service biography and portrait
- Admin dashboard to create/publish/delete events and announcements, and create/manage Guru Swamy profiles
- Existing SASTA membership application, approval and original-style two-page PDF generation
- Member registration requires full name, valid email and mobile number; new accounts remain pending until administrator approval
- Member dashboard for monthly membership payment submissions, admin verification and downloadable approved payment receipts
- Donation submissions, admin approval, official donation receipts and a public list of approved donor names and amounts
- Super Admin and Admin roles, with Super Admin-only administrator role management

## Supabase setup
1. Create a Supabase project.
2. For a brand-new project, run the complete `supabase/schema.sql` file. For an existing v2.5 project, back up the database and run only `supabase/v3_migration.sql` in SQL Editor (do not rerun the original schema over existing policies).
3. Enable Email authentication under Authentication > Providers.
4. Set Site URL and redirect URLs under Authentication > URL Configuration.
5. Copy Project URL and anon key into `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
6. Register your first management account through the portal and verify its email.
7. In SQL Editor, promote the first trusted account to Super Admin and approve it:
   `update public.profiles set role='super_admin', approval_status='approved' where email='YOUR_SUPER_ADMIN_EMAIL';`
8. Sign out and sign in again. Super Admin can approve new accounts and appoint/remove Admin users from the Account approvals tab. Regular Admins can manage members, payment submissions, donations, events and announcements, but cannot grant administrator roles.

## Deploy to Vercel
1. Push the project folder to GitHub.
2. Import the repository in Vercel.
3. Framework: Vite; Build command: `npm run build`; Output directory: `dist`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as Vercel environment variables.
5. Deploy.

## Local development
```bash
npm install
cp .env.example .env
npm run dev
```

## Guru Swamy profile information
Each profile can include: Guru Swamy name; officially conferred spiritual title; temple or institution that conferred the title; date and location of conferment; Guru Parampara; years of Perum Pathai participation; years of Sirum Pathai participation; total number of times Mala Dharanam has been undertaken; total Sabarimala pilgrimages; devotees guided (where recorded); portrait; and a biography of spiritual service and contributions. Publish only after verifying the title, institution and historical figures.

## Devotee workflow
- Devotees create an account and sign in.
- Home displays the next published events and recent announcements.
- Poojai & Events shows date, time, venue and map directions.
- RSVP records the signed-in devotee's attendance once per event.
- Announcements show notices published by SASTA administrators.

## Admin workflow
- Admins use the Admin tab.
- Create Poojai, festival, Yatra, meeting and community event entries.
- Add date, time, venue and address (address powers the map directions link).
- Publish announcements with optional attachment URL.
- Review membership applications separately.

## Security and privacy
- All portal pages require authentication.
- Devotees can only read their own RSVP record.
- Admin-only event and announcement management is enforced by Supabase RLS.
- Keep member NRIC and contact details restricted; only authorized admins should review membership records.
- Configure SMTP/email confirmation and regular database backups before production.

## Notes
The calendar currently provides a date-ordered upcoming event list and category filters, not a month-grid calendar. RSVP is a confirmation only; it does not issue tickets or collect fees. Guru Swamy profiles are only displayed to devotees after an administrator verifies and publishes them. Enter official titles and temple/institution names exactly as confirmed; do not infer or embellish honours or pilgrimage statistics.


## Official SASTA branding and membership PDF
- `public/sasta-logo.jpeg` is the newly supplied SASTA emblem and is used in the portal header and generated membership PDF.
- `public/sasta-membership-template.pdf` is the exact two-page membership form supplied by SASTA.
- The PDF generator fills member particulars onto the original two-page PDF artwork, preserving its original bilingual labels, page layout, declaration, official-use section, annual fee notice and pilgrimage-history page.
- The membership payment amount and payment frequency must be confirmed by SASTA management. This version records payment declarations and bank-transfer references; it does not process card or online banking transactions. Official receipt PDFs are generated only after admin approval. Tax deductibility is subject to applicable law and SASTA tax-exempt eligibility; do not represent a receipt as tax-deductible unless SASTA is legally entitled to issue such receipts.


## Version 2.3 — Mobile-first experience
- Responsive layouts for small phones, large phones, tablets and desktop screens.
- Dedicated bottom navigation on mobile with horizontally scrollable menu items.
- Larger touch targets and mobile-friendly form controls to reduce zooming on phones.
- Responsive Poojai cards, Guru Swamy profiles, announcement panels and admin tabs.
- Admin tables remain readable with horizontal scrolling on narrow screens.
- Improved focus indicators, spacing, typography, contrast and button feedback.
- Added web app manifest and a lightweight service worker so the portal can be added to a phone home screen. The portal still requires an internet connection for Supabase account data and actions.


## Version 2.5 — Responsive UI refinement

- Improved responsive layout behavior across portal pages, navigation, cards, tables, and admin content.
- Redesigned the membership application into three clearly numbered sections with refined field styling, mobile-first spacing, and a prominent submission area.
- Existing membership fields, Supabase table names, and application submission behavior are retained.


## Version 3.0 — Membership administration and contributions
- Registration collects name, email and mobile number; email verification should be enabled in Supabase Auth.
- All newly registered profiles are pending and member pages remain locked until an administrator approves the account.
- Super Admin bootstrap is performed once in Supabase SQL Editor. Super Admin can approve accounts and appoint/remove Admin users.
- Monthly payment submissions are recorded against a member and month. Admin approval creates a receipt number and unlocks a downloadable receipt PDF.
- Donation submissions remain private until approved. Admin approval issues a receipt number and publishes donor name and amount to the approved donation list.
- For a new Supabase project, run `supabase/schema.sql`. For an existing v2.5 database, back it up and run `supabase/v3_migration.sql` only before deploying this version.
- Payment proof upload and payment gateway integration are not included; the current workflow records bank-transfer reference details for manual admin verification.
