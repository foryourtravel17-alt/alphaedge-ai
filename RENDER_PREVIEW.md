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

## Supabase origin integration

The Supabase `client-dashboard` Edge Function CORS allowlist now includes:

- Existing Vercel production origin: `https://alphaedge-ai-chi.vercel.app`
- Render preview origin: `https://alphaedge-ai-preview-3ifg.onrender.com`
- Existing localhost development origins.

The updated function is deployed as version 12. It preserves its existing private-link validation and request/payment handling. No database schema, RLS policy, Auth setting, paper-worker code, provider configuration, or cron schedule was changed in this CORS update.

Supabase Auth redirect settings were not changed. Any email/password-reset flow that redirects back to the Render hostname may still require that hostname to be added to the project's Auth redirect URL allowlist.

The existing Vercel production site remains unchanged.
