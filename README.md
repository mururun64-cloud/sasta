# SASTA Devotee Community Portal — v5.0.0

Mobile-friendly SASTA portal built with React + Vite + Supabase and deployed on Vercel.

## Main features
- Email/password login required for all devotees
- Upcoming Poojai and event calendar/list
- Event date, time, temple/venue and full address
- Open venue directions in Google Maps
- Devotee RSVP with one RSVP per account per event
- Announcements for Poojai updates, Yatra notices and community news
- Dedicated Guru Swamy directory with Guru Swamy contact number, formal spiritual title, name of the Guru Swamy who conferred the title, title date and location, Guru Parampara, Sabarimala pilgrimage details, devotees guided, service biography and portrait
- Admin dashboard to create/publish/delete events and announcements, and create/manage Guru Swamy profiles
- Digital SASTA membership application, approval and professional A4 PDF generation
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
6. Configure the server-only environment variables and use the protected one-time Super Admin bootstrap endpoint described in **Initial Super Admin setup** below. Do not promote a user through a browser-side query or store a password in source code.
7. Sign in using the configured Super Admin credentials. Super Admin can approve accounts and appoint/remove Admin users from the Account approvals tab. Regular Admins can manage member records, payment submissions, donations, events and announcements, but cannot grant administrator roles.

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
Each profile can include: Guru Swamy name; Guru Swamy contact number; officially conferred spiritual title; name of the Guru Swamy who conferred the title; date and location of conferment; Guru Parampara; Sabarimala pilgrimage details; devotees guided (where recorded); portrait; and a biography of spiritual service and contributions. The profile does not ask for the total number of Mala Dharanam undertaken. Publish only after verifying the title and conferring details.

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
- The live digital form uses all 18 membership and pilgrimage-history fields. The generated application PDF uses a clean A4 layout with structured field cards and automatic text wrapping.
- The supplied form states an annual membership fee of RM10.00, renewable yearly. The existing payment submission module retains its current monthly records and bank-transfer proof workflow; confirm with SASTA management whether the payment module should also be changed to annual billing before production. This version does not process card or online banking transactions. Official receipt PDFs are generated only after admin approval. Tax deductibility is subject to applicable law and SASTA tax-exempt eligibility; do not represent a receipt as tax-deductible unless SASTA is legally entitled to issue such receipts.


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
- Initial Super Admin creation for v5.0 is performed once through the protected Vercel API endpoint described in **Initial Super Admin setup**. Do not manually insert a Super Admin profile through the browser or SQL Editor. Super Admin can approve accounts and appoint/remove Admin users.
- Monthly payment submissions are recorded against a member and month. Admin approval creates a receipt number and unlocks a downloadable receipt PDF.
- Donation submissions remain private until approved. Admin approval issues a receipt number and publishes donor name and amount to the approved donation list.
- For a new Supabase project, run `supabase/schema.sql`. For an existing v2.5 database, run `supabase/v3_migration.sql` if not already applied, then run `supabase/v4_finance_workflows.sql`. Existing v3 databases need only the v4 migration.
- The original v3 release recorded bank-transfer references only. This limitation is superseded by the v4 proof-upload and receipt workflows described below.

## SASTA v4 enhancements (December 2026)

This release adds rejected membership application editing/deletion, automatic membership PDF generation using the supplied SASTA letterhead, private payment proof uploads, A5 landscape official membership/donation receipts, year-month sequential receipt numbers, donation proof and email receipts, Guru Swamy contact/approval/edit workflows, and an admin financial dashboard with Excel/PDF exports.

### Apply the database upgrade

1. Back up the Supabase database.
2. Open **Supabase Dashboard → SQL Editor**.
3. If the project is still on v2.5, run `supabase/v3_migration.sql` first. If it is already on v3, skip that step.
4. Run `supabase/v4_finance_workflows.sql` against the existing SASTA project.
5. For a brand-new installation, run `supabase/schema.sql` instead (it includes the v4 workflow statements at the end).

The migration creates the private `sasta-payment-proofs` Storage bucket and its member/admin access policies. Do not make this bucket public.

### Configure donation receipt email

The email is sent only after an administrator approves a donation. Deploy the new Supabase Edge Function and configure its secrets:

```bash
supabase functions deploy send-sasta-donation-receipt
supabase secrets set RESEND_API_KEY=YOUR_RESEND_API_KEY
supabase secrets set SASTA_FROM_EMAIL="SASTA Secretariat <receipts@your-verified-domain>"
```

Use a sender address on a domain verified with Resend. The function verifies the caller's Supabase session and requires an approved `admin` or `super_admin` profile. If the email provider is not configured, the donation approval and receipt record still succeed; the administrator can retry using **Email receipt** after configuration.

### Frontend deployment

