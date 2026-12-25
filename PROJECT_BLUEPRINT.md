# AlphaEdge AI — Project Completion Blueprint

Last verified: 25 December 2026
Repository: foryourtravel17-alt/alphaedge-ai
Working branch: feature/paper-engine-safety-v2
Current reviewed head: dfcf29d07796d45f4ef2ee8ff7a964507e99d2b2

## Executive status

The project is a functioning development-stage client/admin portal with an owner-only deterministic paper simulator, synthetic chart fixtures, Supabase persistence, a staged server worker, and automated CI. It is NOT a production-ready automated trading service. All market fixtures are illustrative and the scheduled worker is deliberately disabled.

Latest reviewed CI: 3/3 workflows passed:
- AlphaEdge smoke checks (run 51650713176)
- Render preview bundle smoke (run 51650713196)
- Paper worker PostgreSQL integration tests (run 51650713215)

The production route reachability step was skipped on the pull_request event; do not interpret the smoke workflow's green status as a fresh production uptime check.

## What is implemented

### Web application and visual system
- Vanilla HTML/CSS/JS, Vercel static hosting; no npm/build requirement for the Vercel app.
- Locked monochrome theme and responsive client/admin terminal.
- Separate charts.js canvas renderer.
- Vercel rewrites for /d, /a-x7k2, /terms, /api/bars, /investor-demo and /investor-preview.
- No-store response/cache headers for sensitive app/data routes.

### Client and admin workflows
- Admin console with Supabase Auth and database role check.
- Client record management, access/status controls, private link issuance/rotation, and request review.
- Client dashboard supports account display and withdrawal/capital request submission/history.
- Separate email OTP + Cloudflare Turnstile self-registration path is present in the preview frontend/Edge Function.
- Existing Vercel and Render/preview onboarding paths are not yet unified; treat their auth flows as separate until a migration plan and production cutover are approved.
- Payment settings are OFF; no payment gateway, automatic verification, payout or custody workflow is enabled.

### Paper engine and data safety
- Deterministic EMA 9/21, RSI 14, ATR 14 analysis and paper replay.
- 1.5x ATR stop, 2R target model, 0.5% per-trade virtual risk, 1% aggregate open-risk ceiling, max 3 positions.
- Explicit adverse slippage and round-trip fee assumptions in simulation.
- Virtual equity and exposure checks; position keys isolate symbol/timeframe; event keys isolate user/symbol/timeframe/bar/event.
- Candle normalization rejects conflicting duplicates; execution validation rejects malformed, duplicate or out-of-order candles.
- Latest fix rejects impossible 2R geometry when 2 * stop distance >= entry price.
- API and browser fixtures are synthetic/illustrative only; API response sets source=illustrative and executionEligible=false.
- Server worker is deployed but fails closed while MARKET_DATA_APPROVED=false; it has lock/claim/commit and idempotent event-ledger paths.
- Owner-only paper account boundary is represented in staged RLS migration and covered by local PostgreSQL integration tests.

### Backend and database
- Supabase project is ACTIVE_HEALTHY, PostgreSQL 17.12.
- Active Edge Functions: client-dashboard v12, admin-client-account v1, client-dashboard-auth v6, paper-worker v3 (as of the inspection).
- Core paper tables exist: ae_paper_accounts, ae_paper_trade_events, ae_paper_worker_lock; RLS is enabled on inspected public tables.
- Latest CI exercised Deno type-check, worker ledger migration, owner-only RLS migration, lock/idempotency/commit integration against a disposable PostgreSQL 17 service.

## Remaining work — ordered release gates

### P0 — Resolve architecture and auth path before production
1. Decide the canonical client onboarding/auth path: legacy Vercel private-link client flow or email OTP self-registration. Document the migration and rollback plan.
2. Run a full end-to-end test matrix for admin sign-in, client OTP start/verify, account completion, pending approval, admin approval, client login, request create/list, disabled/paused access, expired/invalid token, and logout/session expiry.
3. Verify all frontend and server routes against the intended deployment target and confirm no cross-environment URL or CORS mismatch.
4. Validate current production Vercel deployment separately; latest PR smoke skipped production reachability.
5. Audit every Edge Function's auth/JWT configuration and ensure each function independently validates the intended user/role before using service credentials.

### P0 — Paper-engine correctness and persistence
1. Add deterministic integration coverage for candle-close idempotency after worker crash/retry, simultaneous worker invocations, lock expiry, duplicate OPEN/CLOSE, and partial commit failure.
2. Verify full position lifecycle with mixed BUY/SELL, stop/target same-candle ambiguity, gaps through stop/target, fees/slippage on realized and unrealized P&L, and equity drawdown.
3. Verify sizing and aggregate risk across symbols/timeframes against the exact persisted positions; confirm the same exposure/risk aggregation is used in browser and server paths.
4. Confirm every state mutation and event ledger append is atomic or recoverable; define reconciliation for account snapshot vs append-only ledger.
5. Test timeframe isolation for all supported intervals and confirm 5m/15m/1h/1d support is consistent across fixtures, UI, worker allowlists, SQL constraints and tests.
6. Ensure no strategy run occurs on unfinished candles; checkpoint roll-off must fail closed or recover from a durable event cursor.

