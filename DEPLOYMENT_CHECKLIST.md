# SASTA Portal v5.0 — Deployment checklist

Follow these steps in order. Do not paste private keys or passwords into GitHub or this chat.

## A. Supabase database

1. Open Supabase Dashboard → your SASTA project → SQL Editor.
2. Back up the existing database before running any migration.
3. If this is a **brand-new Supabase project**, run the complete `supabase/schema.sql` once.
4. If this is the **existing v4 SASTA project**, do not rerun `schema.sql` over the live database. Confirm the v4 finance migration has already been applied; if not, run `supabase/v4_finance_workflows.sql`. The v5 release does not require a separate v5 SQL migration in this package.
5. In Project Settings → API, copy the Project URL, anon/publishable key, and service-role/secret key. Keep the service-role/secret key private.

## B. GitHub

1. Extract the ZIP. Upload/commit the project contents to the existing SASTA repository, including the complete `api/` folder, `src/`, `public/`, `supabase/`, `package.json`, `vercel.json`, and `index.html`.
2. Do not upload a real `.env` file. `.env.example` contains placeholders and is safe to keep.
3. Commit to the branch connected to Vercel (usually `main`).

## C. Vercel environment variables

In Vercel → Project → Settings → Environment Variables, add the following. Apply to Production; apply to Preview too only if you intend to test the admin bootstrap on a Preview deployment.

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | Supabase Project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon/publishable key |
| `SUPABASE_URL` | Same Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role/secret key (server-side only) |
| `SASTA_BOOTSTRAP_SECRET` | A long, unique random secret |
| `SASTA_SUPERADMIN_EMAIL` | The email address you want for the first Super Admin |
| `SASTA_SUPERADMIN_PASSWORD` | A unique password of at least 12 characters |
| `SASTA_SUPERADMIN_NAME` | `SASTA Super Administrator` (optional) |

Never prefix the service-role key, bootstrap secret, or Super Admin password with `VITE_`.

## D. Deploy and create the first Super Admin

1. In Vercel, set Framework Preset to **Vite**, Build Command to `npm run build`, and Output Directory to `dist`.
2. Deploy the connected GitHub branch and wait for the deployment to complete.
3. From a secure terminal, call the one-time endpoint (replace the domain and secret):

```bash
curl -X POST https://YOUR-VERCEL-DOMAIN/api/admin/bootstrap-superadmin \
  -H "x-sasta-bootstrap-secret: YOUR_SASTA_BOOTSTRAP_SECRET"
```

4. A successful response should report that the initial Super Admin was created. Sign in at the deployed portal using the configured email and password.
5. Immediately remove `SASTA_BOOTSTRAP_SECRET` and `SASTA_SUPERADMIN_PASSWORD` from Vercel and redeploy. Keep `SUPABASE_SERVICE_ROLE_KEY` configured server-side for protected admin operations.

## E. Production smoke test

- Register a test member and verify its profile is pending.
- Submit a membership application and verify its fields and generated A4 PDF.
- Sign in as Super Admin and test Approve and Reject for a test account.
- Test Make Admin and Remove Admin with a separate test account.
- Submit a test payment proof; preview it, reject it, then test a separate payment approval and receipt.
- Verify the receipt shows the SASTA logo and official contact details.
- Test the portal on a phone-sized browser viewport.
- Confirm a normal member cannot access admin pages or admin-only actions.

## Important

- Do not share the service-role key, bootstrap secret, or password.
- The current project preserves the existing monthly payment workflow. The supplied membership application reference states an annual RM10 fee; confirm the association's intended billing rule before taking real payments.
- A successful frontend build does not prove database policies, Storage permissions, email delivery, or payment workflows. Complete the smoke tests before production launch.
