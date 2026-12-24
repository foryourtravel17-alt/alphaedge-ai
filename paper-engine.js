'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AlphaEdgePaperEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const finite=n=>typeof n==='number'&&Number.isFinite(n);
 function adverseFill(reference,side,action,slippageRate){
  if(!finite(reference)||Number(reference)<=0||!['BUY','SELL'].includes(side)||!['ENTRY','EXIT'].includes(action)||!finite(slippageRate)||slippageRate<0||slippageRate>=1)throw new Error('Invalid fill inputs');
  const adverse=(side==='BUY')===(action==='ENTRY');
  return Number(reference)*(1+(adverse?1:-1)*Number(slippageRate));
 }
 function positionRisk(entry,stop,qty,feeRate=0,slippageRate=0){
  if(![entry,stop,qty,feeRate,slippageRate].every(finite)||entry<=0||stop<=0||qty<0||feeRate<0||slippageRate<0||feeRate>=1||slippageRate>=1)return Infinity;
  return (Math.abs(entry-stop)+entry*(2*feeRate+2*slippageRate))*qty;
 }
 function sizeQuantity(equity,riskFraction,entry,stopDistance,feeRate,slippageRate,currentExposure=0,currentRisk=0,maxPortfolioRiskFraction=0.01){
  if(![equity,riskFraction,entry,stopDistance,feeRate,slippageRate,currentExposure,currentRisk,maxPortfolioRiskFraction].every(finite)||equity<=0||riskFraction<=0||riskFraction>0.02||entry<=0||stopDistance<=0||stopDistance*2>=entry||feeRate<0||slippageRate<0||feeRate>=1||slippageRate>=1||currentExposure<0||currentExposure>=equity||currentRisk<0||maxPortfolioRiskFraction<=0||maxPortfolioRiskFraction>0.02)return 0;
  const perUnitRisk=stopDistance+entry*(2*feeRate+2*slippageRate);
  if(!Number.isFinite(perUnitRisk)||perUnitRisk<=0)return 0;
  // Enforce both a per-trade budget and a portfolio-wide open-risk ceiling.
  const remainingPortfolioRisk=Math.max(0,equity*maxPortfolioRiskFraction-currentRisk);
  const riskBudget=Math.min(equity*riskFraction,remainingPortfolioRisk);
  const riskQty=riskBudget/perUnitRisk;
  const notionalQty=(equity-currentExposure)/entry;
  return Math.max(0,Math.min(riskQty,notionalQty));
 }
 function ema(values,period){
  if(!Array.isArray(values)||!Number.isInteger(period)||period<1||values.length<period||!values.every(finite))throw new Error('Invalid EMA input');
  const k=2/(period+1),out=[];let prev=values.slice(0,period).reduce((a,b)=>a+Number(b),0)/period;
  for(let i=0;i<period-1;i++)out.push(null);out.push(prev);
  for(let i=period;i<values.length;i++){prev=Number(values[i])*k+prev*(1-k);out.push(prev);}return out;
 }
 function rsi(values,period=14){
  if(!Array.isArray(values)||!Number.isInteger(period)||period<1||values.length<=period||!values.every(finite))throw new Error('Invalid RSI input');
  let gain=0,loss=0;for(let i=1;i<=period;i++){const d=Number(values[i])-Number(values[i-1]);if(d>0)gain+=d;else loss-=d;}
  let avgGain=gain/period,avgLoss=loss/period;
  const value=()=>avgLoss===0?(avgGain===0?50:100):100-100/(1+avgGain/avgLoss);
  let out=Array(period).fill(null);out.push(value());
  for(let i=period+1;i<values.length;i++){const d=Number(values[i])-Number(values[i-1]);avgGain=(avgGain*(period-1)+Math.max(d,0))/period;avgLoss=(avgLoss*(period-1)+Math.max(-d,0))/period;out.push(value());}
  return out;
 }
 function atr(bars,period=14){
  if(!Array.isArray(bars)||!Number.isInteger(period)||period<1||bars.length<=period)throw new Error('Invalid ATR input');
  for(const b of bars){if(!b||![b.high,b.low,b.close].every(finite)||b.high<=0||b.low<=0||b.close<=0||b.high<b.low)throw new Error('Invalid ATR candle');}
  const tr=[];for(let i=1;i<bars.length;i++){const b=bars[i],p=bars[i-1];tr.push(Math.max(b.high-b.low,Math.abs(b.high-p.close),Math.abs(b.low-p.close)));}
  if(!tr.every(finite))throw new Error('Invalid ATR range');
  let value=tr.slice(0,period).reduce((a,b)=>a+b,0)/period;const out=Array(period).fill(null);out.push(value);
  for(let i=period;i<tr.length;i++){value=(value*(period-1)+tr[i])/period;out.push(value);}return out;
 }
 function analyse(bars){
  bars=normalizeBars(bars);
  if(bars.length<25)throw new Error('At least 25 valid candles are required');
  const closes=bars.map(b=>Number(b.close));if(!closes.every(v=>Number.isFinite(v)&&v>0))throw new Error('Invalid close series');
  const fast=ema(closes,9),slow=ema(closes,21),rv=rsi(closes,14),av=atr(bars,14),last=bars.length-1;
  const side=fast[last]>slow[last]&&rv[last]>=52?'BUY':fast[last]<slow[last]&&rv[last]<=48?'SELL':'HOLD';
  const price=closes[last],strength=Math.min(99,Math.round(50+Math.abs(fast[last]-slow[last])/Math.max(price,.000001)*1000+Math.abs(rv[last]-50)*.6));
  return {side,rsi:rv[last],emaFast:fast[last],emaSlow:slow[last],atr:av[last],price,bar:bars[last],strength};
 }
 function analyseSequence(bars,afterTime=0){
  bars=normalizeBars(bars);
  if(bars.length<25||!finite(afterTime)||Number(afterTime)<0)throw new Error('Invalid candle sequence');
  if(Number(afterTime)===0)return [analyse(bars)];
  const out=[];
  for(let i=24;i<bars.length;i++){
   if(Number(bars[i].time)>Number(afterTime))out.push(analyse(bars.slice(0,i+1)));
  }
  return out;
 }
 function validBar(b){
  if(!b||typeof b!=='object')return false;
  const keys=['time','open','high','low','close','volume'];
  if(!keys.every(k=>finite(b[k])))return false;
  const {time,open,high,low,close,volume}=b;
  return time>0&&open>0&&high>0&&low>0&&close>0&&volume>=0&&high>=Math.max(open,low,close)&&low<=Math.min(open,high,close);
 }
 function normalizeBars(bars){
  if(!Array.isArray(bars))throw new Error('Bars must be an array');
  const byTime=new Map();
  for(const b of bars){
   if(!validBar(b))continue;
   const normalized={time:b.time,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume};
   const existing=byTime.get(b.time);
   if(existing){
    const identical=['open','high','low','close','volume'].every(k=>existing[k]===normalized[k]);
    if(!identical)throw new Error('Conflicting candles share timestamp '+b.time);
    continue;
   }
   byTime.set(b.time,normalized);
  }
  return [...byTime.values()].sort((a,b)=>a.time-b.time);
 }
 function checkpointCovered(bars,checkpoint){
  if(!finite(checkpoint)||checkpoint<0)return false;
  if(checkpoint===0)return true;
  return normalizeBars(bars).some(bar=>bar.time===checkpoint);
 }
 function validateExecutionBars(bars){
  if(!Array.isArray(bars)||bars.length<25)throw new Error('Insufficient execution candles');
  let previous=0;
  for(const bar of bars){
   if(!validBar(bar))throw new Error('Invalid execution candle');
   if(bar.time<=previous)throw new Error('Execution candles must be unique and strictly chronological');
   previous=bar.time;
  }
  return bars;
 }
 function isTradeableData(meta,nowSeconds,tfSeconds,maxAgeIntervals=3){
  if(!meta||meta.executionEligible!==true||meta.delayed!==true||meta.source!=='provider')return false;
  if(!finite(nowSeconds)||!finite(tfSeconds)||tfSeconds<=0||!finite(maxAgeIntervals)||maxAgeIntervals<1)return false;
  let bars;try{bars=validateExecutionBars(meta.bars);}catch(_){return false;}
  const last=bars[bars.length-1];
  return last.time+tfSeconds<=nowSeconds&&nowSeconds-(last.time+tfSeconds)<=tfSeconds*maxAgeIntervals;
 }
 function sizingEquity(startingCapital,realizedPnl){
  if(!finite(startingCapital)||!finite(realizedPnl)||startingCapital<=0)return 0;
  return Math.max(0,startingCapital+realizedPnl);
 }
 function portfolioOpenRisk(positions,feeRate=0,slippageRate=0){
  if(!Array.isArray(positions)||!finite(feeRate)||!finite(slippageRate)||feeRate<0||slippageRate<0||feeRate>=1||slippageRate>=1)return Infinity;
  let total=0;
  for(const p of positions){
   const tf=p&&(p.tf||p.timeframe);
   if(!p||typeof p!=='object'||!['BUY','SELL'].includes(p.side)||typeof p.symbol!=='string'||!p.symbol||typeof tf!=='string'||!tf||!finite(p.entry)||!finite(p.stop)||!finite(p.qty)||p.entry<=0||p.stop<=0||p.qty<=0||(p.side==='BUY'&&p.stop>=p.entry)||(p.side==='SELL'&&p.stop<=p.entry))return Infinity;
   const risk=positionRisk(p.entry,p.stop,p.qty,feeRate,slippageRate);
   if(!finite(risk))return Infinity;
   total+=risk;if(!finite(total))return Infinity;
  }
  return total;
 }
 function portfolioOpenExposure(positions){
  if(!Array.isArray(positions))return Infinity;
  let total=0;
  for(const p of positions){
   const tf=p&&(p.tf||p.timeframe);
   if(!p||typeof p!=='object'||!['BUY','SELL'].includes(p.side)||typeof p.symbol!=='string'||!p.symbol||typeof tf!=='string'||!tf||!finite(p.entry)||!finite(p.qty)||p.entry<=0||p.qty<=0)return Infinity;
   total+=p.entry*p.qty;if(!finite(total))return Infinity;
  }
  return total;
 }

 function simulateReplay(bars){
  // Replay fixtures are inputs to an auditable simulation, not data to silently repair.
  // Reject malformed, duplicate, or out-of-order bars rather than dropping/sorting them.
  const series=validateExecutionBars(bars);
  const startingCapital=1000000,riskFraction=.005,feeRate=.0005,slippageRate=.0005,stopAtrMultiple=1.5,targetMultiple=2;
  let realized=0,position=null,peak=startingCapital,maxDrawdown=0;
  const trades=[],equityCurve=[];
  const sequence=analyseSequence(series,series[0].time);
  for(const analysis of sequence){
   const bar=analysis.bar,barTime=Number(bar.time);
   let closedThisBar=false;
   if(position&&barTime>position.openedBar){
    let exit=null,reason='';
    if(position.side==='BUY'){
     if(Number(bar.low)<=position.stop){exit=position.stop;reason='STOP LOSS';}
     else if(Number(bar.high)>=position.target){exit=position.target;reason='TARGET';}
    }else{
     if(Number(bar.high)>=position.stop){exit=position.stop;reason='STOP LOSS';}
     else if(Number(bar.low)<=position.target){exit=position.target;reason='TARGET';}
    }
    if(exit!==null){
     const fill=adverseFill(exit,position.side,'EXIT',slippageRate);
     const net=netPnl(position.side,position.entry,fill,position.qty,feeRate);
     realized+=net;
     trades.push({side:position.side,entry:position.entry,exit:fill,qty:position.qty,net,reason,openedBar:position.openedBar,closedBar:barTime});
     position=null;closedThisBar=true;
    }
   }
   // OHLC cannot order an exit and a fresh entry on the same candle; wait for the next close.
   if(!closedThisBar&&!position&&analysis.side!=='HOLD'){
    const equity=sizingEquity(startingCapital,realized);
    const stopDistance=Math.max(Number(analysis.atr)*stopAtrMultiple,Number(analysis.price)*.002);
    const entry=adverseFill(Number(analysis.price),analysis.side,'ENTRY',slippageRate);
    const qty=sizeQuantity(equity,riskFraction,entry,stopDistance,feeRate,slippageRate,0);
    if(Number.isFinite(qty)&&qty>0){
     const stop=analysis.side==='BUY'?entry-stopDistance:entry+stopDistance;
     const target=analysis.side==='BUY'?entry+stopDistance*targetMultiple:entry-stopDistance*targetMultiple;
     position={side:analysis.side,entry,mark:entry,stop,target,qty,openedBar:barTime};
    }
   }
   if(position)position.mark=Number(analysis.price);
   const unrealized=position?netPnl(position.side,position.entry,adverseFill(position.mark,position.side,'EXIT',slippageRate),position.qty,feeRate):0;
   const equity=startingCapital+realized+unrealized;
   peak=Math.max(peak,equity);
   const drawdown=peak>0?(peak-equity)/peak*100:0;
   maxDrawdown=Math.max(maxDrawdown,drawdown);
   equityCurve.push({time:barTime,equity,realized,drawdownPct:drawdown});
  }
  const unrealized=position?netPnl(position.side,position.entry,adverseFill(position.mark,position.side,'EXIT',slippageRate),position.qty,feeRate):0;
  const wins=trades.filter(t=>t.net>0),losses=trades.filter(t=>t.net<0);
  const grossWin=wins.reduce((sum,t)=>sum+t.net,0),grossLoss=Math.abs(losses.reduce((sum,t)=>sum+t.net,0));
  const average=items=>items.length?items.reduce((sum,t)=>sum+t.net,0)/items.length:0;
  return {
   mode:'synthetic_fixture_replay',
   startingCapital,
   realizedPnl:realized,
   unrealizedPnl:unrealized,
   endingEquity:startingCapital+realized+unrealized,
   closedTrades:trades.length,
   wins:wins.length,
   losses:losses.length,
   winRatePct:trades.length?wins.length/trades.length*100:0,
   averageWin:average(wins),
   averageLoss:average(losses),
   profitFactor:grossLoss?grossWin/grossLoss:null,
   maxDrawdownPct:maxDrawdown,
   openPosition:position?{side:position.side,entry:position.entry,mark:position.mark,stop:position.stop,target:position.target,qty:position.qty}:null,
   trades,
   equityCurve
  };
 }
 function eventKey(userId,symbol,timeframe,barTime,eventType){
  if(![userId,symbol,timeframe,eventType].every(x=>typeof x==='string'&&x.length>0)||!finite(barTime)||barTime<=0)throw new Error('Invalid event identity');
  return [userId,symbol,timeframe,String(barTime),eventType].join(':');
 }
 function isOwnerAccount(user,profile,ownerEmail){
  return !!user&&!!profile&&profile.role==='admin'&&typeof user.email==='string'&&typeof ownerEmail==='string'&&user.email.trim().toLowerCase()===ownerEmail.trim().toLowerCase();
 }
 function positionKey(symbol,timeframe){
  if(typeof symbol!=='string'||!symbol||typeof timeframe!=='string'||!timeframe)throw new Error('Invalid position identity');
  return symbol+':'+timeframe;
 }
 function resolveIntrabarExit(side,bar,stop,target){
  if(!['BUY','SELL'].includes(side)||!validBar(bar)||!finite(stop)||!finite(target)||stop<=0||target<=0||(side==='BUY'&&stop>=target)||(side==='SELL'&&stop<=target))throw new Error('Invalid intrabar exit inputs');
  // OHLC bars do not reveal event order. If both levels are touched, assume the adverse stop filled first.
  if(side==='BUY'){
   if(bar.low<=stop)return {price:stop,reason:'STOP LOSS'};
   if(bar.high>=target)return {price:target,reason:'TARGET'};
  }else{
   if(bar.high>=stop)return {price:stop,reason:'STOP LOSS'};
   if(bar.low<=target)return {price:target,reason:'TARGET'};
  }
  return null;
 }
 function netPnl(side,entry,exit,qty,feeRate){
  if(!['BUY','SELL'].includes(side)||![entry,exit,qty,feeRate].every(finite)||entry<=0||exit<=0||qty<0||feeRate<0)throw new Error('Invalid P&L inputs');
  return (side==='BUY'?exit-entry:entry-exit)*qty-(entry+exit)*qty*feeRate;
 }
 return Object.freeze({adverseFill,sizeQuantity,positionRisk,sizingEquity,portfolioOpenRisk,portfolioOpenExposure,netPnl,ema,rsi,atr,analyse,analyseSequence,simulateReplay,resolveIntrabarExit,validBar,normalizeBars,validateExecutionBars,isTradeableData,checkpointCovered,eventKey,positionKey,isOwnerAccount});
});
