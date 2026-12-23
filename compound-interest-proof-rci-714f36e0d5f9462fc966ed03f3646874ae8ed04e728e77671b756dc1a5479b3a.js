/* Pure compound EI5 proof. No storage, clocks, randomness or read migration.
 * The LEGACY prefix stays byte-for-byte data; only an actual paid native award
 * admits an epoch. Exact dyadic aggregates + bounded native rounding, ONE latest
 * native source/PG replay and whole-profile lifetime coverage, not a signature.
 * source.at is actual captured effect time; last.at is the existing logical
 * receipt clock. Foreground entitlement belongs to the guarded controller.
 * Native PG's legacy minimum-total admission lift is not interest income:
 * growth is the actual paid delta from PG.normalize(before), replayed here.
 */
(function(root,factory){'use strict';function storedJSONBinding(g){try{return g&&!("boStoredJSONr167" in g)?(boStoredJSONr167??null):null}catch(_){return null}}const node=typeof module==='object'&&module.exports,api=factory(node?require('./progression'):root.BOProgress,node?require('./interest-settings'):root.BOInterestSettings,node?require('./interest-legacy'):root.BOInterestLegacy,node?require('./engine'):root.BO,node?require('./xp-cost-policy'):root.BOXPCostPolicy,()=>node?require('./cloud-save'):root.BOCloudSave,()=>node?require('./cloud-save-r172').playerRank:root.BOCloudSave?.playerRank,node?null:storedJSONBinding(root));if(node)module.exports=api;else root.BOCompoundProof=api;})(typeof globalThis!=='undefined'?globalThis:this,function(PG,IS,EI,E,XP,cloud,rankAuthority,storedJSON){'use strict';
function equal(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&ak.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&equal(a[k],b[k]));}
const assert={deepEqual(a,b){check(equal(a,b),'native replay/checkpoint mismatch')},equal(a,b){check(a===b,'native prefix mismatch')}};
// In this synchronous proof, the rate and growth baseline use the same
 // accepted source. Isolate the growth config before invoking the award model.
 function nativeGrowth(before,after,config){const baseline=PG.normalize(before,config);amount(baseline.totalXp);check(after.totalXp>baseline.totalXp,'native total cannot represent this payment');return units(after.totalXp)-units(baseline.totalXp);}
const MAX=Number.MAX_SAFE_INTEGER,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),clone=o=>JSON.parse(JSON.stringify(o));
const RULES=Object.freeze({level25Cost:27500,exponentialBase:100000,exponentialFactor:1.15,costOverrides:{35:25000,36:27500,37:30000,38:33000,39:36000,40:45000,41:50000,42:55000,43:60000,44:65000,45:70000,46:80000,47:90000,48:95000,49:100000}});
function check(v,m){if(!v)throw new Error('Compound proof: '+m)}
function data(v){if(v===null||typeof v==='string'||typeof v==='boolean')return;if(typeof v==='number'){check(Number.isFinite(v)&&!Object.is(v,-0),'nonfinite or negative-zero');return}check(v&&typeof v==='object'&&[Object.prototype,null,Array.prototype].includes(Object.getPrototypeOf(v)),'non-data value');const keys=Reflect.ownKeys(v);for(const k of keys){if(Array.isArray(v)&&k==='length')continue;check(typeof k==='string','symbol');const d=Object.getOwnPropertyDescriptor(v,k);check(d&&d.enumerable&&own(d,'value'),'accessor/nonenumerable');data(d.value)}if(Array.isArray(v))check(keys.length===v.length+1,'sparse array')}
function fields(v,keys,walk=data){walk(v);check(v&&!Array.isArray(v)&&typeof v==='object'&&Reflect.ownKeys(v).length===keys.length&&keys.every(k=>own(v,k)),'exact keys: '+keys.join(','))}
function safe(v,min=0){check(Number.isSafeInteger(v)&&v>=min,'unsafe counter/time')}
function amount(v){check(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=MAX&&!Object.is(v,-0),'unsafe amount')}
// Exact finite IEEE754 number in common units2^-1074, including subnormals.
function units(x){amount(x);const b=new DataView(new ArrayBuffer(8));b.setFloat64(0,x);const hi=b.getUint32(0),lo=b.getUint32(4),e=(hi>>>20)&2047,m=(BigInt(hi&1048575)<<32n)|BigInt(lo);return e===0?m:((1n<<52n)|m)<<BigInt(e-1)}
function integer(s){check(typeof s==='string'&&/^(0|-?[1-9][0-9]*)$/.test(s)&&s.length<=400,'noncanonical dyadic units');return BigInt(s)}
function ulpUnits(x){amount(x);if(x===0)return 1n;const b=new DataView(new ArrayBuffer(8));b.setFloat64(0,x);const e=(b.getUint32(0)>>>20)&2047;return e===0?1n:1n<<BigInt(e-1)}
function compactRun(r){let exp=0;if(r&&r.phase!=='lost'&&Array.isArray(r.jokers)){for(const j of r.jokers)if(j&&j.id==='exp_joker')exp++;}return {compact:1,phase:r?r.phase:null,exp};}
function runProjection(run){const r=projectRun(run,data);if(r===null||r===undefined)return r;return compactRun(r);}
 function projectRun(run,walk,historical=false){
  if(run===null||run===undefined)return null;walk(run);
  if(historical){const replay=storedJSON?.historicalRunProjection?.(cloud(),run);if(replay!==undefined)return replay;}
  const r=clone(run);delete r._potionProfile;cloud().validateBank('danis-table.run.v1',JSON.stringify(r),undefined,true);return r;
 }
