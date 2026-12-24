# AlphaEdge email OTP setup

The Render preview uses Supabase passwordless email OTP. Clients choose their own email address; AlphaEdge does not assign their password.

## 1. Configure both email templates to send a numeric code

In the Supabase Dashboard, open **Authentication → Email Templates**.

Update both templates because Supabase uses a different template for a new/unconfirmed address and an already-confirmed address:

- **Confirm sign up**
- **Magic link or OTP**

Use the `{{ .Token }}` template variable. For example:

```html
<h2>AlphaEdge email verification</h2>
<p>Enter this one-time code on the AlphaEdge client portal:</p>
<p style="font-size: 28px; font-weight: 700; letter-spacing: 6px;">{{ .Token }}</p>
<p>This code is single-use. Do not share it with anyone.</p>
```

Do not leave a clickable magic-link-only template if the intended experience is code entry. Save both templates.

## 2. Confirm Cloudflare Turnstile hostnames

In Cloudflare Turnstile, open the widget associated with the site key already configured in AlphaEdge and add this allowed hostname:

`alphaedge-ai-preview-3ifg.onrender.com`

Keep the matching Turnstile secret configured in Supabase Auth CAPTCHA settings. The client page and admin page both use the Turnstile site key; Supabase verifies the token server-side.

## 3. How the client signup works

1. Client opens `https://alphaedge-ai-preview-3ifg.onrender.com/d`.
2. They enter their own name and email address (Gmail works as an email inbox) and complete the CAPTCHA.
3. Supabase sends a 6-digit code to that email.
4. Client enters the code. The backend verifies the confirmed Auth email and creates or links a client record.
5. New records start as `PENDING_VERIFY` with dashboard access disabled.
6. Admin opens `/a-x7k2`, selects that client, reviews their record, sets status to `ACTIVE`, checks **Grant dashboard access**, and saves.
7. The client returns to `/d`; the signed-in account can now view only its own client record.

## 4. Email delivery and Google sign-in

The project's built-in Supabase email sender can be used for initial testing, but it is rate-limited and best-effort. For reliable production delivery, configure a custom SMTP provider in Supabase Auth.

Entering a Gmail address and receiving an OTP is supported by this flow. A separate **Continue with Google** OAuth button is not enabled; that requires enabling Google's Auth provider and configuring a Google OAuth client ID and secret in Supabase.

## Safety boundaries

- Never ask a client to send their OTP to AlphaEdge support or to ChatGPT.
- Do not issue a shared client password or private dashboard token.
- Pending accounts cannot see capital, P&L, win rate, trade counts, payment settings, or another client's data.
- Vercel production keeps its existing private-link flow until a separate migration is approved.
