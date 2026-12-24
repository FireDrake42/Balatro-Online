/* Manual, local-first cloud saves. Public Supabase key only; no startup requests. */
(function(root,factory){'use strict';const node=typeof module==='object'&&module.exports;const api=factory(root,node?{BO:require('./engine'),get VO(){return require('./view-options-r172')},get FP(){return require('./feature-power-r168')},get IS(){return require('./interest-settings')},BT:require('./battery'),BD:require('./battery-display'),PM:require('./passive-money'),EP:require('./emerald-progress'),EF:require('./emerald-friendship'),BJ:require('./emerald-blackjack'),CG:require('./emerald-chill-games'),PK:require('./emerald-poker-profile'),EW:require('./emerald-workshop'),FZ:require('./frenzy'),RW:require('./run-wallet'),get PI(){return require('./player-identity')},get TC(){return require('./text-customization')},get DN(){return require('./darts-native')},get FD(){return require('./food-effects')},MP:require('./moving-panels-r168'),CI:require('./custom-images'),PG:require('./progression'),PX:require('./passive-xp'),PT:require('./potions'),EI:require('./exp-interest'),SU:require('./surveys-ui-r172'),SR:require('./survey-runner'),DS:require('./daily-streak'),DT:require('./daily-tasks'),SM:require('./stock-market'),ST:require('./stats'),get TN(){return require('./tutorial-native-model')},get NS(){return require('./native-quiet-story')},get NSP(){return require('./native-speech')},get AX(){return require('./achievement-xp')},get NFT(){return require('./native-feature-transaction')},get NH(){return require('./native-profile-host-r172')},get KO(){return require('./krillion-ocean')},get SS(){return require('./save-slots-r172')}}:{BO:root.BO,VO:root.BOViewOptions,FP:root.BOFeaturePower,IS:root.BOInterestSettings,BT:root.BOBattery,BD:root.BOBatteryDisplay,PM:root.BOPassiveMoney,EP:root.BOEmeraldProgress,EF:root.BOEmeraldFriendship,BJ:root.BOEmeraldBlackjack,CG:root.BOEmeraldChillGames,PK:root.BOEmeraldPokerProfile,EW:root.BOEmeraldWorkshop,FZ:root.BOFrenzy,RW:root.BORunWallet,PI:root.BOPlayerIdentity,TC:root.BOTextCustomization,DN:root.BODartsNative,get KO(){return root.BOKrillionOcean},FD:root.BOFoods,MP:root.BOMovingPanels,CI:root.BOCustomImages,PG:root.BOProgress,PX:root.BOPassiveXP,PT:root.BOPotions,EI:root.BOExpInterest,SU:root.BOSurveysUI,SR:root.BOSurveyRunner,DS:root.BODailyStreak,DT:root.BODailyTasks,SM:root.BOStockMarket,ST:root.BOStats,TN:root.BOTutorialNativeModel,NS:root.BONativeQuietStory,get NSP(){return root.BONativeSpeech},get AX(){return root.BOAchievementXP},get NFT(){return root.BONativeFeatureTransaction},get NH(){return root.BONativeProfileHost},get SS(){return root.BOSaveSlots}});if(node)module.exports=api;else root.BOCloudSave=api;})(typeof window!=='undefined'?window:null,function(root,M){'use strict';
 const URL_BASE='https://hordwagrvwwwtvzfpmwz.supabase.co',PUBLIC_KEY='sb_publishable_5yZND_Ussr0M1CFIVOBngg_Ge-hjfDF',REDIRECT_URL='https://balatro-online.vercel.app/';
 const PROFILE='danis-table.profile.v1',RUN='danis-table.run.v1',SETTINGS='danis-table.settings.v1',STREAK='danis-table.daily-streak.v1',TASKS='danis-table.daily-tasks.v1';
 const KEYS=Object.freeze([PROFILE,RUN,SETTINGS,STREAK,TASKS]),SESSION_PREFIX='danis-table.survey-session.',SESSION_KEY='danis-table.cloud-auth.v1',BACKUP_KEY='danis-table.cloud-local-backup.v1',JOURNAL_KEY='danis-table.cloud-restore-journal.v1',RESET_KEY='danis-table.survey-reset.v1',MAX_BYTES=4*1024*1024;
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),record=o=>!!o&&typeof o==='object'&&!Array.isArray(o),copy=o=>JSON.parse(JSON.stringify(o)),count=n=>Number.isSafeInteger(n)&&n>=0,amount=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0,uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s),sessionKey=k=>typeof k==='string'&&k.startsWith(SESSION_PREFIX)&&/^[a-zA-Z0-9_-]{1,128}$/.test(k.slice(SESSION_PREFIX.length));
 function check(ok,message){if(!ok)throw new Error(message)}
 function fields(value,allowed,label){check(record(value)&&Object.keys(value).every(k=>allowed.includes(k)),'Unsupported '+label+' fields. Use a matching game version.');}
 function version(value,versions,label){check(record(value)&&versions.includes(value.version),'Unsupported or malformed '+label+' version.');}
 // One optional PROFILE-only record. A missing record is a read-only Beginner 0;
 // neither old Player Levels, old played-card totals nor RUN mirrors seed it.
 const playerRank=(()=>{
  const tiers=Object.freeze([
    ['beginner','Beginner',263],['novice','Novice',331],
    ['average','Average',420],['skilled','Skilled',543],
    ['pro','Pro',709],['veteran','Veteran',945],
    ['good-pro','Good Pro',1270],['expert','Expert',1740],
    ['excellent','Excellent',2415],['outstanding','Radiant',3405],
    ['incredible','Prismatic',4865],['phenomenal','Royal Tide',7055],
    ['magnificent','Invincible',10380],['legendary','Legendary',15450],
    ['the-greatest','The Greatest',19000],['the-best','THE BEST',23330],
    ['the-very-best','THE VERY BEST',55335],['the-balatrolord','THE BALATROLORD',69300],['the-ultimate','The Ultimate',86870],
    ['the-creator','THE CREATOR OF THE GAME',null]
   ].map(([id,name,required])=>Object.freeze({id,name,required,key:'uiC.ranks.'+id})));
  const start=Object.freeze({version:1,tier:1,cards:0});
  function read(profile){
   if(!own(profile,'playerRank'))return start;
   const state=profile.playerRank;
   fields(state,['version','tier','cards'],'Player Rank');
   check(Object.keys(state).length===3&&own(state,'version')&&own(state,'tier')&&own(state,'cards')&&state.version===1&&count(state.tier)&&state.tier>=1&&state.tier<=tiers.length&&count(state.cards)&&!Object.is(state.cards,-0),'Invalid Player Rank record.');
   const required=tiers[state.tier-1].required;
   check(required===null?state.cards===0:state.cards<required,'Invalid Player Rank scoring-card progress.');return state;
  }
  function advance(profile,scored,options){
   const before=read(profile);
   // The native host still derives this count from its authenticated trigger
   // witness; Dolphin can make a seventh distinct physical scorer possible.
   // v19-66 Rank Farming may count scoring retriggers again, so the trusted
   // native host can pass an explicit bounded maxScored; plain callers keep
   // the historical seven-card contract (including the fp-25 negative).
   const max=options&&Number.isSafeInteger(options.maxScored)?options.maxScored:7;
   check(count(scored)&&count(max)&&max>=7&&max<=10000&&scored<=max,'Player Rank requires the unique scoring-card count of one physical hand.');
   if(!scored||before.tier===tiers.length)return before;
   let tier=before.tier,cards=before.cards+scored;
   while(tier<tiers.length&&cards>=tiers[tier-1].required){cards-=tiers[tier-1].required;tier++;}
   return Object.freeze({version:1,tier,cards:tier===tiers.length?0:cards});
  }
  return Object.freeze({tiers,read,advance});
  })();
  // The portable receipt lives in PROFILE; the origin-local registry does not
  // travel with slot archives or replaceable snapshots. It is an exact bank in
  // the same native transaction as the wallet credit, never a post-save flag.
  const rankCoins=(()=>{
   const bank='danis-table.rank-coin-grants.v1',key='rankCoinGrant',half=150,tier=9,limit=128*1024;
   const idOK=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s),hashOK=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
    const sources=['native-promotion','eligible-backfill','unidentified-restore'];
    const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const ordered=v=>Array.isArray(v)?v.map(ordered):record(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])])):v;
   function exact(value,names,label){fields(value,names,label);check(Object.keys(value).length===names.length,'Incomplete '+label+'.');}
   function marker(p){
    if(!own(p,key))return null;
    const r=p[key],pending=record(r)&&!own(r,'id');exact(r,pending?['version','legacy']:['version','id','source','legacy'],'Rank Unlock Coin receipt');
    check(r.version===1&&hashOK(r.legacy)&&(pending||idOK(r.id)&&sources.includes(r.source)),'Invalid Rank Unlock Coin receipt.');return r;
   }
   const receipt=p=>{const r=marker(p);return r&&own(r,'id')?r:null;};
   function registry(raw){
    if(raw===null)return {version:1,grants:[]};
    check(typeof raw==='string'&&raw.length<=limit,'Rank Unlock Coin registry exceeds its size limit.');
    const index=json(raw,'Rank Unlock Coin registry');exact(index,['version','grants'],'Rank Unlock Coin registry');
    check(index.version===1&&Array.isArray(index.grants)&&index.grants.length>0&&JSON.stringify(index)===raw,'Invalid Rank Unlock Coin registry.');
     const ids=new Set(),used=new Set();for(const row of index.grants){
      exact(row,['receipt','anchors'],'Rank Unlock Coin registry row');const r=receipt({[key]:row.receipt}),a=row.anchors;
      check(r&&!ids.has(r.id)&&Array.isArray(a)&&a.every((s,i)=>typeof s==='string'&&/^(?:slot:[1-3]:[A-Za-z0-9_-]{1,160}|xp:[1-3]:[A-Za-z0-9_-]{1,160}|wallet:[A-Za-z0-9_-]{1,160}|image:[0-9a-f]{64})$/.test(s)&&(!i||a[i-1]<s)&&!used.has(s)),'Invalid Rank Unlock Coin registry lineage.');ids.add(r.id);for(const anchor of a)used.add(anchor);
     }
     check(index.grants.every(row=>used.has('image:'+row.receipt.legacy)),'Rank Unlock Coin receipt has no recorded legacy lineage.');
    return index;
   }
   function legacyImage(p){
    // Hash the actual historical image, ignoring optional receipt/admin host
    // data and the live visible clock. Never identify by nickname or balance.
    const data={...p};delete data[key];
    if(data.achievementXp){data.achievementXp={...data.achievementXp};delete data.achievementXp.host;}
    if(data.advancedStats){data.advancedStats={...data.advancedStats};delete data.advancedStats.visibleSeconds;}
    return requireModel('NFT','digest').digest(JSON.stringify(data));
   }
    function strongAnchors(p){
     const a=[],o=p.achievementXp?.origin,g=p.economy?.generation;
     if(o&&[1,2,3].includes(o.slot)&&idOK(o.generation))a.push('xp:'+o.slot+':'+o.generation);
     if(idOK(g))a.push('wallet:'+g);
     return a;
    }
    function slotAnchor(slot){check([1,2,3].includes(slot?.id)&&idOK(slot.generation),'Rank Unlock Coins need the exact selected generation.');return 'slot:'+slot.id+':'+slot.generation;}
   function known(index,keys){for(const k of keys){const row=index.grants.find(r=>r.anchors.includes(k));if(row)return row.receipt;}return null;}
   function capacity(n){check(count(n)&&n<=Number.MAX_SAFE_INTEGER-half,'Rank Unlock Coin balance is at its safe limit.');}
    function plan({profileRaw,indexRaw,slot,tier:nextTier,mode,id,scored=0,at=0,postimage=null}){
    check(mode==='backfill'||mode==='promotion','Unsupported Rank Unlock Coin source.');
    const p=json(profileRaw,'Rank Unlock Coin PROFILE'),rank=playerRank.read(p),m=marker(p),index=registry(indexRaw),eligible=rank.tier>=tier;
     check(idOK(id)&&slot&&count(nextTier)&&count(at)&&(mode==='backfill'?at===0&&scored===0&&rank.tier===nextTier:at>0&&rank.tier===tier-1&&nextTier===tier&&playerRank.advance(p,scored).tier===tier),'Rank Unlock Coins need the original eligible source.');
     const selected=slotAnchor(slot),proven=[...strongAnchors(p),...mode==='promotion'&&postimage?strongAnchors(postimage):[]],payable=eligible||mode==='promotion';
     const legacy=m?.legacy??(payable?legacyImage(p):null),images=legacy?['image:'+legacy]:[];
     let earned=receipt(p)||known(index,[...images,...proven,selected]),delta=0;
     if(!earned&&payable){capacity(p.progression.coinsHalf);delta=half;earned={version:1,id,source:mode==='promotion'?'native-promotion':m?'unidentified-restore':'eligible-backfill',legacy};}
    if(!earned)return {changed:false,half:0,receipt:null,indexRaw};
    const row=index.grants.find(r=>r.receipt.id===earned.id);
    check(!row||equal(row.receipt,earned),'Rank Unlock Coin receipt identity conflicts with the local registry.');
    check(!delta||!row,'Rank Unlock Coin receipt identity was already used.');
     // Portable imports never overwrite another receipt's original slot or
     // stronger aliases. If two disconnected origins already paid for the
     // same legacy image, retain both immutable receipts without any recredit.
     const used=new Set(index.grants.filter(g=>g!==row).flatMap(g=>g.anchors));
     const all=[...new Set([...(row?.anchors||[]),...proven,selected,'image:'+earned.legacy,...images])].filter(anchor=>!used.has(anchor)).sort();
    if(!row)index.grants.push({receipt:earned,anchors:all});else row.anchors=all;
    const next=JSON.stringify(index);check(next.length<=limit,'Rank Unlock Coin registry is full; its existing receipts were kept.');
     return {changed:delta>0||!equal(m,earned)||indexRaw!==next,half:delta,receipt:earned,indexRaw:next,evidence:{mode,id,scored,at}};
   }
   function restored(raw,previous,indexRaw,slot){
    const p=json(raw,'restored Rank PROFILE'),m=marker(p),eligible=playerRank.read(p).tier>=tier,index=registry(indexRaw);
    if(receipt(p))return raw;
     const legacy=m?.legacy??legacyImage(p),linked=known(index,['image:'+legacy,...strongAnchors(p)]);
     const earned=linked||(previous===null?null:receipt(json(previous,'current Rank PROFILE')))||(slot?known(index,[slotAnchor(slot)]):null);
     if(!earned&&!eligible&&!m)return raw;
    const next=earned??{version:1,legacy};if(equal(next,m))return raw;
    // Only the optional receipt changes. The banked coins are the incoming
    // image's value, not the current wallet or a recomputed rank payout.
    p[key]=next;return JSON.stringify(p);
   }
   function slimRankProfile(p){
    const out=copy(p),cfg={level25Cost:27500,exponentialBase:100000,exponentialFactor:1.15,costOverrides:{35:25000,36:27500,37:30000,38:33000,39:36000,40:45000,41:50000,42:55000,43:60000,44:65000,45:70000,46:80000,47:90000,48:95000,49:100000},levelInterestPolicy:2};
    try{if(out.progression)out.progression=M.PG.normalize(out.progression,cfg);}catch(_){}
    try{if(out.passiveXp)out.passiveXp=M.PX.normalize(out.passiveXp);}catch(_){}
    try{if(out.advancedStats)out.advancedStats=M.ST.normalize(out.advancedStats);}catch(_){}
    try{if(out.expInterest)out.expInterest=M.EI.normalize(out.expInterest);}catch(_){}
    try{const CR=typeof module==='object'&&module.exports?require('./compound-interest-receipt-v1'):root.BOCompoundInterestReceipt;if(out.compoundInterest&&CR&&typeof CR.normalize==='function')out.compoundInterest=CR.normalize(out.compoundInterest);}catch(_){}
    return out;
   }
   function validateTransition({context,before,after,rankGrant}){
     exact(rankGrant,['mode','id','scored','at'],'Rank Unlock Coin source');
    const a=json(before[PROFILE],'Rank Unlock Coin before PROFILE'),b=json(after[PROFILE],'Rank Unlock Coin after PROFILE'),slot=nativeAuxSlot(context);
     const expected=plan({profileRaw:before[PROFILE],indexRaw:before[bank],slot,tier:playerRank.read(b).tier,postimage:b,...rankGrant});
    check(expected.changed&&equal(receipt(b),expected.receipt)&&after[bank]===expected.indexRaw,'Rank Unlock Coin receipt or registry does not match the confirmed source.');
    check(b.progression.coinsHalf===a.progression.coinsHalf+expected.half,'Incorrect Rank Unlock Coin delta.');
    check(after[SETTINGS]===before[SETTINGS]&&(before[RUN]===null)===(after[RUN]===null),'Rank Unlock Coins cannot replace RUN or settings.');
    const r0=before[RUN]===null?null:json(before[RUN],'Rank Unlock Coin before RUN'),r1=after[RUN]===null?null:json(after[RUN],'Rank Unlock Coin after RUN');
    if(expected.half&&r1&&r1._potionProfile)check(r1._potionProfile.progression?.coinsHalf===b.progression.coinsHalf,'The Rank Unlock Coin native RUN mirror is incomplete.');
    if(rankGrant.mode==='backfill'){
     a[key]=expected.receipt;a.progression.coinsHalf=b.progression.coinsHalf;
     check(equal(slimRankProfile(a),slimRankProfile(b)),'Rank Unlock Coin backfill changed unrelated PROFILE data.');
     if(r0&&expected.half&&r0._potionProfile)r0._potionProfile.progression.coinsHalf=b.progression.coinsHalf;
     const sr0=r0?copy(r0):null,sr1=r1?copy(r1):null;if(sr0)delete sr0._potionProfile;if(sr1)delete sr1._potionProfile;
     check(equal(sr0,sr1),'Rank Unlock Coin backfill changed unrelated RUN data.');
     }else{
      check(equal(b.playerRank,playerRank.advance(a,rankGrant.scored))&&r0?.phase==='play'&&r1&&r1._uiId&&(!r0._uiId||r0._uiId===r1._uiId)&&r0.round===r1.round&&r1.stats.handsPlayed===r0.stats.handsPlayed+1,'Rank Unlock Coins need one original physical scoring promotion.');
      // PLAY can legitimately roll the Faucet day and qualify an Ante 3 run,
      // but never pays a Faucet claim. Reuse that exact native event model.
      const PG=requireModel('PG','faucetFromRunEvents'),cursor=PG.cursorValue?PG.cursorValue(a.progression,r1._uiId):(a.progression.cursors?.[r1._uiId]||0);
      const faucet=PG.faucetFromRunEvents(a.progression.faucet,r1._uiId,cursor,r1.progressEvents,rankGrant.at);
      check(equal(ordered(faucet),ordered(b.progression.faucet)),'The Rank Unlock Coin grant must not change Faucet carry or accounting beyond the original PLAY.');
     }
   }
   return Object.freeze({bank,key,tier,marker,receipt,registry,restored,plan,validateTransition});
  })();
   function rankRoundTier(profile,run){
   const guideId=profile.nativeTutorial?.runId,tier=guideId&&guideId===run._uiId?0:playerRank.read(profile).tier;
   check(!own(run,'rankRoundBudget')||tier>=10,'Rank round allotment requires its whole PROFILE.');
   return tier;
  }
  function bindRankRewards(profile,run,refreshLimits){
   if(run)requireModel('BO','setRankRewardSource').setRankRewardSource(run,rankRoundTier(profile,run),refreshLimits);
   return run;
  }
  function requireModel(name,method='normalize'){check(typeof M[name]?.[method]==='function','Save validation module unavailable: '+name+'.');return M[name];}
 function safeTree(value,depth=0){check(depth<=48,'Save is nested too deeply.');if(typeof value==='number')check(Number.isFinite(value),'Save contains a non-finite number.');if(value&&typeof value==='object')for(const key of Object.keys(value)){check(!['__proto__','constructor','prototype'].includes(key)&&!/^(?:password|access_token|refresh_token|token|auth|authorization|apikey|api_key|secret|secrets|lease|writer|resetToken|writerToken)$/i.test(key),'Save contains private or unsupported fields.');safeTree(value[key],depth+1);}}
 function json(raw,label,known){check(typeof raw==='string'&&raw.length<=MAX_BYTES,'Invalid '+label+' bytes.');let value;try{value=known===undefined?JSON.parse(raw):known}catch(_){throw new Error('Invalid JSON in '+label+'.')}check(record(value),'Invalid '+label+' object.');safeTree(value);return value;}
 // Only the table's synchronous, locked native host enters this scope. Cache
 // decoded historical JSON, never an acceptance verdict or live SAVE image.
 const storedJSON=(()=>{try{return root&&!("boStoredJSONr167" in root)?boStoredJSONr167:null}catch(_){return null}})();
 const historicalReplay=storedJSON?.historicalReplayCompatible,replayKeys=Object.keys,replayFreeze=Object.freeze,nativeHistoryReader=root?.BOCompoundProof?.readOwnedBank;
 let historicalRunScope=null;
 function withNativeHistoricalRunReplay(execute){
  check(historicalRunScope===null&&typeof execute==='function','Invalid historical RUN replay scope.');
  if(!historicalReplay?.())return execute();
  historicalRunScope={first:null,second:null};
  try{const result=execute();check(!result||typeof result.then!=='function','Historical RUN replay scope must be synchronous.');return result;}
  finally{historicalRunScope=null;}
 }
 function freezeReplayJSON(value){
  if(value&&typeof value==='object'){const keys=replayKeys(value);for(let i=0;i<keys.length;i++)freezeReplayJSON(value[keys[i]]);replayFreeze(value);}
  return value;
 }
 function historicalRunProjection(run){
  const scope=historicalRunScope;
  // The proof has walked the input. If it still has a potion mirror, preserve
  // the old clone/remove/re-encode projection rather than infer an equivalent.
  if(!scope||!historicalReplay()||!record(run)||Object.hasOwn(run,'_potionProfile'))return undefined;
  const raw=JSON.stringify(run);
  if(typeof raw!=='string'||raw.length>MAX_BYTES||historicalRunScope!==scope||!historicalReplay())return undefined;
  const entry=scope.first?.raw===raw?scope.first:scope.second?.raw===raw?scope.second:null;
  const value=entry?entry.value:JSON.parse(raw);
  if(!record(value)||Object.hasOwn(value,'_potionProfile'))return undefined;
  json(raw,RUN,value); // Includes the same safe-tree/depth/key checks on every use.
  if(!entry)freezeReplayJSON(value);
  validateRun(value);
  if(!entry){if(scope.first===null)scope.first={raw,value};else if(scope.second===null)scope.second={raw,value};}
  return value;
 }
 function subset(source,normalized,label){for(const key of Object.keys(source)){check(own(normalized,key),'Unsupported '+label+' field: '+key+'.');if(record(source[key])){check(record(normalized[key]),'Invalid '+label+'.');subset(source[key],normalized[key],label)}else check(JSON.stringify(source[key])===JSON.stringify(normalized[key]),'Malformed '+label+' field: '+key+'.');}}
 function validateProgress(p){
  version(p,[1],'player progression');for(const key of ['xp','totalXp'])check(amount(p[key]),'Invalid player XP.');check(Number.isInteger(p.level)&&p.level>=1&&p.level<=100&&[10,20,30,35,100].includes(p.cap),'Invalid player level or cap.');
  for(const key of ['highestAnteDefeated','bossesWon'])check(count(p[key]),'Invalid progression ledger.');check(Number.isSafeInteger(p.coinsHalf)&&p.coinsHalf>=-Number.MAX_SAFE_INTEGER&&!Object.is(p.coinsHalf,-0),'Invalid progression ledger.');check([null,'single-run','cumulative'].includes(p.gateMode)&&record(p.cursors)&&Array.isArray(p.unlockedJokers)&&p.unlockedJokers.every(x=>typeof x==='string'),'Invalid progression receipts.');for(const n of Object.values(p.cursors))check(count(n),'Invalid progression cursor.');
  check(record(p.faucet)&&Number.isInteger(p.faucet.level)&&p.faucet.level>=1&&p.faucet.level<=50,'Invalid faucet state.');for(const key of ['claims','totalClaims'])check(count(p.faucet[key]),'Invalid faucet claims.');for(const key of ['nextClaimAt','lastClaimAt'])check(amount(p.faucet[key])&&p.faucet[key]<=Number.MAX_SAFE_INTEGER,'Invalid faucet timestamp.');
  const normalized=requireModel('PG').normalize(p,{level25Cost:27500,exponentialBase:100000,exponentialFactor:1.15,legacyLevelInterest:true});fields(p,Object.keys(normalized),'progression');subset(p.faucet,normalized.faucet,'faucet');if(own(p,'receipts')){check(record(p.receipts),'Invalid XP receipts.');const PG=requireModel('PG');for(const id of Object.keys(p.receipts))check(p.receipts[id]===true&&PG.hasReceipt(normalized,id),'Malformed XP receipts field: '+id+'.');}if(own(p,'capProgress'))subset(p.capProgress,normalized.capProgress,'whole-Ante cap progress');
 }
 function validatePassive(p){version(p,[1,2,3],'passive XP');for(const k of ['sequence','creditedTicks','totalTicks','sessionsStarted','sessionsCompleted'])check(count(p[k]),'Invalid passive XP cursor.');check(amount(p.totalXp),'Invalid passive XP total.');if(p.version===3)for(const k of ['creditedMs','totalCreditedMs'])check(count(p[k]),'Invalid passive XP elapsed time.');const n=requireModel('PX').normalize(p);if(p.version===3)subset(p,n,'passive XP');else {check(n.sequence===p.sequence&&n.totalXp===p.totalXp,'Malformed legacy passive XP.');if(p.sequence>0)check(n.startedAt===p.startedAt&&n.endsAt===p.endsAt&&n.creditedTicks===p.creditedTicks,'Malformed legacy passive session.');}}
 function hasAchievementReceipt(p){return Object.keys(p?.progression?.receipts||{}).some(id=>id.startsWith('achievement:'));}
 function validateGameSpeed(profile){
  check(record(profile),'A complete profile is required.');
  const d=Object.getOwnPropertyDescriptor(profile,'gameSpeed');if(!d)return undefined;
  check(d.enumerable===true&&own(d,'value'),'Game Speed needs an own enumerable data receipt.');
  const s=d.value,keys=['version','revision','startedAt','activeUntil','cooldownUntil'];
  check(record(s)&&Object.getPrototypeOf(s)===Object.prototype,'Incomplete or unsupported Game Speed receipt.');
  const actual=Reflect.ownKeys(s);
  check(actual.length===keys.length&&actual.every(k=>typeof k==='string'&&keys.includes(k)),'Unsupported Game Speed receipt fields.');
  for(const key of keys){const value=Object.getOwnPropertyDescriptor(s,key);check(value&&value.enumerable===true&&own(value,'value'),'Game Speed receipt accessors are unsupported.');}
   const model=typeof module==='object'&&module.exports?require('./game-speed'):root?.BOGameSpeed;
  check(model&&typeof model.validate==='function'&&model.validate(s),'Incomplete or unsupported Game Speed receipt. Keep the whole native save.');
  return s;
 }
  let authoritySchema=null;function originalAuthoritySchema(){const a=authoritySchema||(authoritySchema=globalThis.BOFaucetChatAuthority);check(a?.version===2,'Matching authority schema required.');return a;}
  const compoundReader=()=>typeof module==='object'&&module.exports?require('./compound-interest-compat-v1'):root.BOCompoundInterestCompat;
    function validateCompoundHalf(value,whole,history){if(own(value,'compoundInterest')||value.progression?.xpDiscountSavings?.activation?.kind==='compound-interest'){const compat=compoundReader();check(!!compat,'Matching Compound Interest save codec required.');compat[whole?'profile':'mirror'](value,history);}else if(own(value,'expInterest')){if(typeof module==='object'&&module.exports)compoundReader().archived(value,whole,history);else requireModel('EI',whole?'validateProfile':'validateMirror')[whole?'validateProfile':'validateMirror'](value,history);}}
 function validateProfile(p,history){
  validateGameSpeed(p);
   if(own(p,'bankroll')){const model=typeof module==='object'&&module.exports?require('./bankroll'):root.BOBankroll;check(typeof model?.read==='function','Matching Bankroll save model is missing.');model.read(p);}
   if(own(p,'bankrollSkillTree')){const model=typeof module==='object'&&module.exports?require('./bankroll').SkillTree:(root.BOBankrollSkillTree||root.BOBankroll?.SkillTree);check(typeof model?.validate==='function','Matching Bankroll skill tree model is missing.');check(model.validate(p.bankrollSkillTree),'Invalid Bankroll skill tree record.');}
     const counters=['runs','wins','losses','hands','discards','cardsPlayed','cardsDiscarded','blinds','money','best','ante'];fields(p,counters.concat(['playerRank',rankCoins.key,'faucetChatAuthority','yanmaAnorith','handCounts','deckWins','deckStakeWins','originalDeckStakeWins','jokerStakeWins','challengeWins','achievements','achievementXp','progression','advancedStats','passiveXp','stockMarket','potions','expInterest','compoundInterest','economy','dailyStreak','dailyTasks','dailyChallenge','discovery','world','emerald','frenzy','emeraldFriendship','emeraldBlackjack','emeraldBaccarat','emeraldHighLow','emeraldPoker','emeraldPokerEvents','pokerLevelRewards','expansionCurrency','emeraldStrictPoker','emeraldSlots','emeraldDarts','gameOffers','gameOfferRewards','gameOfferAccess','battery','nativeTutorial','nativeQuietStory','nativeSpeech','manualRestoration','faucetSkill','gameSpeed','bankroll','bankrollSkillTree','petRental','petBuild','petConduct','petDex','petAccessories','krillionDive','bugdex']),'profile');playerRank.read(p);rankCoins.marker(p);if(own(p,'yanmaAnorith'))globalThis.BOYanmaAnorith.read(p);if(own(p,'petRental'))check(requireModel('PG').Pets.validateRental(p.petRental),'Invalid pet rental.');if(own(p,'petBuild'))check(requireModel('PG').Pets.validateBuild(p.petBuild),'Invalid pet build plan.');if(own(p,'petConduct'))check(requireModel('PG').Pets.validateConduct(p.petConduct),'Invalid pet conduct record.');if(own(p,'petDex'))check(requireModel('PG').Pets.validateDex(p.petDex),'Invalid Petdex record.');if(own(p,'petAccessories'))check(requireModel('PG').Pets.validateAccessories(p.petAccessories),'Invalid pet accessory record.');if(own(p,'faucetChatAuthority'))originalAuthoritySchema().validate(p.faucetChatAuthority);
  for(const key of counters)check(amount(p[key]),'Invalid profile counter: '+key+'.');check(Array.isArray(p.achievements)&&p.achievements.every(x=>typeof x==='string'),'Invalid achievements.');for(const k of ['handCounts','deckWins','deckStakeWins','jokerStakeWins','challengeWins'])check(record(p[k]),'Invalid profile history.');for(const k of ['handCounts','deckWins'])check(Object.values(p[k]).every(count),'Invalid saved win or hand count.');for(const k of ['deckStakeWins','jokerStakeWins'])check(Object.values(p[k]).every(n=>Number.isInteger(n)&&n>=0&&n<=9),'Invalid saved Stake history.');check(Object.values(p.challengeWins).every(v=>v===true),'Invalid challenge win history.');
  if(own(p,'nativeTutorial'))check(requireModel('TN','validate').validate(p.nativeTutorial),'Invalid native Tutorial record.');if(own(p,'nativeQuietStory'))check(requireModel('NS','validate').validate(p.nativeQuietStory),'Invalid optional Quiet-story record.');
  if(own(p,'faucetSkill')){check(p.faucetSkill!==undefined,'Incomplete optional Faucet Skill receipt.');requireModel('PG','validateFaucetSkill').validateFaucetSkill(p.faucetSkill,p.progression?.faucet?.totalClaims);}
  if(own(p,'nativeSpeech'))check(requireModel('NSP','validate').validate(p.nativeSpeech),'Invalid optional native speech record.');
  if(own(p,'originalDeckStakeWins'))check(record(p.originalDeckStakeWins)&&Object.values(p.originalDeckStakeWins).every(n=>Number.isInteger(n)&&n>=0&&n<=7),'Invalid original Stake ladder history.');
  if(own(p,'emerald'))check(requireModel('EP','validate').validate(p.emerald),'Invalid Emerald profile progress.');if(own(p,'frenzy'))requireModel('FZ','normalize').normalize(p.frenzy);
     const hasFriendship=own(p,'emeraldFriendship'),hasBlackjack=own(p,'emeraldBlackjack'),hasChill=own(p,'emeraldBaccarat')||own(p,'emeraldHighLow'),hasPoker=own(p,'emeraldPoker');
   if(hasFriendship||hasBlackjack||hasChill||hasPoker){
    check(hasFriendship,'Emerald friendship must accompany saved card-game rewards.');check(requireModel('EF','validate').validate(p.emeraldFriendship),'Invalid Emerald friendship save.');
    if(hasBlackjack){check(requireModel('BJ','validate').validate(p.emeraldBlackjack),'Invalid Emerald Blackjack save.');check(p.emeraldFriendship.rounds===p.emeraldBlackjack.completedRounds,'Emerald friendship and Blackjack completed rounds disagree.');if(['round-over','match-over'].includes(p.emeraldBlackjack.phase))check(p.emeraldFriendship.lastRoundId===p.emeraldBlackjack.round.id,'Emerald completed round receipts disagree.');}
    else check((hasPoker||hasChill&&p.emeraldFriendship.chill||own(p,'emeraldStrictPoker')||own(p,'emeraldSlots'))&&p.emeraldFriendship.rounds===0,'Unpaired legacy friendship ledger.');
   }
   requireModel('CG','validateProfile').validateProfile(p);requireModel('PK','validateProfile').validateProfile(p);if(own(p,'battery'))requireModel('BT','profileState').profileState(p);
if(own(p,'emeraldDarts'))check(requireModel('DN','validate').validate(p.emeraldDarts),'Invalid saved native Darts leg.');
 /* The Ocean dive keeps its own dated ledger on the profile; it is optional, so an older save without it still reads. */
 if(own(p,'krillionDive'))check(requireModel('KO','validate').validate(p.krillionDive),'Invalid Krillion dive record.');
 if(own(p,'bugdex')){const b=p.bugdex;version(b,[1],'Bugdex');fields(b,['version','found','last','dayBug','dayDate','petStreak','petDays','pets','golden','luckyBuys','heatMax'],'Bugdex');check(Array.isArray(b.found)&&b.found.length<=24&&b.found.every(x=>typeof x==='string'&&x.length>0&&x.length<=32)&&new Set(b.found).size===b.found.length,'Invalid Bugdex list.');check(typeof b.last==='string'&&b.last.length<=32,'Invalid Bugdex last bug.');check(typeof b.dayBug==='string'&&b.dayBug.length<=32,'Invalid Bugdex day bug.');check(typeof b.dayDate==='string'&&(b.dayDate===''||/^\d{4}-\d{2}-\d{2}$/.test(b.dayDate)),'Invalid Bugdex date.');for(const k of ['petStreak','petDays','pets','golden','luckyBuys'])check(Number.isInteger(b[k])&&b[k]>=0,'Invalid Bugdex counter: '+k+'.');check(Number.isInteger(b.heatMax)&&b.heatMax>=0&&b.heatMax<=10,'Invalid Bugdex heat.');}
 validateProgress(p.progression);if(M.AX||own(p,'achievementXp')||hasAchievementReceipt(p))requireModel('AX','validateProfile').validateProfile(p);if(own(p,'passiveXp'))validatePassive(p.passiveXp);if(own(p,'potions')){version(p.potions,[1],'potions');requireModel('PT').normalize(p.potions);check(!p.potions.blockedReason,'Potion ledger needs attention before cloud saving.');}validateCompoundHalf(p,true,history);
  if(own(p,'economy'))requireModel('SU','normalizeEconomy').normalizeEconomy(p.economy);if(own(p,'dailyStreak')){version(p.dailyStreak,[1],'Daily Streak');requireModel('DS').normalize(p.dailyStreak);}if(own(p,'dailyTasks')){version(p.dailyTasks,[1],'Daily Tasks');requireModel('DT').normalize(p.dailyTasks);}if(own(p,'dailyChallenge')){check(record(p.dailyChallenge),'Invalid Daily Challenge history.');for(const [k,v] of Object.entries(p.dailyChallenge)){check(/^\d{4}-\d{2}-\d{2}$/.test(k)&&record(v)&&['win','loss'].includes(v.result),'Invalid Daily Challenge record.');}}if(own(p,'stockMarket'))validateMarket(p.stockMarket);
  if(own(p,'advancedStats')){version(p.advancedStats,[1],'statistics');requireModel('ST','validateStored').validateStored(p.advancedStats);}
  if(own(p,'discovery')){check(record(p.discovery),'Invalid collection.');for(const a of Object.values(p.discovery))check(Array.isArray(a)&&a.every(x=>typeof x==='string'),'Invalid collection history.');}
 }
 function validateMarket(s){version(s,[1],'Stock Market');check(count(s.revision)&&Array.isArray(s.history)&&record(s.receipts),'Invalid Stock Market ledger.');check(!requireModel('SM').normalize(s).blockedReason,'Stock Market save needs attention.');}
  function validateRun(r,history){
    check(!own(r,'compoundInterest'),'Compound Interest belongs to PROFILE and its paired potion mirror.');
     check(!['playerRank',rankCoins.key,'rankStartHand','colourfulHue','colourfulPairs'].some(k=>own(r,k))&&(!record(r._potionProfile)||!['playerRank',rankCoins.key,'rankRoundBudget','rankShop','metaCashoutInterest','colourfulDeck','colourfulHue','colourfulPairs','rankStartHand'].some(k=>own(r._potionProfile,k))),'Player Rank belongs only to PROFILE; native allotments, colours and bills only to their RUN records.');
   if(own(r,'faucetChatAuthority'))originalAuthoritySchema().validate(r.faucetChatAuthority);
  const engine=requireModel('BO','validateRunVersion');check(engine.validateRunVersion(r),'Unsupported or malformed run version/mode.');check(!engine.isLabMarked(r),'Practice reports cannot be imported as a real run.');check(engine.validateRunEvolution(r),'Invalid Joker evolution.');
  check(requireModel('BO','validateDeckProfile').validateDeckProfile(r),'Invalid saved deck starting profile.');
  check(['select','play','cashout','shop','pack','won','lost','boss-rush-won'].includes(r.phase),'Invalid run phase.');for(const k of ['cards','hand','drawPile','discardPile','jokers','consumables'])check(Array.isArray(r[k])&&r[k].length<=20000,'Invalid run '+k+'.');
  const validCard=c=>record(c)&&(typeof c.id==='string'&&c.id.length>0||count(c.id))&&Number.isInteger(c.rank)&&c.rank>=2&&c.rank<=14&&['S','H','D','C'].includes(c.suit);check(r.cards.every(validCard),'Invalid playing cards.');const ids=new Set(r.cards.map(c=>String(c.id))),used=new Set();check(ids.size===r.cards.length,'Duplicate saved playing card IDs.');for(const k of ['hand','drawPile','discardPile'])for(const c of r[k]){check(validCard(c)&&ids.has(String(c.id))&&!used.has(String(c.id)),'Invalid or duplicate saved pile card.');used.add(String(c.id));}for(const k of ['jokers','consumables'])check(r[k].every(c=>record(c)&&typeof c.id==='string'&&c.id.length>0),'Invalid saved owned card.');if(own(r,'jokerReserve'))check(Array.isArray(r.jokerReserve)&&r.jokerReserve.every(c=>record(c)&&typeof c.id==='string'),'Invalid Joker reserve.');check(typeof r.money==='number'&&Number.isFinite(r.money)&&Number.isInteger(r.ante)&&r.ante>=0&&record(r.stats)&&record(r.stats.handCounts)&&record(r.levels)&&['high','pair','two_pair','three','straight','flush','full_house','four','straight_flush','five','flush_house','flush_five'].every(k=>Number.isInteger(r.levels[k])&&r.levels[k]>=1),'Invalid saved run values.');for(const key of ['double_triple','six','three_pairs','quad_house','seven_straight','seven','eight_flush','eight_straight'])if(own(r.levels,key))check(Number.isInteger(r.levels[key])&&r.levels[key]>=1,'Invalid extra poker-hand level.');if(own(r,'abandoned'))check(typeof r.abandoned==='boolean'&&(!r.abandoned||r.phase==='lost'),'Invalid abandoned run state.');for(const k of ['handsPlayed','discardsUsed','cardsPlayed','cardsDiscarded','blindsWon'])check(count(r.stats[k]),'Invalid run statistics.');check(amount(r.stats.moneyEarned)&&amount(r.stats.bestHand),'Invalid run score history.');for(const k of ['blindIndex','round','hands','discards','handSize','jokerSlots','consumableSlots'])check(count(r[k]),'Invalid run counters.');check(r.blindIndex<=2&&typeof r.deckId==='string'&&Array.isArray(r.blindTags)&&r.blindTags.every(x=>typeof x==='string')&&typeof r.bossId==='string','Invalid saved Blind.');check(record(r.vouchers)&&Array.isArray(r.tags)&&r.tags.every(t=>record(t)&&typeof t.id==='string')&&Array.isArray(r.log)&&r.log.every(x=>typeof x==='string'),'Invalid run containers.');check(record(r.shop)&&Array.isArray(r.shop.items)&&r.shop.items.every(x=>record(x)&&typeof x.id==='string')&&Array.isArray(r.shop.packs)&&r.shop.packs.every(x=>record(x)&&typeof x.id==='string')&&amount(r.shop.rerollCost)&&(r.shop.voucher===null||record(r.shop.voucher)),'Invalid saved shop.');check(record(r.payout)&&(amount(r.payout.total)||requireModel('BO','validSignedInterestTotal').validSignedInterestTotal(r))&&Array.isArray(r.payout.lines)&&r.payout.lines.every(x=>record(x)&&typeof x.label==='string'&&typeof x.amount==='number'&&Number.isFinite(x.amount)),'Invalid saved cashout.');if(r.phase==='pack')check(record(r.pack)&&Array.isArray(r.pack.choices)&&r.pack.choices.every(x=>record(x)&&typeof x.id==='string'),'Invalid saved pack.');if(own(r,'_dailyTaskPending'))check(Array.isArray(r._dailyTaskPending)&&r._dailyTaskPending.length<=256&&r._dailyTaskPending.every(x=>record(x)&&typeof x.runId==='string'&&count(x.at)&&record(x.before)&&record(x.after)),'Invalid pending Daily Tasks.');
  if(own(r,'frenzy'))requireModel('FZ','normalize').normalize(r.frenzy);if(own(r,'_emeraldProfile'))check(requireModel('EP','validate').validate(r._emeraldProfile),'Invalid Emerald profile mirror.');if(own(r,'emeraldWorkshop'))check(requireModel('EW','validateRun').validateRun(r),'Invalid run-owned Emerald workshop or reserved card.');
  if(own(r,'wallet'))check(requireModel('RW','validate').validate(r.wallet),'Invalid run Wallet.');
  if(own(r,'passiveMoney'))requireModel('PM','normalize').normalize(r.passiveMoney);if(own(r,'foods'))requireModel('FD','validate').validate(r.foods);
   if(own(r,'potions')){version(r.potions,[1],'run potions');requireModel('PT').normalize(r.potions);}if(own(r,'_stockMarket'))validateMarket(r._stockMarket);if(own(r,'_potionProfile')){check(record(r._potionProfile)&&count(r._potionProfile.revision),'Invalid potion profile mirror.');validateProgress(r._potionProfile.progression);if(M.AX||own(r._potionProfile,'achievementXp')||hasAchievementReceipt(r._potionProfile))requireModel('AX','validateMirror').validateMirror(r._potionProfile);if(own(r._potionProfile,'passiveXp'))validatePassive(r._potionProfile.passiveXp);validateCompoundHalf(r._potionProfile,false,history);}
 }
 var FUNPACK_BACKS=['classic','beehive','emerald','nebula','goldleaf','hologram','obsidian','royal','jade','ember'],FUNPACK_SKINS=['felt','casino','emerald','sunset','cosmic','gold'],FUNPACK_FRAMES=['none','gold','neon','vine','crystal','ember'],FUNPACK_CURSES=['no_discards','double_target','no_rerolls','no_interest','shop_tax','glass_jokers'];
 function validateFunpack(f){version(f,[1],'funpack cosmetics');fields(f,['version','back','skin','frame','curse'],'funpack cosmetics');if(own(f,'back'))check(FUNPACK_BACKS.includes(f.back),'Invalid card back.');if(own(f,'skin'))check(FUNPACK_SKINS.includes(f.skin),'Invalid table skin.');if(own(f,'frame'))check(FUNPACK_FRAMES.includes(f.frame),'Invalid card frame.');if(own(f,'curse'))check(f.curse===null||FUNPACK_CURSES.includes(f.curse),'Invalid curse id.')}
 function validateSettings(p){fields(p,['motion','sound','music','sfxVolume','musicVolume','muted','audioVersion','track','speed','stake','seed','theme','customImages','xpDecimals','faucetCooldownDp','level10Deal','funpack','handSortMode','panelLayout','textStyle','username','emeraldTips','emeraldFollowing','emeraldPlacement','blackjackColor','emeraldSkin','preferredLanguage','batteryDisplay','featurePower','interestChoice','viewOptions','autoSave','instantActions','instantScoring','companionPet','difficulty'],'settings');if(own(p,'instantActions'))check(typeof p.instantActions==='boolean','Invalid Instant actions preference.');if(own(p,'instantScoring'))check(typeof p.instantScoring==='boolean','Invalid Instant scoring preference.');if(own(p,'companionPet'))check(['none','mothling','beetle'].includes(p.companionPet),'Invalid companion pet.');if(own(p,'difficulty'))check(['easy','normal','advanced'].includes(p.difficulty),'Invalid difficulty mode.');if(own(p,'viewOptions'))requireModel('VO','read').read(p);if(own(p,'faucetCooldownDp'))check(Number.isInteger(p.faucetCooldownDp)&&p.faucetCooldownDp>=1&&p.faucetCooldownDp<=5,'Invalid Faucet cooldown precision.');if(own(p,'featurePower'))requireModel('FP','settings').settings(p);if(own(p,'interestChoice'))requireModel('IS','read').read(p);if(own(p,'batteryDisplay'))requireModel('BD','preferences').preferences(p);if(own(p,'preferredLanguage'))check(['es','fr','it','de','ja','zh-CN','zh-TW','ru','en-GB','en-US','el'].includes(p.preferredLanguage),'Invalid preferred language.');if(own(p,'emeraldTips'))check(record(p.emeraldTips)&&Object.keys(p.emeraldTips).length===2&&Object.keys(p.emeraldTips).every(k=>['first','second'].includes(k))&&typeof p.emeraldTips.first==='boolean'&&typeof p.emeraldTips.second==='boolean','Invalid Emerald tip selection.');if(own(p,'username'))check(requireModel('PI','validateUsername').validateUsername(p.username),'Invalid local username.');if(own(p,'textStyle'))check(requireModel('TC','validate').validate(p.textStyle),'Invalid text appearance.');if(own(p,'panelLayout'))check(requireModel('MP','validate').validate(p.panelLayout),'Invalid panel layout.');if(own(p,'customImages'))check(requireModel('CI','validate').validate(p.customImages),'Invalid custom images.');for(const k of ['motion','sound','music','muted','emeraldFollowing'])if(own(p,k))check(typeof p[k]==='boolean','Invalid settings.');for(const k of ['sfxVolume','musicVolume'])if(own(p,k))check(amount(p[k])&&p[k]<=1,'Invalid volume.');if(own(p,'audioVersion'))check(p.audioVersion===1,'Unsupported audio settings version.');if(own(p,'speed'))check([.5,1,1.5,2,3,4].includes(p.speed),'Invalid game speed.');for(const k of ['track','stake','seed','theme'])if(own(p,k))check(typeof p[k]==='string'&&p[k].length<=512,'Invalid setting text.');if(own(p,'xpDecimals'))check(Number.isInteger(p.xpDecimals)&&p.xpDecimals>=0&&p.xpDecimals<=10,'Invalid XP display precision.');if(own(p,'level10Deal'))check(typeof p.level10Deal==='boolean','Invalid Level 10 deal setting.');if(own(p,'handSortMode'))check(['rank','suit','random'].includes(p.handSortMode),'Invalid hand sort mode.');if(own(p,'emeraldPlacement'))check(['left','right','below'].includes(p.emeraldPlacement),'Invalid Emerald position preference.');if(own(p,'blackjackColor'))check(['blue','purple','pink','red','orange','gold'].includes(p.blackjackColor),'Invalid Blackjack table colour.');if(own(p,'emeraldSkin'))check(['green','bronze','silver','gold','frost','shadow','rose','holo','foil','polychrome'].includes(p.emeraldSkin),'Invalid Emerald skin preference.');if(own(p,'funpack'))validateFunpack(p.funpack);}
 // Shared read-only codec for native ending recovery; raw banks are never normalized back to Storage.
 // v19-19 perf: checkedBank is a pure function of (key, raw, history). The same
 // durable bytes are validated up to 26 times in one action. Memoise by exact raw
 // string (any byte change is a miss) and by history identity (a different replay
 // context is a different question). Every hit returns a fresh JSON copy so the
 // caller still owns a mutable object, exactly as a fresh parse would give it.
 const BANK_CACHE_LIMIT=10,bankCache=new Map(),bankHistoryCache=new WeakMap();
 const bankIsObject=v=>v!==null&&(typeof v==='object'||typeof v==='function');
 function bankBuckets(key,history){
  if(!bankIsObject(history))return bankCache;
  let m=bankHistoryCache.get(history);if(!m){m=new Map();bankHistoryCache.set(history,m)}return m;
 }
 function bankScope(history){return bankIsObject(history)?'':history===null||history===undefined?'|none':'|'+typeof history}
 function bankCached(key,raw,history){
  const b=bankBuckets(key,history).get(key+bankScope(history));
  return b&&b.has(raw)?b.get(raw):undefined;
 }
 function bankRemember(key,raw,history,json){
  const k=key+bankScope(history),m=bankBuckets(key,history);
  let b=m.get(k);if(!b){b=new Map();m.set(k,b)}
  if(b.size>=BANK_CACHE_LIMIT)b.delete(b.keys().next().value);
  b.set(raw,json);
 }
 const mirrorCache=new Map();
 function clearBankCache(){bankCache.clear();mirrorCache.clear();auxLast=null}
 function mirrorCached(profileRaw,runRaw){const b=mirrorCache.get(profileRaw);return !!(b&&b.has(runRaw))}
 function mirrorRemember(profileRaw,runRaw){let b=mirrorCache.get(profileRaw);if(!b){b=new Set();mirrorCache.set(profileRaw,b)}if(b.size>=8)b.delete(b.values().next().value);b.add(runRaw);if(mirrorCache.size>8)mirrorCache.delete(mirrorCache.keys().next().value)}
 function checkedBank(key,raw,history){check(KEYS.includes(key)||sessionKey(key),'Unsupported recovery bank.');if(raw===null){check(KEYS.includes(key),'A survey session cannot be null.');return null;}
  const __hit=bankCached(key,raw,history);
  if(__hit!==undefined)return JSON.parse(__hit);
  const known=history&&nativeHistoryReader?nativeHistoryReader(raw,key,history):undefined,value=json(raw,key,known);if(key===PROFILE)validateProfile(value,history);else if(key===RUN)validateRun(value,history);else if(key===SETTINGS)validateSettings(value);else if(key===STREAK){version(value,[1],'Daily Streak');subset(value,requireModel('DS').normalize(value),'Daily Streak');}else if(key===TASKS){version(value,[1],'Daily Tasks');subset(value,requireModel('DT').normalize(value),'Daily Tasks');}else{const id=key.slice(SESSION_PREFIX.length);subset(value,requireModel('SR','normalizeSession').normalizeSession(value,id),'survey session');}
  if(!Object.isFrozen(value)){try{bankRemember(key,raw,history,JSON.stringify(value))}catch(_){}}
  return value;
 }
 function validateBank(key,raw,history,validateOnly){const __hit=bankCached(key,raw,history);if(__hit!==undefined)return validateOnly?true:JSON.parse(__hit);const value=checkedBank(key,raw,history);if(value===null)return null;return validateOnly?true:copy(value);}
 // Source-inclusive native journal ONLY. Generic Cloud/profile/RUN validation
 // above/below remains self-contained and never consults a physical daily bank.
 function nativeAuxBanks(image,history){fields(image,KEYS,'native source image');check(Object.keys(image).length===KEYS.length&&KEYS.every(k=>own(image,k)),'Incomplete native source image.');const pRaw=image[PROFILE],rRaw=image[RUN],known=(key)=>history&&nativeHistoryReader?.(image[key],key,history),mirrored=mirrorCached(pRaw,rRaw);let profile=null,run=null;for(const key of KEYS){let value;if(mirrored&&key===PROFILE)value=known(PROFILE)||json(pRaw,'native source profile');else if(mirrored&&key===RUN)value=rRaw===null?null:known(RUN)||json(rRaw,'native source run');else value=checkedBank(key,image[key],history);if(key===PROFILE)profile=value;else if(key===RUN)run=value;}check(profile!==null,'Native source needs a confirmed profile.');if(!mirrored){if(own(profile,'faucetChatAuthority')||run&&own(run,'faucetChatAuthority'))originalAuthoritySchema().read(profile,run);globalThis.BOYanmaAnorith.validateMirror(profile,run);validateMirrorCross(profile,run,history);mirrorRemember(pRaw,rRaw);}return {profile,run};}
 function nativeAuxSlot(raw){check(typeof raw==='string','Native source slot context is required.');const c=JSON.parse(raw);fields(c,['meta','reset'],'native source context');check(Object.keys(c).length===2&&typeof c.meta==='string'&&(c.reset===null||typeof c.reset==='string'),'Invalid native source slot context.');const meta=requireModel('SS','validateMeta').validateMeta(JSON.parse(c.meta)),selected=meta.slots[meta.active-1];return {id:meta.active,generation:selected.generation};}
 function nativeSourceHalf(streak,tasks){return {streakHalf:streak.medalsHalf,tasksHalf:tasks.earnedMedalsHalf};}
 // Primary Balatro source: original counters/RUN and final achievement200 are
 // one detached image. The two unchanged canonical daily banks establish OLD
 // eligibility too; cached mirrors must never turn legacy Medals into income.
 function prepareNativeCore(input,finalizeRewards,history){
  const coreFields=['context','before','candidate','source','configuration'];if(own(input,'deferDailyTasks'))fields(input,[...coreFields,'deferDailyTasks'],'native core preparation');else fields(input,coreFields,'native core preparation');check(input.deferDailyTasks===undefined||typeof input.deferDailyTasks==='boolean','Invalid native core task deferral.');
  fields(input.candidate,['profile','run'],'native core candidate');fields(input.source,['kind','id','at'],'native core source');const kind=input.source.kind;check(['balatro','survey','emerald-poker','emerald-strict-poker'].includes(kind),'Unsupported native core source.');check(finalizeRewards===undefined||kind==='emerald-poker'&&typeof finalizeRewards==='function','Only Poker may finalize its detached PXP contract.');
  const base=nativeAuxBanks(input.before,history),slot=nativeAuxSlot(input.context),AX=requireModel('AX','prepare'),NH=requireModel('NH','mirror'),BO=requireModel('BO','isLabMarked');AX.assertHost(base.profile,slot);
  const profile=copy(input.candidate.profile),run=input.candidate.run===null?null:copy(input.candidate.run);check((kind!=='balatro'||base.run||run)&&!BO.isLabMarked(base.run)&&!BO.isLabMarked(run),'An actual non-practice core run source is required.');if(kind!=='balatro')check((base.run===null)===(run===null),'A profile source cannot invent or omit its actual RUN.');
  const DS=requireModel('DS'),DT=requireModel('DT'),streak=input.before[STREAK]===null?DS.create():DS.normalize(JSON.parse(input.before[STREAK])),tasksBefore=input.before[TASKS]===null?DT.create():DT.normalize(JSON.parse(input.before[TASKS])),before=copy(base.profile),canonical=nativeSourceHalf(streak,tasksBefore);
  before.dailyStreak=copy(streak);before.dailyTasks=copy(tasksBefore);profile.dailyStreak=copy(streak);profile.dailyTasks=copy(tasksBefore);
  let tasks=tasksBefore,afterTasks=input.before[TASKS],coreSource=null,coreDaily=null,sourceKeys=null,sources=null;
  if(!input.deferDailyTasks&&run&&own(run,'_dailyTaskPending')){
   const nft=requireModel('NFT','parseSources'),pending=nft.parseSources([TASKS],[{key:TASKS,kind:'daily-task',at:input.source.at,observations:run._dailyTaskPending}]).sources[0].observations,current=DT.capture(run);
   for(const observation of pending)if(observation.runId===current?.runId)for(const key of Object.keys(observation.after))if(key!=='handScore')check(observation.after[key]<=current.metrics[key],'Native Daily Tasks counters exceed their accepted run budget.');
   let awardedHalf=0,expired=0;const newlyCompleted=[];for(const observation of pending){const r=DT.observe(tasks,observation,input.source.at);if(!r.ok&&r.code==='stale-observation'){expired++;continue;}check(r.ok,'Native Daily Tasks original model refused '+r.code+'.');tasks=r.state;awardedHalf+=r.awardedHalf;newlyCompleted.push(...r.newlyCompleted);}
   if(JSON.stringify(tasks)!==JSON.stringify(tasksBefore))afterTasks=JSON.stringify(tasks);
   delete run._dailyTaskPending;coreDaily={ok:true,code:'saved',state:copy(tasks),newlyCompleted,awardedHalf,expired};sourceKeys=[TASKS];sources=[{key:TASKS,kind:'daily-task',at:input.source.at,observations:pending}];coreSource={kind:input.source.kind,id:input.source.id,at:input.source.at};profile.dailyTasks=copy(tasks);
  }
  const source=input.source,c={slot,at:source.at,source:{kind:source.kind,id:source.id},beforeRun:base.run,afterRun:run,beforeSources:canonical,afterSources:nativeSourceHalf(streak,tasks)},configuration={...input.configuration,now:source.at,sourceKind:'achievement',xpSource:'achievement'},reward=AX.prepare(before,profile,c,configuration);
  if(finalizeRewards){const fixed={...reward.profile};delete fixed.pokerLevelRewards;const expected=JSON.stringify(fixed),result=finalizeRewards(reward.profile);check(result!==false&&!(result&&typeof result.then==='function'),'Poker PXP finalization must remain synchronous.');const actual={...reward.profile};delete actual.pokerLevelRewards;check(JSON.stringify(actual)===expected,'Poker PXP finalization changed its accepted source or Player rewards.');AX.assertPreserved(base.profile,reward.profile);}
  const nextRun=NH.mirror(reward.profile,run,source.at),after={...input.before,[PROFILE]:JSON.stringify(reward.profile),[RUN]:nextRun===null?null:JSON.stringify(nextRun)};if(coreSource)after[TASKS]=afterTasks;nativeAuxBanks(after,history);
  return {accepted:true,profile:reward.profile,run:nextRun,after,ids:reward.ids,summaries:reward.summaries,...coreSource?{dailyTask:coreDaily,sourceKeys,sources,coreSource}:{}};
 }
 function coreSourceIdentity(value){fields(value,['kind','id','at'],'core source identity');const cs=value;check(['balatro','survey','emerald-poker','emerald-strict-poker'].includes(cs.kind),'Unsupported core source identity.');check(typeof cs.id==='string'&&cs.id.length>0&&cs.id.length<=256&&!/[\u0000-\u001f]/.test(cs.id),'Invalid core source identity.');check(Number.isSafeInteger(cs.at)&&cs.at>=0&&cs.at<=8640000000000000,'Invalid core source time.');return cs;}
 function coreSourceEvidence(input){const parsed=requireModel('NFT','parseSources').parseSources(input.sourceKeys,input.sources);check(parsed.sourceKeys.length===1&&parsed.sourceKeys[0]===TASKS&&parsed.sources[0].kind==='daily-task','Core daily source must contain exactly the canonical Daily Tasks bank.');const cs=coreSourceIdentity(input.coreSource);check(cs.at===parsed.sources[0].at,'Core source time disagrees with its Daily Tasks source.');return {parsed,coreSource:cs};}
 function validateCoreSourceImage(image,history){const base=nativeAuxBanks(image,history),DS=requireModel('DS'),DT=requireModel('DT'),streak=image[STREAK]===null?DS.create():DS.normalize(JSON.parse(image[STREAK])),tasks=image[TASKS]===null?DT.create():DT.normalize(JSON.parse(image[TASKS]));if(own(base.profile,'dailyStreak'))check(JSON.stringify(DS.normalize(base.profile.dailyStreak))===JSON.stringify(streak),'The dailyStreak profile mirror does not match its canonical bank.');if(own(base.profile,'dailyTasks'))check(JSON.stringify(DT.normalize(base.profile.dailyTasks))===JSON.stringify(tasks),'The dailyTasks profile mirror does not match its canonical bank.');return true;}
 function validateCoreSourceTarget(input,history){fields(input,['context','sourceKeys','sources','coreSource','after'],'native core source target');const after=input.after;validateCoreSourceImage(after,history);const {parsed,coreSource}=coreSourceEvidence(input),base=nativeAuxBanks(after,history),DT=requireModel('DT');check(base.run!==null&&!own(base.run,'_dailyTaskPending'),'Core daily source target still carries a pending Daily Tasks receipt.');const current=DT.capture(base.run);for(const observation of parsed.sources[0].observations)if(observation.runId===current?.runId)for(const key of Object.keys(observation.after))if(key!=='handScore')check(observation.after[key]<=current.metrics[key],'Native Daily Tasks counters exceed their accepted run budget.');return {parsed,coreSource,base};}
 function validateCoreSourceTransition(input,history){fields(input,['context','sourceKeys','sources','coreSource','before','after'],'native core source transition');const target=validateCoreSourceTarget({context:input.context,sourceKeys:input.sourceKeys,sources:input.sources,coreSource:input.coreSource,after:input.after},history),before=nativeAuxBanks(input.before,history);check(input.before[SETTINGS]===input.after[SETTINGS],'A core daily source transaction cannot change settings.');check(input.before[STREAK]===input.after[STREAK],'A core daily source transaction cannot change Daily Streak.');const DT=requireModel('DT'),run=before.run,afterRun=target.base.run,pending=target.parsed.sources[0].observations;check(run&&afterRun,'Core daily source needs an actual RUN before and after.');if(own(run,'_dailyTaskPending')){const saved=requireModel('NFT','parseSources').parseSources([TASKS],[{key:TASKS,kind:'daily-task',at:target.coreSource.at,observations:run._dailyTaskPending}]).sources[0].observations;check(JSON.stringify(saved)===JSON.stringify(pending),'Native Daily Tasks input does not match its accepted saved pending budget.');}const current=DT.capture(afterRun);for(const observation of pending)if(observation.runId===current?.runId)for(const key of Object.keys(observation.after))if(key!=='handScore')check(observation.after[key]<=current.metrics[key],'Native Daily Tasks counters exceed their accepted run budget.');const tasksBefore=input.before[TASKS]===null?DT.create():DT.normalize(JSON.parse(input.before[TASKS]));let tasks=tasksBefore;for(const observation of pending){const r=DT.observe(tasks,observation,target.coreSource.at);if(!r.ok&&r.code==='stale-observation')continue;check(r.ok,'Native Daily Tasks original model refused '+r.code+'.');tasks=r.state;}const expected=JSON.stringify(tasks)===JSON.stringify(tasksBefore)?input.before[TASKS]:JSON.stringify(tasks);check(input.after[TASKS]===expected,'Native Daily Tasks whole image disagrees with its accepted pending budget.');return true;}
 function prepareNativeAux(input){
  fields(input,['context','before','sourceKeys','sources','visibleSeconds'],'native source preparation');const nft=requireModel('NFT','parseSources'),parsed=nft.parseSources(input.sourceKeys,input.sources),before=input.before,base=nativeAuxBanks(before),slot=nativeAuxSlot(input.context),AX=requireModel('AX','prepare'),NH=requireModel('NH','mirror');AX.assertHost(base.profile,slot);
  const DS=requireModel('DS'),DT=requireModel('DT');let streak=before[STREAK]===null?DS.create():DS.normalize(JSON.parse(before[STREAK])),tasks=before[TASKS]===null?DT.create():DT.normalize(JSON.parse(before[TASKS])),profile=copy(base.profile),run=base.run?copy(base.run):null;
  // Explicit canonical witnesses establish the OLD wallet too. A stale cached
  // profile mirror is not an earning transition and cannot manufacture 200.
  profile.dailyStreak=copy(streak);profile.dailyTasks=copy(tasks);
  if(own(input,'visibleSeconds')){const old=profile.advancedStats?.visibleSeconds,next=input.visibleSeconds;check(amount(old)&&amount(next)&&next>=old,'Invalid native visible-time drift.');profile.advancedStats.visibleSeconds=next;}
  const prefs=before[SETTINGS]===null?{}:JSON.parse(before[SETTINGS]),choice=requireModel('IS','read').read(prefs),after={...before},results=[],ids=[],summaries=[];
  for(const source of parsed.sources){
   const prior=copy(profile),beforeRun=run?copy(run):null,beforeSources=nativeSourceHalf(streak,tasks);let result,id;
   if(source.kind==='check-in'){
    result=DS.checkIn(streak,source.at);if(!result.ok)return {accepted:false,profile:base.profile,run:base.run,after:{...before},results:[result],result,ids:[],summaries:[]};streak=result.state;after[STREAK]=JSON.stringify(streak);id='check-in:'+streak.revision+':'+streak.lastClaimDay;
   }else{
    check(run&&Array.isArray(run._dailyTaskPending),'Native Daily Tasks saved pending receipt budget is unavailable.');
    const pending=nft.parseSources([TASKS],[{key:TASKS,kind:'daily-task',at:source.at,observations:run._dailyTaskPending}]).sources[0].observations;
    check(JSON.stringify(pending)===JSON.stringify(source.observations),'Native Daily Tasks input does not match its accepted saved pending budget.');
    const current=DT.capture(run);for(const observation of source.observations)if(observation.runId===current?.runId)for(const key of Object.keys(observation.after))if(key!=='handScore')check(observation.after[key]<=current.metrics[key],'Native Daily Tasks counters exceed their accepted run budget.');
    let next=tasks,awardedHalf=0,expired=0;const newlyCompleted=[];for(const observation of source.observations){const r=DT.observe(next,observation,source.at);if(!r.ok&&r.code==='stale-observation'){expired++;continue;}check(r.ok,'Native Daily Tasks original model refused '+r.code+'.');next=r.state;awardedHalf+=r.awardedHalf;newlyCompleted.push(...r.newlyCompleted);}
    id='daily-task:'+tasks.revision+':'+next.revision;tasks=next;result={ok:true,code:'saved',state:copy(tasks),newlyCompleted,awardedHalf,expired};if(JSON.stringify(tasks)!==JSON.stringify(before[TASKS]===null?DT.create():DT.normalize(JSON.parse(before[TASKS]))))after[TASKS]=JSON.stringify(tasks);delete run._dailyTaskPending;
   }
   profile.dailyStreak=copy(streak);profile.dailyTasks=copy(tasks);
    const c={slot,at:source.at,source:{kind:source.kind,id},beforeRun,afterRun:run,beforeSources,afterSources:nativeSourceHalf(streak,tasks)},configuration={...NH.PLAYER_XP_CONFIG,now:source.at,sourceKind:'achievement',xpSource:'achievement',...(source.levelInterestPolicy===2?{levelInterestPolicy:2}:{legacyLevelInterest:source.levelInterestPolicy!==1}),...(profile.potions?{potionState:profile.potions}:{}),...(profile.emeraldPokerEvents!==undefined?{pokerEvents:profile.emeraldPokerEvents}:{}),...(choice?{interestChoice:choice}:{})},reward=AX.prepare(prior,profile,c,configuration);
   profile=reward.profile;ids.push(...reward.ids);summaries.push(...reward.summaries);results.push(result);
  }
  run=NH.mirror(profile,run,parsed.sources.at(-1).at);after[PROFILE]=JSON.stringify(profile);after[RUN]=run===null?null:JSON.stringify(run);nativeAuxBanks(after);try{auxLast={context:input.context,sourceKeys:[...input.sourceKeys],sourcesJSON:JSON.stringify(input.sources),before:{...before},after:{...after}};}catch(_){auxLast=null;}return {accepted:true,profile,run,after,results,result:results.at(-1),ids,summaries};
 }
 let auxLast=null;
 function auxMatches(input,key){if(!auxLast||auxLast.context!==input.context)return false;const sk=input.sourceKeys;if(!sk||sk.length!==auxLast.sourceKeys.length)return false;for(let i=0;i<sk.length;i++)if(sk[i]!==auxLast.sourceKeys[i])return false;let sj;try{sj=JSON.stringify(input.sources);}catch(_){return false;}if(sj!==auxLast.sourcesJSON)return false;const b=input.before;if(!b||Object.keys(b).length!==Object.keys(auxLast.before).length)return false;for(const k of Object.keys(auxLast.before))if(!own(b,k)||b[k]!==auxLast.before[k])return false;if(!key)return true;const a=input.after;if(!a||Object.keys(a).length!==Object.keys(auxLast.after).length)return false;for(const k of Object.keys(auxLast.after))if(!own(a,k)||a[k]!==auxLast.after[k])return false;return true;}
 function validateAuxTransition(input){
  fields(input,['context','sourceKeys','sources','before','after'],'native source transition');if(auxMatches(input,true))return true;
  const actual=nativeAuxBanks(input.after),options={context:input.context,sourceKeys:input.sourceKeys,sources:input.sources,before:input.before};if(actual.profile.advancedStats&&own(actual.profile.advancedStats,'visibleSeconds'))options.visibleSeconds=actual.profile.advancedStats.visibleSeconds;
  const expected=prepareNativeAux(options);check(expected.accepted,'A refused native source cannot authorize a journal.');for(const key of KEYS)check(input.after[key]===expected.after[key],'Native source whole image/payout/receipt budget disagrees: '+key+'.');return true;
 }
  function validateMirrorCross(profile,run,history){if(run){const engine=requireModel('BO','validateRankRewardCoverage');engine.validateRankRewardCoverage(run,rankRoundTier(profile,run));engine.validateBankrollPair(profile,run);if(own(run,'chargeFrenzy'))requireModel('FZ','electrical').electrical(run.chargeFrenzy,profile.frenzy);}if(run&&(profile?.emerald?.version===4||run._emeraldProfile?.version===4))requireModel('EP','validateGBMirror').validateGBMirror(profile.emerald,run._emeraldProfile);const mirror=run?._potionProfile;if(M.AX||own(profile,'achievementXp')||own(mirror||{},'achievementXp')||hasAchievementReceipt(profile)||hasAchievementReceipt(mirror))requireModel('AX','validateMirrors').validateMirrors(profile,run);if(record(mirror?.progression?.xpDiscountSavings))requireModel('PG','validateCostMirror').validateCostMirror(profile,mirror);if(own(profile,'compoundInterest')||own(mirror||{},'compoundInterest'))compoundReader().pair(profile,run);return true}
 function validateMirrors(profile,run,history,profileRaw,runRaw){const keyed=typeof profileRaw==='string'&&(runRaw===null||typeof runRaw==='string');if(keyed&&mirrorCached(profileRaw,runRaw))return true;if(own(profile,'faucetChatAuthority')||run&&own(run,'faucetChatAuthority'))originalAuthoritySchema().read(profile,run);globalThis.BOYanmaAnorith.validateMirror(profile,run);validateProfile(profile,history);if(run)validateRun(run,history);validateMirrorCross(profile,run,history);if(keyed)mirrorRemember(profileRaw,runRaw);return true}
 function validateSnapshot(value){return validateSnapshotImage(value,null);}
 function validateSnapshotImage(value,currentUrl,allowEmpty=false){
  fields(value,['version','capturedAt','keys'],'snapshot');check(value.version===(currentUrl===null?1:2)&&count(value.capturedAt)&&value.capturedAt<=8640000000000000&&record(value.keys),'Unsupported cloud save format.');check(new TextEncoder().encode(JSON.stringify(value)).length<=MAX_BYTES,'Cloud save exceeds the 4 MB limit.');check(KEYS.every(k=>own(value.keys,k))&&Object.keys(value.keys).every(k=>KEYS.includes(k)||sessionKey(k)),'Cloud save must contain the complete allowlisted save, not a partial merge.');
  const parsed={};for(const [key,raw]of Object.entries(value.keys)){check(raw===null||typeof raw==='string','Cloud values must be raw JSON strings or null.');if(raw===null){check(KEYS.includes(key),'Null survey session is unsupported.');parsed[key]=null;continue}parsed[key]=json(raw,key);}
  if(parsed[PROFILE]===null&&allowEmpty&&currentUrl!==null){
    check(KEYS.every(k=>k===SETTINGS||parsed[k]===null)&&Object.keys(parsed).length===KEYS.length,'An empty selected slot cannot contain partial player data or orphaned banks.');
    if(parsed[SETTINGS]!==null)validateSettings(parsed[SETTINGS]);return copy(value);
   }
   check(parsed[PROFILE],'A complete player profile is required.');validateMirrors(parsed[PROFILE],parsed[RUN]);if(parsed[RUN]&&own(parsed[RUN],'_emeraldProfile')&&own(parsed[PROFILE],'emerald'))requireModel('EP','recover').recover(parsed[PROFILE].emerald,parsed[RUN]._emeraldProfile);if(parsed[SETTINGS])validateSettings(parsed[SETTINGS]);for(const [key,name]of [[STREAK,'DS'],[TASKS,'DT']])if(parsed[key]){version(parsed[key],[1],key);requireModel(name).normalize(parsed[key]);}
  for(const [key,name,mirror]of [[STREAK,'DS','dailyStreak'],[TASKS,'DT','dailyTasks']])if(own(parsed[PROFILE],mirror)){const model=requireModel(name),canonical=parsed[key]?model.normalize(parsed[key]):model.create(),saved=model.normalize(parsed[PROFILE][mirror]);check(JSON.stringify(saved)===JSON.stringify(canonical),'The '+mirror+' profile mirror does not match its canonical bank. Reload and save again before cloud transfer.');}
  const e=parsed[PROFILE].economy,attempts=e?.attempts||[];
  for(const [key,s]of Object.entries(parsed))if(sessionKey(key)){const id=key.slice(SESSION_PREFIX.length),normalized=requireModel('SR','normalizeSession').normalizeSession(s,id);subset(s,normalized,'survey session');check(['completed','disqualified'].includes(s.status),'Finish pending surveys and bank their rewards before using cloud saves.');if(currentUrl===null)check(s.returnUrl===REDIRECT_URL+'#survey-return='+encodeURIComponent(id),'Unsupported survey return URL.');else assertLocalSurveyReturn(s.returnUrl,currentUrl,id);const a=attempts.find(a=>a.sessionId===id);check(a&&a.epoch===s.epoch&&s.economyGeneration===e.generation&&a.offerId===s.offer.id,'Survey session does not match its durable attempt.');check(own(s,'questionPlan')===own(a,'questionPlan')&&(!own(s,'questionPlan')||['version','actualLevel','originalCount','count'].every(k=>s.questionPlan[k]===a.questionPlan[k])),'Survey length snapshot does not match its durable attempt.');check(s.status==='completed'?a.status==='completed'&&e.receipts.some(r=>r.id===id):a.status==='started','Unbanked survey reward. Finish pending surveys first.');}
  for(const a of attempts)if(a.status==='started')check(parsed[SESSION_PREFIX+a.sessionId]?.status==='disqualified','Finish pending surveys and bank their rewards before using cloud saves.');
  const walletModel=requireModel('SU','walletFrom');walletModel.walletFrom(e||walletModel.createEconomy('validation-only'),parsed[STREAK]?.medalsHalf||0,parsed[TASKS]?.earnedMedalsHalf||0,requireModel('PK','medalsHalf').medalsHalf(parsed[PROFILE]));
  return copy(value);
 }
 function assertLocalSurveyReturn(raw,currentUrl,id){
  const base=new URL(currentUrl),url=new URL(raw);check(['https:','http:'].includes(base.protocol)&&url.origin===base.origin&&!url.username&&!url.password&&url.hash==='#survey-return='+encodeURIComponent(id),'Unsupported local survey return URL.');
 }
 function sessionKeys(storage){const keys=[],seen=new Set(),length=storage.length;for(let i=0;i<length;i++){const k=storage.key(i);check(typeof k==='string'&&!seen.has(k),'Browser storage changed during Cloud validation.');seen.add(k);if(k.startsWith(SESSION_PREFIX)){check(sessionKey(k),'Unknown survey storage key.');keys.push(k);}}check(storage.length===length,'Browser storage changed during Cloud validation.');return keys;}

 function capture(storage,options={}){
  const keys={};for(const key of KEYS)keys[key]=storage.getItem(key);const p=keys[PROFILE]===null?null:json(keys[PROFILE],'profile');
  for(const key of sessionKeys(storage)){const raw=storage.getItem(key),s=json(raw,'survey session'),a=p?.economy?.attempts?.find(a=>a.sessionId===key.slice(SESSION_PREFIX.length));if(!a)continue;check(['completed','disqualified'].includes(s.status),'Finish pending surveys and bank their rewards before using cloud saves.');const clean=requireModel('SR','normalizeSession').normalizeSession(s,key.slice(SESSION_PREFIX.length));clean.returnUrl=REDIRECT_URL+'#survey-return='+encodeURIComponent(clean.id);keys[key]=JSON.stringify(clean);}
  return validateSnapshot({version:1,capturedAt:options.capturedAt??Date.now(),keys});
 }
 function put(storage,key,value){if(value===null)storage.removeItem(key);else storage.setItem(key,value);check(storage.getItem(key)===value,'Browser storage did not confirm the save.');}
 function liveImage(storage){return Object.fromEntries([...KEYS,...sessionKeys(storage)].map(k=>[k,storage.getItem(k)]));}
 function completeImage(storage,image){return sessionKeys(storage).every(k=>own(image,k))&&Object.entries(image).every(([k,v])=>storage.getItem(k)===v);}
 function restoreImage(storage,snapshot,currentUrl){
  const desired={...snapshot.keys};for(const key of sessionKeys(storage))if(!own(desired,key))desired[key]=null;
  if(currentUrl)for(const key of Object.keys(desired))if(desired[key]!==null&&sessionKey(key)){
   const s=JSON.parse(desired[key]),url=new URL(currentUrl);check(['http:','https:','file:','content:'].includes(url.protocol)&&!url.username&&!url.password,'Unsafe game restore URL.');url.search='';url.hash='survey-return='+encodeURIComponent(s.id);s.returnUrl=url.href;desired[key]=JSON.stringify(s);
  }
  return desired;
 }
  // UTF-16 keys+values and a conservative margin are an admission estimate,
  // not a portable Web Storage quota probe. Never allocate a dummy key.
  const RESTORE_ESTIMATE_LIMIT=5*1024*1024-64*1024;
 const cloudUnits=(k,v)=>v===null?0:2*(k.length+v.length);
 function restorePeak(storage,variants,ordered=false,omit=null){
  let total=0;const sizes=new Map();
  for(let i=0;i<storage.length;i++){
   const k=storage.key(i);check(typeof k==='string'&&!sizes.has(k),'Browser storage changed during restore sizing.');const v=storage.getItem(k);check(v!==null,'Browser storage changed during restore sizing.');if(!omit||!omit.has(k))sizes.set(k,cloudUnits(k,v));
  }
  if(ordered){
   for(const size of sizes.values())total+=size;let peak=total;
   for(const step of variants){for(const [k,v]of Object.entries(step)){const n=cloudUnits(k,v);total+=n-(sizes.get(k)??0);sizes.set(k,n);}peak=Math.max(peak,total);}
   total=peak;
  }else{
   for(const image of variants)for(const [k,v]of Object.entries(image))sizes.set(k,Math.max(sizes.get(k)??0,cloudUnits(k,v)));
   for(const size of sizes.values())total+=size;
  }
  return total;
 }
 function spaceEstimate(needed,used,freeable=null){
  return {neededUnits:needed,limitUnits:RESTORE_ESTIMATE_LIMIT,neededKB:Math.ceil(needed/1024),limitKB:Math.floor(RESTORE_ESTIMATE_LIMIT/1024),usedUnits:used,usedKB:Math.ceil(used/1024),overKB:Math.ceil(Math.max(0,needed-RESTORE_ESTIMATE_LIMIT)/1024),...(freeable?{freeable}:{})};
 }
 function spaceError(needed,used,freeable=null){
  const est=spaceEstimate(needed,used,freeable);
  return Object.assign(Error('Not enough estimated browser storage to safely keep the backup and both restore images. Restore did not start. Needs '+est.neededKB+' KB; estimated browser limit '+est.limitKB+' KB (currently used '+est.usedKB+' KB; over by '+est.overKB+' KB). Keep your browser data and export a copy.'),{code:'restore-space-estimate',estimate:est});
 }
 function restoreFits(storage,variants,ordered=false){
  const total=restorePeak(storage,variants,ordered);
  if(total>RESTORE_ESTIMATE_LIMIT)throw spaceError(total,restorePeak(storage,[]));
  return total;
 }
 // Compact restore uses the existing local backup as its one durable full
 // preimage. Never discard rollback bytes as banks are replaced. Shrinks first
 // in BOTH directions bound intermediate occupancy by the two endpoint sizes.
 const CLOUD_COMPACT_LIMIT=64*1024,cloudHash=raw=>raw===null?null:requireModel('NFT','digest').digest(JSON.stringify(raw));
 const cloudRawHash=raw=>raw===null||typeof raw==='string'&&/^[a-f0-9]{64}$/.test(raw);
 function cloudWriteOrder(before,after){const delta=([k,v])=>cloudUnits(k,v)-cloudUnits(k,before[k]);return Object.entries(after).filter(([k,v])=>before[k]!==v).sort((a,b)=>delta(a)-delta(b));}
 function cloudOrigin(href){const url=new URL(href);check(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password,'Compact restore needs its original website.');return url.origin;}
 function assertCompactSlot(storage,SS,before,after){
  const m=SS.peek(storage),s=m?.slots[m.active-1];
  if(m===null){
   for(const image of [before,after])if(image){const p=JSON.parse(image.keys[PROFILE]);check(!p?.achievementXp?.host,'Compact restore needs the original slot identity.');}
   return;
  }
  check(s&&s.profileSeen===(before.keys[PROFILE]!==null),'Compact restore needs the original slot and its complete backup.');
  for(const image of [before,after])if(image){const p=JSON.parse(image.keys[PROFILE]);if(p?.achievementXp?.host)requireModel('AX','assertHost').assertHost(p,{id:s.id,generation:s.generation});}
 }
 function otherRestorePending(storage,SS){return [SS.JOURNAL_KEY,'danis-table.tutorial-journal.v1','danis-table.tutorial-journal.commit-marker.v6','danis-table.manual-recovery.journal.v1'].some(k=>storage.getItem(k)!==null);}
 function token(){return root?.crypto?.randomUUID?.()||'restore-'+Date.now()+'-'+Math.random().toString(36).slice(2);}
 function validateLocalBackup(value,currentUrl=root?.location?.href){return value?.version===2?validateSnapshotImage(value,currentUrl??null,true):validateSnapshot(value);}
 function restoreFreeCandidates(storage,SS,metaRaw,oldBackup,backup,steps,basePeak,currentUrl){
  const out=[];let meta=null;try{meta=metaRaw===null?null:SS.peek(storage);}catch(_){meta=null;}
  function add(key,id,units,saving){if(saving>0)out.push({id,key,units,unitsKB:Math.ceil(units/1024),savingUnits:saving,savingKB:Math.ceil(saving/1024)});}
  if(meta){
   const legacyRaw=storage.getItem(SS.MIGRATION_KEY);
   if(legacyRaw!==null){
    let valid=false;try{const b=JSON.parse(legacyRaw);valid=record(b)&&b.version===1&&record(b.keys);}catch(_){}
    if(valid){
     const peak=restorePeak(storage,steps,true,new Set([SS.MIGRATION_KEY]));
     add(SS.MIGRATION_KEY,'legacy-backup',cloudUnits(SS.MIGRATION_KEY,legacyRaw),basePeak-peak);
    }
   }
  }
  if(oldBackup!==null&&oldBackup!==backup){
   let valid=false;try{validateLocalBackup(JSON.parse(oldBackup),currentUrl);valid=true;}catch(_){}
   if(valid){
    const peak=restorePeak(storage,steps,true,new Set([BACKUP_KEY]));
    add(BACKUP_KEY,'previous-backup',cloudUnits(BACKUP_KEY,oldBackup),basePeak-peak);
   }
  }
  return out;
 }
 function freeRestoreSpace(storage,options={}){
  const owner=options.assertOwner;check(typeof owner==='function','Freeing space requires the current writer.');owner();
  const SS=requireModel('SS','peek');check(storage.getItem(JOURNAL_KEY)===null&&!otherRestorePending(storage,SS),'A previous save transaction needs recovery. Keep the existing saves and reload safely.');
  const meta=SS.peek(storage);check(meta,'Space can only be freed after save slots are initialized.');
  const keys=options.keys;check(Array.isArray(keys)&&keys.length>0,'Choose which safe backup to free.');
  const freed=[];
  for(const key of keys){
   if(key===SS.MIGRATION_KEY){
    const raw=storage.getItem(key);check(raw!==null,'That legacy backup is already gone.');
    let b;try{b=JSON.parse(raw);}catch(_){throw Error('The legacy backup is unreadable; keep it and export a copy.');}
    check(record(b)&&b.version===1&&record(b.keys),'The legacy backup is not recognized; keep it and export a copy.');
    owner();storage.removeItem(key);freed.push(key);
   }else if(key===BACKUP_KEY){
    const raw=storage.getItem(key);check(raw!==null,'That local backup is already gone.');
    validateLocalBackup(JSON.parse(raw),options.currentUrl);
    owner();storage.removeItem(key);freed.push(key);
   }else throw Error('That browser item is not safe to free from here.');
  }
  owner();return {ok:true,freed};
 }
 function readBackup(storage,currentUrl=root?.location?.href){
  const raw=storage.getItem(BACKUP_KEY);check(raw!==null,'No pre-restore local backup is available yet.');const exact=validateLocalBackup(JSON.parse(raw),currentUrl);
  if(exact.version===1)return exact;
  check(exact.keys[PROFILE]!==null,'The local backup marks an empty slot before import. There is no previous player progress to restore.');
  const keys={...exact.keys};
  for(const key of Object.keys(keys))if(sessionKey(key)){const session=JSON.parse(keys[key]);session.returnUrl=REDIRECT_URL+'#survey-return='+encodeURIComponent(session.id);keys[key]=JSON.stringify(session);}
  return validateSnapshot({...exact,version:1,keys});
 }

 // Rebinding is an explicit administration projection, never an earning source.
 function selectedAchievementSlot(storage,requireCurrent=true){
  const SS=requireModel('SS','peek'),meta=SS.peek(storage),slot=meta?.slots[meta.active-1];check(slot&&(!requireCurrent||slot.profileSeen===true)&&storage.getItem(SS.JOURNAL_KEY)===null,'A confirmed current slot is required for achievement repair.');return {id:meta.active,generation:slot.generation};
 }
 function bindRestoredAchievement(snapshot,slot){
  const profile=JSON.parse(snapshot.keys[PROFILE]),host=profile.achievementXp?.host;
  if(!host||host.slot===slot.id&&host.generation===slot.generation)return snapshot;
  const AX=requireModel('AX','rebind'),next=AX.rebind(profile,slot),keys={...snapshot.keys,[PROFILE]:JSON.stringify(next)};
  // Do not reserialize noncanonical inputs where unrelated raw bytes would change.
  check(JSON.stringify(profile)===snapshot.keys[PROFILE],'Achievement repair needs an exact native PROFILE image.');
  if(keys[RUN]!==null){const run=JSON.parse(keys[RUN]);check(JSON.stringify(run)===keys[RUN],'Achievement repair needs an exact native RUN image.');if(run._potionProfile&&run._potionProfile.achievementXp)run._potionProfile.achievementXp.host=copy(next.achievementXp.host);keys[RUN]=JSON.stringify(run);}
  return validateSnapshot({...snapshot,keys});
 }
 // Read-only, fixed to the selected CURRENT image. APP owns locks and commit.
 function currentAchievementRepair(storage){
  const slot=selectedAchievementSlot(storage),SS=requireModel('SS','snapshot');SS.assertNoPendingSurvey(SS.snapshot(storage));
  check(storage.getItem(JOURNAL_KEY)===null&&!otherRestorePending(storage,SS),'An existing save journal needs recovery first.');
  const before=validateSnapshot(capture(storage)),p=JSON.parse(before.keys[PROFILE]);
  check(p.faucetChatAuthority?.phase!=='reserved'&&!p.passiveXp?.pokerTick,'Finish pending native work before repairing achievement XP.');
  return {before:before.keys,after:bindRestoredAchievement(before,slot).keys};
 }
 function restore(storage,snapshot,options={}){
  const owner=options.assertOwner,SS=requireModel('SS','peek');check(typeof owner==='function','Safe Cloud restore requires the current writer.');owner();
  check(storage.getItem(JOURNAL_KEY)===null&&!otherRestorePending(storage,SS),'A previous save transaction needs recovery. Keep the existing saves and reload safely.');
  let after=validateSnapshot(snapshot);
  const live=liveImage(storage),meta=storage.getItem(SS.META_KEY),rankIndex=storage.getItem(rankCoins.bank),oldBackup=storage.getItem(BACKUP_KEY),oldReset=storage.getItem(RESET_KEY),nextReset=token();
  const slot=meta===null?null:selectedAchievementSlot(storage,false);
  const rankRaw=rankCoins.restored(after.keys[PROFILE],live[PROFILE],rankIndex,slot);
  if(rankRaw!==after.keys[PROFILE])after={...after,keys:{...after.keys,[PROFILE]:rankRaw}};
  if(options.bindSelectedAchievement===true)after=bindRestoredAchievement(after,slot??selectedAchievementSlot(storage,false));
  const target=restoreImage(storage,after,options.currentUrl);
  // New journals carry the exact pre/post bytes. Version 2 is local-only and
  // needed when terminal survey URLs differ from the portable export image.
  const empty=live[PROFILE]===null,localSurveys=Object.keys(target).some(sessionKey),version=empty||localSurveys?2:1,loc=version===2?options.currentUrl??null:null;
   const selected=version===2?SS.peek(storage):null,sp=selected?.slots[selected.active-1];
   if(version===2)check(loc&&sp&&sp.profileSeen===!empty,'Local restore needs its exact original slot and complete before image.');
   const before=validateSnapshotImage({version,capturedAt:Date.now(),keys:live},loc,empty);
  const terminal=Object.fromEntries(Object.entries(target).filter(([k,v])=>!sessionKey(k)||v!==null));
  after=validateSnapshotImage({...after,version,keys:terminal},loc);
  const backup=JSON.stringify(before),pair={version,before,after,...(version===2?{slot:{id:sp.id,generation:sp.generation,profileSeen:sp.profileSeen}}:{})};
  let prepared=JSON.stringify({...pair,phase:'prepared'}),committed=JSON.stringify({...pair,phase:'committed'}),compact=false;
  for(const k of Object.keys(target))if(!own(live,k))live[k]=null;

  const shadow={...live};
  let journal=null,keptBackup=oldBackup,reset=oldReset,attempted=false,writeBanks=false;
  function fence(){
   owner();check(storage.getItem(SS.META_KEY)===meta&&storage.getItem(rankCoins.bank)===rankIndex&&!otherRestorePending(storage,SS)&&storage.getItem(BACKUP_KEY)===keptBackup&&storage.getItem(JOURNAL_KEY)===journal&&storage.getItem(RESET_KEY)===reset&&completeImage(storage,shadow),'The Cloud restore owner or before/after image changed.');
  }
  const usedUnits=restorePeak(storage,[]),fullSteps=[{[BACKUP_KEY]:backup,[JOURNAL_KEY]:prepared,[RESET_KEY]:nextReset},target,{[JOURNAL_KEY]:committed}];
  let writes=cloudWriteOrder(live,target),admitted=false;
  try{restoreFits(storage,fullSteps,true);admitted=true;}
  catch(error){
   if(error.code!=='restore-space-estimate')throw error;
   let bestSteps=fullSteps,bestPeak=restorePeak(storage,fullSteps,true);
   if(root?.TextEncoder&&options.currentUrl&&oldReset!==nextReset){
    let slotOk=true;try{assertCompactSlot(storage,SS,before,after);}catch(_){slotOk=false;}
    if(slotOk){
     const frame={version:3,imageVersion:version,origin:cloudOrigin(options.currentUrl),meta:meta===null?null:cloudHash(meta),registry:cloudHash(rankIndex),backup:cloudHash(backup),resetBefore:oldReset,resetAfter:nextReset,after:Object.fromEntries(Object.entries(target).map(([k,v])=>[k,cloudHash(v)]))};
     const cprepared=JSON.stringify({...frame,phase:'prepared'}),ccommitted=JSON.stringify({...frame,phase:'committed'});
     if(ccommitted.length<=CLOUD_COMPACT_LIMIT){
      // Reserve the larger reset and the larger journal across both routes. A
      // bulk target step is safe precisely because actual writes shrink first.
      const largerReset=(oldReset?.length??0)>nextReset.length?oldReset:nextReset;
      const compactSteps=[{[BACKUP_KEY]:backup,[JOURNAL_KEY]:ccommitted,[RESET_KEY]:largerReset},target];
      const compactPeak=restorePeak(storage,compactSteps,true);
      if(compactPeak<=RESTORE_ESTIMATE_LIMIT){prepared=cprepared;committed=ccommitted;compact=true;admitted=true;}
      else if(compactPeak<bestPeak){bestSteps=compactSteps;bestPeak=compactPeak;}
     }
    }
   }
   if(!admitted){
    const freeable=restoreFreeCandidates(storage,SS,meta,oldBackup,backup,bestSteps,bestPeak,options.currentUrl);
    throw spaceError(bestPeak,usedUnits,freeable);
   }
  }
  fence();
  options.onReady?.();fence();
  try{
   attempted=true;put(storage,BACKUP_KEY,backup);keptBackup=backup;fence();
   put(storage,JOURNAL_KEY,prepared);journal=prepared;fence();
   put(storage,RESET_KEY,nextReset);reset=nextReset;fence();writeBanks=true;
   for(const [key,raw]of writes)if(shadow[key]!==raw){fence();put(storage,key,raw);shadow[key]=raw;}
   fence();put(storage,JOURNAL_KEY,committed);journal=committed;fence();
   put(storage,JOURNAL_KEY,null);journal=null;fence();return {ok:true};
  }catch(error){
   // Only an exactly witnessed PREPARED image may be rolled back. If a
   // read-back/owner check failed, don't guess at the persisted phase or bytes.
   try{
    fence();
    if(journal===prepared){
     for(const [key,raw]of cloudWriteOrder(shadow,live))if(shadow[key]!==raw){fence();put(storage,key,raw);shadow[key]=raw;}
     if(reset!==oldReset){fence();put(storage,RESET_KEY,oldReset);reset=oldReset;fence();}
     fence();put(storage,JOURNAL_KEY,null);journal=null;fence();
    }
    if(journal===null&&!writeBanks)throw Object.assign(Error('Browser storage could not confirm the restore backup or journal. No progress was replaced.'),{safePrewrite:true});
    if(journal===null)throw Object.assign(Error('Restore did not finish. The original save was confirmed and the local backup was kept.'),{safeRollback:true});
   }catch(state){if(state.safePrewrite||state.safeRollback)throw state;}
   throw Object.assign(Error('Restore could not be confirmed. Keep browser data and the local backup. Reload safely to check the retained journal.'),{reloadRequired:attempted});
  }
 }
 function recoverCompactCloud(storage,options,SS,j,raw,metaRaw,resetRaw,backupRaw){
  fields(j,['version','imageVersion','origin','meta','registry','backup','resetBefore','resetAfter','after','phase'],'compact Cloud journal');
  const registry=storage.getItem(rankCoins.bank);
  check(raw.length<=CLOUD_COMPACT_LIMIT&&JSON.stringify(j)===raw&&[1,2].includes(j.imageVersion)&&['prepared','committed'].includes(j.phase)&&options.currentUrl&&cloudOrigin(options.currentUrl)===j.origin&&(metaRaw===null?j.meta===null:j.meta===cloudHash(metaRaw))&&j.registry===cloudHash(registry)&&backupRaw!==null&&j.backup===cloudHash(backupRaw),'Compact Cloud recovery no longer matches its owner, registry or exact backup.');
  check((j.resetBefore===null||typeof j.resetBefore==='string')&&typeof j.resetAfter==='string'&&j.resetAfter.length>0&&j.resetBefore!==j.resetAfter&&(resetRaw===j.resetAfter||j.phase==='prepared'&&resetRaw===j.resetBefore),'Compact Cloud reset witness changed.');
  check(record(j.after)&&KEYS.every(k=>own(j.after,k))&&Object.entries(j.after).every(([k,v])=>(KEYS.includes(k)||sessionKey(k))&&cloudRawHash(v))&&j.after[PROFILE]!==null,'Invalid compact Cloud bank witnesses.');
  const url=j.imageVersion===2?options.currentUrl:null,before=validateSnapshotImage(JSON.parse(backupRaw),url,j.imageVersion===2);
  check(Object.keys(before.keys).every(k=>own(j.after,k))&&sessionKeys(storage).every(k=>own(j.after,k)),'A foreign Cloud bank was found. All saves were kept.');
  const shadow=Object.fromEntries(Object.keys(j.after).map(k=>[k,storage.getItem(k)])),initialBefore=Object.fromEntries(Object.keys(j.after).map(k=>[k,before.keys[k]??null]));
  const isCommitted=j.phase==='committed';let reset=resetRaw;
  for(const [k,v]of Object.entries(shadow))check((!isCommitted&&v===initialBefore[k])||cloudHash(v)===j.after[k],'A compact Cloud bank did not match its saved witness. All saves were kept.');
  const after=isCommitted?validateSnapshotImage({version:j.imageVersion,capturedAt:before.capturedAt,keys:Object.fromEntries(Object.entries(shadow).filter(([k,v])=>!sessionKey(k)||v!==null))},url):null;
  assertCompactSlot(storage,SS,before,after);
  function fence(journal){
   options.assertOwner();check(storage.getItem(JOURNAL_KEY)===journal&&storage.getItem(BACKUP_KEY)===backupRaw&&storage.getItem(SS.META_KEY)===metaRaw&&storage.getItem(rankCoins.bank)===registry&&storage.getItem(RESET_KEY)===reset&&!otherRestorePending(storage,SS)&&completeImage(storage,shadow),'Compact Cloud recovery witnesses changed. All recovery evidence was kept.');
  }
  fence(raw);let rewritten=false;
  if(!isCommitted){
   for(const [k,v]of cloudWriteOrder(shadow,initialBefore)){fence(raw);put(storage,k,v);shadow[k]=v;rewritten=true;}
   if(reset!==j.resetBefore){fence(raw);put(storage,RESET_KEY,j.resetBefore);reset=j.resetBefore;rewritten=true;}
  }
  fence(raw);put(storage,JOURNAL_KEY,null);fence(null);
  return {recovered:true,phase:j.phase,retiredWithoutRewrite:!rewritten};
 }
 // Retire an already applied image without allocating a new reset marker
 // or rewriting banks. An incomplete image needs separate recovery, never a
 // blind quota retry or removal of the only complete recovery copy.
 function recoverJournal(storage,options={}){
  const raw=storage.getItem(JOURNAL_KEY);
  if(options.expectedJournal!==undefined)check(raw===options.expectedJournal,'The pending Cloud journal changed before recovery.');
  if(raw===null)return {recovered:false};
  const owner=options.assertOwner;check(typeof owner==='function','Safe Cloud journal recovery requires the current writer.');owner();
  const SS=requireModel('SS','peek');
  const metaRaw=storage.getItem(SS.META_KEY),resetRaw=storage.getItem(RESET_KEY),backupRaw=storage.getItem(BACKUP_KEY);
  function fence(journal){
   owner();check(storage.getItem(JOURNAL_KEY)===journal&&storage.getItem(BACKUP_KEY)===backupRaw&&storage.getItem(SS.META_KEY)===metaRaw&&storage.getItem(RESET_KEY)===resetRaw&&!otherRestorePending(storage,SS),'Cloud recovery witnesses changed or another recovery is pending.');
  }
  fence(raw);let j;
  try{j=JSON.parse(raw);}catch(_){throw Error('Cloud recovery journal is unreadable.');}
  if(j?.version===3)return recoverCompactCloud(storage,options,SS,j,raw,metaRaw,resetRaw,backupRaw);
  fields(j,j?.version===2?['version','phase','before','after','slot']:['version','phase','before','after'],'restore journal');check([1,2].includes(j.version)&&['prepared','committed'].includes(j.phase),'Unsupported Cloud recovery journal.');
  const localUrl=j.version===2?options.currentUrl??null:null;
  check(j.version===1||localUrl!==null,'The local Cloud journal needs its original origin.');
  validateSnapshotImage(j.before,localUrl,j.version===2);validateSnapshotImage(j.after,localUrl);
  check(backupRaw!==null&&backupRaw===JSON.stringify(j.before),'The durable Cloud backup does not match the verified before image.');
  const chosen=j.phase==='committed'?j.after:j.before,profile=JSON.parse(chosen.keys[PROFILE]),meta=SS.peek(storage);
  if(j.version===2){
    fields(j.slot,['id','generation','profileSeen'],'local restore slot');const s=meta?.slots[meta.active-1];
    check(s&&Object.keys(j.slot).length===3&&s.id===j.slot.id&&s.generation===j.slot.generation&&s.profileSeen===j.slot.profileSeen&&s.profileSeen===(j.before.keys[PROFILE]!==null),'The local restore no longer belongs to the confirmed slot.');
   }else if(meta)check(meta.slots[meta.active-1].profileSeen===true,'The selected slot has no confirmed PROFILE presence.');
   if(profile?.achievementXp?.host){check(meta,'The Cloud image needs its original slot identity.');requireModel('AX','assertHost').assertHost(profile,{id:meta.active,generation:meta.slots[meta.active-1].generation});}
  fence(raw);
  if(!completeImage(storage,chosen.keys))throw Object.assign(Error('The journal’s selected save does not exactly match the saved banks.'),{code:'cloud-image-mismatch'});
  fence(raw);check(completeImage(storage,chosen.keys),'The local save changed before Cloud recovery.');
  storage.removeItem(JOURNAL_KEY);
  fence(null);check(completeImage(storage,chosen.keys),'The local save changed while finishing Cloud recovery.');
  return {recovered:true,phase:j.phase,retiredWithoutRewrite:true};
 }
 const CALLBACK_NAME=/^(?:access_token|refresh_token|provider_token|provider_refresh_token|id_token|token|token_hash|expires_in|expires_at|token_type|type|error|error_code|error_description|code|code_challenge|code_challenge_method|code_verifier|state|password|new_password|password_confirmation|recovery_token|authorization|apikey|api_key|client_secret)$/i;
 const AUTH_ERRORS=Object.freeze({invalid_credentials:'Email or password is incorrect. Try again or use Forgot password.',email_not_confirmed:'Confirm your email first, then log in with your password.',otp_expired:'This recovery link has expired or was already used. Request a new reset link.',bad_jwt:'This reset link is invalid or expired. Request a new reset link.',session_not_found:'This account session expired. Log in again or request a new reset link.',refresh_token_not_found:'This account session expired. Log in again.',refresh_token_already_used:'This account session expired. Log in again.',weak_password:'Choose a stronger password with at least 6 characters.',same_password:'Choose a new password different from the current password.',over_request_rate_limit:'Too many requests. Wait a little before trying again.',over_email_send_rate_limit:'Too many email requests. Wait a little before requesting a new reset link.',email_address_invalid:'Enter a valid email address.',user_banned:'Account access is unavailable. Contact account support.'});
 const recoveryCallbacks=new WeakMap(),FRESH_LINK='Request a new reset link. Recovery links are kept only in this tab; reloading or closing it discards them.';
 function callbackResult(kind,message='',extra={}){return Object.freeze({handled:kind!=='none',kind,message,...extra});}
 function decodeClaims(part){return JSON.parse(atob(part.replace(/-/g,'+').replace(/_/g,'/')));}
 function recoveryToken(params,now){
  const access=params.get('access_token'),refresh=params.get('refresh_token');
  check(typeof access==='string'&&access.length<=16000&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(access),'Invalid reset link.');
  check(typeof refresh==='string'&&/^[A-Za-z0-9_-]{8,1024}$/.test(refresh),'Invalid reset link.');
  const [head,payload]=access.split('.'),header=decodeClaims(head),claims=decodeClaims(payload),seconds=Math.floor(now()/1000);
  check(record(header)&&['HS256','RS256','ES256','EdDSA'].includes(header.alg)&&(!header.typ||header.typ==='JWT'),'Invalid reset link.');
  check(record(claims)&&claims.iss===URL_BASE+'/auth/v1'&&claims.role==='authenticated'&&(claims.aud==='authenticated'||Array.isArray(claims.aud)&&claims.aud.includes('authenticated'))&&uuid(claims.sub),'Invalid reset link.');
  check(count(claims.exp)&&claims.exp>seconds&&claims.exp<=seconds+86400&&(!own(claims,'iat')||count(claims.iat)&&claims.iat<=seconds+60)&&(!own(claims,'nbf')||count(claims.nbf)&&claims.nbf<=seconds),'Expired reset link.');
  for(const name of ['expires_in','expires_at'])if(params.has(name)){const raw=params.get(name);check(/^[0-9]{1,12}$/.test(raw),'Invalid reset link.');const n=Number(raw);check(name==='expires_in'?n>0&&n<=86400:n===claims.exp,'Invalid reset link.');}
  check(!params.has('token_type')||params.get('token_type')==='bearer','Invalid reset link.');
  // Claims are syntax/expiry gates, NOT identity: explicit /user verifies them.
  // Refresh material is validated then discarded; recovery never becomes a session.
  return {access,expiresAt:claims.exp,subject:claims.sub};
 }
 function captureAuthCallback(location=root?.location,history=root?.history,options={}){
  let early=false,cleanupFailed=false;
  if(location===root?.location&&typeof root?.__BO_TAKE_AUTH_CALLBACK__==='function')root.__BO_TAKE_AUTH_CALLBACK__((href,clean)=>{early=true;cleanupFailed=!clean;location={href};});
  if(cleanupFailed)return callbackResult('invalid','The email link could not be removed from the address. Close this tab and request a new reset link.',{cleanupFailed:true});
  if(!location)return callbackResult('none');
  let url;try{url=new URL(location.href)}catch(_){return callbackResult('invalid','Invalid email link. '+FRESH_LINK,{cleanupFailed:true});}
  const hash=new URLSearchParams(url.hash.slice(1).replace(/^[?/]+/,'')),query=new URLSearchParams(url.search),callback=early||[...query.keys(),...hash.keys()].some(k=>CALLBACK_NAME.test(k));
  if(!callback)return callbackResult('none');
  const originalHash=url.hash;
  try{url.hash='';if(options.preserveQuery){for(const k of [...url.searchParams.keys()])if(CALLBACK_NAME.test(k))url.searchParams.delete(k);}else url.search='';check(typeof history?.replaceState==='function','URL cleanup unavailable.');history.replaceState(null,'',url.pathname+url.search);}catch(_){return callbackResult('invalid','The email link could not be removed from the address. Close this tab and request a new reset link.',{cleanupFailed:true});}
  if([...query.keys(),...hash.keys()].some(k=>/^code(?:_challenge(?:_method)?|_verifier)?$/i.test(k)))return callbackResult('unsupported','Code / PKCE email links are not supported in this build. '+FRESH_LINK);
  if([...query.keys(),...hash.keys()].some(k=>/^error(?:_code|_description)?$/i.test(k))){const code=hash.get('error_code')||query.get('error_code');return callbackResult('invalid',(Object.hasOwn(AUTH_ERRORS,code)?AUTH_ERRORS[code]:'This email link was denied, is invalid, or has expired. '+FRESH_LINK));}
  const type=hash.get('type')||query.get('type');
  if(type!=='recovery')return callbackResult(['signup','confirmation','email'].includes(type)?'confirmation':'invalid',type&&['signup','confirmation','email'].includes(type)?'Email confirmation link received. Log in normally with your password; no account was signed in.':'This link cannot reset your password. Log in normally, or '+FRESH_LINK);
  try{
   const target=new URL(REDIRECT_URL),allowed=['access_token','refresh_token','expires_in','expires_at','token_type','type'];
   check(url.protocol==='https:'&&url.origin===target.origin&&url.pathname===target.pathname&&!url.username&&!url.password&&!/^#[?/]/.test(originalHash),'Invalid reset location.');
   check(![...query.keys()].some(k=>CALLBACK_NAME.test(k))&&[...hash.keys()].every(k=>allowed.includes(k)&&hash.getAll(k).length===1),'Invalid reset callback.');
   const tokens=recoveryToken(hash,options.now||Date.now),result=callbackResult('recovery','Password recovery link received. Verify the account before choosing a new password. '+FRESH_LINK);
   if(!options.discard)recoveryCallbacks.set(result,tokens);return result;
  }catch(_){return callbackResult('invalid','This reset link is malformed, expired, or was already used. '+FRESH_LINK);}
 }
 // Historical boolean API discards recovery material and preserves safe query keys.
 function cleanAuthCallback(location=root?.location,history=root?.history){return captureAuthCallback(location,history,{discard:true,preserveQuery:true}).handled;}
 function createClient(options={}){
  const storage=options.storage||root?.localStorage,fetcher=options.fetch||((...args)=>root.fetch(...args)),now=options.now||Date.now,timeoutMs=Math.max(10,Math.min(options.timeoutMs||12000,30000));
  let captured=options.recovery&&recoveryCallbacks.get(options.recovery);if(options.recovery)recoveryCallbacks.delete(options.recovery);
  let generation=0,verified=null,working=0,warning=options.recovery?.message||'',controllers=new Set(),recovery=captured?{...captured,user:null}:null,recoveryMode=!!captured||['invalid','unsupported'].includes(options.recovery?.kind),recoveryStage=captured?'link':recoveryMode?'failed':'none',writeDispatched=false;
  if(captured)captured.access='';captured=null;
  function clearRecovery(){if(recovery){recovery.access='';recovery.user=null;}recovery=null;}
  const uncertain='The password update may have reached the service. Try logging in with the new password, or request a new reset link.';
  const cancelled=()=>Object.assign(new Error('Account action cancelled. Please try again.'),{code:'cancelled'}),status=()=>({signedIn:!!verified,user:verified?{...verified}:null,pending:working>0,message:warning,revision:generation,recovery:{active:recoveryMode,stage:recoveryStage,canVerify:!!recovery?.access,user:recovery?.user?{...recovery.user}:null}});
  function emit(){options.onChange?.(status())}
  function invalidate(){generation++;for(const c of controllers)c.abort();controllers.clear();verified=null;warning=writeDispatched?uncertain:'';clearRecovery();recoveryMode=false;recoveryStage='none';emit();return generation;}
  function assertGeneration(g){if(g!==generation)throw cancelled();}
  function noRecovery(){check(!recoveryMode,'Finish or cancel password recovery before using account or cloud saves.');}
  function failRecovery(message,g){if(g!==generation)return;clearRecovery();recoveryMode=true;recoveryStage='failed';warning=message.includes('new reset link')?message:message+' '+FRESH_LINK;emit();}
  function assertRecovery(g,r){assertGeneration(g);check(recoveryMode&&r&&recovery===r&&r.access,'Recovery is unavailable. '+FRESH_LINK);if(r.expiresAt<=Math.floor(now()/1000)){failRecovery('This recovery link has expired.',g);throw new Error('This recovery link has expired. '+FRESH_LINK);}}
  function emailAddress(email){check(typeof email==='string'&&email.trim().length<=320&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),'Enter a valid email address.');return email.trim();}
  function passwordValue(password){check(typeof password==='string'&&password.length>=6&&password.length<=1024,'Use a password with at least 6 characters.');return password;}
  function accountIdentity(value){check(record(value)&&uuid(value.id)&&typeof value.email==='string'&&value.email.length<=320&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email),'Account identity could not be verified.');return {id:value.id,email:value.email};}
  function readSession(){let s;try{const raw=storage.getItem(SESSION_KEY);if(raw===null)return null;s=JSON.parse(raw)}catch(_){throw new Error('Account session storage is unavailable. Log in again.');}check(record(s)&&s.version===1&&typeof s.access_token==='string'&&s.access_token.length>0&&s.access_token.length<=16000&&typeof s.refresh_token==='string'&&s.refresh_token.length>0&&s.refresh_token.length<=16000&&count(s.expires_at),'Saved account session is invalid. Log out, then log in again.');return {version:1,access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at};}
  function tokens(s){check(record(s)&&typeof s.access_token==='string'&&s.access_token.length>0&&typeof s.refresh_token==='string'&&s.refresh_token.length>0,'The server did not return an account session.');const expiry=count(s.expires_at)?s.expires_at:Math.floor(now()/1000)+(Number.isFinite(s.expires_in)?s.expires_in:3600);check(count(expiry),'Invalid account expiry.');return {version:1,access_token:s.access_token,refresh_token:s.refresh_token,expires_at:expiry};}
  async function request(path,{method='GET',body,access,g,maxBytes=MAX_BYTES*2+200000,prefer}={}){
   assertGeneration(g);const controller=new AbortController();controllers.add(controller);let timer;const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('Cloud request timed out. Your local progress is safe.'));},timeoutMs)});
   const headers={apikey:PUBLIC_KEY,'Content-Type':'application/json'};if(access)headers.Authorization='Bearer '+access;if(prefer)headers.Prefer=prefer;
   try{const response=await Promise.race([Promise.resolve().then(()=>{assertGeneration(g);return fetcher(URL_BASE+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});}),timeout]);assertGeneration(g);const text=await Promise.race([response.text(),timeout]);assertGeneration(g);check(text.length<=maxBytes,'Cloud response is too large.');let data=null;try{data=text?JSON.parse(text):null}catch(_){throw new Error('The cloud returned an unreadable response.');}if(!response.ok){const messages={400:'Invalid account details or cloud request.',401:'Session expired or login details are incorrect.',403:'Cloud access denied. Confirm your email and check account access.',409:'The cloud save changed. Check it before retrying.',429:'Too many requests. Wait a little before trying again.'},rawCode=typeof data?.code==='string'?data.code:data?.error_code,auth=path.startsWith('/auth/'),allowed=auth&&typeof rawCode==='string'&&own(AUTH_ERRORS,rawCode);if(path.startsWith('/auth/v1/recover?')&&['user_not_found','email_not_found'].includes(rawCode))return null;throw Object.assign(new Error(allowed?AUTH_ERRORS[rawCode]:messages[response.status]||'Cloud service unavailable. Your local progress is safe.'),{status:response.status,...(allowed?{code:rawCode}:{})});}return data;}
   catch(error){assertGeneration(g);if(error.status||/timed out|too large|unreadable/.test(error.message))throw error;throw new Error('Could not connect to cloud saves. Check your connection; local progress is safe.');}
   finally{clearTimeout(timer);controllers.delete(controller);}
  }
  async function operation(fn){working++;warning=writeDispatched?uncertain:'';emit();try{return await fn()}catch(e){if(e.code!=='cancelled'&&recoveryStage!=='failed')warning=e.message;throw e}finally{working--;emit();}}
  function saveSession(s,g){assertGeneration(g);try{storage.setItem(SESSION_KEY,JSON.stringify(s))}catch(_){throw new Error('Account session could not be saved. Enable browser storage and log in again.');}}
  function assertSession(s,g){assertGeneration(g);const latest=readSession();if(!latest||latest.access_token!==s.access_token||latest.refresh_token!==s.refresh_token){invalidate();throw cancelled();}}
  async function refresh(s,g){const fresh=tokens(await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:s.refresh_token},g}));assertSession(s,g);saveSession(fresh,g);return fresh;}
  async function user(s,g){let value=await request('/auth/v1/user',{access:s.access_token,g});check(record(value)&&uuid(value.id)&&typeof value.email==='string'&&value.email.length<=320,'Account identity could not be verified.');assertGeneration(g);verified={id:value.id,email:value.email};emit();return s;}
  async function ensure(g){let s=readSession();check(s,'Log in before using cloud saves.');if(s.expires_at<=Math.floor(now()/1000)+30)s=await refresh(s,g);try{await user(s,g);assertSession(s,g);return s}catch(error){if(error.status!==401)throw error;s=await refresh(s,g);await user(s,g);assertSession(s,g);return s;}}
  async function requestPasswordReset(email){
   const body={email:emailAddress(email)},g=invalidate();
   return operation(async()=>{await request('/auth/v1/recover?redirect_to='+encodeURIComponent(REDIRECT_URL),{method:'POST',body,g});assertGeneration(g);warning='If an account exists for that email, a reset link has been requested. Check your inbox and spam folder; email delivery and limits depend on the service. '+FRESH_LINK;emit();return {requested:true};});
  }
  async function verifyRecovery(){
   const g=generation,r=recovery;assertRecovery(g,r);check(working===0,'Wait for the current recovery action.');
   return operation(async()=>{try{const identity=accountIdentity(await request('/auth/v1/user',{access:r.access,g}));assertRecovery(g,r);check(identity.id===r.subject,'The recovery account could not be verified. '+FRESH_LINK);r.user=identity;recoveryStage='verified';warning='Verified account: '+identity.email+'. Confirm this account before setting a new password.';emit();return {user:{...identity}};}catch(error){if(error.code!=='cancelled')failRecovery(error.message,g);throw error;}});
  }
  async function updatePassword(password,matchingPassword,{confirmed=false,expectedUserId}={}){
   const g=generation,r=recovery;assertRecovery(g,r);check(working===0,'Wait for the current recovery action.');passwordValue(password);check(password===matchingPassword,'The new passwords must match.');check(confirmed===true&&r.user&&r.user.id===expectedUserId,'Verify and confirm the recovery account before changing its password.');
   const agreed={...r.user};
   return operation(async()=>{try{
    const identity=accountIdentity(await request('/auth/v1/user',{access:r.access,g}));assertRecovery(g,r);check(identity.id===r.subject&&identity.id===agreed.id&&identity.email===agreed.email,'The verified recovery account changed. '+FRESH_LINK);
    // A second explicit identity check finishes before the only password write.
    writeDispatched=true;await request('/auth/v1/user',{method:'PUT',body:{password},access:r.access,g});assertRecovery(g,r);
    clearRecovery();recoveryMode=false;recoveryStage='complete';warning='Password updated. Now log in normally with your new password. No game progress was transferred; any existing account session was left untouched.';emit();return {updated:true};
   }catch(error){if(error.code!=='cancelled'){const message=writeDispatched?uncertain:error.message;failRecovery(message,g);if(writeDispatched)throw Object.assign(new Error(message),{status:error.status,code:error.code});}throw error;}finally{writeDispatched=false;password='';matchingPassword='';}});
  }
  function credentials(email,password){return {email:emailAddress(email),password:passwordValue(password)};}
  async function login(email,password){noRecovery();const body=credentials(email,password),g=invalidate();storage.removeItem(SESSION_KEY);return operation(async()=>{const s=tokens(await request('/auth/v1/token?grant_type=password',{method:'POST',body,g}));await user(s,g);saveSession(s,g);return status();});}
  async function signup(email,password){noRecovery();const body=credentials(email,password),g=invalidate();storage.removeItem(SESSION_KEY);return operation(async()=>{await request('/auth/v1/signup?redirect_to='+encodeURIComponent(REDIRECT_URL),{method:'POST',body,g});assertGeneration(g);warning='Check your email to confirm your account, then return here and log in. Signing up does not upload any progress.';emit();return {confirmationRequired:true};});}
  async function logout(){let s;try{s=readSession()}catch(_){}const g=invalidate();storage.removeItem(SESSION_KEY);return operation(async()=>{if(s)try{await request('/auth/v1/logout',{method:'POST',access:s.access_token,g})}catch(error){if(error.code==='cancelled')throw error;warning=(writeDispatched?uncertain+' ':'')+'Logged out on this device. The server could not be reached.';}return status();});}
  async function resume(){noRecovery();const g=generation;return operation(async()=>{if(!readSession())return status();await ensure(g);return status();});}
  async function download(){noRecovery();const g=generation;return operation(async()=>{const s=await ensure(g),id=verified.id;const rows=await request('/rest/v1/cloud_saves?user_id=eq.'+encodeURIComponent(id)+'&select=user_id,data,updated_at&limit=1',{access:s.access_token,g});check(Array.isArray(rows)&&rows.length<=1,'Invalid cloud save response.');assertSession(s,g);if(!rows.length)return null;check(rows[0].user_id===id,'Cloud save account mismatch.');return {snapshot:validateSnapshot(rows[0].data),updatedAt:typeof rows[0].updated_at==='string'?rows[0].updated_at:null,userId:id,revision:g};});}
  async function upload(snapshot,{overwriteConfirmed=false,expectedUserId,expectedUpdatedAt}={}){noRecovery();const data=validateSnapshot(snapshot),g=generation;return operation(async()=>{const s=await ensure(g),id=verified.id;check(!expectedUserId||expectedUserId===id,'The account changed. Confirm the cloud save again.');const path='/rest/v1/cloud_saves?user_id=eq.'+encodeURIComponent(id);const rows=await request(path+'&select=user_id,updated_at&limit=1',{access:s.access_token,g});assertSession(s,g);check(Array.isArray(rows)&&rows.length<=1&&(!rows.length||rows[0].user_id===id),'Invalid cloud save ownership.');if(rows.length&&!overwriteConfirmed)return {needsConfirmation:true,userId:id,updatedAt:rows[0].updated_at||null,revision:g};const updated_at=new Date(now()).toISOString();if(rows.length){check(typeof expectedUpdatedAt==='string'&&rows[0].updated_at===expectedUpdatedAt,'The cloud save changed on another device. Start Save to Cloud again and confirm the newer save.');const saved=await request(path+'&updated_at=eq.'+encodeURIComponent(expectedUpdatedAt),{method:'PATCH',access:s.access_token,body:{data,updated_at},prefer:'return=representation',g});check(Array.isArray(saved)&&saved.length===1&&saved[0].user_id===id,'The cloud save changed. Nothing was overwritten; request a fresh confirmation.');}else {check(!overwriteConfirmed,'The cloud save changed. Start Save to Cloud again.');await request(path,{method:'POST',access:s.access_token,body:{user_id:id,data,updated_at},prefer:'return=minimal',g});}assertSession(s,g);return {ok:true,userId:id};});}
  const onStorage=e=>{if(e.key===SESSION_KEY||e.key===null)invalidate();};root?.addEventListener('storage',onStorage);
  return Object.freeze({status,viewBusy:()=>working>0||recoveryMode===true,login,signup,logout,resume,upload,download,requestPasswordReset,verifyRecovery,updatePassword,cancel:invalidate,destroy:()=>{invalidate();root?.removeEventListener('storage',onStorage)}});
 }
  const api=Object.freeze({URL_BASE,PUBLIC_KEY,REDIRECT_URL,KEYS,SESSION_PREFIX,SESSION_KEY,BACKUP_KEY,JOURNAL_KEY,RESET_KEY,MAX_BYTES,playerRank,rankCoins,bindRankRewards,capture,validateBank,clearBankCache,mirrorCached,validateMirrors,validateGameSpeed,prepareNativeCore,prepareNativeAux,validateAuxTransition,validateCoreSourceImage,validateCoreSourceTarget,validateCoreSourceTransition,validateSnapshot,currentAchievementRepair,restore,freeRestoreSpace,recoverJournal,readBackup,validateLocalBackup,createClient,cleanAuthCallback,captureAuthCallback});
 storedJSON?.registerHistoricalReplay?.(api,historicalRunProjection,withNativeHistoricalRunReplay);
 return api;
});