function source(profile,prefs={},run=null,at,id){safe(at);data(profile);const choice=IS.read(prefs),s={version:1,at,levelInterestPolicy:1,interestChoice:choice===undefined||choice===null?null:choice,run:runProjection(run),potions:own(profile,'potions')?clone(profile.potions):null,pokerEvents:own(profile,'emeraldPokerEvents')?clone(profile.emeraldPokerEvents):null};if(own(prefs,'costContext')){const c=config(s);c.costContext=prefs.costContext;s.costContext={...PG.captureCostContext(profile.progression,c),id:id||'interest:'+((profile.expInterest?.revision||0)+1)};s.version=2;XP.validateSourceContext(s.costContext,s.at)}return s}
function config(s){return configCore(s,data)}
 function configCore(s,walk,historical=false){const version=Object.getOwnPropertyDescriptor(s||{},'version')?.value,hasLevelInterest=own(s||{},'levelInterestPolicy'),hasCost=typedSource(s,version);fields(s,['version','at','interestChoice','run','potions','pokerEvents'].concat(hasCost?['costContext']:[],hasLevelInterest?['levelInterestPolicy']:[],version===RANK_SOURCE?['rank']:[]),walk);check(version===1||version===2||version===RANK_SOURCE,'source version');if(version===RANK_SOURCE)check(readRank({playerRank:s.rank})?.tier>=GOOD_PRO,'ineligible historical rank source');check(!hasLevelInterest||s.levelInterestPolicy===1,'level interest policy');safe(s.at);if(hasCost)XP.validateSourceContext(s.costContext,s.at);const compactRun=s.run&&typeof s.run==='object'&&s.run.compact===1;if(compactRun){fields(s.run,['compact','phase','exp'],walk);check(s.run.compact===1&&typeof s.run.phase==='string'&&s.run.phase.length<=64&&Number.isSafeInteger(s.run.exp)&&s.run.exp>=0,'compact run');}const c={...clone(RULES),now:s.at,jokerXpMultiplier:compactRun?Math.min(Number.MAX_SAFE_INTEGER,Math.pow(1.2,s.run.phase==='lost'?0:s.run.exp)):E.xpMultiplier(projectRun(s.run,walk,historical))};if(!hasLevelInterest)c.legacyLevelInterest=true;if(s.interestChoice!==null){IS.read({interestChoice:s.interestChoice});c.interestChoice=s.interestChoice}if(s.potions!==null)c.potionState=clone(s.potions);if(s.pokerEvents!==null)c.pokerEvents=clone(s.pokerEvents);if(hasCost){c.costContext=clone(s.costContext);c.sourceKind='interest'}PG.cost(20,c);PG.pokerXpMultiplier(c);return c}
function terms(p,s){return termsCore(p,s,data)}
 function termsCore(p,s,walk,historical=false){walk(p);check(typedSource(s)||!p.xpDiscountSavings||typeof p.xpDiscountSavings!=='object','legacy source cannot replay a new typed cost policy');safe(p.level,1);check(p.level<=100,'actual level');amount(p.xp);const c=configCore(s,walk,historical),policy=IS.effective(p.level,c,p),base=p.level<20||p.level>=100?0:p.xp*policy.rateFraction*PG.jokerXpMultiplier(c)*PG.earnedXpMultiplier(p.level)*PG.pokerXpMultiplier(c);amount(base);return {base,interval:policy.intervalMs,chance:p.level<50?0:p.level>=62?.1:Math.min(6,Math.floor((p.level-50)/2)+1)/100,factor:p.level>=62?3:2,config:c}}
