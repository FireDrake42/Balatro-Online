/* Pure optional Bankroll project state. No storage, money, rewards or side effects. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBankroll=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const KEY='bankroll',MIN_LEVEL=3,MAX_TIME=8640000000000000;
 const project=(name,durationMs)=>Object.freeze({name,durationMs});
 const projects=Object.freeze({
  safe:project('SAFING ALL SAVINGS',21600000),colours:project('Better Colours',300000),
  glow:project('Glowing Money Counter',1200000),animation:project('Animated Money Counter',7200000),
  interest:project('Interest Bar (Money Only)',10800000),discounts:project('Discounts',43200000),
  sounds:project('Money Sounds',30000)
 });
 const names=Object.keys(projects),lastMask=(1<<names.length)-1,lastRevision=2*names.length;
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const check=(ok,label)=>{if(!ok)throw new TypeError('Bankroll: '+label+'. Keep the whole save.');};
 const plain=o=>o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
 const nat=(n,max=MAX_TIME)=>Number.isSafeInteger(n)&&!Object.is(n,-0)&&n>=0&&n<=max;
 const bit=id=>typeof id==='string'&&own(projects,id)?1<<names.indexOf(id):0;
 function fields(value,keys){
  check(plain(value),'expected a plain data record');const ds=Object.getOwnPropertyDescriptors(value),actual=Reflect.ownKeys(ds);
  check(actual.length===keys.length&&actual.every(key=>keys.includes(key)),'unexpected or missing fields');
  const out={};for(const key of keys){const d=ds[key];check(d?.enumerable&&own(d,'value'),'only own enumerable data fields are supported');out[key]=d.value;}return out;
 }
 function field(value,key){
  check(plain(value),'expected a plain record');const d=Object.getOwnPropertyDescriptor(value,key);
  if(!d)return undefined;check(d.enumerable&&own(d,'value'),'invalid '+key+' data field');return d;
 }
 function state(value){
  const out=fields(value,['version','revision','completedMask','active']);
  check(out.version===1&&nat(out.revision,lastRevision)&&out.revision>0&&nat(out.completedMask,lastMask),'invalid project ledger version or counters');
  if(out.active!==null){
   const a=fields(out.active,['project','startedAt']),b=bit(a.project);
   check(b&&!(out.completedMask&b)&&nat(a.startedAt,MAX_TIME-projects[a.project].durationMs),'invalid active project or start time');out.active=a;
  }
  const completed=names.filter(id=>out.completedMask&bit(id)).length;
  check(out.revision===2*completed+(out.active===null?0:1),'project ledger revision does not match its history');return out;
 }
 function read(profile){const d=field(profile,KEY);return d?state(d.value):undefined;}
 function actualLevel(profile){const d=field(profile,'progression'),level=d&&field(d.value,'level')?.value;check(nat(level,100)&&level>0,'actual Player level required');return level;}
 function preserves(before,after){return JSON.stringify(read(before))===JSON.stringify(read(after));}
 function command(value){
  const kind=field(value,'kind')?.value;check(kind==='start'||kind==='complete','invalid project operation');
  const out=fields(value,kind==='start'?['kind','expectedRevision','project']:['kind','expectedRevision','expectedJob']);
  check(nat(out.expectedRevision,lastRevision),'invalid expected revision');
  check(kind==='start'?bit(out.project):typeof out.expectedJob==='string'&&/^[a-z0-9-]{1,48}$/.test(out.expectedJob),'invalid project identity');return Object.freeze(out);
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
 function view(profile,at){
  check(nat(at),'invalid display time');const s=read(profile),eligible=actualLevel(profile)>=MIN_LEVEL,a=eligible?s?.active:null;
  const completed=eligible&&s?names.filter(id=>s.completedMask&bit(id)):[];
  const active=a?{...a,remainingMs:Math.max(0,projects[a.project].durationMs-Math.max(0,at-a.startedAt))}:null;
  return {eligible,revision:s?.revision??0,job:eligible?job(s):null,completed,active};
 }
 function transition(profile,input,at){
  const c=command(input),s=read(profile),revision=s?.revision??0;check(nat(at),'invalid acceptance time');
  const refuse=reason=>({accepted:false,reason});
  if(actualLevel(profile)<MIN_LEVEL)return refuse('locked');
  if(revision!==c.expectedRevision)return refuse('stale');
  const completedMask=s?.completedMask??0;
  if(c.kind==='start'){
   if(s?.active)return refuse('busy');if(completedMask&bit(c.project))return refuse('already-built');
   check(at<=MAX_TIME-projects[c.project].durationMs,'start time exceeds the supported duration');
   return {accepted:true,state:{version:1,revision:revision+1,completedMask,active:{project:c.project,startedAt:at}}};
  }
  if(!s?.active||job(s)!==c.expectedJob)return refuse('wrong-job');
  const a=s.active;if(at-a.startedAt<projects[a.project].durationMs)return refuse('not-due');
  return {accepted:true,completed:a.project,state:{version:1,revision:revision+1,completedMask:completedMask|bit(a.project),active:null}};
 }
 return Object.freeze({KEY,MIN_LEVEL,projects,read,preserves,command,observeClock,view,transition});
});
