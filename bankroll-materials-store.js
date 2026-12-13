/* Materials storage owner: the only place Gems, Stones and Clusters are written.
   Same discipline as the rest of the save: fresh read inside an exclusive lock,
   backup before overwrite, readback after, journal for rollback, and a refusal
   instead of a guess when anything looks wrong. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBankrollMaterialsStore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const KEY='danis-table.bankroll-materials.v1';
 const BACKUP_KEY='danis-table.bankroll-materials.backup.v1';
 const JOURNAL_KEY='danis-table.bankroll-materials.journal.v1';
 const RECOVERY_KEY='danis-table.manual-recovery.journal.v1';
 const JOURNAL_LIMIT=20;
 const FEATURE_KEY='danis-table.tutorial-journal.v1',MARKER_KEY='danis-table.tutorial-journal.commit-marker.v6',PAID_KEY='danis-table.bankroll-paid.v1';
 const PROFILE='danis-table.profile.v1',BUILD_KEYS=Object.freeze([KEY,BACKUP_KEY,PAID_KEY]);
 const node=typeof module==='object'&&module.exports;
 const rules=()=>node?require('./bankroll-stage2.js'):globalThis.BOBankrollStage2;
 const ledger=()=>node?require('./bankroll-materials.js'):globalThis.BOBankrollMaterials;
 const projects=()=>node?require('./bankroll.js'):globalThis.BOBankroll;
 const check=(ok,message)=>{if(!ok)throw Error('Bankroll payment: '+message);};
 const nat=n=>Number.isSafeInteger(n)&&n>=0&&!Object.is(n,-0);
 const token=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(s);
 function fields(o,keys){
  // Called on freshly parsed storage/context data, never on a DOM or live model.
  check(o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k)),'invalid paid-build data fields');return o;
 }
 function slotBinding(context){
  const c=fields(JSON.parse(context),['meta','reset']),m=JSON.parse(c.meta),id=m.active,generation=m.slots?.[id-1]?.generation;
  check(Number.isInteger(id)&&id>=1&&id<=3&&m.slots[id-1].id===id&&token(generation)&&(c.reset===null||typeof c.reset==='string'),'invalid paid-build slot or reset');
  return {id,generation,reset:c.reset};
 }
 const validProject=id=>typeof id==='string'&&Object.hasOwn(rules().COSTS,id);
 const level=n=>Number.isInteger(n)&&n>=1&&n<=5;
 function receipts(raw){
  if(raw===null)return [null,null,null];
  const data=JSON.parse(raw);
  if(data?.version===2){
   const {slots}=fields(data,['version','slots']);check(Array.isArray(slots)&&slots.length===3,'invalid paid-build receipt slots');
   for(const r of slots){if(r===null)continue;fields(r,['generation','reset','project','level','revision','startedAt','paid']);
    check(token(r.generation)&&(r.reset===null||typeof r.reset==='string')&&validProject(r.project)&&level(r.level)&&nat(r.startedAt)&&nat(r.revision)&&r.revision%2===1,'invalid paid-build receipt identity');
    const p=fields(r.paid,['gems','stones']);check(nat(p.gems)&&nat(p.stones)&&(p.gems>0||p.stones>0),'invalid recorded amount');
   }
   return slots;
  }
  // The old marker never witnessed the amount, slot, or actual admitted job.
  fields(data,['project','level']);check(validProject(data.project)&&level(data.level),'invalid legacy paid marker');
  return [null,null,null];
 }
 function matchingReceipt(slots,binding,view){
  const {id,generation,reset}=binding,r=slots[id-1],a=view.active;
  return r&&a&&r.generation===generation&&r.reset===reset&&r.project===a.project&&r.level===a.level&&r.revision===view.revision&&r.startedAt===a.startedAt?r:null;
 }
 const half=paid=>Object.freeze({gems:Math.floor(paid.gems/2),stones:Math.floor(paid.stones/2)});
 function refundFor(raw,context,view){const r=matchingReceipt(receipts(raw),slotBinding(context),view);return r?half(r.paid):null;}
 // Pure, closed projection used by the owner and by new-session recovery.
 // Admission must succeed before we even calculate a debit. Only this recipe
 // creates receipts: the persisted amounts are the same object used to spend.
 function projectBuild(before,context,input,at){
  const BR=projects(),M=ledger(),p=JSON.parse(before[PROFILE]),command=BR.command(input),next=BR.transition(p,command,at);
  if(!next.accepted)return {next};
  const binding=slotBinding(context),slots=receipts(before[PAID_KEY]),index=binding.id-1;
  const after={...before,[PROFILE]:JSON.stringify({...p,bankroll:next.state})};
  let balance,updated;
  const held=()=>{
    const backup=before[BACKUP_KEY];if(backup!==null&&backup!=='')M.read(JSON.parse(backup));
    return M.read(before[KEY]===null?undefined:JSON.parse(before[KEY]));
   };
  if(command.kind==='start'){
   const view=BR.view({...p,bankroll:next.state},at),{project,level,startedAt}=view.active,paid=rules().priceAt(project,level);
   balance=held();if(!M.canAfford(balance,paid))return {next:{accepted:false,reason:'materials'}};
   updated=M.spend(balance,paid);
   slots[index]={generation:binding.generation,reset:binding.reset,project,level,revision:view.revision,startedAt,paid};
  }else{
   const r=matchingReceipt(slots,binding,BR.view(p,at));
   if(!r)return {next,after,paidChange:false};
   balance=held();
   if(command.kind==='cancel')updated=M.earn(balance,{...half(r.paid),clusters:0});
   slots[index]=null;
  }
  if(updated&&!M.same(updated,balance)){
   after[BACKUP_KEY]=before[KEY]===null?'':before[KEY];after[KEY]=JSON.stringify(updated);
  }
  after[PAID_KEY]=slots.some(Boolean)?JSON.stringify({version:2,slots}):null;
  return {next,after,paidChange:true};
 }
 function validateBuildTransition({before,after,context,command,at}){
  const plan=projectBuild(before,context,command,at);
  check(plan.next.accepted&&plan.paidChange&&Object.keys(plan.after).every(k=>plan.after[k]===after[k]),'journal does not reproduce the original admitted payment');
 }

 function create(env,model,locks=env?.locks){
  if(!env||typeof env.getItem!=='function'||typeof env.setItem!=='function')throw new TypeError('Materials store needs a storage environment.');
  if(!model||typeof model.read!=='function')throw new TypeError('Materials store needs the materials model.');
  const tagged=(code,message)=>{const e=new Error(message);e.code=code;return e;};

  function parse(raw,key){
   if(raw===null||raw===undefined)return undefined;
   let value;
   try{value=JSON.parse(raw)}catch(_){throw tagged('corrupt','Saved '+key+' is unreadable. Nothing was changed.')}
   return value;
  }
  // A read never repairs or rewrites: a corrupt record must stay on disk exactly
  // as it is until a human decides, so the player keeps their evidence.
  function read(){
   const raw=env.getItem(KEY);
   try{return model.read(parse(raw,KEY))}
   catch(error){throw tagged(error.code||'corrupt','Saved materials are invalid. Nothing was changed.')}
  }
  function safeRead(){
   try{
     if(env.getItem(FEATURE_KEY)!==null||env.getItem(MARKER_KEY)!==null)throw tagged('recovery','A native save is being confirmed.');
     return {ok:true,state:read()};
    }
   catch(error){return {ok:false,code:error.code||'corrupt',message:error.message,state:model.empty()}}
  }
  function journal(entry){
   let list=[];
   try{const parsed=parse(env.getItem(JOURNAL_KEY),'materials journal');if(Array.isArray(parsed))list=parsed.slice(-JOURNAL_LIMIT+1)}catch(_){list=[]}
   list.push(entry);
   try{env.setItem(JOURNAL_KEY,JSON.stringify(list))}catch(_){/* the journal is a convenience, never a gate */}
  }
  function assertWritable(){
   if(env.getItem(RECOVERY_KEY)!==null||env.getItem(FEATURE_KEY)!==null||env.getItem(MARKER_KEY)!==null)throw tagged('recovery','A native save needs recovery. Reload before changing materials.');
  }
  function write(next,meta){
   assertWritable();
   const previous=env.getItem(KEY);
   try{env.setItem(BACKUP_KEY,previous===null?'':previous)}catch(_){throw tagged('storage-write','Could not write the materials backup. Free some browser storage and try again.')}
   try{env.setItem(KEY,JSON.stringify(next))}catch(_){throw tagged('storage-write','Materials could not be saved. Free some browser storage and try again.')}
   let back=null;
   try{back=env.getItem(KEY)}catch(_){back=null}
   if(back!==JSON.stringify(next)){
    try{if(previous===null)env.removeItem(KEY);else env.setItem(KEY,previous)}catch(_){}
    throw tagged('readback','Materials did not save correctly. The previous balance was restored.');
   }
   journal({at:meta?.at??null,kind:meta?.kind??'unknown',before:meta?.before??null,after:JSON.stringify(next)});
   return next;
  }
  // Serializes same-origin tabs exactly like the rest of the game. Inside the lock
  // the read is fresh, so two tabs cannot both spend the same Gems.
  function locked(fn){
   if(locks&&typeof locks.request==='function')return locks.request(KEY,{mode:'exclusive'},fn);
   return fn();
  }
  // navigator.locks is asynchronous, so every write answers with a promise even
  // when the fallback path runs synchronously. Callers await one shape only.
  function attempt(kind,work){
   let pending;
   try{pending=locked(work)}catch(error){pending=Promise.reject(error)}
   return Promise.resolve(pending).then(
    state=>({ok:true,state}),
    error=>({ok:false,code:error?.code||'materials',message:error?.message||'Materials could not be saved.',state:safeRead().state})
   );
  }
  function earn(delta,meta){
   return attempt('earn',()=>{const before=read();const next=model.earn(before,delta);if(model.same(before,next))return before;return write(next,{at:meta?.at??null,kind:'earn',before})});
  }
  function spend(price,meta){
   return attempt('spend',()=>{const before=read();if(!model.canAfford(before,price))throw tagged('insufficient','Not enough materials for that build.');const next=model.spend(before,price);return write(next,{at:meta?.at??null,kind:'spend',before})});
  }
  function depositCluster(value,meta){
   return attempt('cluster',()=>{const before=read();const next=model.depositCluster(before,value);return write(next,{at:meta?.at??null,kind:'cluster',before})});
  }
  // Adopting a balance from an imported progress file is a whole-record
  // replacement, so it goes through the same backup, journal and readback as any
  // other change. A balance identical to the current one is not a write at all.
  function adopt(balance,meta){
   return attempt('transfer-import',()=>{
    const before=read();
    const next=model.read({version:before.version,gems:balance?.gems,stones:balance?.stones,clusters:balance?.clusters});
    if(model.same(before,next))return before;
    return write(next,{at:meta?.at??null,kind:'transfer-import',before});
   });
  }
  function history(){
   try{const parsed=parse(env.getItem(JOURNAL_KEY),'materials journal');return Array.isArray(parsed)?parsed.slice():[]}catch(_){return []}
  }
  // Rollback is manual and explicit: it restores the last backup and keeps the
  // journal entry that says so.
  function restoreBackup(){
   let pending;
   try{
    pending=locked(()=>{
     assertWritable();
     const raw=env.getItem(BACKUP_KEY);
     if(raw===null||raw==='')throw tagged('no-backup','There is no materials backup to restore.');
     const value=model.read(parse(raw,BACKUP_KEY));
     env.setItem(KEY,JSON.stringify(value));
     journal({at:null,kind:'restore-backup',before:null,after:JSON.stringify(value)});
     return value;
    });
   }catch(error){pending=Promise.reject(error)}
   return Promise.resolve(pending).then(
    state=>({ok:true,state}),
    error=>({ok:false,code:error?.code||'materials',message:error?.message||'The backup could not be restored.',state:safeRead().state})
   );
  }
  // Automatic undo for a change that a later step refused. Unlike restoreBackup
  // (a deliberate player action that needs a real backup) this one also undoes a
  // first-ever write: an empty backup means there was no record at all.
  function revert(){
   let pending;
   try{
    pending=locked(()=>{
     assertWritable();
     const raw=env.getItem(BACKUP_KEY);
     if(raw===null)throw tagged('no-backup','There is nothing to undo.');
     if(raw===''){
      env.removeItem(KEY);
      journal({at:null,kind:'transfer-rollback',before:null,after:null});
      return model.empty();
     }
     const value=model.read(parse(raw,BACKUP_KEY));
     env.setItem(KEY,JSON.stringify(value));
     journal({at:null,kind:'transfer-rollback',before:null,after:JSON.stringify(value)});
     return value;
    });
   }catch(error){pending=Promise.reject(error)}
   return Promise.resolve(pending).then(
    state=>({ok:true,state}),
    error=>({ok:false,code:error?.code||'materials',message:error?.message||'The change could not be undone.',state:safeRead().state})
   );
  }
  return Object.freeze({KEY,BACKUP_KEY,JOURNAL_KEY,read,safeRead,earn,spend,depositCluster,adopt,revert,history,restoreBackup});
 }
 return Object.freeze({create,KEY,BACKUP_KEY,JOURNAL_KEY,RECOVERY_KEY,JOURNAL_LIMIT,PAID_KEY,BUILD_KEYS,projectBuild,validateBuildTransition,refundFor,half});
});