// Source v3 adds the canonical whole-PROFILE rank witness only after an
// ordinary crit. Replay uses that historical witness, not today's rank or RUN.
const RANK_SOURCE=3,GOOD_PRO=7;
function typedSource(s,version=Object.getOwnPropertyDescriptor(s||{},'version')?.value){return version===2||version===RANK_SOURCE&&own(s,'costContext')}
function readRank(p){return rankAuthority()?.read(p)}
function bindRankSource(s,p){const rank=readRank(p);if(rank?.tier>=GOOD_PRO){s.version=RANK_SOURCE;s.rank=clone(rank)}}
function coverRankSource(p,s){if(s.version!==RANK_SOURCE)return;const now=readRank(p),was=s.rank;check(now&&(now.tier>was.tier||now.tier===was.tier&&now.cards>=was.cards),'whole PROFILE does not cover the historical rank')}
function superCritical(s,critical,rng){
 if(s.version!==RANK_SOURCE)return false;
 check(critical,'rank source requires an ordinary critical payment');
 // Fork the ordinary draw. Never advance or reseed its persisted stream.
 // Reject the uneven tail of the 32-bit range for uniform 1-in-1000 buckets.
 let x=rng^0x7f4a7c15;
 for(;;){x=(x+0x9e3779b9)>>>0;let h=Math.imul(x^(x>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);h=(h^(h>>>16))>>>0;if(h<4294967000)return h%1000===0;}
}
function paymentAward(t,critical,boosted){const ordinary=t.base*(critical?t.factor:1);return boosted?ordinary*10:ordinary}
function rngAfter(seed){let n=seed;n^=n<<13;n^=n>>>17;n^=n<<5;return n>>>0}
const SUMMARY=['payments','incomeUnits','growthUnits','ledgerRoundingUnits','growthRoundingUnits','roundingBudgetUnits','criticalRolls','criticalPayments','elapsedMs','minIntervalMs','maxIntervalMs'];
function zero(){return {payments:0,incomeUnits:'0',growthUnits:'0',ledgerRoundingUnits:'0',growthRoundingUnits:'0',roundingBudgetUnits:'0',criticalRolls:0,criticalPayments:0,elapsedMs:0,minIntervalMs:0,maxIntervalMs:0}}
function summary(s,walk){fields(s,SUMMARY,walk);for(const k of ['payments','criticalRolls','criticalPayments','elapsedMs','minIntervalMs','maxIntervalMs'])safe(s[k]);const income=integer(s.incomeUnits),growth=integer(s.growthUnits),lr=integer(s.ledgerRoundingUnits),gr=integer(s.growthRoundingUnits),budget=integer(s.roundingBudgetUnits);check(income>=0n&&growth>=0n&&budget>=0n&&gr===growth-income,'aggregate growth');check(lr>=-budget&&lr<=budget&&gr>=-budget&&gr<=budget,'rounding coverage');check(budget<=BigInt(s.payments)*4n*ulpUnits(MAX),'native rounding maximum');check(s.criticalPayments<=s.criticalRolls&&s.criticalRolls<=s.payments,'roll counts');if(s.payments===0)assert.deepEqual(s,zero());else check(income>0n&&growth>0n&&s.minIntervalMs>=50&&s.maxIntervalMs<=1000&&s.minIntervalMs<=s.maxIntervalMs&&s.elapsedMs>=s.payments*s.minIntervalMs&&s.elapsedMs<=s.payments*s.maxIntervalMs,'actual eligible interval summary');return s}
function compute(profile,legacy,at,context,baseAmount,interval){const s=source(profile,context.prefs,context.run,context.now===undefined?at:context.now,'interest:'+(legacy.revision+1)),rawBefore=clone(profile.progression),t=terms(rawBefore,s),growthConfig=clone(t.config),before=PG.normalize(rawBefore,t.config);if(baseAmount!==undefined)check(t.base===baseAmount&&t.interval===interval,'native interest sources do not match the actual rate/interval.');if(s.version===2)assert.deepEqual(s.costContext.slot,context.slot);safe(at);check(t.base>0,'positive actual payment');const priorRng=legacy.version===4||legacy.version===5?legacy.rng:null;check(at>=t.interval&&at-legacy.lastTickAt>=t.interval,'too early');const seed=priorRng===null?((0x9e3779b9^(legacy.revision>>>0))>>>0)||1:priorRng,rng=t.chance?rngAfter(seed):priorRng,critical=t.chance>0&&rng/4294967296<t.chance;if(critical)bindRankSource(s,profile);const boosted=superCritical(s,critical,rng),award=paymentAward(t,critical,boosted);amount(award);check(before.xp+award>before.xp&&before.totalXp+award>before.totalXp,'unrepresentable native award');const after=clone(before),r=PG.addAwardedXp(after,award,undefined,t.config);check(!r.duplicate&&r.awardedXp===award&&after.totalXp>before.totalXp,'actual native settlement');if(!own(before,'levelInterest')&&!own(after,'levelInterest')){delete s.levelInterestPolicy;growthConfig.legacyLevelInterest=true;}amount(after.totalXp);const total=legacy.totalXp+award;amount(total);check(total>legacy.totalXp,'unrepresentable ledger sum');const old=legacy.version===5?legacy.compoundEpoch:null,ss=old?clone(old.summary):zero(),count=ss.payments+1;safe(count,1);safe(legacy.revision+1,1);const income=integer(ss.incomeUnits)+units(award),growth=integer(ss.growthUnits)+nativeGrowth(before,after,growthConfig),budget=integer(ss.roundingBudgetUnits)+2n*ulpUnits(after.totalXp)+2n*ulpUnits(total),prefix=old?old.legacy:legacy;
 const sum={payments:count,incomeUnits:income.toString(),growthUnits:growth.toString(),ledgerRoundingUnits:(units(total)-units(prefix.totalXp)-income).toString(),growthRoundingUnits:(growth-income).toString(),roundingBudgetUnits:budget.toString(),criticalRolls:ss.criticalRolls+(t.chance?1:0),criticalPayments:ss.criticalPayments+(critical?1:0),elapsedMs:ss.elapsedMs+t.interval,minIntervalMs:ss.payments?Math.min(ss.minIntervalMs,t.interval):t.interval,maxIntervalMs:Math.max(ss.maxIntervalMs,t.interval)};
 const originPlayer=old?PG.normalize(old.originPlayer,growthConfig):clone(before);const state={version:5,revision:legacy.revision+1,totalXp:total,lastTickAt:at,rng,criticalPayments:(legacy.criticalPayments||0)+(critical?1:0),compoundEpoch:{version:1,legacy:clone(prefix),originPlayer,originSlot:old?clone(old.originSlot):clone(context.slot),summary:sum,last:{prior:{revision:legacy.revision,totalXp:legacy.totalXp,lastTickAt:legacy.lastTickAt,rng:priorRng,criticalPayments:legacy.criticalPayments||0,summary:ss},source:s,before,after,base:t.base,award,critical,chance:t.chance,factor:t.factor,interval:t.interval,at}}};return {...r,profile:{...clone(profile),progression:after,expInterest:state},state,award,base:t.base,critical,...(boosted?{superCritical:true}:{})};}
function normalize(v){return normalizeCore(v,data)}
 function normalizeCore(v,walk){fields(v,['version','revision','totalXp','lastTickAt','rng','criticalPayments','compoundEpoch'],walk);check(v.version===5,'format5');safe(v.revision,1);safe(v.lastTickAt,50);safe(v.criticalPayments);amount(v.totalXp);check(v.rng===null||Number.isInteger(v.rng)&&v.rng>0&&v.rng<=4294967295,'critical stream');const e=v.compoundEpoch;fields(e,['version','legacy','originPlayer','originSlot','summary','last'],walk);check(e.version===1,'epoch version');EI.normalize(e.legacy);fields(e.originSlot,['id','generation'],walk);safe(e.originSlot.id,1);check(e.originSlot.id<=3&&typeof e.originSlot.generation==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(e.originSlot.generation),'actual origin');walk(e.originPlayer);amount(e.originPlayer.totalXp);summary(e.summary,walk);check(e.summary.payments>=1,'genuine epoch');check(v.revision===e.legacy.revision+e.summary.payments&&v.lastTickAt>=e.legacy.lastTickAt+e.summary.elapsedMs&&v.lastTickAt>=v.revision*50&&v.criticalPayments===(e.legacy.criticalPayments||0)+e.summary.criticalPayments,'counter/time prefix');check(units(v.totalXp)===units(e.legacy.totalXp)+integer(e.summary.incomeUnits)+integer(e.summary.ledgerRoundingUnits),'exact total coverage');check((v.rng!==null)===(e.legacy.version===4||e.summary.criticalRolls>0),'native stream presence');const l=e.last;fields(l,['prior','source','before','after','base','award','critical','chance','factor','interval','at'],walk);fields(l.prior,['revision','totalXp','lastTickAt','rng','criticalPayments','summary'],walk);summary(l.prior.summary,walk);safe(l.prior.revision);safe(l.prior.lastTickAt);amount(l.prior.totalXp);check(l.prior.revision===e.legacy.revision+l.prior.summary.payments&&l.prior.summary.payments===e.summary.payments-1,'last checkpoint');check(units(l.prior.totalXp)===units(e.legacy.totalXp)+integer(l.prior.summary.incomeUnits)+integer(l.prior.summary.ledgerRoundingUnits),'prior total coverage');check(l.prior.criticalPayments===(e.legacy.criticalPayments||0)+l.prior.summary.criticalPayments,'prior critical count');check((l.prior.rng!==null)===(e.legacy.version===4||l.prior.summary.criticalRolls>0),'prior stream');if(l.prior.rng!==null)check(Number.isInteger(l.prior.rng)&&l.prior.rng>0&&l.prior.rng<=4294967295,'prior rng');if(e.summary.payments===1){assert.deepEqual(l.before,e.originPlayer);assert.equal(l.prior.revision,e.legacy.revision);assert.equal(l.prior.totalXp,e.legacy.totalXp);assert.equal(l.prior.lastTickAt,e.legacy.lastTickAt);assert.equal(l.prior.rng,e.legacy.rng??null)}
 if(typedSource(l.source))check(l.source.costContext.id==='interest:'+v.revision,'actual cost source revision');const t=termsCore(l.before,l.source,walk,true);check(l.before.level>=20&&l.before.level<100&&t.base>0&&l.award>0&&l.before.xp+l.award>l.before.xp&&l.before.totalXp+l.award>l.before.totalXp,'positive representable eligible payment');check(l.at===v.lastTickAt&&l.at-l.prior.lastTickAt>=t.interval&&l.interval===t.interval&&l.base===t.base&&l.chance===t.chance&&l.factor===t.factor,'actual source/payment terms');const seed=l.prior.rng===null?((0x9e3779b9^(l.prior.revision>>>0))>>>0)||1:l.prior.rng,rng=t.chance?rngAfter(seed):l.prior.rng,critical=t.chance>0&&rng/4294967296<t.chance;check(l.critical===critical&&v.rng===rng&&l.award===paymentAward(t,critical,superCritical(l.source,critical,rng)),'native actual roll/award');const growthConfig=clone(t.config),canonicalBefore=PG.normalize(l.before,t.config),canonicalAfter=PG.normalize(l.after,t.config),after=clone(canonicalBefore),r=PG.addAwardedXp(after,l.award,undefined,t.config);check(!r.duplicate&&r.awardedXp===l.award,'native replay');assert.deepEqual(after,canonicalAfter);check(units(v.totalXp)===units(l.prior.totalXp+l.award),'native ledger add');const expected=computeSummary(l.prior.summary,l,e.legacy,v.totalXp,growthConfig);assert.deepEqual(e.summary,expected);const out=clone(v),src=out.compoundEpoch.last.source,rawRun=src.run;if(rawRun&&rawRun.compact!==1)src.run=compactRun(projectRun(rawRun,data,true));out.compoundEpoch.last.before=canonicalBefore;out.compoundEpoch.last.after=canonicalAfter;out.compoundEpoch.originPlayer=PG.normalize(out.compoundEpoch.originPlayer,growthConfig);return out;}
 // Exact-byte memo of the pure replay above. Every lookup still walks the
 // candidate with data() and compares canonical JSON bytes, so accessors,
 // odd descriptors, negative zero, nonfinite numbers and sparse arrays are
 // rejected before any cached state is returned. Cached states are frozen
 // read-only values; the exported normalize() still returns a fresh mutable
 // copy for settlement.
 const coreCache=new Map();
 function deepFreeze(v){if(!v||typeof v!=='object'||Object.isFrozen(v))return v;for(const k of Reflect.ownKeys(v)){const d=Object.getOwnPropertyDescriptor(v,k);if(d&&own(d,'value'))deepFreeze(d.value);}return Object.freeze(v)}
 function normalizeCoreCached(v,walk){
  data(v);
  let key;try{key=JSON.stringify(v)}catch(_){return normalizeCore(v,walk)}
  const hit=coreCache.get(key);
  if(hit!==undefined){coreCache.delete(key);coreCache.set(key,hit);return hit;}
  const state=deepFreeze(normalizeCore(v,walk));
  if(coreCache.size>=4)coreCache.delete(coreCache.keys().next().value);
  coreCache.set(key,state);return state;
 }
 const signatureCache=new WeakMap();
 function stateSignature(state){let sig=signatureCache.get(state);if(sig===undefined){sig=JSON.stringify(state);signatureCache.set(state,sig)}return sig}
function computeSummary(ss,l,prefix,total,growthConfig){const income=integer(ss.incomeUnits)+units(l.award),growth=integer(ss.growthUnits)+nativeGrowth(PG.normalize(l.before,growthConfig),PG.normalize(l.after,growthConfig),growthConfig);return {payments:ss.payments+1,incomeUnits:income.toString(),growthUnits:growth.toString(),ledgerRoundingUnits:(units(total)-units(prefix.totalXp)-income).toString(),growthRoundingUnits:(growth-income).toString(),roundingBudgetUnits:(integer(ss.roundingBudgetUnits)+2n*ulpUnits(l.after.totalXp)+2n*ulpUnits(total)).toString(),criticalRolls:ss.criticalRolls+(l.chance?1:0),criticalPayments:ss.criticalPayments+(l.critical?1:0),elapsedMs:ss.elapsedMs+l.interval,minIntervalMs:ss.payments?Math.min(ss.minIntervalMs,l.interval):l.interval,maxIntervalMs:Math.max(ss.maxIntervalMs,l.interval)}}
function validateCoveredPlayer(p,whole,walk,s=normalizeCoreCached(p.expInterest,walk)){const e=s.compoundEpoch;walk(p);if(whole){coverRankSource(p,e.last.source);XP.validateProfile(p);}else XP.read(p.progression);amount(p.progression.totalXp);check(units(p.progression.totalXp)>=units(e.originPlayer.totalXp)+integer(e.summary.growthUnits)&&p.progression.totalXp>=e.last.after.totalXp&&p.progression.level>=e.last.after.level,(whole?'whole PROFILE':'partial Player mirror')+' actual lifetime-growth coverage');return true}
// Explicit PARTIAL Player-only mirror codec. Whole-PROFILE callers never use it;
// the available whole PROFILE must separately validate joined native domains.
function validateMirror(p){return validateCoveredPlayer(p,false,data)}
function walkKnown(v){if(!storedJSON.isKnownPureData(v))data(v)}
 function validateProfile(p){return validateCoveredPlayer(p,true,storedJSON!==null&&storedJSON.isKnownPureData(p)===1?walkKnown:data)}
 // Proof use is synchronous. The private owner may retain one immutable
 // exact durable pair. Descriptor equality is not serialized equality.
 let owned=null,confirmablePayment=null;
 function sameOwnedData(a,b){
  if(Object.is(a,b))return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Object.getPrototypeOf(a)!==Object.getPrototypeOf(b))return false;
  // b is authentic recursively frozen JSON, so its enumerable/own-data
   // descriptors are known (only an Array's length is non-enumerable).
   const keys=Reflect.ownKeys(b),array=Array.isArray(b);if(Reflect.ownKeys(a).length!==keys.length)return false;
  for(let i=0;i<keys.length;i++){
   const k=keys[i],d=Object.getOwnPropertyDescriptor(a,k);
   if(!d||!own(d,'value')||d.enumerable!==(k!=='length'||!array)||!sameOwnedData(d.value,b[k]))return false;
  }
  return true;
 }
 function checkOwnedCoverage(p,whole,state){
   // Only parser-owned frozen roots/subtrees can retain coverage. A mutable
   // detached or live Player is checked again, even if its JSON looks equal.
   const checked=whole?owned.whole:owned.mirrors,immutable=storedJSON.isKnownPureData(p);
   if(immutable&&checked.has(p))return true;
   const ok=validateCoveredPlayer(p,whole,walkKnown,state);
   if(immutable)checked.add(p);
   return ok;
  }
  function readPair(rawProfile,rawRun,prior,receipt){
  if(!storedJSON?.historicalReplayCompatible()||rawRun===null)return null;
  // Only a privately parsed exact postimage can carry a prior proof. Cold
   // reads always start a full proof, independently of any old raw string.
   const p=(prior&&owned.banks[0].get(rawProfile))||storedJSON.parseFrozenJSON(rawProfile)?.value;
  if(!p||storedJSON.isKnownPureData(p)!==1)return null;
  const r=(prior&&owned.banks[1].get(rawRun))||storedJSON.parseFrozenJSON(rawRun,true)?.value;if(!r||storedJSON.isKnownPureData(r)!==1)return null;
   const mirror=r._potionProfile,rawState=p.expInterest;
  if(rawState?.version!==5||mirror&&!sameOwnedData(mirror.expInterest,rawState))return null;
  const state=normalizeCoreCached(rawState,storedJSON!==null&&storedJSON.isKnownPureData(p)===1?walkKnown:data);
  if(receipt){
    // The historical proof was replayed by the synchronous payment drain.
    // Re-check coverage on both independently parsed exact durable banks.
    if(!sameOwnedData(state,receipt.state))return null;
    validateCoveredPlayer(p,true,walkKnown,state);if(mirror)validateCoveredPlayer(mirror,false,walkKnown,state);
   }else if(prior){
   if(!sameOwnedData(state,prior.state)){
    validateProfile(p);if(mirror)validateMirror(mirror);
    return null; // Only the unchanged payment prefix can move to a successor.
   }
   checkOwnedCoverage(p,true,state);if(mirror)checkOwnedCoverage(mirror,false,state);
   }else{validateProfile(p);if(mirror)validateCoveredPlayer(mirror,false,walkKnown,state);}
  return Object.freeze({rawProfile,rawRun,p,r,state,signature:stateSignature(state)});
 }
 function usePair(pair,execute){
  check(owned===null,'nested scoped native history');
  if(!pair)return execute(null,null);
  const mirror=pair.r._potionProfile,token=Object.freeze({});owned={token,state:pair.state,signature:pair.signature,drift:false,
     whole:new WeakSet([pair.p]),mirrors:new WeakSet(mirror?[mirror]:[]),
     immutableStates:new WeakSet(mirror?[pair.state,mirror.expInterest]:[pair.state]),banks:[new Map([[pair.rawProfile,pair.p]]),new Map([[pair.rawRun,pair.r]])]};
  try{const result=execute(token,pair.p);check(!result||typeof result.then!=='function','owned history scope must be synchronous');return result;}
  finally{owned=null;}
 }
 function withOwnedHistory(rawProfile,rawRun,execute){return usePair(readPair(rawProfile,rawRun,null),execute);}
 function createPairAttestation(environment){
  check(typeof environment==='function','native historical model witness required');
  let pair=null;
  function clear(){pair=null;}
  function valid(){if(!storedJSON?.historicalReplayCompatible()||environment()!==true){clear();return false;}return true;}
  function read(p,r,execute){
    if(!valid())return usePair(null,execute);
    if(!pair||p!==pair.rawProfile||r!==pair.rawRun){clear();pair=readPair(p,r,null);}
    return usePair(pair,execute);
   }
   function advance(token,p,r){
   const prior=pair;clear();
   if(valid()&&prior&&owned?.token===token&&!owned.drift&&owned.state===prior.state)pair=readPair(p,r,prior);
   return pair!==null;
  }
  function adoptPayment(p,r,receipt){
    clear();
    if(receipt&&confirmablePayment?.(receipt)===true&&valid())pair=readPair(p,r,null,receipt);
    return pair!==null;
   }
   return Object.freeze({clear,read,advance,adoptPayment});
 }
 function readOwnedBank(raw,key,token){
  if(!token||owned?.token!==token||owned.drift||typeof raw!=='string'||raw.length>4*1024*1024||!storedJSON.historicalReplayCompatible())return undefined;
  const i=key==='danis-table.profile.v1'?0:key==='danis-table.run.v1'?1:-1;if(i<0)return undefined;
  const banks=owned.banks[i],present=banks.get(raw);if(present)return present;
  const parsed=storedJSON.parseFrozenJSON(raw,i===1)?.value;
  if(!parsed||storedJSON.isKnownPureData(parsed)!==1)return undefined;
  // Retain at most the before and one successor. Only parser-owned frozen
  // structures, never live objects; drop the map when this scope exits.
  if(banks.size<2)banks.set(raw,parsed);
  return parsed;
 }
 function checkedSignature(p,whole,token){
  const state=token&&ownedState(fieldValue(p,'expInterest'),token);
  if(state){checkOwnedCoverage(p,whole,state);return owned.signature;}
  const walk=storedJSON?.isKnownPureData(p)?walkKnown:data;
  const next=normalizeCoreCached(p.expInterest,walk);validateCoveredPlayer(p,whole,walk,next);return stateSignature(next);
 }
 function signatureOwned(value,token){return ownedState(value,token)===undefined?undefined:owned.signature;}
 function ownedState(value,token){
  if(!token||owned?.token!==token||owned.drift||!storedJSON.historicalReplayCompatible())return undefined;
  if(value===owned.state||value&&typeof value==='object'&&owned.immutableStates.has(value)&&storedJSON.isKnownPureData(value))return owned.state;
   const immutable=storedJSON.isKnownPureData(value);
   if(!sameOwnedData(value,owned.state)){owned.drift=true;return undefined;}
   if(immutable)owned.immutableStates.add(value);
  return owned.state;
 }
 function normalizeOwned(value,token){const state=ownedState(value,token);return state===undefined?undefined:clone(state);}
 function validateOwnedPlayer(p,whole,token){
  const state=ownedState(p.expInterest,token);
  // Re-run the full live Player check, including joined XP domains; share
   // only coverage of the exact immutable Player and the same proof epoch.
   return state===undefined?false:checkOwnedCoverage(p,whole,state);
 }
 function fieldValue(source,key){
  const d=source&&Object.getOwnPropertyDescriptor(source,key);
  return d?.enumerable&&own(d,'value')?d.value:undefined;
 }
 function assertOwnedHistory(token,profile,run){
  if(!token)return true;
  check(owned?.token===token,'missing original native history scope');
  const profileState=ownedState(fieldValue(profile,'expInterest'),token),mirror=fieldValue(run,'_potionProfile'),mirrorState=mirror?ownedState(fieldValue(mirror,'expInterest'),token):undefined;
  if(profileState!==undefined&&(!mirror||mirrorState!==undefined))return true;
  // Observe detached objects before any JSON copies can hide an accessor,
  // signed zero or a removed/changed mirror. The full proof owns the verdict
  // on invalid history. Even valid CI changes cannot enter this zero-delta lane.
  owned.drift=true;
  validateProfile(profile);if(run?._potionProfile)validateMirror(run._potionProfile);
  check(false,'fixed action changed Compounding Interest history. No action was saved. Reload or run a full Save before retrying.');
 }
