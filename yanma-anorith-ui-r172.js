(function(g){'use strict';
 const Y=()=>{const y=g.BOYanmaAnorith;if(!y)throw Error('Validated companion model unavailable');return y;};
 const percentText=n=>n.toFixed(2).replace(/\.00$/,'').replace(/(\.\d)0$/,'$1')+'%';
 const numText=(v,o)=>{const H=g.BOI18nAuthored;return H&&typeof H.numberText==='function'?H.numberText(String(v),o):String(v)};
 const ABILITIES=Object.freeze(['Manual clear-step explanations of Emerald’s current visible speech.','Automatic clear-step explanations can be enabled.','Hand-start eligibility: each eligible physical scored effective Club trigger gains +2 permanent Chips. Debuffed and Stone cards are excluded; previews never grant Chips.','Optional visible-screen inactivity tips can be enabled.','Optional two-character fiction chat, up to five minutes; no progress or rewards.','Yanma can explain the current table or shop without changing anything and types at least 1.5× as fast.','Yanmega identity and 3× typing (also available from Invincible Player Rank). This is one evolution, not a second or stacked bonus.','After scoring, each distinct printed Club that scored gains another +5 permanent Chips once, even with retriggers. The Lv3 bonus is unchanged.']);
 const costTable=form=>form==='yanma'?Y().YANMA_THRESHOLDS:Y().THRESHOLDS;
 const units=form=>form==='yanma'?'YXP':'XP';
 const translated=(key,fallback,params)=>{const text=g.BOTranslation?.t?.(key,params);return typeof text==='string'&&text!==key?text:fallback;};
 function identity(state,form,tier){const native=Y().identity(state,form);return form==='yanma'&&native.level<7&&Number.isInteger(tier)&&tier>=13&&tier<=19?{...native,name:'Yanmega',portrait:'yanmega-portrait.jpg',rate:3}:native;}
 function xpProgress(s){const {level,xpCenti}=Y().meter(s),table=costTable(s.form),cap=table.length,capped=level===cap,max=capped?1:table[level],value=capped?1:Math.min(xpCenti,max),percent=capped?100:Math.floor(value/max*10000+1e-8)/100;
  const label=capped?'Lv'+cap+' / '+cap+' · MAX · 100%':'Lv'+level+' / '+cap+' · '+(xpCenti/100).toLocaleString('en-US',{maximumFractionDigits:2})+'/'+(max/100).toLocaleString('en-US')+' '+units(s.form)+' · '+(xpCenti>=max?'Next qualifying trigger reaches Lv'+(level+1):percentText(percent)+' to Lv'+(level+1));return Object.freeze({max,value,percent,text:label});}
 function roadmap(s,{level,name}=Y().identity(s)){const t=costTable(s.form),unit=units(s.form);return '<p>'+name+' has its own Lv1–'+t.length+' roadmap. Available at Player Level 9. Each native qualifying scored trigger of ranks 2, 3, 6 or 8 grants 0.33 '+unit+'. XP resets to 0 on each level-up; costs are per level, not cumulative. Switching form preserves both meters and costs 100 coins.</p><ol>'+ABILITIES.slice(0,t.length).map((text,i)=>'<li data-yac-roadmap-level="'+(i+1)+'" data-yac-unlocked="'+(i+1<=level)+'"'+(level===i+1?' aria-current="step"':'')+'><h3>Lv'+(i+1)+' — '+(level===i+1?'Current level':level>i+1?'Unlocked':'Locked')+'</h3><p>'+(i===0?'Player Level 9 unlock':(t[i]/100).toLocaleString('en-US')+' '+unit+' earned during Lv'+i)+'</p><p>'+(i===6?translated('uiC.companion.yanmegaRoadmap',text):text)+'</p></li>').join('')+'</ol>';}
 function describe(profile,tier=1){const s=Y().read(profile);if(!s)return{unlocked:false};const p=Y().preferences(s),d=identity(s,s.form,tier),family=s.form==='yanma'?d:identity(s,'yanma',tier),{level}=d;return{unlocked:true,progress:xpProgress(s),roadmap:roadmap(s,d),form:s.form,...d,family,xpCenti:Y().meter(s).xpCenti,coinsHalf:profile.progression.coinsHalf,autoSimplify:p.autoSimplify,inactivityTips:p.inactivityTips,canAutoSimplify:level>=2,canSimplify:level>=1,canInactivityTips:level>=4,canChat:level>=5,canHelp:s.form==='yanma'&&level>=6};}
 function restate(utterance,contextKey){if(!(utterance&&utterance.kind==='emerald'&&typeof utterance.id==='string'&&utterance.contextKey===contextKey&&typeof utterance.text==='string'&&utterance.text.length))return null;let text=utterance.text;for(const [phrase,word]of [['in order to','to'],['keep in mind that','remember:'],['at the present time','now'],['in addition','also'],['approximately','about'],['prior to','before'],['subsequently','then']])text=text.replace(new RegExp('\\b'+phrase+'\\b','gi'),match=>match[0]===match[0].toUpperCase()?word[0].toUpperCase()+word.slice(1):word);const parts=text.split(/(?<=[.!?;])[ \t]+/u);return parts.length>1&&(text!==utterance.text||(/\b(?:choose|select|pick)\b/i.test(text)&&text.includes(',')))?parts.join('\n'):text;}
 // Condense only published words. No parsing magnitudes or deriving missing scores.
 const scoreToken='([−+\\-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?(?:e[+\\-]?\\d+)?)';
 const recentScore=new RegExp('^Your last hand actually scored '+scoreToken+' points [—–-] '+scoreToken+' remaining to pass the round[.!]?$','iu');
 const blindScore=new RegExp('^Your played ([^\\n]+?) scored '+scoreToken+'\\. The blind total is '+scoreToken+' against '+scoreToken+'\\.(.*)$','iu');
 const commas=s=>/^[1-9]\d{3,}$/.test(s)?s.replace(/\B(?=(\d{3})+(?!\d))/g,','):s;
 function recapSpeech(spoken,name,locale='en-US'){
  if(typeof spoken!=='string'||!spoken.trim()||!['Yanma','Yanmega'].includes(name))return '';
  const line=spoken.trim().replace(/^Emerald: /u,'').replace(/ Thanks for sharing this game with me — well played\.(?=\nQuote:|$)/u,''),m=recentScore.exec(line);
  if(m)return 'The hand scored '+commas(m[1])+' — '+commas(m[2])+' left.';
  const blind=blindScore.exec(line);
  if(blind)return blind[1]+' scored '+commas(blind[2])+'. Blind: '+commas(blind[3])+' / '+commas(blind[4])+'.'+blind[5].replace(/^ This blind is complete\./,' Blind cleared.');
  const short=line
   .replace(/^Your last hand actually scored /,'The hand scored ')
   .replace(/^This blind has started with a target of /,'Blind target: ')
   .replace(/^Blind target: (.+)\. Still needed: (.+) points\.$/,'Blind target: $1 — $2 points left.')
   .replace(/^You discarded from the current hand\. (\d+) discards remain\.$/,'Discarded. $1 discards left.')
   .replace(/^You finish (\d+); Emerald finishes (\d+)\./,'You: $1. Emerald: $2.')
   .replace(/^Your (\d+) is a bust\. You lose this round\.$/,'Busted on $1; round lost.')
   .replace(/^You’re nearly leveling up — /,'Almost leveled up: ')
   .replace(/^Level up for you, awesome!$/,'You leveled up!')
   .replace(/^I’m here while you take a look around\.$/,'Emerald’s here while you explore.')
   .replace(/^Final points are Chips × Mult after the actual scoring effects resolve\./,'Final score: Chips × Mult after effects.')
   .replace(/^Final score: Chips × Mult after effects\. \+Mult adds; ×Mult multiplies at its trigger\. Earlier \+Mult can help a later ×Mult in the same phase\. Read each Joker’s effect and trigger; my visible-hand comparison is base-only, not a guaranteed final score\./,'Final score: Chips × Mult after effects. +Mult adds; ×Mult multiplies. Check Joker triggers: earlier +Mult can help later ×Mult in the same phase. Emerald’s preview is base-only, not a guaranteed score.')
   .replace(/^I can’t see hidden cards, the draw order, seeds or future random outcomes\. I only use cards already visible on this table\./,'Emerald uses visible cards only, not hidden cards, draw order, seeds or future outcomes.')
   .replace(/^I’m an offline, local rule-based Balatro helper, so I only know a small set of game topics\. Ask about /,'Emerald knows a few local Balatro topics: ')
   .replace(/^Try looking for a “([^”]+)”\. It leads my visible base-hand comparison([^\n]*)\.$/,'$1 leads Emerald’s visible base-hand comparison$2.');
  if(short!==line)return short;
  const changed=restate({kind:'emerald',id:'recap',contextKey:'recap',text:line},'recap');
  if(changed!==line&&!/\b(?:i|me|my|we|our)\b/i.test(line))return changed;
  // Keep the speaker and all qualifiers when a safe shortening isn't available.
  const language=String(locale).split('-')[0],lead=language==='es'?(name==='Yanma'?'En corto':'Lo clave'):language==='fr'?(name==='Yanma'?'En bref':'L’essentiel'):(name==='Yanma'?'Quick recap':'Key point');
  return lead+': “'+line+'”';
 }
 // The host supplies only text/booleans/visible counters from the drawn table.
 function helpText(dto){
  if(!dto)return'';
  switch(dto.phase){
   case 'play':{
    const hand=dto.faceDown?'The selected cards include a facedown card. Its rank and suit are hidden, so there’s no hand preview.':dto.preview?'Your selection shows '+dto.preview.name+': '+dto.preview.chips+' Chips × '+dto.preview.mult+' Mult. That’s only the base value; cards and Jokers apply when played.':'Try selecting a visible Pair, then compare its base Chips and Mult with a single card.';
    const remaining=dto.remaining===null?'':' You still need '+dto.remaining+' points.',hands=dto.hands===1?' This is your last hand.':dto.hands===null?'':' Hands left: '+dto.hands+'.';
    return hand+remaining+hands+(dto.discards>0?' With discards left, you can discard cards that don’t fit your plan.':' Check how your visible Jokers score before you play.');
   }
   case 'shop':return (dto.offer?'Visible offer: '+dto.offer+'. ':'')+'Check the displayed price and effect. A Joker that helps your usual hand can be worth more than a cheap reroll. If nothing fits, keep your cash for later and possible interest.';
   case 'select':return 'Read the displayed target and rules on the current blind. Skipping gives a tag instead of playing that blind and getting its payout and shop.';
   case 'cashout':return 'The blind is cleared. Cash out to collect the displayed reward before visiting the shop.';
   case 'pack':return 'Compare the revealed choices with the hands you like to play and check your free slots before choosing.';
   default:return'';
  }
 }
 function summarize(dto){if(!dto||typeof dto.screen!=='string')return'';const facts=Array.isArray(dto.facts)?dto.facts.filter(x=>x&&typeof x.label==='string'&&typeof x.value==='string').map(x=>x.label+': '+x.value):[];return[dto.screen,...facts].join('\n');}
 function mayTip(s){return !!(s&&s.level>=4&&s.inactivityTips===true&&s.idleMs>=90000&&!s.hidden&&!s.pending&&!s.uncertain&&!s.busy);}
 function createController(options){let busy=false,blocked=false;const host=options.host;
  async function perform(kind,target){if(busy)throw Error('Companion action already in progress');if(blocked||host.status().paused)throw Error('Saving is paused. Do not retry; check save status.');busy=true;try{const intent=options.getIntent();let ticket,result,receipt;if(kind==='form'){ticket=await host.createFormIntent(target,intent);result=await host.changeForm(ticket,intent);receipt=result.yanmaAnorithFormReceipt;}else{Y().validatePreferences(target);ticket=await host.createPreferencesIntent(target,intent);result=await host.changePreferences(ticket,intent);receipt=result.yanmaAnorithPreferencesReceipt;}if(!result.accepted||!receipt||options.verifyReceipt(receipt)!==true)throw Error('Companion change has no accepted native readback receipt');return result;}catch(error){if(host.status().paused)blocked=true;throw error;}finally{busy=false;}}
  return Object.freeze({changeForm:target=>perform('form',target),setPreferences:p=>perform('preferences',p),status:()=>({busy,paused:blocked||host.status().paused})});
 }
 function mount(options){const doc=g.document;if(!doc||!options.host)return null;const old=doc.getElementById('yac-native-companion');if(old)return old.yacController||null;
  const style=doc.createElement('style');style.textContent='.yac-native{position:relative;box-sizing:border-box;max-width:650px;margin:12px auto;padding:12px;border:1px solid #536b76;border-radius:12px;background:#13212b;color:#edf8fa;font:14px/1.45 system-ui,sans-serif}.yac-native[hidden]{display:none}.yac-native[data-yac-display="off"]{display:none!important}.yac-native *{box-sizing:border-box}.yac-native .yac-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.yac-native img{width:88px;height:88px;object-fit:contain;background:#000;border-radius:9px}.yac-native h2{font-size:17px;margin:0}.yac-native p{margin:5px 0}.yac-native button{padding:7px 10px;margin:3px;border:1px solid #70929f;border-radius:7px;background:#244553;color:white;cursor:pointer}.yac-native button:disabled{opacity:.5;cursor:default}.yac-native label{display:block;margin:7px 0}.yac-native input{margin-right:7px}.yac-native .yac-message{white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto;padding:8px;background:#0b1720;border-radius:7px}.yac-native .yac-message:empty{display:none}.yac-native .yac-fiction[hidden]{display:none}.yac-native .yac-fiction{padding:10px;border:1px dashed #839f8c;border-radius:9px;background:#102a24}.yac-native .yac-actor{margin:8px 0;padding:7px;border-radius:6px;background:#173a30}.yac-native .yac-actor[data-listening="true"]{opacity:.75}.yac-native .yac-status{min-height:1.4em;font-size:12px;color:#ccd9de}';doc.head.appendChild(style);
  const panel=doc.createElement('section');panel.className='yac-native yac-rail';panel.id='yac-native-companion';panel.setAttribute('aria-label','Secondary Yanma and Anorith companion');
  panel.innerHTML='<div class="yac-message" role="note"></div><small class="yac-duration" hidden></small><p class="yac-guidance" role="status"></p><section class="yac-fiction" aria-label="Optional two-character fiction" hidden><strong>Optional fiction · no rewards</strong><div class="yac-actor yac-emerald" data-actor="Emerald"><b>Emerald</b><p></p><small class="yac-duration" hidden></small></div><div class="yac-actor yac-secondary"><b></b><p></p><small class="yac-duration" hidden></small></div><small>No progress, timers or rewards depend on finishing this story.</small></section><div class="yac-row"><div class="yac-photo"><img class="yac-portrait" alt="" decoding="async"><h2 class="yac-title"></h2><small class="yac-evolved" hidden>Evolved at Lv7 · 3× typing</small></div><div class="yac-stats"><p class="yac-progress"></p><div class="yac-xp-track" role="progressbar" aria-label="Companion XP to next own level" aria-valuemin="0"><span></span></div><p class="yac-balance"></p></div></div><details class="yac-roadmap"><summary>'+translated('uiC.companion.roadmapTitle','Yanma &amp; Anorith roadmap')+'</summary><section class="yac-roadmap-body" aria-label="Yanma and Anorith own-level roadmap"></section></details><div class="yac-controls"><div class="yac-forms"><button type="button" data-yac-form="yanma">Yanma</button><button type="button" data-yac-form="anorith">Anorith</button></div><button class="yac-manual" type="button">Explain Emerald in clear steps</button><button class="yac-help" type="button" hidden>Help with this table</button><label><input class="yac-auto" type="checkbox">Auto clear steps · Lv2</label><label><input class="yac-idle" type="checkbox">Visible-screen idle tips · Lv4</label><div class="yac-chat-controls"><button class="yac-chat-start" type="button">Fiction chat · Lv5 · up to 5 minutes</button><button class="yac-chat-stop" type="button" disabled>Stop fiction</button><button class="yac-recover" type="button" hidden>Check stopped save safely</button></div></div><p class="yac-status" role="status"></p>';
  // A single text-only live leaf; no fiction, economy, or save authority.
  const recapBox=doc.createElement('p'),recapName=doc.createElement('strong'),recapLine=doc.createElement('span');
  recapBox.className='yac-recap';recapBox.setAttribute('role','status');recapBox.setAttribute('aria-atomic','true');recapBox.hidden=true;recapBox.append(recapName,recapLine);panel.prepend(recapBox);
  style.textContent+='.yac-native .yac-recap{min-width:0;margin:0 0 8px;padding:8px 10px;border-inline-start:3px solid #75cdac;border-radius:6px;background:#0b1720;color:#edf8fa;overflow-wrap:anywhere;white-space:pre-wrap;max-height:180px;overflow:auto}.yac-native .yac-recap[hidden]{display:none}.yac-native .yac-recap strong{display:block;color:#9be2c9}';
  // Presentation only: retain this exact panel/controller/listeners, never clone Emerald.
  let visibleForm=null;
  function placePanel(){
   const round=visibleForm==='yanma'?options.tableRound?.():null;
   if(round?.isConnected){
    if(!panel.hasAttribute('data-yac-tuck'))panel.setAttribute('data-yac-tuck','');
    if(panel.previousElementSibling!==round)round.after(panel);
    return;
   }
   if(panel.hasAttribute('data-yac-tuck'))panel.removeAttribute('data-yac-tuck');
   const stage=doc.getElementById('emerald-companion'),target=stage&&stage.dataset.placement!=='left'?stage:(doc.getElementById('app')||options.container||doc.body);
   if(panel.parentNode!==target)target.appendChild(panel);
  }
   g.BONativePlayerXP?.bindDisclosures?.(panel,'.yac-roadmap > summary','yanma-readonly-roadmap');placePanel();const $=q=>panel.querySelector(q),controller=createController(options),tier=()=>options.getRankTier?.()??1,current=()=>describe(options.getProfile(),tier());let authorityKey=null,currentKey=null,lastUtterance=null,lastPresented=null,observer=null,lastActive=Date.now(),lastSummary=0,lastTip=0,lastScreen=null,disposed=false,scene=null,sceneClock=null,sceneListeners=false,lastCleanupAttempt=0,typedMessage=null,typedScene=null,speechKey=0;
  const writer=g.BOEmeraldTypewriter?.create({eligible:()=>!disposed&&displayAllowed()&&options.typingAllowed?.()!==false});
  function duration(label,name,estimate){
   label.hidden=!estimate;if(!estimate)return;
   const text=g.BOEmeraldTypewriter.durationLabel(name,estimate);if(label.textContent!==text)label.textContent=text;
  }
  function paintTyping(turn){
   writer.paint(turn.node,turn.text,turn.key,{rate:turn.d.rate,motion:options.motion?.()!==false});
    duration(turn.label,turn.d.name,turn.d.rate===3?writer.estimate(turn.node):null);
  }
  function clearMessage(){typedMessage=null;writer?.clear();$('.yac-message').replaceChildren();duration($('.yac-duration'),'',null);}

  const context=()=>{try{return options.getContext?.()||null;}catch(_){return null;}};
  const speechContext=()=>{try{return options.getSpeechContext?.()||context();}catch(_){return null;}};
  const safety=()=>{let s={};try{s=options.getSafety?.()||{};}catch(_){s={uncertain:true};}return{...s,hidden:doc.hidden,uncertain:!!s.uncertain||controller.status().paused,busy:controller.status().busy};};
  const recapSeen=new Set(),recappedNodes=new WeakMap();let recap=null;
  function clearRecap(){if(!recap)return;recap=null;recapBox.hidden=true;recapName.textContent='';recapLine.textContent='';}
  function recapAllowed(element){try{return !disposed&&displayAllowed()&&options.recapAllowed?.(element)===true&&!sceneBusy()&&!Object.values(safety()).some(Boolean);}catch(_){return false;}}
  function publishedEmerald(element,text,id,native=false){
   if(disposed||typeof id!=='string'||!id||typeof text!=='string'||!text.trim()||!element?.isConnected||element.closest('.yac-native,[hidden],[inert]')||element.textContent!==text)return false;
   if(recapSeen.has(id))return false;
   if(!element.getClientRects().length||element.checkVisibility?.({opacityProperty:true,visibilityProperty:true})===false)return false;
   if(native?(!g.BONativeSpeech?.owns?.(element)||element.getAttribute('data-native-speech-state')!=='confirmed'):g.BONativeSpeech?.owns?.(element))return false;
   recapSeen.add(id);if(recapSeen.size>256)recapSeen.delete(recapSeen.values().next().value);
   if(!recapAllowed(element))return false;
   const ctx=context(),state=Y().read(options.getProfile());if(!ctx||state?.form!=='yanma'||panel.hidden||!panel.isConnected)return false;
    const d=identity(state,'yanma',tier());
   const line=recapSpeech(text,d.name,g.BOI18n?.getLocale?.());if(!line)return false;
   recap={ctx:ctx.key,name:d.name,element,chat:element.closest('#emerald-chat-form')};recappedNodes.set(element,text);recapName.textContent=d.name;
   recapLine.textContent=line;
   recapBox.hidden=false;return true;
  }
  function clearContext(key){if(key===currentKey)return;stopScene('visible-context-changed');currentKey=key;lastUtterance=null;lastPresented=null;observer?.disconnect();observer=null;clearMessage();lastScreen=null;$('.yac-manual').disabled=true;}
   function message(text,steps,d=current()){
   clearMessage();const area=$('.yac-message'),parts=steps?text.split(/\n|(?<=[.!?;])(?=\s)/u):[text];
   if(steps){const heading=doc.createElement('strong');heading.textContent='Emerald, one step at a time';area.appendChild(heading);}
   if(d.rate>1&&writer){const body=doc.createElement('div');area.appendChild(body);typedMessage={node:body,text:parts.map(p=>p.trim()).join('\n'),key:++speechKey,label:$('.yac-duration'),d};paintTyping(typedMessage);return;}
   if(!steps){area.textContent=text;return;}for(const part of parts){const p=doc.createElement('p');p.textContent=part;area.appendChild(p);}
  }
  function currentUtterance(ctx){const e=lastPresented?.element;return !!(ctx&&lastUtterance&&lastUtterance.contextKey===ctx.key&&lastPresented?.contextKey===ctx.key&&e?.isConnected&&e.getClientRects().length&&e.textContent===lastUtterance.text&&!g.BONativeSpeech?.owns?.(e));}
  function showRestatement(auto=false){const ctx=speechContext();if(!ctx||doc.hidden||!currentUtterance(ctx)||!(auto?current().canAutoSimplify:current().canSimplify)||sceneBusy()||Object.values(safety()).some(Boolean))return false;const text=restate(lastUtterance,ctx.key);if(!text)return false;if(text===lastUtterance.text){if(auto)return false;message(text,true);$('.yac-message strong').textContent='Emerald already said it clearly';$('.yac-status').textContent='Already clear — these are Emerald’s exact current words.';return true;}message(text,true);$('.yac-status').textContent='Emerald’s latest visible words, in clear steps.';return true;}
  function acceptedUtterance(element,text,id){if(disposed||!element||element.closest('.yac-native')||typeof text!=='string'||!text.length)return;const captured=speechContext();if(!captured)return;const emit=()=>{const now=speechContext();if(!now||now.key!==captured.key||doc.hidden||!element.isConnected||g.BONativeSpeech?.owns?.(element)||Object.values(safety()).some(Boolean))return false;if(lastPresented?.element===element&&lastPresented.id===String(id)&&lastPresented.text===text&&lastPresented.contextKey===now.key)return true;if(!element.getClientRects().length||element.textContent!==text)return false;clearContext(now.key);stopScene('emerald-priority');lastPresented=Object.freeze({element,id:String(id),contextKey:now.key,text});lastUtterance=Object.freeze({kind:'emerald',id:String(id),contextKey:now.key,text});refresh();const d=current();if(recappedNodes.get(element)!==text&&d.canAutoSimplify&&d.autoSimplify&&!Object.values(safety()).some(Boolean))showRestatement(true);return true;};observer?.disconnect();observer=null;if(!emit()&&typeof g.MutationObserver==='function'){observer=new g.MutationObserver(()=>{if(emit()){observer?.disconnect();observer=null;}});observer.observe(element,{subtree:true,childList:true,characterData:true});}}
  // Keep panel.hidden owned by the unlock check and the native cleanup loop.
  const displayAllowed=()=>options.displayAllowed?.()!==false;
  function refreshDisplay(){
   if(disposed)return;
   if(recap&&(recap.chat?.hidden||recap.chat&&!recap.element.isConnected||!recapAllowed(recap.element)||context()?.key!==recap.ctx))clearRecap();
   const mask=!displayAllowed();if(mask===panel.hasAttribute('data-yac-display'))return;
   if(mask)panel.setAttribute('data-yac-display','off');else panel.removeAttribute('data-yac-display');
  }
   function refresh(){if(disposed)return;refreshDisplay();let d;try{d=current();}catch(_){visibleForm=null;placePanel();panel.hidden=true;return;}visibleForm=d.form??null;placePanel();panel.hidden=!d.unlocked;if(!d.unlocked){clearContext(null);return;}const auth=context();if(authorityKey!==(auth?.key??null)){stopScene('authority-context-changed');authorityKey=auth?.key??null;}const ctx=speechContext();clearContext(ctx?.key||null);const status=safety();const title=translated('uiC.companion.secondary',d.name+' · secondary companion',{name:d.name}),src='./'+d.portrait,art=$('.yac-portrait');
   if(recap&&(recap.ctx!==auth?.key||recap.name!==d.name))clearRecap();
    const alt=translated('uiC.companion.plushPortrait','Approved '+d.name+' plush portrait',{name:d.name});if($('.yac-title').textContent!==title)$('.yac-title').textContent=title;if(art.getAttribute('src')!==src)art.src=src;if(art.alt!==alt)art.alt=alt;
    const badge=$('.yac-evolved'),evolved=d.name==='Yanmega';badge.hidden=!evolved;if(evolved){const text=d.level<7?translated('uiC.companion.yanmegaRank','Invincible evolution · 3× typing'):translated('uiC.companion.yanmegaOwn','Evolved at Lv7 · 3× typing');if(badge.textContent!==text)badge.textContent=text;}
    panel.dataset.yacIdentity=d.name.toLowerCase();$('.yac-progress').textContent=d.progress.text;const xpTrack=$('.yac-xp-track');xpTrack.setAttribute('aria-valuemax',String(d.progress.max));xpTrack.setAttribute('aria-valuenow',String(d.progress.value));xpTrack.setAttribute('aria-valuetext',d.progress.text);const fill=xpTrack.firstElementChild,width=d.progress.percent+'%';if(fill.style.width!==width)fill.style.width=width;const road=$('.yac-roadmap-body');const roadmapKey=[d.form,d.level,d.name,g.BOI18n?.getLocale?.()].join(':');if(road.dataset.progress!==roadmapKey){road.innerHTML=d.roadmap;road.dataset.progress=roadmapKey;}$('.yac-balance').textContent=translated('uiC.companion.nativeCoins','Native coins: {value}',{value:numText(Math.round(d.coinsHalf*5)/10,{group:true})});for(const button of panel.querySelectorAll('[data-yac-form]')){const same=button.dataset.yacForm===d.form;button.textContent=(button.dataset.yacForm==='yanma'?d.family.name:'Anorith')+(same?translated('uiC.companion.formActive',' · active · 0 coins'):translated('uiC.companion.formCost',' · 100 coins'));button.disabled=same||status.busy||status.uncertain||!ctx;}
   const help=$('.yac-help');help.hidden=!d.canHelp;help.disabled=!d.canHelp||!ctx||sceneBusy()||Object.values(status).some(Boolean)||options.helpAvailable?.()!==true;
    if(typedMessage&&(typedMessage.d.name!==d.name||typedMessage.d.rate!==d.rate))clearMessage();
    if(typedMessage)paintTyping(typedMessage);if(typedScene)paintTyping(typedScene);
   $('.yac-auto').checked=d.autoSimplify;$('.yac-auto').disabled=!d.canAutoSimplify||status.busy||status.uncertain||!ctx;$('.yac-idle').checked=d.inactivityTips;$('.yac-idle').disabled=!d.canInactivityTips||status.busy||status.uncertain||!ctx;$('.yac-manual').disabled=!d.canSimplify||sceneBusy()||!currentUtterance(ctx)||status.hidden||status.pending||status.uncertain;$('.yac-guidance').textContent=status.uncertain?translated('uiC.companion.guidePaused','Speech paused: saving needs attention. No automatic retries.'):status.pending?translated('uiC.companion.guidePending','Waiting for the current native save to finish.'):!ctx?translated('uiC.companion.guideNoContext','Speech waits for your current visible page.'):sceneBusy()?translated('uiC.companion.guideScene','Optional fiction is active. Stop it before asking for clear steps.'):currentUtterance(ctx)?translated('uiC.companion.guideReady','Ready — Explain Emerald’s latest visible words.'):translated('uiC.companion.guideListening','{name} is listening. Tap Emerald’s Talk, ask a question, then Explain here.',{name:d.name==='Yanmega'?'Yanmega':'Yanma'});const cs=scene?.status(),authority=options.authority?.inspect();$('.yac-chat-start').disabled=!d.canChat||status.hidden||status.pending||status.uncertain||status.busy||status.nativeBusy||!!cs?.active||!!cs?.admitting||!options.authority||!['idle','closed'].includes(authority?.status);$('.yac-chat-stop').disabled=!cs?.active&&!cs?.admitting;$('.yac-recover').hidden=!authority||authority.localActive||!['chat','reserved'].includes(authority.status);$('.yac-recover').disabled=status.hidden||status.pending||status.uncertain||status.busy;if(status.uncertain)$('.yac-status').textContent='Saving is paused. No automatic retry; check the save status.';
  }
  async function action(fn){if(!displayAllowed())return;if(safety().pending){$('.yac-status').textContent='Finish the pending claim first.';return;}$('.yac-status').textContent='Saving companion change…';try{await stopScene('companion-setting-change');if(options.authority?.inspect().status==='chat')throw Error('Fiction is quiet; its metadata cleanup is still pending.');const pending=fn();refresh();const r=await pending;$('.yac-status').textContent=r.noop?'Already selected · no write or charge.':'Saved and verified.';}catch(error){$('.yac-status').textContent=controller.status().paused?'Save outcome uncertain. Paused; do not retry.':String(error.message||error);}finally{refresh();}}
  for(const button of panel.querySelectorAll('[data-yac-form]'))button.addEventListener('click',()=>action(()=>controller.changeForm(button.dataset.yacForm)));
  const preferences=()=>action(()=>controller.setPreferences({autoSimplify:$('.yac-auto').checked,inactivityTips:$('.yac-idle').checked}));$('.yac-auto').addEventListener('change',preferences);$('.yac-idle').addEventListener('change',preferences);
  $('.yac-manual').addEventListener('click',()=>{if(displayAllowed())showRestatement(false);});
  $('.yac-help').addEventListener('click',event=>{
   if(!event.isTrusted||!displayAllowed()||!speechContext()||sceneBusy()||Object.values(safety()).some(Boolean))return;
    const d=current();if(!d.canHelp)return;
   const text=helpText(options.getBalatroHelp?.());if(!text)return;
   message(text,false,d);$('.yac-status').textContent=d.name+' · current table only · no actions taken.';
  });

function sceneBusy(){const s=scene?.status();return !!s&&(s.active||s.admitting);}
function sceneLifecycle(){stopScene('visibility-navigation-or-page-lifecycle');}
function sceneEvents(add){if(add===sceneListeners)return;sceneListeners=add;const method=add?'addEventListener':'removeEventListener';doc[method]('visibilitychange',sceneLifecycle);for(const type of ['pagehide','pageshow','popstate','hashchange'])g[method](type,sceneLifecycle);}
function clearScene(){if(sceneClock!==null){g.clearInterval(sceneClock);sceneClock=null;}sceneEvents(false);const box=$('.yac-fiction');box.hidden=true;typedScene=null;for(const row of box.querySelectorAll('.yac-actor')){row.querySelector('p').replaceChildren();row.removeAttribute('data-listening');duration(row.querySelector('small'),'',null);}clearMessage();lastUtterance=null;observer?.disconnect();observer=null;}
function stopScene(reason){const status=scene?.status();if(!status||!status.active&&!status.admitting&&!status.cleanupPending)return;const result=scene.stop(reason);clearScene();return result;}
 async function startScene(){if(sceneBusy()||!options.authority||!g.BOFaucetChatAuthority)return;const d=current(),ctx=context(),status=safety();if(!d.canChat||!ctx||Object.values(status).some(Boolean))return;clearContext(speechContext()?.key??null);scene=g.BOFaucetChatAuthority.createScene({coordinator:options.authority,getVisible:options.getAuthorityVisible,safe:()=>{const s=safety();return !disposed&&context()?.key===ctx.key&&!Object.values(s).some(Boolean);},clear:clearScene,onCleanupBlocked:()=>{$('.yac-status').textContent='Fiction is quiet. Metadata cleanup is deferred; no claim is queued.';},output:(line,meta)=>{if(!meta.fiction)return;const box=$('.yac-fiction'),secondary=$('.yac-secondary'),name=d.name;secondary.dataset.actor=name;secondary.querySelector('b').textContent=name;box.hidden=false;typedScene=null;writer?.clear();
   // The authority names its actual-level speaker. Map that role to the
   // display identity without changing the source DTO, dialogue or gate.
      const emerald=box.querySelector('.yac-emerald'),primary=options.getEmeraldName?.()||'Emerald';emerald.dataset.actor=primary;emerald.querySelector('b').textContent=primary;
   for(const row of box.querySelectorAll('.yac-actor')){const listening=(row===emerald)!==(line.speaker==='Emerald'),node=row.querySelector('p'),label=row.querySelector('small');row.dataset.listening=String(listening);
    if(!listening&&row!==emerald&&d.rate>1&&writer){typedScene={node,text:line.text,key:++speechKey,label,d};paintTyping(typedScene);}
    else{node.textContent=listening?'Listening…':line.text;duration(label,row===emerald?primary:name,!listening&&d.rate===3&&writer?{ms:0}:null);}
  }}});sceneEvents(true);$('.yac-status').textContent='Opening optional fiction safely…';try{if(await scene.begin()){lastUtterance=null;observer?.disconnect();observer=null;clearMessage();$('.yac-status').textContent='Fiction only · '+(options.getEmeraldName?.()||'Emerald')+' + '+d.name+' · stop whenever you like.';sceneClock=g.setInterval(()=>scene?.tick(),200);}else clearScene();}catch(error){clearScene();$('.yac-status').textContent=String(error.message||error);}finally{refresh();}}
$('.yac-chat-start').addEventListener('click',()=>{if(displayAllowed())void startScene();});$('.yac-chat-stop').addEventListener('click',()=>{void stopScene('user-stop');$('.yac-status').textContent='Fiction stopped. No progress or rewards changed.';refresh();});$('.yac-recover').addEventListener('click',async()=>{if(!displayAllowed())return;try{await options.authority.recoverReservation();$('.yac-status').textContent='Original save recovery checked; no payout was replayed.';}catch(error){$('.yac-status').textContent=String(error.message||error);}refresh();});

  const activity=()=>{lastActive=Date.now();};for(const type of ['pointerdown','keydown','touchstart','scroll'])doc.addEventListener(type,activity,{passive:true});
  doc.addEventListener('visibilitychange',clearRecap);g.addEventListener('pagehide',clearRecap);
  const clock=g.setInterval(()=>{refresh();if(panel.hidden||sceneBusy())return;if(options.authority?.status().pendingCleanup&&!doc.hidden&&Date.now()-lastCleanupAttempt>=1000){lastCleanupAttempt=Date.now();void options.authority.resumeCleanup().catch(()=>{});}const ctx=context(),s=safety();if(!ctx||Object.values(s).some(Boolean))return;let d;try{d=current();}catch(_){return;}const now=Date.now(),dto=options.getAuthorityVisible?.();if(!dto||dto.contextKey!==ctx.key)return;const text=summarize(dto);if(mayTip({...d,...s,idleMs:now-lastActive})&&now-lastTip>=120000&&text){message('Currently visible:\n'+text,false);lastTip=now;}},1000);
  const habitatObserver=typeof g.MutationObserver==='function'?new g.MutationObserver(()=>{if(!disposed)placePanel();}):null;habitatObserver?.observe(doc.getElementById('app')||options.container||doc.body,{childList:true,subtree:true});
   const mounted=Object.freeze({controller,refresh,refreshDisplay,getContextKey:()=>speechContext()?.key??null,onEmeraldPresented:acceptedUtterance,onNativePriority:()=>stopScene('native-priority'),onNativePublication:()=>{if(options.authority?.status().pendingCleanup&&!doc.hidden)void options.authority.resumeCleanup().catch(()=>{});},dispose(){stopScene('disposed');disposed=true;writer?.destroy();habitatObserver?.disconnect();g.clearInterval(clock);observer?.disconnect();for(const type of ['pointerdown','keydown','touchstart','scroll'])doc.removeEventListener(type,activity);doc.removeEventListener('visibilitychange',clearRecap);g.removeEventListener('pagehide',clearRecap);panel.remove();style.remove();}});panel.yacController=mounted;options.bindRecap?.(publishedEmerald);refresh();return mounted;
 }
 const api=Object.freeze({describe,identity,xpProgress,roadmap,restate,recapSpeech,helpText,summarize,mayTip,createController,mount});g.BOYanmaAnorithUI=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis);
