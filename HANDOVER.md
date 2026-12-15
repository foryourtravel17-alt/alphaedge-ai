<!-- // FILE: HANDOVER.md -->
# AlphaEdge AI — Complete Project Handover

Last reviewed: 15 December 2026 — release audit

This file is the operational handover for the AlphaEdge AI client portal. It records the project as it exists now, explains the original setup and day-to-day client workflow, and separates working features from items that are not implemented.

## 1. Project identity and ownership

- Product: AlphaEdge AI — Client Terminal and Admin Console.
- GitHub repository: https://github.com/foryourtravel17-alt/alphaedge-ai
- Main branch: `main`
- Live Vercel URL: https://alphaedge-ai-chi.vercel.app
- Admin URL: https://alphaedge-ai-chi.vercel.app/a-x7k2
- Client URL pattern: `https://alphaedge-ai-chi.vercel.app/d?id=CLIENT_ID&t=PRIVATE_TOKEN`
- Supabase organization: `AlphaEdge AI` (separate from Bullseye Theory).
- Supabase project reference: `qyeugkptuslyygadwiho`
- Supabase project URL: `https://qyeugkptuslyygadwiho.supabase.co`
- Supabase region: `eu-central-1` (Frankfurt, chosen through the Auto region selection).
- Designated admin email: `foryourtravel17@gmail.com`

**Project isolation rule:** AlphaEdge AI must use only the `alphaedge-ai` GitHub repository and the dedicated Supabase project above. Do not connect it to, migrate into, or modify Bullseye Theory's repositories, Supabase project, tables, functions, or automations.

## 2. What was built

The application uses plain HTML, CSS and JavaScript; no React, npm build, or framework build step is required.

| File / area | Purpose |
|---|---|
| `index.html` | Client dashboard shell and Chart.js 4.4.1 |
| `app.js` | Calls the secure client-dashboard Edge Function and renders the matched account |
| `admin.html` | Supabase Auth login, client CRUD, payment settings, link rotation, CSV export and client request review |
| `style.css` | Responsive dark trading-terminal design |
| `data/clients.json` | Empty public JSON file; client information belongs in Supabase, not this file |
| `vercel.json` | `/d`, `/a-x7k2` and `/terms` rewrites; no-store cache headers for app assets |
| `supabase/migrations/` | AlphaEdge schema, payment settings, access-token security, permissions and request workflow |
| `supabase/functions/client-dashboard/index.ts` | Server-side private-link validation and client record lookup |

The design is mobile-first, with a dark interface and responsive admin layout.

## 3. Hosting and deployment setup

### First-time Vercel import

The existing Vercel project was created by importing `foryourtravel17-alt/alphaedge-ai` from GitHub.

Use these build settings if recreating it:

| Setting | Value |
|---|---|
| Framework preset | Other |
| Root directory | `./` |
| Build command | Empty |
| Output directory | Empty |
| Install command | Empty |

There is no build step because the project is static HTML/CSS/JavaScript.

### How future deployments work

1. Make code changes only in `foryourtravel17-alt/alphaedge-ai`, branch `main`.
2. Commit/push the change to GitHub.
3. Open Vercel → AlphaEdge AI → Deployments.
4. Confirm a deployment for the latest `main` commit appears and reaches **Ready / Production**.
5. Open the live Admin and Client URLs and run the smoke checks in section 10.

The initial deployment was confirmed on Vercel, but the very latest source commits made during this handover still need their latest Production deployment status checked in Vercel. Do not assume a GitHub commit is live until the matching Vercel deployment is Ready.

## 4. Supabase backend

The separate Supabase project is Active/Healthy.

### Main database tables

- `public.ae_clients`: client ID, display name, phone, subscription plan, access flag, status, capital, P&L, win rate, trade count, joined date, ticket, capital curve, timestamps and private token hash.
- `public.ae_profiles`: maps Supabase Auth user IDs to application roles (`admin` or `client`) and optional client IDs.
- `public.ae_settings`: admin-managed payment configuration and INR plan prices.
- `public.ae_client_requests`: withdrawal/capital requests, INR amount, status and timestamps.

All public tables have Row Level Security enabled.

### Admin security

