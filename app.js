// FILE: app.js
(() => {
'use strict';

const SUPABASE_URL = 'https://qyeugkptuslyygadwiho.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PlWFllLeUDKH6xjdCoJnWg_u5lAF4VC';
const FUNCTION_URL = SUPABASE_URL + '/functions/v1/client-dashboard';
const FUNCTION_AUTH_URL = SUPABASE_URL + '/functions/v1/client-dashboard-auth';
const SUPPORT_TELEGRAM = '@alphaedge_clientcare';
const USDT_INR_RATE = 83;
const TURNSTILE_SITE_KEY = '0x4AAAAAAG-jk-XtTMqhyCCS';

/* ---- ENTRY ROUTER ---- */
const params = new URLSearchParams(window.location.search);
const LINK_ID = params.get('id') || '';
const LINK_TOKEN = params.get('t') || '';
const IS_LINK_FLOW = LINK_ID !== '' && LINK_TOKEN !== '';
let clientId = LINK_ID;
let token = LINK_TOKEN;
let sb = null;
if (!IS_LINK_FLOW && window.supabase) {
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
}
const app = document.getElementById('app');
let accessToken = '';
let clientCaptchaToken = '';
let clientCaptchaWidget = null;
let pendingSignup = null;
let client = null;
let chart = null;
let paymentSettings = null;
let selectedPaymentTab = 'UPI';

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const money = value => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2
}).format(Number(value) || 0);
const number = value => new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 1
}).format(Number(value) || 0);
const statusClass = status => ({
  ACTIVE: 'status-active',
  PAUSED: 'status-paused',
  AWAITING_PAYMENT: 'status-awaiting',
  PENDING_VERIFY: 'status-pending'
}[status] || 'status-inactive');

function stopChart() {
  if (chart) {
    chart.destroy();
    chart = null;
  }
}

