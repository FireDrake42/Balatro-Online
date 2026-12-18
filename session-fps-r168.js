/* Browser presentation only. Boost is reversible, current-page-only; no saved preference. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.BOBrowserFPS=api;if(root.document)api.mount(root,false);}})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 function createMeter(){let first=null,frames=0,level=null,fps=null;return{reset(){first=null;frames=0;level=null;fps=null;},sample(at,nextLevel){if(!Number.isFinite(at)||!Number.isInteger(nextLevel)||nextLevel<1||nextLevel>100){this.reset();return{level:null,fps:null};}if(first===null||nextLevel!==level||at<first){first=at;frames=0;level=nextLevel;fps=null;}else{frames++;if(at-first>=1000){fps=frames*1000/(at-first);first=at;frames=0;}}return{level,fps};}};}
 function settingsHTML(){return '<section id="bo-fps-settings" class="bo-fps-settings" aria-labelledby="bo-fps-title"><h3 id="bo-fps-title" data-i18n="settings.fps.title">Performance</h3><p id="bo-fps-help" class="build-note" data-i18n="settings.fps.help">Boost FPS has two levels: ON removes decorative effects and makes text instant; MAX also flattens gradients, shadows and per-frame HUD work, so scrolling and big tables cost less. Game clocks, XP and rewards stay on. Current page only: resets OFF on reload. Higher FPS is not guaranteed.</p><button type="button" id="bo-fps-report" class="bo-fps-boost" data-i18n="settings.fps.report">Copy performance report</button><pre id="bo-fps-report-out" class="build-note" hidden></pre></section>';}
 function mount(w,counterEnabled=true){
  if(w.__boBrowserFPSCounter)return w.__boBrowserFPSCounter;
  const d=w.document,meter=createMeter(),node=d.createElement('span'),button=d.createElement('button');
  const tr=(key,fallback,params)=>{try{const text=w.BOTranslation?.t?.(key,params);return typeof text==='string'&&text!==key?text:fallback;}catch(_){return fallback;}};
  node.id='bo-browser-fps';node.className='bo-browser-fps';node.title=tr('settings.fps.counter.title','Measured browser animation frames per second; not game ticks or XP updates.');node.setAttribute('aria-label',tr('settings.fps.counter.aria','Current player level and measured browser frames per second'));
  button.type='button';button.id='bo-fps-boost';button.className='bo-fps-boost';button.setAttribute('aria-describedby','bo-fps-help');button.setAttribute('aria-pressed','false');
  let raf=null,epoch=0,dead=false,boost=0,nextPaint=0,current={level:null,fps:null},offLocale=null;
  const BOOST_CLASS='fps-boost',MAX_CLASS='fps-boost-max',ULTRA_CLASS='fps-boost-ultra';
  function level(){try{return w.BOApp?.getProfile?.()?.progression?.level??null;}catch(_){return null;}}
  function available(){try{return !dead&&!d.hidden&&d.visibilityState==='visible'&&d.hasFocus()&&w.BOApp?.saveStatus?.()?.writable===true&&w.BONativePlayerXP?.status?.()?.paused===false;}catch(_){return false;}}
  function settingsHost(){
   let host=d.querySelector('#bo-fps-settings');if(host)return host;
   // Anchor to the real Settings form, not a translated title or another modal.
   const save=d.querySelector('#dialog-body [data-action="save-settings"]'),body=save?.closest('#dialog-body');
   if(!body)return null;/* Themes lead the sheet (v19-26·z): the Performance block follows it, never covers it. */const themes=body.querySelector('.settings-themes');if(themes)themes.insertAdjacentHTML('afterend',settingsHTML());else body.insertAdjacentHTML('afterbegin',settingsHTML());return d.querySelector('#bo-fps-settings');
  }
  function paintCounter(paused=false){
   if(!counterEnabled||dead)return;
   const stats=w.__boRenderStats,render=stats&&Number.isFinite(stats.last)?tr('settings.fps.counter.render',' · render {ms}ms',{ms:Math.round(stats.last)}):'';
   const levelText=current.level===null?tr('settings.fps.counter.player','Player'):tr('settings.fps.counter.level','Lv{level}',{level:current.level});
   const status=paused?(boost===3?tr('settings.fps.counter.ultraOff','FPS off (ULTRA)'):tr('settings.fps.counter.paused','FPS paused')):current.fps===null?tr('settings.fps.counter.measuring','measuring FPS'):tr('settings.fps.counter.fps','{fps} browser FPS',{fps:Math.round(current.fps)});
   const text=levelText+' · '+status+render;if(node.textContent!==text)node.textContent=text;
   node.title=tr('settings.fps.counter.title','Measured browser animation frames per second; not game ticks or XP updates.');
   node.setAttribute('aria-label',tr('settings.fps.counter.aria','Current player level and measured browser frames per second'));
   const header=d.querySelector('.topbar');if(header&&!node.isConnected)header.appendChild(node);
  }
  function cycle(){boost=(boost+1)%4;apply();refreshSettings();return true;}
  function apply(){
   const root=d.documentElement;
   root.classList.toggle(BOOST_CLASS,boost>0);
   root.classList.toggle(MAX_CLASS,boost>=2);
   root.classList.toggle(ULTRA_CLASS,boost===3);
   // ULTRA also stops the meter's own animation-frame loop: measuring the frame
   // rate is itself work, and at this tier the point is to spend nothing on it.
   // The report overlay needs a live frame rate even on ULTRA, where the meter
   // would normally stop. Measurement only; the styling tier is unchanged.
   const measuring=!!d.querySelector('#bo-perf-overlay');
   if(boost===3&&!measuring){stop();paintCounter(true);}
   else if(!d.hidden&&raf===null)start();
  }
  let renderTimes=[],lastCount=0,overlayFps=null,ticks=0,overlayPaint=null;
  function perfReport(){
   const stats=w.__boRenderStats||{},nav=w.navigator||{},mem=w.performance&&w.performance.memory;
   return JSON.stringify({
    at:new Date().toISOString(),
    boost:['off','on','max','ultra'][boost]||boost,
    fps:current.fps===null?null:Math.round(current.fps),
    fpsNow:overlayFps===null?null:Math.round(overlayFps),
    ticks:ticks,
    level:current.level,
    render:{count:stats.count||0,lastMs:stats.last?Math.round(stats.last):null,maxMs:stats.max?Math.round(stats.max):null,recent:(()=>{const now=Date.now();renderTimes=renderTimes.filter(t=>now-t<10000);if(stats.count>lastCount){for(let i=lastCount;i<stats.count;i++)renderTimes.push(now);lastCount=stats.count;}return renderTimes.length;})()}, 
    dom:{nodes:d.getElementsByTagName('*').length,html:Math.round(d.documentElement.innerHTML.length/1024)+'KB'},
    viewport:{w:w.innerWidth,h:w.innerHeight,dpr:w.devicePixelRatio},
    memory:mem?{usedMB:Math.round(mem.usedJSHeapSize/1048576),limitMB:Math.round(mem.jsHeapSizeLimit/1048576)}:null,
    ua:String(nav.userAgent||'').slice(0,120)
   },null,1);
  }
  function showReport(){
   const out=d.querySelector('#bo-fps-report-out');if(!out)return;
   const text=perfReport();
   out.hidden=false;out.textContent=text;
   try{w.navigator?.clipboard?.writeText(text).catch(()=>{});}catch(_){}
  }
  function refreshSettings(){
   if(dead)return;const host=settingsHost();if(!host)return;
   const label=boost===3?tr('settings.fps.boost.ultra','Boost FPS: ULTRA'):boost===2?tr('settings.fps.boost.max','Boost FPS: MAX'):boost===1?tr('settings.fps.boost.on','Boost FPS: ON'):tr('settings.fps.boost.off','Boost FPS: OFF');if(button.textContent!==label)button.textContent=label;button.setAttribute('aria-pressed',String(boost>0));button.setAttribute('aria-label',tr('settings.fps.boostAria','{label} — tap to cycle off, boost, max and ultra',{label}));button.disabled=!available();
   if(button.parentNode!==host)host.appendChild(button);
   const report=d.querySelector('#bo-fps-report');
   if(report&&!report.__boWired){report.__boWired=true;report.addEventListener('click',event=>{try{showReport();}catch(_){}});}
  }
  function activate(event){
   if(event.isTrusted!==true||!available())return;
   return w.BONativePlayerXP.handle(event,()=>{if(!available())return false;return cycle();},{owner:'ui:fps-boost',sourceWindow:w});
  }
  button.addEventListener('click',event=>{try{Promise.resolve(activate(event)).catch(()=>{});}catch(_){/* Native admission owns uncertainty reporting; never retry. */}});
  // A stopped meter cannot sample via an old RAF callback, even after re-enable.
  function schedule(ticket){raf=w.requestAnimationFrame(at=>{if(ticket!==epoch||dead||!counterEnabled)return;raf=null;if(d.hidden)return;current=meter.sample(at,boost===2&&current.level!==null?current.level:level());if(at>=nextPaint){paintCounter();refreshSettings();nextPaint=at+(boost?1000:250);}schedule(ticket);});}
  function stop(){epoch++;if(raf!==null)w.cancelAnimationFrame(raf);raf=null;meter.reset();current={level:current.level,fps:null};if(counterEnabled)paintCounter(true);}
  function start(){if(dead||!counterEnabled||d.hidden||raf!==null)return;meter.reset();nextPaint=0;current={level:level(),fps:null};paintCounter();schedule(epoch);}
  function visibility(){if(d.hidden)stop();else start();if(counterEnabled||button.isConnected)refreshSettings();}
  function setCounterEnabled(on){if(dead||counterEnabled===(on===true))return;counterEnabled=on===true;if(counterEnabled)start();else{stop();current={level:null,fps:null};node.remove();}refreshSettings();}
  function destroy(){if(dead)return;dead=true;overlayPaint=null;if(typeof offLocale==='function'){try{offLocale();}catch(_){}}offLocale=null;stop();d.documentElement.classList.remove(BOOST_CLASS,MAX_CLASS,ULTRA_CLASS);node.remove();button.remove();d.removeEventListener('visibilitychange',visibility);w.removeEventListener('pagehide',stop);w.removeEventListener('pageshow',visibility);delete w.__boBrowserFPSCounter;}
  // A URL-triggered report: no settings dialog, no menu hunting. Open the game
  // once with ?perf=1 and the numbers appear on top of the table.
  function perfOverlay(){
   try{
    if(!/[?&]perf=1/.test(String(w.location?.search||'')))return;
    const box=d.createElement('div');
    box.id='bo-perf-overlay';
    box.setAttribute('style','position:fixed;inset:8px;z-index:2147483647;background:#101820;color:#e8f1e4;border:2px solid #7fa7a0;border-radius:10px;padding:12px;overflow:auto;font:12px/1.45 ui-monospace,monospace');
    const pre=d.createElement('pre');pre.setAttribute('style','white-space:pre-wrap;margin:0 0 8px');pre.textContent=perfReport();
    const mode=d.createElement('button');mode.type='button';mode.id='bo-perf-boost';mode.setAttribute('style','min-height:44px;padding:8px 16px;margin-right:8px;border-radius:8px;border:1px solid #ffe478;background:#3a3517;color:#ffe478');
    let copied=false;
    const paintMode=()=>{const modes=[tr('settings.fps.overlay.off','OFF'),tr('settings.fps.overlay.on','ON'),tr('settings.fps.overlay.max','MAX'),tr('settings.fps.overlay.ultra','ULTRA')];mode.textContent=tr('settings.fps.overlay.boost','Boost: {mode} (tap to change)',{mode:modes[boost]||modes[0]});};
    let timer=null;
    const close=d.createElement('button');close.type='button';close.setAttribute('style','min-height:44px;padding:8px 16px;margin-right:8px;border-radius:8px;border:1px solid #7fa7a0;background:#173a35;color:#e8f1e4');
    close.addEventListener('click',()=>{box.remove();try{w.clearInterval(timer);}catch(_){}});
    const copy=d.createElement('button');copy.type='button';copy.setAttribute('style',close.getAttribute('style'));
    copy.addEventListener('click',()=>{try{w.navigator?.clipboard?.writeText(pre.textContent).catch(()=>{});copied=true;paintOverlay();}catch(_){}});
    const paintOverlay=()=>{paintMode();close.textContent=tr('settings.fps.overlay.close','Close');copy.textContent=copied?tr('settings.fps.overlay.copied','Copied'):tr('settings.fps.overlay.copy','Copy');};
    paintOverlay();overlayPaint=paintOverlay;
    mode.addEventListener('click',()=>{try{cycle();paintOverlay();}catch(_){}});
    box.append(pre,mode,copy,close);(d.body||d.documentElement).appendChild(box);
    // Live values: a one-shot snapshot is taken before the table has drawn.
    timer=w.setInterval(()=>{try{if(!box.isConnected){w.clearInterval(timer);return;}pre.textContent=perfReport();}catch(_){}},1000);
    // Independent frame sampling: the meter stops under ULTRA, and ULTRA is
    // exactly the state we want to measure.
    let frames=0,mark=-1;
    const tick=t=>{try{ticks++;frames++;if(mark<0)mark=t;else if(t-mark>=1000){overlayFps=frames*1000/(t-mark);frames=0;mark=t;}w.requestAnimationFrame(tick);}catch(_){}};
    w.requestAnimationFrame(tick);
   }catch(_){}
  }
  d.addEventListener('visibilitychange',visibility);w.addEventListener('pagehide',stop);w.addEventListener('pageshow',visibility);
  try{perfOverlay();}catch(_){}
  const controller=Object.freeze({view:()=>({...current,paused:!counterEnabled||d.hidden,boost}),boostEnabled:()=>boost,setCounterEnabled,refreshSettings,button,destroy});w.__boBrowserFPSCounter=controller;try{offLocale=w.BOTranslation?.onChange?.(()=>{if(dead)return;overlayPaint?.();refreshSettings();if(counterEnabled)paintCounter();});}catch(_){offLocale=null;}start();return controller;
 }
 return Object.freeze({createMeter,settingsHTML,mount});
});
