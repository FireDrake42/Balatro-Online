/* View-only native GS adapter: no rewards, storage, event minting or clock scaling. */
(function(root){'use strict';
 let receipt,dialgaUntil=0;const wall=Date.now.bind(Date);
 const multiplier=()=>{const t=wall();return dialgaUntil&&t>=dialgaUntil-3000&&t<dialgaUntil?5:root.BOGameSpeed.info(receipt,t).multiplier;};
 function setDialgaDeadline(until){dialgaUntil=Number.isSafeInteger(until)&&until>0?until:0;}
 function tr(key,fallback,params){
  try{
   const authored=root.BOI18nAuthored;
   if(authored&&typeof authored.t==='function'){
    const value=authored.t(key,params||{});
    if(typeof value==='string'&&value!==key)return value;
   }
  }catch(_){}
  return String(fallback).replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g,(mark,name)=>params&&Object.prototype.hasOwnProperty.call(params,name)?String(params[name]):mark);
 }
 function escape(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 const ICON='<span class="passive-panel-icon game-speed-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".45"/><path d="M13 4 6.5 13H11l-1 7 7.5-9H13z" fill="currentColor"/></svg></span>';
 function update(state,level,writable){
  receipt=state;const d=root.document;if(!d)return;
  const stack=d.querySelector('#passive-earnings-stack');if(!stack)return;
  let button=d.querySelector('#game-speed-button');
  if(!button){button=d.createElement('button');button.id='game-speed-button';button.type='button';button.dataset.action='game-speed';stack.append(button);}
  button.className='passive-xp-button game-speed-button';
  const lvl=Number.isInteger(level)?level:50;
  const info=root.BOGameSpeed.info(receipt,wall()),cooldownMs=root.BOGameSpeed.cooldownForLevel(lvl),cooldownMinutes=Math.round(cooldownMs/60000);
  const boost=info.phase==='active'?info.multiplier:root.BOGameSpeed.multiplierForLevel(lvl);
  const ms=info.phase==='active'?info.activeRemainingMs:info.phase==='cooldown'?info.cooldownRemainingMs:0;
  const seconds=Math.ceil(Math.max(0,ms)/1000),clock=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  button.hidden=lvl<50;button.disabled=!writable||info.phase!=='ready';button.dataset.phase=info.phase;button.dataset.state=info.phase;
  const title=tr('uiC.gameSpeed.title','Game Speed ×{boost}',{boost});
  const stateLabel=info.phase==='active'?tr('uiC.gameSpeed.active','Active'):info.phase==='cooldown'?tr('uiC.gameSpeed.cooldown','Cooldown'):tr('uiC.gameSpeed.ready','Ready');
  const note=info.phase==='cooldown'?tr('uiC.gameSpeed.cooldownNote','{cooldown} min cooldown',{cooldown:cooldownMinutes}):tr('uiC.gameSpeed.note','60 s boost · {cooldown} min cooldown',{cooldown:cooldownMinutes});
  const clockText=info.phase==='ready'?stateLabel:clock;
  const caption=info.phase==='ready'?tr('uiC.gameSpeed.readyCaption','Tap to boost'):stateLabel;
  const detail=info.phase==='ready'?note:note+' · '+tr('uiC.gameSpeed.detail','{clock} remaining',{clock});
  const aria=tr('uiC.gameSpeed.aria','{title}. {state}. {detail}. Effects and potion expiry use real time.',{title,state:stateLabel,detail});
  const tooltip=tr('uiC.gameSpeed.titleAttr','{boost}× for 60 seconds, then a {cooldown}-minute cooldown. Effects and potion expiry use real time.',{boost,cooldown:cooldownMinutes});
  let progress=0;
  if(info.phase==='active')progress=100*(1-Math.max(0,info.activeRemainingMs)/60000);
  else if(info.phase==='cooldown')progress=100*(1-Math.max(0,info.cooldownRemainingMs)/cooldownMs);
  progress=Math.max(0,Math.min(100,Number.isFinite(progress)?progress:0));
  const html=ICON+'<span class="passive-panel-copy"><span class="passive-panel-label">'+escape(title)+'</span><small class="passive-panel-note">'+escape(note)+'</small></span><span class="passive-panel-time"><strong class="passive-panel-clock">'+escape(clockText)+'</strong><small class="passive-panel-caption">'+escape(caption)+'</small></span><span class="passive-panel-meter" aria-hidden="true"><i></i></span>';
  if(button.innerHTML!==html)button.innerHTML=html;
  button.style.setProperty('--passive-progress',progress+'%');
  button.setAttribute('aria-label',aria);button.title=tooltip;
 }
 root.BOGameSpeedPresentation=Object.freeze({update,multiplier,setDialgaDeadline});
})(typeof globalThis!=='undefined'?globalThis:this);
