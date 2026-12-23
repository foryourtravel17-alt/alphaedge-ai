'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AlphaEdgePaperEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const finite=n=>Number.isFinite(Number(n));
 function adverseFill(reference,side,action,slippageRate){
  if(!finite(reference)||Number(reference)<=0||!['BUY','SELL'].includes(side)||!['ENTRY','EXIT'].includes(action)||!finite(slippageRate)||slippageRate<0||slippageRate>=1)throw new Error('Invalid fill inputs');
  const adverse=(side==='BUY')===(action==='ENTRY');
  return Number(reference)*(1+(adverse?1:-1)*Number(slippageRate));
 }
 function sizeQuantity(equity,riskFraction,entry,stopDistance,feeRate,slippageRate){
  if(![equity,riskFraction,entry,stopDistance,feeRate,slippageRate].every(finite)||equity<=0||riskFraction<=0||riskFraction>0.02||entry<=0||stopDistance<=0||feeRate<0||slippageRate<0||feeRate>=1||slippageRate>=1)return 0;
  const perUnitRisk=stopDistance+entry*(2*feeRate+2*slippageRate);
  return Number.isFinite(perUnitRisk)&&perUnitRisk>0?(equity*riskFraction)/perUnitRisk:0;
 }
 function netPnl(side,entry,exit,qty,feeRate){
  if(!['BUY','SELL'].includes(side)||![entry,exit,qty,feeRate].every(finite)||entry<=0||exit<=0||qty<0||feeRate<0)throw new Error('Invalid P&L inputs');
  return (side==='BUY'?exit-entry:entry-exit)*qty-(entry+exit)*qty*feeRate;
 }
 return Object.freeze({adverseFill,sizeQuantity,netPnl});
});