function validatedPrefix(profile,previous){
  if(Object.getOwnPropertyDescriptor(previous||{},'version')?.value!==5)return EI.normalize(previous);
  const state=normalize(previous);validateCoveredPlayer({...profile,expInterest:previous},true,data,state);return state;
 }
 function settle(profile,prefix,at,context,baseAmount,interval){
  fields(context.slot,['id','generation']);
  const result=compute(profile,prefix,at,context,baseAmount,interval);
  // Check each new latest payment and evolving coverage in full, once.
  result.state=normalize(result.state);result.profile.expInterest=result.state;
  validateCoveredPlayer(result.profile,true,data,result.state);return result;
 }
 function admit(profile,previous,at,context){return settle(profile,validatedPrefix(profile,previous),at,context);}
 function advancePayment(profile,at,context,baseAmount,interval,prefix){
  const receiptAt=prefix.revision?prefix.lastTickAt+interval:Math.max(interval,Math.floor(at));
  return settle({...profile,expInterest:prefix},prefix,receiptAt,context,baseAmount,interval);
 }
 function advanceNativePayment(profile,at,context,baseAmount,interval){
  safe(at);safe(interval,1);amount(baseAmount);
  return advancePayment(profile,at,context,baseAmount,interval,validatedPrefix(profile,profile.expInterest));
 }
 // Only the independently verified output of the real settlement can be
 // shared. The receipt is private to this synchronous drain, not a raw read.
 function withNativePaymentBatch(compatible,execute){
  check(typeof compatible==='function'&&typeof execute==='function','native payment model witness required');
  let active=true,advancing=false,latest=null;
  const canShare=()=>storedJSON?.historicalReplayCompatible()&&compatible()===true;
  function matching(p){
   if(!active||!latest||!canShare()||!sameOwnedData(fieldValue(p,'expInterest'),latest.state))return null;
   validateCoveredPlayer(p,true,data,latest.state);return latest;
  }
  function advance(p,at,context,base,interval){
   check(active&&!advancing,'original synchronous payment batch required');safe(at);safe(interval,1);amount(base);
   advancing=true;
   try{
    const prefix=matching(p)?.state||validatedPrefix(p,p.expInterest),result=advancePayment(p,at,context,base,interval,prefix);
    latest=null;
    if(canShare()){
     const signature=JSON.stringify(result.state);
     // This codec brands a JSON Player root carrying v5 CI.
     // The checked receipt is the exact immutable subtree of that root.
     const image=storedJSON.parseFrozenJSON('{"expInterest":'+signature+'}')?.value;
     if(image&&storedJSON.isKnownPureData(image)===1)latest=Object.freeze({state:image.expInterest,signature});
    }
    return result;
   }finally{advancing=false;}
  }
  const previousPayment=confirmablePayment;
   confirmablePayment=receipt=>!advancing&&receipt===latest&&canShare();
   try{const result=execute(advance,p=>matching(p)??undefined);check(!result||typeof result.then!=='function','payment drain must remain synchronous');return result;}
  finally{active=false;latest=null;confirmablePayment=previousPayment;}
 }
 return Object.freeze({RULES,source,config,terms,units,rngAfter,normalize,validateProfile,validateMirror,admit,advanceNativePayment,withNativePaymentBatch,data,runProjection,withOwnedHistory,createPairAttestation,readOwnedBank,checkedSignature,signatureOwned,normalizeOwned,validateOwnedPlayer,assertOwnedHistory});
});
