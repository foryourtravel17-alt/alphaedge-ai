'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../paper-engine.js');
test('BUY entry and exit fills are adverse',()=>{assert.equal(engine.adverseFill(100,'BUY','ENTRY',.001),100.1);assert.equal(engine.adverseFill(100,'BUY','EXIT',.001),99.9);});
test('SELL entry and exit fills are adverse',()=>{assert.equal(engine.adverseFill(100,'SELL','ENTRY',.001),99.9);assert.equal(engine.adverseFill(100,'SELL','EXIT',.001),100.1);});
test('virtual sizing equity matches server realized-only policy',()=>{
 assert.equal(engine.sizingEquity(100000,2500),102500);
 assert.equal(engine.sizingEquity(100000,-125000),0);
 assert.equal(engine.sizingEquity(0,100),0);
});
test('position sizing includes round-trip fees and slippage',()=>{const q=engine.sizeQuantity(100000,.005,100,2,.0005,.001);assert.ok(q>0);assert.ok(q<250);});
test('invalid or excessive risk inputs cannot size a trade',()=>{assert.equal(engine.sizeQuantity(100000,.05,100,2,.0005,.001),0);assert.equal(engine.sizeQuantity(-1,.005,100,2,.0005,.001),0);});
test('net P&L deducts both entry and exit fees',()=>{assert.equal(engine.netPnl('BUY',100,110,2,.001),19.58);});

test('EMA uses an SMA seed and deterministic recursive smoothing',()=>{assert.deepEqual(engine.ema([1,2,3,4],3),[null,null,2,3]);});
test('Wilder RSI handles rising, falling and flat series',()=>{assert.equal(engine.rsi(Array.from({length:16},(_,i)=>i+1),14).at(-1),100);assert.equal(engine.rsi(Array.from({length:16},(_,i)=>16-i),14).at(-1),0);assert.equal(engine.rsi(Array(16).fill(10),14).at(-1),50);});
test('Wilder ATR uses previous close for gaps',()=>{const bars=[{high:11,low:9,close:10},{high:13,low:12,close:12},{high:14,low:11,close:13}];assert.equal(engine.atr(bars,2).at(-1),3);});
test('strategy requires sufficient candles and returns stable HOLD for flat market',()=>{const bars=Array.from({length:30},(_,i)=>({time:i+1,open:100,high:101,low:99,close:100,volume:1}));assert.equal(engine.analyse(bars).side,'HOLD');assert.throws(()=>engine.analyse(bars.slice(0,20)));});

test('sequence analysis evaluates each candle after the saved checkpoint',()=>{
 const bars=Array.from({length:35},(_,i)=>({time:i+1,open:100+i,high:102+i,low:99+i,close:101+i,volume:1}));
 const series=engine.analyseSequence(bars,30);
 assert.deepEqual(series.map(x=>x.bar.time),[31,32,33,34,35]);
 assert.ok(series.every(x=>x.side==='BUY'));
});
test('first paper-engine run evaluates only the newest candle, not historical bars',()=>{
 const bars=Array.from({length:35},(_,i)=>({time:i+1,open:100+i,high:102+i,low:99+i,close:101+i,volume:1}));
 const series=engine.analyseSequence(bars,0);
 assert.equal(series.length,1);
 assert.equal(series[0].bar.time,35);
});