- Admin signs in through Supabase Auth.
- The admin page checks that the signed-in email is `foryourtravel17@gmail.com`.
- It then checks `ae_profiles.role = 'admin'` in the database.
- The admin profile is automatically assigned by an Auth user trigger for that one exact email.
- The admin user has been created, email-confirmed and verified as role `admin`.

Never share the Supabase Auth password in chat, GitHub, screenshots or this document.

### Client data security

- Client links are bearer links: the private token is part of the URL.
- New tokens are generated with browser cryptographic randomness.
- Only the SHA-256 hash is stored in `ae_clients.access_token_hash`.
- Authenticated table readers do not have SELECT permission on the hash column.
- The client browser sends the supplied ID/token to the Edge Function.
- The Edge Function hashes the token and performs a server-side lookup using the Supabase secret key. The secret key is read from Supabase Edge Function environment variables and is never placed in browser code or GitHub.
- The Edge Function is named `client-dashboard`, currently deployed as version 8, with platform JWT verification disabled because it performs its own private-link validation.
- Version 8 handles dashboard lookup, payment claim submission and `submit_request` actions. A request is accepted only when the private link is valid and the client is ACTIVE with access enabled. It saves a PENDING request and returns a reference.
- Minimal explicit table grants are in place for the Edge Function's required client/settings reads, payment-claim updates and request inserts.
- Its CORS allowlist includes the production Vercel origin and localhost development origins. If a custom domain is added, update this allowlist and redeploy.

The Supabase publishable key in the frontend is designed for public client use; it is not a secret. The secret/service-role key and database password must never be put in HTML, JavaScript, GitHub, or Vercel public files.

### Applied migrations

The live Supabase migration history contains:

1. `initial_alphaedge_schema`
2. `bootstrap_alphaedge_admin_email`
3. `add_client_access_hash_column`
4. `secure_client_access_tokens`
5. `restrict_client_token_hash_select`
6. `0002_payment_settings`
7. `0003_payment_assets_storage`
8. `0004_optimize_payment_settings_policy`
9. `grant_admin_payment_settings_access`
10. `grant_authenticated_client_table_access`
11. `grant_edge_function_minimal_table_access`
12. `create_client_request_workflow`

The live migration history is authoritative. Do not blindly replay migrations or make duplicate manual schema changes.

## 5. Admin panel — daily operating procedure

Open: https://alphaedge-ai-chi.vercel.app/a-x7k2

1. Sign in using `foryourtravel17@gmail.com` and the password created in Supabase Auth.
2. Confirm the panel shows the live database source and registered client count.
3. Select an existing client row to edit, or tap **NEW CLIENT** to start a new record.
4. Fill name, phone (optional), plan, status, capital, today's P&L, win rate and trade count.
5. To give dashboard access, set status to `ACTIVE` and check **Grant dashboard access**.
6. Tap **SAVE TO DATABASE**. Changes are written to Supabase immediately; no JSON export or redeploy is required for client data.
7. Tap **REFRESH** to reload the server records.
8. **EXPORT CSV** downloads the current client list for offline records. It intentionally does not export access tokens.

### Generate or rotate a client link

- For a newly created client, saving creates a fresh random private token and displays/copies the new access link once.
- For an existing client, select the client and tap **GENERATE / COPY LINK**.
- This rotates the token hash in Supabase and invalidates the previous link.
- Save the newly copied link in your private customer communication channel. The raw token cannot be retrieved from the database later.
- If the link is lost, rotate it again and send the new one. Do not try to recover the old token from the database.

### Access status rules

- `ACTIVE` + access checked = client dashboard enabled.
- Any other status, or access unchecked = dashboard displays the access-pending screen.
- The admin form blocks granting access unless status is `ACTIVE`.
- Only activate a real customer after the payment/verification decision has been made by the business.

## 6. Client dashboard — customer workflow

Share only the individual URL generated by the Admin Console:

`https://alphaedge-ai-chi.vercel.app/d?id=CLIENT_ID&t=PRIVATE_TOKEN`

The client does not need a Supabase account. The private link is the client access credential.

What the client sees:
- Client name and account status.
- Account capital, today's P&L, win rate and total trades.
- Capital curve when at least two saved points exist.
- Withdrawal request form with a numeric INR amount.
- Capital request presets (₹2,500 / ₹4,500 / ₹7,500) and a custom amount field.
- A request reference after successful submission.

