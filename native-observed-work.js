/* Native private foreground work. No elapsed/amount arguments, storage, timer,
 * reward, global clock replacement, or authority from caller-owned receipts.
 * At most 7.5 REAL seconds are retained; one drain is at most 10,000,000 units.
 * A slow foreground commit keeps accruing (one sample gap up to 6000 REAL ms,
 * credited in <=2500 ms policy slices); a glitch never discards banked work. */
(function(root){'use strict';
 const brands=new WeakSet(),wall=Date.now.bind(Date),mono=performance.now.bind(performance);
 const check=(ok,message)=>{if(!ok)throw Error('Native observed work: '+message)};
 const sum=q=>q.reduce((n,s)=>n+s.left,0),real=q=>q.reduce((n,s)=>n+s.realLeft,0);
 // Separate integer clock for the new, longer periods. The other consumers keep
 // their 2500 ms gap, lease and retention. A committed payment keeps the
 // foreground anchor alive so a slow save cannot pause or discard its own work.
 function compound(source){
  const P=root.BOCompoundInterestPolicy,RETAIN_US=7500000,MAX_LEASE=10000000,GAP_MS=6000,LEASE_MS=10000;
  const tokens=new WeakMap();let binding=null,anchor=null,queue=[],work=0,realSixths=0,version=0,failed=false,high=null,clockOK=true;
  const clocks=()=>({at:wall(),mt:mono()});
  const same=(a,b)=>a&&b&&a.owner===b.owner&&a.epoch===b.epoch&&a.key===b.key&&a.profile===b.profile&&a.run===b.run&&a.settingsRaw===b.settingsRaw;
  const exact=(a,b)=>same(a,b)&&a.profileRaw===b.profileRaw&&a.runRaw===b.runRaw;
  function clear(){anchor=null;queue=[];work=realSixths=0;version++;}
  function reset(){clear();binding=null;}
  function elapsed(a,b){const dt=b.mt-a.mt,dw=b.at-a.at;return dt>=0&&dw>=0&&Math.abs(dw-dt)<=50?dt:null;}
  // Rate time can include an honest suspended/offline interval. Work cannot.
  // Within this document a rewind or mismatched clocks cannot grow the rate or
  // move the accepted wall highwater; use a continuous paired-clock witness.
  let timebase=null;
  function clock(t=clocks()){
   if(!P.time(t.at)||!Number.isFinite(t.mt)||t.mt<0){timebase=null;high=null;clockOK=false;return null;}
   if(timebase===null){timebase=t;high=t.at;}
   const dt=elapsed(timebase,t),plausible=dt!==null&&t.at>=high;
   if(!plausible){timebase=t;high=t.at;clockOK=false;return null;}
   timebase=t;high=t.at;clockOK=true;return t;
  }
  function observed(){
   if(failed)return false;
   const t=clock(),c=source();
   if(!t){anchor=null;return false;}
   if(!c?.eligible){anchor=null;return false;}
   if(binding&&!exact(binding,c)){
    if(!same(binding,c))clear();
    else if(anchor){const a=binding.gameSpeed,b=c.gameSpeed;if(a!==b&&(a?.startedAt!==b?.startedAt||a?.activeUntil!==b?.activeUntil||a?.revision!==b?.revision))anchor=null;else anchor.c=c;}
   }binding=c;
    const before=anchor;if(!before||!P.cadence(c.ms)){anchor={...t,c};return false;}
    const dt=elapsed(before,t),dw=t.at-before.at;
    // Date.now's integer quantum can span several monotonic samples.
    if(dt!==null&&dw===0&&dt<2)return false;
    // A gap costs at most its own excess beyond GAP_MS: a slow foreground commit
    // keeps the work it earned, and a clock glitch never discards the queue.
    if(!(dt>0&&dw>0)){anchor={...t,c};return false;}
    const credit=dt<=GAP_MS?dt:2500;
    anchor={...t,c};
   const win=c.gameSpeed;if(win!==undefined)check(root.BOGameSpeed?.validate(win),'whole native Game Speed receipt required');
   // Last accepted event time is not a payout clock. Each sample overlaps the
   // actual committed window, then counts only whole real microseconds. A long
   // honest foreground gap is credited as consecutive policy-bounded slices.
   let used=0;
   while(used<credit&&realSixths<RETAIN_US*6){
    const slice=Math.min(2500,credit-used),us=Math.floor(slice*1000);
    const from=before.at+Math.round(dw*used/dt),to=before.at+Math.round(dw*(used+slice)/dt);
    if(!(us>0&&to>from&&to-from<=2550))break;
    for(const [n,factor] of P.segments(us,from,to,win,c.ms)){
     const take=Math.min(n,Math.floor((RETAIN_US*6-realSixths)/6));if(!take)break;
     const units=take*factor,last=queue[queue.length-1];if(last?.factor===factor)last.left+=units;else queue.push({left:units,factor});work+=units;realSixths+=take*6;
    }
    used+=slice;
   }
   return true;
  }
  function observe(){check(arguments.length===0,'observation takes no public clock/budget');return observed();}
  function lease(){
   check(arguments.length===0,'lease takes no public amount');const t=clock(),c=source(),amount=Math.min(MAX_LEASE,work);
   if(failed||!t||!c?.eligible||binding&&!exact(binding,c))return null;
   const token=Object.freeze({}),details=Object.freeze({amount,at:t.at,mono:t.mt});tokens.set(token,{t,c,v:version,details});
   return token;
  }
  function age(token){const e=tokens.get(token),t=clock(),dt=t&&e?elapsed(e.t,t):null;return !failed&&e?.v===version&&dt!==null&&dt<=LEASE_MS?e:null;}
  function details(token){const e=tokens.get(token);check(e?.v===version,'private original lease required');return e.details;}
  function assert(token){const e=age(token),c=source({nativeTransaction:true});return !!(e&&c?.eligible&&exact(e.c,c)&&work>=e.details.amount);}
  function hold(){anchor=null;}
  function consume(token,units,switched,raws){
   const e=tokens.get(token),c=source({nativeTransaction:true,confirmedNative:true});
   check(e&&e.v===version&&c?.eligible&&same(e.c,c)&&c.profileRaw===raws.profile&&c.runRaw===raws.run&&c.settingsRaw===raws.settings&&Number.isSafeInteger(units)&&units>=0&&units<=e.details.amount&&work>=units,'confirmed Compound Interest debt lost its source');
   tokens.delete(token);version++;let left=units;while(left){const s=queue[0],n=Math.min(left,s.left);s.left-=n;left-=n;realSixths-=n*(6/s.factor);if(!s.left)queue.shift();}work-=units;
   if(switched){queue=[];work=realSixths=0;}binding=c;
   // Keep the foreground anchor: the committed wait is honest foreground time and
   // the next sample credits it once, bounded by GAP_MS and the retention cap.
  }
  function confirmed(proof){
   if(failed||!binding||!proof||!exact(binding,proof.before)||!same(binding,proof.after)||!proof.take())return false;
   // Same rule as checkpoint(): another confirmed save is honest foreground time,
   // so the anchor survives it unless the Game Speed window itself changed.
   version++;binding=proof.after;
   if(anchor){const a=proof.before.gameSpeed,b=proof.after.gameSpeed;if(a!==b&&(a?.startedAt!==b?.startedAt||a?.activeUntil!==b?.activeUntil||a?.revision!==b?.revision))anchor=null;else anchor.c=proof.after;}
   return true;
  }
  function checkpoint(){
   check(arguments.length===0,'checkpoint takes no public witness or budget');if(failed||!binding)return null;
   const before=source(),v=version;if(!before?.eligible||!exact(binding,before))return null;
   let used=false;return ()=>{check(!used,'checkpoint continuation is one-use');used=true;const c=source({confirmedNative:true});check(!failed&&v===version&&c?.eligible&&same(before,c),'confirmed checkpoint lost its original source');if(!exact(before,c)){version++;binding=c;if(anchor){const a=before.gameSpeed,b=c.gameSpeed;if(a!==b&&(a?.startedAt!==b?.startedAt||a?.activeUntil!==b?.activeUntil||a?.revision!==b?.revision))anchor=null;else anchor.c=c;}}};
  }
  // Clock query only exposes the last verified sample, never an amount supplied
  // by a view nor an observation on behalf of a view.
  return Object.freeze({observe,lease,details,assert,age:token=>!!age(token),consume,confirmed,checkpoint,hold,resume:hold,reset,fail:()=>{failed=true;reset();},sample:()=>clock(),reading:()=>({at:high,valid:clockOK&&high!==null}),amount:()=>work});
 }
 function create(source,mode='interest'){
  check(typeof source==='function'&&['interest','overlap','compound-v1'].includes(mode),'original owner callbacks required');
  if(mode==='compound-v1'){const api=compound(source);brands.add(api);return api;}
  const tokens=new WeakMap();let queue=[],anchor=null,binding=null,version=0,paused=false;
  function clocks(){const at=wall(),mt=mono();check(Number.isSafeInteger(at)&&at>=0&&Number.isFinite(mt)&&mt>=0,'invalid REAL clocks');return {at,mt};}
  function same(a,b){return !!a&&!!b&&a.owner===b.owner&&a.epoch===b.epoch&&a.key===b.key&&a.profile===b.profile&&a.run===b.run;}
  function witness(a,b){return same(a,b)&&a.profileRaw===b.profileRaw&&a.runRaw===b.runRaw&&a.profileJSON===b.profileJSON&&a.runJSON===b.runJSON;}
  function clear(){queue=[];anchor=null;binding=null;version++;}
  function observe(){
   check(arguments.length===0,'observation takes no public clock/budget');if(paused)return false;
   const t=clocks(),c=source();
   if(!c?.eligible||!c.owner){anchor=null;return false;}
   if(binding&&!witness(binding,c))clear();binding=c;
   const previous=anchor;anchor={...t,c};if(!previous)return false;
   const dt=t.mt-previous.mt,dw=t.at-previous.at;
   if(dt===0&&dw===0)return false;
   if(dt<=0||dw<=0||dt>2500||Math.abs(dt-dw)>50){clear();binding=c;anchor={...t,c};return false;}
   const G=root.BOGameSpeed,s=c.gameSpeed;
   if(s!==undefined)check(G?.validate(s),'whole native Game Speed receipt required');
   // Preserve admitted FIFO carry; excess NEW work is not banked.
   const accepted=Math.min(dt,Math.max(0,2500-real(queue)));if(!(accepted>0))return false;
   const until=accepted===dt?t.at:previous.at+dw*accepted/dt;
   const left=Math.max(previous.at,s?.startedAt??until),right=Math.min(until,s?.activeUntil??previous.at),overlap=Math.max(0,right-left);
   const amount=mode==='overlap'?overlap:accepted+overlap/2;
   if(amount<=0)return false;
   // The REAL queue cap never discards an already admitted prefix.
   queue.push({left:amount,realLeft:accepted,from:previous.at,to:Math.floor(mode==='overlap'?right:until)});return true;
  }
  function lease(){
   check(arguments.length===0,'lease takes no public amount');const c=source(),t=clocks(),amount=Math.min(2500,sum(queue));
   if(paused||!c?.eligible||!witness(binding,c)||!(amount>0))return null;
   const token=Object.freeze({}),details=Object.freeze({amount,at:t.at,mono:t.mt,until:queue[queue.length-1].to});
   tokens.set(token,{version,c,t,details,spent:false});return token;
  }
  function details(token){const e=tokens.get(token);check(e&&!e.spent,'private original lease required');return e.details;}
  function assert(token){
   const e=tokens.get(token),c=source({nativeTransaction:true}),t=clocks();
   check(e&&!e.spent&&e.version===version&&c?.eligible&&witness(e.c,c)&&sum(queue)+1e-7>=e.details.amount&&t.mt>=e.t.mt&&t.mt-e.t.mt<=2500&&Math.abs(t.at-e.t.at-(t.mt-e.t.mt))<=50,'owner/slot/epoch/whole banks/GS/foreground/clock changed');return true;
  }
  function consume(token,amount){
   const e=tokens.get(token),c=source({nativeTransaction:true,confirmedNative:true});
   check(e&&!e.spent&&e.version===version&&Number.isFinite(amount)&&amount>=0&&amount<=e.details.amount&&c?.eligible&&same(e.c,c),'confirmed publication lost its private source');
   let left=amount;while(left>1e-9&&queue.length){const first=queue[0],n=Math.min(left,first.left),fraction=n/first.left;first.realLeft*=1-fraction;first.left-=n;left-=n;if(first.left<1e-9)queue.shift();}
   check(left<=1e-7,'confirmed FIFO prefix changed');e.spent=true;version++;binding=c;if(anchor)anchor.c=c;return true;
  }
  function discardOwnPublication(token){
   check(arguments.length===1,'discard takes only its private original lease');
   const e=tokens.get(token),c=source({nativeTransaction:true}),t=clocks(),p=c?.ownedPublication;
   // Exactly the original non-bank predicates. Provenance replaces ONLY banks.
   if(!(e&&!e.spent&&e.version===version&&c?.eligible&&same(e.c,c)&&sum(queue)+1e-7>=e.details.amount&&t.mt>=e.t.mt&&t.mt-e.t.mt<=2500&&Math.abs(t.at-e.t.at-(t.mt-e.t.mt))<=50))return false;
   if(!p||e.c.publicationCursor!==p.beforeCursor||c.publicationCursor!==p.afterCursor||p.beforeCursor===p.afterCursor||!witness(e.c,p.before)||!witness(c,p.after)||typeof p.take!=='function'||p.take()!==true)return false;
   e.spent=true;clear();return true;
  }
  // A readback-only host checkpoint can change bank bytes without earning
  // work. Keep admitted time and the original anchor, but old leases never
  // gain authority over a different whole-bank witness.
  function checkpoint(){
   check(arguments.length===0,'checkpoint takes no public witness or budget');
   if(paused||!binding)return null;
   const before=source(),v=version;if(!before?.eligible||!witness(binding,before))return null;
   let used=false;return ()=>{
    check(!used,'checkpoint continuation is one-use');used=true;
    const after=source({confirmedNative:true});
    check(!paused&&version===v&&after?.eligible&&same(before,after),'confirmed checkpoint lost its original source');
    if(!witness(before,after)){version++;binding=after;if(anchor)anchor.c=after;}
   };
  }
  function hold(){anchor=null;}
  function resume(){anchor=null;observe();}
  function reset(){clear();}
  function fail(){paused=true;anchor=null;}
  const api=Object.freeze({observe,lease,details,assert,consume,discardOwnPublication,checkpoint,hold,resume,reset,fail,amount:()=>sum(queue)});brands.add(api);return api;
 }
 root.BONativeObservedWork=Object.freeze({create,isNative:cap=>brands.has(cap)});
})(typeof globalThis!=='undefined'?globalThis:this);
