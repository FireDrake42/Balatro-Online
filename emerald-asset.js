/* Full supplied 1280×1216 frame/beetle, original archived unchanged.
 * Only the baked lettering was locally blanked, losslessly and reversibly.
 * Actual OWN progress and any committed rank gate come from the native host.
 * No saves, model normalization, clocks, RNG or progression writes.
 */
(function(root,factory){'use strict';const node=typeof module==='object'&&module.exports,api=factory(root,node?require('./emerald-progress'):root.BOEmeraldProgress);if(node)module.exports=api;else{root.BOEmeraldAsset=api.source;root.BOEmeraldPortrait=api;}})(typeof window!=='undefined'?window:globalThis,function(root,P){'use strict';
 const source='emerald-framed-portrait.png',smaragdos='smaragdos-portrait.png',LEVEL_KEY='aux.emerald.ui.3a522cc25197',NAME_KEY='aux.levels.ui.22a33b4ef0b3';
 const own=n=>Number.isInteger(n)&&n>=0&&n<=50?n:null;
 const revealed=n=>Number.isInteger(n)&&n>=10&&n<=100;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const portraits=new WeakMap();
 function evolved(level,playerLevel,tier){return revealed(playerLevel)&&own(level)!==null&&(level>=15||Number.isInteger(tier)&&tier>=13&&tier<=19);}
 function baseName(playerLevel){return !Number.isInteger(playerLevel)||playerLevel<=5||playerLevel>100?'???':revealed(playerLevel)?'Emerald':'a green beetle';}
 function name(level,playerLevel,tier){return evolved(level,playerLevel,tier)?'SMARAGDOS':baseName(playerLevel);}
 function localizedLabel(who,level,playerLevel){if(who==='???')return who;const key=who==='SMARAGDOS'?'uiC.companion.smaragdosLevel':!revealed(playerLevel)?NAME_KEY:own(level)!==null?LEVEL_KEY:null,fallback=revealed(playerLevel)&&own(level)!==null?who+' Level '+level:who,text=key&&root.BOTranslation?.t?.(key,{value1:level});return typeof text==='string'&&text!==key?text:fallback;}
 function label(level,playerLevel,tier){return localizedLabel(name(level,playerLevel,tier),level,playerLevel);}
 function roadmapLabel(text){const key='uiC.companion.openRoadmap',value=root.BOTranslation?.t?.(key,{label:text});return typeof value==='string'&&value!==key?value:text+', view your companion’s own roadmap';}
 function html(level,playerLevel,kind='',tier){
  const higher=evolved(level,playerLevel,tier),text=label(level,playerLevel,tier),appearance=P?.appearance?.(revealed(playerLevel)?own(level)||0:0)?.css||'',extra=kind==='blackjack'?' blackjack-emerald-photo':'';
  return '<span class="emerald-framed-portrait'+extra+'" role="img" aria-label="'+esc(text)+'" data-own-level="'+(revealed(playerLevel)?own(level)??'':'')+'" data-player-level="'+(Number.isInteger(playerLevel)?playerLevel:'')+'" data-emerald-appearance="'+(revealed(playerLevel)?own(level)||0:0)+'" style="'+esc(appearance)+'"><img src="'+(higher?smaragdos:source)+'" width="1280" height="1216"'+(higher?' style="aspect-ratio:1280 / 1216"':'')+' alt="" aria-hidden="true" draggable="false"><svg viewBox="0 0 1280 1216" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet"><text x="640" y="'+(higher?'1028':'1033')+'" text-anchor="middle" textLength="'+(higher?'730':'700')+'" lengthAdjust="spacingAndGlyphs" font-family="Georgia, Times New Roman, serif" font-size="'+(higher?'70':'82')+'" font-weight="700" fill="#fffdf2">'+esc(text)+'</text></svg></span>';
 }
 function set(element,key,value){if(element.getAttribute(key)!==value)element.setAttribute(key,value);}
 function update(element,level,playerLevel,tier){if(!element)return;const higher=evolved(level,playerLevel,tier),text=label(level,playerLevel,tier),leaf=element.querySelector('text'),art=element.querySelector('img');
  if(art){set(art,'src',higher?smaragdos:source);const ratio=higher?'1280 / 1216':'';if(art.style.aspectRatio!==ratio)art.style.aspectRatio=ratio;}
  if(leaf){set(leaf,'y',higher?'1028':'1033');set(leaf,'textLength',higher?'730':'700');set(leaf,'font-size',higher?'70':'82');}
  set(element,'data-own-level',String(revealed(playerLevel)?own(level)??'':''));set(element,'data-player-level',String(Number.isInteger(playerLevel)?playerLevel:''));set(element,'aria-label',text);if(leaf&&leaf.textContent!==text)leaf.textContent=text;
  const key=String(revealed(playerLevel)?own(level)||0:0),appearance=P?.appearance?.(Number(key))?.css;if(appearance&&element.dataset.emeraldAppearance!==key){element.style.cssText=appearance;element.dataset.emeraldAppearance=key;}
  const old=portraits.get(element);if(!old||old.level!==level||old.playerLevel!==playerLevel||old.tier!==tier)portraits.set(element,{level,playerLevel,tier});
 }
 function create(document,level,playerLevel,kind='',tier){const holder=document.createElement('span');holder.innerHTML=html(level,playerLevel,kind,tier);const element=holder.firstElementChild;update(element,level,playerLevel,tier);return element;}
 // SVG remains excluded from generic i18n. This narrowly scoped read-only
 // presentation listener refreshes ONLY these owned portrait labels/ARIA;
 // it never renders the app or touches any save/controller/question content.
 root.BOI18n?.onChange?.(()=>{for(const element of root.document?.querySelectorAll('.emerald-framed-portrait')||[]){
  const d=portraits.get(element);
  if(d){
   update(element,d.level,d.playerLevel,d.tier);
   const button=element.closest('.emerald-playing-roadmap,.emerald-photo-link');
   if(button&&evolved(d.level,d.playerLevel,d.tier))set(button,'aria-label',roadmapLabel(label(d.level,d.playerLevel,d.tier)));
  }else if(element.querySelector('img')?.getAttribute('src')===source){
   // Legacy string-rendered HTML can relabel its original art. DOM attributes
   // may never drive an evolution or become trusted portrait state.
   const level=Number(element.dataset.ownLevel),playerLevel=Number(element.dataset.playerLevel),text=localizedLabel(baseName(playerLevel),level,playerLevel),leaf=element.querySelector('text');
   set(element,'aria-label',text);if(leaf&&leaf.textContent!==text)leaf.textContent=text;
  }
 }});
 return Object.freeze({source,evolved,name,label,roadmapLabel,html,create,update});
});
