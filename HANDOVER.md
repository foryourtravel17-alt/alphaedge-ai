<!-- // FILE: HANDOVER.md -->
# AlphaEdge AI — Complete Project Handover

Last reviewed: 25 December 2026

This is the operational handover for the AlphaEdge AI client portal and admin console. It distinguishes verified implementation from features that are deliberately disabled or still require owner action. It does not contain passwords, private client links, payment credentials, or server secrets.

## 1. Project identity

- Product: AlphaEdge AI — Client Terminal and Admin Console.
- GitHub: https://github.com/foryourtravel17-alt/alphaedge-ai
- Branch: `main`
- Production: https://alphaedge-ai-chi.vercel.app
- Client route: https://alphaedge-ai-chi.vercel.app/d
- Admin route: https://alphaedge-ai-chi.vercel.app/a-x7k2
- Terms route: https://alphaedge-ai-chi.vercel.app/terms
- Supabase project reference: `qyeugkptuslyygadwiho`
- Supabase URL: https://qyeugkptuslyygadwiho.supabase.co
- Designated admin email: `foryourtravel17@gmail.com`
- Support: official Telegram identity `@alphaedge_clientcare` (owner-confirmed); use Telegram for client support. Use Telegram as the only official client-support channel.
- Telegram announcement channel: private, with approval for new members enabled. Its private invite URL/token must not be committed to Git or public source files.

**Isolation rule:** AlphaEdge AI uses only this repository and its dedicated Supabase project. Do not mix it with Bullseye Theory repositories, databases, functions, credentials, or automations.

## 2. Production architecture

The frontend is static HTML, CSS and JavaScript hosted on Vercel. No npm build step is required.

| Component | Responsibility |
|---|---|
| `index.html`, `app.js`, `style.css`, `charts.js` | Client terminal, monochrome responsive visual layer, vanilla-canvas market charts, request forms and client-side states |
| `admin.html` | Supabase Auth admin sign-in, client management, private-link issuance/rotation, payment settings and request review |
| `investor-preview.html`, `investor-preview.js`, `investor-preview.css` | Public investor product overview and read-only synthetic replay showcase; no investor login, investment solicitation, or live data |
| `terms.html` | Public terms page; draft wording requires legal review before commercial use |
| `vercel.json` | Clean routes and no-store cache headers |
| `supabase/migrations/` | Database schema, RLS, role bootstrap, token security, payment settings and request workflow |
| `supabase/functions/client-dashboard/index.ts` | Private-link validation and server-side client dashboard, payment claim, and request operations |
| `api/bars.js` | Server-only delayed OHLCV bars endpoint for allowlisted symbols/timeframes |
| `data/bars/*.json` | Committed illustrative fallback OHLCV data; not verified market history |
| `.github/workflows/alphaedge-smoke.yml` | Push/PR static checks and scheduled production route checks |

### Routes

- `/` — public client app shell.
- `/d?id=CLIENT_ID&t=PRIVATE_TOKEN` — private client dashboard.
- `/a-x7k2` — admin console.
- `/terms` — terms page.
- `/api/bars?symbol=NIFTY&tf=1d` — synthetic fixture JSON only; `executionEligible` is always false.
- `/investor-preview` — public product overview, build-status disclosures, roadmap and synthetic replay showcase.
- `/investor-demo` — private owner-only paper simulator and replay workbench.

The private client URL is a bearer credential. Anyone who obtains a valid link may access that client's permitted dashboard data. Keep links private and rotate a link immediately if it is exposed or lost.

## 3. Supabase production state

Verified live project status:
- Project is active.
- Edge Function `client-dashboard` is ACTIVE, version **10**.
- Platform JWT verification is disabled intentionally because the function validates the private client ID/token itself.
- Four public tables were found; all have Row Level Security enabled:
  - `ae_profiles`
  - `ae_clients`
  - `ae_settings`
  - `ae_client_requests`
- Twelve migrations are recorded in the live migration history. Do not replay them blindly or duplicate their schema changes.
- Current database inventory at review: one admin profile, three client records and five request records. No client-specific information is reproduced in this document.

### Private-link security

1. Admin issues a cryptographically random client token.
2. Only the SHA-256 hash is stored in `ae_clients.access_token_hash`.
3. The raw token is shown/copied at issuance and must be saved privately by the owner.
4. Client browser sends ID/token to the Edge Function.
5. Edge Function hashes the token and validates the matching record server-side.
6. Server secret is read only from Supabase Edge Function environment variables; never place it in frontend code, GitHub, or public files.
7. Rotating a link changes the stored hash and invalidates the previous link.

### Edge Function v10 hardening

The latest deployment adds two access checks:
- Client request-history retrieval now requires the matched account to be ACTIVE and dashboard access to be enabled.
- Payment claim submission now requires a valid client link, an AWAITING_PAYMENT account, dashboard access not already granted, and the global payment setting to be enabled. The update is additionally scoped to AWAITING_PAYMENT.

The function still validates request types and amount bounds, limits request history to the latest 20 rows, and returns only the fields needed by the client portal.

## 4. Admin console operating guide

Open https://alphaedge-ai-chi.vercel.app/a-x7k2

1. Sign in using the designated admin email and the six-digit email OTP. Complete the Cloudflare Turnstile check when prompted; no admin password is used by the current console.
2. The admin console checks the signed-in account's database role before loading management controls.
3. Create or select a client record.
4. Maintain the account fields (plan, status, capital, P&L, win rate, trade count and capital curve) only from records you can substantiate.
5. Set status to ACTIVE and grant dashboard access only after the business has completed its own approval checks.
6. Save changes to the database.
7. Generate/copy a private link for a new client. For an existing client, use the link rotation action; the previous link is invalidated.
8. Review client withdrawal/capital requests in the request review area and update their status only after the actual business decision/action is complete.
9. Export CSV only when needed for private internal records. Protect exported personal data.

