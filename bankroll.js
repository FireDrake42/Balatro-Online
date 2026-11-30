/* Pure optional Bankroll project state. No storage, money, rewards or side effects. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBankroll=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const KEY='bankroll',MIN_LEVEL=3,MAX_LEVEL=5,MAX_TIME=8640000000000000;
 const project=(name,durationMs)=>Object.freeze({name,durationMs});
 const projects=Object.freeze({
  safe:project('SAFING ALL SAVINGS',21600000),colours:project('Better Colours',300000),
  glow:project('Glowing Money Counter',1200000),animation:project('Animated Money Counter',7200000),
  interest:project('Interest Bar (Money Only)',10800000),discounts:project('Discounts',43200000),
  sounds:project('Money Sounds',30000)
 });
 const names=Object.keys(projects),lastMask=(1<<names.length)-1,legacyRevision=2*names.length,lastRevision=legacyRevision*MAX_LEVEL;
 const maxCycles=Math.floor(Number.MAX_SAFE_INTEGER/2);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const check=(ok,label)=>{if(!ok)throw new TypeError('Bankroll: '+label+'. Keep the whole save.');};
 const plain=o=>o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
 const nat=(n,max=MAX_TIME)=>Number.isSafeInteger(n)&&!Object.is(n,-0)&&n>=0&&n<=max;
 const bit=id=>typeof id==='string'&&own(projects,id)?1<<names.indexOf(id):0;
 function durationMs(id,level){
  check(bit(id)&&nat(level,MAX_LEVEL)&&level>0,'invalid project or level');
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
  const v3=version===3,keys=['version','revision','levels',...(v3?['cancelledBuilds']:[]),'active'];
  const out=fields(value,keys);
  check(out.version===version&&nat(out.revision,v3?2*maxCycles:lastRevision)&&out.revision>0,'invalid project ledger version or counters');
  out.levels=fields(out.levels,names);
  let completed=0;
  for(const id of names){const n=out.levels[id];check(nat(n,MAX_LEVEL),'invalid completed project level');completed+=n;}
  if(out.active!==null){
   const a=fields(out.active,['project','level','startedAt']);
   check(bit(a.project)&&nat(a.level,MAX_LEVEL)&&a.level===out.levels[a.project]+1&&nat(a.startedAt,MAX_TIME-durationMs(a.project,a.level)),'invalid active project level or start time');out.active=a;
  }
  const active=out.active===null?0:1;
  // Reserve a representable terminal revision for every active attempt.
  if(v3){check(nat(out.cancelledBuilds,maxCycles-completed-active)&&out.cancelledBuilds>0,'invalid cancelled build counter');completed+=out.cancelledBuilds;}
  check(out.revision===2*completed+active,'project ledger revision does not match its history');return out;
 }
 function read(profile){
  const d=field(profile,KEY);if(!d)return undefined;
  const value=d.value,version=field(value,'version')?.value;return version===2||version===3?levelState(value,version):legacyState(value);
 }
 function actualLevel(profile){const d=field(profile,'progression'),level=d&&field(d.value,'level')?.value;check(nat(level,100)&&level>0,'actual Player level required');return level;}
 function preserves(before,after){return JSON.stringify(read(before))===JSON.stringify(read(after));}
 function command(value){
  const kind=field(value,'kind')?.value;check(kind==='start'||kind==='complete'||kind==='cancel','invalid project operation');
  const version=field(value,'expectedVersion'),keys=['kind','expectedRevision',kind==='start'?'project':'expectedJob'];
  if(version){check(version.value===3,'invalid expected ledger version');keys.push('expectedVersion');}
  const out=fields(value,keys);
  check(nat(out.expectedRevision,version?2*maxCycles:lastRevision),'invalid expected revision');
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
 const keyed=fn=>Object.fromEntries(names.map(id=>[id,fn(id)]));
 const levelsOf=s=>s&&s.version!==1?s.levels:keyed(id=>s&&(s.completedMask&bit(id))?1:0);
 const activeLevel=s=>s.version===1?1:s.active.level;
 function view(profile,at){
  check(nat(at),'invalid display time');const s=read(profile),eligible=actualLevel(profile)>=MIN_LEVEL,a=eligible?s?.active:null;
  const levels=levelsOf(eligible?s:undefined),completed=names.filter(id=>levels[id]>0),maxed=names.filter(id=>levels[id]===MAX_LEVEL);
  const nextLevels=keyed(id=>eligible&&levels[id]<MAX_LEVEL?levels[id]+1:null);
  const active=a?{project:a.project,level:activeLevel(s),startedAt:a.startedAt,remainingMs:Math.max(0,durationMs(a.project,activeLevel(s))-Math.max(0,at-a.startedAt))}:null;
  return {eligible,revision:s?.revision??0,...(s?.version===3?{expectedVersion:3}:{}),job:eligible?job(s):null,completed,active,levels,nextLevels,maxed};
 }
 function transition(profile,input,at){
  const c=command(input),s=read(profile),revision=s?.revision??0;check(nat(at),'invalid acceptance time');
  const refuse=reason=>({accepted:false,reason});
  if(actualLevel(profile)<MIN_LEVEL)return refuse('locked');
  if(revision!==c.expectedRevision||(s?.version===3)!==(c.expectedVersion===3))return refuse('stale');
  if(c.kind==='start'){
   if(s?.active)return refuse('busy');
   const project=c.project,levels=levelsOf(s),level=levels[project]+1;
   if(level>MAX_LEVEL)return refuse('maxed');
   if(s?.version===3&&revision>=2*maxCycles)return refuse('revision-full');
   check(at<=MAX_TIME-durationMs(project,level),'start time exceeds the supported duration');
   if(s?.version===3)return {accepted:true,state:{...s,revision:revision+1,active:{project,level,startedAt:at}}};
   // An accepted L2 start is the first write that needs the new encoding.
   if(s?.version===2||level>1)return {accepted:true,state:{version:2,revision:revision+1,levels,active:{project,level,startedAt:at}}};
   return {accepted:true,state:{version:1,revision:revision+1,completedMask:s?.completedMask??0,active:{project,startedAt:at}}};
  }
  if(!s?.active||job(s)!==c.expectedJob)return refuse('wrong-job');
  // A due job is still cancellable until its completion commits under the owner.
  if(c.kind==='cancel')return {accepted:true,state:{version:3,revision:revision+1,levels:levelsOf(s),cancelledBuilds:(s.cancelledBuilds??0)+1,active:null}};
  const a=s.active,level=activeLevel(s);if(at-a.startedAt<durationMs(a.project,level))return refuse('not-due');
  if(s.version===1)return {accepted:true,completed:a.project,state:{version:1,revision:revision+1,completedMask:s.completedMask|bit(a.project),active:null}};
  return {accepted:true,completed:a.project,state:{...s,revision:revision+1,levels:{...s.levels,[a.project]:level},active:null}};
 }
 return Object.freeze({KEY,MIN_LEVEL,MAX_LEVEL,projects,durationMs,read,preserves,command,observeClock,view,transition});
});
