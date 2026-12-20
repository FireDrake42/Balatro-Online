/*OCEAN-SCENE-BEGIN frozen approved art, ported by content (sha256 2f93f77137bdd67d7853...)*/
/* Cosmetic renderer only: never reads native models, money, clocks or preferences. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOOceanScene=api;})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const COUNTS=Object.freeze({fish:100,krill:300,shrimp:200,sharks:10,eels:190,lobsters:150,turtles:50});
const SIZES={fish:24,krill:7,shrimp:15,sharks:86,eels:38,lobsters:29,turtles:45};
const fract=n=>((n%1)+1)%1;
function clampSpeed(v){return typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1.3,v)):.8;}
function advanceTime(t,delta,speed){return ((Number.isFinite(t)?t:0)+Math.max(0,Math.min(100,Number.isFinite(delta)?delta:0))/1000*clampSpeed(speed))%86400;}
function population(seed){let s=Number.isFinite(seed)?seed>>>0:75;const rand=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296),out=[];
 for(const species of Object.keys(COUNTS))for(let i=0;i<COUNTS[species];i++){let y=.15+rand()*.72;if(species==='lobsters')y=.79+rand()*.18;if(species==='eels')y=.54+rand()*.4;if(species==='krill')y=.28+rand()*.55;
 out.push(Object.freeze({species,x:rand(),y,phase:rand()*6.283,scale:.55+rand()*.65,dir:rand()<.5?-1:1,velocity:(species==='sharks'?.012:species==='eels'?.008:.003+rand()*.009)}));}return Object.freeze(out);}
function position(a,time){const t=Number.isFinite(time)?time%86400:0;return {x:fract(a.x+t*a.velocity*a.dir)*1.08-.04,y:Math.max(.03,Math.min(.98,a.y+Math.sin(t*.6+a.phase)*.012))};}
function mount(container,options){
 options=options||{};if(!container||!container.ownerDocument)throw new TypeError('Scene requires its own container');
 const doc=container.ownerDocument,view=doc.defaultView,canvas=doc.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas2D unavailable');
 canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block';container.appendChild(canvas);
 const animals=population(options.seed),speed=clampSpeed(options.speed),media=view.matchMedia('(prefers-reduced-motion: reduce)');
 let w=1,h=1,dpr=1,time=0,raf=0,last=null,lastPaint=null,frames=0,disposed=false,drawn=0,background=null;
 const make=(width,height)=>{const c=doc.createElement('canvas');c.width=width;c.height=height;return c;};
 const atlas={};
 function ellipse(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,6.283);c.fill();}
 function line(c,points,color,width){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(points[0],points[1]);for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);c.stroke();}
 function triangle(c,x1,y1,x2,y2,x3,y3,color){c.fillStyle=color;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.lineTo(x3,y3);c.closePath();c.fill();}
 for(const species of Object.keys(COUNTS)){const sprite=make(128,64),c=sprite.getContext('2d');c.translate(64,32);
  if(species==='fish'){triangle(c,-24,0,-46,-16,-46,16,'#ee9d50');ellipse(c,0,0,30,14,'#efbd6d');triangle(c,0,-9,10,-23,20,-8,'#db8e45');line(c,[6,-11,6,10],'#f8e7bd',5);ellipse(c,21,-3,2.5,2.5,'#163a45');}
  if(species==='krill'){ellipse(c,0,0,29,7,'#ecb9a0');triangle(c,-24,0,-42,-10,-42,9,'#d89882');line(c,[19,-2,48,-14],'#f6d0b6',2);for(let i=-16;i<18;i+=8)line(c,[i,4,i+4,15],'#efbfa5',2);ellipse(c,22,-3,2,2,'#353c43');}
  if(species==='shrimp'){c.strokeStyle='#f6b18c';c.lineWidth=13;c.beginPath();c.arc(-1,-5,19,-.6,2.8);c.stroke();for(let i=0;i<5;i++){const a=i*.52;line(c,[Math.cos(a)*15-1,Math.sin(a)*15-5,Math.cos(a)*24-1,Math.sin(a)*24-5],'#bc6e61',2);}line(c,[15,-14,45,-25],'#fad0ad',2);triangle(c,-18,3,-42,0,-32,19,'#e89978');ellipse(c,17,-13,2,2,'#163c49');}
  if(species==='sharks'){triangle(c,-29,0,-57,-22,-49,19,'#426e80');ellipse(c,0,0,39,12,'#80a5ae');ellipse(c,4,5,29,5,'#c0d2ca');triangle(c,-5,-7,4,-31,18,-6,'#547f90');triangle(c,0,4,-12,22,20,10,'#52788a');ellipse(c,30,-3,2,2,'#102f40');line(c,[20,1,21,8],'#456e7c',2);}
  if(species==='eels'){c.strokeStyle='#588a73';c.lineWidth=11;c.lineCap='round';c.beginPath();c.moveTo(-51,4);c.bezierCurveTo(-22,-22,-9,21,25,0);c.stroke();ellipse(c,29,0,13,7,'#a1ae68');ellipse(c,35,-2,2,2,'#142f3d');line(c,[-29,-3,-19,6],'#c6bb70',3);}
  if(species==='lobsters'){for(let i=-14;i<18;i+=8){line(c,[i,-4,i-8,-19],'#e39375',3);line(c,[i,5,i-8,20],'#e39375',3);}ellipse(c,0,0,22,10,'#bd654e');for(let i=-14;i<5;i+=7)line(c,[i,-7,i,8],'#f2a278',2);ellipse(c,30,-15,12,8,'#da8a67');ellipse(c,30,15,12,8,'#da8a67');line(c,[14,-4,25,-14],'#cd7c58',5);line(c,[14,4,25,14],'#cd7c58',5);triangle(c,-21,0,-40,-12,-40,12,'#d58664');}
  if(species==='turtles'){ellipse(c,31,0,10,7,'#a4bd7b');ellipse(c,-20,-14,14,5,'#739b79');ellipse(c,11,-18,16,6,'#7cae8c');ellipse(c,-20,14,14,5,'#739b79');ellipse(c,11,18,16,6,'#7cae8c');ellipse(c,0,0,28,21,'#4e805c');ellipse(c,0,0,22,16,'#7d9866');c.strokeStyle='#c1b784';c.lineWidth=2;c.beginPath();for(let i=0;i<7;i++){const a=i/6*6.283,x=Math.cos(a)*14,y=Math.sin(a)*12;if(i===0)c.moveTo(x,y);else c.lineTo(x,y);}c.stroke();line(c,[-22,0,22,0],'#b6b17d',2);ellipse(c,35,-2,2,2,'#243f3d');}
  atlas[species]=sprite;
 }
 // Environment-only hash: independent of the unchanged population PRNG.
 function environmentNoise(x,y){let n=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^0x53a91d7;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
 const sandTexture=make(192,128),lightTexture=make(256,256),caustics=make(256,128);
 // Small, bounded tiles are computed once; never allocate pixels in paint().
 {const c=sandTexture.getContext('2d'),im=c.createImageData(192,128);for(let y=0;y<128;y++)for(let x=0;x<192;x++){const i=(y*192+x)*4,grain=(environmentNoise(x,y)-.5)*14,ripple=Math.sin((y+Math.sin(x*.025)*6)*.43)*3;im.data[i]=235+grain+ripple;im.data[i+1]=210+grain+ripple;im.data[i+2]=149+grain+ripple;im.data[i+3]=255;}c.putImageData(im,0,0);}
 {const c=lightTexture.getContext('2d'),im=c.createImageData(256,256);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const xx=x/255,yy=y/255;let light=0;for(let k=0;k<5;k++){const center=.025+k*.205+yy*.26+Math.sin(k*1.9)*.025,width=.016+yy*.044;light+=Math.exp(-Math.pow((xx-center)/width,2)*.5);}const i=(y*256+x)*4;im.data[i]=255;im.data[i+1]=231;im.data[i+2]=153;im.data[i+3]=Math.min(84,light*Math.pow(1-yy,1.25)*72);}c.putImageData(im,0,0);}
 {const c=caustics.getContext('2d'),im=c.createImageData(256,128);for(let y=0;y<128;y++)for(let x=0;x<256;x++){const wave=Math.sin(x*.108+Math.sin(y*.083)*2.1)+Math.sin(y*.131+Math.sin(x*.057)*2.2),line=Math.exp(-Math.abs(wave)*12),i=(y*256+x)*4;im.data[i]=190;im.data[i+1]=241;im.data[i+2]=245;im.data[i+3]=line*155;}c.putImageData(im,0,0);}
 function resize(){if(disposed)return;const r=container.getBoundingClientRect();w=Math.max(1,Math.round(r.width));h=Math.max(1,Math.round(r.height));dpr=Math.max(.5,Math.min(1.5,Number.isFinite(view.devicePixelRatio)?view.devicePixelRatio:1));canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  if(background){background.width=0;background.height=0;}background=make(Math.ceil(w*dpr),Math.ceil(h*dpr));const b=background.getContext('2d');b.scale(dpr,dpr);const g=b.createLinearGradient(0,0,w*.2,h);g.addColorStop(0,'#54d8c7');g.addColorStop(.18,'#1abebc');g.addColorStop(.55,'#137eae');g.addColorStop(1,'#155584');b.fillStyle=g;b.fillRect(0,0,w,h);b.drawImage(lightTexture,0,0,w,h);
  const glow=b.createRadialGradient(w*.16,h*.025,0,w*.16,h*.025,w*.83);glow.addColorStop(0,'rgba(255,235,164,.25)');glow.addColorStop(.55,'rgba(86,222,211,.075)');glow.addColorStop(1,'rgba(4,39,93,.31)');b.fillStyle=glow;b.fillRect(0,0,w,h);
  // Irregular warm sand shelf, textured grains and low-contrast perspective ripples.
  b.save();b.beginPath();b.moveTo(0,h);for(let x=0;x<=w+24;x+=24)b.lineTo(x,h*(.795+.015*Math.sin(x*.005)+.008*Math.sin(x*.017)));b.lineTo(w,h);b.closePath();b.clip();b.fillStyle=b.createPattern(sandTexture,'repeat');b.fillRect(0,h*.72,w,h*.28);const depth=b.createLinearGradient(0,h*.75,0,h);depth.addColorStop(0,'rgba(19,130,151,.3)');depth.addColorStop(1,'rgba(218,171,75,.12)');b.fillStyle=depth;b.fillRect(0,h*.72,w,h*.28);
  for(let j=0;j<18;j++){b.beginPath();for(let x=0;x<=w+24;x+=24){const y=h*(.8+j*.012)+Math.sin(x*.012+j*.62)*(1.2+j*.2);x?b.lineTo(x,y):b.moveTo(x,y);}b.strokeStyle='rgba(255,235,168,.20)';b.lineWidth=.7+j*.025;b.stroke();}
  for(let i=0;i<16;i++){const x=environmentNoise(i,7)*w,y=h*(.83+environmentNoise(i,11)*.15),size=5+environmentNoise(i,13)*17;b.save();b.translate(x+size*.3,y+size*.22);b.scale(1,.29);const shadow=b.createRadialGradient(0,0,0,0,0,size*2.2);shadow.addColorStop(0,'rgba(9,58,78,.25)');shadow.addColorStop(1,'rgba(9,58,78,0)');b.fillStyle=shadow;b.fillRect(-size*2.2,-size*2.2,size*4.4,size*4.4);b.restore();const stone=b.createRadialGradient(x-size*.28,y-size*.32,0,x,y,size*1.1);stone.addColorStop(0,'#c4b38b');stone.addColorStop(.45,'#739da4');stone.addColorStop(1,'#315f78');b.fillStyle=stone;b.beginPath();b.moveTo(x-size,y);b.bezierCurveTo(x-size*.85,y-size*.5,x-size*.2,y-size*.7,x+size*.35,y-size*.45);b.bezierCurveTo(x+size*.9,y-size*.5,x+size*1.15,y+size*.1,x+size*.8,y+size*.25);b.bezierCurveTo(x+size*.15,y+size*.5,x-size*.8,y+size*.35,x-size,y);b.fill();if(i%3===0)for(let k=0;k<5;k++){b.beginPath();b.moveTo(x+k*2,y);b.bezierCurveTo(x+k*2-4,y-9,x+k*3+Math.sin(i+k)*12,y-17,x+k*2+Math.sin(i+k)*8,y-20-environmentNoise(i,k)*18);b.strokeStyle='rgba(25,137,102,.78)';b.lineWidth=1.1;b.stroke();}}
  b.restore();paint();
 }
 function paint(){if(disposed||!background)return;ctx.clearRect(0,0,w,h);ctx.drawImage(background,0,0,w,h);ctx.save();ctx.translate(Math.sin(time*.075)*3,Math.cos(time*.06)*2);
  ctx.save();ctx.globalCompositeOperation='screen';const shift=Math.sin(time*.1)*12;ctx.globalAlpha=.16;ctx.drawImage(caustics,shift-20,h*.15,w+40,h*.84);ctx.globalAlpha=.09;ctx.drawImage(caustics,-shift-24,h*.65,w+48,h*.4);ctx.restore();drawn=0;
  const screenScale=Math.max(.58,Math.min(1,w/1000));for(const a of animals){const x=fract(a.x+time*a.velocity*a.dir)*1.08-.04,y=Math.max(.03,Math.min(.98,a.y+Math.sin(time*.6+a.phase)*.012));const size=SIZES[a.species]*a.scale*screenScale;if(x*w<-size||x*w>w+size)continue;ctx.save();ctx.translate(x*w,y*h);ctx.scale(a.dir,1);ctx.globalAlpha=.52+a.y*.43;ctx.drawImage(atlas[a.species],-size/2,-size/4,size,size/2);ctx.restore();drawn++;}
  ctx.strokeStyle='rgba(202,239,245,.17)';ctx.lineWidth=.65;for(let i=0;i<14;i++){const x=(i*.137%1)*w,y=(1-fract(i*.079+time*.013))*h;ctx.beginPath();ctx.arc(x,y,.6+(i%3)*.35,0,6.283);ctx.stroke();}
  if(!media.matches){ctx.font='12px system-ui';ctx.fillStyle='rgba(229,246,228,.76)';const phase=time%24;if(phase<4){const x=w*.72,y=h*.57;ctx.fillStyle='rgba(9,53,65,.6)';ctx.fillRect(Math.min(w-141,x)-5,y-17,139,23);ctx.fillStyle='rgba(229,246,228,.86)';ctx.fillText('just keep swimming',Math.min(w-135,x),y);}}
  ctx.restore();frames++;
 }
 function stop(){if(raf)view.cancelAnimationFrame(raf);raf=0;last=null;lastPaint=null;}
 function tick(stamp){raf=0;if(disposed||doc.hidden||media.matches)return;if(last===null)last=stamp;const delta=stamp-last;last=stamp;time=advanceTime(time,delta,speed);if(lastPaint===null||stamp-lastPaint>=1000/30-.1){paint();lastPaint=stamp;}raf=view.requestAnimationFrame(tick);}
 function sync(){stop();if(disposed)return;if(!doc.hidden){paint();if(!media.matches)raf=view.requestAnimationFrame(tick);}}
 const onResize=()=>resize();let observer=null;if(view.ResizeObserver){observer=new view.ResizeObserver(onResize);observer.observe(container);}else view.addEventListener('resize',onResize);
 doc.addEventListener('visibilitychange',sync);if(media.addEventListener)media.addEventListener('change',sync);else media.addListener(sync);
 resize();sync();
 return Object.freeze({inspect(){return Object.freeze({counts:COUNTS,total:animals.length,frames,drawn,time,speed,dpr,width:w,height:h,rafScheduled:!!raf,reducedMotion:media.matches,hidden:doc.hidden,disposed,domCanvases:container.querySelectorAll('canvas').length,environment:Object.freeze({version:2,cached:!disposed,cacheCount:[sandTexture,lightTexture,caustics].filter(c=>c.width>0).length,texelBudget:sandTexture.width*sandTexture.height+lightTexture.width*lightTexture.height+caustics.width*caustics.height,cacheBuilds:1})});},dispose(){if(disposed)return;disposed=true;stop();if(observer)observer.disconnect();else view.removeEventListener('resize',onResize);doc.removeEventListener('visibilitychange',sync);if(media.removeEventListener)media.removeEventListener('change',sync);else media.removeListener(sync);canvas.remove();for(const key of Object.keys(atlas)){atlas[key].width=0;atlas[key].height=0;}background.width=0;background.height=0;for(const c of [caustics,sandTexture,lightTexture]){c.width=0;c.height=0;}}});
}
return Object.freeze({COUNTS,population,clampSpeed,advanceTime,position,mount});
});

/*OCEAN-SCENE-END*/
'use strict';
/* World map: a navigable planet with goal banners.
   Read-only projection of the real PROFILE. No storage writes, no new keys,
   no change to PROFILE/RUN/settings, and no engine dependency. */