Never send a Supabase password, service secret, raw client token or database credential in chat or to a customer.

## 5. Client portal workflow

The client opens the individual URL supplied by the admin. No Supabase login is required for the client.

Available client features:
- Client identity and access status.
- Account capital, daily P&L, win rate and trade count.
- Capital curve when at least two points are saved; it is labelled as illustrative.
- Withdrawal request submission.
- Capital request submission, including preset values and a custom amount.
- My Requests history for the latest 20 requests, with status and timestamps.
- Subscription/payment state screens when relevant.

The client portal records a request; it does not approve or execute a withdrawal, transfer funds, or automatically add capital. Admin review is a separate business operation.

## 6. Payment state — deliberately OFF

Live database values were checked on 16 December 2026:
- `payments_enabled = false`
- UPI ID configured: **No**
- QR image configured: **No**
- USDT address configured: **No**
- Network setting: `TRC-20`

Do not turn payments on until the owner supplies and independently verifies:
1. Correct UPI ID and payee/display name.
2. Correct QR image belonging to that payee.
3. Correct USDT address and confirmation of the intended network.
4. Final subscription prices and payment instructions.
5. A documented manual verification process and customer receipt/support workflow.

No payment gateway, webhook, automatic payment verification, refund automation or payout automation is implemented. A payment reference is only a claim for manual review, not proof of settlement. Never invent or reuse payment destinations.

## 7. Data integrity and product limitations

- Dashboard figures are admin-maintained records; they are not automatically sourced or independently audited.
- The capital curve is illustrative account data, not a live market chart.
- `/api/bars` now serves only committed synthetic fixtures. It has no Yahoo Finance or Binance network requests and always returns `source: illustrative` with `executionEligible: false`. The server-side paper worker also fails closed with `MARKET_DATA_APPROVED=false`.
- The private `/investor-demo` simulator is now owner-only: the frontend requires the designated admin role and exact owner email, while the staged RLS migration restricts read/insert/update to that same owner identity and requires `client_id is null`. Client and investor accounts are not eligible. The staged server worker now independently checks the Supabase Auth user email through the Auth Admin endpoint and rejects every non-admin, client-linked, investor, or unverifiable account before processing; this duplicates the owner boundary because its service-role key bypasses RLS. The worker remains disabled by `MARKET_DATA_APPROVED=false`.
- Both the private simulator and client-facing chart renderer load only committed `data/bars/*.json` fixtures. The private simulator reads the files directly; the client charts read the same fixtures directly; neither calls `/api/bars` or any external provider. The API route is also fixture-only. These sequences are synthetic illustrations, not verified historical or live market data. The owner engine replays each fixture once and then advances only when unseen fixture candles exist.
- The new public `/investor-preview` page presents product architecture, current build status, synthetic replay, open regulatory/data/partner gates, and a staged roadmap. It contains no customer, revenue, backtest, partnership or approval claim that has not been verified.
- The owner-only terminal includes an isolated replay lab that does not write to the saved account, plus a backup-before-reset action for the saved synthetic paper account. Reset is explicit and requires confirmation.
- Synthetic fixture timestamps are treated as replay sequence markers by the simulator; they are not compared with the wall clock or represented as exchange timestamps. The replay engine uses deterministic bar order, adverse fills, 0.05% per-side fee and slippage assumptions, 0.5% virtual risk sizing, ATR-based stops and a 2R target. These are software-test mechanics, not evidence of profitability.
- India retail-algo readiness is a future partner-led workstream. No SEBI registration, exchange approval, broker empanelment, data rights or signed partnership is claimed. See the investor preview and its linked official SEBI/NSE references; obtain qualified legal review before commercial or customer-facing use.
- Synthetic replay can create simulated positions and P&L only. It does not submit broker/exchange orders, custody funds, connect credentials, or provide investment management.
- `charts.js` adds a vanilla-canvas candlestick terminal with a watchlist, 5m/15m/1h/1d timeframe controls, EMA 20 and VWAP overlays, mobile Chart/Watchlist/Stats tabs and a three-column desktop layout.\n- Market-chart timestamps are Unix seconds and are converted to milliseconds for JavaScript Date labels. Every chart is labelled `DELAYED · ILLUSTRATIVE`; if the bars API fails or returns a non-OK response, the client retries the committed symbol fixture directly. This remains sample/reference data, not verified market history or execution data.
- No trade execution, custody of funds, automated investment management, market feed, or automated payout exists in this release.
- The portal is an account-information and request-management interface.
- Do not promise returns or present illustrative metrics as verified performance.
- Do not onboard customers into a funds/capital arrangement until the owner has completed the required legal, regulatory, tax and operational review for the actual business model.

## 8. Legal and commercial review — owner action required

The public Terms page exists, but publishing a page does not establish legal compliance. The refund language currently describes a seven-day window and a 5% processing charge; the owner must confirm that this is accurate, lawful, disclosed before payment, and consistent with the actual service. A qualified India-based legal/compliance professional should review at least:
- The actual service model and whether any regulated activity is involved.
- Customer-facing claims, performance illustrations and risk disclosures.
- Subscription, capital deployment and refund wording.
- Withdrawal handling, dispute process and customer support obligations.
- Privacy notice, personal-data retention/deletion and consent requirements.
- Tax, invoicing and consumer-protection requirements.

Do not treat this handover as a legal opinion or a compliance certificate.

## 9. Security and operational findings

