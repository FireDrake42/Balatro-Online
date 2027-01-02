/* Poker Table - main bundle. Verbatim concatenation of the original
   classic scripts in their original <script> tag order (see
   tools/build-bundles.py). Generated file: edit the marked section
   for a source file, then run build-bundles.py --repack. */

/* ==== cabinet-core.js ==== */
/* Local score-cabinet rules. No browser APIs, host dependency, persistence or rewards. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ArcadeCabinetCore=api;})(globalThis,function(){'use strict';
  const heroes=Object.freeze(['Emerald','Yanma','Anorith']);
  const stages=Object.freeze([
    ['Dewglass Meadow','Moss Mote',22,8,10],
    ['Sunset Reeds','Reed Sprite',60,9,14],
    ['Quartz Hollows','Quartz Bug',125,10,20],
    ['Amber Causeway','Amber Puff',205,11,36],
    ['Prismatic Gate','Prism Wisp',330,12,54]
  ].map(([zone,foe,hp,count,goldTenths])=>Object.freeze({zone,foe,hp,count,goldTenths})));
  const baseGold=20,bossHp=12*stages[4].hp,bossGoldTenths=54;
  const wave=s=>s.stage===5?{zone:'Prismatic Gate',foe:'The Gatekeeper',hp:bossHp,count:1,goldTenths:bossGoldTenths}:stages[s.stage];
  const fresh=(hero='Emerald')=>({hero:heroes.includes(hero)?hero:heroes[0],stage:0,index:0,hp:stages[0].hp,gold:0,atk:1,atsp:0,kills:0,bosses:0,elapsed:0,nextTap:0,idle:0,cleared:false});
  const damage=s=>s.atk+3,interval=s=>950-s.atsp*30;
  const price=(s,stat)=>stat==='atk'?8+2*s.atk:100+36*s.atsp;
  function hit(s){if(s.cleared)return false;s.hp=Math.max(0,s.hp-damage(s));if(s.hp)return true;const w=wave(s);s.kills++;s.gold+=baseGold*w.goldTenths/10;s.index++;if(s.index===w.count){if(s.stage===5){s.bosses++;s.cleared=true;return true;}s.stage++;s.index=0;}s.hp=wave(s).hp;return true;}
  function tick(s,ms){if(s.cleared||!Number.isFinite(ms)||ms<=0||ms>250)return false;s.elapsed+=ms;s.idle+=ms;let struck=false;while(!s.cleared&&s.idle>=interval(s)){s.idle-=interval(s);struck=hit(s)||struck;}return struck;}
  function strike(s){if(s.cleared||s.elapsed<s.nextTap)return false;s.nextTap=s.elapsed+160;return hit(s);}
  function upgrade(s,stat){if(!['atk','atsp'].includes(stat)||stat==='atk'&&s.atk>=99||stat==='atsp'&&(s.atk<50||s.atsp>=20))return false;const cost=price(s,stat);if(s.gold<cost)return false;s.gold-=cost;s[stat]++;return true;}
  function replay(s){if(!s.cleared)return false;Object.assign(s,{stage:0,index:0,hp:stages[0].hp,nextTap:0,idle:0,cleared:false});return true;}
  const cross=i=>[i,...(i>=5?[i-5]:[]),...(i<20?[i+5]:[]),...(i%5?[i-1]:[]),...(i%5<4?[i+1]:[])];
  const flip=(bits,i)=>cross(i).reduce((v,p)=>v^(1<<p),bits);
  const boardFor=mask=>Array.from({length:25},(_,i)=>i).reduce((b,i)=>mask&(1<<i)?flip(b,i):b,0);
  function prism(level){let seed=Math.imul(level+73,0x9e3779b1)>>>0,witness=0;for(let i=0;i<Math.min(11,level+3);i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;witness^=1<<(seed>>>16)%25;}if(!boardFor(witness))witness=1<<(level%25);return {witness,bits:boardFor(witness)};}
  const N=6,dirs=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  function bannerStart(){const b=Array(36).fill(0);b[14]=b[21]=1;b[15]=b[20]=2;return b;}
  function captures(b,i,side){if(!Number.isInteger(i)||i<0||i>=36||b[i])return [];const x=i%N,y=Math.floor(i/N),own=[];for(const [dx,dy] of dirs){let xx=x+dx,yy=y+dy;const chain=[];while(xx>=0&&xx<N&&yy>=0&&yy<N){const p=yy*N+xx;if(b[p]===side){own.push(...chain);break;}if(!b[p])break;chain.push(p);xx+=dx;yy+=dy;}}return own;}
  function moves(b,side){return b.flatMap((_,i)=>captures(b,i,side).length?[i]:[]);}
  function place(b,i,side){const cs=captures(b,i,side);if(!cs.length)return false;b[i]=side;for(const p of cs)b[p]=side;return true;}
  const corners=[0,5,30,35];
  function cloudMove(b){const options=moves(b,2);if(!options.length)return -1;let best=-1,value=-Infinity;for(const i of options){const next=b.slice();place(next,i,2);const edge=i<6||i>=30||i%6===0||i%6===5,v=(corners.includes(i)?50:edge?6:0)+captures(b,i,2).length-2*moves(next,1).length-20*moves(next,1).filter(j=>corners.includes(j)).length;if(v>value){best=i;value=v;}}return best;}
  function choices(answer,near,roll){const set=new Set([answer]);for(let i=0;set.size<4;i++){const value=i<near.length?near[i]:answer+i-near.length+1;if(value>=0)set.add(value);}return shuffle([...set],roll);}
  function shuffle(a,roll){for(let i=a.length-1;i>0;i--){const j=roll(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
  function maths(tier,i,roll){const m=[9,15,24][tier],r=(n)=>2+roll(n-1);let a=r(m),b=r(m),answer,symbol;if(i%4===0){answer=a+b;symbol='+';}else if(i%4===1){if(a<b)[a,b]=[b,a];answer=a-b;symbol='−';}else if(i%4===2){answer=a*b;symbol='×';}else{answer=a;a*=b;symbol='÷';}return {prompt:`${a} ${symbol} ${b} = ?`,answer,options:choices(answer,[answer+1,answer-1,answer+b,answer-b],roll),note:`${a} ${symbol} ${b} = ${answer}`};}
  // Hand-authored phrases; distractors and explanations are kept with each card.
  const cards=[
    ['el faro','the lighthouse','the forest','the harbor','the hill','A faro guides boats; the harbor is el puerto.'],
    ['la abeja','the bee','the spider','the butterfly','the owl','Abeja is feminine: la abeja.'],
    ['I am hungry','Tengo hambre','Tengo sueño','Tengo prisa','Tengo frío','Spanish uses tener (to have) in tengo hambre.'],
    ['el miércoles','Wednesday','Monday','Thursday','Saturday','Days of the week are lowercase in Spanish.'],
    ['the rain','la lluvia','la nieve','la niebla','la nube','Lluvia means rain; nube means cloud.'],
    ['¿Dónde está…?','Where is…?','When is…?','Which is…?','How much is…?','Dónde asks about location. Notice both question marks.'],
    ['I can help','Puedo ayudar','Quiero dormir','Sé nadar','Necesito salir','Puedo comes from poder, “to be able to”.'],
    ['a little','un poco','muchísimo','nada','siempre','Un poco means a small amount.'],
    ['Buenas noches','Good evening / Good night','Good morning','See you tomorrow','You’re welcome','Buenas noches is both a greeting and a farewell at night.'],
    ['the red apple','la manzana roja','el plátano rojo','la pera amarilla','la naranja verde','Roja agrees with the feminine noun manzana.'],
    ['Necesito agua','I need water','I have water','I sell water','I prefer juice','Necesito comes from necesitar, “to need”.'],
    ['first','primero','segundo','tercero','último','Primero is first; último is last.'],
    ['la montaña','the mountain','the beach','the garden','the coast','The ñ in montaña has a different sound from n.'],
    ['in front of','delante de','debajo de','detrás de','cerca de','Delante de means in front of; detrás de is behind.'],
    ['¡Qué bien!','How great!','How far?','How strange!','How much?','Qué can introduce an exclamation as well as a question.'],
    ['the small keys','las llaves pequeñas','la llave pequeña','los mapas pequeños','las puertas grandes','Llaves is plural and feminine, so pequeñas matches.']
  ].map(([prompt,answer,...rest])=>Object.freeze({prompt,answer,options:Object.freeze([answer,...rest.slice(0,3)]),note:rest[3]}));
  return Object.freeze({horde:Object.freeze({heroes,stages,baseGold,bossHp,bossGoldTenths,wave,fresh,damage,interval,price,tick,strike,upgrade,replay}),prism,flip,bannerStart,captures,moves,place,cloudMove,maths,cards:Object.freeze(cards),shuffle});
});
;

/* ==== cabinet-play.js ==== */
/* Score-cabinet UI. Its only state is this document's in-memory session. */
(function(){'use strict';
  const C=globalThis.ArcadeCabinetCore,game=document.body.dataset.cabinet,stage=document.querySelector('#cabinet-stage'),status=document.querySelector('#cabinet-status');
  const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  function button(text,action,cls){const b=make('button',text,cls);b.type='button';b.onclick=action;return b;}
  const announce=text=>{status.textContent=text;};
  const format=n=>Intl.NumberFormat('en-US').format(n);
  function panel(className){const p=make('section',undefined,className);stage.append(p);return p;}
  function group(label){const p=make('div',undefined,'cb-actions');p.setAttribute('role','group');p.setAttribute('aria-label',label);return p;}
  const counter=(label)=>{const n=make('strong'),box=make('div',undefined,'cb-count');box.append(make('span',label),n);return [box,n];};
  const set=(n,value)=>{const text=String(value);if(n.textContent!==text)n.textContent=text;};
  const hordeSprites=Object.freeze({
    Emerald:'<path fill="#4b863f" d="M13 21h5v-6h5v6h6v-8h6v10h4v11H13z"/><path fill="#76da61" d="M12 30h25v6h-5v6h-7v-4h-9z"/><path fill="#b2f689" d="M13 23h21v12H12z"/><path fill="#f65e75" d="M24 25h5v6h-5z"/><path fill="#102717" d="M28 26h3v3h-3z"/><path fill="#f6e8aa" d="M34 27h6v7h-6z"/>',
    Yanma:'<path fill="#9ce7ef" d="M12 10h11l10 14-5 5L8 16zm10 24 6-7 13 12-4 5H25z"/><path fill="#e44755" d="M6 24h24v10H10z"/><path fill="#89de79" d="M28 18h13v17H26z"/><path fill="#e8ffae" d="M34 19h8v9h-8z"/><path fill="#164346" d="M38 20h4v5h-4z"/>',
    Anorith:'<path fill="#d47958" d="M10 15h7v10h-7zM29 15h7v10h-7zM10 36h7v7h-7zM29 36h7v7h-7z"/><path fill="#a8d599" d="M13 22h23v18H13z"/><path fill="#355840" d="M18 29h14v11H18z"/><path fill="#f4f3c5" d="M12 20h7v9h-7zm22 0h8v9h-8z"/><path fill="#2e5134" d="M16 21h3v5h-3zm23 0h3v5h-3z"/>'
  });
  function horde(){const H=C.horde;let s=H.fresh(),paused=false,away=false,last=null,effect=null;
    const roster=group('Fighter roster');roster.classList.add('cb-roster');const heroButtons=H.heroes.map(hero=>button(hero,()=>{s.hero=hero;paint();announce(hero+' selected. Upgrades stay with the team.');}));roster.append(...heroButtons);
    const display=panel('cb-fight'),head=make('div',undefined,'cb-fight-head'),stageName=make('strong'),foeName=make('span'),count=make('b');head.append(stageName,foeName,count);display.append(head);
    const scene=make('div',undefined,'cb-battle');scene.setAttribute('aria-hidden','true');scene.innerHTML='<div class="cb-planet"></div><div class="cb-mountains"></div><div class="cb-ground"></div><svg class="cb-hero" viewBox="0 0 48 48"></svg><span class="cb-spark">✦</span><svg class="cb-enemy" viewBox="0 0 48 48"><path d="M7 39V24h5v-6h7v-6h11v6h7v6h5v15Z"/><path fill="#212037" d="M16 26h5v6h-5zm13 0h5v6h-5z"/><path fill="#fff7bd" d="M22 18h6v4h-6z"/></svg>';
    const hp=make('progress'),hpText=make('b'),health=make('div',undefined,'cb-health');hp.setAttribute('aria-label','Enemy health');health.append(hp,hpText);display.append(scene,health);
    const [goldBox,gold]=counter('GOLD · fictional'),[atkBox,atk]=counter('ATK'),[speedBox,speed]=counter('ATSP'),[killsBox,kills]=counter('Clears / Bosses'),cards=make('div',undefined,'cb-stats');cards.append(goldBox,atkBox,speedBox,killsBox);
    const controls=group('Fight and upgrades');const strike=button('Strike',()=>{if(!hidden()&&H.strike(s)){flash();paint();}},'cb-primary'),buyAtk=button('',()=>buy('atk')),buySpeed=button('',()=>buy('atsp')),pause=button('Pause',()=>{paused=!paused;last=null;paint();announce(paused?'Paused.':'Resumed.');}),again=button('Replay the five hordes',()=>{if(H.replay(s)){paint();announce('Stage 1-1. Gold and upgrades kept in this session.');}}),reset=button('New session',()=>{s=H.fresh();paused=false;last=null;paint();announce('New session. Emerald selected.');});controls.append(strike,buyAtk,buySpeed,pause,again,reset);
    const guide=make('p','Idle strikes work only while this page is visible and unpaused. Tap Strike to boost your damage. Every horde ends before the next, then face one Boss at 12× the HP of one 1-5 monster.','cb-tip');
    stage.before(roster);stage.append(cards,controls,guide);let shownHero='',shownStage=-1,shownClear=false;
    const hidden=()=>paused||away||document.hidden;
    function buy(stat){if(!hidden()&&H.upgrade(s,stat)){paint();announce(stat.toUpperCase()+' upgraded to level '+s[stat]+'.');}}
    function flash(){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;scene.classList.add('cb-hit');clearTimeout(effect);effect=setTimeout(()=>scene.classList.remove('cb-hit'),125);}
    function paint(){const w=H.wave(s);set(stageName,s.cleared?'GATE OPEN':s.stage===5?'BOSS':'STAGE 1-'+(s.stage+1));set(foeName,w.zone+' · '+w.foe);set(count,s.cleared?'SET CLEARED':s.stage===5?'1 BOSS':(s.index+1)+' / '+w.count);scene.dataset.stage=s.stage;scene.classList.toggle('cb-victory',s.cleared);if(shownHero!==s.hero){scene.querySelector('.cb-hero').innerHTML=hordeSprites[s.hero];shownHero=s.hero;heroButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(H.heroes[i]===s.hero)));}hp.max=w.hp;hp.value=s.hp;set(hpText,format(s.hp)+' / '+format(w.hp)+' HP');set(gold,format(s.gold));set(atk,'Lv '+s.atk+' · '+H.damage(s)+' DMG');set(speed,s.atk<50?'Locked · ATK Lv50':'Lv '+s.atsp+' · '+(H.interval(s)/1000).toFixed(2)+'s');set(kills,s.kills+' / '+s.bosses);set(buyAtk,s.atk===99?'ATK maxed':'ATK +1 · '+format(H.price(s,'atk'))+' GOLD');set(buySpeed,s.atk<50?'ATSP locked · ATK Lv50':s.atsp===20?'ATSP maxed':'ATSP +1 · '+format(H.price(s,'atsp'))+' GOLD');set(pause,paused?'Resume':'Pause');strike.disabled=paused||s.cleared;buyAtk.disabled=paused||s.atk===99||s.gold<H.price(s,'atk');buySpeed.disabled=paused||s.atk<50||s.atsp===20||s.gold<H.price(s,'atsp');again.hidden=!s.cleared;if(shownStage!==s.stage||shownClear!==s.cleared){shownStage=s.stage;shownClear=s.cleared;announce(s.cleared?'Gatekeeper cleared! Replay with your upgrades or start fresh.':stageName.textContent+' · '+w.foe+' · '+w.hp+' HP');}}
    function frame(at){if(!hidden()&&last!==null&&H.tick(s,at-last)){flash();paint();}last=hidden()?null:at;requestAnimationFrame(frame);}
    document.addEventListener('visibilitychange',()=>{last=null;});addEventListener('pagehide',()=>{away=true;last=null;});addEventListener('pageshow',()=>{away=false;last=null;});paint();requestAnimationFrame(frame);
  }
  function prism(){let lv=1,taps=0,hints=0,score=0,board=C.prism(lv),solved=false;
    const [roundBox,round]=counter('Board'),[scoreBox,points]=counter('Score'),[moveBox,moves]=counter('Moves'),bar=make('div',undefined,'cb-stats');bar.append(roundBox,scoreBox,moveBox);stage.append(bar);
    const grid=panel('cb-prism');grid.setAttribute('aria-label','5 by 5 light board');
    const tiles=Array.from({length:25},(_,i)=>button('◆',()=>turn(i),'cb-light'));grid.append(...tiles);
    const controls=group('Puzzle controls'),hint=button('Hint · −15 points',()=>{const i=tiles.findIndex((_,i)=>board.witness&(1<<i));if(i<0||solved)return;hints++;turn(i);if(!solved)announce('Hint used. Tile '+(i+1)+' flipped.');}),next=button('Next board',()=>{if(solved){lv++;start();tiles[0].focus();}},'cb-primary'),reset=button('Retry board',()=>{if(!solved)start();});controls.append(hint,next,reset);stage.append(controls);
    function start(){board=C.prism(lv);taps=0;hints=0;solved=false;announce('Board '+lv+'. Turn every light off.');paint();}
    function turn(i){if(solved)return;board.bits=C.flip(board.bits,i);board.witness^=1<<i;taps++;if(!board.bits){solved=true;const earned=Math.max(15,100-3*taps-15*hints);score+=earned;announce('Board cleared! +'+earned+' points.');}paint();if(solved)next.focus();}
    function paint(){set(round,lv);set(points,format(score));set(moves,taps);hint.disabled=reset.disabled=solved;next.disabled=!solved;tiles.forEach((b,i)=>{const lit=!!(board.bits&(1<<i));b.classList.toggle('cb-lit',lit);b.setAttribute('aria-label','Row '+(Math.floor(i/5)+1)+', column '+(i%5+1)+': '+(lit?'lit':'unlit'));b.setAttribute('aria-pressed',String(lit));b.disabled=solved;});}start();
  }
  function banner(){let board=C.bannerStart(),finished=false,wins=0,match=1;
    const [youBox,you]=counter('Your Sun tiles'),[cloudBox,cloud]=counter('Cloud tiles'),[scoreBox,score]=counter('Session wins'),bar=make('div',undefined,'cb-stats');bar.append(youBox,cloudBox,scoreBox);stage.append(bar);
    const grid=panel('cb-banner');grid.setAttribute('aria-label','6 by 6 banner board');
    const tiles=Array.from({length:36},(_,i)=>button('',()=>turn(i)));grid.append(...tiles);
    const next=button('Next match',()=>{if(finished){match++;start();}},'cb-primary'),retry=button('Restart match',()=>{if(!finished)start();}),controls=group('Match controls');controls.append(next,retry);stage.append(controls);
    const count=side=>board.filter(n=>n===side).length;
    function start(){board=C.bannerStart();finished=false;announce('Match '+match+' · Your turn. Choose a marked square.');paint();}
    function turn(i){if(finished||!C.place(board,i,1))return;let shifted=0,last=-1;do{const p=C.cloudMove(board);if(p<0)break;C.place(board,p,2);last=p;shifted++;}while(!C.moves(board,1).length);
      if(!C.moves(board,1).length&&!C.moves(board,2).length){finished=true;const a=count(1),b=count(2);if(a>b)wins++;announce(a>b?'Sun wins '+a+'–'+b+'!':a===b?'Draw '+a+'–'+b+'.':'Cloud wins '+b+'–'+a+'.');}
      else announce(shifted===0?'Cloud passes. Your turn.':shifted===1?'Cloud placed at row '+(Math.floor(last/6)+1)+', column '+(last%6+1)+'. Your turn.':'Sun had no legal moves. Cloud placed '+shifted+' banners; your turn.');paint();if(finished)next.focus();else tiles.find(b=>!b.disabled)?.focus();}
    function paint(){const legal=new Set(C.moves(board,1));set(you,count(1));set(cloud,count(2));set(score,wins);next.disabled=!finished;retry.disabled=finished;tiles.forEach((b,i)=>{const n=board[i];b.dataset.banner=String(n);b.disabled=finished||!legal.has(i);b.classList.toggle('cb-legal',!b.disabled);set(b,n===1?'☀':n===2?'◆':b.disabled?'':'·');b.setAttribute('aria-label','Row '+(Math.floor(i/6)+1)+', column '+(i%6+1)+' · '+(n===1?'Sun':n===2?'Cloud':b.disabled?'Empty':'Place Sun'));});}start();
  }
  function quiz(spanish){const size=12,roll=n=>Math.floor(Math.random()*n);let count=0,score=0,right=0,streak=0,high=0,answered=false,done=false,card,deck=[];
    const settings=group('Round settings'),tier=make('select'),tierLabel=make('label','Difficulty ');tier.setAttribute('aria-label','Difficulty');['Warmup','Challenge','Turbo'].forEach((name,i)=>{const opt=make('option',name);opt.value=i;tier.append(opt);});tierLabel.append(tier);if(!spanish)settings.append(tierLabel);const start=button('New round',()=>reset(true));settings.append(start);stage.append(settings);
    const [countBox,counterText]=counter('Card'),[scoreBox,points]=counter('Score'),[streakBox,combo]=counter('Streak'),bar=make('div',undefined,'cb-stats');bar.append(countBox,scoreBox,streakBox);stage.append(bar);
    const q=panel('cb-quiz'),prompt=make('h2'),answers=group('Answer choices'),feedback=make('p',undefined,'cb-feedback');prompt.tabIndex=-1;answers.classList.add('cb-answers');const buttons=Array.from({length:4},(_,i)=>button('',()=>choose(i)));answers.append(...buttons);const next=button('Next card',()=>{if(done)reset(true);else if(answered){count++;load();prompt.focus();}},'cb-primary');q.append(prompt,answers,feedback,next);
    function reset(focus=false){count=score=right=streak=high=0;done=false;deck=C.shuffle([...C.cards],roll).slice(0,size);load();announce('New '+(spanish?'Spanish':'math')+' round. Twelve cards, no timer.');if(focus)prompt.focus();}
    function load(){answered=false;card=spanish?{...deck[count],options:C.shuffle([...deck[count].options],roll)}:C.maths(Number(tier.value),count,roll);set(prompt,card.prompt);if(spanish)prompt.lang=/^[a-z][a-z ]+$/.test(card.prompt)&&card.prompt.includes('the ')?'en':/^¿|^¡|^(el |la |Necesito |Buenas )/.test(card.prompt)?'es':'en';answers.hidden=false;set(feedback,'');set(next,'Next card');next.disabled=true;buttons.forEach((b,i)=>{set(b,card.options[i]);b.disabled=false;delete b.dataset.result;});stats();}
    function stats(){set(counterText,(count+1)+' / '+size);set(points,format(score));set(combo,streak);}
    function choose(i){if(answered||done)return;answered=true;const correct=card.options[i]===card.answer;if(correct){right++;streak++;high=Math.max(high,streak);score+=100+10*(streak-1);}else streak=0;buttons.forEach((b,j)=>{if(card.options[j]===card.answer)b.dataset.result='correct';else if(i===j)b.dataset.result='incorrect';b.disabled=true;});const text=(correct?'Correct! ':'Not quite. Correct: '+card.answer+'. ')+card.note;set(feedback,text);stats();next.disabled=false;if(count+1===size){done=true;set(next,'Play again');announce(text+' Round complete: '+right+' / '+size+' correct, '+score+' points, longest streak '+high+'.');}else announce(text);next.focus();}
    tier.onchange=()=>reset(true);reset();
  }
  if(game==='emerald-horde')horde();else if(game==='prism-lock')prism();else if(game==='cloud-banner')banner();else if(game==='number-foundry')quiz(false);else if(game==='palabra-patrol')quiz(true);
})();
;
