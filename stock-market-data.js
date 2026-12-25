/* Read-only Binance Spot market-data API. No keys, accounts, writes or synthetic fallback. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./stock-market.js'));else root.BOStockMarketData=factory(root.BOStockMarket)})(typeof globalThis!=='undefined'?globalThis:this,function(M){
'use strict';
const BASE='https://data-api.binance.vision',BASES=Object.freeze([BASE,'https://api.binance.com','https://api1.binance.com']),DOCS='https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints';
function create(options={}){
 const fetcher=options.fetch||globalThis.fetch?.bind(globalThis),now=options.now||Date.now,timeoutMs=options.timeoutMs||8000,clocks=new WeakMap();
 let preferred=0;
 function assertSymbol(symbol){if(!M.supportsSymbol(symbol))throw new Error('Unsupported Binance symbol.');}
 function assertActive(signal){if(signal?.aborted)throw new DOMException('Market request cancelled.','AbortError');}
 async function request(path,parameters={},signal){
  if(!fetcher)throw new Error('Network fetch is unavailable in this browser.');
  const suffix=path+(Object.keys(parameters).length?'?'+new URLSearchParams(parameters):''),order=BASES.map((_,i)=>(preferred+i)%BASES.length);let lastError;
  for(const index of order){
   assertActive(signal);
   const controller=new AbortController(),abort=()=>controller.abort(),timer=setTimeout(abort,timeoutMs);
   signal?.addEventListener('abort',abort,{once:true});
   try{
    const response=await fetcher(BASES[index]+suffix,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!response.ok)throw new Error('Binance public data unavailable (HTTP '+response.status+').');
    const data=await response.json();assertActive(signal);
    if(!data||typeof data!=='object')throw new Error('Invalid Binance data.');preferred=index;return data;
   }catch(e){assertActive(signal);lastError=e.name==='AbortError'?'Binance request timed out.':e.message;}
   finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
  }
  throw new Error('Binance public market endpoints are unreachable. Wi-Fi may be connected while the provider is blocked. Retry after reconnecting; no fictional price will be used. '+String(lastError||''));
 }
 async function fetchClock(signal){const before=now(),data=await request('/api/v3/time',{},signal),observedAt=now();if(!Number.isSafeInteger(data.serverTime)||Math.abs(data.serverTime-observedAt)>10000||observedAt-before>timeoutMs*BASES.length||observedAt<before)throw new Error('Binance clock is stale, or this device clock is inaccurate. Fresh data is required.');return {serverTime:data.serverTime,observedAt}}
 // Only simultaneous reads in the same live session share a clock request. An accepted
 // prediction or settlement still reads a fresh server clock, not the presentation cache.
 function clock(signal){
  if(!signal)return fetchClock();
  if(!clocks.has(signal))clocks.set(signal,fetchClock(signal).finally(()=>clocks.delete(signal)));
  return clocks.get(signal);
 }
 function serverAt(c,at){return c.serverTime+(at-c.observedAt)}
 function candle(row,interval,withVolume=false){
  if(!Array.isArray(row)||row.length<7||!Number.isSafeInteger(row[0])||row[0]<0||row[0]%interval!==0||row[6]!==row[0]+interval-1)throw new Error('Binance returned the wrong candle timestamp.');
  for(const value of row.slice(1,5))M.comparePrices(value,value);
  if(M.comparePrices(row[3],row[1])>0||M.comparePrices(row[1],row[2])>0||M.comparePrices(row[3],row[4])>0||M.comparePrices(row[4],row[2])>0)throw new Error('Binance returned an invalid candle range.');
  const result={openTime:row[0],closeTime:row[6],open:row[1],high:row[2],low:row[3],close:row[4]};
  if(withVolume){
   // Volume is presentation-only. A malformed optional field must not discard
   // the candle (or prevent the default close-price line from rendering).
   try{
    const raw=row[5];
    if((typeof raw==='string'||typeof raw==='number')&&String(raw).trim()!==''){
     const volume=Number(raw);if(Number.isFinite(volume)&&volume>=0)result.volume=raw;
    }
   }catch(_){/* Missing or malformed volume is simply unavailable. */}
  }
  return result;
 }
 async function second(c,openTime,kind,symbol,signal){
  const rows=await request('/api/v3/klines',{symbol,interval:'1s',startTime:openTime,endTime:openTime+999,limit:1},signal);
  if(!Array.isArray(rows)||rows.length!==1)throw new Error('Exact Binance historical second is not yet available.');const row=candle(rows[0],1000),observedAt=now(),serverTime=serverAt(c,observedAt);
  if(row.openTime!==openTime||row.closeTime>=serverTime||observedAt-c.observedAt>timeoutMs)throw new Error('Exact closed Binance second is unavailable; waiting for data.');
  return {source:M.SOURCE,symbol,price:row.close,openTime:row.openTime,closeTime:row.closeTime,observedAt,serverTime,kind};
 }
 async function freshQuote(symbol=M.SYMBOL,signal,independent=false){assertSymbol(symbol);const c=await (independent?fetchClock(signal):clock(signal)),q=await second(c,M.deadlineOpenTime(c.serverTime),'entry',symbol,signal);M.validateFreshQuote(q,now(),symbol);return q}
 async function historicalQuote(serverDeadlineAt,symbol=M.SYMBOL,signal){assertSymbol(symbol);const c=await clock(signal);if(c.serverTime<serverDeadlineAt)throw new Error('Binance has not confirmed the accepted deadline yet.');return second(c,M.deadlineOpenTime(serverDeadlineAt),'deadline',symbol,signal)}
 async function graph(symbol=M.SYMBOL,signal){
  assertSymbol(symbol);
  const c=await clock(signal),endTime=Math.floor(c.serverTime/60000)*60000-1,rows=await request('/api/v3/klines',{symbol,interval:'1m',endTime,limit:60},signal);
  if(!Array.isArray(rows)||rows.length<2||rows.length>60)throw new Error('Recent Binance chart candles unavailable.');const candles=rows.map(row=>candle(row,60000,true)),observedAt=now();
  if(candles.at(-1).closeTime!==endTime||observedAt-c.observedAt>timeoutMs||candles.some((row,i)=>i>0&&row.openTime!==candles[i-1].openTime+60000))throw new Error('Binance chart is stale or incomplete.');
  return {source:M.SOURCE,symbol,interval:'1m',candles,observedAt,serverTime:serverAt(c,observedAt)};
 }
 return Object.freeze({freshQuote,historicalQuote,graph});
}
return Object.freeze({BASE,BASES,DOCS,create});
});
