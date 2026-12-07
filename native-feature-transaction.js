/* Detached native tutorial PROFILE/RUN/settings boundary.
 * Host MUST hold its existing writer permit and the native survey/PROFILE/
 * streak/tasks Web Locks for commit/recover. This module owns no lease, timer,
 * engine, reward, or UI. It never advances live models. Prepared rolls back;
 * committed rolls forward on a NEW session, without replaying native actions.
 * Any attempted uncertainty permanently pauses this instance; it never retries.
 * validateBank must be a pure host schema check. Context is exact slot metadata.
 */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BONativeFeatureTransaction=api;})(typeof window!=='undefined'?window:null,function(){'use strict';
 const JOURNAL_KEY='danis-table.tutorial-journal.v1';
 const KEYS=Object.freeze(['danis-table.profile.v1','danis-table.run.v1','danis-table.settings.v1']);
  // Semantic journal families (legacy wire v1/v2/v3). The v5 encoder changes
  // only representation; it uses the same fixed image keys, evidence and locks.
  const AUX_KEYS=Object.freeze(['danis-table.daily-streak.v1','danis-table.daily-tasks.v1']);
  const BUILD_KEYS=Object.freeze(['danis-table.bankroll-materials.v1','danis-table.bankroll-materials.backup.v1','danis-table.bankroll-paid.v1']);
  const AUX_IMAGE_KEYS=Object.freeze([...KEYS,...AUX_KEYS]),BUILD_IMAGE_KEYS=Object.freeze([...KEYS,BUILD_KEYS[1],BUILD_KEYS[0],BUILD_KEYS[2]]);
 const TASK_COUNTERS=Object.freeze(['handsPlayed','cardsPlayed','moneyEarned','blindsWon','tarotsUsed']);
 function check(ok,message){if(!ok)throw new Error('Tutorial save: '+message);}
 function fields(value,names){
  check(value!==null&&typeof value==='object'&&!Array.isArray(value),'malformed record.');
  const proto=Object.getPrototypeOf(value);check(proto===Object.prototype||proto===null,'unsupported record prototype.');
  const descriptors=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(descriptors);
  check(keys.length===names.length&&keys.every(k=>typeof k==='string'&&names.includes(k)),'unexpected or missing fields.');
  const result={};
  for(const name of names){const d=descriptors[name];check(d&&Object.hasOwn(d,'value')&&d.enumerable===true,'only own enumerable data fields are supported.');result[name]=d.value;}
  return result;
 }
 function banks(value){const result=fields(value,KEYS);for(const key of KEYS)check(result[key]===null||typeof result[key]==='string','raw banks must be strings or null.');return result;}
  function list(value,max,min=0){
   check(Array.isArray(value)&&Object.getPrototypeOf(value)===Array.prototype,'a native finite data array is required.');
   const descriptors=Object.getOwnPropertyDescriptors(value),length=descriptors.length?.value;
   check(Number.isInteger(length)&&length>=min&&length<=max,'native source array budget exceeded.');
   check(Reflect.ownKeys(descriptors).length===length+1,'unexpected native source array fields.');
   const out=[];for(let i=0;i<length;i++){const d=descriptors[String(i)];check(d&&Object.hasOwn(d,'value')&&d.enumerable===true,'native source accessors/holes are unsupported.');out.push(d.value);}return out;
  }
   // The deployed v4 pair remains readable. In both compact formats the before
   // image is exact; after is reconstructed from that image, never live banks.
  // Offsets are UTF-16 code units (including inside surrogate pairs).
  const V4_MAX_UNITS=5*1024*1024;
  function boundedBanks(image){check(KEYS.reduce((n,k)=>n+(image[k]?.length??0),0)<=V4_MAX_UNITS,'Settings recovery image exceeds its size limit.');return image;}
   const COPY_BLOCK=64,MAX_PARTS=512;
   function copyRuns(before,after,left,right){
    const oldEnd=before.length-right,end=after.length-right,anchors=new Map();
    for(let i=left;i+COPY_BLOCK<=oldEnd;i+=COPY_BLOCK){const block=before.slice(i,i+COPY_BLOCK);if(!anchors.has(block))anchors.set(block,i);}
    const parts=[];let literal=left,i=left;
    while(i+COPY_BLOCK<=end){
     const from=anchors.get(after.slice(i,i+COPY_BLOCK));if(from===undefined){i++;continue;}
     let count=COPY_BLOCK;while(from+count<oldEnd&&i+count<end&&before.charCodeAt(from+count)===after.charCodeAt(i+count))count++;
     if(i>literal)parts.push(after.slice(literal,i));parts.push([from,count]);i+=count;literal=i;
     if(parts.length>=MAX_PARTS)return null;
    }
    if(!parts.length)return null;
    if(literal<end)parts.push(after.slice(literal,end));return ['runs',left,right,parts];
   }
   function bankDelta(before,after){
   if(before===after)return ['same'];
   const raw=['raw',after];if(before===null||after===null)return raw;
   const limit=Math.min(before.length,after.length);let left=0,right=0;
   while(left<limit&&before.charCodeAt(left)===after.charCodeAt(left))left++;
   while(right<limit-left&&before.charCodeAt(before.length-1-right)===after.charCodeAt(after.length-1-right))right++;
    const splice=['splice',left,right,after.slice(left,after.length-right)];
    const rawUnits=JSON.stringify(raw).length,spliceUnits=JSON.stringify(splice).length;
    const basic=spliceUnits<rawUnits?splice:raw;
    // Independent edits far apart must not force a second copy of the large
    // common middle. Spend this extra exact scan only on a large literal.
    if(splice[3].length<16384)return basic;
    const runs=copyRuns(before,after,left,right);
    return runs&&JSON.stringify(runs).length<Math.min(rawUnits,spliceUnits)?runs:basic;
   }
   function decodeBankDelta(before,input,allowRuns=false){
   const op=list(input,4,1);
   if(op[0]==='same'&&op.length===1)return before;
   if(op[0]==='raw'&&op.length===2&&(op[1]===null||typeof op[1]==='string'))return op[1];
   const [kind,left,right,middle]=op;
    check(op.length===4&&typeof before==='string'&&Number.isSafeInteger(left)&&Number.isSafeInteger(right)&&left>=0&&right>=0&&left<=before.length&&right<=before.length-left,'invalid compact recovery bounds.');
    if(kind==='splice')check(typeof middle==='string'&&left+right+middle.length<=V4_MAX_UNITS,'invalid compact recovery splice.');
    else check(allowRuns&&kind==='runs','invalid compact recovery operation.');
    let text=middle;
    if(kind==='runs'){
     let units=left+right;
     text=list(middle,MAX_PARTS,1).map(part=>{
      if(typeof part==='string'){units+=part.length;check(units<=V4_MAX_UNITS,'compact recovery output exceeds its size limit.');return part;}
      const [from,count]=list(part,2,2);
      check(Number.isSafeInteger(from)&&Number.isSafeInteger(count)&&from>=0&&count>0&&from<=before.length&&count<=before.length-from,'invalid compact recovery copy.');
      units+=count;check(units<=V4_MAX_UNITS,'compact recovery output exceeds its size limit.');return before.slice(from,from+count);
     }).join('');
    }
    return before.slice(0,left)+text+before.slice(before.length-right);
  }
  function decodeSettings(raw,parsed){
   check(raw.length<=V4_MAX_UNITS,'Settings recovery frame exceeds its size limit.');
   const j=fields(parsed,['version','id','state','context','before','afterDelta']),before=boundedBanks(banks(j.before)),delta=fields(j.afterDelta,KEYS);
   // Our writer always emits canonical JSON. Re-encode exact frame fields to
   // reject even identical duplicate names which JSON.parse would collapse.
   check(JSON.stringify({...j,before,afterDelta:delta})===raw,'noncanonical Settings recovery frame.');
   const after=boundedBanks(Object.fromEntries(KEYS.map(key=>[key,decodeBankDelta(before[key],delta[key])])));
   return {...j,before,after};
  }
   const compactKinds=Object.freeze({pair:{version:1,keys:KEYS,evidence:[]},source:{version:2,keys:AUX_IMAGE_KEYS,evidence:['sourceKeys','sources']},build:{version:3,keys:BUILD_IMAGE_KEYS,evidence:['command','at']}});
   function compactShape(kind){check(typeof kind==='string'&&Object.hasOwn(compactKinds,kind),'unsupported compact recovery kind.');return compactKinds[kind];}
   function compactBanks(image,keys){const out=fields(image,keys);let units=0;for(const k of keys){check(out[k]===null||typeof out[k]==='string','raw compact banks must be strings or null.');units+=out[k]?.length??0;}check(units<=V4_MAX_UNITS,'compact recovery image exceeds its size limit.');return out;}
   function decodeCompact(raw,parsed){
    check(raw.length<=V4_MAX_UNITS,'compact recovery frame exceeds its size limit.');
    const {version,keys,evidence}=compactShape(parsed.kind),j=fields(parsed,['version','kind','id','state','context','before','afterDelta',...evidence]);
    const before=compactBanks(j.before,keys),afterDelta=fields(j.afterDelta,keys);
    check(j.version===5&&JSON.stringify({...j,before,afterDelta})===raw,'noncanonical compact recovery frame.');
    const after={};let units=0;
    for(const k of keys){after[k]=decodeBankDelta(before[k],afterDelta[k],true);units+=after[k]?.length??0;check(units<=V4_MAX_UNITS,'compact recovery image exceeds its size limit.');}
    return {version,id:j.id,state:j.state,context:j.context,before,after,...Object.fromEntries(evidence.map(k=>[k,j[k]]))};
   }
   function compactWires(kind,id,context,before,after,evidence={}){
    const shape=compactShape(kind),keys=shape.keys;
    compactBanks(before,keys);compactBanks(after,keys);
    const journal={version:5,kind,id,state:'prepared',context,before,afterDelta:Object.fromEntries(keys.map(k=>[k,bankDelta(before[k],after[k])])),...evidence};
    const prepared=JSON.stringify(journal),committed=JSON.stringify({...journal,state:'committed'}),decoded=decodeCompact(prepared,JSON.parse(prepared));
    check(committed.length<=V4_MAX_UNITS&&keys.every(k=>decoded.before[k]===before[k]&&decoded.after[k]===after[k])&&shape.evidence.every(k=>JSON.stringify(decoded[k])===JSON.stringify(evidence[k])),'invalid or oversized compact recovery frame.');
    return {prepared,committed};
   }
  function sourceKeys(value){const keys=list(value,2,1);check(keys.every((key,i)=>AUX_KEYS.includes(key)&&(i===0||AUX_KEYS.indexOf(keys[i-1])<AUX_KEYS.indexOf(key))),'unknown, duplicate or unordered native source banks.');return keys;}
 function stamp(value){check(Number.isSafeInteger(value)&&value>=0&&value<=8640000000000000,'invalid original native source time.');return value;}
 function taskCounters(value,after=false){const hasScore=!!value&&Object.hasOwn(value,'handScore'),names=[...TASK_COUNTERS,...hasScore?['handScore']:[]],out=fields(value,names);check(!after||hasScore,'native task after score is required.');for(const n of Object.values(out))check(typeof n==='number'&&Number.isFinite(n)&&n>=0,'invalid native task counter.');return out;}
 function observation(value){const o=fields(value,['runId','at','before','after']);check(typeof o.runId==='string'&&o.runId.trim().length>0&&o.runId.length<=1024,'invalid original task run identity.');return {runId:o.runId,at:stamp(o.at),before:taskCounters(o.before),after:taskCounters(o.after,true)};}
 function sourceInputs(value,keys){const values=list(value,2,1);check(values.length===keys.length,'native source records/banks disagree.');return values.map((value,i)=>{
  const task=keys[i]===AUX_KEYS[1],marked=value!=null&&Object.hasOwn(value,'levelInterestPolicy'),names=task?['key','kind','at','observations']:['key','kind','at'];
  // Old v2 journals lack this marker; replay their original payout semantics.
  const s=fields(value,marked?[...names,'levelInterestPolicy']:names);check(s.key===keys[i]&&s.kind===(task?'daily-task':'check-in'),'native source key/kind/order disagrees.');
   check(!marked||s.levelInterestPolicy===1||s.levelInterestPolicy===2,'invalid source level interest policy.');
  const source=task?{key:s.key,kind:s.kind,at:stamp(s.at),observations:list(s.observations,256,1).map(observation)}:{key:s.key,kind:s.kind,at:stamp(s.at)};
   if(marked)source.levelInterestPolicy=s.levelInterestPolicy;
  return source;
 });}
 function auxiliary(value){const keys=sourceKeys(value.sourceKeys),sources=sourceInputs(value.sources,keys),all=[...KEYS,...AUX_KEYS],before=fields(value.before,all),after=fields(value.after,all);for(const image of [before,after])for(const key of all)check(image[key]===null||typeof image[key]==='string','raw native source banks must be strings or null.');check(before[KEYS[2]]===after[KEYS[2]],'a native source transaction cannot change settings.');for(const key of AUX_KEYS)if(!keys.includes(key))check(before[key]===after[key],'an unproduced native daily witness cannot change.');return {sourceKeys:keys,sources,keys:all,before,after};}
 function create(options){
  const {storage,assertOwner,assertContext,validateBank,token,onPause}=options;
  check(storage&&typeof storage.getItem==='function'&&typeof storage.setItem==='function'&&typeof storage.removeItem==='function','native Storage required.');
  check([assertOwner,assertContext,validateBank,token].every(fn=>typeof fn==='function'),'native owner, context, schema and token callbacks required.');
  let paused=false,reason='';
  function guard(context){check(!paused,'saving is paused; reload to inspect recovery before retrying.');assertOwner();assertContext(context);}
  function readable(key){const value=storage.getItem(key);check(value===null||typeof value==='string','Storage returned an unreadable raw bank.');return value;}
  function journalMatches(raw){check(readable(JOURNAL_KEY)===raw,'journal changed outside this operation. Keep browser data and recovery evidence.');}
  function exact(image,raw,context){
   for(let pass=0;pass<2;pass++){guard(context);journalMatches(raw);for(const key of KEYS)check(readable(key)===image[key],'whole bank readback did not match.');guard(context);journalMatches(raw);}
  }
  function known(before,after,raw,context){
   guard(context);journalMatches(raw);
   for(const key of KEYS){const value=readable(key);check(value===before[key]||value===after[key],'a foreign whole bank was found. It has not been overwritten.');}
   guard(context);journalMatches(raw);
  }
  function validate(image){for(const key of KEYS)validateBank(key,image[key]);if(typeof options.validateImage==='function')options.validateImage(image);}
  function failure(error,attempted,uncertain=false){
   const message=error instanceof Error?error.message:'native storage or ownership failure';
   const mustPause=attempted||uncertain;
   const result=Object.assign(new Error(message+(mustPause?' Saving is paused in this tab; reload to inspect before retrying.':'')),{attempted,reloadRequired:mustPause});
   if(mustPause){paused=true;reason=result.message;if(typeof onPause==='function'){try{onPause(result);}catch(_){/* Never let a UI callback erase the original uncertainty. */}}}
   throw result;
  }
    function commit(request){
   let attempted=false;
   try{
    const input=fields(request,['context','before','after']),before=banks(input.before),after=banks(input.after),context=input.context;
    check(typeof context==='string'&&context.length>0,'a current selected-slot context is required.');
    validate(before);validate(after);exact(before,null,context);
    const id=token();check(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(id),'invalid transaction identity.');
     const {prepared,committed}=compactWires('pair',id,context,before,after);
    exact(before,null,context);
    attempted=true;storage.setItem(JOURNAL_KEY,prepared);exact(before,prepared,context);
    for(const key of KEYS){
     known(before,after,prepared,context);
     if(after[key]!==before[key]){after[key]===null?storage.removeItem(key):storage.setItem(key,after[key]);known(before,after,prepared,context);}
    }
    exact(after,prepared,context);
    storage.setItem(JOURNAL_KEY,committed);exact(after,committed,context);
    storage.removeItem(JOURNAL_KEY);exact(after,null,context);
    return Object.freeze({committed:true,id});
    }catch(error){return failure(error,attempted);}
   }
    // Keep the deployed Settings/approved cancellation API; both encoders are identical.
    const commitCompact=commit;
  // v2 validates original source-model evidence before the first journal write.
  // Its commit fences require the EXACT phase-known image, not merely either
  // proposed image. New-session recovery alone may inspect known mixed banks.
  function auxValidate(a,context){
   check(typeof options.validateAuxTransition==='function','this reader cannot validate a source-inclusive v2 journal. Keep it for a matching main-game recovery.');
   for(const image of [a.before,a.after]){for(const key of a.keys)validateBank(key,image[key]);if(typeof options.validateImage==='function')options.validateImage(image);}
   options.validateAuxTransition({context,sourceKeys:a.sourceKeys,sources:a.sources,before:a.before,after:a.after});
  }
  function auxGuard(context,a,current,mode){const frame=Object.freeze({version:a.version??2,mode,sourceKeys:Object.freeze([...a.sourceKeys]),expected:Object.freeze({...current})});check(!paused,'saving is paused; a new session is required.');if(a.version===3)options.assertBuildLock();assertOwner(frame);assertContext(context,frame);}
  function auxExact(a,current,raw,context,mode){for(let pass=0;pass<2;pass++){auxGuard(context,a,current,mode);journalMatches(raw);for(const key of a.keys)check(readable(key)===current[key],'phase-known whole native source readback did not match.');auxGuard(context,a,current,mode);journalMatches(raw);}}
  function auxKnown(a,raw,context){
   check(!paused,'saving is paused; a new session is required.');assertOwner();assertContext(context);journalMatches(raw);
   const current={};for(const key of a.keys){const value=readable(key);check(value===a.before[key]||value===a.after[key],'a foreign whole native source bank was found. It has not been overwritten.');current[key]=value;}
   auxExact(a,current,raw,context,'recover');return current;
  }
  function commitAux(request){
   let attempted=false;
   try{
    const input=fields(request,['context','before','after','sourceKeys','sources']),a=auxiliary(input),context=input.context;
    check(typeof context==='string'&&context.length>0,'a current selected-slot context is required.');auxValidate(a,context);const current={...a.before};auxExact(a,current,null,context,'commit');
    const id=token();check(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(id),'invalid transaction identity.');
     const {prepared,committed}=compactWires('source',id,context,a.before,a.after,{sourceKeys:a.sourceKeys,sources:a.sources});
    auxExact(a,current,null,context,'commit');attempted=true;storage.setItem(JOURNAL_KEY,prepared);auxExact(a,current,prepared,context,'commit');
    for(const key of a.keys){auxExact(a,current,prepared,context,'commit');if(a.after[key]!==current[key]){a.after[key]===null?storage.removeItem(key):storage.setItem(key,a.after[key]);current[key]=a.after[key];auxExact(a,current,prepared,context,'commit');}}
    auxExact(a,a.after,prepared,context,'commit');storage.setItem(JOURNAL_KEY,committed);auxExact(a,a.after,committed,context,'commit');storage.removeItem(JOURNAL_KEY);auxExact(a,a.after,null,context,'commit');
    return Object.freeze({committed:true,id});
   }catch(error){return failure(error,attempted);}
  }
  function recoverAux(raw,parsed,markAttempt){
   const j=fields(parsed,['version','id','state','context','before','after','sourceKeys','sources']);
   check(j.version===2&&typeof j.id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(j.id)&&['prepared','committed'].includes(j.state),'unsupported source recovery journal.');check(typeof j.context==='string'&&j.context.length>0,'missing source recovery slot binding.');
   const a=auxiliary(j);auxValidate(a,j.context);const current=auxKnown(a,raw,j.context),target=j.state==='committed'?a.after:a.before;auxExact(a,current,raw,j.context,'recover');
   for(const key of a.keys){auxExact(a,current,raw,j.context,'recover');if(current[key]!==target[key]){markAttempt();target[key]===null?storage.removeItem(key):storage.setItem(key,target[key]);current[key]=target[key];auxExact(a,current,raw,j.context,'recover');}}
   auxExact(a,target,raw,j.context,'recover');markAttempt();storage.removeItem(JOURNAL_KEY);auxExact(a,target,null,j.context,'recover');return Object.freeze({recovered:true,direction:j.state==='committed'?'forward':'rollback',id:j.id});
  }
  function builds(input){
    const keys=BUILD_IMAGE_KEYS,before=fields(input.before,keys),after=fields(input.after,keys),at=stamp(input.at);
   for(const image of [before,after])for(const key of keys)check(image[key]===null||typeof image[key]==='string','raw paid-build banks must be strings or null.');
   check(typeof input.context==='string'&&input.context.length>0&&typeof options.validateBuildTransition==='function'&&typeof options.assertBuildLock==='function','this reader cannot validate a paid-build journal; keep it for the matching main game.');
   options.assertBuildLock();
   validate(before);validate(after);
   options.validateBuildTransition({before,after,context:input.context,command:input.command,at});
   return {version:3,keys,sourceKeys:BUILD_KEYS,before,after,at};
  }
  function commitBuild(request){
   let attempted=false;
   try{
    const input=fields(request,['context','before','after','command','at']),a=builds(input),{context,command}=input,current={...a.before};
    auxExact(a,current,null,context,'commit');
    const id=token();check(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(id),'invalid transaction identity.');
     const {prepared,committed}=compactWires('build',id,context,a.before,a.after,{command,at:a.at});
    auxExact(a,current,null,context,'commit');attempted=true;storage.setItem(JOURNAL_KEY,prepared);auxExact(a,current,prepared,context,'commit');
    // Preserve the materials backup-before-overwrite rule in the same journal.
    for(const key of a.keys){auxExact(a,current,prepared,context,'commit');if(a.after[key]!==current[key]){a.after[key]===null?storage.removeItem(key):storage.setItem(key,a.after[key]);current[key]=a.after[key];auxExact(a,current,prepared,context,'commit');}}
    auxExact(a,a.after,prepared,context,'commit');storage.setItem(JOURNAL_KEY,committed);auxExact(a,a.after,committed,context,'commit');storage.removeItem(JOURNAL_KEY);auxExact(a,a.after,null,context,'commit');
    return Object.freeze({committed:true,id});
   }catch(error){return failure(error,attempted);}
  }
  function recoverBuild(raw,parsed,markAttempt){
   const j=fields(parsed,['version','id','state','context','before','after','command','at']);
   check(j.version===3&&typeof j.id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(j.id)&&['prepared','committed'].includes(j.state),'unsupported paid-build recovery journal.');
   const a=builds(j),current=auxKnown(a,raw,j.context),target=j.state==='committed'?a.after:a.before;auxExact(a,current,raw,j.context,'recover');
   for(const key of a.keys){auxExact(a,current,raw,j.context,'recover');if(current[key]!==target[key]){markAttempt();target[key]===null?storage.removeItem(key):storage.setItem(key,target[key]);current[key]=target[key];auxExact(a,current,raw,j.context,'recover');}}
   auxExact(a,target,raw,j.context,'recover');markAttempt();storage.removeItem(JOURNAL_KEY);auxExact(a,target,null,j.context,'recover');
   return Object.freeze({recovered:true,direction:j.state==='committed'?'forward':'rollback',id:j.id});
  }
  function recover(){
   let attempted=false;
   try{
    check(!paused,'saving is paused; a new session is required for recovery.');
    const raw=readable(JOURNAL_KEY);if(raw===null)return Object.freeze({recovered:false});
     const wire=JSON.parse(raw),parsed=wire?.version===5?decodeCompact(raw,wire):wire;
     if(parsed?.version===2)return recoverAux(raw,parsed,()=>{attempted=true;});
    if(parsed?.version===3)return recoverBuild(raw,parsed,()=>{attempted=true;});
     const j=parsed?.version===4?decodeSettings(raw,parsed):fields(parsed,['version','id','state','context','before','after']);
     check((j.version===1||j.version===4)&&typeof j.id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(j.id)&&['prepared','committed'].includes(j.state),'unsupported recovery journal.');
    check(typeof j.context==='string'&&j.context.length>0,'missing recovery slot binding.');
     const before=banks(j.before),after=banks(j.after);validate(before);validate(after);
    known(before,after,raw,j.context);known(before,after,raw,j.context);
    const target=j.state==='committed'?after:before;
    for(const key of KEYS){
     known(before,after,raw,j.context);
     if(readable(key)!==target[key]){attempted=true;target[key]===null?storage.removeItem(key):storage.setItem(key,target[key]);known(before,after,raw,j.context);}
    }
    exact(target,raw,j.context);attempted=true;
    storage.removeItem(JOURNAL_KEY);exact(target,null,j.context);
    return Object.freeze({recovered:true,direction:j.state==='committed'?'forward':'rollback',id:j.id});
   }catch(error){return failure(error,attempted,true);}
  }
   return Object.freeze({commit,commitCompact,commitAux,commitBuild,recover,status:()=>Object.freeze({writable:!paused,paused,reason})});
 }
 return Object.freeze({JOURNAL_KEY,KEYS,AUX_KEYS,BUILD_KEYS,parseSources:(keys,inputs)=>{const selected=sourceKeys(keys);return {sourceKeys:selected,sources:sourceInputs(inputs,selected)};},create});
});
