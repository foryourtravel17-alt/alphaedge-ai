# Render preview deployment

This deployment target is a **separate preview**, not a replacement for the existing Vercel production site.

- Render service name: `alphaedge-ai-preview`
- Source branch: `feature/paper-engine-safety-v2`
- Hosting mode: free static site on Render's global CDN.
- Build command: `node scripts/build-render-static.js`
- Published directory: `dist/`
- Automatic deploys: only after linked Git checks pass.
- Render Blueprint: `render.yaml`

The build script intentionally publishes only the browser-facing HTML, CSS, JavaScript, and illustrative OHLCV fixture JSON. It excludes Supabase Edge Function source, SQL migrations, test and build scripts, GitHub workflows, README/HANDOVER files, the unused Vercel-only `api/bars.js` function, and `data/clients.json`.

The charts and replay labs read the committed fixture JSON directly. They do not call `/api/bars`, so the Render static preview does not publish a fake or nonfunctional API route.

## Important connection gate

The Supabase `client-dashboard` Edge Function currently allows the Vercel production origin and local development origins only. The Render domain must be known first, then explicitly added to the Edge Function CORS allowlist and to any required Supabase Auth redirect allowlist before testing the client dashboard's authenticated flows on Render. No Supabase production function, Auth setting, database, RLS policy, migration, worker or cron has been changed by this preview setup.

The Render site is not live until its Blueprint is applied in the confirmed Render workspace. The existing Vercel production site remains unchanged.