function showMessage(title, body, icon = '!') {
  stopChart();
  app.innerHTML = '<section class="panel error-screen">' +
    '<div class="lock-icon">' + esc(icon) + '</div>' +
    '<h2>' + esc(title) + '</h2>' +
    '<p class="muted">' + esc(body) + '</p></section>';
}
function renderLogin(error = '', draft = {}) {
  stopChart();
  pendingSignup = {
    name: String(draft.name || ''),
    email: String(draft.email || ''),
    phone: String(draft.phone || '')
  };
  const logout = document.getElementById('clientLogoutBtn');
  if (logout) logout.classList.add('hidden');
  app.innerHTML =
    '<section class="panel login-card"><div class="eyebrow">SECURE CLIENT ACCESS</div>' +
    '<h1 class="client-name">Create account / Sign in</h1>' +
    '<p class="muted small">Use your own email address. We will send a 6-digit verification code. No password or private client link is needed.</p>' +
    '<form id="clientOtpStartForm">' +
    '<div class="field"><label for="clientSignupName">Full name</label><input id="clientSignupName" type="text" autocomplete="name" minlength="2" maxlength="80" required placeholder="Your full name" value="' + esc(pendingSignup.name) + '"></div>' +
    '<div class="field"><label for="clientSignupPhone">Mobile number</label><input id="clientSignupPhone" type="tel" inputmode="tel" autocomplete="tel" minlength="10" maxlength="20" pattern="[+]?[0-9][0-9 ()-]{8,18}" required placeholder="10-digit mobile number" value="' + esc(pendingSignup.phone) + '"></div>' +
    '<div class="field"><label for="clientSignupEmail">Email / Gmail</label><input id="clientSignupEmail" type="email" autocomplete="email" maxlength="254" required placeholder="you@gmail.com" value="' + esc(pendingSignup.email) + '"></div>' +
    '<div id="clientCaptcha" style="margin:14px 0"></div>' +
    '<button class="primary-btn" id="sendClientOtpBtn" type="submit">SEND EMAIL OTP</button>' +
    '<p id="clientLoginError" class="negative small" role="alert">' + esc(error) + '</p>' +
    '</form><p class="helper muted">By continuing, you confirm that you control this email address. Access to client data remains subject to AlphaEdge approval.</p></section>';
  mountClientCaptcha();
}
function renderOtpVerification(error = '') {
  stopChart();
  const email = pendingSignup?.email || '';
  app.innerHTML =
    '<section class="panel login-card"><div class="eyebrow">EMAIL VERIFICATION</div>' +
    '<h1 class="client-name">Enter your 6-digit code</h1>' +
    '<p class="muted small">We sent a one-time code to <strong>' + esc(email) + '</strong>. Check your inbox and spam folder.</p>' +
    '<form id="clientOtpVerifyForm">' +
    '<div class="field"><label for="clientOtpCode">EMAIL OTP</label><input id="clientOtpCode" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6" required placeholder="000000"></div>' +
    '<button class="primary-btn" id="verifyClientOtpBtn" type="submit">VERIFY EMAIL & CREATE ACCOUNT</button>' +
    '<button class="secondary-btn" id="changeClientEmailBtn" type="button">CHANGE EMAIL</button>' +
    '<p id="clientOtpError" class="negative small" role="alert">' + esc(error) + '</p>' +
    '</form><p class="helper muted">The code is single-use and expires. Never share it with anyone.</p></section>';
}
function renderCompleteSignup(error = '') {
  stopChart();
  const email = pendingSignup?.email || '';
  app.innerHTML =
    '<section class="panel login-card"><div class="eyebrow">EMAIL VERIFIED</div>' +
    '<h1 class="client-name">Complete your client profile</h1>' +
    '<p class="muted small">Your email is verified. Confirm your full name and add your required mobile number to finish your client profile.</p>' +
    '<form id="completeSignupForm">' +
    '<div class="field"><label for="completeSignupName">Full name</label><input id="completeSignupName" type="text" minlength="2" maxlength="80" required placeholder="Your full name" value="' + esc(pendingSignup?.name || '') + '"></div>' +
    '<div class="field"><label for="completeSignupPhone">Mobile number</label><input id="completeSignupPhone" type="tel" inputmode="tel" minlength="10" maxlength="20" pattern="[+]?[0-9][0-9 ()-]{8,18}" required placeholder="10-digit mobile number" value="' + esc(pendingSignup?.phone || '') + '"></div>' +
    '<div class="field"><label>Verified email</label><input type="email" readonly value="' + esc(email) + '"></div>' +
    '<button class="primary-btn" id="completeSignupBtn" type="submit">CREATE MY ACCOUNT</button>' +
    '<p id="completeSignupError" class="negative small" role="alert">' + esc(error) + '</p>' +
    '</form></section>';
}
function mountClientCaptcha() {
  const target = document.getElementById('clientCaptcha');
  if (!target) return;
  if (!window.turnstile) {
    window.addEventListener('load', mountClientCaptcha, { once: true });
    return;
  }
  try {
    if (clientCaptchaWidget !== null) window.turnstile.remove(clientCaptchaWidget);
    clientCaptchaToken = '';
    clientCaptchaWidget = window.turnstile.render(target, {
      sitekey: TURNSTILE_SITE_KEY,
      callback: token => { clientCaptchaToken = token; },
      'expired-callback': () => { clientCaptchaToken = ''; },
      'error-callback': () => { clientCaptchaToken = ''; }
    });
  } catch (error) {
    const node = document.getElementById('clientLoginError');
    if (node) node.textContent = 'Cloudflare verification could not load. Reload and try again.';
  }
}
async function apiPost(payload) {
  const headers = { 'Content-Type': 'application/json', 'apikey': SUPABASE_KEY };
  let url = FUNCTION_URL;
  const body = { ...payload };
  if (IS_LINK_FLOW) {
    body.id = LINK_ID;
    body.token = LINK_TOKEN;
  } else {
    url = FUNCTION_AUTH_URL;
    if (!sb) throw new Error('Email sign-in is unavailable in this browser.');
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    const at = data && data.session && data.session.access_token;
    if (at) headers.Authorization = 'Bearer ' + at;
  }
  return fetch(url, { method: 'POST', headers, cache: 'no-store', body: JSON.stringify(body) });
}
async function requestClientOtp(event) {
  event.preventDefault();
  const draft = {
    name: document.getElementById('clientSignupName').value.trim(),
    email: document.getElementById('clientSignupEmail').value.trim().toLowerCase(),
    phone: document.getElementById('clientSignupPhone').value.trim()
  };
  const errorNode = document.getElementById('clientLoginError');
  const button = document.getElementById('sendClientOtpBtn');
  if (draft.name.length < 2) {
    errorNode.textContent = 'Enter your full name.';
    return;
  }
  const phoneDigits = draft.phone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errorNode.textContent = 'Enter a valid mobile number (10–15 digits).';
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) {
    errorNode.textContent = 'Enter a valid email address.';
    return;
  }
  if (!clientCaptchaToken) {
    errorNode.textContent = 'Complete the Cloudflare human verification first.';
    return;
  }
  pendingSignup = draft;
  button.disabled = true;
  button.textContent = 'SENDING CODE…';
  try {
    const { error } = await sb.auth.signInWithOtp({
      email: draft.email,
      options: {
        shouldCreateUser: true,
        captchaToken: clientCaptchaToken
      }
    });
    if (error) throw error;
    clientCaptchaToken = '';
    if (window.turnstile && clientCaptchaWidget !== null) window.turnstile.reset(clientCaptchaWidget);
    renderOtpVerification();
  } catch (error) {
    errorNode.textContent = error.message || 'Could not send the email code. Please check the address and retry.';
    button.disabled = false;
    button.textContent = 'SEND EMAIL OTP';
    clientCaptchaToken = '';
    if (window.turnstile && clientCaptchaWidget !== null) window.turnstile.reset(clientCaptchaWidget);
  }
}
async function completeClientSignup(name, phone) {
  let response;
  try {
    response = await apiPost({ action: 'complete_signup', name, phone });
  } catch (networkError) {
    renderCompleteSignup('Connection interrupted. Your email is verified; recheck your details and tap CREATE MY ACCOUNT again.');
    throw new Error('Connection interrupted. Please tap CREATE MY ACCOUNT again.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.client || !payload.settings) {
    const messages = {
      email_verification_required: 'Verify your email code first.',
      valid_name_required: 'Enter your full name.',
      invalid_phone: 'Enter a valid mobile number (10–15 digits).',
      email_already_linked: 'This client record is already linked to another account. Contact AlphaEdge support.',
      client_registration_unavailable: 'We could not create your client record. Please retry.',
      admin_use_admin_console: 'This is an administrator account. Use the admin console instead.'
    };
    throw new Error(messages[payload.error] || payload.error || 'Could not create your client account.');
  }
  client = payload.client;
  clientId = client.id;
  paymentSettings = payload.settings;
  const logout = document.getElementById('clientLogoutBtn');
  if (logout) logout.classList.remove('hidden');
  if (client.access !== true || client.status !== 'ACTIVE') {
    renderPending(client, paymentSettings);
    return;
  }
  renderDashboard(client);
}
async function verifyClientOtp(event) {
  event.preventDefault();
  const code = document.getElementById('clientOtpCode').value.replace(/\D/g, '');
  const errorNode = document.getElementById('clientOtpError');
  const button = document.getElementById('verifyClientOtpBtn');
  if (!pendingSignup?.email || !/^\d{6}$/.test(code)) {
    errorNode.textContent = 'Enter the 6-digit code from your email.';
    return;
  }
  button.disabled = true;
  button.textContent = 'VERIFYING…';
  try {
    const { data, error } = await sb.auth.verifyOtp({
      email: pendingSignup.email,
      token: code,
      type: 'email'
    });
    if (error) throw error;
    accessToken = data.session?.access_token || '';
    if (!accessToken) throw new Error('Email verified, but no secure session was returned. Please sign in again.');
    await completeClientSignup(pendingSignup.name, pendingSignup.phone);
  } catch (error) {
    if (error.message === 'This is an administrator account. Use the admin console instead.') {
      await sb.auth.signOut();
      accessToken = '';
      renderLogin(error.message, pendingSignup);
      return;
    }
    const node = document.getElementById('clientOtpError');
    if (node) node.textContent = error.message || 'The code could not be verified. Check it and try again.';
    const activeButton = document.getElementById('verifyClientOtpBtn');
    if (activeButton) { activeButton.disabled = false; activeButton.textContent = 'VERIFY EMAIL & CREATE ACCOUNT'; }
  }
}
async function submitCompleteSignup(event) {
  event.preventDefault();
  const name = document.getElementById('completeSignupName').value.trim();
  const phone = document.getElementById('completeSignupPhone').value.trim();
  const button = document.getElementById('completeSignupBtn');
  const errorNode = document.getElementById('completeSignupError');
  button.disabled = true;
  button.textContent = 'CREATING ACCOUNT…';
  try {
    await completeClientSignup(name, phone);
  } catch (error) {
    const node = document.getElementById('completeSignupError');
    if (node) node.textContent = error.message || 'Could not complete sign-up.';
    const activeButton = document.getElementById('completeSignupBtn');
    if (activeButton) { activeButton.disabled = false; activeButton.textContent = 'CREATE MY ACCOUNT'; }
  }
}
function localPayment(client) {
  try {
    const raw = localStorage.getItem('ae_pay_' + client.id);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function supportButton(message, label = 'OPEN TELEGRAM SUPPORT') {
  const url = 'https://t.me/' + SUPPORT_TELEGRAM.replace(/^@/, '') + '?text=' + encodeURIComponent(message);
  return '<a class="support-btn primary-btn" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label) + '</a>';
}

function ticketLine(client) {
  return '<div class="info-row"><span class="muted">Support ticket</span><strong class="mono">' +
    esc(client.ticket || 'Not assigned') + '</strong></div>';
}

function renderPaused(client) {
  stopChart();
  const message = 'Hello AlphaEdge support. My account is paused. ID: ' + client.id + ' | Ticket: ' + (client.ticket || 'N/A');
  app.innerHTML =
    '<section class="panel locked-screen"><div class="lock-icon">!</div>' +
    '<div class="eyebrow">ALPHAEDGE ACCESS CONTROL</div><h1 class="client-name">Account paused</h1>' +
    '<p class="muted">Hi ' + esc(client.name) + ', access to your illustrative dashboard is currently paused. Contact support for assistance.</p>' +
    '<div class="info-row"><span class="muted">Client ID</span><strong class="mono">' + esc(client.id) + '</strong></div>' +
    ticketLine(client) + '</section><div class="notice">Account figures are maintained by AlphaEdge for your reference.</div>' +
    supportButton(message);
}

function renderContactPayment(client) {
  stopChart();
  const message = 'Hello AlphaEdge support. Please share the current payment details. ID: ' + client.id + ' | Ticket: ' + (client.ticket || 'N/A');
  app.innerHTML =
    '<section class="panel locked-screen"><div class="lock-icon">₹</div>' +
    '<div class="eyebrow">ALPHAEDGE SUBSCRIPTION</div><h1 class="client-name">Payment details are being updated</h1>' +
    '<p class="muted">Payment details are being updated. Contact support to complete payment.</p>' +
    '<div class="info-row"><span class="muted">Client</span><strong>' + esc(client.name) + '</strong></div>' +
    '<div class="info-row"><span class="muted">Client ID</span><strong class="mono">' + esc(client.id) + '</strong></div>' +
    ticketLine(client) + '</section>' +
    '<div class="notice">Do not transfer funds until the current payment details are confirmed by AlphaEdge support.</div>' +
    supportButton(message);
}

function renderVerification(client, payment, amount) {
  stopChart();
  const ref = payment.ref || payment.payment_ref || '';
  const method = payment.method || payment.payment_method || 'PAYMENT';
  const ticket = client.ticket || 'N/A';
  const message = 'Payment ' + money(amount) + ' | ID: ' + client.id + ' | Ref: ' + ref + ' | Ticket: ' + ticket + ' — sending screenshot now.';
  app.innerHTML =
    '<section class="panel locked-screen"><div class="lock-icon">✓</div>' +
    '<div class="eyebrow">PAYMENT CLAIM RECEIVED</div><h1 class="client-name">Verification pending</h1>' +
    '<p class="muted">' + (payment.serverSaved === false ? 'Your reference is saved on this device, but the server could not receive it. Contact support and share the reference.' : 'Your payment reference has been submitted for review. AlphaEdge support must verify it before account access is activated.') + '</p>' +
    '<div class="info-row"><span class="muted">Client</span><strong>' + esc(client.name) + '</strong></div>' +
    '<div class="info-row"><span class="muted">Client ID</span><strong class="mono">' + esc(client.id) + '</strong></div>' +
    '<div class="info-row"><span class="muted">Payment method</span><strong>' + esc(method) + '</strong></div>' +
    '<div class="info-row"><span class="muted">Amount</span><strong>' + money(amount) + '</strong></div>' +
    '<div class="info-row"><span class="muted">UTR / transaction reference</span><strong class="mono">' + esc(ref) + '</strong></div>' +
    ticketLine(client) + '</section>' +
    '<div class="notice">Keep your payment screenshot ready. This screen is a submission receipt, not payment confirmation.</div>' +
    supportButton(message, 'SEND DETAILS TO SUPPORT');
}

function renderPayment(client, settings, amount = Number(settings.price_starter) || 999, purpose = 'STARTER') {
  stopChart();
  selectedPaymentTab = 'UPI';
  const usdtAmount = (amount / USDT_INR_RATE).toFixed(2);
  const upiId = String(settings.upi_id || '');
  const upiName = String(settings.upi_name || 'AlphaEdge AI');
  const upiParams = new URLSearchParams({
    pa: upiId,
    pn: upiName,
    am: Number(amount).toFixed(2),
    cu: 'INR',
    tn: client.id
  });
  const upiUri = 'upi://pay?' + upiParams.toString();
  const qrUrl = settings.qr_image_url
    ? settings.qr_image_url
    : 'https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=' + encodeURIComponent(upiUri);
  const tabLabel = '<div class="form-actions"><button type="button" class="secondary-btn" id="upiTab">UPI · ' +
    money(amount) + '</button><button type="button" class="secondary-btn" id="usdtTab">USDT · ' +
    usdtAmount + '</button></div>';

  app.innerHTML =
    '<section class="panel"><div class="eyebrow">ALPHAEDGE SECURE PAYMENT</div>' +
    '<h1 class="client-name">' + esc(purpose) + ' ACCESS · ' + money(amount) + '</h1>' +
    '<p class="muted">Payment details for your account. Confirm the recipient and amount before transferring.</p>' +
    '<div class="info-row"><span class="muted">Client</span><strong>' + esc(client.name) + '</strong></div>' +
    '<div class="info-row"><span class="muted">Client ID</span><strong class="mono">' + esc(client.id) + '</strong></div>' +
    ticketLine(client) + '</section>' +
    '<section class="panel"><div class="panel-head"><strong>SELECT PAYMENT METHOD</strong><span class="tag">INR / USDT</span></div>' +
    tabLabel +
    '<div id="upiPanel"><div style="display:flex;justify-content:center;padding:12px"><img src="' + esc(qrUrl) +
    '" alt="UPI payment QR code" width="240" height="240" style="width:min(240px,100%);height:auto;object-fit:contain;background:#fff;padding:10px;border-radius:12px"></div>' +
    '<div class="field"><label>UPI ID</label><div class="form-actions"><input id="upiCopyValue" readonly value="' + esc(upiId) + '">' +
    '<button type="button" class="secondary-btn" id="copyUpiBtn">COPY UPI ID</button></div></div>' +
    '<a class="primary-btn" style="display:inline-flex;text-decoration:none;justify-content:center" href="' + esc(upiUri) + '">OPEN UPI APP</a></div>' +
    '<div id="usdtPanel" class="hidden"><div class="notice" style="border-color:rgba(251,191,36,.45);color:#fbbf24">TRC-20 network only. Do not send USDT through any other network.</div>' +
    '<p class="muted small">Send exactly <strong>' + usdtAmount + ' USDT</strong>.</p>' +
    '<div class="field"><label>USDT ADDRESS</label><div class="mono" style="overflow-wrap:anywhere;padding:12px;background:#0a0d12;border:1px solid #1c2431;border-radius:10px">' +
    esc(settings.usdt_address || 'USDT address not configured') + '</div></div>' +
    '<div class="field"><label>NETWORK</label><strong>' + esc(settings.usdt_network || 'TRC-20') + '</strong></div></div>' +
    '<div class="divider"></div><form id="paymentClaimForm"><div class="field"><label for="paymentReference">UTR / transaction hash</label>' +
    '<input id="paymentReference" maxlength="180" required placeholder="Enter UTR or transaction hash"></div>' +
    '<button class="primary-btn" type="submit">PAYMENT SUBMITTED</button></form>' +
    '<p class="helper muted">Payment submission is illustrative until verified by AlphaEdge support. Account figures are maintained by AlphaEdge for your reference.</p></section>';

  const upiPanel = document.getElementById('upiPanel');
  const usdtPanel = document.getElementById('usdtPanel');
  document.getElementById('upiTab').addEventListener('click', () => {
    upiPanel.classList.remove('hidden');
    usdtPanel.classList.add('hidden');
    selectedPaymentTab = 'UPI';
  });
  document.getElementById('usdtTab').addEventListener('click', () => {
    upiPanel.classList.add('hidden');
    usdtPanel.classList.remove('hidden');
    selectedPaymentTab = 'USDT';
  });
  document.getElementById('copyUpiBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      document.getElementById('copyUpiBtn').textContent = 'COPIED';
    } catch (_) {
      window.prompt('Copy UPI ID:', upiId);
    }
  });
  document.getElementById('paymentClaimForm').addEventListener('submit', async event => {
    event.preventDefault();
    const ref = document.getElementById('paymentReference').value.trim();
    if (!ref) return;
    const payment = {
      method: selectedPaymentTab,
      ref,
      at: new Date().toISOString(),
      amount: Number(amount),
      purpose
    };
    try {
      localStorage.setItem('ae_pay_' + client.id, JSON.stringify(payment));
    } catch (error) {
      console.error('Could not save payment claim locally:', error);
      showMessage('Could not save payment reference', 'Please allow browser storage and submit the reference again.', '!');
      return;
    }
    try {
      const submitResponse = await apiPost({ action: 'submit_payment', method: payment.method, ref: payment.ref });
      payment.serverSaved = submitResponse.ok;
      localStorage.setItem('ae_pay_' + client.id, JSON.stringify(payment));
    } catch (error) {
      console.error('Payment claim server submission failed:', error);
      payment.serverSaved = false;
      localStorage.setItem('ae_pay_' + client.id, JSON.stringify(payment));
    }
    renderVerification(client, payment, amount);
  });
}

function renderPending(client, settings) {
  if (client.status === 'PAUSED') {
    renderPaused(client);
    return;
  }
  if (client.status === 'PENDING_VERIFY') {
    stopChart();
    app.innerHTML =
      '<section class="panel locked-screen"><div class="lock-icon">✓</div>' +
      '<div class="eyebrow">EMAIL VERIFIED · ACCOUNT CREATED</div><h1 class="client-name">Approval pending</h1>' +
      '<p class="muted">Hi ' + esc(client.name) + ', your email OTP was verified and your client account is created. AlphaEdge admin must approve dashboard access before your account figures are shown.</p>' +
      '<div class="info-row"><span class="muted">Client ID</span><strong class="mono">' + esc(client.id) + '</strong></div>' +
      '<div class="info-row"><span class="muted">Verified email</span><strong>' + esc(client.email || '') + '</strong></div>' +
      ticketLine(client) + '</section>';
    return;
  }
  const local = localPayment(client);
  const serverPayment = client.payment_ref ? {
    method: client.payment_method || 'PAYMENT',
    ref: client.payment_ref,
    at: client.payment_claimed_at || '',
    amount: Number(settings.price_starter) || 999
  } : null;
  const payment = local || serverPayment;
  if (payment && (payment.ref || payment.payment_ref)) {
    renderVerification(client, payment, Number(payment.amount) || Number(settings.price_starter) || 999);
    return;
  }
  if (client.status === 'AWAITING_PAYMENT') {
    if (settings.payments_enabled !== true) {
      renderContactPayment(client);
      return;
    }
    renderPayment(client, settings);
    return;
  }
  stopChart();
  const message = 'Hello AlphaEdge support. Please check my subscription status. ID: ' + client.id + ' | Ticket: ' + (client.ticket || 'N/A');
  app.innerHTML =
    '<section class="panel locked-screen"><div class="lock-icon">⌑</div>' +
    '<div class="eyebrow">ALPHAEDGE ACCESS CONTROL</div><h1 class="client-name">Verification pending</h1>' +
    '<p class="muted">Hi ' + esc(client.name) + ', your account is awaiting review by AlphaEdge support.</p>' +
    '<div class="info-row"><span class="muted">Client ID</span><strong class="mono">' + esc(client.id) + '</strong></div>' +
    ticketLine(client) + '</section>' + supportButton(message);
}

function renderCurve(values) {
  const points = Array.isArray(values) ? values.map(Number).filter(Number.isFinite) : [];
  if (points.length < 2 || !window.Chart) {
    return '<section class="panel"><div class="eyebrow">PERFORMANCE OVERVIEW</div>' +
      '<strong>Capital curve</strong><p class="muted small">No illustrative curve data has been added to this account yet.</p></section>';
  }
  return '<section class="panel"><div class="panel-head"><div><div class="eyebrow">PERFORMANCE OVERVIEW</div>' +
    '<strong>Capital curve</strong></div><span class="chart-legend">ILLUSTRATIVE DATA</span></div>' +
    '<div class="chart-wrap"><canvas id="capitalChart"></canvas></div></section>';
}

function drawCurve(values) {
  const el = document.getElementById('capitalChart');
  const points = Array.isArray(values) ? values.map(Number).filter(Number.isFinite) : [];
  if (!el || points.length < 2 || !window.Chart) return;
  const ctx = el.getContext('2d');
  const fill = ctx.createLinearGradient(0, 0, 0, 220);
  fill.addColorStop(0, 'rgba(34,197,94,.22)');
  fill.addColorStop(1, 'rgba(34,197,94,0)');
  chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: points.map((_, index) => 'P' + (index + 1)),
      datasets: [{
        data: points,
        borderColor: '#22c55e',
        backgroundColor: fill,
        fill: true,
        tension: .25,
        borderWidth: 2,
        pointRadius: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { display: false },
        y: {
          grid: { color: 'rgba(107,125,146,.12)' },
          ticks: {
            color: '#6b7d92',
            maxTicksLimit: 5,
            callback: value => money(value)
          }
        }
      }
    }
  });
}

