/* Compound Interest v1 rules. Rates are 10^-12 percentage points; work is
 * counted in integer half-microseconds. Neither dimension supplies the other. */
(function(root,factory){'use strict';const P=factory();if(typeof module==='object'&&module.exports)module.exports=P;else root.BOCompoundInterestPolicy=P;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const MAX_AT=8640000000000000,INITIAL=10000000000,MIN_RATE=1000000000;
 const MS=Object.freeze([
  5000,4800,4600,4400,4200,4000,
  3900,3800,3700,3600,3500,3400,3300,3200,3100,3000,2950,
  2900,2850,2800,2750,2700,2650,2600,2550,2500,2450,2400,2350,2300,2250,
  2200,2150,2100,2050,2000,1950,1800,1750,1650,1550,1500,1400,1300,1250,1150,1100,1000,980,960,940,
  920,900,880,860,840,820,800,775,750,725,700,675,650,625,600,575,550,525,512.5,500,475,450,425,400,375,350,325,300,275,
  50
 ]);
 const bands=Object.freeze([[1000,10,5e9],[750,15,4e9],[500,20,3e9],[250,40,2.5e9],[0,100,1e9]].map(([low,slope,floor])=>[low,Object.freeze({slope,floor})]));
 const check=(v,m)=>{if(!v)throw Error('Compound Interest: '+m);};
 /* v19-96 Momentumous pace. Integer steps, so every browser replays the same work.
  * PACE[k] is the interval share, in 1e-8, k payments past the streak start. */
 const PACE_ONE=100000000,PACE=[PACE_ONE];while(PACE[PACE.length-1]>PACE_ONE*.4)PACE.push(Math.floor(PACE[PACE.length-1]*999/1000));Object.freeze(PACE);
 const time=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX_AT, rate=n=>Number.isSafeInteger(n)&&n>=MIN_RATE&&n<=INITIAL;
 function interval(level){check(Number.isInteger(level)&&level>=1&&level<=100,'actual Player level required');return level<20?null:MS[level-20];}
 function cadence(ms){return MS.includes(ms);}
 function band(ms){check(Number.isFinite(ms)&&ms>0,'invalid base interval');return bands.find(([low])=>ms>=low)[1];}
 function anchor(at,ms,units=INITIAL,world){check(time(at)&&Number.isFinite(ms)&&ms>0&&rate(units)&&(world===undefined||world==='ocean'),'invalid real rate anchor');return world==='ocean'?{at,ms,units,world}:{at,ms,units};}
 /* The only world that changes a rate is the ocean, and only by the confirmed 9/10.
  * Floors and the base tier stay the shipped ones: this is a slope, never a floor. */
 function slopeFor(ms,world){check(world===undefined||world==='ocean','invalid rate world');return world==='ocean'?band(ms).slope*9/10:band(ms).slope;}
 function project(a,at){
  /* Exact rational slope: ocean is 9/10, so 750 ms carries 27/2 and stays integral
   * by flooring decayed units. Legacy worlds keep denominator 1, bit for bit. */
  const {floor}=band(a.ms),ocean=a.world==='ocean',num=band(a.ms).slope*(ocean?9:1),den=ocean?10:1,distance=Math.max(0,a.units-floor),duration=Math.ceil(distance*den/num),valid=time(at)&&at>=a.at;
  const elapsed=valid?Math.min(duration,at-a.at):0,units=a.units-Math.min(distance,Math.floor(elapsed*num/den)),floorAt=time(a.at+duration)?a.at+duration:null;
  return {valid,units,floor,remainingMs:duration-elapsed,floorAt,decaying:valid&&elapsed<duration};
 }
 function next(a,at,ms=a.ms,world=a.world){const p=project(a,at);check(p.valid,'clock is before the confirmed rate anchor');return anchor(at,ms,p.units,world==='ocean'?'ocean':undefined);}
 function target(ms){check(cadence(ms),'invalid base interval for payout work');return ms*2000;}
 /* Work for the payment that follows `streak` earlier ones. speed is 0 (off), 200 or 250 percent. */
 function pace(streak,start,speed){
  check(Number.isSafeInteger(streak)&&streak>=0&&Number.isSafeInteger(start)&&start>=0&&[0,200,250].includes(speed),'invalid streak pace');
  return speed===0?PACE_ONE:Math.max(PACE_ONE*100/speed,PACE[Math.min(PACE.length-1,Math.max(0,streak+1-start))]);
 }
 function pacedTarget(ms,streak,start,speed){return Math.ceil(target(ms)*pace(streak,start,speed)/PACE_ONE);}
 /* Independent fork that also mixes the payment ordinal: below Lv50 the ordinary cursor does not move. */
 function lucky(rng,seq,chance){
  let x=(rng^Math.imul(seq>>>0,0x9e3779b1)^0x3c6ef372)>>>0;
  for(;;){x=(x+0x9e3779b9)>>>0;let h=Math.imul(x^(x>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);h=(h^(h>>>16))>>>0;if(h<4294000000)return h%1000000<chance;}
 }
 const workFactor=(ms,boosted)=>boosted&&ms>50?3:2;
 const fraction=units=>units/1e14;
 function crit(level){interval(level);return level<50?{chance:0,factor:1}:level<62?{chance:(Math.floor((level-50)/2)+1)/100,factor:2}:{chance:.1,factor:3};}
 function draw(seed){let n=seed;n^=n<<13;n^=n>>>17;n^=n<<5;return n>>>0;}
 function superCrit(rng,rate=1000){
  // An independent unbiased fork, with no change to the ordinary RNG cursor.
  let x=rng^0x7f4a7c15;
  for(;;){x=(x+0x9e3779b9)>>>0;let h=Math.imul(x^(x>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);h=(h^(h>>>16))>>>0;if(h<4294967000)return h%rate===0;}
 }
 function oceanic(rng){
  // Independent fork: a normal Compound Interest payment can be Oceanic without
  // moving the ordinary critical cursor. 0.2% base chance (1 in 500).
  let x=rng^0x5bd1e995;
  for(;;){x=(x+0x9e3779b9)>>>0;let h=Math.imul(x^(x>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);h=(h^(h>>>16))>>>0;if(h<4294967000)return h%500===0;}
 }
 /* Integer real microseconds, divided into before/overlap/after in order.
  * Map window edges proportionally through the accepted matched wall span.
  * Round the start up and end down: quantization cannot add boosted work. */
 function segments(us,from,to,window,ms){
  check(Number.isSafeInteger(us)&&us>=0&&us<=2500000&&time(from)&&time(to)&&to>from&&to-from<=2550&&cadence(ms),'invalid observed work sample');
  if(!window||ms===50||window.startedAt>=to||window.activeUntil<=from)return [[us,2]];
  const d=to-from,left=Math.ceil(us*Math.max(0,window.startedAt-from)/d),right=Math.floor(us*Math.min(d,window.activeUntil-from)/d);
  return right<=left?[[us,2]]:[[left,2],[right-left,3],[us-right,2]].filter(([n])=>n>0);
 }
 return Object.freeze({MAX_AT,INITIAL,MIN_RATE,interval,cadence,band,slopeFor,anchor,project,next,target,workFactor,fraction,segments,crit,draw,superCrit,oceanic,time,rate,PACE_ONE,pace,pacedTarget,lucky,ROYAL_TIER:12,OCEANIC_RATE:500,SUPER_CRIT_ROYAL_RATE:500});
});
