'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SPEC = {
  NIFTY: { base: 24100, step: 5, dec: 2 },
  BANKNIFTY: { base: 52200, step: 12, dec: 2 },
  BTCUSDT: { base: 95400, step: 180, dec: 2 },
  ETHUSDT: { base: 3210, step: 9, dec: 2 }
};
const TF = { '5m': 300, '15m': 900, '1h': 3600, '1d': 86400 };
const N = 120;
const END = 1797336000;

const rng = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const outputDir = path.join('data', 'bars');
fs.mkdirSync(outputDir, { recursive: true });

for (const [symbol, config] of Object.entries(SPEC)) {
  const seed = [...symbol].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  const random = rng(seed);
  const timeframes = {};

  for (const [timeframe, seconds] of Object.entries(TF)) {
    let price = config.base;
    const bars = [];

    for (let index = N - 1; index >= 0; index -= 1) {
      const open = Number(price.toFixed(config.dec));
      const close = Number((open + (random() - 0.5) * config.step * 2).toFixed(config.dec));
      const wick = config.step * (0.6 + random() * 1.4);
      bars.push({
        time: END - index * seconds,
        open,
        high: Number((Math.max(open, close) + wick * random()).toFixed(config.dec)),
        low: Number((Math.min(open, close) - wick * random()).toFixed(config.dec)),
        close,
        volume: Math.round(4000 * (0.4 + random()))
      });
      price = close;
    }

    timeframes[timeframe] = bars;
  }

  const payload = {
    symbol,
    notice: 'DELAYED · ILLUSTRATIVE — seeded fallback bars; not executable or verified market data.',
    timeframes
  };
  const file = path.join(outputDir, symbol.toLowerCase() + '.json');
  fs.writeFileSync(file, JSON.stringify(payload, null, 2) + '\n');
}

console.log('regenerated 4 symbols x 4 timeframes x 120 bars');
