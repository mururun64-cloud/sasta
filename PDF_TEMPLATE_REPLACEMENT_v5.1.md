# SASTA v5.1 — New dynamic PDF document system

## What changed
- Removed the old static membership PDF template and old reference PDF from `public/`.
- Membership applications are generated dynamically from the submitted member data.
- Membership payment receipts and donation receipts are generated dynamically from approved transaction records.
- Guru Swamy profiles and financial reports continue to use the same SASTA-branded PDF generator.
- Standardised the organisation identity block:
  - PERTUBUHAN SABARIMALAI AYYAPPAN SEVAI THONDARGAL AMAIPPU MALAYSIA (SASTA)
  - 24-3A, Jalan 15/48A, Sentul Raya Boulevard, 51000 Sentul, Kuala Lumpur, Malaysia
  - Tel: +6016 332 7064
  - Email: malaysiasasta@gmail.com

## Design approach
- A4 portrait membership application with a clear header, numbered sections, adaptive field cards and page numbering.
- A5 landscape official membership and donation receipts with a structured masthead, receipt metadata, payer/payment details, prominent total and authorisation line.
- All document contents are populated from current system data; no PDF is used as a background/template.

## Deployment
- No Supabase SQL migration is required.
- Replace the existing project files with this package, commit and push to GitHub, then redeploy on Vercel.
- Run `npm install` and `npm run build` before production release.
