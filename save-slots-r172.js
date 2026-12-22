/* Three local save slots. The active slot remains the canonical working set:
 * existing modules keep their native Storage keys, quota checks and events.
 * Only an explicit allowlist is archived; account credentials/leases are NEVER
 * read into an archive. No automatic cloud or transfers. The one Storage touch
 * is a counter wrapped around the host's own setItem/removeItem (v19-26·q): it
 * calls the original immediately and writes nothing itself. If that wrapper
 * cannot be installed on this host, the paint scope is not exposed at all and
 * the cache is never used: the host runs exactly the pre-v19-26·q path.
 *
 * Host contract: hold the existing exclusive game writer permit AND Web Locks
 * (SURVEY_LOCK, PROFILE, streak, tasks) across initialize recovery/exchanges;
 * quiesce controllers before exchanging, then reload. assertOwner is checked
 * before and after EVERY mutation. A prepared journal rolls back; a committed
 * journal rolls forward. Failed recovery retains the complete journal. */
(function(root,factory){'use strict';const api=factory(root,typeof module==='object'&&module.exports?require('./player-identity'):root?.BOPlayerIdentity);if(typeof module==='object'&&module.exports)module.exports=api;else root.BOSaveSlots=api;})(typeof window!=='undefined'?window:null,function(root,PI){'use strict';
 const META_KEY='danis-table.save-slots.v1',MIGRATION_KEY='danis-table.save-slots.legacy.v1',JOURNAL_KEY='danis-table.save-slots.journal.v1',CLOUD_JOURNAL_KEY='danis-table.cloud-restore-journal.v1',SURVEY_LOCK='danis-table.save-slots.survey-gate.v1';
 const PROFILE='danis-table.profile.v1',RESET_KEY='danis-table.survey-reset.v1',SESSION_PREFIX='danis-table.survey-session.';
 const KEYS=Object.freeze([PROFILE,'danis-table.run.v1','danis-table.settings.v1','danis-table.daily-streak.v1','danis-table.daily-tasks.v1',RESET_KEY,'danis-table.cloud-local-backup.v1']);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),record=o=>!!o&&typeof o==='object'&&!Array.isArray(o),clone=o=>JSON.parse(JSON.stringify(o));
 function check(ok,message){if(!ok)throw new Error('Save slots: '+message)}
/* v19-26·q: one synchronous paint cannot change what it verified, but a paint
 * ran the whole slot verification dozens of times (measured: 42 per render,
 * 640 Storage reads). Paints now open a scope; inside it a positive verdict is
 * reused only while the storage generation has not moved and no native staged
 * preflight is open. Every write bumps the generation (put() here, store() and
 * the settings fence in the table), so a write in the middle of a paint forces
 * the next check to revalidate from Storage. Outside a paint the cache is never
 * consulted, so each write path keeps its own fresh reads and the integrity
 * gates keep their exact behaviour. The reads that decide a verdict are still
 * the original ones; the counter only decides when to read again. */
 let paintDepth=0,paintGeneration=0,paintVerdict=null;
 let turnVerdict=null,turnClearScheduled=false;
 function clearTurnVerdict(){turnVerdict=null;turnClearScheduled=false;}
 function scheduleTurnClear(){if(turnClearScheduled)return;turnClearScheduled=true;const done=()=>{turnVerdict=null;turnClearScheduled=false;};if(root&&typeof root.setTimeout==='function')root.setTimeout(done,0);else Promise.resolve().then(done);}
 const storageGeneration={get value(){return paintGeneration},bump(){paintGeneration++;paintVerdict=null;turnVerdict=null}};
 const paintScope={get depth(){return paintDepth},begin(){paintDepth++;paintVerdict=null},end(){paintDepth--;if(paintDepth<=0){paintDepth=0;paintVerdict=null}}};
 /* A write that does not pass through put() or store() - a listener, another
  * module, a direct setItem - must still invalidate the paint verdict, so the
  * host's own setItem/removeItem get a counter that calls the original at once:
  * storage behaviour, errors, quota and events are unchanged and the original
  * stays the only writer. A reference captured before this script ran, or a
  * write from another tab, cannot be seen synchronously; those land on the next
  * paint's first check, which always reads Storage. */
 /* Fails closed: if this host will not take the counter (a frozen localStorage,
  * an engine that refuses own properties on the instance), the paint scope is
  * NOT exposed and the cache is never consulted, so that host behaves exactly
  * like the build without this change. Half a guard is worse than none. */
 const counterInstalled=(function counter(host){
   try{
     if(!host||typeof host.setItem!=='function'||typeof host.removeItem!=='function')return false;
     const setItem=host.setItem,removeItem=host.removeItem;
     Object.defineProperty(host,'setItem',{configurable:true,writable:true,value:function(k,v){storageGeneration.bump();return setItem.call(this,k,v)}});
     Object.defineProperty(host,'removeItem',{configurable:true,writable:true,value:function(k){storageGeneration.bump();return removeItem.call(this,k)}});
     return host.setItem!==setItem&&host.removeItem!==removeItem;
   }catch(_){return false;}
 })(root&&root.localStorage);
 if(root&&typeof root==='object'){try{root.BOStorageGeneration=storageGeneration;if(counterInstalled)root.BOSlotPaint=paintScope;else root.BOSlotPaint=null;}catch(_){/* A frozen host keeps the original path. */}}
 if(counterInstalled&&root&&typeof root.addEventListener==='function'){try{root.addEventListener('storage',clearTurnVerdict);root.addEventListener('visibilitychange',clearTurnVerdict);}catch(_){}}
 function fields(o,list,label){check(record(o)&&Object.keys(o).length===list.length&&list.every(k=>own(o,k)),label+' is malformed. Stored data has not been overwritten.');}
 function sessionKey(k){return typeof k==='string'&&k.startsWith(SESSION_PREFIX)&&/^[a-zA-Z0-9_-]{1,128}$/.test(k.slice(SESSION_PREFIX.length))}
 function sessionKeys(storage){const out=[];for(let i=0;i<storage.length;i++){const k=storage.key(i);if(sessionKey(k))out.push(k)}return out.sort()}
 // Explicit Stage C fields can be present in a legacy v1 RUN. Validate only
 // their card data here; don't replay the PROFILE/CI proof or reinterpret other
 // historical raw bytes. This check also covers archives and journal images.
 function hasCardLayers(c){return record(c)&&(own(c,'emeraldLayers')||own(c,'paper'));}
 function preflightLegacyModifiers(r){
   const job=r.emeraldWorkshop?.job,workshop=record(job)&&(own(job,'modifierCap')||hasCardLayers(job.input)||hasCardLayers(job.result));
   const inPile=p=>Array.isArray(p)&&p.some(hasCardLayers),inOffer=p=>Array.isArray(p)&&p.some(x=>hasCardLayers(x?.card));
   if(!(workshop||inPile(r.cards)||inPile(r.hand)||inPile(r.drawPile)||inPile(r.discardPile)||inOffer(r.shop?.items)||inOffer(r.pack?.choices)))return;
   const node=typeof module==='object'&&module.exports,engine=node?require('./engine'):root?.BO;
   check(engine?.validRunCardLayers?.(r),'Invalid saved RUN card modifiers. Stored bytes were not changed.');
   if(workshop){const model=node?require('./emerald-workshop'):root?.BOEmeraldWorkshop;check(model?.validateRun?.(r),'Invalid saved Workshop card modifiers. Stored bytes were not changed.');}
 }
 function runCodec(){return typeof module==='object'&&module.exports?require('./cloud-save-r172'):root?.BOCloudSave;}
 let runVerdicts=[];
 // Byte-witnessed verdict cache for the live assertCurrent path only. preflightRun
 // is pure over (raw bytes, owned CI history) plus the validator/engine functions
 // it dispatches to, so the key is those exact function identities. A hit repeats
 // a verdict instead of the checks. It never retains or returns a parsed
 // object (preflightRun yields only true/undefined), a throw is never cached, and
 // the bound is two entries, cleared with the run preflight itself. Archive,
 // recovery and staged-native validation keep calling preflightRun directly.
 function runInputs(){
  const node=typeof module==='object'&&module.exports;
  const load=(name,global)=>{try{return node?require(name):root?.[global]}catch(_){return null}};
  const codec=load('./cloud-save-r172','BOCloudSave'),engine=load('./engine','BO'),workshop=load('./emerald-workshop','BOEmeraldWorkshop');
  return {validateBank:codec?.validateBank,hasStageDData:engine?.hasStageDData,validStageDData:engine?.validStageDData,validRunCardLayers:engine?.validRunCardLayers,validateRun:workshop?.validateRun};
 }
 function sameInputs(a,b){for(const k in a)if(a[k]!==b[k])return false;return true;}
 function preflightVerdict(raw,history){
  const seen=runInputs();
  for(let i=0;i<runVerdicts.length;i++){const v=runVerdicts[i];
   if(v.raw===raw&&v.history===history&&sameInputs(v.seen,seen)){runVerdicts.splice(i,1);runVerdicts.unshift(v);return true;}}
  const ok=preflightRun(raw,history)===true;
  if(ok){runVerdicts.unshift({raw,history,seen});if(runVerdicts.length>2)runVerdicts.length=2;}
  return ok;
 }
  function preflightRun(raw,history){if(typeof raw!=='string')return;let r;try{r=JSON.parse(raw)}catch(_){return}if(!record(r))return;const kart='kart' in r||['jokers','jokerReserve'].some(k=>Array.isArray(r[k])&&r[k].some(j=>j?.id==='mario_kart_world'));if(!kart&&!('runMode' in r)&&r.phase!=='boss-rush-won'&&(!own(r,'version')||r.version===1)){preflightLegacyModifiers(r);const engine=typeof module==='object'&&module.exports?require('./engine'):root?.BO;if(engine?.hasStageDData?.(r))check(engine.validStageDData(r),'Invalid saved RUN Joker state. Stored bytes were not changed.');return true;}const codec=runCodec();check(codec&&typeof codec.validateBank==='function','run version/mode validator unavailable. Stored bytes were not changed.');codec.validateBank(KEYS[1],raw,history);return true;}
 // Preserve historical opaque Settings bytes. Preflight explicit typed members only.
 function preflightSettings(raw){if(typeof raw!=='string')return;let s;try{s=JSON.parse(raw)}catch(_){return}if(!record(s))return;if(own(s,'instantActions'))check(typeof s.instantActions==='boolean','Invalid Instant actions preference. Stored bytes were not changed.');if(!own(s,'viewOptions'))return;const codec=typeof module==='object'&&module.exports?require('./view-options-r172'):root?.BOViewOptions;check(typeof codec?.read==='function','display settings validator unavailable. Stored bytes were not changed.');codec.read(s);}
 function validateKeys(keys){check(record(keys)&&KEYS.every(k=>own(keys,k))&&Object.keys(keys).every(k=>KEYS.includes(k)||sessionKey(k)),'archive is partial or contains unsupported keys.');for(const [k,v]of Object.entries(keys))check(typeof v==='string'||v===null&&KEYS.includes(k),'archive raw values are malformed.');preflightRun(keys[KEYS[1]]);preflightSettings(keys[KEYS[2]]);return keys}
 function snapshot(storage){const out={};for(const k of KEYS)out[k]=storage.getItem(k);for(const k of sessionKeys(storage))out[k]=storage.getItem(k);return validateKeys(out)}
 function empty(){return Object.fromEntries(KEYS.map(k=>[k,null]))}
 function parse(raw,label){try{return JSON.parse(raw)}catch(_){throw new Error('Save slots: '+label+' is unreadable. Keep browser data and backups; reload after freeing storage.')}}
 function validateMeta(m){
  fields(m,['version','revision','active','slots'],'metadata');check(m.version===1&&Number.isSafeInteger(m.revision)&&m.revision>=0&&[1,2,3].includes(m.active)&&Array.isArray(m.slots)&&m.slots.length===3,'unsupported or invalid metadata.');
  for(let i=0;i<3;i++){const s=m.slots[i];fields(s,own(s,'name')?['id','generation','profileSeen','archive','name']:['id','generation','profileSeen','archive'],'slot metadata');if(own(s,'name')){const d=Object.getOwnPropertyDescriptor(s,'name');check(d&&own(d,'value')&&PI?.validateSlotName(d.value)===true,'invalid slot name.');}check(typeof s.profileSeen==='boolean','profile presence evidence is malformed.');check(s.id===i+1&&typeof s.generation==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(s.generation),'invalid slot identity.');if(s.id===m.active)check(s.archive===null,'active slot must use the live canonical save.');else validateKeys(s.archive)}check(new Set(m.slots.map(s=>s.generation)).size===3,'slot identities are not unique.');return m;
 }
 function peek(storage){const raw=storage.getItem(META_KEY);return raw===null?null:validateMeta(parse(raw,'metadata'))}
 // Exact raw bytes are the authority. This conservative gate only distinguishes
 // terminal/banked sessions; it never normalizes, discards or awards a receipt.
 function assertNoPendingSurvey(keys){
  let p=null;try{p=keys[PROFILE]===null?null:JSON.parse(keys[PROFILE])}catch(_){throw new Error('Save slots: profile needs attention before switching; its original bytes are retained.');}
  const sessions=new Map();for(const k of Object.keys(keys).filter(sessionKey)){let s;try{s=JSON.parse(keys[k])}catch(_){throw new Error('Save slots: a saved survey needs attention. Continue in this slot; nothing was removed.');}check(record(s)&&s.id===k.slice(SESSION_PREFIX.length)&&['qualified','in-progress','completed','disqualified'].includes(s.status),'a saved survey needs attention. Continue in this slot.');sessions.set(s.id,s);check(s.status==='disqualified'||s.status==='completed'&&p?.economy?.receipts?.some(r=>r.id===s.id),'finish or pause back to the original survey and bank its reward before switching slots.');}
  for(const a of p?.economy?.attempts||[])check(a.status!=='started'||sessions.get(a.sessionId)?.status==='disqualified','a pending survey belongs to this slot. Continue it here and bank its reward before switching.');
 }
  function create(options){
   const storage=options?.storage;check(storage&&typeof options.assertOwner==='function','a guarded storage host is required.');let bound=null,paused=false;
   const assertOwner=()=>options.assertOwner(),token=()=>{const t=options.token?options.token():root?.crypto?.randomUUID?.()||'slot-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);check(typeof t==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(t),'invalid generated identity.');return t};
   function assertNoMarker(){check(storage.getItem('danis-table.tutorial-journal.commit-marker.v6')===null,'the paired save marker needs main-game recovery first.');}
  function put(key,raw){assertOwner();assertNoMarker();if(raw===null)storage.removeItem(key);else storage.setItem(key,raw);storageGeneration.bump();check(storage.getItem(key)===raw,'browser storage did not confirm the complete write. Keep this tab and reload to recover.');assertOwner();assertNoMarker();}
  function assertBound(){check(!paused,'profile presence could not be confirmed. Keep this tab and reload before saving again.');check(bound!==null,'choose a local slot before saving.');check(storage.getItem(JOURNAL_KEY)===null,'an interrupted exchange needs recovery. Reload before saving.');check(storage.getItem(META_KEY)===bound,'the selected slot changed in another tab. Close other game tabs and reload before saving.');}
  let nativeRunPreflight=null,knownRun=null;
  function clearRunPreflight(){knownRun=null;runVerdicts=[];}
  // Reuse only a positive preflight of the exact selected RUN. Unknown bytes,
  // active recovery and an unavailable owner/model witness still take the
  // original validation path. Archive and recovery validation never use this.
  function preflightCurrent(raw){
   if(knownRun?.meta===bound&&knownRun.raw===raw&&options.reuseRunPreflight?.(raw)===true)return;
   knownRun=null;
   if(preflightVerdict(raw)===true&&options.reuseRunPreflight?.(raw)===true)knownRun={meta:bound,raw};
  }
  function assertCurrent(){
   // A synchronous turn cannot interleave another tab or a wrapped write. Inside
   // it, reuse a positive verdict only while the storage generation, slot and
   // native preflight scope still match; a timer, any write or visibility change
   // drops it, and a host without the storage counter keeps the original path.
   if(counterInstalled&&!paused&&turnVerdict&&turnVerdict.generation===paintGeneration&&turnVerdict.meta===bound&&turnVerdict.native===nativeRunPreflight&&(nativeRunPreflight===null||(turnVerdict.staged===nativeRunPreflight.staged&&turnVerdict.after===nativeRunPreflight.after)))return true;
   // Inside one paint nothing writes, so a verdict already reached in this same
   // paint still holds. A write bumps the generation and drops this verdict.
   if(paintDepth>0&&nativeRunPreflight===null&&paintVerdict!==null&&paintVerdict.generation===paintGeneration)return true;
   try{assertBound();}catch(error){clearRunPreflight();clearTurnVerdict();throw error;}
   const raw=storage.getItem(KEYS[1]),s=nativeRunPreflight;
   if(!s){preflightCurrent(raw);if(counterInstalled){turnVerdict={generation:paintGeneration,meta:bound,native:null};scheduleTurnClear();}if(paintDepth>0&&nativeRunPreflight===null)paintVerdict={generation:paintGeneration};return true;}
   check(bound===s.meta,'the selected slot changed during native RUN preflight.');
   const codec=runCodec();check(codec===s.codec&&codec?.validateBank===s.validator,'the native RUN validator changed. Reload before saving.');
   check(raw===s.before||s.staged&&raw===s.after,'the native RUN changed outside the preflighted image. Reload before saving.');
   if(counterInstalled){turnVerdict={generation:paintGeneration,meta:bound,native:s,staged:s.staged,after:s.after};scheduleTurnClear();}
   return true;
  }
  // Only the synchronous paired host opts in. These are exact immutable
  // byte witnesses, not a parsed-object cache or permission to write. Each
  // guard rereads Storage; the journal still enforces its narrower phase.
  function withNativeRunPreflight(before,execute){
   check(nativeRunPreflight===null&&typeof execute==='function'&&(before===null||typeof before==='string'),'invalid native RUN preflight scope.');
   assertBound();check(storage.getItem(KEYS[1])===before,'the native RUN changed before preflight. Reload before saving.');
   const codec=runCodec(),s={meta:bound,codec,validator:codec?.validateBank,before,after:null,staged:false};let stageOpen=true;
   preflightCurrent(before);nativeRunPreflight=s;
   try{
    assertCurrent();
    const result=execute((after,history)=>{
     check(nativeRunPreflight===s&&stageOpen,'the native RUN staging witness expired.');stageOpen=false;
     check(after===null||typeof after==='string','invalid staged native RUN bytes.');
     assertCurrent();if(after!==before)preflightRun(after,history);assertCurrent();
     s.after=after;s.staged=true;
    });
    check(!result||typeof result.then!=='function','native RUN preflight scope must be synchronous.');return result;
   }finally{nativeRunPreflight=null;}
  }
  function read(){assertCurrent();return clone(validateMeta(parse(bound,'metadata')))}
  function confirmProfileWrite(raw){assertOwner();const m=read();check(typeof raw==='string'&&storage.getItem(PROFILE)===raw,'profile write has not been verified or does not match.');if(m.slots[m.active-1].profileSeen)return true;check(m.revision<Number.MAX_SAFE_INTEGER-1,'slot revision is full.');m.slots[m.active-1].profileSeen=true;m.revision++;const next=JSON.stringify(validateMeta(m));try{put(META_KEY,next);bound=next;return true}catch(error){paused=true;throw error}}
  function apply(keys){validateKeys(keys);const desired={...keys};for(const k of sessionKeys(storage))if(!own(desired,k))desired[k]=null;for(const [k,v]of Object.entries(desired))put(k,v)}
  function validateLegacy(raw){check(raw===null||typeof raw==='string','legacy backup is malformed.');if(raw!==null){const b=parse(raw,'legacy backup');fields(b,['version','keys'],'legacy backup');check(b.version===1,'legacy backup version needs attention.');validateKeys(b.keys)}}
  function validateImage(image){fields(image,['meta','keys','legacy'],'journal image');check(typeof image.meta==='string','journal metadata is partial.');validateMeta(parse(image.meta,'journal metadata'));validateKeys(image.keys);validateLegacy(image.legacy)}
  function applyImage(image){apply(image.keys);if(storage.getItem(MIGRATION_KEY)!==image.legacy)put(MIGRATION_KEY,image.legacy);put(META_KEY,image.meta)}
  function endingApi(){check(options.ending&&typeof options.assertEndingLocks==='function','verified ending recovery and held source-journal locks are required.');return options.ending;}
  function endingConsent(c){check(record(c)&&Reflect.ownKeys(c).length===3&&['allThree','lastingBackup','fictional'].every(k=>{const d=Object.getOwnPropertyDescriptor(c,k);return d&&own(d,'value')&&d.enumerable&&d.value===true}),'explicit informed all-three, lasting-backup and fictional consent is required.');}
   function endingBefore(expected){const N=endingApi();assertOwner();assertCurrent();assertNoMarker();N.validateImage(expected);check(expected.meta===bound,'the expected metadata is stale.');check(storage.getItem(CLOUD_JOURNAL_KEY)===null&&storage.getItem(N.FEATURE_JOURNAL)===null,'pending cloud or paired-feature recovery must finish first.');N.assertImage(storage,expected,{});assertOwner();N.assertImage(storage,expected,{});return clone(expected);}
   function endingFailure(error){paused=true;const e=Object.assign(new Error('Save slots: native three-slot exchange could not be confirmed. All evidence and lasting backups are retained. This tab is permanently paused; reload for guarded recovery. '+(error.message||'')),{reloadRequired:true,uncertain:true});try{options.onEndingPause?.(e)}catch(_){}return e;}
  // This is an extension of the existing native exchange, NOT three deletes.
  // Every mutation is fenced against a complete evolving whole-image witness.
  function all3Exchange(pack,{recovery=null,witnesses={}}={}){
   const N=endingApi(),backupRaw=recovery?recovery.backupRaw:JSON.stringify(N.validatePack(pack)),backupKey=N.BACKUP_PREFIX+pack.id,locks=N.sourceKeys([pack.before,pack.after]);let attempted=!!recovery,journalRaw=recovery?JSON.stringify({version:recovery.version,kind:recovery.kind,phase:recovery.phase,backupKey:recovery.backupKey,backupRaw:recovery.backupRaw}):null,backupWitness=recovery?backupRaw:null;
   if(recovery)journalRaw=recovery.raw;let shadow=recovery?N.assertMixed(storage,pack):clone(pack.before),journals=recovery?Object.fromEntries(locks.map(k=>[k,storage.getItem(k)])):clone(pack.journals.before);
    function fence(){assertOwner();assertNoMarker();options.assertEndingLocks(locks);check(storage.getItem(JOURNAL_KEY)===journalRaw,'the native exchange journal changed.');check(storage.getItem(CLOUD_JOURNAL_KEY)===null&&storage.getItem(N.FEATURE_JOURNAL)===null,'another game recovery appeared.');check(storage.getItem(backupKey)===backupWitness,'the lasting backup changed or is unavailable.');for(const [key,raw]of Object.entries(witnesses))check(storage.getItem(key)===raw,'the selected source backup changed.');N.assertImage(storage,shadow,journals);assertOwner();options.assertEndingLocks(locks);N.assertImage(storage,shadow,journals);check(storage.getItem(JOURNAL_KEY)===journalRaw&&storage.getItem(backupKey)===backupWitness,'the journal or backup changed during readback.');assertOwner();assertNoMarker();}
    function putEnding(key,raw){fence();attempted=true;if(raw===null)storage.removeItem(key);else storage.setItem(key,raw);if(key===JOURNAL_KEY)journalRaw=raw;else if(key===backupKey)backupWitness=raw;else if(key===META_KEY)shadow.meta=raw;else if(key===MIGRATION_KEY)shadow.legacy=raw;else if(own(journals,key))journals[key]=raw;else if(sessionKey(key)&&raw===null)delete shadow.keys[key];else shadow.keys[key]=raw;fence();}
   function applyEnding(target,source){for(const key of locks)if(journals[key]!==source[key])putEnding(key,source[key]);const desired={...target.keys};for(const key of Object.keys(shadow.keys))if(!own(desired,key))desired[key]=null;for(const [key,raw]of Object.entries(desired)){const current=own(shadow.keys,key)?shadow.keys[key]:null;if(current!==raw)putEnding(key,raw);}if(shadow.legacy!==target.legacy)putEnding(MIGRATION_KEY,target.legacy);if(shadow.meta!==target.meta)putEnding(META_KEY,target.meta);fence();}
   try{if(recovery){N.assertMixed(storage,pack);fence();const committed=recovery.phase==='committed',target=committed?pack.after:pack.before,source=committed?pack.journals.after:pack.journals.before;applyEnding(target,source);putEnding(JOURNAL_KEY,null);bound=target.meta;return {recovered:true,phase:recovery.phase,backupKey,all3:true};}
    fence();putEnding(backupKey,backupRaw);const j={version:2,kind:'all3-native-ending',phase:'prepared',backupKey,backupRaw};putEnding(JOURNAL_KEY,JSON.stringify(j));applyEnding(pack.after,pack.journals.after);j.phase='committed';putEnding(JOURNAL_KEY,JSON.stringify(j));fence();putEnding(JOURNAL_KEY,null);bound=pack.after.meta;return {changed:true,active:parse(bound,'metadata').active,resetAll:pack.reason==='emerald-revenge',restoredAll:pack.reason==='restore-ending-backup',backupKey};
   }catch(error){if(attempted)throw endingFailure(error);throw error;}
  }
  function resetAll(input){const N=endingApi();endingConsent(input?.consent);const before=endingBefore(input.expected),m=parse(before.meta,'metadata');check(m.revision<Number.MAX_SAFE_INTEGER-1,'slot revision is full.');const id=token(),next={version:1,revision:m.revision+1,active:m.active,slots:[1,2,3].map(slot=>({id:slot,generation:token(),profileSeen:false,archive:slot===m.active?null:empty()}))},keys=empty();keys[RESET_KEY]=token();const after={meta:JSON.stringify(validateMeta(next)),keys,legacy:null},locks=N.sourceKeys([before,after]);options.assertEndingLocks(locks);const journals=N.readJournals([before,after],storage),pack=N.buildReset({id,createdAt:input.createdAt,before,after,journals});return all3Exchange(pack);}
  function restoreEndingBackup(input){const N=endingApi();endingConsent(input?.consent);const before=endingBefore(input.expected);check(typeof input.key==='string'&&input.key.startsWith(N.BACKUP_PREFIX),'choose a valid lasting backup.');const raw=storage.getItem(input.key),source=N.validatePack(parse(raw,'lasting backup'));check(input.key===N.BACKUP_PREFIX+source.id,'the backup identity changed.');const after=N.restoreTarget(before,source,input.createdAt),locks=N.sourceKeys([before,after]);options.assertEndingLocks(locks);const journals=N.readJournals([before,after],storage),pack=N.buildRestore({id:token(),createdAt:input.createdAt,before,source,key:input.key,journals});return all3Exchange(pack,{witnesses:{[input.key]:raw}});}
  function recoveryLocks(){const raw=storage.getItem(JOURNAL_KEY);if(raw===null)return [];const value=parse(raw,'exchange journal');return value.version===2?endingApi().journalLocks(raw):[];}
   function recover(){
    assertNoMarker();preflightRun(storage.getItem(KEYS[1]));
   const raw=storage.getItem(JOURNAL_KEY);if(raw===null)return {recovered:false};if(parse(raw,'exchange journal').version===2){try{const N=endingApi(),j=N.parseJournal(raw);return all3Exchange(j.pack,{recovery:{...j,raw}})}catch(error){if(error.uncertain)throw error;throw endingFailure(error)}}assertOwner();check(storage.getItem(CLOUD_JOURNAL_KEY)===null,'cloud recovery must finish before slot recovery.');const j=parse(raw,'exchange journal');fields(j,['version','phase','before','after'],'exchange journal');check(j.version===1&&['prepared','committed'].includes(j.phase),'exchange journal version/phase needs attention.');validateImage(j.before);validateImage(j.after);
   const before=parse(j.before.meta,'before metadata'),after=parse(j.after.meta,'after metadata');check(after.revision===before.revision+1,'journal revisions do not match.');const current=storage.getItem(META_KEY);check(current===j.before.meta||current===j.after.meta,'journal and slot metadata disagree. Keep all backups; no game was loaded.');
   check(j.after.legacy===j.before.legacy||j.after.legacy===null,'legacy backup was changed unexpectedly.');const target=j.phase==='committed'?j.after:j.before;applyImage(target);put(JOURNAL_KEY,null);bound=target.meta;return {recovered:true,phase:j.phase};
  }
  function initialize({readOnly=false}={}){
   check(storage.getItem(CLOUD_JOURNAL_KEY)===null,'cloud recovery must finish before choosing a slot.');if(storage.getItem(JOURNAL_KEY)!==null){check(!readOnly,'close the tab that owns progress, then reload to recover the interrupted slot exchange.');recover()}
   let raw=storage.getItem(META_KEY);if(raw!==null){validateMeta(parse(raw,'metadata'));bound=raw;return read()}
    check(!readOnly,'another tab owns progress. Close it and reload here before choosing a slot.');assertOwner();assertNoMarker();const keys=snapshot(storage),backup=storage.getItem(MIGRATION_KEY);
   if(backup===null)put(MIGRATION_KEY,JSON.stringify({version:1,keys}));else {const b=parse(backup,'legacy backup');fields(b,['version','keys'],'legacy backup');check(b.version===1,'legacy backup version needs attention.');validateKeys(b.keys);check(JSON.stringify(b.keys)===JSON.stringify(keys),'legacy backup differs from the live save. Keep both; no progress was overwritten.');}
   const m=validateMeta({version:1,revision:0,active:1,slots:[1,2,3].map(id=>({id,generation:token(),profileSeen:id===1&&keys[PROFILE]!==null,archive:id===1?null:empty()}))});raw=JSON.stringify(m);put(META_KEY,raw);bound=raw;return read();
  }
  function exchange(next,keys,eraseLegacy=false){
   assertOwner();assertCurrent();check(storage.getItem(CLOUD_JOURNAL_KEY)===null,'cloud recovery must finish first.');check(next.revision<Number.MAX_SAFE_INTEGER,'slot revision is full. Export backups before continuing.');validateMeta(next);validateKeys(keys);
   const before={meta:bound,keys:snapshot(storage),legacy:storage.getItem(MIGRATION_KEY)},after={meta:JSON.stringify(next),keys,legacy:eraseLegacy?null:before.legacy},j={version:1,phase:'prepared',before,after};validateImage(before);validateImage(after);let armed=false;
   try{put(JOURNAL_KEY,JSON.stringify(j));armed=true;applyImage(after);j.phase='committed';put(JOURNAL_KEY,JSON.stringify(j));put(JOURNAL_KEY,null);bound=after.meta;return {changed:true,active:next.active,deleted:false};}
   catch(error){ // Never guess which subset succeeded, or roll back after lock loss.
    const visible=storage.getItem(JOURNAL_KEY)!==null;throw Object.assign(new Error('Save slots: '+(armed||visible?'exchange interrupted. Reload to recover the complete save; all beforeimages are retained. ':'exchange could not start. The live save is unchanged. ')+(error.message||'')),{reloadRequired:armed||visible});
   }
  }
  function select(id){
   check([1,2,3].includes(id),'choose Slot 1, 2 or 3.');assertOwner();const m=read();if(id===m.active)return {changed:false,active:id};const current=snapshot(storage);assertNoPendingSurvey(current);const next=clone(m),incoming=clone(next.slots[id-1].archive);next.slots[m.active-1].archive=current;next.slots[id-1].archive=null;next.active=id;next.revision++;incoming[RESET_KEY]=token();return exchange(next,incoming);
  }
  // Rename only metadata: no canonical bank, archive, journal or generation changes.
  function rename(id,name){
   check([1,2,3].includes(id),'choose Slot 1, 2 or 3.');const clean=PI?.normalizeSlotName(name);check(typeof clean==='string','use a printable slot name of 1–24 characters without controls or bidi marks.');
   assertOwner();const m=read(),before=bound;check(storage.getItem(CLOUD_JOURNAL_KEY)===null,'cloud recovery must finish first.');
   if(m.slots[id-1].name===clean){assertOwner();assertCurrent();return {changed:false,active:m.active,renamedSlot:id};}
   check(m.revision<Number.MAX_SAFE_INTEGER-1,'slot revision is full.');m.slots[id-1].name=clean;m.revision++;const raw=JSON.stringify(validateMeta(m));let attempted=false;
   try{
     assertOwner();assertCurrent();check(storage.getItem(CLOUD_JOURNAL_KEY)===null,'cloud recovery must finish first.');check(storage.getItem(META_KEY)===before,'metadata changed before renaming. Reload before retrying.');assertNoMarker();
     attempted=true;storage.setItem(META_KEY,raw);check(storage.getItem(META_KEY)===raw,'metadata write could not be verified.');assertOwner();assertNoMarker();check(storage.getItem(META_KEY)===raw&&storage.getItem(JOURNAL_KEY)===null&&storage.getItem(CLOUD_JOURNAL_KEY)===null,'metadata changed during rename verification.');
    bound=raw;return {changed:true,active:m.active,renamedSlot:id};
   }catch(error){if(!attempted)throw error;paused=true;throw Object.assign(new Error('Save slots: the rename could not be confirmed. Stored metadata may have changed; no rollback is guaranteed. Saving is paused in this tab. Reload to check before retrying. '+(error.message||'')),{reloadRequired:true});}
  }
  function remove(id){
   check([1,2,3].includes(id),'choose Slot 1, 2 or 3.');assertOwner();const m=read(),next=clone(m);next.slots[id-1].generation=token();next.slots[id-1].profileSeen=false;delete next.slots[id-1].name;next.revision++;
   const active=id===m.active,keys=active?empty():snapshot(storage);if(active){assertNoPendingSurvey(snapshot(storage));keys[RESET_KEY]=token()}else next.slots[id-1].archive=empty();return {...exchange(next,keys,id===1),deleted:true,deletedSlot:id};
  }
  return Object.freeze({initialize,recover,recoveryLocks,read,assertCurrent,withNativeRunPreflight,clearRunPreflight,clearTurnVerdict,confirmProfileWrite,select,rename,delete:remove,resetAll,restoreEndingBackup});
 }
 return Object.freeze({META_KEY,MIGRATION_KEY,JOURNAL_KEY,CLOUD_JOURNAL_KEY,SURVEY_LOCK,PROFILE,RESET_KEY,SESSION_PREFIX,KEYS,sessionKey,snapshot,peek,validateMeta,assertNoPendingSurvey,create});
});
