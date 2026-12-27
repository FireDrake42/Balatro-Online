(function(){const emeraldNativeProgress=globalThis.BOEmeraldProgress;const yanmaHostRegistration=globalThis.BOYanmaAnorithNative.claimHost(emeraldNativeProgress);const yanmaNativeProgression=globalThis.BOProgress;
/* Existing writer + selected-slot + whole native paired-bank boundary for
 * genuine rewards. Never acquires/steals an owner, guesses a slot, creates a
 * RUN, advances passive time, retries uncertainty, or treats a game journal as
 * PROFILE ownership. Both main and direct original-games use this same host. */
(function(root,factory){'use strict';const n=typeof module==='object'&&module.exports,api=factory({NFT:n?require('./native-feature-transaction'):root.BONativeFeatureTransaction,N:n?require('./native-player-xp-r168'):root.BONativePlayerXP,AX:n?require('./achievement-xp'):root.BOAchievementXP,CS:n?require('./cloud-save-r172'):root.BOCloudSave,BO:n?require('./engine'):root.BO});if(n)module.exports=api;else root.BONativeProfileHost=api;})(typeof globalThis!=='undefined'?globalThis:this,function(M){'use strict';
 const copy=v=>JSON.parse(JSON.stringify(v)),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const check=(ok,message)=>{if(!ok)throw Error('Native reward save: '+message)};
  const compoundModel=()=>typeof module==='object'&&module.exports?require('./compound-interest-receipt-v1'):globalThis.BOCompoundInterestReceipt;
  function keepCompound(before,after){if(own(before,'compoundInterest')||own(after,'compoundInterest'))check(compoundModel()?.preserved(before,after),'only the original Compound Interest observation may change its receipt');}
 // Exact pre-existing app95 cost configuration, shared without a second rule fork.
 const PLAYER_XP_CONFIG=Object.freeze({level25Cost:27500,exponentialBase:100000,exponentialFactor:1.15,costOverrides:Object.freeze({35:25000,36:27500,37:30000,38:33000,39:36000,40:45000,41:50000,42:55000,43:60000,44:65000,45:70000,46:80000,47:90000,48:95000,49:100000})});
 const KEYS=M.NFT?.KEYS||[],PROFILE=KEYS[0],RUN=KEYS[1],SETTINGS=KEYS[2];
 function mirror(profile,run,at){const next=mirrorBase(profile,run,at);if(next!==null){if(profile.emerald?.version===4)next._emeraldProfile=emeraldNativeProgress.copy(profile.emerald);if(own(profile,'faucetChatAuthority'))next.faucetChatAuthority=copy(profile.faucetChatAuthority);else delete next.faucetChatAuthority;}return next;}
 function mirrorBase(profile,run,at){if(run===null)return null;const next=copy(run);delete next._potionProfile;check(!M.BO.isLabMarked(next),'Lab/practice is not an earning source');
  M.CS.bindRankRewards(profile,next,true);
  if(next.playerLevel!==profile.progression.level)M.BO.setPlayerLevel(next,profile.progression.level);
   if(own(profile,'potions')){if(profile.progression.level>=12||own(next,'potions'))M.BO.setPotionState(next,profile.potions,at);}
  else check(!own(next,'potions'),'RUN Potion state is missing its whole PROFILE source');return next;
 }
  function foldHash(v){let a=2166136261>>>0,b=2246822507>>>0;for(let i=0;i<v.length;i++){const c=v.charCodeAt(i);a=Math.imul(a^c,16777619)>>>0;b=Math.imul(b^c,2246822519)>>>0;}const pad=n=>{const t=(n>>>0).toString(36);return '0000000'.slice(t.length)+t};return pad(a)+pad(b)}
  function hasProgReceipt(p,id){if(p&&p.receipts&&p.receipts[id]===true)return true;const f=p&&p.receiptsFold;return typeof f==='string'&&f.length>0&&(f+'|').indexOf('|'+foldHash(id)+'|')!==-1}
  function canonProfile(p){
   const detached=arguments[1]===true;if(!p||typeof p!=='object')return p;const out=detached?p:copy(p);const g=globalThis;
   try{if(out.progression&&g.BOProgress&&typeof g.BOProgress.normalize==='function')out.progression=g.BOProgress.normalize(out.progression,{...PLAYER_XP_CONFIG,levelInterestPolicy:2});}catch(_){}
   try{if(out.passiveXp&&g.BOPassiveXP&&typeof g.BOPassiveXP.normalize==='function')out.passiveXp=g.BOPassiveXP.normalize(out.passiveXp);}catch(_){}
   try{if(out.advancedStats&&g.BOStats&&typeof g.BOStats.normalize==='function')out.advancedStats=g.BOStats.normalize(out.advancedStats);}catch(_){}
   try{if(out.expInterest&&g.BOCompoundProof&&typeof g.BOCompoundProof.normalize==='function')out.expInterest=g.BOCompoundProof.normalize(out.expInterest);}catch(_){}
   try{if(out.compoundInterest&&compoundModel()?.normalize)out.compoundInterest=compoundModel().normalize(out.compoundInterest);}catch(_){}
   return out;
  }
  function canonRun(r){const detached=arguments[1]===true;if(!r||typeof r!=='object')return r;const out=detached?r:copy(r);delete out._potionProfile;return out;}
 const bankrollModel=()=>typeof module==='object'&&module.exports?require('./bankroll'):globalThis.BOBankroll;
 const petAbilityFx=profile=>{try{const pets=typeof module==='object'&&module.exports?require('./progression').Pets:(globalThis.BOProgress&&globalThis.BOProgress.Pets);return pets&&typeof pets.abilityFx==='function'?pets.abilityFx(profile&&profile.petRental):null;}catch(_){return null;}};
 function assertBankrollPreserved(before,after){if(own(before,'bankroll')||own(after,'bankroll'))check(bankrollModel()?.preserves(before,after),'only the fixed Bankroll operation may change its ledger');}
 // Only the engine attached to the actual paired controller can supply a
  // proof. Keep proof associations private and never put them on JSON images.
  const interestLedger=Object.getOwnPropertyDescriptor(M.BO||{},'bankrollInterestLedger')?.value;
  function assertInterestTransition(from,to,proof){
   if(!interestLedger)return;
   const prior=interestLedger(from),next=interestLedger(to);
   if(proof?.replacement){check(next===null&&to&&to._uiId&&to._uiId!==from?._uiId&&to.round===0&&to.stats.handsPlayed===0,'invalid fixed fresh RUN replacement');return;}
   if(proof){check(next===proof.ledger&&Object.is(to?.money,proof.money)&&Object.is(to?.stats?.moneyEarned,proof.earned),'native Interest transition differs from the actual atomic action');return;}
   check(prior===next,'only the original native action may transition a Bankroll Interest bill or history');
  }
  // Freeze the exact B4 facts from the original trusted native projector, not
  // from a generic reward source or a mirror. A null postimage can retire one.
  const rankWitness=M.BO.rankRewardWitness,rankWitnessActions=new Set(['discard','use-consumable','cashout','endless','new-run','confirm-new','confirm-boss-rush','leave-shop','confirm-abandon-run','reroll','open-pack','gold-open-pack','buy-voucher','gold-buy-voucher']);
   function assertRankWitness(from,to,postimage){
    check(rankWitness(to)===(postimage===undefined?rankWitness(from):postimage),'only the original native action may transition a rank shop or pending rank Interest source');
   }
   // Same whole-image/phase fences as native Interest. A generic PROFILE/core
   // projector cannot create, advance, replace or erase the race ledger.
   const originalKartGo=Object.getOwnPropertyDescriptor(M.BO||{},'kartGo')?.value,originalKartTime=Object.getOwnPropertyDescriptor(M.BO||{},'kartTime')?.value;
    const kartRecord=r=>M.BO.hasKartMarker?.(r)?JSON.stringify([r.version,r.runMode??null,r.kart??null,r.kartFinish??null]):null;
    function assertKartTransition(from,to,postimage){
     check(kartRecord(to)===(postimage===undefined?kartRecord(from):postimage),'only the original native action may transition the Kart RUN');
    }
    const kartCursor=r=>JSON.stringify([r?._uiId,r?.money,r?.stats?.moneyEarned,r?.passiveMoney]);
    function assertKartCursor(from,to,postimage){
     if(postimage!==undefined)check(kartCursor(to)===postimage,'original Kart boundary cursor or Bank changed in the paired postimage');
     else if(M.BO.kartOpen?.(from)||M.BO.kartOpen?.(to))check(same(from?.passiveMoney,to?.passiveMoney),'only the original Kart money boundary may advance its native cursor');
    }
  const rankStartWitness=Object.getOwnPropertyDescriptor(M.BO||{},'rankStartWitness')?.value;
  const constructRankStart=M.BO.claimNativeRankStart();
  function assertRankStart(candidate,source,action){
   const r=candidate.run,w=rankStartWitness?.(r),tier=M.CS.playerRank.read(source).tier,level=source.progression.level;
   if(tier<11&&r?.deckId!=='colourful'){check(!w,'unexpected rank start on ineligible PROFILE');return;}
   check(w&&tier===w.rank&&level===w.level&&w.deck===r.deckId&&w.stake===r.stake&&w.seed===r.seed&&w.mode===(r.runMode?.id??'classic')&&action===(w.mode==='classic'?'confirm-new':'confirm-boss-rush'),'only the exact confirmed fresh constructor can grant rank starting rewards');
   check(tier>=11?M.BO.startingHandKeys(level).includes(w.hand):w.hand===null,'the confirmed native hand choice is missing or not available');
   let startHandLevels=0;
   if(own(source,'bankrollSkillTree')){
    const st=bankrollModel()?.SkillTree;
    check(st&&typeof st.fxFor==='function','skill tree model missing for rank starting rewards');
    let fx=null;
    try{fx=st.fxFor(source.bankrollSkillTree);}catch(_){check(false,'invalid skill tree for rank starting rewards');}
    check(fx&&Number.isSafeInteger(fx.startHandLevels)&&fx.startHandLevels>=0,'skill tree starting hand levels missing');
    startHandLevels=fx.startHandLevels;
   }
   const base=w.deck==='scholar'?(level>=45?3:2):1,keys=Object.keys(M.BO.hands);
   check(r.levels&&Object.keys(r.levels).length===keys.length&&keys.every(k=>r.levels[k]===base+(w.hand===k?3:0)+startHandLevels)&&r.progressEvents?.length===0,'rank start differs from the native hand levels');
  }
  let authorityRegistration=null;
 function create(options){const authorityModule=globalThis.BOFaucetChatAuthority;if(authorityModule&&!authorityRegistration)authorityRegistration=authorityModule.claimHost();const authorityRegistrationForHost=authorityModule?authorityRegistration:null;const yanmaNativeHost=yanmaHostRegistration.create(options,()=>({profileRaw:options.storage.getItem(PROFILE),runRaw:options.storage.getItem(RUN)}));
  check(M.NFT&&M.N&&M.AX&&M.CS&&M.BO&&KEYS.length===3,'complete native model dependencies required');check(options&&['withLocks','context','assertOwner','assertContext','get','assertWritable','validateBank','validateImage','token','now','xpConfig','apply'].every(k=>typeof options[k]==='function'),'existing native whole-owner callbacks required');
   const interestProofs=new WeakMap(),sourcePublications=new WeakMap(),postPreviewCore=new WeakMap(),storage=options.storage;check(storage&&['getItem','setItem','removeItem'].every(k=>typeof storage[k]==='function'),'native Storage required');let paused=false,reason='',activeGuard=null,activeHistory=null,recovering=false,tail=Promise.resolve(),pending=0,pendingRecovery=0;
      const rankPostimages=new WeakMap(),rankWitnessPostimages=new WeakMap(),rankCoinPostimages=new WeakMap(),kartPostimages=new WeakMap(),kartCursorPostimages=new WeakMap(),rankModel=M.CS.playerRank,rankCoins=M.CS.rankCoins;
   const rankBytes=profile=>own(profile,'playerRank')?JSON.stringify(profile.playerRank):undefined;
   function setTail(job){pending++;tail=job.catch(()=>{});void tail.then(()=>{pending--;});}
     let activeOwnedPlay=null,ownedPlayBinding=null,fixedOwnedPlay=null,fixedInterestCore=null,fixedKartCountdown=null,fixedMoneyCore=null;
    const kd=Object.getOwnPropertyDescriptor(options,'kartCountdown');
    if(kd){
     check(kd.value&&typeof kd.value==='object'&&typeof originalKartGo==='function'&&typeof originalKartTime==='function','fixed original Kart model and clock required');
      const original={};for(const key of ['claim','assertCurrent','gridBoundary','sealGrid','goCommitted','claimClock','assertClock','clockSample','clockCommitted']){const d=Object.getOwnPropertyDescriptor(kd.value,key);check(typeof d?.value==='function','fixed Kart callbacks must be data functions');original[key]=d.value;}fixedKartCountdown=Object.freeze(original);
    }
    const cd=Object.getOwnPropertyDescriptor(options,'interestCore');
    if(cd){
     check(cd.value&&typeof cd.value==='object','fixed original Interest core registration required');
      const original={};for(const key of ['project','assertCurrent','onCommitted']){const d=Object.getOwnPropertyDescriptor(cd.value,key);check(typeof d?.value==='function','fixed original Interest callbacks must be data functions');original[key]=d.value;}fixedInterestCore=Object.freeze(original);
     }
     const md=Object.getOwnPropertyDescriptor(options,'moneyCore');
     if(md){
      check(md.value&&typeof md.value==='object','fixed original Passive Money registration required');
      const original={};for(const key of ['project','assertCurrent','onCommitted']){const d=Object.getOwnPropertyDescriptor(md.value,key);check(typeof d?.value==='function','fixed money callbacks must be data functions');original[key]=d.value;}fixedMoneyCore=Object.freeze(original);
     }

   const ownedDescriptor=Object.getOwnPropertyDescriptor(options,'ownedPlay');
   if(ownedDescriptor){
    check(Object.prototype.hasOwnProperty.call(ownedDescriptor,'value')&&ownedDescriptor.value&&typeof ownedDescriptor.value==='object','fixed model registration must be a data object');
    const fixed={};for(const key of ['prepare','project','postlude','assertCurrent','onCommitted','verify']){const d=Object.getOwnPropertyDescriptor(ownedDescriptor.value,key);check(d&&Object.prototype.hasOwnProperty.call(d,'value')&&typeof d.value==='function','fixed original model callback required');fixed[key]=d.value;}fixedOwnedPlay=Object.freeze(fixed);
    const binder=Object.getOwnPropertyDescriptor(M.BO,'bindNativeOwnedPlay');check(binder&&typeof binder.value==='function'&&binder.writable===false&&binder.configurable===false,'original immutable engine registrar required');
    const sourceCallbacks={};for(const key of ['get','assertOwner','assertContext','assertIntent']){const d=Object.getOwnPropertyDescriptor(options,key);check(d&&Object.prototype.hasOwnProperty.call(d,'value')&&typeof d.value==='function','original owner callbacks must be fixed data functions');sourceCallbacks[key]=d.value;}Object.freeze(sourceCallbacks);
    const {get:sourceGet,assertOwner:sourceAssertOwner,assertContext:sourceAssertContext,assertIntent:sourceAssertIntent}=sourceCallbacks;
    function originalOwnedSource(scope){
     sourceAssertOwner();sourceAssertContext(scope.context);sourceAssertIntent?.(scope.intent);const live=sourceGet();
     check(same(live.slot,scope.slot)&&live.profileRaw===scope.sourceProfileRaw&&live.runRaw===scope.sourceRunRaw&&storage.getItem(PROFILE)===scope.sourceProfileRaw&&storage.getItem(RUN)===scope.sourceRunRaw,'original staged source/owner/epoch/slot or physical bank changed');
    }
    ownedPlayBinding=binder.value(yanmaNativeHost,scope=>{
     const active=activeOwnedPlay;check(active&&active.frame===scope&&scope.controller===yanmaNativeHost&&scope.profile===active.snapshot.profile&&scope.run===active.snapshot.run&&!active.postludeStarted,'actual private native controller and one-use model continuation required');
     active.postludeStarted=true;originalOwnedSource(scope);fixedOwnedPlay.verify();const saved=fixedOwnedPlay.postlude();
     check(saved===true,'original synchronous staged persist required');fixedOwnedPlay.verify();originalOwnedSource(scope);return true;
    });
   }
    check(!fixedInterestCore||ownedPlayBinding&&interestLedger,'complete original native Interest binding required');

   function pause(error){paused=true;reason=error.message;try{options.onPause?.(error)}catch(_){/* retain original uncertainty */}}
  function writable(){check(!paused,'saving is paused; reload before any retry');options.assertOwner();options.assertWritable({committing:!!activeGuard,recovering});}
    // Reuse only the branded immutable parse and unchanged CI history proof.
    // Re-run the bank and mirror model/schema checks at every transaction site.
    let validating=false;
    function validateWith(history,execute){
     check(!validating,'nested candidate validation');validating=true;activeHistory=history;
     try{return execute();}finally{activeHistory=null;validating=false;}
    }
   function bank(key,raw){
    const schema=M.CS.validateBank;schema.call(M.CS,key,raw,activeHistory,true);options.validateBank(key,raw,schema,activeHistory);
    return true;
   }
   function image(image){
    const profileRaw=image[PROFILE],runRaw=image[RUN];
    const schema=M.CS.validateMirrors;if(typeof profileRaw==='string'&&(runRaw===null||typeof runRaw==='string')&&M.CS.mirrorCached?.(profileRaw,runRaw)){options.validateImage(image,schema,profileRaw,runRaw);return true;}
    const parse=(raw,key)=>raw===null?null:(activeHistory&&options.readOwnedCI?.(raw,key,activeHistory))||JSON.parse(raw);const p=parse(profileRaw,PROFILE),r=parse(runRaw,RUN);check(p!==null,'whole selected PROFILE required');schema.call(M.CS,p,r,activeHistory,profileRaw,runRaw);options.validateImage(image,schema,profileRaw,runRaw);
    return true;
   }
    const tx=M.NFT.create({storage,assertOwner(frame){writable();activeGuard?.(frame)},assertContext:options.assertContext,validateBank:bank,validateImage:image,validateAuxTransition:request=>M.CS.validateAuxTransition(request),validateCoreSourceTransition:request=>M.CS.validateCoreSourceTransition(request,activeHistory),validateCoreSourceTarget:request=>M.CS.validateCoreSourceTarget(request,activeHistory),validateCoreSourceImage:image=>M.CS.validateCoreSourceImage(image,activeHistory),validateBuildTransition:options.validateBuildTransition,assertBuildLock:options.assertBuildLock,validateRankTransition:rankCoins.validateTransition,validateRankBank:rankCoins.registry,readRankContext:options.context,token:options.token,onPause:pause});
    function journalClear(){return storage.getItem(M.NFT.JOURNAL_KEY)===null&&storage.getItem('danis-table.tutorial-journal.commit-marker.v6')===null;}
  function selected(c,intent){const slot=M.N.binding(c.slot);M.AX.assertHost(c.profile,slot);if(intent)check(slot.id===intent.slot?.id&&slot.generation===intent.slot?.generation,'original selected slot/generation changed');return slot;}
   const compoundProofs=new WeakMap();
   async function transact(make,intent,auxiliary=false,sourceFence,preflight,historicalRunReplay=false,ownedCI=false,turn=null){
   check(typeof make==='function','detached native projector required');const queuedSlot=preflight?M.N.binding(intent.slot):selected(options.get(),intent);options.assertIntent?.(intent);
   // Serialize this owner's valid requests, not a busy/debounce gate. Capture
   // intent ownership now; read financial/source witnesses ONLY inside locks.
   const enter=()=>{
     const execute=stageRun=>{yanmaNativeHost.attempt();writable();const c=options.get(),slot=selected(c,intent),context=options.context();check(same(slot,queuedSlot),'original queued slot/generation changed');options.assertContext(context);
    const before={[PROFILE]:c.profileRaw,[RUN]:c.runRaw,[SETTINGS]:c.settingsRaw},preview=turn?.capture(before),keys=auxiliary?[...KEYS,...M.NFT.AUX_KEYS]:KEYS;if(auxiliary)for(const key of M.NFT.AUX_KEYS)before[key]=storage.getItem(key);
    for(const key of keys)check(before[key]===null||typeof before[key]==='string','unreadable whole bank witness');check(before[PROFILE]!==null,'whole confirmed PROFILE required');if(options.validateLiveImage)check(options.validateLiveImage(c,before)===true,'whole live native image changed');else{check(same(JSON.parse(before[PROFILE]),c.profile),'whole live PROFILE changed outside its confirmed raw image');check(before[RUN]===null?c.run===null:same(JSON.parse(before[RUN]),c.run),'whole live RUN changed outside its confirmed raw image');}
    const runOwned=history=>validateWith(history,()=>{
    for(const key of keys)bank(key,before[key]);image(before);check(journalClear(),'paired native journal requires explicit recovery');
    const extraGuard=options.captureFence?.(c),seen={profile:c.profile,run:c.run,p:JSON.stringify(c.profile),r:JSON.stringify(c.run)},at=options.now();check(Number.isSafeInteger(at)&&at>=0&&at<=8640000000000000,'invalid actual native acceptance time');let phase=null;
    function guard(frame,full=true){if(frame)phase=frame;sourceFence?.();extraGuard?.(phase,full);const latest=options.get();selected(latest,intent);check(latest.profile===seen.profile&&latest.run===seen.run&&(full===false||(JSON.stringify(latest.profile)===seen.p&&JSON.stringify(latest.run)===seen.r)),'whole live candidate changed before native confirmation');options.assertContext(context);options.assertIntent?.(intent);}
    function confirm(prepared,history,stage){
         if(prepared.accepted===false){guard();return {...prepared,committed:false};}const proof=interestProofs.get(prepared),rankProof=rankWitnessPostimages.get(prepared),kartProof=kartPostimages.get(prepared),kartClockProof=kartCursorPostimages.get(prepared);interestProofs.delete(prepared);rankWitnessPostimages.delete(prepared);kartPostimages.delete(prepared);kartCursorPostimages.delete(prepared);const proposedRun=prepared.run===undefined?c.run:prepared.run;assertInterestTransition(c.run,proposedRun,proof);assertRankWitness(c.run,proposedRun,rankProof);assertKartTransition(c.run,proposedRun,kartProof);assertKartCursor(c.run,proposedRun,kartClockProof);const nextProfile=prepared.profile;check(nextProfile&&typeof nextProfile==='object','projector must supply its detached whole PROFILE');assertBankrollPreserved(c.profile,nextProfile);yanmaNativeHost.checkModel(c.profile,{profile:nextProfile});M.AX.assertPreserved(c.profile,nextProfile);
       const grant=rankCoinPostimages.get(prepared);rankCoinPostimages.delete(prepared);
       const coreDaily=!!prepared.coreSource,coreKeys=coreDaily?[...KEYS,...M.NFT.AUX_KEYS]:keys;
       let coreBefore=null;if(coreDaily){check(prepared.dailyTask?.ok===true&&Array.isArray(prepared.sourceKeys)&&Array.isArray(prepared.sources),'core daily source receipt is incomplete');coreBefore={...before};for(const key of M.NFT.AUX_KEYS)coreBefore[key]=storage.getItem(key);}
       const nextRun=grant?.plan.evidence.mode==='backfill'?prepared.run:mirror(nextProfile,prepared.run===undefined?c.run:prepared.run,at),after={...(auxiliary||coreDaily?prepared.after:{}),[PROFILE]:JSON.stringify(nextProfile),[RUN]:nextRun===null?null:JSON.stringify(nextRun),[SETTINGS]:before[SETTINGS]};
       if(coreDaily){after[M.NFT.AUX_KEYS[0]]=coreBefore[M.NFT.AUX_KEYS[0]];after[M.NFT.AUX_KEYS[1]]=prepared.after[M.NFT.AUX_KEYS[1]];}
      const rawBeforeProfile=JSON.parse(before[PROFILE]),rawAfterProfile=JSON.parse(after[PROFILE]),canonBeforeProfile=canonProfile(rawBeforeProfile),canonAfterProfile=canonProfile(rawAfterProfile),oldRank=rankBytes(rawBeforeProfile),newRank=rankPostimages.get(prepared)??oldRank;rankPostimages.delete(prepared);
       check(rankBytes(c.profile)===oldRank&&rankBytes(nextProfile)===newRank&&rankBytes(rawAfterProfile)===newRank,'only confirmed physical PLAY may advance Player Rank');
       const grantKey=rankCoins.key;
       check(same(c.profile[grantKey],rawBeforeProfile[grantKey])&&same(nextProfile[grantKey],grant?grant.plan.receipt:rawBeforeProfile[grantKey]),'only the original Rank Unlock Coin source may change its receipt');
        const compound=compoundProofs.get(prepared);compoundProofs.delete(prepared);
        if(compound)check(same(rawAfterProfile.compoundInterest,compound.state)&&same(canonBeforeProfile.expInterest,canonAfterProfile.expInterest)&&same(c.profile.expInterest,canonAfterProfile.expInterest),'original Compound Interest result or archived receipt changed');else keepCompound(canonBeforeProfile,canonAfterProfile);
          assertBankrollPreserved(rawBeforeProfile,rawAfterProfile);const rawBeforeRun=JSON.parse(before[RUN]),rawAfterRun=JSON.parse(after[RUN]);assertInterestTransition(rawBeforeRun,rawAfterRun,proof);assertRankWitness(rawBeforeRun,rawAfterRun,rankProof);assertKartTransition(rawBeforeRun,rawAfterRun,kartProof);assertKartCursor(rawBeforeRun,rawAfterRun,kartClockProof);for(const key of coreKeys)bank(key,after[key]);image(after);if(history)options.assertOwnedCI(history,nextProfile,nextRun);guard();
      if(!grant&&coreKeys.every(k=>after[k]===(coreDaily?coreBefore:before)[k]))return {...prepared,profile:copy(nextProfile),run:copy(nextRun),committed:false};
       stage?.(after[RUN],activeHistory);
            compound?.beforeWrite();if(grant){check(!auxiliary&&!coreDaily&&!compound,'Rank Unlock Coins cannot combine journal source families');tx.commitRank({context,before:{...before,[rankCoins.bank]:grant.before},after:{...after,[rankCoins.bank]:grant.plan.indexRaw},rankGrant:grant.plan.evidence});}else if(coreDaily)tx.commitCoreSource({context,before:coreBefore,after,sourceKeys:prepared.sourceKeys,sources:prepared.sources,coreSource:prepared.coreSource});else if(auxiliary)tx.commitAux({context,before,after,sourceKeys:prepared.sourceKeys,sources:prepared.sources});else tx.commit({context,before,after});try{compound?.durable();guard();options.apply({profile:nextProfile,run:nextRun,raw:after,freshReplacement:proof?.replacement===true,sourceId:prepared.id||null,summary:prepared.summary||null,summaries:prepared.summaries||[]});compound?.confirmed(after);const onCommitted=sourcePublications.get(prepared);sourcePublications.delete(prepared);onCommitted?.(Object.freeze({run:after[RUN],profile:after[PROFILE]}));}catch(error){const failure=Object.assign(new Error('Confirmed native banks could not be published. Reload before retrying: '+error.message),{reloadRequired:true,attempted:true});pause(failure);throw failure;}
     const paidRecord=nextProfile.faucetChatAuthority,paidPermit=paidRecord&&permitByNonce.get(paidRecord.nonce),paidLocal=paidPermit&&permits.get(paidPermit);if(paidLocal?.started&&paidRecord.phase==='closed'&&paidRecord.outcome==='paid')paidLocal.paid=true;
     return {...prepared,after,profile:copy(nextProfile),run:copy(nextRun),committed:true};
     }
     activeGuard=frame=>guard(frame,false);try{
      guard();const ctx={slot,at,context,before:Object.freeze({...before}),levelAtIntent:intent?.levelAtIntent??c.profile.progression.level,session:intent?.session,sequence:intent?.sequence};
      const projected=make({profile:copy(c.profile),run:copy(c.run)},ctx,!!preview);
      if(!preview||projected.accepted===false)return confirm(projected,history,stageRun);
      const prepare=postPreviewCore.get(projected);postPreviewCore.delete(projected);
      check(prepare,'instant action lacks its original detached core continuation');
      // The physical move is projected. Leave all model scopes before paint;
      // receipt/award completion and every pre-write check remain under lock.
      turn.detach();let spent=false;
      return {deferred:true,resume:async()=>{
       await preview.show(projected.run);
       check(!spent,'original instant action continuation was already consumed');spent=true;
       const reenter=stage=>{
        preview.assertCurrent();guard();
        for(const key of keys)check(storage.getItem(key)===before[key],'the original preimage changed after preview');
        const finish=history=>validateWith(history,()=>{activeGuard=frame=>guard(frame,false);
         try{guard();preview.assertCurrent();const prepared=prepare();preview.assertCurrent();return confirm(prepared,history,stage);}
         finally{activeGuard=null;}
        });
        return ownedCI&&options.withOwnedCI?options.withOwnedCI(before,finish):finish(null);
       };
       return options.withRunPreflight?options.withRunPreflight(reenter,historicalRunReplay):reenter();
      }};
     }finally{activeGuard=null;}
    });
    return ownedCI&&options.withOwnedCI?options.withOwnedCI(before,runOwned):runOwned(null);
    };
    const result=options.withRunPreflight?options.withRunPreflight(execute,historicalRunReplay):execute();
     return turn&&result?.deferred===true?result.resume():result;
   };
   const selectedMake=make,nativePermit=currentNativePermit;if(nativePermit)make=(snapshot,c)=>prepareFaucet(nativePermit,selectedMake,snapshot,c,intent);
    const job=tail.then(()=>options.withLocks(()=>{
    if(!preflight)return enter();
    // Only the trusted Survey revision-fence query may await here. The host's
    // four-lock scope must await this entire promise before releasing authority.
    writable();options.assertIntent?.(intent);sourceFence?.();const context=options.context();
    return Promise.resolve().then(preflight).then(()=>{writable();options.assertContext(context);options.assertIntent?.(intent);sourceFence?.();return enter();});
    }));setTail(job);return job;
   }

   function planRankCoins(c,tier,mode,scored=0,postimage=null){
    const before=storage.getItem(rankCoins.bank),plan=rankCoins.plan({profileRaw:c.before[PROFILE],indexRaw:before,slot:c.slot,tier,mode,id:options.token(),scored,at:mode==='promotion'?c.at:0,postimage});
    return {before,plan};
   }
   function applyRankCoins(profile,prepared,grant){
    if(!grant.plan.changed)return;
    profile[rankCoins.key]=grant.plan.receipt;profile.progression.coinsHalf+=grant.plan.half;
    rankCoinPostimages.set(prepared,grant);
   }
   // Only the main owner registers this post-load lifecycle action. There is
   // no payable generic reward command, UI gesture, timer or import callback.
   if(typeof options.registerRankBackfill==='function')options.registerRankBackfill(intent=>transact((snap,c)=>{
    const profile=canonProfile(JSON.parse(c.before[PROFILE]),true),run=canonRun(JSON.parse(c.before[RUN]),true),grant=planRankCoins(c,rankModel.read(profile).tier,'backfill');
    if(!grant.plan.changed)return {accepted:false};
    const prepared={profile,run};applyRankCoins(profile,prepared,grant);
    return prepared;
   },intent,false,undefined,undefined,false,true));

   // Main-table installation only. No public host command or secondary-page
   // path can create a rate epoch, change cadence or spend observation work.
   if(typeof options.registerCompoundInterest==='function')options.registerCompoundInterest((request,intent)=>transact((snap,c)=>{
    const admission=request.admit(c.at);if(!admission)return {accepted:false};
    const {profile,run}=snap,C=compoundModel(),state=C.read(profile),level=profile.progression.level,ms=globalThis.BOCompoundInterestPolicy.interval(level);let result;
    check(ms!==null&&!M.BO.isLabMarked(run),'Compound Interest requires actual Player Lv20 and an original RUN or no RUN');
    if(admission.kind==='activate'){
     check(state===null,'the current activation already has a whole witness');
     const entropy=()=>{const r=new Uint32Array(1);do{globalThis.crypto.getRandomValues(r);}while(!r[0]);return r[0];};
     result={state:C.init(profile,c.at,C.legacySeed(profile)??entropy()),consumedWork:0,switched:true};
    }else if(admission.kind==='upgrade'){
     check(state&&state.version<C.BRANCH_VERSION,'no plain record to upgrade');result={state:C.upgrade(state,c.at),consumedWork:0,switched:true};
    }else if(admission.kind==='shift'){
     check(state&&ms<state.anchor.ms,'no proven cadence shift');result={state:C.shift(state,c.at,ms,M.BO.readWorld(profile).area==='ocean'?'ocean':'none'),consumedWork:0,switched:true};
    }else{
     check(admission.kind==='pay'&&state,'invalid original work purpose');result=C.advance(profile,run,c.slot,c.at,admission.amount);if(result.unchanged)return {accepted:false};profile.progression=result.progression;if(globalThis.BOStats)globalThis.BOStats.recordInterest(profile,result);
     try{const KO=globalThis.BOKrillionOcean;const pct=KO&&typeof KO.reefBonusPctFor==='function'?KO.reefBonusPctFor(profile.krillionDive):0;const aw=Number(result.awardedXp)||0;if(pct>0&&aw>0){const bonus=Math.round(aw*0.01*pct);if(bonus>0){const cfg={...options.xpConfig(profile,c.at),sourceKind:'compound-interest-reef',xpSource:'compound-interest-reef',extraRewardMultiplier:1};yanmaNativeProgression.addAwardedXp(profile.progression,bonus,'compound-interest-reef:'+c.slot.id+':'+result.state.seq,cfg);}}}catch(_){}
    }
    profile.compoundInterest=result.state;
    const prepared={profile,ciResult:result};compoundProofs.set(prepared,{state:result.state,beforeWrite:request.beforeWrite,durable:request.durable,confirmed:after=>request.confirm(result,{profile:after[PROFILE],run:after[RUN],settings:after[SETTINGS]})});return prepared;
   },intent,false,request.fence,request.preflight,true,true));

  // Fixed Bankroll ledger and its owned material payment only: no generic projector or mirror changes.
  let bankrollClock=null;
  function bankrollCommand(input,intent){
   const BR=bankrollModel(),ack=options.applyBankroll;
   check(BR&&typeof ack==='function'&&typeof options.monotonic==='function'&&typeof options.validateLiveImage==='function'&&typeof options.assertIntent==='function'&&typeof options.withBuildLock==='function'&&typeof options.projectBuild==='function'&&intent,'fixed Bankroll field ACK, payment and live owner required');
   const command=BR.command(input),queuedSlot=selected(options.get(),intent),queuedContext=options.context();
   intent=Object.freeze({...intent,slot:Object.freeze(queuedSlot)});options.assertIntent(intent);
   check(!currentNativePermit,'Bankroll cannot enter a Faucet continuation');
   const job=tail.then(()=>options.withLocks(()=>options.withBuildLock(()=>{
    writable();options.assertIntent(intent);check(!publicationBarriers.size,'finish the native source publication first');
    const c=options.get(),slot=selected(c,intent),context=options.context();
    check(same(slot,queuedSlot)&&queuedContext===context,'queued Bankroll slot or context changed');options.assertContext(context);
    const before={[PROFILE]:c.profileRaw,[RUN]:c.runRaw,[SETTINGS]:c.settingsRaw};
    check(typeof before[PROFILE]==='string'&&!M.BO.isLabMarked(c.run),'Bankroll requires the whole native PROFILE');
    check(journalClear(),'paired native journal requires explicit recovery');
    for(const key of KEYS){check(storage.getItem(key)===before[key],'whole Bankroll raw witness changed');bank(key,before[key]);}image(before);
    check(options.validateLiveImage(c,before)===true,'whole live Bankroll owner image changed');
    const extraGuard=options.captureFence?.(c),seen={profile:c.profile,run:c.run},runJSON=JSON.stringify(c.run);
    let profileJSON=JSON.stringify(c.profile),phase;
    function guard(frame,full=true){if(frame)phase=frame;extraGuard?.(phase,full);const live=options.get();selected(live,intent);
     check(live.profile===seen.profile&&live.run===seen.run&&(full===false||(JSON.stringify(live.profile)===profileJSON&&JSON.stringify(live.run)===runJSON)),'whole live Bankroll owner changed');options.assertContext(context);options.assertIntent(intent);}
    const p=JSON.parse(before[PROFILE]),prior=BR.read(p),active=prior?.active;
    const identity=(a,revision)=>JSON.stringify([slot,context,revision,a.project,a.startedAt]);
    const clockId=active?identity(active,prior.revision):null,wall=options.now(),mono=options.monotonic();
    const sample=BR.observeClock(wall,mono,clockId!==null&&bankrollClock?.id===clockId?bankrollClock.sample:null);
    const at=command.kind==='start'?wall:sample.at;
    const paidBefore=Object.freeze({...before,...Object.fromEntries(M.NFT.BUILD_KEYS.map(key=>[key,storage.getItem(key)]))});
    const plan=options.projectBuild(paidBefore,context,command,at),next=plan.next;
    activeGuard=frame=>guard(frame,false);try{guard();
     if(!next.accepted){if(clockId&&next.reason==='not-due')bankrollClock={id:clockId,sample};return {...next,committed:false};}
     // Start from canonical storage, not live presentation drift. Preserve the
     // exact unchanged RUN/settings raw strings, including whitespace/null.
     const after=Object.freeze({...before,[PROFILE]:plan.after[PROFILE]});
     const expectedLive=JSON.stringify({...c.profile,bankroll:next.state});
     for(const key of KEYS)bank(key,after[key]);image(after);guard();
     if(plan.paidChange)tx.commitBuild({context,before:paidBefore,after:plan.after,command,at});else tx.commit({context,before,after});
     try{
      guard();ack({record:copy(next.state),raw:after},seen);profileJSON=expectedLive;guard();
      const live=options.get();check(options.validateLiveImage(live,after)===true,'Bankroll field ACK differs from its canonical image');
      const liveRaw={[PROFILE]:live.profileRaw,[RUN]:live.runRaw,[SETTINGS]:live.settingsRaw};
      for(const key of KEYS)check(storage.getItem(key)===after[key]&&liveRaw[key]===after[key],'Bankroll field ACK raw readback changed');
      for(const key of M.NFT.BUILD_KEYS)check(storage.getItem(key)===plan.after[key],'Bankroll payment ACK raw readback changed');
      check(journalClear(),'Bankroll journal changed after field ACK');
     }catch(error){const failure=Object.assign(Error('Confirmed Bankroll ACK uncertain: '+error.message),{attempted:true,reloadRequired:true});pause(failure);throw failure;}
     bankrollClock=next.state.active?{id:identity(next.state.active,next.state.revision),sample:{at:wall,monotonicAt:mono}}:null;
     return Object.freeze({...next,committed:true});
    }finally{activeGuard=null;}
   })));setTail(job);return job;
  }

  const authorityKey='faucetChatAuthority',permits=new WeakMap(),receipts=new WeakSet(),permitByNonce=new Map(),publicationBarriers=new Set();let currentNativePermit=null;
  function authorityDependency(){check(authorityRegistrationForHost,'matching authority schema/host bootstrap required');return authorityRegistrationForHost;}
  function authorityRecord(profile,run){return authorityDependency().read(profile,run);}
  function authorityDeferred(){const error=Object.assign(Error('Native publication/foreground is not ready for metadata.'),{code:'AUTHORITY_DEFERRED',attempted:false});throw error;}
  function authorityBefore(){const c=options.get(),before={[PROFILE]:c.profileRaw,[RUN]:c.runRaw,[SETTINGS]:c.settingsRaw};check(before[PROFILE]!==null,'confirmed whole PROFILE required');for(const key of KEYS){check(storage.getItem(key)===before[key],'whole authority raw witness changed');bank(key,before[key]);}image(before);check(journalClear(),'original journal recovery required');check(options.validateLiveImage?.(c,before)===true,'original live native image required');return {c,before};}
  function authorityInspect(){const c=options.get();check(journalClear(),'journal is unclassified');const p=JSON.parse(storage.getItem(PROFILE)),r=storage.getItem(RUN)===null?null:JSON.parse(storage.getItem(RUN));const record=authorityRecord(p,r);check(same(c.profile?.[authorityKey],p[authorityKey])&&(r===null?c.run===null:same(c.run?.[authorityKey],r[authorityKey])),'live authority readback changed');return {record,localActive:!!record&&record.phase!=='closed'&&permitByNonce.has(record.nonce)};}
  function permitData(permit,intent,cleanup=false){const p=permits.get(permit);check(p,'original host permit identity required');check(p.owner===intent.owner&&same(p.slot,intent.slot)&&(cleanup||p.epoch===intent.epoch),'original permit owner/slot/epoch changed');return p;}
  function stripAuthority(v){if(v===null)return null;const next=copy(v);delete next[authorityKey];return next;}
  function authorityOnly(command,intent){
   authorityDependency();check(typeof options.applyAuthority==='function'&&typeof options.authorityReady==='function','exact field-only original ACK adapter required');check(intent&&typeof options.assertIntent==='function','complete actual native origin required');options.assertIntent(intent);const queuedSlot=selected(options.get(),intent);
   const job=tail.then(()=>options.withLocks(()=>{if(options.authorityReady()!==true||publicationBarriers.size)authorityDeferred();writable();options.assertIntent(intent);const {c,before}=authorityBefore(),context=options.context();check(same(selected(c,intent),queuedSlot),'queued authority slot changed');options.assertContext(context);const extraGuard=options.captureFence?.(c),seen={profile:c.profile,run:c.run,p:JSON.stringify(c.profile),r:JSON.stringify(c.run)},beforeLive={p:JSON.stringify(stripAuthority(c.profile)),r:JSON.stringify(stripAuthority(c.run))};let phase=null;
    function guard(frame,full=true){if(frame)phase=frame;extraGuard?.(phase,full);const latest=options.get();selected(latest,intent);check(latest.profile===seen.profile&&latest.run===seen.run&&(full===false||(JSON.stringify(latest.profile)===seen.p&&JSON.stringify(latest.run)===seen.r)),'whole live image changed during authority confirmation');options.assertContext(context);options.assertIntent(intent);}
    const p=JSON.parse(before[PROFILE]),r=before[RUN]===null?null:JSON.parse(before[RUN]),record=authorityRecord(p,r);let proof={};
    if(!command.recoveryProof&&(command.op==='retire-chat'||command.op==='cancel-reservation')){const local=permitData(command.permit,intent,true);check(same(local.record,record),'retirement permit is stale');check(command.op==='retire-chat'?record.phase==='chat':record.phase==='reserved'&&!local.started,'producer already started; cancellation is not proven');proof={chat:record.phase==='chat',noCommit:record.phase==='reserved',recovered:local.epoch!==intent.epoch};}
    if(command.recoveryProof){const recovery=permits.get(command.recoveryProof);check(recovery?.recovery===true&&recovery.owner===intent.owner&&same(recovery.record,record),'original recovery/handoff proof required');proof={chat:record.phase==='chat',noCommit:record.phase==='reserved',recovered:true};}
    if(command.op==='begin-chat'){const view=options.authorityView?.();check(view&&view===command.view&&authorityModule.validView(view,view.contextKey),'locked game-owned visible binding changed');}const next=authorityRegistrationForHost.transition(p,r,{...command,nonce:command.nonce||options.token()},intent,proof);p[authorityKey]=next;if(r!==null)r[authorityKey]=copy(next);check(same(stripAuthority(p),stripAuthority(JSON.parse(before[PROFILE])))&&same(stripAuthority(r),stripAuthority(before[RUN]===null?null:JSON.parse(before[RUN]))),'metadata touched a non-authority field');const after={[PROFILE]:JSON.stringify(p),[RUN]:r===null?null:JSON.stringify(r),[SETTINGS]:before[SETTINGS]};for(const key of KEYS)bank(key,after[key]);image(after);
     activeGuard=frame=>guard(frame,false);try{guard();
      // Only the stopped, verified no-commit recovery uses the compact pair.
      // Live permits, paid producers and all other authority writes stay v1.
      if(command.op==='cancel-reservation'&&command.recoveryProof&&proof.recovered===true&&proof.noCommit===true&&authorityRegistrationForHost.ordinal(p)===record.ordinalBefore&&!authorityRegistrationForHost.isLocallyActive(intent.owner,record.nonce))tx.commitCompact({context,before,after});
      else tx.commit({context,before,after});
      guard();try{options.applyAuthority({record:copy(next),raw:after},seen);check(options.get().profile===seen.profile&&options.get().run===seen.run,'field ACK replaced live references');check(JSON.stringify(stripAuthority(seen.profile))===beforeLive.p&&JSON.stringify(stripAuthority(seen.run))===beforeLive.r,'field ACK rewound clocks or changed live models');seen.p=JSON.stringify(seen.profile);seen.r=JSON.stringify(seen.run);check(options.validateLiveImage(options.get(),after)===true,'original live validation failed after field ACK');guard();for(const key of KEYS)check(storage.getItem(key)===after[key],'authority final readback changed');}catch(error){const failure=Object.assign(Error('Confirmed authority ACK uncertain: '+error.message),{attempted:true,reloadRequired:true});pause(failure);throw failure;}if(next.phase==='closed')authorityRegistrationForHost.ownerActive(intent.owner,next.nonce,false);const result=Object.freeze({accepted:true,committed:true,record:copy(next)});receipts.add(result);return result;}finally{activeGuard=null;}
   }));setTail(job);return job;
  }
  function makePermit(receipt,intent){check(receipts.has(receipt),'confirmed authority receipt identity required');receipts.delete(receipt);options.assertIntent(intent);const permit=Object.freeze({}),record=copy(receipt.record);permits.set(permit,{record,owner:intent.owner,epoch:intent.epoch,slot:copy(intent.slot),started:false,finished:false,paid:false});permitByNonce.set(record.nonce,permit);if(record.phase==='chat'||record.phase==='reserved')authorityRegistrationForHost.ownerActive(intent.owner,record.nonce,true);return permit;}
  function assertPermit(permit,intent){const p=permitData(permit,intent);options.assertIntent(intent);const {record}=authorityInspect();check(same(record,p.record),'original confirmed reservation changed');return p;}
  function prepareFaucet(permit,make,snapshot,c,intent){const local=assertPermit(permit,intent);check(local.record.phase==='reserved'&&!local.started,'one source producer per confirmed reservation');authorityRegistrationForHost.paid(snapshot.profile,snapshot.run,local.record,intent);local.started=true;publicationBarriers.add(local.record.nonce);const prepared=make(snapshot,c);if(prepared.accepted!==false){authorityRegistrationForHost.markPaid(prepared.profile,local.record);}return prepared;}
  async function finishKnownNoCommit(permit,intent){const p=permitData(permit,intent,true);if(paused||tx.status().paused)return false;const state=authorityInspect().record;if(state?.phase==='closed'&&state.outcome==='paid'&&state.nonce===p.record.nonce){p.paid=true;return true;}check(state?.phase==='reserved'&&same(state,p.record)&&authorityRegistrationForHost.ordinal(options.get().profile)===state.ordinalBefore,'cannot classify the native financial outcome');check(p.finished,'original attempt must have stopped');p.started=false;publicationBarriers.delete(state.nonce);await authorityOnly({op:'cancel-reservation',expectedRevision:state.revision,nonce:state.nonce,permit},intent);authorityRegistrationForHost.ownerActive(p.owner,state.nonce,false);return false;}
  async function legacyFaucet(permit,intent,make){const p=assertPermit(permit,intent);check(p.record.path==='legacy-faucet','legacy registered path required');let result,error;try{result=await transact((snapshot,c)=>prepareFaucet(permit,make,snapshot,c,intent),intent);}catch(e){error=e;}p.finished=true;if(!paused&&!tx.status().paused)await finishKnownNoCommit(permit,intent);if(error)throw error;return result;}
  async function nativeFaucet(permit,intent,original){const p=assertPermit(permit,intent);check(p.record.path==='native-faucet'&&!currentNativePermit,'native registered invocation required');let promise;currentNativePermit=permit;try{promise=original();}finally{currentNativePermit=null;}try{await promise;}finally{p.finished=true;}const paid=await finishKnownNoCommit(permit,intent);check(!paused&&!tx.status().paused,'native settlement/publication uncertain');return {committed:paid};}
  async function recoverAuthority(intent){authorityDependency();options.assertIntent(intent);check(typeof options.applyAuthority==='function','original field ACK adapter required');let recovery;
   const job=tail.then(()=>options.withLocks(()=>{if(options.authorityReady?.()!==true||publicationBarriers.size)authorityDeferred();recovering=true;try{writable();options.assertIntent(intent);tx.recover();}finally{recovering=false;}writable();options.assertIntent(intent);const {c}=authorityBefore(),record=authorityRecord(c.profile,c.run);if(!record||record.phase==='closed')return {terminal:true,record};check(same(record.slot,intent.slot),'foreign slot/generation active authority');check(!authorityRegistrationForHost.isLocallyActive(intent.owner,record.nonce),'a same-owner live attempt has not stopped');recovery=Object.freeze({});permits.set(recovery,{recovery:true,record,owner:intent.owner});return {terminal:false,record};}));setTail(job);const checked=await job;if(checked.terminal)return checked;return authorityOnly({op:checked.record.phase==='chat'?'retire-chat':'cancel-reservation',expectedRevision:checked.record.revision,nonce:checked.record.nonce,recoveryProof:recovery},intent);
  }
  function publishDone(permit){const p=permits.get(permit);check(p?.paid,'confirmed paid publication required');publicationBarriers.delete(p.record.nonce);authorityRegistrationForHost.ownerActive(p.owner,p.record.nonce,false);return true;}

  function source(request,intent){
   check(request&&['check-in','daily-task'].includes(request.kind),'a supported original native source is required');check(intent&&typeof intent==='object','original source owner intent is required');
    return transact(({profile},c)=>{request.assertCurrent?.();const key=request.kind==='check-in'?M.NFT.AUX_KEYS[0]:M.NFT.AUX_KEYS[1],source={key,kind:request.kind,at:c.at,levelInterestPolicy:2};if(request.kind==='daily-task')source.observations=typeof request.observations==='function'?request.observations():request.observations;const parsed=M.NFT.parseSources([key],[source]),input={context:c.context,before:c.before,...parsed};if(profile.advancedStats&&own(profile.advancedStats,'visibleSeconds'))input.visibleSeconds=profile.advancedStats.visibleSeconds;const prepared={...M.CS.prepareNativeAux(input),...parsed};if(typeof request.onCommitted==='function')sourcePublications.set(prepared,()=>request.onCommitted(copy(prepared.result)));return prepared;},intent,true,request.assertCurrent);
  }
  async function createPreferencesIntent(preferences,intent){const issued=await transact((snapshot,c)=>({accepted:false,ticket:yanmaNativeHost.issuePreferences(snapshot,{...c,sourceProfileRaw:c.before[PROFILE],sourceRunRaw:c.before[RUN]},intent,preferences)}),intent);return issued.ticket;}
  async function changePreferences(ticket,intent){const attempt=yanmaNativeHost.startPreferences(ticket,intent);return transact((snapshot,c)=>{const prepared=yanmaNativeHost.projectPreferences(attempt,snapshot,{...c,sourceProfileRaw:c.before[PROFILE],sourceRunRaw:c.before[RUN]});if(prepared.accepted)yanmaNativeHost.authorizeModel(attempt,prepared);return prepared;},intent).then(result=>yanmaNativeHost.acceptPreferences(attempt,result,{profileRaw:storage.getItem(PROFILE),runRaw:storage.getItem(RUN)})).catch(error=>{if(yanmaNativeHost.reject(attempt,error)){try{pause(error)}catch(ignored){}}throw error;});}
  async function createFormIntent(target,intent){const issued=await transact((snapshot,c)=>({accepted:false,ticket:yanmaNativeHost.issueForm(snapshot,{...c,sourceProfileRaw:c.before[PROFILE],sourceRunRaw:c.before[RUN]},intent,target)}),intent);return issued.ticket;}
  async function changeForm(ticket,intent){const attempt=yanmaNativeHost.startForm(ticket,intent);return transact((snapshot,c)=>{const prepared=yanmaNativeHost.projectForm(attempt,snapshot,{...c,sourceProfileRaw:c.before[PROFILE],sourceRunRaw:c.before[RUN]},yanmaNativeProgression.spendCoinsHalf);if(prepared.accepted)yanmaNativeHost.authorizeModel(attempt,prepared);return prepared;},intent).then(result=>yanmaNativeHost.acceptForm(attempt,result,{profileRaw:storage.getItem(PROFILE),runRaw:storage.getItem(RUN)})).catch(error=>{if(yanmaNativeHost.reject(attempt,error)){try{pause(error)}catch(ignored){}}throw error;});}
   function goKart(){
    check(fixedKartCountdown,'the original table Kart countdown is not registered');const gate=fixedKartCountdown.claim();
    check(gate&&typeof gate.runRaw==='string'&&gate.intent,'the original committed countdown grid is required');
    const fence=()=>fixedKartCountdown.assertCurrent(gate);
    return transact((snapshot,c)=>{
     fence();check(c.before[RUN]===gate.runRaw&&M.BO.kartGrid(snapshot.run),'the original committed countdown grid changed');
      const at=fixedKartCountdown.gridBoundary(gate,snapshot,c);check(Number.isSafeInteger(at)&&at>=c.at,'original grid cutoff clock changed');
      originalKartGo(snapshot.run,at);fixedKartCountdown.sealGrid(gate,snapshot.run);
      const prepared={profile:snapshot.profile,run:snapshot.run};kartPostimages.set(prepared,kartRecord(snapshot.run));kartCursorPostimages.set(prepared,kartCursor(snapshot.run));sourcePublications.set(prepared,readback=>fixedKartCountdown.goCommitted(gate,readback));return prepared;
    },gate.intent,false,fence,undefined,false,true);
   }
   function checkpointKart(){
    check(fixedKartCountdown,'the original Kart stopwatch is not registered');const gate=fixedKartCountdown.claimClock();
    // A view exit can publish the already measured foreground segment while
    // hidden. It cannot supply an intent, model, date or elapsed value.
    const fence=()=>fixedKartCountdown.assertClock(gate);
    return transact(snapshot=>{
     fence();const ms=fixedKartCountdown.clockSample(gate,snapshot.run);if(ms===0)return {accepted:false};
     originalKartTime(snapshot.run,ms);
     const prepared={profile:snapshot.profile,run:snapshot.run};kartPostimages.set(prepared,kartRecord(snapshot.run));sourcePublications.set(prepared,()=>fixedKartCountdown.clockCommitted(gate));return prepared;
    },undefined,false,fence,undefined,false,true);
   }
   function core(request,intent){
   const pd=request&&(typeof request==='object'||typeof request==='function')?Object.getOwnPropertyDescriptor(request,'project'):null;
   check(typeof M.CS.prepareNativeCore==='function'&&pd&&Object.prototype.hasOwnProperty.call(pd,'value')&&typeof pd.value==='function','complete original data core source projector required');check(intent&&typeof intent==='object','original core source owner intent required');
   const owned=!!(fixedOwnedPlay&&pd.value===fixedOwnedPlay.project),kd=owned?Object.getOwnPropertyDescriptor(request,'kind'):null,fd=owned?Object.getOwnPropertyDescriptor(request,'preflight'):null;
   if(owned)check((!kd||Object.prototype.hasOwnProperty.call(kd,'value')&&(kd.value===undefined||kd.value==='balatro'))&&(!fd||Object.prototype.hasOwnProperty.call(fd,'value')&&fd.value===undefined),'owned source selectors must be fixed original data');
    const fixed=!!(fixedInterestCore&&pd.value===fixedInterestCore.project);
    const money=!!(fixedMoneyCore&&pd.value===fixedMoneyCore.project);
    const kind=owned?'balatro':request.kind===undefined?'balatro':request.kind;let yanmaFrame=null,ownedState=null;check(['balatro','survey','emerald-poker','emerald-strict-poker'].includes(kind),'unsupported original profile source');if(!owned)check(request.preflight===undefined||kind==='survey'&&typeof request.preflight==='function','only the trusted Survey fence may use preflight');
   let selection=null;const idDescriptor=owned?Object.getOwnPropertyDescriptor(request,'id'):null;if(owned)check(idDescriptor&&Object.prototype.hasOwnProperty.call(idDescriptor,'value')&&typeof idDescriptor.value==='string'&&idDescriptor.value.length>0,'fixed original action id data required');const sourceId=owned?idDescriptor.value:request.id;
   if(owned){check(kind==='balatro','owned PLAY requires the original Balatro source');for(const key of ['project','assertCurrent','onCommitted']){const d=Object.getOwnPropertyDescriptor(request,key);check(d&&Object.prototype.hasOwnProperty.call(d,'value')&&d.value===fixedOwnedPlay[key],'caller may not replace the owned source continuation');}const d=Object.getOwnPropertyDescriptor(request,'selection');check(d&&Object.prototype.hasOwnProperty.call(d,'value')&&Array.isArray(d.value),'original selection data required');selection=[];for(let i=0;i<d.value.length;i++){const entry=Object.getOwnPropertyDescriptor(d.value,String(i));check(entry&&Object.prototype.hasOwnProperty.call(entry,'value')&&typeof entry.value==='string','original selected card data required');selection.push(entry.value);}Object.freeze(selection);}
    let action=null,replace=false,fixedFence=null;
    if(money){
     check(kind==='balatro'&&request.preflight===undefined&&Object.getOwnPropertyDescriptor(request,'id')?.value===sourceId&&typeof sourceId==='string'&&sourceId.length>0,'original fixed money action data required');
     for(const key of ['assertCurrent','onCommitted'])check(Object.getOwnPropertyDescriptor(request,key)?.value===fixedMoneyCore[key],'caller may not replace a fixed money continuation');
     fixedFence=()=>fixedMoneyCore.assertCurrent(sourceId,intent);
    }
    if(fixed){
     const ad=Object.getOwnPropertyDescriptor(request,'action'),id=Object.getOwnPropertyDescriptor(request,'id');action=ad?.value;
       check(kind==='balatro'&&request.preflight===undefined&&typeof id?.value==='string'&&id.value===sourceId&&sourceId.length>0&&['start-blind','discard','cashout','leave-shop','confirm-skip','buy','buy-use','reroll','buy-voucher','open-pack','reroll-boss','open-tag-pack','choose-pack','skip-pack','use-consumable','sell-consumable','mothim-attack','confirm-sell-joker','confirm-fusion','sell-honey','confirm-retire-kart','endless','new-run','confirm-new','confirm-boss-rush','confirm-abandon-run','confirm-drink','confirm-sell','gold-buy','gold-buy-use','gold-buy-voucher','gold-open-pack','gold-reroll','food-buy'].includes(action),'original fixed action data required');
     for(const key of ['assertCurrent','onCommitted'])check(Object.getOwnPropertyDescriptor(request,key)?.value===fixedInterestCore[key],'caller may not replace a fixed core continuation');
     replace=['new-run','confirm-new','confirm-boss-rush'].includes(action);fixedFence=()=>fixedInterestCore.assertCurrent(sourceId,action,intent);
    }
    const releaseOwned=()=>{if(ownedState){ownedPlayBinding.release(yanmaFrame);if(activeOwnedPlay===ownedState)activeOwnedPlay=null;ownedState=null;}};
     const previewAction=owned?'play':fixed?action:null;
     const turn=previewAction&&typeof options.captureInstantAction==='function'?{
      capture:before=>options.captureInstantAction(before,intent,previewAction),detach:releaseOwned
     }:null;
     return transact((snapshot,c,preview)=>{
       if(owned||fixed||money)M.CS.bindRankRewards(snapshot.profile,snapshot.run);
       if(owned){fixedOwnedPlay.assertCurrent();check(!activeOwnedPlay,'owned model source reentry');ownedState={frame:null,snapshot,postludeStarted:false};activeOwnedPlay=ownedState;fixedOwnedPlay.verify();check(fixedOwnedPlay.prepare(snapshot,{...c,ownedPlayActionId:sourceId,ownedPlaySelection:selection})===undefined,'fixed preparation must remain synchronous and detached');fixedOwnedPlay.verify();fixedOwnedPlay.assertCurrent();}else if(fixedFence)fixedFence();else request.assertCurrent?.();if(fixed&&!replace&&snapshot.run?.phase==='cashout'&&(snapshot.run.payout?.bankrollInterest?.interestPct>0||bankrollModel()?.view(JSON.parse(c.before[PROFILE]),0).levels.interest>=3)){
      // Live time/level presentation may already have applied a no-authority
      // refresh. Replay only the original action from the verified raw bill.
       snapshot.run=M.CS.bindRankRewards(snapshot.profile,JSON.parse(c.before[RUN]));
     }if(kind==='balatro')yanmaFrame=yanmaNativeHost.open(snapshot,{...c,sourceProfileRaw:c.before[PROFILE],sourceRunRaw:c.before[RUN]},intent,sourceId,yanmaNativeHost.currentAttempt());
    if(owned){ownedState.frame=yanmaFrame;ownedPlayBinding.arm(yanmaFrame,selection);}
     const project=()=>{
      let open=replace;const source=replace?JSON.parse(c.before[PROFILE]):null;
      const start=open?(deck,seed,args)=>{check(open,'the original native constructor is one-use');open=false;return constructRankStart(deck,seed,args,source);}:undefined;
      try{return fixedInterestCore.project(snapshot,{...c,interestActionId:sourceId,interestAction:action,interestIntent:intent,start});}finally{open=false;}
     };
     const original=fixed&&!replace&&snapshot.run?ownedPlayBinding.ordinary(yanmaFrame,action,project):null;
      const candidate=owned?fixedOwnedPlay.project(snapshot,{...c,ownedPlayActionId:sourceId,ownedPlaySelection:selection}):original?original.candidate:fixed?project():money?fixedMoneyCore.project(snapshot,{...c,moneyId:sourceId,moneyIntent:intent}):request.project(snapshot,c);
    check(candidate&&typeof candidate==='object'&&typeof candidate.then!=='function','core projector must be a synchronous detached candidate');if(candidate.accepted===false)return candidate;
    if(owned)check(ownedState.postludeStarted,'original PLAY postlude must run before projection returns');
     const fresh=replace&&candidate.run&&candidate.run!==snapshot.run;
      const proof=owned?ownedPlayBinding.proof(yanmaFrame):original?.proof||(fresh?{replacement:true}:null);
       const beforeRun=JSON.parse(c.before[RUN]);
        assertInterestTransition(beforeRun,candidate.run,proof);
        const nextKart=kartRecord(candidate.run),kartChanged=nextKart!==kartRecord(beforeRun);
         check(!kartChanged||owned||fixed||money,'unproved Kart RUN transition');
         const kartSource=(owned||fixed||money)&&(M.BO.kartOpen(beforeRun)||M.BO.kartOpen(candidate.run)),nextKartCursor=kartSource?kartCursor(candidate.run):undefined;
       if(fresh)assertRankStart(candidate,JSON.parse(c.before[PROFILE]),action);
       else check(!rankStartWitness?.(candidate.run),'rank starting rewards are not a continuation');
       const nextWitness=rankWitness(candidate.run),rankChanged=nextWitness!==rankWitness(beforeRun);
      check(!rankChanged||owned||fixed&&rankWitnessActions.has(action),'unproved native rank shop or bill transition');
     if(yanmaFrame)yanmaNativeHost.reduce(yanmaFrame,candidate);
       let advancedRank,promotedTier,rank9Scored=0;
      if(owned){
        // reduce authenticated the native frame's whole RUN/PROFILE before and
        // after the exact one-use physical action. Do not look at stored results.
        check(yanmaFrame.state==='prepared'&&rankModel&&rankBytes(candidate.profile)===rankBytes(yanmaFrame.beforeProfile),'confirmed scoring-card source changed');
        const prior=rankModel.read(candidate.profile);
        if(yanmaFrame.triggers.length&&prior.tier<rankModel.tiers.length){
         const physicalCards=new Set();for(const t of yanmaFrame.triggers)physicalCards.add(t.cardId);
         let counted=physicalCards.size;
         let rankFx=null;try{const st=bankrollModel()?.SkillTree;rankFx=st&&typeof st.fxFor==='function'?st.fxFor(candidate.profile.bankrollSkillTree):null;}catch(_){rankFx=null;}
         const petFx=petAbilityFx(candidate.profile);
         if(petFx&&(petFx.rankFaceBonus>0||petFx.rankAceBonus>0||petFx.rankBossBonus>0)){
          rankFx=rankFx?{...rankFx}:{};
          if(petFx.rankFaceBonus>0)rankFx.rankFaceBonus=(Number(rankFx.rankFaceBonus)||0)+petFx.rankFaceBonus;
          if(petFx.rankAceBonus>0)rankFx.rankAceBonus=(Number(rankFx.rankAceBonus)||0)+petFx.rankAceBonus;
          if(petFx.rankBossBonus>0)rankFx.rankBossBonus=(Number(rankFx.rankBossBonus)||0)+petFx.rankBossBonus;
         }
         if(rankFx){
          if(rankFx.rankRetrigger>0)counted=yanmaFrame.triggers.length;
          const pct=Number(rankFx.rankPct)||0;
          if(pct>0)counted=Math.floor(counted*(1+pct/100)+1e-9);
          if(rankFx.rankFaceBonus>0&&yanmaFrame.triggers.some(t=>t.rank>=11&&t.rank<=13))counted+=rankFx.rankFaceBonus;
          if(rankFx.rankBossBonus>0&&candidate.run.blindIndex===2)counted+=rankFx.rankBossBonus;
          if(rankFx.rankAceBonus>0&&yanmaFrame.triggers.some(t=>t.rank===14))counted+=rankFx.rankAceBonus;
          if(rankFx.rankFlatBonus>0)counted+=rankFx.rankFlatBonus;
         }
         counted=Math.max(0,Math.floor(counted));
         const next=rankModel.advance(candidate.profile,counted,{maxScored:Math.max(7,Math.min(10000,Math.max(yanmaFrame.triggers.length*2+64,counted+7)))});
           candidate.profile.playerRank=next;advancedRank=rankBytes(candidate.profile);if(next.tier>prior.tier)promotedTier=next.tier;
           if(prior.tier===rankCoins.tier-1&&next.tier===rankCoins.tier)rank9Scored=physicalCards.size;
          if(prior.tier<10&&next.tier>=10&&candidate.profile.nativeTutorial?.runId!==candidate.run._uiId)ownedPlayBinding.rankHandOnPromotion(yanmaFrame);
        }
      }
     check(candidate.finalizeRewards===undefined||kind==='emerald-poker'&&typeof candidate.finalizeRewards==='function','only Poker may finalize its detached PXP contract');
     const before={...c.before};for(const key of M.NFT.AUX_KEYS)before[key]=storage.getItem(key);
      if(activeHistory)options.assertOwnedCI(activeHistory,candidate.profile,candidate.run);
      const configuration=options.xpConfig(candidate.profile,c.at,'achievement');
      // Only a proved native action may settle the same, actually played
      // round. A skip, abandonment, import or pre-first-hand loss cannot pay.
      const afterRun=candidate.run,closure=!!(owned||original?.roundAction)&&beforeRun?.phase==='play'&&afterRun===snapshot.run&&afterRun&&
       (afterRun.phase==='cashout'||afterRun.phase==='lost')&&afterRun.abandoned!==true&&Number.isSafeInteger(afterRun.round)&&afterRun.round>0&&afterRun.round===beforeRun.round&&
       typeof afterRun._uiId==='string'&&afterRun._uiId.length>0&&(!beforeRun._uiId||afterRun._uiId===beforeRun._uiId)&&Number.isSafeInteger(afterRun.roundHands)&&afterRun.roundHands>0&&
       afterRun.roundHands===(beforeRun.roundHands||0)+(owned?1:0)&&candidate.profile.nativeTutorial?.runId!==afterRun._uiId;
      function finish(){
       if(owned)fixedOwnedPlay.verify();
       let roundSummary;
       if(closure&&rankModel.read(candidate.profile).tier>=3){
        const receipt='rank-round:'+afterRun._uiId+':'+afterRun.round;
        if(!hasProgReceipt(candidate.profile.progression,receipt)){
         const cfg={...options.xpConfig(candidate.profile,c.at,'rank-round'),sourceKind:'rank-round',xpSource:'rank-round',extraRewardMultiplier:1};
         roundSummary=yanmaNativeProgression.addAwardedXp(candidate.profile.progression,10,receipt,cfg);
         check(!roundSummary.duplicate&&roundSummary.awardedXp===10,'rank round XP must be exactly +10');
        }
       }
       if(yanmaFrame)yanmaNativeHost.authorizeModel(yanmaFrame,candidate);
        const prepared=M.CS.prepareNativeCore({context:c.context,before,candidate:{profile:candidate.profile,run:candidate.run},source:{kind,id:sourceId,at:c.at},configuration,...(owned&&promotedTier!==undefined?{deferDailyTasks:true}:{})},candidate.finalizeRewards,activeHistory);
        if(rank9Scored)applyRankCoins(prepared.profile,prepared,planRankCoins(c,rankCoins.tier,'promotion',rank9Scored,prepared.profile));
       if(advancedRank!==undefined)rankPostimages.set(prepared,advancedRank);
         if(rankChanged)rankWitnessPostimages.set(prepared,nextWitness);
         if(kartChanged)kartPostimages.set(prepared,nextKart);
         if(kartSource)kartCursorPostimages.set(prepared,nextKartCursor);
       check(candidate.summaries===undefined||Array.isArray(candidate.summaries),'invalid original core source summaries');prepared.summaries=[...(candidate.summaries||[]),...(roundSummary?[roundSummary]:[]),...prepared.summaries];
        if(proof)interestProofs.set(prepared,proof);if(owned)sourcePublications.set(prepared,readback=>fixedOwnedPlay.onCommitted(promotedTier,readback));else if(fixed)sourcePublications.set(prepared,readback=>fixedInterestCore.onCommitted(sourceId,readback));else if(money)sourcePublications.set(prepared,readback=>fixedMoneyCore.onCommitted(sourceId,readback));else if(typeof request.onCommitted==='function')sourcePublications.set(prepared,()=>request.onCommitted());return prepared;
     }
     if(!preview)return finish();
     check(owned||fixed,'detached instant preview requires an original model');postPreviewCore.set(candidate,finish);return candidate;
     },intent,false,owned?fixedOwnedPlay.assertCurrent:fixedFence??request.assertCurrent,owned||fixed?undefined:request.preflight,fixed&&(action==='buy'||action==='start-blind'||action==='discard'),kind==='balatro',turn).then(result=>{const receipt=yanmaNativeHost.accept(yanmaFrame,result,{profileRaw:storage.getItem(PROFILE),runRaw:storage.getItem(RUN)});if(receipt)result.yanmaAnorithReceipt=receipt;return result;}).catch(error=>{if(yanmaNativeHost.reject(yanmaFrame,error)){try{pause(error)}catch(ignored){}}throw error;}).finally(releaseOwned);
  }
  function nativeReward(make,intent){let witnesses=null;return transact(({profile,run},c)=>{const prepared=make(profile,c);if(prepared.summary&&!prepared.summary.duplicate&&!own(profile,'achievementXp')){witnesses=Object.fromEntries(M.NFT.AUX_KEYS.map(key=>[key,storage.getItem(key)]));for(const key of M.NFT.AUX_KEYS)bank(key,witnesses[key]);const streak=witnesses[M.NFT.AUX_KEYS[0]]===null?null:JSON.parse(witnesses[M.NFT.AUX_KEYS[0]]),tasks=witnesses[M.NFT.AUX_KEYS[1]]===null?null:JSON.parse(witnesses[M.NFT.AUX_KEYS[1]]);prepared.profile=M.AX.prepareBaseline(profile,prepared.profile,{...c,beforeRun:run,beforeSources:{streakHalf:streak?.medalsHalf||0,tasksHalf:tasks?.earnedMedalsHalf||0}}).profile;}return prepared;},intent,false,()=>{if(witnesses)for(const key of M.NFT.AUX_KEYS)check(storage.getItem(key)===witnesses[key],'canonical daily eligibility changed before native baseline confirmation');},undefined,false,true);}
   function button(intent){return nativeReward((profile,c)=>{
    const prepared=M.N.prepareButton(profile,c,options.xpConfig(profile,c.at,'native-button'));
    // A fixed APP confirmation may follow its own original XP pair, never
    // any intervening writer. This is a readback witness, not an XP source.
    const witness=options.captureKartReplacementButton?.(intent,c.before);
    if(witness)sourcePublications.set(prepared,witness);
    return prepared;
   },intent);}
  function dart(request,intent){return nativeReward((profile,c)=>M.N.prepareDart(profile,request,c,options.xpConfig(profile,c.at,'physical-dart')),intent);}
  // A display-only witness, including native lock wait and async release. The
  // original lock route/writable guard and its internal recovering scope stay put.
  async function recover(){
   pendingRecovery++;
   try{return await options.withLocks(()=>{recovering=true;try{writable();return tx.recover()}finally{recovering=false}});}
   finally{pendingRecovery--;}
  }
   const api=Object.freeze({authorityVersion:2,createPreferencesIntent,changePreferences,createFormIntent:createFormIntent,changeForm:changeForm,button,dart,core,source,bankrollCommand,goKart,checkpointKart,transact:(make,intent)=>transact(make,intent),recover,viewBusy:()=>paused||pending>0||pendingRecovery>0||publicationBarriers.size>0||tx.status().paused===true,status:()=>({paused:paused||tx.status().paused,reason:reason||tx.status().reason})});if(authorityRegistrationForHost)authorityRegistrationForHost.register(api,Object.freeze({metadata:authorityOnly,permit:makePermit,assertPermit,inspect:authorityInspect,legacy:legacyFaucet,native:nativeFaucet,recover:recoverAuthority,completePublication:publishDone,publicationFailed:error=>pause(Object.assign(error,{attempted:true,reloadRequired:true})),locksAvailable:()=>typeof globalThis.navigator?.locks?.request==='function'&&typeof options.applyAuthority==='function'&&typeof options.authorityReady==='function'}));return api;
 }
 return Object.freeze({create,mirror,PLAYER_XP_CONFIG});
});

})();
