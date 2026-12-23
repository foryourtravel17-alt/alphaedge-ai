'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SYMBOLS = Object.freeze({
  NIFTY: { provider: 'yahoo', ticker: '^NSEI' },
  BANKNIFTY: { provider: 'yahoo', ticker: '^NSEBANK' },
  BTCUSDT: { provider: 'binance', ticker: 'BTCUSDT' },
  ETHUSDT: { provider: 'binance', ticker: 'ETHUSDT' }
});
const TIMEFRAMES = Object.freeze({
  '5m': { binance: '5m', yahoo: '5m', range: '5d' },
  '15m': { binance: '15m', yahoo: '15m', range: '5d' },
  '1h': { binance: '1h', yahoo: '60m', range: '1mo' },
  '1d': { binance: '1d', yahoo: '1d', range: '1y' }
});
const CACHE_TTL_MS = 60_000;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 30;
const MAX_BARS = 120;
const cache = new Map();
const requests = new Map();

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}

function validBars(bars) {
  return Array.isArray(bars) && bars.length > 0 && bars.every(bar =>
    bar && Number.isFinite(Number(bar.time)) &&
    ['open', 'high', 'low', 'close', 'volume'].every(key => Number.isFinite(Number(bar[key]))) &&
    Number(bar.high) >= Number(bar.low)
  );
}

function normalizeBinance(rows) {
  return rows.map(row => ({
    time: Math.floor(Number(row[0]) / 1000),
    open: Number(row[1]), high: Number(row[2]), low: Number(row[3]),
    close: Number(row[4]), volume: Number(row[5])
  })).filter(bar => Number.isFinite(bar.time));
}

function normalizeYahoo(payload) {
  const result = payload && payload.chart && payload.chart.result && payload.chart.result[0];
  if (!result || !Array.isArray(result.timestamp)) throw new Error('Yahoo chart data unavailable');
  const quote = result.indicators && result.indicators.quote && result.indicators.quote[0];
  if (!quote) throw new Error('Yahoo quote data unavailable');
  return result.timestamp.map((time, index) => ({
    time: Number(time),
    open: Number(quote.open && quote.open[index]),
    high: Number(quote.high && quote.high[index]),
    low: Number(quote.low && quote.low[index]),
    close: Number(quote.close && quote.close[index]),
    volume: Number(quote.volume && quote.volume[index] || 0)
  })).filter(bar => ['open', 'high', 'low', 'close'].every(key => Number.isFinite(bar[key])));
}

async function fetchUpstream(symbol, tf) {
  const config = SYMBOLS[symbol];
  const interval = TIMEFRAMES[tf];
  const url = config.provider === 'binance'
    ? 'https://api.binance.com/api/v3/klines?symbol=' + encodeURIComponent(config.ticker) +
      '&interval=' + encodeURIComponent(interval.binance) + '&limit=' + MAX_BARS
    : 'https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(config.ticker) +
      '?interval=' + encodeURIComponent(interval.yahoo) + '&range=' + encodeURIComponent(interval.range);
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(7000)
  });
  if (!response.ok) throw new Error('Upstream returned ' + response.status);
  const payload = await response.json();
  return config.provider === 'binance' ? normalizeBinance(payload) : normalizeYahoo(payload);
}

function fallbackBars(symbol, tf) {
  const file = path.join(process.cwd(), 'data', 'bars', symbol.toLowerCase() + '.json');
  const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
  const bars = payload && payload.timeframes && payload.timeframes[tf];
  if (!validBars(bars)) throw new Error('Committed fallback data is invalid');
  return bars.slice(-MAX_BARS);
}

function allowRequest(ip, now = Date.now()) {
  const current = requests.get(ip);
  if (!current || now - current.startedAt >= RATE_WINDOW_MS) {
    requests.set(ip, { startedAt: now, count: 1 });
    return true;
  }
  if (current.count >= RATE_LIMIT) return false;
  current.count += 1;
  return true;
}

module.exports = async function barsHandler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return json(res, 405, { error: 'Method not allowed' });
  }
  const query = req.query || {};
  const symbol = String(query.symbol || '').toUpperCase();
  const tf = String(query.tf || '');
  if (!Object.prototype.hasOwnProperty.call(SYMBOLS, symbol) ||
      !Object.prototype.hasOwnProperty.call(TIMEFRAMES, tf)) {
    return json(res, 400, { error: 'Unsupported symbol or timeframe' });
  }

  const forwarded = String(req.headers && req.headers['x-forwarded-for'] || '');
  const ip = (forwarded.split(',')[0] || req.socket && req.socket.remoteAddress || 'unknown').trim();
  if (!allowRequest(ip)) return json(res, 429, { error: 'Rate limit exceeded. Try again shortly.' });

  const key = symbol + ':' + tf;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return json(res, 200, cached.payload);
  }

  let payload;
  try {
    const liveBars = await fetchUpstream(symbol, tf);
    if (!validBars(liveBars)) throw new Error('Upstream returned invalid bars');
    // Free broker/public feeds are not cleared for redistribution or virtual trading in this multi-user app.
    // Keep provider data display-only until written permission for this exact use is verified.
    payload = { symbol, tf, bars: liveBars.slice(-MAX_BARS), source: SYMBOLS[symbol].provider === 'yahoo' ? 'unverified' : 'provider', delayed: true, executionEligible: false };
  } catch (_) {
    try {
      payload = { symbol, tf, bars: fallbackBars(symbol, tf), source: 'fallback', delayed: true, executionEligible: false };
    } catch (fallbackError) {
      return json(res, 503, { error: 'Bars temporarily unavailable', delayed: true });
    }
  }
  cache.set(key, { at: Date.now(), payload });
  return json(res, 200, payload);
};

module.exports._test = { SYMBOLS, TIMEFRAMES, validBars, normalizeBinance, normalizeYahoo, fallbackBars };
