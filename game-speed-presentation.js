/* View-only native GS adapter: no rewards, storage, event minting or clock scaling. */
(function(root){'use strict';
 let receipt,dialgaUntil=0,levelHint=null;const wall=Date.now.bind(Date);
 const OCEAN_FACTOR=0.8;
 const ICY_FACTOR=0.8;
 const INVINCIBLE_FACTOR=1.2;
 const INVINCIBLE_TIER=13;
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
 const round2=(value)=>{const n=Number(value);return Number.isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:1;};
 const fmt=(value)=>{const n=round2(value);return Number.isInteger(n)?String(n):String(n);};
 function oceanOpen(){try{return !!(root.BOKrillionOceanUI&&typeof root.BOKrillionOceanUI.isOpen==='function'&&root.BOKrillionOceanUI.isOpen());}catch(_){return false;}}
 function speedParts(){
  let anim=1,voucher=1,boost=1,level50=1,icy=1,icySet=false,invincible=1;
  try{const prefs=root.BOApp&&typeof root.BOApp.getSettings==='function'?root.BOApp.getSettings():null;const n=Number(prefs&&prefs.speed);if(Number.isFinite(n)&&n>0)anim=Math.max(.25,Math.min(4,n));}catch(_){}
  try{const run=root.BOApp&&typeof root.BOApp.getRun==='function'?root.BOApp.getRun():null;const v=Number(root.BO&&typeof root.BO.runSpeed==='function'?root.BO.runSpeed(run):1);if(Number.isFinite(v)&&v>0)voucher=v;}catch(_){}
  try{const m=Number(multiplier());if(Number.isFinite(m)&&m>0)boost=m;}catch(_){}
  let lvl=levelHint;
  try{const prog=root.BOApp&&typeof root.BOApp.getProgress==='function'?root.BOApp.getProgress():null;const n=Number(prog&&prog.level);if(prog&&Number.isFinite(n))lvl=n;}catch(_){}
  if(Number.isFinite(Number(lvl))&&Number(lvl)>=50)level50=1.5;
  try{const KO=root.BOKrillionOcean,app=root.BOApp;const prof=app&&typeof app.getProfile==='function'?app.getProfile():null;if(KO&&prof&&typeof KO.activeSetFor==='function'){const set=KO.activeSetFor(prof.krillionDive);if(set&&set.id==='icy-set'){icy=ICY_FACTOR;icySet=true;}}}catch(_){}
  try{const app=root.BOApp,prof=app&&typeof app.getProfile==='function'?app.getProfile():null;const CS=root.BOCloudSave;const rank=CS&&CS.playerRank&&typeof CS.playerRank.read==='function'?CS.playerRank.read(prof):null;if(Number(rank&&rank.tier)>=INVINCIBLE_TIER)invincible=INVINCIBLE_FACTOR;}catch(_){}
  const open=oceanOpen(),ocean=open?OCEAN_FACTOR:1,base=anim*voucher*boost*level50*invincible,effective=base*ocean*icy;
  return {anim,voucher,boost,level50,invincible,ocean,oceanOpen:open,icy,icySet,base,effective};
 }
 function globalSpeed(){
  const p=speedParts(),display=fmt(p.effective);
  const label=tr('uiC.gameSpeed.globalLabel','Global Game Speed');
  const breakdown=tr('uiC.gameSpeed.globalBreakdown','Animation speed ×{anim} · Speed voucher ×{voucher} · Global Game Speed boost ×{boost}',{anim:fmt(p.anim),voucher:fmt(p.voucher),boost:fmt(p.boost)})+(p.level50>1?' · '+tr('uiC.gameSpeed.globalLevel50','Level 50 ×{level50}',{level50:fmt(p.level50)}):'')+(p.invincible>1?' · '+tr('uiC.gameSpeed.globalInvincible','Invincible ×{invincible}',{invincible:fmt(p.invincible)}):'')+(p.oceanOpen?' · '+tr('uiC.gameSpeed.globalOcean','Ocean ×{ocean}',{ocean:fmt(OCEAN_FACTOR)}):'')+(p.icySet?' · '+tr('uiC.gameSpeed.globalIcy','Icy Set ×{icy}',{icy:fmt(ICY_FACTOR)}):'');
  const valueText=tr('uiC.gameSpeed.globalValue','Global Game Speed ×{value}',{value:display});
  const aria=tr('uiC.gameSpeed.globalAria','{title}. {breakdown}.',{title:valueText,breakdown});
  const durationScale=Math.max(1e-6,Math.round((1/p.effective)*1e6)/1e6);
  return Object.freeze({label,display,value:round2(p.effective),valueText,breakdown,aria,titleAttr:valueText+' · '+breakdown,anim:p.anim,voucher:p.voucher,boost:p.boost,level50:p.level50,invincible:p.invincible,ocean:p.ocean,oceanOpen:p.oceanOpen,icy:p.icy,icySet:p.icySet,base:p.base,durationScale});
 }
 function paintPanelSpeed(d,stack){
  let el=d.querySelector('#panel-game-speed');
  if(!el){
   el=d.createElement('div');el.id='panel-game-speed';el.className='faucet-speed panel-speed';el.dataset.panelSpeed='';
   el.setAttribute('role','status');el.setAttribute('aria-live','off');el.setAttribute('aria-atomic','true');
   el.innerHTML='<span class="faucet-speed-label" data-panel-speed-label></span><strong class="faucet-speed-value" data-panel-speed-value></strong>';
  }
  if(el.parentNode!==stack||stack.firstElementChild!==el)stack.insertBefore(el,stack.firstChild);
  const gs=globalSpeed(),label=el.firstElementChild,value=el.lastElementChild;
  if(label&&label.textContent!==gs.label)label.textContent=gs.label;
  const valueText='×'+gs.display;if(value&&value.textContent!==valueText)value.textContent=valueText;
  if(el.dataset.speed!==gs.display)el.dataset.speed=gs.display;
  const aria=gs.aria||gs.valueText||('Global Game Speed ×'+gs.display);
  if(el.getAttribute('aria-label')!==aria)el.setAttribute('aria-label',aria);
  const tip=gs.titleAttr||aria;if(el.title!==tip)el.title=tip;
}
function update(state,level,writable){
  receipt=state;levelHint=Number.isInteger(level)?level:levelHint;const d=root.document;if(!d)return;
  const stack=d.querySelector('#passive-earnings-stack');if(!stack)return;
  paintPanelSpeed(d,stack);
  let button=d.querySelector('#game-speed-button');
  if(!button){button=d.createElement('button');button.id='game-speed-button';button.type='button';button.dataset.action='game-speed';stack.append(button);}
  button.className='passive-xp-button game-speed-button';
  const lvl=Number.isInteger(level)?level:50;
  const info=root.BOGameSpeed.info(receipt,wall()),cooldownMs=root.BOGameSpeed.cooldownForLevel(lvl),cooldownMinutes=Math.round(cooldownMs/60000);
  const boost=info.phase==='active'?info.multiplier:root.BOGameSpeed.multiplierForLevel(lvl);
  const ms=info.phase==='active'?info.activeRemainingMs:info.phase==='cooldown'?info.cooldownRemainingMs:0;
  const seconds=Math.ceil(Math.max(0,ms)/1000),clock=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  button.hidden=lvl<50;button.disabled=!writable||info.phase!=='ready';button.dataset.phase=info.phase;button.dataset.state=info.phase;
  const title=tr('uiC.gameSpeed.title','Global Game Speed ×{boost}',{boost});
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
 root.BOGameSpeedPresentation=Object.freeze({update,multiplier,setDialgaDeadline,globalSpeed,OCEAN_FACTOR,ICY_FACTOR,INVINCIBLE_FACTOR,INVINCIBLE_TIER});
})(typeof globalThis!=='undefined'?globalThis:this);
