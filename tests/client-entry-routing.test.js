import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const app = read('app.js');
const admin = read('admin.html');
const commercial = read('COMMERCIAL.md');
const handover = read('HANDOVER.md');
const readme = read('README.md');
const terms = read('terms.html');
const vercel = JSON.parse(read('vercel.json'));
const supabaseConfig = read('supabase/config.toml');

test('primary link route parses id and t and calls the token-authenticated function', () => {
  assert.match(app, /const FUNCTION_URL = SUPABASE_URL \+ '\/functions\/v1\/client-dashboard'/);
  assert.match(app, /const LINK_ID = params\.get\('id'\) \|\| ''/);
  assert.match(app, /const LINK_TOKEN = params\.get\('t'\) \|\| ''/);
  assert.match(app, /const IS_LINK_FLOW = LINK_ID !== '' && LINK_TOKEN !== ''/);
  assert.match(app, /async function loadByLink\(\)/);
  assert.match(app, /body: JSON\.stringify\(\{ id: LINK_ID, token: LINK_TOKEN \}\)/);
  assert.match(app, /routeClient\(payload\.client, payload\.settings\)/);
  assert.match(app, /if \(IS_LINK_FLOW\) \{ loadByLink\(\); \} else \{ bootOtp\(\); \}/);
});

test('OTP remains a separate secondary route with Turnstile and Supabase session auth', () => {
  assert.match(app, /const FUNCTION_AUTH_URL = SUPABASE_URL \+ '\/functions\/v1\/client-dashboard-auth'/);
  assert.match(app, /if \(!IS_LINK_FLOW && window\.supabase\)/);
  assert.match(app, /captchaToken: clientCaptchaToken/);
  assert.match(app, /async function bootOtp\(\)/);
  assert.match(app, /url = FUNCTION_AUTH_URL/);
  assert.match(app, /headers\.Authorization = 'Bearer ' \+ at/);
});

test('all authenticated/link action submissions use the shared apiPost dispatcher', () => {
  assert.match(app, /async function apiPost\(payload\)/);
  assert.match(app, /body\.id = LINK_ID;\s*body\.token = LINK_TOKEN;/);
  assert.match(app, /apiPost\(\{ action: 'complete_signup'/);
  assert.match(app, /apiPost\(\{ action: 'submit_payment'/);
  assert.match(app, /apiPost\(\{ action: 'submit_request'/);
  assert.match(app, /apiPost\(\{ action: 'list_requests'/);
  assert.equal((app.match(/fetch\(FUNCTION_URL/g) || []).length, 1, 'only loadByLink may call the link endpoint directly');
  assert.doesNotMatch(app, /authHeaders/);
});

test('admin generates a random link token, stores only its SHA-256 hash, and can rotate it', () => {
  assert.match(admin, /id="generateLinkBtn"/);
  assert.match(admin, /async function sha256Hex\(value\)/);
  assert.match(admin, /access_token_hash: tokenHash/);
  assert.match(admin, /async function rotateClientLink\(\)/);
  assert.match(admin, /\.update\(\{ access_token_hash: tokenHash \}\)/);
  assert.match(admin, /\/d\?id=/);
  assert.match(admin, /generateLinkBtn.*rotateClientLink/s);
});

test('link and OTP Edge Functions have deliberately separate gateway auth modes', () => {
  assert.match(supabaseConfig, /\[functions\.client-dashboard\]\s*verify_jwt = false/);
  assert.match(supabaseConfig, /\[functions\.client-dashboard-auth\]\s*verify_jwt = true/);
});

test('Telegram is the only client support path in source and customer documents', () => {
  for (const [name, source] of [['app.js', app], ['admin.html', admin], ['terms.html', terms], ['README.md', readme], ['HANDOVER.md', handover]]) {
    assert.doesNotMatch(source, /SUPPORT_WHATSAPP|wa\.me\/|WhatsApp/i, name + ' contains a legacy support reference');
  }
  assert.equal((commercial.match(/WhatsApp/gi) || []).length, 1, 'only the approved commercial note may mention the legacy channel');
  assert.match(app, /SUPPORT_TELEGRAM = '@alphaedge_clientcare'/);
  assert.match(app, /OPEN TELEGRAM SUPPORT/);
  assert.match(app, /sending screenshot now/);
});

test('investor preview is a real page with a Vercel rewrite and all local assets', () => {
  assert.ok(vercel.rewrites.some((r) => r.source === '/investor-preview' && r.destination === '/investor-preview.html'));
  for (const path of ['investor-preview.html', 'investor-preview.js', 'investor-preview.css']) {
    assert.ok(existsSync(new URL('../' + path, import.meta.url)), path + ' must exist');
  }
});

test('commercial handoff blocks unapproved withdrawal activation charges and documents SMTP constraints', () => {
  assert.match(commercial, /No withdrawal-activation fee may be charged/);
  assert.match(commercial, /Supabase built-in SMTP is rate-limited/);
  assert.match(commercial, /2 emails per hour/);
  assert.match(commercial, /Resend\/Brevo/);
});
