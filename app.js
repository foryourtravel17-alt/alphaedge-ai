// FILE: app.js
(() => {
'use strict';

const SUPABASE_URL = 'https://qyeugkptuslyygadwiho.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PlWFllLeUDKH6xjdCoJnWg_u5lAF4VC';
const FUNCTION_URL = SUPABASE_URL + '/functions/v1/client-dashboard';
const SUPPORT_WHATSAPP = ''; // CHANGE: Set the AlphaEdge support number with country code, digits only.
const USDT_INR_RATE = 83;
const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const clientId = params.get('id') || '';
const token = params.get('t') || '';
let chart = null;
let paymentSettings = null;
let selectedPaymentTab = 'UPI';
let activityTimer = null;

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
  if (activityTimer) {
    window.clearInterval(activityTimer);
    activityTimer = null;
  }
}

function showMessage(title, body, icon = '!') {
  stopChart();
  app.innerHTML = '<section class="panel error-screen">' +
    '<div class="lock-icon">' + esc(icon) + '</div>' +
    '<h2>' + esc(title) + '</h2>' +
    '<p class="muted">' + esc(body) + '</p></section>';
}

function localPayment(client) {
  try {
    const raw = localStorage.getItem('ae_pay_' + client.id);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function whatsappUrl(message) {
  const text = encodeURIComponent(message);
  const number = String(SUPPORT_WHATSAPP || '').replace(/\D/g, '');
  return number
    ? 'https://wa.me/' + number + '?text=' + text
    : 'https://wa.me/?text=' + text;
}

function supportButton(message, label = 'WHATSAPP SUPPORT') {
  return '<a class="primary-btn" style="display:inline-flex;align-items:center;justify-content:center;text-decoration:none" target="_blank" rel="noopener noreferrer" href="' +
    esc(whatsappUrl(message)) + '">' + esc(label) + '</a>';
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
    ticketLine(client) + '</section><div class="notice">All dashboard figures are illustrative and not broker-verified.</div>' +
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
  const message = 'Payment ' + money(amount) + ' | ID: ' + client.id + ' | Ref: ' + ref + ' | Ticket: ' + ticket + ' — screenshot attached.';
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
    '<p class="helper muted">Payment submission is illustrative until verified by AlphaEdge support. Displayed account figures are not broker-verified.</p></section>';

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
      const submitResponse = await fetch(FUNCTION_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': SUPABASE_KEY,
        },
        cache: 'no-store',
        body: JSON.stringify({
          id: client.id,
          token,
          action: 'submit_payment',
          method: payment.method,
          ref: payment.ref
        })
      });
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

function renderActivityLog() {
  const entries = [
    'Heartbeat received',
    'Account monitoring refreshed',
    'Performance display refreshed'
  ];
  return '<section class="panel"><div class="panel-head"><strong>Recent activity</strong><span class="tag">ILLUSTRATIVE</span></div>' +
    '<p class="helper muted">Illustrative interface events only. No broker or exchange activity feed is connected.</p>' +
    '<ul id="activityList" style="list-style:none;padding:0;margin:10px 0 0"></ul></section>';
}

function startActivityLog() {
  const labels = [
    'Heartbeat received',
    'Account monitoring refreshed',
    'Performance display refreshed'
  ];
  const list = document.getElementById('activityList');
  if (!list) return;
  const addLine = () => {
    const item = document.createElement('li');
    item.className = 'info-row small';
    const time = new Date().toLocaleTimeString('en-IN');
    item.textContent = time + ' · ' + labels[Math.floor(Math.random() * labels.length)] + ' · illustrative';
    list.prepend(item);
    while (list.children.length > 5) list.removeChild(list.lastElementChild);
  };
  addLine();
  addLine();
  addLine();
  activityTimer = window.setInterval(addLine, 3200);
}

function renderAccountActions(client) {
  const active = client.status === 'ACTIVE' && client.access === true;
  const withdrawalMessage = 'Hello AlphaEdge support. I would like to request a withdrawal review. ID: ' +
    client.id + ' | Ticket: ' + (client.ticket || 'N/A') + '. Please share the applicable process.';
  const withdrawal = active
    ? supportButton(withdrawalMessage, 'REQUEST WITHDRAWAL')
    : '<button class="secondary-btn" type="button" disabled>Locked until day 8</button>';
  return '<section class="panel"><div class="panel-head"><strong>WITHDRAWAL REQUEST</strong><span class="tag">ILLUSTRATIVE</span></div>' +
    '<p class="muted small">Withdrawal requests are handled by support. This dashboard does not hold or transfer client funds.</p>' +
    withdrawal + '</section>' +
    '<section class="panel"><div class="panel-head"><strong>CAPITAL REQUEST</strong><span class="tag">PAYMENT FLOW</span></div>' +
    '<p class="muted small">Choose a request amount. Any transfer must be independently confirmed by the recipient.</p>' +
    '<div class="form-actions">' +
    '<button class="secondary-btn" type="button" data-capital-request="2500">₹2,500</button>' +
    '<button class="secondary-btn" type="button" data-capital-request="4500">₹4,500</button>' +
    '<button class="secondary-btn" type="button" data-capital-request="7500">₹7,500</button>' +
    '</div></section>';
}

function renderDashboard(client) {
  stopChart();
  const active = client.status === 'ACTIVE' && client.access === true;
  const pnl = Number(client.pnl_today) || 0;
  const updated = client.updated_at
    ? new Date(client.updated_at).toLocaleString('en-IN')
    : 'Not available';

  app.innerHTML =
    '<section class="panel">' +
      '<div class="hero-row"><div><div class="eyebrow">WELCOME BACK</div>' +
      '<h1 class="client-name">' + esc(client.name) + '</h1>' +
      '<div class="muted small mono">' + esc(client.id) + ' · ' + esc(client.ticket) + '</div></div>' +
      '<span class="' + statusClass(client.status) + '">' +
      esc(String(client.status).replaceAll('_', ' ')) + '</span></div>' +
      '<div class="divider"></div>' +
      '<div class="hero-row"><div><div class="metric-label">Today\'s P&amp;L</div>' +
      '<div class="metric-value ' + (pnl >= 0 ? 'positive' : 'negative') + '">' + money(pnl) + '</div>' +
      '<div class="metric-foot small">Illustrative / not broker-verified</div></div>' +
      '<div style="text-align:right"><div class="metric-label">Account capital</div>' +
      '<div class="metric-value">' + money(client.capital) + '</div>' +
      '<div class="metric-foot small">' + esc(client.plan) + ' PLAN</div></div></div>' +
    '</section>' +
    '<section class="stats-grid">' +
      '<div class="stat-card"><div class="stat-label">Win rate</div><div class="stat-value">' + number(client.win_rate) + '%</div></div>' +
      '<div class="stat-card"><div class="stat-label">Total trades</div><div class="stat-value">' + number(client.trades) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">Plan</div><div class="stat-value">' + esc(client.plan) + '</div></div>' +
      '<div class="stat-card"><div class="stat-label">Access</div><div class="stat-value ' + (active ? 'positive' : 'negative') + '">' + (active ? 'ENABLED' : 'LOCKED') + '</div></div>' +
    '</section>' +
    renderCurve(client.curve) +
    '<section class="panel"><div class="eyebrow">ACCOUNT DETAILS</div>' +
      '<div class="info-row"><span class="muted">Client ID</span><strong class="mono">' + esc(client.id) + '</strong></div>' +
      '<div class="info-row"><span class="muted">Registered phone</span><strong>' + esc(client.phone || 'Not provided') + '</strong></div>' +
      '<div class="info-row"><span class="muted">Joined</span><strong>' + esc(client.joined || '—') + '</strong></div>' +
      '<div class="info-row"><span class="muted">Last updated</span><strong>' + esc(updated) + '</strong></div>' +
    '</section>' +
    renderAccountActions(client) +
    renderActivityLog() +
    '<div class="notice"><strong>Important:</strong> AlphaEdge AI displays illustrative account data entered by the administrator. It does not execute trades, hold funds, verify payments automatically, or show broker-verified returns.</div>';

  drawCurve(client.curve);
  startActivityLog();
  document.querySelectorAll('[data-capital-request]').forEach(button => {
    button.addEventListener('click', () => {
      const amount = Number(button.dataset.capitalRequest);
      renderPayment(client, paymentSettings, amount, 'CAPITAL REQUEST');
    });
  });
}

async function loadClient() {
  if (!clientId || !token) {
    showMessage('Client link required', 'Open the personal access link shared by AlphaEdge AI support.', '↗');
    return;
  }

  try {
    const response = await fetch(FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_KEY,
      },
      cache: 'no-store',
      body: JSON.stringify({ id: clientId, token })
    });

    let payload = {};
    try { payload = await response.json(); } catch (_) {}
    if (!response.ok || !payload.client || !payload.settings) {
      if (response.status === 401) {
        showMessage('Invalid or expired client link', 'Ask AlphaEdge support to issue a fresh secure access link.', '×');
      } else {
        showMessage('Dashboard temporarily unavailable', 'The secure dashboard service could not complete the request. Please try again later.', '!');
      }
      return;
    }

    const client = payload.client;
    paymentSettings = payload.settings;
    const localClaim = localPayment(client);
    if (localClaim && localClaim.purpose === 'CAPITAL REQUEST' && localClaim.ref && client.payment_claimed_at) {
      renderVerification(client, localClaim, Number(localClaim.amount) || 0);
      return;
    }
    if (client.access !== true || client.status !== 'ACTIVE') {
      renderPending(client, paymentSettings);
      return;
    }
    renderDashboard(client);
  } catch (error) {
    console.error('Dashboard load failed:', error);
    showMessage('Connection error', 'Check your internet connection and reload this page.', '!');
  }
}

loadClient();
})();
