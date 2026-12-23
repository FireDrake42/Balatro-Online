/* Pure optional Bankroll project state. No storage, money, rewards or side effects. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBankroll=api;root.BOBankrollSkillTree=api.SkillTree;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const KEY='bankroll',MIN_LEVEL=3,MAX_LEVEL=5,MAX_TIME=8640000000000000;
 const project=(name,durationMs)=>Object.freeze({name,durationMs});
 const projects=Object.freeze({
  safe:project('SAVING ALL SAVINGS',21600000),colours:project('Better Colours',300000),
  glow:project('Glowing Money Counter',1200000),animation:project('Animated Money Counter',7200000),
  interest:project('Interest Bar (Money Only)',10800000),discounts:project('Discounts',43200000),
  sounds:project('Money Sounds',30000)
 });
 const names=Object.keys(projects),lastMask=(1<<names.length)-1,legacyRevision=2*names.length,lastRevision=legacyRevision*MAX_LEVEL;
 const maxCycles=Math.floor(Number.MAX_SAFE_INTEGER/2);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const check=(ok,label)=>{if(!ok)throw new TypeError('Bankroll: '+label+'. Keep the whole save.');};
 const plain=o=>o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
 const nat=(n,max=MAX_TIME)=>Number.isSafeInteger(n)&&!Object.is(n,-0)&&n>=0&&n<=max;
 const bit=id=>typeof id==='string'&&own(projects,id)?1<<names.indexOf(id):0;
 function durationMs(id,level){
  check(bit(id)&&nat(level,MAX_LEVEL)&&level>0,'invalid project or level');
  return projects[id].durationMs*3**(level-1)/2**(level-1);
 }
 function fields(value,keys){
  check(plain(value),'expected a plain data record');const ds=Object.getOwnPropertyDescriptors(value),actual=Reflect.ownKeys(ds);
  check(actual.length===keys.length&&actual.every(key=>keys.includes(key)),'unexpected or missing fields');
  const out={};for(const key of keys){const d=ds[key];check(d?.enumerable&&own(d,'value'),'only own enumerable data fields are supported');out[key]=d.value;}return out;
 }
 function field(value,key){
  check(plain(value),'expected a plain record');const d=Object.getOwnPropertyDescriptor(value,key);
  if(!d)return undefined;check(d.enumerable&&own(d,'value'),'invalid '+key+' data field');return d;
 }
 function legacyState(value){
  const out=fields(value,['version','revision','completedMask','active']);
  check(out.version===1&&nat(out.revision,legacyRevision)&&out.revision>0&&nat(out.completedMask,lastMask),'invalid project ledger version or counters');
  if(out.active!==null){
   const a=fields(out.active,['project','startedAt']),b=bit(a.project);
   check(b&&!(out.completedMask&b)&&nat(a.startedAt,MAX_TIME-projects[a.project].durationMs),'invalid active project or start time');out.active=a;
  }
  const completed=names.filter(id=>out.completedMask&bit(id)).length;
  check(out.revision===2*completed+(out.active===null?0:1),'project ledger revision does not match its history');return out;
 }
 function levelState(value,version){
  const v3=version===3,keys=['version','revision','levels',...(v3?['cancelledBuilds']:[]),'active'];
  const out=fields(value,keys);
  check(out.version===version&&nat(out.revision,v3?2*maxCycles:lastRevision)&&out.revision>0,'invalid project ledger version or counters');
  out.levels=fields(out.levels,names);
  let completed=0;
  for(const id of names){const n=out.levels[id];check(nat(n,MAX_LEVEL),'invalid completed project level');completed+=n;}
  if(out.active!==null){
   const a=fields(out.active,['project','level','startedAt']);
   check(bit(a.project)&&nat(a.level,MAX_LEVEL)&&a.level===out.levels[a.project]+1&&nat(a.startedAt,MAX_TIME-durationMs(a.project,a.level)),'invalid active project level or start time');out.active=a;
  }
  const active=out.active===null?0:1;
  // Reserve a representable terminal revision for every active attempt.
  if(v3){check(nat(out.cancelledBuilds,maxCycles-completed-active)&&out.cancelledBuilds>0,'invalid cancelled build counter');completed+=out.cancelledBuilds;}
  check(out.revision===2*completed+active,'project ledger revision does not match its history');return out;
 }
 function read(profile){
  const d=field(profile,KEY);if(!d)return undefined;
  const value=d.value,version=field(value,'version')?.value;return version===2||version===3?levelState(value,version):legacyState(value);
 }
 function actualLevel(profile){const d=field(profile,'progression'),level=d&&field(d.value,'level')?.value;check(nat(level,100)&&level>0,'actual Player level required');return level;}
 function preserves(before,after){return JSON.stringify(read(before))===JSON.stringify(read(after));}
 function command(value){
  const kind=field(value,'kind')?.value;check(kind==='start'||kind==='complete'||kind==='cancel','invalid project operation');
  const version=field(value,'expectedVersion'),keys=['kind','expectedRevision',kind==='start'?'project':'expectedJob'];
  if(version){check(version.value===3,'invalid expected ledger version');keys.push('expectedVersion');}
  const out=fields(value,keys);
  check(nat(out.expectedRevision,version?2*maxCycles:lastRevision),'invalid expected revision');
  check(kind==='start'?bit(out.project):typeof out.expectedJob==='string'&&/^[a-z0-9-]{1,48}$/.test(out.expectedJob),'invalid project identity');return Object.freeze(out);
 }
 // Host-owned elapsed-time samples; never persist a clock from rendering or accept
 // a timestamp from the project command. A fresh host gets elapsed wall time only.
 function observeClock(wallAt,monotonicAt,previous=null){
  check(nat(wallAt)&&nat(monotonicAt),'invalid clock sample');
  if(previous===null)return {at:wallAt,monotonicAt};
  const p=fields(previous,['at','monotonicAt']);check(nat(p.at)&&nat(p.monotonicAt),'invalid prior clock sample');
  const mono=Math.max(p.monotonicAt,monotonicAt);
  return {at:Math.max(wallAt,p.at+Math.min(MAX_TIME-p.at,mono-p.monotonicAt)),monotonicAt:mono};
 }
 const job=s=>s?.active?s.active.project+'-'+s.revision:null;
 const keyed=fn=>Object.fromEntries(names.map(id=>[id,fn(id)]));
 const levelsOf=s=>s&&s.version!==1?s.levels:keyed(id=>s&&(s.completedMask&bit(id))?1:0);
 const activeLevel=s=>s.version===1?1:s.active.level;
 function view(profile,at){
  check(nat(at),'invalid display time');const s=read(profile),eligible=actualLevel(profile)>=MIN_LEVEL,a=eligible?s?.active:null;
  const levels=levelsOf(eligible?s:undefined),completed=names.filter(id=>levels[id]>0),maxed=names.filter(id=>levels[id]===MAX_LEVEL);
  const nextLevels=keyed(id=>eligible&&levels[id]<MAX_LEVEL?levels[id]+1:null);
  const active=a?{project:a.project,level:activeLevel(s),startedAt:a.startedAt,remainingMs:Math.max(0,durationMs(a.project,activeLevel(s))-Math.max(0,at-a.startedAt))}:null;
  return {eligible,revision:s?.revision??0,...(s?.version===3?{expectedVersion:3}:{}),job:eligible?job(s):null,completed,active,levels,nextLevels,maxed};
 }
 function transition(profile,input,at){
  const c=command(input),s=read(profile),revision=s?.revision??0;check(nat(at),'invalid acceptance time');
  const refuse=reason=>({accepted:false,reason});
  if(actualLevel(profile)<MIN_LEVEL)return refuse('locked');
  if(revision!==c.expectedRevision||(s?.version===3)!==(c.expectedVersion===3))return refuse('stale');
  if(c.kind==='start'){
   if(s?.active)return refuse('busy');
   const project=c.project,levels=levelsOf(s),level=levels[project]+1;
   if(level>MAX_LEVEL)return refuse('maxed');
   if(s?.version===3&&revision>=2*maxCycles)return refuse('revision-full');
   check(at<=MAX_TIME-durationMs(project,level),'start time exceeds the supported duration');
   if(s?.version===3)return {accepted:true,state:{...s,revision:revision+1,active:{project,level,startedAt:at}}};
   // An accepted L2 start is the first write that needs the new encoding.
   if(s?.version===2||level>1)return {accepted:true,state:{version:2,revision:revision+1,levels,active:{project,level,startedAt:at}}};
   return {accepted:true,state:{version:1,revision:revision+1,completedMask:s?.completedMask??0,active:{project,startedAt:at}}};
  }
  if(!s?.active||job(s)!==c.expectedJob)return refuse('wrong-job');
  // A due job is still cancellable until its completion commits under the owner.
  if(c.kind==='cancel')return {accepted:true,state:{version:3,revision:revision+1,levels:levelsOf(s),cancelledBuilds:(s.cancelledBuilds??0)+1,active:null}};
  const a=s.active,level=activeLevel(s);if(at-a.startedAt<durationMs(a.project,level))return refuse('not-due');
  if(s.version===1)return {accepted:true,completed:a.project,state:{version:1,revision:revision+1,completedMask:s.completedMask|bit(a.project),active:null}};
  return {accepted:true,completed:a.project,state:{...s,revision:revision+1,levels:{...s.levels,[a.project]:level},active:null}};
 }

 // ---- Main-game Bankroll Skill Tree (v19-64) ----
 // Pure model: profile additive record `bankrollSkillTree`. Materials are
 // charged by the caller through BOBankrollMaterialsStore; this module only
 // validates, prices, checks prerequisites and aggregates effects.
 const ST_VERSION=1,ST_TIERS=7,ST_MAX_LEVEL=3,ST_RESPEC_REFUND=0.5;
 const ST_ROMAN=['I','II','III','IV','V','VI','VII'];
 const ST_LOCALES=['en','es','fr'];
 const ST_EFFECT_KEYS=Object.freeze(['gemDropPct','stoneDropPct','clusterDropPct','shopDiscountPct','rerollDiscountPct','xpPct','startMoney','interestCap','handSize','handsPerRound','discardsPerRound','jokerSlots','consumableSlots','startHandLevels']);
 const ST_EFFECTS=Object.freeze({
  gemDropPct:{kind:'pp',tpl:{en:'+{v} percentage points to Gem drop chance per scored card',es:'+{v} puntos porcentuales a la probabilidad de gema por carta puntuada',fr:'+{v} points de pourcentage au taux de gemme par carte marquée'}},
  stoneDropPct:{kind:'pp',tpl:{en:'+{v} percentage points to Stone drop chance per scored card',es:'+{v} puntos porcentuales a la probabilidad de piedra por carta puntuada',fr:'+{v} points de pourcentage au taux de pierre par carte marquée'}},
  clusterDropPct:{kind:'pp',tpl:{en:'+{v} percentage points to Cluster chance when a Gem drops',es:'+{v} puntos porcentuales a la probabilidad de racimo cuando cae una gema',fr:'+{v} points de pourcentage au taux de grappe quand une gemme tombe'}},
  shopDiscountPct:{kind:'pct',tpl:{en:'+{v}% off shop prices',es:'+{v}% de descuento en precios de tienda',fr:'+{v}% de réduction sur les prix de la boutique'}},
  rerollDiscountPct:{kind:'pct',tpl:{en:'+{v}% off shop rerolls',es:'+{v}% de descuento al relanzar la tienda',fr:'+{v}% de réduction sur les relances de la boutique'}},
  xpPct:{kind:'pct',tpl:{en:'+{v}% Player XP from hands and passive play',es:'+{v}% de XP de jugador por manos y juego pasivo',fr:'+{v}% d’XP de joueur par mains et jeu passif'}},
  startMoney:{kind:'flat',tpl:{en:'+{v} starting money on every new run',es:'+{v} de dinero inicial en cada partida nueva',fr:'+{v} d’argent de départ à chaque nouvelle partie'}},
  interestCap:{kind:'flat',tpl:{en:'+{v} to the interest cap',es:'+{v} al límite de intereses',fr:'+{v} au plafond des intérêts'}},
  handSize:{kind:'flat',tpl:{en:'+{v} card in hand size',es:'+{v} carta de tamaño de mano',fr:'+{v} carte de taille de main'}},
  handsPerRound:{kind:'flat',tpl:{en:'+{v} hand per round',es:'+{v} mano por ronda',fr:'+{v} main par manche'}},
  discardsPerRound:{kind:'flat',tpl:{en:'+{v} discard per round',es:'+{v} descarte por ronda',fr:'+{v} défausse par manche'}},
  jokerSlots:{kind:'flat',tpl:{en:'+{v} Joker slot',es:'+{v} ranura de comodín',fr:'+{v} emplacement de Joker'}},
  consumableSlots:{kind:'flat',tpl:{en:'+{v} consumable slot',es:'+{v} ranura de consumible',fr:'+{v} emplacement de consommable'}},
  startHandLevels:{kind:'flat',tpl:{en:'+{v} starting level to every poker hand',es:'+{v} nivel inicial a cada mano de póker',fr:'+{v} niveau de départ à chaque main de poker'}}
 });
 const ST_LEVEL_MULT=[1,1.6,2.4],ST_COL_MULT=[1,1.05,1.1,1.15,1.2];
 const ST_GEM_BASE=[1,1,1,1,1,2,2],ST_STONE_BASE=[3,5,8,14,26,44,70];
 const ST_BRANCH_DEFS=[
  {id:'fortune',name:{en:'Fortune',es:'Fortuna',fr:'Fortune'},desc:{en:'More Gems, Stones and Clusters from your scored cards.',es:'Más gemas, piedras y racimos de tus cartas puntuadas.',fr:'Plus de gemmes, pierres et grappes grâce à vos cartes marquées.'},cols:[
   {name:{en:'Gem Sense',es:'Sentido de gemas',fr:'Sens des gemmes'},effect:'gemDropPct',base:0.02},
   {name:{en:'Stone Sense',es:'Sentido de piedras',fr:'Sens des pierres'},effect:'stoneDropPct',base:0.12},
   {name:{en:'Cluster Nose',es:'Olfato de racimos',fr:'Flair des grappes'},effect:'clusterDropPct',base:0.0015},
   {name:{en:'Deep Vein',es:'Veta profunda',fr:'Veine profonde'},effect:'gemDropPct',base:0.035},
   {name:{en:'Rich Seam',es:'Filón rico',fr:'Riche filon'},effect:'stoneDropPct',base:0.22}
  ]},
  {id:'wealth',name:{en:'Wealth',es:'Riqueza',fr:'Richesse'},desc:{en:'Lower prices, cheaper rerolls and a deeper vault.',es:'Precios más bajos, relanzamientos más baratos y una cámara más honda.',fr:'Prix plus bas, relances moins chères et coffre plus profond.'},cols:[
   {name:{en:'Bargain',es:'Ganga',fr:'Bonne affaire'},effect:'shopDiscountPct',base:0.4},
   {name:{en:'Market',es:'Mercado',fr:'Marché'},effect:'shopDiscountPct',base:0.3},
   {name:{en:'Reroll',es:'Relanzar',fr:'Relance'},effect:'rerollDiscountPct',base:0.5},
   {name:{en:'Vault',es:'Cámara',fr:'Coffre'},effect:'interestCap',base:1,special:{all:{effect:'interestCap',value:1,maxLevel:1}}},
   {name:{en:'Purse',es:'Bolsa',fr:'Bourse'},effect:'startMoney',base:1,special:{1:{effect:'startMoney',value:1,maxLevel:1},2:{effect:'startMoney',value:1,maxLevel:1},3:{effect:'startMoney',value:2,maxLevel:1},4:{effect:'startMoney',value:2,maxLevel:1},5:{effect:'startMoney',value:2,maxLevel:1},6:{effect:'startMoney',value:3,maxLevel:1},7:{effect:'startMoney',value:3,maxLevel:1}}}
  ]},
  {id:'craft',name:{en:'Craft',es:'Artesanía',fr:'Artisanat'},desc:{en:'Extra room at the table: cards, hands, discards and slots.',es:'Más sitio en la mesa: cartas, manos, descartes y ranuras.',fr:'Plus de place à la table : cartes, mains, défausses et emplacements.'},cols:[
   {name:{en:'Grip',es:'Agarre',fr:'Prise'},effect:'xpPct',base:0.4,special:{4:{effect:'handSize',value:1,maxLevel:1}}},
   {name:{en:'Flow',es:'Fluidez',fr:'Fluidité'},effect:'rerollDiscountPct',base:0.3,special:{5:{effect:'handsPerRound',value:1,maxLevel:1}}},
   {name:{en:'Poise',es:'Temple',fr:'Sang-froid'},effect:'shopDiscountPct',base:0.3,special:{2:{effect:'discardsPerRound',value:1,maxLevel:1}}},
   {name:{en:'Charm',es:'Encanto',fr:'Charme'},effect:'shopDiscountPct',base:0.25,special:{7:{effect:'jokerSlots',value:1,maxLevel:1}}},
   {name:{en:'Stock',es:'Reserva',fr:'Réserve'},effect:'stoneDropPct',base:0.15,special:{6:{effect:'consumableSlots',value:1,maxLevel:1}}}
  ]},
  {id:'insight',name:{en:'Insight',es:'Perspicacia',fr:'Perspicacité'},desc:{en:'Sharper study and a keener eye for every material.',es:'Estudio más fino y mejor ojo para cada material.',fr:'Étude plus fine et œil plus sûr pour chaque matériau.'},cols:[
   {name:{en:'Study',es:'Estudio',fr:'Étude'},effect:'xpPct',base:0.5,special:{7:{effect:'startHandLevels',value:1,maxLevel:1}}},
   {name:{en:'Gem Lore',es:'Saber de gemas',fr:'Savoir des gemmes'},effect:'gemDropPct',base:0.02},
   {name:{en:'Stone Lore',es:'Saber de piedras',fr:'Savoir des pierres'},effect:'stoneDropPct',base:0.12},
   {name:{en:'Cluster Lore',es:'Saber de racimos',fr:'Savoir des grappes'},effect:'clusterDropPct',base:0.0015},
   {name:{en:'Prospect',es:'Prospección',fr:'Prospection'},effect:'gemDropPct',base:0.02}
  ]}
 ];
 const stPlain=o=>o!==null&&typeof o==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
 const stCheck=(ok,label)=>{if(!ok)throw new TypeError('Bankroll skill tree: '+label+'. Keep the whole save.');};
 const stFields=(value,keys)=>{stCheck(stPlain(value),'expected a plain data record');const ds=Object.getOwnPropertyDescriptors(value),actual=Reflect.ownKeys(ds);stCheck(actual.length===keys.length&&actual.every(key=>keys.includes(key)),'unexpected or missing fields');const out={};for(const key of keys){const d=ds[key];stCheck(d?.enumerable&&own(d,'value'),'only own enumerable data fields are supported');out[key]=d.value;}return out;};
 const stFmt=n=>{const s=String(Math.round(n*10000)/10000);return s;};
 function stBuild(){
  const list=[],byId=new Map(),branches=[];
  for(const b of ST_BRANCH_DEFS){
   const cols=[];
   for(let c=0;c<5;c++){
    const col=b.cols[c],colName={...col.name};
    cols.push({name:Object.freeze(colName),effect:col.effect});
    for(let t=1;t<=ST_TIERS;t++){
     let effect=col.effect,value=Math.round(col.base*t*10000)/10000,maxLevel=ST_MAX_LEVEL;
     const sp=col.special?.all??col.special?.[t];
     if(sp){effect=sp.effect;value=sp.value;maxLevel=sp.maxLevel;}
     const id=b.id+'-t'+t+'-c'+(c+1);
     const costs=[];
     for(let l=1;l<=maxLevel;l++)costs.push(Object.freeze({gems:Math.max(1,Math.round(ST_GEM_BASE[t-1]*ST_COL_MULT[c]*ST_LEVEL_MULT[l-1])),stones:Math.max(1,Math.round(ST_STONE_BASE[t-1]*ST_COL_MULT[c]*ST_LEVEL_MULT[l-1]))}));
     const prefix=maxLevel===1?{en:'One-time unlock: ',es:'Desbloqueo único: ',fr:'Déblocage unique : '}:{en:'Each level: ',es:'Cada nivel: ',fr:'Chaque niveau : '};
     const desc={};
     for(const loc of ST_LOCALES){const eff=ST_EFFECTS[effect];desc[loc]=prefix[loc]+eff.tpl[loc].replace('{v}',stFmt(value))+(maxLevel===1?'':(loc==='en'?' (max 3 levels).':loc==='es'?' (máx. 3 niveles).':' (max 3 niveaux).'));}
     const name={};
     for(const loc of ST_LOCALES)name[loc]=colName[loc]+' '+ST_ROMAN[t-1];
     const node=Object.freeze({id,branch:b.id,tier:t,col:c+1,effect,value,maxLevel,costs:Object.freeze(costs),name:Object.freeze(name),desc:Object.freeze(desc),prereq:t===1?null:b.id+'-t'+(t-1)+'-c'+(c+1)});
     list.push(node);byId.set(id,node);
    }
   }
   branches.push(Object.freeze({id:b.id,name:Object.freeze({...b.name}),desc:Object.freeze({...b.desc}),columns:Object.freeze(cols)}));
  }
  return {list:Object.freeze(list),byId,branches:Object.freeze(branches)};
 }
 const ST_DATA=stBuild();
 const stNodes=ST_DATA.list,stById=ST_DATA.byId,stBranches=ST_DATA.branches;
 const stEmpty=()=>({version:ST_VERSION,levels:{}});
 function stRead(value){
  if(value===undefined)return stEmpty();
  const out=stFields(value,['version','levels']);
  stCheck(out.version===ST_VERSION,'unsupported version');
  stCheck(stPlain(out.levels),'levels must be a plain record');
  const levels={};
  for(const key of Object.keys(out.levels)){
   const node=stById.get(key);stCheck(!!node,'unknown skill node');
   const n=out.levels[key];stCheck(Number.isSafeInteger(n)&&n>=1&&n<=node.maxLevel,'invalid skill level');
   levels[key]=n;
  }
  return {version:ST_VERSION,levels};
 }
 function stFxFor(value){
  const s=stRead(value),fx={};for(const key of ST_EFFECT_KEYS)fx[key]=0;
  for(const key of Object.keys(s.levels)){
   const node=stById.get(key),level=s.levels[key];
   fx[node.effect]=Math.round((fx[node.effect]+node.value*level)*1e6)/1e6;
  }
  return Object.freeze(fx);
 }
 const stCostAt=(id,level)=>{const node=stById.get(id);stCheck(!!node,'unknown skill node');stCheck(Number.isSafeInteger(level)&&level>=1&&level<=node.maxLevel,'invalid skill level');return node.costs[level-1];};
 const stLevel=(value,id)=>{const s=stRead(value);return s.levels[id]??0;};
 const stSpent=value=>{const s=stRead(value);let gems=0,stones=0;for(const key of Object.keys(s.levels)){const node=stById.get(key);for(let l=1;l<=s.levels[key];l++){gems+=node.costs[l-1].gems;stones+=node.costs[l-1].stones;}}return {gems,stones};};
 const stCanBuy=(value,id,balance)=>{
  const s=stRead(value),node=stById.get(id);if(!node)return {ok:false,reason:'unknown',cost:null,nextLevel:null};
  const level=s.levels[id]??0;if(level>=node.maxLevel)return {ok:false,reason:'max',cost:null,nextLevel:null};
  if(node.prereq&&!(s.levels[node.prereq]>=1))return {ok:false,reason:'locked',cost:null,nextLevel:null};
  const cost=node.costs[level];if(!balance||!(Number.isFinite(balance.gems)&&Number.isFinite(balance.stones))||balance.gems<cost.gems||balance.stones<cost.stones)return {ok:false,reason:'materials',cost,nextLevel:level+1};
  return {ok:true,reason:null,cost,nextLevel:level+1};
 };
 function stBuy(value,id,balance){
  const s=stRead(value),check=stCanBuy(s,id,balance);
  if(!check.ok)return {ok:false,reason:check.reason,cost:check.cost,state:s,level:s.levels[id]??0};
  return {ok:true,reason:null,cost:check.cost,state:{version:ST_VERSION,levels:{...s.levels,[id]:check.nextLevel}},level:check.nextLevel};
 }
 function stRespec(value){
  const spent=stSpent(value),refund={gems:Math.floor(spent.gems*ST_RESPEC_REFUND),stones:Math.floor(spent.stones*ST_RESPEC_REFUND)};
  return {state:stEmpty(),refund};
 }
 const stTotalCost=()=>{let gems=0,stones=0;for(const node of stNodes)for(const c of node.costs){gems+=c.gems;stones+=c.stones;}return {gems,stones};};
 const stSummary=value=>{const s=stRead(value);let levels=0,owned=0,maxed=0;for(const node of stNodes){const l=s.levels[node.id]??0;if(l>0){owned++;levels+=l;}if(l===node.maxLevel)maxed++;}return {owned,maxed,levels,spent:stSpent(s),fx:stFxFor(s)};};
 const stName=(id,locale='en')=>{const node=typeof id==='string'?stById.get(id):id;stCheck(!!node,'unknown skill node');const loc=String(locale).toLowerCase().startsWith('es')?'es':String(locale).toLowerCase().startsWith('fr')?'fr':'en';return node.name[loc];};
 const stDesc=(id,locale='en')=>{const node=typeof id==='string'?stById.get(id):id;stCheck(!!node,'unknown skill node');const loc=String(locale).toLowerCase().startsWith('es')?'es':String(locale).toLowerCase().startsWith('fr')?'fr':'en';return node.desc[loc];};
 const stBranchName=(id,locale='en')=>{const b=stBranches.find(x=>x.id===id);stCheck(!!b,'unknown skill branch');const loc=String(locale).toLowerCase().startsWith('es')?'es':String(locale).toLowerCase().startsWith('fr')?'fr':'en';return b.name[loc];};
 const stBranchDesc=(id,locale='en')=>{const b=stBranches.find(x=>x.id===id);stCheck(!!b,'unknown skill branch');const loc=String(locale).toLowerCase().startsWith('es')?'es':String(locale).toLowerCase().startsWith('fr')?'fr':'en';return b.desc[loc];};
 const ST=Object.freeze({
  VERSION:ST_VERSION,TIERS:ST_TIERS,MAX_LEVEL:ST_MAX_LEVEL,RESPEC_REFUND:ST_RESPEC_REFUND,NODE_COUNT:stNodes.length,
  branches:stBranches,nodes:stNodes,effects:ST_EFFECT_KEYS,effectDefs:ST_EFFECTS,
  empty:stEmpty,read:stRead,validate:value=>{stRead(value);return true;},same:(a,b)=>JSON.stringify(stRead(a))===JSON.stringify(stRead(b)),
  node:id=>stById.get(id)||null,nodesFor:branch=>stNodes.filter(n=>n.branch===branch),branchName:stBranchName,branchDesc:stBranchDesc,
  name:stName,desc:stDesc,costAt:stCostAt,level:stLevel,spent:stSpent,canBuy:stCanBuy,buy:stBuy,respec:stRespec,
  fxFor:stFxFor,totalCost:stTotalCost,summary:stSummary
 });

 return Object.freeze({KEY,MIN_LEVEL,MAX_LEVEL,projects,durationMs,read,preserves,command,observeClock,view,transition,SkillTree:ST});
});
