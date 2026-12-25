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
