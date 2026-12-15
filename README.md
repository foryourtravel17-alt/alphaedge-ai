<!-- // FILE: README.md -->
# AlphaEdge AI

AlphaEdge AI is a mobile-first client dashboard and admin console built with plain HTML, CSS, and JavaScript. The frontend is hosted on Vercel; client records, access control, and admin authentication are backed by a dedicated Supabase project. The client portal uses an AlphaEdge-branded cinematic visual layer with animated chart artwork and cache-versioned assets.

## Production components

- `index.html` + `app.js`: client dashboard UI. It verifies private access links through the `client-dashboard` Supabase Edge Function.
- `admin.html`: Supabase Auth admin sign-in, client management, payment settings and client request review console.
- `style.css`: responsive dark trading-terminal interface.
- `supabase/migrations/`: database schema, role policies, token hashes, and seed records.
- `supabase/functions/client-dashboard/index.ts`: server-side client token validation, dashboard lookup, payment claim submission, withdrawal/capital request submission, and token-validated client request history. The Supabase secret key is read only inside the Edge Function runtime.
- `public.ae_client_requests`: stores client-submitted withdrawal/capital requests with PENDING/APPROVED/REJECTED/COMPLETED statuses; the Admin Console can review/update status, and clients can view their own request history through their private link.
- `.github/workflows/alphaedge-smoke.yml`: runs static smoke checks on pushes and pull requests, plus a daily scheduled production route check.
- `vercel.json`: clean routes and no-store headers for live dashboard assets.
- `data/clients.json`: intentionally empty. Do not add real client data or access tokens to this public repository.

## Deployment

Vercel project:
- Framework preset: Other
- Root directory: repository root
- Build command: empty
- Output directory: empty
- Install command: empty

Supabase project is separate from Bullseye Theory. Apply the SQL migrations in order and deploy the `client-dashboard` Edge Function with JWT verification disabled; the function performs its own private-link validation and returns only the matched client's dashboard fields.

## Admin access

The designated admin email is `foryourtravel17@gmail.com`. Admin sign-in uses Supabase Auth and checks the user's `ae_profiles.role = 'admin'` record. Client CRUD is protected by Postgres Row Level Security.

Client access URLs use `/d?id=CLIENT_ID&t=PRIVATE_TOKEN`. The raw token is issued once by the admin console, stored only as a SHA-256 hash in Supabase, and must be kept private. Use **Generate / Copy Link** to rotate a link; the previous link is invalidated.

## Data and performance integrity

Dashboard values are administrative records until a broker integration is configured. P&L, capital, win rate, trade count, and capital curves are not automatically broker-sourced or independently verified. This version does not execute trades, hold client funds, verify payments automatically, or execute withdrawal payouts. It records withdrawal/capital requests for admin review; actual transfers are handled outside the portal. Do not represent admin-maintained metrics as broker-verified trading results or promise returns.

## Current live status

- Production URL: https://alphaedge-ai-chi.vercel.app
- Admin: https://alphaedge-ai-chi.vercel.app/a-x7k2
- Client route: https://alphaedge-ai-chi.vercel.app/d
- Terms: https://alphaedge-ai-chi.vercel.app/terms
- Payment settings intentionally remain disabled until the owner configures verified UPI/QR and USDT TRC-20 destinations.
- Metrics remain admin-maintained; payment activation remains OFF until the owner supplies and verifies payment destinations.

## Security notes

- Never place Supabase secret/service-role keys in frontend code, GitHub, or Vercel public files.
- Do not commit real client personal data or private access tokens.
- Enable and maintain RLS on every exposed table.
- Admin actions require a verified Supabase Auth session and the database admin role.

## Project handover
See [`HANDOVER.md`](./HANDOVER.md) for the complete setup history, architecture, deployment process, admin/client operating workflow, security notes, demo-data status, and remaining acceptance tests.


## Production security notes
- Admin route: `/a-x7k2` (Vercel rewrite to `admin.html`).
- Terms route: `/terms` (Vercel rewrite to `terms.html`).
- If the production domain changes, update the CORS origin allowlist in `supabase/functions/client-dashboard/index.ts` and redeploy the Edge Function.
- Enable and keep Supabase Auth leaked password protection ON. The current Supabase security advisor still reports it as disabled; enable it manually in Auth settings.
- All account amounts are formatted in INR (₹) using the en-IN locale.
