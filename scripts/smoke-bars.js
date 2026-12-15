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
console.log('Bars smoke passed: whitelists, 16 fallback datasets, and OHLCV JSON shape.');
