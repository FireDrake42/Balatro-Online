/* Stage 2 data and pure rules: materials, paid builds, projects 8-10.
   No storage, no money, no side effects. Every roll takes an injected RNG so the
   rules can be tested exactly. Nothing here is wired into a save yet. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBankrollStage2=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const MIN_LEVEL=3,MAX_LEVEL=5;
 const MATERIALS=Object.freeze(['gems','stones','clusters']);
 const PERCENT=100;
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const check=(ok,label)=>{if(!ok)throw new TypeError('Bankroll Stage 2: '+label+'. Keep the whole save.');};
 const nat=n=>Number.isSafeInteger(n)&&!Object.is(n,-0)&&n>=0;
 const level=n=>nat(n)&&n>=1&&n<=MAX_LEVEL;

 // ---- Materials earned by playing cards -----------------------------------
 // Base chance per scoring trigger, in percent. A Stone card always yields one.
 const EARN=Object.freeze({
  gems:{percent:1.0},                                  // any card
  steel:{percent:2.5},                                 // inert; live Steel odds are in Project 9
  gold:{percent:4.0},                                  // inert; live Gold odds are in Project 9
  stones:{percent:20},                                 // Stone card, chance
  stoneAlways:1                                        // Stone card, guaranteed
 });

 // ---- Project 8: Stones in ma cards ---------------------------------------
 // Each tier is the chance, in percent, that a scoring card yields a Stone.
 // `bonus` tiers are conditional: they only roll when the previous tier missed,
 // so the total is never a naive sum of percentages.
 const STONES_IN_CARDS=Object.freeze({
  id:'stones',name:'Stones in ma cards',baseDurationMs:30*60*1000,
  tiers:Object.freeze({
   1:Object.freeze({bonus:Object.freeze([21])}),
   2:Object.freeze({bonus:Object.freeze([23])}),
   3:Object.freeze({bonus:Object.freeze([25,5])}),
   4:Object.freeze({bonus:Object.freeze([30,6])}),
   5:Object.freeze({bonus:Object.freeze([50,10,2])})
  })
 });

 // ---- Project 9: Gems en ma deck ------------------------------------------
 // Chances in percent, by card kind. Roll once for a Cluster per scoring Gem
 // hit at levels 3–5; never on a miss or on Gems granted by the Cluster itself.
 const CLUSTER_VALUE=Object.freeze({gems:100,stones:1000});
 const GEMS_IN_DECK=Object.freeze({
  id:'gems',name:'Gems en ma deck',baseDurationMs:3*60*60*1000,
  perLevel:Object.freeze({
   1:Object.freeze({normal:1.2,steel:3.0,gold:5.0,cluster:0}),
   2:Object.freeze({normal:1.5,steel:4.0,gold:5.2,cluster:0}),
   3:Object.freeze({normal:2.0,steel:4.5,gold:6.0,cluster:0.01}),
   4:Object.freeze({normal:3.5,steel:5.0,gold:6.5,cluster:0.015}),
   5:Object.freeze({normal:5.0,steel:6.5,gold:7.5,cluster:0.025})
  })
 });

 // ---- Project 10: Black Friday Deals --------------------------------------
 // The shop discount amount X grows with the project level, and the chance of
// getting it is (1 + 0.1 * level) / X: the better the deal, the rarer it is.
const DISCOUNT_PERCENT=Object.freeze({1:10,2:15,3:20,4:25,5:30});
const BLACK_FRIDAY=Object.freeze({
  id:'deals',name:'Black Friday Deals',baseDurationMs:2*60*60*1000,
  perLevel:Object.freeze({
   1:Object.freeze({second:0,buyTwo:0,third:0}),
   2:Object.freeze({second:0,buyTwo:0,third:0}),
   3:Object.freeze({second:3,buyTwo:0,third:0}),
   4:Object.freeze({second:4,buyTwo:0.5,third:0}),
   5:Object.freeze({second:5,buyTwo:0.5,third:1})
  })
 });

 // ---- Paid builds: prices -------------------------------------------------
 // Level 1 price, multiplied by 1.5 for every level after that. Materials are
 // whole units, so prices round up (76.8 Gems becomes 77).
 const COSTS=Object.freeze({
  safe:{gems:20,stones:0},
  colours:{gems:3,stones:10},
  glow:{gems:1,stones:0},
  animation:{gems:5,stones:5},
  interest:{gems:10,stones:100},
  discounts:{gems:25,stones:50},
  sounds:{gems:1,stones:5},
  stones:{gems:0,stones:768},
  gems:{gems:76.8,stones:0},
  deals:{gems:25,stones:200}
 });
 const GROWTH=1.5;

 // A single immutable quote per project/tier, shared by display and admission.
 const PRICES=Object.freeze(Object.fromEntries(Object.entries(COSTS).map(([id,base])=>{
  Object.freeze(base);
  return [id,Object.freeze(Array.from({length:MAX_LEVEL},(_,i)=>{
   const factor=Math.pow(GROWTH,i);
   return Object.freeze({gems:Math.ceil(base.gems*factor),stones:Math.ceil(base.stones*factor)});
  }))];
 })));
 function priceAt(id,l){
  check(own(PRICES,id),'unknown project');
  check(level(l),'invalid project level');
  return PRICES[id][l-1];
 }
 function priceLabel(price){
   check(price&&nat(price.gems)&&nat(price.stones),'invalid material quote');
   const zero=globalThis.BOTranslation?.t?.('bankroll.materials.zero');
   return [price.gems?price.gems+'◆':'',price.stones?price.stones+'●':''].filter(Boolean).join(' ')||(typeof zero==='string'&&zero!=='bankroll.materials.zero'?zero:'0 materials');
  }
  function affordable(price,held){
  check(price&&held,'materials are required');
  return nat(held.gems)&&nat(held.stones)&&held.gems>=price.gems&&held.stones>=price.stones;
 }
 function spend(price,held){
  check(affordable(price,held),'materials are insufficient');
  return Object.freeze({gems:held.gems-price.gems,stones:held.stones-price.stones});
 }

 // ---- Earning rolls -------------------------------------------------------
 // `kind` is one of normal|steel|gold|stone; the caller owns the card rules.
 function earnMaterials(kind,levels,random,boost){
  check(typeof random==='function','an injected random source is required');
  check(kind==='normal'||kind==='steel'||kind==='gold'||kind==='stone','unknown card kind');
  const lv=levels&&own(levels,'gems')?levels.gems:0,stoneLv=levels&&own(levels,'stones')?levels.stones:0;
  check(nat(lv)&&lv<=MAX_LEVEL,'invalid gems level');
  check(nat(stoneLv)&&stoneLv<=MAX_LEVEL,'invalid stones level');
  const out={gems:0,stones:0,clusters:0};
  const add=k=>{const n=Number(boost&&boost[k]);return Number.isFinite(n)&&n>0?Math.min(PERCENT,n):0;};
  const gemBoost=add('gemDropPct'),stoneBoost=add('stoneDropPct'),clusterBoost=add('clusterDropPct');
  const roll=()=>{const r=random();check(typeof r==='number'&&r>=0&&r<1,'random source must return [0,1)');return r*PERCENT;};
  // Stones: project 8 tier bonuses replace the flat 20% once built.
  // One Stone at most per card. Later tiers are second chances after a miss;
  // the Skill Tree bonus raises the first roll only. A Stone card needs no roll.
  if(kind==='stone')out.stones+=EARN.stoneAlways;
  else{
   const tiers=stoneLv?STONES_IN_CARDS.tiers[stoneLv].bonus:[EARN.stones.percent];
   if(tiers.some((chance,i)=>roll()<Math.min(PERCENT,chance+(i?0:stoneBoost))))out.stones+=1;
  }
  // Gems: base chance per card kind, raised by project 9.
  const table=GEMS_IN_DECK.perLevel[lv||1];
  const gemChance=lv?table[kind==='steel'?'steel':kind==='gold'?'gold':'normal']:EARN.gems.percent;
  if(roll()<Math.min(PERCENT,gemChance+gemBoost)){
   out.gems+=1;
   const clusterChance=Math.min(PERCENT,(lv>=3?table.cluster:0)+clusterBoost);
   if(clusterChance>0&&roll()<clusterChance){
    out.clusters+=1;
    out.gems+=CLUSTER_VALUE.gems;
    out.stones+=CLUSTER_VALUE.stones;
   }
  }
  return Object.freeze(out);
 }

 // ---- Shop discounts ------------------------------------------------------
 function discountPercent(level_){
  check(level(level_),'invalid project level');
  return DISCOUNT_PERCENT[level_];
 }
 function discountChance(level_){
  check(level(level_),'invalid project level');
  return (1+0.1*level_)/DISCOUNT_PERCENT[level_];
 }
 // One roll per shop offer, when it is created. `pick(n)` is a uniform integer
 // below n. `second` can hit without `first`; `third` needs both.
 const HITS=Object.freeze(['first','second','third']),DEAL_PERCENT=Object.freeze({second:50,third:40});
 function dealRolls(level_,pick){
  check(level(level_)&&typeof pick==='function','invalid Black Friday roll');
  const table=BLACK_FRIDAY.perLevel[level_],under=percent=>percent>0&&pick(100000)<Math.round(percent*1000);
  const hits=[];
  if(under(discountChance(level_)*100))hits.push('first');
  if(under(table.second))hits.push('second');
  if(hits.length===2&&under(table.third))hits.push('third');
  return Object.freeze(hits);
 }
 function buyTwoRoll(level_,pick){check(level(level_)&&typeof pick==='function','invalid Black Friday roll');const p=BLACK_FRIDAY.perLevel[level_].buyTwo;return p>0&&pick(100000)<Math.round(p*1000);}
 function dealPossible(level_,hits){
  if(!level(level_)||!Array.isArray(hits)||!hits.length||hits.join()!==HITS.filter(h=>hits.includes(h)).join())return false;
  const table=BLACK_FRIDAY.perLevel[level_];
  return (!hits.includes('second')||table.second>0)&&(!hits.includes('third')||table.third>0&&hits.length===3);
 }
 const dealPercents=(level_,hits)=>hits.map(h=>h==='first'?discountPercent(level_):DEAL_PERCENT[h]);
 // Discounts compound: 8 -> 4 -> 2.40. `percents` are the percentages off.
 function applyDiscounts(cents,percents){
  check(nat(cents),'invalid price');
  check(Array.isArray(percents),'invalid discount list');
  let value=cents;
  for(const pct of percents){check(typeof pct==='number'&&pct>0&&pct<100,'invalid discount percentage');value=Math.round(value*(100-pct))/100;}
  return value;
 }

 return Object.freeze({MIN_LEVEL,MAX_LEVEL,MATERIALS,EARN,CLUSTER_VALUE,STONES_IN_CARDS,GEMS_IN_DECK,BLACK_FRIDAY,COSTS,GROWTH,DISCOUNT_PERCENT,priceAt,priceLabel,affordable,spend,earnMaterials,discountPercent,discountChance,dealRolls,buyTwoRoll,dealPossible,dealPercents,applyDiscounts});
});
