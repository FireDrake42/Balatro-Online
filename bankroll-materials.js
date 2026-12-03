/* Pure materials ledger: Gems, Stones and Clusters.
   No storage, no clock, no money. Every change is a whole-unit, all-or-nothing
   transition that either returns a brand new frozen record or throws, so the host
   can keep the previous value and never half-write a balance. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBankrollMaterials=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const VERSION=1;
 const MATERIALS=Object.freeze(['gems','stones','clusters']);
 const MAX_UNITS=Number.MAX_SAFE_INTEGER;
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const check=(ok,label)=>{if(!ok)throw new TypeError('Materials: '+label+'. Keep the whole save.');};
 const plain=o=>o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
 const unit=n=>Number.isSafeInteger(n)&&!Object.is(n,-0)&&n>=0&&n<=MAX_UNITS;

 function empty(){return Object.freeze({version:VERSION,gems:0,stones:0,clusters:0});}
 function fields(value,keys){
  check(plain(value),'expected a plain data record');
  const ds=Object.getOwnPropertyDescriptors(value),actual=Reflect.ownKeys(ds);
  check(actual.length===keys.length&&actual.every(key=>keys.includes(key)),'unexpected or missing fields');
  const out={};for(const key of keys){const d=ds[key];check(d?.enumerable&&own(d,'value'),'only own enumerable data fields are supported');out[key]=d.value;}
  return out;
 }
 // Accepts the stored record and returns a frozen, fully validated balance.
 // A missing record is not an error: it is a brand new profile with nothing earned.
 function read(value){
  if(value===undefined||value===null)return empty();
  const out=fields(value,['version',...MATERIALS]);
  check(out.version===VERSION,'unsupported materials version');
  for(const key of MATERIALS)check(unit(out[key]),'invalid '+key+' balance');
  return Object.freeze(out);
 }
 function same(a,b){return MATERIALS.every(key=>a[key]===b[key]);}
 // One earn event: a card scored and produced materials. Zero is a no-op that
 // returns the same record, so callers can skip a write when nothing dropped.
 function earn(balance,delta){
  const before=read(balance);
  const add=fields(delta,MATERIALS);
  for(const key of MATERIALS)check(unit(add[key]),'invalid '+key+' gain');
  if(MATERIALS.every(key=>add[key]===0))return before;
  const next={version:VERSION};
  for(const key of MATERIALS){
   const total=before[key]+add[key];
   check(Number.isSafeInteger(total)&&total<=MAX_UNITS,'balance overflow on '+key);
   next[key]=total;
  }
  return Object.freeze(next);
 }
 // A purchase: all materials are checked first, then taken, so an unaffordable
 // build never leaves a partial balance behind.
 function canAfford(balance,price){
  const held=read(balance),cost=fields(price,['gems','stones']);
  for(const key of ['gems','stones'])check(unit(cost[key]),'invalid '+key+' price');
  return held.gems>=cost.gems&&held.stones>=cost.stones;
 }
 function spend(balance,price){
  const held=read(balance),cost=fields(price,['gems','stones']);
  check(canAfford(held,cost),'materials are insufficient');
  return Object.freeze({version:VERSION,gems:held.gems-cost.gems,stones:held.stones-cost.stones,clusters:held.clusters});
 }
 // Clusters are never spent directly; they are deposited as their material value.
 function depositCluster(balance,value){
  const held=read(balance),worth=fields(value,['gems','stones']);
  for(const key of ['gems','stones'])check(unit(worth[key])&&worth[key]>0,'invalid cluster value');
  return earn(held,{gems:worth.gems,stones:worth.stones,clusters:1});
 }
 function view(balance){
  const b=read(balance);
  return Object.freeze({gems:b.gems,stones:b.stones,clusters:b.clusters});
 }
 return Object.freeze({VERSION,MATERIALS,MAX_UNITS,empty,read,same,earn,canAfford,spend,depositCluster,view});
});