The customer view omits admin operations, client ID, phone number, joined date, last-updated metadata and the Recent Activity feed.

A client link should be sent privately. Anyone who obtains a valid link may be able to view that client's portal data. Rotate the link immediately if it is accidentally shared.

## 7. Demo records and safe testing

The following records were seeded for testing only:

| Client | Plan | Status | Access |
|---|---|---|---|
| Rahul K. (`CL-4471`) | STARTER | AWAITING_PAYMENT | Disabled |
| Sneha D. (`CL-4482`) | PRIME | ACTIVE | Enabled |

The user has confirmed these are dummy/demo records. Do not treat these as real customers or enable them as real subscribers. The public file `data/clients.json` is currently empty; the seeded demo records are in the dedicated Supabase database.

The private link for Rahul was used to confirm the stored token hash match. It is a demo-only link and should not be used as a real customer link.

## 8. Features not implemented yet

This is a client-account dashboard and request-management portal, **not** an automated trading platform or broker-connected service.

Not implemented:
- Broker/exchange API integration or real-time market data.
- Automatic order execution, stop-loss or take-profit management.
- Broker-verified P&L, win rate, trade history or capital curve.
- Payment gateway, webhook or automatic payment verification.
- Subscription billing/renewals, automated refunds or invoice generation.
- Automatic withdrawal payouts, custody, deposits or client-fund handling. The portal records requests and lets the admin update review status; actual transfers occur outside this portal.
- Automated email/SMS/WhatsApp notifications. The support WhatsApp number remains intentionally blank.
- Client self-service password login; access is through private bearer links.
- Broker-side reconciliation or risk controls.

Capital, P&L, win rate, trade count and capital curve remain admin-maintained values until a verified broker/data provider is integrated. Amounts are formatted in INR. Do not present admin-entered metrics as broker-verified results or guaranteed returns.

## 9. Security and maintenance checklist

- Keep the GitHub repository private when practical. Earlier commits in the repository history may contain the old dummy JSON seed records even though the current `data/clients.json` is empty.
- Do not add real customer names, phone numbers, tokens or passwords to GitHub.
- Never commit Supabase secret keys, service-role keys, database passwords or `.env` files.
- Keep RLS enabled on every exposed table. When adding a new table, create its policies and explicit grants deliberately; the Supabase project was configured not to grant API access to every new table automatically.
- Keep public sign-ups disabled if they are not needed. The Admin Console has no public registration flow.
- Supabase currently reports `auth_leaked_password_protection` as a warning. The owner confirmed the current plan does not permit enabling it; upgrade to a plan supporting this feature and enable it before treating the security checklist as fully complete.
- Re-run Supabase security/performance checks after any schema or policy changes.
- If changing the production domain, update the Edge Function CORS allowlist and redeploy it.
- Keep a private record of each generated client URL; rotate it when lost or exposed.
- Back up/export client records securely and restrict who can download the CSV.

## 10. Current release verification and remaining checks

Verified:
- [x] Vercel status successful for application commit `62ef629cd32ce5916defa8e64c9ef4f88a536a29`.
- [x] GitHub Actions smoke workflow run 18 completed successfully.
- [x] Admin login and live client list were confirmed by the owner.
- [x] Client dashboard opened from a generated private link on the owner's device.
- [x] Edge Function version 8 returned HTTP 201 for test client requests; two test withdrawal requests are saved as PENDING.
- [x] Owner confirmed the Admin Client Requests view works.
- [x] Supabase critical security issue query returned no critical findings.
- [x] Payment settings are intentionally disabled and all payment destinations are unconfigured.

Still required:
- [ ] Verify the deployment triggered by this handover-document update.
- [ ] Create one disposable client after the final release and test its one-time private link.
- [ ] Run a final mobile overflow/console check. Payment QR/UTR flow requires real destinations first.
- [ ] Upgrade the Supabase plan if needed and enable leaked-password protection.
- [ ] Complete the business's applicable legal/compliance review before accepting customer payments or presenting trading/investment services.

A successful GitHub/Vercel build does not replace live browser acceptance testing.

## 11. Official reference links