test('cash-only sizing never exceeds virtual equity notional',()=>{
 const qty=engine.sizeQuantity(1000,.005,1,.0001,.0005,.0005);
 assert.ok(qty>0);
 assert.ok(qty*1<=1000+1e-9);
});
test('strict numeric validation rejects null-like and malformed candles',()=>{
 assert.equal(engine.validBar({time:1,open:1,high:2,low:1,close:1.5,volume:0}),true);
 assert.equal(engine.validBar({time:'1',open:1,high:2,low:1,close:1.5,volume:0}),false);
 assert.equal(engine.validBar({time:1,open:1,high:1,low:2,close:1.5,volume:0}),false);
 assert.equal(engine.validBar({time:1,open:1,high:2,low:1,close:1.5,volume:-1}),false);
});
test('bar normalization sorts and deduplicates timestamps deterministically',()=>{
 const a={time:2,open:2,high:3,low:1,close:2,volume:4};
 const b={time:1,open:1,high:2,low:.5,close:1.5,volume:3};
 assert.deepEqual(engine.normalizeBars([a,b,a]),[b,a]);
});
test('conflicting duplicate candle timestamps are rejected independent of input order',()=>{
 const first={time:7,open:10,high:12,low:9,close:11,volume:100};
 const conflict={time:7,open:10,high:13,low:9,close:12,volume:100};
 assert.throws(()=>engine.normalizeBars([first,conflict]),/Conflicting candles share timestamp 7/);
 assert.throws(()=>engine.normalizeBars([conflict,first]),/Conflicting candles share timestamp 7/);
 assert.deepEqual(engine.normalizeBars([first,{...first}]),[first]);
});

test('fresh completed delayed provider bars are eligible only inside the maximum age window',()=>{
 const bars=Array.from({length:30},(_,i)=>({time:1000+i*3600,open:100,high:101,low:99,close:100,volume:1}));
 const closedAt=bars.at(-1).time+3600;
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:true,bars},closedAt+1,3600),true);
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:true,bars},closedAt+3600*3,3600),true);
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:true,bars},closedAt+3600*3+1,3600),false);
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:true,bars},closedAt-1,3600),false);
});
test('unverified or non-approved provider metadata is never tradeable',()=>{const bars=Array.from({length:30},(_,i)=>({time:1000+i*60,open:100,high:101,low:99,close:100,volume:1}));assert.equal(engine.isTradeableData({source:'unverified',executionEligible:false,delayed:true,bars},3000,60),false);assert.equal(engine.isTradeableData({source:'provider',delayed:true,bars},3000,60),false);assert.equal(engine.isTradeableData({source:'provider',executionEligible:false,delayed:true,bars},3000,60),false);});
test('execution eligibility rejects invalid rows instead of silently dropping them',()=>{
 const bars=Array.from({length:30},(_,i)=>({time:1000+i*60,open:100,high:101,low:99,close:100,volume:1}));
 const now=bars.at(-1).time+61;
 const invalid={...bars[10],close:NaN};
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:true,bars:[...bars.slice(0,10),invalid,...bars.slice(11)]},now,60),false);
});
test('execution eligibility rejects duplicate and out-of-order timestamps',()=>{
 const bars=Array.from({length:30},(_,i)=>({time:1000+i*60,open:100,high:101,low:99,close:100,volume:1}));
 const now=bars.at(-1).time+61;
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:true,bars:[...bars.slice(0,10),bars[9],...bars.slice(10)]},now,60),false);
 const reordered=[...bars];[reordered[12],reordered[13]]=[reordered[13],reordered[12]];
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:true,bars:reordered},now,60),false);
});
test('fallback, stale, unfinished and insufficient data are never tradeable',()=>{
 const bars=Array.from({length:30},(_,i)=>({time:1000+i*60,open:100,high:101,low:99,close:100,volume:1}));
 assert.equal(engine.isTradeableData({source:'fallback',delayed:true,bars},3000,60),false);
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:true,bars},3000,60),false);
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:true,bars:bars.slice(0,20)},3000,60),false);
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:true,bars},10000,60),false);
 assert.equal(engine.isTradeableData({source:'provider',executionEligible:true,delayed:false,bars},3000,60),false);
});
test('checkpoint coverage fails closed when a saved candle has rolled out of the available window',()=>{
 const bars=Array.from({length:30},(_,i)=>({time:1000+i*60,open:100,high:101,low:99,close:100,volume:1}));
 assert.equal(engine.checkpointCovered(bars,0),true);
 assert.equal(engine.checkpointCovered(bars,1000+29*60),true);
 assert.equal(engine.checkpointCovered(bars,1000+5*60),true);
 assert.equal(engine.checkpointCovered(bars,940),false);
 assert.equal(engine.checkpointCovered(bars,1000+30*60),false);
 assert.equal(engine.checkpointCovered(bars,NaN),false);
});

