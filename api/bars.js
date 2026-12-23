'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SYMBOLS = Object.freeze({
  NIFTY: true,
  BANKNIFTY: true,
  BTCUSDT: true,
  ETHUSDT: true
});
const TIMEFRAMES = Object.freeze({
  '5m': true,
  '15m': true,
  '1h': true,
  '1d': true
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

function fallbackBars(symbol, tf) {
  const file = path.join(process.cwd(), 'data', 'bars', symbol.toLowerCase() + '.json');
  const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
  const bars = payload && payload.timeframes && payload.timeframes[tf];
  if (!validBars(bars)) throw new Error('Committed synthetic fixture is invalid');
  if (!String(payload.notice || '').includes('ILLUSTRATIVE')) throw new Error('Fixture is not labelled illustrative');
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

  try {
    const bars = fallbackBars(symbol, tf);
    const payload = {
      symbol,
      tf,
      bars,
      source: 'illustrative',
      delayed: true,
      executionEligible: false
    };
    cache.set(key, { at: Date.now(), payload });
    return json(res, 200, payload);
  } catch (_) {
    return json(res, 503, { error: 'Synthetic fixture unavailable', delayed: true, executionEligible: false });
  }
};

module.exports._test = { SYMBOLS, TIMEFRAMES, validBars, fallbackBars, allowRequest };
