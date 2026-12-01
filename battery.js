/* Strict reader for optional historical v1 save data. No transitions. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBattery=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const SESSION_MS=1800000,COOLDOWN_MS=600000,MAX=Number.MAX_SAFE_INTEGER,KEYS=['version','revision','charge','chargerLevel','mode','lowPower','adaptive','sessionMs','cooldownMs','notifiedMask'],own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const finite=n=>typeof n==='number'&&Number.isFinite(n),integer=n=>Number.isSafeInteger(n)&&n>=0;
 function check(ok,message){if(!ok)throw Error('Fictional battery: '+message)}
 function data(o,keys){if(!o||typeof o!=='object'||Array.isArray(o))return false;const proto=Object.getPrototypeOf(o);return (proto===Object.prototype||proto===null)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>own(o,k)&&own(Object.getOwnPropertyDescriptor(o,k)||{},'value')&&Object.getOwnPropertyDescriptor(o,k).enumerable===true);}
 function target(s){return s.adaptive?80:100}
 function validate(s){try{return data(s,KEYS)&&s.version===1&&integer(s.revision)&&finite(s.charge)&&s.charge>=0&&s.charge<=100&&Number.isSafeInteger(s.chargerLevel)&&s.chargerLevel>=1&&['normal','light','dark'].includes(s.mode)&&typeof s.lowPower==='boolean'&&typeof s.adaptive==='boolean'&&finite(s.sessionMs)&&s.sessionMs>=0&&s.sessionMs<=SESSION_MS&&finite(s.cooldownMs)&&s.cooldownMs>=0&&s.cooldownMs<=COOLDOWN_MS&&integer(s.notifiedMask)&&s.notifiedMask<=7&&!(s.sessionMs>0&&(s.cooldownMs>0||s.charge>=target(s)))}catch(_){return false}}
 function normalize(s){if(s===undefined)return null;check(validate(s),'saved shape needs attention; no default battery was loaded.');return {...s}}
 function profileState(p){check(p&&typeof p==='object'&&!Array.isArray(p),'invalid profile.');if(!own(p,'battery'))return null;const d=Object.getOwnPropertyDescriptor(p,'battery');check(d&&own(d,'value')&&d.enumerable===true&&d.value!==undefined,'invalid optional saved battery.');return normalize(d.value)}
 return Object.freeze({validate,normalize,profileState});
});
