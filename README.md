<!-- // FILE: README.md -->
# AlphaEdge AI

AlphaEdge AI is a mobile-first client dashboard and admin console built with plain HTML, CSS, and JavaScript. The frontend is hosted on Vercel; client records, access control, and admin authentication are backed by a dedicated Supabase project. The client portal uses an AlphaEdge-branded cinematic visual layer with animated chart artwork and cache-versioned assets.

## Production components

- `index.html` + `app.js`: Render preview client dashboard UI. It uses Cloudflare Turnstile + Supabase email OTP and the `client-dashboard-auth` Edge Function; the existing Vercel production build retains its legacy link flow until a separate migration is approved.
- `admin.html`: Supabase Auth admin sign-in, client management, payment settings and client request review console.
- `style.css`: responsive dark trading-terminal interface.
- `supabase/migrations/`: database schema, role policies, token hashes, and seed records.
- `supabase/functions/client-dashboard/index.ts`: legacy Vercel private-link validation and dashboard/payment/request actions.
- `supabase/functions/client-dashboard-auth/index.ts`: Render preview JWT-authenticated email-OTP self-registration, dashboard, payment-claim, and request actions.
- `supabase/functions/admin-client-account/index.ts`: older admin-only password provisioning function (not used by the current Render UI). Server keys are read only inside Edge Function runtimes.
- `public.ae_client_requests`: stores client-submitted withdrawal/capital requests with PENDING/APPROVED/REJECTED/COMPLETED statuses; the Admin Console can review/update status, and authenticated clients can view their own request history.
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

Supabase project is separate from Bullseye Theory. The Render preview's `client-dashboard-auth` function has gateway JWT verification disabled but validates the bearer user session and confirmed email itself. The old `client-dashboard` token endpoint remains active for the existing Vercel frontend.

## Official client support

- Official Telegram support identity: [@alphaedge_clientcare](https://t.me/alphaedge_clientcare).
- Client portal support actions, the client portal footer, investor-preview footer, and Terms contact section point to this Telegram identity.
- Use only the official Telegram support identity listed above.
- Never ask clients to send passwords, one-time codes, private access tokens, or full payment credentials.
- The private announcement-channel invite link is not stored in this repository; share it directly with intended clients when appropriate.

## Admin access

The designated admin email is `foryourtravel17@gmail.com`. Admin sign-in uses Supabase Auth, Cloudflare Turnstile CAPTCHA and checks the user's `ae_profiles.role = 'admin'` record. Client CRUD is protected by Postgres Row Level Security.

For the Render preview, a client self-registers at `/d` with their own email and a 6-digit OTP after Cloudflare human verification. The backend creates a `PENDING_VERIFY` client record and maps the verified Auth user through `ae_profiles`. Admin approves access by setting status to ACTIVE and enabling dashboard access. No client password or private URL is issued. The existing Vercel production frontend still uses the legacy private-link flow until its separate migration is approved.

For numeric OTP delivery, both the Supabase **Confirm sign up** and **Magic link or OTP** email templates must contain `{{ .Token }}`. See `EMAIL_OTP_SETUP.md`. The Cloudflare Turnstile widget must allow the Render hostname.

## Data and performance integrity

Dashboard values are administrative records. P&L, capital, win rate, trade count, and capital curves are not automatically sourced from an independent data provider or independently verified. This version does not execute trades, hold client funds, verify payments automatically, or execute withdrawal payouts. It records withdrawal/capital requests for admin review; actual transfers are handled outside the portal. Do not represent admin-maintained metrics as independently verified trading results or promise returns.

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
See [`HANDOVER.md`](./HANDOVER.md) for the architecture, current production status, admin/client operating workflow, security notes, known limitations, and owner acceptance checklist.


## Production security notes
- Admin route: `/a-x7k2` (Vercel rewrite to `admin.html`).
- Terms route: `/terms` (Vercel rewrite to `terms.html`).
- If the production domain changes, update the CORS origin allowlist in `supabase/functions/client-dashboard/index.ts` and redeploy the Edge Function.
- Enable and keep Supabase Auth leaked password protection ON. The current Supabase security advisor still reports it as disabled; enable it manually in Auth settings.
- All account amounts are formatted in INR (₹) using the en-IN locale.

## Investor paper-trading demo (V1)

- Demo route: `/investor-demo` (Vercel rewrite to `investor-demo.html`).
- The demo uses Supabase Auth email/password sign-in and checks `ae_profiles` before opening the terminal.
- Approved investor accounts use `ae_profiles.role = 'client'` and must be linked to an existing `ae_clients.id` through `ae_profiles.client_id`. The linked client must be `status = 'ACTIVE'` and `access = true`. Admin accounts with `ae_profiles.role = 'admin'` may also enter the demo.
- Admins continue to control investor access using the existing client record controls: set access false or status PAUSED to block the investor terminal. Restore ACTIVE + access true to re-enable.
- To provision an investor for the Render client dashboard: select their client record in Admin Console and create a separate email/password login. The server creates the Auth user and matching `ae_profiles` row; never share an admin password or publish investor credentials.
- The paper engine demonstrates EMA 9/21 + RSI 14 signals, ATR-based stop placement, a 2R target model, 0.5% virtual risk per trade, a maximum of three open positions, and simulated transaction costs.
- Demo capital starts at ₹10,00,000. Trades and simulated balances sync to the RLS-protected `ae_paper_accounts` table per authenticated user, with a browser-local recovery cache. This is a mutable paper-simulation snapshot, not an independently verified or broker-grade audit ledger.
- Supported instruments are NIFTY 50, BANK NIFTY, BTC/USDT and ETH/USDT, using the existing delayed OHLCV endpoint and committed illustrative fallback data. Every display is labelled as delayed/illustrative. No broker connection, live order routing, deposits, custody or payments are enabled.
- The paper engine is a product demonstration, not a verified strategy, performance record, investment recommendation or guarantee of returns.


- Investor-only demo access is provisioned with `ae_profiles.role = 'investor'` and `client_id IS NULL`; this is separate from client subscription access and does not grant admin privileges. See HANDOVER.md §17.
