/* Bankroll presentation only. The native PROFILE-only host owns build writes. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBankrollUI=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const perkClasses=['safe','colours','glow','animation'];
 const safeOrnaments='<div class="bankroll-safe-ornaments" data-bankroll-safe-ornaments aria-hidden="true" hidden><i class="bankroll-safe-gold"></i><i class="bankroll-safe-diamond"></i><i class="bankroll-safe-emerald"></i><span class="bankroll-safe-seal" data-bankroll-safe-seal hidden>Bankroll</span></div>';
 const completedTier=(v,id)=>v?.eligible&&Number.isInteger(v.levels?.[id])&&v.levels[id]>=1&&v.levels[id]<=5?v.levels[id]:0;
 const quips=[
  'Tiny paws, big pretend savings.',
  'The stonks are fictional. The leaf is fabulous.',
  'Interest is a little bonus for your game Bank.',
  'Hold it! Check those pretend payments before buying.',
  'My leafcoin pays in imaginary head pats.',
  'Serious Bankroll rule: no real crypto in the card room.'
 ];
 const interestQuips=['Little paws, steady plans.','A comfy game Bank is worth a tail wiggle.','Check the pretend interest cap when you like.','No rush. You can keep playing your way.','Fictional Money, very real leaf pride.','One small game goal at a time.'];
 function remaining(ms,round=true){
  const s=round?Math.ceil(ms/1000):ms/1000,h=Math.floor(s/3600),m=Math.floor(s/60)%60;
  return [h?`${h}h`:'',m?`${m}m`:'',s%60||!h&&!m?`${s%60}s`:''].filter(Boolean).join(' ');
 }
 function create(model,host){
  const projects=model.projects,ids=Object.keys(projects),selector=id=>`[data-bankroll-${id}]`,n=(bank,id)=>bank?.querySelector(selector(id));
  const projectButton=(bank,id)=>n(bank,`start="${id}"`);
  const mounted=new WeakSet(),safeMounted=new WeakSet(),tierClasses=new WeakMap(),tokens=new WeakMap(),plans=new WeakMap(),receipts=new WeakSet();
  let cancelControl=null;
  let binding=null,interval=null,bank=null,opened=false,pending=null,clock=null,waiting=null,uncertain=false,feedback='',cancelMotion=null,passiveAt=-Infinity,generation=0,cueSerial=0,fxSuspended=false;
   let chatAt=-Infinity,chatText='',chatIndex=0;
  const markup=`<section class="bankroll-pet" data-bankroll-pet aria-label="Bankroll"><button type="button" class="bankroll-toggle" data-bankroll-toggle aria-expanded="false" aria-controls="bankroll-builds"><img src="bankroll-portrait.jpg" width="280" height="225" alt=""><span><b class="bankroll-name" data-bankroll-name>Bankroll</b><br><small>Build projects</small></span></button><p data-bankroll-status role="timer" aria-live="off"></p><p data-bankroll-quip></p><p data-bankroll-mood hidden></p><section id="bankroll-builds" data-bankroll-builds aria-labelledby="bankroll-build-title" hidden><h3 id="bankroll-build-title">Build projects</h3><p>Free · one build at a time</p><p data-bankroll-menu-status role="status"></p><ul>${ids.map(id=>`<li><button type="button" data-bankroll-start="${id}"><span class="bankroll-project-name">${projects[id].name}</span><small data-bankroll-current-${id}></small><small data-bankroll-next-${id}></small></button></li>`).join('')}</ul><div data-bankroll-cancel-area></div><button type="button" data-bankroll-check hidden>Check completion</button></section></section><div class="bankroll-interest" data-bankroll-interest hidden><p data-bankroll-payout></p><div class="bankroll-rail" data-bankroll-rail aria-hidden="true"></div><p data-bankroll-ticks></p></div><section class="bankroll-interest-enhanced" data-bankroll-interest-panel aria-label="Fictional Money interest" hidden><p data-bankroll-interest-advice></p><div class="bankroll-interest-earned" data-bankroll-interest-progress role="progressbar" aria-label="Interest earned toward current cap" aria-valuemin="0" aria-valuemax="100" hidden><span data-bankroll-interest-fill aria-hidden="true"></span></div><p data-bankroll-interest-figure></p><p data-bankroll-interest-streak></p></section>`;
  function scope(d){return d?.profile?{owner:d.owner,slot:d.slot,context:d.context,run:d.run?._uiId??null}:null;}
  const sameOwner=(a,b)=>!!a&&!!b&&a.owner===b.owner&&a.slot===b.slot&&a.context===b.context;
  const same=(a,b)=>sameOwner(a,b)&&a.run===b.run;
  const ownerBound=k=>!!k?.owner&&k.slot!=null&&typeof k.context==='string';
  const canBuild=(d,k)=>d.visible===true&&d.writable===true&&d.ownerGood!==false&&ownerBound(k)&&same(k,binding);
  function getView(d,at){try{return model.view(d.profile,at);}catch(_){return null;}}
  function txt(el,value){if(el&&el.textContent!==value)el.textContent=value;}
  function flag(el,key,value){if(el&&el[key]!==value)el[key]=value;}
  function attr(el,key,value){if(el&&el.getAttribute?.(key)!==value)el.setAttribute(key,value);}
  function stopInterval(){if(interval!==null){host.stop(interval);interval=null;}}
  function stopMotion(){cancelMotion?.();cancelMotion=null;}
  function clearTiers(target){
   if(!target)return;
   for(const cls of Object.values(tierClasses.get(target)??{}))if(cls)target.classList.toggle(cls,false);
   tierClasses.delete(target);
   if(safeMounted.has(target)){flag(n(target,'safe-ornaments'),'hidden',true);flag(n(target,'safe-seal'),'hidden',true);}
  }
  function paintTiers(target,d,v){
   if(!d.visible||d.ownerGood===false||!ownerBound(scope(d))||fxSuspended){clearTiers(target);return;}
   let classes=tierClasses.get(target);if(!classes){classes={};tierClasses.set(target,classes);}
   for(const id of perkClasses){
    const level=(!['glow','animation'].includes(id)||d.effects===true)?completedTier(v,id):0;
    const cls=level>=2?'bankroll-'+id+'-lv'+level:null;
    if(classes[id]===cls)continue;
    if(classes[id])target.classList.toggle(classes[id],false);
    if(cls)target.classList.toggle(cls,true);
    classes[id]=cls;
   }
   const safe=completedTier(v,'safe');
   if(safe>=3&&!safeMounted.has(target)){target.insertAdjacentHTML('beforeend',safeOrnaments);safeMounted.add(target);}
   if(safeMounted.has(target)){flag(n(target,'safe-ornaments'),'hidden',safe<3);flag(n(target,'safe-seal'),'hidden',safe!==5);}
  }
  function clearPerks(target){
   clearTiers(target);
   for(const id of ['mounted',...perkClasses])target?.classList.toggle('bankroll-'+id,false);
   flag(n(target,'pet'),'hidden',true);flag(n(target,'interest'),'hidden',true);
   clearAdvice(target);if(chatText)txt(n(target,'quip'),'');chatText='';
  }
  function clearCancel(){cancelControl?.el.remove();cancelControl=null;}
  function paintCancel(target,d,v,disabled){
   const area=n(target,'cancel-area'),k=scope(d);
   if(!opened||!v.active||!area?.ownerDocument){clearCancel();return;}
   if(!same(k,cancelControl?.scope)||cancelControl?.bank!==target||cancelControl?.job!==v.job||cancelControl?.version!==v.expectedVersion||!cancelControl.el.isConnected){
    clearCancel();const el=area.ownerDocument.createElement('button');el.type='button';el.dataset.bankrollCancel='';
    el.textContent='Cancel Building '+projects[v.active.project].name;area.append(el);
    cancelControl={el,bank:target,scope:k,job:v.job,revision:v.revision,version:v.expectedVersion};
   }
   flag(cancelControl.el,'disabled',disabled);
  }
  const expected=v=>({expectedRevision:v.revision,...(v.expectedVersion===3?{expectedVersion:3}:{})});
  function suspend(){
   clearCancel();
   stopInterval();stopMotion();clearTiers(bank);fxSuspended=true;pending?.abort();opened=false;generation++;
   clearAdvice(bank);if(chatText)txt(n(bank,'quip'),'');chatText='';
   flag(n(bank,'builds'),'hidden',true);attr(n(bank,'toggle'),'aria-expanded','false');
  }
  function rescope(d){
   const k=scope(d);
   if(same(k,binding)||(!k&&!binding))return k;
   // The build clock/refusal belong to PROFILE; a new logical run cancels
   // display and FX, but does not rewind an existing build in the same slot.
   if(!sameOwner(k,binding)){clock=null;waiting=null;uncertain=false;}
   suspend();fxSuspended=false;clearPerks(bank);bank=null;binding=k;passiveAt=-Infinity;feedback='';chatIndex=0;
   return k;
  }
  function inspect(d){
   if(!rescope(d))return null;
   const wall=host.now(),v=getView(d,wall);
   if(!v?.eligible)return null;
   if(waiting!==null&&waiting!==v.job)waiting=null;
   if(!v.active){clock=null;return v;}
   if(clock?.job!==v.job||clock.startedAt!==v.active.startedAt)clock={job:v.job,startedAt:v.active.startedAt,sample:null};
   clock.sample=model.observeClock(wall,Math.floor(host.monotonic()),clock.sample);
   return getView(d,clock.sample.at);
  }
  function paintInterest(target,d,show){
   const node=n(target,'interest');let estimate=null;
   if(show)try{estimate=host.estimate(d.run);}catch(_){/* Hide an unprovable quote. */}
   flag(node,'hidden',!estimate);if(!estimate)return;
   const {payout,principal,principalLimit,pending:bill,green,rentalCost}=estimate;
   const text=(bill?'On the current bill':'Expected money interest')+': $'+payout;
   txt(n(target,'payout'),text+(green?' · Green Deck':rentalCost?' · '+(bill?'after':'allowing for')+' $'+rentalCost+' Rental':''));
   const tickCount=principalLimit/5,fill=Math.min(tickCount,Math.floor(Math.max(0,principal)/5));
   const rail=n(target,'rail'),key=String(tickCount)+':'+fill;
   if(rail&&rail.dataset.steps!==key){
    rail.dataset.steps=key;rail.style?.setProperty('--bankroll-ticks',tickCount);
    rail.innerHTML=Array.from({length:tickCount},(_,i)=>`<i${i<fill?' class="filled"':''}></i>`).join('');
   }
   txt(n(target,'ticks'),`Bank principal · $5 ticks · $${principalLimit} rail`);
  }
  function clearAdvice(target){
   flag(n(target,'interest-panel'),'hidden',true);txt(n(target,'interest-advice'),'');
   flag(n(target,'interest-progress'),'hidden',true);txt(n(target,'interest-figure'),'');txt(n(target,'interest-streak'),'');
   const mood=n(target,'mood');flag(mood,'hidden',true);txt(mood,'');attr(mood,'data-mood','');
  }
  function readAdvice(d,v){
   if(typeof host.interestAdvice!=='function'||completedTier(v,'interest')<2||!d.run?._uiId||!canBuild(d,scope(d))||d.ownerGood!==true||d.uncertain||uncertain||fxSuspended)return null;
   try{const q=host.interestAdvice(d);return q?.tier===v.levels.interest&&Number.isFinite(q.bank)?q:null;}catch(_){return null;}
  }
  function cents(s){const text=s.padStart(3,'0');return '$'+text.slice(0,-2)+'.'+text.slice(-2);}
  function paintAdvice(target,q){
   if(!q){clearAdvice(target);return;}
   const section=n(target,'interest-panel'),bar=n(target,'interest-progress');
   flag(section,'hidden',false);
   const paid=cents(q.paidCents),shown=q.capCents!==null;
   const amount=q.pending?'Interest on this bill: '+paid:'Estimated cashout interest: '+paid;
   const rental=q.rentalCost?' (after $'+q.rentalCost+' Rental)':'';
   const text=q.green?'Green Deck does not pay interest.':q.enabled===false?'Interest is off under the current game rules.':
    q.unreachable?'No reachable cap target can be shown for this Bank.':q.target===null?'This bill has no saved cap target.':
    'Keeping $'+q.target+' in your Bank'+rental+' reaches this cap. Save toward it if it fits your run.';
   txt(n(target,'interest-advice'),amount+'. Fictional Money only. Interest is a game bonus for keeping money in your Bank. '+text);
   txt(n(target,'interest-figure'),shown?paid+' of '+cents(q.capCents)+' interest cap':'');
   flag(bar,'hidden',!shown);
   if(shown){
    attr(bar,'aria-valuenow',String(q.progress));attr(bar,'aria-valuetext',paid+' earned toward a '+cents(q.capCents)+' interest cap');
    const fill=n(target,'interest-fill'),width=q.progress+'%';
    if(fill&&fill.dataset.fill!==width){fill.dataset.fill=width;fill.style?.setProperty('--bankroll-interest-fill',width);}
   }
   txt(n(target,'interest-streak'),q.tier>=3?`${q.streak} of 5 committed max-interest payouts in a row · ${q.bumps} cap ${q.bumps===1?'boost':'boosts'}. Five raise the next cap by 10%, not the payout at low balances.`:'');
   const mood=n(target,'mood');flag(mood,'hidden',q.tier<4);
   if(q.tier>=4){const [tone,label]=q.bank<10?['calm','Calm · here with you']:q.bank<25?['cheery','Cheery · leaf up']:q.bank<75?['bright','Bright · happy little hops']:['beaming','Beaming · big leafy grin'];
    attr(mood,'data-mood',tone);txt(mood,'Bankroll’s mood: '+label);
   }else{attr(mood,'data-mood','');txt(mood,'');}
  }
  function paintInterestQuip(target,d,v,q,paused,fromPulse){
   const eligible=!v.active&&!pending&&!paused&&d.visible&&d.tips===true;
   if(v.levels.interest<3){chatText='';txt(n(target,'quip'),eligible?quips[Math.floor(host.monotonic()/24000)%quips.length]:'');return;}
   if(!eligible||!q||q.pending){chatText='';txt(n(target,'quip'),'');return;}
   const at=host.monotonic();
   if(fromPulse&&Number.isFinite(at)&&at-chatAt>=5000){chatAt=at;chatText=interestQuips[chatIndex++%interestQuips.length];}
   txt(n(target,'quip'),chatText);
  }
  function paint(d,v,fromPulse=false){
   const target=host.bank(),visible=!!v&&d.bankAllowed===true&&target&&!target.hidden;
   if(bank!==target){stopMotion();clearPerks(bank);bank=target;}
   if(!visible){clearCancel();stopMotion();opened=false;clearPerks(target);return;}
   if(!mounted.has(target)){target.insertAdjacentHTML('beforeend',markup);mounted.add(target);}
   target.classList.toggle('bankroll-mounted',true);
   flag(n(target,'pet'),'hidden',false);
   for(const id of perkClasses)target.classList.toggle('bankroll-'+id,v.completed.includes(id)&&(!['glow','animation'].includes(id)||d.effects===true));
   paintTiers(target,d,v);
   if(!d.visible||!d.run||d.ownerGood===false||!d.motion||!d.effects||!v.completed.includes('animation'))stopMotion();
   const advice=readAdvice(d,v);
   paintInterest(target,d,v.completed.includes('interest')&&(v.levels.interest<2||typeof host.interestAdvice!=='function'));
   paintAdvice(target,advice);
   const active=v.active,due=active?.remainingMs===0,paused=uncertain||d.uncertain===true;
   const status=active?'Building '+projects[active.project].name+' · Lv '+active.level+' · '+remaining(active.remainingMs)+' remaining'+(due?' · awaiting save confirmation':''):'';
   txt(n(target,'status'),paused?status+(status?' · ':'')+'Saving paused. Reload safely.':status);
   paintInterestQuip(target,d,v,advice,paused,fromPulse);
   const writable=canBuild(d,scope(d)),disabled=!!active||!!pending||paused||!writable;
   for(const id of ids){
    const el=projectButton(target,id),level=v.levels[id],next=v.nextLevels[id];
    flag(el,'disabled',disabled||next===null);
    if(el&&el.dataset.bankrollBuilt!==String(level>0))el.dataset.bankrollBuilt=String(level>0);
    txt(n(target,'current-'+id),'Current Lv '+level);
    txt(n(target,'next-'+id),next===null?'MAX':active?.project===id?'Building Lv '+active.level:
     (level?'Upgrade to Lv ':'Build Lv ')+next+' · '+remaining(model.durationMs(id,next),false));
   }
   paintCancel(target,d,v,!!pending||paused||!writable);
   const check=n(target,'check');flag(check,'hidden',!due||waiting!==v.job||paused);flag(check,'disabled',!writable||!!pending);
   txt(n(target,'menu-status'),paused?'Saving is paused. Reload safely.':pending?'Confirming with the save…':feedback||(!writable?'Build controls are paused for this view.':''));
   flag(n(target,'builds'),'hidden',!opened);attr(n(target,'toggle'),'aria-expanded',String(opened));
  }
  function render(){
   const d=host.get(),v=inspect(d);paint(d,v);
   if(!d.visible){stopInterval();stopMotion();pending?.abort();return;}
   if(v&&(v.active||d.bankAllowed&&bank&&!bank.hidden)){if(interval===null)interval=host.every(()=>pulse(true));}
   else stopInterval();
  }
  async function send(d,v,command,control){
   const initial=scope(d);
   if(pending||uncertain||d.uncertain||!canBuild(d,initial))return false;
   const ctl=new AbortController();pending=ctl;feedback='';paint(d,v);
   const current=()=>{const live=host.get();return !ctl.signal.aborted&&same(initial,scope(live))&&live.visible===true&&live.ownerGood!==false;};
   let ack;
   try{
    ack=await host.command(Object.freeze(command),ctl.signal,control);
    if(ack?.committed!==true&&current()){
     if(command.kind==='complete')waiting=v.job;
     else feedback=command.kind==='cancel'?'Build was not canceled. Check the save and try again.':'Build was not started. Check the saves and try again.';
    }
   }catch(error){
    if(sameOwner(initial,scope(host.get()))&&(error?.attempted===true||error?.reloadRequired===true))uncertain=true;
    else if(current()){
     if(command.kind==='complete')waiting=v.job;
     else feedback=command.kind==='cancel'?'Could not cancel the build safely. Try again when the save is ready.':'Could not start the build safely. Try again when the save is ready.';
    }
   }finally{if(pending===ctl)pending=null;render();}
   if(ack?.committed!==true||!current())return false;
   if(command.kind==='complete'&&ack.completed===v.active.project){
    const confirmed=getView(host.get(),0);
    if(confirmed?.eligible&&confirmed.revision===v.revision+1&&confirmed.levels[ack.completed]===v.active.level)
     host.notify('Build Complete — '+projects[ack.completed].name);
   }
   return true;
  }
  function pulse(fromPulse=false){
   const d=host.get(),v=inspect(d);paint(d,v,fromPulse);
   if(!d.visible||!v?.active&&!(v&&d.bankAllowed&&bank&&!bank.hidden)){stopInterval();return false;}
   if(v?.active?.remainingMs!==0||waiting===v.job)return false;
   return send(d,v,{kind:'complete',...expected(v),expectedJob:v.job});
  }
  function resume(){fxSuspended=false;waiting=null;feedback='';render();return pulse();}
  function click(event){
   if(event?.isTrusted!==true)return false;
   const d=host.get(),v=inspect(d);if(!v?.eligible||!d.visible||!d.bankAllowed||!bank||bank.hidden||host.bank()!==bank)return false;
   const el=event.target?.closest?.('button');
   if(el&&el===n(bank,'toggle')){opened=!opened;if(opened){waiting=null;feedback='';}return opened?pulse():(paint(d,v),true);}
   if(!opened||!el||el.disabled)return false;
   if(el===cancelControl?.el){
    const record=cancelControl;
    if(!el.isConnected||n(bank,'cancel')!==el||record.bank!==bank||!same(record.scope,scope(d))||!v.active||record.job!==v.job||record.revision!==v.revision||record.version!==v.expectedVersion)return false;
    return send(d,v,{kind:'cancel',...expected(v),expectedJob:record.job},el);
   }
   if(el===n(bank,'check')){waiting=null;return pulse();}
   const id=el.dataset.bankrollStart;
   if(!ids.includes(id)||el!==projectButton(bank,id)||v.active||v.nextLevels[id]===null)return false;
   return send(d,v,{kind:'start',project:id,...expected(v)});
  }
  function key(event){
   if(event?.isTrusted!==true||event.key!=='Escape'||!opened||!bank||!(event.target?.closest?.(selector('pet'))===n(bank,'pet')||event.target?.closest?.(selector('builds'))===n(bank,'builds')))return;
   event.preventDefault();opened=false;render();n(bank,'toggle')?.focus();
  }
  // Only private source adapters capture and confirm. No balance baseline is
  // advanced by render, hydration, recovery, or unrelated metadata.
  function shown(d){const target=host.bank();return !fxSuspended&&d.visible&&d.bankAllowed&&target&&target.isConnected!==false&&!target.hidden&&n(target,'counter');}
  function capture(before){
   const d=host.get(),k=scope(d);
   if(!ownerBound(k)||!same(k,binding)||d.ownerGood===false||!shown(d)||!before||!k.run||k.run!==before._uiId||!Number.isFinite(before.money)||before.money!==d.run.money)return null;
   const v=getView(d,0);if(!v?.eligible)return null;
   // These tiers belong to the source preimage, not the active job or RUN mirror.
   const token={};tokens.set(token,{key:k,money:before.money,generation,sounds:completedTier(v,'sounds'),animation:completedTier(v,'animation')});return token;
  }
  function confirm(token,ack,source){
   const prior=token&&tokens.get(token);
   if(!prior||!['core','play','passive'].includes(source))return null;
   tokens.delete(token);
   if(ack?.committed!==true||receipts.has(ack))return null;
   receipts.add(ack);
   const d=host.get(),k=scope(d),money=ack.run?.money,v=getView(d,0);
   if(!v?.eligible||d.ownerGood===false||!shown(d)||!same(prior.key,k)||prior.generation!==generation||ack.run?._uiId!==k.run||!Number.isFinite(money)||money!==d.run.money)return null;
   const dir=Math.sign(money-prior.money);if(!dir)return null;
   // A newer committed delta supersedes an older deferred cue, even if the
   // balance later returns to the same numeric value or both channels are off.
   const serial=++cueSerial,sounds=Math.min(prior.sounds,completedTier(v,'sounds')),animation=Math.min(prior.animation,completedTier(v,'animation'));
   if(!(d.sound&&sounds)&&!(d.effects&&d.motion&&animation))return null;
   const plan=Object.freeze({sounds:!!(d.sound&&sounds)});plans.set(plan,{key:k,money,dir,source,generation,serial,sounds,animation});return plan;
  }
  function present(plan){
   const fx=plan&&plans.get(plan);if(!fx)return false;
   plans.delete(plan);
   const d=host.get(),v=getView(d,0),count=shown(d);
   if(!v?.eligible||d.ownerGood===false||!count||!same(fx.key,scope(d))||fx.generation!==generation||fx.serial!==cueSerial||d.run.money!==fx.money)return false;
   const sound=plan.sounds&&d.sound&&completedTier(v,'sounds')>=fx.sounds,motion=d.motion&&d.effects&&fx.animation>0&&completedTier(v,'animation')>=fx.animation;
   if(!sound&&!motion)return false;
   if(fx.source==='passive'){
    const at=host.monotonic();if(at-passiveAt<650)return false;passiveAt=at;
   }
   if(sound){if(fx.sounds===1)host.money(fx.dir,fx.money);else host.money(fx.dir,fx.money,fx.sounds);}
   stopMotion();
   if(motion)cancelMotion=fx.animation===1?host.animate(count,fx.dir):host.animate(count,fx.dir,fx.animation);
   return true;
  }
  return Object.freeze({render,suspend,resume,click,key,capture,confirm,present});
 }
 return Object.freeze({create});
});
