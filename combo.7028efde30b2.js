/* Poker Table - main bundle. Verbatim concatenation of the original
   classic scripts in their original <script> tag order (see
   tools/build-bundles.py). Generated file: edit the marked section
   for a source file, then run build-bundles.py --repack. */

/* ==== potions.js ==== */
/* Potions: pure, supplied-clock inventory and historical effect ledger. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.BOPotions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // Validation ceiling is not an unlock. Existing bottles survive reload and a
  // lower current level; only NEW receipts use the actual-level capacity gate.
  var MAX_INVENTORY = 4, DURATION_MS = 120000;
  function capacity(level) {
    if(level === undefined) return 2; // old callers cannot silently gain slots
    if(!Number.isInteger(level)||level<1||level>100) throw new RangeError('Supply the actual player level from 1 to 100.');
    return level>=47?4:level>=40?3:2;
  }
  var CATALOG = [
    ['exp','Exp Potion','Double ordinary earned XP for2 minutes, including surveys and faucet; interest and Knowledge keep their own rates.'],
    ['luck','Luck Potion','Double listed luck for 2 minutes; Boss disabling stays fixed at 5%.'],
    ['mult','Mult Potion','Each actual scoring-card trigger adds +4 Mult for 2 minutes.'],
    ['chips','Chip Potion','Each actual scoring-card trigger adds +20 Chips for 2 minutes.'],
    ['money','Money Potion','Each successful round payout gains +$5 for 2 minutes.'],
    ['high_stonks','High Stonks Potion','Interest uses $3 instead of $5 per interest dollar for 2 minutes, keeping its cap.'],
    ['gaming','Gaming Potion','Start at 100 HP; lose 1 HP per played card. 0 HP ends the run. Base CRIT is 1 in 50 for 2 minutes.'],
    ['knowledge','Knowledge Potion','An existing passive session awards exactly 1 XP per second for 2 minutes, ignoring Level15, manual22 and Exp Potion; active physical Exp Jokers still multiply it.'],
    ['cooldown','Cooldown Potion','Halve passive restart and coin faucet waits for 2 minutes; no potion or prediction timer changes.'],
    ['daylight','Daylight Potion','Add the current Canary Islands day of the month to Mult at the very end of scoring for 2 minutes.'],
    ['night','Night Potion','Each genuine Planet use grants 1 extra hand level for 2 minutes (not Black Hole or Space Joker).'],
    ['critical','Critical Potion','Base CRIT is 1 in 40 per actual scoring-card trigger for 2 minutes; each CRIT gives X2 current Mult.'],
    ['all_suiter','All-Suiter','Every non-Stone card counts as every suit for 2 minutes without changing its printed suit.'],
    ['boss_disabler','Boss-disabler Potion','Fixed 1 in 20 chance to disable an actual Boss at its start, only until this potion ends.'],
    ['turtle','Turtle Potion','Start at +12 hand size, losing 1 every 10 seconds for 2 minutes; excess held cards are kept.'],
    ['xp_discount','Exp for Discounts Potion','Player XP level costs are 10% lower for 2 minutes; earned levels remain afterwards.'],
    ['speed','Speed Potion','Scoring animation durations are multiplied by 0.7 for 2 minutes. Emerald gift only; no scoring, gameplay clock or cooldown changes.']
  ].map(function (x) { return Object.freeze({id:x[0],name:x[1],description:x[2]}); });
  Object.freeze(CATALOG);
  // Speed is an Emerald gift, not an implicit new Boss reward or Medal-shop offer.
  // Keep the historical sixteen-item order and random selection unchanged.
  var DROP_CATALOG = Object.freeze(CATALOG.slice(0,16)), SHOP_CATALOG = DROP_CATALOG;
  var ids = CATALOG.map(function (x) { return x.id; });
  function check(ok, message) { if (!ok) throw new Error(message); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function clock(now) { check(Number.isSafeInteger(now) && now >= 0 && now <= 8640000000000000-DURATION_MS, 'Supply a valid potion clock time.'); return now; }
  function key(value, name) { check(typeof value === 'string' && value.length > 0 && value.length <= 512, 'Invalid potion '+name+'.'); return value; }
  function potionId(id) { check(ids.indexOf(id) >= 0, 'Unknown potion ID.'); return id; }
  function create() { return {version:1,revision:0,inventory:[],active:null,timeline:[],dropReceipts:[],sequence:0}; }
  function fields(value,allowed) {check(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(function(k){return allowed.indexOf(k)>=0;}),'Unknown potion fields.');}
  function components(value) {return value&&Array.isArray(value.components)?value.components.slice():value&&ids.indexOf(value.potionId)>=0?[value.potionId]:[];}
  function hasEffect(value,id) {return components(value).indexOf(id)>=0;}
  function displayName(value) {return components(value).map(function(id){return CATALOG[ids.indexOf(id)].name;}).join(' + ');}
  function bottleEntry(value) {
    fields(value,['uid','potionId','components']);var b={uid:key(value.uid,'UID'),potionId:potionId(value.potionId)};
    if(Object.prototype.hasOwnProperty.call(value,'components')){
      var c=value.components;check(Array.isArray(c)&&c.length>=2&&c.length<=ids.length&&c[0]===b.potionId,'Invalid composite potion components.');
      var last=-1;c.forEach(function(id){var n=ids.indexOf(id);check(n>last,'Composite potion components must be distinct valid IDs in catalogue order.');last=n;});b.components=c.slice();
    }return b;
  }
  function effectEntry(value) {
    check(value && typeof value === 'object' && !Array.isArray(value), 'Invalid potion effect.');
    fields(value,['uid','potionId','components','startedAt','expiresAt','hp']);
    var raw={uid:value.uid,potionId:value.potionId};if(Object.prototype.hasOwnProperty.call(value,'components'))raw.components=value.components;
    var e=bottleEntry(raw);e.startedAt=clock(value.startedAt);e.expiresAt=clock(value.expiresAt);
    check(e.expiresAt >= e.startedAt && e.expiresAt <= e.startedAt+DURATION_MS, 'Invalid potion effect duration.');
    if(hasEffect(e,'gaming')) { check(Number.isInteger(value.hp) && value.hp >= 0 && value.hp <= 100, 'Invalid Gaming potion HP.'); e.hp=value.hp; }
    else check(!Object.prototype.hasOwnProperty.call(value,'hp'),'Only a Gaming potion may store HP.');
    return e;
  }
  function normalize(value) {
    if(value === undefined || value === null) return create();
    check(value && typeof value === 'object' && !Array.isArray(value) && value.version === 1, 'Invalid potion ledger version.');
    fields(value,['version','revision','inventory','active','timeline','dropReceipts','sequence','blockedReason']);
    check(Number.isSafeInteger(value.revision) && value.revision >= 0 && Number.isSafeInteger(value.sequence) && value.sequence >= 0, 'Invalid potion ledger revision or sequence.');
    check(Array.isArray(value.inventory) && value.inventory.length <= MAX_INVENTORY, 'Invalid potion inventory.');
    check(Array.isArray(value.timeline) && Array.isArray(value.dropReceipts), 'Invalid potion timeline or drop receipts.');
    var seen=Object.create(null),inventory=value.inventory.map(function(value){var b=bottleEntry(value);check(!seen[b.uid],'Duplicate potion UID.');seen[b.uid]=true;return b;});
    var previousEnd=0,timeline=value.timeline.map(function(item){var e=effectEntry(item);check(!seen[e.uid], 'Duplicate potion UID.');seen[e.uid]=true;check(e.startedAt >= previousEnd, 'Potion effects cannot overlap.');previousEnd=e.expiresAt;return e;});
    var receipts=Object.create(null),dropReceipts=value.dropReceipts.map(function(id){key(id,'drop receipt');check(!receipts[id], 'Duplicate potion drop receipt.');receipts[id]=true;return id;});
    check(value.sequence >= inventory.length+timeline.length, 'Invalid potion bottle sequence.');
    var active=value.active === null ? null : effectEntry(value.active);
    if(active){var last=timeline[timeline.length-1];check(last && JSON.stringify(last) === JSON.stringify(active), 'Active potion must match the latest timeline entry.');}
    var result={version:1,revision:value.revision,inventory:inventory,active:active,timeline:timeline,dropReceipts:dropReceipts,sequence:value.sequence};
    if(value.blockedReason !== undefined){key(value.blockedReason,'blocked reason');result.blockedReason=value.blockedReason;}
    return result;
  }
  function recover(profileState, runMirror) {
    var a=null,b=null,invalid=false;
    try { if(profileState !== undefined && profileState !== null) a=normalize(profileState); } catch (_) {invalid=true;}
    try { if(runMirror !== undefined && runMirror !== null) b=normalize(runMirror); } catch (_) {invalid=true;}
    if(a && a.blockedReason && b && !b.blockedReason)return b;
    if(b && b.blockedReason && a && !a.blockedReason)return a;
    if(a && (!b || a.revision >= b.revision))return a;
    if(b)return b;
    var empty=create();if(invalid)empty.blockedReason='Invalid potion save: restore a valid potion ledger before using or receiving potions.';return empty;
  }
  function writable(state) {check(!state.blockedReason,state.blockedReason || 'Potion ledger is blocked.');return state;}
  // Queries deliberately do not normalize/prune the ledger or mutate the active
  // pointer at expiry. Historical unpaid passive ticks may still need every entry.
  function at(state, now) {
    clock(now); if(!state || state.blockedReason) return null;
    var timeline=state.timeline || [];
    for(var i=timeline.length-1;i>=0;i--){var e=timeline[i];if(e.startedAt <= now && now < e.expiresAt)return e;}
    return null;
  }
  function current(state, now) {
    clock(now);var e=state && !state.blockedReason && state.active;
    return e && e.startedAt <= now && now < e.expiresAt ? copy(e) : null;
  }
  var dayFormatter = new Intl.DateTimeFormat('en-GB',{timeZone:'Atlantic/Canary',day:'numeric'});
  function dayOfMonth(now) { clock(now);return Number(dayFormatter.format(new Date(now))); }
  function effectsAt(state, now) {
    var e=at(state,now),m={potionId:null,xpMultiplier:1,luckMultiplier:1,cardMult:0,cardChips:0,roundMoney:0,interestDivisor:5,baseCritChance:0,knowledgeXpPerSecond:null,cooldownMultiplier:1,daylightMult:0,planetBonusLevels:0,allSuits:false,bossDisableChance:0,handSizeBonus:0,xpCostMultiplier:1,gamingHP:null,scoringDurationMultiplier:1};
    if(!e)return m;m.potionId=e.potionId;
    components(e).forEach(function(id){switch(id){
      case 'exp':m.xpMultiplier=2;break;case 'luck':m.luckMultiplier=2;break;
      case 'mult':m.cardMult=4;break;case 'chips':m.cardChips=20;break;case 'money':m.roundMoney=5;break;
      case 'high_stonks':m.interestDivisor=3;break;case 'gaming':m.baseCritChance+=.02;m.gamingHP=e.hp;break;
      case 'knowledge':m.knowledgeXpPerSecond=1;break;case 'cooldown':m.cooldownMultiplier=.5;break;
      case 'daylight':m.daylightMult=dayOfMonth(now);break;case 'night':m.planetBonusLevels=1;break;
      case 'critical':m.baseCritChance+=.025;break;case 'all_suiter':m.allSuits=true;break;
      case 'boss_disabler':m.bossDisableChance=.05;break;case 'turtle':m.handSizeBonus=Math.max(0,12-Math.floor((now-e.startedAt)/10000));break;
      case 'xp_discount':m.xpCostMultiplier=.9;break;case 'speed':m.scoringDurationMultiplier=.7;break;
    }});
    return m;
  }
  function revise(state) { check(state.revision < Number.MAX_SAFE_INTEGER, 'Potion revision is exhausted.');state.revision++;return state; }
  function stop(state, now) {
    if(!state.active)return false;
    check(now >= state.active.startedAt, 'Potion clock cannot end an effect before it starts.');
    var e=state.timeline[state.timeline.length-1];e.expiresAt=Math.min(e.expiresAt,now);state.active=null;return true;
  }
  function drink(value, inventoryUid, now, options) {
    clock(now);var s=writable(normalize(value)),old=current(s,now);options=options||{};
    var index=s.inventory.findIndex(function(b){return b.uid===inventoryUid;});check(index>=0,'Choose an available inventory bottle.');
    check(!old || options.replaceConfirmed===true,'Confirm replacement of the active potion first.');
    if(s.active)stop(s,now);
    var b=s.inventory.splice(index,1)[0],e=copy(b);e.startedAt=now;e.expiresAt=now+DURATION_MS;if(hasEffect(b,'gaming'))e.hp=100;
    check(!s.timeline.length || s.timeline[s.timeline.length-1].expiresAt <= now,'Potion clock cannot move backwards.');
    s.active=e;s.timeline.push(copy(e));revise(s);return {state:s,effect:copy(e)};
  }
  function sell(value, inventoryUid, expectedRevision) {
    var s=writable(normalize(value));
    check(s.revision===expectedRevision,'Your potion inventory changed. Inspect the bottle and confirm again.');
    var index=s.inventory.findIndex(function(b){return b.uid===inventoryUid;});
    check(index>=0,'Choose an available inventory bottle.');
    var bottle=s.inventory.splice(index,1)[0];revise(s);return {state:s,bottle:bottle};
  }
  function merge(value,inventoryUids,now) {
    clock(now);var s=writable(normalize(value));check(Array.isArray(inventoryUids)&&inventoryUids.length===2&&inventoryUids[0]!==inventoryUids[1],'Choose two distinct stored potions.');
    var chosen=inventoryUids.map(function(uid){var b=s.inventory.find(function(x){return x.uid===uid;});check(b,'A selected potion is no longer available.');return b;});
    var combined=ids.filter(function(id){return chosen.some(function(b){return hasEffect(b,id);});}),seen=s.inventory.concat(s.timeline).map(function(b){return b.uid;}),nextUid;
    do{check(s.sequence<Number.MAX_SAFE_INTEGER,'Potion bottle sequence is exhausted.');nextUid='potion-'+(++s.sequence);}while(seen.indexOf(nextUid)>=0);
    var b={uid:nextUid,potionId:combined[0]};if(combined.length>1)b.components=combined;
    s.inventory=s.inventory.filter(function(x){return inventoryUids.indexOf(x.uid)<0;});s.inventory.push(b);revise(s);return {state:s,bottle:copy(b)};
  }
  function receiveDrop(value, id, receiptId, now, actualLevel) {
    clock(now);potionId(id);key(receiptId,'drop receipt');var limit=capacity(actualLevel),s=writable(normalize(value));
    if(s.dropReceipts.indexOf(receiptId)>=0)return {state:s,received:false,reason:'duplicate'};
    s.dropReceipts.push(receiptId);revise(s);
    if(s.inventory.length>=limit)return {state:s,received:false,reason:'full'};
    var nextUid;
    do {check(s.sequence < Number.MAX_SAFE_INTEGER,'Potion bottle sequence is exhausted.');nextUid='potion-'+(++s.sequence);} while(s.inventory.concat(s.timeline).some(function(b){return b.uid===nextUid;}));
    s.inventory.push({uid:nextUid,potionId:id});return {state:s,received:true,reason:'received'};
  }
  function endActive(value, now, reason) { clock(now);var s=writable(normalize(value));if(stop(s,now))revise(s);return s; }
  function patchActiveHp(value, hp, now) {
    clock(now);check(Number.isInteger(hp)&&hp>=0&&hp<=100,'Invalid Gaming potion HP.');var s=writable(normalize(value)),e=current(s,now);
    if(!e || !hasEffect(e,'gaming') || e.hp===hp)return s;
    s.active.hp=hp;s.timeline[s.timeline.length-1].hp=hp;return revise(s);
  }
  return {CATALOG:CATALOG,DROP_CATALOG:DROP_CATALOG,SHOP_CATALOG:SHOP_CATALOG,MAX_INVENTORY:MAX_INVENTORY,capacity:capacity,DURATION_MS:DURATION_MS,create:create,normalize:normalize,recover:recover,current:current,effectsAt:effectsAt,drink:drink,sell:sell,merge:merge,components:components,hasEffect:hasEffect,displayName:displayName,receiveDrop:receiveDrop,endActive:endActive,patchActiveHp:patchActiveHp,dayOfMonth:dayOfMonth};
});
;

/* ==== run-wallet.js ==== */
/* Fictional run-owned Wallet. Pure: no storage, DOM, clocks, RNG, accounts or network.
 * Only a genuine new-run boundary resets to $100. initialize() is an explicit
 * one-time legacy/unlock plan, never a read/hydration side effect. A caller must
 * save cash + inventory + this field in the SAME RUN write before applying it.
 */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BORunWallet=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const MAX_BALANCE=100,UNLOCK_LEVEL=33,ACTIVE=Object.freeze(['select','play','cashout','shop','pack']),ENDED=Object.freeze(['won','lost','boss-rush-won']);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 function check(ok,message){if(!ok)throw new Error(message)}
 function fields(value,keys){
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const proto=Object.getPrototypeOf(value);if(proto!==null&&proto!==Object.prototype)return false;
  const names=Reflect.ownKeys(value);if(names.length!==keys.length||!names.every(k=>typeof k==='string'&&keys.includes(k)))return false;
  return names.every(k=>{const d=Object.getOwnPropertyDescriptor(value,k);return d&&own(d,'value')&&d.enumerable===true});
 }
 function level(n){return Number.isInteger(n)&&n>=1&&n<=100}
 function unlocked(actualLevel){return level(actualLevel)&&actualLevel>=UNLOCK_LEVEL}
 function half(n){return typeof n==='number'&&Number.isFinite(n)&&Number.isSafeInteger(n*2)}
 function validate(wallet){try{return fields(wallet,['version','balance','revision'])&&wallet.version===1&&half(wallet.balance)&&wallet.balance>=0&&wallet.balance<=MAX_BALANCE&&Number.isSafeInteger(wallet.revision)&&wallet.revision>=0}catch(_){return false}}
 function copy(wallet){check(validate(wallet),'Wallet save needs attention. No balance was changed.');return {version:1,balance:wallet.balance,revision:wallet.revision}}
 function create(){return {version:1,balance:MAX_BALANCE,revision:0}}
 function closed(){return {version:1,balance:0,revision:0}}
 // Lazy lookup avoids the engine -> Wallet import cycle. Classic v1 stays native.
  function modeGate(run){check(run&&typeof run==='object','Invalid Wallet origin run.');const v=Object.getOwnPropertyDescriptor(run,'version'),p=Object.getOwnPropertyDescriptor(run,'phase');if(v&&own(v,'value')&&v.enumerable&&v.value===1&&!('runMode' in run)&&!('kart' in run)&&!['jokers','jokerReserve'].some(k=>Array.isArray(run[k])&&run[k].some(j=>j?.id==='mario_kart_world'))&&p&&own(p,'value')&&p.enumerable&&p.value!=='boss-rush-won')return;const engine=typeof module==='object'&&module.exports?require('./engine'):globalThis.BO;check(engine&&typeof engine.validateRunVersion==='function'&&engine.validateRunVersion(run),'Wallet run version/mode needs attention. No balance was changed.')}
 function validRun(run){modeGate(run);check([...ACTIVE,...ENDED].includes(run.phase),'Invalid Wallet origin run.');if(own(run,'wallet'))copy(run.wallet);return run}
 function initialize(run,actualLevel){
  validRun(run);check(level(actualLevel),'Invalid actual player level.');
  if(own(run,'wallet'))return copy(run.wallet);
  if(!unlocked(actualLevel))return undefined;
  return ENDED.includes(run.phase)?closed():create();
 }
 // Seal a pre-Wallet win BEFORE continuing it into endless; otherwise it could
 // appear to be an active ungranted legacy run on the next reconciliation.
 function sealEnded(run){validRun(run);check(ENDED.includes(run.phase),'Only an ended run can be sealed.');return own(run,'wallet')?copy(run.wallet):closed()}
  function pay(run,amount,payment,creditLimit){
   validRun(run);check(ACTIVE.includes(run.phase),'This run has ended.');
   check(run.runMode?.id!=='mario-kart-world','The Bank and Wallet are frozen during this race.');
  check(half(amount)&&amount>=0,'Invalid purchase price.');check(half(run.money),'Invalid Bank balance.');
  check(fields(payment,['source','actualLevel'])&&['bank','card'].includes(payment.source)&&level(payment.actualLevel),'Choose Bank or Card with the current actual player level.');
  const result={money:run.money};if(own(run,'wallet'))result.wallet=copy(run.wallet);
  if(payment.source==='bank'){
   check(half(creditLimit)&&creditLimit>=0,'Invalid Bank credit limit.');
   const money=run.money-amount;check(half(money)&&money>=-creditLimit,'Not enough Bank money.');result.money=money;
  }else{
   check(unlocked(payment.actualLevel)&&run.progressionEnabled===true&&unlocked(run.playerLevel),'Wallet unlocks at actual player Level 33.');
   check(result.wallet,'Wallet has not been durably initialized for this run.');
   check(result.wallet.balance>=amount,'Not enough Wallet money.');
   check(result.wallet.revision<Number.MAX_SAFE_INTEGER,'Wallet revision overflow.');
   result.wallet.balance-=amount;result.wallet.revision++;
  }
  return result;
 }
 function affordability(run,amount,actualLevel,creditLimit){
  const result={bank:false,card:false};for(const source of ['bank','card'])try{pay(run,amount,{source,actualLevel},creditLimit);result[source]=true}catch(_){}return result;
 }
 return Object.freeze({MAX_BALANCE,UNLOCK_LEVEL,ACTIVE,ENDED,unlocked,validate,copy,create,closed,initialize,sealEnded,pay,affordability});
});
;

/* ==== frenzy.js ==== */
/* Frenzy: strict optional run-owned state, physical-score accounting, supplied clock only. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.BOFrenzy = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var MAX = 500, DURATION_MS = 15000, MAX_TIME = 8640000000000000-DURATION_MS;
  var FIELDS = ['version','revision','charge','startedAt','expiresAt','lastNow'];
  function check(ok, message) { if (!ok) throw new Error(message); }
  // Check descriptors BEFORE reading values: JSON cloning must not hide forged
  // accessors, symbols, non-enumerable fields, inherited records or undefined.
  function fields(value, allowed) {
    check(value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype, 'Invalid Frenzy record.');
    var keys = Reflect.ownKeys(value);
    check(keys.length === allowed.length && keys.every(function (key) {
      var d = Object.getOwnPropertyDescriptor(value,key);
      return typeof key === 'string' && allowed.indexOf(key) >= 0 && d.enumerable && Object.prototype.hasOwnProperty.call(d,'value');
    }), 'Invalid or unknown Frenzy fields.');
  }
  function clock(now) { check(Number.isSafeInteger(now) && now >= 0 && now <= MAX_TIME, 'Supply a valid Frenzy clock time.'); return now; }
  function level(actualLevel) { check(Number.isInteger(actualLevel) && actualLevel >= 1 && actualLevel <= 100, 'Supply the actual player level (1-100) for Frenzy.'); return actualLevel; }
  // MAX remains the v1 save-validation ceiling: never clamp/migrate old charge.
  function requirement(actualLevel,reduction=0) { check(reduction===0||reduction===100,'Invalid native Frenzy reduction.');return (level(actualLevel) >= 35 ? 166 : MAX)-reduction; }
  function create() { return {version:1,revision:0,charge:0,startedAt:null,expiresAt:null,lastNow:0}; }
  function normalize(value) {
    fields(value,FIELDS);
    check(value.version === 1, 'Invalid Frenzy version.');
    check(Number.isSafeInteger(value.revision) && value.revision >= 0, 'Invalid Frenzy revision.');
    check(Number.isInteger(value.charge) && value.charge >= 0 && value.charge < MAX, 'Invalid Frenzy charge.');
    clock(value.lastNow);
    if (value.startedAt === null || value.expiresAt === null) {
      check(value.startedAt === null && value.expiresAt === null, 'Invalid Frenzy activation pair.');
    } else {
      clock(value.startedAt);
      check(value.expiresAt === value.startedAt+DURATION_MS && value.lastNow >= value.startedAt && value.lastNow < value.expiresAt && value.charge === 0, 'Invalid Frenzy activation.');
    }
    check(value.revision !== 0 || value.charge === 0 && value.startedAt === null && value.lastNow === 0, 'Invalid fresh Frenzy state.');
    return {version:1,revision:value.revision,charge:value.charge,startedAt:value.startedAt,expiresAt:value.expiresAt,lastNow:value.lastNow};
  }
  function validate(value) { normalize(value); return true; }
  function context(value) {
    fields(value,['actualLevel','now']);
    return {actualLevel:level(value.actualLevel),now:clock(value.now)};
  }
  function view(s, actualLevel, now,reduction) {
    var eligible = actualLevel >= 33, active = eligible && s.startedAt !== null && now < s.expiresAt, required = requirement(actualLevel,reduction);
    var remaining = active ? s.expiresAt-now : 0, charge = eligible && s.startedAt === null?s.charge:0;
    return {eligible:eligible,active:active,charge:charge,meter:active?(required===MAX?remaining/20:remaining/DURATION_MS*required):Math.min(required,charge),max:required,requirement:required,meterMax:required,durationMs:DURATION_MS,remainingMs:remaining,multiplier:active?1.5:1,startedAt:s.startedAt,expiresAt:s.expiresAt,revision:s.revision};
  }
  function checked(value, actualLevel, now) {
    var s = value === undefined ? create() : normalize(value);
    level(actualLevel); clock(now);
    check(now >= s.lastNow, 'Frenzy clock cannot move backwards.');
    return s;
  }
  // Expiry is virtual during queries: no timer, reset, revision bump or write.
  function info(value, actualLevel, now,reduction=0) { return view(checked(value,actualLevel,now),actualLevel,now,reduction); }
  function commit(value, actualLevel, now, scoringTriggers,reduction=0) {
    var s = checked(value,actualLevel,now);
    check(Number.isSafeInteger(scoringTriggers) && scoringTriggers >= 0, 'Invalid physical Frenzy scoring-trigger count.');
    var before = view(s,actualLevel,now,reduction), charged = 0, activationTrigger = null;
    if (before.eligible && scoringTriggers > 0) {
      check(s.revision < Number.MAX_SAFE_INTEGER, 'Frenzy revision is exhausted.');
      if (!before.active) {
        // Expired overflow is deliberately discarded. A fresh scoring play may
        // begin charging, never resume or refill the old activation.
        if (s.startedAt !== null) { s.startedAt = null; s.expiresAt = null; s.charge = 0; }
        // An old valid 166..499 charge remains intact until a real score. Its
        // first trigger activates immediately, with no negative/phantom counts.
        charged = Math.min(scoringTriggers,Math.max(1,before.requirement-s.charge));
        s.charge += charged;
        if (s.charge >= before.requirement) { activationTrigger = charged; s.charge = 0; s.startedAt = now; s.expiresAt = now+DURATION_MS; }
      }
      s.lastNow = now;
      s.revision++;
    }
    var after = view(s,actualLevel,now,reduction);
    return {state:s,receipt:{eligible:after.eligible,now:now,scoringTriggers:scoringTriggers,charged:charged,ignored:scoringTriggers-charged,activationTrigger:activationTrigger,activated:activationTrigger !== null,active:after.active,meter:after.meter,requirement:after.requirement,meterMax:after.meterMax,remainingMs:after.remainingMs,multiplier:after.multiplier,startedAt:after.startedAt,expiresAt:after.expiresAt,revision:after.revision}};
  }
  // Electrical Frenzy is RUN-only. In particular, never accept it in the v1
  // native bank/mirror, and never copy an electrical window into PROFILE.
  var ELECTRIC_MS=20000, CHARGE_MAX=100000, DRAIN_PER_MS=5;
  function electrical(value,native) {
    fields(value,['version','startedAt','expiresAt']);
    check(value.version===1&&!Object.is(value.startedAt,-0)&&clock(value.startedAt)<=8640000000000000-ELECTRIC_MS&&value.expiresAt===value.startedAt+ELECTRIC_MS,'Invalid electrical Frenzy window.');
    if(native!==undefined){var n=normalize(native);check(n.startedAt===null||n.expiresAt<=value.startedAt||value.expiresAt<=n.startedAt,'Overlapping Frenzy windows.');}
    return {version:1,startedAt:value.startedAt,expiresAt:value.expiresAt};
  }
  function electricalView(value,native,now) {
    if(value===undefined)return null;
    var s=electrical(value,native);clock(now);check(now>=s.startedAt,'Electrical Frenzy clock cannot move backwards.');
    return {startedAt:s.startedAt,expiresAt:s.expiresAt,remainingMs:Math.max(0,s.expiresAt-now)};
  }
  function runView(native,e) {
    if(!e||!e.remainingMs)return native;
    return {...native,eligible:true,active:true,charge:0,meter:e.remainingMs*DRAIN_PER_MS/1000,max:100,requirement:100,meterMax:100,durationMs:ELECTRIC_MS,remainingMs:e.remainingMs,multiplier:1.5,startedAt:e.startedAt,expiresAt:e.expiresAt,origin:'charge'};
  }
  function runInfo(native,e,actualLevel,now,reduction=0) {return runView(info(native,actualLevel,now,reduction),electricalView(e,native,now));}
  function commitRun(native,e,actualLevel,now,triggers,chargeTrigger,reduction=0) {
    var before=info(native,actualLevel,now,reduction),window=electricalView(e,native,now),activation=null,charged=0;
    check(Number.isSafeInteger(triggers)&&triggers>=0,'Invalid electrical scoring-trigger count.');
    check(chargeTrigger===null||Number.isSafeInteger(chargeTrigger)&&chargeTrigger>=1&&chargeTrigger<=triggers,'Invalid Charge scoring trigger.');
    if(!window?.remainingMs&&triggers>0){
      var nativeTrigger=before.eligible&&!before.active?Math.max(1,before.requirement-before.charge):Infinity;
      if(!before.active&&chargeTrigger!==null&&chargeTrigger<nativeTrigger){
        if(before.eligible&&chargeTrigger>1){var partial=commit(native,actualLevel,now,chargeTrigger-1,reduction);native=partial.state;charged=partial.receipt.charged;}
        e=electrical({version:1,startedAt:now,expiresAt:now+ELECTRIC_MS},native);activation=chargeTrigger;
      }else{
        e=undefined;
        if(before.eligible){var scored=commit(native,actualLevel,now,triggers,reduction);native=scored.state;charged=scored.receipt.charged;activation=scored.receipt.activationTrigger;}
      }
    }
    var after=runInfo(native,e,actualLevel,now,reduction),receipt={eligible:after.eligible,now:now,scoringTriggers:triggers,charged:charged,ignored:triggers-charged,activationTrigger:activation,activated:activation!==null,active:after.active,meter:after.meter,requirement:after.requirement,meterMax:after.meterMax,remainingMs:after.remainingMs,multiplier:after.multiplier,startedAt:after.startedAt,expiresAt:after.expiresAt,revision:after.revision};
    if(after.origin)receipt.origin=after.origin;
    return {native:native,electrical:e,receipt:receipt};
  }
  function chargeRemaining(e,now){var view=electricalView(e,undefined,now);return view?view.remainingMs*DRAIN_PER_MS:0;}
  return {MAX:MAX,DURATION_MS:DURATION_MS,ELECTRIC_MS:ELECTRIC_MS,CHARGE_MAX:CHARGE_MAX,requirement:requirement,create:create,normalize:normalize,validate:validate,context:context,info:info,commit:commit,electrical:electrical,runInfo:runInfo,commitRun:commitRun,chargeRemaining:chargeRemaining};
});
;

/* ==== passive-money.js ==== */
/* Pure, optional RUN-owned Passive Money v1/v2. No storage, clocks, timers, DOM,
 * potion, Wallet, XP or RNG dependencies. Explicit start alone creates
 * RUN.passiveMoney. All commands propose a whole RUN clone; failures do not
 * mutate their input. Ordinary current-run Bank is RUN.money.
 *
 * start/create(run, actualLevel, now, {pauseClock:true} [optional], context?),
 * poll(run, actualLevel, now, observedMs, context?),
 * setPaused(run, level, now, paused, observedMs, context?), status(run, level, now, context?)
 * -> {run, result:{ok,changed,awardedCents,earnedMs,code,status,...}}.
 * Optional pure context is ONLY {pokerEvents}, evaluated at the supplied absolute
 * now. Royal derives half the original EXPIRED-session manual restart wait only;
 * no active/paused restart, saved deadline rewrite, rate change or auto start.
 * status is read-only. normalize(undefined) is null; invalid state throws;
 * validate accepts the optional undefined case and otherwise returns boolean.
 *
 * Sessions CAPTURE duration/cooldown at start: levels 40/42/44 -> 10/20/30 min
 * and 5/4/2.5 min cooldown. Upgrades apply to the NEXT session only. Potions
 * never alter these timers or income. Legacy poll/setPaused remain observed-
 * time APIs. Explicit elapsed APIs pollElapsed/startElapsed/setPausedElapsed
 * use the saved lastAt high-water cursor, including other app tabs and closed
 * time, bounded by the CAPTURED active session. No automatic activation/restart.
 * The whole RUN is the journal: Bank, income, creditedCents, visibleMs (including
 * the millisecond fraction) and lastAt must commit and read back TOGETHER.
 * Wall rollback never advances or rewinds lastAt. A forward clock jump can earn
 * only the remaining finite session budget, never an unbounded offline award.
 * Legacy discarded gaps BEFORE lastAt are not reconstructed or migrated.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./emerald-poker-events'));
  else root.BOPassiveMoney = factory(root.BOEmeraldPokerEvents);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (E) {
  'use strict';
  const VERSION = 1, PAUSE_VERSION = 2, UNLOCK_LEVEL = 40, TICK_MS = 1000, MAX_TIME = Number.MAX_SAFE_INTEGER;
  const PHASES = Object.freeze(['select', 'play', 'cashout', 'shop', 'pack']);
  const STATE_FIELDS = Object.freeze(['version','sequence','startedAt','endsAt','durationMs','cooldownMs','cooldownEndsAt','lastAt','visibleMs','creditedCents','settled']);
  const PAUSE_STATE_FIELDS = Object.freeze([...STATE_FIELDS,'pausedAt','pausedMs']);
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const clock = value => count(value) && value <= MAX_TIME;
  function check(ok, code, message) { if (!ok) { const error = new Error(message); error.code = code; throw error; } }
  function dataKeys(value) {
    check(value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype,
      'invalid-data', 'Expected a plain, own-data object.');
    const keys = Reflect.ownKeys(value);
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      check(typeof key === 'string' && descriptor && own(descriptor, 'value') && descriptor.enumerable === true,
        'invalid-data', 'Only enumerable string-keyed data properties are supported.');
      check(!['__proto__','constructor','prototype'].includes(key), 'invalid-data', 'Unsupported data key.');
    }
    return keys;
  }
  // Descriptor-first copying avoids getters/toJSON and keeps genuine subcent
  // numbers and all other native fields exact. Shared JSON aliases are legal;
  // cycles, sparse/exotic arrays, symbols and executable properties are not.
  function copyData(input) {
    const path = new Set(); let nodes = 0;
    function visit(value, depth) {
      check(++nodes <= 1000000 && depth <= 64, 'invalid-data', 'Run data is too large or deep.');
      if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
      if (typeof value === 'number') { check(Number.isFinite(value), 'invalid-data', 'Nonfinite run value.'); return value; }
      check(typeof value === 'object' && !path.has(value), 'invalid-data', 'Run must contain acyclic JSON data only.');
      path.add(value); let out;
      if (Array.isArray(value)) {
        check(Object.getPrototypeOf(value) === Array.prototype && value.length <= 1000000,
          'invalid-data', 'Unsupported data array.');
        const keys = Reflect.ownKeys(value);
        check(keys.length === value.length + 1 && keys.includes('length'), 'invalid-data', 'Sparse or extended array.');
        out = [];
        for (let i = 0; i < value.length; i++) {
          const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
          check(descriptor && own(descriptor, 'value') && descriptor.enumerable === true, 'invalid-data', 'Accessor or sparse array.');
          out.push(visit(descriptor.value, depth + 1));
        }
      } else {
        out = {};
        for (const key of dataKeys(value)) out[key] = visit(Object.getOwnPropertyDescriptor(value, key).value, depth + 1);
      }
      path.delete(value); return out;
    }
    return visit(input, 0);
  }
  function normalize(existing) {
    if (existing === undefined) return null;
    const keys = dataKeys(existing), descriptor = Object.getOwnPropertyDescriptor(existing, 'version');
    const fields = descriptor && descriptor.value === PAUSE_VERSION ? PAUSE_STATE_FIELDS : STATE_FIELDS;
    check(keys.length === fields.length && keys.every(key => fields.includes(key)), 'invalid-state', 'Unexpected Passive Money state fields.');
    const s = {};
    for (const key of keys) s[key] = Object.getOwnPropertyDescriptor(existing, key).value;
    check((s.version === VERSION || s.version === PAUSE_VERSION) && count(s.sequence) && s.sequence >= 1, 'invalid-state', 'Invalid Passive Money version or sequence.');
    const pausedMs = s.version === PAUSE_VERSION ? s.pausedMs : 0;
    check(count(pausedMs) && (s.version !== PAUSE_VERSION || s.pausedAt === null || clock(s.pausedAt)), 'invalid-state', 'Invalid Passive Money pause ledger.');
    check((s.durationMs === 600000 && s.cooldownMs === 300000) ||
      (s.durationMs === 1200000 && s.cooldownMs === 240000) ||
      (s.durationMs === 1800000 && s.cooldownMs === 150000), 'invalid-state', 'Invalid captured Passive Money tier.');
    check(clock(s.startedAt) && clock(s.endsAt) && clock(s.cooldownEndsAt) && clock(s.lastAt) &&
      s.startedAt <= MAX_TIME - s.durationMs - s.cooldownMs - pausedMs && s.endsAt === s.startedAt + s.durationMs + pausedMs &&
      s.cooldownEndsAt === s.endsAt + s.cooldownMs, 'invalid-state', 'Invalid Passive Money absolute deadlines.');
    check(s.version !== PAUSE_VERSION || s.pausedAt === null || (s.pausedAt === s.lastAt && s.pausedAt < s.cooldownEndsAt),
      'invalid-state', 'Invalid Passive Money paused cursor.');
    check(typeof s.settled === 'boolean' && (s.settled ? s.lastAt >= s.endsAt : s.lastAt >= s.startedAt && s.lastAt < s.endsAt),
      'invalid-state', 'Invalid Passive Money chronological cursor.');
    check(count(s.visibleMs) && s.visibleMs <= s.durationMs && s.visibleMs <= Math.min(s.durationMs, s.lastAt - s.startedAt - pausedMs) &&
      count(s.creditedCents) && s.creditedCents === Math.floor(s.visibleMs / TICK_MS), 'invalid-state', 'Invalid Passive Money visible-time ledger.');
    return s;
  }
  function validate(existing) { try { normalize(existing); return true; } catch (_) { return false; } }
  function tierForLevel(actualLevel) {
    check(Number.isInteger(actualLevel) && actualLevel >= 1 && actualLevel <= 100, 'invalid-level', 'Supply the actual profile player level (1–100).');
    return {durationMs:actualLevel >= 44 ? 1800000 : actualLevel >= 42 ? 1200000 : 600000,
      cooldownMs:actualLevel >= 44 ? 150000 : actualLevel >= 42 ? 240000 : 300000};
  }
  function inspectedRun(run) {
    const r = copyData(run); dataKeys(r);
    check(typeof r._uiId === 'string' && r._uiId.trim().length > 0 && typeof r.phase === 'string', 'invalid-run', 'An identified origin run is required.');
    check(typeof r.money === 'number' && Number.isFinite(r.money), 'invalid-bank', 'The current-run Bank needs attention.');
    dataKeys(r.stats);
    check(typeof r.stats.moneyEarned === 'number' && Number.isFinite(r.stats.moneyEarned) && r.stats.moneyEarned >= 0,
      'invalid-bank', 'The run income statistic needs attention.');
    return {run:r, state:normalize(own(r, 'passiveMoney') ? r.passiveMoney : undefined)};
  }
  function usable(run) { return PHASES.includes(run.phase) && run.abandoned !== true; }
  function effectsAt(context, now) {
    if (context === undefined) return {zeroCooldowns:false,cooldownMultiplier:1};
    const keys = dataKeys(context);
    check(keys.every(key => key === 'pokerEvents'), 'invalid-context', 'Supply only an optional Poker event ledger.');
    if (!own(context, 'pokerEvents')) return {zeroCooldowns:false,cooldownMultiplier:1};
    check(E && typeof E.effectsAt === 'function', 'missing-events', 'The Poker events model is required for event authority.');
    return E.effectsAt(Object.getOwnPropertyDescriptor(context, 'pokerEvents').value, now);
  }
  function cooldownDuration(duration,context,now) {
    return context&&own(context,'pokerEvents')?E.cooldownDuration(duration,Object.getOwnPropertyDescriptor(context,'pokerEvents').value,now):duration;
  }
  function view(run, s, actualLevel, now, tier, effects, context) {
    const unlocked = actualLevel >= UNLOCK_LEVEL, eligibleRun = usable(run), rollback = !!s && now < s.lastAt;
    const paused = !!s && s.version === PAUSE_VERSION && s.pausedAt !== null;
    const at = s ? paused ? s.pausedAt : rollback ? s.lastAt : now : now;
    const sessionRemainingMs = s && !s.settled ? Math.max(0, s.endsAt - at) : 0;
    const active = unlocked && eligibleRun && !!s && !paused && !s.settled && !rollback && at < s.endsAt;
    // Saved native cooldown/deadlines remain authoritative after event expiry.
    // The event changes only present manual readiness AFTER the original end.
    const zeroCooldowns=false,cooldownMs=cooldownDuration(s?s.cooldownMs:tier.cooldownMs,context,now);
    const cooldownEndsAt=s?(effects.cooldownMultiplier===0.5?s.endsAt+cooldownMs:s.cooldownEndsAt):0;
    const coolingDown = !!s && at >= s.endsAt && at < cooldownEndsAt;
    return {ok:true, unlocked, eligibleRun, active, paused, hasSession:!!s, legacyClock:!!s && s.version === VERSION,
      sessionRemainingMs, ready:unlocked && eligibleRun && !paused && !rollback && (!s || at >= cooldownEndsAt),
      coolingDown, zeroCooldowns, pokerCooldownMultiplier:effects.cooldownMultiplier, clockRollback:rollback, expired:!!s && at >= s.endsAt, settled:!!s && s.settled,
      sequence:s ? s.sequence : 0, startedAt:s ? s.startedAt : 0, endsAt:s ? s.endsAt : 0,
      cooldownEndsAt, nativeCooldownEndsAt:s?s.cooldownEndsAt:0, durationMs:s ? s.durationMs : tier.durationMs,
      cooldownMs, nativeCooldownMs:s?s.cooldownMs:tier.cooldownMs, nextDurationMs:tier.durationMs, nextCooldownMs:cooldownDuration(tier.cooldownMs,context,now),
      remainingMs:active || paused ? sessionRemainingMs : 0, cooldownRemainingMs:coolingDown ? cooldownEndsAt - at : 0,
      visibleMs:s ? s.visibleMs : 0, creditedCents:s ? s.creditedCents : 0,
      maxCents:(s ? s.durationMs : tier.durationMs) / TICK_MS, centsPerSecond:1};
  }
  function failure(error) { return {ok:false,changed:false,awardedCents:0,earnedMs:0,code:error.code || 'invalid-input',reason:error.message || String(error)}; }
  function status(run, actualLevel, now, context) {
    try { const tier = tierForLevel(actualLevel); check(clock(now), 'invalid-time', 'Supply a nonnegative safe-integer absolute timestamp.');
      const effects = effectsAt(context, now), a = inspectedRun(run); return view(a.run, a.state, actualLevel, now, tier, effects, context);
    } catch (error) { return failure(error); }
  }
  function command(run, actualLevel, now, operation, context) {
    try {
      const tier = tierForLevel(actualLevel); check(clock(now), 'invalid-time', 'Supply a nonnegative safe-integer absolute timestamp.');
      const effects = effectsAt(context, now), a = inspectedRun(run);
      check(actualLevel >= UNLOCK_LEVEL, 'locked', 'Passive Money unlocks at actual player Level 40.');
      check(usable(a.run), 'ineligible-run', 'Passive Money needs the active, non-abandoned origin run.');
      check(!a.state || now >= a.state.lastAt, 'clock-rollback', 'The absolute clock moved backwards. No time was forced forward.');
      const result = operation(a.run, a.state, tier, effects);
      result.status = view(a.run, own(a.run, 'passiveMoney') ? a.run.passiveMoney : null, actualLevel, now, tier, effects, context);
      return {run:a.run, result};
    } catch (error) { return {run, result:failure(error)}; }
  }
  function start(run, actualLevel, now, options, context) {
    return command(run, actualLevel, now, (r, s, tier, effects) => {
      check(options === undefined || (dataKeys(options).length === 1 && own(options, 'pauseClock') && typeof options.pauseClock === 'boolean'), 'invalid-options', 'Supply only an explicit boolean pauseClock option.');
      check(!s || ((s.version !== PAUSE_VERSION || s.pausedAt === null) && now >= s.endsAt && now >= s.endsAt+cooldownDuration(s.cooldownMs,context,now)), s && s.version === PAUSE_VERSION && s.pausedAt !== null ? 'paused' : s && now < s.endsAt ? 'active' : 'cooldown', 'This session is active, paused or still cooling down.');
      check(!s || s.sequence < MAX_TIME, 'sequence-overflow', 'Passive Money sequence cannot safely advance.');
      check(now <= MAX_TIME - tier.durationMs - tier.cooldownMs, 'clock-overflow', 'The captured session deadlines would overflow.');
      r.passiveMoney = {version:VERSION, sequence:s ? s.sequence + 1 : 1, startedAt:now, endsAt:now + tier.durationMs,
        durationMs:tier.durationMs, cooldownMs:tier.cooldownMs, cooldownEndsAt:now + tier.durationMs + tier.cooldownMs,
        lastAt:now, visibleMs:0, creditedCents:0, settled:false};
      if (options && options.pauseClock) Object.assign(r.passiveMoney, {version:PAUSE_VERSION,pausedAt:null,pausedMs:0});
      return {ok:true,changed:true,awardedCents:0,earnedMs:0,code:'started',sequence:r.passiveMoney.sequence};
    }, context);
  }
  function cleanCentNoise(value) {
    const cents = Math.round(value * 100), nearest = cents / 100;
    // Do not round genuine tiny/subcent legacy data to zero or apply a large
    // relative-epsilon tolerance at large banks. Only near-cent arithmetic dust.
    return Number.isSafeInteger(cents) && (nearest !== 0 || value === 0) &&
      Math.abs(nearest - value) <= Math.min(1e-12, Number.EPSILON * Math.max(1, Math.abs(value)) * 4) ? nearest : value;
  }
  function decimal(value) {
    const parts = String(value).toLowerCase().split('e'), exponent = parts.length === 2 ? Number(parts[1]) : 0;
    const pieces = parts[0].split('.'), fraction = pieces[1] || '';
    let scale = fraction.length - exponent, units = BigInt(pieces[0] + fraction);
    if (scale < 0) { units *= 10n ** BigInt(-scale); scale = 0; }
    return {units,scale};
  }
  function decimalText(units, scale) {
    const negative = units < 0n; let digits = String(negative ? -units : units);
    if (scale) { digits = digits.padStart(scale + 1, '0'); digits = digits.slice(0, -scale) + '.' + digits.slice(-scale); }
    return (negative ? '-' : '') + digits;
  }
  function addCents(value, cents) {
    const base = cleanCentNoise(value), a = decimal(base), scale = Math.max(2, a.scale);
    const intended = a.units * 10n ** BigInt(scale - a.scale) + BigInt(cents) * 10n ** BigInt(scale - 2);
    const out = Number(decimalText(intended, scale));
    check(Number.isFinite(out) && out > value, 'precision', 'A full cent award cannot be represented without losing existing Bank or income precision.');
    const b = decimal(out), common = Math.max(scale, b.scale);
    check(b.units * 10n ** BigInt(common - b.scale) === intended * 10n ** BigInt(common - scale),
      'precision', 'A full cent award cannot be represented without losing existing Bank or income precision.');
    return out;
  }
  function poll(run, actualLevel, now, observedMs, context) {
    return command(run, actualLevel, now, (r, s) => {
      check(count(observedMs), 'invalid-observation', 'Observable eligible milliseconds must be a nonnegative safe integer.');
      if (!s || s.settled || (s.version === PAUSE_VERSION && s.pausedAt !== null)) return {ok:true,changed:false,awardedCents:0,earnedMs:0,code:s && s.version === PAUSE_VERSION && s.pausedAt !== null ? 'paused' : s ? 'settled' : 'idle'};
      // A forward jump is not evidence of observed time. In particular, a
      // one-second observation wholly AFTER expiry earns nothing before expiry.
      const end = Math.min(now, s.endsAt), begin = Math.max(s.lastAt, s.startedAt, now - observedMs);
      const earnedMs = Math.min(s.durationMs - s.visibleMs, Math.max(0, end - begin));
      const visibleMs = s.visibleMs + earnedMs, creditedCents = Math.floor(visibleMs / TICK_MS);
      const awardedCents = creditedCents - s.creditedCents, settled = now >= s.endsAt;
      if (awardedCents > 0) { const money = addCents(r.money, awardedCents), income = addCents(r.stats.moneyEarned, awardedCents);
        r.money = money; r.stats.moneyEarned = income; }
      const changed = now !== s.lastAt || earnedMs > 0 || settled !== s.settled;
      if (changed) { s.lastAt = now; s.visibleMs = visibleMs; s.creditedCents = creditedCents; s.settled = settled; r.passiveMoney = s; }
      return {ok:true,changed,awardedCents,earnedMs,code:settled ? 'settled' : awardedCents ? 'earned' : 'observed',sequence:s.sequence};
    }, context);
  }
  // Explicit power command only. v1 reads remain absolute and byte-preserving;
  // converting a live ledger records remaining NOW, never an invented past pause.
  function setPaused(run, actualLevel, now, paused, observedMs = 0, context) {
    return command(run, actualLevel, now, (r, s) => {
      check(typeof paused === 'boolean' && count(observedMs), 'invalid-observation', 'Supply a boolean pause and nonnegative observed milliseconds.');
      const wasPaused = !!s && s.version === PAUSE_VERSION && s.pausedAt !== null;
      if (!s || wasPaused === paused || (!wasPaused && now >= s.cooldownEndsAt))
        return {ok:true,changed:false,awardedCents:0,earnedMs:0,code:wasPaused ? 'paused' : s ? 'unchanged' : 'idle'};
      if (paused) {
        const proposed = poll(r, actualLevel, now, observedMs, context);
        check(proposed.result.ok, proposed.result.code, proposed.result.reason);
        Object.assign(r, proposed.run); s = normalize(r.passiveMoney);
        Object.assign(s, {version:PAUSE_VERSION,pausedMs:s.version === PAUSE_VERSION ? s.pausedMs : 0,pausedAt:now,lastAt:now});
        r.passiveMoney = s; normalize(s);
        return {...proposed.result,ok:true,changed:true,code:'paused',sequence:s.sequence};
      }
      const gap = now - s.pausedAt;
      check(s.cooldownEndsAt <= MAX_TIME - gap, 'clock-overflow', 'Resuming these captured deadlines would overflow.');
      s.pausedMs += gap; s.endsAt += gap; s.cooldownEndsAt += gap; s.lastAt = now; s.pausedAt = null;
      r.passiveMoney = s; normalize(s);
      return {ok:true,changed:true,awardedCents:0,earnedMs:0,code:'resumed',sequence:s.sequence};
    }, context);
  }
  // Elapsed time is authorized only through these explicit APIs. Descriptor-first
  // inspection and command() retain all legacy shape/level/run/clock checks.
  function pollElapsed(run, actualLevel, now, context) {
    return command(run, actualLevel, now, (r, s) => {
      const proposal = poll(r, actualLevel, now, s ? now - s.lastAt : 0, context);
      check(proposal.result.ok, proposal.result.code, proposal.result.reason);
      Object.assign(r, proposal.run);
      return proposal.result;
    }, context);
  }
  // A denied restart discards the ENTIRE proposal, including any hypothetical
  // settlement. A successful restart journals the old award and new session in
  // one RUN write; it cannot erase an unclaimed expired session on reload.
  const priorSessions = new WeakMap();
  function priorSession(proposal) { const state=priorSessions.get(proposal);return state===undefined?undefined:copyData(state); }
  function startElapsed(run, actualLevel, now, options, context) {
    const folded = pollElapsed(run, actualLevel, now, context);
    if (!folded.result.ok) return folded;
    const next = start(folded.run, actualLevel, now, options, context);
    if (!next.result.ok) return {run,result:next.result};
    next.result = {...next.result,awardedCents:folded.result.awardedCents,earnedMs:folded.result.earnedMs};
    if (folded.run.passiveMoney) priorSessions.set(next,folded.run.passiveMoney);
    return next;
  }
  // Essential pre-policy checkpoint: fold through the exact boundary BEFORE
  // pausing. Resuming a paused ledger credits no closed/policy-off interval and
  // shifts the captured remaining session/cooldown deadlines by the saved gap.
  function setPausedElapsed(run, actualLevel, now, paused, context) {
    const folded = pollElapsed(run, actualLevel, now, context);
    if (!folded.result.ok) return folded;
    const next = setPaused(folded.run, actualLevel, now, paused, 0, context);
    if (!next.result.ok) return {run,result:next.result};
    next.result = {...next.result,changed:folded.result.changed || next.result.changed,
      awardedCents:folded.result.awardedCents + next.result.awardedCents,
      earnedMs:folded.result.earnedMs + next.result.earnedMs};
    return next;
  }
  // Distinct optional full-clock receipt. ALL original v1/v2 function bodies above
  // remain exact. Only explicit version dispatch below can enter this namespace.
  const BOOST_VERSION = 3, BOOST_FIELDS = Object.freeze(['version','sequence','base','lastAt','pausedAt','sessionPausedMs','cooldownPausedMs','sessionBonusMs','cooldownBonusMs','creditedCents','boostRevision']);
  const finiteClock = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= MAX_TIME;
  const isBoosted = s => !!s && typeof s === 'object' && Object.getOwnPropertyDescriptor(s,'version')?.value === BOOST_VERSION;
  function boostLeft(s,at) {
    // Cancel integer UTC anchors BEFORE fractional work. Absolute epoch-rounded
    // derived S/K must never pay a final cent, change phase or unlock early.
    return {session:s.base.endsAt-at+s.sessionPausedMs-s.sessionBonusMs,
      cooldown:s.base.cooldownEndsAt-at+s.sessionPausedMs+s.cooldownPausedMs-(s.sessionBonusMs+s.cooldownBonusMs)};
  }
  function boostNumbers(s) {
    const b=s.base, D=b.durationMs, C=b.cooldownMs, P=b.version===PAUSE_VERSION?b.pausedMs:0;
    const U=Math.min(D,Math.max(0,b.lastAt-b.startedAt-P));
    const S=b.endsAt+s.sessionPausedMs-s.sessionBonusMs, K=S+C+s.cooldownPausedMs-s.cooldownBonusMs;
    const Q=boostLeft(s,s.lastAt).session<=0?D-U:Math.min(D-U,Math.max(0,s.lastAt-b.lastAt-s.sessionPausedMs)+s.sessionBonusMs);
    return {D,C,U,S,K,Q,W:b.visibleMs+Q};
  }
  function normalizeBoosted(existing) {
    const keys=dataKeys(existing);
    check(keys.length===BOOST_FIELDS.length&&keys.every(k=>BOOST_FIELDS.includes(k)),'invalid-state','Unexpected full-clock Passive Money fields.');
    const s={};for(const k of keys)s[k]=Object.getOwnPropertyDescriptor(existing,k).value;
    s.base=normalize(s.base);
    check(s.version===BOOST_VERSION&&s.base&&count(s.sequence)&&s.sequence===s.base.sequence&&
      (s.base.version!==PAUSE_VERSION||s.base.pausedAt===null),'invalid-state','Invalid original full-clock session base.');
    check(clock(s.lastAt)&&s.lastAt>=s.base.lastAt&&count(s.sessionPausedMs)&&count(s.cooldownPausedMs)&&
      (s.pausedAt===null||clock(s.pausedAt)&&s.pausedAt===s.lastAt),'invalid-state','Invalid full-clock UTC/pause cursor.');
    // Type-check BEFORE arithmetic: invalid data cannot execute valueOf/getters.
    check(finiteClock(s.sessionBonusMs)&&finiteClock(s.cooldownBonusMs)&&count(s.boostRevision)&&s.boostRevision>0,
      'invalid-state','Invalid finite full-clock bonus fields.');
    const unpaused=s.lastAt-s.base.lastAt-s.sessionPausedMs-s.cooldownPausedMs;
    // Every admitted UTC bracket is >=1ms and REAL<=UTC+64ms. Summed across
    // disjoint brackets, even that extremal density is <=(1+64)*0.5 per UTC.
    // This is only a structural upper bound, NEVER an observation authority.
    check(unpaused>0&&s.sessionBonusMs+s.cooldownBonusMs<=32.5*unpaused+1e-7,
      'invalid-state','Noncausal aggregate full-clock pause/bonus budget.');
    const n=boostNumbers(s), c0=Math.min(n.C,Math.max(0,s.base.lastAt-s.base.endsAt));
    check(s.sessionBonusMs<=n.D-n.U&&s.cooldownBonusMs<=n.C-c0&&s.sessionBonusMs+s.cooldownBonusMs>0,
      'invalid-state','Invalid finite full-clock bonus budget.');
    check(finiteClock(n.S)&&finiteClock(n.K)&&n.K>=n.S&&
      (n.U===n.D?s.sessionBonusMs===0:boostLeft(s,s.base.lastAt).session>=0)&&
      (c0===n.C?s.cooldownBonusMs===0:boostLeft(s,s.base.lastAt).cooldown>=0)&&
      (boostLeft(s,s.lastAt).session<=0||s.cooldownBonusMs===0&&s.cooldownPausedMs===0)&&
      (s.pausedAt===null||boostLeft(s,s.lastAt).cooldown>0)&&s.lastAt>s.base.lastAt,
      'invalid-state','Noncausal full-clock phase boundaries.');
    check(count(s.creditedCents)&&s.creditedCents===Math.floor(n.W/TICK_MS)&&n.W>=s.base.visibleMs&&n.W<=n.D,
      'invalid-state','Full-clock work and credited cents disagree.');
    return s;
  }
  function normalizeAny(s) { return isBoosted(s)?normalizeBoosted(s):normalize(s); }
  function validateAny(s) { try { normalizeAny(s);return true; } catch(_) {return false;} }
  // Read-only derived work for alternate payout sinks. Keep W as two terms
  // until the alternate kernel performs exact arithmetic; don't round at cents
  // or lose the low end of Q to the binary addition with base.visibleMs.
  function work(s) {
    const n=normalizeAny(s);if(!n)return null;
    if(n.version!==BOOST_VERSION)return {sequence:n.sequence,base:n.visibleMs,added:0};
    return {sequence:n.sequence,base:n.base.visibleMs,added:boostNumbers(n).Q};
  }
  function inspectedAny(run) {
    const r=copyData(run);dataKeys(r);
    check(typeof r._uiId==='string'&&r._uiId.trim().length>0&&typeof r.phase==='string','invalid-run','An identified origin run is required.');
    check(typeof r.money==='number'&&Number.isFinite(r.money),'invalid-bank','The current-run Bank needs attention.');dataKeys(r.stats);
    check(typeof r.stats.moneyEarned==='number'&&Number.isFinite(r.stats.moneyEarned)&&r.stats.moneyEarned>=0,'invalid-bank','The run income statistic needs attention.');
    return {run:r,state:normalizeAny(own(r,'passiveMoney')?r.passiveMoney:undefined)};
  }
  function viewBoosted(run,s,level,now,context) {
    const tier=tierForLevel(level),effects=effectsAt(context,now),n=boostNumbers(s),paused=s.pausedAt!==null,rollback=now<s.lastAt;
    const at=paused?s.pausedAt:rollback?s.lastAt:now,unlocked=level>=UNLOCK_LEVEL,eligibleRun=usable(run);
    const left=boostLeft(s,at),threshold=cooldownDuration(n.C,context,now),cdWork=Math.min(n.C,Math.max(0,n.C-left.cooldown));
    const expired=left.session<=0,sessionRemainingMs=Math.max(0,left.session),cooldownRemainingMs=expired?Math.max(0,threshold-cdWork):0;
    // Royal's current zero remainder is NOT a saved historical completion time.
    const cooldownEndsAt=effects.cooldownMultiplier===0.5&&expired?at+cooldownRemainingMs:n.K;
    return {ok:true,unlocked,eligibleRun,active:unlocked&&eligibleRun&&!paused&&!rollback&&!expired,paused,hasSession:true,legacyClock:false,
      sessionRemainingMs,ready:unlocked&&eligibleRun&&!paused&&!rollback&&expired&&cdWork>=threshold,
      coolingDown:expired&&cdWork<threshold,zeroCooldowns:false,pokerCooldownMultiplier:effects.cooldownMultiplier,clockRollback:rollback,
      expired,settled:boostLeft(s,s.lastAt).session<=0,sequence:s.sequence,startedAt:s.base.startedAt,endsAt:n.S,cooldownEndsAt,nativeCooldownEndsAt:n.K,
      durationMs:n.D,cooldownMs:threshold,nativeCooldownMs:n.C,nextDurationMs:tier.durationMs,nextCooldownMs:cooldownDuration(tier.cooldownMs,context,now),
      remainingMs:!expired?sessionRemainingMs:0,cooldownRemainingMs,visibleMs:n.W,creditedCents:s.creditedCents,maxCents:n.D/TICK_MS,centsPerSecond:1};
  }
  function statusAny(run,level,now,context) {
    if(!isBoosted(Object.getOwnPropertyDescriptor(run||{},'passiveMoney')?.value))return status(run,level,now,context);
    try {check(clock(now),'invalid-time','Supply a nonnegative safe-integer absolute timestamp.');const a=inspectedAny(run);return viewBoosted(a.run,a.state,level,now,context);}catch(e){return failure(e);}
  }
  function boostCommand(run,level,now,context,operation) {
    try {
      const tier=tierForLevel(level);check(clock(now),'invalid-time','Supply a nonnegative safe-integer absolute timestamp.');effectsAt(context,now);
      const a=inspectedAny(run);check(level>=UNLOCK_LEVEL,'locked','Passive Money unlocks at actual player Level40.');
      check(usable(a.run),'ineligible-run','Passive Money needs the active, non-abandoned origin run.');
      check(!a.state||now>=a.state.lastAt,'clock-rollback','The absolute clock moved backwards. No time was forced forward.');
      const result=operation(a.run,a.state,tier);result.status=statusAny(a.run,level,now,context);return {run:a.run,result};
    }catch(e){return {run,result:failure(e)};}
  }
  function boostDraft(s) {
    if(s.version===BOOST_VERSION)return copyData(s);
    return {version:BOOST_VERSION,sequence:s.sequence,base:copyData(s),lastAt:s.lastAt,pausedAt:null,
      sessionPausedMs:0,cooldownPausedMs:0,sessionBonusMs:0,cooldownBonusMs:0,creditedCents:s.creditedCents,boostRevision:0};
  }
  function boostProof(input,s,level,now) {
    if(input===undefined)return null;
    const p=copyData(input),keys=dataKeys(p);
    check(keys.length===2&&keys.includes('receipt')&&keys.includes('slices')&&Array.isArray(p.slices),'invalid-observation','Supply one strict receipt and native observed slices.');
    if(p.receipt===undefined||level<50)return null;
    const r=p.receipt,rk=dataKeys(r),fields=['version','revision','startedAt','activeUntil','cooldownUntil'];
    check(rk.length===fields.length&&rk.every(k=>fields.includes(k))&&r.version===1&&count(r.revision)&&r.revision>0&&
      [r.startedAt,r.activeUntil,r.cooldownUntil].every(clock)&&r.activeUntil-r.startedAt===60000&&r.cooldownUntil-r.activeUntil===600000,
      'invalid-observation','Invalid current native Game Speed receipt.');
    if(s.version===BOOST_VERSION&&r.revision<s.boostRevision)return null;
    let end=s.lastAt,total=0;
    for(const slice of p.slices){const k=dataKeys(slice);
      check(k.length===3&&k.every(x=>['fromAt','toAt','realMs'].includes(x))&&clock(slice.fromAt)&&clock(slice.toAt)&&slice.toAt>slice.fromAt&&
        slice.fromAt>=end&&slice.toAt<=now&&finiteClock(slice.realMs)&&slice.realMs>0&&slice.realMs<=2500&&
        Math.abs(slice.toAt-slice.fromAt-slice.realMs)<=64,'invalid-observation','An observed slice is stale, overlapping, unbounded or nonnative.');
      end=slice.toAt;total+=slice.realMs;check(total<=2500,'invalid-observation','One native budget exceeds2500real milliseconds.');
    }
    return p;
  }
  function walkBoost(s,from,to,beta) {
    let cursor=0,session=boostLeft(s,from).session>0;const total=to-from;
    // Fractional offsets stay inside the ORIGINAL integer UTC bracket. Never
    // feed epoch-rounded derived deadlines back into REAL bonus consumption.
    for(let phase=0;cursor<total&&phase<2;phase++) {
      const left=boostLeft(s,from),remaining=(session?left.session:left.cooldown)-cursor;
      if(remaining<=0)return;
      const required=remaining/(1+beta),span=Math.min(total-cursor,required),hit=required<=total-cursor;
      if(beta>0){if(session)s.sessionBonusMs+=beta*span;else s.cooldownBonusMs+=beta*span;}
      cursor+=span;
      if(!hit||!session)return;
      session=false;
    }
  }
  function settleBoost(r,s,old,now,bonusMs) {
    const oldW=old.version===BOOST_VERSION?boostNumbers(old).W:old.visibleMs;
    s.lastAt=now;const n=boostNumbers(s);s.creditedCents=Math.floor(n.W/TICK_MS);
    const awardedCents=s.creditedCents-old.creditedCents;
    if(awardedCents>0){r.money=addCents(r.money,awardedCents);r.stats.moneyEarned=addCents(r.stats.moneyEarned,awardedCents);}
    normalizeBoosted(s);r.passiveMoney=s;
    return {ok:true,changed:serializedBoost(s)!==serializedBoost(old),awardedCents,earnedMs:n.W-oldW,bonusMs,
      code:boostLeft(s,s.lastAt).session<=0?'settled':awardedCents?'earned':'accruing',sequence:s.sequence};
  }
  const serializedBoost=s=>JSON.stringify(s);
  function advanceBoosted(run,level,now,observation,context) {
    return boostCommand(run,level,now,context,(r,old)=>{
      if(!old)return {ok:true,changed:false,awardedCents:0,earnedMs:0,bonusMs:0,code:'idle'};
      if(old.version===BOOST_VERSION?old.pausedAt!==null:old.version===PAUSE_VERSION&&old.pausedAt!==null)
        return {ok:true,changed:false,awardedCents:0,earnedMs:0,bonusMs:0,code:'paused'};
      const proof=boostProof(observation,old,level,now),s=boostDraft(old),before=s.sessionBonusMs+s.cooldownBonusMs;
      if(proof)for(const p of proof.slices){
        const begin=Math.max(p.fromAt,proof.receipt.startedAt),end=Math.min(p.toAt,proof.receipt.activeUntil);
        if(end>begin)walkBoost(s,begin,end,0.5*p.realMs/(p.toAt-p.fromAt));
      }
      const bonusMs=s.sessionBonusMs+s.cooldownBonusMs-before;
      if(old.version!==BOOST_VERSION&&bonusMs===0){const p=pollElapsed(r,level,now,context);check(p.result.ok,p.result.code,p.result.reason);Object.assign(r,p.run);return {...p.result,bonusMs:0};}
      if(bonusMs>0)s.boostRevision=proof.receipt.revision;
      if(now===old.lastAt||old.version===BOOST_VERSION&&boostLeft(old,old.lastAt).cooldown<=0&&bonusMs===0)
        return {ok:true,changed:false,awardedCents:0,earnedMs:0,bonusMs:0,code:'ready'};
      return settleBoost(r,s,old,now,bonusMs);
    });
  }
  function pollElapsedAny(run,level,now,context) {return isBoosted(Object.getOwnPropertyDescriptor(run||{},'passiveMoney')?.value)?advanceBoosted(run,level,now,undefined,context):pollElapsed(run,level,now,context);}
  function setPausedElapsedAny(run,level,now,paused,context) {
    if(!isBoosted(Object.getOwnPropertyDescriptor(run||{},'passiveMoney')?.value))return setPausedElapsed(run,level,now,paused,context);
    return boostCommand(run,level,now,context,(r,old)=>{
      check(typeof paused==='boolean','invalid-observation','Supply an explicit boolean pause.');
      const was=old.pausedAt!==null;
      if(was===paused)return {ok:true,changed:false,awardedCents:0,earnedMs:0,code:was?'paused':'unchanged'};
      if(was){const s=copyData(old),gap=now-s.pausedAt;
        if(boostLeft(s,s.pausedAt).session>0)s.sessionPausedMs+=gap;else s.cooldownPausedMs+=gap;
        s.pausedAt=null;s.lastAt=now;normalizeBoosted(s);r.passiveMoney=s;
        return {ok:true,changed:true,awardedCents:0,earnedMs:0,code:'resumed',sequence:s.sequence};}
      const folded=pollElapsedAny(r,level,now,context);check(folded.result.ok,folded.result.code,folded.result.reason);Object.assign(r,folded.run);
      const s=normalizeBoosted(r.passiveMoney);if(boostLeft(s,now).cooldown<=0)return folded.result;
      s.pausedAt=now;s.lastAt=now;normalizeBoosted(s);r.passiveMoney=s;return {...folded.result,changed:true,code:'paused'};
    });
  }
  function startElapsedAny(run,level,now,options,context) {
    if(!isBoosted(Object.getOwnPropertyDescriptor(run||{},'passiveMoney')?.value))return startElapsed(run,level,now,options,context);
    const folded=pollElapsedAny(run,level,now,context);if(!folded.result.ok)return folded;
    const out=boostCommand(folded.run,level,now,context,(r,s,tier)=>{
      check(options===undefined||(dataKeys(options).length===1&&own(options,'pauseClock')&&typeof options.pauseClock==='boolean'),'invalid-options','Supply only an explicit boolean pauseClock option.');
      const state=viewBoosted(r,s,level,now,context);check(state.ready,state.paused?'paused':state.active?'active':'cooldown','This session is active, paused or still cooling down.');
      check(s.sequence<MAX_TIME,'sequence-overflow','Passive Money sequence cannot safely advance.');
      check(now<=MAX_TIME-tier.durationMs-tier.cooldownMs,'clock-overflow','The captured session deadlines would overflow.');
      r.passiveMoney={version:VERSION,sequence:s.sequence+1,startedAt:now,endsAt:now+tier.durationMs,durationMs:tier.durationMs,
        cooldownMs:tier.cooldownMs,cooldownEndsAt:now+tier.durationMs+tier.cooldownMs,lastAt:now,visibleMs:0,creditedCents:0,settled:false};
      if(options&&options.pauseClock)Object.assign(r.passiveMoney,{version:PAUSE_VERSION,pausedAt:null,pausedMs:0});
      return {ok:true,changed:true,awardedCents:folded.result.awardedCents,earnedMs:folded.result.earnedMs,code:'started',sequence:s.sequence+1};
    });
    if(!out.result.ok)return {run,result:out.result};
    priorSessions.set(out,folded.run.passiveMoney);return out;
  }
  return Object.freeze({VERSION,PAUSE_VERSION,BOOST_VERSION,BOOST_FIELDS,UNLOCK_LEVEL,TICK_MS,MAX_TIME,PHASES,STATE_FIELDS,PAUSE_STATE_FIELDS,create:start,start,poll,setPaused,
      pollElapsed:pollElapsedAny,startElapsed:startElapsedAny,setPausedElapsed:setPausedElapsedAny,status:statusAny,normalize:normalizeAny,validate:validateAny,advanceBoosted,work,priorSession,tierForLevel,copyData});
}));
;

/* ==== food-catalog.js ==== */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module !== null &&
      Object.prototype.hasOwnProperty.call(module, 'exports')) {
    module.exports = api;
  } else {
    if (Object.getOwnPropertyDescriptor(root, 'BalatroFoodCatalog')) {
      throw new Error('FOOD_GLOBAL_EXISTS');
    }
    Object.defineProperty(root, 'BalatroFoodCatalog', {
      value: api, enumerable: true, writable: false, configurable: false
    });
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // Native rules are implemented in food-effects.js. Seven immutable public columns.
  function R(id, name, benefit, drawback, duration, hook, help) {
    return Object.freeze({id, name, benefit, drawback, duration, hook, help});
  }
  const catalog = [
    R('F001','Black Olive','Interest cap +$2','Hands -2; no early cash','B','E:B+E:P','B start: cap delta +2.'),
    R('F002','Tomato Toast','Start +1 hand','Start -1 discard; minimum rule','B','E:B','B start hands +1, discards -1.'),
    R('F003','Cucumber Sandwich','Start +1 discard','Each score -20 Chips; no extra draw','B','E:B+E:S','B start d+1; score C-20.'),
    R('F004','Carrot Sticks','First 1-card discard refunded','Each score -1 Mult; once only','B','N:R+E:S','First n=1 discard refunds 1 d.'),
    R('F005','Pea Soup','Each score +35 Chips','Start -1 discard','B','E:B+E:S','C+35; B start d-1.'),
    R('F006','Roasted Pepper','First hand x1.30 Mult','Later hands x0.90 Mult','B','E:S','k=1 factor1.30; k>1 factor0.90.'),
    R('F007','Sweetcorn Cup','Discards build +10 Chips, max30','Start -1 hand','B','E:B+E:S','C+10*min(v,3); hands -1.'),
    R('F008','Baked Potato','2+ hands left: +40 Chips','Last hand -10 Chips','B','E:S','h>=2 C+40; h=0 C-10; h=1 neutral.'),
    R('F009','Spinach Parcel','Last hand +5 Mult','Earlier hands -1 Mult','B','E:S','h=0 M+5; h>0 M-1.'),
    R('F010','Pumpkin Wedge','Blind target -10%','Start -1 hand','B','N:T+E:B','Target factor0.90; hands -1.'),
    R('F011','Apple Slice','1-card plays +20 Chips','4+ card plays -10 Chips','B','E:S','n=1 C+20; n>=4 C-10.'),
    R('F012','Banana Split','2-card plays +3 Mult','Other sizes -1 Mult','B','E:S','n=2 M+3; n!=2 M-1.'),
    R('F013','Orange Segments','Scored ranks +10 Chips each, max50','Start -1 discard; Stone excluded','B','E:B+E:S','Distinct scored ranks; d-1.'),
    R('F014','Strawberry Skewer','Exactly 3 scoring cards +50 Chips','Other known counts -10 Chips','B','E:S','q=3 C+50; other known q C-10.'),
    R('F015','Blueberry Muffin','First Pair +6 Mult','Later Pairs -2 Mult','B','N:H+E:S','Exact Pair; other types neutral.'),
    R('F016','Pear Tart','Two Pair +4 Mult','Other known types -10 Chips','B','E:S','Exact Two Pair, not subhands.'),
    R('F017','Peach Crumble','Full House x1.35 Mult','Other known types x0.95 Mult','B','E:S','Exact Full House, not subhands.'),
    R('F018','Pineapple Rings','Straight +60 Chips','Flush -2 Mult','B','E:S','Exact Straight/Flush only.'),
    R('F019','Mango Cubes','Flush +5 Mult','Following play -15 Chips','B','N:H+E:S','Flush arms next-play penalty; no stacking.'),
    R('F020','Watermelon Wedge','6-card plays +80 Chips','1-3 card plays -15 Chips','B','E:S','n=6 C+80; n<=3 C-15; native cap stays.'),
    R('F021','Oat Porridge','+8 Chips per hand played, max40','Each score -2 Mult','B','E:S','C+8*min(k,5); M-2.'),
    R('F022','Cheese Sandwich','Previous type repeated: +3 Mult','Type change -10 Chips','B','N:H+E:S','Compare previous public type; first neutral.'),
    R('F023','Rice Ball','+1 Mult per eligible held card, max5','Each score -15 Chips','B','E:S','Face-up held excludes selected; C-15.'),
    R('F024','Sesame Bagel','+8 Chips per scored suit, max32','Start -1 hand','B','E:B+E:S','Distinct printed suits; hands -1.'),
    R('F025','Wholegrain Roll','Before any discard +25 Chips','Afterwards -1 Mult','B','E:S','v=0 C+25; v>0 M-1.'),
    R('F026','Buttered Noodles','No scored faces +40 Chips','Any scored face -2 Mult','B','E:S','Wholly eligible scored set; printed J-Q-K.'),
    R('F027','Couscous Bowl','After first scoring card +5 Chips each','Solo scoring card -1 Mult','B','E:S','C+5*max(0,q-1), max25; q=1 M-1.'),
    R('F028','Quinoa Salad','All scored ranks different +3 Mult','Repeated ranks -15 Chips; Stone fails','B','E:S','Nonempty wholly eligible distinct ranked set.'),
    R('F029','Corn Tortilla','First 3+ discard fuels next hand +3 Mult','Each score -15 Chips','B','N:H+E:S','One token from first qualifying discard.'),
    R('F030','Pretzel Twist','Odd hands +30 Chips; even +3 Mult','Start -1 discard','B','E:B+E:S','k odd C+30, even M+3; d-1.'),
    R('F031','Lentil Stew','+10 Chips per discard left, max50','Start -1 hand','B','E:B+E:S','C+10*min(d,5); hands -1.'),
    R('F032','Chickpea Fritter','1-card discard fuels next +15 Chips','Other discard clears; always -1 Mult','B','N:H+E:S','Last discard n=1 arms one-play C+15.'),
    R('F033','Black Bean Taco','4+ discard fuels next +5 Mult','Other discard clears; first hand -20 Chips','B','N:H+E:S','Last discard n>=4 arms; k=1 C-20.'),
    R('F034','Edamame Cup','First voluntary discard adds 1 hand','Each score -20 Chips','B','N:R+E:S','Once only; native hand locks win.'),
    R('F035','Hummus Dip','1-2 card opener arms discard refund','Start -1 hand','B','N:R+N:H+E:B','Legal k=1,n<=2: next d refund once; locks win.'),
    R('F036','Tofu Cubes','+12 Chips per type tried, max60','Each score -2 Mult','B','N:H+E:S','C+12*min(public types used,5); M-2.'),
    R('F037','Peanut Butter Toast','Held 2s +3 Mult each, max9','Scored Aces -15 Chips each, max30','B','E:S','M+3*min(held 2s,3); C-15*min(scored Aces,2).'),
    R('F038','Almond Biscuit','Scored 3,5,7 +12 Chips each, max36','Held Kings -1 Mult each, max3','B','E:S','C+12*min(matches,3); M-min(held Kings,3).'),
    R('F039','Cashew Crunch','Scored Stone +20 Chips each, max60','No scored Stone -1 Mult','B','E:S','C+20*min(scored Stones,3); zero M-1.'),
    R('F040','Walnut Loaf','Score Bonus and Mult cards: +4 Mult','Known failure -10 Chips','B','E:S','Both enhancement kinds together required.'),
    R('F041','Cheddar Cube','Exactly 3 active Jokers +4 Mult','More than 3 -20 Chips','B','E:S','Active physical Jokers; copies not new items.'),
    R('F042','Mozzarella Bite','+15 Chips per free Joker slot, max45','No free Joker slot -1 Mult','B','E:S','Native live free capacity, no added slot.'),
    R('F043','Yogurt Parfait','+2 Mult per owned consumable, max6','No consumables -15 Chips','B','E:S','Count owned, max3; no generation.'),
    R('F044','Cottage Cheese Bowl','Free consumable slot +30 Chips','Full consumable capacity -2 Mult','B','E:S','Native live free capacity >0, no override.'),
    R('F045','Egg Muffin','Active Boss +6 Mult','Suppressed/other Blind -15 Chips','B','E:S','Native activeBoss true required.'),
    R('F046','Omelette Roll','Active Boss target -8%','Otherwise target +4%','B','N:T','Factor0.92 or1.04; recheck suppression.'),
    R('F047','Custard Cup','Hand1 +60 Chips; hand2 +30','Later hands -10 Chips','B','E:S','k=1/2 C+60/+30; k>=3 C-10.'),
    R('F048','Rice Pudding','Held Steel +15 Chips each, max45','Each score x0.95 Mult','B','E:S','Eligible held Steel max3; M factor0.95.'),
    R('F049','Honey Pancake','Each score +4 Mult','Unused-hand cashout halved','B','E:S+E:P','Native Remaining hands H: delta -ceil(H/2).'),
    R('F050','Waffle Square','Double unused-hand cash, max +$4','Start -1 discard','B','E:B+E:P','H delta +min(4,H); native zero stays zero.'),
    R('F051','Salmon Rice Bowl','Interest divisor reduced by $1','Start -1 hand','B','E:B+E:P','Native divisor reduction1, min1; no early pay.'),
    R('F052','Tuna Sandwich','Interest cap +$4','No unused-hand cashout','B','E:P','Cap delta+4; H zero rule; Green still zero.'),
    R('F053','Fish Finger','Blind reward x1.5','No Interest','B','E:P','Reward delta floor(L/2); base0 stays0.'),
    R('F054','Shrimp Dumpling','Double held-Gold cash, max +$6','Each score -2 Mult','B','E:S+E:P','Native Held Gold L: +min(6,L); no triggers.'),
    R('F055','Chicken Wrap','Shop: shelf Buy/Use coupon -$2','Blind: each score -2 Mult; no ticket coupon','B+S','E:Q+E:S','Next shop: first eligible native-priced shelf Buy/Use -$2; this blind -2 Mult.'),
    R('F056','Turkey Meatball','Shop: pack coupon -$3','Blind: start -1 hand','B+S','E:B+E:Q','Next shop: first eligible native-priced pack -$3; this blind -1 hand.'),
    R('F057','Beef Empanada','Shop: voucher coupon -$2','Blind: target +5%','B+S','N:T+E:Q','Next shop: first eligible native-priced voucher -$2; target +5%.'),
    R('F058','Pork Bun','Shop: native reroll coupon -$2','Blind: first hand -15 Chips; no extra roll','B+S','E:S+E:Q','Next shop: first eligible native-priced reroll -$2; first hand -15 Chips.'),
    R('F059','Lamb Kofta','Blind: each score +4 Mult','Shop: shelf prices +$1','B+S','E:S+E:Q','Includes rerolled shelf; native free stays0.'),
    R('F060','Mushroom Risotto','Shop: pack prices -$1','Shop: shelf prices +$1','B+S','E:Q','All matching S quotes; tickets unchanged; free stays0.'),
    R('F061','Margherita Pizza','5-card plays +5 Mult','Other sizes -20 Chips','B','E:S','n=5 M+5; n!=5 C-20.'),
    R('F062','Veggie Burger','Try 4 types: x1.40 Mult','Until then x0.90 Mult','B','N:H+E:S','Public types used >=4; current known counts.'),
    R('F063','Falafel Pita','New type +35 Chips','Repeated type -15 Chips','B','N:H+E:S','First use compares prior public type history.'),
    R('F064','Vegetable Sushi','Repeat previous play size +4 Mult','Size change -10 Chips','B','N:H+E:S','Compare n to preceding n; first neutral.'),
    R('F065','Potato Gnocchi','1-2 scoring cards +50 Chips','5+ scoring cards -2 Mult','B','E:S','q=1/2 C+50; q>=5 M-2.'),
    R('F066','Cheese Quesadilla','Exactly 2 scored ranks +6 Mult','Known failure -15 Chips','B','E:S','Distinct scored ranks count2; Stone excluded.'),
    R('F067','Vegetable Paella','3+ scored suits +40 Chips','Exactly 1 scored suit -2 Mult','B','E:S','Distinct printed suits; 2 suits neutral.'),
    R('F068','Spinach Lasagne','Scoring outnumbers held: +3 Mult','Known failure -20 Chips','B','E:S','q > eligible held count; selected excluded.'),
    R('F069','Broccoli Quiche','All held ranks below scored: +7 Mult','Start -1 hand','B','E:B+E:S','max(held)<min(scored); both sets nonempty.'),
    R('F070','Cauliflower Bake','0-1 active Jokers +70 Chips','4+ active Jokers -2 Mult','B','E:S','Active physical count; 2-3 neutral; no parking.'),
    R('F071','Ginger Biscuit','Below 25% target refunds 1 hand','Each score -10 Chips','B','N:R+E:S','First legal final total <target/4; once, not won.'),
    R('F072','Cinnamon Roll','Same-type streak +2 Mult/hand, max6','Nonfirst type change -20 Chips','B','N:H+E:S','Streak1..3; M+2*streak; change resets to1.'),
    R('F073','Lemon Scone','New ranks +8 Chips each, max40','Old ranks -2 Chips each, max12','B','N:H+E:S','13-rank visible card; distinct N/O: C+8*min(N,5)-2*min(O,6); punch after.'),
    R('F074','Cocoa Brownie','In debt +50 Chips','Interest cap -$2','B','E:S+E:P','Bank<0 C+50; cap delta-2; no credit.'),
    R('F075','Vanilla Cookie','Bank $0 to under $10: +5 Mult','Bank $10+ -10 Chips','B','E:S','0<=Bank<10 M+5; debt neutral.'),
    R('F076','Coconut Macaroon','+5 Chips per $5 saved, max50','Start -1 hand','B','E:B+E:S','C+5*min(10,floor(max(0,Bank)/5)); exact Bank.'),
    R('F077','Raisin Bun','+2 Mult per $5 debt, max6','Each score -20 Chips','B','E:S','M+2*min(3,floor(max(0,-Bank)/5)); native credit.'),
    R('F078','Date Square','Each score +30 Chips','No unused-discard cashout','B','E:S+E:P','Remaining discards zero; Green loses line; no tax.'),
    R('F079','Fig Cracker','First discard arms +5 Mult for 2 plays','Exhausted: -1 Mult','B','N:H+E:S','Before first discard neutral; no rearming.'),
    R('F080','Apricot Oat Bar','1-card discards build +1 Mult, max3','Bigger discard: next hand -10 Chips','B','N:H+E:S','Counter0..3; one nonstacking penalty token.'),
    R('F081','Popcorn Cup','+60 Chips fading by15 each hand','Start -1 discard','B','E:B+E:S','C+max(0,60-15*(k-1)); no Joker object.'),
    R('F082','Seaweed Crisp','Scored 2-5 +8 Chips each, max32','Scored 10-A -1 Mult each, max4','B','E:S','C+8*min(low,4); M-min(high,4); no Stone ranks.'),
    R('F083','Pickled Gherkin','Exactly 1 discard used +6 Mult','2+ discards used -15 Chips','B','E:S','v=1 M+6; v>=2 C-15; v=0 neutral.'),
    R('F084','Radish Rosette','First Flush restores 1 discard','Each score -2 Mult','B','N:R+E:S','First legal exact Flush; once; zero locks win.'),
    R('F085','Beetroot Dip','Empty start consumables: +1 hand','Each score x0.90 Chips','B','E:B+E:S','Snapshot inventory at B start; C factor0.90.'),
    R('F086','Avocado Toast','Play from full hand +4 Mult','Start -1 discard','B','E:B+E:S','Preplay count=native hand size; overfull not full.'),
    R('F087','Zucchini Fritter','First 5-card play restores 1 discard','1-2 card plays -2 Mult','B','N:R+E:S','First legal n=5 once; native locks win.'),
    R('F088','Aubergine Roll','Shop: Tarot/Planet shelf prices -$1','Shop: Joker shelf prices +$1','B+S','E:Q','Native Buy/Use; no packs/capacity bypass; free stays0.'),
    R('F089','Asparagus Tart','Play visible debuffed card +40 Chips','Otherwise -10 Chips','B','E:S','Public selected debuff flag only; forbidden stays0.'),
    R('F090','Leek Soup','Start +2 discards','Interest cap -$3','B','E:B+E:P','Cap min0; native zero locks win.'),
    R('F091','Saffron Rice','All scored ranks even +6 Mult','Any odd scored rank -15 Chips','B','E:S','Nonempty ranked set; odd A,3,5,7,9,J,K.'),
    R('F092','Basil Pesto Pasta','2 red and 2 black scored +50 Chips','Single scored colour -2 Mult','B','E:S','Printed eligible counts >=2 each; single nonempty.'),
    R('F093','Garlic Bread','Start +1 hand','First hand -50 Chips','B','E:B+E:S','k=1 C-50 floor0; no current-round gift.'),
    R('F094','Rosemary Focaccia','Blind target -5%','Each score -2 Mult','B','N:T+E:S','Target factor0.95; M-2.'),
    R('F095','Mint Pea Mash','Discard before hand: x1.25 Mult','Unarmed hand x0.95 Mult','B','N:H+E:S','Voluntary discard arms one-play token; no stacking.'),
    R('F096','Dill Potato Salad','No discards left +5 Mult','Discards left -10 Chips','B','E:S','d=0 M+5; d>0 C-10; no discard grant.'),
    R('F097','Parsley Couscous','Blind score halfway or more +50 Chips','Before halfway -1 Mult','B','E:S','Preplay score>=target/2; no future peek.'),
    R('F098','Turmeric Cauliflower','Score consumable count+1: +5 Mult','Known failure -10 Chips','B','E:S','q=owned consumables+1; capacity unchanged.'),
    R('F099','Paprika Wedges','Each score x1.20 Mult','Blind target +8%','B','N:T+E:S','M factor1.20; target factor1.08.'),
    R('F100','Rainbow Fruit Salad','Another B-active food: +5 Mult','Alone -20 Chips','B','E:S','Second distinct B-active only; not pending/S-only.')
  ];
  Object.freeze(catalog);

  function isFoodId(id) {
    return typeof id === 'string' && id.length === 4 &&
      /^F(?:00[1-9]|0[1-9][0-9]|100)$/.test(id);
  }
  function list() { return catalog; }
  function get(id) {
    if (!isFoodId(id)) throw new TypeError('FOOD_ID');
    return catalog[Number(id.slice(1)) - 1];
  }

  // BEGIN_TASK2_CHOOSER
  function chooseOffers(seed, ownedAtGeneration) {
    if (!(typeof seed === 'string' && seed.length > 0 && seed.length <= 256) &&
        !(typeof seed === 'number' && Number.isSafeInteger(seed) && seed >= 0 && seed <= 0xffffffff)) throw new TypeError('FOOD_SEED');
    if (!Array.isArray(ownedAtGeneration) || ownedAtGeneration.length > 97 ||
        !ownedAtGeneration.every(isFoodId) || new Set(ownedAtGeneration).size !== ownedAtGeneration.length) throw new TypeError('FOOD_OWNED');
    const excluded = new Set(ownedAtGeneration), pool = catalog.filter(row => !excluded.has(row.id)).map(row => row.id);
    let rng = 2166136261;
    for (const c of 'FOOD-OFFERS-V1|' + seed) rng = Math.imul(rng ^ c.charCodeAt(0), 16777619) >>> 0;
    rng = rng || 1;
    // A separate, once-generated seeded stock stream. Never calls gameplay RNG.
    for (let i = 0; i < 3; i++) {
      rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5; rng >>>= 0;
      const j = i + rng % (pool.length - i), temp = pool[i]; pool[i] = pool[j]; pool[j] = temp;
    }
    return Object.freeze(pool.slice(0, 3));
  }
  // END_TASK2_CHOOSER

  return Object.freeze({VERSION: 1, list, get, chooseOffers});
}));
;

/* ==== food-effects.js ==== */
/* Run-owned Foods. No timers, storage, network, draws or gameplay random calls.
   The engine calls mutations ONLY inside its existing atomic RUN transaction. */
(function(root,factory){'use strict';const node=typeof module==='object'&&module.exports,api=factory(node?require('./food-catalog'):root.BalatroFoodCatalog);if(node)module.exports=api;else root.BOFoods=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C){'use strict';
const TYPES=['high','pair','two_pair','three','straight','flush','full_house','four','straight_flush','five','flush_house','flush_five','double_triple','six','three_pairs','quad_house','seven_straight','seven'];
const STATE=['version','revision','completedAntes','lastCompletedAnte','ante','mask','ticketsEarned','ticketsSpent','pending','active','shopFoods','bar','memory'],MEM=['previousType','previousSize','types','rankMask','streak','oneCardDiscards','flags','figPlays'];
const B={carrot:1,pair:2,mango:4,tortilla:8,tortillaUsed:16,chickpea:32,bean:64,edamame:128,hummus:256,hummusUsed:512,ginger:1024,oat:2048,radish:4096,empty:8192,zucchini:16384,mint:32768};
const own=(v,k)=>Object.prototype.hasOwnProperty.call(v,k),int=n=>Number.isSafeInteger(n)&&n>=0;
function check(v,m){if(!v)throw new Error('Foods: '+m);}
function exact(v,keys){check(v&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v)),'malformed state');const ds=Object.getOwnPropertyDescriptors(v);check(Reflect.ownKeys(v).length===keys.length&&keys.every(k=>own(ds,k)&&own(ds[k],'value')&&ds[k].enumerable),'unsupported fields');}
function ids(v,max,types){check(Array.isArray(v)&&v.length<=max&&Reflect.ownKeys(v).length===v.length+1,'malformed list');for(let i=0;i<v.length;i++){const d=Object.getOwnPropertyDescriptor(v,String(i));check(d&&own(d,'value'),'list accessor');if(types)check(TYPES.includes(d.value),'unknown hand type');else C.get(d.value);}check(new Set(v).size===v.length,'duplicate list entry');}
function memory(){return {previousType:'',previousSize:0,types:[],rankMask:0,streak:0,oneCardDiscards:0,flags:0,figPlays:-1};}
function create(ante){check(Number.isSafeInteger(ante)&&ante>=1,'invalid Ante');return {version:1,revision:0,completedAntes:0,lastCompletedAnte:0,ante,mask:0,ticketsEarned:0,ticketsSpent:0,pending:[],active:[],shopFoods:[],bar:null,memory:memory()};}
function validate(f){exact(f,STATE);check(f.version===1&&['revision','completedAntes','lastCompletedAnte','ante','mask','ticketsEarned','ticketsSpent'].every(k=>int(f[k]))&&f.ante>=1&&f.mask<=7&&f.lastCompletedAnte<=f.ante&&f.completedAntes<=f.lastCompletedAnte&&f.ticketsEarned===Math.floor(f.completedAntes/2)&&f.ticketsSpent<=f.ticketsEarned,'invalid ticket receipt');ids(f.pending,3);ids(f.active,3);ids(f.shopFoods,3);check(f.pending.every(x=>!f.active.includes(x))&&f.shopFoods.every(x=>f.active.includes(x)&&C.get(x).duration==='B+S'),'invalid food lifetime');exact(f.memory,MEM);const m=f.memory;check((m.previousType===''||TYPES.includes(m.previousType))&&int(m.previousSize)&&m.previousSize<=6&&int(m.rankMask)&&m.rankMask<=8191&&int(m.streak)&&m.streak<=3&&int(m.oneCardDiscards)&&m.oneCardDiscards<=3&&int(m.flags)&&m.flags<=65535&&Number.isInteger(m.figPlays)&&m.figPlays>=-1&&m.figPlays<=2,'invalid blind memory');ids(m.types,14,true);if(f.bar!==null){exact(f.bar,['round','offers','sold','usedCoupons']);check(int(f.bar.round)&&int(f.bar.usedCoupons)&&f.bar.usedCoupons<=15,'invalid bar');ids(f.bar.offers,3);check(f.bar.offers.length===3,'bar needs three distinct offers');ids(f.bar.sold,3);check(f.bar.sold.every(x=>f.bar.offers.includes(x)),'invalid sold receipt');}return true;}
function unlocked(s){return !!s&&s.progressionEnabled===true&&Number.isInteger(s.playerLevel)&&s.playerLevel>=60&&s.playerLevel<=100;}
function peek(s){if(!s||!own(s,'foods'))return null;const d=Object.getOwnPropertyDescriptor(s,'foods');check(d&&own(d,'value')&&d.enumerable,'invalid optional Foods');validate(d.value);return unlocked(s)?d.value:null;}
function ensure(s){const f=peek(s);if(f)return f;if(!unlocked(s))return null;if(!own(s,'foods'))s.foods=create(Math.max(1,s.ante));return s.foods;}
function has(f,id){return !!f&&f.active.includes('F'+String(id).padStart(3,'0'));}
// Boost benefits relative to their neutral value, not penalties or cutoffs.
// Apply to each effect before combining different Foods; no state or RNG here.
function boost(n,copies){return copies&&n>0?n*(1+copies/4):n;}
function whole(n,copies){return Math.floor(boost(n,copies));}
function factor(n,copies){return copies&&n>1?1+boost(n-1,copies):n;}
function relief(n,copies){return copies&&n<1?Math.max(0,1-boost(1-n,copies)):n;}
function beginBlind(s,copies=0){const f=ensure(s);if(!f)return {hands:0,discards:0};f.active=f.pending.slice();f.pending=[];f.shopFoods=[];f.bar=null;f.memory=memory();if((s.consumables||[]).length===0)f.memory.flags|=B.empty;f.revision++;let hands=0,discards=0;for(const id of f.active){switch(id){case'F001':hands-=2;break;case'F002':hands+=whole(1,copies);discards--;break;case'F003':discards+=whole(1,copies);break;case'F005':case'F013':case'F030':case'F050':case'F081':case'F086':discards--;break;case'F007':case'F010':case'F024':case'F031':case'F035':case'F051':case'F056':case'F069':case'F076':hands--;break;case'F085':if(f.memory.flags&B.empty)hands+=whole(1,copies);break;case'F090':discards+=whole(2,copies);break;case'F093':hands+=whole(1,copies);break;}}return {hands,discards};}
function targetFactor(s,activeBoss,pending,copies=0){const f=peek(s);if(!f)return 1;let out=1;for(const id of pending?f.pending:f.active)switch(id){case'F010':out*=relief(.9,copies);break;case'F046':out*=activeBoss?relief(.92,copies):1.04;break;case'F057':out*=1.05;break;case'F094':out*=relief(.95,copies);break;case'F099':out*=1.08;break;}return out;}
function recordBlind(s){const f=ensure(s);if(!f)return {ticket:false};check(Number.isInteger(s.blindIndex)&&s.blindIndex>=0&&s.blindIndex<=2&&int(s.ante),'invalid blind receipt');if(s.ante<f.ante)return {ticket:false};if(s.ante!==f.ante){f.ante=s.ante;f.mask=0;}const old=f.mask;f.mask|=1<<s.blindIndex;if(old===f.mask)return {ticket:false};const before=f.ticketsEarned;if(f.mask===7&&s.ante>f.lastCompletedAnte){f.completedAntes++;f.lastCompletedAnte=s.ante;f.ticketsEarned=Math.floor(f.completedAntes/2);}f.revision++;return {ticket:f.ticketsEarned>before};}
function enterShop(s){const f=ensure(s);if(!f)return;if(f.bar&&f.bar.round===s.round)return;f.shopFoods=f.active.filter(id=>C.get(id).duration==='B+S');const excluded=Array.from(new Set(f.pending.concat(f.active)));f.bar={round:s.round,offers:Array.from(C.chooseOffers(String(s.seed||'run')+'|bar|'+s.round,excluded)),sold:[],usedCoupons:0};f.revision++;}
function ticketCost(s){return s&&s.deckId==='critical'?2:1;}
function buy(s,id,actualLevel){check(Number.isInteger(actualLevel)&&actualLevel>=60&&actualLevel<=100,'unlock at Level 60');const f=ensure(s);C.get(id);check(f&&f.bar&&f.bar.round===s.round&&f.bar.offers.includes(id)&&!f.bar.sold.includes(id),'offer is stale or already bought');const cost=ticketCost(s);check(f.ticketsEarned-f.ticketsSpent>=cost,cost===1?'one ticket needed':'two tickets needed');check(f.pending.length<3&&!f.pending.includes(id)&&!f.active.includes(id),'food already owned');f.ticketsSpent+=cost;f.bar.sold.push(id);f.pending.push(id);f.revision++;return C.get(id);}
function visible(c){return c&&!c.faceDown&&!c.debuffed;}
function ranked(c){return c.enhancement!=='stone';}
function finite(n){return Math.max(0,Math.min(Number.MAX_VALUE,Number.isFinite(n)?n:Number.MAX_VALUE));}
function score(s,o,chips,mult,copies=0){const f=ensure(s),out={chips,mult,lines:[],discards:0};if(!f||!f.active.length)return out;const m=f.memory,sc=(o.scored||[]).filter(visible),held=(o.held||[]).filter(visible),rr=sc.filter(ranked),hr=held.filter(ranked),all=sc.length===(o.scored||[]).length,q=all?sc.length:null,n=(o.cards||[]).length,k=o.k,h=o.h,d=o.d,v=o.v,type=o.type,rs=new Set(rr.map(c=>c.rank)),suits=new Set(rr.map(c=>c.suit)),knownRanks=all&&rr.length===sc.length,prior=m.previousType,streak=prior===type?Math.min(3,m.streak+1):1,types=new Set(m.types.concat(TYPES.includes(type)?[type]:[]));let dc=0,dm=0,xc=1,xm=1;
 for(const id of f.active){let c=0,a=0,cx=1,mx=1,chipPenalty=0;if(o.legal!==false)switch(id){
 case'F003':c=-20;break;case'F004':a=-1;break;case'F005':c=35;break;case'F006':mx=k===1?1.3:.9;break;case'F007':c=10*Math.min(v,3);break;case'F008':c=h>=2?40:h===0?-10:0;break;case'F009':a=h===0?5:-1;break;
 case'F011':c=n===1?20:n>=4?-10:0;break;case'F012':a=n===2?3:-1;break;case'F013':c=10*Math.min(rs.size,5);break;case'F014':if(q!==null)c=q===3?50:-10;break;case'F015':if(type==='pair'){a=m.flags&B.pair?-2:6;m.flags|=B.pair;}break;case'F016':if(TYPES.includes(type)){if(type==='two_pair')a=4;else c=-10;}break;case'F017':if(TYPES.includes(type))mx=type==='full_house'?1.35:.95;break;case'F018':if(type==='straight')c=60;else if(type==='flush')a=-2;break;case'F019':if(m.flags&B.mango)c=-15;if(type==='flush')a=5;break;case'F020':c=n===6?80:n<=3?-15:0;break;
 case'F021':c=8*Math.min(k,5);a=-2;break;case'F022':if(prior){if(prior===type)a=3;else c=-10;}break;case'F023':a=Math.min(held.length,5);c=-15;break;case'F024':c=8*Math.min(suits.size,4);break;case'F025':if(v===0)c=25;else a=-1;break;case'F026':if(all&&q>0){if(rr.some(x=>x.rank>=11&&x.rank<=13))a=-2;else c=40;}break;case'F027':if(q!==null){c=5*Math.min(5,Math.max(0,q-1));if(q===1)a=-1;}break;case'F028':if(all&&q>0){if(knownRanks&&rs.size===q)a=3;else c=-15;}break;case'F029':c=-15;if(m.flags&B.tortilla)a=3;break;case'F030':if(k%2)c=30;else a=3;break;
 case'F031':c=10*Math.min(d,5);break;case'F032':a=-1;if(m.flags&B.chickpea)c=15;break;case'F033':if(k===1)c=-20;if(m.flags&B.bean)a=5;break;case'F034':c=-20;break;case'F035':if(k===1&&n<=2)m.flags|=B.hummus;break;case'F036':c=12*Math.min(types.size,5);a=-2;break;case'F037':a=3*Math.min(hr.filter(x=>x.rank===2).length,3);c=-15*Math.min(rr.filter(x=>x.rank===14).length,2);break;case'F038':c=12*Math.min(rr.filter(x=>[3,5,7].includes(x.rank)).length,3);a=-Math.min(hr.filter(x=>x.rank===13).length,3);break;case'F039':{const stones=sc.filter(x=>x.enhancement==='stone').length;c=20*Math.min(stones,3);if(!stones)a=-1;}break;case'F040':if(all&&q>0){if(sc.some(x=>x.enhancement==='bonus')&&sc.some(x=>x.enhancement==='mult'))a=4;else c=-10;}break;
 case'F041':if(o.activeJokers===3)a=4;else if(o.activeJokers>3)c=-20;break;case'F042':c=15*Math.min(o.freeJokers,3);if(o.freeJokers===0)a=-1;break;case'F043':a=2*Math.min(o.consumables,3);if(!o.consumables)c=-15;break;case'F044':if(o.freeConsumables>0)c=30;else a=-2;break;case'F045':if(o.activeBoss)a=6;else c=-15;break;case'F047':c=k===1?60:k===2?30:-10;break;case'F048':c=15*Math.min(held.filter(x=>x.enhancement==='steel').length,3);mx=.95;break;case'F049':a=4;break;
 case'F054':case'F055':a=-2;break;case'F058':if(k===1)c=-15;break;case'F059':a=4;break;case'F061':if(n===5)a=5;else c=-20;break;case'F062':mx=types.size>=4?1.4:.9;break;case'F063':c=m.types.includes(type)?-15:35;break;case'F064':if(m.previousSize){if(n===m.previousSize)a=4;else c=-10;}break;case'F065':if(q===1||q===2)c=50;else if(q!==null&&q>=5)a=-2;break;case'F066':if(all&&q>0){if(rs.size===2)a=6;else c=-15;}break;case'F067':if(suits.size>=3)c=40;else if(all&&suits.size===1)a=-2;break;case'F068':if(q!==null){if(q>held.length)a=3;else c=-20;}break;case'F069':if(knownRanks&&rr.length&&hr.length&&held.length===(o.held||[]).length&&hr.length===held.length&&Math.max(...hr.map(x=>x.rank))<Math.min(...rr.map(x=>x.rank)))a=7;break;case'F070':if(o.activeJokers<=1)c=70;else if(o.activeJokers>=4)a=-2;break;
 case'F071':c=-10;break;case'F072':a=2*streak;if(prior&&prior!==type)c=-20;break;case'F073':{let fresh=0,old=0;for(const rank of rs)(m.rankMask&(1<<(rank-2)))?old++:fresh++;c=8*Math.min(fresh,5);chipPenalty=2*Math.min(old,6);}break;case'F074':if(o.bank<0)c=50;break;case'F075':if(o.bank>=0&&o.bank<10)a=5;else if(o.bank>=10)c=-10;break;case'F076':c=5*Math.min(10,Math.floor(Math.max(0,o.bank)/5));break;case'F077':a=2*Math.min(3,Math.floor(Math.max(0,-o.bank)/5));c=-20;break;case'F078':c=30;break;case'F079':if(m.figPlays>0)a=5;else if(m.figPlays===0)a=-1;break;case'F080':a=m.oneCardDiscards;if(m.flags&B.oat)c=-10;break;
 case'F081':c=Math.max(0,60-15*(k-1));break;case'F082':c=8*Math.min(rr.filter(x=>x.rank>=2&&x.rank<=5).length,4);a=-Math.min(rr.filter(x=>x.rank>=10).length,4);break;case'F083':if(v===1)a=6;else if(v>=2)c=-15;break;case'F084':a=-2;if(type==='flush'&&!(m.flags&B.radish)){out.discards+=whole(1,copies);m.flags|=B.radish;}break;case'F085':cx=.9;break;case'F086':if(o.handCount===o.handSize)a=4;break;case'F087':if(n<=2)a=-2;if(n===5&&!(m.flags&B.zucchini)){out.discards+=whole(1,copies);m.flags|=B.zucchini;}break;case'F089':c=(o.cards||[]).some(x=>!x.faceDown&&x.debuffed)?40:-10;break;
 case'F091':if(all&&rr.length){if(rr.every(x=>x.rank%2===0))a=6;else c=-15;}break;case'F092':{const red=rr.filter(x=>x.suit==='H'||x.suit==='D').length,black=rr.length-red;if(red>=2&&black>=2)c=50;else if(all&&rr.length&&(!red||!black))a=-2;}break;case'F093':if(k===1)c=-50;break;case'F094':a=-2;break;case'F095':mx=m.flags&B.mint?1.25:.95;break;case'F096':if(d===0)a=5;else c=-10;break;case'F097':if(o.score>=o.target/2)c=50;else a=-1;break;case'F098':if(q!==null){if(q===o.consumables+1)a=5;else c=-10;}break;case'F099':mx=1.2;break;case'F100':if(f.active.length>=2)a=5;else c=-20;break;
 }
 c=boost(c,copies)-chipPenalty;a=boost(a,copies);cx=factor(cx,copies);mx=factor(mx,copies);
  dc+=c;dm+=a;xc*=cx;xm*=mx;if(c||a||cx!==1||mx!==1)out.lines.push(C.get(id).name+': '+[c?((c>0?'+':'')+c+' Chips'):'',a?((a>0?'+':'')+a+' Mult'):'',cx!==1?'X'+cx+' Chips':'',mx!==1?'X'+mx+' Mult':''].filter(Boolean).join(', '));}
 // Once per committed physical hand: flats first, then factors. Never a retrigger.
 out.chips=finite(finite(chips+dc)*xc);out.mult=finite(finite(mult+dm)*xm);if(o.legal===false){out.chips=chips;out.mult=mult;out.discards=0;out.lines=[];}
 if(has(f,19)){m.flags&=~B.mango;if(type==='flush'&&o.legal!==false)m.flags|=B.mango;}m.flags&=~(B.tortilla|B.chickpea|B.bean|B.oat|B.mint);if(has(f,79)&&m.figPlays>0)m.figPlays--;if(TYPES.includes(type)){m.previousType=type;m.types=Array.from(types);m.streak=streak;}m.previousSize=n;for(const rank of rs)if(rank>=2&&rank<=14)m.rankMask|=1<<(rank-2);f.revision++;return out;}
function discard(s,n,copies=0){const f=ensure(s),out={hands:0,discards:0};if(!f)return out;check(Number.isInteger(n)&&n>=1&&n<=6,'invalid discard');const m=f.memory;if(has(f,4)&&n===1&&!(m.flags&B.carrot)){m.flags|=B.carrot;out.discards+=whole(1,copies);}if(has(f,29)&&n>=3&&!(m.flags&B.tortillaUsed))m.flags|=B.tortilla|B.tortillaUsed;if(has(f,32)){m.flags&=~B.chickpea;if(n===1)m.flags|=B.chickpea;}if(has(f,33)){m.flags&=~B.bean;if(n>=4)m.flags|=B.bean;}if(has(f,34)&&!(m.flags&B.edamame)){m.flags|=B.edamame;out.hands+=whole(1,copies);}if(has(f,35)&&(m.flags&B.hummus)&&!(m.flags&B.hummusUsed)){m.flags&=~B.hummus;m.flags|=B.hummusUsed;out.discards+=whole(1,copies);}if(has(f,79)&&m.figPlays===-1)m.figPlays=2;if(has(f,80)){if(n===1)m.oneCardDiscards=Math.min(3,m.oneCardDiscards+1);else m.flags|=B.oat;}if(has(f,95))m.flags|=B.mint;f.revision++;return out;}
function afterScore(s,o,copies=0){const f=ensure(s),out={hands:0};if(f&&has(f,71)&&o.legal===true&&o.score<o.target&&o.total<o.target/4&&!(f.memory.flags&B.ginger)){f.memory.flags|=B.ginger;f.revision++;out.hands=whole(1,copies);}return out;}
 // Keep one native Food interpretation for both old and checked quotes.
 function interestTerms(s,o,copies=0){const f=peek(s),t=activeInterestTerms(f,o,copies);t.enabled=!!o.enabled&&!has(f,53);return t;}
 function activeInterestTerms(f,o,copies){let cap=o.cap,divisor=o.divisor;if(has(f,1))cap+=whole(2,copies);if(has(f,51))divisor-=whole(1,copies);if(has(f,52))cap+=whole(4,copies);if(has(f,74))cap-=2;if(has(f,90))cap-=3;return {enabled:true,baseCap:Math.max(0,cap),divisor:Math.max(1,divisor)};}
 function interest(s,o,copies=0){const t=interestTerms(s,o,copies);if(!t.enabled)return 0;return Math.min(t.baseCap,Math.floor(Math.max(0,o.money)/t.divisor));}
function payout(s,lines,copies=0){const f=peek(s);if(!f)return lines;let gold=0;const result=lines.map(l=>{let amount=l.amount;if(l.label==='Remaining hands'){if(has(f,52))amount=0;else{if(has(f,49))amount-=Math.ceil(l.amount/2);if(has(f,50))amount+=whole(Math.min(4,l.amount),copies);}}if(l.label==='Remaining discards'&&has(f,78))amount=0;if(l.label==='Interest'&&has(f,53))amount=0;if(l.label==='Blind reward'&&has(f,53))amount+=whole(Math.floor(l.amount/2),copies);if(l.label==='Held Gold card')gold+=Math.max(0,l.amount);return {...l,amount};}).filter(l=>l.amount!==0);if(has(f,54)&&gold>0)result.push({label:'Shrimp Dumpling',amount:whole(Math.min(6,gold),copies)});return result;}
function coupon(f,q){if(!f||!f.bar||q.price<=0)return 0;const map={shelf:['F055',1],pack:['F056',2],voucher:['F057',4],reroll:['F058',8]},v=map[q.kind];return v&&f.shopFoods.includes(v[0])&&!(f.bar.usedCoupons&v[1])?v[1]:0;}
function quote(s,q,copies=0){check(Number.isSafeInteger(q.price)&&q.price>=0,'invalid native dollar quote');const f=peek(s);if(!f||q.price===0)return q.price;let price=q.price;const ids=f.shopFoods;if(q.kind==='shelf'){if(ids.includes('F059'))price++;if(ids.includes('F060'))price++;if(ids.includes('F088')){if(q.type==='tarot'||q.type==='planet')price-=whole(1,copies);else if(q.type==='joker')price++;}}else if(q.kind==='pack'&&ids.includes('F060'))price-=whole(1,copies);const token=coupon(f,q);if(token)price-=whole(token===2?3:2,copies);return Math.max(0,price);}
function spent(s,q){const f=peek(s),token=coupon(f,q);if(token){f.bar.usedCoupons|=token;f.revision++;}}
function info(s){const f=peek(s);return {unlocked:unlocked(s),tickets:f?f.ticketsEarned-f.ticketsSpent:0,ticketCost:ticketCost(s),completedAntes:f?.completedAntes||0,nextTicketIn:f?2-f.completedAntes%2:2,pending:f?.pending.slice()||[],active:f?.active.slice()||[],shopFoods:f?.shopFoods.slice()||[],bar:f?.bar?{...f.bar,offers:f.bar.offers.slice(),sold:f.bar.sold.slice()}:null};}
return Object.freeze({create,validate,ensure,beginBlind,targetFactor,recordBlind,enterShop,buy,ticketCost,score,discard,afterScore,interest,interestTerms,payout,quote,spent,info});
});
;

/* ==== tutorial-native-policy.js ==== */
/* Pure legal52-card generation plans. Native engine applies them BEFORE draw;
 * no created cards, replenished resources, IO, RNG, rewards or saved authority. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOTutorialNativePolicy=api;})(typeof window!=='undefined'?window:null,function(){'use strict';
 const PLANS=Object.freeze({
  small:Object.freeze(['H14','H13','H12','H11','H10','C2','D3','S4']),
  big:Object.freeze(['H14','H13','H12','H11','C2','D3','C4','D5','H10','C6','D7','C8']),
  boss:Object.freeze(['H14','H13','H12','H11','H10','H9','H8','H7','S14','S13','S12','C2','D3','S11','C4','D5','C6','D7','S10','C8','D9','C10'])
 });
 function check(ok,message){if(!ok)throw Error('Tutorial generation: '+message);}
 function data(object,key){const d=Object.getOwnPropertyDescriptor(object,key);check(d&&Object.hasOwn(d,'value'),'native cards must contain data fields.');return d.value;}
 function order(cards,kind){
  check(Object.hasOwn(PLANS,kind),'unknown native lesson stage.');
  check(Array.isArray(cards)&&cards.length===52,'the lesson requires the actual52-card starting deck.');
  const byToken=new Map(),ids=new Set();
  for(const card of cards){
   check(card&&typeof card==='object','malformed native card.');
   const rank=data(card,'rank'),suit=data(card,'suit'),id=data(card,'id');
   check(Number.isInteger(rank)&&rank>=2&&rank<=14&&['H','D','C','S'].includes(suit)&&typeof id==='string'&&id.length>0,'invalid native rank/suit/identity.');
   check(!data(card,'enhancement')&&!data(card,'edition')&&!data(card,'seal'),'ordinary unmodified starting cards are required.');
   const token=suit+rank;check(!byToken.has(token)&&!ids.has(id),'duplicate native card identity or rank/suit.');byToken.set(token,card);ids.add(id);
  }
  const front=PLANS[kind].map(token=>{check(byToken.has(token),'required native card is missing.');return byToken.get(token)});
  const used=new Set(front),remaining=cards.filter(card=>!used.has(card));
  // Native drawPile.pop() consumes the requested front in its listed order.
  return front.concat(remaining).reverse();
 }
 return Object.freeze({order});
});
;

/* ==== yanma-anorith.js ==== */
/* Optional Yanma/Anorith model. Pure reductions only; callers MUST supply
 * a confirmed native PROFILE and source-earned trigger stream under native
 * owner/slot/raw guards. This module is NOT an authority or storage writer. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.BOYanmaAnorith=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const FIELD='yanmaAnorith',VERSION=1,PLAYER_UNLOCK=9,FORM_PRICE_HALF=200;
 const KEYS=Object.freeze(['version','form','level','xpCenti','lastReceipt','lastForm']);
 const THRESHOLDS=Object.freeze([0,10000,100000,2000000,10000000]); // Original Anorith lane.
 const YANMA_THRESHOLDS=Object.freeze([0,1000,10000,50000,100000,250000,500000,1000000]);
 const OPTIONAL=Object.freeze(['prefs','yanma','yanmaPrefs']);
 const QUALIFYING=Object.freeze([2,3,6,8]);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 function check(ok,message){if(!ok)throw Error('Yanma/Anorith: '+message);}
 function record(v,label){check(v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype,'invalid '+label+' prototype');check(Object.getOwnPropertySymbols(v).length===0,'symbol in '+label);return v;}
 function value(o,k,label){const d=Object.getOwnPropertyDescriptor(o,k);check(d&&own(d,'value')&&!own(d,'get')&&!own(d,'set'),'missing/accessor '+(label||k));return d.value;}
 function fields(o,allowed,label){record(o,label);const names=Object.getOwnPropertyNames(o);check(names.length===allowed.length&&names.every(k=>allowed.includes(k)),'unsupported/missing '+label+' field');for(const k of names)value(o,k,label+'.'+k);}
 function sourceId(v,nullable){check((nullable&&v===null)||(typeof v==='string'&&v.length>=1&&v.length<=256&&/^[A-Za-z0-9:._/\-]+$/.test(v)),'invalid native receipt identity');return v;}
 function validate(state){
  record(state,'shared model');fields(state,KEYS.concat(OPTIONAL.filter(k=>own(state,k))),'shared model');
  check(value(state,'version')===VERSION,'unsupported shared model version');
  check(['yanma','anorith'].includes(value(state,'form')),'invalid active form');
  const level=value(state,'level'),xp=value(state,'xpCenti');
  check(Number.isSafeInteger(level)&&level>=1&&level<=5,'invalid shared level');
  check(Number.isSafeInteger(xp)&&xp>=0&&(level===5?xp===0:xp<THRESHOLDS[level]),'invalid shared centi-XP');
  let yLevel=level;
  if(own(state,'yanma')){
   const y=value(state,'yanma');fields(y,['level','xpCenti'],'Yanma meter');
   yLevel=value(y,'level');const yXP=value(y,'xpCenti');
   check(Number.isSafeInteger(yLevel)&&yLevel>=level&&yLevel<=8,'invalid Yanma level');
   check(Number.isSafeInteger(yXP)&&yXP>=0&&(yLevel===8?yXP===0:yXP<YANMA_THRESHOLDS[yLevel]),'invalid Yanma centi-XP');
  }
  sourceId(value(state,'lastReceipt'),true);sourceId(value(state,'lastForm'),true);
  if(own(state,'prefs'))checkPreferenceLevel(value(state,'prefs'),level);
  if(own(state,'yanmaPrefs'))checkPreferenceLevel(value(state,'yanmaPrefs'),yLevel);
  return true;
 }
 function validatePreferences(p){fields(p,['autoSimplify','inactivityTips'],'companion preferences');check(typeof value(p,'autoSimplify')==='boolean'&&typeof value(p,'inactivityTips')==='boolean','invalid companion preference flags');return true;}
 function checkPreferenceLevel(p,level){validatePreferences(p);check((!p.autoSimplify||level>=2)&&(!p.inactivityTips||level>=4),'companion preference feature level is locked');}
 const copyPrefs=p=>({autoSimplify:p?.autoSimplify??false,inactivityTips:p?.inactivityTips??false});
 // Without a fork, the exact old level and centi-XP are the common floor,
 // even when an earned legacy balance already exceeds Yanma's next cost.
 const meterOf=(s,form)=>{const m=form==='yanma'&&own(s,'yanma')?s.yanma:s;return {level:m.level,xpCenti:m.xpCenti};};
 function meter(s,form){validate(s);return meterOf(s,form??s.form);}
 function yanmaIdentity(level){const evolved=level>=7;return {name:evolved?'Yanmega':'Yanma',portrait:evolved?'yanmega-portrait.jpg':'yanma-portrait.jpg',rate:evolved?3:level>=6?1.5:1};}
 function identity(s,form){validate(s);form=form??s.form;const {level}=meterOf(s,form);return {level,...(form==='anorith'?{name:'Anorith',portrait:'anorith-portrait.jpg',rate:1}:yanmaIdentity(level))};}
 // The legacy choice remains Anorith's exact value and the default for Yanma.
 // An early Yanma-only unlock must not create an illegal preference for Anorith.
 function preferences(s){validate(s);return copyPrefs(s.form==='yanma'&&own(s,'yanmaPrefs')?s.yanmaPrefs:s.prefs);}
 function withPreferences(s,p){const next=copyState(s);checkPreferenceLevel(p,meterOf(next,next.form).level);next[next.form==='yanma'?'yanmaPrefs':'prefs']=copyPrefs(p);return next;}
 function create(){return {version:VERSION,form:'yanma',level:1,xpCenti:0,lastReceipt:null,lastForm:null};}
 function copyState(s){validate(s);return {version:s.version,form:s.form,level:s.level,xpCenti:s.xpCenti,lastReceipt:s.lastReceipt,lastForm:s.lastForm,...(own(s,'prefs')?{prefs:copyPrefs(s.prefs)}:{}),...(own(s,'yanma')?{yanma:meterOf(s,'yanma')}:{}),...(own(s,'yanmaPrefs')?{yanmaPrefs:copyPrefs(s.yanmaPrefs)}:{})};}
 function playerLevel(profile){record(profile,'PROFILE');const p=value(profile,'progression');record(p,'progression');const level=value(p,'level');check(Number.isSafeInteger(level)&&level>=1&&level<=100,'invalid actual PLAYER level');return level;}
 function read(profile){
  const level=playerLevel(profile),present=own(profile,FIELD);
  if(present){const state=value(profile,FIELD);validate(state);check(level>=PLAYER_UNLOCK,'shared model below PLAYER9');return copyState(state);}
  return level>=PLAYER_UNLOCK?create():null;
 }
 function rankStream(ranks){check(Array.isArray(ranks)&&Object.getPrototypeOf(ranks)===Array.prototype,'invalid earned trigger stream');check(Object.getOwnPropertySymbols(ranks).length===0,'symbol in earned stream');const names=Object.getOwnPropertyNames(ranks);check(names.length===ranks.length+1,'sparse/extended earned stream');for(let i=0;i<ranks.length;i++){const n=value(ranks,String(i),'earned rank');check(Number.isSafeInteger(n)&&n>=2&&n<=14,'invalid actual scored rank');}return ranks;}
 function addTrigger(m,thresholds){
  if(m.level===thresholds.length)return;
  m.xpCenti+=33;
  if(m.xpCenti>=thresholds[m.level]){m.level++;m.xpCenti=0;}
 }
 function fold(state,ranks,receiptId){
  const next=copyState(state);rankStream(ranks);sourceId(receiptId,false);
  check(next.lastReceipt!==receiptId,'earned receipt replay');
  const yanma=meterOf(next,'yanma');let earned=false;
  for(const rank of ranks){
   if(!QUALIFYING.includes(rank))continue;
   earned=true;addTrigger(next,THRESHOLDS);addTrigger(yanma,YANMA_THRESHOLDS);
   // Fork only when an original scored trigger first makes the meters differ.
   if(own(next,'yanma')||next.level!==yanma.level||next.xpCenti!==yanma.xpCenti)next.yanma=yanma;
  }
  if(earned)next.lastReceipt=receiptId;
  validate(next);return next;
 }
 function beginHand(profile){
  const player=playerLevel(profile),shared=read(profile),level=shared?meterOf(shared,shared.form).level:null;
  if(shared){for(const k of OPTIONAL)if(own(shared,k))Object.freeze(shared[k]);Object.freeze(shared);}
  return Object.freeze({playerLevel:player,level,clubEligible:level>=3,yanmegaClubEligible:shared?.form==='yanma'&&level===8,shared});
 }
 // Copy confirmed JSON-shaped data without executing accessors or toJSON hooks.
 // Only the NEW model uses its narrow schema; original model fields are neither
 // normalized nor silently omitted by this helper.
 function copyData(data,seen){
  if(data===null||typeof data==='string'||typeof data==='boolean')return data;
  if(typeof data==='number'){check(Number.isFinite(data),'nonfinite original data');return data;}
  check(typeof data==='object','unsupported original data');
  seen=seen||new Set();check(!seen.has(data),'cyclic original data');seen.add(data);
  let result;
  if(Array.isArray(data)){
   check(Object.getPrototypeOf(data)===Array.prototype&&Object.getOwnPropertySymbols(data).length===0,'invalid original array');
   check(Object.getOwnPropertyNames(data).length===data.length+1,'sparse/extended original array');
   result=[];for(let i=0;i<data.length;i++)result.push(copyData(value(data,String(i)),seen));
  }else{
   record(data,'original data');result={};
   for(const k of Object.getOwnPropertyNames(data)){check(!['__proto__','constructor','prototype'].includes(k),'unsafe original key');Object.defineProperty(result,k,{value:copyData(value(data,k),seen),enumerable:true,writable:true,configurable:true});}
  }
  seen.delete(data);return result;
 }
 function projectForm(profile,target,receiptId,spendNative){
  check(['yanma','anorith'].includes(target),'invalid requested form');sourceId(receiptId,false);
  const current=read(profile);check(current!==null,'PLAYER9 required for a form');
  const candidate=copyData(profile);
  if(current.form===target)return candidate; // Includes legacy virtual Yanma: NO materialization or charge.
  check(current.lastForm!==receiptId,'form intent replay');
  check(typeof spendNative==='function','native detached spend adapter required');
  // The native adapter must validate/debit the WHOLE detached progression,
  // preserving Faucet carry, Joker unlocks and every other original field.
  const progression=spendNative(candidate.progression,FORM_PRICE_HALF);
  record(progression,'detached spent progression');candidate.progression=copyData(progression);
  current.form=target;current.lastForm=receiptId;validate(current);candidate[FIELD]=current;
  return candidate;
 }
 function validateMirror(profile,run){
  const state=read(profile);if(run===null)return true;record(run,'RUN');
  const mirror=own(run,'_potionProfile')?value(run,'_potionProfile'):null;
  if(mirror===null)return true;
  if(own(profile,FIELD)){
   record(mirror,'whole model mirror');check(own(mirror,FIELD),'missing whole shared model mirror');
   const mirrored=value(mirror,FIELD);validate(mirrored);
   check(KEYS.every(k=>value(mirrored,k)===state[k]),'shared model mirror differs from confirmed PROFILE');
   // Preserve the original mirror contract; new members must match in full.
   for(const [key,keys] of [['yanma',['level','xpCenti']],['yanmaPrefs',['autoSimplify','inactivityTips']]]){
    const present=own(state,key);check(present===own(mirrored,key)&&(!present||keys.every(k=>mirrored[key][k]===state[key][k])),'Yanma model mirror differs from confirmed PROFILE');
   }
  }else if(mirror!==null){record(mirror,'whole mirror');check(!own(mirror,FIELD),'partial shared model mirror without PROFILE');}
  return true;
 }
 return Object.freeze({FIELD,VERSION,PLAYER_UNLOCK,FORM_PRICE_HALF,THRESHOLDS,YANMA_THRESHOLDS,QUALIFYING,create,validate,validatePreferences,preferences,withPreferences,meter,identity,read,fold,beginHand,projectForm,validateMirror});
});
;

/* ==== yanma-anorith-native.js ==== */
(function(root,factory){const api=factory(root.BOYanmaAnorith);if(typeof module==='object'&&module.exports)module.exports=api;else root.BOYanmaAnorithNative=api;})(typeof self!=='undefined'?self:this,function(Y){
'use strict';
if(!Y||typeof Y.fold!=='function')throw new Error('Yanma native: actual model required');
const byRun=new WeakMap(),receipts=new WeakMap();let engineClaimed=false,hostClaimed=false,engineAction=null;
const copy=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function check(ok,message){if(!ok)throw new Error('Yanma native: '+message)}
function freeze(v){if(v&&typeof v==='object'){for(const k of Object.keys(v))freeze(v[k]);Object.freeze(v)}return v}
function ownerEpoch(f){const owner=f.owner;return owner!==null&&typeof owner==='object'?typeof f.epoch==='string':typeof owner==='string'&&Number.isSafeInteger(f.epoch)}
function freezeReceipt(v){for(const k of Object.keys(v))if(k!=='owner')freeze(v[k]);return Object.freeze(v)}
function shared(profile){return own(profile,'yanmaAnorith')?copy(profile.yanmaAnorith):null}
function mirrorValue(run){return run&&run._potionProfile&&own(run._potionProfile,'yanmaAnorith')?copy(run._potionProfile.yanmaAnorith):null}
function claimEngine(){check(!engineClaimed,'physical producer already claimed');engineClaimed=true;return Object.freeze({
 // Ordinary source inspection leaves every physical state transition alone.
  inspectProjection(run){const f=byRun.get(run);if(!f)return null;check(!engineAction&&f.state==='projecting','original projection is not available');check(JSON.stringify(run)===f.preRun,'pre-projection whole RUN tamper');check(JSON.stringify(f.profile)===f.preProfile,'pre-projection whole PROFILE tamper');return f},
  enterAction(run){const f=byRun.get(run);if(!f)return null;check(!engineAction&&f.state==='projecting','physical atomic action is one-use');check(JSON.stringify(run)===f.preRun,'pre-play whole RUN tamper');check(JSON.stringify(f.profile)===f.preProfile,'pre-play whole PROFILE tamper');engineAction=f;return f},
 leaveAction(run,scope,completed){if(!scope)return;try{check(engineAction===scope&&scope.run===run,'private atomic source scope changed');if(!completed){scope.state='rejected';return}check(scope.state==='scored-draft','actual atomic PLAY lacks inner physical proof');scope.postRun=JSON.stringify(run);scope.postProfile=JSON.stringify(scope.profile);scope.state='scored'}finally{byRun.delete(run);engineAction=null}},
 begin(run,practice){const f=byRun.get(run)||engineAction;if(!f)return false;check(engineAction===f&&f.state==='projecting','hand frame is one-use');check(!practice,'practice cannot earn native companion effects');check(JSON.stringify(f.run)===f.preRun,'pre-play original whole RUN tamper');check(JSON.stringify(f.profile)===f.preProfile,'pre-play whole PROFILE tamper');f.hand=Y.beginHand(f.beforeProfile);if(f.hand.yanmegaClubEligible)f.scoredClubs=new Set();f.sourceCards=new Set(run.hand);f.sourceIds=new Set(run.cards.map(c=>c.id));byRun.set(run,f);f.state='playing';return true},
 selection(run,cards){
  const f=byRun.get(run);if(!f)return;
  check(f.state==='playing'&&f.selection===undefined,'physical PLAY selection is one-use');
  const before=JSON.parse(f.preRun),ids=new Set();
  f.selection=freeze(cards.map(card=>{const original=before.hand.find(c=>c.id===card.id),saved=before.cards.find(c=>c.id===card.id);check(f.sourceCards.has(card)&&f.sourceIds.has(card.id)&&!ids.has(card.id)&&original&&saved&&original.rank===saved.rank&&card.rank===saved.rank,'physical original selection/rank changed');ids.add(card.id);return {cardId:card.id,rank:saved.rank};}));
 },
 trigger(run,card,effectiveClub,practice){const f=byRun.get(run);if(!f)return;check(f.state==='playing'&&!practice,'physical trigger outside actual native hand');check(f.sourceIds.has(card.id)&&f.sourceCards.has(card),'physical card does not belong to confirmed hand source');check(typeof card.id==='string'&&Number.isInteger(card.rank),'invalid actual physical card');const qualifies=!card.debuffed&&card.enhancement!=='stone'&&[2,3,6,8].includes(card.rank);const t={cardId:card.id,rank:card.rank,effectiveClub:!!effectiveClub,qualifying:qualifies,ordinal:f.triggers.length+1};f.triggers.push(t);
  if(f.scoredClubs&&!card.debuffed&&card.enhancement!=='stone'&&card.suit==='C')f.scoredClubs.add(card.id);
 // This method is invoked AFTER the physical scored-card ability/copy loop.
 // It is not called once per Joker and is never called by score previews.
 if(f.hand.clubEligible&&!card.debuffed&&card.enhancement!=='stone'&&effectiveClub){const previous=card.bonusChips||0,physical=run.cards.find(c=>c.id===card.id);check(Number.isFinite(previous)&&Number.isFinite(previous+2),'permanent physical Club chips exhausted');card.bonusChips=previous+2;if(physical!==card){const saved=physical.bonusChips||0;check(Number.isFinite(saved)&&Number.isFinite(saved+2),'saved physical Club chips exhausted');physical.bonusChips=saved+2}}
 },
 end(run,completed){const f=byRun.get(run);if(!f)return;if(!completed){f.state='rejected';byRun.delete(run);return}check(f.state==='playing'&&Array.isArray(f.selection)&&f.selection.length>0,'actual hand completion without physical selection proof');check(run.stats&&run.stats.handsPlayed===f.beforeHands+1,'actual hand counter must advance once');const rows=[];for(const t of f.triggers){let row=rows.find(r=>r.cardId===t.cardId);if(!row){row={cardId:t.cardId,firstTrigger:t.ordinal,triggers:0};rows.push(row)}row.triggers++}check(run.lastResult&&Number.isFinite(run.lastResult.total)&&run.lastResult.total>=0,'actual scored result required');
  // Already past scoring and all retriggers. The hydrated physical row is
  // shared with its current pile; a destroyed card has no permanent target.
  if(f.scoredClubs)for(const cardId of f.scoredClubs){const card=run.cards.find(c=>c.id===cardId);if(!card)continue;const previous=card.bonusChips||0;check(Number.isFinite(previous)&&Number.isFinite(previous+5),'permanent printed Club chips exhausted');card.bonusChips=previous+5;}
  run.lastResult.scoringCards=rows;run.lastResult.scoringTriggers=f.triggers.length;f.postRun=JSON.stringify(run);f.postProfile=JSON.stringify(f.profile);f.state='scored-draft';byRun.delete(run)
 }
})}
function claimHost(EP){check(EP&&typeof EP.creditPlayedRank6==='function'&&typeof EP.validateGBMirror==='function','actual Emerald model required');check(!hostClaimed,'paired consumer already claimed');hostClaimed=true;return Object.freeze({create(options,readBankImage){let serial=0,poisoned=false,authorizedModel=null;const formTickets=new WeakMap(),preferencesTickets=new WeakMap();check(typeof readBankImage==='function','private paired bank reader required');
 function gbValue(profile){return profile?.emerald?.version===4?copy(profile.emerald.gb):null}
 function expectedGB(f,candidate,played){
  const old=f.beforeProfile.emerald??null,entitlement=old??EP.create(),before=gbValue(f.beforeProfile),actual=gbValue(candidate.profile),run=JSON.parse(f.preRun);
  if(played){
   check(same(before,actual),'projected Emerald GB tamper');
   f.earnedGBedXP=EP.unlocked(f.beforeProfile.progression.level)?f.selection.filter(c=>c.rank===6).length:0;
   if(EP.unlocked(f.beforeProfile.progression.level)){
    const id=run._uiId+':hand:'+String(f.beforeHands+1),next=EP.creditPlayedRank6(entitlement,f.earnedGBedXP,id,run._uiId);
    check(same(candidate.profile.emerald??null,old),'physical Emerald legacy preimage changed');
    candidate.profile.emerald=next;candidate.run._emeraldProfile=EP.copy(next);f.expectedGB=gbValue(candidate.profile);
   }else f.expectedGB=before;
  }else if(!same(before,actual)){
   check(before===null&&actual!==null&&run&&EP.unlocked(f.beforeProfile.progression.level),'non-PLAY source cannot change Emerald GB');
   const frozen=EP.startGB(entitlement,run._uiId);check(same(frozen.gb,actual),'non-PLAY Emerald initialization differs from frozen old entitlement');
   check(candidate.profile.emerald.winRunIds.length===((old?.winRunIds.length)||0)+1&&candidate.profile.emerald.winRunIds.at(-1)===run._uiId&&run.phase==='cashout'&&run.ante===8&&run.blindIndex===2&&candidate.run?.phase==='won','only original fresh final cashout may freeze Emerald without PLAY');f.expectedGB=actual;
  }else f.expectedGB=before;
 }
 function sourceMatches(f){try{options.assertOwner();options.assertContext(f.context);options.assertIntent?.(f.intent);const physical=readBankImage(),c=options.get();return same(c.slot,f.slot)&&c.profileRaw===f.sourceProfileRaw&&c.runRaw===f.sourceRunRaw&&physical.profileRaw===f.sourceProfileRaw&&physical.runRaw===f.sourceRunRaw}catch(e){return false}}
 function postMatches(f){try{options.assertOwner();options.assertContext(f.context);options.assertIntent?.(f.intent);const physical=readBankImage(),c=options.get();return same(c.slot,f.slot)&&c.profileRaw===f.postProfileRaw&&c.runRaw===f.postRunRaw&&physical.profileRaw===f.postProfileRaw&&physical.runRaw===f.postRunRaw}catch(e){return false}}
 const controller={
 attempt(){authorizedModel=null;check(!poisoned,'uncertain native writes require explicit recovery');serial++;check(Number.isSafeInteger(serial),'native attempt sequence exhausted');return serial},
 open(snapshot,c,intent,id,attempt){check(attempt===serial,'queued native attempt superseded');check(snapshot&&snapshot.profile&&own(snapshot,'run')&&(snapshot.run===null||typeof snapshot.run==='object'),'complete detached native source required');check(typeof id==='string'&&id.length>0,'native source identity required');check(ownerEpoch(intent),'actual owner/epoch intent required');const f={controller,serial:attempt,id:'ya-'+crypto.randomUUID(),actionId:id,state:'projecting',profile:snapshot.profile,run:snapshot.run,beforeProfile:copy(snapshot.profile),preProfile:JSON.stringify(snapshot.profile),preRun:JSON.stringify(snapshot.run),beforeHands:snapshot.run===null?0:snapshot.run.stats.handsPlayed,sourceIds:new Set(snapshot.run===null?[]:snapshot.run.cards.map(c=>c.id)),sourceCards:new Set(snapshot.run===null?[]:snapshot.run.hand),triggers:[],slot:copy(c.slot),owner:intent.owner,epoch:intent.epoch,intent,context:c.context,sourceProfileRaw:c.sourceProfileRaw,sourceRunRaw:c.sourceRunRaw};check(sourceMatches(f),'confirmed whole source/slot/owner/epoch fence changed');check(!byRun.has(snapshot.run),'run already has native source frame');if(snapshot.run!==null)byRun.set(snapshot.run,f);return f},
 reduce(f,candidate){check(f&&f.serial===serial&&sourceMatches(f),'source changed before native fold');check(same(shared(candidate.profile),shared(f.beforeProfile)),'projected optional model tamper');const beforeRun=JSON.parse(f.preRun),afterRun=candidate.run;
 if(f.state==='projecting'){if(afterRun!==null){const reset=afterRun.stats.handsPlayed===0&&afterRun.score===0&&(afterRun.lastResult==null||same(afterRun.lastResult,{name:'',chips:0,mult:0,total:0,glassBroken:0,lines:[]}));if(!reset){check(afterRun===f.run&&afterRun.stats.handsPlayed===f.beforeHands,'scored hand lacks private physical proof');check(beforeRun&&!(afterRun.score>beforeRun.score),'score advance lacks private physical proof');check(afterRun.lastResult==null||same(afterRun.lastResult,beforeRun.lastResult),'scored result lacks private physical proof')}const mirrored=mirrorValue(afterRun);if(afterRun===f.run)check(same(mirrored,mirrorValue(beforeRun)),'projected optional mirror tamper');else if(mirrored!==null)check(same(mirrored,shared(f.beforeProfile)),'new RUN optional mirror differs from confirmed PROFILE')}expectedGB(f,candidate,false);byRun.delete(f.run);f.state='prepared-no-hand';return}
 check(candidate.profile===f.profile&&candidate.run===f.run,'projected physical source object replaced');check(same(mirrorValue(candidate.run),mirrorValue(beforeRun)),'projected optional mirror tamper');check(f.state==='scored','actual hand frame rejected or incomplete');check(JSON.stringify(candidate.profile)===f.postProfile,'post-play whole PROFILE tamper');check(JSON.stringify(candidate.run)===f.postRun,'post-play whole RUN tamper');const ranks=f.triggers.filter(t=>t.qualifying).map(t=>t.rank);f.earnedCenti=f.hand.playerLevel>=9?ranks.length*33:0;if(f.hand.playerLevel>=9&&ranks.length){candidate.profile.yanmaAnorith=Y.fold(f.hand.shared,ranks,f.id);if(candidate.run._potionProfile)candidate.run._potionProfile.yanmaAnorith=copy(candidate.profile.yanmaAnorith);Y.validateMirror(candidate.profile,candidate.run)}expectedGB(f,candidate,true);f.state='prepared'
 },
 accept(f,result,post){if(!f)return null;check(f.serial===serial,'native acceptance superseded');if(!result||result.accepted!==true){f.state='rejected';return null}if(f.state==='prepared-no-hand'){f.state='accepted-no-hand';return null}check(f.state==='prepared','invalid native receipt acceptance state');f.postProfileRaw=post.profileRaw;f.postRunRaw=post.runRaw;check(postMatches(f),'paired bank readback/owner/epoch fence changed');check(same(JSON.parse(f.postProfileRaw),result.profile)&&same(JSON.parse(f.postRunRaw),result.run),'accepted whole image differs from paired readback');f.state='accepted';const receipt=freezeReceipt({id:f.id,actionId:f.actionId,capturedLevel:f.hand.level,capturedPlayerLevel:f.hand.playerLevel,earnedCenti:f.earnedCenti,earnedGBedXP:f.earnedGBedXP,physicalSelection:copy(f.selection),slot:copy(f.slot),owner:f.owner,epoch:f.epoch,sourceProfileRaw:f.sourceProfileRaw,sourceRunRaw:f.sourceRunRaw,postProfileRaw:f.postProfileRaw,postRunRaw:f.postRunRaw,triggers:copy(f.triggers)});receipts.set(receipt,f);return receipt},
 reject(f,error){if(f){byRun.delete(f.run);f.state='rejected'}try{if(error?.reloadRequired||error?.attempted)poisoned=true}catch(ignored){poisoned=true}if(f){try{const physical=readBankImage();if(physical.profileRaw!==f.sourceProfileRaw||physical.runRaw!==f.sourceRunRaw)poisoned=true}catch(ignored){poisoned=true}if(poisoned)f.state='uncertain'}return poisoned},
 issuePreferences(snapshot,c,intent,prefs){check(!poisoned,'native preferences are paused');Y.validatePreferences(prefs);const current=Y.read(snapshot.profile);check(snapshot.profile.progression.level>=9&&current,'actual confirmed PLAYER9 required');const {level}=Y.meter(current);check((!prefs.autoSimplify||level>=2)&&(!prefs.inactivityTips||level>=4),'companion preference feature level is locked');const ticket=freeze({kind:'yanma-anorith-preferences-intent',id:'ya-prefs-'+crypto.randomUUID()}),f={controller,id:ticket.id,state:'issued',serial,issuedSerial:serial,preferences:copy(prefs),sourceModel:copy(current),slot:copy(c.slot),owner:intent.owner,epoch:intent.epoch,intent:intent,context:c.context,sourceProfileRaw:c.sourceProfileRaw,sourceRunRaw:c.sourceRunRaw,run:snapshot.run};check(ownerEpoch(f)&&sourceMatches(f),'whole native preferences issuance fence changed');preferencesTickets.set(ticket,f);return ticket},
 startPreferences(ticket,intent){const f=ticket&&typeof ticket==='object'?preferencesTickets.get(ticket):null;check(f&&f.state==='issued','native preferences ticket is absent, started, or spent');f.state='started';try{check(!poisoned&&serial===f.issuedSerial,'intervening native action invalidated preferences ticket');check(intent===f.intent&&intent.owner===f.owner&&intent.epoch===f.epoch&&same(intent.slot,f.slot),'preferences submit original owner/epoch/slot changed');check(sourceMatches(f),'whole native preferences source changed');return f}catch(error){controller.reject(f,error);throw error}},
 projectPreferences(f,snapshot,c){check(f&&f.state==='started'&&!poisoned,'native preferences attempt is not live');check(serial===f.issuedSerial+1,'nonadjacent native preferences attempt');check(sourceMatches(f)&&c.sourceProfileRaw===f.sourceProfileRaw&&c.sourceRunRaw===f.sourceRunRaw&&same(c.slot,f.slot),'whole paired preferences witness changed');const current=Y.read(snapshot.profile);check(snapshot.profile.progression.level>=9&&current&&same(current,f.sourceModel),'confirmed native preferences model changed');Y.validatePreferences(f.preferences);const next=Y.withPreferences(current,f.preferences);f.serial=serial;f.noop=same(Y.preferences(current),f.preferences);f.priceHalf=0;f.state='prepared-preferences';if(f.noop)return{accepted:false,noop:true,priceHalf:0,profile:snapshot.profile,run:snapshot.run,id:f.id};snapshot.profile.yanmaAnorith=next;return{accepted:true,noop:false,priceHalf:0,profile:snapshot.profile,run:snapshot.run,id:f.id}},
 acceptPreferences(f,result,post){check(f&&f.state==='prepared-preferences'&&f.serial===serial&&!poisoned,'native preferences settlement is not live');f.postProfileRaw=post.profileRaw;f.postRunRaw=post.runRaw;check(postMatches(f),'native preferences paired readback failed');if(f.noop){check(result.accepted===false&&result.noop===true&&result.committed===false,'same preferences must be native no-write');check(f.postProfileRaw===f.sourceProfileRaw&&f.postRunRaw===f.sourceRunRaw,'same preferences materialized native data')}else{check(result.accepted===true&&result.committed===true,'preferences require paired commit');check(same(JSON.parse(f.postProfileRaw),result.profile)&&same(JSON.parse(f.postRunRaw),result.run),'preferences result differs from whole bank readback');check(same(Y.preferences(result.profile.yanmaAnorith),f.preferences),'paired preferences result differs from private target')}f.state='accepted';const receipt=freezeReceipt({kind:'yanma-anorith-preferences',id:f.id,preferences:copy(f.preferences),priceHalf:0,slot:copy(f.slot),owner:f.owner,epoch:f.epoch,sourceProfileRaw:f.sourceProfileRaw,sourceRunRaw:f.sourceRunRaw,postProfileRaw:f.postProfileRaw,postRunRaw:f.postRunRaw});receipts.set(receipt,f);return{...result,accepted:true,yanmaAnorithPreferencesReceipt:receipt}},
 issueForm(snapshot,c,intent,target){check(!poisoned&&['yanma','anorith'].includes(target),'invalid or paused native form intent');const current=Y.read(snapshot.profile);check(snapshot.profile.progression.level>=9&&current,'actual confirmed PLAYER9 required');const ticket=freeze({kind:'yanma-anorith-form-intent',id:'ya-form-'+crypto.randomUUID()}),f={controller,id:ticket.id,state:'issued',serial,issuedSerial:serial,target,sourceForm:current.form,slot:copy(c.slot),owner:intent.owner,epoch:intent.epoch,intent:intent,context:c.context,sourceProfileRaw:c.sourceProfileRaw,sourceRunRaw:c.sourceRunRaw,run:snapshot.run};check(ownerEpoch(f)&&sourceMatches(f),'whole native form issuance fence changed');formTickets.set(ticket,f);return ticket},
 startForm(ticket,intent){const f=ticket&&typeof ticket==='object'?formTickets.get(ticket):null;check(f&&f.state==='issued','native form ticket is absent, started, or spent');f.state='started';try{check(!poisoned&&serial===f.issuedSerial,'intervening native action invalidated form ticket');check(intent&&intent.owner===f.owner&&intent.epoch===f.epoch&&same(intent.slot,f.slot),'form submit owner/epoch/slot changed');check(sourceMatches(f),'whole native form source changed');return f}catch(error){controller.reject(f,error);throw error}},
 projectForm(f,snapshot,c,spend){check(f&&f.state==='started'&&!poisoned,'native form attempt is not live');check(serial===f.issuedSerial+1,'nonadjacent native form attempt');check(sourceMatches(f)&&c.sourceProfileRaw===f.sourceProfileRaw&&c.sourceRunRaw===f.sourceRunRaw&&same(c.slot,f.slot),'whole paired form witness changed');const current=Y.read(snapshot.profile);check(snapshot.profile.progression.level>=9&&current&&current.form===f.sourceForm,'confirmed native form changed');f.serial=serial;f.noop=current.form===f.target;f.priceHalf=f.noop?0:200;f.state='prepared-form';if(f.noop)return {accepted:false,noop:true,priceHalf:0,profile:snapshot.profile,run:snapshot.run,id:f.id};check(typeof spend==='function','actual detached native PG half-spend required');const progression=spend(snapshot.profile.progression,200);check(progression&&typeof progression==='object','native half-spend must return detached whole progression');snapshot.profile.progression=progression;const next=copy(current);next.form=f.target;next.lastForm=f.id;Y.validate(next);snapshot.profile.yanmaAnorith=next;return {accepted:true,noop:false,priceHalf:200,profile:snapshot.profile,run:snapshot.run,id:f.id}},
 acceptForm(f,result,post){check(f&&f.state==='prepared-form'&&f.serial===serial&&!poisoned,'native form settlement is not live');f.postProfileRaw=post.profileRaw;f.postRunRaw=post.runRaw;check(postMatches(f),'native form paired readback failed');if(f.noop){check(result.accepted===false&&result.noop===true&&result.committed===false,'same form must be native no-write');check(f.postProfileRaw===f.sourceProfileRaw&&f.postRunRaw===f.sourceRunRaw,'same form materialized native data')}else{check(result.accepted===true&&result.committed===true,'financial form requires paired commit');check(same(JSON.parse(f.postProfileRaw),result.profile)&&same(JSON.parse(f.postRunRaw),result.run),'financial form result differs from whole bank readback');check(result.profile.yanmaAnorith.form===f.target&&result.profile.yanmaAnorith.lastForm===f.id,'paired form result lost source receipt')}f.state='accepted';const receipt=freezeReceipt({kind:'yanma-anorith-form',id:f.id,sourceForm:f.sourceForm,targetForm:f.target,priceHalf:f.priceHalf,slot:copy(f.slot),owner:f.owner,epoch:f.epoch,sourceProfileRaw:f.sourceProfileRaw,sourceRunRaw:f.sourceRunRaw,postProfileRaw:f.postProfileRaw,postRunRaw:f.postRunRaw});receipts.set(receipt,f);return {...result,accepted:true,yanmaAnorithFormReceipt:receipt}},
 authorizeModel(f,candidate){check(f&&f.serial===serial&&!poisoned,'private model authorization is stale');const before=f.beforeProfile||JSON.parse(f.sourceProfileRaw),gbBefore=gbValue(before),gbAfter=gbValue(candidate.profile);check(same(gbBefore,gbAfter)||own(f,'expectedGB')&&same(f.expectedGB,gbAfter),'private Emerald expected postimage differs');authorizedModel={serial,before:shared(before),after:shared(candidate.profile),gbBefore,gbAfter}},
 checkModel(before,prepared){const a=shared(before),b=shared(prepared.profile),ga=gbValue(before),gb=gbValue(prepared.profile),auth=authorizedModel;authorizedModel=null;if(!same(a,b))check(auth&&auth.serial===serial&&same(a,auth.before)&&same(b,auth.after),'unbranded native transaction changed optional companion');if(!same(ga,gb))check(auth&&auth.serial===serial&&same(ga,auth.gbBefore)&&same(gb,auth.gbAfter),'unbranded native transaction changed Emerald GB');return true},
 currentAttempt(){return serial},
 current(f){return !poisoned&&f.state==='accepted'&&f.serial===serial&&postMatches(f)}
 };return Object.freeze(controller)}})}
function verifyReceipt(receipt){const f=receipt&&typeof receipt==='object'?receipts.get(receipt):null;return !!f&&f.controller.current(f)}
return Object.freeze({claimEngine,claimHost,verifyReceipt});
});
;

/* ==== bankroll.js ==== */
/* Pure optional Bankroll project state. No storage, money, rewards or side effects. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBankroll=api;root.BOBankrollSkillTree=api.SkillTree;root.BOBankrollSkillTreeView=api.SkillTreeView;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const KEY='bankroll',MIN_LEVEL=3,MAX_LEVEL=5,MAX_TIME=8640000000000000;
 const project=(name,durationMs)=>Object.freeze({name,durationMs});
 const projects=Object.freeze({
  safe:project('SAVING ALL SAVINGS',21600000),colours:project('Better Colours',300000),
  glow:project('Glowing Money Counter',1200000),animation:project('Animated Money Counter',7200000),
  interest:project('Interest Bar (Money Only)',10800000),discounts:project('Discounts',43200000),
  sounds:project('Money Sounds',30000),
  // Ledger v4 only. Older ledgers never contain these three.
  stones:project('Stones in ma cards',1800000),gems:project('Gems en ma deck',10800000),
  deals:project('Black Friday Deals',7200000)
 });
 // v1-v3 describe exactly the first seven projects, byte for byte as before.
 const NEW=Object.freeze(['stones','gems','deals']);
 const allNames=Object.keys(projects),names=allNames.filter(id=>!NEW.includes(id));
 const lastMask=(1<<names.length)-1,legacyRevision=2*names.length,lastRevision=legacyRevision*MAX_LEVEL;
 const maxCycles=Math.floor(Number.MAX_SAFE_INTEGER/2);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const check=(ok,label)=>{if(!ok)throw new TypeError('Bankroll: '+label+'. Keep the whole save.');};
 const plain=o=>o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
 const nat=(n,max=MAX_TIME)=>Number.isSafeInteger(n)&&!Object.is(n,-0)&&n>=0&&n<=max;
 const known=id=>typeof id==='string'&&own(projects,id);
 const bit=id=>known(id)&&names.includes(id)?1<<names.indexOf(id):0;
 function durationMs(id,level){
  check(known(id)&&nat(level,MAX_LEVEL)&&level>0,'invalid project or level');
  return projects[id].durationMs*3**(level-1)/2**(level-1);
 }
 function fields(value,keys){
  check(plain(value),'expected a plain data record');const ds=Object.getOwnPropertyDescriptors(value),actual=Reflect.ownKeys(ds);
  check(actual.length===keys.length&&actual.every(key=>keys.includes(key)),'unexpected or missing fields');
  const out={};for(const key of keys){const d=ds[key];check(d?.enumerable&&own(d,'value'),'only own enumerable data fields are supported');out[key]=d.value;}return out;
 }
 function field(value,key){
  check(plain(value),'expected a plain record');const d=Object.getOwnPropertyDescriptor(value,key);
  if(!d)return undefined;check(d.enumerable&&own(d,'value'),'invalid '+key+' data field');return d;
 }
 function legacyState(value){
  const out=fields(value,['version','revision','completedMask','active']);
  check(out.version===1&&nat(out.revision,legacyRevision)&&out.revision>0&&nat(out.completedMask,lastMask),'invalid project ledger version or counters');
  if(out.active!==null){
   const a=fields(out.active,['project','startedAt']),b=bit(a.project);
   check(b&&!(out.completedMask&b)&&nat(a.startedAt,MAX_TIME-projects[a.project].durationMs),'invalid active project or start time');out.active=a;
  }
  const completed=names.filter(id=>out.completedMask&bit(id)).length;
  check(out.revision===2*completed+(out.active===null?0:1),'project ledger revision does not match its history');return out;
 }
 function levelState(value,version){
  // v4 = v3 plus the new projects; a cancelled count of zero is legal there.
  const v4=version===4,v3=version===3||v4,list=v4?allNames:names,keys=['version','revision','levels',...(v3?['cancelledBuilds']:[]),'active'];
  const out=fields(value,keys);
  check(out.version===version&&nat(out.revision,v3?2*maxCycles:lastRevision)&&out.revision>0,'invalid project ledger version or counters');
  out.levels=fields(out.levels,list);
  let completed=0;
  for(const id of list){const n=out.levels[id];check(nat(n,MAX_LEVEL),'invalid completed project level');completed+=n;}
  if(out.active!==null){
   const a=fields(out.active,['project','level','startedAt']);
   check((v4?known(a.project):bit(a.project))&&nat(a.level,MAX_LEVEL)&&a.level===out.levels[a.project]+1&&nat(a.startedAt,MAX_TIME-durationMs(a.project,a.level)),'invalid active project level or start time');out.active=a;
  }
  const active=out.active===null?0:1;
  // Reserve a representable terminal revision for every active attempt.
  if(v3){check(nat(out.cancelledBuilds,maxCycles-completed-active)&&(v4||out.cancelledBuilds>0),'invalid cancelled build counter');completed+=out.cancelledBuilds;}
  check(out.revision===2*completed+active,'project ledger revision does not match its history');return out;
 }
 function read(profile){
  const d=field(profile,KEY);if(!d)return undefined;
  const value=d.value,version=field(value,'version')?.value;return version===2||version===3||version===4?levelState(value,version):legacyState(value);
 }
 function actualLevel(profile){const d=field(profile,'progression'),level=d&&field(d.value,'level')?.value;check(nat(level,100)&&level>0,'actual Player level required');return level;}
 function preserves(before,after){return JSON.stringify(read(before))===JSON.stringify(read(after));}
 function command(value){
  const kind=field(value,'kind')?.value;check(kind==='start'||kind==='complete'||kind==='cancel','invalid project operation');
  const version=field(value,'expectedVersion'),keys=['kind','expectedRevision',kind==='start'?'project':'expectedJob'];
  if(version){check(version.value===3||version.value===4,'invalid expected ledger version');keys.push('expectedVersion');}
  // The player has read that older game versions cannot open the save afterwards.
  const upgrade=field(value,'confirmUpgrade');
  if(upgrade){check(kind==='start'&&upgrade.value===true&&version?.value!==4,'invalid ledger upgrade confirmation');keys.push('confirmUpgrade');}
  const out=fields(value,keys);
  check(nat(out.expectedRevision,version?2*maxCycles:lastRevision),'invalid expected revision');
  if(upgrade)check(NEW.includes(out.project),'invalid ledger upgrade confirmation');
  check(kind==='start'?known(out.project):typeof out.expectedJob==='string'&&/^[a-z0-9-]{1,48}$/.test(out.expectedJob),'invalid project identity');return Object.freeze(out);
 }
 // Host-owned elapsed-time samples; never persist a clock from rendering or accept
 // a timestamp from the project command. A fresh host gets elapsed wall time only.
 function observeClock(wallAt,monotonicAt,previous=null){
  check(nat(wallAt)&&nat(monotonicAt),'invalid clock sample');
  if(previous===null)return {at:wallAt,monotonicAt};
  const p=fields(previous,['at','monotonicAt']);check(nat(p.at)&&nat(p.monotonicAt),'invalid prior clock sample');
  const mono=Math.max(p.monotonicAt,monotonicAt);
  return {at:Math.max(wallAt,p.at+Math.min(MAX_TIME-p.at,mono-p.monotonicAt)),monotonicAt:mono};
 }
 const job=s=>s?.active?s.active.project+'-'+s.revision:null;
 const keyed=fn=>Object.fromEntries(allNames.map(id=>[id,fn(id)]));
 // Public levels: every startable project, zero when the ledger predates it.
 const levelsOf=s=>keyed(id=>!s?0:s.version===1?(s.completedMask&bit(id)?1:0):s.levels[id]??0);
 const pick=(levels,list)=>Object.fromEntries(list.map(id=>[id,levels[id]??0]));
 const counted=s=>s?.version===3||s?.version===4?s.version:undefined;
 const activeLevel=s=>s.version===1?1:s.active.level;
 function view(profile,at){
  check(nat(at),'invalid display time');const s=read(profile),eligible=actualLevel(profile)>=MIN_LEVEL,a=eligible?s?.active:null;
  const levels=levelsOf(eligible?s:undefined),completed=allNames.filter(id=>levels[id]>0),maxed=allNames.filter(id=>levels[id]===MAX_LEVEL);
  const nextLevels=keyed(id=>eligible&&levels[id]<MAX_LEVEL?levels[id]+1:null);
  const active=a?{project:a.project,level:activeLevel(s),startedAt:a.startedAt,remainingMs:Math.max(0,durationMs(a.project,activeLevel(s))-Math.max(0,at-a.startedAt))}:null;
  return {eligible,revision:s?.revision??0,...(counted(s)?{expectedVersion:s.version}:{}),job:eligible?job(s):null,completed,active,levels,nextLevels,maxed};
 }
 function transition(profile,input,at){
  const c=command(input),s=read(profile),revision=s?.revision??0;check(nat(at),'invalid acceptance time');
  const refuse=reason=>({accepted:false,reason});
  if(actualLevel(profile)<MIN_LEVEL)return refuse('locked');
  if(revision!==c.expectedRevision||counted(s)!==c.expectedVersion)return refuse('stale');
  if(c.kind==='start'){
   if(s?.active)return refuse('busy');
   const project=c.project,levels=levelsOf(s),level=levels[project]+1;
   if(level>MAX_LEVEL)return refuse('maxed');
   if(counted(s)&&revision>=2*maxCycles)return refuse('revision-full');
   check(at<=MAX_TIME-durationMs(project,level),'start time exceeds the supported duration');
   if(NEW.includes(project)&&s?.version!==4){
    // One way: the first new project is the only write that creates a v4 ledger.
    if(c.confirmUpgrade!==true)return refuse('upgrade-notice');
    return {accepted:true,state:{version:4,revision:revision+1,levels:pick(levels,allNames),cancelledBuilds:s?.cancelledBuilds??0,active:{project,level,startedAt:at}}};
   }
   if(counted(s))return {accepted:true,state:{...s,revision:revision+1,active:{project,level,startedAt:at}}};
   // An accepted L2 start is the first write that needs the new encoding.
   if(s?.version===2||level>1)return {accepted:true,state:{version:2,revision:revision+1,levels:pick(levels,names),active:{project,level,startedAt:at}}};
   return {accepted:true,state:{version:1,revision:revision+1,completedMask:s?.completedMask??0,active:{project,startedAt:at}}};
  }
  if(!s?.active||job(s)!==c.expectedJob)return refuse('wrong-job');
  // A due job is still cancellable until its completion commits under the owner.
  if(c.kind==='cancel')return {accepted:true,state:{version:s.version===4?4:3,revision:revision+1,levels:s.version===4?s.levels:pick(levelsOf(s),names),cancelledBuilds:(s.cancelledBuilds??0)+1,active:null}};
  const a=s.active,level=activeLevel(s);if(at-a.startedAt<durationMs(a.project,level))return refuse('not-due');
  if(s.version===1)return {accepted:true,completed:a.project,state:{version:1,revision:revision+1,completedMask:s.completedMask|bit(a.project),active:null}};
  return {accepted:true,completed:a.project,state:{...s,revision:revision+1,levels:{...s.levels,[a.project]:level},active:null}};
 }

 // ---- Main-game Bankroll Skill Tree (v19-64) ----
 // Pure model: profile additive record `bankrollSkillTree`. Materials are
 // charged by the caller through BOBankrollMaterialsStore; this module only
 // validates, prices, checks prerequisites and aggregates effects.
 const ST_VERSION=1,ST_TIERS=8,ST_MAX_LEVEL=3,ST_RESPEC_REFUND=0.5;
 const ST_ROMAN=['I','II','III','IV','V','VI','VII','VIII'];
 const ST_LOCALES=['en','es','fr'];
 const ST_EFFECT_KEYS=Object.freeze(['gemDropPct','stoneDropPct','clusterDropPct','shopDiscountPct','rerollDiscountPct','xpPct','startMoney','interestCap','handSize','handsPerRound','discardsPerRound','jokerSlots','consumableSlots','startHandLevels','rankPct','rankFaceBonus','rankBossBonus','rankAceBonus','rankFlatBonus','rankRetrigger','interestXpPct','interestLuckyPct','interestMoneyPct','interestMomentum','interestStreakPct','interestSpeedCap','interestHeadStart']);
 const ST_EFFECTS=Object.freeze({
  gemDropPct:{kind:'pp',tpl:{en:'+{v} percentage points to Gem drop chance per scored card',es:'+{v} puntos porcentuales a la probabilidad de gema por carta puntuada',fr:'+{v} points de pourcentage au taux de gemme par carte marquée'}},
  stoneDropPct:{kind:'pp',tpl:{en:'+{v} percentage points to Stone drop chance per scored card',es:'+{v} puntos porcentuales a la probabilidad de piedra por carta puntuada',fr:'+{v} points de pourcentage au taux de pierre par carte marquée'}},
  clusterDropPct:{kind:'pp',tpl:{en:'+{v} percentage points to Cluster chance when a Gem drops',es:'+{v} puntos porcentuales a la probabilidad de racimo cuando cae una gema',fr:'+{v} points de pourcentage au taux de grappe quand une gemme tombe'}},
  shopDiscountPct:{kind:'pct',tpl:{en:'+{v}% off shop prices',es:'+{v}% de descuento en precios de tienda',fr:'+{v}% de réduction sur les prix de la boutique'}},
  rerollDiscountPct:{kind:'pct',tpl:{en:'+{v}% off shop rerolls',es:'+{v}% de descuento al relanzar la tienda',fr:'+{v}% de réduction sur les relances de la boutique'}},
  xpPct:{kind:'pct',tpl:{en:'+{v}% Player XP from run actions, Passive XP and Compound Interest',es:'+{v}% de XP de jugador por acciones de la partida, XP pasiva e interés compuesto',fr:'+{v}% d’XP de joueur pour les actions de partie, l’XP passive et les intérêts composés'}},
  startMoney:{kind:'flat',tpl:{en:'+{v} starting money on every new run',es:'+{v} de dinero inicial en cada partida nueva',fr:'+{v} d’argent de départ à chaque nouvelle partie'}},
  interestCap:{kind:'flat',tpl:{en:'+{v} to the interest cap',es:'+{v} al límite de intereses',fr:'+{v} au plafond des intérêts'}},
  handSize:{kind:'flat',tpl:{en:'+{v} card in hand size',es:'+{v} carta de tamaño de mano',fr:'+{v} carte de taille de main'}},
  handsPerRound:{kind:'flat',tpl:{en:'+{v} hand per round',es:'+{v} mano por ronda',fr:'+{v} main par manche'}},
  discardsPerRound:{kind:'flat',tpl:{en:'+{v} discard per round',es:'+{v} descarte por ronda',fr:'+{v} défausse par manche'}},
  jokerSlots:{kind:'flat',tpl:{en:'+{v} Joker slot',es:'+{v} ranura de comodín',fr:'+{v} emplacement de Joker'}},
  consumableSlots:{kind:'flat',tpl:{en:'+{v} consumable slot',es:'+{v} ranura de consumible',fr:'+{v} emplacement de consommable'}},
  startHandLevels:{kind:'flat',tpl:{en:'+{v} starting level to every poker hand',es:'+{v} nivel inicial a cada mano de póker',fr:'+{v} niveau de départ à chaque main de poker'}},
  rankPct:{kind:'pct',tpl:{en:'+{v}% Rank progress per scored hand',es:'+{v}% de progreso de rango por mano puntuada',fr:'+{v}% de progression de rang par main marquée'}},
  rankFaceBonus:{kind:'flat',tpl:{en:'+{v} Rank card when a face card (J/Q/K) scores',es:'+{v} carta de rango cuando puntúa una figura (J/Q/K)',fr:'+{v} carte de rang quand une figure (V/D/R) est marquée'}},
  rankBossBonus:{kind:'flat',tpl:{en:'+{v} Rank card when a Boss Blind hand scores',es:'+{v} carta de rango cuando puntúa una mano de ciega jefe',fr:'+{v} carte de rang quand une main de boss est marquée'}},
  rankAceBonus:{kind:'flat',tpl:{en:'+{v} Rank card when an Ace scores',es:'+{v} carta de rango cuando puntúa un as',fr:'+{v} carte de rang quand un as est marqué'}},
  rankFlatBonus:{kind:'flat',tpl:{en:'+{v} Rank card on every scored hand',es:'+{v} carta de rango en cada mano puntuada',fr:'+{v} carte de rang à chaque main marquée'}},
  rankRetrigger:{kind:'flat',tpl:{en:'Scoring-card retriggers count again toward Rank progress (Red Seal, Echo and other retriggers). Held-in-hand effects never count.',es:'Los retriggers de cartas puntuadas cuentan otra vez para el progreso de rango (sello rojo, eco y otros retriggers). Los efectos en mano nunca cuentan.',fr:'Les relances de cartes marquées comptent à nouveau pour la progression de rang (sceau rouge, écho et autres relances). Les effets gardés en main ne comptent jamais.'}},
  interestXpPct:{kind:'pct',tpl:{en:'+{v}% XP Interest payouts',es:'+{v}% en los pagos de interés de XP',fr:'+{v}% aux paiements d’intérêts d’XP'}},
  interestLuckyPct:{kind:'pp',tpl:{en:'+{v} percentage points to the chance that a normal XP Interest payout pays double',es:'+{v} puntos porcentuales a la probabilidad de que un pago normal de interés de XP pague el doble',fr:'+{v} points de pourcentage à la chance qu’un paiement normal d’intérêts d’XP soit doublé'}},
  interestMoneyPct:{kind:'pct',tpl:{en:'+{v}% Money Interest',es:'+{v}% de interés de dinero',fr:'+{v}% d’intérêts d’argent'}},
  interestMomentum:{kind:'flat',tpl:{en:'After 1,000 XP Interest payouts in a row, each payout comes a bit faster, up to double speed. Closing the game pauses the streak',es:'Tras 1.000 pagos seguidos de interés de XP, cada pago llega un poco antes, hasta el doble de velocidad. Cerrar el juego pausa la racha',fr:'Après 1 000 paiements d’intérêts d’XP d’affilée, chaque paiement arrive un peu plus vite, jusqu’au double de la vitesse. Fermer le jeu met la série en pause'}},
  interestStreakPct:{kind:'pct',tpl:{en:'+{v}% XP Interest payouts while Momentumous speed is active',es:'+{v}% en los pagos de interés de XP con la velocidad Momentumous activa',fr:'+{v}% aux paiements d’intérêts d’XP quand la vitesse Momentumous est active'}},
  interestSpeedCap:{kind:'flat',tpl:{en:'Momentumous top speed rises from 2x to 2.5x',es:'La velocidad máxima de Momentumous sube de 2x a 2,5x',fr:'La vitesse maximale de Momentumous passe de 2x à 2,5x'}},
  interestHeadStart:{kind:'flat',tpl:{en:'Momentumous speed starts {v} payouts sooner',es:'La velocidad Momentumous empieza {v} pagos antes',fr:'La vitesse Momentumous commence {v} paiements plus tôt'}}
 });
 const ST_LEVEL_MULT=[1,1.6,2.4],ST_COL_MULT=[1,1.05,1.1,1.15,1.2];
 const ST_GEM_BASE=[1,1,1,1,1,2,2],ST_STONE_BASE=[3,5,8,14,26,44,70];
 const ST_BRANCH_DEFS=[
  {id:'fortune',name:{en:'Fortune',es:'Fortuna',fr:'Fortune'},desc:{en:'More Gems, Stones and Clusters from your scored cards.',es:'Más gemas, piedras y racimos de tus cartas puntuadas.',fr:'Plus de gemmes, pierres et grappes grâce à vos cartes marquées.'},cols:[
   {name:{en:'Gem Sense',es:'Sentido de gemas',fr:'Sens des gemmes'},effect:'gemDropPct',base:0.02,special:{8:{name:{en:'Mother Lode',es:'Veta madre',fr:'Filon mère'},effect:'gemDropPct',value:1,maxLevel:1,cost:{gems:3,stones:150}}}},
   {name:{en:'Stone Sense',es:'Sentido de piedras',fr:'Sens des pierres'},effect:'stoneDropPct',base:0.12},
   {name:{en:'Cluster Nose',es:'Olfato de racimos',fr:'Flair des grappes'},effect:'clusterDropPct',base:0.0015},
   {name:{en:'Deep Vein',es:'Veta profunda',fr:'Veine profonde'},effect:'gemDropPct',base:0.035},
   {name:{en:'Rich Seam',es:'Filón rico',fr:'Riche filon'},effect:'stoneDropPct',base:0.22}
  ]},
  {id:'wealth',name:{en:'Wealth',es:'Riqueza',fr:'Richesse'},desc:{en:'Lower prices, cheaper rerolls and a deeper vault.',es:'Precios más bajos, relanzamientos más baratos y una cámara más honda.',fr:'Prix plus bas, relances moins chères et coffre plus profond.'},cols:[
   {name:{en:'Bargain',es:'Ganga',fr:'Bonne affaire'},effect:'shopDiscountPct',base:0.4},
   {name:{en:'Market',es:'Mercado',fr:'Marché'},effect:'shopDiscountPct',base:0.3},
   {name:{en:'Reroll',es:'Relanzar',fr:'Relance'},effect:'rerollDiscountPct',base:0.5},
   {name:{en:'Vault',es:'Cámara',fr:'Coffre'},effect:'interestCap',base:1,special:{all:{effect:'interestCap',value:1,maxLevel:1},8:{name:{en:'Vault Master',es:'Amo de la cámara',fr:'Maître du coffre'},effect:'interestCap',value:3,maxLevel:1,cost:{gems:3,stones:150}}}},
   {name:{en:'Purse',es:'Bolsa',fr:'Bourse'},effect:'startMoney',base:1,special:{1:{effect:'startMoney',value:1,maxLevel:1},2:{effect:'startMoney',value:1,maxLevel:1},3:{effect:'startMoney',value:2,maxLevel:1},4:{effect:'startMoney',value:2,maxLevel:1},5:{effect:'startMoney',value:2,maxLevel:1},6:{effect:'startMoney',value:3,maxLevel:1},7:{effect:'startMoney',value:3,maxLevel:1}}}
  ]},
  {id:'craft',name:{en:'Craft',es:'Artesanía',fr:'Artisanat'},desc:{en:'Extra room at the table: cards, hands, discards and slots.',es:'Más sitio en la mesa: cartas, manos, descartes y ranuras.',fr:'Plus de place à la table : cartes, mains, défausses et emplacements.'},cols:[
   {name:{en:'Grip',es:'Agarre',fr:'Prise'},effect:'xpPct',base:0.4,special:{4:{effect:'handSize',value:1,maxLevel:1}}},
   {name:{en:'Flow',es:'Fluidez',fr:'Fluidité'},effect:'rerollDiscountPct',base:0.3,special:{5:{effect:'handsPerRound',value:1,maxLevel:1}}},
   {name:{en:'Poise',es:'Temple',fr:'Sang-froid'},effect:'shopDiscountPct',base:0.3,special:{2:{effect:'discardsPerRound',value:1,maxLevel:1}}},
   {name:{en:'Charm',es:'Encanto',fr:'Charme'},effect:'shopDiscountPct',base:0.25,special:{7:{effect:'jokerSlots',value:1,maxLevel:1},8:{name:{en:'Grand Artisan',es:'Gran artesano',fr:'Grand artisan'},effect:'jokerSlots',value:1,maxLevel:1,cost:{gems:3,stones:150}}}},
   {name:{en:'Stock',es:'Reserva',fr:'Réserve'},effect:'stoneDropPct',base:0.15,special:{6:{effect:'consumableSlots',value:1,maxLevel:1}}}
  ]},
  {id:'insight',name:{en:'Insight',es:'Perspicacia',fr:'Perspicacité'},desc:{en:'Sharper study and a keener eye for every material.',es:'Estudio más fino y mejor ojo para cada material.',fr:'Étude plus fine et œil plus sûr pour chaque matériau.'},cols:[
   {name:{en:'Study',es:'Estudio',fr:'Étude'},effect:'xpPct',base:0.5,special:{7:{effect:'startHandLevels',value:1,maxLevel:1},8:{name:{en:'Enlightened',es:'Iluminado',fr:'Éclairé'},effect:'startHandLevels',value:1,maxLevel:1,cost:{gems:3,stones:150}}}},
   {name:{en:'Gem Lore',es:'Saber de gemas',fr:'Savoir des gemmes'},effect:'gemDropPct',base:0.02},
   {name:{en:'Stone Lore',es:'Saber de piedras',fr:'Savoir des pierres'},effect:'stoneDropPct',base:0.12},
   {name:{en:'Cluster Lore',es:'Saber de racimos',fr:'Savoir des grappes'},effect:'clusterDropPct',base:0.0015},
   {name:{en:'Prospect',es:'Prospección',fr:'Prospection'},effect:'gemDropPct',base:0.02}
  ]},
  {id:'rankFarming',name:{en:'Rank Farming',es:'Cultivo de rango',fr:'Culture de rang'},desc:{en:'Turn scored cards into faster Rank progress. Rank Mastery VII costs 100 Gems and 1,000 Stones.',es:'Convierte cartas puntuadas en un progreso de rango más rápido. Maestría de rango VII cuesta 100 gemas y 1.000 piedras.',fr:'Transformez les cartes marquées en progression de rang plus rapide. Maîtrise du rang VII coûte 100 gemmes et 1 000 pierres.'},cols:[
   {name:{en:'Rank Focus',es:'Enfoque de rango',fr:'Concentration de rang'},effect:'rankPct',base:0.25},
   {name:{en:'Face Value',es:'Valor facial',fr:'Valeur des figures'},effect:'rankPct',base:0.25,special:{4:{effect:'rankFaceBonus',value:1,maxLevel:1},7:{effect:'rankFaceBonus',value:1,maxLevel:1}}},
   {name:{en:'Boss Rank',es:'Rango de jefe',fr:'Rang de boss'},effect:'rankPct',base:0.25,special:{2:{effect:'rankBossBonus',value:1,maxLevel:1},5:{effect:'rankBossBonus',value:1,maxLevel:1}}},
   {name:{en:'Ace Rank',es:'Rango de as',fr:'Rang d’as'},effect:'rankPct',base:0.25,special:{3:{effect:'rankAceBonus',value:1,maxLevel:1},6:{effect:'rankAceBonus',value:1,maxLevel:1}}},
   {name:{en:'Rank Mastery',es:'Maestría de rango',fr:'Maîtrise du rang'},effect:'rankPct',base:0.25,special:{4:{effect:'rankFlatBonus',value:1,maxLevel:1},7:{effect:'rankRetrigger',value:1,maxLevel:1,cost:{gems:100,stones:1000}},8:{name:{en:'Rank Mastery VIII',es:'Maestría de rango VIII',fr:'Maîtrise de rang VIII'},effect:'rankFlatBonus',value:1,maxLevel:1,cost:{gems:3,stones:150}}}}
  ]},
  // v19-96. `pending` keeps the branch out of the view list until its UI and notice ship.
  {id:'interest',name:{en:'Interest',es:'Interés',fr:'Intérêts'},desc:{en:'Bigger, luckier and faster interest payouts.',es:'Pagos de interés mayores, con más suerte y más rápidos.',fr:'Des paiements d’intérêts plus gros, plus chanceux et plus rapides.'},cols:[
   {name:{en:'Bigger Payouts',es:'Pagos mayores',fr:'Paiements plus gros'},effect:'interestXpPct',base:0.25},
   {name:{en:'Lucky Payouts',es:'Pagos con suerte',fr:'Paiements chanceux'},effect:'interestLuckyPct',base:0.05},
   {name:{en:'Money Interest',es:'Interés de dinero',fr:'Intérêts d’argent'},effect:'interestMoneyPct',base:0.25},
   {name:{en:'Hot Streak',es:'Racha caliente',fr:'Série brûlante'},effect:'interestStreakPct',base:0.2,special:{1:{name:{en:'Momentumous Payouts',es:'Pagos Momentumous',fr:'Paiements Momentumous'},effect:'interestMomentum',value:1,maxLevel:1,cost:{gems:5,stones:50}},8:{name:{en:'Momentumous Max',es:'Momentumous máximo',fr:'Momentumous maximal'},effect:'interestSpeedCap',value:1,maxLevel:1,cost:{gems:100,stones:1000}}}},
   {name:{en:'Head Start',es:'Ventaja inicial',fr:'Longueur d’avance'},effect:'interestHeadStart',base:5}
  ]}
 ];
 const stPlain=o=>o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
 const stCheck=(ok,label)=>{if(!ok)throw new TypeError('Bankroll skill tree: '+label+'. Keep the whole save.');};
 const stFields=(value,keys)=>{stCheck(stPlain(value),'expected a plain data record');const ds=Object.getOwnPropertyDescriptors(value),actual=Reflect.ownKeys(ds);stCheck(actual.length===keys.length&&actual.every(key=>keys.includes(key)),'unexpected or missing fields');const out={};for(const key of keys){const d=ds[key];stCheck(d?.enumerable&&own(d,'value'),'only own enumerable data fields are supported');out[key]=d.value;}return out;};
 const stFmt=n=>{const s=String(Math.round(n*10000)/10000);return s;};
 function stBuild(){
  const list=[],byId=new Map(),branches=[];
  for(const b of ST_BRANCH_DEFS){
   const cols=[];
   for(let c=0;c<5;c++){
    const col=b.cols[c],colName={...col.name};
    cols.push({name:Object.freeze(colName),effect:col.effect});
    for(let t=1;t<=ST_TIERS;t++){
     if(t===ST_TIERS&&!col.special?.[ST_TIERS])continue;
     let effect=col.effect,value=Math.round(col.base*t*10000)/10000,maxLevel=ST_MAX_LEVEL;
     const sp=col.special?.[t]??col.special?.all;
     if(sp){effect=sp.effect;value=sp.value;maxLevel=sp.maxLevel;}
     const id=b.id+'-t'+t+'-c'+(c+1);
     const costs=[];
     for(let l=1;l<=maxLevel;l++)costs.push(Object.freeze(sp?.cost?{gems:sp.cost.gems,stones:sp.cost.stones}:{gems:Math.max(1,Math.round(ST_GEM_BASE[t-1]*ST_COL_MULT[c]*ST_LEVEL_MULT[l-1])),stones:Math.max(1,Math.round(ST_STONE_BASE[t-1]*ST_COL_MULT[c]*ST_LEVEL_MULT[l-1]))}));
     const prefix=maxLevel===1?{en:'One-time unlock: ',es:'Desbloqueo único: ',fr:'Déblocage unique : '}:{en:'Each level: ',es:'Cada nivel: ',fr:'Chaque niveau : '};
     const desc={};
     for(const loc of ST_LOCALES){const eff=ST_EFFECTS[effect];let text=eff.tpl[loc].replace('{v}',stFmt(value));if(eff.kind==='pp'&&Math.abs(value)===1){if(loc==='en')text=text.replace(' percentage points',' percentage point');else if(loc==='es')text=text.replace(' puntos porcentuales',' punto porcentual');else text=text.replace(' points de pourcentage',' point de pourcentage');}desc[loc]=prefix[loc]+text+(maxLevel===1?'':(loc==='en'?' (max 3 levels).':loc==='es'?' (máx. 3 niveles).':' (max 3 niveaux).'));}
     const name={};
     for(const loc of ST_LOCALES)name[loc]=sp?.name?.[loc]||colName[loc]+' '+ST_ROMAN[t-1];
     const node=Object.freeze({id,branch:b.id,tier:t,col:c+1,effect,value,maxLevel,costs:Object.freeze(costs),name:Object.freeze(name),desc:Object.freeze(desc),prereq:t===1?null:b.id+'-t'+(t-1)+'-c'+(c+1)});
     list.push(node);byId.set(id,node);
    }
   }
   branches.push(Object.freeze({id:b.id,name:Object.freeze({...b.name}),desc:Object.freeze({...b.desc}),columns:Object.freeze(cols)}));
  }
  return {list:Object.freeze(list),byId,branches:Object.freeze(branches)};
 }
 const ST_DATA=stBuild();
 const stNodes=ST_DATA.list,stById=ST_DATA.byId,stBranches=ST_DATA.branches;
 const stEmpty=()=>({version:ST_VERSION,levels:{}});
 function stRead(value){
  if(value===undefined)return stEmpty();
  const out=stFields(value,['version','levels']);
  stCheck(out.version===ST_VERSION,'unsupported version');
  stCheck(stPlain(out.levels),'levels must be a plain record');
  const levels={};
  for(const key of Object.keys(out.levels)){
   const node=stById.get(key);stCheck(!!node,'unknown skill node');
   const n=out.levels[key];stCheck(Number.isSafeInteger(n)&&n>=1&&n<=node.maxLevel,'invalid skill level');
   levels[key]=n;
  }
  return {version:ST_VERSION,levels};
 }
 function stFxFor(value){
  const s=stRead(value),fx={};for(const key of ST_EFFECT_KEYS)fx[key]=0;
  for(const key of Object.keys(s.levels)){
   const node=stById.get(key),level=s.levels[key];
   fx[node.effect]=Math.round((fx[node.effect]+node.value*level)*1e6)/1e6;
  }
  return Object.freeze(fx);
 }
 const stCostAt=(id,level)=>{const node=stById.get(id);stCheck(!!node,'unknown skill node');stCheck(Number.isSafeInteger(level)&&level>=1&&level<=node.maxLevel,'invalid skill level');return node.costs[level-1];};
 const stLevel=(value,id)=>{const s=stRead(value);return s.levels[id]??0;};
 const stSpent=value=>{const s=stRead(value);let gems=0,stones=0;for(const key of Object.keys(s.levels)){const node=stById.get(key);for(let l=1;l<=s.levels[key];l++){gems+=node.costs[l-1].gems;stones+=node.costs[l-1].stones;}}return {gems,stones};};
 const stCanBuy=(value,id,balance)=>{
  const s=stRead(value),node=stById.get(id);if(!node)return {ok:false,reason:'unknown',cost:null,nextLevel:null};
  const level=s.levels[id]??0;if(level>=node.maxLevel)return {ok:false,reason:'max',cost:null,nextLevel:null};
  if(node.prereq&&!(s.levels[node.prereq]>=1))return {ok:false,reason:'locked',cost:null,nextLevel:null};
  const cost=node.costs[level];if(!balance||!(Number.isFinite(balance.gems)&&Number.isFinite(balance.stones))||balance.gems<cost.gems||balance.stones<cost.stones)return {ok:false,reason:'materials',cost,nextLevel:level+1};
  return {ok:true,reason:null,cost,nextLevel:level+1};
 };
 function stBuy(value,id,balance){
  const s=stRead(value),check=stCanBuy(s,id,balance);
  if(!check.ok)return {ok:false,reason:check.reason,cost:check.cost,state:s,level:s.levels[id]??0};
  return {ok:true,reason:null,cost:check.cost,state:{version:ST_VERSION,levels:{...s.levels,[id]:check.nextLevel}},level:check.nextLevel};
 }
 function stRespec(value){
  const spent=stSpent(value),refund={gems:Math.floor(spent.gems*ST_RESPEC_REFUND),stones:Math.floor(spent.stones*ST_RESPEC_REFUND)};
  return {state:stEmpty(),refund};
 }
 const stTotalCost=()=>{let gems=0,stones=0;for(const node of stNodes)for(const c of node.costs){gems+=c.gems;stones+=c.stones;}return {gems,stones};};
 const stSummary=value=>{const s=stRead(value);let levels=0,owned=0,maxed=0;for(const node of stNodes){const l=s.levels[node.id]??0;if(l>0){owned++;levels+=l;}if(l===node.maxLevel)maxed++;}return {owned,maxed,levels,spent:stSpent(s),fx:stFxFor(s)};};
 const stName=(id,locale='en')=>{const node=typeof id==='string'?stById.get(id):id;stCheck(!!node,'unknown skill node');const loc=String(locale).toLowerCase().startsWith('es')?'es':String(locale).toLowerCase().startsWith('fr')?'fr':'en';return node.name[loc];};
 const stDesc=(id,locale='en')=>{const node=typeof id==='string'?stById.get(id):id;stCheck(!!node,'unknown skill node');const loc=String(locale).toLowerCase().startsWith('es')?'es':String(locale).toLowerCase().startsWith('fr')?'fr':'en';return node.desc[loc];};
 const stBranchName=(id,locale='en')=>{const b=stBranches.find(x=>x.id===id);stCheck(!!b,'unknown skill branch');const loc=String(locale).toLowerCase().startsWith('es')?'es':String(locale).toLowerCase().startsWith('fr')?'fr':'en';return b.name[loc];};
 const stBranchDesc=(id,locale='en')=>{const b=stBranches.find(x=>x.id===id);stCheck(!!b,'unknown skill branch');const loc=String(locale).toLowerCase().startsWith('es')?'es':String(locale).toLowerCase().startsWith('fr')?'fr':'en';return b.desc[loc];};
 const ST=Object.freeze({
  VERSION:ST_VERSION,TIERS:ST_TIERS,MAX_LEVEL:ST_MAX_LEVEL,RESPEC_REFUND:ST_RESPEC_REFUND,NODE_COUNT:stNodes.length,
  branches:stBranches,nodes:stNodes,effects:ST_EFFECT_KEYS,effectDefs:ST_EFFECTS,
  empty:stEmpty,read:stRead,validate:value=>{stRead(value);return true;},same:(a,b)=>JSON.stringify(stRead(a))===JSON.stringify(stRead(b)),
  node:id=>stById.get(id)||null,nodesFor:branch=>stNodes.filter(n=>n.branch===branch),branchName:stBranchName,branchDesc:stBranchDesc,
  name:stName,desc:stDesc,costAt:stCostAt,level:stLevel,spent:stSpent,canBuy:stCanBuy,buy:stBuy,respec:stRespec,
 fxFor:stFxFor,totalCost:stTotalCost,summary:stSummary
 });

 /* Shared visual skill-tree renderer used by the main game and Krill Dive.
    It is pure markup plus a small viewport controller (wheel/pinch zoom and
    pointer pan); the owning screen handles buying and fullscreen state. */
 const stvEsc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const stvClamp=z=>Math.max(0.25,Math.min(2.2,z));
 const STV_DEFAULT_ZOOM=0.6;
 const STV_GRAPH=Object.freeze({nodeW:112,nodeH:98,nodeR:26,circleCy:28,colPitch:112,rowPitch:132,bandW:640,branchGap:96,marginX:80,topMargin:170,bottomMargin:60});
 const STV_COLORS=Object.freeze({interest:'#ffb347',fortune:'#7fd8a4',wealth:'#ffd76a',craft:'#c9a7ff',insight:'#7cc7ff',rankFarming:'#ff9d6b',depth:'#7fe7ff',instinct:'#ff9d6b',charm:'#ff8fd6'});
 function stvColor(key){
  const raw=String(key||'');if(/^#[0-9a-f]{3,8}$/i.test(raw))return raw;
  return STV_COLORS[raw]||'#a9a0ff';
 }
 function stvNodePrereqs(node,byId,branchId){
  let raw;
  if(Array.isArray(node.prereqs))raw=node.prereqs;
  else if(Array.isArray(node.prereq))raw=node.prereq;
  else if(typeof node.prereq==='string')raw=node.prereq?[node.prereq]:[];
  else if(node.prereq===null)raw=[];
  else{
   const t=Number(node.tier)||1,c=Number(node.col)||1;
   const guess=t>1?String(branchId)+'-t'+(t-1)+'-c'+c:null;
   raw=guess&&byId.has(guess)?[guess]:[];
  }
  return raw.map(String).filter(id=>byId.has(id));
 }
 function stvOrtho(x1,y1,x2,y2){
  const r=v=>Math.round(v*100)/100;
  if(Math.abs(x2-x1)<0.01)return `M ${r(x1)} ${r(y1)} V ${r(y2)}`;
  if(y2>=y1+16){const mid=r(y1+(y2-y1)/2);return `M ${r(x1)} ${r(y1)} V ${mid} H ${r(x2)} V ${r(y2)}`;}
  const low=r(Math.max(y1,y2)+30);return `M ${r(x1)} ${r(y1)} V ${low} H ${r(x2)} V ${r(y2)}`;
 }
 function stvRender(cfg){
  cfg=cfg||{};
  const esc=stvEsc,branches=Array.isArray(cfg.branches)?cfg.branches:[];
  const zoom=Number.isFinite(cfg.zoom)?stvClamp(cfg.zoom):STV_DEFAULT_ZOOM;
  const pan=cfg.pan&&Number.isFinite(cfg.pan.x)&&Number.isFinite(cfg.pan.y)?cfg.pan:{x:0,y:0};
  const fullscreen=!!cfg.fullscreen,id=cfg.id||'skill';
  const action=cfg.actionPrefix?(name=>` data-action="${esc(cfg.actionPrefix+name)}"`):(()=>'');
  const ui=Object.assign({zoomIn:'Zoom in',zoomOut:'Zoom out',zoomReset:'Reset view',fullscreen:'Fullscreen',exitFullscreen:'Close fullscreen',backToPanel:'Back to panel',points:'pts'},cfg.ui||{});
  const nodeAction=cfg.nodeAction===undefined?'skill-buy':cfg.nodeAction;
  const cols=Math.max(1,Number(cfg.cols)||5);
  const maxTier=Math.max(1,...branches.flatMap(b=>Array.isArray(b.nodes)?b.nodes:[]).map(n=>Number(n.tier)||1));
  const rows=Math.max(1,Number(cfg.rows)||maxTier);
  const G=STV_GRAPH,bandW=Math.max(G.bandW,cols*G.colPitch+80),nB=branches.length;
  const canvasW=G.marginX*2+nB*bandW+Math.max(0,nB-1)*G.branchGap;
  const canvasH=G.topMargin+(rows-1)*G.rowPitch+G.nodeH+G.bottomMargin;
  const all=[],byId=new Map(),branchMeta=[];
  branches.forEach((b,bi)=>{
   const nodes=Array.isArray(b.nodes)?b.nodes:[];
   const bandX=G.marginX+bi*(bandW+G.branchGap);
   const color=stvColor(b.color||b.id);
   const maxLevels=Number.isFinite(b.totalMax)?b.totalMax:nodes.reduce((sum,n)=>sum+(Number(n.maxLevel)||0),0);
   const owned=Number.isFinite(b.totalOwned)?b.totalOwned:nodes.reduce((sum,n)=>sum+(Number(n.level)||0),0);
   branchMeta.push({b,bi,nodes,bandX,color,maxLevels,owned});
   for(const n of nodes){
    const tier=Math.max(1,Number(n.tier)||1),col=Math.max(1,Number(n.col)||1);
    const fan=0.86+0.045*(Math.min(tier,rows)-1);
    const cx=bandX+bandW/2+(col-(cols+1)/2)*G.colPitch*fan;
    const left=Math.round((cx-G.nodeW/2)*100)/100;
    const top=G.topMargin+(tier-1)*G.rowPitch;
    const item={n,b,bi,tier,col,left,top,cx:left+G.nodeW/2,cy:top+G.circleCy,color};
    all.push(item);byId.set(String(n.id),item);
   }
  });
  const prereqById=new Map();
  for(const item of all)prereqById.set(String(item.n.id),stvNodePrereqs(item.n,byId,item.b.id));
  let heads='';
  for(const m of branchMeta){
   heads+=`<div class="stv-branch-head" data-stv-branch="${esc(m.b.id)}" data-branch="${esc(m.b.id)}" data-color="${esc(m.b.color||m.b.id)}" data-stv-x="${m.bandX}" data-stv-center="${m.bandX+bandW/2}" style="left:${m.bandX}px;width:${bandW}px;--stv-c:${m.color}"><div class="stv-branch-title"><span class="stv-branch-dot" aria-hidden="true"></span><h4>${esc(m.b.name||m.b.id)}</h4><span class="stv-branch-points" data-stv-points="${m.owned}/${m.maxLevels}">${m.owned}/${m.maxLevels} ${esc(ui.points)}</span></div><p class="stv-branch-desc">${esc(m.b.desc||'')}</p></div>`;
  }
  let rowLines='';
  for(let t=1;t<=rows;t++){const y=G.topMargin+(t-1)*G.rowPitch+G.circleCy;rowLines+=`<line class="stv-row-guide" x1="${G.marginX}" y1="${y}" x2="${Math.max(G.marginX+1,canvasW-G.marginX)}" y2="${y}"/>`;}
  let links='';
  for(const item of all){
   const pre=prereqById.get(String(item.n.id))||[];
   for(const pid of pre){
    const parent=byId.get(pid);if(!parent)continue;
    const y1=parent.cy+G.nodeR,y2=item.cy-G.nodeR;
    const d=stvOrtho(parent.cx,y1,item.cx,y2);
    const on=(Number(item.n.level)||0)>0;
    const cross=parent.b.id!==item.b.id;
    links+=`<path class="stv-link${on?' stv-link-on':''}${cross?' stv-link-cross':''}" d="${d}" data-stv-link="${esc(pid)}&gt;${esc(item.n.id)}" data-from="${esc(pid)}" data-to="${esc(item.n.id)}" data-from-branch="${esc(parent.b.id)}" data-to-branch="${esc(item.b.id)}" data-cross-branch="${cross?'1':'0'}" style="--stv-c:${item.color}"/>`;
   }
  }
  let nodesHtml='';
  for(const item of all){
   const n=item.n,lv=Number(n.level)||0,max=Number(n.maxLevel)||1;
   const state=n.state||(lv>=max?'maxed':lv>0?'owned':n.available?'available':'locked');
   const stateAttr=n.stateAttr||state;
   const cls=['skill-node','stv-node',state].concat(n.extraClass?String(n.extraClass).split(/\s+/):[]).join(' ');
   const buyDisabled=n.buyDisabled!==undefined?!!n.buyDisabled:(state==='locked'||state==='maxed');
   const detailStatus=n.detailStatus!==undefined?String(n.detailStatus):String(n.actionText||'');
   const buyLabel=n.buyLabel!==undefined?String(n.buyLabel):String(n.actionText||'');
   const detailLevel=n.detailLevel!==undefined?String(n.detailLevel):'';
   const pips=[];for(let i=1;i<=Math.min(max,5);i++)pips.push(`<i class="stv-pip${i<=lv?' on':''}"></i>`);
   const pre=prereqById.get(String(n.id))||[];
   const attrs=[`class="${cls}"`,`data-node="${esc(n.id)}"`,`data-stv-node="1"`,`data-branch="${esc(item.b.id)}"`,`data-tier="${item.tier}"`,`data-col="${item.col}"`,`data-state="${esc(stateAttr)}"`,`data-level="${lv}"`,`data-max="${max}"`,`data-x="${item.left}"`,`data-y="${item.top}"`,`data-prereq="${esc(pre.join(' '))}"`,`data-detail-status="${esc(detailStatus)}"`,`data-buy-label="${esc(buyLabel)}"`,`data-buy-disabled="${buyDisabled?'1':'0'}"`,`data-detail-level="${esc(detailLevel)}"`];
   if(n.dataAction)attrs.push(`data-action="${esc(n.dataAction)}"`);else if(nodeAction)attrs.push(`data-action="${esc(nodeAction)}"`);
   if(n.dataKo)attrs.push(`data-ko="${esc(n.dataKo)}"`);
   if(n.dataset)for(const k of Object.keys(n.dataset))attrs.push(`data-${esc(k)}="${esc(n.dataset[k])}"`);
   if(n.disabled)attrs.push('disabled');
   if(state==='locked'||state==='maxed')attrs.push('aria-disabled="true"');
   attrs.push('aria-pressed="false"');
   const label=n.name||n.id;
   const tip=n.title||`${label}${n.desc?' — '+n.desc:''}${n.actionText?' · '+n.actionText:''}`;
   attrs.push(`title="${esc(tip)}"`);
   attrs.push(`aria-label="${esc(label+' '+lv+'/'+max+(n.actionText?' — '+n.actionText:''))}"`);
   nodesHtml+=`<button type="button" ${attrs.join(' ')} style="left:${item.left}px;top:${item.top}px;--stv-c:${item.color};--stv-tier:${item.tier}"><span class="stv-node-circle"><span class="stv-node-glyph">${esc(n.glyph||'◆')}</span></span><span class="stv-pips" aria-label="${lv}/${max}">${pips.join('')}</span><span class="skill-node-top stv-node-top"><strong title="${esc(label)}">${esc(label)}</strong><em>${lv}/${max}</em></span><span class="skill-node-desc stv-node-desc">${esc(n.desc||'')}</span><span class="skill-node-action stv-node-action">${esc(n.actionText||'')}</span></button>`;
  }
  const canvasHtml=nB
   ?`<div class="stv-canvas" data-stv-canvas data-stv-layout="graph" data-stv-w="${canvasW}" data-stv-h="${canvasH}" style="width:${canvasW}px;height:${canvasH}px">${heads}<svg class="stv-lines" width="${canvasW}" height="${canvasH}" viewBox="0 0 ${canvasW} ${canvasH}" aria-hidden="true">${rowLines}${links}</svg>${nodesHtml}</div>`
   :'<p class="stv-empty-msg">No nodes.</p>';
  const fsBtn=fullscreen
   ?`<button type="button" class="stv-btn stv-x" data-stv-action="fullscreen-close"${action('fullscreen-close')} aria-label="${esc(ui.exitFullscreen)}">×</button><button type="button" class="stv-btn stv-back" data-stv-action="fullscreen-close"${action('fullscreen-close')}>${esc(ui.backToPanel)}</button>`
   :`<button type="button" class="stv-btn stv-full" data-stv-action="fullscreen"${action('fullscreen')} aria-label="${esc(ui.fullscreen)}">⛶</button>`;
  const toolbar=`<div class="stv-toolbar" role="group" aria-label="${esc(cfg.toolbarLabel||'Tree view controls')}"><button type="button" class="stv-btn" data-stv-action="zoom-out"${action('zoom-out')} aria-label="${esc(ui.zoomOut)}">−</button><span class="stv-zoom-label" data-stv-zoom-label>${Math.round(zoom*100)}%</span><button type="button" class="stv-btn" data-stv-action="zoom-in"${action('zoom-in')} aria-label="${esc(ui.zoomIn)}">+</button><button type="button" class="stv-btn" data-stv-action="zoom-reset"${action('zoom-reset')}>${esc(ui.zoomReset)}</button>${fsBtn}</div>`;
  const header=cfg.headerHtml||`<div class="stv-head"><div class="stv-head-copy"><h3>${esc(cfg.title||'')}</h3>${cfg.subtitle?`<p>${esc(cfg.subtitle)}</p>`:''}</div>${cfg.materialsHtml||''}</div>`;
  const emptyHint=ui.emptyHint||'Tap a node to see its effect and cost.';
  const selected=cfg.selected?String(cfg.selected):'';
  const detail=`<section class="stv-detail" data-stv-detail role="region" aria-live="polite"><div class="stv-detail-body" data-stv-detail-body><p class="stv-detail-empty">${esc(emptyHint)}</p></div></section>`;
  const body=`<div class="stv-viewport" data-stv-viewport tabindex="0"><div class="stv-world" data-stv-world style="transform:translate(${pan.x}px,${pan.y}px) scale(${zoom});transform-origin:0 0">${canvasHtml}</div></div>`;
  return `<div class="skill-tree stv${fullscreen?' stv-fullscreen':''}" data-skill-tree data-stv-id="${esc(id)}" data-stv-layout="graph" data-stv-node-count="${all.length}" data-stv-zoom="${zoom}" data-stv-pan-x="${pan.x}" data-stv-pan-y="${pan.y}" data-stv-fullscreen="${fullscreen?'1':'0'}" data-stv-selected="${esc(selected)}" data-stv-empty="${esc(emptyHint)}" data-stv-tier-label="${esc(ui.tier||'Tier')}" data-stv-level-label="${esc(ui.level||'Level')}"${cfg.rootAttrs?' '+cfg.rootAttrs:''}><div class="stv-shell">${header}<div class="stv-controls">${toolbar}</div>${cfg.noticeHtml||''}${detail}${body}${cfg.footerHtml||''}</div></div>`;
}
const stvStates=new WeakMap();
 function stvFindNode(root,id){
  if(!root||!id)return null;
  const nodes=root.querySelectorAll('.stv-node');
  for(const n of nodes)if(n.dataset.node===String(id))return n;
  return null;
 }
 function stvDetailHtml(root,id){
  const esc=stvEsc,node=stvFindNode(root,id);
  if(!node)return `<p class="stv-detail-empty">${esc(root&&root.dataset.stvEmpty||'')}</p>`;
  const branch=node.dataset.branch||'';
  let head=null;
  if(root)for(const h of root.querySelectorAll('.stv-branch-head')){if(h.dataset.branch===branch){head=h;break;}}
  const branchName=head&&head.querySelector('h4')?head.querySelector('h4').textContent:branch;
  const nameEl=node.querySelector('.stv-node-top strong');
  const descEl=node.querySelector('.stv-node-desc');
  const name=nameEl?nameEl.textContent:(node.dataset.node||'');
  const desc=descEl?descEl.textContent:'';
  const color=node.style.getPropertyValue('--stv-c')||'#a9a0ff';
  const tier=node.dataset.tier||'1';
  const tierLabel=root&&root.dataset.stvTierLabel||'Tier';
  const lv=node.dataset.level||'0',max=node.dataset.max||'1';
  const level=node.dataset.detailLevel||((root&&root.dataset.stvLevelLabel||'Level')+' '+lv+'/'+max);
  const status=node.dataset.detailStatus||'';
  const buyLabel=node.dataset.buyLabel||'';
  const buyDisabled=node.dataset.buyDisabled==='1';
  return `<div class="stv-detail-head"><span class="stv-detail-dot" style="background:${esc(color)}" aria-hidden="true"></span><strong class="stv-detail-name">${esc(name)}</strong><span class="stv-detail-meta">${esc(branchName)} · ${esc(tierLabel)} ${esc(tier)}</span><span class="stv-detail-level">${esc(level)}</span></div><p class="stv-detail-desc">${esc(desc)}</p><div class="stv-detail-foot"><span class="stv-detail-status">${esc(status)}</span><button type="button" class="stv-btn stv-detail-buy" data-stv-buy="${esc(id)}"${buyDisabled?' disabled':''}>${esc(buyLabel)}</button></div>`;
 }
 function stvSelect(root,id,emit){
  if(!root)return false;
  const wanted=id?String(id):'';
  const nodes=root.querySelectorAll('.stv-node');
  let target=null;
  for(const n of nodes){
   const on=!!wanted&&n.dataset.node===wanted;
   n.classList.toggle('is-selected',on);
   n.setAttribute('aria-pressed',on?'true':'false');
   if(on)target=n;
  }
  const sel=target?wanted:'';
  root.dataset.stvSelected=sel;
  const body=root.querySelector('[data-stv-detail-body]');
  if(body)body.innerHTML=stvDetailHtml(root,sel);
  if(emit&&typeof root.__stvOnSelect==='function')root.__stvOnSelect(sel);
  return !!target;
 }
 function stvApply(root,state){
  const world=root.querySelector('[data-stv-world]');if(!world)return;
  world.style.transform=`translate(${state.x}px,${state.y}px) scale(${state.zoom})`;
  root.dataset.stvZoom=String(state.zoom);root.dataset.stvPanX=String(state.x);root.dataset.stvPanY=String(state.y);
  const label=root.querySelector('[data-stv-zoom-label]');if(label)label.textContent=Math.round(state.zoom*100)+'%';
 }
 function stvEmit(root){const s=stvStates.get(root);if(s&&typeof root.__stvChange==='function')root.__stvChange({zoom:s.zoom,panX:s.x,panY:s.y});}
 function stvEnhance(root,opts){
  if(!root)return;
  if(root.__stvBound){
   if(opts&&typeof opts.onViewChange==='function')root.__stvChange=opts.onViewChange;
   if(opts&&typeof opts.onSelect==='function')root.__stvOnSelect=opts.onSelect;
   stvSelect(root,root.dataset.stvSelected||'',false);
   return;
  }
  root.__stvBound=true;root.__stvChange=opts&&opts.onViewChange;root.__stvOnSelect=opts&&opts.onSelect;
  root.addEventListener('click',event=>{
   const node=event.target&&event.target.closest?event.target.closest('.stv-node'):null;
   if(node&&root.contains(node))stvSelect(root,node.dataset.node,true);
  });
  stvSelect(root,root.dataset.stvSelected||'',false);
  const initial={zoom:Number(root.dataset.stvZoom)||STV_DEFAULT_ZOOM,x:Number(root.dataset.stvPanX)||0,y:Number(root.dataset.stvPanY)||0};
  stvStates.set(root,initial);
  const vp=root.querySelector('[data-stv-viewport]');if(!vp){stvApply(root,initial);return;}
  vp.addEventListener('wheel',event=>{
   event.preventDefault();const s=stvStates.get(root),factor=event.deltaY<0?1.12:0.89,rect=vp.getBoundingClientRect();
   const cx=(event.clientX-rect.left-s.x)/s.zoom,cy=(event.clientY-rect.top-s.y)/s.zoom;
   s.zoom=stvClamp(s.zoom*factor);s.x=(event.clientX-rect.left)-cx*s.zoom;s.y=(event.clientY-rect.top)-cy*s.zoom;
   stvApply(root,s);stvEmit(root);
  },{passive:false});
  let drag=null,suppress=false;
  vp.addEventListener('pointerdown',event=>{
   if(event.button!==undefined&&event.button!==0)return;
   if(event.target&&event.target.closest&&event.target.closest('button,a'))return;
   const s=stvStates.get(root);
   drag={id:event.pointerId,sx:event.clientX,sy:event.clientY,x:s.x,y:s.y,moved:false};
   vp.classList.add('stv-dragging');try{vp.setPointerCapture(event.pointerId);}catch(_){}
  });
  vp.addEventListener('pointermove',event=>{
   if(!drag||drag.id!==event.pointerId)return;
   const dx=event.clientX-drag.sx,dy=event.clientY-drag.sy;
   if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;
   if(!drag.moved)return;event.preventDefault();
   const s=stvStates.get(root);s.x=drag.x+dx;s.y=drag.y+dy;stvApply(root,s);stvEmit(root);
  });
  const endDrag=event=>{
   if(!drag||(event&&drag.id!==undefined&&event.pointerId!==undefined&&drag.id!==event.pointerId))return;
   if(drag.moved){suppress=true;setTimeout(()=>{suppress=false;},60);}
   drag=null;vp.classList.remove('stv-dragging');
  };
  vp.addEventListener('pointerup',endDrag);vp.addEventListener('pointercancel',endDrag);
  vp.addEventListener('click',event=>{if(suppress){event.preventDefault();event.stopPropagation();suppress=false;}},true);
  let pinch=null;
  vp.addEventListener('touchstart',event=>{
   if(event.touches.length!==2)return;
   const a=event.touches[0],b=event.touches[1],s=stvStates.get(root);
   pinch={dist:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1,zoom:s.zoom};
  },{passive:true});
  vp.addEventListener('touchmove',event=>{
   if(!pinch||event.touches.length!==2)return;event.preventDefault();
   const a=event.touches[0],b=event.touches[1],d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
   const s=stvStates.get(root);s.zoom=stvClamp(pinch.zoom*(d/pinch.dist));stvApply(root,s);stvEmit(root);
  },{passive:false});
  vp.addEventListener('touchend',()=>{pinch=null;});
  stvApply(root,initial);
 }
 function stvAction(root,action){
  if(!root)return false;
  const s=stvStates.get(root)||{zoom:Number(root.dataset.stvZoom)||STV_DEFAULT_ZOOM,x:Number(root.dataset.stvPanX)||0,y:Number(root.dataset.stvPanY)||0};
  if(action==='zoom-in')s.zoom=stvClamp(s.zoom*1.15);
  else if(action==='zoom-out')s.zoom=stvClamp(s.zoom/1.15);
  else if(action==='zoom-reset'){s.zoom=STV_DEFAULT_ZOOM;s.x=0;s.y=0;}
  else return false;
  stvStates.set(root,s);stvApply(root,s);stvEmit(root);return true;
 }
 function stvSetView(root,view){
  if(!root)return false;
  const s=stvStates.get(root)||{zoom:Number(root.dataset.stvZoom)||STV_DEFAULT_ZOOM,x:Number(root.dataset.stvPanX)||0,y:Number(root.dataset.stvPanY)||0};
  if(view&&Number.isFinite(view.zoom))s.zoom=stvClamp(view.zoom);
  if(view&&Number.isFinite(view.panX))s.x=view.panX;
  if(view&&Number.isFinite(view.panY))s.y=view.panY;
  stvStates.set(root,s);stvApply(root,s);stvEmit(root);return true;
 }
 const STV=Object.freeze({VERSION:1,LAYOUT:'graph',DEFAULT_ZOOM:STV_DEFAULT_ZOOM,render:stvRender,enhance:stvEnhance,action:stvAction,setView:stvSetView,clamp:stvClamp});

 return Object.freeze({KEY,MIN_LEVEL,MAX_LEVEL,projects,upgradeProjects:NEW,durationMs,read,preserves,command,observeClock,view,transition,SkillTree:ST,SkillTreeView:STV});
});
;

/* ==== bankroll-pricing.js ==== */
/* Shop offer annotations and exact fictional Bank arithmetic. No storage or native RNG. */
(function(root,factory){'use strict';const node=typeof module==='object'&&module.exports,api=factory(node?require('./bankroll.js'):root.BOBankroll);if(node)module.exports=api;else root.BOBankrollPricing=api;})(typeof globalThis!=='undefined'?globalThis:this,function(BR){'use strict';
 const KEY='bankrollOffer',TIERS=Object.freeze([10,25,40,60,90]),RANGE=2**32;
 const HIT=Object.freeze([0,15,10,6,6,5]),FAKE=Object.freeze([0,20,10,0,0,0]);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const plain=o=>o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
 const centsOK=n=>Number.isSafeInteger(n)&&!Object.is(n,-0)&&n>=0;
 const check=(ok,reason)=>{if(!ok)throw new TypeError('Bankroll: '+reason+'. No payment was made.');};
 const field=(o,k)=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&own(d,'value')?d:null;};
 function level(profile){
  try{return BR&&plain(profile)&&field(profile,'bankroll')?BR.view(profile,0).levels.discounts:0;}
  catch(_){return 0;}
 }
 function enabled(profile){return level(profile)>0;}
 function valid(value){
  if(!plain(value)||Reflect.ownKeys(value).length!==2||field(value,'version')?.value!==1)return false;
  const n=field(value,'outcome')?.value;return TIERS.includes(n)||n==='none'||n==='fake399'||n==='fake90';
 }
 function draw(crypto,n){
  check(typeof crypto?.getRandomValues==='function','independent shop entropy is unavailable');
  const u=new Uint32Array(1),limit=RANGE-RANGE%n;
  // A bounded failure leaves the entire shop action uncommitted, not biased.
  for(let i=0;i<128;i++){crypto.getRandomValues(u);if(u[0]<limit)return u[0]%n;}
  check(false,'independent shop entropy failed');
 }
 function realPercent(offer){
  if(!valid(offer))return null;
  const value=field(offer,'outcome').value;return TIERS.includes(value)?value:null;
 }
 function roll(crypto,authenticCents,tier=1){
  check(centsOK(authenticCents)&&authenticCents>0,'not a paid offer');
  check(Number.isInteger(tier)&&tier>=1&&tier<=5,'invalid completed Discount level');
  const outcome=draw(crypto,HIT[tier])!==0?'none':FAKE[tier]&&draw(crypto,FAKE[tier])===0?
   (authenticCents===600?'fake399':'fake90'):TIERS[draw(crypto,tier===5?4:TIERS.length)];
  return {version:1,outcome};
 }
 // ---- Black Friday Deals: a second, independent mark on the same offers ----
 const rules=()=>typeof module==='object'&&module.exports?require('./bankroll-stage2.js'):globalThis.BOBankrollStage2;
 function dealsLevel(profile){
  try{return BR&&plain(profile)&&field(profile,'bankroll')?BR.view(profile,0).levels.deals:0;}
  catch(_){return 0;}
 }
 const exactly=(o,keys)=>plain(o)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>field(o,k));
 function validDeal(d){
  return exactly(d,['version','level','hits'])&&d.version===1&&Array.isArray(d.hits)&&Object.getPrototypeOf(d.hits)===Array.prototype&&Reflect.ownKeys(d.hits).length===d.hits.length+1&&rules().dealPossible(d.level,d.hits);
 }
 function rollDeal(crypto,level){const hits=rules().dealRolls(level,n=>draw(crypto,n));return hits.length?{version:1,level,hits:hits.slice()}:null;}
 // One rounding for all of its percentages together: $8 -> $4 -> $2.40.
 function dealCents(cents,d){
  check(centsOK(cents)&&validDeal(d),'invalid Black Friday offer');
  const off=rules().dealPercents(d.level,d.hits);return rounded(cents,off.reduce((n,p)=>n*(100-p),1),100**off.length);
 }
 function validBuyTwo(d){return exactly(d,['version','level','paid','used'])&&d.version===1&&Number.isInteger(d.level)&&d.level>=1&&d.level<=5&&rules().BLACK_FRIDAY.perLevel[d.level].buyTwo>0&&[0,1,2].includes(d.paid)&&typeof d.used==='boolean'&&(!d.used||d.paid===2);}
 function rollBuyTwo(crypto,level){return rules().buyTwoRoll(level,n=>draw(crypto,n))?{version:1,level,paid:0,used:false}:null;}
 // Round exactly once, to the nearest cent; positive ties move up.
 function rounded(cents,num,den){const d=BigInt(den);return Number((2n*BigInt(cents)*BigInt(num)+d)/(2n*d));}
 function quote(authenticCents,offer){
  check(centsOK(authenticCents)&&valid(offer),'invalid offer cents or outcome');
  if(!authenticCents||offer.outcome==='none')return {cents:authenticCents,referenceCents:null};
  if(offer.outcome==='fake399')return {cents:rounded(authenticCents,399,600),referenceCents:authenticCents};
  if(offer.outcome==='fake90'){
   check(centsOK(2*authenticCents),'price reference exceeds exact cents');
   return {cents:rounded(authenticCents,1,5),referenceCents:2*authenticCents};
  }
  return {cents:rounded(authenticCents,100-offer.outcome,100),referenceCents:authenticCents};
 }
 function decimal(value){
  const [base,exp]=String(value).split('e'),[whole,fraction='']=base.split('.');
  const scale=fraction.length-Number(exp??0),units=BigInt(whole+fraction);
  return scale<0?{units:units*10n**BigInt(-scale),scale:0}:{units,scale};
 }
 const at=(d,scale)=>d.units*10n**BigInt(scale-d.scale);
 function debit(bank,cents){
  check(Number.isFinite(bank)&&centsOK(cents),'invalid Bank balance or purchase cents');
  if(cents===0)return bank;
  // Work from the shortest round-trip decimal used by JSON, including any
  // legacy sub-cent remainder. Never normalize the entire Bank to cents.
  const a=decimal(bank),scale=Math.max(2,a.scale),intended=at(a,scale)-at({units:BigInt(cents),scale:2},scale);
  const result=Number(`${intended}e-${scale}`);
  check(Number.isFinite(result)&&result<bank,'exact Bank debit exceeds balance precision');
  const b=decimal(result),common=Math.max(scale,b.scale);
  check(at(b,common)===at({units:intended,scale},common),'exact Bank debit exceeds balance precision');
  return result;
 }
 return Object.freeze({KEY,enabled,level,valid,realPercent,roll,quote,debit,dealsLevel,validDeal,rollDeal,dealCents,validBuyTwo,rollBuyTwo});
});
;

/* ==== mario-kart-policy-v1.js ==== */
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
;

/* ==== engine.js ==== */
(function(){const yanmaNativeEngine=globalThis.BOYanmaAnorithNative.claimEngine();
/* Balatro Online rules engine. Original code; no DOM, network or assets. */
(function (root, factory) {
  'use strict';
  var BO = factory(typeof module === 'object' && module.exports ? require('./potions.js') : root && root.BOPotions, typeof module === 'object' && module.exports ? require('./run-wallet.js') : root && root.BORunWallet, typeof module === 'object' && module.exports ? require('./frenzy.js') : root && root.BOFrenzy, typeof module === 'object' && module.exports ? require('./passive-money.js') : root && root.BOPassiveMoney, typeof module === 'object' && module.exports ? require('./food-effects.js') : root && root.BOFoods, typeof module === 'object' && module.exports ? require('./tutorial-native-policy.js') : root && root.BOTutorialNativePolicy, typeof module === 'object' && module.exports ? require('./bankroll-pricing.js') : root && root.BOBankrollPricing);
  if (typeof module === 'object' && module.exports) module.exports = BO;
  if (root) root.BO = BO;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Potions, Wallet, Frenzy, PassiveMoney, Foods, TutorialPolicy, BankrollPricing) {
  'use strict';
  const Kart=typeof module==='object'&&module.exports?require('./mario-kart-policy-v1.js'):globalThis.BOMarioKart;
  const KART_JOKER='mario_kart_world';
  // Krill Deck (v19-27·t): locked 4-card hand; every created/acquired card,
  // Joker and consumable is independently 10% likely to be Negative, from seed.
  const KRILL_NEGATIVE_RATE=0.10;
  const KRILL_LOCK_IGNORES_NEGATIVES=true; // false: base 4 + 1 per Negative playing card

  // Optional main-game skill tree effects (v19-64). The profile field is
  // additive and validated by BOBankroll.SkillTree; absent profiles give zero.
  // Active rented pet ability (v19-70). It is merged on a COPY of fxFor's
  // result, so callers inherit it without mutating the skill-tree model or
  // letting the tree UI totals count a rented pet. Fail closed on missing
  // profile, stopped/closed rental or unknown pet.
  function petAbilityFx(rental){
    try{
      var pets=typeof globalThis!=='undefined'&&globalThis.BOProgress?globalThis.BOProgress.Pets:null;
      if(!pets&&typeof module==='object'&&module.exports&&typeof require==='function')pets=require('./progression').Pets;
      return pets&&typeof pets.abilityFx==='function'?pets.abilityFx(rental):null;
    }catch(_){return null;}
  }
  function skillFx(s,sourceProfile){
    try{
      var model=globalThis.BOBankrollSkillTree||(globalThis.BOBankroll&&globalThis.BOBankroll.SkillTree);
      if(!model)return null;
      var profile=null;
      if(sourceProfile&&typeof sourceProfile==='object'&&Object.prototype.hasOwnProperty.call(sourceProfile,'bankrollSkillTree'))profile=sourceProfile;
      else if(s&&typeof s==='object'&&Object.prototype.hasOwnProperty.call(s,'bankrollSkillTree'))profile=s;
      else if(typeof globalThis.BOApp==='object'&&globalThis.BOApp&&typeof globalThis.BOApp.getProfile==='function')profile=globalThis.BOApp.getProfile();
      if(!profile)return null;
      var fx=model.fxFor(profile.bankrollSkillTree);
      var bonus=petAbilityFx(profile.petRental);
      if(!bonus||!fx||typeof fx!=='object')return fx;
      var out={};
      for(var k in fx)if(Object.prototype.hasOwnProperty.call(fx,k))out[k]=fx[k];
      for(var e in bonus)if(Object.prototype.hasOwnProperty.call(bonus,e))out[e]=(Number(out[e])||0)+Number(bonus[e]||0);
      return out;
    }catch(_){return null;}
  }
  const SAGA_A=[
    ['goomba','Goomba','common',10,'+2 Mult.'],
    ['dry_bones','Dry Bones','uncommon',20,'+2 hand size. −10 Chips (minimum 0).'],
    ['nabbit','Nabbit','common',1,'At Blind start, 1 in 3 to steal one of your consumables, one deck card (never your last), or $1 / 2 race coins. Then gain $3 / 6 race coins.'],
    ['piranha_plant','Piranha Plant','common',20,'×1.66 Mult with an active Stingby, Wiggler, Para-BiddyBud, Beetle Joker, Mantis, Mothim or Venipede Joker.'],
    ['sidestepper','Sidestepper','uncommon',16,'Gain +4 Chips and +4 Mult whenever a played hand contains Two Pair. Starts at +0 Chips and +0 Mult.'],
    ['cheep_cheep','Cheep Cheep','common',100,'Splash: all played cards can score. +50 Chips. Fish Bone takes priority.'],
    ['stingby','Stingby','common',200,'1 in 10 to collect Honey per scoring trigger, including retriggers. Sell each Honey for $1.50 or 3 live race coins.'],
    ['snowman','Snowman','common',20,'+100 Chips while an active Penguin is in your Joker tray.'],
    ['fish_bone','Fish Bone','uncommon',25,'Only the leftmost half of played cards score, rounded up. All still count for the poker hand. +20 Chips and ×0.99 Mult.'],
    ['dolphin','Dolphin','rare',100,'Splash (Fish Bone takes priority). +10 Chips each time a card scores. Play and discard 1 extra card (max 7; does not stack). 1 in 5 to level up the hand before scoring.']
  ];
  const SAGA_B=[
    ['wiggler','Wiggler','rare',50,'Play limit at least 6; no extra discard slots. On a legal 6-card play, each card has a 1 in 3 chance to join a chain of adjacent successes. 5 in a row scores the original scorers once more after normal card triggers. Linked cards together in hand select as a group.'],
    ['penguin','Penguin','uncommon',60,'On each card’s first score in a hand: 1 in 5 to make Ice, 1 in 4 to pack Ice, 1 in 3 to freeze Packed Ice. Get +5 / +10 / +30 Chips per score. Held Frozen gives ×1.10 Mult. Ice only locks manual movement. Each active Snowman adds +100 Chips with a Penguin.'],
    ['pokey','Pokey','rare',50,'1 in 4 to make a card Thorny on its first score in a hand. After scoring, it destroys the immediate played card on each side, once per hand. Thorny stays on the card.'],
    ['coin_coffer','Coin Coffer','rare',135,'After a legal live race play or discard: 1 in 3 for a theft window. Take 2 race coins, then separate 1 in 3 for 6 more and 1 in 5 for 10 more, limited by your purse. These odds are fixed. Adds coins taken to this Joker’s sell value.'],
    ['cataquack','Cataquack','uncommon',25,'Gain +5 Mult this run when exactly three different cards score in order with Lucky, Gold and Mult enhancements. Gold Seal does not count. Starts at +0 Mult.'],
    ['swoop','Swoop','uncommon',50,'At cashout, take up to $1 (2 coins’ worth) of sell value from each other owned Joker, including reserve, and add it to this Joker’s sell value.']
  ];
  const SAGA_IDS=new Set(SAGA_A.concat(SAGA_B).map(j=>j[0])),KART_SALE_IDS=new Set(['koopa_troopa_joker','para_biddybud',...SAGA_IDS]);
  const SAGA_INSECTS=new Set(['stingby','wiggler','para_biddybud','beetle_joker','mantis','mothim','venipede_joker']);
  const SAGA_HONEY_MAX=Math.floor(Number.MAX_SAFE_INTEGER/150),SAGA_STEP_MAX=Math.floor(Number.MAX_SAFE_INTEGER/5);
  // The absent-model fallback only keeps historical vanilla UMD consumers valid.
  // Potion actions require BOPotions, loaded before this engine in the browser.
  var NO_POTIONS={potionId:null,xpMultiplier:1,luckMultiplier:1,cardMult:0,cardChips:0,roundMoney:0,interestDivisor:5,baseCritChance:0,knowledgeXpPerSecond:null,cooldownMultiplier:1,daylightMult:0,planetBonusLevels:0,allSuits:false,bossDisableChance:0,handSizeBonus:0,xpCostMultiplier:1,gamingHP:null,scoringDurationMultiplier:1};
  // Event authority is transient host context, NEVER a run/Joker field. A copied
  // atomic draft inherits it privately; nested scopes restore their exact parent.
  var pokerContexts=new WeakMap();
  // Practice authority is private, synchronous and never serialised or exported.
  var practiceRuns=new WeakSet();
  function isLabMarked(value) {return !!value&&typeof value==='object'&&(value.practiceOnly===true||value.kind==='combo-lab-result'||value.kind==='combo-lab-spec');}
  var SUIT_EVOLUTIONS={
    gluttonous_joker:{key:'clubs',suit:'C',name:'Gluttonous Joker',suitName:'Clubs',effect:'First scoring Club retriggers'},
    lusty_joker:{key:'hearts',suit:'H',name:'Lusty Joker',suitName:'Hearts',effect:'First scoring Heart gives ×1.5 Mult'},
    greedy_joker:{key:'diamonds',suit:'D',name:'Greedy Joker',suitName:'Diamonds',effect:'First scoring Diamond gives +$2 Bank'},
    wrathful_joker:{key:'spades',suit:'S',name:'Wrathful Joker',suitName:'Spades',effect:'First scoring Spade gives +30 Chips'}
  };
  function suitEvolution(j) {return j&&Object.prototype.hasOwnProperty.call(SUIT_EVOLUTIONS,j.id)?SUIT_EVOLUTIONS[j.id]:null;}
  function validateJokerEvolution(j) {
    if(!j||typeof j!=='object')return false;
    if(!Object.prototype.hasOwnProperty.call(j,'evolution'))return true;
    var d=Object.getOwnPropertyDescriptor(j,'evolution'),v=d&&d.value,meta=suitEvolution(j);
    return !!d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value')&&!!meta&&dataFields(v,['version',meta.key])&&v.version===1&&Number.isSafeInteger(v[meta.key])&&v[meta.key]>=0&&v[meta.key]<=50;
  }
  function validateRunEvolution(s) {return !!s&&typeof s==='object'&&['jokers','jokerReserve','consumables'].every(function(k){return s[k]===undefined||Array.isArray(s[k])&&s[k].every(validateJokerEvolution);})&&[s.shop?s.shop.items:undefined,s.pack?s.pack.options:undefined].every(function(list){return list===undefined||Array.isArray(list)&&list.every(validateJokerEvolution);});}
  function evolutionInfo(j) {
    check(validateJokerEvolution(j),'Joker evolution needs attention. No run was changed.');
    var meta=suitEvolution(j);if(!meta)return null;
    var n=j.evolution?j.evolution[meta.key]:0,info={};info[meta.key]=n;info.goal=50;info.evolved=n===50;return info;
  }
  // Mode RUNs use explicit versions. Nested ledgers stay independent. The mode
  // marker is a deny gate, never authority, and may not mask unsupported data.
  function modeField(o,k) {var d=Object.getOwnPropertyDescriptor(o,k);return !!d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value');}
  function modeArray(a,max) {if(!Array.isArray(a)||Object.getPrototypeOf(a)!==Array.prototype||a.length>max||Reflect.ownKeys(a).length!==a.length+1)return false;for(var i=0;i<a.length;i++)if(!modeField(a,String(i)))return false;return true;}
  function validSagaXpReceipt(e){
    if(!e)return true;
    const dolphin='dolphin' in Object(e),six='sagaSix' in Object(e);
    if(dolphin)return !six&&modeField(e,'dolphin')&&e.dolphin===true&&e.kind==='hand-play'&&e.cards===7&&e.baseXp===7;
    if(six)return modeField(e,'sagaSix')&&e.sagaSix===true&&e.kind==='hand-play'&&e.cards===6&&e.baseXp===6;
    return e.kind!=='hand-play'||e.cards!==7;
  }
  function validStakeXpReceipt(event) {return validSagaXpReceipt(event)&&(!event||!Object.prototype.hasOwnProperty.call(event,'stakeXp10')||modeField(event,'stakeXp10')&&Number.isInteger(event.stakeXp10)&&event.stakeXp10>=stakes[0].xpTenths&&event.stakeXp10<=stakes[stakes.length-1].xpTenths);}
  function isBossRush(s) {return !!s&&s.version===2&&s.runMode&&s.runMode.id==='boss-rush';}
  function kartControllers(s) {
    var found=[];
    for(var key of ['jokers','jokerReserve']){
      var d=Object.getOwnPropertyDescriptor(s,key),rows=d?.value;
      if(Array.isArray(rows))for(var j of rows)if(j&&modeField(j,'id')&&j.id===KART_JOKER)found.push(j);
    }
    return found;
  }
  function hasKartMarker(s){return !!s&&typeof s==='object'&&('kart' in s||'kartFinish' in s||s.version===3||kartControllers(s).length>0);}
  function isKartRun(s){return !!Kart&&s?.version===Kart.RUN_VERSION&&modeField(s,'kart');}
  function kartOpen(s){return isKartRun(s)&&(s.kart.stage==='grid'||Kart.isLive(s.kart));}
  function kartLive(s){return isKartRun(s)&&Kart.isLive(s.kart);}
  function kartGrid(s){return isKartRun(s)&&s.kart.stage==='grid';}
  function validKartFinish(s){
    var k=s.kart,b=s.kartFinish,present='kartFinish' in s;
    if(s.phase==='lost'||s.abandoned===true)return !present;
    if(!present)return k.stage!=='finished';
    if(!modeField(s,'kartFinish')||!modeField(s,'seed')||typeof s.seed!=='string'||!dataFields(b,['version','runId','seed','place','lap','round'])||b.version!==Kart.VERSION||b.runId!==s._uiId||b.seed!==s.seed||!Number.isInteger(b.place)||b.place<1||b.place>24||!Number.isSafeInteger(b.lap)||b.lap!==8&&b.lap<19||!Number.isSafeInteger(b.round)||b.round<1||b.round>s.round)return false;
    if(k.stage!=='finished')return s.endless===true&&s.phase!=='won'&&(!k.lastLapRound||b.round<k.lastLapRound);
    return b.place===k.place&&b.lap===k.winAnte&&b.round===k.lastLapRound&&(s.phase==='won'?s.ante===b.lap&&s.round===b.round&&s.blindIndex===2:s.endless===true);
  }
  function kartFinishBonus(s){
    if(!isKartRun(s)||!s.kartFinish||!validKartFinish(s))return null;
    var b=s.kartFinish;return {place:b.place,lap:b.lap,round:b.round,mult:Kart.mult(b.place),luck:Kart.luck(b.place)};
  }
  function kartModifierPlace(s){return kartLive(s)?s.kart.place:kartOpen(s)?null:kartFinishBonus(s)?.place??null;}
  function kartLuckFactor(s){var place=kartModifierPlace(s);return place===null?1:Kart.luck(place);}
  function kartSpeedSource(s){
    return kartLive(s)?Kart.speedWitness(s.kart.coins,s.kart.paraAtGo):null;
  }
  function raceCash(s){return kartOpen(s)?s.kart.coins/2:s.money;}
  function lapVoucherBlocked(s,id){return (kartOpen(s)||isBossRush(s))&&(id==='hieroglyph'||id==='petroglyph');}
  function validKartPayout(s){
    const p=s.payout;
    if(!modeField(s,'payout')||!p||!modeField(p,'lines')||!modeField(p,'total')||!modeArray(p.lines,20000)||!Number.isSafeInteger(p.total))return false;
    let total=0,hands=0,handLines=0;
    for(const l of p.lines){
      if(!dataFields(l,['label','amount'])||typeof l.label!=='string'||l.label==='Interest'||!Number.isSafeInteger(l.amount)||l.amount<0&&(l.label!=='Level 10 deal'||l.amount!==-3))return false;
      total+=l.amount;
      if(l.label==='Remaining hands'){handLines++;hands+=l.amount;}
    }
    return total===p.total&&handLines<=1&&Number.isSafeInteger(s.hands)&&s.hands>=0&&hands===s.hands*2;
  }
  function validKartMode(s) {
    if(!isKartRun(s)||!['phase','ante','blindIndex','round','endless','money','jokers','_uiId'].every(k=>modeField(s,k))||!Kart.validState(s.kart)||!modeArray(s.jokers,10000)||('jokerReserve' in s&&(!modeField(s,'jokerReserve')||!modeArray(s.jokerReserve,10000))))return false;
    if(isLabMarked(s)||isTutorialRun(s)||typeof s._uiId!=='string'||!s._uiId.trim()||!Number.isSafeInteger(s.ante)||s.ante<0||!Number.isSafeInteger(s.round)||s.round<0||![0,1,2].includes(s.blindIndex)||typeof s.endless!=='boolean'||!Number.isFinite(s.money)||!['select','play','cashout','shop','pack','won','lost'].includes(s.phase))return false;
    if(['challenge','challengeId','challengeMode','dailyChallenge','_challenge'].some(k=>k in s)||!(!Array.isArray(s.progressEvents)||s.progressEvents.every(validStakeXpReceipt)))return false;
    const k=s.kart,controllers=kartControllers(s),uids=new Set();
    for(const j of ownedJokerRows(s)){
      if(!j||!modeField(j,'id')||!modeField(j,'uid')||typeof j.id!=='string'||typeof j.uid!=='string'||!j.uid||uids.has(j.uid))return false;
      uids.add(j.uid);
    }
    if(k.lastLapRound>s.round||!validKartFinish(s))return false;
    if(!kartOpen(s))return !('runMode' in s)&&!controllers.length;
    if(!modeField(s,'runMode')||!dataFields(s.runMode,['version','id'])||s.runMode.version!==Kart.VERSION||s.runMode.id!==Kart.ID||s.money!==k.bank||controllers.length!==1)return false;
    const j=controllers[0];
    if(!modeField(j,'uid')||j.uid!==k.controller||['eternal','perishable','perishTally','permanentDisabled','rental','remove'].some(field=>field in j))return false;
    if(s.ante<k.entryAnte||s.ante>k.winAnte||s.endless!==(k.entryAnte>=9)||!['select','play','cashout','shop','pack'].includes(s.phase)||interestOwn(s.payout,'bankrollInterest')||interestOwn(s.payout,'rankInterest'))return false;
    if(k.stage==='grid')return s.ante===k.entryAnte&&['shop','select','pack'].includes(s.phase);
    if(k.laps!==s.ante-k.entryAnte||(s.phase==='play')!==(k.splitMs!==null))return false;
    if(s.phase==='cashout'&&!validKartPayout(s))return false;
    return (k.stage==='flagged')===(s.phase==='cashout'&&s.blindIndex===2&&s.ante===k.winAnte);
  }
  function validateRunMode(s) {
    try{
      if(!s||typeof s!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(s))||!modeField(s,'version'))return false;
      if(s.version===3)return validKartMode(s);
      if(hasKartMarker(s))return false;
      if(s.version===1)return !('runMode' in s)&&(!('phase' in s)||modeField(s,'phase')&&s.phase!=='boss-rush-won')&&(!Array.isArray(s.progressEvents)||s.progressEvents.every(validStakeXpReceipt));
      if(s.version!==2||!['runMode','frenzy','ante','blindIndex','round','phase','bossId','endless','progressionEnabled','playerLevel','progressEvents','progressSeq','vouchers'].every(function(k){return modeField(s,k);}))return false;
      var m=s.runMode;if(!dataFields(m,['version','id','cleared','history'])||m.version!==1||m.id!=='boss-rush'||!Number.isSafeInteger(m.cleared)||m.cleared<0||m.cleared>5||!modeArray(m.history,5)||m.history.length!==m.cleared)return false;
      if(!Frenzy||!Frenzy.validate(s.frenzy)||s.endless!==false||s.blindIndex!==2||s.progressionEnabled!==true||!Number.isInteger(s.playerLevel)||s.playerLevel<1||s.playerLevel>100||['challenge','challengeId','challengeMode','dailyChallenge','_challenge'].some(function(k){return k in s;}))return false;
      var seen={};for(var i=0;i<m.history.length;i++){var id=m.history[i],b=typeof id==='string'&&Object.prototype.hasOwnProperty.call(bossById,id)?bossById[id]:null;if(!b||b.minAnte===8||b.minAnte>i+1||seen[id])return false;seen[id]=true;}
      var current=typeof s.bossId==='string'&&Object.prototype.hasOwnProperty.call(bossById,s.bossId)?bossById[s.bossId]:null;if(!current||current.minAnte===8||current.minAnte>s.ante)return false;
      if(s.phase==='boss-rush-won'){if(m.cleared!==5||s.ante!==5||s.round!==5||s.bossId!==m.history[4])return false;}
      else{if(m.cleared>=5||s.ante!==m.cleared+1||seen[s.bossId]||['select','play','cashout','shop','pack','lost'].indexOf(s.phase)<0)return false;var playing=s.phase==='play'||s.phase==='cashout';if(s.phase==='lost'){if(s.round!==m.cleared&&s.round!==m.cleared+1)return false;}else if(s.round!==m.cleared+(playing?1:0))return false;}
      if(!s.vouchers||typeof s.vouchers!=='object'||Array.isArray(s.vouchers))return false;for(var vi=0;vi<2;vi++){var key=['hieroglyph','petroglyph'][vi];if(key in s.vouchers)return false;}
      if(!modeArray(s.progressEvents,20000)||!Number.isSafeInteger(s.progressSeq)||s.progressSeq!==s.progressEvents.length)return false;
       for(var ei=0;ei<s.progressEvents.length;ei++){var e=s.progressEvents[ei],allowed=['seq','kind','baseXp','cards','potionXpMultiplier','pokerXpMultiplier','jokerXpMultiplier','stakeXp10','dolphin','sagaSix','deckXpMultiplier','modeXpMultiplier'];if(!e||typeof e!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(e))||!['seq','kind','baseXp','cards'].every(function(k){return modeField(e,k);})||!Reflect.ownKeys(e).every(function(k){return allowed.indexOf(k)>=0&&modeField(e,k);})||e.seq!==ei+1||e.kind!=='hand-play'||!Number.isInteger(e.cards)||e.cards<1||e.cards>(e.dolphin===true?7:s.playerLevel>=35||e.sagaSix===true?6:5)||e.baseXp!==e.cards)return false;if(!validStakeXpReceipt(e))return false;for(var mi=4;mi<7;mi++){var mk=allowed[mi];if(mk in e&&(!Number.isFinite(e[mk])||e[mk]<=0))return false;}if('deckXpMultiplier' in e&&e.deckXpMultiplier!==3)return false;if('modeXpMultiplier' in e&&e.modeXpMultiplier!==1.5)return false;}
      return true;
    }catch(_){return false;}
  }
  // Diagnostic only: the name of the first failing sub-check (never save data).
  var lastRunVersionFailure='';
  function validateRunVersion(s) {
    lastRunVersionFailure='';
    function fail(name){lastRunVersionFailure=name;return false;}
    try{
      if('krillNegativeSeq' in s&&(!modeField(s,'krillNegativeSeq')||s.deckId!=='krill'||!Number.isSafeInteger(s.krillNegativeSeq)||s.krillNegativeSeq<0))return fail('krillNegativeSeq');
      if('world' in s&&!worldRecord(s.world))return fail('world');
      if('difficulty' in s&&['easy','normal','advanced'].indexOf(s.difficulty)<0)return fail('difficulty');
      if('companionPet' in s&&['none','mothling','beetle'].indexOf(s.companionPet)<0)return fail('companionPet');
      if(!validateRunMode(s))return fail('runMode');
      if(!validStudyRun(s))return fail('study');
      if(!validMomentum(s))return fail('momentum');
      if(!validRankRoundBudget(s))return fail('rankRoundBudget');
      if(!validRankBossSkip(s))return fail('rankBossSkip');
      if(!validRankShop(s))return fail('rankShop');
      if(!validStageAJokers(s))return fail('stageA');
      if(!validStageA2Jokers(s))return fail('stageA2');
      if(!validStageDJokers(s))return fail('stageD');
      if(!validSagaJokers(s))return fail('saga');
      try{inspectBankrollOffers(s);}catch(_){return fail('bankrollOffers');}
      try{inspectBankrollInterest(s);}catch(_){return fail('bankrollInterest');}
      try{validateRunCurrenciesAndCardLayers(s);}catch(_){return fail('currenciesCards');}
      return true;
    }catch(_){return fail(lastRunVersionFailure||'exception');}
  }
  // Optional classic-RUN data only. An absent field is exactly zero charge;
  // 100 is a trigger, not a stored meter state. No migration or external receipt.
  function momentumRun(s) {
    return (s?.version===1||isKartRun(s))&&!isLabMarked(s)&&!practiceRuns.has(s)&&!tutorialContexts.has(s)&&!(typeof s.seed==='string'&&s.seed.startsWith('BO-TUTORIAL-'));
  }
  function validMomentum(s) {
    if(!('momentum' in s))return true;
    if(!modeField(s,'momentum')||!momentumRun(s)||!['select','play','cashout','shop','pack','won'].includes(s.phase))return false;
    const m=s.momentum;
    return dataFields(m,['version','value','nextHand','rerolls'])&&m.version===1&&Number.isInteger(m.value)&&m.value>=0&&m.value<100&&typeof m.nextHand==='boolean'&&Number.isSafeInteger(m.rerolls)&&m.rerolls>=0;
  }
// ---- Ocean world (B6.4) ---------------------------------------------------
  // The world lives on the VALIDATED PROFILE and is captured into the run at
  // creation. A rule can therefore never be switched on by a DOM class, a
  // renderer, a body attribute or a free-standing run flag: without the
  // profile record the run has no ocean and every ocean rule is a no-op.
  var WORLD_AREAS=['ocean'],WORLD_REGIONS=['shallows','reef','trench'];
  function worldRecord(w) {return dataFields(w,['version','area','region'])&&w.version===1&&(w.area===null||WORLD_AREAS.indexOf(w.area)>=0)&&WORLD_REGIONS.indexOf(w.region)>=0;}
  function worldDefault() {return Object.freeze({version:1,area:null,region:'reef'});}
  function readWorld(profile) {var w=profile&&profile.world;return worldRecord(w)?Object.freeze({version:1,area:w.area,region:w.region}):worldDefault();}
  function validateWorld(w) {check(worldRecord(w),'Invalid world record.');return true;}
  function inOcean(s) {return !!s&&!!s.world&&s.world.area==='ocean';}
    function momentumStatus(s) {
    if(!momentumRun(s)||s.phase==='lost')return null;
    const m=s.momentum;
    return {value:m?.value??0,nextHand:m?.nextHand===true,rerolls:m?.rerolls??0};
  }
  function saveMomentum(s,value,nextHand,rerolls) {
    if(value||nextHand||rerolls)s.momentum={version:1,value,nextHand,rerolls};else if(s.momentum)delete s.momentum;
  }
  function advanceMomentum(s,delta,played,won) {
    if(!momentumRun(s))return;
    const m=s.momentum,compared=Math.max(0,Math.min(100,(m?.value??0)+delta));
    const value=Math.min(100,compared+(won?30:0)),surge=value===100;
    saveMomentum(s,surge?0:value,surge||!played&&m?.nextHand===true,Math.min(Number.MAX_SAFE_INTEGER,(m?.rerolls??0)+(surge?1:0)));
  }
  function momentumFreeReroll(s) {
    return s?.phase==='shop'&&s.momentum?.rerolls>0&&momentumRun(s)&&!rankFreeReroll(s)&&s.shop.rerollCost>0&&!s.shop.freeRerolls;
  }
  // The slot's validated PROFILE supplies this transient source. RUN facts
  // remember a native allotment or bill, never the current Player Rank.
  const rankRewardSources=new WeakMap();
  const rankStartWitnesses=new WeakMap();
  const rankStartAuthority=Object.freeze({});let rankStartClaimed=false;
  function claimNativeRankStart(){
    check(!rankStartClaimed,'The native rank start constructor is already bound.');rankStartClaimed=true;
    return (deck,seed,options,source)=>newRun(deck,seed,options,source,rankStartAuthority);
  }
  const RANK_VETERAN=6,RANK_COLOURFUL=9,RANK_START_HAND=11,RANK_ELEVEN=11,RANK_MAX_TIER=20;
  const RANK_EXPERT=8,RANK_PHENOMENAL=12,RANK_LEGENDARY=14,RANK_GREATEST=16,RANK_INTEREST_BONUS=5,RANK_BOOSTER_SLOT=2;
  function setRankRewardSource(s,tier,refreshLimits) {
    check(Number.isInteger(tier)&&tier>=0&&tier<=RANK_MAX_TIER,'Invalid Player Rank reward source.');
    check(!(s&&Object.prototype.hasOwnProperty.call(s,'rankRoundBudget')&&tier<10),'Rank round allotment requires its whole PROFILE.');
    if(s)validateRankRewardCoverage(s,tier);
    if(s&&!isLabMarked(s)){
      rankRewardSources.set(s,tier);
      if(refreshLimits===true&&rankRewardTier(s)>=2){rebalanceJokers(s);refreshCapacities(s);}
    }
  }
  function rankRewardTier(s) {return s.progressionEnabled===true&&!isLabMarked(s)&&!tutorialContexts.has(s)&&!practiceRuns.has(s)?rankRewardSources.get(s)||0:0;}
  function validRankRoundBudget(s) {
    if(!('rankRoundBudget' in s))return true;
    if(!modeField(s,'rankRoundBudget'))return false;
    const b=s.rankRoundBudget;
    return dataFields(b,['version','round','extraHand'])&&b.version===1&&b.extraHand===1&&Number.isSafeInteger(b.round)&&b.round>0&&b.round===s.round&&s.progressionEnabled===true;
  }
  // The Legendary choice is an explicit pre-Boss decision, so its receipt is
  // bound to the run, the round it will be spent in and that round's Boss. An
  // armed receipt may only exist on the Boss select screen for the very next
  // round; a spent one only looks backwards and is never refunded.
  function validRankBossSkip(s) {
    if(!('rankBossSkip' in s))return true;
    if(!modeField(s,'rankBossSkip'))return false;
    const b=s.rankBossSkip;
    if(!dataFields(b,['version','round','ante','bossId','spent'])||b.version!==1||!Number.isSafeInteger(b.round)||b.round<1||!Number.isSafeInteger(b.ante)||b.ante<1||typeof b.bossId!=='string'||!Object.prototype.hasOwnProperty.call(bossById,b.bossId)||typeof b.spent!=='boolean')return false;
    if(b.spent)return b.round<=s.round;
    return s.phase==='select'&&s.blindIndex===2&&b.round===s.round+1&&b.ante===s.ante&&b.bossId===s.bossId&&rankBenefitRun(s);
  }
  function rankBossSkipArmed(s) {
    // The receipt is already bound to the Legendary profile when it is written
    // (setRankRewardSource/validateRankRewardCoverage), so the read-only preview
    // can answer for a shallow copy of the run too.
    return validRankBossSkip(s)&&!!s.rankBossSkip&&s.rankBossSkip.spent===false;
  }
  function rankBossSkipState(s) {
    const b=s&&s.rankBossSkip,receipt=validRankBossSkip(s)&&modeField(s,'rankBossSkip')?b:null;
    const armed=rankBossSkipArmed(s),spent=!!receipt&&receipt.spent===true;
    return {armed:armed,spent:spent,used:spent,available:!armed&&!spent&&rankRewardTier(s)>=RANK_LEGENDARY&&rankBenefitRun(s)&&s.phase==='select'&&s.blindIndex===2,receipt:receipt?{round:receipt.round,ante:receipt.ante,bossId:receipt.bossId,spent:receipt.spent}:null};
  }
  function armRankBossSkip(s) {
    check(rankBenefitRun(s)&&rankRewardTier(s)>=RANK_LEGENDARY,'Reach Legendary rank to play a Boss without its effect.');
    phase(s,['select']);
    check(s.blindIndex===2,'The Legendary choice is offered before a Boss Blind.');
    check(!s.rankBossSkip||s.rankBossSkip.spent!==true,'The Legendary choice was already spent this run.');
    s.rankBossSkip={version:1,round:s.round+1,ante:s.ante,bossId:s.bossId,spent:false};
    note(s,'Legendary choice: this Boss will play without its effect.');
  }
  // A level reward is a pure gate on a real run: it writes no save key of its own.
  function levelBenefit(s,n) {return !!s&&s.progressionEnabled===true&&Number.isInteger(s.playerLevel)&&s.playerLevel>=n&&s.playerLevel<=100;}
  function rankBenefitRun(s){return modeField(s,'progressionEnabled')&&s.progressionEnabled===true&&!isLabMarked(s)&&!practiceRuns.has(s)&&!tutorialContexts.has(s)&&!(typeof s.seed==='string'&&s.seed.startsWith('BO-TUTORIAL-'));}
  var CARD_LEVEL_MAX=20;
  function cardLevelXpReq(level){check(Number.isInteger(level)&&level>=1&&level<=CARD_LEVEL_MAX,'Invalid Card Level.');return Math.ceil(level/3);}
  function hasCardLevelFields(c){return !!c&&typeof c==='object'&&('cardLevel' in c||'cardXp' in c);}
  function cardLevelsActive(s){return rankRewardTier(s)>=RANK_PHENOMENAL&&rankBenefitRun(s);}
  function cardLevelFactor(c){var lv=c&&c.cardLevel||0;return 1+0.05*lv;}
  function cardScale(c,v){var lv=c&&c.cardLevel||0;if(!lv)return v;return Math.round(v*(100+5*lv)*100)/10000;}
  function runHasCardLevelFields(s){
    if(!s||typeof s!=='object')return false;
    var lists=[s.cards,s.hand,s.drawPile,s.discardPile];
    for(var list of lists)if(Array.isArray(list)&&list.some(hasCardLevelFields))return true;
    for(var rows of [s.shop?.items,s.pack?.choices])if(Array.isArray(rows)&&rows.some(function(item){return hasCardLevelFields(item&&item.card);}))return true;
    var job=s.emeraldWorkshop?.job;
    return !!job&&(hasCardLevelFields(job.input)||hasCardLevelFields(job.result));
  }
  function validRankShop(s){
    if(!('rankShop' in s))return true;
    if(!modeField(s,'rankShop')||!rankBenefitRun(s)||!['shop','pack'].includes(s.phase)||!modeField(s,'shop'))return false;
    const b=s.rankShop,stock=s.shop;
    if(!dataFields(b,['version','visit','round','tier','free','booster'])||b.version!==1||!interestNat(b.visit)||b.visit===0||!modeField(s,'shopsVisited')||b.visit!==s.shopsVisited||!interestNat(b.round)||!modeField(s,'round')||b.round!==s.round||!interestNat(b.tier,19)||b.tier<RANK_EXPERT||typeof b.free!=='boolean'||!stock||!modeField(stock,'rerolls')||!interestNat(stock.rerolls)||b.free&&(stock.rerolls!==0||!modeField(stock,'rerollCost')||stock.rerollCost!==0))return false;
    if(b.tier<RANK_GREATEST)return b.booster===null;
    if(typeof b.booster!=='string'||!Object.prototype.hasOwnProperty.call(packById,b.booster)||!modeField(stock,'packs')||!modeArray(stock.packs,20000))return false;
    const p=stock.packs[RANK_BOOSTER_SLOT],def=packById[b.booster];
    return !!p&&['id','type','name','count','choose'].every(k=>modeField(p,k)&&p[k]===def[k])&&modeField(p,'basePrice')&&interestNat(p.basePrice,def.price)&&p.basePrice>0&&(!('sold' in p)||modeField(p,'sold')&&typeof p.sold==='boolean');
  }
  function rankFreeReroll(s){return s?.phase==='shop'&&s.rankShop?.free===true;}
  function validateRankRewardCoverage(s,tier){
    check(s.deckId!=='colourful'||tier>=RANK_COLOURFUL,'Colourful Deck requires its whole Excellent-rank PROFILE.');
    check(validRankShop(s)&&(!s.rankShop||s.rankShop.tier<=tier),'Rank shop requires its whole eligible PROFILE.');
    const m=frozenInterestReceipt(s);
    check(!m?.rankTier||m.rankTier<=tier,'Rank Interest requires its whole eligible PROFILE.');
    check(!('rankBossSkip' in s)||tier>=RANK_LEGENDARY,'The Legendary Boss choice requires its whole Legendary-rank PROFILE.');
    check(tier>=RANK_PHENOMENAL||!runHasCardLevelFields(s),'Card Levels require their whole eligible PROFILE.');
    return true;
  }
  function rankRewardWitness(s){
    if(!s)return null;
    check(validRankShop(s),'Malformed native rank shop.');
    const m=frozenInterestReceipt(s),b=s.rankShop,p=b?.booster?s.shop.packs[RANK_BOOSTER_SLOT]:null;
    return b||m?.rankTier?JSON.stringify([s._uiId??null,b??null,p?[p.basePrice,p.sold===true,p[OFFER]??null,...(p[DEAL]?[p[DEAL]]:[])]:null,m?.rankTier?m:null]):null;
  }
  // The app only supplies the confirmed source PROFILE inside its detached
  // native core projection. Never use the RUN's mirrored level or a job timer.
  var bankrollSources=new WeakMap();
  const BankrollModel=typeof module==='object'&&module.exports?require('./bankroll.js'):globalThis.BOBankroll;
  // Stage 2 materials rules. Scoring only REPORTS what dropped; the host owns the
  // save. A missing module leaves every existing rule exactly as it was.
  const MaterialsRules=typeof module==='object'&&module.exports?require('./bankroll-stage2.js'):globalThis.BOBankrollStage2;
  // Interest authority is independent of the old boolean Discounts scope.
  const interestActions=new WeakMap(), interestOwn=(o,k)=>o!=null&&Object.prototype.hasOwnProperty.call(o,k);
  const interestNat=(n,m=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=m&&!Object.is(n,-0);
  const interestStateKeys=['version','bumps','streak'];
  const interestMarkKeys=['version','runId','round','bumps','moons','baseCap','divisor','principal','enabled','paidCents'];
  const compoundInterestMarkKeys=interestMarkKeys.concat('compound');
  const a2InterestMarkKeys=interestMarkKeys.concat('bankDouble');
  const a2CompoundInterestMarkKeys=a2InterestMarkKeys.concat('compound');
  const a2InterestReceiptKeys=['version','round','moons','principal','bankDouble','hotDogs'];
  const dInterestReceiptKeys=a2InterestReceiptKeys.concat('dialgaDouble');
  const dInterestMarkKeys=a2InterestMarkKeys.concat('dialgaDouble');
  const dCompoundInterestMarkKeys=dInterestMarkKeys.concat('compound');
  // The providers share ONE doubling. Moon copies and tier-3 cap growth
  // keep their original arithmetic, including the single floor to cents.
  const interestUnit=w=>100n*(1n+BigInt(w.moons))*(w.bankDouble||w.dialgaDouble?2n:1n);
  const typedInterest=m=>m?.version===2||m?.version===3;
  const interestId=id=>typeof id==='string'&&id.length>0&&id.length<=192&&!/[\u0000-\u001f\u007f]/.test(id);
  const interestMaxCents=10n**311n;
  const interestNeed=(ok,msg)=>check(ok,'Bankroll Interest: '+msg);
  function bankrollInterestEligible(p){return !!(BankrollModel&&Object.isFrozen(BankrollModel)&&BankrollModel.view(p,0).levels?.interest>=3);}
  function compoundInterestActive(s){return !!(s&&Array.isArray(s.jokers)&&s.jokers.some(function(j){return j&&j.id==='compound_interest'&&isJokerActive(j);}));}
  function compoundInterestAtCashout(s){return !!(s&&Array.isArray(s.jokers)&&s.jokers.some(function(j){return j&&j.id==='compound_interest'&&activeAtCashout(j);}));}
  function compoundInterestEstimateActive(s,pending){return !!(pending&&s.payout&&s.payout.bankrollInterest&&s.payout.bankrollInterest.compound===true)||compoundInterestAtCashout(s);}
  function interestState(s,pending){
    if(!interestOwn(s,'bankrollInterest'))return {version:1,bumps:0,streak:0};
    interestNeed(modeField(s,'bankrollInterest')&&dataFields(s.bankrollInterest,interestStateKeys),'invalid RUN counters');
    const v=s.bankrollInterest;
    interestNeed(interestNat(s.round)&&v.version===1&&interestNat(v.bumps)&&interestNat(v.streak,4)&&5n*BigInt(v.bumps)+BigInt(v.streak)<=BigInt(s.round-(pending?1:0)),'invalid RUN counter history');
    return v;
  }
  /* v19-96 Money Interest nodes: optional frozen bonus in 0.0001 %. Absent means none. */
  const INTEREST_PCT_MAX=210000;
  function interestQuote(w){
    const q=interestBaseQuote(w);return w.interestPct===undefined?q:{paid:q.paid*BigInt(1000000+w.interestPct)/1000000n,hit:q.hit};
  }
  function interestPctTerm(s,p){const n=Math.round((skillFx(s,p)?.interestMoneyPct||0)*10000);return Number.isSafeInteger(n)&&n>0&&n<=INTEREST_PCT_MAX?{interestPct:n}:{};}
  /* What the bonus added to the bill now waiting on the cash-out screen. */
  function interestBonusLine(s){
    try{const {mark,quote}=inspectBankrollInterest(s);if(!mark?.interestPct)return null;const bonus=quote.paid-interestBaseQuote(mark).paid;return bonus>0n?{pct:mark.interestPct/10000,amount:interestAmount(bonus),total:interestAmount(quote.paid)}:null;}catch(_){return null;}
  }
  function interestBaseQuote(w){
    if(w.compound===true){
      if(!w.enabled)return {paid:0n,hit:false};
      const d=interestDecimal(w.principal);
      return d.units<=0n?{paid:0n,hit:false}:{paid:5n*d.units/10n**BigInt(d.scale),hit:false};
    }
    if(!w.enabled||w.baseCap===0)return {paid:0n,hit:false};
    // Keep the legacy whole Number quotient; never round the promoted cap twice.
    const unit=interestUnit(w),earned=BigInt(Math.floor(Math.max(0,w.principal)/w.divisor))*unit*BigInt(w.step===undefined?1:w.step);
    // 11^8 > 2*10^8 and every finite principal < 2^1024. For positive
    // baseCap and k>=8192 the cent-floored cap strictly exceeds earned.
    if(w.bumps>=8192)return {paid:earned,hit:false};
    const k=BigInt(w.bumps),cap=BigInt(w.baseCap)*unit*11n**k/10n**k;
    const paid=cap<earned?cap:earned;return {paid,hit:paid>0n&&paid===cap};
  }
  // The checked payout uses the same shortest-round-trip decimal contract as
  // Discounts pricing. Legacy addresses, sub-cent remainders and integer
  // floors are not normalized. Only finite Numbers enter this parser.
  function interestDecimal(n){
    interestNeed(Number.isFinite(n),'non-finite wallet or statistics');
    const m=/^(-?)(\d+)(?:\.(\d+))?(?:e([+-]\d{1,3}))?$/.exec(String(n));
    interestNeed(m,'invalid Number decimal');const f=m[3]||'',exp=Number(m[4]||0);
    interestNeed(exp>=-324&&exp<=308&&f.length<=(m[4]?16:22),'Number outside decimal domain');
    const scale=f.length-exp,units=BigInt(m[1]+m[2]+f);
    return scale<0?{units:units*10n**BigInt(-scale),scale:0}:{units,scale};
  }
  function interestAt(v,scale){return v.units*10n**BigInt(scale-v.scale);}
  function interestEncode(units,scale){
    const n=Number(`${units}e-${scale}`),d=interestDecimal(n),at=Math.max(scale,d.scale);
    if(interestAt(d,at)===interestAt({units,scale},at))return n;
    // A real payout must never be stranded because a Number cannot round-trip
    // every digit of its decimal. A finite, in-range value keeps its nearest
    // double (the same value the Bank already holds) and only an impossible
    // magnitude still refuses.
    if(Number.isFinite(n)){try{console.warn('Bankroll interest: nearest-double payout',String(units),scale);}catch(_){}return n;}
    interestNeed(false,'unrepresentable exact decimal');
  }
  function interestAmount(cents){interestNeed(cents>-interestMaxCents&&cents<interestMaxCents,'amount is outside finite cents');return interestEncode(cents,2);}
  // Legacy Banks and the income statistic can carry sub-cent arithmetic dust
  // (for example 13.000000000000002 after repeated fractional awards). The dust
  // is invisible, is not a real cent, and must never block a genuine payout.
  // This mirrors the cent-noise rule already used by passive money and only
  // rewrites a value that is within a billionth of a game dollar of a cent.
  function interestDust(n,tolerance){
    if(!Number.isFinite(n))return n;
    const cents=Math.round(n*100),near=cents/100,
      limit=Math.min(tolerance,Number.EPSILON*Math.max(1,Math.abs(n))*8);
    return Number.isSafeInteger(cents)&&(near!==0||n===0)&&Math.abs(near-n)<=limit?near:n;
  }
  function interestDelta(n,cents){
    const base=interestDust(n,1e-12),d=interestDecimal(base),scale=Math.max(2,d.scale);
    if(cents===0n)return n;
    const units=interestAt(d,scale)+interestAt({units:cents,scale:2},scale);
    try{return interestEncode(units,scale);}
    catch(error){
      // A value that is only a billionth of a dollar away from a whole cent is
      // still arithmetic dust, not stored fractional data. Pay that exact cent
      // value instead of refusing the whole settlement.
      const repaired=interestDust(n,1e-9);
      if(repaired!==base&&Number.isSafeInteger(Math.round(repaired*100))){
        return interestEncode(BigInt(Math.round(repaired*100))+cents,2);
      }
      throw error;
    }
  }
  function interestWholeLines(lines){
    let cents=0n;
    for(const row of lines){interestNeed(dataFields(row,['label','amount'])&&typeof row.label==='string'&&row.label!=='Interest'&&Number.isInteger(row.amount),'expected whole native non-Interest line');const d=interestDecimal(row.amount);interestNeed(d.scale===0,'non-integer native line');cents+=100n*d.units;}
    return cents;
  }
  function frozenInterestReceipt(s){
    if(!('metaCashoutInterest' in s))return null;
    interestNeed(modeField(s,'metaCashoutInterest'),'non-data frozen Interest receipt');
    const m=s.metaCashoutInterest;
    const ranked=m&&typeof m==='object'&&'rankTier' in m,fields=keys=>ranked?keys.concat('rankTier'):keys;
    if(ranked)interestNeed(modeField(m,'rankTier')&&interestNat(m.rankTier,19)&&m.rankTier>=RANK_PHENOMENAL&&s.phase==='cashout'&&rankBenefitRun(s)&&modeField(s,'round')&&modeField(m,'round')&&interestNat(m.round)&&m.round>0&&m.round===s.round,'invalid frozen rank source');
    // A legacy unmarked RUN may have no usable receipt. As before, only a
    // canonical current receipt can authorize a checked refresh/payment.
    if(!m||typeof m!=='object'||!dInterestReceiptKeys.filter(k=>k!=='round'&&k!=='moons').some(k=>k in m)){
      const valid=dataFields(m,fields(['round','moons']))&&m.round===s.round&&interestNat(m.moons);
      interestNeed(!ranked||valid,'invalid ranked native Interest receipt');return valid?m:null;
    }
    interestNeed(modeField(m,'version')&&dataFields(m,fields(m.version===3?dInterestReceiptKeys:a2InterestReceiptKeys))&&typedInterest(m)&&(m.version!==3||m.dialgaDouble===true)&&interestNat(m.round)&&m.round>0&&m.round===s.round&&s.phase!=='play'&&interestNat(m.moons)&&interestNat(m.hotDogs,20000)&&Number.isFinite(m.principal)&&!Object.is(m.principal,-0)&&typeof m.bankDouble==='boolean'&&(!m.bankDouble||m.principal>=100),'invalid frozen A2 Interest receipt');
    return m;
  }
  function inspectBankrollInterest(s){
    interestNeed(!interestOwn(s,'payout')||modeField(s,'payout'),'payout must be native data');
    const p=s.payout,marked=interestOwn(p,'bankrollInterest'),state=interestState(s,marked),receipt=frozenInterestReceipt(s);
    interestNeed(!((state.bumps||state.streak||marked)&&isLabMarked(s)),'Practice cannot carry a payout or progress');
    interestNeed(!interestOwn(s,'_potionProfile')||modeField(s,'_potionProfile'),'Potion mirrors must be native data');
    interestNeed(!interestOwn(s._potionProfile,'bankrollInterest'),'Interest is a RUN-owned record');
    if(!marked){
      // Fractional native Interest is only payable with its checked witness.
      // Dead historical lines are left intact after the real cashout.
      if(s.phase==='cashout'&&Array.isArray(p?.lines))interestNeed(p.lines.every(l=>l?.label!=='Interest'||Number.isInteger(l.amount)),'unmarked fractional pending payout');
      return {state,mark:null};
    }
    const a2=typedInterest(receipt),d=receipt?.version===3,maxCap=(s.deckId==='yanma'?36:26)+(a2?receipt.hotDogs+Math.floor(receipt.hotDogs/2):0)+(receipt?.rankTier?RANK_INTEREST_BONUS:0);
    const rawMark=p.bankrollInterest,compoundWitness=rawMark&&rawMark.compound!==undefined;var markKeys=compoundWitness?(d?dCompoundInterestMarkKeys:a2?a2CompoundInterestMarkKeys:compoundInterestMarkKeys):(d?dInterestMarkKeys:a2?a2InterestMarkKeys:interestMarkKeys);if(s.deckId==='yanma')markKeys=markKeys.concat('step');if(rawMark&&interestOwn(rawMark,'interestPct'))markKeys=markKeys.concat('interestPct');interestNeed(modeField(s,'payout')&&modeField(p,'bankrollInterest')&&dataFields(p.bankrollInterest,markKeys),'invalid pending witness fields');
    const w=p.bankrollInterest;
    interestNeed(!interestOwn(w,'compound')||w.compound===true,'invalid Compound Interest witness');
    interestNeed(!interestOwn(w,'interestPct')||interestNat(w.interestPct,INTEREST_PCT_MAX)&&w.interestPct>0,'invalid Money Interest bonus');
    interestNeed(!w.compound||compoundInterestActive(s),'Compound Interest payout requires an active joker');
    interestNeed(s.phase==='cashout'&&modeField(s,'_uiId')&&interestId(w.runId)&&w.runId===s._uiId&&interestNat(w.round)&&w.round>0&&w.round===s.round&&interestNat(w.bumps)&&w.bumps===state.bumps&&interestNat(w.moons)&&receipt?.moons===w.moons,'wrong RUN, round, cap or Moon binding');
    interestNeed(w.version===(a2?receipt.version:1)&&(!d||w.dialgaDouble===receipt.dialgaDouble)&&(!a2||w.bankDouble===receipt.bankDouble&&w.principal===receipt.principal)&&interestNat(w.baseCap,maxCap)&&interestNat(w.divisor,s.deckId==='yanma'?36:10)&&(w.step===undefined||interestNat(w.step,s.deckId==='yanma'?6:10)&&w.step>=1)&&w.divisor>=(a2?1:2)&&Number.isFinite(w.principal)&&!Object.is(w.principal,-0)&&typeof w.enabled==='boolean'&&typeof w.paidCents==='string'&&w.paidCents.length<=311&&/^(?:0|[1-9][0-9]{0,310})$/.test(w.paidCents),'invalid witness ingredients');
    interestNeed(modeField(p,'lines')&&modeArray(p.lines,20000)&&modeField(p,'total'),'invalid payout lines');
    const quote=interestQuote(w),paid=BigInt(w.paidCents),interest=[],other=[];
    for(const row of p.lines){interestNeed(dataFields(row,['label','amount']),'invalid payout line');(row.label==='Interest'?interest:other).push(row);}
    interestNeed(paid===quote.paid&&interest.length===(paid>0n?1:0)&&(!interest.length||interest[0].amount===interestAmount(paid)),'recorded payment disagrees with native interest quote');
    const totalCents=interestWholeLines(other)+paid;
    interestNeed(Object.is(p.total,interestAmount(totalCents)),'exact signed payout total changed');
    return {state,mark:w,quote,totalCents};
  }
  // Codec delegation only for signed totals. Classic unmarked pending bills
  // retain their original restriction. A racing bill uses its own exact lines.
  function validSignedInterestTotal(s){
    try{
      if(!(s?.payout?.total<0))return false;
      if(kartOpen(s)&&s.phase==='cashout')return validKartMode(s);
      const bill=inspectBankrollInterest(s);
      if(bill.mark)return true;
      if(s.phase==='cashout'||!interestOwn(s,'bankrollInterest')||!modeArray(s.payout.lines,20000))return false;
      const other=[],lines=[];
      for(const row of s.payout.lines){if(!dataFields(row,['label','amount']))return false;(row.label==='Interest'?lines:other).push(row);}
      const paid=lines.length===1&&lines[0].amount>0?interestDecimal(lines[0].amount):{units:0n,scale:0};
      return lines.length<=1&&(!lines.length||lines[0].amount>0)&&paid.scale<=2&&Object.is(interestAmount(interestWholeLines(other)+interestAt(paid,2)),s.payout.total);
    }catch(_){return false;}
  }
  // A pure trace for the existing host's raw and detached before/after fence.
  // Bind round and the whole bill even when inert. A generic projector
  // cannot replace the history, erase the signed bill, or make it payable.
  function bankrollInterestLedger(s){
    if(!s)return null;
    const payout=Object.getOwnPropertyDescriptor(s,'payout');
    interestNeed(!payout||modeField(s,'payout'),'payout must be native data');
    if(!interestOwn(s,'bankrollInterest')&&!interestOwn(payout?.value,'bankrollInterest'))return null;
    // Detached generic candidates reach this fence before the wire codec.
    inspectBankrollInterest(s);
    return JSON.stringify([s._uiId??null,s.bankrollInterest??null,s.round,s.phase==='cashout',s.metaCashoutInterest??null,s.payout??null]);
  }
  function abandonMarkedInterest(s){
    const auth=interestActions.get(s);
    interestNeed(auth?.eligible&&auth.action==='confirm-abandon-run'&&auth.physical===1&&auth.before?.round===s.round&&auth.before.phase==='cashout','private native abandonment required');
    inspectBankrollInterest(s);
    // Keep an inert trace for a first forfeited bill, including signed net.
    if(!interestOwn(s,'bankrollInterest'))s.bankrollInterest={version:1,bumps:0,streak:0};
    delete s.payout.bankrollInterest;
  }
  function interestScope(frame,action){
    const p=JSON.parse(frame.sourceProfileRaw),before=JSON.parse(frame.sourceRunRaw);
    const prior=interestState(before),trace=interestOwn(before,'bankrollInterest'),older=bankrollInterestEligible(p)||compoundInterestActive(before)||prior.bumps>0||prior.streak>0;
    /* Money Interest nodes also work before Bankroll Interest Lv 3: same bill, no cap boosts. */
    const nodes=interestOwn(p,'bankrollSkillTree')&&interestPctTerm(before,p).interestPct>0,bill=interestOwn(before?.payout,'bankrollInterest');
    // An inert history still appears in the ledger while the round advances.
    // Authenticate that native transition without enabling a new money bill.
    return {action,eligible:older||nodes||bill||trace,mints:older||nodes||bill,moneyOnly:!older,bankroll:bankrollInterestEligible(p),level:p?.progression?.level,before,physical:0,engineProof:null,refreshes:0};
  }
  function interestTerms(s,receipt){
    if(s.deckId==='yanma')return {baseCap:36,divisor:36,enabled:true,step:6};
    const o={cap:interestCap(s,receipt),divisor:s.deckId==='critical'?10:potionEffects(s).interestDivisor,enabled:s.deckId!=='green'&&!(s.deckId!=='yanma'&&curseOf(s)?.id==='no_interest')};
    return Foods?Foods.interestTerms(s,o,receipt?.hotDogs||0):{baseCap:o.cap,divisor:o.divisor,enabled:o.enabled};
  }
  function replaceInterestLines(s,amount){
    let at=-1;const lines=s.payout.lines.filter((row,i)=>{if(row.label!=='Interest')return true;if(at<0)at=i;return false;});
    if(amount>0){if(at<0){at=1;while(at<lines.length&&['Remaining hands','Remaining discards'].includes(lines[at].label))at++;}lines.splice(at,0,{label:'Interest',amount});}
    return lines;
  }
  function markInterest(s,receipt,bumps,principal,compoundChoice,frozenPct){
    // Legacy slots can lack the original UI id. The exact same native id
    // convention is allocated only while admitting a real mark, never a read.
    interestNeed(interestId(s._uiId),'missing or invalid admitted native RUN identity');
    const a2=typedInterest(receipt),t=interestTerms(s,receipt),compound=compoundChoice===undefined?compoundInterestActive(s):compoundChoice===true,w={version:a2?receipt.version:1,runId:s._uiId,round:s.round,bumps,moons:receipt.moons,baseCap:t.baseCap,divisor:t.divisor,principal:a2?receipt.principal:principal===0?0:principal,enabled:t.enabled,paidCents:'',...(compound?{compound:true}:{})};
    if(t.step!==undefined&&t.step!==1)w.step=t.step;
    if(a2)w.bankDouble=receipt.bankDouble;
    if(receipt.version===3)w.dialgaDouble=true;
    /* The bonus is read once, when the blind is won. A later refresh of the same bill keeps it. */
    Object.assign(w,frozenPct===undefined?interestPctTerm(s):frozenPct>0?{interestPct:frozenPct}:{});
    interestNeed(Number.isFinite(w.principal)&&interestNat(s.round)&&s.round>0&&interestNat(w.moons),'invalid native captured principal or receipt');
    const q=interestQuote(w);w.paidCents=q.paid.toString();
    const lines=replaceInterestLines(s,interestAmount(q.paid)),total=interestAmount(interestWholeLines(lines.filter(l=>l.label!=='Interest'))+q.paid);
    s.payout={...s.payout,lines,total,bankrollInterest:w};
  }
  function refreshCheckedInterest(s,trigger,confirmedLevelChange){
    if(kartOpen(s))return false;
    const auth=interestActions.get(s);
    const marked=interestOwn(s.payout,'bankrollInterest');
    if(!trigger||!auth?.eligible||s.phase!=='cashout'||auth.before?.phase!=='cashout'||auth.before.round!==s.round)return marked;
    if(auth.action==='confirm-abandon-run')return marked;
    // Payment alone cannot promote a legacy bill. Only an existing native
    // level setter, changing the raw RUN to the confirmed level, can do so
    // in its prelude. Out-of-payment Potion model level changes are unchanged.
    if(!marked&&(trigger==='clock'||auth.action==='cashout'&&!(trigger==='level'&&confirmedLevelChange)))return false;
    if(marked&&trigger==='clock')return true;
    if(!marked&&auth.moneyOnly)return false;
    // Frozen data must already have been in the confirmed raw pending bill;
    // the legacy fallback created by a setter is never enough to mint one.
    const before=frozenInterestReceipt(auth.before),receipt=frozenInterestReceipt(s);
    if(!before||!receipt||before.moons!==receipt.moons||before.rankTier!==receipt.rankTier||((typedInterest(before)||typedInterest(receipt))&&dInterestReceiptKeys.some(k=>before[k]!==receipt[k])))return marked;
    if(marked)inspectBankrollInterest(s);
    const compound=marked&&s.payout.bankrollInterest?.compound===true?compoundInterestActive(s):compoundInterestAtCashout(s);
    markInterest(s,receipt,interestState(s,true).bumps,s.money,compound,s.payout.bankrollInterest?.interestPct||0);auth.refreshes++;return true;
  }
  function reconcileInterestBonuses(s,level){
    const prior=s.payout.lines,keep=prior.filter(l=>l.label!=='Level 23 bonus'&&l.label!=='Level 35 bonus');
    const amount23=level>=23?inflatedRoundLine(s,1):0,amount35=level>=35?inflatedRoundLine(s,2):0,old=prior.filter(l=>l.label==='Level 23 bonus'||l.label==='Level 35 bonus');
    if(old.length===(amount23?1:0)+(amount35?1:0)&&(!amount23||old.some(l=>l.label==='Level 23 bonus'&&l.amount===amount23))&&(!amount35||old.some(l=>l.label==='Level 35 bonus'&&l.amount===amount35)))return;
    let at=prior.findIndex(l=>l.label==='Level 23 bonus'||l.label==='Level 35 bonus');
    if(at<0){at=1;while(at<keep.length&&['Remaining hands','Remaining discards','Interest'].includes(keep[at].label))at++;}
    if(amount35)keep.splice(at,0,{label:'Level 35 bonus',amount:amount35});if(amount23)keep.splice(at,0,{label:'Level 23 bonus',amount:amount23});
    s.payout={...s.payout,lines:keep,total:interestAmount(interestWholeLines(keep.filter(l=>l.label!=='Interest'))+BigInt(s.payout.bankrollInterest.paidCents))};
  }
  function settleMarkedInterest(s){
    const auth=interestActions.get(s);
    interestNeed(auth?.eligible&&auth.action==='cashout'&&auth.physical===1&&auth.before?.round===s.round&&auth.before.phase==='cashout','private native cashout required');
    let bill=inspectBankrollInterest(s);const w=bill.mark,receipt=frozenInterestReceipt(s),t=interestTerms(s,receipt);
    const compound=w?.compound===true?compoundInterestActive(s):compoundInterestAtCashout(s);
    if((compound&&!w.compound)||w.baseCap!==t.baseCap||w.divisor!==t.divisor||w.enabled!==t.enabled||(w.step||1)!==(t.step||1))markInterest(s,receipt,w.bumps,s.money,compound,w.interestPct||0);
    reconcileInterestBonuses(s,auth.level);bill=inspectBankrollInterest(s);
    if(compound){
      const total=bill.totalCents,bank=interestDelta(s.money,total),stats=interestDelta(s.stats.moneyEarned,total>0n?total:0n);
      interestNeed(s.stats.moneyEarned>=0,'invalid settlement statistic');
      delete s.payout.bankrollInterest;s.money=bank;s.stats.moneyEarned=stats;return;
    }
    const before=bill.state,hit=bill.quote.hit,accrue=auth.bankroll===true||compound;
    const next=accrue?{version:1,bumps:before.bumps+(hit&&before.streak===4&&s.deckId!=='yanma'?1:0),streak:hit?(before.streak+1)%5:0}:{version:1,bumps:before.bumps,streak:0};
    const total=bill.totalCents,bank=interestDelta(s.money,total),stats=interestDelta(s.stats.moneyEarned,total>0n?total:0n);
    interestNeed(s.stats.moneyEarned>=0&&interestNat(next.bumps)&&5n*BigInt(next.bumps)+BigInt(next.streak)<=BigInt(s.round),'invalid settlement statistic or next history');
    // Even a first zero/subcap settlement leaves a same-RUN history trace.
    // A generic projector cannot resurrect its now-historical integral bill.
    s.bankrollInterest=next;
    delete s.payout.bankrollInterest;s.money=bank;s.stats.moneyEarned=stats;
  }
  function withBankrollSource(s,source,fn) {
    check(BankrollPricing&&s&&typeof s==='object'&&typeof fn==='function','Bankroll shop source is unavailable.');
    var previous=bankrollSources.get(s);
    bankrollSources.set(s,isLabMarked(s)?null:{discounts:BankrollPricing.level(source),deals:BankrollPricing.dealsLevel(source)});
    try{var result=fn();check(!(result&&(typeof result==='object'||typeof result==='function')&&'then' in result),'Bankroll shop sources must stay synchronous.');return result;}
    finally{if(previous===undefined)bankrollSources.delete(s);else bankrollSources.set(s,previous);}
  }
  // A tutorial policy is a synchronous host scope, never a JSON run flag. Only
  // validated fresh-generation paired tutorial state may request this in app.js.
  var tutorialContexts=new WeakMap();
  function withTutorialPolicy(s,kind,fn) {
    check(TutorialPolicy&&s&&typeof s==='object'&&typeof fn==='function','A native tutorial policy model/run/callback is required.');
    check(['prepare','small','big','boss','shop1','shop2'].indexOf(kind)!==-1,'Unknown tutorial native context.');
    var previous=tutorialContexts.get(s);tutorialContexts.set(s,kind);
    try {var result=fn();check(!(result&&(typeof result==='object'||typeof result==='function')&&'then' in result),'Tutorial policy callbacks must be synchronous.');return result;}
    finally {if(previous)tutorialContexts.set(s,previous);else tutorialContexts.delete(s);}
  }
  function prepareTutorial(s) {
    check(tutorialContexts.get(s)==='prepare','Native tutorial preparation requires transient host context authority.');
    check(s.phase==='select'&&s.round===0&&s.ante===1&&s.blindIndex===0&&s.deckId==='red'&&s.stake==='white'&&s.progressionEnabled===true&&s.playerLevel===1,'Only the new fresh Red/White lesson run may be prepared.');
    TutorialPolicy.order(s.cards,'small');s.bossId='head';
  }

  // Only native.enterAction can authenticate a registration's controller.
  // Registry keys and returned capabilities never appear on the public host.
  const ownedPlayRegistrations=new WeakMap(),ownedPlayRuns=new WeakMap(),ordinaryInterestUsed=new WeakSet(),rankRoundActions=new WeakMap();
  function ownedPlayCheck(binding,ok,message){if(!ok){if(binding)binding.failed=true;throw Error('Native owned PLAY: '+message);}}
  function bindNativeOwnedPlay(controller,postlude){
    ownedPlayCheck(null,controller&&typeof controller==='object'&&typeof postlude==='function','fixed controller and postlude required');
    ownedPlayCheck(null,!ownedPlayRegistrations.has(controller),'controller already registered');
    const registration=Object.freeze({controller,postlude});ownedPlayRegistrations.set(controller,registration);
    return Object.freeze({
      arm(frame,selected){
        ownedPlayCheck(null,frame&&frame.controller===controller&&frame.state==='projecting'&&frame.run&&Array.isArray(selected),'original private frame required');
        ownedPlayCheck(null,!ownedPlayRuns.has(frame.run),'source run already bound');
        const selectedStrings=selected.map(String),ids=frame.run.hand.filter(c=>selectedStrings.includes(String(c.id))).map(c=>c.id);
        ownedPlayCheck(null,ids.length===selected.length&&new Set(selectedStrings).size===selected.length,'whole original selection required');
        ownedPlayRuns.set(frame.run,{registration,frame,profile:frame.profile,run:frame.run,owner:frame.owner,epoch:frame.epoch,slot:JSON.stringify(frame.slot),id:frame.actionId,serial:frame.serial,preProfile:frame.preProfile,preRun:frame.preRun,sourceProfileRaw:frame.sourceProfileRaw,sourceRunRaw:frame.sourceRunRaw,ids:JSON.stringify(ids),phase:'armed',physicalCalls:0,failed:false,scope:null});
      },
      // This method lives only on the private binding returned to the paired
      // host. A caller with its own binder still cannot supply a frame minted
      // by the actual Yanma paired controller for this exact detached RUN.
      ordinary(frame,action,project){
        interestNeed(frame?.controller===controller&&frame.state==='projecting'&&frame.run&&!ordinaryInterestUsed.has(frame)&&typeof project==='function','private one-use original core frame required');
        const run=frame.run;
         interestNeed(yanmaNativeEngine.inspectProjection(run)===frame,'original controller frame changed');
         ordinaryInterestUsed.add(frame);
         const auth=interestScope(frame,action);
         const roundAction=action==='discard'||action==='use-consumable'?{action,committed:false}:null;
         if(auth.eligible){interestNeed(!interestActions.has(run)&&!isLabMarked(run)&&!practiceRuns.has(run),'invalid original Interest scope');interestActions.set(run,auth);}
         if(roundAction)rankRoundActions.set(run,roundAction);
         try{
           const candidate=project();
           interestNeed(!(candidate&&typeof candidate.then==='function'),'original native action must be synchronous');
           return {candidate,proof:auth.engineProof,roundAction:roundAction?.committed===true};
         }finally{if(auth.eligible)interestActions.delete(run);if(roundAction)rankRoundActions.delete(run);}
       },
       proof(frame){const b=frame&&ownedPlayRuns.get(frame.run);return b?.frame===frame&&b.registration===registration&&b.phase==='closed'?b.interestProof:null;},
       rankHandOnPromotion(frame){
         const b=frame&&ownedPlayRuns.get(frame.run);
         ownedPlayCheck(b,b?.frame===frame&&b.registration===registration&&b.phase==='closed'&&!b.failed&&frame.state==='prepared','a verified physical PLAY is required for a live rank allotment');
         const s=frame.run;if(s.phase!=='play'||s.rankRoundBudget||s.deckId==='yanma')return;
         // Needle holds back even newly earned hands. Its existing native
         // restoration returns the held allowance only if the effect is waived.
         if(activeBoss(s,'needle')){rememberLegacyBossStart(s);s.metaBossStart.handPenalty++;}
         else s.hands++;
         s.rankRoundBudget={version:1,round:s.round,extraHand:1};
       },
       release(frame){const binding=frame&&ownedPlayRuns.get(frame.run);if(binding){ownedPlayCheck(binding,binding.frame===frame&&binding.registration===registration,'cannot release another owned action');ownedPlayRuns.delete(frame.run);}}
    });
  }
  function ownedPlayIdentity(binding,scope){
    return scope===binding.frame&&scope.controller===binding.registration.controller&&ownedPlayRegistrations.get(scope.controller)===binding.registration&&scope.profile===binding.profile&&scope.run===binding.run&&scope.owner===binding.owner&&scope.epoch===binding.epoch&&JSON.stringify(scope.slot)===binding.slot&&scope.actionId===binding.id&&scope.serial===binding.serial&&scope.preProfile===binding.preProfile&&scope.preRun===binding.preRun&&scope.sourceProfileRaw===binding.sourceProfileRaw&&scope.sourceRunRaw===binding.sourceRunRaw;
  }
  function withOwnedPokerPlay(s,context,fn,binding){
    ownedPlayCheck(binding,binding.phase==='armed'&&!binding.failed,'one-use original action required');
    let scope=null,completed=false;
    try{
      scope=yanmaNativeEngine.enterAction(s);
      ownedPlayCheck(binding,scope&&ownedPlayIdentity(binding,scope),'actual native controller/source identity required');
      binding.scope=scope;binding.phase='playing';
      const result=withPokerEventsScope(s,context,fn); // Original finally restores Poker context FIRST.
      ownedPlayCheck(binding,result===undefined&&!binding.failed&&binding.physicalCalls===1&&scope.state==='scored-draft'&&ownedPlayIdentity(binding,scope),'exactly one completed synchronous physical PLAY required');
      binding.phase='postlude';
      const saved=binding.registration.postlude(scope);
      ownedPlayCheck(binding,saved===true&&!binding.failed&&binding.physicalCalls===1&&scope.state==='scored-draft'&&ownedPlayIdentity(binding,scope),'fixed synchronous staged model postlude required');
      binding.phase='closed';completed=true;return result;
    }finally{if(!completed){binding.failed=true;binding.phase='rejected';}yanmaNativeEngine.leaveAction(s,scope,completed);}
  }
  function withPokerEvents(s,context,fn){const binding=ownedPlayRuns.get(s);return binding?withOwnedPokerPlay(s,context,fn,binding):withPokerEventsScope(s,context,fn);}
  function withPokerEventsScope(s,context,fn) {
    check(s&&typeof s==='object'&&typeof fn==='function','Supply a run and synchronous native Poker-event callback.');
    check(context&&typeof context==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(context)),'Invalid Poker event context.');
    var keys=Reflect.ownKeys(context),out={};check(keys.length===2,'Supply only Poker XP and score snapshots.');
    keys.forEach(function(k){var d=Object.getOwnPropertyDescriptor(context,k);check(['pokerXpMultiplier','pokerScoreMultiplier'].includes(k)&&d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value')&&(d.value===1||d.value===2),'Poker event snapshots must be enumerable 1 or 2 data fields.');out[k]=d.value;});
    var previous=pokerContexts.get(s);pokerContexts.set(s,Object.freeze(out));
    try {var result=fn();check(!(result&&(typeof result==='object'||typeof result==='function')&&'then' in result),'Poker event callbacks must be synchronous.');return result;}
    finally {if(previous)pokerContexts.set(s,previous);else pokerContexts.delete(s);}
  }
  // Optional Frenzy is strict even on legacy actions. Validate before atomic's
  // JSON clone so it cannot silently erase forged fields, accessors or undefined.
  function validateFrenzy(s) {
    if(!s||!('frenzy' in s))return;
    var d=Object.getOwnPropertyDescriptor(s,'frenzy');
    check(d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value'),'Invalid optional Frenzy state.');
    check(Frenzy,'Load the Frenzy model before the engine.');Frenzy.validate(d.value);
  }
  // Passive Money is optional, strict run data. Inspect before cloning can erase
  // forged fields or execute accessors. Ordinary native actions never pay it.
  function validatePassiveMoney(s) {
    if(!s||!('passiveMoney' in s))return;
    var d=Object.getOwnPropertyDescriptor(s,'passiveMoney');
    check(d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value')&&d.value!==undefined&&PassiveMoney&&PassiveMoney.validate(d.value)===true,'Passive Money save needs attention. No balance was changed.');
  }
  function validateFoods(s) {if(!s||!Object.prototype.hasOwnProperty.call(s,'foods'))return;var d=Object.getOwnPropertyDescriptor(s,'foods');check(d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value')&&Foods&&Foods.validate(d.value),'Foods save needs attention. No ticket was spent.');}
  // Retired Wallet metadata is validation-only: never grant, spend or rewrite it.
  // Validate its wrapper before JSON cloning can execute a getter or drop a field.
  function validateLegacyWallet(s) {
    if(!s||!('wallet' in s))return;
    var d=Object.getOwnPropertyDescriptor(s,'wallet');
    check(d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value')&&Wallet&&Wallet.validate(d.value),'Wallet save needs attention. No balance was changed.');
  }
  function frenzyReduction(s){return physicalJoker(s,'frenzy_joker')?100:0;}
  function frenzyView(s,actualLevel,now,nativeNow=now,fallback){
    var reduction=frenzyReduction(s),d=dialgaInfo(s,now),native=s.chargeFrenzy?Frenzy.runInfo(s.frenzy??fallback,s.chargeFrenzy,actualLevel,nativeNow,reduction):Frenzy.info(s.frenzy??fallback,actualLevel,nativeNow,reduction);
    if(d.phase!=='frenzy')return native;
    return {...native,eligible:true,active:true,charge:0,meter:d.remainingMs/5000*native.requirement,durationMs:5000,remainingMs:d.remainingMs,multiplier:1.5,startedAt:s.dialgaBurst.startedAt+3000,expiresAt:s.dialgaBurst.startedAt+8000,origin:'dialga'};
  }
  function frenzyInfo(s,actualLevel,now,nativeNow=now,fallback) {check(validateRunVersion(s),'Run version/mode needs attention.');check(Frenzy,'Load the Frenzy model before the engine.');validateFrenzy(s);return frenzyView(s,actualLevel,now,nativeNow,fallback);}
  function commitFrenzy(s,context,scoringTriggers,scoringCards,chargeTrigger) {
    var receipt,d=dialgaInfo(s,context.now),reduction=frenzyReduction(s);
    if(d.phase==='speed'||d.phase==='frenzy'||d.phase==='clock'){
      // Reserve the entire burst. Preserve the v1 meter and avoid electrical
      // activation under it. The ordinary final scorer applies one boost.
      var info=frenzyView(s,context.actualLevel,context.now);
      receipt={...info,now:context.now,scoringTriggers,charged:0,ignored:scoringTriggers,activationTrigger:null,activated:false};
    }else if(s.chargeFrenzy||physicalJoker(s,'eelecktrik_joker')){
      var turn=Frenzy.commitRun(s.frenzy,s.chargeFrenzy,context.actualLevel,context.now,scoringTriggers,chargeTrigger??null,reduction);receipt=turn.receipt;
      if(turn.native!==undefined)s.frenzy=turn.native;
      if(turn.electrical!==undefined){s.chargeFrenzy=turn.electrical;delete s.charge;}else delete s.chargeFrenzy;
    }else{
      var next=Frenzy.commit(s.frenzy,context.actualLevel,context.now,scoringTriggers,reduction);receipt=next.receipt;
      if(scoringTriggers>0)s.frenzy=next.state;
    }
    receipt.activationCardId=null;
    if(receipt.activationTrigger!==null){var row=scoringCards.find(function(c){return receipt.activationTrigger>=c.firstTrigger&&receipt.activationTrigger<c.firstTrigger+c.triggers;});receipt.activationCardId=row?row.cardId:null;}
    return receipt;
  }
  function potionEffects(s) {return s&&s.potions&&Potions?Potions.effectsAt(s.potions,s.potionNow===undefined?0:s.potionNow):NO_POTIONS;}
  function potionEligible(s) {return s.progressionEnabled===true&&Number.isInteger(s.playerLevel)&&s.playerLevel>=12&&s.playerLevel<=100;}
  function potionCapacity(s) {return Potions&&potionEligible(s)?Potions.capacity(s.playerLevel):2;}
  function potionBossSuppressed(s) {
    var source=s.potionBossDisable,e=s.potions&&Potions&&Potions.current(s.potions,s.potionNow===undefined?0:s.potionNow);
    return !!(source&&source.success&&s.phase==='play'&&s.blindIndex===2&&source.round===s.round&&source.bossId===s.bossId&&e&&Potions.hasEffect(e,'boss_disabler')&&e.uid===source.uid);
  }
  var SUITS = ['S', 'H', 'D', 'C'];
  var SUIT_NAMES = {S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs'};
  var RANK_NAMES = {11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace'};
  var HANDS = {
    high: ['High Card', 5, 1, 10, 1], pair: ['Pair', 10, 2, 15, 1],
    two_pair: ['Two Pair', 20, 2, 20, 1], three: ['Three of a Kind', 30, 3, 20, 2],
    straight: ['Straight', 30, 4, 30, 3], flush: ['Flush', 35, 4, 15, 2],
    full_house: ['Full House', 40, 4, 25, 2], four: ['Four of a Kind', 60, 7, 30, 3],
    straight_flush: ['Straight Flush', 100, 8, 40, 4], five: ['Five of a Kind', 120, 12, 35, 3],
    flush_house: ['Flush House', 140, 14, 40, 4], flush_five: ['Flush Five', 160, 16, 50, 3],
    double_triple: ['Double-Triple of a Kind', 120, 10, 20, 4], six: ['Six of a Kind', 150, 10, 30, 3],
    three_pairs: ['Three Pairs', 100, 8, 25, 2], quad_house: ['Quad House', 180, 14, 35, 4],
    seven_straight: ['Seven-Card Straight', 160, 12, 35, 4], seven: ['Seven of a Kind', 260, 24, 50, 5],
    eight_flush: ['Eight-Card Flush', 220, 18, 45, 4], eight_straight: ['Eight-Card Straight', 240, 20, 50, 5]
  };
  // Pair Ban (v19-81): every hand that needs a pair stops existing.
  var PAIR_BAN_HANDS={pair:1,two_pair:1,three:1,full_house:1,four:1,five:1,six:1,seven:1,three_pairs:1,double_triple:1,quad_house:1,flush_house:1,flush_five:1};
  var PAIR_BAN_JOKERS={jolly_joker:1,zany_joker:1,mad_joker:1,crazy_joker:1,droll_joker:1,sly_joker:1,wily_joker:1,clever_joker:1,devious_joker:1,crafty_joker:1,the_duo:1,the_trio:1,the_family:1,spare_trousers:1,sidestepper:1,mantis_shrimp:1,glass_mantis:1,fused_carnival_king:1,twin_compass:1,house_bell:1,the_army:1,four_bug:1,five_bug:1,flush_house_bug:1,six_bug:1};
  function pairBanActive(s){return !!(s&&s.vouchers&&s.vouchers.pair_ban);}
  function pairBanHand(key){return !!PAIR_BAN_HANDS[key];}
  function pairBanJoker(id){return !!PAIR_BAN_JOKERS[id];}
  var ENHANCEMENTS = {
    bonus: 'Bonus: +30 Chips when scored.', mult: 'Mult: +4 Mult when scored.',
    wild: 'Wild: counts as every suit, but retains its rank.',
    glass: 'Glass: X2 Mult when scored; 1 in 4 chance to break after the hand.',
    steel: 'Steel: X1.5 Mult while held in hand.',
    stone: 'Stone: +50 Chips; no rank or suit; always scores when played.',
    gold: 'Gold: $3 if held at the end of a winning round.',
    lucky: 'Lucky: independent 1 in 5 chance for +20 Mult and 1 in 15 chance for $20 each scoring trigger.',
    chitin: 'Chitin: +40 Chips when scored and never cut by a Boss; keeps rank and suit; cannot be debuffed; +1 Mult while held in hand.',
    anyrank: 'Any rank: counts as every rank when the hand is classified; keeps its printed rank for Chips and rank effects.',
    echo: 'Echo: retriggers this card once when scored.',
    mosaic: 'Mosaic: +8 Chips and +2 Mult for each distinct suit among the scored cards.',
    cursed: 'Cursed: X2.5 Mult when scored; loses $1 at scoring if your Bank has at least $1.'
  };
  // Bug Pack only: Chitin never enters the native random enhancement rolls, so
  // standard packs, Illusion and the Hanged-Man style Tarots keep their pools.
  var ROLL_ENHANCEMENTS=['bonus','mult','wild','glass','steel','stone','gold','lucky','anyrank','echo','mosaic','cursed'];
  var EDITIONS = {foil: 'Foil: +50 Chips when scored.', holo: 'Holographic: +10 Mult when scored.', poly: 'Polychrome: X1.5 Mult when scored.', negative: 'Negative: +1 inventory slot for this item, or +1 hand size while in your deck.', ghost: 'Ghost: +40 Chips and +5 Mult when scored (+30 Chips and +3 Mult on a Joker).', prism: 'Prism: retriggers this card once when scored (X1.25 Mult on a Joker).'};
  var SEALS = {red: 'Red Seal: retriggers this card once, including held-in-hand effects.', blue: 'Blue Seal: creates the Planet for the last played hand when held at round end, if there is room.', gold: 'Gold Seal: earns $3 each time this card scores.', purple: 'Purple Seal: creates a random Tarot when discarded, if there is room.', green: 'Green Seal: earns $2 when discarded and $1 when held at round end.', silver: 'Silver Seal: +15 Chips and +1 Mult each time this card scores.'};
  // Vanilla cumulative stakes / Ante 1-8 tables:
  // https://balatrowiki.org/w/Stakes and /w/Blinds_and_Antes#List_of_Antes
  var STAKE_TARGETS = [
    [300,800,2000,5000,11000,20000,35000,50000],
    [300,900,2600,8000,20000,36000,60000,100000],
    [300,1000,3200,9000,25000,60000,110000,200000]
  ];
  var stakes = [
    ['white','White Stake','#eeeeee','Base difficulty.'],
    ['red','Red Stake','#dd554d','Small Blinds give no reward money; unused hands and interest still pay.'],
    ['green','Green Stake','#5aa574','Required scores scale faster each Ante.'],
    ['black','Black Stake','#555563','Shop and Buffoon Jokers can be Eternal: cannot be sold or destroyed.'],
    ['blue','Blue Stake','#5597ee','-1 discard every round.'],
    ['purple','Purple Stake','#a678d6','Required scores scale faster again each Ante.'],
    ['orange','Orange Stake','#ee9548','Shop and Buffoon Jokers can be Perishable: debuffed after 5 winning rounds.'],
    ['gold','Gold Stake','#e4bd44','Shop and Buffoon Jokers can be Rental: cost $1 up front and $3 at each round end.'],
    ['sapphire','Sapphire Stake','#63aaf4','All Gold rules; required scores are 20% higher. Unlocks at player Level 29.'],
    ['obsidian','Obsidian Stake','#464055','All Gold rules; required scores are 50% higher and -1 hand each round. Unlocks at player Level 29.'],
    ['opal','Opal Stake','#b8e6d2','All Gold rules; required scores are 75% higher and -1 hand each round. Unlocks at player Level 29.']
  ].map(function(d,i){return {id:d[0],name:d[1],colour:d[2],description:d[3],index:i,xpTenths:10+i,smallBlindReward:i>=1?0:3,discardPenalty:i>=4?1:0,eternal:i>=3,perishable:i>=6,rental:i>=7,anteTargets:STAKE_TARGETS[i>=5?2:i>=2?1:0].slice()};});
  stakes.slice(8).forEach(function(d){d.anteTargets=d.anteTargets.map(function(n){return Math.ceil(n*(d.index===8?1.2:d.index===10?1.75:1.5));});d.handPenalty=d.index===9||d.index===10?1:0;d.unlockLevel=29;});
  var stakeById={};stakes.forEach(function(d){stakeById[d.id]=d;});
  function runStake(s) {return Object.prototype.hasOwnProperty.call(stakeById,s.stake)?stakeById[s.stake]:stakes[0];} // Pre-stake saves are White.
  var decks = [
    ['red', 'Red Deck', '#dd554d', '+1 discard every round.'], ['blue', 'Blue Deck', '#5597ee', '+1 hand every round.'],
    ['yellow', 'Yellow Deck', '#e4bd44', 'Start with $10 extra.'], ['green', 'Green Deck', '#5aa574', 'No interest. At cashout, earn $2 per remaining hand and $1 per remaining discard.'],
    ['black', 'Black Deck', '#555563', '+1 Joker slot; -1 hand every round.'], ['magic', 'Magic Deck', '#a678d6', 'Start with Crystal Ball and two copies of The Fool.'],
    ['nebula', 'Nebula Deck', '#547cbb', 'Start with Telescope; -1 consumable slot.'], ['ghost', 'Ghost Deck', '#bac8cb', 'Spectral cards may appear in the shop. Start with Hex.'],
    ['abandoned', 'Abandoned Deck', '#ad8d68', 'Start with 40 cards: no Jacks, Queens or Kings.'], ['checkered', 'Checkered Deck', '#9daab7', 'Start with 26 Spades and 26 Hearts.'],
    ['zodiac', 'Zodiac Deck', '#b68ac9', 'Start with Tarot Merchant, Planet Merchant and Overstock.'], ['painted', 'Painted Deck', '#d79081', '+2 hand size; -1 Joker slot.'],
    ['anaglyph', 'Anaglyph Deck', '#6cb7ba', 'Gain a Double Tag after each Boss Blind.'], ['plasma', 'Plasma Deck', '#9b8bdd', 'Balance Chips and Mult to their average before multiplication. Blind requirements are doubled.'],
    ['erratic', 'Erratic Deck', '#bbab79', 'Starting ranks and suits are randomized by the saved seed.'],
    ['copper','Copper Deck','#bd8b61','Earn $2 extra at every winning round cashout.'],
    ['scholar','Scholar Deck','#718fd9','Every poker hand starts at Level 2.'],
    ['twilight','Twilight Deck','#a18bd5','+1 hand size and +1 consumable slot.'],
    ['prism','Prism Deck','#76cfc6','All 52 starting cards are Wild: they count as every suit.'],
    ['sprout','Sprout Deck','#86b66c','All starting ranks 2–5 are Bonus cards: +30 Chips when scored.'],
    ['bugs','Bug Deck','#8f9d3a','Start with 4 Chitin cards. Their ranks and suits come from the seed.'],
    ['study','Study Deck','#c8b04a','+3 hand size. Every card asks a French Unit 7 question before it scores: a right answer keeps it scoring, adds +5 Chips and raises its colour; a wrong answer benches it for the round and raises the Blind target by 1% each time.'],
    ['runic','Runic Deck','#6fc4a8','Start with a random Rune. The first shop always offers a Rune Pack.'],
    ['duet','Duet Deck','#e7a0c7','Start with a Joker and a Lusty Joker. Fused Jokers start at Level 3.'],
    ['xp','XP Deck','#59c7f2','Balatro XP ×3 from every XP award. All Blind requirements are 5× higher.'],
    ['critical','Critical Deck','#d94f6a','Every scoring card has a flat 10% crit chance. Interest is $1 per $10. Everything costs double. Jokers cannot be fused.'],
    ['inflated','Inflated-Interest Deck','#e5b34a','Start with an Eternal Compound Interest ($$$) and $0. Money income is divided by 3. Jokers cost 1.4× and sell for 0.6×.'],
    ['negative','Negative Deck','#8d62d8','Every Joker and consumable obtained is Negative, and every playing card starts Negative (+1 hand size each). Only 1 hand and no discards each round. Each hand score is divided by 10.'],
    ['yanma','Yanma Deck','#3fa66b','Start with 3 Yanma Jokers. Cards are only 3s and 6s with +1 Extra Chip. 3 hands, 6 discards, hand size 6, 6 Joker slots and 3 consumable slots. Every shop has 3 card slots and 3 Booster Packs; packs offer 3 choices. Jokers cost $3 or $6, all Joker values are 3 or 6, and poker hands start at Level 3 or 6. Interest is $6 per $36 held, capped at $36. Antimatter never appears; Oops! All 6s appears 36% more often.'],
    ['krill','Krill Deck','#f08a3c','Hand size is locked at 4 — one card per krill leg. Every card, Joker and consumable is 10% likely to be Negative (seeded).']
  ].map(function (d) { return {id: d[0], name: d[1], colour: d[2], description: d[3]}; });
  decks.slice(15).forEach(function(d){d.unlockLevel=29;});
   // The Study Deck is new in v19-26·z, so it belongs to the level-45 set: the
   // level-29 patch note is history and still lists the six decks it shipped.
   decks.forEach(function(d){if(d.id==='study')d.unlockLevel=45;});
  // Only selection/presentation expands; the original catalog remains the
  // fixed Completionist deck set and the previous-deck unlock chain.
  const COLOURFUL=Object.freeze({id:'colourful',name:'Colourful Deck',colour:'#bb83d4',unlockRank:RANK_COLOURFUL,description:'Each new playing card has a 1 in 3 chance of a colour. Red + green, blue + orange and yellow + purple each multiply base Mult by 1.5 per scored pair.'});
  const COLOURFUL_HUES=Object.freeze(['red','green','blue','orange','yellow','purple']);
  const playableDecks=Object.freeze(decks.concat(COLOURFUL));
  function deckDefinition(id){return playableDecks.find(function(d){return d.id===id;});}
  // Enhanced decks are a NEW-run contract. Missing snapshot always means the
  // historical deck, even after the live player-level sync passes Level 45.
  var DECK45_DESCRIPTIONS={red:'+2 discards every round.',blue:'+2 hands every round.',yellow:'Start with $20 extra.',green:'No interest. At winning cashout earn $3 per remaining hand, $2 per remaining discard, and $1 extra per completed round.',black:'+2 Joker slots; -1 hand size. No hand-count penalty.',magic:'Start with Omen Globe, Crystal Ball and two copies of The Fool.',nebula:'Start with Telescope and Observatory; no consumable-slot penalty.',ghost:'Exactly 20% of ordinary shop shelf selections are Spectral. Start with Hex and Ankh.',abandoned:'Start with Ride the Bus and 40 cards: no Jacks, Queens or Kings.',checkered:'Start with exactly 80 cards: 40 Hearts and 40 Spades. Each suit adds A, K, Q, J, 10 through 2, A to its original 26 cards.',zodiac:'Start with Tarot Merchant, Tarot Tycoon, Planet Merchant, Planet Tycoon, Overstock, Overstock Plus, Reroll Surplus and Reroll Glut.',painted:'+3 hand size; -1 Joker slot.',anaglyph:'Gain two Double Tags after each real Boss Blind.',plasma:'Balance Chips and Mult to their average before multiplication. Normal Blind requirements.',erratic:'The saved seed independently sets starting hands, discards, hand size, Joker slots, consumable slots and Bank to 1–10 each; ranks and suits are randomized separately.',copper:'Earn $5 extra at every winning round cashout.',scholar:'Every poker hand, including custom hands, starts at Level 3.',twilight:'+2 hand size and +2 consumable slots.',prism:'All 52 starting cards are Wild. Start with The Tribe.',sprout:'Starting ranks 2–10 are Bonus cards: +30 Chips when scored.',bugs:'Start with 8 Chitin cards. Their ranks and suits come from the seed.',study:'+3 hand size. Every card asks a French Unit 7 question before it scores: a right answer keeps it scoring, adds +5 Chips and raises its colour; a wrong answer benches it for the round and raises the Blind target by 1% each time.',runic:'Start with two random Runes. The first shop always offers a Rune Pack.',duet:'Start with a Joker and a Lusty Joker. Fused Jokers start at Level 3.',xp:'Balatro XP ×3 from every XP award. All Blind requirements are 5× higher.',critical:'Every scoring card has a flat 10% crit chance. Interest is $1 per $10. Everything costs double. Jokers cannot be fused.',inflated:'Start with an Eternal Compound Interest ($$$) and $0. Money income is divided by 3. Jokers cost 1.4× and sell for 0.6×.',negative:'Every Joker and consumable obtained is Negative, and every playing card starts Negative (+1 hand size each). Only 1 hand and no discards each round. Each hand score is divided by 10.',yanma:'Start with 3 Yanma Jokers. Every card is a 3 or 6 with +1 Extra Chip. 3 hands, 6 discards, hand size 6, 6 Joker slots, 3 consumable slots, 3 shop card slots and 3 Booster Packs; packs offer 3 choices. Joker prices are $3 or $6 and all Joker values are 3 or 6. Poker hands start at Level 3 or 6. Interest is $6 per $36 held, capped at $36. Antimatter never appears; Oops! All 6s appears 36% more often.',krill:'Hand size is locked at 4 — one card per krill leg. Every card, Joker and consumable is 10% likely to be Negative (seeded). No level, potion, voucher, Joker or card effect can add a fifth.'};
  var ERRATIC_KEYS=['hands','discards','handSize','jokerSlots','consumableSlots','money'];
  function dataFields(value,keys){if(!value||typeof value!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(value)))return false;var names=Reflect.ownKeys(value);return names.length===keys.length&&names.every(function(k){var d=Object.getOwnPropertyDescriptor(value,k);return keys.indexOf(k)>=0&&d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value');});}
  function validateDeckProfile(s){try{if(!s||!('deckProfile' in s))return true;var d=Object.getOwnPropertyDescriptor(s,'deckProfile');if(!d||!d.enumerable||!Object.prototype.hasOwnProperty.call(d,'value'))return false;var p=d.value,erratic=s.deckId==='erratic';return dataFields(p,['version','startingLevel','deckId'].concat(erratic?['stats']:[]))&&p.version===1&&Number.isInteger(p.startingLevel)&&p.startingLevel>=45&&p.startingLevel<=100&&p.deckId===s.deckId&&Object.prototype.hasOwnProperty.call(DECK45_DESCRIPTIONS,p.deckId)&&(!erratic||dataFields(p.stats,ERRATIC_KEYS)&&ERRATIC_KEYS.every(function(k){return Number.isInteger(p.stats[k])&&p.stats[k]>=1&&p.stats[k]<=10;}));}catch(_){return false;}}
  function enhancedDeck(s){check(validateDeckProfile(s),'Deck starting profile needs attention. No run was changed.');return !!s&&Object.prototype.hasOwnProperty.call(s,'deckProfile');}
  function erraticStats(s){return enhancedDeck(s)&&s.deckId==='erratic'?s.deckProfile.stats:null;}
  function deckDescription(id,levelOrRun){var d=deckDefinition(id);check(d,'Choose a valid deck.');var enhanced=typeof levelOrRun==='number'?Number.isInteger(levelOrRun)&&levelOrRun>=45&&levelOrRun<=100:enhancedDeck(levelOrRun);return enhanced&&d!==COLOURFUL?DECK45_DESCRIPTIONS[id]:d.description;}
  var jokers = [];
  function J(id, name, rarity, price, description) { jokers.push({id: id, name: name, rarity: rarity, price: price, description: description}); }
  J('joker', 'Joker', 'common', 2, '+4 Mult.');
  [['greedy_joker','Greedy Joker','D'],['lusty_joker','Lusty Joker','H'],['wrathful_joker','Wrathful Joker','S'],['gluttonous_joker','Gluttonous Joker','C']].forEach(function (x) { J(x[0], x[1], 'common', 5, '+3 Mult for each scoring '+SUIT_NAMES[x[2]]+' card.'); });
  [['jolly_joker','Jolly Joker','Pair',8],['zany_joker','Zany Joker','Three of a Kind',12],['mad_joker','Mad Joker','Two Pair',10],['crazy_joker','Crazy Joker','Straight',12],['droll_joker','Droll Joker','Flush',10]].forEach(function (x) { J(x[0], x[1], 'common', 4, '+'+x[3]+' Mult if played hand contains '+x[2]+'.'); });
  [['sly_joker','Sly Joker','Pair',50],['wily_joker','Wily Joker','Three of a Kind',100],['clever_joker','Clever Joker','Two Pair',80],['devious_joker','Devious Joker','Straight',100],['crafty_joker','Crafty Joker','Flush',80]].forEach(function (x) { J(x[0], x[1], 'common', 4, '+'+x[3]+' Chips if played hand contains '+x[2]+'.'); });
  J('half_joker','Half Joker','common',5,'+20 Mult if 3 or fewer cards are played.');
  J('joker_stencil','Joker Stencil','uncommon',8,'X1 Mult for each empty Joker slot; Joker Stencils also count as empty. Minimum X1.');
  J('four_fingers','Four Fingers','uncommon',7,'Flushes and Straights can be made with 4 cards.');
  J('mime','Mime','uncommon',5,'Retrigger all held-in-hand card effects once.');
  J('echo_joker','Echo','uncommon',8,'Retriggers the first card played each hand.');
  J('credit_card','Credit Card','common',1,'Purchases may put you up to $20 in debt.');
  J('banner','Banner','common',5,'+30 Chips for each remaining discard.');
  J('mystic_summit','Mystic Summit','common',5,'+15 Mult when no discards remain.');
  J('loyalty_card','Loyalty Card','uncommon',5,'X4 Mult every sixth hand played while owned.');
  J('eight_ball','8 Ball','common',5,'Each scoring 8 has a 1 in 4 chance to create a Tarot, if there is room.');
  J('misprint','Misprint','common',4,'Random +0 to +23 Mult each hand, using the saved random stream.');
  J('raised_fist','Raised Fist','common',5,'The rightmost lowest-ranked card held in hand adds twice its rank chip value to Mult on each held trigger. Ace ranks high.');
  J('chaos_the_clown','Chaos the Clown','common',4,'One free shop reroll each shop, per copy.');
  J('fibonacci','Fibonacci','uncommon',8,'Each scoring Ace, 2, 3, 5 or 8 gives +8 Mult.');
  J('steel_joker','Steel Joker','uncommon',7,'X1 Mult plus X0.2 for every Steel card in your full deck.');
  J('scary_face','Scary Face','common',4,'Each scoring face card gives +30 Chips.');
  J('abstract_joker','Abstract Joker','common',4,'+3 Mult for each owned Joker, including this one.');
  J('delayed_gratification','Delayed Gratification','common',4,'If no discards were used this round, earn $2 per remaining discard at cashout.');
  J('hack','Hack','uncommon',6,'Retrigger each scoring 2, 3, 4 and 5 once.');
  J('pareidolia','Pareidolia','uncommon',5,'All ranked cards are considered face cards. Stone cards have no rank.');
  J('gros_michel','Gros Michel','common',5,'+15 Mult. 1 in 6 chance to be destroyed at round end; then Cavendish can appear.');
  J('even_steven','Even Steven','common',4,'Each scoring 2, 4, 6, 8 or 10 gives +4 Mult.');
  J('odd_todd','Odd Todd','common',4,'Each scoring Ace, 3, 5, 7 or 9 gives +31 Chips.');
  J('scholar','Scholar','common',4,'Each scoring Ace gives +20 Chips and +4 Mult.');
  J('business_card','Business Card','common',4,'Each scoring face card has a 1 in 2 chance to earn $2.');
  J('supernova','Supernova','common',5,'Add the number of times this poker hand has been played this run to Mult, including the current hand.');
  J('ride_the_bus','Ride the Bus','common',6,'Gain +1 Mult per consecutive hand without a scoring face card. Resets when a face card scores.');
  J('space_joker','Space Joker','uncommon',5,'1 in 4 chance to level up the played poker hand before scoring.');
  J('egg','Egg','common',4,'Gain $3 extra sell value at each round end.');
  J('burglar','Burglar','uncommon',6,'At the start of each Blind, gain +3 hands and lose all discards.');
  J('blackboard','Blackboard','uncommon',6,'X3 Mult if every card held in hand is a Spade or Club. Wild counts as black; Stone does not.');
  J('runner','Runner','common',5,'Gains +15 Chips when played hand contains a Straight. Starts at +0 Chips.');
  J('ice_cream','Ice Cream','common',5,'Starts at +100 Chips; loses 5 Chips after each played hand. Disappears at 0.');
  J('dna','DNA','rare',8,'If first hand of the round is a single card, permanently copy that card into your hand and deck.');
  J('splash','Splash','common',3,'Every played card counts in scoring, not only the poker hand.');
  J('blue_joker','Blue Joker','common',5,'+2 Chips per card in your whole deck.');
  J('sixth_sense','Sixth Sense','uncommon',6,'If first hand is a single 6, destroy it and create a Spectral card if there is room.');
  J('constellation','Constellation','uncommon',6,'Starts at X1 Mult; gains X0.1 whenever you use a Planet.');
  J('hiker','Hiker','uncommon',5,'Every scoring card permanently gains +5 Chips each time it triggers.');
  J('faceless_joker','Faceless Joker','common',4,'Earn $5 when discarding at least 3 face cards together.');
  J('green_joker','Green Joker','common',4,'Gain +1 Mult per played hand; lose 1 Mult per discard action. Cannot go below 0.');
  J('superposition','Superposition','common',4,'Create a Tarot if the played hand contains a Straight and an Ace, if there is room.');
  J('to_do_list','To Do List','common',4,'Earn $4 when the specified hand is played. Target changes after each round. Inspect targetHand.');
  J('cavendish','Cavendish','common',4,'X3 Mult. 1 in 1000 chance to be destroyed at round end. Only available after Gros Michel goes extinct.');
  J('card_sharp','Card Sharp','uncommon',6,'X3 Mult if this poker hand was already played this round.');
  J('red_card','Red Card','common',5,'Gain +3 Mult whenever you skip the remaining choices in a Booster Pack.');
  J('madness','Madness','uncommon',7,'At Small/Big Blind start, gains X0.5 Mult and destroys a random other Joker if one exists. Starts at X1.');
  J('square_joker','Square Joker','common',4,'Gain +4 Chips whenever exactly 4 cards are played.');
  J('seance','Séance','uncommon',6,'Create a Spectral card when a Straight Flush is played, if there is room.');
  J('riff_raff','Riff-Raff','common',6,'At Blind start, create up to 2 Common Jokers if there is room.');
  J('vampire','Vampire','uncommon',7,'Before scoring, remove enhancements from scoring cards. Gain X0.1 Mult per enhancement removed; starts at X1.');
  J('shortcut','Shortcut','uncommon',7,'Straights may contain gaps of one rank (for example 2, 4, 6, 8, 10).');
  J('hologram','Hologram','uncommon',7,'Starts at X1 Mult; gains X0.25 each time a playing card is added to your deck.');
  J('vagabond','Vagabond','rare',8,'Create a Tarot when a hand is played with $4 or less, if there is room.');
  J('baron','Baron','rare',8,'Each King held in hand gives X1.5 Mult.');
  J('cloud_nine','Cloud 9','uncommon',7,'Earn $1 per 9 in your full deck at round end.');
  J('rocket','Rocket','uncommon',6,'Earn $1 at round end; payout grows by $2 after each Boss Blind.');
  J('midas_mask','Midas Mask','uncommon',7,'Before scoring, turn all scoring face cards into Gold cards.');
  J('luchador','Luchador','uncommon',5,'Sell during a Boss Blind to disable its effect for this Blind.');
  J('photograph','Photograph','common',5,'The first scoring face card gives X2 Mult each time it triggers.');
  J('gift_card','Gift Card','uncommon',6,'At round end, all Jokers and consumables gain $1 extra sell value.');
  J('turtle_bean','Turtle Bean','uncommon',6,'Starts at +5 hand size, losing 1 after each round. Disappears at 0.');
  J('erosion','Erosion','uncommon',6,'+4 Mult per card below your starting deck size.');
  J('reserved_parking','Reserved Parking','common',6,'Each face card held in hand has a 1 in 2 chance to earn $1 on each held trigger.');
  J('mail_in_rebate','Mail-In Rebate','common',4,'Earn $5 per discarded card of its target rank. Rank changes after each round. Inspect targetRank.');
  J('to_the_moon','To the Moon','uncommon',5,'Double the normal capped interest payout (each copy adds another normal payout). Does not override Green Deck.');
  J('hallucination','Hallucination','common',4,'1 in 2 chance to create a Tarot when opening a Booster Pack, if there is room.');
  J('fortune_teller','Fortune Teller','common',6,'+1 Mult for every Tarot used this run.');
  J('juggler','Juggler','common',4,'+1 hand size.');
  J('drunkard','Drunkard','common',4,'+1 discard each round.');
  J('stone_joker','Stone Joker','uncommon',6,'+25 Chips for every Stone card in your full deck.');
  J('golden_joker','Golden Joker','common',6,'Earn $4 at round end.');
  J('lucky_cat','Lucky Cat','uncommon',6,'Starts at X1 Mult; gains X0.25 whenever a Lucky card successfully triggers either reward.');
  J('baseball_card','Baseball Card','rare',8,'Each owned Uncommon Joker gives X1.5 Mult after its own scoring effect.');
  J('bull','Bull','uncommon',6,'+2 Chips per dollar you have; debt grants no Chips.');
  J('diet_cola','Diet Cola','uncommon',6,'Selling this Joker grants a Double Tag.');
  J('trading_card','Trading Card','uncommon',6,'If the first discard of the round contains exactly 1 card, destroy it and earn $3.');
  J('flash_card','Flash Card','uncommon',5,'Gain +2 Mult every time you reroll the shop.');
  J('popcorn','Popcorn','common',5,'Starts at +20 Mult; loses 4 Mult after each round. Disappears at 0.');
  J('spare_trousers','Spare Trousers','uncommon',6,'Gain +2 Mult whenever played hand contains Two Pair.');
  J('ramen','Ramen','uncommon',6,'Starts at X2 Mult; loses X0.01 per discarded card. Disappears at X1.');
  J('walkie_talkie','Walkie Talkie','common',4,'Each scoring 10 or 4 gives +10 Chips and +4 Mult.');
  J('seltzer','Seltzer','uncommon',6,'Retrigger every scoring card once for 10 played hands, then disappears. In the Ocean: 20 hands.');
  J('castle','Castle','uncommon',6,'Gain +3 Chips per discarded card of its target suit. Suit changes each round. Inspect targetSuit.');
  J('smiley_face','Smiley Face','common',4,'Each scoring face card gives +5 Mult.');
  J('campfire','Campfire','rare',9,'Starts at X1 Mult; gains X0.25 per sold card/Joker/consumable. Resets after defeating a Boss Blind.');
  J('golden_ticket','Golden Ticket','common',5,'Each scoring Gold card earns $4.');
  J('mr_bones','Mr. Bones','uncommon',5,'Prevents death if at least 25% of the Blind target was scored. Self-destructs and allows cashout.');
  J('acrobat','Acrobat','uncommon',6,'X3 Mult on the last hand of the round.');
  J('sock_and_buskin','Sock and Buskin','uncommon',6,'Retrigger all scoring face cards once.');
  J('swashbuckler','Swashbuckler','common',4,'Add the total sell value of all other Jokers to Mult.');
  J('troubadour','Troubadour','uncommon',6,'+2 hand size; -1 hand each round.');
  J('certificate','Certificate','uncommon',6,'At Blind start, add a random playing card with a random Seal to your hand.');
  J('smeared_joker','Smeared Joker','uncommon',7,'Hearts and Diamonds count as the same suit; Spades and Clubs count as the same suit.');
  J('throwback','Throwback','uncommon',6,'X1 Mult plus X0.25 per Blind skipped this run.');
  J('hanging_chad','Hanging Chad','common',4,'Retrigger the first scoring card twice.');
  J('rough_gem','Rough Gem','uncommon',7,'Each scoring Diamond earns $1.');
  J('bloodstone','Bloodstone','uncommon',7,'Each scoring Heart has a 1 in 2 chance to give X1.5 Mult.');
  J('arrowhead','Arrowhead','uncommon',7,'Each scoring Spade gives +50 Chips.');
  J('onyx_agate','Onyx Agate','uncommon',7,'Each scoring Club gives +7 Mult.');
  J('glass_joker','Glass Joker','uncommon',6,'Starts at X1 Mult; gains X0.75 for every Glass card destroyed.');
  J('showman','Showman','uncommon',5,'Duplicate Jokers and consumables may appear in shops and packs.');
  J('flower_pot','Flower Pot','uncommon',6,'X3 Mult if scoring cards can supply all four suits. Each Wild card supplies one missing suit.');
  J('wee_joker','Wee Joker','rare',8,'Gain +8 Chips whenever a 2 scores.');
  J('merry_andy','Merry Andy','uncommon',7,'+3 discards each round; -1 hand size.');
  J('oops_all_sixes','Oops! All 6s','uncommon',4,'Double every listed probability. Multiple copies stack; probabilities cap at 100%.');
  J('seeing_double','Seeing Double','uncommon',6,'X2 Mult if scoring cards include a Club and a card of another suit. Requires two different cards.');
  J('hit_the_road','Hit the Road','rare',8,'Gain X0.5 Mult per discarded Jack this round. Starts at X1 and resets each round.');
  [['the_duo','The Duo','Pair',2],['the_trio','The Trio','Three of a Kind',3],['the_family','The Family','Four of a Kind',4],['the_order','The Order','Straight',3],['the_tribe','The Tribe','Flush',2]].forEach(function (x) { J(x[0],x[1],'rare',8,'X'+x[3]+' Mult if played hand contains '+x[2]+'.'); });
  J('stuntman','Stuntman','rare',7,'+250 Chips; -2 hand size.');
  J('satellite','Satellite','uncommon',6,'Earn $1 per unique Planet type used this run at round end.');
  J('shoot_the_moon','Shoot the Moon','common',5,'Each Queen held in hand gives +13 Mult.');
  J('drivers_license',"Driver's License",'rare',7,'X3 Mult if at least 16 playing cards in your deck are enhanced.');
  J('cartomancer','Cartomancer','uncommon',6,'Create a Tarot at Blind start if there is room.');
  J('astronomer','Astronomer','uncommon',8,'Planet cards and Celestial Packs in the shop are free.');
  J('burnt_joker','Burnt Joker','rare',8,'Level up the poker hand of the first discard each round.');
  J('bootstraps','Bootstraps','uncommon',7,'+2 Mult for each $5 you have; debt grants no Mult.');
  J('canio','Canio','legendary',20,'Starts at X1 Mult; gains X1 when a face card is destroyed.');
  J('triboulet','Triboulet','legendary',20,'Each scoring King or Queen gives X2 Mult.');
  J('yorick','Yorick','legendary',20,'Starts at X1 Mult; gains X1 for every 23 cards discarded while owned.');
  J('chicot','Chicot','legendary',20,'Disables every Boss Blind while owned.');
  J('perkeo','Perkeo','legendary',20,'When leaving the shop, create a Negative copy of a random held consumable. Negative copies grant their own slot.');
  J('ceremonial_dagger','Ceremonial Dagger','uncommon',6,'At Blind start, destroy the Joker immediately to its right and permanently add twice that Joker\'s sell value to Mult.');
  J('marble_joker','Marble Joker','uncommon',6,'At Blind start, permanently add a Stone card to the shuffled draw pile.');
  J('dusk','Dusk','uncommon',5,'Retrigger all scoring cards once on the final hand of the round.');
  J('ancient_joker','Ancient Joker','rare',8,'Each scoring card of its target suit gives X1.5 Mult. Suit changes after each round; inspect targetSuit.');
  J('obelisk','Obelisk','rare',8,'Starts at X1 Mult. Gain X0.2 per consecutive hand that is not tied for your most-played hand before playing; resets to X1 when you play a most-played hand.');
  J('the_idol','The Idol','uncommon',6,'Scoring cards of the target rank and suit each give X2 Mult. Target is chosen from ranked cards in your deck after each round; inspect targetRank and targetSuit.');
  J('matador','Matador','uncommon',7,'Earn $8 when a would-score card is debuffed by a Boss, the Boss blocks this hand, The Arm lowers its level, The Flint halves base score, or The Ox takes money. The Hook, The Tooth, face-down effects and large targets do not trigger it.');
  J('invisible_joker','Invisible Joker','rare',8,'After 2 winning rounds, sell to duplicate a random other Joker if there is room. Negative edition is not copied.');
  // Compatibility lists: https://balatrowiki.org/w/Eternal and /w/Perishable
  var NO_ETERNAL=['gros_michel','ice_cream','cavendish','luchador','turtle_bean','diet_cola','popcorn','ramen','seltzer','mr_bones','invisible_joker','mothim'];
  var NO_PERISHABLE=['ceremonial_dagger','ride_the_bus','runner','constellation','green_joker','red_card','madness','square_joker','vampire','hologram','rocket','obelisk','lucky_cat','flash_card','spare_trousers','castle','glass_joker','wee_joker','venipede_joker','mantis'];
  NO_PERISHABLE=NO_PERISHABLE.concat(['dragonfly','caterpillar','queen_ant']);
  // Released only after all 43 direct copy-event acceptance groups passed.
  J('blueprint','Blueprint','rare',10,'Copies compatible abilities of the Joker immediately to the right. Keeps its own edition, rarity and stickers; never copies private counter growth.');
  J('brainstorm','Brainstorm','rare',10,'Copies compatible abilities of the physical leftmost Joker. Keeps its own edition, rarity and stickers; self-copy and loops have no effect.');
  // Coin prices are one-time profile unlocks, NOT run money or free ownership.
  // Native150 retain their order and original acquisition pool/distributions.
  [
    ['big_spender','The Big Spender','uncommon',6,500,'Adds +1 Mult per $5 of current debt, rounded down. Checks money live; nonnegative money gives +0.'],
    ['krillistic','Krillionistic','rare',8,2000,'Starts at +0 Chips. Each scoring rank 10 or rank 3 permanently adds +10 Chips per trigger, including retriggers. Stone and debuffed cards do not count. Copies score the current Chips without extra growth. In the Ocean: Chips ×3 (growth stays +10).'],
    ['double_green_joker','The Double Green Joker','uncommon',6,1000,'Starts at +0 Mult. Gain +2 per played hand; lose 2 per discard action, minimum 0. Copies score current Mult without extra growth.'],
    ['triplet_rhythm','Triplet Rhythm','uncommon',6,200,'X3 Mult only when exactly 3 cards are played and all are rank 3. Stone cards have no rank. Applies in the independent Joker phase.'],
    ['critical_joker','Critical Joker','rare',8,1000,'Each actual scoring-card trigger has a 1 in 25 chance to CRIT for X2 current Mult. Retriggers and compatible copies roll separately; listed probability modifiers apply.'],
    ['royal_joker','Royal Joker','rare',8,2000,'+30 Mult if the actual played hand contains all five ranks 10, Jack, Queen, King and Ace of one effective suit (Royal Flush). Wild and suit modifiers apply; Stone has no rank or suit.'],
    ['dragon','Dragon','rare',8,5000,'+400 Chips if the actual played hand contains all five ranks 10, Jack, Queen, King and Ace of one effective suit (Royal Flush). Wild and suit modifiers apply; Stone has no rank or suit.'],
    ['venipede_joker','Venipede Joker','uncommon',6,1000,'Starts at +0 Mult. Each scored rank 5 permanently adds +2 Mult per trigger, including retriggers. Stone and debuffed cards do not count. Copies score the current Mult without extra growth.'],
    ['mantis','Mantis','common',4,500,'Starts at +0 Chips. Each scored rank 6 permanently adds +6 Chips per trigger, including retriggers. Stone and debuffed cards do not count. Copies score the current Chips without extra growth.'],
    ['mothim','Mothim','rare',8,1000,'Starts with 3 HP. Manually attack an active Boss Blind during play: spend 1 HP to disable its ability for this Blind, not defeat it. At 0 HP, sell normally for its sell value. Cannot be Eternal or copied by Blueprint/Brainstorm.'],
    ['big_credit_card','The Big Credit Card','uncommon',6,500,'Purchases may put you up to $100 in total debt. Does not stack with itself or Credit Card.'],
    ['exp_joker','The Exp Joker','common',4,100,'All XP gains X1.2 while this physical owned Joker is active. Physical copies stack; Blueprint/Brainstorm cannot copy it. Compound interest keeps its actual XP/sec cap.']
  ].forEach(function(d){J(d[0],d[1],d[2],d[3],d[5]);var j=jokers[jokers.length-1];j.requiresCoinUnlock=true;j.unlockCoins=d[4];});
  // The delivered A/A2 roster uses the native permanent coin gate. Old dollar
  // bases are retained privately only to recognize already-saved stock/holdings.
  var stageBankBases={common:4,uncommon:6,rare:8,legendary:20},oldStageBankBases=Object.create(null);
  function stageCoinJoker(id,name,rarity,unlockCoins,description,precision) {
    J(id,name,rarity,stageBankBases[rarity],description);
    var j=jokers[jokers.length-1];j.requiresCoinUnlock=true;j.unlockCoins=unlockCoins;
    if(precision)j.unlockCoinQuote=precision.quote;
    oldStageBankBases[id]=precision?precision.oldBankBase:unlockCoins;
  }
  stageCoinJoker('the_army','The Army','rare',1500,'×3 Mult when you play a Full House.');
  stageCoinJoker('hi_card','Hi-Card','rare',500,'×1.2 Mult when you play High Card.');
  stageCoinJoker('cons_mult_joker','Cons--~Mult Joker','rare',1540,'−2 consumable slots (minimum 0). +40 Chips and +15 Mult.');
  stageCoinJoker('boss_disabling_joker','Boss Disabling Joker','common',123,'1 in 3 chance when entering a Boss Blind to disable Boss effects for five Boss clears, counting this one. Then self-destructs. Boss rewards and progression are unchanged.');
  stageCoinJoker('gift','Gift','common',10,'Earn $1 at each completed Blind’s cashout.');
  stageCoinJoker('bat_joker','Bat Joker','uncommon',333,'On cashout, transfer the full sell value of a random other owned Joker in play to this one.');
  stageCoinJoker('bullseye','Bullseye!','uncommon',180,'Play exactly 10, 10, K, 10, 10 from left to right. Only the center King gives +3 Mult when it scores. Try sorting by Suit to arrange the cards.');
  stageCoinJoker('destroyer','Destroyer','uncommon',500,'At Blind start, destroy a random card from the whole deck. Leaves the last card intact.');
  stageCoinJoker('bank_interest','Bank=Interest!!!','rare',1500,'Double dollar Interest with at least $100 in your Bank after rentals, before payout. Stacks with To the Moon, not itself.');
  stageCoinJoker('hot_dog','Hot Dog','uncommon',250,'Positive Food effects are 25% stronger per active copy. Negative effects, requirements and durations do not change. Whole units round down.');
  stageCoinJoker('eternal_campfire','Eternal Campfire','legendary',5000,'Starts at ×1 Mult. Gain ×0.125 per Joker, consumable or potion sold while you have a Fairy. Resets on defeat or when you have no Fairies.');
  stageCoinJoker('high_quality_water','High-Quality Water','rare',3000,'Retrigger each played scoring card once for your next 25 hands. Then self-destructs. In the Ocean: 50 hands.');
  // 65.4321 cannot be charged in integer half-coins. Charge 65 whole coins.
  stageCoinJoker('rolling_dice','Rolling Dice','common',65,'When you score a hand, roll five dice and set current Mult to their sum at this Joker’s turn. Then self-destructs.',{quote:'65.4321',oldBankBase:66});
  stageCoinJoker('deadly_roulette','Deadly Roulette','legendary',20000,'At Blind start: fixed 1 in 7 run loss (Fairy can rescue you). Otherwise roll separately: 1 in 3 chance for a Rare Joker, 1 in 10 chance for a Legendary Joker, 1 in 25 chance for $100, 1 in 100 chance to self-destruct. Joker rewards need room.');
  var STAGE_A2_IDS=jokers.slice(-14).map(function(j){return j.id;});
  var STAGE_A2_NO_ETERNAL=['boss_disabling_joker','high_quality_water','rolling_dice','deadly_roulette'];
  stageCoinJoker('octo_joker','Octo Joker','uncommon',888,'+8 Chips when a ranked 8 scores, including retriggers.');
  stageCoinJoker('lucky_joker','Lucky Joker','uncommon',500,'+10.00% listed luck. Physical copies add together; fixed odds stay fixed.');
  stageCoinJoker('cinema_night','Cinema Night','uncommon',500,'Each Joker, consumable or voucher offer has a fixed 1 in 10 chance to appear twice. A voucher encore may appear in a later shop if it is still unredeemed.');
  stageCoinJoker('koopa_troopa_joker','Koopa Troopa Joker','common',100,'+3 hand size initially. Lose 1 each time food is bought at the bar; auto-sells at +0.');
  stageCoinJoker('potion_seller_joker','Potion Seller Joker','uncommon',555,'Sell stored potions for $5 each from their inspection sheet. Active potions cannot be sold.');
  stageCoinJoker('binary_joker','Binary Joker','common',101,'Play exactly four ranked cards in the displayed order. Even ranks = 0, odd = 1 (Ace = 14). Match this Joker’s four-bit target for +1 to +15 Chips.');
  stageCoinJoker('fairy_joker','Fairy Joker','uncommon',500,'Consumed to rescue a Blind loss or a losing Deadly Roulette roll with 3 more hands. Does not prevent abandonment or Gaming Potion death.');
  stageCoinJoker('super_critical_joker','Super-Critical Joker','rare',1000,'Each physical scoring card that did not CRIT gets +0.10% base SUPER CRIT chance per active copy, for ×6 Mult. No extra rolls from retriggers.');
  stageCoinJoker('cookie_clicker','Cookie Clicker','common',333,'Starts at +100 Chips. Lose 1 per real click in the game document; destroyed at 0.');
  stageCoinJoker('beetle_joker','Beetle Joker','uncommon',666,'+0.1 Mult per physical rank-6 card that has actually scored this run, including this hand. Retriggers do not count twice.');
  stageCoinJoker('seanced_joker','Séanced Joker','uncommon',567,'After using 10 Spectral cards this run, see one extra option in each new Spectral Pack.');
  stageCoinJoker('random_stuff','Random Stuff','uncommon',573,'At Blind start create a random eligible Tarot, Planet or Spectral card if there is an inventory slot.');
  stageCoinJoker('adder','Adder','legendary',10000,'Chips equal the pre-play sum of score, target, Bank, hands, discards, Ante, round, Joker and consumable slot counts and face-up numeric card ranks, divided by 1,000,000.');
  var STAGE_A_IDS=jokers.slice(-13).map(function(j){return j.id;});
  // New copies never had an old dollar price. Only the permanent PROFILE
  // unlock uses this coin price; every stock/owned copy has its rarity base.
  function stageRarityCoinJoker(id,name,rarity,coins,description){J(id,name,rarity,stageBankBases[rarity],description);var j=jokers[jokers.length-1];j.requiresCoinUnlock=true;j.unlockCoins=coins;}
  stageRarityCoinJoker('pickaxe_joker','Pickaxe Joker','rare',1000,'While physically owned, gain 1.3 Gold per second at the table. Spend 30 Gold instead of $1 in the shop. Sell your last Pickaxe to convert all Gold to dollars, rounded up.');
  stageRarityCoinJoker('eelecktrik_joker','Eelecktrik Joker','uncommon',1000,'Each unzapped scoring trigger has a fixed 1 in 5 chance to Zap that card (2 in 5 if you own Splash). In the Ocean it is always 2 in 5. With this Joker active, Zapped cards divert half their base Chips into Charge. 100 Charge starts a 20-second Frenzy, draining 5 Charge per second.');
  stageRarityCoinJoker('business_account','Business Account','uncommon',2000,'At the end of each winning round, earn $1 per 100 Gold in your purse, up to $10 total.');
  stageRarityCoinJoker('the_ocean','The Ocean','rare',2000,'+1000 Chips if you physically own Splash, Krillionistic, Seltzer and Eelecktrik Joker.');
  stageRarityCoinJoker('currency_joker','Currency Joker','rare',2200,'+200 Chips while at least two extra run currencies are enabled, even if their balances are zero.');
  var STAGE_B_IDS=jokers.slice(-5).map(function(j){return j.id;});
  stageRarityCoinJoker('emerald_joker','Emerald Joker','rare',6660,'Each played scoring card has a fixed 1 in 50 chance to gain Emerald. Play it again for a guaranteed second layer; the third is 1 in 50. Each layer gives ×5 Mult per scoring trigger. One 1 in 10 break chance per scored Emerald card per hand. Up to 3 Emerald layers, within the total card modifier limit: 3, then 4/5/6 at player levels 33/66/99.');
  stageRarityCoinJoker('business_documents','Business Documents','common',33,'Each played scoring card has a fixed 1 in 2 chance to gain Paper if it has room. Paper adds +20 Chips and subtracts 3 Mult each time the card scores, including retriggers.');
  var STAGE_C_IDS=jokers.slice(-2).map(function(j){return j.id;});
  stageRarityCoinJoker('dialga','Dialga','legendary',20000,'20 HP. Manually run presentation at ×5 for 3 real seconds, then enter Frenzy for 5 real seconds, then lose 1 HP. No stacking or faster earnings clocks. Doubles Money Interest and its payout cap (same doubling as Bank=Interest), and gives ×1 extra Mult per Steel card in the full deck. XP Interest is unchanged.');
  stageRarityCoinJoker('para_biddybud','Para-BiddyBud','legendary',3300,'Play exactly six distinct rank 3s together, all with at least one edition and no enhancement or Paper. If there is a free Joker slot, create a Legendary Joker and subtract $33 from the run bank.');
  stageRarityCoinJoker('sdrawkcab_rekoj','sdrawkcaB rekoJ','uncommon',987,'All played hands count as the last hand for Joker effects. Does not spend extra hands or end the round.');
  stageRarityCoinJoker('frenzy_joker','Frenzy Joker','uncommon',777,'While physically owned, requires 100 fewer scoring triggers for native Frenzy. Does not stack or change Charge Frenzy.');
  stageRarityCoinJoker('music_joker','Music Joker','common',5,'While physically owned at the table, adds five original chiptune Soundtracks to Settings. Uses your normal audio controls.');
  stageRarityCoinJoker('ad_watcher','Ad-Watcher','common',200,'A new fictional local ad starts every 10 seconds at the foreground table. Watch one for all 30 seconds to permanently add +3 Mult to this Joker for the run.');
  var STAGE_D_IDS=jokers.slice(-6).map(function(j){return j.id;});
  if(Kart)stageRarityCoinJoker(KART_JOKER,'Mario Kart World','rare',50,'Race from 24th towards 1st. Gain place-based Mult, item boxes at cleared Laps and faster moves as you collect coins. Starts with 5 Gold Coins (max 20). Clears the Ante 8 Boss or, in Endless, the Boss ten Antes after entry. Then self-destructs.');
  SAGA_A.concat(SAGA_B).forEach(function(row){stageRarityCoinJoker.apply(null,row);});
  // v19-27·a: Yanma and six new shop Jokers. Descriptions are the en-US i18n
  // source strings; the Pokermon Yanma wording is kept verbatim.
  J('yanma','Yanma','common',4,'Each played 3 or 6 gives +6 Chips and +3 Mult when scored. 1 in 3 chance for +12 Chips and +6 Mult instead.');
  J('pocket_mirror','Pocket Mirror','common',4,'+10 Mult if exactly 2 cards are played.');
  J('odd_apple','Odd Apple','common',5,'Each scoring 7 gives +25 Chips and +1 Mult.');
  J('sticky_tape','Sticky Tape','uncommon',6,'X1 Mult, plus X0.1 for each remaining discard.');
  J('lucky_clover','Lucky Clover','uncommon',5,'Each scoring 4 or 9 has a 1 in 3 chance to give +15 Mult.');
  J('brass_bell','Brass Bell','rare',8,'X1.5 Mult if played hand contains Straight.');
  J('glass_wing','Glass Wing','rare',8,'Each scoring Spade gives +40 Chips and +3 Mult.');
  // v19-13 Bug set. One themed Joker per native hook: held cards, Flush,
  // round growth, money and full-deck size. No existing Joker is renamed or
  // retuned; every new id starts at the same rarity base price as its peers.
  var BUG_JOKER_IDS=['stag_beetle','dragonfly','caterpillar','firefly','queen_ant','hive_weaver','hercules_beetle','locust','chitin_grub','chitin_weevil','chitin_beetle','chitin_mantis','chitin_colossus','chitin_aphid','chitin_stink','chitin_hornet','swarmlord','swarm_ant','swarm_wasp','swarm_hornet','swarm_cicada','locust_king','colony_ant','colony_termite','colony_moth','hive_mind','grub','maggot','nymph','pupa','imago','wiggler_angry','coin_grub','coin_weevil','coin_scarab','midas_beetle','six_pip','eight_pip','nine_pip','ten_pip','ace_pip','four_bug','straight_flush_bug','five_bug','flush_house_bug','six_bug','chitin_weaver','chitin_moth','chitin_ant','chitin_wasp','chitin_queen','brood_comb','six_borer','hexa_moth','six_swarm','hive_nursery','amber_weevil','honey_pot','silk_spinner','mantis_shrimp','dung_beetle','earwig','ember_cricket','copper_moth','granite_hopper','glass_mantis','velvet_ant','saffron_spider','cinder_beetle','mire_snail','amber_aphid','iron_termite','tide_tick','frost_hornet'];
  // v19-90 Brood Pack: a closed eight-Joker pool. The original pool remains
  // deliberately unchanged so old packs cannot leak these exclusive Jokers.
  var BUG2_JOKER_IDS=['brood_queen','silk_six','golden_termites','honeycomb_weaver','midnight_beetle','amber_termites','six_legion','royal_termite'];
  // The seasonal Jokers are ordinary shop roster entries, not members of the
  // closed Bug or Brood pools. Keeping them out of ALL_BUG_JOKER_IDS preserves
  // the Bug set's swarm semantics and its 82-member roster.
  var ALL_BUG_JOKER_IDS=BUG_JOKER_IDS.concat(BUG2_JOKER_IDS);
  // One predicate for the closed Bug sets: their packs are the only legal source.
  function isBugJoker(id){return ALL_BUG_JOKER_IDS.indexOf(id)>=0;}
  J('stag_beetle','Stag Beetle','uncommon',6,'Each Steel card held in hand gives +30 Chips and +2 Mult. Red Seals and Mime retrigger it.');
  J('dragonfly','Dragonfly','uncommon',6,'Starts at +0 Mult. Each Flush played permanently adds +2 Mult. Copies score the current Mult without extra growth.');
  J('caterpillar','Caterpillar','common',5,'Starts at +1 Mult and gains +1 each round. After 3 rounds it spreads its wings: ×2 Mult instead of the bonus.');
  J('firefly','Firefly','common',4,'At the end of each winning round, earn $1 for each Chitin card in your full deck, up to $6.');
  J('queen_ant','Queen Ant','rare',8,'×1 Mult, plus ×0.25 for every 4 cards in your full deck above 52.');
  J('hive_weaver','Hive Weaver','uncommon',6,'+1 hand each round. The hive keeps working after you stop.');
  J('hercules_beetle','Hercules Beetle','rare',9,'Play and discard 1 extra card (max 7; does not stack with Dolphin).');
  J('locust','Locust','rare',10,'Each blind needs 20% fewer Chips. The swarm eats the blind before you reach it.');
  J('chitin_grub','Chitin Grub','common',4,'+8 Chips for each Chitin card in your full deck.');
  J('chitin_weevil','Chitin Weevil','common',5,'+12 Chips for each Chitin card in your full deck.');
  J('chitin_beetle','Chitin Beetle','uncommon',6,'+16 Chips for each Chitin card in your full deck.');
  J('chitin_mantis','Chitin Mantis','uncommon',7,'+20 Chips for each Chitin card in your full deck.');
  J('chitin_colossus','Chitin Colossus','rare',9,'+28 Chips for each Chitin card in your full deck.');
  J('chitin_aphid','Chitin Aphid','common',5,'+1 Mult for each Chitin card in your full deck.');
  J('chitin_stink','Chitin Stink Bug','uncommon',6,'+2 Mult for each Chitin card in your full deck.');
  J('chitin_hornet','Chitin Hornet','uncommon',7,'+3 Mult for each Chitin card in your full deck.');
  J('swarmlord','Swarmlord','rare',9,'+4 Mult for each Chitin card in your full deck.');
  J('swarm_ant','Swarm Ant','common',4,'+25 Chips for each Bug Joker you own.');
  J('swarm_wasp','Swarm Wasp','common',5,'+35 Chips for each Bug Joker you own.');
  J('swarm_hornet','Swarm Hornet','uncommon',6,'+45 Chips for each Bug Joker you own.');
  J('swarm_cicada','Swarm Cicada','uncommon',7,'+60 Chips for each Bug Joker you own.');
  J('locust_king','Locust King','rare',9,'+80 Chips for each Bug Joker you own.');
  J('colony_ant','Colony Ant','common',5,'+1 Mult for each Bug Joker you own.');
  J('colony_termite','Colony Termite','uncommon',6,'+2 Mult for each Bug Joker you own.');
  J('colony_moth','Colony Moth','uncommon',7,'+3 Mult for each Bug Joker you own.');
  J('hive_mind','Hive Mind','rare',9,'+4 Mult for each Bug Joker you own.');
  J('grub','Grub','common',4,'Gains +4 Chips each round.');
  J('maggot','Maggot','common',4,'Gains +6 Chips each round.');
  J('nymph','Nymph','common',5,'Gains +9 Chips each round.');
  J('pupa','Pupa','uncommon',6,'Gains +13 Chips each round.');
  J('imago','Imago','uncommon',7,'Gains +20 Chips each round.');
  J('wiggler_angry','Wiggler','uncommon',6,'Gains +2 Mult each round. After 5 rounds it gets angry: its Mult is doubled.');
  J('coin_grub','Coin Grub','common',4,'Earn $1 for each Chitin card in your full deck, up to $3.');
  J('coin_weevil','Coin Weevil','common',5,'Earn $1 for each Chitin card in your full deck, up to $4.');
  J('coin_scarab','Coin Scarab','uncommon',6,'Earn $2 for each Chitin card in your full deck, up to $6.');
  J('midas_beetle','Midas Beetle','rare',8,'Earn $2 for each Chitin card in your full deck, up to $10.');
  J('six_pip','Six Pip Beetle','common',4,'+30 Chips when a 6 scores.');
  J('eight_pip','Eight Pip Beetle','common',4,'+40 Chips when a 8 scores.');
  J('nine_pip','Nine Pip Beetle','uncommon',5,'+50 Chips when a 9 scores.');
  J('ten_pip','Ten Pip Beetle','uncommon',6,'+60 Chips when a 10 scores.');
  J('ace_pip','Ace Pip Beetle','rare',8,'+70 Chips when a Ace scores.');
  J('four_bug','Four Bug','uncommon',6,'+60 Chips if the hand is a Four of a Kind.');
  J('straight_flush_bug','Straight Flush Bug','uncommon',7,'+80 Chips if the hand is a Straight Flush.');
  J('five_bug','Five Bug','rare',8,'+100 Chips if the hand is a Five of a Kind.');
  J('flush_house_bug','Flush House Bug','rare',9,'+120 Chips if the hand is a Flush House.');
  J('six_bug','Six Bug','rare',10,'+150 Chips if the hand is a Six of a Kind.');
  J('chitin_weaver','Chitin Weaver','common',4,'+2 Mult for each Chitin card scored this hand.');
  J('chitin_moth','Chitin Moth','common',5,'+3 Mult for each Chitin card scored this hand.');
  J('chitin_ant','Chitin Ant','uncommon',6,'+15 Chips for each Chitin card scored this hand.');
  J('chitin_wasp','Chitin Wasp','uncommon',7,'+25 Chips for each Chitin card scored this hand.');
  J('chitin_queen','Chitin Queen','rare',9,'X1.5 Mult if a Chitin card scores.');
  // v19-26·x: three levers and one race. Brood Comb and Hive Nursery put more
  // cards in the hand, Six Swarm and Hive Nursery add a hand per round, and Six
  // Borer / Hexa Moth change which physical cards ARE sixes. None of them counts
  // a card twice: the Emerald GBedXP grant stays one per physical rank-6 card in
  // a genuine play selection, so a retrigger, a copy or a held six still pays
  // nothing extra.
  J('brood_comb','Brood Comb','uncommon',7,'+2 hand size. A fuller hand holds more sixes.');
  J('six_borer','Six Borer','uncommon',6,'After each won round, the lowest card in your deck becomes a 6. Up to 3 cards.');
  J('hexa_moth','Hexa Moth','rare',9,'After each won round, the two lowest cards in your deck become 6s. Up to 6 cards.');
  J('six_swarm','Six Swarm','rare',9,'+1 hand each round. Every extra hand is another chance to play a 6.');
  J('hive_nursery','Hive Nursery','rare',10,'+1 hand size and +1 hand each round.');
  J('amber_weevil','Amber Weevil','common',5,'Each scoring 3 or 6 gives +2 Mult.');
  J('honey_pot','Honey Pot','common',4,'Earn $1 for each scoring Chitin card.');
  J('silk_spinner','Silk Spinner','uncommon',6,'Each scoring Ace, 2 or 5 gives +20 Chips.');
  J('mantis_shrimp','Mantis Shrimp','uncommon',6,'X1.25 Mult if played hand contains Pair.');
  J('dung_beetle','Dung Beetle','common',4,'+40 Chips for each card in your full deck above 52 (max +120).');
  J('earwig','Earwig','uncommon',6,'Each scoring face card gives +15 Chips and +2 Mult.');
  // v19-27·b: twelve new shop Jokers and twelve new Bug Jokers.
  J('copper_kettle','Copper Kettle','common',4,'Each scoring 5 gives +15 Chips and +2 Mult.');
  J('velvet_rope','Velvet Rope','uncommon',6,'X1.5 Mult if exactly 4 cards are played.');
  J('prism_slipper','Prism Slipper','rare',8,'X1.75 Mult if the hand is a Straight Flush.');
  J('dusk_mask','Dusk Mask','common',5,'Each scoring face card has a 1 in 4 chance to give +20 Mult.');
  J('chalk_line','Chalk Line','common',4,'Each scoring card with no enhancement gives +10 Chips.');
  J('brass_tack','Brass Tack','common',4,'Each card held in hand gives +6 Chips.');
  J('red_ribbon','Red Ribbon','common',4,'At round end, earn $1 for each remaining hand (max $3).');
  J('mirror_shard','Mirror Shard','uncommon',6,'Each scoring Diamond gives +12 Chips and +1 Mult.');
  J('twin_compass','Twin Compass','uncommon',6,'X1.75 Mult if played hand contains Three Pairs.');
  J('house_bell','House Bell','rare',8,'X2 Mult if played hand contains Quad House.');
  J('silk_needle','Silk Needle','common',5,'Each scoring 8 gives +18 Chips and +2 Mult.');
  J('jack_dice','Jack Dice','common',4,'Each scoring Jack gives +25 Chips and +1 Mult.');
  J('ember_cricket','Ember Cricket','common',4,'Each scoring Red Seal card gives +30 Chips and +2 Mult.');
  J('copper_moth','Copper Moth','uncommon',6,'Each scoring Gold card gives +25 Chips and +1 Mult.');
  J('granite_hopper','Granite Hopper','common',4,'Each scoring Stone card gives +40 Chips.');
  J('glass_mantis','Glass Mantis','uncommon',6,'X1.4 Mult if played hand contains Two Pair.');
  J('velvet_ant','Velvet Ant','common',4,'Each scoring Queen gives +15 Chips and +2 Mult.');
  J('saffron_spider','Saffron Spider','common',4,'Each scoring Heart gives +10 Chips and +2 Mult.');
  J('cinder_beetle','Cinder Beetle','common',5,'Each scoring 9 gives +20 Chips and +2 Mult.');
  J('mire_snail','Mire Snail','common',4,'At round end, earn $1 for each remaining discard (max $3).');
  J('amber_aphid','Amber Aphid','common',5,'Each remaining hand gives +15 Chips.');
  J('iron_termite','Iron Termite','rare',8,'X1 Mult, plus X0.15 for each Chitin card scored this hand.');
  J('tide_tick','Tide Tick','uncommon',6,'X1.25 Mult if exactly 5 cards are played.');
  J('frost_hornet','Frost Hornet','uncommon',6,'Each scoring 10 gives +20 Chips and +1 Mult.');
  // v19-90·Brood Pack: eight new physical effects, with no new run fields or
  // retrigger counting. Silk Six reads the physical rank at the scoring trigger;
  // Golden Termites reads the full deck only at cashout.
  J('brood_queen','Brood Queen','rare',9,'+2 Mult for each Bug Joker you own.');
  J('silk_six','Silk Six','common',4,'+20 Chips and +2 Mult when a 6 scores.');
  J('golden_termites','Golden Termites','uncommon',7,'Earn $1 for each non-Stone 6 card in your full deck, up to $8.');
  J('honeycomb_weaver','Honeycomb Weaver','uncommon',6,'+12 Chips and +2 Mult for each Chitin card scored this hand.');
  J('midnight_beetle','Midnight Beetle','rare',8,'×1.5 Mult if the played hand contains a Flush.');
  J('amber_termites','Amber Termites','rare',9,'+10 Chips for each Chitin card in your full deck and +1 Mult for each Bug Joker you own.');
  J('six_legion','Six Legion','uncommon',7,'+1 hand each round.');
  J('royal_termite','Royal Termites','uncommon',7,'+20 Chips and +1 Mult for each remaining hand.');
  // v19-92 seasonal Jokers. Snow Bee is a per-card rank-6 effect, like the
  // existing face-card Jokers; Gift Beetle keeps its boss-win counter on the
  // existing Joker instance.
  J('snow_bee','Snow Bee','uncommon',6,'Each played 6 gives +6 Mult when scored.');
  J('gift_beetle','Gift Beetle','uncommon',6,'At cash out, earn $1, plus $1 for each Boss Blind defeated (max $10).');
  // Not a bug Joker: it is the Mario Kart World rubber band. It pays inside the
  // hand loop through jokerScaling, so a copy (Blueprint, Brainstorm) pays too.
  J('mkw_rubber_band','MKW Rubber Band','rare',8,'You race 7 rivals: +1 Mult, plus +1 for each rival still ahead. Rivals gain every hand, so a weak hand drops you back.');
  // v19-27·c: ten fusable Jokers. Fused Jokers never enter random shop packs.
  J('compound_interest','Compound Interest ($$$)','rare',50,'At every cash out, gain 5% of your current money. Simple Interest is off while owned.');
  J('fused_gilded_jester','Gilded Jester','uncommon',6,'Each scoring card gives +20 Chips and +2 Mult.');
  J('fused_carnival_king','Carnival King','rare',8,'X2 Mult if played hand contains Pair or Three of a Kind.');
  J('fused_chip_arch','Chip Arch','uncommon',6,'Each scoring card gives +30 Chips.');
  J('fused_zen_peak','Zen Peak','rare',8,'+4 Mult for each owned Joker. +20 Mult when no discards remain.');
  J('fused_parity_engine','Parity Engine','uncommon',6,'Each scoring card gives +20 Chips and +2 Mult.');
  J('fused_golden_grin','Golden Grin','rare',8,'Each scoring Ace, 2, 3, 5, 8 or face card gives +10 Mult.');
  J('fused_tide_banner','Tide Banner','uncommon',6,'+4 Chips per card in your draw pile, plus +30 Chips.');
  J('fused_iron_mask','Iron Mask','uncommon',6,'Each scoring face card gives +25 Chips and +3 Mult.');
  J('fused_dark_ledger','Dark Ledger','rare',8,'X1.75 Mult if played hand contains Flush; otherwise +10 Mult.');
  J('fused_blood_gold','Blood Gold','rare',8,'Each scoring card gives +20 Chips and +2 Mult. Earn $1 for each scoring Gold card.');
  function isTutorialRun(s){return tutorialContexts.has(s)||typeof s.seed==='string'&&s.seed.startsWith('BO-TUTORIAL-');}
  // Themed variants share one table-driven handler, so a family cannot drift
  // apart from its text. Headline eight keep bespoke cases.
  var BUG_CHIPS={chitin_grub:8,chitin_weevil:12,chitin_beetle:16,chitin_mantis:20,chitin_colossus:28,amber_termites:10};
  var BUG_MULT={chitin_aphid:1,chitin_stink:2,chitin_hornet:3,swarmlord:4};
  var BUG_SWARM_CHIPS={swarm_ant:25,swarm_wasp:35,swarm_hornet:45,swarm_cicada:60,locust_king:80};
  var BUG_SWARM_MULT={colony_ant:1,colony_termite:2,colony_moth:3,hive_mind:4,brood_queen:2,amber_termites:1};
  var BUG_GROWTH={grub:4,maggot:6,nymph:9,pupa:13,imago:20};
  var BUG_WIGGLER={wiggler_angry:2};
  var BUG_COIN={coin_grub:[1,3],coin_weevil:[1,4],coin_scarab:[2,6],midas_beetle:[2,10]};
  var BUG_PIP={six_pip:[6,30],eight_pip:[8,40],nine_pip:[9,50],ten_pip:[10,60],ace_pip:[14,70],silk_six:[6,20]};
  var BUG_HAND={four_bug:['four',60],straight_flush_bug:['straight_flush',80],five_bug:['five',100],flush_house_bug:['flush_house',120],six_bug:['six',150]};
  var BUG_SCORED_MULT={chitin_weaver:2,chitin_moth:3,honeycomb_weaver:2};
  var BUG_SCORED_CHIPS={chitin_ant:15,chitin_wasp:25,honeycomb_weaver:12};
  function isPracticeJoker(id){return id!==KART_JOKER&&!SAGA_IDS.has(id)&&STAGE_B_IDS.indexOf(id)<0&&STAGE_C_IDS.indexOf(id)<0&&STAGE_D_IDS.indexOf(id)<0&&!isBugJoker(id);}
  var STAGE_A_NO_ETERNAL=['koopa_troopa_joker','cookie_clicker','fairy_joker'];
  NO_ETERNAL=NO_ETERNAL.concat(STAGE_A_NO_ETERNAL,STAGE_A2_NO_ETERNAL);
  var FUSED_IDS=['fused_gilded_jester','fused_carnival_king','fused_chip_arch','fused_zen_peak','fused_parity_engine','fused_golden_grin','fused_tide_banner','fused_iron_mask','fused_dark_ledger','fused_blood_gold'];
  var FUSION_RECIPES=[
    {a:'greedy_joker',b:'lusty_joker',to:'fused_gilded_jester'},
    {a:'jolly_joker',b:'zany_joker',to:'fused_carnival_king'},
    {a:'sly_joker',b:'wily_joker',to:'fused_chip_arch'},
    {a:'abstract_joker',b:'mystic_summit',to:'fused_zen_peak'},
    {a:'even_steven',b:'odd_todd',to:'fused_parity_engine'},
    {a:'fibonacci',b:'smiley_face',to:'fused_golden_grin'},
    {a:'blue_joker',b:'banner',to:'fused_tide_banner'},
    {a:'steel_joker',b:'scary_face',to:'fused_iron_mask'},
    {a:'blackboard',b:'card_sharp',to:'fused_dark_ledger'},
    {a:'midas_mask',b:'vampire',to:'fused_blood_gold'}
  ];
  var FUSION_BASE=4;
  var jokerById = {}; jokers.forEach(function (j) {j.eternalCompatible=NO_ETERNAL.indexOf(j.id)<0;j.perishableCompatible=NO_PERISHABLE.indexOf(j.id)<0;j.fused=FUSED_IDS.indexOf(j.id)>=0;jokerById[j.id]=j;});
  if(Kart){jokerById[KART_JOKER].eternalCompatible=false;jokerById[KART_JOKER].perishableCompatible=false;}
  // Explicit native partition plus manifested extensions. Unknown future IDs are not
  // copyable. See COPY-JOKER-DESIGN.md for rules, sources and qualified limits.
  // Integration policies (not claims of unverified vanilla microtiming): captured
  // start topology + survivor guards; pre-score, physical-order Vagabond slot
  // competition; live same-event Perkeo selection pool; established frozen native
  // Loyalty clock on blocked/debuffed hands; synchronous round-end fresh Mime
  // bindings (no interactive animation/repositioning window added).
  var COPY_INCOMPATIBLE=('four_fingers credit_card chaos_the_clown delayed_gratification pareidolia egg splash sixth_sense shortcut cloud_nine rocket midas_mask gift_card turtle_bean to_the_moon juggler drunkard golden_joker trading_card mr_bones troubadour smeared_joker showman merry_andy oops_all_sixes invisible_joker satellite astronomer chicot mothim big_credit_card exp_joker lucky_joker cinema_night koopa_troopa_joker potion_seller_joker fairy_joker super_critical_joker seanced_joker random_stuff boss_disabling_joker gift gift_beetle bat_joker destroyer bank_interest hot_dog rolling_dice deadly_roulette pickaxe_joker eelecktrik_joker business_account emerald_joker business_documents dialga para_biddybud sdrawkcab_rekoj frenzy_joker music_joker ad_watcher').split(' ');
  var COPY_INDEPENDENT=('joker jolly_joker zany_joker mad_joker crazy_joker droll_joker sly_joker wily_joker clever_joker devious_joker crafty_joker half_joker joker_stencil banner mystic_summit loyalty_card misprint steel_joker abstract_joker gros_michel supernova ride_the_bus blackboard runner ice_cream blue_joker constellation green_joker cavendish card_sharp red_card madness square_joker vampire hologram erosion fortune_teller stone_joker lucky_cat bull flash_card popcorn spare_trousers ramen castle campfire acrobat swashbuckler throwback glass_joker flower_pot wee_joker seeing_double hit_the_road the_duo the_trio the_family the_order the_tribe stuntman drivers_license bootstraps canio yorick ceremonial_dagger obelisk').split(' ');
  COPY_INDEPENDENT=COPY_INDEPENDENT.concat(['binary_joker','cookie_clicker','beetle_joker','adder','the_army','hi_card','cons_mult_joker','eternal_campfire','the_ocean','currency_joker','goomba','dry_bones','piranha_plant','sidestepper','cheep_cheep','snowman','fish_bone','cataquack']);
  COPY_INDEPENDENT=COPY_INDEPENDENT.concat(['dragonfly','caterpillar','queen_ant']);
  COPY_INDEPENDENT=COPY_INDEPENDENT.concat(BUG_JOKER_IDS.filter(function(id){return BUG_CHIPS[id]||BUG_MULT[id]||BUG_SWARM_CHIPS[id]||BUG_SWARM_MULT[id]||BUG_HAND[id]||BUG_GROWTH[id]||BUG_WIGGLER[id];}));
  var COPY_COIN_INDEPENDENT=['big_spender','krillistic','double_green_joker','triplet_rhythm','royal_joker','dragon','venipede_joker','mantis'];
  COPY_INCOMPATIBLE.push('firefly');
  COPY_INDEPENDENT=COPY_INDEPENDENT.concat(['glass_mantis','amber_aphid','iron_termite','tide_tick','velvet_rope','prism_slipper','twin_compass','house_bell','compound_interest']);
  // Match the physical effects: scoring Jokers copy, while the passive hand
  // grant and the cashout payout follow the existing non-copyable conventions.
  COPY_INDEPENDENT=COPY_INDEPENDENT.concat(BUG2_JOKER_IDS.filter(function(id){return id!=='golden_termites'&&id!=='six_legion';}));
  COPY_INCOMPATIBLE.push('golden_termites','six_legion');
  COPY_INCOMPATIBLE.push('mire_snail','red_ribbon');
  COPY_INCOMPATIBLE=COPY_INCOMPATIBLE.concat(BUG_JOKER_IDS.filter(function(id){return BUG_COIN[id];}));
  if(Kart)COPY_INCOMPATIBLE.push(KART_JOKER);
  COPY_INCOMPATIBLE.push('nabbit','stingby','wiggler','penguin','pokey','coin_coffer','swoop');
  var COPY_EVENTS={
    onPlay:('space_joker dna to_do_list vagabond').split(' '),
    scored:('greedy_joker lusty_joker wrathful_joker gluttonous_joker eight_ball fibonacci scary_face even_steven odd_todd scholar business_card hiker photograph walkie_talkie smiley_face snow_bee golden_ticket rough_gem bloodstone arrowhead onyx_agate triboulet ancient_joker the_idol critical_joker octo_joker bullseye').split(' '),
     playedRetrigger:('hack sock_and_buskin hanging_chad seltzer dusk gluttonous_joker high_quality_water').split(' '),
    held:('raised_fist baron shoot_the_moon reserved_parking stag_beetle').split(' '),
    heldRetrigger:['mime'],roundEnd:['mime'],
    blindStart:('burglar marble_joker riff_raff cartomancer certificate').split(' '),
    discard:('faceless_joker mail_in_rebate burnt_joker').split(' '),
    packOpen:['hallucination'],shopExit:['perkeo'],soldSelf:['luchador','diet_cola'],baseball:['baseball_card'],
    independent:COPY_INDEPENDENT.concat(['superposition','seance','matador'],COPY_COIN_INDEPENDENT)
  };
  COPY_EVENTS.scored.push('dolphin','ember_cricket','copper_moth','granite_hopper','velvet_ant','saffron_spider','cinder_beetle','frost_hornet','copper_kettle','dusk_mask','chalk_line','mirror_shard','silk_needle','jack_dice');
  COPY_EVENTS.held.push('brass_tack');
  COPY_EVENTS.scored=COPY_EVENTS.scored.concat(ALL_BUG_JOKER_IDS.filter(function(id){return BUG_PIP[id]||BUG_SCORED_MULT[id]||BUG_SCORED_CHIPS[id]||id==='chitin_queen';}));
  var COPY_COMPATIBILITY={};
  COPY_INCOMPATIBLE.forEach(function(id){COPY_COMPATIBILITY[id]={kind:'incompatible',events:[]};});
  COPY_INDEPENDENT.concat(COPY_COIN_INDEPENDENT).forEach(function(id){COPY_COMPATIBILITY[id]={kind:'independent',events:[]};});
  ['blueprint','brainstorm'].forEach(function(id){COPY_COMPATIBILITY[id]={kind:'chain',events:[]};});
  Object.keys(COPY_EVENTS).forEach(function(event){COPY_EVENTS[event].forEach(function(id){if(!COPY_COMPATIBILITY[id])COPY_COMPATIBILITY[id]={kind:'contextual',events:[]};COPY_COMPATIBILITY[id].events.push(event);});});
  var planets = [
    ['pluto','Pluto','high'],['mercury','Mercury','pair'],['uranus','Uranus','two_pair'],['venus','Venus','three'],
    ['saturn','Saturn','straight'],['jupiter','Jupiter','flush'],['earth','Earth','full_house'],['mars','Mars','four'],
    ['neptune','Neptune','straight_flush'],['planet_x','Planet X','five'],['ceres','Ceres','flush_house'],['eris','Eris','flush_five'],
    ['venus_rock','Venus Rock','double_triple'],['planet_y','Planet Y','six'],['pallas','Pallas','three_pairs'],['juno','Juno','quad_house'],['vesta','Vesta','seven_straight'],['sedna','Sedna','seven'],
    ['galatea','Galatea','eight_flush'],['hyperion','Hyperion','eight_straight']
  ].map(function (p) { var h=HANDS[p[2]]; return {id:p[0], name:p[1], type:'planet', hand:p[2], price:3, description:'Level up '+h[0]+': +'+h[3]+' Chips and +'+h[4]+' Mult permanently.'}; });
  var tarots = [
    ['fool','The Fool','Create the last Tarot or Planet used this run, except The Fool.'],
    ['magician','The Magician','Enhance 1 or 2 selected cards to Lucky.'],['high_priestess','The High Priestess','Create up to 2 random Planets, if there is room.'],
    ['empress','The Empress','Enhance 1 or 2 selected cards to Mult.'],['emperor','The Emperor','Create up to 2 random Tarots, if there is room.'],
    ['hierophant','The Hierophant','Enhance 1 or 2 selected cards to Bonus.'],['lovers','The Lovers','Enhance 1 selected card to Wild.'],
    ['chariot','The Chariot','Enhance 1 selected card to Steel.'],['justice','Justice','Enhance 1 selected card to Glass.'],
    ['hermit','The Hermit','Double your positive money, gaining at most $20.'],['wheel_of_fortune','The Wheel of Fortune','1 in 4 chance to add Foil, Holographic or Polychrome to a random uneditioned Joker.'],
    ['strength','Strength','Increase rank of 1 or 2 selected cards by 1; Ace wraps to 2.'],['hanged_man','The Hanged Man','Destroy 1 or 2 selected playing cards.'],
    ['death','Death','Select exactly 2 cards. Transform the leftmost card into a copy of the rightmost; the leftmost keeps its stable ID. Hand order decides left/right; collection order is used outside play.'],
    ['temperance','Temperance','Gain the total sell value of your Jokers, up to $50.'],['devil','The Devil','Enhance 1 selected card to Gold.'],
    ['tower','The Tower','Enhance 1 selected card to Stone.'],['chrysalis','The Chrysalis','Enhance 1 to 2 selected cards to Chitin.'],['chameleon','The Chameleon','Enhance 1 to 2 selected cards to Chameleon.'],['star','The Star','Convert 1 to 3 selected cards to Diamonds.'],
    ['moon','The Moon','Convert 1 to 3 selected cards to Clubs.'],['sun','The Sun','Convert 1 to 3 selected cards to Hearts.'],
    ['judgement','Judgement','Create a random non-Legendary Joker, if there is room.'],['world','The World','Convert 1 to 3 selected cards to Spades.'],
    ['sculptor','The Sculptor','Give 1 selected card +15 permanent Chips.'],
    ['architect','The Architect','Enhance 1 selected card to Bonus and add a Blue Seal.'],
    ['alchemist','The Alchemist','Enhance 1 selected card to Gold and add a Gold Seal.'],
    ['trickster','The Trickster','Swap the ranks of 2 selected cards.'],
    ['weaver','The Weaver','Swap the suits of 2 selected cards.'],
    ['oracle','The Oracle','Level up your least played poker hand once.'],
    ['steward','The Steward','Gain $1 for each Joker you own, up to $5.'],['negacardotic','Negacardotic','Turn 1 selected card into a Negative card.']
  ].map(function (t) { return {id:t[0], name:t[1], description:t[2], type:'tarot', price:t[0]==='chrysalis'||t[0]==='architect'||t[0]==='alchemist'||t[0]==='oracle'?4:3}; });
  var spectrals = [
    ['familiar','Familiar','Destroy 1 random card from the current hand (or full deck outside play); add 3 random enhanced face cards.'],
    ['grim','Grim','Destroy 1 random card; add 2 random enhanced Aces.'],['incantation','Incantation','Destroy 1 random card; add 4 random enhanced number cards.'],
    ['talisman','Talisman','Add a Gold Seal to 1 selected card.'],['aura','Aura','Add Foil, Holographic or Polychrome to 1 selected card.'],
    ['wraith','Wraith','Create a random Rare Joker and set your money to $0. Requires a free Joker slot.'],
    ['sigil','Sigil','Convert the current hand (or full deck outside play) to one random suit.'],
    ['ouija','Ouija','Convert the current hand (or full deck outside play) to one random rank; permanently lose 1 hand size.'],
    ['ectoplasm','Ectoplasm','Make a random non-Negative Joker Negative; lose 1 hand size, plus 1 extra for each previous Ectoplasm used.'],
    ['immolate','Immolate','Destroy 5 random cards from the current hand (or deck outside play); gain $20. Requires 5 cards.'],
    ['ankh','Ankh','Duplicate a random Joker and destroy all other Jokers. Negative edition is not copied.'],
    ['deja_vu','Deja Vu','Add a Red Seal to 1 selected card.'],['hex','Hex','Give a random uneditioned Joker Polychrome and destroy all other Jokers.'],
    ['trance','Trance','Add a Blue Seal to 1 selected card.'],['medium','Medium','Add a Purple Seal to 1 selected card.'],
    ['cryptid','Cryptid','Add 2 permanent copies of 1 selected card.'],['soul','The Soul','Create a random Legendary Joker, if there is room.'],
    ['black_hole','Black Hole','Level up all poker hands once.']
  ].map(function (t) { return {id:t[0], name:t[1], description:t[2], type:'spectral', price:4}; });
  var runes = [
    ['rune_ember','Ember Rune','Gain $8.','rune'],['rune_tide','Tide Rune','Level up your most played poker hand once.','rune'],
    ['rune_ward','Ward Rune','Add a random Seal to 1 selected card.','rune'],['rune_echo','Echo Rune','Enhance 1 selected card into an Echo card.','rune'],
    ['rune_prism','Prism Rune','Create up to 2 random Planets, if there is room.','rune'],['rune_forge','Forge Rune','Give 1 selected uneditioned card a random edition.','rune']
  ].map(function (r) { return {id:r[0], name:r[1], description:r[2], type:'rune', price:5}; });
  var consumableById={}; planets.concat(tarots,spectrals,runes).forEach(function (x) { consumableById[x.id]=x; });
  var vouchers = [
    ['overstock','Overstock','+1 item slot in every shop.'],['clearance_sale','Clearance Sale','Shop prices are 25% lower.'],['hone','Hone','Double the chance for shop Jokers and Standard cards to have an edition.'],
    ['reroll_surplus','Reroll Surplus','Shop rerolls cost $2 less.'],['crystal_ball','Crystal Ball','+1 consumable slot.'],['telescope','Telescope','Celestial Packs always include the Planet for your most played hand.'],
    ['grabber','Grabber','+1 hand each round.'],['wasteful','Wasteful','+1 discard each round.'],['tarot_merchant','Tarot Merchant','Tarots are twice as likely in the shop.'],['planet_merchant','Planet Merchant','Planets are twice as likely in the shop.'],['uncommon_merchant','Uncommon Merchant','Uncommon Jokers are twice as likely in the shop.'],
    ['seed_money','Seed Money','Raise the interest payout cap to $10.'],['blank','Blank','No immediate effect. Makes Antimatter eligible in future shops.'],['magic_trick','Magic Trick','Playing cards may appear in shop item slots.'],
    ['hieroglyph','Hieroglyph','Go back 1 Ante (minimum Ante 1); permanently lose 1 hand per round.'],['directors_cut',"Director's Cut",'May reroll the next Boss once per Ante for $10.'],['paint_brush','Paint Brush','+1 hand size.'],
    ['overstock_plus','Overstock Plus','Another +1 shop item slot.'],['liquidation','Liquidation','Replace the discount with 50% off.'],['glow_up','Glow Up','Edition chance is quadrupled instead of doubled.'],['reroll_glut','Reroll Glut','Shop rerolls cost another $2 less.'],
    ['omen_globe','Omen Globe','Arcana Pack choices have a 20% chance to become Spectral cards.'],['observatory','Observatory','Each held Planet for the played hand gives X1.5 Mult.'],['nacho_tong','Nacho Tong','Another +1 hand each round.'],['recyclomancy','Recyclomancy','Another +1 discard each round.'],
    ['tarot_tycoon','Tarot Tycoon','Tarots are four times as likely in the shop.'],['planet_tycoon','Planet Tycoon','Planets are four times as likely in the shop.'],['uncommon_tycoon','Uncommon Tycoon','Uncommon Jokers are four times as likely in the shop.'],['money_tree','Money Tree','Raise interest payout cap to $20.'],['antimatter','Antimatter','+1 Joker slot.'],
    ['illusion','Illusion','Shop playing cards can have enhancements and Seals.'],['petroglyph','Petroglyph','Go back 1 Ante (minimum Ante 1); permanently lose 1 discard per round.'],['retcon','Retcon','Reroll the next Boss any number of times for $10 each.'],['palette','Palette','Another +1 hand size.'],
    ['negatimic','Negatimic','X2 chance for a Negative Joker to show up.'],['negatomical','Negatomical','X4 chance for a Negative Joker to show up.'],
    ['buggstatic','Buggstatic','X2 chance for a Bug Pack to appear in the shop.'],['buggy_friends','Buggy Friends','X4 chance for a Bug Pack to appear in the shop.'],
    ['speed_1','Speed I','Run speed ×1.1. This run only.'],['speed_2','Speed II','Run speed ×1.2. This run only.'],['speed_3','Speed III','Run speed ×1.25. This run only.'],
    ['giant_grips','Giant Grips','+2 card selection limit, up to 8 cards. Unlocks 8-card hands.'],
    ['fusion_forge','Fusion Forge','Fused Jokers start at Level 2.'],['echo_chamber','Echo Chamber','Echo cards retrigger one extra time.'],['rune_merchant','Rune Merchant','Runes are twice as likely in the shop and packs.'],
    ['pair_ban','Pair Ban','Pair-based hands no longer exist: Pair, Two Pair, Three of a Kind, Full House, Four, Five, Six, Seven of a Kind, Three Pairs, Double-Triple, Quad House, Flush House and Flush Five become the best remaining hand. Their Planets and Jokers leave the game, and duplicate Jokers never appear.']
  ].map(function (v) { return {id:v[0],name:v[1],description:v[2],price:10}; });
  var voucherById={}; vouchers.forEach(function (v) { voucherById[v.id]=v; });
  var UPGRADES={speed_2:'speed_1',speed_3:'speed_2',negatomical:'negatimic',buggy_friends:'buggstatic',overstock_plus:'overstock',liquidation:'clearance_sale',glow_up:'hone',reroll_glut:'reroll_surplus',omen_globe:'crystal_ball',observatory:'telescope',nacho_tong:'grabber',recyclomancy:'wasteful',tarot_tycoon:'tarot_merchant',planet_tycoon:'planet_merchant',uncommon_tycoon:'uncommon_merchant',money_tree:'seed_money',antimatter:'blank',illusion:'magic_trick',petroglyph:'hieroglyph',retcon:'directors_cut',palette:'paint_brush'};
  var tags = [
    ['uncommon','Uncommon Tag','The next shop has a free Uncommon Joker.'],['rare','Rare Tag','The next shop has a free Rare Joker.'],['negative','Negative Tag','The next generated shop Joker is free and Negative.'],
    ['foil','Foil Tag','The next generated shop Joker is free and Foil.'],['holo','Holographic Tag','The next generated shop Joker is free and Holographic.'],['poly','Polychrome Tag','The next generated shop Joker is free and Polychrome.'],
    ['investment','Investment Tag','Earn $25 after defeating the next Boss Blind.'],['voucher','Voucher Tag','Add another paid voucher to the next shop. Buying the current voucher reveals the next queued voucher.'],['boss','Boss Tag','Reroll the current Ante Boss.'],
    ['standard','Standard Tag','Add a free Mega Standard Pack to the next shop.'],['charm','Charm Tag','Add a free Mega Arcana Pack to the next shop.'],['meteor','Meteor Tag','Add a free Mega Celestial Pack to the next shop.'],['buffoon','Buffoon Tag','Immediately open a free Mega Buffoon Pack. Choose 2 Jokers, then return to Blind selection.'],
    ['handy','Handy Tag','Immediately earn $1 per hand played this run.'],['garbage','Garbage Tag','Immediately earn $1 per unused discard from completed rounds this run.'],['ethereal','Ethereal Tag','Add a free Spectral Pack to the next shop.'],
    ['coupon','Coupon Tag','All initial items and packs in the next shop are free. Vouchers and rerolled items are not free.'],['double','Double Tag','Duplicate the next non-Double Tag gained. Multiple Double Tags stack.'],
    ['juggle','Juggle Tag','+3 hand size for the next Blind only.'],['d6','D6 Tag','The next shop rerolls start at $0, then $1, $2 and so on.'],['top_up','Top-up Tag','Create up to 2 Common Jokers now, if there is room.'],
    ['speed','Speed Tag','Immediately earn $5 per Blind skipped this run, including this skip.'],['orbital','Orbital Tag','Immediately level up one seeded random poker hand 3 times.'],['economy','Economy Tag','Double positive money, gaining at most $40.'],
    ['rune','Rune Tag','Create up to 2 random Runes now, if there is room.'],['fusion','Fusion Tag','Create a random fused Joker if there is room.'],['prism','Prism Tag','The next generated shop Joker is free and Prism.'],['ghost','Ghost Tag','The next generated shop Joker is free and Ghost.']
  ].map(function (t) { return {id:t[0],name:t[1],description:t[2]}; });
  var tagById={}; tags.forEach(function (t) {tagById[t.id]=t;});
  // One knob for every Boss target: the factor in the table below is the
  // printed multiplier, and this is the global extra weight applied to it in
  // blindInfo(). Small and Big Blinds never read it. Tune here, not per row.
  var BOSS_DIFFICULTY=0.25;
  var bosses = [
    ['hook','The Hook','Discard 2 random held cards after each played hand.',1,2],['ox','The Ox','Playing the most-used hand from Blind start sets money to $0.',6,2],
    ['house','The House','The initial hand is face down.',2,2],['wall','The Wall','An extra-large Blind: four times the Small Blind.',2,4],
    ['wheel','The Wheel','1 in 7 drawn cards are face down.',2,2],['arm','The Arm','Level down the played hand before scoring, never below level 1.',2,2],
    ['club','The Club','Club cards are debuffed.',1,2],['fish','The Fish','Cards drawn after playing are face down.',2,2],
    ['psychic','The Psychic','Must play exactly 5 cards.',1,2],['goad','The Goad','Spade cards are debuffed.',1,2],
    ['water','The Water','Start with no discards.',2,2],['window','The Window','Diamond cards are debuffed.',1,2],
    ['manacle','The Manacle','-1 hand size during this Blind.',1,2],['eye','The Eye','Cannot repeat a poker hand type in this Blind.',3,2],
    ['mouth','The Mouth','After the first hand, only that poker hand type may be played.',2,2],['plant','The Plant','Face cards are debuffed.',4,2],
    ['serpent','The Serpent','After playing or discarding, draw exactly 3 cards, even over hand size.',5,2],['pillar','The Pillar','Cards played earlier this Ante are debuffed.',1,2],
    ['needle','The Needle','Only 1 hand this Blind; target equals the Small Blind.',2,1],['head','The Head','Heart cards are debuffed.',1,2],
    ['tooth','The Tooth','Lose $1 per played card.',3,2],['flint','The Flint','Base Chips and Mult are halved before card effects.',2,2],
    ['mark','The Mark','Face cards are drawn face down.',2,2],['amber_acorn','Amber Acorn','Shuffle your Jokers and turn them face down for this Blind. They score normally.',8,2],
    ['verdant_leaf','Verdant Leaf','All cards are debuffed until you sell a Joker during this Blind.',8,2],['violet_vessel','Violet Vessel','An enormous target: six times the Small Blind.',8,6],
    ['crimson_heart','Crimson Heart','One random Joker is disabled before every hand.',8,2],['cerulean_bell','Cerulean Bell','One randomly chosen held card must be selected in every played hand.',8,2],
    ['mirror','The Mirror','The last card played is copied into your next hand.',1,2],
    ['siphon','The Siphon','Start with 1 fewer hand this Blind, never below 1.',2,2],
    ['parched','The Parched','Start with 1 fewer discard this Blind, never below 0.',2,2],
    ['brittle','The Brittle','Glass cards give X1.2 Mult instead of X2 during this Blind.',2,2],
    ['blind_spot','The Blind Spot','The first scoring card has its base Chips halved during this Blind.',3,2]
  ].map(function (b) {return {id:b[0],name:b[1],description:b[2],minAnte:b[3],factor:b[4]};});
  // Level 10 adds to the ordinary rotation, never the existing finale pool.
  // Use native round counters/physical cards; do not introduce a RUN field.
  var levelTenBosses=[
    ['velvet_rope','The Velvet Rope','The first played hand loses one quarter of its base Chips (loss rounded up).',1],
    ['dead_meter','The Dead Meter','Until you discard, base Mult is reduced by 2 (minimum 1).',1],
    ['frostline','The Frostline','The first card that scores loses its own base Chips on its first trigger only. Its other effects still count.',1],
    ['fusebox','The Fusebox','Each played card can score at most twice, including its initial trigger.',3],
    ['cold_seat','The Cold Seat','Held Steel gives ×1.25 Mult instead of ×1.5, including retriggers.',2],
    ['tarnish','The Tarnish','Joker Foil gives +20 Chips instead of +50. Playing-card Foil is unchanged.',2],
    ['milkglass','The Milkglass','Playing-card Holographic gives +4 Mult instead of +10. Joker editions are unchanged.',2],
    ['faultline','The Faultline','Glass cards give ×1.65 Mult instead of ×2. Their chance to break is unchanged.',2],
    ['tally_clerk','The Tally Clerk','Your first discard costs $1 if your Bank has at least $1. It cannot put you in debt.',1],
    ['turnstile','The Turnstile','Each even-numbered play loses 20% of its final score (loss rounded down).',3],
    ['tollhouse','The Tollhouse','At cash out the remaining-hands bonus is capped at $2. Other payouts are unchanged.',1],
    ['lockbox','The Lockbox','Held Gold cards pay just once each at round end, regardless of retriggers.',3],
    ['scrim','The Scrim','After a non-winning play, draw one fewer card if you still hold a card and could draw one.',2],
    ['counterweight','The Counterweight','Each played card outside the scoring set costs 2 base Mult, up to 6 lost and never below 1.',2],
    ['conductor','The Conductor','A Pair made of two different printed suits loses 15 base Chips (minimum 1).',1],
    ['siding','The Siding','Held Blue Seals do not make Planets at round end.',2],
    ['usher','The Usher','On High Card, lose 5 base Chips per held non-Stone card ranked above every played non-Stone card (up to 20 lost, minimum 1).',1],
    ['dimmer','The Dimmer','Playing-card Polychrome gives ×1.2 Mult instead of ×1.5. Joker editions are unchanged.',2],
    ['carbon_plate','The Carbon Plate','Each played card pays its permanent bonus Chips only on its first scoring trigger.',3],
    ['coat_check','The Coat Check','Holding at least two consumables cuts Chips by 20% after Food effects, before the Emerald battery bonus.',2]
  ].map(function(b){return {id:b[0],name:b[1],description:b[2],minAnte:b[3],factor:2,unlockPlayerLevel:10};});
  var levelTwentyBosses=[
    ['sailmaker','The Sailmaker','Playing one card and holding at least four loses one fifth of base Chips (loss rounded up, minimum 1 Chip).',1],
    ['abacus_rail','The Abacus Rail','Play at least two non-Stone cards whose ranks are all even or all odd: lose 2 base Mult (minimum 1). Ace counts as 14.',1],
    ['spent_prism','The Spent Prism','If you used a discard and have none left, lose one fifth of base Chips (loss rounded down, minimum 1 Chip).',1],
    ['signal_knot','The Signal Knot','Lose 1 base Mult for each held non-Stone card beyond two in your most common printed suit (up to 3 lost, minimum 1 Mult).',2],
    ['folded_fan','The Folded Fan','Play a non-Stone Ace with a non-Stone 2 or 3: lose 12 base Chips (minimum 1).',1],
    ['ledger_fold','The Ledger Fold','In a Full House or Flush House, lose 2 base Mult if the triple ranks below the pair (minimum 1 Mult; Ace high).',2],
    ['seven_spokes','The Seven Spokes','Lose 7 base Chips for each held non-Stone 7, up to 21 lost (minimum 1 Chip).',1],
    ['ribbon_press','The Ribbon Press','Bonus cards give +18 Chips instead of +30 per scoring trigger. Other Chips are unchanged.',2],
    ['chalk_mill','The Chalk Mill','Mult cards give +2 Mult instead of +4 per scoring trigger.',2],
    ['quartz_sieve','The Quartz Sieve','Stone cards start at 40 instead of 50 base Chips per scoring trigger. Other bonuses still apply.',2],
    ['silver_rain','The Silver Rain','Playing-card Foil gives +35 Chips instead of +50 per scoring trigger. Joker Foil is unchanged.',2],
    ['lacquer_box','The Lacquer Box','Joker Holographic gives +6 Mult instead of +10. Playing-card Holographic is unchanged.',2],
    ['mica_vault','The Mica Vault','Paper gives +12 Chips instead of +20 per scoring trigger. Its −3 Mult stays the same.',3],
    ['gold_gutter','The Gold Gutter','Scoring Gold Seals pay $2 instead of $3 per trigger. Held Gold cards are unchanged.',3],
    ['empty_balcony','The Empty Balcony','If you leave no cards held, lose 15% Mult after Food effects (never takes positive Mult below 1).',1],
    ['tally_ribbon','The Tally Ribbon','Play at least three cards with only one card scoring: lose one sixth of final score (loss rounded down). Retriggers do not count as extra cards.',2],
    ['copper_inlay','The Copper Inlay','If a Stone card and a non-Stone card both score, lose 15% of final score (loss rounded down).',3],
    ['palette_loom','The Palette Loom','Play non-Stone cards of all four printed suits: lose 15% of final score (loss rounded down).',1],
    ['fringe_meter','The Fringe Meter','If this hand alone scores at least twice the target, skim 10% of its score above the target (loss rounded down). A win stays a win.',3],
    ['tilted_frame','The Tilted Frame','After Food effects, trim 15% of any Chips above 12 times your Mult. Never takes positive Chips below 1.',2],
    ['ink_ruler','The Ink Ruler','Play at least five cards with at least 20 left in the draw pile at scoring start: round Mult down to a multiple of 3 after Food effects (minimum 1 for positive Mult).',2],
    ['tide_gate','The Tide Gate','After discarding at least three cards, move the top draw card to the bottom if it is a non-Stone Jack, Queen, King or Ace and there is another draw card.',2],
    ['frosted_till','The Frosted Till','Defeat this Blind with no discards used and the Blind reward pays $1 less. Other payouts are unchanged.',1],
    ['lantern_switch','The Lantern Switch','If at least one card scores and none is a non-Stone 2–10, lose 12% of final score (loss rounded down).',1],
    ['pocket_wind','The Pocket Wind','Play your last hand with a discard still available: lose 15% of final score (loss rounded down).',2],
    ['plume_gears','The Plume Gears','From the third scoring card onward, each trigger loses 4 of its own base Chips (minimum 1). Other bonuses are unchanged.',3],
    ['star_thimble','The Star Thimble','A successful Lucky Mult roll gives +15 Mult instead of +20. Its odds and money roll are unchanged.',2],
    ['packing_gauge','The Packing Gauge','Start scoring with at least five Jokers and at least five selected cards: lose 10% of final score (loss rounded down).',3],
    ['mirror_brace','The Mirror Brace','If Chips and Mult are equal after Food effects, lose 10% of that Mult (never takes positive Mult below 1).',3],
    ['lace_turn','The Lace Turn','If two or more non-Stone scoring cards add up to exactly 21 in printed rank, lose 18% of final score (loss rounded down). Ace counts as 14.',2]
  ].map(function(b){return {id:b[0],name:b[1],description:b[2],minAnte:b[3],factor:2,unlockPlayerLevel:20};});
  // Bug Bosses: ordinary rotation only (no finale row), one distinct hook each,
  // and every hook reuses an existing Boss mechanism rather than a new one.
  var bugBosses=[
    ['earwig','The Earwig','Cards ranked 2 to 5 are debuffed.',1,2],
    ['mite','The Mite','Hand size is 2 smaller during this Blind.',2,2],
    ['thrips','The Thrips','Red Seals do not retrigger during scoring.',2,2],
    ['wasp','The Wasp','Your rightmost Joker is disabled during this Blind.',3,2],
    ['silverfish','The Silverfish','Consumables cannot be used during this Blind.',3,2],
    ['aphid','The Aphid','Held cards have no effect during this Blind.',4,2],
    ['hornet','The Hornet','Mult is capped at 100 during this Blind.',5,2],
    ['weevil','The Weevil','Joker editions give no bonus during this Blind.',6,2],
    ['planthopper','The Planthopper','The played hand counts 4 levels lower during this Blind, never below level 1.',7,2],
    ['spittlebug','The Spittlebug','Only the first 2 scoring cards count during this Blind.',7,2]
  ].map(function (b) {return {id:b[0],name:b[1],description:b[2],minAnte:b[3],factor:b[4]};});
  bosses=bosses.concat(levelTenBosses,levelTwentyBosses,bugBosses);
  var bossById={}; bosses.forEach(function (b) {bossById[b.id]=b;});
  var PACKS=[
    ['arcana','Arcana Pack','tarot',3,1,4],['jumbo_arcana','Jumbo Arcana Pack','tarot',5,1,6],['mega_arcana','Mega Arcana Pack','tarot',5,2,8],
    ['celestial','Celestial Pack','planet',3,1,4],['jumbo_celestial','Jumbo Celestial Pack','planet',5,1,6],['mega_celestial','Mega Celestial Pack','planet',5,2,8],
    ['standard','Standard Pack','card',3,1,4],['jumbo_standard','Jumbo Standard Pack','card',5,1,6],['mega_standard','Mega Standard Pack','card',5,2,8],
    ['buffoon','Buffoon Pack','joker',2,1,4],['jumbo_buffoon','Jumbo Buffoon Pack','joker',4,1,6],['mega_buffoon','Mega Buffoon Pack','joker',4,2,8],['spectral','Spectral Pack','spectral',2,1,4],
    ['jumbo_spectral','Jumbo Spectral Pack','spectral',4,1,6],['mega_spectral','Mega Spectral Pack','spectral',4,2,8],
    ['bug','Bug Pack','bug',2,1,4],['jumbo_bug','Jumbo Bug Pack','bug',4,1,6],['mega_bug','Mega Bug Pack','bug',4,2,8],['jumbo_bug2','Jumbo Brood Pack','bug',4,1,6],
    ['rune','Rune Pack','rune',2,1,4],['jumbo_rune','Jumbo Rune Pack','rune',4,1,6],['mega_rune','Mega Rune Pack','rune',4,2,8]
  ].map(function (p) {var size=p[0].indexOf('jumbo_')===0?1:p[0].indexOf('mega_')===0?2:0,weights=p[2]==='spectral'?[0.6,0.3,0.07]:p[2]==='joker'||p[2]==='bug'?[1.2,0.6,0.15]:[4,2,0.5];return {id:p[0],name:p[1],type:p[2],count:p[3],choose:p[4],price:p[5],weight:weights[size],description:(p[2]==='bug'?(size===2?'Choose '+p[4]+' of '+p[3]+': bug Jokers and Chitin playing cards.':'Choose '+p[4]+' of '+p[3]+' bug Jokers.'):'Choose '+p[4]+' of '+p[3]+' '+(p[2]==='card'?'playing cards':p[2]==='joker'?'Jokers':p[2]+' cards')+'. Consumables enter inventory; use them separately.')+' Capacity is checked before choosing.'};});
  PACKS.filter(function(p){return p.id==='jumbo_bug2';})[0].description='Choose 1 of 4 Brood Pack bug Jokers. Capacity is checked before choosing.';
  var packById={}; PACKS.forEach(function (p) {packById[p.id]=p;});
  // v19: one free mixed booster after every won Blind. Same frozen pack
  // machinery, same journal, no new storage key.
  var BOOSTER_DEF={id:'booster_choice',name:'Booster Pack',type:'mixed',count:3,choose:1,price:0,weight:0,description:'Choose 1 of 3: a Joker, a Planet or a Tarot.'};
  var CURSES=[
    {id:'no_discards',name:'Sealed Discards',description:'No discards for the whole run. Each Blind starts with 0 discards.'},
    {id:'double_target',name:'Double Trouble',description:'Every Blind target is doubled.'},
    {id:'no_rerolls',name:'Locked Shelves',description:'Shop rerolls are disabled for the whole run.'},
    {id:'no_interest',name:'Empty Vault',description:'Interest never pays at cash out.'},
    {id:'shop_tax',name:'Shop Tax',description:'Shop prices are 25% higher.'},
    {id:'glass_jokers',name:'Glass Jokers',description:'After each played hand, each Joker has a 1 in 6 chance to break (Eternal and Kart Jokers are safe).'}
  ];
  var CURSE_BY_ID={}; CURSES.forEach(function (c) {CURSE_BY_ID[c.id]=c;});
  var CURSE_REWARD=0.5;
  function curseOf(s) {return s&&typeof s.curse==='object'&&s.curse&&CURSE_BY_ID[s.curse.id]?CURSE_BY_ID[s.curse.id]:null;}
  // Sealed Discards owns the discard count for the whole run. One clamp is the
  // rule: every grant, refund and restore passes through sealDiscards (from
  // refresh and on load), so no later path can hand a discard back, and
  // summary() reports the same zero so derived reads agree with the field.
  function sealedDiscards(s) {return curseOf(s)?.id==='no_discards';}
  function sealDiscards(s) {
    if(!sealedDiscards(s))return false;
    s.discards=0;
    if(s.metaBossStart)s.metaBossStart.discardPenalty=0;
    return true;
  }
  // v2 curses pay in Joker slots, not coins: a run-level count the shop cannot sell.
  function curseSlot(s) {return curseOf(s)&&(Number(s.curse.version)|0)>=2?1:0;}
  function offerBooster(s) {
    if(!s||s.phase!=='shop'||isBossRush(s))return false;
    if(!s.booster||typeof s.booster!=='object'||s.booster.version!==1)s.booster={version:1,offered:0,taken:0,skipped:0};
    s.booster.offered++;
    beginPack(s,BOOSTER_DEF,{source:'booster',returnPhase:'shop'});
    return true;
  }
  function mirrorCopy(s,cards) {
    if(!activeBoss(s,'mirror')||!Array.isArray(cards)||!cards.length)return false;
    if(s.score>=s.target||s.phase!=='play')return false;
    var last=cards[cards.length-1];if(!last||!s.cards.some(function(x){return x.id===last.id;}))return false;
    // A copy is a new physical card: a fresh id keeps id-based selection exact,
    // and the cap keeps endless mode from inflating the deck without bound.
    if(s.cards.length>=58)return false;
    var copy=clone(last);copy.id=uid(s,'c');copy.mirrored=true;copy.faceDown=false;delete copy.cardLevel;delete copy.cardXp;
    s.cards.push(copy);s.hand.push(copy);sortHand(s);
    if(s.lastResult&&Array.isArray(s.lastResult.lines)&&s.lastResult.lines.length<250)s.lastResult.lines.push('The Mirror: copied '+describeCard(copy)+' into your next hand.');
    recordBossEffect(s,'mirror','copy-card');
    return true;
  }
  function clone(x) {return JSON.parse(JSON.stringify(x));}
  function fail(message) {throw new Error(message);}
  function check(ok,message) {if(!ok) fail(message);}
  function hash(seed) {var h=2166136261; for(var i=0;i<seed.length;i++){h^=seed.charCodeAt(i);h=Math.imul(h,16777619);} return (h>>>0)||1;}
  function random(s) {var x=s.rng>>>0; x^=x<<13;x^=x>>>17;x^=x<<5;s.rng=x>>>0;return s.rng/4294967296;}
  function int(s,n) {check(n>0,'There are no eligible items.');return Math.floor(random(s)*n);}
  function pick(s,a) {return a[int(s,a.length)];}
  function shuffle(s,a) {for(var i=a.length-1;i>0;i--){var j=int(s,i+1),v=a[i];a[i]=a[j];a[j]=v;}return a;}
  function uid(s,prefix) {return prefix+(s.nextId++);}
  function krillNegativeRoll(s,kind) {if(!s||s.deckId!=='krill')return false;var seq=Number.isSafeInteger(s.krillNegativeSeq)?s.krillNegativeSeq:0;s.krillNegativeSeq=seq+1;var dice={rng:hash('krill-negative|'+String(s.seed)+'|'+kind+'|'+seq)};return int(dice,1000)<Math.max(0,Math.min(1000,Math.round(KRILL_NEGATIVE_RATE*1000)));}
  function krillNegativeEdition(s,kind,edition) {if(!s||s.deckId!=='krill')return edition;if(edition==='negative')return edition;return krillNegativeRoll(s,kind)?'negative':edition;}
  // Boss disable is temporary; Perishable expiry survives every phase/reset/copy.
  // Always test the actual owned object, never a copied ability projection.
  function isJokerActive(j) {return !(j.disabled||j.permanentDisabled||j.perishable&&j.perishTally<=0);}
  function has(s,id) {return s.jokers.some(function (j) {return j.id===id && isJokerActive(j);});}
  // Read-only physical credit allowance shared by payment and UI affordability.
  function creditLimit(s) {return kartOpen(s)?0:has(s,'big_credit_card')?100:has(s,'credit_card')?20:0;}
  function count(s,id) {return s.jokers.filter(function (j) {return j.id===id&&isJokerActive(j);}).length;}
  function xpMultiplier(s) {return Math.min(Number.MAX_SAFE_INTEGER,Math.pow(1.2,s&&s.phase!=='lost'&&Array.isArray(s.jokers)?count(s,'exp_joker'):0));}
  function playerXpMultiplier(s) {var base=xpMultiplier(s),fx=skillFx(s);return Math.min(Number.MAX_SAFE_INTEGER,base*(fx?1+fx.xpPct/100:1));}
  // Preserve historical Level 32/cache behavior. Only explicit canonical authority
  // can unlock the new Level 53 base; no context/legacy call can infer it.
  function permanentCrit(s,actualLevel) {if(s&&s.deckId==='critical')return .10;return s&&s.progressionEnabled===true?(Number.isInteger(actualLevel)&&actualLevel>=53&&actualLevel<=100?.02:s.playerLevel>=32?.01:0):0;}
  function isCopyJoker(j) {return j.id==='blueprint'||j.id==='brainstorm';}
  // Pure UID graph traversal. No RNG, synthetic Jokers, mutation, skip-search,
  // recursive emissions or arbitrary depth limit. Path includes a closing cycle UID.
  function traceCopy(order,sourceUid) {
    var source=order.find(function(j){return j.uid===sourceUid;}),j=source,visited=new Set(),path=[],immediate=null;
    function result(status,terminal,binding){return {status:status,immediateTargetUid:immediate,terminalTargetUid:terminal?terminal.uid:null,terminalName:terminal&&jokerById[terminal.id]?jokerById[terminal.id].name:null,path:path,binding:binding||null};}
    if(!source)return result('no-target');
    while(j){
      path.push(j.uid);if(visited.has(j.uid))return result('cycle');visited.add(j.uid);
      if(!isJokerActive(j))return result('disabled');
      if(!jokerById[j.id]||!COPY_COMPATIBILITY[j.id])return result('incompatible',j);
      if(!isCopyJoker(j)){
        if(COPY_COMPATIBILITY[j.id].kind==='incompatible')return result('incompatible',j);
        return result('compatible',j,{source:source,ability:j,copied:source.uid!==j.uid,path:path});
      }
      var at=order.findIndex(function(x){return x.uid===j.uid;}),next=j.id==='blueprint'?order[at+1]:order[0];
      if(j===source)immediate=next?next.uid:null;
      if(!next)return result('no-target');j=next;
    }
    return result('no-target');
  }
  function resolveJokerAbility(order,sourceUid) {
    var source=order.find(function(j){return j.uid===sourceUid;});
    // Compatibility gates borrowed calls only; native incompatible Jokers still work.
    if(source&&!isCopyJoker(source)&&jokerById[source.id]&&isJokerActive(source))return {source:source,ability:source,copied:false,path:[source.uid]};
    return traceCopy(order,sourceUid).binding;
  }
  function copyInfo(s,sourceUid) {var info=traceCopy(s.jokers,sourceUid);delete info.binding;return info;}
  function captureJokerBindings(s) {var order=s.jokers.slice();return {order:order,bindings:order.map(function(j){return resolveJokerAbility(order,j.uid);})};}
  function bindingLive(s,binding) {return !!binding&&binding.path.every(function(id){var j=s.jokers.find(function(x){return x.uid===id;});return j&&isJokerActive(j);});}
  function eventAllowed(binding,event) {return !binding.copied||COPY_EVENTS[event].indexOf(binding.ability.id)>=0;}
  var yanmaScope=null;
  function yanmaPick(s,key){var h=2166136261,str=String(s&&s.seed||'')+'|yanma|'+key;for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return ((h>>>0)%2)?6:3;}
  function yanmaQuant(s,j,param,n){if(!(s&&s.deckId==='yanma')||!Number.isFinite(n)||n===0)return n;if(Math.abs(n)===3||Math.abs(n)===6)return n;var q=yanmaPick(s,String(j&&j.id||'')+'|'+Math.abs(n));return n<0?-q:q;}
  function yanmaDescription(s,def){if(!(s&&s.deckId==='yanma')||!def||typeof def.description!=='string')return def&&def.description;return def.description.replace(/([+-]?)(X?\$?)(\d+(?:\.\d+)?)/g,function(m,sign,pre,num,offset,str){var n=Number(num);if(!Number.isFinite(n)||n===0||n===3||n===6)return m;var after=str.slice(offset+m.length,offset+m.length+18),before=str.slice(Math.max(0,offset-14),offset);if(/^\s*in\s+\d/i.test(after)||/^\s*(?:cards?|times?|hands?|discards?|rounds?|jokers?|slots?|antes?|packs?|choices?|chances?|seconds?|s|%)\b/i.test(after)||/(?:\bin|\bof)\s*$/i.test(before))return m;var q=yanmaPick(s,String(def.id||'')+'|'+Math.abs(n));return sign+pre+q;});}
  function eachAbility(s,snapshot,event,fn) {snapshot.bindings.forEach(function(b){if(bindingLive(s,b)&&eventAllowed(b,event)){var prev=yanmaScope;yanmaScope={s:s,j:b.ability,event:event,index:0};try{fn(b.ability,b);}finally{yanmaScope=prev;}}});}
  function abilityCount(s,snapshot,event,id) {var n=0;eachAbility(s,snapshot,event,function(j){if(j.id===id)n++;});return n;}
  function abilityLabel(b) {var name=jokerById[b.ability.id].name;return b.copied?jokerById[b.source.id].name+' → '+name:name;}
  function owned(s,id) {return !!s.vouchers[id];}
  function runSpeed(s) {return s&&s.vouchers?(owned(s,'speed_3')?1.25:owned(s,'speed_2')?1.2:owned(s,'speed_1')?1.1:1):1;}
  function activeBoss(s,id) {return s.blindIndex===2 && s.phase==='play' && s.bossId===id && !s.bossDisabled && !has(s,'chicot') && !potionBossSuppressed(s);}
  // Pure legacy lookup: missing HP means the original 3, never write it during
  // queries/hydration. Present malformed HP fails closed instead of healing.
  function mothimHP(j) {return !j||j.id!=='mothim'?0:j.hp===undefined?3:Number.isInteger(j.hp)&&j.hp>=0&&j.hp<=3?j.hp:0;}
  function canMothimAttack(s,index) {
    if(!validateRunVersion(s)||!Array.isArray(s.jokers)||!Number.isInteger(index))return false;
    var j=s.jokers[index];return !!(j&&j.id==='mothim'&&!j.eternal&&isJokerActive(j)&&mothimHP(j)>0&&Object.prototype.hasOwnProperty.call(bossById,s.bossId)&&activeBoss(s,s.bossId));
  }
  function playerLuckMultiplier(s) {return s&&s.progressionEnabled===true&&Number.isInteger(s.playerLevel)&&s.playerLevel>=17&&s.playerLevel<=100?(s.playerLevel>=57?1.375:1.25):1;}
  // Hundredths of a percentage point: 1,000 = +10.00%; additions are exact.
  function luckyBasisPoints(s) {return 1000*count(s,'lucky_joker');}
  function listedLuckMultiplier(s) {return playerLuckMultiplier(s)*Math.pow(2,count(s,'oops_all_sixes'))*potionEffects(s).luckMultiplier*((10000+luckyBasisPoints(s))/10000);}
  // Excellent rank doubles the base chance. The scoring witness below must stay
  // this exact fraction, or scaled kart odds drift away from the listed odds.
  function superCritFraction(s) {const copies=BigInt(count(s,'super_critical_joker'));return [rankRewardTier(s)>=RANK_COLOURFUL?2n*copies:copies,1000n];}
  function superCritBase(s) {return Number(superCritFraction(s)[0])/1000;}
  function scaledKartOdds(s,place,base){
    const [playerN,playerD]=Kart.decimalRatio(playerLuckMultiplier(s)),[potionN,potionD]=Kart.decimalRatio(potionEffects(s).luckMultiplier);
    const d=base[1]*playerD*potionD*10000n;
    const n=base[0]*playerN*potionN*(1n<<BigInt(count(s,'oops_all_sixes')))*BigInt(10000+luckyBasisPoints(s));
    const native=n>d?d:n,scaled=native*BigInt(Kart.luckNumerator(place)),bound=d*BigInt(Kart.LUCK_DEN);
    return [scaled>bound?bound:scaled,bound];
  }
  function listedProbability(s,denominator) {check(Number.isFinite(denominator)&&denominator>0,'Choose a positive probability denominator.');return Math.min(1,listedLuckMultiplier(s)/denominator);}
  function chance(s,denominator) {return random(s)<listedProbability(s,denominator);}
  function favorableChance(s,denominator,base=null) {
    const place=kartModifierPlace(s);
    if(place===null)return chance(s,denominator);
    const [n,d]=scaledKartOdds(s,place,base?base():[1n,BigInt(denominator)]);
    return Kart.below(random(s),n,d);
  }
  function critClockBoostActive(){
    try{
      const KO=globalThis.BOKrillionOcean,app=globalThis.BOApp;
      if(!KO||!app||typeof app.getProfile!=='function')return false;
      const prof=app.getProfile();
      if(!prof||typeof KO.activeSetFor!=='function')return false;
      const set=KO.activeSetFor(prof.krillionDive);
      return !!(set&&set.id==='critting-like-crazy'&&typeof KO.critClockActive==='function'&&KO.critClockActive(Date.now()));
    }catch(_){return false;}
  }
  function critOdds(permanent,potion){
    const [a,b]=Kart.decimalRatio(permanent),[c,d]=Kart.decimalRatio(potion);return [a*d+c*b,b*d];
  }
  function favorableRoll(s,probability) {
    const place=kartModifierPlace(s),draw=random(s);
    if(place===null)return draw<probability;
    const [n,d]=Kart.decimalRatio(probability);
    return Kart.below(draw,n*BigInt(Kart.luckNumerator(place)),d*BigInt(Kart.LUCK_DEN));
  }
  function kartOddsText(n,d){
    const scale=100000000n,rounded=(2n*scale*n+d)/(2n*d),decimal=String(rounded%scale).padStart(8,'0').replace(/0+$/,'');
    return String(rounded/scale)+(decimal?'.'+decimal:'');
  }
  function kartListedOdds(s,denominator){
    const place=kartModifierPlace(s);
    if(place===null)return null;
    check(Number.isSafeInteger(denominator)&&denominator>0,'Choose a positive, whole probability denominator.');
    const [n,d]=scaledKartOdds(s,place,[1n,BigInt(denominator)]);
    return {numerator:String(n),denominator:String(d),effective:Number(n)/Number(d),text:kartOddsText(n*BigInt(denominator),d)+' in '+denominator};
  }
  const nonFavorableListed=new Set(['glass','gros_michel','cavendish','wheel_boss','roulette_remove']);
  // Read-only Settings data: never refresh/hydrate a save or advance its RNG.
  function rarityOdds(s) {
    if(owned(s,'uncommon_tycoon'))return {common:0,uncommon:0.95,rare:0.048,legendary:0.002};
    if(owned(s,'uncommon_merchant'))return {common:0.45,uncommon:0.5,rare:0.048,legendary:0.002};
    return {common:0.7,uncommon:0.25,rare:0.048,legendary:0.002};
  }
  function probabilityInfo(s,actualLevel) {
    s=s||{jokers:[],vouchers:{},stake:'white'};var activeOops=count(s,'oops_all_sixes'),oopsMultiplier=Math.pow(2,activeOops),playerLuck=playerLuckMultiplier(s),potion=potionEffects(s),multiplier=listedLuckMultiplier(s),stake=runStake(s),listed=[
      ['lucky_mult','Lucky +20 Mult',5],['lucky_money','Lucky $20',15],['glass','Glass break',4],['wheel_of_fortune','Wheel of Fortune success',4],
      ['space_joker','Space Joker',4],['eight_ball','8 Ball',4],['reserved_parking','Reserved Parking',2],['business_card','Business Card',2],
      ['bloodstone','Bloodstone',2],['critical_joker','Critical Joker CRIT',25],['hallucination','Hallucination',2],['gros_michel','Gros Michel extinction',6],['cavendish','Cavendish extinction',1000],['wheel_boss','The Wheel face down',7],['boss_disabling_joker','Boss Disabling Joker',3],
      ['roulette_rare','Deadly Roulette Rare',3],['roulette_legendary','Deadly Roulette Legendary',10],['roulette_bank','Deadly Roulette $100',25],['roulette_remove','Deadly Roulette self-destruct',100]
    ].map(function(x){const odds=nonFavorableListed.has(x[0])?null:kartListedOdds(s,x[2]),effective=odds?odds.effective:listedProbability(s,x[2]);return {id:x[0],label:x[1],denominator:x[2],numerator:odds?x[2]*effective:Math.min(x[2],multiplier),baseline:1/x[2],effective,...(odds?{oddsText:odds.text}:{})};});
    var packTotal=PACKS.reduce(function(n,p){return n+p.weight;},0),weights=shelfWeights(s),shelfTotal=weights.reduce(function(n,w){return n+w.w;},0),critClock=critClockBoostActive();
    if(critClock){for(var li=0;li<listed.length;li++){if(listed[li].id==='critical_joker'){listed[li].denominator=10;listed[li].baseline=0.1;listed[li].numerator=Math.min(10,multiplier);listed[li].effective=Math.min(1,0.1*multiplier);delete listed[li].oddsText;}}}
    return {activeOops:activeOops,oopsMultiplier:oopsMultiplier,playerLuckMultiplier:playerLuck,luckyBonusPercent:luckyBasisPoints(s)/100,superCritBase:superCritBase(s),superCritEffective:Math.min(1,superCritBase(s)*multiplier),multiplier:multiplier,listed:listed,potionLuckMultiplier:potion.luckMultiplier,baseCritChance:critClock?0.1:permanentCrit(s,actualLevel)+potion.baseCritChance,baseCritEffectiveChance:Math.min(1,(critClock?0.1:permanentCrit(s,actualLevel)+potion.baseCritChance)*multiplier),permanentCritChance:critClock?0.1:permanentCrit(s,actualLevel),critClockActive:critClock,potionDropChance:Math.min(.5,multiplier/10),potionDropEligible:potionEligible(s)&&!(s.potions&&s.potions.blockedReason)&&(!s.potions||s.potions.inventory.length<potionCapacity(s)),bossDisablePotionChance:potion.bossDisableChance,potionDrop:{unlocked:potionEligible(s),full:!!(s.potions&&s.potions.inventory.length>=potionCapacity(s)),blocked:!!(s.potions&&s.potions.blockedReason),denominator:10,numerator:Math.min(5,multiplier),effective:Math.min(.5,multiplier/10),maximum:.5},potionCrit:{baseline:potion.baseCritChance,effective:Math.min(1,potion.baseCritChance*multiplier)},shopJokerEditions:editionWeights(s,'joker'),standardCardEditions:editionWeights(s,'standard'),
      shopCardEditions:editionWeights(s,'shop_card'),wheelEditions:{foil:0.5,holo:0.35,poly:0.15},rarity:rarityOdds(s),
      shelf:weights.map(function(w){return {type:w.type,weight:w.w,probability:w.w/shelfTotal};}),packs:PACKS.map(function(p){return {id:p.id,weight:p.weight,probability:p.weight/packTotal};}),
      stickers:{eternal:stake.eternal?0.3:0,perishable:stake.perishable?0.3:0,rental:stake.rental?0.3:0,eternalPerishableDisjoint:true,rentalIndependent:true},
      notes:'Per eligible trigger; inventory capacity, rank/suit, debuffs and effect timing still apply. Each active physical Lucky Joker adds 10.00% within its own multiplier. Each active physical Oops doubles listed odds; Level 17+ player luck multiplies them by 1.25 (+25%); Level 57+ applies a further relative +10%, for 1.375 (+37.5%) total in progression-enabled runs. Combined proc odds cap at 100%, including harmful listed effects such as Glass breaks and extinction; shop rarity, editions and fixed rates are unchanged. Sticker rates require a compatible non-Legendary. Wheel edition rates are conditional on success. Pack weights exclude the guaranteed first Buffoon; rarity is the unforced paid shelf baseline (Buffoon has no Legendary roll). Illusion has 20% total editions but its conditional edition split is unverified; see PROBABILITY-REPORT.md.'};
  }
  function note(s,text) {s.log.push(text);if(s.log.length>30)s.log.shift();}
  function addRaceCoins(s,n){
    check(kartLive(s)&&Number.isInteger(n),'Whole race coins require an active race.');
    var before=s.kart.coins,after=before+n,coins=Math.max(0,Math.min(Kart.CAP,after));
     s.kart.coins=coins;if(after>=Kart.CAP)s.kart.carry=Kart.ZERO;
    if(coins>before)s.stats.moneyEarned=interestDelta(s.stats.moneyEarned,50n*BigInt(coins-before));
    return coins-before;
  }
   function emptyRunCash(s){if(kartLive(s)){s.kart.coins=0;s.kart.carry=Kart.ZERO;}else s.money=0;}
  function addMoney(s,n,source) {n=Math.floor(n);if(yanmaScope&&yanmaScope.s===s&&s.deckId==='yanma'&&n!==0&&source!=='sale')n=yanmaQuant(s,yanmaScope.j,yanmaScope.event+'-money'+(yanmaScope.index++),n);if(kartLive(s))return addRaceCoins(s,Math.min(Kart.CAP+1,Math.max(-Kart.CAP-1,n*2)))/2;if(s&&s.deckId==='inflated'&&n>0&&source!=='sale'&&source!=='payout')n=Math.floor(n/3);s.money+=n;if(n>0)s.stats.moneyEarned+=n;return n;}
  // Saga transfers may be in half dollars. Keep the legacy whole-dollar path
  // byte-for-byte unchanged for everything that doesn't use exact transfers.
  function sagaCash(s,coins){
    check(Number.isSafeInteger(coins),'Invalid Saga coin transfer.');
    if(kartLive(s))return addRaceCoins(s,Math.max(-Kart.CAP-1,Math.min(Kart.CAP+1,coins)));
    const cents=50n*BigInt(coins);s.money=interestDelta(s.money,cents);
    if(coins>0)s.stats.moneyEarned=interestDelta(s.stats.moneyEarned,cents);
    return coins;
  }
  function validSagaJokers(s){
    var uids=new Set(),duplicates=new Set(),owned=ownedJokerRows(s);
    for(var j of owned){if(!j)continue;if(uids.has(j.uid))duplicates.add(j.uid);uids.add(j.uid);}
    for(var j of owned){
      if(!j)continue;
      var adjusted='sagaSale' in j||'sagaCoffer' in j;
      if((adjusted||SAGA_IDS.has(j.id))&&(!modeField(j,'id')||!modeField(j,'uid')||typeof j.uid!=='string'||!j.uid||duplicates.has(j.uid)||!interestOwn(jokerById,j.id)))return false;
      if(SAGA_IDS.has(j.id)&&(!modeField(j,'counter')||!interestNat(j.counter,SAGA_STEP_MAX)))return false;
      if('sagaHoney' in j&&(!modeField(j,'sagaHoney')||j.id!=='stingby'||!dataFields(j.sagaHoney,['version','units','batch'])||j.sagaHoney.version!==1||!interestNat(j.sagaHoney.units,SAGA_HONEY_MAX)||j.sagaHoney.units===0||!interestNat(j.sagaHoney.batch)||j.sagaHoney.batch<1||!interestNat(s.nextId)||j.sagaHoney.batch>=s.nextId))return false;
      if('sagaCoffer' in j&&(!modeField(j,'sagaCoffer')||j.id!=='coin_coffer'||!dataFields(j.sagaCoffer,['version','coins'])||j.sagaCoffer.version!==1||!interestNat(j.sagaCoffer.coins,BAT_MAX_DOLLARS*2)||!j.sagaCoffer.coins))return false;
      if('sagaSale' in j&&(!modeField(j,'sagaSale')||!dataFields(j.sagaSale,['version','coins'])||j.sagaSale.version!==1||!Number.isSafeInteger(j.sagaSale.coins)||Math.abs(j.sagaSale.coins)>2*BAT_MAX_DOLLARS||!j.sagaSale.coins||j.sagaSale.coins>0&&!['bat_joker','swoop'].includes(j.id)))return false;
      if(adjusted&&(['sellBonus','edition'].some(k=>k in j&&!modeField(j,k))||('sellBonus' in j&&!interestNat(j.sellBonus))||('edition' in j&&![null,'foil','holo','poly','negative','ghost','prism'].includes(j.edition))||!interestNat(2*baseSellValue(j),2*BAT_MAX_DOLLARS)||!interestNat(saleValueCoins(j),2*BAT_MAX_DOLLARS)))return false;
    }
    for(var rows of [s.consumables,s.shop?.items,s.shop?.packs,s.shop?.voucherQueue,s.pack?.choices,[s.shop?.voucher,s.shop?.cinemaVoucher,s.anteVoucher]])if(Array.isArray(rows)&&rows.some(j=>j&&['sagaHoney','sagaSale','sagaCoffer'].some(k=>k in j)))return false;
    return validSagaLinks(s,owned,duplicates);
  }
  function honeyStock(j){return j?.id==='stingby'?j.sagaHoney?.units??0:0;}
  function canSellHoney(s,id,units,batch){
    if(!s||!['select','play','shop','pack'].includes(s.phase)||kartGrid(s)||!validateRunVersion(s)||typeof id!=='string'||!Number.isSafeInteger(units)||units<=0)return false;
    const j=s.jokers.find(j=>j.uid===id);return honeyStock(j)===units&&j.sagaHoney.batch===batch;
  }
  function liquidateHoney(s,j){const qty=honeyStock(j);if(!qty)return;const coins=sagaCash(s,3*qty);delete j.sagaHoney;note(s,'Stingby sold '+qty+' Honey for '+(kartLive(s)?coins+' race coins':'$'+coins/2)+'.');}
  function sellHoney(s,id,units,batch){check(canSellHoney(s,id,units,batch),'Honey stock or sale window changed. Inspect Stingby again.');liquidateHoney(s,s.jokers.find(j=>j.uid===id));}
  function nabbitTheft(s){
    var choices=[];
    if(s.consumables.length)choices.push('consumable');
    if(raceCash(s)>=1)choices.push('purse');
    if(s.cards.length>1)choices.push('card');
    if(!choices.length||!favorableChance(s,3))return;
    var from=pick(s,choices);
    if(from==='consumable')s.consumables.splice(int(s,s.consumables.length),1);
    if(from==='purse')sagaCash(s,-2);
    if(from==='card')destroyCards(s,[pick(s,s.cards)]);
    sagaCash(s,6);note(s,'Nabbit: stole from your '+from+' and brought back '+(kartLive(s)?'6 race coins':'$3')+'.');
  }
  function sagaGroupParts(ids,keep){
    let runs=[],run=[];for(const id of ids){if(keep(id))run.push(id);else{if(run.length>=2)runs.push(run);run=[];}}if(run.length>=2)runs.push(run);return runs;
  }
  function validSagaLinks(s,owned,duplicates){
    if(!('sagaLinks' in s))return true;
    const v=s.sagaLinks;
    if(!modeField(s,'sagaLinks')||!dataFields(v,['version','groups'])||v.version!==1||!modeArray(v.groups,owned.length*3)||!v.groups.length)return false;
    const cards=new Set(s.cards.map(c=>String(c.id))),seenBySource=new Map();
    for(const g of v.groups){
      if(!dataFields(g,['source','ids'])||typeof g.source!=='string'||duplicates.has(g.source)||!owned.some(j=>j?.uid===g.source&&j.id==='wiggler')||!modeArray(g.ids,6)||g.ids.length<2)return false;
      const seen=seenBySource.get(g.source)||new Set();
      for(const id of g.ids){if(typeof id!=='string'||!cards.has(id)||seen.has(id))return false;seen.add(id);}
      if(seen.size>6)return false;seenBySource.set(g.source,seen);
    }
    return true;
  }
  function pruneSagaLinks(s){
    if(!s.sagaLinks)return;
    const cards=new Set(s.cards.map(c=>String(c.id))),owners=new Set(ownedJokerRows(s).filter(j=>j.id==='wiggler').map(j=>j.uid));
    const groups=s.sagaLinks.groups.flatMap(g=>owners.has(g.source)?sagaGroupParts(g.ids,id=>cards.has(id)).map(ids=>({source:g.source,ids})):[]);
    if(groups.length)s.sagaLinks={version:1,groups};else delete s.sagaLinks;
  }
  function selectionGroup(s,id){
    id=String(id);if(!s?.sagaLinks||s.phase!=='play')return [id];
    const active=new Set(s.jokers.filter(j=>j.id==='wiggler'&&isJokerActive(j)).map(j=>j.uid)),inHand=new Set(s.hand.map(c=>String(c.id)));
    const groups=s.sagaLinks.groups.flatMap(g=>active.has(g.source)?sagaGroupParts(g.ids,x=>inHand.has(x)):[]),seen=new Set([id]);
    let prev=0;while(prev!==seen.size){prev=seen.size;for(const g of groups)if(g.some(x=>seen.has(x)))g.forEach(x=>seen.add(x));}
    return Array.from(seen);
  }
  function checkSagaSelection(s,cards){if(!s.sagaLinks)return;const ids=new Set(cards.map(c=>String(c.id)));for(const id of ids)check(selectionGroup(s,id).every(x=>ids.has(x)),'Select the whole Wiggler chain.');}
  function wigglerCombo(s,cards){
    if(cards.length!==6)return false;
    const worms=s.jokers.filter(j=>j.id==='wiggler'&&isJokerActive(j));if(!worms.length)return false;
    const row=s.hand.filter(c=>cards.includes(c));
    const groups=worms.flatMap(j=>sagaGroupParts(row.map(c=>favorableChance(s,3)?String(c.id):null),id=>id!==null).map(ids=>({source:j.uid,ids})));
    if(groups.length)s.sagaLinks={version:1,groups};else delete s.sagaLinks;
    return groups.some(g=>g.ids.length>=5);
  }
  function coinCofferWindow(s){
    if(!kartLive(s)||s.phase!=='play')return;
    for(const j of s.jokers){
      if(j.id!=='coin_coffer'||!isJokerActive(j)||!s.kart.coins||random(s)>=1/3)continue;
      let total=0;
      for(const [odds,coins] of [[1,2],[3,6],[5,10]]){
        if(!s.kart.coins)break;
        if(odds===1||random(s)<1/odds)total-=addRaceCoins(s,-Math.min(coins,s.kart.coins));
      }
      if(total){setCofferCoins(j,cofferCoins(j)+total);note(s,'Coin Coffer took '+total+' race coins into its sell value.');}
    }
  }
  // Per-action, transient receipts: capture eligibility at the actual mutation,
  // BEFORE play ends/ability suppression changes. Never infer events in queries,
  // hydration or level sync. See LEVEL19-BOSS-REWARDS.md for batch boundaries.
  var bossEffectActions=new WeakMap();
  function bossEffect(s,id,event) {
    return s.progressionEnabled===true&&Number.isInteger(s.playerLevel)&&s.playerLevel>=19&&s.playerLevel<=100&&activeBoss(s,id)?{bossId:id,event:event}:null;
  }
  function recordBossEffect(s,id,event) {var events=bossEffectActions.get(s),receipt=bossEffect(s,id,event);if(events&&receipt)events.push(receipt);}
  function finite(n) {return Math.max(0,Math.min(Number.MAX_VALUE,Number.isFinite(n)?n:Number.MAX_VALUE));}
  function face(s,c) {return c.enhancement!=='stone'&&(c.rank>=11&&c.rank<=13||has(s,'pareidolia'));}
  function rankChips(c) {return c.rank===14?11:Math.min(c.rank,10);}
  function suit(c,suit,s) {if(c.enhancement==='stone')return false;if(c.enhancement==='wild'||s&&potionEffects(s).allSuits)return true;if(s&&has(s,'smeared_joker'))return (c.suit==='S'||c.suit==='C')===(suit==='S'||suit==='C');return c.suit===suit;}
  function jokerEditionCost(ed) {return ed==='foil'?2:ed==='holo'?3:ed==='ghost'?4:ed==='poly'||ed==='negative'?5:ed==='prism'?6:0;}
  function baseSellValue(item) {
    if(item.rental)return Math.max(1,1+(item.sellBonus||0));
    var def=jokerById[item.id],original=oldStageBankBases[item.id];
    // Persisted purchase bases identify already-owned physical A/A2 copies.
    // Keep their original basis but use the *current* edition, as before.
    var oldCopy=original!==undefined&&(item.price===undefined||[0,2,3,5].some(function(ed){return item.price===original+ed;}));
    var base=def?(oldCopy?original:def.price)+jokerEditionCost(item.edition):item.price===undefined?3:item.price;
    return Math.max(1,Math.floor(base/2)+(item.sellBonus||0));
  }
  // Only an explicit validated offset allows a native $0 Joker sale. Compute
  // against the same edition/sticker/growth quote used everywhere else.
  var BAT_MAX_DOLLARS=Math.floor(Number.MAX_SAFE_INTEGER/100);
  function legacySellValue(item){return baseSellValue(item)+(interestOwn(item,'batSellOffset')?item.batSellOffset:0);}
  function cofferCoins(j){return j.sagaCoffer?.coins||0;}
  function alteredSagaSale(j){return 'sagaSale' in j||'sagaCoffer' in j;}
  function saleValueCoins(j){return legacySellValue(j)*2+(j.sagaSale?.coins||0)+cofferCoins(j);}
  function sellValue(item){return alteredSagaSale(item)?saleValueCoins(item)/2:legacySellValue(item);}
  // Excellent rank lifts the Joker sale price by 25%, rounded to whole coins.
  // Display and the plain sale payout read this; Bat, the coffer, saga values
  // and every other consumer keep the untouched native quote above.
  function rankSellValue(s,item){
    let value=sellValue(item);if(s&&s.deckId==='inflated')value=Math.floor(value*0.6);
    if(alteredSagaSale(item)||!rankBenefitRun(s)||rankRewardTier(s)<RANK_COLOURFUL)return value;
    return Math.round(value*1.25);
  }
  function setCofferCoins(j,coins){check(interestNat(coins,2*BAT_MAX_DOLLARS),'Coffer value exceeds safe coin range.');if(coins)j.sagaCoffer={version:1,coins};else delete j.sagaCoffer;}
  function adjustSagaValue(j,delta){
    const value=saleValueCoins(j)+delta,offset=(j.sagaSale?.coins||0)+delta;
    check(interestNat(value,2*BAT_MAX_DOLLARS)&&Number.isSafeInteger(offset)&&Math.abs(offset)<=2*BAT_MAX_DOLLARS,'Saga sale value exceeds safe coin range.');
    if(offset)j.sagaSale={version:1,coins:offset};else delete j.sagaSale;
  }
  function drainSagaSale(j,coins){const premium=Math.min(coins,cofferCoins(j));if(premium)setCofferCoins(j,cofferCoins(j)-premium);if(coins>premium)adjustSagaValue(j,premium-coins);}
  function swoopCashout(s){
    const owned=ownedJokerRows(s);
    for(const j of s.jokers){
      if(j.id!=='swoop'||!isJokerActive(j))continue;let taken=0;
      for(const donor of owned){if(donor===j)continue;const coins=Math.min(2,saleValueCoins(donor));if(coins>0){drainSagaSale(donor,coins);taken+=coins;}}
      if(taken){adjustSagaValue(j,taken);note(s,'Swoop gained $'+taken/2+' sell value.');}
    }
  }
  function setBatSellValue(j,value) {check(interestNat(value,BAT_MAX_DOLLARS),'Bat Joker sale value exceeds safe-dollar range.');var offset=value-baseSellValue(j);if(offset)j.batSellOffset=offset;else delete j.batSellOffset;}
  function batCashout(s) {
    s.jokers.slice().forEach(function(bat){
      if(bat.id!=='bat_joker'||!isJokerActive(bat))return;
      var other=s.jokers.filter(function(j){return j.uid!==bat.uid;});if(!other.length)return;
      var donor=pick(s,other),amount=sellValue(donor);if(!amount)return;
      if(alteredSagaSale(bat)||alteredSagaSale(donor)){drainSagaSale(donor,2*amount);adjustSagaValue(bat,2*amount);}
      else {check(interestNat(amount,BAT_MAX_DOLLARS),'Invalid Bat Joker donor value.');setBatSellValue(bat,sellValue(bat)+amount);setBatSellValue(donor,0);}
      note(s,'Bat Joker drained $'+amount+' sell value from '+jokerById[donor.id].name+'.');
    });
  }
  // Meta rules are opt-in. Legacy saves acquire a fresh event ledger only when
  // setPlayerLevel is called; historical cash/hand levels/wins never imply XP.
  function validPlayerLevel(n) {check(Number.isInteger(n)&&n>=1&&n<=100,'Choose a valid player level (1-100).');}
  function level10DealActive(s) {return s.level10Deal===true&&s.progressionEnabled===true&&Number.isInteger(s.playerLevel)&&s.playerLevel>=10&&s.playerLevel<=100;}
  function setLevel10Deal(s,on) {
    check(typeof on==='boolean','Choose ON or OFF for the Level 10 deal.');
    check(!on||s.progressionEnabled===true&&Number.isInteger(s.playerLevel)&&s.playerLevel>=10&&s.playerLevel<=100,'Reach player level 10 to enable this deal.');
    // Capacity changes now; only an ordinary draw/refill supplies extra cards.
    // OFF never destroys an existing card or replays any round-end settlement.
    s.level10Deal=on;refresh(s);
  }
  function setHandSort(s,mode) {check(mode==='rank'||mode==='suit'||mode==='random','Choose Random, Rank or Suit sorting.');s.handSortMode=mode;}
  // Only random-target selection needs deal-order bookkeeping. Held effects and
  // user selections retain their visible/manual-sort order, as before.
  function handInDrawOrder(s) {
    var result=[],byId=new Map(s.hand.map(function(c){return [c.id,c];}));
    (Array.isArray(s.handDrawOrder)?s.handDrawOrder:[]).forEach(function(id){if(byId.has(id)){result.push(byId.get(id));byId.delete(id);}});
    s.hand.forEach(function(c){if(byId.has(c.id)){result.push(c);byId.delete(c.id);}});return result;
  }
  function sortHand(s,preserveOrder,manual=false) {
    s.handSortMode=s.handSortMode==='suit'?'suit':s.handSortMode==='random'?'random':'rank';
    s.handDrawOrder=handInDrawOrder(s).map(function(c){return c.id;});
    if(preserveOrder)return;
    var mode=s.handSortMode;
    if(mode==='random'){
      // A random order is a real shuffle on the button click only. Draws and
      // refills keep the visible permutation, so new cards append in place.
      if(!manual)return;
      var randomize=function(list){
        if(list.length<2)return;
        var before=list.map(function(c){return c.id;}).join('|');
        for(var attempt=0;attempt<4;attempt++){
          shuffle(s,list);
          if(list.map(function(c){return c.id;}).join('|')!==before)return;
        }
        var first=list.shift();list.push(first);
      };
      if(s.hand.some(c=>c.sagaIce)){
        // Shuffle segments separately so no card moves through an Ice anchor.
        let start=0;
        for(let end=0;end<=s.hand.length;end++)if(end===s.hand.length||s.hand[end].sagaIce){
          const segment=s.hand.slice(start,end).filter(c=>!c.faceDown);
          randomize(segment);let i=0;
          for(let pos=start;pos<end;pos++)if(!s.hand[pos].faceDown)s.hand[pos]=segment[i++];start=end+1;
        }
        return;
      }
      var shuffled=s.hand.filter(function(c){return !c.faceDown;});
      randomize(shuffled);var j=0;
      s.hand=s.hand.map(function(c){return c.faceDown?c:shuffled[j++];});
      return;
    }
    var compare=function(a,b){
      return (mode==='suit'?a.suit.localeCompare(b.suit)||b.rank-a.rank:b.rank-a.rank||a.suit.localeCompare(b.suit))||String(a.id).localeCompare(String(b.id));
    };
    if(manual&&s.hand.some(c=>c.sagaIce)){
      // Sort segments separately so no card moves through an Ice anchor.
      let start=0;
      for(let end=0;end<=s.hand.length;end++)if(end===s.hand.length||s.hand[end].sagaIce){
        const sorted=s.hand.slice(start,end).filter(c=>!c.faceDown).sort(compare);let i=0;
        for(let pos=start;pos<end;pos++)if(!s.hand[pos].faceDown)s.hand[pos]=sorted[i++];start=end+1;
      }
      return;
    }
    var visible=s.hand.filter(function(c){return !c.faceDown;}).sort(compare),i=0;
    // Hidden anchors never move or consult their secret rank/suit values.
    s.hand=s.hand.map(function(c){return c.faceDown?c:visible[i++];});
  }
  function canMoveHandCard(s,from,to){
    if(s?.phase!=='play'||!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=s.hand.length||to>=s.hand.length)return false;
    // When Ice is possible, all concealed cards look equally immovable. The
    // rule uses the public unlock, not a test of a hidden card's layers.
    const conceal=s.coinUnlocks?.includes('penguin')||s.jokers.some(j=>j.id==='penguin');
    return !s.hand.slice(Math.min(from,to),Math.max(from,to)+1).some(c=>c.sagaIce||conceal&&c.faceDown);
  }
  function moveHandCard(s,from,to){check(canMoveHandCard(s,from,to),'A face-down or Ice card blocks that move.');[s.hand[from],s.hand[to]]=[s.hand[to],s.hand[from]];}
  function playerBlindFactor(s) {return s.progressionEnabled===true&&Number.isInteger(s.playerLevel)&&s.playerLevel>=6&&s.playerLevel<=100?.975*(s.playerLevel>=8?.95:1):1;}
  function roundBlindFactor(s) {
    if(['play','cashout','lost','won'].indexOf(s.phase)>=0){
      var saved=s.roundBlindLevelFactor;
      if(saved&&saved.round===s.round&&saved.ante===s.ante&&saved.blindIndex===s.blindIndex)return saved.factor;
      // A pre-feature in-progress save keeps its original challenge this round.
      return 1;
    }
    return playerBlindFactor(s);
  }
  function validatedCoinUnlocks(ids) {
    check(Array.isArray(ids),'Choose an array of coin-unlocked Joker IDs.');var result=[];
    for(var i=0;i<ids.length;i++){var id=ids[i];check(typeof id==='string'&&Object.prototype.hasOwnProperty.call(jokerById,id)&&jokerById[id].requiresCoinUnlock===true,'Unknown coin-unlocked Joker ID.');if(result.indexOf(id)<0)result.push(id);}
    return result;
  }
  function coinJokerEligible(s,def) {return !def.requiresCoinUnlock||Array.isArray(s.coinUnlocks)&&s.coinUnlocks.indexOf(def.id)>=0;}
  function isJokerCoinLocked(s,item) {var def=item&&item.type==='joker'&&jokerById[item.id];return !!def&&!coinJokerEligible(s,def);}
  function setCoinUnlocks(s,ids) {s.coinUnlocks=validatedCoinUnlocks(ids);}
  // Actual profile overrides are mandatory in the app; two-argument legacy
  // actions retain their synchronized run-level fallback. No query writes it.
  function selectionLimit(s,actualLevel,action='play') {
    if(practiceRuns.has(s))return 6;
    if(s&&s.deckId==='yanma')return 6;
    if(actualLevel!==undefined)validPlayerLevel(actualLevel);
    const native=actualLevel!==undefined?actualLevel:s?.progressionEnabled===true?s.playerLevel:undefined;
    const hasTray=Array.isArray(s?.jokers),cap=(Number.isInteger(native)&&native>=35&&native<=100||action==='play'&&hasTray&&has(s,'wiggler'))?6:5;
    return Math.min(8,cap+(hasTray&&(has(s,'dolphin')||has(s,'hercules_beetle'))?1:0)+(hasTray&&owned(s,'giant_grips')?2:0));
  }
  function selectionActualLevel(options) {
    if(options===undefined)return undefined;
    check(options&&typeof options==='object'&&Object.getPrototypeOf(options)===Object.prototype,'Supply selection options with the actual player level.');
    var keys=Reflect.ownKeys(options),d=Object.getOwnPropertyDescriptor(options,'actualLevel');
    check(keys.length===1&&keys[0]==='actualLevel'&&d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value'),'Supply only the actual player level for selection.');
    validPlayerLevel(d.value);return d.value;
  }
  function handKeysForLimit(limit){var six=['double_triple','six','three_pairs','quad_house'],seven=['seven_straight','seven'],eight=['eight_flush','eight_straight'];return Object.keys(HANDS).filter(function(k){return eight.indexOf(k)>=0?limit>=8:limit>=7||seven.indexOf(k)<0&&(limit>=6||six.indexOf(k)<0);});}
  function availableHandKeys(s) {return handKeysForLimit(selectionLimit(s)).filter(function(k){return !(pairBanActive(s)&&pairBanHand(k));});}
  function startingHandKeys(actual){return handKeysForLimit(selectionLimit(null,actual));}
  function metaBaseSlots(s) {return s.progressionEnabled===true?(s.playerLevel>=35?6:s.playerLevel<4?3:s.playerLevel===4?4:5):5;}
  function nonnegativeSlots(s) {if(practiceRuns.has(s))return 10;if(s&&s.deckId==='yanma')return 6;var stats=erraticStats(s);return (stats?stats.jokerSlots:metaBaseSlots(s))+(s.deckId==='black'?(enhancedDeck(s)?2:1):0)-(s.deckId==='painted'?1:0)+(owned(s,'antimatter')?1:0)+(rankRewardTier(s)>=4?1:0)+(rankRewardTier(s)>=RANK_ELEVEN?1:0)+curseSlot(s);}
  function normalizeProgression(s) {
    if(s.progressionEnabled!==true)return;
    validPlayerLevel(s.playerLevel);
    if(s.progressEvents===undefined)s.progressEvents=[];
    check(Array.isArray(s.progressEvents),'Invalid progression event ledger.');
    var last=s.progressEvents.reduce(function(n,e){check(e&&Number.isSafeInteger(e.seq)&&e.seq>0,'Invalid progression event sequence.');check(validStakeXpReceipt(e),'Invalid Stake XP snapshot.');return Math.max(n,e.seq);},0);
    if(s.progressSeq===undefined)s.progressSeq=last;
    check(Number.isSafeInteger(s.progressSeq)&&s.progressSeq>=0,'Invalid progression event sequence.');s.progressSeq=Math.max(s.progressSeq,last);
    if(s.jokerReserve===undefined)s.jokerReserve=[];check(Array.isArray(s.jokerReserve),'Invalid Joker reserve.');
    s.metaBossDisableUsed=s.metaBossDisableUsed===true;
    if(s.metaBossBonusRound===undefined)s.metaBossBonusRound=null;
    if(s.stats.bossesWon===undefined)s.stats.bossesWon=0;
    if(s.stats.highestAnteDefeated===undefined)s.stats.highestAnteDefeated=0;
  }
  function enableProgression(s,n) {
    validPlayerLevel(n);s.progressionEnabled=true;s.playerLevel=n;s.progressEvents=[];s.progressSeq=0;
    normalizeProgression(s);
  }
  function progressEvent(s,kind,baseXp,context) {
    if(isBossRush(s)&&kind!=='hand-play')return; // Filter BEFORE allocating a sequence/receipt.
    if(s.progressionEnabled!==true||baseXp<=0&&!(baseXp===0&&kind==='blind-win'&&context&&context.ante===0))return;
    check(Number.isFinite(baseXp)&&Number.isSafeInteger(s.progressSeq)&&s.progressSeq<Number.MAX_SAFE_INTEGER,'Invalid progression XP.');
    var event=Object.assign({seq:++s.progressSeq,kind:kind,baseXp:baseXp},context);
    event.stakeXp10=runStake(s).xpTenths;
    if(s.deckId==='xp')event.deckXpMultiplier=3;
    if(s.difficulty==='advanced')event.modeXpMultiplier=1.5;
    if(s.potions)event.potionXpMultiplier=potionEffects(s).xpMultiplier;
    var poker=pokerContexts.get(s);if(poker)event.pokerXpMultiplier=poker.pokerXpMultiplier;
    // Exp Jokers x the Skill Tree XP bonus, frozen now: a later purchase or respec never changes this event.
    var xpFactor=playerXpMultiplier(s);if(xpFactor!==1)event.jokerXpMultiplier=xpFactor;
    s.progressEvents.push(event);
  }
  // No Joker is ever benched. Every owned Joker stays active, even above the
  // current limit (as in vanilla): the limit only blocks buying more. Parked
  // entries from older saves return to the active row on their own.
  function rebalanceJokers(s) {
    if(s.progressionEnabled!==true)return;
    if(s.jokerReserve===undefined)s.jokerReserve=[];
    var active=s.jokers.slice(),reserve=s.jokerReserve.slice(),all=active.concat(reserve),byUid={},seen={};
    all.forEach(function(j){check(j&&j.uid&&!byUid[j.uid],'Invalid or duplicate owned Joker UID.');byUid[j.uid]=j;});
    var order=(s.jokerReserveOrder||[]).filter(function(id){if(!byUid[id]||seen[id])return false;seen[id]=true;return true;});
    all.forEach(function(j){if(!seen[j.uid]){order.push(j.uid);seen[j.uid]=true;}});
    var activeIds={},keep={},cursor=0;active.forEach(function(j){activeIds[j.uid]=true;keep[j.uid]=true;});
    order=order.map(function(id){return activeIds[id]?active[cursor++].uid:id;});
    reserve.forEach(function(j){keep[j.uid]=true;});
    s.jokers=order.filter(function(id){return keep[id];}).map(function(id){return byUid[id];});
    s.jokerReserve=[];s.jokerReserveOrder=order;
  }
  /* ---- Study Deck ---------------------------------------------------------
     Every playing card carries one permanent Spanish-History question from the
     80-question bank (the three school tests in one pool), a colour tier (0 =
     none) and permanent bonus Chips. All of it is optional data: a run without
     these fields is a run without the deck, and every older save keeps loading
     untouched. */
  var STUDY_SAVED_MAX=252,STUDY_TIER_MULT=[0,1,2,3,4,5,6,7,8],STUDY_TIER_NAMES=['','Red','Orange','Yellow','Green','Blue','Purple','Pink','Black'];
  var studyBankCache=null,studyOrders=Object.create(null),studyOrderKeys=[];
  // Written answers are compared after this normalisation: case, accents, every
  // sign that is not a letter, digit or apostrophe, repeated spaces and a single
  // leading article. So «À», «à» and « a » agree, and «une veste» == «veste».
  // The article is only cut when something is left, so «a» is never eaten.
  function studyKey(text) {
    var raw=String(text===undefined||text===null?'':text).toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2018\u2019`]/g,"'")
      .replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();
    if(!raw)return '';
    var cut=raw.replace(/^(le|la|les|l'|un|une|des|du|el|los|las|una|unos|unas|the|an)\s+/,'');
    return cut.length?cut:raw;
  }
  // One entry is either a tipo-test question (three options and a key) or a
  // written one (a list of accepted answers plus the form shown when he is
  // wrong). The shown form must itself be one of the accepted answers.
  function studyEntry(q) {
    if(!q||typeof q!=='object'||typeof q.id!=='string'||typeof q.q!=='string'||typeof q.b!=='string')return false;
    if(Array.isArray(q.w)){
      if(!q.w.length||q.w.some(function(t){return typeof t!=='string'||!studyKey(t);})||typeof q.show!=='string')return false;
      var key=studyKey(q.show);
      return !!key&&q.w.some(function(t){return studyKey(t)===key;});
    }
    return Array.isArray(q.o)&&q.o.length===3&&q.o.every(function(o){return typeof o==='string';})&&Number.isInteger(q.a)&&q.a>=0&&q.a<3;
  }
  function studyWritten(q) {return Array.isArray(q.w);}
  function studyReveal(q) {return studyWritten(q)?q.show:q.o[q.a];}
  function studyAccepts(q,answer) {
    if(typeof answer!=='string'||!studyWritten(q))return false;
    var key=studyKey(answer);
    return !!key&&q.w.some(function(t){return studyKey(t)===key;});
  }
  function studyBank() {
    if(studyBankCache)return studyBankCache;
    var bank=typeof globalThis!=='undefined'?globalThis.BOStudyQuestions:null;
    if(!bank&&typeof require==='function'){try{bank=require('./study-questions-es.js');}catch(_){bank=null;}}
    check(bank&&typeof bank==='object'&&typeof bank.title==='string'&&bank.title.length>0&&Array.isArray(bank.questions)&&bank.questions.length>0&&bank.questions.every(studyEntry),'Load the Study question bank before the engine.');
    studyBankCache=bank;return bank;
  }
  function studyQuestions() {return studyBank().questions;}
  function studyTitle() {return studyBank().title;}
  // The seed fixes one order for the whole pool: the starting deck gets 52
  // distinct questions and every card added later continues the same sequence.
  function studyOrder(s) {
    var bank=studyQuestions(),size=bank.length,key=String(s&&s.seed!==undefined?s.seed:''),cached=studyOrders[key];
    if(cached&&cached.length===size)return cached;
    var arr=[],i=0,dice={rng:hash(key+'|study-deck')};
    for(i=0;i<size;i++)arr.push(i);
    for(i=size-1;i>0;i--){var j=int(dice,i+1),swap=arr[i];arr[i]=arr[j];arr[j]=swap;}
    if(studyOrderKeys.length>=6){studyOrderKeys.forEach(function(k){delete studyOrders[k];});studyOrderKeys.length=0;}
    studyOrderKeys.push(key);studyOrders[key]=arr;return arr;
  }
  function isStudyRun(s) {return !!s&&s.deckId==='study';}
  function studyWrongCount(s) {return s&&Number.isInteger(s.studyWrong)&&s.studyWrong>0?s.studyWrong:0;}
  // Saved cards from the 252-question build keep their index; the new pool is
  // read modulo its size so every old Study save still opens and plays.
  function studyQuestion(c) {
    var bank=studyQuestions(),index=c&&c.studyQ;
    check(Number.isInteger(index)&&index>=0&&index<Math.max(STUDY_SAVED_MAX,bank.length),'This Study card has no question.');
    return bank[index%bank.length];
  }
  function studyAssign(s,c) {
    if(!isStudyRun(s))return c;
    var seq=s.studySeq||0;
    c.studyQ=studyOrder(s)[seq%studyQuestions().length];s.studySeq=seq+1;c.studyTier=0;c.studyChips=0;return c;
  }
  function studyChoice(s,c,choice) {
    var q=studyQuestion(c);
    if(studyWritten(q))return studyAccepts(q,choice);
    check(Number.isInteger(choice)&&choice>=0&&choice<q.o.length,'Answer every Study card with one of its three options.');
    return choice===q.a;
  }
  // Pure preview of one answer: the table paints it, the play path commits it.
  function studyEffect(s,c,correct) {
    var tier=Number.isInteger(c.studyTier)?c.studyTier:0,chips=Number.isInteger(c.studyChips)?c.studyChips:0;
    if(!correct)return {correct:false,xp:0,tier:tier,tierAfter:tier,mult:STUDY_TIER_MULT[tier],multAfter:STUDY_TIER_MULT[tier],chips:chips,streak:0};
    var streak=(Number.isInteger(s.studyStreak)?s.studyStreak:0)+1;
    var after=tier%8+1;return {correct:true,xp:Math.min(15,4+streak),tier:tier,tierAfter:after,mult:STUDY_TIER_MULT[tier],multAfter:STUDY_TIER_MULT[after],chips:chips+5,streak:streak};
  }
  function studyQuiz(s,ids) {
    if(!isStudyRun(s))return [];
    var title=studyTitle();
    return selected(s,ids,s.hand,selectionLimit(s),1).map(function(c){
      var q=studyQuestion(c);
      return {id:c.id,rank:c.rank,suit:c.suit,stone:c.enhancement==='stone',tier:Number.isInteger(c.studyTier)?c.studyTier:0,title:title,block:q.b,question:{id:q.id,q:q.q,written:studyWritten(q),o:studyWritten(q)?[]:q.o.slice()}};
    });
  }
  function studyCheck(s,id,choice) {
    check(isStudyRun(s),'This run has no Study questions.');
    var c=s.hand.find(function(x){return x.id===id;});
    check(c,'A Study card is not in hand.');
    var correct=studyChoice(s,c,choice);
    var q=studyQuestion(c);
    return Object.assign(studyEffect(s,c,correct),{id:c.id,choice:choice,written:studyWritten(q),reveal:studyReveal(q)});
  }
  // Authoritative grading. The table only ever submits card ids and the answer
  // the player gave: an option index for a tipo test, his own text for a written
  // question. The engine is the only place that decides if it is right.
  function studyGrade(s,cards,answers) {
    if(!isStudyRun(s))return;
    check(answers!==null&&typeof answers==='object'&&!Array.isArray(answers),'Study answers are required for this deck.');
    var keys=Reflect.ownKeys(answers).filter(function(k){return typeof k==='string';});
    check(keys.length===cards.length,'Answer every played card exactly once.');
    var marks=typeof s.studyMarks==='string'?s.studyMarks:'';
    cards.forEach(function(c){
      check(Object.prototype.hasOwnProperty.call(answers,c.id),'Every played card must be answered.');
      var effect=studyEffect(s,c,studyChoice(s,c,answers[c.id]));
      marks+=effect.correct?'C':'W';
      if(effect.correct){
        c.studyChips=effect.chips;c.studyTier=effect.tierAfter;s.studyStreak=effect.streak;
        progressEvent(s,'study-answer',effect.xp,{studyStreak:effect.streak});
      }else{
        s.studyStreak=0;s.studyWrong=studyWrongCount(s)+1;c.studyDown=true;c.debuffed=true;
      }
    });
    s.studyMarks=marks;
  }
  function validStudyRun(s) {
    var study=isStudyRun(s),names=['studyQ','studyTier','studyChips','studyDown'],runNames=['studyWrong','studyStreak','studySeq','studyMarks'];
    function clean(c){return !c||typeof c!=='object'||!names.some(function(k){return Object.prototype.hasOwnProperty.call(c,k);});}
    if(!study){
      if(runNames.some(function(k){return k in s;}))return false;
      var loose=[].concat(Array.isArray(s.cards)?s.cards:[],Array.isArray(s.hand)?s.hand:[],Array.isArray(s.drawPile)?s.drawPile:[],Array.isArray(s.discardPile)?s.discardPile:[],(s.shop?.items||[]).map(function(r){return r&&r.card;}),(s.pack?.choices||[]).map(function(r){return r&&r.card;}));
      return loose.every(clean);
    }
    if(!runNames.every(function(k){return modeField(s,k);}))return false;
    if(!Number.isInteger(s.studySeq)||s.studySeq<0||s.studySeq>10000000)return false;
    if(!Number.isInteger(s.studyWrong)||s.studyWrong<0||s.studyWrong>1000000)return false;
    if(!Number.isInteger(s.studyStreak)||s.studyStreak<0||s.studyStreak>1000000)return false;
    if(typeof s.studyMarks!=='string'||s.studyMarks.length>1000000||/[^CW]/.test(s.studyMarks))return false;
    // The answer log must reproduce the counters the run carries.
    var wrong=0,streak=0,i=0;
    for(i=0;i<s.studyMarks.length;i++){if(s.studyMarks.charAt(i)==='W'){wrong++;streak=0;}else streak++;}
    if(wrong!==s.studyWrong||streak!==s.studyStreak)return false;
    // Every paid correct answer must be the streak it was actually paid at.
    var events=Array.isArray(s.progressEvents)?s.progressEvents.filter(function(e){return e&&e.kind==='study-answer';}):[];
    if(events.length){
      var cursor=0,paid=0;
      for(i=0;i<s.studyMarks.length&&cursor<events.length;i++){
        if(s.studyMarks.charAt(i)==='W'){paid=0;continue;}
        var e=events[cursor++];paid++;
        if(!modeField(e,'studyStreak')||e.studyStreak!==paid)return false;
        if(e.baseXp!==Math.min(15,4+paid))return false;
      }
      if(cursor!==events.length)return false;
    }
    return true;
  }
  function summary(s,ignoreManacle) {
    var n=s.jokers.filter(function(j){return j.edition==='negative';}).length,negativeCards=s.cards.filter(function(c){return c.edition==='negative';}).length,enhanced=enhancedDeck(s),stats=erraticStats(s),tier=rankRewardTier(s),sk=skillFx(s)||{};
    var hand=(stats?stats.handSize:8+(s.progressionEnabled===true&&Number.isInteger(s.playerLevel)&&s.playerLevel>=43&&s.playerLevel<=100?1:0))+potionEffects(s).handSizeBonus+(level10DealActive(s)?1:0)+(s.deckId==='painted'?(enhanced?3:2):0)+(s.deckId==='twilight'?(enhanced?2:1):0)+(s.deckId==='study'?3:0)-(enhanced&&s.deckId==='black'?1:0)+(s.handSizeBonus||0)+(owned(s,'paint_brush')?1:0)+(owned(s,'palette')?1:0)+count(s,'juggler')+2*count(s,'troubadour')-count(s,'merry_andy')-2*count(s,'stuntman')+2*count(s,'dry_bones');
    s.jokers.forEach(function(j){var hs=jokerScaling(s,j);if(hs&&hs.handsize!==undefined&&isJokerActive(j))hand+=hs.handsize;});
    if(tier>=2)hand++;
    if(tier>=11)hand++;
    if(!ignoreManacle&&activeBoss(s,'manacle'))hand--;
    if(!ignoreManacle&&activeBoss(s,'mite'))hand-=2;
    hand+=negativeCards;
    if(s.phase==='play')hand+=s.roundHandBonus||0;
    hand+=(sk.handSize||0);
    if(s.deckId==='yanma')hand=6;
    if(s.deckId==='krill')hand=KRILL_LOCK_IGNORES_NEGATIVES?4:4+negativeCards;
    const surge=s.phase==='play'&&s.momentum?.nextHand===true&&momentumRun(s)?1:0;
    return {handSize:s.deckId==='yanma'?6:s.deckId==='krill'?hand:Math.max(1,hand)+surge,selectionLimit:selectionLimit(s),jokerSlots:nonnegativeSlots(s)+n+(sk.jokerSlots||0),
      consumableSlots:s.deckId==='yanma'?3:Math.max(0,(stats?stats.consumableSlots:2)-(s.deckId==='nebula'&&!enhanced?1:0)+(s.deckId==='twilight'?(enhanced?2:1):0)+(owned(s,'crystal_ball')?1:0)+s.consumables.filter(function(c){return c.edition==='negative';}).length-2*count(s,'cons_mult_joker')+(tier>=6?1:0)+(tier>=9?1:0)+(tier>=10?1:0))+(sk.consumableSlots||0),
      handsPerRound:s.deckId==='yanma'?3:s.deckId==='negative'?1:Math.max(1,(stats?stats.hands:4)-(runStake(s).handPenalty||0)+(s.deckId==='blue'?(enhanced?2:1):0)-(s.deckId==='black'&&!enhanced?1:0)+(s.handsBonus||0)+(owned(s,'grabber')?1:0)+count(s,'hive_weaver')+(owned(s,'nacho_tong')?1:0)-count(s,'troubadour')+count(s,'six_swarm')+count(s,'hive_nursery')+count(s,'six_legion'))+(sk.handsPerRound||0)+(s.companionPet==='beetle'?1:0),
      discardsPerRound:s.deckId==='yanma'?6:s.deckId==='negative'?0:sealedDiscards(s)?0:Math.max(0,(stats?stats.discards:3)-runStake(s).discardPenalty+(s.deckId==='red'?(enhanced?2:1):0)+(s.discardsBonus||0)+(owned(s,'wasteful')?1:0)+(owned(s,'recyclomancy')?1:0)+count(s,'drunkard')+3*count(s,'merry_andy')+(tier>=9?1:0)+(tier>=12?1:0))+(sk.discardsPerRound||0)+(s.companionPet==='mothling'?1:0),
      sellValues:s.jokers.map(function(j){return rankSellValue(s,j);}),consumableSellValues:s.consumables.map(sellValue),endless:!!s.endless};
  }
  function stageACounter(s,key) {return s.stats&&s.stats[key]!==undefined?s.stats[key]:0;}
  function stageAIncrement(s,key) {var value=stageACounter(s,key);check(value<Number.MAX_SAFE_INTEGER,'Run counter exhausted.');s.stats[key]=value+1;}
  function validStageAJokers(s) {
    if(s.stats&&['scoredSixes','spectralsUsed'].some(function(k){return k in s.stats&&(!modeField(s.stats,k)||!Number.isSafeInteger(s.stats[k])||s.stats[k]<0);}))return false;
    function validOwned(j){
      if(!j)return true;
      if(STAGE_A_NO_ETERNAL.indexOf(j.id)>=0&&j.eternal)return false;
      if(j.id==='binary_joker')return modeField(j,'binaryTarget')&&Number.isInteger(j.binaryTarget)&&j.binaryTarget>=0&&j.binaryTarget<=15;
      if(j.id==='cookie_clicker'||j.id==='koopa_troopa_joker')return modeField(j,'counter')&&Number.isInteger(j.counter)&&j.counter>=1&&j.counter<=(j.id==='cookie_clicker'?100:3);
      return true;
    }
    function validStock(j){return !j||STAGE_A_NO_ETERNAL.indexOf(j.id)<0||!j.eternal;}
    return [s.jokers,s.jokerReserve].every(function(rows){return !Array.isArray(rows)||rows.every(validOwned);})&&[s.shop&&s.shop.items,s.pack&&s.pack.choices].every(function(rows){return !Array.isArray(rows)||rows.every(validStock);})&&validCinemaVouchers(s);
  }
  function ownedJokerRows(s) {return s.jokers.concat(s.jokerReserve||[]);}
  function physicalJoker(s,id){return !!s&&(s.jokers?.some(function(j){return j&&j.id===id;})||s.jokerReserve?.some(function(j){return j&&j.id===id;}));}
  var GOLD_UNIT=10000,GOLD_CAP=3000000*GOLD_UNIT,GOLD_PER_DOLLAR=30*GOLD_UNIT,GOLD_RELOAD_MS=60000;
  var CHARGE_SCALE=1000,CHARGE_CAP=100*CHARGE_SCALE,goldClocks=new WeakMap();
  var RUN_CURRENCIES=Object.freeze([
    Object.freeze({id:'gold',label:'Gold',joker:'pickaxe_joker',scale:GOLD_UNIT,shopSpendable:true,balance:function(s,now,t){return goldState(s,t).units;}}),
    Object.freeze({id:'charge',label:'Charge',joker:'eelecktrik_joker',scale:CHARGE_SCALE,shopSpendable:false,balance:function(s,now){return s.chargeFrenzy?Frenzy.chargeRemaining(s.chargeFrenzy,now):(s.charge?.milli||0);}})
  ]);
  function enabledCurrencies(s){return RUN_CURRENCIES.filter(function(row){return physicalJoker(s,row.joker);});}
  function validGold(s){
    if(!('gold' in s))return null;
    check(modeField(s,'gold')&&dataFields(s.gold,['version','units','at','open'])&&s.gold.version===1&&interestNat(s.gold.units,GOLD_CAP)&&interestNat(s.gold.at,8640000000000000)&&typeof s.gold.open==='boolean'&&physicalJoker(s,'pickaxe_joker'),'Invalid RUN Gold purse.');return s.gold;
  }
  // Stage C uses two optional, closed fields. Native scalars keep their old
  // slots, odds and rules; no empty arrays, normalization or cap at read time.
  function cardModifierCap(level=0){check(Number.isInteger(level)&&level>=0&&level<=100,'Invalid player level for card modifiers.');return 3+Number(level>=33)+Number(level>=66)+Number(level>=99);}
  function hasNativeCardModifier(c,key){return !!c[key]&&c[key]!=='none';}
  function cardModifierCount(c){return Number(hasNativeCardModifier(c,'edition'))+Number(hasNativeCardModifier(c,'enhancement'))+(c.emeraldLayers||0)+Number(c.paper===true)+Number(!!c.sagaIce)+Number(!!c.sagaThorn);}
  function canAddCardModifier(c,cap){return cardModifierCount(c)<cap;}
  function canSetNativeCardModifier(c,key,cap){return hasNativeCardModifier(c,key)||canAddCardModifier(c,cap);}
  function cardLayerBits(c){
    if(!c||typeof c!=='object')return 0;
    var bits=0;
    if('emeraldLayers' in c){check(modeField(c,'emeraldLayers')&&interestNat(c.emeraldLayers,3)&&c.emeraldLayers>0,'Invalid Emerald edition layers.');bits=c.emeraldLayers;}
    if('paper' in c){check(modeField(c,'paper')&&c.paper===true,'Invalid Paper enhancement.');bits+=4;}
    return bits;
  }
  function colourfulHueIndex(c){
    if(!c||typeof c!=='object'||!('colourfulHue' in c))return -1;
    check(modeField(c,'colourfulHue'),'Invalid saved playing-card colour.');
    var ix=COLOURFUL_HUES.indexOf(c.colourfulHue);check(ix>=0,'Invalid saved playing-card colour.');return ix;
  }
  function sagaCardBits(c){
    if(!c||typeof c!=='object')return 0;
    let bits=0;if('sagaIce' in c){check(modeField(c,'sagaIce')&&dataFields(c.sagaIce,['version','stage'])&&c.sagaIce.version===1&&interestNat(c.sagaIce.stage,3)&&c.sagaIce.stage>0,'Invalid saved Ice layer.');bits=c.sagaIce.stage;}
    if('sagaThorn' in c){check(modeField(c,'sagaThorn')&&dataFields(c.sagaThorn,['version'])&&c.sagaThorn.version===1,'Invalid saved Thorny layer.');bits+=4;}
    return bits;
  }
  function validCardModifiers(c){try{cardLayerBits(c);colourfulHueIndex(c);sagaCardBits(c);return true;}catch(_){return false;}}
  function validateRunCurrenciesAndCardLayers(s){
    validGold(s);
    if('charge' in s)check(modeField(s,'charge')&&dataFields(s.charge,['version','milli'])&&s.charge.version===1&&interestNat(s.charge.milli,CHARGE_CAP)&&physicalJoker(s,'eelecktrik_joker')&&!('chargeFrenzy' in s),'Invalid RUN Charge pool.');
    if('chargeFrenzy' in s){check(modeField(s,'chargeFrenzy')&&Frenzy,'Invalid RUN electrical window.');validateFrenzy(s);Frenzy.electrical(s.chargeFrenzy,s.frenzy);}
    inspectRunCardLayers(s);
  }
  function validRunCardLayers(s){try{inspectRunCardLayers(s);return true;}catch(_){return false;}}
  function inspectRunCardLayers(s){
    var colourful=s.deckId===COLOURFUL.id,study=s.deckId==='study';
    check(!['rankStartHand','colourfulHue','colourfulPairs'].some(function(k){return k in s;}),'Rank starting choices and card colours are not top-level RUN fields.');
    check(colourful===('colourfulDeck' in s)&&(!colourful||modeField(s,'deckId')&&modeField(s,'colourfulDeck')&&dataFields(s.colourfulDeck,['version'])&&s.colourfulDeck.version===1&&rankBenefitRun(s)&&!['challenge','challengeId','challengeMode','dailyChallenge','_challenge'].some(function(k){return k in s;})),'Invalid Colourful Deck run.');
    function zap(c){if(!c||typeof c!=='object'||!('zapped' in c))return false;check(modeField(c,'zapped')&&c.zapped===true,'Invalid saved Zap mark.');return true;}
    function hue(c){var ix=colourfulHueIndex(c);check(colourful||ix<0,'Playing-card colour requires the Colourful Deck.');return ix;}
    function studyKey(c){
      if(!study||!c||typeof c!=='object')return '';
      check(Number.isInteger(c.studyQ)&&c.studyQ>=0&&c.studyQ<Math.max(STUDY_SAVED_MAX,studyQuestions().length)&&Number.isInteger(c.studyTier)&&c.studyTier>=0&&c.studyTier<=8&&Number.isInteger(c.studyChips)&&c.studyChips>=0&&c.studyChips%5===0,'Invalid saved Study question, colour or bonus Chips.');
      check(!('studyDown' in c)||c.studyDown===true,'Invalid saved Study debuff.');
      return c.studyQ+'.'+c.studyTier+'.'+c.studyChips+(c.studyDown===true?'d':'');
    }
    function levelKey(c){
      if(!hasCardLevelFields(c))return '';
      check('cardLevel' in c&&'cardXp' in c,'Invalid saved Card Level.');
      check(Number.isInteger(c.cardLevel)&&c.cardLevel>=1&&c.cardLevel<=CARD_LEVEL_MAX,'Invalid saved Card Level.');
      check(Number.isInteger(c.cardXp)&&c.cardXp>=0,'Invalid saved Card Level.');
      if(c.cardLevel>=CARD_LEVEL_MAX)check(c.cardXp===0,'Invalid saved Card Level.');
      else check(c.cardXp<cardLevelXpReq(c.cardLevel+1),'Invalid saved Card Level.');
      return c.cardLevel+'.'+c.cardXp;
    }
    function marks(c){var bits=(zap(c)?8:0)+cardLayerBits(c)+16*(hue(c)+1)+256*sagaCardBits(c),lv=levelKey(c);return (study?bits+'|'+studyKey(c):bits)+(lv?'|L'+lv:'');}
    var marked=colourful?new Map():null,used=colourful?new Set():null;
    if(Array.isArray(s.cards))for(var c of s.cards){var bits=marks(c);if(colourful||bits){var id=String(c.id);if(!marked)marked=new Map();check(!colourful||!marked.has(id),'Duplicate canonical Colourful Deck card.');marked.set(id,bits);}}
    for(var pile of [s.hand,s.drawPile,s.discardPile])if(Array.isArray(pile))for(var c of pile)if(c){var id=String(c.id);if(colourful){check(marked.has(id)&&!used.has(id),'Unknown or duplicate Colourful Deck pile card.');used.add(id);}check(marks(c)===(marked?.get(id)||0),'Mismatched Zap, colour or modifier layers across RUN card piles.');}
    for(var rows of [s.shop?.items,s.pack?.choices])if(Array.isArray(rows))for(var item of rows){check(!hasCardLevelFields(item?.card),'New playing cards start without Card Levels.');marks(item?.card);}
    var job=s.emeraldWorkshop?.job;if(job){check(hue(job.input)===hue(job.result)&&sagaCardBits(job.input)===sagaCardBits(job.result)&&levelKey(job.input)===levelKey(job.result),'Mismatched reserved playing-card layers.');check(!colourful||!marked.has(String(job.input?.id)),'Duplicated reserved Colourful Deck card.');}
    var result=s.lastResult;if(result&&typeof result==='object'&&'colourfulPairs' in result)check(colourful&&modeField(result,'colourfulPairs')&&interestNat(result.colourfulPairs,3)&&result.colourfulPairs>0,'Invalid saved Complementary Pair result.');
  }
  function goldClock(t){
    check(dataFields(t,['at','elapsedMs','open','reloadAt'])&&interestNat(t.at,8640000000000000)&&interestNat(t.elapsedMs,t.at)&&typeof t.open==='boolean'&&(t.reloadAt===null||interestNat(t.reloadAt,t.at)),'Invalid foreground Gold observation.');
    return {at:t.at,elapsedMs:t.elapsedMs,open:t.open,reloadAt:t.reloadAt};
  }
  function goldState(s,observation){
    var state=validGold(s);
    if(!physicalJoker(s,'pickaxe_joker'))return null;
    if(observation===undefined)return state?{...state}:{version:1,units:0,at:0,open:false};
    var t=goldClock(observation),units=state?.units||0;
    if(state){
      check(t.at>=state.at,'Gold clock cannot move backwards.');
      var reload=t.reloadAt===null?state.at:Math.max(state.at,t.reloadAt);
      var elapsed=Math.min(t.elapsedMs,t.at-reload)+(state.open?Math.min(GOLD_RELOAD_MS,reload-state.at):0);
      units+=13*Math.min(elapsed,Math.ceil((GOLD_CAP-units)/13));
    }
    return {version:1,units:Math.min(GOLD_CAP,units),at:t.at,open:t.open&&!['lost','won','boss-rush-won'].includes(s.phase)};
  }
  // Supplied by the table's foreground observer, never an ambient engine clock.
  function withGoldClock(s,observation,fn){
    if(observation===undefined||!s)return fn();
    var prior=goldClocks.get(s);goldClocks.set(s,goldClock(observation));
    try{var out=fn();check(!out||typeof out.then!=='function','Gold command must remain synchronous.');return out;}
    finally{if(prior)goldClocks.set(s,prior);else goldClocks.delete(s);}
  }
  function currencyInfo(s,now,observation){
    check(interestNat(now,8640000000000000),'Supply a valid currency clock.');
    return enabledCurrencies(s).map(function(p){return {id:p.id,label:p.label,scale:p.scale,shopSpendable:p.shopSpendable,units:p.balance(s,now,observation)};});
  }
  function reconcileCurrencies(s,observation){
    if(!physicalJoker(s,'pickaxe_joker'))delete s.gold;
    else if(observation&&!s.gold)s.gold=goldState(s,observation);
    if(s.gold&&['lost','won','boss-rush-won'].includes(s.phase))s.gold.open=false;
    if(!physicalJoker(s,'eelecktrik_joker'))delete s.charge;
  }
  function stageDLists(s){return [s.jokers,s.jokerReserve,s.consumables,s.shop?.items,s.shop?.packs,s.shop?.voucherQueue,s.pack?.choices,[s.shop?.voucher,s.shop?.cinemaVoucher,s.anteVoucher]];}
  function stageDInterest(s){return [s.metaCashoutInterest,s.payout?.bankrollInterest].some(w=>w&&typeof w==='object'&&(w.version===3||'dialgaDouble' in w));}
  function hasStageDData(s){
    if(!s||typeof s!=='object')return false;
    if('dialgaBurst' in s||stageDInterest(s))return true;
    return stageDLists(s).some(list=>Array.isArray(list)&&list.some(j=>j&&typeof j==='object'&&(STAGE_D_IDS.includes(j.id)||'adsWatched' in j)));
  }
  function validStageDJokers(s){
    if(!hasStageDData(s))return true;
    var [row,reserve,...stock]=stageDLists(s),rows=(Array.isArray(row)?row:[]).concat(Array.isArray(reserve)?reserve:[]),uids=new Set();
    for(var j of rows){
      if(!j||!modeField(j,'uid')||!interestId(j.uid)||uids.has(j.uid))return false;uids.add(j.uid);
      if(j.id==='dialga'&&(!modeField(j,'hp')||!interestNat(j.hp,20)))return false;
      if(j.id==='ad_watcher'?(!modeField(j,'adsWatched')||!interestNat(j.adsWatched,AD_WATCH_MAX)):'adsWatched' in j)return false;
      if(STAGE_D_IDS.includes(j.id)&&(!modeField(j,'id')||['disabled','permanentDisabled','eternal','perishable','rental'].some(k=>k in j&&(!modeField(j,k)||typeof j[k]!=='boolean'))))return false;
    }
    if(stock.some(list=>Array.isArray(list)&&list.some(j=>j&&typeof j==='object'&&('adsWatched' in j||j.id==='dialga'&&'hp' in j))))return false;
    if(!('dialgaBurst' in s))return true;
    var d=s.dialgaBurst;
    if(!modeField(s,'dialgaBurst')||!dataFields(d,['version','runId','uid','startedAt'])||d.version!==1||!modeField(s,'_uiId')||!interestId(d.runId)||d.runId!==s._uiId||!interestId(d.uid)||!interestNat(d.startedAt,DIALGA_MAX_CLOCK))return false;
    var owner=rows.find(j=>j.uid===d.uid);if(owner&&(owner.id!=='dialga'||owner.hp===0))return false;
    return [s.frenzy,s.chargeFrenzy].every(w=>!w||w.startedAt==null||w.expiresAt<=d.startedAt||w.startedAt>=d.startedAt+8000);
  }
  function validStageDData(s){try{if(!validStageDJokers(s))return false;if(stageDInterest(s))inspectBankrollInterest(s);return true;}catch(_){return false;}}
  var DIALGA_MAX_CLOCK=8640000000000000-20000,AD_WATCH_MAX=Math.floor(Number.MAX_SAFE_INTEGER/3);
  function liveStageD(s){return !!s&&['select','play','cashout','shop','pack'].includes(s.phase)&&!isTutorialRun(s)&&!isLabMarked(s)&&!practiceRuns.has(s);}
  function dialgaInfo(s,now){
    var d=s?.dialgaBurst;if(!d)return {phase:'ready',remainingMs:0};
    check(interestNat(now,8640000000000000-10000),'Supply a valid Dialga clock.');
    var elapsed=now-d.startedAt;
    if(elapsed<0)return {phase:'clock',remainingMs:0};
    if(elapsed<3000)return {phase:'speed',remainingMs:3000-elapsed};
    if(elapsed<8000)return {phase:'frenzy',remainingMs:8000-elapsed};
    return {phase:'settle',remainingMs:0};
  }
  function canActivateDialga(s,uid,now){
    var j=s?.jokers?.find(x=>x.uid===uid);
    return liveStageD(s)&&interestNat(now,DIALGA_MAX_CLOCK)&&interestId(s._uiId)&&j?.id==='dialga'&&j.hp>0&&isJokerActive(j)&&!s.dialgaBurst&&[s.frenzy,s.chargeFrenzy].every(w=>!w||now>=(w.expiresAt||0)&&now>=(w.lastNow||0));
  }
  function activateDialga(s,uid,now){
    check(canActivateDialga(s,uid,now),'Choose an active Dialga with HP after existing speed/Frenzy effects finish and the clock is valid.');
    s.dialgaBurst={version:1,runId:s._uiId,uid,startedAt:now};
  }
  function settleDialga(s,now){
    check(dialgaInfo(s,now).phase==='settle','No finished Dialga burst is pending.');
    const j=ownedJokerRows(s).find(x=>x.uid===s.dialgaBurst.uid);if(j)j.hp--;
    // Sold/destroyed instances cannot return under the same UID. The global
    // reservation still ran to its original deadline, so sales never stack it.
    delete s.dialgaBurst;
  }
  function watchAd(s,uids){
    check(liveStageD(s)&&modeArray(uids,20000)&&uids.length>0&&new Set(uids).size===uids.length,'An eligible foreground ad needs distinct physical Joker IDs.');
    for(const uid of uids){const j=s.jokers.find(x=>x.uid===uid);check(j?.id==='ad_watcher'&&isJokerActive(j)&&j.adsWatched<AD_WATCH_MAX,'The original Ad-Watcher is no longer active.');j.adsWatched++;}
  }
  function stageDAction(fn){return function(s,arg,now){
    check(validateRunVersion(s)&&!isLabMarked(s),'Stage D RUN requires attention.');
    // No reroll, hydration, clock or unrelated data change for a physical timer.
    const candidate={...s,jokers:clone(s.jokers)};if(s.jokerReserve)candidate.jokerReserve=clone(s.jokerReserve);
    fn(candidate,arg,now);check(validStageDData(candidate),'Stage D RUN transition needs attention.');
    if(candidate.dialgaBurst)s.dialgaBurst=candidate.dialgaBurst;else delete s.dialgaBurst;
    s.jokers=candidate.jokers;if(s.jokerReserve)s.jokerReserve=candidate.jokerReserve;
  };}
  function validStageA2Jokers(s) {
    var rows=(Array.isArray(s.jokers)?s.jokers:[]).concat(Array.isArray(s.jokerReserve)?s.jokerReserve:[]);
    function validOwned(j){
      if(!j)return true;
      var id=j.id,offset='batSellOffset' in j;
      if(STAGE_A2_IDS.includes(id)||offset){
        if(!modeField(j,'id')||['eternal','disabled','permanentDisabled','perishable','rental'].some(k=>k in j&&(!modeField(j,k)||typeof j[k]!=='boolean')))return false;
      }
      if(STAGE_A2_NO_ETERNAL.includes(id)&&j.eternal)return false;
      if(id==='boss_disabling_joker'&&(!modeField(j,'counter')||!interestNat(j.counter,5)))return false;
      if(id==='high_quality_water'&&(!modeField(j,'counter')||!interestNat(j.counter,inOcean(s)?50:25)||j.counter===0))return false;
      if(id==='eternal_campfire'&&(!modeField(j,'counter')||!Number.isFinite(j.counter)||!interestNat(j.counter*8)||j.counter<1))return false;
      if(offset){
        if(!modeField(j,'batSellOffset')||!interestOwn(jokerById,id)||['sellBonus','edition'].some(k=>k in j&&!modeField(j,k))||('sellBonus' in j&&!interestNat(j.sellBonus))||('edition' in j&&![null,'foil','holo','poly','negative','ghost','prism'].includes(j.edition)))return false;
        if(!Number.isSafeInteger(j.batSellOffset)||j.batSellOffset===0||j.batSellOffset>0&&id!=='bat_joker'||!interestNat(baseSellValue(j),BAT_MAX_DOLLARS)||!interestNat(legacySellValue(j),BAT_MAX_DOLLARS))return false;
      }
      return true;
    }
    function validStock(j){return !j||!('batSellOffset' in j)&&(STAGE_A2_NO_ETERNAL.indexOf(j.id)<0||!j.eternal);}
    if(!rows.every(validOwned))return false;
    if(rows.some(function(j){return j&&(STAGE_A2_IDS.indexOf(j.id)>=0||'batSellOffset' in j);})){
      var uids=new Set();for(var j of rows){if(!modeField(j,'uid')||typeof j.uid!=='string'||!j.uid||uids.has(j.uid))return false;uids.add(j.uid);}
    }
    return [s.consumables,s.shop?.items,s.shop?.packs,s.shop?.voucherQueue,s.pack?.choices,[s.shop?.voucher,s.shop?.cinemaVoucher,s.anteVoucher]].every(function(list){return !Array.isArray(list)||list.every(validStock);});
  }
  function hasFairy(s) {return ownedJokerRows(s).some(function(j){return j.id==='fairy_joker';});}
  function resetEternalCampfire(s) {ownedJokerRows(s).forEach(function(j){if(j.id==='eternal_campfire')j.counter=1;});}
  function recordCardSale(s) {
    var fairy=hasFairy(s);
    s.jokers.forEach(function(j){if(!isJokerActive(j))return;if(j.id==='campfire')j.counter+=0.25;if(j.id==='eternal_campfire'&&fairy)j.counter+=0.125;});
  }
  function binaryPattern(cards) {
    if(cards.length!==4||cards.some(function(c){return c.enhancement==='stone';}))return null;
    return cards.reduce(function(v,c){return 2*v+(c.rank%2);},0);
  }
  // Pre-action table readout. The app supplies only the six native Hide/Show
  // flags; it never submits a number from the DOM or its own score calculation.
  var ADDER_HIDDEN=Object.freeze({roundScore:1,bank:2,hands:4,discards:8,antes:16,rounds:32});
  function adderChips(s,hidden) {
    var counts=summary(s),rush=isBossRush(s),nums=[s.target,s.jokers.length,counts.jokerSlots,s.consumables.length,counts.consumableSlots];
    if(!(hidden&ADDER_HIDDEN.roundScore))nums.push(s.score);
    if(!(hidden&ADDER_HIDDEN.bank))nums.push(raceCash(s));
    if(!(hidden&ADDER_HIDDEN.hands))nums.push(s.hands);
    if(!(hidden&ADDER_HIDDEN.discards))nums.push(s.discards);
    if(!(hidden&ADDER_HIDDEN.antes))nums.push(rush?Math.min(5,s.runMode.cleared+1):s.ante,rush?5:8);
    if(!(hidden&ADDER_HIDDEN.rounds))nums.push(s.round);
    // Numeric cards include ranks 2–10, even if debuffed; never read concealed ranks.
    s.hand.forEach(function(c){if(!c.faceDown&&c.enhancement!=='stone'&&c.rank>=2&&c.rank<=10)nums.push(c.rank);});
    var total=nums.reduce(function(n,x){return n+Number(x||0);},0);
    // Scale term by term only on overflow, to keep even endless targets finite.
    return Number.isFinite(total)?total/1000000:nums.reduce(function(n,x){return n+Number(x||0)/1000000;},0);
  }
  function refreshCapacities(s) {var v=summary(s);s.handSize=v.handSize;s.jokerSlots=v.jokerSlots;s.consumableSlots=v.consumableSlots;}
  function refresh(s) {sealDiscards(s);rebalanceJokers(s);if(!hasFairy(s))resetEternalCampfire(s);refreshCapacities(s);}
  function hydrate(s) {validateFoods(s);if(s.level10Deal===undefined)s.level10Deal=false;normalizeProgression(s);if(s.potions){check(Potions,'Load the potion model before the engine.');s.potions=Potions.recover(s.potions,null);}rebalanceJokers(s);if(s.stake===undefined)s.stake='white';if(s.stakeIndex===undefined)s.stakeIndex=runStake(s).index;var map={};s.cards.forEach(function(c){map[c.id]=c;});['hand','drawPile','discardPile'].forEach(function(k){s[k]=(s[k]||[]).map(function(c){check(map[c.id],'Save contains an unknown playing card.');return map[c.id];});});if(rankRewardTier(s)>=2)refreshCapacities(s);refreshPrices(s);sealDiscards(s);}
  function yanmaAtomicPlay(){
    const run=arguments[0],binding=ownedPlayRuns.get(run);
    if(binding){
      ownedPlayCheck(binding,binding.phase==='playing'&&!binding.failed&&binding.physicalCalls===0&&binding.scope&&ownedPlayIdentity(binding,binding.scope)&&JSON.stringify(arguments[1])===binding.ids,'physical PLAY is one-use and selection-bound');
      binding.physicalCalls++;
       const auth=interestScope(binding.scope,'play');
       if(!auth.eligible)return atomic(play).apply(this,arguments);
       interestNeed(!interestActions.has(run)&&!practiceRuns.has(run),'private owned PLAY scope already active');
       interestActions.set(run,auth);
       try{const value=atomic(play).apply(this,arguments);binding.interestProof=auth.engineProof;return value;}
       finally{interestActions.delete(run);}
    }
    const scope=yanmaNativeEngine.enterAction(run);let completed=false;
    try{ownedPlayCheck(null,!scope,'native PLAY lacks its private registered model action');const result=atomic(play).apply(this,arguments);completed=true;return result;}finally{yanmaNativeEngine.leaveAction(run,scope,completed)}
  }
  function atomic(fn) {return function(s){
    check(!isLabMarked(s),'Practice reports cannot be used as a real run.');check(validateRunVersion(s),'This save version/mode is not supported'+(lastRunVersionFailure?' ('+lastRunVersionFailure+')':'')+'.');check(validateRunEvolution(s),'Joker evolution needs attention. No run was changed.');validateFrenzy(s);validateLegacyWallet(s);validatePassiveMoney(s);validateFoods(s);check(validateDeckProfile(s),'Deck starting profile needs attention. No run was changed.');var args=Array.prototype.slice.call(arguments,1),next=clone(s),effects=[];bossEffectActions.set(next,effects);if(pokerContexts.has(s))pokerContexts.set(next,pokerContexts.get(s));if(tutorialContexts.has(s))tutorialContexts.set(next,tutorialContexts.get(s));if(practiceRuns.has(s))practiceRuns.add(next);if(bankrollSources.has(s))bankrollSources.set(next,bankrollSources.get(s));
     const auth=interestActions.get(s),priorLedger=auth&&bankrollInterestLedger(s),priorRefreshes=auth?.refreshes;
      const physical=auth&&(fn===play&&auth.action==='play'||fn===startBlind&&auth.action==='start-blind'||fn===cashout&&auth.action==='cashout'||fn===discard&&auth.action==='discard'||fn===useConsumable&&auth.action==='use-consumable'||fn===abandon&&auth.action==='confirm-abandon-run'||fn===drinkPotion&&auth.action==='confirm-drink');
      const roundAction=fn===discard||fn===useConsumable?rankRoundActions.get(s):null,rankPhysical=roundAction&&(fn===discard?roundAction.action==='discard':roundAction.action==='use-consumable');
      if(rankPhysical)check(!roundAction.committed,'Native round action already consumed.');
      if(rankRewardSources.has(s))rankRewardSources.set(next,rankRewardSources.get(s));
      try{
       if(auth){interestActions.set(next,auth);if(physical){interestNeed(!auth.physical,'native action already consumed');auth.physical++;}}hydrate(next);var observedGold=goldClocks.get(s);if(observedGold&&physicalJoker(next,'pickaxe_joker'))next.gold=goldState(next,observedGold);fn.apply(null,[next].concat(args));refresh(next);reconcileCurrencies(next,observedGold);
      // Level19 now adds a pack option, replacing the former Boss-special
      // dollar award. Retain native Boss evaluation/receipts without payment.
      pruneSagaLinks(next);
      sortHand(next,fn===setPotionState||fn===setPlayerLevel||fn===setCoinUnlocks||fn===setLevel10Deal||fn===abandon||fn===moveHandCard||fn===sellHoney,fn===setHandSort);
    }finally{bossEffectActions.delete(next);pokerContexts.delete(next);tutorialContexts.delete(next);practiceRuns.delete(next);bankrollSources.delete(next);interestActions.delete(next);}
    check(validateRunVersion(next),'Run version/mode transition needs attention'+(lastRunVersionFailure?' ('+lastRunVersionFailure+')':'')+'. No run was changed.');
    if(auth){
       const ledger=bankrollInterestLedger(next);
       if(priorLedger!==ledger){
         interestNeed(physical||auth.refreshes!==priorRefreshes,'unchecked native Interest transition');
         auth.engineProof=Object.freeze({ledger,money:next.money,earned:next.stats.moneyEarned});
       }
     }
    Object.keys(s).forEach(function(k){delete s[k];});Object.keys(next).forEach(function(k){s[k]=next[k];});if(rankPhysical)roundAction.committed=true;return s;
  };}
  function phase(s,list,retireGrid=false) {check(retireGrid||!kartGrid(s),'Wait for GO! The countdown is still running.');check(list.indexOf(s.phase)!==-1,'This action is not available during '+s.phase+'.');}
  function kartEntryAllowed(s){
    return !!Kart&&(s.version===1||isKartRun(s))&&!kartOpen(s)&&!practiceRuns.has(s)&&!isTutorialRun(s)&&!isLabMarked(s)&&!s._stockMarket?.active&&!['challenge','challengeId','challengeMode','dailyChallenge','_challenge'].some(k=>k in s)&&s.endless===(s.ante>=9)&&!interestOwn(s.payout,'bankrollInterest')&&!interestOwn(s.payout,'rankInterest');
  }
  function enterKart(s,j){
    check(kartEntryAllowed(s)&&typeof s._uiId==='string'&&s._uiId.trim(),'Finish any pending dollar prediction and start from an identified classic Shop or pack.');
    check(j&&j.id===KART_JOKER&&!['eternal','perishable','perishTally','permanentDisabled','rental','remove'].some(k=>k in j),'The race cannot use a permanent, expiring or rental controller.');
    s.kart=Kart.grid(j.uid,s.ante,s.endless,s.money);s.version=Kart.RUN_VERSION;s.runMode={version:Kart.VERSION,id:Kart.ID};
  }
  function kartGo(s,at){
    check(kartGrid(s),'GO requires its original saved grid.');
    // Sample the actual tray once, after native hydration. Edition, disables
    // and ability copies never change whether a physical Para occupies a slot.
    s.kart=Kart.go(s.kart,at,s.jokers.some(j=>j.id==='para_biddybud'));
  }
  // Detached computation only. The original host owns admission/publication.
  function kartTime(s,ms){check(kartLive(s)&&s.kart.stage==='racing','Visible time requires a live race.');s.kart=Kart.addTime(s.kart,ms);}
  function kartPassiveClock(s,state,completed){
    check(kartOpen(s)&&PassiveMoney&&state,'An open Kart run and its original Passive Money clock are required.');
    const from=PassiveMoney.work(s.passiveMoney),next=PassiveMoney.work(state),end=completed===undefined?next:PassiveMoney.work(completed);
    const w=cursor=>Kart.exactWork(cursor.base,cursor.added);
    check(next&&end&&(from?end.sequence===from.sequence&&
      (completed===undefined||next.sequence===from.sequence+1&&w(next)===Kart.ZERO):
      completed===undefined&&next.sequence===1&&w(next)===Kart.ZERO),'Passive Money sequence changed without its original settled tail.');
    let receipt=null,income=s.stats.moneyEarned;
    if(from&&w(from)!==w(end)){
      // Even at the grid, replay the monotonic work range. Its credit has no
      // sink there: only the native cursor advances, not Bank, purse or carry.
      const speed=kartGrid(s)?Kart.speedWitness(s.kart.coins,false):kartSpeedSource(s);
      if(kartGrid(s))Kart.assertWorkAdvance(w(from),w(end));
      else{
        receipt=Kart.passiveAward(s.kart,from.sequence,w(from),w(end),speed);
        if(receipt.coinsOut>s.kart.coins)income=interestDelta(income,50n*BigInt(receipt.coinsOut-s.kart.coins));
      }
    }
    const saved=PassiveMoney.copyData(state);
    if(receipt){s.kart={...s.kart,coins:receipt.coinsOut,carry:receipt.carryOut,lastPassive:receipt};s.stats={...s.stats,moneyEarned:income};}
    s.passiveMoney=saved;
    return receipt;
  }
  function exitKart(s,won){
    var k=s.kart,next=won?Kart.finish(k):Kart.retire(k),bank=interestDelta(k.bank,50n*BigInt(k.coins));
    // Implicit destruction pays nothing. The original sell action pays its
    // native value after this exact, one-time conversion restores the Bank.
    for(var rows of [s.jokers,s.jokerReserve||[]]){var i=rows.findIndex(j=>j.uid===k.controller);if(i>=0)rows.splice(i,1);}
    if(won)s.kartFinish={version:Kart.VERSION,runId:s._uiId,seed:s.seed,place:k.place,lap:k.winAnte,round:k.lastLapRound};
    s.kart=next;s.money=bank;delete s.runMode;
    note(s,(won?'Race complete! ':'Race retired. ')+'Bank restored; '+k.coins+' race coins returned $'+(k.coins/2)+'.');
  }
  function kartSaleMembers(s){return ownedJokerRows(s).filter(x=>KART_SALE_IDS.has(x.id));}
  function kartSaleBlocked(s){return kartOpen(s)&&['select','play','shop','pack'].includes(s.phase)&&kartSaleMembers(s).some(j=>j.eternal);}
  function retireBlockedKart(s,controller){
    check(kartSaleBlocked(s)&&s.kart.controller===controller,'Retire without selling is only available when an Eternal Saga Joker blocks the sale.');
    // No sell code, no proceeds, no sale-triggered counters or grants.
    exitKart(s,false);refresh(s);if(s.phase==='play'&&s.blindIndex===2)s.target=blindInfo(s).target;applyDebuffs(s,true);refreshPrices(s);
  }
  function collectKartLap(s){
    var k=s.kart;
    check(kartLive(s)&&s.phase==='cashout'&&s.blindIndex===2&&k.lastLapRound<s.round&&k.laps===s.ante-k.entryAnte,'This lap is not ready to pay.');
    var draw=i=>Kart.lapDraw(s.seed,k.controller,s.round,i),boxes=Kart.boxes(k.place,draw(0));
    k.laps++;k.lastLapRound=s.round;
    var rewards=[];
    for(var i=0;i<boxes;i++)rewards.push(kartItemBox(s,draw(1+i*3),draw(2+i*3),draw(3+i*3),draw(7+i)));
    note(s,'Lap '+s.ante+' complete · Place '+k.place+' · '+(boxes?rewards.join(' + '):'no item box')+'.');
  }
  function kartItemBox(s,kind,which,grade,initializer){
    const pickItem=pool=>pool[Math.floor(which*pool.length)],slot=Math.floor(kind*6);
    const credit=()=>{
      var coins=2+Math.floor(which*4),paid=addRaceCoins(s,coins);
      return paid+' race coins'+(paid<coins?' (purse cap)':'');
    };
    if(slot===0)return credit();
    if(slot===1||slot===2){
      var pool=(slot===2?planets:grade<.75?tarots:spectrals.filter(c=>c.id!=='soul'&&c.id!=='black_hole')).filter(c=>(slot!==2||planetEligible(s,c))&&(has(s,'showman')||!s.consumables.some(x=>x.id===c.id)));
      var item=pickItem(pool);return item&&addConsumable(s,item.id)?item.name:credit();
    }
    if(slot===3){
      var v=pickItem(vouchers.filter(v=>legalVoucher(s,v.id)&&!lapVoucherBlocked(s,v.id)));
      if(v){redeemVoucher(s,v.id,false);return v.name;}
      return credit();
    }
    if(slot===4){
      var id=pickItem(['uncommon','rare','negative','foil','holo','poly','coupon','d6','meteor','charm','juggle','investment']);
      grantTag(s,id,true);return tagById[id].name;
    }
    refresh(s);
    if(s.jokers.length>=s.jokerSlots)return credit();
    var rarity=kartRarity(s,grade);
    var j=pickItem(jokers.filter(j=>j.id!==KART_JOKER&&!isBugJoker(j.id)&&j.rarity===rarity&&coinJokerEligible(s,j)&&(j.id!=='cavendish'||s.grosMichelExtinct)&&(has(s,'showman')||!physicalJoker(s,j.id))));
    if(!j)return credit();
    // Keep ordinals 0–6 for existing box picks. Only this instance's initial
    // target uses its own lap ordinal; the real UID cursor still advances once.
    refresh(s);check(s.jokers.length<s.jokerSlots,'No free Joker slots.');
    const krillReward=s.deckId==='krill'&&krillNegativeRoll(s,'joker')?'negative':undefined;const init={...s,rng:initializer*4294967296},reward=jokerInstance(init,j.id,krillReward);
    s.nextId=init.nextId;s.jokers.push(reward);refresh(s);return j.name;
  }
  function kartRarity(s,draw){
    const place=kartModifierPlace(s);if(place===null)return draw<.7?'common':draw<.95?'uncommon':'rare';
    const d=BigInt(Kart.LUCK_DEN),n=BigInt(Kart.luckNumerator(place)),t=70n*d+30n*n;
    return Kart.below(draw,70n*d,t)?'common':Kart.below(draw,70n*d+25n*n,t)?'uncommon':'rare';
  }
  function selected(s,ids,pool,max,min) {check(Array.isArray(ids),'Choose cards first.');check(ids.length>=(min===undefined?1:min)&&ids.length<=(max||5),'Choose '+(min||1)+' to '+(max||5)+' cards.');var seen={};return ids.map(function(id){check(!seen[id],'A card cannot be selected twice.');seen[id]=true;var c=pool.find(function(x){return x.id===id;});check(c,'A selected card is not available.');return c;});}
  function newCard(s,rank,whichSuit) {
    if(s&&s.deckId==='yanma'&&rank!==3&&rank!==6)rank=yanmaPick(s,'card-rank|'+(s.nextId||0))===6?6:3;var c={id:uid(s,'c'),rank:rank,suit:whichSuit,enhancement:null,edition:s&&s.deckId==='negative'?'negative':krillNegativeEdition(s,'card',null),seal:null};if(s&&s.deckId==='yanma')c.bonusChips=1;
    if(s.colourfulDeck?.version===1){var dice={rng:hash('colourful-card-v1|'+c.id+'|'+s.seed)};if(int(dice,3)===0)c.colourfulHue=COLOURFUL_HUES[int(dice,6)];}
    return studyAssign(s,c);
  }
  function copyCard(s,c) {var d=clone(c);d.id=uid(s,'c');delete d.debuffed;delete d.faceDown;delete d.studyDown;delete d.cardLevel;delete d.cardXp;if(s&&s.deckId==='krill')d.edition=krillNegativeEdition(s,'card',d.edition);return d;}
  function addCard(s,c,where) {s.cards.push(c);if(where==='hand')s.hand.push(c);else s.drawPile.push(c);s.jokers.forEach(function(j){if(j.id==='hologram'&&isJokerActive(j))j.counter+=0.25;});}
  function destroyCards(s,cards) {var ids={};cards.forEach(function(c){ids[c.id]=true;s.jokers.forEach(function(j){if(!isJokerActive(j))return;if(j.id==='glass_joker'&&c.enhancement==='glass')j.counter+=0.75;if(j.id==='canio'&&face(s,c))j.counter+=1;});});['cards','hand','drawPile','discardPile'].forEach(function(k){s[k]=s[k].filter(function(c){return !ids[c.id];});});pruneSagaLinks(s);}
  function retargetIdol(s,j) {var candidates=s.cards.filter(function(c){return c.enhancement!=='stone';}),target=candidates.length?pick(s,candidates):{rank:14,suit:'S'};j.targetRank=target.rank;j.targetSuit=target.suit;}
  function jokerInstance(s,id,edition) {check(jokerById[id],'Unknown Joker: '+id);if(s&&s.deckId==='negative')edition='negative';var j={id:id,uid:uid(s,'j'),edition:edition||null,price:jokerById[id].price+jokerEditionCost(edition),sellBonus:0,counter:0,jlevel:1,xp:0};
    j.counter=jokerCounterStart(s,id);
    if(id==='mothim')j.hp=3;if(id==='dialga')j.hp=20;if(id==='ad_watcher')j.adsWatched=0;
    if(id==='binary_joker')j.binaryTarget=int(s,16);
    if(id==='mail_in_rebate')j.targetRank=int(s,13)+2;if(id==='castle'||id==='ancient_joker')j.targetSuit=pick(s,SUITS);if(id==='the_idol')retargetIdol(s,j);if(id==='to_do_list')j.targetHand=pick(s,availableHandKeys(s));return j;
  }
  // Starting counter for a fresh Joker instance. jokerInstance seeds from here and
  // the offer/preview line reads the same table, so a shop card cannot quote a
  // different base than the Joker it becomes.
  function jokerCounterStart(s,id) {
    if(['constellation','vampire','hologram','lucky_cat','campfire','eternal_campfire','glass_joker','hit_the_road','madness','canio','yorick','obelisk'].indexOf(id)>=0)return 1;
    if(id==='ice_cream'||id==='cookie_clicker')return 100;
    if(id==='popcorn')return 20;
    if(id==='ramen')return 2;
    if(id==='turtle_bean')return 5;
    if(id==='koopa_troopa_joker')return 3;
    if(id==='seltzer')return inOcean(s)?20:10;
    if(id==='high_quality_water')return inOcean(s)?50:25;
    if(id==='rocket')return 1;
    return 0;
  }
  // ONE table for every Joker whose effect is a function of its own counter.
  // Scoring, hand size, cashout and the card's "Currently …" line all read the
  // same expression through jokerScaling, so a painted value cannot drift from
  // the value the effect actually uses. Nothing here caches or recomputes.
  /* Per-card Jokers: the value one scoring card of the named kind pays. The
     scoring switch below reads this map, and the tile summary reads the same
     map, so the tile cannot quote a number the hand does not pay and there is
     no second table to keep in step. */
  var PER_CARD_JOKER={
    greedy_joker:{mult:3,card:'Diamonds',kind:'suit'},
    lusty_joker:{mult:3,card:'Hearts',kind:'suit'},
    wrathful_joker:{mult:3,card:'Spades',kind:'suit'},
    gluttonous_joker:{mult:3,card:'Clubs',kind:'suit'},
    snow_bee:{mult:6,card:'6s',kind:'rank'},
    scary_face:{chips:30,card:'face cards',kind:'rank'},
    smiley_face:{mult:5,card:'face cards',kind:'rank'},
    even_steven:{mult:4,card:'even ranks',kind:'rank'},
    odd_todd:{chips:31,card:'odd ranks',kind:'rank'},
    scholar:{chips:20,mult:4,card:'Aces',kind:'rank'},
    fibonacci:{mult:8,card:'A, 2, 3, 5, 8',kind:'rank'},
    abstract_joker:{mult:3,card:'each Joker',kind:'state'},
    photograph:{xmult:2,card:'first face card',kind:'rank'},
    baron:{xmult:1.5,card:'each King held',kind:'rank'}
  };
  function giftBeetleBosses(j) {
    var counter = Number(j && j.counter);
    return Number.isFinite(counter) ? Math.max(0, Math.min(9, Math.floor(counter))) : 0;
  }
  var JOKER_SCALE={
    sidestepper:{chips:function(j){return 4*(j.counter||0);},mult:function(j){return 4*(j.counter||0);}},
    cataquack:{mult:function(j){return 5*(j.counter||0);}},
    cookie_clicker:{chips:function(j){return j.counter;}},
    ride_the_bus:{mult:function(j){return j.counter;}},
    green_joker:{mult:function(j){return j.counter;}},
    double_green_joker:{mult:function(j){return j.counter;}},
    venipede_joker:{mult:function(j){return j.counter;}},
    red_card:{mult:function(j){return j.counter;}},
    flash_card:{mult:function(j){return j.counter;}},
    popcorn:{mult:function(j){return j.counter;}},
    spare_trousers:{mult:function(j){return j.counter;}},
    ceremonial_dagger:{mult:function(j){return j.counter;}},
    dragonfly:{mult:function(j){return j.counter;}},
    runner:{chips:function(j){return j.counter;}},
    ice_cream:{chips:function(j){return j.counter;}},
    square_joker:{chips:function(j){return j.counter;}},
    castle:{chips:function(j){return j.counter;}},
    wee_joker:{chips:function(j){return j.counter;}},
    mantis:{chips:function(j){return j.counter;}},
    krillistic:{chips:function(j,s){return j.counter*(inOcean(s)?3:1);}},
    constellation:{xmult:function(j){return j.counter;}},
    madness:{xmult:function(j){return j.counter;}},
    vampire:{xmult:function(j){return j.counter;}},
    hologram:{xmult:function(j){return j.counter;}},
    lucky_cat:{xmult:function(j){return j.counter;}},
    ramen:{xmult:function(j){return j.counter;}},
    campfire:{xmult:function(j){return j.counter;}},
    glass_joker:{xmult:function(j){return j.counter;}},
    hit_the_road:{xmult:function(j){return j.counter;}},
    canio:{xmult:function(j){return j.counter;}},
    yorick:{xmult:function(j){return j.counter;}},
    obelisk:{xmult:function(j){return j.counter;}},
    eternal_campfire:{xmult:function(j,s){return hasFairy(s)?j.counter:1;}},
    caterpillar:{pick:function(j){return j.counter>=3?{xmult:2}:{mult:1+(j.counter||0)};}},
    rocket:{money:function(j){return j.counter;}},
    gift_beetle:{money:function(j){return Math.min(10,1+giftBeetleBosses(j));}},
    turtle_bean:{handsize:function(j){return j.counter;}},
    koopa_troopa_joker:{handsize:function(j){return j.counter;}},
    brood_comb:{handsize:function(){return 2;}},
    hive_nursery:{handsize:function(){return 1;}}
  };
  // Jokers whose scaling source is a count on the RUN, not a field on the card.
  // Display only: scoring keeps its own switch, so nothing here can double-count.
  // Every entry mirrors the exact expression that switch scores with.
  function jokerRunScaling(s,id) {
    if(!s)return null;
    var cards=Array.isArray(s.cards)?s.cards:[],jokers=Array.isArray(s.jokers)?s.jokers:[];
    switch(id){
      case 'fortune_teller':var tarots=s.tarotsUsed||0;return {counter:tarots,mult:tarots};
      case 'stone_joker':var stone=cards.filter(function(c){return c.enhancement==='stone';}).length;return {counter:stone,chips:25*stone};
      case 'bull':var cash=Math.max(0,raceCash(s));return {counter:cash,chips:2*cash};
      case 'throwback':var skips=s.skips||0;return {counter:skips,xmult:1+0.25*skips};
      case 'blue_joker':return {counter:cards.length,chips:2*cards.length};
      case 'erosion':var lost=Math.max(0,(s.startingDeckSize||0)-cards.length);return {counter:lost,mult:4*lost};
      case 'queen_ant':var extra=Math.floor(Math.max(0,cards.length-52)/4);return {counter:extra,xmult:1+0.25*extra};
      default:return null;
    }
  }
  // v19-26·x: the rank-6 farm, with no stored state beyond the Joker's own
  // counter. Six Borer and Hexa Moth rewrite the RANK of a physical card in the
  // full deck; the piles share those objects (startBlind slices s.cards), so the
  // next deal already carries the new sixes.
  var SIX_CONVERT={six_borer:[1,3],hexa_moth:[2,6]};
  function sixConvert(s,limit) {
    var made=0;
    for(var n=0;n<limit;n++){
      var lowest=null;
      for(var i=0;i<s.cards.length;i++){
        var c=s.cards[i];
        if(!c||c.rank===6||c.enhancement==='stone')continue;
        if(!lowest||c.rank<lowest.rank)lowest=c;
      }
      if(!lowest)break;
      lowest.rank=6;made++;
    }
    return made;
  }
  // v19-26·x: the Mario Kart World rubber band. Seven rivals hold a pace derived
  // from the seed, the round and their own index; the player's place is the
  // number of rivals still ahead of the round score. Nothing is written to the
  // run: the place is recomputed from fields the save already has, so the race
  // state and its schema stay untouched.
  function mkwMix(seed,round,salt) {
    var text=String(seed===undefined||seed===null?'':seed)+'|'+String(round||0)+'|'+String(salt||0),h=2166136261;
    for(var i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
    return h;
  }
  function mkwPlace(s) {
    var target=s&&Number.isFinite(s.target)&&s.target>0?s.target:1;
    var score=s&&Number.isFinite(s.score)&&s.score>0?s.score:0;
    var hands=s&&Number.isInteger(s.roundHands)&&s.roundHands>0?s.roundHands:0;
    var ahead=0;
    for(var r=1;r<=7;r++){
      var base=10+mkwMix(s&&s.seed,s&&s.round,r)%25;
      var step=9+mkwMix(s&&s.seed,(s&&s.round||0)*97+r,r*7)%7;
      if(Math.round(target*Math.min(100,base+step*hands)/100)>score)ahead++;
    }
    return {place:ahead+1,field:8,mult:ahead+1};
  }
  function jokerScaling(s,j) {
    if(!j||!j.id)return null;
    var out=null,base=(j.counter||0)+1;
    // The rubber band reads the race on every paint and every score, so the tile
    // and the Mult can never disagree.
    if(j.id==='mkw_rubber_band'){var race=mkwPlace(s);return {mult:race.mult,note:'P'+race.place+'/'+race.field};}
    if(SIX_CONVERT[j.id])return {note:Math.min(SIX_CONVERT[j.id][1],j.counter||0)+'/'+SIX_CONVERT[j.id][1]};
    if(j.id==='yanma'){var ye=j.yanmaEvo||0;return {note:ye>=36?'Yanmega':ye+'/36',label:ye>=36?'Yanmega':'Yanma'};}
    if(isBugJoker(j.id)){
      if(BUG_GROWTH[j.id]){out=out||{};out.chips=BUG_GROWTH[j.id]*base;}
      if(BUG_WIGGLER[j.id]){var wg=BUG_WIGGLER[j.id]*base;out=out||{};if((j.counter||0)>=4){out.mult=wg*2;out.label='Wiggler (angry)';}else{out.mult=wg;out.label='Wiggler';}}
    }
    /* Per-card Jokers are deliberately absent from this view: it is the
       currently-applied value the scorer adds, and a per-card Joker pays inside
       the card loop instead. The tile reads PER_CARD_JOKER directly. */
    var row=JOKER_SCALE[j.id];
    if(row){
      if(row.pick){var picked=row.pick(j,s);out=out||{};for(var pk of Object.keys(picked))out[pk]=picked[pk];}
      else for(var k of ['chips','mult','xmult','money','handsize'])if(row[k]){out=out||{};out[k]=row[k](j,s);}
    }
    return out;
  }
  function addJoker(s,id,edition) {refresh(s);if(s.deckId==='negative')edition='negative';else if(s.deckId==='krill')edition=krillNegativeEdition(s,'joker',edition);check(s.jokers.length<s.jokerSlots+(edition==='negative'?1:0),'No free Joker slots.');var j=jokerInstance(s,id,edition);s.jokers.push(j);refresh(s);return j;}
  function fusionCost(s) {return 3;}
  function fuseJokers(s,uidA,uidB) {
    phase(s,['select','play','shop']);check(s.deckId!=='critical','Critical Deck cannot fuse Jokers.');check(typeof uidA==='string'&&typeof uidB==='string'&&uidA!==uidB,'Choose two different Jokers to fuse.');
    var ia=s.jokers.findIndex(function(j){return j.uid===uidA;}),ib=s.jokers.findIndex(function(j){return j.uid===uidB;});
    check(ia>=0&&ib>=0,'Both Jokers must be owned.');var a=s.jokers[ia].id,b=s.jokers[ib].id,recipe=FUSION_RECIPES.find(function(r){return r.a===a&&r.b===b||r.a===b&&r.b===a;});
    check(recipe,'These Jokers have no fusion recipe.');
    var removed=[s.jokers[ia].id,s.jokers[ib].id];[ia,ib].sort(function(x,y){return y-x;}).forEach(function(i){s.jokers.splice(i,1);});
    var j=addJoker(s,recipe.to);var startLevel=1+(s.deckId==='duet'?2:0)+(owned(s,'fusion_forge')?1:0);if(startLevel>1){j.jlevel=startLevel;j.xp=0;}j.fusedFrom=removed;note(s,'Fused '+jokerById[removed[0]].name+' + '+jokerById[removed[1]].name+' → '+jokerById[recipe.to].name+'.');refresh(s);return j;
  }
  function destroyJoker(s,j) {if(j.eternal)return false;for(var rows of [s.jokers,s.jokerReserve||[]]){var at=rows.findIndex(function(x){return x.uid===j.uid;});if(at>=0){if(kartOpen(s)&&j.uid===s.kart.controller)exitKart(s,false);else rows.splice(at,1);return true;}}return false;}
  function copyOwnedJoker(s,original) {check(original.id!==KART_JOKER,'The race controller cannot be copied.');var copy=clone(original);if(original.id==='dialga')copy.hp=20;if(original.id==='ad_watcher')copy.adsWatched=0;copy.uid=uid(s,'j');delete copy.evolution;delete copy.disabled;delete copy.remove;delete copy.sagaHoney;delete copy.sagaCoffer;delete copy.sagaSale;if(s&&s.deckId==='negative'){copy.edition='negative';}else if(copy.edition==='negative'){copy.edition=null;copy.price=copy.rental?1:jokerById[copy.id].price;if(interestOwn(copy,'batSellOffset')&&sellValue(copy)<0)setBatSellValue(copy,0);}return copy;}
  function acquireStickers(j,item) {
    check(!(item.eternal&&item.perishable),'A Joker cannot be both Eternal and Perishable.');
    if(j.id==='mothim')check(!item.eternal,'Mothim cannot be Eternal: 0 HP must sell it.');
    if(STAGE_A_NO_ETERNAL.indexOf(j.id)>=0||STAGE_A2_NO_ETERNAL.indexOf(j.id)>=0)check(!item.eternal,'This Joker cannot be Eternal.');
    if(j.id==='venipede_joker'||j.id==='mantis')check(!item.perishable,'This scaling Joker cannot be Perishable.');
    if(item.eternal)j.eternal=true;
    if(item.perishable){var tally=item.perishTally===undefined?5:item.perishTally;check(Number.isInteger(tally)&&tally>=0&&tally<=5,'Invalid Perishable lifespan.');j.perishable=true;j.perishTally=tally;if(tally===0||item.permanentDisabled)j.permanentDisabled=true;}
    if(item.rental){j.rental=true;j.price=1;}
    return j;
  }
  // Shop / Buffoon creation only. A single shared roll reserves disjoint 30%
  // ranges for Eternal and Perishable (no eligibility re-roll). Rental uses its
  // own 30% roll and stacks with either. Oops! All 6s does not affect stickers.
  function rollShopStickers(s,item) {
    var stake=runStake(s),def=jokerById[item.id];if(!stake.eternal||!def||def.rarity==='legendary'||item.id===KART_JOKER)return item;
    var roll=random(s);if(roll>0.7){if(def.eternalCompatible)item.eternal=true;}
    else if(stake.perishable&&roll>0.4&&def.perishableCompatible){item.perishable=true;item.perishTally=5;}
    if(stake.rental&&random(s)>0.7){item.rental=true;item.price=s.deckId==='yanma'?jokerPrice(s,def.price+jokerEditionCost(item.edition)):1;}
    return item;
  }
  // Every random acquisition funnels through this pool, including fallback.
  // Ownership/copying never implicitly unlocks future generated custom copies.
  function randomJoker(s,rarity,exclude,paidShelf,kartOffer) {
    var tutorial=isTutorialRun(s),pb=pairBanActive(s);
    function inPool(j){return !j.fused&&!isBugJoker(j.id)&&(j.id!==KART_JOKER||kartOffer&&kartEntryAllowed(s))&&(!tutorial||STAGE_A_IDS.indexOf(j.id)<0&&STAGE_A2_IDS.indexOf(j.id)<0)&&(!(tutorial||practiceRuns.has(s))||isPracticeJoker(j.id))&&coinJokerEligible(s,j)&&j.rarity===rarity&&!(pb&&pairBanJoker(j.id));}
    function isOwned(j){return pb?s.jokers.some(function(x){return x.id===j.id;}):false;}
    if(!rarity){var rarityRoll=random(s),odds=rarityOdds(s);rarity=rarityRoll<odds.common?'common':rarityRoll<odds.common+odds.uncommon?'uncommon':'rare';
      // Keep Adder's exact 0.1% band. A2 uses two adjacent 0.05% bands,
      // with the same single draw and no change to Buffoon/forced shelves.
      if(!tutorial&&paidShelf&&rarityRoll>=.998){var extra=rarityRoll>=.999?'adder':rarityRoll>=.9985?'deadly_roulette':'eternal_campfire';
        if(coinJokerEligible(s,jokerById[extra])&&!isOwned(jokerById[extra])&&(pb?true:has(s,'showman')||!s.jokers.some(function(j){return j.id===extra;})))return jokerById[extra];}
    }
    var pool=jokers.filter(function(j){return inPool(j)&&(j.id!=='cavendish'||s.grosMichelExtinct)&&(!exclude||exclude.indexOf(j.id)===-1)&&(pb?!isOwned(j):has(s,'showman')||!s.jokers.some(function(x){return x.id===j.id;}));});
    if(!pool.length&&pb){var base=jokers.filter(function(j){return !j.fused&&!isBugJoker(j.id)&&!pairBanJoker(j.id)&&(j.id!==KART_JOKER||kartOffer&&kartEntryAllowed(s))&&(!(tutorial||practiceRuns.has(s))||isPracticeJoker(j.id))&&coinJokerEligible(s,j)&&!isOwned(j)&&(j.id!=='cavendish'||s.grosMichelExtinct);});pool=base.filter(function(j){return !exclude||exclude.indexOf(j.id)===-1;});if(!pool.length)pool=base;}
    if(!pool.length)pool=jokers.filter(inPool);
    if(s.deckId==='yanma'){var total=0;pool.forEach(function(j){total+=j.id==='oops_all_sixes'?1.36:1;});var roll=random(s)*total;for(var wi=0;wi<pool.length;wi++){roll-=pool[wi].id==='oops_all_sixes'?1.36:1;if(roll<0)return pool[wi];}return pool[pool.length-1];}
    return pick(s,pool);
  }
  function consumable(s,id) {check(consumableById[id],'Unknown consumable: '+id);var c=clone(consumableById[id]);c.uid=uid(s,'u');return c;}
  function addConsumable(s,id,negative) {refresh(s);if(s.deckId==='negative')negative=true;else if(s.deckId==='krill'&&!negative&&krillNegativeRoll(s,'consumable'))negative=true;if(s.consumables.length>=s.consumableSlots&&(!negative||s.deckId==='yanma'))return false;var c=consumable(s,id);if(negative)c.edition='negative';s.consumables.push(c);refresh(s);return true;}
  function planetEligible(s,c) {if(pairBanActive(s)&&pairBanHand(c.hand))return false;var need=(['eight_flush','eight_straight'].indexOf(c.hand)>=0?8:['seven_straight','seven'].indexOf(c.hand)>=0?7:(['double_triple','six','three_pairs','quad_house'].indexOf(c.hand)>=0?6:0));return (!need||selectionLimit(s)>=need)&&(['five','flush_house','flush_five','double_triple','six','three_pairs','quad_house','seven_straight','seven','eight_flush','eight_straight'].indexOf(c.hand)<0||s.stats.handCounts[c.hand]);}
  function randomConsumable(s,type,exclude,skipNegacardotic) {if(type==='tarot'&&!skipNegacardotic&&random(s)<0.002)return consumableById.negacardotic;var pool=type==='tarot'?tarots.filter(function(c){return c.id!=='negacardotic';}):type==='planet'?planets:type==='rune'?runes:spectrals.filter(function(c){return c.id!=='soul'&&c.id!=='black_hole';});if(type==='planet')pool=pool.filter(function(c){return planetEligible(s,c);});var eligible=pool.filter(function(c){return (!exclude||exclude.indexOf(c.id)<0)&&(has(s,'showman')||!s.consumables.some(function(x){return x.id===c.id;}));});return pick(s,eligible.length?eligible:pool);}
  // Old v1 runs have only twelve hand keys. Missing new keys mean Level1;
  // previews never normalize them, and only real uses/plays materialize them.
  function handLevel(s,key) {if(pairBanActive(s)&&pairBanHand(key))return 1;return s.levels[key]===undefined&&(['double_triple','six','three_pairs','quad_house','seven_straight','seven','eight_flush','eight_straight'].indexOf(key)>=0)?1:s.levels[key];}
  // v19: one cue per real level increase. The Arm (n=-1) and preview writes
  // never reach this branch, so a lowered or unchanged level is silent.
  function levelUpCue(key,now,gained) {
    var sounded=false;
    try{var A=typeof window!=='undefined'&&window.BOAudio;if(A){sounded=typeof A.pokerLevelUp==='function'?A.pokerLevelUp(now,gained)!==false:typeof A.sfx==='function'?A.sfx('poker_level_up')!==false:false;}}catch(_){sounded=false;}
    // One event for sound and animation: the UI never re-derives the trigger.
    try{if(typeof document!=='undefined'&&typeof document.dispatchEvent==='function'&&typeof CustomEvent==='function')document.dispatchEvent(new CustomEvent('bo:hand-level-up',{detail:{hand:key,level:now,levels:gained,sounded:sounded}}));}catch(_){}
    return sounded;
  }
  function level(s,key,n) {if(pairBanActive(s)&&pairBanHand(key))return;var before=handLevel(s,key);s.levels[key]=Math.max(1,before+n);var gained=s.levels[key]-before;if(gained>0){progressEvent(s,'hand-level',3*gained,{hand:key,levels:gained});levelUpCue(key,s.levels[key],gained);}}
  function topHand(s) {var keys=Object.keys(HANDS).filter(function(k){return !(pairBanActive(s)&&pairBanHand(k));});return keys.reduce(function(a,k){return (s.stats.handCounts[k]||0)>(s.stats.handCounts[a]||0)?k:a;},'high');}
  function evaluateSix(cards,opts,ranked,groups) {
    var key=groups[0]&&groups[0].length===6?'six':groups.length===3&&groups[0].length===2&&groups[1].length===2&&groups[2].length===2?'three_pairs':groups.length===2&&groups[0].length===4&&groups[1].length===2?'quad_house':groups.length===2&&groups[0].length===3&&groups[1].length===3?'double_triple':null;
    if((opts.pairBan===true||pairBanActive(opts.state))&&pairBanHand(key))key=null;
    var best=null,bestRank=-1,bestRanks=[],contains={pair:false,two_pair:false,three:false,four:false,straight:false,flush:false,three_pairs:false,quad_house:false,seven_straight:false,seven:false},order=Object.keys(HANDS);
    // Existing hands keep their original 1–5-card evaluator, including Four
    // Fingers/Shortcut. Six-card fallback is the strongest five-card subset;
    // ties prefer higher scoring ranks, then the original first-five order.
    for(var omitted=5;omitted>=0;omitted--){
      var mapping=cards.map(function(c,i){return i;}).filter(function(i){return i!==omitted;}),subset=mapping.map(function(i){return cards[i];}),r=evaluate(subset,opts),rank=order.indexOf(r.key);
      Object.keys(contains).forEach(function(k){contains[k]=contains[k]||r.contains[k];});
      var ranks=r.indices.filter(function(i){return subset[i].enhancement!=='stone';}).map(function(i){return subset[i].rank;});
      if((r.key==='straight'||r.key==='straight_flush')&&ranks.indexOf(14)>=0&&ranks.indexOf(2)>=0&&ranks.indexOf(13)<0)ranks=ranks.map(function(n){return n===14?1:n;});
      ranks.sort(function(a,b){return b-a;});var higher=false;
      for(var n=0;n<ranks.length;n++){if(ranks[n]!==bestRanks[n]){higher=ranks[n]>(bestRanks[n]||0);break;}}
      if(rank>bestRank||rank===bestRank&&higher){best=r;bestRank=rank;bestRanks=ranks;best.indices=r.indices.map(function(i){return mapping[i];});}
    }
    if(key){var h=HANDS[key];best={name:h[0],key:key,chips:h[1],mult:h[2],indices:ranked.slice()};if(Object.prototype.hasOwnProperty.call(contains,key))contains[key]=true;}
    // Only an ordinary six-card Flush extends the five-card scoring set.
    // Keep stronger hands, Stone extras and the shared Flush level/XP key intact.
    if(best.key==='flush'&&ranked.length===6&&SUITS.some(function(whichSuit){return ranked.every(function(i){return suit(cards[i],whichSuit,opts.state);});})){
      best.name='Flush+1';best.indices=ranked.slice();
    }
    // An ordinary Straight+1 must be genuinely consecutive: Shortcut gaps and
    // Four Fingers subsets still use their existing winning-five fallback.
    if(best.key==='straight'&&ranked.length===6){
      var sixRanks=ranked.map(function(i){return cards[i].rank;}).sort(function(a,b){return a-b;}),lowRanks=sixRanks.map(function(n){return n===14?1:n;}).sort(function(a,b){return a-b;});
      if([sixRanks,lowRanks].some(function(rs){return rs.every(function(n,i){return !i||n===rs[i-1]+1;});})){best.name='Straight+1';best.indices=ranked.slice();}
    }
    best.contains=contains;
    // Stone extras always score, even if omitted from the winning five.
    cards.forEach(function(c,i){if(c.enhancement==='stone'&&best.indices.indexOf(i)<0)best.indices.push(i);});best.indices.sort(function(a,b){return a-b;});
    if(best.key==='straight_flush'&&containsRoyalFlush(opts.state,cards))best.name='Royal Flush';
    return best;
  }
  // v19-26·y: one enhancement counts as ANY rank.  The printed rank never
  // changes (Chips, rank jokers and the GBedXP rule keep reading it); only the
  // classification is re-run over a bounded, deterministic set of assignments.
  var WILD_RANK_ENH='anyrank';
  function wildRankIndices(cards) {
    var out=[];
    for(var i=0;i<cards.length;i++){var c=cards[i];if(c&&c.enhancement===WILD_RANK_ENH&&!c.debuffed)out.push(i);}
    return out;
  }
  // At most 18 plans, whatever the hand: one per printed rank (pairs, trips,
  // quads, full houses), one per five-rank straight window (straights, straight
  // flushes, royal flushes), the identity plan (keeps every printed rank) and
  // one all-aces plan (so wilds can group among themselves).  Six wilds cost the
  // same as one: the plan count depends on the hand, never on 14^wilds.
  function wildRankPlans(cards,wild) {
    var printed=[],plans=[];
    for(var i=0;i<cards.length;i++){var c=cards[i];if(wild.indexOf(i)<0&&c.enhancement!=='stone'&&printed.indexOf(c.rank)<0)printed.push(c.rank);}
    printed.sort(function(a,b){return b-a;});
    plans.push(wild.map(function(i){return cards[i].rank;}));
    printed.forEach(function(rank){plans.push(wild.map(function(){return rank;}));});
    plans.push(wild.map(function(){return 14;}));
    for(var low=1;low<=10;low++){
      var window=low===1?[2,3,4,5,14]:[low,low+1,low+2,low+3,low+4],missing=[];
      window.forEach(function(rank){if(printed.indexOf(rank)<0)missing.push(rank);});
      if(!missing.length)continue;
      var top=window[window.length-1];
      plans.push(wild.map(function(_,k){return missing[k]!==undefined?missing[k]:top;}));
    }
    return plans;
  }
  function evaluateWithWildRanks(cards,opts,wild,run) {
    var plans=wildRankPlans(cards,wild),order=Object.keys(HANDS),best=null,bestRank=-1,bestKept=-1,bestSum=-1;
    for(var p=0;p<plans.length;p++){
      var plan=plans[p],assigned={},kept=0,sum=0;
      wild.forEach(function(i,k){var rank=plan[k];assigned[i]=rank;sum+=rank;if(rank===cards[i].rank)kept++;});
      var clone=cards.map(function(c,i){return assigned[i]===undefined?c:Object.assign({},c,{rank:assigned[i]});});
      var result=run(clone,Object.assign({},opts,{plainWild:true})),rank=order.indexOf(result.key);
      // Deterministic tie-break: strongest hand, then the assignment that keeps
      // the most printed ranks, then the highest ranks, then the earliest plan.
      if(rank>bestRank||(rank===bestRank&&(kept>bestKept||(kept===bestKept&&sum>bestSum)))){
        best=result;bestRank=rank;bestKept=kept;bestSum=sum;
        best.wild={cards:wild.slice(),ranks:plan.slice(),plans:plans.length,plan:p};
      }
    }
    return best;
  }
  function evaluate(cards,opts) {
    opts=opts||{};check(Array.isArray(cards)&&cards.length>0&&cards.length<=6,'A poker hand must contain 1 to 6 cards.');
    if(!opts.plainWild){var wildRanked=wildRankIndices(cards);if(wildRanked.length)return evaluateWithWildRanks(cards,opts,wildRanked,evaluate);}
    var ranked=[],groups={};cards.forEach(function(c,i){check(c&&Number.isInteger(c.rank)&&c.rank>=2&&c.rank<=14&&SUITS.indexOf(c.suit)>=0,'Invalid playing card.');if(c.enhancement!=='stone'){ranked.push(i);(groups[c.rank]||(groups[c.rank]=[])).push(i);}});
    var gs=Object.keys(groups).map(function(k){return groups[k];}).sort(function(a,b){return b.length-a.length||cards[b[0]].rank-cards[a[0]].rank;});
    if(cards.length===6)return evaluateSix(cards,opts,ranked,gs);
    var needed=opts.fourFingers?4:5,flush=[];
    SUITS.forEach(function(whichSuit){var f=ranked.filter(function(i){return suit(cards[i],whichSuit,opts.state);});if(f.length>=needed&&f.length>flush.length)flush=f;});
    function straightIndices(indices){var byRank={};indices.forEach(function(i){if(byRank[cards[i].rank]===undefined)byRank[cards[i].rank]=i;});if(byRank[14]!==undefined)byRank[1]=byRank[14];var ranks=Object.keys(byRank).map(Number).sort(function(a,b){return a-b;}),best=[];
      for(var a=0;a<ranks.length;a++){var seq=[ranks[a]];for(var b=a+1;b<ranks.length;b++){var gap=ranks[b]-seq[seq.length-1];if(gap>(opts.shortcut?2:1))break;seq.push(ranks[b]);}if(seq.length>=needed){var chosen=seq.slice(-5);if(chosen.length>best.length||chosen.length===best.length&&chosen[chosen.length-1]>best[best.length-1])best=chosen;}}
      return best.map(function(r){return byRank[r];});
    }
    var st=straightIndices(ranked),sf=[];SUITS.forEach(function(whichSuit){var q=straightIndices(ranked.filter(function(i){return suit(cards[i],whichSuit,opts.state);}));if(q.length>sf.length)sf=q;});
    var five=gs[0]&&gs[0].length===5,full=gs.length>=2&&gs[0].length===3&&gs[1].length>=2,key,indices,pb=opts.pairBan===true||pairBanActive(opts.state);
    if(pb){
      if(sf.length>=needed||opts.fourFingers&&st.length>=needed&&flush.length>=needed){key='straight_flush';indices=sf.length>=needed?sf:st.concat(flush.filter(function(i){return st.indexOf(i)<0;}));}
      else if(flush.length>=needed){key='flush';indices=flush;}
      else if(st.length>=needed){key='straight';indices=st;}
      else {key='high';indices=gs.length?[gs[0][0]]:[];}
    }else{
      if(five&&flush.length===5){key='flush_five';indices=ranked;}else if(full&&flush.length===5){key='flush_house';indices=ranked;}else if(five){key='five';indices=gs[0];}
      else if(sf.length>=needed||opts.fourFingers&&st.length>=needed&&flush.length>=needed){key='straight_flush';indices=sf.length>=needed?sf:st.concat(flush.filter(function(i){return st.indexOf(i)<0;}));}else if(gs[0]&&gs[0].length>=4){key='four';indices=gs[0];}else if(full){key='full_house';indices=gs[0].concat(gs[1]);}
      else if(flush.length>=needed){key='flush';indices=flush;}else if(st.length>=needed){key='straight';indices=st;}else if(gs[0]&&gs[0].length>=3){key='three';indices=gs[0];}
      else if(gs[0]&&gs[0].length===2&&gs[1]&&gs[1].length===2){key='two_pair';indices=gs[0].concat(gs[1]);}else if(gs[0]&&gs[0].length===2){key='pair';indices=gs[0];}
      else {key='high';indices=gs.length?[gs[0][0]]:[];}
    }
    cards.forEach(function(c,i){if(c.enhancement==='stone'&&indices.indexOf(i)<0)indices.push(i);});indices.sort(function(a,b){return a-b;});
    var h=HANDS[key],contains={pair:gs.some(function(g){return g.length>=2;}),two_pair:gs.filter(function(g){return g.length>=2;}).length>=2,three:gs.some(function(g){return g.length>=3;}),four:gs.some(function(g){return g.length>=4;}),straight:st.length>=needed,flush:flush.length>=needed};
    if(pb){contains.pair=false;contains.two_pair=false;contains.three=false;contains.four=false;}
    return {name:key==='straight_flush'&&containsRoyalFlush(opts.state,cards)?'Royal Flush':h[0],key:key,indices:indices,chips:h[1],mult:h[2],contains:contains};
  }
  function containsRoyalFlush(s,cards) {
    if(cards.length===6||cards.length===7||cards.length===8)return cards.some(function(c,omitted){return containsRoyalFlush(s,cards.filter(function(other,i){return i!==omitted;}));});
    if(cards.length!==5||cards.some(function(c){return c.enhancement==='stone';})||cards.map(function(c){return c.rank;}).sort(function(a,b){return a-b;}).join(',')!=='10,11,12,13,14')return false;
    return SUITS.some(function(whichSuit){return cards.every(function(c){
      // A debuffed Wild loses its enhancement, but independent suit modifiers
      // still apply. Keep this local: do not change historical vanilla scoring.
      return suit(c.debuffed&&c.enhancement==='wild'?{rank:c.rank,suit:c.suit,enhancement:null}:c,whichSuit,s);
    });});
  }
  function evaluateSeven(cards,opts){
    if(!opts.plainWild){var wildSeven=wildRankIndices(cards);if(wildSeven.length)return evaluateWithWildRanks(cards,opts,wildSeven,evaluateSeven);}
    // Same native hand ordering/rank tie-break as evaluateSix. In a true tie
    // honor first physical subset, preferring the one that omits the latest card.
    var ranked=[],groups={};cards.forEach(function(c,i){if(c.enhancement!=='stone'){ranked.push(i);(groups[c.rank]||(groups[c.rank]=[])).push(i);}});
    var gl=Object.keys(groups).map(function(k){return groups[k];}).sort(function(a,b){return b.length-a.length||cards[b[0]].rank-cards[a[0]].rank;});
    var sevenKey=null;
    if(gl.length===1&&gl[0].length===7)sevenKey='seven';
    else if(ranked.length===7){
      var rr=ranked.map(function(i){return cards[i].rank;});
      if(new Set(rr).size===7){
        var sortedRanks=rr.slice().sort(function(a,b){return a-b;}),lowRanks=sortedRanks.map(function(n){return n===14?1:n;}).sort(function(a,b){return a-b;});
        var consec=function(rs){return rs.every(function(n,i){return !i||n===rs[i-1]+1;});};
        if(consec(sortedRanks)||consec(lowRanks))sevenKey='seven_straight';
      }
    }
    if((opts.pairBan===true||pairBanActive(opts.state))&&pairBanHand(sevenKey))sevenKey=null;
    const order=Object.keys(HANDS),contains={pair:false,two_pair:false,three:false,four:false,straight:false,flush:false,three_pairs:false,quad_house:false,seven_straight:false,seven:false};
    let best=null,bestRank=-1,bestRanks=[];
    for(let omitted=6;omitted>=0;omitted--){
      const subset=cards.filter((_,i)=>i!==omitted),r=evaluate(subset,opts),rank=order.indexOf(r.key);
      for(const key of Object.keys(contains))contains[key]=contains[key]||r.contains[key];
      let ranks=r.indices.filter(i=>subset[i].enhancement!=='stone').map(i=>subset[i].rank);
      if(['straight','straight_flush'].includes(r.key)&&ranks.includes(14)&&ranks.includes(2)&&!ranks.includes(13))ranks=ranks.map(n=>n===14?1:n);
      ranks.sort((a,b)=>b-a);const first=ranks.findIndex((n,i)=>n!==bestRanks[i]);
      if(rank>bestRank||rank===bestRank&&first>=0&&ranks[first]>(bestRanks[first]||0)){
        best=r;bestRank=rank;bestRanks=ranks;r.indices=r.indices.map(i=>i<omitted?i:i+1);
      }
    }
    if(sevenKey){var h=HANDS[sevenKey];best={name:h[0],key:sevenKey,chips:h[1],mult:h[2],indices:ranked.slice()};contains[sevenKey]=true;}
    best.contains=contains;return best;
  }
  function evaluateEight(cards,opts){
    var nonStone=cards.filter(function(c){return c.enhancement!=='stone';});
    var flush=nonStone.length===8&&SUITS.some(function(whichSuit){return nonStone.every(function(c){return suit(c,whichSuit,opts.state);});});
    var ranks=nonStone.map(function(c){return c.rank;}),sorted=ranks.slice().sort(function(a,b){return a-b;}),low=sorted.map(function(n){return n===14?1:n;}).sort(function(a,b){return a-b;});
    var consec=function(rs){return rs.every(function(n,i){return !i||n===rs[i-1]+1;});};
    var straight=nonStone.length===8&&new Set(ranks).size===8&&(consec(sorted)||consec(low));
    var contains={pair:false,two_pair:false,three:false,four:false,straight:false,flush:false,three_pairs:false,quad_house:false,seven_straight:false,seven:false,eight_flush:false,eight_straight:false};
    if(flush||straight){
      var key=straight?'eight_straight':'eight_flush',h=HANDS[key];
      contains.eight_flush=flush;contains.eight_straight=straight;contains.straight=straight;contains.flush=flush;
      var all=cards.map(function(c,i){return i;});
      return {name:h[0],key:key,indices:all,chips:h[1],mult:h[2],contains:contains};
    }
    var order=Object.keys(HANDS),best=null,bestRank=-1;
    for(var omitted=7;omitted>=0;omitted--){
      var subset=cards.filter(function(c,i){return i!==omitted;}),r=evaluateSeven(subset,opts),rank=order.indexOf(r.key);
      Object.keys(r.contains).forEach(function(k){if(Object.prototype.hasOwnProperty.call(contains,k))contains[k]=contains[k]||r.contains[k];});
      if(rank>bestRank){best=r;bestRank=rank;best.indices=r.indices.map(function(i){return i<omitted?i:i+1;});}
    }
    best.contains=contains;return best;
  }
  function evaluateRun(s,cards) {var opts={fourFingers:has(s,'four_fingers'),shortcut:has(s,'shortcut'),state:s,pairBan:pairBanActive(s)},r=cards.length===8?evaluateEight(cards,opts):cards.length===7?evaluateSeven(cards,opts):evaluate(cards,opts);var royals=cards;
    if(r.wild)royals=cards.map(function(c,i){var k=r.wild.cards.indexOf(i);return k<0?c:Object.assign({},c,{rank:r.wild.ranks[k]});});
    r.royalFlush=containsRoyalFlush(s,royals);if(cards.length===7&&r.key==='straight_flush'&&r.royalFlush)r.name='Royal Flush';return r;}
  function sagaScoringCards(s,cards,r){
    if(has(s,'fish_bone'))return s.hand.filter(c=>cards.includes(c)).slice(0,Math.ceil(cards.length/2));
    return has(s,'splash')||has(s,'cheep_cheep')||has(s,'dolphin')?cards.slice():r.indices.map(i=>cards[i]);
  }
  function complementaryPairs(s,scored){
    if(s.deckId!==COLOURFUL.id||s.colourfulDeck?.version!==1||practiceRuns.has(s)||isTutorialRun(s))return 0;
    var seen=new Set(),counts=[0,0,0,0,0,0];
    for(var c of scored){var id=String(c.id);if(c.debuffed||seen.has(id))continue;seen.add(id);var ix=colourfulHueIndex(c);if(ix>=0)counts[ix]++;}
    return Math.min(counts[0],counts[1])+Math.min(counts[2],counts[3])+Math.min(counts[4],counts[5]);
  }
  function preview(s,ids,options) {
    var cards=selected(s,ids,s.hand,selectionLimit(s,selectionActualLevel(options)),1);checkSagaSelection(s,cards);var r=evaluateRun(s,cards),h=HANDS[r.key],l=handLevel(s,r.key)-1;
    var p={name:r.name,key:r.key,chips:h[1]+h[3]*l,mult:h[2]+h[4]*l,indices:r.indices,royalFlush:r.royalFlush,baseOnly:true,description:'Base hand value only. Card effects, held cards, Jokers and random effects are resolved when played.'};
    var scored=sagaScoringCards(s,cards,r);
    if(has(s,'fish_bone')||has(s,'cheep_cheep')||has(s,'dolphin'))p.indices=scored.map(c=>cards.indexOf(c));
    var pairs=s.deckId===COLOURFUL.id&&!cards.some(function(c){return c.faceDown;})?complementaryPairs(s,scored):0;
    if(pairs){p.colourfulPairs=pairs;p.mult=finite(p.mult*Math.pow(1.5,pairs));}
    return p;
  }
  function pickBoss(s) {
    var finals=s.ante>0&&s.ante%8===0,level=s.progressionEnabled===true&&Number.isInteger(s.playerLevel)?s.playerLevel:0;
    var pool=bosses.filter(function(b){return b.minAnte<=Math.max(1,s.ante)&&(finals?b.minAnte===8:b.minAnte!==8)&&
      level>=(b.unlockPlayerLevel||0)&&(!isBossRush(s)||s.runMode.history.indexOf(b.id)<0);});
    return pick(s,pool).id;
  }
  function bossDisablerReady(s) {return s.jokers.some(function(j){return j.id==='boss_disabling_joker'&&j.counter>0&&isJokerActive(j);});}
  function tickBossDisabler(s) {
    if(s.blindIndex!==2)return;
    ownedJokerRows(s).forEach(function(j){if(j.id==='boss_disabling_joker'&&j.counter>0&&--j.counter===0&&destroyJoker(s,j))note(s,'Boss Disabling Joker expired after five Boss clears.');});
  }
  function blindInfo(s) {
    var stake=runStake(s),base=s.ante===0?100:stake.anteTargets[Math.min(s.ante,8)-1];
    if(s.ante>8)base=Math.floor(stake.anteTargets[7]*Math.pow(1.6+(s.ante-8)*0.5,s.ante-8));base=finite(base);
    var boss=bossById[s.bossId]||bosses[0],isBoss=s.blindIndex===2,factor=s.blindIndex===0?1:s.blindIndex===1?1.5:boss.factor*(1+BOSS_DIFFICULTY);
    var upcoming=['select','shop','pack'].includes(s.phase);
    // Never use a previous round's disable latch for an upcoming Boss preview.
    var disabled=isBoss&&(has(s,'chicot')||(upcoming?bossDisablerReady(s)||rankBossSkipArmed(s):s.bossDisabled||potionBossSuppressed(s)));
    if(disabled&&(boss.id==='wall'||boss.id==='violet_vessel'))factor=2;
    var foodBoss=isBoss&&!disabled&&(upcoming||s.phase==='play'),foodFactor=Foods?Foods.targetFactor(s,foodBoss,upcoming||s.phase==='won',count(s,'hot_dog')):1;
    // Boss targets round up so the global difficulty never loses a fraction.
    var curseTarget=curseOf(s)?.id==='double_target'?2:1;var difficultyFactor=s.difficulty==='easy'?0.75:s.difficulty==='advanced'?1.25:1;var raw=base*factor*(s.deckId==='plasma'&&!enhancedDeck(s)?2:1)*(s.deckId==='xp'?5:1)*difficultyFactor,levelFactor=roundBlindFactor(s),rounded=levelFactor===1?(isBoss?Math.ceil(raw):Math.floor(raw)):Math.ceil(raw*levelFactor),target=finite(Math.ceil(rounded*foodFactor*curseTarget));
    if(has(s,'locust'))target=Math.max(1,Math.floor(target*0.8));
    // Study Deck: every wrong answer raises the requirement for the rest of the
    // run. One multiplication from the base keeps the exact figure (300, 303,
    // 306.03, 309.09) with no accumulated drift, and the requirement really is
    // fractional: the HUD shows it trimmed and the score is compared to it as is.
    var studyWrong=studyWrongCount(s);
    if(studyWrong){var studyScaled=target*Math.pow(1.01,Math.min(studyWrong,2000));target=isFinite(studyScaled)?Math.max(1,Math.round(studyScaled*100)/100):Number.MAX_SAFE_INTEGER;}
    var info={name:s.blindIndex===0?'Small Blind':s.blindIndex===1?'Big Blind':boss.name,description:isBoss?(disabled?'Boss ability disabled. Defeat this Blind and cash out as usual.':boss.description):'Score enough Chips before your hands run out.',target:target,reward:s.blindIndex===0?stake.smallBlindReward:s.blindIndex===1?4:5+(rankBenefitRun(s)&&rankRewardTier(s)>=RANK_COLOURFUL?3:0)+(levelBenefit(s,49)?3:0),canSkip:s.phase==='select'&&s.blindIndex<2,tag:clone(tagById[s.blindTags[s.blindIndex]||'handy'])};if(info.tag&&info.tag.id==='orbital'){var ot=orbitalTarget(s);if(ot)info.tag.target={hand:ot,name:HANDS[ot][0],levels:ORBITAL_LEVELS};}return info;
  }
  function nextBlind(s) { clearJokerFaceDown(s);if(s.blindIndex===2){if(s.rankBossSkip&&s.rankBossSkip.spent!==true)delete s.rankBossSkip;s.ante++;s.blindIndex=0;s.bossId=pickBoss(s);s.blindTags=[pick(s,tags).id,pick(s,tags).id];s.antePlayed=[];s.bossRerolled=false;}else s.blindIndex++;s.stats.highestAnte=Math.max(s.stats.highestAnte,s.ante);}
  function newRun(deckId,seed,options,sourceProfile,authority) {
    var deck=deckDefinition(deckId),colourful=deck===COLOURFUL;check(deck,'Choose a valid deck.');
    check(options===undefined||options!==null&&typeof options==='object'&&!Array.isArray(options),'Choose valid run options.');options=options||{};
    var mode='classic';if('mode' in options){check(modeField(options,'mode'),'Choose a valid run mode.');mode=options.mode;}check(mode==='classic'||mode==='boss-rush','Choose a valid run mode.');var rush=mode==='boss-rush';
    var stakeId=options.stake===undefined?'white':options.stake;check(typeof stakeId==='string'&&Object.prototype.hasOwnProperty.call(stakeById,stakeId),'Choose a valid stake.');
    var difficulty=options.difficulty===undefined?'normal':options.difficulty;check(difficulty==='easy'||difficulty==='normal'||difficulty==='advanced','Choose a valid difficulty mode.');var companionPet=options.companionPet===undefined?'none':options.companionPet;check(companionPet==='none'||companionPet==='mothling'||companionPet==='beetle','Choose a valid companion pet.');
    var meta=Object.prototype.hasOwnProperty.call(options,'playerLevel');if(meta)validPlayerLevel(options.playerLevel);check(!rush||meta,'Boss Rush requires the actual player level.');
    check((!deck.unlockLevel&&stakeById[stakeId].index<8)||meta&&options.playerLevel>=29,'These decks and stakes unlock at actual player Level 29.');
    var chosen='rankStartHand' in options,rank=options.rankRewardTier;
    // The host passes the validated, committed PROFILE only with its private
    // fresh constructor. A public rankRewardTier option is not a chip grant.
    var committedRank=authority===rankStartAuthority?sourceProfile?.playerRank:null,veteran=committedRank?.tier>=RANK_VETERAN;
    if(colourful||chosen||veteran){
      check(meta&&sourceProfile?.progression?.level===options.playerLevel&&committedRank?.tier===rank&&committedRank?.version===1,'The confirmed fresh run requires its original native constructor and committed PROFILE.');
    }
    if(colourful||chosen){
      check(typeof seed!=='string'||!seed.startsWith('BO-TUTORIAL-'),'The guide cannot start a rank-reward run.');
      check(!colourful||rank>=RANK_COLOURFUL,'Colourful Deck unlocks at Excellent Player Rank.');
      check(!chosen||modeField(options,'rankStartHand')&&rank>=RANK_START_HAND&&startingHandKeys(options.playerLevel).includes(options.rankStartHand),'Choose one available native hand for this rank reward.');
    }
    check(sourceProfile===undefined||!(rank>=RANK_START_HAND)||chosen,'Choose one hand for the confirmed fresh run.');
    var coinUnlocks=Object.prototype.hasOwnProperty.call(options,'coinUnlocks')?validatedCoinUnlocks(options.coinUnlocks):null;
    seed=seed===undefined?'BO-'+Date.now():String(seed);
    var enhanced=!colourful&&meta&&options.playerLevel>=45;
    var levels={};Object.keys(HANDS).forEach(function(k){levels[k]=deckId==='scholar'?(enhanced?3:2):1;});
    if(deckId==='yanma'){var yanLevelDice={rng:hash(seed+'|deck:yanma:levels')};Object.keys(HANDS).forEach(function(k){levels[k]=random(yanLevelDice)<0.5?3:6;});}
    if(chosen&&deckId!=='yanma')levels[options.rankStartHand]+=3;
    var runFx=skillFx(null,sourceProfile)||{};if(runFx.startHandLevels)Object.keys(levels).forEach(function(k){levels[k]+=runFx.startHandLevels;});
    var s={version:1,seed:seed,rng:hash(seed),nextId:1,deckId:deckId,stake:stakeId,stakeIndex:stakeById[stakeId].index,difficulty:difficulty,phase:'select',ante:1,blindIndex:0,round:0,money:deckId==='yellow'?14:4,hands:0,discards:0,handSize:deckId==='krill'?4:8,jokerSlots:5,consumableSlots:2,target:0,score:0,hand:[],drawPile:[],discardPile:[],cards:[],jokers:[],consumables:[],levels:levels,vouchers:{},tags:[],doubleTags:0,skips:0,unusedDiscards:0,handSizeBonus:0,handsBonus:0,discardsBonus:0,tarotsUsed:0,planetTypes:{},ectoplasms:0,antePlayed:[],roundHandBonus:0,endless:false,heat:0,shop:{items:[],rerollCost:5,voucher:null,packs:[]},pack:null,payout:{lines:[],total:0},lastResult:{name:'',chips:0,mult:0,total:0,glassBroken:0,lines:[]},log:[],stats:{handsPlayed:0,discardsUsed:0,cardsPlayed:0,cardsDiscarded:0,blindsWon:0,moneyEarned:0,bestHand:0,highestAnte:1,handCounts:{},runesUsed:0}};
    if(sourceProfile&&sourceProfile.world)s.world=readWorld(sourceProfile);
    if(companionPet!=='none')s.companionPet=companionPet;
    if(rush){check(Frenzy,'Load the native Frenzy model before Boss Rush.');s.version=2;s.runMode={version:1,id:'boss-rush',cleared:0,history:[]};s.blindIndex=2;s.frenzy=Frenzy.create();}
    if(meta&&options.playerLevel>=6)s.money+=1;
    if(meta&&rank>=RANK_COLOURFUL)s.money+=2;
    if(meta&&rank>=RANK_ELEVEN)s.money+=3;
    if(meta&&options.playerLevel>=59)s.money=10; // normal start; special45+ deck overrides below remain authoritative.
    if(enhanced){s.deckProfile={version:1,startingLevel:options.playerLevel,deckId:deckId};if(deckId==='yellow')s.money=25;if(deckId==='erratic'){var statsDice={rng:hash(seed+'|deck45:erratic')},stats={};ERRATIC_KEYS.forEach(function(k){stats[k]=int(statsDice,10)+1;});s.deckProfile.stats=stats;s.money=stats.money;}}
    if(colourful)s.colourfulDeck={version:1};
    if(colourful||chosen)rankStartWitnesses.set(s,Object.freeze({rank:rank,level:options.playerLevel,deck:deckId,stake:stakeId,seed:seed,mode:mode,hand:chosen?options.rankStartHand:null}));
    if(meta)enableProgression(s,options.playerLevel);if(levelBenefit(s,48))s.money+=3;if(options.rankRewardTier!==undefined)setRankRewardSource(s,options.rankRewardTier);if(Foods)Foods.ensure(s);
    setHandSort(s,Object.prototype.hasOwnProperty.call(options,'handSortMode')?options.handSortMode:'rank');
    setLevel10Deal(s,Object.prototype.hasOwnProperty.call(options,'level10Deal')?options.level10Deal:false);s.handDrawOrder=[];
    if(coinUnlocks!==null)s.coinUnlocks=coinUnlocks;
    // A Study run always carries its own counters; every other deck never does.
    if(deckId==='study'){s.studyWrong=0;s.studyStreak=0;s.studySeq=0;s.studyMarks='';}
    if(deckId==='krill')s.krillNegativeSeq=0;
    if(deckId==='magic'){s.vouchers.crystal_ball=true;if(enhanced)s.vouchers.omen_globe=true;}if(deckId==='nebula'){s.vouchers.telescope=true;if(enhanced)s.vouchers.observatory=true;}if(deckId==='zodiac'){s.vouchers.tarot_merchant=true;s.vouchers.planet_merchant=true;s.vouchers.overstock=true;if(enhanced)['tarot_tycoon','planet_tycoon','overstock_plus','reroll_surplus','reroll_glut'].forEach(function(id){s.vouchers[id]=true;});}
    if(deckId==='yanma'){var yanDice={rng:hash(seed+'|deck:yanma:cards')},yanRanks=[];for(var yr=0;yr<26;yr++)yanRanks.push(3,6);for(var ys=yanRanks.length-1;ys>0;ys--){var yk=Math.floor(random(yanDice)*(ys+1)),yv=yanRanks[ys];yanRanks[ys]=yanRanks[yk];yanRanks[yk]=yv;}SUITS.forEach(function(whichSuit){for(var yc=0;yc<13;yc++){var c=newCard(s,yanRanks.pop(),whichSuit);s.cards.push(c);}});}else SUITS.forEach(function(whichSuit){for(var rank=2;rank<=14;rank++){if(deckId==='abandoned'&&rank>=11&&rank<=13)continue;var c=newCard(s,deckId==='erratic'?int(s,13)+2:rank,deckId==='erratic'?pick(s,SUITS):deckId==='checkered'?(whichSuit==='C'?'S':whichSuit==='D'?'H':whichSuit):whichSuit);if(deckId==='prism')c.enhancement='wild';if(deckId==='sprout'&&rank<=(enhanced?10:5))c.enhancement='bonus';s.cards.push(c);}});
    // Bug Deck: Chitin cards whose ranks and suits come from the seed. The
    // private dice keeps the run's own random stream untouched, so every other
    // deck still starts byte-identically.
    if(deckId==='bugs'){var bugDice={rng:hash(seed+'|deck:bugs')},bugPool=s.cards.slice();for(var bugWant=enhanced?8:4;bugWant>0&&bugPool.length;bugWant--){var bugCard=bugPool.splice(int(bugDice,bugPool.length),1)[0];bugCard.enhancement='chitin';}}
    if(enhanced&&deckId==='checkered')['H','S'].forEach(function(suit){[14,13,12,11,10,9,8,7,6,5,4,3,2,14].forEach(function(rank){s.cards.push(newCard(s,rank,suit));});});
    if(enhanced&&deckId==='abandoned')addJoker(s,'ride_the_bus');if(enhanced&&deckId==='prism')addJoker(s,'the_tribe');
    // Only the original physical deck, including native extras, before any
    // opening shop or deal. Later creation and copying keep native behavior.
    if(veteran&&rankBenefitRun(s)&&s.deckId!=='yanma')s.cards.forEach(function(c){c.bonusChips=(c.bonusChips||0)+2;});
    if(veteran&&rank>=12&&rankBenefitRun(s)&&s.deckId!=='yanma')s.cards.forEach(function(c){c.bonusChips=(c.bonusChips||0)+2;});
    s.startingDeckSize=s.cards.length;s.bossId=pickBoss(s);s.blindTags=[pick(s,tags).id,pick(s,tags).id];refresh(s);
    if(deckId==='magic'){addConsumable(s,'fool');addConsumable(s,'fool');}if(deckId==='ghost'){addConsumable(s,'hex');if(enhanced)addConsumable(s,'ankh');}if(deckId==='runic'){addConsumable(s,randomConsumable(s,'rune').id);if(enhanced)addConsumable(s,randomConsumable(s,'rune').id);s.runicFirstShop=true;}if(deckId==='duet'){var duetSlots=summary(s).jokerSlots;if(s.jokers.length<duetSlots)addJoker(s,'joker');if(s.jokers.length<duetSlots)addJoker(s,'lusty_joker');}if(deckId==='inflated'){s.money=0;var ci=addJoker(s,'compound_interest');ci.eternal=true;refresh(s);}if(deckId==='yanma'){for(var yj=0;yj<3;yj++)addJoker(s,'yanma');refresh(s);}if(runFx.startMoney)s.money+=runFx.startMoney;note(s,'Started '+deck.name+'. Seed: '+seed);if(rush){s.phase='shop';if(sourceProfile===undefined)generateShop(s);else withBankrollSource(s,sourceProfile,function(){generateShop(s);});check(validateRunVersion(s),'Boss Rush constructor needs attention.');note(s,'Boss Rush: opening shop, then five distinct Bosses.');}return s;
  }
  function applyDebuffs(s,reward) {var newlyDebuffed=false;s.cards.forEach(function(c){var before=!!c.debuffed;c.debuffed=false;if(c.studyDown)c.debuffed=true;if(c.enhancement!=='chitin'&&(activeBoss(s,'club')&&suit(c,'C',s)||activeBoss(s,'goad')&&suit(c,'S',s)||activeBoss(s,'window')&&suit(c,'D',s)||activeBoss(s,'head')&&suit(c,'H',s)||activeBoss(s,'plant')&&face(s,c)||activeBoss(s,'pillar')&&s.antePlayed.indexOf(c.id)>=0||activeBoss(s,'earwig')&&c.rank>=2&&c.rank<=5||activeBoss(s,'verdant_leaf')))c.debuffed=true;if(c.debuffed&&!before&&!c.studyDown)newlyDebuffed=true;});if(reward&&newlyDebuffed)recordBossEffect(s,s.bossId,'debuff-application');}
  function draw(s,n,afterPlay) {var concealed=false;for(var i=0;i<n&&s.drawPile.length;i++){var c=s.drawPile.pop(),before=!!c.faceDown;c.faceDown=!!(activeBoss(s,'house')&&s.roundHands===0&&s.roundDiscards===0||activeBoss(s,'fish')&&afterPlay||activeBoss(s,'wheel')&&chance(s,7)||activeBoss(s,'mark')&&face(s,c));if(c.faceDown&&!before)concealed=true;s.hand.push(c);}if(concealed)recordBossEffect(s,s.bossId,'face-down-draw');applyDebuffs(s,true);if(activeBoss(s,'cerulean_bell')&&s.hand.length){s.forcedCardId=pick(s,handInDrawOrder(s)).id;recordBossEffect(s,'cerulean_bell','forced-selection');}else s.forcedCardId=null;sortHand(s);}
  function refill(s,afterPlay,playedMomentumDelta) {
    refresh(s);
    if(playedMomentumDelta!==undefined){
      const had=s.momentum?.nextHand===true,continues=canContinueBlind(s),fairy=continues?null:activeFairy(s);
      // Check after native Joker rebalance. A Fairy rescue still needs to deal
      // the new Surge card in this refill; Bones settles it in cashout instead.
      if(continues||fairy&&!fairy.eternal&&rescueCards(s)&&!rescueBones(s)){
        advanceMomentum(s,playedMomentumDelta,true);playedMomentumDelta=undefined;
      }else if(had)saveMomentum(s,s.momentum.value,false,s.momentum.rerolls);
      if(s.deckId!=='yanma'&&s.deckId!=='krill')s.handSize+=Number(s.momentum?.nextHand===true)-Number(had);
    }
    var serpent=activeBoss(s,'serpent'),before=s.hand.length,n=serpent?3:Math.max(0,s.handSize-before);
    if(afterPlay&&before&&n>0&&s.drawPile.length&&activeBoss(s,'scrim')){
      n=Math.min(n,s.drawPile.length)-1;recordBossEffect(s,'scrim','draw-limit');note(s,'The Scrim: drew one fewer card.');
    }
    draw(s,n,afterPlay);if(serpent&&s.hand.length>before)recordBossEffect(s,'serpent','draw-override');
    return playedMomentumDelta;
  }
  function meaningfulPotionBoss(s) {
    if(!bossById[s.bossId]||!activeBoss(s,s.bossId))return false;
    if(s.bossId==='amber_acorn')return s.jokers.length>=2;
    if(s.bossId==='crimson_heart')return s.jokers.some(isJokerActive);
    if(s.bossId==='water')return s.discards>0;
    if(s.bossId==='needle')return s.hands>1;
    if(s.bossId==='manacle')return summary(s,true).handSize>1;
    if(s.bossId==='club'||s.bossId==='goad'||s.bossId==='window'||s.bossId==='head')return s.cards.some(function(c){return suit(c,{club:'C',goad:'S',window:'D',head:'H'}[s.bossId],s);});
    if(s.bossId==='plant'||s.bossId==='mark')return s.cards.some(function(c){return face(s,c);});
    if(s.bossId==='pillar')return s.cards.some(function(c){return s.antePlayed.indexOf(c.id)>=0;});
    if(s.bossId==='wall'||s.bossId==='violet_vessel')return blindInfo(s).target>blindInfo(Object.assign({},s,{bossDisabled:true})).target;
    if(s.bossId==='earwig')return s.cards.some(function(c){return c.enhancement!=='chitin'&&c.rank>=2&&c.rank<=5;});
    if(s.bossId==='mite')return summary(s,true).handSize>2;
    if(s.bossId==='thrips')return s.cards.some(function(c){return c.seal==='red';});
    if(s.bossId==='wasp')return s.jokers.length>0;
    if(s.bossId==='silverfish')return s.consumables.length>0;
    if(s.bossId==='aphid')return s.hand.length>0;
    if(s.bossId==='hornet')return true;
    if(s.bossId==='weevil')return s.jokers.some(function(j){return ['foil','holo','poly','ghost','prism'].indexOf(j.edition)>=0;});
    if(s.bossId==='planthopper')return Object.keys(s.levels).some(function(k){return s.levels[k]>1;});
    if(s.bossId==='spittlebug')return s.cards.length>2;
    return s.cards.length>0;
  }
  function tryPotionBossDisable(s) {
    var e=s.potions&&Potions&&Potions.current(s.potions,s.potionNow===undefined?0:s.potionNow);
    if(!e||!Potions.hasEffect(e,'boss_disabler')||!meaningfulPotionBoss(s))return;
    // Deliberately NOT chance(): this fixed rate ignores every listed luck source.
    var hit=favorableRoll(s,.05);
    s.potionBossDisable={uid:e.uid,round:s.round,bossId:s.bossId,expiresAt:e.expiresAt,success:hit};
    if(hit){s.target=blindInfo(s).target;refresh(s);note(s,'Boss Disabler Potion: temporarily disabled '+bossById[s.bossId].name+'.');}
  }
  function enterStageA2Round(s,rows) {
    var rescue=false;
    for(var j of rows){
      if(j.id!=='deadly_roulette'||!s.jokers.includes(j)||!isJokerActive(j))continue;
      if(random(s)<1/7){
        resetEternalCampfire(s);
        if(s.cards.length&&consumeFairy(s)){rescue=true;note(s,'Fairy Joker rescued Deadly Roulette: 3 hands.');continue;}
        s.hands=s.discards=s.target=0;s.hand=[];s.drawPile=[];s.discardPile=[];s.handDrawOrder=[];clearJokerFaceDown(s);delete s.metaBossStart;
        markBlindLoss(s);note(s,'Deadly Roulette lost the run.');return null;
      }
      // The four draws are independent, even when space blocks a reward. Draw
      // all outcomes before any reward selection rolls or slot changes.
      var rare=favorableChance(s,3),legendary=favorableChance(s,10),money=favorableChance(s,25),remove=chance(s,100);
      [rare?'rare':null,legendary?'legendary':null].forEach(function(rarity){
        if(!rarity)return;refresh(s);if(s.jokers.length>=s.jokerSlots)return;
        var prize=addJoker(s,randomJoker(s,rarity,[j.id]).id);note(s,'Deadly Roulette created '+jokerById[prize.id].name+'.');
      });
      if(money){addMoney(s,100);note(s,'Deadly Roulette: +$100.');}
      if(remove&&destroyJoker(s,j))note(s,'Deadly Roulette destroyed itself.');
    }
    if(s.blindIndex===2){
      rows.forEach(function(j){
        if(j.id==='boss_disabling_joker'&&s.jokers.includes(j)&&isJokerActive(j)){
          if(j.counter===0&&favorableChance(s,3))j.counter=5;
          if(j.counter>0)s.bossDisabled=true;
        }
      });
      if(s.bossDisabled)note(s,'Boss Disabling Joker suppressed '+bossById[s.bossId].name+'.');
    }
    return rescue;
  }
  function startBlind(s) {
    var tutorial=tutorialContexts.get(s);
    if(tutorial)check(['small','big','boss'][s.blindIndex]===tutorial&&s.ante===1&&s.round===s.blindIndex&&s.deckId==='red'&&s.stake==='white'&&s.playerLevel===1&&s.bossId==='head','Tutorial native stage no longer matches this run.');
    // The Legendary choice is spent by the real deal, before the Boss effect is
    // applied, so it cannot be refunded by a loss, a reroll or a potion.
    var legendaryBoss=rankBossSkipArmed(s);
    phase(s,['select']);if(s.potionBossDisable)delete s.potionBossDisable;if(typedInterest(s.metaCashoutInterest))delete s.metaCashoutInterest;
    if(s.momentum)saveMomentum(s,0,s.momentum.nextHand,s.momentum.rerolls);
    s.phase='play';s.round++;delete s.rankRoundBudget;s.roundBlindLevelFactor={round:s.round,ante:s.ante,blindIndex:s.blindIndex,factor:playerBlindFactor(s)};s.score=0;s.bossDisabled=false;s.roundHands=0;s.roundDiscards=0;s.roundTypes={};s.firstRoundHand=null;s.roundHandBonus=0;s.oxHand=topHand(s);s.payout={lines:[],total:0};s.forcedCardId=null;
    if(legendaryBoss){s.rankBossSkip.spent=true;s.bossDisabled=true;note(s,'Legendary rank: this Boss played without its effect.');}
    s.jokers.forEach(function(j){j.disabled=false;if(j.id==='hit_the_road'&&isJokerActive(j))j.counter=1;});
    if(activeBoss(s,'wasp')&&s.jokers.length){s.jokers[s.jokers.length-1].disabled=true;recordBossEffect(s,'wasp','joker-disabled');note(s,'The Wasp: your rightmost Joker is disabled.');}
    if(kartLive(s))s.kart.splitMs=s.kart.activeMs;
    var startingRows=s.jokers.slice(),rescued=enterStageA2Round(s,startingRows);if(rescued===null)return;
    var foodStart=Foods?Foods.beginBlind(s,count(s,'hot_dog')):{hands:0,discards:0};s.target=blindInfo(s).target;
    s.tags=s.tags.filter(function(t){if(t.id==='juggle'){s.roundHandBonus+=3;return false;}return true;});refresh(s);var v=summary(s);v.handsPerRound=Math.max(1,v.handsPerRound+foodStart.hands);v.discardsPerRound=v.discardsPerRound===0?0:Math.max(0,v.discardsPerRound+foodStart.discards);s.hands=v.handsPerRound;s.discards=v.discardsPerRound;
    if(activeBoss(s,'siphon')){s.hands=Math.max(1,s.hands-1);if(s.hands<v.handsPerRound)recordBossEffect(s,'siphon','hand-limit');}
    if(activeBoss(s,'parched')){s.discards=Math.max(0,s.discards-1);if(s.discards<v.discardsPerRound)recordBossEffect(s,'parched','discard-limit');}
    const tier=rankRewardTier(s);
    if(tier>=1)s.discards=++v.discardsPerRound;
    // Sealed Discards is applied last, after every native discard grant.
    if(curseOf(s)?.id==='no_discards'){s.discards=0;v.discardsPerRound=0;}
    if(tier>=10){s.hands=++v.handsPerRound;s.rankRoundBudget={version:1,round:s.round,extraHand:1};}
    if(s.blindIndex===2)tryPotionBossDisable(s);
    s.cards.forEach(function(c){delete c.faceDown;delete c.debuffed;delete c.studyDown;});s.drawPile=shuffle(s,s.cards.slice());if(tutorial)s.drawPile=TutorialPolicy.order(s.cards,tutorial);s.hand=[];s.handDrawOrder=[];s.discardPile=[];
    if(s.progressionEnabled===true||has(s,'mothim'))s.metaBossStart={round:s.round,handPenalty:activeBoss(s,'needle')?Math.max(0,v.handsPerRound-1):0,discardPenalty:activeBoss(s,'water')?v.discardsPerRound:0};
    if(activeBoss(s,'water')){if(s.discards>0)recordBossEffect(s,'water','discard-limit');s.discards=0;}
    if(activeBoss(s,'needle')){if(s.hands>1)recordBossEffect(s,'needle','hand-limit');s.hands=1;}
    clearJokerFaceDown(s);
    if(activeBoss(s,'amber_acorn')){shuffle(s,s.jokers);s.jokers.forEach(function(j){j.faceDown=true;});if(s.jokers.length>=2)recordBossEffect(s,'amber_acorn','joker-shuffle');s.metaBossStart=s.metaBossStart||{round:s.round,handPenalty:0,discardPenalty:0};if(s.metaBossStart.round===s.round)s.metaBossStart.amberFaceDown=true;}
    if((activeBoss(s,'wall')||activeBoss(s,'violet_vessel'))&&s.target>blindInfo(Object.assign({},s,{bossDisabled:true})).target)recordBossEffect(s,s.bossId,'target-increase');
    // Freeze topology after Amber Acorn. Generators do not enroll their new
    // Jokers; destroyed sources/targets/intermediates never retarget or execute.
    var startBindings=captureJokerBindings(s);
    eachAbility(s,startBindings,'blindStart',function(j,b){
      if(!startingRows.includes(j)||!startingRows.includes(b.source))return;
      if(j.id==='nabbit')nabbitTheft(s);
      if(j.id==='destroyer'&&s.cards.length>1){var cut=pick(s,s.cards);destroyCards(s,[cut]);note(s,'Destroyer removed '+describeCard(cut).split('\n')[0]+'.');}
      if(j.id==='ceremonial_dagger'){var at=s.jokers.findIndex(function(x){return x.uid===j.uid;}),victim=s.jokers[at+1];if(victim&&!victim.eternal){var value=sellValue(victim);if(destroyJoker(s,victim))j.counter+=2*value;}}
      if(j.id==='marble_joker'){var stone=newCard(s,int(s,13)+2,pick(s,SUITS));stone.enhancement='stone';addCard(s,stone);shuffle(s,s.drawPile);}
      if(j.id==='burglar'){s.hands+=3;s.discards=0;if(s.metaBossStart&&s.metaBossStart.round===s.round)s.metaBossStart.discardPenalty=0;}
      if(j.id==='madness'&&s.blindIndex<2){j.counter+=0.5;var others=s.jokers.filter(function(x){return x.uid!==j.uid&&!x.eternal;});if(others.length)destroyJoker(s,pick(s,others));}
      if(j.id==='riff_raff'){for(var k=0;k<2;k++){refresh(s);if(s.jokers.length<s.jokerSlots)addJoker(s,randomJoker(s,'common').id);}}
      if(j.id==='cartomancer')addConsumable(s,randomConsumable(s,'tarot').id);
       if(j.id==='random_stuff'){
         refresh(s);
         if(s.consumables.length<s.consumableSlots){
           var choices=tarots.concat(planets.filter(function(c){return planetEligible(s,c);}),spectrals.filter(function(c){return c.id!=='soul'&&c.id!=='black_hole';}));
           if(!has(s,'showman'))choices=choices.filter(function(c){return !s.consumables.some(function(held){return held.id===c.id;});});
           if(choices.length){var created=pick(s,choices);addConsumable(s,created.id);note(s,'Random Stuff created '+created.name+'.');}
         }
       }
      if(j.id==='certificate'){var c=newCard(s,int(s,13)+2,pick(s,SUITS));c.seal=pick(s,Object.keys(SEALS));addCard(s,c,'hand');}
    });
    applyMetaBossBonus(s);if(rescued){s.hands=3;if(s.metaBossStart?.round===s.round)s.metaBossStart.handPenalty=0;}if(s.deckId==='yanma'){s.hands=3;s.discards=6;if(s.metaBossStart&&s.metaBossStart.round===s.round){s.metaBossStart.handPenalty=0;s.metaBossStart.discardPenalty=0;}}refresh(s);if(activeBoss(s,'manacle')&&s.handSize<summary(s,true).handSize)recordBossEffect(s,'manacle','hand-size-limit');draw(s,Math.max(0,s.handSize-s.hand.length),false);note(s,'Started '+blindInfo(s).name+' ($'+blindInfo(s).reward+').');
  }
  // Amber Acorn hides the Jokers for one Blind only. The mark lives on the Joker
  // and is mirrored in metaBossStart so a reload keeps it, then it is cleared
  // when the Blind ends. It never touches scoring.
  function clearJokerFaceDown(s) {
    var marked=0;
    (s.jokers||[]).forEach(function(j){if(j.faceDown){delete j.faceDown;marked++;}});
    if(s.metaBossStart&&Object.prototype.hasOwnProperty.call(s.metaBossStart,'amberFaceDown'))delete s.metaBossStart.amberFaceDown;
    return marked;
  }
  function applyMetaBossBonus(s) {
    if(s.deckId==='yanma')return;
    if(s.progressionEnabled===true&&s.playerLevel>=20&&s.phase==='play'&&s.blindIndex===2&&s.metaBossBonusRound!==s.round){s.hands++;if(!sealedDiscards(s))s.discards++;s.metaBossBonusRound=s.round;}
  }
  function rememberLegacyBossStart(s) {
    if(s.phase!=='play'||s.blindIndex!==2||s.metaBossStart&&s.metaBossStart.round===s.round)return;
    var v=summary(s),burglars=abilityCount(s,captureJokerBindings(s),'blindStart','burglar'),bonus=s.metaBossBonusRound===s.round?1:0,startHands=s.hands+(s.roundHands||0)-bonus;
    // Old saves lack start history. Refund only identifiable penalties, not
    // resources Chicot prevented removing or Burglars deliberately discarded.
    s.metaBossStart={round:s.round,handPenalty:activeBoss(s,'needle')&&startHands===1+3*burglars?Math.max(0,v.handsPerRound-1):0,discardPenalty:activeBoss(s,'water')&&!burglars&&s.discards===bonus&&startHands<=v.handsPerRound?v.discardsPerRound:0};
  }
  function setPlayerLevel(s,n) {
    validPlayerLevel(n);const changed=s.progressionEnabled!==true||s.playerLevel!==n;
    const auth=interestActions.get(s),confirmedLevelChange=changed&&auth?.action==='cashout'&&n===auth.level&&!!auth.before&&auth.before.playerLevel===s.playerLevel&&auth.before.progressionEnabled===s.progressionEnabled;
    if(s.progressionEnabled!==true)enableProgression(s,n);
    rememberLegacyBossStart(s);s.playerLevel=n;if(Foods){Foods.ensure(s);if(s.phase==='shop')Foods.enterShop(s);}refresh(s);applyMetaBossBonus(s);refreshPendingInterest(s,changed?'level':null,confirmedLevelChange);refreshPendingRoundBonus(s,changed);
    if(s.phase==='play'){
      if(s.blindIndex===2&&(s.bossId==='wall'||s.bossId==='violet_vessel'))s.target=blindInfo(s).target;
      if(!activeBoss(s,'cerulean_bell'))s.forcedCardId=null;
      else if(!s.hand.some(function(c){return c.id===s.forcedCardId;}))s.forcedCardId=s.hand.length?s.hand[0].id:null;
      if(has(s,'chicot')){s.cards.forEach(function(c){c.faceDown=false;});s.jokers.forEach(function(j){j.disabled=false;});}
      applyDebuffs(s);
    }
    refreshPrices(s);
  }
  function refreshPotionMetadata(s,previousInterestDivisor,ledgerChanged) {
    refresh(s);refreshPrices(s);
    // Only a real 5↔3 potion transition reprices the pending bill. Neutral clock
    // sync must not award retroactive interest on unrelated market bank changes.
    if(previousInterestDivisor!==potionEffects(s).interestDivisor)refreshPendingInterest(s,ledgerChanged?'potion-ledger':'clock');
    if(s.phase!=='play')return;
    if(s.blindIndex===2&&(s.bossId==='wall'||s.bossId==='violet_vessel'))s.target=blindInfo(s).target;
    // Administrative expiry/restoration never draws, selects randomly, replays
    // start penalties, re-conceals cards, heals HP, or pays Level 19 batches.
    if(!activeBoss(s,'cerulean_bell'))s.forcedCardId=null;
    else if(!s.hand.some(function(c){return c.id===s.forcedCardId;}))s.forcedCardId=s.hand.length?s.hand[0].id:null;
    applyDebuffs(s);
  }
  function setPotionState(...args){const run=args[0],has=!!(run._potionProfile&&Object.prototype.hasOwnProperty.call(run._potionProfile,'yanmaAnorith')),state=has?JSON.parse(JSON.stringify(run._potionProfile.yanmaAnorith)):null,result=setPotionStateBase.apply(this,args);if(has&&run._potionProfile)run._potionProfile.yanmaAnorith=state;return result;}
  function setPotionStateBase(s,state,now) {
    check(Potions,'Load the potion model before the engine.');
    check(potionEligible(s)||Object.prototype.hasOwnProperty.call(s,'potions'),'Reach player level 12 to use potions.');
    var incoming=Potions.normalize(state),previousInterestDivisor=potionEffects(s).interestDivisor,priorPotionRevision=s.potions?.revision;Potions.effectsAt(incoming,now);
    s.potions=s.potions?Potions.recover(s.potions,incoming):incoming;s.potionNow=now;
    refreshPotionMetadata(s,previousInterestDivisor,priorPotionRevision!==s.potions.revision);
  }
  function drinkPotion(s,inventoryUid,now,options) {
    phase(s,['select','play','shop','pack','cashout','won','lost']);
    check(Potions,'Load the potion model before the engine.');
    check(potionEligible(s)||Object.prototype.hasOwnProperty.call(s,'potions'),'Reach player level 12 to use potions.');
    var previousInterestDivisor=potionEffects(s).interestDivisor,result=Potions.drink(s.potions,inventoryUid,now,options);
    s.potions=result.state;s.potionNow=now;refreshPotionMetadata(s,previousInterestDivisor,true);
    if(s.phase==='play'&&Potions.hasEffect(result.effect,'turtle'))draw(s,Math.max(0,s.handSize-s.hand.length),s.roundHands>0);
    note(s,'Drank '+Potions.CATALOG.find(function(p){return p.id===result.effect.potionId;}).name+'.');
  }
  // Shared restoration, not a victory or player-reward spend. Only the recorded
  // start penalties are refunded; expired Perishable stickers stay expired.
  function disableBossAndRestore(s) {
    rememberLegacyBossStart(s);s.bossDisabled=true;
    if(s.deckId!=='yanma'&&s.bossId==='needle')s.hands+=s.metaBossStart.handPenalty;
    if(s.bossId==='water'&&!sealedDiscards(s))s.discards+=s.deckId==='yanma'?0:s.metaBossStart.discardPenalty;
    s.forcedCardId=null;s.jokers.concat(s.jokerReserve||[]).forEach(function(j){j.disabled=false;});
    s.cards.forEach(function(c){c.faceDown=false;});s.target=blindInfo(s).target;refresh(s);applyDebuffs(s);
    if(s.bossId==='manacle')draw(s,Math.max(0,s.handSize-s.hand.length),false);
    refreshPrices(s);
  }
  function disableBossOnce(s) {
    check(s.progressionEnabled===true&&s.playerLevel>=12,'Reach player level 12 to disable a Boss.');
    check(!s.metaBossDisableUsed,'The once-per-run Boss disable has already been used.');
    check(bossById[s.bossId]&&activeBoss(s,s.bossId),'Choose an active Boss Blind during play.');
    disableBossAndRestore(s);s.metaBossDisableUsed=true;note(s,'Disabled this Boss with the once-per-run player reward.');
  }
  function mothimAttack(s,index) {
    check(canMothimAttack(s,index),'Choose an active owned Mothim with HP during an active Boss Blind.');
    var j=s.jokers[index];j.hp=mothimHP(j)-1;disableBossAndRestore(s);
    note(s,'Mothim disabled '+bossById[s.bossId].name+': '+j.hp+' HP remaining.');
    // A true sale pays normal value and notifies Campfire. No destruction,
    // special cash shortcut, player-reward use, sell XP or free replacement.
    if(j.hp===0)sellJoker(s,s.jokers.findIndex(function(x){return x.uid===j.uid;}));
  }
  function queueBuffoonPack(s) {
    if(s.tagPackQueue===undefined)s.tagPackQueue=[];
    check(Array.isArray(s.tagPackQueue),'Invalid pending Tag pack queue.');
    s.tagPackQueue.push({packId:'mega_buffoon',tagId:'buffoon'});
  }
  var ORBITAL_LEVELS=3;
  // The hand an Orbital Tag levels. A pure function of the run seed and the
  // Blind the Tag belongs to: the preview the player reads and the level that
  // actually happens are the same call, and the run RNG stream is untouched.
  function orbitalTarget(s,ante,blindIndex) {
    var keys=availableHandKeys(s).slice().sort();if(!keys.length)return null;
    var a=ante===undefined?s.ante:ante,b=blindIndex===undefined?s.blindIndex:blindIndex,basis=String(s.seed||'')+'|'+a+'|'+b,h=2166136261;
    for(var i=0;i<basis.length;i++){h^=basis.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
    return keys[h%keys.length];
  }
  function grantTag(s,id,noDouble,immediatePack) {var copies=1;if(id!=='double'&&!noDouble&&s.doubleTags){copies+=s.doubleTags;s.doubleTags=0;}for(var x=0;x<copies;x++){
    if(id==='double'){s.doubleTags++;continue;}if(id==='handy')addMoney(s,s.stats.handsPlayed);else if(id==='garbage')addMoney(s,s.unusedDiscards||0);else if(id==='speed')addMoney(s,5*s.skips);else if(id==='economy'){if(kartLive(s))addRaceCoins(s,s.kart.coins);else addMoney(s,Math.min(40,Math.max(0,s.money)));}
    else if(id==='orbital'){var ot=orbitalTarget(s);if(ot){level(s,ot,ORBITAL_LEVELS);note(s,'Orbital Tag · '+HANDS[ot][0]+' +'+ORBITAL_LEVELS+' Lvls');}}else if(id==='boss')s.bossId=pickBoss(s);else if(id==='top_up'){for(var i=0;i<2;i++){refresh(s);if(s.jokers.length<s.jokerSlots)addJoker(s,randomJoker(s,'common').id);}}
    else if(id==='buffoon'&&immediatePack)queueBuffoonPack(s);
    else if(id==='rune'){var runeAdded=0;for(var ri=0;ri<2;ri++)if(addConsumable(s,randomConsumable(s,'rune').id))runeAdded++;if(runeAdded)note(s,'Rune Tag: created '+runeAdded+' Rune(s).');}
    else if(id==='fusion'){if(s.jokers.length<s.jokerSlots){var fusionTagId=pick(s,FUSED_IDS);addJoker(s,fusionTagId);note(s,'Fusion Tag: created '+jokerById[fusionTagId].name+'.');}}
    else if(id==='prism'){s.tagShopPrism=true;note(s,'Prism Tag: next generated shop Joker is free and Prism.');}
    else if(id==='ghost'){s.tagShopGhost=true;note(s,'Ghost Tag: next generated shop Joker is free and Ghost.');}
    else s.tags.push({id:id,uid:uid(s,'t')});note(s,'Gained '+tagById[id].name+'.');}}
  function skipBlind(s) {
    phase(s,['select']);check(Number.isInteger(s.blindIndex)&&s.blindIndex>=0&&s.blindIndex<2,'Only Small and Big Blinds can be skipped.');
    var id=s.blindTags[s.blindIndex];s.skips++;progressEvent(s,'blind-skip',5,{ante:s.ante,blindIndex:s.blindIndex});
    grantTag(s,id,false,true);nextBlind(s);
    if(id==='buffoon')openNextTagPack(s,'select');
  }
  function suppliesAllSuits(s,cards) {function match(i,used){if(i===4)return true;for(var k=0;k<cards.length;k++)if(!cards[k].debuffed&&used.indexOf(k)<0&&suit(cards[k],SUITS[i],s)&&match(i+1,used.concat(k)))return true;return false;}return match(0,[]);}
  // An affected hand pays each active Matador once, at its normal scoring turn.
  // Blocked hands bypass normal scoring and use the same idempotent hook.
  // Vanilla excludes The Hook/The Tooth and debuffed non-scoring kickers.
  function payMatador(s,r,b,lines) {if(!r.bossTriggered||r.matadorPaid[b.source.uid])return;r.matadorPaid[b.source.uid]=true;addMoney(s,8);lines.push(abilityLabel(b)+': +$8');}
  function foodView(s,cards,scored,held,r,legal) {var limits=summary(s);return {cards:cards,scored:scored,held:held,type:r.key,k:s.roundHands,h:s.hands,d:s.discards,v:s.roundDiscards,bank:raceCash(s),score:s.score,target:s.target,handCount:cards.length+held.length,handSize:s.handSize,activeJokers:s.jokers.filter(isJokerActive).length,freeJokers:Math.max(0,limits.jokerSlots-s.jokers.length),consumables:s.consumables.length,freeConsumables:Math.max(0,limits.consumableSlots-s.consumables.length),activeBoss:activeBoss(s,s.bossId),legal:legal};}
  function foodRefund(s,r) {var applied={hands:0,discards:0};if(s.deckId==='yanma')return applied;if(r.hands&&!activeBoss(s,'needle')){s.hands+=r.hands;applied.hands=r.hands;}if(r.discards&&!activeBoss(s,'water')&&!has(s,'burglar')&&summary(s).discardsPerRound>0){s.discards+=r.discards;applied.discards=r.discards;}return applied;}
  // One assigned Boss may enter these hooks. Draw eligibility is not activation
  // eligibility: a selected Boss remains active after a level change/reload.
  function levelTwentyBaseLoss(id,s,cards,held,r,chips) {
    switch(id){
      case 'sailmaker':return [cards.length===1&&held.length>=4?Math.ceil(chips/5):0,0];
      case 'abacus_rail':var ranks=cards.filter(function(c){return c.enhancement!=='stone';});return [0,ranks.length>=2&&ranks.every(function(c){return c.rank%2===ranks[0].rank%2;})?2:0];
      case 'spent_prism':return [s.roundDiscards>0&&s.discards===0?Math.floor(chips/5):0,0];
      case 'signal_knot':var common=Math.max.apply(null,SUITS.map(function(which){return held.filter(function(c){return c.enhancement!=='stone'&&c.suit===which;}).length;}));return [0,Math.min(3,Math.max(0,common-2))];
      case 'folded_fan':return [cards.some(function(c){return c.enhancement!=='stone'&&c.rank===14;})&&cards.some(function(c){return c.enhancement!=='stone'&&c.rank<=3;})?12:0,0];
      case 'ledger_fold':{
        if(r.key!=='full_house'&&r.key!=='flush_house')return null;
        var counts=Array(15).fill(0);r.indices.forEach(function(i){var c=cards[i];if(c.enhancement!=='stone')counts[c.rank]++;});
        var triple=counts.indexOf(3),pair=counts.indexOf(2);return [0,triple>=2&&pair>triple?2:0];
      }
      case 'seven_spokes':return [Math.min(21,7*held.filter(function(c){return c.enhancement!=='stone'&&c.rank===7;}).length),0];
    }
    return null;
  }
  function levelTwentyFinalLoss(id,s,cards,scored,total,opening) {
    switch(id){
      case 'tally_ribbon':return cards.length>=3&&scored.length===1?Math.floor(total/6):0;
      case 'copper_inlay':return scored.some(function(c){return c.enhancement==='stone';})&&scored.some(function(c){return c.enhancement!=='stone';})?Math.floor(total*.15):0;
      case 'palette_loom':return SUITS.every(function(which){return cards.some(function(c){return c.enhancement!=='stone'&&c.suit===which;});})?Math.floor(total*.15):0;
      case 'fringe_meter':return s.target>0&&total/2>=s.target?Math.floor((total-s.target)/10):0;
      case 'lantern_switch':return scored.length&&!scored.some(function(c){return c.enhancement!=='stone'&&c.rank>=2&&c.rank<=10;})?Math.floor(total*.12):0;
      case 'pocket_wind':return opening?Math.floor(total*.15):0;
      case 'packing_gauge':return opening?Math.floor(total/10):0;
      case 'lace_turn':var ranks=scored.filter(function(c){return c.enhancement!=='stone';});return ranks.length>=2&&ranks.reduce(function(n,c){return n+c.rank;},0)===21?Math.floor(total*.18):0;
    }
    return 0;
  }
  function scoreHand(s,cards,r,bindings,frenzyContext,batteryChips,modifierCap,emeraldCards,thornVictims,vibrava) {
    // These are physical Play effects, not copyable or repeatable scoring hooks.
    var liveAcquisitions=!practiceRuns.has(s)&&!isTutorialRun(s),emerald=liveAcquisitions&&has(s,'emerald_joker'),paper=liveAcquisitions&&has(s,'business_documents');
    var scoringTriggers=0,scoringCards=[],actualLevel=frenzyContext?frenzyContext.actualLevel:undefined,permanent=permanentCrit(s,actualLevel);
    var superChance=superCritBase(s),binary=has(s,'binary_joker')?binaryPattern(cards):null;
    var eel=has(s,'eelecktrik_joker'),zapChance=eel?(inOcean(s)?.4:physicalJoker(s,'splash')?.4:.2):0;
    var electricActive=!!s.chargeFrenzy&&(!frenzyContext||Frenzy.chargeRemaining(s.chargeFrenzy,frenzyContext.now)>0),charge= s.charge?.milli||0,chargeTrigger=null;
    var bullseyeKing=cards.length===5&&cards.every(function(c,i){return c.rank===(i===2?13:10)&&c.enhancement!=='stone';})?cards[2]:null;
    var lines=[],critEvents=[],critTotals=null,chips,mult,potion=potionEffects(s),scored=r.indices.map(function(i){return cards[i];}),held=s.hand.filter(function(c){return cards.indexOf(c)<0;}),firstFace;
    function yQ(n){if(yanmaScope&&yanmaScope.s===s){n=yanmaQuant(s,yanmaScope.j,yanmaScope.event+(yanmaScope.index++),n);}return n;}function C(n,label){n=yQ(n);chips=finite(chips+n);if(n)lines.push(label+' +'+n+' Chips');}function M(n,label){n=yQ(n);mult=finite(mult+n);if(n)lines.push(label+' +'+n+' Mult');}function X(n,label){n=yQ(n);mult=finite(mult*n);if(n!==1)lines.push(label+' X'+Number(n.toFixed(4))+' Mult');}
    function addCritTotal(cardId,lineIndex,factor){
      var group=critTotals.find(function(g){return g.cardId===cardId;});
      if(group)group.totalCount++;else{group={cardId:cardId,firstLine:lineIndex,totalCount:1};critTotals.push(group);}
      if(factor===6)group.factor=6;
    }
    function CRIT(card,label,factor){var lineIndex=lines.length;X(factor||2,label);if(critEvents.length<512){var e={cardId:card.id,lineIndex:lineIndex};if(factor===6)e.factor=6;critEvents.push(e);}else{if(!critTotals){critTotals=[];critEvents.forEach(function(event){addCritTotal(event.cardId,event.lineIndex,event.factor);});}addCritTotal(card.id,lineIndex,factor);}}
    scored=sagaScoringCards(s,cards,r);
    var roundBoss=activeBoss(s,s.bossId)?s.bossId:null;
    var newBoss=roundBoss&&bossById[roundBoss].unlockPlayerLevel===20?roundBoss:null;
    var opening=newBoss==='pocket_wind'&&s.hands===0&&s.discards>0||newBoss==='packing_gauge'&&cards.length>=5&&s.jokers.length>=5||newBoss==='ink_ruler'&&cards.length>=5&&s.drawPile.length>=20;
    var actualScoring=null,gearIndex=0;
    var firstLive=roundBoss==='frostline'?scored.find(function(c){return !c.debuffed;}):null;
    function bossScore(event,message){
      recordBossEffect(s,roundBoss,event);lines.push(bossById[roundBoss].name+': '+message);
    }
    // Bug Bosses use the ordinary activeBoss hook, so they keep their own line.
    function bugScore(id,event,message){
      recordBossEffect(s,id,event);lines.push(bossById[id].name+': '+message);
    }
    // Boss effects precede on-play upgrades. One physical-order pass is crucial:
    // Vampire before DNA removes copied enhancement; DNA before Vampire retains it.
    if(activeBoss(s,'arm')&&s.deckId!=='yanma'){if(s.levels[r.key]>1){r.bossTriggered=true;recordBossEffect(s,'arm','hand-level-loss');}level(s,r.key,-1);}
    eachAbility(s,bindings,'onPlay',function(j,b){switch(j.id){
      case 'space_joker':if(favorableChance(s,4)){level(s,r.key,1);lines.push(abilityLabel(b)+': level up');}break;
      case 'dolphin':if(favorableChance(s,5)){level(s,r.key,1);lines.push(abilityLabel(b)+': level up');}break;
      case 'sidestepper':if(r.contains.two_pair&&j.counter<SAGA_STEP_MAX)j.counter++;break;
      case 'ride_the_bus':j.counter=scored.some(function(c){return face(s,c);})?0:j.counter+1;break;
      case 'dragonfly':if(r.contains.flush)j.counter+=2;break;
      case 'runner':if(r.contains.straight)j.counter+=15;break;case 'green_joker':j.counter++;break;
      case 'double_green_joker':j.counter+=2;break;
      case 'square_joker':if(cards.length===4)j.counter+=4;break;case 'spare_trousers':if(r.contains.two_pair)j.counter+=2;break;
      // Preserve the established native clock policy: forbidden/debuffed hands
      // do not tick Loyalty. Copies read this real counter, never tick it.
      case 'loyalty_card':j.counter++;break;case 'obelisk':j.counter=r.previousCount>=r.previousMax?1:j.counter+0.2;break;
      case 'dna':if(s.roundHands===1&&cards.length===1)addCard(s,copyCard(s,cards[0]),'hand');break;
      case 'sixth_sense':if(s.roundHands===1&&cards.length===1&&cards[0].rank===6){destroyCards(s,cards);scored=[];addConsumable(s,randomConsumable(s,'spectral').id);}break;
      // Preserve pre-scoring Vagabond generation/slot competition; scoring-time
      // money cannot cancel eligibility. To Do List ordering remains physical.
      case 'vagabond':if(raceCash(s)<=4)addConsumable(s,randomConsumable(s,'tarot').id);break;
      case 'to_do_list':if(j.targetHand===r.key)addMoney(s,4);break;
      case 'midas_mask':scored.forEach(function(c){if(!c.debuffed&&face(s,c)&&canSetNativeCardModifier(c,'enhancement',modifierCap))c.enhancement='gold';});break;
      case 'vampire':scored.forEach(function(c){if(c.debuffed)return;if(c.enhancement){c.enhancement=null;j.counter+=0.1;}if(c.paper){delete c.paper;j.counter+=0.1;}});break;
    }});
    const combo=wigglerCombo(s,cards),extraPass=combo?[]:null,ordinals=combo?[]:null,levelOn=cardLevelsActive(s);
    const penguins=count(s,'penguin'),pokeys=count(s,'pokey'),cata=has(s,'cataquack')?[]:null;
    const physical=(pokeys||cata||cards.some(c=>c.sagaThorn))?s.hand.filter(c=>cards.includes(c)):cards;
    var h=HANDS[r.key],realLv=s.levels[r.key]-1,levelPenalty=activeBoss(s,'planthopper')&&s.deckId!=='yanma'?4:0,lv=Math.max(0,realLv-levelPenalty);
    if(levelPenalty&&realLv>0){r.bossTriggered=true;bugScore('planthopper','hand-level-penalty','played hand counts 4 levels lower');}
    chips=h[1]+lv*h[3];mult=h[2]+lv*h[4];if(activeBoss(s,'flint')){chips=Math.max(1,Math.ceil(chips/2));mult=Math.max(1,Math.ceil(mult/2));r.bossTriggered=true;recordBossEffect(s,'flint','base-score-halved');}lines.unshift(r.name+' level '+s.levels[r.key]+': '+chips+' Chips × '+mult+' Mult');
    var baseChipLoss=0,baseMultLoss=0;
    if(roundBoss==='velvet_rope'&&s.roundHands===1)baseChipLoss=Math.ceil(chips/4);
    if(roundBoss==='dead_meter'&&s.roundDiscards===0)baseMultLoss=2;
    if(roundBoss==='counterweight')baseMultLoss=Math.min(6,2*(cards.length-scored.length));
    if(roundBoss==='conductor'&&r.key==='pair'&&r.indices.length===2&&cards[r.indices[0]].suit!==cards[r.indices[1]].suit)baseChipLoss=15;
    if(roundBoss==='usher'&&r.key==='high'){
      var rank=cards.reduce(function(n,c){return c.enhancement==='stone'?n:Math.max(n,c.rank);},0);
      if(rank)baseChipLoss=Math.min(20,5*held.filter(function(c){return c.enhancement!=='stone'&&c.rank>rank;}).length);
    }
    var extraLoss=newBoss&&levelTwentyBaseLoss(newBoss,s,cards,held,r,chips);if(extraLoss){baseChipLoss=extraLoss[0];baseMultLoss=extraLoss[1];}
    baseChipLoss=Math.min(baseChipLoss,Math.max(0,chips-1));baseMultLoss=Math.min(baseMultLoss,Math.max(0,mult-1));
    if(baseChipLoss){chips-=baseChipLoss;bossScore('base-chip-loss','−'+baseChipLoss+' base Chips');}
    if(baseMultLoss){mult-=baseMultLoss;bossScore('base-mult-loss','−'+baseMultLoss+' base Mult');}
    var pairs=complementaryPairs(s,scored);if(pairs)mult=finite(mult*Math.pow(1.5,pairs));
    firstFace=scored.find(function(c){return !c.debuffed&&face(s,c);});
    // Use the SAME post-Midas/Vampire effective-suit predicate as +3 Club Mult.
    var firstClub=scored.find(function(c){return !c.debuffed&&suit(c,'C',s);}),firstHeart=scored.find(function(c){return !c.debuffed&&suit(c,'H',s);}),firstDiamond=scored.find(function(c){return !c.debuffed&&suit(c,'D',s);}),firstSpade=scored.find(function(c){return !c.debuffed&&suit(c,'S',s);});
    if(newBoss)actualScoring=scored.filter(function(c){return !c.debuffed;});
    var spittleLimit=activeBoss(s,'spittlebug')?2:Infinity;
    scored.forEach(function(c,scoredIndex){if(c.debuffed){if(activeBoss(s,s.bossId)&&['club','goad','window','head','plant','pillar','earwig','verdant_leaf'].indexOf(s.bossId)>=0)r.bossTriggered=true;lines.push(describeCard(c).split('\n')[0]+': debuffed');return;}
      if(scoredIndex>=spittleLimit){r.bossTriggered=true;if(scoredIndex===spittleLimit)bugScore('spittlebug','scoring-card-limit','only the first 2 scoring cards count');lines.push(describeCard(c).split('\n')[0]+': not counted');return;}
      if(!practiceRuns.has(s))bindings.order.forEach(function(j){
        var meta=suitEvolution(j);if(!meta||!isJokerActive(j)||s.jokers.indexOf(j)<0||!suit(c,meta.suit,s))return;
        var n=evolutionInfo(j)[meta.key];if(n>=50)return;
        j.evolution={version:1};j.evolution[meta.key]=n+1;
        if(n===49)lines.push(meta.name+' EVOLVED · 50/50 '+meta.suitName+'! '+meta.effect+' from NEXT hand.');
      });
       if(c.enhancement!=='stone'&&c.rank===6)stageAIncrement(s,'scoredSixes');
       if(cata)cata.push(c);
       if(penguins){
         const ice=c.sagaIce?.stage||0;
         if(ice<3&&(ice||canAddCardModifier(c,modifierCap)))for(let i=0;i<penguins;i++)if(favorableChance(s,5-ice)){
           c.sagaIce={version:1,stage:ice+1};lines.push('Penguin: '+['Ice','Packed Ice','Frozen'][ice]);break;
         }
       }
       if(pokeys&&!c.sagaThorn&&canAddCardModifier(c,modifierCap)&&favorableChance(s,4)){c.sagaThorn={version:1};lines.push('Pokey: became Thorny');}
       if(c.sagaThorn){
         const index=physical.indexOf(c);
         if(index>0)thornVictims.add(physical[index-1]);if(index>=0&&index+1<physical.length)thornVictims.add(physical[index+1]);
       }
       var layers=c.emeraldLayers||0;
      // A guaranteed second layer refers to the same physical card's admitted
      // stack. Check room before drawing, once, then score the result normally.
      if(emerald&&layers<3&&canAddCardModifier(c,modifierCap)&&(layers===1||random(s)<1/50)){
        c.emeraldLayers=++layers;lines.push('Emerald Joker: gained Emerald layer '+layers+'/3');
      }
      if(paper&&!c.paper&&canAddCardModifier(c,modifierCap)&&random(s)<1/2){c.paper=true;lines.push('Business Documents: gained Paper');}
      if(layers)emeraldCards.push(c);
      var gears=newBoss==='plume_gears'&&++gearIndex>=3,cardCrit=false,redSeal=c.seal==='red'&&!activeBoss(s,'thrips'),triggers=1+(redSeal?1:0)+(c.enhancement==='echo'?1+(owned(s,'echo_chamber')?1:0):0)+(c.edition==='prism'?1:0);
      if(c.seal==='red'&&!redSeal){r.bossTriggered=true;bugScore('thrips','red-seal-off','Red Seal does not retrigger');}
      // Queue additive repeats once, never recursively re-run the providers.
      eachAbility(s,bindings,'playedRetrigger',function(j,b){
        if(j.id==='gluttonous_joker'&&c===firstClub&&bindings.evolved.indexOf(b.source.uid)>=0){triggers++;lines.push(abilityLabel(b)+' Evolved: first scoring Club retriggers once');}
        if(j.id==='hack'&&c.rank>=2&&c.rank<=5&&c.enhancement!=='stone'||j.id==='sock_and_buskin'&&face(s,c)||(j.id==='seltzer'||j.id==='high_quality_water')&&j.counter>0||j.id==='dusk'&&lastHandEffect(s))triggers++;
        if(j.id==='hanging_chad'&&scoredIndex===0)triggers+=2;
        if(j.id==='echo_joker'&&scoredIndex===0)triggers++;
      });
      // Vibrava: one own roll per scoring card, so its repeat can never chain.
      var beforeVibrava=triggers;if(vibrava&&vibrava.model.hits(vibrava.level,s.seed,s.stats.handsPlayed,c.id,scoredIndex))triggers++;
      if(roundBoss==='fusebox'&&triggers>2){triggers=2;bossScore('trigger-limit','limited this card to 2 scoring triggers');}
      // Only this physical scoring loop charges Frenzy. Keep at most one row
      // per selected/scoring card, not an unbounded per-retrigger receipt list.
      var scoringRow=frenzyContext||eel||practiceRuns.has(s)?{cardId:c.id,firstTrigger:scoringTriggers+1,triggers:0}:null;if(scoringRow)scoringCards.push(scoringRow);
       function trigger(t){
        if(vibrava&&t)vibrava.retriggers++;
        if(scoringRow){check(scoringTriggers<Number.MAX_SAFE_INTEGER,'Physical scoring-trigger count is exhausted.');scoringTriggers++;scoringRow.triggers++;}
        var label=(RANK_NAMES[c.rank]||c.rank)+' '+SUIT_NAMES[c.suit]+(levelOn&&c.cardLevel?' Lv'+c.cardLevel:'')+(t?' retrigger':'');var baseChips=c.enhancement==='stone'?(newBoss==='quartz_sieve'?40:50):rankChips(c);if(c.enhancement==='stone'&&newBoss==='quartz_sieve')bossScore('stone-chip-loss','Stone starts at 40 base Chips');
        if(eel){
          if(!c.zapped&&random(s)<zapChance){c.zapped=true;lines.push('Eelecktrik Joker: '+label+' Zapped');}
          if(c.zapped){baseChips/=2;if(!electricActive)charge=Math.min(CHARGE_CAP,charge+baseChips*CHARGE_SCALE);}
          if(!electricActive&&charge===CHARGE_CAP&&chargeTrigger===null)chargeTrigger=scoringTriggers;
        }
        if(levelOn)baseChips=cardScale(c,baseChips);
        if(c===firstLive&&t===0){bossScore('card-chip-loss','−'+baseChips+' base Chips from '+label);baseChips=0;}
        if(activeBoss(s,'blind_spot')&&scoredIndex===0&&t===0){var halved=Math.max(1,Math.floor(baseChips/2));if(halved!==baseChips)bossScore('blind-spot','first scoring card base Chips halved');baseChips=halved;}
         if(gears&&baseChips>1){var gearLoss=Math.min(4,baseChips-1);baseChips-=gearLoss;bossScore('late-card-chip-loss','−'+gearLoss+' base Chips from '+label);}
           C(baseChips,label);
          if(c.sagaIce)C(levelOn?cardScale(c,[5,10,30][c.sagaIce.stage-1]):[5,10,30][c.sagaIce.stage-1],['Ice','Packed Ice','Frozen'][c.sagaIce.stage-1]);
         if(roundBoss==='carbon_plate'&&t>0&&c.bonusChips&&s.deckId!=='yanma')bossScore('permanent-chip-limit','no permanent bonus Chips on '+label);
         else C(levelOn?cardScale(c,c.bonusChips||0):c.bonusChips||0,'Permanent bonus');
        if(c.studyChips){if(roundBoss==='carbon_plate'&&t>0){if(!c.bonusChips)bossScore('permanent-chip-limit','no permanent bonus Chips on '+label);}else C(levelOn?cardScale(c,c.studyChips):c.studyChips,'Study');}
        if(c.studyTier)M(levelOn?cardScale(c,STUDY_TIER_MULT[c.studyTier]||0):STUDY_TIER_MULT[c.studyTier]||0,'Study '+STUDY_TIER_NAMES[c.studyTier]);
        if(c.enhancement==='bonus'){var bonusChips=newBoss==='ribbon_press'?18:30;if(newBoss==='ribbon_press')bossScore('bonus-chip-loss','Bonus gives +18 Chips');C(levelOn?cardScale(c,bonusChips):bonusChips,'Bonus');}
        if(c.enhancement==='chitin')C(levelOn?cardScale(c,40):40,'Chitin');
         if(c.enhancement==='mult'){var multCard=newBoss==='chalk_mill'?2:4;if(newBoss==='chalk_mill')bossScore('card-mult-loss','Mult card gives +2 Mult');M(levelOn?cardScale(c,multCard):multCard,'Mult card');}if(c.enhancement==='glass'){var glassMult=roundBoss==='faultline'?1.65:activeBoss(s,'brittle')?1.2:2;if(roundBoss==='faultline'&&mult>0)bossScore('glass-mult-loss','Glass gives ×1.65 Mult');if(activeBoss(s,'brittle'))bossScore('brittle-glass','Glass gives ×1.2 Mult');X(levelOn?cardScale(c,glassMult):glassMult,'Glass');}
        if(c.enhancement==='lucky'){var lucky=false;if(favorableChance(s,5)){var luckyMult=newBoss==='star_thimble'?15:20;if(newBoss==='star_thimble')bossScore('lucky-mult-loss','Lucky gives +15 Mult');M(levelOn?cardScale(c,luckyMult):luckyMult,'Lucky');lucky=true;}if(favorableChance(s,15)){var luckyPay=levelOn?Math.floor(cardScale(c,20)):20;addMoney(s,luckyPay);lines.push('Lucky: +$'+luckyPay);lucky=true;}if(lucky)s.jokers.forEach(function(j){if(j.id==='lucky_cat'&&isJokerActive(j))j.counter+=0.25;});}
        if(c.enhancement==='mosaic'){var distinct=SUITS.filter(function(su){return scored.some(function(x){return !x.debuffed&&suit(x,su,s);});}).length;if(distinct){C(levelOn?cardScale(c,8*distinct):8*distinct,'Mosaic');M(levelOn?cardScale(c,2*distinct):2*distinct,'Mosaic');}}
        if(c.enhancement==='cursed'){X(levelOn?cardScale(c,2.5):2.5,'Cursed');if(s.money>=1){addMoney(s,-1);lines.push('Cursed: −$1');}}
        if(c.seal==='silver'){C(levelOn?cardScale(c,15):15,'Silver Seal');M(levelOn?cardScale(c,1):1,'Silver Seal');}
        if(c.paper){var paperChips=newBoss==='mica_vault'?12:20;if(newBoss==='mica_vault')bossScore('paper-chip-loss','Paper gives +12 Chips');C(levelOn?cardScale(c,paperChips):paperChips,'Paper');mult=finite(mult-3);lines.push('Paper −3 Mult');}
        if(c.seal==='gold'){var goldPay=newBoss==='gold_gutter'?2:3;if(goldPay===2)bossScore('gold-seal-loss','Gold Seal pays $2');var goldScaled=levelOn?Math.floor(cardScale(c,goldPay)):goldPay;addMoney(s,goldScaled);lines.push('Gold Seal: +$'+goldScaled);}
        if(c.edition==='foil'){var foilChips=newBoss==='silver_rain'?35:50;if(newBoss==='silver_rain')bossScore('card-foil-loss','playing-card Foil gives +35 Chips');C(levelOn?cardScale(c,foilChips):foilChips,'Foil');}
         if(c.edition==='holo'){var holoMult=roundBoss==='milkglass'?4:10;if(roundBoss==='milkglass')bossScore('card-holo-loss','playing-card Holographic gives +4 Mult');M(levelOn?cardScale(c,holoMult):holoMult,'Holographic');}
        if(c.edition==='poly'){var polyMult=roundBoss==='dimmer'?1.2:1.5;if(roundBoss==='dimmer'&&mult>0)bossScore('card-poly-loss','playing-card Polychrome gives ×1.2 Mult');X(levelOn?cardScale(c,polyMult):polyMult,'Polychrome');}
        if(c.edition==='ghost'){C(levelOn?cardScale(c,40):40,'Ghost');M(levelOn?cardScale(c,5):5,'Ghost');}
        for(var layer=0;layer<layers;layer++)X(levelOn?cardScale(c,5):5,'Emerald');
        if(potion.cardMult)M(potion.cardMult,'Mult Potion');if(potion.cardChips)C(potion.cardChips,'Chips Potion');
         var critClockNow=critClockBoostActive();
         var baseCrit=critClockNow?0.1:permanent+potion.baseCritChance;if(baseCrit&&favorableChance(s,1/baseCrit,()=>critOdds(critClockNow?0.1:permanent,critClockNow?0:potion.baseCritChance))){cardCrit=true;CRIT(c,(critClockNow?'Critting like Crazy!!!':(permanent?(s.deckId==='critical'?'Critical Deck':(permanent===.02?'Level 53':'Level 32'))+(potion.baseCritChance?' + Potion':''):potion.gamingHP!==null?'Gaming Potion':'Critical Potion'))+' CRIT!');}
        eachAbility(s,bindings,'scored',function(j,b){var ranked=c.enhancement!=='stone',label=abilityLabel(b);
         if(BUG_PIP[j.id]&&ranked&&c.rank===BUG_PIP[j.id][0])C(BUG_PIP[j.id][1],label);
         switch(j.id){
          case 'greedy_joker':if(suit(c,'D',s)){M(PER_CARD_JOKER.greedy_joker.mult,label);if(t===0&&c===firstDiamond&&bindings.evolved.indexOf(b.source.uid)>=0){addMoney(s,2);lines.push(label+' Evolved: first scoring Diamond +$2 Bank');}}break;
          case 'lusty_joker':if(suit(c,'H',s)){M(PER_CARD_JOKER.lusty_joker.mult,label);if(t===0&&c===firstHeart&&bindings.evolved.indexOf(b.source.uid)>=0)X(1.5,label+' Evolved: first scoring Heart');}break;
          case 'wrathful_joker':if(suit(c,'S',s)){M(PER_CARD_JOKER.wrathful_joker.mult,label);if(t===0&&c===firstSpade&&bindings.evolved.indexOf(b.source.uid)>=0)C(30,label+' Evolved: first scoring Spade');}break;
          case 'gluttonous_joker':if(suit(c,'C',s))M(PER_CARD_JOKER.gluttonous_joker.mult,label);break;
           case 'eight_ball':if(ranked&&c.rank===8&&favorableChance(s,4))addConsumable(s,randomConsumable(s,'tarot').id);break;
          case 'fibonacci':if(ranked&&[14,2,3,5,8].indexOf(c.rank)>=0)M(PER_CARD_JOKER.fibonacci.mult,label);break;case 'scary_face':if(face(s,c))C(PER_CARD_JOKER.scary_face.chips,label);break;
          case 'even_steven':if(ranked&&[2,4,6,8,10].indexOf(c.rank)>=0)M(PER_CARD_JOKER.even_steven.mult,label);break;case 'odd_todd':if(ranked&&[14,3,5,7,9].indexOf(c.rank)>=0)C(PER_CARD_JOKER.odd_todd.chips,label);break;
           case 'scholar':if(ranked&&c.rank===14){C(PER_CARD_JOKER.scholar.chips,label);M(4,label);}break;case 'business_card':if(face(s,c)&&favorableChance(s,2))addMoney(s,2);break;
          case 'hiker':if(s.deckId!=='yanma'){c.bonusChips=(c.bonusChips||0)+5;lines.push(label+': card permanently gains +5 Chips');}break;case 'photograph':if(c===firstFace)X(PER_CARD_JOKER.photograph.xmult,label);break;
           case 'walkie_talkie':if(ranked&&(c.rank===10||c.rank===4)){C(10,label);M(4,label);}break;case 'smiley_face':if(face(s,c))M(PER_CARD_JOKER.smiley_face.mult,label);break;
           case 'snow_bee':if(ranked&&c.rank===6)M(PER_CARD_JOKER.snow_bee.mult,label);break;
           case 'golden_ticket':if(c.enhancement==='gold')addMoney(s,4);break;case 'rough_gem':if(suit(c,'D',s))addMoney(s,1);break;case 'bloodstone':if(suit(c,'H',s)&&favorableChance(s,2))X(1.5,label);break;
          case 'arrowhead':if(suit(c,'S',s))C(50,label);break;case 'onyx_agate':if(suit(c,'C',s))M(7,label);break;
          // Native banks observe actual triggers; copies only read the final bank.
          case 'wee_joker':if(ranked&&c.rank===2)j.counter+=8;break;
          case 'krillistic':if(ranked&&(c.rank===10||c.rank===3))j.counter+=10;break;
          case 'venipede_joker':if(ranked&&c.rank===5)j.counter+=2;break;
          case 'mantis':if(ranked&&c.rank===6)j.counter+=6;break;
          case 'triboulet':if(ranked&&(c.rank===12||c.rank===13))X(2,label);break;
          case 'ancient_joker':if(suit(c,j.targetSuit,s))X(1.5,label);break;
          case 'the_idol':if(ranked&&c.rank===j.targetRank&&suit(c,j.targetSuit,s))X(2,label);break;
           // One seeded attempt per real card trigger/emitter, including copies.
           // This is not a held, on-play, independent or preview event.
            case 'dolphin':C(10,label);break;
             case 'stingby':var stock=honeyStock(j);if(stock<SAGA_HONEY_MAX&&favorableChance(s,10)){
               const batch=j.sagaHoney?.batch??s.nextId;if(!stock){check(interestNat(batch,Number.MAX_SAFE_INTEGER-1),'Honey batch counter is exhausted.');s.nextId++;}
               j.sagaHoney={version:1,units:stock+1,batch};lines.push(label+': +1 Honey');
             }break;
            case 'critical_joker':if(favorableChance(s,critClockBoostActive()?10:25)){cardCrit=true;CRIT(c,label+' CRIT!');}break;
           case 'bullseye':if(c===bullseyeKing)M(3,label+' (King '+c.id+')');break;
          case 'yanma':if(ranked&&(c.rank===3||c.rank===6)){
            var yanmaName=(j.yanmaEvo||0)>=36?'Yanmega':label;
            if(favorableChance(s,2)){C((j.yanmaEvo||0)>=36?24:12,yanmaName);M((j.yanmaEvo||0)>=36?12:6,yanmaName);}
            else{C((j.yanmaEvo||0)>=36?12:6,yanmaName);M((j.yanmaEvo||0)>=36?6:3,yanmaName);}
            if((j.yanmaEvo||0)<36){j.yanmaEvo=(j.yanmaEvo||0)+1;if(j.yanmaEvo===36)lines.push(label+' evolved into Yanmega!');}
          }break;
          case 'odd_apple':if(ranked&&c.rank===7){C(25,label);M(1,label);}break;
          case 'lucky_clover':if(ranked&&(c.rank===4||c.rank===9)&&favorableChance(s,3))M(15,label);break;
          case 'glass_wing':if(suit(c,'S',s)){C(40,label);M(3,label);}break;
          case 'amber_weevil':if(ranked&&(c.rank===3||c.rank===6))M(2,label);break;
          case 'honey_pot':if(c.enhancement==='chitin'){addMoney(s,1);lines.push(label+': +$1');}break;
          case 'silk_spinner':if(ranked&&[14,2,5].indexOf(c.rank)>=0)C(20,label);break;
          case 'earwig':if(face(s,c)){C(15,label);M(2,label);}break;
          case 'ember_cricket':if(c.seal==='red'){C(30,label);M(2,label);}break;
          case 'copper_moth':if(c.enhancement==='gold'){C(25,label);M(1,label);}break;
          case 'granite_hopper':if(c.enhancement==='stone')C(40,label);break;
          case 'velvet_ant':if(ranked&&c.rank===12){C(15,label);M(2,label);}break;
          case 'saffron_spider':if(suit(c,'H',s)){C(10,label);M(2,label);}break;
          case 'cinder_beetle':if(ranked&&c.rank===9){C(20,label);M(2,label);}break;
          case 'frost_hornet':if(ranked&&c.rank===10){C(20,label);M(1,label);}break;
          case 'silk_six':if(ranked&&c.rank===6)M(2,label);break;
          case 'copper_kettle':if(ranked&&c.rank===5){C(15,label);M(2,label);}break;
          case 'dusk_mask':if(face(s,c)&&favorableChance(s,4))M(20,label);break;
          case 'chalk_line':if(!c.enhancement)C(10,label);break;
          case 'mirror_shard':if(suit(c,'D',s)){C(12,label);M(1,label);}break;
          case 'silk_needle':if(ranked&&c.rank===8){C(18,label);M(2,label);}break;
          case 'jack_dice':if(ranked&&c.rank===11){C(25,label);M(1,label);}break;
          case 'octo_joker':if(ranked&&c.rank===8)C(8,label);break;
        }});
        yanmaNativeEngine.trigger(s,c,suit(c,'C',s),practiceRuns.has(s));
       }
       if(vibrava&&triggers>beforeVibrava){vibrava.own++;lines.push('Vibrava: retriggers '+describeCard(c).split('\n')[0]);}
       for(var t=0;t<triggers;t++)trigger(t);
       if(scoringRow&&ordinals)ordinals.push({...scoringRow});
       if(extraPass&&!(roundBoss==='fusebox'&&triggers>=2))extraPass.push(function(){
         if(scoringRow)ordinals.push({cardId:c.id,firstTrigger:scoringTriggers+1,triggers:1});trigger(triggers);
       });
        if(superChance&&!cardCrit&&favorableChance(s,1/superChance,()=>superCritFraction(s)))CRIT(c,'Super-Critical Joker SUPER CRIT!',6);
     });
     if(combo){lines.push('Wiggler combo: one extra pass over original scorers');extraPass.forEach(f=>f());}
     if(cata?.length===3){
       cata.sort((a,b)=>physical.indexOf(a)-physical.indexOf(b));
       if(cata.every((c,i)=>c.enhancement===['lucky','gold','mult'][i]))for(const j of s.jokers)if(j.id==='cataquack'&&isJokerActive(j)&&j.counter<SAGA_STEP_MAX){j.counter++;lines.push('Cataquack: +5 permanent Mult');}
     }
    if(levelOn)scored.forEach(function(c,scoredIndex){
      if(c.debuffed||scoredIndex>=spittleLimit)return;
      var lv=c.cardLevel||0;if(lv>=CARD_LEVEL_MAX)return;
      var xp=(c.cardXp||0)+1,need=cardLevelXpReq(lv+1),rose=false;
      if(xp>=need){lv++;xp=0;rose=true;}
      c.cardLevel=lv;c.cardXp=lv>=CARD_LEVEL_MAX?0:xp;
      if(rose)lines.push(describeCard(c).split('\n')[0]+' reached Lv'+lv+'.');
    });
    var lowestHeld=held.filter(function(c){return c.enhancement!=='stone';}).reduce(function(low,c){return !low||c.rank<=low.rank?c:low;},null);
    var aphidOff=activeBoss(s,'aphid');if(aphidOff&&held.length){r.bossTriggered=true;bugScore('aphid','held-effects-off','held cards have no effect');}
    held.forEach(function(c){if(aphidOff||c.debuffed)return;var repeats=(c.seal==='red'&&!activeBoss(s,'thrips')?1:0)+abilityCount(s,bindings,'heldRetrigger','mime'),eligible=false;
      for(var t=0;t===0||eligible&&t<=repeats;t++){
        // A held repeat queue exists only if an initial effect actually fired.
        // Failed Parking rolls alone do not unlock Red Seal / Mime reroll attempts.
         if(c.enhancement==='steel'){var steelMult=roundBoss==='cold_seat'?1.25:1.5;if(roundBoss==='cold_seat'&&mult>0)bossScore('steel-mult-loss','Held Steel gives ×1.25 Mult');X(levelOn?cardScale(c,steelMult):steelMult,'Held Steel');eligible=true;}
         if(c.enhancement==='chitin'){M(levelOn?cardScale(c,1):1,'Held Chitin');eligible=true;}
         if(c.sagaIce?.stage===3){X(levelOn?cardScale(c,1.10):1.10,'Held Frozen');eligible=true;}
        eachAbility(s,bindings,'held',function(j,b){var label=abilityLabel(b);
          if(j.id==='raised_fist'&&c===lowestHeld){M(2*rankChips(c),label);eligible=true;}
          if(j.id==='baron'&&c.enhancement!=='stone'&&c.rank===13){X(PER_CARD_JOKER.baron.xmult,label);eligible=true;}
          if(j.id==='shoot_the_moon'&&c.enhancement!=='stone'&&c.rank===12){M(13,label);eligible=true;}
           if(j.id==='reserved_parking'&&face(s,c)&&favorableChance(s,2)){addMoney(s,1);eligible=true;}
          if(j.id==='stag_beetle'&&c.enhancement==='steel'){C(30,label);M(2,label);eligible=true;}
          if(j.id==='brass_tack'){C(6,label);eligible=true;}
        });
      }
    });
    var conds={jolly_joker:['pair',8],zany_joker:['three',12],mad_joker:['two_pair',10],crazy_joker:['straight',12],droll_joker:['flush',10]},chipConds={sly_joker:['pair',50],wily_joker:['three',100],clever_joker:['two_pair',80],devious_joker:['straight',100],crafty_joker:['flush',80]},xConds={the_duo:['pair',2],the_trio:['three',3],the_family:['four',4],the_order:['straight',3],the_tribe:['flush',2]};
    // https://balatrowiki.org/w/Guide:_Activation_Sequence : additive edition,
    // independent ability, Baseball (even on debuffed Uncommons), then Poly.
    bindings.order.forEach(function(source,index){var def=jokerById[source.id],sourceLabel=def.name,active=isJokerActive(source),b=bindings.bindings[index];
      var weevilOff=active&&activeBoss(s,'weevil')&&['foil','holo','poly','ghost','prism'].indexOf(source.edition)>=0;
      if(weevilOff){r.bossTriggered=true;bugScore('weevil','joker-edition-off',jokerById[source.id].name+' edition gives no bonus');}
      if(active&&!weevilOff){if(source.edition==='foil'){if(roundBoss==='tarnish')bossScore('joker-foil-loss','Joker Foil gives +20 Chips');C(roundBoss==='tarnish'?20:50,sourceLabel+' Foil');}if(source.edition==='holo'){if(newBoss==='lacquer_box')bossScore('joker-holo-loss','Joker Holographic gives +6 Mult');M(newBoss==='lacquer_box'?6:10,sourceLabel+' Holographic');}}
      if(bindingLive(s,b)&&eventAllowed(b,'independent')){
      var j=b.ability,label=abilityLabel(b);
       if(conds[j.id]&&r.contains[conds[j.id][0]])M(conds[j.id][1],label);if(chipConds[j.id]&&r.contains[chipConds[j.id][0]])C(chipConds[j.id][1],label);if(xConds[j.id]&&r.contains[xConds[j.id][0]])X(xConds[j.id][1],label);
       // Every counter-scaled Joker scores through the same table the card paints from.
       var scale=jokerScaling(s,j);
       if(scale){if(scale.chips!==undefined)C(scale.chips,label);if(scale.mult!==undefined)M(scale.mult,scale.label||label);if(scale.xmult!==undefined)X(scale.xmult,scale.label||label);}
       if(isBugJoker(j.id)){
         var bugCh=bugChitinCount(s),bugJk=bugJokerCount(s),bugScored=0;
         if(BUG_CHIPS[j.id]&&bugCh)C(BUG_CHIPS[j.id]*bugCh,label);
         if(BUG_MULT[j.id]&&bugCh)M(BUG_MULT[j.id]*bugCh,label);
         if(BUG_SWARM_CHIPS[j.id]&&bugJk)C(BUG_SWARM_CHIPS[j.id]*bugJk,label);
         if(BUG_SWARM_MULT[j.id]&&bugJk)M(BUG_SWARM_MULT[j.id]*bugJk,label);
         if(BUG_HAND[j.id]&&r.key===BUG_HAND[j.id][0])C(BUG_HAND[j.id][1],label);
         if(BUG_SCORED_MULT[j.id]||BUG_SCORED_CHIPS[j.id]||j.id==='chitin_queen')bugScored=scored.filter(function(c){return c.enhancement==='chitin'&&!c.debuffed;}).length;
         if(bugScored){if(BUG_SCORED_MULT[j.id])M(BUG_SCORED_MULT[j.id]*bugScored,label);if(BUG_SCORED_CHIPS[j.id])C(BUG_SCORED_CHIPS[j.id]*bugScored,label);if(j.id==='chitin_queen')X(1.5,label);}
       }
       var jl=j.jlevel||1;if(jl>1){C(5*(jl-1),label+' Lv'+jl);M(1*(jl-1),label+' Lv'+jl);}
       if(FUSED_IDS.indexOf(j.id)>=0){switch(j.id){
         case 'fused_gilded_jester':C(20*scored.length,label);M(2*scored.length,label);break;
         case 'fused_carnival_king':if(r.contains.pair||r.contains.three)X(2,label);break;
         case 'fused_chip_arch':C(30*scored.length,label);break;
         case 'fused_zen_peak':M(4*s.jokers.length+(s.discards===0?20:0),label);break;
         case 'fused_parity_engine':C(20*scored.length,label);M(2*scored.length,label);break;
         case 'fused_golden_grin':M(10*scored.filter(function(c){return c.enhancement!=='stone'&&([14,2,3,5,8].indexOf(c.rank)>=0||face(s,c));}).length,label);break;
         case 'fused_tide_banner':C(4*s.drawPile.length+30,label);break;
         case 'fused_iron_mask':var fm=scored.filter(function(c){return face(s,c);}).length;C(25*fm,label);M(3*fm,label);break;
         case 'fused_dark_ledger':if(r.contains.flush)X(1.75,label);else M(10,label);break;
         case 'fused_blood_gold':C(20*scored.length,label);M(2*scored.length,label);var fg=scored.filter(function(c){return c.enhancement==='gold';}).length;if(fg)addMoney(s,fg);break;
       }}
       switch(j.id){
          case 'goomba':M(2,label);break;
          case 'dry_bones':chips=finite(chips-10);lines.push(label+' −10 Chips (minimum 0)');break;
          case 'piranha_plant':if(s.jokers.some(x=>SAGA_INSECTS.has(x.id)&&isJokerActive(x)))X(1.66,label);break;
          
          case 'cheep_cheep':C(50,label);break;
          case 'snowman':if(has(s,'penguin'))C(100,label);break;
          case 'fish_bone':C(20,label);X(.99,label);break;
          
          case 'binary_joker':if(binary===j.binaryTarget)C(Math.max(1,binary),label);break;
         
         case 'beetle_joker':M(stageACounter(s,'scoredSixes')/10,label);break;
         case 'adder':C(r.adderChips===undefined?adderChips(s):r.adderChips,label);break;
         case 'joker':M(4,label);break;case 'half_joker':if(cards.length<=3)M(20,label);break;case 'joker_stencil':X(Math.max(1,summary(s).jokerSlots-s.jokers.length+count(s,'joker_stencil')),label);break;
        case 'banner':C(30*s.discards,label);break;case 'mystic_summit':if(!s.discards)M(15,label);break;case 'loyalty_card':if(j.counter%6===0)X(4,label);break;case 'misprint':M(int(s,24),label);break;
        case 'steel_joker':X(1+0.2*s.cards.filter(function(c){return c.enhancement==='steel';}).length,label);break;
         case 'dialga':var steels=s.cards.filter(function(c){return c.enhancement==='steel';}).length;if(steels)X(1+steels,label);break;
         case 'ad_watcher':if(j.adsWatched)M(3*j.adsWatched,label);break;case 'abstract_joker':M(PER_CARD_JOKER.abstract_joker.mult*s.jokers.length,label);break;case 'gros_michel':M(15,label);break;
        case 'supernova':M(s.stats.handCounts[r.key]||0,label);break;
        
        case 'royal_joker':if(r.royalFlush)M(30,label);break;
        case 'dragon':if(r.royalFlush)C(400,label);break;
        case 'the_army':if(r.key==='full_house')X(3,label);break;
        case 'hi_card':if(r.key==='high')X(1.2,label);break;
        case 'cons_mult_joker':C(40,label);M(15,label);break;
        case 'the_ocean':if(['splash','krillistic','seltzer','eelecktrik_joker'].every(function(id){return physicalJoker(s,id);}))C(1000,label);break;
        case 'currency_joker':if(enabledCurrencies(s).length>=2)C(200,label);break;
        
        case 'big_spender':M(Math.floor(Math.max(0,-raceCash(s))/5),label);break;
        case 'triplet_rhythm':if(cards.length===3&&cards.every(function(c){return c.rank===3&&c.enhancement!=='stone';}))X(3,label);break;
        case 'blackboard':if(held.every(function(c){return suit(c,'S',s)||suit(c,'C',s);}))X(3,label);break;case 'blue_joker':C(2*s.cards.length,label);break;
        
        
        
        case 'pocket_mirror':if(cards.length===2)M(10,label);break;
        case 'sticky_tape':X(1+0.1*s.discards,label);break;
        case 'brass_bell':if(r.contains.straight)X(1.5,label);break;
        case 'mantis_shrimp':if(r.contains.pair)X(1.25,label);break;
        case 'dung_beetle':C(Math.min(120,Math.max(0,s.cards.length-52)*40),label);break;
        case 'glass_mantis':if(r.contains.two_pair)X(1.4,label);break;
        case 'amber_aphid':C(15*s.hands,label);break;
        case 'midnight_beetle':if(r.contains.flush)X(1.5,label);break;
        case 'royal_termite':C(20*s.hands,label);M(s.hands,label);break;
        case 'iron_termite':var ironChitin=scored.filter(function(c){return c.enhancement==='chitin'&&!c.debuffed;}).length;if(ironChitin)X(1+0.15*ironChitin,label);break;
        case 'tide_tick':if(cards.length===5)X(1.25,label);break;
        case 'velvet_rope':if(cards.length===4)X(1.5,label);break;
        case 'prism_slipper':if(r.key==='straight_flush')X(1.75,label);break;
        case 'twin_compass':if(r.contains.three_pairs)X(1.75,label);break;
        case 'house_bell':if(r.contains.quad_house)X(2,label);break;
        case 'queen_ant':X(1+0.25*Math.floor(Math.max(0,s.cards.length-52)/4),label);break;
        case 'matador':payMatador(s,r,b,lines);break;
        case 'superposition':if(r.contains.straight&&scored.some(function(c){return !c.debuffed&&c.rank===14&&c.enhancement!=='stone';}))addConsumable(s,randomConsumable(s,'tarot').id);break;
        case 'seance':if(r.key==='straight_flush')addConsumable(s,randomConsumable(s,'spectral').id);break;
        case 'cavendish':X(3,label);break;case 'card_sharp':if((s.roundTypes[r.key]||0)>1)X(3,label);break;case 'erosion':M(4*Math.max(0,s.startingDeckSize-s.cards.length),label);break;
        case 'fortune_teller':M(s.tarotsUsed,label);break;case 'stone_joker':C(25*s.cards.filter(function(c){return c.enhancement==='stone';}).length,label);break;case 'bull':C(2*Math.max(0,raceCash(s)),label);break;
        case 'acrobat':if(lastHandEffect(s))X(3,label);break;case 'swashbuckler':M(s.jokers.reduce(function(n,other){return n+(other.uid===j.uid?0:sellValue(other));},0),label);break;
        case 'throwback':X(1+0.25*s.skips,label);break;case 'flower_pot':if(suppliesAllSuits(s,scored))X(3,label);break;
        case 'seeing_double':var cs=scored.filter(function(c){return !c.debuffed;});if(cs.some(function(c,i){return suit(c,'C',s)&&cs.some(function(d,k){return i!==k&&(suit(d,'H',s)||suit(d,'D',s)||suit(d,'S',s));});}))X(2,label);break;
        case 'stuntman':C(250,label);break;case 'drivers_license':if(s.cards.filter(function(c){return !!c.enhancement||c.paper===true;}).length>=16)X(3,label);break;case 'bootstraps':M(2*Math.floor(Math.max(0,raceCash(s))/5),label);break;
      }
      }
      if(active&&source.id==='rolling_dice'){
        var rolls=Array.from({length:5},function(){return int(s,6)+1;});mult=rolls.reduce(function(sum,n){return sum+n;},0);
        lines.push(sourceLabel+': '+rolls.join(' + ')+' = '+mult+' Mult');
        // Finish resolving this physical card's edition at its native position.
      }
      // Physical subjects retain their rarity, even when debuffed. Each real or
      // copied Baseball is a separate observer, not a new Uncommon subject.
      if(def.rarity==='uncommon')eachAbility(s,bindings,'baseball',function(observer,binding){if(observer.id==='baseball_card')X(1.5,abilityLabel(binding));});
      if(active&&source.edition==='poly'&&!weevilOff)X(1.5,sourceLabel+' Polychrome');
      if(active&&source.edition==='ghost'&&!weevilOff){C(30,sourceLabel+' Ghost');M(3,sourceLabel+' Ghost');}
      if(active&&source.edition==='prism'&&!weevilOff)X(1.25,sourceLabel+' Prism');
      if(active&&source.id==='rolling_dice')destroyJoker(s,source);
    });
    if(owned(s,'observatory'))s.consumables.forEach(function(c){if(c.type==='planet'&&c.hand===r.key)X(1.5,'Observatory');});
    if(s.deckId==='plasma'){chips=mult=Math.floor(chips/2+mult/2);lines.push('Plasma balance: '+chips+' Chips × '+mult+' Mult');}
    if(potion.daylightMult)M(potion.daylightMult,'Daylight Potion');
    var deal=level10DealActive(s);
    if(deal){chips=finite(chips*1.05);lines.push('Level 10 deal X1.05 Chips');X(1.01,'Level 10 deal');}
    // Foods resolve once after native Joker/Plasma/Potion/deal effects: flats,
    // then factors; before Frenzy, battery and final-score boosts. No RNG/draws.
    if(Foods){var foodReceipt=Foods.score(s,foodView(s,cards,scored,held,r,true),chips,mult,count(s,'hot_dog'));chips=foodReceipt.chips;mult=foodReceipt.mult;lines=lines.concat(foodReceipt.lines);var appliedFood=foodRefund(s,foodReceipt);if(appliedFood.discards)lines.push('Food: restore '+appliedFood.discards+' discard(s); no extra draw.');}
    var coatTrim=roundBoss==='coat_check'&&s.consumables.length>=2&&chips>0;
    if(coatTrim){chips=finite(chips*.8);bossScore('final-chip-loss','−20% Chips before the battery bonus');}
    var lateNewTrim=false;
    if(newBoss==='tilted_frame'&&chips/12>mult){
      var lowerChips=Math.max(Math.min(chips,1),chips-(chips-12*mult)*.15);
      if(lowerChips<chips){chips=lowerChips;lateNewTrim=true;bossScore('post-food-chip-trim','trimmed Chips above 12 × Mult');}
    }
    var lowerMult=mult;
    if(newBoss==='empty_balcony'&&held.length===0)lowerMult=mult*.85;
    if(newBoss==='ink_ruler'&&opening)lowerMult=Math.floor(mult/3)*3;
    if(newBoss==='mirror_brace'&&chips===mult)lowerMult=mult*.9;
    if(lowerMult<mult){lowerMult=Math.max(Math.min(mult,1),lowerMult);if(lowerMult<mult){mult=lowerMult;lateNewTrim=true;bossScore('post-food-mult-trim','Mult reduced to '+mult);}}
    // Threshold crossing is an atomic hand event at the supplied start-of-play
    // clock. The triggering hand receives the final boost; excess scores are
    // ignored, not banked, and cannot restart its anchored fifteen-second window.
     var frenzyReceipt=frenzyContext?commitFrenzy(s,frenzyContext,scoringTriggers,ordinals||scoringCards,chargeTrigger):null;
    if(eel&&!s.chargeFrenzy&&charge>0)s.charge={version:1,milli:charge};
    if(frenzyReceipt&&frenzyReceipt.active){mult=finite(mult*1.5);lines.push('Frenzy X1.5 FINAL Mult');}
    // Flat Chips AFTER all chip transformations. Never a trigger or a Mult change.
    if(batteryChips)C(batteryChips,'Emerald battery '+batteryChips+'%');
    var heatLevel=Math.max(0,Math.min(10,Math.floor(Number(s.heat)||0)));
    if(heatLevel>0)C(5*heatLevel,'Heat Lv'+heatLevel);
  const place=kartModifierPlace(s);
  if(place!==null){const f=Kart.mult(place);mult=finite(mult*f);lines.push((kartLive(s)?'Mario Kart':'Mario Kart finish')+' · Place '+place+' ×'+f.toFixed(2)+' FINAL Mult');}
    if(activeBoss(s,'hornet')&&mult>100){r.bossTriggered=true;bugScore('hornet','mult-cap','Mult capped at 100 (was '+mult+')');mult=100;}
    // Level 54 applies once to the already-integer final score, not Chips/Mult.
    // Use the same finite ceiling even when the native product has saturated.
    var total=finite(Math.floor(chips*mult)),finalScoreBoost=s.progressionEnabled===true&&actualLevel>=54&&actualLevel<=100;
    if(finalScoreBoost){var baseTotal=total;total=finite(baseTotal+Math.floor(baseTotal/10));lines.push('Level 54 +10% FINAL score: '+baseTotal+' → '+total);}
    var poker=pokerContexts.get(s),pokerScoreBoost=!!poker&&poker.pokerScoreMultiplier===2;
    if(pokerScoreBoost){var beforePoker=total;total=finite(total*2);lines.push('Poker event X2 FINAL score: '+beforePoker+' → '+total);}
    if(inOcean(s)){var beforeTide=total;total=finite(Math.floor(total*1.5*0.8));lines.push('Ocean tide · final Chips ×1.5, final Mult ×0.8: '+beforeTide+' → '+total);}
    var turnLoss=roundBoss==='turnstile'&&s.roundHands%2===0?Math.floor(total/5):0;
    if(turnLoss){total-=turnLoss;bossScore('final-score-loss','−'+turnLoss+' final score on this even-numbered play');}
    var newLoss=newBoss?levelTwentyFinalLoss(newBoss,s,cards,actualScoring,total,opening):0;
    if(newLoss){total-=newLoss;bossScore('final-score-loss','−'+newLoss+' final score');}
    // Keep the original final stages, battery AND final score in capped logs.
    var resultLines=deal&&lines.length>250?lines.slice(0,248).concat(lines.slice(-2)):lines.slice(0,250);
    if((frenzyReceipt||batteryChips||finalScoreBoost||pokerScoreBoost||heatLevel>0)&&lines.length>250){var tail=(potion.daylightMult?1:0)+(deal?2:0)+(frenzyReceipt&&frenzyReceipt.active?1:0)+(batteryChips?1:0)+(finalScoreBoost?1:0)+(pokerScoreBoost?1:0)+(heatLevel?1:0);if(tail)resultLines=lines.slice(0,250-tail).concat(lines.slice(-tail));}
    if(roundBoss&&lines.length>250&&(coatTrim||turnLoss||lateNewTrim||newLoss||heatLevel>0)){
      var finale=(coatTrim||lateNewTrim?1:0)+(turnLoss||newLoss?1:0)+(frenzyReceipt&&frenzyReceipt.active?1:0)+(batteryChips?1:0)+(finalScoreBoost?1:0)+(pokerScoreBoost?1:0)+(heatLevel?1:0);
      if(finale)resultLines=lines.slice(0,250-finale).concat(lines.slice(-finale));
    }
    var result={name:r.name,key:r.key,handLevel:realLv+1,chips:chips,mult:mult,total:total,lines:resultLines};
    if(pairs)result.colourfulPairs=pairs;
    var materials=scoreMaterials(s,scored,r);if(materials)result.materials=materials;
    if(frenzyReceipt||practiceRuns.has(s)){result.scoringTriggers=scoringTriggers;result.scoringCards=scoringCards;if(frenzyReceipt)result.frenzy=frenzyReceipt;}
    if(critEvents.length)result.critEvents=critEvents;if(critTotals)result.critTotals=critTotals;return result;
  }
  // Cash-out bonuses occur AFTER Perishable expiry. Round-end lifecycle hooks
  // (e.g. fifth-round Popcorn destruction) still resolve on the final live round.

  // Materials per scoring card. Deliberately NOT drawn from the shared RNG stream:
  // a materials roll must never shift future card draws or break a saved run. The
  // value is a hash of the card, round and hand, so a replay of the same hand
  // reports the same materials instead of farming a reload.
  function materialsRoll(s,card,r,index,salt){
    var str=(card&&card.uid!=null?String(card.uid):card&&card.id!=null?String(card.id):'?')+'|'+(s&&s.round!=null?s.round:0)+'|'+(r&&r.key?r.key:'?')+'|'+index+(salt?'|'+salt:'');
    var h=2166136261;
    for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
    // FNV alone leaves consecutive salts correlated (the last character is the
    // only difference), so mix the bits before turning them into a roll: each
    // Stone/Gem/Cluster roll of one card must be independent of the others.
    h^=h>>>16;h=Math.imul(h,2246822507)>>>0;h^=h>>>13;h=Math.imul(h,3266489909)>>>0;h=(h^(h>>>16))>>>0;
    return h/4294967296;
  }
  function scoreMaterials(s,scored,r){
    if(!MaterialsRules||!Array.isArray(scored)||!scored.length)return null;
    var levels={gems:0,stones:0};
    try{var source=s._potionProfile||(typeof globalThis!=='undefined'&&globalThis.BOApp&&typeof globalThis.BOApp.getProfile==='function'?globalThis.BOApp.getProfile():s),v=BankrollModel?BankrollModel.view(source,0):null;if(v&&v.levels){if(typeof v.levels.gems==='number')levels.gems=v.levels.gems;if(typeof v.levels.stones==='number')levels.stones=v.levels.stones;}}catch(_){levels={gems:0,stones:0};}
    var total={gems:0,stones:0,clusters:0},sk=skillFx(s)||{};
    for(var i=0;i<scored.length;i++){
      var c=scored[i];if(!c||c.debuffed)continue;
      var kind=c.enhancement==='stone'?'stone':c.enhancement==='steel'?'steel':c.enhancement==='gold'?'gold':'normal';
      var rollSalt=0,got=MaterialsRules.earnMaterials(kind,levels,function(){return materialsRoll(s,c,r,i,rollSalt++);},{gemDropPct:sk.gemDropPct||0,stoneDropPct:sk.stoneDropPct||0,clusterDropPct:sk.clusterDropPct||0});
      total.gems+=got.gems;total.stones+=got.stones;total.clusters+=got.clusters;
    }
    return total.gems||total.stones||total.clusters?total:null;
  }
  function activeAtCashout(j) {return isJokerActive(j)&&!(j.perishable&&j.perishTally<=1);}
  function cashoutCount(s,id) {return s.jokers.filter(function(j){return j.id===id&&activeAtCashout(j);}).length;}
  function rankInterestTier(s){const tier=rankRewardTier(s);return tier>=RANK_PHENOMENAL&&rankBenefitRun(s)?tier:0;}
  function interestCap(s,receipt) {if(s.deckId==='yanma')return 36;const base=owned(s,'money_tree')?20:owned(s,'seed_money')?10:5;var sk=skillFx(s);return base+(sk?sk.interestCap||0:0)+((receipt===undefined?rankInterestTier(s):receipt?.rankTier)?RANK_INTEREST_BONUS:0);}
  function normalInterest(s,receipt,money=s.money) {if(s.deckId==='green'||(s.deckId!=='yanma'&&curseOf(s)?.id==='no_interest'))return 0;var t=interestTerms(s,receipt);return t.enabled?Math.min(t.baseCap,Math.floor(Math.max(0,typedInterest(receipt)?receipt.principal:money)/t.divisor)*(t.step||1))*(1+receipt.moons)*(receipt.bankDouble||receipt.dialgaDouble?2:1):0;}
  // Presentation helper: true when the interest this state would pay is already
  // limited by the cap, so a larger bank cannot earn more. Pure read, no writes;
  // reads the same interestTerms()/interestCap() the payout uses, so vouchers
  // (Seed Money, Money Tree), rank bonuses and Foods all move the threshold.
  function interestAtCap(s) {
    if(compoundInterestEstimateActive(s,s.phase==='cashout')||kartOpen(s)||s.deckId==='green')return false;
    if(s.progressionEnabled===true&&!(Number(s.playerLevel)>=3))return false;
    const pending=s.phase==='cashout';
    const rental=pending?(s.payout.rentalCost||0):s.jokers.reduce(function(n,j){return n+(j.rental?3:0);},0);
    const t=interestTerms(s,pending?frozenInterestReceipt(s):undefined);
    if(!t.enabled||!(t.baseCap>0))return false;
    const bumps=interestState(s,pending).bumps;
    const q=interestQuote({baseCap:t.baseCap,divisor:t.divisor,enabled:t.enabled,step:t.step||1,bumps,principal:Math.max(0,s.money-rental),moons:0});
    return q.hit;
  }
  function captureInterestReceipt(s,principal,tier=rankInterestTier(s)){
    var moons=cashoutCount(s,'to_the_moon'),bank=cashoutCount(s,'bank_interest')>0,hotDogs=cashoutCount(s,'hot_dog');
    const dialga=cashoutCount(s,'dialga')>0;
    const receipt=dialga?{version:3,round:s.round,moons,principal:principal===0?0:principal,bankDouble:bank&&principal>=100,hotDogs,dialgaDouble:true}:bank||hotDogs?{version:2,round:s.round,moons,principal:principal===0?0:principal,bankDouble:bank&&principal>=100,hotDogs}:{round:s.round,moons};
    if(tier)receipt.rankTier=tier;
    return receipt;
  }
  function retireRankInterest(s){if(interestOwn(s.metaCashoutInterest,'rankTier'))delete s.metaCashoutInterest.rankTier;}
  // Display only: the principal rail is not a payout formula. Read a pending
  // native bill as-is (rentals were already charged); otherwise quote the same
  // win-time interest rules at the current state without replaying lifecycle.
  function interestWithNodes(s,n){const w=Math.floor(n),t=interestPctTerm(s);return t.interestPct&&Number.isSafeInteger(w)?interestAmount(BigInt(w)*100n*BigInt(1000000+t.interestPct)/1000000n):w;}
  function moneyInterestEstimate(s) {
    if(kartOpen(s))return {principal:raceCash(s),principalLimit:0,payout:0,pending:s.phase==='cashout',green:s.deckId==='green',rentalCost:0,capCents:null,target:null,nextCapCents:null,nextTarget:null,streak:null,bumps:null};
    var pending=s.phase==='cashout',green=s.deckId==='green';
    var rentalCost=pending?s.payout.rentalCost||0:s.jokers.reduce(function(sum,j){return sum+(j.rental?3:0);},0);
    if(compoundInterestEstimateActive(s,pending)){
      try{
        var compoundReceipt=pending?frozenInterestReceipt(s):captureInterestReceipt(s,s.money-rentalCost),compoundTerms=interestTerms(s,compoundReceipt);
        var compoundMark=pending&&s.payout? s.payout.bankrollInterest:null;
        var compoundPrincipal=pending&&compoundMark?.compound===true?compoundMark.principal:pending&&typedInterest(compoundReceipt)?compoundReceipt.principal:s.money-rentalCost;
        var compoundPaid=interestQuote({compound:true,enabled:compoundTerms.enabled,principal:compoundPrincipal,...(pending?compoundMark?.interestPct?{interestPct:compoundMark.interestPct}:{}:interestPctTerm(s))}).paid;
        return {principal:compoundPrincipal,principalLimit:null,tickStep:null,tickCount:null,payout:interestAmount(compoundPaid),pending:pending,green:green,rentalCost:rentalCost,capCents:null,target:null,nextCapCents:null,nextTarget:null,streak:null,bumps:null,compound:true};
      }catch(_){return {principal:s.money,principalLimit:null,tickStep:null,tickCount:null,payout:0,pending:pending,green:green,rentalCost:rentalCost,capCents:null,target:null,nextCapCents:null,nextTarget:null,streak:null,bumps:null,compound:true};}
    }
    var payout=pending?s.payout.lines.reduce(function(sum,line){return sum+(line.label==='Interest'?line.amount:0);},0):0,compoundLimit=null;
    var capCents=null,target=null,nextCapCents=null,nextTarget=null,streak=null,bumps=null;
    if(!pending&&(s.progressionEnabled!==true||s.playerLevel>=3)){
      var receipt=captureInterestReceipt(s,s.money-rentalCost);
      try{
        var prior=interestState(s,false);
        if(prior.bumps>0){
          streak=prior.streak;bumps=prior.bumps;
          var terms=interestTerms(s,receipt);
          var w={baseCap:terms.baseCap,divisor:terms.divisor,enabled:terms.enabled,step:terms.step||1,bumps:prior.bumps,principal:Math.max(0,s.money-rentalCost),moons:receipt.moons||0,bankDouble:!!receipt.bankDouble,dialgaDouble:!!receipt.dialgaDouble,...interestPctTerm(s)};
          if(w.enabled&&w.baseCap>0){
            var q=interestQuote(w),cap=interestAdviceCap(w,q.paid);
            payout=interestAmount(q.paid);
            if(cap){capCents=cap.capCents;target=cap.target;nextCapCents=cap.nextCapCents;nextTarget=cap.nextTarget;}
            if(cap&&cap.target!==null){compoundLimit=Number(cap.target);if(!Number.isFinite(compoundLimit))compoundLimit=null;}
          }else payout=0;
        }else payout=interestWithNodes(s,normalInterest(s,receipt,s.money-rentalCost));
      }catch(_){payout=interestWithNodes(s,normalInterest(s,receipt,s.money-rentalCost));}
    }else if(pending){
      try{
        var priorP=interestState(s,true);
        streak=priorP.streak;bumps=priorP.bumps;
        var bill=inspectBankrollInterest(s);
        if(bill&&bill.mark&&bill.quote){
          var capP=interestAdviceCap(bill.mark,bill.quote.paid);
          if(capP){capCents=capP.capCents;target=capP.target;nextCapCents=capP.nextCapCents;nextTarget=capP.nextTarget;}
        }
      }catch(_){capCents=null;target=null;nextCapCents=null;nextTarget=null;streak=null;bumps=null;}
    }
    var estT=interestTerms(s,pending?frozenInterestReceipt(s):undefined),estStep=Math.max(1,estT.divisor||5),estTicks=Math.max(1,Math.ceil((estT.baseCap||0)/Math.max(1,estT.step||1))),estLimit=estTicks*estStep;
    if(compoundLimit!==null){estLimit=compoundLimit;estTicks=Math.max(1,Math.ceil(estLimit/estStep));}
    return {principal:s.money,principalLimit:estLimit,tickStep:estStep,tickCount:estTicks,payout:payout,pending:pending,green:green,rentalCost:rentalCost,capCents:capCents,target:target,nextCapCents:nextCapCents,nextTarget:nextTarget,streak:streak,bumps:bumps};
  }
  // Presentation only. Confirmed PROFILE ownership belongs to the private APP;
  // no native scope, clock sync, receipt, ledger normalization or writes here.
  function interestAdviceField(o,k) {
    const d=Object.getOwnPropertyDescriptor(o,k);
    interestNeed(d?d.enumerable&&interestOwn(d,'value'):!(k in o),'non-data advice field');
    return d?.value;
  }
  function interestAdviceRecord(o) {
    return !!o&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
  }
  function interestAdviceData(value) {
    // Only walk the relevant native subrecords, not the entire saved RUN.
    let budget=60000;
    function visit(v,depth) {
      if(--budget<0||depth>12)return false;
      if(v===null||v===undefined||['boolean','string'].includes(typeof v))return true;
      if(typeof v==='number')return Number.isFinite(v);
      if(Array.isArray(v)){if(!modeArray(v,20000))return false;for(const x of v)if(!visit(x,depth+1))return false;return true;}
      if(!interestAdviceRecord(v))return false;
      for(const k of Reflect.ownKeys(v))if(typeof k!=='string'||!modeField(v,k)||!visit(Object.getOwnPropertyDescriptor(v,k).value,depth+1))return false;
      return true;
    }
    return visit(value,0);
  }
  function interestAdvicePotion(s) {
    const p=s.potions;
    if(p===undefined)return true;
    if(!Potions||!interestAdviceRecord(p)||!interestAdviceData(p)||p.version!==1||!interestNat(p.revision)||p.blockedReason!==undefined||!modeArray(p.timeline,20000))return false;
    // effectsAt assumes a native timeline. Check its quote-driving inputs without
    // recovering, normalizing, pruning, or rewriting the Potion ledger.
    const ids=Potions.CATALOG.map(x=>x.id),max=8640000000000000-Potions.DURATION_MS;
    if(s.potionNow!==undefined&&!interestNat(s.potionNow,max))return false;
    let end=0;
    for(const e of p.timeline){
      if(!interestAdviceRecord(e)||!ids.includes(e.potionId)||!interestNat(e.startedAt,max)||!interestNat(e.expiresAt,max)||e.startedAt<end||e.expiresAt<e.startedAt||e.expiresAt-e.startedAt>Potions.DURATION_MS)return false;
      if(e.components!==undefined){
        if(!modeArray(e.components,ids.length)||e.components.length<2||e.components[0]!==e.potionId)return false;
        let last=-1;for(const id of e.components){const i=ids.indexOf(id);if(i<=last)return false;last=i;}
      }
      end=e.expiresAt;
    }
    return true;
  }
  function interestAdviceCap(w,paid) {
    if(!w.enabled||!w.baseCap)return {capCents:null,target:null,progress:null,unreachable:false,nextCapCents:null,nextTarget:null};
    const unreachable={capCents:null,target:null,progress:null,unreachable:true,nextCapCents:null,nextTarget:null};
    const capAt=bumps=>{
      if(bumps>=8192)return null;
      try{
        const k=BigInt(bumps),unit=interestUnit(w),base=BigInt(w.baseCap)*unit*11n**k/10n**k,cap=w.interestPct?base*BigInt(1000000+w.interestPct)/1000000n:base;
        const step=BigInt(w.step===undefined?1:w.step),blocks=(base+unit*step-1n)/(unit*step),target=BigInt(w.divisor)*blocks,n=Number(target);
        if(!Number.isFinite(n)||BigInt(n)!==target||BigInt(Math.floor(n/w.divisor))<blocks)return null;
        interestAmount(cap);
        return {capCents:String(cap),target:String(target),cap};
      }catch(_){return null;}
    };
    const cur=capAt(w.bumps);
    if(!cur)return unreachable; // same bounded native branch as interestQuote
    const next=w.bumps<8191?capAt(w.bumps+1):null;
    return {capCents:cur.capCents,target:cur.target,progress:Number(100n*paid/cur.cap),unreachable:false,nextCapCents:next?next.capCents:null,nextTarget:next?next.target:null};
  }
  function bankrollInterestEstimate(s,confirmedProfile,confirmedRank=0) {
    try{
      if(!interestAdviceRecord(s)||kartOpen(s)||!interestAdviceRecord(confirmedProfile)||!BankrollModel||interestOwn(confirmedProfile,'bankrollInterest'))return null;
      const tier=BankrollModel.view(confirmedProfile,0).levels.interest,compound=compoundInterestEstimateActive(s,s.phase==='cashout'),prior=interestState(s,s.phase==='cashout'),keep=compound||prior.bumps>0||prior.streak>0;
      if(tier<2&&!keep)return null; // preserve the original Lv1 estimate and ticks
      const actual=interestAdviceField(interestAdviceField(confirmedProfile,'progression'),'level');
      const guide=interestAdviceField(confirmedProfile,'nativeTutorial');
      if(guide!==undefined&&(!interestAdviceRecord(guide)||!['completed','exited'].includes(interestAdviceField(guide,'status'))))return null;
      for(const k of ['version','phase','round','deckId','seed','_uiId','money','playerLevel','progressionEnabled','practiceOnly','kind','bankrollInterest','metaCashoutInterest','payout','_potionProfile'])interestAdviceField(s,k);
      if(!interestId(s._uiId)||!interestNat(s.round)||!Number.isFinite(s.money)||typeof s.seed!=='string'||s.seed.startsWith('BO-TUTORIAL-')||isLabMarked(s)||practiceRuns.has(s)||tutorialContexts.has(s))return null;
       if(!['select','play','cashout','shop','pack','won','lost','boss-rush-won'].includes(s.phase)||!deckDefinition(s.deckId)||s.progressionEnabled!==true||s.playerLevel!==actual)return null;
      if(s.version===2){
        for(const k of ['runMode','frenzy','ante','blindIndex','bossId','endless','progressEvents','progressSeq','vouchers'])if(!interestAdviceData(interestAdviceField(s,k)))return null;
        if(!validateRunMode(s))return null;
      }else if(s.version!==1&&!validateRunMode(s)||'runMode' in s||s.phase==='boss-rush-won')return null;
      const pending=s.phase==='cashout',green=s.deckId==='green',p=s.payout;
      if(!interestAdviceData(s.bankrollInterest)||!interestAdviceData(s.metaCashoutInterest)||!interestAdviceData(p)||s._potionProfile!=null&&!interestAdviceRecord(s._potionProfile))return null;
      const {mark,quote}=inspectBankrollInterest(s),{bumps,streak}=interestState(s,pending);
      if((mark||bumps||streak)&&tier<3&&!keep&&!mark?.interestPct)return null;
      const pctNow=interestOwn(confirmedProfile,'bankrollSkillTree')?interestPctTerm(s,confirmedProfile):{};
      const base={tier,bank:s.money,pending,green,bumps,streak};
      if(pending){
        if(!interestAdviceRecord(p)||!modeArray(p.lines,20000)||!Number.isFinite(p.total))return null;
        const rentalCost=interestAdviceField(p,'rentalCost')??0;
        if(!interestNat(rentalCost)||rentalCost%3!==0)return null;
        if(compound){
          const receipt=frozenInterestReceipt(s),principal=mark?.compound?mark.principal:typedInterest(receipt)?receipt.principal:s.money-rentalCost,terms=interestTerms(s,receipt);
          const paid=interestQuote({compound:true,enabled:terms.enabled,principal,...(mark?.interestPct?{interestPct:mark.interestPct}:{})}).paid;
          return {...base,principal,rentalCost,enabled:terms.enabled,paidCents:String(paid),billTotal:p.total,capCents:null,target:null,progress:null,unreachable:false,nextCapCents:null,nextTarget:null,streak:null,bumps:null,compound:true};
        }
        if(mark){
          if(green&&mark.enabled)return null;
          return {...base,principal:mark.principal,rentalCost,enabled:mark.enabled&&mark.baseCap>0,paidCents:mark.paidCents,billTotal:p.total,...interestAdviceCap(mark,quote.paid)};
        }
        // No historical terms witness exists. The original native line is known;
        // a newly computed cap or divisor for this bill would be a guess.
        let paid=0n,seen=false,total=0;
        for(const row of p.lines){
          if(!dataFields(row,['label','amount'])||typeof row.label!=='string'||!Number.isInteger(row.amount))return null;
          total+=row.amount;
          if(row.label==='Interest'){if(seen||green||row.amount<0)return null;seen=true;paid=BigInt(row.amount)*100n;}
        }
        if(total!==p.total)return null;
        return {...base,principal:s.money,rentalCost,enabled:green?false:null,paidCents:String(paid),billTotal:p.total,capCents:null,target:null,progress:null,unreachable:false,nextCapCents:null,nextTarget:null};
      }
      for(const k of ['vouchers','jokers','foods','potions','potionNow'])interestAdviceField(s,k);
      if(!interestAdviceRecord(s.vouchers)||!modeArray(s.jokers,20000)||!interestAdviceData(s.foods)||!interestAdvicePotion(s))return null;
      for(const k of ['seed_money','money_tree']){const v=interestAdviceField(s.vouchers,k);if(v!==undefined&&typeof v!=='boolean')return null;}
      validateFoods(s);
      let rentalCost=0;
      for(const j of s.jokers){
        if(!interestAdviceRecord(j)||typeof interestAdviceField(j,'id')!=='string')return null;
        for(const k of ['rental','disabled','permanentDisabled','perishable']){const b=interestAdviceField(j,k);if(b!==undefined&&typeof b!=='boolean')return null;}
        const tally=interestAdviceField(j,'perishTally');if(tally!==undefined&&!interestNat(tally))return null;
        if(j.rental)rentalCost+=3;
      }
      const ranked=interestNat(confirmedRank,19)&&confirmedRank>=RANK_PHENOMENAL&&rankBenefitRun(s)&&guide?.runId!==s._uiId?confirmedRank:0;
      const principal=s.money-rentalCost,receipt=captureInterestReceipt(s,principal,ranked),w={...interestTerms(s,receipt),moons:receipt.moons,principal,bumps,bankDouble:receipt.bankDouble===true,dialgaDouble:receipt.dialgaDouble===true,...pctNow};
      if(!Number.isFinite(principal)||!interestNat(w.baseCap)||!interestNat(w.divisor,s.deckId==='yanma'?36:5)||!w.divisor)return null;
      if(compound){
        const terms=interestTerms(s,receipt),paid=interestQuote({compound:true,enabled:terms.enabled,principal,...pctNow}).paid;
        return {...base,principal,rentalCost,enabled:terms.enabled,paidCents:String(paid),capCents:null,target:null,progress:null,unreachable:false,nextCapCents:null,nextTarget:null,streak:null,bumps:null,compound:true};
      }
      const {paid}=interestQuote(w);interestAmount(paid);
      return {...base,principal,rentalCost,enabled:w.enabled&&w.baseCap>0,paidCents:String(paid),...interestAdviceCap(w,paid)};
    }catch(_){return null;}
  }
  function refreshPendingInterest(s,trigger,confirmedLevelChange) {
    if(kartOpen(s))return;
    if(refreshCheckedInterest(s,trigger,confirmedLevelChange))return;
    if(s.progressionEnabled!==true&&!s.potions||s.phase!=='cashout')return;
    // Preserve the original Moon eligibility before Perishable expiry. Never
    // replay rental/lifecycle hooks or pay money while updating a pending bill.
    if(!s.metaCashoutInterest||s.metaCashoutInterest.round!==s.round)s.metaCashoutInterest={round:s.round,moons:count(s,'to_the_moon')};
    var old=0,at=-1,lines=s.payout.lines.filter(function(l,i){if(l.label!=='Interest')return true;old+=l.amount;if(at<0)at=i;return false;});
    var amount=s.progressionEnabled!==true||s.playerLevel>=3?normalInterest(s,s.metaCashoutInterest):0;
    if(amount>0){if(at<0){at=1;while(at<lines.length&&(lines[at].label==='Remaining hands'||lines[at].label==='Remaining discards'))at++;}lines.splice(at,0,{label:'Interest',amount:amount});}
    s.payout.lines=lines;s.payout.total+=amount-old;
  }
  function inflatedRoundLine(s,amount) {return s&&s.deckId==='inflated'?Math.floor(amount/3):amount;}
  function level23RoundBonus(s) {return s.progressionEnabled===true&&s.playerLevel>=23?inflatedRoundLine(s,1):0;}
  function metaRoundBonus(s) {return s.progressionEnabled===true&&s.playerLevel>=35?inflatedRoundLine(s,2):0;}
  function refreshPendingRoundBonus(s,changed) {
    if(interestOwn(s.payout,'bankrollInterest')){
      const auth=interestActions.get(s);
      if(changed&&auth?.eligible&&auth.action!=='confirm-abandon-run'&&auth.before?.phase==='cashout'&&auth.before.round===s.round){const prior=s.payout;reconcileInterestBonuses(s,s.playerLevel);if(s.payout!==prior)auth.refreshes++;}
      return;
    }
    if(s.progressionEnabled!==true||s.phase!=='cashout')return;
    // A pending bill only: no income, XP, RNG, Rental or lifecycle replay.
    var old=0,at=-1,lines=s.payout.lines.filter(function(l,i){if(l.label!=='Level 35 bonus'&&l.label!=='Level 23 bonus')return true;old+=l.amount;if(at<0)at=i;return false;}),amount=metaRoundBonus(s)+level23RoundBonus(s);
    if(amount>0){if(at<0){at=1;while(at<lines.length&&['Remaining hands','Remaining discards','Interest'].indexOf(lines[at].label)>=0)at++;}if(metaRoundBonus(s))lines.splice(at,0,{label:'Level 35 bonus',amount:metaRoundBonus(s)});if(level23RoundBonus(s))lines.splice(at,0,{label:'Level 23 bonus',amount:level23RoundBonus(s)});}
    s.payout.lines=lines;s.payout.total+=amount-old;
  }
  function receiveBossPotionDrop(s,probability) {
    if(!probability)return;
    var state=s.potions||Potions.create(),sequence=s.potionDropSeq||0;
    check(Number.isSafeInteger(sequence)&&sequence>=0&&sequence<Number.MAX_SAFE_INTEGER,'Invalid potion drop sequence.');s.potionDropSeq=sequence+1;
    // Last RNG work in round completion: native lifecycle rolls keep their old
    // position; eligibility/luck was captured before physical Perishable expiry.
    var draw=random(s);if(Array.isArray(probability)?!Kart.below(draw,probability[0],probability[1]):draw>=probability)return;
    var pool=Potions.DROP_CATALOG||Potions.CATALOG,def=pool[int(s,pool.length)],now=s.potionNow===undefined?0:s.potionNow;
    var receipt='boss:'+hash(String(s._uiId||s.seed))+':'+s.round+':'+s.potionDropSeq+':'+(state.sequence+1);
    var result=Potions.receiveDrop(state,def.id,receipt,now,s.playerLevel);
    s.potions=result.state;if(s.potionNow===undefined)s.potionNow=now;
    if(result.received)note(s,'Boss potion drop: '+def.name+'.');
  }
  function snapshotRoundDeal(s,outcome) {
    if(s.level10DealSettlement&&s.level10DealSettlement.round===s.round)return s.level10DealSettlement.amount;
    var amount=level10DealActive(s)?3:0;s.level10DealSettlement={round:s.round,outcome:outcome,amount:amount};
    if(outcome==='loss'&&amount){addMoney(s,-amount);note(s,'Level 10 deal: paid $3 at round end.');}
    return amount;
  }
  function finishRound(s,playedMomentumDelta) {
    var dealTax=snapshotRoundDeal(s,'win'),potion=potionEffects(s),place=kartModifierPlace(s),drop=Potions&&potionEligible(s)&&s.blindIndex===2&&(!s.potions||!s.potions.blockedReason&&s.potions.inventory.length<potionCapacity(s))?place===null?Math.min(.5,listedLuckMultiplier(s)/10):scaledKartOdds(s,place,[1n,10n]):0;
    if(Array.isArray(drop)&&drop[0]*2n>drop[1])drop=[1n,2n];
    var till=activeBoss(s,'frosted_till')&&s.roundDiscards===0;
    if(till){recordBossEffect(s,'frosted_till','blind-reward-trim');note(s,'The Frosted Till: Blind reward is $1 less with no discards used.');}
    var tollhouse=activeBoss(s,'tollhouse'),lockbox=activeBoss(s,'lockbox'),siding=activeBoss(s,'siding');
    clearJokerFaceDown(s);s.phase='cashout';s.heat=Math.min(10,(Number(s.heat)||0)+1);if(Foods&&Foods.recordBlind(s).ticket)note(s,'Two complete Antes: +1 Food ticket.');s.stats.blindsWon++;s.unusedDiscards=(s.unusedDiscards||0)+s.discards;var lines=[{label:'Blind reward',amount:blindInfo(s).reward-(till?1:0)}],boss=s.blindIndex===2,rentalCost=0;
    if(s.progressionEnabled===true){progressEvent(s,'blind-win',[3,5,10][s.blindIndex]*s.ante,{ante:s.ante,blindIndex:s.blindIndex});if(boss){s.stats.bossesWon++;s.stats.highestAnteDefeated=Math.max(s.stats.highestAnteDefeated,s.ante);}}
    // Rental charges are unconditional, before interest/payout, and can go into
    // debt. Charge before removing any end-round self-destructing rental Joker.
    // https://balatrowiki.org/w/Rental
    s.jokers.forEach(function(j){if(j.rental){const paid=-addMoney(s,-3);rentalCost+=paid;note(s,'Rental: paid '+(kartLive(s)?2*paid+' / 6 race coins':'$3')+' for '+jokerById[j.id].name+'.');}});
    var payJoker=null;function pay(label,amount){if(amount>0){if(s.deckId==='yanma'&&payJoker)amount=yanmaQuant(s,payJoker,'cashout',amount);lines.push({label:label,amount:Math.floor(amount)});}}
    var race=kartLive(s),auth=interestActions.get(s),compoundPaying=!race&&compoundInterestAtCashout(s),checked=!race&&auth?.mints&&auth.physical===1&&auth.before?.phase==='play'&&auth.before.round===s.round,principal=s.money,receipt=race?{hotDogs:cashoutCount(s,'hot_dog')}:captureInterestReceipt(s,principal);
    if(race)delete s.metaCashoutInterest;else if(s.progressionEnabled===true||checked||typedInterest(receipt)||compoundPaying)s.metaCashoutInterest=receipt;
    var enhanced=enhancedDeck(s);if(!race)pay('Remaining hands',s.hands*(s.deckId==='green'?(enhanced?3:2):1));if(s.deckId==='green'){pay('Remaining discards',s.discards*(enhanced?2:1));if(enhanced)pay('Green Deck',1);}else if(!race&&!checked&&!compoundPaying&&(s.progressionEnabled!==true||s.playerLevel>=3))pay('Interest',normalInterest(s,receipt));
    pay('Level 23 bonus',level23RoundBonus(s));pay('Level 35 bonus',metaRoundBonus(s));if(s.deckId==='copper')pay('Copper Deck',enhanced?5:2);pay('Money Potion',potion.roundMoney);
    if(s.jokers.some(function(j){return j.id==='business_account'&&isJokerActive(j)&&activeAtCashout(j);}))pay('Business Account',Math.min(10,Math.floor((s.gold?.units||0)/(100*GOLD_UNIT))));
    // Held-card end-of-round triggers resolve before expiry (the foundation
    // records Gold money in payout lines), unlike cash-out Joker dollar bonuses.
    var roundEndBindings=captureJokerBindings(s),mimes=abilityCount(s,roundEndBindings,'roundEnd','mime');
    var goldRestricted=false,blueRestricted=false,levelOn=cardLevelsActive(s);
    s.hand.forEach(function(c){if(c.debuffed)return;var triggers=1+(c.seal==='red'?1:0)+mimes;
      if(c.enhancement==='gold'){if(lockbox&&triggers>1)goldRestricted=true;var goldBase=3*(lockbox?1:triggers);pay('Held Gold card',levelOn?cardScale(c,goldBase):goldBase);}
      if(c.seal==='green')pay('Held Green Seal',levelOn?cardScale(c,triggers):triggers);
      if(c.seal==='blue'&&s.lastResult.key){if(siding){blueRestricted=true;return;}var p=planets.find(function(p){return p.hand===s.lastResult.key;});for(var t=0;t<triggers;t++)addConsumable(s,p.id);}
    });
    if(goldRestricted)note(s,'The Lockbox: held Gold payouts did not retrigger.');
    if(blueRestricted)note(s,'The Siding: held Blue Seals made no Planets.');
    s.jokers.slice().forEach(function(j){payJoker=null;if(!isJokerActive(j))return;payJoker=j;var label=jokerById[j.id].name;
      if(BUG_GROWTH[j.id]||BUG_WIGGLER[j.id])j.counter=(j.counter||0)+1;
      if(SIX_CONVERT[j.id]&&activeAtCashout(j)){var sixLeft=Math.max(0,SIX_CONVERT[j.id][1]-(j.counter||0)),sixMade=sixLeft>0?sixConvert(s,Math.min(sixLeft,SIX_CONVERT[j.id][0])):0;if(sixMade){j.counter=(j.counter||0)+sixMade;note(s,label+' turned '+sixMade+(sixMade===1?' card':' cards')+' into sixes.');}}
      if(BUG_COIN[j.id]&&activeAtCashout(j)){var bugCoinChitin=bugChitinCount(s);if(bugCoinChitin)pay(label,Math.min(BUG_COIN[j.id][1],BUG_COIN[j.id][0]*bugCoinChitin));}
      if(j.id==='golden_termites'&&activeAtCashout(j)){var goldenSixes=s.cards.filter(function(c){return c.rank===6&&c.enhancement!=='stone';}).length;if(goldenSixes)pay(label,Math.min(8,goldenSixes));}
      switch(j.id){case 'gift':if(activeAtCashout(j))pay(label,1);break;case 'gift_beetle':if(boss){var bossCount=giftBeetleBosses(j);if(bossCount<9)j.counter=bossCount+1;}if(activeAtCashout(j))pay(label,Math.min(10,1+giftBeetleBosses(j)));break;case 'delayed_gratification':if(activeAtCashout(j)&&s.roundDiscards===0)pay(label,2*s.discards);break;case 'golden_joker':if(activeAtCashout(j))pay(label,4);break;case 'cloud_nine':if(activeAtCashout(j))pay(label,s.cards.filter(function(c){return c.rank===9&&c.enhancement!=='stone';}).length);break;case 'rocket':if(boss)j.counter+=2;if(activeAtCashout(j))pay(label,jokerScaling(s,j).money);break;case 'satellite':if(activeAtCashout(j))pay(label,Object.keys(s.planetTypes).length);break;case 'egg':j.sellBonus+=3;break;case 'gift_card':s.jokers.concat(s.consumables).forEach(function(x){x.sellBonus=(x.sellBonus||0)+1;});break;case 'turtle_bean':j.counter--;break;case 'popcorn':j.counter-=4;break;case 'gros_michel':if(!j.eternal&&chance(s,6)){j.remove=true;s.grosMichelExtinct=true;note(s,'Gros Michel went extinct.');}break;case 'cavendish':if(!j.eternal&&chance(s,1000))j.remove=true;break;case 'campfire':if(boss)j.counter=1;break;case 'mail_in_rebate':j.targetRank=int(s,13)+2;break;case 'castle':j.targetSuit=pick(s,SUITS);break;case 'ancient_joker':j.targetSuit=pick(s,SUITS.filter(function(whichSuit){return whichSuit!==j.targetSuit;}));break;case 'the_idol':retargetIdol(s,j);break;case 'caterpillar':j.counter++;break;case 'firefly':var chitin=s.cards.filter(function(c){return c.enhancement==='chitin';}).length;if(activeAtCashout(j)&&chitin)pay(label,Math.min(6,chitin));break;case 'invisible_joker':j.counter++;break;case 'mire_snail':if(activeAtCashout(j))pay(label,Math.min(3,s.discards));break;case 'red_ribbon':if(activeAtCashout(j))pay(label,Math.min(3,s.hands));break;case 'to_do_list':j.targetHand=pick(s,availableHandKeys(s));break;}});
    payJoker=null;s.jokers.forEach(function(j){if(j.perishable){j.perishTally=Math.max(0,(j.perishTally===undefined?5:j.perishTally)-1);if(j.perishTally===0)j.permanentDisabled=true;}});
    s.jokers=s.jokers.filter(function(j){return j.eternal||!j.remove&&!((j.id==='popcorn'||j.id==='turtle_bean')&&j.counter<=0);});
    if(boss){s.tags=s.tags.filter(function(t){if(t.id==='investment'){pay('Investment Tag',25);return false;}return true;});if(s.deckId==='anaglyph'){grantTag(s,'double',true);if(enhanced)grantTag(s,'double',true);}}
    if(dealTax)lines.push({label:'Level 10 deal',amount:-dealTax});
    if(Foods)lines=Foods.payout(s,lines,receipt.hotDogs||0);
    // The race rule replaces the whole unused-hand schedule. Food/Tollhouse
    // can still affect their other native lines, never the four-coin rate.
    if(race){if(s.hands>0)lines.splice(1,0,{label:'Remaining hands',amount:s.hands*2});}
    else if(tollhouse)lines.forEach(function(line){if(line.label==='Remaining hands'&&line.amount>2){line.amount=2;note(s,'The Tollhouse: remaining hands capped at $2.');}});
    if(s.deckId==='inflated')lines=lines.map(function(l){return l.amount>0&&l.label!=='Interest'?{label:l.label,amount:Math.floor(l.amount/3)}:l;}).filter(function(l){return l.amount!==0;});s.payout={lines:lines,total:lines.reduce(function(n,l){return n+l.amount;},0)};if(rentalCost)s.payout.rentalCost=rentalCost;if(checked||(!race&&compoundPaying))markInterest(s,receipt,interestState(s,true).bumps,principal,compoundPaying);note(s,'Blind defeated. Cashout: '+(race?2*s.payout.total+' race coins':'$'+s.payout.total)+'.');
    if(s.potionBossDisable)delete s.potionBossDisable;
    receiveBossPotionDrop(s,drop);
    // Include the winning comparison once, together with the blind completion.
    advanceMomentum(s,playedMomentumDelta??0,playedMomentumDelta!==undefined,true);
    if(race){
      s.kart.place=Kart.nextPlace(s.kart.place,Math.max(1,s.roundHands),s.kart.activeMs-s.kart.splitMs);
      s.kart.splitMs=null;
      if(boss&&s.ante===s.kart.winAnte)s.kart=Kart.flag(s.kart);
    }
  }
  function activeFairy(s) {return s.jokers.find(function(j){return j.id==='fairy_joker'&&isJokerActive(j);});}
  function rescueCards(s) {return s.hand.length||s.drawPile.length||s.discardPile.length;}
  function rescueBones(s) {return s.score>=s.target/4&&s.jokers.find(function(j){return j.id==='mr_bones'&&isJokerActive(j);});}
  function consumeFairy(s) {var j=activeFairy(s);return !!j&&destroyJoker(s,j);}
  function markBlindLoss(s) {s.phase='lost';s.heat=0;delete s.kartFinish;if(s.momentum)delete s.momentum;clearCinemaVouchers(s);resetEternalCampfire(s);snapshotRoundDeal(s,'loss');if(kartOpen(s))exitKart(s,false);}
  function abandon(s) {phase(s,['select','play','cashout','shop','pack'],true);if(s.phase==='play')snapshotRoundDeal(s,'loss');if(interestOwn(s.payout,'bankrollInterest'))abandonMarkedInterest(s);if(kartOpen(s))exitKart(s,false);retireRankInterest(s);delete s.rankShop;if(s.rankBossSkip&&s.rankBossSkip.spent!==true)delete s.rankBossSkip;delete s.kartFinish;s.phase='lost';if(s.momentum)delete s.momentum;clearCinemaVouchers(s);resetEternalCampfire(s);s.abandoned=true;note(s,'Run abandoned at Ante '+s.ante+'.');}
  function canContinueBlind(s) {return s.hands>0&&(s.hand.length>0||s.drawPile.length>0);}
  function maybeLose(s,playedMomentumDelta) {
    if(canContinueBlind(s))return;
    var bones=rescueBones(s);
    if(bones){note(s,'Mr. Bones prevented defeat.');finishRound(s,playedMomentumDelta);destroyJoker(s,bones);return;}
    if(rescueCards(s)&&consumeFairy(s)){
      resetEternalCampfire(s);s.hands=3;
      if(playedMomentumDelta!==undefined)advanceMomentum(s,playedMomentumDelta,true);
      if(!s.hand.length){if(!s.drawPile.length){s.drawPile=shuffle(s,s.discardPile);s.discardPile=[];}refill(s,s.roundHands>0);}
      note(s,'Fairy Joker rescued this Blind: 3 more hands.');return;
    }
    markBlindLoss(s);note(s,'Run ended at Ante '+s.ante+'.');
  }
  // Optional transient battery input is NOT part of Frenzy's strict context or a save.
  // Invalid/unavailable input contributes zero; never trust cached run.playerLevel.
  function finalBatteryChips(value,actualLevel){try{
    if(!Number.isInteger(actualLevel)||actualLevel<10||actualLevel>100||!value||Object.getPrototypeOf(value)!==Object.prototype)return 0;
    var keys=Reflect.ownKeys(value);if(keys.length!==2||keys.indexOf('emeraldLevel')<0||keys.indexOf('batteryPercent')<0)return 0;
    var e=Object.getOwnPropertyDescriptor(value,'emeraldLevel'),b=Object.getOwnPropertyDescriptor(value,'batteryPercent');
    if(!e||!b||!e.enumerable||!b.enumerable||!Object.prototype.hasOwnProperty.call(e,'value')||!Object.prototype.hasOwnProperty.call(b,'value'))return 0;
    return Number.isInteger(e.value)&&e.value>=2&&e.value<=50&&Number.isInteger(b.value)&&b.value>=0&&b.value<=100?b.value:0;
  }catch(_){return 0}}
  function lastHandEffect(s){return s.hands===0||has(s,'sdrawkcab_rekoj');}
  function paraPlay(s,qualification){
    if(!qualification||!has(s,'para_biddybud'))return;
    function explain(text){note(s,text);if(s.lastResult.lines.length<250)s.lastResult.lines.push(text);}
    if(s.jokers.length>=summary(s).jokerSlots||s.jokerReserve?.length){explain('Para-BiddyBud: no free Joker slot. No $33 was charged.');return;}
    var reward=randomJoker(s,'legendary');addJoker(s,reward.id);addMoney(s,-33);explain('Para-BiddyBud created '+reward.name+' · −$33.');
  }
  function play(s,ids,options,battery,adderHidden,answers,vibravaLevel) {yanmaNativeEngine.begin(s,practiceRuns.has(s));let yanmaCompleted=false;try{const result=(function(){
    // Legacy two-argument callers never gain Frenzy scoring authority from a
    // cached run level. The app supplies the actual profile level and one clock.
    var context=null,actualLevel;if(options!==undefined){check(Frenzy,'Load the Frenzy model before the engine.');context=Frenzy.context(options);actualLevel=context.actualLevel;if(context.actualLevel<33&&!physicalJoker(s,'eelecktrik_joker')&&!s.chargeFrenzy&&!s.dialgaBurst)context=null;}
    phase(s,['play']);check(s.hands>0,'No hands remain.');var cards=selected(s,ids,s.hand,selectionLimit(s,actualLevel),1);checkSagaSelection(s,cards);yanmaNativeEngine.selection(s,cards);
    // Study Deck: every played card answers its question before anything scores.
    if(isStudyRun(s)){var studyWrongBefore=studyWrongCount(s);studyGrade(s,cards,answers);if(studyWrongCount(s)!==studyWrongBefore)s.target=Math.max(s.target,blindInfo(s).target);}
     // lastResult remains on the table between blinds. Only compare within this one.
     const tracksMomentum=momentumRun(s),previous=tracksMomentum&&s.roundHands>0?s.lastResult?.total:undefined;
     // Snapshot the distinct submitted physical cards, not the scoring subset
     // and not the Gold/Paper/Emerald cards after scoring mutates them.
     var para=cards.length===6&&new Set(cards.map(c=>String(c.id))).size===6&&cards.every(c=>c.rank===3&&!hasNativeCardModifier(c,'enhancement')&&c.paper!==true&&(hasNativeCardModifier(c,'edition')||c.emeraldLayers>0));
     var r=evaluateRun(s,cards);if(s.jokers.some(function(j){return j.id==='adder';}))r.adderChips=adderChips(s,adderHidden);
    if(s.levels[r.key]===undefined&&(['double_triple','six','three_pairs','quad_house','seven_straight','seven','eight_flush','eight_straight'].indexOf(r.key)>=0))s.levels[r.key]=1;
    var forbidden=activeBoss(s,'psychic')&&cards.length!==5?'The Psychic requires exactly 5 cards.':activeBoss(s,'eye')&&s.roundTypes[r.key]?'The Eye forbids repeating a poker hand.':activeBoss(s,'mouth')&&s.firstRoundHand&&s.firstRoundHand!==r.key?'The Mouth only allows '+HANDS[s.firstRoundHand][0]+'.':null;
    check(!activeBoss(s,'cerulean_bell')||ids.indexOf(s.forcedCardId)>=0,'Include the card selected by Cerulean Bell.');
    if(activeBoss(s,'crimson_heart')){s.jokers.forEach(function(j){j.disabled=false;});var candidates=s.jokers.filter(isJokerActive);if(candidates.length){pick(s,candidates).disabled=true;recordBossEffect(s,'crimson_heart','joker-disabled');}applyDebuffs(s,true);}
    // Freeze physical order/UID bindings once after Crimson Heart, not counters.
    var handBindings=captureJokerBindings(s);
    // Freeze eligibility, not suits or counters: the 50th physical Club unlocks
    // NEXT hand. A copied terminal borrows its effect, never its challenge growth.
    handBindings.evolved=handBindings.bindings.filter(function(b){return b&&b.ability&&suitEvolution(b.ability)&&evolutionInfo(b.ability).evolved;}).map(function(b){return b.source.uid;});
    // Obelisk compares against history BEFORE this hand increments its count.
    r.previousCount=s.stats.handCounts[r.key]||0;r.previousMax=Object.keys(HANDS).reduce(function(n,key){return Math.max(n,s.stats.handCounts[key]||0);},0);
    r.matadorPaid={};r.bossTriggered=!!forbidden;if(forbidden)recordBossEffect(s,s.bossId,'hand-prohibited');
    var gamingHp=potionEffects(s).gamingHP,gamingDead=false;
    if(gamingHp!==null){var remainingHp=Math.max(0,gamingHp-cards.length);s.potions=Potions.patchActiveHp(s.potions,remainingHp,s.potionNow);gamingDead=remainingHp===0;}
    s.hands--;s.roundHands++;s.stats.handsPlayed++;s.stats.cardsPlayed=(s.stats.cardsPlayed||0)+cards.length;s.stats.handCounts[r.key]=(s.stats.handCounts[r.key]||0)+1;s.roundTypes[r.key]=(s.roundTypes[r.key]||0)+1;if(!s.firstRoundHand)s.firstRoundHand=r.key;
    // One committed selection, not scoring cards/retriggers. Keep this before
    // hand-level / win receipts, and before Gaming death ends the active potion.
     progressEvent(s,'hand-play',cards.length,cards.length===8?{cards:8}:cards.length===7?{cards:7,dolphin:true}:cards.length===6&&(actualLevel??s.playerLevel??0)<35?{cards:6,sagaSix:true}:{cards:cards.length});
    if(activeBoss(s,'ox')&&r.key===s.oxHand){if(raceCash(s)>0)r.bossTriggered=true;if(raceCash(s)!==0)recordBossEffect(s,'ox','bank-reset');emptyRunCash(s);}if(activeBoss(s,'tooth')){addMoney(s,-cards.length);recordBossEffect(s,'tooth','played-card-loss');}
    var emeraldCards=[],thornVictims=new Set();
    // The app passes the level from the saved profile, frozen here for the whole hand.
    // Practice, tutorial and callers without a level never have Vibrava.
    var vibravaModel=globalThis.BOVibrava,vibrava=vibravaModel&&vibravaModel.percent(vibravaLevel)&&!practiceRuns.has(s)&&!isTutorialRun(s)&&!isLabMarked(s)?{model:vibravaModel,level:vibravaLevel,own:0,retriggers:0}:null;
    s.lastResult=forbidden?{name:r.name,key:r.key,handLevel:s.levels[r.key],chips:0,mult:0,total:0,lines:[forbidden,'Hand consumed: scores 0.']}:scoreHand(s,cards,r,handBindings,context,finalBatteryChips(battery,actualLevel),cardModifierCap(actualLevel),emeraldCards,thornVictims,vibrava);
    if(vibrava&&vibrava.retriggers)s.lastResult.vibrava={level:vibrava.level,own:vibrava.own,retriggers:vibrava.retriggers};
    if(forbidden&&Foods)Foods.score(s,foodView(s,cards,r.indices.map(function(i){return cards[i];}),s.hand.filter(function(c){return cards.indexOf(c)<0;}),r,false),0,0);
    if(forbidden&&context){s.lastResult.scoringTriggers=0;s.lastResult.scoringCards=[];s.lastResult.frenzy=commitFrenzy(s,context,0,[]);}
    if(s.deckId==='negative'){var negTotal=s.lastResult.total,negDivided=Math.floor(negTotal/10);s.lastResult.lines=s.lastResult.lines.concat(['Negative Deck: score ÷10 ('+negTotal+' → '+negDivided+').']);s.lastResult.total=negDivided;}
    s.score=finite(s.score+s.lastResult.total);s.stats.bestHand=Math.max(s.stats.bestHand,s.lastResult.total);
    cards.forEach(function(c){if(s.antePlayed.indexOf(c.id)<0)s.antePlayed.push(c.id);c.faceDown=false;});
    var playedIds=cards.map(function(c){return c.id;});s.hand=s.hand.filter(function(c){return playedIds.indexOf(c.id)<0;});cards.forEach(function(c){if(s.cards.some(function(x){return x.id===c.id;}))s.discardPile.push(c);});
    if(thornVictims.size){const victims=cards.filter(c=>thornVictims.has(c)&&s.cards.includes(c));if(victims.length){destroyCards(s,victims);if(s.lastResult.lines.length<250)s.lastResult.lines.push('Thorny: destroyed '+victims.length+' neighboring card(s).');}}
    // Count only actual end-of-hand Glass breaks, never cards already destroyed
    // by Sixth Sense or another effect earlier in this hand.
    var broken=cards.filter(function(c){return !forbidden&&!c.debuffed&&c.enhancement==='glass'&&s.cards.some(function(x){return x.id===c.id;})&&chance(s,4);});s.lastResult.glassBroken=broken.length;if(broken.length)s.lastResult.lines.push(broken.length+' Glass card(s) broke.');
    // After the original Glass dice. Dual-layer cards can roll both, but are
    // destroyed physically once. No roll for Sixth Sense or non-scoring cards.
    if(emeraldCards.length){var emeraldBroken=emeraldCards.filter(function(c){return s.cards.some(function(x){return x.id===c.id;})&&random(s)<1/10;});s.lastResult.emeraldBroken=emeraldBroken.length;if(emeraldBroken.length)s.lastResult.lines.push(emeraldBroken.length+' Emerald card(s) broke.');emeraldBroken.forEach(function(c){if(broken.indexOf(c)<0)broken.push(c);});}
    if(broken.length)destroyCards(s,broken);
    s.jokers.forEach(function(j){if(!isJokerActive(j))return;if(j.id==='ice_cream')j.counter-=5;if(j.id==='seltzer')j.counter--;});s.jokers=s.jokers.filter(function(j){return j.eternal||!((j.id==='ice_cream'||j.id==='seltzer')&&j.counter<=0);});
    ownedJokerRows(s).forEach(function(j){if(j.id==='high_quality_water'&&--j.counter===0&&destroyJoker(s,j))note(s,'High-Quality Water self-destructed.');});
    note(s,r.name+': '+s.lastResult.total+' Chips.');
    // Forbidden hands emit only Matador cash, never independent scoring or editions.
    if(forbidden)eachAbility(s,handBindings,'independent',function(j,b){if(j.id==='matador')payMatador(s,r,b,s.lastResult.lines);});
    if(gamingDead){s.potions=Potions.endActive(s.potions,s.potionNow,'gaming-death');markBlindLoss(s);if(s.potionBossDisable)delete s.potionBossDisable;note(s,'Gaming Potion: 0 HP. Run lost before Boss rewards.');return;}
    if(!forbidden)paraPlay(s,para);
     if(Foods)foodRefund(s,Foods.afterScore(s,{total:s.lastResult.total,target:s.target,score:s.score,legal:!forbidden},count(s,'hot_dog')));
    if(!forbidden)coinCofferWindow(s);
    s.jokers.forEach(function(j){if(!isJokerActive(j))return;if((j.jlevel||1)>=20){j.xp=0;return;}j.xp=(j.xp||0)+1;if(j.xp>=3){j.xp-=3;j.jlevel=(j.jlevel||1)+1;if(j.jlevel>=20)j.xp=0;note(s,jokerById[j.id].name+' reached Lv'+j.jlevel+'.');}});
    if(curseOf(s)?.id==='glass_jokers'){s.jokers.slice().forEach(function(j){if(j.eternal||j.id===KART_JOKER)return;if(chance(s,6)){destroyJoker(s,j);note(s,'Glass Jokers: '+jokerById[j.id].name+' broke.');}});refresh(s);}
    const delta=!tracksMomentum?undefined:!Number.isFinite(previous)?0:s.lastResult.total>previous?20:s.lastResult.total<previous/2?-10:0;
    if(s.score>=s.target){finishRound(s,delta);return;}
    if(activeBoss(s,'hook')){var victims=shuffle(s,handInDrawOrder(s)).slice(0,2);discardCards(s,victims,false);if(victims.length)recordBossEffect(s,'hook','forced-discard');}
     const unsettled=refill(s,true,delta);mirrorCopy(s,cards);maybeLose(s,unsettled);
  
}).call(this);yanmaCompleted=true;return result;}finally{yanmaNativeEngine.end(s,yanmaCompleted);}}
  function discardCards(s,cards,trigger) {
    if(trigger){var discardBindings=captureJokerBindings(s);eachAbility(s,discardBindings,'discard',function(j){switch(j.id){case 'green_joker':j.counter=Math.max(0,j.counter-1);break;case 'double_green_joker':j.counter=Math.max(0,j.counter-2);break;case 'faceless_joker':if(cards.filter(function(c){return face(s,c);}).length>=3)addMoney(s,5);break;case 'mail_in_rebate':addMoney(s,5*cards.filter(function(c){return c.rank===j.targetRank&&c.enhancement!=='stone';}).length);break;case 'ramen':j.counter=Math.max(1,j.counter-cards.length*0.01);break;case 'castle':j.counter+=3*cards.filter(function(c){return suit(c,j.targetSuit,s);}).length;break;case 'hit_the_road':j.counter+=0.5*cards.filter(function(c){return c.rank===11&&c.enhancement!=='stone';}).length;break;case 'yorick':j.discarded=(j.discarded||0)+cards.length;while(j.discarded>=23){j.discarded-=23;j.counter++;}break;case 'burnt_joker':if(s.roundDiscards===1)level(s,evaluateRun(s,cards).key,1);break;case 'trading_card':if(s.roundDiscards===1&&cards.length===1){destroyCards(s,cards);addMoney(s,3);}break;}});
      cards.forEach(function(c){if(c.seal==='purple'&&!c.debuffed)addConsumable(s,randomConsumable(s,'tarot').id);if(c.seal==='green'&&!c.debuffed)addMoney(s,2);});s.jokers=s.jokers.filter(function(j){return j.eternal||!(j.id==='ramen'&&j.counter<=1);});}
    var ids=cards.map(function(c){return c.id;});s.hand=s.hand.filter(function(c){return ids.indexOf(c.id)<0;});cards.forEach(function(c){c.faceDown=false;if(s.cards.some(function(x){return x.id===c.id;}))s.discardPile.push(c);});
  }
  function discard(s,ids,options) {phase(s,['play']);check(s.discards>0,'No discards remain.');var cards=selected(s,ids,s.hand,selectionLimit(s,selectionActualLevel(options),'discard'),1);checkSagaSelection(s,cards);s.discards--;s.roundDiscards++;s.heat=0;if(s.roundDiscards===1&&raceCash(s)>=1&&activeBoss(s,'tally_clerk')){addMoney(s,-1);recordBossEffect(s,'tally_clerk','first-discard-fee');note(s,'The Tally Clerk: paid $1 for the first discard.');}s.stats.discardsUsed++;s.stats.cardsDiscarded=(s.stats.cardsDiscarded||0)+cards.length;discardCards(s,cards,true);if(Foods)foodRefund(s,Foods.discard(s,cards.length,count(s,'hot_dog')));
    if(cards.length>=3&&s.drawPile.length>1&&activeBoss(s,'tide_gate')){var top=s.drawPile[s.drawPile.length-1];if(top.enhancement!=='stone'&&top.rank>=11){s.drawPile.unshift(s.drawPile.pop());recordBossEffect(s,'tide_gate','draw-bottom');note(s,'The Tide Gate: moved the top card to the bottom of the draw pile.');}}
    coinCofferWindow(s);refill(s,false);maybeLose(s);note(s,'Discarded '+cards.length+' card(s).');}
  // https://balatrowiki.org/w/Card_modifiers#Appearance_rates
  // Natural Negative stays 0.3%; Hone/Glow replace, rather than multiply each other.
  function editionWeights(s,kind) {
    // Illusion's sourced total is 20%, independent of Hone/Glow. The exact
    // conditional edition split is unverified: retain the old 3:20:20 ratio,
    // rather than inventing/claiming vanilla weights. No Illusion => plain.
    if(kind==='shop_card')return owned(s,'illusion')?{negative:0.002,poly:0.2*3/43,holo:0.2*19/43,foil:0.2*18/43,ghost:0.2*2/43,prism:0.2*1/43,base:0.8-0.002}:{negative:0.002,ghost:0,prism:0,poly:0,holo:0,foil:0,base:0.998};
    var boost=owned(s,'glow_up')?4:owned(s,'hone')?2:1,n=kind==='standard'?2:owned(s,'negatomical')?12:owned(s,'negatimic')?6:3,p=kind==='standard'?12*boost:6*boost-3,h=(kind==='standard'?28:14)*boost,f=(kind==='standard'?40:20)*boost,g=kind==='standard'?2:3,pr=kind==='standard'?1:1.5;
    return {negative:n/1000,poly:p/1000,holo:h/1000,foil:f/1000,ghost:g/1000,prism:pr/1000,base:Math.max(0,1000-n-p-h-f-g-pr)/1000};
  }
  function edition(s,kind) {var weights=editionWeights(s,kind),r=random(s),end=0,ids=['negative','prism','ghost','poly','holo','foil'];for(var i=0;i<ids.length;i++){end+=weights[ids[i]];if(r<end)return ids[i];}return null;}
  // Wheel/Aura guaranteed-edition weights, not the natural shop distribution.
  function effectEdition(s) {var r=random(s);return r<0.5?'foil':r<0.85?'holo':'poly';}
  function packItem(s) {var pool=PACKS.filter(function(p){return p.type!=='bug';}),weight=function(p){return p.type==='rune'&&owned(s,'rune_merchant')?p.weight*2:p.weight;},total=pool.reduce(function(n,p){return n+weight(p);},0),roll=random(s)*total;for(var i=0;i<pool.length;i++){roll-=weight(pool[i]);if(roll<0)return pool[i];}return pool[pool.length-1];}
  // v19-13: one in ten shops carries a Bug Pack. Exactly one roll per shop
  // visit, so the family's three sizes cannot multiply the chance, and the
  // ordinary pack slots never produce one (see packItem).
  // Buggstatic doubles the chance and Buggy Friends quadruples it; the second
  // supersedes the first instead of stacking, exactly like Negatimic/Negatomical.
  function bugPackRoll(s) {return random(s)<(owned(s,'buggy_friends')?0.4:owned(s,'buggstatic')?0.2:0.1);}
  function bugPackPick(s) {var pool=PACKS.filter(function(p){return p.type==='bug';}),total=pool.reduce(function(n,p){return n+p.weight;},0),roll=random(s)*total;for(var i=0;i<pool.length;i++){roll-=pool[i].weight;if(roll<0)return pool[i];}return pool[pool.length-1];}
  // The shop's real edition odds for a Joker, read from the same weights the
  // shop rolls with. The UI renders these numbers and never re-derives them, so
  // a number on screen can never disagree with the roll.
  // v19 item 9: rolling a Joker's edition with Materials. The roll uses the
  // same edition() the shop uses, so the odds shown are the odds rolled. A roll
  // can only keep or raise the edition: a tie or a worse result changes nothing.
  function editionRank(ed) {return ed==='negative'?6:ed==='prism'?5:ed==='ghost'?4:ed==='poly'?3:ed==='holo'?2:ed==='foil'?1:0;}
  // The unconditional shop odds: one roll can also come up with no edition at
  // all, which is a miss. Same numbers as the shop readout, on purpose.
  function editionRollTable(s) {var w=editionWeights(s,'joker');
    return {foil:w.foil,holo:w.holo,poly:w.poly,negative:w.negative,ghost:w.ghost,prism:w.prism,none:w.base};}
  function findJokerUid(s,uid) {var rows=s&&s.jokers;if(!Array.isArray(rows))return null;
    for(var i=0;i<rows.length;i++)if(rows[i]&&rows[i].uid===uid)return rows[i];return null;}
  function editionRollPreview(s,uid) {
    var j=findJokerUid(s,uid);if(!j)return {ok:false,reason:'missing'};
    var from=j.edition||'none',rolled=edition(s,'joker')||'none';
    if(editionRank(from)>=6)return {ok:false,reason:'top',from:from};
    var improved=editionRank(rolled)>editionRank(from);
    return {ok:true,from:from,rolled:rolled,to:improved?rolled:from,improved:improved};
  }
  function applyEdition(s,uid,to) {
    var j=findJokerUid(s,uid);if(!j)return false;
    var from=j.edition||'none',next=to||'none';
    if(next===from)return true;
    j.price=(j.price||0)+jokerEditionCost(next==='none'?null:next)-jokerEditionCost(from==='none'?null:from);
    if(next==='none')delete j.edition;else j.edition=next;
    try{refresh(s);}catch(_){}
    return true;
  }
  function shopEditionOdds(s) {var w=editionWeights(s,'joker');return {foil:w.foil,holo:w.holo,poly:w.poly,negative:w.negative,ghost:w.ghost,prism:w.prism,none:w.base};}
  function shopDollarPrice(s,base) {if(base===0)return 0;var p=Math.max(0,base-(s.progressionEnabled===true&&s.playerLevel>=24?1:0));p=p>0&&levelBenefit(s,46)?Math.max(1,Math.floor(p*0.9)):p;return s.deckId==='critical'?p*2:p;}
  function bossRerollCost(s) {var p=shopDollarPrice(s,10);return curseOf(s)?.id==='shop_tax'?Math.max(1,Math.floor(p*1.25)):p;}
  function price(s,base) {var mult=owned(s,'liquidation')?0.5:owned(s,'clearance_sale')?0.75:1;if(curseOf(s)?.id==='shop_tax')mult*=1.25;var sk=skillFx(s);if(sk&&sk.shopDiscountPct)mult*=Math.max(0,1-sk.shopDiscountPct/100);return Math.max(1,Math.floor(base*mult));}
  // Omitted payment is native Bank. Explicit Bank accepts old inert level hints;
  // no other source (including Card), inherited source or source getter can pay.
  function bankPayment(payment) {
    if(payment===undefined)return;
    var d=payment&&typeof payment==='object'&&!Array.isArray(payment)&&Object.getOwnPropertyDescriptor(payment,'source');
    check(d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value')&&d.value==='bank','Only Bank payments are supported.');
  }
  function bankAfter(s,amount,cents) {return cents===null? s.money-amount:BankrollPricing.debit(s.money,cents);}
  function kartCharge(amount,cents,shop){
    var exact=cents??Math.round(amount*100);
    check(interestNat(exact)&&exact/100===amount,'The race price cannot be expressed in exact cents.');
    if(shop)return Kart.shopCoins(exact);
    check(exact%50===0,'Non-Shop race prices must use whole coins.');return exact/50;
  }
  function canPay(s,amount,cents,shop=true) {try{return kartLive(s)?s.kart.coins>=kartCharge(amount,cents,shop):bankAfter(s,amount,cents)>=-creditLimit(s);}catch(_){return false;}}
  function payFor(s,amount,payment,cents,shop=false) {
    bankPayment(payment);check(Number.isFinite(amount)&&amount>=0,'Invalid purchase price.');
    if(kartLive(s)){
      var coins=kartCharge(amount,cents,shop);
      check(s.kart.coins>=coins,'Not enough race coins.');addRaceCoins(s,-coins);amount=coins/2;
    }else{
      var after=bankAfter(s,amount,cents===undefined?null:cents);check(after>=-creditLimit(s),'Not enough money.');s.money=after;
    }
    if(s.phase==='shop')progressEvent(s,'shop-spend',amount,{dollars:amount});
  }
  function shopTender(payment){
    if(payment===undefined)return 'bank';
    var d=payment&&typeof payment==='object'&&!Array.isArray(payment)&&Object.getOwnPropertyDescriptor(payment,'source');
    check(d&&d.enumerable&&Object.prototype.hasOwnProperty.call(d,'value'),'Invalid shop payment source.');
    if(d.value==='gold'){check(dataFields(payment,['source']),'Invalid Gold payment fields.');return 'gold';}
    bankPayment(payment);return 'bank';
  }
  function goldUnits(quote){
    var cents=quote.cents??Math.round(quote.price*100);
    check(interestNat(cents,Math.floor(Number.MAX_SAFE_INTEGER/(GOLD_PER_DOLLAR/100)))&&cents/100===quote.price,'The Gold price cannot be expressed in exact cents.');return cents*(GOLD_PER_DOLLAR/100);
  }
  function goldPriceText(units){return (units/GOLD_UNIT).toFixed(1);}
  function payOffer(s,quote,payment) {
    check(!quote.coinLocked,'This Joker has not been coin-unlocked.');
    if(shopTender(payment)==='bank'){payFor(s,quote.price,payment,quote.cents,true);return;}
    check(physicalJoker(s,'pickaxe_joker'),'Gold needs an owned Pickaxe Joker.');
    var units=goldUnits(quote),gold=s.gold;
    check((gold?.units||0)>=units,'Not enough Gold.');if(units)gold.units-=units;
  }
  function paidPriceText(quote,payment){return shopTender(payment)==='gold'?goldPriceText(goldUnits(quote))+' Gold':quote.source==='race-coins'?quote.coins+' race coins':'$'+(quote.priceText===null?quote.price:quote.priceText); }
  function exactDollars(cents) {var digits=String(cents).padStart(3,'0');return digits.slice(0,-2)+'.'+digits.slice(-2);}
  function offerQuote(s,item) {
    var mark=readBankrollMark(item),deal=readDeal(item),visit=readBuyTwo(s);
    if(isJokerCoinLocked(s,item))return {coinLocked:true,price:null,cents:null,referenceCents:null,affordable:false,priceText:null,referenceText:null};
    var amount=nativeOfferPrice(s,item),cents=null,referenceCents=null;
    if(mark){var q=BankrollPricing.quote(amount*100,mark);cents=q.cents;referenceCents=q.referenceCents;amount=cents/100;}
    if(deal&&amount>0){var before=cents??Math.round(amount*100);cents=BankrollPricing.dealCents(before,deal);referenceCents=referenceCents??before;amount=cents/100;}
    // The third shop card of a Buy 2, get 1 free visit. An already free card never uses it up.
    var free=!!visit&&visit.paid===2&&!visit.used&&amount>0&&!item.sold&&shopKind(item)==='shelf';
    if(free){referenceCents=referenceCents??Math.round(amount*100);cents=0;amount=0;}
    check(Number.isFinite(amount)&&amount>=0,'Invalid purchase price.');
    var quote={price:amount,cents:cents,referenceCents:referenceCents,affordable:canPay(s,amount,cents),priceText:cents===null?null:exactDollars(cents),referenceText:referenceCents===null?null:exactDollars(referenceCents)};
    if(free)quote.buyTwoFree=true;
    if(kartLive(s)){quote.source='race-coins';quote.coins=kartCharge(amount,cents,true);}
    return quote;
  }
  // After a shop card changed hands: a paid one counts; the free one closes the deal and keeps any Food coupon.
  function settleShopCard(s,item,quote){
    var d=readBuyTwo(s);if(d&&quote.buyTwoFree)d.used=true;else if(d&&quote.price>0&&d.paid<2)d.paid++;
    if(!quote.buyTwoFree)spendFoodCoupon(s,item);
  }
  function shopOfferQuote(s,kind,index,payment,observation) {
    check(s&&s.shop,'Choose an available shop offer.');
    var i=kind==='voucher'?voucherStock(s,index):kind==='pack'?s.shop.packs[index]:kind==='item'||kind==='item-use'?s.shop.items[index]:null;
    if(shopTender(payment)==='bank'){
      if(kartLive(s)&&(kind==='reroll'||kind==='boss')){
        var amount=kind==='boss'?bossRerollCost(s):momentumFreeReroll(s)?0:s.shop.rerollCost;
        return {source:'race-coins',price:amount,priceText:null,coins:kartCharge(amount,null,kind==='reroll'),affordable:canPay(s,amount,null,kind==='reroll')};
      }
      check(i,'Choose an available shop offer.');return offerQuote(s,i);
    }
    if(!physicalJoker(s,'pickaxe_joker')||!(i||kind==='reroll')||kind==='reroll'&&rankFreeReroll(s))return null;
    var q=i?offerQuote(s,i):{price:s.shop.rerollCost,cents:null},units=q.coinLocked?null:goldUnits(q);
    return {units:units,affordable:units!==null&&!i?.sold&&goldState(s,observation).units>=units,priceText:units===null?null:goldPriceText(units)};
  }
  // Read-only live-price/consent snapshot. Never hydrate the caller or draw RNG.
  function purchaseQuote(s,kind,index,payment,observation) {
    check(validateRunVersion(s),'Invalid purchase run version/mode.');validateLegacyWallet(s);validatePassiveMoney(s);
    var n=clone(s);if(rankRewardSources.has(s))rankRewardSources.set(n,rankRewardSources.get(s));hydrate(n);var item,amount,label,q;
    if(kind==='item'||kind==='item-use'){phase(n,['shop']);check(Number.isInteger(index)&&n.shop.items[index]&&!n.shop.items[index].sold,'Choose an available shop item.');item=n.shop.items[index];if(kind==='item-use')check(consumableById[item.id]&&['tarot','planet','rune'].indexOf(item.type)>=0&&consumableById[item.id].type===item.type,'Only shop Tarot, Planet and Rune cards can be used immediately.');q=offerQuote(n,item);label=item.name;}
    else if(kind==='pack'){phase(n,['shop']);check(Number.isInteger(index)&&n.shop.packs[index]&&!n.shop.packs[index].sold,'Choose an available pack.');item=n.shop.packs[index];check(packById[item.id],'Unknown Booster Pack.');q=offerQuote(n,item);label=item.name;}
    else if(kind==='voucher'){phase(n,['shop']);item=voucherStock(n,index);check(item&&!item.sold&&voucherById[item.id]&&!owned(n,item.id),'No voucher is available.');check(!lapVoucherBlocked(n,item.id),'Ante-reducing vouchers are unavailable in this run mode.');check(!UPGRADES[item.id]||owned(n,UPGRADES[item.id]),'Buy the first-tier voucher first.');q=offerQuote(n,item);label=item.name;}
    else if(kind==='reroll'){phase(n,['shop']);amount=n.shop.rerollCost;label='Shop reroll';}
    else if(kind==='boss'){phase(n,['select','shop']);check(owned(n,'directors_cut')||owned(n,'retcon'),"Director's Cut or Retcon is required.");check(owned(n,'retcon')||!n.bossRerolled,'The Boss has already been rerolled this Ante.');amount=bossRerollCost(n);label='Boss reroll';}
    else check(false,'Unknown run-cash purchase.');
    if(q){check(!q.coinLocked,'This Joker has not been coin-unlocked.');amount=q.price;}
    const tender=shopTender(payment),surge=kind==='reroll'&&tender==='bank'&&momentumFreeReroll(n);
    if(surge)amount=0;
    check(Number.isFinite(amount)&&amount>=0,'Invalid purchase price.');
    // Ignore heartbeat clocks, XP mirrors and log text, but fence every purchase
    // price, inventory, RNG, phase, capacity, purse and native credit dependency.
    var token=JSON.stringify([n._uiId||null,n.deckId,n.stake,kind,index===undefined?null:index,n.phase,n.ante,n.round,n.blindIndex,n.rng,n.nextId,n.progressionEnabled===true,n.playerLevel||null,n.money,n.wallet||null,n.shop,n.foods||null,n.vouchers,n.jokers,n.jokerReserve||[],n.consumables,n.coinUnlocks||[],n.jokerSlots,n.consumableSlots,n.bossRerolled===true,n.bossId]);
    if(kind==='item-use')token=JSON.stringify([token,n.cards,n.levels,n.lastConsumable,n.tarotsUsed,n.planetTypes]);
    if(n.cinemaVouchers)token=JSON.stringify([token,n.cinemaVouchers]);
    if(n.rankShop)token=JSON.stringify([token,n.rankShop]);
    if(surge)token=JSON.stringify([token,'momentum',n.momentum.rerolls]);
    if(isBossRush(n))token=JSON.stringify([token,n.version,n.runMode]);
    if(isKartRun(n))token=JSON.stringify([token,n.version,n.runMode??null,n.kart.stage,n.kart.controller,n.kart.coins,n.kart.carry]);
    var free=kind==='reroll'&&rankFreeReroll(n),out={kind:kind,index:index===undefined?null:index,price:amount,label:label,token:token,affordable:q?q.affordable:free||surge||canPay(n,amount,null,kind!=='boss')};
    if(kartLive(n)&&tender==='bank'){out.source='race-coins';out.coins=kartCharge(amount,q?.cents,kind!=='boss');}
    if(tender==='gold'){
      check(!free,'Use the free rank reroll first.');check(kind!=='boss'&&physicalJoker(n,'pickaxe_joker'),'Gold needs an owned Pickaxe Joker and a shop offer.');
      var exact=goldUnits(q||{price:amount,cents:null});out.source='gold';out.units=exact;out.affordable=goldState(n,observation).units>=exact;
      out.token=JSON.stringify([token,'gold',exact,n.gold||null]);
    }
    return out;
  }
  function jokerPrice(s,base) {if(s.deckId==='yanma'){var h=2166136261,key=String(s.seed)+'|yanma-joker-price|'+base;for(var i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}return ((h>>>0)%2)?6:3;}return base;}
  function jokerCost(s,base) {var p=jokerPrice(s,base);return s.deckId==='yanma'?p:price(s,p);}
  function jokerItem(s,rarity,forcedEdition,forcedId,paidShelf,exclude) {if(forcedId!==undefined)check(tutorialContexts.get(s)==='shop2'&&forcedId==='droll_joker','Only the native second tutorial shop may request Droll.');var def=forcedId===undefined?randomJoker(s,rarity,exclude||null,paidShelf,true):jokerById[forcedId],ed=forcedEdition===undefined?edition(s):forcedEdition;var item=rollShopStickers(s,{type:'joker',id:def.id,name:def.name,description:def.description,rarity:def.rarity,edition:ed,price:jokerCost(s,def.price+jokerEditionCost(ed))});if(s.deckId==='negative')item.edition='negative';return item;}
  // Bug Pack family: the pool is the closed bug roster, never the whole
  // Joker catalog. Mega offers Chitin playing cards in its odd slots.
  function bugJokerItem(s,exclude,poolIds) {var pb=pairBanActive(s),all=(poolIds||BUG_JOKER_IDS).map(function(id){return jokerById[id];}).filter(function(j){return !(pb&&pairBanJoker(j.id));}),unowned=all.filter(function(j){return pb?!s.jokers.some(function(x){return x.id===j.id;}):has(s,'showman')||!s.jokers.some(function(x){return x.id===j.id;});}),base=unowned.length?unowned:all,pool=base.filter(function(j){return !(exclude&&exclude.indexOf(j.id)>=0);});if(!pool.length&&pb)pool=all.filter(function(j){return !s.jokers.some(function(x){return x.id===j.id;})&&!(exclude&&exclude.indexOf(j.id)>=0);});if(!pool.length)pool=base;var def=pick(s,pool),ed=edition(s);var item=rollShopStickers(s,{type:'joker',id:def.id,name:def.name,description:def.description,rarity:def.rarity,edition:ed,price:jokerCost(s,def.price+jokerEditionCost(ed))});if(s.deckId==='negative')item.edition='negative';return item;}
  function bugChitinCount(s) {return s.cards.filter(function(c){return c.enhancement==='chitin';}).length;}
  function bugJokerCount(s) {return s.jokers.filter(function(j){return isBugJoker(j.id)&&isJokerActive(j);}).length;}
  function chitinItem(s) {var item=cardItem(s,true);item.card.enhancement='chitin';item.description=describeCard(item.card);return item;}
  function cardItem(s,standard) {var c=newCard(s,int(s,13)+2,pick(s,SUITS));c.edition=s.deckId==='negative'?'negative':(s.deckId==='krill'&&c.edition==='negative'?'negative':edition(s,standard?'standard':'shop_card'));if(!standard&&owned(s,'illusion')&&random(s)<0.4)c.enhancement=pick(s,ROLL_ENHANCEMENTS);if(!standard&&owned(s,'illusion')&&random(s)<0.2)c.seal=pick(s,Object.keys(SEALS));return {type:'card',id:c.id,name:(RANK_NAMES[c.rank]||c.rank)+' of '+SUIT_NAMES[c.suit],description:describeCard(c),card:c,price:price(s,1)};}
  function shelfWeights(s) {var weights=[{type:'joker',w:20},{type:'tarot',w:owned(s,'tarot_tycoon')?32:owned(s,'tarot_merchant')?9.6:4},{type:'planet',w:owned(s,'planet_tycoon')?32:owned(s,'planet_merchant')?9.6:4},{type:'rune',w:owned(s,'rune_merchant')?1:0.5}];if(s.deckId==='ghost'&&!enhancedDeck(s))weights.push({type:'spectral',w:2});if(owned(s,'magic_trick'))weights.push({type:'card',w:4});if(s.deckId==='ghost'&&enhancedDeck(s))weights.push({type:'spectral',w:weights.reduce(function(n,x){return n+x.w;},0)/4});return weights;}
  function shelfItem(s,exclude) {var weights=shelfWeights(s),roll=random(s)*weights.reduce(function(n,x){return n+x.w;},0),type='joker';for(var i=0;i<weights.length;i++){roll-=weights[i].w;if(roll<0){type=weights[i].type;break;}}
    if(type==='joker')return jokerItem(s,undefined,undefined,undefined,true,exclude);if(type==='card')return cardItem(s);var c=clone(randomConsumable(s,type));if(s.deckId==='negative')c.edition='negative';c.price=price(s,c.price);return c;
  }
  function nativeRerollCost(s,n) {var base=s.shop&&s.shop.baseRerollCost!==undefined?s.shop.baseRerollCost:5;var unit=Math.max(0,base-(owned(s,'reroll_surplus')?2:0)-(owned(s,'reroll_glut')?2:0));unit=Math.max(0,unit-(s.progressionEnabled===true&&s.playerLevel>=24?1:0));if(levelBenefit(s,46)&&unit>0)unit=Math.max(1,Math.floor(unit*0.9));return Math.max(0,unit+(n||0));}
  function rerollCost(s,n) {var amount=nativeRerollCost(s,n);if(s.deckId==='critical')amount*=2;if(curseOf(s)?.id==='shop_tax')amount=Math.max(1,Math.floor(amount*1.25));var sk=skillFx(s);if(sk&&sk.rerollDiscountPct&&amount>0)amount=Math.max(1,Math.floor(amount*Math.max(0,1-sk.rerollDiscountPct/100)));return Foods?Foods.quote(s,{kind:'reroll',price:amount},count(s,'hot_dog')):amount;}
  function shopKind(i) {return packById[i.id]?'pack':voucherById[i.id]?'voucher':'shelf';}
  function voucherBases(s,n) {
    // Liquidation may be present at generation or bought after this shelf
    // already received Clearance Sale. The latter rounds twice.
    if(owned(s,'liquidation'))return [Math.floor(n*.5),Math.max(1,Math.floor(Math.floor(n*.75)*(2/3)))];
    return [price(s,n)];
  }
  function currentShopBase(s,i) {
    if(s.deckId==='yanma'&&i.type==='joker'&&jokerById[i.id])return i.basePrice===undefined?i.price:i.basePrice;
    var base=i.basePrice===undefined?i.price:i.basePrice,old=i.type==='joker'?oldStageBankBases[i.id]:undefined;
    if(old===undefined||!Number.isSafeInteger(base)||base<=1)return base;
    var editionCost=jokerEditionCost(i.edition),current=jokerPrice(s,jokerById[i.id].price+editionCost);
    // Keep tag/Coupon freebies, Rentals and the sampled Bankroll outcome.
    var now=voucherBases(s,current),prior=voucherBases(s,old+editionCost);
    if(now.indexOf(base)>=0)return base;
    var matched=now.filter(function(_price,tier){return prior[tier]===base;});
    return matched.length?Math.min.apply(null,matched):Math.min(base,price(s,current));
  }
  function nativeShopPrice(s,i) {if(s.deckId==='yanma'&&i.type==='joker'&&jokerById[i.id]){return jokerPrice(s,jokerById[i.id].price+jokerEditionCost(i.edition));}if(has(s,'astronomer')&&(i.type==='planet'||packById[i.id]&&packById[i.id].type==='planet'))return 0;var p=shopDollarPrice(s,currentShopBase(s,i));if(s.deckId==='inflated'&&i.type==='joker'&&jokerById[i.id])p=Math.round(p*1.4);return p;}
  function nativeOfferPrice(s,i) {var p=nativeShopPrice(s,i);if(Foods)p=Foods.quote(s,{kind:shopKind(i),type:i.type,price:p},count(s,'hot_dog'));if(i&&i.luckyBug&&!i.sold&&p>0)p=Math.max(1,Math.floor(p*75/100));return p;}
  function luckyBugDiscount(s,i) {if(!i||!i.luckyBug||i.sold)return null;var p=nativeShopPrice(s,i);if(Foods)p=Foods.quote(s,{kind:shopKind(i),type:i.type,price:p},count(s,'hot_dog'));if(!(p>0))return null;return {price:Math.max(1,Math.floor(p*75/100)),oldPrice:p,bug:i.luckyBug.bug};}
  function spendFoodCoupon(s,i) {if(Foods)Foods.spent(s,{kind:shopKind(i),type:i.type,price:nativeShopPrice(s,i)});}
  // Two independent marks can sit on one offer: Discounts and Black Friday.
  var OFFER='bankrollOffer',DEAL='blackFridayOffer';
  function marked(i){return !!i&&typeof i==='object'&&(OFFER in i||DEAL in i);}
  function copyMarks(from,to){[OFFER,DEAL].forEach(function(k){if(from&&k in from)to[k]=clone(from[k]);});return to;}
  function sameMarks(a,b){return [OFFER,DEAL].every(function(k){return JSON.stringify(a?.[k])===JSON.stringify(b?.[k]);});}
  function readBankrollMark(i){
    if(!i||typeof i!=='object'||!(OFFER in i))return null;
    check(modeField(i,OFFER)&&BankrollPricing&&BankrollPricing.valid(i[OFFER]),'Bankroll offer annotation needs attention.');return i[OFFER];
  }
  function readDeal(i){
    if(!i||typeof i!=='object'||!(DEAL in i))return null;
    check(modeField(i,DEAL)&&BankrollPricing&&BankrollPricing.validDeal(i[DEAL]),'Black Friday offer needs attention.');return i[DEAL];
  }
  // Buy 2, get 1 free: at most one per shop visit, kept in that shop only.
  function readBuyTwo(s){
    var sh=s.shop;if(!sh||!('buyTwo' in sh))return null;
    check(modeField(sh,'buyTwo')&&BankrollPricing&&BankrollPricing.validBuyTwo(sh.buyTwo),'Black Friday shop deal needs attention.');return sh.buyTwo;
  }
  function inspectBankrollOffers(s) {
    check(s&&!marked(s)&&!('buyTwo' in s)&&!('bankroll' in s),'Bankroll progress cannot be stored in RUN.');
    var sh=s.shop||{},a=s.anteVoucher,back=marked(a),found={discounts:false,deals:0},v=sh.voucher,visit=readBuyTwo(s);
    function see(i){if(readBankrollMark(i))found.discounts=true;var d=readDeal(i);if(d)found.deals=Math.max(found.deals,d.level);return marked(i);}
    see(a);if(visit)found.deals=Math.max(found.deals,visit.level);
    check(!marked(sh)&&!marked(s.pack)&&!marked(s._potionProfile)&&!(s._potionProfile&&'bankroll' in s._potionProfile),'Bankroll annotation outside a native offer.');
    if(back)check(modeField(a,'ante')&&Number.isSafeInteger(a.ante)&&a.ante>=0&&modeField(a,'id')&&Object.prototype.hasOwnProperty.call(voucherById,a.id)&&modeField(a,'sold')&&typeof a.sold==='boolean','Invalid Bankroll Ante voucher identity.');
    function each(list,fn){if(Array.isArray(list))list.forEach(fn);}
    function validOffer(i,slot){
      check(!marked(i&&i.card),'Bankroll annotation outside a native offer.');
      if(!see(i))return;
      var native=slot==='voucher'?Object.prototype.hasOwnProperty.call(voucherById,i.id):slot==='pack'?Object.prototype.hasOwnProperty.call(packById,i.id)&&i.type===packById[i.id].type:i.type==='card'?!!i.card:i.type==='joker'?Object.prototype.hasOwnProperty.call(jokerById,i.id):Object.prototype.hasOwnProperty.call(consumableById,i.id)&&consumableById[i.id].type===i.type;
      check(native&&modeField(i,'basePrice')&&Number.isSafeInteger(i.basePrice)&&i.basePrice>0&&i.basePrice<=Math.floor(Number.MAX_SAFE_INTEGER/200)&&modeField(i,'price')&&Number.isSafeInteger(i.price)&&i.price>=0&&i.price<=Math.floor(Number.MAX_SAFE_INTEGER/200),'Invalid marked native Bankroll offer.');
    }
    each(sh.items,function(i){validOffer(i,'shelf');});each(sh.packs,function(i){validOffer(i,'pack');});
    each(sh.voucherQueue,function(i){validOffer(i,'voucher');check(!(marked(i)&&i.baseVoucher),'Bankroll Ante voucher cannot be queued.');});
    validOffer(v,'voucher');validOffer(sh.cinemaVoucher,'voucher');
    each(s.cinemaVouchers,see);
    if(v&&(v.baseVoucher===true||a&&v.id===a.id)&&(marked(v)||back))check(v.baseVoucher===true&&back&&v.id===a.id&&sameMarks(v,a),'Bankroll Ante voucher outcome changed.');
    [s.pack&&s.pack.choices,s.pack&&s.pack.options,s.jokers,s.jokerReserve,s.consumables].forEach(function(list){each(list,function(i){check(!marked(i)&&!marked(i&&i.card),'Bankroll annotation outside a native offer.');});});
    check(!found.discounts&&!found.deals||!isLabMarked(s),'Practice stock cannot contain Bankroll offers.');
    return found;
  }
  function validateBankrollPair(profile,s) {
    if(profile)interestNeed(!interestOwn(profile,'bankrollInterest'),'Interest is not a PROFILE ledger');
    if(!s)return true;
    const i=inspectBankrollInterest(s);
    if(i.mark||i.state.bumps||i.state.streak)interestNeed(bankrollInterestEligible(profile)||compoundInterestActive(s)||i.state.bumps>0||i.state.streak>0||i.mark?.interestPct>0,'whole completed Interest L3 PROFILE required');
    const f=inspectBankrollOffers(s);
    if(f.discounts)check(BankrollPricing.enabled(profile),'Marked Bankroll offers require the whole eligible PROFILE with Discounts completed.');
    if(f.deals)check(BankrollPricing.dealsLevel(profile)>=f.deals,'Black Friday offers require the whole eligible PROFILE with that Deals level completed.');
    return true;
  }
  // Only called on actual newly generated offers, after the native integer
  // price (including Food and free-stock rules) is established.
  function markNewOffer(s,i) {
    var source=offerSource(s);if(!source||!(i.price>0)||!(source.discounts>0||source.deals>0))return;
    check(!marked(i),'Bankroll offer already priced.');
    if(source.discounts>0)i[OFFER]=BankrollPricing.roll(globalThis.crypto,i.price*100,source.discounts);
    if(source.deals>0){var d=BankrollPricing.rollDeal(globalThis.crypto,source.deals);if(d)i[DEAL]=d;}
  }
  function offerSource(s){return tutorialContexts.has(s)||practiceRuns.has(s)||isLabMarked(s)?null:bankrollSources.get(s)||null;}
  function rollBuyTwo(s){
    var source=offerSource(s);if(!source||!(source.deals>0))return;
    var d=BankrollPricing.rollBuyTwo(globalThis.crypto,source.deals);if(d)s.shop.buyTwo=d;
  }
  function addCinemaRepeats(s,stock,originals) {
    if(!has(s,'cinema_night')||s.deckId==='yanma')return;
    originals.forEach(function(i){if((i.type==='joker'&&!pairBanActive(s)||consumableById[i.id]&&consumableById[i.id].type===i.type)&&int(s,10)===0)stock.push(clone(i));});
  }
  function voucherStock(s,index) {
    return index===undefined||index===0?s.shop.voucher:index===1?s.shop.cinemaVoucher:null;
  }
  function legalVoucher(s,id) {
    if(s.deckId==='yanma'&&id==='antimatter')return false;
    return Object.prototype.hasOwnProperty.call(voucherById,id)&&!owned(s,id)&&(!UPGRADES[id]||owned(s,UPGRADES[id]))&&(!isBossRush(s)||['hieroglyph','petroglyph'].indexOf(id)<0);
  }
  function validCinemaVouchers(s) {
    var pending=s.cinemaVouchers,seen=new Set();
    if(['won','lost','boss-rush-won'].indexOf(s.phase)>=0&&('cinemaVouchers' in s||s.shop&&'cinemaVoucher' in s.shop))return false;
    if('cinemaVouchers' in s&&(!modeField(s,'cinemaVouchers')||!modeArray(pending,vouchers.length)||!pending.length||pending.some(function(v){
      if(!v||!dataFields(v,['id',OFFER,DEAL].filter(function(k){return k==='id'||k in v;}))||typeof v.id!=='string'||seen.has(v.id)||!legalVoucher(s,v.id))return true;
      seen.add(v.id);readBankrollMark(v);readDeal(v);return false;
    })))return false;
    var sh=s.shop;
    if(sh&&'cinemaVoucher' in sh){
      var v=sh.cinemaVoucher;
      if(!modeField(sh,'cinemaVoucher')||!v||!modeField(v,'id')||typeof v.id!=='string'||!legalVoucher(s,v.id)||v.sold||v.baseVoucher||seen.has(v.id)||sh.voucher?.id===v.id||(sh.voucherQueue||[]).some(function(q){return q.id===v.id;}))return false;
    }
    return true;
  }
  function dropCinemaVoucher(s,id) {
    if(s.cinemaVouchers){s.cinemaVouchers=s.cinemaVouchers.filter(function(v){return v.id!==id;});if(!s.cinemaVouchers.length)delete s.cinemaVouchers;}
  }
  function clearCinemaVouchers(s){delete s.cinemaVouchers;if(s.shop)delete s.shop.cinemaVoucher;}
  function bankCinemaVoucher(s,v) {
    if(!has(s,'cinema_night')||int(s,10)!==0||(s.cinemaVouchers||[]).some(function(x){return x.id===v.id;}))return;
    var next=copyMarks(v,{id:v.id});
    (s.cinemaVouchers||(s.cinemaVouchers=[])).push(next);
  }
  function serveCinemaVoucher(s,normal,queue) {
    var next=(s.cinemaVouchers||[]).find(function(v){return legalVoucher(s,v.id)&&!lapVoucherBlocked(s,v.id)&&normal?.id!==v.id&&!queue.some(function(q){return q.id===v.id;});});
    if(!next)return null;
    dropCinemaVoucher(s,next.id);
    var offer=clone(voucherById[next.id]);offer.price=price(s,10);return copyMarks(next,offer);
  }
  function rollLuckyBug(s) {
    if(!s.shop)return null;
    (s.shop.items||[]).forEach(function(i){if(i&&typeof i==='object')delete i.luckyBug;});
    var live=(s.shop.items||[]).filter(function(i){return i&&!i.sold;});
    if(!live.length)return null;
    var key=String(s.seed||'')+'|lucky-bug|'+String(s.ante||0)+'|'+String(s.round||0)+'|'+String(s.shop.rerolls||0)+'|'+String(s.shopsVisited||0);
    var pick=live[hash(key)%live.length];
    pick.luckyBug={bug:hash(key+'|bug')%24,percent:25};
    return pick.luckyBug;
  }
  function refreshPrices(s) {
    if(!s.shop)return;
    (s.shop.packs||[]).forEach(function(p){check(!!packById[p.id],'Unknown booster pack: '+p.id);});
    (s.shop.items||[]).concat(s.shop.packs||[],s.shop.voucher?[s.shop.voucher]:[],s.shop.voucherQueue||[],s.shop.cinemaVoucher?[s.shop.cinemaVoucher]:[]).forEach(function(i){if(i.basePrice===undefined)i.basePrice=i.price;i.price=nativeOfferPrice(s,i);});
    if(s.phase==='shop')s.shop.rerollCost=rankFreeReroll(s)||s.shop.freeRerolls?0:rerollCost(s,s.shop.rerolls);
  }
  function generateShop(s) {
    var tutorial=tutorialContexts.get(s);if(tutorial)check(s.ante===1&&((tutorial==='shop1'&&s.round===1)||(tutorial==='shop2'&&s.round===2))&&s.deckId==='red'&&s.stake==='white'&&s.playerLevel===1,'Tutorial native shop no longer matches this run.');
    const tier=rankBenefitRun(s)?rankRewardTier(s):0;
    var items=[],num=s.deckId==='yanma'?3:2+(owned(s,'overstock')?1:0)+(owned(s,'overstock_plus')?1:0),pb=pairBanActive(s),usedJokers=[];for(var i=0;i<num;i++){var firstItem=tutorial==='shop2'&&i===0?jokerItem(s,'common',null,'droll_joker'):shelfItem(s,pb?usedJokers:undefined);if(pb&&firstItem.type==='joker')usedJokers.push(firstItem.id);items.push(firstItem);}var candidates=vouchers.filter(function(v){return legalVoucher(s,v.id)&&!lapVoucherBlocked(s,v.id)&&!(s.cinemaVouchers||[]).some(function(x){return x.id===v.id;});});
    var newAnteVoucher=!s.anteVoucher||s.anteVoucher.ante!==s.ante;if(newAnteVoucher)s.anteVoucher={ante:s.ante,id:candidates.length?pick(s,candidates).id:null,sold:false};
    var voucher=s.anteVoucher.id&&!s.anteVoucher.sold&&!owned(s,s.anteVoucher.id)&&!lapVoucherBlocked(s,s.anteVoucher.id)?clone(voucherById[s.anteVoucher.id]):null;if(voucher){voucher.price=price(s,10);voucher.baseVoucher=true;}var packs=s.deckId==='yanma'?[clone(packItem(s)),clone(packItem(s)),clone(packItem(s))]:[clone(packItem(s)),clone(packItem(s))];if(!s.shopsVisited&&s.deckId!=='yanma')packs[0]=clone(packById.buffoon);if(s.runicFirstShop){packs[0]=clone(packById.rune);delete s.runicFirstShop;}if(tutorial==='shop1')packs=[clone(packById.buffoon),clone(packById.standard)];if(tutorial!=='shop1'&&bugPackRoll(s)&&packs.length>1)packs[Math.floor(random(s)*packs.length)]=clone(bugPackPick(s));s.shopsVisited=(s.shopsVisited||0)+1;packs.forEach(function(p){p.price=price(s,p.price);});
    var coupon=false,d6=0,voucherQueue=[];s.tags=s.tags.filter(function(t){var id=t.id;if(['uncommon','rare','negative','foil','holo','poly'].indexOf(id)>=0){var item=jokerItem(s,id==='uncommon'||id==='rare'?id:undefined,['negative','foil','holo','poly'].indexOf(id)>=0?id:undefined,undefined,undefined,pb?usedJokers:undefined);if(pb&&item.type==='joker')usedJokers.push(item.id);item.price=0;items.push(item);return false;}
      var packIds={standard:'mega_standard',charm:'mega_arcana',meteor:'mega_celestial',buffoon:'mega_buffoon',ethereal:'spectral'};if(packIds[id]){var p=clone(packById[packIds[id]]);p.price=0;packs.push(p);return false;}if(id==='voucher'){var available=candidates.filter(function(v){return (!voucher||v.id!==voucher.id)&&!voucherQueue.some(function(q){return q.id===v.id;});});if(available.length){var extra=clone(pick(s,available));extra.price=price(s,10);voucherQueue.push(extra);}return false;}if(id==='coupon'){coupon=true;return false;}if(id==='d6'){d6++;return false;}return true;});
    var baseVoucher=voucher;if(!voucher&&voucherQueue.length)voucher=voucherQueue.shift();
    var encore=serveCinemaVoucher(s,voucher,voucherQueue);
    if(coupon){items.forEach(function(i){i.price=0;});packs.forEach(function(p){p.price=0;});}
    if(s.tagShopPrism||s.tagShopGhost){var tagged=items.find(function(i){return i.type==='joker';});if(tagged){tagged.edition=s.tagShopPrism?'prism':'ghost';tagged.price=0;if(s.tagShopPrism)delete s.tagShopPrism;else delete s.tagShopGhost;}}
    if(s.deckId==='yanma'){items.forEach(function(i){if(i.type==='joker'){var d=jokerById[i.id];if(d){var bp=d.price+jokerEditionCost(i.edition);i.basePrice=bp;i.price=jokerPrice(s,bp);}}});while(items.length<3){var yi=shelfItem(s,pb?usedJokers:undefined);if(pb&&yi.type==='joker')usedJokers.push(yi.id);items.push(yi);}items.length=3;while(packs.length<3)packs.push(clone(packItem(s)));packs.length=3;packs.forEach(function(p){p.price=price(s,p.price);});}
    // Effects above keep their two native slots and tag stock. The ranked slot
    // is ordinary paid stock, with the same vouchers/Food/offer quote as its peers.
    const extra=s.deckId==='yanma'?null:tier>=RANK_GREATEST?clone(packItem(s)):null;
    if(extra){extra.price=price(s,extra.price);packs.splice(RANK_BOOSTER_SLOT,0,extra);}
    s.shop={items:items,packs:packs,voucher:voucher,voucherQueue:voucherQueue,rerolls:0,baseRerollCost:d6?0:5,freeRerolls:count(s,'chaos_the_clown')+(rankBenefitRun(s)&&rankRewardTier(s)>=RANK_ELEVEN?1:0)+(rankBenefitRun(s)&&rankRewardTier(s)>=13?2:0)+(levelBenefit(s,47)?1:0),rerollCost:0};if(encore)s.shop.cinemaVoucher=encore;
    if(tier>=RANK_EXPERT)s.rankShop={version:1,visit:s.shopsVisited,round:s.round,tier,free:true,booster:extra?.id??null};else delete s.rankShop;
    if(Foods)Foods.enterShop(s);rollLuckyBug(s);refreshPrices(s);
    items.concat(packs).forEach(function(i){markNewOffer(s,i);});addCinemaRepeats(s,items,items.slice());
    if(baseVoucher){
      if(newAnteVoucher){markNewOffer(s,baseVoucher);copyMarks(baseVoucher,s.anteVoucher);bankCinemaVoucher(s,baseVoucher);}
      else copyMarks(s.anteVoucher,baseVoucher);
    }else if(voucher){markNewOffer(s,voucher);bankCinemaVoucher(s,voucher);}
    voucherQueue.forEach(function(v){markNewOffer(s,v);bankCinemaVoucher(s,v);});
    rollBuyTwo(s);
  }
  function cashout(s) {
    phase(s,['cashout']);batCashout(s);swoopCashout(s);tickBossDisabler(s);
    if(interestOwn(s.payout,'bankrollInterest'))settleMarkedInterest(s);else addMoney(s,s.payout.total,'payout');var curseRow=curseOf(s);if(curseRow){if(curseSlot(s)>0){note(s,'Cursed run · '+curseRow.name+': +1 Joker slot this run.');}else{var curseBonus=Math.ceil(finite(s.payout.total)*CURSE_REWARD);if(curseBonus>0){addMoney(s,curseBonus);note(s,'Cursed run · '+curseRow.name+': +$'+curseBonus+' (50%).');s.stats.curseCoins=(s.stats.curseCoins||0)+curseBonus;}}}
    retireRankInterest(s);s.jokers.forEach(function(j){j.disabled=false;});s.roundHandBonus=0;s.firstRoundHand=null;
    if(kartLive(s)&&s.blindIndex===2){
      collectKartLap(s);
      if(s.kart.stage==='flagged'){
        exitKart(s,true);s.phase='won';clearCinemaVouchers(s);note(s,'Mario Kart World complete! Continue explicitly for endless mode.');return;
      }
    }
    if(isBossRush(s)){
      s.runMode.history.push(s.bossId);s.runMode.cleared++;
      if(s.runMode.cleared===5){s.phase='boss-rush-won';clearCinemaVouchers(s);note(s,'Boss Rush complete: five distinct Bosses.');return;}
      s.ante=s.runMode.cleared+1;s.blindIndex=2;s.bossId=pickBoss(s);s.blindTags=[pick(s,tags).id,pick(s,tags).id];s.antePlayed=[];s.bossRerolled=false;s.stats.highestAnte=Math.max(s.stats.highestAnte,s.ante);s.phase='shop';generateShop(s);return;
    }
    if(s.ante===8&&s.blindIndex===2&&!s.endless){s.phase='won';clearCinemaVouchers(s);note(s,'Eight Antes complete! Continue explicitly for endless mode.');return;}
    nextBlind(s);s.phase='shop';generateShop(s);offerBooster(s);
  }
  function continueRun(s) {phase(s,['won']);s.endless=true;nextBlind(s);s.phase='shop';generateShop(s);note(s,'Endless mode: Ante '+s.ante+'.');}
  function leaveShop(s) {phase(s,['shop']);var exitBindings=captureJokerBindings(s);eachAbility(s,exitBindings,'shopExit',function(j){if(j.id==='perkeo'&&s.consumables.length){var original=pick(s,s.consumables),c=clone(original);c.uid=uid(s,'u');c.edition='negative';s.consumables.push(c);}});delete s.rankShop;if(s.shop)delete s.shop.buyTwo;s.phase='select';s.hand=[];s.drawPile=[];s.discardPile=[];s.firstRoundHand=null;}
  function buyFood(s,id,actualLevel) {phase(s,['shop']);check(Foods,'Keep food-effects.js and food-catalog.js with the game.');var food=Foods.buy(s,id,actualLevel);note(s,'Food ticket: '+food.name+' queued for the next Blind.');
    s.jokers.slice().forEach(function(j){if(j.id!=='koopa_troopa_joker'||!isJokerActive(j))return;if(--j.counter===0){sellJoker(s,s.jokers.indexOf(j));note(s,'Koopa Troopa Joker was auto-sold.');}});
  }
  function canSellPotion(s) {return !!(s&&['select','play','cashout','shop','pack'].indexOf(s.phase)>=0&&Potions&&potionEligible(s)&&s.potions&&!s.potions.blockedReason&&has(s,'potion_seller_joker'));}
  function sellPotion(s,inventoryUid,expectedRevision) {
    check(canSellPotion(s),'Hold an active Potion Seller Joker to sell potions.');
    var result=Potions.sell(s.potions,inventoryUid,expectedRevision);
    // A flat $5 credit, without repricing a previously frozen cashout bill.
    if(kartLive(s))addRaceCoins(s,10);else{s.money=interestDelta(s.money,500n);s.stats.moneyEarned=interestDelta(s.stats.moneyEarned,500n);}s.potions=result.state;
    recordCardSale(s);
    note(s,'Sold '+Potions.displayName(result.bottle)+' for $5.');
  }
  function cookieJokerUids(s) {return s&&['select','play','cashout','shop','pack'].indexOf(s.phase)>=0&&Array.isArray(s.jokers)?s.jokers.filter(function(j){return j.id==='cookie_clicker'&&isJokerActive(j);}).map(function(j){return j.uid;}):[];}
  // The host admits exactly one trusted click and captures the physical UIDs
  // that were active at that moment; a later purchase must not pay that click.
  function cookieClick(s,uids) {
    check(Array.isArray(uids)&&uids.every(function(uid){return typeof uid==='string';}),'Cookie Clicker needs owned Joker identities.');
    var eligible=cookieJokerUids(s);
    s.jokers.slice().forEach(function(j){if(eligible.indexOf(j.uid)<0||j.id!=='cookie_clicker'||uids.indexOf(j.uid)<0)return;if(--j.counter===0){destroyJoker(s,j);note(s,'Cookie Clicker crumbled at 0 Chips.');}});
  }
  function acquire(s,item) {if(item.type==='joker'){check(jokerById[item.id]&&coinJokerEligible(s,jokerById[item.id]),'This Joker has not been coin-unlocked.');return acquireStickers(addJoker(s,item.id,item.edition),item);}if(item.type==='card'){check(item.card,'Playing card data is missing.');var c=clone(item.card);if(s.cards.some(function(x){return x.id===c.id;}))c.id=uid(s,'c');addCard(s,c,s.phase==='play'?'hand':undefined);return;}check(consumableById[item.id],'Unknown shop item.');check(addConsumable(s,item.id,item.edition==='negative'),'No free consumable slots.');}
  function buy(s,index,payment) {if(shopTender(payment)==='gold')check(physicalJoker(s,'pickaxe_joker'),'Gold needs an owned Pickaxe Joker.');phase(s,['shop']);check(Number.isInteger(index)&&s.shop.items[index],'Choose an available shop item.');var item=s.shop.items[index];check(!item.sold,'This item has already been bought.');var quote=offerQuote(s,item),enter=item.type==='joker'&&item.id===KART_JOKER,j;if(enter){payOffer(s,quote,payment);j=acquire(s,item);}else{acquire(s,item);payOffer(s,quote,payment);}settleShopCard(s,item,quote);if(item.type==='joker')progressEvent(s,'joker-buy',3,{jokerId:item.id});item.sold=true;if(enter)enterKart(s,j);refreshPrices(s);note(s,'Bought '+item.name+' for '+paidPriceText(quote,payment)+'.');}
  // One atomic action: native debit first, then the SAME consumable effect.
  // A transient owned card never requires or steals a held inventory slot;
  // generated cards still obey the real post-consumption capacity checks.
  function buyUse(s,index,ids,payment,options) {
    shopTender(payment);phase(s,['shop']);check(Number.isInteger(index)&&s.shop.items[index]&&!s.shop.items[index].sold,'Choose an available shop item.');
    var item=s.shop.items[index],def=consumableById[item.id];check(def&&['tarot','planet','rune'].indexOf(item.type)>=0&&def.type===item.type,'Only shop Tarot, Planet and Rune cards can be used immediately.');
    var quote=offerQuote(s,item);payOffer(s,quote,payment);var c=consumable(s,item.id);if(item.edition==='negative'||s.deckId==='negative')c.edition='negative';else if(s.deckId==='krill'&&krillNegativeRoll(s,'consumable'))c.edition='negative';var at=s.consumables.length;s.consumables.push(c);
    item.sold=true;settleShopCard(s,item,quote);refreshPrices(s);note(s,'Bought '+item.name+' for '+paidPriceText(quote,payment)+'.');useConsumable(s,at,ids,options);
  }
  function reroll(s,payment) {
    phase(s,['shop']);check(curseOf(s)?.id!=='no_rerolls','Cursed run: no rerolls.');const free=rankFreeReroll(s);
    if(free){
      check(rankRewardTier(s)>=s.rankShop.tier,'Free reroll requires the committed Player Rank.');check(shopTender(payment)==='bank','Use the free rank reroll first.');
      s.rankShop.free=false;
    }else if(momentumFreeReroll(s)&&shopTender(payment)==='bank'){
      // Substitute for the already positive native Bank quote. No payment,
      // paid-price escalation or Food coupon use; stock and Joker effects below.
      const m=s.momentum;saveMomentum(s,m.value,m.nextHand,m.rerolls-1);
    }else{
      const chaos=s.shop.freeRerolls>0,nativeCost=chaos?0:(s.deckId==='critical'?nativeRerollCost(s,s.shop.rerolls)*2:nativeRerollCost(s,s.shop.rerolls));
      payOffer(s,{price:s.shop.rerollCost,cents:null},payment);if(Foods)Foods.spent(s,{kind:'reroll',price:nativeCost});
      if(chaos)s.shop.freeRerolls--;else s.shop.rerolls++;
    }
    var n=2+(owned(s,'overstock')?1:0)+(owned(s,'overstock_plus')?1:0),pb=pairBanActive(s),usedJokers=[];s.shop.items=[];for(var i=0;i<n;i++){var ri=shelfItem(s,pb?usedJokers:undefined);if(pb&&ri.type==='joker')usedJokers.push(ri.id);s.shop.items.push(ri);}
    if(!free)s.jokers.forEach(function(j){if(j.id==='flash_card'&&isJokerActive(j))j.counter+=2;});
    rollLuckyBug(s);refreshPrices(s);s.shop.items.forEach(function(i){markNewOffer(s,i);});addCinemaRepeats(s,s.shop.items,s.shop.items.slice());
  }
  function pairBanCleanShop(s){
    if(!s.shop||!Array.isArray(s.shop.items))return;
    var used=[];s.shop.items.forEach(function(it){if(it&&it.type==='joker'&&!it.sold)used.push(it.id);});
    s.shop.items=s.shop.items.map(function(it){
      if(!it||it.sold)return it;
      var bad=false;
      if(it.type==='joker')bad=pairBanJoker(it.id)||s.jokers.some(function(j){return j.id===it.id;})||used.filter(function(id){return id===it.id;}).length>1;
      else if(it.type==='planet'){var pd=consumableById[it.id];bad=!!(pd&&pairBanHand(pd.hand));}
      if(!bad)return it;
      if(it.type==='joker'){var idx=used.indexOf(it.id);if(idx>=0)used.splice(idx,1);}
      for(var t=0;t<30;t++){var cand=shelfItem(s,used.slice());if(cand.type==='joker'&&(pairBanJoker(cand.id)||s.jokers.some(function(j){return j.id===cand.id;})||used.indexOf(cand.id)>=0))continue;if(cand.type==='planet'){var cd=consumableById[cand.id];if(cd&&pairBanHand(cd.hand))continue;}if(cand.type==='joker')used.push(cand.id);return cand;}
      return it;
    });
  }
  function redeemVoucher(s,id,shop){
    dropCinemaVoucher(s,id);if(s.anteVoucher&&s.anteVoucher.id===id)s.anteVoucher.sold=true;
    if(shop&&(id==='clearance_sale'||id==='liquidation')){var ratio=id==='liquidation'?2/3:0.75;s.shop.items.concat(s.shop.packs,s.shop.voucher?[s.shop.voucher]:[],s.shop.voucherQueue||[],s.shop.cinemaVoucher?[s.shop.cinemaVoucher]:[]).forEach(function(i){var base=currentShopBase(s,i);if(!i.sold&&base>0)i.price=i.basePrice=Math.max(1,Math.floor(base*ratio));});}
    s.vouchers[id]=true;
    if(id==='hieroglyph'){s.ante=Math.max(0,s.ante-1);s.handsBonus--;s.bossId=pickBoss(s);}if(id==='petroglyph'){s.ante=Math.max(0,s.ante-1);s.discardsBonus--;s.bossId=pickBoss(s);}
    if(id==='pair_ban'){
      s.consumables=s.consumables.filter(function(c){var d=consumableById[c.id];return !(d&&d.type==='planet'&&pairBanHand(d.hand));});
      if(s.lastConsumable){var ld=consumableById[s.lastConsumable];if(ld&&ld.type==='planet'&&pairBanHand(ld.hand))s.lastConsumable=null;}
      var refund=0;s.jokers=s.jokers.filter(function(j){if(pairBanJoker(j.id)){refund+=sellValue(j);return false;}return true;});if(refund)addMoney(s,refund);
      s.jokers.forEach(function(j){if(j.id==='to_do_list'&&pairBanHand(j.targetHand))j.targetHand=pick(s,availableHandKeys(s));});
      if(s.shop)pairBanCleanShop(s);
    }
    var appended=null;if(shop&&(id==='overstock'||id==='overstock_plus')){var used=[];s.shop.items.forEach(function(it){if(it&&it.type==='joker'&&!it.sold)used.push(it.id);});appended=shelfItem(s,pairBanActive(s)?used:undefined);s.shop.items.push(appended);if(appended.type==='joker')used.push(appended.id);}
    refreshPrices(s);if(appended){markNewOffer(s,appended);addCinemaRepeats(s,s.shop.items,[appended]);}
    note(s,'Redeemed '+voucherById[id].name+'.');
  }
  function buyVoucher(s,payment,index) {
    phase(s,['shop']);var v=voucherStock(s,index);check(v&&!v.sold,'No voucher is available.');check(voucherById[v.id]&&!owned(s,v.id),'This voucher is already owned.');check(!lapVoucherBlocked(s,v.id),'Ante-reducing vouchers are unavailable in this run mode.');check(!UPGRADES[v.id]||owned(s,UPGRADES[v.id]),'Buy the first-tier voucher first.');
    payOffer(s,offerQuote(s,v),payment);spendFoodCoupon(s,v);v.sold=true;if(index===1)delete s.shop.cinemaVoucher;redeemVoucher(s,v.id,true);
    if(index!==1&&s.shop.voucherQueue&&s.shop.voucherQueue.length)s.shop.voucher=s.shop.voucherQueue.shift();
  }
  // The Soul: Arcana/Spectral; Black Hole: Celestial/Spectral (including Omen).
  // Each eligible special occupies a disjoint 0.3% outcome; neither is Oops-boosted.
  // Exact vanilla internal roll ordering is not claimed; duplicate rules still apply.
  function packConsumable(s,type,used) {if(type==='rune')return randomConsumable(s,'rune',used);if(type==='tarot'&&random(s)<0.002)return consumableById.negacardotic;var showman=has(s,'showman'),special=(type==='tarot'?['soul']:type==='planet'?['black_hole']:['soul','black_hole']).filter(function(id){return showman||used.indexOf(id)<0&&!s.consumables.some(function(c){return c.id===id;});});if(special.length){var roll=random(s);if(roll<0.003*special.length)return consumableById[special[Math.floor(roll/0.003)]];}return randomConsumable(s,type,showman?null:used,true);}
  // Shared native generation: free Tag rewards use identical pools, stickers,
  // choices and pack-open triggers without payment, shop generation or buy XP.
  function beginPack(s,def,context) {var choices=[],used=[],extra=def.type==='mixed'?0:s.progressionEnabled===true&&Number.isInteger(s.playerLevel)&&s.playerLevel>=19&&s.playerLevel<=100?1:0,pb=pairBanActive(s);
    if(def.type==='spectral'&&has(s,'seanced_joker')&&stageACounter(s,'spectralsUsed')>=10)extra++;
    // More offered options, NOT another selection. Frozen already-open packs
    // are untouched; paid packs and free Tag packs share this generation path.
    for(var i=0;i<(s.deckId==='yanma'?3:def.count+extra);i++){var choice;if(def.type==='joker'){choice=jokerItem(s,undefined,undefined,undefined,undefined,pb?used:undefined);if(pb||!has(s,'showman')){var tries=0;while(used.indexOf(choice.id)>=0&&tries++<30)choice=jokerItem(s,undefined,undefined,undefined,undefined,pb?used:undefined);}}
      else if(def.type==='mixed'){var mixType=i===0?'joker':i===1?'planet':'tarot';if(mixType==='joker'){choice=jokerItem(s,undefined,undefined,undefined,undefined,pb?used:undefined);if(pb||!has(s,'showman')){var mixTries=0;while(used.indexOf(choice.id)>=0&&mixTries++<30)choice=jokerItem(s,undefined,undefined,undefined,undefined,pb?used:undefined);}}else choice=clone(packConsumable(s,mixType,used));}
      else if(def.type==='bug'){if(def.id==='jumbo_bug2')choice=bugJokerItem(s,(pb||!has(s,'showman'))?used:null,BUG2_JOKER_IDS);else if(def.id==='mega_bug'&&i%2===1)choice=chitinItem(s);else choice=bugJokerItem(s,(pb||!has(s,'showman'))?used:null);}
      else if(def.type==='card'){choice=cardItem(s,true);choice.card.enhancement=random(s)<0.4?pick(s,ROLL_ENHANCEMENTS):null;choice.card.seal=random(s)<0.2?pick(s,Object.keys(SEALS)):null;if(s.deckId==='negative')choice.card.edition='negative';choice.description=describeCard(choice.card);}
      else {var type=def.type;if(type==='tarot'&&owned(s,'omen_globe')&&random(s)<0.2)type='spectral';if(i===0&&def.type==='planet'&&owned(s,'telescope'))choice=clone(planets.find(function(p){return p.hand===topHand(s);}));else choice=clone(packConsumable(s,type,used));}
      if(s.deckId==='negative'&&choice&&choice.type!=='joker'&&choice.type!=='card')choice.edition='negative';
      delete choice.sold;choices.push(choice);used.push(choice.id);
    }
    addCinemaRepeats(s,choices,choices.slice());
    s.pack=Object.assign({name:def.name,id:def.id,choices:choices,remaining:s.deckId==='yanma'?Math.min(def.choose,3):def.choose},context);s.phase='pack';eachAbility(s,captureJokerBindings(s),'packOpen',function(j){if(j.id==='hallucination'&&favorableChance(s,2))addConsumable(s,randomConsumable(s,'tarot').id);});
  }
  function openPack(s,index,payment) {phase(s,['shop']);check(Number.isInteger(index)&&s.shop.packs[index],'Choose an available pack.');var p=s.shop.packs[index];check(!p.sold,'This pack is already open.');var def=packById[p.id];check(def,'Unknown Booster Pack.');payOffer(s,offerQuote(s,p),payment);spendFoodCoupon(s,p);p.sold=true;beginPack(s,def);}
  function openNextTagPack(s,returnPhase) {
    check(returnPhase==='select'||returnPhase==='shop','Invalid Tag pack return phase.');
    check(Array.isArray(s.tagPackQueue)&&s.tagPackQueue.length,'No pending Tag pack is available.');
    var entry=s.tagPackQueue[0];check(entry&&entry.packId==='mega_buffoon'&&entry.tagId==='buffoon','Invalid pending Tag pack.');
    var opened=s.tagPacksOpened===undefined?0:s.tagPacksOpened;
    check(Number.isSafeInteger(opened)&&opened>=0&&opened<Number.MAX_SAFE_INTEGER,'Invalid Tag pack opening counter.');
    s.tagPackQueue.shift();s.tagPacksOpened=opened+1;
    beginPack(s,packById[entry.packId],{source:'tag',tagId:entry.tagId,returnPhase:returnPhase});
  }
  // Explicit legacy redemption only. Hydration and read-only queries never
  // consume old tags or regenerate persisted choices. Unredeemed legacy tags
  // still follow their historical shop path; redemption removes that debt once.
  function openPendingTagPack(s) {
    phase(s,['select','shop']);check(!s.pack,'Finish the current pack first.');var returnPhase=s.phase;
    s.tags=s.tags.filter(function(t){if(t.id==='buffoon'){queueBuffoonPack(s);return false;}return true;});
    openNextTagPack(s,returnPhase);
  }
  function finishPack(s) {
    var tag=s.pack.source==='tag',returnPhase=s.pack.returnPhase||'shop';
    check(returnPhase==='select'||returnPhase==='shop','Invalid pack return phase.');
    s.pack=null;s.phase=returnPhase;
    if(tag&&s.tagPackQueue&&s.tagPackQueue.length)openNextTagPack(s,returnPhase);
  }
  function choosePack(s,index) {phase(s,['pack']);check(s.pack&&s.pack.remaining>0,'No pack choices remain.');if(index===-1){s.jokers.forEach(function(j){if(j.id==='red_card'&&isJokerActive(j))j.counter+=3;});finishPack(s);return;}
    check(Number.isInteger(index)&&s.pack.choices[index],'Choose an available pack card.');var item=s.pack.choices[index];check(!item.chosen,'This pack choice was already taken.');var j=acquire(s,item);item.chosen=true;s.pack.remaining--;if(!s.pack.remaining)finishPack(s);if(item.type==='joker'&&item.id===KART_JOKER)enterKart(s,j);refreshPrices(s);
  }
  function sellJoker(s,index) {
    check(Number.isInteger(index)&&s.jokers[index],'Choose an owned Joker.');var j=s.jokers[index],controller=kartOpen(s)&&j.uid===s.kart.controller;
    phase(s,['select','play','shop','pack'],controller);
    if(controller){
      // Capture physical members once. A sale effect or reserve promotion may
      // move rows; it cannot enroll new Joker UIDs midway through this batch.
      var saga=kartSaleMembers(s).map(x=>x.uid);
      check(!kartSaleBlocked(s),'An Eternal Mario Saga Joker blocks this sale. Retire without selling to keep your Jokers.');
      exitKart(s,false);sellJokerRow(s,j,true);
      saga.forEach(id=>{var x=ownedJokerRows(s).find(x=>x.uid===id);if(x)sellJokerRow(s,x,false);});
      return;
    }
    sellJokerRow(s,j,false);
  }
  function sellJokerRow(s,j,alreadyRemoved){
    check(!j.eternal,'Eternal Jokers cannot be sold.');
    // Resolve the sold physical emitter before removal; unsold copies do not
    // observe another Joker's self-sale effect. Payment/stickers remain physical.
    var saleBinding=resolveJokerAbility(s.jokers,j.uid),saleAbility=saleBinding&&eventAllowed(saleBinding,'soldSelf')?saleBinding.ability:null;
    var proceeds=rankSellValue(s,j);
    if(interestOwn(j,'batSellOffset')&&!alteredSagaSale(j)){
      check(interestNat(proceeds,BAT_MAX_DOLLARS),'Invalid altered Joker sales proceeds.');
      var bank=s.money+proceeds,earned=s.stats.moneyEarned+proceeds;
      check(Number.isSafeInteger(Math.round(bank*100))&&Number.isSafeInteger(Math.round(earned*100)),'Altered Joker sale exceeds safe cents.');
    }
    if(alteredSagaSale(j))sagaCash(s,saleValueCoins(j));else addMoney(s,proceeds,'sale');
    liquidateHoney(s,j);if(!alreadyRemoved)check(destroyJoker(s,j),'The owned Joker changed before its sale.');
    if(j.id==='pickaxe_joker'&&!physicalJoker(s,'pickaxe_joker')){
      var converted=Math.ceil((s.gold?.units||0)/GOLD_PER_DOLLAR);delete s.gold;
      if(converted){check(Number.isSafeInteger(Math.round((s.money+converted)*100))&&Number.isSafeInteger(Math.round((s.stats.moneyEarned+converted)*100)),'Gold conversion exceeds safe cents.');addMoney(s,converted);note(s,'Last Pickaxe: Gold → $'+converted+'.');}
    }
    if(saleAbility&&saleAbility.id==='luchador'&&s.phase==='play'&&s.blindIndex===2)s.bossDisabled=true;if(s.phase==='play'&&s.bossId==='verdant_leaf')s.bossDisabled=true;if(saleAbility&&saleAbility.id==='diet_cola')grantTag(s,'double',true);
    recordCardSale(s);
    // Removing a Negative Invisible Joker also removes its slot: check capacity
    // after the sale, before consuming RNG or constructing the duplicate.
    refresh(s);
    if(j.id==='invisible_joker'&&isJokerActive(j)&&j.counter>=2&&s.jokers.length&&s.jokers.length<s.jokerSlots){
      var candidates=s.jokers.filter(x=>x.id!==KART_JOKER);if(candidates.length)s.jokers.push(copyOwnedJoker(s,pick(s,candidates)));
    }
    if(s.phase==='play'&&s.blindIndex===2)s.target=blindInfo(s).target;applyDebuffs(s,true);refreshPrices(s);note(s,'Sold '+jokerById[j.id].name+'.');
  }
  function moveJoker(s,index,direction) {phase(s,['select','play','shop','pack']);check(Number.isInteger(index)&&s.jokers[index],'Choose an owned Joker.');check(direction===-1||direction===1,'Move left or right.');var to=index+direction;check(to>=0&&to<s.jokers.length,'That Joker is already at the edge.');var j=s.jokers[index];s.jokers[index]=s.jokers[to];s.jokers[to]=j;}
  function targetCards(s,ids,min,max) {return selected(s,ids,s.phase==='play'?s.hand:s.cards,max,min);}
  function useConsumable(s,index,ids,options) {
    var cap=cardModifierCap(selectionActualLevel(options));
    phase(s,['select','play','shop']);ids=ids||[];check(!activeBoss(s,'silverfish'),'The Silverfish: consumables cannot be used during this Blind.');check(Number.isInteger(index)&&s.consumables[index],'Choose an owned consumable.');var c=s.consumables[index],def=consumableById[c.id];check(def,'Unknown consumable.');check(!(s.deckId==='yanma'&&(c.id==='strength'||c.id==='sculptor')),'Yanma Deck cards stay rank 3 or 6 with +1 Extra Chip.');s.consumables.splice(index,1);refresh(s);var targets,pool=s.phase==='play'?s.hand:s.cards;
    if(def.type==='planet'){level(s,def.hand,1+potionEffects(s).planetBonusLevels);s.planetTypes[def.id]=true;s.jokers.forEach(function(j){if(j.id==='constellation'&&isJokerActive(j))j.counter+=0.1;});}
    else if(def.type==='rune'){
      s.stats.runesUsed=(s.stats.runesUsed||0)+1;
      switch(c.id){
        case 'rune_ember':var emberBefore=s.money;addMoney(s,8);note(s,'Ember Rune: +$'+(s.money-emberBefore)+'.');break;
        case 'rune_tide':level(s,topHand(s),1);note(s,'Tide Rune: leveled up '+HANDS[topHand(s)][0]+'.');break;
        case 'rune_ward':targets=targetCards(s,ids,1,1);targets[0].seal=pick(s,Object.keys(SEALS));note(s,'Ward Rune: added '+targets[0].seal+' Seal.');break;
        case 'rune_echo':targets=targetCards(s,ids,1,1);check(canSetNativeCardModifier(targets[0],'enhancement',cap),'A selected card already meets or exceeds the card modifier limit.');targets[0].enhancement='echo';break;
        case 'rune_prism':var addedPlanets=0;for(var rp=0;rp<2;rp++)if(addConsumable(s,randomConsumable(s,'planet').id))addedPlanets++;check(addedPlanets,'No free consumable slots.');break;
        case 'rune_forge':targets=targetCards(s,ids,1,1);check(!targets[0].edition,'Forge Rune requires an uneditioned card.');check(canAddCardModifier(targets[0],cap),'This card already meets or exceeds the card modifier limit.');targets[0].edition=effectEdition(s);break;
      }
    }
    else {
      var enhance={magician:['lucky',2],empress:['mult',2],hierophant:['bonus',2],lovers:['wild',1],chariot:['steel',1],justice:['glass',1],devil:['gold',1],tower:['stone',1],chrysalis:['chitin',2],chameleon:['anyrank',2]},seals={talisman:'gold',deja_vu:'red',trance:'blue',medium:'purple'},suits={star:'D',moon:'C',sun:'H',world:'S'};
      if(enhance[c.id]){targets=targetCards(s,ids,1,enhance[c.id][1]);check(targets.every(function(x){return canSetNativeCardModifier(x,'enhancement',cap);}), 'A selected card already meets or exceeds the card modifier limit.');targets.forEach(function(x){x.enhancement=enhance[c.id][0];});}
      else if(seals[c.id]){targets=targetCards(s,ids,1,1);targets[0].seal=seals[c.id];}
      else if(suits[c.id]){targets=targetCards(s,ids,1,3);targets.forEach(function(x){x.suit=suits[c.id];});}
      else switch(c.id){
        case 'negacardotic':targets=targetCards(s,ids,1,1);check(targets[0].edition!=='negative','That card is already Negative.');check(canAddCardModifier(targets[0],cap),'This card already meets or exceeds the card modifier limit.');targets[0].edition='negative';break;
        case 'fool':check(s.lastConsumable&&s.lastConsumable!=='fool'&&consumableById[s.lastConsumable].type!=='spectral'&&!(pairBanActive(s)&&consumableById[s.lastConsumable].type==='planet'&&pairBanHand(consumableById[s.lastConsumable].hand)),'No previous Tarot or Planet is available to copy.');check(addConsumable(s,s.lastConsumable),'No free consumable slots.');break;
        case 'high_priestess':case 'emperor':var type=c.id==='emperor'?'tarot':'planet',added=0;for(var i=0;i<2;i++)if(addConsumable(s,randomConsumable(s,type).id))added++;check(added,'No free consumable slots.');break;
        case 'hermit':if(kartLive(s))addRaceCoins(s,s.kart.coins);else addMoney(s,Math.min(20,Math.max(0,s.money)));break;
        case 'wheel_of_fortune':var eligible=s.jokers.filter(function(j){return !j.edition;});check(eligible.length,'No uneditioned Joker is available.');if(favorableChance(s,4))pick(s,eligible).edition=effectEdition(s);else note(s,'The Wheel of Fortune: no effect.');break;
        case 'strength':targets=targetCards(s,ids,1,2);targets.forEach(function(x){x.rank=x.rank===14?2:x.rank+1;});break;
        case 'hanged_man':destroyCards(s,targetCards(s,ids,1,2));break;
        case 'death':targets=targetCards(s,ids,2,2);targets.sort(function(a,b){return pool.indexOf(a)-pool.indexOf(b);});var originalId=targets[0].id,copy=clone(targets[1]);Object.keys(targets[0]).forEach(function(k){delete targets[0][k];});Object.assign(targets[0],copy,{id:originalId});break;
        case 'temperance':var worth=Math.min(50,s.jokers.reduce(function(n,j){return n+sellValue(j);},0));if(!Number.isInteger(worth)&&s.jokers.some(alteredSagaSale))sagaCash(s,2*worth);else addMoney(s,worth);break;
        case 'judgement':addJoker(s,randomJoker(s).id);break;
        case 'familiar':case 'grim':case 'incantation':check(pool.length,'No playing cards are available.');destroyCards(s,[pick(s,s.phase==='play'?handInDrawOrder(s):pool)]);var number=c.id==='familiar'?3:c.id==='grim'?2:4;for(var q=0;q<number;q++){var rank=c.id==='familiar'?11+int(s,3):c.id==='grim'?14:2+int(s,9),nc=newCard(s,rank,pick(s,SUITS));nc.enhancement=pick(s,ROLL_ENHANCEMENTS.filter(function(e){return e!=='stone';}));addCard(s,nc,s.phase==='play'?'hand':undefined);}break;
        case 'aura':targets=targetCards(s,ids,1,1);check(!targets[0].edition&&!targets[0].emeraldLayers,'Aura requires an uneditioned playing card.');check(canAddCardModifier(targets[0],cap),'This card already meets or exceeds the card modifier limit.');targets[0].edition=effectEdition(s);break;
        case 'wraith':addJoker(s,randomJoker(s,'rare').id);emptyRunCash(s);break;
        case 'sigil':check(pool.length,'No playing cards are available.');var whichSuit=pick(s,SUITS);pool.forEach(function(x){x.suit=whichSuit;});break;
        case 'ouija':check(pool.length,'No playing cards are available.');var rank2=int(s,13)+2;pool.forEach(function(x){x.rank=rank2;});s.handSizeBonus--;break;
        case 'ectoplasm':var nonnegative=s.jokers.filter(function(j){return j.edition!=='negative';});check(nonnegative.length,'No eligible Joker is available.');pick(s,nonnegative).edition='negative';s.handSizeBonus-=1+s.ectoplasms;s.ectoplasms++;break;
        case 'immolate':check(pool.length>=5,'Immolate requires at least 5 available cards.');destroyCards(s,shuffle(s,s.phase==='play'?handInDrawOrder(s):pool.slice()).slice(0,5));addMoney(s,20);break;
        case 'ankh':var copyPool=s.jokers.filter(j=>j.id!==KART_JOKER);check(copyPool.length,'Ankh requires a copyable Joker.');check(s.jokers.length<s.jokerSlots,'Ankh needs a free Joker slot.');var keep=pick(s,copyPool),other=copyOwnedJoker(s,keep);if(kartOpen(s)&&s.jokers.some(j=>j.uid===s.kart.controller))exitKart(s,false);s.jokers=s.jokers.filter(function(j){return j.uid===keep.uid||j.eternal;});refresh(s);check(s.jokers.length<s.jokerSlots,'Ankh needs room for its copied Joker.');s.jokers.push(other);break;
        case 'hex':var plain=s.jokers.filter(function(j){return !j.edition;});check(plain.length,'Hex requires an uneditioned Joker.');var chosen=pick(s,plain);chosen.edition='poly';if(kartOpen(s)&&chosen.uid!==s.kart.controller&&s.jokers.some(j=>j.uid===s.kart.controller))exitKart(s,false);s.jokers=s.jokers.filter(function(j){return j.uid===chosen.uid||j.eternal;});break;
        case 'cryptid':targets=targetCards(s,ids,1,1);for(var z=0;z<2;z++)addCard(s,copyCard(s,targets[0]),s.phase==='play'?'hand':undefined);break;
        case 'soul':addJoker(s,randomJoker(s,'legendary').id);break;
        case 'black_hole':availableHandKeys(s).forEach(function(k){level(s,k,1);});break;
        case 'sculptor':targets=targetCards(s,ids,1,1);targets[0].bonusChips=(targets[0].bonusChips||0)+15;break;
        case 'architect':targets=targetCards(s,ids,1,1);check(canSetNativeCardModifier(targets[0],'enhancement',cap),'A selected card already meets or exceeds the card modifier limit.');targets[0].enhancement='bonus';targets[0].seal='blue';break;
        case 'alchemist':targets=targetCards(s,ids,1,1);check(canSetNativeCardModifier(targets[0],'enhancement',cap),'A selected card already meets or exceeds the card modifier limit.');targets[0].enhancement='gold';targets[0].seal='gold';break;
        case 'trickster':targets=targetCards(s,ids,2,2);var tmpRank=targets[0].rank;targets[0].rank=targets[1].rank;targets[1].rank=tmpRank;break;
        case 'weaver':targets=targetCards(s,ids,2,2);var tmpSuit=targets[0].suit;targets[0].suit=targets[1].suit;targets[1].suit=tmpSuit;break;
        case 'oracle':var least=availableHandKeys(s).reduce(function(a,k){return (s.stats.handCounts[k]||0)<(s.stats.handCounts[a]||0)?k:a;},availableHandKeys(s)[0]);level(s,least,1);break;
        case 'steward':addMoney(s,Math.min(5,s.jokers.length));break;
        default:fail('This consumable effect is not implemented.');
      }
      if(def.type==='tarot'){s.tarotsUsed++;progressEvent(s,'tarot-use',3,{tarotId:def.id});}
    }
    if(def.type==='spectral')stageAIncrement(s,'spectralsUsed');
    if(c.id!=='fool'&&def.type!=='spectral')s.lastConsumable=c.id;applyDebuffs(s,true);refreshPrices(s);if(s.phase==='play')maybeLose(s);note(s,'Used '+c.name+'.');
  }
  function sellConsumable(s,index) {phase(s,['select','play','shop']);check(Number.isInteger(index)&&s.consumables[index],'Choose an owned consumable.');var c=s.consumables[index];addMoney(s,sellValue(c),'sale');s.consumables.splice(index,1);recordCardSale(s);note(s,'Sold '+c.name+'.');}
  function rerollBoss(s,payment) {phase(s,['select','shop']);check(owned(s,'directors_cut')||owned(s,'retcon'),"Director's Cut or Retcon is required.");check(owned(s,'retcon')||!s.bossRerolled,'The Boss has already been rerolled this Ante.');payFor(s,bossRerollCost(s),payment);if(s.rankBossSkip&&s.rankBossSkip.spent!==true)delete s.rankBossSkip;s.bossId=pickBoss(s);s.bossRerolled=true;}
  function labFields(v,required,optional) {return !!v&&typeof v==='object'&&dataFields(v,Object.keys(v))&&required.every(function(k){return Object.prototype.hasOwnProperty.call(v,k);})&&Object.keys(v).every(function(k){return required.concat(optional).indexOf(k)>=0;});}
  function simulate(spec) {
    check(labFields(spec,['seed','cards','jokers','handLevel'],[]),'Supply only a practice seed, cards, Jokers and hand level.');
    check(typeof spec.seed==='string'&&spec.seed.length>0&&spec.seed.length<=64,'Practice seed must contain 1–64 characters.');
    check(Number.isSafeInteger(spec.handLevel)&&spec.handLevel>=1&&spec.handLevel<=100,'Practice hand level must be 1–100.');
    check(Array.isArray(spec.cards)&&spec.cards.length>=1&&spec.cards.length<=6,'Choose 1–6 practice cards.');
    check(Array.isArray(spec.jokers)&&spec.jokers.length<=10,'Choose at most 10 practice Jokers.');
    var cs=spec.cards.map(function(c,i){
      check(labFields(c,['rank','suit'],['enhancement','edition','seal'])&&Number.isInteger(c.rank)&&c.rank>=2&&c.rank<=14&&SUITS.indexOf(c.suit)>=0,'Invalid practice playing card.');
      check(c.enhancement==null||Object.prototype.hasOwnProperty.call(ENHANCEMENTS,c.enhancement),'Unknown practice enhancement.');
      check(c.edition==null||['foil','holo','poly','negative','ghost','prism'].indexOf(c.edition)>=0,'Unknown practice card edition.');
      check(c.seal==null||Object.prototype.hasOwnProperty.call(SEALS,c.seal),'Unknown practice seal.');
      return {id:'lab-'+(i+1),rank:c.rank,suit:c.suit,enhancement:c.enhancement||null,edition:c.edition||null,seal:c.seal||null,bonusChips:0};
    });
    spec.jokers.forEach(function(j){check(labFields(j,['id'],['edition','evolved'])&&Object.prototype.hasOwnProperty.call(jokerById,j.id)&&isPracticeJoker(j.id)&&(j.edition==null||['foil','holo','poly','negative','ghost','prism'].indexOf(j.edition)>=0)&&(j.evolved===undefined||typeof j.evolved==='boolean'&&(!j.evolved||!!suitEvolution(j))),'Invalid practice Joker.');});
    var s=newRun('red',spec.seed);practiceRuns.add(s);
    try {
      atomic(startBlind)(s);
      // Keep a normal 52-card base deck, no held cards, no profile/earned events.
      s.cards=cs.concat(s.cards.slice(cs.length));s.hand=cs;s.drawPile=s.cards.slice(cs.length);s.discardPile=[];s.target=1e12;
      s.jokers=spec.jokers.map(function(j){var x=jokerInstance(s,j.id,j.edition);if(j.evolved){x.evolution={version:1};x.evolution[suitEvolution(j).key]=50;}return x;});refresh(s);
      var chosen=cs.map(function(c){return c.id;}),p=preview(s,chosen);s.levels[p.key]=spec.handLevel;p=preview(s,chosen);
      atomic(play)(s,chosen);
      var r=s.lastResult,safe={};['name','key','handLevel','chips','mult','total','lines','scoringTriggers','scoringCards','critEvents'].forEach(function(k){if(Object.prototype.hasOwnProperty.call(r,k))safe[k]=r[k];});
      return clone({kind:'combo-lab-result',practiceOnly:true,seed:spec.seed,preview:p,result:safe});
    } finally {practiceRuns.delete(s);}
  }
  function sagaCardLayers(c){return c.faceDown?[]:[['Ice','Packed Ice','Frozen'][c.sagaIce?.stage-1],c.sagaThorn?'Thorny':null].filter(Boolean);}
  function describeCard(c) {
    check(c&&SUIT_NAMES[c.suit],'Unknown playing card.');if(c.faceDown)return 'Face-down card. Rank, suit and modifiers are hidden.';
    var lines=[c.enhancement==='stone'?'Stone card':(RANK_NAMES[c.rank]||c.rank)+' of '+SUIT_NAMES[c.suit]];if(c.enhancement)lines.push(ENHANCEMENTS[c.enhancement]||'Unknown enhancement.');else lines.push('Base card: +'+rankChips(c)+' Chips when scored.');if(c.paper)lines.push('Paper: +20 Chips, −3 Mult per scoring trigger.');if(c.edition)lines.push(c.edition==='negative'?'Negative: +1 hand size while in your deck.':(EDITIONS[c.edition]||'Unknown edition.'));if(c.emeraldLayers)lines.push('Emerald ×'+c.emeraldLayers+': ×5 Mult per layer per scoring trigger; 1 in 10 chance to break per scored hand.');if(c.seal)lines.push(SEALS[c.seal]||'Unknown Seal.');if(c.zapped===true)lines.push('Zapped: with Eelecktrik active, half this card’s base Chips become Charge.');if(c.bonusChips)lines.push('Permanent bonus: +'+c.bonusChips+' Chips when scored.');if(c.debuffed)lines.push('Debuffed: no Chips, card effects, edition, Seal or card-triggered Joker effects.');
    const layers=sagaCardLayers(c);if(c.sagaIce)lines.push(layers[0]+': +'+[5,10,30][c.sagaIce.stage-1]+' Chips per score. '+(c.sagaIce.stage===3?'×1.10 Mult while held. ':'')+'Blocks manual movement.');
    if(c.sagaThorn)lines.push('Thorny: when scored, destroys the immediate played card on each side after scoring.');
    if(c.studyChips)lines.push('Study: +'+c.studyChips+' permanent Chips when scored.');
    if(c.studyTier)lines.push('Study colour '+STUDY_TIER_NAMES[c.studyTier]+': +'+STUDY_TIER_MULT[c.studyTier]+' Mult when scored.');
    if(c.studyDown)lines.push('Study: answered wrong this round; it does not score until the next round.');
    if(c.cardLevel)lines.push('Card Level '+c.cardLevel+': +'+(5*c.cardLevel)+'% card effects. '+(c.cardLevel>=CARD_LEVEL_MAX?'Max level.':(c.cardXp||0)+'/'+cardLevelXpReq(c.cardLevel+1)+' XP to next level.'));
    return lines.join('\n');
  }
  const api={version:1,decks:decks,playableDecks:playableDecks,colourfulHues:COLOURFUL_HUES,startingHandKeys:startingHandKeys,stakes:stakes,jokers:jokers,tags:tags,planets:planets,tarots:tarots,spectrals:spectrals,runes:runes,fusions:FUSION_RECIPES,fuseJokers:fuseJokers,fusionCost:fusionCost,vouchers:vouchers,pairBanActive:pairBanActive,pairBanHand:pairBanHand,pairBanJoker:pairBanJoker,runSpeed:runSpeed,shopEditionOdds:shopEditionOdds,editionRank:editionRank,editionRollTable:editionRollTable,editionRollPreview:editionRollPreview,applyEdition:applyEdition,edition:edition,editionWeights:editionWeights,bosses:bosses,packs:PACKS,curses:CURSES,booster:BOOSTER_DEF,enhancements:clone(ENHANCEMENTS),editions:clone(EDITIONS),seals:clone(SEALS),hands:clone(HANDS),
    readWorld:readWorld,worldRecord:worldRecord,isBossRush:isBossRush,isKartRun:isKartRun,hasKartMarker:hasKartMarker,kartOpen:kartOpen,kartLive:kartLive,kartGrid:kartGrid,kartGo:atomic(kartGo),kartTime:atomic(kartTime),kartPassiveClock:kartPassiveClock,kartSpeedSource:kartSpeedSource,kartSaleBlocked:kartSaleBlocked,retireBlockedKart:atomic(retireBlockedKart),kartFinishBonus:kartFinishBonus,kartListedOdds:kartListedOdds,lapVoucherBlocked:lapVoucherBlocked,raceCash:raceCash,
    achievements:[{id:'first_blind',name:'First Blind',description:'Win a Blind.'},{id:'ante_eight',name:'Eight Antes',description:'Defeat the Ante 8 Boss.'}],
    adderChips:adderChips,adderHidden:ADDER_HIDDEN,canSellPotion:canSellPotion,sellPotion:atomic(sellPotion),cookieJokerUids:cookieJokerUids,cookieClick:atomic(cookieClick),isSagaJoker:function(id){return SAGA_IDS.has(id);},cofferCoins:cofferCoins,sagaCardLayers:sagaCardLayers,honeyStock:honeyStock,canSellHoney:canSellHoney,sellHoney:atomic(sellHoney),selectionGroup:selectionGroup,canMoveHandCard:canMoveHandCard,moveHandCard:atomic(moveHandCard),
    isLabMarked:isLabMarked,critClockBoostActive:critClockBoostActive,jokerRunScaling:jokerRunScaling,validateRunVersion:validateRunVersion,validateRunMode:validateRunMode,validateJokerEvolution:validateJokerEvolution,validateRunEvolution:validateRunEvolution,evolutionInfo:evolutionInfo,simulate:simulate,validateDeckProfile:validateDeckProfile,deckDescription:deckDescription,withPokerEvents:withPokerEvents,withTutorialPolicy:withTutorialPolicy,prepareTutorial:atomic(prepareTutorial),newRun:newRun,evaluate:evaluate,preview:preview,selectionLimit:selectionLimit,blindInfo:blindInfo,studyQuiz:studyQuiz,studyCheck:studyCheck,studyTierMult:function(t){return STUDY_TIER_MULT[t]||0;},studyBank:studyQuestions,studyTitle:studyTitle,frenzyInfo:frenzyInfo,describeCard:describeCard,cardLevelMax:CARD_LEVEL_MAX,cardLevelXpReq:cardLevelXpReq,cardLevelFactor:cardLevelFactor,cardScale:cardScale,cardLevelsActive:cardLevelsActive,summary:summary,isJokerActive:isJokerActive,isBugJoker:isBugJoker,jokerScaling:jokerScaling,perCardJoker:PER_CARD_JOKER,yanmaJokerDescription:yanmaDescription,jokerDescription:function(s,j){var d=jokerById[j&&j.id]||j;return s&&s.deckId==='yanma'?yanmaDescription(s,d):(d&&d.description);},jokerCounterStart:jokerCounterStart,orbitalTarget:orbitalTarget,orbitalLevels:ORBITAL_LEVELS,isJokerCoinLocked:isJokerCoinLocked,creditLimit:creditLimit,currencyInfo:currencyInfo,goldState:goldState,withGoldClock:withGoldClock,ownsStageBProvider:function(s,id){return RUN_CURRENCIES.some(function(row){return row.id===id&&physicalJoker(s,row.joker);});},isPracticeJoker:isPracticeJoker,cardModifierCap:cardModifierCap,cardModifierCount:cardModifierCount,canSetNativeCardModifier:canSetNativeCardModifier,validCardModifiers:validCardModifiers,validRunCardLayers:validRunCardLayers,hasStageDData:hasStageDData,validStageDData:validStageDData,dialgaInfo:dialgaInfo,canActivateDialga:canActivateDialga,activateDialga:stageDAction(activateDialga),settleDialga:stageDAction(settleDialga),watchAd:stageDAction(watchAd),ownsMusicJoker:function(s){return liveStageD(s)&&physicalJoker(s,'music_joker');},xpMultiplier:xpMultiplier,playerXpMultiplier:playerXpMultiplier,bossRerollCost:bossRerollCost,purchaseQuote:purchaseQuote,shopOfferQuote:shopOfferQuote,luckyBugDiscount:luckyBugDiscount,withBankrollSource:withBankrollSource,validateBankrollPair:validateBankrollPair,mothimHP:mothimHP,canMothimAttack:canMothimAttack,copyInfo:copyInfo,probabilityInfo:probabilityInfo,copyCompatibility:clone(COPY_COMPATIBILITY),
    setHandSort:atomic(setHandSort),setLevel10Deal:atomic(setLevel10Deal),setPotionState:atomic(setPotionState),drinkPotion:atomic(drinkPotion),setCoinUnlocks:atomic(setCoinUnlocks),setPlayerLevel:atomic(setPlayerLevel),disableBossOnce:atomic(disableBossOnce),rankBossSkip:atomic(armRankBossSkip),rankBossSkipState:rankBossSkipState,mothimAttack:atomic(mothimAttack),startBlind:atomic(startBlind),skipBlind:atomic(skipBlind),play:yanmaAtomicPlay,discard:atomic(discard),cashout:atomic(cashout),buyFood:atomic(buyFood),buy:atomic(buy),buyUse:atomic(buyUse),reroll:atomic(reroll),buyVoucher:atomic(buyVoucher),openPack:atomic(openPack),openPendingTagPack:atomic(openPendingTagPack),choosePack:atomic(choosePack),sellJoker:atomic(sellJoker),moveJoker:atomic(moveJoker),useConsumable:atomic(useConsumable),sellConsumable:atomic(sellConsumable),abandon:atomic(abandon),continueRun:atomic(continueRun),leaveShop:atomic(leaveShop),nextRound:atomic(leaveShop),rerollBoss:atomic(rerollBoss),sellValue:sellValue,
    moneyInterestEstimate:moneyInterestEstimate,interestBonusLine:interestBonusLine,bankrollInterestEstimate:bankrollInterestEstimate,interestAtCap:interestAtCap,momentumStatus:momentumStatus,momentumFreeReroll:momentumFreeReroll,
    coverage:{decks:decks.length,jokers:jokers.length,tarots:tarots.length,planets:planets.length,spectrals:spectrals.length,vouchers:vouchers.length,tags:tags.length,bosses:bosses.length,stakes:stakes.length,stickers:3},
    _test:{addJoker:function(s,id,edition){return addJoker(s,id,edition);},addConsumable:function(s,id){return addConsumable(s,id);},grantTag:function(s,id){grantTag(s,id);},generateShop:function(s){generateShop(s);},levelUpCue:levelUpCue,offerBooster:function(s){return offerBooster(s);},mirrorCopy:mirrorCopy,curseOf:curseOf,rollShopStickers:rollShopStickers,chance:chance,edition:edition,resolveJokerAbility:resolveJokerAbility,captureJokerBindings:captureJokerBindings,eachAbility:eachAbility,pairBan:{availableHandKeys:availableHandKeys,randomConsumable:randomConsumable,randomJoker:randomJoker,level:level,handLevel:handLevel,topHand:topHand,planetEligible:planetEligible}}
  };
   Object.defineProperty(api,'bindNativeOwnedPlay',{value:bindNativeOwnedPlay,enumerable:true,writable:false,configurable:false});
   for(const name of ['kartGo','kartTime','kartSpeedSource'])Object.defineProperty(api,name,{writable:false,configurable:false});
  Object.defineProperty(api,'claimNativeRankStart',{value:claimNativeRankStart});
  Object.defineProperty(api,'rankStartWitness',{value:s=>rankStartWitnesses.get(s),enumerable:true});
  Object.defineProperty(api,'setRankRewardSource',{value:setRankRewardSource,enumerable:true,writable:false,configurable:false});
  Object.defineProperties(api,{validateRankRewardCoverage:{value:validateRankRewardCoverage,enumerable:true},rankRewardWitness:{value:rankRewardWitness,enumerable:true},rankFreeReroll:{value:rankFreeReroll,enumerable:true},sellPrice:{value:rankSellValue,enumerable:true}});
  Object.defineProperties(api,{bankrollInterestLedger:{value:bankrollInterestLedger,enumerable:true},validSignedInterestTotal:{value:validSignedInterestTotal,enumerable:true}});
  return api;
});

})();
;

/* ==== combo-lab.js ==== */
/* Combo Lab: DOM + memory only. No application, save, profile or host authority. */
(function(){'use strict';
const E=window.BO,$=s=>document.querySelector(s),esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),clone=v=>JSON.parse(JSON.stringify(v)),suits={C:'♣ Clubs',D:'♦ Diamonds',H:'♥ Hearts',S:'♠ Spades'},rank=n=>({11:'J',12:'Q',13:'K',14:'A'}[n]||n),names=k=>k.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase()),catalog=E.jokers.filter(j=>E.isPracticeJoker(j.id)).sort((a,b)=>a.name.localeCompare(b.name));
const defaults=()=>({seed:'COMBO-LAB-1',handLevel:1,cards:[2,3,4,5,6,7].map((rank,i)=>({rank,suit:['C','D','H','S','C','D'][i],enhancement:null,edition:null,seal:null})),jokers:[{id:'gluttonous_joker',edition:null,evolved:false}]});
let spec=defaults(),last=null;
function options(entries,value){return entries.map(([v,label])=>'<option value="'+esc(v)+'"'+(String(value??'')===String(v)?' selected':'')+'>'+esc(label)+'</option>').join('');}
function choose(label,field,entries,value,index,kind){return '<label>'+label+'<select data-kind="'+kind+'" data-index="'+index+'" data-field="'+field+'" aria-label="'+label+' '+kind+' '+(index+1)+'">'+options(entries,value)+'</select></label>';}
function order(kind,i,count){return '<div class="order"><button data-action="up" data-kind="'+kind+'" data-index="'+i+'" aria-label="Move '+kind+' '+(i+1)+' earlier"'+(!i?' disabled':'')+'>←</button><button data-action="down" data-kind="'+kind+'" data-index="'+i+'" aria-label="Move '+kind+' '+(i+1)+' later"'+(i===count-1?' disabled':'')+'>→</button><button data-action="remove" data-kind="'+kind+'" data-index="'+i+'" aria-label="Remove '+kind+' '+(i+1)+'"'+(kind==='card'&&count===1?' disabled':'')+'>×</button></div>';}
const base=[['','Base']],editions=[['','Base'],['foil','Foil'],['holo','Holographic'],['poly','Polychrome']];
function render(){
 $('#lab-cards').innerHTML=spec.cards.map((c,i)=>'<article class="card '+(['H','D'].includes(c.suit)?'red':'')+'"><header><strong>'+esc(rank(c.rank)+' '+suits[c.suit].split(' ')[0])+'</strong>'+order('card',i,spec.cards.length)+'</header><div class="pair">'+choose('Rank','rank',Array.from({length:13},(_,k)=>[k+2,rank(k+2)]),c.rank,i,'card')+choose('Suit','suit',Object.entries(suits),c.suit,i,'card')+'</div>'+choose('Enhancement','enhancement',base.concat(Object.keys(E.enhancements).map(k=>[k,names(k)])),c.enhancement,i,'card')+'<div class="pair">'+choose('Edition','edition',editions,c.edition,i,'card')+choose('Seal','seal',base.concat(Object.keys(E.seals).map(k=>[k,names(k)])),c.seal,i,'card')+'</div></article>').join('');
 $('#lab-jokers').innerHTML=spec.jokers.length?spec.jokers.map((j,i)=>'<div class="joker">'+choose('Joker '+(i+1),'id',catalog.map(j=>[j.id,j.name]),j.id,i,'joker')+choose('Edition','edition',editions.concat([['negative','Negative']]),j.edition,i,'joker')+(E.evolutionInfo(j)?'<label class="toggle"><input type="checkbox" data-kind="joker" data-index="'+i+'" data-field="evolved"'+(j.evolved?' checked':'')+'>Evolved (practice)</label>':'<span></span>')+order('joker',i,spec.jokers.length)+'</div>').join(''):'<p class="hint">No Jokers. Test just the cards, or add one.</p>';
 $('#lab-add-card').disabled=spec.cards.length===6;$('#lab-add-joker').disabled=spec.jokers.length===10;
}
function dirty(){const out=$('#lab-result');out.dataset.ready='false';out.innerHTML='<h2>Combo changed</h2><p>Test again to see the new score. Replay last keeps your previous test.</p>';$('#lab-error').textContent='';}
function score(value){try{const report=E.simulate(value),r=report.result,f=n=>new Intl.NumberFormat('en-US',{maximumFractionDigits:6}).format(n),out=$('#lab-result');out.innerHTML='<h2>'+esc(r.name)+' '+(['Straight+1','Flush+1'].includes(r.name)?'Lvl':'Level')+' '+r.handLevel+'</h2><div class="total">'+esc(f(r.total))+'</div><p class="numbers"><span>'+esc(f(r.chips))+' Chips</span> × <b>'+esc(f(r.mult))+' Mult</b></p><p class="hint">Practice score · '+r.scoringTriggers+' physical scoring triggers · seed '+esc(report.seed)+'</p><div class="triggers">'+r.scoringCards.map(c=>'<span>Card '+esc(c.cardId.replace('lab-',''))+' · '+c.triggers+(c.triggers===1?' trigger':' triggers')+'</span>').join('')+'</div><details><summary>How this combo scored</summary><ol>'+r.lines.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol></details>';out.dataset.ready='true';out.dataset.total=String(r.total);$('#lab-error').textContent='';last=clone(value);$('#lab-replay').disabled=false;}catch(e){$('#lab-error').textContent=e.message;$('#lab-result').dataset.ready='false';}}
document.addEventListener('change',e=>{const t=e.target;if(t.id==='lab-seed'){spec.seed=t.value;dirty();return;}if(t.id==='lab-level'){spec.handLevel=Number(t.value);dirty();return;}if(!t.dataset.field)return;const list=t.dataset.kind==='card'?spec.cards:spec.jokers,item=list[Number(t.dataset.index)];if(!item)return;const field=t.dataset.field;item[field]=field==='evolved'?t.checked:field==='rank'?Number(t.value):t.value||null;if(field==='id')item.evolved=false;dirty();render();});
document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t||t.disabled)return;if(t.id==='lab-test'){spec.seed=$('#lab-seed').value;spec.handLevel=Number($('#lab-level').value);score(clone(spec));return;}if(t.id==='lab-replay'){if(last)score(clone(last));return;}if(t.id==='lab-reset'){spec=defaults();last=null;$('#lab-seed').value=spec.seed;$('#lab-level').value=spec.handLevel;$('#lab-replay').disabled=true;dirty();render();return;}if(t.id==='lab-close'){window.close();$('#lab-close-note').textContent='Close this tab to return to your game. Nothing was saved here.';return;}if(t.id==='lab-add-card'){if(spec.cards.length<6)spec.cards.push({rank:14,suit:'S',enhancement:null,edition:null,seal:null});dirty();render();return;}if(t.id==='lab-add-joker'){if(spec.jokers.length<10)spec.jokers.push({id:'joker',edition:null,evolved:false});dirty();render();return;}if(!t.dataset.action)return;const list=t.dataset.kind==='card'?spec.cards:spec.jokers,i=Number(t.dataset.index),other=t.dataset.action==='up'?i-1:i+1;if(t.dataset.action==='remove'){if(t.dataset.kind!=='card'||list.length>1)list.splice(i,1);}else if(other>=0&&other<list.length)[list[i],list[other]]=[list[other],list[i]];dirty();render();});
render();
})();
;
