(() => {
'use strict';
const symbols=[['NIFTY','NIFTY 50','NSE'],['BANKNIFTY','BANK NIFTY','NSE'],['BTCUSDT','BTC / USDT','CRYPTO'],['ETHUSDT','ETH / USDT','CRYPTO']];
const frames=['5m','15m','1h','1d'];
const s={symbol:'NIFTY',tf:'1h',bars:[],source:'fallback',ema:true,vwap:false,busy:false};
const fmt=n=>Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
const badge=src=>'DELAYED · ILLUSTRATIVE · '+String(src).toUpperCase();
async function getBars(symbol,tf){
 let apiError;
 try{
  const r=await fetch('/api/bars?symbol='+encodeURIComponent(symbol)+'&tf='+encodeURIComponent(tf),{cache:'no-store'});
  if(!r.ok)throw Error('API HTTP '+r.status);
  const j=await r.json();if(!j||!Array.isArray(j.bars)||!j.bars.length)throw Error('API returned empty bars');
  return {bars:j.bars,source:j.source||'live'};
 }catch(e){apiError=e;}
 const r=await fetch('/data/bars/'+symbol.toLowerCase()+'.json',{cache:'no-store'});
 if(!r.ok)throw Error((apiError?apiError.message+'; ':'')+'fallback HTTP '+r.status);
 const j=await r.json(),bars=j&&j.timeframes&&j.timeframes[tf];
 if(!Array.isArray(bars)||!bars.length)throw Error('No committed fallback bars');
 return {bars,source:'fallback'};
}
function markup(){
 return '<section id="aeMarketTerminal" class="ae-market panel"><header class="ae-market-head"><div><div class="eyebrow">MARKET PRACTICE TERMINAL</div><h2>Market charts</h2><p>Reference-only visualisation · Not for trade execution</p></div><span id="chartBadge" class="ae-chart-badge">DELAYED · ILLUSTRATIVE · LOADING</span></header>'+
 '<nav class="ae-mobile-tabs" role="tablist"><button data-tab="chart" class="is-active">Chart</button><button data-tab="watchlist">Watchlist</button><button data-tab="stats">Stats</button></nav>'+
 '<div class="ae-market-grid"><section data-panel="chart" class="ae-chart-panel"><div class="ae-toolbar"><label>MARKET<select id="aeSymbol">'+symbols.map(x=>'<option value="'+x[0]+'">'+x[1]+'</option>').join('')+'</select></label><div class="ae-frames">'+frames.map(x=>'<button data-frame="'+x+'"'+(x===s.tf?' class="is-active"':'')+'>'+x+'</button>').join('')+'</div></div>'+
 '<div class="ae-indicators"><label><input id="aeEma" type="checkbox" checked> EMA 20</label><label><input id="aeVwap" type="checkbox"> VWAP</label><span id="aeStatus">Loading…</span></div><div class="ae-canvas"><canvas id="aePriceCanvas" aria-label="Illustrative candlestick chart"></canvas></div><p class="ae-note">Bar timestamps are Unix seconds; chart labels convert to milliseconds.</p></section>'+
 '<section data-panel="watchlist" class="ae-side"><h3>WATCHLIST <small>REFERENCE ONLY</small></h3><div id="aeWatch">'+symbols.map(x=>'<button data-symbol="'+x[0]+'"'+(x[0]===s.symbol?' class="is-active"':'')+'><span><b>'+x[1]+'</b><small>'+x[2]+'</small></span><strong data-price="'+x[0]+'">—</strong></button>').join('')+'</div><p class="ae-note">Select a market to load its bars.</p></section>'+
 '<section data-panel="stats" class="ae-side"><h3>BAR STATISTICS <small id="aeFrameLabel">1h</small></h3><div id="aeStats" class="ae-stats">'+['Open','High','Low','Close','Volume','Change'].map(x=>'<div><span>'+x+'</span><b>—</b></div>').join('')+'</div><p class="ae-note">Sample/reference values, not verified market data.</p></section></div></section>';
}
function ema(values,n){return values.map((_,i)=>{if(i<n-1)return null;let sum=0;for(let j=i-n+1;j<=i;j++)sum+=values[j];return sum/n;});}
function calcVwap(bars){let pv=0,v=0;return bars.map(b=>{const vol=Number(b.volume)||0;pv+=((Number(b.high)+Number(b.low)+Number(b.close))/3)*vol;v+=vol;return v?pv/v:Number(b.close);});}
function line(ctx,values,x,y,color){ctx.beginPath();let started=false;values.forEach((v,i)=>{if(!Number.isFinite(v))return;started?ctx.lineTo(x(i),y(v)):ctx.moveTo(x(i),y(v));started=true;});ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();}
function draw(){
 const c=document.getElementById('aePriceCanvas');if(!c||!s.bars.length)return;
 const box=c.getBoundingClientRect();if(box.width<20||box.height<20)return;
 const d=Math.min(devicePixelRatio||1,2),w=box.width,h=box.height;c.width=w*d;c.height=h*d;
 const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
 const bars=s.bars.slice(-100),hi=Math.max(...bars.map(b=>+b.high)),lo=Math.min(...bars.map(b=>+b.low)),span=Math.max(hi-lo,Math.abs(hi)*.001,.01);
 const L=55,R=10,T=12,B=h-32,volTop=T+(B-T)*.76,priceB=volTop-8,step=(w-L-R)/bars.length,x=i=>L+step*(i+.5),y=p=>T+(hi-p)/span*(priceB-T),cw=Math.max(2,Math.min(9,step*.62));
 g.font='10px ui-monospace,monospace';g.textAlign='right';
 for(let k=0;k<=4;k++){const val=hi-span*k/4,yy=y(val);g.strokeStyle='#26262c';g.beginPath();g.moveTo(L,yy);g.lineTo(w-R,yy);g.stroke();g.fillStyle='#8a8a95';g.fillText(fmt(val),L-7,yy+3);}
 const maxVol=Math.max(1,...bars.map(b=>+b.volume||0));
 bars.forEach((b,i)=>{const xx=x(i),o=+b.open,cl=+b.close,up=cl>=o,col=up?'#34d399':'#f87171';g.strokeStyle=col;g.fillStyle=col;g.beginPath();g.moveTo(xx,y(+b.high));g.lineTo(xx,y(+b.low));g.stroke();g.fillRect(xx-cw/2,Math.min(y(o),y(cl)),cw,Math.max(1,Math.abs(y(o)-y(cl))));g.globalAlpha=.35;g.fillRect(xx-cw/2,B-(+b.volume||0)/maxVol*(B-volTop),cw,B-volTop);g.globalAlpha=1;});
 const closes=bars.map(b=>+b.close);if(s.ema)line(g,ema(closes,20),x,y,'#e9e9ee');if(s.vwap)line(g,calcVwap(bars),x,y,'#fbbf24');
 const first=new Date(Number(bars[0].time)*1000),last=new Date(Number(bars[bars.length-1].time)*1000);
 g.fillStyle='#8a8a95';g.textAlign='left';g.fillText(first.toLocaleDateString('en-IN',{day:'2-digit',month:'short'}),L,h-9);g.textAlign='right';g.fillText(last.toLocaleDateString('en-IN',{day:'2-digit',month:'short'}),w-R,h-9);
}
function stats(){
 const b=s.bars.at(-1);if(!b)return;const prev=s.bars.at(-2)||b,delta=+b.close-(+prev.close),pct=+prev.close?delta/+prev.close*100:0;
 const vals=[['Open',fmt(b.open)],['High',fmt(b.high)],['Low',fmt(b.low)],['Close',fmt(b.close)],['Volume',fmt(b.volume)],['Change',(delta>=0?'+':'')+fmt(delta)+' ('+pct.toFixed(2)+'%)']];
 const box=document.getElementById('aeStats');if(box)box.innerHTML=vals.map((v,i)=>'<div><span>'+v[0]+'</span><b'+(i===5?' class="'+(delta>=0?'ae-up':'ae-down')+'"':'')+'>'+v[1]+'</b></div>').join('');
 const p=document.querySelector('[data-price="'+s.symbol+'"]');if(p)p.textContent=fmt(b.close);
 const f=document.getElementById('aeFrameLabel');if(f)f.textContent=s.tf;
}
function tab(name){
 document.querySelectorAll('[data-tab]').forEach(b=>{const on=b.dataset.tab===name;b.classList.toggle('is-active',on);b.setAttribute('aria-selected',String(on));});
 document.querySelectorAll('[data-panel]').forEach(p=>p.classList.toggle('is-mobile-hidden',p.dataset.panel!==name));
}
async function load(){
 if(s.busy)return;s.busy=true;
 const badgeEl=document.getElementById('chartBadge'),status=document.getElementById('aeStatus');
 if(badgeEl)badgeEl.textContent=badge('loading');if(status)status.textContent='Loading illustrative bars…';
 try{
  const result=await getBars(s.symbol,s.tf);
  s.bars=result.bars.filter(b=>['time','open','high','low','close','volume'].every(k=>Number.isFinite(Number(b[k]))));
  if(!s.bars.length)throw Error('No valid OHLCV bars');
  s.source=result.source;if(badgeEl)badgeEl.textContent=badge(s.source);
  if(status)status.textContent=s.bars.length+' bars · '+(symbols.find(x=>x[0]===s.symbol)||[])[2]+' · reference only';
  stats();draw();
 }catch(e){s.bars=[];if(badgeEl)badgeEl.textContent=badge('unavailable');if(status)status.textContent='Chart unavailable: '+e.message;const box=document.getElementById('aeStats');if(box)box.innerHTML='<div><span>Status</span><b>Unavailable</b></div>';}
 finally{s.busy=false;}
}
function bind(root){
 root.querySelector('#aeSymbol').addEventListener('change',e=>{s.symbol=e.target.value;root.querySelectorAll('[data-symbol]').forEach(b=>b.classList.toggle('is-active',b.dataset.symbol===s.symbol));load();});
 root.querySelectorAll('[data-symbol]').forEach(b=>b.addEventListener('click',()=>{s.symbol=b.dataset.symbol;root.querySelector('#aeSymbol').value=s.symbol;root.querySelectorAll('[data-symbol]').forEach(x=>x.classList.toggle('is-active',x.dataset.symbol===s.symbol));load();tab('chart');}));
 root.querySelectorAll('[data-frame]').forEach(b=>b.addEventListener('click',()=>{s.tf=b.dataset.frame;root.querySelectorAll('[data-frame]').forEach(x=>x.classList.toggle('is-active',x.dataset.frame===s.tf));load();}));
 root.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
 root.querySelector('#aeEma').addEventListener('change',e=>{s.ema=e.target.checked;draw();});
 root.querySelector('#aeVwap').addEventListener('change',e=>{s.vwap=e.target.checked;draw();});
 if(window.ResizeObserver){const ro=new ResizeObserver(draw);ro.observe(root.querySelector('.ae-canvas'));}else window.addEventListener('resize',draw,{passive:true});
 tab('chart');load();
}
function mount(){
 const app=document.getElementById('app');if(!app||!app.querySelector('.account-hero')||document.getElementById('aeMarketTerminal'))return;
 app.querySelector('.account-hero').insertAdjacentHTML('beforebegin',markup());bind(document.getElementById('aeMarketTerminal'));
}
function start(){const app=document.getElementById('app');if(!app)return;new MutationObserver(mount).observe(app,{childList:true,subtree:true});mount();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();