/* Emerald v3 public-state presentation. DOM reads and manual controls never
 * roll gifts or advance progression. Existing genuine automatic utterances keep
 * ONE guarded gift opportunity after ten visible seconds. Auto Speak only
 * operates the manual Next control: no voice, chat or extra gift opportunities.
 * Its five-minute elapsed window / one-minute rest are tab-local monotonic UI
 * state, never saved. Reloading cancels them; no background catch-up advances.
 */
(function(root){'use strict';
// Finite keyed presentation only: lookup at call time; canonical models and receipts stay untouched.

function _aux(key,fallback,params){const rt=globalThis.BOTranslation,values=params||{},plain=()=>fallback.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g,(all,name)=>Object.prototype.hasOwnProperty.call(values,name)?String(values[name]):all);if(!rt)return plain();const text=rt.t(key,values);return text===key?plain():text;}
function _auxEsc(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
const _auxKeys=Object.freeze({"{value1}, your green beetle companion":"aux.emerald.ui.b3569f43f4f1","{value1} · next tip":"aux.emerald.ui.84c3ce0bf9e4","Ask {value1} about Balatro":"aux.emerald.ui.b12d1e0f8a83","{value1} is working silently on your card":"aux.emerald.ui.88fdc3858ede","{value1} game companion":"aux.emerald.ui.2c77bcf64382","This speech lasts ten seconds. Next tip in {value1}s.":"aux.emerald.ui.2c2156b41aec","Auto Speak · {value1}{value2}s":"aux.emerald.ui.a2343f19deb7","Auto Speak · cooldown {value1}s":"aux.emerald.ui.2a62a85a8a7d","Frenzy active, {value1} seconds remaining":"aux.emerald.ui.9ad8041f1859","{value1} of {value2} scored cards":"aux.emerald.ui.a81c85269b95","{value1}/{value2} · {value3}s · rainbow rush":"aux.emerald.ui.8b7076d5c37d","{value1}/{value2} scored cards":"aux.emerald.ui.04c44a00c88e","Emerald Level {value1}, view Emerald’s level roadmap":"aux.emerald.ui.1fdf58451a58","Emerald Level {value1}":"aux.emerald.ui.3a522cc25197","Emerald E{value1} · {value2}":"aux.emerald.ui.1ac92567b2a8","{value1} of {value2} fresh game wins toward Emerald Level {value3}":"aux.emerald.ui.ae524ba56fdd","Friendship Lv{value1} · {value2}/{value3} FP · {value4} · +{value5}% nicer":"aux.emerald.ui.bf83af1f55d3","Working silently · {value1}s":"aux.emerald.ui.cb6a771bd776","Workshop cooldown · {value1}s":"aux.emerald.ui.bea5e2db639a","Looker Mode only compares fully visible cards in your current playable hand.":"aux.emerald.ui.734ea89b5281","Tips are paused. Choose 1st tips, 2nd tips, or both.":"aux.emerald.ui.8a427667488a","I’ll check the current table before my next tip.":"aux.emerald.ui.cf817f2e8fda","I’m here while you explore. Choose the next tip when you’re ready.":"aux.emerald.ui.a79ec42f931f","Looker Mode · On":"aux.emerald.ui.c6e9a2e83b70","Looker Mode":"aux.emerald.ui.030cd491bbd6","Browse tips only — no extra gift rolls":"aux.emerald.ui.2f779cacb077","second":"aux.emerald.ui.16367aacb67a","Show tips":"aux.emerald.ui.754e196536fe","Quiet":"aux.emerald.ui.c0ebb7d6b693","Auto Speak":"aux.emerald.ui.d1378b7a864d","Auto Next every 10 seconds for 5 minutes, then 1 minute cooldown. Pauses when unavailable; the elapsed window still ends. No voice, chat or extra gifts. This tab only: reloading cancels.":"aux.emerald.ui.a59ae4dc9c47","Frenzy scoring-card charge":"aux.emerald.ui.aec207536a4d","FRENZY":"aux.emerald.ui.f41db4a2359f","Frenzy scored cards":"aux.emerald.ui.7da0d3597416","FRENZY!!! · +50% Mult":"aux.emerald.ui.30b9b00d5d3e","Offline local rules, not online AI. No questions leave this device. No swearing: the whole game is banned on this browser for 3 calendar months. All saves are kept; this is not an account/server ban.":"aux.emerald.ui.bdbff79fb716","Ask a green beetle about Balatro":"aux.emerald.ui.a8aee4fa7f45","How does Mult work?":"aux.emerald.ui.21150783779b","Send":"aux.emerald.ui.f6f4688ff23d","The guarded local game chat is unavailable. Keep all game files together.":"aux.emerald.ui.6178151b6f5f","Ask one Balatro question, using 1–240 characters.":"aux.emerald.ui.fff56c1f49c9","No answer was committed. Your saves are unchanged.":"aux.emerald.ui.889fb169a9c4","The guarded game chat is unavailable.":"aux.emerald.ui.561b0a986386","a green beetle, your green beetle companion":"aux.emerald.ui.77d734f768f9","a green beetle · next tip":"aux.emerald.ui.f76da73e7a73","1st tips":"aux.emerald.ui.c97df97bd7b2","2nd tips":"aux.emerald.ui.4fdd92680f1c","Talk":"aux.emerald.ui.449f5a775762","View Emerald’s own levels and upgrades":"aux.emerald.ui.676b0150dfa6","BUTTON":"aux.emerald.ui.9e9f23ca031c","Emerald fresh game wins":"aux.emerald.ui.b9976b1c5774","Emerald progress is unavailable.":"aux.emerald.ui.006519d1dfcc","Emerald Level 10, MAX, 100%":"aux.emerald.ui.7013cd322150","Emerald friendship points":"aux.emerald.ui.c1d8fdb7ff16","Give Emerald a card":"aux.emerald.ui.73092281f9a1","Collect upgraded card":"aux.emerald.ui.3189c1f06b9f","Give or collect in the shop of this run":"aux.emerald.ui.e9a55057b5a1"});
function _auxSource(source){if(typeof source!=='string')return source;const key=_auxKeys[source]||globalThis.BOTranslation?.keyFor?.(source);return key?_aux(key,source):source;}


// Source-explicit text/attribute bindings: no scanning English text, DOM-source recovery or user-data inference.
const _auxDisplayValues=new WeakMap();
function _auxInline(key,fallback,params){return '<span data-i18n-inline="true" data-i18n="'+_auxEsc(key)+'"'+(params?' data-i18n-params="'+_auxEsc(JSON.stringify(params))+'"':'')+'>'+_auxEsc(_aux(key,fallback,params))+'</span>';}
function _auxAttribute(attribute,quote,key,fallback,params){return _auxEsc(_aux(key,fallback,params))+quote+' data-i18n-'+attribute+'='+quote+_auxEsc(key)+(params?quote+' data-i18n-params='+quote+_auxEsc(JSON.stringify(params)):'');}
function _auxValue(key,fallback,params){const value=new String(_aux(key,fallback,params));_auxDisplayValues.set(value,{key,fallback,params});return value;}
function _auxSourceValue(source){if(typeof source!=='string')return source;const key=_auxKeys[source]||globalThis.BOTranslation?.keyFor?.(source);return key?_auxValue(key,source):source;}
function _auxValueHTML(value){const binding=value&&typeof value==='object'&&_auxDisplayValues.get(value);return binding?_auxInline(binding.key,binding.fallback,binding.params):_auxEsc(value);}

// Exact keyed projection of source-explicit bindings, before native equality checks.
// Never traverses the live document and never invokes an economy/controller/render callback.
function _auxMarkup(html){return globalThis.BOI18n?.projectHTML?.("emerald",html)??html;}
function _auxSetText(element,key,fallback,params){const text=_aux(key,fallback,params);if(element.textContent!==text)element.textContent=text;if(element.getAttribute?.('data-i18n')!==key)element.setAttribute?.('data-i18n',key);if(params){const raw=JSON.stringify(params);if(element.getAttribute?.('data-i18n-params')!==raw)element.setAttribute?.('data-i18n-params',raw);}globalThis.BOTranslation?.bindText?.(element,key,params||{});return text;}
function _auxSetAttribute(element,attribute,key,fallback,params){const text=_aux(key,fallback,params);if(element.nodeType===9&&attribute==='title'){element.title=text;const leaf=element.querySelector('title');if(leaf)_auxSetText(leaf,key,fallback,params);return text;}if(element.getAttribute(attribute)!==text)element.setAttribute(attribute,text);if(element.getAttribute('data-i18n-'+attribute)!==key)element.setAttribute('data-i18n-'+attribute,key);if(params){const raw=JSON.stringify(params);if(element.getAttribute('data-i18n-params')!==raw)element.setAttribute('data-i18n-params',raw);}globalThis.BOTranslation?.bindAttribute?.(element,attribute,key,params||{});return text;}


 const COOLDOWN=10000,AUTO_DURATION=300000,AUTO_REST=60000;
 // Requested-job UI is separate from ambient/native speech, with no answer-bearing state.
 function faucetSkillPanel(){let panel=null,skill=null,portraitClass=null;
  function clear(){panel?.remove();panel=null;skill?.remove();document.querySelectorAll('.fsk-portrait-muted,.fsk-speech-muted').forEach(n=>n.classList.remove('fsk-portrait-muted','fsk-speech-muted'));document.body.classList.remove('fsk-working');}
  function update(s){if(!s||document.hidden){clear();return false;}const job=s.faucetJob,working=!!job;document.body.classList.toggle('fsk-working',working);
   if(!portraitClass&&root.BOEmeraldPortrait){const p=root.BOEmeraldPortrait.create(document,s.pet?.level||5,s.level);portraitClass=p.classList.item(0);}
   if(!skill){skill=document.createElement('section');skill.id='fsk-skill';skill.className='fsk-skill';skill.innerHTML='<strong></strong><p></p><div class="fsk-track" role="progressbar" aria-valuemin="0" aria-valuemax="100"><span></span></div>';}
   const info=s.faucetSkill;skill.hidden=!info?.visible;
   if(info?.visible){_auxSetText(skill.querySelector('strong'),'fsk.title','Faucet Skill');_auxSetText(skill.querySelector('p'),'fsk.skillProgress','Level {level} · {xp} FSKXP / {target}',{level:info.level,xp:info.xp,target:info.target===null?_aux('fsk.max','MAX'):info.target});const t=skill.querySelector('[role="progressbar"]');t.setAttribute('aria-label',_aux('fsk.title','Faucet Skill'));t.setAttribute('aria-valuenow',String(info.percent));t.firstElementChild.style.width=info.percent+'%';skill.dataset.level=String(info.level);skill.dataset.xp=String(info.xp);}
   if(!working){panel?.remove();panel=null;document.querySelectorAll('.fsk-portrait-muted,.fsk-speech-muted').forEach(n=>n.classList.remove('fsk-portrait-muted','fsk-speech-muted'));if(info?.visible&&portraitClass){const p=[...document.querySelectorAll('.'+CSS.escape(portraitClass))].find(n=>n.isConnected&&n.getClientRects().length&&!n.closest('#fsk-job-panel'));if(p&&skill.nextElementSibling!==p)p.before(skill);}return false;}
    if(!panel?.isConnected){panel=document.createElement('section');panel.id='fsk-job-panel';panel.className='fsk-job-panel';panel.setAttribute('role','status');panel.setAttribute('aria-live','polite');panel.innerHTML='<p class="fsk-job-line"></p><p class="fsk-award"></p>';panel.append(root.BOEmeraldPortrait.create(document,s.pet?.level??5,s.level,'',s.petRankTier));for(const phase of ['solve','return']){const box=document.createElement('div');box.className='fsk-stage';box.dataset.fskStage=phase;box.innerHTML='<strong></strong><div class="fsk-track" role="progressbar" aria-valuemin="0" aria-valuemax="100"><span></span></div><small></small>';panel.append(box);}document.body.append(panel);}
    root.BOEmeraldPortrait.update(panel.querySelector('.emerald-framed-portrait'),s.pet?.level??5,s.level,s.petRankTier);
    panel.prepend(skill);panel.dataset.phase=job.phase;panel.dataset.presentation=String(job.presentation);panel.dataset.elapsedMs=String(job.elapsedMs);const line=panel.querySelector('.fsk-job-line'),award=panel.querySelector('.fsk-award');
   if(job.phase==='done'){_auxSetText(line,'fsk.done','Done! +{coins} coins and +{xp} XP just for you!!!',{coins:job.rewardCoins,xp:job.awardedXp});_auxSetText(award,'fsk.skillXp','+1 FSKXP! {remaining} remaining!',{remaining:job.remaining});}else{_auxSetText(line,'fsk.start','You want me to claim the faucet for you? Sure!');award.textContent='';}
   for(const phase of ['solve','return']){const node=panel.querySelector('[data-fsk-stage="'+phase+'"]'),duration=phase==='solve'?job.solveMs:job.returnMs,elapsed=Math.min(duration,Math.max(0,job.elapsedMs-(phase==='solve'?0:job.solveMs))),percent=elapsed/duration*100,key=phase==='solve'?'fsk.solving':'fsk.returning',source=phase==='solve'?'Solving CAPCHA…':'Claiming and returning…';_auxSetText(node.querySelector('strong'),key,source);const track=node.querySelector('[role="progressbar"]');track.setAttribute('aria-label',_aux(key,source));track.setAttribute('aria-valuenow',String(percent));track.firstElementChild.style.width=percent+'%';_auxSetText(node.querySelector('small'),'fsk.stageProgress','{percent}% · {seconds}s left',{percent:percent.toFixed(1),seconds:((duration-elapsed)/1000).toFixed(1)});}
   if(portraitClass)document.querySelectorAll('.'+CSS.escape(portraitClass)).forEach(n=>{if(!panel.contains(n))n.classList.add('fsk-portrait-muted');});document.querySelectorAll('.emerald-bubble,[data-native-speech]').forEach(n=>{if(!panel.contains(n))n.classList.add('fsk-speech-muted');});return true;
  }return {update,clear};
 }
 function mount(host){
   const fskPanel=faucetSkillPanel();
   const panelAllowed=()=>host.panelEnabled?.()!==false;
   const autoAllowed=()=>host.automaticEnabled?.()!==false;
   function state(){if(destroyed||away||!panelAllowed())throw Error('Companion panel is paused.');return host.state();}
   let dormant=false,epoch=0,away=false,hadJob=false,listening=false;
   function stopTimer(){epoch++;if(timer!==null)clearInterval(timer);timer=null;}
   function syncListeners(on){if(on===listening)return;listening=on;const method=on?'addEventListener':'removeEventListener';document[method]('pointerover',playingAttention);document[method]('focusin',playingAttention);document[method]('visibilitychange',visibilityChanged);root[method]('resize',resized);}
   function syncTimer(){const live=!away&&panelAllowed();syncListeners(live);if(!live){if(timer!==null)stopTimer();return;}if(timer===null){const ticket=epoch;timer=setInterval(()=>{if(ticket===epoch)update(false)},100);}}
   function updateProtected(){
    if(destroyed||panelAllowed())return;
    const live=!document.hidden&&!away;let job=null;if(live&&host.faucetJobPresent?.())try{job=host.faucetJobState?.()??null;}catch(_){}if(job){fskPanel.update(job);hadJob=true;}
    else if(hadJob){fskPanel.clear();hadJob=false;}
    if(root.BOEmerald&&(meter||live&&host.frenzyViewPresent?.())){let f=null;if(live)try{f=host.frenzyView?.()??null;}catch(_){}updateFrenzy(f);}
   }
  let stage=null,stageDetached=false,group=null,bubble=null,photo=null,photoLink=null,controls=null,levelBar=null,friendshipBar=null,lookerButton=null,workshopButton=null,meter=null,nextButton=null,quietButton=null,talkButton=null,autoButton=null,chatForm=null,chatInput=null,chatAnswer=null;
  let autoUntil=null,autoNextAt=null,autoCooldownUntil=0,autoWasEligible=false,contextSeen=false,contextIdentity=null,contextRun=null,contextRunId=null,contextPage=null;
  let lookerMode=false,storyChoicePending=false,storyCompactStamp=null;
  let entries=[],current=null,cursor=0,digest='',latestState=null,compact=false,lastFrenzy=null,nextAt=null,lastSpeechAt=null,turnSource='none',autoDone=true,autoVisibleMs=0,lastObserved=null,wasEligible=false,retryAt=0,timer=null,destroyed=false,greeted=false,generation=0,sending=false,prefPending=false,chatOpen=false;
  const attentive=root.BOEmeraldAttentive,seenAttention=new Map(),seenInvitations=new Map();let gameSpeechKey=null,gameSpeechText='',pointedKey=null;
  const seenReactions=new Map();let reactionContext=null,reactionCount=0,reactionAnimation=null;function cancelReaction(){reactor.cancel();reactionAnimation?.cancel();reactionAnimation=null;}
  const reactionStamp=s=>JSON.stringify([s?.identity,s?.page,s?.section,s?.run?._uiId,s?.pet?.level,generation]);
  function reactionEligible(known){let s;try{if(!panelAllowed()||root.__boBrowserFPSCounter?.boostEnabled?.())return false;s=known||state()}catch(_){return false;}return !destroyed&&!!(cardTable(s)?document.querySelector('#app [data-playing-portrait="true"] .emerald-framed-portrait'):stage)?.isConnected&&(cardTable(s)?!document.hidden:allowed(s))&&s.pet?.unlocked===true&&!s.suspended&&!s.protected&&!s.workshop?.silent&&!s.faucetJob&&!compact&&!lookerMode&&s.motion!==false&&attentive?.motion(s)!==false&&!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches&&!root.__boBrowserFPSCounter?.boostEnabled?.();}
  const reactor=root.BOEmeraldProgress.createReactor({setTimeout:(f,ms)=>root.setTimeout(f,ms),clearTimeout:id=>root.clearTimeout(id),eligible:reactionEligible,context:()=>{try{return reactionStamp(state())}catch(_){return null;}},react:event=>{let s;try{s=state()}catch(_){return;}const target=cardTable(s)?document.querySelector('#app [data-playing-portrait="true"] .emerald-framed-portrait'):photo;if(!target)return;target.dataset.emeraldReaction=event.kind;target.dataset.emeraldReactionCount=String(++reactionCount);reactionAnimation?.cancel();reactionAnimation=target.animate?.([{transform:'translateY(0)'},{transform:'translateY(-4px)',offset:.45},{transform:'translateY(0)'}],{duration:180,easing:'ease-out'});}});
  function reactToPortrait(kind='portrait'){let s;try{s=state()}catch(_){return;}if(kind==='portrait-focus'&&!root.BOEmeraldProgress.reactionProfile(s.pet?.level??0).events.includes(kind))return;reactor.schedule({kind},s.pet?.level??0,reactionStamp(s));}
  function updateReactions(s){const stamp=reactionStamp(s);if(stamp!==reactionContext){cancelReaction();seenReactions.clear();reactionContext=stamp;}if(!reactionEligible(s)){cancelReaction();return;}const profile=root.BOEmeraldProgress.reactionProfile(s.pet.level);let candidate=null;for(const event of root.BOEmeraldProgress.reactionEvents(s)){if(!profile.events.includes(event.kind))continue;const previous=seenReactions.get(event.kind);seenReactions.set(event.kind,event.stamp);if(previous!==event.stamp&&!candidate)candidate=event;}if(candidate)reactor.schedule(candidate,s.pet.level,stamp);}
  function stageStyle(key,value){value=String(value);if(stage.style.getPropertyValue(key)!==value)stage.style.setProperty(key,value);}
    const quirks=root.BOEmeraldTextQuirks?.create({eligible:()=>!!latestState&&speechDisplayAllowed(latestState),motion:()=>attentive?.motion(latestState)!==false});let utterance=0,lookerTurn=0,chatTurn=0,chatRaw=null,chatSpoken=false,chatSpeechContext=null,nativeBubble=null;
   const nativeStamp=s=>JSON.stringify([s.identity,s.page,s.section,tableStamp(s)]);
   function admitNativeSpeech(text,token){let s;try{s=state()}catch(_){return null}if(!allowed(s)||!gameContext(s)&&!(s.page==='home'&&s.section==='games')||s.suspended||s.protected||compact||s.workshop?.silent===true)return null;const receipt=root.BONativeSpeech?.receive(bubble,text,token);if(!receipt)return null;const previous=nativeBubble,previousNode=bubble;bubble=receipt.node;nativeBubble={text,token,utterance,stamp:nativeStamp(s)};return {...receipt,rollback(){if(nativeBubble?.token===token)nativeBubble=previous;if(receipt.rollback())bubble=previousNode}}}
  const speechText=(raw,s)=>root.BOEmerald.displayText(root.BOI18n?.projectText?.('emerald',raw)??raw,s.level);
  function answer(raw,spoken=false){chatRaw=String(raw??'');chatSpoken=spoken;if(spoken)chatTurn++;if(chatAnswer)chatAnswer.textContent=chatRaw}
  // A sibling label stays outside the authorized speech and its accessible copy.
  function speechDuration(node,s,estimate){
   if(!node||typeof host.speechEstimateEnabled!=='function')return;
   let label=node.nextElementSibling;if(!label?.matches('.emerald-active-duration'))label=null;
   if(!estimate||node.closest('[hidden]')||!host.speechEstimateEnabled(s)){label?.remove();return;}
   if(!label){label=document.createElement('small');label.className='emerald-active-duration';label.title='Estimated active typing; frame rate, pauses and visibility can affect wall-clock time.';node.after(label);}
    const text=root.BOEmeraldTypewriter.durationLabel(root.BOEmeraldPortrait.name(s.pet?.level,s.level,s.petRankTier),estimate);if(label.textContent!==text)label.textContent=text;
  }
   function paintAnswer(s){if(!chatAnswer)return;if(chatRaw===null){speechDuration(chatAnswer,s,null);return;}const raw=speechText(chatRaw,s);if(chatSpoken&&quirks)quirks.paint(chatAnswer,raw,'chat:'+chatTurn,s.level);else if(chatAnswer.textContent!==raw)chatAnswer.textContent=raw;if(chatSpoken){publishDockRecap(chatAnswer,raw,'chat:'+chatTurn,s);deliverCompanionSpeech(chatAnswer,raw,'chat:'+chatTurn,chatSpeechContext)}speechDuration(chatAnswer,s,chatSpoken?(quirks?quirks.estimate(chatAnswer):{ms:0}):null)}
  const now=()=>typeof host.now==='function'?host.now():root.performance?.now?root.performance.now():Date.now();
  function releaseNotice(){const n=meter?.querySelector('#faucet-ready-notice');if(n){n.classList.remove('frenzy-inline-notice');document.body.append(n)}}
   function remove(preserveStage=false){
    cancelReaction();cancelRecapPaint(bubble);cancelRecapPaint(chatAnswer);seenReactions.clear();reactionContext=null;nativeBubble=null;pointedKey=null;for(const target of document.querySelectorAll('.emerald-visible-target'))target.classList.remove('emerald-visible-target');for(const animation of photo?.getAnimations?.()||[])animation.cancel();stage?.remove();
    if(!preserveStage){stage=null;stageDetached=false;group=null;bubble=null;photo=null;photoLink=null;controls=null;levelBar=null;friendshipBar=null;lookerButton=null;workshopButton=null;nextButton=null;quietButton=null;talkButton=null;autoButton=null;chatForm=null;chatInput=null;chatAnswer=null}
    else if(stage)stageDetached=true;
    if(preserveStage){if(chatInput)chatInput.value='';if(chatAnswer)chatAnswer.textContent='';if(bubble)bubble.textContent='';if(chatForm)chatForm.hidden=true}
    chatRaw=null;chatSpoken=false;generation++;sending=false;chatOpen=false
   }
  function tableStamp(s){const r=s?.run;return JSON.stringify([r?._uiId,r?.round,r?.roundHands,r?.phase,r?.lastResult?.key,r?.lastResult?.total])}
  function preferences(s){return root.BOEmerald.tips(s?.tips)}
  function suppressAutomatic(){turnSource='manual';autoDone=true;autoVisibleMs=0;wasEligible=false}
  function gameContext(s){return root.BOEmerald?.visible(s)===true}
  function allowed(s){const model=root.BOEmerald;return !!model&&(model.presentationVisible?model.presentationVisible(s):model.visible(s))&&!root.document.hidden}
   function cardTable(s){return s?.page==='home'&&['blackjack','baccarat','high-low','poker','darts'].includes(s.section)}
   function trim(map){if(map.size>128)map.delete(map.keys().next().value)}
   function tableSpeech(s){const c=s.cardGame,key=JSON.stringify([s.identity,s.section,c?.roundId||c?.round?.id||'ready',c?.revision||0,c?.phase||'',s.language,s.gamesEnabled!==false,s.backgroundEnabled!==false,s.gameJustCompleted===true]);if(key!==gameSpeechKey){gameSpeechKey=key;let invite=false;const roundKey=JSON.stringify([s.identity,s.section,c?.roundId||c?.round?.id]);if(attentive?.completion(s)&&s.gameJustCompleted===true){if(!seenInvitations.has(roundKey)){try{seenInvitations.set(roundKey,s.backgroundEnabled!==false&&attentive.legacyKindness(s)>=120&&attentive.invitation(()=>root.crypto.getRandomValues(new Uint32Array(1))[0]))}catch(_){seenInvitations.set(roundKey,false)}trim(seenInvitations)}invite=seenInvitations.get(roundKey)}const presentation=s.gameJustCompleted===true?s:{...s,cardGame:c?{...c,dealing:true}:c};gameSpeechText=attentive?.gameSpeech(presentation,invite)||s.gameMessage||''}return gameSpeechText}
   function pointTo(entry,s){if(!entry?.target){for(const target of document.querySelectorAll('.emerald-visible-target'))target.classList.remove('emerald-visible-target');return}if(!photo||pointedKey===entry.id)return;pointedKey=entry.id;const attribute=entry.target.kind==='joker'?'data-joker-uid':'data-card',target=Array.from(document.querySelectorAll('['+attribute+']')).find(node=>node.getAttribute(attribute)===entry.target.id&&node.getClientRects().length);if(!target)return;for(const previous of document.querySelectorAll('.emerald-visible-target'))previous.classList.remove('emerald-visible-target');target.classList.add('emerald-visible-target');if(!['left','right','below'].includes(s.placement)&&attentive?.motion(s)!==false&&!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){const from=photo.getBoundingClientRect(),to=target.getBoundingClientRect();if(to.bottom>0&&to.top<root.innerHeight){const transform='translate('+(to.left+to.width/2-from.left-from.width/2)+'px,'+(to.top-from.top)+'px)';photo.animate?.([{transform:'translate(0,0)'},{transform,offset:.3},{transform,offset:.75},{transform:'translate(0,0)'}],{duration:900,easing:'ease-out'})}}}
   function speakingAllowed(s){const t=preferences(s);return allowed(s)&&!lookerMode&&!compact&&s.workshop?.silent!==true&&(t.first||t.second)}
   // A selected Looker line or real Talk reply can display without enabling
   // ambient tips, automatic rewards, or any of the original speaking gates.
   function speechDisplayAllowed(s){return speakingAllowed(s)||allowed(s)&&!compact&&s.workshop?.silent!==true&&(lookerMode||chatOpen&&chatSpoken);}
  function refresh(s){
   const game=gameContext(s),r=game?s.run:{},publicR=game?root.BOEmerald.publicRun(s):null,f=game?root.BOEmerald.frenzyInfo(s):{},t=preferences(s);
   // Digest ONLY public facts. In particular, never stringify run.hand, which
   // would read face-down rank/suit fields, or any deck/draw/seed/RNG fields.
   const key=JSON.stringify(game?[s.language,s.section,s.surveyCompletion,lookerMode,s.friendship?.fp,s.level,s.page,s.survey,s.protected,s.suspended,publicR,r._uiId,r.phase,r.money,r.target,r.score,r.hands,r.shop,r.lastResult?.name,r.lastResult?.key,r.lastResult?.chips,r.lastResult?.mult,r.lastResult?.total,s.selected,s.pet,s.capabilities,s.faucetReady,s.faucetLevel,s.passiveReady,s.xp,t,f.active,f.charge,f.required,f.meterMax]:[s.language,s.section,s.surveyCompletion,s.friendship?.fp,s.level,s.page,s.pet,t]);
   if(key!==digest){entries=root.BOEmerald.catalog(root.BO,lookerMode?{...s,looker:true}:s,t);const flavour=attentive?.flavour(s);if(flavour)entries.push({id:'kindness-flavour:'+Math.floor(attentive.kindness(s)/5),message:flavour,source:'kindness'});digest=key}
   if(current?.kind==='entry'){const fresh=entries.find(e=>e.id===current.id);current=fresh?{...fresh,kind:'entry'}:null}
   else if(current?.kind==='attention'){const fresh=attentive?.entries(s).find(e=>e.id===current.id&&(e.id!=='attentive:frenzy-active'||e.stamp===current.stamp));current=fresh?{...fresh,kind:'attention'}:null}
   else if(current?.kind==='event'&&(!game||current.stamp!==tableStamp(s)))current=null;
  }
  function begin(entry,s,at,source='automatic'){
   utterance++;current=entry;lastSpeechAt=at;nextAt=at+COOLDOWN;turnSource=source;autoDone=source!=='automatic';autoVisibleMs=0;lastObserved=at;wasEligible=speakingAllowed(s);retryAt=0;
  }
  function selectEntry(s,at,source){if(!entries.length)return false;cursor=(cursor+1)%entries.length;begin({...entries[cursor],kind:'entry'},s,at,source);return true}
  function advanceTip(s,at){if(!speakingAllowed(s)||nextAt===null||at<nextAt)return false;refresh(s);return selectEntry(s,at,'manual')}
  function stopAuto(at){if(autoUntil!==null){const ended=Math.min(at,autoUntil);autoUntil=null;autoNextAt=null;autoCooldownUntil=ended+AUTO_REST;autoWasEligible=false;suppressAutomatic()}}
  function checkContext(s,at){
   const identity=s?.identity??null,run=s?.run||null,runId=run?._uiId??null,page=s?.page??null;
   if(contextSeen&&(identity!==contextIdentity||run!==contextRun||runId!==contextRunId||page!==contextPage)){stopAuto(at);suppressAutomatic();lookerMode=false;digest='';current=null;utterance++;if(identity!==contextIdentity||runId!==contextRunId){quirks?.clear();seenAttention.clear();seenInvitations.clear();pointedKey=null}chatRaw=null;chatSpoken=false;generation++;sending=false;chatOpen=false;if(chatInput)chatInput.value='';if(chatAnswer)chatAnswer.textContent='';const send=chatForm?.querySelector('button');if(send)send.disabled=false}
   contextSeen=true;contextIdentity=identity;contextRun=run;contextRunId=runId;contextPage=page;
   if(!Number.isInteger(s?.level)||s.level<36||s.level>100)stopAuto(at);
  }
  function cycleAuto(s,at,advance=false){
   if(!autoAllowed()){stopAuto(at);return;}
   if(autoUntil===null)return;
   if(at>=autoUntil){const ended=autoUntil;stopAuto(ended);return}
   if(!speakingAllowed(s)||s.level<36||s.backgroundEnabled===false||cardTable(s)){autoWasEligible=false;return}
   if(!autoWasEligible){autoWasEligible=true;autoNextAt=Math.max(at+COOLDOWN,nextAt??0);return}
   if(autoAllowed()&&advance&&at>=autoNextAt){advanceTip(s,at);autoNextAt=at+COOLDOWN}
  }
  function toggleAuto(){if(!autoAllowed())return;let s;try{s=state()}catch(_){return}const at=now();checkContext(s,at);cycleAuto(s,at);
   if(autoUntil!==null){stopAuto(at);paint(s,at);return}
   if(!speakingAllowed(s)||s.level<36||at<autoCooldownUntil)return;refresh(s);if(!entries.length)return;
   suppressAutomatic();autoUntil=at+AUTO_DURATION;autoNextAt=Math.max(at+COOLDOWN,nextAt??0);autoWasEligible=true;paint(s,at);
  }
  function openRoadmap(){let s;try{s=state()}catch(_){return}if(!allowed(s)||s.suspended||s.level<10||s.pet?.unlocked!==true||typeof host.openRoadmap!=='function')return;return host.openRoadmap()}
   let companionDelivery=null,companionDeliveryObserver=null;
   // Watch the completion of the exact visual paint, not the catalogue, future
    // tip, accessible copy, or stale half-typed line. Chat and dock can coexist.
    const recapPaints=new WeakMap();
    function cancelRecapPaint(node){if(!node)return;recapPaints.get(node)?.observer?.disconnect();recapPaints.delete(node);}
    function publishDockRecap(node,raw,key,s,plain=false){try{
     if(typeof host.onEmeraldPublication!=='function'||!node||!raw.trim()||compact||s.workshop?.silent||s.protected)return;
    const id=JSON.stringify(['emerald-dock',s.identity,s.page,s.section,key]),previous=recapPaints.get(node);
    if(previous?.id===id&&previous.raw===raw)return;
    previous?.observer?.disconnect();
     const ticket={id,raw,observer:null},isAnswer=node===chatAnswer,leaf=plain||!quirks?node.firstChild:null;recapPaints.set(node,ticket);
     const emit=()=>{try{
     if(destroyed||recapPaints.get(node)!==ticket||root.document.hidden||compact||!node.isConnected||node.closest('[hidden],[inert]')||root.BONativeSpeech?.owns?.(node)||
       (isAnswer?node!==chatAnswer||!chatOpen||!chatSpoken||key!=='chat:'+chatTurn:node!==bubble||!!nativeBubble))return false;
      const painted=quirks&&!plain?quirks.presented?.(node,raw,key):leaf?.nodeType===3&&node.childNodes.length===1&&node.firstChild===leaf&&node.textContent===raw&&node.getClientRects().length?{node,text:raw}:null;
     if(!painted)return false;
     try{host.onEmeraldPublication(painted.node,painted.text,id)}catch(_){}
      return true;
     }catch(_){return false;}};
     if(!emit()&&typeof root.MutationObserver==='function'){
      ticket.observer=new root.MutationObserver(()=>{if(!node.isConnected||emit()){ticket.observer?.disconnect();ticket.observer=null;}});
      ticket.observer.observe(node,{subtree:true,childList:true,characterData:true});
     }
    }catch(_){/* Optional recap must never interrupt Emerald's presentation. */}}
     function deliverCompanionSpeech(node,text,id,requestKey){if(typeof host.onSpokenDelivery!=='function'||!node)return;const sourceCurrent=()=>!nativeBubble&&(node===bubble?utterance===id&&!(chatOpen&&chatSpoken):node===chatAnswer&&chatOpen&&chatSpoken&&id==='chat:'+chatTurn);if(!sourceCurrent())return;const readKey=()=>{try{return typeof host.getSpokenDeliveryContextKey==='function'?host.getSpokenDeliveryContextKey():null}catch(_){return undefined}};const contextKey=readKey();if(contextKey==null||requestKey!==undefined&&requestKey!==contextKey)return;if(companionDelivery?.node===node&&companionDelivery.text===text&&companionDelivery.id===id&&companionDelivery.contextKey===contextKey)return;companionDeliveryObserver?.disconnect();companionDeliveryObserver=null;const ticket={node,text,id,contextKey,done:false,plain:!quirks&&node.childNodes.length===1&&node.firstChild.nodeType===3?Object.freeze({node,text,id,contextKey,textNode:node.firstChild}):null};companionDelivery=ticket;const emit=()=>{if(ticket.done||companionDelivery!==ticket||!sourceCurrent()||root.document.hidden||!node.isConnected||!node.getClientRects().length||root.BONativeSpeech?.owns?.(node)||readKey()!==contextKey)return false;const presentation=quirks?quirks.presented?.(node,text,id):ticket.plain?.node===node&&ticket.plain.text===text&&ticket.plain.id===id&&ticket.plain.contextKey===contextKey&&node.childNodes.length===1&&node.firstChild===ticket.plain.textNode&&node.textContent===text?ticket.plain:null;if(!presentation||!presentation.node.isConnected||!presentation.node.getClientRects().length||root.BONativeSpeech?.owns?.(presentation.node)||presentation.node.textContent!==presentation.text)return false;try{host.onSpokenDelivery(presentation.node,presentation.text,id,contextKey)}catch(_){}ticket.done=true;return true;};if(!emit()&&typeof root.MutationObserver==='function'){const observer=new root.MutationObserver(()=>{if(emit()){observer.disconnect();if(companionDeliveryObserver===observer)companionDeliveryObserver=null;}});companionDeliveryObserver=observer;observer.observe(node,{subtree:true,childList:true,characterData:true});}}function paint(s,at){if(!bubble)return;const t=preferences(s),silent=s.workshop?.silent===true,name=s.pet?.unlocked?root.BOEmeraldPortrait.name(s.pet.level,s.level,s.petRankTier):root.BOEmerald.displayName(s.level);
   const next=_aux("aux.emerald.ui.84c3ce0bf9e4","{value1} · next tip",{value1:(name)});if(nextButton.textContent!==next)nextButton.textContent=next;
   if(chatForm){const label=chatForm.querySelector('label'),text=_aux("aux.emerald.ui.b12d1e0f8a83","Ask {value1} about Balatro",{value1:(name)});if(label.textContent!==text)label.textContent=text}
   const tableMessage=cardTable(s)?tableSpeech(s):'';
   const message=cardTable(s)?(current?.kind==='attention'?current.message+(s.gameJustCompleted===true&&attentive?.completion(s)?' '+tableMessage:''):tableMessage):lookerMode?(entries[0]?.message||_aux("aux.emerald.ui.734ea89b5281","Looker Mode only compares fully visible cards in your current playable hand.")):!t.first&&!t.second?_aux("aux.emerald.ui.8a427667488a","Tips are paused. Choose 1st tips, 2nd tips, or both."):current?.message||(gameContext(s)?_aux("aux.emerald.ui.cf817f2e8fda","I’ll check the current table before my next tip."):_aux("aux.emerald.ui.a79ec42f931f","I’m here while you explore. Choose the next tip when you’re ready."));
   if(lookerButton){lookerButton.hidden=!gameContext(s);lookerButton.disabled=silent;{const text=lookerMode?_aux("aux.emerald.ui.c6e9a2e83b70","Looker Mode · On"):_aux("aux.emerald.ui.030cd491bbd6","Looker Mode");if(lookerButton.textContent!==text)lookerButton.textContent=text;}lookerButton.setAttribute('aria-pressed',String(lookerMode))}
     const bubbleWasHidden=bubble.hidden,chatWasHidden=chatForm?.hidden;bubble.hidden=compact||silent;stage.classList.toggle('emerald-compact',compact);stage.classList.toggle('emerald-working',silent);stage.setAttribute('aria-label',silent?_aux("aux.emerald.ui.88fdc3858ede","{value1} is working silently on your card",{value1:(name)}):_aux("aux.emerald.ui.2c77bcf64382","{value1} game companion",{value1:(name)}));
   if(nextButton){const remaining=nextAt===null?COOLDOWN:Math.max(0,nextAt-at);nextButton.disabled=silent||compact||!entries.length||remaining>0;nextButton.title=remaining>0?_aux("aux.emerald.ui.2c2156b41aec","This speech lasts ten seconds. Next tip in {value1}s.",{value1:(Math.ceil(remaining/1000))}):_aux("aux.emerald.ui.2f779cacb077","Browse tips only — no extra gift rolls");nextButton.setAttribute('aria-disabled',String(nextButton.disabled))}
   for(const name of ['first',"second"]){const b=controls?.querySelector('[data-emerald-tips="'+name+'"]');if(b){b.setAttribute('aria-pressed',String(t[name]));b.disabled=prefPending||!gameContext(s)}}
   if(quietButton){{const text=compact?_aux("aux.emerald.ui.754e196536fe","Show tips"):_aux("aux.emerald.ui.c0ebb7d6b693","Quiet");if(quietButton.textContent!==text)quietButton.textContent=text;}quietButton.setAttribute('aria-pressed',String(compact))}
   if(talkButton){talkButton.disabled=silent||lookerMode||!gameContext(s);talkButton.setAttribute('aria-expanded',String(chatOpen&&gameContext(s)))}
    if(chatForm)chatForm.hidden=!chatOpen||silent||!gameContext(s);
    if(bubbleWasHidden!==bubble.hidden||chatWasHidden!==chatForm?.hidden)host.onEmeraldGateChange?.();
   // Choose only after visibility is set. Keep the native begin identity outside
   // refreshed catalog entries; reopening/rerendering is not another utterance.
   const nativeCurrent=nativeBubble&&nativeBubble.utterance===utterance&&nativeBubble.stamp===nativeStamp(s);
   if(nativeCurrent){if(bubble.textContent!==nativeBubble.text)bubble.textContent=nativeBubble.text;pointTo(null,s)}else{nativeBubble=null;
   const raw=speechText(message,s),key=cardTable(s)?'table:'+gameSpeechKey+':'+(current?.kind==='attention'?current.id:'game'):lookerMode?'looker:'+lookerTurn+':'+tableStamp(s)+':'+(entries[0]?.id||'fallback'):'speech:'+utterance+':'+(current?'current':'fallback');
    if(cardTable(s)||t.first||t.second){// The requested cheer is exact: bypass random text quirks, not the typewriter.
      if(quirks)quirks.paint(bubble,raw,key,['attentive:frenzy-active','second:frenzy-active'].includes(current?.id)?5:s.level);else if(bubble.textContent!==raw)bubble.textContent=raw;publishDockRecap(bubble,raw,key,s)}else if(lookerMode){if(bubble.textContent!==raw)bubble.textContent=raw;publishDockRecap(bubble,raw,key,s,true)}else{cancelRecapPaint(bubble);if(bubble.textContent!==raw)bubble.textContent=raw;}pointTo(current,s);}
   speechDuration(bubble,s,nativeCurrent||!quirks||!t.first&&!t.second?{ms:0}:quirks.estimate(bubble));
   paintAnswer(s);
   if(autoButton){autoButton.hidden=!autoAllowed();const active=autoUntil!==null,rest=Math.max(0,autoCooldownUntil-at),remaining=active?Math.ceil((autoUntil-at)/1000):0;autoButton.textContent=active?_aux("aux.emerald.ui.a2343f19deb7","Auto Speak · {value1}{value2}s",{value1:(speakingAllowed(s)?'Stop ':'Paused · Stop '),value2:(remaining)}):rest>0?_aux("aux.emerald.ui.2a62a85a8a7d","Auto Speak · cooldown {value1}s",{value1:(Math.ceil(rest/1000))}):_aux("aux.emerald.ui.d1378b7a864d","Auto Speak");autoButton.disabled=!active&&(rest>0||!speakingAllowed(s)||!entries.length);autoButton.setAttribute('aria-pressed',String(active));_auxSetAttribute(autoButton,"title","aux.emerald.ui.a59ae4dc9c47","Auto Next every 10 seconds for 5 minutes, then 1 minute cooldown. Pauses when unavailable; the elapsed window still ends. No voice, chat or extra gifts. This tab only: reloading cancels.")}
  }
  function updateFrenzy(s){const zap=s?.frenzy?.origin==='charge',dialga=s?.frenzy?.origin==='dialga',visible=s&&s.page==='game'&&s.run&&Number.isInteger(s.level)&&(s.level>=33||zap||dialga)&&!s.protected&&!s.survey&&!root.document.hidden&&(!s.suspended||root.BOEmerald?.scoringFrenzyVisible?.(s)||(zap||dialga)&&s.scoringAnimation&&s.motion!==false),active=visible&&s.frenzy?.active===true;
   if(!visible){releaseNotice();meter?.remove();meter=null}
   else{const parent=document.querySelector('#app .table-column')||document.querySelector('#app');if(parent){
    if(!meter?.isConnected){meter=document.createElement('section');meter.id='frenzy-meter';meter.className='frenzy-meter';meter.setAttribute('aria-label',_aux("aux.emerald.ui.aec207536a4d","Frenzy scoring-card charge"));meter.innerHTML=("<div class=\"frenzy-title\""+" data-i18n=\"aux.emerald.ui.f41db4a2359f\""+">"+_auxEsc(_aux("aux.emerald.ui.f41db4a2359f","FRENZY"))+"</div><div class=\"frenzy-track\" role=\"progressbar\" aria-label=\""+_auxAttribute("aria-label","\"","aux.emerald.ui.7da0d3597416","Frenzy scored cards")+"\" aria-valuemin=\"0\"><span class=\"frenzy-fill\"></span></div><div class=\"frenzy-count\"></div>");parent.prepend(meter)}
    const f=zap||dialga?s.frenzy:root.BOEmerald.frenzyInfo(s),track=meter.querySelector('.frenzy-track'),value=Math.max(0,Math.min(f.meterMax,f.meter));
    meter.classList.toggle('is-active',f.active);meter.querySelector('.frenzy-title').textContent=f.active?_aux("aux.emerald.ui.30b9b00d5d3e","FRENZY!!! · +50% Mult"):_aux("aux.emerald.ui.f41db4a2359f","FRENZY");meter.querySelector('.frenzy-fill').style.width=(100*value/f.meterMax)+'%';track.setAttribute('aria-valuemax',String(f.meterMax));track.setAttribute('aria-valuenow',String(Math.round(value)));track.setAttribute('aria-valuetext',f.active?_aux("aux.emerald.ui.9ad8041f1859","Frenzy active, {value1} seconds remaining",{value1:((f.remainingMs/1000).toFixed(1))}):_aux("aux.emerald.ui.a81c85269b95","{value1} of {value2} scored cards",{value1:(f.charge),value2:(f.required)}));meter.querySelector('.frenzy-count').textContent=f.active?_aux("aux.emerald.ui.8b7076d5c37d","{value1}/{value2} · {value3}s · rainbow rush",{value1:(Math.round(value)),value2:(f.meterMax),value3:((f.remainingMs/1000).toFixed(1))}):_aux("aux.emerald.ui.04c44a00c88e","{value1}/{value2} scored cards",{value1:(f.charge),value2:(f.required)});
    if(zap){
       if(meter.dataset.origin!=='charge'){meter.dataset.origin='charge';track.setAttribute('data-i18n-skip','');track.removeAttribute('data-i18n-aria-label');track.setAttribute('aria-label','Electrical Frenzy Charge');}
       const charge=value.toFixed(1),seconds=(f.remainingMs/1000).toFixed(1);track.setAttribute('aria-valuenow',String(value));track.setAttribute('aria-valuetext',charge+' of 100 Charge, '+seconds+' seconds remaining');meter.querySelector('.frenzy-count').textContent=charge+' / 100 Charge · '+seconds+'s';
      }else if(meter.dataset.origin==='charge'){delete meter.dataset.origin;track.removeAttribute('data-i18n-skip');_auxSetAttribute(track,'aria-label','aux.emerald.ui.7da0d3597416','Frenzy scored cards');}
      const notice=document.querySelector('#faucet-ready-notice');if(notice){notice.classList.add('frenzy-inline-notice');if(notice.parentNode!==meter)meter.append(notice)}
   }}
   document.body.classList.toggle('frenzy-active',!!active);document.body.classList.toggle('frenzy-motion-off',s?.motion===false);if(active!==lastFrenzy){lastFrenzy=!!active;host.frenzyChanged?.(!!active)}
  }
  function button(text,handler){const b=document.createElement('button');b.type='button';b.textContent=text;if(handler)b.addEventListener('click',function(event){if(b.disabled)return;const command=()=>handler.call(this,event);return root.BONativePlayerXP?root.BONativePlayerXP.handle(event,command,{owner:'emerald-ui',sourceWindow:root}):command();});return b}
  function changeTips(name){let s;try{s=state()}catch(_){return}if(!allowed(s)||!gameContext(s)||prefPending||typeof host.setTips!=='function')return;
   const next=preferences(s);next[name]=!next[name];prefPending=true;suppressAutomatic();paint(s,now());
   function done(result){prefPending=false;if(destroyed)return;if(result?.ok!==true&&chatAnswer)answer(result?.reason||'Tip preferences were not saved. Keep your current save.');update()}
   try{const result=host.setTips(next);if(result&&typeof result.then==='function')return result.then(done,error=>done({ok:false,reason:error.message}));return done(result)}catch(error){done({ok:false,reason:error.message})}
  }
  function createChat(){
   chatForm=document.createElement('form');chatForm.id='emerald-chat-form';chatForm.className='emerald-chat';chatForm.hidden=true;
   const note=document.createElement('p');note.className='emerald-chat-note';_auxSetText(note,"aux.emerald.ui.bdbff79fb716","Offline local rules, not online AI. No questions leave this device. No swearing: the whole game is banned on this browser for 3 calendar months. All saves are kept; this is not an account/server ban.");
   const label=document.createElement('label');label.htmlFor='emerald-chat-input';_auxSetText(label,"aux.emerald.ui.a8aee4fa7f45","Ask a green beetle about Balatro");
   chatInput=document.createElement('input');chatInput.id='emerald-chat-input';chatInput.name='emerald-question';chatInput.type='text';chatInput.maxLength=240;chatInput.autocomplete='off';chatInput.required=true;_auxSetAttribute(chatInput,"placeholder","aux.emerald.ui.21150783779b","How does Mult work?");
   const send=button(_aux("aux.emerald.ui.f6f4688ff23d","Send"));send.type='submit';chatAnswer=document.createElement('p');chatAnswer.id='emerald-chat-answer';chatAnswer.setAttribute('role','status');chatAnswer.setAttribute('aria-live','polite');chatForm.append(note,label,chatInput,send,chatAnswer);
   async function submitChat(text){let s;try{s=state()}catch(_){return}if(sending||!allowed(s)||!gameContext(s)||s.workshop?.silent)return;
    suppressAutomatic();if(typeof host.sendChat!=='function'){answer(_aux("aux.emerald.ui.6178151b6f5f","The guarded local game chat is unavailable. Keep all game files together."));return}
    if(!text.trim()||text.length>240){answer(_aux("aux.emerald.ui.fff56c1f49c9","Ask one Balatro question, using 1–240 characters."));return}
    const token=generation,runId=s.run._uiId,requestSpeechContext=host.getSpokenDeliveryContextKey?.()??null;sending=true;send.disabled=true;
    try{const result=await host.sendChat(text);if(destroyed||generation!==token||state()?.run?._uiId!==runId)return;chatSpeechContext=requestSpeechContext;answer(result?.message||result?.reason||_aux("aux.emerald.ui.889fb169a9c4","No answer was committed. Your saves are unchanged."),result?.ok===true&&typeof result.message==='string');paintAnswer(state());if(result?.ok)chatInput.value=''}catch(error){if(generation===token&&chatAnswer){answer(error.message||_aux("aux.emerald.ui.561b0a986386","The guarded game chat is unavailable."));paintAnswer(state())}}finally{if(generation===token){sending=false;send.disabled=false}}
   }
   send.addEventListener('click',event=>{if(send.disabled||!chatForm.checkValidity())return;event.preventDefault();const text=chatInput.value,command=()=>submitChat(text);return root.BONativePlayerXP?root.BONativePlayerXP.handle(event,command,{owner:'emerald-ui:chat',sourceWindow:root}):command();});
   chatForm.addEventListener('submit',event=>{event.preventDefault();return submitChat(chatInput.value);});
  }
  function createStage(parent,s){
   remove();stage=document.createElement('section');stage.id='emerald-companion';stage.className='emerald-stage';group=document.createElement('div');group.className='emerald-group';bubble=document.createElement('p');bubble.className='emerald-bubble';bubble.setAttribute('role','status');bubble.setAttribute('aria-live','polite');
    photo=root.BOEmeraldPortrait.create(document,s.pet?.unlocked?s.pet.level:0,s.level,'',s.petRankTier);controls=document.createElement('div');controls.className='emerald-controls';
   nextButton=button(_aux("aux.emerald.ui.f76da73e7a73","a green beetle · next tip"),()=>{let live;try{live=state()}catch(_){return}const at=now();if(advanceTip(live,at))paint(live,at)});nextButton.dataset.emeraldNext='';
   quietButton=button(compact?_aux("aux.emerald.ui.754e196536fe","Show tips"):_aux("aux.emerald.ui.c0ebb7d6b693","Quiet"),async()=>{if(storyChoicePending)return;let live;try{live=state()}catch(_){return}const wanted=!compact;if(live?.quietStory?.enabled){storyChoicePending=true;try{const result=await host.storyChoice?.(wanted?'quiet':'unquiet');if(result?.ok!==true)return;}finally{storyChoicePending=false;}}compact=wanted;if(compact)suppressAutomatic();update()});quietButton.dataset.emeraldQuiet='';
   const first=button(_aux("aux.emerald.ui.c97df97bd7b2","1st tips"),()=>changeTips('first')),second=button(_aux("aux.emerald.ui.4fdd92680f1c","2nd tips"),()=>changeTips("second"));first.dataset.emeraldTips='first';second.dataset.emeraldTips='second';
   talkButton=button(_aux("aux.emerald.ui.449f5a775762","Talk"),()=>{let live;try{live=state()}catch(_){return}if(!allowed(live)||!gameContext(live)||live.workshop?.silent)return;suppressAutomatic();chatOpen=!chatOpen;paint(live,now());if(chatOpen)chatInput?.focus()});talkButton.dataset.emeraldTalk='';talkButton.setAttribute('aria-controls','emerald-chat-form');
   lookerButton=button(_aux("aux.emerald.ui.030cd491bbd6","Looker Mode"),async()=>{if(storyChoicePending)return;let live;try{live=state()}catch(_){return}if(!allowed(live)||!gameContext(live)||live.workshop?.silent)return;const wanted=!lookerMode;if(live?.quietStory?.enabled){storyChoicePending=true;try{const result=await host.storyChoice?.('looker');if(result?.ok!==true)return;live=state();}finally{storyChoicePending=false;}}const at=now();stopAuto(at);suppressAutomatic();lookerMode=wanted;lookerTurn++;compact=false;chatOpen=false;current=null;digest='';refresh(live);if(!lookerMode&&entries[0])begin({...entries[0],kind:'entry'},live,at,'manual');update()});lookerButton.dataset.emeraldLooker='';
   controls.append(nextButton,quietButton,first,second,talkButton,lookerButton);createChat();group.append(bubble,photo);if(!cardTable(s))group.append(controls,chatForm);stage.dataset.cardTable=String(cardTable(s));stage.append(group);parent.append(stage);
  }
  function updateLevel(s){const caps=s.capabilities||{},pet=s.pet,enhanced=s.level>=36&&!cardTable(s),canRoadmap=typeof host.openRoadmap==='function',photoRoadmap=canRoadmap&&s.level>=10&&pet?.unlocked===true;
    const portrait=root.BOEmeraldPortrait,evolved=pet?.unlocked&&portrait.evolved(pet.level,s.level,s.petRankTier);
    portrait.update(photo,pet?.unlocked?pet.level:0,s.level,s.petRankTier);
   const positioned=['left','right','below'].includes(s.placement);stage.dataset.placement=positioned?s.placement:'below';stage.classList.toggle('emerald-positioned',positioned);const home=document.querySelector('#app'),grid=s.page==='game'&&root.matchMedia?.('(min-width: 1280px)')?.matches?home?.querySelector(':scope > .game-grid'):null,target=positioned&&s.placement!=='below'&&grid?grid:home;if(target&&stage.parentElement!==target)target.append(stage);stage.classList.toggle('emerald-following',!positioned&&(attentive?attentive.following(s):s.following===true&&pet?.level>=5));stage.classList.toggle('emerald-motion-off',attentive?attentive.motion(s)===false:s.motion===false);stage.dataset.kindnessMode=s.friendship?.nicenessMode||'total-credit-v1';stage.dataset.kindness=String(attentive?.kindness(s)??0);stage.classList.toggle('emerald-aura',s.level>=10&&caps.greenAura===true);stage.classList.toggle('emerald-rich-green',s.level>=38);stageStyle('--emerald-scale',s.level>=10&&caps.photoScale||1);stageStyle('--emerald-speed',s.level>=10&&caps.movementSpeed||1);stage.dataset.emeraldLevel=String(pet?.level??0);stage.dataset.position=['bob','glide','corner'][Math.floor(now()/24000)%3];
   if(photoRoadmap){
     if(!photoLink){photoLink=button('',openRoadmap);photoLink.className='emerald-photo-link';photoLink.dataset.emeraldRoadmap='photo';group.insertBefore(photoLink,photo);photoLink.append(photo);photoLink.addEventListener('pointerenter',()=>reactToPortrait('portrait'));photoLink.addEventListener('focus',()=>reactToPortrait('portrait-focus'))}
     photoLink.disabled=!canRoadmap||s.suspended===true;
     if(evolved){const label=portrait.roadmapLabel(portrait.label(pet.level,s.level,s.petRankTier));if(photoLink.getAttribute('aria-label')!==label)photoLink.setAttribute('aria-label',label);if(photoLink.title!==label)photoLink.title=label;photoLink.removeAttribute('data-i18n-title');}
     else{photoLink.setAttribute('aria-label',_aux("aux.emerald.ui.1fdf58451a58","Emerald Level {value1}, view Emerald’s level roadmap",{value1:(pet?.level??0)}));_auxSetAttribute(photoLink,"title","aux.emerald.ui.676b0150dfa6","View Emerald’s own levels and upgrades");}
    }else if(photoLink){group.insertBefore(photo,photoLink);photoLink.remove();photoLink=null}
    if(enhanced){
     if(!autoButton){autoButton=button(_aux("aux.emerald.ui.d1378b7a864d","Auto Speak"),toggleAuto);autoButton.dataset.emeraldAuto='';controls.append(autoButton)}
   }else{autoButton?.remove();autoButton=null}
   if(s.level>=10&&pet?.unlocked){
    if(levelBar&&((levelBar.tagName==="BUTTON")!==enhanced)){levelBar.remove();levelBar=null}
    if(!levelBar){levelBar=enhanced?button('',openRoadmap):document.createElement('section');levelBar.className='emerald-level-bar';if(enhanced)levelBar.dataset.emeraldRoadmap='progress';levelBar.innerHTML=("<span class=\"emerald-level-label\"></span><span class=\"emerald-level-track\" role=\"progressbar\" aria-label=\""+_auxAttribute("aria-label","\"","emerald.gbedxp.progress","Emerald GBedXP progress")+"\" aria-valuemin=\"0\"><span class=\"emerald-level-fill\"></span></span>");group.insertBefore(levelBar,controls.parentNode===group?controls:null)}
    let interval=null;try{interval=root.BOEmeraldRoadmap.interval(pet)}catch(_){}const percent=interval?.percent??0;let progressAvailable=!!interval,label=_aux("emerald.gbedxp.short","Emerald E{value1} · {value2}",{value1:(pet.level),value2:(pet.max?'MAX':pet.earnedXP+'/'+pet.nextXP+' GBedXP')});
    try{label=root.BOEmeraldRoadmap.label(pet,s.declaredEmeraldWins||0)}catch(_){label=_aux("aux.emerald.ui.006519d1dfcc","Emerald progress is unavailable.");progressAvailable=false}
    const levelLabel=levelBar.querySelector('.emerald-level-label');if(levelLabel.textContent!==label)levelLabel.textContent=label;
    if(enhanced){levelBar.disabled=!canRoadmap||!progressAvailable||s.suspended===true;levelBar.setAttribute('aria-label',label+'. View Emerald’s level roadmap')}
    const track=levelBar.querySelector('.emerald-level-track');track.hidden=!progressAvailable;track.style.display=progressAvailable?'':'none';track.setAttribute('aria-valuemax',String(interval?.max??1));track.setAttribute('aria-valuenow',String(interval?.value??0));track.setAttribute('aria-valuetext',interval?.text||label);track.setAttribute('aria-label',_aux('emerald.gbedxp.progress','Emerald GBedXP progress'));levelBar.querySelector('.emerald-level-fill').style.width=percent+'%';
   }else{levelBar?.remove();levelBar=null}
   if(s.level>=10&&pet?.unlocked&&pet.level>=5&&s.friendship&&levelBar){if(!friendshipBar){friendshipBar=document.createElement('section');friendshipBar.className='emerald-level-bar emerald-friendship-bar';friendshipBar.innerHTML=("<span class=\"emerald-friendship-label\"></span><span class=\"emerald-level-track\" role=\"progressbar\" aria-label=\""+_auxAttribute("aria-label","\"","aux.emerald.ui.c1d8fdb7ff16","Emerald friendship points")+"\" aria-valuemin=\"0\"><span class=\"emerald-level-fill\"></span></span>");group.insertBefore(friendshipBar,levelBar)}const f=s.friendship;const kindnessLabel=attentive?.friendshipLabel(s),label=kindnessLabel?.label||('Friendship Lv'+f.level+' · '+f.fp+'/'+f.required+' FP');friendshipBar.title=kindnessLabel?.title||'';const text=friendshipBar.querySelector('.emerald-friendship-label');if(text.textContent!==label)text.textContent=label;const track=friendshipBar.querySelector('.emerald-level-track');track.setAttribute('aria-valuemax',String(f.required));track.setAttribute('aria-valuenow',String(f.fp));track.setAttribute('aria-valuetext',label);friendshipBar.querySelector('.emerald-level-fill').style.width=f.percent+'%'}else{friendshipBar?.remove();friendshipBar=null}
   if(gameContext(s)&&s.level>=10&&caps.workshop){if(!workshopButton){workshopButton=button(_aux("aux.emerald.ui.73092281f9a1","Give Emerald a card"));workshopButton.dataset.emeraldAction='open-workshop';controls.append(workshopButton)}const w=s.workshop;workshopButton.disabled=s.run.phase!=='shop';workshopButton.textContent=w?.silent?_aux("aux.emerald.ui.cb6a771bd776","Working silently · {value1}s",{value1:(Math.ceil(w.workRemainingMs/1000))}):w?.ready?_aux("aux.emerald.ui.3189c1f06b9f","Collect upgraded card"):w?.cooldownRemainingMs>0?_aux("aux.emerald.ui.bea5e2db639a","Workshop cooldown · {value1}s",{value1:(Math.ceil(w.cooldownRemainingMs/1000))}):_aux("aux.emerald.ui.73092281f9a1","Give Emerald a card");_auxSetAttribute(workshopButton,"title","aux.emerald.ui.e9a55057b5a1","Give or collect in the shop of this run")}else{workshopButton?.remove();workshopButton=null}
  }
  function observe(s,at){const eligible=autoAllowed()&&s.backgroundEnabled!==false&&gameContext(s)&&speakingAllowed(s)&&!!current,delta=lastObserved===null||at-lastObserved>1000?0:Math.max(0,at-lastObserved);if(eligible&&wasEligible&&turnSource==='automatic'&&!autoDone)autoVisibleMs+=delta;lastObserved=at;wasEligible=eligible}
  function automatic(s,at){if(s.backgroundEnabled===false||!gameContext(s)||!speakingAllowed(s)||autoAllowed()&&!current)return;
   if(autoAllowed()&&turnSource==='automatic'&&!autoDone&&autoVisibleMs>=COOLDOWN&&at>=retryAt){
    // Exactly one opportunity belonging to THIS automatically begun utterance.
    // Keeping the same line, idling, manual turns or toggles cannot renew it.
    if(s.level<10||!s.capabilities?.speedGift)autoDone=true;
    else{let result;try{result=host.automaticSpeech?.()}catch(_){result=null}if(result?.ok){autoDone=true;if(result.message){utterance++;current={message:result.message,kind:'event',stamp:tableStamp(s)}}}else retryAt=at+1000}
   }
   if(at>=nextAt&&preferences(s).first){let message;try{message=host.takeEvent?.()}catch(_){message=null}if(typeof message==='string'&&message)begin({message,kind:'event',stamp:tableStamp(s)},s,at,autoAllowed()?'automatic':'manual')}
  }
  function update(force=true){if(destroyed)return;syncTimer();const at=now();
    if(!panelAllowed()){
     if(!dormant){dormant=true;if(current?.kind!=='event'&&(turnSource==='automatic'||turnSource==='attentive'))current=null;stopAuto(at);suppressAutomatic();autoWasEligible=false;latestState=null;fskPanel.clear();hadJob=false;remove();quirks?.clear();companionDeliveryObserver?.disconnect();companionDeliveryObserver=null;companionDelivery=null;}
     updateProtected();return;
    }
    if(away)return;
    dormant=false;
    if(!autoAllowed()&&(turnSource==='automatic'||turnSource==='attentive')){if(current?.kind!=='event')current=null;suppressAutomatic();}
    let s;try{s=state()}catch(_){s=null}latestState=s;if(fskPanel.update(s)){remove();wasEligible=false;autoWasEligible=false;lastObserved=at;return;}const storyStamp=s?.quietStory?s.quietStory.id+':'+s.quietStory.seq+':'+s.quietStory.quiet:null;if(storyStamp!==storyCompactStamp){if(s?.quietStory)compact=s.quietStory.quiet===true;storyCompactStamp=storyStamp;}checkContext(s,at);if(root.BOEmerald)cycleAuto(s,at);
   if(root.BOEmerald)updateFrenzy(s);
   // These five are Emerald's own tables: their single playing portrait owns speech.
   // Keep all personal Balatro placement/following/automatic-speech state untouched.
    if(cardTable(s)){if(stage){stage.dataset.cardTable='true';if(!stageDetached)remove(true)}updateReactions(s);wasEligible=false;autoWasEligible=false;lastObserved=at;return}
   if(!allowed(s)||!document.querySelector('#app')||!root.BOEmeraldAsset){if(stage&&!stageDetached)remove(true);wasEligible=false;autoWasEligible=false;lastObserved=at;return}
   refresh(s);
   if(nextAt===null&&(!gameContext(s)||autoAllowed())){cursor=0;const first=entries[0];if(first)begin({...first,kind:'entry'},s,at,gameContext(s)?'automatic':'manual');else{nextAt=at+COOLDOWN;lastSpeechAt=at}}
   if(nextAt===null){nextAt=at+COOLDOWN;lastSpeechAt=at;}
    if(autoAllowed()&&gameContext(s)&&!greeted&&preferences(s).first&&s.capabilities?.welcome){greeted=true;let greeting;try{greeting=host.welcome?.()}catch(_){}if(greeting&&turnSource!=='manual')begin({message:greeting,kind:'event',stamp:tableStamp(s)},s,at,'automatic')}
      if(stage){stage.dataset.cardTable=String(cardTable(s));if(!stage.isConnected){const parent=document.querySelector('#app');if(parent)parent.append(stage);}stageDetached=false;}
     else if(!stage)createStage(document.querySelector('#app'),s);
    if(autoAllowed()&&speakingAllowed(s)){const candidates=attentive?.entries(s)||[],fresh=candidates.find(e=>!seenAttention.has(e.id+':'+(e.stamp||'')));if(fresh&&(turnSource!=='attentive'||!current||fresh.priority>(current.priority||0))){seenAttention.set(fresh.id+':'+(fresh.stamp||''),true);trim(seenAttention);begin({...fresh,kind:'attention'},s,at,'attentive')}else if(current?.kind==='attention'&&nextAt!==null&&at>=nextAt){current=null;turnSource='manual';autoDone=true}}
   updateLevel(s);updateReactions(s);observe(s,at);if(!force)automatic(s,at);cycleAuto(s,at,!force);
   paint(s,at);
  }
  /* A paint from the app's render path only has to repaint the panel when the
   * panel's own 100 ms tick is not already going to: that tick repaints strictly
   * more (it also runs the automatic-speech pass), so a live timer means the
   * render-time call is pure duplication. Without a timer the call still paints
   * immediately, exactly as before. */
  function updateOnRender(){if(destroyed)return;if(timer!==null)return;update()}
  function resized(){update()}
   function playingAttention(event){const target=event.target?.closest?.('[data-playing-portrait="true"]');if(!target||target.contains(event.relatedTarget))return;reactToPortrait(event.type==='focusin'?'portrait-focus':'portrait');}
  
  function visibilityChanged(){lastObserved=now();if(document.hidden){autoWasEligible=false;cancelReaction();}if(!panelAllowed()){update();return;}try{const s=state();wasEligible=!destroyed&&gameContext(s)&&speakingAllowed(s);}catch(_){wasEligible=false;}}
  function pagehide(event){cancelReaction();stopAuto(now());lastObserved=null;wasEligible=false;away=true;stopTimer();syncListeners(false)}
  root.addEventListener('pagehide',pagehide);const pageshow=()=>{away=false;update();};root.addEventListener('pageshow',pageshow);update();
  return Object.freeze({update,updateOnRender,updateProtected,admitNativeSpeech,destroy(){destroyed=true;fskPanel.clear();syncListeners(false);stopAuto(now());stopTimer();root.removeEventListener('pageshow',pageshow);root.removeEventListener('pagehide',pagehide);remove();releaseNotice();meter?.remove();document.body.classList.remove('frenzy-active','frenzy-motion-off')},status(){return {visible:!!stage?.isConnected,messages:entries.map(e=>e.message),compact,lookerMode,nextAt,lastSpeechAt,turnSource,automaticOpportunityDone:autoDone,tips:latestState?preferences(latestState):root.BOEmerald.tips(),chatOpen,autoSpeak:{active:autoUntil!==null,until:autoUntil,nextAt:autoNextAt,cooldownUntil:autoCooldownUntil,paused:autoUntil!==null&&(!latestState||!speakingAllowed(latestState))}}}});
 }
 root.BOEmeraldUI=Object.freeze({mount});
})(window);
