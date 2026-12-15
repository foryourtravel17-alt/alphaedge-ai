(() => {
'use strict';

const SUPABASE_URL = 'https://qyeugkptuslyygadwiho.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PlWFllLeUDKH6xjdCoJnWg_u5lAF4VC';
const FUNCTION_URL = SUPABASE_URL + '/functions/v1/client-dashboard';
const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const clientId = params.get('id') || '';
const token = params.get('t') || '';
let chart = null;

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));
const money = value => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 2
}).format(Number(value) || 0);
const number = value => new Intl.NumberFormat('en-US', {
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

function renderPending(client) {
  stopChart();
  app.innerHTML =
    '<section class="panel locked-screen">' +
      '<div class="lock-icon">⌑</div>' +
      '<div class="eyebrow">ALPHAEDGE ACCESS CONTROL</div>' +
      '<h1 class="client-name">Access pending</h1>' +
      '<p class="muted">Hi ' + esc(client.name) +
      ', your dashboard is locked while your subscription is verified.</p>' +
      '<div class="info-row"><span class="muted">Client ID</span><strong class="mono">' +
      esc(client.id) + '</strong></div>' +
      '<div class="info-row"><span class="muted">Current status</span><strong>' +
      esc(String(client.status).replaceAll('_', ' ')) + '</strong></div>' +
      '<div class="info-row"><span class="muted">Plan</span><strong>' +
      esc(client.plan) + '</strong></div></section>' +
    '<div class="notice"><strong>Next step:</strong> Contact AlphaEdge support after your subscription has been verified.</div>';
}

function renderCurve(values) {
  const points = Array.isArray(values) ? values.map(Number).filter(Number.isFinite) : [];
  if (points.length < 2 || !window.Chart) {
    return '<section class="panel"><div class="eyebrow">PERFORMANCE OVERVIEW</div>' +
      '<strong>Capital curve</strong><p class="muted small">No verified performance history has been added to this account yet.</p></section>';
  }
  return '<section class="panel"><div class="panel-head"><div><div class="eyebrow">PERFORMANCE OVERVIEW</div>' +
    '<strong>Capital curve</strong></div><span class="chart-legend">SAVED DATA</span></div>' +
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

function renderDashboard(client) {
  stopChart();
  const active = client.status === 'ACTIVE' && client.access === true;
  const pnl = Number(client.pnl_today) || 0;
  const updated = client.updated_at
    ? new Date(client.updated_at).toLocaleString()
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
      '<div class="metric-foot small">Admin-entered / broker feed pending</div></div>' +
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
    '<section class="panel"><div class="panel-head"><strong>Recent activity</strong><span class="tag">ACCOUNT STATUS</span></div>' +
      '<p class="muted small">No broker or trading activity feed is connected. Account metrics shown here are those saved by AlphaEdge support.</p></section>' +
    '<div class="notice"><strong>Important:</strong> AlphaEdge AI currently displays account data entered by the administrator. It does not execute trades, hold funds, verify payments automatically, or show broker-verified returns.</div>';

  drawCurve(client.curve);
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
        'Authorization': 'Bearer ' + SUPABASE_KEY
      },
      cache: 'no-store',
      body: JSON.stringify({ id: clientId, token })
    });

    let payload = {};
    try { payload = await response.json(); } catch (_) {}
    if (!response.ok || !payload.client) {
      if (response.status === 401) {
        showMessage('Invalid or expired client link', 'Ask AlphaEdge support to issue a fresh secure access link.', '×');
      } else {
        showMessage('Dashboard temporarily unavailable', 'The secure dashboard service could not complete the request. Please try again later.', '!');
      }
      return;
    }

    const client = payload.client;
    if (client.access !== true || client.status !== 'ACTIVE') {
      renderPending(client);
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