function renderAccountActions(client) {
  const active = client.status === 'ACTIVE' && client.access === true;
  const lock = active ? '' : 'disabled';
  return '<section class="panel"><div class="panel-head"><strong>WITHDRAWAL REQUEST</strong><span class="tag">DIRECT REQUEST</span></div>' +
    '<p class="muted small">Enter the amount you would like to request. Your request will be sent to AlphaEdge for review.</p>' +
    '<form id="withdrawalRequestForm">' +
    '<div class="field"><label for="withdrawalAmount">Withdrawal amount (₹)</label>' +
    '<input id="withdrawalAmount" type="number" inputmode="numeric" min="1" max="100000000" step="1" required placeholder="Enter amount in rupees" ' + lock + '></div>' +
    '<button class="primary-btn" id="withdrawalSubmitBtn" type="submit" ' + lock + '>SUBMIT WITHDRAWAL REQUEST</button>' +
    '<p id="withdrawalRequestMessage" class="helper" aria-live="polite"></p></form></section>' +
    '<section class="panel"><div class="panel-head"><strong>CAPITAL REQUEST</strong><span class="tag">CUSTOM AMOUNT</span></div>' +
    '<p class="muted small">Choose a suggested amount or enter a custom amount in rupees.</p>' +
    '<div class="form-actions">' +
    '<button class="secondary-btn" type="button" data-capital-preset="2500" ' + lock + '>₹2,500</button>' +
    '<button class="secondary-btn" type="button" data-capital-preset="4500" ' + lock + '>₹4,500</button>' +
    '<button class="secondary-btn" type="button" data-capital-preset="7500" ' + lock + '>₹7,500</button>' +
    '</div>' +
    '<form id="capitalRequestForm">' +
    '<div class="field"><label for="capitalRequestAmount">Custom capital amount (₹)</label>' +
    '<input id="capitalRequestAmount" type="number" inputmode="numeric" min="1" max="100000000" step="1" required placeholder="Enter any amount in rupees" ' + lock + '></div>' +
    '<button class="primary-btn" id="capitalSubmitBtn" type="submit" ' + lock + '>SUBMIT CAPITAL REQUEST</button>' +
    '<p id="capitalRequestMessage" class="helper" aria-live="polite"></p></form></section>';
}

