'use strict';
const fs = require('node:fs');
const path = require('node:path');
const handler = require('../api/bars.js');
const { SYMBOLS, TIMEFRAMES, validBars, fallbackBars } = handler._test;
const expected = ['NIFTY', 'BANKNIFTY', 'BTCUSDT', 'ETHUSDT'];
if (Object.keys(SYMBOLS).sort().join(',') !== expected.sort().join(',')) throw new Error('Symbol whitelist mismatch');
if (Object.keys(TIMEFRAMES).sort().join(',') !== ['1d', '15m', '1h', '5m'].sort().join(',')) throw new Error('Timeframe whitelist mismatch');
for (const symbol of expected) {
  const file = path.join(process.cwd(), 'data', 'bars', symbol.toLowerCase() + '.json');
  const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const tf of Object.keys(TIMEFRAMES)) {
    const bars = fallbackBars(symbol, tf);
    if (!validBars(bars)) throw new Error('Invalid fallback: ' + symbol + ' ' + tf);
    if (payload.symbol !== symbol || !payload.notice.includes('DELAYED')) throw new Error('Fallback metadata missing');
  }
}
async function invoke(req) {
  const res = {
    statusCode: 200,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(body) { this.body = body; }
  };
  await handler(req, res);
  return res;
}

(async () => {
  const originalFetch = global.fetch;
  global.fetch = () => { throw new Error('External market-data request is forbidden in zero-budget mode'); };
  try {
    const response = await invoke({
      method: 'GET',
      query: { symbol: 'NIFTY', tf: '1h' },
      headers: {},
      socket: { remoteAddress: '127.0.0.1' }
    });
    const body = JSON.parse(response.body);
    if (response.statusCode !== 200 || body.source !== 'illustrative' ||
        body.delayed !== true || body.executionEligible !== false ||
        body.symbol !== 'NIFTY' || body.tf !== '1h' || !Array.isArray(body.bars) ||
        body.bars.length === 0) {
      throw new Error('Bars endpoint must return only non-executable synthetic fixtures');
    }

    const invalid = await invoke({
      method: 'GET',
      query: { symbol: 'UNKNOWN', tf: '1h' },
      headers: {},
      socket: { remoteAddress: '127.0.0.1' }
    });
    if (invalid.statusCode !== 400) throw new Error('Unsupported symbol must return HTTP 400');

    const method = await invoke({
      method: 'POST',
      query: { symbol: 'NIFTY', tf: '1h' },
      headers: {},
      socket: { remoteAddress: '127.0.0.1' }
    });
    if (method.statusCode !== 405) throw new Error('Non-GET method must return HTTP 405');
  } finally {
    global.fetch = originalFetch;
  }
  console.log('Bars smoke passed: 16 synthetic fixtures, endpoint contract, and no external fetch.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