(function () {
  const T = {
    'en-US': {
      open: 'World', title: 'World', close: 'Close', prev: 'Previous', next: 'Next',
      done: 'Complete', of: 'of', goals: 'Goal banners', locked: 'Locked', open_: 'Open'
      , travel: 'Travel', leave: 'Return to land', shallows: 'Shallows', reef: 'Reef', trench: 'Trench'
      , lockedTitle: 'World Map · Level 50', lockedLevel: 'World Map unlocks at Player Level 50.'
      , dive: 'Krill dive · In the Ocean', diveRequires: 'Requires Player Level 50'
    },
    es: {
      open: 'Mundo', title: 'Mundo', close: 'Cerrar', prev: 'Anterior', next: 'Siguiente',
      done: 'Completado', of: 'de', goals: 'Banners de objetivos', locked: 'Bloqueado', open_: 'Abierto'
      , travel: 'Viajar', leave: 'Volver a tierra', shallows: 'Bajíos', reef: 'Arrecife', trench: 'Fosa'
      , lockedTitle: 'Mapa del mundo · Nivel 50', lockedLevel: 'El mapa del mundo se desbloquea en el nivel 50 de jugador.'
      , dive: 'Inmersión de krill · En el Océano', diveRequires: 'Requiere nivel 50 de jugador'
    },
    fr: {
      open: 'Monde', title: 'Monde', close: 'Fermer', prev: 'Précédent', next: 'Suivant',
      done: 'Terminé', of: 'sur', goals: 'Bannières d’objectifs', locked: 'Verrouillé', open_: 'Ouvert'
      , travel: 'Voyager', leave: 'Retour à terre', shallows: 'Hauts-fonds', reef: 'Récif', trench: 'Fosse'
      , lockedTitle: 'Carte du monde · Niveau 50', lockedLevel: 'La carte du monde se débloque au niveau 50 de joueur.'
      , dive: 'Plongée de krill · Dans l’Océan', diveRequires: 'Niveau 50 de joueur requis'
    }
  };
  const loc = () => (window.BOApp && BOApp.language && BOApp.language.current && BOApp.language.current()) || 'en-US';
  const t = (k) => (T[loc()] || T['en-US'])[k] || T['en-US'][k];

  // Each area: name + three real goals measured from the live PROFILE.
  const AREAS = [
    {
      id: 'meadow', en: 'Green Meadow', es: 'Pradera Verde', fr: 'Prairie Verte', accent: '#6fbf73',
      goals: [
        { en: 'Win 1 run', es: 'Gana 1 partida', fr: 'Gagner 1 partie', have: (p) => p.wins || 0, need: 1 },
        { en: 'Play 25 hands', es: 'Juega 25 manos', fr: 'Jouer 25 mains', have: (p) => hands(p), need: 25 },
        { en: 'Reach Player Level 5', es: 'Alcanza el nivel 5', fr: 'Atteindre le niveau 5', have: (p) => lvl(p), need: 5 }
      ]
    },
    {
      id: 'dunes', en: 'Sunset Dunes', es: 'Dunas del Ocaso', fr: 'Dunes du Couchant', accent: '#e0a860',
      goals: [
        { en: 'Win 5 runs', es: 'Gana 5 partidas', fr: 'Gagner 5 parties', have: (p) => p.wins || 0, need: 5 },
        { en: 'Play 100 hands', es: 'Juega 100 manos', fr: 'Jouer 100 mains', have: (p) => hands(p), need: 100 },
        { en: 'Win with 3 different decks', es: 'Gana con 3 barajas', fr: 'Gagner avec 3 decks', have: (p) => decks(p), need: 3 }
      ]
    },
    {
      id: 'peaks', en: 'Frozen Peaks', es: 'Picos Helados', fr: 'Pics Gelés', accent: '#8fc7e8',
      goals: [
        { en: 'Reach Player Level 15', es: 'Alcanza el nivel 15', fr: 'Atteindre le niveau 15', have: (p) => lvl(p), need: 15 },
        { en: 'Win 10 runs', es: 'Gana 10 partidas', fr: 'Gagner 10 parties', have: (p) => p.wins || 0, need: 10 },
        { en: 'Play 250 hands', es: 'Juega 250 manos', fr: 'Jouer 250 mains', have: (p) => hands(p), need: 250 }
      ]
    },
    {
      id: 'rim', en: 'Volcano Rim', es: 'Borde del Volcán', fr: 'Bord du Volcan', accent: '#e07a5f',
      goals: [
        { en: 'Reach Player Level 25', es: 'Alcanza el nivel 25', fr: 'Atteindre le niveau 25', have: (p) => lvl(p), need: 25 },
        { en: 'Win 20 runs', es: 'Gana 20 partidas', fr: 'Gagner 20 parties', have: (p) => p.wins || 0, need: 20 },
        { en: 'Win with 6 different decks', es: 'Gana con 6 barajas', fr: 'Gagner avec 6 decks', have: (p) => decks(p), need: 6 }
      ]
    },
    {
      id: 'orbit', en: 'Orbit', es: 'Órbita', fr: 'Orbite', accent: '#b79ac9',
      goals: [
        { en: 'Reach Player Rank 9', es: 'Alcanza el rango 9', fr: 'Atteindre le rang 9', have: (p) => rankTier(p), need: 9 },
        { en: 'Win 30 runs', es: 'Gana 30 partidas', fr: 'Gagner 30 parties', have: (p) => p.wins || 0, need: 30 },
        { en: 'Play 500 hands', es: 'Juega 500 manos', fr: 'Jouer 500 mains', have: (p) => hands(p), need: 500 }
      ]
    }
    ,{
      /* The approved sea (ocean-scene.js). Dani lowered the four requirements
         on 17-12-2026 to Player 50, Emerald 10, Faucet 8 and Friendship 3;
         they are shown as saved and an unreadable reading counts as 0. */
      id: 'ocean', nameKey: 'uiC.world.ocean.name', en: 'Krillion World · The Ocean', es: 'Krillion World · The Ocean', fr: 'Krillion World · The Ocean',
      accent: '#2f86d8', scene: true,
      goals: [
        { en: 'Reach Player Level 50', es: 'Alcanza el nivel 50', fr: 'Atteindre le niveau 50', have: (p) => lvl(p), need: 50 },
        { en: 'Reach Emerald Level 10', es: 'Alcanza el nivel 10 de Esmeralda', fr: 'Atteindre le niveau 10 d’Émeraude', have: (p) => emeraldLevel(p), need: 10 },
        { en: 'Reach Faucet Level 8', es: 'Alcanza el nivel 8 del Grifo', fr: 'Atteindre le niveau 8 du Robinet', have: (p) => faucetLevel(p), need: 8 },
        { en: 'Reach Friendship Level 3', es: 'Alcanza el nivel 3 de amistad', fr: 'Atteindre le niveau 3 d’amitié', have: (p) => friendshipLevel(p), need: 3 }
      ]
    }
  ];

  const profile = () => { try { return (window.BOApp && BOApp.getProfile && BOApp.getProfile()) || {}; } catch (_) { return {}; } };
  /* The world the profile really carries. Anything unreadable reads as "not in
     the ocean", the same neutral reading the engine and the Faucet gate use. */
  const worldOf = (p) => {
    try { if (window.BO && typeof window.BO.readWorld === 'function') return window.BO.readWorld(p); } catch (_) {}
    const w = p && p.world;
    return w && w.version === 1 && (w.area === null || w.area === 'ocean') && ['shallows', 'reef', 'trench'].includes(w.region)
      ? { version: 1, area: w.area, region: w.region } : { version: 1, area: null, region: 'reef' };
  };
  /* One transition, owned by the app's normal profile write. No money, no run
     state, no clock: it only records which world the profile is in. */
  const travel = (area, region) => {
    try {
      const app = window.BOApp;
      if (!app || typeof app.setWorld !== 'function') return false;
      app.setWorld({ area: area, region: region });
      return true;
    } catch (error) { try { console.warn('World travel refused:', error.message); } catch (_) {} return false; }
  };
  const hands = (p) => Object.values(p.handCounts || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  const decks = (p) => Object.values(p.deckWins || {}).filter((v) => Number(v) > 0).length;
  const lvl = (p) => Number(p.progression && p.progression.level) || 1;
  const rankTier = (p) => { try { const cs = window.BOCloudSave; return cs && cs.playerRank ? cs.playerRank.read(p).tier : 1; } catch (_) { return 1; } };
  const label = (o) => o[loc()] || o.en;
  /* The ocean readings come from the shipped public accessors; anything that
     cannot be read counts as 0, so a gate is never opened by a guess. */
  const emeraldLevel = (p) => { try { return Number(window.BOEmeraldProgress.progress(p.emerald, lvl(p)).level) || 0; } catch (_) { return 0; } };
  /* The Faucet tab shows progression.faucet.level; that is the ladder this goal
     means. p.faucetSkill is the chat-claim skill receipt, a different ladder, and
     a missing receipt reads as level 1 -- which is how a Lv7 player was told he was
     1 of 10. Read the receipt only when the run-level field is genuinely absent. */
  const faucetLevel = (p) => {
    try {
      const direct = p?.progression?.faucet?.level;
      if (Number.isFinite(direct) && direct >= 1) {
        const max = Number(window.BOProgress?.MAX_FAUCET_LEVEL) || 50;
        return Math.min(Math.floor(direct), max);
      }
      if (p?.faucetSkill && typeof p.faucetSkill === 'object') {
        return Number(window.BOProgress.faucetSkillInfo(p.faucetSkill).level) || 1;
      }
      return 1;
    } catch (_) { return 0; }
  };
  const friendshipLevel = (p) => { try { return Number(window.BOEmeraldFriendship.info(p.emeraldFriendship).level) || 0; } catch (_) { return 0; } };
  /* One shared display name for the ocean, in all three locales. */
  const worldName = (fallback) => { try { const rt = window.BOTranslation; if (rt && typeof rt.t === 'function') { const v = rt.t('uiC.world.ocean.name', {}); if (v && v !== 'uiC.world.ocean.name') return v; } } catch (_) {} return fallback; };
  const nameOf = (a) => (a.nameKey ? worldName(a.en) : label(a));

  const REGIONS = [
    { id: 'shallows', speed: 0.8, en: 'Shallows', es: 'Bajíos', fr: 'Hauts-fonds' },
    { id: 'reef', speed: 1, en: 'Reef', es: 'Arrecife', fr: 'Récif' },
    { id: 'trench', speed: 1.3, en: 'Trench', es: 'Fosa', fr: 'Fosse' }
  ];
  let region = 'reef';
  let regionSynced = false;
  let oceanScene = null;
  let sceneHost = null;
  let sceneSuspended = false;
  function disposeScene() {
    if (oceanScene && typeof oceanScene.dispose === 'function') { try { oceanScene.dispose(); } catch (_) {} }
    oceanScene = null;
  }
  /* Exactly one canvas and one animation loop, owned by the frozen scene. */
  function mountScene(host) {
    disposeScene();
    sceneHost = host || null;
    if (sceneSuspended || !host || !window.BOOceanScene) return null;
    const r = REGIONS.find((x) => x.id === region) || REGIONS[1];
    try { oceanScene = window.BOOceanScene.mount(host, { seed: 75, speed: r.speed }); } catch (_) { oceanScene = null; }
    return oceanScene;
  }
  /* The frozen scene keeps painting its 30 fps canvas even when another
     full-screen overlay covers it. Suspend it while the Krill Dive is open;
     resuming remounts the same host only if the map is still showing. */
  function suspendScene() {
    sceneSuspended = true;
    disposeScene();
  }
  function resumeScene() {
    if (!sceneSuspended) return;
    sceneSuspended = false;
    if (overlay && sceneHost && sceneHost.isConnected && !oceanScene && !sceneHost.closest('.wm-scene[hidden]')) mountScene(sceneHost);
  }

  let overlay = null;
  let current = 0;

  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }

  function areaDone(area, p) { return area.goals.every((g) => g.have(p) >= g.need); }
  function unlocked(index, p) { return index === 0 || areaDone(AREAS[index - 1], p); }
  /* A world that is still closed can be looked at, so its requirements are
     visible; it cannot be entered and it never paints its scene. */
  function reachable(index, p) { return unlocked(index, p) || !!AREAS[index].scene; }

  function close() { disposeScene(); sceneHost = null; sceneSuspended = false; if (overlay) { overlay.remove(); overlay = null; document.removeEventListener('keydown', key); } }
  function key(e) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') { current = Math.max(0, current - 1); paint(); }
    else if (e.key === 'ArrowRight') { current = Math.min(AREAS.length - 1, current + 1); paint(); }
  }

  function banner(goal, p, accent) {
    const have = Math.max(0, Math.min(goal.have(p), goal.need));
    const done = have >= goal.need;
    const row = el('div', 'wm-goal');
    row.dataset.done = done ? 'true' : 'false';
    const top = el('div', 'wm-goal-top');
    top.appendChild(el('span', 'wm-goal-name', label(goal)));
    top.appendChild(el('span', 'wm-goal-count', have + ' ' + t('of') + ' ' + goal.need));
    row.appendChild(top);
    const bar = el('div', 'wm-bar');
    const fill = el('div', 'wm-fill');
    fill.style.width = Math.round((have / goal.need) * 100) + '%';
    fill.style.background = accent;
    bar.appendChild(fill);
    row.appendChild(bar);
    if (done) row.appendChild(el('span', 'wm-done', '✔ ' + t('done')));
    return row;
  }

  /* Addendum 21: the Ocean panel wears the same background as the home page
     (the live computed body background for the active theme), never the sea
     gradient or the sea+sand canvas. */
  function homeBackground(node) {
    try {
      const cs = window.getComputedStyle(document.body);
      node.style.backgroundColor = cs.backgroundColor;
      node.style.backgroundImage = cs.backgroundImage;
      node.style.backgroundRepeat = cs.backgroundRepeat;
      node.style.backgroundSize = cs.backgroundSize;
      node.style.backgroundPosition = cs.backgroundPosition;
      node.style.backgroundAttachment = cs.backgroundAttachment;
      node.style.backgroundOrigin = cs.backgroundOrigin;
      node.style.backgroundClip = cs.backgroundClip;
      node.style.backgroundBlendMode = cs.backgroundBlendMode;
    } catch (_) {}
  }

  function paint() {
    if (!overlay) return;
    disposeScene();
    const p = profile();
    const area = AREAS[current];
    const panel = overlay.querySelector('.wm-panel');
    panel.replaceChildren();

    const head = el('div', 'wm-head');
    head.appendChild(el('h2', 'wm-title', t('title')));
    const idx = el('span', 'wm-index', (current + 1) + ' / ' + AREAS.length);
    head.appendChild(idx);
    panel.appendChild(head);

    const strip = el('div', 'wm-strip');
    AREAS.forEach((a, i) => {
      const b = el('button', 'wm-dot');
      b.type = 'button';
      b.dataset.area = a.id;
      b.dataset.current = String(i === current);
      b.dataset.done = String(areaDone(a, p));
      b.dataset.locked = String(!unlocked(i, p));
      b.dataset.preview = String(!unlocked(i, p) && reachable(i, p));
      b.style.setProperty('--wm-accent', a.accent);
      b.setAttribute('aria-label', nameOf(a));
      b.addEventListener('click', () => { if (reachable(i, p)) { current = i; paint(); } });
      strip.appendChild(b);
    });
    panel.appendChild(strip);

    const world = worldOf(p), here = world.area === 'ocean';
    if (here && !regionSynced) { region = world.region; regionSynced = true; }
    const scene = el('div', 'wm-scene');
    scene.style.setProperty('--wm-accent', area.accent);
    scene.dataset.area = area.id;
    const locked = !unlocked(current, p);
    if (area.scene) homeBackground(scene);
    scene.appendChild(el('h3', 'wm-area', nameOf(area) + (locked ? ' · ' + t('locked') : '')));
    const list = el('div', 'wm-goals');
    for (const g of area.goals) list.appendChild(banner(g, p, area.accent));
    scene.appendChild(list);
    if (area.scene) {
      if (!locked) {
        const regions = el('div', 'wm-regions');
        regions.setAttribute('aria-label', t('travel'));
        for (const r of REGIONS) {
          const b = el('button', 'wm-btn wm-region', label(r));
          b.type = 'button';
          b.dataset.region = r.id;
          b.dataset.current = String(r.id === region);
          b.setAttribute('aria-pressed', String(r.id === region));
          b.addEventListener('click', () => { if (region !== r.id) { region = r.id; paint(); } });
          regions.appendChild(b);
        }
        scene.appendChild(regions);
        /* The dive lives in the water: it is only offered where the player actually is. */
        if (here && window.BOKrillionOceanUI && typeof window.BOKrillionOceanUI.open === 'function') {
          const canDive = lvl(p) >= 50;
          const dive = el('button', 'wm-btn wm-dive', canDive ? t('dive') : t('dive') + ' · ' + t('diveRequires'));
          dive.type = 'button';
          dive.dataset.dive = 'ocean';
          dive.dataset.locked = String(!canDive);
          dive.disabled = !canDive;
          if (canDive) {
            dive.setAttribute('aria-label', t('dive'));
            dive.addEventListener('click', () => { try { window.BOKrillionOceanUI.open(); } catch (_) {} });
          } else {
            dive.setAttribute('aria-disabled', 'true');
            dive.setAttribute('aria-label', t('dive') + ' · ' + t('diveRequires'));
          }
          scene.appendChild(dive);
          if (!canDive) {
            const req = el('p', 'wm-dive-lock', t('diveRequires'));
            req.dataset.diveLock = 'ocean';
            scene.appendChild(req);
          }
        }
      }
    }
    panel.appendChild(scene);

    const actions = el('div', 'wm-actions');
    const prev = el('button', 'wm-btn', '← ' + t('prev'));
    prev.type = 'button';
    prev.disabled = current === 0;
    prev.addEventListener('click', () => { current = Math.max(0, current - 1); paint(); });
    const next = el('button', 'wm-btn', t('next') + ' →');
    next.type = 'button';
    next.disabled = current === AREAS.length - 1;
    next.addEventListener('click', () => { current = Math.min(AREAS.length - 1, current + 1); paint(); });
    const cl = el('button', 'wm-btn wm-primary', t('close'));
    cl.type = 'button';
    cl.addEventListener('click', close);
    const oceanIndex = AREAS.findIndex((a) => a.scene);
    if (current === oceanIndex && (here || areaDone(area, p))) {
      /* Travel is only offered where the approved ocean requirements are already
         met; leaving is always offered, so the player can never be trapped. */
      const button = el('button', 'wm-btn wm-primary wm-travel', t(here ? 'leave' : 'travel'));
      button.type = 'button';
      button.dataset.travel = here ? 'leave' : 'go';
      button.setAttribute('aria-pressed', String(here));
      button.setAttribute('aria-label', t(here ? 'leave' : 'travel') + ' · ' + nameOf(area));
      button.addEventListener('click', () => { if (travel(here ? null : area.id, here ? world.region : region)) paint(); });
      actions.appendChild(button);
    }
    actions.appendChild(prev); actions.appendChild(next); actions.appendChild(cl);
    panel.appendChild(actions);
  }

  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function open() {
    if (overlay) { close(); return; }
    overlay = el('div', 'wm-overlay');
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    const panel = el('div', 'wm-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', t('title'));
    overlay.appendChild(panel);
    if (lvl(profile()) < 50) {
      panel.innerHTML = '<div class="wm-locked" data-world-map-locked="true"><h2 class="wm-title">' + esc(t('lockedTitle')) + '</h2><p>' + esc(t('lockedLevel')) + '</p></div>';
      document.body.appendChild(overlay);
      document.addEventListener('keydown', key);
      return;
    }
    document.body.appendChild(overlay);
    regionSynced = false;
    paint();
    document.addEventListener('keydown', key);
  }

  // The badge is position:fixed in the shipped stylesheet, so a chip dropped into
  // normal flow lands wherever the badge's parent happens to be. The chip is
  // therefore fixed too, and placed from the badge's own measured box.
  let chip = null;
  function place() {
    if (!chip) return false;
    const badge = document.querySelector('#player-username-badge');
    if (!badge) return false;
    const r = badge.getBoundingClientRect();
    if (!r.width || !r.height) return false;         // badge not painted yet
    chip.style.left = Math.max(2, Math.round(r.left - 46)) + 'px';
    chip.style.top = Math.round(r.top + r.height / 2 - 22) + 'px';
    return true;
  }
  function mount() {
    if (lvl(profile()) < 50) {
      if (chip) { chip.remove(); chip = null; }
      return true;
    }
    if (chip) return place();
    const badge = document.querySelector('#player-username-badge');
    if (!badge) return false;
    const r = badge.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    // 44x44 touch target (iPad minimum) around a 22px face: the visible circle
    // stays small, the hit area does not.
    chip = el('button', 'wm-chip');
    chip.type = 'button';
    chip.id = 'world-map-chip';
    chip.setAttribute('aria-label', t('open'));
    chip.title = t('lockedTitle');
    chip.appendChild(el('span', 'wm-chip-face', '🌍'));
    chip.addEventListener('click', open);
    document.body.appendChild(chip);
    return place();
  }
  // Bounded watch: at most 20 s of retries plus a MutationObserver, and every
  // path clears both. No permanent twice-a-second DOM query.
  let timer = null, observer = null;
  function stopWatch() {
    if (timer !== null) { clearInterval(timer); timer = null; }
    if (observer) { observer.disconnect(); observer = null; }
  }
  // The badge is fixed by a CSS variable that boot fills in, so its box can move
  // after the chip is placed. A short, self-stopping watcher keeps them together
  // without a permanent loop: it gives up after ~4 s, or once the box has been
  // unchanged for 30 frames.
  let settleFrames = 0, stableFrames = 0, lastKey = '';
  function settle() {
    if (!chip || settleFrames++ > 240) return;
    place();
    const key = chip.style.left + '/' + chip.style.top;
    if (key === lastKey) { if (++stableFrames > 30) return; } else { stableFrames = 0; lastKey = key; }
    requestAnimationFrame(settle);
  }
  function tryMount() { try { if (mount()) { stopWatch(); settle(); return true; } } catch (_) {} return false; }
  let tries = 0;
  if (!tryMount()) {
    timer = setInterval(() => { if (tryMount() || ++tries >= 40) stopWatch(); }, 500);
    try {
      observer = new MutationObserver(() => { tryMount(); });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    } catch (_) { observer = null; }
    if (typeof addEventListener === 'function') addEventListener('pagehide', stopWatch);
  }
  if (typeof addEventListener === 'function') addEventListener('resize', () => { if (chip) place(); }, { passive: true });
  // The chip follows the live player level, not only the boot snapshot.
  function syncChip() {
    try {
      if (lvl(profile()) < 50) { if (chip) { chip.remove(); chip = null; } return; }
      if (!chip) { if (mount()) settle(); } else place();
    } catch (_) {}
  }
  if (typeof addEventListener === 'function') { addEventListener('pageshow', syncChip); addEventListener('focus', syncChip); }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', () => { if (!document.hidden) syncChip(); });
  if (document.body) syncChip();
  // Paint the planet behind the whole app once the document is ready.
  function planet(){ try { document.body.classList.add('bo-planet'); } catch (_) {} }
  if (document.body) planet(); else document.addEventListener('DOMContentLoaded', planet);

  const style = document.createElement('style');
  style.id = 'world-map-style';
  style.textContent = [
    '#world-map-chip{position:fixed;z-index:2147482000;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;margin:0;padding:0;border:0;background:none;cursor:pointer}',
    '.wm-chip-face{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border:2px solid #6b5a3e;border-radius:50%;background:#1b1b24;font-size:12px;line-height:1}',
    '#world-map-chip:hover .wm-chip-face,#world-map-chip:focus-visible .wm-chip-face{border-color:#ffd166}',
    '#world-map-chip:focus-visible{outline:2px solid #ffd166;outline-offset:1px;border-radius:50%}',
    '.wm-overlay{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(4,7,15,.86);padding:14px}',
    '.wm-panel{width:min(520px,100%);max-height:90vh;overflow:auto;border:2px solid #2f6ea8;border-radius:10px;color:#eef6fa;font:14px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;background:radial-gradient(circle at 50% 128%,#2f86d8 0 38%,#1c5ea6 46%,#0d2f5a 58%,#071a33 64%,#071a3300 65%),radial-gradient(circle at 50% 128%,#7fc4ff55 0 42%,#7fc4ff00 47%),linear-gradient(#04070f,#071229 60%,#0a1c3a);box-shadow:0 16px 50px #000a;padding:14px}',
    '.wm-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px}',
    '.wm-title{margin:0;font-size:16px;letter-spacing:1px;color:#ffe89a}',
    '.wm-index{font-size:12px;color:#9fc4e0}',
    '.wm-strip{display:flex;gap:8px;margin-bottom:12px}',
    '.wm-dot{flex:1;height:26px;border:2px solid #4a6f92;border-radius:6px;background:#0b1c2e;cursor:pointer;position:relative}',
    '.wm-dot[data-current="true"]{border-color:#ffe89a;box-shadow:0 0 0 2px #ffe89a44}',
    '.wm-dot[data-done="true"]{background:var(--wm-accent)}',
    '.wm-dot[data-locked="true"]{opacity:.4;cursor:not-allowed}',
    '.wm-dot[data-preview="true"]{opacity:.55;cursor:pointer}',
    '.wm-scene{background:#0b1626ee;border:2px solid #2f6ea8;border-radius:8px;padding:12px;position:relative;overflow:hidden}',
    '.wm-scene>.wm-area,.wm-scene>.wm-goals,.wm-scene>.wm-regions{position:relative;z-index:1}',
    '.wm-regions{display:flex;gap:6px;margin-top:10px}',
    '.wm-btn.wm-dive{position:relative;z-index:2;width:100%;margin-top:8px;min-height:38px;border-color:#2f8a68;color:#9ff0c8;background:#06241f}',
    '.wm-btn.wm-dive:hover,.wm-btn.wm-dive:focus-visible{border-color:#ffe89a;color:#ffe89a}',
    '.wm-btn.wm-dive[disabled]{opacity:.6;cursor:not-allowed;border-color:#5a6a7a;color:#b8c8d8;background:#15222e}',
    '.wm-dive-lock{margin:5px 0 0;font-size:11px;color:#ffd6a0}',
    '.wm-region{flex:1;min-height:32px;font-size:12px}',
    '.wm-region[data-current="true"]{border-color:#ffe89a;color:#ffe89a}',
    '.wm-area{margin:0 0 10px;font-size:14px;color:var(--wm-accent)}',
    '.wm-goals{display:grid;gap:8px}',
    '.wm-goal{background:#101f31;border-left:4px solid var(--wm-accent);border-radius:4px;padding:7px 9px}',
    '.wm-goal[data-done="true"]{background:#12301f}',
    '.wm-goal-top{display:flex;justify-content:space-between;gap:10px;font-size:12px}',
    '.wm-goal-name{color:#eef6fa}',
    '.wm-goal-count{color:#9fc4e0;white-space:nowrap}',
    '.wm-bar{height:7px;margin-top:6px;background:#1b2f45;border-radius:4px;overflow:hidden}',
    '.wm-fill{height:100%}',
    '.wm-done{display:inline-block;margin-top:5px;font-size:11px;color:#8ef0a8}',
    '.wm-actions{display:flex;gap:8px;margin-top:12px}',
    '.wm-btn{flex:1;min-height:40px;background:#12283f;color:#eef6fa;border:2px solid #4a6f92;border-radius:6px;font:inherit;cursor:pointer}',
    '.wm-btn:disabled{opacity:.4;cursor:not-allowed}',
    '.wm-btn:hover:not(:disabled){border-color:#ffe89a}',
    '.wm-primary{border-color:#ffe89a;color:#ffe89a}',
    '.wm-locked{padding:12px 4px 18px;text-align:center}',
    '.wm-locked p{margin:10px 0 0;color:#d8ebf5}'
  ].join('\n');
  document.head.appendChild(style);

  window.BOWorldMap = {
    open, close, sync: syncChip, suspendScene, resumeScene, areas: AREAS.map((a) => a.id),
    ocean: { region: () => region, need: () => AREAS[AREAS.length - 1].goals.map((g) => g.need) },
    inspect: () => ({
      current, area: AREAS[current].id, region,
      scene: oceanScene && typeof oceanScene.inspect === 'function' ? oceanScene.inspect() : null
    }),
    _test: { hands, decks, lvl, rankTier, emeraldLevel, faucetLevel, friendshipLevel }
  };
})();