async function submitClientRequest(requestType, rawAmount, button, messageNode) {
  const amount = Number(rawAmount);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100000000) {
    messageNode.textContent = 'Enter a whole-rupee amount between ₹1 and ₹10,00,00,000.';
    messageNode.className = 'helper negative';
    return;
  }
  button.disabled = true;
  const originalLabel = button.textContent;
  button.textContent = 'SUBMITTING…';
  messageNode.textContent = '';
  try {
    const response = await apiPost({ action: 'submit_request', request_type: requestType, amount });
    let result = {};
    try { result = await response.json(); } catch (_) {}
    if (!response.ok || !result.request || !result.request.id) {
      throw new Error(result.error === 'account_not_active'
        ? 'Your account is not active for requests.'
        : (result.error || 'Could not submit your request. Please retry.'));
    }
    messageNode.textContent = '₹' + new Intl.NumberFormat('en-IN').format(amount) + ' request submitted successfully. Reference: ' + result.request.id;
    messageNode.className = 'helper success-text';
    button.textContent = 'REQUEST SUBMITTED';
    await loadClientRequestHistory();
  } catch (error) {
    messageNode.textContent = error.message || 'Request submission failed. Please retry.';
    messageNode.className = 'helper negative';
    button.textContent = originalLabel;
    button.disabled = false;
  }
}

