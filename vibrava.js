/* Vibrava: always-present pet. One saved number per slot: real card retriggers
 * (+1 VXP each). It lives in advancedStats.purchasesByType because every version
 * since v19-92 validates that map as whole counts, copies it through unchanged
 * and shows it nowhere, so older versions can still open the save. A missing
 * number is Lv 1 with 0 VXP; the level is always derived, never stored. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.BOVibrava=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const KEY='vibrava-vxp',MAX_LEVEL=10,MAX=Number.MAX_SAFE_INTEGER;
 const THRESHOLDS=Object.freeze([0,25,75,200,500,1000,2000,4000,7000,12000]); // total VXP for Lv 1..10
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 const validLevel=n=>Number.isInteger(n)&&n>=1&&n<=MAX_LEVEL;
 function levelOf(total){let level=1;while(level<MAX_LEVEL&&total>=THRESHOLDS[level])level++;return level;}
 const percent=level=>validLevel(level)?4+level:0;
 function total(profile){const map=profile?.advancedStats?.purchasesByType,n=map&&Object.hasOwn(map,KEY)?map[KEY]:0;return count(n)?n:0;}
 function view(profile){
  const vxp=total(profile),level=levelOf(vxp),max=level===MAX_LEVEL,next=max?null:THRESHOLDS[level];
  return Object.freeze({level,vxp,percent:percent(level),max,next,progress:max?100:100*vxp/next});
 }
 // Call once, on the same profile that is saved together with the played hand.
 function credit(profile,retriggers){
  if(!count(retriggers)||retriggers===0)return false;
  const stats=profile?.advancedStats;if(!stats||typeof stats!=='object')return false;
  if(!stats.purchasesByType||typeof stats.purchasesByType!=='object')stats.purchasesByType={};
  stats.purchasesByType[KEY]=Math.min(MAX,total(profile)+retriggers);return true;
 }
 // Own salted roll: same run, hand and card always give the same answer, so a
 // reload cannot reroll it, and the run's own random numbers are never touched.
 function roll(seed,hand,cardId,index){
  const text=JSON.stringify(['vibrava-retrigger-v1',String(seed),hand,String(cardId),index]);
  let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
  h^=h>>>16;h=Math.imul(h,2246822507)>>>0;h^=h>>>13;h=Math.imul(h,3266489909)>>>0;h=(h^(h>>>16))>>>0;
  return h/4294967296;
 }
 const hits=(level,seed,hand,cardId,index)=>validLevel(level)&&roll(seed,hand,cardId,index)*100<percent(level);
 // Presentation of a saved hand result. Forged or odd data is simply not shown.
 function lastHand(result){const v=result?.vibrava;return v&&validLevel(v.level)&&count(v.own)&&count(v.retriggers)&&v.retriggers>0&&v.own<=v.retriggers?Object.freeze({level:v.level,own:v.own,retriggers:v.retriggers}):null;}
 return Object.freeze({KEY,MAX_LEVEL,THRESHOLDS,levelOf,percent,total,view,credit,roll,hits,lastHand});
});
