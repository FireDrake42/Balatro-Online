/* Pure replay for the NEW optional PROFILE receipt, never for expInterest.
 * One bounded batch, one actual effect/admission time, a separate work cursor.
 * Authority over the whole source image and its work token stays in the host. */
(function(root,factory){'use strict';const n=typeof module==='object'&&module.exports,api=factory(n?require('./compound-interest-policy-v1'):root.BOCompoundInterestPolicy,()=>n?require('./progression'):root.BOProgress,()=>n?require('./xp-cost-policy'):root.BOXPCostPolicy,()=>n?require('./emerald-slots'):root.BOEmeraldSlots,()=>n?require('./engine'):root.BO,()=>n?require('./cloud-save-r172').playerRank:root.BOCloudSave?.playerRank,()=>n?require('./native-profile-host-r172').PLAYER_XP_CONFIG:root.BONativeProfileHost?.PLAYER_XP_CONFIG,()=>n?require('./game-speed'):root.BOGameSpeed,()=>(n?require('./bankroll'):root.BOBankroll)?.SkillTree);if(n)module.exports=api;else root.BOCompoundInterestReceipt=api;})(typeof globalThis!=='undefined'?globalThis:this,function(P,player,cost,slots,engine,rank,rules,speed,tree){'use strict';
 const MAX=Number.MAX_SAFE_INTEGER,MAX_BATCH=12,VERSION=2,LEGACY_VERSION=1,BRANCH_VERSION=3,BRANCH_BATCH=36,STREAK_START=1000,KEY='compoundInterest';
 const check=(v,m)=>{if(!v)throw Error('Compound Interest receipt: '+m);};
 const own=(a,k)=>a!=null&&Object.hasOwn(a,k),record=o=>!!o&&typeof o==='object'&&!Array.isArray(o),clone=a=>JSON.parse(JSON.stringify(a)),raw=a=>JSON.stringify(a),same=(a,b)=>raw(a)===raw(b);
 const integer=(n,min=0,max=MAX)=>Number.isSafeInteger(n)&&n>=min&&n<=max&&!Object.is(n,-0), amount=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=MAX&&!Object.is(n,-0);
 const seed=n=>integer(n,1,0xffffffff),stamp=n=>P.time(n)&&!Object.is(n,-0),level=n=>integer(n,20,100);
 function fields(o,keys){check(o&&[Object.prototype,null].includes(Object.getPrototypeOf(o))&&Reflect.ownKeys(o).length===keys.length,'unexpected record shape');for(const k of keys){const d=Object.getOwnPropertyDescriptor(o,k);check(d?.enumerable&&own(d,'value'),'missing data field '+k);}}
 function data(o){cost().data(o);}
 function list(a,max){check(Array.isArray(a)&&Object.getPrototypeOf(a)===Array.prototype&&a.length<=max&&Reflect.ownKeys(a).length===a.length+1,'invalid bounded receipt list');for(let i=0;i<a.length;i++){const d=Object.getOwnPropertyDescriptor(a,i);check(d?.enumerable&&own(d,'value'),'sparse receipt list');}}
 function acheck(a){const w=own(a,'world');fields(a,w?['at','ms','units','world']:['at','ms','units']);check(stamp(a.at)&&P.cadence(a.ms)&&P.rate(a.units)&&(!w||a.world==='ocean'),'invalid anchor');}
 /* The world is read through the validated engine reader, never the raw field:
  * a corrupt record falls back to the neutral world instead of rejecting a save. */
 function worldOf(p){const r=engine()?.readWorld?.(p);return r?.area==='ocean'?'ocean':undefined;}
 function coverage(p){check(level(p?.level)&&amount(p.xp)&&amount(p.totalXp),'actual eligible saved Player bank required');return {level:p.level,xp:p.xp,totalXp:p.totalXp};}
 function legacySeed(p){const e=p.expInterest;return (e?.version===4||e?.version===5)&&seed(e.rng)?e.rng:null;}
 function init(p,at,entropy){
  const b=coverage(p.progression),old=legacySeed(p),rng=old??entropy,world=worldOf(p),anchor=P.anchor(at,P.interval(b.level),P.INITIAL,world);check(!own(p,KEY)&&seed(rng),'new epoch needs one original seed');
  return {version:VERSION,origin:{...b,at,rng,seedFrom:old===null?'native':'legacy',...(world?{world}:{})},rev:1,seq:0,work:0,paid:0,lifetime:b.totalXp,costSource:null,rng,at,anchor,shifts:[],last:null};
 }
 /* v3 (v19-96) is entered once, only after the player accepts the notice.
  * It changes no balance: rev and at advance so a stale tab cannot match. */
 function upgrade(q,at){
  check(q&&q.version<BRANCH_VERSION&&at>q.at&&stamp(at)&&integer(q.rev+1),'one confirmed upgrade of an existing record required');
  return {...q,version:BRANCH_VERSION,rev:q.rev+1,at,streak:0,upgrade:{at,from:q.version}};
 }
 /* Payment terms are frozen in the receipt. Units: 0.0001 %. Only the bought Skill
  * Tree counts; rented pets do not. They keep their own Player XP rules. */
 const TERMS=['skill','payout','hot','lucky','head','speed'],unit=n=>Math.round(n*10000);
 function termsOf(fx){return {skill:unit(fx.xpPct),payout:unit(fx.interestXpPct),hot:unit(fx.interestStreakPct),lucky:unit(fx.interestLuckyPct),head:fx.interestHeadStart,speed:fx.interestMomentum?200+50*fx.interestSpeedCap:0};}
 let most=null;
 function maxTerms(){if(!most){const t=tree(),levels={};for(const n of t.nodes)levels[n.id]=n.maxLevel;most=termsOf(t.fxFor({version:t.VERSION,levels}));}return most;}
 function terms(p){return termsOf(tree().fxFor(own(p,'bankrollSkillTree')?p.bankrollSkillTree:undefined));}
 function checkTerms(t){const m=maxTerms();fields(t,TERMS);for(const k of TERMS)check(integer(t[k],0,m[k]),'invalid frozen payment term '+k);check([0,200,250].includes(t.speed),'invalid frozen speed');}
 function shift(q,at,ms,world){
  check(at>=q.at&&ms<q.anchor.ms&&q.shifts.length<80&&integer(q.rev+1),'interval boundary must follow actual level progress');
  /* A world transition is recorded only when it really changes, so an unchanged
   * world keeps the shipped shift shape byte for byte. */
  const w=world==='ocean'?'ocean':'none',change=w!==(q.anchor.world??'none');
  return {...q,rev:q.rev+1,at,anchor:P.next(q.anchor,at,ms,change?w:undefined),shifts:[...q.shifts,change?{at,ms,world:w}:{at,ms}]};
 }
 const matchCostId=id=>typeof id==='string'&&/^compound-interest:([1-9][0-9]*)$/.exec(id);
 function costWitness(a,v){if(a===null)return;fields(a,['id','at','slot','amount']);const m=matchCostId(a.id),n=m&&Number(m[1]);slotCheck(a.slot);check(integer(n,1,v.seq)&&stamp(a.at)&&a.at<=v.at&&amount(a.amount)&&a.amount>0&&a.amount<=v.paid,'invalid native cost activation witness');}
 function witnessCost(a){return a?.kind==='compound-interest'?{id:a.id,at:a.at,slot:clone(a.slot),amount:a.amount}:null;}
 function cursor(q){return {rev:q.rev,seq:q.seq,work:q.work,paid:q.paid,lifetime:q.lifetime,costSource:q.costSource,rng:q.rng,at:q.at,anchor:q.anchor,...(q.version>=BRANCH_VERSION?{streak:q.streak}:{})};}
 function validateCursor(v){const b=own(v,'streak');fields(v,['rev','seq','work','paid','lifetime','costSource','rng','at','anchor',...(b?['streak']:[])]);check(!b||integer(v.streak,0,v.seq),'invalid payment streak');acheck(v.anchor);check(integer(v.rev,1)&&integer(v.seq)&&integer(v.work)&&amount(v.paid)&&amount(v.lifetime)&&v.lifetime>=v.paid&&(v.seq===0?v.paid===0:v.paid>0)&&seed(v.rng)&&stamp(v.at)&&v.at>=v.anchor.at&&v.seq<v.rev*(b?BRANCH_BATCH:MAX_BATCH)&&Math.ceil(v.work/1e7)<=v.seq&&Math.floor(v.work/(b?4e4:1e5))>=v.seq,'invalid earnings/work/RNG cursor');costWitness(v.costSource,v);}
 function slotCheck(s){fields(s,['id','generation']);check([1,2,3].includes(s.id)&&typeof s.generation==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s.generation),'original slot generation required');}
  function jokerTerms(s){return !s||s.phase==='lost'?1:Math.min(MAX,Math.pow(1.2,s.exp));}
  const kart=()=>typeof module==='object'&&module.exports?require('./mario-kart-policy-v1'):globalThis.BOMarioKart;
  function originSource(p,r,s,now){
   slotCheck(s);const projected=r===null?null:{id:r._uiId||null,phase:r.phase,exp:r.phase==='lost'?0:r.jokers.filter(j=>j.id==='exp_joker'&&!(j.disabled||j.permanentDisabled||j.perishable&&j.perishTally<=0)).length};
   check(!engine().isLabMarked(r)&&jokerTerms(projected)===engine().xpMultiplier(r),'original physical RUN Joker projection changed');
   if(engine().kartLive(r)){
    check(engine().validateRunVersion(r),'original complete Kart RUN is invalid');
    projected.kart={version:1,controller:r.kart.controller,goAt:r.kart.goAt,speed:engine().kartSpeedSource(r)};
   }
  return {slot:clone(s),at:now,run:projected,rank:own(p,'playerRank')?clone(p.playerRank):null,potions:own(p,'potions')?clone(p.potions):null,pokerEvents:own(p,'emeraldPokerEvents')?clone(p.emeraldPokerEvents):null,slots:own(p,'emeraldSlots')?clone(p.emeraldSlots):null,gameSpeed:own(p,'gameSpeed')?clone(p.gameSpeed):null};
 }
 function readRank(s){check(typeof rank()?.read==='function','matching committed rank model required');return rank().read(s===null?{}:{playerRank:s});}
 function sourceConfig(s){
  const branch=own(s,'terms');fields(s,['slot','at','run','rank','potions','pokerEvents','slots','gameSpeed',...(branch?['terms']:[])]);if(branch)checkTerms(s.terms);slotCheck(s.slot);check(stamp(s.at),'original integer wall acceptance time required');
   if(s.run!==null){fields(s.run,own(s.run,'kart')?['id','phase','exp','kart']:['id','phase','exp']);check((s.run.id===null||typeof s.run.id==='string'&&s.run.id.length<=1024)&&['select','play','cashout','shop','pack','won','lost','boss-rush-won'].includes(s.run.phase)&&integer(s.run.exp,0,20000)&&(s.run.phase!=='lost'||s.run.exp===0),'invalid original RUN XP terms');}
   const k=s.run?.kart;
   if(own(s.run,'kart')){fields(k,['version','controller','goAt','speed']);check(k.version===1&&typeof k.controller==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(k.controller)&&stamp(k.goAt)&&k.goAt<=s.at&&s.run.id&&['select','play','cashout','shop','pack'].includes(s.run.phase),'invalid original racing speed source');kart().speedUnits(k.speed);}
  if(s.gameSpeed!==null)check(speed()?.validate(s.gameSpeed),'invalid historical Game Speed window');
  const config={...rules(),now:s.at,levelInterestPolicy:2,sourceKind:'compound-interest',xpSource:'interest',jokerXpMultiplier:jokerTerms(s.run),extraRewardMultiplier:slots().effectsAt(s.slots===null?undefined:s.slots,s.at,'interest').xpMultiplier,...(s.potions===null?{}:{potionState:s.potions}),...(s.pokerEvents===null?{}:{pokerEvents:s.pokerEvents})};
   check(config.costOverrides,'native Player cost policy unavailable');const rr=readRank(s.rank);return {config,goodPro:rr.tier>=7,royal:rr.tier>=12,kartSpeed:k?.speed};
 }
 // Capture only the bounded cost-provenance input, not a nested old receipt or
 // an unrelated whole profile. PG validates the snapshot again in live/replay.
  function snapshot(p,progression,config,source,n){
  // An existing typed policy cannot open a new source snapshot. It was
  // already checked on the actual whole source bank (not this projection).
  if(progression.xpDiscountSavings&&typeof progression.xpDiscountSavings==='object')return null;
  const beforeProfile={progression};for(const key of ['emeraldPoker','pokerLevelRewards','emeraldSlots'])if(own(p,key))beforeProfile[key]=p[key];
   return player().captureCostContext(progression,{...config,costContext:{beforeProfile,slot:source.slot,at:source.at,id:'compound-interest:'+n}}).snapshot;
  }
   function scaledPayment(p,cfg,paid,awarded,native,w){
    if(!w)return null;
    const a=kart().scaleAmount(native,w),bank=p.xp+a,total=p.totalXp+a;
    // Keep the original growth and receipt bounds. Do not cap the intermediate
    // bank: native level settlement can spend it before saved-bank coverage.
    if(!(a>native&&amount(a)&&bank>p.xp&&total>p.totalXp&&amount(paid+a)&&paid+a>paid&&amount(awarded+a)))return null;
   const draft=clone(p),config={...cfg,extraRewardMultiplier:1};
   try{
    const baseline=player().normalize(draft,config).totalXp,s=player().addAwardedXp(draft,a,undefined,config);
    return s.awardedXp===a&&coverage(draft).totalXp>baseline?{draft,summary:s}:null;
   }catch(_){return null;}
  }
  function settle(before,prior,source,limit,readSnapshot,allowOceanic,budget){
   const {config,goodPro,royal,kartSpeed}=sourceConfig(source),clock=P.project(prior.anchor,source.at),rows=[];let p=clone(before);
  check(clock.valid&&prior.anchor.ms>=P.interval(coverage(before).level)&&before.totalXp>=prior.lifetime&&same(witnessCost(before.xpDiscountSavings?.activation),prior.costSource),'impossible real/cadence/earnings preimage');
  const T=source.terms,start=T?STREAK_START-T.head:0;let streak=prior.streak,luckyPayments=0;check(!!T===own(prior,'streak'),'payment terms and streak must appear together');
  let rng=prior.rng,work=prior.work,paid=prior.paid,lifetime=prior.lifetime,costSource=prior.costSource,awardedXp=0,baseAwardedXp=0,criticalAwardedXp=0,criticalPayments=0,superCriticalPayments=0,oceanicPayments=0,oceanicAwardedXp=0;
  for(let i=0;i<limit&&p.xp>0;i++){
   const due=T?P.pacedTarget(prior.anchor.ms,streak,start,T.speed):P.target(prior.anchor.ms);if(budget!==undefined&&work+due-prior.work>budget)break;
   const base=p.xp*P.fraction(clock.units)*config.jokerXpMultiplier*player().earnedXpMultiplier(p.level)*player().pokerXpMultiplier(config),c=P.crit(p.level);
   check(base>0&&amount(base),'native positive payment is not representable');
   if(c.chance)rng=P.draw(rng);
   const critical=c.chance>0&&rng/4294967296<c.chance,superCritical=critical&&goodPro&&P.superCrit(rng,allowOceanic&&royal?P.SUPER_CRIT_ROYAL_RATE:1000),oceanic=allowOceanic&&royal&&!critical&&P.oceanic(rng),lucky=!!T&&!critical&&!oceanic&&P.lucky(rng,prior.seq+i+1,T.lucky),hot=!!T&&T.speed>0&&streak>=start,plain=base*(critical?c.factor:1)*(superCritical?10:1)*(oceanic?3:1),pay=T?plain*(1+T.skill/1e6)*(1+(T.payout+(hot?T.hot:0))/1e6)*(lucky?2:1):plain;
   const seq=prior.seq+i+1,costSnapshot=readSnapshot(i,p,config),cfg={...config,costContext:{slot:source.slot,at:source.at,id:'compound-interest:'+seq,snapshot:costSnapshot}},bank=p.xp,total=p.totalXp;
   check(amount(pay)&&bank+pay*config.extraRewardMultiplier>bank&&total+pay*config.extraRewardMultiplier>total,'native Player balances cannot represent this payment');
    const scaled=scaledPayment(p,cfg,paid,awardedXp,pay*config.extraRewardMultiplier,kartSpeed);let s;
    if(scaled){p=scaled.draft;s=scaled.summary;}
    else{
     const baseline=player().normalize(p,cfg).totalXp;s=player().addAwardedXp(p,pay,undefined,cfg);
     check(s.awardedXp===pay*config.extraRewardMultiplier&&coverage(p).totalXp>baseline,'native lifetime growth is not representable');
    }
   rows.push({snapshot:costSnapshot,award:s.awardedXp,critical,superCritical,...(allowOceanic?{oceanic}:{}),...(T?{lucky}:{})});
   work+=due;if(T){streak=T.speed>0?streak+1:0;if(lucky)luckyPayments++;}const nextPaid=paid+s.awardedXp;check(nextPaid>paid,'cumulative interest growth cannot be represented');paid=nextPaid;lifetime=p.totalXp;costSource=witnessCost(p.xpDiscountSavings?.activation);
   awardedXp+=s.awardedXp;baseAwardedXp+=base;if(critical){criticalPayments++;criticalAwardedXp+=s.awardedXp;}if(superCritical)superCriticalPayments++;if(oceanic){oceanicPayments++;oceanicAwardedXp+=s.awardedXp;}
   check(integer(seq,1)&&integer(work,1)&&amount(paid)&&amount(lifetime)&&amount(awardedXp)&&amount(baseAwardedXp),'receipt capacity reached');
   // A previous level's surplus cannot finance even one successor payment.
   if(P.interval(p.level)!==prior.anchor.ms)break;
  }
  const to=P.interval(p.level),anchor=to===prior.anchor.ms?prior.anchor:P.next(prior.anchor,source.at,to);
  return {rows,progression:p,after:coverage(p),anchor,rng,work,paid,lifetime,costSource,awardedXp,baseAwardedXp,criticalAwardedXp,criticalPayments,superCriticalPayments,oceanicPayments,oceanicAwardedXp,...(T?{streak,luckyPayments}:{})};
 }
 /* Work to wait for before the next save: whole payouts that add up to at least one
  * ordinary interval, so a faster streak never saves more often than no streak. */
 const WORK_CAP=1e7;
 function due(p){return plan(p).work;}
 /* What the next save will hold. The screen reads this too, so its numbers
  * and the real payments always come from the same place. */
 function plan(p){
  const q=p[KEY],base=P.target(q.anchor.ms),plain={work:base,count:1,upgraded:q.version>=BRANCH_VERSION,terms:null,streak:0,start:0,hot:false,share:P.PACE_ONE,factor:1};
  if(!plain.upgraded)return plain;
  const T=terms(p),start=STREAK_START-T.head,hot=T.speed>0&&q.streak>=start,out={...plain,terms:T,streak:q.streak,start,hot,share:P.pace(q.streak,start,T.speed),factor:(1+T.skill/1e6)*(1+(T.payout+(hot?T.hot:0))/1e6)};
  if(T.speed===0)return out;
  let work=0,count=0;for(;count<BRANCH_BATCH&&work<base;count++){const step=P.pacedTarget(q.anchor.ms,q.streak+count,start,T.speed);if(work+step>WORK_CAP)break;work+=step;}
  return {...out,work,count};
 }
 function advance(p,run,slot,at,budget){
  const q=p[KEY];check(q&&integer(budget,1,WORK_CAP)&&integer(q.rev+1)&&at>q.at,'payment needs an advancing accepted time and bounded work');
  const prior=cursor(q),target=P.target(prior.anchor.ms),branch=q.version>=BRANCH_VERSION,limit=branch?(budget>=due(p)?BRANCH_BATCH:0):Math.min(MAX_BATCH,Math.floor(budget/target));
  if(!limit||p.progression.xp===0)return {ok:true,unchanged:true};
  const source={...originSource(p,run,slot,at),...(branch?{terms:terms(p)}:{})},before=p.progression,royal=readRank(own(p,'playerRank')?p.playerRank:null).tier>=12,allowOceanic=q.version>=2||royal,r=settle(before,prior,source,limit,(_i,b,c)=>snapshot(p,b,c,source,prior.seq+_i+1),allowOceanic,branch?budget:undefined);
  const payments=r.rows.length;check(payments>0,'nonempty native paid batch required');
  const next={...q,version:branch?q.version:allowOceanic?2:q.version,rev:q.rev+1,seq:q.seq+payments,work:r.work,paid:r.paid,lifetime:r.lifetime,costSource:r.costSource,rng:r.rng,at,anchor:r.anchor,...(branch?{streak:r.streak}:{}),shifts:[],last:{prior,source,before:clone(before),rows:r.rows,after:r.after}};
  return {ok:true,unchanged:false,state:next,progression:r.progression,fromLevel:before.level,toLevel:r.after.level,payments,consumedWork:r.work-q.work,switched:r.anchor.ms!==q.anchor.ms,awardedXp:r.awardedXp,baseAwardedXp:r.baseAwardedXp,critical:r.criticalPayments>0,criticalAwardedXp:r.criticalAwardedXp,criticalPayments:r.criticalPayments,superCriticalPayments:r.superCriticalPayments,oceanicPayments:r.oceanicPayments,oceanicAwardedXp:r.oceanicAwardedXp,...(branch?{luckyPayments:r.luckyPayments,streak:r.streak}:{})};
 }
 // Cache only identical, already checked data, never a caller's object or a
 // whole-profile verdict. Whole/mirror coverage is independently checked below.
 const cache=new Map();let replayEnvironment=[];
 function foldHash(v){let a=2166136261>>>0,b=2246822507>>>0;for(let i=0;i<v.length;i++){const c=v.charCodeAt(i);a=Math.imul(a^c,16777619)>>>0;b=Math.imul(b^c,2246822519)>>>0}const pad=n=>{const t=(n>>>0).toString(36);return '0000000'.slice(t.length)+t};return pad(a)+pad(b)}
 function hasFoldReceipt(p,id){if(record(p?.receipts)&&p.receipts[id]===true)return true;const f=p?.receiptsFold;return typeof f==='string'&&f.length>0&&(f+'|').indexOf('|'+foldHash(id)+'|')!==-1}
 function normalizeProgression(pg){return player().normalize(pg,{...rules(),levelInterestPolicy:2})}
 function canonicalState(q){
  if(!record(q)||!own(q,'last')||q.last===null)return q;
  if(!record(q.last)||!own(q.last,'before'))return q;
  const before=normalizeProgression(q.last.before);
  return {...q,last:{...q.last,before}};
 }
 function replay(last,allowOceanic=false){
  fields(last,['prior','source','before','rows','after']);const branch=own(last.source,'terms');check(!branch||allowOceanic,'payment terms need a branch record');list(last.rows,branch?BRANCH_BATCH:MAX_BATCH);check(last.rows.length>0,'empty paid proof');
  validateCursor(last.prior);check(last.source.at>last.prior.at,'acceptance must advance real clock');
  for(const row of last.rows)fields(row,branch?['snapshot','award','critical','superCritical','oceanic','lucky']:allowOceanic?['snapshot','award','critical','superCritical','oceanic']:['snapshot','award','critical','superCritical']);
  fields(last.after,['level','xp','totalXp']);data(last);
  const before=normalizeProgression(last.before);
   const environment=[player(),cost(),slots(),rank(),rules(),speed(),kart()];if(environment.length!==replayEnvironment.length||!environment.every((model,i)=>model===replayEnvironment[i])){cache.clear();replayEnvironment=environment;}
  const key=(allowOceanic?'v2|':'v1|')+raw({...last,before});let r=cache.get(key);
  if(!r){const played=settle(before,last.prior,last.source,last.rows.length,i=>last.rows[i].snapshot,allowOceanic);check(same(played.after,last.after)&&same(played.rows,last.rows),'paid Player evidence disagrees with native replay');r={anchor:played.anchor,rng:played.rng,work:played.work,paid:played.paid,lifetime:played.lifetime,costSource:played.costSource,streak:played.streak};if(cache.size>=3)cache.delete(cache.keys().next().value);cache.set(key,r);}
  return r;
 }
 function read(p,whole=true){
   const activation=p?.progression?.xpDiscountSavings?.activation,d=Object.getOwnPropertyDescriptor(p||{},KEY);if(!d){check(activation?.kind!=='compound-interest','native cost activation needs its whole Compound Interest record');return null;}check(d.enumerable&&own(d,'value'),'record must be own native data');const q=d.value;
  const branch=q?.version===BRANCH_VERSION;fields(q,['version','origin','rev','seq','work','paid','lifetime','costSource','rng','at','anchor','shifts','last',...(branch?['streak','upgrade']:[])]);check(branch||q.version===VERSION||q.version===LEGACY_VERSION,'unsupported version');
  if(branch){fields(q.upgrade,['at','from']);check(stamp(q.upgrade.at)&&[1,2].includes(q.upgrade.from)&&q.upgrade.at>q.origin?.at&&q.upgrade.at<=q.at,'invalid upgrade witness');}
  const ow=own(q.origin,'world');fields(q.origin,ow?['level','xp','totalXp','at','rng','seedFrom','world']:['level','xp','totalXp','at','rng','seedFrom']);check(!ow||q.origin.world==='ocean','invalid origin world');const o=q.origin, b=coverage(p.progression);coverage(o);validateCursor(cursor(q));
   check(stamp(o.at)&&seed(o.rng)&&['native','legacy'].includes(o.seedFrom)&&b.level>=o.level&&b.totalXp>=q.lifetime&&q.lifetime>=o.totalXp&&P.interval(b.level)<=q.anchor.ms&&same(witnessCost(activation),q.costSource),'invalid activation/whole Player coverage');
   if(q.costSource)check(hasFoldReceipt(p.progression,q.costSource.id),'missing accepted activating payment ordinal');
  if(whole)check(o.seedFrom==='legacy'?o.rng===legacySeed(p):legacySeed(p)===null,'original archived RNG disagrees');
  let a=P.anchor(o.at,P.interval(o.level),P.INITIAL,o.world),rev=1,seq=0,rng=o.rng,work=0,paid=0,lifetime=o.totalXp,costSource=null,at=o.at,streak=0;const paidBranch=branch&&own(q.last?.source,'terms');check(branch||!own(q.last?.source,'terms'),'payment terms outside a branch record');
  if(q.last!==null){
   const r=replay(q.last,(branch&&!paidBranch?q.upgrade.from:q.version)>=2),l=q.last;check(l.before.level>=o.level&&l.prior.lifetime>=o.totalXp&&l.prior.anchor.at>=o.at&&l.prior.anchor.ms<=a.ms&&l.prior.anchor.units<=P.project(a,l.prior.anchor.at).units&&(!r.costSource||r.costSource.at>=o.at),'paid prefix is outside its original epoch');
   if(l.prior.seq===0)check(l.prior.rng===o.rng&&l.prior.lifetime===o.totalXp,'first paid prefix is not the original activation');
   if(whole){const was=readRank(l.source.rank),now=readRank(own(p,'playerRank')?p.playerRank:null);check(now.tier>was.tier||now.tier===was.tier&&now.cards>=was.cards,'whole PROFILE must cover historical rank');}
   check(r.work<=3*(l.source.at-o.at+50)*1000,'recorded logical work exceeds the original real epoch');
   a=r.anchor;rev=l.prior.rev+1;seq=l.prior.seq+l.rows.length;rng=r.rng;work=r.work;paid=r.paid;lifetime=r.lifetime;costSource=r.costSource;at=l.source.at;if(paidBranch){streak=r.streak;check(l.prior.at>=q.upgrade.at,'branch payment is older than its upgrade');}else if(branch)check(at<q.upgrade.at,'plain payment is newer than the upgrade');
   check(b.level>=l.after.level&&b.totalXp>=l.after.totalXp,'later Player XP does not cover paid growth');
  }
  list(q.shifts,80);for(const s of q.shifts){const sw=own(s,'world');fields(s,sw?['at','ms','world']:['at','ms']);check(stamp(s.at)&&s.at>=at&&P.cadence(s.ms)&&s.ms<a.ms&&(!sw||s.world==='ocean'||s.world==='none'),'invalid actual interval boundary');a=P.next(a,s.at,s.ms,sw?s.world:undefined);at=s.at;rev++;}
  if(branch&&!paidBranch){rev++;at=Math.max(at,q.upgrade.at);}
  check((!branch||q.streak===streak)&&q.rev===rev&&q.seq===seq&&q.rng===rng&&q.work===work&&q.paid===paid&&q.lifetime===lifetime&&q.at===at&&same(q.anchor,a)&&same(q.costSource,costSource),'saved highwater differs from native proof');return canonicalState(q);
 }
 function mirrors(profile,run){
  const a=read(profile);if(run!==null&&run!==undefined){const mirror=run._potionProfile;if(mirror===undefined||mirror===null)return true;const b=read(mirror,false);check(a===null&&b===null||a!==null&&b!==null&&same(a,b),'whole PROFILE and RUN Compound Interest receipts differ');}return true;
 }
 function preserved(before,after){
  const hasA=own(before,KEY),hasB=own(after,KEY);if(hasA!==hasB)return false;
  if(!hasA)return true;
  const a=canonicalState(before[KEY]),b=canonicalState(after[KEY]);return same(a,b);
 }
  return Object.freeze({KEY,MAX_BATCH,BRANCH_VERSION,BRANCH_BATCH,STREAK_START,init,upgrade,terms,due,plan,shift,advance,read,mirrors,preserved,legacySeed,normalize:canonicalState});
});