async function loadClientRequestHistory() {
  const container = document.getElementById('clientRequestHistory');
  if (!container) return;
  container.innerHTML = '<p class="muted small">Loading your requests…</p>';
  try {
    const response = await apiPost({ action: 'list_requests' });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !Array.isArray(payload.requests)) {
      throw new Error(payload.error || 'Request history is temporarily unavailable.');
    }
    if (!payload.requests.length) {
      container.innerHTML = '<p class="muted small">You have not submitted any requests yet.</p>';
      return;
    }
    container.innerHTML = payload.requests.map(request => {
      const status = String(request.status || 'PENDING').toUpperCase();
      const tone = status === 'COMPLETED' ? 'positive' : (status === 'REJECTED' ? 'negative' : 'muted');
      const date = request.created_at ? new Date(request.created_at).toLocaleString('en-IN', {
        dateStyle: 'medium', timeStyle: 'short'
      }) : '—';
      return '<div class="info-row request-history-row"><div><strong>' +
        esc(String(request.request_type || '').replaceAll('_', ' ')) +
        '</strong><div class="muted small">' + esc(date) + '</div><div class="muted small mono">Ref: ' +
        esc(request.id) + '</div></div><div style="text-align:right"><strong>' +
        money(request.amount) + '</strong><div class="small ' + tone + '">' + esc(status) +
        '</div></div></div>';
    }).join('');
  } catch (error) {
    console.error('Client request history failed:', error);
    container.innerHTML = '<p class="muted small">Could not load request status. Please refresh this page to try again.</p>';
  }
}

