/* Additive exact-decimal sources. Historical Poker v1 remains byte-shaped and
 * replayable; ONLY an explicit newly completed hand opts into level rewards.
 * Persist integers in thousandths, never rounded wallet balances. No clocks,
 * entropy, storage, initialization on read, or hidden deck access in public view. */
(function(root,factory){'use strict';const n=typeof module==='object'&&module.exports,api=factory(n?require('./emerald-poker'):root.BOEmeraldPoker,n?require('./xp-cost-policy'):root.BOXPCostPolicy);if(n)module.exports=api;else root.BOExpansionRewards=api;})(typeof globalThis!=='undefined'?globalThis:this,function(P,XP){'use strict';
 const MR=typeof module==='object'&&module.exports?require('./manual-restoration-model'):globalThis.BOManualRestoration;
 function declared(s){return own(s,'manualRestoration')?(check(MR&&typeof MR.amount==='function','Declared Poker anchor validator unavailable.'),MR.amount(s,'pokerPxp')):0}
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),MAX=Number.MAX_SAFE_INTEGER,MAX_RECEIPTS=20000;
 const IDS=Object.freeze(Object.keys(P.PAYOUTS)),MONEY=['xpMilli','fpMilli','coinsMilli','medalsMilli','pxpMilli'],SOURCES=['poker','slots','games','strict','surveys'];
 function check(v,m){if(!v)throw Error('Expansion rewards: '+m)}
 function record(v){return !!v&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v))}
 function data(o,k){check(record(o),'expected plain data.');const d=Object.getOwnPropertyDescriptor(o,k);if(!d)return undefined;check(own(d,'value')&&d.enumerable,'accessors and hidden fields are not rewards.');return d.value}
 function fields(o,ks){return record(o)&&Reflect.ownKeys(o).length===ks.length&&ks.every(k=>own(o,k)&&(data(o,k),true))}
 function count(n){return Number.isSafeInteger(n)&&n>=0&&!Object.is(n,-0)}
 function add(a,b){check(count(a)&&count(b)&&a<=MAX-b,'exact source capacity exceeded.');return a+b}
 function list(a,max){if(!Array.isArray(a)||Object.getPrototypeOf(a)!==Array.prototype||a.length>max||Reflect.ownKeys(a).length!==a.length+1)return false;for(let i=0;i<a.length;i++){const d=Object.getOwnPropertyDescriptor(a,String(i));if(!d||!own(d,'value')||!d.enumerable)return false}return true}
 function freeze(v){if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const k of Object.keys(v))freeze(v[k]);Object.freeze(v)}return v}
 const clone=v=>JSON.parse(JSON.stringify(v)),zero=()=>Object.fromEntries(MONEY.map(k=>[k,0]));
  function levelInfo(total){check(typeof total==='number'&&Number.isFinite(total)&&total>=0&&total<=MAX,'invalid cumulative Poker XP.');let i=0;while(i<39&&total>=P.LEVEL_THRESHOLDS[i+1])i++;const max=i===39,floor=P.LEVEL_THRESHOLDS[i],next=max?null:P.LEVEL_THRESHOLDS[i+1],required=max?0:next-floor,progress=max?0:total-floor;return freeze({level:i+1,totalPXP:total,floor,next,required,progress,remaining:max?0:required-progress,percent:max?100:100*progress/required,multiplier:1+i/100,max})}
 const bonusFor=XP.bonusFor,header=XP.header,checkHeader=XP.checkHeader;
 function scaleCoinsMilli(value,numerator=10){check(count(value)&&[10,17].includes(numerator),'invalid finalized coin amount.');const rounded=((BigInt(value)*BigInt(numerator)+50n)/100n)*10n;check(rounded<=BigInt(MAX),'finalized coins exceed exact capacity.');return Number(rounded)}
 function receiptCount(state){if(!state)return 0;return state.receipts.length+(state.version===2&&state.legacy.present?state.legacy.value.receipts.length:0)}
 function replay(state,policy){
  if(state?.version!==2)return XP.replayLegacy(state);
  XP.data(state);check(policy,'v2 requires the real whole-profile cost policy.');XP.validate(policy);
  check(fields(state,['version','policyId','firstEligibleOutgoing','base','legacy','receipts','bonus','coinCreditsMilli'].concat(own(state,'pxpRate')?['pxpRate']:[]))&&state.policyId===policy.policyId&&state.firstEligibleOutgoing===policy.poker.firstEligibleOutgoing&&list(state.receipts,MAX_RECEIPTS)&&state.receipts.length>0&&fields(state.bonus,MONEY)&&MONEY.every(k=>count(state.bonus[k]))&&count(state.coinCreditsMilli),'invalid v2 cost-bearing source.');
  check(XP.equal(state.legacy,policy.poker.legacyBonus)&&receiptCount(state)<=MAX_RECEIPTS,'v2 legacy prefix/capacity.');checkHeader(state.base);
  const anchor=policy.poker,expected=anchor.present?{...clone(anchor.native),...(anchor.declared.present?{manualRestoration:clone(anchor.declared.value)}:{})}:{completedRounds:0,totalPXP:0,matchedTargets:0,results:Object.fromEntries(IDS.map(k=>[k,0]))};check(XP.equal(state.base,expected),'v2 native source differs from original policy anchor.');
  const prefix=state.legacy.present?XP.replayLegacy(state.legacy.value):null;
   check(XP.equal(prefix?.current||state.base,state.base),'v2 prefix/header mismatch.');
   return XP.replayPokerRows(state,policy,prefix);
 }
 function authenticate(profile,privateCheck=true,providedPolicy){const poker=data(profile,'emeraldPoker'),state=data(profile,'pokerLevelRewards');if(state===undefined){check(!own(profile,'pokerLevelRewards'),'explicit undefined bonus source.');return undefined}check(poker!==undefined,'bonus source is missing native Poker.');const view=privateCheck?(check(P.validate(poker),'invalid native Poker source.'),poker):P.publicState(poker),r=replay(state,providedPolicy||XP.read(profile.progression)),c=r.current;check(declared(c)===declared(poker)&&c.manualRestoration?.id===poker.manualRestoration?.id,'declared Poker anchor differs from native source.');check(c.completedRounds===view.completedRounds&&c.totalPXP===view.totalPXP&&c.matchedTargets===view.matchedTargets&&IDS.every(id=>c.results[id]===view.results[id]),'new level rewards disagree with native completed hands.');
   if(r.rate&&view.phase==='settled'){const src=privateCheck?view.round.receipt:view.receipt,last=state.receipts.at(-1);check(last?.serial===src.serial&&last.category===src.category&&last.matchedTarget===src.matchedTarget,'reduced Poker ledger is missing its settled native receipt.');}return r;}
 function validatePoker(profile){authenticate(profile);return true}
 function pokerBonus(profile){const b=authenticate(profile)?.bonus;return b===undefined?undefined:freeze({...b})}
 function publicBonus(profile){const b=authenticate(profile,false)?.bonus;return b===undefined?undefined:freeze({...b})}
 function pokerCoinCredits(profile){authenticate(profile);return data(profile,'pokerLevelRewards')?.coinCreditsMilli||0}
 function creditPoker(state,before,after,coinNumerator=10,policy){
  check([10,17].includes(coinNumerator),'invalid Poker coin effect.');check(P.validate(before)&&P.validate(after)&&after.phase==='settled'&&after.completedRounds===before.completedRounds+1,'only a fresh completed native Poker receipt can earn a level reward.');const r=after.round.receipt;let next;
   const prior=state===undefined?null:authenticate({emeraldPoker:before,pokerLevelRewards:state},true,policy);
   if(policy){XP.validate(policy);if(state?.version===2)next=clone(state);else{const legacy=state===undefined?{present:false,value:null}:{present:true,value:clone(state)};check(XP.equal(legacy,policy.poker.legacyBonus),'the original legacy prefix changed before v2.');next={version:2,policyId:policy.policyId,firstEligibleOutgoing:policy.poker.firstEligibleOutgoing,base:header(before),legacy,receipts:[],bonus:state?{...state.bonus}:zero(),coinCreditsMilli:state?.coinCreditsMilli||0}}}
   else if(state===undefined)next={version:1,base:header(before),receipts:[],bonus:zero(),coinCreditsMilli:0};else next=clone(state);
   check(receiptCount(next)<MAX_RECEIPTS,'level reward receipt storage is full; export your save. No reward was changed.');
   if(!prior?.rate)next.pxpRate={version:1,prefixSerial:before.completedRounds};
   const payoutVersion=P.roundVersion(after,after.roundCounter);
   const paidBefore=XP.pokerPaidMilli(prior?.baseMilli??BigInt(before.totalPXP)*1000n,declared(before),prior?.bonusMilli??0n),level=XP.pokerInfo(paidBefore,policy).level,b=bonusFor(r.category,r.matchedTarget,level,payoutVersion);
   next.receipts.push({serial:r.serial,category:r.category,matchedTarget:r.matchedTarget,level,coinNumerator,...(payoutVersion===P.CURRENT_PAYOUT_VERSION?{payoutVersion}:{})});
   const baseCoins=r.rewards.coins*1000;next.coinCreditsMilli=add(next.coinCreditsMilli,scaleCoinsMilli(baseCoins+b.coinsMilli,coinNumerator)-baseCoins);for(const k of MONEY)next.bonus[k]=add(next.bonus[k],b[k]);authenticate({emeraldPoker:after,pokerLevelRewards:next},true,policy);return freeze(next)
 }
 let publicPokerCache=null;