test('event keys are deterministic and isolate user, symbol and timeframe',()=>{
 const a=engine.eventKey('u1','NIFTY','1h',123,'OPEN');
 assert.equal(a,engine.eventKey('u1','NIFTY','1h',123,'OPEN'));
 assert.notEqual(a,engine.eventKey('u1','NIFTY','15m',123,'OPEN'));
 assert.notEqual(a,engine.eventKey('u2','NIFTY','1h',123,'OPEN'));
 assert.equal(engine.positionKey('NIFTY','1h'),'NIFTY:1h');
 assert.notEqual(engine.positionKey('NIFTY','1h'),engine.positionKey('NIFTY','15m'));
});

test('aggregate open risk caps new paper entries at one percent of virtual equity',()=>{
 const equity=100000,entry=100,stopDistance=2,fee=.0005,slippage=.0005;
 const first=engine.sizeQuantity(equity,.005,entry,stopDistance,fee,slippage,0,0,.01);
 const firstStop=entry-stopDistance;
 const used=engine.positionRisk(entry,firstStop,first,fee,slippage);
 assert.ok(used<=equity*.005+1e-8);
 const second=engine.sizeQuantity(equity,.005,entry,stopDistance,fee,slippage,first*entry,used,.01);
 const secondRisk=engine.positionRisk(entry,firstStop,second,fee,slippage);
 assert.ok(used+secondRisk<=equity*.01+1e-8);
 assert.equal(engine.sizeQuantity(equity,.005,entry,stopDistance,fee,slippage,0,equity*.01,.01),0);
});
test('malformed open positions poison aggregate risk instead of understating it',()=>{
 assert.equal(engine.positionRisk(NaN,9,1,.0005,.0005),Infinity);
 assert.equal(engine.sizeQuantity(1000,.005,10,1,.0005,.0005,0,Infinity,.01),0);
});
test('invalid aggregate risk inputs fail closed',()=>{
 assert.equal(engine.sizeQuantity(1000,.005,10,1,.0005,.0005,0,-1,.01),0);
 assert.equal(engine.sizeQuantity(1000,.005,10,1,.0005,.0005,0,0,.5),0);
});

test('aggregate exposure cap uses only remaining virtual equity',()=>{
 const equity=1000,price=100,stop=1;
 const first=engine.sizeQuantity(equity,.005,price,stop,.0005,.0005,0);
 assert.ok(first*price<=equity+1e-9);
 const second=engine.sizeQuantity(equity,.005,price,stop,.0005,.0005,first*price);
 assert.ok((first+second)*price<=equity+1e-7);
 assert.equal(engine.sizeQuantity(equity,.005,price,stop,.0005,.0005,equity),0);
});

test('owner-only access requires the exact designated admin identity',()=>{
 const owner={email:'foryourtravel17@gmail.com'},admin={role:'admin'},client={role:'client'},investor={role:'investor'};
 assert.equal(engine.isOwnerAccount(owner,admin,'foryourtravel17@gmail.com'),true);
 assert.equal(engine.isOwnerAccount({email:'other@example.com'},admin,'foryourtravel17@gmail.com'),false);
 assert.equal(engine.isOwnerAccount(owner,client,'foryourtravel17@gmail.com'),false);
 assert.equal(engine.isOwnerAccount(owner,investor,'foryourtravel17@gmail.com'),false);
 assert.equal(engine.isOwnerAccount({email:' ForyourTravel17@GMAIL.com '},admin,'foryourtravel17@gmail.com'),true);
});