Commit the updated `src/`, `public/`, `supabase/`, `package.json`, and `README.md` files to GitHub, then redeploy on Vercel. Vercel must retain the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` variables. The `xlsx` dependency is used for genuine `.xlsx` exports. Receipt numbers are allocated by the database RPC and should not be generated with browser timestamps.

### Files changed in this upgrade

- `src/App.jsx` — digital membership application, account approval/role controls, payment review queue, proof preview, donation details, receipt controls, Guru Swamy admin workflow, finance dashboard.
- `src/lib/pdf.js` — clean A4 membership application, official A5 receipts, Guru Swamy and financial report PDF generation.
- `src/style.css` — modern SASTA theme, admin cards, digital form layout and mobile refinements.
- `public/sasta-letterhead.png` — the letterhead image supplied for official SASTA documents.
- `supabase/v4_finance_workflows.sql` — database and Storage upgrade for an existing project.
- `supabase/schema.sql` — includes v4 upgrade for clean installation.
- `supabase/functions/send-sasta-donation-receipt/index.ts` — secure donation receipt email function.
- `api/_supabase.js`, `api/admin/bootstrap-superadmin.js`, `api/admin/delete-user.js` — protected Vercel serverless API helpers and Super Admin account provisioning/deletion.
- `package.json` — adds `xlsx` for Excel workbook downloads.

## SASTA Professional Upgrade — December 2026

### Membership application
- The web application is now a fully digital responsive form based on all 18 particulars and pilgrimage-history fields in the supplied two-page SASTA membership PDF.
- The generated application PDF is rebuilt as a clean, professional A4 document with the SASTA emblem, official identity, structured field cards, declaration, applicant signature, and an official-use section. Long addresses and responses wrap inside their field containers rather than overflowing columns.
- The old paper-line PDF is retained only as a source reference; the live application and generated PDF no longer depend on writing lines in that template.

### Administrator workflows
- Account approvals include Approve and Reject. Approved Super Admins additionally have Make Admin, Remove Admin and Delete controls. Account deletion is performed by a protected server API using the Supabase service-role key; the browser never receives that key.
- Membership payment submissions show a Preview action for uploaded proof, followed by Approve & Issue Receipt or Reject. Both decisions remove the item from the pending queue; completed records remain available in the Financial Dashboard.
- The A5 landscape **OFFICIAL MEMBERSHIP PAYMENT RECEIPT** includes the SASTA emblem and the exact official organisation name, address, telephone number and email address.
- The Membership Application page no longer displays the “No payment required” message.

### Initial Super Admin setup
1. Add the following environment variables in **Vercel → Project → Settings → Environment Variables**. Use a unique password of at least 12 characters and a long random bootstrap secret:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only; never use a `VITE_` prefix)
   - `SASTA_BOOTSTRAP_SECRET`
   - `SASTA_SUPERADMIN_EMAIL` (example account email: `superadmin@malaysiasasta.com`)
   - `SASTA_SUPERADMIN_PASSWORD`
   - `SASTA_SUPERADMIN_NAME` (optional)
2. Keep the existing browser variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Deploy the project to Vercel. After deployment, invoke the one-time endpoint from a secure terminal, replacing the deployment URL and secret:

   ```bash
   curl -X POST https://YOUR-VERCEL-DOMAIN/api/admin/bootstrap-superadmin \\
     -H "x-sasta-bootstrap-secret: YOUR_SASTA_BOOTSTRAP_SECRET"
   ```
4. The endpoint creates the configured email/password account, confirms the email, and grants the approved `super_admin` role. It refuses to run if a Super Admin already exists.
5. After successful creation, remove `SASTA_BOOTSTRAP_SECRET` and `SASTA_SUPERADMIN_PASSWORD` from Vercel and redeploy. Keep `SUPABASE_SERVICE_ROLE_KEY` server-side for protected admin operations.

Do not commit real `.env` files, service-role keys, bootstrap secrets or passwords to GitHub. The `.env.example` file contains placeholders only. If an account password is lost, use Supabase Auth's password-reset process rather than adding a permanent password to source code.

### GitHub / Vercel API deployment
- Include the complete `api/` directory in the GitHub repository. Vercel deploys `api/admin/bootstrap-superadmin.js` and `api/admin/delete-user.js` as serverless functions; `api/_supabase.js` is a shared server-only helper.
- `api/_supabase.js` validates required environment settings and provides authenticated Super Admin checks. The delete endpoint blocks self-deletion and prevents deletion of another Super Admin.
- After adding or changing environment variables, redeploy the Vercel project so the serverless functions receive the updated settings.


## PDF documents (v5.1)
All SASTA PDFs are generated dynamically from live application/payment records using the branded PDF generator in `src/lib/pdf.js`. Static PDF template files have been removed from `public/`. The generated documents use the SASTA logo and official organisation name, address, telephone and email. No database migration is required for this document redesign.