function renderDashboard(client) {
  stopChart();
  const pnl = Number(client.pnl_today) || 0;

  // Keep the client view focused on account performance and client requests.
  // Account figures and requests are maintained within the AlphaEdge client portal.
  app.innerHTML =
    '<section class="terminal-banner">' +
      '<div class="terminal-banner-grid"></div><div class="terminal-banner-copy">' +
      '<div class="eyebrow">ALPHAEDGE PRIVATE CLIENT SUITE</div>' +
      '<div class="terminal-kicker">PRECISION. DISCIPLINE. CONTROL.</div>' +
      '<p>One clear view of your account activity and requests.</p>' +
      '<div class="terminal-badges"><span>SECURE CLIENT AREA</span><span>PERSONAL ACCOUNT</span></div></div>' +
      '<div class="terminal-art" aria-hidden="true"><div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div>' +
      '<svg viewBox="0 0 360 190" role="presentation"><defs><linearGradient id="edgeLine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ce1c0"/><stop offset="1" stop-color="#7897ff"/></linearGradient><linearGradient id="edgeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ce1c0" stop-opacity=".28"/><stop offset="1" stop-color="#5ce1c0" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="M8 150 L48 133 L82 143 L118 96 L151 112 L190 73 L224 90 L260 43 L296 59 L348 17 L348 184 L8 184Z" fill="url(#edgeFill)"/>' +
      '<path d="M8 150 L48 133 L82 143 L118 96 L151 112 L190 73 L224 90 L260 43 L296 59 L348 17" fill="none" stroke="url(#edgeLine)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<g stroke="#5ce1c0" stroke-width="2" opacity=".85"><path d="M48 112v42m-7-28h14M91 101v51m-7-31h14M145 76v55m-7-36h14M202 53v54m-7-35h14M274 24v61m-7-38h14"/></g>' +
      '<g fill="#9ab4ca" opacity=".18"><path d="M8 45H350M8 90H350M8 135H350M8 180H350"/></g>' +
      '<g class="candle-set" stroke-linecap="round"><path d="M28 92v44m-6-30h12v17H22zM66 65v54m-6-37h12v18H60zM104 78v48m-6-31h12v18H98zM164 45v62m-6-42h12v22h-12zM238 36v57m-6-38h12v20h-12zM320 10v62m-6-40h12v22h-12z" stroke="#6ee7c7" stroke-width="2" fill="rgba(83,220,184,.2)"/></g>' +
      '<circle class="chart-beacon" cx="348" cy="17" r="5" fill="#a3ffe6"/><circle class="chart-beacon-halo" cx="348" cy="17" r="12" fill="none" stroke="#5ce1c0" stroke-width="1.5"/></svg>' +
      '<div class="art-caption">ALPHAEDGE <span>ACCOUNT OVERVIEW</span></div></div></section>' +
    '<section class="terminal-section-head"><div><div class="eyebrow">ALPHAEDGE SIGNATURE</div><h2>Your account overview</h2></div><span class="terminal-data-note">PRECISION • PERFORMANCE • PROGRESS</span></section>' +
    '<section class="panel account-hero">' +
      '<div class="hero-row"><div><div class="eyebrow">CLIENT PERFORMANCE</div>' +
      '<h1 class="client-name">' + esc(client.name) + '</h1></div>' +
      '<span class="' + statusClass(client.status) + '">' +
      esc(String(client.status).replaceAll('_', ' ')) + '</span></div>' +
      '<div class="divider"></div>' +
      '<div class="hero-row"><div><div class="metric-label">Admin-reported P&amp;L</div>' +
      '<div class="metric-value ' + (pnl >= 0 ? 'positive' : 'negative') + '">' + money(pnl) + '</div></div>' +
      '<div style="text-align:right"><div class="metric-label">Recorded account capital</div>' +
      '<div class="metric-value">' + money(client.capital) + '</div>' +
      '<div class="metric-foot small">' + esc(client.plan) + ' PLAN</div></div></div>' +
    '</section>' +
    '<section class="stats-grid">' +

      '<div class="stat-card"><div class="stat-label">Reported win rate</div><div class="stat-value">' + number(client.win_rate) + '%</div></div>' +
      '<div class="stat-card"><div class="stat-label">Recorded trades</div><div class="stat-value">' + number(client.trades) + '</div></div>' +
    '</section>' +
    '<p class="helper muted" style="margin:12px 0 0">Account figures (capital, P&amp;L, win rate, trade count and curve) are maintained by AlphaEdge administrators. They are not independently verified trading results and are not generated by live market data or automatic live trading. This portal does not execute trades or hold client funds.</p>' +
    renderCurve(client.curve) +
    renderAccountActions(client) +
    '<section class="panel"><div class="panel-head"><strong>MY REQUESTS</strong><button type="button" class="secondary-btn" id="refreshRequestsBtn">REFRESH</button></div>' +
    '<p class="muted small">Track your withdrawal and capital request status here.</p>' +
    '<div id="clientRequestHistory" aria-live="polite"><p class="muted small">Loading your requests…</p></div></section>' +
    '<p class="helper muted" style="text-align:center;padding:4px 10px">Account information is maintained by AlphaEdge and shown in one private client space.</p>';

  drawCurve(client.curve);
  loadClientRequestHistory();
  document.getElementById('refreshRequestsBtn').addEventListener('click', loadClientRequestHistory);
  document.querySelectorAll('[data-capital-preset]').forEach(button => {
    button.addEventListener('click', () => {
      const input = document.getElementById('capitalRequestAmount');
      if (input) input.value = button.dataset.capitalPreset;
    });
  });
  document.getElementById('withdrawalRequestForm').addEventListener('submit', event => {
    event.preventDefault();
    submitClientRequest('WITHDRAWAL', document.getElementById('withdrawalAmount').value,
      document.getElementById('withdrawalSubmitBtn'), document.getElementById('withdrawalRequestMessage'));
  });
  document.getElementById('capitalRequestForm').addEventListener('submit', event => {
    event.preventDefault();
    submitClientRequest('CAPITAL', document.getElementById('capitalRequestAmount').value,
      document.getElementById('capitalSubmitBtn'), document.getElementById('capitalRequestMessage'));
  });
}