function publicPoker(profile){
   const poker=data(profile,'emeraldPoker');if(poker===undefined)return null;
   const state=data(profile,'pokerLevelRewards'),progression=profile.progression;
   const key=[profile,poker,state,progression,poker.phase,poker.completedRounds,poker.totalPXP,poker.round?.serial,poker.round?.revision,poker.receipt?.serial,poker.results,poker.matchedTargets,poker.manualRestoration?.id,state?.version,state?.receipts?.length,state?.bonus?.pxpMilli,state?.coinCreditsMilli,state?.pxpRate];
   if(publicPokerCache&&publicPokerCache.key.length===key.length&&publicPokerCache.key.every((v,i)=>v===key[i]))return publicPokerCache.result;
   const view=P.publicState(poker),r=state===undefined?null:authenticate(profile,false),policy=XP.read(progression),base=r?.baseMilli??BigInt(view.totalPXP)*1000n,extra=r?.bonusMilli??0n;
   const units=XP.pokerPaidMilli(base,declared(poker),extra),total=Number(units)/1000,result={...view,basePXP:Number(base)/1000,bonusPXP:Number(extra)/1000,totalPXP:total,...(policy||r?.rate?{totalPXPMilli:String(units)}:{}),level:policy?XP.pokerInfo(units,policy):levelInfo(total)};
   if(state!==undefined&&view.phase==='settled'){
    const row=state.receipts.at(-1);
    if(row?.serial===view.receipt.serial){const payoutVersion=row.payoutVersion===P.CURRENT_PAYOUT_VERSION?P.CURRENT_PAYOUT_VERSION:1,b=bonusFor(row.category,row.matchedTarget,row.level,payoutVersion),rewards={...view.receipt.rewards},bonusRewards=Object.fromEntries(MONEY.map(k=>[k.slice(0,-5),b[k]/1000]));
     for(const key of Object.keys(bonusRewards))rewards[key]+=bonusRewards[key];
     if(r.rate&&row.serial>r.rate.prefixSerial){const [pxp,bonus]=XP.pokerCreditMilli(row.category,b.pxpMilli,true,payoutVersion);rewards.pxp=Number(pxp+bonus)/1000;bonusRewards.pxp=Number(bonus)/1000;}
     rewards.coins=scaleCoinsMilli(view.receipt.rewards.coins*1000+b.coinsMilli,row.coinNumerator)/1000;bonusRewards.coins=rewards.coins-view.receipt.rewards.coins;
     result.receipt={...view.receipt,rewards,levelMultiplier:1+(row.level-1)/100,coinMultiplier:row.coinNumerator/10,bonusRewards};}}
   const frozen=freeze(result);publicPokerCache={key,result:frozen};return frozen
 }
 function validateCurrency(profile,expected){const s=data(profile,'expansionCurrency');if(s===undefined){check(!own(profile,'expansionCurrency'),'undefined currency source.');if(expected)check(Object.values(expected).every(n=>n===0),'missing decimal coin conversion ledger.');return true}check(fields(s,['version','sources','coinCreditsHalf','coinRemainderMilli'])&&s.version===1&&record(s.sources)&&Reflect.ownKeys(s.sources).every(k=>typeof k==='string'&&SOURCES.includes(k)&&count(data(s.sources,k)))&&count(s.coinCreditsHalf)&&count(s.coinRemainderMilli)&&s.coinRemainderMilli<500,'invalid decimal coin ledger.');let total=0;for(const k of SOURCES){const v=data(s.sources,k)||0;total=add(total,v);if(expected)check(v===(expected[k]||0),'coin conversion is missing its paired '+k+' source.');}check(s.coinCreditsHalf===Math.floor(total/500)&&s.coinRemainderMilli===total%500,'decimal coin conversion totals disagree.');return true}
 function creditCoins(profile,source,deltaMilli){check(SOURCES.includes(source)&&count(deltaMilli)&&deltaMilli%10===0&&record(profile.progression)&&count(profile.progression.coinsHalf)&&record(profile.progression.faucet),'invalid native hundredth-coin destination.');validateCurrency(profile);if(!deltaMilli)return profile;const s=own(profile,'expansionCurrency')?clone(profile.expansionCurrency):{version:1,sources:{},coinCreditsHalf:0,coinRemainderMilli:0},sourceCarry=add(s.coinRemainderMilli,deltaMilli),nativeCarry=profile.progression.faucet.coinRemainderHundredths??0;check(count(nativeCarry)&&nativeCarry<50,'invalid native coin carry.');const combined=add(nativeCarry,deltaMilli/10),half=Math.floor(combined/50);profile.progression.coinsHalf=add(profile.progression.coinsHalf,half);profile.progression.faucet.coinRemainderHundredths=combined%50;s.sources[source]=add(s.sources[source]||0,deltaMilli);s.coinCreditsHalf=add(s.coinCreditsHalf,Math.floor(sourceCarry/500));s.coinRemainderMilli=sourceCarry%500;profile.expansionCurrency=s;validateCurrency(profile);return profile}
 function coinRemainder(profile){validateCurrency(profile);return (profile.progression?.faucet?.coinRemainderHundredths||0)/100}
 function medalsMilli(profile){return authenticate(profile)?.medalsMilli||0}
 return Object.freeze({MAX_RECEIPTS,receiptCount,validatePoker,pokerBonus,publicBonus,pokerCoinCredits,scaleCoinsMilli,creditPoker,publicPoker,levelInfo,bonusFor,validateCurrency,creditCoins,coinRemainder,medalsMilli});
});
