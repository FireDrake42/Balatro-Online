/* Bounded, ephemeral text-only presentation. One accessible complete string,
 * one aria-hidden visual text node: never one DOM node per letter. No rewards. */
(function(root,factory){'use strict';const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BOEmeraldTypewriter=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){'use strict';
 const fpsBoost=()=>root.document?.documentElement?.classList.contains('fps-boost');
 const rateOf=v=>v===1.5||v===3?v:1;
 const stepFor=(length,rate)=>Math.max(8,Math.min(26,6000/Math.max(1,length)))/rate;
 function durationLabel(name,estimate){return name+(estimate.ms>0?' · about '+Math.max(.1,Math.round(estimate.ms/100)/10)+' s typing':' · instant text');}
 function create(options={}){const active=new Map(),now=options.now||(()=>root.performance?.now?.()??Date.now()),request=options.request||(fn=>root.requestAnimationFrame(fn)),cancel=options.cancel||(id=>root.cancelAnimationFrame(id));let raf=null,destroyed=false;
  function eligible(element,state){if(!element.isConnected||element.ownerDocument?.hidden||element.closest?.('[hidden],[inert],[aria-hidden="true"]'))return false;try{if(options.eligible?.()===false||state.eligible?.()===false)return false}catch(_){return false}return true}
  function schedule(){if(raf===null&&active.size&&!destroyed)raf=request(tick)}
  function tick(){raf=null;const at=now();for(const [element,s]of active){if(!element.isConnected){active.delete(element);continue}const delta=s.last===null?0:Math.max(0,Math.min(100,at-s.last));s.last=at;if(!eligible(element,s))continue;s.elapsed+=delta;const boost=fpsBoost();if(boost)s.instant=true;const count=boost?s.letters.length:Math.min(s.letters.length,Math.floor(s.elapsed/s.step));if(count!==s.count){s.count=count;s.visual.textContent=s.letters.slice(0,count).join('')}if(count===s.letters.length)active.delete(element)}schedule()}
  let states=new WeakMap();
  function paint(element,raw,key,opts={}){if(!element||destroyed)return false;const text=String(raw??'').slice(0,32768),reduced=fpsBoost()||opts.motion===false||root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true,rate=rateOf(opts.rate);let s=states.get(element);
   if(!s||s.key!==key||s.text!==text||s.rate!==rate||s.visual.parentNode&&s.visual.parentNode!==element||!element.children?.length){const doc=element.ownerDocument||options.document||root.document,visual=doc.createElement('span'),accessible=doc.createElement('span');visual.setAttribute('aria-hidden','true');visual.className='emerald-typed-visible';accessible.className='emerald-typed-accessible';accessible.textContent=text;element.replaceChildren(visual,accessible);const letters=Array.from(text);s={key,text,letters,visual,accessible,count:0,elapsed:0,last:now(),step:stepFor(letters.length,rate),rate,instant:false,eligible:opts.eligible};states.set(element,s);active.set(element,s);if(active.size>128)active.delete(active.keys().next().value)}
   if(reduced){s.visual.textContent=text;s.count=s.letters.length;s.instant=true;active.delete(element)}else if(s.count<s.letters.length){s.eligible=opts.eligible;active.set(element,s);schedule()}return true;
  }
  // Read only our complete, intact visual paint; the wrapper also contains an
  // accessible copy, so its whole textContent is deliberately not the message.
  function presented(element,key){const s=states.get(element);if(destroyed||!s||s.key!==key||s.count!==s.letters.length||!eligible(element,s)||element.childNodes.length!==2||element.firstChild!==s.visual||element.lastChild!==s.accessible||s.visual.parentNode!==element||s.accessible.parentNode!==element||s.visual.className!=='emerald-typed-visible'||s.accessible.className!=='emerald-typed-accessible'||s.visual.getAttribute('aria-hidden')!=='true'||s.visual.childNodes.length!==1||s.visual.firstChild.nodeType!==3||s.accessible.childNodes.length!==1||s.accessible.firstChild.nodeType!==3||s.visual.textContent!==s.text||s.accessible.textContent!==s.text)return null;const style=s.visual.ownerDocument?.defaultView?.getComputedStyle?.(s.visual);if(!s.visual.getClientRects().length||style&&(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'))return null;return Object.freeze({node:s.visual,text:s.text,key:s.key})}
  // Nominal active typing of this exact rendered string, not a game timer.
  function estimate(element){const s=states.get(element);if(!s||s.visual.parentNode!==element||s.accessible.parentNode!==element)return null;return Object.freeze({ms:s.instant||fpsBoost()?0:s.letters.length*s.step,rate:s.rate});}
  return Object.freeze({paint,presented,estimate,clear(){for(const s of active.values())s.last=null;active.clear();states=new WeakMap();if(raf!==null)cancel(raf);raf=null},destroy(){destroyed=true;active.clear();states=new WeakMap();if(raf!==null)cancel(raf);raf=null},size:()=>active.size});
 }
 return Object.freeze({create,durationLabel});
});
