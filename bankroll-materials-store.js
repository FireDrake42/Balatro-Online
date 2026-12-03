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

 function create(env,model){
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
   try{return {ok:true,state:read()}}
   catch(error){return {ok:false,code:error.code||'corrupt',message:error.message,state:model.empty()}}
  }
  function journal(entry){
   let list=[];
   try{const parsed=parse(env.getItem(JOURNAL_KEY),'materials journal');if(Array.isArray(parsed))list=parsed.slice(-JOURNAL_LIMIT+1)}catch(_){list=[]}
   list.push(entry);
   try{env.setItem(JOURNAL_KEY,JSON.stringify(list))}catch(_){/* the journal is a convenience, never a gate */}
  }
  function write(next,meta){
   if(env.getItem(RECOVERY_KEY)!==null)throw tagged('recovery','A native save needs recovery. Reload before earning materials.');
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
   const locks=env.locks;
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
  function history(){
   try{const parsed=parse(env.getItem(JOURNAL_KEY),'materials journal');return Array.isArray(parsed)?parsed.slice():[]}catch(_){return []}
  }
  // Rollback is manual and explicit: it restores the last backup and keeps the
  // journal entry that says so.
  function restoreBackup(){
   let pending;
   try{
    pending=locked(()=>{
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
  return Object.freeze({KEY,BACKUP_KEY,JOURNAL_KEY,read,safeRead,earn,spend,depositCluster,history,restoreBackup});
 }
 return Object.freeze({create,KEY,BACKUP_KEY,JOURNAL_KEY,RECOVERY_KEY,JOURNAL_LIMIT});
});
