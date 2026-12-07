/* Read-only save adapters. The archived ledger and the active stream are
 * independent. Neither one can supply a missing or divergent RUN mirror. */
(function(root){'use strict';
 const node=typeof module==='object'&&module.exports,receipt=node?require('./compound-interest-receipt-v1'):root.BOCompoundInterestReceipt;
 const old=node?null:root.BOExpInterest;
 const own=(v,k)=>v!=null&&Object.hasOwn(v,k);
 function archived(p,whole,history){
  if(!own(p,'expInterest'))return true;
  const method=whole?'validateProfile':'validateMirror';
  if(!node)return old[method](p,history);
  // The archival browser entry already captures the rank-aware proof. Its
  // frozen CommonJS entry imports the pre-rank model, so select the matching
  // pure codec explicitly by wire format, never by falling back on failure.
  if(!whole)require('./progression').costPolicy(p.progression);
  const value=p.expInterest;
  return value&&Object.getOwnPropertyDescriptor(value,'version')?.value===5
   ?require('./compound-interest-proof-rci-714f36e0d5f9462fc966ed03f3646874ae8ed04e728e77671b756dc1a5479b3a')[method](p)
   :(require('./interest-legacy').normalize(value),true);
 }
 function profile(p,history){archived(p,true,history);receipt.read(p);return true;}
 function mirror(p,history){archived(p,false,history);receipt.read(p,false);return true;}
 function pair(p,r){return receipt.mirrors(p,r);}
 const api=Object.freeze({profile,mirror,pair,archived});if(node)module.exports=api;else root.BOCompoundInterestCompat=api;
})(typeof globalThis!=='undefined'?globalThis:this);