### P0 — Market-data qualification (currently BLOCKED)
1. Select a licensed/approved provider and document instruments, exchange coverage, timestamps, timezone, corporate actions/contract roll rules, delayed/live classification, and redistribution rights.
2. Validate OHLCV schema, candle close semantics, gaps, duplicates, outliers, outages, rate limits, quotas and provider status.
3. Implement provider adapter server-side only; no browser provider credentials.
4. Add freshness/clock-skew gates, circuit breaker, bounded retries, request budget and cost alerts.
5. Maintain a hard invariant: illustrative, stale, fallback, unverified or incomplete data can never set executionEligible=true.
6. Only after provider acceptance and full tests should MARKET_DATA_APPROVED be considered for change. Until then no worker execution or cron activation.

### P1 — RLS, security and operations
1. Review owner-only paper-account policies against live production state and verify no client/investor can read or write the owner paper account.
2. Review append-only trade-event permissions and worker lock table access; do not grant broad authenticated access to the lock table.
3. Resolve Supabase Security Advisor warnings: leaked-password protection disabled; pg_net installed in public schema. Make changes only after impact review and approved migration/config plan.
4. Add structured worker logs with run ID, user/symbol/timeframe, candle timestamp, decision, dedupe outcome, and bounded error categories; never log tokens or secrets.
5. Define retention, backup/restore, recovery runbook, alerting, cost limits, request quotas and operational ownership.
6. Confirm secret rotation and least-privilege Edge Function environment variables.

### P1 — Dashboard and admin product completeness
1. Verify every displayed metric's source, timestamp, meaning and status label; never imply admin-entered values are broker-verified.
2. Reconcile client-facing dashboard account state with server-authoritative records and make update failures visible.
3. Verify admin client CRUD, role-gated controls, access pause/revoke, private link rotation, CSV export and request review.
4. Validate mobile/responsive behavior, accessibility, loading/error/empty states and session-expiry behavior.
5. Confirm all chart views carry DELAYED · ILLUSTRATIVE until a qualified data provider is approved.

### P1 — Deployment and CI
1. Add route reachability for every rewritten route and linked static asset to the scheduled/manual production smoke.
2. Ensure smoke checks do not expose private data and verify response headers, CSP/security headers and cache behavior.
3. Add tests for all route rewrites, missing fixtures, rate-limit boundaries, malformed query parameters and API method handling.
4. Confirm CI runs on every PR and that required checks are enforced by branch protection.
5. Keep app.js, charts.js, api/*.js and Deno worker syntax/type checks in CI.
6. Verify exact Vercel and Render deployment targets and document which one is canonical; no production deploy is part of this blueprint.

### P2 — Legal/commercial readiness (owner + qualified professionals)
1. Have India-based counsel review the actual product/service model, terms, privacy notice, refund terms, data handling and marketing claims.
2. Obtain written confirmation of market-data and redistribution rights.
3. Determine whether any intended activity requires regulated broker/exchange/SEBI registration, empanelment, or partner arrangements; make no approval/partnership claims without evidence.
4. Payments remain disabled until payee details, payment process, tax treatment, receipts, support and refund handling are verified and explicitly approved.
5. Do not accept deposits, custody funds, promise returns, or route real orders as part of this paper-trading project.

## Acceptance criteria for calling the project complete

- [ ] Canonical production auth/client onboarding flow selected and end-to-end tested.
- [ ] Admin/client access matrix passes positive and negative tests.
- [ ] All paper strategy calculations are deterministic and browser/server parity tests pass.
- [ ] Candle-close processing is idempotent across duplicate requests, retries, concurrent workers and restarts.
- [ ] Position and risk aggregation is correct across user, symbol and timeframe.
- [ ] Fees, slippage, gap handling, stop/target ordering and virtual equity accounting are documented and tested.
- [ ] Snapshot and append-only ledger reconciliation is tested.
- [ ] Approved provider and data rights are verified; stale/illustrative/fallback data remains non-executable.
- [ ] RLS and Edge Function authorization are independently reviewed and tested against production schema.
- [ ] Security Advisor warnings are resolved or explicitly accepted with documented compensating controls.
- [ ] Production routes and deployment target pass a fresh smoke test.
- [ ] Backup/restore, monitoring, cost and incident runbooks exist.
- [ ] Legal/commercial owner gates are completed before any commercial activation.

## Explicitly out of scope
No broker integration, real orders, real funds, deposits, custody, payouts, investment management, profit guarantees or automatic payment processing. No cron/background activation until data, idempotency, authorization, RLS, rate limits and cost are accepted.

## Change-control rules
Work serially on a feature branch and draft PR. Do not merge, deploy production, change auth identities/roles, modify production data, apply destructive migrations, activate payments, or enable scheduled execution without explicit owner approval. Use additive migrations and disposable test databases for integration work.