test('synthetic fixture replay is deterministic and reports auditable risk metrics',()=>{
 const bars=Array.from({length:240},(_,i)=>{
  const close=100+i*.025+5*Math.sin(i/5)+2*Math.sin(i/17);
  const previous=i?100+(i-1)*.025+5*Math.sin((i-1)/5)+2*Math.sin((i-1)/17):close;
  return {time:1700000000+i*3600,open:previous,high:Math.max(previous,close)+1,low:Math.min(previous,close)-1,close,volume:1000+i};
 });
 const first=engine.simulateReplay(bars),second=engine.simulateReplay(bars);
 assert.deepEqual(first,second);
 assert.equal(first.mode,'synthetic_fixture_replay');
 assert.equal(first.startingCapital,1000000);
 assert.equal(first.equityCurve.length,216);
 assert.ok(Number.isFinite(first.endingEquity));
 assert.ok(Number.isFinite(first.maxDrawdownPct));
 assert.ok(first.maxDrawdownPct>=0);
 assert.ok(first.trades.every(t=>Number.isFinite(t.net)&&t.qty>0&&['BUY','SELL'].includes(t.side)));
 assert.ok(first.trades.every(t=>t.closedBar>t.openedBar));
});
test('synthetic replay rejects insufficient and malformed candle histories',()=>{
 assert.throws(()=>engine.simulateReplay(Array(24).fill({time:1,open:1,high:2,low:1,close:1.5,volume:1})));
 assert.throws(()=>engine.simulateReplay(null));
});

test('server worker has no dormant external candle fetcher while market data is unapproved',()=>{
 const fs=require('node:fs');
 const worker=fs.readFileSync(require('node:path').join(__dirname,'../supabase/functions/paper-worker/index.ts'),'utf8');
 assert.ok(worker.includes('const MARKET_DATA_APPROVED=false'));
 for(const endpoint of ['query1.finance.yahoo.com','data-api.binance.vision','api.binance.com'])assert.equal(worker.includes(endpoint),false);
 assert.ok(worker.includes('throw new Error("market_data_not_approved")'));
});

