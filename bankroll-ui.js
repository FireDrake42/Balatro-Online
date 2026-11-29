/* Bankroll presentation only. The native PROFILE-only host owns build writes. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBankrollUI=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const perkClasses=['safe','colours','glow','animation'];
 const quips=[
  'Tiny paws, big pretend savings.',
  'The stonks are fictional. The leaf is fabulous.',
  'Interest is a little bonus for your game Bank.',
  'Hold it! Check those pretend payments before buying.',
  'My leafcoin pays in imaginary head pats.',
  'Serious Bankroll rule: no real crypto in the card room.'
 ];
 function remaining(ms){
  const s=Math.ceil(ms/1000),h=Math.floor(s/3600),m=Math.floor(s/60)%60;
  return [h?`${h}h`:'',m?`${m}m`:'',s%60||!h&&!m?`${s%60}s`:''].filter(Boolean).join(' ');
 }
 function create(model,host){
  const projects=model.projects,ids=Object.keys(projects),selector=id=>`[data-bankroll-${id}]`,n=(bank,id)=>bank?.querySelector(selector(id));
  const projectButton=(bank,id)=>n(bank,`start="${id}"`);
  const mounted=new WeakSet(),tokens=new WeakMap(),plans=new WeakMap(),receipts=new WeakSet();
  let binding=null,interval=null,bank=null,opened=false,pending=null,clock=null,waiting=null,uncertain=false,feedback='',cancelMotion=null,passiveAt=-Infinity,generation=0;
  const markup=`<section class="bankroll-pet" data-bankroll-pet aria-label="Bankroll"><button type="button" class="bankroll-toggle" data-bankroll-toggle aria-expanded="false" aria-controls="bankroll-builds"><img src="bankroll-portrait.jpg" width="280" height="225" alt=""><span><b>Bankroll</b><br><small>Build projects</small></span></button><p data-bankroll-status role="timer" aria-live="off"></p><p data-bankroll-quip></p><section id="bankroll-builds" data-bankroll-builds aria-labelledby="bankroll-build-title" hidden><h3 id="bankroll-build-title">Build projects</h3><p>Free · one build at a time</p><p data-bankroll-menu-status role="status"></p><ul>${ids.map(id=>`<li><button type="button" data-bankroll-start="${id}">${projects[id].name}<small> · ${remaining(projects[id].durationMs)}<span hidden> · Built</span></small></button></li>`).join('')}</ul><button type="button" data-bankroll-check hidden>Check completion</button></section></section><div class="bankroll-interest" data-bankroll-interest hidden><p data-bankroll-payout></p><div class="bankroll-rail" data-bankroll-rail aria-hidden="true"></div><p data-bankroll-ticks></p></div>`;
  function scope(d){return d?.profile?{owner:d.owner,slot:d.slot,context:d.context,run:d.run?._uiId??null}:null;}
  const sameOwner=(a,b)=>!!a&&!!b&&a.owner===b.owner&&a.slot===b.slot&&a.context===b.context;
  const same=(a,b)=>sameOwner(a,b)&&a.run===b.run;
  const ownerBound=k=>!!k?.owner&&k.slot!=null&&typeof k.context==='string';
  function getView(d,at){try{return model.view(d.profile,at);}catch(_){return null;}}
  function txt(el,value){if(el&&el.textContent!==value)el.textContent=value;}
  function flag(el,key,value){if(el&&el[key]!==value)el[key]=value;}
  function attr(el,key,value){if(el&&el.getAttribute?.(key)!==value)el.setAttribute(key,value);}
  function stopInterval(){if(interval!==null){host.stop(interval);interval=null;}}
  function stopMotion(){cancelMotion?.();cancelMotion=null;}
  function clearPerks(target){
   for(const id of ['mounted',...perkClasses])target?.classList.toggle('bankroll-'+id,false);
   flag(n(target,'pet'),'hidden',true);flag(n(target,'interest'),'hidden',true);
  }
  function suspend(){
   stopInterval();stopMotion();pending?.abort();opened=false;generation++;
   flag(n(bank,'builds'),'hidden',true);attr(n(bank,'toggle'),'aria-expanded','false');
  }
  function rescope(d){
   const k=scope(d);
   if(same(k,binding)||(!k&&!binding))return k;
   // The build clock/refusal belong to PROFILE; a new logical run cancels
   // display and FX, but does not rewind an existing build in the same slot.
   if(!sameOwner(k,binding)){clock=null;waiting=null;uncertain=false;}
   suspend();clearPerks(bank);bank=null;binding=k;passiveAt=-Infinity;feedback='';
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
  function paint(d,v){
   const target=host.bank(),visible=!!v&&d.bankAllowed===true&&target&&!target.hidden;
   if(bank!==target){stopMotion();clearPerks(bank);bank=target;}
   if(!visible){stopMotion();opened=false;clearPerks(target);return;}
   if(!mounted.has(target)){target.insertAdjacentHTML('beforeend',markup);mounted.add(target);}
   target.classList.toggle('bankroll-mounted',true);
   flag(n(target,'pet'),'hidden',false);
   for(const id of perkClasses)target.classList.toggle('bankroll-'+id,v.completed.includes(id)&&(!['glow','animation'].includes(id)||d.effects===true));
   if(!d.motion||!d.effects||!v.completed.includes('animation'))stopMotion();
   paintInterest(target,d,v.completed.includes('interest'));
   const active=v.active,due=active?.remainingMs===0,paused=uncertain||d.uncertain===true;
   const status=active?'Building '+projects[active.project].name+' · '+remaining(active.remainingMs)+' remaining'+(due?' · awaiting save confirmation':''):'';
   txt(n(target,'status'),paused?status+(status?' · ':'')+'Saving paused. Reload safely.':status);
   txt(n(target,'quip'),!active&&!pending&&!paused&&d.visible&&d.tips===true?quips[Math.floor(host.monotonic()/24000)%quips.length]:'');
   const disabled=!!active||!!pending||paused||!d.writable;
   for(const id of ids){
    const el=projectButton(target,id),built=v.completed.includes(id);
    flag(el,'disabled',disabled||built);
    if(el&&el.dataset.bankrollBuilt!==String(built)){el.dataset.bankrollBuilt=String(built);flag(el.querySelector?.('small span'),'hidden',!built);}
   }
   const check=n(target,'check');flag(check,'hidden',!due||waiting!==v.job||paused);flag(check,'disabled',!d.writable||!!pending);
   txt(n(target,'menu-status'),paused?'Saving is paused. Reload safely.':pending?'Confirming with the save…':feedback||(!d.writable?'Build controls are paused for this view.':''));
   flag(n(target,'builds'),'hidden',!opened);attr(n(target,'toggle'),'aria-expanded',String(opened));
  }
  function render(){
   const d=host.get(),v=inspect(d);paint(d,v);
   if(!d.visible){stopInterval();stopMotion();pending?.abort();return;}
   if(v&&(v.active||d.bankAllowed&&bank&&!bank.hidden)){if(interval===null)interval=host.every(pulse);}
   else stopInterval();
  }
  async function send(d,v,command){
   const initial=scope(d);
   if(pending||uncertain||d.uncertain||!d.visible||!d.writable||!ownerBound(initial)||!same(initial,binding))return false;
   const ctl=new AbortController();pending=ctl;feedback='';paint(d,v);
   const current=()=>{const live=host.get();return !ctl.signal.aborted&&same(initial,scope(live))&&live.visible===true;};
   let ack;
   try{
    ack=await host.command(Object.freeze(command),ctl.signal);
    if(ack?.committed!==true&&current()){
     if(command.kind==='complete')waiting=v.job;
     else feedback='Build was not started. Check the saves and try again.';
    }
   }catch(error){
    if(sameOwner(initial,scope(host.get()))&&(error?.attempted===true||error?.reloadRequired===true))uncertain=true;
    else if(current()){
     if(command.kind==='complete')waiting=v.job;
     else feedback='Could not start the build safely. Try again when the save is ready.';
    }
   }finally{if(pending===ctl)pending=null;render();}
   if(ack?.committed!==true||!current())return false;
   if(command.kind==='complete'&&ack.completed===v.active.project)host.notify('Build Complete — '+projects[ack.completed].name);
   return true;
  }
  function pulse(){
   const d=host.get(),v=inspect(d);paint(d,v);
   if(!d.visible||!v?.active&&!(v&&d.bankAllowed&&bank&&!bank.hidden)){stopInterval();return false;}
   if(v?.active?.remainingMs!==0||waiting===v.job)return false;
   return send(d,v,{kind:'complete',expectedRevision:v.revision,expectedJob:v.job});
  }
  function resume(){waiting=null;feedback='';render();return pulse();}
  function click(event){
   if(event?.isTrusted!==true)return false;
   const d=host.get(),v=inspect(d);if(!v?.eligible||!d.visible||!d.bankAllowed||!bank||bank.hidden||host.bank()!==bank)return false;
   const el=event.target?.closest?.('button');
   if(el&&el===n(bank,'toggle')){opened=!opened;if(opened){waiting=null;feedback='';}return opened?pulse():(paint(d,v),true);}
   if(!opened||!el||el.disabled)return false;
   if(el===n(bank,'check')){waiting=null;return pulse();}
   const id=el.dataset.bankrollStart;
   if(!ids.includes(id)||el!==projectButton(bank,id)||v.active||v.completed.includes(id))return false;
   return send(d,v,{kind:'start',project:id,expectedRevision:v.revision});
  }
  function key(event){
   if(event?.isTrusted!==true||event.key!=='Escape'||!opened||!bank||!(event.target?.closest?.(selector('pet'))===n(bank,'pet')||event.target?.closest?.(selector('builds'))===n(bank,'builds')))return;
   event.preventDefault();opened=false;render();n(bank,'toggle')?.focus();
  }
  // Only private source adapters capture and confirm. No balance baseline is
  // advanced by render, hydration, recovery, or unrelated metadata.
  function shown(d){const target=host.bank();return d.visible&&d.bankAllowed&&target&&!target.hidden&&n(target,'counter');}
  function capture(before){
   const d=host.get(),k=scope(d);
   if(!ownerBound(k)||!same(k,binding)||d.ownerGood===false||!shown(d)||!before||!k.run||k.run!==before._uiId||!Number.isFinite(before.money))return null;
   const token={};tokens.set(token,{key:k,money:before.money,generation});return token;
  }
  function confirm(token,ack,source){
   const prior=token&&tokens.get(token);
   if(!prior||!['core','play','passive'].includes(source))return null;
   tokens.delete(token);
   if(ack?.committed!==true||receipts.has(ack))return null;
   receipts.add(ack);
   const d=host.get(),k=scope(d),money=ack.run?.money,v=getView(d,0);
   if(!v?.eligible||d.ownerGood===false||!shown(d)||!same(prior.key,k)||prior.generation!==generation||ack.run?._uiId!==k.run||!Number.isFinite(money)||money!==d.run.money)return null;
   const dir=Math.sign(money-prior.money),sounds=d.sound&&v.completed.includes('sounds'),animation=d.effects&&d.motion&&v.completed.includes('animation');
   if(!dir||!sounds&&!animation)return null;
   const plan=Object.freeze({sounds:!!sounds});plans.set(plan,{key:k,money,dir,source,generation});return plan;
  }
  function present(plan){
   const fx=plan&&plans.get(plan);if(!fx)return false;
   plans.delete(plan);
   const d=host.get(),v=getView(d,0),count=shown(d);
   if(!v?.eligible||d.ownerGood===false||!count||!same(fx.key,scope(d))||fx.generation!==generation||d.run.money!==fx.money)return false;
   const sound=plan.sounds&&d.sound&&v.completed.includes('sounds'),motion=d.motion&&d.effects&&v.completed.includes('animation');
   if(!sound&&!motion)return false;
   if(fx.source==='passive'){
    const at=host.monotonic();if(at-passiveAt<650)return false;passiveAt=at;
   }
   if(sound)host.money(fx.dir,fx.money);
   if(motion){stopMotion();cancelMotion=host.animate(count,fx.dir);}
   return true;
  }
  return Object.freeze({render,suspend,resume,click,key,capture,confirm,present});
 }
 return Object.freeze({create});
});
