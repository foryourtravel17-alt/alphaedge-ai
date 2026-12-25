'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const worker = fs.readFileSync(path.join(__dirname, '../supabase/functions/paper-worker/index.ts'), 'utf8');

test('scheduled worker stays fail-closed until market data is approved', () => {
  assert.ok(worker.includes('const MARKET_DATA_APPROVED=false'));
  const gate = worker.indexOf('if(!MARKET_DATA_APPROVED)return reply(503');
  const claim = worker.indexOf('ae_paper_worker_claim');
  assert.ok(gate >= 0 && claim > gate, 'approval gate must run before acquiring a database lease');
});

test('no dormant Yahoo or Binance market-data adapter remains in the worker', () => {
  for (const endpoint of ['query1.finance.yahoo.com', 'data-api.binance.vision', 'api.binance.com']) {
    assert.equal(worker.includes(endpoint), false, 'unexpected provider endpoint: ' + endpoint);
  }
  const adapter = worker.slice(worker.indexOf('async function getBars'), worker.indexOf('async function isDesignatedOwner'));
  assert.ok(adapter.length > 0);
  assert.equal(adapter.includes('fetch('), false, 'market adapter must not make network requests');
});

test('worker market-data adapter fails closed even if called directly', () => {
  assert.ok(worker.includes('async function getBars(_symbol:string):Promise<Bar[]>'));
  assert.ok(worker.includes('throw new Error("market_data_not_approved")'));
});

test("worker rejects unfinished, stale, duplicate and unordered candles before checkpoint processing",()=>{
 assert.match(worker,/function validateClosedBars\(input:Bar\[\],nowSeconds:number\)/);
 assert.match(worker,/throw new Error\("unfinished_candle"\)/);
 assert.match(worker,/throw new Error\("stale_market_history"\)/);
 assert.match(worker,/invalid_market_history_order_or_duplicate/);
 assert.match(worker,/bars=validateClosedBars\(bars,Date\.now\(\)\/1000\)/);
});

test('worker response never labels unavailable data as a delayed provider feed', () => {
  assert.ok(worker.includes('market_data:"unavailable_unapproved"'));
  assert.ok(worker.includes('execution_enabled:false'));
  assert.equal(worker.includes('market_data:"delayed_provider"'), false);
});

test('server worker aggregate exposure and risk reject malformed persisted positions',()=>{
  assert.match(worker,/function portfolioExposure\(positions:any\[\]\):number/);
  assert.match(worker,/function portfolioRisk\(positions:any\[\]\):number/);
  assert.match(worker,/p\.side===\"BUY\"&&p\.stop>=p\.entry/);
  assert.match(worker,/p\.side===\"SELL\"&&p\.stop<=p\.entry/);
  assert.match(worker,/const currentExposure=portfolioExposure\(s\.positions\)/);
  assert.match(worker,/const currentRisk=portfolioRisk\(s\.positions\)/);
});