test('staged server worker is fail-closed and restricted to the designated owner account',()=>{
 const fs=require('node:fs');
 const worker=fs.readFileSync(require('node:path').join(__dirname,'../supabase/functions/paper-worker/index.ts'),'utf8');
 assert.match(worker,/const MARKET_DATA_APPROVED=false/);
 assert.match(worker,/if\(!MARKET_DATA_APPROVED\)return reply\(503/);
 assert.match(worker,/async function isDesignatedOwner\(userId:string\)/);
 assert.match(worker,/user\.email\.trim\(\)\.toLowerCase\(\)==="foryourtravel17@gmail\.com"/);
 assert.match(worker,/profile\.role!=="admin"\|\|profile\.client_id!==null\|\|a\.client_id!==null/);
 assert.doesNotMatch(worker,/\["admin","client","investor"\]\.includes\(profile\.role\)/);
});

test('intrabar ambiguity resolves to stop first for BUY when both stop and target are touched',()=>{
 const bar={time:10,open:100,high:106,low:94,close:101,volume:10};
 assert.deepEqual(engine.resolveIntrabarExit('BUY',bar,95,105),{price:95,reason:'STOP LOSS'});
});
test('intrabar ambiguity resolves to stop first for SELL when both stop and target are touched',()=>{
 const bar={time:10,open:100,high:106,low:94,close:99,volume:10};
 assert.deepEqual(engine.resolveIntrabarExit('SELL',bar,105,95),{price:105,reason:'STOP LOSS'});
});
test('intrabar resolver reports target-only touches and no-touch bars',()=>{
 const targetBar={time:11,open:100,high:106,low:99,close:104,volume:10};
 const quietBar={time:12,open:100,high:102,low:98,close:101,volume:10};
 assert.deepEqual(engine.resolveIntrabarExit('BUY',targetBar,95,105),{price:105,reason:'TARGET'});
 assert.equal(engine.resolveIntrabarExit('BUY',quietBar,95,105),null);
});
test('intrabar resolver rejects invalid stop/target ordering and malformed bars',()=>{
 const bar={time:10,open:100,high:106,low:94,close:101,volume:10};
 assert.throws(()=>engine.resolveIntrabarExit('BUY',bar,105,95),/Invalid intrabar exit inputs/);
 assert.throws(()=>engine.resolveIntrabarExit('SELL',{...bar,high:NaN},105,95),/Invalid intrabar exit inputs/);
});
test('server worker retains stop-first ordering when OHLC touches both exit levels',()=>{
 const fs=require('node:fs');
 const worker=fs.readFileSync(require('node:path').join(__dirname,'../supabase/functions/paper-worker/index.ts'),'utf8');
 assert.match(worker,/if\(b\.low<=p\.stop\)\{exit=p\.stop;reason="STOP LOSS";\}else if\(b\.high>=p\.target\)/);
 assert.match(worker,/if\(b\.high>=p\.stop\)\{exit=p\.stop;reason="STOP LOSS";\}else if\(b\.low<=p\.target\)/);
});

test('investor dashboard isolates candle and signal caches by symbol and timeframe',()=>{
 const fs=require('node:fs');
 const app=fs.readFileSync(require('node:path').join(__dirname,'../investor-demo.js'),'utf8');
 assert.match(app,/const timeframe=state\.tf/);
 assert.match(app,/const dataKey=result\.market\.symbol\+':'\+timeframe/);
 assert.match(app,/state\.bars\[dataKey\]=completed/);
 assert.match(app,/state\.bars\[state\.symbol\+':'\+state\.tf\]/);
 assert.match(app,/state\.signals\[m\.symbol\+':'\+state\.tf\]/);
 assert.match(app,/function processMarket\(symbol,bars,timeframe=state\.tf\)/);
 assert.match(app,/function openPaper\(symbol,analysis,timeframe=state\.tf\)/);
 assert.match(app,/timeframes'\)\.querySelectorAll\('button'\)\.forEach\(x=>x\.disabled=true\)/);
});

test('investor paper engine fails closed and pauses when cloud persistence fails',()=>{
 const fs=require('node:fs');
 const app=fs.readFileSync(require('node:path').join(__dirname,'../investor-demo.js'),'utf8');
 assert.match(app,/cloudSyncHealthy:false/);
 assert.match(app,/if\(!state\.data\|\|!state\.user\|\|!state\.cloudSyncHealthy\)return/);
 assert.match(app,/if\(!state\.user\|\|state\.user\.id!==userId\|\|!state\.cloudSyncHealthy\)return/);
 assert.match(app,/state\.cloudSyncHealthy=false;state\.auto=false;if\(state\.data\)state\.data\.auto=false/);
 assert.match(app,/AUTO ENGINE PAUSED/);
});

test('investor paper account saves use updated_at compare-and-swap to prevent stale-tab overwrites',()=>{
 const fs=require('node:fs');
 const app=fs.readFileSync(require('node:path').join(__dirname,'../investor-demo.js'),'utf8');
 assert.match(app,/select\('client_id,state,updated_at'\)/);
 assert.match(app,/state\.cloudUpdatedAt=data\.updated_at/);
 assert.match(app,/\.eq\('updated_at',state\.cloudUpdatedAt\)\.select\('updated_at'\)\.maybeSingle\(\)/);
 assert.match(app,/if\(!updated\)throw new Error\('Cloud account changed in another session/);
 assert.match(app,/state\.cloudUpdatedAt=updated\.updated_at/);
});


test('worker commit RPC bounds and validates every ledger event before insertion',()=>{
 const fs=require('node:fs');
 const sql=fs.readFileSync(require('node:path').join(__dirname,'../supabase/migrations/20261224054613_harden_paper_worker_ledger_events.sql'),'utf8');
 for(const rule of [
  "p_lease_seconds is null or p_lease_seconds<15 or p_lease_seconds>300",
  "p_lock_token is null or p_user_id is null",
  "pg_column_size(p_events)>524288",
  "jsonb_array_length(p_events)>200",
  "length(e->>'event_key')>256",
  "jsonb_typeof(e->'event_type') is distinct from 'string'",
  "jsonb_typeof(e->'symbol') is distinct from 'string'",
  "jsonb_typeof(e->'timeframe') is distinct from 'string'",
  "jsonb_typeof(e->'payload') is distinct from 'object'",
  "(e->>'bar_time')::numeric>9223372036854775807",
  "raise exception 'invalid_paper_event'"
 ]) assert.ok(sql.includes(rule),'missing SQL guard: '+rule);
});


test('worker lease and account commit are serialized with lock and version checks',()=>{
 const fs=require('node:fs');
 const sql=fs.readFileSync(require('node:path').join(__dirname,'../supabase/migrations/20261224054613_harden_paper_worker_ledger_events.sql'),'utf8');
 for(const rule of [
  "where id=true and (locked_until is null or locked_until<now()) returning lock_token into v_token",
  "locked_until>now() for update",
  "v_account.updated_at is distinct from p_expected_updated_at",
  "unique(user_id,event_key)",
  "on conflict(user_id,event_key) do nothing",
  "where id=true and lock_token=p_lock_token returning true"
 ]) assert.ok(sql.includes(rule),'missing concurrency/idempotency guard: '+rule);
});


test('server worker refuses to advance a checkpoint outside the fetched candle window',()=>{
 const fs=require('node:fs');
 const worker=fs.readFileSync(require('node:path').join(__dirname,'../supabase/functions/paper-worker/index.ts'),'utf8');
 assert.match(worker,/if\(last>0&&!bars\.some\(b=>b\.time===last\)\)throw new Error\("checkpoint_outside_market_window_"\+key\)/);
});

test('owner simulator reports a replay gap instead of silently skipping unavailable history',()=>{
 const fs=require('node:fs');
 const app=fs.readFileSync(require('node:path').join(__dirname,'../investor-demo.js'),'utf8');
 assert.match(app,/checkpointCovered\(completed,checkpoint\)/);
 assert.match(app,/side:'GAP',detail:'Saved candle checkpoint is outside the available fixture window; reset\/replay required'/);
});

test('portfolio aggregation rejects malformed positions and impossible stop direction',()=>{
 const validBuy={symbol:'NIFTY',tf:'1h',side:'BUY',entry:100,stop:98,qty:2};
 assert.ok(Number.isFinite(engine.portfolioOpenRisk([validBuy],.0005,.0005)));
 assert.equal(engine.portfolioOpenRisk([{...validBuy,stop:101}],.0005,.0005),Infinity);
 assert.equal(engine.portfolioOpenRisk([{...validBuy,qty:NaN}],.0005,.0005),Infinity);
 assert.equal(engine.portfolioOpenRisk([validBuy,{...validBuy,side:'SELL',stop:99}],.0005,.0005),Infinity);
 assert.equal(engine.portfolioOpenExposure([{...validBuy,qty:-1}]),Infinity);
 assert.equal(engine.portfolioOpenExposure([validBuy]),200);
});
test('malformed saved positions force both risk and cash sizing to zero',()=>{
 const equity=10000,entry=100,stopDistance=2;
 const risk=engine.portfolioOpenRisk([{symbol:'BTCUSDT',tf:'1h',side:'BUY',entry,stop:entry+stopDistance,qty:1}],.0005,.0005);
 const exposure=engine.portfolioOpenExposure([{symbol:'BTCUSDT',tf:'1h',side:'BUY',entry,stop:entry+stopDistance,qty:1}]);
 assert.equal(engine.sizeQuantity(equity,.005,entry,stopDistance,.0005,.0005,exposure,risk,.01),0);
});


test('browser and worker prevent ambiguous same-candle re-entry after an exit',()=>{
 const fs=require('node:fs');
 const app=fs.readFileSync(require('node:path').join(__dirname,'../investor-demo.js'),'utf8');
 const worker=fs.readFileSync(require('node:path').join(__dirname,'../supabase/functions/paper-worker/index.ts'),'utf8');
 assert.match(app,/let closedThisBar=false/);
 assert.match(app,/if\(!closedThisBar&&state\.auto&&analysis\.side!=='HOLD'\)openPaper/);
 assert.match(worker,/let closedThisBar=false/);
 assert.match(worker,/if\(!closedThisBar&&s\.auto!==false&&a\.side!=="HOLD"/);
});

test('synthetic replay waits until the next candle after an exit before re-entry',()=>{
 const bars=Array.from({length:34},(_,i)=>{
  const close=100+i,open=i?99+i:100;
  const bar={time:1701000000+i*3600,open,high:close+1,low:close-1,close,volume:100};
  if(i===25||i===27)bar.low=close-10;
  return bar;
 });
 const replay=engine.simulateReplay(bars);
 assert.ok(replay.trades.length>=2,'fixture should produce two stop events');
 assert.equal(replay.trades[0].closedBar,bars[25].time);
 assert.equal(replay.trades[1].openedBar,bars[26].time);
 assert.equal(replay.trades[1].closedBar,bars[27].time);
});


test('synthetic replay rejects malformed, duplicate, and out-of-order histories without silently repairing them',()=>{
 const bars=Array.from({length:30},(_,i)=>({time:1702000000+i*60,open:100,high:102,low:98,close:101,volume:10}));
 const malformed=bars.map(x=>({...x}));malformed[12]={...malformed[12],close:NaN};
 assert.throws(()=>engine.simulateReplay(malformed),/Invalid execution candle/);
 const duplicate=bars.map(x=>({...x}));duplicate[12]={...duplicate[12],time:duplicate[11].time};
 assert.throws(()=>engine.simulateReplay(duplicate),/unique and strictly chronological/);
 const reordered=bars.map(x=>({...x}));[reordered[12],reordered[13]]=[reordered[13],reordered[12]];
 assert.throws(()=>engine.simulateReplay(reordered),/unique and strictly chronological/);
});

test('ATR rejects malformed ranges and non-positive OHLC inputs directly',()=>{
 const valid=Array.from({length:16},(_,i)=>({high:102+i,low:99+i,close:100+i}));
 assert.ok(Number.isFinite(engine.atr(valid,14).at(-1)));
 assert.throws(()=>engine.atr(valid.map((b,i)=>i===7?{...b,high:b.low-1}:b),14),/Invalid ATR candle/);
 assert.throws(()=>engine.atr(valid.map((b,i)=>i===4?{...b,close:0}:b),14),/Invalid ATR candle/);
 assert.throws(()=>engine.atr(valid.slice(0,14),14),/Invalid ATR input/);
 assert.throws(()=>engine.atr(valid,0),/Invalid ATR input/);
});

test('position sizing rejects ATR stop distances that would place a stop or target at a non-positive price',()=>{
 assert.equal(engine.sizeQuantity(1000,.005,100,50,.0005,.0005),0);
 assert.equal(engine.sizeQuantity(1000,.005,100,50.1,.0005,.0005),0);
 assert.ok(engine.sizeQuantity(1000,.005,100,49.9,.0005,.0005)>0);
});

test('server worker suppresses entries when ATR distance is not smaller than slipped entry price',()=>{
 const fs=require('node:fs');
 const worker=fs.readFileSync(require('node:path').join(__dirname,'../supabase/functions/paper-worker/index.ts'),'utf8');
 assert.match(worker,/const qty=distance<entry\?Math\.max\(0,Math\.min\(riskQty,cashQty\)\):0/);
});
