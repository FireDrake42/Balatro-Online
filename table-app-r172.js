/* Balatro Online — original local-first interface. No third-party runtime. */
(async function(tableBoot){'use strict';
tableBoot('local');
/* ---- Storage safety (v18) ------------------------------------------------
 * A full disk must never kill the game. Safari never reports its per-origin
 * ceiling, so BUDGET is a MODEL, not a promise: we stop 12% short of the
 * 5 MiB WebKit model so an ordinary save does not reach the real wall. If the
 * model is wrong and the browser still refuses a write, the refusal is proved
 * harmless by readback (same value, no journal) and stays non-fatal. Only a
 * refusal we cannot prove harmless keeps the existing pause.
 * This panel creates no keys: removeItem is the only write it performs.
 */
const storageGuard=(function(){
 const BUDGET=4718592;
 const BANK=new Set(['danis-table.profile.v1','danis-table.run.v1','danis-table.settings.v1']);
 const META='danis-table.save-slots.v1',DERIVED='danis-table.survey-session.',NO_SAVE_KEY='danis-table.storage.no-save.v1';
 const JOURNAL=/journal\./,MARKER=/commit-marker/,BACKUP=/(?:^|\.)backup(?:\.|$)|\.legacy\.|manual-recovery|ending-backup/;
 let noSave=false,lastFull=null,panel=null,exported=false,armed=false,pendingRemove=null;
 const hooks={exportEvidence:null,recovery:null};
 let lastRecovery=null;
 function record(result){lastRecovery=result||null;try{if(typeof hooks.recovery==='function')hooks.recovery(lastRecovery)}catch(_){/* a diagnostic hook never blocks a boot */}}
 const units=text=>typeof text==='string'?text.length:0,bytes=text=>units(text)*2;
 const area=()=>{try{return window.localStorage}catch(_){return null}};
 function total(){const s=area();if(!s)return 0;let n=0;try{for(let i=0;i<s.length;i++){const k=s.key(i);n+=bytes(k)+bytes(s.getItem(k))}}catch(_){/* an unreadable area counts as zero */}return n}
 function kind(key){
  if(BANK.has(key))return 'bank';
  if(key===META)return 'slots';
  if(JOURNAL.test(key)||MARKER.test(key))return 'journal';
  if(BACKUP.test(key))return 'backup';
  if(key.startsWith(DERIVED))return 'derived';
  return 'data';
 }
 function census(){const s=area(),rows=[];if(!s)return rows;try{for(let i=0;i<s.length;i++){const key=s.key(i),value=s.getItem(key);rows.push({key,bytes:bytes(key)+bytes(value),kind:kind(key)})}}catch(_){return rows}return rows.sort((a,b)=>b.bytes-a.bytes)}
 function hasJournal(){const s=area();if(!s)return false;try{for(let i=0;i<s.length;i++){const k=s.key(i);if(JOURNAL.test(k)||MARKER.test(k))return true}}catch(_){return false}return false}
 function isQuota(error){return !!error&&(error.name==='QuotaExceededError'||error.code===22||error.code===1014||/quota|exceeded the quota/i.test(String(error.message||'')))}
 function full(fields){
  return Object.assign(new Error('Storage is full: the browser refused to write. Nothing was written and every saved game is unchanged.'),{name:'BOStorageFull',storageFull:true,intact:true,attempted:false,reloadRequired:false},fields);
 }
 function install(){
  const proto=window.Storage&&window.Storage.prototype;if(!proto||proto.setItem.__boStorageGuard)return;
  const native=proto.setItem;
  function setItem(key,value){
   if(this!==window.localStorage)return native.call(this,key,value);
   const text=String(key),raw=String(value);
   if(noSave)throw full({reason:'no-save',key:text});
   const before=this.getItem(text),current=total(),projected=current-bytes(before)+bytes(raw);
   if(projected>BUDGET)throw full({reason:'preflight',key:text,projected,current});
   try{native.call(this,text,raw)}
   catch(error){
    if(!isQuota(error))throw error;
    // The proof that a refused write was harmless is that THIS key is
    // unchanged. A pending journal is not a change: recovery writes happen
    // with the journal on purpose, and must not turn into a fatal pause.
    let intact=false,journal=true;try{intact=this.getItem(text)===before;journal=hasJournal()}catch(_){intact=false}
    throw Object.assign(full({reason:'quota',key:text,projected,current}),{intact,journal,attempted:true,reloadRequired:!intact});
   }
  }
  setItem.__boStorageGuard=true;proto.setItem=setItem;
 }
 function note(error){if(error&&error.storageFull)lastFull={reason:error.reason,key:error.key,projected:error.projected,current:error.current,at:Date.now(),intact:error.intact!==false}}
 function remove(key){
  const s=area(),row=census().find(item=>item.key===key);
  if(!s||!row)throw Error('That key is not present any more.');
  if(row.kind!=='derived'&&row.kind!=='backup')throw Error('That key is not removable: only leftover sessions and old copies may be deleted.');
  s.removeItem(key);
  if(s.getItem(key)!==null)throw Error('The browser refused to delete that key.');
  return row.bytes;
 }
 function setNoSave(on,persist=true){noSave=!!on;try{if(noSave&&persist)window.sessionStorage.setItem(NO_SAVE_KEY,'1');else window.sessionStorage.removeItem(NO_SAVE_KEY)}catch(_){/* tab-local only */}}
 function takeNoSave(){try{const on=window.sessionStorage.getItem(NO_SAVE_KEY)==='1';if(on)window.sessionStorage.removeItem(NO_SAVE_KEY);return on}catch(_){return false}}
 const ratio=()=>total()/BUDGET;
 function fmt(n){return n>=1048576?(n/1048576).toFixed(2)+' MB':n>=1024?(n/1024).toFixed(1)+' KB':n+' B'}
 function esc(text){return String(text).replace(/[&<>"]/g,c=>c==='&'?'&amp;':c==='<'?'&lt;':c==='>'?'&gt;':'&quot;')}
 function render(){
  if(!panel)return;
  const rows=census(),used=total(),head=Math.round(Math.min(1,used/BUDGET)*100),removableRows=rows.filter(row=>row.kind==='derived'||row.kind==='backup'),parts=[];
  parts.push('<h2 style="margin:0 0 4px;font-size:19px">'+(lastFull?'Storage full':'Storage nearly full')+'</h2>');
  parts.push('<p style="margin:0 0 10px">The browser refused to save, so <b>nothing was written</b> and your saved games are unchanged. Only saving is stopped: you can still look around, free space or export your evidence.</p>');
  parts.push('<p style="margin:0 0 10px"><b>'+fmt(used)+'</b> used of a modelled <b>'+fmt(BUDGET)+'</b> ('+head+'%).</p>');
  if(noSave)parts.push('<p style="margin:0 0 10px;color:#ffb4a2"><b>Not saving:</b> this session lives in memory only and is lost when you close the tab.</p>');
  else if(hooks.paused&&hooks.paused())parts.push('<p style="margin:0 0 10px;color:#ffd9a2"><b>Saving is paused in this tab.</b> The game keeps running. Free some space, then reload to save again; nothing on disk was erased.</p>');
  if(lastFull&&lastFull.key)parts.push('<p style="margin:0 0 10px;opacity:.85">Refused while writing <code>'+esc(lastFull.key)+'</code> ('+esc(lastFull.reason||'quota')+').</p>');
  parts.push('<table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr><th style="text-align:left">Key</th><th style="text-align:right">Size</th><th style="text-align:left">Kind</th></tr></thead><tbody>');
  for(const row of rows)parts.push('<tr><td style="padding:2px 0;word-break:break-all">'+esc(row.key)+'</td><td style="text-align:right;white-space:nowrap">'+fmt(row.bytes)+'</td><td style="white-space:nowrap;opacity:.8">'+row.kind+'</td></tr>');
  parts.push('</tbody></table>');
  parts.push('<div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0">');
  parts.push('<button class="btn" type="button" data-storage-action="export"'+(exported?' disabled':'')+'>'+(exported?'Export requested again':'Export recovery evidence')+'</button>');
  parts.push('<button class="btn" type="button" data-storage-action="free">'+(armed?'Hide free space':'Free space')+'</button>');
  if(lastFull&&lastFull.intact!==false)parts.push('<button class="btn" type="button" data-storage-action="nosave">'+(noSave?'Stop playing without saving':'Play without saving')+'</button>');
  parts.push('<button class="btn primary" type="button" data-storage-action="reload">Reload safely</button>');
  parts.push('<button class="btn ghost" type="button" data-storage-action="close">Close</button>');
  parts.push('</div>');
  if(armed){
   parts.push('<h3 style="margin:16px 0 4px;font-size:16px">Free space</h3>');
   if(!removableRows.length)parts.push('<p style="margin:0">Nothing here is provably disposable. Your three save banks, the slot list and pending journals are never offered.</p>');
   else{
    parts.push('<p style="margin:0 0 6px">Only leftover survey sessions and old copies are listed. Each one needs its own tick and deleting is permanent.</p>');
    for(const row of removableRows)parts.push('<label style="display:block;margin:4px 0"><input type="checkbox" data-storage-key="'+esc(row.key)+'"'+(pendingRemove&&pendingRemove.includes(row.key)?' checked':'')+'> '+esc(row.key)+' · '+fmt(row.bytes)+' · '+row.kind+(row.kind==='backup'?' — <b>this deletes a safety net</b>':' — leftover session')+'</label>');
    parts.push('<p style="margin:8px 0 0;opacity:.85">'+(exported?'Evidence export requested. Check your downloads.':'Export the evidence first: that button is read-only and never repairs or changes a bank.')+'</p>');
    parts.push('<div style="display:flex;gap:8px;margin-top:8px"><button class="btn" type="button" data-storage-action="remove"'+(exported?'':' disabled')+'>'+(pendingRemove?'Remove '+pendingRemove.length+' permanently':'Remove selected')+'</button></div>');
   }
  }
  if(lastFull&&lastFull.intact!==false)parts.push('<p style="margin:12px 0 0;opacity:.85">Playing without saving keeps this session in memory only: nothing is written, so everything you do is lost when you close the tab. Use it to keep playing, never to store progress.</p>');
  if(lastFull&&lastFull.intact===false)parts.push('<p style="margin:12px 0 0;color:#ffb4a2">A write was left uncertain, so saving stays paused until you reload. Do not clear browser data.</p>');
  panel.innerHTML=parts.join('');
 }
 function onPanel(event){
  const action=event.target.closest('[data-storage-action]')?.dataset.storageAction;
  if(!action)return;
  if(action==='close')return close();
  if(action==='reload')return window.location.reload();
  if(action==='export'){try{hooks.exportEvidence?.()}catch(_){/* the export reports its own failure */}exported=true;return render()}
  if(action==='free'){armed=!armed;pendingRemove=null;return render()}
  if(action==='nosave'){const next=!noSave;setNoSave(next);if(next)banner();else document.querySelector('#storage-no-save')?.remove();return render()}
  if(action==='remove'){
   const keys=[...panel.querySelectorAll('[data-storage-key]')].filter(box=>box.checked).map(box=>box.dataset.storageKey);
   if(!keys.length)return;
   if(!pendingRemove){pendingRemove=keys;return render()}
   const errors=[];for(const key of pendingRemove){try{remove(key)}catch(error){errors.push(error.message)}}
   pendingRemove=null;render();
   if(errors.length)window.alert?.(errors.join('\n'));
   return;
  }
 }
 function sheet(error){
  note(error);
  if(panel&&panel.isConnected)return render(),panel;
  panel=document.createElement('section');panel.id='storage-full';panel.className='storage-full';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Storage full');
  panel.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:2147483200;max-height:86vh;overflow:auto;background:#15100c;color:#f4e7cf;border-top:3px solid #c9a227;padding:14px 16px 20px;font:14px/1.45 system-ui,sans-serif;box-shadow:0 -8px 40px #000c';
  panel.addEventListener('click',onPanel);panel.addEventListener('change',()=>{});
  document.body.append(panel);render();return panel;
 }
 function close(){if(panel){panel.remove();panel=null}}
 function badge(){
  if(document.querySelector('#storage-near-full'))return null;
  if(total()<BUDGET*0.9)return null;
  const host=document.querySelector('.header-right');if(!host)return null;
  const button=document.createElement('button');button.id='storage-near-full';button.className='icon-button';button.type='button';
  button.title='Storage '+Math.round(total()/BUDGET*100)+'% full — open storage tools';button.textContent='⚠';
  button.onclick=()=>{armed=false;sheet(null)};
  host.insertBefore(button,host.firstChild);return button;
 }
 function banner(){
  if(!noSave||document.querySelector('#storage-no-save'))return;
  const node=document.createElement('div');node.id='storage-no-save';
  node.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:2147483100;background:#7a1f12;color:#ffe9e2;font:13px/1.4 system-ui,sans-serif;padding:6px 10px;text-align:center';
  node.textContent='Not saving: this session lives in memory only. Everything you do here is lost when you close the tab.';
  document.body.append(node);
 }
 return {BUDGET,bytes,total,census,kind,remove,isQuota,install,sheet,close,badge,banner,note,record,recovery:()=>lastRecovery,render,setNoSave,takeNoSave,noSave:()=>noSave,ratio,hooks,fmt,isSoft:error=>!!error&&error.storageFull===true&&error.intact!==false};
})();
try{window.BOStorageGuard=storageGuard}catch(_){/* a blocked window is not a save state */}
storageGuard.install();
try{storageGuard.takeNoSave()}catch(_){/* a reload always returns to normal saving */}
storageGuard.hooks.exportEvidence=()=>nativeRecoveryExport();
storageGuard.hooks.paused=()=>{try{return saveReadBlocked===true||storageOK===false}catch(_){return false}};
const __boGPDiagD1=(function(){'use strict';
 try{
  let __boGPDiagD1_active=null,__boGPDiagD1_pending=null,__boGPDiagD1_first=null;
  const __boGPDiagD1_prefix="Games PROFILE saving is uncertain. Rewards may already be saved. Do not retry; reload safely. ",__boGPDiagD1_stages=new Set(["admission","writer-admission","journal-clear","slot-current","companion-validation","interest-validation","whole-profile-read","whole-bank-admission","whole-bank-owner","companion-read","companion-parse","companion-signature","serialize","profile-owner","profile-slot-current","legacy-profile-risk","transfer-begin","set-item-resolve","set-item-call","profile-witness","profile-slot-confirm","profile-readback-1","profile-owner-post","profile-slot-post","profile-readback-2","legacy-profile-publish","companion-signature-publish","profile-publish-witness","transfer-finish","unknown"]),__boGPDiagD1_paths=new Set(["/achievement-xp.js","/achievements-data.js","/table-app-r167.js","/cloud-save-r168.js","/daily-streak-ui-r168.js","/daily-tasks-ui-r168.js","/emerald-ui-r168.js","/expansion-host-r168.js","/feature-power-r168.js","/game-offers-ui-r168.js","/i18n-r168.js","/interest-graphs-r168.js","/late-level-rules-r168.js","/levels-enhancements-r168.js","/levels-ui-r168.js","/moving-panels-r168.js","/native-player-xp-r168.js","/native-profile-host-r168.js","/passive-money-controller-r168.js","/potions-ui-r168.js","/power-settings-ui-r168.js","/save-slots-r168.js","/session-fps-r168.js","/surveys-ui-r168.js","/table-app-r168.js","/table-app-r168-r3.js","/view-options-r168.js","/compound-interest-proof-rci-09fc5967e8b4d421a99b28ec9855dc93b8f2cda0502a3f785b1a8833d997b359.js","/exp-interest-rci-fef16af54ac6ab74c32503e3cd8bc7e1adddc7c05303a57c6673e34cafbef5ab.js","/app.js","/arcade-cycle-data.js","/audio.js","/battery-controller.js","/battery-display.js","/battery-ui.js","/battery.js","/cloud-save.js","/collection-tracking.js","/compound-interest-proof.js","/custom-images.js","/daily-streak-ui.js","/daily-streak.js","/daily-tasks-ui.js","/daily-tasks.js","/darts-501.js","/darts-native.js","/darts-ui.js","/effect-text.js","/emerald-actions.js","/emerald-adviser.js","/emerald-asset.js","/emerald-attentive.js","/emerald-blackjack-actions.js","/emerald-blackjack-ui.js","/emerald-blackjack.js","/emerald-card-frames.js","/emerald-cardgame-dialogue.js","/emerald-chat.js","/emerald-chill-actions.js","/emerald-chill-games.js","/emerald-chill-ui.js","/emerald-conduct.js","/emerald-friendship.js","/emerald-poker-actions.js","/emerald-poker-events.js","/emerald-poker-profile.js","/emerald-poker-ui.js","/emerald-poker.js","/emerald-progress.js","/emerald-roadmap.js","/emerald-runtime.js","/emerald-slots-actions.js","/emerald-slots-lock-audio.js","/emerald-slots-ui.js","/emerald-slots.js","/emerald-strict-poker-actions.js","/emerald-strict-poker-ui.js","/emerald-strict-poker.js","/emerald-survey.js","/emerald-text-quirks.js","/emerald-typewriter.js","/emerald-ui.js","/emerald-workshop.js","/engine.js","/exp-interest.js","/expansion-host.js","/expansion-profile.js","/expansion-rewards.js","/faucet-graph.js","/feature-power.js","/food-bar.js","/food-catalog.js","/food-effects.js","/frenzy.js","/game-audio-data.js","/game-offers-ui.js","/game-offers.js","/game-speed-presentation.js","/game-speed.js","/i18n-authored.js","/i18n-bindings.js","/i18n-en-US.js","/i18n-es.js","/i18n-fr.js","/i18n.js","/interest-legacy.js","/interest-settings.js","/joker-art.js","/late-level-costs.js","/late-level-rules.js","/late-music-data.js","/level100-choice.js","/levels-enhancements.js","/levels-ui.js","/manual-restoration-model.js","/motion.js","/moving-panels.js","/music-assets.js","/music-data.js","/native-ending-recovery.js","/native-feature-transaction.js","/native-observed-work.js","/native-player-xp.js","/native-profile-host.js","/native-quiet-story-ui.js","/native-quiet-story.js","/native-speech.js","/native-tutorial-ui.js","/originalgames/game-engine.js","/passive-money-controller.js","/passive-money.js","/passive-xp.js","/player-identity.js","/poker-levels.js","/potions-ui.js","/potions.js","/power-boundary.js","/power-settings-ui.js","/progression.js","/pwa.js","/run-wallet.js","/save-slots.js","/stats.js","/stock-market-data.js","/stock-market-ui.js","/stock-market.js","/survey-runner.js","/survey-videos.js","/surveys-ui.js","/surveys.js","/text-customization.js","/tutorial-native-model.js","/tutorial-native-policy.js","/xp-cost-policy.js"]);
  const __boGPDiagD1_names=new Set(['Error','TypeError','RangeError','SyntaxError','ReferenceError','EvalError','URIError','QuotaExceededError','SecurityError','InvalidStateError','AbortError','DataCloneError','NotAllowedError','UnknownError']);
  function __boGPDiagD1_unavailable(){try{return {schemaVersion:1,buildId:'GP-D1',relation:'unavailable',captureUnavailable:true,sourceFrames:[]};}catch(__boGPDiagD1_ignored){return null;}}
  function __boGPDiagD1_frames(__boGPDiagD1_error){
   const __boGPDiagD1_out=[],__boGPDiagD1_stack=__boGPDiagD1_error&&__boGPDiagD1_error.stack;
   if(typeof __boGPDiagD1_stack!=='string')return __boGPDiagD1_out;
   for(const __boGPDiagD1_line of __boGPDiagD1_stack.slice(0,4096).split('\n')){
    if(!__boGPDiagD1_line.includes('@')&&!/^\s*at\s/.test(__boGPDiagD1_line))continue;
    const __boGPDiagD1_match=/(https:\/\/[^\s()]+):(\d+):(\d+)\)?\s*$/.exec(__boGPDiagD1_line);
    if(!__boGPDiagD1_match)continue;
    const __boGPDiagD1_url=new URL(__boGPDiagD1_match[1]),__boGPDiagD1_lineNo=Number(__boGPDiagD1_match[2]),__boGPDiagD1_column=Number(__boGPDiagD1_match[3]);
    if(__boGPDiagD1_url.origin!=='https://balatro-online.vercel.app'||!__boGPDiagD1_paths.has(__boGPDiagD1_url.pathname)||!Number.isSafeInteger(__boGPDiagD1_lineNo)||!Number.isSafeInteger(__boGPDiagD1_column)||__boGPDiagD1_lineNo<1||__boGPDiagD1_column<1||__boGPDiagD1_lineNo>10000000||__boGPDiagD1_column>10000000)continue;
    __boGPDiagD1_out.push({file:__boGPDiagD1_url.pathname.slice(__boGPDiagD1_url.pathname.lastIndexOf('/')+1),line:__boGPDiagD1_lineNo,column:__boGPDiagD1_column});
    if(__boGPDiagD1_out.length===8)break;
   }
   return __boGPDiagD1_out;
  }
  function __boGPDiagD1_enter(){try{
   __boGPDiagD1_pending=null;
   if(__boGPDiagD1_first)return null;
   if(__boGPDiagD1_active){__boGPDiagD1_active.blocked=true;return null;}
   const __boGPDiagD1_token={candidate:null,closed:false,blocked:false,outcome:'unavailable'};
   __boGPDiagD1_active=__boGPDiagD1_token;return __boGPDiagD1_token;
  }catch(__boGPDiagD1_ignored){return null;}}
  function __boGPDiagD1_end(__boGPDiagD1_token,__boGPDiagD1_result){try{
   if(!__boGPDiagD1_token)return;
   if(__boGPDiagD1_active!==__boGPDiagD1_token){__boGPDiagD1_active=null;__boGPDiagD1_pending=null;return;}
   __boGPDiagD1_active=null;__boGPDiagD1_token.closed=true;
   __boGPDiagD1_token.outcome=__boGPDiagD1_result===false?'false':__boGPDiagD1_result===null?'throw':__boGPDiagD1_result===true?'true':'unavailable';
   __boGPDiagD1_pending=__boGPDiagD1_token.blocked?null:__boGPDiagD1_token;
  }catch(__boGPDiagD1_ignored){}}
  function __boGPDiagD1_capture(__boGPDiagD1_isProfile,__boGPDiagD1_stage,__boGPDiagD1_gates,__boGPDiagD1_mask,__boGPDiagD1_attempt,__boGPDiagD1_returned,__boGPDiagD1_error,__boGPDiagD1_site){try{
   if(!__boGPDiagD1_isProfile||__boGPDiagD1_first||!__boGPDiagD1_active||__boGPDiagD1_active.blocked||__boGPDiagD1_active.candidate)return;
   const __boGPDiagD1_values=[];
   for(let __boGPDiagD1_i=0;__boGPDiagD1_i<6;__boGPDiagD1_i++)__boGPDiagD1_values.push((__boGPDiagD1_mask&(1<<__boGPDiagD1_i))?!!__boGPDiagD1_gates[__boGPDiagD1_i]:null);
   let __boGPDiagD1_name=null,__boGPDiagD1_reason='caught-unclassified',__boGPDiagD1_sourceFrames=[];
   if(__boGPDiagD1_site==='admission-false'){
    __boGPDiagD1_reason=__boGPDiagD1_values[0]===false?'conduct-denied':__boGPDiagD1_values[1]===false?'slot-not-chosen':__boGPDiagD1_values[2]===true?'save-read-blocked':__boGPDiagD1_values[3]===true?'cloud-restoring':'admission-denied';
   }else if(__boGPDiagD1_site==='owner-false'){
    __boGPDiagD1_reason='writer-denied';
   }else{
    __boGPDiagD1_site='catch-entry';
    const __boGPDiagD1_rawName=__boGPDiagD1_error&&__boGPDiagD1_error.name,__boGPDiagD1_message=__boGPDiagD1_error&&__boGPDiagD1_error.message;
    __boGPDiagD1_name=__boGPDiagD1_names.has(__boGPDiagD1_rawName)?__boGPDiagD1_rawName:'OtherError';
    if(__boGPDiagD1_name==='QuotaExceededError')__boGPDiagD1_reason='storage-quota';
    else if(__boGPDiagD1_name==='SecurityError')__boGPDiagD1_reason='storage-security';
    else if(__boGPDiagD1_message==='Profile readback did not match.')__boGPDiagD1_reason='profile-readback-1-mismatch';
    else if(__boGPDiagD1_message==='Profile changed after ownership confirmation.')__boGPDiagD1_reason='profile-readback-2-mismatch';
    else if(__boGPDiagD1_message==='Emerald friendship changed outside its guarded table transaction. Reload before saving.')__boGPDiagD1_reason='companion-signature-mismatch';
    __boGPDiagD1_sourceFrames=__boGPDiagD1_frames(__boGPDiagD1_error);
   }
   const __boGPDiagD1_record={schemaVersion:1,buildId:'GP-D1',relation:'confirmed-games-warning',failureSite:__boGPDiagD1_site,stage:__boGPDiagD1_stages.has(__boGPDiagD1_stage)?__boGPDiagD1_stage:'unknown',evaluatedGates:{'conductAllowed':__boGPDiagD1_values[0],'slotChosen':__boGPDiagD1_values[1],'saveReadBlocked':__boGPDiagD1_values[2],'cloudRestoring':__boGPDiagD1_values[3],'writerPresent':__boGPDiagD1_values[4],'writerCanWrite':__boGPDiagD1_values[5]},actualSetItemAttempted:__boGPDiagD1_attempt===true,actualSetItemReturned:__boGPDiagD1_returned===true,setItemAttemptSemantics:'call-boundary-only-not-native-body-or-commit',setItemReturnSemantics:'normal-return-not-commit-or-durability-proof',publisherOutcome:'unavailable',errorName:__boGPDiagD1_name,safeReasonCode:__boGPDiagD1_reason,sourceFrames:__boGPDiagD1_sourceFrames,captureUnavailable:false,capTruncated:false};
   while(JSON.stringify(__boGPDiagD1_record).length>2048&&__boGPDiagD1_record.sourceFrames.length){__boGPDiagD1_record.sourceFrames.pop();__boGPDiagD1_record.capTruncated=true;}
   if(JSON.stringify(__boGPDiagD1_record).length<=2048)__boGPDiagD1_active.candidate=__boGPDiagD1_record;
  }catch(__boGPDiagD1_ignored){}}
  function __boGPDiagD1_promote(__boGPDiagD1_message){try{
   if(__boGPDiagD1_first)return;
   const __boGPDiagD1_token=__boGPDiagD1_pending;__boGPDiagD1_pending=null;
   if(typeof __boGPDiagD1_message!=='string'||!__boGPDiagD1_message.startsWith(__boGPDiagD1_prefix)||!__boGPDiagD1_token||!__boGPDiagD1_token.closed||__boGPDiagD1_token.blocked||!['false','throw'].includes(__boGPDiagD1_token.outcome)||!__boGPDiagD1_token.candidate)return;
   __boGPDiagD1_token.candidate.publisherOutcome=__boGPDiagD1_token.outcome;
   __boGPDiagD1_first=__boGPDiagD1_token.candidate;__boGPDiagD1_token.candidate=null;
  }catch(__boGPDiagD1_ignored){}}
  function __boGPDiagD1_snapshot(){try{return __boGPDiagD1_first?JSON.parse(JSON.stringify(__boGPDiagD1_first)):__boGPDiagD1_unavailable();}catch(__boGPDiagD1_ignored){return __boGPDiagD1_unavailable();}}
   function __boGPDiagD1_census(details){
    const census=document.createElement('pre'),ceiling=document.createElement('p');
    census.setAttribute('data-gp-storage','census');census.style.whiteSpace='pre-wrap';census.style.overflowWrap='anywhere';
    ceiling.textContent='localStorage ceiling: not reported by this browser.';
    try{
     const bank=window.localStorage,count=bank.length,rows=new Map();let total=0;
     for(let i=0;i<count;i++){
      const key=bank.key(i),units=key===null?null:bank.getItem(key)?.length;
      if(key===null||units==null||rows.has(key))throw Error('Storage changed.');
      const bytes=2*(key.length+units);rows.set(key,bytes);total+=bytes;
     }
     if(bank.length!==count)throw Error('Storage changed.');
     census.textContent=['Read-only localStorage census (key + value, UTF-16 bytes)',`Total: ${total} B across ${count} keys`,...[...rows.keys()].sort().map(key=>`${JSON.stringify(key)}: ${rows.get(key)} B`)].join('\n');
    }catch(_){census.textContent='Read-only localStorage census unavailable (access denied or storage changed during the read).';}
    details.append(census,ceiling);
    try{window.navigator.storage?.estimate?.().then(report=>{
     if(Number.isSafeInteger(report?.quota)&&report.quota>=0)ceiling.textContent+=` Browser origin-wide estimate: ${report.quota} B (not the localStorage ceiling).`;
    }).catch(()=>{});}catch(_){}
   }
  function __boGPDiagD1_append(__boGPDiagD1_root){try{
   const __boGPDiagD1_details=document.createElement('details'),__boGPDiagD1_summary=document.createElement('summary'),__boGPDiagD1_pre=document.createElement('pre');
   __boGPDiagD1_details.setAttribute('data-gp-diag','GP-D1');__boGPDiagD1_summary.textContent='Games save diagnostic GP-D1 (diagnostic only, not a fix)';
   const __boGPDiagD1_state=__boGPDiagD1_snapshot();
   __boGPDiagD1_pre.textContent=__boGPDiagD1_state&&__boGPDiagD1_state.relation==='confirmed-games-warning'?'setItem attempted means the call boundary was reached, not proof of native body entry or write commit. Returned is not durability proof.\n'+JSON.stringify(__boGPDiagD1_state):'GP-D1: No matching store failure captured. Cause, commit and durability are unknown. Do not retry the reward.';
    __boGPDiagD1_details.append(__boGPDiagD1_summary,__boGPDiagD1_pre);__boGPDiagD1_root.append(__boGPDiagD1_details);
    __boGPDiagD1_census(__boGPDiagD1_details);
  }catch(__boGPDiagD1_ignored){}}
  return {enter:__boGPDiagD1_enter,end:__boGPDiagD1_end,capture:__boGPDiagD1_capture,promote:__boGPDiagD1_promote,snapshot:__boGPDiagD1_snapshot,append:__boGPDiagD1_append};
 }catch(__boGPDiagD1_ignored){return {enter(){return null;},end(){},capture(){},promote(){},snapshot(){try{return {schemaVersion:1,buildId:'GP-D1',relation:'unavailable',captureUnavailable:true,sourceFrames:[]};}catch(__boGPDiagD1_ignored){return null;}},append(){}};}
})();
/*R3:I:HELPER*/var __boR4Root=null,__boR4Cell=null;try{var __boR4H=document.getElementById("bo-r4-hud");if(__boR4H&&__boR4H.getAttribute("data-r4-active")==="1"){var __boR4D=Object.getOwnPropertyDescriptor(window,"__BO_STARTUP_TRACE_R4__"),__boR4HD=Object.getOwnPropertyDescriptor(__boR4H,"__BO_STARTUP_TRACE_R4__");if(__boR4D&&__boR4D.value&&__boR4HD&&__boR4HD.value===__boR4D.value){var __boR4C=document.getElementById("bo-r4-app"),__boR4CD=__boR4C&&Object.getOwnPropertyDescriptor(__boR4C,"__BO_STARTUP_TRACE_R4__");if(__boR4CD&&__boR4CD.value===__boR4D.value){__boR4Root=__boR4H;__boR4Cell=__boR4C;}}}}catch(__boR4Ignored){}function __boR4App(id){try{if(__boR4Root&&__boR4Cell&&__boR4Root.getAttribute("data-r4-active")==="1"&&document.getElementById("bo-r4-hud")===__boR4Root&&document.getElementById("bo-r4-app")===__boR4Cell)__boR4Cell.textContent="APP "+id;}catch(__boR4Ignored){}};__boR4App("A002_ENTER");/*R3:E:HELPER*/
// Pending manual-recovery bytes (even corrupt) block BEFORE any profile/default,
// slot/bootstrap, cloud callback, mirror, timer or write-capable host starts.
let manualRecoveryBlocked='';try{if(localStorage.getItem('danis-table.manual-recovery.journal.v1')!==null)manualRecoveryBlocked='Manual recovery is pending. Keep browser data and your downloaded backups. Nothing will initialize or auto-repair here.';}catch(_){manualRecoveryBlocked='Save storage could not be read safely. Game initialization is paused.';}
if(manualRecoveryBlocked){const box=document.getElementById('app'),p=document.createElement('p'),a=document.createElement('a');p.textContent=manualRecoveryBlocked;a.href='storage-preservation.html';a.textContent='Export a read-only copy of your saves';if(box)box.replaceChildren(p,a);/*R3:I:A006_EXIT*/;__boR4App("A006_EXIT");/*R3:E:A006_EXIT*/return;}
const PI=window.BOPlayerIdentity;
// Transient detached command frame only; never serialized or used as debt.
let nativeCoreProjection=null,nativeCoreSequence=0,nativeOwnedCIHistory=null,nativeInstantCIRead=null;
 let nativePairStamp=null,nativePair=null,nativeCIModels=null,nativeInstantPreview=null;
 for(const type of ['click','pointerdown','keydown','input','change','submit','contextmenu'])document.addEventListener(type,event=>{
  if(!nativeInstantPreview)return;event.preventDefault();event.stopImmediatePropagation();
 },true);
// Native source adapters only; the original kernels and whole-bank host own money/XP.
let nativeGSState=null,nativeGSLastIntent=null,nativeGSFaucetBusy=false,nativeGSKnowledgeBusy=false,nativeGSMoneyDepth=0,nativeGSMoneyPhase=null;
const passiveMoneyNativePauses=new WeakSet();
const nativeGSPublications=new Map(),nativeGSConfirmations=new WeakSet();
function nativeGameSpeedContext(flags){
 if(!writerGuard||!slotStore||!profile)return {eligible:false};
 writerGuard.assert();slotStore.assertCurrent();confirmedPowerPreferences();
 assertNativeRewardWritable({committing:flags?.nativeTransaction===true||nativeRewardLockScope!==null});
 const profileRaw=localStorage.getItem(PROFILE),runRaw=localStorage.getItem(SAVE),ownProfile=lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw,ownRun=lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw;
  const phase=nativeGSMoneyPhase,nativePhase=flags?.nativeTransaction===true&&!!phase&&nativeRewardLockScope===phase.scope&&writerGuard===phase.owner&&nativeRewardEpoch()===phase.epoch&&featureContext()===phase.context&&profile===phase.profile&&run===phase.run&&phase.before[PROFILE]===ownProfile&&phase.before[SAVE]===ownRun&&phase.before[SETTINGS]===nativeSettingsWitness;
  if(nativePhase)assertNativeRewardIntent(phase.intent);
  const visible=!document.hidden&&document.visibilityState==='visible',owned=profileRaw!==null&&profileRaw===ownProfile&&runRaw===ownRun;
 // Only the private actual H.core projector context may defer raw validation to
 // original M.assertStage/verifyLive and original NFT exact publication fences.
 if(owned&&!nativePhase)validateNativeRewardLiveImage({profile,run},{[PROFILE]:profileRaw,[SAVE]:runRaw});
  // Only private debit/verification for the exact cut may see the held owner.
  // This is not a new sample and cannot enable another Game Speed consumer.
  const cut=flags?.kartPowerCut===true&&!!phase?.powerCut&&(owned||nativePhase)&&currentAttentiveKartCut(phase.powerCut);
  return {owner:writerGuard,epoch:nativeRewardEpoch(),key:JSON.stringify([runSlotStamp(),powerPreferenceSignature(prefs),profile.gameSpeed]),profile,run,profileRaw,runRaw,profileJSON:profileRaw,runJSON:runRaw,gameSpeed:profile.gameSpeed,eligible:visible&&(!powerBoundary||cut)&&(owned||nativePhase)};
}
// Private one-successor evidence, never a public receipt or eligibility cache.
let nativeCICursor=Object.freeze({}),nativeCIStage=null,nativeCIProof=null;
function nativeCIRevoke(){nativeInstantCIRead=null;nativeCICursor=Object.freeze({});nativeCIProof=null;if(nativeCIStage){nativeCIStage.invalid=true;nativeCIStage.provisional=null;}}
const pairedFrameKey='danis-table.tutorial-journal.v1',pairedMarkerKey='danis-table.tutorial-journal.commit-marker.v6';
function pairedSavePending(bank=localStorage){return bank.getItem(pairedFrameKey)!==null||bank.getItem(pairedMarkerKey)!==null;}
function nativeCIProtectedKey(key){return key===null||key===PROFILE||key===SAVE||key===SETTINGS||key===SU?.RESET_KEY||key===PROFILE+'.writer-lease.v1'||key===SS?.META_KEY||key===SS?.JOURNAL_KEY||key===CS?.JOURNAL_KEY||key===pairedFrameKey||key===pairedMarkerKey||key==='danis-table.daily-streak.v1'||key==='danis-table.daily-tasks.v1';}
 function nativeCIStorageEvent(event){if(nativeCIProtectedKey(event.key)||event.key==='danis-table.manual-recovery.journal.v1'){cancelInstantPreview('Another tab changed save data.');invalidateNativePair();nativeCIRevoke();nativeCIObserved?.reset();}}
 function nativeCIBeginScope(scope){nativeCIProof=null;nativeCIStage={scope,cursor:nativeCICursor,count:0,invalid:false,provisional:null};}
 function nativeCIWitness(profileRaw,runRaw,settingsRaw){return Object.freeze({owner:writerGuard,epoch:nativeRewardEpoch(),key:powerPreferenceSignature(prefs),profile,run,profileRaw,runRaw,settingsRaw,gameSpeed:profile.gameSpeed,ms:profile.compoundInterest?.anchor.ms??window.BOCompoundInterestPolicy.interval(playerLevel())});}
 function nativeCIBeginApply(){
  const s=nativeCIStage;if(!s||s.scope!==nativeRewardLockScope){nativeCIRevoke();return null;}s.count++;
  // A partial in-force cycle is a native handoff, even before the next payment
  // could be due. No bank reconstruction or normalization here.
  try{if(s.invalid||s.count!==1||!nativeCIObserved?.amount())return null;
  return {stage:s,before:nativeCIWitness(lastProfileWriteRaw??initialProfileRaw,lastRunWriteRaw??initialRunRaw,nativeSettingsWitness),settings:nativeSettingsWitness};}catch(_){nativeCIRevoke();return null;}
}
function nativeCIFinishApply(marker,next){
 const s=nativeCIStage;if(!marker||marker.stage!==s||s.invalid||s.count!==1||s.scope!==nativeRewardLockScope)return;
 try{s.provisional={before:marker.before,settings:marker.settings,profileRaw:next.raw[PROFILE],runRaw:next.raw[SAVE],settingsRaw:next.raw[SETTINGS]};}catch(_){nativeCIRevoke();}
}
function nativeCITake(proof){if(nativeCIProof!==proof||nativeCICursor!==proof.afterCursor||nativeRewardLockScope!==null)return false;nativeCIProof=null;return true;}
function nativeCIConfirm(scope,result){
 const s=nativeCIStage,previous=nativeCICursor;nativeCIStage=null;nativeCIProof=null;nativeCICursor=Object.freeze({});
 try{if(!s||s.scope!==scope||nativeRewardLockScope!==scope||s.invalid||s.cursor!==previous||s.count!==1||!s.provisional||result?.committed!==true)return;
  const p=s.provisional;if(!NFT||pairedSavePending()||nativeRewardHost.status().paused!==false||localStorage.getItem(SETTINGS)!==p.settings||p.settingsRaw!==p.settings)return;
  const c=nativeCIContext({nativeTransaction:true,confirmedNative:true}),b=p.before;
  if(!c.eligible||c.owner!==b.owner||c.epoch!==b.epoch||c.key!==b.key||c.profile!==b.profile||c.run!==b.run||c.profileRaw!==p.profileRaw||c.runRaw!==p.runRaw||c.settingsRaw!==p.settingsRaw)return;
 const proof={beforeCursor:previous,afterCursor:nativeCICursor,before:b,after:Object.freeze(c),settingsRaw:p.settingsRaw,take:()=>nativeCITake(proof)};nativeCIProof=Object.freeze(proof);}catch(_){nativeCIProof=null;}
}
 function nativeCIContext(flags){
  if(!writerGuard?.canWrite()||!slotStore||!profile||!slotChosen||!storageOK||saveReadBlocked||!conductAllowed()||cloudRestoring||slotBusy||document.visibilityState!=='visible'||nativeInstantPreview!==null||nativeRewardLockScope!==null&&flags?.nativeTransaction!==true&&flags?.confirmedNative!==true)return {eligible:false};
  writerGuard.assert();slotStore.assertCurrent();
  const p=localStorage.getItem(PROFILE),r=localStorage.getItem(SAVE),s=localStorage.getItem(SETTINGS);
   if(pairedSavePending()||localStorage.getItem(SU.RESET_KEY)!==economyResetSignature||s!==nativeSettingsWitness||p!== (lastProfileWriteRaw??initialProfileRaw)||r!==(lastRunWriteRaw??initialRunRaw)||p===null)return {eligible:false};
  confirmedPowerPreferences();
  return {...nativeCIWitness(p,r,s),eligible:!E.isLabMarked(run)&&!E.kartGrid(run)};
 }
 let nativeCIObserved=null,nativeCICommit=null;
 let nativeRankBackfill=null,rankBackfillPending=false,rankBackfillDone=false;
 function createNativeGameSpeedInterest(){return nativeCIObserved=window.BONativeObservedWork.create(nativeCIContext,'compound-v1');}
function nativeCILifecycle(){cancelInstantPreview('The game left the foreground.');invalidateNativePair();nativeCIRevoke();}
 document.addEventListener('visibilitychange',nativeCILifecycle);window.addEventListener('pagehide',nativeCILifecycle);window.addEventListener('pageshow',nativeCILifecycle);
 function nativeFaucetGameSpeedSource(flags){
  const c=nativeGameSpeedContext(flags),f=profile?.progression?.faucet;
  return {...c,key:c.key+':'+JSON.stringify([f?.totalClaims,f?.lastClaimAt]),eligible:c.eligible&&playerLevel()>=50&&!!profile.gameSpeed&&f?.totalClaims>0&&(flags?.confirmedNative===true||Date.now()<PG.faucetInfo(profile.progression,Date.now(),faucetConfig(Date.now(),null)).effectiveNextClaimAt)};
}
function nativeGameSpeedPublished(next){
 const publish=nativeGSPublications.get(next.sourceId);
 if(publish){
  for(const key of [PROFILE,SAVE,SETTINGS])if(localStorage.getItem(key)!==next.raw[key])throw Error('Confirmed native Game Speed publication changed before private debit.');
  publish(next);nativeGSPublications.delete(next.sourceId);
 }
 if(nativeGSMoneyDepth===0&&nativeGSMoneyPhase===null)observeNativeGameSpeed();
}
async function nativeGameSpeedActivate(intent=window.BONativePlayerXP.current()){
 if(!intent||intent.button?.dataset.action!=='game-speed'||intent.sourceWindow!==window||intent.levelAtIntent<50)return false;
 assertNativeRewardIntent(intent);if(powerBoundary)throw Error('Power settings are changing. No Game Speed source was accepted.');
 if(nativeGSLastIntent?.session===intent.session&&intent.sequence<=nativeGSLastIntent.sequence)return false;
 if(window.BOGameSpeed.info(profile.gameSpeed,Date.now()).phase!=='ready')return false;
 nativeGSLastIntent={session:intent.session,sequence:intent.sequence};const expected=profile.gameSpeed?.revision||0;
 return nativeRewardHost.transact((snapshot,c)=>{
  assertNativeRewardIntent(intent);if(powerBoundary)throw Error('Power settings changed before Game Speed publication.');
  const before=snapshot.profile,prepared=window.BONativePlayerXP.prepareButton(before,c,playerXpConfig(c.at,before.potions,before));
  if(prepared.summary&&!prepared.summary.duplicate&&!Object.prototype.hasOwnProperty.call(before,'achievementXp')){
   const keys=['danis-table.daily-streak.v1','danis-table.daily-tasks.v1'],raw=keys.map(key=>localStorage.getItem(key));raw.forEach((value,i)=>CS.validateBank(keys[i],value));
   const streak=raw[0]===null?null:JSON.parse(raw[0]),tasks=raw[1]===null?null:JSON.parse(raw[1]);
   prepared.profile=window.BOAchievementXP.prepareBaseline(before,prepared.profile,{...c,beforeRun:snapshot.run,beforeSources:{streakHalf:streak?.medalsHalf||0,tasksHalf:tasks?.earnedMedalsHalf||0}}).profile;
  }
  prepared.profile.gameSpeed=window.BOGameSpeed.activate(before.gameSpeed,c.at,expected,before.progression.level);return prepared;
 },intent);
}
function awardNativeGameSpeedButton(intent){return intent.button?.dataset.action==='game-speed'?nativeGameSpeedActivate(intent):nativeRewardHost.button(intent);}
async function commandNativeGameSpeed(){
 const intent=window.BONativePlayerXP.current();if(!intent)return false;
 try{return intent.levelAtIntent>=60?intent.reward?.committed===true:await nativeGameSpeedActivate(intent);}catch(error){nativeRewardUnavailable(error);return false;}
}
async function nativeFaucetGameSpeedHeartbeat(){
 if(!nativeGSState||nativeGSFaucetBusy)return;const cap=nativeGSState.faucet;let token,id;nativeGSFaucetBusy=true;
 try{
  const faucetLevel=playerLevel();if(Number.isFinite(faucetLevel)&&faucetLevel<50)return;token=cap.lease();if(!token)return;const intent=nativeRewardOrigin(),d=cap.details(token);id='native-gs-faucet:'+crypto.randomUUID();
  nativeGSPublications.set(id,()=>cap.consume(token,d.amount));
  await nativeRewardHost.transact((snapshot)=>{
   cap.assert(token);if(powerBoundary)throw Error('Power changed before the native Faucet observation.');
   const f=snapshot.profile.progression.faucet,g=snapshot.profile.gameSpeed,old=f.gameSpeedCooldown,same=old?.gameSpeedRevision===g.revision;
   f.gameSpeedCooldown={version:1,revision:(old?.revision||0)+1,claimOrdinal:f.totalClaims,lastClaimAt:f.lastClaimAt,gameSpeedRevision:g.revision,gameSpeedStartedAt:g.startedAt,gameSpeedActiveUntil:g.activeUntil,windowObservedMs:(same?old.windowObservedMs:0)+d.amount,totalObservedMs:(old?.totalObservedMs||0)+d.amount,lastObservedUntil:d.until};
   return {profile:snapshot.profile,run:snapshot.run,id};
  },intent);
 }catch(error){cap.fail();nativeRewardUnavailable(error);}finally{if(id)nativeGSPublications.delete(id);nativeGSFaucetBusy=false;}
}
async function nativeKnowledgeGameSpeedHeartbeat(){
 if(!nativeGSState?.knowledge)return false;if(nativeGSKnowledgeBusy)return true;
 const controller=nativeGSState.knowledge;let token;nativeGSKnowledgeBusy=true;const id='native-gs-knowledge:'+crypto.randomUUID();
 try{
  controller.observe();token=controller.stage();if(!token)return false;
  const intent=nativeRewardOrigin();nativeGSPublications.set(id,()=>{nativeGSConfirmations.add(token);try{controller.publishStage(token);}finally{nativeGSConfirmations.delete(token);}});
  const result=await nativeRewardHost.transact((snapshot,c)=>{controller.assertStage(token,{nativeTransaction:true});const prepared=controller.prepareStage(token,snapshot,c);return {...prepared,id,summary:prepared.result};},intent);
  if(result.committed!==true)controller.discardStage(token);return true;
 }catch(error){controller.discardStage(token,error);nativeRewardUnavailable(error);return true;}finally{nativeGSPublications.delete(id);nativeGSKnowledgeBusy=false;}
}
function observeNativeGameSpeed(){
 if(!nativeGSState)return;
 try{
  const faucetLevel=playerLevel();if(Number.isFinite(faucetLevel)&&faucetLevel<50)nativeGSState.faucet.hold();else nativeGSState.faucet.observe();passiveMoneyController?.observeGameSpeed?.();
  if(!nativeGSState.knowledge&&playerLevel()>=50&&profile.passiveXp?.sequence>0&&PT.effectsAt(profile.potions,Date.now()).knowledgeXpPerSecond===1){
   nativeGSState.knowledge=PX.createGameSpeedController({getProfile:()=>profile,owner:()=>writerGuard,epoch:nativeRewardEpoch,visible:()=>!document.hidden&&document.visibilityState==='visible',enabled:()=>!powerBoundary&&attentiveFeatureEnabled('passiveXp'),writable:flags=>{assertNativeRewardWritable({committing:flags?.nativeTransaction===true||nativeRewardLockScope!==null});return true;},now:Date.now,monotonic:()=>performance.now(),xpConfig:(at,p)=>playerXpConfig(at,p.potions,p,'passive'),confirmed:token=>nativeGSConfirmations.has(token)});
  }
  nativeGSState.knowledge?.observe();window.BOGameSpeedPresentation?.update(profile.gameSpeed,playerLevel(),writerGuard.canWrite()&&!powerBoundary);
 }catch(error){nativeGSState.faucet.hold();nativeGSState.knowledge?.resetObservation();passiveMoneyController?.resetObservation();if(error instanceof TypeError||error instanceof ReferenceError)throw error;/* No unsafe gap becomes eligible when the original source returns. */}
}
function installNativeGameSpeed(){
 if(nativeGSState)return;nativeGSState={faucet:window.BONativeObservedWork.create(nativeFaucetGameSpeedSource,'overlap'),knowledge:null,timer:null};
 observeNativeGameSpeed();nativeGSState.timer=setInterval(()=>{observeNativeGameSpeed();void nativeFaucetGameSpeedHeartbeat();},100);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){nativeGSState.faucet.hold();nativeGSState.knowledge?.resetObservation();}else observeNativeGameSpeed();});
 window.addEventListener('pagehide',()=>{nativeGSState.faucet.hold();nativeGSState.knowledge?.resetObservation();});
}

function coreActionNow(){return nativeCoreProjection?.at??Date.now();}
function readIdentityPreferences(){try{const raw=localStorage.getItem('danis-table.settings.v1');return raw!==null&&raw.length<=4*1024*1024?JSON.parse(raw):null}catch(_){return null}}
function paintPlayerIdentity(settings,meta,enabled=true){const badge=document.querySelector('.local-badge');if(!badge||!PI)return;let generation;try{generation=meta?.slots?.[meta.active-1]?.generation}catch(_){}badge.id='player-username-badge';badge.setAttribute('data-player-username','');badge.dataset.usernameHidden=String(!enabled);const text=enabled?'@'+PI.displayUsername(settings,generation):'Player';if(badge.textContent!==text)badge.textContent=text;if(!badge.title)badge.title='Local save nickname only; not an account or a globally unique identity.';}
// Read-only before every early error/standalone route; never materialize a default.
/*R3:I:A014_ENTER*/;__boR4App("A014_ENTER");/*R3:E:A014_ENTER*/let identityBootMeta=null;try{identityBootMeta=window.BOSaveSlots?.peek(localStorage)}catch(_){}paintPlayerIdentity(readIdentityPreferences(),identityBootMeta);/*R3:I:A014_DONE*/;__boR4App("A014_DONE");/*R3:E:A014_DONE*/
// Optional presentation reads only; absent/invalid legacy preferences never materialize a default.
const I18NModule=window.BOI18n;let i18n=null;try{if(I18NModule){i18n=I18NModule.create({catalogs:window.BOI18nCatalogs,document,rules:window.BOI18nBindings,renderDescription:(text,element,params)=>element?.hasAttribute('data-i18n-food-style')?(window.BOFoodBar?.richHTML?window.BOFoodBar.richHTML(text,element.getAttribute('data-i18n-food-style')==='money'):esc(text)):potionRichHTML(text,element?.getAttribute('data-i18n-description'),params,element?.getAttribute('data-i18n-potion-style')==='money')});i18n.setLocale(readIdentityPreferences()?.preferredLanguage);window.BOTranslation=i18n;}}catch(error){console.error('Language presentation unavailable.',error)}
// Source-owned names only: no user, slot, seed, history, receipt or protocol callers.
function viewName(value){return window.BOI18nAuthored?.reference(value)??String(value??'')}
function viewNameHTML(value){return window.BOI18nAuthored?.referenceHTML(value)??esc(value)}
function viewText(key,fallback,params={}){return i18n?.t(key,params)??fallback}
function viewSpan(key,fallback,params={}){return window.BOI18nAuthored?.span(key,params)??esc(fallback)}
function viewCopy(key,canonical,params={}){return window.BOI18nAuthored?.sourceSpan(key,canonical,params)??esc(canonical)}
function viewLeaf(node,key,canonical,params={},fallback=canonical){if(!node)return node;if(window.BOI18nCatalogs?.['en-US']?.[key]===canonical&&window.BOI18nAuthored)node.innerHTML=window.BOI18nAuthored.sourceSpan(key,canonical,params);else node.textContent=fallback;return node}
// Source-guarded, actual owned text/attribute sinks. Scalar numbers only in the fallback;
// ordinary strings stay opaque. No nested messages, locale listeners or producer replay.
function viewScalarFallback(canonical,params={}){return canonical.replace(/\{([A-Za-z0-9_]+)\}/g,(mark,name)=>{if(!Object.hasOwn(params,name))return mark;const value=params[name];return value&&value.kind==='authored-number'&&typeof value.source==='string'?value.source:String(value)})}
function viewScalarText(key,canonical,params={}){const fallback=viewScalarFallback(canonical,params);if(!i18n||!window.BOI18nAuthored||window.BOI18nCatalogs?.['en-US']?.[key]!==canonical)return fallback;const text=i18n.t(key,params);return text===key?fallback:text}
function viewScalarLeaf(node,key,canonical,params={}){if(!node||node.closest?.('[data-native-speech],[data-faucet-issued],.faucet-answers'))return node;const text=viewScalarText(key,canonical,params);if(node.textContent!==text)node.textContent=text;if(i18n?.bindText&&window.BOI18nAuthored&&window.BOI18nCatalogs?.['en-US']?.[key]===canonical){node.setAttribute('data-i18n',key);node.setAttribute('data-i18n-params',JSON.stringify(params));i18n.bindText(node,key,params,{kind:'keyed',element:node})}else{node.removeAttribute('data-i18n');node.removeAttribute('data-i18n-params')}return node}
function viewScalarAttribute(node,attribute,key,canonical,params={}){if(!node||node.closest?.('[data-native-speech],[data-faucet-issued],.faucet-answers'))return node;node.setAttribute(attribute,viewScalarText(key,canonical,params));if(i18n?.bindAttribute&&window.BOI18nAuthored&&window.BOI18nCatalogs?.['en-US']?.[key]===canonical){node.setAttribute('data-i18n-'+attribute,key);node.setAttribute('data-i18n-params',JSON.stringify(params));i18n.bindAttribute(node,attribute,key,params,{kind:'keyedAttribute',element:node})}else node.removeAttribute('data-i18n-'+attribute);return node}
function viewVolumePercentHTML(volume){const source=String(Math.round(volume*100)),H=window.BOI18nAuthored;return H&&window.BOI18nCatalogs?.['en-US']?.['uiC.stats.percent']==='{value1}%'?H.sourceSpan('uiC.stats.percent','{value1}%',{value1:H.numberParameter(source)}):esc(source+'%')}

function viewTitle(key,canonical){return window.BOI18nCatalogs?.['en-US']?.[key]===canonical?Object.freeze({kind:'authored-message',key,source:canonical}):null}
function viewOptionCopy(prefix,canonical){const row=window.BOI18nAuthored?.owned(prefix,canonical);return (row?.key?' data-i18n="'+esc(row.key)+'"':'')+'>'+esc(row?.text??canonical)}
function viewMusicName(value){const canonical=String(value);return window.BOI18nAuthored?.owned('uiC.music.name.',canonical)?.text??canonical}
function viewCustomImagesHTML(html){const H=window.BOI18nAuthored,english=window.BOI18nCatalogs?.['en-US'];if(!H||typeof html!=='string')return html;const leaf=(open,close,key,canonical)=>{if(english?.[key]!==canonical)return;const from=open+canonical+close,to=open.slice(0,-1)+' data-i18n="'+esc(key)+'">'+esc(H.t(key))+close;html=html.split(from).join(to)},attribute=(name,key,canonical)=>{if(english?.[key]!==canonical)return;html=html.split(name+'="'+canonical+'"').join(name+'="'+esc(H.t(key))+'" data-i18n-'+name+'="'+esc(key)+'"')};html=html.replace('<h3 id="custom-images-title">Custom images <span>','<h3 id="custom-images-title">'+H.sourceSpan('uiC.images.title','Custom images').replace('<span ','<span style="font:inherit;color:inherit" ')+' <span>');leaf('<span>','</span>','uiC.images.level','· Level 30 cosmetics');
leaf("<p class=\"custom-images-intro\">","</p>","uiC.images.intro","Make this table yours. Your face-card photo replaces the central art on Jacks, Queens and Kings. Ranks, suits, modifiers and gameplay stay unchanged. Card-back art applies only to hidden cards.");
leaf("<p class=\"custom-images-intro\">","</p>","uiC.images.lockedIntro","Reach actual Player Level 30 to choose your own background, playing-card back and face-card photo. Earlier rewards stay active.");
leaf("<p id=\"custom-images-help\" class=\"custom-images-help\">","</p>","uiC.images.help","JPEG, PNG or WebP · up to 12 MB and 24 MP (8,192 px per side). Images are resized, compressed and stripped of metadata. Backgrounds fit within 1,280 px; card backs and face-card photos within 512 px. Each image is compressed to about 45 KB or less; detailed images may be resized further.");
leaf("<p id=\"custom-images-privacy\" class=\"custom-images-privacy\">","</p>","uiC.images.privacy","Images are processed on this device. No automatic external upload. Selected images are included in JSON exports and manual cloud saves; saving to cloud uploads them to your account. Only choose images you are comfortable including in those saves.");
for(const kind of [{"id":"background","labelKey":"uiC.images.background","label":"Background image","removeKey":"uiC.images.remove.background","remove":"Remove background image","previewKey":"uiC.images.preview.background","preview":"Custom background preview"},{"id":"cardBack","labelKey":"uiC.images.cardBack","label":"Card-back image","removeKey":"uiC.images.remove.cardBack","remove":"Remove card-back image","previewKey":"uiC.images.preview.cardBack","preview":"Custom card-back preview"},{"id":"faceCard","labelKey":"uiC.images.faceCard","label":"Face-card photo (J, Q, K)","removeKey":"uiC.images.remove.faceCard","remove":"Remove face-card photo (j, q, k)","previewKey":"uiC.images.preview.faceCard","preview":"Custom face-card preview"}]){leaf('<label for="custom-image-'+kind.id+'">','</label>',kind.labelKey,kind.label);for(const [key,canonical]of [["uiC.images.processing","Processing image on this device…"],["uiC.images.locked","Unlocks at Level 30"],["uiC.images.selected","Custom image selected"],["uiC.images.normal","Using the normal appearance"]])leaf('<p id="custom-image-'+kind.id+'-status" class="custom-images-status" role="status" aria-live="polite">','</p>',key,canonical);attribute('aria-label',kind.removeKey,kind.remove);attribute('alt',kind.previewKey,kind.preview)}return html.split('>Remove</button>').join('>'+H.sourceSpan('uiC.images.remove','Remove')+'</button>')}
function viewAttribute(attribute,key,fallback,params={}){return attribute+'="'+esc(viewText(key,fallback,params))+'" data-i18n-'+attribute+'="'+esc(key)+'" data-i18n-params="'+esc(JSON.stringify(params))+'"'}
const colourfulLockCopy='Unlocks at Excellent Player Rank.';
// A deck may bring its own mark; the rest keep the classic suit cycle.
const DECK_GLYPHS=Object.freeze({bugs:'\u{1FAB2}',krill:'\u{1F990}'});
function deckTitleAttribute(d){if(deckUnlocked(d.id))return viewAttribute('title','catalog.decks.'+d.id+'.name',d.name);if(d.unlockRank)return viewAttribute('title','uiC.deck.lockColourful',colourfulLockCopy);const i=E.decks.findIndex(x=>x.id===d.id),p=E.decks[i-1],key=i>=15?'uiC.deck.lockLevel':'uiC.deck.lockWin',params=p?{deck:window.BOI18nAuthored?.parameter(p.name)??p.name}:{};return viewAttribute('title',key,deckLockText(d.id),params)}
function deckLockHTML(id){if(deckUnlocked(id))return '';if(id==='colourful')return viewCopy('uiC.deck.lockColourful',colourfulLockCopy);const i=E.decks.findIndex(d=>d.id===id);if(i>=15)return viewSpan('uiC.deck.lockLevel','Unlocks at actual player Level 29.');const p=E.decks[i-1];return p?viewSpan('uiC.deck.lockWin','Win '+p.name+' to unlock.',{deck:window.BOI18nAuthored?.parameter(p.name)??p.name}):''}
function refreshPlayerIdentity(){if(surveyViewActive())return;try{paintPlayerIdentity(prefs,slotStore?.read(),attentiveFeatureEnabled('username'))}catch(_){/* Keep the last confirmed badge if reading is paused. */}}

// Fail closed before profile loading; never inspect storage or incoming saves
// to reveal the companion. Only system-owned messages pass through this helper.
function companionName(){try{return window.BOEmerald?.displayName(profile?.progression?.level)||'???'}catch(_){return '???'}}
function companionSystemText(text){return String(text??'').replace(/\bEmerald\b/g,companionName())}
// Read the native host's last exact PROFILE witness, never a speculative
// in-memory rank, RUN mirror or HUD value. This is presentation only.
let petRankRaw=null,petRankTier=1;
function committedPetTier(){
 if(!slotChosen||!ownedBankWitnessEstablished||saveReadBlocked||cloudRestoring||slotBusy||conductPaused)return 1;
 const raw=lastProfileWriteRaw??initialProfileRaw;
 if(typeof raw!=='string')return 1;
 try{
  if(petRankRaw!==raw){petRankTier=CS.playerRank.read(JSON.parse(raw)).tier;petRankRaw=raw;}
  return petRankTier>=13&&localStorage.getItem(PROFILE)!==raw?1:petRankTier;
 }catch(_){return 1;}
}
function companionIdentityName(){const level=playerLevel(),pet=ER.progress(profile,level);return pet.unlocked?window.BOEmeraldPortrait.name(pet.level,level,committedPetTier()):companionName();}
// Shared only by actual, connected presentation surfaces; not by canonical models.
/*R3:I:A051_ENTER*/;__boR4App("A051_ENTER");/*R3:E:A051_ENTER*/const emeraldSurfaceQuirks=window.BOEmeraldTextQuirks?.create({motion:()=>emeraldMotion(),eligible:()=>!document.hidden&&!conductPaused&&!cloudRestoring&&!saveReadBlocked});let emeraldSurfaceIdentity=null;/*R3:I:A051_DONE*/;__boR4App("A051_DONE");/*R3:E:A051_DONE*/
 let yanmaCompanionUI=null,acceptCompanionRecap=null;
 const FIXED_RECAP_SURFACES=Object.freeze({
  'strict-poker':['#emerald-strict-poker-table .strict-dialogue','#emerald-strict-poker-table .strict-portrait .emerald-framed-portrait'],
  slots:['.slots-companion .slots-dialogue','.slots-companion .slots-companion-photo'],
  darts:['#darts-table .darts-speech','#darts-table .darts-portrait .emerald-framed-portrait']
 });
 function refreshCompanionRecapDisplay(){try{yanmaCompanionUI?.refreshDisplay();}catch(_){/* Never interrupt the original UI. */}}
 function publishCompanionRecap(element,text,id,native=false){try{acceptCompanionRecap?.(element,text,id,native);}catch(_){/* Read-only caption never affects the original publication. */}}
 const sideRecapPaints=new WeakMap();
 function watchSurfaceEmeraldRecap(element,raw,key){try{
  if(!acceptCompanionRecap||!emeraldSurfaceQuirks)return;
  const old=sideRecapPaints.get(element);if(old?.key===key&&old.raw===raw)return;old?.observer?.disconnect();
  const ticket={key,raw,observer:null};sideRecapPaints.set(element,ticket);
  const emit=()=>{try{if(sideRecapPaints.get(element)!==ticket||window.BONativeSpeech?.owns(element))return false;const painted=emeraldSurfaceQuirks.presented(element,raw,key);if(!painted)return false;publishCompanionRecap(painted.node,painted.text,'side:'+key);return true;}catch(_){return false;}};
  if(!emit()){ticket.observer=new MutationObserver(()=>{if(!element.isConnected||emit()){ticket.observer?.disconnect();ticket.observer=null;}});ticket.observer.observe(element,{subtree:true,childList:true,characterData:true});}
 }catch(_){/* Optional recap must never interrupt the original paint. */}}
 function presentEmeraldSpeech(element,raw,key){const identity=emeraldIdentity();if(!identity||!element||window.BONativeSpeech?.owns(element))return;if(identity!==emeraldSurfaceIdentity){emeraldSurfaceQuirks?.clear();emeraldSurfaceIdentity=identity}const text=companionSystemText(raw),stamp=JSON.stringify([identity,key]);emeraldSurfaceQuirks?.paint(element,text,stamp,playerLevel());watchSurfaceEmeraldRecap(element,text,stamp);yanmaCompanionUI?.onEmeraldPresented(element,text,String(key))}
function presentBlackjackSpeech(){const element=$('.blackjack-reaction');if(!element||!$('#overlay')?.hidden||document.hidden||!blackjackUnlocked())return;const s=blackjackActions?.status();if(!s?.unlocked||s.blocked)return;const state=s.state;presentEmeraldSpeech(element,window.BOEmeraldBlackjackUI.reaction(state,s.friendship),['blackjack',state?.roundId||'ready',state?.revision??0,state?.lastAction??null])}
function presentChillSpeech(){if(page!=='home'||!['baccarat','high-low'].includes(tab)||!chillUnlocked()||!$('#overlay')?.hidden||document.hidden)return;const element=$('.chill-reaction'),s=chillActions?.status();if(!element||!s?.unlocked||s.blocked)return;presentEmeraldSpeech(element,window.BOEmeraldChillUI.reaction(tab,s.state),['chill',tab,s.state?.revision??'ready',s.state?.round?.id||null,s.state?.phase||null])}
function presentDialogSpeech(stage){const speech=stage?.querySelector('.emerald-survey-speech');if(speech)presentEmeraldSpeech(speech,window.BOI18n?.projectText('emerald','I’m here while you take a look around.')??'I’m here while you take a look around.','dialog-companion')}
window.BOI18n?.onChange?.(()=>{presentBlackjackSpeech();presentChillSpeech();presentPokerSpeech();presentDialogSpeech(document.querySelector('#emerald-dialog-companion'))});

/*R3:I:A058_ENTER*/;__boR4App("A058_ENTER");/*R3:E:A058_ENTER*/const CS=window.BOCloudSave,cloudCallback=CS?.captureAuthCallback?.()||{handled:CS?.cleanAuthCallback()||false,kind:'confirmation',message:''};/*R3:I:A058_DONE*/;__boR4App("A058_DONE");/*R3:E:A058_DONE*/
if(cloudCallback.cleanupFailed){const target=document.querySelector('#app');if(target){target.textContent='Email link cleanup failed. Close this tab and request a new reset link. No account or game save was loaded.';target.setAttribute('role','alert');}/*R3:I:A059_EXIT*/;__boR4App("A059_EXIT");/*R3:E:A059_EXIT*/return;}
const EC=window.BOEmeraldConduct;let conductPaused=false,conductReady=false;
function showConductRestriction(status,error){conductPaused=true;try{void window.BOSurveyRunner?.close?.({notify:false,preserveSession:true})}catch(_){}let target=document.querySelector('#app');if(!target){target=document.createElement('main');target.id='app';document.body.replaceChildren(target)}target.replaceChildren();const panel=document.createElement('section'),title=document.createElement('h2'),text=document.createElement('p'),note=document.createElement('p'),reload=document.createElement('button');panel.id='emerald-conduct-guard';panel.className='panel';panel.setAttribute('role','alert');title.textContent=error?'Playing paused':'Three-month game ban';text.textContent=companionSystemText(error)||('Swearing in companion chat is not allowed. You can play again after '+new Date(status.until).toLocaleString()+'.');note.textContent='Your saved progress is kept. This restriction applies locally to this browser/site, not to a server account. No chat messages are stored or sent.';reload.type='button';reload.className='btn';reload.textContent='Check again';reload.addEventListener('click',()=>window.location.reload());panel.append(title,text,note,reload);target.append(panel);document.querySelectorAll('#overlay,#cloud-overlay,#save-slot-overlay').forEach(el=>el.hidden=true);window.BOAudio?.configure?.({muted:true,music:false,sound:false});}
function conductAllowed(){if(conductPaused)return false;try{if(!EC)throw Error('The local conduct module is missing. Keep all website files together.');const status=EC.read(localStorage,Date.now());if(status.active){showConductRestriction(status);return false}return true}catch(error){showConductRestriction(null,error.message||'The local restriction could not be read. No saves were changed.');return false}}
if(!conductAllowed())/*R3:I:OPEN_A063_EXIT*/{;__boR4App("A063_EXIT");/*R3:E:OPEN_A063_EXIT*/return;/*R3:I:CLOSE_A063_EXIT*/}/*R3:E:CLOSE_A063_EXIT*/
window.addEventListener('storage',event=>{if(event.key===EC.KEY&&!conductAllowed()&&conductReady)pauseForConduct()});
for(const type of ['pointerdown','pointerup','click','keydown','submit','change'])window.addEventListener(type,event=>{if(event.target?.closest?.('#emerald-conduct-guard'))return;if(!conductAllowed()){event.preventDefault();event.stopImmediatePropagation();if(conductReady)pauseForConduct()}},true);
const SS=window.BOSaveSlots,MAX=window.BOLevel100Choice;let maximumChoiceContext=null,maximumHandledStamp=null;
const MAXIMUM_SESSION='danis-table.maximum-choice.session.v1';
if(!SS){const target=document.querySelector('#app');if(target){target.textContent='Save slots are unavailable. Keep save-slots.js with the game and reload. No game save was loaded.';target.setAttribute('role','alert');}/*R3:I:A068_EXIT*/;__boR4App("A068_EXIT");/*R3:E:A068_EXIT*/return;}
// Hosted surveys write their own canonical session BEFORE game startup. Hold a
// shared exchange gate for their entire document lifetime, before the first write.
// A stale URL never searches inactive archives or loads a different slot's session.
const localSurveyRoute=['content:','file:'].includes(window.location.protocol)&&/^#survey(?:=|$)/.test(window.location.hash);
if(!localSurveyRoute&&/^#survey(?:=|$)/.test(window.location.hash)){
 try{
  const locks=window.navigator?.locks;if(!locks?.request)throw new Error('Safe survey tabs require browser Web Locks. Open the game in a current browser.');
  await new Promise((resolve,reject)=>{locks.request(SS.SURVEY_LOCK,{mode:'shared',ifAvailable:true},lock=>{
   if(!conductAllowed())throw new Error('Playing is paused by the local conduct rule. Your progress is kept.');
   if(!lock)throw new Error('A save-slot exchange is in progress. Return to the game and retry.');
   if(localStorage.getItem(SS.JOURNAL_KEY)!==null||localStorage.getItem(SS.CLOUD_JOURNAL_KEY)!==null)throw new Error('Save recovery must finish in the game before this survey can continue.');
   SS.peek(localStorage);let id='';try{id=decodeURIComponent(location.hash.slice(8))}catch(_){}
   if(!SS.sessionKey(SS.SESSION_PREFIX+id)||localStorage.getItem(SS.SESSION_PREFIX+id)===null)throw new Error('This survey is not in the selected save slot. Return to the game and choose its original slot.');
   window.BOSurveyRunner.normalizeSession(JSON.parse(localStorage.getItem(SS.SESSION_PREFIX+id)),id);
   let release;const held=new Promise(done=>release=done);window.addEventListener('pagehide',event=>{if(!event.persisted)release()},{once:true});window.BOSurveyRunner.start({assertWritable(){if(!conductAllowed())throw new Error('Playing is paused. Your survey is kept.')}});resolve();return held;
  }).catch(reject)});
 }catch(error){if(conductPaused)return;const target=document.querySelector('#app');if(target){target.replaceChildren();const p=document.createElement('p'),back=document.createElement('a');p.textContent=companionSystemText(error.message)||'This survey could not be opened safely.';back.textContent='Return to game';back.href=location.pathname;target.append(p,back);target.setAttribute('role','alert');}}
 return;
}
function surveyViewActive(){return !!window.BOSurveyRunner?.isMounted?.()}
 const $=s=>document.querySelector(s), E=window.BO,Kart=window.BOMarioKart;
 let kartCountdown=null,kartCountdownFailure=null,kartGoPresentation=null,kartClock=null,kartClockJob=null,kartClockPaint=0;
const SAVE='danis-table.run.v1', PROFILE='danis-table.profile.v1', SETTINGS='danis-table.settings.v1';
const CI=window.BOCustomImages,JA=window.BOJokerArt,TC=window.BOTextCustomization;
const RW=window.BORunWallet,FZ=window.BOFrenzy,ER=window.BOEmeraldRuntime,PM=window.BOPassiveMoney,EF=window.BOEmeraldFriendship,BJ=window.BOEmeraldBlackjack;let emeraldActions=null,passiveMoneyController=null,emeraldRoadmapFocus=null,blackjackActions=null,chillActions=null,pokerActions=null,expansionHost=null,dartsActions=null,dartsMount=null,nativeRewardHost=null,faucetAuthority=null,companionAuthorityRead=null,nativeButtonPublicationHealthy=true,nativeSpeechActions=null,pendingDartsSpeech=null,nativeLatestBalatroSpeechFrame=null,expansionOwnership=null,abandonedReview=null,blackjackWriteInFlight=false,companionCanonicalSignature=null,foreignCompanionChange=false;
const TN=window.BOTutorialNativeModel,NFT=window.BONativeFeatureTransaction,NS=window.BONativeQuietStory,NR=window.BONativeEndingRecovery;
let nativeFeaturePermit=null,nativeFeatureBusy=false,nativeSettingsWitness=undefined,tutorialFreshProof=null,tutorialView=null,tutorialReason='';
let nativeStoryView=null,nativeStoryTimer=null,nativeStoryReason='',nativeStoryHighWater=0,nativeStoryMonotonicBase=0,nativeStoryMonotonicStart=null,nativeStoryFeatureAllowed=false,nativeStoryProtected=false,nativeEndingPermit=null,nativeEndingHeldLocks=null,nativeStoryConsentContext=null;
function companionSignature(p){return JSON.stringify([p?.emeraldFriendship??null,p?.emeraldBlackjack??null,p?.emeraldBaccarat??null,p?.emeraldHighLow??null,p?.emeraldPoker??null,p?.emeraldPokerEvents??null,p?.pokerLevelRewards??null,p?.emeraldStrictPoker??null,p?.emeraldSlots??null,p?.emeraldDarts??null,p?.gameOffers??null,p?.gameOfferRewards??null,p?.gameOfferAccess??null,p?.expansionCurrency??null,p?.progression?.faucet?.pokerClaims??null])}
function validateCompanionProfile(p,history,readPayment){if(Object.prototype.hasOwnProperty.call(p||{},'faucetSkill')){if(p.faucetSkill===undefined)throw Error('Incomplete Faucet Skill receipt.');window.BOProgress.validateFaucetSkill(p.faucetSkill,p.progression?.faucet?.totalClaims);}if(p!=null&&window.BOAchievementXP)window.BOAchievementXP.validateProfile(p);else if(Object.prototype.hasOwnProperty.call(p||{},'achievementXp'))throw Error('The native achievement policy model is missing. Keep this whole save.');if(EI&&Object.prototype.hasOwnProperty.call(p||{},'expInterest')&&!readPayment?.(p))EI.validateProfile(p,history);if(Object.prototype.hasOwnProperty.call(p||{},'nativeQuietStory')&&!NS?.validate(p.nativeQuietStory))throw Error('Optional story save needs attention. No default episode was loaded.');if(Object.prototype.hasOwnProperty.call(p||{},'nativeTutorial')&&!TN?.validate(p.nativeTutorial))throw Error('Tutorial save needs attention. No default lesson was loaded.');const has=k=>Object.prototype.hasOwnProperty.call(p||{},k),f=has('emeraldFriendship'),b=has('emeraldBlackjack'),chill=has('emeraldBaccarat')||has('emeraldHighLow'),poker=has('emeraldPoker');if((b||chill||poker)&&!f||f&&!EF?.validate(p.emeraldFriendship)||b&&(!BJ?.validate(p.emeraldBlackjack)||p.emeraldFriendship.rounds!==p.emeraldBlackjack.completedRounds)||f&&!b&&(!(poker||chill&&p.emeraldFriendship.chill||has('emeraldStrictPoker')||has('emeraldSlots'))||p.emeraldFriendship.rounds!==0))throw new Error('Emerald friendship or card-game save needs attention. No default table was loaded.');if(b&&['round-over','match-over'].includes(p.emeraldBlackjack.phase)&&p.emeraldFriendship.lastRoundId!==p.emeraldBlackjack.round.id)throw new Error('Emerald round receipts disagree. Keep your save and reload safely.');window.BOEmeraldChillGames.validateProfile(p||{});window.BOEmeraldPokerProfile.validateProfile(p||{});if(has('emeraldDarts')&&!window.BODartsNative?.validate(p.emeraldDarts))throw Error('Darts save needs attention. No default leg was loaded.');if(p)BT.profileState(p);return true}
 const nativeFaucetAuthoritySchema=window.BOFaucetChatAuthority,originalCompanionSchemaValidator=validateCompanionProfile;validateCompanionProfile=function(p,history){if(Object.prototype.hasOwnProperty.call(p||{},'compoundInterest'))window.BOCompoundInterestReceipt.read(p);if(Object.prototype.hasOwnProperty.call(p||{},'playerRank'))CS.playerRank.read(p);if(Object.prototype.hasOwnProperty.call(p||{},'bankroll')){if(!window.BOBankroll)throw Error('Matching Bankroll save model is missing. Keep this whole save.');window.BOBankroll.read(p);}if(Object.prototype.hasOwnProperty.call(p||{},'faucetChatAuthority')){if(!nativeFaucetAuthoritySchema)throw Error('Matching authority schema unavailable; keep this whole save.');nativeFaucetAuthoritySchema.validate(p.faucetChatAuthority);}return originalCompanionSchemaValidator(p,history);};
// Historical v1 fields are validated and carried, never used as policy.
const BT=window.BOBattery;
let initialProfileRaw=null,initialRunRaw=null,ownedBankWitnessEstablished=false;
let legacyBatterySignature=null,foreignLegacyBatteryChange=false;
 function savedLegacyBatterySignature(p){return JSON.stringify(p?BT.profileState(p):null)}
function establishOwnedBankWitness(rawP,rawR,saved){
 const legacySignature=savedLegacyBatterySignature(saved);
 initialProfileRaw=rawP;initialRunRaw=rawR;legacyBatterySignature=legacySignature;ownedBankWitnessEstablished=true;
}
/* Perf (v19-10): the paint and heartbeat ticks re-verified the whole durable
 bank five to ten times a second, which kept the main thread busy while the
 player was reading the shop. Exact raw bytes are already the authority for
 "has anything durable changed?" (the writers publish lastProfileWriteRaw /
 lastRunWriteRaw and assertOwnedBankRaw compares them), so the expensive
 re-verification is only informative when one of those bytes moved. These
 gates keep the same throws and the same ordering; every write path still
 calls the full assertion itself. */
let economyWitnessSeen=null;
function economyWitness(){
 const raw=[localStorage.getItem(PROFILE),localStorage.getItem(SAVE),localStorage.getItem(SETTINGS)];
 raw.push(SU?localStorage.getItem(SU.RESET_KEY):null);
 return raw;
}
function economyWitnessFresh(){
 const now=economyWitness(),prev=economyWitnessSeen;
 return !!prev&&prev[0]===now[0]&&prev[1]===now[1]&&prev[2]===now[2]&&prev[3]===now[3];
}
function economyWitnessMark(){economyWitnessSeen=economyWitness();}
function assertEconomyWritableOnPaint(){if(economyWitnessFresh())return;assertEconomyWritable();economyWitnessMark();}
function slotIdleOnPaint(){if(economyWitnessFresh())return;slotIdle();economyWitnessMark();}
function assertOwnedBankRaw(){
 if(ownedBankWitnessEstablished&&(localStorage.getItem(PROFILE)!==(lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw)||localStorage.getItem(SAVE)!==(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw)))throw new Error('Another writer changed your whole profile or run. Reload before saving.');
}
 function assertOwnedWholeSave(saved,proposed){
  assertOwnedBankRaw();
  const c=window.BOCompoundInterestReceipt;
  if(c&&(!c.preserved(saved,profile)||proposed&&!c.preserved(saved,proposed)))throw Error('Compound Interest changed outside its confirmed native publication. Reload without replacing the save.');
  if(ownedBankWitnessEstablished&&(foreignLegacyBatteryChange||savedLegacyBatterySignature(saved)!==legacyBatterySignature||savedLegacyBatterySignature(profile)!==legacyBatterySignature||proposed&&savedLegacyBatterySignature(proposed)!==legacyBatterySignature))throw new Error('Archived data changed outside a validated whole save replacement. Reload before saving.');
}
function assertLegacySettingsPreserved(data){
 const raw=localStorage.getItem(SETTINGS);
 if(nativeSettingsWitness!==undefined&&raw!==nativeSettingsWitness)throw Error('Another writer changed the whole Settings bank. Reload before saving.');
 const saved=raw===null?{}:JSON.parse(raw),D=window.BOBatteryDisplay,has=value=>Object.hasOwn(value,'batteryDisplay');
 if(has(saved)!==has(data)||JSON.stringify(D.preferences(saved))!==JSON.stringify(D.preferences(data)))throw Error('Archived Settings changed outside a validated whole save replacement. Reload before saving.');
}
function pauseUncertainSave(message){expansionHost?.cancelAudio();saveReadBlocked=true;storageOK=false;suspendDisplayViews();const badge=document.querySelector('.local-badge');if(badge){badge.dataset.saveState='paused';badge.title=message}}
let customImageBusy=false,customImageFeedback='',textStyleFeedback='';
let usernameContext=null,slotRenameContext=null,languageContext=null;
let progressTransferContext=null,progressTransferSerial=0;
// Read only the browser's normalized Battery Status API. No permissions, fallback
// percentage, timers or save state. Pending/rejected reads never replay a hand.
function createDeviceBatteryReader(nav){
 let started=false,manager=null,sharedManager=Promise.resolve(null);
 return Object.freeze({sharedManager:()=>sharedManager,percent(){
  if(!started){started=true;try{if(typeof nav?.getBattery==='function')(sharedManager=Promise.resolve(nav.getBattery())).then(value=>{manager=value},()=>{manager=null})}catch(_){manager=null}}
  try{const level=manager?.level;return typeof level==='number'&&Number.isFinite(level)&&level>=0&&level<=1?Math.round(level*100):0}catch(_){return 0}
 }});
}
const deviceBattery=createDeviceBatteryReader(window.navigator);deviceBattery.percent();
const SAVE_READ_PREFIX='danis-table.save-seen.v1:',saveReadBaseMarker=saveReadEntryMarker();let saveReadMarker=saveReadBaseMarker;
const SLOT_RESUME_KEY=saveReadBaseMarker+':slot-resume';let slotStore=null,slotChosen=false,slotBusy=false,resumeSlotManager=false;
let saveReadBlocked=false,saveReadExpected=false;
const suits={S:'♠',H:'♥',D:'♦',C:'♣'}, ranks={11:'J',12:'Q',13:'K',14:'A'};
const handNames={double_triple:'Double-Triple of a Kind',six:'Six of a Kind',three_pairs:'Three Pairs',quad_house:'Quad House',seven_straight:'Seven-Card Straight',seven:'Seven of a Kind',high:'High Card',pair:'Pair',two_pair:'Two Pair',three:'Three of a Kind',straight:'Straight',flush:'Flush',full_house:'Full House',four:'Four of a Kind',straight_flush:'Straight Flush',five:'Five of a Kind',flush_house:'Flush House',flush_five:'Flush Five'};
const emblems=['✦','☽','♜','✺','♧','♢','❖','⚑','✳','☀','♞','✶'];
let run=null,selected=[],page='home',tab='decks',deckId='red',search='',petCatalogQuery='',collectionKind='jokers',collectionRarity='all',collectionOwned='all',lastFocus=null,longTimer=null,suppressClickUntil=0,suppressedCardId=null,toastTimer;
let cloudSerial=0;
// RUN Gold never owns a timer that writes. The observer retains only an
// interval attached to the confirmed purse, owner, slot and reset. Reducers
// and checkpoints project it on detached data before the original readback.
let goldClock=null,goldBoot=null,goldEpoch=null;
const hasGold=r=>!!E?.ownsStageBProvider(r,'gold');
const goldAnchor=r=>JSON.stringify(r?.gold??null);
const goldSavedRaw=()=>lastRunWriteRaw??initialRunRaw;
const goldPhases=['select','play','cashout','shop','pack'];
function goldTableOpen(){return page==='game'&&goldPhases.includes(run?.phase)&&!run?.abandoned&&bankrollForeground()&&!document.hidden;}
function goldScope(){
 if(!slotChosen||!storageOK||saveReadBlocked||cloudRestoring||!writerGuard?.canWrite())return null;
 const bank=localStorage,meta=bank.getItem(SS.META_KEY),reset=bank.getItem(SU.RESET_KEY);
 if(meta===null||reset!==economyResetSignature||bank.getItem(SS.JOURNAL_KEY)!==null||bank.getItem(CS.JOURNAL_KEY)!==null||pairedSavePending(bank)||bank.getItem(SAVE)!==goldSavedRaw()||bank.getItem(PROFILE)!==(lastProfileWriteRaw??initialProfileRaw))return null;
 // A display/observation fence is not a storage validator or a save permit.
 // Existing slot, RUN and paired-bank checks still run on every write. Keep
 // the metadata as raw bytes; its inactive slot archives can be large.
 if(!goldEpoch||meta!==goldEpoch.meta||reset!==goldEpoch.reset||cloudSerial!==goldEpoch.serial)goldEpoch={meta,reset,serial:cloudSerial};
 return goldEpoch;
}
function observeGold(closed=false){
 if(nativeCoreProjection)return null;
 if(!hasGold(run)){goldClock=null;return null;}
 try{
  const epoch=goldScope();if(epoch===null){goldClock=goldBoot=null;return null;}
  const mono=Math.floor(performance.now()),open=!closed&&goldTableOpen(),anchor=goldAnchor(run),id=run._uiId;
  let g=goldClock;
  if(!g||g.owner!==writerGuard||g.epoch!==epoch||g.id!==id||g.anchor!==anchor){
   const raw=goldSavedRaw(),durable=raw===null?null:JSON.parse(raw);
   if(!durable||durable._uiId!==id||goldAnchor(durable)!==anchor||!hasGold(durable)){goldClock=goldBoot=null;return null;}
   const reloadAt=goldBoot?.raw===raw&&goldBoot.owner===writerGuard&&goldBoot.epoch===epoch&&goldBoot.anchor===anchor?goldBoot.at:null;
   goldBoot=null;
   g=goldClock={owner:writerGuard,epoch,id,anchor,elapsed:0,since:null,reloadAt};
  }
  if(!open&&g.since!==null){g.elapsed+=Math.max(0,mono-g.since);g.since=null;}
  if(open&&g.since===null)g.since=mono;
  return g;
 }catch(_){goldClock=goldBoot=null;return null;}
}
function goldViewClock(at,mono,open){
 const g=goldClock;if(!g||g.owner!==writerGuard||g.id!==run?._uiId||g.anchor!==goldAnchor(run))return undefined;
 const elapsedMs=g.elapsed+(g.since!==null?Math.max(0,mono-g.since):0);
 const floor=run.gold?.at??0,reloadAt=g.reloadAt!==null&&g.reloadAt>=floor?g.reloadAt:null;
 return {at:Math.max(at,floor,(reloadAt??floor)+elapsedMs),elapsedMs,open,reloadAt};
}
function captureGoldPlan(at,closed=false){
 const scope=observeGold(closed);if(!scope)return null;
 const mono=Math.floor(performance.now());return {owner:scope.owner,epoch:scope.epoch,id:scope.id,mono,clock:goldViewClock(at,mono,!closed&&goldTableOpen())};
}
function firstGoldPlan(at,closed=false){
 const epoch=goldScope();if(epoch===null)return null;
 return {owner:writerGuard,epoch,id:run._uiId,mono:Math.floor(performance.now()),clock:{at,elapsedMs:0,open:!closed&&goldTableOpen(),reloadAt:null}};
}
function projectGold(plan){
 if(!plan||plan.id!==run?._uiId||!hasGold(run))return null;
 // A reducer may already have earned/spent from this anchor. At the same
 // observation timestamp this contributes zero additional elapsed.
 const purse=E.goldState(run,{...plan.clock,open:plan.clock.open&&goldTableOpen()});plan.after=JSON.stringify(purse);return purse;
}
function finishGoldPlan(plan){
 if(!hasGold(run)){goldClock=goldBoot=null;return;}
 if(!plan||plan.id!==run._uiId||plan.after!==goldAnchor(run))return;
 // Rebind only the exact published purse after the original RUN's readback.
 // Never make a cold grant or the previous RUN's elapsed reusable.
 try{
  const epoch=goldScope();if(epoch===null||epoch!==plan.epoch||writerGuard!==plan.owner)return;
  goldClock={owner:writerGuard,epoch,id:run._uiId,anchor:plan.after,elapsed:0,since:run.gold.open&&goldTableOpen()?plan.mono:null,reloadAt:null};goldBoot=null;
 }catch(_){goldClock=goldBoot=null;}
}
function saveGoldPlan(at,closed=false){
 return !hasGold(run)?null:captureGoldPlan(at,closed)||(!run.gold?firstGoldPlan(at,closed):null);
}
function sealGoldCandidate(frame){
 if(!hasGold(run))return;
 const plan=frame.goldPlan?.id===run._uiId?frame.goldPlan:(frame.goldPlan=!run.gold?firstGoldPlan(frame.at):null);
 const purse=projectGold(plan);if(purse)run.gold=purse;
 else if(run.gold&&!goldTableOpen())run.gold={...run.gold,open:false};
}
function stageGoldViewClock(){return hasGold(run)?goldViewClock(Date.now(),Math.floor(performance.now()),goldTableOpen()):undefined;}
const GOLD_TENDER=Object.freeze({source:'gold'}),goldOffers=new WeakMap();
const goldKinds=Object.freeze({'gold-buy':'item','gold-buy-use':'item-use','gold-buy-voucher':'voucher','gold-open-pack':'pack','gold-reroll':'reroll'});
function goldOfferIndex(el){return el.dataset.action==='gold-reroll'?undefined:Number(el.dataset.index);}
 function goldStock(kind,index){const s=run.shop;return JSON.stringify(kind==='reroll'?[s.rerollCost,s.rerolls,E.rankFreeReroll(run)]:kind==='voucher'?(index===1?s.cinemaVoucher:s.voucher):kind==='pack'?s.packs[index]:s.items[index]);}
function goldButton(kind,index,action,verb,observation){
 if(!hasGold(run))return '';
 try{
  const q=E.shopOfferQuote(run,kind,index,GOLD_TENDER,observation);
  if(!q||q.units===null)return '';
  return btn(verb+' · '+q.priceText+' Gold',action,'small gold-tender',!q.affordable,`${index===undefined?'':`data-index="${index}" `}data-gold-units="${q.units}"`);
 }catch(_){return '';}
}
function mountGoldOffers(){
 if(!hasGold(run)||page!=='game'||run.phase!=='shop')return;
 for(const el of document.querySelectorAll('#app button[data-gold-units]')){
  const kind=goldKinds[el.dataset.action],index=goldOfferIndex(el),units=Number(el.dataset.goldUnits);
  if(!kind||!Number.isSafeInteger(units)||units<0)continue;
  goldOffers.set(el,Object.freeze({kind,index,units,id:run._uiId,round:run.round,stock:goldStock(kind,index)}));
 }
}
function goldOfferCurrent(el,b){
 if(goldOffers.get(el)!==b||!b||!$('#app').contains(el)||page!=='game'||run?.phase!=='shop'||!hasGold(run)||b.id!==run._uiId||b.round!==run.round||!$('#overlay').hidden||goldKinds[el.dataset.action]!==b.kind||goldOfferIndex(el)!==b.index||el.dataset.goldUnits!==String(b.units)||b.stock!==goldStock(b.kind,b.index))throw Error('The original Gold offer changed. Choose the offer again.');
 const q=E.shopOfferQuote(run,b.kind,b.index,GOLD_TENDER,stageGoldViewClock());
 if(q?.units!==b.units)throw Error('The Gold price changed. Choose the offer again.');
 return q;
}
function captureGoldPurchase(el){
 const b=goldOffers.get(el);if(!goldOfferCurrent(el,b).affordable||!goldTableOpen())throw Error('Not enough Gold or the shop is not in the foreground.');
 assertRunPurchaseReady(true);const plan=captureGoldPlan(Date.now()),raw=goldSavedRaw();
 if(!plan||raw===null)throw Error('The confirmed Gold purse is unavailable.');
 const q=E.purchaseQuote(run,b.kind,b.index,GOLD_TENDER,plan.clock),confirmed=E.purchaseQuote(JSON.parse(raw),b.kind,b.index,GOLD_TENDER);
 if(!q.affordable||q.units!==b.units||q.token!==confirmed.token)throw Error('The saved RUN does not match this Gold offer.');
 return Object.freeze({el,b,raw,token:q.token,potions:runPurchasePotionStamp(),targets:b.kind==='item-use'?Object.freeze(nativeIds()):undefined});
}
function requestGoldPurchase(el){
 const frame=nativeCoreProjection,source=frame?.goldPurchase;
 if(!source||source.el!==el||!frame.goldPlan)return false;
 const {kind,index,units}=source.b;
  return act(()=>{
   const q=E.purchaseQuote(run,kind,index,GOLD_TENDER,frame.goldPlan.clock);
   if(q.token!==source.token||q.units!==units||!q.affordable)throw Error('The offer or Gold balance changed. Choose the offer again.');
    applyKartPurchaseMoney(run,frame,q,kind,index,GOLD_TENDER,frame.goldPlan.clock);
   discoverRunPurchase(applyRunPurchase(run,kind,index,GOLD_TENDER,source.targets));
 },runPurchaseSound(kind),runPurchaseMeta(kind,index,false));
}

let bankrollUI=null,bankrollPassiveCue=false;
const bankrollIntentRuns=new WeakMap();
let cardFrames=null,cardProjection=null,cardProgressSnapshot=null,cardFriendshipSnapshot=null,lastCardCompletion=null,cardGameClock=null;
let animating=false,animationEpoch=0;
let deckView='full'; // Presentation only; never stored in a run or used to draw cards.
/*R3:I:A125_ENTER*/;__boR4App("A125_ENTER");/*R3:E:A125_ENTER*/const LEVEL_RULES={gateMode:'cumulative',playerXpConfig:window.BONativeProfileHost.PLAYER_XP_CONFIG,claimRequirements:{3:40,14:1450},coinUnlocks:[{id:'exp_joker',name:'The Exp Joker',description:'All XP ×1.2 while active; physical copies stack. Blueprint and Brainstorm cannot copy it.',priceHalf:200},{id:'big_spender',name:'The Big Spender',description:'Every $5 below zero gives +1 Mult. Unlock permanently to add it to shop and pack pools.',priceHalf:1000},{id:'big_credit_card',name:'The Big Credit Card',description:'Purchases may put you up to $100 in total debt while active. Credit limits do not stack. Unlock permanently to add it to shop and pack pools.',priceHalf:1000},{id:'krillistic',name:'Krillionistic',description:'Permanently gains +10 Chips whenever a rank 10 or rank 3 card scores. Retriggers count; unscored cards do not. No sequence is required.',priceHalf:4000},{id:'double_green_joker',name:'The Double Green Joker',description:'+2 Mult per played hand, -2 per discard action; never below zero.',priceHalf:2000},{id:'triplet_rhythm',name:'Triplet Rhythm',description:'X3 Mult only when exactly three rank 3 cards are played. Extra cards and other triplets do not qualify.',priceHalf:400},{id:'critical_joker',name:'Critical Joker',description:'Each scoring-card trigger has a 1 in 25 chance to CRIT for X2 current Mult. Retriggers count and probability modifiers apply.',priceHalf:2000},{id:'royal_joker',name:'Royal Joker',description:'+30 Mult when the played hand contains a full Royal Flush: 10, Jack, Queen, King and Ace of one effective suit.',priceHalf:4000},{id:'dragon',name:'Dragon',description:'+400 Chips when the played hand contains a full Royal Flush: 10, Jack, Queen, King and Ace of one effective suit.',priceHalf:10000},{id:'venipede_joker',name:'Venipede Joker',description:'Starts at +0 Mult. Each scored rank 5 permanently adds +2 Mult per trigger; retriggers count. Scores its current bank.',priceHalf:2000},{id:'mantis',name:'Mantis',description:'Starts at +0 Chips. Each scored rank 6 permanently adds +6 Chips per trigger; retriggers count. Scores its current bank.',priceHalf:1000},{id:'mothim',name:'Mothim',description:'Starts with 3 HP. Manually Attack Boss during an active Boss Blind: spend 1 HP to disable its ability, not defeat it. At 0 HP, Mothim sells itself normally.',priceHalf:2000}]};
 // Keep the existing native catalog text; derive delivered additions from the
 // same engine definition that gates generation. Only integer halves debit.
 const nativeCoinIds=new Set(LEVEL_RULES.coinUnlocks.map(item=>item.id));
 for(const j of E?.jokers||[]){
  if(j.requiresCoinUnlock!==true||nativeCoinIds.has(j.id))continue;
  const {id,name,description,unlockCoins,unlockCoinQuote}=j;
  const roundingNote=unlockCoinQuote?`Original quote: ${unlockCoinQuote} coins. Rounded down to ${unlockCoins} whole coins.`:'';
  LEVEL_RULES.coinUnlocks.push({id,name,description,priceHalf:unlockCoins*2,exactPrice:true,roundingNote});
 }
 /*R3:I:A125_DONE*/;__boR4App("A125_DONE");/*R3:E:A125_DONE*/
const PG=window.BOProgress,PX=window.BOPassiveXP,EI=window.BOExpInterest,SM=window.BOStockMarket,PT=window.BOPotions;
let interest=null,writerGuard=null,interestCanonicalSignature=null,interestLedgerError='',recoveredInterestSignature=null,foreignInterestChange=false;
let passiveTimer=null,passivePolling=false,market=null,marketTimer=null,pendingRunReplacement=null,pendingAbandonRun=null,pendingRankStart=null;
let foodBarContext=null,foodBarHost=null;
let potions=null,potionTimer=null,potionLedgerError='',potionCostMultiplier=1,potionClockSignature='';
let dailyStreak=null,dailyTasks=null,surveys=null,movingPanels=null,emerald=null;
let cloudClient=null,cloudRestoring=false,cloudBusy=false,cloudPending=null,cloudMessage=cloudCallback.message||'',cloudRecoveryView=cloudCallback.handled&&cloudCallback.kind!=='confirmation'?'recovery':'';
let cloudReload=()=>{rememberSlotResume();window.location.reload()};
const SU=window.BOSurveysUI;
let economyLedgerError='',economyCanonicalSignature=null,economyResetSignature=null,economyMayCreate=true,lastProfileWriteRaw=null,lastRunWriteRaw=null;
// Explicit award receipts only: startup/recovery/normalization are not XP events.
const xpAwardsSeen=new WeakSet(),xpAwardsPresented=new WeakSet();let pendingXpAwards=[],xpAudioReady=false,progressSaveCommitted=false;
let levelArtThrough=1,levelArtPending=null,levelArtFrame=0;
function economySignature(value){return value===undefined?null:JSON.stringify(SU.normalizeEconomy(value))}
function interestSignature(value,partialMirror=false,history=null){if(!EI||!Object.prototype.hasOwnProperty.call(value||{},'expInterest'))return null;if(Object.getOwnPropertyDescriptor(value.expInterest||{},'version')?.value===5&&window.BOCompoundProof)return window.BOCompoundProof.checkedSignature(value,!partialMirror,history);if(partialMirror)EI.validateMirror(value,history);else EI.validateProfile(value,history);return JSON.stringify(EI.normalize(value.expInterest,history))}
let readonlyEconomicProfileCache={raw:null,result:null};
function readEconomicProfile(readonly=false){const raw=localStorage.getItem(PROFILE);if(raw===null)return {raw,value:null};if(readonly&&readonlyEconomicProfileCache.raw===raw&&readonlyEconomicProfileCache.result)return readonlyEconomicProfileCache.result;const w=readonly?exactNativeCIRead(raw):null;const value=w?.profile||JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Profile save needs attention; its stored data has not been overwritten.');if(Object.prototype.hasOwnProperty.call(value,'economy'))SU.normalizeEconomy(value.economy);if(w){BT.profileState(value);const result={raw,value,immutableInterestSignature:w.signature};if(readonly)readonlyEconomicProfileCache={raw,result};return result}const immutable=readonly&&Object.prototype.hasOwnProperty.call(value,'expInterest')&&value.expInterest?.version===5?EI.readImmutableStoredProfileV5(raw):null;if(immutable){BT.profileState(immutable.value);const result={raw,value:immutable.value,immutableInterestSignature:immutable.signature};if(readonly)readonlyEconomicProfileCache={raw,result};return result}interestSignature(value);BT.profileState(value);const result={raw,value};if(readonly)readonlyEconomicProfileCache={raw,result};return result}
function assertEconomyCurrent(){return nativeOwnedCIHistory!==null?assertEconomyCurrentVerified():withCurrentPair(assertEconomyCurrentVerified);}
 function assertEconomyCurrentVerified(){
 if(storyEndingActive()&&!nativeStoryFeatureAllowed)throw Error('The fictional ending is a read-only projection. Pause, Show tips or cancel it before ordinary play.');
  if(!nativeFeaturePermit&&pairedSavePending())throw Error('A paired native save is pending recovery. Reload safely; do not retry actions.');
 if(nativeSettingsWitness!==undefined&&localStorage.getItem(SETTINGS)!==nativeSettingsWitness)throw Error('Another writer changed the whole Settings bank. Reload before saving.');
 if(!conductAllowed())throw new Error('Playing is paused by the local conduct rule. Your progress is kept.');
 if(!slotChosen)throw new Error('Choose a local save slot before playing.');slotStore?.assertCurrent();
 if(interestLedgerError)throw new Error(interestLedgerError);if(foreignInterestChange)throw new Error('Another tab changed Exp Interest and player XP. Reload before saving or earning.');if(!SU)return true;if(economyLedgerError)throw new Error(economyLedgerError);
 if(localStorage.getItem(SU.RESET_KEY)!==economyResetSignature)throw new Error('Progress was reset in another tab. Reload before saving or spending.');
 const latest=readEconomicProfile(true);assertOwnedWholeSave(latest.value);if(companionCanonicalSignature!==null&&(foreignCompanionChange||companionSignature(latest.value)!==companionCanonicalSignature))throw new Error('Another tab changed Emerald friendship or Blackjack. Reload before saving or playing.');if(!latest.value&&!economyMayCreate)throw new Error('Your saved profile was removed. Reload before saving or spending.');
 if(economySignature(latest.value?.economy)!==economyCanonicalSignature)throw new Error('Another tab changed your Medal wallet. Reload before saving or spending.');if(economySignature(profile.economy)!==economyCanonicalSignature)throw new Error('The Medal ledger changed outside a saved transaction. Reload before saving or spending.');
 if((Object.prototype.hasOwnProperty.call(latest,'immutableInterestSignature')?latest.immutableInterestSignature:interestSignature(latest.value))!==interestCanonicalSignature)throw new Error('Another tab changed Exp Interest and player XP. Reload before saving or earning.');const currentInterest=interestSignature(profile,false,nativeOwnedCIHistory);if(currentInterest!==interestCanonicalSignature&&currentInterest!==recoveredInterestSignature)throw new Error('The Exp Interest ledger changed outside a saved transaction. Reload before saving or earning.');
 if(EI){const raw=localStorage.getItem(EI.LEASE_KEY);if(raw!==null){const lease=JSON.parse(raw);if(!lease||typeof lease.owner!=='string'||!Number.isSafeInteger(lease.until))throw new Error('Exp Interest save guard needs attention.');if(lease.until>Date.now()&&lease.owner!==interest?.ownsLease())throw new Error('Another tab is saving Exp Interest. Retry after it finishes.')}}return true;
}
 function assertNativeJournalClear(){if(pairedSavePending())throw new Error('A native save needs complete recovery. Reload before saving or playing.');}
function assertEconomyWriteAccess(){if(nativeInstantPreview!==null)throw Error('Wait for the current move to confirm.');if(saveReadBlocked)throw new Error('Save reading is paused. Use Retry reading save before playing.');if(cloudRestoring)throw new Error('Save replacement is in progress. Reload before playing.');assertNativeJournalClear();writerGuard?.assert()}
 function assertEconomyWritable(){assertEconomyWriteAccess();return assertEconomyCurrent()}
let attentiveOldPolicyContext=null;
let powerBoundary=false,backgroundPower=null,attentiveMarketPolicy=null,attentiveSurveyPolicy=null;
function attentiveFeatureEnabled(key){return !!profile&&window.BOFeaturePower.enabled(profile,prefs,key)}
function attentiveBackgroundEnabled(){return !powerBoundary&&!!profile}
function attentiveIoEnabled(key){try{if(powerBoundary||!attentiveFeatureEnabled(key))return false;confirmedPowerPreferences();return true}catch(_){return false}}
function attentiveTabEnabled(name){const key=({stats:'statistics',surveys:'surveys','stock-market':'market',blackjack:'cardGames',baccarat:'cardGames','high-low':'cardGames',poker:'cardGames','strict-poker':'cardGames',slots:'cardGames',games:'cardGames',darts:'cardGames'})[name];return !key||attentiveFeatureEnabled(key)}
function powerPreferenceSignature(value){return JSON.stringify([window.BOFeaturePower.settings(value),window.BOInterestSettings.read(value)])}
 function confirmedPowerPreferences(){const raw=localStorage.getItem(SETTINGS),durable=powerPreferenceSignature(raw===null?{}:JSON.parse(raw));if(durable!==powerPreferenceSignature(prefs))throw new Error('Power or interest settings changed outside this tab. Reload safely; no policy was reset.');return durable}
 function currentAttentiveKartCut(cut){
   const c=attentiveOldPolicyContext;
   return !!c&&c.cut===cut&&!cut.cancelled&&powerBoundary&&nativeGSMoneyPhase?.powerCut===cut&&nativeGSMoneyPhase.scope===nativeRewardLockScope&&cut.controller===passiveMoneyController&&
     document.visibilityState==='visible'&&!document.hidden&&c.profile===profile&&c.run===run&&c.stamp===nativeRewardEpoch()&&c.owner===writerGuard&&
     c.settingsRaw===nativeSettingsWitness&&localStorage.getItem(SETTINGS)===c.settingsRaw&&c.policy===confirmedPowerPreferences();
 }
 function cancelAttentiveKartCut(){if(attentiveOldPolicyContext?.cut)attentiveOldPolicyContext.cut.cancelled=true;}
 function releaseAttentiveKartCut(){const cut=attentiveOldPolicyContext?.cut;if(cut){cut.cancelled=true;cut.controller.releaseKartPowerCut(cut.token);}}
 document.addEventListener('visibilitychange',cancelAttentiveKartCut);window.addEventListener('pagehide',cancelAttentiveKartCut);
 function attentivePowerPreflight(){
  // No policy or durable write, model settlement, or Settings default.
 slotIdle();assertEconomyWritable();const policy=confirmedPowerPreferences(),settingsRaw=localStorage.getItem(SETTINGS);
 if(nativeSettingsWitness===undefined||settingsRaw!==nativeSettingsWitness)throw Error("The owned Settings bank is not confirmed.");
 if(!storageOK||conductPaused||!conductAllowed()||document.hidden||slotBusy||customImageBusy||cloudBusy||cloudRestoring||cloudPending||passivePolling||animating||movingPanels?.status().editing||surveyViewActive())throw Error('Finish the current foreground action before changing power policy.');
 if(!writerGuard||writerGuard.canWrite()!==true)throw Error('This tab does not own the save. Reload safely.');writerGuard.assert();const stamp=nativeRewardEpoch();
 if(!ownedBankWitnessEstablished||typeof localStorage.getItem(PROFILE)!=='string')throw Error('The owned whole save is not confirmed. Reload safely; no power policy was changed.');
 assertOwnedBankRaw();
 const is=interest?.status(),ms=passiveMoneyController?.status();
 if(is?.pending||is?.blocked||ms?.uncertain||ms?.destroyed)throw Error(is?.reason||ms?.reason||'A background save is busy or paused. Reload safely.');
  // Bind the sole cut at actual admission, before the first awaited owner
  // checkpoint. The original hold still owns all other feature gates.
  const controller=passiveMoneyController,s=run?.passiveMoney;
  const cut=E.kartOpen(run)&&s&&s.pausedAt==null&&playerLevel()>=40&&attentiveFeatureEnabled('passiveMoney')
    ?{controller,token:controller.retainKartPowerCut(),cancelled:false}:null;
  attentiveOldPolicyContext={profile,run,policy,stamp,settingsRaw,owner:writerGuard,cut};return {ok:true};
}
 function attentiveSyncMoney(){
   const cut=powerBoundary&&attentiveOldPolicyContext?.cut;
   if(cut)return commitNativePassiveMoney('syncPower',undefined,cut).catch(error=>{
     if(error.attempted===false&&!error.reloadRequired&&(error.code!=='native-profile-lock-timeout'||error.prewrite===true))return {ok:false,definite:true,reason:error.message};
     throw error;
   });
  assertEconomyWritable();confirmedPowerPreferences();runSlotStamp();
 const raw=localStorage.getItem(SAVE);if(raw!==(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw))throw Error('The Passive Money origin changed outside this tab.');
 const saved=raw===null?null:JSON.parse(raw),has=o=>!!o&&Object.prototype.hasOwnProperty.call(o,'passiveMoney');
 // Validate even terminal/below-unlock ledgers; never turn malformed data into idle.
 const ledger=o=>{if(!has(o))return null;if(!PM)throw Error('Passive Money model unavailable.');const s=PM.normalize(o.passiveMoney);if(!s)throw Error('Existing Passive Money ledger needs attention.');return s};
 const live=ledger(run),durable=ledger(saved);
 if(JSON.stringify(live)!==JSON.stringify(durable)||run&&saved&&run._uiId!==saved._uiId)throw Error('The durable Passive Money ledger or origin is not reconciled.');
 if(!live||playerLevel()<40||!run)return {ok:true,changed:false};
 const status=PM.status(run,playerLevel(),Date.now());if(!status.ok)return {...status,definite:true};
  if(!status.eligibleRun)return {ok:true,changed:false};
  if(!passiveMoneyController)throw Error('Passive Money controller unavailable.');
   return commitNativePassiveMoney('syncPower',{explicit:true});
}
function admitAttentiveXpCheckpoint(){
 // This is reached only after the OLD Interest and Passive Money ACKs.
 // Those may publish new raw witnesses, never a new owner or policy context.
 assertEconomyWritable();assertOwnedBankRaw();
 const context=attentiveOldPolicyContext;
 if(!context||!powerBoundary||document.hidden||context.profile!==profile||context.run!==run||context.stamp!==nativeRewardEpoch()||context.policy!==confirmedPowerPreferences()||context.settingsRaw!==nativeSettingsWitness||context.settingsRaw!==localStorage.getItem(SETTINGS)||context.owner!==writerGuard||writerGuard.canWrite()!==true)throw Error('The eligible old-policy checkpoint was not confirmed. Reload before changing policy.');
 writerGuard.assert();return {ok:true};
}
function attentiveSyncXp(paused){
 if(!PX||playerLevel()<PX.UNLOCK_LEVEL)return {ok:true,changed:false};
 const context=captureEconomy(),now=Date.now();
 return commitEconomy(next=>{
  const before=JSON.stringify(next.progression),result=PX.setPowerPaused(next,now,paused,playerXpConfig(now,next.potions));
  if(!result.ok)return {...result,definite:true,unchanged:true};
  if(!result.changed)return {...result,unchanged:true};
  // Existing guarded whole-P transaction owns XP notifications and exact RUN mirror.
  return {...result,...(before!==JSON.stringify(next.progression)?{xpResult:result}:{})};
 },context);
}
 function pauseAttentivePower(error){
  releaseAttentiveKartCut();
  // The existing permanent latch also blocks ordinary XP and other writers.
 // Never replace an earlier, more precise saved-P/R uncertainty diagnostic.
 if(saveReadBlocked||!storageOK){saveReadBlocked=true;storageOK=false;return {ok:true}}
 pauseUncertainSave(error?.message||'Power saving is uncertain. Reload safely without retrying or resetting.');return {ok:true};
}
function initAttentivePowerBoundary(){
 if(backgroundPower)return backgroundPower;
  backgroundPower=window.BOPowerBoundary.createAsync({
   preflight:attentivePowerPreflight,
    hold:value=>{powerBoundary=value;if(!value){releaseAttentiveKartCut();attentiveOldPolicyContext=null;}return {ok:true}},
  interestPause:value=>interest?interest.setPaused(value):{ok:true,changed:false},
  syncMoney:attentiveSyncMoney,
  admitXpCheckpoint:admitAttentiveXpCheckpoint,
  syncXp:attentiveSyncXp,xpPaused:()=>!attentiveFeatureEnabled('passiveXp'),
  refreshMarket:()=>{refreshAttentiveMarketPolicy();return {ok:true}},pause:pauseAttentivePower
 });return backgroundPower;
}
async function runAttentivePowerChange(action,verify){
 // Only read-only verifier errors prove a pre-policy/no-attempt refusal. Never
 // catch an action throw here: the module must latch that as unknown, not retry it.
 try{if(typeof verify!=='function')throw Error('A read-only power verifier is required.');verify()}catch(error){return {ok:false,code:'refused',definite:true,stage:'verify',reason:error.message}}
 if(!backgroundPower)return {ok:false,code:'refused',definite:true,stage:'preflight',reason:'Power controls are not ready.'};
 return backgroundPower.run(()=>{try{verify()}catch(error){return {ok:false,definite:true,reason:error.message}}return action()});
}
function syncAttentiveXpPower(){
 if(!PX||playerLevel()<PX.UNLOCK_LEVEL)return true;
 const s=PX.normalize(profile.passiveXp),pause=s.powerPause,active=!!pause&&pause.activeFrom!==null,want=!attentiveFeatureEnabled('passiveXp'),known=!!pause||s.sequence>0&&s.sessionDurationMs>0&&s.endsAt>s.startedAt;
 // An absent session is not a migration or a reason to run a boundary.
 if(active===want||!active&&want&&!known)return true;
 return backgroundPower?.status().busy?false:runAttentivePowerChange(()=>({ok:true,changed:false}),()=>{confirmedPowerPreferences();if(document.hidden)throw Error('Power checkpoint needs an eligible foreground view.')}).then(result=>result.ok===true);
}
function captureEconomy(){assertEconomyWritable();return {profile,run,profileRaw:localStorage.getItem(PROFILE),runRaw:localStorage.getItem(SAVE),signature:economyCanonicalSignature,interestSignature:interestCanonicalSignature,reset:economyResetSignature,potionRevision:profile.potions?.revision||0,powerSignature:confirmedPowerPreferences()}}
function commitEconomy(change,context,readPayment){
 if(!SU||context.profile!==profile||context.run!==run)throw new Error('Your save changed while this action waited. No currency was changed.');assertEconomyWriteAccess();
  // One synchronous exact-owned preimage scope for admission and the legacy
  // prior-PROFILE read. Leave it before any draft/payment or writes.
  const {currentRunRaw,paymentStamp}=withCurrentPair(()=>{
   assertEconomyCurrentVerified();
   const currentProfileRaw=localStorage.getItem(PROFILE),currentRunRaw=localStorage.getItem(SAVE);if(context.signature!==economyCanonicalSignature||context.interestSignature!==interestCanonicalSignature||context.reset!==economyResetSignature||context.profileRaw!==currentProfileRaw&&currentProfileRaw!==lastProfileWriteRaw||context.runRaw!==currentRunRaw&&currentRunRaw!==lastRunWriteRaw)throw new Error('Another action or tab changed your save. Retry with fresh data.');
   if(context.potionRevision!==(profile.potions?.revision||0))throw new Error('Potion inventory changed while this action waited. Inspect it and try again.');
   if(context.powerSignature!==confirmedPowerPreferences())throw new Error('Power or interest settings changed while this action waited. No XP or policy was changed.');
    const latest=readEconomicProfile(nativeInstantCIRead!==null).value,storedRun=load(SAVE);if(run&&storedRun&&storedRun._uiId!==run._uiId)throw new Error('Another tab replaced this run. Reload before spending.');
    // The due native payment starts from the rank of the exact committed slot.
    if(readPayment){const saved=CS.playerRank.read(latest||{}),live=CS.playerRank.read(profile);if(saved.tier!==live.tier||saved.cards!==live.cards)throw Error('Player Rank changed outside the committed PROFILE. Reload before earning Exp Interest.');}
    if(PT){const durable=PT.recover(latest?.potions,storedRun?.potions);if(durable.blockedReason||durable.revision>(profile.potions?.revision||0))throw new Error(durable.blockedReason||'Another tab changed potion inventory. Reload before spending.');}
   return {currentRunRaw,paymentStamp:readPayment?nativeInstantCIRead?.stamp:null};
  });
   const retainCompound=nativeCIObserved?.checkpoint(),next=JSON.parse(JSON.stringify(profile)),beforePotions=JSON.stringify(profile.potions),result=change(next);if(result?.unchanged)return result;const receipt=readPayment?.(next),nextInterestSignature=receipt?.signature??interestSignature(next);
 if(!store(PROFILE,next,readPayment))throw new Error('Saving is unavailable. No Medals, coins, XP, levels or potion inventory were changed. Your completed survey can be retried.');
 // Economy receipt, coins and purchased inventory are durable in ONE write.
 // A failed optional run mirror cannot give away a bottle or reverse a charge.
 const committedProfileRaw=lastProfileWriteRaw;
 Object.assign(profile,next);economyCanonicalSignature=economySignature(profile.economy);interestCanonicalSignature=nextInterestSignature;recoveredInterestSignature=null;economyMayCreate=false;
 try{
  const originWriter=writerGuard,originSlot=runSlotStamp(),assertMirrorOrigin=()=>{
   writerGuard?.assert();
   if(writerGuard!==originWriter||profile!==context.profile||run!==context.run||runSlotStamp()!==originSlot||localStorage.getItem(PROFILE)!==committedProfileRaw||localStorage.getItem(SAVE)!==currentRunRaw)throw Error('The PROFILE is already saved, but the whole RUN or its owner changed before mirroring.');
  };
  if(run&&(result.xpResult||beforePotions!==JSON.stringify(profile.potions)))assertMirrorOrigin();
   const superCritical=result.xpResult?.superCriticalPayments>0;
   if(result.xpResult){if(!superCritical)queueLevelUp(result.xpResult,true);if(run){if(run.playerLevel!==profile.progression.level)E.setPlayerLevel(run,profile.progression.level);syncRunPotionState(Date.now());}}
   if(run&&(result.xpResult||beforePotions!==JSON.stringify(profile.potions))){const mirrorOwner=writerGuard,mirrorSlot=runSlotStamp();if(!result.xpResult&&beforePotions!==JSON.stringify(profile.potions))syncRunPotionState(Date.now());mirrorPotionProfile(run,profile,readPayment);const expectedRun=JSON.stringify(run);assertMirrorOrigin();if(!store(SAVE,run))throw new Error('The RUN write could not be confirmed.');writerGuard?.assert();if(writerGuard!==mirrorOwner||profile!==context.profile||run!==context.run||runSlotStamp()!==mirrorSlot||localStorage.getItem(PROFILE)!==committedProfileRaw||localStorage.getItem(SAVE)!==expectedRun)throw new Error('Save ownership, slot or stored PROFILE/RUN changed during RUN confirmation.');if(receipt&&paymentStamp)advanceNativePaymentPair(paymentStamp,committedProfileRaw,expectedRun,receipt);}
   // Never schedule the jackpot cue on a draft, restore, or uncertain mirror.
    if(superCritical)queueLevelUp(result.xpResult,true);retainCompound?.();
 }catch(error){result.mirrorSaved=false;saveReadBlocked=true;storageOK=false;try{writerGuard?.destroy()}catch(_){}const failure=new Error('The PROFILE transaction is already saved, including its XP, rewards or purchase. Its RUN mirror is uncertain. Saving is paused: do not retry this transaction. Reload safely to inspect the saved PROFILE and RUN. '+(error.message||'RUN confirmation failed.'));slotFailure(failure);throw failure;}
 return result;
}
async function commitNativeSurvey(change,context,preflight){
 if(!nativeRewardHost||!context?.nativeIntent)throw Error('The native Survey owner is unavailable. No source was written.');let result;
 const intent=context.nativeIntent,assertCurrent=()=>{assertNativeRewardIntent(intent);assertNativeRewardWritable({committing:nativeRewardLockScope!==null});if(!attentiveIoEnabled('surveys')||context.profile!==profile||context.run!==run||context.signature!==economyCanonicalSignature||context.interestSignature!==interestCanonicalSignature||context.reset!==economyResetSignature||context.potionRevision!==(profile.potions?.revision||0)||context.powerSignature!==confirmedPowerPreferences())throw Error('The original Survey owner, inventory, power or save context changed. No new source was accepted.');};
 try{const saved=await nativeRewardHost.core({kind:'survey',id:'survey:native:'+crypto.randomUUID(),preflight,assertCurrent,project(snapshot,c){
  if(context.profileRaw!==c.before[PROFILE]&&c.before[PROFILE]!==lastProfileWriteRaw||context.runRaw!==c.before[SAVE]&&c.before[SAVE]!==lastRunWriteRaw)throw Error('Another action or tab changed the Survey save. Retry with fresh data.');
  if(PT){const durable=PT.recover(snapshot.profile.potions,snapshot.run?.potions);if(durable.blockedReason||durable.revision>(profile.potions?.revision||0))throw Error(durable.blockedReason||'Another tab changed potion inventory. Reload before spending.');}
  result=change(snapshot.profile);if(result?.unchanged||result?.ok===false)return {accepted:false,...snapshot};return {...snapshot,summaries:result?.xpResult?[result.xpResult]:[]};
 }},intent);if(!saved.committed&&!(result?.unchanged||result?.ok===false))throw Error('The native Survey source was not confirmed.');return result;
 }catch(error){nativeRewardUnavailable(error);throw error;}
}
function commitNativePokerSource(kind,project,assertSource){
 if(!nativeRewardHost)throw Error('The native Poker owner is unavailable. No source was written.');const intent=nativeRewardOrigin(),originProfile=profile,originRun=run,originPage=page,originTab=tab;
 return nativeRewardHost.core({kind,id:kind+':native:'+crypto.randomUUID(),assertCurrent(){assertNativeRewardIntent(intent);if(profile!==originProfile||run!==originRun||page!==originPage||tab!==originTab)throw Error('The original Poker view or source owner changed.');assertSource();},project},intent);
}
function initializeEconomy(){if(!SU)return;try{economyResetSignature=localStorage.getItem(SU.RESET_KEY);const saved=readEconomicProfile();economyCanonicalSignature=economySignature(saved.value?.economy);interestCanonicalSignature=interestSignature(saved.value);validateCompanionProfile(saved.value);companionCanonicalSignature=companionSignature(saved.value);establishOwnedBankWitness(saved.raw,localStorage.getItem(SAVE),saved.value);economyMayCreate=saved.raw===null;}catch(error){economyLedgerError=error.message||'Medal wallet save needs attention.';}}
function refreshSaveOwnership(){const status=writerGuard?.status(),badge=$('.local-badge');if(status?.writable===false)dismissLevelArt();if(expansionHost&&status?.writable){try{const key=JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature]);if(expansionOwnership!==key){expansionOwnership=key;queueMicrotask(()=>expansionHost?.wake())}}catch(_){}}else expansionOwnership=null;if(badge&&status){badge.dataset.saveState=status.writable?'writable':'view-only';badge.title=status.reason||status.note||'This tab owns the local game save.'}refreshPlayerIdentity();movingPanels?.refresh();if(profile)syncDisplayViews();paintSettingsSave()}
function refreshSurveyPresentation(){render();surveys?.paint();dailyStreak?.paint();}
function openSurveys(){if(!attentiveFeatureEnabled('surveys')){toast('Surveys are disabled in feature settings. Your survey history is kept.');return}page='home';tab='surveys';render();void surveys?.refresh();window.scrollTo(0,0)}
function defaultPreferences(){return {motion:true,sound:true,music:true,sfxVolume:.6,musicVolume:.22,muted:false,audioVersion:1,track:'poker_lounge',speed:1,stake:'white',xpDecimals:5,level10Deal:false,handSortMode:'rank'}}
// Paired tutorial commands use detached native models, never a temporary live swap.
function tutorialContext(){const m=slotStore.read();return {slot:m.active,generation:m.slots[m.active-1].generation};}
function tutorialActive(){try{return !!TN?.bound(profile,tutorialContext())}catch(_){return false;}}
function storyEnrolled(){try{return !!NS?.bound(profile,tutorialContext())&&profile.nativeQuietStory.enabled===true}catch(_){return false}}
function storyEndingActive(){return !!profile?.nativeQuietStory?.didBegin&&storyEnrolled()}
function withNativeStoryCandidate(allowed,fn){const old=nativeStoryFeatureAllowed;nativeStoryFeatureAllowed=allowed===true;try{return fn()}finally{nativeStoryFeatureAllowed=old}}
function tutorialPresentation(){const s=profile?.nativeTutorial;if(!tutorialActive())return;page=s.step>=5&&s.step<39?'game':'home';tab='decks';deckId='red';}
function featureContext(){return JSON.stringify({meta:localStorage.getItem(SS.META_KEY),reset:localStorage.getItem(SU.RESET_KEY)});}
function assertFeatureContext(raw){const c=JSON.parse(raw);if(!c||Object.keys(c).sort().join(',')!=='meta,reset'||typeof c.meta!=='string'||c.reset!==null&&typeof c.reset!=='string'||localStorage.getItem(SS.META_KEY)!==c.meta||localStorage.getItem(SU.RESET_KEY)!==c.reset)throw Error('The complete native slot or reset context changed.');}
function validateFeatureBank(key,raw){if(CS?.validateBank)CS.validateBank(key,raw);return validateFeatureBankDetails(key,raw);}
// Only the private whole-owner host callbacks can share an immediately preceding
// schema call. Standalone feature validation still takes the full path.
function validateNativeHostBank(key,raw,schema,history){if(typeof schema!=='function'||schema!==CS?.validateBank||(raw!==null&&typeof raw!=='string'))return validateFeatureBank(key,raw);return validateFeatureBankDetails(key,raw,history);}
/* v19-19 perf: this is a pure function of (key, raw, history). The same bytes are
   validated several times per action. Memoise by exact raw string and by history
   identity; any byte or context change is a miss. */
 const FEATURE_BANK_CACHE_LIMIT=8,featureBankCache=new Map(),featureBankHistoryCache=new WeakMap();
 const featureBankIsObject=v=>v!==null&&(typeof v==='object'||typeof v==='function');
 function validateFeatureBankDetails(key,raw,history){
  if(raw===null)return true;
  const bucket=featureBankIsObject(history)?(()=>{let m=featureBankHistoryCache.get(history);if(!m){m=new Map();featureBankHistoryCache.set(history,m)}return m})():featureBankCache;
  const k=key+(featureBankIsObject(history)?'':'|'+typeof history),seen=bucket.get(k);
  if(seen&&seen.has(raw))return true;
  featureBankValidate(key,raw,history);
  if(!seen)bucket.set(k,new Map([[raw,1]]));else{if(seen.size>=FEATURE_BANK_CACHE_LIMIT)seen.delete(seen.keys().next().value);seen.set(raw,1)}
  return true;
 }
 function featureBankValidate(key,raw,history){const value=history&&nativeCompoundProof.readOwnedBank(raw,key,history)||JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Paired native bank needs attention.');if(key===PROFILE){validateCompanionProfile(value,history);const p=value.progression;if(!p||!Number.isInteger(p.level)||p.level<1||p.level>100||!Number.isFinite(p.totalXp)||p.totalXp<0||!Number.isFinite(value.runs)||value.runs<0)throw Error('Native progression bank needs attention.');}else if(key===SAVE&&!validRun(value,history,history?raw:undefined))throw Error('Paired native RUN needs attention.');return true;}
 function nativeRecoveryExport(){try{
 // Every key the origin holds, plus the known names even when absent: a backup
 // that lists only a fixed set misses real data (it missed five keys on 12-12).
 const known=[...(NFT?.KEYS||[PROFILE,SAVE,SETTINGS]),...(NFT?.AUX_KEYS||['danis-table.daily-streak.v1','danis-table.daily-tasks.v1']),...(NFT?.BUILD_KEYS||[]),NFT.RANK_KEY,SS.META_KEY,SS.JOURNAL_KEY,pairedFrameKey,pairedMarkerKey],keys=[];
 try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(typeof k==='string'&&!keys.includes(k))keys.push(k)}}catch(_){/* an unreadable area falls back to the known names */}
 for(const k of known)if(!keys.includes(k))keys.push(k);
 const pack={version:1,kind:'native-paired-save-recovery-evidence',createdAt:Date.now(),keys:Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),diagnostics:{gamesProfileWrite:__boGPDiagD1.snapshot(),keyCount:keys.length}},blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Balatro-Native-Recovery-Evidence.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}catch(error){toast('Recovery evidence could not be read: '+error.message);}}
function pauseNativeFeature(error){
 if(storageGuard.isSoft(error)){storageGuard.sheet(error);return}
 tutorialView?.destroy();tutorialView=null;nativeStoryView?.destroy();nativeStoryView=null;saveReadBlocked=true;storageOK=false;
 // The host can report the same uncertain error again after releasing the
 // locks. Keep the player message scoped to that exact Passive Money failure.
 if(nativeGSMoneyPhase&&nativeGSMoneyPhase.scope===nativeRewardLockScope&&error instanceof Error)passiveMoneyNativePauses.add(error);
 slotFailure(passiveMoneyNativePauses.has(error)?Error(passiveMoneyUnconfirmedText()):error);
}
function validateFeatureImage(image){const p=image[PROFILE]===null?null:JSON.parse(image[PROFILE]),r=image[SAVE]===null?null:JSON.parse(image[SAVE]);if(p===null){E.validateBankrollPair(null,r);if(r?._potionProfile?.progression?.xpDiscountSavings&&typeof r._potionProfile.progression.xpDiscountSavings==='object')throw Error('A typed Player mirror requires its whole PROFILE; use supported whole-profile restore.');return true;}return CS.validateMirrors(p,r)}
function validateNativeHostImage(image,schema,profileRaw,runRaw){
 if(typeof schema==='function'&&schema===CS?.validateMirrors&&typeof profileRaw==='string'&&(runRaw===null||typeof runRaw==='string')&&image[PROFILE]===profileRaw&&image[SAVE]===runRaw)return true;
 return validateFeatureImage(image);
}
const bankrollPayment=window.BOBankrollMaterialsStore;
 let buildLockHeld=false;
 function assertBuildLock(){if(!buildLockHeld)throw Error('The original materials lock was not granted.');}
 function withBuildLock(fn){
  if(!bankrollPayment||!navigator.locks?.request)throw Error('Safe material payments require the existing Web Locks.');
  return navigator.locks.request(bankrollPayment.KEY,{mode:'exclusive',ifAvailable:true},lock=>{
   if(!lock||buildLockHeld)throw Error('Materials are busy. Nothing was changed.');
   buildLockHeld=true;try{return fn();}finally{buildLockHeld=false;}
  });
 }
 function recoverBankrollAware(tx){const raw=localStorage.getItem(NFT.JOURNAL_KEY),j=raw===null?null:JSON.parse(raw);return j?.version===3||j?.version===5&&j.kind==='build'?withBuildLock(()=>tx.recover()):tx.recover();}
 function nativeFeatureTransaction(){if(!NFT)throw Error('The paired native save module is unavailable.');return NFT.create({storage:localStorage,assertOwner(){if(!nativeFeaturePermit)throw Error('Native feature permit is missing.');nativeFeaturePermit.assert();},assertContext:assertFeatureContext,validateBank:validateFeatureBank,validateImage:validateFeatureImage,validateAuxTransition:request=>CS.validateAuxTransition(request),validateBuildTransition:bankrollPayment?.validateBuildTransition,assertBuildLock,validateRankTransition:CS.rankCoins.validateTransition,validateRankBank:CS.rankCoins.registry,readRankContext:featureContext,token:()=>newRunId().replace(/[^a-zA-Z0-9_-]/g,'_'),onPause:pauseNativeFeature});}
  async function recoverNativeFeature(){try{if(!pairedSavePending())return;if(NFT?.MARKER_KEY!==pairedMarkerKey)throw Error('The complete native recovery module is unavailable. All pending save images were retained.');await slotLocks(async()=>{nativeFeaturePermit={assert(){writerGuard.assert();slotStore.assertCurrent();if(!conductAllowed())throw Error('Playing is paused.');if(localStorage.getItem(SS.CLOUD_JOURNAL_KEY)!==null||localStorage.getItem('danis-table.manual-recovery.journal.v1')!==null)throw Error('Overlapping save recovery evidence was retained.');}};try{const settled=await recoverBankrollAware(nativeFeatureTransaction());storageGuard.record(settled);}finally{nativeFeaturePermit=null;}});}catch(error){if(storageGuard.isSoft(error)){saveReadBlocked=true;storageOK=false;storageGuard.sheet(error);return}pauseNativeFeature(error);throw error;}}
function rememberFreshTutorialGeneration(){nativeSettingsWitness=localStorage.getItem(SETTINGS);const m=slotStore.read(),s=m.slots[m.active-1];if(s.profileSeen===false&&s.archive===null&&SS.KEYS.filter(k=>k!==SS.RESET_KEY).every(k=>localStorage.getItem(k)===null)&&!NR?.isResetGeneration(localStorage,m.active,s.generation))tutorialFreshProof=Object.freeze({fresh:true,slot:m.active,generation:s.generation});}
async function commitNativeFeature(make,story=false){
 if(nativeFeatureBusy)throw Error('A native save command is already being confirmed.');nativeFeatureBusy=true;let result;
 try{await slotLocks(()=>withNativeStoryCandidate(story,()=>{
  assertEconomyWritable();slotIdle();writerGuard.assert();slotStore.assertCurrent();
  if(animating||document.hidden||customImageBusy||cloudPending||passivePolling||movingPanels?.status().editing)throw Error('Finish the current action before continuing the guide.');
  const before=Object.fromEntries(NFT.KEYS.map(k=>[k,localStorage.getItem(k)]));
  if(before[PROFILE]!==(lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw)||before[SAVE]!==(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw)||nativeSettingsWitness===undefined||before[SETTINGS]!==nativeSettingsWitness)throw Error('The owned whole profile, RUN or Settings changed. No guide action was written.');
  const meta=slotStore.read();if(meta.slots[meta.active-1].profileSeen!==true)throw Error('The native initial profile write has not been confirmed.');
  const context=featureContext(),seen={profile,run,prefs,owner:writerGuard,serial:cloudSerial,p:JSON.stringify(profile),r:JSON.stringify(run),s:JSON.stringify(prefs)};
  const next=make({profile,run,settings:prefs,context:tutorialContext()});
  nativeFeaturePermit={assert(){writerGuard.assert();slotStore.assertCurrent();if(!conductAllowed()||saveReadBlocked||cloudRestoring||!slotChosen||writerGuard!==seen.owner||profile!==seen.profile||run!==seen.run||prefs!==seen.prefs||cloudSerial!==seen.serial||JSON.stringify(profile)!==seen.p||JSON.stringify(run)!==seen.r||JSON.stringify(prefs)!==seen.s)throw Error('The native candidate or owner changed before confirmation.');assertFeatureContext(context);}};
  try{nativeFeaturePermit.assert();const after={[PROFILE]:JSON.stringify(next.profile),[SAVE]:next.run===null?null:JSON.stringify(next.run),[SETTINGS]:JSON.stringify(next.settings)};nativeFeatureTransaction().commit({context,before,after});nativeFeaturePermit.assert();
   // Only now may the visible models and native canonical signatures advance.
    profile=next.profile;run=CS.bindRankRewards(profile,next.run);prefs=next.settings;lastProfileWriteRaw=after[PROFILE];lastRunWriteRaw=after[SAVE];nativeSettingsWitness=after[SETTINGS];establishOwnedBankWitness(after[PROFILE],after[SAVE],profile);companionCanonicalSignature=companionSignature(profile);economyCanonicalSignature=economySignature(profile.economy);interestCanonicalSignature=interestSignature(profile);economyMayCreate=false;rememberSaveReadWitness();result=next;
  }finally{nativeFeaturePermit=null;}
 }));return result;}catch(error){if(error.reloadRequired&&!cloudRestoring)pauseNativeFeature(error);throw error;}finally{nativeFeatureBusy=false;}
}
// Settings checkpoints are not gameplay sources. They keep the same owned
 // models and exercise full paired validation/readback without entering reward scope.
const MANUAL_SAVE_REPEAT_MS=600;
let settingsSaveBinding=null,settingsSaveRequest=null;
let manualRepeatUntil=0,manualSavedAt=null,manualSaveError='';
function settingsSaveForeground(){return !viewPageAway&&!document.hidden&&document.visibilityState==='visible'&&document.hasFocus();}
function settingsSaveBlocked(){return !NFT||!CS?.validateBank||!navigator.locks?.request||!slotChosen||!storageOK||saveReadBlocked||cloudRestoring||storyEndingActive()||!writerGuard?.canWrite();}
function settingsSaveHTML(){return '<section id="settings-local-save" data-i18n-aria-label="settings.save.section" aria-label="Local save"><div class="settings-tools"><button type="button" class="btn primary small" id="manual-save" aria-describedby="manual-save-status">Save</button></div><p id="manual-save-status" class="build-note" role="status" aria-live="polite"></p></section>';}
function settingsSaveTime(node,at){const t=document.createElement('time'),date=new Date(at);t.dateTime=date.toISOString();t.textContent=date.toLocaleString();const label=document.createElement('span');label.textContent=viewText('settings.save.savedAt','Saved at');if(i18n?.bindText){label.setAttribute('data-i18n','settings.save.savedAt');i18n.bindText(label,'settings.save.savedAt',{},{kind:'keyed',element:label});}node.append(label,' ',t);}
function paintSettingsSave(){
 const b=settingsSaveBinding;if(!b?.root.isConnected)return;
 const blocked=settingsSaveBlocked(),saving=!!settingsSaveRequest;
 b.save.disabled=blocked||saving||instantSettingsBusy;
 b.manualStatus.dataset.state=saving?'saving':manualSaveError?'failed':blocked?'disabled':manualSavedAt!==null?'saved':'idle';
 if(saving)viewScalarLeaf(b.manualStatus,'settings.save.saving','Saving…');
 else if(manualSaveError)viewScalarLeaf(b.manualStatus,'settings.save.failed','Save failed: {error}',{error:manualSaveError});
 else if(blocked)viewScalarLeaf(b.manualStatus,'settings.save.unavailable','Save unavailable in this tab.');
 else if(manualSavedAt===null)viewScalarLeaf(b.manualStatus,'settings.save.local','Save this game, profile and statistics locally.');
 else{b.manualStatus.textContent='';b.manualStatus.removeAttribute('data-i18n');b.manualStatus.removeAttribute('data-i18n-params');settingsSaveTime(b.manualStatus,manualSavedAt);}
}
function bindSettingsSave(){
 const body=$('#dialog-body'),root=body?.querySelector('#settings-local-save');if(!root)return;
 settingsSaveBinding={body,root,owner:writerGuard,epoch:nativeRewardEpoch(),save:root.querySelector('#manual-save'),manualStatus:root.querySelector('#manual-save-status')};
 paintSettingsSave();settingsSaveBinding.save.addEventListener('click',activateSettingsSave);
}
function activateSettingsSave(event){
 event.stopPropagation();
 const b=settingsSaveBinding,el=event.currentTarget,overlay=$('#overlay');
 try{if(!b||el!==b.save||b.body!==$('#dialog-body')||!b.body.contains(el)||overlay?.hidden!==false||!overlay.contains(b.body)||b.owner!==writerGuard||b.epoch!==nativeRewardEpoch()||el.closest('[inert],[hidden],[aria-hidden="true"]')||event.defaultPrevented||event.button!==0||event.detail>1||event.detail===0&&cookieKey?.repeat||window.BONativePlayerXP.trustedControl(event,window)!==el)return;}catch(_){return;}
 if(!settingsSaveRequest&&performance.now()>=manualRepeatUntil)void requestSettingsSave();
}
function settingsSaveBusy(){return viewBusy()||nativeOwnedPlayInput!==null||nativeInterestCoreInputs.size>0||blackjackWriteInFlight;}
function assertSettingsSaveReady(request){
 if(settingsSaveBlocked())throw Error('The saved profile is not writable here. Open the owning tab or reload safely.');
 if(settingsSaveRequest!==request||writerGuard!==request.owner||nativeRewardEpoch()!==request.epoch)throw Error('The selected save changed. Reopen Settings and try again.');
 if(!settingsSaveForeground()||settingsSaveBusy())throw Object.assign(Error('Finish the current action in the foreground, then try again.'),{code:'settings-save-busy'});
}
function commitSettingsSave(request){
 assertSettingsSaveReady(request);slotIdle();
 const context=featureContext(),before=Object.fromEntries(NFT.KEYS.map(k=>[k,localStorage.getItem(k)]));
 const meta=slotStore.read();
 if(!ownedBankWitnessEstablished||!meta.slots[meta.active-1].profileSeen||before[PROFILE]===null||nativeSettingsWitness===undefined||before[SETTINGS]!==nativeSettingsWitness)throw Error('A confirmed local profile and Settings bank are required. Reload safely.');
 assertOwnedBankRaw();validateNativeRewardLiveImage({profile,run},before);
 const aux=NFT.AUX_KEYS.map(k=>[k,localStorage.getItem(k)]);for(const [key,raw] of aux)CS.validateBank(key,raw);
 const seen={profile,run,prefs,clock:statsClock,visible:statsVisible,visibleSeconds:profile.advancedStats?.visibleSeconds,p:JSON.stringify(profile),r:JSON.stringify(run),s:JSON.stringify(prefs)};
  const after={...before},at=performance.now();let seconds=seen.visibleSeconds;
  if(profile.advancedStats&&statsVisible)seconds=(seconds||0)+Math.max(0,at-statsClock)/1000;
  after[PROFILE]=seconds===seen.visibleSeconds?seen.p:JSON.stringify({...profile,advancedStats:{...profile.advancedStats,visibleSeconds:seconds}});
   const wall=Date.now(),goldPlan=saveGoldPlan(wall),purse=projectGold(goldPlan);
   const boundary=captureNativePassiveMoney({at:wall},run);
   const money=boundary&&!boundary.speed&&run._uiStats?.moneyEarned===run.stats.moneyEarned?elapsedPassiveMoney(boundary,run):null;
   if(money){
    const savedProfile=JSON.parse(after[PROFILE]);savedProfile.money+=money.stats.moneyEarned-run.stats.moneyEarned;after[PROFILE]=JSON.stringify(savedProfile);
   }
   const savedRun=money?{...run,money:money.money,stats:{...run.stats,moneyEarned:money.stats.moneyEarned},_uiStats:{...run._uiStats,moneyEarned:money.stats.moneyEarned},passiveMoney:money.passiveMoney}:purse?{...run}:null;
   if(money&&boundary.cutoff!==null)delete savedRun._uiPassiveMoneyRetiredAt;
   if(purse)savedRun.gold=purse;
   after[SAVE]=savedRun?JSON.stringify(savedRun):seen.r;
 const continueCI=after[PROFILE]!==before[PROFILE]||after[SAVE]!==before[SAVE]?nativeCIObserved?.checkpoint():null;
 const continueFaucet=after[PROFILE]!==before[PROFILE]||after[SAVE]!==before[SAVE]?nativeGSState?.faucet.checkpoint():null;
 function fence(){
  request.owner.assert();slotStore.assertCurrent();assertFeatureContext(context);
  if(!settingsSaveForeground()||saveReadBlocked||!storageOK||!conductAllowed()||cloudRestoring||!slotChosen||settingsSaveRequest!==request||writerGuard!==request.owner||profile!==seen.profile||run!==seen.run||prefs!==seen.prefs||statsClock!==seen.clock||statsVisible!==seen.visible||aux.some(([key,raw])=>localStorage.getItem(key)!==raw))throw Error('The local save owner, live models or daily banks changed.');
 }
 function exactLive(){if(JSON.stringify(profile)!==seen.p||JSON.stringify(run)!==seen.r||JSON.stringify(prefs)!==seen.s)throw Error('The live save candidate changed before publication.');}
 // The final admission, full transaction and local publication are one
 // synchronous turn under the original no-wait locks; no action may interleave.
  assertSettingsSaveReady(request);exactLive();nativeFeaturePermit={assert:fence};
  let committed=false;
  try{
   const result=nativeFeatureTransaction().commitCompact({context,before,after});committed=result.committed===true;
  if(!committed)throw Error('The local checkpoint was not confirmed.');fence();exactLive();
   if(profile.advancedStats&&seconds!==seen.visibleSeconds)profile.advancedStats.visibleSeconds=seconds;statsClock=at;
  if(NFT.KEYS.some(k=>after[k]!==before[k]))nativeCIRevoke();
  lastProfileWriteRaw=after[PROFILE];lastRunWriteRaw=after[SAVE];nativeSettingsWitness=after[SETTINGS];
   if(goldPlan){run.gold=JSON.parse(after[SAVE]).gold;finishGoldPlan(goldPlan);}
   if(money){profile.money+=money.stats.moneyEarned-run.stats.moneyEarned;copyPassiveMoneyFields(run,money);run._uiStats.moneyEarned=money.stats.moneyEarned;if(boundary.cutoff!==null)delete run._uiPassiveMoneyRetiredAt;}
   // Rebind admitted foreground work only after exact paired confirmation. No
   // CI/XP earnings, new receipts, queue drain, identity swap or timer restart.
  continueCI?.();continueFaucet?.();return Date.now();
 }catch(error){
  if(committed){const failure=Object.assign(Error('Save publication could not be confirmed. Reload safely before retrying. '+error.message),{reloadRequired:true});pauseNativeFeature(failure);throw failure;}
  throw error;
 }finally{nativeFeaturePermit=null;}
}
async function requestSettingsSave(){
 if(settingsSaveRequest)return;
 const request={owner:writerGuard,epoch:nativeRewardEpoch()};settingsSaveRequest=request;
 try{
  assertSettingsSaveReady(request);paintSettingsSave();
  manualSavedAt=await slotLocks(()=>commitSettingsSave(request),false,false,()=>Object.assign(Error('Another save is finishing. Try again when it is done.'),{code:'settings-save-busy'}));
  manualSaveError='';
 }catch(error){manualSaveError=error.message;}
 finally{if(settingsSaveRequest===request){manualRepeatUntil=performance.now()+MANUAL_SAVE_REPEAT_MS;settingsSaveRequest=null;paintSettingsSave();}}
}
// An explicit Settings change, not a save timer or a performance grant.
let instantSettingsBusy=false;
function instantActionsEnabled(){return prefs.instantActions===true;}
function instantActionsHTML(){const on=instantActionsEnabled();return '<section id="settings-instant-actions" data-i18n-aria-label="settings.instant.section" aria-label="Action performance"><button type="button" class="btn ghost small" id="instant-actions" aria-describedby="instant-actions-description instant-actions-status" aria-pressed="'+on+'"'+(settingsSaveBlocked()?' disabled':'')+' data-i18n="'+(on?'settings.instant.on':'settings.instant.off')+'">Instant actions: '+(on?'ON':'OFF')+'</button><p class="build-note" id="instant-actions-description" data-i18n="settings.instant.description">OFF: each move saves before its result appears. ON: Play, Discard, Cash Out, packs and Play Blind show one read-only preview before confirming the same save. Closing the tab before confirmation may lose that one move. Separate Button XP or earlier payments may already be saved. No preview rewards are banked.</p><p class="build-note" id="instant-actions-status" role="status" aria-live="polite"></p></section>';}
function bindInstantActions(){
 const body=$('#dialog-body'),el=body?.querySelector('#instant-actions'),status=body?.querySelector('#instant-actions-status');if(!el||!status||el.disabled)return;
 const owner=writerGuard,epoch=nativeRewardEpoch(),assertControl=()=>{
  if(settingsSaveBlocked()||settingsSaveRequest||!settingsSaveForeground()||settingsSaveBusy()||writerGuard!==owner||nativeRewardEpoch()!==epoch||$('#overlay')?.hidden!==false||body!==$('#dialog-body')||body.querySelector('#instant-actions')!==el||!el.isConnected||el.closest('[inert],[hidden],[aria-hidden="true"]'))throw Error('Open the current Settings in the owning tab after the current action finishes.');
 };
 el.addEventListener('click',async event=>{
  event.stopPropagation();
  if(instantSettingsBusy||el.disabled||!event.isTrusted||event.defaultPrevented||event.button!==0||event.detail>1||event.detail===0&&cookieKey?.repeat||window.BONativePlayerXP.trustedControl(event,window)!==el)return;
  const next=!instantActionsEnabled();let attempted=false,prior;
  instantSettingsBusy=true;el.disabled=true;paintSettingsSave();viewScalarLeaf(status,'settings.instant.checking','Checking the current save…');invalidateNativePair();nativeCIRevoke();
  try{
   await slotLocks(()=>{
    assertControl();slotIdle();const context=featureContext(),before=Object.fromEntries(NFT.KEYS.map(k=>[k,localStorage.getItem(k)])),aux=NFT.AUX_KEYS.map(k=>[k,localStorage.getItem(k)]),p=profile,r=run,settings=prefs;
    prior=before[SETTINGS];if(prior!==nativeSettingsWitness||before[PROFILE]===null||!ownedBankWitnessEstablished)throw Error('A confirmed current save is required.');
    assertOwnedBankRaw();validateNativeRewardLiveImage({profile,run},before);
    for(const [k,v]of [...Object.entries(before),...aux])CS.validateBank(k,v);CS.validateMirrors(JSON.parse(before[PROFILE]),JSON.parse(before[SAVE]));
    const after=JSON.stringify({...JSON.parse(prior||'{}'),instantActions:next});CS.validateBank(SETTINGS,after);
     const journalKeys=[CS.JOURNAL_KEY,SS.JOURNAL_KEY,pairedFrameKey,pairedMarkerKey,'danis-table.manual-recovery.journal.v1'];
    const fence=raw=>{assertControl();owner.assert();slotStore.assertCurrent();assertFeatureContext(context);assertOwnedBankRaw();if(profile!==p||run!==r||prefs!==settings||localStorage.getItem(SETTINGS)!==raw||aux.some(([k,v])=>localStorage.getItem(k)!==v)||journalKeys.some(k=>localStorage.getItem(k)!==null))throw Error('The saved banks or current Settings changed.');};
    fence(prior);attempted=true;localStorage.setItem(SETTINGS,after);window.BOStorageGeneration?.bump();fence(after);
    nativeSettingsWitness=after;prefs={...prefs,instantActions:next};nativeCIRevoke();if(viewSettingsBinding?.body===body)viewSettingsBinding.raw=after;
   },false,false,()=>Error('Another save is finishing. No setting was changed.'));
   el.setAttribute('aria-pressed',String(next));viewScalarLeaf(el,next?'settings.instant.on':'settings.instant.off',next?'Instant actions: ON':'Instant actions: OFF');viewScalarLeaf(status,'settings.instant.saved','Setting saved.');
  }catch(error){
   let uncertain=attempted;try{if(attempted&&localStorage.getItem(SETTINGS)===prior)uncertain=false;}catch(_){}
   if(uncertain)pauseNativeFeature(Error('The Settings result is uncertain. Reload safely without clearing data.'));
   status.textContent=error.message;
  }finally{instantSettingsBusy=false;el.disabled=settingsSaveBlocked();paintSettingsSave();}
 });
}
function tutorialStateView(){if(cloudRestoring||saveReadBlocked||!tutorialActive())return null;const s=profile.nativeTutorial,valid=TN.authorized(profile,run,tutorialContext()),score=run?.lastResult;return {state:s,step:TN.STEPS[s.step],valid,busy:nativeFeatureBusy,selected:selected.slice(),targets:valid&&!s.paused?TN.targets(profile,run,tutorialContext()):[],money:run?.money??4,xp:profile.progression.totalXp,level:playerLevel(),score,reason:tutorialReason};}
async function tutorialCommand(kind,expectedSeq){
 if(kind==='return'){tutorialPresentation();render();return;}if(kind==='export'){exportProgress();return;}if(kind==='slots'){openSaveSlots();return;}
 try{if(kind!=='begin'&&!tutorialActive())throw Error('This save has no active guide.');if(!$('#overlay').hidden&&!['pause','exit'].includes(kind))throw Error('Close the current native description or dialog before continuing.');tutorialReason='';
  const result=await commitNativeFeature(pair=>kind==='begin'?TN.begin({...pair,proof:tutorialFreshProof,id:newRunId()}):TN.reduce({...pair,now:Date.now(),newRunId:newRunId(),xpConfig:playerXpConfig(),selected:selected.slice()},{kind,expectedSeq}));
  if(!result)return;tutorialFreshProof=null;selected=[];if(tutorialActive())tutorialPresentation();else if(result.profile.nativeTutorial?.status==='completed')page='game';render();
  if(kind==='inspect-droll')inspectJoker(0,'shop');if(result.effect) soundEffect(result.effect);refreshProgressPresentation();
 }catch(error){if(!cloudRestoring){tutorialReason=error.message||'The guide action was not confirmed.';toast(tutorialReason);tutorialView?.paint();}}
}
function tutorialToggleCard(id){if(!tutorialActive())return false;const s=profile.nativeTutorial;id=String(id);if(nativeFeatureBusy||s.paused||!TN.authorized(profile,run,tutorialContext())){toast('Resume the current saved guide before selecting cards.');return true;}if(!TN.targets(profile,run,tutorialContext()).includes(id)){toast('Use only the highlighted cards for this lesson step.');return true;}if(selected.includes(id)){toast('Keep the highlighted lesson cards selected.');return true;}if(selected.length>=5)return true;selected.push(id);window.BOAudio?.sfx('select',{pitch:Math.max(0,selected.length-1),intensity:.65});render();return true;}
function interceptTutorialClick(event){
 if(!tutorialActive())return false;const el=event.target.closest('button');if(!el||el.disabled)return false;if(el.closest('#native-tutorial'))return true;
 const action=el.dataset.action,s=profile.nativeTutorial;
 const safe=['close-modal','settings','help','export','download-progress','download-import-backup','import-progress','confirm-import-progress','cancel-import-progress','save-slots','slot-switch','slot-delete','slot-confirm-delete','slot-rename','slot-confirm-rename','slot-cancel-rename','cloud-account','ipad-help','show-stats','view-deck','score-log'];
 if(safe.includes(action)||el.id==='home'||el.id==='audio-toggle'||el.id==='help'||el.id==='settings'||el.id==='close-dialog'||el.closest('#cloud-overlay')||el.closest('#save-slot-manager'))return false;
 if(el.dataset.card!==undefined&&el.dataset.context==='hand'){tutorialToggleCard(el.dataset.card);return true;}
 if(el.dataset.card!==undefined&&el.dataset.context==='deck')return false;
 if(el.dataset.joker!==undefined){if(s.step===17&&el.dataset.context==='shop'&&el.dataset.joker==='0')void tutorialCommand('inspect-droll',s.seq);else if(['owned','shop'].includes(el.dataset.context))return false;return true;}
 if(action==='confirm-white-stake'){if(event.isTrusted&&s.step===3&&!s.paused&&!nativeFeatureBusy&&el.dataset.tutorialId===s.id&&el.dataset.tutorialGeneration===s.generation&&el.dataset.tutorialSeq===String(s.seq)&&$('#stake-select')?.value==='white')void tutorialCommand('select-white',s.seq);else if(event.isTrusted)toast('Confirm White Stake using the current highlighted guide controls.');return true;}
 let kind=null;if(s.step===2&&el.dataset.deck==='red')kind='select-red';else if(action==='new-run'&&[4,39].includes(s.step))kind='new-run';else if(action==='start-blind'&&[5,12,21].includes(s.step))kind='start-blind';else if(action==='play'&&[6,14,26].includes(s.step))kind='play';else if(action==='discard'&&[13,23,24,25].includes(s.step))kind='discard';else if(action==='cashout'&&[8,16,28].includes(s.step))kind='cashout';else if(action==='leave-shop'&&[11,20].includes(s.step))kind='leave-shop';else if(action==='buy'&&s.step===18&&el.dataset.index==='0')kind='buy-droll';
 if(kind)void tutorialCommand(kind,s.seq);else if(action||el.dataset.deck||el.dataset.tab)toast('Follow the highlighted step, pause, or exit the guide to use ordinary controls.');else return false;return true;
}
async function initializeNativeTutorial(){if(!TN||!window.BONativeTutorialUI)/*R3:I:OPEN_A1996_SKIP*/{;__boR4App("A1996_SKIP");/*R3:E:OPEN_A1996_SKIP*/return;/*R3:I:CLOSE_A1996_SKIP*/}/*R3:E:CLOSE_A1996_SKIP*/tutorialView=window.BONativeTutorialUI.create({get:tutorialStateView,command:tutorialCommand});if(tutorialFreshProof&&!Object.prototype.hasOwnProperty.call(profile,'nativeTutorial')&&writerGuard?.canWrite())await tutorialCommand('begin');else tutorialPresentation();}
// Optional fiction owns no game authority. All episode changes use the same
// detached PROFILE/RUN/settings transaction as the saved native guide.
function nativeStoryNow(){const mono=performance.now(),wall=Math.max(nativeStoryHighWater,profile?.nativeQuietStory?.highWater||0,Date.now()),elapsed=nativeStoryMonotonicStart===null?0:Math.max(0,Math.floor(mono-nativeStoryMonotonicStart));if(nativeStoryMonotonicStart===null||wall>nativeStoryMonotonicBase+elapsed){nativeStoryMonotonicBase=wall;nativeStoryMonotonicStart=mono;}return nativeStoryHighWater=Math.max(wall,nativeStoryMonotonicBase+Math.max(0,Math.floor(mono-nativeStoryMonotonicStart)))}
function nativeAtDeck(){return page==='home'&&tab==='decks'&&!!document.querySelector('#app .deck-grid')}
function nativeStoryStateView(){if(cloudRestoring||saveReadBlocked||!storyEnrolled())return null;const context=tutorialContext(),state=profile.nativeQuietStory,projection=NS.projection(profile,context);if(!projection)return null;return {state,projection,atDeck:nativeAtDeck(),busy:nativeFeatureBusy||slotBusy,reason:nativeStoryReason,level:playerLevel(),xp:profile.progression.totalXp,motion:motionPreference(),petLevel:ER.progress(profile,playerLevel()).level};}
function syncNativeStoryProtection(){const active=storyEndingActive();if(active===nativeStoryProtected)return;nativeStoryProtected=active;chillActions?.resetObservation();if(active){interest?.stop();cancelMotion();}else if(window.BOApp&&!cloudRestoring&&!saveReadBlocked){interest?.start();}}
async function nativeStoryCommand(kind,expectedSeq,extra={}){
 if(kind==='export'){return {ok:exportNativeStoryProgress()}}if(kind==='backups'){openNativeStorySettings();return {ok:true}}
 try{if(!NS||!NR)throw Error('Keep all optional story and native recovery files together.');if(!storyEnrolled())throw Error('This local slot has not opted into the optional story.');if(kind==='go-deck'&&(profile.nativeQuietStory.kind!=='revenge'||profile.nativeQuietStory.didBegin||profile.nativeQuietStory.paused))throw Error('The queued story cannot navigate now.');nativeStoryReason='';
  const result=await commitNativeFeature(pair=>{if(pair.profile.nativeQuietStory.seq!==expectedSeq)throw Error('The saved episode changed. Read its current controls before continuing.');if(kind==='go-deck')return JSON.parse(JSON.stringify(pair));return NS.reduce({...pair,now:nativeStoryNow(),atDeck:nativeAtDeck()},{kind,expectedSeq});},true);
  if(!result)return {ok:false};if(kind==='go-deck'){page='home';tab='decks';selected=[];}syncNativeStoryProtection();render();nativeStoryView?.paint();return {ok:true};
 }catch(error){if(!cloudRestoring){nativeStoryReason=error.message||'The optional story command was not confirmed.';if(kind!=='observe')toast(nativeStoryReason);nativeStoryView?.paint();}return {ok:false,reason:error.message};}
}
async function nativeStoryCompanionChoice(kind){if(!storyEnrolled())return {ok:true,ordinary:true};return nativeStoryCommand(kind,profile.nativeQuietStory.seq);}
function observeNativeStory(){if(!storyEnrolled()||cloudRestoring||saveReadBlocked)return;const at=nativeStoryNow(),s=profile.nativeQuietStory;if(nativeFeatureBusy||slotBusy||document.hidden||!s.quiet||s.paused||s.didBegin)return;const age=at-s.quietSince,due=age>=28*NS.DAY?3:age>=7*NS.DAY?2:age>=NS.DAY?1:0;if(due>s.seen||s.endsAt!==null&&at>=s.endsAt||at-s.highWater>=60000)void nativeStoryCommand('observe',s.seq);}
async function initializeNativeStory(){if(!NS||!NR||!window.BONativeQuietStoryUI)/*R3:I:OPEN_A1997_SKIP*/{;__boR4App("A1997_SKIP");/*R3:E:OPEN_A1997_SKIP*/return;/*R3:I:CLOSE_A1997_SKIP*/}/*R3:E:CLOSE_A1997_SKIP*/nativeStoryView=window.BONativeQuietStoryUI.create({get:nativeStoryStateView,command:nativeStoryCommand,reset:nativeEndingReset,backups:openNativeStorySettings});syncNativeStoryProtection();observeNativeStory();clearInterval(nativeStoryTimer);nativeStoryTimer=setInterval(observeNativeStory,1000);document.addEventListener('visibilitychange',observeNativeStory);window.addEventListener('pagehide',()=>{clearInterval(nativeStoryTimer);document.removeEventListener('visibilitychange',observeNativeStory);});}
function nativeStorySettingsHTML(){return '<h3>'+viewCopy("uiC.guide.storyTitle","Optional Emerald story")+'</h3><p>'+viewCopy("uiC.guide.storySummary","Ordinary Quiet is unchanged. A separate fictional story is off unless this slot opts in at actual Level 5+. Breaks are always fine; no game rewards or penalties come from its timers.")+'</p>'+btn(viewCopy("uiC.guide.storyBackupsButton","Optional story & lasting backups"),'native-story-settings','ghost small');}
function nativeStoryConsentHTML(prefix){return `<div class="native-story-consent"><label><input type="checkbox" id="${prefix}-all-three"> ${viewCopy("uiC.guide.consentAll","I understand the terminal ending resets ALL THREE local save slots, including their levels, XP, coins, runs, daily progress, photos and settings.")}</label><label><input type="checkbox" id="${prefix}-backup"> ${viewCopy("uiC.guide.consentBackup","I require a lasting verified backup outside the erased game banks, with download and explicit recovery. I will keep browser data; storage is not guaranteed against browser/device clearing.")}</label><label><input type="checkbox" id="${prefix}-fiction"> ${viewCopy("uiC.guide.consentFiction","This is optional fictional cartoon acting, not a real relationship or a punishment for taking breaks. Pause, Show tips, Looker and cancel remain available; there are no gifts, random rolls or rewards.")}</label></div>`;}
function readNativeStoryConsent(prefix){const value={allThree:$('#'+prefix+'-all-three')?.checked===true,lastingBackup:$('#'+prefix+'-backup')?.checked===true,fictional:$('#'+prefix+'-fiction')?.checked===true};if(!Object.values(value).every(Boolean))throw Error('Read and explicitly accept all three disclosures first.');return value;}
function openNativeStorySettings(){try{if(nativeFeatureBusy||slotBusy)throw Error('Wait for the current native save confirmation.');const context=tutorialContext(),enrolled=storyEnrolled(),foreign=!!profile.nativeQuietStory&&!NS.bound(profile,context);nativeStoryConsentContext={...context};modal('Optional story · lasting recovery',`<section id="native-story-enrollment"><p>${viewCopy("uiC.guide.storyTimeline","Plain Quiet remains plain Quiet unless you enroll this local slot. At 24 hours of Quiet: 10 minutes of wording only. At 7 days: one hour of optional cartoon tears. At 28 days: a queued fictional Revenge scene, beginning only after a guarded save at the actual Choose Your Deck screen. Offline real time counts; changing the clock backwards cannot rewind saved time. Only the highest unseen milestone is shown.")}</p><p><strong>${viewCopy("uiC.guide.storyNoTimer","No timer erases anything.")}</strong> ${viewCopy("uiC.guide.storyProjectionSafety","The staged disappearing UI is only a projection. The terminal action needs renewed typed ALL THREE consent and a verified lasting backup BEFORE any canonical erase. Accounts, remote saves and local conduct restrictions are not erased. Taking any break is fine.")}</p>${enrolled?'<p>'+viewCopy("uiC.guide.storyEnrolled","This slot is enrolled. Show tips / Looker / unquiet cancels the current episode; disabling also opts this slot out.")+'</p>'+btn(viewCopy("uiC.guide.storyDisable","Disable optional story (keep all progress)"),'native-story-disable','ghost'):playerLevel()<5?'<p>'+viewCopy("uiC.guide.storyUnlock","Enrollment unlocks at actual player Level 5. Recovery downloads below remain available.")+'</p>':(foreign?'<p>'+viewCopy("uiC.guide.storyForeign","An imported story record is not bound here and has no authority. Enrollment replaces only that optional record, never your earned progress.")+'</p>':'')+nativeStoryConsentHTML('native-story')+btn(viewCopy("uiC.guide.storyEnroll","Enroll only this slot"),'native-story-enroll','primary',true)}<p id="native-story-settings-reason" role="status"></p><div id="native-ending-backups"></div></section>`,viewTitle("uiC.guide.storyRecoveryTitle","Optional story · lasting recovery"));appendNativeEndingBackups($('#native-ending-backups'));for(const input of document.querySelectorAll('#native-story-enrollment input[type="checkbox"]'))input.addEventListener('change',()=>{const b=$('[data-action="native-story-enroll"]');if(b)b.disabled=!['all-three','backup','fiction'].every(k=>$('#native-story-'+k)?.checked)});}catch(error){toast(error.message);}}
async function enrollNativeStory(){try{const consent=readNativeStoryConsent('native-story'),current=tutorialContext();if(!nativeStoryConsentContext||JSON.stringify(current)!==JSON.stringify(nativeStoryConsentContext))throw Error('This enrollment belongs to a different selected slot. Reopen its disclosures.');await commitNativeFeature(pair=>{let input=pair;if(pair.profile.nativeQuietStory&&!NS.bound(pair.profile,pair.context)){input=JSON.parse(JSON.stringify(pair));delete input.profile.nativeQuietStory;}return NS.begin({...input,id:newRunId(),now:nativeStoryNow()},consent);},true);closeModal();render();nativeStoryView?.paint();toast('Optional fictional story enabled only for this slot. Plain Quiet is still your choice.');}catch(error){if(!cloudRestoring){const reason=$('#native-story-settings-reason');if(reason)reason.textContent=error.message;else toast(error.message);}}}
function exportNativeStoryProgress(){try{return withNativeStoryCandidate(true,()=>{assertProgressTransferReady();const context=featureContext(),before=NR.snapshot(localStorage),slot=slotStore.read().active,snapshot=validateProgressTransfer(CS.capture(localStorage));NR.assertImage(localStorage,before,{});assertFeatureContext(context);assertEconomyWritable();requestProgressDownload(snapshot,'danis-table-slot-'+slot+'-saved-story-progress.json');return true;});}catch(error){toast(error.message||'The last confirmed native progress could not be read.');return false;}}
function downloadNativeEndingBackup(key){try{const item=NR.scan(localStorage).find(x=>x.key===key);if(!item?.valid)throw Error('This retained pack is not a validated allowlisted backup; it was not exported or changed.');const blob=new Blob([item.raw],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Balatro-Three-Save-Backup-'+item.pack.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}catch(error){toast(error.message);}}
function appendNativeEndingBackups(target,{paused=false}={}){if(!target||!NR)return;const heading=document.createElement('h3');viewLeaf(heading,"uiC.backup.heading","Lasting three-save backups");target.append(heading);try{const items=NR.scan(localStorage);if(!items.length){const p=document.createElement('p');viewLeaf(p,"uiC.backup.none","No ending backup has been created. No timer creates a reset.");target.append(p);}for(const item of items){const row=document.createElement('section'),p=document.createElement('p');row.className='native-ending-backup';if(item.valid){const original=item.pack.reason==='emerald-revenge',stamp=new Date(item.pack.createdAt).toLocaleString();viewLeaf(p,original?'uiC.backup.original':'uiC.backup.safety',original?"Original pre-ending saves · {stamp}":"Pre-restore safety saves · {stamp}",{stamp},(original?'Original pre-ending saves':'Pre-restore safety saves')+' · '+stamp);}else viewLeaf(p,"uiC.backup.invalid","Retained invalid pack: {reason}",{reason:String(item.reason)},'Retained invalid pack: '+item.reason);row.append(p);if(item.valid){const download=document.createElement('button');download.className='btn ghost small';download.type='button';download.dataset.endingBackupExport=item.key;viewLeaf(download,"uiC.backup.download","Download verified three-save backup");download.addEventListener('click',()=>downloadNativeEndingBackup(item.key));row.append(download);if(!paused&&item.pack.reason==='emerald-revenge'){const restore=document.createElement('button');restore.className='btn ghost small';restore.type='button';restore.dataset.endingBackupRestore=item.key;viewLeaf(restore,"uiC.backup.review","Review restoring all three saves");restore.addEventListener('click',()=>openNativeEndingRestore(item));row.append(restore);}}target.append(row);}const note=document.createElement('p');viewLeaf(note,"uiC.backup.note","Backups are never overwritten by this feature. The local seal detects consistency errors; it is not encryption or authentication. Keep a downloaded copy. Recovery is unavailable if the browser/device clears all storage.");target.append(note);}catch(error){const p=document.createElement('p');viewLeaf(p,"uiC.backup.paused","Backup reading is paused: {reason}. No backup was changed.",{reason:String(error.message)},'Backup reading is paused: '+error.message+'. No backup was changed.');target.append(p);}}
function appendNativeRecoveryTools(root){const section=document.createElement('section'),note=document.createElement('p'),button=document.createElement('button');section.className='native-recovery-tools';viewLeaf(note,"uiC.recovery.note","Do not retry the action or clear data. Reload checks retained journals before models load. Read-only evidence export does not repair or change any bank.");button.type='button';button.className='btn';viewLeaf(button,"uiC.recovery.export","Export recovery evidence");button.addEventListener('click',nativeRecoveryExport);section.append(note,button);appendNativeEndingBackups(section,{paused:true});root.append(section);}
async function endingSourceLocks(keys,fn){const wanted=[...new Set(keys)].sort(),locks=navigator.locks;if(!locks?.request)throw Error('Safe ending recovery requires browser Web Locks.');if(nativeEndingHeldLocks!==null)throw Error('Another native ending lock scope is active.');const take=i=>{writerGuard.assert();if(i===wanted.length){nativeEndingHeldLocks=new Set(wanted);try{return fn()}finally{nativeEndingHeldLocks=null}}return locks.request(wanted[i],{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)throw Error('Close every referenced Original Game page before resetting or restoring all three slots. No ending save was changed.');return take(i+1)})};return take(0);}
function assertNativeEndingLocks(keys){if(nativeEndingHeldLocks===null||keys.some(key=>!nativeEndingHeldLocks.has(key)))throw Error('The complete sorted source-game journal locks are not held.');}
let nativeEndingRestoreContext=null;
function openNativeEndingRestore(item){try{if(!item?.valid||item.pack.reason!=='emerald-revenge')throw Error('Choose a verified original ending backup.');if(nativeFeatureBusy||slotBusy)throw Error('Wait for the current save confirmation.');NR.restoreTarget(NR.snapshot(localStorage),item.pack,nativeStoryNow());nativeEndingRestoreContext={key:item.key,raw:item.raw,context:featureContext()};modal('Restore ALL THREE saves?',`<section class="native-ending-restore"><p>${viewCopy("uiC.restore.summary","This replaces ALL THREE current local saves with the verified pre-ending saves, and captures the complete newer saves in a DIFFERENT lasting backup first. The original backup is never overwritten. The restored optional story is disabled so the ending cannot replay. Restore is refused after any of the three target generations has been independently replaced.")}</p>${nativeStoryConsentHTML('native-ending-restore')}<label for="native-ending-restore-text">${viewCopy("uiC.restore.typed","Type RESTORE ALL 3 exactly")}</label><input id="native-ending-restore-text" autocomplete="off" spellcheck="false"><div class="sheet-actions">${btn(viewCopy("uiC.restore.confirm","Restore all three from backup"),'native-ending-restore-confirm','danger')}${btn(viewCopy("uiC.restore.keep","Keep current saves"),'close-modal','ghost')}</div><p id="native-story-settings-reason" role="status"></p></section>`,viewTitle("uiC.restore.title","Restore ALL THREE saves?"));}catch(error){toast(error.message);}}
async function confirmNativeEndingRestore(){try{const c=nativeEndingRestoreContext;if(!c||$('#native-ending-restore-text')?.value!=='RESTORE ALL 3')throw Error('Type RESTORE ALL 3 exactly after reading the disclosures.');const consent=readNativeStoryConsent('native-ending-restore');if(featureContext()!==c.context||localStorage.getItem(c.key)!==c.raw)throw Error('The selected backup or slot context changed. Reopen recovery.');await nativeEndingExchange({consent,restore:c});}catch(error){if(!cloudRestoring){const p=$('#native-story-settings-reason');if(p)p.textContent=error.message;else toast(error.message);}}}
async function nativeEndingReset(consent,expectedSeq){const s=profile?.nativeQuietStory;if(!storyEnrolled()||s.seq!==expectedSeq||s.kind!=='revenge'||!s.didBegin||s.stage!==9||s.paused||s.level!==playerLevel())throw Error('The terminal episode changed. Read its current controls first.');return nativeEndingExchange({consent});}
async function nativeEndingExchange({consent,restore=null}){
 if(!consent||Reflect.ownKeys(consent).length!==3||!['allThree','lastingBackup','fictional'].every(k=>consent[k]===true))throw Error('Explicit informed all-three, lasting-backup and fictional consent is required.');
 if(nativeFeatureBusy||slotBusy)throw Error('A native save operation is already running.');nativeFeatureBusy=true;slotBusy=true;let quiesced=false;
 try{await slotLocks(async()=>{const expected=withNativeStoryCandidate(true,()=>{assertEconomyWritable();slotIdle();if(document.hidden||animating||customImageBusy||cloudPending)throw Error('Return to the visible idle game before confirming all three saves.');const before=NR.snapshot(localStorage);if(before.keys[PROFILE]!==(lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw)||before.keys[SAVE]!==(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw)||before.keys[SETTINGS]!==nativeSettingsWitness)throw Error('An owned whole native bank changed. No ending mutation was attempted.');NR.validateImage(before);return before;});
  const images=[expected];if(restore){if(localStorage.getItem(restore.key)!==restore.raw)throw Error('The selected source backup changed.');images.push(NR.restoreTarget(expected,JSON.parse(restore.raw),nativeStoryNow()));}const keys=NR.sourceKeys(images),seen={profile,run,prefs,owner:writerGuard,serial:cloudSerial,p:JSON.stringify(profile),r:JSON.stringify(run),s:JSON.stringify(prefs)};
  await endingSourceLocks(keys,()=>withNativeStoryCandidate(true,()=>{assertEconomyWritable();NR.assertImage(localStorage,expected,{});if(profile!==seen.profile||run!==seen.run||prefs!==seen.prefs||writerGuard!==seen.owner||cloudSerial!==seen.serial||JSON.stringify(profile)!==seen.p||JSON.stringify(run)!==seen.r||JSON.stringify(prefs)!==seen.s)throw Error('The native models changed while acquiring source-game locks. No ending mutation was attempted.');
   // Native save-slot exchange owns all canonical writes. Controllers are stopped
   // only after every definite preflight/lock succeeds; visible models stay old.
   quiesceCloudRestore();quiesced=true;nativeStoryView?.destroy();nativeStoryView=null;clearInterval(nativeStoryTimer);const frozen={profile,run,prefs,p:JSON.stringify(profile),r:JSON.stringify(run),s:JSON.stringify(prefs),owner:writerGuard,serial:cloudSerial};nativeEndingPermit={assert(){writerGuard.assert();if(!conductAllowed()||profile!==frozen.profile||run!==frozen.run||prefs!==frozen.prefs||writerGuard!==frozen.owner||cloudSerial!==frozen.serial||JSON.stringify(profile)!==frozen.p||JSON.stringify(run)!==frozen.r||JSON.stringify(prefs)!==frozen.s)throw Error('The native ending owner or complete live models changed.');}};
   try{const input={expected,consent,createdAt:nativeStoryNow()};if(restore)slotStore.restoreEndingBackup({...input,key:restore.key});else slotStore.resetAll(input);rememberSlotResume();window.location.reload();}finally{nativeEndingPermit=null;}
  }));
 });return {ok:true};}catch(error){if(quiesced||error.reloadRequired){pauseNativeFeature(error);}else{nativeStoryReason=error.message;toast(error.message);nativeStoryView?.paint();}return {ok:false,reason:error.message};}finally{nativeFeatureBusy=false;slotBusy=false;}
}
// Projection guards live above every ordinary native listener, including settings
// and companion buttons. Read-only recovery and explicit story controls remain live.
for(const type of ['click','change','submit'])window.addEventListener(type,event=>{if(!nativeFeatureBusy&&!storyEndingActive())return;const target=event.target,download=target.closest?.('a[download]');if(type==='click'&&download?.download&&download.href.startsWith('blob:'))return;if(target.closest?.('#native-quiet-story,#native-tutorial,.native-recovery-tools,#native-ending-backups'))return;const button=target.closest?.('button'),action=button?.dataset.action;if(type==='click'&&(['native-story-settings','native-story-disable','native-ending-restore-confirm','export','download-progress','download-import-backup','close-modal','help','show-stats','ipad-help'].includes(action)||['settings','help','close-dialog'].includes(button?.id)))return;event.preventDefault();event.stopImmediatePropagation();if(type==='click')toast('The optional ending only projects the UI. Pause, Show tips or cancel before ordinary controls.');},true);
function freshProfile(){const p={runs:0,wins:0,losses:0,hands:0,discards:0,cardsPlayed:0,cardsDiscarded:0,blinds:0,money:0,best:0,ante:0,handCounts:{},deckWins:{},deckStakeWins:{},originalDeckStakeWins:{},jokerStakeWins:{},challengeWins:{},achievements:[]};if(PG)p.progression=PG.create();if(window.BOStats)p.advancedStats=window.BOStats.create();if(PX)p.passiveXp=PX.create();if(SM)p.stockMarket=SM.create();if(PT)p.potions=PT.create();return p}
let prefs=defaultPreferences(),profile=null; // No profile models are created before slot choice.
 // These display flags never enter economy/XP configurations or Feature Power.
 const VO=window.BOViewOptions;
 const VIEW_CONTROLS=Object.freeze(VO.KEYS.concat(VO.MODES));
 const VIEW_TABS=Object.freeze({games:'arcade','pet-shop':'pets',faucet:'faucet','daily-streak':'dailyStreak',collection:'collection',achievements:'achievements',potions:'potions','stock-market':'stockMarket'});
 const VIEW_ACTIONS=Object.freeze({'open-faucet':'faucet','open-faucet-levels':'faucet','moving-mode':'movingMode','potions-open':'potions','reset-progress':'resetProgress','confirm-reset-progress':'resetProgress','boss-rush':'bossRush','confirm-boss-rush':'bossRush','help':'howToPlay','test-audio':'sound','save-text-appearance':'textAppearance','reset-text-appearance':'textAppearance','run-info':'run','view-deck':'run','score-log':'run','abandon-run':'run','confirm-abandon-run':'run','toggle-level10-deal':'tools','emerald-placement':'emeraldPanel','market-open':'stockMarket','market-guide':'stockMarket','market-quote':'stockMarket','market-retry-graph':'stockMarket','market-call':'stockMarket','market-put':'stockMarket','market-symbol':'stockMarket','market-dock':'stockMarket'});
 let settingsDealBinding=null,viewSettingsBinding=null,viewOptionInput,viewOptionState=null,viewRuntimeStamp=null,viewGraphs=null,viewPageAway=false,viewMovingReady=false,viewAudioCapture=false;
 function displayOptions(){const value=prefs.viewOptions;if(!viewOptionState||value!==viewOptionInput){viewOptionState=VO.read(prefs);viewOptionInput=value;}return viewOptionState;}
 function viewAllowed(key){const level=profile?.progression?.level??1;return !VO.unlocked(level)||VO.enabled(displayOptions(),level,key);}
 function viewMode(key){const level=profile?.progression?.level??1;return (VO.FREE.includes(key)||VO.unlocked(level))&&VO.selected(displayOptions(),level,key);}
 function motionPreference(){return prefs.motion!==false&&viewAllowed('effects');}
 function tabView(key){return Object.hasOwn(VIEW_TABS,key)?VIEW_TABS[key]:null;}
 function viewSurface(key){return key?' data-view-part="'+key+'"'+(viewAllowed(key)?'':' hidden'):'';}
 // Tools hides the table entry, not the separately mounted Settings control.
 function bindSettingsLevelDeal(){
  const body=$('#dialog-body'),control=body?.querySelector('#settings-level10-deal');
  if(control&&writerGuard)try{settingsDealBinding={body,control,owner:writerGuard,stamp:nativeRewardEpoch()};}catch(_){/* An unreadable owner cannot use the exception. */}
 }
 function currentSettingsLevelDeal(el){
  const b=settingsDealBinding,overlay=$('#overlay');
  if(!b||b.control!==el||b.body!==$('#dialog-body')||overlay?.hidden!==false||!overlay.contains(b.body)||!b.body.contains(el)||!el.isConnected||el.matches(':disabled')||el.closest('[inert],[hidden]')||!viewProtectionActive()||slotBusy||playerLevel()<10||b.owner!==writerGuard||nativeSettingsWitness===undefined)return false;
  try{return writerGuard.canWrite()&&b.stamp===nativeRewardEpoch()&&localStorage.getItem(SETTINGS)===nativeSettingsWitness;}catch(_){return false;}
 }
 function viewActionAllowed(el){const d=el.dataset,key=tabView(d.tab)||(Object.hasOwn(VIEW_ACTIONS,d.action)?VIEW_ACTIONS[d.action]:null),surface=el.closest('[data-view-part]')?.dataset.viewPart;return (!key||viewAllowed(key)||d.action==='toggle-level10-deal'&&currentSettingsLevelDeal(el))&&(!surface||!VO.KEYS.includes(surface)||viewAllowed(surface))&&(!d.customImageRemove||viewAllowed('customImages'));}
 function viewBusy(){
  if(!viewProtectionActive()||!storageOK||!writerGuard||!slotStore||slotBusy||customImageBusy||cloudBusy||cloudPending||animating||movingPanels?.viewBusy()||surveyViewActive()||expansionHost?.gameViewBusy?.()||powerBoundary||nativeFeatureBusy||nativeFeaturePermit||passivePolling||nativePassiveMoneyPolling||nativeGSFaucetBusy||nativeGSKnowledgeBusy||nativeGSMoneyDepth>0||nativeActPreludePending!==null||nativeRewardLockScope!==null||nativeCoreProjection!==null||nativePendingPresentations.size>0||faucetSkillBusy()||window.BOLevelUI?.faucetViewBusy?.()||interest?.isPending()||progressTransferContext)return true;
  const power=backgroundPower?.status(),speech=nativeSpeechActions?.status(),faucet=faucetAuthority?.status();
  // Use only in-memory pending flags, including the already published authority phase.
  return !!(cloudClient?.viewBusy()||surveys?.viewBusy()||dailyTasks?.viewBusy()||dailyStreak?.viewBusy()||power?.busy||power?.uncertain||passiveMoneyController?.viewBusy()||nativeRewardHost?.viewBusy()||window.BONativePlayerXP?.viewBusy()||speech?.paused||speech?.active||speech?.queued||faucet?.uncertain||faucet?.pendingCleanup||authorityPending());
 }
 function viewFeedbackText(message){
 const raw=String(message??'');
 const keys={
  'Use the actual Settings checkbox to change this switch.':'settings.viewOptions.feedback.actualCheckbox',
  'Leave ARCADE before changing the Arcade offers switch.':'settings.viewOptions.feedback.leaveArcade',
  'A chat payout was interrupted and is still blocking settings. Tap “Finish it” at the bottom of the screen, then try this switch again.':'settings.viewOptions.feedback.interruptedPayout',
  'Finish the current save or action first. No display setting was changed.':'settings.viewOptions.feedback.finishFirst',
  'A confirmed whole save is required before changing display settings.':'settings.viewOptions.feedback.confirmedSave',
  'The Settings save owner changed. Reopen the current sheet.':'settings.viewOptions.feedback.ownerChanged',
  'This Settings sheet belongs to an older save. Reopen Settings.':'settings.viewOptions.feedback.olderSave',
  'The owned save or Settings changed. Reload safely.':'settings.viewOptions.feedback.ownedChanged',
  'The save became unavailable while confirming Settings.':'settings.viewOptions.feedback.unavailable',
  'Display saving is uncertain. Reload safely; do not retry or clear data.':'settings.viewOptions.feedback.uncertain',
  'The Settings save fence could not be read.':'settings.viewOptions.feedback.fenceRead',
  'Settings changed. Reopen the active Settings before trying again.':'settings.viewOptions.feedback.settingsChanged',
  'Settings changed before writing. Reopen Settings.':'settings.viewOptions.feedback.settingsChangedWriting',
  'Browser storage is full. The switch was not saved.':'settings.viewOptions.feedback.storageFull',
  'Display setting could not be confirmed.':'settings.viewOptions.feedback.notConfirmed',
  'Stored Settings changed during confirmation.':'settings.viewOptions.feedback.changedDuring',
  'Display settings need attention. No saved choices were replaced.':'settings.viewOptions.feedback.attention',
  'Unsupported display switch.':'settings.viewOptions.feedback.unsupported',
  'Open the current display switches in a writable Settings sheet.':'settings.viewOptions.feedback.openWritable',
  'Settings changed. Reload safely before editing.':'settings.viewOptions.feedback.reloadEditing',
  'Display switch saved.':'settings.viewOptions.feedback.saved',
  'Switch saved. Reload safely to finish updating the display.':'settings.viewOptions.feedback.savedReload'
 };
 const key=keys[raw];
 return key?viewText(key,raw):raw;
}
function viewOptionsHTML(){const available=VIEW_CONTROLS.filter(key=>key!=='interestGraphs'||!!window.BOInterestGraphs).filter(key=>key!=='fpsCounter'||!!window.__boBrowserFPSCounter).filter(key=>key!=='arcade'||!!(expansionHost&&window.BOGameOffersUI));return VO.html(displayOptions(),playerLevel(),available,!storageOK||writerGuard?.status().writable!==true);}
 function bindViewOptions(){
  viewSettingsBinding=null;const root=$('#view-options'),body=$('#dialog-body'),sheet=$('.sheet'),overlay=$('#overlay');
  if(!root||!body?.contains(root)||!sheet?.contains(body)||overlay?.hidden!==false||!VO.unlocked(playerLevel()))return;
  try{
   const raw=localStorage.getItem(SETTINGS);if(raw!==nativeSettingsWitness)throw Error('Settings changed. Reload safely before editing.');
   const controls=new Map();for(const input of root.querySelectorAll('input[type="checkbox"][data-view-option]'))if(VIEW_CONTROLS.includes(input.dataset.viewOption))controls.set(input,input.dataset.viewOption);
   viewSettingsBinding={root,body,sheet,overlay,controls,level:playerLevel(),owner:writerGuard,stamp:nativeRewardEpoch(),raw};
  }catch(error){const feedback=root.querySelector('#view-options-feedback');if(feedback)feedback.textContent=viewFeedbackText(error.message);root.querySelectorAll('input').forEach(control=>{control.disabled=true;});}
 }
 function readViewFence(read){try{return read();}catch(error){throw Object.assign(new Error(error?.message||'The Settings save fence could not be read.'),{viewFenceUncertain:true});}}
  /* Every #view-options control writes display prefs only: the write path below
   proves profile and run bytes are unchanged. Busy-ness must not gate them. */
function displayOnlyToggle(key){return VIEW_CONTROLS.includes(key);}
function assertViewControl(binding,control,key){
  if(!binding||binding!==viewSettingsBinding||binding.owner!==writerGuard||binding.level!==playerLevel()||!VO.unlocked(binding.level)||binding.root!==$('#view-options')||binding.body!==$('#dialog-body')||binding.sheet!==$('.sheet')||binding.overlay!==$('#overlay')||binding.overlay.hidden!==false||!binding.sheet.contains(binding.body)||!binding.body.contains(binding.root)||!binding.root.contains(control)||binding.controls.get(control)!==key||control.dataset.viewOption!==key||control.ownerDocument!==document||control.isConnected!==true||control.type!=='checkbox'||control.matches(':disabled')||control.closest('[inert],[hidden]')||control.getClientRects().length===0||document.hidden||document.visibilityState!=='visible'||!document.hasFocus())throw Error('Open the current display switches in a writable Settings sheet.');
 }
 function captureViewGesture(event){
   const binding=viewSettingsBinding;if(!binding)return;
   const control=event.target,key=binding.controls.get(control);
   if(!key){if(event.isTrusted!==true&&binding.root.contains(control)&&control.closest?.('label'))event.preventDefault();return;}
   binding.gesture=null;
   try{
    if(!viewProtectionActive()||!(event instanceof window.MouseEvent)||event.isTrusted!==true||window.Event.prototype.composedPath.call(event)[0]!==control)throw Error('Refused activation.');
    Object.getOwnPropertyDescriptor(window.MouseEvent.prototype,'clientX').get.call(event);
    assertViewControl(binding,control,key);
    const ticket=Object.freeze({control,key,checked:control.checked});binding.gesture=ticket;
    setTimeout(()=>{if(binding.gesture===ticket)binding.gesture=null;},0);
   }catch(_){event.preventDefault();}
  }
 function changeViewOption(event){
  const control=event.target,binding=viewSettingsBinding,key=binding?.controls.get(control),feedback=binding?.root.querySelector('#view-options-feedback');
  if(!key)return;
  const gesture=binding.gesture;binding.gesture=null;
  let result;
  try{
   if(gesture?.control!==control||gesture.key!==key||gesture.checked!==control.checked||!(event instanceof window.Event)||event.isTrusted!==true||Object.getOwnPropertyDescriptor(window.Event.prototype,'type').get.call(event)!=='change'||window.Event.prototype.composedPath.call(event)[0]!==control||!(control instanceof window.HTMLInputElement))throw Error('Use the actual Settings checkbox to change this switch.');
   assertViewControl(binding,control,key);if(key==='arcade'&&page==='home'&&tab==='games')throw Error('Leave ARCADE before changing the Arcade offers switch.');if(viewBusy()&&!displayOnlyToggle(key)){paintAuthorityNotice();if(authorityPending())throw Error('A chat payout was interrupted and is still blocking settings. Tap “Finish it” at the bottom of the screen, then try this switch again.');throw Error('Finish the current save or action first. No display setting was changed.');}
   const context={profile,run,prefs,witness:nativeSettingsWitness,p:lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw,r:lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw,checked:control.checked};
   if(typeof context.p!=='string'||context.witness===undefined)throw Error('A confirmed whole save is required before changing display settings.');
   // Honor the same checked presentation drift as native reward admission; never write it back here.
   validateNativeRewardLiveImage(context,{[PROFILE]:context.p,[SAVE]:context.r});
   const liveProfile=JSON.stringify(profile),liveRun=JSON.stringify(run),liveSettings=JSON.stringify(prefs);
   const assert=(expected,after)=>{
    assertViewControl(binding,control,key);
    if(viewBusy()&&!displayOnlyToggle(key)||profile!==context.profile||run!==context.run||prefs!==context.prefs||control.checked!==context.checked||nativeSettingsWitness!==context.witness||binding.raw!==context.witness)throw Error('The Settings save owner changed. Reopen the current sheet.');
    // Confirm the same owner and whole bytes on both sides. Keep the existing
    // economy write guard on the write path, never in a pending witness.
    readViewFence(()=>writerGuard.assert());
    if(binding.stamp!==readViewFence(nativeRewardEpoch))throw Error('This Settings sheet belongs to an older save. Reopen Settings.');
    if(readViewFence(()=>localStorage.getItem(PROFILE)!==context.p||localStorage.getItem(SAVE)!==context.r||localStorage.getItem(SETTINGS)!==expected||localStorage.getItem(SU.RESET_KEY)!==economyResetSignature||localStorage.getItem(CS.JOURNAL_KEY)!==null||pairedSavePending())||JSON.stringify(profile)!==liveProfile||JSON.stringify(run)!==liveRun||JSON.stringify(prefs)!==liveSettings)throw Error('The owned save or Settings changed. Reload safely.');
    if(!after)assertEconomyWritable();else if(storyEndingActive()||!conductAllowed())throw Error('The save became unavailable while confirming Settings.');
   };
   result=VO.commit({expected:binding.raw,assert,read:()=>localStorage.getItem(SETTINGS),write:(_next,raw)=>{localStorage.setItem(SETTINGS,raw);return true;},apply:(next,raw)=>{nativeSettingsWitness=raw;binding.raw=raw;prefs={...prefs,viewOptions:next.viewOptions};nativeCIRevoke();}},key,context.checked);
  }catch(error){result={ok:false,uncertain:error?.viewFenceUncertain===true,reason:error.message};}
  if(!result.ok){if(feedback)feedback.textContent=viewFeedbackText(result.reason);if(result.uncertain){control.disabled=true;pauseNativeFeature(Error(viewText('settings.viewOptions.feedback.uncertain','Display saving is uncertain. Reload safely; do not retry or clear data.')));}else control.checked=VO.selected(displayOptions(),playerLevel(),key);return result;}
  if(result.changed){try{if(result.refreshRequired)throw Error(result.reason);syncDisplayViews(true,key);if(feedback)feedback.textContent=viewText('settings.viewOptions.feedback.saved','Display switch saved.');}catch(error){if(feedback)feedback.textContent=viewText('settings.viewOptions.feedback.savedReload','Switch saved. Reload safely to finish updating the display.');console.warn('Display refresh unavailable after the confirmed Settings write.',error);}}
  return result;
 }
 function viewLocale(){if(!i18n)return;const allowed=viewAllowed('languages'),observe=allowed&&viewProtectionActive(),preferred=prefs.preferredLanguage,locale=allowed&&i18n.availableLanguage(preferred)?preferred:'en-US';if(!observe)i18n.pauseObservation?.();if(i18n.getLocale()!==locale)i18n.setLocale(locale);if(observe)i18n.observe();const select=$('#preferred-language');if(select)select.value=i18n.getLocale();}
 function viewProtectionActive(){return !!profile&&slotChosen&&!viewPageAway&&!saveReadBlocked&&!cloudRestoring&&!conductPaused&&!document.hidden;}
 function syncViewAudioCapture(on){if(on===viewAudioCapture)return;viewAudioCapture=on;const method=on?'addEventListener':'removeEventListener';document[method]('pointerdown',viewAudioPointer,true);document[method]('keydown',viewAudioKey,true);}
 function suspendDisplayViews(keepBinding=false){clearBankrollWatcher();bankrollUI?.suspend();if(viewSettingsBinding)viewSettingsBinding.gesture=null;if(!keepBinding)viewSettingsBinding=null;viewRuntimeStamp=null;const graphs=viewGraphs;viewGraphs=null;for(const stop of [dismissLevelArt,()=>graphs?.destroy(),()=>window.__boBrowserFPSCounter?.setCounterEnabled(false),()=>syncViewAudioCapture(false),()=>{if(window.BOAudio?.status().abandonedCasino)window.BOAudio.configure({abandonedPaused:true});},()=>i18n?.pauseObservation(),syncMovingView,()=>market?.viewChanged(),()=>dailyStreak?.refreshView(),()=>potions?.refresh(),()=>emerald?.update()])try{stop();}catch(error){console.warn('Display cleanup unavailable while pausing.',error);}}
 function paintViewVisibility(){for(const node of document.querySelectorAll('[data-view-part]')){const key=node.dataset.viewPart;if(VO.KEYS.includes(key))node.hidden=!viewAllowed(key);}paintBankrollWatcher();renderBankroll();}
 function syncMovingView(){if(!viewMovingReady)return;movingPanels?.setEditingEnabled?.(viewProtectionActive()&&viewAllowed('movingMode'));}
 function refreshViewHome(key){
  if(page!=='home')return;const content=$('#home-content');if(!content)return;
  const ownView=tabView(tab);if(ownView&&(!key||key===ownView)){
   if(!viewAllowed(ownView)){if(!content.querySelector('[data-view-paused]')){content.innerHTML=viewPausedHTML();if(tab==='games')expansionHost?.mounted();}}
   else if(content.querySelector('[data-view-paused]')){content.innerHTML=renderHomeTab();decorateMoney(content);i18n?.apply(content);if(tab==='games')expansionHost?.mounted();}
  }
 }
 function viewOptionalHelp(label,html){return `<details class="bo-optional-help"${viewMode('lessText')?'':' open'}><summary>${esc(label)}</summary>${html}</details>`;}
 function paintCompactView(){
  const compact=viewMode('lessText'),changed=compact!==document.body.classList.contains('bo-less-text');
  document.body.classList.toggle('bo-less-text',compact);
  if(changed)for(const details of document.querySelectorAll('details.bo-optional-help'))details.open=!compact;
 }
 // Pixel mode: a saved display switch, plus the first time a run owns the kart
 // Joker. Presentation only — no run, profile or storage write happens here.
 let kartPixelate=false;
 function pixelateOn(){return viewMode('pixelate')||kartPixelate;}
 function noteKartPixelate(){
   if(kartPixelate||!run)return false;
   let owns=false;try{owns=window.BOMarioKartPolicy.pixelate([...(run.jokers||[]),...(run.jokerReserve||[])]);}catch(_){return false;}
   if(!owns)return false;
   kartPixelate=true;
   try{document.body.classList.add('bo-pixelate');toast('Pixel mode on: the whole table is now pixel art.');}catch(_){}
   return true;
 }
 function syncDisplayViews(force=false,key=null){
  const level=playerLevel(),s=displayOptions(),active=viewProtectionActive(),sig=[level,s,active,page,tab];
  const resumed=active&&viewRuntimeStamp?.[2]!==true;
   const changed=force||!viewRuntimeStamp||sig.some((value,i)=>viewRuntimeStamp[i]!==value);if(!changed)return;
  viewRuntimeStamp=sig;
  if(active&&viewAllowed('interestGraphs'))viewGraphs=window.BOInterestGraphs?.mount(window)||null;
  else if(viewGraphs){viewGraphs.destroy();viewGraphs=null;}
  window.__boBrowserFPSCounter?.setCounterEnabled(active&&viewAllowed('fpsCounter'));
  paintCompactView();document.body.classList.toggle('bo-basic-style',viewMode('basicStyle'));
  document.body.classList.toggle('bo-pixelate',pixelateOn());
  document.body.classList.toggle('reduced-motion',!motionPreference());
  paintViewVisibility();refreshViewHome(key);syncMovingView();market?.viewChanged();syncViewAudioCapture(active&&viewAllowed('sound'));if(resumed&&casinoPreludeHere())window.BOAudio?.configure(effectiveAudioPrefs());viewLocale();dailyStreak?.refreshView();
  if(force&&key==='dailyStreak')for(const slot of document.querySelectorAll('[data-streak-entry]')){slot.innerHTML=(slot.dataset.streakEntry==='home'?dailyStreak?.homeHTML():dailyStreak?.buttonHTML())||'';i18n?.apply(slot);}
   if(force&&key==='sound'){if(!viewAllowed('sound'))window.BOAudio?.cancelEffects();window.BOAudio?.configure(effectiveAudioPrefs());syncAudioButton();}
  if(force&&key==='customImages')applyPersonalImages();
  if(force&&key==='textAppearance')applyPersonalText();
  if(force&&key==='effects'){syncLevel20Polish();syncLevel34Shine();syncGamePolish61();}
  if(force&&['effects','faucet','faucetCooldown'].includes(key)){window.BOLevelUI?.refreshViews();updatePassiveButton();if(key==='effects')updatePassiveMoneyButton();}
  if(force&&key==='emeraldPanel')renderDialogEmerald();
  if(resumed||!active||force&&['emeraldPanel','automaticTips','effects'].includes(key))emerald?.update();
  if(resumed||!active||force&&key==='potions')potions?.refresh();
  if(!key||key==='yanma')yanmaCompanionUI?.refreshDisplay();
  if(!key||key==='playerLevel'||key==='xpFraction')window.BOLevelUI?.refreshDisplay();
  if(!key||key==='roundScore')paintRoundScore();
  if(force)syncHudSpace();
 }
 function viewPausedHTML(){return '<section class="panel" data-view-paused><h2>Hidden in Display settings</h2><button class="btn ghost small" data-tab="decks">Choose a deck</button></section>';}

let storageOK=true;
// Presence denies classic authorities; it never grants gameplay authority.
function hasRunMode(s){return !!s&&typeof s==='object'&&'runMode' in s}
function validRun(s,history,raw){try{if(!s||typeof E.validateRunVersion!=='function'||!E.validateRunVersion(s))return false;if(hasRunMode(s)||'colourfulDeck' in s){if(typeof CS?.validateBank!=='function')return false;CS.validateBank(SAVE,raw??JSON.stringify(s),history)}if(s?._potionProfile&&Object.prototype.hasOwnProperty.call(s._potionProfile,'expInterest'))EI.validateMirror(s._potionProfile,history);return !!(s&&!E.isLabMarked(s)&&E.validateRunEvolution(s)&&['select','play','cashout','shop','pack','won','lost','boss-rush-won'].includes(s.phase)&&Array.isArray(s.cards)&&Array.isArray(s.hand)&&Array.isArray(s.drawPile)&&Array.isArray(s.discardPile)&&Array.isArray(s.jokers)&&Array.isArray(s.consumables)&&s.stats&&s.levels&&E.validateDeckProfile(s)&&Number.isFinite(s.money)&&Number.isInteger(s.ante)&&s.ante>=0&&s.cards.length<=20000&&(!Object.prototype.hasOwnProperty.call(s,'wallet')||RW?.validate(s.wallet)===true)&&(!Object.prototype.hasOwnProperty.call(s,'frenzy')||FZ?.validate(s.frenzy)===true)&&(!Object.prototype.hasOwnProperty.call(s,'passiveMoney')||s.passiveMoney!==undefined&&PM?.validate(s.passiveMoney)===true)&&(!Object.prototype.hasOwnProperty.call(s,'_emeraldProfile')||window.BOEmeraldProgress?.validate(s._emeraldProfile)===true)&&(!Object.prototype.hasOwnProperty.call(s,'emeraldWorkshop')||window.BOEmeraldWorkshop?.validateRun(s)===true))}catch(_){return false}}
function load(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch(e){storageOK=false;return null}}
function pauseNativeRunSave(reason){saveReadBlocked=true;storageOK=false;try{writerGuard?.destroy()}catch(_){}slotFailure(new Error(reason||'RUN saving is uncertain. Do not retry the action or clear data; reload safely.'));}
function store(key,data,readPayment){if(storageGuard.noSave())return true;if(nativeInstantPreview!==null&&!nativeCoreProjection)return false;if(nativeCIProtectedKey(key)){invalidateNativePair();nativeCIRevoke();}let __boGPDiagD1_stage='admission',__boGPDiagD1_mask=0,__boGPDiagD1_gates=[null,null,null,null,null,null],__boGPDiagD1_attempt=false,__boGPDiagD1_returned=false;let legacyProfileAtRisk=false,runAttempted=false,transferWrite=null;if(!(__boGPDiagD1_mask|=1,__boGPDiagD1_gates[0]=conductAllowed())||!(__boGPDiagD1_mask|=2,__boGPDiagD1_gates[1]=slotChosen)||(__boGPDiagD1_mask|=4,__boGPDiagD1_gates[2]=saveReadBlocked)||(__boGPDiagD1_mask|=8,__boGPDiagD1_gates[3]=cloudRestoring)){__boGPDiagD1.capture(key===PROFILE,__boGPDiagD1_stage,__boGPDiagD1_gates,__boGPDiagD1_mask,__boGPDiagD1_attempt,__boGPDiagD1_returned,null,'admission-false');return false;}if((__boGPDiagD1_mask|=16,__boGPDiagD1_gates[4]=writerGuard)&&!(__boGPDiagD1_stage='writer-admission',__boGPDiagD1_mask|=32,__boGPDiagD1_gates[5]=writerGuard.canWrite())){__boGPDiagD1.capture(key===PROFILE,__boGPDiagD1_stage,__boGPDiagD1_gates,__boGPDiagD1_mask,__boGPDiagD1_attempt,__boGPDiagD1_returned,null,'owner-false');return false;}try{(__boGPDiagD1_stage='journal-clear',assertNativeJournalClear());(__boGPDiagD1_stage='slot-current',slotStore?.assertCurrent());if(key===SETTINGS)assertLegacySettingsPreserved(data);if(key===PROFILE){(__boGPDiagD1_stage='companion-validation',validateCompanionProfile(data,null,readPayment));if(EI&&!Object.prototype.hasOwnProperty.call(data||{},'expInterest'))(__boGPDiagD1_stage='interest-validation',EI.validateProfile(data));const savedProfileRaw=(__boGPDiagD1_stage='whole-profile-read',localStorage.getItem(PROFILE));(__boGPDiagD1_stage='whole-bank-admission',assertOwnedWholeSave(savedProfileRaw===null?null:JSON.parse(savedProfileRaw),data));(__boGPDiagD1_stage='whole-bank-owner',writerGuard?.assert());if(companionCanonicalSignature!==null){const savedRaw=(__boGPDiagD1_stage='companion-read',localStorage.getItem(PROFILE)),saved=(__boGPDiagD1_stage='companion-parse',savedRaw===null?null:JSON.parse(savedRaw));if((__boGPDiagD1_stage='companion-signature',foreignCompanionChange||companionSignature(saved)!==companionCanonicalSignature||!blackjackWriteInFlight&&companionSignature(data)!==companionCanonicalSignature))throw new Error('Emerald friendship changed outside its guarded table transaction. Reload before saving.')}}const raw=(__boGPDiagD1_stage='serialize',JSON.stringify(data));if(key===PROFILE){(__boGPDiagD1_stage='profile-owner',writerGuard?.assert());(__boGPDiagD1_stage='profile-slot-current',slotStore?.assertCurrent());legacyProfileAtRisk=(__boGPDiagD1_stage='legacy-profile-risk',Object.prototype.hasOwnProperty.call(data,'battery'))}if(key===SAVE){writerGuard?.assert();slotStore?.assertCurrent();if(localStorage.getItem(SAVE)!==(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw))throw Error('The owned whole RUN changed outside this tab. Reload safely.');}transferWrite=(__boGPDiagD1_stage='transfer-begin',beginProgressTransferLocalWrite(key,raw));if(key===SAVE)runAttempted=true;(__boGPDiagD1_stage='set-item-resolve',localStorage.setItem((__boGPDiagD1_stage='set-item-call',__boGPDiagD1_attempt=true,key),raw),__boGPDiagD1_returned=true,window.BOStorageGeneration?.bump());if(key===SETTINGS){if(localStorage.getItem(SETTINGS)!==raw)throw Error('Whole Settings readback did not match.');writerGuard?.assert();slotStore?.assertCurrent();if(localStorage.getItem(SETTINGS)!==raw)throw Error('Whole Settings changed after ownership confirmation.');nativeSettingsWitness=raw;}if(key===PROFILE){(__boGPDiagD1_stage='profile-witness',rememberSaveReadWitness());(__boGPDiagD1_stage='profile-slot-confirm',slotStore.confirmProfileWrite(raw));if((__boGPDiagD1_stage='profile-readback-1',localStorage.getItem(PROFILE))!==raw)throw new Error('Profile readback did not match.');(__boGPDiagD1_stage='profile-owner-post',writerGuard?.assert());(__boGPDiagD1_stage='profile-slot-post',slotStore?.assertCurrent());if((__boGPDiagD1_stage='profile-readback-2',localStorage.getItem(PROFILE))!==raw)throw new Error('Profile changed after ownership confirmation.');legacyBatterySignature=(__boGPDiagD1_stage='legacy-profile-publish',savedLegacyBatterySignature(data));companionCanonicalSignature=(__boGPDiagD1_stage='companion-signature-publish',companionSignature(data));(__boGPDiagD1_stage='profile-publish-witness',lastProfileWriteRaw=raw);}if(key===SAVE){if(localStorage.getItem(SAVE)!==raw)throw Error('Whole RUN readback did not match.');writerGuard?.assert();slotStore?.assertCurrent();if(localStorage.getItem(SAVE)!==raw)throw Error('Whole RUN changed after ownership confirmation.');lastRunWriteRaw=raw;}(__boGPDiagD1_stage='transfer-finish',finishProgressTransferLocalWrite(transferWrite,true));return true}catch(e){__boGPDiagD1.capture(key===PROFILE,__boGPDiagD1_stage,__boGPDiagD1_gates,__boGPDiagD1_mask,__boGPDiagD1_attempt,__boGPDiagD1_returned,e,'catch-entry');finishProgressTransferLocalWrite(transferWrite,false);if(storageGuard.isSoft(e)){storageGuard.sheet(e);return false}storageOK=false;if(runAttempted)pauseNativeRunSave('Whole RUN saving is uncertain. Do not retry the action or refund it; reload safely without clearing data. '+e.message);else if(legacyProfileAtRisk)pauseUncertainSave('Whole-PROFILE saving is uncertain. Reload safely; do not retry or clear data. '+e.message);return false}}
// Chrome can temporarily expose an empty file: storage area across a reload.
// This is presence evidence only, never save data, a backup, or authentication.
function saveReadEntryMarker(){const text=window.location.origin+'\n'+window.location.pathname;let a=2166136261,b=2246822507;for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,16777619)>>>0;b=Math.imul(b^c,2246822519)>>>0}return SAVE_READ_PREFIX+a.toString(16).padStart(8,'0')+b.toString(16).padStart(8,'0')}
function hasSaveReadWitness(){try{if(window.name===saveReadMarker)return true}catch(_){}try{return window.sessionStorage.getItem(saveReadMarker)==='1'}catch(_){return false}}
function rememberSaveReadWitness(){saveReadExpected=true;try{if(window.name===''||/^danis-table\.save-seen\.v1:[0-9a-f]{16}(?::[a-zA-Z0-9_-]{1,160})?$/.test(window.name))window.name=saveReadMarker}catch(_){}try{if(window.sessionStorage.getItem(saveReadMarker)!=='1')window.sessionStorage.setItem(saveReadMarker,'1')}catch(_){/* The independent window.name witness is preferred. */}}
function blockSaveRead(){expansionHost?.cancelAudio();saveReadBlocked=true;storageOK=false;suspendDisplayViews();try{writerGuard?.destroy()}catch(_){}const root=$('#app')||document.body,guard=document.createElement('section');guard.id='save-read-guard';guard.className='panel';guard.setAttribute('role','alert');guard.setAttribute('aria-live','assertive');guard.setAttribute('aria-labelledby','save-read-title');guard.tabIndex=-1;guard.style.maxWidth='42rem';guard.style.margin='2rem auto';guard.innerHTML='<h2 id="save-read-title">Save reading paused</h2><p>Your browser could not safely read this game\'s local save. Loading and saving progress are paused; this screen will not reset or overwrite it.</p><p>Keep this tab open and retry reading the save. Do not clear browser data.</p><button type="button" class="btn primary" id="save-read-retry">Retry reading save</button>';guard.querySelector('#save-read-retry').addEventListener('click',()=>window.location.reload());root.replaceChildren(guard);guard.focus();const badge=$('.local-badge');if(badge){badge.dataset.saveState='paused';badge.title='Retry reading the existing local save.'}return {ok:false,value:null}}
async function readGuardedBootProfile(){const expected=saveReadExpected||hasSaveReadWitness();let unsafeRead=false;for(let attempt=0;attempt<3;attempt++){try{const raw=localStorage.getItem(PROFILE);if(raw===null){if(!expected&&!unsafeRead)return {ok:true,value:null}}else{const value=JSON.parse(raw);if(value&&typeof value==='object'&&!Array.isArray(value)){saveReadExpected=true;return {ok:true,value}}unsafeRead=true}}catch(_){unsafeRead=true;/* A failed read is not permission to replace a save with defaults. */}if(attempt<2)await new Promise(resolve=>window.setTimeout(resolve,75))}return blockSaveRead()}

function recoverPotionLedger(a,b){const state=PT.recover(a,b);if(state.blockedReason)potionLedgerError=state.blockedReason;return state}
function pokerPolicy(source=profile,now=Date.now()){return {now,...(source?.emeraldPokerEvents!==undefined?{pokerEvents:source.emeraldPokerEvents}:{})}}
function slotsEffects(source=profile,now=Date.now(),kind='other'){return window.BOEmeraldSlots.effectsAt(source?.emeraldSlots,now,kind)}
function playerXpConfig(now=coreActionNow(),potionState=profile.potions,source=profile,sourceKind='other'){
  const meta=slotStore?slotStore.read():null,slot=meta?{id:meta.active,generation:meta.slots[meta.active-1].generation}:null;
 // Read configuration carries a reference, not a write/migration or a recursive
 // saved profile. Only an accepted positive native source captures its bounded
 // original three-domain projection. Boot has no fabricated slot identity.
 return {...LEVEL_RULES.playerXpConfig,...pokerPolicy(source,now),sourceKind,xpSource:sourceKind,extraRewardMultiplier:slotsEffects(source,now,sourceKind).xpMultiplier,jokerXpMultiplier:E.xpMultiplier?E.xpMultiplier(run):1,deckXpMultiplier:run?.deckId==='xp'?3:1,modeXpMultiplier:(run?.difficulty||prefs.difficulty)==='advanced'?1.5:1,
   ...(PT&&!potionLedgerError?{potionState,now}:{}),levelInterestPolicy:2,
  ...(slot?{costContext:{beforeProfile:source,slot,at:now}}:{}),
  ...(sourceKind==='interest'&&slot?{interestContext:{slot,run}}:{})};
}
 function faucetConfig(now=Date.now(),sourceRun=run,source=profile){const speed=E.kartSpeedSource(sourceRun);return {...pokerPolicy(source,now),claimRequirements:LEVEL_RULES.claimRequirements,playerXpConfig:playerXpConfig(now,source.potions,source,'faucet'),coinSourceMultiplier:slotsEffects(source,now,'faucet').coinMultiplier,potionState:source.potions,now,incompleteDailyRatePercent:50,...(speed?{kartSpeed:speed}:{})}}
function potionInfo(now=Date.now()){const state=profile.potions;return {state,catalog:PT?.CATALOG||[],current:PT&&!potionLedgerError?PT.current(state,now):null,effects:PT?PT.effectsAt(potionLedgerError?null:state,now):null,now}}
function pullPotionState(){if(!PT||potionLedgerError)return;profile.potions=recoverPotionLedger(profile.potions,run?.potions)}
function potionSignature(now){if(!PT||potionLedgerError)return '';const e=PT.effectsAt(profile.potions,now),a=PT.current(profile.potions,now);return [profile.potions.revision,a?.uid||'',e.potionId,e.handSizeBonus,e.daylightMult,e.xpCostMultiplier,e.gamingHP].join('|')}
function syncRunPotionState(now){
 if(!run||!E?.setPotionState)return;const level=playerLevel();if(level<12&&!run.potions)return;
 // Passive/faucet receipts can advance the profile before the run metadata.
 // Satisfy the actual engine unlock before initializing its first potion ledger.
 if(E.setPlayerLevel&&(!run.progressionEnabled||run.playerLevel!==level))E.setPlayerLevel(run,level);
 E.setPotionState(run,profile.potions,now);
}
function syncPotionClock(now=coreActionNow()){
 if(storyEndingActive())return false;
 if(!PT)return false;if(!potionLedgerError)pullPotionState();if(potionLedgerError){if(profile.potions?.blockedReason)syncRunPotionState(now);return false}
 const e=PT.effectsAt(profile.potions,now);let reconciled=false;
 if(PG&&profile.progression&&e.xpCostMultiplier!==potionCostMultiplier){const result=PG.addXp(profile.progression,0,undefined,playerXpConfig(now));queueLevelUp(result);reconciled=true}
 potionCostMultiplier=e.xpCostMultiplier;
 syncRunPotionState(now);
 potionClockSignature=potionSignature(now);return reconciled;
}
// Read-only UI work only syncs real effect/ledger/level changes. Actions still
// call syncPotionClock unconditionally to snapshot their exact wall clock.
function syncPotionClockIfNeeded(now=coreActionNow()){ 
 if(storyEndingActive())return false;
 if(!PT)return false;if(!potionLedgerError)pullPotionState();
 const level=playerLevel(),needsRun=run&&E?.setPotionState&&(level>=12||run.potions),metadataChanged=needsRun&&(!run.potions||run.potions.revision!==profile.potions?.revision||run.potions.blockedReason!==profile.potions?.blockedReason||!run.progressionEnabled||run.playerLevel!==level);
 return metadataChanged||potionSignature(now)!==potionClockSignature?syncPotionClock(now):false;
}
/* Set only while the orphan-authority repair writes: the record it deletes is
   exactly what the mirror would refuse to read, so the mirror stands down for
   that one transaction and nothing else. */
let authorityRepairing=false;
function mirrorPotionProfile(target=run,source=profile,readPayment){if(target){const hasSource=Object.prototype.hasOwnProperty.call(source,'faucetChatAuthority'),hasTarget=Object.prototype.hasOwnProperty.call(target,'faucetChatAuthority'),rawP=localStorage.getItem(PROFILE),rawR=localStorage.getItem(SAVE),savedP=rawP===null?null:JSON.parse(rawP),savedR=rawR===null?null:JSON.parse(rawR),hasSaved=Object.prototype.hasOwnProperty.call(savedP||{},'faucetChatAuthority')||Object.prototype.hasOwnProperty.call(savedR||{},'faucetChatAuthority');if(!authorityRepairing&&(hasSource||hasTarget||hasSaved)){if(!nativeFaucetAuthoritySchema||!savedP)throw Error('Whole authority source unavailable.');const confirmed=nativeFaucetAuthoritySchema.read(savedP,savedR);if(!hasSource||!confirmed||JSON.stringify(source.faucetChatAuthority)!==JSON.stringify(confirmed)||hasTarget&&JSON.stringify(target.faucetChatAuthority)!==JSON.stringify(confirmed))throw Error('Optional authority is partial or changed; no repair was attempted.');target.faucetChatAuthority=structuredClone(confirmed);}}if(!target||potionLedgerError)return;const history=nativeCoreProjection?nativeOwnedCIHistory:null,checked=target.potions?readPayment?.(source):null;if(EI&&!checked)EI.validateProfile(source,history);if(!target.potions){const mirrored=window.BONativeProfileHost.mirror(source,target,coreActionNow());if(Object.prototype.hasOwnProperty.call(mirrored,'_potionProfile'))target._potionProfile=mirrored._potionProfile;return;}target._potionProfile={revision:source.potions.revision,progression:JSON.parse(JSON.stringify(source.progression)),...(source.passiveXp?{passiveXp:JSON.parse(JSON.stringify(source.passiveXp))}:{}),...(Object.prototype.hasOwnProperty.call(source,'expInterest')?{expInterest:checked?structuredClone(checked.state):EI.normalize(source.expInterest,history)}:{}),...(Object.prototype.hasOwnProperty.call(source,'compoundInterest')?{compoundInterest:structuredClone(source.compoundInterest)}:{}),...(Object.prototype.hasOwnProperty.call(source,'achievementXp')?{achievementXp:structuredClone(source.achievementXp)}:{}),...(Object.prototype.hasOwnProperty.call(source,'yanmaAnorith')?{yanmaAnorith:structuredClone(source.yanmaAnorith)}:{})}}
function potionListedMultiplier(){if(run&&E?.probabilityInfo)return E.probabilityInfo(run).multiplier||1;return (playerBuffs().luckMultiplier||1)*(PT&&!potionLedgerError?PT.effectsAt(profile.potions,Date.now()).luckMultiplier:1)}
function openPotions(){if(!viewAllowed('potions'))return;if(playerLevel()<12){toast('Potions unlock at actual player Level 12.');return}page='home';tab='potions';render();window.scrollTo(0,0)}
function assertPotionSaveCurrent(){assertEconomyWritable();const latest=load(run?SAVE:PROFILE);if(run&&latest&&(latest._uiId!==run._uiId||(latest.potions?.revision||0)>(profile.potions?.revision||0)))throw new Error('Another tab changed this run. Reload before drinking a potion.');if(!run&&(latest?.potions?.revision||0)>(profile.potions?.revision||0))throw new Error('Another tab changed your potion inventory. Reload before drinking.')}
function consumePotion(uid,consent={}){
  if(run?.phase==='cashout'&&(run.payout?.bankrollInterest||window.BOBankroll.view(profile,0).levels.interest>=3)&&!E.isLabMarked(run)&&!tutorialActive()&&!storyEndingActive()){
   const intent=window.BONativePlayerXP.current(),el=intent?.button;
   if(!el||intent.event?.isTrusted!==true||el.dataset.potionAction!=='confirm-drink'||el!==$('#dialog-body [data-potion-action="confirm-drink"]')||$('#overlay').hidden)return false;
   const snapshot=Object.freeze({replaceConfirmed:consent.replaceConfirmed===true,expectedActiveUid:consent.expectedActiveUid??null,expectedRevision:consent.expectedRevision});
   return dispatchNativeCore(intent.event,el,()=>false,Object.freeze({kind:'drink',uid,consent:snapshot}));
  }
  return consumePotionModel(uid,consent);
 }
 function canSellStoredPotions(){return playerLevel()>=12&&!potionLedgerError&&E.canSellPotion(run)&&!E.isLabMarked(run)&&!tutorialActive()&&!storyEndingActive();}
 function sellStoredPotion(uid,revision){
  const intent=window.BONativePlayerXP.current(),el=intent?.button;
  if(!canSellStoredPotions()||!el||intent.event?.isTrusted!==true||el!==$('#dialog-body [data-potion-action="confirm-sell"]')||$('#overlay').hidden||el.dataset.potionUid!==uid||String(revision)!==el.dataset.potionRevision||!Number.isSafeInteger(revision))return false;
  return dispatchNativeCore(intent.event,el,()=>false,Object.freeze({kind:'sell',uid,revision}));
 }
 function sellStoredPotionModel(source){
  try{
   if(nativeCoreProjection?.potion!==source||!canSellStoredPotions())throw Error('Hold an active Potion Seller Joker to sell potions.');
   if(source.revision!==profile.potions?.revision||JSON.stringify(PT.normalize(profile.potions))!==JSON.stringify(PT.normalize(run.potions)))throw Error('The saved potion inventory changed. Inspect the bottle and confirm again.');
   E.sellPotion(run,source.uid,source.revision);profile.potions=PT.normalize(run.potions);
   // Selling a stored bottle cannot change the active effect or the clock.
   potionClockSignature=potionSignature(coreActionNow());
   nativeCoreProjection.taskStage=dailyTasks.stage(null,null,coreActionNow());
   if(!persist())return false;
   closeModal();nativeCoreUI(()=>{render();window.BOAudio?.sfx('joker');toast('Sold 1 potion for $5.');});return true;
  }catch(error){toast(error.message||'The potion could not be sold.');return false}
 }
 function consumePotionModel(uid,consent){
 if(animating)return false;
 try{
  if(!PT||potionLedgerError)throw new Error(potionLedgerError||'Potions are unavailable.');if(playerLevel()<12)throw new Error('Potions unlock at actual player Level 12.');
  const staged=nativeCoreProjection?.potion?.kind==='drink';
  if(!staged)passiveHeartbeat();syncPotionClock();if(!staged)assertPotionSaveCurrent();const now=staged?coreActionNow():Date.now(),active=PT.current(profile.potions,now);
  if(consent.expectedRevision!==profile.potions.revision||(consent.expectedActiveUid??null)!==(active?.uid||null))throw new Error('Your potion state changed. Inspect the bottle and confirm again.');
  const nextProfile=staged?profile:JSON.parse(JSON.stringify(profile)),nextRun=staged?run:run?JSON.parse(JSON.stringify(run)):null,oldCost=PT.effectsAt(profile.potions,now).xpCostMultiplier,fromLevel=playerLevel();
  if(nextRun){if(!E.drinkPotion)throw new Error('The potion engine is unavailable.');E.drinkPotion(nextRun,uid,now,{replaceConfirmed:consent.replaceConfirmed===true});nextProfile.potions=PT.recover(nextProfile.potions,nextRun.potions)}else nextProfile.potions=PT.drink(nextProfile.potions,uid,now,{replaceConfirmed:consent.replaceConfirmed===true}).state;
  const nextActive=PT.current(nextProfile.potions,now);
  if(PT.hasEffect(nextActive,'cooldown')){
   if(!PG?.applyCooldownPotion||!PX?.applyCooldownPotion)throw new Error('The cooldown modules are unavailable.');
   const pg=PG.applyCooldownPotion(nextProfile.progression,now,nextProfile.potions);if(!pg?.ok)throw new Error(pg?.reason||'The faucet cooldown could not be saved.');
   const px=PX.applyCooldownPotion(nextProfile,now,nextProfile.potions);if(!px?.ok)throw new Error(px?.reason||'The passive cooldown could not be saved.');
  }
  if(PT.effectsAt(nextProfile.potions,now).xpCostMultiplier!==oldCost)PG.addXp(nextProfile.progression,0,undefined,playerXpConfig(now,nextProfile.potions));
  if(staged){/* The paired persist owns both detached banks. */}else if(nextRun){if(SM)nextRun._stockMarket=nextProfile.stockMarket;mirrorPotionProfile(nextRun,nextProfile);if(!store(SAVE,nextRun))throw new Error('Saving is unavailable. No potion was consumed.');Object.assign(run,nextRun);Object.assign(profile,nextProfile);store(PROFILE,profile)}
  else {if(!store(PROFILE,nextProfile))throw new Error('Saving is unavailable. No potion was consumed.');Object.assign(profile,nextProfile)}
  potionCostMultiplier=PT.effectsAt(profile.potions,now).xpCostMultiplier;potionClockSignature=potionSignature(now);queueLevelUp({fromLevel,toLevel:playerLevel()});selected=selected.filter(id=>(run?.phase==='play'?run.hand:run?.cards||[]).some(c=>String(c.id)===String(id)));if(staged)nativeCoreProjection.taskStage=dailyTasks.stage(null,null,now);if(staged&&!persist())return false;if(!staged)persist();closeModal();nativeCoreUI(()=>{render();window.BOAudio?.sfx('joker');toast((PT.displayName(nextActive)||'Potion')+' active · 2:00 real time.');});return true;
 }catch(error){toast(error.message||'The potion could not be consumed.');return false}
}
function mergePotions(uids,consent={}){
 if(animating||cloudRestoring)return false;
 try{
  if(!PT||potionLedgerError)throw new Error(potionLedgerError||'Potions are unavailable.');if(playerLevel()<33)throw new Error('Potion merging unlocks at actual player Level 33.');
  passiveHeartbeat();syncPotionClock();assertPotionSaveCurrent();const now=Date.now(),active=PT.current(profile.potions,now);
  if(consent.expectedRevision!==profile.potions.revision||(consent.expectedActiveUid??null)!==(active?.uid||null))throw new Error('Your potion state changed. Confirm the merge again.');
  const nextProfile=JSON.parse(JSON.stringify(profile)),nextRun=run?JSON.parse(JSON.stringify(run)):null,result=PT.merge(nextProfile.potions,uids,now);nextProfile.potions=result.state;
  if(nextRun){E.setPotionState(nextRun,result.state,now);if(SM)nextRun._stockMarket=nextProfile.stockMarket;mirrorPotionProfile(nextRun,nextProfile);if(!store(SAVE,nextRun))throw new Error('Saving is unavailable. No potions were merged.');Object.assign(run,nextRun);Object.assign(profile,nextProfile);store(PROFILE,profile)}
  else{if(!store(PROFILE,nextProfile))throw new Error('Saving is unavailable. No potions were merged.');Object.assign(profile,nextProfile)}
  potionClockSignature=potionSignature(now);persist();closeModal();render();toast('Merged: '+PT.displayName(result.bottle)+'. Both effects start only when you Drink.');return true;
 }catch(error){toast(error.message||'The potions could not be merged.');return false}
}
function openFaucet(){if(!viewAllowed('faucet')||faucetSkillBusy())return false;closeModal();page='home';tab='faucet';document.querySelector('#faucet-ready-notice')?.remove();render();window.scrollTo(0,0)}
function capturePassiveJoker(now=coreActionNow()){PX?.captureJokerMultiplier?.(profile,now,E.xpMultiplier?E.xpMultiplier(run):1)}
function potionHeartbeat(){if(!PT)return;try{assertEconomyWritableOnPaint()}catch(error){return}const now=Date.now();pullPotionState();if(potionSignature(now)!==potionClockSignature){syncPotionClock(now);persist();if(!animating&&page==='game')render();else refreshProgressPresentation()}if(!surveyViewActive())potions?.refresh()}
// Slot identity is presence evidence, not save data. Fresh/deleted generations
// must not inherit Slot 1's file: read witness; vanished metadata still fails shut.
function hasSlotMetadataWitness(){try{if(window.name.startsWith(saveReadBaseMarker+':'))return true}catch(_){}try{return sessionStorage.getItem(saveReadBaseMarker+':slots')==='1'}catch(_){return false}}
function bindSlotReadWitness(meta){paintPlayerIdentity(readIdentityPreferences(),meta);saveReadMarker=saveReadBaseMarker+':'+meta.slots[meta.active-1].generation;saveReadExpected=meta.slots[meta.active-1].profileSeen;try{sessionStorage.setItem(saveReadBaseMarker+':slots','1')}catch(_){}}
function slotEntry(){return location.origin+'\n'+location.pathname}
function rememberSlotResume(manage=false){try{const m=slotStore.read(),raw=JSON.stringify({version:1,entry:slotEntry(),active:m.active,generation:m.slots[m.active-1].generation,revision:m.revision,expires:Date.now()+30000,manage:manage===true});sessionStorage.setItem(SLOT_RESUME_KEY,raw);return sessionStorage.getItem(SLOT_RESUME_KEY)===raw}catch(_){return false}}
function consumeSlotResume(){let raw;try{raw=sessionStorage.getItem(SLOT_RESUME_KEY);sessionStorage.removeItem(SLOT_RESUME_KEY);if(sessionStorage.getItem(SLOT_RESUME_KEY)!==null)return false}catch(_){return false}if(raw===null)return false;try{const v=JSON.parse(raw),m=slotStore.read();if(v.version!==1||v.entry!==slotEntry()||v.active!==m.active||v.generation!==m.slots[m.active-1].generation||v.revision!==m.revision||!Number.isSafeInteger(v.expires)||v.expires<Date.now()||v.expires>Date.now()+30000)return false;resumeSlotManager=v.manage===true;return true}catch(_){return false}}
/* Fresh-slot story intro. Presentation only: it paints a full-screen black layer,
   shows the ten story lines in order, then dissolves to the game very slowly.
   It never writes a save key. The only storage it touches is one tab-local
   sessionStorage mark, written just before a slot switch reloads the page and
   taken back (and removed) on the next boot. */
const STORY_SLOT_KEY=saveReadBaseMarker+':story-intro';
const STORY_PENDING_KEY=saveReadBaseMarker+':story-pending';
function storyPendingMark(){try{sessionStorage.setItem(STORY_PENDING_KEY,'1');return true}catch(_){return false}}
function storyPendingClear(){try{sessionStorage.removeItem(STORY_PENDING_KEY)}catch(_){}}
function storyPending(){try{return sessionStorage.getItem(STORY_PENDING_KEY)==='1'}catch(_){return false}}
const STORY_LINES=[
"You woke up...",
"You got up from bed...",
"Put on all your clothes and you check your bank balance.",
"It's exactly $4...",
"And you decide to investigate an abandoned casino that was working before in 1967 instead of working like a normal person.",
"The road's 10 mins to there; you realize that you can't go back.",
"All of your town fades into the background; then your car broke down.",
"You decide to find a life and just walk there instead.",
"Once you've arrived, windows were shattered; an old sign that hasn't broken since 1967, all dusty and grey.",
"You decide to go in, touch the first table, grab a deck of cards and start gambling and never come back to touch grass..."
];
let storyPlayedThisSession=false;
function storyLineText(index){return viewText('story.intro.line'+(index+1),STORY_LINES[index]);}
function storyProfileSeen(){if(storyPlayedThisSession)return true;if(storyPending())return false;try{const m=slotStore.read();return !slotFresh(m,m.active)}catch(_){return true}}
const STORY_LINE_MS=1400,STORY_TEXT_OUT_MS=600,STORY_FADE_MS=7000,STORY_MARK_MS=60000;
const storyWait=ms=>new Promise(resolve=>setTimeout(resolve,Math.max(0,ms)));
const storyFrame=()=>new Promise(resolve=>{if(typeof requestAnimationFrame!=='function')return void setTimeout(resolve,16);requestAnimationFrame(()=>requestAnimationFrame(resolve))});
function storyReduced(){try{return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true}catch(_){return false}}
function storyLayer(){
 const layer=document.createElement('div'),text=document.createElement('p'),fade=storyReduced()?'none':'opacity 240ms ease';
 layer.id='story-intro';layer.setAttribute('role','presentation');layer.style.cssText='position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483000;background:#000;display:flex;align-items:center;justify-content:center;opacity:1;transition:none;pointer-events:auto;';
 text.id='story-intro-line';text.setAttribute('role','status');text.setAttribute('aria-live','polite');
 text.style.cssText='margin:0;padding:0 7vw;max-width:32ch;text-align:center;color:#f6f1e6;font:600 clamp(17px,3.2vw,32px)/1.55 Georgia,"Times New Roman",serif;letter-spacing:.01em;opacity:0;transition:'+fade+';';
 layer.appendChild(text);document.body.appendChild(layer);
 return {layer,text};
}
async function playStoryIntro(){
 const {layer,text}=storyLayer(),fade=storyReduced()?0:240;
 storyPlayedThisSession=true;
 try{
  for(let i=0;i<STORY_LINES.length;i++){const line=storyLineText(i);text.style.opacity='0';await storyWait(fade);text.textContent=line;await storyFrame();text.style.opacity='1';await storyWait(STORY_LINE_MS-fade)}
  text.style.opacity='0';await storyWait(STORY_TEXT_OUT_MS);text.textContent='';
 }catch(_){/* Presentation only: never block the game. */}
 return layer;
}
async function fadeStoryIntro(layer){
 try{layer.style.pointerEvents='none';layer.style.transition='opacity '+STORY_FADE_MS+'ms linear';await storyFrame();layer.style.opacity='0';await storyWait(STORY_FADE_MS+120)}catch(_){}
 if(layer)layer.remove();
}
function storyMark(slot){try{sessionStorage.setItem(STORY_SLOT_KEY,JSON.stringify({version:1,slot:slot,expires:Date.now()+STORY_MARK_MS}));return true}catch(_){return false}}
function storyClearMark(){try{sessionStorage.removeItem(STORY_SLOT_KEY)}catch(_){}}
function storyTakeMark(){try{const raw=sessionStorage.getItem(STORY_SLOT_KEY);sessionStorage.removeItem(STORY_SLOT_KEY);if(raw===null)return 0;const v=JSON.parse(raw);if(v?.version!==1||!Number.isSafeInteger(v.slot)||v.slot<1)return 0;return Number.isSafeInteger(v.expires)&&v.expires>=Date.now()&&v.expires<=Date.now()+STORY_MARK_MS?v.slot:0}catch(_){return 0}}
function slotFresh(meta,id){try{return slotSummary(meta,id)==='New · Level 1'}catch(_){return false}}
async function storyChooseActiveSlot(commit){
 let layer=null,committed=false;
 try{layer=await playStoryIntro();commit();committed=true;await storyFrame();await storyWait(250);await fadeStoryIntro(layer)}
 catch(_){if(!committed)try{commit()}catch(__){}if(layer)layer.remove()}
}
async function storySwitchSlot(id){
 let layer=null;
 try{layer=await playStoryIntro()}catch(_){void changeSlot(id);return}
 storyMark(id);
 try{await changeSlot(id)}catch(_){}
 let reloading=false;try{reloading=slotStore.read().active===id}catch(_){reloading=false}
 if(!reloading){storyClearMark();if(layer)layer.remove()}
}
function switchSlotFromSettings(id){
 let fresh=false;try{fresh=slotFresh(slotStore.read(),id)}catch(_){fresh=false}
 if(fresh)storyPendingMark();void changeSlot(id);
}
function resumeStoryFade(){
 const slot=storyTakeMark();
 if(!slot)return false;
 try{if(slotStore.read().active!==slot)return false}catch(_){return false}
 const {layer}=storyLayer();
 void(async()=>{
  await storyWait(200);
  const started=Date.now();
  while(Date.now()-started<8000&&!(document.querySelector('#app')?.childElementCount>0&&!document.body.classList.contains('save-slot-pending')))await storyWait(80);
  await storyFrame();await storyWait(300);await fadeStoryIntro(layer);
 })();
 return true;
}
// Private authority exists ONLY after all four original locks actually grant.
let nativeRewardLockScope=null;
const NATIVE_PROFILE_QUEUE_MS=3000; // Existing prewrite AbortController control bound; not an earning timer.
async function slotLocks(fn,surveyOnly=false,queueProfile=false,unavailable=null){
 const locks=window.navigator?.locks;if(!locks?.request)throw new Error('Safe slot switching requires browser Web Locks. Use a current browser on HTTPS, localhost or its supported local file.');
 if(queueProfile&&surveyOnly)throw Error('The native financial scope requires all four original locks.');
 const keys=surveyOnly?[SS.SURVEY_LOCK]:[SS.SURVEY_LOCK,PROFILE,'danis-table.daily-streak.v1','danis-table.daily-tasks.v1'];
 async function entered(){
  if(nativeRewardLockScope!==null)throw Error('The native financial scope is already in use.');
  const scope=Object.freeze({});nativeRewardLockScope=scope;nativeCIBeginScope(scope);
   try{const result=await fn();if(typeof nativeSpeechActions!=='undefined')nativeSpeechActions?.criticalResult(result);nativeCIConfirm(scope,result);return result;}catch(error){nativeCIRevoke();if(typeof nativeSpeechActions!=='undefined')nativeSpeechActions?.criticalError(error);throw error;}finally{nativeCIStage=null;if(nativeRewardLockScope===scope)nativeRewardLockScope=null;if(nativeCIProof)nativeCIObserved?.confirmed(nativeCIProof);}
 }
 async function queuedProfile(i){
  const abort=new AbortController();let granted=false;
  const watchdog=setTimeout(()=>abort.abort(),NATIVE_PROFILE_QUEUE_MS);
  try{return await locks.request(keys[i],{mode:'exclusive',signal:abort.signal},lock=>{
   granted=true;clearTimeout(watchdog); // Never abort or time out an actual accepted source/write.
   if(!lock)throw Error('The native PROFILE lock was not granted.');return take(i+1);
  });}catch(error){
   if(!granted&&abort.signal.aborted)throw Object.assign(new Error('A native financial save is still finishing. No source was written; retry after it finishes.'),{code:'native-profile-lock-timeout',attempted:false,prewrite:true});
   throw error;
  }finally{clearTimeout(watchdog);}
 }
 const take=i=>{writerGuard?.assert();if(i===keys.length)return queueProfile?entered():fn();if(queueProfile&&keys[i]===PROFILE)return queuedProfile(i);return locks.request(keys[i],{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)throw unavailable?.()??new Error(i===0?'Close every other survey tab before switching or deleting slots. Continue the original survey here if it is pending.':'Another tab is saving progress. Close other game tabs, then retry.');return take(i+1)})};return take(0);
}
function slotSummary(meta,id){const s=meta.slots[id-1],keys=id===meta.active?SS.snapshot(localStorage):s.archive,p=keys[PROFILE];if(p===null&&keys[SAVE]===null)return 'New · Level 1';try{const value=JSON.parse(p);return 'Saved progress'+(Number.isInteger(value?.progression?.level)?' · Level '+value.progression.level:'')+(Number.isFinite(value?.runs)?' · '+value.runs+' runs':'')}catch(_){return 'Saved data · needs attention'}}
function slotLabelHTML(id,name){let label=esc(viewText('slots.slotLabel','Slot {id}',{id:String(id)}));if(PI&&PI.validateSlotName(name))label+=' · '+esc(name);return label}
function slotSummaryHTML(meta,id){const s=meta.slots[id-1],keys=id===meta.active?SS.snapshot(localStorage):s.archive,p=keys[PROFILE];if(p===null&&keys[SAVE]===null)return esc(viewText('slots.newSummary','New · Level 1'));try{const value=JSON.parse(p);if(Number.isInteger(value?.progression?.level)){const level=String(value.progression.level);if(Number.isFinite(value?.runs))return esc(viewText('slots.savedProgress','Saved progress · Level {level} · {runs} runs',{level,runs:String(value.runs)}));return esc(viewText('slots.savedProgressLevel','Saved progress · Level {level}',{level}));}return esc(viewText('slots.savedProgressPlain','Saved progress'));}catch(_){return esc(viewText('slots.savedAttention','Saved data · needs attention'))}}
function slotMessageText(message){
 const raw=String(message??'');
 const keys={
  'Finish the current action or survey, then retry save slots.':'slots.error.busy',
  'Finish or cancel the current cloud/password action before changing slots.':'slots.error.cloudBusy',
  'Save ownership is unavailable. Close other game tabs and reload.':'slots.error.ownership',
  'Player identity is unavailable in this build.':'slots.error.identity',
  'Finish the current save, cloud, image or survey action before renaming slots.':'slots.error.renameBusy',
  'Open Rename for this slot and confirm again.':'slots.error.renameOpen',
  'The selected save changed. Reopen Rename before trying again.':'slots.error.renameChanged',
  'Use 1–24 printable characters, without controls or bidi marks.':'slots.error.nameInvalid',
  'The slot could not be changed. Nothing was erased.':'slots.error.generic',
  'The slot could not be changed.':'slots.error.genericShort',
  'Save recovery needs attention.':'slots.paused.headline'
 };
 const key=keys[raw];
 return key?viewText(key,raw):raw;
}
function slotFailure(error){if(storageGuard.isSoft(error)){storageGuard.sheet(error);return}
 // A full storage is never a dead end: keep the game on screen, stop saving
 // and let the player free space from the panel. Nothing is erased here.
 if(error&&error.storageFull===true){saveReadBlocked=true;storageOK=false;storageGuard.sheet(error);return}expansionHost?.cancelAudio();tutorialView?.destroy();tutorialView=null;nativeStoryView?.destroy();nativeStoryView=null;clearInterval(nativeStoryTimer);cloudRestoring=true;slotChosen=false;suspendDisplayViews();document.querySelector('#emerald-dialog-slot')?.remove();document.body.classList.add('save-slot-pending');const root=$('#app');root.replaceChildren();root.setAttribute('role','alert');const heading=document.createElement('h2'),p=document.createElement('p'),retry=document.createElement('button');heading.textContent=viewText('slots.paused.title','Save slots paused');p.textContent=companionSystemText(slotMessageText(error?.message)||viewText('slots.paused.headline','Save recovery needs attention.'))+' '+viewText('slots.paused.tail','No default profile was loaded. Keep browser data and backups. Close other game/survey tabs, free storage if necessary, then reload.');retry.className='btn primary';retry.textContent=viewText('slots.paused.reload','Reload safely');retry.onclick=()=>window.location.reload();root.append(heading,p,retry);appendNativeRecoveryTools(root);__boGPDiagD1.append(root)}
function slotNotice(error){if(storageGuard.isSoft(error)){storageGuard.sheet(error);return}const node=$('#save-slot-message')||$('#slot-startup-message');if(node){node.textContent=companionSystemText(slotMessageText(error?.message)||viewText('slots.error.generic','The slot could not be changed. Nothing was erased.'));node.setAttribute('role','alert')}else toast(companionSystemText(slotMessageText(error?.message)||viewText('slots.error.genericShort','The slot could not be changed.')))}
function slotIdle(phase){if(nativeRewardLockScope!==null&&phase?.nativeTransaction===true)assertNativeRewardWritable({committing:true});else assertEconomyWritable();if(cloudBusy||cloudClient?.status().pending||cloudClient?.status().recovery.active)throw new Error('Finish or cancel the current cloud/password action before changing slots.');if(animating||surveyViewActive()||surveys?.status().screenPhase||surveys?.status().pending||dailyStreak?.status().pending||dailyTasks?.status().pending||(nativeRewardLockScope===null&&phase?.queuePassiveMoney!==true&&interest?.status().pending))throw new Error('Finish the current action or survey, then retry save slots.');}
async function changeSlot(id,deleting=false){
 if(slotBusy)return;slotBusy=true;let quiesced=false;
 try{
  if(!writerGuard)throw new Error('Save ownership is unavailable. Close other game tabs and reload.');writerGuard.assert();slotStore.assertCurrent();
  if(!deleting&&slotStore.read().active===id)return;
  if(!slotChosen&&cloudCallback.handled)throw new Error('Choose the current slot to continue this email link. Switching reloads the page and discards its memory-only recovery link.');
  await slotLocks(()=>{
   slotStore.assertCurrent();const active=slotStore.read().active;
   if(!deleting||id===active)SS.assertNoPendingSurvey(SS.snapshot(localStorage));
   if(slotChosen){slotIdle();if(!persist(true)||localStorage.getItem(PROFILE)!==JSON.stringify(profile)||localStorage.getItem(SAVE)!==(run?JSON.stringify(run):null)||localStorage.getItem(SETTINGS)!==JSON.stringify(prefs))throw new Error('The complete active save could not be flushed. No slot was changed.');quiesceCloudRestore();quiesced=true;}
   const result=deleting?slotStore.delete(id):slotStore.select(id);if(result.changed){rememberSlotResume(deleting&&id!==active);window.location.reload()}
  });
 }catch(error){if(storageGuard.isSoft(error)){storageGuard.sheet(error);return}let journal=true;try{journal=localStorage.getItem(SS.JOURNAL_KEY)!==null}catch(_){}if(quiesced||error.reloadRequired||journal)slotFailure(error);else slotNotice(error)}finally{slotBusy=false}
}
// Maximum-level choices still require their separate consent and never reset saves.
 function maximumStamp(){return MAX.identity(slotStore.read(),economyResetSignature)}
function maximumHandled(stamp){if(maximumHandledStamp===stamp)return true;try{return sessionStorage.getItem(MAXIMUM_SESSION)===stamp}catch(_){return false}}
function acknowledgeMaximum(){const stamp=maximumChoiceContext?.stamp||maximumStamp();maximumHandledStamp=stamp;try{sessionStorage.setItem(MAXIMUM_SESSION,stamp)}catch(_){/* Optional tab-local presentation preference, never a wallet. */}}
function clearMaximumDialog(){maximumChoiceContext=null;$('#overlay')?.classList.remove('maximum-level-choice');const close=$('#close-dialog');if(close)close.hidden=false}
function showMaximumLevel(force=false){
 if(!MAX?.eligible(playerLevel())||!slotChosen||document.hidden||cloudRestoring||surveyViewActive()||slotBusy||!$('#overlay')||!force&&!$('#overlay').hidden)return false;
 try{assertEconomyWritable();slotStore.assertCurrent();const stamp=maximumStamp();if(!force&&maximumHandled(stamp))return false;const target=MAX.target(slotStore.read()),context={phase:'main',stamp,target:target.signature,profile,cloudSerial};modal('Level 100',MAX.html(playerLevel()));if(!$('#dialog-body .level100-choice'))return false;maximumChoiceContext=context;$('#overlay').classList.add('maximum-level-choice');$('#close-dialog').hidden=true;return true}catch(_){return false}
}
function currentMaximumChoice(phase){assertEconomyWritable();writerGuard?.assert();slotStore.assertCurrent();slotIdle();const context=maximumChoiceContext,meta=slotStore.read(),target=MAX.target(meta);if(!context||context.phase!==phase||!MAX.eligible(playerLevel())||context.profile!==profile||context.cloudSerial!==cloudSerial||context.stamp!==maximumStamp()||context.target!==target.signature||$('#overlay').hidden||!$('#dialog-body').querySelector('.level100-choice,.level100-occupied'))throw Error('This Level 100 choice is stale. Reopen it before changing save slots.');return {context,meta,target}}
function continueMaximum(){if(!maximumChoiceContext||!$('#dialog-body .level100-choice'))return;acknowledgeMaximum();closeModal()}
function beginMaximumSlot2(){try{const {context,meta,target}=currentMaximumChoice('main');if(!target.occupied){acknowledgeMaximum();void changeSlot(2);return}modal('Save file 2 already has progress',`<section class="save-slot-scope level100-occupied"><p>${meta.active===2?'You are already playing save file 2.':'Save file 2 is not empty.'} Its existing run, levels, coins, settings and receipts will be kept. This is not a restart or permission to replace it.</p><p>${esc(slotSummary(meta,2))}</p><p>To start fresh instead, export its backup first and use the separately typed Delete Slot 2 confirmation in Settings. Neither choice here deletes anything.</p><div class="sheet-actions">${btn(meta.active===2?'Continue current save file 2':'Play existing save file 2','level100-consent-two','primary')}${btn('Back','level100-back','ghost')}</div><p id="save-slot-message" role="status" aria-live="polite"></p></section>`);if($('#dialog-body .level100-occupied'))maximumChoiceContext={...context,phase:'occupied'}}catch(error){slotNotice(error)}}
function consentMaximumSlot2(){try{const {meta}=currentMaximumChoice('occupied');acknowledgeMaximum();if(meta.active===2)closeModal();else void changeSlot(2)}catch(error){slotNotice(error)}}
function openSaveSlots(){try{const m=slotStore.read();const activeBody=esc(viewText('slots.managerBody','Slot {id} is active. Each slot saves automatically and keeps its own run, levels, coins, Medals, tasks, settings and local cloud backup. Other slots are never replaced by a cloud restore.',{id:String(m.active)}));modal(viewText('slots.title','Local save slots'),`<section id="save-slot-manager" class="save-slot-scope" aria-label="${esc(viewText('slots.manage','Manage local save slots'))}"><p>${activeBody}</p><p id="save-slot-message" role="status" aria-live="polite">${esc(viewText('slots.switchNote','Switching saves this slot and reloads the game. Close other game and survey tabs first.'))}</p><div class="save-slot-list">${m.slots.map(s=>`<article class="save-slot-card"><h3>${slotLabelHTML(s.id,s.name)}${s.id===m.active?' · '+esc(viewText('common.active','Active')):''}</h3><p>${slotSummaryHTML(m,s.id)}</p><div class="save-slot-actions">${btn(s.id===m.active?esc(viewText('slots.active','Playing this slot')):esc(viewText('slots.playSlot','Play Slot {id}',{id:String(s.id)})),'slot-switch','primary',s.id===m.active,`data-slot="${s.id}"`)}${btn(esc(viewText('common.rename','Rename')),'slot-rename','ghost',false,`data-slot="${s.id}"`)}${btn(esc(viewText('slots.deleteSlot','Delete Slot {id}',{id:String(s.id)})),'slot-delete','danger',false,`data-slot="${s.id}"`)}</div></article>`).join('')}</div><p class="build-note">${esc(viewText('slots.deleteNote','Deletion needs a separate typed confirmation and only empties that slot. Export a backup before deleting. Accounts are optional and shared by this browser, never copied into slot archives.'))}</p></section>`)}catch(error){slotNotice(error)}}
function assertSlotRenameAccess(){if(!PI)throw new Error('Player identity is unavailable in this build.');if(textAppearanceBusy())throw new Error('Finish the current save, cloud, image or survey action before renaming slots.');slotIdle();}
function beginSlotRename(id){try{assertSlotRenameAccess();const m=slotStore.read();if(![1,2,3].includes(id))return;const s=m.slots[id-1],context={id,active:m.active,generation:s.generation,revision:m.revision,profile,cloudSerial};modal(viewText('slots.renameTitle','Rename Slot {id}',{id:String(id)}),`<section class="save-slot-scope"><p>${esc(viewText('slots.renameNote','Only this slot’s label changes. Its numeric ID, progress and settings stay the same.'))}</p><label for="slot-rename-input">${esc(viewText('slots.name','Slot name · 1–24 printable characters'))}</label><input id="slot-rename-input" type="text" value="${esc(s.name||'')}" maxlength="24" autocomplete="off" spellcheck="false"><div class="sheet-actions">${btn(esc(viewText('common.confirm','Confirm')),'slot-confirm-rename','primary',false,`data-slot="${id}"`)}${btn(esc(viewText('common.cancel','Cancel')),'slot-cancel-rename','ghost')}</div><p id="save-slot-message" role="status" aria-live="polite">${esc(viewText('slots.pending','No label is saved until you confirm. Do not use personal information.'))}</p></section>`);if($('#slot-rename-input')){slotRenameContext=context;$('#slot-rename-input').focus()}}catch(error){slotNotice(error)}}
function confirmSlotRename(id){try{assertSlotRenameAccess();const context=slotRenameContext,m=slotStore.read();if(!context||context.id!==id||!$('#slot-rename-input')||$('#overlay').hidden)throw new Error('Open Rename for this slot and confirm again.');if(context.profile!==profile||context.cloudSerial!==cloudSerial||context.active!==m.active||context.revision!==m.revision||m.slots[id-1]?.generation!==context.generation)throw new Error('The selected save changed. Reopen Rename before trying again.');const name=PI.normalizeSlotName($('#slot-rename-input').value);if(name===null)throw new Error('Use 1–24 printable characters, without controls or bidi marks.');slotStore.rename(id,name);slotRenameContext=null;openSaveSlots();toast(viewText('slots.renameDone','Slot {id} renamed.',{id:String(id)}))}catch(error){if(error.reloadRequired){closeModal();slotFailure(error)}else slotNotice(error)}}
function confirmSlotDelete(id){try{const m=slotStore.read();if(![1,2,3].includes(id))return;const others=m.slots.filter(s=>s.id!==id).map(s=>s.id).join(viewText('slots.deleteAnd',' and '));const body=viewText('slots.deleteBody','This permanently empties Slot {id}{active}: its run, levels, coins, Medals, receipts, daily progress, potions, settings and local cloud backup. Slots {others} are not changed. This does not delete any cloud account or remote cloud save.',{id:String(id),active:id===m.active?viewText('slots.deleteActive',' (your active slot)'):'',others});modal(viewText('slots.deleteTitle','Delete Slot {id}?',{id:String(id)}),`<section class="save-slot-scope"><p>${esc(body)}</p><p>${esc(viewText('slots.exportFirst','Export anything you want to keep first.'))}</p><label for="slot-delete-confirm">${esc(viewText('slots.deleteLabel','Type DELETE {id} exactly to confirm',{id:String(id)}))}</label><input id="slot-delete-confirm" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" data-slot="${id}"><div class="sheet-actions">${btn(esc(viewText('slots.deleteConfirm','Delete only Slot {id}',{id:String(id)})),'slot-confirm-delete','danger',true,`data-slot="${id}"`)}${btn(esc(viewText('common.cancel','Cancel')),'save-slots','ghost')}</div><p id="save-slot-message" role="status" aria-live="polite"></p></section>`)}catch(error){slotNotice(error)}}
async function chooseStartupSlot(){
 const m=slotStore.read();bindSlotReadWitness(m);if(consumeSlotResume()){slotChosen=true;/*R3:I:A588_CHOICE_RESUME*/;__boR4App("A588_CHOICE_RESUME");/*R3:E:A588_CHOICE_RESUME*/resumeStoryFade();return true}
/*R3:I:A588_CHOICE_PENDING*/;__boR4App("A588_CHOICE_PENDING");/*R3:E:A588_CHOICE_PENDING*/ document.body.classList.add('save-slot-pending');$('#app').innerHTML=`<section id="save-slot-chooser" class="save-slot-scope panel" aria-labelledby="slot-chooser-title" tabindex="-1"><h1 id="slot-chooser-title">${esc(viewText('app.literal.9b57ddb00a55','Choose your save slot'))}</h1><p>${esc(viewText('app.literal.813d421273bf','Your original local progress is preserved as Slot 1. Slots 2 and 3 start fresh. Nothing plays or earns rewards until you choose.'))}</p><div class="save-slot-list">${m.slots.map(s=>`<button type="button" class="save-slot-card" data-slot-choose="${s.id}"><strong>${slotLabelHTML(s.id,s.name)}</strong><span>${slotSummaryHTML(m,s.id)}</span><small>${esc(viewText(s.id===m.active?'slots.currentLocal':'slots.independent',s.id===m.active?'Current local slot':'Independent save'))}</small></button>`).join('')}</div><p id="slot-startup-message" role="status" aria-live="polite">${esc(viewText('app.literal.653a171669d6','Choose a slot to continue. You can switch or delete one later in Settings.'))}</p></section>`;$('#save-slot-chooser').focus({preventScroll:true});tableBoot('choose');
 return new Promise(resolve=>{for(const button of document.querySelectorAll('[data-slot-choose]'))button.onclick=()=>{if(slotBusy)/*R3:I:OPEN_A588_CHOICE_BUSY*/{;__boR4App("A588_CHOICE_BUSY");/*R3:E:OPEN_A588_CHOICE_BUSY*/return;/*R3:I:CLOSE_A588_CHOICE_BUSY*/}/*R3:E:CLOSE_A588_CHOICE_BUSY*/try{const id=Number(button.dataset.slotChoose),fresh=slotFresh(slotStore.read(),id);if(id===slotStore.read().active){if(fresh){storyPendingMark();slotChosen=true;document.body.classList.remove('save-slot-pending');/*R3:I:A588_CHOICE_SETTLED*/;__boR4App("A588_CHOICE_SETTLED");/*R3:E:A588_CHOICE_SETTLED*/resolve(true);return}slotChosen=true;document.body.classList.remove('save-slot-pending');/*R3:I:A588_CHOICE_SETTLED*/;__boR4App("A588_CHOICE_SETTLED");/*R3:E:A588_CHOICE_SETTLED*/resolve(true)}else /*R3:I:OPEN_CHOICE_SWITCH*/{;__boR4App("A588_CHOICE_SWITCH");/*R3:E:OPEN_CHOICE_SWITCH*/if(fresh)storyPendingMark();void changeSlot(id);/*R3:I:CLOSE_CHOICE_SWITCH*/}/*R3:E:CLOSE_CHOICE_SWITCH*/}catch(error){/*R3:I:A588_CHOICE_CAUGHT*/;__boR4App("A588_CHOICE_CAUGHT");/*R3:E:A588_CHOICE_CAUGHT*/slotFailure(error);/*R3:I:A588_CHOICE_SETTLED_FALSE*/;__boR4App("A588_CHOICE_SETTLED_FALSE");/*R3:E:A588_CHOICE_SETTLED_FALSE*/resolve(false)}}});
}
function validSurveyReturn(id){try{if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,160}$/.test(id))return false;const s=window.BOSurveyRunner?.normalizeSession(JSON.parse(localStorage.getItem('danis-table.survey-session.'+id)),id);if(!s)return false;const url=new URL(s.returnUrl);return url.origin===location.origin&&url.pathname===location.pathname&&url.hash==='#survey-return='+id}catch(_){return false}}
// A visible restore journal must be recovered before any PROFILE peek, even here.
let bootJournalVisible,bootCloudRaw,bootSlotJournalVisible,bootSlotMeta;try{bootCloudRaw=localStorage.getItem(CS?.JOURNAL_KEY||'danis-table.cloud-restore-journal.v1');bootJournalVisible=bootCloudRaw!==null;bootSlotJournalVisible=localStorage.getItem(SS.JOURNAL_KEY)!==null;if(!bootSlotJournalVisible)bootSlotMeta=SS.peek(localStorage)}catch(error){/*R3:I:A573_CAUGHT*/;__boR4App("A573_CAUGHT");/*R3:E:A573_CAUGHT*/if(bootJournalVisible!==false)pauseCloudBoot(error);else slotFailure(error);/*R3:I:A573_EXIT*/;__boR4App("A573_EXIT");/*R3:E:A573_EXIT*/return}
 if(bootJournalVisible&&bootSlotJournalVisible){pauseCloudBoot();/*R3:I:A574_EXIT*/;__boR4App("A574_EXIT");/*R3:E:A574_EXIT*/return;}
 // A paired frame/marker cannot authorize migration or overlap with a bank exchange.
 try{if(pairedSavePending()&&(!bootSlotMeta||bootJournalVisible||bootSlotJournalVisible||localStorage.getItem('danis-table.manual-recovery.journal.v1')!==null))throw Error('Selected-slot context is missing or another recovery overlaps the paired save. All original evidence was retained.');}catch(error){slotFailure(error);return;}
 if(bootJournalVisible&&(!CS||!navigator.locks?.request)){pauseCloudBoot();/*R3:I:A575_EXIT*/;__boR4App("A575_EXIT");/*R3:E:A575_EXIT*/return}
/*R3:I:A576_ENTER*/;__boR4App("A576_ENTER");/*R3:E:A576_ENTER*/if(!bootSlotJournalVisible&&!bootJournalVisible){if(bootSlotMeta)bindSlotReadWitness(bootSlotMeta);else if(hasSlotMetadataWitness()){/*R3:I:A576_WITNESS_EXIT*/;__boR4App("A576_WITNESS_EXIT");/*R3:E:A576_WITNESS_EXIT*/blockSaveRead();return}/*R3:I:A576_WAIT*/;__boR4App("A576_WAIT");/*R3:E:A576_WAIT*/if(!(await readGuardedBootProfile()).ok)/*R3:I:OPEN_A576_EXIT*/{;__boR4App("A576_EXIT");/*R3:E:OPEN_A576_EXIT*/return;/*R3:I:CLOSE_A576_EXIT*/};__boR4App("A576_DONE");/*R3:E:CLOSE_A576_EXIT*/}
tableBoot('access');
/*R3:I:A577_ENTER*/;__boR4App("A577_ENTER");/*R3:E:A577_ENTER*/if(EI){writerGuard=EI.createWriterGuard({validReturn:id=>!cloudRestoring&&validSurveyReturn(id),beforeYield:()=>{if(window.BOApp){persist(true);interest?.stop()}return {profileRaw:localStorage.getItem(PROFILE),runRaw:localStorage.getItem(SAVE),resetRaw:localStorage.getItem(SU.RESET_KEY)}},matchesWitness:w=>!!w&&Object.keys(w).length===3&&localStorage.getItem(PROFILE)===w.profileRaw&&localStorage.getItem(SAVE)===w.runRaw&&localStorage.getItem(SU.RESET_KEY)===w.resetRaw,changed:()=>{goldClock=goldBoot=null;expansionHost?.cancelAudio();if(window.BOApp){refreshSaveOwnership();refreshProgressPresentation();toast(writerGuard.status().reason);void backfillOwnedRankCoins()}}});let returnId='';try{if(!bootJournalVisible&&location.hash.startsWith('#survey-return='))returnId=decodeURIComponent(location.hash.slice(15));if(!validSurveyReturn(returnId))returnId=''}catch(_){}try{/*R3:I:A577_WAIT*/;__boR4App("A577_WAIT");/*R3:E:A577_WAIT*/await writerGuard.acquire(returnId)/*R3:I:A577_DONE*/;__boR4App("A577_DONE");/*R3:E:A577_DONE*/}catch(_){/*R3:I:A577_CAUGHT*/;__boR4App("A577_CAUGHT");/*R3:E:A577_CAUGHT*/storageOK=false}}/*R3:I:A577_LEFT*/;__boR4App("A577_LEFT");/*R3:E:A577_LEFT*/
 // The current writer holds the same survey/PROFILE/daily locks as Cloud
 // restore. Never replay a partial image during boot or fall back to defaults.
 function pauseCloudBoot(error){
  cloudRestoring=true;try{writerGuard?.destroy()}catch(_){}
  const root=$('#app');root.replaceChildren();root.setAttribute('role','alert');
  const heading=document.createElement('h2'),note=document.createElement('p'),link=document.createElement('a');
  heading.textContent='Save recovery paused';
  note.textContent=error?.safePrewrite||error?.safeRollback?error.message+' Keep your browser data and backups.':(error?.code==='cloud-image-mismatch'?'The interrupted Cloud restore does not exactly match the local save.':'The interrupted Cloud restore could not be verified safely.')+' No replacement save was opened. Keep your browser data and backups.';
  link.href='storage-preservation.html';link.textContent='Export a read-only copy of your saves';
  root.append(heading,note,link);
 }
 tableBoot('slots');
 /*R3:I:A584_ENTER*/;__boR4App("A584_ENTER");/*R3:E:A584_ENTER*/if(CS)try{
  if(bootJournalVisible||localStorage.getItem(CS.JOURNAL_KEY)!==null){
   if(!navigator.locks?.request||!writerGuard)throw Error('Save ownership is unavailable.');writerGuard.assert();
   /*R3:I:A584_WAIT*/;__boR4App("A584_WAIT");/*R3:E:A584_WAIT*/const fixed=await slotLocks(()=>CS.recoverJournal(localStorage,{assertOwner:()=>writerGuard.assert(),currentUrl:location.href,expectedJournal:bootJournalVisible?bootCloudRaw:undefined}));/*R3:I:A584_DONE*/;__boR4App("A584_DONE");/*R3:E:A584_DONE*/
   if(fixed.retiredWithoutRewrite){const notice=$('#cloud-recovery-notice');notice.textContent='Interrupted Cloud restore resolved. Your saved banks already matched. Only the finished journal was removed; the local backup was kept.';notice.hidden=false;}
  }
 }catch(error){/*R3:I:A584_CAUGHT*/;__boR4App("A584_CAUGHT");/*R3:E:A584_CAUGHT*/pauseCloudBoot(error);/*R3:I:A584_EXIT*/;__boR4App("A584_EXIT");/*R3:E:A584_EXIT*/return;}/*R3:I:A584_LEFT*/;__boR4App("A584_LEFT");/*R3:E:A584_LEFT*/
// Recover/validate slot metadata BEFORE models, controllers, rewards or default
// writes. Migration only adds the exact legacy backup and metadata; it never
// rewrites canonical Slot 1 progress just to create the other empty slots.
try{/*R3:I:A588_INIT*/;__boR4App("A588_INIT");/*R3:E:A588_INIT*/slotStore=SS.create({storage:localStorage,reuseRunPreflight:reuseCurrentRunPreflight,ending:NR,assertEndingLocks:assertNativeEndingLocks,onEndingPause:pauseNativeFeature,assertOwner:()=>{writerGuard.assert();nativeEndingPermit?.assert();}});const readOnly=writerGuard?.status().writable===false;if(localStorage.getItem(SS.JOURNAL_KEY)!==null)await slotLocks(()=>endingSourceLocks(slotStore.recoveryLocks(),()=>slotStore.initialize({readOnly})));else if(localStorage.getItem(SS.META_KEY)===null&&!readOnly&&navigator.locks?.request)await slotLocks(()=>slotStore.initialize());else slotStore.initialize({readOnly});/*R3:I:A588_INIT_DONE*/;__boR4App("A588_INIT_DONE");;__boR4App("A588_RECOVER_WAIT");/*R3:E:A588_INIT_DONE*/await recoverNativeFeature();/*R3:I:A588_RECOVER_DONE*/;__boR4App("A588_RECOVER_DONE");/*R3:E:A588_RECOVER_DONE*/rememberFreshTutorialGeneration();tableBoot('profile');/*R3:I:A588_CHOOSE_WAIT*/;__boR4App("A588_CHOOSE_WAIT");/*R3:E:A588_CHOOSE_WAIT*/if(!(await chooseStartupSlot()))/*R3:I:OPEN_A588_CHOOSE_EXIT*/{;__boR4App("A588_CHOOSE_EXIT");/*R3:E:OPEN_A588_CHOOSE_EXIT*/return;/*R3:I:CLOSE_A588_CHOOSE_EXIT*/};__boR4App("A588_CHOOSE_DONE");/*R3:E:CLOSE_A588_CHOOSE_EXIT*/}catch(error){/*R3:I:A588_CAUGHT*/;__boR4App("A588_CAUGHT");;__boR4App("A588_FAILURE_HANDLER");/*R3:E:A588_CAUGHT*/slotFailure(error);/*R3:I:A588_CAUGHT_EXIT*/;__boR4App("A588_CAUGHT_EXIT");/*R3:E:A588_CAUGHT_EXIT*/return;}
tableBoot('continue');
// Choice is settled before any player model or hosted-return reward is loaded.
/*R3:I:A590_WAIT*/;__boR4App("A590_WAIT");/*R3:E:A590_WAIT*/const guardedProfile=await readGuardedBootProfile();/*R3:I:A590_READ*/;__boR4App("A590_READ");/*R3:E:A590_READ*/if(!guardedProfile.ok)/*R3:I:OPEN_A590_EXIT*/{;__boR4App("A590_EXIT");/*R3:E:OPEN_A590_EXIT*/return;/*R3:I:CLOSE_A590_EXIT*/}/*R3:E:CLOSE_A590_EXIT*/profile=freshProfile();const savedProfile=guardedProfile.value;if(savedProfile){rememberSaveReadWitness();profile={...profile,...savedProfile};}else{profile.emerald=window.BOEmeraldProgress.startGB(null,'native-fresh-profile-v4');}for(const key of ['runs','wins','losses','hands','discards','cardsPlayed','cardsDiscarded','blinds','money','best','ante'])if(!Number.isFinite(profile[key])||profile[key]<0)profile[key]=0;if(!Array.isArray(profile.achievements))profile.achievements=[];for(const key of ['handCounts','deckWins','deckStakeWins','jokerStakeWins','challengeWins'])if(!profile[key]||typeof profile[key]!=='object'||Array.isArray(profile[key]))profile[key]={};for(const key of ['deckStakeWins','jokerStakeWins'])for(const [id,value]of Object.entries(profile[key]))if(!Number.isInteger(value)||value<0||value>9)delete profile[key][id];window.BOCollection?.normalize(profile);for(const [id,wins]of Object.entries(profile.deckWins))if(wins>0&&!Number.isInteger(profile.deckStakeWins[id]))profile.deckStakeWins[id]=0;/*R3:I:A590_DONE*/;__boR4App("A590_DONE");/*R3:E:A590_DONE*/
if(!savedProfile||!Object.prototype.hasOwnProperty.call(savedProfile,'originalDeckStakeWins'))delete profile.originalDeckStakeWins;originalStakeRecords();
if(window.BOStats)profile.advancedStats=window.BOStats.normalize(profile.advancedStats);
let statsClock=performance.now(),statsVisible=!document.hidden;
// Reconstruct the Arcade clock from this observer's actual increments, never
// from a value supplied by the live image at the fence. Tie it to an owned bank.
const arcadeVisibleClock=new WeakMap();
function flushVisibleTime(){
 const now=performance.now(),stats=statsVisible?profile.advancedStats:null;
 if(stats){
  const seconds=stats.visibleSeconds,elapsed=Math.max(0,now-statsClock)/1000;
  const raw=lastProfileWriteRaw??initialProfileRaw;
  if(!nativeCoreProjection&&ownedBankWitnessEstablished&&typeof raw==='string'){
   let w=arcadeVisibleClock.get(profile);
   if(!w||w.raw!==raw){w={raw,stats,owner:writerGuard,base:seconds,next:seconds};arcadeVisibleClock.set(profile,w);}
   if(w.stats===stats&&w.owner===writerGuard&&Number.isFinite(w.next)&&w.next>=0&&w.next===seconds&&Number.isFinite(elapsed))w.next+=elapsed;
   else w.next=null;
  }
  stats.visibleSeconds=(seconds||0)+elapsed;
 }
 statsClock=now;statsVisible=!document.hidden;
}
function arcadeVisibleSeconds(raw,live,base){
 const w=arcadeVisibleClock.get(live);
 if(w&&live===profile&&ownedBankWitnessEstablished&&w.owner===writerGuard&&w.raw===raw&&w.stats===live.advancedStats&&w.base===base&&raw===(lastProfileWriteRaw??initialProfileRaw))return w.next;
}
const savedRun=load(SAVE);try{validateCompanionProfile(profile);window.BOCompoundInterestReceipt.mirrors(profile,savedRun??null);if(savedRun&&E.validateRunVersion(savedRun))E.validateBankrollPair(savedProfile,savedRun);if(savedRun?._potionProfile?.progression?.xpDiscountSavings&&typeof savedRun._potionProfile.progression.xpDiscountSavings==='object')CS.validateMirrors(profile,savedRun);if(!ER||!FZ||!EF||!BJ||!window.BOEmeraldBlackjackActions||!window.BOEmeraldBlackjackUI||!window.BOEmeraldActions)throw new Error('Frenzy and Emerald modules are missing. Keep all website files together.');if(savedRun&&(!E.validateRunVersion(savedRun)||E.isLabMarked(savedRun)||!E.validateRunEvolution(savedRun)||['frenzy','_emeraldProfile','emeraldWorkshop','passiveMoney','chargeFrenzy'].some(k=>Object.prototype.hasOwnProperty.call(savedRun,k)))){if(!validRun(savedRun))throw new Error('The upgraded run save needs attention. No default run was loaded.');ER.recover(profile,savedRun)}else ER.recover(profile,null)}catch(error){slotFailure(error);return}if(savedRun&&Object.prototype.hasOwnProperty.call(savedRun,'wallet')&&(!RW||!RW.validate(savedRun.wallet))){slotFailure(new Error('Wallet save needs attention. Keep your data and backup; no default run was loaded.'));return}if(validRun(savedRun))run=savedRun;
 try{CS.bindRankRewards(profile,run);}catch(error){slotFailure(error);return;}
 // Validate potion ledgers independently. Broken new data must not erase legacy
// cash/progression, or be replaced with a free, empty potion ledger.
if(EI)try{interestSignature(profile)}catch(error){interestLedgerError=error.message}
if(PT){try{const oldRevision=Number.isSafeInteger(profile.potions?.revision)?profile.potions.revision:-1;profile.potions=recoverPotionLedger(profile.potions,run?.potions);const mirror=run?._potionProfile;if(mirror&&mirror.revision===profile.potions.revision&&mirror.revision>oldRevision){
 let safeInterest=!interestLedgerError;if(EI&&safeInterest)try{EI.validateProfile(profile);const stored=EI.normalize(profile.expInterest),mirrored=EI.normalize(mirror.expInterest);interestSignature(mirror,true);safeInterest=mirrored.revision>=stored.revision&&mirrored.totalXp>=stored.totalXp&&mirrored.lastTickAt>=stored.lastTickAt}catch(error){safeInterest=false;interestLedgerError=error.message}
 const typedStored=PG.costPolicy(profile.progression),typedMirrored=PG.costPolicy(mirror.progression),costMayPromote=!typedStored||(typedMirrored&&(mirror.progression.level>profile.progression.level||mirror.progression.xp>=profile.progression.xp));
  if(mirror.progression?.level===profile.progression?.level&&mirror.progression.totalXp>=profile.progression.totalXp){
   const stored=PG.readLevelInterest(profile.progression),mirrored=PG.readLevelInterest(mirror.progression);
   // Potion recovery is not authority to replace a level's locked choice.
   if(stored?.mode!==mirrored?.mode||stored?.mode==='reverse'&&(mirrored.units>stored.units||mirrored.units!==stored.units&&mirror.progression.xp<=profile.progression.xp)){
    slotFailure(Error('The PROFILE and RUN mirror disagree about this level’s interest choice. Keep both saves and their backups.'));return;
   }
  }
 if(!Object.hasOwn(profile,'compoundInterest')&&safeInterest&&costMayPromote&&mirror.progression&&mirror.progression.level>=(profile.progression?.level||1)&&mirror.progression.totalXp>=(profile.progression?.totalXp||0)&&(mirror.progression.faucet?.totalClaims||0)>=(profile.progression?.faucet?.totalClaims||0)){if(PG.costPolicy(profile.progression)||PG.costPolicy(mirror.progression))PG.validateCostMirror(profile,mirror);profile.progression=mirror.progression;if(Object.prototype.hasOwnProperty.call(mirror,'expInterest')){profile.expInterest=EI.normalize(mirror.expInterest);recoveredInterestSignature=interestSignature(profile)}}if(mirror.passiveXp&&(mirror.passiveXp.totalCreditedMs||0)>=(profile.passiveXp?.totalCreditedMs||0))profile.passiveXp=mirror.passiveXp}}catch(error){potionLedgerError=error.message||'The potion ledger is invalid.'}}
const previousStoredLevel=profile.progression?.level||1;profile.progression=PG?PG.normalize(profile.progression,playerXpConfig()):{level:1,xp:0,totalXp:0,cap:10};if(profile.progression.level>previousStoredLevel)queueLevelUp({fromLevel:previousStoredLevel,toLevel:profile.progression.level});
if(PX)profile.passiveXp=PX.normalize(profile.passiveXp);
const preferenceRead=readBootPreferences();if(!preferenceRead.ok)return false;const savedPrefs=preferenceRead.value;try{if(savedPrefs&&Object.prototype.hasOwnProperty.call(savedPrefs,'emeraldFollowing')&&typeof savedPrefs.emeraldFollowing!=='boolean'||savedPrefs&&Object.prototype.hasOwnProperty.call(savedPrefs,'blackjackColor')&&!['blue','purple','pink','red','orange','gold'].includes(savedPrefs.blackjackColor)||savedPrefs&&Object.prototype.hasOwnProperty.call(savedPrefs,'emeraldSkin')&&!['green','bronze','silver','gold','frost','shadow','rose','holo'].includes(savedPrefs.emeraldSkin))throw new Error('Emerald settings need attention. Your saved settings were not replaced.')}catch(error){slotFailure(error);return}if(savedPrefs)prefs={...prefs,...savedPrefs};prefs.xpDecimals=Number.isInteger(prefs.xpDecimals)&&prefs.xpDecimals>=0&&prefs.xpDecimals<=10?prefs.xpDecimals:5;prefs.level10Deal=prefs.level10Deal===true;prefs.handSortMode=prefs.handSortMode==='suit'?'suit':'rank';if(!savedPrefs?.audioVersion){prefs.sound=true;prefs.music=true;prefs.muted=false;prefs.audioVersion=1}prefs.sfxVolume=Math.max(0,Math.min(1,Number(prefs.sfxVolume)||0));prefs.musicVolume=Math.max(0,Math.min(1,Number(prefs.musicVolume)||0));window.BOAudio?.configure(effectiveAudioPrefs());viewLocale();
// A run mirror is the durable transaction boundary: cash and its market receipt
// share one localStorage write. A crash before the profile write cannot repay it.
if(SM){profile.stockMarket=SM.recover(profile.stockMarket,run?._stockMarket);if(run)run._stockMarket=profile.stockMarket}
initializeEconomy();
 if(run===savedRun&&run?.gold?.open&&goldPhases.includes(run.phase)&&!run.abandoned)try{
  const epoch=goldScope();if(epoch!==null)goldBoot={raw:goldSavedRaw(),owner:writerGuard,epoch,anchor:goldAnchor(run),at:Date.now()};
 }catch(_){goldBoot=null;}
// Retain the event's authoritative receipt even if a renderer briefly exposes a
// stale localStorage cache. Synchronous gameplay/settings writes must also stop.
window.addEventListener('storage',event=>{nativeCIStorageEvent(event);if(event.key===null||[PROFILE,SAVE,PROFILE+'.writer-lease.v1',window.BOSaveSlots?.META_KEY,window.BOSaveSlots?.JOURNAL_KEY,CS?.JOURNAL_KEY].includes(event.key))expansionHost?.cancelAudio();if(event.key!==PROFILE)return;try{const value=event.newValue===null?null:JSON.parse(event.newValue);if(companionCanonicalSignature!==null&&companionSignature(value)!==companionCanonicalSignature)foreignCompanionChange=true;if(ownedBankWitnessEstablished&&savedLegacyBatterySignature(value)!==legacyBatterySignature){foreignLegacyBatteryChange=true;}if(interestSignature(value)!==interestCanonicalSignature)foreignInterestChange=true}catch(_){foreignInterestChange=true;foreignCompanionChange=true;foreignLegacyBatteryChange=true;}});
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
// Derive descriptions from immutable base text, using the same pure audit as
// Settings. Only known listed effects and explicit chance phrases are changed:
// card ranks, rewards, prices and unrelated percentages must never be doubled.
function probabilityNumber(n){return String(Number(n.toFixed(8)))}
 function descriptionText(value,subject,baseline=false){let text=String(value??'');const key=typeof subject==='string'?subject:subject?.card?.enhancement||subject?.enhancement||subject?.id;if(run&&run.deckId==='yanma'&&key&&typeof E?.yanmaJokerDescription==='function'&&Array.isArray(E.jokers)&&E.jokers.some(x=>x&&x.id===key))text=E.yanmaJokerDescription(run,{id:key,description:text});if(key==='oops_all_sixes'){const exact=baseline?null:E.kartListedOdds(run,6);return text+(exact?' In this run, a favourable 1 in 6 becomes '+exact.text+' with all current boosts.':' e.g. 1 in 6 → 2 in 6 with one active copy, before player luck.');}if(!key||!E?.probabilityInfo)return text;const ids=key==='lucky'?['lucky_mult','lucky_money']:key==='wheel'?['wheel_boss']:key==='deadly_roulette'?['roulette_rare','roulette_legendary','roulette_bank','roulette_remove']:[key];if(key==='wheel')text=text.replace(/\b1 in 7 drawn cards are face down\b/,'1 in 7 chance for each drawn card to be face down');for(const row of E.probabilityInfo(baseline?undefined:run||undefined).listed||[])if(ids.includes(row.id))text=text.replace(new RegExp('\\b1 in '+row.denominator+'(?= chance\\b)','g'),row.oddsText??(probabilityNumber(row.numerator)+' in '+row.denominator));return text}
// Only the pure shared formatter may introduce effect-token markup.
function potionRichHTML(text,key,params,money=false){
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),effect=value=>window.BOEffectText?.html?window.BOEffectText.html(value):escape(value),source=String(text??'');
 if(!money)return effect(source);
 const moneyToken=/[+−-]?\$[+−-]?(?:\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)(?:e[+−-]?\d+|Qa|Qi|[KMBT])?/gi;
 let html='',start=0;for(const match of source.matchAll(moneyToken)){html+=effect(source.slice(start,match.index))+'<span class="money-amount">'+escape(match[0])+'</span>';start=match.index+match[0].length}return html+effect(source.slice(start));
}
function effectTextHTML(value){return window.BOEffectText?.html?window.BOEffectText.html(value):esc(value)}
function descriptionPieces(value,subject,baseline=false){const raw=String(value??''),canonical=descriptionText(raw,subject,baseline),original=raw.split('\n'),parts=canonical.split('\n');return parts.map((text,index)=>{const projection=original.length===parts.length?i18n?.projectDescription(original[index],text,subject):null;return projection||{text};});}
function localizedDescriptionText(value,subject,baseline=false){return descriptionPieces(value,subject,baseline).map(part=>part.text).join('\n')}
function descriptionTitleAttribute(value,subject,baseline=false){const parts=descriptionPieces(value,subject,baseline),part=parts.length===1&&parts[0].key?parts[0]:null;return 'title="'+esc(parts.map(x=>x.text).join('\n'))+'"'+(part?' data-i18n-title="'+esc(part.key)+'" data-i18n-params="'+esc(JSON.stringify(part.params))+'"':'')}
function descriptionHTML(value,subject,baseline=false){return descriptionPieces(value,subject,baseline).map(part=>part.key?'<span data-i18n-description="'+esc(part.key)+'" data-i18n-params="'+esc(JSON.stringify(part.params))+'">'+effectTextHTML(part.text)+'</span>':effectTextHTML(part.text)).join('\n')}
function deckDescriptionHTML(d,context=playerLevel()){if(d.unlockRank)return viewCopy('catalog.decks.'+d.id+'.description',d.description);const enhanced=typeof context==='number'?context>=45:!!context?.deckProfile;if(!enhanced)return descriptionHTML(E.deckDescription(d.id,context),d,true);const key='expansion.deck.'+d.id,text=i18n?.t(key);return '<span data-i18n-description="'+esc(key)+'">'+effectTextHTML(text&&text!==key?text:E.deckDescription(d.id,context))+'</span>'}
function pokerHandLevelHTML(level,name){if(!Number.isInteger(level)||level<1)return '';return '<span class="poker-hand-level" data-hand-level="'+level+'" data-level-color="'+Math.min(level,7)+'">'+viewSpan(name==='Flush+1'||name==='Straight+1'?'uiC.hand.levelShort':'uiC.hand.level',(name==='Flush+1'||name==='Straight+1'?'Lvl ':'Level ')+level,{n:level})+'</span>'}
function pokerHandBaseHTML(key,level){
 const h=E.hands?.[key];if(!h||!Number.isInteger(level)||level<1)return '';
 const chips=h[1]+h[3]*(level-1),mult=h[2]+h[4]*(level-1);
 return `<span class="poker-hand-base" ${viewAttribute('aria-label','uiC.hand.base','Base '+chips+' Chips times '+mult+' Mult',{chips,mult})}><span class="base-hand-chips" data-base-chips="${chips}">${viewSpan('uiC.hand.chips',fmt(chips)+' Chips',{n:fmt(chips)})}</span><span aria-hidden="true">×</span><span class="base-hand-mult" data-base-mult="${mult}">${fmt(mult)} Mult</span></span>`;
}
function roundMostPlayedHTML(){const entries=Object.entries(run?.roundTypes||{}).filter(([key,count])=>handNames[key]&&Number.isInteger(count)&&count>0);if(!entries.length)return '<p class="round-most-played">Most played this round: not tracked in this save.</p>';const count=Math.max(...entries.map(([,n])=>n)),leaders=entries.filter(([,n])=>n===count);return '<div class="round-most-played"><p>Most played this round</p>'+leaders.map(([key])=>'<div>'+esc(viewName(handNames[key]))+' '+pokerHandLevelHTML(run.levels?.[key])+'</div>').join('')+'<p class="round-most-played-count">Played '+count+' '+(count===1?'time':'times')+(leaders.length>1?' each · tied':'')+'</p></div>'}
function playerLevel(){return profile.progression?.level||1}
// Level 20 is cumulative, cosmetic and keyed to the actual profile, never the
// run's cached level or Level 30's independent enhanced-ui flag.
function syncLevel20Polish(){const enabled=playerLevel()>=20;document.body.classList.toggle('level20-polish',enabled);return enabled}
// Level34 adds only static colour luster; never game stats, cached run levels or survey styling.
function syncLevel34Shine(){const level=playerLevel(),enabled=Number.isInteger(level)&&level>=34&&level<=100&&!surveyViewActive();document.body.classList.toggle('level34-shine',enabled);document.body.classList.toggle('level50-table-polish',enabled&&level>=50);return enabled}
function syncLevel41Light(){const level=playerLevel(),enabled=Number.isInteger(level)&&level>=41&&level<=100&&!surveyViewActive();document.body.classList.toggle('level41-light',enabled);return enabled}
// Read-only palette: scoped to the main table and its deck landing page.
function syncCasinoTier(){
 const l=playerLevel(),d=document.body.dataset;
 const active=slotChosen&&!cloudRestoring&&!saveReadBlocked&&!conductPaused&&!surveyViewActive()&&!storyEndingActive()&&
   (page==='game'||page==='home'&&tab==='decks');
 const tier=active?(l===1?'deserted':l<10?'':l<20?'timber':l<30?'copper':l<50?'velvet':'private'):'';
 if(tier){if(d.casinoTier!==tier)d.casinoTier=tier;}else if(d.casinoTier!==undefined)delete d.casinoTier;
}
function syncGamePolish61(){syncCasinoTier();const level=playerLevel(),enabled=Number.isSafeInteger(level)&&level>=61&&level<=100&&!surveyViewActive();document.body.classList.toggle('game-polish61',enabled);document.documentElement.classList.toggle('game-polish61',enabled);document.body.dataset.gameSurface=page==='game'?'balatro':tab;document.body.dataset.deck=page==='game'&&run?String(run.deckId||''):'';return enabled}
function syncCleanGameUI(){const enabled=page==='game'&&!!run&&playerLevel()>=3,changed=document.body.classList.contains('clean-game-ui')!==enabled;document.body.classList.toggle('clean-game-ui',enabled);const grid=$('#app .game-grid');if(grid){grid.classList.toggle('clean-table',enabled);const controls=grid.querySelector('.table-subnav');if(page==='game'&&controls&&controls.classList.contains('clean-controls')!==enabled)controls.outerHTML=tableControls()}if(changed)movingPanels?.refresh();return enabled}
const moneyToken=/[+−-]?\$[+−-]?(?:\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)(?:e[+−-]?\d+|Qa|Qi|[KMBT])?/gi;
const moneySkip='script,style,input,textarea,select,svg,math,.sm-multi,.sm-dock,[contenteditable]:not([contenteditable="false"]),.money-amount,[data-bankroll-bank]';
function decorateMoney(root){
 // Only the Level20 cosmetic scan is skipped; economic values and clocks are unchanged.
 if(document.documentElement.classList.contains('fps-boost'))return 0;
 if(!syncLevel20Polish()||!root||![1,9,11].includes(root.nodeType)||root.nodeType===1&&root.closest(moneySkip))return 0;
 // Bounded, explicit render roots only. Reject whole excluded subtrees; leave
 // existing tokens, text, handlers, focus and running animations untouched.
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:node=>node.nodeType===1?(node.matches(moneySkip)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_SKIP):node.nodeValue.includes('$')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT}),pending=[];let node,count=0;
 while(node=walker.nextNode()){const matches=[...node.nodeValue.matchAll(moneyToken)];if(matches.length)pending.push({node,matches})}
 for(const {node,matches}of pending){const text=node.nodeValue,fragment=document.createDocumentFragment();let start=0;for(const match of matches){if(match.index>start)fragment.append(document.createTextNode(text.slice(start,match.index)));const amount=document.createElement('span');amount.className='money-amount';amount.textContent=match[0];fragment.append(amount);start=match.index+match[0].length;count++}if(start<text.length)fragment.append(document.createTextNode(text.slice(start)));node.replaceWith(fragment)}
 return count;
}
// Scoring and potion refreshes create their own DOM between app renders.
// Format raw text only, escaping every segment via the unchanged pure effect
// formatter (never regex over HTML), with the same semantic money treatment.
function moneyEffectTextHTML(value){if(playerLevel()<20||document.documentElement.classList.contains('fps-boost'))return effectTextHTML(value);const text=String(value??'');let html='',start=0;for(const match of text.matchAll(moneyToken)){html+=effectTextHTML(text.slice(start,match.index))+'<span class="money-amount">'+esc(match[0])+'</span>';start=match.index+match[0].length}return html+effectTextHTML(text.slice(start))}
function decorateMotionMoney(){for(const root of document.querySelectorAll('.fx-floating'))decorateMoney(root)}
function playerBuffs(){return PG?PG.buffs(playerLevel()):{music:false,interest:false,jokerBaseSlots:3,themes:false,casinoTrack:false,bossDisable:false,faucet:false}}
function fmt(n){const value=Number(n)||0;if(PG){const canonical=PG.format(value,playerLevel());return window.BOI18nAuthored?.numberText?.(canonical)??canonical}return window.BOI18nAuthored?.number(value,{maximumFractionDigits:2})??value.toLocaleString('en-US',{maximumFractionDigits:2})}
function fmtParameter(n){const value=Number(n)||0,H=window.BOI18nAuthored;if(PG){const canonical=PG.format(value,playerLevel());return H?.numberParameter?.(canonical)??canonical}const canonical=value.toLocaleString('en-US',{maximumFractionDigits:2,useGrouping:false});return H?.numberParameter?.(canonical,{group:true})??fmt(n)}
// Ordinary Bank never abbreviates away a cent. Expand the stored number's
// shortest decimal text, retaining genuine legacy subcents without rounding it.
function fmtBank(n){
 const value=Number(n)||0,negative=value<0,parts=String(Math.abs(value)).toLowerCase().split('e'),digits=parts[0].replace('.',''),point=(parts[0].split('.')[0].length)+Number(parts[1]||0);
 const text=point<=0?'0.'+'0'.repeat(-point)+digits:point>=digits.length?digits+'0'.repeat(point-digits.length):digits.slice(0,point)+'.'+digits.slice(point),split=text.split('.');
 return (negative?'-':'')+split[0].replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+(split[1]||'').padEnd(2,'0');
}
// Display-only XP rounding; never feed rounded text back into progression or income.
function xpDecimals(){return playerLevel()>=18&&Number.isInteger(prefs.xpDecimals)&&prefs.xpDecimals>=0&&prefs.xpDecimals<=10?prefs.xpDecimals:5}
function fmtXp(n){return fmt(Number(Number(n).toFixed(xpDecimals())))}
function fmtXpParameter(n){const value=Number(Number(n).toFixed(xpDecimals()));return PG?fmtParameter(value):fmt(value)}
// Only native Royal hand/result prefixes are projected; canonical saved logs stay English.
function royalHandNameHTML(name){return name==='Royal Flush'?'<span data-i18n="catalog.hands.royalFlush.name">'+esc(i18n?.t('catalog.hands.royalFlush.name')||name)+'</span>':esc(name)}
const colourfulPairCopy='{hand} · Complementary Pair ×{n}';
function colourfulHandLabel(p){
 const name=p.name,key=name==='Royal Flush'?'royalFlush':p.key;
 const hand=viewText('catalog.hands.'+key+'.name',name),n=window.BOI18nAuthored?.numberText?.(String(1.5**p.colourfulPairs))??String(1.5**p.colourfulPairs);
 return viewText('uiC.ranks.complementaryPair',colourfulPairCopy,{hand,n});
}
function scoredHandNameHTML(p){return p.colourfulPairs?esc(colourfulHandLabel(p)):royalHandNameHTML(p.name)}
function royalScoreLineHTML(value){const text=formatLogLine(value);return /^Royal Flush(?= level [0-9]+: |: )/.test(text)?royalHandNameHTML('Royal Flush')+effectTextHTML(text.slice(11)):effectTextHTML(text)}
function formatLogLine(value){const text=String(value??'').replace(/\bEmerald(?= battery\b)/g,companionName());return playerLevel()<7?text:text.replace(/\b\d{4,}(?:\.\d+)?\b/g,n=>fmt(Number(n)))}
function probabilityStatistics(present=null){
  if(!E.probabilityInfo)return {title:'Chances',note:'The probability audit is not available in this build.',rows:[]};
  const info=E.probabilityInfo(run||undefined,playerLevel()),rows=[],pct=n=>Number.isFinite(n)?(n*100).toLocaleString('en-US',{maximumFractionDigits:4})+'%':'Not available';
  const rendering=typeof present==='function',htmlRows=[],H=window.BOI18nAuthored,numeric=value=>value&&typeof value==='object'&&value.kind==='authored-number'&&typeof value.source==='string'&&typeof value.group==='boolean'&&typeof value.percent==='boolean',copy=(key,canonical,params={})=>H&&typeof H.sourceSpan==='function'&&window.BOI18nCatalogs?.['en-US']?.[key]===canonical?H.sourceSpan(key,canonical,params):esc(canonical.replace(/\{([^}]+)\}/g,(match,name)=>Object.hasOwn(params,name)?source(params[name]):match)),scalar=(canonical,options={})=>H?.numberParameter?.(canonical,options)??String(canonical),source=value=>numeric(value)?value.source:String(value),numberText=value=>numeric(value)?(H?.numberText?.(value.source,{group:value.group,percent:value.percent})??value.source):String(value),numberHTML=value=>copy('uiC.numeric.value','{value}',{value}),percentHTML=canonical=>canonical==='Not available'?copy('uiC.chance.unavailable','Not available'):numberHTML(scalar(canonical,{percent:true}));
  const rowHTML=(label,value,note)=>'<div class="stat-box"><small>'+label+'</small><strong>'+value+'</strong>'+(note?'<small class="stats-note">'+note+'</small>':'')+'</div>',add=(record,render)=>{rows.push(record);if(rendering)htmlRows.push(render())};
  const active=fmtParameter(info.activeOops);
  add({label:'Active Oops! All 6s',value:numberText(active),note:'Each active physical copy: ×2. Inspecting this page does not roll RNG.'},()=>rowHTML(copy('uiC.chance.label.activeOops','Active Oops! All 6s'),numberHTML(active),copy('uiC.chance.note.activeOops','Each active physical copy: ×2. Inspecting this page does not roll RNG.')));
  const luckBand=info.playerLuckMultiplier>=1.375?2:info.playerLuckMultiplier>1?1:0,luckValue=luckBand===2?'+37.5% (×1.375)':luckBand===1?'+25% (×1.25)':'Base (×1)';
  add({label:'Player luck',value:luckValue,note:'Level17 gives ×1.25; Level57 adds relative ×1.10 = ×1.375. Collection keeps base odds.'},()=>rowHTML(copy('uiC.chance.label.playerLuck','Player luck'),luckBand===2?copy('uiC.chance.luck.high','+{percent} (×{multiplier})',{percent:scalar('37.5%',{percent:true}),multiplier:scalar('1.375')}):luckBand===1?copy('uiC.chance.luck.mid','+{percent} (×{multiplier})',{percent:scalar('25%',{percent:true}),multiplier:scalar('1.25')}):copy('uiC.chance.luck.base','Base (×{multiplier})',{multiplier:scalar('1')}),copy('uiC.chance.note.playerLuck','Level17 gives ×1.25; Level57 adds relative ×1.10 = ×1.375. Collection keeps base odds.')));
  const multiplier=probabilityNumber(info.multiplier);
  add({label:'Listed-probability multiplier',value:'×'+multiplier,note:'Player luck × active Oops total × active Luck potion × Lucky Joker. Proc odds cap at 100%; potion drops cap at 50% and Boss Disabler stays fixed at 5%. Shop rarity and editions are unchanged.'},()=>rowHTML(copy('uiC.chance.label.multiplier','Listed-probability multiplier'),copy('uiC.stats.multiplier','×{value1}',{value1:scalar(multiplier)}),copy('uiC.chance.note.multiplier','Player luck × active Oops total × active Luck potion. Proc odds cap at 100%; potion drops cap at 50% and Boss Disabler stays fixed at 5%. Shop rarity and editions are unchanged.')+' '+esc('Lucky Joker also multiplies these odds.')));
  const stageOdds=[['Lucky Joker bonus','+'+info.luckyBonusPercent.toFixed(2)+'%','Each active copy adds 10.00 percentage points to its own listed-luck multiplier.'],['Super-Critical Joker',pct(info.superCritEffective),'×6 Mult on a scoring card that did not already crit. Base: '+pct(info.superCritBase)+'.'],['Cinema Night','10%','Fixed per new eligible offer; not multiplied by listed luck.'],['Deadly Roulette run loss',pct(1/7),'Fixed per Blind start; checked first, regardless of listed luck. Fairy rescue is allowed.']];
  for(const [label,value,note] of stageOdds)add({label,value,note},()=>rowHTML(esc(label),esc(value),esc(note)));
  const listedLabels={"lucky_mult":"Lucky +20 Mult","lucky_money":"Lucky $20","glass":"Glass break","wheel_of_fortune":"Wheel of Fortune success","space_joker":"Space Joker","eight_ball":"8 Ball","reserved_parking":"Reserved Parking","business_card":"Business Card","bloodstone":"Bloodstone","critical_joker":"Critical Joker CRIT","hallucination":"Hallucination","gros_michel":"Gros Michel extinction","cavendish":"Cavendish extinction","wheel_boss":"The Wheel face down"};
   for(const x of info.listed||[]){
     if(x.oddsText){const note='Base 1 in '+x.denominator+'. Current odds apply native luck first, then Kart place once.';add({label:x.label,value:x.oddsText,note},()=>rowHTML(esc(x.label),esc(x.oddsText),esc(note)));continue;}
     const value=pct(x.effective),numerator=probabilityNumber(x.numerator),denominator=x.denominator,baseline=pct(x.baseline),note='Current '+numerator+' in '+denominator+'; base 1 in '+denominator+' ('+baseline+'). Random streaks are normal; it is not a guaranteed success every N tries.';
    add({label:x.label,value,note},()=>{let label=esc(x.label);if(Object.hasOwn(listedLabels,x.id)&&listedLabels[x.id]===x.label)label=x.id==='lucky_money'?copy('uiC.chance.luckyMoney.prefix','Lucky ')+copy('uiC.chance.luckyMoney.amount','$20').replace(/^<span(?=[ >])/,'<span class="money-amount"'):copy('uiC.chance.listed.'+x.id,x.label);const noteHTML=Number.isFinite(x.numerator)&&Number.isFinite(denominator)&&Number.isFinite(x.baseline)?copy('uiC.chance.listedNote','Current {numerator} in {denominator}; base 1 in {denominator} ({baseline}). Random streaks are normal; it is not a guaranteed success every N tries.',{numerator:scalar(numerator),denominator:scalar(String(denominator)),baseline:scalar(baseline,{percent:true})}):esc(note);return rowHTML(label,percentHTML(value),noteHTML)});
  }
  const names={"negative":"Negative","poly":"Polychrome","holo":"Holographic","foil":"Foil","base":"Base","common":"Common","uncommon":"Uncommon","rare":"Rare"},enumHTML=key=>Object.hasOwn(names,key)?copy('uiC.chance.enum.'+key,names[key]):esc(names[key]||key);
  for(const [key,value]of Object.entries(info.rarity||{})){const percentage=pct(value);add({label:'Ordinary random Joker: '+(names[key]||key),value:percentage,note:'Forced-rarity effects and eligible-card pools have separate rules.'},()=>rowHTML(copy('uiC.chance.rarityPrefix','Ordinary random Joker: ')+enumHTML(key),percentHTML(percentage),copy('uiC.chance.rarityNote','Forced-rarity effects and eligible-card pools have separate rules.')))}
  for(const [label,values,key]of [['Shop Joker edition',info.shopJokerEditions,'shop'],['Standard Pack edition',info.standardCardEditions,'standard'],['Wheel/Aura successful edition choice',info.wheelEditions,'wheel']])for(const [id,value]of Object.entries(values||{})){const percentage=pct(value);add({label:label+' · '+(names[id]||id),value:percentage},()=>rowHTML(copy('uiC.chance.edition.'+key,label)+esc(' · ')+enumHTML(id),percentHTML(percentage)))}
  for(const [key,value]of Object.entries(info.stickers||{}))if(typeof value==='number'){const percentage=pct(value);add({label:'Current-stake offer sticker · '+key,value:percentage,note:'Eternal/Perishable are mutually exclusive; Rental can stack. Eligibility restrictions apply.'},()=>rowHTML(copy('uiC.chance.stickerPrefix','Current-stake offer sticker · ')+esc(key),percentHTML(percentage),copy('uiC.chance.stickerNote','Eternal/Perishable are mutually exclusive; Rental can stack. Eligibility restrictions apply.')))}
  for(const x of info.packs||[]){const percentage=pct(x.probability);add({label:'Random shop pack · '+x.id,value:percentage},()=>rowHTML(copy('uiC.chance.packPrefix','Random shop pack · ')+esc(x.id),percentHTML(percentage)))}
  const note=Array.isArray(info.notes)?info.notes.join(' '):String(info.notes||'');
  if(rendering)present('<section class="panel stats-panel"><h3>'+copy('uiC.chance.title','Verified chance math')+'</h3>'+(note?'<p class="build-note">'+copy('uiC.chance.engineNote',note)+'</p>':'')+'<div class="stat-grid">'+htmlRows.join('')+'</div></section>');
  return {title:'Verified chance math',rows,note};
}
function faucetStatsSnapshot(html,f){
 // The existing Statistics row remains a snapshot, not another clock. Update
 // only its value, using the authored label key (not locale-dependent text).
 try{
  const ui=window.BOLevelUI,ms=f?.remainingMs;
  if(typeof ui?.faucetRemainingText!=='function'||!Number.isFinite(ms)||ms<=0||ms>=60000)return html;
  const view=document.createElement('template');view.innerHTML=html;
  const [label,duplicate]=view.content.querySelectorAll('.stat-box>small>[data-i18n="aux.stats.935b7d167ac3"]');
  if(duplicate)return html;
  const value=label?.parentElement.nextElementSibling;
  if(value?.tagName!=='STRONG')return html;
  value.textContent=ui.faucetRemainingText(ms);const step=ui.faucetFinalStep(f);if(step!==null)value.dataset.faucetFinalStep=step;
  return view.innerHTML;
 }catch(_){return html}
}
function detailedStats(section='overview'){
 if(!attentiveFeatureEnabled('statistics')){toast('Statistics are disabled in feature settings. Your run records are kept.');return}flushVisibleTime();if(!window.BOStats){modal('Statistics','<p>Detailed statistics are unavailable.</p>');return}
 let probabilityHTML=null,faucetSnapshot;
 const progression=section==='progression'?{...PG,faucetInfo:(...args)=>(faucetSnapshot=PG.faucetInfo(...args))}:PG;
 const html=window.BOStats.render({profile,run,engine:E,progression,format:(n,decimals=2)=>fmt(Number.isInteger(n)?n:Number(n.toFixed(decimals))),formatParameter:(n,decimals=2)=>fmtParameter(Number.isInteger(n)?n:Number(n.toFixed(decimals))),section,levelRules:{...LEVEL_RULES,playerXpConfig:playerXpConfig()},passiveInfo:PX?PX.status(profile,Date.now(),playerXpConfig()):null,probabilityInfo:probabilityStatistics(html=>{probabilityHTML=html}),probabilityRender:()=>probabilityHTML,potionInfo:potionInfo()});
 modal('Detailed statistics',faucetStatsSnapshot(html,faucetSnapshot));
}
 function passiveMoneyEligible(phase){
 try {
   slotIdle(phase);
   return !!slotChosen&&!E.kartGrid(run)&&!saveReadBlocked&&!conductPaused&&!animating&&!slotBusy&&!customImageBusy&&!cloudBusy&&!cloudRestoring&&!cloudPending&&!passivePolling&&!movingPanels?.status().editing&&!surveyViewActive()&&$('#overlay')?.hidden===true&&writerGuard?.canWrite()===true;
 }catch(_){return false}
}
 function copyPassiveMoneyFields(target,next){
  target.money=next.money;target.stats.moneyEarned=next.stats.moneyEarned;target.passiveMoney=next.passiveMoney;
 }
 function passiveMoneyCompletedRun(r){
   return r?.phase==='won'&&r.ante===8&&r.blindIndex===2&&!r.endless||
     r?.phase==='boss-rush-won'&&r.version===2&&r.runMode?.id==='boss-rush'&&r.runMode.cleared===5&&r.ante===5&&r.round===5&&r.blindIndex===2&&!r.endless;
 }
 function retiredPassiveMoneyCutoff(r,now){
   const at=r?._uiPassiveMoneyRetiredAt,s=r?.passiveMoney;
   return Number.isSafeInteger(at)&&at>s?.lastAt&&at<=now&&s.pausedAt==null&&r.abandoned!==true&&passiveMoneyCompletedRun(r)&&(r.phase!=='won'||r._uiOutcome==='won')?at:null;
 }
 function captureNativePassiveMoney(c,origin,retiring=false){
    const r=origin,s=r?.passiveMoney,level=playerLevel(),cutoff=retiredPassiveMoneyCutoff(r,c.at);
    // The ordinary fold must never calculate dollars for an open Kart run.
    if(E.kartOpen(r)||!PM||!s||powerBoundary||level<40||r.progressionEnabled!==true||r.playerLevel!==level||r.abandoned===true||
      (s.version===PM.BOOST_VERSION?s.base.endsAt-s.lastAt+s.sessionPausedMs-s.sessionBonusMs<=0:s.settled)||c.at<=s.lastAt||s.pausedAt!=null)return null;
   if(cutoff===null&&(!PM.PHASES.includes(r.phase)||!window.BOFeaturePower?.enabled(profile,prefs,'passiveMoney')))return null;
   confirmedPowerPreferences();
   const speed=cutoff===null&&level>=50&&profile.gameSpeed&&c.at<=profile.gameSpeed.activeUntil+2500;
   return {id:r._uiId,phase:cutoff===null?r.phase:'cashout',state:JSON.stringify(s),level,at:cutoff??c.at,events:JSON.stringify(profile.emeraldPokerEvents),retiring,origin:r,speed,interest:E.bankrollInterestLedger(r),cutoff};
 }
 function elapsedPassiveMoney(c,r){
   if(JSON.stringify(r.passiveMoney)!==c.state||JSON.stringify(profile.emeraldPokerEvents)!==c.events)return null;
   const source={_uiId:c.id,phase:c.phase,money:r.money,stats:{moneyEarned:r.stats.moneyEarned},passiveMoney:r.passiveMoney};
   const next=PM.pollElapsed(source,c.level,c.at,c.events===undefined?undefined:{pokerEvents:JSON.parse(c.events)});
   return next.result.ok&&next.result.changed&&(next.result.awardedCents>0||next.result.code==='settled')?next.run:null;
 }
 function foldNativePassiveMoney(frame,abandoning=false){
   const c=frame.moneyBoundary;if(!c)return;
   frame.moneyBoundary=null;
   const sameOrigin=c.id===run?._uiId,r=sameOrigin?run:c.retiring?c.origin:null;
   if(!r)return;
   // Preserve the original gameplay / exact Interest proof. A live origin
   // can finish this interval in its next compatible save. At a final Cash Out
   // persist ONLY the earned interval's end, never affect the frozen bill or
   // any original Bank-dependent refresh. An independent native pair pays it.
   if(sameOrigin&&!abandoning&&(c.cutoff===null&&c.phase==='cashout'&&c.interest!==null||E.bankrollInterestLedger(r)!==c.interest)){
    if(c.cutoff===null&&c.phase==='cashout'&&passiveMoneyCompletedRun(r)&&elapsedPassiveMoney(c,r))r._uiPassiveMoneyRetiredAt=c.at;
    return;
   }
   // Leave a live REAL bracket for the original controller. A terminal or
   // replaced origin can't preserve observation authority, but can save BASE.
   if(c.speed&&sameOrigin&&!abandoning&&PM.PHASES.includes(r.phase)&&r.abandoned!==true)return;
   const next=elapsedPassiveMoney(c,r);if(!next)return;
   if(!sameOrigin){
    // A real replacement discards the old Bank, never transfers it. Preserve
    // only earned lifetime income, once, in the native replacement pair.
    if(!hasRunMode(r))profile.money+=Math.max(0,next.stats.moneyEarned-r.stats.moneyEarned);
    return;
   }
    copyPassiveMoneyFields(r,next);if(c.cutoff!==null)delete r._uiPassiveMoneyRetiredAt;
   }
 const kartMoneyBoundaries=new WeakMap();
  function beginNativeMoneyPhase(c,intent,powerCut){
   if(nativeRewardLockScope===null||nativeGSMoneyPhase?.scope===nativeRewardLockScope||c.context!==featureContext())throw Error('The actual native Passive Money publication context is unavailable.');
    return nativeGSMoneyPhase=Object.freeze({scope:nativeRewardLockScope,owner:writerGuard,epoch:intent.epoch,intent,context:c.context,before:c.before,profile,run,powerCut});
 }
 function assertKartMoneyBoundary(gate,options){
   const b=kartMoneyBoundaries.get(gate),p=b?.phase;
   if(!p||p!==nativeGSMoneyPhase||nativeRewardLockScope!==p.scope||writerGuard!==p.owner||nativeRewardEpoch()!==p.epoch||featureContext()!==p.context||profile!==p.profile||run!==p.run||b.controller!==passiveMoneyController)throw Error('The original Kart money boundary changed.');
   assertNativeRewardIntent(p.intent);slotIdle(options);confirmedPowerPreferences();
   if(!slotChosen||saveReadBlocked||conductPaused||animating||slotBusy||customImageBusy||cloudBusy||cloudRestoring||cloudPending||passivePolling||movingPanels?.status().editing||surveyViewActive())throw Error('The original Kart money boundary is no longer writable.');
   return true;
 }
  function stageKartMoneyBoundary(snapshot,c,holder){
    const s=snapshot.run?.passiveMoney;
    if(!s||playerLevel()<40||s.pausedAt!=null||!window.BOFeaturePower.enabled(profile,prefs,'passiveMoney')){
      if(holder.kartReplacement)throw Error('The active old Kart work changed before the replacement.');
      return;
    }
   if(powerBoundary)throw Error('Wait for the original Passive Money power boundary.');
   const controller=passiveMoneyController;if(!controller)throw Error('The original Kart Passive Money controller is unavailable.');
    const b=holder.kartMoney={controller,replacement:!!holder.kartReplacement,phase:beginNativeMoneyPhase(c,holder.intent),stage:null,prepared:null,source:readKartMoneySource(snapshot.run),applied:false};
   const gate=Object.freeze({});kartMoneyBoundaries.set(gate,b);
    b.stage=controller.stageKartBoundary(gate,holder.kartReplacement?.token);const p=b.prepared=controller.prepareStage(b.stage);
   if(!p.result.ok)throw Error(p.result.reason||'Kart Passive Money could not close its original work interval.');
   if(!p.result.changed)return;
   if(JSON.stringify(snapshot.profile)!==p.beforeProfileJSON||JSON.stringify(snapshot.run)!==p.beforeRunJSON)throw Error('The original Kart work preimage changed.');
 }
 function readKartMoneySource(r){return JSON.stringify([r._uiId,r.phase,r.money,r.stats.moneyEarned,r.passiveMoney,r.kart??null,E.kartSpeedSource(r)]);}
  function applyKartMoneyBoundary(target,b){
   if(!b?.prepared?.result.changed)return;
   const p=b.prepared;
   if(b.applied||readKartMoneySource(target)!==b.source)throw Error('The original Kart money boundary cannot be repeated or repriced.');
   if(p.kart)E.kartPassiveClock(target,p.run.passiveMoney,p.prior);
   else copyPassiveMoneyFields(target,p.run);
    b.applied=true;
  }
  function applyKartReplacementIncome(snapshot,b){
    const old=snapshot.run,coins=old.kart.coins;
    applyKartMoneyBoundary(old,b);
    // Lifetime only, as on the ordinary fresh fold. The old Bank and race
    // purse/carry/cursor stay in the detached old RUN, never the constructor.
    if(old.kart.coins>coins)snapshot.profile.money+=(old.kart.coins-coins)/2;
  }
  function applyKartPurchaseMoney(r,frame,quote,kind,index,tender,clock){
    const b=frame?.kartMoney;
    if(!b?.prepared?.result.changed)return;
   // The original live/raw token and affordability have already been checked.
   // Credit old work at the old speed, then pay the exact admitted terms. Only
   // the financial postimage may have changed, never the consented price.
    applyKartMoneyBoundary(r,b);
    const next=E.purchaseQuote(r,kind,index,tender,clock);
    if(!next.affordable||['kind','index','price','cents','units','coins','source'].some(k=>!Object.is(next[k],quote[k])))throw Error('The original purchase terms changed at the Kart boundary.');
    // Apply the original time sample only AFTER exact money preimage replay.
    // It is not payable and does not participate in quote or speed terms.
    if(frame.kartClock)E.kartTime(r,frame.kartClock.ms);
 }
 function sealKartMoneyBoundary(b,r){if(b?.prepared?.result.changed){if(!b.applied)throw Error('The original action skipped its Kart money boundary.');b.controller.sealKartStage(b.stage,r);}}
  function assertKartMoneyStage(b){if(b?.prepared?.result.changed||b?.replacement&&b.prepared)b.controller.assertStage(b.stage,{nativeTransaction:true});}
  function publishKartMoneyBoundary(b,readback){if(b?.prepared?.result.changed||b?.replacement&&b.prepared)b.controller.publishStage(b.stage,readback);}
 function releaseKartMoneyBoundary(b,error){if(!b)return;if(b.stage)b.controller.discardStage(b.stage,error);if(nativeGSMoneyPhase===b.phase)nativeGSMoneyPhase=null;}
 function applyPassiveMoneyRun(next){
 // Exact complete-RUN durable readback already happened. Preserve the origin
 // object, native card aliases, stats object and every unrelated live field.
 copyPassiveMoneyFields(run,next);
}
 function paintPassiveMoneyBank(){
 if(page==='home')paintBankrollWatcher();
 if(page==='home'&&['blackjack','baccarat','high-low','poker'].includes(tab)&&run){const bank=$(tab==='blackjack'?'#blackjack-bank':tab==='poker'?'#poker-bank':'#chill-bank');if(bank){bank.textContent='$'+fmtBank(run.money);decorateMoney(bank)}return}
  if(page!=='game'||!run)return;
   if(E.kartLive(run)){
    const coins=$('[data-kart-coins]');if(coins){coins.textContent=Kart.countText(run.kart.coins);coins.dataset.purseFull=String(run.kart.coins===Kart.CAP);}
    window.BOAudio?.configure({kartTempo:E.kartSpeedSource(run)});
   }
 paintBankrollBalance();
 if(run.phase!=='shop')return;
 // Do not rebuild the app every cent: retain selected cards, chat/keyboard focus,
 // Moving panels and Emerald's running five-minute Auto Speak session.
 for(const button of document.querySelectorAll('#app button[data-action]')){
  const action=button.dataset.action,index=Number(button.dataset.index),shop=run.shop||{};
  const offer=action==='buy'||action==='buy-use'?shop.items?.[index]:action==='open-pack'?shop.packs?.[index]:action==='buy-voucher'?shop.voucher:null;
  if(offer){const kind=action==='buy-voucher'?'voucher':action==='open-pack'?'pack':'item';button.disabled=!!offer.sold||!E.shopOfferQuote(run,kind,index).affordable;}
   else if(action==='reroll')button.disabled=!E.rankFreeReroll(run)&&!E.momentumFreeReroll(run)&&!canAfford(shop.rerollCost);
 }
}
// Private view adapter only: never sync clocks, advance payouts or write from paint.
function bankrollForeground(){return document.visibilityState==='visible'&&!viewPageAway&&document.hasFocus()&&slotChosen&&!cloudRestoring&&!conductPaused&&!surveyViewActive();}
function bankrollGuideActive(){return !!profile?.nativeTutorial&&tutorialActive()||storyEndingActive();}
function bankrollWritableView(){return bankrollForeground()&&!saveReadBlocked&&storageOK&&!slotBusy&&!cloudBusy&&!cloudPending&&!customImageBusy&&!nativeFeatureBusy&&!animating&&!movingPanels?.status().editing&&!bankrollGuideActive()&&$('#overlay')?.hidden===true;}
function bankrollView(){
 let slot=null,context=null,ownerGood=false;
 try{if(slotChosen){const reset=localStorage.getItem(SU.RESET_KEY);slot=localStorage.getItem(SS.META_KEY);context=JSON.stringify([cloudSerial,reset,location.href]);ownerGood=!!slot&&reset===economyResetSignature&&writerGuard?.canWrite()===true&&!E.isLabMarked(run);}}catch(_){/* No trustworthy owner; never start or finish a build. */}
 const visible=bankrollForeground(),uncertain=nativeRewardHost?.status().paused===true;
 return {profile,run,owner:writerGuard,slot,context,visible,ownerGood,uncertain,level:playerLevel(),
  bankAllowed:viewAllowed('bank'),tips:viewAllowed('automaticTips')&&!storyEndingActive()&&!(storyEnrolled()&&profile.nativeQuietStory.quiet),effects:viewAllowed('effects'),
  motion:motionPreference()&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  sound:viewAllowed('sound')&&prefs.sound&&!prefs.muted&&prefs.sfxVolume>0,
  writable:ownerGood&&!!navigator.locks?.request&&!!nativeRewardHost?.bankrollCommand&&!nativeRewardHost.viewBusy()&&bankrollWritableView()};
}
// Display only: compare the quote-driving live data to the already-confirmed
// raw source. Data descriptors avoid invoking accessors or toJSON methods.
function bankrollInterestMatches(live,saved){
 let budget=70000;
 function equal(a,b,depth){
  if(--budget<0||depth>16)return false;
  if(b===null||typeof b!=='object')return Object.is(a,b);
  if(!a||typeof a!=='object')return false;
  const arr=Array.isArray(b),proto=Object.getPrototypeOf(a);
  if(arr?proto!==Array.prototype:proto!==Object.prototype&&proto!==null)return false;
  const keys=Object.keys(b),count=Reflect.ownKeys(a).length;
  if(count!==keys.length+(arr?1:0))return false;
  return keys.every(k=>{const d=Object.getOwnPropertyDescriptor(a,k);return d?.enumerable&&Object.hasOwn(d,'value')&&equal(d.value,b[k],depth+1);});
 }
 return equal(live,saved,0);
}
let bankrollInterestParsed={pRaw:null,rRaw:null,p:null,s:null};
function bankrollInterestSource(d){
 try{
  if(!d||nativeCoreProjection||page!=='game'||d.profile!==profile||d.run!==run||!run||d.owner!==writerGuard||d.ownerGood!==true||!d.writable||!d.visible||!d.bankAllowed||d.uncertain||!writerGuard?.canWrite()||nativeRewardHost?.status().paused||nativeRewardHost?.viewBusy())return null;
  const reset=localStorage.getItem(SU.RESET_KEY),meta=localStorage.getItem(SS.META_KEY);
  const journal=window.BONativeFeatureTransaction?.JOURNAL_KEY;
  if(!journal||localStorage.getItem(journal)!==null||localStorage.getItem(SS.CLOUD_JOURNAL_KEY)!==null||meta!==d.slot||reset!==economyResetSignature||d.context!==JSON.stringify([cloudSerial,reset,location.href]))return null;
  assertNativeJournalClear();
  const m=slotStore.read();if(m.slots[m.active-1].profileSeen!==true)return null;
  const pRaw=localStorage.getItem(PROFILE),rRaw=localStorage.getItem(SAVE);
  if(typeof pRaw!=='string'||typeof rRaw!=='string'||pRaw!==(lastProfileWriteRaw??initialProfileRaw)||rRaw!==(lastRunWriteRaw??initialRunRaw))return null;
  let p,s;if(bankrollInterestParsed.pRaw===pRaw&&bankrollInterestParsed.rRaw===rRaw){p=bankrollInterestParsed.p;s=bankrollInterestParsed.s;}else{p=JSON.parse(pRaw);s=JSON.parse(rRaw);bankrollInterestParsed={pRaw,rRaw,p,s};}
  if(!p||!s||!p.progression)return null;
  const pick=(o,k)=>{const f=Object.getOwnPropertyDescriptor(o,k);if(f&&(!f.enumerable||!Object.hasOwn(f,'value'))||!f&&k in o)throw Error('Non-data Bankroll view.');return f?.value;};
  const match=(live,saved,keys)=>keys.every(k=>bankrollInterestMatches(pick(live,k),saved[k]));
   if(!match(profile,p,['bankroll','nativeTutorial','bankrollInterest','playerRank'])||!match(pick(profile,'progression'),p.progression,['level']))return null;
  const keys=['_uiId','phase','round','money','deckId','seed','version','practiceOnly','kind','progressionEnabled','playerLevel','bankrollInterest','payout','metaCashoutInterest'];
  if(s.phase!=='cashout'){
   // No confirmed clock receipt means no enhanced estimate. A mutable live
   // forward clock is never substituted, even if its Potion ledger matches.
   keys.push('vouchers','jokers','foods','potions','potionNow');
  }
  if(!match(run,s,keys)||!bankrollWritableView())return null;
  if(s.phase!=='cashout'&&s.potions){
   const clock=s.potionNow??0,now=Date.now(),potions=window.BOPotions;
   // Detect a stale saved effect without substituting new terms into it.
   if(!potions||clock>now||!match(profile,p,['potions'])||!bankrollInterestMatches(s.potions,p.potions)||potions.effectsAt(s.potions,clock).interestDivisor!==potions.effectsAt(s.potions,now).interestDivisor)return null;
  }
    return E.bankrollInterestEstimate(s,p,CS.playerRank.read(p).tier);
 }catch(_){return null;}
}
/* Emerald Bankroll watcher: display only. */
var bankrollWatcherNode,bankrollWatcherAnchor;
function bankrollWatcherSource(){
 try{
  if(nativeCoreProjection||!profile||!run||!bankrollForeground()||!storageOK||saveReadBlocked||nativeFeatureBusy||blackjackWriteInFlight||slotBusy||customImageBusy||cloudBusy||cloudPending||powerBoundary||nativeRewardLockScope!==null||nativePendingPresentations.size||!nativeRewardHost||nativeRewardHost.status().paused===true||nativeRewardHost.viewBusy()||typeof navigator.locks?.request!=='function')return null;
  // Confirm the bound native banks before looking at either live driving field.
  const reset=localStorage.getItem(SU.RESET_KEY),meta=localStorage.getItem(SS.META_KEY),journal=window.BONativeFeatureTransaction?.JOURNAL_KEY;
  if(!meta||reset!==economyResetSignature||!journal||localStorage.getItem(journal)!==null||localStorage.getItem(SS.CLOUD_JOURNAL_KEY)!==null||localStorage.getItem('danis-table.manual-recovery.journal.v1')!==null)return null;
  const m=slotStore.read();if(m.slots[m.active-1].profileSeen!==true)return null;
  const pRaw=localStorage.getItem(PROFILE),rRaw=localStorage.getItem(SAVE),settings=localStorage.getItem(SETTINGS);
  if(typeof pRaw!=='string'||typeof rRaw!=='string'||pRaw!==(lastProfileWriteRaw??initialProfileRaw)||rRaw!==(lastRunWriteRaw??initialRunRaw)||settings!==nativeSettingsWitness)return null;
  const p=JSON.parse(pRaw),s=JSON.parse(rRaw),level=p?.progression?.level;
  if(!Number.isInteger(level)||level<10||level>100||!s||typeof s._uiId!=='string'||!s._uiId||typeof s.phase!=='string'||!s.phase||!Number.isFinite(s.money)||E.isLabMarked(s)||s.progressionEnabled===false||s.abandoned===true)return null;
  if(window.BOBankroll?.view(p,0).levels.interest!==5)return null;
  const pick=(o,k)=>{const d=Object.getOwnPropertyDescriptor(o,k);if(d&&(!d.enumerable||!Object.hasOwn(d,'value'))||!d&&k in o)throw Error('Non-data Bankroll view.');return d?.value;};
  const match=(live,saved,keys)=>keys.every(k=>bankrollInterestMatches(pick(live,k),saved[k]));
  if(!match(profile,p,['bankroll','emerald','nativeTutorial','nativeQuietStory'])||!match(pick(profile,'progression'),p.progression,['level'])||!match(run,s,['_uiId','money','phase','deckId','seed','round','version','practiceOnly','kind','progressionEnabled','abandoned']))return null;
  // Both durable and current display policy must allow the actual table. The
  // card frame may be animating; that is not a pending native publication.
  const policy=JSON.parse(settings??'{}'),savedView=VO.read(policy),view=tabView(tab);
  if(!window.BOFeaturePower.enabled(p,policy,'cardGames')||!VO.enabled(savedView,level,'bank')||view&&!VO.enabled(savedView,level,view))return null;
  if(bankrollGuideActive()||!attentiveTabEnabled(tab)||!viewAllowed('bank')||view&&!viewAllowed(view)||writerGuard?.canWrite()!==true||!cardFrameEligible(tab))return null;
  if(tab==='strict-poker'?level<50||!expansionHost:tab==='poker'?!pokerActions||!pokerUnlocked():tab==='blackjack'?!blackjackActions||!blackjackUnlocked():!chillActions||!chillUnlocked())return null;
  return {money:s.money};
 }catch(_){return null;}
}
let bankrollWatcherVisibility=new WeakMap();
function bankrollWatcherVisible(target){
 if(!target?.isConnected)return false;
 const cached=bankrollWatcherVisibility.get(target);if(cached!==undefined)return cached;
 let visible=true;
 for(let node=target;node;node=node.parentElement){
  if(node.hidden||node.inert||node.hasAttribute('inert')||node.getAttribute('aria-hidden')?.toLowerCase()==='true'){visible=false;break}
  const style=window.getComputedStyle(node);if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||style.contentVisibility==='hidden'){visible=false;break}
 }
 bankrollWatcherVisibility.set(target,visible);return visible;
}
window.addEventListener('resize',()=>{bankrollWatcherVisibility=new WeakMap()});
function clearBankrollWatcher(){bankrollWatcherNode?.remove();bankrollWatcherNode=bankrollWatcherAnchor=null;}
function paintBankrollWatcher(){
 try{
  if(page!=='home'||!bankrollForeground())return clearBankrollWatcher();
  const strict=tab==='strict-poker';let anchorClass,bankId;
  switch(tab){
   case 'blackjack':anchorClass='.blackjack-bank-row';bankId='#blackjack-bank';break;
   case 'baccarat':case 'high-low':anchorClass='.chill-bank';bankId='#chill-bank';break;
   case 'poker':anchorClass='.poker-bank';bankId='#poker-bank';break;
   case 'strict-poker':anchorClass='.strict-disclosure';break;
   default:return clearBankrollWatcher();
  }
  const app=$('#app'),home=app?.querySelector('#home-content'),root=home?.querySelector('#emerald-'+tab+'-table'),anchor=root?.querySelector(anchorClass),target=strict?anchor:anchor?.querySelector(bankId);
  if(!anchor||anchor.parentElement!==root||!bankrollWatcherVisible(target))return clearBankrollWatcher();
  const source=bankrollWatcherSource();if(!source)return clearBankrollWatcher();
  const money=source.money,mood=money<10?'Calm':money<25?'Cheery':money<75?'Bright':'Beaming',caption=(strict?'Run Bank: $'+fmtBank(money)+' · ':'')+'Bankroll · '+mood;
  if(bankrollWatcherAnchor!==anchor||anchor.nextElementSibling!==bankrollWatcherNode||!bankrollWatcherNode?.isConnected){
   clearBankrollWatcher();const node=document.createElement('p');node.className='bankroll-emerald-watcher';node.textContent=caption;anchor.after(node);bankrollWatcherAnchor=anchor;bankrollWatcherNode=node;
  }else if(bankrollWatcherNode.textContent!==caption)bankrollWatcherNode.textContent=caption;
 }catch(_){clearBankrollWatcher();}
}
function currentBankrollCancelControl(el){
 const bank=page==='game'?$('#app [data-bankroll-bank]'):null;
 return !!bank&&el?.ownerDocument===document&&el.isConnected&&bank.querySelector('[data-bankroll-builds] [data-bankroll-cancel]')===el&&!el.closest('[hidden],[inert]');
}
function renderBankroll(){
 if(nativeCoreProjection)return;
 if(!bankrollUI&&window.BOBankroll&&window.BOBankrollUI&&profile)bankrollUI=window.BOBankrollUI.create(window.BOBankroll,{
  get:bankrollView,bank:()=>page==='game'?$('#app [data-bankroll-bank]'):null,now:Date.now,monotonic:()=>performance.now(),
  every:fn=>setInterval(fn,1000),stop:id=>clearInterval(id),estimate:s=>E.moneyInterestEstimate(s),interestAdvice:d=>bankrollInterestSource(d),notify:toast,
  materials:materialsRead,
   refund:view=>bankrollPayment.refundFor(localStorage.getItem(bankrollPayment.PAID_KEY),featureContext(),view),
   command:(command,signal,control)=>{bankrollIntentRuns.set(signal,{id:run?._uiId??null,kind:command.kind,control});return nativeRewardHost.bankrollCommand(command,{...nativeRewardOrigin(),signal}).then(ack=>{if(ack.committed)try{paintMaterials();}catch(error){console.warn('Materials display:',error.message);}return ack;});},
  money:(dir,n,tier=1)=>tier===1?(dir>0?window.BOAudio?.moneyGain?.(n):window.BOAudio?.moneyLoss?.()):dir>0?window.BOAudio?.moneyGain?.(n,tier):window.BOAudio?.moneyLoss?.(tier),
  animate:(el,dir,tier=1)=>{
   if(tier===1){const a=el.animate?.([{transform:'translateY(0)'},{transform:`translateY(${-dir*7}px)`,offset:.36},{transform:'translateY(0)'}],{duration:340/(Math.max(.25,Number(prefs.speed)||1)*(Number(E.runSpeed?.(run))||1)),easing:'ease-out'});return a?()=>a.cancel():null;}
   const bank=el.parentElement;
   if(!Number.isInteger(tier)||tier<2||tier>5||Math.abs(dir)!==1||!bank||bank.hidden||!el.isConnected||!el.animate||document.hidden||!motionPreference()||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return null;
   const fps=document.documentElement.classList.contains('fps-boost');
   const [span,rise,scale,particles]=[[400,8,1.025,0],[450,9,1.04,1],[500,11,1.055,2],[560,13,1.065,4]][tier-2];
   const rate=Math.max(.25,Math.min(4,Number(prefs.speed)||1))*(Number(E.runSpeed?.(run))||1),duration=(fps?Math.min(span,340):span)/rate;
   const jobs=new Set();let layer=null,done=false;
   function clear(){
    if(done)return;done=true;
    for(const a of jobs){a.onfinish=a.oncancel=null;a.cancel();}
    jobs.clear();
    if(layer){layer.remove();bank.classList.remove('bankroll-money-shift');layer=null;}
   }
   function animate(node,frames,ms){
    const a=node.animate?.(frames,{duration:ms,easing:'ease-out'});if(!a)return false;
    jobs.add(a);a.oncancel=clear;a.onfinish=()=>{jobs.delete(a);a.onfinish=a.oncancel=null;if(!jobs.size)clear();};return true;
   }
   try{
    if(!animate(el,[{transform:'translateY(0) scale(1)'},{transform:`translateY(${-dir*(fps?rise*.48:rise)}px) scale(${fps?1.015:scale})`,offset:.32},{transform:`translateY(${dir*(fps?1:2)}px) scale(1)`,offset:.73},{transform:'translateY(0) scale(1)'}],duration))return null;
    if(!fps&&particles){
     layer=document.createElement('span');layer.className='bankroll-money-particles'+(dir<0?' bankroll-money-loss':'');layer.setAttribute('aria-hidden','true');
     bank.classList.add('bankroll-money-shift');bank.append(layer);
     for(let i=0;i<particles;i++){
      const p=document.createElement('i');p.textContent=i===0?(dir>0?'+':'−'):i===1?'◆':'·';layer.append(p);
      if(!animate(p,[{opacity:0,transform:'translate(0,0)'},{opacity:.9,transform:`translate(${-i*2}px,${-dir*3}px)`,offset:.28},{opacity:0,transform:`translate(${-i*5}px,${-dir*(8+i*2)}px)`}],duration*(.75+i*.07)))p.remove();
     }
    }
    return clear;
   }catch(_){clear();return null;}
  }
 });
 try{bankrollUI?.render();}catch(error){console.warn('Bankroll view:',error.message);}
}
function captureBankrollBalance(before){try{return bankrollUI?.capture(before);}catch(_){return null;}}
function confirmBankrollBalance(frame,result,source){try{return bankrollUI?.confirm(frame.bankrollBefore,result,source);}catch(_){return null;}}
function presentBankrollBalance(plan){try{bankrollUI?.present(plan);}catch(error){console.warn('Bankroll presentation:',error.message);}}
function passiveMoneyChanged(result){
 // Original Bank + income + paid cursor, lifetime statistics and any genuine
 // new200 are already durable in ONE complete native whole-image transaction.
 // This is source presentation only, never an XP observer or an extra write.
  try{paintPassiveMoneyBank();updatePassiveMoneyButton();if(!E.kartOpen(run)&&result.awardedCents>0&&!bankrollPassiveCue)window.BOAudio?.moneyGain?.(run.money);}catch(error){console.warn('Passive Money presentation:',error.message)}
}
 const nativeMoneyInputs=new Map();
  function assertNativeMoneyCurrent(id,intent){
   const job=nativeMoneyInputs.get(id);assertNativeRewardIntent(intent);
   if(!job||job.intent!==intent||job.controller!==passiveMoneyController||profile!==job.origin.profile||run!==job.origin.run)throw Error('The original Passive Money owner or run changed. No source was repeated.');
    if(job.stage){if(job.powerCut&&!currentAttentiveKartCut(job.powerCut))throw Error('The original Kart Power context changed.');job.controller.assertStage(job.stage,{nativeTransaction:true});}if(job.frame?.taskStage)dailyTasks.assertStage(job.frame.taskStage);return job;
 }
 function projectNativeMoney(snapshot,c){
     const job=assertNativeMoneyCurrent(c.moneyId,c.moneyIntent),{controller,kind,options,powerCut}=job;
      if(job.claimed)throw Error('The original Passive Money command was already projected.');job.claimed=true;
      const refuse=reason=>{job.refusal={ok:false,definite:true,reason};return {accepted:false};};
      if(E.kartGrid(snapshot.run)&&kartCountdown?.claimed)return powerCut?refuse('The confirmed Kart countdown is already finishing.'): {accepted:false};
      if(E.kartGrid(snapshot.run))job.gridRaw=c.before[SAVE];
     job.publicationPhase=beginNativeMoneyPhase(c,job.intent,powerCut);
   // Stage against the real original controller context BEFORE installing any
   // detached app globals. Its first write is intercepted, never pretended saved.
   // A queued tick can become modal/off-policy. Refuse before any private stage; retain original elapsed.
    if(kind==='retired'){
     if(!passiveMoneyEligible({nativeTransaction:true})||retiredPassiveMoneyCutoff(snapshot.run,c.at)===null)return {accepted:false,profile:snapshot.profile,run:snapshot.run};
     const captured=captureNativePassiveMoney(c,snapshot.run);
      if(captured?.cutoff!=null)job.retired=elapsedPassiveMoney(captured,snapshot.run);
      if(!job.retired)return {accepted:false,profile:snapshot.profile,run:snapshot.run};
    }else{
     if(kind==='tick'&&(!passiveMoneyEligible({nativeTransaction:true})||controller.checkpointDue(options?.boundary===true)!=='tick'))return {accepted:false,profile:snapshot.profile,run:snapshot.run};
      if(powerCut){
       // Only this pre-projection admission can classify a not-attempted cut.
       // Any failure after normal paired preparation remains subject to NFT.
       if(!currentAttentiveKartCut(powerCut))return refuse('The original Kart Power owner, visibility or policy changed.');
        try{job.stage=controller.stageKartPowerCut(powerCut.token);job.prepared=controller.prepareStage(job.stage);}catch(error){
         if(['native-power-cut','native-power-cut-stale','native-power-clock','native-budget-stale','native-budget-consumed','native-stage-consumed'].includes(error.code))return refuse(error.message);
         throw error;
        }
       }else job.stage=controller.stageCommand(kind,kind==='tick'?undefined:options);
       const prepared=job.prepared??(job.prepared=controller.prepareStage(job.stage));
      if(powerCut&&!prepared.result.ok)return refuse(prepared.result.reason);
     if(!prepared.result.ok||!prepared.result.changed)return {accepted:false,profile:snapshot.profile,run:snapshot.run};
     if(JSON.stringify(snapshot.profile)!==prepared.beforeProfileJSON||JSON.stringify(snapshot.run)!==prepared.beforeRunJSON)throw Error('The complete original Passive Money source changed before its atomic projection.');
     // Check the controller's authenticated whole proposal has only these fields.
     const projection={...snapshot.run,stats:{...snapshot.run.stats}};
     copyPassiveMoneyFields(projection,prepared.run);
     if(JSON.stringify(projection)!==JSON.stringify(prepared.run))throw Error('Passive Money proposed an unrelated RUN change.');
    }
    const saved={profile,run,pendingXpAwards,statsClock,statsVisible,potionCostMultiplier,potionClockSignature,potionLedgerError,progressSaveCommitted,nativeCoreProjection};
     const {prepared,retired}=job,frame=job.frame={at:c.at,notices:[],levelOnly:[],uiEffects:[],persisted:false,taskStage:dailyTasks.stage(null,null,c.at),bankrollBefore:captureBankrollBalance(snapshot.run)};
    try{
     profile=snapshot.profile;run=snapshot.run;pendingXpAwards=[];nativeCoreProjection=frame;
       if(prepared?.kart)E.kartPassiveClock(run,prepared.run.passiveMoney,prepared.prior);
       else copyPassiveMoneyFields(run,retired||prepared.run);
      if(retired)delete run._uiPassiveMoneyRetiredAt;
     if(persist()!==true||!frame.persisted)throw Error('The original whole Passive Money source could not be projected.');
     frame.statsClock=statsClock;frame.statsVisible=statsVisible;frame.potionCostMultiplier=potionCostMultiplier;frame.potionClockSignature=potionClockSignature;
      return {profile,run,summaries:pendingXpAwards.filter(item=>item.progression===profile.progression).map(item=>item.result)};
     }finally{profile=saved.profile;run=saved.run;pendingXpAwards=saved.pendingXpAwards;statsClock=saved.statsClock;statsVisible=saved.statsVisible;potionCostMultiplier=saved.potionCostMultiplier;potionClockSignature=saved.potionClockSignature;potionLedgerError=saved.potionLedgerError;progressSaveCommitted=saved.progressSaveCommitted;nativeCoreProjection=saved.nativeCoreProjection;}
 }
 function publishNativeMoney(id,readback){
     const {controller,stage,prepared,frame,gridRaw}=nativeMoneyInputs.get(id);
     if(stage)controller.publishStage(stage,prepared.kart?readback:undefined);
     // Grid work changes the paired raw, not the countdown or its physical
     // source. Follow only this verified clock-only commit, before GO claim.
     if(gridRaw&&kartCountdown?.raw===gridRaw&&!kartCountdown.claimed&&E.kartGrid(run)&&kartCountdown.id===run._uiId&&kartCountdown.controller===run.kart.controller&&JSON.stringify(JSON.parse(gridRaw).kart)===JSON.stringify(run.kart))kartCountdown.raw=readback.run;
     dailyTasks.publishStage(frame.taskStage);statsClock=frame.statsClock;statsVisible=frame.statsVisible;potionCostMultiplier=frame.potionCostMultiplier;potionClockSignature=frame.potionClockSignature;progressSaveCommitted=true;economyMayCreate=false;
    for(const value of frame.levelOnly)presentLevelUp(value);for(const message of frame.notices)toast(message);
 }
 const nativeMoneyRegistration=Object.freeze({project(snapshot,c){const candidate=projectNativeMoney(snapshot,c),job=nativeMoneyInputs.get(c.moneyId);if(candidate.accepted!==false&&job.prepared?.kart)job.controller.sealKartStage(job.stage,candidate.run);return candidate;},assertCurrent:assertNativeMoneyCurrent,onCommitted:publishNativeMoney});
  async function commitNativePassiveMoney(kind,options,powerCut){
   const controller=passiveMoneyController,origin={profile,run};
   if(!controller||!nativeRewardHost?.core||!dailyTasks||['stage','assertStage','prepareStage','publishStage'].some(key=>typeof dailyTasks[key]!=='function')||['stageCommand','assertStage','prepareStage','sealKartStage','publishStage','finishStage','discardStage'].some(key=>typeof controller[key]!=='function'))throw Error('The complete native Passive Money source is unavailable. No RUN-only source was saved.');
   const intent=nativeRewardOrigin();
   if(nativeCoreSequence>=Number.MAX_SAFE_INTEGER)throw Error('The original Passive Money source sequence is full.');
    const id='balatro:passive-money:'+intent.slot.id+':'+intent.slot.generation+':'+window.BONativePlayerXP.status().session+':'+(++nativeCoreSequence),job={controller,kind,options,powerCut,intent,origin};
   nativeMoneyInputs.set(id,job);nativeGSMoneyDepth++;
   try{
    const result=await nativeRewardHost.core({id,...nativeMoneyRegistration},intent),{stage,prepared,retired,frame}=job;
    if(result.committed!==true){if(stage)controller.discardStage(stage);if(retired||prepared?.result.changed===true)throw Error('The changed Passive Money source was not committed.');return job.refusal||prepared?.result||{ok:false,changed:false,awardedCents:0,reason:'The native Passive Money source was not accepted.'};}
  // Original cash presentation/audio is outside the four-lock owner, after the
   // paired readback AND private cursor publication. No second source write.
   for(const effect of frame.uiEffects)effect();
    const fx=confirmBankrollBalance(frame,result,'passive');
    if(retired){const outcome={ok:true,changed:true};passiveMoneyChanged(outcome);presentBankrollBalance(fx);return outcome;}
   let finished;
   // finishStage synchronously invokes the original cash presentation once.
   bankrollPassiveCue=fx?.sounds===true;
   try{finished=controller.finishStage(stage);}finally{bankrollPassiveCue=false;}
   presentBankrollBalance(fx);
   return finished;
   }catch(error){if(job.stage)controller.discardStage(job.stage,powerCut&&error.attempted===false&&!error.reloadRequired?undefined:error);throw error;}finally{if(nativeGSMoneyPhase===job.publicationPhase)nativeGSMoneyPhase=null;nativeMoneyInputs.delete(id);nativeGSMoneyDepth--;}
}
function initPassiveMoney(){
 if(passiveMoneyController||!PM||!window.BOPassiveMoneyController)return passiveMoneyController;
 passiveMoneyController=window.BOPassiveMoneyController.create({
   nativeSource:true,
   kartSink:E.kartOpen,assertKartBoundary:assertKartMoneyBoundary,
  gameSpeedSource:flags=>{const c=nativeGameSpeedContext(flags);return {owner:c.eligible?c.owner:null,epoch:c.epoch,visible:c.eligible===true};},
  get:()=>({profile,run,level:playerLevel(),page}),eligible:passiveMoneyEligible,
  getFeatureEnabled:()=>window.BOFeaturePower?window.BOFeaturePower.enabled(profile,prefs,'passiveMoney'):true,
  getPaused:()=>powerBoundary,
  assertWritable:phase=>{if(nativeRewardLockScope!==null&&phase?.nativeTransaction===true){assertNativeRewardWritable({committing:true});if(interestLedgerError||economyLedgerError||foreignInterestChange||foreignCompanionChange)throw Error(interestLedgerError||economyLedgerError||'Another economic owner changed. Reload safely.');}else assertEconomyWritable();confirmedPowerPreferences();if(!writerGuard)throw Error('Save ownership is unavailable. Reload safely.');writerGuard.assert()},
  stamp:()=>JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature]),now:()=>Date.now(),monotonic:()=>performance.now(),
  read:kind=>localStorage.getItem(kind==='run'?SAVE:PROFILE),ownRaw:kind=>kind==='run'?(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw):(lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw),
  write:(kind,next)=>{if(kind!=='run')throw Error('Passive Money cannot write profile currency.');return store(SAVE,next)},
  pause:message=>{economyLedgerError=message;slotFailure(new Error(message))},applyRun:applyPassiveMoneyRun,changed:passiveMoneyChanged,notify:toast
 });return passiveMoneyController;
}
 let nativePassiveMoneyPolling=false,nativePassiveMoneyDisplaySecond=null;
 async function passiveMoneyHeartbeat(boundary=false){
  const controller=passiveMoneyController;
  if(!controller||nativePassiveMoneyPolling||backgroundPower?.status().busy||playerLevel()<40)return;
  if(!document.hidden){const second=Math.floor(Date.now()/1000);if(second!==nativePassiveMoneyDisplaySecond){nativePassiveMoneyDisplaySecond=second;updatePassiveMoneyButton();}}
   let due;try{due=retiredPassiveMoneyCutoff(run,Date.now())!==null?'retired':controller.checkpointDue(boundary);}catch(_){return;}
  if(!due||!passiveMoneyEligible({queuePassiveMoney:true}))return;
 // Preserve the original controller's single-command busy exclusion across its
 // new awaited durability boundary; do not queue duplicate automatic polls.
 nativePassiveMoneyPolling=true;
 let finished=false;
 try{
   // The due hint grants no permission. Stage the original command under the
   // original ordered owner locks with all whole-bank/power checks.
   if(due==='syncPower')await commitNativePassiveMoney('syncPower',{explicit:controller.status().legacyClock===true});
    else await commitNativePassiveMoney(due,{boundary});
  finished=true;
 }catch(error){nativeRewardUnavailable(error)}
 finally{nativePassiveMoneyPolling=false;finishQueuedDialga(finished);updatePassiveMoneyButton();paintBankrollWatcher();}
}
function passiveMoneyUnconfirmedText(){return 'Passive Money’s save could not be confirmed. It may already be saved. Reload safely and check the timer before starting it again.';}
function passiveMoneyStartRefusal(failure){
 if(failure?.attempted===true||failure?.reloadRequired===true||failure?.code==='uncertain')return passiveMoneyUnconfirmedText();
 if(saveReadBlocked||!storageOK)return 'Saving is paused. Keep your browser data, reload safely, and check the Passive Money timer.';
 switch(failure?.code){
  case 'power-paused':case 'paused':return 'Passive Money is paused. Check Power Settings and the timer.';
  case 'active':return 'Passive Money is already running for this run.';
  case 'cooldown':return 'Passive Money is on cooldown. Check the timer for when it’s ready.';
  case 'locked':return 'Passive Money unlocks at Player Level 40.';
  case 'ineligible-run':return 'Passive Money needs an active run in this save slot.';
  case 'clock-rollback':return 'The device clock moved backwards. Passive Money did not start.';
  case 'native-profile-lock-timeout':return 'Another save is still finishing. Passive Money did not start.';
  default:return 'Passive Money could not confirm a start. Check the current run and its timer.';
 }
}
 async function startPassiveMoney(){
  if(document.hidden||!$('#overlay').hidden)return false;
  if(!initPassiveMoney())return toast('Passive Money is unavailable on this page.');
 try{
   const result=await commitNativePassiveMoney('start');updatePassiveMoneyButton();
   if(!result.ok||!result.changed){toast(passiveMoneyStartRefusal(result));return false}
    toast(E.kartLive(run)?'Passive Money started for this race. It earns race coins until paused, expired or the race ends.':'Passive Money started: +$0.01 per elapsed second into this run’s Bank, including other tabs and closed time, within this captured session. Turning Passive Money off pauses it.');return true;
 }catch(error){nativeRewardUnavailable(Error(passiveMoneyStartRefusal(error)));updatePassiveMoneyButton();return false;}
}
 function updatePassiveMoneyButton(status){
  if(surveyViewActive())return;
  const button=$('#passive-money-button'),faucet=$('#passive-xp-button');if(!button||!faucet||!PM)return;
  const unlocked=playerLevel()>=40,kartTable=page==='game'&&E.kartOpen(run),showPlace=kartTable&&E.kartLive(run);
  button.hidden=!unlocked||kartTable;document.body.classList.toggle('passive-money-unlocked',unlocked||showPlace);
  let stack=$('#passive-earnings-stack');if(!stack&&(unlocked||kartTable)){stack=document.createElement('div');stack.id='passive-earnings-stack';faucet.replaceWith(stack);stack.append(faucet,button)}
   let meter=$('#kart-place-meter');if(!meter&&showPlace){meter=document.createElement('span');meter.id='kart-place-meter';meter.setAttribute('role','status');meter.setAttribute('aria-label','Race place');meter.setAttribute('aria-atomic','true');meter.setAttribute('data-i18n-skip','');button.after(meter);}
  if(meter){meter.hidden=!showPlace;if(showPlace){const place=run.kart.place,text=kartOrdinal(place)+' of 24';if(meter.textContent!==text)meter.textContent=text;meter.dataset.placeTier=kartPlaceTier(place);}}
  if(!unlocked)return;
 const tier=PM.tierForLevel(playerLevel()),s={nextDurationMs:tier.durationMs,nextCooldownMs:tier.cooldownMs,...(status||passiveMoneyController?.status()||PM.status(run,playerLevel(),Date.now()))};
 const eligible=passiveMoneyEligible(),hasSession=s.hasSession===true||!!(run&&Object.prototype.hasOwnProperty.call(run,'passiveMoney'));
 const failed=!!(s.ok!==true||s.uncertain||s.destroyed||s.clockRollback),blocked=!!(failed||!eligible||!s.eligibleRun||s.paused||s.powerPaused);
 const state=failed?'blocked':s.paused||s.powerPaused?'paused':s.coolingDown?'cooldown':s.ready&&!blocked?'ready':s.expired?'expired':hasSession&&!eligible&&s.eligibleRun?'waiting':s.active?'active':'blocked';
 button.classList.toggle('passive-motion-off',!motionPreference());button.dataset.state=state;
 button.disabled=!s.ready||blocked;
 const remaining=s.ok!==true?null:state==='ready'?s.nextDurationMs:!hasSession?null:s.coolingDown?s.cooldownRemainingMs:s.sessionRemainingMs??(s.active?s.remainingMs:0);
 const seconds=Number.isFinite(remaining)?Math.max(0,Math.ceil(remaining/1000)):null,clock=seconds===null?'—':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 const label=state==='active'?viewScalarText('uiC.passiveMoney.label.active','Passive Money active'):state==='cooldown'?viewScalarText('uiC.passiveMoney.label.cooldown','Passive Money cooldown'):state==='ready'?viewScalarText('uiC.passiveMoney.label.ready','Start Passive Money'):state==='paused'?viewScalarText('uiC.passiveMoney.label.paused','Passive Money paused'):state==='waiting'?viewScalarText('uiC.passiveMoney.label.waiting','Passive Money waiting to settle'):state==='expired'?viewScalarText('uiC.passiveMoney.label.expired','Passive Money expired'):viewScalarText('uiC.passiveMoney.label.blocked','Passive Money unavailable');
  const caption=state==='ready'?viewScalarText('uiC.passiveMoney.caption.ready','next session'):seconds===null?viewScalarText('uiC.passiveMoney.caption.check','check status'):s.coolingDown?(state==='paused'?viewScalarText('uiC.passiveMoney.caption.cooldown','cooldown remaining'):viewScalarText('uiC.passiveMoney.caption.untilReady','until ready')):s.expired?viewScalarText('uiC.passiveMoney.caption.ended','session ended'):viewScalarText('uiC.passiveMoney.caption.remaining','remaining');
  const kartStatus=$('#kart-passive-status');
  if(kartStatus&&showPlace){
   const off=window.BOFeaturePower?.enabled(profile,prefs,'passiveMoney')===false;
   const canStart=s.ok===true&&s.ready===true&&!failed&&!off&&!s.paused&&!s.powerPaused&&s.eligibleRun===true&&writerGuard?.canWrite()===true;
   const rate=(.04*Kart.speed(E.kartSpeedSource(run))).toFixed(6).replace(/0+$/,'');
   const text=(s.uncertain?'Saving uncertain — reload safely.':s.clockRollback?'Clock moved backwards — earning paused.':off||s.paused||s.powerPaused?'Passive Money is paused.':s.active?'Passive Money is active.':s.coolingDown?'Passive Money is cooling down.':canStart?'Passive Money is ready.':s.expired?'The session has ended.':'Passive Money is unavailable.')+' '+(seconds===null?'':clock+' '+caption+'. ')+rate+' race coins/s at this speed, up to 20 coins.';
   if(kartStatus.textContent!==text)kartStatus.textContent=text;
   const start=$('#kart-passive-start');if(start)start.disabled=!canStart;
  }
  const money=value=>window.BOI18nAuthored?.numberParameter?.(String(value))??String(value);
 const note=s.clockRollback?viewScalarText('uiC.passiveMoney.note.rollback','Clock moved backwards · earning paused'):s.uncertain?viewScalarText('uiC.passiveMoney.note.uncertain','Saving uncertain · reload safely'):s.ok!==true||s.destroyed?viewScalarText('uiC.passiveMoney.note.unavailable','Status unavailable · no new session started'):s.paused?viewScalarText('uiC.passiveMoney.note.frozen','Timer frozen · no paused-time earnings'):s.powerPaused?(s.legacyClock?viewScalarText('uiC.passiveMoney.note.legacy','Power paused · legacy checkpoint pending'):viewScalarText('uiC.passiveMoney.note.powerPaused','Power paused · timer checkpoint pending')):!s.eligibleRun?viewScalarText('uiC.passiveMoney.note.noRun','Origin run ended or unavailable · no restart'):!eligible&&hasSession?viewScalarText('uiC.passiveMoney.note.settling','Waiting for safe settlement · elapsed session time is retained'):s.active?viewScalarText('uiC.passiveMoney.note.active','+$0.01/sec · ${cents} banked',{cents:money(((s.creditedCents||0)/100).toFixed(2))}):s.coolingDown?viewScalarText('uiC.passiveMoney.note.resting','Resting · current-run Bank only'):s.expired&&state!=='ready'?viewScalarText('uiC.passiveMoney.note.ended','Session ended · current-run Bank only'):viewScalarText('uiC.passiveMoney.note.cooldown','+$0.01/sec · {cooldown} min cooldown',{cooldown:money(Math.round((s.nextCooldownMs||0)/6000)/10)});
 const dial='<svg class="passive-clock" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path class="passive-clock-hand" d="M12 6v6l4 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 const icon=s.coolingDown?dial.repeat(3):['$','€','£'].map((symbol,i)=>'<span class="passive-money-symbol" style="--money-symbol:'+i+'">'+symbol+'</span>').join('');
 const html='<span class="passive-panel-icon" aria-hidden="true">'+icon+'</span><span class="passive-panel-copy"><span class="passive-panel-label">'+label+'</span><small class="passive-panel-note">'+note+'</small></span><span class="passive-panel-time"><strong class="passive-panel-clock">'+clock+'</strong><small class="passive-panel-caption">'+caption+'</small></span><span class="passive-panel-meter" aria-hidden="true"><i></i></span>';
 if(button.innerHTML!==html)button.innerHTML=html;
 const progress=s.ok===true&&hasSession?(s.coolingDown?100*(1-s.cooldownRemainingMs/s.cooldownMs):100*(1-(s.sessionRemainingMs||0)/s.durationMs)):0;
 button.style.setProperty('--passive-progress',Math.max(0,Math.min(100,Number.isFinite(progress)?progress:0))+'%');
  button.setAttribute('aria-label',label+'. '+note+'. '+clock+' '+caption+'. '+viewScalarText('uiC.passiveMoney.aria.suffix','Earned money reaches your Bank on a safe save or when this session ends. Elapsed time is retained even while closed. Turning Passive Money off freezes its clocks.'));
  button.title=viewScalarText('uiC.passiveMoney.title.head','Actual player Level {level}. {minutes} minutes active; {cooldown} minutes cooldown. Current-run Bank only.',{level:money(playerLevel()),minutes:money(Math.round((s.durationMs||s.nextDurationMs)/60000)),cooldown:money((s.cooldownMs||s.nextCooldownMs)/60000)})+' '+(s.legacyClock?viewScalarText('uiC.passiveMoney.title.legacy','Legacy absolute deadlines; an explicit power checkpoint preserves remaining from NOW.'):viewScalarText('uiC.passiveMoney.title.freeze','Turning Passive Money off freezes session and cooldown.'))+' '+viewScalarText('uiC.passiveMoney.title.foot','Elapsed session time is retained across hidden tabs, dialogs and closing the game; settlement waits for the same safe, writable origin run.');
 }
  function openKartPassiveMoney(){
   if(page!=='game'||!E.kartLive(run))return;
   const unlocked=playerLevel()>=40;
   modal('Race · Passive Money','<div data-i18n-skip><p id="kart-passive-status">'+(unlocked?'Checking Passive Money…':'Passive Money unlocks at Level 40.')+'</p><p>Your Paratroopa speed boost is locked in at GO until you finish or retire. Cards still change immediately; coins still affect speed.</p>'+(unlocked?btn('Start Passive Money','kart-passive-start','primary',true,'id="kart-passive-start"'):'')+'</div>');
  updatePassiveMoneyButton();
 }
 function startKartPassiveMoney(el){
  if(el!==$('#kart-passive-start')||el.disabled||page!=='game'||!E.kartLive(run)||playerLevel()<40)return false;
  closeModal();return startPassiveMoney();
 }
function updatePassiveButton(status){
 if(surveyViewActive())return;
 const button=$('#passive-xp-button');if(!button||!PX)return;
 if(playerLevel()>=20){updateFaucetShortcut(button);return}button.classList.remove('faucet-shortcut');
 const s=status||PX.status(profile,Date.now(),playerXpConfig()),paused=powerBoundary||!attentiveFeatureEnabled('passiveXp')||s.paused===true,state=paused?'paused':s.active?'active':s.coolingDown?'cooldown':'ready';
 const showPassive=s.unlocked&&(playerLevel()<20||s.knowledgeXpPerSecond===1);
 button.hidden=!showPassive;button.disabled=paused||s.active||!!s.coolingDown;button.dataset.state=state;
 document.body.classList.toggle('passive-xp-unlocked',showPassive);button.classList.toggle('passive-motion-off',!motionPreference());
 const remaining=s.coolingDown?s.cooldownRemainingMs:s.remainingMs,seconds=Math.max(0,Math.ceil(remaining/1000)),clock=seconds>=3600?Math.floor(seconds/3600)+':'+String(Math.floor(seconds%3600/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'):Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'),minutes=Math.round((s.active?s.durationMs:s.unlockedDurationMs||PX.durationForLevel(playerLevel()))/60000),cooldownMinutes=Math.round(((s.coolingDown?s.cooldownMs??s.committedCooldownMs:s.nextCooldownMs??s.cooldownMs)||PX.cooldownForLevel(playerLevel()))/600)/100;
 // Keep the icon nodes alive between ticks so their animations never restart each second.
 if(button.dataset.visualState!==state||!button.querySelector('.passive-panel-clock')){
  const arrow='<svg class="passive-up" viewBox="0 0 24 24" fill="none"><path d="m5 15 7-7 7 7" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const dial='<svg class="passive-clock" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path class="passive-clock-hand" d="M12 6v6l4 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const spark='<svg class="passive-spark" viewBox="0 0 24 24" fill="none"><path d="m13 2-8 12h6l-1 8 9-12h-6l1-8Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  button.innerHTML='<span class="passive-panel-icon" aria-hidden="true">'+(state==='active'?arrow.repeat(3):state==='cooldown'?dial.repeat(3):spark)+'</span><span class="passive-panel-copy"><span class="passive-panel-label"></span><small class="passive-panel-note"></small></span><span class="passive-panel-time"><strong class="passive-panel-clock"></strong><small class="passive-panel-caption"></small></span><span class="passive-panel-meter" aria-hidden="true"><i></i></span>';
  button.dataset.visualState=state;
 }
 const label=paused?'Passive XP paused':s.active?'Passive XP':s.coolingDown?'Passive cooldown':'Start Passive Exp';
 button.dataset.label=label+'|'+(state==='ready'?minutes+' min session':clock+' remaining');
  const number=value=>window.BOI18nAuthored?.numberParameter?.(String(value))??String(value),setText=(selector,key,canonical,params={})=>viewScalarLeaf(button.querySelector(selector),key,canonical,params);
  setText('.passive-panel-label','uiC.passiveXp.label.'+state,label);
  if(paused)setText('.passive-panel-note','uiC.passiveXp.note.paused','Power paused · no XP earned');
  else if(s.coolingDown)setText('.passive-panel-note','uiC.passiveXp.note.cooldown','Resting · no XP earned');
  else{const rate=fmtXpParameter(s.rateXp);if((s.intervalMs||1000)===1000)setText('.passive-panel-note','uiC.passiveXp.note.second','+{rate} XP / sec',{rate});else setText('.passive-panel-note','uiC.passiveXp.note.seconds','+{rate} XP / {seconds} sec',{rate,seconds:number(Math.round(s.intervalMs/1000))})}
  if(state==='ready')setText('.passive-panel-clock','uiC.passiveXp.minutes','{minutes} min',{minutes:number(minutes)});else setText('.passive-panel-clock','uiC.timer.clock','{clock}',{clock});
  setText('.passive-panel-caption',state==='ready'?'uiC.passiveXp.caption.ready':s.active?'uiC.passiveXp.caption.active':'uiC.timer.untilReady',state==='ready'?'tap to begin':s.active?'remaining':'until ready');
 const total=s.coolingDown?(s.committedCooldownMs??s.cooldownMs):s.durationMs,percent=state==='ready'||!(total>0)?0:Math.max(0,Math.min(100,(1-remaining/total)*100));
 button.style.setProperty('--passive-progress',percent.toFixed(3)+'%');
  // One shared scalar-parameter union for this element's independent title/aria bindings.
  const attributeParams={clock,minutes:number(minutes),cooldown:number(cooldownMinutes)};let titleKey,titleSource;
  if(s.coolingDown){titleKey='uiC.passiveXp.title.cooldown';titleSource='{cooldown}-minute cooldown: {clock} until another passive XP session.'}
  else{attributeParams.rate=fmtXpParameter(s.rateXp);if((s.intervalMs||1000)===1000){titleKey='uiC.passiveXp.title.second';titleSource='{rate} XP every second; {minutes}-minute session, then a {cooldown}-minute cooldown. Duration improves at Levels 13, 16, 33 and 44.'}else{attributeParams.seconds=number(Math.round(s.intervalMs/1000));titleKey='uiC.passiveXp.title.seconds';titleSource='{rate} XP every {seconds} seconds; {minutes}-minute session, then a {cooldown}-minute cooldown. Duration improves at Levels 13, 16, 33 and 44.'}}
  viewScalarAttribute(button,'title',titleKey,titleSource,attributeParams);
  viewScalarAttribute(button,'aria-label','uiC.passiveXp.aria.'+state,paused?'Passive experience power paused':s.active?'Passive experience active, {clock} remaining':s.coolingDown?'Passive experience cooldown, {clock} remaining':'Start Passive Exp for {minutes} minutes',attributeParams);
}
function updateFaucetShortcut(button,snapshot){
 if(!viewAllowed('faucet')){button.hidden=true;document.body.classList.remove('passive-xp-unlocked');return;}
 if(!viewProtectionActive())return;
 const countdown=viewAllowed('faucetCooldown'),now=Date.now(),level=playerLevel(),f=snapshot??PG.faucetInfo(profile.progression,now,faucetConfig(now)),ready=f.claimable===true&&writerGuard?.status().writable!==false&&!cloudRestoring;
 const state=level<25?'locked':ready?'ready':f.remainingMs>0?'cooldown':'blocked',showTime=state==='cooldown'&&countdown;
 let clock='—';if(showTime){const seconds=Math.max(0,Math.ceil(f.remainingMs/1000));clock=window.BOLevelUI?.faucetRemainingText?.(f.remainingMs)??Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
 button.hidden=false;button.disabled=level<25;button.classList.add('faucet-shortcut');button.classList.toggle('passive-motion-off',!motionPreference());button.dataset.state=state;document.body.classList.add('passive-xp-unlocked');
 if(button.dataset.visualState!=='faucet-'+state){const dial='<svg class="passive-clock" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path class="passive-clock-hand" d="M12 6v6l4 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
 button.innerHTML='<span class="faucet-shortcut-bubbles" aria-hidden="true">'+Array.from({length:8},(_,i)=>'<i style="--bubble:'+i+'"></i>').join('')+'</span><span class="passive-panel-icon" aria-hidden="true">'+(ready?'◉':dial)+'</span><span class="passive-panel-copy"><span class="passive-panel-label"></span><small class="passive-panel-note"></small></span><span class="passive-panel-time"><strong class="passive-panel-clock"></strong><small class="passive-panel-caption"></small></span>';button.dataset.visualState='faucet-'+state;}
  const label=level<25?'(Unlocks at Level 25)':'Open Faucet →',labelKey=level<25?'uiC.faucetShortcut.label.locked':'uiC.faucetShortcut.label.open';
  viewScalarLeaf(button.querySelector('.passive-panel-label'),labelKey,label);
  viewScalarLeaf(button.querySelector('.passive-panel-note'),'uiC.faucetShortcut.note.'+state,level<25?'Coin faucet · locked':ready?'View claim reward and challenges':state==='cooldown'?'Grey clock · cooling down':'Not currently claimable');
  if(level>=25&&ready)viewScalarLeaf(button.querySelector('.passive-panel-clock'),'uiC.faucetShortcut.clock.ready','Ready!');else viewScalarLeaf(button.querySelector('.passive-panel-clock'),'uiC.timer.clock','{clock}',{clock:level<25?'🔒':clock});
  const number=button.querySelector('.passive-panel-clock'),step=showTime?window.BOLevelUI?.faucetFinalStep?.(f):null;
  if(number&&number.getAttribute('data-faucet-final-step')!==(step??null)){if(step)number.setAttribute('data-faucet-final-step',step);else number.removeAttribute('data-faucet-final-step')}
  viewScalarLeaf(button.querySelector('.passive-panel-caption'),state==='cooldown'&&countdown?'uiC.timer.untilReady':'uiC.faucetShortcut.caption.'+state,level<25?'Level 25':ready?'open faucet':state==='cooldown'&&countdown?'until ready':'open details');
  const titleKey=state==='cooldown'&&countdown?'uiC.faucetShortcut.title.cooldown':labelKey,titleSource=state==='cooldown'&&countdown?'Open Faucet → · {clock} remaining':label,params={clock};
  viewScalarAttribute(button,'title',titleKey,titleSource,params);viewScalarAttribute(button,'aria-label',titleKey,titleSource,params);button.dataset.claimable=String(ready);
}
function paintFaucetShortcut(snapshot){const button=$('#passive-xp-button');if(button?.classList.contains('faucet-shortcut')&&!button.hidden&&!surveyViewActive())updateFaucetShortcut(button,snapshot);}
function settlePassiveResult(result){if(!result?.ok)return;queueLevelUp(result);persist();if(result.toLevel>result.fromLevel&&!animating)render();updatePassiveButton()}
async function startPassiveXp(){if(playerLevel()>=20){openFaucet();return}if(!PX||powerBoundary)return;try{assertEconomyWritable();if(!await syncAttentiveXpPower()||powerBoundary||!attentiveFeatureEnabled('passiveXp')){updatePassiveButton();return}}catch(error){toast(error.message);return}syncPotionClock();const result=PX.start(profile,Date.now(),playerXpConfig());if(!result.ok){toast(result.reason||'Passive XP cannot start.');return}settlePassiveResult(result);window.BOAudio?.sfx('click');const s=PX.status(profile,Date.now(),playerXpConfig());toast((result.resumed?'Passive Exp continued after a duration upgrade: ':'Passive Exp started: ')+fmtXp(s.rateXp)+' XP every '+((s.intervalMs||1000)===1000?'second':Math.round(s.intervalMs/1000)+' seconds')+' for '+Math.round(s.durationMs/60000)+' minutes.')}
async function passiveHeartbeat(){if(await nativeKnowledgeGameSpeedHeartbeat())return;if(!PX||!PG||passivePolling||powerBoundary)return;try{assertEconomyWritableOnPaint();const power=syncAttentiveXpPower();if(typeof power!=='boolean'){power.catch(nativeRewardUnavailable);updatePassiveButton();return}if(!power||powerBoundary||!attentiveFeatureEnabled('passiveXp')){updatePassiveButton();return}}catch(error){return}pullPotionState();const now=Date.now(),s=PX.status(profile,now,playerXpConfig(now));updatePassiveButton(s);if(!s.unlocked||!(s.pendingTicks>0||s.needsDurationUpdate||s.needsRateUpdate||profile.passiveXp?.sequence>0&&!profile.passiveXp.completionCounted&&now>=profile.passiveXp.endsAt))return;passivePolling=true;try{const result=PX.poll(profile,now,playerXpConfig(now));if(result.ok&&(result.ticks>0||result.stopped||s.needsDurationUpdate||s.needsRateUpdate)){settlePassiveResult(result);if(result.stopped){const stoppedStatus=PX.status(profile,Date.now(),playerXpConfig());toast(stoppedStatus.coolingDown?'Passive Exp finished. '+Math.round(stoppedStatus.cooldownMs/60000)+'-minute cooldown started.':'Passive Exp finished; the cooldown has already passed. You can start another session.')}}}finally{passivePolling=false}}
function stageDChiptunes(){return window.BOAudio?.chiptuneTracks||[];}
 function ownsTableMusicJoker(){return page==='game'&&E?.ownsMusicJoker(run)===true&&!run.abandoned;}
 function musicEnabledHere(){return playerBuffs().music||ownsTableMusicJoker();}
 function casinoPreludeHere(){return !!profile&&playerLevel()===1&&!ownsTableMusicJoker()&&
   (page==='game'&&!!run&&!run.abandoned||page==='home'&&tab==='decks');}
 function musicSwitchEnabled(){return musicEnabledHere()||casinoPreludeHere();}
 function musicTracks(){const base=window.BOMusicData?.tracksForPlayerLevel?.(playerLevel())||window.BOMusicData?.tracks||[{id:'poker_lounge',name:'Poker Lounge'}];return ownsTableMusicJoker()?[...base,...stageDChiptunes()]:base;}
function trackUnlocked(id){if(stageDChiptunes().some(t=>t.id===id))return ownsTableMusicJoker();if(!musicTracks().some(t=>t.id===id))return false;return id==='poker_lounge'||id==='casino_lounge'&&playerBuffs().casinoTrack||['starlight_felt','copper_groove'].includes(id)&&playerBuffs().moreTracks||!['casino_lounge','starlight_felt','copper_groove'].includes(id)&&playerBuffs().music}
function refreshMusicOptions(){const select=$('#music-track');if(!select)return;select.disabled=!musicEnabledHere();const enhanced=playerLevel()>=36,credits=$('#soundtrack-credits'),label=document.querySelector('label[for="music-track"]');if(label)viewLeaf(label,playerLevel()>=58?'uiC.music.header.level58':enhanced?'uiC.music.header.level36':'uiC.music.header.base','Soundtrack · '+(playerLevel()>=58?'sixteen originals, six from Player 30 · twelve at Player 58 · Player 36 playlist':enhanced?'Player 36 playlist + two extra licensed recordings':'originals + Deadly Roulette at Level 2')+' · classic casino at 24 · two more at 27');if(credits&&enhanced&&!$('#player36-spotify')){const html=soundtrackCreditsHTML(),start=html.indexOf('<section id="player36-spotify"');if(start>=0)credits.insertAdjacentHTML('beforeend',html.slice(start))}else if(!enhanced)$('#player36-spotify')?.remove();const tracks=musicTracks(),catalog=tracks.map(t=>t.id+':'+Number(trackUnlocked(t.id))).join('|');if(select.dataset.playerCatalog!==catalog){select.innerHTML=tracks.map(t=>'<option value="'+esc(t.id)+'"'+viewOptionCopy('uiC.music.option.',t.name+(t.genre?' · '+t.genre:'')+(trackUnlocked(t.id)?'':' · Level '+(t.unlockPlayerLevel||t.unlockLevel||t.unlockMusicLevel||(t.id==='casino_lounge'?24:2))))+'</option>').join('');select.dataset.playerCatalog=catalog}for(const option of select.options)option.disabled=!trackUnlocked(option.value);select.value=trackUnlocked(prefs.track)?prefs.track:'poker_lounge'/* The theme track is shown next to the selector, never as an option, so saving
   settings can only ever persist the track the player picked. */
 const themeOn=document.body.dataset.theme==='retro'&&musicEnabledHere();
 if(themeOn&&!$('#theme-track-note')){const note=document.createElement('p');note.id='theme-track-note';note.className='theme-track-note';select.insertAdjacentElement('afterend',note)}
 if(!themeOn)$('#theme-track-note')?.remove();
 else{const note=$('#theme-track-note'),opt=select.querySelector('option[value="retro_felt"]');if(note)note.textContent=viewCopy('settings.themes.track','Theme track')+' · '+(opt?opt.textContent:'Retro Felt')}}
function withPokerEngine(target,fn,now=Date.now()){if(target==null)return fn();const effects=window.BOEmeraldPokerEvents.effectsAt(profile.emeraldPokerEvents,now);return E.withPokerEvents(target,{pokerXpMultiplier:effects.xpMultiplier,pokerScoreMultiplier:effects.scoreMultiplier},fn)}
function sadHandsForRun(run){
  if(!run)return false;
  if(run.phase!==undefined&&run.phase!=='play')return false;
  const h=Number(run.hands);
  if(!Number.isFinite(h)||h<1||h>=4)return false;
  if(h===1)return true;
  let x=2166136261>>>0;
  const key=String(run.seed||'')+'|'+String(run.round||0)+'|'+h;
  for(let i=0;i<key.length;i++){x^=key.charCodeAt(i);x=Math.imul(x,16777619)>>>0;}
  const u=x/4294967296;
  return h===3?u<0.05:u<0.25;
}
function sadHandsHere(){
  if(page!=='game'||!run)return false;
  if(!['table','boss','final_boss','last_chance'].includes(musicScene()))return false;
  return sadHandsForRun(run);
}
function musicScene(){if(page==='game'&&run&&run.phase==='pack'&&run.pack){const pid=String(run.pack.id||'');for(const [prefix,scene] of [['celestial','celestial_pack'],['arcana','arcana_pack'],['spectral','spectral_pack'],['bug','bug_pack'],['standard','standard_pack']])if(pid===prefix||pid==='jumbo_'+prefix||pid==='mega_'+prefix)return scene;}if(page==='home'&&tab==='strict-poker'&&playerLevel()>=50)return 'poker';if(page==='home'&&tab==='poker'&&pokerUnlocked())return 'poker';if(page==='home'&&['baccarat','high-low'].includes(tab)&&chillUnlocked())return tab;if(page==='home'&&tab==='blackjack'&&blackjackUnlocked())return 'blackjack';if(page==='game'&&run&&FZ&&(run.chargeFrenzy||run.dialgaBurst||playerLevel()>=33)&&tableFrenzy().active)return 'frenzy';if(page!=='game'||!run||!(run.phase==='play'||animating))return 'table';if(playerLevel()>=5&&run.hands===1&&run.discards===0)return 'last_chance';return run.blindIndex===2?(run.ante>=8?'final_boss':'boss'):'table'}
 /* The retro theme brings its own chiptune. This is a configure-time override only:
   prefs.track is never rewritten, and it stays off while muted or at zero volume,
   so turning the theme off restores the track the player picked. */
 function retroThemeTrackHere(soundOn){
   if(!soundOn||prefs.muted||!prefs.music||!(Number(prefs.musicVolume)>0))return null;
   if(document.body.dataset.theme!=='retro')return null;
   return trackUnlocked('retro_felt')?'retro_felt':null;
 }
 function effectiveAudioPrefs(){
   const playerLevelNow=playerLevel(),soundOn=!conductPaused&&viewAllowed('sound');
   const intro=casinoPreludeHere()&&slotChosen&&!saveReadBlocked&&storageOK&&!cloudRestoring&&!conductPaused&&!storyEndingActive();
   const themeTrack=retroThemeTrackHere(soundOn);
   return {...prefs,playerLevel:playerLevelNow,sound:soundOn&&!!prefs.sound,muted:!soundOn||prefs.muted,
     music:soundOn&&!!prefs.music&&(musicEnabledHere()||intro),abandonedCasino:intro,
     abandonedPaused:viewPageAway||surveyViewActive()||slotBusy,
     musicJoker:ownsTableMusicJoker(),track:themeTrack||(trackUnlocked(prefs.track)?prefs.track:'poker_lounge'),
      bossDrama:Number.isInteger(playerLevelNow)&&playerLevelNow>=37&&playerLevelNow<=100,scene:intro?'table':musicScene(),sadHands:sadHandsHere(),packMega:page==='game'&&run&&run.phase==='pack'&&!!run.pack&&/^mega_/.test(String(run.pack.id||'')),kartTempo:page==='game'?E.kartSpeedSource(run):null};
 }
function refreshMusicStatus(){if(!viewAllowed('sound'))return;const el=$('#music-now-playing'),s=window.BOAudio?.status();if(!el||!s)return;if(s.abandonedCasino){el.textContent=(s.playingMusic?viewText('uiC.music.playing','Playing: '):viewText('uiC.music.selected','Selected: '))+'Abandoned Casino · original Level 1 score';return}if(s.scene==='poker'){el.textContent=(s.playingMusic?viewText('uiC.music.playing','Playing: '):viewText('uiC.music.selected','Selected: '))+viewMusicName(s.effectiveTrackName||s.arrangementName||'Quiet Reels')+' · '+viewText('uiC.music.mode.poker','Emerald Chill Poker · original relaxed score');return}if(['baccarat','high-low'].includes(s.scene)){const ui=window.BOEmeraldChillUI;el.textContent=ui.label(s.playingMusic?'playing':'selected',{track:viewMusicName(s.effectiveTrackName||s.arrangementName||ui.label(s.scene==='baccarat'?'musicBaccarat':'musicHighLow')),mode:ui.label('musicMode')});return}if(s.sadHands){el.textContent=(s.playingMusic?viewText('uiC.music.playing','Playing: '):viewText('uiC.music.selected','Selected: '))+viewMusicName(s.effectiveTrackName||'Fading Light')+' · '+viewText('uiC.music.mode.sad','Fading Light · slow piano and soft strings');return}const mode=s.scene==='frenzy'?viewText("uiC.music.mode.frenzy","Chipcore Frenzy · Dani-supplied recording"):s.scene==='celestial_pack'?viewText("uiC.music.mode.celestial_pack","Celestial Pack · Interstellar Chase"):s.scene==='arcana_pack'?viewText("uiC.music.mode.arcana_pack","Arcana Pack · The Wisdom of the Tarrots"):s.scene==='spectral_pack'?viewText("uiC.music.mode.spectral_pack","Spectral Pack · Spectral Reverie"):s.scene==='bug_pack'?viewText("uiC.music.mode.bug_pack","Bug Pack · Bugs Attack"):s.scene==='standard_pack'?viewText("uiC.music.mode.standard_pack","Standard Pack · original score"):s.scene==='last_chance'?viewText("uiC.music.mode.lastChance","Last Chance · dramatic piano, strings and a heartbeat"):s.scene==='final_boss'?(s.bossDrama?viewText("uiC.music.mode.finalDrama","Final Boss · Level 37 dramatic finale, rising tension and a bigger climax"):viewText("uiC.music.mode.final","Final Boss · deeper bass, heavy drums and a climax")):s.scene==='boss'?(s.bossDrama?viewText("uiC.music.mode.bossDrama","Boss Blind · Level 37 dramatic score, moving harmony and tense rhythms"):viewText("uiC.music.mode.boss","Boss Blind · dark, heavy arrangement")):viewText("uiC.music.mode.table","Table · original arrangement"),asset=typeof s.assetStatus==='string'?s.assetStatus:'';if(['celestial_pack','arcana_pack','spectral_pack','bug_pack','standard_pack'].includes(s.scene)&&s.packMega)mode+=' · '+viewText('uiC.music.mode.mega','Mega · intensified');if(s.uploadedSelection){
    const selected=viewMusicName(s.trackName), current=viewMusicName(s.effectiveTrackName);
    const dedicated=s.scene==='frenzy'||s.scene==='blackjack';
    const fallback=s.effectiveTrack!==s.track&&!dedicated;
    const playing=s.playingMusic&&(s.recordingPlaying||dedicated||fallback);
    const label=playing?viewText('uiC.music.playing','Playing: ')+current:viewText('uiC.music.selected','Selected: ')+selected;
    const detail=dedicated?' · '+s.arrangementName:
      ['queued','loading','decoding'].includes(asset)?' · Loading '+selected+'…':
      asset==='failed'?' · '+selected+' unavailable'+(playing&&fallback?' (original fallback)':''):
      s.recordingPlaying?' · Local soundtrack':'';
    el.textContent=label+detail;return;
  }if(s.track==='your_recording'){const frenzy=s.scene==='frenzy',playing=frenzy?s.playingMusic:s.recordingPlaying,name=frenzy?s.effectiveTrackName:s.trackName;
  const detail=frenzy?' · '+mode:['queued','loading','decoding'].includes(asset)?viewText('uiC.music.asset.loading',' · Loading local recording…'):asset==='failed'?(s.playingMusic?viewText('uiC.music.asset.userFallback',' · Recording unavailable; playing an original instead.'):viewText('uiC.music.asset.userUnavailable',' · Recording unavailable.')):s.scene!=='table'?' · '+mode:'';
  el.textContent=(playing?viewText('uiC.music.playing','Playing: '):viewText('uiC.music.selected','Selected: '))+viewMusicName(name)+detail;return}el.textContent=(s.playingMusic?viewText('uiC.music.playing','Playing: '):viewText('uiC.music.selected','Selected: '))+viewMusicName(s.trackName)+' · '+mode+(['deadly_roulette','george_street_shuffle','mining_by_moonlight'].includes(s.track)&&/queued|loading|decoding/.test(asset)?viewText("uiC.music.asset.loading"," · Loading local recording…"):s.track==='deadly_roulette'&&/error|fail|fallback/.test(asset)?viewText("uiC.music.asset.rouletteFallback"," · Recording unavailable; original roulette fallback"):['george_street_shuffle','mining_by_moonlight'].includes(s.track)&&/error|fail|fallback/.test(asset)?viewText("uiC.music.asset.originalFallback"," · Recording unavailable; original synthesized fallback"):'');}
function soundtrackCreditsRaw(){if(casinoPreludeHere())return '<p id="music-now-playing" class="build-note" aria-live="polite"></p><p class="build-note">'+viewCopy("settings.music.preludeNote","Abandoned Casino is a quiet original score for Level 1. The regular soundtrack unlocks at Level 2.")+'</p>';return ("<p id=\"music-now-playing\" class=\"build-note\" aria-live=\"polite\"></p><p class=\"build-note\">"+viewCopy("uiC.music.intro","Original arcade, roulette, casino, poker and blackjack compositions, plus the licensed recordings below. Level 58 adds twelve locally synthesized original scores: neo-soul, downtempo, nu-disco, broken beat, acoustic, chamber groove, Lydian jazz, ambient dub, chip-funk, swing and a final-boss piece. Boss Blinds switch to darker arrangements; Ante 8+ Boss Blinds add a final-boss climax. Level 5 unlocks emotional Last Chance music with 1 hand and no discards left. Your selected track returns afterward. Level 37 adds more dramatic Boss arrangements; table, Last Chance and Frenzy keep their own arrangements. Not the official Balatro soundtrack.")+("</p><p class=\"build-note\" id=\"music-attribution\">"+viewCopy("uiC.music.recordingsBy","Recordings by Kevin MacLeod: ")+("<a href=\"https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1600033\" target=\"_blank\" rel=\"noopener noreferrer\">Deadly Roulette</a>, <a href=\"https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300035\" target=\"_blank\" rel=\"noopener noreferrer\">George Street Shuffle</a>"+viewCopy("uiC.music.and",", and ")+("<a href=\"https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200089\" target=\"_blank\" rel=\"noopener noreferrer\">Mining by Moonlight</a>"+viewCopy("uiC.music.licensedUnder",". Licensed under ")+("<a href=\"https://creativecommons.org/licenses/by/4.0/\" target=\"_blank\" rel=\"noopener noreferrer\">"+viewCopy("uiC.music.license","Creative Commons Attribution 4.0")+("</a>"+viewCopy("uiC.music.afterLicense",". Original recordings included locally; George Street Shuffle and Mining by Moonlight unlock at Player 36. Boss and Last Chance modes add original backing and playback processing; Frenzy plays the Dani-supplied Chipcore Frenzy recording. No endorsement implied.")+"</p>"))))))+"<p class=\"build-note\">"+viewCopy("settings.music.added","13 added local soundtracks are available with Music at Level 2.")+"</p><details class=\"music-reference-list\"><summary>"+viewCopy("settings.music.savedRefs","Your saved music references · 23 tracks + 1 episode")+"</summary><p>"+viewCopy("settings.music.disclaimer","Links only — not installed in-game soundtracks or an embedded player. Audio versions, availability and age-appropriate content have not been checked. Check each version with a parent before listening.")+"</p><ol class=\"music-reference-links\"><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/7DNINTuM47Y5K1atO5fzVM\" target=\"_blank\" rel=\"noopener noreferrer\">Track 1 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/2BUrIh93klbWzqavdUkhPS\" target=\"_blank\" rel=\"noopener noreferrer\">Track 2 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/5Al5g9X9WrnPAd1ERD5yBH\" target=\"_blank\" rel=\"noopener noreferrer\">Track 3 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/2hW871jD3xTVv88X7yl8WU\" target=\"_blank\" rel=\"noopener noreferrer\">Track 4 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/0vCDS0iqM2eaMd4c6NZjGU\" target=\"_blank\" rel=\"noopener noreferrer\">Track 5 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/3t1Ef0X2SxOAAhLIVLJXvj\" target=\"_blank\" rel=\"noopener noreferrer\">Track 6 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/5AMlkhfcb7TEVghsY4ymdD\" target=\"_blank\" rel=\"noopener noreferrer\">Track 7 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/4IIhfvn5exIXltV9sznYtR\" target=\"_blank\" rel=\"noopener noreferrer\">Track 8 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/57Go7QqSJYzx5HNRCJgDDH\" target=\"_blank\" rel=\"noopener noreferrer\">Track 9 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/4b0IkQkyeovZTM83HbMPeF\" target=\"_blank\" rel=\"noopener noreferrer\">Track 10 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/5TjO0GOOon3R6YOnRFPwzk\" target=\"_blank\" rel=\"noopener noreferrer\">Track 11 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/66JGRk2u4f6ApmmPJYlSen\" target=\"_blank\" rel=\"noopener noreferrer\">Track 12 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/5LhcHHGIIfW7dEqqSI5PLP\" target=\"_blank\" rel=\"noopener noreferrer\">Track 13 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/7MToKxeepujquHIVLya6jt\" target=\"_blank\" rel=\"noopener noreferrer\">Track 14 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/3KciCD9vygI4rCHP0pWyof\" target=\"_blank\" rel=\"noopener noreferrer\">Track 15 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/5WIHTBujvgqKbbOp1mWQiz\" target=\"_blank\" rel=\"noopener noreferrer\">Track 16 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/0UvTwOubpQ12NcokWaw4yB\" target=\"_blank\" rel=\"noopener noreferrer\">Track 17 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/1DYTAJrspHHko3qfRC74NX\" target=\"_blank\" rel=\"noopener noreferrer\">Track 18 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/2vbfdmkmMKMY9JJVZck4c0\" target=\"_blank\" rel=\"noopener noreferrer\">Track 19 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/1ElK0DA8jIlibviqd6LAOP\" target=\"_blank\" rel=\"noopener noreferrer\">Track 20 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/6cG4pntR53v9PoblRTfbx3\" target=\"_blank\" rel=\"noopener noreferrer\">Track 21 ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/5KqldkCunQ2rWxruMEtGh0\" target=\"_blank\" rel=\"noopener noreferrer\">Track 22 · Strict Poker reference ↗</a></li><li data-music-reference-kind=\"track\"><a href=\"https://open.spotify.com/track/0NZPBYD5qbEWRs3PrGiRkT\" target=\"_blank\" rel=\"noopener noreferrer\">Track 23 · Unholy reference ↗</a></li><li data-music-reference-kind=\"episode\"><a href=\"https://open.spotify.com/episode/37TTpm4WFspptawmMM2myA\" target=\"_blank\" rel=\"noopener noreferrer\">Ocean chill · episode reference ↗</a></li></ol></details>"+(playerLevel()>=36?("<section id=\"player36-spotify\" class=\"build-note\"><strong>"+viewCopy("uiC.music.spotifyTitle","Exact official Spotify links · Player 36")+("</strong><p><a href=\"https://open.spotify.com/track/5EoaKB4CsNWRQAhd1Fpgd3\" target=\"_blank\" rel=\"noopener noreferrer\">George Street Shuffle</a> · <a href=\"https://open.spotify.com/track/1QV6tiMFM6fSOKOGLMHYYg\" target=\"_blank\" rel=\"noopener noreferrer\">Poker Face — Lady Gaga</a> · <a href=\"https://open.spotify.com/track/2deXdeB9GOHuwPCMNNbOZl\" target=\"_blank\" rel=\"noopener noreferrer\">Mining by Moonlight</a></p><p>"+viewCopy("uiC.music.spotifyNote","Poker Face opens externally in Spotify; its recording is not included for offline play. The two Kevin MacLeod recordings above are licensed local copies, not a claim of bit-identical Spotify masters. Nothing contacts Spotify until you open a link.")+"</p></section>")):'');}
function soundtrackCreditsHTML(){
 let html=soundtrackCreditsRaw();
 try{
  html=html.replace(/>([^<>]+↗)<\/a>/g,(all,label)=>{
   let m;
   if((m=/^Track (\d+) ↗$/.exec(label)))return '>'+viewSpan('settings.music.refTrack','Track {n} ↗',{n:m[1]})+'</a>';
   if((m=/^Track (\d+) · Strict Poker reference ↗$/.exec(label)))return '>'+viewSpan('settings.music.refStrictPoker','Track {n} · Strict Poker reference ↗',{n:m[1]})+'</a>';
   if((m=/^Track (\d+) · Unholy reference ↗$/.exec(label)))return '>'+viewSpan('settings.music.refUnholy','Track {n} · Unholy reference ↗',{n:m[1]})+'</a>';
   if(label==='Ocean chill · episode reference ↗')return '>'+viewSpan('settings.music.refOcean','Ocean chill · episode reference ↗')+'</a>';
   return all;
  });
 }catch(_){}
 return html;
}
window.addEventListener('bo-audio-status',refreshMusicStatus);
function coinUnlockIds(){return [...new Set((profile.progression?.unlockedJokers||[]).filter(id=>E.jokers.some(j=>j.id===id&&j.requiresCoinUnlock)))].sort()}
function newRunId(){return window.crypto?.randomUUID?'run-'+window.crypto.randomUUID():'run-'+Date.now()+'-'+(profile.runs+1)}
function presentLevelUp(result){if(!surveyViewActive())window.BOLevelUI?.awardXp?.(result);if(result?.fromLevel<100&&result?.toLevel===100)queueMicrotask(showMaximumLevel);}
function dismissLevelArt(){
 if(levelArtFrame)cancelAnimationFrame(levelArtFrame);
 levelArtFrame=0;levelArtPending=null;window.BOLevelUI?.hideLevelArt?.();
}
function levelArtAllowed(){
 return xpAudioReady&&viewProtectionActive()&&!slotBusy&&storageOK&&!cloudBusy&&!cloudPending&&!cloudRecoveryView&&
   !surveyViewActive()&&!nativeCoreProjection;
}
function queueConfirmedLevelArt(result){
 const {fromLevel,toLevel}=result;
 if(!Number.isInteger(fromLevel)||!Number.isInteger(toLevel)||fromLevel<1||toLevel>100||toLevel>playerLevel())return;
 const from=Math.max(levelArtThrough,fromLevel);
 if(toLevel<=from)return;
 // Only confirmed awards advance this tab-local display ceiling. Never queue a
 // replay for another page, slot, restore, or a temporarily hidden view.
 levelArtThrough=toLevel;
 if(!levelArtAllowed())return;
 const old=levelArtPending;
 if(old&&old.owner===writerGuard&&old.serial===cloudSerial){old.toLevel=toLevel;return;}
 const next=levelArtPending={fromLevel:from,toLevel,owner:writerGuard,serial:cloudSerial};
 // Observe the existing completion tail from the side. The action and its
 // auxiliary saves never await or depend on the artwork or the next frame.
 void Promise.resolve(window.BONativePlayerXP?.settled()).then(()=>{
  if(levelArtPending!==next)return;
  levelArtFrame=requestAnimationFrame(()=>{
   if(levelArtPending!==next)return;
   levelArtFrame=0;levelArtPending=null;
   try{
    if(!levelArtAllowed()||next.owner!==writerGuard||next.serial!==cloudSerial||next.toLevel>playerLevel()||!writerGuard?.status().writable||
       nativeRewardLockScope!==null||pairedSavePending()||surveys?.status().screenPhase)return;
    slotStore.assertCurrent();
    window.BOLevelUI?.showLevelArt?.(next.fromLevel,next.toLevel);
   }catch(_){/* Optional artwork never participates in save success or recovery. */}
  });
 }).catch(()=>{if(levelArtPending===next)dismissLevelArt();});
}
function xpAudioAllowed(){return xpAudioReady&&!cloudRestoring&&!saveReadBlocked&&!document.hidden&&writerGuard?.status().writable!==false}
function presentXpAward(result){
 // Detached registration is not presentation; the same original summary returns
 // only after confirmed whole-image publication. Present it exactly once.
 if(xpAwardsPresented.has(result))return;xpAwardsPresented.add(result);
 // Audio belongs to a real visible award, not to whether the gameplay HUD is mounted.
 // Motion synchronously cancels old SFX when scoring starts; schedule this new
 // durable chime after that cancellation, never in a timer or a replay backlog.
 // Recheck visibility/restore guards; sfx enforces preferences and trusted unlock.
  if(xpAudioAllowed())queueMicrotask(()=>{if(xpAudioAllowed())window.BOAudio?.sfx(result.superCriticalPayments>0?'interest_super_critical':result.critical&&result.criticalAwardedXp>0?'interest_critical':'xp',{amount:result.awardedXp})});
   if(result.fromLevel===1&&result.toLevel>=2&&playerLevel()>=2){
   syncCasinoTier();window.BOAudio?.configure(effectiveAudioPrefs());
   const credits=$('#soundtrack-credits');if(credits?.hasAttribute('data-casino-prelude')){credits.removeAttribute('data-casino-prelude');credits.innerHTML=soundtrackCreditsHTML();refreshMusicOptions();refreshMusicStatus();}
  }
  presentLevelUp(result);
  try{queueConfirmedLevelArt(result)}catch(_){/* The award is already confirmed; presentation is optional. */}
}
function queueLevelUp(result,committed=false){
 if(result&&typeof result==='object'&&Number.isFinite(result.awardedXp)&&result.awardedXp>0&&!result.duplicate&&result.ok!==false){
  if(xpAwardsSeen.has(result)&&!committed)return;xpAwardsSeen.add(result);
  if(committed)presentXpAward(result);else pendingXpAwards.push({result,progression:profile.progression});
 }else if(nativeCoreProjection)nativeCoreProjection.levelOnly.push(result);else presentLevelUp(result);
}
function settleXpAwards(committed){const awards=pendingXpAwards;pendingXpAwards=[];if(committed)for(const award of awards)if(award.progression===profile.progression)presentXpAward(award.result)}
function syncHudSpace(){const hud=$('#level-hud');if(!hud||document.body.classList.contains('save-slot-pending'))return;const height=Math.ceil(hud.getBoundingClientRect().height)+8;if(height>8&&document.body.style.getPropertyValue('--bo-hud-space')!==height+'px')document.body.style.setProperty('--bo-hud-space',height+'px');const clearance=height+56,html=document.documentElement;if(html.style.getPropertyValue('--bo-scroll-clearance')!==clearance+'px')html.style.setProperty('--bo-scroll-clearance',clearance+'px')}
function attentivePowerRequest(control){const section=document.getElementById('power-settings-controls'),level=playerLevel(),signature=powerPreferenceSignature(prefs),key=control?.dataset?.featurePower;if(!control||control.isConnected!==true||control.disabled||!section?.contains(control)||$('#overlay')?.hidden!==false||!$('#dialog-body')?.contains(control))throw Error('Open the current Settings controls before changing power preferences.');if(control.dataset.playerLevel!==String(level)||control.dataset.powerSignature!==signature)throw Error('This power control is stale. Inspect its current level and settings.');if(control.tagName!=='INPUT'||control.type!=='checkbox'||typeof control.checked!=='boolean'||level<window.BOFeaturePower.POLICY_LEVEL||!window.BOFeaturePower.KEYS.includes(key))throw Error('Feature switches require an actual Level 20 checkbox.');return {kind:'feature',level,signature,key,disabled:!control.checked};}
 function captureAttentivePowerControl(control){return {control,request:attentivePowerRequest(control),profile,run,stamp:JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature]),settingsRaw:localStorage.getItem(SETTINGS)}}
function verifyAttentivePowerControl(context){assertEconomyWritable();confirmedPowerPreferences();writerGuard?.assert();if(profile!==context.profile||run!==context.run||JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature])!==context.stamp||localStorage.getItem(SETTINGS)!==context.settingsRaw||JSON.stringify(attentivePowerRequest(context.control))!==JSON.stringify(context.request))throw new Error('This control context changed. Inspect the current Settings before choosing again.');return true}
function saveAttentivePowerPreference(context){let attempted=false;try{verifyAttentivePowerControl(context);const rawP=localStorage.getItem(PROFILE),rawR=localStorage.getItem(SAVE),rawS=localStorage.getItem(SETTINGS);if(rawP!==(lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw)||rawR!==(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw))throw new Error('The owned whole save changed before the policy write.');const durable=rawS===null?{}:JSON.parse(rawS),request=context.request,key='featurePower',next={...durable,[key]:window.BOFeaturePower.change(durable,request.key,request.disabled)};if(powerPreferenceSignature(next)===powerPreferenceSignature(prefs))return {ok:true,changed:false};const expected=JSON.stringify(next),check=settingRaw=>{assertEconomyWritable();writerGuard?.assert();slotStore?.assertCurrent();if(profile!==context.profile||run!==context.run||JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature])!==context.stamp||localStorage.getItem(PROFILE)!==rawP||localStorage.getItem(SAVE)!==rawR||localStorage.getItem(SETTINGS)!==settingRaw)throw new Error('Whole-save or Settings confirmation changed. Reload safely without retrying.');};check(rawS);attempted=true;if(!store(SETTINGS,next))throw new Error('Power preference saving was not confirmed.');check(expected);prefs[key]=next[key];return {ok:true,changed:true}}catch(error){return {ok:false,...(attempted?{uncertain:true}:{definite:true}),reason:error.message}}}
function restoreAttentivePowerControl(control){try{const key=control?.dataset?.featurePower;if(key&&window.BOFeaturePower.KEYS.includes(key)&&control.tagName==='INPUT')control.checked=!window.BOFeaturePower.settings(prefs).disabled.includes(key);window.BOPowerSettingsUI?.paint(document,profile,prefs);if(backgroundPower?.status().uncertain||saveReadBlocked||!storageOK)for(const input of document.getElementById('power-settings-controls')?.querySelectorAll('input,select')||[])input.disabled=true}catch(_){/* Read-only presentation cannot undo or retry an uncertain preference. */}}
function refreshAttentivePowerViews(request){refreshPlayerIdentity();refreshUsernameControls();updatePassiveButton();updatePassiveMoneyButton();window.BOLevelUI?.refresh();const detailed=$('#dialog-body [data-action="show-stats"]');if(detailed)detailed.disabled=!attentiveFeatureEnabled('statistics');for(const button of document.querySelectorAll('#app [data-action="market-open"]'))button.disabled=!attentiveFeatureEnabled('market');if(request.kind!=='feature')return;const nav=$('#app .tabbar');if(nav)nav.outerHTML=baseTabs();const related={statistics:['stats'],surveys:['surveys'],market:['stock-market'],cardGames:['blackjack','baccarat','high-low','poker']}[request.key]||[];if(page==='home'&&related.includes(tab)){const content=$('#home-content');if(content){content.innerHTML=renderHomeTab();decorateMoney(content)}if(attentiveTabEnabled(tab)){if(tab==='stock-market')market?.open();if(tab==='surveys')void surveys?.refresh()}}syncHudSpace()}
async function handleAttentivePowerControl(control){let context,result;try{context=captureAttentivePowerControl(control)}catch(error){result={ok:false,definite:true,reason:error.message}}if(context)try{result=await runAttentivePowerChange(()=>saveAttentivePowerPreference(context),()=>verifyAttentivePowerControl(context))}catch(error){powerBoundary=true;pauseAttentivePower(error);result={ok:false,uncertain:true,reason:error.message}}restoreAttentivePowerControl(control);const feedback=document.getElementById('power-settings-feedback');let message=result.ok?(result.result?.changed===false?'Already using that setting.':'Power preference saved.'):result.uncertain?'Power saving is uncertain and may already be saved. Do not retry or reset. Reload safely.':result.result?.reason||result.reason||'The setting was not changed. Inspect the current controls.';if(result.ok)try{refreshAttentivePowerViews(context.request)}catch(_){message+=' Reopen Settings to refresh its display.'}if(feedback)feedback.textContent=message;else toast(message);return result}
document.addEventListener('change',event=>{const control=event.target.closest('[data-feature-power]');if(control)handleAttentivePowerControl(control)});
function applyPersonalImages(){return CI?.apply(viewAllowed('customImages')?prefs.customImages:null,playerLevel())}
function applyPersonalText(){return TC?.apply(viewAllowed('textAppearance')?prefs.textStyle:null,playerLevel())}
/* v19-26·r: the Passive Money button used to be rebuilt on every paint, and
 * rebuilding it runs the verified status read (a deep copy of the run plus four
 * storage fences: ~19 ms of a ~49 ms paint). The panel's own 250 ms heartbeat
 * already repaints it once per displayed second, so a paint only has to repaint
 * it when one of the cheap values the button is built from actually changed.
 * The signature is the input, never the painted result, and any failure falls
 * back to painting. */
let passiveMoneyPaintInputs=null;
function passiveMoneyButtonInputs(){
 try{
  return [page,playerLevel(),E?.kartOpen?.(run)?1:0,E?.kartLive?.(run)?1:0,run?.kart?.place??'',motionPreference()?1:0,surveyViewActive()?1:0,$('#passive-money-button')?1:0,$('#passive-xp-button')?1:0].join('|');
 }catch(_){return null}
}
function updatePassiveMoneyButtonForPaint(){
 const inputs=passiveMoneyButtonInputs();
 if(inputs!==null&&inputs===passiveMoneyPaintInputs)return;
 passiveMoneyPaintInputs=inputs;
 try{updatePassiveMoneyButton()}catch(error){passiveMoneyPaintInputs=null;throw error}
}
function refreshProgressPresentation(){if(surveyViewActive()||cardProjection?.state?.dealing)return false;syncDisplayViews();window.BOPowerSettingsUI?.paint(document,profile,prefs);syncLevel20Polish();syncLevel34Shine();syncGamePolish61();syncCleanGameUI();window.BOAudio?.configure(effectiveAudioPrefs());refreshMusicStatus();window.BOLevelUI?.refresh();potions?.refresh();window.BOLevelUI?.applyTheme(prefs);applyPersonalImages();applyPersonalText();refreshCustomImageControls();refreshTextAppearanceControls();refreshUsernameControls();refreshPlayerIdentity();syncAudioButton();updatePassiveButton();updatePassiveMoneyButtonForPaint();syncLevel41Light();if($('#theme-select'))$('#theme-select').disabled=!playerBuffs().themes;refreshMusicOptions();if(typeof renderDialogEmerald==='function')renderDialogEmerald();decorateMoney($('#level-hud'));decorateMoney($('#dialog-body'));emerald?.updateOnRender?.();presentBlackjackSpeech();presentChillSpeech();presentPokerSpeech();paintExpansionBars();queueMicrotask(showMaximumLevel);return true}
function syncRunOptions(){if(!run)return;const mode=prefs.handSortMode==='suit'?'suit':'rank',deal=playerLevel()>=10&&prefs.level10Deal===true;if(E.setHandSort&&run.handSortMode!==mode)E.setHandSort(run,mode);if(E.setLevel10Deal&&run.level10Deal!==deal)E.setLevel10Deal(run,deal)}
function movingPanelsReady(continuing=false){if(!viewAllowed('movingMode')||playerLevel()<10||page!=='game'||!run||animating||cloudBusy||cloudRestoring||saveReadBlocked||slotBusy||customImageBusy||cloudPending||cloudClient?.status().pending||cloudClient?.status().recovery?.active||surveyViewActive()||surveys?.status().pending||dailyStreak?.status().pending||dailyTasks?.status().pending||!continuing&&interest?.status().pending)return false;try{assertEconomyWritable();return true}catch(_){return false}}
function saveFunpackCosmetics(patch){
  try{
    assertEconomyWritable();
    const current=prefs.funpack&&typeof prefs.funpack==='object'?prefs.funpack:{};
    const next={...prefs,funpack:{...current,version:1,...patch}};
    if(!store(SETTINGS,next)||localStorage.getItem(SETTINGS)!==JSON.stringify(next))return false;
    assertEconomyWritable();prefs=next;return true;
  }catch(_){return false;}
}
/* v19-27·a: the theme rows write the choice at once (not only on Save), so a
   theme survives the very next repaint, any action and a reload. Same guarded
   writer as every other setting; a failed write leaves the old value. */
function saveThemeChoice(theme){
  try{
    assertEconomyWritable();
    if(!playerBuffs().themes||typeof theme!=='string'||!theme||theme.length>64)return false;
    if(prefs.theme===theme)return true;
    const next={...prefs,theme};
    if(!store(SETTINGS,next)||localStorage.getItem(SETTINGS)!==JSON.stringify(next))return false;
    assertEconomyWritable();prefs=next;return true;
  }catch(_){return false;}
}
try{window.BOFunpackHost=Object.freeze({version:1,save:saveFunpackCosmetics,level:()=>playerLevel(),prefs:()=>prefs,render:()=>render(),run:()=>run});}catch(_){/* Cosmetics are optional; a missing host only hides the pickers. */}
function saveMovingPanelLayout(layout){if(!movingPanelsReady()||window.BOMovingPanels?.validate(layout)!==true)return false;const next={...prefs,panelLayout:window.BOMovingPanels.normalize(layout)};try{assertEconomyWritable();if(!store(SETTINGS,next)||localStorage.getItem(SETTINGS)!==JSON.stringify(next))return false;assertEconomyWritable();prefs=next;return true}catch(_){return false}}
function abandonRunButton(){return run&&['select','play','cashout','shop','pack'].includes(run.phase)?btn('Abandon run','abandon-run','danger small'):''}
function movingModeButton(){return playerLevel()<10?'':btn('Moving Mode','moving-mode','ghost small',page!=='game'||!run,'title="Move whole panels only. Save keeps the layout in this save slot; Reset restores the original."'+viewSurface('movingMode'))}
function startMovingMode(){if(playerLevel()<10){toast('Moving Mode unlocks at Level 10.');return false}if(!movingPanelsReady()){toast('Finish the current action in the writable save tab, then retry Moving Mode.');return false}closeModal();return movingPanels?.start()===true}
function level10DealButton(inSettings=false){if(playerLevel()<10)return '';const on=prefs.level10Deal===true;return btn(viewCopy(on?'uiC.settings.dealOn':'uiC.settings.dealOff','Level 10 deal: '+(on?'ON':'OFF')),'toggle-level10-deal','ghost small level10-deal-toggle',false,(inSettings?'id="settings-level10-deal" ':'')+'aria-pressed="'+on+'" '+viewAttribute('title','uiC.settings.dealTitle',"ON: +1 Hand Size, final Chips ×1.05 and final Mult ×1.01; pay $3 when a round ends. OFF: no deal buffs or future tax."))}
function refreshLevel10Controls(){document.querySelectorAll('[data-action="toggle-level10-deal"]').forEach(button=>{const on=playerLevel()>=10&&prefs.level10Deal===true;viewLeaf(button,on?'uiC.settings.dealOn':'uiC.settings.dealOff','Level 10 deal: '+(on?'ON':'OFF'));button.setAttribute('aria-pressed',String(on));button.disabled=playerLevel()<10})}
function toggleLevel10Deal(){if(playerLevel()<10){toast('The optional deal unlocks at Level 10.');return}let changed=false;const enabled=prefs.level10Deal!==true,saved=act(()=>{if(run){if(!E.setLevel10Deal)throw new Error('The deal engine is unavailable.');E.setLevel10Deal(run,enabled)}prefs.level10Deal=enabled;changed=true},'click');if(changed){refreshLevel10Controls();toast(saved?(enabled?'Level 10 deal ON: +1 Hand Size, +5% final Chips, +1% final Mult; $3 tax per completed round. Extra hand slot fills on the next normal draw.':'Level 10 deal OFF: no deal buffs or future round tax. Finished-round taxes are not refunded.'):'Deal changed in this tab, but could not be saved.')}}
function syncProgression(){if(!PG)return;syncPotionClock();if(LEVEL_RULES.gateMode&&profile.progression.gateMode!==LEVEL_RULES.gateMode){const from=playerLevel();PG.setGateMode(profile.progression,LEVEL_RULES.gateMode,playerXpConfig());queueLevelUp({fromLevel:from,toLevel:playerLevel()})}if(run){if(E.setPlayerLevel&&(!run.progressionEnabled||run.playerLevel!==playerLevel())){capturePassiveJoker();E.setPlayerLevel(run,playerLevel());capturePassiveJoker();}if(E.setCoinUnlocks&&JSON.stringify(run.coinUnlocks||[])!==JSON.stringify(coinUnlockIds()))E.setCoinUnlocks(run,coinUnlockIds());if(run._uiId&&run.progressEvents?.length){const previousCursor=profile.progression.cursors[run._uiId]||0;const result=PG.applyEvents(profile.progression,run._uiId,run.progressEvents,playerXpConfig(),coreActionNow());if(!hasRunMode(run)&&window.BOStats)window.BOStats.recordEvents(profile,run._uiId,run.progressEvents,previousCursor,profile.progression.cursors[run._uiId]||previousCursor);queueLevelUp(result);if(E.setPlayerLevel&&run.playerLevel!==playerLevel()){capturePassiveJoker();E.setPlayerLevel(run,playerLevel());capturePassiveJoker();}}}if(playerLevel()>=30&&playerLevel()<100){const result=PG.addAwardedXp(profile.progression,0,undefined,playerXpConfig());queueLevelUp(result);if(run&&E.setPlayerLevel&&run.playerLevel!==playerLevel()){capturePassiveJoker();E.setPlayerLevel(run,playerLevel());capturePassiveJoker();}}syncRunOptions();if(!nativeCoreProjection)refreshProgressPresentation()}
const _foodToastBindings=new WeakSet();
function foodQueuedBinding(id,canonical){const source='{value1} queued for the next Blind.',key='uiC.food.appQueued',name=window.BOFoodBar?.nameParameter?.(id,canonical);if(!i18n||!window.BOI18nAuthored||window.BOI18nCatalogs?.['en-US']?.[key]!==source||!name||typeof name!=='object'||name.kind!=='authored-name')return null;const binding=Object.freeze({key,source,params:Object.freeze({value1:name})});_foodToastBindings.add(binding);return binding}
function foodTicketsHTML(count){const legacy='View the bar · '+count+' tickets',short=count===1?'appOpenOne':'appOpenMany',source='View the bar · {value1} tickets',key='uiC.food.'+short,H=window.BOI18nAuthored;if(!Number.isSafeInteger(count)||count<0||typeof H?.numberParameter!=='function'||window.BOI18nCatalogs?.['en-US']?.[key]!==source)return esc(legacy);return H.sourceSpan(key,source,{value1:H.numberParameter(count)})}
function foodNameHTML(id,canonical){return typeof canonical==='string'&&window.BOFoodBar?.nameHTML?window.BOFoodBar.nameHTML(id,canonical):esc(canonical)}
/* Internal ledger validators name the invariant they enforce, which is useful in
 * a console and unreadable to a player. Keep the sentence, keep the detail. */
/* v19-07 diagnostic build id: stamped in the Settings footer and under a masked
 * notice, so one photo says which build is really running.
 * v19-26·j: generated from version.json by qa/build-stamp.py and gated by
 * qa/check-build-stamp.py — never hand-edited, because a hand-copied stamp is
 * exactly how the stale-build banner ended up firing on every single load. */
const BUILD_STAMP='v19-28';

// ---- v19-11 stale-build detector -------------------------------------------------
// A tab left open across a deploy keeps running old code against new saves; that
// is how a v19-08 tab reported an error the live build no longer has. One tiny
// same-origin file says which build is live, the tab compares stamps and offers a
// reload. Never automatic, never while a write is in flight, never while hidden,
// and every failure (offline, 404, bad JSON, missing file) is a silent no-op.
const BUILD_WATCH_MS=60000;
let buildWatchAt=-Infinity,buildWatchLatest=null;
function buildWatchParse(text){try{const v=JSON.parse(text);if(!v||typeof v!=='object'||Array.isArray(v))return null;const s=v.stamp;if(typeof s!=='string'||s.length<1||s.length>64)return null;return s}catch(_){return null}}
function buildWatchHref(path,hash,stamp){return String(path)+'?v='+encodeURIComponent(stamp)+String(hash||'')}
function buildWatchShould(now,last,hidden,busy){if(hidden===true)return false;if(busy===true)return false;return !(now-last<BUILD_WATCH_MS)}
function buildWatchNeeds(local,remote){const a=String(local||'').split(' ')[0],b=String(remote||'').split(' ')[0];return b.length>0&&b!==a}
/* His call: the banner must be dismissible. The dismissed stamp lives in its own
 * standalone key, never inside the save and never in CS.KEYS, so a full or blocked
 * store just means it shows again next load instead of breaking anything. */
const BUILD_WATCH_DISMISSED='danis-table.build-watch.dismissed';
let buildWatchDismissedStamp=null;
function buildWatchDismissed(){try{const v=localStorage.getItem(BUILD_WATCH_DISMISSED);return typeof v==='string'&&v.length>0&&v.length<=64?v:null}catch(_){return buildWatchDismissedStamp}}
function buildWatchDismiss(stamp){
 const value=String(stamp||'').slice(0,64);buildWatchDismissedStamp=value;
 try{localStorage.setItem(BUILD_WATCH_DISMISSED,value)}catch(_){}
 try{const node=document.getElementById('build-watch');if(node&&node.parentNode)node.parentNode.removeChild(node)}catch(_){}
 return value;
}
function buildWatchBusy(){try{if(localStorage.getItem('danis-table.tutorial-journal.v1')!==null)return true;if(localStorage.getItem('danis-table.tutorial-journal.commit-marker.v6')!==null)return true;const tx=window.BONativeFeatureTransaction;if(tx&&typeof tx.status==='function'&&tx.status().writable===false)return true}catch(_){return true}return false}
function buildWatchBanner(doc,stamp){
 try{
  let node=doc.getElementById('build-watch');
  if(!node){
   node=doc.createElement('div');node.id='build-watch';node.setAttribute('role','status');
   node.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:14px;background:#1b2430;color:#f3f6fa;box-shadow:0 8px 24px rgba(0,0,0,.45);font:600 14px/1.3 system-ui,sans-serif';
   const text=doc.createElement('span');text.textContent='New version available \u2014 tap to reload';node.appendChild(text);
   const group=doc.createElement('span');group.style.cssText='display:flex;gap:8px;align-items:center;flex:0 0 auto';
    const close=doc.createElement('button');close.type='button';close.className='btn ghost small';close.setAttribute('data-build-dismiss','');close.setAttribute('aria-label','Dismiss');close.textContent='\u00d7';group.appendChild(close);
    const button=doc.createElement('button');button.type='button';button.className='btn primary small';button.setAttribute('data-build-reload','');button.textContent='Reload';group.appendChild(button);node.appendChild(group);
   (doc.body||doc.documentElement).appendChild(node);
  }
  const button=node.querySelector('[data-build-reload]');
  if(button)button.onclick=function(){try{location.replace(buildWatchHref(location.pathname,location.hash,stamp))}catch(_){}};
  const close=node.querySelector('[data-build-dismiss]');
  if(close)close.onclick=function(){buildWatchDismiss(stamp)};
  node.setAttribute('data-build-stamp',stamp);
  return node;
 }catch(_){return null}
}
async function buildWatchPoll(){
 try{
  const now=Date.now();
  if(!buildWatchShould(now,buildWatchAt,document.hidden===true,buildWatchBusy()))return null;
  buildWatchAt=now;
  const response=await fetch('version.json?t='+now,{cache:'no-store',credentials:'same-origin'});
  if(!response||response.ok!==true)return null;
  const stamp=buildWatchParse(await response.text());
  if(!stamp)return null;
  buildWatchLatest=stamp;
  if(!buildWatchNeeds(BUILD_STAMP,stamp))return stamp;
  if(buildWatchDismissed()===stamp)return stamp;
  buildWatchBanner(document,stamp);
  return stamp;
 }catch(_){return null}
}
setTimeout(function(){void buildWatchPoll()},5000);
let toastReason=null;
function playerMessage(text){const s=text==null?'':String(text);
// Two additions for the live blocker: the native XP coordinator's own message and
// the save validator's "Unsupported ..." family. Everything else keeps its text.
if(!/^(?:XP cost policy|Expansion rewards|Poker ledger|Materials ledger|Cost policy|Slots ledger|Native Player XP): /.test(s)&&!/^Unsupported /.test(s)&&!/^(?:Faucet\/chat authority|Optional authority|authority pair)/i.test(s)){toastReason=null;return s;}
try{const box=window.BODiagnosticsNotices=window.BODiagnosticsNotices||[];box.push({at:Date.now(),text:s});if(box.length>20)box.shift();console.warn('Table notice kept for diagnosis:',s)}catch(_){}
toastReason=s.length>120?s.slice(0,119)+'\u2026':s;
return 'Something in the table\u2019s numbers needs attention. Your save is safe; the details are in the console.'}
function toast(text,authored=null){const node=$('#toast');node.removeAttribute('data-i18n');node.removeAttribute('data-i18n-params');node.textContent=companionSystemText(playerMessage(text));const reason=toastReason;if(authored&&_foodToastBindings.has(authored)&&window.BOI18nCatalogs?.['en-US']?.[authored.key]===authored.source&&text===authored.source.replace('{value1}',authored.params.value1.source)&&node.textContent===text){node.setAttribute('data-i18n',authored.key);node.setAttribute('data-i18n-params',JSON.stringify(authored.params));i18n?.apply(node);}decorateMoney($('#toast'));if(reason){const line=document.createElement('span');line.className='toast-reason';line.textContent=BUILD_STAMP+' \u00b7 '+reason;node.appendChild(line)}$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3200)}
function syncAudioButton(){refreshCompanionRecapDisplay();const b=$('#audio-toggle'),a=window.BOAudio;if(!b)return;b.hidden=!viewAllowed('sound');if(b.hidden)return;if(!a){b.disabled=true;return}const s=a.status(),off=prefs.muted||(!prefs.sound&&!effectiveAudioPrefs().music);b.disabled=!s.available;b.textContent=off?'🔇':s.unlocked?'♫':'♪';const key=!s.available?'uiC.audioToggle.title.unavailable':off?'uiC.audioToggle.title.off':s.unlocked?'uiC.audioToggle.title.unlocked':'uiC.audioToggle.title.locked',canonical=!s.available?'Audio is unavailable in this browser':off?'Audio muted · tap to enable':s.unlocked?'Mute audio (M)':'Tap to enable sound and music';viewScalarAttribute(b,'title',key,canonical);viewScalarAttribute(b,'aria-label',key,canonical);b.setAttribute('aria-pressed',String(!off))}
function unlockAudio(){if(!viewAllowed('sound'))return;const a=window.BOAudio;if(!a)return;try{a.unlock().then(syncAudioButton).catch(()=>{})}catch(e){syncAudioButton()}}
function toggleAudio(){if(!viewAllowed('sound'))return;const a=window.BOAudio;if(!a)return;if(!prefs.sound&&!effectiveAudioPrefs().music){settings();return}const s=a.status();if(!s.unlocked||s.contextState!=='running')prefs.muted=false;else prefs.muted=!prefs.muted;a.configure(effectiveAudioPrefs());store(SETTINGS,prefs);if(!prefs.muted)unlockAudio();syncAudioButton()}
function applyAudioForm(changed){if(!viewAllowed('sound')||!$('#sound-select'))return;prefs.sound=$('#sound-select').value==='on';if(!$('#music-select').disabled&&musicSwitchEnabled())prefs.music=$('#music-select').value==='on';const track=$('#music-track');if(track&&!track.disabled&&trackUnlocked(track.value)&&(trackUnlocked(prefs.track)||changed?.id==='music-track'))prefs.track=track.value;prefs.sfxVolume=Number($('#sfx-volume').value)/100;prefs.musicVolume=Number($('#music-volume').value)/100;$('#sfx-volume-value').innerHTML=viewVolumePercentHTML(prefs.sfxVolume);$('#music-volume-value').innerHTML=viewVolumePercentHTML(prefs.musicVolume);window.BOAudio?.configure(effectiveAudioPrefs());store(SETTINGS,prefs);syncAudioButton()}
function soundEffect(effect,frame){if(effect==='cashout'&&frame?.bankrollMoney?.sounds)return;const name={deal:'deal',discard:'discard',play:'play',purchase:'purchase',cashout:'coin',pack:'pack',use:'joker',move:'click',reroll:'discard'}[effect];if(name)window.BOAudio?.sfx(name)}
// Action-local ownership, never an offer, render observer or saved seen-list.
function ownedEditionCues(state){
 const cues=new Map();
 const add=(kind,id,edition)=>{
  const cue=edition==='foil'?'edition_foil':edition==='holo'||edition==='holographic'?'edition_holo':edition==='poly'||edition==='polychrome'?'edition_poly':edition==='negative'?'negative':null;
  if(cue&&id!=null)cues.set(kind+id,cue);
 };
 for(const card of state?.cards||[])add('card:',card.id,card.edition);
 for(const joker of state?.jokers||[])add('joker:',joker.uid,joker.edition);
 for(const joker of state?.jokerReserve||[])add('joker:',joker.uid,joker.edition);
 for(const item of state?.consumables||[])add('consumable:',item.uid,item.edition);
 // The workshop still holds the original, not the unclaimed upgrade result.
 const reserved=state?.emeraldWorkshop?.job?.input;
 if(reserved)add('card:',reserved.id,reserved.edition);
 return cues;
}
function acquiredEditionCues(before,runId,state){
 if(!before||!state||state._uiId!==runId)return [];
 const gained=[];
 for(const [id,cue] of ownedEditionCues(state))if(before.get(id)!==cue)gained.push(cue);
 return gained;
}
function playEditionCues(cues){
 if(!cues.length)return;
 // Distinguish copies created in one action, e.g. Cryptid, without a timer or replay queue.
 const spacing=Math.min(.085,.24/Math.max(1,cues.length-1));
 cues.forEach((cue,i)=>window.BOAudio?.sfx(cue,{delay:i*spacing}));
}
const supportedAchievements=new Set(['ante_up','ante_upper','heads_up','card_player','card_discarder','nest_egg','royale','retrograde','score_10k','score_1000k','score_100000k','tiny_hands','big_hands','speedrunner','you_get_what_you_get','roi','flushed','shattered','legendary','astronomy','cartomancy','clairvoyance','extreme_couponer','fusion_artisan','joker_level_five','eight_card_hand','rune_reader','daily_challenger','runic_victory']);
if((E?.stakes||[]).length>=8)for(const id of ['low_stakes','mid_stakes','high_stakes','completionist_plus'])supportedAchievements.add(id);if((E?.jokers||[]).length>=150)supportedAchievements.add('completionist_plus_plus');if((E?.challenges||[]).length===20)for(const id of ['rule_bender','rule_breaker'])supportedAchievements.add(id);if((E?.jokers||[]).length>=150&&(E?.packs||[]).length>=15)supportedAchievements.add('completionist');
function checkAchievements(){if(!run||hasRunMode(run))return;const checks={ante_up:run.ante>=4,ante_upper:run.ante>=8,heads_up:run._uiOutcome==='won',card_player:profile.cardsPlayed>=2500,card_discarder:profile.cardsDiscarded>=2500,nest_egg:run.money>=400,royale:!!run._uiRoyal||run.lastResult?.name==='Royal Flush',retrograde:Object.values(run.levels||{}).some(n=>n>=10),score_10k:profile.best>=10000,score_1000k:profile.best>=1000000,score_100000k:profile.best>=100000000,tiny_hands:run.cards.length<=20,big_hands:run.cards.length>=80,speedrunner:run._uiOutcome==='won'&&(run._uiRoundsStarted??99)<=12,you_get_what_you_get:run._uiOutcome==='won'&&(run._uiRerolls||0)===0,roi:(run._uiVouchersByAnte4||0)>=5,flushed:!!run._uiFlushed,shattered:(run.lastResult?.glassBroken||0)>=2,low_stakes:!run.challengeId&&run._uiOutcome==='won'&&run.stakeIndex>=1,mid_stakes:!run.challengeId&&run._uiOutcome==='won'&&run.stakeIndex>=3,high_stakes:!run.challengeId&&run._uiOutcome==='won'&&run.stakeIndex>=7,completionist_plus:E.decks.every(d=>profile.deckStakeWins[d.id]>=7),completionist_plus_plus:E.jokers.length>=150&&E.jokers.every(j=>profile.jokerStakeWins[j.id]>=7),rule_bender:Object.keys(profile.challengeWins).some(id=>E.challenges?.some(c=>c.id===id)),rule_breaker:E.challenges?.length===20&&E.challenges.every(c=>profile.challengeWins[c.id]),fusion_artisan:Array.isArray(run.jokers)&&run.jokers.some(j=>j&&(j.fused||Array.isArray(j.fusedFrom)&&j.fusedFrom.length>0)),joker_level_five:Array.isArray(run.jokers)&&run.jokers.some(j=>j&&(j.jlevel||1)>=5),eight_card_hand:((run.stats?.handCounts?.eight_flush||0)+(run.stats?.handCounts?.eight_straight||0))>0,rune_reader:(run.stats?.runesUsed||0)>0,daily_challenger:Object.keys(profile.dailyChallenge||{}).length>0,runic_victory:(profile.deckWins?.runic||0)>=1};if(window.BOCollection)Object.assign(checks,window.BOCollection.milestones(profile,run,E));for(const a of window.BOAchievements||[]){if(supportedAchievements.has(a.id)&&checks[a.id]&&!profile.achievements.includes(a.id)){profile.achievements.push(a.id);if(nativeCoreProjection)nativeCoreProjection.notices.push('Local milestone: '+a.name);else toast('Local milestone: '+a.name)}}}
 function syncStats(){flushVisibleTime();syncProgression();if(nativeCoreProjection)foldNativePassiveMoney(nativeCoreProjection);if(!run||hasRunMode(run))return;if(run.ante>4)run._uiPassedAnte4=true;const s=run.stats||{},old=run._uiStats||{};for(const [field,key]of [['handsPlayed','hands'],['discardsUsed','discards'],['cardsPlayed','cardsPlayed'],['cardsDiscarded','cardsDiscarded'],['blindsWon','blinds'],['moneyEarned','money']])profile[key]+=Math.max(0,(Number(s[field])||0)-(Number(old[field])||0));profile.best=Math.max(profile.best,Number(s.bestHand)||0,Number(run.lastResult?.total)||0);profile.ante=Math.max(profile.ante,run.ante||1);for(const[k,v]of Object.entries(s.handCounts||{}))profile.handCounts[k]=(profile.handCounts[k]||0)+Math.max(0,v-(old.handCounts?.[k]||0));run._uiStats=JSON.parse(JSON.stringify(s));if(!run._uiOutcome&&['won','lost'].includes(run.phase)){run._uiOutcome=run.phase;if(run.phase==='won'){profile.wins++;profile.deckWins[run.deckId]=(profile.deckWins[run.deckId]||0)+1;const stake=Number.isInteger(run.stakeIndex)?run.stakeIndex:0;if(run.challengeId)profile.challengeWins[run.challengeId]=true;else{const original=originalStakeRecords();if(stake<=7)original[run.deckId]=Math.max(original[run.deckId]??-1,stake);profile.deckStakeWins[run.deckId]=Math.max(profile.deckStakeWins[run.deckId]??-1,stake);for(const j of run.jokers)profile.jokerStakeWins[j.id]=Math.max(profile.jokerStakeWins[j.id]??-1,stake)}}else profile.losses++}checkAchievements()}

// Older run.wallet fields are inert compatibility metadata: never grant, spend,
// convert, initialize or remove them. Ordinary game money is the only payment.
function validateLegacyRunWallet(){if(!run)return;if(Object.prototype.hasOwnProperty.call(run,'wallet')&&(!RW||!RW.validate(run.wallet)))throw new Error('Older run metadata needs attention. No balance was changed.');if('passiveMoney' in run){const d=Object.getOwnPropertyDescriptor(run,'passiveMoney');if(!d||!d.enumerable||!Object.prototype.hasOwnProperty.call(d,'value')||d.value===undefined||!PM||!PM.validate(d.value))throw new Error('Passive Money save needs attention. No balance was changed.');}}
function runSlotStamp(){if(!slotStore||!slotChosen)throw new Error('Choose a writable save slot first.');slotStore.assertCurrent();const m=slotStore.read();return JSON.stringify([m.active,m.revision,m.slots[m.active-1].generation])}
function assertRunPurchaseReady(gold=false){slotIdle();if(!E.purchaseQuote)throw new Error('The purchase module is unavailable.');if(page!=='game'||document.hidden||!$('#overlay').hidden||slotBusy||customImageBusy||movingPanels?.status().editing||cloudPending||passivePolling)throw new Error('Finish the current dialog, save, image, Moving Mode or cloud action, then retry.');if(!writerGuard)throw new Error('Save ownership is unavailable. Reload safely.');writerGuard.assert();runSlotStamp();if((!gold&&playerLevel()<33)||!run||!['select','play','cashout','shop','pack'].includes(run.phase))throw new Error('An active run is required.');if(!run._uiId||run.progressionEnabled!==true||run.playerLevel!==playerLevel())throw new Error('This run’s actual level has not been saved yet. Finish the current action or reload safely.');validateLegacyRunWallet();}
function runPurchasePotionStamp(){return JSON.stringify([profile.potions?.revision||0,PT&&profile.potions?PT.current(profile.potions,Date.now())?.uid||null:null])}
 function runPurchaseMeta(kind,index,bank=true){
  if(kind==='reroll'&&bank&&E.momentumFreeReroll(run))return {action:'reroll',momentumReroll:true};
  return kind==='item-use'?{action:'buy-use',index,itemType:run.shop.items[index]?.type}:kind==='item'?{action:'buy',index,itemType:run.shop.items[index]?.type}:kind==='voucher'?{action:'voucher'}:kind==='pack'?{action:'pack',index}:kind==='boss'?{action:'reroll-boss'}:{action:E.rankFreeReroll(run)?'rank-free-reroll':'reroll'};
 }
function runPurchaseSound(kind){return kind==='pack'?'pack':kind==='reroll'||kind==='boss'?'reroll':'purchase'}
function withNativeShopSource(target,fn){const source=nativeCoreProjection?.bankrollSource;return target&&source?E.withBankrollSource(target,source,fn):fn()}
 function applyRunPurchase(target,kind,index,payment,targets){CS.bindRankRewards(profile,target);return withNativeShopSource(target,()=>withPokerEngine(target,()=>{
 let discovery=null;
 if(kind==='item')E.buy(target,index,payment);
 else if(kind==='item-use'){const item=target.shop.items[index];E.buyUse(target,index,targets,payment,{actualLevel:playerLevel()});discovery={kind:item.type==='planet'?'planets':'tarots',id:item.id}}
  else if(kind==='reroll'){const free=E.rankFreeReroll(target);E.reroll(target,payment);if(!free)target._uiRerolls=(target._uiRerolls||0)+1}
   else if(kind==='voucher'){const id=(index===1?target.shop?.cinemaVoucher:target.shop?.voucher)?.id,qualified=target.ante<=4&&!target._uiPassedAnte4;E.buyVoucher(target,payment,index);if(id){target._uiPurchasedVouchers=[...new Set([...(target._uiPurchasedVouchers||[]),id])];discovery={kind:'vouchers',id}}if(qualified)target._uiVouchersByAnte4=(target._uiVouchersByAnte4||0)+1}
 else if(kind==='pack'){const id=target.shop.packs[index]?.id;E.openPack(target,index,payment);if(id)discovery={kind:'packs',id}}
 else if(kind==='boss')E.rerollBoss(target,payment);
 else throw new Error('Unknown run-cash purchase.');return discovery;
}))}
function discoverRunPurchase(d){if(d&&!hasRunMode(run))window.BOCollection?.add(profile,d.kind,d.id)}
function assertRunPurchaseContext(c){assertRunPurchaseReady();if(!c||c.run!==run||c.profile!==profile||c.level!==playerLevel()||c.runId!==run._uiId||c.cloudSerial!==cloudSerial||c.slot!==runSlotStamp()||c.reset!==economyResetSignature||c.potions!==runPurchasePotionStamp()||c.unlocks!==JSON.stringify(coinUnlockIds())||c.kind==='item-use'&&JSON.stringify(c.targets)!==JSON.stringify(nativeIds()))throw new Error('This purchase changed. Choose the purchase again.');const quote=E.purchaseQuote(run,c.kind,c.index);if(quote.token!==c.quote.token||quote.price!==c.quote.price)throw new Error('The offer, run or balance changed. Choose the purchase again.');return quote}
function requestRunPurchase(kind,index){
 const targets=kind==='item-use'?nativeIds():undefined;
 if(playerLevel()<33)return act(()=>discoverRunPurchase(applyRunPurchase(run,kind,index,undefined,targets)),runPurchaseSound(kind),runPurchaseMeta(kind,index));
 try{
  assertRunPurchaseReady();const quote=E.purchaseQuote(run,kind,index),runRaw=localStorage.getItem(SAVE);
  // Ordinary bank purchases remain bound to the exact durable originating run.
   if(runRaw===null||E.purchaseQuote(CS.bindRankRewards(profile,JSON.parse(runRaw)),kind,index).token!==quote.token)throw new Error('The saved run does not match this offer. Finish the current save or reload safely.');
  const c={run,profile,runId:run._uiId,level:playerLevel(),kind,index,targets,quote,runRaw,cloudSerial,slot:runSlotStamp(),reset:economyResetSignature,potions:runPurchasePotionStamp(),unlocks:JSON.stringify(coinUnlockIds()),meta:runPurchaseMeta(kind,index)};
  return executeRunPurchase(c);
 }catch(error){toast(error.message||'This purchase is unavailable.');return false}
}
function executeRunPurchase(c){
 // Existing act() keeps its native potion, stats, collection and XP behavior.
 return act(()=>{
  const quote=assertRunPurchaseContext(c),runRaw=localStorage.getItem(SAVE);
   if(runRaw===null||runRaw!==c.runRaw&&runRaw!==lastRunWriteRaw||E.purchaseQuote(CS.bindRankRewards(profile,JSON.parse(runRaw)),c.kind,c.index).token!==quote.token)throw new Error('Another action or tab changed the saved run. Choose the purchase again.');
  if(!quote.affordable)throw new Error('Not enough money or balance precision for this price.');
   const next=CS.bindRankRewards(profile,JSON.parse(JSON.stringify(run)));
    applyKartPurchaseMoney(next,nativeCoreProjection,quote,c.kind,c.index);
   const discovery=E.withGoldClock(next,nativeCoreProjection?.goldPlan?.clock,()=>applyRunPurchase(next,c.kind,c.index,undefined,c.targets)),intended=JSON.stringify(next);
  assertRunPurchaseContext(c);if(localStorage.getItem(SAVE)!==runRaw)throw new Error('The saved run changed before payment. Choose the purchase again.');
  if(!nativeCoreProjection)try{
   // Legacy direct path keeps its exact one-RUN write/readback. A native core
   // projection must NOT write here: its complete source, collection and200
   // are validated and journalled together before any original source write.
   if(!store(SAVE,next)||localStorage.getItem(SAVE)!==intended)throw new Error('The run payment write could not be confirmed.');
  }catch(error){
   // Never retry/rollback an uncertain write: it may already be durable. Freeze
   // ALL normal writes via the existing slot failure screen, then reload safely.
   slotFailure(new Error('Run payment saving is uncertain. It may already be saved. Do not retry or reset; reload safely to inspect it.'));throw error;
  }
  // The native host already supplied the detached RUN it authorized. Adopt
  // the checked payment copy into that identity (including scored runs); the
  // existing journal alone publishes live refs after its whole-image readback.
  if(nativeCoreProjection){for(const k of Object.keys(run))delete run[k];Object.assign(run,next);}else run=next;
  discoverRunPurchase(discovery);
 },runPurchaseSound(c.kind),c.meta);
}

let unchangedBootBanks=null;
 function readOwnedBootBanks(){
  if(!ownedBankWitnessEstablished)return null;
  assertOwnedBankRaw();slotStore.assertCurrent();
  const p=localStorage.getItem(PROFILE),r=localStorage.getItem(SAVE),s=localStorage.getItem(SETTINGS);
  if(s!==nativeSettingsWitness)throw Error('Settings changed while opening this save.');
  return p===null?null:{[PROFILE]:p,[SAVE]:r,[SETTINGS]:s};
 }
 function unchangedLiveBootBanks(before){
  // Use the same exact live comparison as native transactions. Only visible
  // time and the engine-derived potion view may differ without a real change.
  try{return validateNativeRewardLiveImage({profile,run},before)===true;}catch(_){return false;}
 }
 function persistLifecycle(closed=false){
  // Opening and leaving an untouched save should not change its durable bytes.
  // A real source can still publish here; an open Gold purse needs its normal
  // close observation. No witness is used to authorize a write.
  if(unchangedBootBanks&&!run?.gold?.open){
   try{
    assertEconomyWritable();const current=readOwnedBootBanks();
     if(current&&NFT.KEYS.every(key=>current[key]===unchangedBootBanks[key])&&unchangedLiveBootBanks(current)){void passiveMoneyHeartbeat(true);return true;}
   }catch(_){return false;}
  }
   const saved=persist(closed);
   // Best effort only: page termination can stop the existing lock request.
   // The retained UTC cursor in the last confirmed pair is the fallback.
   if(saved)void passiveMoneyHeartbeat(true);
   return saved;
 }
 function persist(goldClosed=false,boot=false){
  progressSaveCommitted=false;let coldBefore=null;
  try{assertEconomyWritable();if(boot)coldBefore=readOwnedBootBanks();}catch(error){settleXpAwards(false);return false}
  const settingsBefore=nativeSettingsWitness,retainCompound=nativeCoreProjection||boot?null:nativeCIObserved?.checkpoint();
 try{
  if(nativeCoreProjection)dailyTasks.prepareStage(run,nativeCoreProjection.taskStage);else dailyTasks?.prepare(run);
  pullPotionState();recordDailyResult();syncStats();if(run&&SM)run._stockMarket=profile.stockMarket;mirrorPotionProfile();validateLegacyRunWallet();ER.mirror(profile,run);
  // Still synchronous bool. Staging never touches Storage or presents an award.
  if(nativeCoreProjection){sealGoldCandidate(nativeCoreProjection);nativeCoreProjection.persisted=true;return true;}
 if(coldBefore&&unchangedLiveBootBanks(coldBefore)){
   unchangedBootBanks=coldBefore;return true;
  }
  const goldPlan=saveGoldPlan(Date.now(),goldClosed),purse=projectGold(goldPlan),draft=purse?{...run,gold:purse}:run;
 const saved=!run||store(SAVE,draft);
 if(saved&&purse){run.gold=purse;finishGoldPlan(goldPlan);}
 const profileSaved=saved&&store(PROFILE,profile);if(profileSaved){economyMayCreate=false;if(recoveredInterestSignature!==null){interestCanonicalSignature=interestSignature(profile);recoveredInterestSignature=null}}progressSaveCommitted=!!profileSaved;const settingsSaved=!!coldBefore||store(SETTINGS,prefs);
  if(coldBefore&&saved&&profileSaved){const notice=$('#cloud-recovery-notice');notice.textContent+=(notice.hidden?'':' ')+viewScalarText('uiC.cloud.reconciled','The game updated the opened save to reconcile its saved Player or run state. Opening unchanged saves does not rewrite them.');notice.hidden=false;}
   if(saved&&profileSaved&&settingsSaved){if(settingsBefore===nativeSettingsWitness)retainCompound?.();else nativeCIObserved?.reset();}
   return saved&&profileSaved&&settingsSaved;
 }finally{if(!nativeCoreProjection)settleXpAwards(progressSaveCommitted)}
}
// Faucet's receipt is already mutated when save is requested. Report its actual
// run/PROFILE durability, not an unrelated SETTINGS failure; keep persist's API.
function saveLevelProgress(source){
  if(source!=='coin-unlock'){persist();return progressSaveCommitted}
  // The legacy RUN mirror may already have been written. Never guess which
  // image is durable, retry a debit, or publish success before the host save.
  try{persist()}catch(_){/* Treat an interrupted save as unconfirmed. */}
  if(!progressSaveCommitted&&!saveReadBlocked)pauseNativeRunSave('The coin unlock save could not be confirmed. Do not retry the unlock until you have reloaded safely.');
  return progressSaveCommitted;
 }
function marketContext(){return {run,profile}}
function marketContextCurrent(context){return context.run===run&&context.profile===profile}
// Only this coordinator's original captured contexts may enter a native Market
// source. Internal synchronous forfeits keep their existing commitMarket API.
const nativeMarketSources=new WeakMap();
function captureNativeMarket(kind){
 const context=marketContext();
  if(kind==='prediction')context.predictionLevel=playerLevel();
 try{nativeMarketSources.set(context,nativeRewardOrigin());}catch(_){/* An unavailable owner is an uncaptured, refused source; never a legacy fallback. */}
 return context;
}
function nativeMarketContextCurrent(context){
 if(!marketContextCurrent(context)||!nativeMarketSources.has(context))return false;
  if(context.predictionLevel!==undefined&&(context.predictionLevel!==playerLevel()||!marketTabActive()||!marketPanelAllowed()||navigator.onLine===false))return false;
 try{assertNativeRewardIntent(nativeMarketSources.get(context));return true;}catch(_){return false;}
}
async function commitNativeMarket(nextState,balanceDelta,context){
 if(!nativeMarketContextCurrent(context))return false;
 if(!nativeRewardHost?.core||!nativeRewardHost?.transact||!dailyTasks||['stage','assertStage','prepareStage','publishStage'].some(key=>typeof dailyTasks[key]!=='function'))throw Error('The complete native Market source is unavailable. No unpaired prediction was saved.');
 const intent=nativeMarketSources.get(context);let frame=null;
 const assertCurrent=()=>{if(!nativeMarketContextCurrent(context))throw Error('The original Market owner or run changed. No prediction was repeated.');if(frame?.taskStage)dailyTasks.assertStage(frame.taskStage);};
 function project(snapshot,c){
  const saved={profile,run,pendingXpAwards,statsClock,statsVisible,potionCostMultiplier,potionClockSignature,potionLedgerError,progressSaveCommitted,nativeCoreProjection};
  frame={at:c.at,notices:[],levelOnly:[],uiEffects:[],persisted:false,taskStage:snapshot.run?dailyTasks.stage(null,null,c.at):null};
  try{
   profile=snapshot.profile;run=snapshot.run;pendingXpAwards=[];nativeCoreProjection=frame;
   const accepted=commitMarket(nextState,balanceDelta,marketContext());
   frame.statsClock=statsClock;frame.statsVisible=statsVisible;frame.potionCostMultiplier=potionCostMultiplier;frame.potionClockSignature=potionClockSignature;
   if(accepted!==true||run&&!frame.persisted)return {accepted:false,profile:snapshot.profile,run:snapshot.run};
   return {profile,run,summaries:pendingXpAwards.filter(item=>item.progression===profile.progression).map(item=>item.result)};
  }finally{profile=saved.profile;run=saved.run;pendingXpAwards=saved.pendingXpAwards;statsClock=saved.statsClock;statsVisible=saved.statsVisible;potionCostMultiplier=saved.potionCostMultiplier;potionClockSignature=saved.potionClockSignature;potionLedgerError=saved.potionLedgerError;progressSaveCommitted=saved.progressSaveCommitted;nativeCoreProjection=saved.nativeCoreProjection;}
 }
 // A graph/awaiting-data update with no RUN cannot earn any supported native
 // achievement. Still save its whole PROFILE + unchanged null RUN/Settings in
 // the same owner journal; never invent a run just to admit presentation data.
 if(context.run===null){const result=await nativeRewardHost.transact((snapshot,c)=>{assertCurrent();return project(snapshot,c);},intent);return result.committed===true;}
 if(nativeCoreSequence>=Number.MAX_SAFE_INTEGER)throw Error('The original Market source sequence is full.');
 const id='balatro:market:'+intent.slot.id+':'+intent.slot.generation+':'+window.BONativePlayerXP.status().session+':'+(++nativeCoreSequence);
 const result=await nativeRewardHost.core({id,assertCurrent,project,onCommitted(){
  dailyTasks.publishStage(frame.taskStage);statsClock=frame.statsClock;statsVisible=frame.statsVisible;potionCostMultiplier=frame.potionCostMultiplier;potionClockSignature=frame.potionClockSignature;progressSaveCommitted=true;economyMayCreate=false;
  for(const value of frame.levelOnly)presentLevelUp(value);for(const message of frame.notices)toast(message);
 }},intent);
 if(result.committed!==true)return false;
 for(const effect of frame.uiEffects)effect();return true;
}
 function commitMarket(nextState,balanceDelta,context,deferTaskStage=false){
  if(!SM||!marketContextCurrent(context))return false;if(!attentiveIoEnabled('market'))throw new Error('Market activity is paused by power settings. No market progress was changed.');assertEconomyWritable();confirmedPowerPreferences();
  if(nextState.revision!==profile.stockMarket.revision+1)throw new Error('Market state changed. Retry with fresh data.');
  if(run){
   // Preserve the frozen Bank; the Market exchanges dollars, not race coins.
   // Keep its zero-balance history/graph/forfeit and the ordinary path intact.
   if(balanceDelta!==0&&E.kartOpen(run))throw Error('Stock Market cash cannot change while a Kart race is open. No stake or payout was saved.');
   const latest=load(SAVE);if(latest&&(latest._uiId!==run._uiId||(latest._stockMarket?.revision||0)>profile.stockMarket.revision))throw new Error('Another tab changed this run. Reload before using Stock Market.');
  const nextRun=JSON.parse(JSON.stringify(run));if(balanceDelta!==0)SM.applyBalance(nextRun,balanceDelta,SM.multiUnlocked(playerLevel())||SM.hasMultiTerms(nextState.active??profile.stockMarket.active));nextRun._stockMarket=nextState;
  // Do not mutate in-memory cash unless the cash+receipt write is durable.
  if(!nativeCoreProjection&&!store(SAVE,nextRun))throw new Error('Saving is unavailable. No prediction cash was changed.');
   run.money=nextRun.money;run.stats.moneyEarned=nextRun.stats.moneyEarned;run._stockMarket=nextState;profile.stockMarket=nextState;
   // A confirmed new run or abandonment owns the full save and task stage.
   // Stage its forfeit in that same image; an inner persist would stage the
   // origin before the enclosing act has produced its task transition.
   if(!deferTaskStage||!nativeCoreProjection)persist();
 }else{if(balanceDelta!==0)throw new Error('A prediction requires its origin run.');if(!nativeCoreProjection&&!store(PROFILE,{...profile,stockMarket:nextState}))throw new Error('Market progress could not be saved.');profile.stockMarket=nextState}
 return true;
}
function marketMultiUnlocked(){return SM?.multiUnlocked(playerLevel())===true;}
 function marketTabActive(){return page==='home'&&tab==='stock-market';}
 function marketMaySettle(){return viewProtectionActive()&&!surveyViewActive()&&!tutorialActive()&&!storyEndingActive()&&!nativeInstantPreview;}
 function marketPanelAllowed(){return marketMaySettle()&&viewAllowed('stockMarket')&&$('#overlay')?.hidden===true&&!document.querySelector('#cloud-overlay:not([hidden]),#save-slot-overlay:not([hidden]),dialog[open]')&&!movingPanels?.status().editing;}
 function marketChanged(){syncLevel20Polish();if(market&&marketTabActive()&&!animating){const root=$('#stock-market-root');if(root){root.outerHTML=market.render();if(!marketMultiUnlocked())decorateMoney($('#stock-market-root'))}}else if(market&&page==='game'&&!animating){const bank=$('.resource.cash strong');if(bank&&run){bank.textContent='$'+fmtBank(run.money);decorateMoney(bank)}}market?.viewChanged();}
 function openMarket(){if(!viewAllowed('stockMarket'))return;if(!attentiveFeatureEnabled('market')){toast('Market activity is paused by power settings. Your positions and history are kept.');return}if(playerLevel()<21){toast('Stock Market unlocks at actual player Level 21.');return}if(!market){toast('The Stock Market modules are unavailable.');return}if(marketMultiUnlocked()&&marketTabActive()&&$('#stock-market-root.sm-multi')){market.open();return;}page='home';tab='stock-market';render();market.open()}
 function marketHeartbeat(){if(cloudRestoring||!attentiveBackgroundEnabled()||!attentiveFeatureEnabled('market')){market?.viewChanged();return;}market?.tick();if(!marketMultiUnlocked())decorateMoney($('#market-payout'));}
 function refreshAttentiveMarketPolicy(){const enabled=attentiveFeatureEnabled('market'),surveyEnabled=attentiveFeatureEnabled('surveys');if(attentiveMarketPolicy!==null&&enabled!==attentiveMarketPolicy)market?.reset();if(attentiveSurveyPolicy!==null&&surveyEnabled!==attentiveSurveyPolicy)surveys?.reset();attentiveMarketPolicy=enabled;attentiveSurveyPolicy=surveyEnabled;}
 // Presentation and refused stakes never enter the generic per-button XP source.
 // A genuine prediction has only the existing bank owner, after a fresh quote.
 function dispatchMarketControl(event,el){
  if(!market||!marketPanelAllowed()||!attentiveIoEnabled('market')||event.type!=='click'||el.closest('[hidden],[inert],[aria-hidden="true"]'))return;
  try{if(window.BONativePlayerXP.trustedControl(event,window)!==el)return;}catch(_){return;}
  const action=el.dataset.action,inside=el.closest('#stock-market-root.sm-multi'),docked=el.closest('#sm-corner-dock');
  if((el.dataset.tab==='stock-market'&&el.closest('#app .tabbar'))||(action==='market-open'&&(el.closest('#app')||docked))){openMarket();if(docked){const heading=$('#stock-market-root h2');heading?.focus({preventScroll:true});heading?.scrollIntoView({block:'nearest'});}return;}
  if((!inside&&!docked)||(inside&&!marketTabActive()))return;
  if(action==='market-symbol')return market.selectSymbol(el.dataset.smSymbol);
  if(action==='market-dock')return market.toggleDock();
  if(!inside)return;
  if(action==='market-quote'||action==='market-retry-graph')return market.refreshQuote();
  if(action==='market-guide')return modal(window.BOLevelEnhancements.text('How to Use Stock Market','Cómo usar la bolsa','Comment utiliser la bourse'),market.guideHTML());
  if(action==='market-call'||action==='market-put')return market.predict(action==='market-call'?'call':'put');
 }
 function pendingMarket(){return !!profile.stockMarket?.active}
function forfeitMarketForReplacement(reason='Confirmed replacement of origin run: stake and possible return forfeited.'){if(!SM||!pendingMarket())return;const s=SM.forfeit(profile.stockMarket,reason,coreActionNow());if(!commitMarket(s,0,marketContext(),true))throw new Error('The origin run changed. Please retry.')}
// Expose the existing run-save result for honest action-specific feedback.
let nativeActPreludePending=null;
function nativeActPrelude(){
 assertEconomyWritable();if(backgroundPower?.status().uncertain)throw Error('Financial preparation is uncertain. Reload before playing.');if(nativeActPreludePending)return nativeActPreludePending;
 const preparePower=()=>{const finish=ok=>{if(ok!==true)return false;passiveHeartbeat();return true},power=syncAttentiveXpPower();return power&&typeof power.then==='function'?Promise.resolve(power).then(finish):finish(power)};
 const work=preparePower();
 if(!work||typeof work.then!=='function')return work;
 const pending=Promise.resolve(work).then(ok=>{if(nativeActPreludePending===pending)nativeActPreludePending=null;return ok},error=>{if(nativeActPreludePending===pending)nativeActPreludePending=null;throw error});nativeActPreludePending=pending;return pending;
}
let materialsStore=null;
function materialsOwner(){
 if(materialsStore)return materialsStore;
 try{
  const M=window.BOBankrollMaterials;
  if(!M||!bankrollPayment)return null;
  materialsStore=bankrollPayment.create(localStorage,M,navigator.locks);
 }catch(_){materialsStore=null;}
 return materialsStore;
}
// HUD and build affordability read the same authoritative ledger, with no
// cached balance to survive a spend, refund, recovery or a foreign write.
function materialsRead(){return materialsOwner()?.safeRead()??null;}
// Progress files carry a copy of the balances beside the snapshot. A read that
// throws (corrupt record) means "no block", never a guess at the numbers.
function transferMaterialsBlock(){
 try{
  const held=materialsOwner()?.read();
  return held?{gems:held.gems,stones:held.stones,clusters:held.clusters}:null;
 }catch(_){return null}
}
function withTransferMaterials(snapshot){
 const held=transferMaterialsBlock(),model=window.BOBankrollMaterials;
 return held&&model&&typeof model.transferAttach==='function'?model.transferAttach(snapshot,held):snapshot;
}
function progressTransferExportPayload(){return withTransferMaterials(validateProgressTransfer(CS.capture(localStorage)));}
window.addEventListener('storage',event=>{
  const paidJournal=event.key===NFT?.JOURNAL_KEY&&[event.oldValue,event.newValue].some(raw=>raw?.startsWith('{"version":3,'));
  if(paidJournal||event.key===bankrollPayment?.KEY||event.key===bankrollPayment?.PAID_KEY||event.key===null){paintMaterials();bankrollUI?.render();}
 });
 function materialsCounterHTML(){
  const r=materialsRead();
  if(!r?.ok)return '<span class="mat" title="Materials unavailable">◆ —</span> <span class="mat" title="Materials unavailable">● —</span> <span class="mat" title="Materials unavailable">✦ —</span>';
  const m=r.state;
  return '<span class="mat mat-gems" title="Gems">◆ '+fmt(m.gems)+'</span> <span class="mat mat-stones" title="Stones">● '+fmt(m.stones)+'</span> <span class="mat mat-clusters" title="Clusters">✦ '+fmt(m.clusters)+'</span>';
 }
 function paintMaterials(){
  const counters=document.querySelectorAll('[data-materials-counter]');if(!counters.length)return;
  const html=materialsCounterHTML();for(const node of counters)if(node.innerHTML!==html)node.innerHTML=html;
 }
 // A hand's materials are consumed exactly once, here, at the moment the hand is
// played. The report is removed from the result first, so no later render or
// reload can grant the same drop twice.
function collectMaterials(){
 const store=materialsOwner();if(!store||!run||!run.lastResult)return null;
 const got=run.lastResult.materials;if(!got)return null;
 delete run.lastResult.materials;
 if(nativeCoreProjection?.ownedPlay)nativeCoreProjection.materialsDrop=got;
 else publishMaterials(got);
 return got;
}
function publishMaterials(got){
 const store=materialsOwner();if(!store||!got)return;
 store.earn(got,{at:Date.now()}).then(result=>{
  if(result&&result.ok){
   const parts=[];if(got.gems)parts.push('+'+got.gems+' Gems');if(got.stones)parts.push('+'+got.stones+' Stones');if(got.clusters)parts.push('+'+got.clusters+' Cluster');
   paintMaterials();
   if(document.querySelector('[data-bankroll-builds]:not([hidden])'))bankrollUI?.render();
   if(parts.length){
    toast(parts.join(' · '));
    // One cue per confirmed grant, even when a scoring Gem comes with a Stone.
    try{if(got.gems||got.stones)window.BOAudio?.sfx(got.gems?'material_gem':'material_stone')}catch(_){}
   }
  }else if(result&&result.code==='recovery'){
   toast('Materials paused: a native save needs recovery.');
  }
 }).catch(()=>{});
}
function act(fn,effect='',statsMeta={}){if(nativeFeatureBusy||tutorialActive()||storyEndingActive()){toast('Use the highlighted guide control, or exit the guide first.');return false;}if(animating)return false;const staged=!!nativeCoreProjection,speechFrame=nativeCoreProjection;try{/* v19-26·l: an action never relies on a remembered verification. The memo
     is keyed by the exact profile bytes, but clearing it here means the first
     verification of every player action is always a real digest computation;
     only repeats of those identical bytes inside the action (and the paints
     that follow it) are collapsed. */EI?.invalidateStoredProfileVerification?.();assertEconomyWritable();if(!staged){if(nativeActPreludePending)return false;const ready=nativeActPrelude();if(ready&&typeof ready.then==='function'){void Promise.resolve(ready).catch(error=>{try{nativeRewardUnavailable(error)}catch{/* Reporting cannot retry the refused callback or leak this rejection. */}});return false;}if(ready!==true)return false;}if(!nativeCoreProjection?.ownedPlay){if(!staged&&run&&!run._uiId)run._uiId=newRunId();syncPotionClock();syncRunOptions();capturePassiveJoker();}else if(!nativeCoreProjection.ownedPrepared)throw Error('The original PLAY preparation is absent.');if(!staged)flushVisibleTime();const storedPotionUids=new Set((profile.potions?.inventory||[]).map(p=>p.uid));dailyTasks?.ensureCapacity();const taskBefore=dailyTasks?.capture(run),metricsBefore=hasRunMode(run)?null:window.BOStats?.capture(run);const motion=window.BOMotion,before=effect&&viewAllowed('effects')&&motion?.enabled(prefs)?motion.capture(run,selected):null;const emeraldBefore=ER.capture(run,playerLevel(),effect,E.hands);const ownedPlay=staged&&nativeCoreProjection.ownedPlay===true;if(ownedPlay){if(nativeCoreProjection.modelContext)throw Error('The original PLAY model continuation is one-use.');nativeCoreProjection.modelContext=Object.freeze({staged,emeraldBefore,taskBefore,metricsBefore,effect,statsMeta});assertNativeOwnedPlayDependencies();}const editionRunId=run?._uiId,editionBefore=E.isLabMarked(run)?null:ownedEditionCues(run);const command=ownedPlay?()=>withPokerEngine(run,fn):()=>withNativeShopSource(run,()=>withPokerEngine(run,fn));E.withGoldClock(run,nativeCoreProjection?.goldPlan?.clock,command);if(ownedPlay&&(!nativeCoreProjection.modelResult||nativeCoreProjection.modelResult.saved!==true))throw Error('The original PLAY model continuation did not persist.');const {emeraldMessages,saved}=ownedPlay?nativeCoreProjection.modelResult:completeActModelPostlude({staged,emeraldBefore,taskBefore,metricsBefore,effect,statsMeta});
  // A staged save is not durable: the host calls finish only after confirmed publication.
  // Direct actions use the RUN/PROFILE readback, not the unrelated SETTINGS write.
  const editionCues=(staged?saved:progressSaveCommitted)?acquiredEditionCues(editionBefore,editionRunId,run):[];
  const finish=()=>{if(!saved){playEditionCues(editionCues);render();return false;}if(saved)emeraldActions?.queue(emeraldMessages);if(!staged)void dailyTasks?.retry();const gained=(profile.potions?.inventory||[]).filter(p=>!storedPotionUids.has(p.uid));if(saved&&gained.length)toast('Boss drop: '+gained.map(p=>PT.CATALOG.find(x=>x.id===p.potionId)?.name||'Potion').join(', ')+' · stored in Potions.');soundEffect(effect,speechFrame);playEditionCues(editionCues);if(effect==='play'&&!before&&['cashout','won'].includes(run.phase))window.BOAudio?.sfx('win');if(effect==='play'&&!before&&run.phase==='lost')window.BOAudio?.sfx('lose');if(effect==='play'&&before){if(typeof passiveMoneyController!=='undefined')passiveMoneyController?.resetObservation();animating=true;document.body.classList.add('is-scoring');const epoch=++animationEpoch,scoredRun=run;motion.play({before,run,cardHTML,fmt,esc,handLevelHTML:level=>pokerHandLevelHTML(level,run?.lastResult?.name),formatLine:formatLogLine,effectTextHTML:moneyEffectTextHTML,prefs,jokerName:j=>jokerDef(j).name}).catch(e=>console.warn('Animation skipped:',e.message)).finally(()=>{if(epoch!==animationEpoch)return;if(typeof passiveMoneyController!=='undefined')passiveMoneyController?.resetObservation();animating=false;document.body.classList.remove('is-scoring');if(run===scoredRun&&page==='game'){render();motion.entrance('play',before,run,prefs);decorateMotionMoney();presentBankrollBalance(speechFrame?.bankrollMoney);if(staged)offerNativeBalatroSpeech(speechFrame,effect)}})}else{if(effect==='play'&&run.lastResult)motion.soundOnly?.(run,prefs);render();if(before){motion.entrance(effect,before,run,prefs);decorateMotionMoney()}if(staged)offerNativeBalatroSpeech(speechFrame,effect)}return saved};if(staged){nativeCoreProjection.finish=finish;return saved;}return finish();}catch(e){toast(e.message||'That action is unavailable.');console.warn('Action rejected:',e.message);window.BOAudio?.sfx('error',{intensity:.4});return false}}
function cancelMotion(){discardCardPresentation();chillActions?.resetObservation();if(typeof passiveMoneyController!=='undefined')passiveMoneyController?.resetObservation();animationEpoch++;window.BOMotion?.skip();animating=false;document.body.classList.remove('is-scoring')}
function btn(text,action,cls='',disabled=false,extra=''){return `<button class="btn ${cls}" data-action="${action}" ${disabled?'disabled':''} ${extra}>${text}</button>`}
const colourfulMarks=Object.freeze({red:['●','#ff827d'],green:['■','#80e39d'],blue:['◆','#8dd3ff'],orange:['▲','#ffb26b'],yellow:['✦','#ffe37f'],purple:['✚','#d9a8ff']});
function colourfulMark(c){
 if(run?.colourfulDeck?.version!==1||!E.colourfulHues.includes(c.colourfulHue))return null;
 const hue=c.colourfulHue,[glyph,colour]=colourfulMarks[hue];
 return {name:viewText('uiC.card.colour.'+hue,hue),html:`<span class="card-layer-paper" data-colourful-hue="${hue}" style="color:${colour}">${glyph}</span>`};
}
function runeGlyph(id){const art=window.BOJokerArt?.html?.(id);return art||'ᛟ'}
function cardHTML(c,context='hand',i=0){if(c.faceDown){return `<button class="playing-card card-back ${['hand','deck'].includes(context)&&selected.includes(String(c.id))?'selected':''} ${run?.forcedCardId===c.id?'forced-card':''}" data-card="${esc(c.id)}" data-context="${context}" data-index="${i}" aria-label="Face-down card${run?.forcedCardId===c.id?' · must play':''}" ${context==='hand'?`aria-pressed="${selected.includes(String(c.id))}"`:''}><span class="card-back-glyph">♠</span><span class="mod-label">${run?.forcedCardId===c.id?'MUST PLAY':'FACE DOWN'}</span></button>`}const rank=ranks[c.rank]||c.rank,red=c.suit==='H'||c.suit==='D',isSelected=selected.includes(String(c.id));const enh=c.enhancement&&c.enhancement!=='none'?c.enhancement:'';const edition=c.edition==='polychrome'?'poly':c.edition==='holographic'?'holo':c.edition;const stone=enh==='stone';const colour=colourfulMark(c),description=descriptionText(E.describeCard(c),c),saga=E.sagaCardLayers(c),chain=context==='hand'&&E.selectionGroup(run,c.id).length>1;const desc=description+(colour?' · '+colour.name:'')+(chain?' · Wiggler chain':'');const studyTier=Number.isInteger(c.studyTier)&&c.studyTier>0?c.studyTier:0,studyFace=studyTier>0||Number.isInteger(c.studyQ);const layers=c.paper||c.emeraldLayers||colour||saga.length||chain?`<span class="card-layer-marks" aria-hidden="true">${c.emeraldLayers?`<span class="card-layer-gem">◆${esc(c.emeraldLayers)}</span>`:''}${c.paper?'<span class="card-layer-paper">P</span>':''}${colour?.html||''}${saga.map(layer=>`<span class="card-layer-paper">${({Ice:'❄1','Packed Ice':'❄2',Frozen:'❄3',Thorny:'✷'})[layer]}</span>`).join('')}${chain?'<span class="card-layer-paper">↔</span>':''}</span>`:'';return `<button class="playing-card ${red?'red':''} ${enh?'enh-'+esc(enh):''} ${edition?'edition-'+esc(edition):''} ${['hand','deck'].includes(context)&&isSelected?'selected':''} ${c.debuffed?'debuffed-card':''} ${c.zapped?'zapped-card':''} ${studyTier?'study-tier-'+studyTier:''}${c.studyDown?' study-down':''} ${run?.forcedCardId===c.id?'forced-card':''}" data-card="${esc(c.id)}" data-context="${context}" data-index="${i}" aria-label="${esc(desc)}" title="${esc(desc)}" ${context==='hand'?`aria-pressed="${isSelected}"`:''}><span class="corner">${stone?'':esc(rank)}<br>${stone?'':suits[c.suit]||'?'}</span><span class="suit-big">${stone?'':suits[c.suit]||'?'}</span>${!stone&&[11,12,13].includes(c.rank)?'<span class="custom-face-portrait" aria-hidden="true"></span>':''}<span class="corner bottom">${stone?'':esc(rank)}<br>${stone?'':suits[c.suit]||'?'}</span>${run?.forcedCardId===c.id?'<span class="mod-label">MUST PLAY</span>':c.debuffed?'<span class="mod-label">DEBUFFED</span>':enh?`<span class="mod-label">${esc(enh==='anyrank'?viewName('Chameleon').toUpperCase():enh.toUpperCase())}</span>`:''}${studyFace?`<span class="study-marks" aria-hidden="true">${studyTier?`<span class="study-tier-mult">+${E.studyTierMult?E.studyTierMult(studyTier):studyTier} Mult</span>`:''}<span class="study-question-mark">?</span></span>`:''}${layers}${c.zapped?'<span class="zap-insignia" aria-hidden="true">ϟ</span>':''}${c.seal?`<span class="seal seal-${esc(c.seal)}" title="${esc(c.seal)} seal"></span>`:''}${c.cardLevel>=1?`<span class="card-level sticker-${c.cardLevel>=16?'prism':c.cardLevel>=11?'gold':c.cardLevel>=6?'silver':'bronze'}" title="${esc('Card Level '+c.cardLevel+(c.cardLevel>=20?' · Max level':' · '+(c.cardXp||0)+'/'+E.cardLevelXpReq(c.cardLevel+1)+' XP to next level'))}">Lv${esc(c.cardLevel)}</span>`:''}</button>`}function jokerDef(j){const d=E.jokers.find(x=>x.id===j.id)||j;if(run&&run.deckId==='yanma'&&E.yanmaJokerDescription){const q=E.yanmaJokerDescription(run,d);if(q!==d.description)return Object.assign({},d,{description:q});}return d}
function mothimHealthHTML(j){const hp=E.mothimHP?E.mothimHP(j):3;return `<div class="mothim-health" role="meter" aria-label="Mothim health" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${hp}" aria-valuetext="${hp} of 3 HP"><span class="mothim-health-fill" style="width:${hp/3*100}%" aria-hidden="true"></span><span class="mothim-health-label">${hp}/3 HP</span></div>`}
// One predicate decides the chitin skin, so every surface shares it.
function bugSkinClass(id){return E.isBugJoker&&E.isBugJoker(id)?' bug-joker':'';}
function jokerHTML(j,i,context='owned'){
 const d=jokerDef(j),rarity=['common','uncommon','rare','legendary'].includes(d.rarity)?d.rarity:'common',desc=descriptionText(d.description||j.description,j),inactive=E.isJokerActive?!E.isJokerActive(j):j.disabled||j.permanentDisabled,mothimOwned=j.id==='mothim'&&context==='owned';let hash=0;for(const c of String(j.id))hash+=c.charCodeAt(0);
 const ed=j.edition==='polychrome'?'poly':j.edition==='holographic'?'holo':j.edition,glyph=({royal_joker:'♛',dragon:'♞',venipede_joker:'✺',mantis:'⋈',mothim:'❖'})[j.id]||emblems[hash%emblems.length],health=mothimOwned?' · '+(E.mothimHP?E.mothimHP(j):3)+'/3 HP · Inspect for Attack Boss':'';
 /* has-counter reserves the strip's own band, so the line can never sit on the
    name or the art (the card box itself does not change). */
 const faceDown=context==='owned'&&j.faceDown===true;
 /* A face-down Joker must not carry its identity anywhere: no name, rarity, edition,
    emblem, stickers, counters, data attributes or art. Only the position index and
    the uid stay, so the tile is still the same tile when it turns back over. */
 if(faceDown)return `<button class="joker-card face-down" data-joker="${i}" data-context="owned"${context==='owned'?` data-run-id="${esc(run._uiId||'')}"`:''} data-joker-uid="${esc(j.uid||'')}" title="Face down · Amber Acorn shuffled your Jokers. They score normally." aria-label="Face-down Joker shuffled by Amber Acorn. It scores normally."><span class="joker-back" aria-hidden="true">?</span></button>`;
 const card=`<button class="joker-card${bugSkinClass(j.id)}${context==='inspect'||!jokerScaleLine(j,context)?'':' has-counter'} ${ed?'edition-'+esc(ed):''} ${inactive?'disabled-joker':''}${faceDown?' face-down':''}" data-rarity="${rarity}" data-joker="${i}" data-joker-id="${esc(j.id)}" data-joker-uid="${esc(j.uid||'')}"${context==='owned'?` data-run-id="${esc(run._uiId||'')}"`:''} data-context="${context}" title="${faceDown?'Face down · Amber Acorn shuffled your Jokers. They score normally.':esc(viewName(d.name)+'\n'+localizedDescriptionText(d.description||j.description,j)+health)}" aria-label="${faceDown?'Face-down Joker shuffled by Amber Acorn. It scores normally.':'Inspect '+esc(viewName(d.name))+': '+esc(localizedDescriptionText(d.description||j.description,j)+health)}">${faceDown?'<span class="joker-back" aria-hidden="true">?</span>':''}<span class="joker-rarity">${esc(d.rarity||'Joker')}</span><span class="joker-emblem" aria-hidden="true">${JA?.html(j.id)||glyph}</span><span class="joker-name">${viewNameHTML(d.name)}${context==='owned'&&E.validateJokerEvolution(j)&&E.evolutionInfo(j)?.evolved?' · Evolved':''}</span>${mothimOwned?'<span class="mothim-attack-hint">Attack Boss ↗</span>':''}<span class="joker-stickers">${j.eternal?'<span title="Eternal: cannot be sold or destroyed">E</span>':''}${j.perishable?`<span title="Perishable: ${esc(j.perishTally||0)} rounds remaining">P${esc(j.perishTally||0)}</span>`:''}${j.rental?'<span title="Rental: costs $3 every played round">$3</span>':''}${(j.jlevel||1)>1?`<span class="joker-level sticker-${(j.jlevel||1)>=16?'prism':(j.jlevel||1)>=11?'gold':(j.jlevel||1)>=6?'silver':'bronze'}" title="Joker Level ${esc(j.jlevel)}${(j.jlevel||1)>=20?' · Max level':' · '+esc(j.xp||0)+'/3 XP to next level'}">Lv${esc(j.jlevel)}</span>`:''}</span>${context==='inspect'?'':jokerScaleHTML(j,context)}</button>`;
 return mothimOwned?`<div class="mothim-owned" data-mothim-uid="${esc(j.uid)}">${mothimHealthHTML(j)}${card}</div>`:card;
}
const PET_CATALOGUE=PG.Pets.CATALOGUE;
// Read-only catalogue. No offers, rental clock, entitlement, reward or save schema.
function renderOwnedYanmega(){
 if(!viewAllowed('yanma'))return '';
 const y=window.BOYanmaAnorith?.read(profile);if(!y)return '';
 const {name,portrait,level}=window.BOYanmaAnorithUI.identity(y,'yanma',committedPetTier());if(name!=='Yanmega')return '';
 const alt=i18n?.t?.('uiC.companion.plushPortrait',{name})||'Approved Yanmega plush portrait';
 return `<section class="panel yac-owned-pet" aria-label="Earned companion"><img class="yac-yanmega-art" src="./${portrait}" width="447" height="447" alt="${esc(alt)}" decoding="async"><div><h3>${name} · Lv${level}</h3><p>Your evolved Yanma companion. Not a rental.</p></div></section>`;
}
let petRuntimeProfile=null,petPersistAt=0,petBuildDraft='',petQuirkAt=0,petBanSignature='',petClock=null,petClockWriteAt=0;
const PET_CLOCK_KEY='danis-table.pet-rental-clock.v1';
function petPets(){return PG&&PG.Pets?PG.Pets:null;}
/* Rendering never writes the profile: the live PROFILE object must stay
 * byte-identical to the stored raw bytes, or every native reward write is
 * refused with "The whole live PROFILE changed outside its confirmed native
 * image". petSyncProfile only notices that the profile object was replaced. */
function petSyncProfile(){
 if(petRuntimeProfile!==profile){petRuntimeProfile=profile;petClock=null;}
}
/* The rental clock lives in its own bank, never in a native transaction path:
 * the 250 ms ticker only touches this key, so the confirmed native PROFILE
 * image stays byte-stable while a pet is being rented. profile.petRental is a
 * mirror written at the player's own actions (rent, stop, the daily cap). */
function petClockRead(){
 const P=petPets();if(!P)return null;
 let bank=null;try{const raw=localStorage.getItem(PET_CLOCK_KEY);bank=raw?JSON.parse(raw):null;}catch(_){bank=null;}
 const saved=profile?.petRental||null;
 const a=P.normalizeRental(bank,Date.now(),true),b=P.normalizeRental(saved,Date.now(),true);
 if(!a.active&&!b.active)return b.daily.usedMs>=a.daily.usedMs?b:a;
 if(!b.active)return a;
 if(!a.active)return b;
 if(a.active.pet===b.active.pet&&a.active.startedAt===b.active.startedAt)return a.active.accruedMs>=b.active.accruedMs?a:b;
 return a.active.startedAt>=b.active.startedAt?a:b;
}
function petClockGet(){const P=petPets();if(!P)return null;if(!petClock)petClock=petClockRead();return petClock;}
/* The clock bank is the meter's own ledger, and a lazy tick is never allowed to
 * lose booked pet time: another tab (or an earlier tab still closing) may hold a
 * bigger accrual or a rental we never loaded. Only a player action — rent, stop,
 * or the 8-hour auto-payment — is authoritative enough to clear an active rental. */
function petClockWrite(authoritative){
 const P=petPets(),clock=petClock;if(!P||!clock)return;
 const next={version:P.RENTAL_VERSION||1,active:clock.active?{pet:clock.active.pet,startedAt:clock.active.startedAt,accruedMs:clock.active.accruedMs,lastTickAt:null}:null,daily:{dayKey:clock.daily.dayKey,usedMs:clock.daily.usedMs,closed:clock.daily.closed}};
 let stored=null;
 if(authoritative!==true){try{const raw=localStorage.getItem(PET_CLOCK_KEY);stored=raw?JSON.parse(raw):null;}catch(_){stored=null;}}
 if(stored&&typeof stored==='object'&&!Array.isArray(stored)){
  const sa=stored.active&&typeof stored.active==='object'&&!!P.petByName(stored.active.pet)&&Number.isSafeInteger(stored.active.startedAt)&&Number.isSafeInteger(stored.active.accruedMs)&&stored.active.accruedMs>=0?stored.active:null;
  const ours=next.active;
  if(sa){
   const same=!!ours&&ours.pet===sa.pet&&ours.startedAt===sa.startedAt;
   if(same&&sa.accruedMs>ours.accruedMs)ours.accruedMs=sa.accruedMs;
   // A lazy tick never clears nor replaces a rental it does not own: the ledger wins.
   next.active=same?ours:{pet:sa.pet,startedAt:sa.startedAt,accruedMs:sa.accruedMs,lastTickAt:ours&&same?ours.lastTickAt:null};
  }else if(ours)next.active=null;
  const sd=stored.daily&&typeof stored.daily==='object'?stored.daily:null;
  if(sd&&sd.dayKey===next.daily.dayKey){
   if(Number.isSafeInteger(sd.usedMs)&&sd.usedMs>next.daily.usedMs)next.daily.usedMs=Math.min(P.DAILY_LIMIT_MS||sd.usedMs,sd.usedMs);
   if(sd.closed===true)next.daily.closed=true;
  }
 }
 try{localStorage.setItem(PET_CLOCK_KEY,JSON.stringify(next));}catch(_){}
 petClock=P.normalizeRental(next,Date.now(),true);
}
function petMirrorProfile(){
 const P=petPets(),clock=petClock;if(!P||!profile||!clock)return;
 profile.petRental={version:P.RENTAL_VERSION||1,active:clock.active?{pet:clock.active.pet,startedAt:clock.active.startedAt,accruedMs:clock.active.accruedMs,lastTickAt:null}:null,daily:{dayKey:clock.daily.dayKey,usedMs:clock.daily.usedMs,closed:clock.daily.closed}};
 petRuntimeProfile=profile;
}
function petBanActive(){const P=petPets();if(!P||!profile)return false;try{return P.banActive(profile.petConduct,Date.now())===true;}catch(_){return false;}}
function petDurationText(ms){
 let total=Math.max(0,Math.ceil(Number(ms||0)/1000));const d=Math.floor(total/86400);total-=d*86400;const h=Math.floor(total/3600);total-=h*3600;const m=Math.floor(total/60);const sec=total-m*60;const parts=[];
 if(d)parts.push(viewText('pet.unit.days','{n} days',{n:d}));
 if(h)parts.push(viewText('pet.unit.hours','{n} h',{n:h}));
 if(m)parts.push(viewText('pet.unit.minutes','{n} min',{n:m}));
 if(!parts.length||(!d&&!h&&sec))parts.push(viewText('pet.unit.seconds','{n} s',{n:sec}));
 return parts.join(' ');
}
function petUsedText(ms){
 const h=Math.floor(ms/3600000),m=Math.floor((ms%3600000)/60000);
 return viewText('pet.unit.hours','{n} h',{n:h})+' '+viewText('pet.unit.minutes','{n} min',{n:String(m).padStart(2,'0')});
}
function petRentalSnapshot(now){
 const P=petPets();if(!P||!profile)return null;
 const rental=P.normalizeRental(petClockGet(),now,true),active=rental.active,cost=active?P.costHundredths(active.accruedMs):0;
 return {rental,cost,active,daily:P.dailyInfo(rental,now),balance:P.formatBalance(profile.progression)};
}
function petPlayQuirk(name,intensity){
 try{
  const now=Date.now();if(now-petQuirkAt<1200)return;petQuirkAt=now;
  const active=petRentalSnapshot(now)?.active,pet=name||active?.pet||'';
  window.BOAudio?.sfx?.('pet_quirk',{variant:pet||'pet',intensity:Number.isFinite(intensity)?intensity:0.5});
 }catch(_){}
}
function petActionCue(){const snap=petRentalSnapshot(Date.now());if(snap&&snap.active)petPlayQuirk(snap.active.pet,0.4);}
function petRenderShopLive(){
 const live=$('#pet-rental-live-cost');if(!live||!profile||!petPets())return;
 const snap=petRentalSnapshot(Date.now());if(!snap)return;
 live.textContent=viewText('pet.rent.liveCost','Cost to stop now: ${cost}',{cost:PG.Pets.formatCost(snap.cost)});
 const bal=$('#pet-rental-balance');if(bal)bal.textContent=viewText('pet.shop.balance','Coin balance: {balance}',{balance:snap.balance});
 const daily=$('#pet-rental-daily');if(daily)daily.textContent=viewText('pet.rent.daily','Today\'s pet time: {used} / 8 h',{used:petUsedText(snap.daily.usedMs)});
 const left=$('#pet-rental-daily-left');if(left)left.textContent=viewText('pet.rent.dailyRemaining','Daily pet time left: {remaining}',{remaining:petDurationText(snap.daily.remainingMs)});
}
function rentPet(name){
 if(petBanActive()){toast(viewText('pet.ban.lockedAction','Playing is locked while the ban is active.'));return false;}
 if(playerLevel()<50){toast(viewText('pet.shop.locked','Pet Shop unlocks at Player Level 50.'));return false;}
 const P=petPets();if(!P||!profile)return false;
 petSyncProfile();const now=Date.now();
 const result=P.startRental(petClockGet(),name,now);
 if(!result.ok){
  toast(viewText(result.reason==='closed'?'pet.rent.closed':result.reason==='active'?'pet.rent.oneAtATime':result.reason==='unknown'?'pet.rent.unknown':'pet.rent.oneAtATime',
   result.reason==='closed'?'Pet Shop closed for today':result.reason==='active'?'You can only rent 1 pet at a time.':result.reason==='unknown'?'That pet is not in the catalogue.':'You can only rent 1 pet at a time.'));
  return false;
 }
 const started=P.tickRental(result.rental,now,!document.hidden);
 petClock=started.rental;petMirrorProfile();petClockWrite(true);
 const saved=persist();
 petPlayQuirk(name,0.55);
 render();
 toast(viewText('pet.rent.started','Renting {pet}. 1 coin per 5 minutes.',{pet:name}));
 return saved;
}
function stopPetRental(){
 if(petBanActive()){toast(viewText('pet.ban.lockedAction','Playing is locked while the ban is active.'));return false;}
 const P=petPets();if(!P||!profile)return false;
 const now=Date.now(),current=P.tickRental(petClockGet(),now,!document.hidden);
 petClock=current.rental;
 if(!current.rental.active){toast(viewText('pet.rent.noActive','No pet rented. You can rent one at a time.'));return false;}
 const petName=current.rental.active.pet,stopped=P.stopRental(current.rental,now),cost=stopped.costHundredths;
 /* Pay exactly what the live line shows. The ticker paints the live cost every
  * 250 ms, so the last painted number can trail the true accrual by a few
  * hundred milliseconds — worth up to one cent. Paint the amount we are about
  * to charge, then charge that same number. */
 try{const live=document.getElementById('pet-rental-live-cost');if(live)live.textContent=viewText('pet.rent.liveCost','Cost to stop now: ${cost}',{cost:P.formatCost(cost)});}catch(_){}
 profile.progression=P.chargeRental(profile.progression,cost);
 petClock=stopped.rental;petMirrorProfile();petClockWrite(true);
 const saved=persist();
 petPlayQuirk(petName,0.45);
 render();
 toast(viewText('pet.rent.paid','Paid ${cost} for {pet}. They head home.',{cost:P.formatCost(cost),pet:petName}));
 return saved;
}
function renderPetShop(){
 if(!viewAllowed('pets'))return viewPausedHTML();
 if(playerLevel()<50)return '<section class="panel"><h2>'+esc(viewText('pet.shop.locked','Pet Shop unlocks at Player Level 50.'))+'</h2></section>';
 const P=petPets();if(!P)return '<section class="panel"><h2>'+esc(viewText('pet.shop.title','Meet your future companions.'))+'</h2></section>';
 const now=Date.now();petSyncProfile();
 const query=petCatalogQuery.trim().toLowerCase(),rows=PET_CATALOGUE,shown=rows.filter(p=>!query||[p.name,p.species,p.personality].join(' ').toLowerCase().includes(query)).length;
 const level=playerLevel(),has=k=>Object.prototype.hasOwnProperty.call(profile,k),emerald=has('emerald')?ER.progress(profile,level):null,faucet=PG.faucetInfo(profile.progression,now,faucetConfig()),friend=has('emeraldFriendship')?EF.info(profile.emeraldFriendship):null;
 const meters=[['player',viewText('pet.shop.meter.player','Player'),level,50],['emerald',viewText('pet.shop.meter.emerald','Emerald'),emerald?.level??null,10],['faucet',viewText('pet.shop.meter.faucet','Faucet'),faucet.level,8],['friendship',viewText('pet.shop.meter.friendship','Friendship'),friend?.level??null,3]],mapReady=meters.every(([, ,value,required])=>Number.isFinite(value)&&value>=required);
 const snap=petRentalSnapshot(now),active=snap.active,closed=snap.rental.daily.closed||snap.daily.usedMs>=P.DAILY_LIMIT_MS,activePet=active?P.petByName(active.pet):null;
 const liveCost=P.formatCost(snap.cost),usedText=petUsedText(snap.daily.usedMs),balanceText=snap.balance,debt=String(balanceText).trim().startsWith('-');
 const rentalBlock=closed
  ?`<div class="pet-shop-closed" data-pet-shop-closed="true"><h3>${esc(viewText('pet.shop.closed','Pet Shop closed for today'))}</h3><p>${esc(viewText('pet.shop.resets','Resets in {remaining}',{remaining:petDurationText(Math.max(0,snap.daily.resetsAt-now))}))}</p></div>`
  :active
   ?`<div class="pet-rental-active" data-pet-rental-active="${esc(active.pet)}"><h3>${esc(viewText('pet.rent.active','Rented helper: {pet}',{pet:active.pet}))}</h3><p class="pet-rental-live" id="pet-rental-live-cost">${esc(viewText('pet.rent.liveCost','Cost to stop now: ${cost}',{cost:liveCost}))}</p><button type="button" class="btn primary pet-rent-stop" data-action="pet-stop">${esc(viewText('pet.rent.stop','Stop Renting, Pay Up'))}</button><p class="build-note">${esc(viewText('pet.rent.costNote','The live cost above Stop Renting, Pay Up is charged exactly, to 2 decimal places.'))}</p></div>`
   :`<p data-pet-rental-none>${esc(viewText('pet.rent.noActive','No pet rented. You can rent one at a time.'))}</p>`;
 return `<section id="pet-shop" aria-label="${esc(viewText('pet.shop.aria','Pet Shop catalogue'))}"><div class="section-head"><h2>${esc(viewText('pet.shop.title','Meet your future companions.'))}</h2><p>${esc(viewText('pet.shop.subtitle','Pet Shop · rentals'))}</p></div>
 <section class="panel pet-rental-panel" aria-label="${esc(viewText('pet.shop.subtitle','Pet Shop · rentals'))}">
  <h3>${esc(activePet?viewText('pet.rent.active','Rented helper: {pet}',{pet:activePet.name}):viewText('pet.shop.noActiveTitle','No pet rented'))}</h3>
  <p>${esc(viewText('pet.shop.rentNote','Rent any pet for 1 coin per 5 minutes. You can only rent 1 pet at a time.'))}</p>
  <p>${esc(viewText('pet.shop.dailyCap','Daily limit: 8 hours across all pets. At 8 hours the rental is paid in full, the Pet Shop closes and all pets go back. Resets daily.'))}</p>
  <div class="pet-rental-status">
   <p id="pet-rental-balance" class="${debt?'pet-debt':''}">${esc(viewText('pet.shop.balance','Coin balance: {balance}',{balance:balanceText}))}</p>
   <p id="pet-rental-daily">${esc(viewText('pet.rent.daily','Today\'s pet time: {used} / 8 h',{used:usedText}))}</p>
   <p id="pet-rental-daily-left">${esc(viewText('pet.rent.dailyRemaining','Daily pet time left: {remaining}',{remaining:petDurationText(snap.daily.remainingMs)}))}</p>
  </div>
  ${rentalBlock}
  <p class="build-note">${esc(viewText('pet.rent.roster','Helpers: Emerald, Yanma and 1 rented pet (max 3).'))}</p>
  <p class="build-note">${esc(viewText('pet.rent.debtNote','If your coins are insufficient, the balance goes into coin debt below $0.'))}</p>
  <p class="build-note">${esc(viewText('pet.shop.artNote','All 99 pets have original artwork and their own quirk sounds.'))}</p>
 </section>
 ${renderOwnedYanmega()}
 <section class="panel pet-map-preview"><h3>${esc(viewText('pet.shop.mapMeters','Map requirements · four separate meters'))}</h3><div class="pet-map-meters">${meters.map(([owner,label,value,required])=>`<p data-pet-map-meter="${owner}"><strong>${esc(label)}</strong> ${Number.isFinite(value)?esc(value):esc(viewText('pet.shop.notStarted','Not started'))} / ${required}<span>${value>=required?esc(viewText('pet.shop.met','Met')):esc(viewText('pet.shop.notMet','Not met'))}</span></p>`).join('')}</div><p>${mapReady?esc(viewText('pet.shop.mapReady','All four level requirements are met.')):esc(viewText('pet.shop.mapNotReady','All four requirements must be met together.'))} ${esc(viewText('pet.shop.mapTravel','Travel is on the World map.'))}</p><p>${esc(viewText('pet.shop.ocean','Krillion World · The Ocean is the ocean destination. This catalogue does not change worlds, backgrounds, banks or interest rates.'))}</p></section>
 <div class="catalog-controls"><label for="pet-catalog-search">${esc(viewText('pet.shop.find','Find a companion'))}<input class="search" id="pet-catalog-search" type="search" placeholder="${esc(viewText('pet.shop.searchPlaceholder','Name, species or personality…'))}" value="${esc(petCatalogQuery)}" autocomplete="off"></label><span class="count" role="status" aria-live="polite">${esc(viewText('pet.shop.count','{shown} / {total} pets',{shown,total:PET_CATALOGUE.length}))}</span></div>
 <p class="build-note">${esc(viewText('pet.shop.ownedPermanent','Emerald is the permanent companion, not a rental. Earned progress stays exactly as saved.'))}</p>
 <div class="collection-grid pet-catalogue">${rows.map(p=>`<article class="collection-entry pet-card" data-pet-concept="${esc(p.name)}" data-pet-tone="${esc(p.tone||'curious')}" data-pet-search="${esc([p.name,p.species,p.personality].join(' ').toLowerCase())}"${query&&![p.name,p.species,p.personality].join(' ').toLowerCase().includes(query)?' hidden':''}><div class="pet-art" aria-hidden="true">${P.artFor(p)}</div><h3>${esc(p.name)}</h3><p class="pet-card-meta"><strong>${esc(p.kind==='named'?viewText('pet.shop.named','Named pet'):(p.species||viewText('pet.shop.original','Original pet')))}</strong></p>${p.personality?`<p class="pet-card-personality">${esc(p.personality)}</p>`:''}<p class="pet-card-quirk">${esc(viewText('pet.shop.quirk','Quirk sound'))}</p><button type="button" class="btn ${active&&active.pet===p.name?'primary':'ghost'} small pet-rent-button" data-action="pet-rent" data-pet="${esc(p.name)}" ${closed||active?'disabled':''}>${esc(viewText('pet.rent.button','Rent {pet}',{pet:p.name}))}</button>${active&&active.pet===p.name?`<span class="pet-renting-badge">${esc(viewText('pet.shop.activeCard','Renting now'))}</span>`:''}</article>`).join('')||`<p class="empty-message">${esc(viewText('pet.shop.noMatch','No companion matches that search.'))}</p>`}</div></section>`;
}
function baseTabs(){return `<nav class="tabbar${playerLevel()>=12?' market-tabs':''}" aria-label="Main sections">${[['decks','Choose a deck'],['emerald-skin',"Emerald's Skin"],['daily-streak','Daily Streak'],['surveys','Surveys'],['collection','Collection'],['stats','Statistics'],['achievements','Achievements'],...(playerLevel()>=12?[['potions','Potions']]:[]),...(playerLevel()>=21?[['stock-market','Stock Market']]:[]),...(playerLevel()>=25?[['faucet','Coin Faucet']]:[]),...(blackjackUnlocked()?[['blackjack','Blackjack']]:[]),...(chillUnlocked()?[['baccarat',window.BOEmeraldChillUI.label('tabBaccarat')],['high-low',window.BOEmeraldChillUI.label('tabHighLow')]]:[]),...(pokerUnlocked()?[['poker','Emerald Poker']]:[]),...(playerLevel()>=50?[['strict-poker','Strict Poker'],['slots','Slots'],['games','ARCADE'],['pet-shop','Pet Shop']]:[]),...(playerLevel()>=60?[['darts','Darts']]:[])].filter(([id])=>attentiveTabEnabled(id)).map(([id,t])=>`<button class="tab ${tab===id?'active':''}" data-tab="${id}"${viewSurface(tabView(id))}>${t}</button>`).join('')}</nav>`}
function deckUnlocked(id){const extended=E.playableDecks.find(d=>d.id===id);if(extended?.unlockRank)return CS.playerRank.read(profile).tier>=extended.unlockRank&&!tutorialActive();const i=E.decks.findIndex(d=>d.id===id);return i>=0&&(i>=15?playerLevel()>=29:i<=1||(profile.deckWins[E.decks[i-1].id]||0)>0)}
function deckLockText(id){if(id==='colourful')return viewText('uiC.deck.lockColourful',colourfulLockCopy);const i=E.decks.findIndex(d=>d.id===id);return i>=15?viewText('uiC.deck.lockLevel','Unlocks at actual player Level 29.'):i>1?viewText('uiC.deck.lockWin','Win '+E.decks[i-1].name+' to unlock.',{deck:window.BOI18nAuthored?.parameter(E.decks[i-1].name)??E.decks[i-1].name}):''}
function stakeList(){return E.stakes||[{id:'white',name:'White Stake',description:'Base difficulty.',index:0,colour:'#e4e3d8'}]}
function difficultyMode(){return ['easy','normal','advanced'].includes(prefs.difficulty)?prefs.difficulty:'normal'}
function runDifficulty(r){return r&&['easy','normal','advanced'].includes(r.difficulty)?r.difficulty:'normal'}
function difficultyName(id){return viewText('uiC.difficulty.'+id+'.name',id==='easy'?'Easy':id==='normal'?'Normal':'Advanced')}
function difficultyDesc(id){return viewText('uiC.difficulty.'+id+'.desc',id==='easy'?'Required Blind scores ×0.75.':id==='normal'?'Standard rules.':id==='advanced'?'Required Blind scores ×1.25 and Balatro XP ×1.5.':'')}
function stakeXpLabel(s,deck=deckId,diff=difficultyMode()){const deckMult=deck==='xp'?3:1,modeMult=diff==='advanced'?1.5:1;const number=(((s?.xpTenths??10)/10)*deckMult*modeMult).toFixed(2).replace(/\.?0+$/,'');return 'Balatro XP ×'+(window.BOI18nAuthored?.numberText?.(number)??number)}
function difficultyOptionsHTML(){const cur=difficultyMode();return `<section class="settings-difficulty"><div class="eyebrow">${viewCopy('uiC.difficulty.title','Game Mode')}</div><p class="build-note">${viewCopy('uiC.difficulty.note','Global difficulty applies to every run, deck, stake and mode until changed.')}</p><div class="actions">${['easy','normal','advanced'].map(id=>`<button type="button" class="btn ${cur===id?'primary':'ghost'} small" data-action="set-difficulty" data-difficulty="${id}" aria-pressed="${cur===id}" title="${esc(difficultyDesc(id))}">${esc(difficultyName(id))}</button>`).join('')}</div><p class="build-note" id="difficulty-note">${esc(difficultyName(cur))}: ${esc(difficultyDesc(cur))}</p></section>`}
function refreshDifficultyControls(){const cur=difficultyMode();document.querySelectorAll('[data-action="set-difficulty"]').forEach(b=>{const id=b.dataset.difficulty;if(!['easy','normal','advanced'].includes(id))return;const on=id===cur;b.classList.toggle('primary',on);b.classList.toggle('ghost',!on);b.setAttribute('aria-pressed',String(on));b.setAttribute('title',difficultyDesc(id));});document.querySelectorAll('#difficulty-note').forEach(n=>{n.textContent=difficultyName(cur)+': '+difficultyDesc(cur);});const sel=document.querySelector('#difficulty-select');if(sel&&sel.value!==cur)sel.value=cur;}
function setDifficulty(id){if(!['easy','normal','advanced'].includes(id)||difficultyMode()===id)return false;const next={...prefs,difficulty:id};try{if(!store(SETTINGS,next)||localStorage.getItem(SETTINGS)!==JSON.stringify(next))throw new Error('Difficulty setting saving was not confirmed.');prefs=next;if(run){const before=run.difficulty;run.difficulty=id;try{if(!persist())run.difficulty=before;}catch(_){run.difficulty=before;}}render();refreshDifficultyControls();toast(difficultyName(id)+': '+difficultyDesc(id));return true}catch(error){toast(error.message);return false}}
function originalStakeRecords(){if(!profile.originalDeckStakeWins||typeof profile.originalDeckStakeWins!=='object'||Array.isArray(profile.originalDeckStakeWins)){profile.originalDeckStakeWins={};for(const [id,value]of Object.entries(profile.deckStakeWins||{}))if(Number.isInteger(value)&&value>=0&&value<=7)profile.originalDeckStakeWins[id]=value;}for(const [id,value]of Object.entries(profile.originalDeckStakeWins))if(!Number.isInteger(value)||value<0||value>7)delete profile.originalDeckStakeWins[id];return profile.originalDeckStakeWins}
function unlockedStakeIndex(id=deckId){const wins=originalStakeRecords()[id];return Math.min(7,Math.max(0,(Number.isInteger(wins)?wins:-1)+1))}
function stakeUnlocked(s){return s.index>=8?playerLevel()>=29:s.index<=unlockedStakeIndex()}
function chosenStake(){const all=stakeList(),s=all.find(x=>x.id===prefs.stake)||all[0];return stakeUnlocked(s)?s:all[0]}
/* v19-27·a: the welcome splash is inserted once, right after the boot screen
   hides, at the top of the home screen. The next render (any tab, any action)
   rebuilds #app without it, so it never comes back in the same page load. */
let welcomeSplashShown=false,welcomeSplashObserver=null;
function welcomeSplashHTML(){
  return '<div class="home-welcome-overlay" data-home-welcome role="dialog" aria-modal="true" aria-labelledby="home-welcome-title">'
    +'<section class="home-welcome">'
    +'<h1 id="home-welcome-title" class="home-welcome-title">'+viewCopy('home.welcome.title','WELCOME TO BALATRO ONLINE!!!')+'</h1>'
    +'<p class="home-welcome-body">'+viewCopy('home.welcome.body',"We present to you a fan-made poker roguelike game where you can make poker hands, but this isn't normal poker or boring Balatro. This is Balatro with LEVELS, UI ENHANCEMENTS, BUG JOKERS (AND INVENTED ONES), CLASSIC STORYLINE (lvl 1: abandoned casino and it gets better trust me), And late-game rewards that make this adventure worth it. A memorable game that'll get you addicted lol, THE OCEAN, And the RANK (the last rank takes at least 1 year or smth), A faucet that'll always be ready for you (unlocks level ???), ??? Friendly Pets that'll help you decide what's next, months of grinding, and HAVE FUN!!! Even Interest XP and Interest $$$ are there!!! A wonderful Stock Market is calling your name!!! Built by a fan, for fans. Good luck out there! No real money. Just real chaos.\n\nLevel 50 changes the game entirely; Arcade is unlocked, fighting games, fun games etc. all built on Balatro Online. Plus, Game Speed and Other fantastic things are waiting for you. Map at level 70? Got it. Ranks that are worth it? Got it. All the ideas? I thought of them always and that's why I've been developing new ideas EVERY DAY!!! I sometimes stole ideas but most if it wasn't. I started on October 17th, 2026 when my friend made another balatro game but it was shut down so I MADE MY OWN!!! I started simple and then I got to the advanced stuff...")+'</p>'
    +'<div class="home-welcome-actions"><button type="button" class="btn primary" id="welcome-start" data-welcome-start>'+viewCopy('home.welcome.start','START YOUR POKER ADVENTURE!!!')+'</button></div>'
    +'</section></div>';
}
function welcomeSplashDismiss(){
  const overlay=document.querySelector('[data-home-welcome]');
  if(overlay)overlay.remove();
  if(welcomeSplashObserver){welcomeSplashObserver.disconnect();welcomeSplashObserver=null;}
  if(storyProfileSeen())return;
  void(async()=>{
    try{
      const layer=await playStoryIntro();
      storyPendingClear();
      await storyFrame();await storyWait(250);
      await fadeStoryIntro(layer);
    }catch(_){/* Presentation only: never block the game. */}
  })();
}
function showWelcomeSplash(){
  if(welcomeSplashShown||page!=='home')return;
  const attempt=()=>{
    if(welcomeSplashShown)return true;
    if(page!=='home')return false;
    const app=$('#app'),boot=$('#table-boot');
    if(!app||!app.querySelector('.hero')||(boot&&!boot.hidden))return false;
    welcomeSplashShown=true;
    document.body.insertAdjacentHTML('beforeend',welcomeSplashHTML());
    const start=document.querySelector('[data-welcome-start]');
    if(start)start.addEventListener('click',welcomeSplashDismiss);
    return true;
  };
  if(attempt())return;
  const boot=$('#table-boot');
  if(typeof MutationObserver==='function'&&boot&&!welcomeSplashObserver){
    welcomeSplashObserver=new MutationObserver(()=>{
      if(attempt()&&welcomeSplashObserver){welcomeSplashObserver.disconnect();welcomeSplashObserver=null;}
    });
    welcomeSplashObserver.observe(boot,{attributes:true,attributeFilter:['hidden']});
  }
}
function renderHome(){if(tab==='emerald-skin'||tab==='daily-streak'||tab==='stock-market'||tab==='potions'||tab==='surveys'||tab==='faucet'||tab==='blackjack'||tab==='baccarat'||tab==='high-low'||tab==='poker'||tab==='strict-poker'||tab==='slots'||tab==='games'||tab==='darts'||tab==='pet-shop')return `<section class="sm-home"><div class="sm-return">${run?btn(run.abandoned?'← View abandoned run':'← Continue run',run.abandoned?'view-abandoned-run':'resume','ghost small'):'<button class="btn ghost small" data-tab="decks">Choose a deck</button>'}</div>${baseTabs()}<div id="home-content">${renderHomeTab()}</div></section>`;return `<section class="hero"><div class="hero-copy"><div class="eyebrow">Poker Table · Foundation build</div><h1>One more hand.<br><span>One better run.</span></h1><p class="bo-copy-short">${viewCopy('uiC.hero.short','Play poker hands to beat eight Antes.')}</p><p class="bo-copy-full">${viewCopy('home.intro','Build a deck that breaks the odds. Play poker hands, collect game-changing Jokers and take on eight Antes. Your next ridiculous combo starts here.')}</p><div class="hero-buttons">${run?btn(run.abandoned?'↗ View abandoned run':'↗ Continue run',run.abandoned?'view-abandoned-run':'resume','primary'):btn('♠ Take a seat','focus-decks','primary')}<span${viewSurface('howToPlay')}>${btn('How to play','help','ghost')}</span><span${viewSurface('bossRush')}>${btn('Boss Rush','boss-rush','ghost',false,'data-i18n="rush.start"')}</span><a class="btn ghost" href="combo-lab.html" target="_blank" rel="noopener" data-combo-lab${viewSurface('comboLab')}>Combo Lab ↗</a></div>${!storageOK?'<p class="inline-note">Storage is unavailable. Progress may not survive closing this page.</p>':''}</div><div class="hero-art" aria-hidden="true"><div class="hero-ring"></div>${cardHTML({id:'hero1',rank:14,suit:'S'},'art')}${cardHTML({id:'hero2',rank:13,suit:'H',edition:'holo'},'art')}${cardHTML({id:'hero3',rank:14,suit:'C',edition:'poly'},'art')}</div></section>${baseTabs()}<div id="home-content">${renderHomeTab()}</div>`}
function emeraldMotion(){return motionPreference()&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches}
function cardFrameEligible(game=cardProjection?.game){return !document.hidden&&page==='home'&&tab===game&&(typeof attentiveFeatureEnabled!=='function'||attentiveFeatureEnabled('cardGames'))&&!conductPaused&&!saveReadBlocked&&!cloudRestoring&&!cloudBusy&&!slotBusy&&!customImageBusy&&!cloudPending&&!movingPanels?.status().editing&&$('#overlay').hidden&&writerGuard?.status().writable!==false}
function paintCardProjection(){const content=$('#home-content');projectedHomeCardKey=null;if(page==='home'&&['blackjack','baccarat','high-low','poker'].includes(tab)&&content){content.innerHTML=tab==='blackjack'?renderBlackjack():tab==='poker'?renderPoker():renderChill();decorateMoney(content);bindPlayingEmeraldRoadmap();emerald?.update()}paintBankrollWatcher();}
function discardCardPresentation(){if(!cardProjection&&!cardProgressSnapshot&&!cardFriendshipSnapshot&&!cardFrames?.active()){lastCardCompletion=null;return}if(cardFrames?.active()){cardFrames.cancel();return}cardProjection=null;cardProgressSnapshot=null;cardFriendshipSnapshot=null;lastCardCompletion=null;animating=false;chillActions?.resetObservation()}
// Invoked only by the already-durable action callbacks, never by render/status.
const soundedPokerEvents=new WeakSet();
function playConfirmedGameSound(event){if(!event||event.resumed||event.action==='checkpoint')return false;
  if(event.game==='poker'||event.game==='strict-poker'){
    const cue=window.BOPokerCommitAudio?.classify(event);
    if(!cue||soundedPokerEvents.has(event))return false;
    soundedPokerEvents.add(event);
    const sample=cue.sample?window.BOAudio?.pokerSample?.(cue.sample):false;
    const result=cue.result?window.BOAudio?.gameEffect(event.game,'result'):false;
    return !!(sample||result);
  }
  const game=event.source==='games'?'games':event.game;let action;if(event.completed)action='result';else if(game==='slots'&&event.action==='spin')action='spin';else if(['deal','draw','start','next','new-match'].includes(event.action))action='deal';else if(['toggle-hold','hit','stand','higher','lower','check','call','raise','fold','emerald','reveal'].includes(event.action))action='choose';else return false;return window.BOAudio?.gameEffect(game,action)||false;}
function presentCardTransition(event){playConfirmedGameSound(event);lastCardCompletion=null;const finish=(cancelled=false)=>{cardProjection=null;cardProgressSnapshot=null;cardFriendshipSnapshot=null;animating=false;chillActions?.resetObservation();if(!cancelled&&event.completed)lastCardCompletion={game:event.game,roundId:event.after?.roundId||event.after?.round?.id,revision:event.after?.revision};paintCardProjection();if(!cancelled&&cardFrameEligible(event.game)){if(event.xpResult)queueLevelUp(event.xpResult,true);refreshProgressPresentation();offerNativeSpeech(event)}};if(!window.BOEmeraldCardFrames){finish(false);return}if(cardFrames?.active())cardFrames.cancel();cardFrames=window.BOEmeraldCardFrames.create({eligible:()=>cardFrameEligible(event.game),frame:state=>{cardProjection={game:event.game,state};paintCardProjection()},complete:()=>finish(false),cancelled:()=>finish(true)});animating=true;chillActions?.resetObservation();cardFrames.start(event.game,event.before,event.after,emeraldMotion())}
document.addEventListener('visibilitychange',()=>{if(document.hidden)expansionHost?.cancelAudio();chillActions?.resetObservation();if(document.hidden)discardCardPresentation()});window.addEventListener('pagehide',()=>{expansionHost?.cancelAudio();chillActions?.resetObservation();discardCardPresentation()});
function pokerUnlocked(){return playerLevel()>=10&&window.BOEmeraldPoker.available(ER.progress(profile,playerLevel()).level)}
let pokerPaint=null;
// Decoration starts only after the Poker actor's durable apply, for one paint.
function presentPokerTransition(event){playConfirmedGameSound(event);pokerPaint=null;cardFriendshipSnapshot=null;cardProgressSnapshot=null;try{if(event?.after)pokerPaint={before:event.before,after:event.after,profile,run,stamp:JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature,page,tab])};if(event.xpResult&&!event.nativeRewardsPresented)queueLevelUp(event.xpResult,true);render();offerNativeSpeech(event)}finally{pokerPaint=null}}
function renderPoker(){const pending=pokerPaint;pokerPaint=null;if(!pokerUnlocked()||!pokerActions)return '<section class="panel"><h2>Poker unlocks at Emerald’s own Level 5 (actual player Level 10+).</h2></section>';const s=pokerActions.status(),transition=!!pending&&!!pending.after&&!!s.state&&s.unlocked&&!s.blocked&&page==='home'&&tab==='poker'&&!document.hidden&&pending.profile===profile&&pending.run===run&&pending.stamp===JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature,page,tab])&&pending.after.roundId===s.state.roundId&&pending.after.revision===s.state.revision;return window.BOEmeraldPokerUI.html({state:s.state,before:transition&&pending.before?.roundId===s.state.roundId?pending.before:null,animate:transition&&emeraldMotion(),strictAvailable:playerLevel()>=50,friendship:s.friendship||EF.info(profile.emeraldFriendship),emerald:ER.progress(profile,playerLevel()),playerLevel:playerLevel(),bank:run?.money??0,bankText:'$'+fmtBank(run?.money??0),disabled:s.blocked||!s.unlocked,timedRewards:window.BOEmeraldSlots.effectsAt(profile.emeraldSlots,Date.now(),'emerald-poker')})}
function refreshPokerTimedRewards(){if(document.hidden||page!=='home'||!['poker','strict-poker'].includes(tab))return;const node=document.querySelector('[data-poker-timed-rewards]');if(!node)return;const html=window.BOEmeraldPokerUI.timedRewardsHTML(window.BOEmeraldSlots.effectsAt(profile.emeraldSlots,Date.now(),'emerald-poker'));if(node.outerHTML!==html)node.outerHTML=html;}
function presentPokerSpeech(){if(page!=='home'||tab!=='poker'||!pokerUnlocked()||!$('#overlay')?.hidden||document.hidden)return;const element=$('.poker-reaction'),s=pokerActions?.status();if(!element||!s?.unlocked||s.blocked)return;presentEmeraldSpeech(element,window.BOEmeraldPokerUI.reaction(s.state),['poker',s.state?.roundId||'ready',s.state?.revision??0,s.state?.phase||null])}
function chillUnlocked(){const P=window.BOEmeraldProgress;return playerLevel()>=10&&!!profile&&P.validate(profile.emerald)&&P.progress(profile.emerald,playerLevel()).level>=3}
function renderChill(){const projected=cardProjection?.game===tab?cardProjection.state:null,s=projected?{unlocked:true,state:projected,friendship:cardFriendshipSnapshot}:chillActions?.status();return window.BOEmeraldChillUI.html({game:tab,blocked:!chillUnlocked()||!s?.unlocked,reason:s?.reason,state:s?.state,friendship:s?.friendship||EF.info(profile.emeraldFriendship),emerald:ER.progress(profile,playerLevel()),playerLevel:playerLevel(),name:companionName(),bank:run?.money})}
function blackjackUnlocked(){return playerLevel()>=10&&ER.progress(profile,playerLevel()).level>=3}
function renderBlackjack(){if(!(typeof attentiveFeatureEnabled!=='function'||attentiveFeatureEnabled('cardGames')))return '<section class="panel"><h2>Card games are off in Feature Power. Your saved table is kept.</h2></section>';if(!blackjackUnlocked()||!blackjackActions)return '<section class="panel"><h2>Blackjack unlocks at Emerald Level 3.</h2></section>';const s=cardProjection?.game==='blackjack'?{state:cardProjection.state,friendship:cardFriendshipSnapshot}:blackjackActions.status();return window.BOEmeraldBlackjackUI.html({state:s.state,friendship:s.friendship||EF.info(profile.emeraldFriendship),emerald:ER.progress(profile,playerLevel()),playerLevel:playerLevel(),playerColor:prefs.blackjackColor||'blue',bank:run?.money??0,emeraldAsset:window.BOEmeraldAsset})}
function renderHomeTab(){const view=tabView(tab);if(view&&!viewAllowed(view))return viewPausedHTML();if(!attentiveTabEnabled(tab))return '<section class="panel"><h2>Feature paused</h2><p>This feature is disabled by power settings. Its saved choices, progress and history are kept.</p><button class="btn ghost small" data-tab="decks">Choose a deck</button></section>';if(tab==='emerald-skin')return emeraldSkinSettingsHTML();if(tab==='pet-shop')return renderPetShop();if(tab==='darts')return window.BODartsUI.html(dartsActions?.status()||{unlocked:false},companionIdentityName());if(['strict-poker','slots','games'].includes(tab))return expansionHost?.html(tab)||'<section class="panel"><h2>Keep all expansion files together.</h2></section>';if(tab==='poker')return renderPoker();if(tab==='baccarat'||tab==='high-low')return renderChill();if(tab==='blackjack')return renderBlackjack();if(tab==='faucet')return window.BOLevelUI?.faucetHTML?.()||'<p>Faucet unavailable.</p>';if(tab==='surveys')return surveys?surveys.render():'<section class="panel"><h2>Fictional Surveys unavailable</h2><p>Keep surveys.js, survey-runner.js and surveys-ui.js with the game.</p></section>';if(tab==='daily-streak')return dailyStreak?dailyStreak.tabHTML():'<div class="panel"><h2>Daily Streak unavailable</h2><p>Keep daily-streak.js and daily-streak-ui.js with the game.</p></div>';if(tab==='potions')return playerLevel()>=12&&potions?potions.render()+(surveys?.shopHTML()||''):'<div class="panel"><h2>Potions unlock at actual player Level 12.</h2></div>';if(tab==='stock-market')return playerLevel()>=21&&market?market.render():'<div class="panel"><h2>Stock Market unavailable</h2><p>Unlocks at actual player Level 21 and requires the market modules.</p></div>';if(tab==='decks'){const list=E.playableDecks,d=list.find(x=>x.id===deckId)||list[0];return `<div class="section-head"><h2>Find your starting edge.</h2><p>${list.length} decks · ${stakeList().length} ${stakeList().length===1?'stake':'stakes'}</p></div><div class="deck-grid">${list.map((d,i)=>`<button class="deck-tile ${deckId===d.id?'active':''} ${deckUnlocked(d.id)?'':'locked'}" data-deck="${esc(d.id)}" ${deckUnlocked(d.id)?'':'disabled'} ${deckTitleAttribute(d)} style="--deck-colour:${esc(d.colour||d.color||['#e99087','#82b7e8','#e6cd7f','#8ac3a1','#c7a7df'][i%5])}"><span class="deck-glyph">${DECK_GLYPHS[d.id]||['♠','♥','♣','♦','✦'][i%5]}</span><h3>${viewNameHTML(d.name)}</h3><p>${deckDescriptionHTML(d)}</p>${!deckUnlocked(d.id)?`<small class="deck-lock-note">🔒 ${deckLockHTML(d.id)}</small>`:''}${Number.isInteger(profile.deckStakeWins[d.id])?`<small class="deck-record">${esc(viewScalarText('uiC.decks.stakeWon','♛ {stake} won',{stake:viewName(stakeList()[profile.deckStakeWins[d.id]]?.name||'White Stake')}))}</small>`:''}</button>`).join('')}</div><div class="deck-selected"><div><strong>${viewNameHTML(d.name)}</strong><p>${deckDescriptionHTML(d)} · ${viewSpan('uiC.decks.summary','8 Antes / 24 blind slots')}</p></div><label class="stake-choice">Difficulty<select id="stake-select" ${viewAttribute('aria-label','uiC.decks.stakeDifficulty','Stake difficulty')}>${stakeList().map(s=>`<option value="${s.id}" ${chosenStake().id===s.id?'selected':''} ${!stakeUnlocked(s)?'disabled':''}>${viewNameHTML(s.name)}${!stakeUnlocked(s)?' '+esc(viewScalarText('uiC.decks.stakeLocked','· locked'))+(s.index>=8?' '+esc(viewScalarText('uiC.decks.stakeLevel','Level 29')):''):''}</option>`).join('')}</select><small>${descriptionHTML(chosenStake().description,chosenStake(),true)}${chosenStake().index>0?' Includes earlier stake rules.':''}</small><small data-stake-xp-factor title="Applies to new Balatro awards only, not Interest or Passive XP.">${esc(stakeXpLabel(chosenStake(),deckId,difficultyMode()))}</small><small>Win to unlock the next stake for this deck.</small></label><label class="mode-choice"><span>${esc(viewText('uiC.difficulty.title','Game Mode'))}</span><select id="difficulty-select" aria-label="${esc(viewText('uiC.difficulty.title','Game Mode'))}">${['easy','normal','advanced'].map(id=>`<option value="${id}" ${difficultyMode()===id?'selected':''}>${esc(difficultyName(id))}</option>`).join('')}</select><small>${esc(difficultyDesc(difficultyMode()))}</small></label>${tutorialActive()&&[3,4].includes(profile.nativeTutorial.step)?btn(profile.nativeTutorial.step===3?'Confirm White Stake':'White Stake confirmed','confirm-white-stake','primary',profile.nativeTutorial.step!==3||profile.nativeTutorial.paused||nativeFeatureBusy||chosenStake().id!=='white',`data-tutorial-id="${esc(profile.nativeTutorial.id)}" data-tutorial-generation="${esc(profile.nativeTutorial.generation)}" data-tutorial-seq="${profile.nativeTutorial.seq}"`):''}${!tutorialActive()&&window.BOFunpack?.curseHTML?window.BOFunpack.curseHTML():''}${btn('Start new run →','new-run','primary')}</div>${dailyPanelHTML()}<p class="build-note">Red and Blue start unlocked. Original decks unlock by winning the previous one; original stake progress stays separate. Fourteen new decks and Sapphire/Obsidian/Opal stakes unlock at actual player Level 29.</p>`}if(tab==='stats')return renderStats();if(tab==='achievements')return renderAchievements();return renderCollection()}
function renderStats(){const tiles=[['Runs started',fmt(profile.runs)],['Runs won',fmt(profile.wins)],['Best hand',fmt(profile.best)],['Highest Ante',fmt(profile.ante)],['Hands played',fmt(profile.hands)],['Discards used',fmt(profile.discards)],['Blinds beaten',fmt(profile.blinds)],['Money earned','$'+fmt(profile.money)]];return `<div class="section-head"><h2>Your table history.</h2><p>Saved on this browser</p></div><div class="stat-grid">${tiles.map(([k,v])=>`<div class="stat-box"><small>${k}</small><strong>${v}</strong></div>`).join('')}</div><div class="panel" style="margin-top:20px"><h3>Hands played</h3>${Object.keys(profile.handCounts).length?Object.entries(profile.handCounts).map(([k,v])=>`<div class="cashout-line"><span>${viewNameHTML(handNames[k]||k)}</span><strong>${fmt(v)}</strong></div>`).join(''):'<p class="empty-message">Play your first hand to start your history.</p>'}</div>`}
const medalAchievements=[250,500,1000].map(n=>({id:'medals_'+n,name:n+' Medals collected',description:'Collect '+n+' lifetime Medals from check-ins, Daily Tasks and fictional surveys before spending. Permanent once earned.'}));for(const a of medalAchievements)supportedAchievements.add(a.id);
function renderAchievements(){const earned=new Set(profile.achievements);try{if(SU&&profile.economy)for(const n of SU.normalizeEconomy(profile.economy).milestones)earned.add('medals_'+n)}catch(error){}const list=[...(window.BOAchievements||E.achievements||[]),...medalAchievements];return `<div class="section-head"><h2>Milestones, not chores.</h2><p>${earned.size} earned · ${list.length} catalogued</p></div><p class="build-note">Vanilla achievement reference with ${supportedAchievements.size} local milestone checks. This is not Steam integration or exact vanilla eligibility: seeded runs also count locally. ${stakeList().length<8?'Higher stakes are still in development. ':''}Challenge and full-collection milestones stay reference-only until their required content is implemented.</p><div class="collection-grid">${list.map(a=>`<article class="collection-entry ${earned.has(a.id)?'earned':''}"><div class="achievement-icon">${earned.has(a.id)?'★':'☆'}</div><h3>${viewNameHTML(a.name)}</h3><p>${descriptionHTML(a.description,a,true)}</p><small>${earned.has(a.id)?'Earned locally':supportedAchievements.has(a.id)?'Local tracking enabled':'Reference only · not implemented'}</small></article>`).join('')}</div>`}
function coinJokerCard(j){const item=LEVEL_RULES.coinUnlocks.find(x=>x.id===j.id);if(!j.requiresCoinUnlock||!item)return '';const owned=profile.progression.unlockedJokers.includes(j.id),enough=profile.progression.coinsHalf>=item.priceHalf,enabled=playerBuffs().faucet&&enough&&!owned;const numberCopy=(key,canonical,n,exact=false)=>{const H=window.BOI18nAuthored,value=exact?(H?.numberParameter?.(String(n),{group:true})??String(n)):fmtParameter(n),source=value&&typeof value==='object'&&value.kind==='authored-number'?value.source:String(value),fallback=canonical.replace('{value1}',source);return H&&window.BOI18nCatalogs?.['en-US']?.[key]===canonical?H.sourceSpan(key,canonical,{value1:value}):esc(fallback)};return `<div class="coin-unlock-card"><p>${E.isSagaJoker(j.id)?'Permanent unlock · '+item.priceHalf/2+' Unlock Coins':numberCopy('uiC.coins.permanent','Permanent unlock · {value1} coins',item.priceHalf/2,item.exactPrice)}</p><button class="btn ${owned?'ghost':'primary'} small" data-level-action="unlock-joker" data-id="${esc(j.id)}" ${enabled?'':'disabled'}>${owned?viewCopy('uiC.coins.unlocked','✓ Unlocked'):numberCopy('uiC.coins.unlock','Unlock · {value1} coins',item.priceHalf/2,item.exactPrice)}</button><small>${owned?viewCopy('uiC.coins.available','Can now appear in shops, packs and generators.'):!playerBuffs().faucet?viewCopy('uiC.coins.faucet','Earn coins from the faucet at player level 25.'):numberCopy(profile.progression.coinsHalf===2?'uiC.coins.balance.one':'uiC.coins.balance','Balance: {value1} coins. Unlocking does not insert a free card into your run.',profile.progression.coinsHalf/2)}</small>${item.roundingNote?`<p class="inline-note" data-coin-rounding>${esc(item.roundingNote)}</p>`:''}</div>`}
// Rank discovery is visual only, never acquisition, coin unlock or generator eligibility.
const PRO_COLLECTION_JOKERS=new Set('big_spender krillistic double_green_joker triplet_rhythm critical_joker royal_joker dragon venipede_joker mantis mothim big_credit_card exp_joker the_army hi_card cons_mult_joker boss_disabling_joker gift bat_joker bullseye destroyer'.split(' '));
function renderCollection(){
 const categories={jokers:'Jokers',planets:'Planets',tarots:'Tarot cards',spectrals:'Spectral cards',runes:viewText('uiC.collection.runes','Runes'),vouchers:'Vouchers',tags:'Skip tags',decks:'Decks',blinds:'Blinds',packs:'Booster packs',modifiers:'Enhancements, editions & seals'};
 let entries;
 if(collectionKind==='blinds')entries=[{id:'small',name:'Small Blind',description:'First blind of each Ante. Can be skipped for a tag.'},{id:'big',name:'Big Blind',description:'Second blind of each Ante. Can be skipped for a tag.'},...E.bosses];
 else if(collectionKind==='modifiers')entries=[...Object.entries(E.enhancements||{}).map(([id,description])=>({id,name:id==='anyrank'?'Chameleon':id[0].toUpperCase()+id.slice(1),description,discoveryKind:'enhancements'})),{id:'base',name:'Base edition',description:'No edition bonus.',discoveryKind:'editions'},...Object.entries(E.editions||{}).map(([id,description])=>({id,name:({holo:'Holographic',poly:'Polychrome'}[id]||id[0].toUpperCase()+id.slice(1)),description,discoveryKind:'editions'})),...Object.entries(E.seals||{}).map(([id,description])=>({id,name:id[0].toUpperCase()+id.slice(1)+' Seal',description,discoveryKind:'seals'}))];
 else entries=E[collectionKind]||[];
 const jokers=collectionKind==='jokers',pro=jokers&&CS?.playerRank?.read(profile).tier>=5;
 const found=x=>(profile.discovery?.[x.discoveryKind||collectionKind]||[]).includes(x.id);
 const acquired=entries.filter(found).length,rankOnly=pro?entries.filter(x=>PRO_COLLECTION_JOKERS.has(x.id)&&!found(x)).length:0;
 const rankBadge=rankOnly?viewCopy('uiC.collection.rankDiscovery','◆ Rank discovery'):'';
 let rankNote='';
 if(rankOnly){
  const key='uiC.collection.rankCount',copy='Rank discoveries (not acquired): {value1}.';
  const text=window.BOI18nAuthored&&window.BOI18nCatalogs?.['en-US']?.[key]===copy?viewCopy(key,copy,{value1:rankOnly}):esc(copy.replace('{value1}',rankOnly));
  rankNote=`<p class="build-note" data-rank-collection-count="${rankOnly}">${text}</p>`;
 }
 let list=entries.filter(j=>(j.name+' '+viewName(j.name)+' '+descriptionText(j.description,j,true)+' '+localizedDescriptionText(j.description,j,true)).toLowerCase().includes(search.toLowerCase()));
 if(collectionRarity!=='all')list=list.filter(j=>String(j.rarity||'')===collectionRarity);
 if(collectionOwned==='owned')list=list.filter(found);
 if(collectionOwned==='missing')list=list.filter(j=>!found(j));
 const cards=list.map(j=>{
  const owned=found(j),rank=pro&&!owned&&PRO_COLLECTION_JOKERS.has(j.id);
  return `<article class="collection-entry${jokers?bugSkinClass(j.id):''} ${owned?'earned':''}"${rank?` data-rank-collection-joker="${esc(j.id)}"`:''}><span class="meta-badge">${owned?'✓ Acquired':rank?rankBadge:esc(j.rarity||categories[collectionKind])}</span>${jokers?`<span class="joker-emblem collection-joker-art" aria-hidden="true">${JA?.html(j.id)||''}</span>`:''}<h3 style="margin-top:12px">${viewNameHTML(j.name)}</h3><p class="effect-description">${descriptionHTML(j.description,j,true)}</p>${jokers?jokerScaleHTML(j,'collection'):''}${jokers?coinJokerCard(j):''}</article>`;
 });
 return `<div class="section-head"><h2>Your growing collection.</h2><p>${acquired} / ${entries.length} acquired</p></div><div class="catalog-controls"><select id="collection-kind" aria-label="Collection category">${Object.entries(categories).map(([id,name])=>`<option value="${id}" ${collectionKind===id?'selected':''}>${esc(name)}</option>`).join('')}</select><select id="collection-rarity" aria-label="${esc(viewText('uiC.collection.filterRarity','Rarity'))}">${['all','common','uncommon','rare','legendary'].map(r=>`<option value="${r}" ${collectionRarity===r?'selected':''}>${esc(r==='all'?viewText('uiC.collection.all','All'):viewText('uiC.collection.rarity.'+r,r[0].toUpperCase()+r.slice(1)))}</option>`).join('')}</select><select id="collection-owned" aria-label="${esc(viewText('uiC.collection.filterOwned','Ownership'))}">${['all','owned','missing'].map(o=>`<option value="${o}" ${collectionOwned===o?'selected':''}>${esc(o==='all'?viewText('uiC.collection.all','All'):o==='owned'?viewText('uiC.collection.owned','Owned'):viewText('uiC.collection.unowned','Unowned'))}</option>`).join('')}</select><input class="search" id="catalog-search" aria-label="${esc(viewText('uiC.collection.search','Search collection'))}" placeholder="${esc(viewText('uiC.collection.searchPlaceholder','Search names or effects…'))}" value="${esc(search)}"><span class="count">${esc(viewText('app.collection.results',list.length+' results',{count:list.length}))}</span></div><p class="build-note">Entries are available content, not automatic discoveries. Acquiring a card or buying a voucher updates this ledger; viewing the catalog does not.${jokers&&E.jokers.length<150?' '+(150-E.jokers.length)+' additional Jokers are still in development.':''}</p>${rankNote}<div class="collection-grid">${cards.join('')||'<p class="empty-message">'+esc(viewText('uiC.collection.empty','No matching entries.'))+'</p>'}</div>`;
}
function nativeIds(){const pool=run?.phase==='play'?run.hand:run?.cards||[];return pool.filter(c=>selected.includes(String(c.id))).map(c=>c.id)}
/* v19-26·z · Study Deck quiz --------------------------------------------------
   The engine owns the questions, the grading and every penalty: this only paints
   the queue in laid-out order and hands back {cardId: choice}. A Study hand is
   played only after every played card has answered, so nothing scores before its
   question is settled. Cards added mid-run already carry their question, so the
   queue never depends on the rank, suit or enhancement of a card. */
const STUDY_TIER_KEY=['','red','orange','yellow','green','blue','purple','pink','black'];
const STUDY_TIER_CANON=['','Red','Orange','Yellow','Green','Blue','Purple','Pink','Black'];
let studyQuizState=null;
let studyHandPending=null;
/* The hand the quiz just answered. It is played by a button that carries
   data-action="play", so it goes through the app's own owned PLAY transaction
   and the Player Rank advances exactly like it does for any other hand. */
function studyArmHand(){
  const state=studyQuizState;if(!state)return null;
  studyHandPending={ids:state.ids.slice(),answers:Object.assign({},state.answers)};
  selected=[...state.ids];
  return studyHandPending;
}
function studyTierName(tier){const i=Number.isInteger(tier)&&tier>=1&&tier<=8?tier:0;return i?viewScalarText('uiC.study.tier.'+STUDY_TIER_KEY[i],STUDY_TIER_CANON[i]):viewScalarText('uiC.study.noColour','No colour')}
function studyQuizNode(){return document.getElementById('study-quiz')}
function studyQuizClose(){const node=studyQuizNode();if(node)node.remove();studyQuizState=null;studyHandPending=null;document.body.classList.remove('study-quiz-open')}
function studyQuizWrongSoFar(state){return state.results.filter(r=>!r.correct).length}
function studyQuizTargetAfter(state){try{const base=Number.isSafeInteger(run?.studyWrong)?run.studyWrong:0,wrong=base+studyQuizWrongSoFar(state);return fmt(E.blindInfo(Object.assign({},run,{studyWrong:wrong})).target)}catch(_){return null}}
function studyQuizSubmit(text){
  const state=studyQuizState;if(!state||state.feedback)return;
  const value=String(text===undefined||text===null?'':text);
  if(!value.trim()){toast(viewScalarText('uiC.study.writeFirst','Type an answer first.'));return;}
  const item=state.items[state.index];
  let feedback=null;
  try{feedback=E.studyCheck(run,item.id,value)}catch(error){toast(String(error&&error.message||error));return;}
  state.text=value;state.answers[item.id]=value;state.results.push(feedback);state.feedback=feedback;
  if(state.index===state.items.length-1)studyArmHand();
  studyQuizPaint();
}
function studyQuizAnswerHTML(item,feedback){
  if(!item.question.written)return `<div class="study-quiz-options">${item.question.o.map((_,choice)=>studyQuizOptionHTML(item,choice,feedback)).join('')}</div>`;
  const value=studyQuizState&&typeof studyQuizState.text==='string'?studyQuizState.text:'',locked=!!feedback;
  return `<div class="study-quiz-write"><input class="study-quiz-field" type="text" enterkeyhint="done" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="${esc(viewScalarText('uiC.study.writePlaceholder','Type your answer'))}" value="${esc(value)}"${locked?' disabled readonly':''}><button type="button" class="btn primary" data-study-check${locked?' disabled':''}>${esc(viewScalarText('uiC.study.check','Check'))}</button></div>`;
}
function studyQuizStart(){
  if(!run||run.deckId!=='study'||page!=='game'||run.phase!=='play')return false;
  let items=null;const ids=nativeIds();
  try{items=E.studyQuiz(run,ids)}catch(_){return false}
  if(!Array.isArray(items)||!items.length)return false;
  studyQuizState={ids,items,index:0,answers:{},results:[],feedback:null,text:''};
  studyQuizPaint();
  return true;
}
function studyQuizFaceHTML(item,tier){
  const rank=item.stone?'':(ranks[item.rank]??item.rank),suit=item.stone?'◆':(suits[item.suit]||''),red=!item.stone&&(item.suit==='H'||item.suit==='D');
  return `<span class="study-quiz-face${red?' red':''}${tier?' study-tier-'+tier:''}" aria-hidden="true"><span class="study-quiz-rank">${esc(String(rank))}</span><span class="study-quiz-suit">${esc(String(suit))}</span></span>`;
}
function studyQuizOptionHTML(item,choice,feedback){
  const chosen=!!feedback&&feedback.choice===choice,right=!!feedback&&feedback.correct&&chosen;
  const cls=['study-quiz-option',chosen?(right?'is-right':'is-wrong'):''].filter(Boolean).join(' ');
  return `<button type="button" class="${cls}" data-study-choice="${choice}" ${feedback?'disabled':''}><span class="study-quiz-letter" aria-hidden="true">${'ABCD'[choice]}</span><span class="study-quiz-answer">${esc(item.question.o[choice])}</span></button>`;
}
function studyQuizFeedbackHTML(state,item){
  const feedback=state.feedback;
  if(!feedback)return '';
  if(feedback.correct){
    const lines=[viewScalarText('uiC.study.xp','+{xp} XP',{xp:fmt(feedback.xp)}),viewScalarText('uiC.study.chips','+{chips} Chips on this card',{chips:fmt(feedback.chips)}),viewScalarText('uiC.study.colourUp','Colour {colour}',{colour:studyTierName(feedback.tierAfter)})+' · '+viewScalarText('uiC.study.mult','+{mult} Mult while it scores',{mult:fmt(feedback.multAfter)})];
    return `<div class="study-quiz-feedback is-right" role="status"><strong>✓ ${esc(viewScalarText('uiC.study.correct','Correct'))}</strong>${lines.map(line=>`<span>${esc(line)}</span>`).join('')}</div>`;
  }
  const target=studyQuizTargetAfter(state),lines=[viewScalarText('uiC.study.down','It does not score until the next round.')];
  const reveal=studyQuizRevealLine(feedback);if(reveal)lines.push(reveal);
  if(target!==null)lines.push(viewScalarText('uiC.study.target','The Blind target is now {target}.',{target}));
  return `<div class="study-quiz-feedback is-wrong" role="status"><strong>✕ ${esc(viewScalarText('uiC.study.wrong','Wrong'))}</strong>${lines.map(line=>`<span>${esc(line)}</span>`).join('')}</div>`;
}
// A wrong answer always shows the form he should have written (or the right
// option of a tipo test), so the modal teaches instead of only scoring.
function studyQuizRevealLine(feedback){
  const reveal=typeof feedback.reveal==='string'?feedback.reveal.trim():'';
  return reveal?viewScalarText('uiC.study.answer','The answer was: {answer}',{answer:reveal}):'';
}
function studyQuizPaint(){
  const state=studyQuizState;if(!state)return;
  if(!run||run.deckId!=='study'||run.phase!=='play'){studyQuizClose();return;}
  let node=studyQuizNode();
  if(!node){
    node=document.createElement('div');
    node.id='study-quiz';node.className='study-quiz';
    node.setAttribute('role','dialog');node.setAttribute('aria-modal','true');node.setAttribute('aria-labelledby','study-quiz-title');
    node.addEventListener('click',studyQuizClick);
    node.addEventListener('keydown',(event)=>{
      if(event.key!=='Enter'||!(event.target instanceof HTMLInputElement))return;
      event.preventDefault();studyQuizSubmit(event.target.value);
    });
    document.body.appendChild(node);
    document.body.classList.add('study-quiz-open');
  }
  const item=state.items[state.index],feedback=state.feedback,last=state.index===state.items.length-1;
  const tier=feedback?(feedback.correct?feedback.tierAfter:feedback.tier):item.tier;
  const next=feedback?viewScalarText(last?'uiC.study.resolve':'uiC.study.next',last?'Score the hand':'Next card'):'';
  const title=item.title||viewScalarText('uiC.study.title','Study question'),block=item.block||'';
  node.innerHTML=`<div class="study-quiz-sheet" role="document"><div class="study-quiz-head"><div class="study-quiz-headings"><h2 class="study-quiz-title" id="study-quiz-title">${esc(title)}</h2>${block?`<span class="study-quiz-block">${esc(block)}</span>`:''}</div><button type="button" class="study-quiz-close" data-study-cancel aria-label="${esc(viewScalarText('uiC.study.cancel','Close'))}">✕</button></div><div class="study-quiz-card">${studyQuizFaceHTML(item,tier)}<div class="study-quiz-side"><span class="study-quiz-step">${esc(viewScalarText('uiC.study.step','Question {step} of {total}',{step:fmt(state.index+1),total:fmt(state.items.length)}))}</span><span class="study-quiz-colour${tier?' study-tier-'+tier:''}">${esc(studyTierName(tier))}${tier?' · '+esc(viewScalarText('uiC.study.mult','+{mult} Mult while it scores',{mult:fmt(E.studyTierMult?E.studyTierMult(tier):tier)})):''}</span></div></div><p class="study-quiz-question">${esc(item.question.q)}</p>${studyQuizAnswerHTML(item,feedback)}${studyQuizFeedbackHTML(state,item)}<div class="study-quiz-foot">${feedback?(last?`<button type="button" class="btn primary" data-study-score data-action="play">${esc(next)}</button>`:`<button type="button" class="btn primary" data-study-next>${esc(next)}</button>`):'<span></span>'}<button type="button" class="btn ghost" data-study-cancel>${esc(viewScalarText('uiC.study.cancel','Close'))}</button></div></div>`;
}
function studyQuizClick(event){
  const state=studyQuizState;if(!state)return;
  const target=event.target instanceof Element?event.target:null;
  const el=target&&target.closest('[data-study-choice],[data-study-check],[data-study-next],[data-study-cancel]');
  if(!el)return;
  event.preventDefault();
  if(el.hasAttribute('data-study-cancel')){studyHandPending=null;selected=[];studyQuizClose();return;}
  if(el.hasAttribute('data-study-next')){studyQuizAdvance();return;}
  if(state.feedback)return;
  if(el.hasAttribute('data-study-check')){
    const node=studyQuizNode(),field=node?node.querySelector('.study-quiz-field'):null;
    studyQuizSubmit(field&&typeof field.value==='string'?field.value:state.text);return;
  }
  const choice=Number(el.dataset.studyChoice),item=state.items[state.index];
  if(!Number.isInteger(choice)||choice<0||choice>=item.question.o.length)return;
  let feedback=null;
  try{feedback=E.studyCheck(run,item.id,choice)}catch(error){toast(String(error&&error.message||error));return;}
  state.answers[item.id]=choice;state.results.push(feedback);state.feedback=feedback;
  if(state.index===state.items.length-1)studyArmHand();
  studyQuizPaint();
}
function studyQuizAdvance(){
  const state=studyQuizState;if(!state||!state.feedback)return;
  if(state.index>=state.items.length-1){studyQuizFinish();return;}
  state.feedback=null;state.index++;
  studyQuizPaint();
}
function studyQuizFinish(){
  /* The answers are in. The hand itself is played by the button that carries
     data-action="play", inside the app's own owned PLAY transaction. */
  const state=studyQuizState;if(!state)return;
  studyQuizClose();
}
function playHand(ids,answers){
  return act(()=>{const cards=run.hand.filter(c=>selected.includes(String(c.id)));const evaluation=cards.length===5?E.evaluate(cards):null;E.play(run,ids||nativeIds(),{actualLevel:playerLevel(),now:coreActionNow()},{emeraldLevel:ER.progress(profile,playerLevel()).level,batteryPercent:deviceBattery.percent()},adderHidden(),answers);collectMaterials();if(evaluation?.key==='straight_flush'&&new Set(cards.map(c=>c.rank)).size===5&&cards.every(c=>c.rank>=10))run._uiRoyal=true;if(evaluation?.key==='flush'&&cards.every(c=>c.enhancement==='wild'))run._uiFlushed=true;selected=[]},'play');
}

 function canAfford(price){return Number.isFinite(price)&&price>=0&&(E.kartLive(run)?run.kart.coins>=Kart.shopCoins(Math.round(price*100)):run.money-price>=-E.creditLimit(run))}
 function kartOrdinal(n){return n+([11,12,13].includes(n%100)?'th':({1:'st',2:'nd',3:'rd'}[n%10]||'th'));}
 function kartPlaceTier(place){return ({1:'gold',2:'silver',3:'bronze'})[place]||'orange';}
 function kartCoinText(n){return fmt(n)+' race coin'+(n===1?'':'s');}
 function kartClockText(ms){return (ms/1000).toFixed(3)+' s';}
 function kartLuckText(place){const n=Kart.luckNumerator(place),d=Kart.LUCK_DEN;return n%d===0?'×'+n/d:'×'+(n/d).toFixed(8).replace(/0+$/,'');}
 const kartPlaceTradeoff='Better places give more final scoring Mult. Lower places give better odds on favourable rolls; harmful odds are unchanged.';
 function kartRaceInfo(place){return '<p data-i18n-skip>'+esc(kartPlaceTradeoff)+'</p><p data-i18n-skip>At '+kartOrdinal(place)+': <strong>×'+Kart.mult(place).toFixed(2)+' FINAL Mult</strong> · <strong title="'+Kart.luckNumerator(place)+'/'+Kart.LUCK_DEN+'">'+kartLuckText(place)+' favourable luck</strong>.</p>';}
 function kartRaceControls(){return E.kartLive(run)?`<aside class="kart-race-tools" data-i18n-skip aria-label="Race controls"><span class="kart-stopwatch" aria-label="Race stopwatch"><span>Time</span> <b data-kart-clock>${kartClockText(run.kart.activeMs)}</b></span>${btn('Place bonuses','kart-place-info','ghost small',false,'title="'+esc(kartPlaceTradeoff)+'"')}${btn('Passive Money','kart-passive-info','ghost small')}</aside>`:'';}
 const INTEREST_CAP_KEY='uiC.text.interestMax',INTEREST_CAP_COPY='Interest is at its maximum.';
function interestCapNow(){try{return !!(E&&run&&E.interestAtCap(run))}catch(e){return false}}
function moneySignHTML(cap){const key=INTEREST_CAP_KEY,copy=esc(INTEREST_CAP_COPY);return cap?`<span class="money-sign interest-max" data-interest-max="1" title="${copy}" aria-label="${copy}" data-i18n-title="${key}" data-i18n-aria-label="${key}">$</span>`:'<span class="money-sign">$</span>';}
function compoundMeterHTML(){if(!run)return '';const active=Array.isArray(run.jokers)&&run.jokers.some(j=>j&&j.id==='compound_interest');if(!active)return '';const st=run.bankrollInterest||{bumps:0,streak:0},mult=(Math.pow(1.1,st.bumps||0)).toFixed(2);return `<small class="compound-meter" data-compound-meter data-bumps="${esc(st.bumps||0)}" data-streak="${esc(st.streak||0)}">${esc(viewText('uiC.compound.meter','Interest cap ×'+mult+' · streak '+(st.streak||0)+'/5 · bumps '+(st.bumps||0),{mult,streak:st.streak||0,bumps:st.bumps||0}))}</small>`}
function bankrollResource(){return E.kartLive(run)?`<div data-move-panel="bank" class="resource kart-purse"${viewSurface('bank')} data-i18n-skip><div class="tiny-label">Race coins</div><strong data-kart-coins data-purse-full="${run.kart.coins===Kart.CAP}">${Kart.countText(run.kart.coins)}</strong></div>`:`<div data-move-panel="bank" data-bankroll-bank class="resource cash"${viewSurface('bank')}><div class="tiny-label">Bank</div><strong class="money-amount" data-bankroll-counter>${moneySignHTML(interestCapNow())}${fmtBank(run.money)}</strong>${compoundMeterHTML()}</div>`;}
function safeBlind(s=run){try{return E.blindInfo(s)}catch(e){return {name:'Blind',description:'',target:s.target||0,reward:0}}}
function rushLabel(key='rush.boss',n=Math.min(5,run.runMode.cleared+1)){const params={n};return `<span data-i18n="${key}" data-i18n-params="${esc(JSON.stringify(params))}">${esc(i18n?.t(key,params)||('Boss '+n+' / 5'))}</span>`}
function renderRedeemedVouchers(){
 if(playerLevel()<20||!run)return '';const ids=Object.keys(run.vouchers||{}).filter(id=>run.vouchers[id]===true),items=ids.map(id=>{const v=E.vouchers.find(item=>item.id===id);return '<li data-redeemed-voucher="'+esc(id)+'"><strong>'+esc(v?.name||id)+'</strong><span>'+ (v?moneyEffectTextHTML(descriptionText(v.description,v)):'Saved voucher · effect definition unavailable')+'</span></li>';}).join('');
 return '<section class="redeemed-vouchers"'+viewSurface('redeemedVouchers')+' aria-labelledby="redeemed-vouchers-title" data-voucher-count="'+ids.length+'"><h3 id="redeemed-vouchers-title">Redeemed vouchers <span>'+ids.length+'</span></h3><p>Current RUN only</p>'+(items?'<ul>'+items+'</ul>':'<p class="redeemed-vouchers-empty">None redeemed this run.</p>')+'</section>';
}
function roundScoreInPlay(){return !!run&&['play','cashout','won','lost','boss-rush-won'].includes(run.phase);}
function paintRoundScore(){
 const score=$('.score-total');if(!score)return;
 const masked=!viewAllowed('roundScore');if(masked===score.hasAttribute('data-round-score-masked'))return;
 if(masked)score.setAttribute('data-round-score-masked','');else score.removeAttribute('data-round-score-masked');
 score.textContent=masked?'???':fmt(roundScoreInPlay()?run.score:0);
}
 function momentumMeter(){
  const m=run.phase==='won'||tutorialActive()?null:E.momentumStatus(run);if(!m)return '';
  const surge=m.nextHand||m.rerolls>0;
  return `<div class="momentum-meter" data-momentum-meter${surge?' data-momentum-surge':''} data-i18n-skip><div class="momentum-readout"><span>Momentum</span><strong>${m.value} / 100</strong></div><progress max="100" value="${m.value}" aria-label="Momentum"></progress><div class="momentum-surge-label">${surge?'MOMENTUM SURGE':'Charge by playing'}</div><div class="momentum-details" title="${m.rerolls} free Shop rerolls banked">${m.nextHand?'+1 held next':'—'} · Shop: ${m.rerolls>99?'99+':m.rerolls}</div></div>`;
 }
 function sidebar(){const b=safeBlind(),inShop=['shop','pack'].includes(run.phase),inRound=roundScoreInPlay(),target=(inRound?run.target:b.target)||b.target||0,displayScore=inRound?run.score:0,showScore=viewAllowed('roundScore');
 const card=(inShop?`<div class="blind-symbol" aria-hidden="true">♠</div><h2 class="shop-sidebar-title">${run.phase==='pack'&&(run.pack?.source==='tag'||run.pack?.source==='booster')?(run.pack?.source==='booster'?'FREE BOOSTER':'FREE PACK'):'SHOP'}</h2><p class="shop-sidebar-subtitle">${run.phase==='pack'&&(run.pack?.source==='tag'||run.pack?.source==='booster')?(run.pack?.source==='booster'?'After every Blind · no purchase needed':'Tag reward · no purchase needed'):'Improve your run!!!'}</p>${window.BOFunpackOdds?.html?.(run)||''}`:`<div class="tiny-label">${run.blindIndex===2?'BOSS BLIND':run.blindIndex===1?'BIG BLIND':'SMALL BLIND'} · ${esc((run.stake||'white').toUpperCase())}</div><div class="blind-symbol">${run.blindIndex===2?'✦':run.blindIndex===1?'◆':'♣'}</div><h2>${viewNameHTML(b.name)}</h2><p class="effect-description">${descriptionHTML(b.description||'Reach the target to advance.',run.blindIndex===2?run.bossId:'')}</p><div class="tiny-label">Score at least</div><div class="target">${fmt(target)}</div><div class="tiny-label" style="margin-top:12px">Round score</div><div class="score-total"${showScore?'':' data-round-score-masked'}>${showScore?fmt(displayScore):'???'}</div><div class="progress"><span style="width:${Math.min(100,100*(displayScore||0)/(target||1))}%"></span></div>`)+momentumMeter();
 return `<aside class="sidebar"><section data-move-panel="blind" class="panel blind-panel ${inShop?'shop-summary':''}"${inShop?'':' data-blind-kind="'+(['small','big','boss'][run.blindIndex]||'small')+'"'}>${card}</section><div class="resource-grid"><div data-move-panel="hands" class="resource"${viewSurface('hands')}><div class="tiny-label">Hands</div><strong style="color:var(--blue)">${fmt(run.hands??4)}</strong></div><div data-move-panel="discards" class="resource"${viewSurface('discards')}><div class="tiny-label">Discards</div><strong style="color:var(--red)">${fmt(run.discards??3)}</strong></div>${bankrollResource()}<div data-move-panel="materials" class="resource materials" title="Gems, Stones and Clusters"><div class="tiny-label">Materials</div><strong data-materials-counter>${materialsCounterHTML()}</strong></div>${stageBCurrencyHTML()}</div>${renderRedeemedVouchers()}<div data-move-panel="round" class="round-meta"><span${viewSurface('antes')}>${E.isBossRush(run)?rushLabel():E.kartLive(run)?'LAP <b>'+fmt(run.ante)+' / '+fmt(run.kart.winAnte)+'</b>':'ANTE <b>'+fmt(run.ante)+' / 8</b>'}</span><span${viewSurface('rounds')}>ROUND <b>${fmt(run.round)}</b></span><span data-stake-xp-factor>${esc(stakeXpLabel(stakeList().find(s=>s.id===run.stake),run.deckId,run.difficulty||difficultyMode()))}</span><span data-difficulty-badge data-difficulty="${esc(run.difficulty||difficultyMode())}">${esc(difficultyName(run.difficulty||difficultyMode()))}</span></div></aside>`}
function fusionRecipeRows(){const rows=[];for(const r of E.fusions||[]){const a=run.jokers.find(j=>j.id===r.a),b=run.jokers.find(j=>j.id===r.b);if(a&&b&&String(a.uid)!==String(b.uid))rows.push({r,a,b});}return rows}
function fusionGems(){return materialsOwner()?.safeRead?.().state?.gems??0}
function fusionModalHTML(){const rows=fusionRecipeRows(),cost=E.fusionCost(run),gems=fusionGems(),critical=run.deckId==='critical',blocked=critical||gems<cost;const note=critical?viewText('uiC.fusion.critical','Critical Deck cannot fuse Jokers.'):viewText('uiC.fusion.note','Fuse two owned Jokers into a stronger fused Joker. The fused Joker starts at Level 1 and can grow. Cost: {cost} Gems.',{cost});const costLabel=viewText('uiC.fusion.cost','{cost} Gems',{cost});return `<p class="inline-note">${esc(note)}</p><p class="build-note" data-fusion-gems="${gems}">${esc(viewText('uiC.fusion.balance','Gems: {gems}',{gems}))}${blocked&&!critical?' · '+esc(viewText('uiC.fusion.need','Need {cost} Gems.',{cost})):''}</p>${rows.length?`<div class="fusion-list">${rows.map(x=>`<button class="btn primary fusion-row" data-action="confirm-fusion" data-a="${esc(x.a.uid)}" data-b="${esc(x.b.uid)}" ${blocked?'disabled':''}><span>${esc(viewName(jokerDef(x.a).name))} + ${esc(viewName(jokerDef(x.b).name))}</span><b>→ ${esc(viewName(jokerDef({id:x.r.to}).name))} · ${esc(costLabel)}</b></button>`).join('')}</div>`:'<p>'+esc(viewText('uiC.fusion.none','No owned Joker pair matches a fusion recipe yet.'))+'</p>'}<details class="fusion-recipes"><summary>${esc(viewText('uiC.fusion.all','All fusion recipes'))}</summary><ul>${(E.fusions||[]).map(r=>`<li>${esc(viewName(jokerDef({id:r.a}).name))} + ${esc(viewName(jokerDef({id:r.b}).name))} → ${esc(viewName(jokerDef({id:r.to}).name))}</li>`).join('')}</ul></details>`}
function openFusion(){modal(viewCopy('uiC.fusion.title','Joker Fusion'),fusionModalHTML())}
function jokerTray(){noteKartPixelate();const slots=run.jokerSlots||5;return `<section data-move-panel="jokers" class="tray-wrap"><div class="tray-head"><span>Your Jokers</span><span>${fmt(run.jokers.length)} / ${fmt(slots)} · tap to inspect & move</span></div><div class="tray${run.jokers.some(j=>j.id==='mothim')?' has-mothim':''}">${run.jokers.map((j,i)=>jokerHTML(j,i)).join('')}${Array.from({length:Math.max(0,slots-run.jokers.length)},()=>'<div class="empty-slot" aria-hidden="true">+</div>').join('')}</div>${run.jokerReserve?.length?btn('Saved Jokers · '+fmt(run.jokerReserve.length),'view-reserve','ghost small'):''}${run.deckId==='critical'?'':btn(viewCopy('uiC.fusion.tray','Fuse Jokers · {cost} Gems',{cost:E.fusionCost(run)}),'open-fusion','ghost small',run.jokers.length<2)}</section>`}
/* Use every planet card in the tray, one at a time, through the same action a
 * tap uses: same act() gate, same validation, same write, same level-up burst.
 * Nothing here writes run state by hand. A card that will not be used is
 * reported and the rest carry on; a second tap while the batch runs is ignored,
 * so the queue can never be doubled. */
let planetBatch=null;
function planetCards(){return run.consumables.map((c,i)=>({card:c,index:i})).filter(x=>x.card&&String(x.card.type||'')==='planet');}
function useAllPlanets(){
  if(planetBatch)return;
  const ready=planetCards();
  if(!ready.length)return;
  planetBatch={total:ready.length,used:0,failed:[],skip:Object.create(null),tries:Object.create(null),waitUntil:0};
  render();
  setTimeout(planetStep,140);
}
function planetStep(){
  const batch=planetBatch;if(!batch)return;
  if(Date.now()<batch.waitUntil){setTimeout(planetStep,120);return;}
  const next=planetCards().filter(x=>!batch.skip[String(x.card.id||x.index)])[0];
  if(!next){planetDone();return;}
  const key=String(next.card.id||next.index),name=viewName(next.card.name),before=run.consumables.length;
  try{
    /* The very handler a tap runs, with the index a tap would carry. */
    const handler=handlers['use-consumable'];
    if(typeof handler!=='function')throw Error('The consumable action is unavailable.');
    handler({dataset:{index:String(next.index)}});
  }catch(error){batch.reason=String(error&&error.message||error);}
  if(run.consumables.length<before){batch.used++;batch.waitUntil=Date.now()+680;setTimeout(planetStep,120);return;}
  /* Not consumed: a guard may be busy (a burst, a lock), so the same card gets a
     few more tries before it is called unusable and the queue moves on. */
  batch.tries[key]=(batch.tries[key]||0)+1;
  if(batch.tries[key]<8){setTimeout(planetStep,170);return;}
  batch.skip[key]=true;
  batch.failed.push(name);
  setTimeout(planetStep,80);
}
function planetDone(){
  const batch=planetBatch;planetBatch=null;render();
  if(batch&&batch.failed.length)toast(viewScalarText('uiC.consumables.useAllFailed','Could not use {name}.',{name:batch.failed[0]}));
}
function consumables(){const slots=Math.max(0,Number(run.consumableSlots??2)||0),held=run.consumables.length,free=Math.max(0,slots-held);const holes=Array.from({length:free},(_,i)=>`<span class="consumable consumable-empty" data-empty-consumable="${i+1}" aria-hidden="true">${i===0&&!held?'✦':'☽'}</span>`).join('');
 const planets=planetCards().length;return `<div data-move-panel="consumables"><div class="tray-head"><span>Consumables</span><span>${held} / ${slots}</span></div><div class="consumable-bar">${run.consumables.map((c,i)=>`<button class="consumable ${esc(c.type||'planet')}${c.edition?' edition-'+esc(c.edition):''}" data-consumable="${i}" title="${esc(descriptionText(c.description,c))}" aria-label="Inspect ${esc(viewName(c.name))}: ${esc(descriptionText(c.description,c))}">${viewNameHTML(c.name)}<small>Tap to inspect / use</small></button>`).join('')}${holes}</div><div class="consumable-quick">${btn(viewCopy('uiC.consumables.useAll','Use All Planet Cards!!!'),'use-all-planets','primary small',!planets||!!planetBatch,'data-quick="planets"')}</div></div>`}
// Orbital Tag names the hand it will level. The engine hands the preview over
// with the same call that resolves it, so the text can never disagree with the
// level that happens.
function orbitalTagLine(tag){const t=tag&&tag.target;if(!t||!run)return null;const before=Math.max(1,Number(run.levels?.[t.hand])||1);return {line:'Levels up '+t.name+' +'+t.levels+' Lvls',before,after:before+Number(t.levels||0)};}
function tagTargetHTML(tag){const info=orbitalTagLine(tag);return info?`<span class="tag-target">${descriptionHTML(info.line,{id:'orbital',name:'Orbital Tag'})}</span><span class="tag-levels" aria-hidden="true">L${info.before} → L${info.after}</span>`:'';}
function tagTargetTitle(tag){const info=orbitalTagLine(tag);return info?' '+descriptionTitleAttribute(info.line,{id:'orbital',name:'Orbital Tag'}):'';}
function tagDefinition(id){return (E.tags||[]).find(tag=>tag.id===id)||{id,name:String(id||'Unknown tag'),description:'Pending reward from this run.'}}
function pendingTags(){return (Array.isArray(run?.tags)?run.tags:[]).map(tag=>typeof tag==='string'?tag:tag?.id).filter(id=>typeof id==='string'&&id)}
function doubleTagCount(){return Number.isSafeInteger(run?.doubleTags)&&run.doubleTags>0?run.doubleTags:0}
function queuedTagPackCount(){return Array.isArray(run?.tagPackQueue)?run.tagPackQueue.length:0}
function canOpenPendingTagPack(){return !!run&&['select','shop'].includes(run.phase)&&typeof E.openPendingTagPack==='function'&&pendingTags().includes('buffoon')}
function tagTray(){
 const ids=pendingTags(),doubles=doubleTagCount(),groups=new Map();for(const id of ids)groups.set(id,(groups.get(id)||0)+1);
 const tagButton=(id,count,future=false)=>{const d=tagDefinition(id);return `<button class="owned-tag${future?' is-double':''}" data-action="inspect-tag" data-tag-id="${esc(id)}" data-tag-kind="${future?'double':'pending'}" data-tag-count="${count}" ${descriptionTitleAttribute(d.description,d,true)} aria-label="Inspect ${esc(viewName(d.name))}: ${count}${future?' future '+(count===1?'copy':'copies'):' pending'}"><span class="owned-tag-icon" aria-hidden="true">${esc(d.icon||'◇')}</span><span>${viewNameHTML(d.name)}</span><b class="owned-tag-count">×${count}</b></button>`};
 return `<section data-move-panel="tags" class="owned-tags"${viewSurface('ownedTags')} aria-label="Owned tags"><div class="owned-tags-heading"><h3>Owned tags</h3><small><span data-pending-tag-count="${ids.length}">${ids.length} pending</span> · <span data-double-tag-count="${doubles}">${doubles} future Double ${doubles===1?'Tag':'Tags'}</span></small></div><div class="owned-tags-list">${[...groups].map(([id,count])=>tagButton(id,count)).join('')}${doubles?tagButton('double',doubles,true):''}${!ids.length&&!doubles?'<p class="owned-tags-empty">No pending tags.</p>':''}</div>${ids.includes('buffoon')?btn('Open owed Mega Buffoon · free','open-tag-pack','ghost small owned-tag-redeem',!canOpenPendingTagPack())+(!canOpenPendingTagPack()?'<small class="owned-tag-wait">This saved reward can be opened between blinds or in the shop.</small>':''):''}</section>`;
}
/* ---- item 8 · the moment a poker hand levels up -------------------------
 * One CustomEvent from the engine (bo:hand-level-up) is the only trigger, so
 * the UI never re-derives it. The paint that follows the event runs first; the
 * moment starts on the next frame against the fresh nodes, merges several
 * level-ups in the same tick into one, and leaves nothing running afterwards.
 */
var LEVEL_ANIM_BASE_MS=2150,LEVEL_ANIM_REDUCED_MS=260,LEVEL_ANIM_CAP_MS=3600;
/* The moment is a sequence, not one flash: every beat is offset so the eye reads
   punch, then rings, then the number, then the sparks, then the tail. */
var LEVEL_BEAT_RING=180,LEVEL_BEAT_ROLL=340,LEVEL_BEAT_SPARK=560,LEVEL_BEAT_GLOW=1250;
function levelAnimMs(level,tier){
  var l=Number(level)||1;
  if(l>100)return Math.min(LEVEL_ANIM_CAP_MS,3400+Math.min(200,(l-100)*10));
  if(tier<=0)return LEVEL_ANIM_BASE_MS;
  return 2800+(Math.min(tier,5)-1)*50;
}
function levelAnimReduced(){try{return window.matchMedia('(prefers-reduced-motion: reduce)').matches===true;}catch(_){return false;}}
/* Motion off means off: the player's own switch, the effects view option and the
   system preference all land on the same instant path (no classes, no nodes). */
function levelAnimOff(){
  try{if(typeof motionPreference==='function'&&!motionPreference())return true;}catch(_){}
  try{if(typeof prefs!=='undefined'&&prefs&&prefs.motion===false)return true;}catch(_){}
  try{if(typeof viewAllowed==='function'&&!viewAllowed('effects'))return true;}catch(_){}
  return levelAnimReduced();
}
/* The same milestones the sound ladder uses. Past 100 it keeps climbing, one
   step every twenty levels, so the moment never stops growing. */
function levelAnimTier(level){
  var l=Number(level)||1;
  if(l>=100)return 5+Math.min(6,Math.floor((l-100)/20));
  return l>=90?4:l>=70?3:l>=50?2:l>=30?1:0;
}
function levelAnimHue(hand){
  var h=0,key=String(hand||'');for(var i=0;i<key.length;i++)h=(h*31+key.charCodeAt(i))%360;
  return h;
}
/* No rank name is printed here at all: the milestone number up to 99 and a short
   hash past it, so nothing above Radiant can ever appear in the burst. */
function levelAnimLabel(level,tier){
  var l=Number(level)||1;
  if(tier<=0)return '';
  if(l<100)return 'Milestone '+l;
  var h=2166136261;for(var i=0;i<String(l).length;i++){h^=String(l).charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
  return 'Tier #'+('000000'+(h%16777216).toString(16)).slice(-6).toUpperCase();
}
function levelAnimTargets(hand){var out=[];try{for(var node of document.querySelectorAll('.poker-hand-level')){var holder=node.closest('[data-hand-key]');if(holder&&holder.getAttribute('data-hand-key')===hand)out.push(node);}}catch(_){return [];}return out;}
/* The number counts up slowly and lands with a small overshoot, so the eye
   follows it instead of catching a snap. One overlay, one frame loop, cancelled
   by its own finish(). */
function levelRollText(node,from,to,ms,delay){
  var overlay=document.createElement('span');
  overlay.className='bo-level-roll';overlay.setAttribute('aria-hidden','true');
  overlay.style.animationDelay=(delay||0)+'ms';
  node.classList.add('is-rolling');node.appendChild(overlay);
  var started=null,frame=0,finished=false,waited=0;
  var finish=function(){if(finished)return;finished=true;if(frame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(frame);frame=0;node.classList.remove('is-rolling');if(overlay.parentNode)overlay.parentNode.removeChild(overlay);};
  var ease=function(t){var c=1.70158,c3=c+1;return 1+c3*Math.pow(t-1,3)+c*Math.pow(t-1,2);};
  var step=function(now){
    if(started===null)started=now;
    waited=now-started;
    if(waited<(delay||0)){frame=requestAnimationFrame(step);return;}
    var t=Math.min(1,(waited-(delay||0))/ms);
    var value=Math.round(from+(to-from)*ease(t));
    if(value>to&&t<1)value=to+1;
    overlay.textContent='L'+value;
    if(t<1)frame=typeof requestAnimationFrame==='function'?requestAnimationFrame(step):0;else finish();
  };
  overlay.textContent='L'+from;
  if(typeof requestAnimationFrame==='function')frame=requestAnimationFrame(step);else finish();
  return finish;
}
function spawnLevelSparks(node,count,spread,beat){
  var sparks=[],n=Number.isFinite(count)&&count>0?count:6,radius=13+Math.max(0,Number(spread)||0);
  for(var i=0;i<n;i++){var angle=(Math.PI*2*i)/n-Math.PI/2,spark=document.createElement('i');
    spark.className='bo-level-spark';spark.setAttribute('aria-hidden','true');
    spark.style.setProperty('--dx',(Math.cos(angle)*radius).toFixed(1)+'px');
    spark.style.setProperty('--dy',(Math.sin(angle)*radius).toFixed(1)+'px');
    spark.style.setProperty('--delay',((beat||0)+Math.min(160,i*7))+'ms');
    node.appendChild(spark);sparks.push(spark);}
  return sparks;
}
/* The chips and mult under the hand count up too, with the same overshoot, and
   flash green: that is the beat he pointed at. The original markup is restored
   when the count lands, so nothing about the panel changes afterwards. */
function levelChipRoll(el,from,to,suffix,ms,delay){
  if(!el)return null;
  var original=el.innerHTML,started=null,frame=0,finished=false;
  var finish=function(){if(finished)return;finished=true;if(frame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(frame);frame=0;el.innerHTML=original;};
  var ease=function(t){var c=1.70158,c3=c+1;return 1+c3*Math.pow(t-1,3)+c*Math.pow(t-1,2);};
  var step=function(now){
    if(started===null)started=now;
    var waited=now-started;
    if(waited<(delay||0)){frame=requestAnimationFrame(step);return;}
    var t=Math.min(1,(waited-(delay||0))/ms);
    var value=Math.round(from+(to-from)*ease(t));
    if(value>to&&t<1)value=to+1;
    el.textContent=value+suffix;
    if(t<1)frame=typeof requestAnimationFrame==='function'?requestAnimationFrame(step):0;else finish();
  };
  if(typeof requestAnimationFrame==='function')frame=requestAnimationFrame(step);else finish();
  return finish;
}
var levelAnimActive=null;
/* A second level-up mid-animation restarts the moment instead of stacking a
   second overlay on top of the first. */
function levelAnimStop(){
  var active=levelAnimActive;levelAnimActive=null;
  if(!active)return;
  try{active();}catch(_){}
}
function runLevelAnim(pending){
  var nodes=levelAnimTargets(pending.hand);
  if(!nodes.length)return;
  var off=levelAnimOff(),tier=levelAnimTier(pending.level);
  var hue=(levelAnimHue(pending.hand)+(pending.level>100?(pending.level-100)*9:0))%360;
  /* Motion off: nothing is created, nothing is added to the badge. The paint that
     already ran left the right number, so this is an instant update. */
  if(off){levelAnimStop();for(var bare of nodes){bare.classList.remove('is-level-up','is-level-up-strong','is-rolling','is-level-glow');}return;}
  levelAnimStop();
  var reduced=levelAnimReduced();
  var ms=reduced?LEVEL_ANIM_REDUCED_MS:levelAnimMs(pending.level,tier);
  var rings=reduced?0:(tier<=0?2:Math.min(6,2+tier));
  var sparkCount=reduced?0:(tier<=0?20:Math.min(40,28+tier*2));
  var ringMs=Math.max(620,980-Math.max(0,tier-4)*90);
  var rollMs=Math.max(300,Math.round(ms*0.34));
  var popMs=reduced?260:Math.round(Math.min(820,ms*0.34));
  var sparkMs=reduced?260:Math.round(ms*0.46);
  var flashMs=reduced?260:Math.round(ms*0.62);
  var glowMs=reduced?260:Math.round(ms*0.55);
  var cleanups=[],timers=[],rollFns=[];
  for(var node of nodes){
    node.classList.remove('is-level-up','is-level-up-strong','is-level-glow');
    node.style.setProperty('--bo-hue',String(hue));
    node.style.setProperty('--bo-tier',String(Math.min(6,tier)));
    node.style.setProperty('--bo-ring-ms',ringMs+'ms');
    node.style.setProperty('--bo-ms',ms+'ms');
    node.style.setProperty('--bo-pop-ms',popMs+'ms');
    node.style.setProperty('--bo-spark-ms',sparkMs+'ms');
    node.style.setProperty('--bo-flash-ms',flashMs+'ms');
    node.style.setProperty('--bo-glow-ms',glowMs+'ms');
    node.classList.toggle('is-level-up-strong',tier>=1);
    node.classList.add('is-level-up');
    var finishRoll=levelRollText(node,pending.from,pending.level,rollMs,LEVEL_BEAT_ROLL);
    var chipFns=[];
    try{
      var holder=node.closest('[data-hand-key]'),BE=window.BO||window.BOEngine,table=BE&&(BE.hands||BE.HANDS);
      var def=table&&table[pending.hand];
      if(holder&&def){
        var chipsEl=holder.querySelector('.base-hand-chips'),multEl=holder.querySelector('.base-hand-mult');
        var cFrom=def[1]+def[3]*(pending.from-1),cTo=def[1]+def[3]*(pending.level-1);
        var mFrom=def[2]+def[4]*(pending.from-1),mTo=def[2]+def[4]*(pending.level-1);
        if(chipsEl&&Number(chipsEl.getAttribute('data-base-chips'))===cTo){var fc=levelChipRoll(chipsEl,cFrom,cTo,' Chips',rollMs,LEVEL_BEAT_ROLL);if(fc)chipFns.push(fc);}
        if(multEl&&Number(multEl.getAttribute('data-base-mult'))===mTo){var fm=levelChipRoll(multEl,mFrom,mTo,' Mult',rollMs,LEVEL_BEAT_ROLL);if(fm)chipFns.push(fm);}
        if(chipFns.length){var baseEl=holder.querySelector('.poker-hand-base');if(baseEl)baseEl.classList.add('is-chip-up');}
      }
    }catch(_){}
    if(chipFns.length)finishRoll=(function(roll,chips){return function(){if(typeof roll==='function')roll();for(var fn of chips){try{fn();}catch(_){}}};})(finishRoll,chipFns);
    var sparks=spawnLevelSparks(node,sparkCount,reduced?0:Math.max(0,tier)*6,LEVEL_BEAT_SPARK);
    var extra=spawnLevelRings(node,rings,LEVEL_BEAT_RING);
    rollFns.push(finishRoll);
    (function(node,sparks,extra,finishRoll){
      var glowTimer=setTimeout(function(){if(!node.isConnected)return;node.classList.add('is-level-glow');},Math.max(0,ms-LEVEL_BEAT_GLOW));
      timers.push(glowTimer);
      cleanups.push(function(){
        node.classList.remove('is-level-up','is-level-up-strong','is-rolling','is-level-glow');
        try{var h=node.closest('[data-hand-key]');var b2=h&&h.querySelector('.poker-hand-base');if(b2)b2.classList.remove('is-chip-up');}catch(_){}
        node.style.removeProperty('--bo-hue');node.style.removeProperty('--bo-tier');
        node.style.removeProperty('--bo-ring-ms');node.style.removeProperty('--bo-ms');
        node.style.removeProperty('--bo-pop-ms');node.style.removeProperty('--bo-spark-ms');
        node.style.removeProperty('--bo-flash-ms');node.style.removeProperty('--bo-glow-ms');
        if(typeof finishRoll==='function')finishRoll();
        for(var spark of sparks)if(spark.parentNode)spark.parentNode.removeChild(spark);
        for(var ring of extra)if(ring.parentNode)ring.parentNode.removeChild(ring);
      });
    })(node,sparks,extra,finishRoll);
  }
  var done=false;
  var cleanup=function(){
    if(done)return;done=true;
    for(var timer of timers)clearTimeout(timer);
    timers.length=0;
    for(var fn of cleanups){try{fn();}catch(_){}}
    if(levelAnimActive===cleanup)levelAnimActive=null;
  };
  levelAnimActive=cleanup;
  timers.push(setTimeout(cleanup,ms+120));
}
/* Extra rings for the milestones. One node each, transform and opacity only, and
   they are removed with the sparks: no orphan layers stay behind. */
function spawnLevelRings(node,count,beat){
  var rings=[];
  for(var i=0;i<count;i++){var ring=document.createElement('i');
    ring.className='bo-level-ring';ring.setAttribute('aria-hidden','true');
    ring.style.setProperty('--ring-delay',((beat||0)+i*90)+'ms');
    node.appendChild(ring);rings.push(ring);}
  return rings;
}
var levelAnimPending=null,levelAnimFrame=0;
/* The floating burst lives in another closure: these two are the only way in,
   so the trigger and the motion gate stay in one place. */
try{window.BOLevelAnim={queue:function(detail){return queueLevelAnim(detail);},off:levelAnimOff,tier:levelAnimTier,label:levelAnimLabel,hue:levelAnimHue,ms:levelAnimMs,stop:levelAnimStop};}catch(_){}
function queueLevelAnim(detail){
  if(!detail||!detail.hand||!Number.isFinite(Number(detail.level)))return;
  try{if(document.hidden===true)return;}catch(_){return;}
  var levels=Number(detail.levels)||1,level=Number(detail.level);
  if(levelAnimPending&&levelAnimPending.hand===detail.hand)
    levelAnimPending={hand:detail.hand,level:level,from:Math.min(levelAnimPending.from,Math.max(1,level-levels)),levels:levelAnimPending.levels+levels};
  else levelAnimPending={hand:detail.hand,level:level,from:Math.max(1,level-levels),levels:levels};
  if(levelAnimFrame||typeof requestAnimationFrame!=='function')return;
  levelAnimFrame=requestAnimationFrame(function(){levelAnimFrame=0;var pending=levelAnimPending;levelAnimPending=null;if(pending)runLevelAnim(pending);});
}
function inspectTag(id,kind){
 const count=kind==='double'&&id==='double'?doubleTagCount():pendingTags().filter(value=>value===id).length;if(!count)return;
 const d=tagDefinition(id);modal(d.name,`<p class="effect-description">${descriptionHTML(d.description)}</p><p>${count} ${kind==='double'?'future '+(count===1?'copy':'copies')+' · duplicates the next non-Double Tag gained.':'pending '+(count===1?'reward':'rewards')+' in this run.'}</p>${id==='buffoon'&&kind!=='double'?`<div class="sheet-actions">${btn('Open owed Mega Buffoon · free','open-tag-pack','primary',!canOpenPendingTagPack())}${btn('Keep for now','close-modal','ghost')}</div>${!canOpenPendingTagPack()?'<p class="hint">Open between blinds or in the shop. Inspecting never creates a pack.</p>':''}`:''}`,window.BOI18nAuthored?.parameter(d.name));
}
function tagPackOriginHTML(p){
 if(p.source!=='tag')return '';const id=p.tagId||(p.id==='mega_buffoon'?'buffoon':''),d=tagDefinition(id),queued=queuedTagPackCount();
 return `<div class="pack-tag-origin" data-tag-pack-origin="${esc(id)}">Free ${esc(viewName(d.name))} reward · ${queued} more free ${queued===1?'pack':'packs'} queued<small>${p.returnPhase==='select'?'Returns to the next Blind after your free packs.':'Return to your run after choosing.'} This opened reward is not a pending owned tag.</small></div>`;
}
function tableControls(){
 const main=btn('Run info','run-info','ghost small')+btn('Deck · '+fmt(run.cards.length),'view-deck','ghost small')+btn('Scoring log','score-log','ghost small')+kartRetireButton()+abandonRunButton();
 const shortcuts='<span class="bo-inline-controls" data-streak-entry="button">'+(dailyStreak?.buttonHTML()||'')+'</span>'+ (playerLevel()>=12?btn('Potions','potions-open','ghost small',false,viewSurface('potions')):'')+(playerLevel()>=21&&attentiveFeatureEnabled('market')?btn('Stock Market','market-open','ghost small',false,viewSurface('stockMarket')):'');
 const escape=btn('Back to menu','menu','ghost small');
 if(page!=='game'||playerLevel()<3)return `<div class="table-subnav">${shortcuts}${movingModeButton()}${level10DealButton()}${main}${escape}</div>`;
 return `<nav class="table-subnav clean-controls" aria-label="Table controls"><div class="clean-control-group" role="group" aria-label="Run controls"><div class="bo-inline-controls"${viewSurface('run')}><span class="clean-control-label">Run</span>${main}</div>${escape}</div><div class="clean-control-group" role="group" aria-label="Optional table controls"><div class="bo-inline-controls"${viewSurface('tools')}><span class="clean-control-label">Tools</span>${level10DealButton()}</div>${shortcuts}${movingModeButton()}</div>${petStripHTML(run)}</nav>`;
}
function viewAbandonedRun(){if(!run?.abandoned)return;cancelMotion();closeModal();let facts=[];if(playerLevel()>=31){const snapshot={level:playerLevel(),language:(window.BOI18n?.getLocale?.()||'en-US').split('-')[0],page:'game',run:{abandoned:true,ante:run.ante,score:run.score,target:run.target,hands:run.hands,discards:run.discards,money:run.money}};facts=window.BOEmerald.abandonedFeedback(snapshot)}abandonedReview={run,profile,slot:runSlotStamp(),facts};page='game';render();window.scrollTo(0,0)}
function abandonedReviewHTML(){const r=abandonedReview;if(playerLevel()<31||!run?.abandoned||!r||r.run!==run||r.profile!==profile||r.slot!==runSlotStamp()||!r.facts.length)return '';return `<section class="panel abandoned-run-review" data-abandoned-run-review data-i18n-skip><h2>${esc(companionName())} · run review</h2>${r.facts.map(text=>'<p>'+esc(text)+'</p>').join('')}</section>`}
 function kartTableVisible(){return page==='game'&&!viewPageAway&&!document.hidden&&document.visibilityState==='visible'&&slotChosen&&!saveReadBlocked&&storageOK&&!cloudRestoring&&!slotBusy&&conductAllowed()&&!surveyViewActive();}
 function kartCountdownVisible(){return kartTableVisible()&&E.kartGrid(run)&&writerGuard?.canWrite()===true;}
 // Only measured segments on the current foreground table. No wall timestamp
 // is turned into elapsed time after reload, and paint never mutates the RUN.
 function kartClockMatches(f,r=run){return !!f&&f.owner===writerGuard&&E.kartLive(r)&&r.kart.stage==='racing'&&f.id===r._uiId&&f.goAt===r.kart.goAt&&f.controller===r.kart.controller;}
 function kartClockVisible(){return page==='game'&&!viewPageAway&&!document.hidden&&document.visibilityState==='visible'&&document.hasFocus()&&navigator.onLine&&slotChosen&&storageOK&&!saveReadBlocked&&!slotBusy&&!cloudRestoring&&!conductPaused&&!surveyViewActive();}
 function kartMonotonic(){return Math.floor(performance.now());}
 function kartClockCursor(f,at=kartMonotonic()){return f.sealed+(f.open===null?0:Math.max(0,at-f.open));}
 function paintKartClock(){
  const out=$('[data-kart-clock]');if(!out||!E.kartLive(run))return;
  const f=kartClock,extra=kartClockMatches(f)?kartClockCursor(f)-f.paid:0,text=kartClockText(run.kart.activeMs+extra);
  if(out.textContent!==text)out.textContent=text;
 }
 function freezeKartClock(){
  if(kartClockPaint){cancelAnimationFrame(kartClockPaint);kartClockPaint=0;}
  if(!kartClock||kartClock.open===null)return;
  kartClock.sealed=kartClockCursor(kartClock);kartClock.open=null;
 }
 function observeKartClock(){
  kartClockPaint=0;
  if(!kartClockMatches(kartClock)||!kartClockVisible()){syncKartClock(true);return;}
  paintKartClock();kartClockPaint=requestAnimationFrame(observeKartClock);
 }
 function syncKartClock(away=false){
  if(run?.kart?.stage!=='racing'&&!kartClock)return;
  if(!kartClockMatches(kartClock)){freezeKartClock();kartClock=null;}
  if(!away&&kartClockVisible()&&run?.kart?.stage==='racing'){
   try{if(!kartClock&&writerGuard?.canWrite()===true)kartClock={owner:writerGuard,epoch:nativeRewardEpoch(),id:run._uiId,goAt:run.kart.goAt,controller:run.kart.controller,base:run.kart.activeMs,paid:0,sealed:0,open:null};}
   catch(_){return;}
   if(kartClock){if(kartClock.open===null)kartClock.open=kartMonotonic();if(!kartClockPaint)kartClockPaint=requestAnimationFrame(observeKartClock);}
  }else if(kartClock){freezeKartClock();void checkpointKartClock();}
  paintKartClock();
 }
 function captureKartClock(s,through){
  const f=kartClock;if(!kartClockMatches(f,s))return null;
  if(f.epoch!==nativeRewardEpoch()||s.kart.activeMs!==f.base)throw Error('The saved Kart stopwatch owner or cursor changed.');
  const end=through===undefined?kartClockCursor(f):Math.min(through,f.sealed),ms=end-f.paid;
  return ms>0?Object.freeze({frame:f,start:f.paid,end,ms}):null;
 }
 function publishKartClock(sample){
  if(!sample)return;
  const f=sample.frame;
  if(f!==kartClock||sample.start!==f.paid)throw Error('The original Kart stopwatch cursor was already consumed.');
  f.paid=sample.end;f.base+=sample.ms;
 }
 async function checkpointKartClock(){
  const f=kartClock;
  if(kartClockJob||!kartClockMatches(f)||f.sealed<=f.paid||!nativeRewardHost?.checkpointKart)return;
  const job=kartClockJob={f,through:f.sealed,gate:null,sample:null};
  try{await nativeRewardHost.checkpointKart();}catch(error){if(error.reloadRequired)pauseNativeFeature(error);/* Unconfirmed time is never debited. */}
  finally{if(kartClockJob===job)kartClockJob=null;}
 }
 function kartOriginRaw(){return lastRunWriteRaw??initialRunRaw;}
 function kartSameGrid(frame){return run?._uiId===frame.id&&run.kart?.controller===frame.controller&&kartOriginRaw()===frame.raw;}
 function stopKartCountdown(){
  if(!kartCountdown)return;
  clearTimeout(kartCountdown.timer);kartCountdown.cancelled=true;
  if(!kartCountdown.claimed)kartCountdown=null;
 }
 function assertKartCountdown(frame){
  if(kartCountdown!==frame||frame.cancelled||!kartCountdownVisible()||!kartSameGrid(frame)||frame.owner!==writerGuard||frame.epoch!==nativeRewardEpoch()||performance.now()<frame.deadline)throw Error('The saved Kart grid or its foreground owner changed.');
 }
  const nativeKartCountdownRegistration=Object.freeze({
    claim(){const frame=kartCountdown;if(!frame||frame.claimed)throw Error('The saved Kart grid has no unspent GO.');assertKartCountdown(frame);if(localStorage.getItem(SAVE)!==frame.raw)throw Error('The saved Kart grid changed before GO.');const intent=Object.freeze(nativeRewardOrigin(window));frame.claimed=true;frame.gate=Object.freeze({intent,runRaw:frame.raw});return frame.gate;},
    assertCurrent(gate){const frame=kartCountdown;if(!frame||frame.gate!==gate)throw Error('The original Kart GO was not admitted.');assertKartCountdown(frame);assertNativeRewardIntent(gate.intent);assertKartMoneyStage(frame.kartMoney);},
    gridBoundary(gate,snapshot,c){const frame=kartCountdown;frame.intent=gate.intent;stageKartMoneyBoundary(snapshot,c,frame);applyKartMoneyBoundary(snapshot.run,frame.kartMoney);return frame.kartMoney?.prepared?.at??c.at;},
    sealGrid(gate,r){if(kartCountdown?.gate!==gate)throw Error('The original GO cutoff changed.');sealKartMoneyBoundary(kartCountdown.kartMoney,r);},
    goCommitted(gate,readback){if(kartCountdown?.gate!==gate)throw Error('The confirmed GO cutoff changed.');publishKartMoneyBoundary(kartCountdown.kartMoney,readback);},
   claimClock(){const job=kartClockJob;if(!job||job.gate)throw Error('No unspent foreground Kart stopwatch segment.');const gate=job.gate=Object.freeze({});this.assertClock(gate);return gate;},
   assertClock(gate){const job=kartClockJob,f=job?.f;if(!job||job.gate!==gate||f!==kartClock||!kartClockMatches(f)||f.epoch!==nativeRewardEpoch()||job.through>f.sealed)throw Error('The original closed Kart stopwatch segment changed.');},
   clockSample(gate,s){this.assertClock(gate);const job=kartClockJob;job.sample=captureKartClock(s,job.through);return job.sample?.ms??0;},
   clockCommitted(gate){const job=kartClockJob;if(job?.gate!==gate)throw Error('The original committed stopwatch segment changed.');publishKartClock(job.sample);paintKartClock();}
 });
 function paintKartCountdown(frame){
  const out=$('#kart-countdown');if(!out)return;
  const failure=kartCountdownFailure;
  const value=failure&&kartSameGrid(failure)?failure.message:frame?Math.max(1,Math.ceil((frame.deadline-performance.now())/1000)):'3';
  if(out.textContent!==String(value))out.textContent=String(value);
 }
  async function finishKartCountdown(frame){
   let committed=false,failure;
  try{
   const result=await nativeRewardHost.goKart();
   if(!result.committed)throw Error('GO could not confirm the original saved grid.');
   committed=true;
   if(run?._uiId===frame.id&&E.kartLive(run)&&run.kart.controller===frame.controller)kartGoPresentation={controller:frame.controller,goAt:run.kart.goAt,until:performance.now()+900};
   }catch(error){
    failure=error;
   // Before any write, a background/foreground barrier may begin a new
   // three-count. Never retry a potentially paid or unreadable acceptance.
   if(!frame.cancelled||error.reloadRequired)kartCountdownFailure={...frame,message:'GO not confirmed. Reload safely to check the saved grid.'};
   if(error.reloadRequired)pauseNativeFeature(error);
   }finally{releaseKartMoneyBoundary(frame.kartMoney,failure);if(kartCountdown===frame)kartCountdown=null;}
  if(committed){if(page==='game')render();}
  else syncKartCountdown();
 }
 function stepKartCountdown(frame){
  if(kartCountdown!==frame)return;
  try{if(!kartCountdownVisible()||!kartSameGrid(frame)||frame.owner!==writerGuard||frame.epoch!==nativeRewardEpoch()){stopKartCountdown();return;}}
  catch(_){stopKartCountdown();return;}
  const left=frame.deadline-performance.now();
  if(left<=0){void finishKartCountdown(frame);return;}
  paintKartCountdown(frame);frame.timer=setTimeout(()=>stepKartCountdown(frame),Math.max(1,left-1000*(Math.ceil(left/1000)-1)));
 }
 function syncKartCountdown(away=false){
  if(away||!kartCountdownVisible()){stopKartCountdown();return;}
  if(kartCountdown){paintKartCountdown(kartCountdown);return;}
  if(kartCountdownFailure&&kartSameGrid(kartCountdownFailure)){paintKartCountdown(null);return;}
  if(!nativeRewardHost?.goKart||!Kart){paintKartCountdown(null);return;}
  const raw=kartOriginRaw();if(typeof raw!=='string')return;
  try{const frame=kartCountdown={owner:writerGuard,epoch:nativeRewardEpoch(),raw,id:run._uiId,controller:run.kart.controller,deadline:performance.now()+Kart.COUNTDOWN_MS};stepKartCountdown(frame);}catch(_){stopKartCountdown();}
 }
 function kartGridHTML(){return '<section class="panel kart-grid" data-kart-grid data-i18n-skip aria-labelledby="kart-grid-title"><div class="eyebrow">Lap '+fmt(run.ante)+'</div><h2 id="kart-grid-title">Mario Kart World</h2><p id="kart-countdown" role="status" aria-live="polite">3</p><p>Get ready! Your race begins after GO is saved.</p>'+kartRetireButton()+abandonRunButton()+'</section>';}
 function kartGoHTML(){const p=kartGoPresentation;return p&&E.kartLive(run)&&p.controller===run.kart.controller&&p.goAt===run.kart.goAt&&performance.now()<p.until?'<div class="kart-go" data-kart-go data-i18n-skip role="status">GO!!!</div>':'';}
 let petTimer=null;
function petLocale(){try{return document.documentElement.lang||window.BOApp?.getLocale?.()||'en-US';}catch(_){return 'en-US';}}
function petHandName(id){const Eref=typeof E!=='undefined'?E:null;const fallback=(Eref?.hands?.[id]?.[0])||(typeof handNames!=='undefined'?handNames[id]:'')||id;return viewText('catalog.hands.'+id+'.name',fallback);}
function petHandLevel(run,id){const v=run?.levels?.[id];if(typeof v==='number'&&Number.isFinite(v))return v;if(v&&typeof v==='object'&&Number.isFinite(v.level))return v.level;return 1;}
function petPlural(word){const w=String(word||'');if(/[^aeiou]y$/i.test(w))return w.slice(0,-1)+'ies';if(/(s|sh|ch|x|z)$/i.test(w))return w+'es';return w+'s';}
function petBuildFor(run){
 const P=petPets(),b=profile?.petBuild;if(!P||!b||!run||b.runId!==(run._uiId||''))return null;
 try{return P.validateBuild(b)?b:null;}catch(_){return null;}
}
function petHelperIcon(id){
 if(id==='emerald')return '<svg viewBox="0 0 64 64" role="img" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#143c31" stroke="#69e0a8" stroke-width="3"/><path d="M32 13c9 8 13 15 13 22a13 13 0 0 1-26 0c0-7 4-14 13-22z" fill="#7bf0b9"/><path d="M32 20v29M22 37h20" stroke="#0d2b23" stroke-width="3" stroke-linecap="round"/></svg>';
 return '<svg viewBox="0 0 64 64" role="img" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="#203858" stroke="#8bc8ff" stroke-width="3"/><path d="M16 34 32 17l16 17-8 15H24z" fill="#8bc8ff"/><circle cx="26" cy="35" r="3" fill="#10233b"/><circle cx="38" cy="35" r="3" fill="#10233b"/><path d="M27 43h10" stroke="#10233b" stroke-width="2.6" stroke-linecap="round"/></svg>';
}
function petHelperList(run){
 const P=petPets();if(!P||!run)return [];
 const level=playerLevel(),list=[];
 if(level>=5)list.push({id:'emerald',name:viewText('pet.helper.emerald','Emerald'),tone:'gentle'});
 if(level>=9)list.push({id:'yanma',name:viewText('pet.helper.yanma','Yanma'),tone:'calm'});
 const snap=petRentalSnapshot(Date.now()),pet=snap?.active?P.petByName(snap.active.pet):null;
 if(pet)list.push({id:'rental',name:pet.name,tone:pet.tone||'curious',pet});
 return list;
}
function petStripHTML(run){
 const P=petPets(),helpers=petHelperList(run);if(!P||!helpers.length)return '';
 const items=helpers.map(h=>`<span class="clean-pet" data-pet-strip-item="${esc(h.id)}" data-pet-tone="${esc(h.tone)}" title="${esc(h.name)}"><span class="clean-pet-art" aria-hidden="true">${h.pet?P.artFor(h.pet):petHelperIcon(h.id)}</span><span class="clean-pet-name">${esc(h.name)}</span></span>`).join('');
 return `<div class="clean-control-group clean-pets-group" role="group" aria-label="${esc(viewText('pet.strip.label','Pets'))}" data-pet-strip-count="${helpers.length}"><span class="clean-control-label">${esc(viewText('pet.strip.label','Pets'))}</span><div class="clean-pets-row">${items}</div></div>`;
}
function petBanScreenHTML(){
 const P=petPets();if(!P||!profile)return '';
 const now=Date.now(),c=profile.petConduct||{},until=Number(c.bannedUntil)||0,forever=c.forever===true;
 const remaining=forever?viewText('pet.ban.forever','This ban is permanent.'):viewText('pet.ban.remaining','Time remaining: {remaining}',{remaining:petDurationText(Math.max(0,until-now))});
 return `<section id="pet-ban" class="panel pet-ban-screen" role="alert" aria-live="polite" data-pet-ban="true"><h2>${esc(viewText('pet.ban.title','Game locked'))}</h2><p><strong>${esc(viewText('pet.ban.reason','Swearing after 3 warnings.'))}</strong></p><p data-pet-ban-remaining>${esc(remaining)}</p><p>${esc(viewText('pet.ban.note','The whole game is locked while the ban is active.'))}</p></section>`;
}
function petRefreshBanCountdown(){
 const el=document.querySelector('[data-pet-ban-remaining]');if(!el||!profile||!petPets())return;
 const c=profile.petConduct||{},now=Date.now();
 if(c.forever===true){el.textContent=viewText('pet.ban.forever','This ban is permanent.');return;}
 el.textContent=viewText('pet.ban.remaining','Time remaining: {remaining}',{remaining:petDurationText(Math.max(0,(Number(c.bannedUntil)||0)-now))});
}
function submitPetBuild(){
 if(petBanActive()){toast(viewText('pet.ban.lockedAction','Playing is locked while the ban is active.'));return false;}
 if(!run){return false;}
 const P=petPets();if(!P||!profile)return false;
 const raw=String(petBuildDraft||'').trim();
 if(!raw){toast(viewText('pet.build.empty','Write your build plan first.'));return false;}
 const check=P.checkProfanity(raw);
 if(!check.clean){
  const now=Date.now(),res=P.recordOffense(profile.petConduct,now);
  profile.petConduct=res.conduct;petBuildDraft=raw;
  let message='';
  if(res.banned){
   if(res.conduct.forever){message=viewText('pet.build.profanityForever','You are banned from playing forever. Reason: swearing in a build answer.');}
   else{const stage=res.conduct.banStage,durKey=stage===1?'pet.ban.duration.day':stage===2?'pet.ban.duration.week':'pet.ban.duration.month';const dur=viewText(durKey,stage===1?'1 day':stage===2?'1 week':'1 month');message=viewText('pet.build.profanityBan','You are banned from playing for {duration}. Reason: swearing in a build answer.',{duration:dur});}
   try{closeModal();}catch(_){}
  }else{message=viewText('pet.build.profanityWarn','Warning {warning} of 3: no swearing in build answers.',{warning:res.warning});}
  try{persist();}catch(_){}
  render();toast(message);return false;
 }
 const type=P.classifyBuild(raw),typeName=viewText('pet.build.type.'+type,type);
 profile.petBuild={version:1,runId:String(run._uiId||''),answer:raw.slice(0,240),type,step:0,answeredAt:Date.now()};
 petBuildDraft='';const saved=persist();petPlayQuirk(null,0.45);render();toast(viewText('pet.build.answered','Got it — a {type} build. Here is your path.',{type:typeName}));return saved;
}
function advancePetPath(){
 if(petBanActive()){toast(viewText('pet.ban.lockedAction','Playing is locked while the ban is active.'));return false;}
 if(!run||!profile)return false;
 const P=petPets(),build=petBuildFor(run);if(!P||!build)return false;
 const path=P.pathFor(build.type),next=Math.min(path.length-1,(build.step||0)+1);
 profile.petBuild={...build,step:next};petPlayQuirk(null,0.35);const saved=persist();render();return saved;
}
function petCheckFreeText(el){
 if(!el||!profile||!petPets()||petBanActive())return false;
 try{
  if(!el.matches('input[type=text],input:not([type]),textarea'))return false;
  if(el.matches('[data-no-profanity],input[type=search],input[type=password],input[type=email],input[type=number]'))return false;
  const value=String(el.value||'');if(!value.trim())return false;
  const P=petPets(),check=P.checkProfanity(value);if(check.clean)return false;
  const res=P.recordOffense(profile.petConduct,Date.now());profile.petConduct=res.conduct;
  let message='';
  if(res.banned){
   if(res.conduct.forever){message=viewText('pet.build.profanityForever','You are banned from playing forever. Reason: swearing in a build answer.');}
   else{const stage=res.conduct.banStage,durKey=stage===1?'pet.ban.duration.day':stage===2?'pet.ban.duration.week':'pet.ban.duration.month';const dur=viewText(durKey,stage===1?'1 day':stage===2?'1 week':'1 month');message=viewText('pet.build.profanityBan','You are banned from playing for {duration}. Reason: swearing in a build answer.',{duration:dur});}
   try{closeModal();}catch(_){}
  }else message=viewText('pet.build.profanityWarn','Warning {warning} of 3: no swearing in build answers.',{warning:res.warning});
  try{persist();}catch(_){}
  render();toast(message);return true;
 }catch(_){return false;}
}
function petFlush(hidden){
 if(!profile||!petPets())return;
 try{
  const P=petPets(),now=Date.now(),result=P.tickRental(petClockGet(),now,hidden!==true&&!document.hidden);
  if(petClock&&result.rental!==petClock)petClock=result.rental;
  if(result.changed)petClockWrite();
 }catch(_){}
}
function petTick(){
 if(!profile||!petPets())return;
 const P=petPets(),now=Date.now();
 try{
  petSyncProfile();
  if(petBanActive()){document.body.classList.add('pet-banned');petRefreshBanCountdown();return;}
  if(document.body.classList.contains('pet-banned')){document.body.classList.remove('pet-banned');render();return;}
  const clock=petClockGet();if(!clock)return;
  const dayChanged=clock.daily.dayKey!==P.dayKey(now);
  const result=P.tickRental(clock,now,!document.hidden);
  petClock=result.rental;
  if(result.capReached){
   if(slotBusy||cloudRestoring||animating||nativeFeatureBusy||window.BONativePlayerXP?.current?.()){petClockWrite(true);return;}
   const cost=result.costHundredths;profile.progression=P.chargeRental(profile.progression,cost);
   petMirrorProfile();petClockWrite(true);
   try{if(slotChosen&&storageOK&&!cloudRestoring)persist();}catch(_){}
   petPlayQuirk(null,0.4);render();
   toast(viewText('pet.rent.cap','Daily 8-hour pet limit reached. Paid ${cost} in full. Pet Shop is closed until tomorrow and all pets go back.',{cost:P.formatCost(cost)}));
   return;
  }
  if(result.changed||dayChanged){
   if(Date.now()-petClockWriteAt>=1000){petClockWriteAt=Date.now();petClockWrite();}
   if(page==='home'&&tab==='pet-shop'){if(dayChanged)render();else petRenderShopLive();}
  }
 }catch(_){}
}
function renderGame(){if(E.kartGrid(run))return kartGridHTML();return `<div class="game-grid${playerLevel()>=3?' clean-table':''}"${E.kartLive(run)?' data-kart-track':''}>${sidebar()}<div class="table-column">${kartGoHTML()}${kartRaceControls()}${abandonedReviewHTML()}${foodRunStrip()}${jokerTray()}${stageDDialgaHTML()}${tagTray()}${movingPhaseHTML()}${consumables()}${run.phase==='shop'?(surveys?.shopHTML()||''):''}${tableControls()}</div></div>`}
/* A pack replaces the shop in the same flow, so the page keeps the shop's scroll
 * and the shorter panel is clamped to the top — where the full-width level HUD
 * covers its header (the title and `Skip remaining`) and the fixed rank panel
 * covers the first card. Neither is a pack bug: the panel is parked under fixed
 * chrome. Push it below whatever HUD is actually painted, and only when it is
 * covered, so a scroll the player made is never undone. Measured at 1080x810 and
 * 820x1180 by qa/fp-55-pack-clearance.cjs. */
function settlePackView(){
  if(!run||run.phase!=='pack')return;
  const panel=document.querySelector('#app .pack-stage');
  if(!panel||!panel.getClientRects().length)return;
  let clear=0;
  for(const sel of ['#level-hud','#rank-hud']){
    const el=document.querySelector(sel);
    if(!el||el.hidden===true)continue;
    const s=getComputedStyle(el);
    if(s.display==='none'||s.visibility==='hidden'||s.opacity==='0')continue;
    const r=el.getBoundingClientRect();
    if(r.height>0&&r.bottom>clear&&r.bottom<window.innerHeight)clear=r.bottom;
  }
  const top=panel.getBoundingClientRect().top,want=clear+8;
  if(top>=want-0.5)return;
  window.scrollTo(0,Math.max(0,Math.round(window.scrollY+top-want)));
}
function movingPhaseHTML(){return renderPhase().replace('<section ','<section data-move-panel="phase-'+esc(run.phase==='boss-rush-won'?'won':run.phase)+'" ')}
function renderPhase(){if(run.phase==='select')return renderBlinds();if(run.phase==='play')return renderPlay();if(run.phase==='cashout')return renderCashout();if(run.phase==='shop')return renderShop();if(run.phase==='pack')return renderPack();if(['won','lost','boss-rush-won'].includes(run.phase))return renderEnd();return '<div class="panel">Unknown phase. Return to menu and start a new run.</div>'}
/* Legendary rank (tier 14): one explicit, pre-deal Boss choice per run. The
 * engine owns the receipt; this only offers the decision and reports its state. */
function legendaryBossControl(){
 if(!run)return '';
 let state=null;
 try{state=E.rankBossSkipState(run);}catch(_){return '';}
 if(!state||(!state.available&&!state.armed&&!state.spent))return '';
 if(state.armed)return `<div class="tag-info" data-rank-boss-skip="armed" data-i18n="uiC.ranks.bossSkip.armed">Boss effect off · Legendary</div>`;
 if(state.spent)return `<div class="tag-info" data-rank-boss-skip="spent" data-i18n="uiC.ranks.bossSkip.spent">Legendary choice already used this run</div>`;
 return btn('Play without Boss effect','rank-boss-skip','ghost small');
}
 function bossRerollControl(){
 const v=run.vouchers||{},hasCut=!!v.directors_cut,hasRetcon=!!v.retcon;
 if(!hasCut&&!hasRetcon)return '';
 const cost=E.bossRerollCost(run),used=!!run.bossRerolled&&!hasRetcon,poor=!canAfford(cost),disabled=used||poor;
 const label=viewText('uiC.blinds.rerollBoss','Reroll Boss')+' · $'+fmt(cost);
 const state=used?viewText('uiC.blinds.rerollBossUsed','Already rerolled this Ante'):poor?viewText('uiC.blinds.rerollBossPoor','Not enough money'):viewText('uiC.blinds.rerollBossHint','Change the Boss for this Ante');
 return `<div class="boss-reroll-control" data-boss-reroll><div class="tag-info" data-boss-reroll-state="${used?'used':poor?'poor':'ready'}">${esc(state)}</div>${btn(esc(label),'reroll-boss','ghost small',disabled)}</div>`;
}
function renderBlinds(){const rush=E.isBossRush(run),kart=E.kartLive(run);return `<section class="panel bo-casino-surface"><span class="bo-casino-sheen" aria-hidden="true"></span><div class="section-head"><div><div class="eyebrow">${rush?rushLabel():(kart?'Lap ':'Ante ')+fmt(run.ante)}</div><h2 style="margin-top:8px">Pick your next move.</h2></div><span class="pill">${esc(run.deckId)} deck</span></div><div class="blind-choice-grid">${(rush?[2]:[0,1,2]).map(i=>{const b=safeBlind({...run,blindIndex:i});const cur=i===run.blindIndex;return `<article class="blind-choice ${cur?'current':i<run.blindIndex?'done':''}" data-blind-kind="${['small','big','boss'][i]}"><div class="blind-symbol">${i===2?'✦':i===1?'◆':'♣'}</div><h3>${viewNameHTML(b.name)}</h3><p class="effect-description">${descriptionHTML(b.description||'Reach the target score.',i===2?run.bossId:'')}</p><div class="target">${fmt(b.target)}</div><div class="tiny-label" style="margin-top:8px">Reward ${kart?kartCoinText(2*(b.reward||0)):'$'+(b.reward||0)}</div>${cur?btn('Play blind','start-blind','primary'):btn(i<run.blindIndex?'Passed':'Upcoming','none','',true)}${cur&&i===2?bossRerollControl():''}${cur&&i===2?legendaryBossControl():''}${cur&&i<2?`<div class="tag-info"${tagTargetTitle(b.tag)}>${viewNameHTML(b.tag?.name||'Skip for a tag')}${tagTargetHTML(b.tag)}</div>${btn('Skip → tag','skip-blind','ghost small')}`:''}</article>`}).join('')}</div>${rush?'<p class="hint" data-i18n="rush.note">Five Boss blinds only. Bosses cannot be skipped. Progress advances when you cash out.</p>':"<p class=\"hint\">Skipping trades this blind's payout and shop for its tag. Boss blinds cannot be skipped.</p>"}</section>`}
let handSelectionView=null;
function handSelectionPresentation(level=playerLevel()){
 const count=selected.length,limit=selectionLimit(level),discardLimit=selectionLimit(level,'discard'),unknown=run.hand.some(c=>c.faceDown&&selected.includes(String(c.id)));
 let p={name:unknown?'Unknown hand · face down':'Select a hand',chips:0,mult:0};
 try{if(count&&!unknown)p=E.preview(run,nativeIds(),{actualLevel:level})}catch(_){}
 const name=p.name||'Select a hand',value=!unknown&&p.key?run.levels?.[p.key]:null,handLevel=Number.isInteger(value)&&value>=1?value:null;
 const short=name==='Flush+1'||name==='Straight+1',levelKey=short?'uiC.hand.levelShort':'uiC.hand.level';
 return {name,label:p.colourfulPairs?colourfulHandLabel(p):name,royal:!p.colourfulPairs&&name==='Royal Flush',handLevel,levelKey,levelText:handLevel?(short?'Lvl ':'Level ')+handLevel:' ',
  chips:unknown?'?':fmt(p.chips),mult:unknown?'?':fmt(p.mult),caption:`${count} / ${limit} selected${discardLimit!==limit?' · discard up to '+discardLimit:''} · ${fmt(run.hand.length)} in hand · ${fmt(run.drawPile?.length||0)} to draw`,
  play:'Play hand'+(count?' · '+count:''),discard:'Discard'+(count?' · '+count:''),noPlay:!count||count>limit||run.hands<=0,noDiscard:!count||count>discardLimit||run.discards<=0};
}
function renderPlay(){reconcileHandSelection();const p=handSelectionPresentation(),last=run.lastResult?.name?run.lastResult:null;
 const name=p.royal?royalHandNameHTML(p.name).replace('<span ','<span data-hand-preview-name '):`<span data-hand-preview-name>${esc(p.label)}</span>`;
 const badge=p.handLevel?pokerHandLevelHTML(p.handLevel,p.name):'<span class="poker-hand-level"><span> </span></span>';
 return `<section class="table-surface bo-casino-surface"><span class="bo-casino-sheen" aria-hidden="true"></span><div class="table-title"><div class="eyebrow">Build your hand</div><h2>${name}<span data-hand-preview-badge data-hand-key="${esc(p.key||'')}"${p.handLevel?'':' hidden'}> ${badge}</span></h2><div class="score-pair"><span class="chips-pill">${p.chips}</span><span style="color:var(--muted)">×</span><span class="mult-pill">${p.mult}</span></div><p>Base hand values · cards and Jokers apply when played</p></div><div class="hand-row">${run.hand.map((c,i)=>cardHTML(c,'hand',i)).join('')}</div><div class="hand-footer"><span class="selection-caption">${p.caption}</span><div class="sort-buttons"><button data-action="sort-rank" aria-pressed="${(run.handSortMode||'rank')==='rank'}">Rank</button><button data-action="sort-suit" aria-pressed="${run.handSortMode==='suit'}">Suit</button></div></div><div class="game-actions">${btn(p.play,'play','blue',p.noPlay)}${btn(p.discard,'discard','danger',p.noDiscard)}</div><p class="hint">${effectTextHTML('Tap cards to select · hold any card to inspect · keep ×Mult after +Mult within the same scoring phase.')}</p></section>${last?`<button class="result-strip" data-action="score-log">Last: ${scoredHandNameHTML(last)} ${pokerHandLevelHTML(last.handLevel,last.name)} → <b>${fmt(last.total)}</b> <span style="float:right">Details ↗</span></button>`:''}`}
function bindHandSelectionView(){
 const root=page==='game'&&run?.phase==='play'?$('#app [data-move-panel="phase-play"]'):null;
 handSelectionView=root?{root,run,hand:run.hand,potions:run.potions,clock:potionClockSignature,level:playerLevel(),prefs}:null;
}
function patchHandSelection(card,id){
 const v=handSelectionView;
 if(!v||!card||page!=='game'||run!==v.run||run.phase!=='play'||run.hand!==v.hand||run.potions!==v.potions||potionClockSignature!==v.clock||prefs!==v.prefs||playerLevel()!==v.level||storyEndingActive()||!$('#overlay')?.hidden||movingPanels?.status().editing||!v.root.isConnected||!v.root.contains(card)||card.dataset.context!=='hand'||String(run.hand[Number(card.dataset.index)]?.id)!==id)return false;
 const q=s=>v.root.querySelector(s),name=q('[data-hand-preview-name]'),badge=q('[data-hand-preview-badge]'),level=badge?.firstElementChild,levelText=level?.firstElementChild;
 const chips=q('.chips-pill'),mult=q('.mult-pill'),caption=q('.selection-caption'),play=q('.game-actions [data-action="play"]'),discard=q('.game-actions [data-action="discard"]');
 if(![name,levelText,chips,mult,caption,play,discard].every(node=>node?.childNodes.length===1&&node.firstChild.nodeType===3))return false;
 const p=handSelectionPresentation(v.level);
 const attr=(el,key,value)=>{if(value===null){if(el.hasAttribute(key))el.removeAttribute(key);}else if(el.getAttribute(key)!==String(value))el.setAttribute(key,String(value));};
 const text=(el,value,translate=false)=>{if(el.firstChild.nodeValue!==value){el.firstChild.nodeValue=value;if(translate)i18n?.apply(el);}};
  for(const node of run.sagaLinks?v.root.querySelectorAll('[data-card][data-context="hand"]'):[card]){const on=selected.includes(node.dataset.card);node.classList.toggle('selected',on);attr(node,'aria-pressed',on);}
 const royal=p.royal?'catalog.hands.royalFlush.name':null;
 if(name.getAttribute('data-i18n')!==royal){attr(name,'data-i18n',royal);name.firstChild.nodeValue=p.label;i18n?.apply(name);}
 else if(!royal)text(name,p.label,true);
 if(badge.hidden===!!p.handLevel)badge.hidden=!p.handLevel;
 attr(level,'data-hand-level',p.handLevel);attr(level,'data-level-color',p.handLevel===null?null:Math.min(p.handLevel,7));
 const levelParams=p.handLevel===null?null:JSON.stringify({n:p.handLevel}),levelKey=p.handLevel===null?null:p.levelKey;
 if(levelText.getAttribute('data-i18n-params')!==levelParams||levelText.getAttribute('data-i18n')!==levelKey){attr(levelText,'data-i18n',levelKey);attr(levelText,'data-i18n-params',levelParams);levelText.firstChild.nodeValue=p.levelText;i18n?.apply(levelText);}
 text(chips,p.chips);text(mult,p.mult);text(caption,p.caption,true);text(play,p.play,true);text(discard,p.discard,true);
 if(play.disabled!==p.noPlay)play.disabled=p.noPlay;if(discard.disabled!==p.noDiscard)discard.disabled=p.noDiscard;
 // Emerald's existing visible tick uses the live selection for advice and the
 // speech delivery key is read from live state; no remount or renewed turn.
 return true;
}
 function renderCashout(){const payout=run.payout||{lines:[],total:0},kart=E.kartLive(run),amount=n=>kart?kartCoinText(2*n):'$'+fmt(n);return `<section class="panel win-glow bo-casino-surface"><span class="bo-casino-sheen" aria-hidden="true"></span><div class="cashout"><div class="eyebrow">${E.isBossRush(run)?rushLabel('rush.defeated'):run.kart?.stage==='flagged'?'Finish line':'Blind defeated'}</div><h2 style="margin-top:12px">A well-played hand.</h2>${roundMostPlayedHTML()}<p style="color:var(--muted)">${fmt(run.score)} points scored</p>${payout.lines.map(l=>`<div class="cashout-line"><span>${esc(l.label)}</span><strong>${amount(l.amount)}</strong></div>`).join('')}<div class="cashout-line total"><span>${kart?'Payout before purse cap':'Your payout'}</span><strong>${amount(payout.total)}</strong></div>${payout.rentalCost?`<p class="inline-note">Rental fees: ${amount(payout.rentalCost)} already charged to ${kart?'your purse':'your bank'}. They will not be deducted again at cash out.</p>`:''}${btn('Cash out →','cashout','primary')}</div></section>`}
function foodSlotStamp(){slotStore.assertCurrent();const m=slotStore.read();return JSON.stringify([m.active,m.slots[m.active-1].generation]);}
function isFoodBarOpen(){return page==='game'&&playerLevel()>=60&&run?.phase==='shop'&&foodBarContext?.run===run&&foodBarContext.round===run.round&&foodBarContext.slot===foodSlotStamp();}
function foodHost(){if(!foodBarHost)foodBarHost=window.BOFoodBar.createHost({get:()=>({run,profile,owner:writerGuard,level:playerLevel(),eligible:isFoodBarOpen()&&!animating&&!surveyViewActive()&&!cloudRestoring&&!document.hidden}),stamp:()=>JSON.stringify([foodSlotStamp(),cloudSerial,economyResetSignature,page,run?._uiId,run?.round]),assertWritable:assertEconomyWritable,read:bank=>localStorage.getItem(({run:SAVE,profile:PROFILE,settings:SETTINGS})[bank]),reduce:(next,id,level)=>E.buyFood(next,id,level),validate:next=>window.BOFoods.validate(next.foods),write:next=>store(SAVE,next),apply:next=>{Object.keys(run).forEach(k=>delete run[k]);Object.assign(run,next);return true},pause:pauseNativeRunSave,changed:()=>render()});return foodBarHost;}
async function openFoodBar(){if(playerLevel()<60||run?.phase!=='shop')return;try{assertEconomyWritable();const seen={run,profile,owner:writerGuard,stamp:JSON.stringify([foodSlotStamp(),cloudSerial,economyResetSignature])},tasks=await dailyTasks?.retry();if(tasks&&tasks.ok!==true)throw Error('Finish saving pending Daily Tasks before visiting the bar. No ticket was spent.');assertEconomyWritable();if(run!==seen.run||profile!==seen.profile||writerGuard!==seen.owner||JSON.stringify([foodSlotStamp(),cloudSerial,economyResetSignature])!==seen.stamp)throw Error('The table changed. Open the bar again from the current shop.');/* Seal native clock/task mirrors through the existing save path, never reroll stock. */if(!act(()=>{},'',{action:'view-food-bar'}))return;foodBarContext={run,round:run.round,slot:foodSlotStamp()};render();document.getElementById('food-bar-title')?.scrollIntoView({block:'start'});}catch(error){toast(error.message);}}
 function showBoughtFood(result){if(result.ok){window.BOAudio?.sfx('purchase');const name=window.BalatroFoodCatalog.get(result.id).name,binding=foodQueuedBinding(result.id,name);if(binding)toast(name+' queued for the next Blind.',binding);else toast(name+' queued for the next Blind.');}}
 function assertKartFoodControl(source,el){
   if(!source||source.bar!==foodBarContext||source.run!==run||source.owner!==writerGuard||!E.kartLive(run)||!isFoodBarOpen()||animating||surveyViewActive()||cloudRestoring||document.hidden||!$('#overlay').hidden||!el.closest('#app .food-bar')||el.dataset.foodBuy!==source.id||Number(el.dataset.foodRevision)!==source.expectedRevision||JSON.stringify(run.foods)!==source.stock)throw Error('The original Food Bar, ticket or offer changed. Open the current shop again.');
 }
 function buyFoodPlate(el){try{if(!isFoodBarOpen()||!el.closest('.food-bar'))return;const request={id:el.dataset.foodBuy,expectedRevision:Number(el.dataset.foodRevision)};
   if(E.kartOpen(run)){const intent=window.BONativePlayerXP.current();if(intent?.event?.isTrusted!==true||intent.button!==el)return false;
    const food=Object.freeze({...request,bar:foodBarContext,run,owner:writerGuard,stock:JSON.stringify(run.foods)});assertKartFoodControl(food,el);return dispatchNativeCore(intent.event,el,()=>false,null,food);
   }
   showBoughtFood(foodHost().buy(request));
 }catch(error){toast(error.message);render();}}
function foodRunStrip(){if(playerLevel()<60||!run||!window.BOFoods)return '';const info=window.BOFoods.info(run),ids=['play','cashout'].includes(run.phase)?info.active:info.pending;if(!ids.length)return '';return '<div class="food-run-strip"><strong>'+(['play','cashout'].includes(run.phase)?viewCopy('uiC.food.appStripActive','Foods this Blind'):viewCopy('uiC.food.appStripPending','Foods next Blind'))+'</strong><span>'+ids.map(id=>foodNameHTML(id,window.BalatroFoodCatalog.get(id).name)).join(' + ')+'</span></div>';}
 function shopPriceHTML(quote,percent=null){
  if(quote.source==='race-coins')return quote.coins===0?'Free':kartCoinText(quote.coins);
  const final='$'+(quote.priceText??fmt(quote.price));
 if(percent!==null)return `<span class="bankroll-offer-price bankroll-real-price"><b class="bankroll-price-percentage">${percent}% off</b><span>Was <s>$${quote.referenceText}</s></span><span>Now <b>${final}</b></span></span>`;
 return quote.referenceText===null?final:`<span class="bankroll-offer-price"><span class="bankroll-price-label">Reference: </span><s>$${quote.referenceText}</s><span class="bankroll-price-label"> · Final: </span><b>${final}</b></span>`;
}
const stageAmount=(units,scale)=>new Intl.NumberFormat(undefined,{maximumFractionDigits:scale===10000?4:3}).format(units/scale);
function tableFrenzy(now=Date.now()){
 const native=run?.frenzy??profile.frenzy;
 const safeNow=Math.max(now,native?.lastNow??0,run?.chargeFrenzy?.startedAt??0);
 if(run&&(run.dialgaBurst||[...(run.jokers||[]),...(run.jokerReserve||[])].some(j=>j.id==='frenzy_joker'))){
   const at=Math.max(safeNow,run.chargeFrenzy?.startedAt??0,native?.lastNow??0);
   return E.frenzyInfo(run,playerLevel(),safeNow,at,native);
  }
  return run?.chargeFrenzy?FZ.runInfo(native,run.chargeFrenzy,playerLevel(),Math.max(safeNow,run.chargeFrenzy.startedAt)):FZ.info(native,playerLevel(),safeNow);
}
// These effects never enter PLAY, Player awards, passive checkpoints or the
 // economic clocks. A watched ad is an in-memory foreground observation, not
 // a checkout, fetch, user identifier, or a wall-clock claim on resume.
 const stageDAdCopy=[['✦','Nebula Noodles','Soup with stellar seasoning.'],['◈','Cloud Cassettes','Rewind to a nicer orbit.'],['☾','Moonbeam Motel','Late checkout on the Moon.'],['❖','Pocket Planetarium','A galaxy on your desk.'],['≈','Bubblegum Bicycles','No combustion. More bubbles.']];
 const stageDAdState={owner:null,epoch:null,runId:null,clock:null,elapsed:0,next:10000,serial:0,show:[],done:[]};
 let stageDAdPanel=null,stageDBusy=false,stageDDeadline=0,stageDTimeout=null,stageDFrenzy=false,stageDRefused=null;
 let stageDQueuedDialga=null,stageDViewGeneration=0;
 const stageDTable=()=>page==='game'&&run&&typeof run._uiId==='string'&&!run.abandoned&&!E.isLabMarked(run);
 function stageDVisible(){return !!(stageDTable()&&bankrollForeground()&&storageOK&&!saveReadBlocked&&!slotBusy&&!cloudBusy&&!cloudPending&&$('#overlay')?.hidden===true&&$('#cloud-overlay')?.hidden!==false&&!tutorialActive()&&!storyEndingActive()&&!movingPanels?.status().editing&&$('#app .table-column')?.getClientRects().length);}
 function stageDWritable(){return stageDVisible()&&ownedBankWitnessEstablished&&writerGuard?.status().writable===true;}
 function stageDCanWrite(){return !stageDBusy&&stageDWritable()&&!settingsSaveBusy();}
 function stageDDialgaHTML(){
  const row=run?.jokers?.filter(j=>j.id==='dialga')||[];
  if(!row.length&&!run?.dialgaBurst)return '';
  return `<section id="stage-d-dialga" aria-label="Dialga ability"><div class="stage-d-dialga-controls">${row.map(j=>`<button data-action="dialga-activate" data-dialga-uid="${esc(j.uid)}" type="button" class="btn ghost small" aria-describedby="stage-d-dialga-state" disabled>Dialga · ${j.hp}/20 HP</button>`).join('')}</div><p id="stage-d-dialga-state" class="build-note" role="status">Activate for ×5 speed (3s), then Frenzy (5s). Costs 1 HP.</p></section>`;
 }
 function currentStageDControl(el){return !!(el&&el.isConnected&&el.closest('#stage-d-dialga')===$('#app #stage-d-dialga')&&!el.closest('[hidden],[inert]')&&el.getClientRects().length&&run?.jokers.some(j=>j.id==='dialga'&&j.uid===el.dataset.dialgaUid));}
 function paintStageD(){
  const row=$('#app #stage-d-dialga'),d=run?.dialgaBurst;
  if(!row&&!d&&!stageDDeadline&&!stageDFrenzy)return;
  const now=Date.now(),visible=stageDVisible(),info=d?E.dialgaInfo(run,now):{phase:'ready',remainingMs:0},until=visible&&info.phase==='speed'?d.startedAt+3000:0,fr=visible&&info.phase==='frenzy';
  if(row){
   const state=row.querySelector('#stage-d-dialga-state'),text=stageDQueuedDialga?'Finishing the current save before activating Dialga…':info.phase==='speed'?'×5 presentation · Frenzy follows':info.phase==='frenzy'?'Frenzy · +50% Mult':info.phase==='settle'?'Settling 1 HP…':info.phase==='clock'?'Waiting for the local clock.':'Activate for ×5 speed (3s), then Frenzy (5s). Costs 1 HP.';
   if(state.textContent!==text)state.textContent=text;
   row.dataset.phase=info.phase;
   for(const el of row.querySelectorAll('[data-dialga-uid]')){
    const j=run?.jokers.find(j=>j.uid===el.dataset.dialgaUid&&j.id==='dialga');
    const label='Dialga · '+(j?.hp??0)+'/20 HP';if(el.textContent!==label)el.textContent=label;
    el.disabled=!j||stageDQueuedDialga!==null||!stageDCanWrite()||!E.canActivateDialga(run,j.uid,now)||tableFrenzy(now).active;
   }
  }
  if(until!==stageDDeadline||fr!==stageDFrenzy){
   stageDDeadline=until;stageDFrenzy=fr;
   window.BOGameSpeedPresentation?.setDialgaDeadline(until);
   emerald?.updateProtected();
   window.BOAudio?.configure(effectiveAudioPrefs());refreshMusicStatus();
  }
  if(stageDTimeout!==null){clearTimeout(stageDTimeout);stageDTimeout=null;}
  if(visible&&info.remainingMs>0)stageDTimeout=setTimeout(()=>{stageDTimeout=null;stageDHeartbeat();},info.remainingMs);
 }
 function stageDIntent(){return {owner:writerGuard,epoch:nativeRewardEpoch(),run,runId:run._uiId};}
 function assertStageDIntent(i){if(!stageDWritable()||writerGuard!==i.owner||nativeRewardEpoch()!==i.epoch||run!==i.run||run._uiId!==i.runId)throw Error('This Joker belongs to a different RUN, slot or foreground view. Nothing changed.');}
 function commitStageD(i,project){
  assertStageDIntent(i);slotIdle();if(settingsSaveBusy())throw Object.assign(Error('Another save is finishing. No Joker action was written.'),{stageDLockBusy:true});
  const before=Object.fromEntries(NFT.KEYS.map(k=>[k,localStorage.getItem(k)])),context=featureContext(),meta=slotStore.read();
  if(before[PROFILE]===null||before[SAVE]===null||nativeSettingsWitness===undefined||before[SETTINGS]!==nativeSettingsWitness||!meta.slots[meta.active-1].profileSeen)throw Error('Confirmed PROFILE, RUN and Settings are required.');
  assertOwnedBankRaw();validateNativeRewardLiveImage({profile,run},before);
  const saved=JSON.parse(before[SAVE]),candidate=structuredClone(saved),live=structuredClone(run),now=Date.now(),same=JSON.stringify(run);
  project(candidate,now);project(live,now);
  // Check bill/history preservation independently of the D-specific transition
  // and do not serialize unrelated native Potion/visible-time view drift.
  if(JSON.stringify(E.bankrollInterestLedger(saved))!==JSON.stringify(E.bankrollInterestLedger(candidate))||!E.validStageDData(candidate))throw Error('Joker action would alter an unrelated RUN ledger.');
  const after={...before,[SAVE]:JSON.stringify(candidate)};
  if(after[SAVE]===before[SAVE])return false;
  const continueCI=nativeCIObserved?.checkpoint(),continueFaucet=nativeGSState?.faucet.checkpoint();
  const fence=()=>{i.owner.assert();slotStore.assertCurrent();assertStageDIntent(i);assertFeatureContext(context);if(JSON.stringify(run)!==same)throw Error('The active RUN changed before Joker publication.');};
  let committed=false;nativeFeatureBusy=true;nativeFeaturePermit={assert:fence};
  try{
   fence();committed=nativeFeatureTransaction().commit({context,before,after}).committed===true;
   if(!committed)throw Error('The Joker save was not confirmed.');fence();
   nativeCIRevoke();lastRunWriteRaw=after[SAVE];
   // Preserve live RUN identity for the owner and native action registrations.
   run.jokers=live.jokers;if(live.jokerReserve)run.jokerReserve=live.jokerReserve;
   if(live.dialgaBurst)run.dialgaBurst=live.dialgaBurst;else delete run.dialgaBurst;
   continueCI?.();continueFaucet?.();return true;
  }catch(error){
   if(committed){const failure=Object.assign(Error('Joker save publication is uncertain. Reload safely; do not retry. '+error.message),{reloadRequired:true});pauseNativeFeature(failure);throw failure;}
   throw error;
  }finally{nativeFeaturePermit=null;nativeFeatureBusy=false;}
 }
 function dialgaRefused(reason){if(!cloudRestoring)toast('Dialga not activated. '+reason);}
 async function requestStageD(i,project,manual=false){
  if(!stageDCanWrite()){if(manual)dialgaRefused('Wait for the current save to finish, then press again.');return 'defer';}
  stageDBusy=true;
  try{
   const changed=await slotLocks(()=>commitStageD(i,project),false,false,()=>Object.assign(Error('Another save is finishing. No Joker action was written.'),{stageDLockBusy:true}));
   if(manual&&changed!==true)throw Error('No Joker action was written.');
   return 'done';
  }catch(error){
   if(manual&&!error.reloadRequired)dialgaRefused(error.message);
   return error.stageDLockBusy===true&&!error.reloadRequired?'defer':'stop';
  }finally{stageDBusy=false;paintStageD();}
 }
 function finishQueuedDialga(finished){
  const queued=stageDQueuedDialga;if(!queued)return;
  // The actual poll has exited its source and released its locks. Consume this
  // one gesture before admission; there is no second attempt or earning sample.
  stageDQueuedDialga=null;
  try{
   if(!finished)throw Error('The previous save did not finish. Check the save status before pressing again.');
   assertStageDIntent(queued.intent);queued.assertSource();
  }catch(error){dialgaRefused(error.message);paintStageD();return;}
  void requestStageD(queued.intent,(s,now)=>{queued.assertSource();queued.project(s,now);},true);
 }
 function activateStageDDialga(event,el){
  try{if(event.type!=='click'||event.defaultPrevented||event.button!==0||event.detail>1||event.detail===0&&cookieKey?.repeat||window.BONativePlayerXP.trustedControl(event,window)!==el)return;}
  catch(_){return; /* Synthetic events grant no intent. */}
  try{
   if(!currentStageDControl(el)||!stageDWritable())throw Error('Use the current Dialga control on the writable table.');
   if(stageDQueuedDialga||stageDBusy)throw Error('A Joker action is already finishing.');
   const intent=Object.freeze(stageDIntent()),uid=el.dataset.dialgaUid;
   function assertControl(){if(!currentStageDControl(el)||el.dataset.dialgaUid!==uid)throw Error('That Dialga control is no longer mounted.');}
   const project=(s,now)=>{assertControl();E.activateDialga(s,uid,now);};
   if(stageDCanWrite())return requestStageD(intent,project,true);
   if(!nativePassiveMoneyPolling)throw Error('Wait for the current save to finish, then press again.');
   const view=stageDViewGeneration,settings=nativeSettingsWitness;
   function assertSource(){
    if(stageDViewGeneration!==view)throw Error('The original foreground view changed. Press again on the current table.');
    assertControl();
    if(settings===undefined||settings!==nativeSettingsWitness||localStorage.getItem(SETTINGS)!==settings)throw Error('Settings changed. Reload safely before playing.');
   }
   assertSource();stageDQueuedDialga=Object.freeze({intent,assertSource,project});paintStageD();
  }catch(error){dialgaRefused(error.message);}
 }
 function stageDObservationBarrier(){
  stageDAdState.clock=null;if(stageDAdPanel)stageDAdPanel.hidden=true;
  stageDViewGeneration++;
  if(stageDQueuedDialga){stageDQueuedDialga=null;dialgaRefused('The original foreground view changed. Press again on the current table.');}
 }
 function resetStageDAds(){Object.assign(stageDAdState,{owner:null,epoch:null,runId:null,clock:null,elapsed:0,next:10000,serial:0,show:[],done:[]});stageDAdPanel?.remove();stageDAdPanel=null;}
 function stageDWatchers(){return new Set((run?.jokers||[]).filter(j=>j.id==='ad_watcher'&&E.isJokerActive(j)).map(j=>j.uid));}
 function stageDCreditAd(intent,ad){
  const done=stageDAdState.done;
  return requestStageD(intent,s=>{if(stageDAdState.done!==done||done[0]!==ad)throw Error('That foreground ad is no longer pending.');
   const current=stageDWatchers(),uids=ad.uids.filter(uid=>current.has(uid));if(uids.length)E.watchAd(s,uids);
  }).then(result=>{if(stageDAdState.done===done&&done[0]===ad&&result!=='defer')done.shift();});
 }
 function stageDObserveAds(){
  const obs=stageDAdState,watchers=stageDWatchers();
  if(!watchers.size||!stageDTable()||!['select','play','cashout','shop','pack'].includes(run.phase)||!slotChosen||saveReadBlocked||cloudRestoring||writerGuard?.status().writable!==true){if(obs.owner||stageDAdPanel)resetStageDAds();return;}
  let epoch;try{epoch=JSON.stringify([featureContext(),cloudSerial,economyResetSignature]);}catch(_){resetStageDAds();return;}
  if(obs.owner!==writerGuard||obs.epoch!==epoch||obs.runId!==run._uiId){resetStageDAds();Object.assign(obs,{owner:writerGuard,epoch,runId:run._uiId});}
  if(!stageDWritable()){stageDObservationBarrier();return;}
  const t=performance.now(),delta=obs.clock===null?0:t-obs.clock;obs.clock=t;
  // Skip throttled or unobserved gaps rather than awarding hidden catch-up.
  if(delta>=0&&delta<=900&&obs.done.length<6&&(!obs.show.length||stageDAdPanel?.getClientRects().length))obs.elapsed+=delta;
  for(const ad of obs.show){ad.uids=ad.uids.filter(uid=>watchers.has(uid));if(ad.end<=obs.elapsed&&ad.uids.length)obs.done.push(ad);}
  obs.show=obs.show.filter(ad=>ad.end>obs.elapsed);
  if(obs.elapsed>=obs.next&&obs.done.length<6){
   obs.next=obs.elapsed+10000;
   // Anchor duration at actual paint, not the scheduled tick; no underwatch.
   const number=obs.serial++,ad={number,end:obs.elapsed+30000,uids:[...watchers]};obs.show.push(ad);
  }
  if(!obs.show.length){stageDAdPanel?.remove();stageDAdPanel=null;}
  else{
   if(!stageDAdPanel?.isConnected){stageDAdPanel=document.createElement('aside');stageDAdPanel.id='stage-d-local-ads';stageDAdPanel.setAttribute('aria-label','Fictional local ads · no tracking or purchases');document.body.append(stageDAdPanel);}
   const stamp=obs.show.map(ad=>ad.number).join(',');
   if(stageDAdPanel.dataset.ads!==stamp){stageDAdPanel.dataset.ads=stamp;stageDAdPanel.replaceChildren(...obs.show.map(ad=>{
    const [icon,name,copy]=stageDAdCopy[ad.number%stageDAdCopy.length],tile=document.createElement('section');tile.className='stage-d-ad';
    const title=document.createElement('strong'),text=document.createElement('small');title.textContent=icon+'  '+name;text.textContent='FICTIONAL AD · '+copy;tile.append(title,text);return tile;
   }));}
   stageDAdPanel.hidden=false;
  }
  if(obs.done.length&&stageDCanWrite())void stageDCreditAd(stageDIntent(),obs.done[0]);
 }
 function stageDHeartbeat(){
  if(!run?.dialgaBurst&&!stageDAdState.owner&&!stageDAdPanel&&!run?.jokers?.some(j=>j.id==='dialga'||j.id==='ad_watcher')&&!stageDDeadline&&!stageDFrenzy)return;
  try{
   paintStageD();stageDObserveAds();
   const d=run?.dialgaBurst;if(d&&stageDCanWrite()&&E.dialgaInfo(run,Date.now()).phase==='settle'){
    const intent=stageDIntent(),receipt=JSON.stringify(d);
    if(stageDRefused===intent.epoch+receipt)return;
    void requestStageD(intent,(s,now)=>{if(JSON.stringify(s.dialgaBurst)!==receipt)throw Error('The pending Dialga is no longer the same physical Joker.');E.settleDialga(s,now);}).then(result=>{
     // A refused context may be retried only from a new foreground observation
     // and only if the save is still owned. Uncertain writes pause the tab.
     if(result==='stop'){stageDRefused=intent.epoch+receipt;if(!cloudRestoring)toast('Dialga HP was not confirmed. Reload safely to inspect.');}
    });
   }
  }catch(_){stageDObservationBarrier();}
 }
 function startStageDPresentation(){
  const barrier=()=>{stageDObservationBarrier();paintStageD();};
  document.addEventListener('visibilitychange',barrier);for(const type of ['focus','blur','pagehide','pageshow'])window.addEventListener(type,barrier);
  setInterval(stageDHeartbeat,180);stageDHeartbeat();
 }
 function stageBCurrencyView(){
 if(!run||!hasGold(run)&&!E.ownsStageBProvider(run,'charge'))return [];
 const now=Math.max(Date.now(),run.chargeFrenzy?.startedAt??0);
 return E.currencyInfo(run,now,stageGoldViewClock());
}
function stageBCurrencyHTML(){
 return stageBCurrencyView().map(row=>`<div class="resource stage-b-purse ${row.id}" title="${row.shopSpendable?'Pickaxe Joker · 30 Gold = $1 in shop':'Eelecktrik Joker · scoring only, cannot be spent'}"><div class="tiny-label">${row.label}</div><strong data-stage-b-purse="${row.id}">${stageAmount(row.units,row.scale)}</strong></div>`).join('');
}
function paintStageB(){
 if(hasGold(run))observeGold();
 // The protected meter has no companion timer. Refresh just that view,
 // without reviving the companion panel, listeners or conversation loop.
 if(run?.chargeFrenzy)emerald?.updateProtected();
 if(page!=='game'||document.hidden||cloudRestoring||surveyViewActive())return;
 if(!hasGold(run)&&!E.ownsStageBProvider(run,'charge'))return;
 for(const row of stageBCurrencyView()){
  const node=$(`[data-stage-b-purse="${row.id}"]`),label=stageAmount(row.units,row.scale);if(node&&node.textContent!==label)node.textContent=label;
 }
 if(run.phase==='shop'&&hasGold(run)&&!animating&&$('#overlay').hidden)for(const el of document.querySelectorAll('#app button[data-gold-units]')){
  let enable=false;try{enable=!!goldClock&&goldTableOpen()&&goldOfferCurrent(el,goldOffers.get(el)).affordable;}catch(_){/* Stale offers require a fresh native render. */}
  if(el.disabled===enable)el.disabled=!enable;
 }
}
 // Aura on the reroll button: the heat is read from the same cost the button
// charges (shop.rerollCost, after vouchers, the level perk and food quotes),
// so the colour can never quote a different price than the payment does.
function rerollHeat(cost){const n=Number(cost);if(!Number.isFinite(n)||n<=1)return 0;return Math.max(0,Math.min(1,(n-1)/9));}
function rerollHeatAttr(cost,free){const heat=free?0:rerollHeat(cost);return `style="--reroll-heat:${heat.toFixed(3)}" data-reroll-heat="${heat.toFixed(3)}"`;}
function renderShop(){if(isFoodBarOpen())return window.BOFoodBar.html(foodHost().status());const sh=run.shop||{items:[],packs:[]},voucherRows=[sh.voucher,sh.cinemaVoucher],goldObservation=stageGoldViewClock();
  const rankFree=E.rankFreeReroll(run),freeReroll=rankFree||E.momentumFreeReroll(run),banked=E.momentumStatus(run)?.rerolls||0;
  const badge=banked?`<span class="momentum-reroll-badge" data-momentum-reroll="${banked}" data-i18n-skip title="${banked} free Shop reroll${banked===1?'':'s'} banked">Momentum · ${banked>99?'99+':banked} free</span>`:'';
   const rerollLabel=(rankFree?viewCopy('uiC.ranks.freeRerollReady','Free reroll'):freeReroll?'Free reroll':'Reroll · '+(E.kartLive(run)?shopPriceHTML(E.shopOfferQuote(run,'reroll')):'$'+fmt(sh.rerollCost||0)))+badge;
  const pricing=window.BOBankrollPricing;
  let polished=false;
  try{
   const confirmed=lastProfileWriteRaw??initialProfileRaw;
   polished=typeof confirmed==='string'&&localStorage.getItem(PROFILE)===confirmed&&pricing.level(JSON.parse(confirmed))>=4;
  }catch(_){/* Keep the original price presentation without a confirmed tier. */}
  const offerButton=(offer,quote,sold,verb,action,style,extra)=>{
   if(quote.coinLocked&&!offer.sold)return btn('Coin unlock required',action,style,true,extra);
    const percent=quote.source!=='race-coins'&&polished&&!offer.sold&&quote.referenceText!==null?pricing.realPercent(Object.getOwnPropertyDescriptor(offer,'bankrollOffer')?.value):null;
   return btn(offer.sold&&sold!==null?sold:verb+' · '+shopPriceHTML(quote,percent),action,style+(percent===null?'':' bankroll-real-discount'),offer.sold||!quote.affordable,extra);
  };
  return `<section class="panel bo-casino-surface"><span class="bo-casino-sheen" aria-hidden="true"></span><div class="section-head"><div><div class="eyebrow">Improve your next hand</div><h2 style="margin-top:8px">The shop.</h2></div><div class="actions">${playerLevel()>=60?btn(foodTicketsHTML(window.BOFoods.info(run).tickets),'food-bar-open','small'):''}${btn(rerollLabel,'reroll','ghost small',!freeReroll&&!canAfford(sh.rerollCost),rerollHeatAttr(sh.rerollCost,freeReroll))}${goldButton('reroll',undefined,'gold-reroll','Reroll',goldObservation)}${btn('Next blind →','leave-shop','primary small')}</div></div><div class="shop-grid">${sh.items.map((item,i)=>{const q=E.shopOfferQuote(run,'item',i);return `<article class="shop-item ${item.sold?'sold':''}${item.edition?' edition-'+esc(item.edition):''}">${item.type==='joker'?jokerHTML(item,i,'shop'):item.type==='card'&&item.card?cardHTML(item.card,'shop',i):`<div class="pack-glyph">${item.type==='planet'?'☀':item.type==='tarot'?'☽':item.type==='rune'?runeGlyph(item.id):'✦'}</div><h3>${viewNameHTML(item.name)}</h3>`}<p class="effect-description">${descriptionHTML(item.card?E.describeCard(item.card):item.description||'Inspect to learn more.',item)}</p>${['tarot','planet','rune'].includes(item.type)?'<div class="actions shop-use-actions">':''}${offerButton(item,q,'Sold','Buy','buy','primary small',`data-index="${i}"`)}${item.sold?'':goldButton('item',i,'gold-buy','Buy',goldObservation)}${['tarot','planet','rune'].includes(item.type)?offerButton(item,q,null,'Use','buy-use','small',`data-index="${i}" title="Pay this price and use immediately. For targeted Tarots, select cards in Deck first."`)+(!item.sold?goldButton('item-use',i,'gold-buy-use','Use',goldObservation):'')+'</div>':''}</article>`;}).join('')}</div><div class="shop-lower">${voucherRows.some(Boolean)?`<div class="shop-grid">${voucherRows.map((v,i)=>{if(!v)return '';const q=E.shopOfferQuote(run,'voucher',i);return `<article class="shop-item voucher ${v.sold?'sold':''}"${i?' data-cinema-encore="true"':''}><div class="pack-glyph">▤</div><h3>${viewNameHTML(v.name)}</h3>${i?'<div class="tiny-label">Cinema Night encore</div>':''}<p class="effect-description">${descriptionHTML(v.description,v)}</p>${offerButton(v,q,'Redeemed','Redeem','buy-voucher','small',`data-index="${i}"`)}${v.sold?'':goldButton('voucher',i,'gold-buy-voucher','Redeem',goldObservation)}</article>`;}).join('')}</div>`:'<div class="shop-item"><p>No voucher available.</p></div>'}<div class="shop-grid">${sh.packs.map((p,i)=>{const q=E.shopOfferQuote(run,'pack',i);return `<article class="shop-item ${p.sold?'sold':''}"><div class="pack-glyph">${p.type==='celestial'||p.name?.includes('Celestial')?'☀':p.type==='arcana'||p.name?.includes('Arcana')?'☽':p.type==='bug'||p.name?.includes('Bug')?'⬢':'▣'}</div><h3>${viewNameHTML(p.name)}</h3><p class="effect-description">${descriptionHTML(p.description||'Open and choose cards.',p)}</p>${offerButton(p,q,'Opened','Open','open-pack','small',`data-index="${i}"`)}${p.sold?'':goldButton('pack',i,'gold-open-pack','Open',goldObservation)}</article>`;}).join('')}</div></div><p class="hint">Rerolls replace shelf cards only—not packs or vouchers. Tap a Joker to inspect its exact effect.</p></section>`}
let animatedPackKey=null;
function packOpeningKey(p){return [run?._uiId||'',run?.ante??'',run?.blindIndex??run?.blind??'',p.id,(p.choices||[]).map(c=>c.id||c.name||'').join('+'),run?.money??''].join('|');}
function renderPack(){const p=run.pack;if(!p)return '<section class="panel">Pack unavailable.</section>';const packKey=packOpeningKey(p),opening=packKey!==animatedPackKey;if(opening)animatedPackKey=packKey;const ptype=E.packs?.find(x=>x.id===p.id)?.type||'mixed';const packGlyph={tarot:'✦',planet:'☄',card:'♠',joker:'♛',spectral:'✧',bug:'❦',rune:'ᛟ',mixed:'✷'}[ptype]||'✦';return `<section class="panel bo-casino-surface pack-stage${opening?' is-opening':''}${p.source==='booster'?' funpack-booster':''}"${p.source==='booster'?' data-funpack-booster="1"':''}><span class="bo-casino-sheen" aria-hidden="true"></span><div class="section-head"><div><div class="eyebrow">${p.source==='booster'?'FREE BOOSTER · ':''}Choose ${esc(p.remaining)}</div><h2 style="margin-top:8px">${viewNameHTML(p.name)}</h2></div>${btn('Skip remaining','skip-pack','ghost')}</div>${tagPackOriginHTML(p)}${opening?`<div class="pack-open" data-pack-open data-pack-type="${esc(ptype)}" aria-hidden="true"><div class="pack-open-foil"><span class="pack-open-glyph">${packGlyph}</span><span class="pack-open-name">${viewNameHTML(p.name)}</span></div><div class="pack-open-burst"></div></div>`:''}<div class="shop-grid">${p.choices.map((c,i)=>c.chosen||c.taken||c.sold?'':`<article class="shop-item${c.edition?' edition-'+esc(c.edition):''}" data-pack-kind="${esc(c.type||'')}">${c.type==='joker'?jokerHTML(c,i,'pack'):c.card?cardHTML(c.card,'pack',i):'<div class="pack-glyph">'+(c.type==='rune'?runeGlyph(c.id||c.name):'✦')+'</div>'}<h3>${viewNameHTML(c.name||'Playing card')}</h3><p class="effect-description">${descriptionHTML(c.card?E.describeCard(c.card):c.description,c)}</p>${E.isJokerCoinLocked(run,c)?btn('Coin unlock required','choose-pack','primary small',true,`data-index="${i}"`):btn('Choose','choose-pack','primary small',false,`data-index="${i}"`)}</article>`).join('')}</div></section>`}
function renderRushEnd(){const won=run.phase==='boss-rush-won',n=run.runMode.cleared;return `<section class="panel end-screen bo-casino-surface"><span class="bo-casino-sheen" aria-hidden="true"></span><div class="end-icon">${won?'♛':'♠'}</div><div class="eyebrow">${rushLabel()}</div><h1 data-i18n="${won?'rush.won':'rush.ended'}">${won?'Boss Rush complete!':'Boss Rush ended'}</h1><p data-i18n="rush.result" data-i18n-params="${esc(JSON.stringify({n}))}">${n} / 5 Bosses cleared. This result is not a classic game win or loss.</p>${run.lastResult?`<p class="final-scored-hand">Last hand: ${scoredHandNameHTML(run.lastResult)} ${pokerHandLevelHTML(run.lastResult.handLevel,run.lastResult.name)}</p>`:''}<div class="stat-grid"><div class="stat-box"><small>Best hand</small><strong>${fmt(run.stats?.bestHand||run.lastResult?.total||0)}</strong></div><div class="stat-box"><small>Hands played</small><strong>${run.stats?.handsPlayed||0}</strong></div><div class="stat-box"><small>Final bank</small><strong>$${fmtBank(run.money)}</strong></div></div><div class="hero-buttons">${btn('Choose a new deck','menu','primary')}</div></section>`}
 function renderKartFinish(b){
  // This is a durable result view, not a payment, timer or celebration trigger.
  return `<section class="panel end-screen kart-finish" data-kart-finish data-i18n-skip><div class="eyebrow">Mario Kart World · Lap ${fmt(b.lap)}</div><h1>Congrats!!! You're placed ${kartOrdinal(b.place)} Place!!!</h1>${kartRaceInfo(b.place)}<p>These bonuses stay with this run through Endless, not the profile. A new active race replaces them while it lasts.</p><div class="stat-grid"><div class="stat-box"><small>Race time</small><strong>${kartClockText(run.kart.activeMs)}</strong></div><div class="stat-box"><small>Bank restored</small><strong>$${fmtBank(run.money)}</strong></div></div><div class="hero-buttons">${btn('Continue in endless →','endless','primary')}${btn('Choose a new deck','menu','ghost')}</div></section>`;
 }
 function renderEnd(){if(E.isBossRush(run))return renderRushEnd();const won=run.phase==='won',bonus=won&&run.kart?.stage==='finished'?E.kartFinishBonus(run):null;if(bonus)return renderKartFinish(bonus);return `<section class="panel end-screen bo-casino-surface"><span class="bo-casino-sheen" aria-hidden="true"></span><div class="end-icon">${won?'♛':'♠'}</div><div class="eyebrow">${won?'Ante 8 conquered':'Every run teaches you something'}</div><h1>${won?'You broke the odds.':'Another hand awaits.'}</h1>${run.lastResult?`<p class="final-scored-hand">Last hand: ${scoredHandNameHTML(run.lastResult)} ${pokerHandLevelHTML(run.lastResult.handLevel,run.lastResult.name)}</p>`:''}<p>${won?'Eight Antes down. Your deck has earned its victory.':'Your run is saved in your statistics. Try a new deck or a new approach.'}</p><div class="stat-grid"><div class="stat-box"><small>Best hand</small><strong>${fmt(run.stats?.bestHand||run.lastResult?.total||0)}</strong></div><div class="stat-box"><small>Ante reached</small><strong>${fmt(run.ante)}</strong></div><div class="stat-box"><small>Hands played</small><strong>${run.stats?.handsPlayed||0}</strong></div><div class="stat-box"><small>Final bank</small><strong>$${fmtBank(run.money)}</strong></div></div><div class="hero-buttons">${won?btn('Continue in endless →','endless','primary'):''}${btn('Choose a new deck','menu',won?'ghost':'primary')}</div></section>`}
// Piles contain card objects, including separately parsed copies after reload.
// Match physical IDs without hydrating, sorting, drawing or mutating engine state.
function deckHiddenIds(){return new Set([...(run?.cards||[]),...(run?.hand||[]),...(run?.drawPile||[]),...(run?.discardPile||[])].filter(c=>c.faceDown).map(c=>String(c.id)))}
function deckOverview(){
 const active=run.phase==='play',hidden=deckHiddenIds(),ids=key=>new Set((run[key]||[]).map(c=>String(c.id))),draw=ids('drawPile'),hand=ids('hand'),discard=ids('discardPile');
 const entries=run.cards.map(c=>({card:hidden.has(String(c.id))?{id:c.id,faceDown:true}:c,pile:!active?'deck':draw.has(String(c.id))?'draw':hand.has(String(c.id))?'hand':discard.has(String(c.id))?'discard':'unknown'}));
 const remaining=entries.filter(x=>x.pile==='draw');
 return {active,entries,remaining,hiddenTotal:entries.some(x=>x.card.faceDown),hiddenDraw:remaining.some(x=>x.card.faceDown)};
}
function deckCounterHTML(model,attribute,key,label,predicate){
 const total=model.hiddenTotal?'hidden':String(model.entries.filter(x=>predicate(x.card)).length),remaining=!model.active?'na':model.hiddenDraw?'hidden':String(model.remaining.filter(x=>predicate(x.card)).length);
 const display=value=>value==='hidden'?'?':value==='na'?'—':fmt(Number(value)),read=value=>value==='hidden'?'hidden while face-down cards are present':value==='na'?'no active draw pile':value;
 return `<div class="deck-counter" data-deck-${attribute}="${key}" data-total="${total}" data-remaining="${remaining}" aria-label="${esc(label+': remaining draw '+read(remaining)+'; full deck total '+read(total))}"><span>${label}</span><strong><span class="deck-count-remaining">${display(remaining)}</span><span class="deck-count-total"> / ${display(total)}</span></strong></div>`;
}
function deckOverviewHTML(){
 const model=deckOverview(),{active,entries,remaining}=model;if(!active)deckView='full';
 const labels={draw:'Draw',hand:'In hand',discard:'Played / discarded',deck:'Full deck',unknown:'Not in draw pile'};
 const suitNames={C:'Clubs',D:'Diamonds',H:'Hearts',S:'Spades'},rankNames={14:'Aces',13:'Kings',12:'Queens',11:'Jacks'};
 const list=(deckView==='remaining'?remaining:entries).slice().sort((a,b)=>{
  // Hidden cards form their own group: no sorting by their secret suit/rank.
  if(a.card.faceDown||b.card.faceDown)return Number(!!a.card.faceDown)-Number(!!b.card.faceDown);
  const stoneA=a.card.enhancement==='stone',stoneB=b.card.enhancement==='stone';if(stoneA||stoneB)return Number(stoneA)-Number(stoneB);
  return a.card.suit.localeCompare(b.card.suit)||b.card.rank-a.card.rank;
 });
 const piles=['draw','hand','discard'].map(pile=>{const count=active?String(entries.filter(x=>x.pile===pile).length):'na';return `<div data-deck-pile="${pile}" data-count="${count}" aria-label="${labels[pile]+': '+(active?count:'no active blind')}"><span>${labels[pile]}</span><strong>${active?fmt(Number(count)):'—'}</strong></div>`}).join('');
 const suitCounters=['C','D','H','S'].map(s=>deckCounterHTML(model,'suit',s,suits[s]+' '+suitNames[s],c=>c.enhancement!=='stone'&&c.suit===s)).join('');
 const rankCounters=[14,13,12,11,10,9,8,7,6,5,4,3,2].map(r=>deckCounterHTML(model,'rank',r,rankNames[r]||r+'s',c=>c.enhancement!=='stone'&&c.rank===r)).join('');
 const showPile=new Set(list.map(x=>x.pile)).size>1;
 const hiddenCount=entries.filter(x=>x.card.faceDown).length;
 return `<section class="deck-overview" data-deck-view="${deckView}"><p class="deck-instructions">${active?'Remaining shows only cards still in the draw pile. Full deck also includes your hand and played/discarded cards. Tap any card to inspect.':'No active draw pile between blinds. Your full deck is reshuffled when a blind starts. Tap cards as consumable targets; each consumable keeps its own target limit. Hold a card to inspect.'}</p><div class="deck-pile-totals" aria-label="${active?'Current blind piles':'No active blind piles'}">${piles}</div>${active?`<div class="deck-filters" role="group" aria-label="Cards to show">${[['remaining','Remaining (draw pile)',remaining.length],['full','Full deck',entries.length]].map(([view,label,count])=>`<button class="btn ghost small" data-action="deck-filter" data-deck-filter="${view}" aria-pressed="${deckView===view}">${label} · ${fmt(count)}</button>`).join('')}</div>`:`<p class="deck-selection">${selected.length} selected · Full deck · ${fmt(entries.length)} cards</p>`}<h3>Deck composition</h3><p class="deck-counter-legend"><b>Remaining (draw)</b> / Full deck total</p>${hiddenCount?`<p class="deck-hidden-note">Face-down cards stay hidden: ? masks composition totals until they are revealed. ${fmt(hiddenCount)} face-down ${hiddenCount===1?'card':'cards'}.</p>`:''}<div class="deck-suit-counters" aria-label="Printed suit counters">${suitCounters}</div><div class="deck-rank-counters" aria-label="Printed rank counters">${rankCounters}</div><div class="deck-special-counters">${deckCounterHTML(model,'special','stone','◆ Stone',c=>c.enhancement==='stone')}</div><p class="deck-counter-note">Printed suits and ranks only. Stone is counted separately, not in suits or ranks. Wild uses its printed suit, not Joker effects.${active?'':' — means no active draw pile.'}</p><p class="deck-showing">${deckView==='remaining'?'Showing '+fmt(list.length)+' remaining draw-pile cards':'Showing the full '+fmt(list.length)+'-card deck'} · sorted, not draw order</p>${list.length?`<div class="deck-list">${list.map(({card,pile},i)=>`<div class="deck-card" data-card-pile="${pile}">${cardHTML(card,'deck',i).replace('<button ',`<button ${showPile?`aria-describedby="deck-card-pile-${i}" `:''}${!active?`aria-pressed="${selected.includes(String(card.id))}" `:''}`)}${showPile?`<span class="deck-card-pile" id="deck-card-pile-${i}">${labels[pile]}</span>`:''}</div>`).join('')}</div>`:'<p class="deck-empty">No cards remain in the draw pile. Use Full deck to inspect cards in hand or already played/discarded.</p>'}</section>`;
}
function refreshDeckModal(){
 if(!run||!$('#dialog-body > .deck-overview'))return;const sheet=$('.sheet'),scroll=sheet.scrollTop,focused=document.activeElement,card=focused?.dataset.context==='deck'?focused.dataset.card:null,filter=focused?.dataset.deckFilter;
 $('#dialog-title').textContent='Your deck · '+fmt(run.cards.length)+' cards';$('#dialog-body').innerHTML=deckOverviewHTML();
 if(filter)$(`[data-deck-filter="${deckView}"]`)?.focus({preventScroll:true});else if(card!==null)$(`#dialog-body [data-card="${CSS.escape(card)}"]`)?.focus({preventScroll:true});sheet.scrollTop=scroll;decorateMoney($('#dialog-body'));
}
function viewDeck(){if(!run)return;deckView=run.phase==='play'?'remaining':'full';modal('Your deck · '+fmt(run.cards.length)+' cards',deckOverviewHTML())}
// Render cost is measured, never changed: the FPS readout can then show how
// long the last table rebuild took instead of guessing why it feels slow.
function render(tableBootProbe){
 /* v19-26·q: a synchronous paint cannot change what it verifies, so the slot
  * store may reuse one positive verdict inside it. begin() sits inside the outer
  * try so the closing end() is unavoidable even if the badge or a painter throws,
  * and a write anywhere bumps the generation that invalidates the verdict. */
 try{
  window.BOSlotPaint?.begin();
  storageGuard.badge();try{window.BOFunpack?.paint?.();}catch(_){/* v19 cosmetics are decorative only. */}
  const started=typeof performance!=='undefined'&&performance.now?performance.now():0;
  try{paintEmeraldSkin();if(hasGold(run))observeGold();return renderTable(tableBootProbe);}
  finally{
     paintStageD();market?.viewChanged();syncKartCountdown();syncKartClock();
    refreshCompanionRecapDisplay();try{presentFixedTableRecap();}catch(_){/* Optional caption cannot affect rendering or saves. */}
     if(started){try{const ms=performance.now()-started,stats=window.__boRenderStats||(window.__boRenderStats={count:0,last:0,max:0,at:0});stats.count++;stats.last=ms;stats.at=Date.now();if(ms>stats.max)stats.max=ms;}catch(_){}}
   }
 }finally{window.BOSlotPaint?.end();}
}
// Only app-owned siblings are replaced during a same-RUN render. A detour
// through a DocumentFragment would disconnect the controls and cancel focus.
let renderedBankrollScope=null;
function paintBankrollBalance(target=$('#app [data-bankroll-counter]')){
 if(!target||!run)return;
 const amount=fmtBank(run.money),cap=interestCapNow(),sign=target.querySelector('.money-sign');
 if(!sign){const whole='$'+amount,text=target.firstChild;if(text?.nodeType===Node.TEXT_NODE&&text===target.lastChild){if(text.data!==whole)text.data=whole;}else target.textContent=whole;return;}
 if(cap!==sign.classList.contains('interest-max')){
  sign.classList.toggle('interest-max',cap);
  if(cap){sign.setAttribute('data-interest-max','1');sign.setAttribute('title',INTEREST_CAP_COPY);sign.setAttribute('aria-label',INTEREST_CAP_COPY);sign.setAttribute('data-i18n-title',INTEREST_CAP_KEY);sign.setAttribute('data-i18n-aria-label',INTEREST_CAP_KEY);}
  else{sign.removeAttribute('data-interest-max');sign.removeAttribute('title');sign.removeAttribute('aria-label');sign.removeAttribute('data-i18n-title');sign.removeAttribute('data-i18n-aria-label');}
 }
 const text=sign.nextSibling;
 if(text?.nodeType===Node.TEXT_NODE&&text===target.lastChild){if(text.data!==amount)text.data=amount;}
 else{while(sign.nextSibling)sign.nextSibling.remove();sign.after(document.createTextNode(amount));}
}
let projectedHomeCardKey=null,projectedHomeCardHtml=null;
function projectTableMarkup(html){
 const app=$('#app');
 if(page==='home'&&['blackjack','baccarat','high-low','poker','strict-poker'].includes(tab)){
  const key=[tab,run?._uiId??'',run?.money??'',playerLevel(),prefs.difficulty||'normal'].join('|');
  if(projectedHomeCardKey===key&&projectedHomeCardHtml===html&&app.querySelector(':scope > .sm-home #home-content'))return;
  projectedHomeCardKey=key;projectedHomeCardHtml=html;
 }
 const v=page==='game'&&run?bankrollView():null;
 const prior=renderedBankrollScope;
 renderedBankrollScope=v?.ownerGood&&v.run?._uiId?{owner:v.owner,slot:v.slot,context:v.context,id:v.run._uiId}:null;
 if(!prior||!renderedBankrollScope||Object.keys(prior).some(k=>prior[k]!==renderedBankrollScope[k])){app.innerHTML=html;return;}
 const grid=app.querySelector(':scope > .game-grid'),sidebar=grid?.querySelector(':scope > .sidebar'),resources=sidebar?.querySelector(':scope > .resource-grid'),bank=resources?.querySelector(':scope > [data-bankroll-bank]');
 if(!bank){app.innerHTML=html;return;}
 const tpl=document.createElement('template');tpl.innerHTML=html;
 const nextGrid=tpl.content.querySelector('.game-grid'),nextSidebar=nextGrid?.querySelector(':scope > .sidebar'),nextResources=nextSidebar?.querySelector(':scope > .resource-grid'),nextBank=nextResources?.querySelector(':scope > [data-bankroll-bank]');
 if(!nextBank){app.innerHTML=html;return;}
 function exchangeAround(stable,fresh,tail=null){
  while(stable.previousSibling)stable.previousSibling.remove();
  while(stable.nextSibling&&stable.nextSibling!==tail)stable.nextSibling.remove();
  const before=document.createDocumentFragment(),after=document.createDocumentFragment();
  while(fresh.previousSibling)before.prepend(fresh.previousSibling);
  while(fresh.nextSibling)after.append(fresh.nextSibling);
  stable.before(before);stable.after(after);
 }
 const companion=sidebar.querySelector(':scope > #yac-native-companion[data-yac-tuck]');
 exchangeAround(bank,nextBank);exchangeAround(resources,nextResources,companion);
 exchangeAround(sidebar,nextSidebar);exchangeAround(grid,nextGrid);
 grid.classList.toggle('clean-table',nextGrid.classList.contains('clean-table'));
 paintBankrollBalance(bank.querySelector('[data-bankroll-counter]'));
}
function renderTable(tableBootProbe){expansionHost?.checkAudio();dartsMount?.destroy();dartsMount=null;if(!conductAllowed()||cloudRestoring||surveyViewActive())return;if(!PG){$('#app').innerHTML='<div class="panel"><h2>The player-level module is missing.</h2><p>Keep progression.js next to the source files, or open the complete standalone HTML.</p></div>';return}if(!E){$('#app').innerHTML='<div class="panel"><h2>The engine is missing.</h2><p>Keep engine.js next to index.html, or open the standalone HTML file.</p></div>';return}petSyncProfile();if(profile&&petBanActive()){document.body.classList.add('pet-banned');const banHtml=petBanScreenHTML();if(banHtml&&$('#app'))$('#app').innerHTML=banHtml;return;}document.body.classList.remove('pet-banned');syncPotionClockIfNeeded();syncLevel20Polish();syncLevel34Shine();document.body.classList.toggle('reduced-motion',!motionPreference());document.body.classList.toggle('blackjack-table-open',page==='home'&&tab==='blackjack'&&blackjackUnlocked());document.body.classList.toggle('darts-table-open',page==='home'&&tab==='darts');document.body.classList.toggle('food-bar-open',isFoodBarOpen());const readinessNotice=$('#faucet-ready-notice');if(readinessNotice?.closest('#frenzy-meter')){readinessNotice.classList.remove('frenzy-inline-notice');document.body.append(readinessNotice)}projectTableMarkup(manualRestorationBanner()+(playerLevel()>=31?'<nav class="fullscreen-toolbar" aria-label="Window controls">'+btn('Fullscreen','enter-fullscreen','ghost small')+btn('Exit fullscreen / minimize','exit-fullscreen','ghost small',false,'title="Returns to the browser. A webpage cannot minimize your OS window."')+'</nav>':'')+(page==='home'?(tab==='decks'?'<div data-streak-entry="home">'+(dailyStreak?.homeHTML()||'')+'</div>':'')+renderHome():renderGame()));paintViewVisibility();const progressPainted=refreshProgressPresentation();refreshDeckModal();decorateMoney($('#app'));movingPanels?.refresh();settlePackView();expansionHost?.mounted();if(page==='home'&&tab==='darts'&&dartsActions)dartsMount=window.BODartsUI.mount($('#darts-table'),dartsActions,toast);window.BONativePlayerXP.bindDisclosures($('#app'),'details:not(.darts-rules):not(.bo-optional-help)>summary','app:native-disclosure');if(!progressPainted)paintExpansionBars();mountGoldOffers();tutorialView?.paint();bindPlayingEmeraldRoadmap();bindHandSelectionView();try{window.BOWorldMap?.sync?.();}catch(_){}if(tableBootProbe===tableBoot)return true;}
 function bindPlayingEmeraldRoadmap(){
  const level=playerLevel(),portrait=window.BOEmeraldPortrait;if(level<10||!portrait||page!=='home')return;
  const photos=document.querySelectorAll('#app [data-playing-portrait="true"] .emerald-framed-portrait,#app .strict-portrait .emerald-framed-portrait,#app .darts-portrait .emerald-framed-portrait'),slotsPhoto=$('#app .slots-companion-photo');
  if(!photos.length&&!slotsPhoto)return;
  const pet=ER.progress(profile,level);if(!pet.unlocked)return;
  const tier=committedPetTier(),higher=portrait.evolved(pet.level,level,tier);
  for(const photo of photos){
   portrait.update(photo,pet.level,level,tier);
   if(!photo.closest('[data-playing-portrait="true"]'))continue;
   let b=photo.closest('.emerald-playing-roadmap');
   if(!b){b=document.createElement('button');b.type='button';b.className='emerald-playing-roadmap';b.dataset.emeraldRoadmap='photo';photo.replaceWith(b);b.append(photo);b.addEventListener('click',event=>window.BONativePlayerXP.handle(event,openEmeraldRoadmap,{owner:'emerald-playing-roadmap',sourceWindow:window}));}
   const label=portrait.label(pet.level,level,tier);b.setAttribute('aria-label',higher?portrait.roadmapLabel(label):label+', view Emerald’s own roadmap');
  }
  if(!higher)return;
  const name=portrait.name(pet.level,level,tier);
  // Only existing seat/speaker labels: speech leaves, grammar and authority are untouched.
  for(const node of document.querySelectorAll('#app .blackjack-identity h2,#app .chill-companion h2,#app .poker-companion h2,#app .strict-portrait + h2,#app .slots-companion h2'))if(node.textContent==='Emerald')node.textContent=name;
  if(slotsPhoto){slotsPhoto.src='smaragdos-portrait.png';slotsPhoto.alt=name;}
 }
 function openEmeraldRoadmap(){
 if(playerLevel()<10||!window.BOEmeraldRoadmap||surveyViewActive()||!$('#overlay').hidden)return false;const state=emeraldPublicState();if(state.pet?.unlocked!==true||state.suspended||state.protected)return false;
 const source=document.activeElement?.dataset?.emeraldRoadmap==='progress'?'progress':'photo',progress=emeraldActions.status().progress;
  const name=companionIdentityName();modal(name+'’s own roadmap',window.BOEmeraldRoadmap.html(progress,declaredEmeraldWins()));
 if($('#overlay').hidden)return false;emeraldRoadmapFocus=source;return true;
}
// Read-only modal cosmetics: canonical PROFILE only, never RUN or action controllers.
function renderDialogEmerald(){
 const body=$('#dialog-body');if(!body)return null;const previous=body.querySelector('#emerald-dialog-slot');if(!viewAllowed('emeraldPanel')){previous?.remove();return null;}
 try{
  const EP=window.BOEmeraldProgress,ES=window.BOEmeraldSurvey,overlay=$('#overlay');
  if(!EP?.validate||!EP?.progress||!ES?.render||!profile||page==='home'&&tab==='blackjack'||!overlay||overlay.hidden||!slotChosen||saveReadBlocked||conductPaused||slotBusy||customImageBusy||cloudRestoring||cloudBusy||cloudPending||cloudRecoveryView||surveyViewActive()||body.querySelector('.save-slot-scope,#cloud-account')){previous?.remove();return null}
  const client=cloudClient?.status();if(client?.pending||client?.recovery?.active){previous?.remove();return null}
  const identity=emeraldIdentity(),pg=Object.getOwnPropertyDescriptor(profile,'progression'),level=pg&&'value'in pg&&pg.value&&Object.getOwnPropertyDescriptor(pg.value,'level'),ledger=Object.getOwnPropertyDescriptor(profile,'emerald');
  if(!identity||!level||!('value'in level)||!Number.isInteger(level.value)||level.value<39||level.value>100||!ledger||!ledger.enumerable||!('value'in ledger)){previous?.remove();return null}
   EP.validate(ledger.value);const progress=EP.progress(ledger.value,level.value),tier=committedPetTier(),portrait=window.BOEmeraldPortrait,key=JSON.stringify([identity,level.value,progress,tier]);
  if(previous?.dataset.emeraldPresentation===key){const stage=previous.querySelector('.emerald-survey-companion');presentDialogSpeech(stage);return stage}
  const oldDetails=previous?.querySelector('details'),wasOpen=oldDetails?.open===true,hadFocus=oldDetails?.querySelector('summary')?.contains?.(document.activeElement)===true,originalMap=previous?null:body.querySelector('.emerald-roadmap');previous?.remove();
  const slot=document.createElement('div');slot.id='emerald-dialog-slot';slot.className='emerald-dialog-slot';slot.dataset.emeraldPresentation=key;
   const stage=ES.render(document,slot,{level:level.value,progress},null);if(!stage)return null;stage.id='emerald-dialog-companion';stage.setAttribute('aria-label',portrait.name(progress.level,level.value,tier));portrait.update(stage.querySelector('.emerald-framed-portrait'),progress.level,level.value,tier);if(portrait.evolved(progress.level,level.value,tier))stage.querySelector('summary')?.setAttribute('aria-label',portrait.roadmapLabel(portrait.label(progress.level,level.value,tier)));const speech=stage.querySelector('.emerald-survey-speech');if(speech)speech.textContent='I’m here while you take a look around.';
  const details=stage.querySelector('details');if(originalMap){stage.querySelector('.emerald-survey-roadmap').replaceChildren(originalMap);details.open=true}else if(details)details.open=wasOpen;
  // In Levels only, the header rank stays ahead of the companion.
  const rank=body.firstElementChild;if(rank?.classList.contains('levels-ranks'))rank.after(slot);else body.prepend(slot);presentDialogSpeech(stage);if(hadFocus)stage.querySelector('summary')?.focus({preventScroll:true});return stage;
 }catch(_){previous?.remove();return null}
}
function compactSettings50(){if(playerLevel()<50||!document.querySelector('#dialog-body #power-settings-controls'))return;const root=$('#dialog-body'),notes=[...root.querySelectorAll(':scope > p.build-note')].filter(p=>!p.children.length&&(/^(Level 17 |Audio starts after a tap\.)/.test(p.textContent)));if(!notes.length)return;const details=document.createElement('details'),summary=document.createElement('summary');details.className='settings-background-notes';summary.dataset.i18n='settings.backgroundNotes';summary.textContent='Game notes · luck and audio';details.append(summary,...notes);root.append(details)}
function modal(title,html,nameSource=null,onMount=null,repairNavigation=false,freshSheet=false){if(cloudRestoring||surveyViewActive()||movingPanels?.status().editing)return;expansionHost?.cancelAudio();clearMaximumDialog();discardCardPresentation();chillActions?.resetObservation();invalidateProgressTransfer();if(typeof passiveMoneyController!=='undefined')passiveMoneyController?.resetObservation(freshSheet&&E.kartOpen(run)?'kart-fresh-sheet':undefined);closeCloud();settingsSaveBinding=settingsDealBinding=viewSettingsBinding=null;syncLevel20Polish();lastFocus=document.activeElement;const titleNode=$('#dialog-title');titleNode.removeAttribute('data-i18n');titleNode.removeAttribute('data-i18n-params');titleNode.textContent=title;if(['authored-name','authored-message'].includes(nameSource?.kind)&&typeof nameSource.source==='string'&&window.BOI18nCatalogs?.['en-US']?.[nameSource.key]===nameSource.source&&(nameSource.source===title||(nameSource.kind==='authored-message'&&title===i18n?.t(nameSource.key,nameSource.params||{})))){titleNode.setAttribute('data-i18n',nameSource.key);if(nameSource.params)titleNode.setAttribute('data-i18n-params',JSON.stringify(nameSource.params))}const body=$('#dialog-body');body.innerHTML=html;/* Lead with the existing Levels rank, before the roadmap. */const rank=body.lastElementChild;if(rank?.classList.contains('levels-ranks'))body.prepend(rank);refreshMusicStatus();for(const p of $('#dialog-body').querySelectorAll('.collection-entry > p:not(.effect-description)')){if(p.children.length)continue;p.classList.add('effect-description');p.innerHTML=descriptionHTML(p.textContent)}decorateMoney($('#overlay'));$('#overlay').hidden=false;market?.viewChanged();stageDObservationBarrier();paintStageD();compactSettings50();bindViewOptions();onMount?.();window.__boBrowserFPSCounter?.refreshSettings();if($('#language-settings'))bindLanguageSettings();if($('#faucet-cooldown-settings'))bindFaucetUiSettings();i18n?.apply($('#overlay'));if(typeof renderDialogEmerald==='function')renderDialogEmerald();window.BONativePlayerXP.bindDisclosures($('#dialog-body'),'details:not(.darts-rules):not(.bo-optional-help)>summary','app:dialog-disclosure');$('.sheet').scrollTop=0;$('.sheet').focus({preventScroll:true});if(repairNavigation!==true)emerald?.update()}
function closeModal(){if(cloudRestoring)return;if(nativeCoreProjection){nativeCoreProjection.uiEffects.push(()=>closeModal());return;}if(maximumChoiceContext)acknowledgeMaximum();clearMaximumDialog();queueMicrotask(showMaximumLevel);surveys?.dismissScreen?.();invalidateProgressTransfer();if(typeof passiveMoneyController!=='undefined')passiveMoneyController?.resetObservation();settingsSaveBinding=settingsDealBinding=viewSettingsBinding=null;pendingRankStart=null;usernameContext=null;slotRenameContext=null;languageContext=null;pendingAbandonRun=null;closeCloud();pendingRunReplacement=null;suppressClickUntil=0;suppressedCardId=null;$('#overlay').hidden=true;$('#dialog-body').innerHTML='';market?.viewChanged();stageDObservationBarrier();paintStageD();updatePassiveMoneyButton();const returnToEmerald=typeof emeraldRoadmapFocus!=='undefined'?emeraldRoadmapFocus:null;if(returnToEmerald){emeraldRoadmapFocus=null;emerald?.update();const replacement=document.querySelector('[data-emerald-roadmap="'+returnToEmerald+'"]');if(replacement){replacement.focus({preventScroll:true});return}}if(lastFocus?.isConnected)lastFocus.focus()}
function inspectCard(id,context){
 const c=(context==='hand'?run?.hand:run?.cards)?.find(c=>String(c.id)===String(id));if(!c)return;
 if(c.faceDown||context==='deck'&&deckHiddenIds().has(String(c.id))){modal('Face-down card','<p>This Boss has hidden the card. Its rank, suit and modifiers stay hidden until it is revealed.</p>');return;}
 const layers=E.sagaCardLayers(c),inHand=context==='hand',index=run.hand.findIndex(x=>x.id===c.id),group=inHand?E.selectionGroup(run,c.id):[];
 const on=selected.includes(String(c.id)),forced=run.forcedCardId!=null&&group.includes(String(run.forcedCardId)),target=`data-id="${esc(c.id)}" data-run-id="${esc(run._uiId||'')}"`;
 const move=(label,dir)=>btn(label,'move-card','ghost',!E.canMoveHandCard(run,index,index+dir),`${target} data-dir="${dir}"`);
 const toggle=btn((on?'Deselect ':'Select ')+(group.length>1?'chain':'card'),'toggle-inspected','primary',on&&forced,target);
 modal(c.enhancement==='stone'?'Stone':(ranks[c.rank]||c.rank)+' '+(suits[c.suit]||'')+(c.enhancement?' · '+c.enhancement:''),`<div class="inspect-art">${cardHTML(c,'inspect')}</div><p class="effect-description">${descriptionHTML(E.describeCard(c),c)}</p><div class="row">${c.edition?`<span class="meta-badge">${esc(c.edition)}</span>`:''}${c.seal?`<span class="meta-badge">${esc(c.seal)} seal</span>`:''}${c.emeraldLayers?`<span class="meta-badge">Emerald ×${esc(c.emeraldLayers)}</span>`:''}${c.paper?'<span class="meta-badge">Paper</span>':''}${layers.map(layer=>`<span class="meta-badge">${esc(layer)}</span>`).join('')}</div>${c.paper||c.emeraldLayers||layers.length?`<p class="hint">Modifiers: ${E.cardModifierCount(c)} · limit for new layers: ${E.cardModifierCap(playerLevel())}. This limit never strips existing layers.</p>`:''}${group.length>1?`<p class="hint">Wiggler chain: ${group.length} cards select together.${forced?' The Boss requires this chain.':''}</p>`:''}${inHand?`<div class="sheet-actions">${toggle}${move('← Move left',-1)}${move('Move right →',1)}</div>`:''}`);
}
// Presentation only: explicit engine banks, never a dump of instance/private fields.
// Offers without a bank use jokerInstance's initial values, not an owned namesake.
 const jokerMultBanks=new Set(['ride_the_bus','green_joker','double_green_joker','red_card','flash_card','popcorn','spare_trousers','ceremonial_dagger','venipede_joker']);
const jokerChipBanks=new Set(['runner','ice_cream','square_joker','castle','wee_joker','krillistic','mantis']);
const jokerXMultBanks=new Set(['constellation','madness','vampire','hologram','lucky_cat','ramen','campfire','eternal_campfire','glass_joker','hit_the_road','canio','yorick','obelisk']);
function adderHidden(){return Object.entries(E.adderHidden).reduce((mask,[key,bit])=>viewAllowed(key)?mask:mask|bit,0);}
 // The card's live counter line. Reads the value through the engine's own
// scaling table (the exact expression the effect scores with), at paint time,
// and memoises only the rendered string keyed by every input it depends on.

function jokerScaleLine(j,context){
  if(!E.jokerScaling)return null;
  const owned=context==='owned';
  /* the collection is reachable with no run open: the base value still comes from
     the same table, so the entry quotes the counter the Joker starts with. */
  const src=run||EMPTY_RUN;
  const runScale=typeof E.jokerRunScaling==='function'?E.jokerRunScaling(src,j.id):null;
  const startScale=!owned&&typeof E.jokerRunScaling==='function'?E.jokerRunScaling(EMPTY_RUN,j.id):null;
  let counter=Number.isFinite(j.counter)?j.counter:(owned?null:E.jokerCounterStart?E.jokerCounterStart(src,j.id):null);
  if((counter===null||counter===undefined)&&(runScale||startScale))counter=owned?runScale.counter:0;
  if(counter===null||counter===undefined)return null;
  let view=null;try{view=E.jokerScaling(src,{id:j.id,counter,edition:j.edition})}catch(_){view=null}
  if(!view)view=owned?runScale:startScale;
  /* A per-card Joker pays inside the card loop, not as a standing value, so the
     tile quotes one card's worth from the same map the switch reads. */
  if(!view&&E.perCardJoker&&E.perCardJoker[j.id]){
    const per=E.perCardJoker[j.id];
    view={};
    if(per.chips)view.chips=per.chips;
    if(per.mult)view.mult=per.kind==='state'?per.mult*Math.max(1,src.jokers?src.jokers.length:1):per.mult;
    if(per.xmult)view.xmult=per.xmult;
  }
  if(!view)return null;
  /* Compact tile summary: value first, condition in brackets. Every number here
     is read from the same table the effect scores with, on every paint, with no
     stored copy and no cache: a frozen value is impossible. */
  /* A value that is not a finite number is not shown: a blank line beats a
     wrong one, and a missing run field must never print "NaN". */
  const num=n=>fmt(Number(Number(n).toFixed(8))),finite=n=>n!==undefined&&Number.isFinite(Number(n)),parts=[];
  if(finite(view.xmult))parts.push('×'+num(view.xmult)+' Mult');
  if(finite(view.mult))parts.push('+'+num(view.mult)+' Mult');
  if(finite(view.chips))parts.push('+'+num(view.chips)+' Chips');
  if(finite(view.money))parts.push('$'+num(view.money));
  if(finite(view.handsize))parts.push('+'+num(view.handsize)+' hand size');
  /* A live badge the effect needs on the card (the Mario Kart place, a rank-6
     conversion count). Language-neutral on purpose: P6/8 reads the same in all
     three catalogs and no new English sentence is added here. */
  if(typeof view.note==='string'&&view.note)parts.unshift(view.note);
  if(!parts.length)return null;
  const condition=jokerSummaryCondition(j);
  return parts.join(' · ')+(condition?' ('+condition+')':'');
}
const SUIT_WORD={S:'Spades',H:'Hearts',D:'Diamonds',C:'Clubs'};
const RANK_WORD={2:'Twos',3:'Threes',4:'Fours',5:'Fives',6:'Sixes',7:'Sevens',8:'Eights',9:'Nines',10:'Tens',11:'Jacks',12:'Queens',13:'Kings',14:'Aces'};
const JOKER_CONDITION={stone_joker:'Stone cards',glass_joker:'Glass cards',rocket:'round end',turtle_bean:'hand size',koopa_troopa_joker:'hand size'};
function jokerSummaryCondition(j){
  /* The condition word comes from the same per-card map the scoring switch
     reads, so "+3 Mult (Diamonds)" is the number a Diamond actually pays. */
  const perCard=E.perCardJoker&&E.perCardJoker[j.id];
  if(perCard&&perCard.card)return perCard.card;
  if(j.targetSuit&&SUIT_WORD[j.targetSuit])return SUIT_WORD[j.targetSuit];
  if(Number.isInteger(j.targetRank)&&RANK_WORD[j.targetRank])return RANK_WORD[j.targetRank];
  if(typeof j.targetHand==='string'){
    const row=E.hands&&E.hands[j.targetHand];
    if(Array.isArray(row)&&row[0])return row[0];
    return j.targetHand.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
  }
  return JOKER_CONDITION[j.id]||null;
}
const EMPTY_RUN=Object.freeze({jokers:[],world:{},vouchers:[],deck:[]});
function jokerScaleHTML(j,context){const line=jokerScaleLine(j,context);return line?'<span class="joker-current" aria-hidden="false">'+descriptionHTML(line,j)+'</span>':'';}
function jokerCurrentLines(j,context){
  const owned=context==='owned',active=E.isJokerActive?E.isJokerActive(j):!(j.disabled||j.permanentDisabled),number=n=>fmt(Number(n.toFixed(8))),prefix=owned?(active?'Currently':'Stored'):Number.isFinite(j.counter)?'Offered':'Starts at',suffix=owned&&!active?' · inactive':'',lines=[];
  if(j.id==='blueprint'||j.id==='brainstorm'){
    if(!owned)return ['Copy target depends on your Joker order after acquisition.'];
    if(!E.copyInfo)return [];
    const info=E.copyInfo(run,j.uid),target=run.jokers.find(x=>x.uid===info.terminalTargetUid),last=run.jokers.find(x=>x.uid===info.path.at(-1));
    if(info.status==='compatible'&&target)return ['Currently copying '+info.terminalName,...jokerCurrentLines(target,'owned').map(s=>s.replace(/^Currently /,'Copied effect: '))];
    if(info.status==='incompatible')return ['Cannot copy '+(info.terminalName||'this target')+' · incompatible ability'];
    if(info.status==='disabled')return ['Copy inactive: '+(last?jokerDef(last).name:'target')+' is disabled or expired'];
    return [info.status==='cycle'?'Copy inactive: copy loop':'Copy inactive: no target at the end of the copy chain'];
  }
  if(j.id==='oops_all_sixes'){
    if(!owned)return ['Each active copy: ×2 listed probabilities'];
    const info=E.probabilityInfo?.(run);return info?[...(info.playerLuckMultiplier>1||info.potionLuckMultiplier>1?['Each active copy: ×2 listed probabilities']:[]),'Currently ×'+probabilityNumber(info.multiplier)+' listed probabilities'+(info.playerLuckMultiplier>1||info.potionLuckMultiplier>1?' total':'')+' · '+info.activeOops+' active Oops '+(info.activeOops===1?'copy':'copies')+(info.playerLuckMultiplier>1?' · +25% player luck':'')+(info.potionLuckMultiplier>1?' · ×2 Luck Potion':'')]:[];
  }
  switch(j.id){
   case 'lucky_joker': {const pct=owned?E.probabilityInfo(run).luckyBonusPercent:10;lines.push((owned?'Combined active Lucky Joker bonus: +':'Adds +')+pct.toFixed(2)+'% listed luck');break;}
   case 'cinema_night': if(owned&&(run.cinemaVouchers||[]).length)lines.push(run.cinemaVouchers.length+' voucher encore(s) saved for later shops');break;
   case 'binary_joker':lines.push(owned?'Your target: '+j.binaryTarget.toString(2).padStart(4,'0')+' · +'+Math.max(1,j.binaryTarget)+' Chips on a match'+suffix:'The seeded target is assigned on acquisition.');break;
   case 'beetle_joker':if(owned){const n=run.stats?.scoredSixes??0;lines.push(prefix+' +'+number(n/10)+' Mult · '+number(n)+' physical scoring 6s this run'+suffix);}break;
   case 'seanced_joker':if(owned){const n=run.stats?.spectralsUsed??0;lines.push(number(n)+' Spectrals used · '+(n>=10?'+1 offered option in Spectral packs':'unlocks at 10 used')+suffix);}break;
   case 'super_critical_joker':if(owned){const info=E.probabilityInfo(run);lines.push('Current super-CRIT chance on a non-crit card: '+probabilityNumber(info.superCritEffective*100)+'%'+suffix);}break;
   case 'adder':if(owned&&run.phase==='play')lines.push('Pre-play table total ÷ 1,000,000: '+E.adderChips(run,adderHidden()).toLocaleString('en-US',{maximumFractionDigits:8})+' Chips'+suffix);break;
  }
  const evolutionSuits={gluttonous_joker:['clubs','Clubs','first scoring Club retriggers'],lusty_joker:['hearts','Hearts','first scoring Heart gives ×1.5 Mult'],greedy_joker:['diamonds','Diamonds','first scoring Diamond gives +$2 Bank'],wrathful_joker:['spades','Spades','first scoring Spade gives +30 Chips']};
  if(owned&&Object.prototype.hasOwnProperty.call(evolutionSuits,j.id)){const [key,suit,effect]=evolutionSuits[j.id],evo=E.validateJokerEvolution(j)?E.evolutionInfo(j):null;lines.push(!evo?'Evolution save needs attention; progress is not changed.':evo.evolved?'Evolved · 50/50 '+suit+' · '+effect+' once each hand'+suffix:'Evolution · '+evo[key]+'/50 physical scoring '+suit+' this run · at 50, '+effect+' from NEXT hand'+suffix);}
  if(j.id==='drivers_license'&&owned)lines.push('Currently '+(run?.cards||[]).filter(c=>!!c.enhancement||c.paper===true).length+'/16 enhanced cards'+suffix);
  const scaleLine=jokerScaleLine(j,context);
  if(scaleLine)lines.push(scaleLine);
  // Non-scoring clocks retain their real units instead of becoming fake Mult.
  if(Number.isFinite(j.counter))switch(j.id){
    case 'boss_disabling_joker':if(owned)lines.push(j.counter>0?number(j.counter)+' Boss '+(j.counter===1?'clear':'clears')+' before it expires'+suffix:'Not armed yet · rolls when you enter a Boss Blind'+suffix);break;
    case 'high_quality_water':if(owned)lines.push(number(j.counter)+' committed '+(j.counter===1?'hand':'hands')+' before it expires'+suffix);break;
    case 'seltzer':lines.push(number(j.counter)+' played '+(j.counter===1?'hand':'hands')+' of retriggers remaining'+suffix);break;
    case 'loyalty_card':{const left=6-j.counter%6;lines.push('Next ×4 Mult in '+number(left)+' played '+(left===1?'hand':'hands')+suffix);break;}
    case 'invisible_joker':lines.push(j.counter>=2?'Ready to copy on sale if another Joker and space are available'+suffix:number(j.counter)+' / 2 winning rounds before sale can copy a Joker'+suffix);break;
  }
  if(j.id==='yorick'&&Number.isFinite(j.discarded))lines.push(number(j.discarded)+' / 23 cards discarded toward next multiplier increase');
  const suitNames={S:'Spades',H:'Hearts',D:'Diamonds',C:'Clubs'},whichSuit=suitNames[j.targetSuit],rank=Number.isInteger(j.targetRank)&&j.targetRank>=2&&j.targetRank<=14?(ranks[j.targetRank]||j.targetRank):null;
  if(j.id==='the_idol'&&rank&&whichSuit)lines.push('Current target: '+rank+' of '+whichSuit+' ('+suits[j.targetSuit]+')');
  else if(['castle','ancient_joker'].includes(j.id)&&whichSuit)lines.push('Current target: '+whichSuit+' ('+suits[j.targetSuit]+')');
  else if(j.id==='mail_in_rebate'&&rank)lines.push('Current target: '+rank);
  else if(j.id==='to_do_list'&&handNames[j.targetHand])lines.push('Current target: '+handNames[j.targetHand]);
  if(owned&&j.id==='cataquack')lines.push(prefix+' +'+number(5*(j.counter||0))+' Mult'+suffix);
  if(owned&&j.id==='coin_coffer')lines.push('Stored sale premium: '+sagaSaleTender(E.cofferCoins(j)/2));
  if(owned&&j.id==='swoop')lines.push('Current sell value: '+sagaSaleTender(E.sellValue(j)));
  // Only these simple, owned live formulas are projected. Shelf/catalog objects
  // must not borrow current owned totals or pretend to occupy a future slot.
  if(owned&&active)switch(j.id){
    case 'big_spender':lines.push('Currently +'+number(Math.floor(Math.max(0,-run.money)/5))+' Mult');break;
    case 'joker_stencil':lines.push('Currently ×'+number(Math.max(1,E.summary(run).jokerSlots-run.jokers.length+run.jokers.filter(x=>x.id==='joker_stencil'&&(E.isJokerActive?E.isJokerActive(x):!x.disabled)).length))+' Mult');break;
    case 'egg':case 'bat_joker':if(E.sellValue)lines.push('Current sell value: '+(j.sagaSale?sagaSaleTender(E.sellValue(j)):'$'+number(sellPrice(j))));break;
    case 'bank_interest':if(run.phase==='cashout'&&[2,3].includes(run.metaCashoutInterest?.version))lines.push('Current bill: '+(run.metaCashoutInterest.bankDouble?'Bank doubling included':'no Bank doubling'));break;
     case 'dialga':if(run.phase==='cashout'&&run.metaCashoutInterest?.version===3)lines.push('Current bill: ×2 Money Interest total, including Bank=Interest');break;
     case 'ad_watcher':lines.push('Currently +'+number(3*j.adsWatched)+' Mult · '+number(j.adsWatched)+' completed local ads');break;
    case 'hot_dog':lines.push('Combined Food benefit boost: +'+number(25*run.jokers.filter(x=>x.id==='hot_dog'&&E.isJokerActive(x)).length)+'% before rounding');break;
  }
  return lines;
}
function jokerCurrentHTML(j,context){return jokerCurrentLines(j,context).map(s=>'<p class="joker-current effect-description">('+descriptionHTML(s)+')</p>').join('')}
function mothimAttackHTML(j,index){if(j.id!=='mothim')return '';const ready=!!j.uid&&!!E.canMothimAttack?.(run,index);return `<section class="mothim-attack-panel">${btn('Attack Boss · −1 HP','mothim-attack','primary',!ready,`data-index="${index}" data-uid="${esc(j.uid||'')}" data-run-id="${esc(run._uiId)}"`)}<p>Manual only: spend 1 HP to disable this Boss ability, not win the Blind. At 0 HP, Mothim sells itself for its normal sell value.</p>${ready?'':'<p class="mothim-attack-unavailable">Requires an active Mothim and an active Boss Blind whose ability is not already disabled.</p>'}</section>`}
function sagaSaleTender(dollars){return E.kartLive(run)?kartCoinText(dollars*2):'$'+dollars.toFixed(Number.isInteger(dollars)?0:2);}
// Displayed sale price only: Excellent rank adds its 25% to the quote and the
// plain payout, never to the native Bat/coffer/saga values.
function sellPrice(j){return E.sellPrice?E.sellPrice(run,j):E.sellValue(j);}
function sagaSaleUnavailable(j){return (E.isSagaJoker(j.id)||j.sagaSale||j.sagaCoffer)&&(E.kartGrid(run)||!['select','play','shop','pack'].includes(run.phase));}
function jokerSellLabel(j){
 if(!E.isSagaJoker(j.id)&&!j.sagaSale&&!j.sagaCoffer)return '$'+(E.sellValue?sellPrice(j):'?');
 if(sagaSaleUnavailable(j))return E.kartGrid(run)?'available after GO':'unavailable here';
 const worth=E.sellValue(j)+1.5*E.honeyStock(j);
 return (E.kartLive(run)&&worth>0?'up to ':'')+sagaSaleTender(worth);
}
const honeyControls=new WeakMap();
function honeySaleHTML(j,ownerData){
 if(j.id!=='stingby')return '';
 const units=E.honeyStock(j),batch=j.sagaHoney?.batch,kart=E.kartLive(run),ready=units>0&&E.canSellHoney(run,j.uid,units,batch);
 const quote=E.kartGrid(run)?'available after GO':(kart?'up to ':'')+sagaSaleTender(units*1.5);
 return `<section data-i18n-skip><p>Honey stock: <b>${fmt(units)}</b>. Each Honey sells for ${kart?'3 race coins':'$1.50 outside a race or 3 live race coins'}.</p>${units?`${btn('Sell Honey · '+quote,'sell-honey','primary',!ready,`${ownerData} data-tender="${kart?'race':'bank'}" data-units="${units}" data-batch="${batch}"`)}<p class="hint">Selling Stingby includes its Honey. ${kart?'Purse cap applies.':''}</p>`:''}</section>`;
}
function bindHoneyControl(j){
 const el=$('#dialog-body [data-action="sell-honey"]');
 if(el&&!el.disabled&&j.id==='stingby'&&el.dataset.uid===j.uid)honeyControls.set(el,Object.freeze({run,id:j.uid,units:E.honeyStock(j),batch:j.sagaHoney.batch,kart:E.kartLive(run)}));
}
function assertHoneyControl(el){
 const source=honeyControls.get(el);
 if(!source||source.run!==run||$('#overlay').hidden||$('#dialog-body [data-action="sell-honey"]')!==el||run._uiId!==el.dataset.runId||source.id!==el.dataset.uid||String(source.units)!==el.dataset.units||String(source.batch)!==el.dataset.batch||source.kart!==E.kartLive(run)||el.dataset.tender!==(source.kart?'race':'bank')||!E.canSellHoney(run,source.id,source.units,source.batch))throw Error('Honey stock or sale window changed. Inspect Stingby again.');
 return source;
}
function sellHoneyFromControl(el){
 const frame=nativeCoreProjection,source=frame?.honey;
 if(!source||frame.honeyElement!==el||source!==honeyControls.get(el)||source.run._uiId!==run._uiId||source.kart!==E.kartLive(run))throw Error('Use the original trusted Sell Honey control.');
 return act(()=>{E.sellHoney(run,source.id,source.units,source.batch);closeModal();},'',{action:'sell-honey'});
}
function inspectJokerControl(el){
  if(!el.isConnected||!run||el.dataset.context==='owned'&&(!el.dataset.jokerUid||String(run._uiId||'')!==el.dataset.runId))return;
  return inspectJoker(Number(el.dataset.joker),el.dataset.context,el.dataset.jokerUid);
 }
 function inspectJoker(index,context,uid){
 /* Amber Acorn: the sheet is part of the surface, so a face-down Joker opens a
    mask. Nothing from the card may reach the sheet, its title or the a11y tree. */
 const maskedSheet=(j,index)=>{
   if(!(context==='owned'&&j&&j.faceDown===true))return false;
   modal('Face-down Joker',`<div class="inspect-art"><div class="joker-card face-down" aria-hidden="true"><span class="joker-back">?</span></div></div><p class="effect-description">This Joker is face down. Amber Acorn shuffled your Jokers; it still scores normally.</p>`);
   return true;
 };
 let j;if(context==='owned'){if(uid!==undefined)index=run.jokers.findIndex(x=>String(x.uid)===uid);j=run.jokers[index];}else if(context==='shop')j=run.shop?.items[index];else if(context==='pack')j=run.pack?.choices[index];if(!j)return;if(maskedSheet(j,index))return;const d=jokerDef(j),art=jokerHTML(j,index,'inspect');const ownerData=`data-uid="${esc(j.uid||'')}" data-run-id="${esc(run._uiId||'')}"`;modal(d.name,`<div class="inspect-art">${j.id==='mothim'?'<div class="mothim-inspect">'+mothimHealthHTML(j)+art+'</div>':art}</div><p class="effect-description">${descriptionHTML(d.description||j.description,j)}</p>${j.permanentDisabled?'<p class="inline-note">Expired Perishable: its ability is permanently inactive.</p>':j.disabled?'<p class="inline-note">Disabled for this Blind: its scoring ability is inactive.</p>':''}${j.eternal?'<p class="inline-note">Eternal: cannot be sold or destroyed.</p>':''}${j.perishable?`<p>Perishable: ${esc(j.perishTally||0)} played rounds before the ability expires.</p>`:''}${j.rental?'<p>Rental: costs $3 at the end of each played round, even if disabled or out of money.</p>':''}${Number.isInteger(profile.jokerStakeWins[j.id])?`<p>Highest previous win: ${esc(viewName(stakeList()[profile.jokerStakeWins[j.id]]?.name||'White Stake'))}.</p>`:''}<span class="meta-badge">${esc(d.rarity||'Joker')}</span>${j.edition?`<span class="meta-badge">${esc(j.edition)}</span>`:''}${jokerCurrentHTML(j,context)}${context==='owned'?`${mothimAttackHTML(j,index)}${honeySaleHTML(j,ownerData)}<div class="sheet-actions">${btn('← Move left','move-joker','ghost',index===0,`data-index="${index}" data-dir="-1" ${ownerData}`)}${btn('Move right →','move-joker','ghost',index===run.jokers.length-1,`data-index="${index}" data-dir="1" ${ownerData}`)}${btn(j.eternal?'Eternal · cannot sell':'Sell · '+jokerSellLabel(j),'sell-joker','danger',!!j.eternal||!!sagaSaleUnavailable(j),`data-index="${index}" ${ownerData}`)}</div><p class="hint">Moving changes order. Selling is permanent for this run.</p>`:''}`,window.BOI18nAuthored?.parameter(d.name),context==='owned'?()=>bindHoneyControl(j):null)}
function ownedJokerIndex(el){
  if(!el.dataset.uid||!run||String(run._uiId||'')!==el.dataset.runId)throw Error('The run changed. Inspect the Joker again.');
  const index=run.jokers.findIndex(j=>String(j.uid)===el.dataset.uid);if(index<0)throw Error('That Joker is no longer owned.');return index;
 }
  function attackMothim(el){
  if(E.kartOpen(run)&&!nativeCoreProjection){toast('Reopen Mothim in the current writable race. No attack was made.');return false;}
  const uid=el.dataset.uid,runId=el.dataset.runId;let attacked=false,sold=false,bossName='Boss';
 const saved=act(()=>{
  // Index is presentation only. Resolve the same physical card again at commit,
  // and reject a stale sheet from a replaced run even if its UIDs were reused.
  if(!uid||!run||run._uiId!==runId)throw new Error('Your run changed. Inspect Mothim again.');
  const index=run.jokers.findIndex(j=>String(j.uid)===uid);if(index<0||run.jokers[index].id!=='mothim')throw new Error('This Mothim is no longer owned. Inspect your current Jokers.');
  if(!E.mothimAttack)throw new Error('Mothim attacks are unavailable in this engine.');
   bossName=safeBlind().name;E.mothimAttack(run,index);attacked=true;
   const actualIndex=run.jokers.findIndex(j=>String(j.uid)===uid);sold=actualIndex<0;
   nativeCoreUI(()=>{if(sold)closeModal();else inspectJoker(actualIndex,'owned');});
  },'use',{action:'mothim-attack'});
  const feedback=()=>{
   if(attacked&&saved&&storageOK){toast('Mothim attacked '+bossName+' · −1 HP'+(sold?' · auto-sold for its sell value.':'.'));for(const wrapper of document.querySelectorAll('.mothim-owned'))if(wrapper.dataset.mothimUid===uid)wrapper.querySelector('.mothim-health')?.classList.add('mothim-hit');$('#dialog-body .mothim-health')?.classList.add('mothim-hit')}
   else if(attacked&&!storageOK)toast('Mothim attacked, but saving is unavailable. Keep this page open; progress may not survive reload.');
  };
  if(nativeCoreProjection){if(!saved)return false;const finish=nativeCoreProjection.finish;nativeCoreProjection.finish=()=>{finish();feedback();};return true;}
  feedback();
 }
function inspectConsumable(i){const c=run.consumables[i];if(!c)return;modal(c.name,`<div class="pack-glyph" style="text-align:center">${c.type==='planet'?'☀':c.type==='rune'?runeGlyph(c.id):'☽'}</div><p class="effect-description">${descriptionHTML(c.description,c)}</p><p class="inline-note">${selected.length?selected.length+' card(s) currently selected as targets.':'If this card needs targets, close this sheet and select cards in your hand first.'}</p><div class="sheet-actions">${btn('Use '+esc(viewName(c.name)),'use-consumable','primary',false,`data-index="${i}"`)}${btn('Sell · $'+(E.sellValue?E.sellValue(c):'?'),'sell-consumable','danger',false,`data-index="${i}"`)}</div>`,window.BOI18nAuthored?.parameter(c.name))}
function help(){modal('The rules of the table',`<p class="bo-copy-short">Beat each blind before you run out of hands. Score = Chips × Mult.</p><p class="bo-copy-full">${viewCopy("uiC.help.goalStart","Score enough points before your hands run out. A run has")} <b>${viewCopy("uiC.help.goalBlinds","8 Antes × 3 blinds")}</b>${viewCopy("uiC.help.goalEnd",": Small, Big and Boss. Beat Ante 8's Boss to win.")}</p><ol><li>${viewCopy("uiC.help.select","Tap 1–{limit} cards, then",{limit:selectionLimit()})} <b>${viewCopy("uiC.help.play","Play hand")}</b>. ${viewCopy("uiC.help.scoringCards","Only cards belonging to the poker hand normally score.")}</li><li>${viewCopy("uiC.help.discard","Discard up to {limit} cards at a time to look for a better hand.",{limit:selectionLimit()})}</li><li>${viewCopy("uiC.help.score","Score =")} <b>${viewCopy("uiC.help.formula","Chips × Mult")}</b>. ${viewCopy("uiC.help.planets","Planets level up hands; Jokers change how you score.")}</li><li>${viewCopy("uiC.help.shop","After a win, cash out and improve your deck at the shop. Skipping Small/Big trades the round and shop for a tag.")}</li><li>${viewCopy("uiC.help.bosses","Bosses have special rules. Read them before committing.")}</li></ol>${viewOptionalHelp('Controls and scoring order',`<p><b>${viewCopy("uiC.help.controlsLabel","Controls:")}</b> ${viewCopy("uiC.help.controls","Tap a Joker to inspect. Hold a playing card for its details. Use the inspection sheet's arrows to reorder. Press I on a focused card to inspect it. Sort buttons reorder your hand.")}</p><p><b>${viewCopy("uiC.help.orderLabel","Scoring order:")}</b> ${viewCopy("uiC.help.order","before-play effects → scoring cards and their retriggers → held-in-hand effects → independent Jokers. +Mult before ×Mult helps only when the effects share a timing window.")}</p>`)}<p><b>${viewCopy("uiC.help.audioLabel","Audio:")}</b> ${viewCopy("uiC.help.audio","The first tap enables original lounge music and card/scoring sounds. Tap the music button or press M to mute; Settings has separate music/effects controls and volume sliders. There are no audio downloads.")}</p><p><b>${viewCopy("uiC.help.potionsLabel","Potions · Level 12:")}</b> ${viewCopy("uiC.help.potions","Store two bottles, with only one active effect for exactly 120 real seconds. Inspecting never drinks. An explicit confirmation is required, including replacement. Boss drops start at 1 in 10 and cap at 50% with luck; Boss Disabler stays fixed at 1 in 20. Timers and Gaming HP persist through reload and new runs.")} <button class="btn ghost small" data-potion-action="guide">${viewCopy("uiC.help.potionGuide","How to Use · all 16 potion effects")}</button></p><p><b>${viewCopy("uiC.help.saveLabel","Save:")}</b> ${viewCopy("uiC.help.save","Progress and statistics save automatically in this browser. Download/export a backup in Settings. This is a single-player, local-first foundation—not multiplayer or an official Balatro product.")}</p>${['file:','content:'].includes(location.protocol)?'<p class="hint">'+viewCopy("uiC.help.fileHint","Downloaded-file previews use browser-dependent storage. Export backups and use the same hosted URL for reliable continuation.")+'</p>':''}`,viewTitle("uiC.help.title","The rules of the table"))}
function ipadHelp(){const helper=window.BOPWA;modal('Play on iPad',helper?helper.installInstructionsHTML():`<p>Open the hosted game in Safari, then Share → Add to Home Screen. A downloaded Telegram/Files HTML preview may not execute the game. Hosting still requires a parent or guardian's approval.</p>`)}
function resetProgressPrompt(){if(!viewAllowed('resetProgress'))return;const id=slotStore.read().active;modal('Reset Slot '+id+'?',`<p>This permanently empties the active Slot ${id}: its run, player XP and levels, coins, faucet, Daily Streak, Daily Tasks, Medals, surveys and receipts, potions, statistics, settings and local cloud backup. The other two slots and your cloud account are not changed.</p><p>Export a backup first if you want to keep a copy.</p><label for="reset-confirm-input">Type RESET exactly to confirm</label><input id="reset-confirm-input" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="5" placeholder="RESET"><div class="sheet-actions">${btn('Reset only Slot '+id,'confirm-reset-progress','danger',true,'id="confirm-reset-progress-button"')}${btn('Cancel','settings','ghost')}${btn('Export backup','export','ghost')}</div><p id="save-slot-message" role="status" aria-live="polite"></p>`)}
function resetAllProgress(){if(!viewAllowed('resetProgress'))return;if($('#reset-confirm-input')?.value!=='RESET'){toast('Type RESET exactly before confirming.');return}return changeSlot(slotStore.read().active,true)}
// Manual cloud actions never run from gameplay, timers, login or account switches.

function cloudStatus(){let hasBackup=false;try{hasBackup=!!CS&&localStorage.getItem(CS.BACKUP_KEY)!==null}catch(_){}return {...(cloudClient?.status()||{signedIn:false,user:null,pending:false,revision:0,recovery:{active:false,stage:'none',canVerify:false,user:null}}),busy:cloudBusy,restoring:cloudRestoring,message:cloudMessage||cloudClient?.status().message||'',hasBackup}}
function clearCloudPasswords(){for(const selector of ['#cloud-password','#cloud-new-password','#cloud-confirm-password']){const input=$(selector);if(input)input.value='';}}
function paintCloud(){
 const root=$('#cloud-account');if(!root)return;const s=cloudStatus(),r=s.recovery||{active:false,canVerify:false,user:null},busy=s.busy||s.pending||s.restoring;
 root.setAttribute('aria-busy',String(busy));const identity=$('#cloud-identity');if(identity)identity.textContent=r.active?'Password recovery · existing cloud account left untouched':s.signedIn?'Logged in as '+s.user.email:'Not logged in';
 const status=$('#cloud-status');if(status)status.textContent=s.message||(s.restoring?'Save replaced. Reloading safely…':s.signedIn?'Cloud is manual. Nothing has been uploaded or downloaded automatically.':'Local play works without an account.');
 for(const action of ['signup','login','upload','download','backup','forgot']){const b=root.querySelector('[data-action="cloud-'+action+'"]');if(b)b.disabled=busy||r.active||(['upload','download'].includes(action)&&!s.signedIn)||action==='backup'&&!s.hasBackup;}
 const logout=root.querySelector('[data-action="cloud-logout"]');if(logout)logout.disabled=s.restoring||(!r.active&&!s.signedIn&&!s.busy&&!s.pending);
 const verification=$('#cloud-recovery-verification');if(verification)verification.hidden=!r.canVerify||!!r.user;
 const verify=root.querySelector('[data-action="cloud-recovery-verify"]');if(verify)verify.disabled=busy||!r.canVerify;
 const fields=$('#cloud-recovery-passwords');if(fields)fields.hidden=!r.user;
 const email=$('#cloud-recovery-email');if(email)email.textContent=r.user?.email||'';
 const consent=$('#cloud-recovery-confirm-account');if(consent){if(consent.dataset.user!==r.user?.id){consent.checked=false;consent.dataset.user=r.user?.id||'';}consent.disabled=busy||!r.user;}
 const update=root.querySelector('[data-action="cloud-update-password"]');if(update)update.disabled=busy||!r.user||consent?.checked!==true;
 const complete=$('#cloud-recovery-complete');if(complete)complete.hidden=r.stage!=='complete';
 const cancel=root.querySelector('[data-action="cloud-recovery-cancel"]');if(cancel)cancel.hidden=r.stage==='complete';
 const request=$('#cloud-reset-request');if(request)request.hidden=cloudRecoveryView!=='request'&&(r.canVerify||r.stage==='complete');
 const requestButton=root.querySelector('[data-action="cloud-request-reset"]');if(requestButton)requestButton.disabled=busy;
 for(const selector of ['#cloud-new-password','#cloud-confirm-password']){const input=$(selector);if(input)input.disabled=busy||!r.user;}
 if(fields&&!r.user)clearCloudPasswords();
}
function ensureCloudClient(){if(!CS)throw new Error('Cloud saves are unavailable. Keep cloud-save.js with the game.');if(!cloudClient)cloudClient=CS.createClient({recovery:cloudCallback,onChange:paintCloud});return cloudClient;}
function closeCloud(){if(!$('#cloud-account'))return;const recovery=cloudClient?.status().recovery?.active;cloudSerial++;cloudBusy=false;cloudPending=null;clearCloudPasswords();cloudClient?.cancel();cloudRecoveryView='';if(recovery)cloudMessage=cloudClient.status().message||'Password recovery cancelled. Request a new reset link to try again. Local game progress was not changed.';}
async function cloudTask(fn,{interrupt=false}={}){if(cloudRestoring)return {ok:false,reason:'Reload to finish save replacement.'};if(cloudBusy&&!interrupt)return {ok:false,reason:'Wait for the current account action.'};const serial=++cloudSerial;cloudBusy=true;cloudMessage='';if(!interrupt)cloudPending=null;$('#cloud-confirm')?.replaceChildren();paintCloud();try{const result=await fn();if(serial!==cloudSerial)return {ok:false,cancelled:true};paintCloud();return result;}catch(error){if(serial!==cloudSerial||error.code==='cancelled')return {ok:false,cancelled:true};cloudMessage=error.message||'Cloud action failed. Your local progress is safe.';paintCloud();return {ok:false,reason:cloudMessage};}finally{if(serial===cloudSerial){cloudBusy=false;paintCloud()}}}
function cloudOpen({resume=true}={}){
 if(cloudRestoring)return;if(!CS){toast('Cloud saves are unavailable in this build.');return;}
 const client=ensureCloudClient(),view=cloudRecoveryView;
 if(client.status().recovery.active&&$('#cloud-account')){paintCloud();return;}
 cloudPending=null;
 const request=`<section id="cloud-reset-request"><h3>Request a reset link</h3><p class="cloud-note">If you reloaded or closed a recovery tab, request a new reset link. Recovery links are never saved by the game. Nothing is emailed until you press Send reset link.</p><div class="cloud-credentials"><label for="cloud-reset-email">Email<input id="cloud-reset-email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" inputmode="email" maxlength="320" data-private="true"></label></div><div class="cloud-actions">${btn('Send reset link','cloud-request-reset','primary')}</div></section>`;
 const recovery=`<section id="cloud-recovery" aria-label="Password recovery"><h3>Recover your password</h3><p class="cloud-note">This does not log you in, transfer progress, or change any existing cloud account session. Verify the link's account first, then explicitly confirm it. Reloading or closing this tab discards the link.</p><div id="cloud-recovery-verification">${btn('Verify recovery account','cloud-recovery-verify','primary')}</div><section id="cloud-recovery-passwords" hidden><p>Verified account: <strong id="cloud-recovery-email"></strong></p><label class="cloud-recovery-consent" for="cloud-recovery-confirm-account"><input id="cloud-recovery-confirm-account" type="checkbox" autocomplete="off">I confirm this is the account whose password I want to change.</label><div class="cloud-credentials"><label for="cloud-new-password">New password<input id="cloud-new-password" type="password" autocomplete="new-password" autocapitalize="none" spellcheck="false" minlength="6" maxlength="1024" data-private="true"></label><label for="cloud-confirm-password">Repeat new password<input id="cloud-confirm-password" type="password" autocomplete="new-password" autocapitalize="none" spellcheck="false" minlength="6" maxlength="1024" data-private="true"></label></div><p class="cloud-note">Use at least 6 characters. Both passwords must match. Password fields clear as soon as you submit.</p><div class="cloud-actions">${btn('Set new password','cloud-update-password','primary',true)}</div></section></section>`;
 const normal=`<div class="cloud-credentials"><label for="cloud-email">Email<input id="cloud-email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" inputmode="email" maxlength="320" data-private="true"></label><label for="cloud-password">Password<input id="cloud-password" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" minlength="6" maxlength="1024" data-private="true"></label></div><div class="cloud-actions">${btn('Sign up','cloud-signup','ghost')}${btn('Log in','cloud-login','primary')}${btn('Forgot password','cloud-forgot','ghost')}</div><p class="cloud-note">Use an email address you can confirm. After the confirmation email, return here and log in with your password. Passwords are never saved by the game or included in saves.</p>`;
 modal(view?'Password recovery':'Account & Cloud',`<section id="cloud-account" class="cloud-account" aria-label="Account and manual cloud saves"><p class="cloud-kicker">OPTIONAL ACCOUNT · MANUAL SAVES</p><p id="cloud-identity"></p><p id="cloud-status" role="status" aria-live="polite"></p>${view==='recovery'?recovery:''}${view?request:normal}${view?'<div id="cloud-recovery-complete" class="cloud-actions" hidden>'+btn('Back to log in','cloud-recovery-login','primary')+'</div>':''}<div class="cloud-actions">${view?btn('Cancel recovery','cloud-recovery-cancel','ghost'):''}${btn('Log out','cloud-logout','ghost')}</div><hr class="settings-divider"><div class="cloud-actions">${btn('Save to Cloud','cloud-upload','primary')}${btn('Load from Cloud','cloud-download','ghost')}${btn('Restore local backup','cloud-backup','ghost')}</div><div id="cloud-confirm" aria-live="polite"></div><p class="cloud-note">Manual cloud saves include your settings and any selected background/card-back images. Images are not uploaded by choosing them or by logging in.</p><p class="cloud-note">Save to Cloud replaces this account’s cloud progress only after confirmation if a save exists. Load replaces only the selected local slot’s progress, run and settings after confirmation, with that slot’s durable local backup first. The other two slots are not changed. Logging in, recovering a password or switching accounts never transfers progress.</p><p class="cloud-note">Finish pending surveys and bank their rewards first. Completed receipts and disqualification history are preserved; active survey quests are not transferred. Close other game tabs before loading. This optional account uses Supabase and needs Internet; local play does not require an account.</p></section>`);
 cloudRecoveryView=view;paintCloud();if(!view&&resume)void cloudTask(()=>client.resume());
}
function cloudForgot(){const email=$('#cloud-email')?.value||'';closeCloud();cloudRecoveryView='request';cloudMessage='Request a fresh password reset link. Reloading or closing a recovery tab discards its private link.';cloudOpen({resume:false});if($('#cloud-reset-email'))$('#cloud-reset-email').value=email;}
function cloudRequestReset(email=$('#cloud-reset-email')?.value||''){clearCloudPasswords();return cloudTask(()=>ensureCloudClient().requestPasswordReset(email));}
function cloudVerifyRecovery(){clearCloudPasswords();return cloudTask(()=>ensureCloudClient().verifyRecovery());}
function cloudUpdatePassword(){const password=$('#cloud-new-password')?.value||'',matching=$('#cloud-confirm-password')?.value||'',state=cloudClient?.status().recovery,consent=$('#cloud-recovery-confirm-account')?.checked===true;clearCloudPasswords();return cloudTask(()=>ensureCloudClient().updatePassword(password,matching,{confirmed:consent,expectedUserId:state?.user?.id}));}
function cloudBackToLogin(){const message=cloudMessage||cloudClient?.status().message||'Password updated. Log in normally with your new password.';closeCloud();cloudRecoveryView='';cloudMessage=message;cloudOpen({resume:false});return {ok:true};}
function cloudCancelRecovery(){closeCloud();cloudMessage=cloudClient?.status().message||'Recovery cancelled. Request a new reset link to try again. Local game progress was not changed.';cloudRecoveryView='';cloudOpen({resume:false});return {ok:true};}
function cloudCredentials(kind,email,password){const client=ensureCloudClient();if(email===undefined)email=$('#cloud-email')?.value||'';if(password===undefined)password=$('#cloud-password')?.value||'';if($('#cloud-password'))$('#cloud-password').value='';return cloudTask(async()=>{const result=await client[kind](email,password);cloudMessage=kind==='signup'?'Check your email to confirm the account, then log in. Email delivery and limits depend on the email service.':'Logged in. No game progress was transferred.';return result;});}
function cloudIdle(){if(cloudClient?.status().recovery.active)throw new Error('Finish or cancel password recovery before any cloud save transfer or local backup restore.');assertEconomyWritable();if(animating||surveyViewActive()||surveys?.status().screenPhase||surveys?.status().pending||dailyStreak?.status().pending||dailyTasks?.status().pending||interest?.status().pending)throw new Error('Finish the current action or survey, then try cloud saves again.');if(!writerGuard)throw new Error('Save ownership is unavailable. Reload in a current browser.');}
function cloudCapture(){cloudIdle();dailyTasks?.refresh();dailyStreak?.refresh();if(!persist()||localStorage.getItem(PROFILE)!==JSON.stringify(profile)||localStorage.getItem(SAVE)!==(run?JSON.stringify(run):null)||localStorage.getItem(SETTINGS)!==JSON.stringify(prefs))throw new Error('The complete local save could not be flushed. Nothing was uploaded or replaced.');return CS.capture(localStorage);}
function showCloudConfirm(kind,result){cloudPending={kind,...result,reset:localStorage.getItem(CS.RESET_KEY)};const root=$('#cloud-confirm');if(!root)return;root.innerHTML='<div class="cloud-confirm-box"><h3></h3><p></p><div class="cloud-actions">'+btn(kind==='upload'?'Replace cloud save':'Replace selected slot','cloud-confirm','danger')+btn('Cancel','cloud-cancel','ghost')+'</div></div>';root.querySelector('h3').textContent=kind==='upload'?'Replace this account’s cloud save?':'Replace the selected slot?';root.querySelector('p').textContent=kind==='upload'?'Your existing cloud save will be replaced by the current local progress. Other devices do not update automatically.':'This replaces only the selected slot’s player progress, run, Medals, receipts, potions and settings. Its local backup is saved first, then the game reloads. The other two slots are not changed.';}
async function cloudUpload(consent=null){const client=ensureCloudClient();return cloudTask(async()=>{const serial=cloudSerial,revision=client.status().revision,guard=()=>{if(serial!==cloudSerial||revision!==client.status().revision)throw Object.assign(new Error('Cloud action cancelled.'),{code:'cancelled'});if(consent&&(consent.revision!==client.status().revision||consent.userId!==client.status().user?.id||consent.reset!==localStorage.getItem(CS.RESET_KEY)))throw new Error('Your account or progress changed. Start Save to Cloud again.');};guard();const snapshot=await slotLocks(()=>{guard();return cloudCapture();});guard();const result=await client.upload(snapshot,{overwriteConfirmed:!!consent,expectedUserId:consent?.userId,expectedUpdatedAt:consent?.updatedAt});if(result.needsConfirmation){showCloudConfirm('upload',result);cloudMessage='A cloud save already exists. Confirm before overwriting it.';}else cloudMessage='Saved to Cloud. Other devices must choose Load from Cloud manually.';return result;});}
async function cloudDownload(){const client=ensureCloudClient();return cloudTask(async()=>{cloudIdle();const result=await client.download();if(!result){cloudMessage='This account has no cloud save yet. Choose Save to Cloud to create one.';return {ok:true,empty:true};}showCloudConfirm('download',result);cloudMessage='Cloud save checked. Confirm below to replace local progress.';return {needsConfirmation:true};});}
function quiesceCloudRestore(){expansionHost?.cancelAudio();clearInterval(cardGameClock);chillActions?.destroy();blackjackActions?.destroy();pokerActions?.destroy();cloudRestoring=true;suspendDisplayViews();document.querySelector('#emerald-dialog-slot')?.remove();clearInterval(passiveTimer);clearInterval(marketTimer);clearInterval(potionTimer);clearTimeout(longTimer);clearTimeout(toastTimer);cancelMotion();pendingRunReplacement=null;interest?.destroy();passiveMoneyController?.destroy();surveys?.destroy();dailyStreak?.reset();dailyStreak?.destroy();dailyTasks?.destroy();market?.reset();potions?.destroy?.();window.BOAudio?.cancelEffects();}
 // Explicit local repair: never import a backup or acquire an earning proof.
 function currentAchievementRepairControl(button){const overlay=$('#overlay');return button===document.querySelector('#progress-transfer-settings #repair-achievement-xp')&&button?.ownerDocument===document&&button.isConnected&&button.type==='button'&&button.dataset.action==='repair-achievement-xp'&&!button.disabled&&!button.matches(':disabled')&&button.getAttribute('aria-disabled')!=='true'&&overlay?.contains(button)&&!button.closest('[hidden],[inert],[aria-hidden="true"]')&&button.getClientRects().length>0&&window.getComputedStyle(button).visibility==='visible'&&button.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})!==false;}
 async function repairAchievementXp(button){
  
  if(nativeFeatureBusy||!writerGuard||!slotStore||!NFT)throw Error('Wait for the current save confirmation.');
  const owner=writerGuard,context=featureContext(),epoch=nativeRewardEpoch();
  const assertSelected=()=>{ if(owner!==writerGuard||epoch!==nativeRewardEpoch()||document.hidden||document.visibilityState!=='visible'||!currentAchievementRepairControl(button)||!viewActionAllowed(button)||!conductAllowed()||!storageOK||saveReadBlocked||cloudRestoring||!slotChosen)throw Error('The original Settings control, selected save or owner changed.');owner.assert();slotStore.assertCurrent();assertFeatureContext(context);};
  nativeFeatureBusy=true;let committed=false;
  try{const result=await slotLocks(()=>{
   assertSelected();cloudIdle();
   if(slotBusy||customImageBusy||cloudBusy||cloudPending||cloudClient?.status().pending||progressTransferContext||passivePolling||nativePassiveMoneyPolling||nativeGSFaucetBusy||nativeGSKnowledgeBusy||nativeGSMoneyDepth!==0||powerBoundary||nativeActPreludePending!==null||nativeRewardLockScope!==null||nativeCoreProjection!==null||nativeRewardHost?.viewBusy()||nativePendingPresentations.size||interest?.status().blocked||passiveMoneyController?.status().uncertain||dailyTasks?.status().blocked||dailyTasks?.status().pendingCount||dailyStreak?.status().blocked)throw Error('Finish pending saves before repairing achievement XP.');
   const plan=CS.currentAchievementRepair(localStorage),before=Object.fromEntries(NFT.KEYS.map(k=>[k,plan.before[k]])),after=Object.fromEntries(NFT.KEYS.map(k=>[k,plan.after[k]]));
   if(before[PROFILE]!==(lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw)||before[SAVE]!==(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw)||before[SETTINGS]!==nativeSettingsWitness)throw Error('The owned PROFILE, RUN or Settings changed. No repair was written.');
   function fence(){assertSelected();if(localStorage.getItem(CS.JOURNAL_KEY)!==null||CS.KEYS.slice(2).some(k=>localStorage.getItem(k)!==plan.before[k]))throw Error('The canonical save changed before achievement repair.');}
   fence();if(CS.KEYS.some(k=>localStorage.getItem(k)!==plan.before[k]))throw Error('The owned save changed after capture.');fence();
   if(NFT.KEYS.every(k=>before[k]===after[k]))return {ok:true,changed:false};
   nativeFeaturePermit={assert:fence};try{nativeFeatureTransaction().commit({context,before,after});committed=true;fence();if(CS.KEYS.some(k=>localStorage.getItem(k)!==plan.after[k]))throw Error('The repaired image could not be confirmed.');fence();}finally{nativeFeaturePermit=null;}
   cloudRestoring=true;return {ok:true,changed:true};
  });if(result.changed)cloudReload();return result;
  }catch(error){if(committed||error.reloadRequired){const uncertain=Object.assign(new Error('Achievement XP repair could not be confirmed. Saving is paused. '+error.message),{reloadRequired:true});if(!saveReadBlocked)pauseNativeFeature(uncertain);throw uncertain;}throw error;}finally{nativeFeatureBusy=false;}
 }
 async function cloudReplace(snapshot,guard){CS.validateSnapshot(snapshot);
  const owner=writerGuard,context=featureContext();
  const assertSelected=()=>{if(!owner||writerGuard!==owner)throw Error('The restore owner changed.');owner.assert();slotStore.assertCurrent();if(localStorage.getItem(SS.META_KEY)!==JSON.parse(context).meta)throw Error('The selected slot changed during restore.');};
  try{return await slotLocks(()=>{
   assertSelected();assertFeatureContext(context);guard();cloudIdle();SS.assertNoPendingSurvey(SS.snapshot(localStorage));assertOwnedBankRaw();
   // Back up the confirmed durable banks. Never flush gameplay or create a
   // default PROFILE before admission, including on an empty origin.
   const result=CS.restore(localStorage,snapshot,{assertOwner:()=>{assertSelected();guard();},bindSelectedAchievement:true,currentUrl:location.href,onReady:quiesceCloudRestore});
   cloudMessage='Complete save restored. Reloading safely…';paintCloud();return result;
  }).then(result=>{cloudReload();return result;});}catch(error){if(cloudRestoring){closeModal();pauseCloudBoot(error);}throw error;}}
function cloudBackup(){return cloudTask(async()=>{cloudIdle();const snapshot=CS.readBackup(localStorage);showCloudConfirm('backup',{snapshot});cloudMessage='Confirm below to restore the pre-restore local backup. The current local save will become the next backup.';return {needsConfirmation:true};});}
function cloudConfirm(){const consent=cloudPending;if(!consent)return Promise.resolve({ok:false});cloudPending=null;if(consent.kind==='upload')return cloudUpload(consent);return cloudTask(async()=>{const serial=cloudSerial,guard=()=>{const state=cloudClient?.status();if(serial!==cloudSerial)throw Object.assign(new Error('Save replacement cancelled.'),{code:'cancelled'});if(!cloudRestoring&&consent.reset!==localStorage.getItem(CS.RESET_KEY))throw new Error('Local progress changed. Request the save again.');if(consent.kind==='download'&&(consent.revision!==state?.revision||consent.userId!==state?.user?.id))throw new Error('The account changed. Load the cloud save again.');};guard();return cloudReplace(consent.snapshot,guard);});}
function cloudLogout(){clearCloudPasswords();return cloudTask(async()=>{cloudPending=null;await ensureCloudClient().logout();cloudMessage=cloudClient.status().message||'Logged out. Local game progress was not changed.';return {ok:true};},{interrupt:true});}
// Never turn an unreadable settings bank (which may contain personal photos) into
// empty defaults. Reuse the existing fail-closed Retry screen before controllers start.
function readBootPreferences(){try{const raw=localStorage.getItem(SETTINGS);if(raw===null)return {ok:true,value:null};const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid settings bank.');VO.read(value);window.BOFeaturePower.settings(value);window.BOInterestSettings.read(value);if(Object.prototype.hasOwnProperty.call(value,'batteryDisplay'))window.BOBatteryDisplay.preferences(value);/* Ignore a retired export field without rewriting storage at load. */delete value.autoSave;if(Object.prototype.hasOwnProperty.call(value,'username')&&PI?.validateUsername(value.username)!==true)throw new Error('Invalid local username.');if(Object.prototype.hasOwnProperty.call(value,'emeraldTips')&&!EC.validTips(value.emeraldTips))throw new Error('Invalid Emerald tip preferences.');if(Object.prototype.hasOwnProperty.call(value,'emeraldPlacement')&&!['left','right','below'].includes(value.emeraldPlacement))throw new Error('Invalid Emerald position preference.');return {ok:true,value}}catch(_){return blockSaveRead()}}
function customImageControlsDisabled(){return !slotChosen||saveReadBlocked||!!customImageBusy||writerGuard?.status().writable===false||cloudRestoring||slotBusy||cloudBusy||!!cloudPending||!!cloudClient?.status().pending}
function refreshCustomImageControls(){const target=$('#custom-images-settings');if(!target)return;const unlocked=String(Number.isSafeInteger(playerLevel())&&playerLevel()>=30);if(target.dataset.unlocked!==unlocked)paintCustomImageSettings();else target.disabled=customImageControlsDisabled()}
// Custom photos live only in this slot's existing settings. No media/network service is used.
function customImagesSettingsHTML(){if(!CI)return '<p class="build-note">Custom images are unavailable. Keep custom-images.js with the game.</p>';const disabled=customImageControlsDisabled();return `<fieldset id="custom-images-settings" data-unlocked="${Number.isSafeInteger(playerLevel())&&playerLevel()>=30}" style="border:0;padding:0;margin:24px 0;min-width:0" ${disabled?'disabled':''}>${viewCustomImagesHTML(CI.settingsHTML({level:playerLevel(),value:prefs.customImages,busy:customImageBusy}))}<p id="custom-image-feedback" class="build-note" role="status" aria-live="polite">${esc(customImageFeedback||((writerGuard?.status().writable===false)?'This table is view-only. Close the other game tab before changing images.':''))}</p></fieldset>`}
function paintCustomImageSettings(){const target=$('#custom-images-settings');if(target)target.outerHTML=customImagesSettingsHTML()}
function assertCustomImageAccess(){if(!CI)throw new Error('Custom images are unavailable in this build.');if(!slotChosen||slotBusy||cloudRestoring||cloudBusy||cloudPending||cloudClient?.status().pending||surveyViewActive())throw new Error('Finish the current save or cloud action before changing images.');assertEconomyWritable();if(!Number.isSafeInteger(playerLevel())||playerLevel()<30)throw new Error('Custom images unlock at actual Player Level 30.')}
async function changeCustomImage(kind,file,remove=false){if(!viewAllowed('customImages'))return false;
 if(customImageBusy){toast('Please wait for the current image to finish.');return false;}
 let committed=false;
 try{
  if(!['background','cardBack','faceCard'].includes(kind))throw new Error('Choose a background, card-back or face-card image.');assertCustomImageAccess();
  const meta=slotStore.read(),context={profile,active:meta.active,generation:meta.slots[meta.active-1].generation,revision:meta.revision,cloudSerial};
  customImageBusy=kind;customImageFeedback='';paintCustomImageSettings();
  const image=remove?null:await CI.prepareFile(file,kind);
  // Reading/decoding can outlive a closed Settings sheet. Recheck the exact writer,
  // profile, slot generation and cloud epoch before touching any persisted bytes.
  assertCustomImageAccess();const current=slotStore.read();
  if(profile!==context.profile||current.active!==context.active||current.slots[current.active-1].generation!==context.generation||current.revision!==context.revision||cloudSerial!==context.cloudSerial)throw new Error('The selected save changed while the image was processing. Choose the image again.');
  const images=CI.validate(prefs.customImages)?{...prefs.customImages}:CI.defaults();images[kind]=image;if(!CI.validate(images))throw new Error('The processed image could not be validated.');
  const next={...prefs,customImages:images};if(images.background===null&&images.cardBack===null&&images.faceCard==null)delete next.customImages;
  const raw=JSON.stringify(next);
  if(!store(SETTINGS,next)||localStorage.getItem(SETTINGS)!==raw)throw new Error('The browser could not confirm saving this image. Your game progress was not replaced. Free storage and retry.');
  prefs=next;applyPersonalImages();committed=true;
  customImageFeedback=(kind==='background'?'Background':kind==='faceCard'?'Face-card':'Card-back')+' '+(remove?'removed':'saved')+' in Slot '+context.active+'.';
 }catch(error){customImageFeedback=error.message||'The image could not be saved. Try again.';}
 finally{customImageBusy=false;if($('#custom-images-settings'))paintCustomImageSettings();else if(customImageFeedback)toast(customImageFeedback);}
 return committed;
}
// Language is an explicit, synchronous SETTINGS-only transaction through the existing store.
// Never call persist/render here: other Settings drafts, focused controls and PM-owned nodes survive.
function languageSettingsHTML(){if(!I18NModule||!i18n)return '<p class="build-note">Language preferences are unavailable. Keep all game files together.</p>';const id=i18n.getLocale();return `<section id="language-settings" aria-labelledby="language-settings-title"><h3 id="language-settings-title" data-i18n="language.title">Preferred language</h3><label for="preferred-language" data-i18n="language.label">Language</label><select id="preferred-language" aria-describedby="language-settings-note language-settings-feedback">${I18NModule.LANGUAGES.map(item=>`<option value="${item.id}" lang="${item.id}" translate="no" data-i18n-skip${item.id===id?' selected':''}>${esc(item.label)}</option>`).join('')}</select><p id="language-settings-note" class="build-note" data-i18n="language.note">Changing language saves only this preference in the selected slot. Your game, numbers and other settings stay unchanged.</p><p id="language-settings-feedback" role="status" aria-live="polite">${I18NModule.validLanguage(prefs.preferredLanguage)&&!i18n.availableLanguage(prefs.preferredLanguage)?esc(i18n.t('language.missing')):''}</p></section>`}
function bindLanguageSettings(){const root=$('#language-settings'),select=$('#preferred-language');languageContext=null;if(!root||!select)return;try{languageContext={root,select,profile,run,slot:slotStore.read().active,owner:writerGuard,stamp:runSlotStamp(),cloudSerial,auth:localStorage.getItem(CS.SESSION_KEY),reset:localStorage.getItem(SU.RESET_KEY),profileRaw:localStorage.getItem(PROFILE),runRaw:localStorage.getItem(SAVE)};}catch(error){const message=$('#language-settings-feedback');if(message)message.textContent=error.message;}}
function assertLanguageContext(context,attempt=null){
 if(!I18NModule||!i18n)throw new Error('Language preferences are unavailable. Keep all game files together.');
 if(!context||languageContext!==context||context.root!==$('#language-settings')||context.select!==$('#preferred-language')||!context.root.isConnected||$('#overlay').hidden)throw new Error('Open Settings before changing language.');
 if(document.hidden||!storageOK||passivePolling||textAppearanceBusy()||interest?.status().pending)throw new Error('Finish the current save, image, cloud, survey or Moving Mode action before changing language.');
 if(!conductAllowed())throw new Error('Playing is paused by the local conduct restriction.');slotIdle();assertEconomyWritable();if(!writerGuard)throw new Error('Save ownership is unavailable. Reload safely.');writerGuard.assert();
 if(interest?.status().blocked||passiveMoneyController?.status().uncertain||dailyTasks?.status().blocked||dailyTasks?.status().pendingCount||dailyStreak?.status().blocked)throw new Error('Saving needs attention. Bank pending rewards and reload safely before changing language.');
 if(profile!==context.profile||run!==context.run||writerGuard!==context.owner||runSlotStamp()!==context.stamp||cloudSerial!==context.cloudSerial||localStorage.getItem(CS.SESSION_KEY)!==context.auth||localStorage.getItem(SU.RESET_KEY)!==context.reset)throw new Error('The selected slot, owner or settings editor changed. Reopen Settings before changing language.');
 if(!attempt)return;
 if(JSON.stringify(profile)!==attempt.profileModelRaw||(run?JSON.stringify(run):null)!==attempt.runModelRaw){saveReadBlocked=true;storageOK=false;throw new Error('Progress changed during the language action. Saving is paused; reload safely before retrying.');}
 let profileRaw,runRaw;try{profileRaw=localStorage.getItem(PROFILE);runRaw=localStorage.getItem(SAVE)}catch(error){saveReadBlocked=true;storageOK=false;throw new Error('Canonical progress cannot be read safely. Saving is paused; reload before changing language.');}
 if(profileRaw!==attempt.profileRaw||runRaw!==attempt.runRaw){saveReadBlocked=true;storageOK=false;throw new Error('Stored progress changed during the language action. Saving is paused; reload before changing language.');}
}
function captureLanguageAttempt(context){
 assertLanguageContext(context);const profileModelRaw=JSON.stringify(profile),runModelRaw=run?JSON.stringify(run):null,profileRaw=localStorage.getItem(PROFILE),runRaw=localStorage.getItem(SAVE);
 if(profileRaw!==(lastProfileWriteRaw===null?context.profileRaw:lastProfileWriteRaw)||runRaw!==(lastRunWriteRaw===null?context.runRaw:lastRunWriteRaw)||profileModelRaw!==profileRaw||runModelRaw!==runRaw){saveReadBlocked=true;storageOK=false;throw new Error('Stored progress and this tab do not match confirmed saves. Saving is paused; reload safely before changing language.');}
 const attempt={profileRaw,runRaw,profileModelRaw,runModelRaw};assertLanguageContext(context,attempt);return attempt;
}
function changePreferredLanguage(select){
 if(!viewAllowed('languages'))return;const context=languageContext,previous=i18n?.getLocale()||'en-US';
 if(!I18NModule||!context||select!==context.select)return;
 const expectedSettingsRaw=JSON.stringify(prefs);let writtenSettingsRaw=null,attempt=null;
 const pause=()=>{saveReadBlocked=true;storageOK=false;};
 const read=()=>{let raw;try{raw=localStorage.getItem(SETTINGS)}catch(error){pause();throw error;}if(raw!==(writtenSettingsRaw===null?expectedSettingsRaw:writtenSettingsRaw)){pause();throw new Error('Stored settings differ from this tab. No language was applied. Saving is paused; reload safely before retrying.');}return raw;};
 const result=I18NModule.savePreference({available:id=>i18n.availableLanguage(id),read,assert:()=>{if(!attempt)attempt=captureLanguageAttempt(context);else assertLanguageContext(context,attempt);},context:()=>languageContext,write:next=>{writtenSettingsRaw=JSON.stringify(next);return store(SETTINGS,next);},apply:id=>{prefs={...prefs,preferredLanguage:id};i18n.setLocale(id);},pause},select.value,context);
 if(!result.ok)select.value=previous;const message=$('#language-settings-feedback');if(!message||!context.root.isConnected){if(!result.ok)toast((result.uncertain?i18n.t('language.uncertain'):i18n.t('language.unsaved'))+' '+result.message);return;}
 message.removeAttribute('data-i18n');message.removeAttribute('data-i18n-params');
 if(result.ok){message.setAttribute('data-i18n','language.saved');message.setAttribute('data-i18n-params',JSON.stringify({slot:context.slot}));message.textContent=i18n.t('language.saved',{slot:context.slot});}
 else{const prefix=result.uncertain?i18n.t('language.uncertain'):i18n.t('language.unsaved'),key=i18n.keyFor(result.message);message.textContent=key?i18n.t(key):prefix+' '+result.message;}
 i18n.apply(context.root);
}
// Text appearance is a synchronous, SETTINGS-only transaction. Draft controls never change prefs.
// File transfers use the cloud snapshot allowlist and the SAME durable restore,
// never a second Storage writer. A preview is only parsed, validated memory.
function invalidateProgressTransfer(){progressTransferSerial++;progressTransferContext=null}
function declaredEmeraldWins(){return profile?.manualRestoration?window.BOManualRestoration.amount(profile.emerald,'emeraldWins'):0}
function manualRestorationBanner(){return profile?.manualRestoration?'<aside id="manual-restoration-notice" class="panel build-note" role="note"><strong>User-declared recovery baseline.</strong> Earlier matches, lifetime XP and income are unknown, not fabricated. Future native play keeps genuine receipts separately.</aside>':''}
function progressTransferSettingsHTML(){return `<section id="progress-transfer-settings" aria-labelledby="progress-transfer-title"><h3 id="progress-transfer-title">Move progress between devices</h3><div class="sheet-actions">${btn('Export Progress','export','primary')}${btn('Import Progress','import-progress','ghost')}${btn('Repair Achievement XP','repair-achievement-xp','ghost',false,'id="repair-achievement-xp" type="button" data-i18n="settings.transfer.repairXp"')}</div><p class="build-note">Copies only your selected slot, including its run, player level, settings and custom photos. Photos are included in the JSON file: share it only with someone you trust. No account or internet is needed. Import replaces this slot, not merges; your other slots and cloud account stay unchanged.</p><p><a href="manual-recovery.html">${viewCopy("uiC.settings.declaredLink","Explicit declared-progress recovery & raw three-slot backup")}</a></p><p class="build-note">${viewCopy("uiC.settings.declaredNote","A declared-recovery JSON is not an earned-history save. Close other game tabs normally first; this separate page does not initialize or reset a slot.")}</p></section>`}
function assertProgressTransferReady(deferHiddenPicker=false){
 if(!CS||!SS||!PG||!ER||!FZ)throw new Error('Progress transfer is unavailable. Keep all game files together.');
 if((document.hidden&&!deferHiddenPicker)||!storageOK||passivePolling||textAppearanceBusy()||progressTransferContext?.phase==='committing')throw new Error('Finish the current save, image, Moving Mode, cloud or survey action first. If saving is uncertain, reload safely.');
 if(!conductAllowed())throw new Error('Playing is paused by the local conduct restriction.');slotIdle();assertEconomyWritable();if(!writerGuard)throw new Error('Save ownership is unavailable. Reload safely.');writerGuard.assert();
 if(interest?.status().blocked||passiveMoneyController?.status().uncertain||dailyTasks?.status().blocked||dailyTasks?.status().pendingCount||dailyStreak?.status().blocked)throw new Error('Saving needs attention. Bank pending rewards and reload safely before transferring progress.');
 if(cloudCallback.kind==='recovery'&&cloudCallback.handled||localStorage.getItem(CS.JOURNAL_KEY)!==null||localStorage.getItem(SS.JOURNAL_KEY)!==null)throw new Error('Finish save or account recovery before transferring progress.');
 SS.assertNoPendingSurvey(SS.snapshot(localStorage));
}
function progressTransferWitness(){const meta=slotStore.read();return {slot:meta.active,stamp:runSlotStamp(),profile,run,owner:writerGuard,cloudSerial,auth:localStorage.getItem(CS.SESSION_KEY),reset:localStorage.getItem(SU.RESET_KEY),raw:Object.fromEntries(CS.KEYS.map(key=>[key,localStorage.getItem(key)]))}}
// Before a file is chosen there is no incoming preview to protect yet. Native
// file pickers may hide the page, and our ordinary lifecycle save legitimately
// flushes visible-time statistics. Advance this witness ONLY across a witnessed,
// same-owner store() write with an exact whole preimage and whole readback. Never
// reread arbitrary storage as a new baseline, and never advance a parsed preview.
function beginProgressTransferLocalWrite(key,raw){
 const context=progressTransferContext;if(!context||context.phase!=='choose'||!CS.KEYS.includes(key))return null;
 try{
  if(context.localWriteRefused||context.serial!==progressTransferSerial||!context.root.isConnected||$('#overlay').hidden||$('#progress-transfer')!==context.root||!conductAllowed()||saveReadBlocked||!storageOK||cloudRestoring||writerGuard!==context.owner||profile!==context.profile||run!==context.run||cloudSerial!==context.cloudSerial||runSlotStamp()!==context.stamp||localStorage.getItem(CS.SESSION_KEY)!==context.auth||localStorage.getItem(SU.RESET_KEY)!==context.reset||CS.KEYS.some(k=>localStorage.getItem(k)!==context.raw[k]))throw Error('The pre-file save witness changed.');
  writerGuard.assert();return {context,key,raw,before:{...context.raw}};
 }catch(_){context.localWriteRefused=true;return null}
}
function finishProgressTransferLocalWrite(token,ok){
 if(!token)return;const {context,key,raw,before}=token;
 try{
  if(!ok||progressTransferContext!==context||context.phase!=='choose'||context.localWriteRefused||context.serial!==progressTransferSerial||!context.root.isConnected||$('#overlay').hidden||$('#progress-transfer')!==context.root||!conductAllowed()||saveReadBlocked||!storageOK||cloudRestoring||writerGuard!==context.owner||profile!==context.profile||run!==context.run||cloudSerial!==context.cloudSerial||runSlotStamp()!==context.stamp||localStorage.getItem(CS.SESSION_KEY)!==context.auth||localStorage.getItem(SU.RESET_KEY)!==context.reset||CS.KEYS.some(k=>context.raw[k]!==before[k]||localStorage.getItem(k)!==(k===key?raw:before[k])))throw Error('The pre-file save write could not be confirmed.');
  writerGuard.assert();context.raw={...before,[key]:raw};
 }catch(_){context.localWriteRefused=true}
}
function assertProgressTransferContext(context,deferHiddenPicker=false){
 if(!context||progressTransferContext!==context||context.serial!==progressTransferSerial||!context.root.isConnected||$('#overlay').hidden||$('#progress-transfer')!==context.root)throw new Error('This import was cancelled. Open Import Progress again.');
 if(!conductAllowed()||saveReadBlocked||!storageOK||(document.hidden&&!deferHiddenPicker)||writerGuard!==context.owner||profile!==context.profile||run!==context.run||cloudSerial!==context.cloudSerial||localStorage.getItem(CS.SESSION_KEY)!==context.auth||runSlotStamp()!==context.stamp)throw new Error('The selected slot, owner or save context changed. Open Import Progress again.');
 writerGuard.assert();
 // Once restore starts these exact keys/reset intentionally change. The existing
 // transaction rechecks the remaining slot/owner/modal/conduct fences at both
 // existing restore ownership checkpoints; before it, compare the raw witness.
 if(context.localWriteRefused||!cloudRestoring&&(localStorage.getItem(SU.RESET_KEY)!==context.reset||CS.KEYS.some(key=>localStorage.getItem(key)!==context.raw[key])))throw new Error('Saved progress changed since this preview. Open Import Progress again.');
 if(animating||customImageBusy||slotBusy||passivePolling||movingPanels?.status().editing||surveyViewActive()||surveys?.status().pending||surveys?.status().screenPhase||dailyTasks?.status().pending||dailyStreak?.status().pending||interest?.status().pending||cloudPending||cloudClient?.status().pending||cloudClient?.status().recovery?.active)throw new Error('Finish the current save, survey, image or cloud action, then open Import Progress again.');
}
// Gems, Stones and Clusters travel beside the snapshot, never inside it: the
// cloud-save format keeps its strict allowlist and old files stay valid. A file
// without a materials block is not an error, it simply carries no balances.
function progressTransferMaterials(value){
 const has=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
 if(!value||typeof value!=='object'||Array.isArray(value)||!has(value,'materials'))return null;
 const model=window.BOBankrollMaterials;
 if(!model||typeof model.transfer!=='function')throw new Error('Materials support is unavailable in this build. Nothing was changed.');
 return model.transfer(value.materials);
}
function validateProgressTransfer(value){
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k),record=o=>!!o&&typeof o==='object'&&!Array.isArray(o),check=(ok,message)=>{if(!ok)throw new Error('Invalid or incompatible progress: '+message)};
  // Strip the optional materials block first: the snapshot below keeps exactly
 // the three fields the cloud-save validator allows.
 const materialsModel=window.BOBankrollMaterials;
 if(materialsModel&&typeof materialsModel.transferStrip==='function')value=materialsModel.transferStrip(value);
let snapshot=value;
 if(record(value)&&own(value,'profile')){
  check(['profile','run','prefs'].every(key=>own(value,key))&&Object.keys(value).every(key=>['profile','run','prefs','surveySessions'].includes(key)),'unsupported legacy backup fields.');
  check(record(value.profile)&&record(value.prefs)&&(value.run===null||record(value.run)),'incomplete legacy backup.');
  const keys={[PROFILE]:JSON.stringify(value.profile),[SAVE]:value.run===null?null:JSON.stringify(value.run),[SETTINGS]:JSON.stringify(value.prefs),[CS.KEYS[3]]:own(value.profile,'dailyStreak')?JSON.stringify(value.profile.dailyStreak):null,[CS.KEYS[4]]:own(value.profile,'dailyTasks')?JSON.stringify(value.profile.dailyTasks):null};
  const sessions=own(value,'surveySessions')?value.surveySessions:{};check(record(sessions),'invalid legacy survey sessions.');
  for(const [id,session]of Object.entries(sessions)){
   const key=CS.SESSION_PREFIX+id;check(SS.sessionKey(key)&&record(session)&&session.id===id,'invalid legacy survey session.');
   check(['completed','disqualified'].includes(session.status),'finish pending surveys and bank their rewards on the source device first.');
   // Legacy downloads contain the old device's local/file return URL. Validate
   // the ORIGINAL same-ID session, then rewrite only that navigation field.
   window.BOSurveyRunner.normalizeSession(session,id);let returnUrl;try{returnUrl=new URL(session.returnUrl)}catch(_){}check(returnUrl&&['https:','http:','file:','content:'].includes(returnUrl.protocol)&&!returnUrl.username&&!returnUrl.password&&returnUrl.hash==='#survey-return='+encodeURIComponent(id),'invalid legacy survey return URL.');keys[key]=JSON.stringify({...session,returnUrl:CS.REDIRECT_URL+'#survey-return='+encodeURIComponent(id)});
  }
  snapshot={version:1,capturedAt:Date.now(),keys};
 }
 check(record(snapshot)&&record(snapshot.keys)&&typeof snapshot.keys[PROFILE]==='string','a complete player profile is required.');
 const validated=CS.validateSnapshot(snapshot);SS.assertNoPendingSurvey(validated.keys);
 const p=JSON.parse(validated.keys[PROFILE]),r=validated.keys[SAVE]===null?null:JSON.parse(validated.keys[SAVE]);
 // CS is the strict ledger validator. These additional runtime checks cover
 // catalog/scalar fields older snapshots allowed, without stripping unknown
 // legitimate run data or normalizing away an inconsistent saved model.
 ER.recover(p,r);const level=PG.normalize(p.progression).level,now=Math.max(Date.now(),p.frenzy?.lastNow||0,r?.frenzy?.lastNow||0);
 for(const model of [p.frenzy,r?.frenzy])if(model!==undefined)FZ.info(model,level,now);
 const catalog=(list,id)=>list?.some(item=>item.id===id),count=n=>Number.isSafeInteger(n)&&n>=0;
 function joker(item){check(E.validateJokerEvolution(item),'invalid Joker evolution.');check(catalog(E.jokers,item.id),'unknown Joker.');if(own(item,'perishTally'))check(count(item.perishTally)&&item.perishTally<=5,'invalid Perishable rounds.');}
 function item(card){if(card.type==='joker')joker(card);else if(card.type==='card')check(record(card.card),'missing playing card.');else check(['tarot','planet','spectral'].includes(card.type)&&catalog(E[card.type==='tarot'?'tarots':card.type==='planet'?'planets':'spectrals'],card.id),'unknown consumable.');}
 if(r){
  check(!E.isLabMarked(r)&&E.validateRunEvolution(r),'practice data or invalid Joker evolution cannot be imported.');
   if(own(r.stats,'handCounts'))check(record(r.stats.handCounts)&&Object.values(r.stats.handCounts).every(count),'invalid run poker-hand counts.');
  check(window.BOEmeraldWorkshop?.validateRun({...r,_uiId:r._uiId??'progress-transfer-legacy'}),'inconsistent playing cards, piles or workshop.');
   check(catalog(E.playableDecks,r.deckId),'unknown deck.');if(own(r,'stake'))check(catalog(E.stakes,r.stake),'unknown Stake.');
  if(r.bossId)check(catalog(E.bosses,r.bossId),'unknown Boss.');
  for(const j of r.jokers.concat(r.jokerReserve||[]))joker(j);
  for(const c of r.consumables.concat(r.shop.items))item(c);
  if(r.pack){check(count(r.pack.remaining)&&r.pack.remaining<=r.pack.choices.length&&catalog(E.packs,r.pack.id),'invalid pack choices.');for(const c of r.pack.choices)item(c);}
  for(const pack of r.shop.packs)check(catalog(E.packs,pack.id),'unknown shop pack.');
  for(const voucher of [r.shop.voucher,...(r.shop.voucherQueue||[])])if(voucher)check(catalog(E.vouchers,voucher.id),'unknown voucher.');
 }
 return validated;
}
function exportProgress(){
 if(storyEndingActive())return exportNativeStoryProgress();
 try{
  assertProgressTransferReady();const slot=slotStore.read().active,snapshot=progressTransferExportPayload();
  modal('Export Progress',`<section id="progress-export"><p>Selected Slot ${slot} · review the saved copy below. Download JSON confirms the current save first and includes its latest progress plus your Gems and Stones. No account or upload is used.</p><div id="progress-export-preview">${progressSnapshotSummaryHTML(snapshot)}</div><p>Custom photos are included in the file. Keep it private. Your other slots and cloud account are not included.</p><div class="sheet-actions">${btn('Download JSON','download-progress','primary')}${btn('Cancel','close-modal','ghost')}</div><p id="progress-export-message" role="status" aria-live="polite">Nothing has been downloaded yet.</p></section>`);return true;
 }catch(error){toast(error.message||'Progress could not be exported.');return false}
}
function progressSnapshotSummaryHTML(snapshot){
 const p=JSON.parse(snapshot.keys[PROFILE]),r=snapshot.keys[SAVE]===null?null:JSON.parse(snapshot.keys[SAVE]),settings=snapshot.keys[SETTINGS]===null?{}:JSON.parse(snapshot.keys[SETTINGS]),g=PG.normalize(p.progression),pet=ER.progress(p,g.level),friend=EF.info(p.emeraldFriendship);
 return `<section class="progress-save-summary" aria-label="Save preview"><h3>Player Level ${g.level}</h3><p>XP: ${esc(g.xp)} · ${p.manualRestoration?'Recorded wins since recovery':'Lifetime wins'}: ${esc(p.wins||0)}</p><p>${pet.unlocked?esc(window.BOEmeraldRoadmap.label(pet)):companionName()+' locked below Player Level 10'} · Friendship Level ${friend.level} (${friend.fp}/${friend.required} FP)</p><p>${r?'Saved run: '+esc(r.deckId)+' deck · Ante '+esc(r.ante)+' · '+esc(r.phase)+' · '+esc(r.stats?.handsPlayed||0)+' hands played this run':'No saved run'}</p><p>Custom photos: ${['background','cardBack','faceCard'].filter(k=>typeof settings.customImages?.[k]==='string'&&settings.customImages[k].length>0).length} · ${p.manualRestoration?'Complete settings and available source records included; earlier history is unknown.':'Complete settings and earned history included.'}</p></section>`;
}
function requestProgressDownload(snapshot,filename){
 const raw=JSON.stringify(snapshot);if(new TextEncoder().encode(raw).length>CS.MAX_BYTES)throw new Error('Progress exceeds the 4 MB transfer limit.');
 const blob=new Blob([raw],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');try{a.href=url;a.download=filename;a.hidden=true;document.body.append(a);a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
}
function downloadProgress(){
 try{
  if(!$('#progress-export')||$('#overlay').hidden)throw new Error('Open Export Progress again.');
  assertProgressTransferReady();const stamp=runSlotStamp(),owner=writerGuard,slot=slotStore.read().active;
  flushVisibleTime();if(!persist()||!storageOK)throw new Error('The current save could not be confirmed. Keep this page open and reload safely before exporting.');
  assertProgressTransferReady();if(owner!==writerGuard||stamp!==runSlotStamp())throw new Error('The selected slot changed. Export Progress again.');
  const snapshot=progressTransferExportPayload();requestProgressDownload(snapshot,'danis-table-slot-'+slot+'-progress.json');
  $('#progress-export-preview').innerHTML=progressSnapshotSummaryHTML(snapshot);$('#progress-export-message').textContent='Download requested. Check your browser’s Downloads and save the JSON file; this page cannot confirm that it reached disk. Custom photos are included.'+(snapshot.materials?'':' Gems and Stones could not be read, so they are not in this file.');return true;
 }catch(error){const message=$('#progress-export-message');if(message)message.textContent='Download failed: '+(companionSystemText(error.message)||'Progress could not be exported.');else toast(error.message||'Progress could not be exported.');return false}
}
function downloadImportBackup(){
 const context=progressTransferContext;if(context?.phase==='committing')return false;
 try{
  if(context?.phase!=='preview'||!context.snapshot)throw new Error('Choose and review a valid progress file first.');
  assertProgressTransferReady();assertProgressTransferContext(context);
  // Do NOT persist here: that would change the strict preview raw witness.
  const backup=progressTransferExportPayload();assertProgressTransferContext(context);requestProgressDownload(backup,'danis-table-slot-'+context.slot+'-pre-import-backup.json');
  context.backupRequested=true;
  $('#progress-transfer-backup-message').textContent='Backup download requested, not verified. Check Downloads and keep the JSON safely. This optional file is a point-in-time copy; replacement still requires a latest durable local backup. If checking the file changes progress, reopen Import and review again; no second download is required.';return true;
 }catch(error){if(context&&progressTransferContext===context){context.backupRequested=false;const message=$('#progress-transfer-backup-message');if(message)message.textContent='Backup download failed: '+(companionSystemText(error.message)||'No download was requested.')+' No file download is confirmed. Replacement still requires its durable local backup.';}return false}
}
function openImportProgress(){
 try{
  assertProgressTransferReady();modal('Import Progress',`<section id="progress-transfer"><p>Choose a JSON progress file (maximum 4 MB). Nothing is saved until you review it and separately confirm replacement. No upload or account is used.</p><label for="progress-transfer-file">Progress JSON file</label><input id="progress-transfer-file" type="file" accept=".json,application/json"><p id="progress-transfer-message" role="status" aria-live="polite">Only the selected slot will be replaced, never merged. Custom photos in the file are included. Finish pending surveys on the source device first.</p><div id="progress-transfer-preview"></div><div class="sheet-actions">${btn('Cancel','cancel-import-progress','ghost')}</div></section>`);
  const root=$('#progress-transfer');if(!root||$('#overlay').hidden)return false;
  progressTransferContext={...progressTransferWitness(),root,serial:progressTransferSerial,phase:'choose',snapshot:null,materials:null};return true;
 }catch(error){toast(error.message||'Progress import is unavailable.');return false}
}
function progressTransferFailure(context,error){
 if(!context||progressTransferContext!==context||!context.root.isConnected)return;
 context.snapshot=null;context.materials=null;context.pickerFile=null;context.phase='choose';$('#progress-transfer-preview').replaceChildren();$('#progress-transfer-message').textContent='Import refused: '+(companionSystemText(error.message)||'Invalid progress file.');const input=$('#progress-transfer-file');if(input)input.disabled=cloudRestoring;
}
// Some native file pickers deliver change before foreground visibility. Hold
// only the File, under the existing pre-file witness. It grants no write/read
// authority: after lifecycle handlers run, both ordinary gates must pass again.
function resumeProgressTransferPicker(){
 const context=progressTransferContext;if(document.hidden||!context?.pickerFile)return;
 setTimeout(()=>{
  if(document.hidden||progressTransferContext!==context||!context.pickerFile)return;
  void readProgressTransferFile(null,context);
 },0);
}
document.addEventListener('visibilitychange',resumeProgressTransferPicker);
window.addEventListener('pagehide',()=>{
 const context=progressTransferContext;
 if(context?.pickerFile)progressTransferFailure(context,new Error('Choose the file again after leaving this page.'));
});
async function readProgressTransferFile(input,pickerContext=null){
 let context=progressTransferContext;if(context?.phase==='committing'||pickerContext&&pickerContext!==context)return;
 try{
   const held=pickerContext?.pickerFile,deferHiddenPicker=!pickerContext&&document.hidden;
   if(pickerContext)pickerContext.pickerFile=null; // Consume once, even if a recheck refuses.
   assertProgressTransferReady(deferHiddenPicker);assertProgressTransferContext(context,deferHiddenPicker);
   if(!pickerContext&&(input!==$('#progress-transfer-file')||!context.root.contains(input)))return;
   const file=pickerContext?held:input.files?.[0];if(!file)return;
   context={...context,serial:++progressTransferSerial,phase:deferHiddenPicker?'choose':'reading',snapshot:null,pickerFile:deferHiddenPicker?file:null};progressTransferContext=context;
   $('#progress-transfer-preview').replaceChildren();if(input)input.value='';
   if(deferHiddenPicker){$('#progress-transfer-message').textContent='File selected. Return to this tab to validate it.';return;}
   $('#progress-transfer-message').textContent='Reading and validating locally…';
  if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>CS.MAX_BYTES)throw new Error('File exceeds the 4 MB limit or is empty.');
  const raw=await file.text();assertProgressTransferContext(context);assertProgressTransferReady();
  if(typeof raw!=='string'||new TextEncoder().encode(raw).length>CS.MAX_BYTES)throw new Error('File exceeds the 4 MB limit.');
  let value;try{value=JSON.parse(raw)}catch(_){throw new Error('Invalid JSON. Choose a progress JSON file, not HTML.');}
  const materials=progressTransferMaterials(value),snapshot=validateProgressTransfer(value);assertProgressTransferContext(context);const imported=JSON.parse(snapshot.keys[PROFILE]);
  context.snapshot=snapshot;context.materials=materials;context.phase='preview';context.backupRequested=false;$('#progress-transfer-message').textContent='Validated locally. Review this replacement before confirming. The file name is not used to identify your progress.';
  $('#progress-transfer-preview').innerHTML=`<h3>Incoming save</h3>${progressSnapshotSummaryHTML(snapshot)}<p>Replace only Slot ${context.slot} (currently Player Level ${playerLevel()}) with this complete copy${snapshot.keys[SAVE]!==null?', including its saved run':''}. This is not a merge. Your other slots, account and local conduct restriction are unchanged.</p>${materials?`<p>This file also carries Gems ${esc(materials.gems)}, Stones ${esc(materials.stones)} and Clusters ${esc(materials.clusters)}. Confirming replaces yours with those numbers.</p>`:'<p>This file carries no Gems or Stones, so yours stay exactly as they are.</p>'}<p>Custom photos are included. Local timers keep their saved timestamps under the existing restore rules; no offline cash or XP is invented.</p><h3>Back up this device</h3><div class="sheet-actions">${btn('Download pre-import backup','download-import-backup','primary')}</div><p id="progress-transfer-backup-message" role="status" aria-live="polite">Recommended, optional: keep a backup JSON before replacing this slot. Nothing downloaded yet. Replacement always requires a latest durable local backup, even if you skip this download. If you leave the game to check a file and progress changes, reopen Import and review again; you do not need to download twice.</p><div class="sheet-actions">${btn('Replace Slot '+context.slot,'confirm-import-progress','danger')}</div>`;
 }catch(error){progressTransferFailure(context,error)}
}
async function confirmImportProgress(){
 const context=progressTransferContext;if(context?.phase==='committing')return;
 let adopted=false;
 try{
  if(context?.phase!=='preview'||!context.snapshot)throw new Error('Choose and review a valid progress file first.');
  assertProgressTransferReady();assertProgressTransferContext(context);const snapshot=validateProgressTransfer(context.snapshot);SS.assertNoPendingSurvey(SS.snapshot(localStorage));
  // Gems and Stones are written first, through the one sanctioned ledger writer
  // (backup, journal, readback). If that refuses, nothing at all has changed. The
  // profile transaction runs second; if it refuses, the balances it had already
  // accepted are undone, so a failed import never leaves half a save behind.
  const materials=context.materials||null,store=materials?materialsOwner():null;
  if(materials&&!store)throw new Error('Your Gems and Stones could not be opened, so this file was not imported. Nothing was changed.');
  let prior=null;
  if(materials){try{prior=store.read()}catch(_){prior=null}}
  context.phase='committing';for(const control of context.root.querySelectorAll('input,button'))control.disabled=true;
  if(materials){
   const written=await store.adopt(materials);
   if(!written.ok)throw new Error('Your Gems and Stones could not be saved, so this file was not imported. Nothing was changed. '+(written.message||''));
   adopted=!prior||prior.gems!==written.state.gems||prior.stones!==written.state.stones||prior.clusters!==written.state.clusters;
  }
  assertProgressTransferContext(context);
  // The survey gate is shared with slot exchanges and new survey tabs. Inside
  // it, cloudReplace takes the existing profile/daily locks, validates again,
  // durably backs up, quiesces, journals/restores, readbacks and safely reloads.
  await cloudReplace(snapshot,()=>assertProgressTransferContext(context));
 }catch(error){
  if(adopted){
   let undone=false;
   try{const back=await materialsOwner()?.revert();undone=!!back?.ok}catch(_){undone=false}
   error=new Error((error.message||'The import failed.')+(undone?' Your Gems and Stones were put back as they were.':' Your Gems and Stones were changed but the save was not replaced; reload and check them before trying again.'));
  }
  progressTransferFailure(context,error);if(cloudRestoring){const message=$('#progress-transfer-message');if(message)message.textContent+=' Saving is paused. Reload to check the saved backup before retrying.';}}
}
function textAppearanceBusy(){return !slotChosen||slotBusy||customImageBusy||cloudRestoring||cloudBusy||!!cloudPending||!!cloudClient?.status().pending||!!cloudClient?.status().recovery?.active||animating||!!movingPanels?.status().editing||surveyViewActive()||!!surveys?.status().screenPhase||!!surveys?.status().pending||!!dailyStreak?.status().pending||!!dailyTasks?.status().pending}
function textAppearanceDisabled(){return !TC?.unlocked(playerLevel())||saveReadBlocked||writerGuard?.status().writable===false}
function textAppearanceSettingsHTML(){return TC?TC.settingsHTML({level:playerLevel(),value:prefs.textStyle,disabled:textAppearanceDisabled()}):'<p class="build-note">Text appearance is unavailable. Keep text-customization.js with the game.</p>'}
function textAppearanceDraft(){const font=$('#text-font-select')?.value,enabled=$('#text-color-enabled')?.checked,color=enabled?$('#text-color-input')?.value:null,draft={version:1,font,color};if(!TC?.validate(draft))throw new Error('Choose one of the listed fonts and a six-digit text color.');return draft}
function paintTextAppearanceDraft(){const preview=$('#text-style-preview');if(!preview||!TC)return;try{const draft=textAppearanceDraft(),color=draft.color||'#F2EEE1';preview.style.setProperty('font-family',TC.FONTS[TC.fontUnlocked(draft.font,playerLevel())?draft.font:'default'].family,'important');preview.style.setProperty('color',color,'important');preview.style.setProperty('background-color',TC.backdrop(color));$('#text-color-input').disabled=textAppearanceDisabled()||!$('#text-color-enabled').checked}catch(error){textStyleFeedback=error.message}refreshTextAppearanceControls()}
function refreshTextAppearanceControls(){let target=$('#text-customization-settings');if(!target||!TC)return;const unlocked=String(TC.unlocked(playerLevel()));if(target.dataset.unlocked!==unlocked||target.dataset.fontTier!==String(TC.fontTier(playerLevel()))){target.outerHTML=textAppearanceSettingsHTML();target=$('#text-customization-settings')}const disabled=textAppearanceDisabled();target.disabled=disabled;for(const control of target.querySelectorAll('select,input,button'))control.disabled=disabled||control.id==='text-color-input'&&!$('#text-color-enabled').checked;$('#text-style-feedback').textContent=textStyleFeedback||(writerGuard?.status().writable===false?'This table is view-only. Close the other game tab before changing text appearance.':'')}
function assertTextAppearanceAccess(){if(!TC)throw new Error('Text appearance is unavailable in this build.');if(!$('#text-customization-settings')||$('#overlay').hidden)throw new Error('Open Settings before saving text appearance.');if(textAppearanceBusy())throw new Error('Finish the current save, cloud, image or survey action before changing text appearance.');assertEconomyWritable();if(!TC.unlocked(playerLevel()))throw new Error('Text appearance unlocks at actual Player Level 30.')}
function saveTextAppearance(reset=false){if(!viewAllowed('textAppearance'))return false;
 let committed=false,slot=0;
 try{
  assertTextAppearanceAccess();const meta=slotStore.read(),context={profile,active:meta.active,generation:meta.slots[meta.active-1].generation,revision:meta.revision,cloudSerial};slot=context.active;
  const draft=reset?TC.defaults():textAppearanceDraft(),before=localStorage.getItem(SETTINGS),base=before===null?{...prefs}:JSON.parse(before);if(!base||typeof base!=='object'||Array.isArray(base))throw new Error('Stored settings cannot be read safely. Reload before changing text appearance.');
  if(!TC.fontUnlocked(draft.font,playerLevel()))throw new Error(viewText('uiC.text.fontLocked','This extra font unlocks at actual Player Level {level}. Your stored choice is unchanged.',{level:TC.FONTS[draft.font]?.unlockPlayerLevel||TC.constants.UNLOCK_LEVEL})+' '+viewText('uiC.text.fontLocked62','Bundled DejaVu and Liberation fonts unlock at Player Level 62.'));
   const next={...base};if(draft.font==='default'&&draft.color===null)delete next.textStyle;else next.textStyle=TC.normalize(draft);
  const raw=JSON.stringify(next);assertTextAppearanceAccess();if(localStorage.getItem(SETTINGS)!==before)throw new Error('Settings changed in another tab. Reload before saving text appearance.');
  let confirmed=false;try{confirmed=store(SETTINGS,next)&&localStorage.getItem(SETTINGS)===raw}catch(_){}if(!confirmed)throw new Error('The browser could not confirm saving text appearance. It was not applied in this tab; stored settings may have changed. Reload to check before retrying.');
  assertTextAppearanceAccess();const current=slotStore.read();if(profile!==context.profile||current.active!==context.active||current.slots[current.active-1].generation!==context.generation||current.revision!==context.revision||cloudSerial!==context.cloudSerial)throw new Error('The selected save changed. Text appearance was not applied in this tab. Reload to check stored settings.');
  const updated={...prefs};if(Object.prototype.hasOwnProperty.call(next,'textStyle'))updated.textStyle=next.textStyle;else delete updated.textStyle;prefs=updated;TC.apply(prefs.textStyle,playerLevel());committed=true;
  textStyleFeedback='Text appearance '+(reset?'reset':'saved')+' in Slot '+slot+'.';const target=$('#text-customization-settings');if(target)target.outerHTML=textAppearanceSettingsHTML();
 }catch(error){textStyleFeedback=error.message||'Text appearance could not be saved. Reload to check stored settings before retrying.'}
 refreshTextAppearanceControls();return committed;
}
function usernameDisabled(){return !attentiveFeatureEnabled('username')||!PI?.unlocked(playerLevel())||saveReadBlocked||writerGuard?.status().writable===false}
function usernameSettingsHTML(){return `<section id="player-identity-settings" class="player-identity-settings" data-unlocked="${PI?.unlocked(playerLevel())===true}" data-feature-enabled="${attentiveFeatureEnabled('username')}" aria-labelledby="player-identity-title"><h3 id="player-identity-title">${viewCopy("uiC.identity.title","Username · Level 2")}</h3><p class="build-note">${!attentiveFeatureEnabled('username')?viewCopy("uiC.identity.off","Username display is disabled in feature settings. Your saved nickname is kept."):PI?.unlocked(playerLevel())?viewCopy("uiC.identity.available","Change this save’s nickname with Change username → Confirm."):viewCopy("uiC.identity.locked","Reach actual Player Level 2 to unlock Change username.")} ${viewCopy("uiC.identity.privacy","Use an invented nickname, not your real name or private details. This is not an account, authentication or a globally unique name.")}</p>${btn(viewCopy("uiC.identity.change","Change username"),'change-username','ghost',usernameDisabled())}<p class="build-note">${viewCopy("uiC.identity.generation","The initial random nickname is derived locally from this slot’s generation, with no extra save or game-random draw. A confirmed custom nickname is stored in this slot’s settings and included only when you manually export or save to cloud. The initial generated nickname is not a cloud identity.")}</p></section>`}
function refreshUsernameControls(){const section=$('#player-identity-settings');if(section&&(section.dataset.unlocked!==String(PI?.unlocked(playerLevel())===true)||section.dataset.featureEnabled!==String(attentiveFeatureEnabled('username'))))section.outerHTML=usernameSettingsHTML();for(const button of document.querySelectorAll('[data-action="change-username"],[data-action="confirm-username"]'))button.disabled=usernameDisabled()}
function assertUsernameAccess(){if(!attentiveFeatureEnabled('username'))throw new Error('Enable Username display in feature settings before editing it.');if(!PI)throw new Error('Player identity is unavailable in this build.');if($('#overlay').hidden||!$('#player-identity-settings')&&!$('#username-input'))throw new Error('Open Settings → Change username before confirming.');if(textAppearanceBusy())throw new Error('Finish the current save, cloud, image or survey action before changing username.');assertEconomyWritable();if(!PI.unlocked(playerLevel()))throw new Error('Change username unlocks at actual Player Level 2.')}
function assertUsernameContext(context){assertUsernameAccess();const m=slotStore.read();if(!context||profile!==context.profile||m.active!==context.active||m.slots[m.active-1].generation!==context.generation||m.revision!==context.revision||cloudSerial!==context.cloudSerial)throw new Error('The selected save changed. Reopen Change username before confirming again.')}
function beginUsernameChange(){try{assertUsernameAccess();const m=slotStore.read(),context={profile,active:m.active,generation:m.slots[m.active-1].generation,revision:m.revision,cloudSerial,settingsRaw:localStorage.getItem(SETTINGS)};modal('Change username',`<section class="player-identity-settings"><p id="username-rules">${viewCopy("uiC.identity.rules","Use an invented nickname, not personal details. 3–24 ASCII letters, numbers, underscores or hyphens. Names are not globally unique and do not identify a cloud account.")}</p><label for="username-input">${viewCopy("uiC.identity.label","New username")}</label><input id="username-input" type="text" value="${esc(PI.displayUsername(prefs,context.generation))}" minlength="3" maxlength="24" pattern="[A-Za-z0-9_-]{3,24}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="username-rules username-feedback"><div class="sheet-actions">${btn(viewCopy("uiC.identity.confirm","Confirm"),'confirm-username','primary',usernameDisabled())}${btn(viewCopy("uiC.identity.cancel","Cancel"),'cancel-username','ghost')}</div><p id="username-feedback" role="status" aria-live="polite">${viewCopy("uiC.identity.notSaved","Nothing is saved until you confirm.")}</p></section>`,viewTitle("uiC.identity.change","Change username"));if($('#username-input')){usernameContext=context;$('#username-input').focus()}}catch(error){toast(error.message||'The username editor could not open.')}}
function confirmUsername(){let attempted=false,committed=false;try{
 const context=usernameContext;if(!$('#username-input')||!context)throw new Error('Open Settings → Change username and confirm again.');assertUsernameContext(context);const draft=PI.normalizeUsername($('#username-input').value);if(draft===null)throw new Error('Use 3–24 ASCII letters, numbers, underscores or hyphens. No spaces or personal details.');
 const before=localStorage.getItem(SETTINGS);if(before!==context.settingsRaw)throw new Error('Settings changed while this editor was open. Reload before confirming a username.');const base=before===null?{...prefs}:JSON.parse(before);if(!base||typeof base!=='object'||Array.isArray(base))throw new Error('Stored settings cannot be read safely. Reload before changing username.');const next={...base,username:draft},raw=JSON.stringify(next);
 assertUsernameContext(context);if(localStorage.getItem(SETTINGS)!==before)throw new Error('Settings changed in another tab. Reload before confirming a username.');attempted=true;if(!store(SETTINGS,next)||localStorage.getItem(SETTINGS)!==raw)throw new Error('The browser could not verify the settings write.');assertUsernameContext(context);if(localStorage.getItem(SETTINGS)!==raw)throw new Error('Settings changed during write verification.');
 prefs={...prefs,username:draft};context.settingsRaw=raw;committed=true;refreshPlayerIdentity();$('#username-feedback').textContent='Username saved in Slot '+context.active+'.';
 }catch(error){let message=error.message||'The username could not be saved.';if(attempted&&!committed){saveReadBlocked=true;storageOK=false;message='The username was not applied in this tab. Stored settings may have changed; no rollback is guaranteed. Saving is paused. Reload to check before retrying. '+message;const badge=$('.local-badge');if(badge){badge.dataset.saveState='paused';badge.title=message}}const target=$('#username-feedback');if(target){target.textContent=message;target.setAttribute('role','alert')}else toast(message)}refreshUsernameControls();return committed;}
// Optional display preference only. This is NOT a language, claim or gameplay action.
let faucetUiContext=null;
function faucetCooldownCopy(key,params={}){const copy={title:'Better UI for the cooldown of the faucet',precision:'Faucet cooldown decimal places',help:'Display only. Updates every 0.2 seconds; places 4–5 are zero padding, not extra time accuracy.',unlock:'Unlocks at Level 26.',saved:'Cooldown display saved in slot {slot}.',unsaved:'Cooldown display was not saved. Your progress is unchanged.',uncertain:'Saving is paused; reload safely before retrying.',guard:'Reopen Settings in the writable selected slot before changing the cooldown display.',invalid:'Invalid cooldown precision. Choose an integer from 1 to 5.'},source=copy[key],id='faucet.cooldownUi.'+key,text=i18n?.t?.(id,params);return text&&text!==id?text:source.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g,(all,name)=>Object.prototype.hasOwnProperty.call(params,name)?String(params[name]):all)}
function faucetCooldownSettingsHTML(){let dp=null;try{dp=window.BOLevelUI.faucetCooldownPrecision(prefs)}catch(_){}const unlocked=playerLevel()>=26,disabled=!unlocked||dp===null;return `<section id="faucet-cooldown-settings" aria-labelledby="faucet-cooldown-title"><h3 id="faucet-cooldown-title" data-i18n="faucet.cooldownUi.title">${esc(faucetCooldownCopy('title'))}</h3><label for="faucet-cooldown-dp" data-i18n="faucet.cooldownUi.precision">${esc(faucetCooldownCopy('precision'))}</label><select id="faucet-cooldown-dp" aria-describedby="faucet-cooldown-help faucet-cooldown-feedback" ${disabled?'disabled':''}>${dp===null?'<option value="" selected>—</option>':''}${[1,2,3,4,5].map(n=>`<option value="${n}"${dp===n?' selected':''}>${n}</option>`).join('')}</select>${unlocked?'':'<p class="build-note" data-i18n="faucet.cooldownUi.unlock">'+esc(faucetCooldownCopy('unlock'))+'</p>'}<p id="faucet-cooldown-help" class="build-note" data-i18n="faucet.cooldownUi.help">${esc(faucetCooldownCopy('help'))}</p><small class="build-note">≥ 60 s: 01:00… · &lt; 60 s: 59.657</small><p id="faucet-cooldown-feedback" class="build-note" role="status" aria-live="polite">${dp===null?esc(faucetCooldownCopy('invalid')):''}</p></section>`}
function bindFaucetUiSettings(){const root=$('#faucet-cooldown-settings'),select=$('#faucet-cooldown-dp');faucetUiContext=null;if(!root||!select||select.disabled||playerLevel()<26)return;try{faucetUiContext={kind:'faucet-cooldown-display',root,select,profile,run,level:playerLevel(),slot:slotStore.read().active,owner:writerGuard,stamp:runSlotStamp(),cloudSerial,auth:localStorage.getItem(CS.SESSION_KEY),reset:localStorage.getItem(SU.RESET_KEY),profileRaw:localStorage.getItem(PROFILE),runRaw:localStorage.getItem(SAVE)}}catch(_){const feedback=$('#faucet-cooldown-feedback');if(feedback)feedback.textContent=faucetCooldownCopy('guard')}}
function assertFaucetUiContext(context,attempt=null){
 if(!context||faucetUiContext!==context||context.kind!=='faucet-cooldown-display'||context.root!==$('#faucet-cooldown-settings')||context.select!==$('#faucet-cooldown-dp')||!context.root.isConnected||!context.select.isConnected||context.select.disabled||$('#overlay').hidden||playerLevel()<26||playerLevel()!==context.level)throw Error(faucetCooldownCopy('guard'));
 if(document.hidden||!storageOK||passivePolling||textAppearanceBusy()||interest?.status().pending)throw Error(faucetCooldownCopy('guard'));
 if(!conductAllowed())throw Error(faucetCooldownCopy('guard'));slotIdle();assertEconomyWritable();if(!writerGuard)throw Error(faucetCooldownCopy('guard'));writerGuard.assert();
 if(interest?.status().blocked||passiveMoneyController?.status().uncertain||dailyTasks?.status().blocked||dailyTasks?.status().pendingCount||dailyStreak?.status().blocked)throw Error(faucetCooldownCopy('guard'));
 if(profile!==context.profile||run!==context.run||writerGuard!==context.owner||runSlotStamp()!==context.stamp||cloudSerial!==context.cloudSerial||localStorage.getItem(CS.SESSION_KEY)!==context.auth||localStorage.getItem(SU.RESET_KEY)!==context.reset)throw Error(faucetCooldownCopy('guard'));
 if(!attempt)return;
 if(JSON.stringify(profile)!==attempt.profileModelRaw||(run?JSON.stringify(run):null)!==attempt.runModelRaw){saveReadBlocked=true;storageOK=false;throw Error(faucetCooldownCopy('uncertain'))}
 let profileRaw,runRaw;try{profileRaw=localStorage.getItem(PROFILE);runRaw=localStorage.getItem(SAVE)}catch(_){saveReadBlocked=true;storageOK=false;throw Error(faucetCooldownCopy('uncertain'))}
 if(profileRaw!==attempt.profileRaw||runRaw!==attempt.runRaw){saveReadBlocked=true;storageOK=false;throw Error(faucetCooldownCopy('uncertain'))}
}
function captureFaucetUiAttempt(context){
 assertFaucetUiContext(context);const profileModelRaw=JSON.stringify(profile),runModelRaw=run?JSON.stringify(run):null,profileRaw=localStorage.getItem(PROFILE),runRaw=localStorage.getItem(SAVE);
 if(profileRaw!==(lastProfileWriteRaw===null?context.profileRaw:lastProfileWriteRaw)||runRaw!==(lastRunWriteRaw===null?context.runRaw:lastRunWriteRaw)||profileModelRaw!==profileRaw||runModelRaw!==runRaw){saveReadBlocked=true;storageOK=false;throw Error(faucetCooldownCopy('uncertain'))}
 const attempt={kind:'faucet-cooldown-display',profileRaw,runRaw,profileModelRaw,runModelRaw};assertFaucetUiContext(context,attempt);return attempt;
}
function changeFaucetCooldownDp(select){
 if(!viewAllowed('faucetCooldown'))return false;const context=faucetUiContext,feedback=$('#faucet-cooldown-feedback');let previous='',attempted=false,knownFailure=false;
 const pause=()=>{saveReadBlocked=true;storageOK=false};
 try{
  previous=String(window.BOLevelUI.faucetCooldownPrecision(prefs));if(!context||select!==context.select)throw Error(faucetCooldownCopy('guard'));assertFaucetUiContext(context);if(!/^[1-5]$/.test(select.value))throw Error(faucetCooldownCopy('invalid'));const value=Number(select.value),attempt=captureFaucetUiAttempt(context),expectedSettingsRaw=JSON.stringify(prefs);
  let before;try{before=localStorage.getItem(SETTINGS)}catch(error){pause();throw error}if(before!==expectedSettingsRaw){pause();throw Error(faucetCooldownCopy('uncertain'))}const base=JSON.parse(before);if(window.BOLevelUI.faucetCooldownPrecision(base)!==Number(previous))throw Error(faucetCooldownCopy('guard'));
  if(value===Number(previous)){if(feedback)feedback.textContent=faucetCooldownCopy('saved',{slot:context.slot});return true}
  const next={...base,faucetCooldownDp:value},writtenSettingsRaw=JSON.stringify(next),fence=expected=>{assertFaucetUiContext(context,attempt);if(select!==$('#faucet-cooldown-dp')||localStorage.getItem(SETTINGS)!==expected){pause();throw Error(faucetCooldownCopy('uncertain'))}};
  fence(before);attempted=true;const saved=store(SETTINGS,next);let raw;try{raw=localStorage.getItem(SETTINGS)}catch(error){pause();throw error}if(!saved){knownFailure=raw===before;if(!knownFailure)pause();throw Error(faucetCooldownCopy('unsaved'))}if(raw!==writtenSettingsRaw){pause();throw Error(faucetCooldownCopy('uncertain'))}fence(writtenSettingsRaw);
  prefs=next;if(feedback){feedback.setAttribute('data-i18n','faucet.cooldownUi.saved');feedback.setAttribute('data-i18n-params',JSON.stringify({slot:context.slot}));feedback.textContent=faucetCooldownCopy('saved',{slot:context.slot})}return true;
 }catch(_){if(attempted&&!knownFailure)pause();if(select?.isConnected)select.value=previous;if(feedback&&context?.root.isConnected){feedback.removeAttribute('data-i18n');feedback.removeAttribute('data-i18n-params');feedback.textContent=faucetCooldownCopy(saveReadBlocked?'uncertain':'unsaved')}return false}
}
document.addEventListener('change',event=>{const control=event.target.closest('#faucet-cooldown-dp');if(control&&!control.disabled)changeFaucetCooldownDp(control)});

function levelRewardSettingsHTML(){return `<section class="level-reward-settings" ${viewAttribute("aria-label","uiC.settings.rewardsAria","Player level reward settings")}><h3>${viewCopy("uiC.settings.rewardsTitle","Player level rewards")}</h3><label for="xp-decimals-select">XP decimal places · Level 18</label><select id="xp-decimals-select" ${playerLevel()<18?'disabled':''}>${Array.from({length:11},(_,dp)=>`<option value="${dp}" ${xpDecimals()===dp?'selected':''}>${dp}</option>`).join('')}</select><p class="build-note">${playerLevel()<18?(""+viewCopy("uiC.settings.decimalsLocked","Unlocks at Level 18. ")+""):''}${viewCopy("uiC.settings.decimalsNote","Display up to 0–10 decimal places; trailing zeroes are trimmed. Your actual XP keeps its full precision.")}</p>${movingModeButton()}<p class="build-note">Moving Mode unlocks at Level 10. Continue a run to move whole panels by their handles; text, individual cards and the background cannot be edited. Save keeps the layout after reloading, independently in each save slot. Open Moving Mode again and click Reset to restore and save the original layout.</p>${level10DealButton(true)}<p class="build-note">${playerLevel()<10?(""+viewCopy("uiC.settings.dealLocked","The optional Level 10 deal unlocks at Level 10.")+""):(""+viewCopy("uiC.settings.dealRules","Optional deal: +1 Hand Size, +5% final Chips and +1% final Mult; −$3 when a round ends. Toggle again to remove all deal buffs and future taxes. The extra hand slot fills on the next normal draw; already-dealt cards stay in hand. Finished-round taxes are not refunded.")+"")}</p></section>`}
function paintSettingsLocaleLeaves(){refreshMusicStatus();refreshLevel10Controls()}
window.BOI18n?.onChange?.(paintSettingsLocaleLeaves);

const EMERALD_SKINS=Object.freeze(['green','bronze','silver','gold','frost','shadow','rose','holo','foil','polychrome']);
const EMERALD_SKIN_LABELS=Object.freeze({green:'Green',bronze:'Bronze',silver:'Silver',gold:'Gold',frost:'Frost',shadow:'Shadow',rose:'Rose',holo:'Holo',foil:'Foil',polychrome:'Polychrome'});
function emeraldSkin(){return EMERALD_SKINS.includes(prefs.emeraldSkin)?prefs.emeraldSkin:'green'}
/* The skin is one attribute on the root element, so every surface that paints
   .emerald-framed-portrait (table, blackjack, survey, darts, slots, late levels) picks it
   up from emerald.css at once. Green removes the attribute: the shipped look is untouched. */
function paintEmeraldSkin(){const skin=emeraldSkin(),root=document.documentElement;if(skin==='green'){if(root.hasAttribute('data-emerald-skin'))root.removeAttribute('data-emerald-skin')}else if(root.getAttribute('data-emerald-skin')!==skin)root.setAttribute('data-emerald-skin',skin);return skin}
function syncEmeraldSkinButtons(){const skin=emeraldSkin();for(const button of document.querySelectorAll('[data-action="emerald-skin"]'))button.setAttribute('aria-pressed',String(button.dataset.skin===skin))}
function emeraldSkinSettingsHTML(){
 const current=emeraldSkin();
 return '<section id="emerald-skin-settings" class="panel" aria-labelledby="emerald-skin-title"><h3 id="emerald-skin-title" data-i18n="settings.emeraldSkin.title">Emerald skins</h3><div class="emerald-skin-buttons">'+EMERALD_SKINS.map(value=>'<button type="button" class="btn ghost small emerald-skin-option" data-action="emerald-skin" data-skin="'+value+'" aria-pressed="'+(current===value)+'"><span class="emerald-skin-swatch" data-skin="'+value+'" aria-hidden="true"></span><span data-i18n="settings.emeraldSkin.'+value+'">'+EMERALD_SKIN_LABELS[value]+'</span></button>').join('')+'</div><p class="build-note" data-i18n="settings.emeraldSkin.note">All ten looks are available now. The emerald outline and glow stay in every skin.</p></section>';
}
function emeraldPlacementSettingsHTML(){
 if(playerLevel()<5)return '';const current=prefs.emeraldPlacement||(prefs.emeraldFollowing===true?'':'below');
 return '<section id="emerald-placement-settings" class="panel" aria-labelledby="emerald-placement-title"><h3 id="emerald-placement-title" data-i18n="settings.emeraldPlacement.title">Emerald position</h3><div class="emerald-placement-buttons">'+[['left','Emerald Left'],['right','Emerald Right'],['below','Emerald Below']].map(([value,label])=>'<button type="button" class="btn ghost small" data-action="emerald-placement" data-placement="'+value+'" aria-pressed="'+(current===value)+'"><span data-i18n="settings.emeraldPlacement.'+value+'">'+label+'</span></button>').join('')+'</div><p class="build-note" data-i18n="settings.emeraldPlacement.note">On roomy desktops, Left and Right sit beside the table. Smaller screens keep those alignments in a reserved area below. Below centers Emerald underneath. Choosing a position pauses floating Following without erasing its saved preference. Turn Following on to resume it.</p></section>';
}
function paintEmeraldFollow(node,on){
 if(!node)return;
 viewScalarLeaf(node,on?'settings.emeraldFollowing.on':'settings.emeraldFollowing.off',on?'Emerald follows scrolling: On':'Emerald follows scrolling: Off');
}
function emeraldFriendshipSettingsHTML(){
 const pet=ER.progress(profile,playerLevel());if(!pet.unlocked||pet.level<5)return '';const f=EF.info(profile.emeraldFriendship),on=prefs.emeraldFollowing===true&&!Object.prototype.hasOwnProperty.call(prefs,'emeraldPlacement');
 const num=(v,o)=>{const H=window.BOI18nAuthored;return H?.numberParameter?.(String(v),o)??String(v)};
 const summary=viewSpan('settings.friendshipSummary','Friendship Lv{level} · {fp}/{required} FP · {niceness}% niceness{veryNice}. Total effective FP ÷ 3; 600 FP = 200%, with no 100% baseline or cap. New workshop jobs take {seconds} seconds; existing jobs keep their saved finish time.',{level:f.level,fp:num(f.fp,{group:true}),required:num(f.required,{group:true}),niceness:num(f.nicenessText),veryNice:f.veryNice?' · VeryNice':'',seconds:num(f.workMs/1000,{group:true})});
 return '<section id="emerald-friendship-settings" class="panel"><h3 data-i18n="settings.friendship">Emerald friendship</h3><p>'+summary+'</p><button id="emerald-following" type="button" class="btn ghost small" data-action="toggle-emerald-follow" aria-pressed="'+on+'" data-i18n="'+(on?'settings.emeraldFollowing.on':'settings.emeraldFollowing.off')+'">Emerald follows scrolling: '+(on?'On':'Off')+'</button><p class="build-note">Optional floating companion while scrolling; off by default. It can cover part of the table. Quiet tucks away the speech bubble. Blackjack unlocks at Emerald Level 3; only completed rounds earn +1 FP.</p></section>';
}
function saveEmeraldPreference(key,value){
 let attempted=false;try{assertEconomyWritable();slotIdle();const level=playerLevel(),pet=ER.progress(profile,level),placement=key==='emeraldPlacement';
  if(document.hidden||animating||slotBusy||customImageBusy||cloudPending||passivePolling||movingPanels?.status().editing||(placement?level<5:key!=='emeraldSkin'&&!pet.unlocked)||key==='emeraldFollowing'&&pet.level<5)throw new Error('Finish the current action before changing Emerald settings.');
  if(placement){if(!['left','right','below'].includes(value))throw new Error('Choose Left, Right or Below.');if($('#overlay').hidden||!$('#emerald-placement-settings'))throw new Error('Open Settings before changing Emerald position.')}else if(key==='emeraldFollowing'){if(typeof value!=='boolean')throw new Error('Choose On or Off.')}else if(key==='blackjackColor'){if(!blackjackUnlocked()||!['blue','purple','pink','red','orange','gold'].includes(value))throw new Error('Choose a non-green Blackjack color.')}else if(key==='emeraldSkin'){if(!EMERALD_SKINS.includes(value))throw new Error('Choose an Emerald skin.')}else throw new Error('Unknown Emerald setting.');
  const owner=profile,origin=run,stamp=JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature]),raw=localStorage.getItem(SETTINGS),stored=raw===null?{}:JSON.parse(raw);
  if(!stored||typeof stored!=='object'||Array.isArray(stored))throw new Error('Saved settings need attention.');const next={...stored,[key]:value};if(key==='emeraldFollowing'&&value===true)delete next.emeraldPlacement;
  assertEconomyWritable();if(profile!==owner||run!==origin||JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature])!==stamp||localStorage.getItem(SETTINGS)!==raw)throw new Error('The save slot or settings changed. Reopen Settings.');
  attempted=true;if(!store(SETTINGS,next)||localStorage.getItem(SETTINGS)!==JSON.stringify(next))throw new Error('Settings readback did not match.');assertEconomyWritable();if(profile!==owner||run!==origin||playerLevel()!==level||JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature])!==stamp)throw new Error('The save context changed during the settings write.');
  prefs={...prefs,...stored,[key]:value};if(key==='emeraldFollowing'&&value===true)delete prefs.emeraldPlacement;if(key==='emeraldSkin'){paintEmeraldSkin();syncEmeraldSkinButtons()}const choice=prefs.emeraldPlacement||(prefs.emeraldFollowing===true?'':'below');for(const button of $('#emerald-placement-settings')?.querySelectorAll('[data-action="emerald-placement"]')||[])button.setAttribute('aria-pressed',String(button.dataset.placement===choice));const follow=$('#emerald-following');if(follow){const on=prefs.emeraldFollowing===true&&!Object.prototype.hasOwnProperty.call(prefs,'emeraldPlacement');paintEmeraldFollow(follow,on);follow.setAttribute('aria-pressed',String(on))}
  const table=$('#emerald-blackjack-table');if(key==='blackjackColor'&&table){table.dataset.playerColor=value;for(const b of table.querySelectorAll('[data-action="blackjack-color"]'))b.setAttribute('aria-pressed',String(b.dataset.color===value))}emerald?.update();toast('Emerald setting saved.');return true;
 }catch(error){if(attempted){saveReadBlocked=true;storageOK=false;slotFailure(new Error('Emerald settings saving is uncertain. Reload safely to inspect it. '+error.message))}else toast(error.message);return false}
}
function refreshPetControls(){const cur=['none','mothling','beetle'].includes(prefs.companionPet)?prefs.companionPet:'none';document.querySelectorAll('[data-action="set-pet"]').forEach(b=>{const on=b.dataset.pet===cur;b.classList.toggle('primary',on);b.classList.toggle('ghost',!on);b.setAttribute('aria-pressed',String(on));});}
function companionPetHTML(){const cur=['none','mothling','beetle'].includes(prefs.companionPet)?prefs.companionPet:'none';const pet=(id,name,desc)=>`<button type="button" class="btn ${cur===id?'primary':'ghost'} small" data-action="set-pet" data-pet="${id}" aria-pressed="${cur===id}">${esc(viewName(name))}</button>`;return `<section class="settings-companion-pet"><div class="eyebrow">${viewCopy('uiC.pets.title','Companion Pet')}</div><p>${viewCopy('uiC.pets.choose','Choose companion pet')}</p><div class="actions">${pet('none','No pet','')}${pet('mothling','Mothling','')}${pet('beetle','Hive Beetle','')}</div><p class="build-note">${esc(viewName(cur==='mothling'?'Mothling':cur==='beetle'?'Hive Beetle':'No pet'))}: ${esc(viewText(cur==='mothling'?'uiC.pets.mothling.desc':cur==='beetle'?'uiC.pets.beetle.desc':'uiC.pets.none.desc',cur==='mothling'?'Start each run with +1 discard.':cur==='beetle'?'Start each run with +1 hand.':'No companion bonus.'))}</p></section>`}
function settings(repairNavigation=false){textStyleFeedback='';let selected;try{selected=slotStore.read().active}catch(error){slotFailure(error);return}modal('Your table, your settings',`${window.BOLevelUI?.themeOptions(prefs)||''}${difficultyOptionsHTML()}${companionPetHTML()}${settingsSaveHTML()}${instantActionsHTML()}${levelRewardSettingsHTML()}${viewOptionsHTML()}${window.BOPowerSettingsUI.render(profile,prefs)}<p id="power-settings-feedback" class="build-note" role="status" aria-live="polite"></p><section${viewSurface('languages')}>${languageSettingsHTML()}</section>${progressTransferSettingsHTML()}${window.BOFunpack?.settingsHTML?.()||''}${nativeStorySettingsHTML()}<div class="settings-tools">${btn(esc(viewText('app.slot.button','Save slots · Slot {slot}',{slot:String(selected)})),'save-slots','primary small')}${playerLevel()===100?btn('Level 100 choices','level100-choices','ghost small'):''}${btn('Account / Cloud','cloud-account','primary small')}${btn('Detailed statistics','show-stats','ghost small',!attentiveFeatureEnabled('statistics'))}${btn('iPad / install help','ipad-help','ghost small')}${playerLevel()>=31?btn('Fullscreen','enter-fullscreen','ghost small')+btn('Exit fullscreen / minimize','exit-fullscreen','ghost small'):''}</div>${playerLevel()>=31?'<p class="build-note">Fullscreen requires your click and browser support. Exit returns to the browser; a webpage cannot minimize your OS window. Use your device’s window controls.</p>':''}<p class="build-note">The few unspecified XP/claim values use working defaults. <button class="btn ghost small" data-level-action="details">View level rules & defaults</button></p><p class="build-note">${playerBuffs().luckMultiplier>=1.375?(""+viewCopy("uiC.settings.luck57","Level 57 luck active: relative +10% on Level 17 luck (×1.25 ×1.10 = ×1.375; +37.5% total).")+""):playerBuffs().luckMultiplier>1?(""+viewCopy("uiC.settings.luck17","Level 17 luck active: +25% (×1.25).")+""):(""+viewCopy("uiC.settings.luckLocked","Level 17 unlocks +25% luck (×1.25).")+"")}${viewCopy("uiC.settings.luckRules"," Listed proc probabilities stack with each active Oops ×2 and an active Luck Potion ×2, capped at 100%. Potion drops cap at 50%; Boss Disabler stays fixed at 1 in 20. Shop rarity and edition rates stay unchanged. Collection shows base odds.")}</p>${usernameSettingsHTML()}${levelRewardSettingsHTML()}<section${viewSurface('faucetCooldown')}>${faucetCooldownSettingsHTML()}</section><section${viewSurface('emeraldPanel')}>${emeraldPlacementSettingsHTML()}${emeraldFriendshipSettingsHTML()}</section><section${viewSurface('sound')}><h3 data-i18n="settings.soundMusic">Sound & music</h3><div id="soundtrack-credits"${casinoPreludeHere()?' data-casino-prelude':''}>${soundtrackCreditsHTML()}</div><p class="build-note">Audio starts after a tap. Choose your track below.</p><div class="audio-controls"><div><label for="sound-select">Sound effects</label><select id="sound-select" data-audio-setting><option value="on" ${prefs.sound?'selected':''}>On</option><option value="off" ${!prefs.sound?'selected':''}>Off</option></select></div><div><label for="music-select">Background music</label><select id="music-select" data-audio-setting ${!musicSwitchEnabled()?'disabled':''}>${!musicSwitchEnabled()?'<option value="locked">Unlocks at Level 2</option>':`<option value="on" ${prefs.music?'selected':''}>On</option><option value="off" ${!prefs.music?'selected':''}>Off</option>`}</select></div></div><label for="music-track">${viewCopy(playerLevel()>=36?"uiC.music.header.level36":"uiC.music.header.base",playerLevel()>=36?"Soundtrack · Player 36 playlist + two extra licensed recordings · classic casino at 24 · two more at 27":"Soundtrack · originals + Deadly Roulette at Level 2 · classic casino at 24 · two more at 27")}</label><select id="music-track" data-audio-setting ${!musicEnabledHere()?'disabled':''} ${!musicEnabledHere()?'disabled':''}>${musicTracks().map(t=>`<option value="${esc(t.id)}" ${effectiveAudioPrefs().track===t.id?'selected':''} ${!trackUnlocked(t.id)?'disabled':''}${viewOptionCopy('uiC.music.option.',t.name+(t.genre?' · '+t.genre:'')+(!trackUnlocked(t.id)?' · Level '+(t.unlockLevel||t.unlockMusicLevel||(t.id==='casino_lounge'?24:2)):''))}</option>`).join('')}</select><label for="sfx-volume">Effects volume <output id="sfx-volume-value">${viewVolumePercentHTML(prefs.sfxVolume)}</output></label><input id="sfx-volume" data-audio-setting type="range" min="0" max="100" value="${Math.round(prefs.sfxVolume*100)}"><label for="music-volume">Music volume <output id="music-volume-value">${viewVolumePercentHTML(prefs.musicVolume)}</output></label><input id="music-volume" data-audio-setting type="range" min="0" max="100" value="${Math.round(prefs.musicVolume*100)}"><div class="sheet-actions" style="margin:0 0 22px">${btn('Enable audio / test sound','test-audio','ghost small')}</div></section><hr class="settings-divider"><label for="motion-select">Card animations</label><select id="motion-select"><option value="on" ${prefs.motion?'selected':''}>On · cards, scoring and celebrations</option><option value="off" ${!prefs.motion?'selected':''}>Off · reduced motion</option></select><label for="speed-select">Scoring speed</label><select id="speed-select">${[[.5,'0.5× · Slow'],[1,'1× · Normal'],[2,'2× · Fast'],[4,'4× · Very fast']].map(([value,label])=>`<option value="${value}" ${Number(prefs.speed||1)===value?'selected':''}${viewOptionCopy('uiC.settings.speed.',label)}</option>`).join('')}</select><section${viewSurface('customImages')}>${customImagesSettingsHTML()}</section><section${viewSurface('textAppearance')}>${textAppearanceSettingsHTML()}</section><label for="seed-input">Seed for next new run (optional)</label><input id="seed-input" placeholder="Leave blank for a fresh shuffle" maxlength="80" value="${esc(prefs.seed||'')}"><div class="sheet-actions">${btn('Save settings','save-settings','primary')}</div><p class="inline-note">Autosaves stay in the selected slot on this device/browser. Optional cloud transfers happen only when you choose them in Account / Cloud. Exported backups and manual cloud saves include any selected custom images.</p><section class="danger-zone"${viewSurface('resetProgress')}><h3>Reset progress</h3><p>Start fresh at Level 1. This removes your saved run, levels, coins, unlocks and statistics after typed confirmation.</p>${btn('Reset current slot','reset-progress','danger small')}</section><p class="build-stamp">${BUILD_STAMP}${buildWatchNeeds(BUILD_STAMP,buildWatchLatest)?" \u00b7 latest "+esc(buildWatchLatest):""}</p>`,null,()=>{bindSettingsLevelDeal();bindSettingsSave();bindInstantActions();},repairNavigation===true);refreshTextAppearanceControls()}
function buildNotes(){modal('An honest foundation',`<p><b>Implemented catalog:</b> ${E.decks.length} decks, ${E.jokers.length} functional Jokers, ${E.tags?.length||0} tags. ${(window.BOAchievements||[]).length} vanilla achievements are catalogued; only supported milestones unlock.</p><p>The goal is a complete, expandable poker roguelike—not a row of fake cards. This build is a foundation, not full vanilla parity. Read COVERAGE-ENGINE.md in the source package for exact gaps and simplifications.</p><p>8 Antes means 24 available blind slots. Skips reduce rounds actually played. Only Red and Blue start unlocked; the others unlock by winning the preceding deck. ${stakeList().length} stake difficulties are implemented; progression unlocks the next stake separately for each deck.</p><p>Original HTML/CSS art; no official game assets. Single-player, local-first. Public hosting requires parental approval; opening the standalone HTML does not upload anything.</p>`)}
function marketForfeitWarning(){const a=profile.stockMarket?.active;return a?'<p class="inline-note">A pending Stock Market prediction belongs to origin '+esc(a.runId)+'. Replacing the run forfeits its game$'+esc(a.stake)+' stake and any possible return. It will never pay your new run. A forfeit reason stays in history.</p>':''}
let pendingKartRetire=null;
function kartRetireButton(){return E.kartSaleBlocked(run)?btn('Retire race without selling','retire-kart','ghost small'):'';}
function openKartRetire(){
 try{
  assertEconomyWritable();slotIdle();if(!kartTableVisible()||!E.kartSaleBlocked(run))throw Error('An Eternal Saga Joker must block the normal sale.');
  const gate={run,owner:writerGuard,epoch:nativeRewardEpoch(),raw:localStorage.getItem(SAVE),controller:run.kart.controller,element:null};
  modal('Retire race without selling?',`<p>An Eternal Mario Saga Joker blocks the sale. Retiring removes only Mario Kart World for no sale proceeds. The frozen Bank returns with $0.50 for each whole race coin. You keep all your other Jokers and continue this run.</p><div class="sheet-actions">${btn('Confirm retirement','confirm-retire-kart','danger')}${btn('Keep racing','close-modal','ghost')}</div>`,null,()=>{gate.element=$('#dialog-body [data-action="confirm-retire-kart"]');pendingKartRetire=Object.freeze(gate);});
 }catch(error){toast(error.message);return false;}
}
function assertKartRetire(gate,el){
 if(!gate||pendingKartRetire!==gate||gate.element!==el||el!==$('#dialog-body [data-action="confirm-retire-kart"]')||$('#overlay').hidden||gate.run!==run||gate.controller!==run.kart?.controller||gate.owner!==writerGuard||gate.epoch!==nativeRewardEpoch()||!kartTableVisible()||!E.kartSaleBlocked(run))throw Error('Reopen the original Kart retirement confirmation.');
}
function finishKartRetire(){
 const gate=nativeCoreProjection?.kartRetire;
 if(!gate||gate!==pendingKartRetire)throw Error('The original Kart retirement confirmation is required.');
 return act(()=>{E.retireBlockedKart(run,gate.controller);nativeCoreUI(()=>{pendingKartRetire=null;});closeModal();},'',{action:'retire-kart'});
}
function openJokerSale(el){let i;try{i=ownedJokerIndex(el);}catch(error){toast(error.message);return false;}
 const j=run.jokers[i],kart=E.kartOpen(run)&&j.uid===run.kart.controller,blocked=kart&&E.kartSaleBlocked(run);
 const details=kart?(blocked?'An Eternal Mario Saga Joker blocks the whole sale. Confirming will not sell anything. To keep this run and all Saga Jokers, use Retire race without selling.':'This restores the Bank and sells Mario Kart World and every owned Mario Saga Joker together.'):'This Joker will leave your run. Its scoring effect will be lost.'+(E.honeyStock(j)?' Its Honey is sold with it.':'')+(E.kartLive(run)&&E.isSagaJoker(j.id)?' Purse cap applies.':'');
 modal('Sell '+jokerDef(j).name+'?',`<p>${details}</p><div class="sheet-actions">${btn('Confirm sale','confirm-sell-joker','danger',false,`data-index="${i}" data-uid="${esc(j.uid)}" data-run-id="${esc(run._uiId||'')}"`)}${blocked?kartRetireButton():''}${btn('Keep Joker','close-modal','ghost')}</div>`);
}
function assertAbandonReady(phase){slotIdle(phase);if(slotBusy||customImageBusy||movingPanels?.status().editing)throw new Error('Finish the current edit before abandoning this run.');if(!run||!['select','play','cashout','shop','pack'].includes(run.phase))throw new Error('This run has already ended.')}
function confirmAbandonRun(){try{assertAbandonReady();const context={run,market:JSON.stringify(profile.stockMarket?.active||null)};modal('Abandon this run?',`${E.isBossRush(run)?'<p data-i18n="rush.abandon">This ends Boss Rush without recording a classic loss. Earned player XP, unlocks, save slots and settings stay saved. Uncollected cashout and pack choices are forfeited.</p>':E.kartOpen(run)?'<p>This ends the run, retires Mario Kart World without selling your Saga Jokers, and restores the Bank and whole race coins once. Uncollected cashout and pack choices are forfeited.</p>':'<p>This ends your current run and counts as a loss. Earned player XP, unlocks, save slots and settings stay saved. Uncollected cashout and pack choices are forfeited.</p>'}${pendingMarket()?'<p class="inline-note">Your pending Stock Market prediction, its stake and any possible return will also be forfeited.</p>':''}<div class="sheet-actions">${btn(pendingMarket()?'Forfeit prediction & abandon run':'Abandon run','confirm-abandon-run','danger')}${btn('Keep my run','close-modal','ghost')}</div>`);if(!$('#overlay').hidden)pendingAbandonRun=context}catch(error){toast(error.message)}}
function assertAbandonSource(input,inside=false){
  if(!input.pending||input.pending!==pendingAbandonRun||input.pending.run!==run||input.pending.market!==JSON.stringify(profile.stockMarket?.active||null)||$('#overlay').hidden||$('#dialog-body [data-action="confirm-abandon-run"]')!==input.element)throw Error('The run or prediction changed. Reopen Abandon run to confirm the current state.');
  assertAbandonReady(inside?{nativeTransaction:true}:undefined);
 }
 function abandonCurrentRun(){const context=pendingAbandonRun,staged=nativeCoreProjection?.abandon;let completed=false;const saved=act(()=>{assertAbandonReady();if(!context||(staged?staged.pending!==context:context.run!==run)||context.market!==JSON.stringify(profile.stockMarket?.active||null))throw new Error('The run or prediction changed. Reopen Abandon run to confirm the current state.');const next=staged?run:JSON.parse(JSON.stringify(run));if(staged&&next.phase==='cashout')foldNativePassiveMoney(nativeCoreProjection,true);E.abandon(next);forfeitMarketForReplacement('Confirmed abandonment of origin run: stake and possible return forfeited.');nativeCoreUI(()=>{market?.reset();abandonedReview=null;});run=next;selected=[];page='home';if(playerLevel()>=8)tab='decks';closeModal();completed=true},'',{action:'abandon'});if(completed)nativeCoreUI(()=>toast(saved?'Run abandoned. Earned XP and unlocks are saved.':'Run ended in this tab, but saving failed. Reload may restore the earlier run.'));return saved}
const rankHandCopy='Prismatic reward: choose one hand to start 3 levels higher.',rankHandBlank='Choose a poker hand…';
function rankStartChoiceRequired(){return !tutorialActive()&&CS.playerRank.read(profile).tier>=11}
function rankStartRequired(){return rankStartChoiceRequired()||deckId==='colourful'}
function freshSetup(mode,p=profile){return {mode,deck:deckId,stake:chosenStake().id,seed:prefs.seed||null,rank:CS.playerRank.read(p).tier,level:p.progression.level,market:JSON.stringify(p.stockMarket?.active||null)}}
/* v19-26·m: a fresh-run confirmation is about the RUN it replaces, not about the bytes of
   the save. The passive-money ticker, the potion mirror and the 1000 ms persist all rewrite
   the RUN key while the sheet is open, so comparing the whole raw string refused every fresh
   start at rank 11+ (where the hand picker makes the confirmation commit early). Identity is
   the run id the rest of the app already trusts plus the position that proves it is that run:
   money, passive ticks and mirror rewrites are irrelevant, a replaced run is still caught. */
function savedRunIdentity(raw,memory){
 if(typeof raw!=='string')return null;
 let saved=null;
 try{saved=JSON.parse(raw)}catch(_){return 'unparsable'}
 if(!saved||typeof saved!=='object')return null;
 return JSON.stringify([saved._uiId??memory?._uiId??null,saved.phase??null,saved.round??null,saved.blindIndex??null]);
}
function freshSheet(mode){return {setup:Object.freeze(freshSetup(mode)),run,identity:savedRunIdentity(localStorage.getItem(SAVE),run),stamp:nativeRewardEpoch(),owner:writerGuard,keys:rankStartChoiceRequired()?Object.freeze(E.startingHandKeys(playerLevel())):null,choice:null,control:null,picker:null}}
function freshHandPicker(c){return c.keys?`<p><label for="rank-start-hand">${viewCopy('uiC.ranks.startHand',rankHandCopy)}</label></p><select id="rank-start-hand" style="max-width:100%" required><option value="" data-i18n="uiC.ranks.chooseHand" selected disabled>${esc(rankHandBlank)}</option>${c.keys.map(k=>`<option value="${k}" data-i18n="catalog.hands.${k}.name">${esc(handNames[k])}</option>`).join('')}</select>`:''}
function mountFreshSheet(c,action){
 c.control=$('#dialog-body [data-action="'+action+'"]');c.picker=$('#dialog-body #rank-start-hand');pendingRankStart=c;
 c.picker?.addEventListener('change',event=>{
  if(pendingRankStart!==c||event.isTrusted!==true||event.target!==c.picker||!c.control?.isConnected)return;
  c.choice=c.keys.includes(c.picker.value)?c.picker.value:null;c.control.disabled=c.choice===null;
 });
}
function freshSource(mode,element){const c=pendingRankStart,proof={pending:c,mode,element,hand:c?.choice??null};assertFreshSource(proof);if((c.keys||c.setup.deck==='colourful')&&c.identity!==savedRunIdentity(localStorage.getItem(SAVE),run))throw Error('The saved RUN changed. Reopen the confirmation.');return Object.freeze(proof)}
function assertFreshSource(proof){
 const c=proof.pending,action=proof.mode==='classic'?'confirm-new':'confirm-boss-rush',node=$('#dialog-body [data-action="'+action+'"]');
   if(!c||pendingRankStart!==c||c.run!==run||c.stamp!==nativeRewardEpoch()||c.owner!==writerGuard||$('#overlay').hidden||c.control!==node||node!==proof.element||!node||node.disabled||!deckUnlocked(c.setup.deck)||JSON.stringify(c.setup)!==JSON.stringify(freshSetup(proof.mode))||c.choice!==proof.hand||c.keys&&(!proof.hand||!c.keys.includes(proof.hand)||c.picker!==$('#dialog-body #rank-start-hand')||c.picker.value!==proof.hand))throw Error('The deck, hand choice or save changed. Reopen the confirmation.');
}
 function confirmNew(){pendingRunReplacement=null;if(nativeNewRunConfirmationRequired()){const copy=window.BOEmeraldAttentive.newGameCopy(i18n?.getLocale()||'en-US'),deck=E.playableDecks.find(d=>d.id===deckId),c=freshSheet('classic');modal(copy.title,`<p><strong>${esc(copy.selected)}: ${esc(viewName(deck?.name||deckId))} · ${esc(viewName(chosenStake().name))}</strong></p><p>${esc(copy.effect)}</p>${marketForfeitWarning()}${freshHandPicker(c)}${window.BOFunpack?.curseHTML?.()||''}<div class="sheet-actions">${btn(pendingMarket()?'Forfeit prediction & start new run':copy.start,'confirm-new','danger',!!c.keys)}${run?btn(copy.resume,'resume','primary'):''}${btn(copy.cancel,'close-modal','ghost')}</div>`,null,()=>mountFreshSheet(c,'confirm-new'),false,true)}else startNew()}
let pendingDailySeed=null;
function dailyDateKey(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function dailyRecord(){return profile.dailyChallenge&&typeof profile.dailyChallenge==='object'&&!Array.isArray(profile.dailyChallenge)?profile.dailyChallenge:null}
function dailyDoneToday(){const r=dailyRecord();return !!(r&&r[dailyDateKey()])}
function recordDailyResult(){try{if(!run||typeof run.seed!=='string'||!run.seed.startsWith('DAILY-')||!['won','lost'].includes(run.phase))return;const key=run.seed.slice(6);if(!/^\d{4}-\d{2}-\d{2}$/.test(key))return;if(!profile.dailyChallenge||typeof profile.dailyChallenge!=='object'||Array.isArray(profile.dailyChallenge))profile.dailyChallenge={};if(!profile.dailyChallenge[key])profile.dailyChallenge[key]={result:run.phase==='won'?'win':'loss',ante:run.ante||0,at:new Date().toISOString()};}catch(_){}}
function dailyPanelHTML(){const key=dailyDateKey(),rec=dailyRecord(),done=!!(rec&&rec[key]);return `<section class="panel daily-challenge-panel" data-daily-challenge="1"><div class="section-head"><div><div class="eyebrow">${viewCopy('uiC.daily.title','Daily Challenge')}</div><h3>${viewCopy('uiC.daily.today','Today’s Daily Challenge')}</h3></div><span class="meta-badge">${viewCopy('uiC.daily.seed','Daily seed')}: ${esc(key)}</span></div><p>${done?viewCopy('uiC.daily.done','Completed today')+' · '+(rec[key].result==='win'?viewCopy('uiC.daily.challenge.win','Daily Challenge complete'):viewCopy('uiC.daily.challenge.loss','Daily Challenge ended')):viewCopy('uiC.daily.note','Same seed for everyone today. One tracked attempt per day.')}</p>${btn(viewCopy('uiC.daily.start','Start Daily Challenge'),'start-daily','primary',done)}</section>`}
function startDaily(){if(dailyDoneToday())return;pendingDailySeed='DAILY-'+dailyDateKey();startNew();}
function startNew(confirmed=false,mode='classic'){
 if(!confirmed&&nativeNewRunConfirmationRequired()){confirmNew();return;}
 return act(()=>{
  const frame=nativeCoreProjection,proof=frame?.freshStart,ranked=rankStartRequired(),setup=freshSetup(mode);
  if(!deckUnlocked(deckId))throw Error(deckLockText(deckId)||'Choose an unlocked deck.');
  if(ranked&&(!proof||typeof frame.constructStart!=='function'))throw Error('Confirm the fresh run in the current writable save. No rank reward was started.');
  if(proof&&(proof.mode!==mode||JSON.stringify(setup)!==JSON.stringify(proof.pending.setup)))throw Error('The confirmed fresh-run setup changed.');
  const options={mode,stake:setup.stake,playerLevel:setup.level,rankRewardTier:setup.rank,coinUnlocks:coinUnlockIds(),handSortMode:prefs.handSortMode,level10Deal:playerLevel()>=10&&prefs.level10Deal===true,difficulty:difficultyMode(),companionPet:prefs.companionPet||'none'};
  if(proof?.hand)options.rankStartHand=proof.hand;
  const dailySeed=pendingDailySeed;const next=frame?.constructStart?frame.constructStart(deckId,dailySeed||prefs.seed||undefined,options):E.newRun(deckId,dailySeed||prefs.seed||undefined,options);
  if(PT&&playerLevel()>=12)E.setPotionState?.(next,profile.potions,Date.now());forfeitMarketForReplacement();nativeCoreUI(()=>market?.reset());run=next;try{window.BOFunpack?.applyRun?.(run);}catch(_){/* An unknown curse never blocks the run. */}run._uiSeeded=!!(prefs.seed||dailySeed);pendingDailySeed=null;run._uiId=newRunId();ER.seedRun(profile,run);if(SM)run._stockMarket=profile.stockMarket;if(!hasRunMode(run))profile.runs++;selected=[];page='game';closeModal();nativeCoreUI(()=>window.scrollTo(0,0));
 });
}
function setAppRun(s,confirmed=false){
 if(E.kartOpen(run)||E.hasKartMarker(s))throw Error('This RUN-only action cannot replace or restore a Kart race. No save changed.');
 if(nativeFeatureBusy||tutorialActive()||storyEndingActive())throw Error('Exit the saved guide before replacing its native run.');if(E.rankStartWitness(s)||!validRun(s))throw new Error('Invalid run.');assertEconomyWritable();if(pendingMarket()&&s!==run&&confirmed!==true){pendingRunReplacement=s;modal('Replace origin run?',`<p>This replacement changes your current run.</p>${marketForfeitWarning()}<div class="sheet-actions">${btn('Forfeit prediction & replace run','confirm-set-run','danger')}${btn('Keep my run','close-modal','ghost')}</div>`);return false}if(s!==run){forfeitMarketForReplacement();market?.reset()}passiveHeartbeat();capturePassiveJoker();cancelMotion();run=CS.bindRankRewards(profile,s);if(!['easy','normal','advanced'].includes(run.difficulty))run.difficulty='normal';capturePassiveJoker();if(!run._uiId)run._uiId=newRunId();if(SM)run._stockMarket=profile.stockMarket;dailyTasks?.recover(run);pullPotionState();syncPotionClock();pendingRunReplacement=null;page='game';selected=[];persist();void dailyTasks?.retry();render();return true
}
let pendingBossRush=null;
 function confirmBossRush(){try{assertEconomyWritable();pendingBossRush={run,stamp:runSlotStamp(),market:JSON.stringify(profile.stockMarket?.active||null)};const c=freshSheet('boss-rush');modal(i18n?.t('rush.confirm')||'Start Boss Rush?',`<p data-i18n="rush.rules">Five distinct Boss blinds: one real opening shop and four shops between bosses. Genuine hand-play XP, native Bank and Potion/Frenzy effects stay real. No classic run, win, loss, statistics, task, collection or Emerald game-win rewards.</p><p data-i18n="rush.replace">This replaces your current run. Earned player progress, settings and other save slots stay saved.</p>${marketForfeitWarning()}${freshHandPicker(c)}<div class="sheet-actions">${btn('Start Boss Rush','confirm-boss-rush','primary',!!c.keys,'data-i18n="rush.accept"')}${btn('Cancel','close-modal','ghost')}</div>`,null,()=>mountFreshSheet(c,'confirm-boss-rush'),false,true)}catch(error){pendingBossRush=null;toast(error.message)}}
function assertBossRushConfirmation(c,sourceRun,element){
 const control=$('#dialog-body [data-action="confirm-boss-rush"]');
 if(!c||c.run!==sourceRun||c.stamp!==runSlotStamp()||c.market!==JSON.stringify(profile.stockMarket?.active||null)||$('#overlay').hidden||!control||element&&control!==element)throw Error('The run or save changed. Reopen Boss Rush to confirm.');
}
function assertBossRushSource(proof){
 if(proof.pending!==pendingBossRush||proof.run!==run)throw Error('The run or save changed. Reopen Boss Rush to confirm.');
 assertBossRushConfirmation(proof.pending,proof.run,proof.element);
}
function startBossRush(){try{
 assertEconomyWritable();
 const proof=nativeCoreProjection?.bossRush;
 if(proof){
  if(proof.pending!==pendingBossRush||nativeCoreProjection.bossRushStarted)throw Error('Reopen Boss Rush to confirm.');
  assertBossRushConfirmation(proof.pending,proof.run,proof.element);nativeCoreProjection.bossRushStarted=true;
 }else{
  const c=pendingBossRush;pendingBossRush=null;assertBossRushConfirmation(c,run);
  if(window.BOBankrollPricing.enabled(profile))throw Error('The confirmed Boss Rush shop source is unavailable. No run was started.');
 }
 return startNew(true,'boss-rush');
}catch(error){toast(error.message);return false}}
const handlers={
 'game-speed':commandNativeGameSpeed,
 'pet-rent':el=>rentPet(el.dataset.pet),'pet-stop':()=>stopPetRental(),'pet-build-submit':()=>submitPetBuild(),'pet-path-next':()=>advancePetPath(),
'boss-rush':confirmBossRush,'confirm-boss-rush':startBossRush,
'native-story-settings':openNativeStorySettings,'native-story-enroll':()=>enrollNativeStory(),'native-story-disable':()=>{if(storyEnrolled())return nativeStoryCommand('disable',profile.nativeQuietStory.seq).then(r=>{if(r.ok){closeModal();render()}})},'native-ending-restore-confirm':()=>confirmNativeEndingRestore(),
 'emerald-placement':el=>saveEmeraldPreference('emeraldPlacement',el.dataset.placement),'toggle-emerald-follow':()=>saveEmeraldPreference('emeraldFollowing',prefs.emeraldFollowing!==true||Object.prototype.hasOwnProperty.call(prefs,'emeraldPlacement')),'blackjack-color':el=>saveEmeraldPreference('blackjackColor',el.dataset.color),'emerald-skin':el=>saveEmeraldPreference('emeraldSkin',el.dataset.skin),'close-strict-poker':()=>{page='home';tab='decks';render();window.scrollTo(0,0)},'poker-mode':el=>{if(playerLevel()<50)return;page='home';tab=el.dataset.pokerMode==='strict'?'strict-poker':'poker';render();void expansionHost?.enter(tab)},'close-poker':()=>{page='home';tab='decks';render();window.scrollTo(0,0)},'close-chill':()=>{page='home';tab='decks';render();window.scrollTo(0,0)},'close-blackjack':()=>{page='home';tab='decks';render();window.scrollTo(0,0)},

  'level100-continue':continueMaximum,'level100-save-two':beginMaximumSlot2,'level100-consent-two':consentMaximumSlot2,'level100-back':()=>showMaximumLevel(true),'level100-choices':()=>showMaximumLevel(true),'save-slots':openSaveSlots,'slot-rename':el=>beginSlotRename(Number(el.dataset.slot)),'slot-confirm-rename':el=>confirmSlotRename(Number(el.dataset.slot)),'slot-cancel-rename':()=>{slotRenameContext=null;openSaveSlots()},'change-username':beginUsernameChange,'confirm-username':confirmUsername,'cancel-username':()=>{usernameContext=null;settings()},'slot-switch':el=>switchSlotFromSettings(Number(el.dataset.slot)),'slot-delete':el=>confirmSlotDelete(Number(el.dataset.slot)),'slot-confirm-delete':el=>{const id=Number(el.dataset.slot);if($('#slot-delete-confirm')?.value==='DELETE '+id)return changeSlot(id,true)},
 'kart-place-info':()=>{if(page==='game'&&E.kartLive(run))modal('Place bonuses',kartRaceInfo(run.kart.place));},'kart-passive-info':openKartPassiveMoney,'kart-passive-start':startKartPassiveMoney,
'cloud-recovery-login':cloudBackToLogin,'cloud-forgot':cloudForgot,'cloud-request-reset':()=>cloudRequestReset(),'cloud-recovery-verify':cloudVerifyRecovery,'cloud-update-password':cloudUpdatePassword,'cloud-recovery-cancel':cloudCancelRecovery,
'cloud-account':cloudOpen,'cloud-signup':()=>cloudCredentials('signup'),'cloud-login':()=>cloudCredentials('login'),'cloud-logout':cloudLogout,'cloud-upload':()=>cloudUpload(),'cloud-download':cloudDownload,'cloud-backup':cloudBackup,'cloud-confirm':cloudConfirm,'cloud-cancel':()=>{cloudPending=null;$('#cloud-confirm')?.replaceChildren();cloudMessage='Cancelled. No progress was replaced.';paintCloud();},
'enter-fullscreen':async()=>{if(playerLevel()<31)return;try{if(!document.documentElement.requestFullscreen)throw new Error('Fullscreen is not supported by this browser.');await document.documentElement.requestFullscreen();closeModal();render()}catch(e){toast(e.message||'Fullscreen request was declined.')}},'exit-fullscreen':async()=>{if(playerLevel()<31)return;try{if(document.fullscreenElement&&document.exitFullscreen)await document.exitFullscreen();toast('Exited fullscreen. A webpage cannot minimize the OS window; use your device controls.')}catch(e){toast(e.message||'Could not exit fullscreen.')}},'start-passive-money':startPassiveMoney,'start-passive-xp':startPassiveXp,'show-stats':()=>detailedStats('overview'),'stats-section':el=>detailedStats(el.dataset.section),'reset-progress':resetProgressPrompt,'confirm-reset-progress':resetAllProgress,'ipad-help':ipadHelp,'skip-animation':()=>window.BOMotion?.skip(),'help':help,'settings':settings,'coverage':buildNotes,'close-modal':closeModal,'none':()=>{},'focus-decks':()=>{$('#home-content').scrollIntoView({behavior:motionPreference()?'smooth':'instant'})},
'inspect-tag':el=>inspectTag(el.dataset.tagId,el.dataset.tagKind),'open-tag-pack':()=>act(()=>{if(!canOpenPendingTagPack())throw new Error('Open this saved reward between blinds or in the shop.');E.openPendingTagPack(run);window.BOCollection?.add(profile,'packs','mega_buffoon');closeModal()},'pack',{action:'tag-pack'}),
'potions-open':openPotions,'market-open':openMarket,'market-guide':()=>modal('How to Use Stock Market',market?market.guideHTML():'<p>Market module unavailable.</p>'),'market-quote':()=>market?.refreshQuote(),'market-retry-graph':()=>market?.refreshGraph(true),'market-call':()=>market?.predict('call'),'market-put':()=>market?.predict('put'),
'abandon-run':confirmAbandonRun,'confirm-abandon-run':abandonCurrentRun,'new-run':confirmNew,'confirm-new':()=>startNew(true),'confirm-set-run':()=>{if(pendingRunReplacement)setAppRun(pendingRunReplacement,true);closeModal()},'view-abandoned-run':viewAbandonedRun,'resume':()=>{if(run?.abandoned)return;abandonedReview=null;cancelMotion();closeModal();page='game';render();window.scrollTo(0,0)},'menu':()=>{const saved=persist(true);abandonedReview=null;page='home';if(playerLevel()>=8)tab='decks';render();window.scrollTo(0,0);if(saved)void passiveMoneyHeartbeat(true)},
'start-blind':()=>{const r=act(()=>{E.startBlind(run);run._uiRoundsStarted=(run._uiRoundsStarted||0)+1},'deal');petActionCue();return r},'skip-blind':()=>{const b=safeBlind();modal('Skip this blind?',`<p>You will lose this round's payout and shop.</p><p><b>${esc(b.tag?.name||'Tag')}</b><br>${descriptionHTML(b.tag?.description||'Receive the skip reward.')}</p><div class="sheet-actions">${btn('Take the tag','confirm-skip','primary')}${btn('Keep the blind','close-modal','ghost')}</div>`)},'confirm-skip':()=>act(()=>{const tag=safeBlind().tag?.id;E.skipBlind(run);if(tag)window.BOCollection?.add(profile,'tags',tag);closeModal()}),
'rank-boss-skip':()=>{let state=null;try{state=E.rankBossSkipState(run);}catch(_){return;}if(!state?.available)return;modal(viewText('uiC.ranks.bossSkip.confirmTitle','Play this Boss without its effect?'),`<p data-i18n="uiC.ranks.bossSkip.confirmBody">Legendary rank lets you cancel one Boss ability per run. The choice is spent when the Boss is dealt, even if you lose the round.</p><p><b>${esc(safeBlind().name||'Boss Blind')}</b><br>${descriptionHTML(safeBlind().description||'')}</p><div class="sheet-actions">${btn('Play without Boss effect','confirm-rank-boss-skip','primary')}${btn('Keep the Boss effect','close-modal','ghost')}</div>`)},
'confirm-rank-boss-skip':()=>act(()=>{E.rankBossSkip(run);closeModal()}),
'play':()=>{const armed=studyHandPending;if(armed){if(playHand(armed.ids,armed.answers)===false){if(!nativeCoreProjection)toast(viewScalarText('uiC.study.retry','The hand was not scored. Try again.'));return;}studyHandPending=null;studyQuizState=null;
      /* The transaction is still confirming this very button. Removing the quiz
         from the DOM here would disconnect the control it is about to check, so
         the sheet goes away one tick later, once the move is confirmed. */
      setTimeout(studyQuizClose,800);
      /* The native source is still holding this control: the transaction only
         confirms once the XP source has settled, so the sheet goes away with it
         (the same order the joker tray uses), with a belt timer behind. */
      if(window.BONativePlayerXP&&typeof window.BONativePlayerXP.settled==='function')window.BONativePlayerXP.settled().then(()=>studyQuizClose()).catch(()=>studyQuizClose());
      petActionCue();return;}if(studyQuizStart())return;playHand();petActionCue();},'discard':()=>{const r=act(()=>{E.discard(run,nativeIds(),{actualLevel:playerLevel()});selected=[]},'discard');petActionCue();return r},'cashout':()=>{const r=act(()=>E.cashout(run),'cashout');petActionCue();return r},'leave-shop':()=>act(()=>E.leaveShop(run)),
'food-bar-open':openFoodBar,'food-bar-close':()=>{foodBarContext=null;render()},'food-buy':buyFoodPlate,
 'reroll':()=>requestRunPurchase('reroll'),'buy':el=>requestRunPurchase('item',Number(el.dataset.index)),'buy-use':el=>requestRunPurchase('item-use',Number(el.dataset.index)),'buy-voucher':el=>requestRunPurchase('voucher',Number(el.dataset.index)),'open-pack':el=>requestRunPurchase('pack',Number(el.dataset.index)),
'gold-buy':requestGoldPurchase,'gold-buy-use':requestGoldPurchase,'gold-buy-voucher':requestGoldPurchase,'gold-open-pack':requestGoldPurchase,'gold-reroll':requestGoldPurchase,
 'reroll-boss':()=>requestRunPurchase('boss'),'choose-pack':el=>act(()=>E.choosePack(run,Number(el.dataset.index)),'purchase'),'skip-pack':()=>act(()=>E.choosePack(run,-1)),
'mothim-attack':attackMothim,'move-joker':el=>act(()=>{const index=ownedJokerIndex(el),direction=Number(el.dataset.dir);E.moveJoker(run,index,direction);inspectJoker(index+direction,'owned')}),'sell-joker':openJokerSale,'confirm-sell-joker':el=>act(()=>{E.sellJoker(run,ownedJokerIndex(el));closeModal()},'',{action:'sell-joker'}),'sell-honey':sellHoneyFromControl,'retire-kart':openKartRetire,'confirm-retire-kart':finishKartRetire,
'start-daily':startDaily,'set-difficulty':el=>setDifficulty(el.dataset.difficulty),'set-pet':el=>{const id=['none','mothling','beetle'].includes(el.dataset.pet)?el.dataset.pet:'none';const next={...prefs,companionPet:id};try{if(!store(SETTINGS,next)||localStorage.getItem(SETTINGS)!==JSON.stringify(next))throw new Error('Companion pet saving was not confirmed.');prefs=next;refreshPetControls();toast(viewCopy('uiC.pets.title','Companion Pet')+': '+viewName(id==='mothling'?'Mothling':id==='beetle'?'Hive Beetle':'No pet'));}catch(error){toast(error.message)}},'open-fusion':openFusion,'confirm-fusion':el=>{if(!run||run.deckId==='critical'){toast(viewCopy('uiC.fusion.critical','Critical Deck cannot fuse Jokers.'));return}const cost=E.fusionCost(run),gems=fusionGems();if(gems<cost){toast(viewCopy('uiC.fusion.need','Need {cost} Gems.',{cost}));return}const store=materialsOwner();if(!store){toast(viewCopy('uiC.fusion.need','Need {cost} Gems.',{cost}));return}const a=el.dataset.a,b=el.dataset.b;store.spend({gems:cost,stones:0},{at:Date.now(),kind:'joker-fusion'}).then(result=>{if(!result.ok){toast(viewCopy('uiC.fusion.need','Need {cost} Gems.',{cost}));return}let ok=false;try{ok=act(()=>{E.fuseJokers(run,a,b)},'',{action:'confirm-fusion'})===true}catch(error){toast(error.message||'Fusion failed.')}if(ok){closeModal();return}void Promise.resolve(store.revert()).catch(()=>{}).then(()=>{paintMaterials();toast(viewCopy('uiC.fusion.refunded','Fusion cancelled · Gems returned.'))})})},'use-consumable':el=>act(()=>{E.useConsumable(run,Number(el.dataset.index),nativeIds(),{actualLevel:playerLevel()});closeModal()},'use',{action:'use-consumable'}),'use-all-planets':useAllPlanets,'sell-consumable':el=>act(()=>{E.sellConsumable(run,Number(el.dataset.index));closeModal()},'',{action:'sell-consumable'}),'endless':()=>act(()=>E.continueRun(run)),
'sort-rank':()=>act(()=>{E.setHandSort(run,'rank');prefs.handSortMode='rank'}),'sort-suit':()=>act(()=>{E.setHandSort(run,'suit');prefs.handSortMode='suit'}),'toggle-level10-deal':toggleLevel10Deal,'moving-mode':startMovingMode,
'move-card':el=>act(()=>{if(el.dataset.runId!==run._uiId)throw Error('The run changed. Inspect the card again.');const i=run.hand.findIndex(c=>String(c.id)===el.dataset.id),dir=Number(el.dataset.dir);if(dir!==-1&&dir!==1)throw Error('Choose a card movement direction.');E.moveHandCard(run,i,i+dir);closeModal()}),'toggle-inspected':el=>{if(el.dataset.runId===run?._uiId)toggleCard(el.dataset.id);closeModal()},
'view-reserve':()=>modal('Saved Jokers',`<p>These Jokers from your previous save are safe, but inactive while your player-level slot limit is lower. They return automatically as slots become available—nothing was sold or deleted.</p><div class="collection-grid">${(run.jokerReserve||[]).map(j=>`<article class="collection-entry"><h3>${esc(jokerDef(j).name)}</h3><p class="effect-description">${descriptionHTML(jokerDef(j).description,j)}</p><small>Inactive reserve · original card preserved</small></article>`).join('')}</div>`),

'run-info':()=>modal('Your run at a glance',`<div class="row"><span class="meta-badge">${esc(run.deckId)} deck</span><span class="meta-badge">Ante ${fmt(run.ante)}</span><span class="meta-badge">${esc(stakeList().find(s=>s.id===run.stake)?.name||'White Stake')}</span><span class="meta-badge" data-stake-xp-factor>${esc(stakeXpLabel(stakeList().find(s=>s.id===run.stake),run.deckId,runDifficulty(run)))}</span><span class="meta-badge" data-difficulty-badge="${esc(runDifficulty(run))}">${esc(difficultyName(runDifficulty(run)))}</span><span class="meta-badge">Seed ${esc(run.seed)}</span></div><h3 style="margin-top:22px">Poker hand levels</h3>${Object.entries(run.levels||{}).map(([k,v])=>`<div class="cashout-line hand-info-row" data-poker-hand="${esc(k)}"><span class="hand-info-name">${esc(handNames[k]||k)}</span><span class="hand-info-values"><span data-run-hand-count="${esc(k)}">${Number.isSafeInteger(run.stats?.handCounts?.[k]??0)&&(run.stats?.handCounts?.[k]??0)>=0?'Played '+fmt(run.stats?.handCounts?.[k]??0)+' this run':'Played count unavailable'}</span> ${pokerHandBaseHTML(k,v)}${pokerHandLevelHTML(v)}</span></div>`).join('')}<p>Base Chips × Mult at each listed hand level, before card effects, Jokers or Boss effects. Inspect the scoring log for the resolved result.</p>`),
'view-deck':viewDeck,'deck-filter':el=>{if(run?.phase!=='play')return;deckView=el.dataset.deckFilter==='remaining'?'remaining':'full';refreshDeckModal()},
'score-log':()=>modal('How that hand scored',run.lastResult?`<h3>${scoredHandNameHTML(run.lastResult)} ${pokerHandLevelHTML(run.lastResult.handLevel,run.lastResult.name)} · ${fmt(run.lastResult.total)} points</h3><p>${fmt(run.lastResult.chips)} Chips × ${fmt(run.lastResult.mult)} Mult</p><div class="score-breakdown">${(run.lastResult.lines||[]).map(l=>`<div>${royalScoreLineHTML(typeof l==='string'?l:JSON.stringify(l))}</div>`).join('')}</div><h3 style="margin-top:22px">Recent events</h3><div class="log">${(run.log||[]).slice(-10).map(l=>`<div>${royalScoreLineHTML(l)}</div>`).join('')}</div>`:'<p>Play your first hand to see the breakdown.</p>'),
'test-audio':()=>{applyAudioForm();prefs.muted=false;window.BOAudio?.configure(effectiveAudioPrefs());store(SETTINGS,prefs);window.BOAudio?.unlock().then(()=>{window.BOAudio.sfx('purchase');syncAudioButton()}).catch(()=>toast('Tap again to enable audio.'))},
'save-text-appearance':()=>saveTextAppearance(false),'reset-text-appearance':()=>saveTextAppearance(true),
'save-settings':()=>{applyAudioForm();const dp=Number($('#xp-decimals-select')?.value);if(playerLevel()>=18&&Number.isInteger(dp)&&dp>=0&&dp<=10)prefs.xpDecimals=dp;prefs.motion=$('#motion-select').value==='on';prefs.speed=Number($('#speed-select').value)||1;prefs.seed=$('#seed-input').value.trim();if(playerBuffs().themes&&$('#theme-select'))prefs.theme=$('#theme-select').value;window.BOLevelUI?.applyTheme(prefs);const saved=store(SETTINGS,prefs);closeModal();render();toast(saved?'Settings saved':'Settings changed in this tab, but could not be saved.')},
'export':exportProgress,'download-progress':downloadProgress,'download-import-backup':downloadImportBackup,'import-progress':openImportProgress,'confirm-import-progress':confirmImportProgress,'cancel-import-progress':closeModal
};
function selectionLimit(level=playerLevel(),action='play'){return E.selectionLimit(run?.phase==='play'?run:null,level,action);}
function reconcileHandSelection(){
 const inPlay=run?.phase==='play',valid=new Set((inPlay?run.hand:run?.cards||[]).map(c=>String(c.id)));
 selected=selected.filter(id=>valid.has(id));if(!inPlay)return;
 const forced=run.forcedCardId==null?null:String(run.forcedCardId),limit=selectionLimit();
 if(!run.sagaLinks){if(valid.has(forced)&&!selected.includes(forced)){if(selected.length>=limit)selected.pop();selected.push(forced);}return;}
 // Forced selection comes first. Keep other complete groups only if they fit.
 const ids=new Set();for(const id of [forced,...selected]){
  if(!valid.has(id)||ids.has(id))continue;
  const group=E.selectionGroup(run,id),next=new Set([...ids,...group]);
  if(next.size<=limit)for(const member of group)ids.add(member);
 }
 selected=[...ids];
}
function toggleCard(id,card){
 if(tutorialToggleCard(id)||animating||!run||!['play','shop','select','pack'].includes(run.phase))return;
 id=String(id);const inPlay=run.phase==='play';if(!(inPlay?run.hand:run.cards).some(c=>String(c.id)===id))return;
 const group=inPlay?E.selectionGroup(run,id):[id],wasSelected=selected.includes(id),limit=selectionLimit();
 if(wasSelected){if(inPlay&&run.forcedCardId!=null&&group.includes(String(run.forcedCardId))){toast('The Boss requires this card to be played.');return;}selected=selected.filter(x=>!group.includes(x));}
 else {const next=[...new Set([...selected,...group])];if(next.length>limit){toast(group.length>1?'The whole Wiggler chain must fit within '+limit+' cards.':'You can select up to '+limit+' cards.');return;}selected=next;}
 window.BOAudio?.sfx(wasSelected?'deselect':'select',{pitch:Math.max(0,selected.length-1),intensity:.65});if(!patchHandSelection(card,id))render();
}
const nativeCoreActions=new Set(['start-blind','play','discard','cashout','leave-shop','confirm-skip','buy','buy-use','reroll','buy-voucher','open-pack','reroll-boss','open-tag-pack','choose-pack','skip-pack','use-consumable','sell-consumable','confirm-sell-joker','confirm-fusion','sell-honey','confirm-retire-kart','endless','new-run','confirm-new','confirm-boss-rush','confirm-abandon-run',...Object.keys(goldKinds)]);
function nativeCoreUI(effect){if(nativeCoreProjection)nativeCoreProjection.uiEffects.push(effect);else effect();}
function nativeNewRunConfirmationRequired(){return rankStartRequired()||pendingMarket()||run&&!['won','lost','boss-rush-won'].includes(run.phase);}
function nativeFreshProfile(){const m=slotStore.read();return m.slots[m.active-1].profileSeen===false&&localStorage.getItem(PROFILE)===null&&localStorage.getItem(SAVE)===null;}

/*YANMA_OWNED_PLAY_SOURCE_BEGIN*/
let nativeOwnedPlayInput=null;
function completeActModelPostlude({staged,emeraldBefore,taskBefore,metricsBefore,effect,statsMeta}){const emeraldMessages=ER.afterAction(profile,run,emeraldBefore,emeraldBefore.modeAbsent===true&&!hasRunMode(run)&&emeraldBefore.effect==='cashout'&&emeraldBefore.phase==='cashout'&&emeraldBefore.ante===8&&emeraldBefore.blindIndex===2&&!emeraldBefore.endless&&!emeraldBefore.abandoned&&!emeraldBefore.outcome&&emeraldBefore.actualLevel>=10&&run.phase==='won'&&run.abandoned!==true&&!run.endless?{emeraldWinMultiplier:slotsEffects(profile,coreActionNow(),'balatro').emeraldWinMultiplier}:undefined);capturePassiveJoker();if(staged)nativeCoreProjection.taskStage=dailyTasks.stage(taskBefore,dailyTasks.capture(run),coreActionNow());else dailyTasks?.enqueue(taskBefore,dailyTasks.capture(run),coreActionNow());pullPotionState();if(metricsBefore&&!hasRunMode(run)&&window.BOStats)window.BOStats.recordAction(profile,metricsBefore,window.BOStats.capture(run),{effect,...statsMeta});reconcileHandSelection();const saved=persist();return {emeraldMessages,saved};}
function captureNativeOwnedPlayDependencies(){
 const rows=[];
 function pin(label,module,globalKey){
  const descriptor=globalKey?Object.getOwnPropertyDescriptor(window,globalKey):null;
  if(globalKey&&descriptor&&!Object.prototype.hasOwnProperty.call(descriptor,'value'))throw Error('Original source module must be a data dependency.');
  const entries=module&&typeof module==='object'?Reflect.ownKeys(module).map(key=>{const d=Object.getOwnPropertyDescriptor(module,key);if(!d||!Object.prototype.hasOwnProperty.call(d,'value'))throw Error('Original model callbacks must not be getters.');return Object.freeze([key,d.value]);}):[];
  rows.push(Object.freeze({label,module,globalKey,descriptorValue:descriptor?.value,descriptorPresent:!!descriptor,entries:Object.freeze(entries)}));
 }
 for(const [label,module]of [['engine',E],['progression',PG],['passive',PX],['potions',PT],['emerald',ER],['stock',SM],['interest',EI]])pin(label,module,null);
 for(const key of ['BOStats','BOCollection','BOEmeraldPokerEvents','BOBankroll','BOFoods']){const d=Object.getOwnPropertyDescriptor(window,key);if(d&&!Object.prototype.hasOwnProperty.call(d,'value'))throw Error('Original source module must not be a getter.');pin(key,d?.value,key);}
 return Object.freeze(rows);
}
const nativeOwnedPlayDependencyPins=captureNativeOwnedPlayDependencies();
function assertNativeOwnedPlayDependencies(){
 for(const row of nativeOwnedPlayDependencyPins){
  if(row.globalKey){const d=Object.getOwnPropertyDescriptor(window,row.globalKey);if(!!d!==row.descriptorPresent||d&&(!Object.prototype.hasOwnProperty.call(d,'value')||d.value!==row.module))throw Error('The original model dependency was replaced.');}
  if(row.module&&typeof row.module==='object'){const keys=Reflect.ownKeys(row.module);if(keys.length!==row.entries.length)throw Error('The original model callback table changed.');for(const [key,value]of row.entries){const d=Object.getOwnPropertyDescriptor(row.module,key);if(!d||!Object.prototype.hasOwnProperty.call(d,'value')||d.value!==value)throw Error('The original model callback was replaced.');}}
 }
 return true;
}
 function assertNativeOwnedPlayCurrent(){const input=nativeOwnedPlayInput;if(!input)throw Error('The approved original PLAY input is absent.');assertNativeRewardIntent(input.intent);assertKartMoneyStage(input.kartMoney);if(input.frame?.taskStage)dailyTasks.assertStage(input.frame.taskStage);}
// Fixed APP preparation is synchronous and detached. It precedes the private
// whole-image physical frame; it never writes a bank or opens a caller hook.
function prepareNativeOwnedPlay(snapshot,c){
 const input=nativeOwnedPlayInput;if(!input||input.prepared||input.claimed||input.id!==c.ownedPlayActionId||JSON.stringify(input.selected)!==JSON.stringify(c.ownedPlaySelection)||input.element.dataset.action!=='play'||input.event.isTrusted!==true)throw Error('The approved original PLAY preparation changed.');
 assertNativeOwnedPlayDependencies();input.prepared=true;
 const saved={profile,run,selected,pendingXpAwards,potionCostMultiplier,potionClockSignature,potionLedgerError,nativeCoreProjection};
    const frame={ownedPlay:true,sourceProfile:snapshot.profile,sourceRun:snapshot.run,at:c.at,moneyBoundary:captureNativePassiveMoney(c,snapshot.run),goldPlan:hasGold(run)?captureGoldPlan(c.at):null,notices:[],levelOnly:[],uiEffects:[],persisted:false,taskStage:null,finish:null,speechIdentity:input.speechIdentity,bankrollBefore:captureBankrollBalance(snapshot.run)};input.frame=frame;
    if(E.kartOpen(snapshot.run)){stageKartMoneyBoundary(snapshot,c,input);applyKartMoneyBoundary(snapshot.run,input.kartMoney);}
    frame.kartClock=captureKartClock(snapshot.run);if(frame.kartClock)E.kartTime(snapshot.run,frame.kartClock.ms);
 try{
  profile=snapshot.profile;run=snapshot.run;selected=[...input.selected];pendingXpAwards=[];nativeCoreProjection=frame;
  // Give a legacy RUN its original native id only inside an admitted action,
   // before the actual physical hand frame takes its immutable preimage.
   if(run&&!run._uiId)run._uiId=newRunId();
   syncPotionClock();syncRunOptions();capturePassiveJoker();
   frame.preparedState={pendingXpAwards,potionCostMultiplier,potionClockSignature,potionLedgerError};frame.ownedPrepared=true;
 }finally{profile=saved.profile;run=saved.run;selected=saved.selected;pendingXpAwards=saved.pendingXpAwards;potionCostMultiplier=saved.potionCostMultiplier;potionClockSignature=saved.potionClockSignature;potionLedgerError=saved.potionLedgerError;nativeCoreProjection=saved.nativeCoreProjection;}
}
function projectNativeOwnedPlay(snapshot,c){
 const input=nativeOwnedPlayInput,frame=input?.frame;if(!input||input.claimed||!input.prepared||!frame?.ownedPrepared||frame.sourceProfile!==snapshot.profile||frame.sourceRun!==snapshot.run||frame.at!==c.at||input.id!==c.ownedPlayActionId||JSON.stringify(input.selected)!==JSON.stringify(c.ownedPlaySelection)||input.element.dataset.action!=='play'||input.event.isTrusted!==true)throw Error('The approved original PLAY input changed.');
 input.claimed=true;assertNativeOwnedPlayDependencies();
 const saved={profile,run,selected,page,pendingXpAwards,statsClock,statsVisible,potionCostMultiplier,potionClockSignature,potionLedgerError,progressSaveCommitted,nativeCoreProjection};
 try{
  profile=snapshot.profile;run=snapshot.run;selected=[...input.selected];pendingXpAwards=[...frame.preparedState.pendingXpAwards];potionCostMultiplier=frame.preparedState.potionCostMultiplier;potionClockSignature=frame.preparedState.potionClockSignature;potionLedgerError=frame.preparedState.potionLedgerError;nativeCoreProjection=frame;
  const value=dispatchClickCommand(input.event,input.element);if(value&&typeof value.then==='function')throw Error('The original core source must remain synchronous.');
  frame.originalResult=value;frame.selected=[...selected];frame.page=page;frame.statsClock=statsClock;frame.statsVisible=statsVisible;frame.potionCostMultiplier=potionCostMultiplier;frame.potionClockSignature=potionClockSignature;
  if(!frame.persisted||value===false)return {accepted:false,profile:snapshot.profile,run:snapshot.run};
  return {profile,run,summaries:pendingXpAwards.filter(item=>item.progression===profile.progression).map(item=>item.result)};
 }finally{profile=saved.profile;run=saved.run;selected=saved.selected;page=saved.page;pendingXpAwards=saved.pendingXpAwards;statsClock=saved.statsClock;statsVisible=saved.statsVisible;potionCostMultiplier=saved.potionCostMultiplier;potionClockSignature=saved.potionClockSignature;potionLedgerError=saved.potionLedgerError;progressSaveCommitted=saved.progressSaveCommitted;nativeCoreProjection=saved.nativeCoreProjection;}
}
function finishNativeOwnedPlayModel(){
 const frame=nativeCoreProjection;
 if(!frame?.ownedPlay||frame.sourceProfile!==profile||frame.sourceRun!==run||!frame.modelContext||frame.modelResult)throw Error('The original PLAY model continuation is absent or consumed.');
 assertNativeOwnedPlayDependencies();frame.modelResult=completeActModelPostlude(frame.modelContext);
 if(frame.sourceProfile!==profile||frame.sourceRun!==run)throw Error('The original PLAY model references changed.');assertNativeOwnedPlayDependencies();return frame.modelResult.saved===true;
}
function publishNativeOwnedPlay(){const frame=nativeOwnedPlayInput?.frame;if(!frame)throw Error('The original committed PLAY frame is absent.');nativeLatestBalatroSpeechFrame=frame;dailyTasks.publishStage(frame.taskStage);selected=frame.selected;page=frame.page;finishGoldPlan(frame.goldPlan);statsClock=frame.statsClock;statsVisible=frame.statsVisible;potionCostMultiplier=frame.potionCostMultiplier;potionClockSignature=frame.potionClockSignature;progressSaveCommitted=true;economyMayCreate=false;for(const value of frame.levelOnly)presentLevelUp(value);for(const message of frame.notices)toast(message);const drop=frame.materialsDrop;frame.materialsDrop=null;publishMaterials(drop);}
   const nativeOwnedPlayRegistration=Object.freeze({prepare:prepareNativeOwnedPlay,project(snapshot,c){const candidate=projectNativeOwnedPlay(snapshot,c);if(candidate.accepted!==false)sealKartMoneyBoundary(nativeOwnedPlayInput.kartMoney,candidate.run);return candidate;},postlude:finishNativeOwnedPlayModel,assertCurrent:assertNativeOwnedPlayCurrent,onCommitted(tier,readback){publishKartMoneyBoundary(nativeOwnedPlayInput?.kartMoney,readback);publishKartClock(nativeOwnedPlayInput?.frame?.kartClock);publishNativeOwnedPlay();if(tier!==undefined)try{window.BOLevelUI?.celebrateRank?.(tier)}catch(_){/* Optional, committed-only presentation. */}},verify:assertNativeOwnedPlayDependencies});
/*YANMA_OWNED_PLAY_SOURCE_END*/
 const nativeInterestCoreInputs=new Map(),nativeInterestCoreEvents=new WeakSet();
 const kartPurchaseActions=new Set(['buy','buy-use','reroll','buy-voucher','open-pack','reroll-boss',...Object.keys(goldKinds)]);
 function entersKartFromControl(r,input){
   const index=Number(input.element.dataset.index),action=input.action;
   const item=action==='choose-pack'?r?.pack?.choices[index]:action==='buy'||action==='gold-buy'?r?.shop?.items[index]:null;
   return item?.type==='joker'&&item.id===Kart.JOKER;
 }
 function assertNativeInterestCoreCurrent(id,action,intent){
   const input=nativeInterestCoreInputs.get(id);
   const el=input?.element;
   if(!input||input.intent!==intent||input.action!==action||input.event.isTrusted!==true||intent.event!==input.event||intent.button!==el||el.ownerDocument!==intent.sourceDocument||!el.isConnected||el.disabled||el.matches(':disabled')||el.getAttribute('aria-disabled')==='true'||el.closest('[hidden],[inert]')||el.getClientRects().length===0||(input.potion?el.dataset.potionAction:el.dataset.action)!==action||JSON.stringify(el.dataset)!==input.control||JSON.stringify(selected)!==JSON.stringify(input.selected))throw Error('The original core input, trusted control or selection changed.');
   if(input.gold){goldOfferCurrent(el,input.gold.b);if(goldSavedRaw()!==input.gold.raw||runPurchasePotionStamp()!==input.gold.potions)throw Error('The saved RUN or Gold terms changed. Choose the offer again.');}
    if(input.potion&&($('#overlay').hidden||$('#dialog-body [data-potion-action="'+action+'"]')!==el))throw Error('Reopen the original potion confirmation.');
    if(action==='sell-honey'&&assertHoneyControl(el)!==input.honey)throw Error('Reopen the original Honey sale.');
     if(input.kartRetire)assertKartRetire(input.kartRetire,el);
      if(action==='food-buy')assertKartFoodControl(input.food,el);
      if(action==='mothim-attack'&&(!E.kartOpen(run)||$('#overlay').hidden||$('#dialog-body [data-action="mothim-attack"]')!==el||!E.canMothimAttack(run,ownedJokerIndex(el))))throw Error('The original Mothim attack is no longer available. Inspect your current Jokers.');
       if(input.replacement)assertKartReplacementOrigin(input.replacement);
     assertNativeRewardIntent(intent);if(input.freshStart)assertFreshSource(input.freshStart);if(input.bossRush)assertBossRushSource(input.bossRush);if(input.abandon)assertAbandonSource(input.abandon,input.claimed);assertKartMoneyStage(input.kartMoney);if(input.frame?.taskStage)dailyTasks.assertStage(input.frame.taskStage);
   // While preparing, bind the action to the original logical RUN/round. The
   // existing native transaction independently fences the entire raw pair.
   if(!input.projecting&&(input.runId!==(run?._uiId??null)||input.round!==(run?.round??null)))throw Error('The original core RUN changed.');
   assertNativeOwnedPlayDependencies();return input;
 }
 function projectNativeInterestCore(snapshot,c){
    const input=assertNativeInterestCoreCurrent(c.interestActionId,c.interestAction,c.interestIntent);
    if(input.claimed||input.runId!==(snapshot.run?._uiId??null)||input.round!==(snapshot.run?.round??null))throw Error('The original core source is one-use and RUN-bound.');
     if(input.replacement)assertKartReplacementBanks(input.replacement,c.before);
    if(input.freshStart&&(savedRunIdentity(c.before[SAVE],input.freshStart.pending.run)!==input.freshStartIdentity||JSON.stringify(input.freshStart.pending.setup)!==JSON.stringify(freshSetup(input.freshStart.mode,JSON.parse(c.before[PROFILE])))))throw Error('The committed fresh-run PROFILE or RUN changed.');
    if(input.kartRetire&&(c.before[SAVE]!==input.kartRetire.raw||snapshot.run?.kart?.controller!==input.kartRetire.controller))throw Error('The saved Kart race changed. Reopen retirement.');
    if(input.food){
      input.claimed=true;
      const buy=foodHost().preparePaired(input.food,snapshot,{run:c.before[SAVE],profile:c.before[PROFILE],settings:c.before[SETTINGS]});
      stageKartMoneyBoundary(snapshot,c,input);applyKartMoneyBoundary(snapshot.run,input.kartMoney);
      const clock=captureKartClock(snapshot.run);
      if(clock)E.kartTime(snapshot.run,clock.ms);
      input.frame={originalResult:buy(),kartClock:clock};return snapshot;
    }
    input.claimed=true;input.projecting=true;
    const saved={profile,run,selected,page,tab,pendingXpAwards,statsClock,statsVisible,potionCostMultiplier,potionClockSignature,potionLedgerError,progressSaveCommitted,nativeCoreProjection};
       const replacing=['new-run','confirm-new','confirm-boss-rush'].includes(input.action),kartReplacing=replacing&&E.kartOpen(snapshot.run),kartBoundary=E.kartOpen(snapshot.run)||!replacing&&entersKartFromControl(snapshot.run,input);
      if(kartReplacing&&!input.replacement)throw Error('Reopen and confirm the original Kart fresh start. No run was saved.');
     const frame=input.frame={at:c.at,moneyBoundary:kartBoundary?null:captureNativePassiveMoney(c,snapshot.run,replacing),goldPlan:hasGold(run)?captureGoldPlan(c.at):null,goldPurchase:input.gold,notices:[],levelOnly:[],uiEffects:[],persisted:false,taskStage:null,finish:null,speechIdentity:input.speechIdentity,bossRush:input.bossRush,freshStart:input.freshStart,constructStart:c.start,abandon:input.abandon,kartRetire:input.kartRetire,potion:input.potion,bankrollSource:JSON.parse(c.before[PROFILE]),bankrollBefore:captureBankrollBalance(snapshot.run)};
     if(input.honey){frame.honey=input.honey;frame.honeyElement=input.element;}
     try{
        if(kartBoundary){
         stageKartMoneyBoundary(snapshot,c,input);frame.kartMoney=input.kartMoney;
         if(kartReplacing)applyKartReplacementIncome(snapshot,frame.kartMoney);
         else if(!kartPurchaseActions.has(input.action))applyKartMoneyBoundary(snapshot.run,frame.kartMoney);
        }
        frame.kartClock=kartReplacing?null:captureKartClock(snapshot.run);
       if(frame.kartClock&&!(frame.kartMoney?.prepared?.result.changed&&kartPurchaseActions.has(input.action)))E.kartTime(snapshot.run,frame.kartClock.ms);
     profile=snapshot.profile;run=snapshot.run;selected=[...input.selected];pendingXpAwards=[];nativeCoreProjection=frame;
     if(run&&!run._uiId)run._uiId=newRunId();
      const value=input.potion?.kind==='sell'?sellStoredPotionModel(input.potion):input.potion?consumePotionModel(input.potion.uid,input.potion.consent):dispatchClickCommand(input.event,input.element);if(value&&typeof value.then==='function')throw Error('The original core source must remain synchronous.');
     frame.originalResult=value;frame.selected=[...selected];frame.page=page;frame.tab=tab;frame.statsClock=statsClock;frame.statsVisible=statsVisible;frame.potionCostMultiplier=potionCostMultiplier;frame.potionClockSignature=potionClockSignature;
     if(!frame.persisted||value===false)return {accepted:false,profile:snapshot.profile,run:snapshot.run};
     return {profile,run,summaries:pendingXpAwards.filter(item=>item.progression===profile.progression).map(item=>item.result)};
    }finally{profile=saved.profile;run=saved.run;selected=saved.selected;page=saved.page;tab=saved.tab;pendingXpAwards=saved.pendingXpAwards;statsClock=saved.statsClock;statsVisible=saved.statsVisible;potionCostMultiplier=saved.potionCostMultiplier;potionClockSignature=saved.potionClockSignature;potionLedgerError=saved.potionLedgerError;progressSaveCommitted=saved.progressSaveCommitted;nativeCoreProjection=saved.nativeCoreProjection;input.projecting=false;}
 }
 function publishNativeInterestCore(id){const frame=nativeInterestCoreInputs.get(id)?.frame;if(!frame)throw Error('The original committed core frame is absent.');nativeLatestBalatroSpeechFrame=frame;dailyTasks.publishStage(frame.taskStage);selected=frame.selected;page=frame.page;finishGoldPlan(frame.goldPlan);tab=frame.tab;statsClock=frame.statsClock;statsVisible=frame.statsVisible;potionCostMultiplier=frame.potionCostMultiplier;potionClockSignature=frame.potionClockSignature;progressSaveCommitted=true;economyMayCreate=false;for(const value of frame.levelOnly)presentLevelUp(value);for(const message of frame.notices)toast(message);}
     const nativeInterestCoreRegistration=Object.freeze({project(snapshot,c){
       const candidate=projectNativeInterestCore(snapshot,c),input=nativeInterestCoreInputs.get(c.interestActionId),b=input.kartMoney;
       if(candidate.accepted!==false){
        if(b?.replacement){if(b.prepared.result.changed&&!b.applied)throw Error('The original fresh start skipped its old Kart work.');b.controller.sealKartReplacement(b.stage,snapshot.run,candidate.run,candidate.profile);}
        else sealKartMoneyBoundary(b,candidate.run);
       }
       return candidate;
      },assertCurrent:assertNativeInterestCoreCurrent,onCommitted(id,readback){const input=nativeInterestCoreInputs.get(id);publishKartMoneyBoundary(input?.kartMoney,readback);publishKartClock(input?.frame?.kartClock);if(!input?.food)publishNativeInterestCore(id);}});
     const nativeKartReplacementEvents=new WeakMap(),kartReplacementBanks=[PROFILE,SAVE,SETTINGS];
     function activeKartReplacementClock(){return E.kartOpen(run)&&run.passiveMoney&&playerLevel()>=40&&run.passiveMoney.pausedAt==null&&window.BOFeaturePower.enabled(profile,prefs,'passiveMoney');}
     function sameKartReplacementBanks(a,b){return kartReplacementBanks.every(key=>a[key]===b[key]);}
     function currentKartReplacementBanks(){
      assertNativeRewardWritable();confirmedPowerPreferences();
      const before=Object.freeze(Object.fromEntries(kartReplacementBanks.map(key=>[key,localStorage.getItem(key)])));
      const own={[PROFILE]:lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw,[SAVE]:lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw,[SETTINGS]:nativeSettingsWitness};
      if(!before[PROFILE]||!before[SAVE]||!sameKartReplacementBanks(own,before)||pairedSavePending())throw Error('The original whole Kart save is unavailable. No new run was saved.');
      validateNativeRewardLiveImage({profile,run},before);return before;
     }
     function captureKartReplacementButton(intent,before){
      const f=nativeKartReplacementEvents.get(intent.event);
      if(!f||intent.button!==f.source.element||!sameKartReplacementBanks(f.before,before))return;
      // Only H.button supplies this exact whole confirmed successor from the
      // same native intent. The XP reducer, lock, and presentation stay native.
      return ({profile,run})=>{f.afterButton=Object.freeze({[PROFILE]:profile,[SAVE]:run,[SETTINGS]:before[SETTINGS]});};
     }
     function assertKartReplacementOrigin(f){
      if(f.cancelled||f.run!==run||f.profile!==profile||f.page!==page||!E.kartOpen(run)||f.prefs!==prefs||f.prefsJSON!==JSON.stringify(prefs)||powerBoundary||!!f.clock!==!!activeKartReplacementClock())throw Error('The original Kart confirmation changed. Reopen the fresh start.');
     }
     function assertKartReplacementBanks(f,before){
      if(!sameKartReplacementBanks(f.afterButton??f.before,before))throw Error('The whole Kart save changed after confirmation. No new run was saved.');
     }
     function dispatchNativeCoreButton(event,el){
      let replacement;
      if(event.isTrusted&&E.kartOpen(run)&&['confirm-new','confirm-boss-rush'].includes(el.dataset.action)){
       replacement={run,profile,page,prefs,prefsJSON:JSON.stringify(prefs)};
       try{
        if(window.BONativePlayerXP.trustedControl(event,window)!==el)throw Error('The original trusted fresh confirmation is required.');
        replacement.source=freshSource(el.dataset.action==='confirm-new'?'classic':'boss-rush',el);
        if(el.dataset.action==='confirm-boss-rush'){
         replacement.bossRush=Object.freeze({pending:pendingBossRush,run,element:el});assertBossRushSource(replacement.bossRush);
        }
        replacement.before=currentKartReplacementBanks();
        if(activeKartReplacementClock()){
         const controller=passiveMoneyController;if(!controller)throw Error('The old Kart Passive Money controller is unavailable.');
         replacement.clock={controller,token:controller.retainKartReplacement()};
        }
        assertKartReplacementOrigin(replacement);
        const listeners=replacement.listeners=new AbortController(),cancel=()=>{replacement.cancelled=true;};
        document.addEventListener('visibilitychange',cancel,{signal:listeners.signal});window.addEventListener('pagehide',cancel,{signal:listeners.signal});
        nativeKartReplacementEvents.set(event,replacement);
       }catch(error){replacement.error=error;}
      }
      const release=()=>{replacement?.listeners?.abort();nativeKartReplacementEvents.delete(event);const clock=replacement?.clock;if(clock)clock.controller.releaseKartReplacement(clock.token);};
      try{
       const result=window.BONativePlayerXP.handle(event,()=>dispatchNativeCore(event,el,()=>dispatchClickCommand(event,el),null,null,replacement),{owner:'app:native-dispatch',sourceWindow:window});
       return replacement?Promise.resolve(result).finally(release):result;
     }catch(error){release();throw error;}
    }
    async function dispatchNativeCore(event,el,original,potion=null,food=null,replacement){
   const action=potion?(potion.kind==='sell'?'confirm-sell':'confirm-drink'):el.dataset.action,kartMothim=action==='mothim-attack'&&E.kartOpen(run),sellHoney=action==='sell-honey';
 if((['confirm-new','confirm-boss-rush','confirm-retire-kart','sell-honey'].includes(action)||E.kartOpen(run)&&(nativeCoreActions.has(el.dataset.action)||kartMothim))&&!event.isTrusted||sellHoney&&E.isLabMarked(run))return false;
    if(!event.isTrusted||!potion&&!food&&!kartMothim&&!nativeCoreActions.has(action)||E.isLabMarked(run))return replacement?false:original();
 // These are existing synchronous act producers, not arbitrary UI observers.
 // Prelude sources finish outside the four-lock primary transaction.
 let frame=null,confirmed=false,ownedInput=null,coreInput=null,bossRush=null,abandon=null,freshStart=null,kartRetire=null,failure;
 try{
   if(nativeFeatureBusy||tutorialActive()||storyEndingActive()||animating)return sellHoney||action==='confirm-retire-kart'||replacement||E.kartOpen(run)?false:original();
  if(el.dataset.action==='new-run'&&nativeNewRunConfirmationRequired())return original();
    if(!replacement&&['new-run','confirm-new','confirm-boss-rush'].includes(el.dataset.action)&&nativeFreshProfile())return original();
    if(action==='confirm-new'||action==='confirm-boss-rush'){
      if(replacement?.error)throw replacement.error;
      if(!!replacement!==E.kartOpen(run))throw Error('The original Kart race changed. Reopen the fresh start.');
      if(replacement){assertKartReplacementOrigin(replacement);assertKartReplacementBanks(replacement,currentKartReplacementBanks());}
      freshStart=replacement?.source??freshSource(action==='confirm-new'?'classic':'boss-rush',el);assertFreshSource(freshStart);
     }
    if(el.dataset.action==='confirm-boss-rush'){bossRush=replacement?.bossRush??Object.freeze({pending:pendingBossRush,run,element:el});assertBossRushSource(bossRush);}
  if(el.dataset.action==='confirm-abandon-run'){abandon=Object.freeze({pending:pendingAbandonRun,element:el});assertAbandonSource(abandon);}
   if(action==='confirm-sell-joker'&&E.kartSaleBlocked(run)&&run.jokers[ownedJokerIndex(el)].uid===run.kart.controller){toast('An Eternal Saga Joker blocks the sale. Nothing was sold.');return false;}
   if(action==='confirm-retire-kart'){kartRetire=pendingKartRetire;assertKartRetire(kartRetire,el);}
   if(!nativeRewardHost?.core||!dailyTasks||['stage','assertStage','prepareStage','publishStage'].some(key=>typeof dailyTasks[key]!=='function'))throw Error('The complete native core source is unavailable. No unpaired game source was saved.');
  const intent=window.BONativePlayerXP.current(),inputSelected=[...selected],runId=run?._uiId??null,round=run?.round??null,control=JSON.stringify(el.dataset);
   if(!intent||intent.event!==event||intent.button!==el)throw Error('The actual original trusted control is required.');
   if(action!=='play'){if(nativeInterestCoreEvents.has(event))throw Error('The original core event is one-use.');nativeInterestCoreEvents.add(event);}
       const gold=goldKinds[action]?captureGoldPurchase(el):null,honey=sellHoney?assertHoneyControl(el):null;
      assertNativeRewardIntent(intent);if(!potion&&!food&&await nativeActPrelude()!==true)throw Error('The native action could not prepare its financial boundary.');assertNativeRewardIntent(intent);if(bossRush)assertBossRushSource(bossRush);if(freshStart)assertFreshSource(freshStart);
  if(nativeCoreSequence>=Number.MAX_SAFE_INTEGER)throw Error('The original core source sequence is full.');
  const sourceSession=window.BONativePlayerXP.status().session,sourceSequence=++nativeCoreSequence;
   if(typeof sourceSession!=='string'||!sourceSession||sourceSession.length>152||/[\u0000-\u001f\u007f]/.test(sourceSession)||!Number.isSafeInteger(sourceSequence)||sourceSequence<0||Object.is(sourceSequence,-0))throw Error('The original core speech source identity is invalid.');
   const speechIdentity=Object.freeze({instance:'balatro:'+sourceSession,sequence:sourceSequence});
   const id='balatro:'+intent.slot.id+':'+intent.slot.generation+':'+sourceSession+':'+sourceSequence;
   if(!food)flushVisibleTime();
  if(action==='play'){if(nativeOwnedPlayInput)throw Error('The original PLAY input is already pending.');ownedInput={id,intent,event,element:el,speechIdentity,selected:Object.freeze([...inputSelected]),claimed:false,frame:null};nativeOwnedPlayInput=ownedInput;}
   if(!ownedInput){
        coreInput={id,intent,event,element:el,action,control,speechIdentity,selected:Object.freeze([...inputSelected]),bossRush,freshStart,freshStartIdentity:freshStart?savedRunIdentity(localStorage.getItem(SAVE),run):null,abandon,kartRetire,potion,food,gold,runId,round,claimed:false,projecting:false,frame:null};if(honey)coreInput.honey=honey;nativeInterestCoreInputs.set(id,coreInput);
          if(replacement){coreInput.replacement=replacement;coreInput.kartReplacement=replacement.clock;}
   }
   const result=await nativeRewardHost.core(ownedInput?{id,selection:ownedInput.selected,project:nativeOwnedPlayRegistration.project,assertCurrent:nativeOwnedPlayRegistration.assertCurrent,onCommitted:nativeOwnedPlayRegistration.onCommitted}:{id,action:coreInput.action,project:nativeInterestCoreRegistration.project,assertCurrent:nativeInterestCoreRegistration.assertCurrent,onCommitted:nativeInterestCoreRegistration.onCommitted},intent);
   frame=(ownedInput||coreInput).frame;
    confirmed=result.committed===true;
     if(confirmed)finishInstantPreview(intent);
   if(!confirmed){for(const message of frame?.notices||[])toast(message);render();return frame?frame.originalResult:false;}
   if(food){render();showBoughtFood(frame.originalResult);return frame.originalResult;}
   frame.bankrollMoney=confirmBankrollBalance(frame,result,ownedInput?'play':'core');
  for(const effect of frame.uiEffects)effect();
  frame.finish?.();
   // Scoring keeps the old digits mounted. Its existing visual finale renders
   // the confirmed Bank before presenting the owned PLAY balance change.
   if(!ownedInput||!animating)presentBankrollBalance(frame.bankrollMoney);
  // Never recursively acquire DS from the primary four-lock owner. Private
  // input is already published; auxiliary source/200 runs after lock release.
   await dailyTasks.retry();if(retiredPassiveMoneyCutoff(run,Date.now())!==null)await passiveMoneyHeartbeat(true);return frame.originalResult;
   }catch(error){failure=error;finishInstantPreview(null,error);nativeRewardUnavailable(error);if(confirmed)return true;return false;}finally{releaseKartMoneyBoundary((ownedInput||coreInput)?.kartMoney,failure);const replacement=coreInput?.kartReplacement;if(replacement)replacement.controller.releaseKartReplacement(replacement.token);if(nativeOwnedPlayInput===ownedInput)nativeOwnedPlayInput=null;if(coreInput)nativeInterestCoreInputs.delete(coreInput.id);if(bossRush&&pendingBossRush===bossRush.pending)pendingBossRush=null;}
}
function dispatchClick(event){if(cloudRestoring||surveyViewActive())return;if(interceptTutorialClick(event))return;const el=event.target.closest('button');if(el?.closest('[data-bankroll-pet]')){if(el.hasAttribute('data-bankroll-cancel')){try{if(window.BONativePlayerXP.trustedControl(event,window)!==el||!currentBankrollCancelControl(el))return;}catch(_){return;}}if(!el.disabled&&!el.closest('[hidden],[inert]')&&$('#overlay')?.hidden&&!movingPanels?.status().editing)return bankrollUI?.click(event);return;}if(!el||el.disabled||!viewActionAllowed(el))return;if(el.dataset.action==='dialga-activate')return activateStageDDialga(event,el);if(el.dataset.action==='repair-achievement-xp'||el.id==='repair-achievement-xp'){try{if(window.BONativePlayerXP.trustedControl(event,window)!==el||!currentAchievementRepairControl(el))return;}catch(_){return;}return repairAchievementXp(el).then(result=>{if(!result.changed)toast('This slot’s Achievement XP is already linked.');return result;},error=>{if(!error.reloadRequired&&!cloudRestoring)toast(error.message);return {ok:false};});}if(el.dataset.tab&&!attentiveTabEnabled(el.dataset.tab)){toast('This feature is paused in power settings. Your saved history is kept.');return}if(animating&&el.dataset.action!=='skip-animation')return;if(Date.now()<suppressClickUntil&&el.dataset.card===suppressedCardId)return;const route=el.dataset.action&&handlers[el.dataset.action]||el.dataset.strictAction&&el.closest('#emerald-strict-poker-table')||el.dataset.slotsAction&&el.closest('.emerald-slots')||el.matches('[data-action="emerald-poker"][data-poker-action]')&&el.closest('#emerald-poker-table')||el.dataset.chillAction&&el.closest('.emerald-chill-table')||el.dataset.blackjackAction&&el.closest('#emerald-blackjack-table')||el.dataset.customImageRemove||el.dataset.tab||el.dataset.deck||el.dataset.joker!==undefined||el.dataset.card!==undefined&&['hand','deck'].includes(el.dataset.context)||el.dataset.consumable!==undefined;if(marketMultiUnlocked()&&(el.dataset.tab==='stock-market'||VIEW_ACTIONS[el.dataset.action]==='stockMarket'))return dispatchMarketControl(event,el);if(!route)return;return dispatchNativeCoreButton(event,el);}
function dispatchClickCommand(event,el){if((el.dataset.tab||el.dataset.action==='toggle-level10-deal'||VIEW_ACTIONS[el.dataset.action]==='stockMarket')&&!viewActionAllowed(el))return;if(faucetSkillBusy()&&(el.dataset.tab==='faucet'||/workshop/.test(el.dataset.action||'')))return;if(['emerald-placement','emerald-skin','toggle-emerald-follow','blackjack-color','close-blackjack','export','download-progress','download-import-backup','import-progress','confirm-import-progress','cancel-import-progress','save-text-appearance','reset-text-appearance','change-username','confirm-username','cancel-username','slot-rename','slot-confirm-rename','slot-cancel-rename'].includes(el.dataset.action)){return handlers[el.dataset.action](el);}const expansionResult=expansionHost?.click(el);if(expansionResult)return expansionResult;if(el.matches('[data-action="emerald-poker"][data-poker-action]')){if(el.closest('#emerald-poker-table')){const kind=el.dataset.pokerAction,before=pokerActions?.status().state,index=Number(el.dataset.index),wasHeld=before?.held?.[index]===true,result=pokerActions?.action({action:kind,expectedRevision:Number(el.dataset.revision),...(kind==='toggle-hold'?{index}:{})});const finish=outcome=>{if(outcome?.ok&&event.isTrusted){if(kind==='toggle-hold')window.BOAudio?.[wasHeld?'pokerUnselect':'pokerSelect']?.();if(outcome.completed&&(outcome.state?.level?.level??1)>(before?.level?.level??1))window.BOAudio?.pokerLevelUp?.();}return outcome;};return result&&typeof result.then==='function'?result.then(finish):finish(result);}return}if(el.dataset.chillAction){if(el.closest('.emerald-chill-table'))return chillActions?.action({action:el.dataset.chillAction,expectedRevision:Number(el.dataset.chillRevision)});return}if(el.dataset.blackjackAction){if(el.closest('#emerald-blackjack-table'))return blackjackActions?.action({action:el.dataset.blackjackAction,expectedRevision:Number(el.dataset.blackjackRevision)});return}syncPotionClockIfNeeded();const action=el.dataset.action;if(el.dataset.customImageRemove)return changeCustomImage(el.dataset.customImageRemove,null,true);if(customImageBusy&&action&&(/^(?:cloud-|slot-)/.test(action)||['reset-progress','confirm-reset-progress','export'].includes(action))){toast('Please wait for the image to finish before transferring or replacing saves.');return}if(action&&handlers[action])return handlers[action](el);if(el.dataset.tab){if(el.dataset.tab==='stock-market'){openMarket();return}if(el.dataset.tab==='potions'){openPotions();return}if(el.dataset.tab==='surveys'){openSurveys();return}if(el.dataset.tab==='daily-streak'){dailyTasks?.refresh();dailyStreak?.refresh()}tab=el.dataset.tab;queueMicrotask(()=>{void expansionHost?.enter(tab)});search='';render();if(tab==='daily-streak')window.scrollTo(0,0);return}if(el.dataset.deck){deckId=el.dataset.deck;render();return}if(el.dataset.joker!==undefined){inspectJokerControl(el);return}if(el.dataset.card!==undefined){if(el.dataset.context==='hand')toggleCard(el.dataset.card,el);else if(el.dataset.context==='deck'){if(run.phase!=='play')toggleCard(el.dataset.card);else inspectCard(el.dataset.card,el.dataset.context);}return}if(el.dataset.consumable!==undefined)inspectConsumable(Number(el.dataset.consumable));}
function nativePlayerButton(event,command,owner){return window.BONativePlayerXP.handle(event,command,{owner,sourceWindow:window});}
 // Read-only access to the explicit repair control; no native earning intent is issued.
 /* Rebind only the host link to the active slot. AX.rebind validates the profile
   before and after, origin/baseline/paid XP are copied untouched, and the write
   goes through the ordinary persist() path with its own guards. On refusal the
   in-memory profile is restored exactly as it was. */
function rebindAchievementHost(write=true){
 try{
  const meta=slotStore?.read?.(),slot=meta?.slots?.[meta.active-1],AX=window.BOAchievementXP;
  if(!slot||!profile?.achievementXp?.host||typeof AX?.rebind!=='function')return false;
  const host=profile.achievementXp.host;
  if(host.slot===slot.id&&host.generation===slot.generation)return true;
  const next=AX.rebind(profile,{id:slot.id,generation:slot.generation});
  profile.achievementXp.host=next.achievementXp.host;
  /* At boot the caller lets its own boot persist() record the repaired profile. */
  if(write===false)return true;
  if(persist()!==false)return true;
  profile.achievementXp.host=host;
  return false;
 }catch(_){return false}
}
let achievementRebindTried=false;
/* One automatic attempt per load, retried while the sheet settles. The repair
   itself is the existing journaled control: it keeps origin, baseline and every
   XP value, and rewrites only the host link. */
function scheduleAchievementRebind(){
 if(achievementRebindTried)return;achievementRebindTried=true;
 let tries=0;
 const attempt=()=>{
  tries++;
  try{
   const meta=slotStore?.read?.(),slot=meta?.slots?.[meta.active-1],host=profile?.achievementXp?.host;
   if(!slot||!host||host.slot===slot.id&&host.generation===slot.generation)return;
   if(rebindAchievementHost())return;
   const b=document.querySelector('#progress-transfer-settings #repair-achievement-xp');
   if(b&&!b.disabled&&b.getClientRects().length&&!viewBusy()){b.click();return;}
  }catch(_){}
  if(tries<6)setTimeout(attempt,700);
 };
 setTimeout(attempt,700);
}
function headerSettings(event){
  let repairNavigation=false,rebindPending=false;
  try{
   if(Object.hasOwn(profile||{},'achievementXp')){
    const owner=writerGuard,store=slotStore,meta=store.read(),slot=meta.slots[meta.active-1],xp=window.BONativePlayerXP;
    window.BOAchievementXP.validateProfile(profile);
    const host=profile.achievementXp.host;
    if(host.slot!==slot.id||host.generation!==slot.generation){
     /* A stale achievement host must never lock the player out of Settings: the
        repair control that fixes it lives inside the sheet. Try the repair here;
        if any fence declines, open the sheet anyway and let the repair run from
        inside it. Nothing is written on this path. */
     rebindPending=true;
     const control=$('#settings');
     const currentControl=()=>control&&control===$('#settings')&&event.type==='click'&&event.currentTarget===control&&xp.trustedControl(event,window)===control&&!control.closest('[hidden],[inert],[aria-hidden="true"]')&&window.getComputedStyle(control).visibility==='visible'&&control.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})!==false&&viewActionAllowed(control);
     if(!currentControl()||!owner||!slot.profileSeen||$('#overlay')?.hidden!==true||$('#cloud-account')||cardFrames?.active()||viewBusy())throw Error('The achievement repair control is not ready. Settings opens anyway.');
     const context=featureContext(),epoch=nativeRewardEpoch(),live={profile,run},settingsValue=prefs;
     function fence(){
      if(writerGuard!==owner||slotStore!==store||profile!==live.profile||run!==live.run||prefs!==settingsValue||!currentControl()||$('#overlay')?.hidden!==true||viewBusy())throw Error('The Settings control or save owner changed.');
      owner.assert();store.assertCurrent();assertFeatureContext(context);
      if(nativeRewardEpoch()!==epoch||!store.read().slots[meta.active-1].profileSeen||pairedSavePending()||localStorage.getItem('danis-table.manual-recovery.journal.v1')!==null)throw Error('The selected Settings save needs confirmation.');
      cloudIdle();
      if(interest?.status().blocked||passiveMoneyController?.status().uncertain||dailyTasks?.status().blocked||dailyTasks?.status().pendingCount||dailyStreak?.status().blocked)throw Error('Finish pending saves before opening achievement repair.');
     }
     fence();
     const {before,after}=CS.currentAchievementRepair(localStorage);
     if(before[PROFILE]===after[PROFILE]||before[PROFILE]!==(lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw)||before[SAVE]!==(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw)||before[SETTINGS]!==nativeSettingsWitness)throw Error('The owned PROFILE, RUN or Settings changed. No repair was written.');
     validateNativeRewardLiveImage(live,before);
     fence();
     if(CS.KEYS.some(k=>localStorage.getItem(k)!==before[k]))throw Error('The owned save changed before opening Settings.');
     fence();
     repairNavigation=true;rebindPending=false;
    }
   }
  }catch(error){
   /* A stale or unreadable achievement host is a metadata problem, not a reason
      to hide every setting. Keep the sheet reachable and repair from inside it. */
   rebindPending=rebindPending||/achievement/i.test(String(error?.message||''));
   if(rebindPending!==true){if(event?.isTrusted===true)toast(error.message);return;}
  }
  if(rebindPending)scheduleAchievementRebind();
  return repairNavigation===true?settings(true):nativePlayerButton(event,settings,'app:settings');
 }
// Cookie clicks commit before any same-event card selection/PLAY or shop command.
 // Do not feed pointerdown, timers, synthetic events or coordinator replays here.
 let cookieKey=null;
 document.addEventListener('keydown',e=>{if(e.isTrusted&&['Enter',' '].includes(e.key))cookieKey={key:e.key,repeat:e.key==='Enter'&&e.repeat};},true);
 document.addEventListener('keyup',e=>{if(e.isTrusted&&cookieKey?.key===e.key){const press=cookieKey;queueMicrotask(()=>{if(cookieKey===press)cookieKey=null;});}},true);
 document.addEventListener('pointerdown',e=>{if(e.isTrusted)cookieKey=null;},true);
 window.addEventListener('blur',()=>{cookieKey=null;});
 document.addEventListener('click',event=>{
  if(!event.isTrusted||event.defaultPrevented||event.button!==0||document.hidden||document.visibilityState!=='visible'||!event.composedPath().includes(document)||event.detail===0&&cookieKey?.repeat)return;
   if(event.target.closest?.('#settings-local-save,[data-action="dialga-activate"],.level-rank-rewards-toggle,.level-rank-rewards,.rank-help-trigger,.rank-help-dialog'))return;
   const held=E.cookieJokerUids(run);if(!held.length)return;
  if(E.isLabMarked(run)||!storageOK||!writerGuard||!ownedBankWitnessEstablished||animating||nativeCoreProjection||nativeRewardLockScope!==null||nativeFeatureBusy||nativeFeaturePermit||nativeOwnedPlayInput||nativeInterestCoreInputs.size||nativeActPreludePending||nativeRewardHost?.viewBusy()||window.BONativePlayerXP.viewBusy()||slotBusy||customImageBusy||cloudBusy||cloudPending||powerBoundary||progressTransferContext||surveyViewActive()||tutorialActive()||storyEndingActive()||movingPanels?.status().editing)return;
  try{
   assertNativeRewardWritable();assertOwnedBankRaw();
   const target=run,epoch=nativeRewardEpoch(),before={[PROFILE]:localStorage.getItem(PROFILE),[SAVE]:localStorage.getItem(SAVE)};
   validateNativeRewardLiveImage({profile,run:target},before);
   const next=structuredClone(target);E.cookieClick(next,held);
   if(!store(SAVE,next))return;
   // Keep the original RUN identity for source-bound click handlers.
   Object.assign(target,next);
   const gone=held.filter(uid=>!target.jokers.some(j=>j.uid===uid));if(!gone.length)return;
   queueMicrotask(()=>{void window.BONativePlayerXP.settled().then(()=>{
    try{
     if(run!==target||nativeRewardEpoch()!==epoch||animating||cloudRestoring)return;
     // Only repaint the tray after the physical control has finished using its DOM.
     const tray=$('#app .tray-wrap');if(!tray||![...tray.querySelectorAll('[data-joker-uid]')].some(el=>gone.includes(el.dataset.jokerUid)))return;
     const holder=document.createElement('template');holder.innerHTML=jokerTray();const updated=holder.content.firstElementChild;tray.replaceWith(updated);i18n?.apply(updated);movingPanels?.refresh();
    }catch(_){/* The confirmed RUN remains authoritative. */}
   });});
  }catch(_){/* Unowned, busy and uncertain banks never retry the click automatically. */}
 },true);
 document.addEventListener('click',dispatchClick);installNativeGameSpeed();
document.addEventListener('pointerdown',event=>{if(animating)return;const el=event.target.closest('[data-card][data-context="hand"],[data-card][data-context="deck"],[data-joker][data-context="owned"],[data-joker][data-context="shop"]');if(!el)return;const x=event.clientX,y=event.clientY;clearTimeout(longTimer);longTimer=setTimeout(()=>{if(el.dataset.joker!==undefined){inspectJokerControl(el)}else{suppressClickUntil=Date.now()+700;suppressedCardId=el.dataset.card;inspectCard(el.dataset.card,el.dataset.context)}longTimer=null},450);const cancelMove=e=>{if(Math.abs(e.clientX-x)+Math.abs(e.clientY-y)>12){clearTimeout(longTimer);document.removeEventListener('pointermove',cancelMove)}};document.addEventListener('pointermove',cancelMove);document.addEventListener('pointerup',()=>document.removeEventListener('pointermove',cancelMove),{once:true})});
for(const ev of ['pointerup','pointercancel','contextmenu'])document.addEventListener(ev,e=>{if(ev==='contextmenu'&&e.target.closest('[data-card]'))e.preventDefault();clearTimeout(longTimer)});
document.addEventListener('keydown',e=>{if(cloudRestoring||surveyViewActive())return;if(e.key==='Escape'&&$('#overlay').hidden&&tutorialActive()&&!e.target.closest('input,select,textarea')){e.preventDefault();const s=profile.nativeTutorial;void tutorialCommand(s.paused?'resume':'pause',s.seq);return;}if(e.key==='Enter'&&e.target.matches('#cloud-reset-email')){e.preventDefault();void cloudRequestReset();return;}if(e.key==='Enter'&&e.target.matches('#cloud-new-password,#cloud-confirm-password')){e.preventDefault();if($('#cloud-recovery-confirm-account')?.checked)void cloudUpdatePassword();return;}if(e.key==='Enter'&&e.target.matches('#cloud-email,#cloud-password')){e.preventDefault();void cloudCredentials('login');return;}if(viewAllowed('sound')&&e.key.toLowerCase()==='m'&&!e.target.closest('input,select,textarea')){e.preventDefault();toggleAudio();return}if(animating){if(e.key==='Escape')window.BOMotion?.skip();return}if(e.key==='Escape'&&!$('#overlay').hidden){closeModal();return}if(e.key==='Tab'&&!$('#overlay').hidden){const els=[...$('.sheet').querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')].filter(node=>!node.matches(':disabled')&&!node.closest('[hidden],[inert]')&&node.getClientRects().length);if(!els.length)return;const first=els[0],last=els.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===$('.sheet'))){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}if((e.key==='i'||e.key==='I')&&e.target.matches('[data-card][data-context="hand"],[data-card][data-context="deck"]'))inspectCard(e.target.dataset.card,e.target.dataset.context)});
document.addEventListener('click',captureViewGesture,true);
 document.addEventListener('change',e=>{if(e.target.matches('[data-view-option]')){changeViewOption(e);return}if(e.target.id==='stake-select'&&tutorialActive()){const s=profile.nativeTutorial;if(s.step===3&&e.target.value==='white')void tutorialCommand('select-white',s.seq);else{toast('Choose White Stake for the current lesson.');render();}return;}if(e.target.id==='preferred-language'){changePreferredLanguage(e.target);return}if(e.target.id==='progress-transfer-file'){void readProgressTransferFile(e.target);return}if(e.target.matches('[data-text-style-setting]')){if(viewAllowed('textAppearance'))paintTextAppearanceDraft();return}if(e.target.matches('[data-custom-image-input]')){const file=e.target.files?.[0],kind=e.target.dataset.customImageInput;e.target.value='';if(file)void changeCustomImage(kind,file);return}if(e.target.id==='cloud-recovery-confirm-account'){paintCloud();return;}if(e.target.matches('[data-audio-setting]')){applyAudioForm(e.target);return}if(e.target.id==='stake-select'){const s=stakeList().find(x=>x.id===e.target.value);if(s&&stakeUnlocked(s)){prefs.stake=s.id;store(SETTINGS,prefs);$('#home-content').innerHTML=renderHomeTab();decorateMoney($('#home-content'))}return}if(e.target.id==='difficulty-select'){setDifficulty(e.target.value);return}if(e.target.id==='collection-kind'&&e.target===$('#collection-kind')&&viewAllowed('collection')){collectionKind=e.target.value;search='';$('#home-content').innerHTML=renderCollection();decorateMoney($('#home-content'));return}if(e.target.id==='collection-rarity'&&e.target===$('#collection-rarity')&&viewAllowed('collection')){collectionRarity=e.target.value;$('#home-content').innerHTML=renderCollection();decorateMoney($('#home-content'));return}if(e.target.id==='collection-owned'&&e.target===$('#collection-owned')&&viewAllowed('collection')){collectionOwned=e.target.value;$('#home-content').innerHTML=renderCollection();decorateMoney($('#home-content'));return}});
document.addEventListener('input',e=>{if(e.target.id==='pet-catalog-search'){petCatalogQuery=e.target.value||'';const q=petCatalogQuery.trim().toLowerCase();let shown=0;document.querySelectorAll('.pet-catalogue .pet-card').forEach(card=>{const hit=!q||(card.dataset.petSearch||'').includes(q);card.hidden=!hit;if(hit)shown++;});const count=document.querySelector('#pet-shop .catalog-controls .count');if(count)count.textContent=viewText('pet.shop.count','{shown} / {total} pets',{shown,total:PET_CATALOGUE.length});return}if(e.target.matches('[data-text-style-setting]')){if(viewAllowed('textAppearance'))paintTextAppearanceDraft();return}if(e.target.id==='slot-delete-confirm'){const b=document.querySelector('[data-action="slot-confirm-delete"]');if(b)b.disabled=e.target.value!=='DELETE '+e.target.dataset.slot;return}if(e.target.id==='market-stake'){if(!viewAllowed('stockMarket')||e.target!==$('#market-stake'))return;market?.setStake(e.target.value);if(!marketMultiUnlocked())decorateMoney($('#market-payout'));return}if(e.target.id==='reset-confirm-input'){if($('#confirm-reset-progress-button'))$('#confirm-reset-progress-button').disabled=e.target.value!=='RESET';return}if(e.target.matches('[data-audio-setting]')){applyAudioForm(e.target);return}if(e.target.id==='pet-catalog-search'){if(page!=='home'||tab!=='pet-shop'||playerLevel()<50||!viewAllowed('pets')||e.target!==$('#pet-catalog-search'))return;const input=e.target,start=input.selectionStart,end=input.selectionEnd,direction=input.selectionDirection,content=$('#home-content');petCatalogQuery=input.value;if(!content)return;content.innerHTML=renderPetShop();const next=$('#pet-catalog-search');if(next){next.focus({preventScroll:true});next.setSelectionRange(start,end,direction||'none')}return}if(e.target.id==='catalog-search'&&e.target===$('#catalog-search')&&viewAllowed('collection')){const start=e.target.selectionStart;search=e.target.value;$('#home-content').innerHTML=renderCollection();decorateMoney($('#home-content'));const inp=$('#catalog-search');inp.focus();inp.setSelectionRange(start,start)}});
function viewAudioPointer(e){if(e.isTrusted&&!surveyViewActive()&&!e.target.closest('#audio-toggle'))unlockAudio()}
function viewAudioKey(e){if(e.isTrusted&&!surveyViewActive()&&['Enter',' '].includes(e.key)&&e.target.id!=='audio-toggle')unlockAudio()}
if($('#audio-toggle'))$('#audio-toggle').onclick=event=>{if(viewAllowed('sound'))return nativePlayerButton(event,toggleAudio,'app:audio');};
$('#home').onclick=event=>{if(animating)return;return nativePlayerButton(event,()=>{page='home';const saved=persist();render();if(saved)void passiveMoneyHeartbeat(true)},'app:home')};$('#help').onclick=event=>{if(viewAllowed('howToPlay'))return nativePlayerButton(event,help,'app:help');};$('#settings').onclick=headerSettings;$('#coverage').onclick=event=>nativePlayerButton(event,buildNotes,'app:coverage');$('#close-dialog').onclick=event=>{if($('#dialog-body .sm-guide-live')){try{if(window.BONativePlayerXP.trustedControl(event,window)!==event.currentTarget)return;}catch(_){return;}return closeModal();}return nativePlayerButton(event,closeModal,'app:dialog-close');};$('#overlay').onclick=e=>{if(e.target.id==='overlay')closeModal()};document.addEventListener('visibilitychange',()=>{market?.viewChanged();if(nativeInstantPreview)return;passiveMoneyController?.resetObservation();flushVisibleTime();petFlush(document.hidden);if(!document.hidden){petTick();potionHeartbeat();passiveHeartbeat();marketHeartbeat();passiveMoneyHeartbeat();void buildWatchPoll()}persistLifecycle()});window.addEventListener('pagehide',()=>{if(nativeInstantPreview)return;passiveMoneyController?.resetObservation();petFlush(true);persistLifecycle(true)});window.addEventListener('online',()=>marketHeartbeat());window.addEventListener('offline',()=>market?.viewChanged());
window.addEventListener('blur',()=>{if(hasGold(run))observeGold(true);});
window.addEventListener('focus',()=>{if(hasGold(run))observeGold();});
window.addEventListener('storage',event=>{if(hasGold(run)&&(event.key===null||[SAVE,SU.RESET_KEY,SS.META_KEY,SS.JOURNAL_KEY,PROFILE+'.writer-lease.v1'].includes(event.key)))goldClock=goldBoot=null;});
if(SM&&window.BOStockMarketUI&&window.BOStockMarketData)market=window.BOStockMarketUI.create({getState:()=>profile.stockMarket,getRun:()=>run,getLevel:playerLevel,getBosses:()=>profile.progression?.bossesWon||0,capture:captureNativeMarket,isCurrent:nativeMarketContextCurrent,commit:commitNativeMarket,enabled:()=>attentiveIoEnabled('market'),canTransact:()=>!powerBoundary&&attentiveFeatureEnabled('market')&&!cloudRestoring&&!animating&&storageOK,present:marketPanelAllowed,maySettle:marketMaySettle,inMarket:marketTabActive,presentationOwner:()=>writerGuard,changed:marketChanged,notify:toast});
refreshAttentiveMarketPolicy();
if(PT&&window.BOPotionsUI)potions=window.BOPotionsUI.create({viewEnabled:()=>viewProtectionActive()&&viewAllowed('potions'),onHudLayout:syncHudSpace,getState:()=>profile.potions,getLevel:playerLevel,now:Date.now,unlocked:()=>playerLevel()>=12,busy:()=>cloudRestoring||animating,error:()=>potionLedgerError,listedMultiplier:potionListedMultiplier,effectTextHTML:moneyEffectTextHTML,open:openPotions,consume:consumePotion,canSell:canSellStoredPotions,sell:sellStoredPotion,merge:mergePotions,canMerge:()=>playerLevel()>=33,openModal:modal,closeModal,notify:toast});
// Reuse the survey controller's supported host adapter, changing ONLY its
// PROFILE lock preflight. This closes the renderer-cache window without changing
// the Medal schema, survey logic, or the existing single-write transaction.
function surveyEconomyHost(){
 const native=window.navigator?.locks;if(!native?.request)return window;
 const locks=new Proxy(native,{get(target,key){if(key==='request')return (name,...args)=>{const callback=args.pop();return target.request(name,...args,async lock=>{if(name===PROFILE)await interest?.assertFenceCurrent({reset:economyResetSignature});return callback(lock)})};const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value}});
 const navigatorHost=new Proxy(window.navigator,{get(target,key){if(key==='locks')return locks;const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value}});
 return new Proxy(window,{get(target,key){if(key==='navigator')return navigatorHost;const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value}});
}
if(SU)surveys=SU.create({enabled:()=>attentiveIoEnabled('surveys'),potionShopVisible:()=>viewAllowed('potionApothecary'),getProfile:()=>profile,formatPotionDescription:value=>playerLevel()>=20?moneyEffectTextHTML(value):esc(value),awardSurveyXp:(draft,base,id,now)=>{if(!PG)throw new Error('Player XP module is unavailable.');const before=draft.progression.totalXp,result=PG.addXp(draft.progression,base,'survey:'+id,playerXpConfig(now,draft.potions));if(!(draft.progression.totalXp>before))throw new Error('Survey XP overflow or duplicate; no reward was changed.');return result},capture:nativeClaim=>nativeClaim?{...captureEconomy(),nativeIntent:nativeRewardOrigin()}:captureEconomy(),transact:commitEconomy,transactNative:commitNativeSurvey,assertCurrent:assertEconomyCurrent,busy:()=>cloudRestoring||animating||!!interest?.status().pending,open:openSurveys,returnToSurveys:()=>{page='home';tab='surveys';closeModal();render()},openModal:modal,closeModal,notify:toast,reducedMotion:()=>!motionPreference(),changed:refreshSurveyPresentation},surveyEconomyHost());
function captureNativeDailySource(){if(!nativeRewardHost)throw Error('The complete native source owner is unavailable. No daily source was written.');const intent=nativeRewardOrigin();assertNativeRewardIntent(intent);return intent;}
async function commitNativeDailySource(kind,request){
 try{if(!nativeRewardHost||!request?.owner||typeof request.assertCurrent!=='function'||typeof request.onCommitted!=='function')throw Error('The complete native daily source is unavailable. No canonical-only claim was made.');assertNativeRewardIntent(request.owner);
  const result=await nativeRewardHost.source({kind,assertCurrent(){assertNativeRewardIntent(request.owner);request.assertCurrent();},observations:kind==='daily-task'?()=>request.getBatch():undefined,onCommitted:request.onCommitted},request.owner);
  // Native publication cleared private task input synchronously; subordinate
  // milestone work must not recursively reacquire our four held locks.
  if(kind==='check-in'&&result.committed)try{surveys?.paint();await surveys?.observeMilestones();}catch(_){/* Subordinate presentation cannot revoke the confirmed whole source. */}return result;
 }catch(error){nativeRewardUnavailable(error);throw error;}
}
function mirrorCanonicalDaily(field,key,model,state,sourceRecord){
 // Only historical/export synchronization here. Accepted new daily sources
 // already published their entire source/PROFILE/RUN image, including any200.
 if(sourceRecord?.coupled||JSON.stringify(profile[field])===JSON.stringify(state))return;
 if(!nativeRewardHost){profile[field]=structuredClone(state);return;}
 const next=structuredClone(state),raw=localStorage.getItem(key),canonical=raw===null?model.create():model.normalize(JSON.parse(raw));if(JSON.stringify(canonical)!==JSON.stringify(next))throw Error('The canonical daily bank changed before its whole-owner mirror.');
 const intent=nativeRewardOrigin();return nativeRewardHost.transact(({profile:draft})=>{if(localStorage.getItem(key)!==raw)throw Error('The canonical daily bank changed.');draft[field]=next;return {profile:draft};},intent).catch(error=>{nativeRewardUnavailable(error);return {ok:false,reason:error.message};});
}
if(window.BODailyTasks&&window.BODailyTasksUI)dailyTasks=window.BODailyTasksUI.mount({assertWritable:assertEconomyWritable,getRun:()=>run,notify:toast,captureSource:captureNativeDailySource,commitSource:request=>commitNativeDailySource('daily-task',request),mirror:(state,source)=>mirrorCanonicalDaily('dailyTasks','danis-table.daily-tasks.v1',window.BODailyTasks,state,source),changed:()=>{dailyStreak?.paint();surveys?.paint();void surveys?.observeMilestones()}});
if(window.BODailyStreak&&window.BOStreakUI)dailyStreak=window.BOStreakUI.mount({viewEnabled:()=>viewProtectionActive()&&viewAllowed('dailyStreak'),assertWritable:assertEconomyWritable,openModal:modal,notify:toast,busy:()=>cloudRestoring||animating,captureSource:captureNativeDailySource,commitSource:request=>commitNativeDailySource('check-in',request),mirror:(state,source)=>{if(source?.coupled)return;const publication=mirrorCanonicalDaily('dailyStreak','danis-table.daily-streak.v1',window.BODailyStreak,state,source);return Promise.resolve(publication).then(()=>{surveys?.paint();return surveys?.observeMilestones()})},totalMedalsHalf:SU?()=>{const w=surveys?.wallet();return w?.ok?w.availableHalf:null}:undefined,extraMedalsHalf:()=>dailyTasks?.info()?.earnedMedalsHalf??null,tasksHTML:view=>dailyTasks?.render(view)||'<p class="daily-tasks-warning" role="alert">Daily Tasks are unavailable. Keep daily-tasks.js and daily-tasks-ui.js with the game. The combined Medal bank cannot be verified.</p>'});
 function compoundLifecycleReady(){return !storyEndingActive()&&!cloudRestoring&&!saveReadBlocked;}
  function compoundBusy(){return !compoundLifecycleReady()||slotBusy||maximumChoiceContext!==null||customImageBusy||cloudBusy||cloudPending!==null||nativeFeatureBusy||nativeInstantPreview!==null||!!surveys?.status().pending||['reading','preview','committing'].includes(progressTransferContext?.phase);}
 if(window.BOCompoundInterestController)interest=window.BOCompoundInterestController.create({
  work:createNativeGameSpeedInterest(),getProfile:()=>profile,saveStatus:()=>writerGuard?.status(),capture:()=>nativeRewardOrigin(),resetWitness:()=>economyResetSignature,commit:(request,origin)=>nativeCICommit(request,origin),enabled:()=>!powerBoundary&&attentiveFeatureEnabled('interest'),busy:compoundBusy,lifecycleReady:compoundLifecycleReady,
  defer:()=>compoundBusy()||writerGuard?.canWrite()===false,
  quote:(base,p,at)=>{if(!base||!Number.isSafeInteger(at))return base;const c=playerXpConfig(at,p.potions,p,'interest');return base*PG.jokerXpMultiplier(c)*PG.earnedXpMultiplier(p.progression.level)*PG.pokerXpMultiplier(c)*c.extraRewardMultiplier;},
  decayCue:()=>{if(xpAudioAllowed()&&viewAllowed('sound'))window.BOAudio?.sfx('interest_decay');},
  confirmed:result=>{if(result.payments>0)queueLevelUp(result,true);if(result.toLevel>result.fromLevel)queueMicrotask(refreshProgressPresentation);},paint:()=>{if(!surveyViewActive())window.BOLevelUI?.refreshInterest();}
 });
movingPanels=window.BOMovingPanels?.init({editingEnabled:()=>viewAllowed('movingMode'),getLevel:playerLevel,canEdit:movingPanelsReady,canContinue:()=>movingPanelsReady(true),getLayout:()=>prefs.panelLayout,saveLayout:saveMovingPanelLayout,notify:toast})||null;viewMovingReady=true;
emeraldActions=window.BOEmeraldActions.create({
 get:()=>({profile,run,level:playerLevel(),page}),now:()=>Date.now(),
 assertWritable:dialog=>{assertEconomyWritable();slotIdle();if(page!=='game'||!run||document.hidden||slotBusy||customImageBusy||cloudPending||passivePolling||movingPanels?.status().editing||!dialog&&!$('#overlay').hidden)throw new Error('Finish the current dialog, image, Moving Mode or save action before using Emerald.');writerGuard?.assert();runSlotStamp()},
 stamp:()=>JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature]),
 read:key=>localStorage.getItem(key==='profile'?PROFILE:SAVE),ownRaw:key=>key==='profile'?lastProfileWriteRaw:lastRunWriteRaw,
 write:(key,value)=>store(key==='profile'?PROFILE:SAVE,value),
 pause:message=>{saveReadBlocked=true;storageOK=false;discardCardPresentation();closeModal();slotFailure(new Error(message))},
 applyProfile:(next,now)=>{const changed=JSON.stringify(profile.potions)!==JSON.stringify(next.potions);Object.assign(profile,next);if(changed)syncRunPotionState(now);ER.mirror(profile,run);mirrorPotionProfile();if(run)store(SAVE,run)},
 // Workshop's owner calls applyRun only after exact RUN readback and its final fence.
  applyRun:next=>{const before=ownedEditionCues(run),runId=run?._uiId;run=next;selected=[];playEditionCues(acquiredEditionCues(before,runId,run))},modal,closeModal,render,notify:toast
});
blackjackActions=window.BOEmeraldBlackjackActions.create({
 get:()=>({profile,run,level:playerLevel(),page,tab,hidden:document.hidden,protected:!$('#overlay').hidden,animating,gamesEnabled:(typeof attentiveFeatureEnabled!=='function'||attentiveFeatureEnabled('cardGames')),offline:navigator.onLine===false}),
 assertWritable:()=>{assertEconomyWritable();slotIdle();if(page!=='home'||tab!=='blackjack'||document.hidden||animating||slotBusy||customImageBusy||cloudPending||passivePolling||movingPanels?.status().editing||!$('#overlay').hidden)throw new Error('Finish the current dialog or save action before playing Blackjack.');writerGuard?.assert();runSlotStamp()},
 stamp:()=>JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature]),
 read:key=>localStorage.getItem(key==='profile'?PROFILE:SAVE),
 write:(key,value)=>{if(key!=='profile')throw new Error('Blackjack cannot write the poker run.');blackjackWriteInFlight=true;try{return store(PROFILE,value)}finally{blackjackWriteInFlight=false}},
 applyProfile:next=>{validateCompanionProfile(next);cardFriendshipSnapshot=EF.info(profile.emeraldFriendship);Object.assign(profile,next)}, 
 pause:message=>{saveReadBlocked=true;storageOK=false;discardCardPresentation();closeModal();slotFailure(new Error(message))},
 seed:()=>{if(window.crypto?.getRandomValues){const a=new Uint32Array(1);window.crypto.getRandomValues(a);return a[0]||1831565813}return ER.seed(emeraldIdentity()+':blackjack:'+Date.now())},
 render:presentCardTransition,notify:toast
});
chillActions=window.BOEmeraldChillActions.create({
 get:()=>({profile,run,level:playerLevel(),page,tab,hidden:document.hidden,protected:!$('#overlay').hidden,animating,gamesEnabled:(typeof attentiveFeatureEnabled!=='function'||attentiveFeatureEnabled('cardGames')),offline:navigator.onLine===false}),
 assertWritable:()=>{assertEconomyWritable();slotIdle();if(page!=='home'||!['baccarat','high-low'].includes(tab)||document.hidden||animating||slotBusy||customImageBusy||cloudPending||passivePolling||movingPanels?.status().editing||!$('#overlay').hidden)throw new Error('Finish the current dialog or save action before playing.');writerGuard?.assert();runSlotStamp()},
 stamp:()=>JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature]),read:key=>localStorage.getItem(key==='profile'?PROFILE:SAVE),
 write:(key,value)=>{if(key!=='profile')throw new Error('Card-game rewards must commit as one profile.');blackjackWriteInFlight=true;try{return store(PROFILE,value)}finally{blackjackWriteInFlight=false}},
 applyProfile:(next,xpResult)=>{validateCompanionProfile(next);cardFriendshipSnapshot=EF.info(profile.emeraldFriendship);if(xpResult)cardProgressSnapshot=JSON.parse(JSON.stringify(profile.progression));Object.assign(profile,next);if(xpResult){if(run){if(run.playerLevel!==profile.progression.level)E.setPlayerLevel(run,profile.progression.level);syncRunPotionState(Date.now());mirrorPotionProfile();const expectedRun=JSON.stringify(run);if(!store(SAVE,run)||localStorage.getItem(SAVE)!==expectedRun)throw new Error('The fixed XP award is saved, but its run mirror could not be confirmed.');writerGuard?.assert();runSlotStamp()}}},
 xpConfig:next=>playerXpConfig(Date.now(),next.potions),
 pause:message=>{saveReadBlocked=true;storageOK=false;discardCardPresentation();closeModal();slotFailure(new Error(message))},
 seed:()=>{if(!window.crypto?.getRandomValues)throw new Error('Independent card-game randomness is unavailable.');const words=new Uint32Array(1);window.crypto.getRandomValues(words);return words[0]||1831565813},
 render:presentCardTransition,monotonic:()=>performance.now(),clockChanged:remaining=>{cardFriendshipSnapshot=null;if(page!=='home'||tab!=='high-low')return;const line=$('.chill-cooldown');if(line){line.hidden=remaining<=0;line.textContent=window.BOEmeraldChillUI.label('cooldown',{seconds:Math.ceil(remaining/1000)})}for(const button of document.querySelectorAll('[data-chill-action="higher"],[data-chill-action="lower"]'))button.disabled=remaining>0||animating||!(typeof attentiveFeatureEnabled!=='function'||attentiveFeatureEnabled('cardGames'))},notify:toast
});
pokerActions=window.BOEmeraldPokerActions.create({
 get:()=>({profile,run,level:playerLevel(),page,tab,hidden:document.hidden,protected:!$('#overlay').hidden,animating,conductPaused,cloudRestoring,slotBusy,survey:surveyViewActive(),gamesEnabled:attentiveFeatureEnabled('cardGames')}),
 commitNative:(project,assertSource)=>commitNativePokerSource('emerald-poker',project,assertSource),
 assertWritable:()=>{slotIdle({nativeTransaction:true});if(page!=='home'||tab!=='poker'||document.hidden||animating||slotBusy||customImageBusy||cloudPending||passivePolling||movingPanels?.status().editing||!$('#overlay').hidden)throw Error('Finish the current dialog or save action before playing Poker.');writerGuard?.assert();runSlotStamp();return true},
 stamp:()=>JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature]),read:key=>localStorage.getItem(key==='profile'?PROFILE:SAVE),
 write:(key,value)=>{if(key!=='profile')throw Error('Poker rewards must commit as one whole profile.');blackjackWriteInFlight=true;try{return store(PROFILE,value)}finally{blackjackWriteInFlight=false}},
 applyProfile:(next,xpResult)=>{validateCompanionProfile(next);const owner=writerGuard,slot=runSlotStamp(),originRun=run,originProfile=profile,profileRaw=JSON.stringify(next),priorRunRaw=localStorage.getItem(SAVE);const confirm=expected=>{writerGuard?.assert();slotStore?.assertCurrent();if(writerGuard!==owner||run!==originRun||profile!==originProfile||runSlotStamp()!==slot||localStorage.getItem(PROFILE)!==profileRaw||localStorage.getItem(SAVE)!==expected)throw Error('The Poker PROFILE is already saved, but its native RUN mirror or owner changed. Do not retry.');};confirm(priorRunRaw);Object.assign(profile,next);if(xpResult&&run){if(run.playerLevel!==profile.progression.level)E.setPlayerLevel(run,profile.progression.level);syncRunPotionState(Date.now());mirrorPotionProfile();const expectedRun=JSON.stringify(run);confirm(priorRunRaw);if(!store(SAVE,run))throw Error('The Poker reward is saved, but its native RUN mirror could not be confirmed.');confirm(expectedRun);confirm(expectedRun);}return true},
 pause:message=>{saveReadBlocked=true;storageOK=false;try{writerGuard?.destroy()}catch(_){}discardCardPresentation();closeModal();slotFailure(Error(message))},
 seed:()=>{if(!window.crypto?.getRandomValues)throw Error('Independent Poker randomness is unavailable.');const words=new Uint32Array(1);window.crypto.getRandomValues(words);return words[0]||1831565813},
 now:()=>Date.now(),xpConfig:(next,now)=>({...playerXpConfig(now,next.potions,next),claimRequirements:LEVEL_RULES.claimRequirements}),
 render:presentPokerTransition,notify:toast
});
 window.addEventListener('focus',()=>{expansionHost?.wake();passiveMoneyHeartbeat(true)});window.addEventListener('pageshow',()=>{expansionHost?.wake();passiveMoneyHeartbeat(true)});document.addEventListener('visibilitychange',()=>{if(!document.hidden)expansionHost?.wake()});
cardGameClock=setInterval(()=>{if(page==='home'&&(tab==='baccarat'||tab==='high-low'))chillActions?.observe();refreshPokerTimedRewards();},100);window.addEventListener('offline',()=>{chillActions?.resetObservation();discardCardPresentation()});window.addEventListener('online',()=>chillActions?.resetObservation());
function paintExpansionBars(){const H=window.BOLevelEnhancements;if(!H)return;try{const level=playerLevel();if(level<40){H.clearProgressBars(document);return}const pet=ER.progress(profile,level),friend=EF.info(profile.emeraldFriendship),poker=window.BOExpansionRewards.publicPoker(profile)?.level?.level||1,slots=profile.emeraldSlots?window.BOEmeraldSlots.publicState(profile.emeraldSlots).progress.level:1,faucet=PG.faucetInfo(profile.progression,Date.now(),faucetConfig()).level,owners={player:{level,maxLevel:100},faucet:{level:faucet,maxLevel:50},emerald:{level:pet.level,maxLevel:50},friendship:{level:friend.level,maxLevel:EF.MAX_LEVEL},poker:{level:poker,maxLevel:40},slots:{level:slots,maxLevel:40}};for(const [owner,selector]of Object.entries({poker:'.poker-level-progress .poker-meter>i',slots:'.slots-level-progress>span',friendship:'.poker-friendship .poker-meter>i,.chill-progress:not(.chill-own) .chill-meter>i,.blackjack-friendship .blackjack-meter>i',emerald:'.poker-own .poker-meter>i,.chill-own .chill-meter>i,.blackjack-emerald-progress .blackjack-meter>i'})){const info=owners[owner];if(info.level>=1||owner==='emerald'&&info.level===0)for(const node of document.querySelectorAll(selector))H.paintBar(node,owner,info.level,info.maxLevel)}H.paintProgressBars(document,owners)}catch(error){console.warn('Owner-level presentation unavailable.',error)}}
function expansionContext(){return {profile,run,level:playerLevel(),page,tab,hidden:document.hidden,protected:!$('#overlay').hidden,animating,conductPaused,cloudRestoring,slotBusy,survey:surveyViewActive(),surveyActive:surveyViewActive(),suspended:cloudPending||cloudBusy||customImageBusy,gamesEnabled:attentiveFeatureEnabled('cardGames')}}
// Read-only audio eligibility: status→canWrite→lease never asserts/acquires,
// renews, sends, or writes. Native actions keep their original stronger fence.
function expansionAudioWritable(){try{return slotChosen&&storageOK&&!saveReadBlocked&&!cloudRestoring&&!slotBusy&&!foreignCompanionChange&&!foreignInterestChange&&!foreignLegacyBatteryChange&&!passivePolling&&!movingPanels?.status().editing&&writerGuard?.status().writable===true}catch(_){return false}}
function expansionWritable(kind){if(kind==='strict-poker')slotIdle({nativeTransaction:true});else{assertEconomyWritable();slotIdle();}if(document.hidden&&kind!=='slots-resume'||!$('#overlay').hidden||animating||cloudPending||cloudBusy||customImageBusy||passivePolling||movingPanels?.status().editing||surveyViewActive()||playerLevel()<50||!attentiveFeatureEnabled('cardGames'))throw new Error('Finish the current action, then return to a writable Level 50+ table.');if(kind!=='games-background'&&kind!=='slots-resume'&&(page!=='home'||tab!==kind))throw new Error('Open the current game table before acting.');writerGuard?.assert();runSlotStamp();return true}
function applyExpansionProfile(next,xpResult){validateCompanionProfile(next);const owner=writerGuard,slot=runSlotStamp(),origin=run,originProfile=profile,oldRun=JSON.stringify(run),oldProfile=JSON.stringify(profile),runRaw=localStorage.getItem(SAVE),confirmed=JSON.stringify(next);function confirm(expectedRun){writerGuard?.assert();slotStore?.assertCurrent();if(writerGuard!==owner||runSlotStamp()!==slot||run!==origin||profile!==originProfile||JSON.stringify(run)!==oldRun||JSON.stringify(profile)!==oldProfile||localStorage.getItem(PROFILE)!==confirmed||localStorage.getItem(SAVE)!==expectedRun)throw new Error('The expansion reward is already saved. Native mirrors are uncertain; do not retry.')}confirm(runRaw);let proposedRun=null,expectedRaw=runRaw;if(xpResult&&run){proposedRun=structuredClone(run);if(E.setPlayerLevel&&(!proposedRun.progressionEnabled||proposedRun.playerLevel!==next.progression.level))E.setPlayerLevel(proposedRun,next.progression.level);if(E.setPotionState)E.setPotionState(proposedRun,next.potions,Date.now());mirrorPotionProfile(proposedRun,next);expectedRaw=JSON.stringify(proposedRun);confirm(runRaw);if(!store(SAVE,proposedRun))throw new Error('The expansion reward is already saved. The RUN mirror could not be confirmed; do not retry.');confirm(expectedRaw);confirm(expectedRaw)}Object.assign(profile,next);if(proposedRun)Object.assign(run,proposedRun);return true}
function pauseExpansion(message){__boGPDiagD1.promote(message);saveReadBlocked=true;storageOK=false;writerGuard?.destroy();blackjackWriteInFlight=false;discardCardPresentation();closeModal();slotFailure(new Error(message))}
if(window.BOExpansionHost&&window.BOEmeraldStrictPokerActions&&window.BOEmeraldSlotsActions)expansionHost=window.BOExpansionHost.create({arcadeEnabled:()=>viewAllowed('arcade'),get:expansionContext,binding:()=>{const m=slotStore.read();return {slot:m.active,generation:m.slots[m.active-1].generation}},stamp:()=>JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature,page,tab]),commitStrictNative:(project,assertSource)=>commitNativePokerSource('emerald-strict-poker',project,assertSource),origin:()=>location.origin,ownerWritable:expansionAudioWritable,arcadeVisibleSeconds,assertWritable:expansionWritable,read:key=>localStorage.getItem(key==='profile'?PROFILE:SAVE),readJournal:key=>localStorage.getItem(key),write:(_key,next)=>{blackjackWriteInFlight=true;let __boGPDiagD1_result=null,__boGPDiagD1_token=__boGPDiagD1.enter();try{return (__boGPDiagD1_result=store(PROFILE,next))}finally{blackjackWriteInFlight=false;__boGPDiagD1.end(__boGPDiagD1_token,__boGPDiagD1_result)}},applyProfile:applyExpansionProfile,pause:pauseExpansion,validateProfile:validateCompanionProfile,seed:()=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]||0x9e3779b9},now:Date.now,xpConfig:(next,now)=>playerXpConfig(now,next.potions,next),emerald:()=>ER.progress(profile,playerLevel()),presentation:()=>({name:companionName(),motion:emeraldMotion(),playerName:document.querySelector('#player-username-badge')?.textContent||'You'}),render:event=>{playConfirmedGameSound(event);if(event.xpResult)queueLevelUp(event.xpResult,true);render();offerNativeExpansionSpeech(event)},notify:toast,leave:()=>{page='home';tab='decks';render();window.scrollTo(0,0)},openGame:(url,newTab)=>{const target=new URL(url,location.href);if(target.origin!==location.origin)throw Error('ARCADE must stay on this origin.');if(newTab){const prefix=new URL('originalgames/',location.href).pathname,file=target.pathname.startsWith(prefix)?target.pathname.slice(prefix.length):'',id=/^[a-z-]+\.html$/.test(file)?file.slice(0,-5):null;if(!nativeOriginalIds.has(id))throw Error('Only the sixteen supported first-party originals can use this opener.');const origin=nativeRewardOrigin(window),child=window.open(target.href,'_blank');if(child)nativeGameSources.set(child,{id,slot:origin.slot,owner:origin.owner,epoch:origin.epoch});}else location.assign(target.href)}});
// Real accepted controls pay through the existing selected-slot writer. Source
// documents are actual realms, not trusted:true messages or guessed game slots.
const nativeGameSources=new WeakMap(),nativePendingPresentations=new Map(),nativeOriginalIds=new Set(['circuit-weaver','dodge-slimes','dragon-drill','emerald-clicker','idle-dice','lantern-guard','money-idle-maker','mossbound-critters','prism-stack','rocket-hit','snake','star-harbor','honey-hop','crystal-catch']);
function nativeRewardEpoch(){return JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature,localStorage.getItem(SU.RESET_KEY)])}
function nativeOriginalId(source){const url=new URL(source.location.href);if(url.origin!==location.origin)return null;const prefix=new URL('originalgames/',location.href).pathname;if(!url.pathname.startsWith(prefix))return null;const file=url.pathname.slice(prefix.length);if(!/^[a-z-]+\.html$/.test(file))return null;const id=file.slice(0,-5);return nativeOriginalIds.has(id)?id:null;}
function nativeRewardOrigin(source=window){assertNativeRewardWritable();writerGuard.assert();slotStore.assertCurrent();const m=slotStore.read(),slot={id:m.active,generation:m.slots[m.active-1].generation};if(!m.slots[m.active-1].profileSeen||!profile?.progression||E.isLabMarked(run))throw Error('A confirmed whole native Player profile is required.');if(source!==window){const record=nativeGameSources.get(source);if(!record||source.closed||nativeOriginalId(source)!==record.id||record.epoch!==nativeRewardEpoch()||record.owner!==writerGuard)throw Error('The original foreground game no longer belongs to this save.');}return {slot,slot:Object.freeze({id:m.active,generation:m.slots[m.active-1].generation}),owner:writerGuard,epoch:nativeRewardEpoch(),levelAtIntent:playerLevel(),sourceWindow:source,sourceDocument:source.document,sourceHref:source.location.href};}
function nativeRewardUnavailable(error){try{slotStore.assertCurrent();}catch(ownerError){pauseNativeFeature(ownerError);return;}toast(error.message);}
 async function backfillOwnedRankCoins(){
  if(!nativeRankBackfill||rankBackfillDone||rankBackfillPending||document.hidden||!writerGuard?.status().writable||!storageOK||saveReadBlocked)return true;
  if(CS.playerRank.read(profile).tier<CS.rankCoins.tier&&!Object.hasOwn(profile,CS.rankCoins.key))return true;
  rankBackfillPending=true;
  try{const accepted=await nativeRankBackfill(nativeRewardOrigin());rankBackfillDone=true;if(accepted.committed)refreshProgressPresentation();return true;}
  catch(error){if(error.reloadRequired||nativeRewardHost.status().paused)return false;nativeRewardUnavailable(error);return !saveReadBlocked;}
  finally{rankBackfillPending=false;}
 }
function assertNativeRewardIntent(intent){if(!intent)return;writerGuard.assert();slotStore.assertCurrent();if(intent.owner!==writerGuard||intent.epoch!==nativeRewardEpoch()||intent.sourceWindow.closed||intent.sourceWindow.document!==intent.sourceDocument||intent.sourceWindow.location.href!==intent.sourceHref||intent.sourceDocument.hidden||intent.sourceDocument.visibilityState!=='visible'||intent.signal?.aborted)throw Error('The original owner,slot,generation or foreground source changed.');const build=bankrollIntentRuns.get(intent.signal);if(build&&(build.id!==(run?._uiId??null)||!bankrollWritableView()||(build.kind==='start'||build.kind==='cancel')&&(page!=='game'||!viewAllowed('bank'))||build.kind==='cancel'&&!currentBankrollCancelControl(build.control)))throw Error('The original Bankroll table is no longer active.');if(intent.sourceWindow!==window){const record=nativeGameSources.get(intent.sourceWindow);if(!record||record.owner!==intent.owner||record.epoch!==intent.epoch||record.id!==nativeOriginalId(intent.sourceWindow))throw Error('The original game bridge expired.');}}
function validateNativeRewardLiveImage(c,before){
 const profileRaw=before[PROFILE],live=c.profile;
 let cache=validateNativeRewardLiveImage.__liveProfileCache;
 if(!cache||cache.raw!==profileRaw){
  const saved=JSON.parse(profileRaw);
  cache=validateNativeRewardLiveImage.__liveProfileCache={raw:profileRaw,saved,expected:structuredClone(saved),oldSeconds:saved.advancedStats?.visibleSeconds,visibleSeconds:saved.advancedStats?.visibleSeconds,expectedJSON:null};
 }
 const saved=cache.saved,expected=cache.expected,oldSeconds=cache.oldSeconds,newSeconds=live.advancedStats?.visibleSeconds;
 // The sole allowed PROFILE presentation drift is the native visible-time
 // observer. No economic/source counter, discovery or progress is ignored.
 const allowed=expected.advancedStats&&live.advancedStats&&Number.isFinite(oldSeconds)&&Number.isFinite(newSeconds)&&newSeconds>=oldSeconds;
 const targetVisible=allowed?newSeconds:oldSeconds;
 if(expected.advancedStats&&cache.visibleSeconds!==targetVisible){expected.advancedStats.visibleSeconds=targetVisible;cache.visibleSeconds=targetVisible;cache.expectedJSON=null;}
 if(cache.expectedJSON===null)cache.expectedJSON=JSON.stringify(expected);
 if(cache.expectedJSON!==JSON.stringify(live))throw Error('The whole live PROFILE changed outside its confirmed native image.');
 const runRaw=before[SAVE];
 let expectedRun=CS.bindRankRewards(saved,runRaw===null?null:JSON.parse(runRaw));const level=saved.progression?.level;
 // Derive only the genuine native UI state, using the confirmed RAW profile.
 if(expectedRun&&c.run&&Number.isSafeInteger(level)&&level>=1&&level<=100){
  const rawPotions=expectedRun.potions,rawPotionNow=expectedRun.potionNow||0;
  if(!expectedRun.progressionEnabled||expectedRun.playerLevel!==level)E.setPlayerLevel(expectedRun,level);
  if((level>=12||rawPotions)&&Number.isSafeInteger(c.run.potionNow)&&c.run.potionNow>=rawPotionNow&&c.run.potionNow<=Date.now()&&saved.potions)E.setPotionState(expectedRun,saved.potions,c.run.potionNow);
 }
 if(JSON.stringify(expectedRun)!==JSON.stringify(c.run)){
  // Diagnose only, never block: a cross-tab change is already caught by the
  // raw-byte guards (localStorage.getItem(SAVE)!==lastRunWriteRaw,
  // assertOwnedBankRaw) and the transaction writes the live run anyway, so this
  // image assertion only produced false positives that stopped the player.
  const keys=[];
  if(expectedRun&&c.run)for(const key of new Set([...Object.keys(expectedRun),...Object.keys(c.run)]))if(JSON.stringify(expectedRun[key])!==JSON.stringify(c.run[key]))keys.push(key);
  const drift=keys.length?keys.slice(0,4).join(','):(c.run?'RUN':'missing-run');
  try{const box=window.BODiagnosticsNotices=window.BODiagnosticsNotices||[];box.push({at:Date.now(),text:'Run image drift: '+drift});if(box.length>20)box.shift();console.warn('Run image drift (not fatal):',drift)}catch(_){}
 }
 return true;
}
function assertNativeRewardWritable(stage){if(stage?.committing||stage?.recovering){writerGuard.assert();slotStore.assertCurrent();}else assertEconomyWritable();if(!conductAllowed()||saveReadBlocked||cloudRestoring||!storageOK||slotBusy||customImageBusy||cloudPending||cloudBusy||cloudClient?.status().pending||cloudClient?.status().recovery.active)throw Error('The native reward owner is no longer writable.');}
const nativeFaucetButtonPublications=new WeakSet();
function finishNativeButtonPublication(intent,acceptedIntent){const id='native-button:'+intent.slot.id+':'+intent.slot.generation+':'+intent.session+':'+intent.sequence,summary=nativePendingPresentations.get(id);nativePendingPresentations.delete(id);try{assertNativeRewardIntent(intent);if(summary)queueLevelUp(summary,true);refreshProgressPresentation();paintExpansionBars();if(acceptedIntent){assertNativeRewardIntent(acceptedIntent);nativeFaucetButtonPublications.add(acceptedIntent);}try{yanmaCompanionUI?.onNativePublication?.();}catch(_){}paintBankrollWatcher();return true;}catch(_){nativeButtonPublicationHealthy=false;return false;}}
function verifyFaucetButtonPublication(intent){if(intent){assertNativeRewardIntent(intent);if(intent.levelAtIntent>=60&&!nativeFaucetButtonPublications.has(intent))throw Object.assign(Error('Native button publication was not positively confirmed.'),{attempted:true,reloadRequired:true});}if(!nativeButtonPublicationHealthy)throw Error('Native publication is unclassified. Reload safely.');return true;}

function applyBankroll(next,seen){invalidateNativePair();nativeCIRevoke();if(profile!==seen.profile||run!==seen.run)throw Error('Bankroll live identities changed.');profile.bankroll=next.record;lastProfileWriteRaw=next.raw[PROFILE];}
 function applyFaucetAuthority(next,seen){invalidateNativePair();nativeCIRevoke();if(profile!==seen.profile||run!==seen.run)throw Error('Authority live identities changed.');profile.faucetChatAuthority=structuredClone(next.record);if(run!==null)run.faucetChatAuthority=structuredClone(next.record);lastProfileWriteRaw=next.raw[PROFILE];lastRunWriteRaw=next.raw[SAVE];nativeSettingsWitness=next.raw[SETTINGS];establishOwnedBankWitness(next.raw[PROFILE],next.raw[SAVE],profile);companionCanonicalSignature=companionSignature(profile);economyCanonicalSignature=economySignature(profile.economy);interestCanonicalSignature=interestSignature(profile);rememberSaveReadWitness();}
// An interrupted Faucet chat leaves a reservation on the profile that no in-memory
// ticket can close, so viewBusy() stays true and the whole display-settings panel
// refuses. Detect it, say it in plain words, and let the player drain it with one
// tap: the same verified no-commit recovery the companion panel uses. No write
// happens until that tap, and the host refuses on its own if anything moved.
const REPAIR_LOG='danis-table.repair-journal.v1';
function logRepair(entry){try{const raw=localStorage.getItem(REPAIR_LOG),list=raw?JSON.parse(raw):[],next=(Array.isArray(list)?list.slice(-19):[]);next.push({at:new Date().toISOString(),...entry});localStorage.setItem(REPAIR_LOG,JSON.stringify(next));}catch(_){}}
function activeSlotRef(){try{const meta=slotStore?.read?.(),slot=meta?.slots?.[meta.active-1];return slot?{id:slot.id,generation:slot.generation}:null;}catch(_){return null;}}
function authorityForeign(record,slot){if(!record||!slot)return false;return record.slot?.id!==slot.id||record.slot?.generation!==slot.generation;}
/* A reservation can only be recovered when its slot AND its native epoch still
   match. Anything else can never complete here, so it must not gate the app. */
function authorityUnreachable(record,slot){if(!record)return false;if(authorityForeign(record,slot))return true;try{return record.epoch!==nativeRewardEpoch();}catch(_){return false;}}
function closedAuthorityRecord(record){const base={version:2,revision:(Number.isSafeInteger(record?.revision)?record.revision:0)+1,slot:record.slot,epoch:record.epoch,nonce:record.nonce,phase:'closed'};if(record.phase==='chat')return{...base,closedKind:'chat'};return{...base,closedKind:'claim',path:['native-faucet','legacy-faucet'].includes(record.path)?record.path:'legacy-faucet',ordinalBefore:Number.isSafeInteger(record.ordinalBefore)?record.ordinalBefore:0,outcome:'no-commit'};}
/* A reservation whose slot/generation is not the active one can never complete
   here: recovery cannot own it, so it would block every settings control forever.
   Close it locally (journaled) and mirror it into the run so the pair stays equal. */
function closeOrphanFaucetAuthority(force=false){
 /* Sanctioned repair: mutate AND persist in one step, or leave the profile
    exactly as it was. A live PROFILE that differs from its stored image trips
    the native-image guard, so a half-applied repair is never allowed. */
 let record=null,slot=null,next=null,runBefore=null;
 try{
  record=profile?.faucetChatAuthority;slot=activeSlotRef();
  if(!record||record.phase==='closed'||(!force&&!authorityUnreachable(record,slot)))return {closed:false};
  next=closedAuthorityRecord(record);
  const AX=window.BOFaucetChatAuthority;
  if(typeof AX?.validate==='function')AX.validate(next);
  const runKey=!!(run&&run.faucetChatAuthority);
  runBefore=runKey?run.faucetChatAuthority:null;
  profile.faucetChatAuthority=next;
  if(runKey)run.faucetChatAuthority=structuredClone(next);
  if(persist()===false)throw Error('profile write refused');
  logRepair({kind:'orphan-authority-close',from:{phase:record.phase,revision:record.revision,slot:record.slot},to:{phase:'closed',revision:next.revision},activeSlot:slot});
  return {closed:true,revision:next.revision};
 }catch(error){
  try{if(record)profile.faucetChatAuthority=record;if(runBefore)run.faucetChatAuthority=runBefore;}catch(_){}
  logRepair({kind:'orphan-authority-close-refused',error:String(error?.message||error)});
  return {closed:false,error:String(error?.message||error)};
 }
}
/* v19-26·j: an optional authority record that no live ticket can close must never
   gate the game. After a reload there is never an in-flight claim, so a `reserved`
   (or `chat`) record found at boot is an orphan; and a record whose PROFILE and RUN
   copies differ cannot be read by anyone, so it blocks every write. Both are
   deleted from both stores in one write, journaled, and never abort startup. */
function orphanAuthorityPlan(){
 const KEY='faucetChatAuthority';
 let sp=null,sr=null;
 try{sp=JSON.parse(localStorage.getItem(PROFILE)||'null');}catch(_){sp=null;}
 try{sr=JSON.parse(localStorage.getItem(SAVE)||'null');}catch(_){sr=null;}
 const hasP=!!sp&&Object.prototype.hasOwnProperty.call(sp,KEY),hasR=!!sr&&Object.prototype.hasOwnProperty.call(sr,KEY);
 if(!hasP&&!hasR)return null;
 const recP=hasP?sp[KEY]:null,recR=hasR?sr[KEY]:null;
 const phaseP=recP&&typeof recP==='object'?recP.phase:null,phaseR=recR&&typeof recR==='object'?recR.phase:null;
 const differs=hasP!==hasR||(hasP&&hasR&&JSON.stringify(recP)!==JSON.stringify(recR));
 const live=(hasP&&phaseP!=='closed')||(hasR&&phaseR!=='closed');
 if(!differs&&!live)return null;
 const revision=Number.isSafeInteger(recP?.revision)?recP.revision:(Number.isSafeInteger(recR?.revision)?recR.revision:null);
 return {phase:phaseP||phaseR||'unknown',partial:differs,revision};
}
function repairOrphanAuthority(){
 const KEY='faucetChatAuthority';
 if(!slotChosen||!profile||saveReadBlocked||!storageOK||cloudRestoring||slotBusy||pairedSavePending())return {repaired:false,reason:'not-ready'};
 let plan=null;
 try{plan=orphanAuthorityPlan();}catch(error){return {repaired:false,reason:String(error?.message||error)};}
 if(!plan)return {repaired:false,reason:'clean'};
 const hadProfile=Object.prototype.hasOwnProperty.call(profile,KEY),hadRun=!!(run&&Object.prototype.hasOwnProperty.call(run,KEY));
 const profileBefore=hadProfile?profile[KEY]:null,runBefore=hadRun?run[KEY]:null;
 authorityRepairing=true;
 try{
  delete profile[KEY];
  if(run)delete run[KEY];
  if(persist()===false)throw Error('the save write was refused');
  logRepair({kind:'orphan-authority-delete',from:{phase:plan.phase,revision:plan.revision,partial:plan.partial},activeSlot:activeSlotRef()});
  try{paintAuthorityNotice();}catch(_){}
  return {repaired:true,phase:plan.phase,partial:plan.partial};
 }catch(error){
  /* Reconcile memory with whatever actually reached the disk, so a refused or
     half-finished write can never leave a live model that differs from storage. */
  try{
   const sp=JSON.parse(localStorage.getItem(PROFILE)||'null'),sr=JSON.parse(localStorage.getItem(SAVE)||'null');
   const diskP=sp&&Object.prototype.hasOwnProperty.call(sp,KEY)?sp[KEY]:null;
   const diskR=sr&&Object.prototype.hasOwnProperty.call(sr,KEY)?sr[KEY]:null;
   if(diskP)profile[KEY]=diskP;else delete profile[KEY];
   if(run){if(diskR)run[KEY]=diskR;else delete run[KEY];}
  }catch(_){try{if(hadProfile)profile[KEY]=profileBefore;else delete profile[KEY];if(run){if(hadRun)run[KEY]=runBefore;else delete run[KEY];}}catch(__){}}
  logRepair({kind:'orphan-authority-delete-refused',from:{phase:plan.phase,revision:plan.revision,partial:plan.partial},error:String(error?.message||error)});
  return {repaired:false,reason:String(error?.message||error)};
 }finally{authorityRepairing=false;}
}
let orphanRepairQueued=false,orphanRepairTries=0;
function queueOrphanRepair(){
 if(orphanRepairQueued)return;
 orphanRepairQueued=true;
 const runRepair=()=>{
  orphanRepairQueued=false;
  let repaired=null;
  try{repaired=repairOrphanAuthority();}catch(_){repaired=null;}
  if(repaired&&repaired.repaired===false&&repaired.reason==='not-ready'&&orphanRepairTries<5){
   orphanRepairTries++;
   try{setTimeout(queueOrphanRepair,1200);}catch(_){}
   return;
  }
  orphanRepairTries=0;
  try{closeOrphanFaucetAuthority();}catch(_){}
 };
 try{setTimeout(runRepair,0);}catch(_){try{queueMicrotask(runRepair);}catch(__){}}
}
function authorityPending(){const record=profile?.faucetChatAuthority;if(!record||record.phase==='closed')return false;if(authorityUnreachable(record,activeSlotRef())){queueOrphanRepair();return false;}return true;}let authorityFinish=null;
async function finishInterruptedChat(){
  if(authorityFinish)return authorityFinish;
  const text=$('#bo-authority-notice-text'),button=$('#bo-authority-finish');
  authorityFinish=(async()=>{
    try{
      if(!faucetAuthority)throw Error('The chat payout service is not ready yet.');
      if(text)text.textContent='Finishing the interrupted chat…';
      if(button)button.disabled=true;
      await faucetAuthority.recoverReservation();
      if(text)text.textContent='Done. The interrupted chat is cleared.';
      setTimeout(paintAuthorityNotice,1500);
      try{syncDisplayViews(true);}catch(_){}
      return true;
    }catch(error){
      /* A reservation bound to another slot/generation can never be recovered
         here; close it locally instead of leaving every control dead. */
      const message=String(error?.message||error);
      const transient=/network|offline|busy|timed out|timeout|quota|storage|cloud|unavailable|try again/i.test(message);
      let deleted=null;
      if(!transient){try{deleted=repairOrphanAuthority();}catch(_){deleted=null;}}
      const orphan=transient?{closed:false}:(deleted&&deleted.repaired?{closed:true,deleted:true}:closeOrphanFaucetAuthority(true));
      if(orphan&&orphan.closed){
        if(text)text.textContent=orphan.deleted===true?'Cleared a claim that could not finish. Nothing was lost.':'Closed a chat reservation that belonged to another slot.';
        setTimeout(paintAuthorityNotice,1500);
        try{syncDisplayViews(true);}catch(_){}
        return true;
      }
      if(text)text.textContent='Could not finish it yet: '+companionSystemText(playerMessage(message))+'. Nothing was changed.';
      return false;
    }finally{if(button)button.disabled=false;authorityFinish=null;}
  })();
  return authorityFinish;
}
function paintAuthorityNotice(){
  try{
    const show=authorityPending();
    let node=$('#bo-authority-notice');
    if(!show){node?.remove();return;}
    if(!node){
      node=document.createElement('div');
      node.id='bo-authority-notice';
      node.setAttribute('role','status');
      node.setAttribute('aria-live','polite');
      node.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;z-index:60;display:flex;gap:10px;align-items:center;justify-content:center;padding:10px 12px;border-radius:12px;background:#1d2b3a;color:#f3f6fa;font:600 15px/1.3 system-ui,-apple-system,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.45)';
      const span=document.createElement('span');span.id='bo-authority-notice-text';node.appendChild(span);
      const button=document.createElement('button');button.type='button';button.id='bo-authority-finish';
      button.style.cssText='flex:0 0 auto;padding:8px 14px;border-radius:10px;border:1px solid #7fd0ff;background:#12324a;color:#eaf6ff;font:700 15px system-ui,-apple-system,sans-serif';
      button.addEventListener('click',()=>{void finishInterruptedChat();});
      node.appendChild(button);
      document.body.appendChild(node);
    }
    const text=$('#bo-authority-notice-text'),button=$('#bo-authority-finish');
    if(text&&!authorityFinish)text.textContent=viewText('settings.viewOptions.feedback.interruptedShort','A chat payout was interrupted and is still blocking settings.');
    if(button)button.textContent=viewText('settings.viewOptions.feedback.finishIt','Finish it');
  }catch(_){}
}
function faucetAuthorityReady(){const speech=nativeSpeechActions?.status();return nativeButtonPublicationHealthy&&!document.hidden&&!nativeFeatureBusy&&!slotBusy&&!customImageBusy&&!cloudPending&&!cloudBusy&&nativePendingPresentations.size===0&&!speech?.active&&!speech?.queued;}

const instantGameActions=new Set(['play','discard','cashout','start-blind','open-pack','gold-open-pack','open-tag-pack','choose-pack','skip-pack']);
 // The read-only shell is parsed once with the page. A move changes only the
 // preview label, facts and visibility; it never rebuilds the table or this tree.
 const instantPreviewView=(()=>{
  const node=document.getElementById('instant-action-preview');if(!node)return null;
  const title=node.querySelector('strong'),facts=node.querySelector('span[data-preview-live]'),message=node.querySelector('.instant-preview-error'),dismiss=node.querySelector('button');
  if(!title||!facts||!message||!dismiss)return null;
  dismiss.addEventListener('click',event=>{event.stopPropagation();if(event.isTrusted&&!nativeInstantPreview)hideInstantPreview(node);});
  return {node,title,facts,message,dismiss};
 })();
 function previewText(node,text){if(node.textContent!==text)node.textContent=text;}
 function hideInstantPreview(node){node.hidden=true;node.removeAttribute('data-action-preview');}
 function cancelInstantPreview(reason){nativeInstantPreview?.abort.abort(Error(reason));}
 function finishInstantPreview(intent,error){
  const turn=nativeInstantPreview;if(!turn||intent&&turn.intent!==intent)return;
  nativeInstantPreview=null;
  if(!error){hideInstantPreview(turn.node);return;}
  const {node,message,dismiss}=instantPreviewView;
  previewText(message,(error.reloadRequired||error.attempted?'Save confirmation failed. Reload safely to check this move; do not retry it.':'Preview cancelled. This move was not saved.')+' Earlier Button XP or payments may already be saved.');
  node.classList.add('instant-preview-failed');node.setAttribute('role','alert');message.hidden=false;dismiss.hidden=false;
 }
 function previewTitle(action){return ({play:'Play hand',discard:'Discard',cashout:'Cash Out','start-blind':'Play Blind','choose-pack':'Choose from pack','skip-pack':'Close pack'})[action]||'Open pack';}
 function previewFacts(action,draft){
  const phase=({select:'Blind selection',play:'At the table',cashout:'Ready to cash out',shop:'Shop',pack:'Pack',won:'Run won',lost:'Run ended','boss-rush-won':'Boss Rush won'})[draft?.phase]||'Next table';
  if(!draft)return phase;
  if(action==='play')return phase+' · '+(draft.lastResult?.name||'Played hand')+' · '+fmt(draft.lastResult?.total||0)+' scored';
  if(action==='discard'||action==='start-blind'){
   const names=draft.hand.map(c=>c.faceDown?'▧':(ranks[c.rank]||c.rank)+(suits[c.suit]||''));
   // Award settlement may also change level-dependent blind targets.
    return phase+' · '+(action==='discard'?fmt(draft.discards)+' discards left · ':'')+names.join('  ');
  }
  if(draft.phase==='pack'&&draft.pack){const choices=draft.pack.choices.filter(c=>!c.chosen&&!c.taken&&!c.sold).map(c=>c.name||'Playing card');return draft.pack.name+' · Choose '+draft.pack.remaining+' · '+choices.join(', ');}
  return phase;
 }
 function captureInstantAction(before,intent,action){
  if(!instantActionsEnabled()||!instantGameActions.has(action)||page!=='game'||tutorialActive()||storyEndingActive())return null;
  const el=intent?.button,scope=nativeRewardLockScope,owner=writerGuard,context=featureContext(),doc=intent?.sourceDocument;
  if(!scope||doc!==document||intent?.event?.isTrusted!==true||!el||el.dataset.action!==action||nativeInstantPreview)throw Error('The one preview requires the original held gameplay control.');
  const control=JSON.stringify(el.dataset),selection=JSON.stringify(selected),liveRun=run,liveProfile=profile,option=prefs;
   const journalKeys=[CS.JOURNAL_KEY,SS.JOURNAL_KEY,pairedFrameKey,pairedMarkerKey,'danis-table.manual-recovery.journal.v1'];
  const aux=NFT.AUX_KEYS.map(k=>[k,localStorage.getItem(k)]);let turn=null;
  function assertCurrent(){
   assertNativeRewardIntent(intent);
   if(nativeRewardLockScope!==scope||writerGuard!==owner||featureContext()!==context||prefs!==option||!instantActionsEnabled()||page!=='game'||!$('#overlay').hidden||run!==liveRun||profile!==liveProfile||!el.isConnected||el.disabled||el.matches(':disabled')||el.closest('[hidden],[inert]')||el.getClientRects().length===0||JSON.stringify(el.dataset)!==control||JSON.stringify(selected)!==selection||turn&&(turn!==nativeInstantPreview||turn.abort.signal.aborted)||NFT.KEYS.some(k=>localStorage.getItem(k)!==before[k])||aux.some(([k,v])=>localStorage.getItem(k)!==v)||journalKeys.some(k=>localStorage.getItem(k)!==null))throw Error('The original owner, slot, control, or saved banks changed before the move could confirm.');
  }
  return {assertCurrent,show(draft){
   assertCurrent();
   if(!instantPreviewView?.node.isConnected)throw Error('The gameplay preview view is unavailable. No move was saved.');
   const {node,title,facts,message,dismiss}=instantPreviewView;
   if(node.classList.contains('instant-preview-failed')){node.classList.remove('instant-preview-failed');node.setAttribute('role','status');message.hidden=true;dismiss.hidden=true;}
   previewText(title,previewTitle(action)+' · Preview');previewText(facts,previewFacts(action,draft));
   const abort=new AbortController();turn={node,intent,abort};nativeInstantPreview=turn;node.dataset.actionPreview=action;node.hidden=false;
   return new Promise((resolve,reject)=>{
    let raf=0,timer=0;
    function done(){clearTimeout(timer);cancelAnimationFrame(raf);abort.signal.removeEventListener('abort',cancel);}
    function cancel(){done();reject(abort.signal.reason||Error('The preview was cancelled.'));}
    abort.signal.addEventListener('abort',cancel,{once:true});
    timer=setTimeout(()=>abort.abort(Error('The renderer did not provide a foreground frame opportunity.')),500);
    // The first callback precedes its Paint. Yield through a second animation
    // frame so there is a renderer opportunity, not a physical display claim.
    raf=requestAnimationFrame(()=>{raf=requestAnimationFrame(()=>{done();resolve();});});
   });
  }};
 }

const nativeCompoundProof=window.BOCompoundProof;
 // The immutable proof is for exact stored bytes and the original model
 // environment. No verdict is memoized on a user-supplied mutable object.
 function captureCIModelEnvironment(){
   const names=['BO','BOMarioKart','BOProgress','BOInterestSettings','BOInterestLegacy','BOCompoundProof','BOExpInterest','BOCloudSave','BOXPCostPolicy','BOLateLevels','BOLateLevelCosts','BOPotions','BOEmeraldPoker','BOEmeraldPokerEvents','BOEmeraldSlots','BOExpansionRewards','BOManualRestoration','BORunWallet','BOBankroll','BOBankrollStage2','BOPassiveMoney','BOFrenzy','BOFoods','BOEmeraldWorkshop','BOBankrollPricing','BOBattery','BOTutorialNativePolicy','BOYanmaAnorithNative','BOYanmaAnorith','BOGameSpeed','BOAchievementXP','BOEmeraldProgress','BOStockMarket','BOPassiveXP','BOFaucetChatAuthority','BOCompoundInterestPolicy','BOCompoundInterestReceipt','BOCompoundInterestCompat'];
  const edges=[],seen=new Set();
  const edge=(obj,k)=>{const d=Object.getOwnPropertyDescriptor(obj,k);edges.push([obj,k,d]);return d&&Object.hasOwn(d,'value')?d.value:undefined;};
  for(const name of names){const obj=edge(window,name);if(!obj||seen.has(obj))continue;seen.add(obj);for(const k of Reflect.ownKeys(obj)){const v=edge(obj,k);if((obj===nativeCompoundProof&&k==='RULES')||obj===window.BOXPCostPolicy&&Array.isArray(v)){for(const sub of Reflect.ownKeys(v)){const value=edge(v,sub);if(k==='RULES'&&sub==='costOverrides')for(const n of Reflect.ownKeys(value))edge(value,n);}}}}
   for(const [obj,keys] of [[Math,['pow','min','max','floor','ceil','round','abs','log','trunc','imul']],[Number,['isSafeInteger','isInteger','MAX_SAFE_INTEGER']],[DataView.prototype,['getUint32','setFloat64']],[Array.prototype,['every','some','map','reduce','filter','slice','sort']],[RegExp.prototype,['test','exec']]])for(const k of keys)edge(obj,k);
  for(const k of ['Math','BigInt','DataView','ArrayBuffer','RegExp'])edge(window,k);
  return ()=>{for(let i=0;i<edges.length;i++){const [obj,k,was]=edges[i],now=Object.getOwnPropertyDescriptor(obj,k);if(was===undefined?now!==undefined:!now||now.value!==was.value||now.get!==was.get||now.set!==was.set||now.enumerable!==was.enumerable||now.configurable!==was.configurable||now.writable!==was.writable)return false;}return true;};
 }
 function invalidateNativePair(){nativePairStamp=null;nativePair?.clear();slotStore?.clearRunPreflight();}
 function reuseCurrentRunPreflight(raw){
  if(!nativePair||typeof raw!=='string'||raw!==(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw)||!cleanPairContext()||!navigator.locks?.request||localStorage.getItem(SU.RESET_KEY)!==economyResetSignature||localStorage.getItem(SETTINGS)!==nativeSettingsWitness||nativeCIModels()!==true)return false;
  try{writerGuard.assert();return true;}catch(_){return false;}
 }
 function cleanPairContext(){return nativePair&&!document.hidden&&!saveReadBlocked&&!cloudRestoring&&!slotBusy&&writerGuard&&slotChosen&&nativeReplayCodec?.historicalReplayCompatible()&&!pairedSavePending()&&localStorage.getItem(CS.JOURNAL_KEY)===null&&localStorage.getItem(SS.JOURNAL_KEY)===null&&localStorage.getItem('danis-table.manual-recovery.journal.v1')===null;}
 function readPairStamp(){return {owner:writerGuard,context:featureContext(),settings:localStorage.getItem(SETTINGS)};}
 function samePairStamp(a,b){return !!a&&a.owner===b.owner&&a.context===b.context&&a.settings===b.settings;}
 function openPair(rawP,rawR,execute,locked=false){
  if(!cleanPairContext()){invalidateNativePair();return execute(null);}
  const stamp=readPairStamp();
  if(!samePairStamp(nativePairStamp,stamp))invalidateNativePair();
  if(stamp.settings!==nativeSettingsWitness||rawP!==(lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw)||rawR!==(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw)||localStorage.getItem(PROFILE)!==rawP||localStorage.getItem(SAVE)!==rawR){invalidateNativePair();return execute(null);}
  try{writerGuard.assert();}catch(error){invalidateNativePair();throw error;}
  return nativePair.read(rawP,rawR,(history,value)=>{
    if(!history)return locked?nativeCompoundProof.withOwnedHistory(rawP,rawR,execute):execute(null);
    nativePairStamp=stamp;
    try{
    nativeCompoundProof.assertOwnedHistory(history,profile,run);
    nativeOwnedCIHistory=history;
    const before={[PROFILE]:rawP,[SAVE]:rawR,[SETTINGS]:stamp.settings};
    nativeInstantCIRead={history,before,profile:value,signature:nativeCompoundProof.signatureOwned(value.expInterest,history),scope:nativeRewardLockScope,stamp};
    return execute(history);
   }catch(error){invalidateNativePair();throw error;}
   finally{nativeInstantCIRead=null;nativeOwnedCIHistory=null;}
  });
 }
 function withCurrentPair(execute){
  if(nativeOwnedCIHistory!==null)return execute(nativeOwnedCIHistory);
   if(!nativePair||!profile?.expInterest||nativeCoreProjection)return execute(null);
  return openPair(localStorage.getItem(PROFILE),localStorage.getItem(SAVE),execute);
 }
 function exactNativeCIRead(raw){
  const w=nativeInstantCIRead;
  if(!w)return null;
  if(!cleanPairContext()||w.history!==nativeOwnedCIHistory||w.scope!==nativeRewardLockScope||!samePairStamp(w.stamp,readPairStamp())||w.before[PROFILE]!==raw||localStorage.getItem(SAVE)!==w.before[SAVE]){invalidateNativePair();return null;}
  try{writerGuard.assert();return w;}catch(error){invalidateNativePair();throw error;}
 }
 function instantPublishedHistory(next){
  const w=nativeInstantCIRead;
  if(!w||!cleanPairContext()||w.scope!==nativeRewardLockScope||!samePairStamp(w.stamp,readPairStamp())||NFT.KEYS.some(k=>localStorage.getItem(k)!==next.raw[k]))return null;
  writerGuard.assert();nativeCompoundProof.assertOwnedHistory(w.history,next.profile,next.run);return w.history;
 }
 function advanceNativePair(next,history){
  if(!history||!nativePair.advance(history,next.raw[PROFILE],next.raw[SAVE])){invalidateNativePair();return;}
   // The transaction's exact committed image now replaces the input witness
   // before any publication observer can ask for PROFILE again.
   const value=nativeCompoundProof.readOwnedBank(next.raw[PROFILE],PROFILE,history);
   if(!value){invalidateNativePair();return;}
   nativeInstantCIRead={...nativeInstantCIRead,before:next.raw,profile:value};
 }
 function advanceNativePaymentPair(stamp,rawP,rawR,receipt){
  // Optional proof only, after BOTH original writes and all exact readbacks.
  // The earlier store calls already retired every preimage witness. This
  // never authorizes or retries a write, and does not change clock publication.
  try{
   if(!cleanPairContext()||nativeRewardLockScope!==null||!navigator.locks?.request||!samePairStamp(stamp,readPairStamp())||stamp.settings!==nativeSettingsWitness||localStorage.getItem(SU.RESET_KEY)!==economyResetSignature||rawP!==lastProfileWriteRaw||rawR!==lastRunWriteRaw)return;
   if(nativePair.adoptPayment(rawP,rawR,receipt))nativePairStamp=stamp;
  }catch(_){invalidateNativePair();} // Next admission independently replays.
 }
 function withOwnedCI(before,execute){
  if(nativeRewardLockScope===null||nativeOwnedCIHistory!==null)throw Error('The CI preimage needs its original locked native action.');
  assertOwnedBankRaw();
  if(before[PROFILE]!==localStorage.getItem(PROFILE)||before[SAVE]!==localStorage.getItem(SAVE))throw Error('The CI preimage no longer matches the original owned banks.');
  return openPair(before[PROFILE],before[SAVE],execute,true);
 }
 const nativeReplayCodec=(()=>{try{return !("boStoredJSONr167" in window)?boStoredJSONr167:null}catch(_){return null}})();
 nativeCIModels=captureCIModelEnvironment();nativePair=nativeCompoundProof?.createPairAttestation?.(nativeCIModels)||null;
 /*R3:I:A1933_ENTER*/;__boR4App("A1933_ENTER");/*R3:E:A1933_ENTER*/nativeRewardHost=window.BONativeProfileHost.create({registerRankBackfill:commit=>{nativeRankBackfill=commit;},ownedPlay:nativeOwnedPlayRegistration,interestCore:nativeInterestCoreRegistration,moneyCore:nativeMoneyRegistration,kartCountdown:nativeKartCountdownRegistration,captureKartReplacementButton,registerCompoundInterest:commit=>{nativeCICommit=commit;},withOwnedCI,captureInstantAction,readOwnedCI:(raw,key,history)=>nativeCompoundProof.readOwnedBank(raw,key,history),assertOwnedCI:(history,p,r)=>nativeCompoundProof.assertOwnedHistory(history,p,r),withBuildLock,assertBuildLock,projectBuild:bankrollPayment?.projectBuild,validateBuildTransition:bankrollPayment?.validateBuildTransition,authorityView:()=>companionAuthorityRead?.(),applyAuthority:applyFaucetAuthority,applyBankroll,monotonic:()=>Math.floor(performance.now()),authorityReady:faucetAuthorityReady,storage:localStorage,withLocks:fn=>slotLocks(fn,false,true),withRunPreflight:(execute,historicalRunReplay)=>{if(nativeRewardLockScope===null)throw Error("The native RUN preflight needs the existing owned critical section.");const replay=historicalRunReplay&&nativeReplayCodec?.withNativeHistoricalRunReplay?stage=>nativeReplayCodec.withNativeHistoricalRunReplay(CS,()=>execute(stage)):execute;return slotStore.withNativeRunPreflight(lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw,replay);},context:featureContext,assertOwner:()=>writerGuard.assert(),assertContext:value=>{if(value!==featureContext())throw Error('Native reward slot/reset context changed.');slotStore.assertCurrent();},get:()=>{const m=slotStore.read();return {profile,run,slot:{id:m.active,generation:m.slots[m.active-1].generation},profileRaw:lastProfileWriteRaw===null?initialProfileRaw:lastProfileWriteRaw,runRaw:lastRunWriteRaw===null?initialRunRaw:lastRunWriteRaw,settingsRaw:nativeSettingsWitness};},validateBank:validateNativeHostBank,validateImage:validateNativeHostImage,validateLiveImage:validateNativeRewardLiveImage,assertWritable:assertNativeRewardWritable,assertIntent:assertNativeRewardIntent,captureFence:()=>{const owner=writerGuard,epoch=nativeRewardEpoch(),settings=prefs,settingsJSON=JSON.stringify(prefs),streakRaw=localStorage.getItem('danis-table.daily-streak.v1'),tasksRaw=localStorage.getItem('danis-table.daily-tasks.v1');return (frame,full=true)=>{const expected=frame?.version===2?frame.expected:null,streak=expected?expected['danis-table.daily-streak.v1']:streakRaw,tasks=expected?expected['danis-table.daily-tasks.v1']:tasksRaw;if(writerGuard!==owner||nativeRewardEpoch()!==epoch||prefs!==settings||(full!==false&&JSON.stringify(prefs)!==settingsJSON)||localStorage.getItem('danis-table.daily-streak.v1')!==streak||localStorage.getItem('danis-table.daily-tasks.v1')!==tasks)throw Error('The native whole owner/settings/canonical-daily context changed.');};},token:()=>crypto.randomUUID(),now:Date.now,xpConfig:(before,at)=>playerXpConfig(at,before.potions,before),apply:next=>{const ciPublication=nativeCIBeginApply(),history=instantPublishedHistory(next);validateCompanionProfile(next.profile,history);for(const key of Object.keys(profile))if(!Object.prototype.hasOwnProperty.call(next.profile,key))delete profile[key];Object.assign(profile,next.profile);/* A proved fresh RUN publishes the exact committed object, not the old RUN's field order. */if(run&&next.run&&!next.freshReplacement){for(const key of Object.keys(run))if(!Object.prototype.hasOwnProperty.call(next.run,key))delete run[key];Object.assign(run,next.run);}else run=next.run;CS.bindRankRewards(profile,run);lastProfileWriteRaw=next.raw[PROFILE];lastRunWriteRaw=next.raw[SAVE];nativeSettingsWitness=next.raw[SETTINGS];establishOwnedBankWitness(next.raw[PROFILE],next.raw[SAVE],profile);companionCanonicalSignature=companionSignature(profile);economyCanonicalSignature=economySignature(profile.economy);interestCanonicalSignature=interestSignature(profile,false,history);advanceNativePair(next,history);rememberSaveReadWitness();if(next.summary){if(next.sourceId?.startsWith('native-button:'))nativePendingPresentations.set(next.sourceId,next.summary);else queueLevelUp(next.summary,true);}for(const summary of next.summaries)queueLevelUp(summary,true);nativeSpeechActions?.confirmedPublication(next);nativeGameSpeedPublished(next);try{yanmaCompanionUI?.onNativePublication?.();}catch(_){}nativeCIFinishApply(ciPublication,next);},onPause:pauseNativeFeature});/*R3:I:A1933_DONE*/;__boR4App("A1933_DONE");/*R3:E:A1933_DONE*/
// Native facts are produced only at the private, already-confirmed callbacks.
// Reads/renders/status never offer, retry, seed or backfill an utterance.
 function nativeSpeechContext(){return JSON.stringify([featureContext(),nativeRewardEpoch(),page,tab]);}
 // Only a confirmed native DOM receipt is relayed. Nothing here participates in
 // preparing, proving, saving, retrying or rolling back its existing transaction.
function relayNativeEmeraldReceipt(receipt,text,token){
 if(!receipt)return receipt;
 return {...receipt,confirmed(){receipt.confirmed?.();try{queueMicrotask(()=>{try{if(receipt.current())publishCompanionRecap(receipt.node,text,'native:'+token,true);}catch(_){}});}catch(_){}}};
 }
function nativeSpeechEligible(cue){return !emeraldFaucetJob&&!!cue&&cue.context===nativeSpeechContext()&&!document.hidden&&!animating&&!cardProjection&&!conductPaused&&!saveReadBlocked&&storageOK&&!cloudRestoring&&!cloudBusy&&!slotBusy&&!customImageBusy&&!cloudPending&&!nativeFeatureBusy&&!tutorialActive()&&!storyEndingActive()&&!movingPanels?.status().editing&&$('#overlay')?.hidden===true&&writerGuard?.status().writable!==false&&(cue.game==='balatro'?page==='game':page==='home'&&tab===(cue.event.source==='games'?'games':cue.game))&&(typeof attentiveBackgroundEnabled!=='function'||attentiveBackgroundEnabled())&&(typeof attentiveFeatureEnabled!=='function'||attentiveFeatureEnabled('cardGames'));}
function nativeSpeechView(game,s){if(!s)return null;const keys={blackjack:['revision','roundId','phase','player','emerald','winner','lastAction'],baccarat:['revision','round','selected'],'high-low':['revision','phase','current','round','emeraldGuess','remaining','rawXp'],poker:['revision','roundId','phase','hand','held','target','result','receipt'],'strict-poker':['revision','roundId','phase','player','emerald','community','lastAction','receipt','pot','stacks','street','actor','toCall'],slots:['revision','phase','reels','spinsSettled','last'],balatro:['_uiId','phase','round','hands','discards','score','target','lastResult','stats']}[game];if(!keys)return null;const out={};for(const k of keys)if(Object.hasOwn(s,k))out[k]=s[k];return out;}
function nativeSpeechPublic(game,p){let state;switch(game){case 'blackjack':state=p.emeraldBlackjack&&window.BOEmeraldBlackjack.publicState(p.emeraldBlackjack);break;case 'baccarat':state=p.emeraldBaccarat&&window.BOEmeraldChillGames.publicBaccarat(p.emeraldBaccarat);break;case 'high-low':state=p.emeraldHighLow&&window.BOEmeraldChillGames.publicHighLow(p.emeraldHighLow);break;case 'poker':state=p.emeraldPoker&&window.BOEmeraldPoker.publicState(p.emeraldPoker);break;case 'strict-poker':state=p.emeraldStrictPoker&&window.BOEmeraldStrictPoker.publicState(p.emeraldStrictPoker);break;case 'slots':state=p.emeraldSlots&&window.BOEmeraldSlots.publicState(p.emeraldSlots,Date.now());break;case 'balatro':state=run;break;default:return null}return nativeSpeechView(game,state);}
function nativeDartSpeechWitness(s){return s?JSON.stringify({leg:s.leg,revision:s.revision,state:s.state,pending:s.pending}):null;}
function nativeSpeechResolve(cue,p){if(!nativeSpeechEligible(cue))return null;let event=cue.event;
 if(cue.game==='darts'){if(nativeDartSpeechWitness(p.emeraldDarts)!==cue.sourceJSON)return null;}
 else if(event.source==='games'){const entry=p.gameOffers?.entries.find(e=>e.offerId===cue.offerId),catalog=entry&&window.BOGameOffers.catalogForEntry(entry);if(!entry||!catalog||catalog.id!==cue.game||entry.claimed!==event.after.milestone||!window.BOGameOffers.rewardTotals(p.gameOffers).receiptIds.includes(cue.receiptId))return null;}
 else{const actual=nativeSpeechPublic(cue.game,p);if(!actual||JSON.stringify(actual)!==cue.publicJSON||cue.game==='balatro'&&cue.sourceFrame!==nativeLatestBalatroSpeechFrame)return null;event={...event,after:actual};}
 const primary=window.BOCardgameDialogue.nativeEventLine(cue.game,event);if(!primary)return null;return {game:cue.game,identity:cue.identity,primary,veryNice:EF.info(p.emeraldFriendship).veryNice};}
function offerNativeSpeech(event,extra={}){try{if(!nativeSpeechActions||!event?.after)return false;const game=event.game,actual=game==='darts'?event.after:nativeSpeechPublic(game,profile);if(!actual||game!=='darts'&&JSON.stringify(actual)!==JSON.stringify(nativeSpeechView(game,event.after)))return false;const cue={game,event:{game,action:event.action,completed:event.completed===true,after:actual},identity:extra.identity||{instance:game,sequence:actual.revision},context:nativeSpeechContext(),contextKey:game,completed:event.completed===true,publicJSON:JSON.stringify(actual),...extra};return nativeSpeechActions.offer(cue);}catch(_){return false}}
function offerNativeExpansionSpeech(event){if(event?.game){const offered=offerNativeSpeech(event);if(event.game==='strict-poker'&&offered)void offered.then(()=>paintBankrollWatcher());return}if(event?.source!=='games'||event.completed!==true||!Array.isArray(event.receiptIds)||!event.receiptIds.length)return;try{const receiptId=event.receiptIds.at(-1),entry=profile.gameOffers?.entries.find(e=>receiptId==='games:'+profile.gameOffers.slot+':'+profile.gameOffers.generation+':'+e.offerId+':m'+e.claimed),catalog=entry&&window.BOGameOffers.catalogForEntry(entry);if(!catalog||!nativeOriginalIds.has(catalog.id))return;nativeSpeechActions?.offer({game:catalog.id,event:{source:'games',completed:true,after:{name:catalog.name,milestone:entry.claimed}},identity:{instance:'offer:'+entry.offerId,sequence:entry.claimed},receiptId,offerId:entry.offerId,context:nativeSpeechContext(),contextKey:catalog.id,completed:true});}catch(_){/* unsupported/changed receipt is not a fresh utterance */}}
function offerNativeBalatroSpeech(frame,action){if(frame!==nativeLatestBalatroSpeechFrame)return;offerNativeSpeech({game:'balatro',action,completed:['cashout','won','lost'].includes(run?.phase),after:nativeSpeechPublic('balatro',profile)},{identity:frame.speechIdentity,sourceFrame:frame});}
nativeSpeechActions=window.BONativeSpeech.create({context:nativeSpeechContext,eligible:nativeSpeechEligible,origin:()=>nativeRewardOrigin(window),transact:(make,intent)=>nativeRewardHost.transact((snapshot,c)=>{if(nativeRewardLockScope===null)throw Error('Native speech requires the existing owned native critical section.');return make(snapshot,c);},intent),resolve:nativeSpeechResolve,receive:(text,token,cue)=>{try{yanmaCompanionUI?.onNativePriority?.();}catch(_){}const selector={blackjack:'#emerald-blackjack-table .blackjack-reaction',baccarat:'.chill-reaction','high-low':'.chill-reaction',poker:'#emerald-poker-table .poker-reaction','strict-poker':'#emerald-strict-poker-table .strict-dialogue',slots:'.slots-companion .slots-dialogue',darts:'.darts-speech'}[cue.game];return relayNativeEmeraldReceipt(selector?window.BONativeSpeech.receive(document.querySelector(selector),text,token):emerald?.admitNativeSpeech(text,token),text,token);},unchangedBefore:before=>localStorage.getItem(window.BONativeFeatureTransaction.JOURNAL_KEY)===null&&[PROFILE,SAVE,SETTINGS].every(k=>localStorage.getItem(k)===before[k]),confirmed:(publication,a)=>nativeRewardLockScope!==null&&publication.sourceId===a.id&&publication.raw?.[PROFILE]===a.profileJSON&&localStorage.getItem(PROFILE)===a.profileJSON&&JSON.stringify(profile)===a.profileJSON&&lastProfileWriteRaw===a.profileJSON&&localStorage.getItem(window.BONativeFeatureTransaction.JOURNAL_KEY)===null,isPaused:()=>nativeRewardHost.status().paused||saveReadBlocked||!storageOK,pause:pauseNativeFeature});
window.BONativePlayerXP.connect({capture:(event,_button,adapter)=>{try{return {...nativeRewardOrigin(adapter.sourceWindow||window),signal:adapter.signal||null};}catch(_){return null;}},award:awardNativeGameSpeedButton,assertIntent:assertNativeRewardIntent,unavailable:nativeRewardUnavailable,finished:finishNativeButtonPublication});
window.BONativeRewardsBridge=Object.freeze({version:1,available:source=>{try{const origin=nativeRewardOrigin(source);window.BONativePlayerXP.observeDocument(origin.sourceDocument);return true}catch(_){return false}},handle:(source,event,command,adapter={})=>window.BONativePlayerXP.handle(event,command,{owner:'original-game:'+nativeOriginalId(source)+':'+adapter.owner,sourceWindow:source,signal:adapter.signal,onUnavailable:'continue'})});
dartsActions=window.BODartsNative.createHost({
 get:()=>{const m=slotStore.read();return {profile,run,owner:writerGuard,slot:{id:m.active,generation:m.slots[m.active-1].generation},level:playerLevel(),emeraldLevel:profile.emerald?window.BOEmeraldProgress.progress(profile.emerald,playerLevel()).level:0,eligible:page==='home'&&tab==='darts'&&!document.hidden&&!animating&&!customImageBusy&&!cloudPending&&!passivePolling&&!movingPanels?.status().editing&&$('#overlay').hidden&&attentiveFeatureEnabled('cardGames')};},
 assertWritable:()=>{assertEconomyWritable();slotIdle();if(page!=='home'||tab!=='darts'||document.hidden||animating||customImageBusy||cloudPending||passivePolling||movingPanels?.status().editing||!$('#overlay').hidden||!attentiveFeatureEnabled('cardGames'))throw Error('Finish the current save or dialog before throwing.');writerGuard?.assert();slotStore.assertCurrent();return true},
 captureIntent:()=>nativeRewardOrigin(window),
 commitPair:(request,intent)=>{if(request.action==='throw'){pendingDartsSpeech=null;const before=profile.emeraldDarts;return nativeRewardHost.dart(request,intent).then(accepted=>{if(accepted?.committed){const after=accepted.profile.emeraldDarts,actor=before.state.turn,visit=after.pending.length===0&&after.state.revision===before.state.revision+1?after.state.lastVisit:null;pendingDartsSpeech={game:'darts',action:'throw',completed:!!after.state.winner,after:{actor,hit:request.dart,remaining:window.BODartsNative.remaining(after,actor),visit:visit?{result:visit.result,score:visit.start-after.state.remaining[actor]}:null,fresh180:window.BODartsNative.isFresh180(before,after)},sourceJSON:nativeDartSpeechWitness(after),identity:{instance:'darts:'+after.leg,sequence:after.revision}};}return accepted;});}return nativeRewardHost.transact(({profile:next},c)=>{const state=next.emeraldDarts;if(request.expectedRevision!==(state?.revision??null))throw Error('Darts: stale leg or schedule');if(request.action==='adopt'){next.emeraldDarts=window.BODartsNative.adopt(state,request.expectedRevision,c);return {profile:next};}if(request.action==='rebind'){next.emeraldDarts=window.BODartsNative.rebind(state,request.expectedRevision,c);return {profile:next};}if(request.action!=='new')throw Error('Darts: unknown action');if(state&&!state.state.winner&&request.confirmed!==true)throw Error('Darts: finish or explicitly confirm replacing this leg');next.emeraldDarts=window.BODartsNative.create(state?state.leg+1:1,state?state.revision+1:0,c);return {profile:next};},intent);},
 stamp:()=>{const m=slotStore.read();return JSON.stringify([m.active,m.slots[m.active-1].generation,cloudSerial,economyResetSignature,page,tab])},
 read:key=>localStorage.getItem(key==='profile'?PROFILE:SAVE),validateProfile:validateCompanionProfile,
 write:next=>{blackjackWriteInFlight=true;try{return store(PROFILE,next)}finally{blackjackWriteInFlight=false}},
 apply:next=>{validateCompanionProfile(next);Object.assign(profile,next);return true},
 pause:message=>{saveReadBlocked=true;storageOK=false;closeModal();toast(message)},changed:event=>{if(event.action==='throw'){window.BOAudio?.gameEffect?.('darts','throw');if(event.completed)window.BOAudio?.gameEffect?.('darts','result')}render();const speech=pendingDartsSpeech;pendingDartsSpeech=null;if(event.action==='throw'&&speech)offerNativeSpeech(speech,{identity:speech.identity,sourceJSON:speech.sourceJSON});}
});

/* The Ocean dive: every rule lives in krillion-ocean.js and this is the only
   door that writes its record or pays its XP. One guarded write, one rollback,
   and the XP receipt is dated so the same dive can never be paid twice. */
function diveLocale(){const raw=window.BOApp&&window.BOApp.language&&window.BOApp.language.current?window.BOApp.language.current():'en-US';return raw==='es'||raw==='fr'?raw:'en'}
function diveWrite(result){
  const KO=window.BOKrillionOcean;
  if(!KO||!result||result.ok!==true||!result.patch)return result;
  const next=KO.normalize(result.patch);
  if(!KO.validate(next))throw new Error('The dive record is not valid.');
  const before=profile.krillionDive;
  const beforeProgress=profile.progression?JSON.stringify(profile.progression):null;
  profile.krillionDive=next;
  let award=null;
  try{
    /* The dive pays exactly what its feed promised: one receipt per prompt,
       plus the depth bonus on the closing one, so no level or potion factor
       can inflate the figure the player was shown. */
    const gain=Math.floor((result.xp||0)+(result.finished?(result.bonus||0):0));
    if(gain>0){
      if(!PG)throw new Error('Player XP module is unavailable.');
      const cfg=Object.assign({},playerXpConfig(coreActionNow(),profile.potions),{sourceKind:'krillion-dive',xpSource:'krillion-dive',extraRewardMultiplier:1});
      const paid=PG.addAwardedXp(profile.progression,gain,'krillion-dive:'+next.date+':'+String(result.promptId||'slot'),cfg);
      if(paid&&!paid.duplicate)award=paid;
    }
    if(!persist())throw new Error('The dive could not be confirmed.');
  }catch(error){
    if(before===undefined)delete profile.krillionDive;else profile.krillionDive=before;
    if(beforeProgress!==null&&PG)profile.progression=PG.normalize(JSON.parse(beforeProgress),playerXpConfig(coreActionNow(),profile.potions));
    persist();
    throw error;
  }
  if(award)queueLevelUp(award);
  return result;
}
window.BOApp={krillionDive:{status:()=>{const KO=window.BOKrillionOcean;return KO?KO.status(profile.krillionDive,new Date(),{locale:diveLocale()}):null},ledger:()=>{const KO=window.BOKrillionOcean;if(!KO)return{answered:{}};return KO.status(profile.krillionDive,new Date(),{locale:diveLocale()}).fresh?{answered:{}}:KO.normalize(profile.krillionDive)},answer:(id,text)=>{const KO=window.BOKrillionOcean;if(!KO)throw new Error('The Ocean dive is not loaded.');return diveWrite(KO.answer(profile.krillionDive,id,text,new Date(),{locale:diveLocale()}))},timeout:(id)=>{const KO=window.BOKrillionOcean;if(!KO)throw new Error('The Ocean dive is not loaded.');return diveWrite(KO.fail(profile.krillionDive,id,new Date()))},unlimited:(id,text)=>{const KO=window.BOKrillionOcean;if(!KO)throw new Error('The Ocean dive is not loaded.');return KO.answer(profile.krillionDive,id,text,new Date(),{locale:diveLocale(),unlimited:true})},buy:(skin)=>{const KO=window.BOKrillionOcean;if(!KO)throw new Error('The Ocean dive is not loaded.');return diveWrite(KO.buy(profile.krillionDive,skin))},equip:(skin)=>{const KO=window.BOKrillionOcean;if(!KO)throw new Error('The Ocean dive is not loaded.');return diveWrite(KO.equip(profile.krillionDive,skin))}},darts:{status:()=>dartsActions.status()},expansion:{status:()=>expansionHost?.status()},poker:{status:()=>pokerActions?.status()},chillGames:{status:()=>chillActions.status()},language:{current:()=>i18n?.getLocale()||'en-US',coverage:()=>i18n?.coverage()},blackjack:{status:()=>blackjackActions.status()},progressTransfer:{status:()=>({phase:progressTransferContext?.phase||'closed',reading:progressTransferContext?.phase==='reading',committing:progressTransferContext?.phase==='committing',slot:progressTransferContext?.slot||null})},emerald:emeraldActions,passiveMoney:{status:()=>passiveMoneyController?.status(),start:startPassiveMoney},saveSlots:{status:()=>slotStore.read()},cloud:{open:cloudOpen,forgot:cloudForgot,requestPasswordReset:cloudRequestReset,verifyRecovery:cloudVerifyRecovery,updatePassword:cloudUpdatePassword,cancelRecovery:cloudCancelRecovery,signup:(email,password)=>cloudCredentials('signup',email,password),login:(email,password)=>cloudCredentials('login',email,password),logout:cloudLogout,upload:()=>cloudUpload(),download:cloudDownload,restoreBackup:cloudBackup,confirm:cloudConfirm,cancel:()=>{cloudPending=null;$('#cloud-confirm')?.replaceChildren();},status:cloudStatus,capture:cloudCapture,_test:{setReload:fn=>{cloudReload=fn}}},dailyStreak,dailyTasks,surveys,movingPanels,saveStatus:()=>writerGuard?.status(),interestStatus:()=>interest?.status(),getRun:()=>run,sadHandsForRun:r=>sadHandsForRun(r),getProfile:()=>profile,getProgress:()=>profile.progression,getPotions:()=>profile.potions,getWorld:()=>profile.world,setWorld:value=>{const v=value||{};if(Object.keys(v).some(k=>k!=='version'&&k!=='area'&&k!=='region')||(v.version!==undefined&&v.version!==1))throw new Error('Invalid world record.');const next={version:1,area:v.area===undefined?null:v.area,region:v.region===undefined?'reef':v.region};const seen=E.readWorld({world:next});if(seen.area!==next.area||seen.region!==next.region)throw new Error('Invalid world record.');const before=profile.world;if(before&&before.version===1&&before.area===next.area&&before.region===next.region)return false;profile.world=next;if(!persist()){profile.world=before;throw new Error('The world change could not be confirmed.')}return true},playerXpConfig,faucetConfig,potionInfo,openPotions,openFaucet,mergePotions,potions,isAnimating:()=>animating,render,decorateMoney,act,stockMarket:market,setRun:setAppRun,showHome:()=>{cancelMotion();page='home';render()},_test:{interestHeartbeat:()=>interest?.heartbeat(),interestStatus:()=>interest?.status(),setPotions:value=>{if(!PT)throw new Error('Potions model missing.');cancelMotion();profile.potions=PT.normalize(value);potionLedgerError=profile.potions.blockedReason||'';if(run)run.potions=PT.normalize(profile.potions);syncPotionClock();persist();render()},potionHeartbeat,setProgression:value=>{cancelMotion();profile.progression=PG.normalize(value,playerXpConfig());if(run?._uiId)profile.progression.cursors[run._uiId]=run.progressSeq||0;interest?.resetAnchor();persist();render()},configureRules:value=>{if(value.gateMode!==undefined)LEVEL_RULES.gateMode=value.gateMode;if(value.playerXpConfig){LEVEL_RULES.playerXpConfig={...value.playerXpConfig};const from=playerLevel();profile.progression=PG.normalize(profile.progression,playerXpConfig());queueLevelUp({fromLevel:from,toLevel:playerLevel()})}if(value.claimRequirements)LEVEL_RULES.claimRequirements={...value.claimRequirements};if(value.coinUnlocks)LEVEL_RULES.coinUnlocks=value.coinUnlocks;persist();render()}}};
function pauseForConduct(){suspendDisplayViews();tutorialView?.destroy();tutorialView=null;nativeStoryView?.destroy();nativeStoryView=null;clearInterval(nativeStoryTimer);expansionHost?.destroy();pokerActions?.destroy();document.querySelector('#emerald-dialog-slot')?.remove();clearInterval(passiveTimer);clearInterval(marketTimer);clearInterval(potionTimer);clearTimeout(longTimer);clearTimeout(toastTimer);cancelMotion();interest?.destroy();passiveMoneyController?.destroy();emerald?.destroy();surveys?.destroy();dailyTasks?.destroy();dailyStreak?.destroy();potions?.destroy?.();cloudClient?.cancel();}
function assertEmeraldConversation(){assertEconomyWritable();slotIdle();if(playerLevel()<5||page!=='game'||!run||animating||document.hidden||cloudPending||customImageBusy||movingPanels?.status().editing||!$('#overlay').hidden)throw Error('Return to the visible poker table and finish other actions before talking to Emerald.');}
function setEmeraldTips(value){try{assertEmeraldConversation();if(!EC.validTips(value))throw Error('Invalid tip selection.');const context=JSON.stringify([runSlotStamp(),cloudSerial]),before=localStorage.getItem(SETTINGS),base=before===null?{...prefs}:JSON.parse(before);if(!base||typeof base!=='object'||Array.isArray(base))throw Error('Stored settings need attention.');const next={...base,emeraldTips:{...value}},raw=JSON.stringify(next);assertEmeraldConversation();if(context!==JSON.stringify([runSlotStamp(),cloudSerial])||localStorage.getItem(SETTINGS)!==before)throw Error('Your save or settings changed. No tip selection was applied.');if(!store(SETTINGS,next)||localStorage.getItem(SETTINGS)!==raw)throw Error('The tip setting could not be confirmed. It was not applied in this tab; reload to check stored settings.');assertEmeraldConversation();if(context!==JSON.stringify([runSlotStamp(),cloudSerial])||localStorage.getItem(SETTINGS)!==raw)throw Error('Settings changed during save confirmation.');prefs={...prefs,emeraldTips:{...value}};return {ok:true}}catch(error){return {ok:false,reason:error.message}}}
function emeraldCanWrite(){try{assertEconomyWritable();return true}catch(_){return false}}
function emeraldIdentity(){try{slotStore.assertCurrent();const meta=slotStore.read(),slot=meta.slots[meta.active-1];return JSON.stringify([meta.active,slot.generation,economyResetSignature])}catch(_){return null}}
// One requested, foreground-only actor job. No whole profile/XP/level is frozen during its wait.
/*R3:I:A1970_ENTER*/;__boR4App("A1970_ENTER");/*R3:E:A1970_ENTER*/const fskRequestIntents=new WeakMap(),fskNow=performance.now.bind(performance),fskEventType=Object.getOwnPropertyDescriptor(Event.prototype,'type').get,fskMouseBrand=Object.getOwnPropertyDescriptor(MouseEvent.prototype,'clientX').get,fskEventPath=Event.prototype.composedPath;/*R3:I:A1970_DONE*/;__boR4App("A1970_DONE");/*R3:E:A1970_DONE*/
let emeraldFaucetJob=null,fskPresentationSequence=0;
function faucetSkillBusy(){return !!emeraldFaucetJob&&['solve','return','committing'].includes(emeraldFaucetJob.phase)}
function cancelFaucetSkill(){const j=emeraldFaucetJob;if(!j)return;emeraldFaucetJob=null;j.abort?.abort();j.cancel?.();document.body.classList.remove('fsk-working');}
function captureFaucetSkillIntent(event,button){try{fskMouseBrand.call(event);if(event.isTrusted!==true||fskEventType.call(event)!=='click'||!fskEventPath.call(event).includes(button)||!button?.isConnected||button.ownerDocument!==document||button.tagName!=='BUTTON'||button.disabled||!['emerald-claim','fsk-confirm'].includes(button.dataset.levelAction)||document.hidden||faucetSkillBusy())return null;const token=Object.freeze({});fskRequestIntents.set(token,{intent:nativeRewardOrigin(),kind:button.dataset.levelAction,at:fskNow()});return token;}catch(_){return null}}
function emeraldFaucetAssist(){try{slotIdleOnPaint();const level=playerLevel(),pet=ER.progress(profile,level),f=PG.faucetInfo(profile.progression,Date.now(),faucetConfig()),workshop=(run?ER.workshopInfo(run,Date.now()):null);return {petLevel:pet.level,eligible:pet.unlocked&&pet.level>=5&&f.unlocked===true&&f.level>=7&&f.claimable===true&&!faucetSkillBusy()&&!workshop?.busy&&!(page==='home'&&tab==='faucet')&&!document.hidden&&!animating&&!slotBusy&&!customImageBusy&&!cloudPending&&!passivePolling&&!movingPanels?.status().editing,stamp:JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature])}}catch(_){return {eligible:false,stamp:''}}}
function assertFaucetSkillJob(j){if(emeraldFaucetJob!==j||j.abort.signal.aborted)throw Error('Faucet Skill request expired.');assertNativeRewardIntent(j.intent);if(cloudRestoring||cloudBusy||saveReadBlocked||!storageOK||!conductAllowed()||(run?ER.workshopInfo(run,Date.now()):null)?.busy)throw Error('The original Emerald actor is unavailable.');}
function startFaucetSkill(request,confirmation,hooks){const source=fskRequestIntents.get(request),confirm=fskRequestIntents.get(confirmation);if(!source||source.kind!=='emerald-claim'||fskNow()-source.at>120000||typeof hooks?.solve!=='function'||typeof hooks?.complete!=='function')return false;try{assertNativeRewardIntent(source.intent);const skill=PG.faucetSkillInfo(profile.faucetSkill);if(skill.level<5){if(!confirm||confirm.kind!=='fsk-confirm'||confirm.intent.owner!==source.intent.owner||confirm.intent.epoch!==source.intent.epoch)return false;assertNativeRewardIntent(confirm.intent);}if(!emeraldFaucetAssist().eligible)return false;fskRequestIntents.delete(request);if(confirmation)fskRequestIntents.delete(confirmation);const abort=new AbortController(),at=fskNow();emeraldFaucetJob={id:crypto.randomUUID(),presentation:++fskPresentationSequence,intent:{...source.intent,signal:abort.signal},abort,phase:'solve',started:at,last:at,solveMs:skill.solveMs,returnMs:skill.returnMs,revision:skill.revision,ordinal:profile.progression.faucet.totalClaims+1,solve:hooks.solve,complete:hooks.complete,cancel:hooks.cancel,proof:null};return true;}catch(_){return false}}
function faucetSkillJobView(){const j=emeraldFaucetJob;if(!j)return null;const elapsed=j.phase==='solve'?Math.max(0,fskNow()-j.started):j.solveMs+Math.max(0,fskNow()-j.returnStarted);return {presentation:j.presentation,active:faucetSkillBusy(),phase:j.phase,elapsedMs:Math.min(j.solveMs+j.returnMs,elapsed),solveMs:j.solveMs,returnMs:j.returnMs,...(j.phase==='done'?{rewardCoins:j.result.rewardCoins,awardedXp:j.result.awardedXp,remaining:j.skill.remaining}:{})};}
function tickFaucetSkill(){const j=emeraldFaucetJob;if(!j)return;try{assertFaucetSkillJob(j);const at=fskNow();if(j.phase==='done'){if(at-j.finished>10000)cancelFaucetSkill();return;}if(at-j.last>2500)throw Error('Foreground observation was interrupted.');j.last=at;if(j.phase==='committing')return;const elapsed=at-j.started;if(elapsed>=j.solveMs&&j.phase==='solve'){j.proof=j.solve();if(typeof j.proof!=='function')throw Error('No original native challenge proof.');assertFaucetSkillJob(j);j.returnStarted=fskNow();j.phase='return';}if(j.phase==='return'&&at-j.returnStarted>=j.returnMs){j.phase='committing';void commitFaucetSkill(j);}}catch(_){cancelFaucetSkill();}}
async function commitFaucetSkill(j){try{assertFaucetSkillJob(j);const accepted=await nativeRewardHost.transact((snapshot,c)=>{assertFaucetSkillJob(j);const p=snapshot.profile,skill=PG.faucetSkillInfo(p.faucetSkill),pet=ER.progress(p,p.progression.level),config=faucetConfig(c.at,snapshot.run,p),f=PG.faucetInfo(p.progression,c.at,config);if(skill.revision!==j.revision||p.progression.faucet.totalClaims+1!==j.ordinal||!pet.unlocked||pet.level<5||!f.unlocked||f.level<10||f.claimable!==true||!Number.isFinite(j.returnStarted)||fskNow()-j.returnStarted<j.returnMs)throw Error('The native Faucet or Skill receipt changed.');const proof=j.proof(p.progression.level);if(proof?.passedCaptcha!==true||p.progression.level<56&&proof.passedQuiz!==true)throw Error('The actual native challenge was not completed.');const result=PG.claimFaucet(p.progression,c.at,{...config,...proof,world:window.BO.readWorld(p)});if(!result.ok)throw Error(result.reason||'Native claim is unavailable.');if(p.progression.faucet.totalClaims!==j.ordinal)throw Error('Native claim ordinal mismatch.');const grant=PG.grantFaucetSkill(p.faucetSkill,{jobId:j.id,claimOrdinal:p.progression.faucet.totalClaims,expectedOrdinal:j.ordinal,expectedRevision:j.revision});p.faucetSkill=grant.state;return {accepted:true,profile:p,run:snapshot.run,id:'fsk:'+j.id,result,skill:grant.view};},j.intent);if(accepted.committed!==true||accepted.result?.ok!==true)throw Error('No confirmed paired Faucet receipt.');assertFaucetSkillJob(j);j.result=accepted.result;j.skill=accepted.skill;j.phase='done';j.finished=fskNow();j.complete(accepted.result,accepted.skill);}catch(error){cancelFaucetSkill();if(error.reloadRequired||error.attempted||nativeRewardHost.status().paused)pauseNativeFeature(error);else toast(error.message);}}

const nativeFaucetAuthorityTickets=new WeakMap(),originalAuthorityStartFaucetSkill=startFaucetSkill,originalAuthorityCommitFaucetSkill=commitFaucetSkill,originalAuthorityCancelFaucetSkill=cancelFaucetSkill;
startFaucetSkill=function(request,confirmation,hooks,ticket){try{faucetAuthority.assertTicket(ticket,'native-faucet');const safeHooks={...hooks,solve(){faucetAuthority.assertTicket(ticket,'native-faucet');return hooks.solve();},complete(...args){try{hooks.complete(...args);faucetAuthority.completePublication(ticket);}catch(error){faucetAuthority.publicationFailed(error);throw error;}}};const ok=originalAuthorityStartFaucetSkill(request,confirmation,safeHooks);if(ok)nativeFaucetAuthorityTickets.set(emeraldFaucetJob,ticket);return ok;}catch(_){return false;}};
commitFaucetSkill=function(job){const ticket=nativeFaucetAuthorityTickets.get(job);if(!ticket){pauseNativeFeature(Error('A native claim has no confirmed authority reservation.'));return Promise.resolve(false);}return faucetAuthority.settleNative(ticket,()=>originalAuthorityCommitFaucetSkill(job)).catch(error=>{if(nativeRewardHost.status().paused||error.attempted)pauseNativeFeature(error);return false;});};
cancelFaucetSkill=function(){const job=emeraldFaucetJob,ticket=job&&nativeFaucetAuthorityTickets.get(job),beforeProducer=job&&['solve','return'].includes(job.phase);const result=originalAuthorityCancelFaucetSkill();if(ticket&&beforeProducer)void faucetAuthority.cancelBeforeProducer(ticket).catch(error=>{if(error.attempted||nativeRewardHost.status().paused)pauseNativeFeature(error);});return result;};

document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelFaucetSkill();});window.addEventListener('pagehide',cancelFaucetSkill);
function publicCardGame(){if(page!=='home'||!['blackjack','baccarat','high-low','poker'].includes(tab))return null;if(cardProjection?.game===tab)return cardProjection.state;return (tab==='blackjack'?blackjackActions:tab==='poker'?pokerActions:chillActions)?.status().state||null}
function protectedFrenzyView(){
 const level=playerLevel(),protectedView=!viewProtectionActive()||storyEndingActive()||cloudBusy||slotBusy||run?.abandoned===true||movingPanels?.status().editing||!$('#overlay').hidden;
 if(protectedView)return null;
  const motion=emeraldMotion();
  return {level,page,run:!!run,protected:false,survey:surveyViewActive(),suspended:animating&&!cardProjection,scoringAnimation:page==='game'&&animating&&!cardProjection,motion,motionEnabled:motion,frenzy:tableFrenzy()};
}
function emeraldPublicState(){const cardGame=publicCardGame(),now=Date.now(),level=playerLevel(),p=PG.progress(profile.progression,playerXpConfig(now)),pet=emeraldActions.status(),passive=PX?.status(profile,now,playerXpConfig(now)),faucet=PG.faucetInfo(profile.progression,now,faucetConfig(now)),protectedView=storyEndingActive()||conductPaused||cloudRestoring||cloudBusy||saveReadBlocked||slotBusy||document.hidden||run?.abandoned===true||movingPanels?.status().editing||!$('#overlay').hidden,canWrite=emeraldCanWrite();return {faucetSkill:PG.faucetSkillInfo(profile.faucetSkill),faucetJob:faucetSkillJobView(),declaredEmeraldWins:declaredEmeraldWins(),identity:emeraldIdentity(),quietStory:NS?.bound(profile,tutorialContext())?{id:profile.nativeQuietStory.id,seq:profile.nativeQuietStory.seq,enabled:profile.nativeQuietStory.enabled,quiet:profile.nativeQuietStory.quiet}:null,level,page,run,selected:nativeIds(),survey:surveyViewActive(),protected:protectedView,suspended:protectedView||animating&&!cardProjection,scoringAnimation:page==='game'&&animating&&!cardProjection&&!protectedView,motion:emeraldMotion(),motionEnabled:emeraldMotion(),backgroundEnabled:(typeof attentiveBackgroundEnabled!=='function'||attentiveBackgroundEnabled()),gamesEnabled:(typeof attentiveFeatureEnabled!=='function'||attentiveFeatureEnabled('cardGames')),cardGame,gameMessage:cardGame?.dealing?window.BOEmeraldChillUI.label('dealing'):cardGame?.message,gameJustCompleted:!!lastCardCompletion&&lastCardCompletion.game===tab&&lastCardCompletion.revision===cardGame?.revision&&lastCardCompletion.roundId===(cardGame?.roundId||cardGame?.round?.id),language:window.BOI18n?.getLocale?.()||'en-US',section:page==='home'?tab:null,surveyCompletion:level>=49&&page==='home'&&tab==='surveys'?surveys?.completionContext?.()||null:null,blackjack:page==='home'&&tab==='blackjack',placement:Object.prototype.hasOwnProperty.call(prefs,'emeraldPlacement')?prefs.emeraldPlacement:null,following:prefs.emeraldFollowing===true&&pet.progress.level>=5,friendship:cardFriendshipSnapshot||EF.info(profile.emeraldFriendship),tips:prefs.emeraldTips||{first:true,second:true},passiveReady:level<20&&passive?.unlocked===true&&!passive.active&&!passive.coolingDown&&canWrite&&!protectedView,faucetLevel:faucet.level||profile.progression.faucet.level,pet:pet.progress,capabilities:pet.capabilities,workshop:pet.workshop,frenzy:tableFrenzy(now),faucetReady:faucet.claimable===true&&canWrite&&!protectedView,xp:{capped:p.capped,remaining:p.remainingXp,required:p.required}}}
function sendEmeraldChat(text){try{assertEmeraldConversation();if(typeof text!=='string'||!text.trim()||text.length>240)return {ok:false,reason:'Use a Balatro question of 1–240 characters.'};if(EC.hasProfanity(text)){let restriction;try{restriction=EC.ban(localStorage,Date.now(),assertEmeraldConversation)}catch(error){showConductRestriction(null,error.message);pauseForConduct();return {ok:false,banned:true,reason:error.message}}showConductRestriction(restriction);pauseForConduct();return {ok:false,banned:true,reason:'Three-month local game ban. Your progress is kept.'}}return window.BOEmeraldChat?.reply(E,emeraldPublicState(),text)||{ok:false,reason:'Local chat is unavailable. Keep all website files together.'}}catch(error){return {ok:false,reason:error.message}}}
conductReady=true;
function companionEmeraldPresent(){
 const root=document.getElementById('app');if(!root||document.hidden)return false;
 const painted=node=>{if(!node||node.isConnected!==true||!root.contains(node)||!node.getClientRects().length||node.closest('[hidden]'))return false;for(let at=node;at;at=at.parentElement){const style=window.getComputedStyle(at);if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||Number(style.opacity)===0)return false;}return true;};
 if(emerald?.status?.().visible===true&&painted(root.querySelector('#emerald-companion .emerald-framed-portrait')))return true;
 if(page!=='home')return false;const nativeTables={blackjack:['#emerald-blackjack-table .blackjack-playing-portrait .emerald-framed-portrait','#emerald-blackjack-table .blackjack-reaction'],baccarat:['#emerald-baccarat-table .chill-playing-portrait .emerald-framed-portrait','#emerald-baccarat-table .chill-reaction'],'high-low':['#emerald-high-low-table .chill-playing-portrait .emerald-framed-portrait','#emerald-high-low-table .chill-reaction'],poker:['#emerald-poker-table .poker-playing-portrait .emerald-framed-portrait','#emerald-poker-table .poker-reaction'],darts:['#darts-table .darts-portrait .emerald-framed-portrait','#darts-table .darts-speech']},native=Object.prototype.hasOwnProperty.call(nativeTables,tab)?nativeTables[tab]:null;
 return !!native&&native.every(selector=>painted(root.querySelector(selector)));
}
// Lv6 help uses rendered public facts only. No run/card/shop objects, bank
// handles, RNG or unrevealed data cross into the companion rule renderer.
function yanmaHelpVisible(el){
 if(!el?.isConnected||el.closest('[hidden],[inert],[aria-hidden="true"]')||!el.getClientRects().length)return false;
 if(typeof el.checkVisibility==='function')return el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
 // Older engines can still prove that these particular rendered nodes are visible.
 for(let node=el;node;node=node.parentElement){const css=window.getComputedStyle(node);if(css.visibility!=='visible'||Number(css.opacity)===0)return false;}
 return true;
}
function yanmaHelpPhase(){
 if(!viewProtectionActive()||!viewAllowed('yanma')||page!=='game'||!run||run.abandoned||animating||cardProjection||tutorialActive()||storyEndingActive()||surveyViewActive()||cloudBusy||slotBusy||movingPanels?.status().editing||!$('#overlay').hidden)return null;
 const phase=run.phase;if(!['play','shop','select','cashout','pack'].includes(phase))return null;
 return yanmaHelpVisible($('#app [data-move-panel="phase-'+phase+'"]'))?phase:null;
}
function yanmaBalatroHelp(){
 const phase=yanmaHelpPhase();if(!phase)return null;
 const table=$('#app [data-move-panel="phase-'+phase+'"]'),visibleText=(el)=>yanmaHelpVisible(el)?el.textContent.trim():null;
 if(phase==='play'){
  const cards=[...table.querySelectorAll('.hand-row [aria-pressed="true"]')],faceDown=cards.some(card=>card.matches('.card-back'));
  let preview=null;
  if(!faceDown&&cards.length&&cards.every(yanmaHelpVisible)){
   const name=visibleText(table.querySelector('[data-hand-preview-name]')),chips=visibleText(table.querySelector('.chips-pill')),mult=visibleText(table.querySelector('.mult-pill'));
   if(name&&chips&&mult)preview=Object.freeze({name,chips,mult});
  }
  return Object.freeze({phase,faceDown,preview,remaining:viewAllowed('roundScore')?fmt(Math.max(0,run.target-run.score)):null,hands:viewAllowed('hands')?run.hands:null,discards:viewAllowed('discards')?run.discards:null});
 }
 if(phase==='shop'){
  for(const card of table.querySelectorAll('.shop-item:not(.sold)')){
   const offer=visibleText(card.querySelector('h3,.joker-name')),price=visibleText(card.querySelector('[data-action="buy"]'));
   if(offer&&price)return Object.freeze({phase,offer:offer+' ('+price+')'});
  }
  return Object.freeze({phase,offer:null});
 }
 return Object.freeze({phase});
}
 function emeraldSpeechEstimates(){
 if(!viewAllowed('yanma'))return false;
  const model=window.BOYanmaAnorith,y=model?.read(profile);return y?.form==='yanma'&&window.BOYanmaAnorithUI.identity(y,'yanma',committedPetTier()).rate===3;
}
// Read-only speech context only. No raw-bank/claim/fiction authority is changed.
function companionVisibleSpeechFacts(p,r,selection,view,viewTab,settings,overlayTitle,publicGame){return [String(view),String(viewTab),p.progression.level,p.progression.rank??null,p.yanmaAnorith?.form??null,settings.handSortMode,settings.level10Deal,settings.language??settings.locale??null,overlayTitle,publicGame??null,r?{id:r._uiId??null,phase:r.phase,ante:r.ante,blindIndex:r.blindIndex,blind:r.blind??null,round:r.round??null,score:r.score,hands:r.hands,discards:r.discards,money:r.money,hand:r.hand,selected:Array.from(selection,String),jokers:r.jokers,consumables:r.consumables??null,shop:r.phase==='shop'?r.shop:null,pack:r.phase==='pack'?r.pack:null}:null];}
try{const companionObjects=new WeakMap();let companionObjectSequence=0;const companionTag=x=>{if(!x||typeof x!=='object')return null;if(!companionObjects.has(x))companionObjects.set(x,++companionObjectSequence);return companionObjects.get(x)},companionContext=()=>{if(document.hidden)return null;const meta=slotStore.read(),slot={id:meta.active,generation:meta.slots[meta.active-1].generation};return{key:JSON.stringify([companionTag(writerGuard),nativeRewardEpoch(),slot.id,slot.generation,String(page),String(tab),companionTag(profile),companionTag(run)]),screen:String(page)+'/'+String(tab)}};const companionSpeechContext=()=>{if(document.hidden)return null;const meta=slotStore.read(),slot={id:meta.active,generation:meta.slots[meta.active-1].generation},overlayTitle=$('#overlay').hidden?null:document.querySelector('#dialog-title')?.textContent||'dialog';return{key:JSON.stringify([companionTag(writerGuard),nativeRewardEpoch(),slot.id,slot.generation,companionVisibleSpeechFacts(profile,run,selected,page,tab,prefs,overlayTitle,publicCardGame())]),screen:String(page)+'/'+String(tab)}};const visibleSource=window.BOFaucetChatAuthority.createViewSource();function currentCompanionView(){const context=companionContext(),y=window.BOYanmaAnorith.read(profile);if(!context||!y||!['home','game'].includes(page)||surveyViewActive()||!$('#overlay').hidden||storyEndingActive()||conductPaused||cloudRestoring||cloudBusy||slotBusy||saveReadBlocked){visibleSource.clear();return null;}const actorVisible=companionEmeraldPresent(),quiet=storyEnrolled()&&profile.nativeQuietStory.quiet;return visibleSource.publish({contextKey:context.key,screen:page==='home'?'Home / '+String(tab):'Table / '+String(run?.phase||''),activeForm:y.form,companionLevel:window.BOYanmaAnorith.meter(y).level,emeraldPresent:actorVisible&&!quiet});}companionAuthorityRead=()=>{const dto=currentCompanionView(),context=companionContext(),y=window.BOYanmaAnorith.read(profile);return context&&dto&&dto.contextKey===context.key&&dto.activeForm===y?.form&&dto.companionLevel===(y?window.BOYanmaAnorith.meter(y).level:null)&&!!emerald&&playerLevel()>=9&&!surveyViewActive()&&$('#overlay').hidden&&!storyEndingActive()&&!conductPaused&&!cloudRestoring&&!cloudBusy&&!slotBusy&&!saveReadBlocked&&!(storyEnrolled()&&profile.nativeQuietStory.quiet)?dto:null;};faucetAuthority=window.BOFaucetChatAuthority.create({host:nativeRewardHost,getIntent:()=>nativeRewardOrigin(),getVisible:currentCompanionView,legacyPrepare:(snapshot,c,proof)=>{const passed=proof(snapshot.profile.progression.level);if(passed?.passedCaptcha!==true||snapshot.profile.progression.level<56&&passed.passedQuiz!==true)throw Error('The actual legacy challenge was not completed.');const result=PG.claimFaucet(snapshot.profile.progression,c.at,{...faucetConfig(c.at,snapshot.run,snapshot.profile),...passed,world:window.BO.readWorld(snapshot.profile)});return{accepted:result.ok===true,profile:snapshot.profile,run:snapshot.run,result};}});yanmaCompanionUI=window.BOYanmaAnorithUI?.mount({
 helpAvailable:()=>!!yanmaHelpPhase(),getBalatroHelp:yanmaBalatroHelp,motion:emeraldMotion,typingAllowed:()=>viewProtectionActive()&&!(animating&&!cardProjection)&&!cloudBusy&&!slotBusy&&!surveyViewActive()&&$('#overlay').hidden,
 displayAllowed:()=>viewAllowed('yanma'),recapAllowed:companionRecapAllowed,bindRecap:accept=>{acceptCompanionRecap=accept},tableRound:()=>page==='game'?$('#app > .game-grid > .sidebar > .round-meta'):null,host:nativeRewardHost,authority:faucetAuthority,getIntent:()=>nativeRewardOrigin(),getProfile:()=>profile,getRankTier:committedPetTier,getEmeraldName:companionIdentityName,verifyReceipt:receipt=>window.BOYanmaAnorithNative.verifyReceipt(receipt),getContext:companionContext,getSpeechContext:companionSpeechContext,getSafety:()=>({pending:(typeof emeraldFaucetJob!=='undefined'&&!!emeraldFaucetJob)||!!profile?.progression?.faucet?.pending,uncertain:nativeRewardHost.status().paused||faucetAuthority.status().uncertain||!nativeButtonPublicationHealthy,nativeBusy:nativePendingPresentations.size>0||!!nativeSpeechActions?.status()?.active}),getVisible:()=>{const context=companionContext();if(!context)return null;const root=document.getElementById('app'),visible=e=>!!e&&e.getClientRects().length>0&&!e.closest('[hidden]'),heading=root&&Array.from(root.querySelectorAll('h1,h2,h3')).find(visible),facts=[];for(const[label,selector]of[[viewText('uiC.companion.visible.score','Score'),'#score'],[viewText('uiC.companion.visible.hands','Hands'),'#hands'],[viewText('uiC.companion.visible.discards','Discards'),'#discards'],[viewText('uiC.companion.visible.runDollars','Run dollars'),'#money']]){const element=root?.querySelector(selector);if(visible(element))facts.push({label,value:element.textContent})}return{contextKey:context.key,screen:heading?.textContent||context.screen,facts}},getAuthorityVisible:currentCompanionView});}catch(error){console.error('Secondary companion UI unavailable',error)}
emerald=window.BOEmeraldUI?.mount({speechEstimateEnabled:emeraldSpeechEstimates,onEmeraldPublication:publishCompanionRecap,onEmeraldGateChange:refreshCompanionRecapDisplay,getSpokenDeliveryContextKey:()=>yanmaCompanionUI?.getContextKey?.()??null,onSpokenDelivery:(element,text,id,deliveryContextKey)=>{if(deliveryContextKey==null||yanmaCompanionUI?.getContextKey?.()!==deliveryContextKey)return;yanmaCompanionUI?.onEmeraldPresented(element,text,id);},state:()=>({...emeraldPublicState(),petRankTier:committedPetTier()}),panelEnabled:()=>viewProtectionActive()&&viewAllowed('emeraldPanel'),automaticEnabled:()=>viewAllowed('automaticTips'),faucetJobPresent:()=>!!emeraldFaucetJob,frenzyViewPresent:()=>page==='game'&&!!run&&(!!run.chargeFrenzy||!!run.dialgaBurst||playerLevel()>=33),frenzyView:protectedFrenzyView,faucetJobState:()=>{if(!viewProtectionActive())return null;const faucetJob=faucetSkillJobView();return faucetJob?{faucetJob,level:playerLevel(),petRankTier:committedPetTier(),pet:ER.progress(profile,playerLevel()),faucetSkill:PG.faucetSkillInfo(profile.faucetSkill)}:null;},openRoadmap:openEmeraldRoadmap,setTips:setEmeraldTips,storyChoice:nativeStoryCompanionChoice,sendChat:sendEmeraldChat,automaticSpeech:()=>storyEnrolled()&&profile.nativeQuietStory.quiet?null:emeraldActions.automaticSpeech(),welcome:()=>storyEnrolled()&&profile.nativeQuietStory.quiet?null:emeraldActions.welcome(),takeEvent:()=>storyEnrolled()&&profile.nativeQuietStory.quiet?null:emeraldActions.takeEvent(),frenzyChanged:()=>{if(!conductPaused){window.BOAudio?.configure(effectiveAudioPrefs());refreshMusicStatus()}}})

||null;

window.addEventListener('resize',syncHudSpace);if(typeof ResizeObserver==='function'){const hudObserver=new ResizeObserver(syncHudSpace);const hud=$('#level-hud');if(hud)hudObserver.observe(hud)}
if(window.BOLevelUI?.authorityVersion===2)window.BOLevelUI.init({displayAllowed:viewAllowed,saveTheme:saveThemeChoice,motionEnabled:motionPreference,getPetRankTier:committedPetTier,rankHere:viewProtectionActive,rankRewardsHere:()=>page==='home'&&tab==='decks',verifyFaucetPublication:verifyFaucetButtonPublication,faucetAdmissionReady:()=>!!faucetAuthority&&nativeButtonPublicationHealthy&&!document.hidden&&['idle','closed'].includes(faucetAuthority.inspect().status),authorityAvailable:()=>!!faucetAuthority&&nativeRewardHost.authorityVersion===2&&window.BOLevelUI?.authorityVersion===2&&typeof navigator.locks?.request==='function',reserveFaucetClaim:path=>faucetAuthority.reserveClaim(path),checkFaucetTicket:(ticket,path)=>faucetAuthority.assertTicket(ticket,path),cancelFaucetClaim:ticket=>faucetAuthority.cancelBeforeProducer(ticket),settleLegacyFaucet:(ticket,proof)=>faucetAuthority.settleLegacy(ticket,proof),completeFaucetPublication:ticket=>faucetAuthority.completePublication(ticket),faucetPublicationFailed:error=>faucetAuthority.publicationFailed(error),onMaximumLevel:()=>queueMicrotask(()=>showMaximumLevel()),openFaucet,emeraldAssist:emeraldFaucetAssist,captureFaucetSkillIntent,startFaucetSkill,tickFaucetSkill,faucetSkillBusy,canNotify:()=>writerGuard?.status().writable!==false&&!cloudRestoring,decorateMoney,motionEnabled:motionPreference,faucetView:()=>viewAllowed('faucet'),faucetCountdown:()=>viewAllowed('faucetCooldown'),faucetPainting:viewProtectionActive,paintProtected:()=>emerald?.updateProtected(),paintFaucetShortcut,assertCurrent:assertEconomyWritableOnPaint,getProgress:()=>cardProgressSnapshot||profile.progression,getProfile:()=>profile,getSettings:()=>prefs,faucetUiOwner:()=>{if(!writerGuard||!slotChosen||playerLevel()<26||document.hidden||!conductAllowed()||cloudRestoring||saveReadBlocked)return null;writerGuard.assert();return JSON.stringify([runSlotStamp(),cloudSerial,economyResetSignature])},playerXpConfig,onCoinUnlock:()=>render(),onFaucetClaim:result=>{queueLevelUp(result,true);syncProgression();render()},format:fmt,formatParameter:fmtParameter,save:saveLevelProgress,notify:toast,openModal:modal,closeModal,faucetConfig,coinCatalog:()=>LEVEL_RULES.coinUnlocks.map(item=>({...item,description:descriptionText(item.description,item)}))});
 if(PG){rebindAchievementHost(false);persist(false,true);}
 if(!(await backfillOwnedRankCoins()))return;
if(attentiveIoEnabled('surveys'))void surveys?.refresh();
void dailyTasks?.retry();
initAttentivePowerBoundary();
initPassiveMoney();updatePassiveMoneyButton();
  if(PX||passiveMoneyController){passiveHeartbeat();passiveMoneyHeartbeat(true);clearInterval(passiveTimer);passiveTimer=setInterval(()=>{passiveMoneyHeartbeat();if(!document.hidden)passiveHeartbeat()},250)}
 document.addEventListener('keydown',event=>{if($('#overlay')?.hidden&&!animating&&!tutorialActive())bankrollUI?.key(event)});
  document.addEventListener('visibilitychange',()=>{if(viewSettingsBinding)viewSettingsBinding.gesture=null;if(document.hidden)dismissLevelArt();if(profile)syncDisplayViews();if(document.hidden)bankrollUI?.suspend();else{void bankrollUI?.resume();void backfillOwnedRankCoins();}});
 window.addEventListener('blur',()=>{if(viewSettingsBinding)viewSettingsBinding.gesture=null;clearBankrollWatcher();bankrollUI?.suspend();});
 window.addEventListener('focus',()=>{void bankrollUI?.resume();paintBankrollWatcher();});
 document.addEventListener('visibilitychange',()=>{syncKartCountdown(document.hidden);syncKartClock(document.hidden);});
 window.addEventListener('pagehide',event=>{viewPageAway=true;syncKartCountdown(true);syncKartClock(true);suspendDisplayViews(event.persisted===true)});
 window.addEventListener('pageshow',()=>{viewPageAway=false;syncKartCountdown();syncKartClock();if(hasGold(run))observeGold();if(viewSettingsBinding)viewSettingsBinding.gesture=null;if(profile)syncDisplayViews();void bankrollUI?.resume();});
 for(const event of ['focus','online'])window.addEventListener(event,()=>syncKartClock());
 for(const event of ['blur','offline'])window.addEventListener(event,()=>syncKartClock(true));
 tableBoot('tutorial');/*R3:I:A1996_WAIT*/;__boR4App("A1996_WAIT");/*R3:E:A1996_WAIT*/await initializeNativeTutorial();/*R3:I:A1996_DONE*/;__boR4App("A1996_DONE");/*R3:E:A1996_DONE*/
tableBoot('story');
/*R3:I:A1997_WAIT*/;__boR4App("A1997_WAIT");/*R3:E:A1997_WAIT*/await initializeNativeStory();/*R3:I:A1997_DONE*/;__boR4App("A1997_DONE");/*R3:E:A1997_DONE*/
 tableBoot('render');
 /*R3:I:A1998_ENTER*/;__boR4App("A1998_ENTER");/*R3:E:A1998_ENTER*/const tableDidRender=render(tableBoot)===true;/*R3:I:A1998_DONE*/;__boR4App("A1998_DONE");/*R3:E:A1998_DONE*/
 refreshSaveOwnership();
 paintAuthorityNotice();
 try{queueOrphanRepair();}catch(_){}
 levelArtThrough=playerLevel();
 xpAudioReady=true;
if(!storyEndingActive())interest?.start();
if(market){marketHeartbeat();clearInterval(marketTimer);marketTimer=setInterval(()=>{if(!document.hidden)marketHeartbeat()},1000)}
if(PT){clearInterval(potionTimer);potionTimer=setInterval(()=>{if(!document.hidden){potionHeartbeat();paintStageB();}},250)}clearInterval(petTimer);petTimer=setInterval(petTick,250);petTick();
try{document.addEventListener('change',e=>{petCheckFreeText(e.target)});}catch(_){}
startStageDPresentation();
 if(cloudCallback.handled)cloudOpen({resume:false});else if(resumeSlotManager)openSaveSlots();
window.addEventListener('pagehide',()=>{closeCloud();cloudClient?.cancel();});
if(localSurveyRoute){let sessionId='';try{sessionId=decodeURIComponent(window.location.hash.slice(8))}catch(_){}openSurveys();surveys?.resumeSession(sessionId)}
/*R3:I:A2007_DONE*/;__boR4App("A2007_DONE");/*R3:E:A2007_DONE*/
if(tableDidRender){
  tableBoot('ready',$('.local-badge')?.dataset.saveState==='view-only');
  showWelcomeSplash();
 }
 function fixedRecapSurface(){return page==='home'&&Object.hasOwn(FIXED_RECAP_SURFACES,tab)?FIXED_RECAP_SURFACES[tab]:null;}
 function companionRecapAllowed(element){
  if(!viewProtectionActive()||!viewAllowed('yanma')||!viewAllowed('emeraldPanel')||prefs.muted||powerBoundary||cloudBusy||cloudPending||slotBusy||customImageBusy||surveyViewActive()||tutorialActive()||storyEndingActive()||storyEnrolled()&&profile.nativeQuietStory.quiet||run?.abandoned===true&&page==='game'||emeraldFaucetJob||animating||cardProjection||movingPanels?.status().editing||$('#overlay')?.hidden!==true||document.querySelector('#save-slot-overlay:not([hidden]),#cloud-overlay:not([hidden])'))return false;
  const dock=emerald?.status?.();if(dock?.compact)return false;
  const stage=element?.closest('#emerald-companion');
  if(stage){
   if(stage.classList.contains('emerald-working')||stage.classList.contains('emerald-compact'))return false;
   if(dock?.tips&&!dock.tips.first&&!dock.tips.second&&!dock.lookerMode&&!element.closest('#emerald-chat-answer,[data-native-speech-state="confirmed"]'))return false;
   const portrait=stage.querySelector('.emerald-framed-portrait');
   if(portrait?.getClientRects().length&&portrait.checkVisibility?.({opacityProperty:true,visibilityProperty:true})!==false)return true;
  }
  const fixed=fixedRecapSurface();
  const portrait=fixed&&element?.closest(fixed[0])&&$(fixed[1]);
  return companionEmeraldPresent()||!!(portrait?.getClientRects().length&&portrait.checkVisibility?.({opacityProperty:true,visibilityProperty:true})!==false);
 }
 function presentFixedTableRecap(){
  if(!acceptCompanionRecap)return;
  const fixed=fixedRecapSurface(),element=fixed&&$(fixed[0]);
  if(!element||window.BONativeSpeech?.owns(element))return;
  const s=tab==='darts'?dartsActions?.status():expansionHost?.status()?.[tab==='strict-poker'?'strict':'slots'];
  if(!s?.unlocked||s.blocked||s.bindingRequired||s.state?.pendingReady||s.state?.phase==='spinning')return;
  // These exact authored leaves are already plain rendered speech, not labels,
  // clocks, or pending outcomes. An unchanged line isn't a fresh utterance.
  const text=element.textContent;
  publishCompanionRecap(element,text,JSON.stringify(['plain-emerald',emeraldIdentity(),tab,s.state?.roundId??s.state?.leg??'ready',text]));
 }
})((stage,viewOnly)=>{try{window.__BO_TABLE_BOOT__?.(stage,viewOnly)}catch(_){}}).then(
 ()=>{try{window.__BO_TABLE_BOOT__?.('exit')}catch(_){}},
 error=>{try{window.__BO_TABLE_BOOT__?.('exception')}catch(_){}throw error;}
);

/* ---- v19 FUN PACK (same file: the sealed build only allows pin-only HTML changes) ---- */
/* v19 FUN PACK · cosmetics, curses and the booster opening.
 *
 * Everything here is decorative or a one-run choice. The engine owns the
 * scoring, the pack and the curse maths; this file only draws the pickers,
 * remembers the chosen card back / table skin in the existing settings
 * record (prefs.funpack, additive) and animates the free Booster Pack.
 *
 * No new storage key, no localStorage write: the app's guarded settings
 * writer is the only path that persists anything.
 */
(function () {
  'use strict';
  if (window.BOFunpack) return;

  var BACKS = [
    { id: 'classic', name: 'Classic Red', minLevel: 1 },
    { id: 'beehive', name: 'Beehive', minLevel: 4 },
    { id: 'emerald', name: 'Emerald Weave', minLevel: 10 },
    { id: 'nebula', name: 'Nebula', minLevel: 18 },
    { id: 'goldleaf', name: 'Gold Leaf', minLevel: 28 },
    { id: 'hologram', name: 'Hologram', minLevel: 38 },
    { id: 'obsidian', name: 'Obsidian', minLevel: 50 },
    { id: 'royal', name: 'Royal Velvet', minLevel: 12 },
    { id: 'jade', name: 'Jade Tile', minLevel: 34 },
    { id: 'ember', name: 'Ember Glow', minLevel: 56 }
  ];
  var FRAMES = [
    { id: 'none', name: 'No frame', minLevel: 1 },
    { id: 'gold', name: 'Gold Trim', minLevel: 8 },
    { id: 'neon', name: 'Neon Edge', minLevel: 16 },
    { id: 'vine', name: 'Vine Frame', minLevel: 30 },
    { id: 'crystal', name: 'Crystal Frame', minLevel: 42 },
    { id: 'ember', name: 'Ember Frame', minLevel: 56 }
  ];
  var SKINS = [
    { id: 'felt', name: 'Green Felt', minLevel: 1 },
    { id: 'casino', name: 'Casino Night', minLevel: 6 },
    { id: 'emerald', name: 'Emerald Table', minLevel: 14 },
    { id: 'sunset', name: 'Sunset Deck', minLevel: 22 },
    { id: 'cosmic', name: 'Cosmic Void', minLevel: 32 },
    { id: 'gold', name: 'Gold Rush', minLevel: 45 }
  ];
  var CURSE_FALLBACK = [
    { id: 'no_discards', name: 'Sealed Discards', description: 'No discards for the whole run.' },
    { id: 'double_target', name: 'Double Trouble', description: 'Every Blind target is doubled.' },
    { id: 'no_rerolls', name: 'Locked Shelves', description: 'Shop rerolls are disabled.' }
  ];

  var pendingCurse = null;

  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function curses() {
    var live = window.BOEngine && Array.isArray(window.BOEngine.curses) ? window.BOEngine.curses : null;
    return live && live.length ? live : CURSE_FALLBACK;
  }
  // Display-only text for the curse block. Same guard as the HUD scalar helper
  // (catalogue English must equal the literal byte for byte), kept local because
  // that helper lives in the other closure.
  function curseText(key, canonical) {
    var en = window.BOI18nCatalogs && window.BOI18nCatalogs['en-US'];
    if (!en || en[key] !== canonical) return canonical;
    var t = window.BOTranslation && window.BOTranslation.t;
    var text = typeof t === 'function' ? t(key, {}) : canonical;
    return typeof text === 'string' && text !== key ? text : canonical;
  }
  // Display-only copy for a curse. The catalogue owns the sentence; the runtime
  // string is the canonical so a future engine wording falls back to English
  // instead of showing a stale translation. `.alt` covers the older short form.
  function curseCopy(id, field, live) {
    var en = window.BOI18nCatalogs && window.BOI18nCatalogs['en-US'];
    if (typeof live !== 'string' || !en) return live;
    var key = 'uiC.curse.' + id + '.' + field;
    if (en[key] === live) return curseText(key, live);
    if (en[key + '.alt'] === live) return curseText(key + '.alt', live);
    return live;
  }
  function host() { return window.BOFunpackHost || null; }
  function level() { try { var h = host(); return h && typeof h.level === 'function' ? (h.level() | 0) : 1; } catch (_) { return 1; } }
  function chosen() {
    try { var h = host(), p = h && typeof h.prefs === 'function' ? h.prefs() : null, f = p && p.funpack; return f && typeof f === 'object' ? f : {}; } catch (_) { return {}; }
  }
  function unlockedBack(id) { var row = byId(BACKS, id); return !!row && level() >= row.minLevel; }
  function unlockedSkin(id) { var row = byId(SKINS, id); return !!row && level() >= row.minLevel; }
  function unlockedFrame(id) { var row = byId(FRAMES, id); return !!row && level() >= row.minLevel; }
  function activeBack() { var c = chosen(), id = typeof c.back === 'string' ? c.back : 'classic'; return unlockedBack(id) ? id : 'classic'; }
  function activeSkin() { var c = chosen(), id = typeof c.skin === 'string' ? c.skin : 'felt'; return unlockedSkin(id) ? id : 'felt'; }
  function activeFrame() { var c = chosen(), id = typeof c.frame === 'string' ? c.frame : 'none'; return unlockedFrame(id) ? id : 'none'; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) { return ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;'; }); }

  var CSS = [
    ':root{--fp-back:#8c1c2b;--fp-back-2:#5d0f1a;--fp-table:#0d3b2e;--fp-table-2:#071f19}',
    'body[data-fp-back="beehive"]{--fp-back:#d8a01d;--fp-back-2:#7a5306}',
    'body[data-fp-back="emerald"]{--fp-back:#12795a;--fp-back-2:#073a2b}',
    'body[data-fp-back="nebula"]{--fp-back:#5b2ea6;--fp-back-2:#20103f}',
    'body[data-fp-back="goldleaf"]{--fp-back:#c9a227;--fp-back-2:#6b520c}',
    'body[data-fp-back="hologram"]{--fp-back:#39c6d6;--fp-back-2:#125f74}',
    'body[data-fp-back="obsidian"]{--fp-back:#2a2a31;--fp-back-2:#0a0a0d}',
    'body[data-fp-back="royal"]{--fp-back:#7a2f70;--fp-back-2:#2e0d31}',
    'body[data-fp-back="jade"]{--fp-back:#1f8a72;--fp-back-2:#083c35}',
    'body[data-fp-back="ember"]{--fp-back:#c45a2e;--fp-back-2:#3d130a}',
    'body[data-fp-back] .playing-card.card-back{background:repeating-linear-gradient(45deg,var(--fp-back),var(--fp-back) 5px,var(--fp-back-2) 5px,var(--fp-back-2) 10px)}',
    'body[data-fp-back="nebula"] .playing-card.card-back{background:radial-gradient(circle at 30% 30%,#8f5bff,#20103f 70%)}',
    'body[data-fp-back="goldleaf"] .playing-card.card-back{background:linear-gradient(135deg,#c9a227,#6b520c 60%,#c9a227)}',
    'body[data-fp-back="hologram"] .playing-card.card-back{background:linear-gradient(120deg,#39c6d6,#8f5bff,#39c6d6)}',
    'body[data-fp-back="obsidian"] .playing-card.card-back{background:linear-gradient(160deg,#2a2a31,#0a0a0d 70%,#3b3b45)}',
    'body[data-fp-back="royal"] .playing-card.card-back{background:repeating-linear-gradient(135deg,#7a2f70 0 6px,#2e0d31 6px 12px),radial-gradient(circle at 50% 50%,#d8a74e 0 3px,transparent 4px)}',
    'body[data-fp-back="jade"] .playing-card.card-back{background:linear-gradient(160deg,#1f8a72,#083c35 70%,#2ab393)}',
    'body[data-fp-back="ember"] .playing-card.card-back{background:radial-gradient(circle at 50% 80%,#f0a14b,#c45a2e 42%,#3d130a 85%)}',
    'body[data-fp-frame="gold"] .playing-card{box-shadow:0 0 0 2px #e7c36b,0 0 0 4px #7c5a1e inset,0 4px 12px rgba(0,0,0,.4)}',
    'body[data-fp-frame="neon"] .playing-card{box-shadow:0 0 0 2px #35f0ff,0 0 10px rgba(53,240,255,.75),0 0 0 4px #0e4250 inset}',
    'body[data-fp-frame="vine"] .playing-card{box-shadow:0 0 0 2px #5fae63,0 0 0 5px #2d5c33 inset,0 0 8px rgba(95,174,99,.5)}',
    'body[data-fp-frame="crystal"] .playing-card{box-shadow:0 0 0 2px #b8e6f2,0 0 12px rgba(184,230,242,.8),0 0 0 4px #5d8fa6 inset}',
    'body[data-fp-frame="ember"] .playing-card{box-shadow:0 0 0 2px #ff9b4a,0 0 12px rgba(255,120,40,.7),0 0 0 4px #7a2a12 inset}',
    'body[data-fp-skin="casino"]{--fp-table:#3a1030;--fp-table-2:#150518}',
    'body[data-fp-skin="emerald"]{--fp-table:#0a5c43;--fp-table-2:#032b20}',
    'body[data-fp-skin="sunset"]{--fp-table:#8a3a1c;--fp-table-2:#2c0f08}',
    'body[data-fp-skin="cosmic"]{--fp-table:#171a4a;--fp-table-2:#05061a}',
    'body[data-fp-skin="gold"]{--fp-table:#6b4a10;--fp-table-2:#241703}',
    'body[data-fp-skin]{background-image:radial-gradient(circle at 50% 0%,var(--fp-table) 0%,var(--fp-table-2) 78%);background-attachment:fixed}',
    'body[data-fp-skin] #app{background-image:linear-gradient(180deg,rgba(255,255,255,.04),rgba(0,0,0,.18))}',
    '.fp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin:8px 0 14px}',
    '.fp-tile{position:relative;display:flex;flex-direction:column;gap:6px;align-items:center;padding:8px 6px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.28);color:inherit;font:inherit;cursor:pointer;text-align:center}',
    '.fp-tile[aria-pressed="true"]{border-color:#f5d67a;box-shadow:0 0 0 2px rgba(245,214,122,.55) inset}',
    '.fp-tile[disabled]{opacity:.45;cursor:not-allowed}',
    '.fp-swatch{width:100%;height:44px;border-radius:8px;border:1px solid rgba(255,255,255,.2)}',
    '.fp-back.classic{background:repeating-linear-gradient(45deg,#8c1c2b 0 6px,#5d0f1a 6px 12px)}',
    '.fp-back.beehive{background:repeating-linear-gradient(60deg,#d8a01d 0 5px,#7a5306 5px 10px)}',
    '.fp-back.emerald{background:repeating-linear-gradient(45deg,#12795a 0 6px,#073a2b 6px 12px)}',
    '.fp-back.nebula{background:radial-gradient(circle at 30% 30%,#8f5bff,#20103f 70%)}',
    '.fp-back.goldleaf{background:linear-gradient(135deg,#c9a227,#6b520c 60%,#c9a227)}',
    '.fp-back.hologram{background:linear-gradient(120deg,#39c6d6,#8f5bff,#39c6d6)}',
    '.fp-back.obsidian{background:linear-gradient(160deg,#2a2a31,#0a0a0d 70%,#3b3b45)}',
    '.fp-back.royal{background:repeating-linear-gradient(135deg,#7a2f70 0 6px,#2e0d31 6px 12px)}',
    '.fp-back.jade{background:linear-gradient(160deg,#1f8a72,#083c35 70%,#2ab393)}',
    '.fp-back.ember{background:radial-gradient(circle at 50% 80%,#f0a14b,#c45a2e 42%,#3d130a 85%)}',
    '.fp-frame.none{background:#25343d}',
    '.fp-frame.gold{background:linear-gradient(135deg,#e7c36b,#7c5a1e,#e7c36b)}',
    '.fp-frame.neon{background:linear-gradient(135deg,#35f0ff,#0e4250,#35f0ff)}',
    '.fp-frame.vine{background:linear-gradient(135deg,#5fae63,#2d5c33,#5fae63)}',
    '.fp-frame.crystal{background:linear-gradient(135deg,#b8e6f2,#5d8fa6,#b8e6f2)}',
    '.fp-frame.ember{background:linear-gradient(135deg,#ff9b4a,#7a2a12,#ff9b4a)}',
    '.fp-skin.felt{background:radial-gradient(circle at 50% 20%,#0d3b2e,#071f19)}',
    '.fp-skin.casino{background:radial-gradient(circle at 50% 20%,#3a1030,#150518)}',
    '.fp-skin.emerald{background:radial-gradient(circle at 50% 20%,#0a5c43,#032b20)}',
    '.fp-skin.sunset{background:radial-gradient(circle at 50% 20%,#8a3a1c,#2c0f08)}',
    '.fp-skin.cosmic{background:radial-gradient(circle at 50% 20%,#171a4a,#05061a)}',
    '.fp-skin.gold{background:radial-gradient(circle at 50% 20%,#6b4a10,#241703)}',
    '.fp-tile small{font-size:11px;opacity:.8;line-height:1.2}',
    '.fp-curse-row{display:grid;gap:8px;margin:10px 0 6px}',
    '.fp-curse{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.24);font:inherit;color:inherit;text-align:left;cursor:pointer}',
    '.fp-curse[aria-pressed="true"]{border-color:#f5d67a;box-shadow:0 0 0 2px rgba(245,214,122,.5) inset}',
    '.fp-curse b{display:block;font-size:13px}.fp-curse span{font-size:12px;opacity:.85}',
    '.funpack-booster{animation:fp-booster-in .5s cubic-bezier(.2,.9,.25,1.15) both}',
    '.funpack-booster::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.35) 50%,transparent 65%);background-size:250% 100%;animation:fp-booster-sheen 1.1s ease-out .15s 2}',
    '.funpack-booster .bo-casino-sheen{animation:fp-booster-glow 1.4s ease-out}',
    '.funpack-booster .pack-choice,.funpack-booster [data-index]{animation:fp-deal .42s cubic-bezier(.2,.9,.25,1.2) both}',
    '.funpack-booster [data-index="1"]{animation-delay:.08s}',
    '.funpack-booster [data-index="2"]{animation-delay:.16s}',
    '.funpack-booster [data-index="3"]{animation-delay:.24s}',
    '@keyframes fp-booster-in{0%{transform:perspective(760px) rotateX(-34deg) scale(.82);filter:brightness(2)}62%{transform:perspective(760px) rotateX(7deg) scale(1.02);filter:brightness(1.15)}100%{transform:none;filter:none}}',
    '@keyframes fp-booster-sheen{0%{background-position:150% 0}100%{background-position:-60% 0}}',
    '@keyframes fp-booster-glow{0%{opacity:.1}45%{opacity:.85}100%{opacity:.25}}',
    '@keyframes fp-deal{0%{opacity:0;transform:translateY(14px) rotate(-4deg) scale(.9)}100%{opacity:1;transform:none}}',
    '.funpack-booster .pack-choice:hover,.funpack-booster [data-index]:hover{outline:2px solid rgba(245,214,122,.75)}',
    /* The level-up plays across the screen, not just on the little chip: a
       full-screen layer, centred in the play area, that never takes a tap. */
    '.fp-levelup-burst{position:fixed;inset:0;z-index:60;pointer-events:none;display:grid;place-items:center;text-align:center;text-shadow:0 2px 14px rgba(0,0,0,.72);font-weight:800}',
    '.fp-levelup-stage{position:relative;display:flex;flex-direction:column;gap:4px;align-items:center;transform:translateY(-7vh)}',
    '.fp-levelup-wave{position:absolute;left:50%;top:50%;width:min(72vmin,560px);aspect-ratio:1;margin:-36vmin 0 0 -36vmin;border-radius:50%;border:3px solid hsl(var(--bo-hue,146) 90% 66%);opacity:0;pointer-events:none;animation:fp-levelup-wave var(--wave-ms,900ms) ease-out both;animation-delay:var(--wave-delay,0ms)}',
    '.fp-levelup-word{font-size:clamp(19px,4vmin,40px);line-height:1.05;letter-spacing:.1em;color:hsl(var(--bo-hue,146) 92% 78%);animation:fp-levelup-word var(--word-ms,1200ms) cubic-bezier(.2,.9,.2,1) both;animation-delay:180ms}',
    '.fp-levelup-plus{margin-top:2px;font-size:clamp(13px,1.9vmin,19px);letter-spacing:.16em;text-transform:uppercase;color:#f5d67a;animation:fp-levelup-plus var(--bo-ms,1600ms) ease-out both;animation-delay:120ms}',
    '.fp-levelup-tier{margin-top:3px;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:hsl(var(--bo-hue,146) 85% 72%);opacity:.9}',
    '.fp-levelup-strong .fp-levelup-word{color:hsl(var(--bo-hue,146) 96% 82%)}',
    '.fp-levelup-shake .fp-levelup-word{animation-name:fp-levelup-word-shake}',
    '.fp-levelup-deltas{display:flex;gap:clamp(14px,3vmin,34px);align-items:flex-end;margin-bottom:6px}',
    '.fp-levelup-delta{position:relative;display:inline-block;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:800;font-size:clamp(44px,11vmin,104px);line-height:1;letter-spacing:.04em;color:#68b9e0;text-shadow:0 0 18px rgba(104,185,224,.6),0 2px 0 rgba(0,0,0,.85),0 0 3px rgba(0,0,0,.9);animation:fp-levelup-delta var(--delta-ms,1500ms) cubic-bezier(.2,.9,.2,1) both;animation-delay:var(--delta-delay,0ms)}',
    '.fp-levelup-delta-mult{color:#ec8a83;text-shadow:0 0 18px rgba(236,138,131,.6),0 2px 0 rgba(0,0,0,.85),0 0 3px rgba(0,0,0,.9);font-size:clamp(38px,9vmin,84px)}',
    '.fp-levelup-pix{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;background:currentColor;border-radius:1px;opacity:0;pointer-events:none;animation:fp-levelup-pix var(--px-ms,900ms) ease-out both;animation-delay:var(--px-delay,0ms)}',
    '@keyframes fp-levelup-delta{0%{opacity:0;transform:translateY(14px) scale(.5)}16%{opacity:1;transform:translateY(0) scale(1.14)}32%{transform:translateY(-6px) scale(1)}80%{opacity:1;transform:translateY(-18px) scale(1)}100%{opacity:0;transform:translateY(-42px) scale(1.03)}}',
    '@keyframes fp-levelup-pix{0%{opacity:0;transform:translate(0,0) scale(.6)}18%{opacity:.95}100%{opacity:0;transform:translate(var(--px-x,0),var(--px-y,0)) scale(.5)}}',
    '.poker-hand-base.is-chip-up .base-hand-chips{animation:bo-chips-up var(--bo-flash-ms,900ms) ease-out both}',
    '.poker-hand-base.is-chip-up .base-hand-mult{animation:bo-mult-up var(--bo-flash-ms,900ms) ease-out both}',
    '@keyframes bo-chips-up{0%{color:#f6f1e2}22%{color:#8ed6ff;text-shadow:0 0 12px rgba(104,185,224,.85)}70%{color:#8ed6ff}100%{color:inherit;text-shadow:none}}',
    '@keyframes bo-mult-up{0%{color:#f6f1e2}22%{color:#ffb0a8;text-shadow:0 0 12px rgba(236,138,131,.85)}70%{color:#ffb0a8}100%{color:inherit;text-shadow:none}}',
    '.fp-levelup-vignette{position:fixed;inset:0;z-index:59;pointer-events:none;background:radial-gradient(circle at 50% 46%,transparent 46%,hsl(var(--bo-hue,146) 92% 58% / .34) 100%);opacity:0;animation:fp-levelup-vignette var(--bo-ms,1600ms) ease-out both}',
    '@keyframes fp-levelup-wave{0%{opacity:.8;transform:scale(.18)}62%{opacity:.34}100%{opacity:0;transform:scale(1.65)}}',
    '@keyframes fp-levelup-word{0%{opacity:0;transform:scale(.38)}20%{opacity:1;transform:scale(1.08)}36%{transform:scale(1)}84%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.03)}}',
    '@keyframes fp-levelup-word-shake{0%{opacity:0;transform:scale(.42)}22%{opacity:1;transform:scale(1.07) rotate(-1.4deg)}30%{transform:scale(1) rotate(1.3deg)}38%{transform:scale(1) rotate(-1deg)}46%{transform:scale(1) rotate(.8deg)}54%{transform:scale(1) rotate(0)}78%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.02)}}',
    '@keyframes fp-levelup-plus{0%{opacity:0;transform:translateY(6px)}16%{opacity:1;transform:none}76%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-6px)}}',
    '@keyframes fp-levelup-vignette{0%{opacity:0}22%{opacity:.95}100%{opacity:0}}',
    '@keyframes fp-badge-flash{0%,100%{filter:none;transform:none}30%{filter:brightness(2.1) saturate(1.35);transform:scale(1.2)}}',
    '@media (prefers-reduced-motion:reduce){.funpack-booster,.funpack-booster::after,.funpack-booster .bo-casino-sheen,.funpack-booster .pack-choice,.funpack-booster [data-index],.fp-levelup-wave,.fp-levelup-word,.fp-levelup-plus,.fp-levelup-vignette{animation:none}.fp-levelup-wave,.fp-levelup-vignette{display:none}.fp-levelup-word,.fp-levelup-plus{opacity:1}}'
  ].join('\n');

  function style() {
    if (document.getElementById('funpack-v19-style')) return;
    var node = document.createElement('style');
    node.id = 'funpack-v19-style';
    node.textContent = CSS;
    (document.head || document.documentElement).appendChild(node);
  }

  function tile(kind, row) {
    var open = kind === 'back' ? unlockedBack(row.id) : kind === 'frame' ? unlockedFrame(row.id) : unlockedSkin(row.id);
    var on = kind === 'back' ? activeBack() === row.id : kind === 'frame' ? activeFrame() === row.id : activeSkin() === row.id;
    var attr = kind === 'back' ? 'data-fp-back="' + esc(row.id) + '"' : kind === 'frame' ? 'data-fp-frame="' + esc(row.id) + '"' : 'data-fp-skin="' + esc(row.id) + '"';
    return '<button type="button" class="fp-tile" ' + attr + ' aria-pressed="' + (on ? 'true' : 'false') + '"' + (open ? '' : ' disabled') +
      '<span class="fp-swatch fp-' + kind + ' ' + esc(row.id) + '"></span><span>' + esc(curseText('uiC.funpack.name.' + kind + '.' + row.id, row.name)) + '</span>' +
      '<small>' + (open ? (on ? esc(curseText('uiC.funpack.inUse','In use')) : esc(curseText('uiC.funpack.unlocked','Unlocked'))) : esc(curseText('uiC.funpack.locked','Level {level}').replace('{level}', String(row.minLevel)))) + '</small></button>';
  }

  function settingsHTML() {
    style();
    return '<section class="panel" id="funpack-cosmetics"><div class="section-head"><div><div class="eyebrow">' + esc(curseText('uiC.funpack.cosmetics','Cosmetics')) + '</div><h2>' + esc(curseText('uiC.funpack.title','Card backs & table skins')) + '</h2></div></div>' +
      '<p style="margin:0 0 4px;font-size:13px">' + esc(curseText('uiC.funpack.level','Unlocked by your Player Level. Level {level} now.').replace('{level}', String(level()))) + '</p>' +
      '<div class="eyebrow" style="margin-top:8px">' + esc(curseText('uiC.funpack.back','Card back')) + '</div><div class="fp-grid">' + BACKS.map(function (r) { return tile('back', r); }).join('') + '</div>' +
      '<div class="eyebrow">' + esc(curseText('uiC.funpack.frame','Card frame')) + '</div><div class="fp-grid">' + FRAMES.map(function (r) { return tile('frame', r); }).join('') + '</div>' +
      '<div class="eyebrow">' + esc(curseText('uiC.funpack.skin','Table skin')) + '</div><div class="fp-grid">' + SKINS.map(function (r) { return tile('skin', r); }).join('') + '</div>' +
      '</section>';
  }

  function curseHTML() {
    style();
    var rows = curses();
    return '<div id="funpack-curse"><div class="eyebrow" style="margin-top:10px">'+esc(curseText('uiC.curse.title','Cursed run (optional) · +1 Joker slot'))+'</div>' +
      '<div class="fp-curse-row">' + rows.map(function (c) {
        var on = pendingCurse === c.id;
        return '<button type="button" class="fp-curse" data-fp-curse="' + esc(c.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><b>' + esc(curseCopy(c.id, 'name', c.name)) + '</b><span>' + esc(curseCopy(c.id, 'desc', c.description)) + ' ' + esc(curseText('uiC.curse.reward', 'Reward: +1 Joker slot this run.')) + '</span></button>';
      }).join('') +
      '<button type="button" class="fp-curse" data-fp-curse="" aria-pressed="' + (pendingCurse === null ? 'true' : 'false') + '"><b>'+esc(curseText('uiC.curse.noCurse','No curse'))+'</b><span>'+esc(curseText('uiC.curse.normalRun','A normal run, no extra slot.'))+'</span></button>' +
      '</div></div>';
  }

  function paint() {
    style();
    var body = document.body;
    if (!body) return;
    body.dataset.fpBack = activeBack();
    body.dataset.fpSkin = activeSkin();
    body.dataset.fpFrame = activeFrame();
  }

  function applyRun(run) {
    if (!run || typeof run !== 'object') return false;
    var list = curses(), row = pendingCurse ? byId(list, pendingCurse) : null;
    pendingCurse = null;
    if (!row) { if (run.curse) delete run.curse; return false; }
    run.curse = { version: 2, id: row.id };
    return true;
  }

  var HAND_NAMES = { high_card: 'High Card', pair: 'Pair', two_pair: 'Two Pair', three: 'Three of a Kind', straight: 'Straight', flush: 'Flush', full_house: 'Full House', four: 'Four of a Kind', straight_flush: 'Straight Flush', five: 'Five of a Kind', flush_house: 'Flush House', flush_five: 'Flush Five', double_triple: 'Double Triple', six: 'Six of a Kind', three_pairs: 'Three Pairs', quad_house: 'Quad House', seven_straight: 'Seven-Card Straight', seven: 'Seven of a Kind' };
  function handName(key) {
    try { var BE = window.BO || window.BOEngine, T = BE && (BE.hands || BE.HANDS), t = T && T[key]; if (t && typeof t[0] === 'string') return t[0]; } catch (_) { }
    return HAND_NAMES[key] || String(key || 'Hand').replace(/_/g, ' ');
  }
  /* Presentation only: a floating burst plus a badge pulse. Fixed position, no
   * inert, no scroll lock, no state, removed after 1.1 s. Tapping anything
   * during the animation still reaches the app. */
  function levelStagePhase() {
    try { var r = window.BOApp && window.BOApp.getRun && window.BOApp.getRun(); return r ? String(r.phase || '') : ''; } catch (_) { return ''; }
  }
  function clearLevelStage() {
    var stale = document.querySelectorAll('.fp-levelup-burst,.fp-levelup-vignette');
    for (var i = 0; i < stale.length; i++) if (stale[i].parentNode) stale[i].parentNode.removeChild(stale[i]);
    try { if (window.BOLevelAnim && typeof window.BOLevelAnim.stop === 'function') window.BOLevelAnim.stop(); } catch (_) { }
  }
  /* The tail must never float over the next screen. When the round advances, the
     shop opens or a pack is used, the phase changes and the overlay goes at once. */
  function armLevelStageGuard() {
    var App = window.BOApp;
    if (!App || typeof App.render !== 'function' || App.__boStageGuard) return;
    var original = App.render;
    App.__boStageGuard = true;
    App.render = function () {
      var watch = window.__boStageWatch;
      if (watch) {
        var now = levelStagePhase();
        /* An empty read means the run is not up yet, not that the screen changed. */
        if (watch.phase !== null && now !== '' && now !== watch.phase) { window.__boStageWatch = null; clearLevelStage(); }
      }
      return original.apply(this, arguments);
    };
  }
  function levelUpBurst(detail) {
    try {
      style();
      var d = detail && typeof detail === 'object' ? detail : {};
      /* One burst per real level increase: the engine detail object is shared by
       * every listener, so the second registration on the same event is a no-op. */
      try { if (d.__boLevelSeen) return; d.__boLevelSeen = true; } catch (_) { }
      var LA = window.BOLevelAnim || {};
      if (typeof LA.off === 'function' && LA.off()) return;
      /* A level-up that lands mid-animation restarts the sequence from its first
       * beat: the old overlay is dropped, never stacked. */
      var stale = document.querySelectorAll('.fp-levelup-burst,.fp-levelup-vignette');
      for (var s = 0; s < stale.length; s++) if (stale[s].parentNode) stale[s].parentNode.removeChild(stale[s]);
      var n = Number.isInteger(d.levels) && d.levels > 0 ? d.levels : 1;
      var tier = typeof LA.tier === 'function' ? LA.tier(d.level) : 0;
      var label = typeof LA.label === 'function' ? LA.label(d.level, tier) : '';
      var hue = typeof LA.hue === 'function' ? LA.hue(d.hand) : 146;
      var ms = typeof LA.ms === 'function' ? LA.ms(d.level, tier) : 1600;
      var node = document.createElement('div');
      node.className = 'fp-levelup-burst';
      node.setAttribute('aria-hidden', 'true');
      node.style.setProperty('--bo-hue', String(hue));
      node.style.setProperty('--bo-ms', ms + 'ms');
      node.style.setProperty('--delta-ms', Math.round(ms * 0.86) + 'ms');
      node.style.setProperty('--px-ms', Math.round(ms * 0.5) + 'ms');
      /* The ring wave travels outward across the felt: two at the base, one more
         per milestone, four past 100. Transform and opacity only. */
      var waveCount = tier <= 0 ? 2 : (tier >= 6 ? 4 : 3);
      var waveMs = Math.max(760, Math.round(ms * 0.7));
      for (var w = 0; w < waveCount; w++) {
        var wave = document.createElement('span');
        wave.className = 'fp-levelup-wave';
        wave.setAttribute('aria-hidden', 'true');
        wave.style.setProperty('--wave-delay', (w * 120) + 'ms');
        wave.style.setProperty('--wave-ms', waveMs + 'ms');
        node.appendChild(wave);
      }
      /* What the level actually gave him, in big pixel type: the hero of the
         moment. The values come from the engine's own hand table. */
      var deltas = null;
      try {
        var BE = window.BO || window.BOEngine, table = BE && (BE.hands || BE.HANDS), def = table && table[d.hand];
        if (def) deltas = { chips: def[3] * n, mult: def[4] * n };
      } catch (_) { }
      var stage = document.createElement('div');
      stage.className = 'fp-levelup-stage';
      if (deltas && (deltas.chips || deltas.mult)) {
        var row = document.createElement('div');
        row.className = 'fp-levelup-deltas';
        var kinds = [['chips', deltas.chips], ['mult', deltas.mult]];
        for (var k = 0; k < kinds.length; k++) {
          if (!kinds[k][1]) continue;
          var delta = document.createElement('span');
          delta.className = 'fp-levelup-delta fp-levelup-delta-' + kinds[k][0];
          delta.style.setProperty('--delta-delay', (k * 110) + 'ms');
          var value = document.createElement('b');
          value.textContent = '+' + kinds[k][1];
          delta.appendChild(value);
          /* The pixel dissolve is the signature: a handful of squares that fly
             out and fade while the number drifts up. */
          for (var px = 0; px < 16; px++) {
            var bit = document.createElement('i');
            bit.className = 'fp-levelup-pix';
            var ang = (Math.PI * 2 * px) / 16 + (k ? 0.4 : 0);
            var dist = 58 + (px % 4) * 26;
            bit.style.setProperty('--px-x', (Math.cos(ang) * dist).toFixed(1) + 'px');
            bit.style.setProperty('--px-y', (Math.sin(ang) * dist - 26).toFixed(1) + 'px');
            bit.style.setProperty('--px-delay', ((k * 110) + 340 + (px % 5) * 34) + 'ms');
            delta.appendChild(bit);
          }
          row.appendChild(delta);
        }
        stage.appendChild(row);
      }
      /* The wordmark names the hand and the level, never a rank. */
      var word = document.createElement('span');
      word.className = 'fp-levelup-word';
      word.textContent = (handName(d.hand) + ' · LVL ' + (d.level || '')).toUpperCase();
      word.style.setProperty('--word-ms', Math.round(ms * 0.84) + 'ms');
      stage.appendChild(word);
      var plus = document.createElement('span');
      plus.className = 'fp-levelup-plus';
      plus.textContent = '+' + n + ' Level' + (n === 1 ? '' : 's');
      stage.appendChild(plus);
      if (label) { var tierNode = document.createElement('span'); tierNode.className = 'fp-levelup-tier'; tierNode.textContent = label; stage.appendChild(tierNode); }
      node.appendChild(stage);
      node.classList.toggle('fp-levelup-strong', tier >= 1);
      if (tier >= 6) node.classList.add('fp-levelup-shake');
      (document.body || document.documentElement).appendChild(node);
      try { armLevelStageGuard(); window.__boStageWatch = { phase: levelStagePhase() || null }; } catch (_) { }
      /* A short coloured pulse at the screen edge for the milestones: a static
       * gradient whose opacity animates, so it never costs a blur. */
      if (tier >= 1) {
        var vig = document.createElement('div');
        vig.className = 'fp-levelup-vignette';
        vig.setAttribute('aria-hidden', 'true');
        vig.style.setProperty('--bo-hue', String(hue));
        vig.style.setProperty('--bo-ms', ms + 'ms');
        (document.body || document.documentElement).appendChild(vig);
        setTimeout(function () { if (vig.parentNode) vig.parentNode.removeChild(vig); }, ms + 200);
      }
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, ms + 200);
      // The badge moment belongs to the hand that levelled, not to every badge.
      if (typeof LA.queue === 'function') LA.queue(d);
    } catch (_) { }
  }
  try { window.BOLevelUpBurst = levelUpBurst; } catch (_) { }
  document.addEventListener('bo:hand-level-up', function (event) { levelUpBurst(event && event.detail); });

  function rerender() {
    try { var h = host(); if (h && typeof h.render === 'function') { h.render(); return; } } catch (_) { }
    try { window.BOApp && typeof window.BOApp.render === 'function' && window.BOApp.render(); } catch (_) { }
  }

  function refreshTiles() {
    var nodes = document.querySelectorAll('#funpack-cosmetics [data-fp-back],#funpack-cosmetics [data-fp-frame],#funpack-cosmetics [data-fp-skin]');
    for (var i = 0; i < nodes.length; i++) {
      var b = nodes[i], k = b.hasAttribute('data-fp-back') ? 'back' : b.hasAttribute('data-fp-frame') ? 'frame' : 'skin';
      var rid = b.getAttribute('data-fp-' + k);
      var on = (k === 'back' ? activeBack() : k === 'frame' ? activeFrame() : activeSkin()) === rid;
      b.setAttribute('aria-pressed', String(on));
      var small = b.querySelector('small');
      if (small) small.textContent = curseText(on ? 'uiC.funpack.inUse' : 'uiC.funpack.unlocked', on ? 'In use' : 'Unlocked');
    }
  }

  function choose(kind, id) {
    var ok = kind === 'back' ? unlockedBack(id) : kind === 'frame' ? unlockedFrame(id) : unlockedSkin(id);
    if (!ok) return false;
    // Already in use: no storage write and no rerender. A tap that changes no
    // value must never detach the control it came from.
    if ((kind === 'back' ? activeBack() : kind === 'frame' ? activeFrame() : activeSkin()) === id) return true;
    var h = host(), patch = {};
    patch[kind] = id;
    var saved = h && typeof h.save === 'function' ? h.save(patch) : false;
    if (!saved) return false;
    paint();
    refreshTiles();
    rerender();
    return true;
  }

  document.addEventListener('click', function (event) {
    // Scoped to the two picker containers on purpose: paint() also puts
    // data-fp-back / data-fp-skin on <body> for the CSS hooks, so an unscoped
    // closest() matched the whole page and every tap wrote the settings blob
    // and rebuilt #app, detaching the control the player had just pressed.
    var node = event.target && event.target.closest ? event.target.closest('#funpack-cosmetics [data-fp-back],#funpack-cosmetics [data-fp-skin],#funpack-cosmetics [data-fp-frame],#funpack-curse [data-fp-curse]') : null;
    if (!node) return;
    if (node.hasAttribute('data-fp-curse')) {
      var id = node.getAttribute('data-fp-curse') || '';
      pendingCurse = id ? id : null;
      var wrap = document.getElementById('funpack-curse');
      if (wrap) wrap.outerHTML = curseHTML();
      return;
    }
    event.preventDefault();
    if (node.hasAttribute('data-fp-back')) choose('back', node.getAttribute('data-fp-back'));
    else if (node.hasAttribute('data-fp-frame')) choose('frame', node.getAttribute('data-fp-frame'));
    else choose('skin', node.getAttribute('data-fp-skin'));
  }, true);

  /* A cancelled confirmation drops the pending curse: it is a one-run choice,
   * never a sticky setting. */
  document.addEventListener('click', function (event) {
    var node = event.target && event.target.closest ? event.target.closest('[data-action="close-modal"]') : null;
    if (node) pendingCurse = null;
  }, true);

  window.BOFunpack = Object.freeze({
    version: 1,
    backs: BACKS,
    skins: SKINS,
    frames: FRAMES,
    curses: curses,
    settingsHTML: settingsHTML,
    curseHTML: curseHTML,
    paint: paint,
    applyRun: applyRun,
    choose: choose,
    pending: function () { return pendingCurse; },
    setPending: function (id) { pendingCurse = id || null; return pendingCurse; },
    levelUpBurst: levelUpBurst,
    active: function () { return { back: activeBack(), skin: activeSkin(), frame: activeFrame() }; },
    unlocked: function (kind, id) { return kind === 'back' ? unlockedBack(id) : kind === 'frame' ? unlockedFrame(id) : unlockedSkin(id); }
  });
})();
/* ---- v19 FUN PACK item 11 (same file: the sealed build only allows pin-only HTML changes) ----
   The shop's real edition odds. Every number comes from BO.shopEditionOdds(run),
   which is the same weight table the shop rolls with, so the readout follows
   Hone, Glow Up, Negatimic and Negatomical automatically. Presentation only:
   no storage, no save field, no modal. */
(function(){
  'use strict';
  var CSS = [
    '.fp-shop-odds{display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline;margin:6px 0 0;font-size:11px;line-height:1.5;letter-spacing:.01em;color:rgba(255,255,255,.72)}',
    '.fp-shop-odds-title{flex-basis:100%;font-size:10px;text-transform:uppercase;letter-spacing:.09em;color:rgba(255,255,255,.55)}',
    '.fp-shop-odds b{font-weight:750;color:#f5d67a;margin-right:3px}',
    '.fp-shop-odds-none b{color:rgba(255,255,255,.6)}'
  ];
  var injected = false;
  function style() {
    if (injected || typeof document === 'undefined') return;
    injected = true;
    var node = document.createElement('style');
    node.id = 'funpack-odds-style';
    node.textContent = CSS.join('\n');
    (document.head || document.documentElement).appendChild(node);
  }
  function pct(v) { return (Math.round(v * 1000) / 10).toFixed(1) + '%'; }
  function rows(run) {
    var BO = typeof window !== 'undefined' ? window.BO : null;
    if (!BO || typeof BO.shopEditionOdds !== 'function' || !run) return null;
    var w = BO.shopEditionOdds(run);
    if (!w) return null;
    return [['foil', 'Foil', w.foil], ['holo', 'Holo', w.holo], ['poly', 'Poly', w.poly], ['negative', 'Negative', w.negative], ['none', 'None', w.none]];
  }
  function html(run) {
    try {
      var list = rows(run);
      if (!list) return '';
      style();
      var parts = ['<div class="fp-shop-odds" data-fp-shop-odds="1"><span class="fp-shop-odds-title">Shop Joker editions</span>'];
      for (var i = 0; i < list.length; i++) {
        parts.push('<span class="fp-shop-odds-' + list[i][0] + (list[i][0] === 'none' ? ' fp-shop-odds-none' : '') + '"><b>' + list[i][1] + '</b>' + pct(list[i][2]) + '</span>');
      }
      parts.push('</div>');
      return parts.join('');
    } catch (_) { return ''; }
  }
  window.BOFunpackOdds = Object.freeze({ version: 1, html: html, rows: rows, pct: pct });

})();
/* The level-up moment must exist from boot, not only while the cosmetics block
 * happens to be mounted: one listener, one route, and the merge inside
 * queueLevelAnim keeps a duplicate registration harmless. */
try{
  document.addEventListener('bo:hand-level-up',function(event){
    var detail=event&&event.detail;
    if(typeof window.BOLevelUpBurst==='function'){try{window.BOLevelUpBurst(detail);return;}catch(_){}}
    try{if(window.BOLevelAnim&&typeof window.BOLevelAnim.queue==='function')window.BOLevelAnim.queue(detail);}catch(_){}
  });
}catch(_){}

/* ── Booster pack sequence: the tap sends the card where it really goes ───────
 * The pack is a sequence, not a shelf. The cards come out one by one (the CSS
 * deal in style-r168.css), and the tap that chooses one sends a ghost of it to
 * the surface it lands on — Jokers tray, consumable slots, the deck — while the
 * cards that were not chosen sink back into the pack. Rules that must hold:
 *  · The click is never cancelled. The ghosts are pointer-events:none and the
 *    real button keeps bubbling to the app, so a tap always lands even if this
 *    block never runs (v19-05: a capture listener that matched <body> ate every
 *    tap in #app). Nothing here reads or writes run state, storage or the engine.
 *  · transform and opacity only, and the rectangles are read once per tap —
 *    never per card per frame — so the paint budget does not move.
 *  · prefers-reduced-motion, or the app's own reduced-motion switch, drops the
 *    flights; the stylesheet leaves a short fade instead.
 */
(function () {
  'use strict';
  var DEST = {
    joker: '[data-move-panel="jokers"]',
    tarot: '[data-move-panel="consumables"] .consumable-bar',
    planet: '[data-move-panel="consumables"] .consumable-bar',
    spectral: '[data-move-panel="consumables"] .consumable-bar',
    card: '.table-controls',
    playing: '.table-controls'
  };
  function reduced() {
    try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true; } catch (_) { }
    return !!(document.body && document.body.classList.contains('reduced-motion'));
  }
  function rectOf(el) { try { return el.getBoundingClientRect(); } catch (_) { return null; } }
  function strip(node) {
    var marked = node.querySelectorAll('[data-action],[data-index],[id]');
    for (var i = 0; i < marked.length; i++) { marked[i].removeAttribute('data-action'); marked[i].removeAttribute('data-index'); marked[i].removeAttribute('id'); }
    node.removeAttribute('data-action'); node.removeAttribute('data-index'); node.removeAttribute('id');
  }
  function ghost(source, rect) {
    var node = source.cloneNode(true);
    strip(node);
    node.classList.add('pack-ghost');
    node.setAttribute('aria-hidden', 'true');
    node.style.left = rect.left + 'px';
    node.style.top = rect.top + 'px';
    node.style.width = rect.width + 'px';
    node.style.height = rect.height + 'px';
    (document.body || document.documentElement).appendChild(node);
    return node;
  }
  function kill(node) { if (node && node.parentNode) node.parentNode.removeChild(node); }
  function play(node, frames, ms) {
    var done = false;
    function end() { if (done) return; done = true; kill(node); }
    try {
      var anim = node.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.85,.2,1)', fill: 'forwards' });
      if (anim && anim.finished && typeof anim.finished.then === 'function') anim.finished.then(end, end);
    } catch (_) { }
    setTimeout(end, ms + 260);
  }
  function fly(node, from, to) {
    var dx = (to.left + to.width / 2) - (from.left + from.width / 2);
    var dy = (to.top + to.height / 2) - (from.top + from.height / 2);
    var shrink = to.width > 8 && from.width > 8 ? Math.max(.28, Math.min(.62, to.width / from.width)) : .42;
    play(node, [
      { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 },
      { transform: 'translate3d(' + (dx * .22).toFixed(1) + 'px,' + (dy * .22 - 18).toFixed(1) + 'px,0) scale(1.07)', opacity: 1, offset: .24 },
      { transform: 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) scale(' + shrink.toFixed(2) + ')', opacity: .12 }
    ], 430);
  }
  function sink(node) {
    play(node, [
      { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 },
      { transform: 'translate3d(0,40px,0) scale(.84)', opacity: 0 }
    ], 330);
  }
  function onTap(event) {
    try {
      if (!event || event.button > 0 || event.defaultPrevented || document.hidden) return;
      var node = event.target;
      if (!node || typeof node.closest !== 'function') return;
      /* The attribute is only ever on the two pack buttons, so this can never
         match <body> or any ancestor of the app. */
      var button = node.closest('[data-action="choose-pack"],[data-action="skip-pack"]');
      if (!button) return;
      var panel = button.closest('.pack-stage');
      if (!panel || reduced()) return;
      var cards = panel.querySelectorAll('.shop-item');
      if (!cards.length) return;
      var skip = button.getAttribute('data-action') === 'skip-pack';
      var index = skip ? -1 : Number(button.getAttribute('data-index'));
      var chosen = null, i, card, other;
      for (i = 0; i < cards.length; i++) {
        card = cards[i];
        other = card.querySelector('[data-action="choose-pack"]');
        if (!skip && other && Number(other.getAttribute('data-index')) === index) { chosen = card; break; }
      }
      /* Every ghost is built and started before the app replaces the panel, so
         the animation never depends on the next screen being up. */
      if (chosen) {
        var from = rectOf(chosen);
        if (from && from.width > 8) {
          var kind = String(chosen.getAttribute('data-pack-kind') || '');
          var to = null;
          try { to = document.querySelector(DEST[kind] || '.table-column'); } catch (_) { }
          var target = to ? rectOf(to) : null;
          var card_ghost = ghost(chosen, from);
          chosen.classList.add('is-flying');
          setTimeout(function () { chosen.classList.remove('is-flying'); }, 700);
          if (target && target.width > 8) fly(card_ghost, from, target); else sink(card_ghost);
        }
      }
      for (i = 0; i < cards.length; i++) {
        card = cards[i];
        if (card === chosen) continue;
        var box = rectOf(card);
        if (!box || box.width < 8) continue;
        sink(ghost(card, box));
      }
    } catch (_) { }
  }
  try { window.addEventListener('click', onTap, true); } catch (_) { }
  try { window.BOPackStage = Object.freeze({ version: 1, reduced: reduced, destinations: DEST, tap: onTap }); } catch (_) { }
})();
