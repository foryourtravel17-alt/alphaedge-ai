(() => {
'use strict';
const $=id=>document.getElementById(id);
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money=value=>'₹'+Number(value||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const stamp=value=>new Date(Number(value)*1000).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
let replayBusy=false,lastResult=null;
function renderEquityCurve(points){
 const canvas=$('previewEquityCanvas');if(!canvas)return;
 const rect=canvas.getBoundingClientRect(),width=Math.max(300,rect.width),height=145,d=Math.min(window.devicePixelRatio||1,2);
 canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);
 const ctx=canvas.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,width,height);
 if(!points||!points.length){ctx.fillStyle='#8a8a95';ctx.font='11px system-ui';ctx.fillText('Run replay to calculate the synthetic equity path.',12,28);return;}
 const values=points.map(p=>p.equity),min=Math.min(...values),max=Math.max(...values),span=Math.max(max-min,Math.abs(max)*.0005,1),left=12,right=12,top=12,bottom=height-18;
 const x=i=>left+(width-left-right)*(points.length===1?0:i/(points.length-1)),y=v=>top+(max-v)/span*(bottom-top);
 ctx.strokeStyle='#292930';ctx.lineWidth=1;
 for(let i=0;i<4;i++){const yy=top+(bottom-top)*i/3;ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(width-right,yy);ctx.stroke();}
 ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(x(i),y(p.equity)):ctx.moveTo(x(i),y(p.equity)));
 ctx.strokeStyle='#e9e9ee';ctx.lineWidth=2;ctx.stroke();
 ctx.lineTo(x(points.length-1),bottom);ctx.lineTo(x(0),bottom);ctx.closePath();ctx.fillStyle='rgba(220,220,230,.07)';ctx.fill();
 ctx.fillStyle='#8a8a95';ctx.font='9px ui-monospace,monospace';ctx.textAlign='left';ctx.fillText('START '+money(values[0]),left,height-4);ctx.textAlign='right';ctx.fillText('END '+money(values.at(-1)),width-right,height-4);
}
function renderResult(result){
 lastResult=result;
 $('previewTrades').textContent=String(result.closedTrades);
 $('previewWinLoss').textContent=result.wins+' wins · '+result.losses+' losses · '+result.winRatePct.toFixed(1)+'% synthetic ratio';
 $('previewEquity').textContent=money(result.endingEquity);
 $('previewPnl').textContent=(result.realizedPnl>=0?'+':'')+money(result.realizedPnl);
 $('previewPnl').style.color=result.realizedPnl>=0?'#34d399':'#f87171';
 $('previewDrawdown').textContent=result.maxDrawdownPct.toFixed(2)+'%';
 $('previewAuditCount').textContent=result.closedTrades+' CLOSED';
 const audit=result.trades.slice(-30),offset=result.trades.length-audit.length;
 const rows=audit.reverse().map((t,i)=>'<tr><td>TRADE #'+(offset+audit.length-i)+'</td><td style="color:'+(t.side==='BUY'?'#34d399':'#f87171')+'">'+escapeHTML(t.side)+'</td><td>'+Number(t.entry).toFixed(2)+'</td><td>'+Number(t.exit).toFixed(2)+'</td><td>'+escapeHTML(t.reason)+'</td><td style="color:'+(t.net>=0?'#34d399':'#f87171')+'">'+(t.net>=0?'+':'')+money(t.net)+'</td></tr>').join('');
 $('previewAuditBody').innerHTML=rows||'<tr><td colspan="6" class="empty-cell">No closed trade in this sequence. Any open position is excluded from closed-trade counts.</td></tr>';
 renderEquityCurve(result.equityCurve);
 $('previewReplayLabel').textContent='COMPLETE · SYNTHETIC FIXTURE · NOT SAVED';
 $('previewReplayStatus').style.background='#34d399';
}
async function runReplay(){
 if(replayBusy)return;
 replayBusy=true;$('runPreviewBtn').disabled=true;$('previewReplayLabel').textContent='RUNNING LOCAL FIXTURE REPLAY…';
 $('previewReplayStatus').style.background='#fbbf24';
 try{
  const symbol=$('previewMarket').value,tf=$('previewTimeframe').value;
  const response=await fetch('/data/bars/'+symbol.toLowerCase()+'.json',{cache:'no-store'});
  if(!response.ok)throw new Error('Fixture unavailable');
  const payload=await response.json(),bars=payload?.timeframes?.[tf];
  if(!Array.isArray(bars)||!String(payload.notice||'').includes('ILLUSTRATIVE'))throw new Error('Fixture integrity check failed');
  if(!window.AlphaEdgePaperEngine||typeof window.AlphaEdgePaperEngine.simulateReplay!=='function')throw new Error('Replay engine did not load');
  const result=window.AlphaEdgePaperEngine.simulateReplay(bars);
  renderResult(result);
 }catch(error){$('previewReplayLabel').textContent='REPLAY UNAVAILABLE · '+error.message;$('previewReplayStatus').style.background='#f87171';}
 finally{replayBusy=false;$('runPreviewBtn').disabled=false;}
}
function bind(){
 $('runPreviewBtn').addEventListener('click',runReplay);
 $('printBriefBtn').addEventListener('click',()=>window.print());
 window.addEventListener('resize',()=>{if(lastResult)renderEquityCurve(lastResult.equityCurve);});
 const start=document.querySelector('a[href="#replay"]');
 if(start)start.addEventListener('click',()=>{if(!lastResult)setTimeout(runReplay,250);});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();