function routeClient(clientData, settings) {
  client = clientData;
  clientId = client.id;
  paymentSettings = settings;
  if (!IS_LINK_FLOW) {
    pendingSignup = { name: client.name || '', email: client.email || '', phone: client.phone || '' };
    const logout = document.getElementById('clientLogoutBtn');
    if (logout) logout.classList.remove('hidden');
    if (!String(client.phone || '').trim()) { renderCompleteSignup(); return; }
  }
  const localClaim = localPayment(client);
  if (localClaim && localClaim.purpose === 'CAPITAL REQUEST' && localClaim.ref && client.payment_claimed_at) {
    renderVerification(client, localClaim, Number(localClaim.amount) || 0); return;
  }
  if (client.access !== true || client.status !== 'ACTIVE') { renderPending(client, paymentSettings); return; }
  renderDashboard(client);
}

async function loadByLink() {
  try {
    if (!accessToken) {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!data.session) { renderLogin(); return; }
      accessToken = data.session.access_token;
      pendingSignup = {
        name: '',
        email: data.session.user?.email || '',
        phone: ''
      };
    }
    const response = await fetch(FUNCTION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': SUPABASE_KEY },
      cache: 'no-store',
      body: JSON.stringify({ id: LINK_ID, token: LINK_TOKEN })
    });
    let payload = {};
    try { payload = await response.json(); } catch (_) {}
    if (!response.ok || !payload.client || !payload.settings) {
      if (response.status === 401) {
        showMessage('Invalid or revoked client link', 'Ask AlphaEdge support on Telegram for a fresh secure access link.', '×');
      } else {
        showMessage('Dashboard temporarily unavailable', 'The secure dashboard service could not complete the request. Please try again later.', '!');
      }
      return;
    }
    routeClient(payload.client, payload.settings);
  } catch (error) {
    console.error('Link load failed:', error);
    showMessage('Connection error', 'Check your internet connection and reload this page.', '!');
  }
}

