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
