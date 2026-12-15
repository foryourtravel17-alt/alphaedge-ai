(() => {
'use strict';
const $=id=>document.getElementById(id);
const s={bars:[],index:40,timer:null};
const symbols=['NIFTY','BANKNIFTY','BTCUSDT','ETHUSDT'];
const fmt=n=>Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
async function load(){
 stop();
 $('drillReadout').textContent='Loading committed illustrative bars…';
 const symbol=$('drillSymbol').value,tf=$('drillFrame').value;
 try{
  const response=await fetch('/data/bars/'+symbol.toLowerCase()+'.json',{cache:'no-store'});
  if(!response.ok)throw Error('Fixture unavailable (HTTP '+response.status+')');
  const data=await response.json(),bars=data&&data.timeframes&&data.timeframes[tf];
  if(!Array.isArray(bars)||bars.length<2)throw Error('No replay candles for this timeframe');
  s.bars=bars;s.index=Math.min(40,bars.length-1);
  $('drillSlider').max=String(bars.length);$('drillSlider').value=String(s.index+1);
  $('drillCount').textContent=(s.index+1)+' / '+bars.length;
  $('drillBadge').textContent='DELAYED · ILLUSTRATIVE · FALLBACK';
  draw();
 }catch(error){s.bars=[];$('drillReadout').textContent='Replay unavailable: '+error.message;draw();}
}
function stop(){if(s.timer){clearInterval(s.timer);s.timer=null;}$('drillPlay').textContent='PLAY';}
function step(n){if(!s.bars.length)return;s.index=Math.max(0,Math.min(s.bars.length-1,s.index+n));$('drillSlider').value=String(s.index+1);draw();}
function draw(){
 const canvas=$('drillCanvas'),box=canvas.getBoundingClientRect();
 if(!box.width||!box.height)return;
 const d=Math.min(devicePixelRatio||1,2);canvas.width=box.width*d;canvas.height=box.height*d;
 const g=canvas.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,box.width,box.height);
 if(!s.bars.length)return;
 const bars=s.bars.slice(Math.max(0,s.index-59),s.index+1),w=box.width,h=box.height,L=62,R=12,T=18,B=h-35;
 const max=Math.max(...bars.map(b=>+b.high)),min=Math.min(...bars.map(b=>+b.low)),span=Math.max(max-min,Math.abs(max)*.001,.01);
 const y=v=>T+(max-v)/span*(B-T),gap=(w-L-R)/bars.length,x=i=>L+gap*(i+.5),cw=Math.max(3,Math.min(12,gap*.62));
 g.font='10px ui-monospace,monospace';g.textAlign='right';
 for(let k=0;k<=4;k++){const val=max-span*k/4,yy=y(val);g.strokeStyle='#26262c';g.beginPath();g.moveTo(L,yy);g.lineTo(w-R,yy);g.stroke();g.fillStyle='#8a8a95';g.fillText(fmt(val),L-7,yy+3);}
 bars.forEach((b,i)=>{const up=+b.close>=+b.open,col=up?'#34d399':'#f87171',xx=x(i);g.strokeStyle=col;g.fillStyle=col;g.beginPath();g.moveTo(xx,y(+b.high));g.lineTo(xx,y(+b.low));g.stroke();g.fillRect(xx-cw/2,Math.min(y(+b.open),y(+b.close)),cw,Math.max(1,Math.abs(y(+b.open)-y(+b.close))));});
 const levels=[['ENTRY',$('drillEntry').value,'#e9e9ee'],['STOP',$('drillStop').value,'#f87171'],['TARGET',$('drillTarget').value,'#34d399']];
 g.setLineDash([5,4]);
 levels.forEach(([label,raw,color])=>{const value=Number(raw);if(!raw||!Number.isFinite(value)||value<min||value>max)return;const yy=y(value);g.strokeStyle=color;g.fillStyle=color;g.beginPath();g.moveTo(L,yy);g.lineTo(w-R,yy);g.stroke();g.setLineDash([]);g.textAlign='right';g.font='bold 9px system-ui';g.fillText(label+' '+fmt(value),w-R,yy-5);g.setLineDash([5,4]);});
 g.setLineDash([]);
 const bar=s.bars[s.index],date=new Date(Number(bar.time)*1000);
 $('drillReadout').textContent='Candle '+(s.index+1)+' / '+s.bars.length+' · '+date.toLocaleString('en-IN')+' · O '+fmt(bar.open)+' H '+fmt(bar.high)+' L '+fmt(bar.low)+' C '+fmt(bar.close)+' · V '+fmt(bar.volume);
 $('drillCount').textContent=(s.index+1)+' / '+s.bars.length;
}
$('drillSymbol').addEventListener('change',load);$('drillFrame').addEventListener('change',load);
$('drillPrev').addEventListener('click',()=>step(-1));$('drillNext').addEventListener('click',()=>step(1));
$('drillStart').addEventListener('click',()=>{stop();step(-s.index);});
$('drillEnd').addEventListener('click',()=>{stop();step(s.bars.length);});
$('drillPlay').addEventListener('click',()=>{if(s.timer){stop();return;}if(s.index>=s.bars.length-1)step(-s.index);$('drillPlay').textContent='PAUSE';s.timer=setInterval(()=>{if(s.index>=s.bars.length-1){stop();return;}step(1);},650);});
$('drillSlider').addEventListener('input',e=>{stop();s.index=Number(e.target.value)-1;draw();});
['drillEntry','drillStop','drillTarget'].forEach(id=>$(id).addEventListener('input',draw));
window.addEventListener('resize',draw,{passive:true});
load();
})();