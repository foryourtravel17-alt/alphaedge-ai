# Render preview deployment

This deployment target is a **separate preview**, not a replacement for the existing Vercel production site.

- Render service name: `alphaedge-ai-preview-3ifg`
- Source branch: `feature/paper-engine-safety-v2`
- Hosting mode: free static site on Render's global CDN.
- Build command: `node scripts/build-render-static.js`
- Published directory: `dist/`
- Automatic deploys: only after linked Git checks pass.
- Render Blueprint: `render.yaml`

The build script intentionally publishes only the browser-facing HTML, CSS, JavaScript, and illustrative OHLCV fixture JSON. It excludes Supabase Edge Function source, SQL migrations, test and build scripts, GitHub workflows, README/HANDOVER files, the unused Vercel-only `api/bars.js` function, and `data/clients.json`.

The charts and replay labs read the committed fixture JSON directly. They do not call `/api/bars`, so the Render static preview does not publish a fake or nonfunctional API route.

## Supabase authentication for the Render preview

The Render preview now uses separate Supabase Auth email/password accounts for clients and investors. The old private-link endpoint is intentionally preserved for the existing Vercel production site.

- `admin-client-account` Edge Function v1: verifies the signed-in administrator session and `ae_profiles.role = 'admin'`, checks the selected client record, creates the Auth user, and links it to `ae_profiles.role = 'client'` / `client_id`.
- `client-dashboard-auth` Edge Function v1: verifies the user's Supabase Auth session, resolves the linked client record from `ae_profiles`, and handles dashboard, payment-claim, and request-history actions without accepting URL tokens.
- Legacy `client-dashboard` Edge Function v12 remains unchanged and continues to serve the old Vercel private-link frontend until a separate production migration is approved.

Both new functions allow the existing Vercel and Render preview origins plus localhost. The browser sends the user's Supabase access token; service keys remain inside Edge Function runtime only.

On Render, open `/a-x7k2`, sign in as the designated admin, create/select a client record, set its status to ACTIVE and grant access, then set a client email and unique password in the CLIENT / INVESTOR LOGIN section and choose CREATE CLIENT LOGIN. Clients sign in at `/d` using those credentials. The admin password must never be shared.

Turnstile is included on the Render admin and client login screens. The configured Cloudflare Turnstile widget must authorize the Render hostname `alphaedge-ai-preview-3ifg.onrender.com`; if the challenge does not render, add that hostname to the widget's allowed hostnames in Cloudflare.

No database schema, RLS policy, client record, paper-worker code, provider configuration, or cron schedule was changed by this account-login implementation. No test client user has been created yet; that needs the target client's email and an active client record.

Supabase Auth redirect settings were not changed. They are not needed for ordinary password sign-in; password-reset email redirects may still require the Render hostname in the project's Auth redirect URL allowlist.

The existing Vercel production site and its legacy client-link flow remain unchanged.
