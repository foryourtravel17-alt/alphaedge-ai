'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const worker = fs.readFileSync(path.join(__dirname, '../supabase/functions/paper-worker/index.ts'), 'utf8');

test('scheduled worker stays fail-closed until market data is approved', () => {
  assert.match(worker, /const MARKET_DATA_APPROVED=false/);
  const gate = worker.indexOf('if(!MARKET_DATA_APPROVED)return reply(503');
  const claim = worker.indexOf('ae_paper_worker_claim');
  assert.ok(gate >= 0 && claim > gate, 'approval gate must run before acquiring a database lease');
});

test('no dormant Yahoo or Binance market-data adapter remains in the worker', () => {
  assert.doesNotMatch(worker, /query1\\.finance\\.yahoo\\.com|data-api\\.binance\\.vision|api\\.binance\\.com/);
  assert.doesNotMatch(worker, /async function getBars\\(symbol:string\\)[\\s\\S]*?fetch\\(/);
});

test('worker market-data adapter fails closed even if called directly', () => {
  assert.match(worker, /async function getBars\\(_symbol:string\\):Promise<Bar\\[\\]>\\{[\\s\\S]*?throw new Error\\("market_data_not_approved"\\)/);
});
