/* Browser presentation only. Boost is reversible, current-page-only; no saved preference. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.BOBrowserFPS=api;if(root.document)api.mount(root,false);}})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 function createMeter(){let first=null,frames=0,level=null,fps=null;return{reset(){first=null;frames=0;level=null;fps=null;},sample(at,nextLevel){if(!Number.isFinite(at)||!Number.isInteger(nextLevel)||nextLevel<1||nextLevel>100){this.reset();return{level:null,fps:null};}if(first===null||nextLevel!==level||at<first){first=at;frames=0;level=nextLevel;fps=null;}else{frames++;if(at-first>=1000){fps=frames*1000/(at-first);first=at;frames=0;}}return{level,fps};}};}
 function settingsHTML(){return '<section id="bo-fps-settings" class="bo-fps-settings" aria-labelledby="bo-fps-title"><h3 id="bo-fps-title">Performance</h3><p id="bo-fps-help" class="build-note">Boost FPS has two levels: ON removes decorative effects and makes text instant; MAX also flattens gradients, shadows and per-frame HUD work, so scrolling and big tables cost less. Game clocks, XP and rewards stay on. Current page only: resets OFF on reload. Higher FPS is not guaranteed.</p></section>';}
 function mount(w,counterEnabled=true){
  if(w.__boBrowserFPSCounter)return w.__boBrowserFPSCounter;
  const d=w.document,meter=createMeter(),node=d.createElement('span'),button=d.createElement('button');
  node.id='bo-browser-fps';node.className='bo-browser-fps';node.title='Measured browser animation frames per second; not game ticks or XP updates.';node.setAttribute('aria-label','Current player level and measured browser frames per second');
  button.type='button';button.id='bo-fps-boost';button.className='bo-fps-boost';button.setAttribute('aria-describedby','bo-fps-help');button.setAttribute('aria-pressed','false');
  let raf=null,epoch=0,dead=false,boost=0,nextPaint=0,current={level:null,fps:null};
  const BOOST_CLASS='fps-boost',MAX_CLASS='fps-boost-max',ULTRA_CLASS='fps-boost-ultra';
  function level(){try{return w.BOApp?.getProfile?.()?.progression?.level??null;}catch(_){return null;}}
  function available(){try{return !dead&&!d.hidden&&d.visibilityState==='visible'&&d.hasFocus()&&w.BOApp?.saveStatus?.()?.writable===true&&w.BONativePlayerXP?.status?.()?.paused===false;}catch(_){return false;}}
  function settingsHost(){
   let host=d.querySelector('#bo-fps-settings');if(host)return host;
   // Anchor to the real Settings form, not a translated title or another modal.
   const save=d.querySelector('#dialog-body [data-action="save-settings"]'),body=save?.closest('#dialog-body');
   if(!body)return null;body.insertAdjacentHTML('afterbegin',settingsHTML());return d.querySelector('#bo-fps-settings');
  }
  function paintCounter(paused=false){
   if(!counterEnabled||dead)return;
   const stats=w.__boRenderStats,render=stats&&Number.isFinite(stats.last)?' · render '+Math.round(stats.last)+'ms':'';
   const text=(current.level===null?'Player':'Lv'+current.level)+' · '+(paused?(boost===3?'FPS off (ULTRA)':'FPS paused'):current.fps===null?'measuring FPS':Math.round(current.fps)+' browser FPS')+render;if(node.textContent!==text)node.textContent=text;
   const header=d.querySelector('.topbar');if(header&&!node.isConnected)header.appendChild(node);
  }
  function apply(){
   const root=d.documentElement;
   root.classList.toggle(BOOST_CLASS,boost>0);
   root.classList.toggle(MAX_CLASS,boost>=2);
   root.classList.toggle(ULTRA_CLASS,boost===3);
   // ULTRA also stops the meter's own animation-frame loop: measuring the frame
   // rate is itself work, and at this tier the point is to spend nothing on it.
   if(boost===3){stop();paintCounter(true);}
   else if(counterEnabled&&!d.hidden&&raf===null)start();
  }
  function refreshSettings(){
   if(dead)return;const host=settingsHost();if(!host)return;
   const label='Boost FPS: '+(boost===3?'ULTRA':boost===2?'MAX':boost===1?'ON':'OFF');if(button.textContent!==label)button.textContent=label;button.setAttribute('aria-pressed',String(boost>0));button.setAttribute('aria-label',label+' — tap to cycle off, boost, max and ultra');button.disabled=!available();
   if(button.parentNode!==host)host.appendChild(button);
  }
  function activate(event){
   if(event.isTrusted!==true||!available())return;
   return w.BONativePlayerXP.handle(event,()=>{if(!available())return false;boost=(boost+1)%4;apply();refreshSettings();return true;},{owner:'ui:fps-boost',sourceWindow:w});
  }
  button.addEventListener('click',event=>{try{Promise.resolve(activate(event)).catch(()=>{});}catch(_){/* Native admission owns uncertainty reporting; never retry. */}});
  // A stopped meter cannot sample via an old RAF callback, even after re-enable.
  function schedule(ticket){raf=w.requestAnimationFrame(at=>{if(ticket!==epoch||dead||!counterEnabled)return;raf=null;if(d.hidden)return;current=meter.sample(at,boost===2&&current.level!==null?current.level:level());if(at>=nextPaint){paintCounter();refreshSettings();nextPaint=at+(boost?1000:250);}schedule(ticket);});}
  function stop(){epoch++;if(raf!==null)w.cancelAnimationFrame(raf);raf=null;meter.reset();current={level:current.level,fps:null};if(counterEnabled)paintCounter(true);}
  function start(){if(dead||!counterEnabled||d.hidden||raf!==null)return;meter.reset();nextPaint=0;current={level:level(),fps:null};paintCounter();schedule(epoch);}
  function visibility(){if(d.hidden)stop();else start();if(counterEnabled||button.isConnected)refreshSettings();}
  function setCounterEnabled(on){if(dead||counterEnabled===(on===true))return;counterEnabled=on===true;if(counterEnabled)start();else{stop();current={level:null,fps:null};node.remove();}refreshSettings();}
  function destroy(){if(dead)return;dead=true;stop();d.documentElement.classList.remove(BOOST_CLASS,MAX_CLASS,ULTRA_CLASS);node.remove();button.remove();d.removeEventListener('visibilitychange',visibility);w.removeEventListener('pagehide',stop);w.removeEventListener('pageshow',visibility);delete w.__boBrowserFPSCounter;}
  d.addEventListener('visibilitychange',visibility);w.addEventListener('pagehide',stop);w.addEventListener('pageshow',visibility);
  const controller=Object.freeze({view:()=>({...current,paused:!counterEnabled||d.hidden,boost}),boostEnabled:()=>boost,setCounterEnabled,refreshSettings,button,destroy});w.__boBrowserFPSCounter=controller;start();return controller;
 }
 return Object.freeze({createMeter,settingsHTML,mount});
});
