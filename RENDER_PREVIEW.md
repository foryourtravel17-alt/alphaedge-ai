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

## Supabase email OTP self-registration for the Render preview

The Render preview now uses passwordless email OTP sign-up and sign-in. A client or investor chooses their own email address and receives a one-time code; no admin-issued password or private access URL is used.

- `client-dashboard-auth` Edge Function v2: validates the signed-in Supabase user, requires a confirmed email for first-time registration, creates a pending client row when needed, links it to `ae_profiles.role = 'client'`, and handles dashboard, payment-claim, and request-history actions without URL tokens.
- `admin-client-account` Edge Function v1 remains deployed but is no longer used by the Render UI.
- Legacy `client-dashboard` Edge Function v12 remains unchanged and continues to serve the old Vercel private-link frontend until a separate production migration is approved.

The database has an additive `ae_clients.email` column with a case-insensitive unique index. Existing records remain unchanged with a null email. A first-time verified signup creates a client record in `PENDING_VERIFY` with `access = false`; it cannot read client metrics or submit payment/request actions until admin approval. A matching, unlinked client record can be reused if an administrator had already registered that verified email.

Both Edge Functions and the client UI use the existing Render/Vercel CORS origins. The browser sends the verified user's Supabase access token; service keys remain inside Edge Function runtime only.

### Signup and approval workflow

1. The client opens `/d`, enters full name, mobile number, and email, then completes Cloudflare Turnstile. All three fields are required.
2. Supabase sends a 6-digit email OTP. The client enters that code on the same page.
3. The server creates the client profile and displays **Approval pending**.
4. In `/a-x7k2`, the admin sees the verified email and `PENDING_VERIFY` row. After reviewing it, set status to `ACTIVE`, enable **Grant dashboard access**, and save.
5. The client returns to `/d`. Their verified email OTP session now opens their own dashboard.

### Required one-time provider configuration

Supabase chooses the email template based on whether the address is new/unconfirmed or already confirmed. To make both paths send a code rather than a magic link, update both Auth templates:

- Authentication → Email Templates → **Confirm sign up**
- Authentication → Email Templates → **Magic link or OTP**

Include `{{ .Token }}` in both templates (the example is in `EMAIL_OTP_SETUP.md`). The Auth email sender must be able to deliver messages; Supabase's built-in sender is suitable for initial testing, while production delivery may require a custom SMTP provider.

The Cloudflare Turnstile widget must allow the Render hostname `alphaedge-ai-preview-3ifg.onrender.com`. If its challenge does not render, add that hostname to the widget's allowed hostnames in Cloudflare. Supabase Auth CAPTCHA must keep the matching Turnstile secret configured.

No client account or test user was created during this code change. Existing Vercel production and its legacy private-link flow remain unchanged.
