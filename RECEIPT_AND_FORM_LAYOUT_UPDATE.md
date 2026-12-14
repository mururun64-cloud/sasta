# SASTA v5.0.1 — Form and receipt layout update

This update addresses the three supplied PDF screenshots:

- Membership application PDF: long bilingual field labels now wrap within their field card. Card height is calculated from both label and value line counts so text remains inside the card.
- Official membership payment receipt: redesigned A5 landscape masthead and content grid. The outer border is drawn before the masthead so it cannot strike through the organisation name. Logo, organisation details, receipt metadata, payer details, payment details, total and authorisation area use consistent spacing.
- Official donation receipt: uses the same corrected receipt layout while retaining the donation title and purpose field.

No database migration is required for this visual-only update. Existing Supabase records and the v4 finance migration are unchanged.

## Verification

`node --check src/lib/pdf.js` passed. A full Vite production build could not be completed in this environment because `npm install` timed out; run `npm install` and `npm run build` in the project environment before production deployment.