- Supabase project dashboard: https://supabase.com/dashboard/project/qyeugkptuslyygadwiho
- Supabase Auth users: https://supabase.com/dashboard/project/qyeugkptuslyygadwiho/auth/users
- Supabase Edge Functions: https://supabase.com/dashboard/project/qyeugkptuslyygadwiho/functions
- Vercel project dashboard: https://vercel.com/dashboard
- GitHub repository: https://github.com/foryourtravel17-alt/alphaedge-ai
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase Edge Function secrets: https://supabase.com/docs/guides/functions/secrets
- Supabase publishable/secret API key guidance: https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys


## 12. December 15, 2026 implementation and release update

- Account amounts use INR (₹) and the `en-IN` locale.
- Payment settings and payment-assets storage exist, but payments remain OFF until the owner configures and verifies UPI ID/name/QR and a USDT TRC-20 destination.
- The Admin Console supports client CRUD, private-link generation/rotation, payment settings, QR upload, payment verification and a 30-point capital curve editor.
- The client dashboard shows performance metrics and a capital curve when data exists. Customer view omits Recent Activity, client ID/phone, joined date and last-updated details.
- Client withdrawal and capital requests use numeric INR inputs, including custom capital amounts. The Edge Function verifies the private link and ACTIVE/access status before saving requests as PENDING.
- The Admin Console lists client requests and supports status updates to PENDING, APPROVED, REJECTED or COMPLETED. This is request tracking, not actual payout processing.
- Edge Function `client-dashboard` is version 8 and Active.
- GitHub Actions `AlphaEdge smoke checks` runs on every push/PR and validates app/admin JavaScript syntax, Vercel routes, whitespace and frontend secret references.
- Terms page contains 12 clauses; routes remain `/a-x7k2`, `/terms` and `/d`.

### Release status

The production origin remains `https://alphaedge-ai-chi.vercel.app`; no custom domain has been purchased or connected. Runtime logs confirm dashboard lookup HTTP 200 and request submission HTTP 201 on Edge Function version 8. The two test withdrawal requests were verified in the database as PENDING.

Supabase's current security checks show no critical findings. The remaining warning is leaked-password protection disabled; the owner cannot enable it on the current plan. Broker/exchange integration is not connected, so performance metrics remain admin-maintained.

A recurring AlphaEdge scheduled automation could not be created because the account already has three active scheduled tasks. Existing tasks belonging to other work were left untouched. The repository's GitHub Actions smoke workflow remains active.

Do not onboard paying customers or describe account metrics as broker-verified until payment destinations are configured, plan-limited security settings are addressed, and the business's applicable legal/compliance review is complete.


The following implementation work was added after the original handover:

- All dashboard currency formatting uses INR (₹) and the `en-IN` locale. Admin capital and P&L labels are rupee-denominated.
- `supabase/migrations/0002_payment_settings.sql` creates `ae_settings`, adds payment claim columns to `ae_clients`, and enables admin-only settings access.
- `supabase/migrations/0003_payment_assets_storage and 0004_optimize_payment_settings_policy.sql` creates the public-read `payment-assets` bucket with admin-only insert, update and delete policies.
- Client dashboard Edge Function `client-dashboard` is now version 7. It returns payment settings and the client's payment claim fields, never the token hash. It also accepts a token-verified `submit_payment` action that stores UTR/transaction references on the server.
- Client payment gate supports the disabled-payment support message, UPI QR/UPI intent, USDT TRC-20 display, local receipt persistence and server-side claim persistence.
- Admin panel now includes payment settings, QR upload, payment verification and a 30-point capital curve editor.
- Client dashboard includes withdrawal request, capital request amounts and an illustrative technical activity log.
- `terms.html` contains 12 terms clauses; client and admin footers link to it.
- Admin route is now `/a-x7k2`; terms route is `/terms`; client route remains `/d`.
- The Vercel config applies no-store headers to dashboard assets.

The payment settings row starts with payments disabled. Before enabling payments, the administrator must configure and verify the UPI ID, QR image and USDT destination. The AlphaEdge support WhatsApp destination still needs the business owner to supply and confirm the correct phone number in `app.js` at `SUPPORT_WHATSAPP`.

The latest Edge Function is deployed and Active (version 7). GitHub reports a successful Vercel deployment status for the latest handover commit. Full live browser acceptance testing (payment gate, QR rendering, UTR submission, 390px overflow and browser console) is still required; a source-level syntax check alone does not establish those live results.
