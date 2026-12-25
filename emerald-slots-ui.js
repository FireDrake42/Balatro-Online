/* Slots presentation from the public projection + explicit display time only.
 * No raw profile/seed/stops/RNG, clock, storage, earning or timer authority.
 * Optional DOM compositor preserves nodes; native parent alone commits actions. */
(function(root,factory){'use strict';const n=typeof module==='object'&&module.exports,api=factory(root,n?require('./emerald-slots'):root.BOEmeraldSlots,n?require('./joker-art'):root.BOJokerArt);if(n)module.exports=api;else root.BOEmeraldSlotsUI=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root,G,Art){'use strict';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const finite=(n,f=0)=>typeof n==='number'&&Number.isFinite(n)?n:f;
 const num=(n,d=1)=>finite(n).toLocaleString('en-US',{maximumFractionDigits:d});
 const EN=Object.freeze({
  title:'Emerald Slots',eyebrow:'Free fictional spins · no purchases',leave:'Leave · your spin is saved',locked:'Slots unlocks at Player Level 50.',
  free:'Free spins',tokens:'SpinTokens',tokenPolicy:'100 free spins added every UTC day; unused spins carry. Only after free spins reach 0: +0.01 SpinToken per real second, including closed time. Cap 1,000; one token per spin. Free spins always go first.',
  first:'100 free spins when you start · no paid spins',saved:'Saved spins',daily:'Daily credits and offline tokens are checkpointed by Spin or Sync, never by rendering.',
  spin:'Spin · free',spendToken:'Spin · 1 token',start:'Start · 100 free spins',noSpins:'No complete spin available',locking:'Reels locking…',settle:'Finish saved spin',sync:'Sync free spins & tokens',
  level:'Slots Level {level}',xpProgress:'{total} cumulative SXP · next {next}',xpMax:'{total} cumulative SXP · MAX 40',speed:'Reel interval ×{factor}',
  middle:'Only the middle horizontal line pays',reel:'Reel {reel}, row {row}: {symbol}',unknown:'Not locked yet',payline:'payline',machine:'Three reels with three visible rows; middle row only pays',
  you:'You',own:'Emerald',readySpeech:'We can enjoy a spin whenever you like. It is always fine to take a break.',spinningSpeech:'Left, middle, then right. Your pending spin is saved.',resultSpeech:'That result is saved. No hurry for another spin — take a break whenever you like.',
  result:'Last saved result',noReward:'No matching payout · no reward',earned:'Saved Slots reward',base:'Base rewards below; native XP bonuses apply once. SXP is cumulative. Only one strongest base-XP payout per spin; no secondary awards.',
  payoutTitle:'Payout table · middle line only',scrollHint:'Scroll sideways or use the arrow keys for every reward and event →',payoutCaption:'Scroll horizontally for exact base payouts and odds',payout:'Payout',xp:'XP',fp:'Shared FP',coins:'Coins',medals:'Medals',sxp:'SXP',odds:'Combinations / odds',event:'Timed event',
  tripleEmeraldLow:'Future Emerald wins count double for {time}. This never adds GBedXP or Emerald levels.',
  tripleEmeraldHigh:'Player XP ×6 for {time}, except Emerald Poker and Triple Emerald / Triple 7 rewards.',
  tripleSevenEvent:'All coins ×1.7 for {time}',doubleSevenEvent:'All coins ×1.7 for {time}',noEvent:'—',
  rules:'Rules & exact strip odds',oddsPolicy:'Independent uniform stops are the interpretation of the supplied strips: each reel has 36 equally weighted stops, sampled separately with a dedicated seeded pseudorandom generator. All 46,656 stop combinations are equally weighted in this disclosed model; this is not secure or physical randomness.',
  wildPolicy:'Emerald photo is wild. It replaces any ordinary symbol, including making exactly two 7s anywhere on the middle line. Three actual Emerald photos have their own payout. The strongest single base-XP payout wins after replacement; top/bottom rows never pay.',
  countsTitle:'Exact 36-stop strip counts',symbol:'Symbol',strip:'Reel {reel}',total:'Total',mapping:'Photo→wild · 7→7 · orange→Joker artwork · cherry→XP · watermelon→coin · bell→spade.',
  eventTitle:'Active timed rewards',noActive:'No active timed reward',eventPolicy:'Timers continue while closed. The same effect extends its expiry, not its multiplier. A new effect starts after its triggering award; it never multiplies that award itself.',
  levelsTitle:'All 40 Slots levels · cumulative EMB chart',levelColumn:'Level',requirement:'Cumulative SXP',interval:'Reel speed factor',levelPolicy:'Speed factor 1 − 0.01 × (level − 1), capped at Level 40 (×0.61). Each left→right lock interval is 1.666 s × factor, rounded up at the millisecond deadline. No faucet bonus.',
  countsNote:'Counts include each physical stop once; adjacent rows are decoration, not additional bets.',paused:'Saving is paused. Keep your save; do not retry an uncertain reward.',pending:'Pending spin is durable. Leaving/reloading never rerolls it or re-awards a settled spin.'
 });
 function label(k,p={}){const key='emeraldSlotsV1.'+k,t=root.BOTranslation?.t?.(key,p),s=typeof t==='string'&&t&&t!==key?t:EN[k]||k;return s.replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g,(m,k)=>Object.prototype.hasOwnProperty.call(p,k)?String(p[k]):m)}
 const t=(k,p)=>esc(label(k,p));
 const symbolNames={Emerald:'Emerald wild',seven:'7',joker:'Joker',xp:'XP',coin:'Coin',spade:'Spade'};
 function photoURL(value,fallback=''){
  if(typeof value!=='string')return fallback;
  if(/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:png|jpe?g|webp|gif|svg)$/i.test(value)&&!value.includes('..'))return value;
  if(value.length<=4000000&&/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value))return value;
  return fallback;
 }
 function symbolHTML(symbol,o={}){
  let inner='?';if(symbol==='Emerald')inner='<img src="'+esc(photoURL(o.emeraldPhoto,'emerald-framed-portrait.png'))+'" width="60" height="57" alt="" aria-hidden="true" draggable="false">';
  else if(symbol==='joker')inner=Art&&typeof Art.html==='function'?Art.html('joker'):'<span aria-hidden="true">J</span>';
  else if(symbol==='seven')inner='<strong aria-hidden="true">7</strong>';
  else if(symbol==='xp')inner='<strong aria-hidden="true">XP</strong>';
  else if(symbol==='coin')inner='<span class="slots-coin-icon" aria-hidden="true">●</span>';
  else if(symbol==='spade')inner='<strong aria-hidden="true">♠</strong>';
  return '<span class="slots-symbol-art slots-symbol-'+(Object.prototype.hasOwnProperty.call(symbolNames,symbol)?symbol:'unknown')+'">'+inner+'</span>';
 }
 function countdown(ms){let secs=Math.ceil(Math.max(0,finite(ms))/1000);const d=Math.floor(secs/86400);secs%=86400;const h=Math.floor(secs/3600),m=Math.floor(secs%3600/60);return [[d,'d'],[h,'h'],[m,'m'],[secs%60,'s']].filter(([n,u],i,a)=>n>0||u==='s'&&a.every(([x],k)=>k===3||x===0)).map(([n,u])=>n+u).join(' ')}
 // How long each payout's timed event lasts, from the Slots rules.
 const EVENT_MS=Object.freeze({'triple-emerald':36363000,'triple-seven':7777000,'double-seven':777700});
 function payoutTable(emeraldMax){
  const ids=['triple-emerald','triple-seven','triple-xp','triple-joker','triple-coin','double-seven','triple-spade'];
  return '<p class="slots-policy"><small>'+t('scrollHint')+'</small></p><div class="slots-table-scroll" tabindex="0" role="region" aria-label="'+t('payoutCaption')+'"><table class="slots-payout-table"><caption>'+t('payoutTitle')+'</caption><thead><tr>'+['payout','xp','fp','coins','medals','sxp','odds','event'].map(k=>'<th scope="col">'+t(k)+'</th>').join('')+'</tr></thead><tbody>'+ids.map(id=>{const p=(G.PAYOUTS_CURRENT||G.PAYOUTS)[id],n=G.OUTCOME_COUNTS[id],event=id==='triple-emerald'?(emeraldMax?'tripleEmeraldHigh':'tripleEmeraldLow'):id==='triple-seven'?'tripleSevenEvent':id==='double-seven'?'doubleSevenEvent':'noEvent';return '<tr data-slots-payout="'+id+'"><th scope="row">'+esc(p.name)+'</th>'+['xp10','fp10','coins10','medals10','sxp10'].map(k=>'<td>'+esc(k==='sxp10'?num(p[k]/50,2):num(p[k]/10))+'</td>').join('')+'<td>'+esc(num(n,0))+'/46,656 <small>'+esc((n/46656*100).toFixed(4))+'%</small></td><td>'+t(event,EVENT_MS[id]?{time:countdown(EVENT_MS[id])}:undefined)+'</td></tr>'}).join('')+'</tbody></table></div>';
 }
 function countsTable(){return '<div class="slots-table-scroll" tabindex="0" role="region" aria-label="'+t('countsTitle')+'"><table><caption>'+t('countsTitle')+'</caption><thead><tr><th scope="col">'+t('symbol')+'</th>'+[1,2,3].map(reel=>'<th scope="col">'+t('strip',{reel})+'</th>').join('')+'</tr></thead><tbody>'+G.SYMBOLS.map(symbol=>'<tr data-slots-count="'+symbol+'"><th scope="row">'+esc(symbolNames[symbol])+'</th>'+G.SYMBOL_COUNTS.map(c=>'<td>'+c[symbol]+'</td>').join('')+'</tr>').join('')+'</tbody><tfoot><tr><th scope="row">'+t('total')+'</th><td>36</td><td>36</td><td>36</td></tr></tfoot></table></div>'}
 const curveNote=()=>{const k='all3.curve.note',s=root.BOTranslation?.t?.(k);return esc(typeof s==='string'&&s!==k?s:'Actual saved-profile curve. Opened bands keep their original costs; eligible future bands cost 5% less. This table awards no XP.')};
 function levelTable(level,thresholds){const adjusted=!!thresholds;thresholds=Array.isArray(thresholds)&&thresholds.length===40&&thresholds[0]===0&&thresholds.every((v,i)=>Number.isFinite(v)&&v>=0&&(!i||v>thresholds[i-1]))?thresholds:G.LEVEL_THRESHOLDS;return '<details class="slots-level-table"><summary>'+t('levelsTitle')+'</summary><p>'+t('levelPolicy')+(adjusted?' '+curveNote():'')+'</p><div class="slots-table-scroll" tabindex="0" role="region" aria-label="'+t('levelsTitle')+'"><table><thead><tr><th scope="col">'+t('levelColumn')+'</th><th scope="col">'+t('requirement')+'</th><th scope="col">'+t('interval')+'</th></tr></thead><tbody>'+thresholds.map((n,i)=>{const current=level===i+1,hue=32+Math.floor(i*6.7);return '<tr data-slots-level="'+(i+1)+'"'+(current?' class="slots-current-level" aria-current="step"':'')+'><th scope="row"><span class="slots-medal-ribbon" style="--slots-ribbon:hsl('+hue+' 68% 65%)" aria-hidden="true">◆</span>'+String(i+1)+(current?' <span class="slots-level-badge">LEVEL</span>':'')+'</th><td>'+esc(num(n,0))+'</td><td>×'+((100-i)/100).toFixed(2)+'</td></tr>'}).join('')+'</tbody></table></div></details>'}
 function effectsHTML(s){const events=Array.isArray(s?.effects?.events)?s.effects.events:[];return '<section class="slots-effects" aria-label="'+t('eventTitle')+'"><h3>'+t('eventTitle')+'</h3>'+(events.length?'<ul>'+events.map(e=>'<li data-slots-effect="'+esc(e.id)+'"><strong>'+esc(e.name)+'</strong><time role="timer" aria-live="off" aria-label="'+esc(e.name+' '+countdown(e.remainingMs))+'">'+esc(countdown(e.remainingMs))+'</time></li>').join('')+'</ul>':'<p>'+t('noActive')+'</p>')+'<small>'+t('eventPolicy')+'</small></section>'}
 const FAST=24,SLOW=.8,CELLS=48,DECORATIVE=Object.freeze(['spade','xp','coin','joker','seven','Emerald']),paints=new WeakMap();
 // Public deadline spacing gives a deterministic display origin (native ceil
 // rounding differs from private start by <=1ms). No hidden stop/start-level.
 function timeline(s,at){
  const deadlines=s?.reels?.map(r=>r.lockAtMs),valid=Number.isSafeInteger(at)&&at>=0&&Array.isArray(deadlines)&&deadlines.length===3&&deadlines.every((d,i)=>Number.isSafeInteger(d)&&d>=0&&(!i||d>deadlines[i-1]));
  if(!valid)return {valid:false,reels:[]};const originAtMs=2*deadlines[0]-deadlines[1];if(originAtMs<0||deadlines[2]-originAtMs>6000)return {valid:false,reels:[]};
  return {valid:true,originAtMs,deadlines,reels:deadlines.map((due,i)=>{const durationMs=due-originAtMs,elapsedMs=Math.max(0,Math.min(durationMs,at-originAtMs)),u=elapsedMs/durationMs,d=durationMs/1000;return {locked:s.reels[i].locked===true,durationMs,elapsedMs,positionRows:SLOW*d*u+(FAST-SLOW)*d/4*(1-(1-u)**4),speedRowsPerSecond:SLOW+(FAST-SLOW)*(1-u)**3}})};
 }
 function decorative(portrait){return '<li class="slots-motion" aria-hidden="true"><div class="slots-visual-track">'+Array.from({length:CELLS},(_,i)=>'<span class="slots-visual-cell" data-decorative-symbol="'+DECORATIVE[i%DECORATIVE.length]+'">'+['♠','XP','●','J','7','◇'][i%DECORATIVE.length]+'</span>').join('')+'</div></li>'}
 function paint(node,o={}){
  const doc=node?.ownerDocument,window=node?.querySelector('.slots-window');if(!doc||!window||!o.state)return false;
  const template=doc.createElement('template');template.innerHTML=html(o);const fresh=template.content,t=timeline(o.state,Math.trunc(o.atMs)),key=String(o.state.spinsStarted)+':'+(t.deadlines||[]).join(','),reduced=o.motion===false||doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!!node.closest('[data-reduced-motion="true"],.reduced-motion');
  let entry=paints.get(node);if(!entry||entry.key!==key){if(entry)for(const a of entry.animations)a?.cancel();entry={key,animations:[null,null,null]};paints.set(node,entry)}
  node.dataset.slotsMotion=reduced?'reduced':'elapsed';
  for(let i=0;i<3;i++){
   const old=window.querySelector('[data-slots-reel="'+(i+1)+'"]'),next=fresh.querySelector('[data-slots-reel="'+(i+1)+'"]');if(!old||!next)return false;
   if(old.dataset.slotsView!==next.dataset.slotsView){entry.animations[i]?.cancel();entry.animations[i]=null;old.replaceChildren(...next.childNodes);old.className=next.className;old.dataset.slotsView=next.dataset.slotsView}
   const p=t.reels[i],strip=old.querySelector('.slots-visual-track');
   if(!t.valid||p.locked||reduced||!strip?.animate){entry.animations[i]?.cancel();entry.animations[i]=null;old.classList.remove('slots-reel-moving');continue}
   if(!entry.animations[i]){
    const d=p.durationMs/1000,frames=Array.from({length:41},(_,j)=>{const u=j/40,rows=SLOW*d*u+(FAST-SLOW)*d/4*(1-(1-u)**4);return {offset:u,transform:'translateY('+(-rows/CELLS*100)+'%)'}});
    try{entry.animations[i]=strip.animate(frames,{duration:p.durationMs,easing:'linear',fill:'both'});}catch(_){old.classList.remove('slots-reel-moving');continue}
   }
   entry.animations[i].currentTime=p.elapsedMs;old.classList.add('slots-reel-moving');
  }
  // Only public counters, existing controls and event countdowns: never speech,
  // companion, reel roots or focus. The native parent remains sole authority.
  const patch=selector=>{const a=node.querySelector(selector),b=fresh.querySelector(selector);if(a&&b&&a.innerHTML!==b.innerHTML)a.innerHTML=b.innerHTML};patch('.slots-counters');patch('.slots-effects');
  const buttons=node.querySelectorAll('.slots-actions button'),nextButtons=fresh.querySelectorAll('.slots-actions button');for(let i=0;i<buttons.length&&i<nextButtons.length;i++){const a=buttons[i],b=nextButtons[i];a.disabled=b.disabled;a.dataset.slotsAction=b.dataset.slotsAction;a.dataset.slotsRevision=b.dataset.slotsRevision;if(a.textContent!==b.textContent)a.textContent=b.textContent;}
  return true;
 }
 function html(o={}){
  const s=o.state||null,p=s?.progress||{level:1,capped:false,totalSxp10:0,next10:1000,percent:0,speedFactor:1},level=Number.isInteger(p.level)&&p.level>=1&&p.level<=40?p.level:1,percent=Math.max(0,Math.min(100,finite(p.percent))),revision=Number.isSafeInteger(s?.revision)?s.revision:0;
  const disabled=!!(o.disabled||o.blocked),pending=s?.phase==='spinning'||s?.phase==='ready',name=typeof o.name==='string'?o.name:'Emerald',playerName=typeof o.playerName==='string'?o.playerName:label('you'),portrait=photoURL(o.emeraldPhoto,'emerald-framed-portrait.png'),playerPhoto=photoURL(o.playerPhoto),canSpin=!s||!!s.canSpin;
  // The frame's name plate is blank in the picture: the shared portrait writes his own name and level on it.
  const framed=root.BOEmeraldPortrait&&o.emerald&&/^(?:emerald-framed|smaragdos)-portrait\.png$/.test(portrait)?root.BOEmeraldPortrait.html(o.emerald.level,o.emerald.playerLevel,'',o.emerald.tier):'',companion=framed||'<img class="slots-companion-photo" src="'+esc(portrait)+'" width="128" height="122" alt="'+esc(name)+'" draggable="false">';
  const actionButton=(action,text,off=false)=>'<button type="button" class="slots-button'+(action==='spin'||action==='settle'?' slots-primary':'')+'" data-slots-action="'+action+'" data-slots-revision="'+revision+'"'+(off?' disabled':'')+'>'+t(text)+'</button>';
  const controls=s?.pendingReady?actionButton('settle','settle',disabled):actionButton('spin',pending?'locking':!s?'start':s.freeSpins>0?'spin':s.tokens>=1?'spendToken':'noSpins',disabled||pending||!canSpin);
  const reels=[0,1,2].map(i=>{const r=s?.reels?.[i],symbols=r?.locked&&Array.isArray(r.symbols)?r.symbols:[null,null,null];return '<ol class="slots-reel'+(r?.locked?' slots-reel-locked':' slots-reel-waiting')+'" data-slots-reel="'+(i+1)+'" data-slots-view="'+esc(JSON.stringify([s?.spinsStarted||0,!!r?.locked,r?.locked?symbols:null]))+'" aria-label="'+t('strip',{reel:i+1})+'">'+[0,1,2].map(row=>{const symbol=symbols[row],middle=row===1,text=label('reel',{reel:i+1,row:row+1,symbol:symbolNames[symbol]||label('unknown')})+(middle?' · '+label('payline'):'');return '<li class="slots-symbol'+(middle?' slots-middle':'')+'" data-slots-row="'+(row+1)+'" role="img" aria-label="'+esc(text)+'">'+symbolHTML(symbol,{emeraldPhoto:portrait})+'</li>'}).join('')+(pending&&!r?.locked?decorative(portrait):'')+'</ol>'}).join('');
  const last=s?.last,payout=last&&G.PAYOUTS[last.payout],credit=last?.credits,result=last?'<section class="slots-result" role="status" aria-live="polite"><h3>'+t('result')+'</h3><strong>'+esc(payout?.name||label('noReward'))+'</strong>'+(last.payout==='none'?'':credit?'<p>'+t('earned')+': '+esc(['+'+num(credit.xp10/10)+' '+label('xp'),'+'+num(credit.fp10/10)+' '+label('fp'),'+'+num(credit.coins100/100,2)+' '+label('coins'),'+'+num(credit.medals10/10)+' '+label('medals'),'+'+num(last.sxpAward50===undefined?credit.sxp10/10:last.sxpAward50/50,2)+' '+label('sxp')].join(' · '))+'</p>':'')+'</section>':'';
  return '<section class="emerald-slots" aria-labelledby="emerald-slots-title"><header class="slots-header"><div><p class="slots-eyebrow">'+t('eyebrow')+'</p><h1 id="emerald-slots-title">'+t('title')+'</h1></div><button type="button" class="slots-button" data-slots-action="leave">'+t('leave')+'</button></header>'+
   (disabled?'<p class="slots-warning" role="alert">'+esc(o.reason||label('paused'))+'</p>':'')+
   '<div class="slots-counters"><p><span>'+t('free')+'</span><strong>'+esc(s?num(s.freeSpins,0):'100')+'</strong></p><p><span>'+t('tokens')+'</span><strong>'+esc(num(s?.tokens||0,5))+'<small> /1,000</small></strong></p><p><span>'+t('saved')+'</span><strong>'+esc(num(s?.spinsSettled||0,0))+'</strong></p></div>'+(!s?'<p class="slots-first">'+t('first')+'</p>':'')+
   '<div class="slots-felt bo-casino-surface"><span class="bo-casino-sheen" aria-hidden="true"></span><section class="slots-level-block" aria-label="'+t('level',{level})+'"><div><strong>'+t('level',{level})+'</strong><span>'+t('speed',{factor:finite(p.speedFactor,1).toFixed(2)})+'</span></div><div class="slots-level-progress" role="progressbar" aria-label="'+t('level',{level})+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+percent.toFixed(2)+'" aria-valuetext="'+esc(num(p.totalSxp??p.totalSxp10/10,2)+' SXP')+'"><span style="width:'+percent.toFixed(2)+'%"></span></div><small>'+t(p.capped?'xpMax':'xpProgress',{total:num(p.totalSxp??p.totalSxp10/10,2),next:num(p.next10/10)})+'</small></section>'+
   '<section class="slots-companion">'+companion+'<h2>'+esc(name)+'</h2><p class="slots-dialogue">'+t(pending?'spinningSpeech':last?'resultSpeech':'readySpeech')+'</p></section>'+
   '<section class="slots-machine" aria-label="'+t('machine')+'"><p class="slots-payline-note">'+t('middle')+'</p><div class="slots-window" role="group" aria-label="'+t('machine')+'">'+reels+'</div><div class="slots-actions">'+controls+(s?actionButton('checkpoint','sync',disabled):'')+'</div><p class="slots-pending-note">'+t('pending')+'</p></section>'+
   '<section class="slots-player">'+(playerPhoto?'<img class="slots-player-photo" src="'+esc(playerPhoto)+'" width="60" height="60" alt="" draggable="false">':'<span class="slots-player-placeholder" aria-hidden="true">♟</span>')+'<h2>'+esc(playerName)+'</h2></section>'+result+'</div>'+effectsHTML(s)+
   '<p class="slots-policy">'+t('tokenPolicy')+'</p><small class="slots-policy">'+t('daily')+'</small>'+payoutTable(Number.isInteger(o.emerald?.level)&&o.emerald.level>=10)+'<p class="slots-policy">'+t('base')+'</p><details class="slots-rules"><summary>'+t('rules')+'</summary><p>'+t('oddsPolicy')+'</p><p>'+t('wildPolicy')+'</p><p>'+t('mapping')+'</p>'+countsTable()+'<p>'+t('countsNote')+'</p></details>'+levelTable(level,p.thresholds||o.thresholds)+'</section>';
 }
 return Object.freeze({html,paint,timeline,label,symbolHTML,countdown,EN});
});
