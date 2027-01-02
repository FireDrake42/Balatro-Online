/* Poker Table - main bundle. Verbatim concatenation of the original
   classic scripts in their original <script> tag order (see
   tools/build-bundles.py). Generated file: edit the marked section
   for a source file, then run build-bundles.py --repack. */

/* ==== interest-graphs-r168.js ==== */
/* Read-only measured Money/XP and conditional, anchored rate projection. */
(function(root,factory){'use strict';const node=typeof module==='object'&&module.exports,api=factory(()=>node?require('./compound-interest-policy-v1'):root.BOCompoundInterestPolicy,root);if(node)module.exports=api;else root.BOInterestGraphs=api;})(typeof globalThis!=='undefined'?globalThis:this,function(P,root){'use strict';
 const text=(key,fallback,params={})=>{const t=root.BOTranslation?.t?.(key,params);return typeof t==='string'&&t!==key?t:fallback.replace(/\{(\w+)\}/g,(_,k)=>String(params[k]??''));};
 const finite=n=>typeof n==='number'&&Number.isFinite(n),safe=n=>finite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER;
 function gates(level){const tab=Number.isInteger(level)&&level>=3,xp=tab&&level>=20;return{tab,money:tab,xp,decay:xp};}
 function forecast(anchor,at){if(!anchor||!P().time(at)||at<anchor.at)return[];const {remainingMs}=P().project(anchor,at),probe=remainingMs===0?1:41;return Array.from({length:probe},(_,i)=>{const ms=Math.floor(remainingMs*i/40);return{x:ms/1000,y:P().project(anchor,at+ms).units/1e12};});}
 function cleanPoints(points){const m=new Map();for(const p of points||[])if(p&&safe(p.x)&&p.x>=0&&safe(p.y))m.set(p.x,{x:p.x,y:p.y,gap:p.gap===true});return Array.from(m.values()).sort((a,b)=>a.x-b.x).slice(-120);}
  // Cumulative ledger in, honest curve out. A save in progress is NOT a gap: the saved
  // total only ever grows, so the next readable total contains every payment made meanwhile.
  function createHistory(limit=120){limit=Number.isInteger(limit)?Math.max(4,Math.min(120,limit)):120;let previous=null,scope=null,origin=null,broken=false,gapMoney=true,xpSum=0,moneySum=0,payments=0,xp=[],money=[],rates=[],pending=null,seen=new Set();
   function reset(){previous=null;origin=null;broken=false;gapMoney=true;xpSum=moneySum=payments=0;xp=[];money=[];rates=[];pending=null;seen.clear();}
   // Both curves are running totals, so thinning old points keeps the shape and the total.
   function thin(list){if(list.length<=limit)return;const keep=[];for(let i=0;i<list.length;i++){if(i%2===1&&i<list.length-2){if(list[i].gap)list[i+1].gap=true;}else keep.push(list[i]);}list.splice(0,list.length,...keep);}
   function add(list,x,y,gap){if(safe(x)&&safe(y)){list.push({x,y,gap:gap===true});thin(list);}}
   function observe(s,seconds){if(!safe(seconds)||seconds<0||!s?.ok)return;
    if(scope!==s.scope){reset();scope=s.scope;}
    if(origin===null)origin=seconds;const x=Math.max(0,seconds-origin),known=previous&&seconds>=previous.observedAt,continuous=known&&!broken&&seconds-previous.observedAt<=10;
    if(!continuous){pending=null;gapMoney=true;}
    if(safe(s.policyPercent)&&(!rates.length||rates[rates.length-1].y!==s.policyPercent)){rates.push({x,y:s.policyPercent,gap:false});if(rates.length>limit)rates.shift();}
    if(known&&s.stream===previous.stream&&s.revision>previous.revision&&safe(s.totalXp)&&safe(previous.totalXp)){const n=s.totalXp-previous.totalXp;if(n>0&&safe(xpSum+n)){xpSum+=n;if(safe(s.seq)&&safe(previous.seq)&&s.seq>previous.seq)payments+=s.seq-previous.seq;add(xp,x,xpSum,!continuous);}}
    if(continuous&&pending&&pending.runId===s.runId&&pending.round===s.round&&s.phase!=='cashout'&&['shop','pack','won','boss-rush-won'].includes(s.phase)&&s.payout?.signature===pending.payout.signature&&s.moneyEarned-pending.moneyEarned>=pending.payout.total-1e-6){const key=s.runId+':'+s.round;if(!seen.has(key)&&safe(pending.payout.interest)&&pending.payout.interest>=0&&safe(moneySum+pending.payout.interest)){seen.add(key);if(seen.size>120)seen.delete(seen.values().next().value);if(pending.payout.interest>0){moneySum+=pending.payout.interest;add(money,x,moneySum,gapMoney&&money.length>0);gapMoney=false;}}pending=null;}
    if(s.phase==='cashout'&&s.runId&&s.payout&&safe(s.payout.total)&&safe(s.payout.interest))pending={...s};else if(s.phase==='cashout')pending=null;
    previous={...s,observedAt:seconds};broken=false;
   }
   return{observe,view:()=>({xp:xp.map(p=>({...p})),money:money.map(p=>({...p})),rates:rates.map(p=>({...p})),xpSum,moneySum,payments,scope,origin,last:previous?previous.observedAt-origin:0}),gap:()=>{broken=true;pending=null;}};
  }
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const locale=()=>root.document?.documentElement.lang||'en-US';
  const formats=new Map();function format(n,options){if(!safe(n))return '—';const key=locale()+JSON.stringify(options);if(!formats.has(key))formats.set(key,new Intl.NumberFormat(locale(),options));return formats.get(key).format(n);}
  const number=n=>format(n,{maximumSignificantDigits:12});
  // What a person wants to read: 94, 10.4, 12,346 — never 9.4E1 or 93.98046.
  const amount=n=>Math.abs(n)>=1e6?format(n,{notation:'compact',maximumFractionDigits:2}):Math.abs(n)>=100?format(n,{maximumFractionDigits:0}):Math.abs(n)>=1?format(n,{maximumFractionDigits:1}):format(n,{maximumSignificantDigits:2});
  const dollars=n=>Math.abs(n)>=1e4?amount(n):format(n,{minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
  const axisNumber=n=>Math.abs(n)>=1e4?format(n,{notation:'compact',maximumFractionDigits:1}):format(n,{maximumSignificantDigits:3});
  function niceTop(value){if(!(value>0))return 1;const k=10**Math.floor(Math.log10(value)*(1+1e-12));for(const m of[1,2,4,6,8,10])if(m*k>=value*(1-1e-9))return Number((m*k).toPrecision(3));return 10*k;}
  function duration(s){if(s<=0)return'0';const [value,key,fallback]=s<60||s===90?[s,'ig.unit.s','{n} s']:s<3600?[s/60,'ig.unit.min','{n} min']:s<86400?[s/3600,'ig.unit.h','{n} h']:[s/86400,'ig.unit.d','{n} d'];return text(key,fallback,{n:format(value,{maximumFractionDigits:1})});}
  function timeTicks(end){const steps=[1,2,5,10,15,30,60,120,300,600,900,1800,3600,7200,14400,28800,43200,86400,172800,432000,864000,1728000,4320000,8640000];const step=steps.find(s=>end/s<4.0001)||end/3;const out=[];for(let x=0;x<=end+1e-9;x+=step)out.push(x);return out;}
  function chart(input,o){const width=Math.max(260,Math.min(860,finite(o.width)?o.width:640)),height=300,p=cleanPoints(input);if(!p.length)return'';
   const end=Math.max(1,finite(o.end)?o.end:0,p[p.length-1].x),top=niceTop(Math.max(...p.map(q=>q.y))),name=o.format||axisNumber,left=Math.max(52,14+9*Math.max(...[top,top/2].map(n=>name(n).length))),right=width-16,base=height-44,high=34,X=x=>(left+(right-left)*x/end).toFixed(1),Y=y=>(base-(base-high)*y/top).toFixed(1);
   let solid='',dashed='',area='M'+X(p[0].x)+','+base+'V'+Y(p[0].y);for(let i=0;i<p.length;i++){const q=p[i],r=p[i-1];if(!r){solid='M'+X(q.x)+','+Y(q.y);continue;}if(o.smooth){solid+='L'+X(q.x)+','+Y(q.y);area+='L'+X(q.x)+','+Y(q.y);continue;}area+='H'+X(q.x)+'V'+Y(q.y);if(q.gap){dashed+='M'+X(r.x)+','+Y(r.y)+'H'+X(q.x);solid+='M'+X(q.x)+','+Y(r.y)+'V'+Y(q.y);}else solid+='H'+X(q.x)+'V'+Y(q.y);}
   const last=p[p.length-1];if(!o.smooth&&end>last.x){solid+='H'+X(end);area+='H'+X(end);}area+='V'+base+'Z';const lastX=o.smooth?last.x:end,at=Number(X(lastX)),label=o.endLabel||'',shift=at>width*.6?'end':'middle';
   return'<figure class="ig-figure"><svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+escape(o.title)+'"><title>'+escape(o.title)+'</title>'+[0,top/2,top].map(n=>'<path class="ig-grid" d="M'+left+' '+Y(n)+'H'+right+'"/><text class="ig-y" x="'+(left-10)+'" y="'+(Number(Y(n))+6)+'" text-anchor="end">'+escape(name(n))+'</text>').join('')+timeTicks(end).map(x=>{const px=Number(X(x));return'<text class="ig-x" x="'+px+'" y="'+(base+28)+'" text-anchor="'+(px>right-24?'end':'middle')+'">'+escape(duration(x))+'</text>';}).join('')+'<path class="ig-area" d="'+area+'"/><path class="ig-line" d="'+solid+'"/>'+(dashed?'<path class="ig-line ig-gap" d="'+dashed+'"/>':'')+'<circle class="ig-dot" cx="'+X(lastX)+'" cy="'+Y(last.y)+'" r="7"/>'+(label?'<text class="ig-last" x="'+(shift==='end'?Math.min(right,at+6):at)+'" y="'+Math.max(20,Number(Y(last.y))-16)+'" text-anchor="'+shift+'">'+escape(label)+'</text>':'')+'</svg></figure>';
  }
 function readNative(w){let level=null,scope=null;try{const app=w.BOApp,p=app?.getProfile?.(),r=app?.getRun?.();level=p?.progression?.level;const slots=app?.saveSlots?.status?.(),generation=slots?.slots?.[slots.active-1]?.generation;scope=JSON.stringify([slots?.active??null,generation??null,p?.progression?.rank??null,w.BOSurveysUI?.RESET_KEY?w.localStorage.getItem(w.BOSurveysUI.RESET_KEY):null,w.BONativePlayerXP?.status?.()?.session??null]);if(!p||!Number.isInteger(level)||app.saveStatus?.()?.writable!==true)return{ok:false,level,code:'slot',reason:'Choose a writable native save slot; no data is inferred.'};
   const status=app.interestStatus?.();if(status?.pending||status?.blocked)return{ok:false,level,scope,pending:status.pending===true&&!status.blocked,reason:'A native commit is pending or blocked. Observation paused.'};
   const raw=w.localStorage.getItem('danis-table.profile.v1'),rr=w.localStorage.getItem('danis-table.run.v1');if(raw!==JSON.stringify(p)||(r?rr!==JSON.stringify(r):rr!==null&&rr!=='null'))return{ok:false,level,reason:'Native saved readback has not caught up. No earnings recorded.'};
    const q=p.compoundInterest,interval=status?.intervalMs,revision=q?.rev??0,totalXp=q?.paid??0,policyPercent=(status?.rateUnits??0)/1e12;
    if(!Number.isSafeInteger(revision)||!safe(totalXp)||!finite(policyPercent))return{ok:false,level,reason:'Native rate or ledger data is unavailable.'};
   const lines=r?.payout?.lines,payout=Array.isArray(lines)&&safe(r.payout.total)?{total:r.payout.total,interest:lines.filter(l=>l.label==='Interest').reduce((n,l)=>n+(safe(l.amount)?l.amount:NaN),0),signature:JSON.stringify([lines,r.payout.total])}:null;
   return{ok:true,level,scope,stream:q?JSON.stringify(q.origin):null,intervalMs:interval,policyPercent,revision,totalXp,seq:status?.seq??null,anchor:q?.anchor??null,status,paused:status?.paused===true,runId:r?String(r._uiId||r.seed||''):null,round:r?.round,phase:r?.phase,money:r?.money,moneyEarned:r?.stats?.moneyEarned,payout,xpBank:p.progression.xp};
  }catch(_){return{ok:false,level,reason:'Native financial data is unavailable. No save was repaired or changed.'};}}
    function baseRates(){return Array.from({length:100},(_,i)=>{const level=i+1,intervalMs=P().interval(level);return{level,intervalMs,floor:intervalMs?P().band(intervalMs).floor/1e12:null};});}
   function payoutProgress(s,level,hidden=false){const value=100*Math.max(0,Math.min(1,s?.fill??0));if(level<20)return{value:0,state:text('ci.locked','Unlocks at Player Level 20.')};if(!s||s.blocked||!s.clockValid)return{value,state:text('ci.unavailable','Not available while the clock or save is uncertain.')};if(s.pending)return{value,state:text('ci.pending','Compound Interest · confirming')};if(s.off)return{value,state:text('ci.off','Compound Interest · off in Settings')};if(hidden||s.paused||!s.active)return{value,state:text('ci.paused','Compound Interest · paused')};if(!(s.rateXp>0))return{value,state:text('ci.emptyBank','Waiting for unspent XP.')};return{value,state:text('ci.workRemaining','About {next} ms of eligible play remaining.',{next:number(s.estimatedRemainingMs)})};}
function createLifecycle(w,refresh,pause){const d=w.document;let timer=null,dead=false;function stop(){if(timer!==null)w.clearInterval(timer);timer=null;}function start(){if(dead||d.hidden||timer!==null)return;refresh();timer=w.setInterval(()=>{if(!dead&&!d.hidden)refresh();},750);}function hide(){if(dead)return;pause();stop();}function visible(){if(d.hidden)hide();else start();}function destroy(){if(dead)return;dead=true;stop();d.removeEventListener('visibilitychange',visible);w.removeEventListener('pagehide',hide);w.removeEventListener('pageshow',start);}d.addEventListener('visibilitychange',visible);w.addEventListener('pagehide',hide);w.addEventListener('pageshow',start);start();return Object.freeze({destroy,running:()=>timer!==null});}
   function afterCashout(queue,isLive,settled,refresh,gap){queue(()=>{if(!isLive())return;let result;try{result=settled();}catch(_){if(isLive())gap();return;}void Promise.resolve(result).then(()=>{if(isLive())refresh();},()=>{if(isLive())gap();});});}
  function mount(w){const d=w.document,existing=d.getElementById('interest-graphs-panel');if(existing)return existing.interestGraphsController;
   let dead=false,away=false,epoch=0,selected=null,current={ok:false},waitingSince=null,lastRender='',lastFocus=null;const live=()=>!dead&&!away&&!d.hidden,seconds=()=>w.performance.now()/1000,history=createHistory();
   const entry=d.createElement('nav');entry.className='ig-entry';entry.hidden=true;entry.innerHTML='<button type="button" id="interest-graphs-open" aria-haspopup="dialog"></button>';
   const panel=d.createElement('dialog');panel.id='interest-graphs-panel';panel.className='ig-dialog';panel.setAttribute('aria-labelledby','ig-title');
   panel.innerHTML='<header class="ig-head"><h2 id="ig-title"></h2><button type="button" id="ig-close">×</button></header><div class="ig-tabs" role="tablist"><button type="button" id="ig-xp-tab" role="tab" data-ig-tab="xp" aria-controls="ig-content"></button><button type="button" id="ig-money-tab" role="tab" data-ig-tab="money" aria-controls="ig-content"></button><button type="button" id="ig-decay-tab" role="tab" data-ig-tab="decay" aria-controls="ig-content"></button></div><p id="ig-source-status" class="ig-read-status" role="status"></p><div id="ig-content" role="tabpanel" tabindex="0"></div><details class="ig-more"><summary></summary><section class="ig-native-payout"><p id="ig-next-payment"></p><progress id="ig-payout-progress" max="100"></progress><p id="ig-native-policy"></p><p id="ig-floor-note"></p></section><div id="ig-more-body"></div></details>';
   d.body.append(panel);const $=q=>panel.querySelector(q),set=(q,v)=>{const n=typeof q==='string'?$(q):q;if(n.textContent!==v)n.textContent=v;};
   const attach=()=>{const top=d.querySelector('.topbar');if(top&&!entry.isConnected){top.classList.add('ig-has-tab');top.append(entry);}};attach();
   function labels(){set(entry.querySelector('button'),text('ig.open','Interest Graphs'));set('#ig-title',text('ig.title','Interest'));set('#ig-xp-tab',text('ig.tab.xp','XP'));set('#ig-money-tab',text('ig.tab.money','Money'));set('#ig-decay-tab',text('ig.tab.rate','Rate'));set('.ig-more>summary',text('ig.details','Details'));$('#ig-close').setAttribute('aria-label',text('ig.close','Close'));$('.ig-tabs').setAttribute('aria-label',text('ig.title','Interest'));$('#ig-payout-progress').setAttribute('aria-label',text('ig.nextPayment','Next payment'));}
   const hero=(big,small,extra='')=>'<p class="ig-big">'+escape(big)+'</p><p class="ig-sub">'+escape(small)+'</p>'+(extra?'<p class="ig-each">'+escape(extra)+'</p>':'');
   const row=(k,v)=>'<tr><th scope="row">'+escape(k)+'</th><td>'+escape(v)+'</td></tr>';
   function render(force=false){if(!live()||!panel.open)return;const h=history.view(),g=gates(current.level),status=current.status,now=h.origin===null?0:Math.max(0,h.last);if(!selected||!g[selected])selected=g.xp?'xp':'money';
    for(const b of panel.querySelectorAll('[data-ig-tab]')){const name=b.dataset.igTab;b.disabled=!g[name];b.setAttribute('aria-selected',String(name===selected));b.tabIndex=name===selected?0:-1;b.title=g[name]?'':text('ci.locked','Unlocks at Player Level 20.');}
    const slow=waitingSince!==null&&seconds()-waitingSince>5;set('#ig-source-status',current.ok&&slow?text('ig.waiting','Waiting for the game to finish saving…'):'');
    const signature=JSON.stringify([selected,current.ok,current.code,selected==='money'?[h.money,h.money.length?Math.floor(now/2):0]:selected==='decay'?[current.anchor,Math.floor((status?.at??0)/5000)]:[h.xp,Math.floor(now/2),status?.rateXp,current.intervalMs,status?.paceMs,status?.streak],w.innerWidth,locale()]);if(!force&&signature===lastRender)return;lastRender=signature;labels();
    const body=$('#ig-content'),more=$('#ig-more-body'),scroll=panel.scrollTop,style=w.getComputedStyle(body),width=(body.clientWidth||w.innerWidth-64)-parseFloat(style.paddingLeft||0)-parseFloat(style.paddingRight||0)-18;body.setAttribute('aria-labelledby','ig-'+selected+'-tab');
    if(!current.ok){body.innerHTML='<p class="ig-empty" role="status">'+escape(current.code==='slot'?text('ig.noSlot','Pick a save slot first, then open this again.'):text('ig.waiting','Waiting for the game to finish saving…'))+'</p>';more.innerHTML='';return;}
    const start=points=>[{x:0,y:0},...points];let rows='',points=[];
    if(selected==='xp'){const paceMs=status?.paceMs??current.intervalMs,each=status?.rateXp>0&&paceMs>0?text('ig.each','About +{xp} XP every {s} s',{xp:amount(status.rateXp),s:format(paceMs/1000,{maximumFractionDigits:2})}):'';points=h.xp;
     body.innerHTML=hero(text('ig.xpEarned','+{xp} XP earned from interest',{xp:amount(h.xpSum)}),text('ig.since','since you opened the game'),each)+(points.length?chart(start(points),{title:text('ig.xpEarned','+{xp} XP earned from interest',{xp:amount(h.xpSum)}),end:now,width,endLabel:'+'+amount(h.xpSum)+' XP'}):'<p class="ig-empty">'+escape(text('ig.xpEmpty','Your first payment will show up here.'))+'</p>');
     rows=row(text('ig.payments','Payments counted'),number(h.payments))+(now>=30?row(text('ig.perMinute','Payments per minute (measured)'),format(h.payments*60/now,{maximumFractionDigits:1})):'')+(status?.momentum&&w.BOLevelUI?.interestView?(v=>row(text('ci.streak','Payment streak'),status.pace>1?text('ci.streakFast','{streak} in a row · {speed}× speed',v):text('ci.streakWait','{streak} of {streakStart} · normal speed',v)))(w.BOLevelUI.interestView(status)):'')+row(text('ig.bank','Unspent XP'),format(current.xpBank,{maximumFractionDigits:1}));}
    else if(selected==='money'){points=h.money;const due=current.phase==='cashout'&&current.payout?.interest>0?text('ig.moneyDue','+${n} waiting: press Cash Out to get it',{n:dollars(current.payout.interest)}):'';
     body.innerHTML=points.length?hero(text('ig.moneyEarned','+${n} earned from interest',{n:dollars(h.moneySum)}),text('ig.since','since you opened the game'),due)+chart(start(points),{title:text('ig.moneyEarned','+${n} earned from interest',{n:dollars(h.moneySum)}),end:now,width,format:n=>'$'+axisNumber(n),endLabel:'+$'+dollars(h.moneySum)}):'<p class="ig-empty"><strong>'+escape(text('ig.moneyEmpty','No money interest yet'))+'</strong><br>'+escape(due||text('ig.moneyHow','Beat a blind with money in the bank and cash out. Your interest shows up here.'))+'</p>';}
    else{const at=status?.clockValid&&current.anchor?status.at:null,percent=text('ig.percent','{n}%',{n:format(current.policyPercent,{maximumSignificantDigits:3})}),future=at===null?[]:forecast(current.anchor,at);
     body.innerHTML=hero(text('ig.rateNow','{percent} per payment',{percent}),text('ig.rateWhat','This is the share of your unspent XP that each payment gives you.'))+(at===null?'<p class="ig-empty">'+escape(text(current.anchor?'ci.unavailable':'ci.notAnchored',current.anchor?'Not available while the clock or save is uncertain.':'Not started: waiting for eligible play.'))+'</p>':future.length<2?'<p class="ig-empty">'+escape(text('ig.rateFloor','It has reached its lowest rate, so it will not drop any more.'))+'</p>':'<h3 class="ig-next">'+escape(text('ig.rateNext','How it will drop from now'))+'</h3>'+chart(future,{title:text('ig.rateNext','How it will drop from now'),smooth:true,width,format:n=>text('ig.percent','{n}%',{n:axisNumber(n)})}));}
    if(points.length)rows+='</tbody></table><table><thead><tr><th scope="col">'+escape(text('ig.time','Time'))+'</th><th scope="col">'+escape(text('ig.total','Total'))+'</th></tr></thead><tbody>'+points.slice(-20).reverse().map(q=>row(text('ig.unit.s','{n} s',{n:format(q.x,{maximumFractionDigits:0})}),(selected==='money'?'$':'')+format(q.y,{maximumFractionDigits:2}))).join('');
    more.innerHTML=(rows?'<table><tbody>'+rows+'</tbody></table>':'')+(selected==='xp'&&P().crit(current.level).chance>0?'<p>'+escape(text('ig.lucky','Lucky payments pay more than the usual amount.'))+'</p>':'')+'<p>'+escape(text('ig.note','Counts only payments that are already saved. A dashed line means the game was away or paused.'))+'</p>';panel.scrollTop=scroll;}
   function updatePayout(){if(!panel.open)return;const s=w.BOApp?.interestStatus?.(),level=current.level,bar=payoutProgress(s,level,d.hidden),progress=$('#ig-payout-progress'),loc=s&&level>=20?w.BOLevelUI?.interestView(s):null,xpSide=selected!=='money';$('.ig-native-payout').hidden=!xpSide;if(progress.value!==bar.value)progress.value=bar.value;
    const running=s&&level>=20&&s.clockValid&&s.active&&!s.off&&!s.paused&&!s.blocked&&s.rateXp>0;if(!s?.pending)set('#ig-next-payment',running?text('ig.nextIn','Next payment in about {s} s',{s:format(s.estimatedRemainingMs/1000,{maximumFractionDigits:1})}):bar.state);
    if(selected==='xp'&&current.ok&&!s?.pending&&!running&&!$('#ig-source-status').textContent)set('#ig-source-status',bar.state);
    set('#ig-native-policy',loc?text('ig.rateLine','Rate now: {percent}% every {s} s',{percent:loc.percent,s:format((s.paceMs??s.intervalMs)/1000,{maximumFractionDigits:2})}):'');set('#ig-floor-note',loc&&s.anchored?s.floorRemainingMs>0?text('ig.floorAt','Lowest rate on {date}',{date:loc.floorAt}):text('ig.rateFloor','It has reached its lowest rate, so it will not drop any more.'):'');}
   function refresh(){if(!live())return;attach();const next=readNative(w),lost=!next.ok&&(next.code==='slot'||next.scope!==undefined&&next.scope!==current.scope);if(next.ok||!current.ok||lost){current=next;}if(next.ok)waitingSince=null;else if(waitingSince===null)waitingSince=seconds();const g=gates(current.level);entry.hidden=!g.tab;set(entry.querySelector('button'),text('ig.open','Interest Graphs'));history.observe(next,seconds());render();updatePayout();return next;}
   function close(){if(panel.open){panel.close();lastFocus?.focus?.();}}
   function choose(name){selected=name;render(true);updatePayout();panel.scrollTop=0;}
   entry.querySelector('button').addEventListener('click',()=>{if(!live()||!entry.isConnected)return;refresh();if(!gates(current.level).tab)return;if(!d.querySelector('#overlay')?.hidden)return;lastFocus=d.activeElement;panel.showModal();render(true);updatePayout();$('#ig-close').focus();});
   panel.addEventListener('keydown',e=>e.stopPropagation());$('#ig-close').addEventListener('click',close);panel.addEventListener('cancel',()=>{lastFocus?.focus?.();});panel.addEventListener('click',e=>{const tab=e.target.closest('[data-ig-tab]');if(tab&&!tab.disabled)choose(tab.dataset.igTab);});
   $('.ig-tabs').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const tabs=Array.from(panel.querySelectorAll('[data-ig-tab]')).filter(b=>!b.disabled),i=tabs.indexOf(d.activeElement),n=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;e.preventDefault();choose(tabs[n].dataset.igTab);tabs[n].focus();});
   const captureCashout=e=>{if(live()&&e.isTrusted&&e.target.closest?.('[data-action="cashout"]')){refresh();const ticket=epoch;afterCashout(f=>w.queueMicrotask(f),()=>live()&&ticket===epoch,()=>w.BONativePlayerXP?.settled?.(),refresh,()=>history.gap());}};d.addEventListener('click',captureCashout,true);
   const resize=()=>render(true);w.addEventListener('resize',resize);const leave=()=>{away=true;epoch++;};const enter=()=>{away=false;};const visibility=()=>{if(d.hidden)epoch++;};w.addEventListener('pagehide',leave);w.addEventListener('pageshow',enter);d.addEventListener('visibilitychange',visibility);const lifecycle=createLifecycle(w,refresh,()=>history.gap());
   function destroy(){if(dead)return;dead=true;w.removeEventListener('pagehide',leave);w.removeEventListener('pageshow',enter);d.removeEventListener('visibilitychange',visibility);lifecycle.destroy();w.removeEventListener('resize',resize);d.removeEventListener('click',captureCashout,true);close();entry.parentNode?.classList.remove('ig-has-tab');entry.remove();panel.remove();}
   const controller=Object.freeze({refresh,view:()=>history.view(),close,destroy});panel.interestGraphsController=controller;return controller;
  }
 return Object.freeze({gates,forecast,cleanPoints,createHistory,chart,niceTop,timeTicks,readNative,baseRates,payoutProgress,createLifecycle,afterCashout,mount});
});
;

/* ==== session-fps-r168.js ==== */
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
;
