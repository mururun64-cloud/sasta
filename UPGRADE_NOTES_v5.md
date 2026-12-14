# SASTA Portal v5.0.0 — Upgrade Notes

## What changed
- Reworked the membership application as a digital, mobile-responsive form with all 18 fields from the supplied SASTA application PDF.
- Replaced the public membership template with a clean, two-page, line-free A4 form; the original uploaded paper PDF is preserved as `public/sasta-membership-original-reference.pdf`.
- Rebuilt generated membership application PDFs with professional field cards, automatic wrapping, declaration/signature and official-use fields.
- Updated official A5 landscape membership receipts with the SASTA emblem, exact organisation name, address, phone and email.
- Removed the “No payment required” text from the Membership Application page.
- Added payment-proof Preview and pending-only payment review. Approve & Issue Receipt / Reject remove the item from the pending queue.
- Added account Approve / Reject and Super Admin-only Make Admin / Remove Admin / Delete actions.
- Added protected Vercel APIs for one-time Super Admin creation and account deletion.
- Refreshed theme, admin cards, mobile form layout, navigation and logo asset size.

## Before production
1. Install dependencies and run `npm run build` locally or allow Vercel to install dependencies during deployment.
2. Set browser Supabase variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
3. Set server-only variables in Vercel: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SASTA_BOOTSTRAP_SECRET`, `SASTA_SUPERADMIN_EMAIL`, `SASTA_SUPERADMIN_PASSWORD`, and optional `SASTA_SUPERADMIN_NAME`.
4. Deploy to Vercel and call `/api/admin/bootstrap-superadmin` once using the `x-sasta-bootstrap-secret` header. Follow the README for the exact curl command.
5. Remove the bootstrap secret and initial password from Vercel after the first Super Admin is created. Never commit actual secrets to GitHub.
6. Test member registration, application submission, proof preview, receipt approval, role assignment and mobile layouts before opening the portal to members.

## Important business rule
The supplied application PDF states an annual membership fee of RM10.00, renewable yearly. The existing payment module still records monthly submissions to preserve the v4 workflow. Confirm whether SASTA wants that payment module converted to annual billing before production.
