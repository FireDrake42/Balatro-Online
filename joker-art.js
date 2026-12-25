/* Balatro Online: original, hand-authored miniature object illustrations.
 * No game sprites, fonts, network, randomness, persistence or engine dependency.
 * API: BOJokerArt.html(id) -> trusted decorative IMG, for .joker-emblem.
 *      svg(id) -> standalone SVG; ids/catalog -> frozen coverage metadata.
 * Each IMG is an isolated SVG document: local paint-server IDs cannot collide
 * between cards, collection tiles, inspection, or multiple copies of a Joker.
 * Runtime input is only an exact allowlisted ID; no input becomes SVG or HTML.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root) root.BOJokerArt = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var ink='#17222d', pale='#f7ecd5', gold='#e9b75d';
  function path(d,f,s,w,extra){return '<path d="'+d+'" fill="'+(f||'none')+'"'+(s?' stroke="'+s+'" stroke-width="'+(w||1.8)+'" stroke-linecap="round" stroke-linejoin="round"':'')+(extra?' '+extra:'')+'/>';}
  function circle(x,y,r,f,s,w,extra){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+(f||'none')+'"'+(s?' stroke="'+s+'" stroke-width="'+(w||1.8)+'"':'')+(extra?' '+extra:'')+'/>';}
  function ellipse(x,y,rx,ry,f,s,w,extra){return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+(f||'none')+'"'+(s?' stroke="'+s+'" stroke-width="'+(w||1.8)+'"':'')+(extra?' '+extra:'')+'/>';}
  function rect(x,y,w,h,r,f,s,sw,extra){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+(f||'none')+'"'+(s?' stroke="'+s+'" stroke-width="'+(sw||1.8)+'"':'')+(extra?' '+extra:'')+'/>';}
  function line(x,y,x2,y2,s,w,extra){return path('M'+x+' '+y+'L'+x2+' '+y2,'none',s,w,extra);}
  function group(s,t,extra){return '<g'+(t?' transform="'+t+'"':'')+(extra?' '+extra:'')+'>'+s+'</g>';}
  function star(x,y,r,f){return path('M'+x+' '+(y-r)+'l'+(r*.25)+' '+(r*.72)+' '+(r*.75)+' '+(r*.28)+'-'+(r*.75)+' '+(r*.28)+'-'+(r*.25)+' '+(r*.72)+'-'+(r*.25)+'-'+(r*.72)+'-'+(r*.75)+'-'+(r*.28)+' '+(r*.75)+'-'+(r*.28)+'z',f);}
  function shine(x,y){return star(x,y,5,pale)+circle(x+8,y-6,1.2,pale);}
  function studs(points,f){return points.map(function(p){return circle(p[0],p[1],p[2]||1.5,f||gold);}).join('');}
  function pip(s,x,y,z,f){var p;
    if(s==='heart')p='M0 6C-24-8-11-23 0-11C11-23 24-8 0 6Z';
    else if(s==='diamond')p='M0-21L14-4 0 13-14-4Z';
    else if(s==='spade')p='M0-23C-5-14-22-8-16 2C-12 10-3 7-1 3L-4 14H4L1 3C5 7 14 10 17 2C23-8 5-14 0-23Z';
    else p='M-5 8C-18 14-25-6-12-10C-17-26 17-26 12-10C25-6 18 14 5 8L3 14H-3Z';
    return group(path(p,f,ink,1.5),'translate('+x+' '+y+') scale('+z+')');
  }
  function card(x,y,w,h,angle,suit,back){var s=rect(-w/2,-h/2,w,h,3,back?'url(#tint)':'url(#paper)',ink,2)+rect(-w/2+3,-h/2+3,w-6,h-6,2,'none',back?'#ffffff55':'#ad9f86',.8);
    if(back){s+=path('M-11-18L11 18M11-18L-11 18','none','#ffffff55',1.5)+ellipse(0,0,w*.27,h*.32,'none','#ffecc4',1.2)+star(0,0,6,gold);}
    else{s+=pip(suit||'spade',0,3,w/45,(suit==='heart'||suit==='diamond')?'#b34e51':'#253b45')+pip(suit||'spade',-w/2+7,-h/2+9,.23,(suit==='heart'||suit==='diamond')?'#b34e51':'#253b45')+line(w/2-10,h/2-7,w/2-5,h/2-7,'#aea18b',1);}
    return group(s,'translate('+x+' '+y+') rotate('+angle+')');
  }
  function coin(x,y,r){return circle(x,y,r,'url(#gold)',ink,1.7)+circle(x,y,r-3,'none','#fff0af',1)+path('M'+(x-2)+' '+(y-r+5)+'v'+(2*r-10)+'m-3-'+(r-3)+'h7m-7 5h7','none','#926029',1.8);}
  function ribbon(x,y,w,f){return path('M'+x+' '+y+'l-6 14 12-2 7 6 4-17M'+(x+w)+' '+y+'l6 14-12-2-7 6-4-17',f,ink,1.5)+rect(x,y-4,w,13,3,f,ink,1.5)+line(x+7,y+1,x+w-7,y+1,'#fff4bd',1);}
  function mask(kind,accent){var s=path('M37 39Q64 24 91 39L88 67Q81 91 64 96Q47 91 40 67Z','url(#paper)',ink,2.5)+path('M42 43Q54 36 64 40V88Q49 79 45 63Z','#ffffff66')+path('M65 39Q80 33 88 43L83 70Q77 82 67 87Z','#d5b78c66');
    if(kind==='sad'||kind==='sinister')s+=path('M46 53l13 6M70 59l13-6','none',ink,3);
    else s+=path('M46 58q6-9 13-2M70 56q6-7 13 1','none',ink,3);
    s+=path('M63 58l-3 14 8 1','none','#967b63',1.7);
    if(kind==='sad')s+=path('M52 83q12-15 24 0','none',accent,4)+path('M49 65q-8 9-1 12q7-1 1-12Z','url(#blue)',ink,1);
    else if(kind==='sinister')s+=path('M49 76Q64 87 80 72L72 88 59 89Z',accent,ink,1.4)+path('M55 79l4 5 4-3 4 3 5-6','none',pale,1.8);
    else s+=path('M50 75Q64 87 79 74Q66 99 50 75Z',accent,ink,1.7)+path('M55 79Q65 84 74 78','none',pale,2);
    return s;
  }
  function jester(kind,accent){return path('M34 48Q32 20 46 20L58 36Q62 13 72 17L76 36Q94 16 99 31L91 49Z','url(#tint)',ink,2.4)+path('M39 42L45 26 56 43M63 38L70 22 73 43M80 43L94 30','none',pale,1.5)+studs([[43,19,4],[72,15,4],[100,29,4]],gold)+mask(kind,accent)+path('M43 84L31 96 51 96 61 109 67 97 90 99 83 85','url(#tint)',ink,2)+circle(63,100,3,'url(#gold)',ink,1);
  }
  function faceFan(kind,amount,blue){var s='';for(var i=0;i<amount;i++){s+=card(34+i*(58/(amount-1)),52+Math.abs(i-(amount-1)/2)*2,24,35,(i-(amount-1)/2)*12,kind==='flush'?'heart':['spade','diamond','club','heart','spade'][i],false);}return s+group(mask(blue?'sinister':'happy',blue?'#406b88':'#ba5865'),'translate(21 28) scale(.67)')+ribbon(40,99,48,blue?'#496c91':'#aa515f')+studs([[48,99],[57,99],[66,99],[75,99]],'#f1ddac');}
  function skull(crowned){var s=path('M43 71Q32 62 38 44Q42 29 64 28Q87 29 91 47Q96 64 84 72L81 88 47 88Z','url(#paper)',ink,2.4)+ellipse(50,57,9,11,'#293540')+ellipse(77,57,9,11,'#293540')+path('M64 67l-6 10h12Z','#5c5c58')+rect(48,81,32,12,3,'url(#paper)',ink,1.7)+path('M55 82v9m8-9v9m9-9v9','none','#8a7b68',2)+path('M42 40q9-9 17-8','none',pale,3);return crowned?crown(43,15,43)+s:s;}
  function crown(x,y,w){return group(path('M0 7L4 28H'+(w-4)+'L'+w+' 7 '+(w*.74)+' 17 '+(w*.5)+' 0 '+(w*.26)+' 17Z','url(#gold)',ink,2)+rect(4,26,w-8,8,2,'url(#gold)',ink,1.7)+circle(w*.5,20,3,'url(#red)',ink,1)+circle(4,7,2.4,pale)+circle(w-4,7,2.4,pale),'translate('+x+' '+y+')');}
  function boot(x,y,flip){return group(path('M7 0H29L27 29Q25 34 43 38Q49 42 46 49H3V35L9 29Z','url(#leather)',ink,2.2)+path('M10 5h14M10 11h13M9 17h14M8 23h14M4 42h39','none','#d9ac7e',1.5)+rect(3,48,42,5,1,'#293035',ink,1),'translate('+x+' '+y+') '+(flip?'scale(-1 1)':''));}
  function ant(x,y,z,f){var b=circle(x,y,5*z,f,ink,1.6)+circle(x,y-7*z,3.4*z,f,ink,1.5)+circle(x,y+7*z,4.6*z,f,ink,1.5);var legs=path('M'+(x-5*z)+' '+(y-2*z)+'L'+(x-11*z)+' '+(y-8*z)+'M'+(x+5*z)+' '+(y-2*z)+'L'+(x+11*z)+' '+(y-8*z)+'M'+(x-5*z)+' '+(y+2*z)+'L'+(x-11*z)+' '+(y+8*z)+'M'+(x+5*z)+' '+(y+2*z)+'L'+(x+11*z)+' '+(y+8*z)+'M'+(x-3*z)+' '+(y-10*z)+'L'+(x-7*z)+' '+(y-16*z)+'M'+(x+3*z)+' '+(y-10*z)+'L'+(x+7*z)+' '+(y-16*z),'none',ink,1.4);return legs+b;}
  function eye(x,y,r,accent){return path('M'+(x-r)+' '+y+'Q'+x+' '+(y-r*1.3)+' '+(x+r)+' '+y+'Q'+x+' '+(y+r*1.3)+' '+(x-r)+' '+y+'Z','url(#paper)',ink,1.8)+circle(x,y,r*.54,accent,ink,1.4)+circle(x,y,r*.25,ink)+circle(x-r*.15,y-r*.2,r*.12,pale);}
  function crystal(fill,variant){var d=variant==='arrow'?'M64 20L95 83 70 75 64 105 58 75 33 83Z':variant==='round'?'M42 28L78 23 99 53 87 89 55 105 28 75 27 47Z':'M47 25L81 25 101 48 64 105 27 48Z';return path(d,fill,ink,2.5)+path(variant==='arrow'?'M64 20V105M64 20L58 75M64 20L70 75':'M47 25L43 49 64 105 83 49 81 25M27 48H101M43 49L64 25 83 49','none','#fff1d766',1.8)+path('M47 29L32 47 45 44Z','#ffffff88')+shine(88,33);}
  function bottle(kind){var s=rect(53,21,22,16,3,'url(#steel)',ink,2)+path('M53 34V47Q37 56 39 69L42 102Q64 111 87 102L89 69Q91 56 75 47V34Z',kind==='soda'?'url(#red)':'url(#blue)',ink,2.4)+path('M46 66L49 98M53 43v9','none','#ffffffaa',3)+rect(40,68,48,23,3,'url(#paper)',ink,1.4)+ellipse(64,79,15,8,kind==='soda'?'#b44854':'#5f8f95')+path('M54 79h20','none',pale,2)+path('M56 26h16m-16 6h16','none','#eee7ce',1.5);return s;}
  function planet(x,y,r,ring){return circle(x,y,r,'url(#blue)',ink,1.8)+path('M'+(x-r*.7)+' '+(y-r*.5)+'q'+r+' '+(r*.2)+' '+(r*1.5)+' '+(r*.9)+'M'+(x-r*.9)+' '+(y+r*.05)+'q'+r+' '+(r*.1)+' '+(r*1.5)+' '+(r*.6),'none','#94d3db',r*.15)+(ring?ellipse(x,y,r*1.7,r*.38,'none',gold,3,'transform="rotate(-25 '+x+' '+y+')"'):'');}
  function satellite(space){var s=space?planet(85,34,17,true)+studs([[31,26,1.5],[98,74,1],[25,88,1],[58,18,1]],pale):ellipse(66,65,47,34,'none','#d1c5a455',1.5,'transform="rotate(-25 66 65)"')+planet(85,87,15,false);
    var craft=rect(-13,-16,26,34,4,'url(#steel)',ink,2)+rect(-49,-14,30,28,1,'#355580',ink,2)+rect(19,-14,30,28,1,'#355580',ink,2)+path('M-39-13v26m10-26v26m59-26v26m10-26v26M-49-4h30m-30 9h30m38-9h30m-30 9h30','none','#a6ccdf',1)+line(-19,0,-13,0,gold,3)+line(13,0,19,0,gold,3)+path('M-8-17Q0-38 15-26Q11-13-8-17Z','url(#paper)',ink,1.6)+line(6,-25,11,-34,gold,2)+circle(12,-35,2,pale)+rect(-7,-9,14,15,2,'url(#gold)',ink,1.3)+path('M-6 12h12','none','#f5f2de',2);
    return s+group(craft,space?'translate(62 70) rotate(31) scale(.77)':'translate(57 53) rotate(-24) scale(.72)');
  }
  function banana(bunch){var s=path('M38 36Q43 84 95 70Q83 104 51 96Q20 88 27 48Z','url(#banana)',ink,2.5)+path('M35 46Q35 89 80 85','none','#fff2a2',4)+path('M37 48Q50 87 90 76','none','#a57527',1.7)+path('M28 47L26 32 36 28 42 39Z','#8b713f',ink,2)+path('M91 71l8-5 4 7-9 5Z','#795b35',ink,1.7)+studs([[47,81,1],[57,87,1.1],[66,88,1]],'#b68b3f');
    if(bunch)s=group(s,'translate(-5 0) rotate(-17 64 64)')+group(s,'translate(7 -9) rotate(8 64 64) scale(.96)')+path('M31 28Q28 19 40 19L46 33Z','#729054',ink,1.7);return s;}
  function rose(x,y,f){return group(path('M0 6Q-14 2-7-9Q-10-19 1-16Q11-21 14-11Q23-5 13 4Q12 13 0 6Z',f,ink,1.4)+path('M-6-6q12-12 17 1q-3 10-11 4q-4-7 5-8','none','#ffdec6',1.3),'translate('+x+' '+y+')');}
  function brain(){return path('M64 32Q52 18 43 30Q29 27 30 42Q17 48 26 61Q17 76 31 81Q31 98 48 95Q60 105 65 91Q74 103 85 94Q104 96 100 80Q114 68 103 57Q107 43 94 39Q93 24 80 28Q71 19 64 32Z','url(#pink)',ink,2.5)+path('M64 33V88M43 31q16 8 3 20q-14 1-12 13m-5-15q5 4 10 2m-12 22q13-10 22 4m-17 5q5-8 13-3m2-22q16-1 13 14m-10 19q11-4 10-13m21-47q-15 7-6 20q15-1 15 11m9-15q-6 7-11 5m12 20q-13-11-23 4m16 11q-4-10-13-4m-2-24q-13 2-10 17','none','#9b4e68',2)+path('M42 35q-7 2-7 8m-6 22q-3 5 1 9m55-42q5 1 6 5','none','#ffdcca',3);}

  // The semantic catalog is explicit, in the engine's native150 + extension order.
  // Related hand/suit/stats Jokers intentionally share drawing construction;
  // foods, tools, creatures, instruments, material objects and scenes do not.
  var catalog = Object.create(null);
  function add(id,subject,motif,accent,variant){catalog[id]=Object.freeze({subject:subject,motif:motif,accent:accent||'#b99d72',variant:variant||''});}
  add('joker','Painted porcelain harlequin and brass bells','jester','#dc9d73');
  add('greedy_joker','Diamond ace in a jewelled gold setting','ace-diamond','#dcac57','diamond');
  add('lusty_joker','Heart ace tied with a crimson silk ribbon','ace-heart','#d77b86','heart');
  add('wrathful_joker','Spade ace with dark forged-metal corners','ace-spade','#89a8c9','spade');
  add('gluttonous_joker','Club ace with ivory and emerald filigree','ace-club','#88baa6','club');
  [['jolly_joker','Pair','pair',2],['zany_joker','Triple','triple',3],['mad_joker','Double pair','two-pair',4],['crazy_joker','Straight','straight',5],['droll_joker','Flush','flush',5]].forEach(function(d){add(d[0],d[1]+' red harlequin with illustrated card fan','red-'+d[2],'#d18d84',String(d[3]));});
  [['sly_joker','Pair','pair',2],['wily_joker','Triple','triple',3],['clever_joker','Double pair','two-pair',4],['devious_joker','Straight','straight',5],['crafty_joker','Flush','flush',5]].forEach(function(d){add(d[0],d[1]+' blue porcelain trickster and card fan','blue-'+d[2],'#7faec8',String(d[3]));});
  add('half_joker','Torn harlequin playing card with jagged paper edge','half-card','#c98978');
  add('joker_stencil','Cut brass stencil plate and paintbrush','stencil','#b9bfa9');
  add('four_fingers','Leather four-finger glove with stitched cuff','four-fingers','#d6b181');
  add('mime','White mime mask and striped silk scarf','mime','#acb9c7');
  add('credit_card','Embossed blue bank card and metal chip','credit-card','#81a9c3');
  add('banner','Crimson tournament pennant on brass pole','banner','#d39989');
  add('mystic_summit','Snow-capped mountain beneath a celestial star','mountain','#9cb6c8');
  add('loyalty_card','Six-stamp cafe loyalty card and wax seal','loyalty','#c2aa83');
  add('eight_ball','Glossy black billiard ball in a brass cradle','eight-ball','#a69bcb');
  add('misprint','Offset cyan and magenta printing rollers','misprint','#cc9bba');
  add('raised_fist','Clenched stitched leather gauntlet','fist','#c49c79');
  add('chaos_the_clown','Mismatched carnival mask with curled hat','chaos','#b9a3d5');
  add('fibonacci','Polished nautilus shell with spiral chambers','nautilus','#d6b48c');
  add('steel_joker','Riveted steel harlequin mask','steel-mask','#a1b5bf');
  add('scary_face','Carved wooden grinning theatre mask','scary-mask','#d69c73');
  add('abstract_joker','Sculptural geometric mobile on a plinth','mobile','#b8a3c8');
  add('delayed_gratification','Sand-filled hourglass and stacked coins','hourglass','#cbbb88');
  add('hack','Steel hacksaw across a timber offcut','hacksaw','#bb9d7b');
  add('pareidolia','Weathered rock with a naturally face-like formation','rock-face','#b9b5a1');
  add('gros_michel','Single ripe speckled banana','single-banana','#d4bd70');
  add('even_steven','Balanced silver scales with paired weights','even-scales','#a0bcc5');
  add('odd_todd','Asymmetric brass scales with odd weights','odd-scales','#cda578');
  add('scholar','Mortarboard resting on an open leather-bound book','scholar','#a39ec7');
  add('business_card','Cream calling card with embossed portrait seal','business-card','#b4c0ba');
  add('supernova','Exploding stellar sphere and copper ejecta','supernova','#dc9e79');
  add('ride_the_bus','Vintage yellow bus with glazed windows','bus','#ceb46f');
  add('space_joker','Orbital probe with blue solar panels and a planet','space-probe','#96a9cd');
  add('egg','Speckled egg in a woven nest','egg','#c8be9a');
  add('burglar','Black domino mask, striped cap and coin pouch','burglar','#a8b2b5');
  add('blackboard','Wood-framed slate and geometric chalk diagram','blackboard','#91b3a4');
  add('runner','Detailed red running shoe with tied laces','running-shoe','#d49a85');
  add('ice_cream','Pistachio and strawberry scoops in a waffle cone','ice-cream','#c5b2b1');
  add('dna','Blue and copper double-helix molecular model','dna','#8db7c6');
  add('splash','Cresting water splash with luminous droplets','water-splash','#87bcd1');
  add('blue_joker','Cobalt porcelain mask above a deck of cards','blue-deck','#91b7d3');
  add('sixth_sense','Amethyst third-eye pendant on a chain','third-eye','#baa1d1');
  add('constellation','Connected brass star chart and small planets','constellation','#a2abd5');
  add('hiker','Canvas hiking backpack with rope and bedroll','backpack','#abc098');
  add('faceless_joker','Featureless ivory mask and velvet hood','faceless-mask','#a8aebf');
  add('green_joker','Emerald harlequin and single climbing vine','green-mask','#90baa0');
  add('superposition','Paired translucent glass orbitals around an ace','orbitals','#a8a2d0');
  add('to_do_list','Wooden clipboard with checked geometric tasks','clipboard','#b9b197');
  add('cavendish','Three shaded curved bananas with a green stem','banana-bunch','#c9b671');
  add('card_sharp','Fanned cards with a polished steel blade','card-blade','#b2c0c4');
  add('red_card','Red referee card in a stitched leather pocket','red-card','#d58b82');
  add('madness','Cracked porcelain spiral-eye theatre mask','madness-mask','#b5a2cb');
  add('square_joker','Carved blue cube with harlequin inlay','cube','#99b9c5');
  add('seance','Crystal orb with candles and spectral vapour','seance','#b3a3c9');
  add('riff_raff','Two mismatched miniature carnival masks','mask-duet','#c4ab8c');
  add('vampire','Velvet vampire collar, pale mask and tiny fangs','vampire','#c18c9d');
  add('shortcut','Winding mountain trail crossed by a rope bridge','shortcut','#a7bc9b');
  add('hologram','Faceted cyan bust above a copper projector','hologram','#92c7ca');
  add('vagabond','Patched travelling hat and knotted bindle','vagabond','#c0aa8a');
  add('baron','Jewelled crown resting on royal velvet','baron','#c3a180');
  add('cloud_nine','Sculpted cloud carrying nine golden droplets','cloud-nine','#a9c6d0');
  add('rocket','Riveted red and ivory rocket with copper exhaust','rocket','#cc9a83');
  add('midas_mask','Beaten gold face mask with turquoise inlay','midas-mask','#c9af6d');
  add('luchador','Blue wrestling mask with silver embroidered trim','luchador','#92abc8');
  add('photograph','Instant photograph of mountains in a silver clip','photograph','#b4bba9');
  add('gift_card','Wrapped emerald parcel with a golden silk bow','gift','#9cbaa7');
  add('turtle_bean','Polished black turtle bean with ivory seam','bean','#afbaa6');
  add('erosion','Layered sandstone arch over a dry river bed','erosion','#c6a17a');
  add('reserved_parking','Vintage blue car beside a reserved metal sign','parking','#9db2c6');
  add('mail_in_rebate','Sealed ivory envelope and copper coins','envelope','#b8b9a1');
  add('to_the_moon','Cratered silver crescent with distant stars','crescent-moon','#aab8d0');
  add('hallucination','Prismatic mushroom with dotted red cap','mushroom','#bd9dc3');
  add('fortune_teller','Glass crystal ball on an ornate brass stand','crystal-ball','#b5a6d1');
  add('juggler','Five polished juggling balls over white gloves','juggling','#bba8c1');
  add('drunkard','Amber-filled tankard with foamy ivory head','tankard','#c9ad81');
  add('stone_joker','Carved slate harlequin with hairline fractures','stone-mask','#aab6b6');
  add('golden_joker','Golden harlequin coin on a small pile of money','golden-mask','#d3b375');
  add('lucky_cat','Ivory beckoning cat with a red collar and gold coin','lucky-cat','#c6b997');
  add('baseball_card','Vintage baseball card with stitched baseball','baseball','#bdc1aa');
  add('bull','Powerful bronze bull with polished ivory horns','bull','#b5a288');
  add('diet_cola','Crimson aluminium cola can with silver pull tab','cola-can','#cb8e8a');
  add('trading_card','Two illustrated trading cards in foil sleeves','trading-cards','#a4b1c6');
  add('flash_card','Cream study cards beneath a brass lightning bolt','flash-cards','#c6b083');
  add('popcorn','Striped paper carton brimming with popcorn','popcorn','#c7b090');
  add('spare_trousers','Folded blue denim trousers with belt and seams','trousers','#9aabc0');
  add('ramen','Ceramic ramen bowl, egg, noodles and chopsticks','ramen','#ccaa8e');
  add('walkie_talkie','Olive field radio with antenna and speaker grille','radio','#a3b49c');
  add('seltzer','Blue glass siphon bottle with a chrome nozzle','siphon','#99becd');
  add('castle','Stone castle with red pennants and arched doorway','castle','#b9b2a4');
  add('smiley_face','Glossy gold smile badge with enamel eyes','smile-badge','#d0b47d');
  add('campfire','Layered amber flames over crossed birch logs','campfire','#d4a073');
  add('golden_ticket','Perforated gold admission ticket and star seal','gold-ticket','#c9ad6d');
  add('mr_bones','Ivory skull and crossed small bones','skull-bones','#b6b9b1');
  add('acrobat','Aerial acrobat balanced within a brass hoop','acrobat','#bf9fae');
  add('sock_and_buskin','Comedy and tragedy masks with silken ties','theatre-masks','#c0b2a3');
  add('swashbuckler','Pirate tricorne, sabre and ivory feather','pirate','#b9a484');
  add('troubadour','Polished pear-shaped lute with strings and rose','lute','#c6a680');
  add('certificate','Rolled parchment with red wax seal and ribbon','certificate','#c4b891');
  add('smeared_joker','Oil-paint palette with four blended suit colours','paint-palette','#bb9ba8');
  add('throwback','Vintage cassette with visible copper tape reels','cassette','#bda98d');
  add('hanging_chad','Punched ballot card with a hanging paper tab','punched-card','#b7b7a1');
  add('rough_gem','Uncut honey-coloured faceted diamond crystal','rough-gem','#cdab72');
  add('bloodstone','Polished dark red gemstone with gold facets','bloodstone','#b9818c');
  add('arrowhead','Knapped flint arrowhead with pale chipped edges','arrowhead','#a8b4bc');
  add('onyx_agate','Banded onyx geode with dark concentric layers','onyx-geode','#a7b3ab');
  add('glass_joker','Transparent faceted glass theatre mask','glass-mask','#a6c4c7');
  add('showman','Black silk top hat and gilded theatre cane','top-hat','#bda88c');
  add('flower_pot','Terracotta pot with four distinct suit-coloured flowers','flower-pot','#b9b393');
  add('wee_joker','Tiny porcelain harlequin emerging from a thimble','wee-jester','#b5aac8');
  add('merry_andy','Patchwork carnival cap with three bright bells','patchwork-hat','#c2a48f');
  add('oops_all_sixes','Ivory dice showing six recessed pips each','six-dice','#b7b9a9');
  add('seeing_double','Antique brass spectacles with paired card reflections','spectacles','#b0b6c0');
  add('hit_the_road','Suitcase with travel stickers on a winding road','suitcase','#bda88b');
  add('the_duo','Two engraved signet rings linked on velvet','duo-rings','#d0b181');
  add('the_trio','Three ornate ceremonial chalices in formation','trio-cups','#bca88d');
  add('the_family','Four carved chess pieces grouped as a family','family-chess','#bdb39e');
  add('the_order','Five ordered ivory dominoes on a brass rail','ordered-dominoes','#a9b5c2');
  add('the_tribe','Five feathered arrows bound with a leather cord','tribe-arrows','#b8b397');
  add('stuntman','Red motorcycle helmet with visor and goggles','helmet','#cb9b8a');
  add('satellite','Communications satellite crossing a planetary orbit','orbital-satellite','#a4b4c9');
  add('shoot_the_moon','Silver moon pierced by a golden fletched arrow','moon-arrow','#b3abc9');
  add('drivers_license','Cream drivers licence with portrait and wheel emblem','drivers-license','#b6c0b6');
  add('cartomancer','Tarot fan above a gloved hand and crystal','tarot-fan','#b7a2c7');
  add('astronomer','Brass telescope with tripod and distant ringed planet','telescope','#b6ae9b');
  add('burnt_joker','Scorched playing card with curled ember edges','burnt-card','#bc9680');
  add('bootstraps','Pair of buckled brown boots with lifted straps','boots','#bba17f');
  add('canio','Original tearful porcelain actor with red velvet ruff','canio-mask','#ca9c9e');
  add('triboulet','Original royal fool with twin gold horned cap','triboulet-mask','#c4af83');
  add('yorick','Antique crowned skull resting on a closed book','yorick-skull','#b4af9e');
  add('chicot','Original long-nosed carnival mask with blue plume','chicot-mask','#a5b9c9');
  add('perkeo','Tiny original court alchemist beside an ornate flask','perkeo-alchemist','#a8bba4');
  add('ceremonial_dagger','Damascened steel dagger with ruby hilt','dagger','#be9da8');
  add('marble_joker','Veined marble bust on a fluted stone pedestal','marble-bust','#b8c1b5');
  add('dusk','Low copper sun over layered purple mountain ridges','dusk-landscape','#bc9fbd');
  add('ancient_joker','Ornate terracotta amphora with gold Greek-key trim','ancient-vase','#caa17e');
  add('obelisk','Engraved black stone obelisk on a stepped plinth','obelisk','#b2b1bb');
  add('the_idol','Carved jade idol with turquoise eyes and gold inlay','jade-idol','#91b6a5');
  add('matador','Folded crimson cape and gold-tipped ceremonial rapier','matador-cape','#c98a8c');
  add('invisible_joker','Transparent glass silhouette under a folded silk hat','invisible-mask','#a5bbc2');
  add('blueprint','Cyan technical drawing with compass and measured card','blueprint','#8eb6d1');
  add('brainstorm','Detailed pink brain with brass lightning conductor','brainstorm','#cba0b3');
  add('big_spender','Leather coin purse overflowing beside a bank card','coin-purse','#c1a47f');
  add('krillistic','Original scarlet krill with segmented translucent shell','krill','#d69e94');
  add('double_green_joker','Twin emerald porcelain masks with intertwined vines','double-green-mask','#91be9e');
  add('triplet_rhythm','Three miniature drums with wood sticks and brass rims','three-drums','#c5a389');
  add('critical_joker','Faceted ruby target pierced by a bright golden bolt','critical-target','#c78a8d');
  add('royal_joker','Jewelled royal crown above a five-card flush','royal-flush','#c4a470');
  add('dragon','Original emerald dragon with horned head and copper wings','dragon','#a0b68d');
  add('venipede_joker','Original red segmented centipede with green eyes','venipede','#c69c91');
  add('mantis','Original jade praying mantis with folded serrated forelegs','mantis','#9bb996');
  add('mothim','Original fluffy orange moth with broad patterned cream wings','moth','#d1af85');
  add('stag_beetle','Original stag beetle with antler mandibles and ribbed elytra','bug-species','#8fae87','stag_beetle');
  add('dragonfly','Original dragonfly with four glass wings and banded abdomen','bug-species','#8fb8c6','dragonfly');
  add('caterpillar','Original striped caterpillar feeding on a veined leaf','bug-species','#9cb98c','caterpillar');
  add('firefly','Original firefly with a glowing lantern and a gold coin','bug-species','#d8b573','firefly');
  add('queen_ant','Original crowned queen ant before a fan of playing cards','bug-species','#c1898b','queen_ant');
  add('hive_weaver','Original honeycomb hive with a working bee for the bug set','bug-species','#d6b86a','hive_weaver');
  add('hercules_beetle','Original horned Hercules beetle for the bug set','bug-species','#8fae87','hercules_beetle');
  add('locust','Original locust over a field for the bug set','bug-species','#b7a86a','locust');
  add('chitin_grub','Original Chitin Grub illustration for the bug set','bug-species','#9cb98c','chitin_grub');
  add('chitin_weevil','Original Chitin Weevil illustration for the bug set','bug-species','#a8b884','chitin_weevil');
  add('chitin_beetle','Original Chitin Beetle illustration for the bug set','bug-species','#b4b87c','chitin_beetle');
  add('chitin_mantis','Original Chitin Mantis illustration for the bug set','bug-species','#c0b874','chitin_mantis');
  add('chitin_colossus','Original Chitin Colossus illustration for the bug set','bug-species','#d6c07a','chitin_colossus');
  add('chitin_aphid','Original Chitin Aphid illustration for the bug set','bug-species','#c9b08f','chitin_aphid');
  add('chitin_stink','Original Chitin Stink Bug illustration for the bug set','bug-species','#c6a887','chitin_stink');
  add('chitin_hornet','Original Chitin Hornet illustration for the bug set','bug-species','#c3a07f','chitin_hornet');
  add('swarmlord','Original Swarmlord illustration for the bug set','bug-species','#bf9877','swarmlord');
  add('swarm_ant','Original Swarm Ant illustration for the bug set','bug-species','#c1898b','swarm_ant');
  add('swarm_wasp','Original Swarm Wasp illustration for the bug set','bug-species','#c69491','swarm_wasp');
  add('swarm_hornet','Original Swarm Hornet illustration for the bug set','bug-species','#cb9f97','swarm_hornet');
  add('swarm_cicada','Original Swarm Cicada illustration for the bug set','bug-species','#d0aa9d','swarm_cicada');
  add('locust_king','Original Locust King illustration for the bug set','bug-species','#d5b5a3','locust_king');
  add('colony_ant','Original Colony Ant illustration for the bug set','bug-species','#a9b0c9','colony_ant');
  add('colony_termite','Original Colony Termite illustration for the bug set','bug-species','#b2b6cd','colony_termite');
  add('colony_moth','Original Colony Moth illustration for the bug set','bug-species','#bbbcd1','colony_moth');
  add('hive_mind','Original Hive Mind illustration for the bug set','bug-species','#c4c2d5','hive_mind');
  add('grub','Original Grub illustration for the bug set','bug-species','#b7c98f','grub');
  add('maggot','Original Maggot illustration for the bug set','bug-species','#bfc98b','maggot');
  add('nymph','Original Nymph illustration for the bug set','bug-species','#c7c987','nymph');
  add('pupa','Original Pupa illustration for the bug set','bug-species','#cfc983','pupa');
  add('imago','Original Imago illustration for the bug set','bug-species','#d7c97f','imago');
  add('wiggler_angry','Original Wiggler illustration for the bug set','bug-species','#c9b96f','wiggler_angry');
  add('coin_grub','Original Coin Grub illustration for the bug set','bug-species','#d8b573','coin_grub');
  add('coin_weevil','Original Coin Weevil illustration for the bug set','bug-species','#d6b16b','coin_weevil');
  add('coin_scarab','Original Coin Scarab illustration for the bug set','bug-species','#d4ad63','coin_scarab');
  add('midas_beetle','Original Midas Beetle illustration for the bug set','bug-species','#d2a95b','midas_beetle');
  add('six_pip','Original Six Pip Beetle illustration for the bug set','bug-species','#8fb8c6','six_pip');
  add('eight_pip','Original Eight Pip Beetle illustration for the bug set','bug-species','#93b3c8','eight_pip');
  add('nine_pip','Original Nine Pip Beetle illustration for the bug set','bug-species','#97aeca','nine_pip');
  add('ten_pip','Original Ten Pip Beetle illustration for the bug set','bug-species','#9ba9cc','ten_pip');
  add('ace_pip','Original Ace Pip Beetle illustration for the bug set','bug-species','#9fa4ce','ace_pip');
  add('four_bug','Original Four Bug illustration for the bug set','bug-species','#c2a4b8','four_bug');
  add('straight_flush_bug','Original Straight Flush Bug illustration for the bug set','bug-species','#c5a2b4','straight_flush_bug');
  add('five_bug','Original Five Bug illustration for the bug set','bug-species','#c8a0b0','five_bug');
  add('flush_house_bug','Original Flush House Bug illustration for the bug set','bug-species','#cb9eac','flush_house_bug');
  add('six_bug','Original Six Bug illustration for the bug set','bug-species','#ce9ca8','six_bug');
  add('chitin_weaver','Original Chitin Weaver illustration for the bug set','bug-species','#a4c0a0','chitin_weaver');
  add('chitin_moth','Original Chitin Moth illustration for the bug set','bug-species','#a8c29c','chitin_moth');
  add('chitin_ant','Original Chitin Ant illustration for the bug set','bug-species','#acc498','chitin_ant');
  add('chitin_wasp','Original Chitin Wasp illustration for the bug set','bug-species','#b0c694','chitin_wasp');
  add('chitin_queen','Original Chitin Queen illustration for the bug set','bug-species','#b4c890','chitin_queen');
  add('brood_comb','Original brood comb with two grubs crawling out of the cells','bug-species','#c8b06a','brood_comb');
  add('six_borer','Original boring beetle with a spade pip carved into its shell','bug-species','#a9a98d','six_borer');
  add('hexa_moth','Original pale moth over a row of six honeycomb cells','bug-species','#bcc7a0','hexa_moth');
  add('six_swarm','Original ringed ant leading three smaller ants in a row','bug-species','#a5bd93','six_swarm');
  add('hive_nursery','Original honeycomb above three pale eggs in a nursery','bug-species','#cdb87e','hive_nursery');
  add('amber_weevil','Original amber weevil with striped shell beside a coin','bug-species','#d8a95c','amber_weevil');
  add('honey_pot','Original honey pot hive with a grub and a gold drop','bug-species','#d9b96a','honey_pot');
  add('silk_spinner','Original silk spider spinning a web thread above its head','bug-species','#a8b8c4','silk_spinner');
  add('mantis_shrimp','Original mantis shrimp with club claws and a gold coin','bug-species','#c48e86','mantis_shrimp');
  add('dung_beetle','Original dung beetle rolling a dark ball over soil','bug-species','#a89274','dung_beetle');
  add('earwig','Original earwig with curved pincers and two small grubs','bug-species','#b7a2b6','earwig');
  // v19-27·b: twelve more Bug Jokers and twelve new shop Jokers.
  add('ember_cricket','Original ember cricket with glowing wings and warm sparks','bug-species','#d9875f','ember_cricket');
  add('copper_moth','Original copper moth with coin-spotted wings','bug-species','#c9956e','copper_moth');
  add('granite_hopper','Original granite hopper perched on broken stone','bug-species','#a9a58e','granite_hopper');
  add('glass_mantis','Original glass mantis framed by two bright shards','bug-species','#9fc9cc','glass_mantis');
  add('velvet_ant','Original velvet ant with a crown and soft crimson coat','bug-species','#c28292','velvet_ant');
  add('saffron_spider','Original saffron spider beside two golden hearts','bug-species','#d5a24f','saffron_spider');
  add('cinder_beetle','Original cinder beetle over a line of glowing embers','bug-species','#cf7b5f','cinder_beetle');
  add('mire_snail','Original mire snail with a spiral shell and raised eyes','bug-species','#a8987b','mire_snail');
  add('amber_aphid','Original amber aphid beside a large golden drop','bug-species','#d6a85e','amber_aphid');
  add('iron_termite','Original iron termite standing on a steel anvil','bug-species','#9daeb4','iron_termite');
  add('tide_tick','Original tide tick above a curling blue wave','bug-species','#7faec2','tide_tick');
  add('frost_hornet','Original frost hornet ringed by ice crystals','bug-species','#9bbbd0','frost_hornet');
  // v19-90 Brood Pack: eight separate, hand-authored bug portraits.
  add('brood_queen','Original crowned brood queen with a guarded swarm','bug-species','#c28f9f','brood_queen');
  add('silk_six','Original silk-wrapped beetle marked with a spade six','bug-species','#9fb9c9','silk_six');
  add('golden_termites','Original golden termites guarding a pair of coins','bug-species','#d2ad62','golden_termites');
  add('honeycomb_weaver','Original honeycomb weaver beneath a golden hive','bug-species','#c5b46e','honeycomb_weaver');
  add('midnight_beetle','Original midnight beetle beneath a crescent moon','bug-species','#8e9fbd','midnight_beetle');
  add('amber_termites','Original amber termite beside a glowing drop','bug-species','#d2a05d','amber_termites');
  add('six_legion','Original legion of six ants in two rows','bug-species','#9fb18d','six_legion');
  add('royal_termite','Original crowned royal termite on a royal dais','bug-species','#b5a0c2','royal_termite');
  add('snow_bee','Original snow bee with pale wings and six-flake winter marks','bug-species','#b9d9e4','snow_bee');
  add('gift_beetle','Original gift beetle with a red ribbon and a gold coin','bug-species','#c77d78','gift_beetle');
  add('copper_kettle','Copper kettle with a curved spout and rising steam','copper-kettle','#c9916a');
  add('velvet_rope','Coiled velvet rope with two gold tassels','velvet-rope','#b06d82');
  add('prism_slipper','Glass slipper splitting a beam into rainbow shards','prism-slipper','#9fb9d4');
  add('dusk_mask','Twilight mask with a crescent moon and small stars','dusk-mask','#b48aa6');
  add('chalk_line','White chalk stick drawing a bright line across a slate','chalk-line','#b9b6a7');
  add('compound_interest','A gold coin stack with a rising arrow and a small percent sign','compound','#d8b45e','compound');
  add('fused_gilded_jester','Two golden jester bells joined in a glowing ring','fused','#d9b05e','gilded');
  add('fused_carnival_king','Crowned carnival mask over crossed confetti wands','fused','#d38a9e','carnival');
  add('fused_chip_arch','Twin stacked chip towers forming a bright arch','fused','#8fb8c8','chips');
  add('fused_zen_peak','Layered calm mountain peak with a gold medallion','fused','#a6b7bd','zen');
  add('fused_parity_engine','Twin interlocking gears marked even and odd','fused','#b7a58a','parity');
  add('fused_golden_grin','Golden smiling mask surrounded by small coins','fused','#d8b45e','grin');
  add('fused_tide_banner','Blue wave curling around a golden banner pole','fused','#82afc4','tide');
  add('fused_iron_mask','Iron faceplate with riveted cheek guards','fused','#9aa9b2','iron');
  add('fused_dark_ledger','Open dark ledger with a sharp golden quill','fused','#8e83a6','ledger');
  add('fused_blood_gold','Crimson goblet overflowing with gold coins','fused','#c78d86','blood');
  add('brass_tack','Polished brass thumbtack pinning a tiny card','brass-tack','#c6a85c');
  add('red_ribbon','Scarlet ribbon bow with a round gold medal','red-ribbon','#c86f73');
  add('mirror_shard','Jagged mirror shard with a bright reflected sparkle','mirror-shard','#9bbfc9');
  add('twin_compass','Two brass compasses set at an angle with a shared needle','twin-compass','#c2a36e');
  add('house_bell','Small ivory house with a brass bell under its roof','house-bell','#d0a26d');
  add('silk_needle','Silver needle trailing a loop of violet silk','silk-needle','#c3a9c9');
  add('jack_dice','Pair of ivory dice beside a tiny Jack card','jack-dice','#b7a5c9');
  add('big_credit_card','Premium gold bank card with embossed metal chip','gold-credit-card','#ceb17b');
  add('exp_joker','Growing luminous crystal sprout in a brass experience vessel','experience','#a4bda0');
  var beforeDelivered=Object.keys(catalog).length;
  add('the_army','Olive steel helmet and brass identification tags','field-helmet','#9db08d');
  add('hi_card','Ivory ace standing high on a brass easel','high-ace','#c2aa79');
  add('cons_mult_joker','Laboratory balance with vials and an enamel multiplier weight','lab-balance','#9eaebe');
  add('boss_disabling_joker','Cracked red crown bound with a heavy padlock','bound-crown','#b994a9');
  add('gift','Violet parcel with a scarlet ribbon and bow','wrapped-parcel','#cba0b0');
  add('bat_joker','Wide-winged violet bat with chestnut ears','nocturnal-bat','#aba3c0');
  add('bullseye','Painted archery target on a stand with a center hit','archery-stand','#c49b87');
  add('destroyer','Cranked card shredder spilling broken suits','card-shredder','#a0afb4');
  add('bank_interest','Riveted bank safe and ascending stacks of coins','interest-safe','#9eb9a3');
  add('hot_dog','Toasted hot dog bun with a zigzag of mustard','mustard-roll','#d1ab83');
  add('eternal_campfire','Amber and teal flame over crossed campfire logs','undying-embers','#c7a582');
  add('high_quality_water','Silver-rimmed water glass and a clear falling droplet','water-tumbler','#a0c5d2');
  add('rolling_dice','Five staggered three-dimensional dice with carved pips','five-tumbling-cubes','#a4b3ce');
  add('deadly_roulette','Painted roulette wheel behind a toy revolver silhouette','roulette-relief','#b89596');
  add('octo_joker','Rose-colored octopus with eight curled arms','rose-octopus','#c988a0');
  add('lucky_joker','Four-leaf clover on a curling stem','four-leaf','#98bb90');
  add('cinema_night','Open slate clapperboard with cream stripes','open-clapper','#93a9bd');
  add('koopa_troopa_joker','Green turtle shell with ivory rim and divided scutes','green-carapace','#a2bd92');
  add('potion_seller_joker','Stoppered violet potion flask with a tied paper tag','potion-price-tag','#b6a2c6');
  add('binary_joker','Brass-framed mechanical binary register and cable','bit-register','#9abb9e');
  add('fairy_joker','Petal-winged fairy with a golden star wand','petal-sprite','#b7abcf');
  add('super_critical_joker','Cracked brass impact emblem with scarlet shock fragments','double-impact','#d2a282');
  add('cookie_clicker','Bitten chocolate-chip cookie and a cream pointer','bitten-cookie','#d5aa80');
  add('beetle_joker','Iridescent jewel beetle with armored wing cases','jewel-beetle','#92bdb2');
  add('seanced_joker','Brass spirit board with violet wisps and planchette','spirit-board','#b3a5bb');
  add('random_stuff','Open satchel with a ringed miniature planet and oddments','curio-satchel','#b9ac8c');
  add('adder','Coiled adder with a copper zigzag along its back','coiled-adder','#a8b789');
   add('pickaxe_joker','Weathered ash-handled pick above scattered raw gold','gold-prospector','#bfa67d');
   add('eelecktrik_joker','Coiled blue eel with luminous yellow current spots','current-eel','#9bb9a4');
   add('business_account','Teal savings passbook with gold deposit stacks','deposit-passbook','#97b1a2');
   add('the_ocean','Breaking teal wave through an ivory reef arch','reef-surge','#83b6bf');
   add('currency_joker','Brass harlequin with three different tokens on its cap','mint-harlequin','#c3ab8b');
  add('emerald_joker','Three emerald cuts set in a brass mount, with a bright fracture','stepped-emerald','#87bda6');
  add('business_documents','Folded ivory documents with a teal quill and red wax seal','ribbon-documents','#c4ab93');
  add('dialga','Armored cobalt time dragon and diamond escapement','chrono-dragon','#7aaed3');
  add('para_biddybud','Six foil threes fanned by a red-spotted beetle','foil-brood','#d7a4aa');
  add('sdrawkcab_rekoj','Inverted ivory jester and returning arrows','reverse-jester','#bba5d0');
  add('frenzy_joker','Gold lightning across a saturated amp dial','scarlet-voltage','#d8a67c');
  add('music_joker','Lilac cartridge with a square-wave label','chip-cartridge','#9fadd6');
  add('ad_watcher','Miniature teal CRT with a blinking pixel eye','broadcast-crt','#77b6b0');
  // v19-27·a: Yanma and six new shop Jokers, each with its own illustration.
  add('yanma','Original dragonfly with wide red compound eyes and a swift wing','yanma','#b9c98f');
  add('pocket_mirror','Gold hand mirror reflecting a single card pip','pocket-mirror','#c7b08c');
  add('odd_apple','Red apple with a golden seven carved into its skin','odd-apple','#c96b62');
  add('sticky_tape','Roll of golden tape with a peeled strip across the corner','sticky-tape','#d0b26e');
  add('lucky_clover','Four-leaf clover with a gold star at its heart','lucky-clover','#8fb37a');
  add('brass_bell','Polished brass bell with a steel clapper and gold shine','brass-bell','#d9ae5e');
  add('glass_wing','Translucent glass wing with bright veins and a blue base','glass-wing','#9fc9cc');

  // Mario Jokers: original hand-authored subjects for the Mario Kart World and
  // Mario Saga sets. Added after the delivered boundary so their previews only
  // pay for the palette entries they use.
  add('mario_kart_world','Gold coin rolling on a kart wheel with speed lines','mkw-coin-kart','#e9b75d');
  add('mkw_rubber_band','Stretched rubber band under a gold comeback arrow','mkw-rubber-band','#d8a05c');
  add('goomba','Brown chestnut cap with angry eyes and two small feet','goomba','#c69a72');
  add('wiggler','Green segmented caterpillar with a red nose and flower antennae','wiggler','#9dc37f');
  add('dry_bones','Pale skull-turtle with a cracked shell','dry-bones','#cfd3cb');
  add('penguin','Round black-and-white bird with an orange beak','penguin','#9fb6c9');
  add('nabbit','Purple rabbit with a bandana and a full sack','nabbit','#b79ac9');
  add('piranha_plant','Red spotted head on a green stem with leaves','piranha-plant','#c98a86');
  add('sidestepper','Red crab with two raised claws','sidestepper','#c98978');
  add('cheep_cheep','Round red fish with a white belly and fins','cheep-cheep','#d18d84');
  add('stingby','Left-facing bee: antennae, orange thorax, striped oval abdomen, two raised wings and a pointed stinger','stingby','#d8b878');
  add('pokey','Three stacked green cactus segments with spines','pokey','#9bb996');
  add('snowman','White snow figure with a scarf and twig arms','snowman','#b8c6cd');
  add('coin_coffer','Fat coin purse with eyes and coins spilling out','coin-coffer','#c9a978');
  add('fish_bone','Fish skeleton with a full spine and tail','fish-bone','#c3c8c2');
  add('dolphin','Grey-blue dolphin leaping over a wave, pale belly, bright eye','dolphin','#8fb0c4');
  add('cataquack','Duck-like creature with a sprouting plant tail','cataquack','#d3b07f');
  add('swoop','Purple bat: two pointed ears, wide scalloped wings with dark veins, little feet','swoop','#b49ac6');
  add('rune_ember','Glowing ember rune carved in warm amber stone','rune','#e58b5c','rune_ember');
  add('rune_tide','Flowing tide rune with three curling waves','rune','#68b7c9','rune_tide');
  add('rune_ward','Shield-like ward rune with a bright central seal','rune','#d8b46a','rune_ward');
  add('rune_echo','Spiral echo rune with concentric ringing arcs','rune','#b28bd6','rune_echo');
  add('rune_prism','Faceted prism rune splitting light into rays','rune','#7fc6a4','rune_prism');
  add('rune_forge','Anvil-and-flame forge rune with hammer sparks','rune','#d97b62','rune_forge');
  Object.freeze(catalog);
  var ids=Object.freeze(Object.keys(catalog)),delivered=new Set(ids.slice(beforeDelivered));
  // ---- Per-species bug portraits -------------------------------------------
  // Every bug Joker gets its own silhouette: a body primitive with its own
  // wings, antennae, legs, marks and extras. Recipes are data keyed by id, so
  // no entry can silently fall back to another species' drawing, and the QA
  // suite hashes every rendered document to prove the set is unique.
  function bLegs(cx,cy,reach,drop,w){var s='',i;
    for(i=0;i<3;i++){var y=cy-8+i*8,out=reach-i*2;
      s+=path('M'+(cx-9)+' '+y+'L'+(cx-out)+' '+(y-8)+'L'+(cx-out-4)+' '+(y-8+drop),'none',ink,w||2.3);
      s+=path('M'+(cx+9)+' '+y+'L'+(cx+out)+' '+(y-8)+'L'+(cx+out+4)+' '+(y-8+drop),'none',ink,w||2.3);}
    return s;}
  function bAntenna(kind,x,y,a){
    if(kind==='club')return path('M'+(x-6)+' '+y+'Q'+(x-16)+' '+(y-14)+' '+(x-18)+' '+(y-24),'none',ink,2.2)+circle(x-19,y-27,3.2,'url(#gold)',ink,1.3)+path('M'+(x+6)+' '+y+'Q'+(x+16)+' '+(y-14)+' '+(x+18)+' '+(y-24),'none',ink,2.2)+circle(x+19,y-27,3.2,'url(#gold)',ink,1.3);
    if(kind==='elbow')return path('M'+(x-5)+' '+y+'L'+(x-13)+' '+(y-10)+'L'+(x-9)+' '+(y-21),'none',ink,2.2)+circle(x-8,y-24,2.6,a,ink,1.2)+path('M'+(x+5)+' '+y+'L'+(x+13)+' '+(y-10)+'L'+(x+9)+' '+(y-21),'none',ink,2.2)+circle(x+8,y-24,2.6,a,ink,1.2);
    if(kind==='feather')return path('M'+(x-4)+' '+y+'Q'+(x-16)+' '+(y-12)+' '+(x-22)+' '+(y-18),'none',ink,2)+path('M'+(x-10)+' '+(y-9)+'l-6-5m4 10-7-3m11 9-6 1','none',ink,1.5)+path('M'+(x+4)+' '+y+'Q'+(x+16)+' '+(y-12)+' '+(x+22)+' '+(y-18),'none',ink,2)+path('M'+(x+10)+' '+(y-9)+'l6-5m-4 10 7-3m-11 9 6 1','none',ink,1.5);
    if(kind==='straight')return path('M'+(x-5)+' '+y+'L'+(x-13)+' '+(y-22),'none',ink,2.2)+path('M'+(x+5)+' '+y+'L'+(x+13)+' '+(y-22),'none',ink,2.2);
    if(kind==='curl')return path('M'+(x-5)+' '+y+'Q'+(x-18)+' '+(y-8)+' '+(x-16)+' '+(y-20)+'q2-6 7-4','none',ink,2.1)+path('M'+(x+5)+' '+y+'Q'+(x+18)+' '+(y-8)+' '+(x+16)+' '+(y-20)+'q-2-6-7-4','none',ink,2.1);
    return path('M'+(x-4)+' '+y+'L'+(x-8)+' '+(y-9),'none',ink,2.1)+path('M'+(x+4)+' '+y+'L'+(x+8)+' '+(y-9),'none',ink,2.1);}
  function bWingsOpen(cx,cy,span,a,pattern){
    var s=ellipse(cx-span,cy-6,span*.72,13,'url(#glass)',ink,1.6,'transform="rotate(-22 '+cx+' '+cy+')"')+ellipse(cx+span,cy-6,span*.72,13,'url(#glass)',ink,1.6,'transform="rotate(22 '+cx+' '+cy+')"');
    s+=ellipse(cx-span*.82,cy+12,span*.56,10,'url(#glass)',ink,1.4,'transform="rotate(14 '+(cx-span*.82)+' '+cy+')"')+ellipse(cx+span*.82,cy+12,span*.56,10,'url(#glass)',ink,1.4,'transform="rotate(-14 '+(cx+span*.82)+' '+cy+')"');
    if(pattern)s+=path('M'+(cx-span*1.5)+' '+(cy-14)+'l'+(span*.7)+' '+(6)+'m'+(span*.9)+' '+(2)+'l'+(span*.6)+' '+(6),'none',a,1.6)+path('M'+(cx+span*1.5)+' '+(cy-14)+'l-'+(span*.7)+' '+(6)+'m-'+(span*.9)+' '+(2)+'l-'+(span*.6)+' '+(6),'none',a,1.6);
    return s;}
  function bMarks(kind,cx,cy,rx,ry,a){
    if(kind==='spots')return studs([[cx-rx*.45,cy-ry*.2,2.4],[cx+rx*.45,cy-ry*.2,2.4],[cx,cy+ry*.35,2.4],[cx-rx*.2,cy+ry*.1,1.8],[cx+rx*.2,cy+ry*.1,1.8]],pale);
    if(kind==='stripes')return path('M'+(cx-rx*.8)+' '+(cy-ry*.1)+'h'+(rx*1.6)+'M'+(cx-rx*.72)+' '+(cy+ry*.22)+'h'+(rx*1.44)+'M'+(cx-rx*.55)+' '+(cy+ry*.52)+'h'+(rx*1.1),'none',a,2.6);
    if(kind==='rings')return path('M'+(cx-rx*.7)+' '+(cy-ry*.35)+'q'+(rx*.7)+' '+(ry*.3)+' 0 '+(ry*.7)+'M'+(cx-rx*.2)+' '+(cy-ry*.5)+'q'+(rx*.7)+' '+(ry*.3)+' 0 '+(ry*.7),'none',a,2.2);
    if(kind==='sheen')return path('M'+(cx-rx*.55)+' '+(cy-ry*.45)+'q'+(rx*.5)+' -'+(ry*.18)+' '+(rx*.85)+' '+(ry*.2),'none','#ffffff88',2.6);
    return '';}
  function bPlates(cx,cy,rx,ry,a){
    return path('M'+(cx-rx*.62)+' '+(cy-ry*.3)+'l'+(rx*.4)+' '+(ry*.1)+'m'+(rx*.3)+' -'+(ry*.2)+'l'+(rx*.4)+' '+(ry*.1),'none',a,1.8)+path('M'+(cx-rx*.5)+' '+(cy+ry*.2)+'l'+(rx*.35)+' '+(ry*.06)+'m'+(rx*.35)+' -'+(ry*.06)+'l'+(rx*.35)+' '+(ry*.06),'none',a,1.8);}
  function bCrown(x,y,a){return path('M'+(x-13)+' '+y+'l3-13 7 7 5-11 5 11 7-7 3 13Z','url(#gold)',ink,2)+studs([[x-8,y-4,1.6],[x,y-6,1.6],[x+8,y-4,1.6]],'#b6555f');}
  function bCoin(x,y,r){return coin(x,y,r);}
  function bSwarm(count,cx,cy,a){
    var s='',i;
    for(i=0;i<count;i++){var x=cx+(i-(count-1)/2)*32,y=cy+((i%2)?8:-2);
      s+=ant(x,y,.8,'url(#black)');}
    return s;}
  function bHive(cx,cy){
    var s='',i;
    for(i=0;i<5;i++){var x=cx+(i-2)*22,y=cy+((i%2)?0:12);
      s+=path('M'+(x)+' '+(y-13)+'l11 6v13l-11 6-11-6v-13Z','url(#gold)',ink,2);}
    return s+circle(cx,cy+4,6,'url(#black)',ink,1.5)+circle(cx,cy+4,2,pale);}
  function bWeb(cx,cy){
    return path('M'+(cx)+' '+(cy-52)+'V'+(cy+46)+'M'+(cx-52)+' '+(cy)+'H'+(cx+52)+'M'+(cx-40)+' '+(cy-40)+'l80 80M'+(cx+40)+' '+(cy-40)+'l-80 80','none','#dfe8e0',1)+path('M'+(cx-34)+' '+(cy-18)+'q34 -20 68 0M'+(cx-40)+' '+(cy+8)+'q40 -24 80 0M'+(cx-30)+' '+(cy+30)+'q30 -18 60 0','none','#dfe8e0',1);}

  // Body primitives. Each is a whole creature, drawn feet-down on the panel.
  function bugBeetle(a,o){o=o||{};var rx=o.rx||29,ry=o.ry||29,cy=o.cy||78,s='';
    s+=bAntenna(o.ant||'club',64,cy-ry-11,a);
    s+=bLegs(64,cy,rx+13,8,2.3);
    s+=ellipse(64,cy,rx,ry,'url(#green)',ink,2.4);
    s+=path('M64 '+(cy-ry+2)+'V'+(cy+ry-2),'none',ink,1.6);
    if(o.mark)s+=bMarks(o.mark,64,cy,rx,ry,a);
    if(o.plate)s+=bPlates(64,cy,rx,ry,a);
    s+=ellipse(64,cy-ry+4,rx*.62,ry*.2,'url(#green)',ink,2);
    s+=circle(64,cy-ry-6,10,'url(#green)',ink,2.2);
    if(o.horn)s+=path('M64 '+(cy-ry-14)+'q2-16 12-22q-4 12 0 22','url(#green)',ink,2.2);
    if(o.pincer)s+=path('M57 '+(cy-ry-10)+'q-12-6-14 2q8 2 12 6M71 '+(cy-ry-10)+'q12-6 14 2q-8 2-12 6','url(#green)',ink,2);
    if(o.bigPincer)s+=path('M56 '+(cy-ry-4)+'q-18-12-24 0q10-2 16 6q-8 2-10 8M72 '+(cy-ry-4)+'q18-12 24 0q-10-2-16 6q8 2 10 8','url(#green)',ink,2.4);
    if(o.spike)s+=path('M'+(64-rx)+' '+(cy-4)+'l-9-8 9-4m'+(rx*2-9)+' 12l9-8-9-4','none',ink,2.2);
    s+=studs([[64-rx*.5,cy-ry*.1,1.6],[64+rx*.5,cy-ry*.1,1.6]],pale);
    return s;}
  function bugShield(a,o){o=o||{};var cy=o.cy||76,s='';
    s+=bAntenna('straight',64,cy-30,a);
    s+=bLegs(64,cy+2,34,8,2.3);
    s+=path('M64 '+(cy-34)+'L'+(64+30)+' '+(cy-12)+'L'+(64+22)+' '+(cy+30)+'Q64 '+(cy+40)+' '+(64-22)+' '+(cy+30)+'L'+(64-30)+' '+(cy-12)+'Z','url(#green)',ink,2.4);
    s+=path('M64 '+(cy-30)+'L'+(64+16)+' '+(cy+18)+'H'+(64-16)+'Z','none',a,2);
    if(o.mark)s+=bMarks(o.mark,64,cy,26,26,a);
    s+=circle(64,cy-38,9,'url(#green)',ink,2.1)+circle(60,cy-40,1.8,ink)+circle(68,cy-40,1.8,ink);
    s+=studs([[64-30,cy-12,2],[64+30,cy-12,2]],pale);
    return s;}
  function bugWeevil(a,o){o=o||{};var cy=o.cy||80,s='';
    s+=bAntenna('elbow',64,cy-24,a);
    s+=bLegs(64,cy,30,8,2.3);
    s+=ellipse(64,cy,26,28,'url(#green)',ink,2.4)+path('M64 '+(cy-26)+'V'+(cy+26),'none',ink,1.5);
    if(o.mark)s+=bMarks(o.mark,64,cy,26,28,a);
    s+=circle(64,cy-34,10,'url(#green)',ink,2.2);
    s+=path('M64 '+(cy-42)+'q-3-16 4-24q4 8 1 24','url(#green)',ink,2.2);
    s+=path('M68 '+(cy-62)+'q6-4 10-1','none',ink,1.8)+path('M60 '+(cy-62)+'q-6-4-10-1','none',ink,1.8);
    s+=studs([[52,cy-6,1.6],[76,cy-6,1.6],[64,cy+12,1.6]],pale);
    return s;}
  function bugMantis(a,o){o=o||{};var s='';
    s+=bAntenna('straight',64,34,a);
    s+=path('M64 58Q48 74 48 90Q48 106 64 108Q80 106 80 90Q80 74 64 58Z','url(#green)',ink,2.4);
    s+=path('M64 66Q56 80 57 96M64 66Q72 80 71 96','none',a,2);
    s+=path('M58 56L60 36H68L70 56Z','url(#green)',ink,2.2);
    s+=path('M60 36Q52 24 58 16Q64 10 70 16Q76 24 68 36Z','url(#green)',ink,2.2);
    s+=circle(60,22,2,ink)+circle(68,22,2,ink);
    s+=path('M58 40L40 44 34 56','none',ink,2.6)+path('M34 56l-8 4 8 4','none',ink,2.6);
    s+=path('M70 40L88 44 94 56','none',ink,2.6)+path('M94 56l8 4-8 4','none',ink,2.6);
    s+=path('M52 84L38 96 34 104M76 84L90 96 94 104M54 96L42 104M74 96L86 104','none',ink,2.2);
    s+=studs([[58,74,1.6],[70,74,1.6],[64,100,1.6]],pale);
    return s;}
  function bugWasp(a,o){o=o||{};var cy=o.cy||74,s='';
    s+=bWingsOpen(64,cy-6,o.span||30,a,true);
    s+=bAntenna(o.ant||'elbow',64,cy-26,a);
    s+=bLegs(64,cy+6,26,8,2.1);
    s+=ellipse(64,cy-16,13,15,'url(#black)',ink,2.2);
    s+=circle(64,cy-34,9,'url(#black)',ink,2.1)+circle(60,cy-36,1.7,pale)+circle(68,cy-36,1.7,pale);
    s+=ellipse(64,cy+16,14,18,'url(#black)',ink,2.3);
    s+=path('M'+(64-13)+' '+(cy+6)+'h26M'+(64-13)+' '+(cy+14)+'h26M'+(64-11)+' '+(cy+22)+'h22','none',o.band||a,3);
    s+=path('M64 '+(cy+34)+'l-5 10h10Z',ink);
    return s;}
  function bugAnt(a,o){o=o||{};var cy=o.cy||76,s='';
    s+=bAntenna('elbow',64,cy-34,a);
    s+=bLegs(64,cy-6,28,9,2.2);
    s+=ellipse(64,cy+16,15,19,'url(#black)',ink,2.3);
    s+=path('M56 '+(cy+6)+'q8-6 16 0','none','#c8d6d2',1.6);
    s+=ellipse(64,cy-6,10,12,'url(#black)',ink,2.2);
    s+=circle(64,cy-26,11,'url(#black)',ink,2.2);
    s+=circle(60,cy-28,2,pale)+circle(68,cy-28,2,pale);
    s+=path('M57 '+(cy-34)+'q7-4 14 0','none','#c8d6d2',1.4);
    if(o.mark)s+=bMarks(o.mark,64,cy+16,15,19,a);
    if(o.plate)s+=bPlates(64,cy+16,15,19,a);
    return s;}
  function bugMoth(a,o){o=o||{};var cy=o.cy||76,s='';
    s+=bAntenna('feather',64,cy-30,a);
    s+=ellipse(64-26,cy-14,22,26,'url(#paper)',ink,2.2,'transform="rotate(-18 38 '+(cy-14)+')"');
    s+=ellipse(64+26,cy-14,22,26,'url(#paper)',ink,2.2,'transform="rotate(18 90 '+(cy-14)+')"');
    s+=ellipse(64-20,cy+20,17,18,'url(#paper)',ink,2,'transform="rotate(12 44 '+(cy+20)+')"');
    s+=ellipse(64+20,cy+20,17,18,'url(#paper)',ink,2,'transform="rotate(-12 84 '+(cy+20)+')"');
    s+=circle(64-26,cy-14,6,a,ink,1.6)+circle(64+26,cy-14,6,a,ink,1.6)+circle(64-20,cy+20,4,a,ink,1.4)+circle(64+20,cy+20,4,a,ink,1.4);
    s+=ellipse(64,cy+2,9,26,'url(#black)',ink,2.2);
    s+=path('M64 '+(cy-24)+'V'+(cy+26),'none',a,1.8);
    s+=circle(64,cy-30,8,'url(#black)',ink,2)+circle(60,cy-32,1.8,pale)+circle(68,cy-32,1.8,pale);
    return s;}
  function bugCicada(a,o){o=o||{};var cy=o.cy||80,s='';
    s+=bAntenna('short',64,cy-38,a);
    s+=ellipse(64,cy+6,15,24,'url(#green)',ink,2.3,'transform="rotate(0 64 '+(cy+6)+')"');
    s+=path('M52 '+(cy-8)+'L34 '+(cy+30)+'L52 '+(cy+22)+'ZM76 '+(cy-8)+'L94 '+(cy+30)+'L76 '+(cy+22)+'Z','url(#glass)',ink,1.8);
    s+=ellipse(64,cy-16,24,13,'url(#green)',ink,2.3);
    s+=path('M40 '+(cy-16)+'H88','none',a,2);
    s+=circle(64,cy-32,12,'url(#green)',ink,2.2);
    s+=circle(56,cy-34,4.4,pale,ink,1.4)+circle(72,cy-34,4.4,pale,ink,1.4)+circle(56,cy-34,1.8,ink)+circle(72,cy-34,1.8,ink);
    s+=studs([[50,cy+8,1.6],[78,cy+8,1.6],[64,cy+22,1.6]],pale);
    return s;}
  function bugLarva(a,o){o=o||{};var seg=o.seg||5,s='',i,px=[],py=[];
    for(i=0;i<seg;i++){var t=seg>1?i/(seg-1):0;px.push(30+t*60);py.push(94-Math.sin(t*Math.PI)*12);}
    for(i=0;i<seg;i++){s+=circle(px[i],py[i],11.5-i*.4,i%2?'#f2e4c6':'url(#paper)',ink,2.2);}
    for(i=0;i<seg;i++){if(i%2===0)s+=path('M'+(px[i]-3)+' '+(py[i]+9)+'v6M'+(px[i]+4)+' '+(py[i]+9)+'v6','none',ink,2);}
    var hx=px[seg-1],hy=py[seg-1];
    s+=circle(hx+9,hy-3,10,'url(#green)',ink,2.2)+circle(hx+12,hy-6,2,ink)+circle(hx+6,hy-6,2,ink);
    s+=path('M'+(hx+12)+' '+(hy-11)+'l5-9M'+(hx+4)+' '+(hy-12)+'l-3-9','none',ink,1.8);
    s+=path('M'+(px[0]-8)+' '+(py[0]-4)+'l-7-4','none',ink,1.8);
    if(o.mark)s+=path('M'+(px[0]+2)+' '+(py[0]-6)+'q6 4 12 0M'+(px[1]+4)+' '+(py[1]-6)+'q6 4 12 0','none',a,2.2);
    return s;}
  function bugMaggot(a,o){o=o||{};var s='';
    s+=path('M28 96Q34 70 54 58Q74 46 92 38Q104 33 106 44Q108 56 92 66Q72 78 56 92Q44 103 34 104Q26 104 28 96Z','url(#paper)',ink,2.4);
    for(var i=0;i<5;i++){var t=i/4;s+=path('M'+(34+t*60)+' '+(94-t*44)+'q10 6 16 2','none',a,2);}
    s+=circle(104,44,7,'url(#paper)',ink,2)+circle(106,42,1.6,ink)+path('M104 50q4 4 8 2','none',ink,1.8);
    s+=studs([[60,84,1.4],[76,70,1.4]],pale);
    return s;}
  function bugPupa(a,o){o=o||{};var s='';
    s+=line(64,10,64,34,'#cfd8cc',2)+path('M40 20q24 8 48 0','none','#cfd8cc',2);
    s+=path('M64 32Q44 44 44 68Q44 96 64 108Q84 96 84 68Q84 44 64 32Z','url(#gold)',ink,2.4);
    s+=path('M50 56q14 6 28 0M48 70q16 7 32 0M52 84q12 6 24 0','none','#8c6a33',2.2);
    s+=circle(64,44,7,'url(#paper)',ink,1.8)+circle(61,43,1.5,ink)+circle(67,43,1.5,ink);
    s+=studs([[44,66,1.8],[84,66,1.8],[64,104,1.8]],pale);
    if(o.mark)s+=path('M56 98q8 4 16 0','none',a,2);
    return s;}
  function bugNymph(a,o){o=o||{};var cy=o.cy||84,s='';
    s+=bAntenna('curl',64,cy-26,a);
    s+=bLegs(64,cy+2,24,7,2.1);
    s+=ellipse(64-15,cy-2,7,15,'url(#paper)',ink,1.8,'transform="rotate(-24 49 '+(cy-2)+')"');
    s+=ellipse(64+15,cy-2,7,15,'url(#paper)',ink,1.8,'transform="rotate(24 79 '+(cy-2)+')"');
    s+=ellipse(64,cy+4,19,22,'url(#green)',ink,2.3);
    s+=circle(64,cy-24,12,'url(#green)',ink,2.2);
    s+=circle(58,cy-26,4,pale,ink,1.3)+circle(70,cy-26,4,pale,ink,1.3)+circle(58,cy-26,1.6,ink)+circle(70,cy-26,1.6,ink);
    s+=path('M64 '+(cy-10)+'V'+(cy+20),'none',a,1.8);
    s+=studs([[54,cy+10,1.4],[74,cy+10,1.4]],pale);
    return s;}
  function bugImago(a,o){o=o||{};var cy=o.cy||80,s='';
    s+=bWingsOpen(64,cy-10,26,a,false);
    s+=path('M40 96Q44 60 64 46Q84 60 88 96','url(#tint)',ink,2)+path('M52 96Q54 70 64 58Q74 70 76 96','url(#paper)',ink,1.6);
    s+=ellipse(64,cy+8,12,20,'url(#black)',ink,2.2);
    s+=circle(64,cy-18,10,'url(#black)',ink,2.1)+circle(60,cy-20,1.8,pale)+circle(68,cy-20,1.8,pale);
    s+=bAntenna('straight',64,cy-26,a);
    s+=path('M50 104q14 6 28 0','none',ink,2);
    s+=studs([[44,64,1.5],[84,64,1.5]],pale);
    return s;}
  function bugSpider(a,o){o=o||{};var cy=o.cy||80,s='';
    s+=path('M20 30q44 10 88 0M18 44q46 12 92 0','none','#dfe8e0',1)+path('M20 30l-4-10M108 30l4-10','none','#dfe8e0',1);
    for(var i=0;i<4;i++){var y=cy-16+i*10,out=34-i*3;
      s+=path('M'+(64-11)+' '+y+'L'+(64-out)+' '+(y-16),'none',ink,2.3)+path('M'+(64-11)+' '+y+'L'+(64-out)+' '+(y+8),'none',ink,2.3);
      s+=path('M'+(64+11)+' '+y+'L'+(64+out)+' '+(y-16),'none',ink,2.3)+path('M'+(64+11)+' '+y+'L'+(64+out)+' '+(y+8),'none',ink,2.3);}
    s+=ellipse(64,cy+8,21,24,'url(#violet)',ink,2.4);
    s+=path('M56 '+(cy-4)+'l8 8 8-8M56 '+(cy+12)+'l8 8 8-8','none',a,2.2);
    s+=circle(64,cy-18,10,'url(#black)',ink,2.1);
    s+=circle(59,cy-20,2.2,pale)+circle(64,cy-23,2.2,pale)+circle(69,cy-20,2.2,pale)+circle(64,cy-15,1.8,pale);
    return s;}
  function bugTermite(a,o){o=o||{};var cy=o.cy||80,s='';
    s+=bAntenna('straight',64,cy-32,a);
    s+=bLegs(64,cy-4,26,8,2.1);
    s+=ellipse(64,cy+14,14,18,'#efe2c4',ink,2.3);
    s+=path('M'+(64-12)+' '+(cy+6)+'h24M'+(64-12)+' '+(cy+14)+'h24M'+(64-10)+' '+(cy+22)+'h20','none',a,2.2);
    s+=ellipse(64,cy-8,11,11,'#efe2c4',ink,2.2);
    s+=rect(50,cy-34,28,18,4,'#efe2c4',ink,2.2);
    s+=path('M50 '+(cy-30)+'q-12-4-14 4q10 4 14 2M78 '+(cy-30)+'q12-4 14 4q-10 4-14 2','url(#paper)',ink,2);
    s+=circle(58,cy-26,2,ink)+circle(70,cy-26,2,ink);
    return s;}
  function bugAphid(a,o){o=o||{};var cy=o.cy||82,s='';
    s+=bAntenna('short',64,cy-26,a);
    s+=path('M64 '+(cy-18)+'q-10-8-6-14','none',ink,1.8)+path('M64 '+(cy-18)+'q10-8 6-14','none',ink,1.8);
    s+=bLegs(64,cy,22,7,2);
    s+=path('M64 '+(cy-20)+'Q46 '+(cy-14)+' 46 '+(cy+2)+'Q46 '+(cy+26)+' 64 '+(cy+28)+'Q82 '+(cy+26)+' 82 '+(cy+2)+'Q82 '+(cy-14)+' 64 '+(cy-20)+'Z','url(#green)',ink,2.3);
    s+=path('M46 '+(cy+12)+'l-10-6M82 '+(cy+12)+'l10-6','none',ink,2.2);
    s+=circle(64,cy-26,8,'url(#green)',ink,2)+circle(61,cy-28,1.6,ink)+circle(67,cy-28,1.6,ink);
    if(o.mark)s+=bMarks(o.mark,64,cy+4,18,22,a);
    s+=studs([[56,cy+10,1.4],[72,cy+10,1.4]],pale);
    return s;}
  function bugLocust(a,o){o=o||{};var cy=o.cy||84,s='';
    s+=bAntenna('short',92,cy-16,a);
    s+=path('M58 80Q40 84 32 104Q50 102 64 92Z','url(#glass)',ink,2);
    s+=path('M56 88L42 66 30 88','none',ink,3.4)+path('M30 88l-2 14','none',ink,2.8)+path('M42 66l-6-4','none',ink,2);
    s+=ellipse(66,84,24,12,'url(#green)',ink,2.4);
    s+=path('M58 76Q64 84 58 94','none',a,2);
    s+=circle(94,74,12,'url(#green)',ink,2.2);
    s+=circle(98,72,4.4,pale,ink,1.4)+circle(98,72,1.8,ink);
    s+=path('M104 82q6 2 6 6','none',ink,2);
    s+=path('M82 92L90 104M76 94L78 106','none',ink,2.2);
    s+=studs([[54,84,1.5],[66,88,1.5]],pale);
    return s;}
  function bugScarab(a,o){o=o||{};var cy=o.cy||80,s='';
    s+=bAntenna('club',64,cy-30,a);
    s+=bLegs(64,cy,32,8,2.3);
    s+=ellipse(64,cy,26,28,'url(#gold)',ink,2.4);
    s+=path('M64 '+(cy-24)+'V'+(cy+26),'none','#8c6a33',1.8);
    s+=path('M'+(64-20)+' '+(cy-10)+'q10-8 20 0M'+(64-20)+' '+(cy+8)+'q10 8 20 0','none','#fff0af',2);
    s+=circle(64,cy-6,10,'url(#gold)',ink,1.6)+circle(64,cy-6,5,'url(#red)',ink,1.4);
    s+=circle(64,cy-34,9,'url(#gold)',ink,2.1)+circle(60,cy-36,1.7,ink)+circle(68,cy-36,1.7,ink);
    if(o.coin)s+=bCoin(64,cy+34,13);
    return s;}
  function bugCard(suit,pips,a){var s=card(64,68,44,58,0,suit),cols=pips>=6?2:1,i;
    for(i=0;i<pips;i++){var c=i%cols,r=Math.floor(i/cols),x=64+(cols===1?0:(c?10:-10)),y=46+r*11;
      s+=pip(suit,x,y,.2,a);}
    s+=ellipse(96,40,10,8,'url(#green)',ink,2)+circle(100,38,1.6,ink)+path('M92 34q-4-6-8-8M100 32q4-6 8-8','none',ink,1.6);
    return s;}
  function bugHandFan(n,kind,a){var s='',i,span=64,cx=64,cy=76;
    for(i=0;i<n;i++){var t=n>1?i/(n-1):.5,x=cx-span/2+t*span,y=cy+Math.abs(t-.5)*10,ang=(t-.5)*16;
      s+=card(x,y,22,31,ang,kind==='flush'?'heart':['spade','diamond','club','heart','spade','diamond'][i]);}
    s+=ellipse(cx,46,15,11,'url(#green)',ink,2.2)+circle(cx,32,7.5,'url(#green)',ink,2)+circle(cx-2.6,31,1.5,ink)+circle(cx+2.6,31,1.5,ink);
    s+=path('M'+(cx-5)+' 27q-4-6-9-8M'+(cx+5)+' 27q4-6 9-8','none',ink,1.7);
    s+=path('M'+(cx-13)+' 44l-6 7M'+(cx+13)+' 44l6 7M'+(cx-10)+' 51l-4 7M'+(cx+10)+' 51l4 7','none',ink,1.9);
    s+=studs([[cx-6,46,1.3],[cx+6,46,1.3]],pale);
    return s;}

  function bugDragonfly(a,o){o=o||{};var cy=o.cy||70,s='';
    s+=ellipse(30,48,26,9,'url(#glass)',ink,1.6,'transform="rotate(-18 30 48)"')+ellipse(98,48,26,9,'url(#glass)',ink,1.6,'transform="rotate(18 98 48)"');
    s+=ellipse(34,64,23,8,'url(#glass)',ink,1.5,'transform="rotate(14 34 64)"')+ellipse(94,64,23,8,'url(#glass)',ink,1.5,'transform="rotate(-14 94 64)"');
    s+=path('M64 '+(cy-10)+'V'+(cy+34),'none',a,1.6);
    s+=ellipse(64,cy-2,10,14,'url(#green)',ink,2.2);
    s+=path('M64 '+(cy+10)+'q-3 20 0 36q3-16 0-36','url(#green)',ink,2.2);
    s+=path('M64 '+(cy+44)+'q2 8-1 12','none',ink,2);
    s+=circle(64,cy-20,11,'url(#green)',ink,2.2);
    s+=circle(58,cy-22,5,pale,ink,1.3)+circle(70,cy-22,5,pale,ink,1.3)+circle(58,cy-22,2,ink)+circle(70,cy-22,2,ink);
    s+=studs([[64,cy+20,1.6],[64,cy+30,1.4]],pale);
    return s;}
  function bugFirefly(a,o){o=o||{};var cy=o.cy||72,s='';
    s+=bAntenna('straight',64,cy-30,a);
    s+=bLegs(64,cy,24,8,2.1);
    s+=ellipse(64,cy-8,15,18,'url(#black)',ink,2.3);
    s+=path('M64 '+(cy-24)+'V'+(cy+8),'none',a,1.6);
    s+=circle(64,cy-28,9,'url(#black)',ink,2.1)+circle(60,cy-30,1.7,pale)+circle(68,cy-30,1.7,pale);
    s+=ellipse(64,cy+22,15,15,'url(#gold)',ink,2.3);
    s+=circle(64,cy+22,9,'#fff0af',null,0,'opacity=".9"');
    s+=path('M40 '+(cy+22)+'q24-10 48 0','none','#ffe89a',1.6);
    s+=path('M52 '+(cy+10)+'q12-6 24 0','none','#ffe89a',1.4);
    s+=studs([[52,cy+30,1.5],[76,cy+30,1.5]],pale);
    return s;}

  var BUG_RECIPES=Object.freeze({
    stag_beetle:function(a){return bugBeetle(a,{rx:29,ry:25,cy:82,bigPincer:true,mark:'sheen'});},
    dragonfly:function(a){return bugDragonfly(a,{});},
    caterpillar:function(a){return bugLarva(a,{seg:6,mark:true});},
    firefly:function(a){return bugFirefly(a,{});},
    queen_ant:function(a){return bCrown(64,38,a)+bugAnt(a,{cy:78,mark:'rings'});},
    hive_weaver:function(a){return bHive(64,66)+ant(40,96,1,'url(#black)')+ant(88,92,1,'url(#black)');},
    hercules_beetle:function(a){return bugBeetle(a,{rx:26,ry:31,cy:78,horn:true,pincer:true,mark:'spots'});},
    locust:function(a){return bugLocust(a,{cy:78});},
    chitin_grub:function(a){return bugLarva(a,{seg:5,mark:true});},
    chitin_weevil:function(a){return bugWeevil(a,{mark:'stripes'});},
    chitin_beetle:function(a){return bugBeetle(a,{mark:'spots',plate:true});},
    chitin_mantis:function(a){return bugMantis(a);},
    chitin_colossus:function(a){return bugBeetle(a,{rx:33,ry:33,cy:74,spike:true,plate:true,horn:true});},
    chitin_aphid:function(a){return bugAphid(a,{mark:'spots'});},
    chitin_stink:function(a){return bugShield(a,{mark:'stripes'});},
    chitin_hornet:function(a){return bugWasp(a,{span:32,band:a});},
    swarmlord:function(a){return bCrown(64,46,a)+bugBeetle(a,{rx:26,ry:26,cy:86,mark:'spots'})+bSwarm(3,64,42,a);},
    swarm_ant:function(a){return bugAnt(a,{mark:'rings'})+bSwarm(2,64,40,a);},
    swarm_wasp:function(a){return bugWasp(a,{span:26,ant:'straight'});},
    swarm_hornet:function(a){return bugWasp(a,{span:30,band:'#e9a24c'});},
    swarm_cicada:function(a){return bugCicada(a,{});},
    locust_king:function(a){return bCrown(64,40,a)+bugLocust(a,{cy:84});},
    colony_ant:function(a){return bSwarm(5,64,74,a);},
    colony_termite:function(a){return bugTermite(a,{});},
    colony_moth:function(a){return bugMoth(a,{cy:74});},
    hive_mind:function(a){return bHive(64,66)+circle(64,66,12,'url(#black)',ink,2)+circle(64,66,5,a,ink,1.4)+path('M40 96q24 10 48 0','none',ink,2);},
    grub:function(a){return bugLarva(a,{seg:4});},
    maggot:function(a){return bugMaggot(a,{});},
    nymph:function(a){return bugNymph(a,{});},
    pupa:function(a){return bugPupa(a,{mark:true});},
    imago:function(a){return bugImago(a,{});},
    wiggler_angry:function(a){return bugLarva(a,{seg:5,mark:true})+path('M100 34l8-6M108 34l-8-6','none',ink,2.4)+circle(102,42,2,ink)+circle(110,42,2,ink);},
    coin_grub:function(a){return bugLarva(a,{seg:4})+bCoin(34,96,14);},
    coin_weevil:function(a){return bugWeevil(a,{mark:'sheen'})+bCoin(96,96,12);},
    coin_scarab:function(a){return bugScarab(a,{coin:true});},
    midas_beetle:function(a){return bugBeetle(a,{rx:28,ry:28,mark:'spots'})+bCoin(30,96,11)+bCoin(98,92,9);},
    six_pip:function(a){return bugCard('club',6,a);},
    eight_pip:function(a){return bugCard('spade',8,a);},
    nine_pip:function(a){return bugCard('heart',9,a);},
    ten_pip:function(a){return bugCard('diamond',10,a);},
    ace_pip:function(a){return card(64,68,44,58,0,'club')+pip('club',64,72,.5,a)+ellipse(96,40,10,8,'url(#green)',ink,2)+circle(100,38,1.6,ink)+path('M92 34q-4-6-8-8M100 32q4-6 8-8','none',ink,1.6);},
    four_bug:function(a){return bugHandFan(4,'suit',a);},
    straight_flush_bug:function(a){return bugHandFan(5,'suit',a)+path('M28 40q36-14 72 0','none',a,2);},
    five_bug:function(a){return bugHandFan(5,'suit',a);},
    flush_house_bug:function(a){return bugHandFan(4,'suit',a)+path('M92 36L104 26 116 36V52H92Z','url(#tint)',ink,2)+path('M100 40h8v8h-8Z','none',ink,1.4);},
    six_bug:function(a){return bugHandFan(6,'suit',a);},
    chitin_weaver:function(a){return bugSpider(a,{mark:'spots'});},
    chitin_moth:function(a){return bugMoth(a,{cy:78})+bPlates(64,78,20,24,a);},
    chitin_ant:function(a){return bugAnt(a,{plate:true});},
    chitin_wasp:function(a){return bugWasp(a,{span:28,band:a})+path('M56 96q8 6 16 0','none',a,2);},
    chitin_queen:function(a){return bCrown(64,40,a)+bugAnt(a,{cy:80,mark:'rings'});},
    ember_cricket:function(a){return bugCicada(a,{cy:78})+path('M24 34q10-14 22-8q-8 6-10 16Z','url(#fire)',ink,1.8)+path('M96 34q12-10 18-2q-9 1-12 10Z','url(#fire)',ink,1.8)+circle(28,24,2.4,'url(#gold)')+circle(104,46,2,'url(#gold)');},
    copper_moth:function(a){return bugMoth(a,{cy:74})+bCoin(28,98,12)+bCoin(100,98,11)+path('M18 58q46-20 92 0','none',a,1.8);},
    granite_hopper:function(a){return bugLocust(a,{cy:78})+path('M18 106l12-14 12 8 10-12 12 16Z','url(#stone)',ink,1.8)+studs([[34,98,1.4],[60,100,1.4]],pale);},
    glass_mantis:function(a){return bugMantis(a)+path('M22 26L46 18 38 40Z','url(#glass)',ink,1.8)+path('M98 30L116 22 108 46Z','url(#glass)',ink,1.8)+path('M26 28l12-5M102 32l10-6','none',pale,1.5);},
    velvet_ant:function(a){return bCrown(64,38,a)+bugAnt(a,{cy:80,plate:true})+ellipse(64,112,30,5,'#d8a4b5');},
    saffron_spider:function(a){return bugSpider(a,{cy:78})+pip('heart',28,92,.42,'#d98a4d')+pip('heart',100,92,.42,'#d98a4d')+path('M22 58q-8 10-2 20M106 58q8 10 2 20','none',a,1.8);},
    cinder_beetle:function(a){return bugBeetle(a,{rx:26,ry:26,cy:78,mark:'spots'})+path('M18 104q12-18 24-4q8-14 18 2q8-12 18 4q8-12 16 2','none','#d96b4c',2.4)+circle(28,34,3,'url(#gold)')+circle(102,28,2.4,'url(#gold)');},
    mire_snail:function(a){return path('M24 96Q30 78 54 80L84 80Q100 80 102 96Z','url(#clay)',ink,2.2)+circle(64,66,25,'url(#shell)',ink,2.4)+path('M64 45a21 21 0 1 1-17 34a14 14 0 1 0 21-21','none',ink,2)+path('M90 80q-2-14 4-20M94 60q-4-8-10-8M98 60q4-8 10-8','none',ink,2)+circle(86,56,2,ink)+circle(102,56,2,ink)+path('M24 98q-8 2-12 8q14 4 22-4','none',ink,2);},
    amber_aphid:function(a){return bugAphid(a,{mark:'spots'})+path('M88 32q12 2 10 14q-2 12-14 10q-10-2-8-14q2-12 12-10Z','url(#gold)',ink,1.8)+circle(90,42,3,'#fff1af');},
    iron_termite:function(a){return bugTermite(a,{cy:76})+rect(22,92,84,13,3,'url(#steel)',ink,2)+path('M30 99h68M40 86h48','none','#8ea2a8',1.6)+studs([[36,105,1.6],[92,105,1.6]],pale);},
    tide_tick:function(a){return bugScarab(a,{cy:76})+path('M16 102q16-10 32 0t32 0 32 0','none','url(#blue)',3)+circle(26,34,2.4,'url(#blue)')+circle(102,40,2,'url(#blue)');},
    frost_hornet:function(a){return bugWasp(a,{span:28,band:a})+path('M22 26l8-8 8 8-8 8ZM98 24l7-7 7 7-7 7ZM106 46l6-6 6 6-6 6Z','url(#glass)',ink,1.6)+path('M96 66l6-6 6 6-6 6Z','url(#glass)',ink,1.4);},
    // v19-26·x: five portraits for the rank-6 farm. Each one is its own
    // drawing on top of the shared primitives; none reuses another id's recipe.
    brood_comb:function(a){var s='',i,hx;for(i=0;i<3;i++){hx=32+i*32;s+=path('M'+hx+' 26l13 7v16l-13 7-13-7V33Z','url(#gold)',ink,2);}
      s+=ellipse(46,88,10,14,'url(#paper)',ink,1.9,'transform="rotate(-14 46 88)"');
      s+=ellipse(82,92,10,14,'url(#paper)',ink,1.9,'transform="rotate(14 82 92)"');
      s+=path('M40 82q6 5 12 0M36 92q10 6 20 0M76 86q6 5 12 0M72 96q10 6 20 0','none',ink,1.3);
      s+=circle(46,88,2.6,a)+circle(82,92,2.6,a)+studs([[46,104,1.4],[82,108,1.4]],pale);
      return s;},
    six_borer:function(a){return bugBeetle(a,{rx:30,ry:26,cy:78,mark:'sheen'})+pip('spade',64,78,.62,a)
      +path('M26 104q10 7 18 1M102 104q-10 7-18 1M64 112q6 4 12 0','none','#e2c39c',1.8);},
    hexa_moth:function(a){var s=bugMoth(a,{cy:70}),i,hx;for(i=0;i<6;i++){hx=24+i*16;s+=path('M'+hx+' 106l5 3v6l-5 3-5-3v-6Z','url(#gold)',ink,1.2);}return s;},
    six_swarm:function(a){return bugAnt(a,{cy:58,mark:'rings'})+bSwarm(3,64,104,a);},
    hive_nursery:function(a){return bHive(64,40)+ellipse(38,92,9,13,'url(#paper)',ink,1.8)+ellipse(64,98,9,14,'url(#paper)',ink,1.8)
      +ellipse(90,92,9,13,'url(#paper)',ink,1.8)+path('M34 104q6 5 12 0M60 110q6 5 12 0M86 104q6 5 12 0','none',ink,1.4)
      +circle(64,98,3,a)+studs([[24,72,1.4],[104,72,1.4]],pale);},
    amber_weevil:function(a){return bugWeevil(a,{mark:'stripes'})+bCoin(94,96,12);},
    honey_pot:function(a){return bHive(64,58)+bugLarva(a,{seg:3})+circle(64,97,9,'url(#gold)',ink,1.8);},
    silk_spinner:function(a){return bugSpider(a,{cy:76})+path('M24 30Q64 16 104 30M24 38Q64 26 104 38','none',a,1.6);},
    mantis_shrimp:function(a){return bugMantis(a)+bCoin(100,98,10);},
    dung_beetle:function(a){return bugBeetle(a,{rx:30,ry:28,cy:76,mark:'spots'})+ellipse(64,108,27,6,'#3b2d20',ink,1.8);},
    earwig:function(a){return bugTermite(a,{})+bSwarm(2,40,38,a);},
    // v19-90·Brood Pack portraits. Each recipe has a different silhouette or
    // prop arrangement, not merely a new tint on another Joker's drawing.
    brood_queen:function(a){return bCrown(64,36,a)+bugAnt(a,{cy:82,plate:true})+bSwarm(3,64,38,a);},
    silk_six:function(a){return bugBeetle(a,{rx:25,ry:29,cy:78,mark:'sheen'})+pip('spade',64,78,.58,a)+path('M20 30Q64 12 108 30M20 40Q64 24 108 40','none','#dfe8e0',1.5);},
    golden_termites:function(a){return bugTermite(a,{cy:76})+bCoin(28,98,11)+bCoin(100,98,11)+path('M42 108q22 8 44 0','none','#e9b75d',2);},
    honeycomb_weaver:function(a){return bHive(64,48)+bugSpider(a,{cy:84})+bWeb(64,82);},
    midnight_beetle:function(a){return bugBeetle(a,{rx:30,ry:24,cy:80,mark:'spots',plate:true})+path('M94 24a15 15 0 1 0 10 24a12 12 0 1 1-10-24Z','url(#moon)',ink,1.7)+circle(30,34,2,'url(#gold)');},
    amber_termites:function(a){return bugTermite(a,{cy:78})+path('M94 30q12 2 10 14q-2 12-14 10q-10-2-8-14q2-12 12-10Z','url(#gold)',ink,1.8)+circle(94,44,3,'#fff1af');},
    six_legion:function(a){var s='',i;for(i=0;i<6;i++)s+=ant(24+(i%3)*40,58+Math.floor(i/3)*38,.72,'url(#black)');return s+path('M20 110H108','none',a,2)+studs([[20,110,1.4],[108,110,1.4]],pale);},
    royal_termite:function(a){return bCrown(64,38,a)+bugTermite(a,{cy:82,plate:true})+path('M24 108H104M34 114H94','none','#c5a2b4',2)+studs([[28,108,1.5],[100,108,1.5]],pale);},
    snow_bee:function(a){return bugWasp(a,{span:28,band:'#e8f4f2'})+path('M22 26l6-6 6 6-6 6ZM102 28l6-6 6 6-6 6ZM94 48l5-5 5 5-5 5Z','url(#glass)',ink,1.5)+path('M30 104q34 8 68 0','none','#f4fbfd',2);},
    gift_beetle:function(a){return bugBeetle(a,{rx:28,ry:26,cy:78,mark:'spots'})+rect(58,48,12,62,1,'url(#gold)',ink,1.2)+path('M64 48Q34 50 38 30Q46 18 64 48Q82 16 92 30Q96 50 64 48Z','url(#red)',ink,1.8)+bCoin(96,98,11);},
  });

  function bugSpecies(id,a){var r=BUG_RECIPES[id];return r?r(a||'#9cb98c'):bugBeetle(a||'#9cb98c',{});}

  var fallback=Object.freeze({subject:'Neutral engraved card back',motif:'fallback',accent:'#aab2ae',variant:''});

  // Mario pixel sprites: 16x16 hand-authored grids, rendered as merged
  // horizontal runs so a card costs only a few dozen rects.
  var PIXPAL={"K":"#17222d","W":"#f7ecd5","B":"#b07a4a","L":"#e2c39c","R":"#cf5f5f","D":"#8f3f3f","G":"#7fae6f","E":"#4f7a45","Y":"#e9b75d","O":"#e9a24c","P":"#9a7ab5","S":"#9aa9b4","N":"#2f4a5c","C":"#8fb0c4","F":"#f2c28c"};
  var PIX=Object.freeze({"mkw-coin-kart":["................",".....KKKKK......","...KKCCCCCKK....","..KCCCGGCCCCK...",".KCCCGGGCCCCCK..",".KCCCCCCCCGCCCK.","KCCGGCCCCCGGCCK.","KCCGGCCCCCCGCCK.","KCCCCCCGGCCCCCK.","KCCCCCCGGGCCCCK.",".KCCCCCGGGCCCK..",".KCCCCCCCCCCCK..","..KKCCCCCCCKK...","....KKKKKKK.....","................","................"],"mkw-rubber-band":["................",".......YY.......","......YYYY......",".....YYYYYY.....","....YYYYYYYY....","...YYYYYYYYYY...","......YOOY......","......YOOY......","......YOOY......","..D..........D..","..DRRRRRRRRRRD..","..DRRRRRRRRRRD..","..D..........D..","................","................","................"],"goomba":["................","....KKKKKKKK....","..KKBBBBBBBBKK..",".KBBBBBBBBBBBBK.","KBBBBBBBBBBBBBBK","KBBKKKBBBBKKKBBK","KBBKWWKBBKWWKBBK","KBBKWKKBBKKWKBBK","KBBKKKBBBBKKKBBK","KBBBBBBBBBBBBBBK",".KBBBBBBBBBBBBK.","..KKBBBBBBBBKK..","...KKLLLLLLKK...","..KKLLKKKKLLKK..",".KKLLK....KLLKK.",".KKKK......KKKK."],"wiggler":["................",".............R..","............RRR.",".............R..","............Y...","....KKKK...YY...","..KKYYYYKKYYYKK.",".KYYYYYYYYYYYYYK","KYYOYYOYYOYYYYYK","KYYOYYOYYOYKWWKY","KYYOYYOYYOYKWWKY","KYYOYYOYYOYYYYDD",".KYYYYYYYYYYYYDD","..KKYYYYYYYYKK..","...YY..YY..YY...","...KK..KK..KK..."],"dry-bones":["................","....KKKKKKKK....","..KKWWWWWWWWKK..",".KWWWWWWWWWWWWK.",".KWWKKWWWWKKWWK.",".KWKKKKWWKKKKWK.",".KWWWWWWWWWWWWK.",".KWWWKKKKKKWWWK.","..KWWWWWWWWWWK..","...KKWWWWWWKK...","..KKSSKKKKSSKK..",".KSSSSKWWKSSSSK.",".KSSSSSSSSSSSSK.","..KKSSSSSSSSKK..","...KKKKKKKKKK...","................"],"penguin":["................",".....KKKKKK.....","....KNNNNNNK....","...KNNNNNNNNK...","...KNKWWKKWNK...","...KNKWWKKWNK...","...KNNNOOONNK...","....KNNNNNNK....","...KNNWWWWNNK...","..KNNWWWWWWNNK..","..KNNWWWWWWNNK..","..KNNWWWWWWNNK..","...KNNWWWWNNK...","....KKKKKKKK....","...KOOK..KOOK...","...KKKK..KKKK..."],"nabbit":["................","..KKK......KKK..",".KPPPK....KPPPK.",".KPPPK....KPPPK.",".KPPPK....KPPPK.","..KKKKKKKKKKKK..",".KPPPPPPPPPPPPK.",".KPPKKPPPPKKPPK.",".KPPKWKPPKWKPPK.",".KPPPPPPPPPPPPK.",".KPPKKKKKKKKPPK.","..KPPPPPPPPPPK..","...KKRRRRRRKK...","..KKRKKKKKKRKK..",".KRRRK....KRRRK.",".KKKKK....KKKKK."],"piranha-plant":["................",".....KKKKKK.....","...KKRRRRRRKK...","..KRRWWRRRRRRK..",".KRRRWWRRRRRRRK.",".KRRRRRRRWWRRRK.",".KRRRRRRRWWRRRK.",".KRRRRRRRRRRRRK.",".KWWRRRRRRRRRRK.","..KKWWWWWWWWKK..","...KKGGGGGGKK...","....KGGGGGGK....","....KGGGGGGK....","..KKKGGGGGGKKK..",".KGGGKGGGGKGGGK.",".KKKKKKKKKKKKKK."],"sidestepper":["RR.RR......RR.RR","RR.RR......RR.RR","RR.RR......RR.RR","RR.RR......RR.RR","RRRRR......RRRRR",".RRR.WW..WW.RRR.","..RR.WK..KW.RR..","..RRRRRRRRRRRR..",".RRRRRRRRRRRRRR.","RRRRRRKKKKRRRRRR","RRRRRRRKKRRRRRRR",".RRRRRRRRRRRRRR.","..DDDDDDDDDDDD..","..R.R.R..R.R.R..",".R.R..R..R..R.R.",".R.R..R..R..R.R."],"cheep-cheep":["................","......D.........",".....DDD........","....DDDDD.......","...DDDDDDD......","....RRRRR......R","..RWWWRRRR....RR",".RRWKWRRRRR..RRR","RRRWWWRRRRRRRRRR","KKRRRRRRRRRRRRRR",".KRRWWWWRRR..RRR","..RRWWWWRR....RR","....RWWWR......R","....DDDDD.......",".....DDD........","......D........."],"stingby":["................",".........KWK....","....KWK.KWWWK...","..KKWWK..WSWK...","K.KKWSK..YY.....","K.K.WW..YYYY....","KKK..OOKKKKKK...","KWKKOOOYYYYYYYKK","KWKKOOOYYYYYYY..",".KKK.OOKKKKKK...",".....K.KYYYY....",".........KK.....","................","................","................","................"],"pokey":["................","......KKKK......",".....KGGGGK.....",".....KGKKGK.....",".....KGKKGK.....",".....KGGGGK.....","....KKGGGGKK....","....KGGGGGGK....","...KKGGGGGGKK...","...KGGGGGGGGK...","..KKGGGGGGGGKK..","..KGGGGGGGGGGK..","..KGGKGGGGKGGK..","..KGGKGGGGKGGK..","..KKKKKKKKKKKK..","................"],"snowman":["................",".....KKKKKK.....","....KWWWWWWK....","....KWKWWKWK....","....KWKWWKWK....","....KWWOOOWK....","....KWWWWWWK....","...KKRRRRRRKK...","..KRRKRRRRKRRK..","..KKKKKKKKKKKK..","...KWWWWWWWWK...","..KWWWWWWWWWWK..","..KWWKWWWWKWWK..","..KWWKWWWWKWWK..","...KKWWWWWWKK...","....KKKKKKKK...."],"coin-coffer":["................","....KK....KK....","...KYYK..KYYK...","..KKYYKKKKYYKK..",".KBBBBBBBBBBBBK.",".KBBKBBBBBBKBBK.","KBBBBBBBBBBBBBBK","KBBKWWKBBKWWKBBK","KBBKWKKBBKKWKBBK","KBBBBBBBBBBBBBBK","KBBBBKKKKKKBBBBK",".KBBBBBBBBBBBBK.","..KKBBBBBBBBKK..","...KKBBBBBBKK...",".....KKKKKK.....","................"],"fish-bone":["................","................","....KKKKKK......","..KKWWWWWWKK....",".KWWKWWWWKWWK...",".KWWWWWWWWWWKKK.","..KKWWKKWWKWWWWK","....KKKKKKKWWWWK","..KKWWKKWWKWWWWK",".KWWWWWWWWWWKKK.",".KWWKWWWWKWWK...","..KKWWWWWWKK....","....KKKKKK......","................","................","................"],"dolphin":["................","................",".......KK.......","......KNK.......","K.....KNK.......","KK..KKNCNKKKK...",".KKKNNCCCNNNCK..",".KCCCCCCCCCCWCKK",".KCCCCCCCCSSCCK.",".KKKSSSSCSKKKK..","KK..KKKKSK......","K.......KK......","........K.......","................",".NSS............","................"],"cataquack":["................","..........YY....",".........YYYY...","..........GG....",".......KKGG.....","....KKKYYKK.....","..KKYYYYYYYK....",".KYYYYYYYYYYK...",".KYYKWWKKWWK....",".KYYKWWKKWWK....",".KYYYYOOOYYK....",".KYYYYYYYYYK....","..KKYYYYYKK.....","...KKKKKK.......","..KKK..KKK......","..KK....KK......"],"swoop":["................",".....K....K.....","....KPK..KPK....",".....KPKKPK.....",".KKKKPWPPWPKKKK.","KPPPPPNPPNPPPPPK","KPPPNNPPPPNNPPPK","KPKNKNNPPNNKNKPK","KK.K.KPPPPK.K.KK",".K.K.KPPPPK.K.K.","......KPPK......","......KPPK......","......KKKK......","......K..K......","................","................"]});
  function pix(id){var rows=PIX[id];if(!rows)return '';var out='<g transform="scale(8)">',y,x,c,run;
   for(y=0;y<rows.length;y++){var row=rows[y];x=0;
    while(x<row.length){c=row.charAt(x);if(c==='.'){x++;continue;}run=1;while(x+run<row.length&&row.charAt(x+run)===c)run++;
     out+='<rect x="'+x+'" y="'+y+'" width="'+run+'" height="1" fill="'+PIXPAL[c]+'"/>';x+=run;}}
   return out+'</g>';}
  function runeArt(v,a){
    var glyph={rune_ember:'M64 28Q80 48 72 64Q88 62 86 78Q80 96 64 98Q48 96 42 78Q40 62 56 64Q48 48 64 28Z',rune_tide:'M36 46Q50 34 64 46T92 46M36 64Q50 52 64 64T92 64M36 82Q50 70 64 82T92 82',rune_ward:'M64 26L92 42V68Q88 88 64 100Q40 88 36 68V42ZM64 42V84M52 60H76',rune_echo:'M64 64m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M64 42a22 22 0 1 0 0 44M64 28a36 36 0 1 0 0 72',rune_prism:'M64 26L94 78H34ZM64 26V78M64 78L50 92M64 78L78 92M64 78V98',rune_forge:'M38 82H90M46 82L56 56H76L82 82M64 56V34M48 40L56 48M80 40L72 48M60 32H68'}[v]||'M64 30V98M44 46L64 30L84 46M48 64H80';
    return circle(64,64,44,'none',a,2.5)+circle(64,64,37,'none','#e9dcc033',1.2)+path(glyph,'none',a,6.5)+circle(64,64,5,'#fff3d0',null,0,'opacity=".85"');
  }
  function fusedArt(v,a){
    var base=circle(64,64,40,'url(#violet)',ink,2.5)+circle(64,64,32,'url(#paper)',ink,1.6)+circle(43,64,20,'url(#gold)',ink,2)+circle(85,64,20,'url(#gold)',ink,2)+circle(43,64,13,'url(#paper)',ink,1.2)+circle(85,64,13,'url(#paper)',ink,1.2);
    var core={gilded:'M64 38l7 18 19 1-15 12 5 19-16-11-16 11 5-19-15-12 19-1Z',carnival:'M46 78Q42 54 64 44Q86 54 82 78L72 70 64 82 56 70Z',chips:'M48 82V50h32v32ZM42 90h44M54 42h20',zen:'M34 88L56 46l10 16 12-22 20 48Z',parity:'M64 34l26 15v30L64 94 38 79V49Z',grin:'M44 62q20 24 40 0M48 50h8m16 0h8',tide:'M34 74q12-18 24 0t24 0 18 0M34 88q12-18 24 0t24 0 18 0',iron:'M42 48l22-14 22 14-6 34-16 12-16-12Z',ledger:'M38 40h52v48H38ZM50 40v48M60 54h20M60 64h16M60 74h20',blood:'M46 44h36l-6 40H52ZM40 88h48M52 58h24'}[v]||'M64 40l18 24-18 24-18-24Z';
    return group(base+path(core,'none',ink,2.6)+path(core,'none',a,1.4)+star(64,26,6,'url(#gold)')+shine(99,36),'rotate(-4 64 64)');
  }
  function draw(d){var m=d.motif,a=d.accent,v=d.variant,s='',i;
    if(m==='bug-species')return bugSpecies(v,a);
    if(m.indexOf('ace-')===0){return card(64,64,53,74,-8,v,false)+path('M32 36L42 27M86 94l9-12','none','url(#gold)',3)+ribbon(44,100,39,a)+studs([[45,26,2],[88,31,2],[36,89,2],[91,96,2]],gold)+shine(96,40);}
    if(m.indexOf('red-')===0&&m!=='red-card')return faceFan(m.slice(4),Number(v),false);
    if(m.indexOf('blue-')===0&&m!=='blue-deck')return faceFan(m.slice(5),Number(v),true);
    switch(m){
      case 'jester':return jester('happy','#b55a65');
      case 'half-card':return group(rect(34,23,61,80,4,'url(#paper)',ink,2)+group(jester('happy','#ac5961'),'translate(27 20) scale(.59)')+path('M31 73L41 69 49 75 57 70 65 77 75 71 84 76 98 69V109H28Z','#182733')+path('M34 73L42 70 49 76 57 72 65 78 75 73 84 78 94 73','none','#e5cfab',2),'rotate(-9 64 64)');
      case 'stencil':return rect(30,25,66,75,4,'url(#steel)',ink,2.3)+rect(35,30,56,65,2,'none','#dce5df',1)+path('M45 50L51 39 58 48 65 37 74 47 85 39 80 57H48Z','#253a44',ink,1.5)+path('M46 61Q64 52 81 61L77 81 66 88 51 79Z','#253a44',ink,1.5)+studs([[37,34],[89,34],[37,92],[89,92]],'#5d6a6f')+group(rect(80,43,6,60,2,'url(#leather)',ink,1.5)+path('M80 43l-3-12q6-9 12 0l-3 12Z','url(#red)',ink,1.6),'rotate(25 83 71)');
      case 'four-fingers':return path('M42 100L36 76 25 62Q22 53 30 51L43 64 39 32Q38 24 45 24Q51 24 52 32L55 54 54 22Q54 13 62 15Q68 16 67 25L68 55 81 34Q85 27 92 32Q98 35 93 44L84 73 79 99Z','url(#leather)',ink,2.5)+path('M43 66L52 75M52 35l3 24m12-29 1 29m19-21-12 24M47 91h29','none','#edcda0',1.4)+rect(43,93,36,13,3,'url(#tint)',ink,1.7)+studs([[49,99],[56,99],[63,99],[70,99]],gold);
      case 'fist':return path('M43 100L36 75 29 60Q27 52 34 47L36 33Q37 28 45 29L50 32 55 25Q63 22 68 29Q77 24 83 32Q92 30 95 40L94 64 84 80 81 101Z','url(#leather)',ink,2.5)+path('M35 48l16-2 16 10q5 7-3 12L48 60 45 70M50 32v16m18-19v21m15-18v21M49 77l28 1M44 91h34','none','#e8c59c',1.8)+rect(42,94,40,13,3,'url(#steel)',ink,1.8)+circle(63,100,3,'url(#gold)',ink,1);
      case 'mime':return path('M36 52L31 36Q60 17 93 35L90 48Z','url(#black)',ink,2)+mask('sad','#a05b68')+path('M36 87L47 96 91 88 95 101 67 105 48 113 42 103 30 99Z','url(#paper)',ink,2)+path('M43 92l7 17m5-15 7 13m7-16 7 13m7-15 6 12','none','#313d46',4)+path('M44 35Q68 28 86 37','none','#9ca7ad',1.5);
      case 'credit-card':case 'gold-credit-card':return group(rect(22,36,84,57,7,m==='gold-credit-card'?'url(#gold)':'url(#blue)',ink,2.5)+rect(27,41,74,47,4,'none','#fff1ca77',1)+rect(33,48,19,17,3,'url(#gold)',ink,1.5)+path('M39 48v17m7-17v17M33 56h19','none','#8c753b',1)+path('M34 76h9m6 0h9m6 0h9m6 0h12M67 49h20m-20 5h12','none','#f4edd5',2.4)+circle(86,67,7,'#d4b36d')+circle(94,67,7,'#e8d5a2','none',0,'opacity=".65"')+shine(95,43),'rotate(-10 64 64)');
      case 'banner':return line(39,21,39,108,'url(#gold)',4)+circle(39,21,5,'url(#gold)',ink,1.5)+path('M42 29H96L84 53 97 77H43Z','url(#red)',ink,2.3)+path('M48 35H83L74 53 84 71H48Z','none','#f2c28c',1.5)+pip('diamond',62,57,.52,'url(#gold)')+path('M31 108h18','none',ink,3);
      case 'mountain':return path('M19 100L46 48 57 60 76 26 109 100Z','url(#steel)',ink,2)+path('M58 60L76 26 91 60 79 52 74 59 68 49Z','url(#paper)',ink,1.3)+path('M22 100L47 50 58 72 64 61 81 101Z','#607e87')+path('M45 53L37 73 47 67 51 76 57 69Z',pale)+path('M75 31L64 97M47 55L34 99','none','#e6dcc877',1.5)+star(36,31,8,'url(#gold)')+studs([[97,36],[26,57]],pale);
      case 'loyalty':s=group(rect(28,29,73,69,4,'url(#paper)',ink,2)+rect(34,36,61,14,2,'url(#tint)',ink,1)+line(41,42,85,42,pale,2),'rotate(-7 64 64)');for(i=0;i<6;i++)s+=circle(44+(i%3)*19,63+Math.floor(i/3)*19,6,i===5?'url(#gold)':'#c28b79',ink,1)+star(44+(i%3)*19,63+Math.floor(i/3)*19,3,pale);return s+path('M84 92l-7 16 11-3 6 6 6-21','#a95661',ink,1.3)+circle(91,91,12,'url(#red)',ink,1.7)+star(91,91,6,gold);
      case 'eight-ball':return ellipse(64,98,36,8,'#10192199')+circle(64,64,37,'url(#black)',ink,2.5)+ellipse(52,45,16,10,'#ffffff33',null,0,'transform="rotate(-28 52 45)"')+circle(72,66,17,'url(#paper)',ink,1.3)+ellipse(72,61,5,5,'none',ink,2.5)+ellipse(72,70,6,5.6,'none',ink,2.5)+path('M35 83Q30 76 31 65','none','#a0b4bd',2)+shine(37,36);
      case 'misprint':return rect(28,30,69,68,3,'url(#paper)',ink,2)+group(mask('happy','#c24f83'),'translate(6 3) scale(.85)')+path('M39 40L83 87M33 71L73 33','none','#38b5cd',4,'opacity=".7"')+path('M47 32L92 77M38 84L82 42','none','#d95c9a',4,'opacity=".65"')+group(rect(22,89,85,12,4,'url(#steel)',ink,2)+circle(31,95,4,'#5f7d8a')+circle(97,95,4,'#ba698b'),'rotate(-9 64 95)');
      case 'chaos':return group(jester('sinister','#904d73'),'rotate(-8 64 64)')+path('M39 41Q39 14 49 21L63 33 72 12 84 26 100 23 91 44','none','#c4a7df',4)+circle(52,58,7,'url(#gold)',ink,1.5)+path('M47 58h10m-5-5v10','none',ink,1.3)+circle(77,56,6,'url(#blue)',ink,1.5)+star(77,56,3,pale);
      case 'nautilus':return path('M97 67Q98 37 74 27Q45 16 29 42Q14 66 35 88Q55 109 78 94L98 85 84 72Z','url(#shell)',ink,2.5)+path('M85 73Q98 52 76 39Q50 23 35 46Q21 68 42 82Q59 95 75 78Q89 62 74 51Q58 38 47 53Q35 68 49 75Q61 84 68 71Q75 60 65 57Q56 54 53 63Q52 70 60 69','none','#986845',2.5)+path('M34 39l12 7m-18 4 14 6m-16 5 14 3m-11 11 14-3m-6 13 11-9m0 17 7-13m5 16 1-13m12 10-5-13m15 8-9-11M57 26l3 12m12-10-3 13m17-5-8 10m17 6-11 4','none','#edc79a',2)+path('M78 78l19 8-18 8Z','#74513d',ink,1.2)+shine(39,29);
      case 'steel-mask':return mask('happy','#526b7d')+path('M41 41L54 36 64 44 78 36 88 43M64 44V88M43 67L60 75 85 65','none','#869aa4',2.2)+studs([[44,44,2],[83,44,2],[48,73,2],[79,73,2],[63,89,2]],gold)+path('M47 46l9-4m16 0 9 3','none',pale,2.5)+ribbon(43,99,42,'#6e8591');
      case 'scary-mask':return path('M37 32Q66 16 94 35L86 84 64 104 40 82Z','url(#wood)',ink,2.5)+path('M41 42L59 52 45 61ZM86 42L68 52 82 61Z',ink)+path('M63 51l-8 23h15Z','#b98459',ink,1.3)+path('M46 78Q64 65 83 77L75 94 52 91Z',ink)+path('M51 77l4 9 7-10 6 12 6-10 5 1','none','#f0d4a0',2)+path('M47 36l3 7m30-7-3 7M43 64l4 7m35-7-3 7M60 28l-1 15','none','#e8bf89',1.5);
      case 'mobile':return rect(37,99,54,8,2,'url(#steel)',ink,2)+line(64,40,64,98,'url(#gold)',3)+line(32,40,96,40,'url(#gold)',3)+line(38,40,38,55,ink,2)+line(88,40,88,65,ink,2)+circle(38,68,14,'url(#red)',ink,2)+path('M74 91L88 62 103 91Z','url(#blue)',ink,2)+path('M50 35L65 15 79 35Z','url(#gold)',ink,2)+rect(55,58,19,24,3,'url(#green)',ink,1.8)+line(64,40,64,58,ink,1.5)+shine(30,32);
      case 'hourglass':s=path('M42 30Q38 47 56 60V68Q39 80 42 98H86Q89 80 72 68V60Q90 47 86 30Z','url(#glass)',ink,2)+path('M46 38H82Q78 51 65 58Q51 51 46 38Z','#d3b078')+path('M46 92Q50 79 65 74Q79 82 82 92Z','#d3b078')+line(65,59,65,76,gold,1.8)+rect(35,24,58,10,3,'url(#gold)',ink,2)+rect(35,96,58,10,3,'url(#gold)',ink,2)+line(39,34,39,97,'url(#wood)',4)+line(89,34,89,97,'url(#wood)',4)+line(48,42,48,50,pale,2);return s+coin(93,96,10)+coin(27,97,8);
      case 'hacksaw':return path('M30 88L38 29Q39 23 47 23H91Q99 23 100 33L103 56 92 59 88 36H50L42 89Z','url(#red)',ink,2.5)+path('M44 34L36 81M50 29H84','none','#f0c1a1',2)+path('M39 87H101V94H38Z','url(#steel)',ink,1.7)+path('M40 94l3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4 3 4 3-4','none','#bdc7bd',1.4)+group(rect(23,99,66,9,1,'url(#wood)',ink,1.6)+line(28,103,80,103,'#edcba6',1),'rotate(-18 55 103)');
      case 'rock-face':return path('M31 49L46 27 79 22 99 50 91 90 66 105 36 90 24 68Z','url(#stone)',ink,2.5)+path('M42 31L51 49 29 61M79 25L73 48 96 56M37 89L48 75 67 103M92 86L78 74','none','#c9c7b4',1.6)+path('M40 55l17-4m15 0 14 5M63 50l-8 21 14 1M47 82q17-10 32-2','none','#4f5d5c',3)+path('M35 42l6-8m43 4 7 11','none','#ece8cd',3)+studs([[38,78],[73,91],[81,62]],'#757d72');
      case 'single-banana':return banana(false);
      case 'banana-bunch':return banana(true)+shine(94,49);
      case 'even-scales':case 'odd-scales':var odd=m==='odd-scales';s=rect(40,100,49,7,3,'url(#gold)',ink,1.7)+path('M52 100L64 84 78 100Z','url(#gold)',ink,1.7)+line(64,27,64,95,'url(#gold)',4)+circle(64,27,5,'url(#gold)',ink,1.6)+group(line(29,43,99,43,'url(#steel)',3)+path('M33 44L22 72H47ZM94 44L82 72H108Z','none','#d7cbaa',1.6)+path('M20 73Q34 92 49 73ZM80 73Q94 92 110 73Z','url(#gold)',ink,1.7),'rotate('+(odd?12:0)+' 64 43)');return s+coin(34,68,7)+(odd?coin(90,75,8)+coin(102,75,6):coin(94,68,7));
      case 'scholar':return path('M24 77Q45 68 64 79Q83 67 105 77V102Q84 92 64 104Q44 93 24 102Z','url(#leather)',ink,2)+path('M28 75Q45 67 64 76Q83 66 100 74V96Q80 88 64 99Q46 90 28 97Z','url(#paper)',ink,1.6)+path('M64 77v22m-29-18 21 2m-21 5 21 1m18-6 18-3m-18 11 18-4','none','#a89578',1.2)+path('M28 38L65 22 103 39 64 57Z','url(#black)',ink,2.3)+path('M43 47v19q21 13 43-1V48','url(#tint)',ink,2)+path('M99 40v27l-4 13 9-1-3-12','none',gold,2.5)+circle(65,38,3,gold);
      case 'business-card':return group(rect(21,37,86,55,5,'url(#paper)',ink,2.3)+rect(27,43,74,43,2,'none','#b9a77f',1)+circle(43,60,12,'url(#tint)',ink,1)+circle(43,56,4,'url(#paper)')+path('M36 66q7-13 14 0Z','url(#paper)')+path('M64 51h27m-27 7h20m-20 13h27m-27 5h15','none','#708987',2)+line(30,80,52,80,gold,2),'rotate(-8 64 64)');
      case 'supernova':return circle(64,63,33,'#c4855a33')+path('M64 17L72 46 99 25 83 54 113 64 82 72 99 103 72 84 64 115 55 84 27 102 43 72 15 63 44 55 27 25 56 44Z','url(#fire)',ink,1.7)+circle(64,63,21,'url(#gold)',ink,2)+circle(60,58,11,'#fff0b4')+path('M48 61q10-19 27-6M53 76q17 9 25-7','none','#f9d586',3)+studs([[31,36,2],[100,86,2],[36,92,1],[87,19,1]],pale);
      case 'bus':return rect(23,35,83,57,10,'url(#gold)',ink,2.5)+rect(30,42,66,23,4,'url(#glass)',ink,1.5)+path('M46 42v23m18-23v23m18-23v23','none',ink,2)+rect(30,70,22,14,2,'url(#paper)',ink,1.5)+rect(65,70,28,14,2,'url(#red)',ink,1.5)+path('M25 66h78M57 69v18','none','#a87537',2)+circle(39,92,10,'url(#black)',ink,2)+circle(39,92,4,'url(#steel)')+circle(89,92,10,'url(#black)',ink,2)+circle(89,92,4,'url(#steel)')+rect(32,29,53,8,3,'url(#paper)',ink,1.5)+circle(101,76,3,pale);
      case 'space-probe':return satellite(true);
      case 'orbital-satellite':return satellite(false);
      case 'egg':s=ellipse(64,94,40,14,'url(#wood)',ink,1.8)+path('M29 91l65 8m-60-15 64 8m-55-12 45 11m-55 4 58-12m-63 20 59-15','none','#ddc5a0',2)+path('M41 72Q37 51 51 30Q63 13 76 30Q91 49 88 72Q86 92 64 93Q43 92 41 72Z','url(#egg)',ink,2.3)+ellipse(52,48,5,12,'#fff9df88',null,0,'transform="rotate(18 52 48)"');return s+studs([[72,42,1],[77,58,1.2],[69,78,1.3],[50,68,1],[57,83,1],[81,72,1]],'#a88f6a');
      case 'burglar':return path('M32 45Q33 22 63 23Q93 21 98 46Z','url(#black)',ink,2)+path('M39 31h49m-52 8h57','none','#bfbbb0',3)+path('M29 48Q63 37 101 50L94 73 77 79 64 70 50 79 34 72Z','url(#black)',ink,2)+eye(46,60,9,'#bcb28a')+eye(83,60,9,'#bcb28a')+path('M54 84l-6 11q15 20 32 1l-7-12Z','url(#leather)',ink,1.8)+path('M52 87h25','none',gold,3)+coin(64,96,9);
      case 'blackboard':return rect(24,24,81,80,5,'url(#wood)',ink,2.5)+rect(31,31,67,65,1,'#264c48',ink,1.7)+path('M41 80L58 43 85 80ZM41 80H85M58 43V80m-3-24 10 6m-8 7 14 7','none','#d8e2cb',1.7)+circle(58,63,17,'none','#a8c2af',1.3)+rect(74,95,18,4,1,'url(#paper)')+rect(38,96,20,6,1,'#514e3d',ink,1);
      case 'running-shoe':return path('M23 78L29 50Q33 42 44 51L55 64 74 71 99 74Q111 78 106 91H25Z','url(#red)',ink,2.5)+path('M26 84Q59 93 108 84L105 96Q62 104 24 94Z','url(#paper)',ink,2)+path('M49 65l25 7-7 8-21-9Z','#f0dab8',ink,1.3)+path('M56 64l-5 8m13-6-5 8m13-5-5 8M30 53l5 22m-7 15h12m6 2h10m7 0h10m7-1h11m7-1h7','none','#ba9678',1.5)+path('M53 63q-17-17-18-8q-2 9 18 8q13-15 17-7q2 7-17 7','none',pale,2)+shine(89,53);
      case 'ice-cream':return path('M42 67H88L65 111Z','url(#wood)',ink,2.2)+path('M47 73l24 25m-18-25 22 17m-30-7 20 21m17-31-24 25m18-25-22 17m30-7-19 21','none','#edc595',1.3)+circle(49,59,18,'url(#pink)',ink,1.7)+circle(79,59,18,'url(#green)',ink,1.7)+circle(63,41,21,'url(#egg)',ink,2)+path('M47 48q13-19 28-5M36 64q5-10 13-9m21 4q11-8 20 3','none','#fff3d9',2.7)+path('M51 65q-4 24 5 19q6-4 4-17','url(#pink)',ink,1.1)+circle(70,26,5,'url(#red)',ink,1.2)+line(70,22,74,17,'#608454',1.8);
      case 'dna':s=path('M40 22C99 39 21 85 84 107M84 22C20 41 101 86 40 107','none',ink,8)+path('M40 22C99 39 21 85 84 107','none','#75c3d0',5)+path('M84 22C20 41 101 86 40 107','none','#dba370',5);for(i=0;i<9;i++){var yy=28+i*9,dx=Math.cos(i*.68)*17;s+=line(62-dx,yy,62+dx,yy,'#d4dbbf',3)+circle(62-dx,yy,3,'#8ed1da',ink,1)+circle(62+dx,yy,3,'#e2ae7b',ink,1);}return s+shine(93,32);
      case 'water-splash':return path('M26 86L32 62 46 76 41 37 59 63 67 25 75 63 98 41 88 78 108 69 100 93Q64 114 26 93Z','url(#blue)',ink,2.3)+ellipse(65,92,40,14,'url(#glass)',ink,1.5)+ellipse(65,92,24,6,'none','#d6f2e5',2)+path('M38 83l-1-10m17 1-4-19m19 14-1-22m16 35 6-18','none','#c2e8e5',2.2)+path('M25 45q-10 13 0 15q11-2 0-15ZM100 25q-10 13 0 16q10-2 0-16Z','url(#blue)',ink,1.4)+circle(91,97,3,pale);
      case 'blue-deck':return card(61,82,57,33,-12,'spade',true)+card(65,75,57,33,-6,'spade',true)+card(65,68,57,33,0,'spade',true)+group(mask('happy','#4b7c9e'),'translate(24 4) scale(.65)')+shine(93,39);
      case 'third-eye':return path('M33 25Q64 4 95 26M37 27L48 44m43-17L80 44','none','url(#gold)',3)+path('M64 33L98 69 64 107 30 69Z','url(#violet)',ink,2.4)+path('M64 41L89 69 64 98 39 69Z','none',gold,1.3)+eye(64,69,20,'#a79ace')+star(64,27,6,gold)+shine(94,89);
      case 'constellation':s=ellipse(64,65,43,43,'none','#c7bc9855',1)+path('M34 78L43 43 69 31 93 53 78 82 56 96 34 78 69 60 93 53M43 43L69 60 78 82','none','#d0bb85',1.8);[[34,78,5],[43,43,5],[69,31,6],[93,53,4],[78,82,6],[56,96,4],[69,60,4]].forEach(function(p){s+=star(p[0],p[1],p[2],pale)+circle(p[0],p[1],1.7,gold);});return s+planet(30,28,7,false)+circle(100,98,4,'url(#red)',ink,1);
      case 'backpack':return path('M45 32Q43 15 64 15Q85 15 84 33','none','url(#leather)',6)+rect(32,31,66,69,13,'url(#green)',ink,2.5)+path('M36 40Q64 24 94 40V60Q63 72 36 60Z','url(#tint)',ink,2)+rect(43,65,45,28,6,'url(#green)',ink,1.5)+path('M52 36v28m26-28v28','none','#eed4a4',4)+rect(48,48,9,10,1,'url(#gold)',ink,1)+rect(74,48,9,10,1,'url(#gold)',ink,1)+rect(26,41,10,45,4,'url(#paper)',ink,1.7)+path('M27 52h8m-8 20h8','none','#987b52',2)+rect(89,44,14,43,5,'url(#leather)',ink,1.7)+path('M96 47v36m-3-24h7m-7 8h7','none','#e2be8b',1)+line(48,72,82,72,gold,1.5);
      case 'faceless-mask':return path('M31 93L34 43Q36 14 64 17Q94 18 96 46L99 96Z','url(#black)',ink,2.4)+path('M41 38Q64 23 86 39L83 72Q76 94 64 99Q49 91 43 72Z','url(#paper)',ink,2)+path('M46 44Q50 35 61 35M47 50l2 18M73 84l7-15','none','#fff7e0',2.5)+path('M58 93q8 4 14-1','none','#c7ad87',1.5);
      case 'green-mask':return jester('happy','#517e5c')+path('M28 103Q17 76 34 59Q23 37 35 21M99 105Q111 85 99 69','none','#78a77a',3)+path('M30 85q-14-7-13-18q14 0 16 11M31 45q-14-4-11-14q14 1 14 9M100 84q13-7 11-17q-13 3-13 10','url(#green)',ink,1.3);
      case 'orbitals':return ellipse(63,65,47,20,'none','#a7c3dd',3,'transform="rotate(-38 63 65)"')+ellipse(63,65,47,20,'none','#d7af8c',3,'transform="rotate(38 63 65)"')+card(64,64,32,45,0,'spade',false)+circle(29,88,7,'url(#blue)',ink,1.5)+circle(98,89,7,'url(#gold)',ink,1.5)+circle(96,42,6,'url(#violet)',ink,1.5)+shine(39,27);
      case 'clipboard':s=rect(31,25,67,82,4,'url(#wood)',ink,2)+rect(36,30,57,70,2,'url(#paper)',ink,1.5)+rect(48,22,33,13,4,'url(#steel)',ink,1.6)+circle(64,24,4,'url(#steel)',ink,1.2);for(i=0;i<3;i++){s+=rect(44,43+i*17,10,10,1,'none','#9c9f85',1.3)+line(62,47+i*17,83,47+i*17,'#889b8c',2)+line(62,52+i*17,77,52+i*17,'#c2b597',1.3);if(i<2)s+=path('M45 '+(47+i*17)+'l3 3 7-8','none','#648f6a',2);}return s+group(rect(90,47,6,55,1,'url(#gold)',ink,1.2)+path('M90 102l3 9 3-9Z','url(#wood)',ink,1),'rotate(16 93 74)');
      case 'card-blade':return card(45,61,35,53,-18,'club',false)+card(65,61,35,53,0,'heart',false)+card(83,65,35,53,18,'spade',false)+group(path('M60 33L68 37 67 97 62 108 57 97 56 37Z','url(#steel)',ink,2)+path('M62 42v55','none',pale,1.5)+rect(49,35,27,5,2,'url(#gold)',ink,1.3)+rect(58,18,8,17,2,'url(#leather)',ink,1.4),'rotate(43 63 65)');
      case 'red-card':return path('M26 64Q62 55 100 66V104H28Z','url(#leather)',ink,2.2)+group(rect(41,22,44,68,4,'url(#red)',ink,2.2)+rect(46,27,34,58,2,'none','#f7b698',1)+shine(72,38),'rotate(-9 64 56)')+path('M29 78q35-10 68 0v24H29Z','url(#leather)',ink,2)+path('M34 84q28-8 57 0m-56 14h54','none','#dbb17f',1.5);
      case 'madness-mask':return mask('sinister','#8d537a')+path('M62 32L58 46 68 58 58 71 65 91','none',ink,2)+path('M47 55q-7 9 4 9q10-2 2-9q-5-4-6 3M73 54q-6 10 5 10q9-2 2-9q-5-3-7 3','none','#815e8b',1.6)+path('M40 40l-9-12m54 12 13-13m-9 54 12 6m-61-1-10 6','none','#c6a5d5',2.5)+ribbon(41,102,45,'#8d668e');
      case 'cube':return path('M29 46L65 24 100 44 99 87 64 108 29 86Z','url(#blue)',ink,2.4)+path('M29 46L64 67 100 44M64 67V108','none','#253a4a',2)+path('M35 48L65 31 93 46 63 61Z','#b6caca66')+group(mask('happy','#4a768f'),'translate(34 37) scale(.42)')+path('M73 78l16-9v14l-16 9Z','none','#d0dfd0',2)+shine(43,28);
      case 'seance':return path('M35 102Q64 90 94 102Z','url(#wood)',ink,2)+circle(65,61,28,'url(#violet)',ink,2)+path('M48 47q12-16 25-5M53 79q15 7 25-6','none','#e7d8e4',2.5)+path('M47 61q17-21 34 0q-8 20-17 10q-7 10-17-10Z','#eee7da55')+circle(57,60,2,pale)+circle(72,60,2,pale)+path('M48 90l5-10m25 0 4 10','none',gold,3)+rect(24,67,11,31,2,'url(#paper)',ink,1.7)+rect(96,63,10,35,2,'url(#paper)',ink,1.7)+path('M28 64q-9-10 1-22q12 13 0 22ZM101 59q-9-9 0-20q11 11 0 20Z','url(#fire)',ink,1.2)+path('M37 29q-7-10 4-16m48 22q9-9 2-17','none','#c5bac8',1.4);
      case 'mask-duet':return group(jester('happy','#ab6170'),'translate(-2 8) rotate(-19 43 56) scale(.7)')+group(jester('sinister','#66869a'),'translate(45 10) rotate(18 43 56) scale(.7)');
      case 'vampire':return path('M23 49L49 62 64 43 80 61 106 46 91 89 64 111 36 91Z','url(#red)',ink,2.4)+path('M31 58L54 76 63 105 44 87ZM99 56L75 76 66 105 87 85Z','url(#black)',ink,1.5)+group(mask('sinister','#9e435c'),'translate(17 1) scale(.74)')+path('M54 64l3 11 4-10m9 0 4 10 3-11','url(#paper)',ink,1.1)+path('M45 28Q65 11 85 29L75 37 65 29 55 38Z','url(#black)',ink,1.7)+circle(65,94,5,'url(#red)',gold,1);
      case 'shortcut':return path('M17 102L39 44 58 64 81 32 112 102Z','url(#stone)',ink,2)+path('M24 101Q69 100 44 82Q30 71 61 67Q83 61 71 50Q62 44 81 35','none','#d8c59e',6)+path('M38 65L85 68M37 71L86 74','none','#ba8f5e',2)+path('M38 64v12m10-10v11m10-10v11m10-10v11m10-10v11m8-11v11','none','#4b5751',1.5)+path('M37 61Q63 71 87 64','none','#e3c79a',1.5)+star(33,29,5,gold);
      case 'hologram':return ellipse(64,101,37,9,'url(#steel)',ink,2)+ellipse(64,98,24,4,'#7ed1d2')+path('M37 96L48 48 80 48 92 96Z','#86e1df22')+path('M49 53Q41 40 52 30Q64 19 77 31Q88 41 78 54L74 66 87 80H42L56 66Z','url(#glass)',ink,2)+path('M51 40H79M48 48H80M52 56H76M56 64H73M49 73H80','none','#beeee3',1.2)+path('M64 29V78m-9-41 9 10 10-9m-21 16 11-7 11 7','none','#7ca2a9',1.4)+line(40,88,88,88,'#aff4e3',1.4);
      case 'vagabond':return path('M28 75L35 41Q40 34 49 39L65 53 84 32 95 71Z','url(#leather)',ink,2.3)+ellipse(61,77,46,13,'url(#leather)',ink,2.2)+path('M37 67Q63 74 91 64','none','#edc89b',4)+rect(47,43,14,17,1,'url(#paper)',ink,1.2,'transform="rotate(-17 54 52)"')+path('M50 44v16m-4-6h15','none','#8b735b',1)+line(29,105,95,24,'url(#wood)',4)+path('M87 44Q108 38 110 56L100 78Q82 75 80 63Z','url(#tint)',ink,2)+path('M92 43l8-8-1 12m-7-4 7 8','none',pale,1.5);
      case 'baron':return ellipse(64,95,43,13,'url(#red)',ink,2)+path('M27 91Q64 82 102 91L96 102H32Z','url(#red)',ink,1.6)+crown(31,32,68)+path('M39 71h51','none','#fff3a6',2)+studs([[45,67,2],[56,67,2],[68,67,2],[80,67,2]],'#9d4b69')+shine(93,35);
      case 'cloud-nine':s=path('M30 73Q13 65 24 49Q31 39 44 44Q48 24 67 30Q81 25 89 43Q109 43 108 60Q113 76 95 79H32Z','url(#cloud)',ink,2.3)+path('M29 51q10-7 18 0m11-14q15-5 22 8m11 5q9-2 11 7','none',pale,3);for(i=0;i<9;i++){s+=path('M'+(35+(i%5)*14)+' '+(87+Math.floor(i/5)*13)+'l-3 6q3 5 6 0Z','url(#gold)',ink,1);}return s;
      case 'rocket':return path('M47 71L31 83 32 101 53 87M80 71L97 84 96 102 76 87','url(#red)',ink,2)+path('M53 87Q46 105 62 116Q80 102 75 87Z','url(#fire)',ink,1.5)+path('M63 18Q87 39 83 75L76 91H51L44 75Q41 41 63 18Z','url(#paper)',ink,2.5)+path('M63 18Q51 31 48 40H79Q75 28 63 18Z','url(#red)',ink,1.7)+circle(64,57,14,'url(#steel)',ink,1.7)+circle(64,57,9,'url(#blue)',ink,1.5)+path('M59 52l6-3m-14 32h25','none',pale,2)+rect(51,85,26,7,2,'url(#steel)',ink,1.5)+studs([[49,70],[79,70]],gold);
      case 'midas-mask':return mask('happy','#98722d')+path('M39 36L48 26 64 31 79 26 90 36 83 42 65 38 46 43Z','url(#gold)',ink,1.7)+pip('diamond',65,47,.35,'#58a79e')+path('M44 48l-4 23 9 15M84 48l3 23-9 15M58 58l-3 11m14-11 4 11','none','#edcf79',3)+studs([[46,45],[82,45],[50,81],[78,81]],'#80bbb1')+ribbon(45,102,39,'#b18a42');
      case 'luchador':return path('M35 48Q37 21 64 20Q94 22 95 50L90 86 74 104H54L37 85Z','url(#blue)',ink,2.5)+path('M46 34L57 52 48 65 34 59M82 34L71 52 80 65 95 59','url(#paper)',ink,1.6)+eye(48,55,9,'#a18a60')+eye(80,55,9,'#a18a60')+path('M57 69l-4 17 11-6 11 6-4-17M59 27l5 20 5-20','url(#gold)',ink,1.3)+path('M54 92h20m-15-4v11m5-11v11m5-11v11','none',pale,1.5)+studs([[40,75],[89,75],[48,88],[80,88]],gold);
      case 'photograph':return group(rect(28,24,72,82,2,'url(#paper)',ink,2.2)+rect(34,31,60,55,1,'url(#blue)',ink,1.2)+circle(77,46,9,'url(#gold)')+path('M34 86L51 53 68 74 81 58 94 86Z','url(#green)',ink,1.3)+path('M44 82L52 64 60 80','none','#b6d0b2',2)+line(48,96,81,96,'#baa88c',1.4)+rect(58,18,15,14,3,'url(#steel)',ink,1.5),'rotate(8 64 64)');
      case 'gift':return rect(30,48,68,54,4,'url(#green)',ink,2.4)+rect(26,40,76,16,3,'url(#tint)',ink,2)+rect(58,41,13,61,1,'url(#gold)',ink,1.2)+path('M62 40Q26 44 34 24Q42 12 62 40Q81 9 94 26Q104 43 66 40Z','url(#gold)',ink,2)+path('M58 35Q44 22 40 29q-1 9 18 6M70 35q16-15 18-6q2 10-18 6','none','#fff0a8',2)+path('M32 61v33m7-48h48','none','#d3e2bd88',2)+shine(91,72);
      case 'bean':return path('M38 38Q67 17 86 35Q105 51 84 70Q71 78 79 91Q86 102 66 106Q34 110 26 83Q18 58 38 38Z','url(#black)',ink,2.6)+path('M72 34Q41 47 54 69Q69 86 61 101','none','#d2c7a6',5)+path('M72 35Q45 47 57 68Q74 87 64 102','none','#827b62',1.7)+path('M36 50q-11 15-4 26M82 42q9 6 4 15','none','#93a9a4',3)+ellipse(42,88,7,4,'#96a59c33');
      case 'erosion':return path('M23 101L30 47 44 28H87L101 47 108 101H83L80 70Q65 46 48 72L45 101Z','url(#clay)',ink,2.3)+path('M33 43h61m-67 13h25m25 0h24m-74 15h20m36 0h20m-77 16h20m36 0h24m-70-50h45','none','#ecc59c',2)+path('M38 30l8 8m31-8 7 8m-55 59 13-4m48-10 13 5','none','#9c704d',1.5)+path('M49 103q18-18 35 0','none','#c8bd97',4)+studs([[31,104,3],[95,104,3],[58,104,2]],'#bf9d74');
      case 'parking':return path('M22 76L31 57 50 54 62 71 85 76V94H21Z','url(#blue)',ink,2)+path('M34 60h13l9 12H28Z','url(#glass)',ink,1.4)+circle(34,93,9,'url(#black)',ink,1.5)+circle(34,93,3,'url(#steel)')+circle(74,93,9,'url(#black)',ink,1.5)+circle(74,93,3,'url(#steel)')+line(93,48,93,105,'url(#steel)',4)+rect(77,23,32,32,4,'url(#paper)',ink,2)+rect(81,27,24,24,2,'url(#blue)',ink,1)+path('M89 46V32h8q6 7-1 9h-7','none',pale,3)+line(42,77,58,77,pale,1.5);
      case 'envelope':return group(rect(23,39,82,53,4,'url(#paper)',ink,2.3)+path('M25 42L64 72 103 42M26 88L52 64m50 24L77 64','none','#ac9476',1.8)+circle(65,70,10,'url(#red)',ink,1.5)+star(65,70,5,gold)+rect(87,45,11,13,1,'none','#7b9b93',1.5),'rotate(-7 64 64)')+coin(89,96,11)+coin(105,96,8);
      case 'crescent-moon':return path('M83 24Q41 21 34 57Q27 95 65 106Q91 112 105 86Q68 94 56 64Q45 36 83 24Z','url(#moon)',ink,2.4)+path('M74 28Q47 33 43 55Q34 84 60 98','none','#f4f1d7',3)+circle(43,68,5,'#899ba2','#d2ded9',1)+circle(55,88,4,'#899ba2','#d2ded9',1)+circle(55,43,3,'#a4b2b2')+circle(70,99,3,'#8d9fa4')+star(87,49,7,gold)+star(105,31,4,pale)+circle(94,69,2,pale)+star(27,32,4,pale);
      case 'mushroom':return path('M55 62Q61 82 47 102Q65 111 84 102Q71 79 75 61Z','url(#paper)',ink,2)+path('M26 65Q28 28 64 24Q100 27 104 65Q65 82 26 65Z','url(#red)',ink,2.5)+ellipse(64,65,38,10,'url(#shell)',ink,1.5)+path('M36 65l21 4m35-5-20 6m-8-36q-18-3-27 17','none','#f9dec4',2.5)+ellipse(52,43,7,5,pale)+ellipse(79,48,8,5,pale)+ellipse(36,58,4,3,pale)+ellipse(92,60,4,3,pale)+path('M61 80l-4 19m10-16 4 15','none','#ccb18b',1.5)+shine(96,27);
      case 'crystal-ball':return path('M36 104Q38 91 48 87H81Q91 90 95 104Z','url(#gold)',ink,2)+circle(65,57,35,'url(#violet)',ink,2.4)+path('M42 44q12-20 31-11M40 51l-1 9','none','#f1e5df',3)+path('M45 68Q65 47 88 64Q72 86 45 68Z','#c6bfd955')+star(66,61,12,'#efdbb0')+circle(79,44,3,pale)+path('M46 92l-2 10m12-10v10m20-10v10m10-10 2 10','none','#8a673b',1.5);
      case 'juggling':s=path('M29 99l4-21q1-5 5-4l5 15 12-7q6-3 9 3L47 105ZM99 99l-4-21q-1-5-5-4l-5 15-12-7q-6-3-9 3L81 105Z','url(#paper)',ink,2);[[34,51,12,'red'],[62,29,13,'gold'],[93,48,12,'blue'],[49,65,9,'green'],[77,70,9,'violet']].forEach(function(p){s+=circle(p[0],p[1],p[2],'url(#'+p[3]+')',ink,1.8)+ellipse(p[0]-3,p[1]-4,p[2]*.35,p[2]*.22,'#fff3d888');});return s+path('M30 33q5-10 13-14m50 3q7 6 10 15','none','#d4c5a177',1.5);
      case 'tankard':return path('M87 45Q110 40 111 64Q112 91 88 85V75Q101 80 101 64Q101 51 89 55Z','url(#gold)',ink,2)+path('M32 39H89L86 102Q60 113 36 101Z','url(#gold)',ink,2.4)+path('M43 54L45 94m15-40v44m17-44-2 42','none','#fff0b4',4)+path('M31 47Q16 34 33 27Q36 15 50 23Q60 14 70 24Q90 17 94 32Q110 45 88 49Q75 42 64 49Q49 42 31 47Z','url(#cloud)',ink,2)+path('M35 48v17q7 9 10-1V48','url(#cloud)',ink,1.2)+studs([[55,30,2],[77,35,2]],'#cbbd9c');
      case 'stone-mask':return mask('sad','#74877c')+path('M45 38L52 47 48 57 55 63 49 77M75 36L70 47 76 58 72 66 80 82M64 80l-6 10','none','#7e908a',2)+path('M43 48l5-3m30 1 5 2','none',pale,1.5)+studs([[53,38],[81,75],[54,83]],'#9dafa6')+rect(44,98,41,8,2,'url(#stone)',ink,1.5);
      case 'golden-mask':return coin(37,97,12)+coin(64,102,13)+coin(92,97,12)+group(mask('happy','#9d782e'),'translate(14 -1) scale(.8)')+path('M45 32Q64 16 84 33L76 43 64 38 53 43Z','url(#gold)',ink,1.7)+shine(94,47);
      case 'lucky-cat':return path('M42 66Q32 49 39 26L54 38Q66 33 78 38L92 25Q100 48 86 68L91 92Q91 109 65 110Q36 108 37 92Z','url(#paper)',ink,2.4)+path('M41 38l9 5-9 7ZM85 39l-7 5 10 5Z','#d7998d')+path('M46 54q5-6 10-1m16 0q5-6 10 0','none',ink,2)+path('M61 62l4 3 5-3M65 65v5m0 0q-6 4-10-1m10 1q5 4 10-1','none','#a37369',1.5)+path('M46 74q19 10 38 0','none','#b85259',5)+circle(65,81,5,'url(#gold)',ink,1.2)+path('M39 83Q17 72 26 57Q36 50 42 64L40 92','url(#paper)',ink,2)+path('M27 61l12 1m-12 5h12','none','#b6a68c',1)+coin(72,96,13)+path('M40 99h13m32 1h6','none','#b3a48c',1.3);
      case 'baseball':return group(rect(30,21,65,87,3,'url(#paper)',ink,2)+rect(36,28,53,61,2,'url(#blue)',ink,1.5)+path('M53 81l8-23-5-14 15-6 7 16-8 9 7 18M60 53L44 63m27-20 14-9','none','#eae1ca',5)+circle(64,36,7,'url(#paper)',ink,1.2)+rect(41,94,43,6,1,'url(#red)'),'rotate(-8 64 64)')+circle(88,88,20,'url(#paper)',ink,2)+path('M75 74q15 11 2 29m20-31q-14 12 0 32','none','#a95c5d',1.5)+path('M76 80l6 1m-3 5 5 1m-5 5 4 2m-7 4 5 2m13-20 6-1m-8 6 6-1m-6 7 6 1m-6 4 5 2','none','#a95c5d',1.2);
      case 'bull':return path('M38 50Q18 48 21 25Q28 40 45 36M86 50Q110 48 107 24Q99 40 82 36','url(#paper)',ink,2.4)+path('M37 45L49 32 79 32 92 46 84 77 76 97H51L43 78Z','url(#leather)',ink,2.5)+path('M37 46L23 43 28 58 42 62M90 46l15-3-6 17-13 3','url(#wood)',ink,1.7)+path('M46 51l14 7-14 4m36-11-14 7 14 4','url(#black)',ink,1.3)+path('M48 80Q65 70 81 80L79 94Q65 105 49 94Z','url(#wood)',ink,1.8)+ellipse(55,85,3,4,ink)+ellipse(74,85,3,4,ink)+path('M56 40L64 68 72 40','none','#dcb78b',2.2)+circle(64,96,6,'none','url(#gold)',2.5);
      case 'cola-can':return ellipse(64,28,25,8,'url(#steel)',ink,2)+path('M39 29V96Q64 110 89 96V29Z','url(#red)',ink,2.3)+ellipse(64,96,25,8,'url(#steel)',ink,1.7)+ellipse(64,29,25,8,'url(#steel)',ink,1.7)+ellipse(64,28,10,4,'#4c6067',ink,1)+ellipse(63,27,7,3,'none','#e6e5cf',2)+path('M43 72Q64 45 86 61L84 72Q64 57 43 86Z','url(#paper)',ink,1.3)+line(46,40,46,58,'#f3c3a2',3)+studs([[75,42,1],[79,49,1],[48,88,1]],pale);
      case 'trading-cards':return card(49,63,48,70,-16,'diamond',true)+card(77,64,48,70,12,'club',false)+path('M35 24L46 20m47 78 12-9','none','#d3e3da',2)+shine(90,30)+star(37,95,5,gold);
      case 'flash-cards':return card(51,68,49,63,-12,'spade',false)+card(70,63,49,63,8,'diamond',false)+path('M74 20L46 65H64L57 107 91 54H71Z','url(#gold)',ink,2.4)+path('M74 26L52 61H69','none','#fff0b5',2);
      case 'popcorn':s=path('M35 56H94L87 108H42Z','url(#paper)',ink,2.2)+path('M40 58l7 48h9l-3-48m14 0v48h11l5-48','url(#red)',ink,1)+ellipse(64,59,30,9,'url(#paper)',ink,1.5);[[35,49],[44,35],[57,30],[72,29],[86,37],[95,49],[48,52],[63,46],[78,52],[60,62],[82,63]].forEach(function(p){s+=path('M'+p[0]+' '+(p[1]-7)+'q-10-3-8 6q-7 7 3 10q5 7 10-1q10-2 3-10q2-8-8-5Z','url(#egg)',ink,1.2)+circle(p[0]+2,p[1]+3,2,'#cfad71');});return s+ellipse(65,87,12,8,'url(#gold)',ink,1)+star(65,87,6,pale);
      case 'trousers':return path('M37 26H91L95 62 84 107H65L63 66 58 107H37L31 62Z','url(#blue)',ink,2.3)+path('M38 31H87M62 34v24l-10 7m12-31v30m-25 6-1 31m46-32-6 31M37 43q18 2 15-9m34 9q-17 2-14-9','none','#c3cfb7',1.7)+rect(37,27,54,10,1,'url(#leather)',ink,1.5)+rect(59,27,12,11,1,'url(#gold)',ink,1.2)+line(64,31,64,35,ink,1)+path('M38 101h20m8 0h18','none','#e0dbc1',2.5)+studs([[37,41],[88,41]],gold);
      case 'ramen':return path('M24 62Q30 103 64 106Q99 102 105 62Z','url(#paper)',ink,2.4)+ellipse(64,62,41,17,'url(#wood)',ink,2)+ellipse(64,60,35,12,'#d6ae67',ink,1)+path('M32 79Q64 95 97 79m-58 11q25 11 49 0','none','#658c9a',2.5)+path('M38 58q12-14 21 2q10 13 23-3m-43 5q16-11 24 1q10 10 24-6m-36-5q8-8 14 0q9 9 15 0','none','#f4dd9b',2)+ellipse(79,53,13,10,'url(#paper)',ink,1.2)+ellipse(79,53,6,5,'url(#gold)')+path('M39 54l3-11 13 2-3 13Z','url(#green)',ink,1.2)+line(43,22,98,63,'url(#wood)',3)+line(50,18,105,59,'url(#wood)',3)+path('M51 36q-7-8 0-16m15 20q7-9 1-16','none','#d7ddca',1.5);
      case 'radio':return line(80,19,83,44,ink,6)+line(79,17,83,43,'#a8b5aa',2)+rect(34,39,61,68,7,'url(#green)',ink,2.4)+rect(42,47,44,15,2,'#243a3b',ink,1.3)+path('M47 55h7m3 0h7m3 0h12','none','#a3be91',1.8)+rect(45,69,35,28,4,'url(#black)',ink,1.4)+path('M49 74h27m-27 5h27m-27 5h27m-27 5h27','none','#96a69c',1.3)+circle(86,69,3,'url(#gold)',ink,1)+rect(29,54,6,19,1,'url(#gold)',ink,1)+path('M92 24q14 9 10 23M96 19q17 11 13 29','none','#c8d8c7',1.5);
      case 'siphon':return bottle('water')+path('M58 18V12H90Q102 12 102 25V32H91V25H76V34H63','url(#steel)',ink,2)+line(89,12,99,4,ink,2)+path('M100 33q-6 9 0 12q6-3 0-12Z','url(#blue)',ink,1.2)+studs([[55,61,2],[69,56,1.5],[76,96,2]],'#e8f0db');
      case 'castle':return rect(30,53,69,50,2,'url(#stone)',ink,2)+rect(22,38,27,65,2,'url(#stone)',ink,2)+rect(80,38,27,65,2,'url(#stone)',ink,2)+path('M21 39V28H29V35H36V28H43V35H50V43M79 39V28H87V35H94V28H101V35H108V43','url(#stone)',ink,2)+path('M52 103V77Q64 60 77 77V103Z','url(#wood)',ink,1.8)+path('M37 53v14m56-14v14M29 78h17m36 0h17M32 89h15m35 0h17M54 58h21','none','#4c6062',2)+path('M65 52V19l22 7-22 10','url(#red)',ink,1.5)+path('M58 79v20m7-23v23m7-20v20','none','#d4b38a',1);
      case 'smile-badge':return circle(64,64,39,'url(#gold)',ink,2.5)+circle(64,64,34,'none','#fff0ab',1.2)+ellipse(50,56,4,7,ink)+ellipse(79,56,4,7,ink)+path('M43 72Q64 99 86 70','none',ink,4)+path('M39 45q8-12 21-13','none','#fff1b9',3)+ellipse(89,82,6,3,'#d3894d66')+shine(99,30);
      case 'campfire':return group(rect(26,92,78,12,5,'url(#wood)',ink,2)+path('M33 97h62m-57-4 7 10m28-10 6 10','none','#efd3a1',1.4),'rotate(-16 64 98)')+group(rect(26,92,78,12,5,'url(#wood)',ink,2)+ellipse(100,98,6,6,'url(#shell)',ink,1),'rotate(16 64 98)')+path('M42 91Q20 69 45 44Q42 63 53 60Q65 48 64 20Q92 41 84 62Q95 52 99 47Q109 83 80 97Z','url(#fire)',ink,2)+path('M52 91Q40 79 60 62Q60 76 70 65Q83 83 73 95Z','url(#gold)',ink,1.3)+path('M60 92q-6-9 5-17q10 10 3 18Z','#fff1ad')+studs([[39,31,2],[91,26,1.5],[101,75,1]],gold);
      case 'gold-ticket':return group(path('M24 38H104V51Q91 57 104 64V89H24V65Q37 58 24 51Z','url(#gold)',ink,2.4)+rect(34,45,60,37,3,'none','#fff1a8',1.5)+path('M81 40v5m0 5v5m0 5v5m0 5v5m0 5v5','none','#8c6a34',1.4)+star(56,63,15,'#957037')+star(56,63,11,pale),'rotate(-10 64 64)')+shine(91,31);
      case 'skull-bones':return group(path('M28 37q-9-12-12-3q-4 7 6 9l61 54q0 10 7 8q8-1 2-10L28 37Z','url(#paper)',ink,1.8),'rotate(10 64 64)')+group(path('M28 37q-9-12-12-3q-4 7 6 9l61 54q0 10 7 8q8-1 2-10L28 37Z','url(#paper)',ink,1.8),'translate(128 0) scale(-1 1) rotate(10 64 64)')+skull(false);
      case 'acrobat':return circle(65,61,41,'none',ink,6)+circle(65,61,41,'none','#d8b476',3)+line(65,20,65,9,gold,2)+circle(67,41,7,'url(#skin)',ink,1.5)+path('M66 50L58 73 78 80 92 67M59 70L42 84 30 79M66 54L85 46 95 31M65 54L45 47 37 30','none',ink,9)+path('M66 50L58 73 78 80 92 67M59 70L42 84 30 79','none','#bd6175',6)+path('M66 54L85 46 95 31M65 54L45 47 37 30','none','#e8c49b',5)+star(31,103,6,gold);
      case 'theatre-masks':return group(mask('happy','#ad6264'),'translate(-4 12) rotate(-18 56 66) scale(.78)')+group(mask('sad','#64839c'),'translate(46 2) rotate(18 56 66) scale(.78)')+path('M31 91Q25 105 42 105M99 87q13 13-3 20','none','#b98e8f',3);
      case 'pirate':return path('M26 59Q23 31 43 40Q66 15 87 40Q107 31 105 59L90 73H41Z','url(#black)',ink,2.5)+path('M31 57Q64 74 100 55M42 43Q65 25 86 43','none',gold,2)+group(skull(false),'translate(43 31) scale(.32)')+path('M34 49Q14 16 28 15Q43 17 42 43','url(#paper)',ink,1.6)+path('M26 23l12 23m-10-14 9 2','none','#b2bbae',1.2)+group(path('M28 90L91 40 86 55 35 98Z','url(#steel)',ink,1.7)+path('M25 87l13 14m-12-8-9 8','none','url(#gold)',4),'translate(10 8)');
      case 'lute':return group(path('M54 48Q31 52 30 79Q30 105 58 105Q88 103 88 78Q86 54 67 48L69 24H53Z','url(#wood)',ink,2.3)+rect(54,17,14,45,2,'url(#leather)',ink,1.5)+circle(60,74,10,'url(#black)',gold,1.4)+circle(60,74,6,'none','#c5a46d',1)+path('M56 23V94m4-71v71m4-71v71M48 94h24M50 22h-7m7 9h-7m29-9h7m-7 9h7','none','#e9d3a3',1)+path('M42 62q-9 17 2 31','none','#f2d4a4',2.5),'rotate(22 64 64)')+rose(90,100,'url(#red)');
      case 'certificate':return group(path('M31 34H91Q104 34 101 48L96 94H33Q23 94 26 82Z','url(#paper)',ink,2.2)+ellipse(31,40,7,8,'url(#shell)',ink,1.3)+path('M91 34q-10 1-7 12h16M34 94q9-2 6-13H26M46 48h32m-32 8h38m-38 7h28m-27 7h34','none','#ac9672',1.3)+path('M65 78l-6 27 12-5 9 7 1-28','url(#red)',ink,1.5)+circle(73,79,11,'url(#gold)',ink,1.5)+star(73,79,6,'#916b35'),'rotate(-9 64 64)');
      case 'paint-palette':return path('M34 34Q66 14 92 35Q118 60 94 90Q82 105 68 94Q57 85 48 102Q32 116 22 88Q12 58 34 34Z','url(#wood)',ink,2.4)+ellipse(47,78,9,12,'#1b2c33',ink,1.7)+ellipse(40,44,10,7,'url(#red)',ink,1)+ellipse(67,36,9,7,'url(#gold)',ink,1)+ellipse(88,51,9,8,'url(#green)',ink,1)+ellipse(83,75,10,8,'url(#blue)',ink,1)+group(rect(62,34,6,72,2,'url(#leather)',ink,1.3)+path('M62 34l-4-15q7-10 14 0l-4 15Z','url(#red)',ink,1.5)+rect(60,29,10,10,1,'url(#steel)',ink,1),'rotate(35 65 64)');
      case 'cassette':return group(rect(20,37,88,58,5,'url(#tint)',ink,2.3)+rect(27,43,74,30,3,'url(#paper)',ink,1.5)+circle(44,58,10,'url(#black)',ink,1.4)+circle(84,58,10,'url(#black)',ink,1.4)+circle(44,58,4,'url(#paper)')+circle(84,58,4,'url(#paper)')+rect(58,51,12,14,1,'#957452',ink,1)+path('M39 81h51l6 10H33Z','url(#black)',ink,1.3)+studs([[26,43],[102,43],[27,89],[101,89]],gold)+line(40,79,87,79,pale,1.3),'rotate(-8 64 64)');
      case 'punched-card':s=group(rect(30,22,67,85,3,'url(#paper)',ink,2.2)+rect(38,29,51,11,2,'url(#tint)',ink,1)+path('M41 48h38m-38 8h32m-32 8h38','none','#b2a183',1.3),'rotate(-6 64 64)');for(i=0;i<6;i++)s+=rect(40+(i%3)*18,73+Math.floor(i/3)*15,9,9,1,'#263c42',ink,1);return s+path('M58 86L70 85 72 101 61 105Z','url(#paper)',ink,1.3)+path('M61 89l9-1','none','#af9878',1.1);
      case 'rough-gem':return crystal('url(#gold)','diamond');
      case 'bloodstone':return crystal('url(#red)','round')+path('M45 43L54 66 82 84M73 35L67 58 88 62','none','#dfaa7177',2)+studs([[41,73,2],[75,89,2],[82,47,2]],gold);
      case 'arrowhead':return crystal('url(#stone)','arrow')+path('M61 37L47 59 59 55M67 48l12 14-12-5M58 69l-17 9m30-8 15 8','none','#d8e1d0',1.7);
      case 'onyx-geode':return path('M39 30L71 22 95 41 103 74 81 99 50 106 27 83 24 49Z','url(#stone)',ink,2.5)+path('M41 39L71 30 87 47 94 72 77 92 51 97 34 78 33 53Z','#e9dfbf',ink,1.5)+path('M45 47L68 39 81 51 86 70 73 84 54 88 42 73 41 55Z','#34484a',ink,1.3)+path('M50 52L67 47 75 55 78 69 69 77 57 78 49 69Z','#9da7a0',ink,1)+path('M57 56l10-2 4 11-8 7-8-7Z','#1c3135')+path('M41 35l-9 11m58 35-11 12','none',pale,2)+shine(92,32);
      case 'glass-mask':return mask('happy','#7da7af')+path('M39 42L65 51 88 42M64 33L65 51 49 73 64 94 81 72 65 51','none','#e2f1de',2)+path('M47 45l-2 14m35 18-8 9','none','#fff8e0',3)+path('M42 78l-6 17m54-16 8 16','none','#aad1cc',2)+shine(97,34);
      case 'top-hat':return ellipse(62,88,46,14,'url(#black)',ink,2.2)+path('M33 31L40 84Q63 96 87 83L95 31Z','url(#black)',ink,2.4)+ellipse(64,31,31,9,'url(#black)',ink,2)+path('M39 68Q64 80 89 68L87 83Q63 94 41 83Z','url(#red)',ink,1.7)+path('M41 38l5 26m-3-35q21-6 42 1','none','#9eabb033',2)+line(93,44,105,105,'url(#gold)',4)+circle(92,41,6,'url(#paper)',ink,1.5)+shine(34,26);
      case 'flower-pot':s=path('M37 76H91L84 109H44Z','url(#clay)',ink,2.3)+rect(33,72,62,13,3,'url(#clay)',ink,1.7)+path('M64 75V38M61 67L41 50M67 61L89 45M59 55L50 30','none','#63855d',3)+path('M59 69q-19-12-24-3q11 12 24 3M68 69q19-16 25-5q-9 12-25 5','url(#green)',ink,1.2);return s+rose(37,44,'url(#red)')+rose(50,27,'url(#gold)')+rose(70,35,'url(#blue)')+rose(91,43,'url(#violet)')+path('M44 90l3 13m7-13 1 12','none','#edc99c',1.5);
      case 'wee-jester':return path('M37 79L42 106Q64 116 88 106L93 79Z','url(#steel)',ink,2)+ellipse(65,79,28,8,'url(#steel)',ink,1.7)+group(jester('happy','#95637c'),'translate(29 2) scale(.57)')+path('M43 87l3 17m9-17 1 20m12-20v20m13-20-2 18','none','#798c91',1.5)+studs([[49,91],[60,94],[74,93],[84,89]],pale)+shine(98,71);
      case 'patchwork-hat':return path('M25 82Q30 41 47 26L57 63Q63 22 79 21L76 64Q103 43 104 62L97 87Z','url(#tint)',ink,2.4)+path('M28 76L38 46 54 66 48 84Z','url(#red)',ink,1.3)+path('M57 65L74 28 73 84H53Z','url(#gold)',ink,1.3)+path('M77 70L98 59 94 85H75Z','url(#blue)',ink,1.3)+path('M41 49l10 20m11-12 10-19m11 34 10-9','none','#e1c69b',1.5,'stroke-dasharray="2 3"')+ellipse(61,87,37,10,'url(#paper)',ink,1.7)+circle(47,26,6,'url(#gold)',ink,1.5)+circle(79,21,6,'url(#gold)',ink,1.5)+circle(105,61,6,'url(#gold)',ink,1.5);
      case 'six-dice':s=group(rect(26,35,44,45,7,'url(#paper)',ink,2)+path('M70 40l12-9v42l-12 7Z','url(#shell)',ink,1.5)+path('M26 35l11-8h45l-12 8Z','url(#egg)',ink,1.5),'rotate(-14 52 57)');[[37,46],[37,58],[37,70],[59,46],[59,58],[59,70]].forEach(function(p){s+=circle(p[0],p[1],3,'#34464a');});s+=group(rect(63,67,40,40,6,'url(#paper)',ink,2),'rotate(12 83 87)');[[73,77],[73,87],[73,97],[93,77],[93,87],[93,97]].forEach(function(p){s+=circle(p[0],p[1],2.8,'#34464a');});return s;
      case 'spectacles':return circle(40,64,23,'url(#glass)',ink,4)+circle(88,64,23,'url(#glass)',ink,4)+circle(40,64,23,'none','url(#gold)',2)+circle(88,64,23,'none','url(#gold)',2)+path('M62 60q2-8 5 0M18 60l-6-18M110 60l5-18','none','url(#gold)',3)+group(card(40,64,15,23,-15,'club',false)+card(88,64,15,23,-15,'club',false),'', 'opacity=".65"')+path('M27 55l8-7m40 7 8-7','none','#f1f5de',2.5)+shine(101,34);
      case 'suitcase':return path('M20 107Q43 90 54 94Q74 99 107 75','none','#aeb3a077',7)+path('M22 106l14-7m9-3 10 1m10 0 12-5m10-6 13-7','none','#d5c9a4',1.3)+path('M47 39V27Q65 18 82 27V39','none',ink,7)+path('M47 39V27Q65 18 82 27V39','none','#b18d5d',4)+rect(25,38,78,56,7,'url(#leather)',ink,2.5)+path('M39 40v52m50-52v52','none','#edc897',4)+rect(52,57,22,13,3,'url(#gold)',ink,1.3)+rect(29,58,15,19,1,'url(#blue)',ink,1.1,'transform="rotate(-12 36 68)"')+circle(87,80,9,'url(#paper)',ink,1.2)+star(87,80,5,'#648f93')+line(32,44,94,44,'#dcb589',1.2);
      case 'duo-rings':return group(circle(48,70,23,'none',ink,10)+circle(48,70,23,'none','url(#gold)',6)+rect(34,36,27,22,5,'url(#gold)',ink,1.8)+pip('spade',47,49,.4,'#4a6375'),'rotate(-17 48 64)')+group(circle(82,73,23,'none',ink,10)+circle(82,73,23,'none','url(#gold)',6)+rect(68,38,27,22,5,'url(#gold)',ink,1.8)+pip('heart',81,53,.45,'#a85665'),'rotate(17 82 64)')+shine(102,35);
      case 'trio-cups':s='';for(i=0;i<3;i++){s+=group(path('M-14-22H14Q17 4 3 10V24H13V29H-13V24H-3V10Q-17 4-14-22Z','url(#gold)',ink,1.8)+path('M-14-17q-16-3-10 11q4 8 13 5M14-17q16-3 10 11q-4 8-13 5','none','url(#gold)',3)+pip(['spade','heart','club'][i],0,-5,.35,i===1?'#a75868':'#536d6f')+line(-8,-17,-7,-5,'#fff1b2',1.8),'translate('+(32+i*32)+' '+(i===1?54:73)+') scale(.85)');}return s;
      case 'family-chess':s='';for(i=0;i<4;i++){var xx=29+i*24,yy=i===1||i===2?29:45,hh=96-yy;s+=group(path('M-7 12H7L4 '+(hh-14)+' 12 '+(hh-5)+'V'+hh+'H-12V'+(hh-5)+'L-4 '+(hh-14)+'Z',i%2?'url(#leather)':'url(#paper)',ink,1.8)+circle(0,4,i===0||i===3?7:9,i%2?'url(#leather)':'url(#paper)',ink,1.6)+line(-9,hh-5,9,hh-5,gold,1.2),'translate('+xx+' '+yy+')');if(i===1)s+=path('M'+xx+' '+(yy-16)+'v12m-4-8h8','none',gold,2);if(i===2)s+=crown(xx-10,yy-16,20);}return s+rect(20,99,89,7,2,'url(#wood)',ink,1.4);
      case 'ordered-dominoes':s=rect(20,98,90,8,2,'url(#gold)',ink,1.6);for(i=0;i<5;i++){s+=group(rect(-8,-35,16,55,3,'url(#paper)',ink,1.6)+line(-7,-7,7,-7,'#a28c6c',1)+circle(0,-21,2.5,ink)+circle(0,7,2.5,ink)+(i>0?circle(-3,-27,1.5,ink)+circle(3,-15,1.5,ink):'')+(i>2?circle(-3,0,1.5,ink)+circle(3,14,1.5,ink):''),'translate('+(28+i*18)+' '+(73-i*5)+') rotate('+(i-2)*4+')');}return s;
      case 'tribe-arrows':s='';for(i=0;i<5;i++)s+=group(line(64,31,64,108,'url(#wood)',3)+path('M64 18L55 39 64 35 73 39Z','url(#steel)',ink,1.3)+path('M64 76L57 68V84L64 93 71 84V68Z',i%2?'url(#red)':'url(#blue)',ink,1.3),'rotate('+((i-2)*14)+' 64 92)');return s+path('M44 83Q63 96 85 84M45 88q20 12 39 0','none','#d3b47e',4)+circle(64,93,5,'url(#gold)',ink,1.4);
      case 'helmet':return path('M28 78Q22 31 61 24Q99 18 104 59L101 91 83 103 35 96Z','url(#red)',ink,2.5)+path('M28 57Q63 39 103 56L94 77 38 81Z','url(#black)',ink,2)+path('M41 58Q65 49 94 58L86 69 43 73Z','url(#glass)',ink,1.4)+path('M52 29L62 26 83 44 69 45Z','url(#paper)',ink,1.2)+path('M38 89h42m-37 6h33M34 50q4-13 16-17','none','#f5c5a1',2)+circle(96,55,3,'url(#gold)',ink,1);
      case 'moon-arrow':return circle(62,61,34,'url(#moon)',ink,2.2)+circle(48,49,8,'#9caaab','#e6e9d1',1)+circle(75,72,10,'#9aa9ab','#e6e9d1',1)+circle(75,44,4,'#bec9bd')+circle(43,74,5,'#a3b3b0')+path('M21 101L106 20','none',ink,5)+path('M21 101L106 20','none',gold,2.5)+path('M104 19L92 43 91 31 80 30Z','url(#gold)',ink,1.5)+path('M28 84L16 82 15 96 31 110 32 97','url(#red)',ink,1.5)+star(94,94,5,pale);
      case 'drivers-license':return group(rect(21,33,86,62,5,'url(#paper)',ink,2.3)+rect(26,38,76,11,2,'url(#tint)',ink,1)+rect(29,55,25,31,2,'url(#blue)',ink,1.1)+circle(42,64,6,'url(#skin)',ink,1)+path('M32 82q9-22 20 0Z','url(#tint)',ink,1)+path('M63 57h29m-29 7h22m-22 7h28','none','#839889',1.8)+circle(83,83,9,'none','#a28f6f',1.5)+path('M83 74v9l-6 6m6-6 7 5m-17-5h19','none','#a28f6f',1.3),'rotate(-8 64 64)');
      case 'tarot-fan':return card(42,56,35,56,-26,'club',true)+card(63,50,35,56,0,'heart',true)+card(84,58,35,56,27,'spade',true)+path('M44 107L35 88Q33 77 40 78L52 90 55 75Q58 65 63 72L67 83 81 79Q91 79 89 87L79 104Z','url(#skin)',ink,2)+path('M51 90l13 8m3-15 7 10m7-14 2 7','none','#b58c6f',1.3)+shine(102,32);
      case 'telescope':return planet(91,32,15,true)+group(rect(27,48,64,21,4,'url(#gold)',ink,2.2)+rect(23,45,13,27,2,'url(#steel)',ink,1.5)+ellipse(26,58,5,11,'url(#blue)',ink,1.5)+rect(87,51,14,15,2,'url(#black)',ink,1.5)+line(42,51,78,51,'#fff2b4',2),'rotate(-25 64 59)')+path('M64 67V109M64 75L39 109M64 75L89 109','none',ink,5)+path('M64 67V109M64 75L39 109M64 75L89 109','none','#bba87a',2.5)+star(31,26,4,pale);
      case 'burnt-card':return path('M34 23L90 27 94 44 88 53 97 68 89 79 93 99 75 95 66 106 47 98 30 101 35 78 29 62 35 47Z','url(#leather)',ink,2.5)+path('M40 32L82 34 83 47 78 55 86 69 80 78 83 90 70 87 64 97 47 91 39 93 43 76 37 62 43 48Z','url(#paper)',ink,1.4)+group(mask('sad','#8b7358'),'translate(25 18) scale(.61)')+path('M32 75l6 6m46 3 6-7M39 25l9 4m35 71-10-4','none','#e1a065',2.4)+path('M30 91q-12-13-4-28q-1 16 10 17m57-29q16-10 9-25q-1 16-15 17','url(#fire)',ink,1.2);
      case 'boots':return group(boot(22,40,false),'rotate(-9 46 65)')+group(boot(61,34,false),'rotate(9 84 62)')+path('M39 39V24q0-6 7-6q7 0 7 6v15M78 34V20q0-7 7-7q7 0 7 7v14','none','#cfad7c',4)+rect(36,62,20,11,1,'url(#gold)',ink,1.2)+rect(75,57,20,11,1,'url(#gold)',ink,1.2);
      case 'canio-mask':return path('M27 84L39 104 52 99 65 113 77 99 94 103 105 83 85 76 42 76Z','url(#red)',ink,2)+path('M35 85l7 13m6-14 7 17m9-16v19m10-21-3 17m15-17-7 15m15-15-7 12','none','#e3b2a0',1.8)+mask('sad','#b46474')+rose(89,33,'url(#red)')+path('M35 42Q27 17 51 20L63 34 76 20Q98 17 93 44L82 35 66 37 48 33Z','url(#black)',ink,2);
      case 'triboulet-mask':return path('M33 47Q18 9 42 22L59 38Q64 13 78 14Q97 10 97 37L85 47Z','url(#gold)',ink,2.2)+path('M38 25l12 17m28-23-4 22','none','#fff1af',2)+mask('sinister','#a16365')+path('M35 90L49 107 65 99 80 109 96 89 82 85 65 94 47 84Z','url(#violet)',ink,2)+studs([[33,44,4],[96,38,4],[49,107,3],[80,109,3]],gold)+pip('diamond',65,42,.28,'#9e546c');
      case 'yorick-skull':return group(rect(25,94,80,16,3,'url(#leather)',ink,2)+rect(29,96,73,9,1,'url(#paper)',ink,1.1)+line(35,100,95,100,'#ad9471',1),'rotate(-4 64 102)')+group(skull(true),'translate(6 5) scale(.9)')+rose(95,85,'url(#red)');
      case 'chicot-mask':return path('M35 42Q29 23 45 18L59 35Q70 20 83 25L95 44Z','url(#blue)',ink,2)+path('M44 23Q45 5 66 10Q58 26 49 30','url(#paper)',ink,1.5)+mask('sinister','#5c819a')+path('M63 58L86 76 64 73Z','url(#paper)',ink,1.7)+path('M36 91L49 108 63 99 77 110 95 92','url(#gold)',ink,1.8)+studs([[46,21,3],[88,30,3],[49,106,2.5],[78,108,2.5]],gold);
      case 'perkeo-alchemist':return group(jester('happy','#6b8c7a'),'translate(-5 11) scale(.72)')+path('M81 42h16v21q14 10 11 27q-9 20-29 7q-13-13 2-34Z','url(#glass)',ink,2)+path('M79 78q14 6 26-2v14q-11 16-25 3Z','url(#violet)',ink,1.2)+rect(78,38,22,7,2,'url(#gold)',ink,1.5)+path('M86 52v13m-4 13-1 10','none',pale,2)+star(93,81,5,pale)+studs([[81,23,2],[96,17,1.5],[104,30,1]],gold);
      case 'dagger':return group(path('M63 38L75 53 68 96 63 112 58 96 51 53Z','url(#steel)',ink,2.4)+path('M63 42V105M57 57l6 7 6-7m-12 13 6 7 6-7m-11 13 5 7 5-7','none','#e0e4d0',1.6)+path('M42 40Q63 50 84 40L82 50H44Z','url(#gold)',ink,1.8)+rect(56,18,14,25,3,'url(#leather)',ink,1.6)+path('M58 24h10m-10 7h10m-10 7h10','none',gold,1.4)+circle(63,16,7,'url(#red)',ink,1.7),'rotate(28 64 64)')+shine(31,42);
      case 'marble-bust':return rect(40,98,49,10,2,'url(#stone)',ink,1.6)+path('M45 98L44 84H84L82 98Z','url(#paper)',ink,1.5)+path('M35 82Q42 69 54 67L54 58Q39 53 44 35Q50 15 70 23Q87 26 86 43L92 50 82 54 80 65 71 66V71Q91 73 97 84Z','url(#paper)',ink,2.3)+path('M51 29Q69 16 82 36L69 33 64 44 47 42M69 45l9-1M53 72l13 10 14-10M48 89v7m9-7v7m10-7v7m10-7v7','none','#a7b8a8',1.8)+path('M48 31L56 35 51 45 58 51M75 69l-7 8 7 6','none','#a1b5a5',1.4);
      case 'dusk-landscape':return circle(64,51,29,'url(#gold)',ink,1.7)+path('M22 74L43 50 61 70 81 41 109 78V104H20Z','url(#violet)',ink,2)+path('M19 87L44 71 66 86 89 65 111 87V108H18Z','#5a607c',ink,1.6)+path('M21 99L46 89 74 99 96 86 109 100V110H20Z','#354959',ink,1.6)+path('M29 41h21m26-6h22M22 59h19m47-3h19','none','#e1bdad',1.5)+star(98,23,4,pale);
      case 'ancient-vase':return path('M48 31Q22 25 26 49Q28 67 45 70M80 31Q106 25 102 49Q99 67 83 70','none',ink,9)+path('M48 31Q22 25 26 49Q28 67 45 70M80 31Q106 25 102 49Q99 67 83 70','none','#d4a16d',5)+path('M47 23H81L77 44Q81 52 88 65Q101 85 79 101H49Q28 84 40 64L51 44Z','url(#clay)',ink,2.5)+ellipse(64,24,18,5,'url(#wood)',ink,1.5)+path('M45 54H84M39 70H91M43 89H86M49 98H78','none',gold,3)+path('M45 61h8v5h7v-5h8v5h7v-5h8M46 80l7-6 7 6 7-6 7 6 7-6','none','#f0ce9c',1.6)+path('M53 30l3 11m-12 20q-7 15-1 22','none','#ffe0ad',2.7)+rect(46,102,36,5,1,'url(#gold)',ink,1.2);
      case 'obelisk':return path('M48 99L53 35 64 17 77 35 84 99Z','url(#black)',ink,2.5)+path('M64 17V99H48L53 35Z','#78858a66')+path('M53 35H77M58 47l6-5 7 6m-13 9h13m-13 8 6 5 7-5m-13 15h13m-10-7v14m-4 5h15','none','#d1b77d',1.5)+path('M55 39l-3 55','none','#aeb8af',1.7)+rect(40,98,48,7,1,'url(#stone)',ink,1.8)+rect(32,105,64,6,1,'url(#stone)',ink,1.6)+shine(88,30);
      case 'jade-idol':return path('M39 31Q64 17 90 31L88 83 78 98H49L38 83Z','url(#green)',ink,2.3)+path('M37 41L25 34 24 67 39 70M90 41l12-7 2 33-15 3','url(#green)',ink,1.7)+path('M43 45l14 5-13 9M84 45l-14 5 13 9M64 42l-8 28h16M46 78h37L76 90H53Z','url(#gold)',ink,1.4)+circle(49,52,4,'#94d8d0',ink,1.2)+circle(78,52,4,'#94d8d0',ink,1.2)+path('M56 79v8m8-8v8m8-8v8M44 34l19-6 21 6','none','#d0ddad',1.6)+rect(43,99,42,8,2,'url(#stone)',ink,1.6);
      case 'matador-cape':return path('M43 27Q63 37 88 25L99 94Q84 83 72 100Q55 111 32 93Z','url(#red)',ink,2.5)+path('M49 33L44 90 58 98 65 40 74 93 88 85 82 33','none','#f0bb9d',2)+path('M36 90l9 4m9 4 9 1m14-5 9-5m8 0 4 3','none',gold,2.3)+group(line(23,98,97,21,'url(#steel)',3)+path('M91 22l12-5-5 13Z','url(#steel)',ink,1.2)+path('M19 91l13 13m-10-5-8 8','none',gold,4),'rotate(-5 64 64)')+rose(35,39,'url(#red)');
      case 'invisible-mask':return path('M40 43Q64 29 88 43L83 76Q74 97 64 101Q49 92 45 76Z','url(#glass)','#aac5c4',1.8,'opacity=".72"')+path('M47 57q7-7 12 0m11 0q7-7 12 0M55 80q9 9 19 0','none','#e5ebd5aa',1.7)+path('M31 46Q63 57 99 44L92 32 82 35 76 19 58 26 42 23Z','url(#black)',ink,2)+path('M41 36q25 12 47 1','none','#bd9a76',2)+path('M40 85l-10 9m56-8 13 9M52 102l-6 9m29-9 7 8','none','#8ab7bc',1.5,'stroke-dasharray="3 4"')+shine(98,64);
      case 'blueprint':s=rect(26,24,76,83,3,'#265779',ink,2.4)+path('M35 94V40H85V94ZM30 99H96M31 30V101M93 31V99M36 34H85','none','#b2e3e7',1.2)+rect(45,43,35,46,2,'none','#e4efe0',1.6)+pip('spade',62,67,.45,'none')+path('M43 34l4-3v6m30-3 4-3v6M31 43l-3 4h6m-3 35-3 4h6','none','#9bd0da',1.1);return s+group(path('M87 40L72 101M87 40L106 99','none',ink,5)+path('M87 40L72 101M87 40L106 99','none','url(#steel)',2.5)+circle(87,40,5,'url(#gold)',ink,1.4)+line(75,81,99,81,gold,1.5),'rotate(8 87 74)')+circle(62,67,16,'none','#ccdfd4',1.1);
      case 'brainstorm':return brain()+path('M91 16L78 38H89L84 57 107 30H95L104 16Z','url(#gold)',ink,1.8)+path('M26 31l-7-5m4 18-10-1m91 49 8 5M39 105l-3 9','none','#d7bd8d',2)+shine(28,91);
      case 'coin-purse':return group(rect(23,33,57,34,4,'url(#blue)',ink,1.8)+rect(30,41,12,9,1,'url(#gold)',ink,1)+path('M49 54h19','none',pale,1.8),'rotate(-14 52 50)')+path('M40 51Q65 65 93 51L103 85Q106 106 69 111Q35 110 30 91Z','url(#leather)',ink,2.4)+path('M39 51Q66 61 94 51','none','url(#gold)',5)+circle(60,52,6,'url(#gold)',ink,1.2)+circle(72,52,6,'url(#gold)',ink,1.2)+coin(56,73,13)+coin(79,70,12)+coin(92,93,11)+path('M41 83q-5 14 8 18m-11-7 9 1m40-13 4 14','none','#ddbd8c',1.5);
      case 'krill':return path('M32 51Q19 27 13 31M37 50Q31 16 21 17M86 74L99 96 109 95 105 78','none','#dcab8e',2)+path('M28 53Q45 31 77 44Q103 55 93 77Q81 97 60 86L41 74 25 68Z','url(#pink)',ink,2.4)+path('M46 42l-6 31m19-31-7 39m20-36-8 40m20-34-10 36m18-25-12 22','none','#ad665e',2)+path('M43 78l-8 20m18-15-8 20m20-15-8 19m19-19-6 16','none','#e0b49b',2.2)+path('M30 59l-14 11 15 2 4-7','url(#red)',ink,1.4)+circle(36,52,7,'url(#black)',ink,1.3)+circle(34,49,2.5,pale)+path('M94 72l17-3-5 13 7 12-13-2-10-10','url(#red)',ink,1.7)+path('M47 46q17-8 29 1','none','#f8d0ba',3)+shine(90,28);
      case 'double-green-mask':return group(mask('happy','#558568'),'translate(-2 10) rotate(-17 55 65) scale(.78)')+group(mask('happy','#44785b'),'translate(44 7) rotate(17 55 65) scale(.78)')+path('M28 103Q35 82 62 93Q83 106 102 78M28 104Q54 116 69 99Q77 81 103 81','none','#77a77c',3)+path('M39 99q-13-15-17-6q4 14 17 6m45-4q18-4 15 7q-15 4-15-7','url(#green)',ink,1.3)+shine(64,26);
      case 'three-drums':s='';for(i=0;i<3;i++){var xx=33+i*31,yy=i===1?59:74;s+=rect(xx-17,yy,34,28,3,'url(#red)',ink,1.7)+ellipse(xx,yy,17,7,'url(#paper)',ink,1.7)+ellipse(xx,yy+28,17,6,'url(#gold)',ink,1.3)+path('M'+(xx-14)+' '+(yy+7)+'l7 15 7-15 7 15 7-15','none',gold,1.3);}return s+line(31,35,84,66,'url(#wood)',3)+line(91,33,48,66,'url(#wood)',3)+circle(31,35,4,'url(#wood)',ink,1)+circle(91,33,4,'url(#wood)',ink,1)+star(65,25,5,gold);
      case 'critical-target':return circle(64,65,37,'url(#steel)',ink,2.4)+circle(64,65,28,'url(#red)',ink,1.7)+circle(64,65,19,'url(#paper)',ink,1.7)+circle(64,65,10,'url(#red)',ink,1.5)+path('M89 18L57 60H74L48 106 98 54H77L106 18Z','url(#gold)',ink,2.3)+path('M87 24L64 56H80','none','#fff0b5',2)+path('M29 42l-7-4m6 53-8 6m80-3 8 6','none','#d6b081',2)+shine(34,25);
      case 'royal-flush':s='';for(i=0;i<5;i++)s+=card(35+i*15,77+Math.abs(i-2)*2,28,43,(i-2)*11,'heart',false);return s+crown(38,19,53)+path('M45 57h39','none',gold,2)+shine(99,33);
      case 'dragon':return path('M62 60Q40 13 20 30L29 75 44 59 55 84M71 55Q95 12 109 28L103 74 90 58 77 84','url(#clay)',ink,2.3)+path('M25 32L44 59 31 63M104 30L90 58 101 63M44 59L39 34m51 24 7-23','none','#f0c89b',1.5)+path('M50 57Q45 39 58 31L80 35 87 50 81 63 70 68Q92 83 78 101Q61 115 42 99Q27 90 37 78Q31 96 49 96Q67 98 61 82L48 73Z','url(#green)',ink,2.5)+path('M52 34L49 19 63 30M74 34l14-17 1 26','url(#paper)',ink,1.7)+path('M54 37l-12 9 10 13h31l7-11-11-7','url(#green)',ink,1.6)+eye(63,46,7,'#e8c773')+path('M73 54h10m-22 4 5 5 5-5M60 71Q80 83 70 98M57 75l9-1m-6 10 12-2m-10 11 10-4','none','#d8cb92',1.7)+studs([[49,67,2],[45,85,2],[78,72,2]],gold)+path('M84 51q10-5 16 2','none','#db9b6f',2);
      case 'venipede':return path('M39 43L24 29 30 21M73 35L87 19 94 22','none','#d6ac82',3)+path('M31 57Q26 34 49 29Q72 22 82 42Q107 44 106 67Q111 89 89 98Q72 111 54 99Q36 100 29 81Z','url(#red)',ink,2.5)+ellipse(49,50,24,21,'url(#red)',ink,2)+path('M74 43L75 72 63 94M88 48L90 75 79 99M33 72Q54 59 76 72','none','#874e57',2.2)+path('M31 76l-13 8 12 6m22 6-4 13 12-5m26-3 3 10 8-10m8-26 12 3-9 8','url(#wood)',ink,1.7)+eye(39,50,9,'#d4d79a')+eye(61,46,8,'#d4d79a')+path('M43 65q8 7 16-2','none',ink,1.7)+ellipse(58,82,12,6,'#d8b5a0')+ellipse(91,69,7,12,'#d8b5a0')+path('M35 36q8-7 17-4','none','#f1bbaa',3);
      case 'mantis':return path('M49 48Q27 31 35 15Q52 22 57 43M72 46Q89 23 98 26Q99 43 80 56','url(#green)',ink,1.8)+path('M59 48L55 81 64 108 76 82 69 49Z','url(#green)',ink,2.3)+path('M62 54L65 103M56 78h16m-14 9h11','none','#d1d8a0',1.6)+path('M58 58L35 67 32 92 22 104M73 57L94 70 95 94 105 105M55 78L42 85 43 107M75 79L86 87 84 107','none','#294939',5)+path('M58 58L35 67 32 92 22 104M73 57L94 70 95 94 105 105M55 78L42 85 43 107M75 79L86 87 84 107','none','#92b97e',2.7)+path('M57 43L42 51 37 38 48 28 59 37M70 42L83 52 92 39 80 28 69 36','url(#green)',ink,1.8)+path('M39 40l6 1-3 4m43-5-6 1 3 4','none','#e1dda5',1.2)+path('M53 24L45 11m25 13 8-15','none','#698b5d',1.5)+path('M44 27L63 18 83 27 74 43 54 43Z','url(#green)',ink,2)+eye(50,29,9,'#c6d29a')+eye(77,29,9,'#c6d29a')+path('M58 36l6 4 5-4','none',ink,1.5);
      case 'moth':return path('M57 58Q34 17 17 30Q10 48 27 68Q9 84 27 102Q48 109 59 78M71 58Q94 17 111 30Q118 48 101 68Q119 84 101 102Q80 109 69 78','url(#shell)',ink,2.5)+path('M55 57Q33 27 24 34Q20 48 37 61ZM74 57Q95 27 104 34Q108 48 91 61Z','url(#wood)',ink,1.4)+path('M32 70L45 65 56 74 41 94 26 88ZM96 70L83 65 72 74 87 94 102 88Z','url(#gold)',ink,1.5)+path('M20 41l27 21m-21 3 24 5m-22 26 24-17m57-38-27 21m21 3-24 5m22 26-24-17','none','#f4dfb3',1.5)+ellipse(65,74,9,28,'url(#wood)',ink,2)+path('M59 66h11m-12 9h12m-11 9h10m-9 9h8','none','#d6b384',1.3)+path('M56 50l-8-6 7-2-3-7 8 2 4-7 5 7 8-2-3 7 7 3-9 6Z','url(#egg)',ink,1.5)+circle(64,48,12,'url(#egg)',ink,1.6)+ellipse(58,47,3.5,5,'#4a514a')+ellipse(70,47,3.5,5,'#4a514a')+circle(57,45,1.1,pale)+circle(69,45,1.1,pale)+path('M57 37L47 21l-7 2m30 13 11-16 7 2','none','#a17c54',2.5)+path('M60 56q4 4 8 0','none','#9e7956',1.3)+studs([[28,45,2],[100,45,2],[36,82,3],[92,82,3]],'#785c41');
      case 'experience':return path('M32 80H97L91 105Q65 115 38 104Z','url(#gold)',ink,2.2)+ellipse(64,80,33,10,'url(#gold)',ink,1.5)+ellipse(64,80,26,6,'url(#black)',ink,1.2)+path('M64 79V46M64 62Q40 67 33 43Q56 37 64 62M65 53Q84 55 94 29Q69 27 65 53','url(#green)',ink,2)+path('M64 79L51 47 63 22 78 47Z','url(#glass)',ink,1.8)+path('M63 22L64 79M51 47H78','none','#e9e9bf',1.6)+star(33,23,6,gold)+star(94,59,5,pale)+studs([[45,91],[56,95],[69,95],[81,91]],'#e8d29d');
      // Delivered A/A2: miniature engraving silhouettes, each drawn for its ID.
      case 'field-helmet':return path('M76 65L93 96 87 105 74 99 57 77','none','#bca678',2.2)+group(rect(71,75,18,26,4,'url(#steel)',ink,2)+circle(77,81,1.8,ink)+path('M76 88h8m-8 5h6','none','#596d70',1.8),'rotate(22 80 88)')+
        path('M28 66Q30 38 47 30Q64 21 82 32Q97 44 97 66L103 74Q68 90 23 76Z','url(#green)',ink,2.5)+path('M30 66Q54 71 96 63L103 74Q63 91 23 76Z','#4a6456',ink,2)+path('M36 58Q42 36 61 34Q45 41 42 57Z','#d4d7a499')+path('M50 50l11 6 11-7M50 56l11 7 11-7','none','#e3c18a',2.4)+path('M31 76Q62 85 91 74','none','#a6b487',1.8);
      case 'high-ace':return path('M45 75L30 105M78 77l21 24M72 64l4 40','none',ink,7)+path('M45 75L30 105M78 77l21 24M72 64l4 40','none','url(#gold)',4.2)+group(
        rect(40,22,47,63,5,'url(#paper)',ink,2.5)+rect(44,26,39,55,3,'none','#a99a78',1)+path('M47 36l4-8 4 8m-6-3h4m20 39 4 8 4-8m-6 3h4','none','#703b45',1.4)+
        path('M65 36C62 45 45 50 51 59Q57 65 64 59L59 69H72L67 59Q76 64 81 57C85 49 70 45 65 36Z','url(#red)',ink,1.35)+path('M57 55q1-4 6-7','none','#f8c5a5',1.4),'rotate(-12 64 63)')+path('M35 83l58-7 2 7-58 7Z','url(#gold)',ink,1.9)+shine(90,27);
      case 'lab-balance':return path('M48 101H80L87 108H41Z','url(#gold)',ink,2)+path('M60 41h8v59h-8Z','url(#steel)',ink,2)+path('M30 46L98 36M34 46L24 79M35 47l10 32M94 37L83 67M95 37l10 30','none',ink,4)+path('M30 46L98 36M34 46L24 79M35 47l10 32M94 37L83 67M95 37l10 30','none','#d4bc8b',1.7)+circle(64,42,6,'url(#gold)',ink,1.6)+
        rect(27,65,8,13,2,'url(#blue)',ink,1)+rect(36,60,8,18,2,'url(#violet)',ink,1)+path('M28 66h6m3-5h6','none',pale,1.3)+circle(94,59,9,'url(#red)',ink,1.6)+path('M91 56l6 6m-6 0 6-6','none',pale,1.6)+path('M20 78h30q-5 12-15 12Q24 89 20 78ZM79 67h30q-4 12-15 12Q84 78 79 67Z','url(#gold)',ink,2);
      case 'bound-crown':return path('M32 75L24 41 48 53 60 29 75 54 100 39 92 77Z','url(#red)',ink,2.5)+path('M31 53l20 9 10-19 10 18 21-9M35 68h53','none','#f2bf9e',2.2)+path('M68 45l-8 13 8 7-6 11','none',ink,2.5)+
        rect(29,72,69,13,4,'url(#gold)',ink,2)+path('M26 60Q59 88 102 63','none',ink,8)+path('M26 60Q59 88 102 63','none','#8fa6ad',4.5,'stroke-dasharray="5 4"')+path('M52 82v-6a12 12 0 0 1 24 0v6','none',ink,7)+path('M52 82v-6a12 12 0 0 1 24 0v6','none','#bac8c5',3.3)+rect(48,80,32,22,4,'url(#steel)',ink,2.2)+path('M64 87a3 3 0 0 0-1 6l-1 4h4l-1-4a3 3 0 0 0-1-6Z',ink);
      case 'wrapped-parcel':return path('M28 55L63 47 101 54 97 95 64 108 31 96Z','url(#violet)',ink,2.5)+path('M65 70L99 58 97 95 64 108Z','#777390',ink,1.4)+path('M25 51L61 37 103 47 102 60 64 74 26 65Z','url(#tint)',ink,2.3)+path('M26 51l38 10 39-14M64 61v13m-29 17 20 7','none','#f0d7c3',1.5)+path('M42 43l9-4 35 13-1 15-1 32-9 4V69l1-15Z','url(#red)',ink,1.7)+path('M62 47Q40 49 36 31Q33 20 44 25Q56 28 62 47Q72 22 86 23Q96 29 86 39Q79 47 62 47Z','url(#red)',ink,2.2)+path('M44 31q9 3 14 12m8 0q6-10 15-13','none','#f6c0ab',1.6)+circle(62,46,5.5,'url(#gold)',ink,1.4);
      case 'nocturnal-bat':return path('M62 63Q44 35 21 42Q28 52 16 70Q32 65 40 87Q49 78 60 94L64 105 69 94Q80 78 89 87Q97 65 113 70Q102 51 109 40Q85 38 68 63Z','url(#violet)',ink,2.5)+path('M25 46Q43 48 57 74L60 90M103 45Q84 49 71 74L69 90M31 63q12-1 22 17m43-17q-11 0-21 17','none','#d2bccf',2)+path('M50 49L47 28Q57 26 63 42Q69 30 81 28L77 50Q89 61 76 74Q69 94 63 96Q57 91 51 74Q42 61 50 49Z','url(#black)',ink,2.2)+path('M51 34l9 12-7 3Zm25-1-8 12 6 3Z','#b37e92')+studs([[57,57,2.6],[71,57,2.6]],gold)+path('M57 65q7 5 14 0m-12 2 2 5m9-5-2 5','none',pale,1.6);
      case 'archery-stand':return path('M45 81l-10 24M64 83v22m15-24 13 23','none',ink,7)+path('M45 81l-10 24M64 83v22m15-24 13 23','none','url(#wood)',4.4)+ellipse(62,59,36,33,'url(#wood)',ink,2.5)+ellipse(60,55,34,32,'url(#paper)',ink,2)+ellipse(60,55,27,25,'url(#red)',ink,1.1)+ellipse(60,55,20,19,'url(#paper)',ink,1.1)+ellipse(60,55,13,12,'url(#red)',ink,1.1)+circle(60,55,5,'url(#gold)',ink,1.2)+path('M60 55l43-24','none',ink,4)+path('M61 54l42-24','none','#edc278',2)+path('M92 37l3-12 13-6-2 10 8 3-13 6Z','url(#green)',ink,1.6);
      case 'card-shredder':return path('M54 55L37 29l21-12 20 32Z','url(#paper)',ink,2.2)+path('M47 30l7 3 1 8 8-2 4 8','none','#a75062',3.3)+
        path('M29 52L46 42h46l12 9-17 13H29Z','url(#steel)',ink,2.2)+path('M43 53l8-5h35l-7 5Z',ink)+path('M29 52h58v31H29Z','url(#blue)',ink,2.2)+path('M87 52l17-2v25l-17 9Z','url(#black)',ink,2)+path('M98 61l13-8v-9','none',ink,5)+circle(111,42,5,'url(#wood)',ink,1.6)+rect(39,70,38,7,2,ink)+path('M42 75v20l7-3v-16m5 1 2 27 6-4-1-24m6 0 4 20 6-2-4-19','url(#paper)',ink,1.4)+path('M35 61h45','none','#d3e2d9',2)+studs([[35,76],[82,61],[82,78]],gold);
      case 'interest-safe':return path('M31 30l50-6 19 10v54l-14 11H31Z','url(#black)',ink,2.4)+rect(25,34,63,64,6,'url(#green)',ink,2.4)+rect(32,42,49,49,4,'url(#steel)',ink,1.7)+path('M36 85V48h39','none','#e0e9ce',1.5)+circle(53,66,13,'url(#black)',ink,1.5)+circle(53,66,9,'url(#gold)',ink,1.5)+path('M53 59v14m-6-7h12','none',ink,2)+studs([[29,42],[29,90],[83,42],[83,89]],gold)+
        path('M65 93h10v10H65Zm13-5h10v15H78Zm13-7h11v22H91Z','url(#gold)',ink,1.5)+path('M68 97h4m9-5h4m-4 5h4m9-12h5m-5 6h5m-5 6h5M88 64l9-10m-7 0h7v7','none','#f5d894',1.6);
      case 'mustard-roll':return group(path('M24 61Q26 48 42 48L89 48Q103 49 102 65L98 83Q94 93 78 94H45Q27 92 24 78Z','url(#shell)',ink,2.5)+path('M25 58Q24 45 38 40Q56 35 85 38Q104 39 103 54L99 65Q63 77 25 68Z','url(#red)',ink,2.5)+path('M31 51q8-10 43-8','none','#fac3a0',2)+path('M35 55l9-5 9 8 13-8 10 7 13-8 6 4','none','#ffda7f',3.6)+path('M23 66Q62 75 104 61L101 77Q97 91 78 91H43Q23 88 23 74Z','url(#shell)',ink,2.3)+path('M31 74q22 9 61-1','none','#fff0bc',2)+path('M38 81l4 2m10 1h5m10-1h4m8-1 4-2','none','#b88658',1.4),'rotate(-20 64 66)');
      case 'undying-embers':return group(rect(30,86,67,13,5,'url(#wood)',ink,2.1)+path('M42 90h44m-36 5h27','none','#e9b67f',1.6)+ellipse(34,92,5,6,'url(#shell)',ink,1.3),'rotate(16 64 93)')+group(rect(30,89,67,13,5,'url(#wood)',ink,2.1)+path('M40 93h44m-31 6h27','none','#e9b67f',1.6)+ellipse(92,95,5,6,'url(#shell)',ink,1.3),'rotate(-17 64 95)')+
        path('M62 92Q30 89 40 64Q43 73 50 66Q46 50 62 31L67 19Q66 44 79 48Q87 55 84 67L91 56Q105 82 74 93Z','url(#fire)',ink,2.5)+path('M62 88Q46 83 55 74Q62 68 67 55Q68 67 77 72Q84 83 71 89Z','url(#glass)',ink,1.6)+path('M59 83c-6-4 0-10 5-5s11 0 8-4c-3-3-6 0-8 4-2 5-4 6-5 5','none','#ecfae2',1.6)+studs([[45,43,2.5],[85,36,2],[97,49],[35,52]],'#f7c179');
      case 'water-tumbler':return path('M38 51h52l-6 44q-3 9-20 9t-20-9Z','url(#glass)',ink,2.4)+path('M42 68q21 8 45-1l-4 25q-2 7-19 7-14 0-18-7Z','url(#blue)',ink,1.2)+path('M48 60l4 33m7-31 2 35m15-35-3 32m9-38-4 34','none','#e6fbdf',1.8)+ellipse(64,50,27,8,'url(#steel)',ink,2)+ellipse(64,49,22,4.6,'url(#blue)',ink,1)+path('M64 20C60 29 52 35 52 41Q52 51 64 51Q76 51 76 41C75 33 67 28 64 20Z','url(#glass)',ink,2)+path('M61 34q-6 6-3 10m-12 6 5-3m26 0 5 3','none','#eefbde',1.8)+shine(89,34);
      case 'five-tumbling-cubes':
        [[31,41,-14,'blue',2],[60,33,13,'gold',4],[89,46,17,'violet',1],[45,78,-16,'paper',5],[78,80,12,'red',3]].forEach(function(die){
          var dots=[[-5,-5],[5,5],[5,-5],[-5,5]],dotsShown=die[4]===1?[]:dots.slice(0,die[4]===3?2:die[4]);
          if(die[4]%2)dotsShown=dotsShown.concat([[0,0]]);
          s+=group(path('M-12-11l7-5h21v22l-5 7-23-1Z','url(#black)',ink,1.7)+rect(-12,-11,24,24,3,'url(#'+die[3]+')',ink,1.7)+path('M-9-8h17m-17 0v16','none','#fbedcf88',1.1)+studs(dotsShown.map(function(p){return [p[0],p[1]+1,1.65];}),ink),'translate('+die[0]+' '+die[1]+') rotate('+die[2]+')');
        });
        return s+path('M19 66l8 3m58-45 8 5m4 43 9-5m-44 35 9-2','none','#c6bdab',1.6);
      case 'roulette-relief':s=circle(64,59,39,'url(#wood)',ink,2.6)+circle(64,59,34,'url(#gold)',ink,1.8)+circle(64,59,30,'url(#black)',ink,1.6);
        for(i=0;i<10;i++)s+=group(path('M64 32a27 27 0 0 1 16 5l-7 10a15 15 0 0 0-9-3Z',i===2?'url(#green)':i%2?'url(#red)':'url(#paper)',ink,1),'rotate('+(i*36)+' 64 59)');
        return s+circle(64,59,14,'url(#gold)',ink,1.6)+path('M64 48v22m-10-11h20','none','#f2d594',1.5)+group(
          path('M26 66h50v-4h13v6l10 2 4 11-7 18-14-2-4-17H63l-5-4H26Z','url(#steel)',ink,2.6)+path('M83 79l15 2-6 16-10-2-3-14Z','url(#leather)',ink,1.5)+path('M51 70h11v10H51q-5-4 0-10ZM67 77l4 10h10','none',ink,2.2)+path('M31 70h15m19-2h10','none','#f3e7d2',1.5)+circle(87,87,2,gold,ink,1),'rotate(-15 65 78)');
      case 'rose-octopus':s='';
        for(var arms=['M48 60Q28 59 23 43Q19 37 15 44','M48 67Q21 60 18 69Q18 76 27 76','M48 72Q42 86 28 89Q18 92 26 100','M54 77Q53 100 39 103','M68 75Q65 94 62 102Q62 110 72 106','M78 70Q90 79 83 92Q81 100 92 101','M82 64Q103 69 101 84Q104 89 111 80','M81 58Q97 57 102 43Q105 35 111 43'],k=0;k<arms.length;k++)s+=path(arms[k],'none',ink,9.5)+path(arms[k],'none','url(#pink)',6.2);
        return s+studs([[24,64,1.5],[39,85,2],[49,92,1.7],[64,98,1.5],[85,86,1.7],[98,73,1.6],[98,49,1.5]],'#ffd4b9')+
          path('M39 59C36 44 43 27 58 23Q76 18 86 33Q94 45 88 63Q82 78 66 81Q49 81 39 67Z','url(#pink)',ink,2.5)+path('M45 46q4-14 18-15','none','#ffe2c9',3)+ellipse(54,58,4.6,6.1,ink)+ellipse(74,57,4.6,6.1,ink)+studs([[53,56,1.4],[73,55,1.4]],pale)+path('M60 68q5 4 10-1','none','#6d4559',2);
      case 'four-leaf':s=path('M63 63Q75 86 60 106Q56 108 54 105','none',ink,7)+path('M63 63Q75 86 60 106Q56 108 54 105','none','url(#green)',4.4);
        for(i=0;i<4;i++)s+=group(path('M64 64C55 56 41 45 46 32Q51 20 64 30Q77 20 82 32C87 45 73 56 64 64Z','url(#green)',ink,2.4)+path('M64 60V37M52 40q2 8 9 13','none','#dbe7b2',1.6),'rotate('+(i*90+21)+' 64 64)');
        return s+circle(64,64,4,'url(#gold)',ink,1.5)+shine(98,31);
      case 'open-clapper':return group(rect(28,53,75,46,4,'url(#black)',ink,2.6)+path('M33 95v-20h65v20','none','#8198a6',1.2)+path('M37 84h56m-39-5v12m21-12v12','none','#b7c1bd',1.3)+rect(28,52,75,14,2,'url(#steel)',ink,2.1)+path('M31 53h10l10 11H41Zm24 0h10l10 11H65Zm24 0h10l10 11H89Z','#293c4c')+
        group(rect(28,38,75,13,2,'url(#paper)',ink,2.2)+path('M33 39h10l10 11H43Zm24 0h10l10 11H67Zm24 0h10l10 11H91Z','#293c4c'),'rotate(-23 32 51)')+circle(33,54,4,'url(#gold)',ink,1.2),'rotate(-7 64 64)');
      case 'green-carapace':return path('M20 78Q25 37 63 31Q100 36 108 77L101 89Q66 108 29 90Z','url(#green)',ink,2.5)+path('M20 77Q63 99 108 77L104 89Q65 113 25 90Z','url(#shell)',ink,2.3)+path('M29 88Q65 105 101 88','none','#a67553',1.9)+
        path('M40 49L62 36 84 47 85 65 65 79 43 67Z','#7ba78b',ink,2)+path('M40 49l-12 5m15 13-16 8m38 4 1 12m19-26 16 10M84 47l11 3M62 36v-4','none',ink,2)+path('M46 51l17-10 15 7m-46 5 6-6m11 20 15 7m27-8 8 5','none','#d5dca5',1.7)+path('M40 94q25 12 53-1','none','#f4e3b2',1.8);
      case 'potion-price-tag':return path('M53 33h22l-1 23Q87 66 91 84Q91 104 65 108Q38 105 36 87Q38 69 54 56Z','url(#glass)',ink,2.4)+path('M43 76Q63 68 84 77Q93 100 67 104Q40 103 40 86Z','url(#violet)',ink,1.5)+path('M44 77q21 5 38 1M45 88q-1 6 6 9','none','#e3cce4',2)+rect(50,22,28,15,4,'url(#clay)',ink,2)+path('M54 26h19m-14 5h12','none','#f9d4a3',1.5)+path('M52 46Q78 38 84 52l4 8','none','#c7aa7b',2.5)+
        group(path('M83 54l11-2 14 11-4 22-18-4-7-17Z','url(#paper)',ink,1.7)+circle(87,59,2,'#766249')+path('M89 67l9-1m-8 6 9-1m-8 6 5-1','none','#a66d56',1.6),'rotate(13 87 59)')+studs([[52,83,2],[58,91,1.2],[70,94,2.4]],'#ebc9e6');
      case 'bit-register':return path('M93 75q18 5 11 19t-25 8','none',ink,6)+path('M93 75q18 5 11 19t-25 8','none','#839790',3)+rect(69,96,12,10,2,'url(#gold)',ink,1.5)+path('M68 98h-5m5 6h-5','none','#dbbd80',2)+
        group(rect(23,39,82,47,6,'url(#gold)',ink,2.5)+rect(29,45,70,35,3,'url(#black)',ink,1.7)+rect(33,51,13,21,2,'url(#green)',ink,1.2)+rect(49,51,13,21,2,'url(#green)',ink,1.2)+rect(65,51,13,21,2,'url(#green)',ink,1.2)+rect(81,51,13,21,2,'url(#green)',ink,1.2)+path('M37 57l3-2v12m-3 0h6m27-10 3-2v12m-3 0h6','none','#f2efd0',1.8)+rect(52,55,6.5,12,2.5,'none','#f2efd0',1.8)+rect(85,55,6.5,12,2.5,'none','#f2efd0',1.8)+studs([[27,43],[101,43],[28,81],[100,81]],ink),'rotate(-10 64 63)');
      case 'petal-sprite':return path('M63 63C42 58 25 47 24 26Q47 27 60 47L64 59Q67 33 94 24Q96 48 71 62Q85 57 97 64Q93 84 73 76L66 66Q53 96 33 82Q33 67 57 62Z','url(#violet)',ink,2.2)+path('M29 33q12 19 29 26m32-28q-6 17-18 25M36 79q11-9 21-13m16 0q13-3 20 0','none','#f3e5e0',1.8)+path('M63 56L48 63m19-5 15 3 10-12M63 75l-5 16m10-14 9 10','none','#bf9a86',3)+path('M63 53Q72 54 73 69L78 78Q63 86 50 78L57 69Q55 60 63 53Z','url(#green)',ink,2)+circle(63,49,9,'url(#skin)',ink,1.8)+path('M54 49Q49 39 58 38Q68 31 72 46Q64 46 62 41Z','url(#gold)',ink,1.6)+path('M83 60l15-19','none','url(#gold)',2.6)+star(100,39,7,'url(#gold)')+studs([[20,64,1.8],[105,69,1.6],[42,102,2]],pale);
      case 'double-impact':return path('M19 69l19-9-9-21 24 7 9-25 11 22 22-13-3 26 20 6-18 13 11 17-26-5-9 21-14-20-23 13 6-25Z','url(#red)',ink,2.3)+
        path('M31 66l22-9 7-24 10 21 30 8-24 10-8 29-11-25Z','url(#gold)',ink,2.3)+path('M62 39l-2 25-23 3 25 4 6 21 1-26 25-4-28-3Z','#fff0b0')+path('M71 55l-8 10 8 2-7 9','none','#945a44',2.3)+path('M39 27l5 8M92 97l7 6M22 51l6 4m80-12-8 5','none','#f6c29d',2.8)+studs([[22,86,2],[87,25,2],[107,81,2]],pale);
      case 'bitten-cookie':return path('M87 36Q82 42 90 48Q89 57 101 59Q107 78 95 93Q81 108 60 105Q44 107 34 95Q20 88 20 69Q17 50 32 39Q43 24 62 27Q76 25 87 36Z','url(#clay)',ink,2.5)+path('M27 58q8-22 34-25 11-1 21 4M32 85q7 13 25 15','none','#f2ca99',2.3)+
        path('M38 51l6-6 8 3 1 6-8 4Zm21-12 6-3 5 8-4 4-6-3Zm13 21 9 2 1 6-8 6-6-4Zm-36 9 7 1 4 7-5 6-8-4Zm17 16 9-4 6 7-4 7-9-3Zm3-23 6-2 4 6-8 4Z','#654640',ink,1.3)+path('M93 34l5-3 4 5-5 4Zm10 11 5-1 2 4-5 2Z','url(#clay)',ink,1.2)+path('M86 78l22 10-10 3 5 10-6 3-6-10-6 6Z','url(#paper)',ink,2);
      case 'jewel-beetle':return path('M55 38Q42 21 32 27M73 38Q88 21 98 29M44 52L31 48 25 39M41 65L27 64 20 69m24 8-13 10-4 10m55-45 13-4 6-10m-14 27 14-1 7 6M85 77l12 11 4 9','none',ink,5.7)+path('M55 38Q42 21 32 27M73 38Q88 21 98 29M44 52L31 48 25 39M41 65L27 64 20 69m24 8-13 10-4 10m55-45 13-4 6-10m-14 27 14-1 7 6M85 77l12 11 4 9','none','#c1af83',2.5)+
        ellipse(64,43,15,12,'url(#black)',ink,2.2)+path('M42 59Q45 45 64 46Q84 45 87 61L83 80Q80 100 64 103Q44 98 41 79Z','url(#green)',ink,2.6)+path('M64 53V99M45 58q8 6 19 4 12 2 21-5','none',ink,2.4)+path('M51 67q-5 12 5 24m21-24q5 12-6 24','none','#d1dca5',2.4)+ellipse(58,39,2.2,2,gold)+ellipse(70,39,2.2,2,gold);
      case 'spirit-board':return path('M45 54q-20-15-6-26 0 12 9 13 10 3 9-16 16 17 3 27m16-3q18-11 10-23 16 10 2 25','none','#b7a3d5',3)+group(
        rect(21,51,86,47,7,'url(#wood)',ink,2.4)+rect(26,56,76,37,4,'none','#e5c494',1.5)+path('M34 70q12-11 30-9 19-1 29 9M36 85h56','none','#e4c28e',1.5,'stroke-dasharray="2.5 3.8"')+star(36,63,4,'#ffe0a6')+path('M92 58q-6 5 0 9-10 0-7-6 2-3 7-3Z','#f1d8a6')+path('M65 58Q59 67 53 69Q46 79 58 86Q65 89 74 85Q84 78 77 71Q70 67 65 58Z','url(#gold)',ink,1.8)+circle(66,75,5,'url(#violet)',ink,1.3),'rotate(-9 64 73)');
      case 'curio-satchel':return path('M37 57Q31 28 65 28Q94 30 93 57L85 60Q90 38 64 37Q41 35 44 59Z','url(#leather)',ink,2.3)+path('M28 57Q59 47 100 57L97 85Q63 99 31 87Z','url(#black)',ink,2.4)+
        group(rect(38,42,17,29,2,'url(#paper)',ink,1.4)+path('M46 46l5 10-5 7-5-7Z','url(#violet)',ink,1.1),'rotate(-24 47 56)')+ellipse(76,53,13,12,'url(#blue)',ink,1.6)+ellipse(76,54,19,4,'none','#e5bb86',2,'transform="rotate(-22 76 54)"')+star(56,44,6,'url(#gold)')+
        path('M28 60Q61 75 100 60L96 91Q78 110 36 96Z','url(#leather)',ink,2.4)+path('M32 70Q64 81 96 68M42 92q26 10 46-1','none','#e2b990',1.6,'stroke-dasharray="3 3"')+rect(57,75,15,14,3,'url(#gold)',ink,1.5)+path('M61 83h7','none','#846d57',1.6);
      case 'coiled-adder':return path('M81 65C105 81 87 101 65 101C41 102 27 92 35 82C42 73 56 75 68 78C82 81 91 66 71 60C52 54 40 61 36 67','none',ink,19)+
        path('M81 65C105 81 87 101 65 101C41 102 27 92 35 82C42 73 56 75 68 78C82 81 91 66 71 60C52 54 40 61 36 67','none','url(#green)',14)+path('M38 64l10-4 6 3 8-4 8 5 9 1 4 7-6 8-9 1-9-3-7 3-7-3-9 8 6 8 9 1 5 5 8-4 8 4 8-7 7-1 4-10','none','#946b51',3.2)+
        path('M43 59Q27 57 23 45Q24 30 43 25L65 38 59 49Z','url(#green)',ink,2.4)+path('M26 43Q34 32 42 31L57 39M29 48q8 6 18 4','none','#dfd8a7',1.7)+circle(39,39,4,'url(#gold)',ink,1.2)+path('M40 37l-1 5','none',ink,1.4)+path('M24 45l-6 7-4-1m4 1-1 4','none','#ce8e89',1.9);
       case 'gold-prospector':return path('M17 98l15-14 17 2 10 14 16-9 12 3 19-4 9 10Q58 118 17 102Z','url(#stone)',ink,2.4)+
         path('M22 100l14-10 5 7m22 5 10-6 7 3m11-2 9-5','none','#e1d6b1',1.8)+
         path('M31 95L67 34 78 41 45 102 39 104Z','url(#wood)',ink,2.4)+path('M39 96l27-46m-25 46 8-11','none','#f1c79a',1.8)+
         path('M39 43Q47 27 66 29L77 33Q99 36 109 63Q92 46 75 45L61 40Q48 38 39 43Z','url(#steel)',ink,2.6)+
         path('M47 36q11-6 22-4m9 6q14 1 21 12','none','#eef3db',2)+path('M65 32l11 5-6 10-11-6Z','url(#leather)',ink,1.8)+
         path('M61 91l9-10 12 1 4 9-10 7-12-2Zm24 10 5-8 9 2 3 6-7 5Z','url(#gold)',ink,1.7)+path('M66 89l6-3 6 1m11 10 5 1','none','#fff6bd',1.5)+shine(87,75)+studs([[28,79,1.6],[45,61,1.1],[107,82,1.4]],gold);
       case 'current-eel':return path('M31 70C17 87 30 103 58 99C85 95 92 77 78 64C68 54 54 64 58 76C60 82 66 84 68 90C86 79 72 64 61 74C64 57 77 56 91 45C102 35 89 18 73 26C62 29 59 42 65 51C50 59 47 73 51 84C41 87 33 84 35 78L43 68 36 69 36 60Z','url(#blue)',ink,2.7)+
         path('M33 87q7 13 32 5M56 77q-4-10 3-19M66 47Q64 33 75 31m13 7 7-2','none','#b8e3df',2.2)+
         path('M75 26l-4-8 10 1 5 6m10 11 7-6-2 10-5 5','url(#gold)',ink,1.6)+path('M80 47q8 6 17-3l1-5q-5 5-15 4Z','url(#paper)',ink,1.3)+
         ellipse(77,37,5.4,4.6,'url(#gold)',ink,1.4)+circle(78,36,2,ink)+circle(77,35,1,'#fff6ce')+studs([[70,54,3.8],[60,64,3.4],[55,76,3.1],[45,94,2.7]],'#ffee9b')+
         path('M28 34l9 4-6 8 13 2m52 20 9 4-6 8 11 3M43 23l3 7','none','#f4e090',2.6)+studs([[25,53,1.7],[101,61,2],[92,93,1.5]],'#bfe4d8');
       case 'deposit-passbook':return group(path('M29 91L34 30Q64 22 92 28L93 92Q64 84 29 91Z','url(#leather)',ink,2.6)+
         path('M34 88q27-8 55-2v12q-26-5-56 2Z','url(#paper)',ink,2)+path('M39 94q23-6 46-3M41 97q22-5 43-3','none','#a99573',1.1)+
         path('M31 87L32 29Q62 20 91 25V85Q66 80 31 89Z','url(#green)',ink,2.4)+path('M39 78V33q22-7 46-4v49q-18-3-46 5Z','none','#efd29a',1.4)+
         rect(48,38,29,25,4,'url(#gold)',ink,1.4)+path('M53 56h18m-16-2v-5m6 5v-8m6 8V43','none','#715239',1.8)+path('M48 72q14-4 26-2','none','#e1d1a2',2)+rect(80,73,17,8,2,'url(#gold)',ink,1.4),'rotate(-12 63 63)')+
         ellipse(96,102,13,5,'url(#gold)',ink,1.4)+rect(83,94,26,8,2,'url(#gold)',ink,1.4)+ellipse(96,94,13,5,'url(#gold)',ink,1.4)+
         ellipse(96,89,13,5,'url(#gold)',ink,1.4)+ellipse(96,89,8,2.8,'none','#a67740',1.1)+ellipse(73,104,11,4,'url(#gold)',ink,1.4)+shine(104,76);
       case 'reef-surge':return path('M17 90Q22 73 39 70Q64 69 66 50Q64 38 49 42Q37 45 36 57Q25 49 34 34Q47 15 69 24Q96 33 100 59Q101 76 112 86L106 101Q65 114 23 102Z','url(#blue)',ink,2.5)+
         path('M34 34Q47 14 68 23Q87 26 94 44Q84 36 77 39Q75 29 61 31L62 36Q49 29 48 39Q40 38 36 49L34 45Z','url(#cloud)',ink,1.7)+
         path('M53 77Q93 67 86 44m4 10q8 15 7 24m-71 13q21-4 43-9m-29 17q22 0 42-9m-2 11q12-2 22-9','none','#bdede0',2)+
         path('M16 103l9-12 9 3 6-12 10 3 8 14-7-2-6-7-5 1-4 11-7-5-4 8Zm66 1 8-15 8-4 9 8 5-4 4 13-9 3-8-10-5 4-3 6Z','url(#shell)',ink,1.8)+
         path('M34 94q-6-14-12-17m6 9-7 1m28 0 3-9m44 19 6-15m-4 9 9-6','none','#da9492',2.1)+studs([[21,44,2],[26,36,1.8],[94,25,3],[104,33,1.5],[53,52,2]],pale)+shine(103,46);
       case 'mint-harlequin':return path('M37 78L23 46Q22 29 35 30Q43 30 55 54Q46 25 64 19Q79 21 74 52Q92 28 102 36Q112 42 103 58L88 79Z','url(#violet)',ink,2.4)+
         path('M31 36q6 0 17 20m16-28q6 4 4 21m28-7q4 5-5 19','none','#eadacb',2)+
         coin(31,38,12)+circle(63,24,12,'url(#steel)',ink,2)+circle(63,24,8,'none','#e7e9d8',1.4)+path('M60 28l-2-3 5-7 5 7-2 3Z','url(#blue)',ink,1.1)+
         circle(100,41,12,'url(#red)',ink,2)+circle(100,41,8,'none','#ecc99f',1.4)+star(100,41,5,'#fff0bd')+
         path('M40 69Q64 54 88 69L83 91 64 106 45 91Z','url(#gold)',ink,2.6)+path('M46 72q7-4 15 1m5 1q8-6 16-2','none','#fff2c2',2)+
         path('M46 79q6-5 13 0-5 5-11 3m21-3q7-5 13-1l-4 4q-5 1-9-3M53 89q13 8 24-1-8 17-24 1Z','url(#black)',ink,1.4)+studs([[34,78,2],[95,79,2],[37,96,1.7],[92,95,1.7]],gold);
      case 'stepped-emerald':return path('M17 81l9-21 25-2 16 24-9 19-25 4Z','#507f71',ink,2.2)+
        path('M17 81l18 1 16-24m-16 24-2 23m2-23 23 19','none','#b8e3bf',1.5)+
        path('M74 67l12-19 24 6 4 25-13 18-21-5Z','#518c79',ink,2.2)+
        path('M74 67l16 5 20-18m-20 18 11 25m-11-25 24 7','none','#b8e3bf',1.5)+
        path('M29 51l14-23 29-8 26 15 7 28-14 23-29 8-26-15Z','url(#gold)',ink,2.5)+
        path('M34 52l12-20 26-7 22 13 6 24-12 20-26 7-22-13Z','#1d5546',ink,1.8)+
        path('M34 52l12-20 12 11-7 12Z','#98e4bd')+path('M46 32l26-7-2 15-12 3Z','#ddffe0')+
        path('M72 25l22 13-13 9-11-7Z','#63ba97')+path('M94 38l6 24-16-3-3-12Z','#397f66')+
        path('M100 62l-12 20-11-12 7-11Z','#1f493f')+path('M88 82l-26 7 3-16 12-3Z','#266857')+
        path('M62 89L40 76l13-10 12 7Z','#3c9273')+path('M40 76l-6-24 17 3 2 11Z','#56b193')+
        path('M58 43l12-3 11 7 3 12-7 11-12 3-12-7-2-11Z','#39a37c','#b9edc9',1.15)+
        path('M54 55l20-10-6 10 13 2-14 9 2-10Z','#9ae8b9')+path('M66 70l3-12 8 3 9-10 7 4','none','#d8f6cd',1.6)+
        shine(46,32)+studs([[97,28,2.1],[107,45,1.4],[24,54,1.8],[89,101,2.3],[52,107,1.2]],'#f6e2a8');
      case 'ribbon-documents':return group(path('M32 36H89V101H32Z','url(#steel)',ink,2.2)+path('M37 33H95V98H37Z','url(#paper)',ink,2.2)+
        path('M40 37h49m-49 57h51','none','#8f795c',1.35),'rotate(12 63 64)')+
        group(path('M27 27H72L95 48V96H27Z','url(#paper)',ink,2.45)+path('M72 27v21h23Z','#bca581',ink,1.85)+
        path('M36 35h25v11H36Z','url(#blue)',ink,1.4)+path('M41 39h15m-15 3h10','none','#ecf2e3',1.4)+
        path('M36 54h48m-48 8h43m-43 8h34m-34 8h22M36 88q5-8 8-3t9-1q4-3 7 0','none','#756550',1.65), 'rotate(-10 61 63)')+
        path('M84 64q-4-20 17-44l6 1-3 8-7 4 4 1-4 8-7 4 5 1-4 8Z','url(#green)',ink,1.85)+path('M101 26Q86 48 78 71','none','#233e42',2.2)+
        path('M79 91l-4 15 8-4 4 7 5-16m1-1 6 12 2-6 8 1-7-14','url(#red)',ink,1.9)+
        path('M78 77q-1-8 8-9 5-5 11 0 9 1 10 8 4 5 0 10-1 7-9 8-7 4-12-1-8-1-9-8-4-3 1-8Z','url(#red)',ink,2.15)+
        circle(92,81,8,'none','#ffc3a0',1.4)+pip('diamond',92,81,.48,'#ffdeb0')+studs([[21,41,1.8],[23,94,1.6],[105,61,1.5]],gold);
      case 'chrono-dragon':return circle(62,60,37,'none','#a6dcff',2.4,'stroke-dasharray="3 6"')+path('M25 67L41 58 47 39 61 48 69 36 83 32 91 19 95 36 110 40 104 48 93 47 83 58 84 80 96 94 87 103 72 94 61 101 56 93 65 82 48 84 38 102 26 100 31 88 20 80Z','url(#blue)',ink,3)+path('M34 79l25-12 22 3-2 14-14-2-17 2-10 18H27l7-21ZM69 36l11-12 9-5-7 14 26 8-5 5-13-6-10 2-11 13-9 5-8-7Z','url(#steel)',ink,1.8)+path('M27 67l14-9 5-19 9 6-7 7-5 18Z','#6ea1c4',ink,1.45)+path('M63 59l12-5 12 9-10 15-12-5Z','#74ebfd','#cffcff',1.8)+path('M75 54l2 24m-12-5 22-10','none','#245f95',1.3)+path('M92 37h6m-61 36 9-4m28 24 11 4','none','#f8f2d5',2.3)+shine(33,31)+star(102,74,7,gold);
      case 'foil-brood':s='';for(i=0;i<6;i++)s+=group(rect(-12,-19,24,38,3,'url(#paper)',ink,1.4)+rect(-9,-16,18,32,1,'none','#bba98f',.7)+path('M-3-7h6l-4 5q6-1 6 4t-8 3m-7 7 6-3','none',['#8f5f9e','#307c94','#aa5e7c'][i%3],1.7)+star(7,11,3,'#63bba3'),'translate('+(29+i*14)+' '+(49+Math.abs(i-2.5)*4)+') rotate('+(i*13-33)+')');return s+ellipse(64,84,24,20,'url(#red)',ink,2.4)+path('M46 81q-4-16-9-13m45 13q4-16 9-13M64 70v33','none',ink,2)+circle(55,84,4,'#532c43')+circle(73,84,4,'#532c43')+circle(64,70,11,'url(#black)',ink,1.7)+studs([[60,69,1.9],[69,69,1.9]],pale)+shine(99,80);
      case 'reverse-jester':return path('M17 53q8-30 38-32l-7-8 28 7-16 18 2-10Q34 28 25 58Z','url(#blue)',ink,1.8)+path('M111 75q-8 30-38 32l7 8-28-7 16-18-2 10q28 0 37-30Z','url(#gold)',ink,1.8)+group(jester('happy','#7662a3'),'translate(111 112) rotate(180) scale(.74)')+studs([[31,94,2],[102,32,2]],pale);
      case 'scarlet-voltage':return path('M26 84a40 40 0 1 1 76 0v15H26Z','url(#steel)',ink,2.7)+path('M33 81a33 33 0 1 1 62 0l-4 11H37Z','url(#black)',ink,1.7)+path('M37 69l7-1m1-18 5 5m15-14v8m18 1-6 6m14 13-7-1','none','#f4e3ba',2.2)+path('M70 45 50 71h14l-7 20 24-29H68Z','url(#gold)','#d06954',2.3)+path('M40 95h48','none','#ec937a',2.8)+star(23,39,7,'#f1bc8f')+star(107,49,6,'#efab96');
      case 'chip-cartridge':return group(path('M29 34h17v-6h36v6h16v59l-7 9H35l-6-8Z','url(#violet)',ink,2.6)+rect(35,42,57,38,4,'#263448',ink,1.6)+path('M40 67h9V54h11v13h10V54h10v13h7','none','#b9f1d2',2.5)+path('M41 88h45m-36 6h28','none','#e2c6af',2.3)+path('M29 79h6m58 0h5','none','#ffdddd',2),'rotate(-9 64 64)')+path('M103 32v-13l9-2v12','none','#ffdda4',2.5)+ellipse(99,34,4,3,'url(#gold)')+ellipse(108,31,4,3,'url(#gold)')+shine(26,35);
      case 'broadcast-crt':return path('M48 38l13-14 14 14m-14-14-4-9','none','url(#gold)',2.8)+circle(57,15,2.4,gold)+rect(24,38,82,60,10,'url(#green)',ink,2.8)+rect(31,45,57,45,10,'#142d37',ink,2)+path('M36 72l7-9h8v-5h16v5h8l6 9-8 7H45Z','#b0e5c4')+rect(55,63,12,16,2,'#357e91')+rect(61,65,4,4,1,pale)+path('M34 51h44m-44 4h46m-45 27h47','none','#98d2cb55',1.4)+circle(97,55,4,'url(#gold)',ink,1.15)+circle(97,68,4,'url(#blue)',ink,1.15)+path('M94 79h6m-6 5h6m-64 15-4 6m63-6 4 6','none',ink,2.5)+star(101,28,5,'#ffb9ad');
      case 'mkw-coin-kart':return pix('mkw-coin-kart');
      case 'mkw-rubber-band':return pix('mkw-rubber-band');
      case 'goomba':return pix('goomba');
      case 'wiggler':return pix('wiggler');
      case 'dry-bones':return pix('dry-bones');
      case 'penguin':return pix('penguin');
      case 'nabbit':return pix('nabbit');
      case 'piranha-plant':return pix('piranha-plant');
      case 'sidestepper':return pix('sidestepper');
      case 'cheep-cheep':return pix('cheep-cheep');
      case 'stingby':return pix('stingby');
      case 'pokey':return pix('pokey');
      case 'snowman':return pix('snowman');
      case 'coin-coffer':return pix('coin-coffer');
      case 'fish-bone':return pix('fish-bone');
      case 'dolphin':return pix('dolphin');
      case 'cataquack':return pix('cataquack');
      case 'swoop':return pix('swoop');
      case 'yanma':return ellipse(64,102,28,7,'#10192199')+ellipse(30,48,27,9,'url(#glass)',ink,1.6,'transform="rotate(-16 30 48)"')+ellipse(98,48,27,9,'url(#glass)',ink,1.6,'transform="rotate(16 98 48)"')+ellipse(35,64,23,8,'url(#glass)',ink,1.5,'transform="rotate(14 35 64)"')+ellipse(93,64,23,8,'url(#glass)',ink,1.5,'transform="rotate(-14 93 64)"')+path('M64 50V96','none',a,1.8)+ellipse(64,62,11,15,'url(#green)',ink,2.2)+path('M64 76q-3 15 0 26q3-11 0-26','url(#green)',ink,2)+circle(64,42,12,'url(#green)',ink,2.2)+circle(56,40,7,'url(#red)',ink,1.6)+circle(72,40,7,'url(#red)',ink,1.6)+circle(56,40,3,pale)+circle(72,40,3,pale)+studs([[64,68,1.6],[64,82,1.4]],pale);
      case 'pocket-mirror':return ellipse(64,56,33,41,'url(#gold)',ink,2.5)+ellipse(64,56,25,33,'url(#glass)',ink,1.6)+path('M42 50Q64 32 86 50','none','#fff8e0',3)+path('M64 95V108','none','url(#gold)',6)+group(card(66,58,17,25,-8,'diamond',false),'translate(0 0)')+shine(96,30);
      case 'odd-apple':return path('M64 38Q39 29 34 57Q29 85 50 99Q63 109 78 99Q99 85 94 57Q89 29 64 38Z','url(#red)',ink,2.5)+path('M67 30Q74 14 90 18Q88 33 67 30Z','url(#green)',ink,1.6)+path('M46 55L74 51 58 74 70 72 52 92','none',pale,4)+path('M40 50Q44 40 54 36','none','#e9b2a0',2.5)+shine(96,32);
      case 'sticky-tape':return circle(48,56,30,'url(#tint)',ink,2.5)+circle(48,56,17,'url(#paper)',ink,1.8)+circle(48,56,8,'#2b3b42',ink,1.4)+path('M72 66Q96 58 104 76L98 98 70 96 62 78Z','url(#gold)',ink,1.8)+path('M74 71Q92 66 98 79','none','#fff1af',1.4)+shine(30,28);
      case 'lucky-clover':return circle(48,44,15,'url(#green)',ink,2)+circle(80,44,15,'url(#green)',ink,2)+circle(48,74,15,'url(#green)',ink,2)+circle(80,74,15,'url(#green)',ink,2)+path('M64 64Q65 86 58 108','none','#5b7a52',4)+star(64,60,8,'url(#gold)')+path('M48 44L64 60M80 44L64 60M48 74L64 60M80 74L64 60','none','#5b7a52',1.4)+shine(98,30);
      case 'brass-bell':return path('M64 22Q85 22 87 55L98 88H30L41 55Q43 22 64 22Z','url(#gold)',ink,2.5)+circle(64,24,5,'url(#gold)',ink,1.7)+path('M33 88Q64 100 95 88','none',ink,2.5)+circle(64,99,8,'url(#steel)',ink,1.8)+path('M52 40Q50 58 43 76','none','#fff1af',3)+shine(92,32);
      case 'glass-wing':return path('M36 88Q20 44 54 30Q84 18 96 46Q107 74 76 92Q57 101 36 88Z','url(#glass)',ink,2.4)+path('M38 86Q66 60 96 46M40 88Q70 70 76 92M56 72L52 44M70 68L86 64','none','#d9f1e2',2)+path('M34 90Q20 104 24 110Q38 108 44 94Z','url(#blue)',ink,1.5)+shine(92,38);
      case 'copper-kettle':return path('M30 62Q32 40 64 38Q96 40 98 62L92 92H36Z','url(#clay)',ink,2.5)+path('M98 62q18-2 20 12q-2 14-18 12','none',ink,2.6)+path('M26 58q-12 2-12 16q2 12 14 12','none',ink,2.4)+path('M50 36q4-8 12-6m8 2q8 0 10 8','none','#e8cbb5',2.2)+path('M42 58q4-8 14-8','none','#f4dcc2',2)+rect(30,90,68,8,3,'url(#clay)',ink,2)+circle(64,32,5,'url(#gold)',ink,1.5)+shine(100,32);
      case 'velvet-rope':return circle(52,64,30,'none',ink,8)+circle(52,64,30,'none','url(#red)',5)+circle(52,64,18,'none',ink,6)+circle(52,64,18,'none','#d68a95',3.5)+path('M78 72q16 2 22 18','none',ink,5)+path('M78 72q16 2 22 18','none','#b04f62',3)+path('M92 86l-8 14 12-4 8 8 2-18Z','url(#gold)',ink,1.8)+circle(96,82,7,'url(#gold)',ink,1.6)+shine(28,30);
      case 'prism-slipper':return path('M24 78Q38 66 54 68L92 82Q108 86 106 98Q100 108 76 104L28 94Z','url(#glass)',ink,2.5)+path('M32 82q18-6 34 2l24 8','none','#f5f7e7',2)+path('M44 66L30 40 56 44 68 28 76 50','none','#d9a0b6',2.2)+path('M44 66l-8-18 16 8 12-14 6 12','none','#9bc8d0',2.2)+path('M30 40l-6-8m32 12 6-16m16 34 10-10','none','#e7d7a1',1.8)+shine(100,34);
      case 'dusk-mask':return path('M30 44Q64 22 98 44L94 76Q86 100 64 104Q42 100 34 76Z','url(#violet)',ink,2.5)+path('M38 50Q52 42 64 46V94Q48 88 42 68Z','#ffffff55')+path('M44 62q8-8 16-2M68 60q8-6 16 2','none',ink,2.8)+path('M56 82q8 5 16 0','none',ink,2.2)+path('M84 26q8 2 6 10q-2 8-10 6q-6-2-4-8q2-8 8-8Z','url(#gold)',ink,1.6)+star(32,30,4,'url(#gold)')+star(102,54,3,pale)+shine(28,80);
      case 'chalk-line':return rect(24,38,78,66,5,'url(#black)',ink,2.5)+path('M34 84q22-26 58-18','none','#f7f2df',4)+path('M34 92q28-8 56-2','none','#c6d8d0',1.5)+group(rect(0,0,46,12,5,'url(#paper)',ink,2)+path('M8 6h28','none','#d3cbb5',1.5),'translate(62 30) rotate(-24)')+circle(92,92,4,'#f7f2df')+shine(30,28);
      case 'brass-tack':return circle(64,44,28,'url(#gold)',ink,2.5)+circle(64,44,18,'url(#tint)',ink,1.8)+circle(64,44,7,'url(#gold)',ink,1.6)+path('M64 72V104','none',ink,5)+path('M64 72V104','none','url(#steel)',2.8)+group(card(92,64,18,26,16,'club'),'translate(0 0)')+shine(30,30);
      case 'red-ribbon':return circle(64,70,34,'url(#gold)',ink,2.5)+circle(64,70,25,'url(#tint)',ink,1.8)+star(64,70,13,'url(#gold)')+path('M64 44q-24-24-34-6q-4 18 18 18M64 44q24-24 34-6q4 18-18 18','url(#red)',ink,2.3)+path('M58 94l-10 18 14-5 8 8 2-20M70 94l10 18-14-5-8 8-2-20','url(#red)',ink,2)+shine(98,30);
      case 'mirror-shard':return path('M36 22L78 34 102 66 84 104 42 96 24 62Z','url(#glass)',ink,2.6)+path('M38 28L74 38 94 66 80 98 46 90 30 62Z','none','#f7f7e8',1.8)+path('M48 44L70 52 62 78 42 68Z','#ffffff55',ink,1.4)+path('M70 52l24 14M48 44l-18 18M62 78l18 12','none',ink,1.8)+shine(96,34)+star(30,86,4,'#cfe7e4');
      case 'twin-compass':return circle(44,66,30,'url(#gold)',ink,2.5)+circle(44,66,23,'url(#paper)',ink,1.6)+circle(86,56,26,'url(#gold)',ink,2.5)+circle(86,56,19,'url(#paper)',ink,1.6)+path('M44 46V86M24 66H64M86 39V73M69 56H103','none','#8c9d9d',1.4)+path('M44 66L56 54M86 56L76 44','none','url(#red)',3)+circle(44,66,4,'url(#gold)',ink,1.2)+circle(86,56,3.5,'url(#gold)',ink,1.2)+star(64,26,5,'url(#gold)')+shine(104,92);
      case 'house-bell':return path('M26 102V56L64 26 102 56V102Z','url(#paper)',ink,2.5)+path('M22 58L64 22 106 58','none',ink,3)+path('M46 102V76H82V102','url(#wood)',ink,2)+path('M64 48Q76 48 77 66L84 82H44L51 66Q52 48 64 48Z','url(#gold)',ink,2.2)+circle(64,86,5,'url(#steel)',ink,1.6)+path('M64 44V38','none',ink,2)+circle(64,36,3,'url(#gold)',ink,1.3)+path('M92 102V86q0-6 6-6q6 0 6 6v16Z','url(#clay)',ink,1.8)+shine(28,30);
      case 'silk-needle':return ellipse(46,72,26,32,'url(#violet)',ink,2.5)+ellipse(46,72,17,22,'url(#paper)',ink,1.8)+path('M46 52V92M28 68h36M28 76h36','none','#cbb7cf',1.8)+path('M62 60Q88 40 104 52Q120 66 92 84Q72 96 58 82','none',ink,2.5)+path('M62 60Q88 40 104 52Q120 66 92 84Q72 96 58 82','none','#d8b8dc',1.6)+path('M56 82L104 34','none',ink,4)+path('M56 82L104 34','none','url(#steel)',2)+circle(105,33,2.4,ink)+shine(32,34);
      case 'jack-dice':return group(rect(-20,-20,40,40,6,'url(#paper)',ink,2.4)+circle(-8,-8,3,ink)+circle(8,-8,3,ink)+circle(0,0,3,ink)+circle(-8,8,3,ink)+circle(8,8,3,ink),'translate(42 64) rotate(-10)')+group(rect(-18,-18,36,36,5,'url(#tint)',ink,2.3)+circle(-7,-7,2.6,'url(#red)')+circle(7,7,2.6,'url(#red)')+circle(0,0,2.6,'url(#red)'),'translate(88 74) rotate(14)')+group(card(72,32,24,34,-12,'spade'),'translate(0 0)')+path('M62 28h20M62 34h12','none','#5b6d75',1.5)+star(28,28,4,'url(#gold)')+shine(108,30);
      case 'compound':return ellipse(64,100,30,7,'#10192155')+ellipse(42,88,21,7,'url(#gold)',ink,2)+rect(21,78,42,10,4,'url(#gold)',ink,1.8)+ellipse(42,78,21,7,'url(#gold)',ink,2)+ellipse(42,74,21,7,'url(#gold)',ink,2)+ellipse(42,74,13,3.8,'none','#a67740',1.3)+ellipse(84,94,23,7,'url(#gold)',ink,2)+rect(61,82,46,12,4,'url(#gold)',ink,1.8)+ellipse(84,82,23,7,'url(#gold)',ink,2)+ellipse(84,78,23,7,'url(#gold)',ink,2)+ellipse(84,78,14,4,'none','#a67740',1.3)+path('M48 62Q58 40 80 38','none','#9be3a0',4)+path('M80 38l-14-3m14 3-4 14','none','#9be3a0',4)+circle(92,42,15,'url(#paper)',ink,2)+path('M84 46l12-12m-11 2a4 4 0 1 0 0 8m9-4a4 4 0 1 1 0 8','none','#6b5238',2)+star(28,40,5,'url(#gold)')+shine(104,24);
      case 'rune':return runeArt(v,a);
      case 'fused':return fusedArt(v,a);
      default:return card(64,64,58,77,-8,'spade',true)+shine(95,35);
    }
  }

  function gradient(id,c1,c2,c3,radial){return '<'+(radial?'radialGradient':'linearGradient')+' id="'+id+'" '+(radial?'cx="35%" cy="25%" r="80%"':'x1="0" y1="0" x2="1" y2="1"')+'><stop offset="0" stop-color="'+c1+'"/><stop offset=".48" stop-color="'+c2+'"/><stop offset="1" stop-color="'+c3+'"/></'+(radial?'radialGradient':'linearGradient')+'>';}
  function paints(a){return '<defs>'+gradient('panel','#30414b','#1b2934','#101921',true)+gradient('halo',a,'#394348','#202d34',true)+gradient('tint','#e5d6b6',a,'#45545d')+gradient('gold','#fff1b0','#d7ab56','#90612f')+gradient('steel','#edf0df','#a3b6bc','#526d7d')+gradient('paper','#fff9e6','#eadbc0','#b5a386')+gradient('red','#efa796','#b55765','#743c50')+gradient('pink','#f4bfb5','#d08d99','#96566c')+gradient('blue','#c0e0df','#6a9ebc','#355779')+gradient('green','#d1d6a1','#7eab88','#3f695b')+gradient('skin','#f6d7b0','#d7ab83','#976c58')+gradient('violet','#d7ccdf','#9a8fb7','#555678')+gradient('black','#7e909c','#364855','#182631',true)+gradient('moon','#f5f1d7','#bacbcb','#738e9c')+gradient('clay','#e7c095','#ba825d','#79523f')+gradient('wood','#dfba89','#ad8056','#70513c')+gradient('leather','#cea77d','#997559','#57483f')+gradient('shell','#fff0c9','#deb787','#a57150')+gradient('stone','#d8ddcc','#9cacaa','#596f77')+gradient('glass','#eff9dc','#a6d7d3','#5e91ac')+gradient('cloud','#fff9e5','#dce4d8','#9cb4bd')+gradient('egg','#fff5d8','#ead5ad','#b9a078')+gradient('banana','#fff3a4','#e4c453','#a18130')+gradient('fire','#fff0a1','#e9a85d','#b85844')+'</defs>';}
  function panel(a){var s=rect(1,1,126,126,14,'url(#panel)')+circle(64,64,51,'url(#halo)',null,0,'opacity=".55"');
    for(var i=0;i<24;i++){s+=group(path('M61 17L63 3 65 3 67 17 65 39 63 39Z',i%2?'#fff0be':'#d4dddc',null,0,'opacity="'+(i%2?'.075':'.11')+'"'),'rotate('+(i*15)+' 64 64)');}
    return s+circle(64,64,48,'none','#d8c9a82b',1)+circle(64,64,44,'none','#e5debf16',1)+ellipse(65,108,37,5,'#050c1466');
  }
  function descriptor(id){return typeof id==='string'&&Object.prototype.hasOwnProperty.call(catalog,id)?catalog[id]:fallback;}
  var svgCache=new Map(),htmlCache=new Map();
  function svg(id){var hit=svgCache.get(id);if(hit!==undefined)return hit;
    var d=descriptor(id),body=panel(d.accent)+draw(d),defs=paints(d.accent);
    // New previews pay only for the existing palette entries they actually use.
    // The original catalog (including its serialized SVGs) is unchanged.
    if(delivered.has(id)||d.motif==='bug-species')defs=defs.replace(/<(?:radial|linear)Gradient id="([a-z]+)"[^>]*>.*?<\/(?:radial|linear)Gradient>/g,function(mark,key){return body.indexOf('url(#'+key+')')>=0?mark:'';});
    var out='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">'+defs+body+'</svg>';
    svgCache.set(id,out);return out;
  }
  var alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  // Geometry and static attributes are ASCII; this encoder is identical in Node,
  // sandboxed UMD, file:// browsers and Safari, without Buffer/btoa dependencies.
  function base64(s){var out='',i=0,a,b,c;while(i<s.length){a=s.charCodeAt(i++);b=s.charCodeAt(i++);c=s.charCodeAt(i++);out+=alphabet.charAt(a>>2)+alphabet.charAt(((a&3)<<4)|(isNaN(b)?0:b>>4))+(isNaN(b)?'=':alphabet.charAt(((b&15)<<2)|(isNaN(c)?0:c>>6)))+(isNaN(c)?'=':alphabet.charAt(c&63));}return out;}
  function html(id){var hit=htmlCache.get(id);if(hit!==undefined)return hit;
    var out='<img class="joker-art" width="128" height="128" alt="" aria-hidden="true" draggable="false" decoding="async" src="data:image/svg+xml;base64,'+base64(svg(id))+'"'+'>';
    htmlCache.set(id,out);return out;}
  return Object.freeze({version:1,ids:ids,catalog:catalog,svg:svg,html:html});
});