- Supabase security advisor currently reports **Leaked Password Protection Disabled** (warning). Enable it in Supabase Auth settings if the project's plan supports it; the current project plan may restrict this control. Re-check the advisor after enabling.
- Two database indexes are currently flagged as unused. This is informational; do not drop them without reviewing query patterns and production impact.
- RLS is enabled on all four public tables checked.
- No server-side secret was found in the inspected frontend source. Keep the Edge Function secret only in Supabase runtime secrets.
- Client links are bearer credentials. Revoke/rotate compromised links immediately.
- Historical support fallback note superseded: the official Telegram support identity is now configured and shown in the client portal.

## 10. CI/CD and release checks

GitHub Actions workflow: `.github/workflows/alphaedge-smoke.yml`

Triggers:
- Push to `main`
- Pull requests targeting `main`
- Manual workflow dispatch
- Daily schedule at 03:30 UTC (09:00 India time)

Checks include:
- Client JavaScript syntax.\n- Market chart renderer JavaScript syntax and required UI/data-fallback markers.\n- Monochrome design-token and chart-badge markers.
- Bars API JavaScript syntax.
- Admin inline JavaScript syntax.
- Vercel route configuration, including `/api/bars`, `/investor-demo` and `/investor-preview`.
- Investor preview, replay-engine and owner backup/reset syntax and static guardrails.
- Committed fallback data schema for all 16 symbol/timeframe combinations.
- Client request-history feature markers.
- Scheduled/manual HTTP 200 checks for `/d`, `/a-x7k2`, `/terms`, `/app.js`, and `/style.css`, plus a bars JSON response-shape check.
- Patch whitespace.
- Guard against server-side secret references in frontend files.

A green static smoke check does not test a signed-in admin session, a private client token, payment settlement, or the visual rendering on the owner's device. These still require real-browser acceptance.

## 11. Owner acceptance checklist

- [ ] Sign in to the admin console and confirm the admin role is accepted.
- [ ] Create a disposable test client, issue a private link, open it on mobile, and then rotate/revoke it.
- [ ] Test an inactive client link and confirm the dashboard remains blocked.
- [ ] Test an ACTIVE test client and confirm metrics and capital curve render as intended.
- [ ] Submit a test withdrawal and capital request; verify it appears in Admin and My Requests; then clean up the test record if appropriate.
- [ ] Confirm the new v10 request-history and payment guards behave as expected in a real browser.
- [ ] Review the full mobile visual design on the actual device; report any mismatch with a screenshot.
- [ ] Enable leaked-password protection if available on the current plan.
- [ ] Obtain legal/compliance review and approve final customer-facing terms.
- [ ] Supply and verify payment details before enabling payments.
- [ ] Configure a real support channel and publish its hours/contact details before customer onboarding.

## 12. Quick links

- Production client portal: https://alphaedge-ai-chi.vercel.app/d
- Admin console: https://alphaedge-ai-chi.vercel.app/a-x7k2
- Terms page: https://alphaedge-ai-chi.vercel.app/terms
- GitHub repository: https://github.com/foryourtravel17-alt/alphaedge-ai
- Supabase dashboard: https://supabase.com/dashboard/project/qyeugkptuslyygadwiho

## 13. Final status

**Implemented and deployed:** static client/admin application, Supabase schema and RLS, hashed private client links, admin client management, request workflow/history, guarded payment-claim endpoint, Terms page, versioned assets, GitHub smoke workflow, and this handover.

**Not enabled / not implemented:** payment collection, automatic verification, payouts, trading execution, live market data, and automated funds movement.

**Still owner-dependent:** legal/compliance approval, verified payment details, support contact, leaked-password protection setting (plan-dependent), and real mobile/admin/client browser acceptance.

This is a technical handover of the current implementation, not a claim that the business is ready to accept funds or that all legal/commercial obligations have been completed.


## 14. Investor paper-trading demo V1 — feature branch

- Feature branch: `feature/investor-paper-trading-v1`.
- New route: `/investor-demo`, served by `investor-demo.html`.
- New files: `investor-demo.html`, `investor-demo.css`, and `investor-demo.js`.
- Sign-in uses Supabase Auth. The frontend checks `ae_profiles.role`; investor/client users must have a `client_id` mapping to an existing `ae_clients` record with `status = ACTIVE` and `access = true`. Admin role users may also enter.
- Existing admin client controls remain the access gate: pausing the linked client or disabling access blocks the demo on the next authentication check.
- Paper engine: EMA 9/21 trend alignment + RSI 14 confirmation, ATR x 1.5 stop, 2R target, 0.5% virtual equity risk per trade, max three simultaneous positions, and illustrative 0.05% per-side simulated cost.
- Supported markets are the four currently allowlisted bars symbols: NIFTY, BANKNIFTY, BTCUSDT and ETHUSDT. Timeframes available in the demo are 15m, 1h and 1d. Market bars remain delayed or fallback illustrative data.
- Starting virtual capital is ₹10,00,000. Paper trades and P&L now sync to `public.ae_paper_accounts`, one RLS-protected row per authenticated user, with a browser-local recovery cache. Investors can read/write only their own active linked account; admins can inspect all rows. The JSON snapshot remains user-mutable and is not an independently verified broker ledger or investor statement.
- No broker API, live execution, real capital, payment, custody, or payout functionality was added. The new demo is isolated from the existing client portal and does not change `app.js`, client-dashboard Edge Function v10, or payments. It adds only the isolated `ae_paper_accounts` table and its RLS policies.
- Paper engine refinements: the auto-pause preference now persists in browser storage, and processed-candle checkpoints are keyed by symbol plus timeframe to prevent a timeframe switch from blocking fresh signals. OHLCV rows are rejected if prices/timestamps are non-positive or candle high/low bounds are inconsistent. Open positions retain their originating timeframe. Paper-account snapshots now sync to Supabase; snapshots are still user-mutable and not independently audited.
- CI adds syntax and feature-guard checks plus the investor route to route validation. Production deployment and investor acceptance remain pending PR review/merge and Vercel deployment.


