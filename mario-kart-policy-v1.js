/* Mario Kart World rules. No save writer, clocks, ambient RNG or UI access. */
(function(root,factory){'use strict';const p=factory();if(typeof module==='object'&&module.exports)module.exports=p;else Object.defineProperty(root,'BOMarioKart',{value:p});})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // The state schema now requires the original GO fact. The speed/PM/finish
  // witnesses and run mode keep their own unchanged version and arithmetic.
  const RUN_VERSION=3, STATE_VERSION=2, VERSION=1, ID='mario-kart-world', JOKER='mario_kart_world', CAP=20, COUNTDOWN_MS=3000;
  const FACTOR_SCALE=20000, COIN_UNITS=25000*FACTOR_SCALE, ZERO='0', MAX=Number.MAX_SAFE_INTEGER, MAX_AT=8640000000000000;
  // Persist witnesses by table version, not a received or rounded multiplier.
  // 20,000ths preserve the exact half-basis-point steps between 2 and 10 coins.
  const SPEED_UNITS=Object.freeze([
    20000,20260,20360,20405,20450,20495,20540,20585,20630,20675,20720,
    20752,20784,20816,20848,20880,20912,20944,20976,21008,21040
  ]);
  const KART_SPEED=Object.freeze(SPEED_UNITS.map(n=>n/FACTOR_SCALE));
  const KART_MULT=Object.freeze([
    1.50,1.48,1.46,1.44,1.42,1.40,1.38,1.36,1.34,1.32,1.30,1.28,
    1.26,1.24,1.22,1.20,1.18,1.16,1.14,1.12,1.10,1.08,1.06,1.04
  ]);
  const LUCK_DEN=575, RNG_DEN=4294967296;
  const KART_LUCK=Object.freeze(Array.from({length:24},(_,i)=>(LUCK_DEN+12*i)/LUCK_DEN));
  const FIELDS=['version','stage','controller','bank','coins','carry','place','entryAnte','winAnte','laps','lastLapRound','goAt','paraAtGo','activeMs','splitMs','lastPassive'];
  const SPEED_KEYS=['version','coins','para'];
  const PASSIVE_KEYS=['version','sequence','fromWork','toWork','speed','carryIn','coinsOut','carryOut','capDiscard'];
  const own=(o,k)=>o!=null&&Object.prototype.hasOwnProperty.call(o,k);
  const nat=(n,max=MAX)=>Number.isSafeInteger(n)&&n>=0&&n<=max&&!Object.is(n,-0);
  const check=(ok,message)=>{if(!ok)throw Error('Mario Kart World: '+message);};
  const uid=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(s);
  const placeOK=n=>nat(n,24)&&n>0;
  function fields(o,keys){
    if(!o||![Object.prototype,null].includes(Object.getPrototypeOf(o))||Reflect.ownKeys(o).length!==keys.length)return false;
    return keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return !!d?.enumerable&&own(d,'value');});
  }
  function speedWitness(coins,para){check(nat(coins,CAP)&&typeof para==='boolean','invalid speed input');return {version:VERSION,coins,para};}
  function speedUnits(w){
    check(fields(w,SPEED_KEYS)&&w.version===VERSION&&nat(w.coins,CAP)&&typeof w.para==='boolean','unsupported speed witness');
    const units=SPEED_UNITS[w.coins];return w.para?2*units-FACTOR_SCALE:units;
  }
  const speed=w=>speedUnits(w)/FACTOR_SCALE;
  function mult(place){check(placeOK(place),'invalid place');return KART_MULT[place-1];}
  function luck(place){check(placeOK(place),'invalid place');return KART_LUCK[place-1];}
  function luckNumerator(place){check(placeOK(place),'invalid place');return LUCK_DEN+12*(place-1);}
  function decimalRatio(n){
    check(Number.isFinite(n)&&n>=0,'invalid decimal probability factor');
    const [digits,power='0']=String(n).split('e'),scale=Number(power)-(digits.split('.')[1]?.length||0);
    const a=BigInt(digits.replace('.',''));
    return scale>=0?[a*10n**BigInt(scale),1n]:[a,10n**BigInt(-scale)];
  }
  function scaleAmount(amount,w){
    // Decimal rational of the native JSON amount times units/20,000, with
    // ONE rounding into the native finite Number ledger at its output edge.
    const [n,d]=decimalRatio(amount),u=BigInt(speedUnits(w));
    if(u===BigInt(FACTOR_SCALE))return amount;
    return Number((n*u*5n).toString()+'e-'+(d.toString().length+4));
  }
  function faucetThreshold(now,anchor,end,bonusMs,w){
    const u=BigInt(speedUnits(w)),[a,b,c,h]=[now,anchor,end,bonusMs].map(decimalRatio);
    const d=[a,b,c,h].reduce((d,[,q])=>q>d?q:d,1n),work=([n,q])=>n*(d/q);
    const deadline=(work(b)-work(h))*u+(work(c)-work(b))*BigInt(FACTOR_SCALE),raw=deadline-work(a)*u;
    // Exact cross-product eligibility. Only the displayed remaining time is
    // fractional; the deadline is the first eligible integer UTC millisecond.
    const den=d*u,edge=deadline>=0n?(deadline+den-1n)/den:deadline/den;
    return {ready:raw<=0n,remainingMs:raw<=0n?0:Number(raw)/Number(den),effectiveNextClaimAt:Number(edge)};
  }
  function below(draw,n,d){
    check(Number.isFinite(draw)&&draw>=0&&draw<1&&typeof n==='bigint'&&n>=0n&&typeof d==='bigint'&&d>0n,'invalid roll threshold');
    const i=draw*RNG_DEN;
    // Both shipped RNGs use the same exact unsigned-32-bit grid. Accept a
    // decimal fraction too, so boundary fixtures can name the exact cutoff.
    if(Number.isInteger(i))return BigInt(i)*d<n*BigInt(RNG_DEN);
    const [a,b]=decimalRatio(draw);return a*d<n*b;
  }
  function favorable(place,p){
    check(Number.isFinite(p)&&p>=0&&p<=1,'invalid favorable probability');
    const [n,d]=decimalRatio(p);return Math.min(1,Number(n*BigInt(luckNumerator(place)))/Number(d*BigInt(LUCK_DEN)));
  }
  function shopCoins(cents){check(nat(cents),'Shop price needs exact final cents');return cents>950?CAP:Math.ceil(cents/50);}
  function countText(coins){check(nat(coins,CAP),'invalid race balance');return String(coins).padStart(2,'0');}
  // 0.04 coins/s = one coin per 25,000ms, before the exact table factor.
  // Saved decimal digits represent weighted ms (1/500,000,000 of a coin).
  // Use strings to preserve even sub-millisecond native GS work and its carry;
  // no binary rounding or recomputing an old fraction at a new purse speed.
  function decimal(raw){
    check(typeof raw==='string'&&raw.length<=338&&/^(?:0|[1-9][0-9]{0,12})(?:\.[0-9]{0,323}[1-9])?$/.test(raw),'invalid exact purse/work decimal');
    const [whole,fraction='']=raw.split('.');return [BigInt(whole+fraction),10n**BigInt(fraction.length)];
  }
  function printExact(n,d){
    const whole=String(n/d),f=n%d;
    return f===0n?whole:whole+'.'+String(f).padStart(String(d).length-1,'0').replace(/0+$/,'');
  }
  function exactWork(base,added=0){
    check(nat(base,1800000)&&Number.isFinite(added)&&added>=0&&added<=1800000,'invalid Passive Money work components');
    const [n,d]=decimalRatio(added);check(BigInt(base)*d+n<=1800000n*d,'Passive Money work outside the native session');
    return printExact(BigInt(base)*d+n,d);
  }
  function purse(coins,carry){
    if(!nat(coins,CAP)||coins===CAP&&carry!==ZERO)return false;
    try {const [n,d]=decimal(carry);return n<BigInt(COIN_UNITS)*d;}catch(_){return false;}
  }
  function replayPassive(w){
    check(fields(w,PASSIVE_KEYS)&&w.version===VERSION&&nat(w.sequence)&&w.sequence>0,'invalid Passive Money work witness');
    const r=creditWork(w.fromWork,w.toWork,w.speed,w.carryIn);
    check(w.coinsOut===r.coins&&w.carryOut===r.carry&&w.capDiscard===r.discarded&&!Object.is(w.coinsOut,-0)&&!Object.is(w.carryOut,-0),'paid amount or overflow differs from replay');
    return r;
  }
  function workGain(from,to){
    const [a,b]=decimal(from),[c,d]=decimal(to),den=b>d?b:d,gained=c*(den/d)-a*(den/b);
    check(gained>0n&&c<=1800000n*d,'nonpositive or out-of-session Passive Money work');return [gained,den];
  }
  function assertWorkAdvance(from,to){workGain(from,to);return true;}
  function creditWork(from,to,speed,carry){
    const u=BigInt(speedUnits(speed));check(purse(speed.coins,carry),'invalid input purse');
    const [gained,d]=workGain(from,to),[e,f]=decimal(carry),den=d>f?d:f;
    const unit=BigInt(COIN_UNITS)*den,value=BigInt(speed.coins)*unit+e*(den/f)+gained*(den/d)*u,bound=BigInt(CAP)*unit;
    const kept=value>bound?bound:value;
    return {coins:Number(kept/unit),carry:printExact(kept%unit,den),discarded:printExact(value-kept,den)};
  }
  function validPassive(w){try{replayPassive(w);return true;}catch(_){return false;}}
  function passiveAward(k,sequence,fromWork,toWork,speed){
    check(isLive(k)&&typeof k.paraAtGo==='boolean'&&speed?.coins===k.coins&&speed.para===k.paraAtGo,'Passive Money conversion needs its starting purse and locked GO speed');
    const r=creditWork(fromWork,toWork,speed,k.carry);
    const w={version:VERSION,sequence,fromWork,toWork,speed:speedWitness(speed.coins,speed.para),carryIn:k.carry,coinsOut:r.coins,carryOut:r.carry,capDiscard:r.discarded};
    replayPassive(w);return w;
  }
  function validState(k){
    if(!fields(k,FIELDS)||k.version!==STATE_VERSION||!purse(k.coins,k.carry)||!placeOK(k.place)||!nat(k.entryAnte,MAX-10)||!nat(k.winAnte)||!(k.entryAnte<=8&&k.winAnte===8||k.entryAnte>=9&&k.winAnte===k.entryAnte+10)||!nat(k.laps)||!nat(k.lastLapRound)||k.laps>k.lastLapRound||(k.laps===0)!==(k.lastLapRound===0)||!nat(k.activeMs)||(k.splitMs!==null&&!nat(k.splitMs,k.activeMs)))return false;
    if(k.laps>k.winAnte-k.entryAnte+1)return false;
    if(isLive(k)?typeof k.paraAtGo!=='boolean':k.paraAtGo!==null)return false;
    if(k.stage==='retired')return k.controller===null&&k.bank===null&&k.coins===0&&k.carry===ZERO&&k.splitMs===null&&k.lastPassive===null&&(nat(k.goAt,MAX_AT)||k.goAt===null&&k.activeMs===0&&k.laps===0);
    if(k.stage==='finished')return nat(k.goAt,MAX_AT)&&k.controller===null&&k.bank===null&&k.coins===0&&k.carry===ZERO&&k.laps===k.winAnte-k.entryAnte+1&&k.splitMs===null&&k.lastPassive===null;
    if(!Number.isFinite(k.bank)||Math.abs(k.bank)>1e12||Object.is(k.bank,-0))return false;
    if(k.stage==='grid')return uid(k.controller)&&k.coins===5&&k.carry===ZERO&&k.place===24&&k.laps===0&&k.goAt===null&&k.activeMs===0&&k.splitMs===null&&k.lastPassive===null;
    if(!nat(k.goAt,MAX_AT))return false;
    return isLive(k)&&uid(k.controller)&&(k.stage==='racing'||k.splitMs===null)&&(k.lastPassive===null||validPassive(k.lastPassive)&&k.lastPassive.speed.para===k.paraAtGo);
  }
  function grid(controller,entryAnte,endless,bank=0){
    check(uid(controller)&&nat(entryAnte,MAX-10)&&typeof endless==='boolean'&&(endless?entryAnte>=9:entryAnte<=8),'invalid starting grid');
    const state={version:STATE_VERSION,stage:'grid',controller,bank,coins:5,carry:ZERO,place:24,entryAnte,winAnte:endless?entryAnte+10:8,laps:0,lastLapRound:0,goAt:null,paraAtGo:null,activeMs:0,splitMs:null,lastPassive:null};
    check(validState(state),'the frozen Bank balance cannot safely enter a race');return state;
  }
  function go(k,at,paraAtGo){check(validState(k)&&k.stage==='grid'&&nat(at,MAX_AT)&&typeof paraAtGo==='boolean','GO requires its original saved grid and physical Para sample');return {...k,stage:'racing',goAt:at,paraAtGo};}
  function addTime(k,ms){check(k?.stage==='racing'&&nat(ms)&&nat(k.activeMs+ms),'invalid visible race segment');return {...k,activeMs:k.activeMs+ms};}
  function flag(k){check(validState(k)&&k.stage==='racing','finish line needs an active race');return {...k,stage:'flagged',splitMs:null};}
  function finish(k){
    check(validState(k)&&k.stage==='flagged'&&k.laps===k.winAnte-k.entryAnte+1,'results require a completed race');
    return {...k,stage:'finished',controller:null,bank:null,coins:0,carry:ZERO,paraAtGo:null,splitMs:null,lastPassive:null};
  }
  function retire(k){check(validState(k)&&(k.stage==='grid'||isLive(k)),'only an open race can retire');return {...k,stage:'retired',controller:null,bank:null,coins:0,carry:ZERO,paraAtGo:null,splitMs:null,lastPassive:null};}
  function isLive(k){return k?.stage==='racing'||k?.stage==='flagged';}
  function nextPlace(place,plays,ms){
    check(placeOK(place)&&nat(plays)&&plays>0&&nat(ms),'invalid split');
    // Every clear advances. Quick clears gain extra places based independently
    // on hands used and real visible time since the Blind began.
    return Math.max(1,place-1-Number(plays<=2)-Number(plays===1)-Number(ms<=30000));
  }
  function boxes(place,draw){
    // At 1st: 3/15 for two, 5/15 for one, 7/15 for none. These events are
    // exclusive and both box outcomes are favorable; share one native-free draw.
    const n=BigInt(luckNumerator(place)),t=8n*n+7n*BigInt(LUCK_DEN);
    return below(draw,3n*n,t)?2:below(draw,8n*n,t)?1:0;
  }
  /* Presentation-only decision: does this run own the kart Joker? Pure over the
     joker lists, so no renderer, DOM, storage or clock is consulted. */
  function pixelate(jokers){
    check(Array.isArray(jokers),'invalid joker list');
    return jokers.some((j)=>!!j&&typeof j==='object'&&j.id===JOKER);
  }
  function lapDraw(seed,controller,round,ordinal){
    check(typeof seed==='string'&&uid(controller)&&nat(round)&&round>0&&nat(ordinal,64),'invalid seeded lap identity');
    const key=JSON.stringify(['mkw-lap-v1',seed,controller,round,ordinal]);
    let h=2166136261;
    for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619);
    h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);
    return ((h^(h>>>16))>>>0)/RNG_DEN;
  }
  return Object.freeze({RUN_VERSION,VERSION,ID,JOKER,CAP,COUNTDOWN_MS,FACTOR_SCALE,COIN_UNITS,ZERO,LUCK_DEN,KART_SPEED,KART_MULT,KART_LUCK,speedWitness,speedUnits,speed,scaleAmount,faucetThreshold,mult,luck,luckNumerator,decimalRatio,below,favorable,shopCoins,countText,exactWork,assertWorkAdvance,replayPassive,validPassive,passiveAward,validState,grid,go,addTime,flag,finish,retire,isLive,nextPlace,boxes,lapDraw,pixelate});
});
