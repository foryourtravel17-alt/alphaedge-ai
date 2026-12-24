const PROJECT_URL=Deno.env.get("SUPABASE_URL")||"";
const SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const WORKER_SECRET=Deno.env.get("WORKER_SECRET")||"";
// Fail closed: no current provider is approved for multi-user virtual-trading redistribution.
const MARKET_DATA_APPROVED=false;
const SYMBOLS=["NIFTY","BANKNIFTY","BTCUSDT","ETHUSDT"];
const TF="1h",TF_SECONDS=3600,MAX_BAR_AGE_SECONDS=TF_SECONDS*3,FEE=.0005,SLIPPAGE=.0005,RISK=.005,MAX_OPEN=3;
type Bar={time:number;open:number;high:number;low:number;close:number;volume:number};
type Signal={side:"BUY"|"SELL"|"HOLD";price:number;atr:number;bar:Bar};
type EventRow={event_key:string;event_type:"OPEN"|"CLOSE";symbol:string;timeframe:string;bar_time:number;payload:Record<string,unknown>};
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
const finite=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x);
function ema(v:number[],p:number){const k=2/(p+1),o:(number|null)[]=[];let x=v.slice(0,p).reduce((a,b)=>a+b,0)/p;for(let i=0;i<p-1;i++)o.push(null);o.push(x);for(let i=p;i<v.length;i++){x=v[i]*k+x*(1-k);o.push(x);}return o;}
function rsi(v:number[],p=14){let g=0,l=0;for(let i=1;i<=p;i++){const d=v[i]-v[i-1];if(d>0)g+=d;else l-=d;}let ag=g/p,al=l/p;const calc=()=>al===0?(ag===0?50:100):100-100/(1+ag/al);const o:(number|null)[]=Array(p).fill(null);o.push(calc());for(let i=p+1;i<v.length;i++){const d=v[i]-v[i-1];ag=(ag*(p-1)+Math.max(d,0))/p;al=(al*(p-1)+Math.max(-d,0))/p;o.push(calc());}return o;}
function atr(b:Bar[],p=14){const tr:number[]=[];for(let i=1;i<b.length;i++)tr.push(Math.max(b[i].high-b[i].low,Math.abs(b[i].high-b[i-1].close),Math.abs(b[i].low-b[i-1].close)));let x=tr.slice(0,p).reduce((a,c)=>a+c,0)/p;for(let i=p;i<tr.length;i++)x=(x*(p-1)+tr[i])/p;return x;}
function analyse(b:Bar[]):Signal{const c=b.map(x=>x.close),f=ema(c,9),s=ema(c,21),r=rsi(c);const side=f.at(-1)!>s.at(-1)!&&r.at(-1)!>=52?"BUY":f.at(-1)!<s.at(-1)!&&r.at(-1)!<=48?"SELL":"HOLD";return {side,price:c.at(-1)!,atr:atr(b),bar:b.at(-1)!};}
function eventKey(userId:string,symbol:string,timeframe:string,barTime:number,eventType:"OPEN"|"CLOSE"){return [userId,symbol,timeframe,String(barTime),eventType].join(":");}
function fill(price:number,side:"BUY"|"SELL",entry:boolean){return price*(1+(((side==="BUY")===entry)?1:-1)*SLIPPAGE);}
function pnl(side:"BUY"|"SELL",entry:number,exit:number,qty:number){return (side==="BUY"?exit-entry:entry-exit)*qty-(entry+exit)*qty*FEE;}
function valid(b:Bar){return [b.time,b.open,b.high,b.low,b.close,b.volume].every(finite)&&b.time>0&&b.open>0&&b.low>0&&b.high>=Math.max(b.open,b.close,b.low)&&b.low<=Math.min(b.open,b.close,b.high);}
async function getBars(symbol:string):Promise<Bar[]>{
 const crypto=symbol==="BTCUSDT"||symbol==="ETHUSDT";
 const url=crypto?"https://data-api.binance.vision/api/v3/klines?symbol="+symbol+"&interval=1h&limit=120":"https://query1.finance.yahoo.com/v8/finance/chart/"+(symbol==="NIFTY"?"%5ENSEI":"%5ENSEBANK")+"?interval=60m&range=1mo";
 const r=await fetch(url,{signal:AbortSignal.timeout(8000),headers:{accept:"application/json"}});if(!r.ok)throw new Error("market_data_unavailable");const raw=await r.json();
 let rows:Bar[];
 if(crypto)rows=raw.map((x:number[])=>({time:Math.floor(x[0]/1000),open:+x[1],high:+x[2],low:+x[3],close:+x[4],volume:+x[5]}));
 else{const q=raw?.chart?.result?.[0];if(!q?.timestamp||!q?.indicators?.quote?.[0])throw new Error("market_data_unavailable");const z=q.indicators.quote[0];rows=q.timestamp.map((t:number,i:number)=>({time:t,open:z.open[i],high:z.high[i],low:z.low[i],close:z.close[i],volume:z.volume[i]??0}));}
 const now=Math.floor(Date.now()/1000);const byTime=new Map<number,Bar>();for(const b of rows){if(!valid(b))continue;const prior=byTime.get(b.time);if(prior){const identical=prior.open===b.open&&prior.high===b.high&&prior.low===b.low&&prior.close===b.close&&prior.volume===b.volume;if(!identical)throw new Error("conflicting_candles_same_timestamp_"+b.time);continue;}byTime.set(b.time,b);}const done=[...byTime.values()].filter(b=>b.time+TF_SECONDS<=now&&now-(b.time+TF_SECONDS)<=MAX_BAR_AGE_SECONDS).sort((a,b)=>a.time-b.time);
 if(done.length<25)throw new Error("insufficient_completed_market_bars");return done.slice(-120);
}
async function isDesignatedOwner(userId:string):Promise<boolean>{
 try{
  const r=await fetch(PROJECT_URL+"/auth/v1/admin/users/"+encodeURIComponent(userId),{
   headers:{apikey:SERVICE_KEY,authorization:"Bearer "+SERVICE_KEY,accept:"application/json"},
   signal:AbortSignal.timeout(8000),cache:"no-store"
  });
  if(!r.ok)return false;
  const user=await r.json();
  return typeof user.email==="string"&&user.email.trim().toLowerCase()==="foryourtravel17@gmail.com";
 }catch(_){return false;}
}
async function db(path:string,init:RequestInit={}){const r=await fetch(PROJECT_URL+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,authorization:"Bearer "+SERVICE_KEY,"content-type":"application/json",...(init.headers||{})},cache:"no-store"});if(!r.ok)throw new Error("database_request_failed_"+r.status);return r.status===204?null:r.json();}
function closePos(s:any,p:any,price:number,reason:string,t:number,events:EventRow[],userId:string){const exit=fill(price,p.side,false),net=pnl(p.side,p.entry,exit,p.qty);s.realized=Number(s.realized||0)+net;const trade={id:p.id,symbol:p.symbol,side:p.side,entry:p.entry,exit,net,reason,openedAt:p.openedAt,closedAt:Date.now(),barTime:t};s.history.unshift(trade);s.history=s.history.slice(0,100);events.push({event_key:eventKey(userId,p.symbol,p.tf,t,"CLOSE"),event_type:"CLOSE",symbol:p.symbol,timeframe:p.tf,bar_time:t,payload:trade});s.positions=s.positions.filter((x:any)=>x.id!==p.id);}
function process(s:any,symbol:string,bars:Bar[],events:EventRow[],userId:string){
 const key=symbol+":"+TF,last=Number(s.lastBar?.[key]||0);
 if(last>0&&!bars.some(b=>b.time===last))throw new Error("checkpoint_outside_market_window_"+key);
 const seq=last===0?[analyse(bars)]:bars.map((b,i)=>({b,i})).filter(x=>x.b.time>last).map(x=>analyse(bars.slice(0,x.i+1)));
 for(const a of seq){const b=a.bar,t=b.time;
  for(const p of [...s.positions].filter((x:any)=>x.symbol===symbol&&x.tf===TF)){
   if(t<=p.openedBar)continue;let exit:number|null=null,reason="";
   if(p.side==="BUY"){if(b.low<=p.stop){exit=p.stop;reason="STOP LOSS";}else if(b.high>=p.target){exit=p.target;reason="TARGET";}}
   else{if(b.high>=p.stop){exit=p.stop;reason="STOP LOSS";}else if(b.low<=p.target){exit=p.target;reason="TARGET";}}
   if(exit!==null)closePos(s,p,exit,reason,t,events,userId);
  }
  if(s.auto!==false&&a.side!=="HOLD"&&s.positions.length<MAX_OPEN&&!s.positions.some((p:any)=>p.symbol===symbol&&p.tf===TF)){
   // Conservative virtual equity excludes unrealized gains; open positions consume cash notional.
   const startingCapital=s.startingCapital,realized=s.realized??0;
   const equity=Number.isFinite(startingCapital)&&Number.isFinite(realized)&&startingCapital>0?Math.max(0,startingCapital+realized):0;
   const currentExposure=s.positions.reduce((sum:number,p:any)=>sum+Math.max(0,Number(p.qty)||0)*Math.max(0,Number(p.entry)||0),0);
   const distance=Math.max(a.atr*1.5,a.price*.002),entry=fill(a.price,a.side,true);
   const perUnitRisk=distance+entry*(2*FEE+2*SLIPPAGE);
   const riskQty=perUnitRisk>0?(equity*RISK)/perUnitRisk:0;
   const cashQty=entry>0?Math.max(0,equity-currentExposure)/entry:0;
   const qty=Math.max(0,Math.min(riskQty,cashQty));
   if(Number.isFinite(qty)&&qty>0){const stop=a.side==="BUY"?entry-distance:entry+distance,target=a.side==="BUY"?entry+distance*2:entry-distance*2;
    const p={id:crypto.randomUUID(),symbol,tf:TF,side:a.side,entry,mark:entry,stop,target,qty,openedAt:Date.now(),openedBar:t,entryFee:entry*qty*FEE,riskCash:equity*RISK};s.positions.push(p);events.push({event_key:eventKey(userId,symbol,TF,t,"OPEN"),event_type:"OPEN",symbol,timeframe:TF,bar_time:t,payload:p});}
  }
  s.lastBar=s.lastBar||{};s.lastBar[key]=t;
 }
 const latest=bars.at(-1)!;for(const p of s.positions.filter((x:any)=>x.symbol===symbol&&x.tf===TF))p.mark=latest.close;
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return reply(405,{error:"method_not_allowed"});
 if(!PROJECT_URL||!SERVICE_KEY||!WORKER_SECRET)return reply(503,{error:"worker_not_configured"});
 if(req.headers.get("authorization")!=="Bearer "+WORKER_SECRET)return reply(401,{error:"unauthorized"});
 if(!MARKET_DATA_APPROVED)return reply(503,{error:"market_data_not_approved",mode:"paper_only",message:"Scheduled paper execution is disabled until a market-data provider approves this multi-user use case."});
 let token:string|null=null;
 try{
  token=await db("rpc/ae_paper_worker_claim",{method:"POST",body:JSON.stringify({p_lease_seconds:300})});
  if(!token)return reply(409,{status:"already_running"});
  const accounts=await db("ae_paper_accounts?select=user_id,client_id,state,updated_at&order=updated_at.asc&limit=25");
  const marketBars:Record<string,Bar[]>={};
  for(const symbol of SYMBOLS){try{marketBars[symbol]=await getBars(symbol);}catch(e){console.error("paper_market_feed_unavailable",symbol,String(e));}}
  let processed=0,skipped=0,errors=0;
  for(const a of accounts as any[]){
   try{
    if(!a.state||a.state.auto===false){skipped++;continue;}
    const profiles=await db("ae_profiles?select=role,client_id&user_id=eq."+encodeURIComponent(a.user_id)+"&limit=1");
    const profile=Array.isArray(profiles)?profiles[0]:null;
    // Match the staged owner-only RLS policy even though service_role bypasses RLS.
    // Fail closed for every client, investor, mismatched account, or unverifiable Auth identity.
    if(!profile||profile.role!=="admin"||profile.client_id!==null||a.client_id!==null||!(await isDesignatedOwner(a.user_id))){skipped++;continue;}
    const next=structuredClone(a.state),events:EventRow[]=[];
    for(const symbol of SYMBOLS){if(marketBars[symbol])process(next,symbol,marketBars[symbol],events,a.user_id);}
    next.updatedAt=Date.now();
    const ok=await db("rpc/ae_paper_worker_commit",{method:"POST",body:JSON.stringify({p_lock_token:token,p_user_id:a.user_id,p_expected_updated_at:a.updated_at,p_state:next,p_events:events})});
    if(ok===true)processed++;else skipped++;
   }catch(e){errors++;console.error("paper_account_worker_error",a.user_id,String(e));}
  }
  return reply(200,{ok:true,processed,skipped,errors,mode:"paper_only",market_data:"delayed_provider"});
 }catch(e){console.error("paper_worker_failed",String(e));return reply(500,{error:"worker_failed"});}
 finally{if(token){try{await db("rpc/ae_paper_worker_release",{method:"POST",body:JSON.stringify({p_lock_token:token})});}catch(e){console.error("worker_release_failed",String(e));}}}
});