## 15. Paper engine hardening — draft PR #4

- Draft PR: https://github.com/foryourtravel17-alt/alphaedge-ai/pull/4 (feature branch; not merged or deployed to production).
- Pure deterministic functions are in `paper-engine.js`: EMA with SMA seed, Wilder RSI, Wilder ATR, adverse simulated fills, fee-aware risk sizing, and net P&L.
- The investor demo consumes the shared strategy module. The signal strategy remains rules-based EMA 9/21 + RSI 14; it is not a trained machine-learning model.
- Paper fills model adverse slippage on both entry and exit and deduct fees on both sides. Position sizing includes estimated round-trip fees and slippage in per-unit risk.
- Provider bars must explicitly identify their source and `delayed: true`; fallback fixture bars remain separately labelled. Duplicate timestamps are collapsed and candles sorted before indicators run. Fallback/illustrative bars and provider candles older than three timeframe intervals cannot open or manage paper trades. The interface continues to show `DELAYED · ILLUSTRATIVE` and must not claim live execution or live market data.
- Node-native tests cover deterministic indicator calculations, strategy output, fill direction, fees, risk sizing, and candle-sequence replay. On refresh, the engine evaluates every available completed candle newer than the saved `lastBar` checkpoint in chronological order; on a first run with no checkpoint it evaluates only the newest completed candle, avoiding synthetic trades across the entire historical fixture. This is still a browser-driven paper simulator, not a server scheduler. Verify the latest commit's GitHub Actions result before treating the branch as CI-verified.
- Server-side scheduled execution is intentionally not enabled. The current browser refresh runner is not 24/7. A server runner remains blocked on an idempotent database execution ledger, concurrency/locking, data-provider freshness and terms, authenticated invocation, RLS review, rate limits, and cost assessment.
- No broker integration, real orders, deposits, payments, custody, payouts, or performance guarantees are present.

## 16. Latest paper-engine verification and remaining release gates — 23 December 2026

- Latest checked paper-engine branch commit before this handover update: `768c7fffd63cded3019238d82d64f3e35db7c970`. GitHub Actions run 82 passed: 11/11 paper-engine tests and static smoke checks. PR event skips production-route reachability; signed-in browser acceptance remains outstanding.
- Supabase production project was read-only audited. `ae_paper_accounts` has RLS enabled and owner/admin policies. A partial index on non-null `client_id` was applied as migration `20261223181840_index_paper_account_client_id` and verified in `pg_indexes`; matching migration file is in this feature branch.
- Supabase security advisor still reports leaked-password protection disabled. This is an Auth dashboard/plan setting and has not been changed.
- `pg_cron` and `pg_net` are available in the extension catalog but were not enabled (installed_version is null). No scheduler is configured.
- No server-side paper worker is deployed. A secure scheduler still requires an owner-controlled secret stored safely, an independently reviewed server worker, transactional idempotency/locking, provider-data freshness/terms approval, and monitored acceptance runs. Do not schedule or enable the worker until those checks and credentials are completed.
- The current bars sources (Yahoo Finance for indices, Binance public API for crypto) are marked delayed and are not an exchange execution feed. Never describe them as live or suitable for real-money trading.
- The browser timer is a foreground/demo refresh mechanism only; it is not 24/7.
- No live trading, broker connectivity, funds, payment collection, custody, payout or investment-return claims are enabled.


## 17. Dedicated investor-only demo access — 24 December 2026

- Added the isolated `investor` role to `ae_profiles`; investor rows must have `client_id IS NULL`. The role is distinct from paid client access and does not grant admin privileges.
- Supabase production migration `add_investor_paper_demo_access` applied. The account `eyetheorybulls@gmail.com` is provisioned as `role = investor`, `client_id = NULL`.
- Paper-account insert/update RLS permits an investor to create/update only their own row with `client_id IS NULL`; existing active-client and admin policies remain scoped as before.
- Investor terminal login now accepts `admin`, `client`, and `investor` profiles. Investor users have no `ae_clients` mapping and do not receive access to the client portal or admin controls.
- Login page now offers password-reset email and recovery form. Reset redirect uses `/investor-demo.html`; Supabase Auth redirect allow-list must include the deployed origin for the email link to work.
- Feature branch implementation and preview still require CI verification and browser sign-in acceptance. No PR merge or production deployment has been performed.


## 18. Server-side paper worker — implementation staged, not activated

