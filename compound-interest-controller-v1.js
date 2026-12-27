/* Main-table foreground scheduler. No direct storage writes, elapsed injection,
 * raw-bank authority, or reward projector. A confirmed paired owner debits the
 * original observation before the asynchronous shared advertisement is granted. */
(function(root){'use strict';
 const P=root.BOCompoundInterestPolicy,BASE='danis-table.profile.v1',MEDAL=BASE+'.committed.',OLD=BASE+'.exp-interest.committed.',NEW=BASE+'.compound-interest.committed.';
 const stale=()=>Object.assign(Error('Original Compound Interest observation expired. Nothing was accepted.'),{code:'compound-observation-expired',prewrite:true});
 const ok=code=>({ok:true,unchanged:true,code});
 function create(api){
  const W=api.work,locks=root.navigator?.locks;
  if(!root.BONativeObservedWork.isNative(W))throw Error('Original Compound Interest observation required.');
  let running=false,paused=false,parked=false,destroyed=false,timer=null,pending=null,error='',epoch=0,advertisement=null,grant=null,decay=null,commitInFlight=false,wantUpgrade=null;
  const visible=()=>!parked&&root.document.visibilityState==='visible';
  const featureEnabled=()=>typeof api.featureEnabled==='function'?api.featureEnabled()!==false:true;
  const power=()=>!paused&&featureEnabled()&&api.enabled()===true;
  const live=()=>api.getProfile();
  const canWrite=()=>!!locks?.request&&api.saveStatus()?.writable===true;
  const state=()=>live().compoundInterest;
  const eligible=()=>visible()&&running&&power()&&canWrite()&&!error&&!api.busy();
  function stamp(q){return q?[q.rev,q.seq,q.work,q.at,q.anchor.units,q.anchor.at,q.anchor.ms,q.rng]:[0];}
  async function checkFence({reset}){
   if(!locks?.query)return;
   const held=(await locks.query()).held,p=live(),now=stamp(p.compoundInterest),old=p.expInterest;
   for(const lock of held){
    if(lock.mode!=='shared')continue;
    const prefix=lock.name.startsWith(NEW)?NEW:lock.name.startsWith(OLD)?OLD:lock.name.startsWith(MEDAL)?MEDAL:null;
    if(!prefix)continue;
    let f;try{f=JSON.parse(lock.name.slice(prefix.length));}catch(_){continue;}
    if(!Array.isArray(f)||f[0]!==reset)continue;
    if(prefix===MEDAL&&(!p.economy||p.economy.generation!==f[1]||p.economy.revision<f[2]))throw Error('Another tab saved a newer Medal wallet. Reload before saving.');
    if(prefix===OLD&&(f[1]>(old?.revision??0)||f[1]===(old?.revision??0)&&(f[2]!==(old?.totalXp??0)||f[3]!==(old?.lastTickAt??0))))throw Error('Another tab saved newer archived XP Interest. Reload before saving.');
    if(prefix===NEW&&(f[1]>now[0]||f[1]===now[0]&&JSON.stringify(f.slice(1))!==JSON.stringify(now)))throw Error('Another tab saved newer Compound Interest. Reload before saving.');
   }
  }
  function release(){grant?.abort();grant=null;advertisement?.release();advertisement=null;}
  async function publish(reset,e){
   if(!visible()||e!==epoch)return;
   const name=NEW+JSON.stringify([reset,...stamp(state())]);if(advertisement?.name===name)return;
   const request=new AbortController();grant=request;
   const next=await new Promise((resolve,reject)=>{
    locks.request(name,{mode:'shared',signal:request.signal},lock=>{
     if(!lock){reject(Error('Compound Interest publication was not granted.'));return;}
     return new Promise(release=>resolve({name,release}));
    }).catch(reject);
   }).finally(()=>{if(grant===request)grant=null;});
   if(!visible()||e!==epoch){next.release();return;}
   const previous=advertisement;advertisement=next;previous?.release();
  }
  /* Owning an Interest node already needed a yes, so a reload cannot lose it. */
  function accepted(p){return wantUpgrade!==null&&wantUpgrade===api.consentKey()||Object.keys(p.bankrollSkillTree?.levels??{}).some(id=>id.startsWith('interest-'));}
  function status(){
   const p=live(),lvl=p.progression.level,q=p.compoundInterest,ms=q?.anchor.ms??P.interval(lvl),s=W.reading(),active=ms!==null&&eligible(),bank=p.progression.xp;
   const valid=!!q&&s.valid&&s.at>=q.at,projection=q?P.project(q.anchor,Math.max(q.at,s.at??q.at)):null,rateUnits=ms===null?0:projection?.units??P.INITIAL;
   const plan=q?root.BOCompoundInterestReceipt.plan(p):null,target=ms===null?0:plan?plan.work:P.target(ms),work=bank>0?Math.min(target,W.amount()):0;
   const blocked=!!error||!canWrite(),reason=error||api.saveStatus()?.reason||(!locks?.request?'Safe Compound Interest requires supported Web Locks.':'');
   const remainingWork=target-work,boostMs=valid&&ms>50?root.BOGameSpeed.info(p.gameSpeed,s.at).activeRemainingMs:0,boostWork=Math.min(remainingWork,boostMs*3000);
   const off=!featureEnabled(),pausedNow=!power()||!visible()||!running||api.busy(),pausedBy=off?'feature':!visible()?'hidden':api.busy()?'busy':(!running||paused)?'idle':!power()?'feature':'';
   const rows=q?.last?.rows||[];
   return {active,blocked,reason,paused:pausedNow,off,pausedBy,pending:pending!==null,commitInFlight,intervalMs:ms,remainingMs:remainingWork/2000,estimatedRemainingMs:boostWork/3000+(remainingWork-boostWork)/2000,fill:target?work/target:0,rateUnits,rateXp:ms===null?0:api.quote(bank*P.fraction(rateUnits),p,s.at)*(plan?.factor??1),batchPayments:plan?.count??1,paceMs:ms===null?null:ms*(plan?.share??P.PACE_ONE)/P.PACE_ONE,pace:P.PACE_ONE/(plan?.share??P.PACE_ONE),momentum:(plan?.terms?.speed??0)>0,streak:plan?.streak??0,streakStart:plan?.start??0,hot:plan?.hot===true,upgraded:plan?.upgraded===true,canUpgrade:!!q&&plan.upgraded===false&&!accepted(p),lastLucky:rows.filter(row=>row.lucky===true).length,lastAward:rows.reduce((sum,row)=>sum+row.award,0),lastOceanic:rows.filter(row=>row.oceanic===true).length,lastSuperCritical:rows.filter(row=>row.superCritical===true).length,floorAt:projection?.floorAt??null,floorRemainingMs:projection?.remainingMs??null,decaying:valid&&!!projection?.decaying,clockValid:s.valid&&(!q||s.at>=q.at),anchored:!!q,at:s.at,seq:q?.seq??0,revision:q?.rev??0};
  }
  function cue(q){
   const s=W.reading(),v=q&&s.valid&&s.at>=q.at?P.project(q.anchor,s.at):null;
   if(!v||!v.decaying||!visible()||!power()){decay=null;return;}
   if(!decay||decay.anchor!==q.anchor.at){decay={anchor:q.anchor.at,at:s.at,units:v.units};return;}
   if(s.at-decay.at>=1000&&v.units<decay.units){decay={anchor:q.anchor.at,at:s.at,units:v.units};api.decayCue();}
  }
  function fail(e){error=e?.message||'Compound Interest is paused. Reload safely.';W.fail();release();api.paint();}
  async function step(){
   W.sample();
   if(!eligible()){W.hold();decay=null;return ok('ineligible');}
   const p=live(),q=p.compoundInterest,base=P.interval(p.progression.level);if(base===null){W.reset();return ok('locked');}
   const r=W.reading();if(!r.valid||q&&r.at<q.at){W.hold();decay=null;return ok('clock');}
    const existing=q?.anchor.ms??base,bank=p.progression.xp,change=existing>base&&(W.amount()===0||!(bank>0));
    if(bank>0&&!change)W.observe();else W.reset();
   cue(q);
   // Fresh documents and zero work have no old deadline to carry forward.
   // A nonempty original cycle retains its old work target across level-ups.
    const kind=!q?'activate':change?'shift':accepted(p)&&q.version<root.BOCompoundInterestReceipt.BRANCH_VERSION?'upgrade':bank>0&&W.amount()>=root.BOCompoundInterestReceipt.due(p)?'pay':null;
   if(!kind)return ok('not-due');
   const t=W.lease();if(!t)return ok('no-lease');
   const d=W.details(t),origin=api.capture(),e=epoch,reset=api.resetWitness();let durable=false,debited=false;
    // A transfer sheet owns the raw-save witness from file choice through
    // confirmation. Re-check the existing busy/phase fence before every native
    // acceptance so an already-leased Compound Interest pay cannot write into
    // that witness; cancelling the sheet makes the next scheduler pass eligible.
    const fence=()=>{if(e!==epoch||!visible()||api.busy()||!power()||!durable&&!W.age(t))throw stale();};
   const req=Object.freeze({
    fence,preflight:()=>checkFence({reset}),
    admit(at){fence();if(!W.assert(t)||at<d.at||at-d.at>10000||q&&at<=q.at)return null;return {kind,amount:d.amount};},
    beforeWrite(){fence();if(!W.assert(t))throw stale();},
    durable(){durable=true;},
    confirm(result,raw){if(!durable||debited)throw Error('Compound Interest publication does not match one original debt.');W.consume(t,result.consumedWork,result.switched,raw);debited=true;if(kind==='upgrade')wantUpgrade=null;api.confirmed(result);}
   });
    commitInFlight=true;let out;
    try{out=await api.commit(req,origin);}finally{commitInFlight=false;}
   if(!out.committed)return ok('not-accepted');
   if(!debited)throw Error('Compound Interest confirmed without retiring the original work.');
   if(e===epoch&&visible()){api.paint();await publish(reset,e);}
   return out.ciResult;
  }
  function heartbeat(){
   if(pending)return pending;
   if(destroyed||error)return Promise.resolve({ok:false,code:'blocked',reason:error});
   const e=epoch;
   const promise=Promise.resolve().then(step).catch(err=>{
    if(!err?.attempted&&!err?.reloadRequired&&(e!==epoch||err?.name==='AbortError'||err?.code==='compound-observation-expired'||err?.code==='native-profile-lock-timeout'||api.defer(err)))return ok('deferred');
    fail(err);return {ok:false,code:'blocked',reason:error};
    }).finally(()=>{if(pending===promise)pending=null;if(e===epoch&&eligible()&&state()&&live().progression.xp>0){try{W.observe();}catch(err){fail(err);}}});
   pending=promise;return promise;
  }
  /* Called only by the player's own answer to the one-time notice. */
  function upgrade(answer){if(answer!==true||error||destroyed||!state())return false;wantUpgrade=api.consentKey();return wantUpgrade!==null;}
  function schedule(delay=0){
   if(timer!==null||!running||!visible()||destroyed||error)return;
   timer=root.setTimeout(async()=>{
    timer=null;await heartbeat();if(!running||!visible()||destroyed||error)return;
    api.paint();const s=status();schedule(s.active?Math.max(4,Math.min(125,s.estimatedRemainingMs||50)):250);
   },delay);
  }
  function stop(){running=false;epoch++;decay=null;W.hold();if(timer!==null)root.clearTimeout(timer);timer=null;release();}
  function start(){if(destroyed||error||running)return;running=true;schedule();}
  function visibility(){if(!visible()){stop();api.paint();}else if(api.lifecycleReady())start();}
  function hide(){parked=true;W.reset();visibility();}
  function show(){if(parked)W.reset();parked=false;visibility();}
  function destroy(){stop();destroyed=true;W.reset();root.document.removeEventListener('visibilitychange',visibility);root.removeEventListener('pagehide',hide);root.removeEventListener('pageshow',show);}
  root.document.addEventListener('visibilitychange',visibility);root.addEventListener('pagehide',hide);root.addEventListener('pageshow',show);
  return Object.freeze({status,heartbeat,upgrade,start,stop,destroy,assertFenceCurrent:checkFence,ownsLease:()=>null,isPending:()=>pending!==null,isCommitInFlight:()=>commitInFlight,resetAnchor:()=>W.reset(),reset:()=>{W.reset();start();return ok('reset');},setPaused(value){if(typeof value!=='boolean'||error||destroyed||pending)return {ok:false,code:'blocked',reason:error||'Compound Interest is finishing.'};paused=value;decay=null;W.hold();return {ok:true,paused};}});
 }
 root.BOCompoundInterestController=Object.freeze({create});
})(typeof globalThis!=='undefined'?globalThis:this);
