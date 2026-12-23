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
const START=1000000,RISK=.005,FEE=.0005,SLIPPAGE=.0005,MAX_OPEN=3,TF_SECONDS={'15m':900,'1h':3600,'1d':86400};
const state={user:null,profile:null,client:null,accountKey:'',data:null,auto:true,symbol:'NIFTY',tf:'1h',bars:{},signals:{},busy:false,timer:null,persistQueue:Promise.resolve(),saveSeq:0};
const fmt=(v,d=2)=>Number(v||0).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=v=>'₹'+fmt(v,2);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stamp=t=>new Date(Number(t)*1000).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
function freshData(){return {startingCapital:START,realized:0,positions:[],history:[],lastBar:{},auto:true,updatedAt:null};}
function normalizeData(value){
 if(!value||typeof value!=='object'||!Array.isArray(value.positions)||!Array.isArray(value.history))throw new Error('Saved paper account data is invalid. Contact the administrator.');
 const data={...freshData(),...value};
 if(!data.lastBar||typeof data.lastBar!=='object'||Array.isArray(data.lastBar))data.lastBar={};
 data.positions=data.positions.map(p=>p&&typeof p==='object'?{...p,tf:p.tf||'1h'}:p);
 if(data.positions.length>MAX_OPEN||data.history.length>100)throw new Error('Saved paper account exceeds supported limits.');
 return data;
}
function loadLocalData(){try{const raw=localStorage.getItem(state.accountKey);return raw?normalizeData(JSON.parse(raw)):freshData();}catch(e){if(e instanceof SyntaxError)return freshData();throw e;}}
async function loadData(){
 const {data,error}=await supabase.from('ae_paper_accounts').select('client_id,state').eq('user_id',state.user.id).maybeSingle();
 if(error)throw new Error('Could not load your cloud paper account: '+error.message);
 if(data){
  if((state.client?.id||null)!==(data.client_id||null))throw new Error('Your cloud paper account is linked to a different investor profile. Contact the administrator.');
  return normalizeData(data.state);
 }
 const initial=loadLocalData();
 const {error:saveError}=await supabase.from('ae_paper_accounts').upsert({user_id:state.user.id,client_id:state.client?.id||null,state:initial,updated_at:new Date().toISOString()},{onConflict:'user_id'});
 if(saveError)throw new Error('Could not initialize your cloud paper account: '+saveError.message);
 return initial;
}
function setSyncStatus(value){const el=$('syncStatus');if(el)el.textContent=value;}
function saveData(){
 if(!state.data||!state.user)return;
 state.data.auto=state.auto;
 const userId=state.user.id,clientId=state.client?.id||null,snapshot=JSON.parse(JSON.stringify(state.data)),seq=++state.saveSeq;
 try{localStorage.setItem(state.accountKey,JSON.stringify(snapshot));}catch(_){setStatus('LOCAL CACHE FULL · CLOUD SYNC CONTINUES');}
 setSyncStatus('CLOUD SYNCING');
 state.persistQueue=state.persistQueue.then(async()=>{
  if(!state.user||state.user.id!==userId)return;
  const {error}=await supabase.from('ae_paper_accounts').upsert({user_id:userId,client_id:clientId,state:snapshot,updated_at:new Date().toISOString()},{onConflict:'user_id'});
  if(error)throw error;
  if(seq===state.saveSeq)setSyncStatus('CLOUD SYNCED');
 }).catch(error=>{if(seq===state.saveSeq){setSyncStatus('CLOUD SYNC FAILED');setStatus('PAPER SAVE FAILED · '+(error.message||'Retry required'));}});
}
function setStatus(text){$('dataStatus').textContent=text;}
function showLogin(error=''){ $('loginView').classList.remove('hidden');$('terminalView').classList.add('hidden');$('logoutBtn').classList.add('hidden');$('loginError').textContent=error; }
function showTerminal(){ $('loginView').classList.add('hidden');$('terminalView').classList.remove('hidden');$('logoutBtn').classList.remove('hidden'); }
async function validateAccess(user){
 const {data:profile,error:pErr}=await supabase.from('ae_profiles').select('role,client_id').eq('user_id',user.id).maybeSingle();
 if(pErr)throw new Error('Could not verify AlphaEdge account access. Please retry.');
 if(!profile||!['admin','client'].includes(profile.role))throw new Error('This account is not approved for the AlphaEdge investor demo.');
 if(profile.role==='admin')return {profile,client:null};
 if(!profile.client_id)throw new Error('Your investor profile is not linked to an AlphaEdge client account. Contact the administrator.');
 const {data:client,error:cErr}=await supabase.from('ae_clients').select('id,name,status,access,capital').eq('id',profile.client_id).maybeSingle();
 if(cErr||!client)throw new Error('Your demo account could not be found. Contact the administrator.');
 if(client.status!=='ACTIVE'||client.access!==true)throw new Error('Investor demo access is currently paused. Contact AlphaEdge support.');
 return {profile,client};
}
async function enter(user){
 const access=await validateAccess(user);
 state.user=user;state.profile=access.profile;state.client=access.client;
 state.accountKey='alphaedge-paper-v1:'+user.id;
 state.data=await loadData();state.auto=state.data.auto!==false;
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
async function logout(){if(state.timer)clearInterval(state.timer);state.timer=null;try{await state.persistQueue;}catch(_){}await supabase.auth.signOut();state.user=null;state.data=null;state.persistQueue=Promise.resolve();showLogin();}
function ema(values,period){const k=2/(period+1),out=[];let prev=null;for(let i=0;i<values.length;i++){prev=prev===null?values[i]:values[i]*k+prev*(1-k);out.push(prev);}return out;}
function rsi(values,period=14){if(values.length<=period)return 50;let gain=0,loss=0;for(let i=values.length-period;i<values.length;i++){const d=values[i]-values[i-1];if(d>0)gain+=d;else loss-=d;}if(!loss)return 100;const rs=(gain/period)/(loss/period);return 100-100/(1+rs);}
function atr(bars,period=14){const tr=[];for(let i=1;i<bars.length;i++){const b=bars[i],p=bars[i-1];tr.push(Math.max(b.high-b.low,Math.abs(b.high-p.close),Math.abs(b.low-p.close)));}const tail=tr.slice(-period);return tail.reduce((a,b)=>a+b,0)/(tail.length||1);}
function analyse(bars){
 const closes=bars.map(b=>Number(b.close)),fast=ema(closes,9),slow=ema(closes,21),last=bars.length-1,rv=rsi(closes),a=atr(bars);
 const side=fast[last]>slow[last]&&rv>=52?'BUY':fast[last]<slow[last]&&rv<=48?'SELL':'HOLD';
 const strength=Math.min(99,Math.round(50+Math.abs(fast[last]-slow[last])/Math.max(closes[last],.000001)*1000+Math.abs(rv-50)*.6));
 return {side,rsi:rv,emaFast:fast[last],emaSlow:slow[last],atr:a,price:closes[last],bar:bars[last],strength};
}
async function fetchBars(symbol,tf){
 let apiErr;
 try{const r=await fetch('/api/bars?symbol='+encodeURIComponent(symbol)+'&tf='+encodeURIComponent(tf),{cache:'no-store'});if(!r.ok)throw Error('Bars API '+r.status);const j=await r.json();if(!Array.isArray(j.bars)||j.bars.length<25)throw Error('Insufficient bars');return {bars:j.bars,source:j.source||'live'};}catch(e){apiErr=e;}
 const r=await fetch('/data/bars/'+symbol.toLowerCase()+'.json',{cache:'no-store'});if(!r.ok)throw Error((apiErr?.message||'Bars API unavailable')+'; fallback unavailable');const j=await r.json(),bars=j?.timeframes?.[tf];if(!Array.isArray(bars)||bars.length<25)throw Error('No valid fallback bars');return {bars,source:'fallback'};
}
function openPaper(symbol,analysis){
 if(state.data.positions.length>=MAX_OPEN)return;
 const existing=state.data.positions.some(p=>p.symbol===symbol&&p.tf===state.tf);if(existing)return;
 const reference=analysis.price,stopDistance=Math.max(analysis.atr*1.5,reference*.002),qty=window.AlphaEdgePaperEngine.sizeQuantity(state.data.startingCapital+state.data.realized+unrealized(),RISK,reference,stopDistance,FEE,SLIPPAGE),entry=window.AlphaEdgePaperEngine.adverseFill(reference,analysis.side,'ENTRY',SLIPPAGE);
 const side=analysis.side,stop=side==='BUY'?entry-stopDistance:entry+stopDistance,target=side==='BUY'?entry+stopDistance*2:entry-stopDistance*2;
 const riskCash=(state.data.startingCapital+state.data.realized+unrealized())*RISK;
 if(!Number.isFinite(qty)||qty<=0)return;
 const position={id:crypto.randomUUID(),symbol,tf:state.tf,side,entry,mark:entry,stop,target,qty,openedAt:Date.now(),openedBar:Number(analysis.bar.time),entryFee:entry*qty*FEE,riskCash};
 state.data.positions.push(position);state.data.lastBar[symbol+':'+state.tf]=Number(analysis.bar.time);saveData();
}
function closePaper(position,exit,reason,barTime){
 const fill=window.AlphaEdgePaperEngine.adverseFill(exit,position.side,'EXIT',SLIPPAGE);
 const net=window.AlphaEdgePaperEngine.netPnl(position.side,position.entry,fill,position.qty,FEE);
 state.data.realized+=net;
 state.data.history.unshift({id:position.id,symbol:position.symbol,side:position.side,entry:position.entry,exit,net,reason,openedAt:position.openedAt,closedAt:Date.now(),barTime});
 state.data.history=state.data.history.slice(0,100);
 state.data.positions=state.data.positions.filter(p=>p.id!==position.id);
}
function processMarket(symbol,bars,analysis){
 const bar=analysis.bar,barTime=Number(bar.time);
 for(const p of [...state.data.positions].filter(x=>x.symbol===symbol&&x.tf===state.tf)){
  p.mark=analysis.price;
  if(barTime<=p.openedBar)continue;
  let exit=null,reason='';
  if(p.side==='BUY'){if(Number(bar.low)<=p.stop){exit=p.stop;reason='STOP LOSS';}else if(Number(bar.high)>=p.target){exit=p.target;reason='TARGET';}}
  else{if(Number(bar.high)>=p.stop){exit=p.stop;reason='STOP LOSS';}else if(Number(bar.low)<=p.target){exit=p.target;reason='TARGET';}}
  if(exit!==null)closePaper(p,exit,reason,barTime);
 }
 const barKey=symbol+':'+state.tf,lastProcessed=Number(state.data.lastBar[barKey]||0);
 if(barTime>lastProcessed){
  if(state.auto&&analysis.side!=='HOLD')openPaper(symbol,analysis);
  state.data.lastBar[barKey]=barTime;
 }
}
async function refreshAll(){
 if(state.busy||!state.user)return;state.busy=true;$('refreshBtn').disabled=true;
 try{
  const results=await Promise.all(markets.map(async m=>{try{const result=await fetchBars(m.symbol,state.tf);return {market:m,...result};}catch(e){return {market:m,error:e.message};}}));
  let live=0,fallback=0,failed=0;
  for(const result of results){
   if(result.error){failed++;state.signals[result.market.symbol]={side:'UNAVAILABLE',detail:result.error};continue;}
   if(result.source==='fallback')fallback++;else live++;
   const valid=result.bars.filter(b=>{const v=['time','open','high','low','close','volume'].every(k=>Number.isFinite(Number(b[k]))),o=Number(b.open),h=Number(b.high),l=Number(b.low),c=Number(b.close),t=Number(b.time);return v&&t>0&&o>0&&h>=Math.max(o,c,l)&&l<=Math.min(o,c,h)&&l>0;}).map(b=>({...b,time:Number(b.time),open:Number(b.open),high:Number(b.high),low:Number(b.low),close:Number(b.close),volume:Number(b.volume)}));
   const completed=valid.filter(b=>b.time+TF_SECONDS[state.tf]<=Math.floor(Date.now()/1000));
   if(completed.length<25){failed++;state.signals[result.market.symbol]={side:'UNAVAILABLE',detail:'Insufficient completed candles'};continue;}
   state.bars[result.market.symbol]=completed;const analysis=analyse(completed);state.signals[result.market.symbol]={...analysis,source:result.source};processMarket(result.market.symbol,completed,analysis);
  }
  state.data.updatedAt=Date.now();saveData();
  setStatus(fallback?'DELAYED · '+fallback+' FALLBACK FEED'+(live?' · '+live+' PROVIDER FEED':''):(failed?'PARTIAL DATA':'DELAYED PROVIDER FEED'));
  renderAll();
 }catch(e){setStatus('DATA UPDATE FAILED · '+e.message);}
 finally{state.busy=false;$('refreshBtn').disabled=false;}
}
function unrealized(){return state.data.positions.reduce((sum,p)=>{const mark=Number(p.mark||p.entry);const fill=window.AlphaEdgePaperEngine.adverseFill(mark,p.side,'EXIT',SLIPPAGE);return sum+window.AlphaEdgePaperEngine.netPnl(p.side,p.entry,fill,p.qty,FEE);},0);}
function renderMetrics(){
 const u=unrealized(),net=state.data.realized+u,equity=state.data.startingCapital+net,closed=state.data.history;
 $('startingCapital').textContent=money(state.data.startingCapital);$('equity').textContent=money(equity);$('realizedPnl').textContent=money(state.data.realized);$('openCount').textContent=String(state.data.positions.length);$('equityChange').textContent=(net>=0?'+':'')+money(net)+' net P&L';$('equityChange').className=net>=0?'ae-positive':'ae-negative';
 const wins=closed.filter(t=>t.net>0).length;$('winRate').textContent=(closed.length?Math.round(wins/closed.length*100):0)+'% win rate · '+closed.length+' closed';
 $('positionCount').textContent=state.data.positions.length+' OPEN';$('tradeCount').textContent=closed.length+' CLOSED';
}
function renderSignals(){
 $('signalList').innerHTML=markets.map(m=>{const s=state.signals[m.symbol];const side=s?.side||'WAIT';const cls=side==='BUY'?'buy':side==='SELL'?'sell':'hold';const sub=s?(s.detail||('RSI '+fmt(s.rsi,1)+' · '+(s.source||'—').toUpperCase())):'Waiting for market bars';return '<div class="ae-signal"><span><b>'+safe(m.name)+'</b><small>'+safe(m.venue)+' · '+safe(sub)+'</small></span><strong class="'+cls+'">'+safe(side)+'</strong></div>';}).join('');
}
function renderPositions(){
 const rows=state.data.positions.map(p=>{const mark=Number(p.mark||p.entry),fill=window.AlphaEdgePaperEngine.adverseFill(mark,p.side,'EXIT',SLIPPAGE),pnl=window.AlphaEdgePaperEngine.netPnl(p.side,p.entry,fill,p.qty,FEE);return '<tr><td>'+safe(p.symbol)+'</td><td>'+safe(p.tf||'1h')+'</td><td class="'+(p.side==='BUY'?'ae-positive':'ae-negative')+'">'+p.side+'</td><td>'+fmt(p.entry,2)+'</td><td>'+fmt(mark,2)+'</td><td>'+fmt(p.stop,2)+' / '+fmt(p.target,2)+'</td><td class="'+(pnl>=0?'ae-positive':'ae-negative')+'">'+(pnl>=0?'+':'')+money(pnl)+'</td></tr>';}).join('');
 $('positionsBody').innerHTML=rows||'<tr><td colspan="7" class="ae-empty">No open paper positions.</td></tr>';
}
function renderHistory(){
 const rows=state.data.history.slice(0,30).map(t=>'<tr><td>'+stamp(t.closedAt/1000)+'</td><td>'+safe(t.symbol)+'</td><td class="'+(t.side==='BUY'?'ae-positive':'ae-negative')+'">'+t.side+'</td><td>'+fmt(t.entry,2)+' → '+fmt(t.exit,2)+'</td><td>'+safe(t.reason)+'</td><td class="'+(t.net>=0?'ae-positive':'ae-negative')+'">'+(t.net>=0?'+':'')+money(t.net)+'</td></tr>').join('');
 $('historyBody').innerHTML=rows||'<tr><td colspan="6" class="ae-empty">No closed paper trades yet.</td></tr>';
}
function renderChart(){
 const canvas=$('priceChart'),bars=state.bars[state.symbol]||[];if(!canvas||!bars.length)return;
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
 $('chartBadge').textContent='DELAYED · ILLUSTRATIVE · '+String(state.signals[state.symbol]?.source||'WAITING').toUpperCase();
}
function renderEngine(){
 $('engineState').textContent='AUTO PAPER: '+(state.auto?'ON':'PAUSED');$('engineState').classList.toggle('ae-flag-muted',!state.auto);$('autoToggle').textContent=state.auto?'PAUSE ENGINE':'RESUME ENGINE';
}
function renderAll(){if(!state.data)return;renderMetrics();renderSignals();renderPositions();renderHistory();renderEngine();renderChart();}
function bind(){
 $('loginForm').addEventListener('submit',login);$('logoutBtn').addEventListener('click',logout);
 $('refreshBtn').addEventListener('click',refreshAll);
 $('autoToggle').addEventListener('click',()=>{state.auto=!state.auto;renderEngine();saveData();});
 $('marketSelect').addEventListener('change',e=>{state.symbol=e.target.value;renderChart();});
 $('timeframes').addEventListener('click',e=>{const b=e.target.closest('[data-tf]');if(!b)return;state.tf=b.dataset.tf;$('timeframes').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));refreshAll();});
 window.addEventListener('resize',renderChart,{passive:true});
}
async function boot(){
 bind();const {data,error}=await supabase.auth.getSession();if(error){showLogin('Authentication service is temporarily unavailable.');return;}
 if(data.session?.user){try{await enter(data.session.user);}catch(e){await supabase.auth.signOut();showLogin(e.message);}}
 supabase.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'){state.user=null;state.data=null;showLogin();}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