- Added `supabase/functions/paper-worker/index.ts`: server-side 1h paper simulation for NIFTY, BANKNIFTY, BTCUSDT and ETHUSDT using completed provider candles only, EMA 9/21 + Wilder RSI 14 + ATR 14, 0.5% virtual risk, 1.5 ATR stop and 2R target, simulated fees/slippage, max three open positions.
- Worker requires `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and a separately generated high-entropy `WORKER_SECRET`. It authenticates with an exact bearer secret and returns 503 until configured. Do not place any secret in GitHub source or browser code.
- Added `ae_paper_worker_lock` lease RPCs for single-run concurrency and `ae_paper_trade_events` unique per-user event keys for idempotent OPEN/CLOSE event recording. RPC execution is restricted to `service_role`; owner read-only RLS is applied to event rows.
- Worker checks account profile role and active client access before processing. It uses optimistic updated_at checks before committing snapshots to avoid overwriting a concurrent browser save. Each invocation processes up to 25 oldest-updated accounts, rotates fairly as snapshots are committed, and uses a maximum 5-minute global lease.
- Market feed is Yahoo Finance for indices and Binance public klines for crypto; this is delayed/unverified provider data, not an execution-grade feed. The worker only uses 1h completed candles. No broker orders, real funds, deposits, payments or custody.
- **Not activated:** migration is staged in this PR only; Edge Function is not deployed; no worker secret configured; no cron/pg_net scheduler installed; no recurring job exists. Do not deploy/schedule until SQL migration is reviewed/applied, Deno function is validated, secret is configured by the project owner, feed/provider terms are reviewed, and acceptance tests pass.


## 19. Paper engine safety re-audit — 24 December 2026

- Current safety PR: https://github.com/foryourtravel17-alt/alphaedge-ai/pull/6 (draft; no merge or production deploy).
- The deterministic shared engine now rejects non-number OHLCV inputs, normalizes candles by sorting and de-duplicating timestamps, and requires valid OHLC bounds before strategy calculations.
- Paper sizing now includes estimated round-trip fees and slippage, the configured per-trade risk budget, and a cash-only notional ceiling using remaining virtual equity after existing open-position notional. No leverage is modelled.
- Added deterministic identity helpers for event keys and symbol/timeframe position keys, plus data eligibility checks that require delayed provider metadata, at least 25 valid bars, a completed latest candle, and a maximum age of three timeframe intervals. Fallback/illustrative data is rejected.
- Node-native CI on PR #6 commit `c56ac11b9bd9566c16ac1f17ed71e3e31e10669f` passed: `static-smoke` and `paper-engine-tests`; production-route reachability is skipped on pull-request events. The latest branch head may advance after this recorded CI run; re-check CI before merge.
- Read-only production audit found RLS enabled on `ae_paper_accounts`, `ae_paper_trade_events`, and `ae_paper_worker_lock`. Authenticated users have owner-scoped read/write policies on paper accounts; event rows have owner-read only; lock table has no authenticated policies. Worker claim/commit/release RPCs are restricted to `service_role` by the migration.
- **Production scheduler finding:** an active `alphaedge-paper-worker-hourly` job was present in `cron.job` (job 1, `5 * * * *`). It was deactivated with `cron.alter_job(1, active := false)` and verified `active = false`. One recent cron invocation was recorded as succeeded; this only confirms the scheduled SQL ran, not that every account or market feed was processed correctly.
- **Worker release blocker:** the deployed worker's current source has no maximum-age rejection for the latest completed provider candle. It can therefore bootstrap a first account from old but syntactically valid bars. Its completed-candle filter also adds an extra one-hour delay (`bar.time + 3600 <= now - 3600`). Its server-side sizing does not cap aggregate notional by remaining virtual equity, unlike the browser engine safety changes in PR #6. Do not re-enable the cron until these worker-specific issues are fixed and tested.
- Data feeds remain Yahoo Finance for index symbols and Binance public klines for crypto. They are delayed/unverified provider data; provider terms, availability, session gaps, rate limits and costs have not been independently approved as a reliable scheduled strategy input. The worker currently uses 1h only.
- No production market data or paper-account state was modified during this re-audit. No roles, auth identities, or RLS policies were changed. No broker integration, live orders, real funds, deposits, custody, payouts, payments or performance claims are enabled.


## 20. Browser/server sizing parity and worker idempotency — 24 December 2026

- Updated the browser paper terminal to size new positions from realized virtual equity only, matching the conservative server-worker policy. Unrealized P&L remains a display metric and cannot increase new position size.
- Browser sizing now applies adverse entry slippage before computing fee/slippage-inclusive per-unit risk, matching the worker's entry-fill order. Both paths enforce the 0.5% risk budget and remaining cash-notional ceiling across open positions.
- Worker OPEN/CLOSE ledger keys now use stable user + symbol + timeframe + candle-close + event-type identity rather than random position IDs for event identity. This makes retries on the same candle deterministic; the SQL commit remains transactional with the account snapshot and uses the unique (user_id,event_key) constraint.
- Worker candle ingestion now collapses duplicate timestamps before processing. The existing completed-candle maximum-age guard remains in place.
- Added Node-native coverage for realized-only sizing equity and deterministic event-key identity; CI static guardrails now assert the worker event identity, candle deduplication, freshness and sizing contract.
- Changes are on feature/paper-engine-safety-v2, continuing draft PR #6. Latest CI run is being checked; do not merge or deploy production until all checks pass and the data-provider blocker is resolved.
- Index data still uses an unofficial Yahoo Finance endpoint. Provider terms, service-level reliability, rate limits and cost are not verified. Hourly scheduling stays inactive; no cron, Edge Function or production data changes were made in this step.


## 21. Zero-budget market-data policy — 24 December 2026

- User approved a hard market-data budget of ₹0/month and requested provider comparison only; no provider purchase, subscription, account creation, token generation or activation is authorised.
- Provider review: Upstox Analytics Token is free but its published policy restricts market data and virtual paper trading to the account holder's private use and prohibits showing it to other users. ICICI Direct Breeze is free for eligible account holders, but ICICI states Breeze is for individual/personal use and third-party app integration for trading is prohibited. NSE's free MCP offering is informational/learning and not intended for commercial products or real-time trading; NSE data policy restricts distribution to virtual trading/simulation platforms. These are not cleared sources for AlphaEdge's multi-user investor dashboard.
- API now labels Yahoo index candles as `unverified`, labels Binance candles as `provider`, and marks every fetched/fallback response `executionEligible:false`. The investor dashboard may show provider/fallback source labels but cannot process new paper entries from these feeds; UI explicitly says provider not approved for multi-user paper execution. Fallback data remains illustrative only.
- Server paper worker now fails closed with HTTP 503 `market_data_not_approved` until the owner-approved feed is cleared for the exact multi-user virtual-paper use. `MARKET_DATA_APPROVED` remains false. Hourly cron remains inactive.
- CI adds static assertions for browser execution gating and worker fail-closed policy. No data provider connected, no credentials requested, no purchase, no activation, no production deployment, and no production data changes.
- Next viable route at ₹0: use deterministic synthetic fixtures for strategy/engine regression tests and a private-only, owner-operated sandbox if a provider's terms explicitly allow it. Do not use personal broker API credentials as a shared feed for investor clients. A genuine client-facing NIFTY/BANKNIFTY paper simulator requires written permission/appropriate data rights or a regulator-approved alternative; if none exists at ₹0, keep index paper execution disabled.

- Final market-data fail-closed CI validation requested after the latest workflow guardrail adjustment; do not treat the earlier CI success as verification of the new provider gate until the latest run completes.


## 22. Worker ledger input validation and release gates — 24 December 2026

- The staged `ae_paper_worker_claim` rejects null or out-of-range leases (15–300 seconds).
- The staged commit RPC rejects null lock/account identifiers, non-object state, malformed positions/history/lastBar containers, non-array event batches, account snapshots over 256 KiB, and event batches over 512 KiB.
- Ledger batches are limited to 200 events. Each event must have a bounded non-empty key, supported event type/symbol/timeframe, a positive integer timestamp within PostgreSQL bigint range, and an object payload. Invalid batches fail atomically rather than being silently filtered.
- Added Node-native source assertions for these SQL guards. These are source-contract checks, not a substitute for running the migration against a disposable PostgreSQL/Supabase test database.
- The scheduled AlphaEdge engineering automation remains enabled hourly and was manually run again on 24 December 2026. The latest continuation is still restricted to the feature branch and draft PR #6.
- Do not activate the production hourly worker. The production Edge Function is still the older deployed version; the approved multi-user data source gate remains closed (`MARKET_DATA_APPROVED=false`), and the cron job remains inactive.
- No production SQL migration, worker deployment, RLS/auth change, data mutation, merge, or Vercel production deployment was performed.
- Release checks on commit `c6027e9` passed: AlphaEdge smoke checks and Render static-bundle smoke. The later SQL hardening commits require fresh verification. Vercel currently reports an account build-rate-limit failure, not a code-test result.


## 23. PostgreSQL worker migration integration tests — 24 December 2026

- Added a GitHub Actions PostgreSQL 17 service workflow that bootstraps a minimal Supabase-compatible schema, applies the staged worker ledger and owner-only RLS migrations, and exercises the worker RPCs against a real disposable database.
- The harness now starts from the existing worker-lock and trade-event table shape, including the pre-existing event-read policy. This specifically tests an upgrade over the production-style schema rather than only a fresh install.
- Made the staged ledger migration drop/recreate its owner-read policy so reapplying the policy definition does not fail when that policy already exists.
- Integration coverage includes null/oversized lease rejection, exclusive lock claim, successful account/event commit, duplicate-event idempotency, stale `updated_at` compare-and-swap rejection, invalid event rejection, 200-event batch cap, atomic no-partial-insert behavior, exact-owner RLS read and token-matched lock release.
- Added a Deno type-check step for the staged Edge Function in the same CI workflow. The shell runner is available as `bash scripts/test-paper-worker-sql.sh` against a disposable PostgreSQL database.
- Production remains unchanged. Read-only audit on 24 December confirms the existing production event table columns and constraints, existing event-owner read policy, RLS enabled on paper accounts/events/worker lock, and `alphaedge-paper-worker-hourly` inactive.
- Production worker RPCs are still the older, less strict definitions; the deployed Edge Function is version 2 and lacks the staged designated-owner and market-data fail-closed guards.
- The owner-only RLS migration is a breaking access change: it removes client/investor/demo access to paper-account snapshots. Do not apply it until the owner explicitly confirms that client/investor paper accounts should remain disabled.
- Market data remains unapproved for multi-user paper execution at the ₹0/month budget. `MARKET_DATA_APPROVED=false`; no scheduler activation or real-money execution is permitted.


## 24. Worker migration and Deno verification — latest CI pass, 24 December 2026

- Added strict Deno type-checking for `supabase/functions/paper-worker/index.ts`. The check exposed three compile-time issues (implicit reduce callback types and an overly broad signal-side type); all were corrected with explicit types.
- The staged worker ledger migration now drops/recreates the existing `ae_paper_trade_events_owner_read` policy before recreating it. The PostgreSQL harness starts with the existing production-style lock/event tables and policy to verify the upgrade path.
- Latest checked commit: `dc8d3487ec195c96c170675ea54c9d648b1f3768`.
- GitHub Actions on this exact commit: AlphaEdge static smoke and paper-engine tests passed; Render static bundle smoke passed; Deno type-check plus PostgreSQL 17 migration/RPC/RLS integration tests passed.
- Vercel still reports `build-rate-limit`; no Vercel deployment is confirmed.
- Production remains unchanged: the hourly cron is inactive; the deployed worker remains version 2; production RPCs still use the older permissive event-validation definitions; production migration history does not include the staged owner-only `20261224150000` migration.
- The owner-only RLS migration would revoke current client/investor/demo access to paper-account snapshots. It remains staged pending explicit product-scope approval. Multi-user paper execution remains blocked by the absence of an approved data provider at the ₹0/month budget.


## 25. Production worker containment and RPC hardening — 24 December 2026

- Applied Supabase migration `20261224054613_harden_paper_worker_ledger_events` to production after the exact staged SQL and Deno source passed the PostgreSQL 17 integration workflow.
- Verified the production worker claim/commit/release RPC definitions now reject null/out-of-range leases, malformed state and events, oversized payloads, invalid timestamps, stale account versions, and event batches over 200; event writes remain unique by (user_id,event_key).
- Deployed `paper-worker` Edge Function version 3 from the Deno-checked branch source. It now checks the exact designated owner and has a hard `MARKET_DATA_APPROVED=false` gate that returns HTTP 503 before any database or provider request.
- Verified after deployment: Edge Function is ACTIVE version 3; `alphaedge-paper-worker-hourly` remains inactive; production account RLS policies are unchanged and still include the existing client/investor/admin paths.
- This is a safety containment deployment, not activation of scheduled paper trading. No account snapshots or trade-event rows were modified, no worker run was initiated, and no scheduler was enabled.
- The owner-only account RLS migration remains unapplied because it would remove client/investor/demo paper-account access. Do not apply until the owner confirms the intended account-access model.
- Production market-data approval remains closed. Multi-user paper execution is not available until a lawful provider with redistribution/simulation rights, freshness, reliability and cost is approved. Vercel build-rate limit and final hosted browser acceptance remain outstanding.


## 12. Latest paper-engine hardening review — 24 December 2026

- Added a fail-closed checkpoint-coverage guard. If a saved candle checkpoint has rolled out of the fetched history window, the owner simulator marks that market `GAP` and does not silently skip unseen candles; the server worker rejects that account batch rather than advancing its checkpoint.
- Added Node-native regression coverage for checkpoint coverage, server-worker rejection and the dashboard gap state. CI must pass on the exact head before this change is considered verified.
- Scheduled-worker assessment: Supabase documents `pg_cron` + `pg_net` invoking Edge Functions, with Vault-backed secrets recommended. The current job remains inactive. The worker still hard-returns 503 while `MARKET_DATA_APPROVED=false`.
- Provider rights review: Yahoo Finance states that its data must not be redistributed and is informational, not intended for trading/investing; its terms also restrict automated collection without prior permission. Binance's API Market Data Terms dated 4 December 2026 provide a non-commercial licence and expressly exclude commercial use absent a separate written enterprise licence; they also prohibit integration into commercial customer-facing trading-bot platforms. Neither current source is approved for AlphaEdge's multi-user product. Synthetic fixtures remain the only enabled data path.
- No production deployment, migration, RLS/auth change, cron activation, client identity change or account-data modification was performed in this review.


## 12. Commercial readiness update — 25 December 2026

- The client dashboard now labels administrator-maintained P&L, capital, win rate and trade count as reported/recorded values and explicitly states that these are not independently verified trading results or generated by live market data/automatic live trading.
- The owner-only paper simulator remains separate from the client dashboard and uses synthetic fixtures only.
- Payment settings remain OFF. Do not enable payments or accept client funds as part of this release.
- The official Telegram support identity is `@alphaedge_clientcare`; the client portal support controls now open this identity. No separate support account is required.
- The announcement channel remains private with member approval enabled; share its invite link directly with intended clients and do not commit it.
- See `COMMERCIAL.md` for the ordered client-validation checklist and release gates.
- First-client end-to-end validation requires a consenting test client and owner approval; no production account or data was created/modified by this work.


## 13. Telegram support integration and current handoff — 25 December 2026

### Official support identity
- Owner-confirmed official support ID: `@alphaedge_clientcare`.
- The client portal now directs support actions (paused access, payment/status assistance and related help) to `https://t.me/alphaedge_clientcare`.
- The portal also shows the prepared client ID/ticket reference so the client can include it in their Telegram message. Users must never send passwords, OTPs or private access tokens.
- Main client portal footer and investor-preview footer display the Telegram support identity. Terms contact section identifies the same support ID.
- Legacy messaging fallback buttons and generic chat URLs were removed from the client support flow.
- The announcement channel is private with “Approve new members” enabled. Its invite URL is intentionally excluded from source control.

