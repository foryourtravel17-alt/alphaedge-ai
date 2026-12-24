// FILE: investor-demo.js
(() => {
'use strict';
const SUPABASE_URL='https://qyeugkptuslyygadwiho.supabase.co';
const SUPABASE_KEY='sb_publishable_PlWFllLeUDKH6xjdCoJnWg_u5lAF4VC';
const supabase=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);
const markets=[
 {symbol:'NIFTY',name:'NIFTY 50',venue:'NSE'},
 {symbol:'BANKNIFTY',name:'BANK NIFTY',venue:'NSE'},
 {symbol:'BTCUSDT',name:'BTC / USDT',venue:'CRYPTO'},
 {symbol:'ETHUSDT',name:'ETH / USDT',venue:'CRYPTO'}
];
const OWNER_EMAIL='foryourtravel17@gmail.com',START=1000000,RISK=.005,FEE=.0005,SLIPPAGE=.0005,MAX_OPEN=3,TF_SECONDS={'15m':900,'1h':3600,'1d':86400};
const state={user:null,profile:null,client:null,accountKey:'',data:null,auto:true,symbol:'NIFTY',tf:'1h',bars:{},signals:{},busy:false,timer:null,persistQueue:Promise.resolve(),saveSeq:0,cloudSyncHealthy:false,cloudUpdatedAt:null,replayBusy:false};
const fmt=(v,d=2)=>Number(v||0).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=v=>'₹'+fmt(v,2);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stamp=t=>new Date(Number(t)*1000).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
function freshData(){return {mode:'owner_synthetic_replay',startingCapital:START,realized:0,positions:[],history:[],lastBar:{},auto:true,updatedAt:null};}
function normalizeData(value){
 if(!value||typeof value!=='object'||!Array.isArray(value.positions)||!Array.isArray(value.history))throw new Error('Saved paper account data is invalid. Contact the administrator.');
 const data={...freshData(),...value,mode:'owner_synthetic_replay'};
 if(!data.lastBar||typeof data.lastBar!=='object'||Array.isArray(data.lastBar))data.lastBar={};
 data.positions=data.positions.map(p=>p&&typeof p==='object'?{...p,tf:p.tf||'1h'}:p);
 if(data.positions.length>MAX_OPEN||data.history.length>100)throw new Error('Saved paper account exceeds supported limits.');
 return data;
}
function loadLocalData(){try{const raw=localStorage.getItem(state.accountKey);return raw?normalizeData(JSON.parse(raw)):freshData();}catch(e){if(e instanceof SyntaxError)return freshData();throw e;}}
async function loadData(){
 const {data,error}=await supabase.from('ae_paper_accounts').select('client_id,state,updated_at').eq('user_id',state.user.id).maybeSingle();
 if(error)throw new Error('Could not load your cloud paper account: '+error.message);
 if(data){
  if(data.client_id!==null)throw new Error('Owner paper account must not be linked to a client profile.');
  state.cloudUpdatedAt=data.updated_at;
  return normalizeData(data.state);
 }
 const initial=loadLocalData();
 const {data:created,error:saveError}=await supabase.from('ae_paper_accounts').upsert({user_id:state.user.id,client_id:null,state:initial,updated_at:new Date().toISOString()},{onConflict:'user_id'}).select('updated_at').single();
 if(saveError)throw new Error('Could not initialize your cloud paper account: '+saveError.message);
 state.cloudUpdatedAt=created.updated_at;
 return initial;
}
function setSyncStatus(value){const el=$('syncStatus');if(el)el.textContent=value;}
function saveData(){
 if(!state.data||!state.user||!state.cloudSyncHealthy)return;
 state.data.auto=state.auto;
 const userId=state.user.id,snapshot=JSON.parse(JSON.stringify(state.data)),seq=++state.saveSeq;
 try{localStorage.setItem(state.accountKey,JSON.stringify(snapshot));}catch(_){setStatus('LOCAL CACHE FULL · CLOUD SYNC CONTINUES');}
 setSyncStatus('CLOUD SYNCING');
 state.persistQueue=state.persistQueue.then(async()=>{
  if(!state.user||state.user.id!==userId||!state.cloudSyncHealthy)return;
  const {data:updated,error}=await supabase.from('ae_paper_accounts').update({state:snapshot,updated_at:new Date().toISOString()}).eq('user_id',userId).eq('updated_at',state.cloudUpdatedAt).select('updated_at').maybeSingle();
  if(error)throw error;
  if(!updated)throw new Error('Cloud account changed in another session. Reload before continuing.');
  state.cloudUpdatedAt=updated.updated_at;
  if(seq===state.saveSeq)setSyncStatus('CLOUD SYNCED');
 }).catch(error=>{state.cloudSyncHealthy=false;state.auto=false;if(state.data)state.data.auto=false;if(seq===state.saveSeq){setSyncStatus('CLOUD SYNC FAILED · ENGINE PAUSED');setStatus('PAPER SAVE FAILED · AUTO ENGINE PAUSED · '+(error.message||'Retry required'));if(state.user)renderEngine();}});
}
function setStatus(text){$('dataStatus').textContent=text;}
function showLogin(error=''){ $('loginView').classList.remove('hidden');$('terminalView').classList.add('hidden');$('logoutBtn').classList.add('hidden');$('loginError').textContent=error; }
function showTerminal(){ $('loginView').classList.add('hidden');$('terminalView').classList.remove('hidden');$('logoutBtn').classList.remove('hidden'); }
async function validateAccess(user){
 const {data:profile,error:pErr}=await supabase.from('ae_profiles').select('role').eq('user_id',user.id).maybeSingle();
 if(pErr)throw new Error('Could not verify AlphaEdge owner access. Please retry.');
 if(!window.AlphaEdgePaperEngine.isOwnerAccount(user,profile,OWNER_EMAIL))throw new Error('Private simulator access is restricted to the designated AlphaEdge owner admin account.');
 return {profile,client:null};
}
async function enter(user){
 const access=await validateAccess(user);
 state.user=user;state.profile=access.profile;state.client=access.client;
 state.accountKey='alphaedge-paper-v1:'+user.id;
 state.data=await loadData();state.cloudSyncHealthy=true;state.auto=state.data.auto!==false;
 $('welcomeText').textContent=(access.client?.name||user.email||'AlphaEdge administrator')+' · authenticated paper account';
 showTerminal();renderAll();await refreshAll();
 if(state.timer)clearInterval(state.timer);
 state.timer=setInterval(()=>{if(state.auto&&!state.busy)refreshAll();},60000);
}
async function login(event){
 event.preventDefault();$('loginBtn').disabled=true;$('loginError').textContent='';
 try{const {data,error}=await supabase.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)throw error;await enter(data.user);}
 catch(e){await supabase.auth.signOut();showLogin(e.message||'Sign in failed. Check your credentials and try again.');}
 finally{$('loginBtn').disabled=false;}
}
async function requestPasswordReset(){
 const email=$('email').value.trim();
 if(!email){$('loginError').textContent='Enter your email address first.';return;}
 $('loginError').textContent='Sending secure password-reset email…';
 const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/investor-demo.html'});
 $('loginError').textContent=error?('Could not send reset email: '+error.message):'Password-reset link sent. Check your inbox and spam folder.';
}
async function saveRecoveredPassword(){
 const password=$('newPassword').value;
 if(!password||password.length<8){$('recoveryError').textContent='Use at least 8 characters.';return;}
 const {error}=await supabase.auth.updateUser({password});
 if(error){$('recoveryError').textContent=error.message;return;}
 $('recoveryPanel').classList.add('hidden');$('recoveryError').textContent='Password updated. Sign in with your new password.';await supabase.auth.signOut();showLogin('Password updated. Sign in with your new password.');
}
async function logout(){if(state.timer)clearInterval(state.timer);state.timer=null;try{await state.persistQueue;}catch(_){}await supabase.auth.signOut();state.user=null;state.data=null;state.cloudSyncHealthy=false;state.cloudUpdatedAt=null;state.persistQueue=Promise.resolve();showLogin();}
function ema(values,period){return window.AlphaEdgePaperEngine.ema(values,period);}
function analyse(bars){return window.AlphaEdgePaperEngine.analyse(bars);}
async function fetchBars(symbol,tf){
 // Owner-only simulator: read committed synthetic fixtures directly. Never call /api/bars or an external market-data provider.
 const r=await fetch('/data/bars/'+symbol.toLowerCase()+'.json',{cache:'no-store'});
 if(!r.ok)throw Error('Local illustrative fixture unavailable');
 const j=await r.json(),bars=j?.timeframes?.[tf];
 if(!Array.isArray(bars)||bars.length<25||!String(j.notice||'').includes('ILLUSTRATIVE'))throw Error('No valid synthetic fixture for this market/timeframe');
 return {bars,source:'illustrative',simulationEligible:true};
}
function openPaper(symbol,analysis,timeframe=state.tf){
 if(state.data.positions.length>=MAX_OPEN)return;
 const existing=state.data.positions.some(p=>p.symbol===symbol&&p.tf===timeframe);if(existing)return;
 const reference=analysis.price,stopDistance=Math.max(analysis.atr*1.5,reference*.002);
 const entry=window.AlphaEdgePaperEngine.adverseFill(reference,analysis.side,'ENTRY',SLIPPAGE);
 // Match the server worker: size from realized virtual equity only; unrealized P&L is display-only.
 const equity=window.AlphaEdgePaperEngine.sizingEquity(state.data.startingCapital,state.data.realized);
 const exposure=window.AlphaEdgePaperEngine.portfolioOpenExposure(state.data.positions);
 const openRisk=window.AlphaEdgePaperEngine.portfolioOpenRisk(state.data.positions,FEE,SLIPPAGE);
 const qty=window.AlphaEdgePaperEngine.sizeQuantity(equity,RISK,entry,stopDistance,FEE,SLIPPAGE,exposure,openRisk,.01);
 const side=analysis.side,stop=side==='BUY'?entry-stopDistance:entry+stopDistance,target=side==='BUY'?entry+stopDistance*2:entry-stopDistance*2;
 const riskCash=equity*RISK;
 if(!Number.isFinite(qty)||qty<=0)return;
 const position={id:crypto.randomUUID(),symbol,tf:timeframe,side,entry,mark:entry,stop,target,qty,openedAt:Date.now(),openedBar:Number(analysis.bar.time),entryFee:entry*qty*FEE,riskCash};
 state.data.positions.push(position);state.data.lastBar[symbol+':'+timeframe]=Number(analysis.bar.time);saveData();
}
function closePaper(position,exit,reason,barTime){
 const fill=window.AlphaEdgePaperEngine.adverseFill(exit,position.side,'EXIT',SLIPPAGE);
 const net=window.AlphaEdgePaperEngine.netPnl(position.side,position.entry,fill,position.qty,FEE);
 state.data.realized+=net;
 state.data.history.unshift({id:position.id,symbol:position.symbol,side:position.side,entry:position.entry,exit:fill,net,reason,openedAt:position.openedAt,closedAt:Date.now(),barTime});
 state.data.history=state.data.history.slice(0,100);
 state.data.positions=state.data.positions.filter(p=>p.id!==position.id);
}
function processMarket(symbol,bars,timeframe=state.tf){
 const barKey=symbol+':'+timeframe,checkpoint=Number(state.data.lastBar[barKey]||0);
 // First run replays the synthetic fixture from its first candle; later runs process only unseen candles.
 const lastProcessed=checkpoint||Number(bars[0]?.time||0);
 const sequence=window.AlphaEdgePaperEngine.analyseSequence(bars,lastProcessed);
 for(const analysis of sequence){
  const bar=analysis.bar,barTime=Number(bar.time);let closedThisBar=false;
  for(const p of [...state.data.positions].filter(x=>x.symbol===symbol&&x.tf===timeframe)){
   p.mark=analysis.price;
   if(barTime<=p.openedBar)continue;
   let exit=null,reason='';
   if(p.side==='BUY'){if(Number(bar.low)<=p.stop){exit=p.stop;reason='STOP LOSS';}else if(Number(bar.high)>=p.target){exit=p.target;reason='TARGET';}}
   else{if(Number(bar.high)>=p.stop){exit=p.stop;reason='STOP LOSS';}else if(Number(bar.low)<=p.target){exit=p.target;reason='TARGET';}}
   if(exit!==null){closePaper(p,exit,reason,barTime);closedThisBar=true;}
  }
  // An OHLC candle cannot establish whether an exit happened before a same-close re-entry.
  // Require a later candle before reopening this symbol/timeframe.
  if(!closedThisBar&&state.auto&&analysis.side!=='HOLD')openPaper(symbol,analysis,timeframe);
  state.data.lastBar[barKey]=barTime;
 }
 const latest=bars[bars.length-1];
 for(const p of state.data.positions.filter(x=>x.symbol===symbol&&x.tf===timeframe))p.mark=Number(latest.close);
}
async function refreshAll(){
 if(state.busy||!state.user)return;state.busy=true;$('refreshBtn').disabled=true;
 try{
  const timeframe=state.tf;
  $('timeframes').querySelectorAll('button').forEach(x=>x.disabled=true);
  const results=await Promise.all(markets.map(async m=>{try{const result=await fetchBars(m.symbol,timeframe);return {market:m,...result};}catch(e){return {market:m,error:e.message};}}));
  let illustrative=0,failed=0;
  for(const result of results){
   const dataKey=result.market.symbol+':'+timeframe,signalKey=dataKey;
   if(result.error){failed++;delete state.bars[dataKey];state.signals[signalKey]={side:'UNAVAILABLE',detail:result.error};continue;}
   if(result.source==='illustrative')illustrative++;
   const valid=result.bars.filter(b=>{const v=['time','open','high','low','close','volume'].every(k=>Number.isFinite(Number(b[k]))),o=Number(b.open),h=Number(b.high),l=Number(b.low),c=Number(b.close),t=Number(b.time);return v&&t>0&&o>0&&h>=Math.max(o,c,l)&&l<=Math.min(o,c,h)&&l>0;}).map(b=>({...b,time:Number(b.time),open:Number(b.open),high:Number(b.high),low:Number(b.low),close:Number(b.close),volume:Number(b.volume)}));
   // Synthetic fixture time is a deterministic replay sequence, not wall-clock market time.
   const completed=[...new Map((result.source==='illustrative'?valid:valid.filter(b=>b.time+TF_SECONDS[timeframe]<=Math.floor(Date.now()/1000))).sort((a,b)=>a.time-b.time).map(b=>[b.time,b])).values()];
   if(completed.length<25){failed++;delete state.bars[dataKey];state.signals[signalKey]={side:'UNAVAILABLE',detail:'Insufficient completed candles'};continue;}
   state.bars[dataKey]=completed;const analysis=analyse(completed);const checkpoint=Number(state.data.lastBar[dataKey]||0);if(checkpoint&&!window.AlphaEdgePaperEngine.checkpointCovered(completed,checkpoint)){state.signals[signalKey]={...analysis,side:'GAP',detail:'Saved candle checkpoint is outside the available fixture window; reset/replay required',source:'ILLUSTRATIVE'};continue;}const ageSeconds=Math.floor(Date.now()/1000)-(Number(analysis.bar.time)+TF_SECONDS[timeframe]);const stale=result.source!=='illustrative'&&ageSeconds>TF_SECONDS[timeframe]*3;state.signals[signalKey]={...analysis,side:stale?'STALE':analysis.side,detail:result.source==='illustrative'?'Local synthetic replay · external data disabled':(stale?'Last completed candle is too old':'Data not approved for simulation'),source:result.source==='illustrative'?'ILLUSTRATIVE':'UNAPPROVED'};if(result.source==='illustrative'&&result.simulationEligible===true)processMarket(result.market.symbol,completed,timeframe);
  }
  state.data.updatedAt=Date.now();saveData();
  setStatus('SYNTHETIC · LOCAL FIXTURES ONLY'+(illustrative?' · '+illustrative+' MARKETS':'')+(failed?' · PARTIAL DATA':''));
  renderAll();
 }catch(e){setStatus('DATA UPDATE FAILED · '+e.message);}
 finally{state.busy=false;$('refreshBtn').disabled=false;$('timeframes').querySelectorAll('button').forEach(x=>x.disabled=false);}
}
function unrealized(){return state.data.positions.reduce((sum,p)=>{const mark=Number(p.mark||p.entry);const fill=window.AlphaEdgePaperEngine.adverseFill(mark,p.side,'EXIT',SLIPPAGE);return sum+window.AlphaEdgePaperEngine.netPnl(p.side,p.entry,fill,p.qty,FEE);},0);}
function renderAnalytics(){
 const closed=state.data.history,wins=closed.filter(t=>Number(t.net)>0),losses=closed.filter(t=>Number(t.net)<0);
 const avg=a=>a.length?a.reduce((s,t)=>s+Number(t.net),0)/a.length:0;
 const grossWin=wins.reduce((s,t)=>s+Number(t.net),0),grossLoss=Math.abs(losses.reduce((s,t)=>s+Number(t.net),0));
 const risk=state.data.positions.reduce((s,p)=>s+Math.abs(Number(p.entry)-Number(p.stop))*Number(p.qty),0);
 const exposure=state.data.positions.reduce((s,p)=>s+Number(p.entry)*Number(p.qty),0);
 const equity=state.data.startingCapital+state.data.realized+unrealized();
 $('analyticsTrades').textContent=String(closed.length);
 $('analyticsWinLoss').textContent=wins.length+' wins · '+losses.length+' losses';
 $('analyticsAvgWin').textContent=money(avg(wins));$('analyticsAvgLoss').textContent=money(avg(losses));
 $('analyticsProfitFactor').textContent=grossLoss?(grossWin/grossLoss).toFixed(2):grossWin?'∞':'—';
 $('analyticsOpenRisk').textContent=money(risk);
 $('analyticsRiskPct').textContent=(equity>0?risk/equity*100:0).toFixed(2)+'% of simulated equity';
 $('analyticsExposure').textContent=money(exposure);
 $('analyticsUpdated').textContent='Updated '+(state.data.updatedAt?new Date(state.data.updatedAt).toLocaleString('en-IN'):'when market data refreshes');
}
function filteredHistory(){
 const market=$('historyMarket')?.value||'ALL',result=$('historyResult')?.value||'ALL';
 return state.data.history.filter(t=>(market==='ALL'||t.symbol===market)&&(result==='ALL'||(result==='WIN'?Number(t.net)>0:Number(t.net)<0)));
}
function csvCell(v){return '"'+String(v??'').replace(/"/g,'""')+'"';}
function exportHistoryCsv(){
 const rows=[['Closed at','Market','Side','Entry','Exit','Net P&L INR','Exit reason','Opened at'],...filteredHistory().map(t=>[new Date(t.closedAt).toISOString(),t.symbol,t.side,t.entry,t.exit,t.net,t.reason,new Date(t.openedAt).toISOString()])];
 const csv=rows.map(r=>r.map(csvCell).join(',')).join('\r\n');
 const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='alphaedge-paper-trade-history.csv';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
function downloadAccountBackup(){
 if(!state.data||!state.user)return;
 const payload={schema:'alphaedge-owner-paper-backup-v1',exportedAt:new Date().toISOString(),mode:'owner_synthetic_replay',account:state.data};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='alphaedge-owner-paper-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
async function resetAndReplay(){
 if(!state.user||!window.AlphaEdgePaperEngine.isOwnerAccount(state.user,state.profile,OWNER_EMAIL))throw new Error('Owner authentication is required for reset.');
 const ok=window.confirm('This will download a backup, clear the saved synthetic paper positions/history, and replay every market on the currently selected timeframe. It does not affect real funds or broker accounts. Continue?');
 if(!ok)return;
 downloadAccountBackup();
 state.data=freshData();state.auto=true;
 saveData();renderAll();
 setStatus('SYNTHETIC ACCOUNT RESET · REPLAYING FIXTURE HISTORY');
 await refreshAll();
}
function renderReplayResult(result){
 $('replayTrades').textContent=String(result.closedTrades);
 $('replayWinLoss').textContent=result.wins+' wins · '+result.losses+' losses · '+result.winRatePct.toFixed(1)+'% synthetic win ratio';
 $('replayEquity').textContent=money(result.endingEquity);
 $('replayPnl').textContent=(result.realizedPnl>=0?'+':'')+money(result.realizedPnl);
 $('replayPnl').className=result.realizedPnl>=0?'ae-positive':'ae-negative';
 $('replayDrawdown').textContent=result.maxDrawdownPct.toFixed(2)+'%';
 const audit=result.trades.slice(-30),offset=result.trades.length-audit.length;
 const rows=audit.reverse().map((t,i)=>'<tr><td>TRADE #'+(offset+audit.length-i)+'</td><td class="'+(t.side==='BUY'?'ae-positive':'ae-negative')+'">'+t.side+'</td><td>'+fmt(t.entry,2)+'</td><td>'+fmt(t.exit,2)+'</td><td>'+safe(t.reason)+'</td><td class="'+(t.net>=0?'ae-positive':'ae-negative')+'">'+(t.net>=0?'+':'')+money(t.net)+'</td></tr>').join('');
 $('replayAuditBody').innerHTML=rows||'<tr><td colspan="6" class="ae-empty">No closed trade in this synthetic fixture sequence. An open simulated position, if any, is not counted as closed.</td></tr>';
 $('replayStatus').textContent='COMPLETE · ACCOUNT NOT MODIFIED';
}
async function runReplayLab(){
 if(state.replayBusy)return;
 state.replayBusy=true;$('runReplayBtn').disabled=true;$('replayStatus').textContent='RUNNING SYNTHETIC REPLAY…';
 try{
  const symbol=$('replayMarket').value,tf=$('replayTimeframe').value;
  const r=await fetch('/data/bars/'+symbol.toLowerCase()+'.json',{cache:'no-store'});
  if(!r.ok)throw new Error('Synthetic fixture unavailable');
  const payload=await r.json(),bars=payload?.timeframes?.[tf];
  if(!Array.isArray(bars)||!String(payload.notice||'').includes('ILLUSTRATIVE'))throw new Error('Fixture metadata or timeframe is invalid');
  const result=window.AlphaEdgePaperEngine.simulateReplay(bars);
  renderReplayResult(result);
 }catch(e){$('replayStatus').textContent='REPLAY FAILED · '+e.message;}
 finally{state.replayBusy=false;$('runReplayBtn').disabled=false;}
}
function renderMetrics(){
 const u=unrealized(),net=state.data.realized+u,equity=state.data.startingCapital+net,closed=state.data.history;
 $('startingCapital').textContent=money(state.data.startingCapital);$('equity').textContent=money(equity);$('realizedPnl').textContent=money(state.data.realized);$('openCount').textContent=String(state.data.positions.length);$('equityChange').textContent=(net>=0?'+':'')+money(net)+' net P&L';$('equityChange').className=net>=0?'ae-positive':'ae-negative';
 const wins=closed.filter(t=>t.net>0).length;$('winRate').textContent=(closed.length?Math.round(wins/closed.length*100):0)+'% win rate · '+closed.length+' closed';
 $('positionCount').textContent=state.data.positions.length+' OPEN';$('tradeCount').textContent=closed.length+' CLOSED';
}
function renderSignals(){
 $('signalList').innerHTML=markets.map(m=>{const s=state.signals[m.symbol+':'+state.tf];const side=s?.side||'WAIT';const cls=side==='BUY'?'buy':side==='SELL'?'sell':'hold';const sub=s?(s.detail||('RSI '+fmt(s.rsi,1)+' · '+(s.source||'—').toUpperCase())):'Waiting for market bars';return '<div class="ae-signal"><span><b>'+safe(m.name)+'</b><small>'+safe(m.venue)+' · '+safe(sub)+'</small></span><strong class="'+cls+'">'+safe(side)+'</strong></div>';}).join('');
}
function renderPositions(){
 const rows=state.data.positions.map(p=>{const mark=Number(p.mark||p.entry),fill=window.AlphaEdgePaperEngine.adverseFill(mark,p.side,'EXIT',SLIPPAGE),pnl=window.AlphaEdgePaperEngine.netPnl(p.side,p.entry,fill,p.qty,FEE);return '<tr><td>'+safe(p.symbol)+'</td><td>'+safe(p.tf||'1h')+'</td><td class="'+(p.side==='BUY'?'ae-positive':'ae-negative')+'">'+p.side+'</td><td>'+fmt(p.entry,2)+'</td><td>'+fmt(mark,2)+'</td><td>'+fmt(p.stop,2)+' / '+fmt(p.target,2)+'</td><td class="'+(pnl>=0?'ae-positive':'ae-negative')+'">'+(pnl>=0?'+':'')+money(pnl)+'</td></tr>';}).join('');
 $('positionsBody').innerHTML=rows||'<tr><td colspan="7" class="ae-empty">No open paper positions.</td></tr>';
}
function renderHistory(){
 const rows=filteredHistory().slice(0,100).map(t=>'<tr><td>'+stamp(t.closedAt/1000)+'</td><td>'+safe(t.symbol)+'</td><td class="'+(t.side==='BUY'?'ae-positive':'ae-negative')+'">'+t.side+'</td><td>'+fmt(t.entry,2)+' → '+fmt(t.exit,2)+'</td><td>'+safe(t.reason)+'</td><td class="'+(t.net>=0?'ae-positive':'ae-negative')+'">'+(t.net>=0?'+':'')+money(t.net)+'</td></tr>').join('');
 $('historyBody').innerHTML=rows||'<tr><td colspan="6" class="ae-empty">No closed paper trades yet.</td></tr>';
}
function renderChart(){
 const canvas=$('priceChart'),bars=state.bars[state.symbol+':'+state.tf]||[];if(!canvas)return;
 if(!bars.length){const empty=canvas.getContext('2d');empty.clearRect(0,0,canvas.width,canvas.height);$('lastPrice').textContent='— · '+state.symbol;$('barTime').textContent='No fixture available · '+state.tf;$('chartTitle').textContent=markets.find(m=>m.symbol===state.symbol)?.name||state.symbol;$('chartBadge').textContent='UNAVAILABLE · NO TIMEFRAME DATA';return;}
 const box=canvas.getBoundingClientRect();if(box.width<20||box.height<20)return;
 const d=Math.min(window.devicePixelRatio||1,2),w=box.width,h=box.height;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
 const ctx=canvas.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
 const slice=bars.slice(-80),hi=Math.max(...slice.map(b=>b.high)),lo=Math.min(...slice.map(b=>b.low)),span=Math.max(hi-lo,Math.abs(hi)*.001,.00001);
 const left=64,right=12,top=12,bottom=h-25,step=(w-left-right)/slice.length,x=i=>left+step*(i+.5),y=v=>top+(hi-v)/span*(bottom-top),cw=Math.max(2,Math.min(8,step*.58));
 ctx.font='10px ui-monospace,monospace';ctx.textAlign='right';ctx.fillStyle='#8a8a95';
 for(let i=0;i<=4;i++){const value=hi-span*i/4,yy=y(value);ctx.strokeStyle='#26262c';ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(w-right,yy);ctx.stroke();ctx.fillText(fmt(value),left-7,yy+3);}
 slice.forEach((b,i)=>{const up=b.close>=b.open,col=up?'#34d399':'#f87171',xx=x(i);ctx.strokeStyle=col;ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(xx,y(b.high));ctx.lineTo(xx,y(b.low));ctx.stroke();ctx.fillRect(xx-cw/2,Math.min(y(b.open),y(b.close)),cw,Math.max(1,Math.abs(y(b.open)-y(b.close))));});
 const closes=slice.map(b=>b.close),fast=ema(closes,9),slow=ema(closes,21);
 for(const [values,color] of [[fast,'#e9e9ee'],[slow,'#8a8a95']]){ctx.beginPath();values.forEach((v,i)=>i?ctx.lineTo(x(i),y(v)):ctx.moveTo(x(i),y(v)));ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();}
 ctx.fillStyle='#8a8a95';ctx.textAlign='left';ctx.fillText(stamp(slice[0].time),left,h-7);ctx.textAlign='right';ctx.fillText(stamp(slice.at(-1).time),w-right,h-7);
 const last=slice.at(-1);$('lastPrice').textContent=fmt(last.close,2)+' · '+state.symbol;$('barTime').textContent='Bar time '+stamp(last.time)+' · '+state.tf;
 $('chartTitle').textContent=markets.find(m=>m.symbol===state.symbol)?.name||state.symbol;
 $('chartBadge').textContent='DELAYED · ILLUSTRATIVE · '+String(state.signals[state.symbol+':'+state.tf]?.source||'WAITING').toUpperCase();
}
function renderEngine(){
 $('engineState').textContent='AUTO PAPER: '+(state.auto?'ON':'PAUSED');$('engineState').classList.toggle('ae-flag-muted',!state.auto);$('autoToggle').textContent=state.auto?'PAUSE ENGINE':'RESUME ENGINE';
}
function renderAll(){if(!state.data)return;renderMetrics();renderAnalytics();renderSignals();renderPositions();renderHistory();renderEngine();renderChart();}
function bind(){
 $('loginForm').addEventListener('submit',login);$('logoutBtn').addEventListener('click',logout);
 $('resetPasswordBtn').addEventListener('click',requestPasswordReset);
 $('saveNewPasswordBtn').addEventListener('click',saveRecoveredPassword);
 $('exportCsvBtn').addEventListener('click',exportHistoryCsv);
 $('backupAccountBtn').addEventListener('click',downloadAccountBackup);
 $('resetReplayBtn').addEventListener('click',()=>resetAndReplay().catch(e=>setStatus('RESET FAILED · '+e.message)));
 $('runReplayBtn').addEventListener('click',runReplayLab);
 $('historyMarket').addEventListener('change',renderHistory);
 $('historyResult').addEventListener('change',renderHistory);
 $('refreshBtn').addEventListener('click',refreshAll);
 $('autoToggle').addEventListener('click',()=>{state.auto=!state.auto;renderEngine();saveData();});
 $('marketSelect').addEventListener('change',e=>{state.symbol=e.target.value;renderChart();});
 $('timeframes').addEventListener('click',e=>{const b=e.target.closest('[data-tf]');if(!b)return;state.tf=b.dataset.tf;$('timeframes').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));refreshAll();});
 window.addEventListener('resize',renderChart,{passive:true});
}
async function boot(){
 bind();const {data,error}=await supabase.auth.getSession();if(error){showLogin('Authentication service is temporarily unavailable.');return;}
 if(data.session?.user){try{await enter(data.session.user);}catch(e){await supabase.auth.signOut();showLogin(e.message);}}
 supabase.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY'){$('recoveryPanel').classList.remove('hidden');$('loginError').textContent='';}if(event==='SIGNED_OUT'){state.user=null;state.data=null;showLogin();}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
