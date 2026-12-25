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
  const MARKER_KEY='danis-table.tutorial-journal.commit-marker.v6',MARKER_MAX_UNITS=16*1024;
  const TX_ID=/^[a-zA-Z0-9_-]{1,160}$/,HEX256=/^[0-9a-f]{64}$/;
 const KEYS=Object.freeze(['danis-table.profile.v1','danis-table.run.v1','danis-table.settings.v1']);
  // Semantic journal families (legacy wire v1/v2/v3). The v5 encoder changes
  // only representation; it uses the same fixed image keys, evidence and locks.
   const AUX_KEYS=Object.freeze(['danis-table.daily-streak.v1','danis-table.daily-tasks.v1']);
   const BUILD_KEYS=Object.freeze(['danis-table.bankroll-materials.v1','danis-table.bankroll-materials.backup.v1','danis-table.bankroll-paid.v1']);
   const RANK_KEY='danis-table.rank-coin-grants.v1',RANK_IMAGE_KEYS=Object.freeze([...KEYS,RANK_KEY]);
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
   // Exact UTF-16 JSON lengths for the delta tuples below.  Computing these
   // lengths must not allocate another copy of a large bank string.
   function jsonStringUnits(value){
    let units=2;
    for(let i=0;i<value.length;i++){
     const c=value.charCodeAt(i);
     if(c===34||c===92||c===8||c===9||c===10||c===12||c===13)units+=2;
     else if(c<32)units+=6;
     else if(c>=0xd800&&c<=0xdbff){const next=value.charCodeAt(i+1);if(next>=0xdc00&&next<=0xdfff){units+=2;i++;}else units+=6;}
     else if(c>=0xdc00&&c<=0xdfff)units+=6;
     else units++;
    }
    return units;
   }
   // A small sample only chooses the scanner; both paths are exact.  Low-escape
   // strings use a regexp scan, while escape-heavy strings use the loop above.
   function jsonStringUnitsAdaptive(value){
    const sample=value.length>128?value.slice(0,64)+value.slice(-64):value;
    const density=(sample.match(/["\\\x00-\x1f]|[\ud800-\udfff]/g)||[]).length/sample.length;
    if(density>0.04)return jsonStringUnits(value);
    let units=value.length+2;
    const re=/["\\\x00-\x1f]|[\ud800-\udfff]/g;
    let m;
    while((m=re.exec(value))){
     const c=value.charCodeAt(m.index);
     if(c>=0xd800&&c<=0xdbff){const next=value.charCodeAt(re.lastIndex);if(next>=0xdc00&&next<=0xdfff){re.lastIndex++;continue;}units+=5;}
     else if(c>=0xdc00&&c<=0xdfff)units+=5;
     else if(c===34||c===92||c===8||c===9||c===10||c===12||c===13)units+=1;
     else units+=5;
    }
    return units;
   }
   function jsonUnits(value){
    if(value===null||value===undefined)return 4;
    if(typeof value==='string')return jsonStringUnitsAdaptive(value);
    if(typeof value==='number')return Number.isFinite(value)?String(value).length:4;
    if(typeof value==='boolean')return value?4:5;
    if(Array.isArray(value)){let units=2;for(let i=0;i<value.length;i++){if(i)units++;units+=jsonUnits(value[i]);}return units;}
    const encoded=JSON.stringify(value);return encoded===undefined?4:encoded.length;
   }
   function bankDelta(before,after){
   if(before===after)return ['same'];
   const raw=['raw',after];if(before===null||after===null)return raw;
   const limit=Math.min(before.length,after.length);let left=0,right=0;
   while(left<limit&&before.charCodeAt(left)===after.charCodeAt(left))left++;
   while(right<limit-left&&before.charCodeAt(before.length-1-right)===after.charCodeAt(after.length-1-right))right++;
    const splice=['splice',left,right,after.slice(left,after.length-right)];
    const rawUnits=jsonUnits(raw),spliceUnits=jsonUnits(splice);
    const basic=spliceUnits<rawUnits?splice:raw;
    // Independent edits far apart must not force a second copy of the large
    // common middle. Spend this extra exact scan only on a large literal.
    if(splice[3].length<16384)return basic;
    const runs=copyRuns(before,after,left,right);
    return runs&&jsonUnits(runs)<Math.min(rawUnits,spliceUnits)?runs:basic;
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
    const compactKinds=Object.freeze({pair:{version:1,keys:KEYS,evidence:[]},source:{version:2,keys:AUX_IMAGE_KEYS,evidence:['sourceKeys','sources']},build:{version:3,keys:BUILD_IMAGE_KEYS,evidence:['command','at']},rank:{version:7,keys:RANK_IMAGE_KEYS,evidence:['rankGrant']},coreSource:{version:9,keys:AUX_IMAGE_KEYS,evidence:['sourceKeys','sources','coreSource']}});
   function compactShape(kind){check(typeof kind==='string'&&Object.hasOwn(compactKinds,kind),'unsupported compact recovery kind.');return compactKinds[kind];}
   function compactBanks(image,keys){const out=fields(image,keys);let units=0;for(const k of keys){check(out[k]===null||typeof out[k]==='string','raw compact banks must be strings or null.');units+=out[k]?.length??0;}check(units<=V4_MAX_UNITS,'compact recovery image exceeds its size limit.');return out;}
    function decodeCompact(raw,parsed,state){
     check(raw.length<=V4_MAX_UNITS,'compact recovery frame exceeds its size limit.');
     const v6=parsed.version===6,{version,keys,evidence}=compactShape(parsed.kind),j=fields(parsed,['version','kind','id',...v6?[]:['state'],'context','before','afterDelta',...evidence]);
     const before=compactBanks(j.before,keys),afterDelta=fields(j.afterDelta,keys);
     check((j.version===5&&version!==7||v6&&version!==3)&&JSON.stringify({...j,before,afterDelta})===raw,'noncanonical compact recovery frame.');
    const after={};let units=0;
    for(const k of keys){after[k]=decodeBankDelta(before[k],afterDelta[k],true);units+=after[k]?.length??0;check(units<=V4_MAX_UNITS,'compact recovery image exceeds its size limit.');}
     return {version,id:j.id,state:v6?state:j.state,context:j.context,before,after,...Object.fromEntries(evidence.map(k=>[k,j[k]]))};
    }
    // v8 recovery reads the disk to place every key in its exact phase: the
    // digest of the current bank must equal the frame's before or after
    // digest. Anything else is a foreign bank and is never overwritten.
    function decodeSlim(raw,parsed,state,read,known=null){
     const shape=compactShape(parsed.kind),keys=shape.keys,j=fields(parsed,['version','kind','id','context','before','afterDelta',...shape.evidence]);
     check(j.version===8&&JSON.stringify({...j,before:j.before,afterDelta:j.afterDelta})===raw,'noncanonical slim recovery frame.');
     const refs=fields(j.before,keys),delta=fields(j.afterDelta,keys),before={},after={},phases={};
     const knownRefs=known&&known.refs,knownBefore=known&&known.before,knownAfter=known&&known.after;
     for(const key of keys){
      const ref=refs[key],disk=read(key),kref=knownRefs&&knownRefs[key];
      let hash;
      if(disk===null)hash=null;
      else if(kref&&kref.b!==null&&disk===knownBefore[key])hash=kref.b;
      else if(kref&&kref.a!==null&&disk===knownAfter[key])hash=kref.a;
      else hash=digest(disk);
      check(ref===null||(typeof ref==='object'&&!Array.isArray(ref)&&Object.keys(ref).length===2&&(ref.b===null||HEX256.test(ref.b))&&(ref.a===null||HEX256.test(ref.a))),'invalid slim recovery digest.');
      let phase;
      if(ref===null){check(disk===null,'a foreign whole bank was found. It has not been overwritten.');phase='before';}
      else if(disk===null){check(ref.b===null,'a foreign whole bank was found. It has not been overwritten.');phase=ref.a===null?'after':'before';}
      else if(ref.b!==null&&hash===ref.b)phase='before';
      else if(ref.a!==null&&hash===ref.a)phase='after';
      else throw new Error('a foreign whole bank was found. It has not been overwritten.');
      const target=phase==='after'?disk:decodeBankDelta(disk,delta[key],true);
      let proof;
      if(target===null)proof=null;
      else if(phase==='after')proof=hash;
      else if(kref&&kref.a!==null&&target===knownAfter[key])proof=kref.a;
      else proof=digest(target);
      check(proof===(ref===null?null:ref.a),'slim recovery could not prove the target bank.');
      before[key]=disk;after[key]=target;phases[key]=phase;
     }
     return {version:shape.version,id:j.id,state,context:j.context,before,after,phases,...Object.fromEntries(shape.evidence.map(k=>[k,j[k]]))};
    }
    // SHA-256, RFC 6234. Canonical JSON is well-formed Unicode; refuse any
    // lone surrogate before UTF-8 so distinct input bytes cannot collapse.
    // The writer is deliberately synchronous: no new model/lease yield point.
    const UTF8=typeof TextEncoder==='function'?new TextEncoder():null;
    const K=Object.freeze([
     0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
     0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
     0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
     0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
     0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
     0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
     0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
     0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ]);
    function rotate(x,n){return (x>>>n)|(x<<(32-n));}
    function digest(text){
     check(UTF8&&!/[\uD800-\uDFFF]/u.test(text),'cannot prove exact compact marker bytes.');
     const input=UTF8.encode(text),length=input.length;check(length<=32*1024*1024,'marker digest input exceeds its size limit.');
     const bytes=new Uint8Array((length+72)&~63),w=new Int32Array(64);
     bytes.set(input);bytes[length]=128;
     const view=new DataView(bytes.buffer);view.setUint32(bytes.length-4,length*8); // bounded well below 2^32 bits
     const h=new Int32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
     for(let pos=0;pos<bytes.length;pos+=64){
      for(let i=0;i<16;i++)w[i]=view.getInt32(pos+4*i);
      for(let i=16;i<64;i++){const a=w[i-15],b=w[i-2];w[i]=w[i-16]+(rotate(a,7)^rotate(a,18)^(a>>>3))+w[i-7]+(rotate(b,17)^rotate(b,19)^(b>>>10));}
      let a=h[0],b=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],z=h[7];
      for(let i=0;i<64;i++){
       const s=z+(rotate(e,6)^rotate(e,11)^rotate(e,25))+((e&f)^(~e&g))+K[i]+w[i],t=(rotate(a,2)^rotate(a,13)^rotate(a,22))+((a&b)^(a&c)^(b&c));
       z=g;g=f;f=e;e=(d+s)|0;d=c;c=b;b=a;a=(s+t)|0;
      }
      h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=d;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=z;
     }
     return Array.from(h,x=>(x>>>0).toString(16).padStart(8,'0')).join('');
    }
    function afterDigest(kind,id,context,frame,after){return digest(JSON.stringify([6,kind,id,context,frame,...compactShape(kind).keys.map(k=>after[k])]));}
    // A selected-slot context can contain a large inactive-slot archive. New
    // slim journals keep a {sha256} reference instead of a second full copy;
    // recovery reads the exact current context and verifies that digest. Old
    // raw-context frames remain readable. K keeps only its digest for every
    // kind, so the marker stays bounded even when the archive is very large.
    function markerContext(kind,context){return digest(context);}
    function markerBindsContext(kind,stored,context){
     check(typeof context==='string'&&context.length>0,'a current selected-slot context is required.');
     if(kind==='rank')return stored===digest(context);
     return stored===context||(HEX256.test(stored)&&stored===digest(context));
    }
    function markerHostContext(m,readRankContext){
     const host=typeof readRankContext==='function'?readRankContext():null;
     return typeof host==='string'&&host.length>0&&markerBindsContext(m.kind,m.context,host)?host:null;
    }
    function journalContext(value,readRankContext){
     if(typeof value==='string'){check(value.length>0,'missing recovery slot binding.');return value;}
     const ref=fields(value,['sha256']);
     check(HEX256.test(ref.sha256),'invalid slim journal context digest.');
     const host=typeof readRankContext==='function'?readRankContext():null;
     check(typeof host==='string'&&host.length>0&&digest(host)===ref.sha256,'slim journal context digest does not match the current selected slot.');
     return host;
    }
    function parseMarker(raw){
     check(raw.length<=MARKER_MAX_UNITS,'commit marker exceeds its size limit.');
     const m=fields(JSON.parse(raw),['version','kind','id','context','frame','after']);
     check(m.version===6&&['pair','source','coreSource','rank'].includes(m.kind)&&typeof m.id==='string'&&TX_ID.test(m.id)&&typeof m.context==='string'&&m.context.length>0&&(m.kind!=='rank'||HEX256.test(m.context))&&typeof m.frame==='string'&&HEX256.test(m.frame)&&typeof m.after==='string'&&HEX256.test(m.after)&&JSON.stringify(m)===raw,'invalid or noncanonical commit marker.');
     return m;
    }
    // v8 keeps only a digest pair per key, never a second copy of a bank. The
    // banks themselves are already on disk; the frame only has to prove which
    // phase each one is in. This is what makes a journal fit beside a full save.
    function slimRefs(before,after,keys){const out={};for(const key of keys){const b=before[key],a=after[key];if(b===null&&a===null){out[key]=null;continue}const db=b===null?null:digest(b);out[key]={b:db,a:a===null?null:(a===b?db:digest(a))};}return out;}
    function compactWires(kind,id,context,before,after,evidence={},read){
     const shape=compactShape(kind),keys=shape.keys;
     compactBanks(before,keys);compactBanks(after,keys);
     const slim=kind==='pair'||kind==='source'||kind==='coreSource';
     // Keep paid-build v5 and the existing valid bloat-context fallback. No
     // v5 'prepared' frame is ever paired with an external commit decision.
     const v6=!slim&&kind!=='build'&&UTF8&&(kind==='rank'||JSON.stringify(context).length<MARKER_MAX_UNITS-512);
     check(kind!=='rank'||v6,'Rank Unlock Coins require the bounded exact v6 boundary.');
     const refs=slim?slimRefs(before,after,keys):null;
      const journal=slim
       ?{version:8,kind,id,context:{sha256:digest(context)},before:refs,afterDelta:Object.fromEntries(keys.map(k=>[k,bankDelta(before[k],after[k])])),...evidence}
      :{version:v6?6:5,kind,id,...v6?{}:{state:'prepared'},context,before,afterDelta:Object.fromEntries(keys.map(k=>[k,bankDelta(before[k],after[k])])),...evidence};
     const prepared=JSON.stringify(journal),committed=v6?null:JSON.stringify({...journal,state:'committed'}),decoded=slim?decodeSlim(prepared,JSON.parse(prepared),'prepared',read,{before,after,refs}):decodeCompact(prepared,JSON.parse(prepared),'prepared');
     check((committed?.length??0)<=V4_MAX_UNITS&&keys.every(k=>decoded.after[k]===after[k]&&(slim||decoded.before[k]===before[k]))&&shape.evidence.every(k=>JSON.stringify(decoded[k])===JSON.stringify(evidence[k])),'invalid or oversized compact recovery frame.');
     const bounded=v6||slim,frame=bounded?digest(prepared):null,marker=bounded?JSON.stringify({version:6,kind,id,context:markerContext(kind,context),frame,after:afterDigest(kind,id,context,frame,after)}):null;
     if(bounded)parseMarker(marker);
     return {prepared,committed,marker};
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
 function coreSourceInput(value){const keys=sourceKeys(value.sourceKeys),sources=sourceInputs(value.sources,keys),all=AUX_IMAGE_KEYS,before=fields(value.before,all),after=fields(value.after,all);check(keys.length===1&&keys[0]===AUX_KEYS[1],'a core daily source must bind exactly the canonical Daily Tasks bank.');check(sources[0].kind==='daily-task','a core daily source must carry Daily Tasks observations.');for(const image of [before,after])for(const key of all)check(image[key]===null||typeof image[key]==='string','raw native core source banks must be strings or null.');check(before[KEYS[2]]===after[KEYS[2]],'a native core source transaction cannot change settings.');check(before[AUX_KEYS[0]]===after[AUX_KEYS[0]],'a native core source transaction cannot change Daily Streak.');const cs=fields(value.coreSource,['kind','id','at'],'core source identity');check(['balatro','survey','emerald-poker','emerald-strict-poker'].includes(cs.kind),'unsupported core source kind.');check(typeof cs.id==='string'&&cs.id.length>0&&cs.id.length<=256&&!/[\u0000-\u001f]/.test(cs.id),'invalid core source identity.');check(Number.isSafeInteger(cs.at)&&cs.at>=0&&cs.at<=8640000000000000&&cs.at===sources[0].at,'invalid core source time.');return {sourceKeys:keys,sources,coreSource:cs,keys:all,before,after};}
 function create(options){
  const {storage,assertOwner,assertContext,validateBank,token,onPause}=options;
  check(storage&&typeof storage.getItem==='function'&&typeof storage.setItem==='function'&&typeof storage.removeItem==='function','native Storage required.');
  check([assertOwner,assertContext,validateBank,token].every(fn=>typeof fn==='function'),'native owner, context, schema and token callbacks required.');
  let paused=false,reason='',lastRecovery=null;
  function guard(context){check(!paused,'saving is paused; reload to inspect recovery before retrying.');assertOwner();assertContext(context);}
  function readable(key){const value=storage.getItem(key);check(value===null||typeof value==='string','Storage returned an unreadable raw bank.');return value;}
   function journalMatches(raw,marker=null){check(readable(JOURNAL_KEY)===raw&&readable(MARKER_KEY)===marker,'journal or commit marker changed outside this operation. Keep browser data and recovery evidence.');}
   function exact(image,raw,context,marker=null){
    for(let pass=0;pass<2;pass++){guard(context);journalMatches(raw,marker);for(const key of KEYS)check(readable(key)===image[key],'whole bank readback did not match.');guard(context);journalMatches(raw,marker);}
   }
   function known(before,after,raw,context,marker=null){
    guard(context);journalMatches(raw,marker);
    for(const key of KEYS){const value=readable(key);check(value===before[key]||value===after[key],'a foreign whole bank was found. It has not been overwritten.');}
    guard(context);journalMatches(raw,marker);
   }
   function clearCommitted(fence,marker){
    storage.removeItem(JOURNAL_KEY);fence(null,marker);
    // The frame must be absent and all banks confirmed BEFORE deleting its
    // marker. The opposite order would make a durable success roll back.
    if(marker!==null){storage.removeItem(MARKER_KEY);fence(null,null);}
   }
   function publishCommit(fence,{prepared,committed,marker}){
    if(marker!==null){storage.setItem(MARKER_KEY,marker);fence(prepared,marker);clearCommitted(fence,marker);}
    else{storage.setItem(JOURNAL_KEY,committed);fence(committed,null);clearCommitted(fence,null);}
   }
  function validate(image){for(const key of KEYS)validateBank(key,image[key]);if(typeof options.validateImage==='function')options.validateImage(image);}
  function failure(error,attempted,uncertain=false){
   const message=error instanceof Error?error.message:'native storage or ownership failure';
   // A refused write that was PROVED harmless by readback (storage guard) is
   // not uncertainty: nothing landed, so the instance keeps working.
   const soft=!!error&&error.storageFull===true&&error.intact!==false;
   const mustPause=!soft&&(attempted||uncertain);
   const result=Object.assign(new Error(message+(mustPause?' Saving is paused in this tab; reload to inspect before retrying.':'')),{attempted,reloadRequired:mustPause});
   if(error&&typeof error.code==='string')result.code=error.code;
   if(error&&error.prewrite===true)result.prewrite=true;
   if(soft)Object.assign(result,{storageFull:true,intact:true,reloadRequired:false});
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
      const wires=compactWires('pair',id,context,before,after,{},readable),{prepared}=wires;
    exact(before,null,context);
    attempted=true;storage.setItem(JOURNAL_KEY,prepared);exact(before,prepared,context);
    for(const key of KEYS){
     known(before,after,prepared,context);
     if(after[key]!==before[key]){after[key]===null?storage.removeItem(key):storage.setItem(key,after[key]);known(before,after,prepared,context);}
    }
    exact(after,prepared,context);
     publishCommit((raw,marker)=>exact(after,raw,context,marker),wires);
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
   function auxExact(a,current,raw,context,mode,marker=null){for(let pass=0;pass<2;pass++){auxGuard(context,a,current,mode);journalMatches(raw,marker);for(const key of a.keys)check(readable(key)===current[key],'phase-known whole native source readback did not match.');auxGuard(context,a,current,mode);journalMatches(raw,marker);}}
   function auxKnown(a,raw,context,marker=null){
    check(!paused,'saving is paused; a new session is required.');assertOwner();assertContext(context);journalMatches(raw,marker);
   const current={};for(const key of a.keys){const value=readable(key);check(value===a.before[key]||value===a.after[key],'a foreign whole native source bank was found. It has not been overwritten.');current[key]=value;}
    auxExact(a,current,raw,context,'recover',marker);return current;
  }
  function commitAux(request){
   let attempted=false;
   try{
    const input=fields(request,['context','before','after','sourceKeys','sources']),a=auxiliary(input),context=input.context;
    check(typeof context==='string'&&context.length>0,'a current selected-slot context is required.');auxValidate(a,context);const current={...a.before};auxExact(a,current,null,context,'commit');
    const id=token();check(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(id),'invalid transaction identity.');
      const wires=compactWires('source',id,context,a.before,a.after,{sourceKeys:a.sourceKeys,sources:a.sources},readable),{prepared}=wires;
    auxExact(a,current,null,context,'commit');attempted=true;storage.setItem(JOURNAL_KEY,prepared);auxExact(a,current,prepared,context,'commit');
    for(const key of a.keys){auxExact(a,current,prepared,context,'commit');if(a.after[key]!==current[key]){a.after[key]===null?storage.removeItem(key):storage.setItem(key,a.after[key]);current[key]=a.after[key];auxExact(a,current,prepared,context,'commit');}}
     auxExact(a,a.after,prepared,context,'commit');publishCommit((raw,marker)=>auxExact(a,a.after,raw,context,'commit',marker),wires);
    return Object.freeze({committed:true,id});
   }catch(error){return failure(error,attempted);}
  }
   function coreSourceValidate(a,context){
    check(typeof options.validateCoreSourceTransition==='function','this reader cannot validate a coreSource journal. Keep it for a matching main-game recovery.');
    for(const image of [a.before,a.after]){for(const key of a.keys)validateBank(key,image[key]);if(typeof options.validateImage==='function')options.validateImage(image);}
    options.validateCoreSourceTransition({context,sourceKeys:a.sourceKeys,sources:a.sources,coreSource:a.coreSource,before:a.before,after:a.after});
   }
   function commitCoreSource(request){
    let attempted=false;
    try{
     const input=fields(request,['context','before','after','sourceKeys','sources','coreSource']),a=coreSourceInput(input),context=input.context;
     check(typeof context==='string'&&context.length>0,'a current selected-slot context is required.');coreSourceValidate(a,context);const current={...a.before};auxExact(a,current,null,context,'commit');
     const id=token();check(typeof id==='string'&&TX_ID.test(id),'invalid transaction identity.');
     const wires=compactWires('coreSource',id,context,a.before,a.after,{sourceKeys:a.sourceKeys,sources:a.sources,coreSource:a.coreSource},readable),{prepared}=wires;
     auxExact(a,current,null,context,'commit');attempted=true;storage.setItem(JOURNAL_KEY,prepared);auxExact(a,current,prepared,context,'commit');
     for(const key of a.keys){auxExact(a,current,prepared,context,'commit');if(a.after[key]!==current[key]){a.after[key]===null?storage.removeItem(key):storage.setItem(key,a.after[key]);current[key]=a.after[key];auxExact(a,current,prepared,context,'commit');}}
     auxExact(a,a.after,prepared,context,'commit');publishCommit((raw,marker)=>auxExact(a,a.after,raw,context,'commit',marker),wires);
     return Object.freeze({committed:true,id});
    }catch(error){return failure(error,attempted);}
   }
   function recoverAux(raw,parsed,markAttempt,marker=null){
   const j=fields(parsed,['version','id','state','context','before','after','sourceKeys','sources']);
   check(j.version===2&&typeof j.id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(j.id)&&['prepared','committed'].includes(j.state),'unsupported source recovery journal.');check(typeof j.context==='string'&&j.context.length>0,'missing source recovery slot binding.');
    const a=auxiliary(j);auxValidate(a,j.context);const current=auxKnown(a,raw,j.context,marker),target=j.state==='committed'?a.after:a.before;auxExact(a,current,raw,j.context,'recover',marker);
    for(const key of a.keys){auxExact(a,current,raw,j.context,'recover',marker);if(current[key]!==target[key]){markAttempt();target[key]===null?storage.removeItem(key):storage.setItem(key,target[key]);current[key]=target[key];auxExact(a,current,raw,j.context,'recover',marker);}}
     auxExact(a,target,raw,j.context,'recover',marker);markAttempt();clearCommitted((next,m)=>auxExact(a,target,next,j.context,'recover',m),marker);return Object.freeze({recovered:true,direction:j.state==='committed'?'forward':'rollback',id:j.id});
   }
   function rankImages(input){
    const {context,rankGrant}=input,keys=RANK_IMAGE_KEYS,before=compactBanks(input.before,keys),after=compactBanks(input.after,keys);
    check(typeof context==='string'&&context.length>0&&typeof options.validateRankTransition==='function'&&typeof options.validateRankBank==='function','this reader cannot validate a Rank Unlock Coin journal; keep it for the matching main game.');
    validate(before);validate(after);options.validateRankTransition({context,before,after,rankGrant});
    return {version:7,sourceKeys:[RANK_KEY],keys,before,after};
   }
   function commitRank(request){
    let attempted=false;
    try{
     const input=fields(request,['context','before','after','rankGrant']),a=rankImages(input),{context,rankGrant}=input,current={...a.before};
     auxExact(a,current,null,context,'commit');const id=token();check(typeof id==='string'&&TX_ID.test(id),'invalid transaction identity.');
     const wires=compactWires('rank',id,context,a.before,a.after,{rankGrant},readable),{prepared}=wires;
     auxExact(a,current,null,context,'commit');attempted=true;storage.setItem(JOURNAL_KEY,prepared);auxExact(a,current,prepared,context,'commit');
     for(const key of a.keys){auxExact(a,current,prepared,context,'commit');if(a.after[key]!==current[key]){a.after[key]===null?storage.removeItem(key):storage.setItem(key,a.after[key]);current[key]=a.after[key];auxExact(a,current,prepared,context,'commit');}}
     publishCommit((raw,marker)=>auxExact(a,a.after,raw,context,'commit',marker),wires);
     return Object.freeze({committed:true,id});
    }catch(error){return failure(error,attempted);}
   }
   function recoverRank(raw,j,attempt,marker){
    check(typeof j.id==='string'&&TX_ID.test(j.id)&&['prepared','committed'].includes(j.state),'invalid Rank Unlock Coin recovery identity.');
    const a=rankImages(j),current=auxKnown(a,raw,j.context,marker),target=j.state==='committed'?a.after:a.before;
    for(const key of a.keys){auxExact(a,current,raw,j.context,'recover',marker);if(current[key]!==target[key]){attempt();target[key]===null?storage.removeItem(key):storage.setItem(key,target[key]);current[key]=target[key];auxExact(a,current,raw,j.context,'recover',marker);}}
    auxExact(a,target,raw,j.context,'recover',marker);attempt();clearCommitted((next,m)=>auxExact(a,target,next,j.context,'recover',m),marker);
    return Object.freeze({recovered:true,direction:j.state==='committed'?'forward':'rollback',id:j.id});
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
    function recoverOrphan(marker,attempt){
     const m=parseMarker(marker),keys=compactShape(m.kind).keys;
     const context=markerHostContext(m,options.readRankContext);
     check(context!==null,'orphan marker does not bind this exact selected-slot context.');
     guard(context);journalMatches(null,marker);
     check(markerBindsContext(m.kind,m.context,context),'orphan marker does not bind this exact selected-slot context.');
     const image=compactBanks(Object.fromEntries(keys.map(k=>[k,readable(k)])),keys);
     check(afterDigest(m.kind,m.id,context,m.frame,image)===m.after,'orphan marker does not bind the exact current banks; no banks were changed.');
     for(const key of keys){if(key===RANK_KEY){check(typeof options.validateRankBank==='function','a matching Rank Unlock Coin reader is required.');options.validateRankBank(image[key]);}else validateBank(key,image[key]);}if(typeof options.validateImage==='function')options.validateImage(image);if(m.kind==='coreSource'){check(typeof options.validateCoreSourceImage==='function','this reader cannot validate a coreSource journal. Keep it for a matching main-game recovery.');options.validateCoreSourceImage(image);}
     function fence(value){for(let pass=0;pass<2;pass++){guard(context);journalMatches(null,value);for(const key of keys)check(readable(key)===image[key],'orphan marker banks changed.');guard(context);journalMatches(null,value);}}
    fence(marker);attempt();storage.removeItem(MARKER_KEY);fence(null);
    return Object.freeze({recovered:true,direction:'marker-only',id:m.id});
   }
   // A committed transaction is never rolled back: the frame is cleared only
   // once every bank provably holds its after image. A prepared frame whose
   // banks are all still at their before image is dropped without a write,
   // because nothing was applied. If a write is refused because the storage is
   // full, the frame itself is the biggest object in it and its whole content
   // is already in memory, so it is removed first and the write retried once.
   function planFromCompact(parsed,kind){
    const keys=compactShape(kind).keys,before={},after={},phases={};
    for(const key of keys){const disk=readable(key);check(disk===parsed.before[key]||disk===parsed.after[key],'a foreign whole bank was found. It has not been overwritten.');before[key]=parsed.before[key];after[key]=parsed.after[key];phases[key]=disk===parsed.after[key]?'after':'before';}
    return {id:parsed.id,state:parsed.state,context:parsed.context,before,after,phases,canRollback:true,evidence:Object.fromEntries(compactShape(kind).evidence.map(k=>[k,parsed[k]]))};
   }
   // The frame header contract: prepared rolls back, committed rolls forward.
   // A v8 frame keeps no copy of the before image, so a mixed prepared frame
   // can only be finished forward — every bank is proven by its digest first.
   function recoveryDirection(plan,keys){
    const allBefore=keys.every(key=>plan.phases[key]==='before'),allAfter=keys.every(key=>plan.phases[key]==='after');
    if(plan.state==='committed')return 'forward';
    if(allBefore||allAfter)return 'clear';
    return plan.canRollback?'rollback':'forward';
   }
    // A frame that can no longer be applied from disk is rewritten as a v8
    // forward frame, so a reload always has a way to finish the same work.
    function forwardFrame(wire,plan,target){
     const shape=compactShape(wire.kind),keys=shape.keys,before={},afterDelta={};
     const forward=target===plan.after;
     for(const key of keys){
      const disk=readable(key),want=target[key];let ref;
      if(disk===null)ref=want===null?(forward?{b:null,a:null}:null):{b:null,a:digest(want)};
      else if(want===null)ref={b:digest(disk),a:null};
      else if(disk===want)ref=forward?{b:null,a:digest(disk)}:{b:digest(disk),a:digest(disk)};
      else ref={b:digest(disk),a:digest(want)};
      before[key]=ref;afterDelta[key]=['raw',want];
     }
      const context=typeof wire.context==='string'?{sha256:digest(plan.context)}:wire.context;
      const frame={version:8,kind:wire.kind,id:wire.id,context,before,afterDelta};
     for(const name of shape.evidence)frame[name]=plan.evidence?plan.evidence[name]:wire[name];
     return JSON.stringify(frame);
   }
    function recoverPlan(raw,wire,marker,plan){
     const m=marker===null?null:parseMarker(marker),keys=compactShape(wire.kind).keys;
     plan={...plan,context:journalContext(plan.context,options.readRankContext)};
     if(m!==null)check(m.id===wire.id&&m.kind===wire.kind&&markerBindsContext(m.kind,m.context,plan.context)&&digest(raw)===m.frame&&afterDigest(m.kind,m.id,plan.context,m.frame,plan.after)===m.after,'commit marker does not bind this exact recovery frame.');
    guard(plan.context);
    for(const key of keys){validateBank(key,plan.after[key]);if(plan.canRollback)validateBank(key,plan.before[key]);}
    const direction=recoveryDirection(plan,keys),target=direction==='forward'?plan.after:plan.before;
    if(typeof options.validateImage==='function')options.validateImage(target);
    if(wire.kind==='coreSource'){
     const evidence=plan.evidence||plan,allBefore=keys.every(key=>plan.phases[key]==='before');
     if(plan.canRollback||allBefore){
      check(typeof options.validateCoreSourceTransition==='function','this reader cannot validate a coreSource journal. Keep it for a matching main-game recovery.');
      options.validateCoreSourceTransition({context:plan.context,sourceKeys:evidence.sourceKeys,sources:evidence.sources,coreSource:evidence.coreSource,before:plan.before,after:plan.after});
     }else{
      check(typeof options.validateCoreSourceTarget==='function','this reader cannot validate a coreSource journal. Keep it for a matching main-game recovery.');
      options.validateCoreSourceTarget({context:plan.context,sourceKeys:evidence.sourceKeys,sources:evidence.sources,coreSource:evidence.coreSource,after:plan.after});
     }
    }
    const needed=keys.filter(key=>readable(key)!==target[key]);
    // Keep the write-ahead frame until every target bank is readable.  Deleting
    // it first creates an unrecoverable mixed image if the process crashes
    // between removeItem and the first bank write.
    if(marker===null&&needed.length){
     const compacted=forwardFrame(wire,plan,target);
     if(compacted.length<raw.length)try{
      // setItem replaces the old frame atomically.  If it shrinks, it frees
      // headroom without a remove/set crash window; a failed replacement leaves
      // the original frame in place for the next reload.
      storage.setItem(JOURNAL_KEY,compacted);
      check(readable(JOURNAL_KEY)===compacted&&readable(MARKER_KEY)===null,'recovery frame readback did not match.');
     }catch(error){throw Object.assign(new Error('Storage is full: recovery could not finish. The remaining banks were kept for the next reload.'),{storageFull:true,intact:false,attempted:true,reloadRequired:false,pendingRecovery:true});}
    }
    let writes=0;
    try{
     for(const key of needed){
      const want=target[key];
      want===null?storage.removeItem(key):storage.setItem(key,want);
      writes++;
      check(readable(key)===want,'whole bank readback did not match after recovery.');
     }
     for(const key of keys)check(readable(key)===target[key],'whole bank readback did not match after recovery.');
    }catch(error){
     // The original frame is still present.  Leave it untouched so reload can
     // resume from the exact before/after phases; never rewrite it over an
     // existing commit marker or after a crash has removed it.
     throw Object.assign(new Error('Storage is full: recovery could not finish. The remaining banks were kept for the next reload.'),{storageFull:true,intact:false,attempted:true,reloadRequired:false,pendingRecovery:true});
    }
    storage.removeItem(JOURNAL_KEY);
    if(marker!==null)storage.removeItem(MARKER_KEY);
    for(const key of keys)check(readable(key)===target[key],'the cleared recovery frame changed a bank.');
    return Object.freeze({recovered:true,direction,writes,freed:writes>0,id:wire.id});
   }
   function recover(){const result=runRecover();lastRecovery=result;return result;}
   function discardInvalidCoreSourceJournal(){
    if(paused)return null;
    let raw,marker;try{raw=readable(JOURNAL_KEY);marker=readable(MARKER_KEY);}catch(_){return null;}
    if(raw===null&&marker===null)return null;
    let wire=null,parsedMarker=null;try{if(raw!==null)wire=JSON.parse(raw);}catch(_){wire=null;}try{if(marker!==null)parsedMarker=parseMarker(marker);}catch(_){try{parsedMarker=marker===null?null:JSON.parse(marker);}catch(_){parsedMarker=null;}}
    const looksCore=(raw!==null&&(wire?.kind==='coreSource'||/"kind"\s*:\s*"coreSource"/.test(raw)||/"coreSource"\s*:/.test(raw)))||parsedMarker?.kind==='coreSource'||(marker!==null&&/"kind"\s*:\s*"coreSource"/.test(marker));
    if(!looksCore)return null;
    let context=null;try{
       if(typeof wire?.context==='string')context=wire.context;
       else if(wire?.context&&typeof wire.context==='object'){try{context=journalContext(wire.context,options.readRankContext);}catch(_){return null;}}
       else if(parsedMarker!==null)context=markerHostContext(parsedMarker,options.readRankContext)??parsedMarker.context;
    }catch(_){}
    try{assertOwner();if(context!==null)assertContext(context);}catch(_){return null;}
    const image={};try{for(const key of AUX_IMAGE_KEYS)image[key]=readable(key);for(const key of AUX_IMAGE_KEYS)validateBank(key,image[key]);if(typeof options.validateImage==='function')options.validateImage(image);if(typeof options.validateCoreSourceImage==='function')options.validateCoreSourceImage(image);else return null;}catch(_){return null;}
    storage.removeItem(JOURNAL_KEY);if(marker!==null)storage.removeItem(MARKER_KEY);
    return Object.freeze({recovered:true,direction:'discarded',writes:0,freed:false,id:typeof wire?.id==='string'?wire.id:typeof parsedMarker?.id==='string'?parsedMarker.id:null,warning:'The rejected core daily source recovery frame was discarded; the readable whole save was kept unchanged.'});
   }
   function runRecover(){
   let attempted=false;
   try{
    check(!paused,'saving is paused; a new session is required for recovery.');
     const raw=readable(JOURNAL_KEY),marker=readable(MARKER_KEY);if(raw===null)return marker===null?Object.freeze({recovered:false}):recoverOrphan(marker,()=>{attempted=true;});
      const wire=JSON.parse(raw),v6=wire?.version===6,slim=wire?.version===8;
      check(marker===null||v6||slim,'a commit marker cannot belong to this version of recovery frame.');
      if(slim){check(wire.kind==='pair'||wire.kind==='source'||wire.kind==='coreSource','unsupported slim recovery frame.');return recoverPlan(raw,wire,marker,decodeSlim(raw,wire,marker===null?'prepared':'committed',readable));}
      const parsed=wire?.version===5||v6?decodeCompact(raw,wire,marker===null?'prepared':'committed'):wire;
       if((wire?.version===5||v6)&&(wire.kind==='pair'||wire.kind==='source'))return recoverPlan(raw,wire,marker,planFromCompact(parsed,wire.kind));
       if(marker!==null){const m=parseMarker(marker);check(m.id===wire.id&&m.kind===wire.kind&&markerBindsContext(m.kind,m.context,wire.context)&&digest(raw)===m.frame&&afterDigest(m.kind,m.id,wire.context,m.frame,parsed.after)===m.after,'commit marker does not bind this exact recovery frame.');}
       if(parsed?.version===7){check(v6&&wire.kind==='rank','Rank Unlock Coin recovery requires its compact v6 frame.');return recoverRank(raw,parsed,()=>{attempted=true;},marker);}
      if(parsed?.version===2)return recoverAux(raw,parsed,()=>{attempted=true;},marker);
    if(parsed?.version===3)return recoverBuild(raw,parsed,()=>{attempted=true;});
     const j=parsed?.version===4?decodeSettings(raw,parsed):fields(parsed,['version','id','state','context','before','after']);
     check((j.version===1||j.version===4)&&typeof j.id==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(j.id)&&['prepared','committed'].includes(j.state),'unsupported recovery journal.');
    check(typeof j.context==='string'&&j.context.length>0,'missing recovery slot binding.');
     const before=banks(j.before),after=banks(j.after);validate(before);validate(after);
     known(before,after,raw,j.context,marker);known(before,after,raw,j.context,marker);
    const target=j.state==='committed'?after:before;
    for(const key of KEYS){
      known(before,after,raw,j.context,marker);
      if(readable(key)!==target[key]){attempted=true;target[key]===null?storage.removeItem(key):storage.setItem(key,target[key]);known(before,after,raw,j.context,marker);}
    }
     exact(target,raw,j.context,marker);attempted=true;
     clearCommitted((next,m)=>exact(target,next,j.context,m),marker);
    return Object.freeze({recovered:true,direction:j.state==='committed'?'forward':'rollback',id:j.id});
   }catch(error){
    if(!(error&&error.storageFull===true)){const discarded=discardInvalidCoreSourceJournal();if(discarded)return discarded;}
    return failure(error,attempted,true);
   }
  }
    return Object.freeze({commit,commitCompact,commitAux,commitCoreSource,commitBuild,commitRank,recover,status:()=>Object.freeze({writable:!paused,paused,reason,recovery:lastRecovery})});
 }
   return Object.freeze({JOURNAL_KEY,MARKER_KEY,KEYS,AUX_KEYS,BUILD_KEYS,RANK_KEY,digest,parseSources:(keys,inputs)=>{const selected=sourceKeys(keys);return {sourceKeys:selected,sources:sourceInputs(inputs,selected)};},create});
});