### Current development branch and review
- Working branch: `feature/client-commercial-readiness`.
- Draft PR: [#7 — Client commercial readiness](https://github.com/foryourtravel17-alt/alphaedge-ai/pull/7).
- PR base: `feature/paper-engine-safety-v2`; this is a stacked draft PR, not a merge to `main`.
- Latest application/support commit validated by CI: `44dbbe74b18169804b66e34a3e487d0b1c4158c2`.
- Changes in this series: honest administrator-maintained metric labels/disclosure, Telegram-only support routing, commercial readiness checklist, handover updates, and CI assertions.
- GitHub Actions run `51746526047` (run #258) passed both jobs on the latest application/support commit: static smoke and deterministic Node-native paper-engine tests. The production route reachability step was skipped, so this is not a production uptime or deployment verification.

### Commercial readiness / first-client gate
- Preview onboarding path uses the client's own email and six-digit OTP after Cloudflare Turnstile; a new record remains pending until an admin approves it.
- The canonical client onboarding path is not yet unified across the legacy Vercel client route and the email-OTP preview path. Do not assume they are interchangeable.
- First-client end-to-end acceptance remains outstanding. Use a consenting test client in an approved test environment; do not use production customer data for the first validation.
- Payment settings remain OFF. UPI/QR/USDT destinations are not verified for client use. No payment collection, custody, automated verification or payout is enabled.
- Terms and commercial wording remain draft and require qualified legal/compliance review before use.
- Paper engine remains owner-only, synthetic/illustrative and frozen. `MARKET_DATA_APPROVED=false`; scheduled worker and cron remain disabled. No broker, exchange or real-money order path is enabled.
- No production deployment, auth identity/role change, production data mutation, destructive database operation, payment activation or merge to `main` was performed in this handoff.

### Next release sequence
1. Run fresh CI on the latest Telegram support commits and repair any regression before requesting review.
2. Review and test the client portal's Telegram support links on Android and desktop; verify that `@alphaedge_clientcare` resolves to the owner-controlled support destination.
3. Resolve and document the canonical onboarding/auth path, including rollback, before any production cutover.
4. Run the first-client E2E checklist in `COMMERCIAL.md` with a consenting test account.
5. Complete legal/compliance review and independently verified payment operations before considering commercial activation.

### Owner action required
- Confirm the Telegram link opens the intended support destination from a client device.
- Nominate a consenting test client and approve a non-production test window for OTP, admin approval, RLS isolation, requests, logout and revocation.
- Keep payment settings OFF and do not enable scheduled paper execution.


## 14. Dual client entry flow + release blockers — 25 December 2026

### Primary route — admin-issued private client link
- `/d?id=<client-id>&t=<random-token>` is the primary client path.
- `app.js` parses both URL parameters and routes to `loadByLink()` only when both are present.
- Link requests call `/functions/v1/client-dashboard`; the response is passed to shared `routeClient(client, settings)`.
- Admin creates a 256-bit random token, stores only its SHA-256 hash in `ae_clients.access_token_hash`, and copies/displays the link once.
- Existing clients can rotate their token; the prior token hash is replaced and the old link stops working.
- Token expiry is NOT implemented in the current schema/function. A link remains valid until rotated/replaced. Do not describe it as automatically expiring. Add expiry only with an approved schema migration and tests.
- The URL token is a bearer credential. Share it only with the intended client over a trusted channel; never paste it into tickets, screenshots, analytics or GitHub.

### Secondary route — self-service OTP
- Opening `/d` without both `id` and `t` enters `bootOtp()`.
- Cloudflare Turnstile and six-digit Supabase email OTP apply only to this path.
- OTP calls use `/functions/v1/client-dashboard-auth` and a Supabase user session.
- `apiPost(payload)` dispatches link-flow calls to `client-dashboard` with the URL id/token and OTP-flow calls to `client-dashboard-auth` with the session bearer token.
- Client signup, payment reference submission, client requests and request history now use the shared helper. Link bootstrap remains a direct token-authenticated read by design.
- Both routes share `routeClient(client, settings)`, which applies the same status/access gate before showing account information.

### Admin link controls
- Admin now has a **GENERATE / COPY PRIVATE LINK** action.
- New manually created client records generate the token as part of the save transaction and copy/display the private link once.
- Existing records rotate the link when the button is pressed.
- The UI explains that the link is valid until rotated. No raw token is stored in the database or committed to source control.

### Supabase Edge Function configuration
- Added `supabase/config.toml` with `client-dashboard.verify_jwt = false` because that function authenticates the high-entropy link token itself.
- `client-dashboard-auth.verify_jwt = true` remains enabled because it requires a Supabase user JWT.
- This configuration is committed to the feature branch only. It has NOT been applied to the hosted Supabase project. Deployment requires explicit approval and a controlled verification window.
- The link endpoint uses a service-side secret to read/update records after validating the SHA-256 token hash. No service key is present in browser code.
- The current link token has no time-based expiry or database-backed rate limiter. Rotation is the current revocation mechanism. These are release-hardening items before broad client distribution.

### Telegram-only support cleanup
- `SUPPORT_TELEGRAM = '@alphaedge_clientcare'` is the only support identity constant in `app.js`.
- Support links construct the Telegram deep link with a prefilled client reference.
- Legacy messaging references were removed from client-facing source/docs; the single historical exception remains in `COMMERCIAL.md` as requested.
- Verification wording now says “sending screenshot now”; the UI does not claim an attachment was sent automatically.

### Investor preview route
- `investor-preview.html`, `investor-preview.js`, and `investor-preview.css` exist in the repository.
- `vercel.json` already contains `/investor-preview -> /investor-preview.html`; the page should be retained, not deleted.
- Static CI verifies the rewrite and all three assets. Production currently remains stale/404 until a Vercel deployment includes this branch. No production deployment was performed.

### SMTP blocker
- Supabase built-in SMTP is for testing, restricts delivery to pre-authorized team addresses and is limited to 2 emails/hour project-wide.
- Production self-service OTP requires a custom SMTP provider (e.g. Resend or Brevo), verified sender domain, SPF/DKIM/DMARC and a delivery test. No SMTP credentials were added or configured.
- See `COMMERCIAL.md` and https://supabase.com/docs/guides/auth/auth-smtp.

### Pricing / payout guardrail
- The requested staged pricing/capital ladder was not added as client-facing copy.
- In particular, no ₹15,000 withdrawal-activation charge or “refundable” claim is approved. Do not charge a fee as a condition of releasing client funds or promise a payout amount/timeline.
- Pricing, any capital handling, refund policy and GST wording remain blocked pending qualified legal/tax review and verified operating arrangements.

### Latest CI and current release status
- New Node-native regression suite: `tests/client-entry-routing.test.js` (8 tests).
- Run #281 (`51748125768`) passed both static-smoke and deterministic paper-engine tests.
- Run #286 (`51748288340`) passed both jobs on the final handover commit: static-smoke and deterministic paper-engine tests. The 8 Node-native client-entry tests passed, as did app/admin syntax, Vercel rewrite/assets, Telegram-only checks, secret guards and existing paper-engine checks.
- Run #284 exposed a documentation-only legacy support-channel phrase in the handover; that heading was corrected, and run #286 passed.
- No production Vercel deployment, Supabase Edge Function deployment, database migration, auth identity/role change, payment activation or production data write was performed.

### Next actions
1. Verify final run #281 paper-engine job result.
2. Verify a generated link on a non-production environment and confirm that rotating it invalidates the prior link.
3. Confirm Supabase hosted function settings match the committed `config.toml` before enabling link-only requests.
4. Configure custom SMTP and test OTP delivery to a non-team test address.
5. Run client RLS isolation and link-token negative tests with a consenting test account.
6. Deploy to a Vercel preview, validate `/investor-preview`, `/d`, link and OTP routes, then request explicit production cutover approval.
