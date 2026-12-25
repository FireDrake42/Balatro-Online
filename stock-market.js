/* Fictional in-run predictions. Pure deterministic model: no network, clocks, RNG or engine calls. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.BOStockMarket=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const SOURCE='Binance public market data',SYMBOL='BTCUSDT',SYMBOLS=Object.freeze([SYMBOL,'ETHUSDT','SOLUSDT']),MULTI_LEVEL=30,DURATION_MS=600000,MULTI_DURATION_MS=300000,QUOTE_MAX_AGE_MS=15000;
const copy=x=>JSON.parse(JSON.stringify(x)),object=x=>!!x&&typeof x==='object'&&!Array.isArray(x),time=x=>Number.isSafeInteger(x)&&x>=0;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),validLevel=n=>Number.isInteger(n)&&n>=1&&n<=100;
const supportsSymbol=symbol=>SYMBOLS.includes(symbol),multiUnlocked=level=>validLevel(level)&&level>=MULTI_LEVEL;
const hasMultiTerms=a=>object(a)&&own(a,'marketLevel');
function requireThat(ok,message){if(!ok)throw new Error(message)}
function identifier(x){return typeof x==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x)}
const PRICE_SCALE=10n**18n;
function priceUnits(value){requireThat(typeof value==='string'&&/^\d{1,12}(?:\.\d{1,18})?$/.test(value),'Invalid Binance price.');const [whole,fraction='']=value.split('.');const n=BigInt(whole)*PRICE_SCALE+BigInt(fraction.padEnd(18,'0'));requireThat(n>0n,'Invalid Binance price.');return n}
function comparePrices(a,b){const x=priceUnits(a),y=priceUnits(b);return x>y?1:x<y?-1:0}
function measureChange(price,baseline){
 const base=priceUnits(baseline),delta=priceUnits(price)-base,sign=delta>0n?'+':delta<0n?'-':'',size=delta<0n?-delta:delta;
 const thousandths=(size*100000n+base/2n)/base;
 const fraction=String(size%PRICE_SCALE).padStart(18,'0').replace(/0+$/,'').padEnd(2,'0');
 return {direction:delta>0n?'up':delta<0n?'down':'flat',absolute:sign+size/PRICE_SCALE+'.'+fraction,percent:sign+thousandths/1000n+'.'+String(thousandths%1000n).padStart(3,'0')+'%'};
}
function deadlineOpenTime(deadline){requireThat(time(deadline)&&deadline>=1000,'Invalid deadline.');return Math.floor(deadline/1000)*1000-1000}
function maxStake(level){requireThat(validLevel(level),'Invalid actual player level.');return multiUnlocked(level)?100:10}
function dataField(a,k){const d=Object.getOwnPropertyDescriptor(a,k);return !!(d&&d.enumerable&&own(d,'value'))}
function multiTermsValid(a){return dataField(a,'marketLevel')&&multiUnlocked(a.marketLevel)&&!['stakeLevel','durationMs','durationLevel'].some(k=>own(a,k))&&dataField(a,'symbol')&&supportsSymbol(a.symbol)}
function stakeReceipt(a){
 if(!object(a))return false;
 let cap=10;
 if(hasMultiTerms(a)){if(!multiTermsValid(a))return false;cap=100;}
 else if(own(a,'stakeLevel')){if(!dataField(a,'stakeLevel')||!validLevel(a.stakeLevel)||a.stakeLevel<47)return false;cap=20;}
 return Number.isInteger(a.stake)&&a.stake>=1&&a.stake<=cap;
}
function durationFor(level){requireThat(validLevel(level),'Invalid actual player level.');return multiUnlocked(level)?MULTI_DURATION_MS:DURATION_MS}
function predictionDuration(a){
 if(hasMultiTerms(a)){
  requireThat(multiTermsValid(a)&&time(a.startedAt)&&time(a.deadlineAt)&&a.deadlineAt===a.startedAt+MULTI_DURATION_MS,'Prediction duration provenance needs recovery.');
  return MULTI_DURATION_MS;
 }
 // Legacy provenance is independent of today's unlocks. Never reprice or shorten an accepted round.
 const marked=own(a,'durationMs')||own(a,'durationLevel');
 if(!marked)return DURATION_MS;
 for(const k of ['durationMs','durationLevel'])requireThat(dataField(a,k),'Prediction duration provenance needs recovery.');
 requireThat(validLevel(a.durationLevel)&&a.durationLevel>=40&&a.durationMs===60000,'Prediction duration provenance needs recovery.');
 requireThat(time(a.startedAt)&&a.deadlineAt===a.startedAt+a.durationMs,'Prediction duration does not match its deadline.');return a.durationMs;
}
function predictionSymbol(a){
 if(hasMultiTerms(a)){requireThat(multiTermsValid(a),'Prediction symbol provenance needs recovery.');return a.symbol;}
 requireThat(!own(a,'symbol')||dataField(a,'symbol')&&a.symbol===SYMBOL,'Legacy predictions require BTCUSDT.');return SYMBOL;
}
function create(){return {version:1,revision:0,active:null,history:[],receipts:{},graph:null,blockedReason:''}}
function normalize(value){
 if(!object(value))return create();
 for(const a of [value.active,...(Array.isArray(value.history)?value.history:[]),...(object(value.receipts)?Object.values(value.receipts):[])])if(a){if(!stakeReceipt(a))return {...create(),blockedReason:'Prediction stake provenance needs recovery. No payment was made.'};try{predictionDuration(a);predictionSymbol(a)}catch(e){return {...create(),blockedReason:'Prediction duration or symbol provenance needs recovery. No payment was made.'}}}
 const s=copy(value);
 if(s.graph&&Array.isArray(s.graph.candles))s.graph.candles=s.graph.candles.map(row=>{if(!object(row))return row;const clean={...row};delete clean.volume;return clean;});
 if(s.version!==1||!time(s.revision)||!Array.isArray(s.history)||!object(s.receipts))return {...create(),blockedReason:'Market save is unreadable. Export a backup before resetting progress.'};
 s.blockedReason=typeof s.blockedReason==='string'?s.blockedReason:'';
 if(s.active){const a=s.active;try{requireThat(identifier(a.id)&&identifier(a.runId)&&['call','put'].includes(a.direction)&&stakeReceipt(a)&&time(a.startedAt)&&a.deadlineAt===a.startedAt+predictionDuration(a)&&time(a.serverDeadlineAt),'Unreadable pending prediction.');priceUnits(a.entryPrice)}catch(e){s.blockedReason='Pending prediction save needs recovery. No new prediction or automatic payment is allowed.'}}
 return s;
}
function recover(profileState,runMirror){const a=normalize(profileState),b=normalize(runMirror);return b.revision>a.revision?b:a}
function next(state){const s=copy(state);requireThat(!s.blockedReason,s.blockedReason);requireThat(time(s.revision)&&s.revision<Number.MAX_SAFE_INTEGER,'Market revision overflow.');s.revision++;return s}
function status(state,now){requireThat(time(now),'Invalid clock.');const a=state.active;return {phase:state.blockedReason?'unavailable':!a?'idle':now<a.deadlineAt?'active':'awaiting-data',remainingMs:a?Math.max(0,a.deadlineAt-now):0,active:a?copy(a):null}}
function baseQuote(q,symbol){requireThat(supportsSymbol(symbol)&&object(q)&&q.source===SOURCE&&q.symbol===symbol,'Binance public data is unavailable for this symbol.');priceUnits(q.price);requireThat(time(q.openTime)&&q.openTime%1000===0&&q.closeTime===q.openTime+999&&time(q.serverTime)&&time(q.observedAt),'Invalid Binance source timestamp.');requireThat(q.closeTime<q.serverTime,'Binance candle is not yet closed.')}
function validateFreshQuote(q,now,symbol=SYMBOL){baseQuote(q,symbol);requireThat(time(now)&&now-q.observedAt>=-1000&&now-q.observedAt<=QUOTE_MAX_AGE_MS&&Math.abs(q.serverTime-q.observedAt)<=10000&&q.serverTime-q.closeTime<=5000,'Fresh Binance quote required; stale data cannot start a prediction.');return true}
function validateChart(graph,symbol,now){
 requireThat(supportsSymbol(symbol)&&object(graph)&&graph.source===SOURCE&&graph.symbol===symbol&&graph.interval==='1m'&&time(graph.observedAt)&&time(graph.serverTime)&&time(now)&&now-graph.observedAt>=-1000&&now-graph.observedAt<=75000&&Math.abs(graph.serverTime-graph.observedAt)<=10000,'Recent Binance chart unavailable.');
 const rows=graph.candles;requireThat(Array.isArray(rows)&&rows.length>=2&&rows.length<=60&&rows.at(-1)?.closeTime===Math.floor(graph.serverTime/60000)*60000-1,'Binance chart is stale or incomplete.');
  rows.forEach((row,i)=>{
   requireThat(object(row)&&time(row.openTime)&&row.openTime%60000===0&&row.closeTime===row.openTime+59999&&(!i||row.openTime===rows[i-1].openTime+60000),'Binance chart is stale or incomplete.');priceUnits(row.close);
  });
  return true;
 }
function validHalf(x){return Number.isFinite(x)&&Number.isSafeInteger(x*2)}
function centUnits(value){
 const units=Math.round(value*100),nearest=units/100;
 requireThat(Number.isFinite(value)&&Number.isSafeInteger(units)&&(nearest!==0||value===0)&&Math.abs(nearest-value)<=Math.min(1e-12,Number.EPSILON*Math.max(1,Math.abs(value))*4),'Game cash must fit exact cent units.');return units;
}
// Keep the full exact legacy half-unit range; finer banks use integer cents.
function cashDelta(value,delta,centBank){
 if(validHalf(value)){const result=value+delta;requireThat(validHalf(result),'Game cash overflow.');return result;}
 requireThat(centBank,'Game cash must use exact half-dollar units.');
 const units=centUnits(value)+centUnits(delta);
 requireThat(Number.isSafeInteger(units)&&centUnits(units/100)===units,'Game cash overflow.');return units/100;
}
// Deliberately NOT engine.addMoney (which floors): gross returns can end in .5.
function applyBalance(run,delta,centBank=false){
 requireThat(object(run)&&object(run.stats)&&validHalf(delta),'Game cash must use exact half-dollar prediction amounts.');
 const balance=cashDelta(run.money,delta,centBank),earned=cashDelta(run.stats.moneyEarned,Math.max(0,delta),centBank);
 if(delta<0)requireThat(balance>=0,'Predictions require available cash; credit and debt cannot be used.');
 run.money=balance;run.stats.moneyEarned=earned;return run;
}
function start(state,run,p){
 requireThat(!state.blockedReason,state.blockedReason);requireThat(validLevel(p.level)&&p.level>=21,'Stock Market unlocks at actual player Level 21.');
 requireThat(!state.active,'Only one prediction can be active.');requireThat(identifier(p.id)&&!Object.hasOwn(state.receipts,p.id)&&!state.history.some(x=>x.id===p.id),'Prediction ID already used.');
 requireThat(identifier(run?._uiId),'This run needs a stable save ID.');requireThat(['call','put'].includes(p.direction),'Choose Call (up) or Put (down).');
 requireThat(Number.isInteger(p.stake)&&p.stake>=1&&p.stake<=maxStake(p.level),'Stake must be a whole game$ amount from 1 to '+maxStake(p.level)+'.');
 const multi=multiUnlocked(p.level),symbol=multi?p.quote?.symbol:SYMBOL;
 requireThat((validHalf(run.money)?run.money>=p.stake:multi&&centUnits(run.money)>=p.stake*100),'Predictions require available cash; credit and debt cannot be used.');
 requireThat(supportsSymbol(symbol),'Unsupported Binance symbol.');validateFreshQuote(p.quote,p.now,symbol);
 const s=next(state),serverNow=p.quote.serverTime+(p.now-p.quote.observedAt),duration=durationFor(p.level);
 requireThat(time(p.now+duration)&&time(serverNow+duration),'Prediction deadline overflow.');
 s.active={id:p.id,runId:run._uiId,direction:p.direction,stake:p.stake,...(multi?{marketLevel:p.level}:{}),entryPrice:p.quote.price,entryOpenTime:p.quote.openTime,entryCloseTime:p.quote.closeTime,startedAt:p.now,deadlineAt:p.now+duration,serverDeadlineAt:serverNow+duration,source:SOURCE,symbol,dataError:'',lastAttemptAt:0};
 return {state:s,balanceDelta:-p.stake};
}
function settle(state,run,p){
 if(Object.hasOwn(state.receipts,p.id))return {state,balanceDelta:0,receipt:copy(state.receipts[p.id]),duplicate:true};
 const a=state.active;requireThat(a&&a.id===p.id,'Prediction is no longer pending.');requireThat(run?._uiId===a.runId,'Only the origin run can receive this prediction.');requireThat(time(p.now)&&p.now>=a.deadlineAt,'The accepted prediction deadline has not arrived.');baseQuote(p.quote,predictionSymbol(a));
 const open=deadlineOpenTime(a.serverDeadlineAt);requireThat(p.quote.kind==='deadline'&&p.quote.openTime===open&&p.quote.closeTime===open+999&&p.quote.serverTime>=a.serverDeadlineAt,'Exact historical deadline data is not yet available.');
 const comparison=comparePrices(p.quote.price,a.entryPrice),won=a.direction==='call'?comparison>0:comparison<0,status=comparison===0?'tie':won?'won':'lost',payout=status==='tie'?a.stake:won?a.stake*1.5:0;
 const receipt={...copy(a),status,payout,endPrice:p.quote.price,endOpenTime:open,endCloseTime:open+999,settledAt:p.now,reason:status==='tie'?'Equal deadline price: stake refunded.':won?'Correct direction: 1.5× gross return.':'Wrong direction: stake lost.'};
 const s=next(state);s.active=null;s.history.push(receipt);s.receipts[a.id]=copy(receipt);return {state:s,balanceDelta:payout,receipt};
}
function awaitData(state,id,error,now){if(!state.active||state.active.id!==id||state.blockedReason)return state;const s=next(state);s.active.dataError=String(error||'Historical deadline data unavailable.').slice(0,240);s.active.lastAttemptAt=now;return s}
function forfeit(state,reason,now){if(!state.active)return state;requireThat(typeof reason==='string'&&reason.trim().length>0&&time(now),'A readable forfeit reason is required.');const s=next(state),a=s.active,receipt={...a,status:'forfeited',payout:0,endPrice:null,settledAt:now,reason};s.active=null;s.history.push(receipt);s.receipts[a.id]=copy(receipt);return s}
function graphEligible(state,bossesWon){requireThat(time(bossesWon),'Invalid cumulative Boss count.');return !state.blockedReason&&(!state.graph||Math.floor(bossesWon/2)>state.graph.threshold)}
 function recordGraph(state,graph,bossesWon){
  requireThat(graphEligible(state,bossesWon),'Graph refresh is not eligible.');requireThat(object(graph)&&graph.source===SOURCE&&graph.symbol===SYMBOL&&Array.isArray(graph.candles)&&graph.candles.length>=2&&time(graph.observedAt),'Invalid public chart data.');
  const saved=copy(graph);
  /* Volume is a presentation-only Binance field.  Keep it in the UI cache,
     never in the market save, receipt, history, or accounting state. */
  if(Array.isArray(saved.candles))saved.candles=saved.candles.map(row=>{if(!object(row))return row;const clean={...row};delete clean.volume;return clean;});
  const s=next(state);s.graph={...saved,threshold:Math.floor(bossesWon/2)};return s
 }
return Object.freeze({SOURCE,SYMBOL,SYMBOLS,MULTI_LEVEL,DURATION_MS,MULTI_DURATION_MS,QUOTE_MAX_AGE_MS,supportsSymbol,multiUnlocked,hasMultiTerms,durationFor,predictionDuration,predictionSymbol,maxStake,stakeReceipt,create,normalize,recover,status,deadlineOpenTime,comparePrices,measureChange,validateFreshQuote,validateChart,applyBalance,start,settle,awaitData,forfeit,graphEligible,recordGraph});
});