async function loadClient() {
  try {
    if (!accessToken) {
      const { data, error } = await sb.auth.getSession();
      if (error) throw error;
      if (!data.session) { renderLogin(); return; }
      accessToken = data.session.access_token;
      pendingSignup = { name: '', email: data.session.user?.email || '', phone: '' };
    }
    const response = await apiPost({});
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.client || !payload.settings) {
      if (response.status === 403 && payload.error === 'client_account_not_linked') {
        renderCompleteSignup();
      } else if (response.status === 403 && payload.error === 'admin_use_admin_console') {
        await sb.auth.signOut(); accessToken = '';
        renderLogin('Administrator accounts must use the separate admin console.');
      } else if (response.status === 401 || response.status === 403) {
        await sb.auth.signOut(); accessToken = '';
        renderLogin('This email is not linked to an active client account. Sign in or contact AlphaEdge support.');
      } else {
        showMessage('Dashboard temporarily unavailable', 'The secure dashboard service could not complete the request. Please try again later.', '!');
      }
      return;
    }
    routeClient(payload.client, payload.settings);
  } catch (error) {
    console.error('Dashboard load failed:', error);
    const detail = error && error.message ? String(error.message).slice(0, 180) : 'Unknown browser error';
    if (!accessToken) {
      renderLogin('Authentication service unavailable. Reload and try again. (' + detail + ')');
    } else {
      stopChart();
      app.innerHTML = '<section class="panel error-screen"><div class="lock-icon">!</div><h2>Dashboard could not finish loading</h2><p class="muted">Your sign-in may still be valid. Check your connection and retry. Technical detail: ' + esc(detail) + '</p><button class="primary-btn" id="retryDashboardBtn" type="button">RETRY DASHBOARD</button></section>';
      const retry = document.getElementById('retryDashboardBtn');
      if (retry) retry.addEventListener('click', () => { retry.disabled = true; retry.textContent = 'RETRYING…'; loadClient(); });
    }
  }
}

async function bootOtp() { await loadClient(); }

document.addEventListener('submit', event => {
  if (!event.target) return;
  if (event.target.id === 'clientOtpStartForm') requestClientOtp(event);
  else if (event.target.id === 'clientOtpVerifyForm') verifyClientOtp(event);
  else if (event.target.id === 'completeSignupForm') submitCompleteSignup(event);
});
document.addEventListener('click', event => {
  if (event.target && event.target.id === 'changeClientEmailBtn') {
    renderLogin('', pendingSignup || {});
  }
});

const logoutButton = document.getElementById('clientLogoutBtn');
if (logoutButton && !IS_LINK_FLOW && sb) logoutButton.addEventListener('click', async () => {
  await sb.auth.signOut();
  accessToken = '';
  clientId = '';
  client = null;
  paymentSettings = null;
  if (logoutButton) logoutButton.classList.add('hidden');
  pendingSignup = null;
  renderLogin('You have signed out.');
});

if (IS_LINK_FLOW) { loadByLink(); } else { bootOtp(); }
})();
