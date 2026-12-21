/* Persistent progression presentation. Local faucet challenges are gameplay, not server security. */
(function(root){'use strict';
// Finite keyed presentation only: lookup at call time; canonical models and receipts stay untouched.

function _aux(key,fallback,params){const rt=globalThis.BOTranslation,values=params||{},plain=()=>fallback.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g,(all,name)=>Object.prototype.hasOwnProperty.call(values,name)?String(values[name]):all);if(!rt)return plain();const text=rt.t(key,values);return text===key?plain():text;}
function _auxEsc(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
const _auxKeys=Object.freeze({"What are Jokers mainly used for?":"aux.levels.ui.920b817ce65c","Changing scoring and adding bonuses":"aux.levels.ui.c013b30576f3","Replacing every Ace":"aux.levels.ui.fd36e77728bb","Skipping every Boss automatically":"aux.levels.ui.f19f66218cdb","Deleting the shop":"aux.levels.ui.711c9dcbebe1","What does a Planet card normally upgrade?":"aux.levels.ui.25f3962df622","A poker hand type":"aux.levels.ui.4496a47fecd6","The graphics resolution":"aux.levels.ui.395b24d29485","Your device volume":"aux.levels.ui.830aa146f80e","Only the next discard":"aux.levels.ui.a714a1599cc3","Five cards of the same suit form which hand?":"aux.levels.ui.7f8bd6169f6f","Flush":"aux.levels.ui.1278166f1434","Pair":"aux.levels.ui.989da04b0aaa","High Card":"aux.levels.ui.36f2edec26f4","Three of a Kind":"aux.levels.ui.0b330ab41332","What does a Red Seal do?":"aux.levels.ui.5194ef3fcbcb","Retriggers its card":"aux.levels.ui.bd712c3768f3","Changes every suit to Hearts":"aux.levels.ui.87872955185f","Adds a permanent Joker slot":"aux.levels.ui.80f6d782bde6","Pays interest":"aux.levels.ui.25ad2e6330a5","When does a Purple Seal create a Tarot card?":"aux.levels.ui.7db7c272553b","When its card is discarded":"aux.levels.ui.66263504d817","Only when you buy a voucher":"aux.levels.ui.77d2540e684f","Whenever you skip a Boss":"aux.levels.ui.411aa1d5510e","When you close the game":"aux.levels.ui.e1869f3f5fd7","Where does a Steel card normally give its multiplier?":"aux.levels.ui.972c992cab12","While held in hand":"aux.levels.ui.ec93d468aa63","Only when sold":"aux.levels.ui.cd5d774e3e59","Only in the draw pile":"aux.levels.ui.b775482dae4f","Only inside a pack":"aux.levels.ui.a1a682d2d337","What is the usual scoring bonus of a Glass card?":"aux.levels.ui.ca6c2acd0e2e","X2 Mult when scored":"aux.levels.ui.6806935bd150","Exactly $10 interest":"aux.levels.ui.e06ea14c0edb","Five extra hands":"aux.levels.ui.d66babb23ae3","A free Boss reroll":"aux.levels.ui.0f6d48f26954","Which blinds can normally be skipped for a tag?":"aux.levels.ui.0c3589ea691c","Small and Big Blinds":"aux.levels.ui.a49d151c1444","Only Boss Blinds":"aux.levels.ui.90d39c30597a","Every blind without exception":"aux.levels.ui.bb663580c7f6","No blinds":"aux.levels.ui.298d44682091","What is the normal goal of a blind?":"aux.levels.ui.dfe2ab1d73fb","Reach its target score before hands run out":"aux.levels.ui.18727a88e816","Play exactly ten hands":"aux.levels.ui.caa24a4212ef","Sell all Jokers":"aux.levels.ui.f157cca2a767","Discard all Aces":"aux.levels.ui.485cc64a75fa","What does a Negative Joker edition add?":"aux.levels.ui.a6b5e57b2685","An extra Joker slot":"aux.levels.ui.26dd5e0c1737","A free win":"aux.levels.ui.c5d3953775af","A new Ante":"aux.levels.ui.d9c8fe33efa4","A permanent discard penalty":"aux.levels.ui.2f9fa25f407c","What is the basic scoring calculation?":"aux.levels.ui.7afe089ea5f8","Chips multiplied by Mult":"aux.levels.ui.90fead0f68c7","Money divided by cards":"aux.levels.ui.8d48dccec841","Ante plus your age":"aux.levels.ui.913d86741da8","Discards times interest":"aux.levels.ui.a3781ee773af","Which upgrade normally gives +30 Chips to a scoring card?":"aux.levels.ui.6deaf0304fba","Bonus enhancement":"aux.levels.ui.9abfd8e7c763","Gold enhancement":"aux.levels.ui.b30f3d515451","Blue Seal":"aux.levels.ui.0063d6e0600d","Steel enhancement":"aux.levels.ui.aff0a4f6d097","What does a Gold card normally pay if held at round end?":"aux.levels.ui.1b2081754828","$3":"aux.levels.ui.fe5fc5a67987","$300":"aux.levels.ui.3977c27d53b2","Three Jokers":"aux.levels.ui.17b6bb5a174a","Nothing ever":"aux.levels.ui.76f0a31f8140","What does a shop reroll normally replace?":"aux.levels.ui.2fd86e12dd29","The shop shelf cards":"aux.levels.ui.e9a2c924a14c","Your whole deck":"aux.levels.ui.1ef0d51103bc","Every voucher and pack":"aux.levels.ui.10eed081b009","The Boss effect":"aux.levels.ui.ce3e6c7af6a1","How many Antes are in a normal winning run?":"aux.levels.ui.8866d9c579c3","Eight":"aux.levels.ui.7f9966f44789","Two":"aux.levels.ui.94a72c074cfe","Twenty-five":"aux.levels.ui.792b3cc20511","One hundred":"aux.levels.ui.33169694d1bb","Which order usually helps within one scoring phase?":"aux.levels.ui.7e1c43c1eb85","Add Mult before multiplying Mult":"aux.levels.ui.758e8972aa34","Always multiply before adding Mult":"aux.levels.ui.f5397a218c05","Suit order is always irrelevant":"aux.levels.ui.e52e01578c3f","Put every Joker outside the tray":"aux.levels.ui.3263a563ce3f","Classic Poker Table":"aux.levels.ui.b4fca1929bfc","Neon Casino":"aux.levels.ui.neon_casino","Bug Hive":"aux.levels.ui.bug_hive","Mothim's Backboard":"aux.levels.ui.9dac93011505","Fancy Casino Slots":"aux.levels.ui.9c880b402a98","Sea Breeze":"aux.levels.ui.5df8a9054011","Shiny Amethyst":"aux.levels.ui.f32220317a31"," / {value1} XP":"aux.levels.ui.162f108f4a44","Level {value1} cap · all XP kept":"aux.levels.ui.79401134418f","XP to Level {value1} TBD":"aux.levels.ui.8ba68de48ba7","{value1} XP to Level {value2}":"aux.levels.ui.2ad74e9b9cf2","Current cap {value1} · all {value2} XP kept":"aux.levels.ui.37953695a336","{value1} XP required for Level {value2}{value3}":"aux.levels.ui.07256ec85380","All {value1} XP saved; the full bar does not spend the bank":"aux.levels.ui.99df6a248942","{value1} XP banked; next cost not specified":"aux.levels.ui.06c902016bd1","{value1} / {value2} XP":"aux.levels.ui.ba91a3dd336b","Increase Cap {value1} to {value2} progress: {value3} / {value4} Antes":"aux.levels.ui.d61fa4e22175","After reaching Level {value1}: win Small, Big and Boss in order in the same run and Ante. Skipped Blinds never count. The next cap starts a fresh counter. All XP stays saved.":"aux.levels.ui.298aaf6a33a2","{value1} to unlock cap {value2}":"aux.levels.ui.12b50fb8ec34","Current cap: {value1}. {value2} Each complete Ante requires Small, Big and Boss WIN receipts in order in the same run and Ante; skipped Blinds never count. Each cap starts fresh: 10 / 25 / 50 / 100 complete Antes after reaching Levels 10 / 20 / 30 / 35. Existing earned levels and caps stay unlocked; no historic whole-Ante credit is invented. All XP stays saved.":"aux.levels.ui.cc419e152ce7","Next claim in {value1}":"aux.levels.ui.6585a1662410","Level {value1}":"aux.levels.ui.39140b8816f7","MAX LEVEL!!! Level {value1}; {value2} XP saved":"aux.levels.ui.cadcc384a174","Next XP cost not specified; {value1} XP banked":"aux.levels.ui.eeee753a0988","{value1} of {value2} XP, {value3}; {value4}":"aux.levels.ui.d91c035b1e52","Banked XP: {value1} · all XP saved":"aux.levels.ui.fad78482b16c","+{value1} XP banked · cap {value2}":"aux.levels.ui.fca7b58aad46","Level cap {value1} · clear its Ante requirement":"aux.levels.ui.9218684158d5","Exp Interest +{value1} XP/s":"aux.levels.ui.90dcab158c44","{value1} Current bank: {value2} XP; next second: {value3} actual XP. Colour stays neutral through 1 XP/sec, gradually reaches yellow at 2 XP/sec, then grows greener up to 5 XP/sec.{value4}{value5}{value6}{value7}":"aux.levels.ui.ff75e0d3a881","Moving Mode · save movable-panel layouts · Custom table themes · All levels XP required halved · {value1}":"aux.levels.ui.f56e82a7ade0","Better Player Levels UI · clearer XP, rewards and completed / locked states · green +XP gain animations and a bouncing white XP-bar shine · {value1}":"aux.levels.ui.fd983ce532d1","Future XP costs another40% lower, stacking with Level10 (30% of original costs); no refunds · +1 hand and discard on every Boss · Cleaner UI and smoother buttons · richer colors and soft glows · dollar amounts yellow · Small Blind blue, Big Blind yellow, Boss Blind red · {value1}":"aux.levels.ui.6ee23633b64b","{value1} · Future XP costs an extra30% lower from 30→31 onward; stacks with Level10 halving and Level20 reduction (21% of original before integer rounding and potions); no refunds · Custom face-card photos (J/Q/K) · Enhanced UI and richer table colors · Upload your own background and card-back images · Customize every text font and color in Settings; reset text without changing photos or panel layouts":"aux.levels.ui.9cf1b5d5fea3","Maximum player level {value1} reached. Earlier rewards stay active.":"aux.levels.ui.2eb04acd9701","Next level {value1}: {value2}":"aux.levels.ui.1459bc544cb1","Next {value1}: {value2}":"aux.levels.ui.6fec95a016d6","{value1} · View Player Levels for full details":"aux.levels.ui.7010d9137036","Final normal entry-cost overrides apply to Levels {value1}, after permanent reductions. Discount Potion still takes another 10% off those normal requirements (rounded up). ":"aux.levels.ui.35c4d275bf62","{value1} XP to next":"aux.levels.ui.a3e234d42600"," · Level {value1}":"aux.levels.ui.4b3af8277a9b","Player levels · {value1}–{value2}":"aux.levels.ui.09867241265e","Maximum Faucet Level {value1} — no next level.":"aux.levels.ui.4a5664f3b1cc","Next {value1}: {value2} CPC (Coins Per Claim), {value3} CD":"aux.levels.ui.c41a6b3244cb","Next Faucet Level {value1}: {value2} Coins Per Claim (CPC), {value3} Cooldown (CD); base values before daily rates and potion effects. Click to preview.":"aux.levels.ui.596b3b974e1e","Faucet Lv{value1}":"aux.levels.ui.6c3a95a5acba","Total successful lifetime claims to reach Faucet Level {value1}: {value2}":"aux.levels.ui.5fa9f8c8ad8c","Appearance unlock: {value1} Earlier faucet appearance upgrades stay active.":"aux.levels.ui.6777107d84ec","Current task rate: {value1}%. Complete 1 qualifying run for 100%.":"aux.levels.ui.b24fb235c8f6","Next {value1} claims at the {value2}% daily tier, then {value3}%.":"aux.levels.ui.e71a3a73c911","Maximum faucet level {value1}. No further tier.":"aux.levels.ui.6fb8cfadc694","{value1} {value2} left until slowdown.":"aux.levels.ui.65607710b2b5","Unlock · {value1} coins":"aux.levels.ui.901472d003c0","No next level":"aux.levels.ui.5312b97d1304","Maximum player level":"aux.levels.ui.90876748e8ea","Next XP cost not specified; all XP retained":"aux.levels.ui.f25819949c81","Cap":"aux.levels.ui.1257ac04471d","Claim CAPTHA":"aux.levels.ui.ad68a3324e34","◉ The Coin Faucet is ready! Open faucet →":"aux.levels.ui.a20dabfc6eb5","Claim Free Coins":"aux.levels.ui.404be3f3c187","Faucet unavailable":"aux.levels.ui.43d1bb4b3a20","Open the faucet and solve the claim challenges":"aux.levels.ui.1cdb8be03cfb","The current balance, save ownership or clock cannot accept a claim.":"aux.levels.ui.ed701c907008","Ready!":"aux.levels.ui.91213ceb7548","Unavailable":"aux.levels.ui.ca1844969742","Level 1":"aux.levels.ui.b75cf05d6d2a","0 / 100 XP":"aux.levels.ui.f3fc6064e850","100 XP to Level 2":"aux.levels.ui.a261efba472b","Faucet · Lv25":"aux.levels.ui.aa868471c09c","View player levels":"aux.levels.ui.f846aca8830b","Player level experience":"aux.levels.ui.d29fee51b77b","Unlocks at player level 25":"aux.levels.ui.3460156682cc","Preview faucet levels":"aux.levels.ui.de65f8079d91","Faucet claim progress":"aux.levels.ui.eca3457d8873","Next XP cost awaiting confirmation · all XP saved":"aux.levels.ui.943240189d4d","Solve the claim challenges for free in-game coins":"aux.levels.ui.9d371371a25d"," coin":"aux.levels.ui.a178a7fea271"," coins":"aux.levels.ui.54358ea00495","Compound interest · paused":"aux.levels.ui.5973eb91d256","a green beetle":"aux.levels.ui.22a33b4ef0b3","Extra colour shine · static blue, red, gold and green highlights; original colours, readable text and motion settings stay intact":"aux.levels.ui.e445541d4be7","More dramatic Boss music · developing tension, moving harmony and tense rhythms, with a stronger final-boss climax":"aux.levels.ui.5dae15c973e6"," · Emerald companion available: your supplied beetle photo, game-only tips and encouragement":"aux.levels.ui.1a62db1746a4"," · Emerald progression unlocked: green E1–E10 bar below the photo during a run; fresh full-game wins earned at actual Level10+ advance each stage":"aux.levels.ui.5e10e5839a2d"," · Frenzy unlocked: 500 genuinely scored card triggers activate 15 seconds of rainbow Frenzy and ×1.5 final Mult (166 triggers from Level 35)":"aux.levels.ui.15734bbd0c0d"," · Six base Joker slots · Select up to 6 cards to play or discard · Frenzy now needs 166 genuinely scored card triggers · Three Pairs: 100 Chips ×8 Mult, +25 Chips/+2 Mult per level; Pallas · Quad House: 180 Chips ×14 Mult, +35 Chips/+4 Mult per level; Juno · Double-Triple of a Kind: 120 Chips ×10 Mult, +20 Chips/+4 Mult per level; Venus Rock · Six of a Kind: 150 Chips ×10 Mult, +30 Chips/+3 Mult per level; Planet Y":"aux.levels.ui.f54a86a01acf","Music unlocked · Change username in Settings → Change username → Confirm":"aux.levels.ui.92fb25712016","Interest unlocked · Cleaner game layout: compact stats, grouped Run / Tools controls and more room for cards":"aux.levels.ui.cc4d1a7109e9","Four base Joker slots":"aux.levels.ui.c3986e8d8c85","Five base Joker slots · Emotional music unlocked: Last Chance":"aux.levels.ui.2ec3a602bafa","Smart number abbreviations":"aux.levels.ui.80220b003c53","Manual passive XP · 0.01/sec, 10-minute session, then 5-minute cooldown":"aux.levels.ui.a6831b469325","Passive XP increases to 0.025 every second for 10-minute sessions, then a 5-minute cooldown":"aux.levels.ui.1bbfd47eb010","Potions unlocked · hold 2, drink for a 2-minute effect. Boss wins: base 1 in 10 drop chance, capped at 5 in 10.":"aux.levels.ui.14471419e112","Passive XP sessions last 20 minutes":"aux.levels.ui.7909190c155b","Unlock Theorem Reach Surveys · Passive XP cooldown reduced to 4 minutes":"aux.levels.ui.20ad162e567b","Double XP from now on":"aux.levels.ui.c9cf9b6a4705","Passive XP sessions last 30 minutes · Base passive XP increases to 0.05/sec (0.1 XP/sec with Level 15 double XP)":"aux.levels.ui.2ef761428a63","Permanent +25% luck · listed probabilities ×1.25; stacks with Oops and caps at 100%":"aux.levels.ui.00991737774c","Unlock Bitlabs Surveys · Earn $1 each time an active Boss special effect triggers · one reward per ability activation, not per affected card":"aux.levels.ui.6251513eba38","Stock Market · fictional game-dollar predictions using public Binance BTC prices; no real money":"aux.levels.ui.62ea740ddc00","Animations20% quicker · +20% manual XP (gameplay, surveys and faucet); not passive, Knowledge or interest":"aux.levels.ui.5ce6478a32d8","+$1 at every cleared-round cashout":"aux.levels.ui.4c33d5827537","Everything in the run shop costs $1 less, after existing discounts; floor $0 · Casino soundtrack unlocked":"aux.levels.ui.b22c96f74381","Unlock CPX Research Surveys · Coin faucet · base10 XP per successful claim, with manual22, Exp Potion and Exp Jokers (not Level15). Starts at 50% task rate; reach Ante 4 in 1 qualifying run each day for full task rate. Repeated claims reduce the daily claim tier.":"aux.levels.ui.ff12575787c7","Compound interest improves to current bank ×0.015%, with no payment ceiling":"aux.levels.ui.7b8c17e2aa43","Two more original soundtracks: Starlight Felt and Copper Groove":"aux.levels.ui.e05cf7cff27b","Non-spam in-game faucet-ready notification; no browser permissions":"aux.levels.ui.20bfdc60ebb9","Fourteen decks and three stakes unlock on the main screen":"aux.levels.ui.4e8ce5229a16","Fullscreen and exit controls; OS minimizing remains a device control":"aux.levels.ui.1982d56e4324","Merge two stored potions, retaining both effects for one 120-second lifetime":"aux.levels.ui.0b02333ddd7f","+$2 at the end of every cleared round":"aux.levels.ui.268db3145f3b","Emerald: tap the photo or progress bar for her own roadmap, with the current level bordered; fresh-win progress and percentage · Auto Speak for 5 minutes, then 1 minute cooldown · George Street Shuffle and Mining by Moonlight licensed recordings; Poker Face opens the exact official Spotify track externally, not offline audio":"aux.levels.ui.172c3a8a5b8f","Emerald reflects a stronger emerald-green shine":"aux.levels.ui.4091e1349b2d","Emerald appears on every screen, including surveys · Exactly “Trick Question!!!” only on a genuine attention-check question":"aux.levels.ui.c0955075c2a3","Passive Money below Coin faucet, matching the Passive XP layout with a yellow glow and $ € £ symbols · +$0.01 per observable foreground second into the current-run Bank for 10 minutes, then 5 minutes cooldown · Higher Bank gives a higher-pitched money sound; no offline catch-up":"aux.levels.ui.7d1c4602dc17","Richer textured colours, reflected lights, cleaner interface and extra shine; question ink and survey answer media stay unchanged":"aux.levels.ui.67a11fa93b06","Passive Money sessions last 20 minutes, then 4 minutes cooldown; existing sessions keep their captured duration":"aux.levels.ui.ec808c9444d1","Permanent +1 hand size; no free immediate draw, extra selection or Joker slot":"aux.levels.ui.d45192c949dd","Passive Money sessions last 30 minutes, then 2 minutes 30 seconds cooldown; existing sessions keep their captured duration":"aux.levels.ui.f3e1f6359725","Keep building your poker adventure":"aux.levels.ui.5dc809cffa30","Music + change username in Settings":"aux.levels.ui.d9f1810a3918","Interest + compact game UI":"aux.levels.ui.6b1fa92b6a35","4 Joker slots":"aux.levels.ui.5791f579c1e7","5 Joker slots + emotional music (Last Chance) + Emerald companion":"aux.levels.ui.096d2e92e9e3","Blind targets -2.5% (×0.975)":"aux.levels.ui.12a658cf835d","Smart numbers":"aux.levels.ui.730950f34082","Blind targets -5% (×0.95), independently":"aux.levels.ui.fb81ac3081c4","Passive XP 0.01/s · 10min":"aux.levels.ui.debb96279d19","Emerald E1–E10 bar + Moving Mode + themes + half XP costs + optional +1 hand/×1.05 chips/×1.01 Mult/-$3 deal":"aux.levels.ui.a54b2befae6f","Passive XP 0.025/s":"aux.levels.ui.8f7bd518e738","Potions · 2 slots":"aux.levels.ui.198ffcee7bc5","Passive XP 20min":"aux.levels.ui.f708d1bea2e1","Theorem + 4min CD":"aux.levels.ui.4475a5cb8542","Double XP":"aux.levels.ui.c65b6f15b160","Passive 30min + 0.1 XP/s":"aux.levels.ui.a769e5c76ed4","+25% luck":"aux.levels.ui.b1704a1d23d3","XP visuals + clearer UI + 0–10 XP decimals in Settings":"aux.levels.ui.4453703fe0ea","Bitlabs +$1/Boss effect":"aux.levels.ui.9be062e0c349","Extra 40% XP discount + Exp Interest + Boss buffs":"aux.levels.ui.b4efb474d299","Stock Market":"nav.market","20% quicker +20% manual XP":"aux.levels.ui.104632a1c4e5","+$1/cleared round":"aux.levels.ui.c2489422f35a","Shop $1 cheaper + casino music":"aux.levels.ui.efd34e43a5b3","CPX + coin faucet":"aux.levels.ui.5818946278e1","Compound interest rate 0.015% · no payment ceiling":"aux.levels.ui.a821ffb47a9c","Two new soundtracks":"aux.levels.ui.f43ee424de83","Faucet-ready notification":"aux.levels.ui.4d7c4e971c6f","Fourteen decks + three stakes":"aux.levels.ui.cf11d6466825","Compound0.025% · no payment ceiling + greener XP + extra30% XP discount + Enhanced UI + photos + text font/color":"aux.levels.ui.fbce7c3824f6","Fullscreen + exit":"aux.levels.ui.9cf46c5c26fa","Frenzy 500/15s + merge potions":"aux.levels.ui.538e3ff7a42a","Extra colour shine":"aux.levels.ui.e79b357c15c4","6 Joker slots + 6-card play/discard + Frenzy166 + four new hands/planets + $2/cleared round":"aux.levels.ui.8ee76538ab0d","Emerald roadmap + win % + Auto Speak5min / CD1min + 2 licensed songs + external Poker Face":"aux.levels.ui.cb5fa98422b4","More dramatic Boss music":"aux.levels.ui.b1b1e610eb3a","Emerald green reflected shine":"aux.levels.ui.84d5571acd67","Emerald all screens + genuine Trick Question!!!":"aux.levels.ui.57bceaddab3d","Passive Money $0.01/s · 10min / CD5min":"aux.levels.ui.b0d032fc5802","Richer textures, lights + cleaner shine":"aux.levels.ui.6a6601e26a25","Passive Money20min / CD4min":"aux.levels.ui.1fe96137a964","Permanent +1 hand size":"aux.levels.ui.2d6b07063eac","Passive Money30min / CD2min30sec":"aux.levels.ui.97b57275ec97","Max level":"aux.levels.ui.8a0a44eccad0","Keep ":"aux.levels.ui.95589b5c4cc6","LEVEL UP!":"aux.levels.ui.676c31534af0","Level":"aux.levels.ui.1709305c9fa9","Table theme":"settings.theme","· unlocks at level 10":"aux.levels.ui.ffc617bf38f0","View separate faucet graph":"aux.levels.ui.801a7d03ec92"," · Level 25":"aux.levels.ui.afbdbe7765f6","Configured XP requirements:":"aux.levels.ui.c7a86c2c0ce1","player level 25 → 26 currently needs":"aux.levels.ui.9a7f29b03a8b","TBD":"aux.levels.ui.03626549a59a"," XP; level 35 → 36 currently needs ":"aux.levels.ui.30e0c68a2ce9"," XP, including permanent reductions and any active Discount Potion. ":"aux.levels.ui.810fce653994","For other configured transitions from Level 35 onward, growth is ×":"aux.levels.ui.0f11114f22aa"," per level before integer rounding and permanent reductions; overridden entries do not use this formula. Faucet levels 3 / 14 use ":"aux.levels.ui.d21bdcf685fc","MAX PLAYER LEVEL":"aux.levels.ui.2f99273b1bce","XP to next not supplied yet":"aux.levels.ui.17989085ad72","Your level persists across runs. Rewards apply immediately; XP at a locked cap is banked, not lost.":"aux.levels.ui.cd3ad306d393","Base action XP: 1 per actual $1 spent, +3 per shop Joker purchase, +3 per successful Tarot use, +5 per Small/Big Blind skip, and 1 per card played. Small/Big/Boss wins: 3/5/10 × Ante. Positive hand-level gains: 3 XP each. Level15, Exp Potion, active physical Exp Jokers and manual22 multipliers apply to action rewards. Compound interest has no payment ceiling; Knowledge keeps its separate native rules.":"aux.levels.ui.b09426842348","Buff pages":"aux.levels.ui.cea868a23797","✓ Completed":"aux.levels.ui.f4d5add8d779","● Current":"aux.levels.ui.f67de536c33b","Locked":"common.locked","XP to next awaiting confirmation":"aux.levels.ui.e429cdfa575a","Next reward · Level":"aux.levels.ui.5e36afe333a9","Next reward":"aux.levels.ui.03c488a3ac4d","Maximum player level reached.":"aux.levels.ui.49ceac5284b5","No further rewards specified yet.":"aux.levels.ui.7a381229ab23","Your player level progress":"aux.levels.ui.72616f6a4681","Current reward":"aux.levels.ui.5ecca2607c66","✓ Current reward · Level":"aux.levels.ui.b61f18e76711","Reward roadmap":"aux.levels.ui.934271c57376","Levels":"aux.levels.ui.b14821319ef8","Player level rewards":"settings.levelRewards","XP, level caps & balancing details":"aux.levels.ui.ff309c9c9d62","Maximum Faucet Level":"aux.levels.ui.a4ba0d59edbc","Faucet Level":"aux.levels.ui.236deb54413b","Cumulative successful lifetime claims, not player XP.":"aux.levels.ui.b756ab87b713","Faucet levels unlock at Player Level 25.":"aux.levels.ui.e076b76f44b0","Maximum faucet level — no next level or claims requirement.":"aux.levels.ui.d0a325fac549","Green border around the faucet level; its underline is removed.":"aux.levels.ui.c42c5b42a153","Bold claims counter.":"aux.levels.ui.b8504ffad742","Livelier colours inside the claim bar.":"aux.levels.ui.8ebeb795cd3c","Thin green border around the claim bar.":"aux.levels.ui.2e02a2bd9d8a","Bold claim percentage shown to 2 decimal places.":"aux.levels.ui.f099d9a55962","Animated claim bar with a white inner glow and a soft green aura.":"aux.levels.ui.b700a48ae3cf","Base cooldown:":"aux.levels.ui.098e3b888ae9","All Faucet Level 2–7 appearance upgrades stay active.":"aux.levels.ui.cdb4d467630f","Classic Faucet appearance.":"aux.levels.ui.54d6f0a1e2ed"," — Current":"aux.levels.ui.4daf92a6352c"," — Completed":"aux.levels.ui.43a2324f71a3"," — Preview":"aux.levels.ui.c0b5a78edc9c","Faucet Levels":"aux.levels.ui.d2bfccadc94e","Your current faucet progress":"aux.levels.ui.c391355eff8d","Preview only — viewing levels does not claim coins, spend anything or unlock rewards. Faucet levels use cumulative successful lifetime claims, not player XP.":"aux.levels.ui.28fe3bd5c66b","Preview Faucet Level":"aux.levels.ui.2adf2987ddbc","Current":"aux.levels.ui.e0d1b68224bf","Completed":"aux.levels.ui.22a970d2e5b1","Locked reward preview":"aux.levels.ui.f946bbae4a43","Maximum level":"aux.levels.ui.777774aaf270","No next faucet level.":"aux.levels.ui.1ad70e663a67","Base rewards are before daily task and claim-tier rates. Potions may shorten the cooldown. Your existing claim countdown is unchanged.":"aux.levels.ui.b65ec749c8fe","Back to Faucet":"aux.levels.ui.5e4f3834bb03","Faucet rate":"aux.levels.ui.98fb381df63b","✓ Daily task done · full task rate unlocked":"aux.levels.ui.4b17470e9b73","Daily task · reach Ante 4 in 1 qualifying run":"aux.levels.ui.86b49b83c37f"," qualifying run today. ":"aux.levels.ui.8fd073688a97","Daily claim tiers still apply.":"aux.levels.ui.b30c5c5a3325","Today:":"aux.levels.ui.0a0e3e74b3cc","Lowest daily claim tier until midnight.":"aux.levels.ui.7135e50f7959","Daily claim reward tiers":"aux.levels.ui.3650da98f969","Earned today · coins":"aux.levels.ui.17f157fa29db","Total claims":"aux.levels.ui.57da3528bfd5","Daily reset: midnight · Atlantic/Canary. Fractional coins are saved, never discarded.":"aux.levels.ui.54b0e02633c7","Reward":"aux.levels.ui.55ac8cbae095","· new claim cooldown":"aux.levels.ui.0377b723dc89","Coin balance:":"aux.levels.ui.61c5a2eae9e3","This claim threshold is awaiting confirmation; all claims are saved.":"aux.levels.ui.b57b318f00cd","Successful lifetime claims count cumulatively toward your faucet level; they never reset on a level-up.":"aux.levels.ui.039249035a7e","Faucet graph & data":"aux.levels.ui.38c6ef4e75f7","Coins have no cash value. This local challenge is not secure anti-bot verification.":"aux.levels.ui.67a36b44d237","Coin Faucet":"aux.levels.ui.fee3df235f87","Unlocks at actual player Level 25.":"aux.levels.ui.ced0fe0e51a2","FREE IN-GAME COINS":"aux.levels.ui.8b4509b0904e","The Coin Faucet":"aux.levels.ui.409db68707c2","Next claim:":"aux.levels.ui.f528b5eb72ef","Joker unlocks":"aux.levels.ui.b5aa92c60c10","Free coin faucet":"aux.levels.ui.07722d2e5844","Free coins · human check":"aux.levels.ui.77679184b8a4","Solve this arithmetic check:":"aux.levels.ui.d351c16eb8d7","Type the six characters shown below:":"aux.levels.ui.fd6a3f33438a","Six character visual challenge":"aux.levels.ui.de974bcedcfd","Answer":"aux.levels.ui.b2a3aa602762","Characters":"aux.levels.ui.6fac39e2845b","Continue":"common.continue","Use an accessible arithmetic check":"aux.levels.ui.27cbff08780c","No further slowdown today.":"aux.levels.ui.f71536f725bb","Daily slowdown information is unavailable.":"aux.levels.ui.a222fd281337","Thanks for claiming the faucet!":"aux.levels.ui.5bf081a37031","Successful faucet claim":"aux.levels.ui.f3f0c1e36289","Claimed":"common.claimed","Close":"common.close","claims":"aux.levels.ui.a61808fe40fe","Faucet graph locked":"aux.levels.ui.d3c0acb7b298","Reach Player Level 25 to unlock the faucet graph.":"aux.levels.ui.fa6efd2cade1","coins":"aux.levels.ui.62f014cb3162","Faucet graph":"aux.levels.ui.271328204c0f","The faucet graph module is missing.":"aux.levels.ui.5e53690d937f","Faucet level graph · not player XP":"aux.levels.ui.5e537baf441d","Coin Joker unlocks":"aux.levels.ui.2a248a424c24","Your coins are saved. The Joker unlock roster and prices have not been specified yet, so no prices have been invented.":"aux.levels.ui.e5136c252483","Balance:":"aux.levels.ui.e0351221d473","✓ Unlocked":"aux.levels.ui.3653023a7015","Permanent unlock; then eligible in shops and packs.":"aux.levels.ui.3fc2977c7865","Free coins · Balatro question":"aux.faucet.quiz.title","One answer. A wrong answer closes the claim.":"aux.faucet.quiz.oneAnswer","TBD":"aux.levels.ui.tbd","{value1} / {value2} claims":"aux.levels.ui.5d9c869b96e6","{value1} claim to the next level!":"aux.levels.ui.c7f5ba548929","{value1} claims to the next level!":"aux.levels.ui.1c3b822dd71c"});
function _auxSource(source){if(typeof source!=='string')return source;const key=_auxKeys[source]||globalThis.BOTranslation?.keyFor?.(source);return key?_aux(key,source):source;}


// Source-explicit text/attribute bindings: no scanning English text, DOM-source recovery or user-data inference.
const _auxDisplayValues=new WeakMap();
function _auxInline(key,fallback,params){return '<span data-i18n-inline="true" data-i18n="'+_auxEsc(key)+'"'+(params?' data-i18n-params="'+_auxEsc(JSON.stringify(params))+'"':'')+'>'+_auxEsc(_aux(key,fallback,params))+'</span>';}
function _auxAttribute(attribute,quote,key,fallback,params){return _auxEsc(_aux(key,fallback,params))+quote+' data-i18n-'+attribute+'='+quote+_auxEsc(key)+(params?quote+' data-i18n-params='+quote+_auxEsc(JSON.stringify(params)):'');}
function _auxValue(key,fallback,params){const value=new String(_aux(key,fallback,params));_auxDisplayValues.set(value,{key,fallback,params});return value;}
function _auxSourceValue(source){if(typeof source!=='string')return source;const key=_auxKeys[source]||globalThis.BOTranslation?.keyFor?.(source);return key?_auxValue(key,source):source;}
function _auxValueHTML(value){const binding=value&&typeof value==='object'&&_auxDisplayValues.get(value);return binding?_auxInline(binding.key,binding.fallback,binding.params):_auxEsc(value);}

// Exact keyed projection of source-explicit bindings, before native equality checks.
// Never traverses the live document and never invokes an economy/controller/render callback.
function _auxMarkup(html){return globalThis.BOI18n?.projectHTML?.("levels",html)??html;}
function _auxSetText(element,key,fallback,params){const text=_aux(key,fallback,params);element.textContent=text;element.setAttribute?.('data-i18n',key);if(params)element.setAttribute?.('data-i18n-params',JSON.stringify(params));globalThis.BOTranslation?.bindText?.(element,key,params||{});return text;}
function _auxSetAttribute(element,attribute,key,fallback,params){const text=_aux(key,fallback,params);if(element.nodeType===9&&attribute==='title'){element.title=text;const leaf=element.querySelector('title');if(leaf)_auxSetText(leaf,key,fallback,params);return text;}element.setAttribute(attribute,text);element.setAttribute('data-i18n-'+attribute,key);if(params)element.setAttribute('data-i18n-params',JSON.stringify(params));globalThis.BOTranslation?.bindAttribute?.(element,attribute,key,params||{});return text;}


let api=null,timer=null,attempt=null,serial=0,roadmapPage=0,graphMetric='claims',detailCostSignature=null;
let xpHud=null,xpGain=null,xpGainTimer=null,xpGainAmount=0,xpCriticalAmount=0;
let levelArt=null,levelArtTimer=null,levelArtObserver=null;
const xpAwardsSeen=new WeakSet(),XP_GAIN_LIFETIME=1400;
const critReward='Permanent +1% CRIT per actual scoring card trigger';
const $=s=>document.querySelector(s),P=()=>root.BOProgress,progress=()=>api.getProgress();
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const themes=[{id:'classic',name:'Classic Poker Table',unlockLevel:10},{id:'mothim',name:"Mothim's Backboard",unlockLevel:10},{id:'casino',name:'Fancy Casino Slots',unlockLevel:10},{id:'sea',name:'Sea Breeze',unlockLevel:10},{id:'amethyst',name:'Shiny Amethyst',unlockLevel:10},{id:'retro',name:'Retro Balatro',unlockLevel:50},{id:'neon-casino',name:'Neon Casino',unlockLevel:15},{id:'bug-hive',name:'Bug Hive',unlockLevel:25}];
const quiz=[
 ['What are Jokers mainly used for?',['Changing scoring and adding bonuses','Replacing every Ace','Skipping every Boss automatically','Deleting the shop'],0],
 ['What does a Planet card normally upgrade?',['A poker hand type','The graphics resolution','Your device volume','Only the next discard'],0],
 ['Five cards of the same suit form which hand?',['Flush','Pair','High Card','Three of a Kind'],0],
 ['What does a Red Seal do?',['Retriggers its card','Changes every suit to Hearts','Adds a permanent Joker slot','Pays interest'],0],
 ['When does a Purple Seal create a Tarot card?',['When its card is discarded','Only when you buy a voucher','Whenever you skip a Boss','When you close the game'],0],
 ['Where does a Steel card normally give its multiplier?',['While held in hand','Only when sold','Only in the draw pile','Only inside a pack'],0],
 ['What is the usual scoring bonus of a Glass card?',['X2 Mult when scored','Exactly $10 interest','Five extra hands','A free Boss reroll'],0],
 ['Which blinds can normally be skipped for a tag?',['Small and Big Blinds','Only Boss Blinds','Every blind without exception','No blinds'],0],
 ['What is the normal goal of a blind?',['Reach its target score before hands run out','Play exactly ten hands','Sell all Jokers','Discard all Aces'],0],
 ['What does a Negative Joker edition add?',['An extra Joker slot','A free win','A new Ante','A permanent discard penalty'],0],
 ['What is the basic scoring calculation?',['Chips multiplied by Mult','Money divided by cards','Ante plus your age','Discards times interest'],0],
 ['Which upgrade normally gives +30 Chips to a scoring card?',['Bonus enhancement','Gold enhancement','Blue Seal','Steel enhancement'],0],
 ['What does a Gold card normally pay if held at round end?',['$3','$300','Three Jokers','Nothing ever'],0],
 ['What does a shop reroll normally replace?',['The shop shelf cards','Your whole deck','Every voucher and pack','The Boss effect'],0],
 ['How many Antes are in a normal winning run?',['Eight','Two','Twenty-five','One hundred'],0],
 ['Which order usually helps within one scoring phase?',['Add Mult before multiplying Mult','Always multiply before adding Mult','Suit order is always irrelevant','Put every Joker outside the tray'],0]
];
function randomInt(n){if(root.crypto?.getRandomValues){const a=new Uint32Array(1);root.crypto.getRandomValues(a);return a[0]%n}serial=(serial*1664525+1013904223+(Date.now()%65521))>>>0;return serial%n}
function shuffled(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
// Clean binary floating-point noise in presentation only; never write the earned-XP ledger.
 function number(n){const shown=typeof n==='number'&&Number.isFinite(n)&&!Number.isInteger(n)?Number(n.toPrecision(15)):n;return api.format?api.format(shown):String(shown)}
// Actual Level18 unlocks optional display precision; no raw award/bank/receipt is rounded here.
function xpDecimals(){const n=progress().level>=18?api.getSettings?.()?.xpDecimals:undefined;return Number.isInteger(n)&&n>=0&&n<=10?n:5}
function xpDisplayValue(n){return typeof n==='number'&&Number.isFinite(n)?Number(n.toFixed(xpDecimals())):n}
function xpNumber(n){const shown=xpDisplayValue(n);return api.format?api.format(shown):String(shown)}
// Full, un-abbreviated display amounts retain grouping; raw XP stays in the model/data.
function exactXp(n){const canonical=P().format(xpDisplayValue(n),1),localized=root.BOI18nAuthored?.numberText?.(canonical,{group:true});if(localized!==undefined)return localized;const parts=canonical.split('.');parts[0]=parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,',');return parts.join('.')}
function numberParameter(n){const shown=typeof n==='number'&&Number.isFinite(n)&&!Number.isInteger(n)?Number(n.toPrecision(15)):n;return api.formatParameter?api.formatParameter(shown):number(n)}
function xpNumberParameter(n){const shown=xpDisplayValue(n);return api.formatParameter?api.formatParameter(shown):xpNumber(n)}
function exactXpParameter(n){return root.BOI18nAuthored?.numberParameter?.(P().format(xpDisplayValue(n),1),{group:true})??exactXp(n)}
function percentParameter(value){return root.BOI18nAuthored?.numberParameter?.(String(value),{percent:true})??String(value)}
function percentHtml(value){const H=root.BOI18nAuthored;if(String(value)==='TBD')return H?.sourceSpan?H.sourceSpan('aux.levels.ui.03626549a59a','TBD'):escape(value);return H?.sourceSpan&&H?.numberParameter?H.sourceSpan('uiC.numeric.value','{value}',{value:H.numberParameter(String(value),{percent:true})}):escape(value)}
// Numeric bank colour is independent of the changing next-level denominator.
const XP_BANK_GREEN_AT=20000,XP_BASE_COLOUR=[242,238,225],XP_STRONG_GREEN=[62,255,126],INTEREST_BASE_COLOUR=[177,233,203],INTEREST_YELLOW=[247,209,84];
function mixColour(from,to,t){return 'rgb('+from.map((n,i)=>Math.round(n+(to[i]-n)*t)).join(', ')+')'}
function bankPresentation(p,v){const active=p.level>=30,greenness=active?Math.min(1,Math.max(0,Math.log1p(p.xp)/Math.log1p(XP_BANK_GREEN_AT))):0;const maximum=v.maxLevel||v.capped,textKey=maximum?'uiC.xp.maximum':'uiC.numeric.value',textSource=maximum?'MAX LEVEL!!!':'{value}',/* Level 18 promises a decimal-place setting for the XP readout. The compact
   parameter abbreviates (7.07K), which silently overrides that setting, so the
   HUD numerator uses the exact grouped parameter the title already uses. */
params={amount:exactXpParameter(p.xp),...(maximum?{}:{value:exactXpParameter(v.configurationMissing?p.xp:v.shownXp)})},titleKey=active?'uiC.xp.bankFullTitle':'uiC.xp.bankTitle',titleSource=active?'Current XP bank: {amount} XP · Bank colour grows with the numeric bank, reaching strong green at 20,000 XP.':'Current XP bank: {amount} XP';return {active,greenness,colour:active?mixColour(XP_BASE_COLOUR,XP_STRONG_GREEN,greenness):'',text:_aux(textKey,textSource,params),title:_aux(titleKey,titleSource,params),textKey,textSource,titleKey,titleSource,params}}
function xpNumeratorHtml(p,v){const n=bankPresentation(p,v);return '<span class="player-xp-numerator" data-xp-bank="'+p.xp+'" data-xp-bank-greenness="'+n.greenness+'" data-xp-bank-colour-active="'+n.active+'"'+(n.colour?' style="--xp-numerator-colour:'+n.colour+'"':'')+' title="'+_auxAttribute('title','"',n.titleKey,n.titleSource,n.params)+'" data-i18n="'+n.textKey+'">'+escape(n.text)+'</span>'}
function paintXpFraction(p,v){const fraction=$('#player-xp-fraction');if(!fraction.querySelector('#player-xp-numerator'))fraction.innerHTML='<span id="player-xp-numerator" class="player-xp-numerator"></span><span class="player-xp-denominator"></span>';fraction.dataset.xpCostMultiplier=String(v.interestCostMultiplier||1);const n=bankPresentation(p,v),numerator=fraction.querySelector('#player-xp-numerator');_auxSetText(numerator,n.textKey,n.textSource,n.params);numerator.dataset.xpBank=String(p.xp);numerator.dataset.xpBankGreenness=String(n.greenness);numerator.dataset.xpBankColourActive=String(n.active);if(n.colour)numerator.style.setProperty('--xp-numerator-colour',n.colour);else numerator.style.removeProperty('--xp-numerator-colour');_auxSetAttribute(numerator,'title',n.titleKey,n.titleSource,n.params);fraction.querySelector('.player-xp-denominator').textContent=v.maxLevel||v.capped?'':_aux("aux.levels.ui.162f108f4a44"," / {value1} XP",{value1:(v.required===null?'?':exactXp(v.required))});
  /* Exact XP can be long ("7,070.00000 / 72,000.00000 XP"). Shrink the caption
     before it can wrap or spill: the readout must stay one legible line. */
  const xpLen=(numerator.textContent||'').length+(fraction.querySelector('.player-xp-denominator').textContent||'').length;
  fraction.style.fontSize=xpLen>30?'8.5px':xpLen>24?'9.5px':xpLen>18?'10.5px':'';}
function remainingText(v){return (v.maxLevel?_aux("aux.levels.ui.5312b97d1304","No next level"):v.configurationMissing?_aux("aux.levels.ui.8ba68de48ba7","XP to Level {value1} TBD",{value1:(v.level+1)}):_aux("aux.levels.ui.2ad74e9b9cf2","{value1} XP to Level {value2}",{value1:(exactXpParameter(v.remainingXp)),value2:(v.level+1)}))}
function remainingHtml(v){return (v.maxLevel?_auxInline("aux.levels.ui.5312b97d1304","No next level"):v.configurationMissing?_auxInline("aux.levels.ui.8ba68de48ba7","XP to Level {value1} TBD",{value1:(v.level+1)}):_auxInline("aux.levels.ui.2ad74e9b9cf2","{value1} XP to Level {value2}",{value1:(exactXpParameter(v.remainingXp)),value2:(v.level+1)}))}
function paintFractionTitle(v){$('#player-xp-fraction').title=v.maxLevel||v.capped?_aux("aux.levels.ui.99df6a248942","All {value1} XP saved; the full bar does not spend the bank",{value1:(exactXpParameter(v.xp))}):v.configurationMissing?_aux("aux.levels.ui.06c902016bd1","{value1} XP banked; next cost not specified",{value1:(exactXpParameter(v.xp))}):_aux("aux.levels.ui.ba91a3dd336b","{value1} / {value2} XP",{value1:(exactXpParameter(v.shownXp)),value2:(exactXpParameter(v.required))})}
// Project the live readouts, without touching actual XP, gates or rewards.
 const displayAllowed=key=>api.displayAllowed?.(key)!==false;
 const levelNumber=p=>displayAllowed('playerLevel')?number(p.level):'???';
 const percentReadout=value=>value==='TBD'?_aux('aux.levels.ui.03626549a59a','TBD'):(root.BOI18nAuthored?.numberText?.(value,{percent:true})??value);
 function hudProgressSpeech(p,v,percent,showFraction,showLevel){
  if(!showFraction)return percentReadout(percent);
  if(v.maxLevel||v.capped)return _aux('aux.levels.ui.cadcc384a174','MAX LEVEL!!! Level {value1}; {value2} XP saved',{value1:showLevel?v.level:'???',value2:exactXpParameter(p.xp)});
  if(v.configurationMissing)return _aux('aux.levels.ui.eeee753a0988','Next XP cost not specified; {value1} XP banked',{value1:exactXpParameter(p.xp)});
  return _aux('aux.levels.ui.d91c035b1e52','{value1} of {value2} XP, {value3}; {value4}',{value1:exactXpParameter(v.shownXp),value2:exactXpParameter(v.required),value3:percentParameter(percent),value4:remainingText(v)});
 }
 function paintHudReadout(p,v){
  const showLevel=displayAllowed('playerLevel'),showFraction=displayAllowed('xpFraction');
  _auxSetText($('#player-level-label'),'aux.levels.ui.39140b8816f7','Level {value1}',{value1:showLevel?numberParameter(p.level):'???'});
  const fraction=$('#player-xp-fraction');fraction.parentElement.hidden=!showFraction;
  if(showFraction){paintXpFraction(p,v);paintFractionTitle(v);}
  else{if(fraction.innerHTML)fraction.innerHTML='';fraction.removeAttribute('title');fraction.removeAttribute('data-xp-cost-multiplier');}
  const full=v.maxLevel||v.capped,percent=full?'100%':v.percentText,value=full?100:v.percent;
  $('#player-xp-percent').innerHTML=percentHtml(percent);
  const track=$('#player-xp-progress');track.setAttribute('aria-valuenow',String(value));track.setAttribute('aria-valuetext',hudProgressSpeech(p,v,percent,showFraction,showLevel));
  $('#player-xp-fill').style.width=value+'%';
 }
 function refreshDisplay(){
  if(!api||!P()||!$('#player-xp-fill'))return;
  const p=progress(),v=P().progress(p,xpConfig());paintHudReadout(p,v);paintSummaryReadout(p,v);paintRanks();
 }
 function capGateHtml(g){return '';}
function paintCapGate(v){
 let el=$('#player-ante-gate');
 if(!v.capGate?.active){el?.remove();return}
 if(!el){el=document.createElement('div');el.id='player-ante-gate';el.className='cap-ante-progress';$('#player-xp-cap').insertAdjacentElement('afterend',el)}
 const html=capGateHtml(v.capGate);if(el.innerHTML!==html)el.innerHTML=html;
 el.dataset.cap=String(v.capGate.cap);el.dataset.clears=String(v.capGate.clears);el.dataset.requiredClears=String(v.capGate.requiredClears);
}
function capRulesText(p){
 const g=P().progress(p,xpConfig()).capGate;
 return _aux("aux.levels.ui.cc419e152ce7","Levels run freely from 1 to 100 with no level caps. Every level costs its normal XP; all XP stays saved.",{value1:(number(g.cap)),value2:''});
}
function time(ms){const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
const xpConfig=()=>api.playerXpConfig?.()||{};
function xpCostSignature(){const c=xpConfig();return JSON.stringify([progress().level,P().cost(1,c),c.level25Cost??null,c.exponentialBase??null,c.exponentialFactor??null,c.costOverrides??null,P().progress(progress(),c).interestCostMultiplier||1,P().progress(progress(),c).required,P().costPolicy(progress())?.policyId||null])}
const playerMax=()=>P().MAX_PLAYER_LEVEL||100;
const faucetMax=()=>P().MAX_FAUCET_LEVEL||50;
function info(){return P().faucetInfo(progress(),Date.now(),api.faucetConfig?.()||{})}
const faucetNotified=new Set();
let faucetAssisting=false,fskSolving=false,fskChallenge=null,fskConfirmation=null;
const fskOwnedControls=new WeakSet(),fskOwnedRequests=new WeakSet(),fskFencedControls=new WeakMap();
const FSK_CONFIRM='Please Emerald, claim it!!!';
// Host owns actual Emerald E5/slot/conduct/cloud eligibility. Never infer E5 from player level.
function emeraldAssistView(f){try{if(f===null||f===undefined)return null;const view=api?.emeraldAssist?.();return !document.hidden&&f?.level>=7&&f.unlocked&&claimable(f)&&view?.eligible===true&&typeof view.stamp==='string'&&view.stamp.length?view:null}catch(_){return null}}
// Controls are minted as owned nodes in paint; parsed HTML/console-created copies never authorize jobs.
function emeraldAssistButton(f){return ''}
function paintEmeraldAssist(f){
 const visible=!faucetAssisting&&!!emeraldAssistView(f);
 document.querySelectorAll('.faucet-mini,.faucet-progress-box').forEach(box=>{
  const track=box.querySelector('.faucet-claim-track'),buttons=box.querySelectorAll('[data-level-action="emerald-claim"]');
  if(!visible||!track||box.closest('#faucet-level-preview')){buttons.forEach(el=>el.remove());return}
  let button=[...buttons].find(el=>fskOwnedControls.has(el));buttons.forEach(el=>{if(el!==button)el.remove()});
  if(!button){button=document.createElement('button');button.type='button';button.className='btn small emerald-faucet-assist';button.dataset.levelAction='emerald-claim';fskOwnedControls.add(button);_auxSetText(button,'fsk.request','Emerald, Claim The Faucet!!!');track.insertAdjacentElement('beforebegin',button)}
 });
}
function claimable(f){return f.claimable===true&&api.canNotify?.()!==false}
function faucetNotice(f){
 const old=$('#faucet-ready-notice');if(!f||progress().level<28||!claimable(f)||document.hidden){old?.remove();return}
 const key=[progress().faucet.lastClaimAt,progress().faucet.nextClaimAt,progress().faucet.totalClaims].join(':');if(faucetNotified.has(key)||old)return;
 faucetNotified.add(key);const el=document.createElement('button');el.type='button';el.id='faucet-ready-notice';el.className='faucet-ready-notice';el.dataset.levelAction='faucet';el.setAttribute('role','status');_auxSetText(el,'uiC.faucet.readyNotice','Faucet ready · Open Faucet →');document.body.append(el);
}
// Read-only canonical claim projection. No attempt, payment or new clock.
function faucetShown(){return api?.faucetView?.()!==false;}
function countdownShown(){return api?.faucetCountdown?.()!==false;}
function faucetClaimView(f){
 const ms=f?Math.max(0,f.remainingMs||0):0,ready=!!f&&f.unlocked===true&&ms===0&&claimable(f),status=f&&!f.unlocked?'locked':ms>0?'cooldown':ready?'ready':'blocked';
 return {ready,status,reward:f?faucetCoinNumber(f.rewardCoins??f.rewardHalf/2)+' in-game coins + '+exactXp(f.awardedXp??f.awardXp??10)+' XP':'Reward unavailable',remaining:status==='locked'?'Level 25':ms>0?(countdownShown()?faucetRemainingText(ms):'') :ready?'Ready':'Unavailable',caption:status==='locked'?'Unlocks at Level 25':ms>0?'Cooling down':ready?'Ready to start claim':'Claim unavailable'};
}
function faucetClaimSummary(f,primary=false){
 const v=faucetClaimView(f),ids=primary?{reward:' id="faucet-claim-reward"',status:' id="faucet-claim-status"',time:' id="faucet-live-countdown"'}:{reward:'',status:'',time:''};
 return '<section class="faucet-claim-control" data-faucet-claim-control data-faucet-state="'+v.status+'" aria-label="Current Faucet claim"><span class="faucet-claim-label">Current claim reward</span><strong'+ids.reward+' data-faucet-claim-reward>'+escape(v.reward)+'</strong><div class="faucet-claim-eligibility"><span'+ids.status+' data-faucet-claim-status role="status">'+escape(v.caption)+'</span><strong'+ids.time+' data-faucet-remaining role="timer" aria-live="off">'+escape(v.remaining)+'</strong></div><small data-faucet-cooldown-copy'+(countdownShown()?'':' hidden')+'>After a successful claim: <span class="faucet-new-cooldown">'+(countdownShown()?time(f.cooldownMs):'')+'</span> cooldown</small>'+(primary?'<button type="button" class="btn primary" id="faucet-begin" data-level-action="begin-claim" aria-describedby="faucet-claim-reward faucet-claim-status faucet-live-countdown" '+(v.ready?'':'disabled')+'>Start claim</button>':'')+(progress().level>=60&&root.BONativePlayerXP?'<small data-faucet-button-xp>Native button XP: +5 per eligible click; separate from the Faucet claim reward.</small>':'')+'</section>';
}
function paintFaucetClaim(f){
 const v=faucetClaimView(f),step=countdownShown()?faucetFinalStep(f):null;
 for(const [selector,value]of [['[data-faucet-claim-reward]',v.reward],['[data-faucet-remaining]',v.remaining],['[data-faucet-claim-status]',v.caption]])document.querySelectorAll(selector).forEach(node=>{if(node.textContent!==value)node.textContent=value;if(selector==='[data-faucet-remaining]')setFaucetCosmeticAttribute(node,'data-faucet-final-step',step)});
 document.querySelectorAll('[data-faucet-claim-control]').forEach(node=>{node.dataset.faucetState=v.status});const button=$('#faucet-begin');if(button){button.disabled=!v.ready;button.title=v.caption}
}
// Level26 presentation only. Never saves/advances the canonical Faucet clock or emits a claim.
let faucetTickSession=null,faucetReadyCue=null;
function faucetCooldownUnlocked(){const level=api?.getProfile?.()?.progression?.level??progress().level;return Number.isInteger(level)&&level>=26}
function faucetCooldownPrecision(settings={}){if(!settings||typeof settings!=='object'||Array.isArray(settings))throw Error('Invalid Faucet cooldown preferences.');if(!Object.prototype.hasOwnProperty.call(settings,'faucetCooldownDp'))return 3;const value=settings.faucetCooldownDp;if(!Number.isInteger(value)||value<1||value>5)throw Error('Invalid Faucet cooldown precision.');return value}
function faucetCooldownTime(ms,dp){if(!Number.isFinite(ms)||ms<0||!Number.isInteger(dp)||dp<1||dp>5)throw Error('Invalid Faucet countdown display.');const scale=10**dp,wholeMs=Math.ceil(ms),units=dp<=3?Math.ceil(wholeMs/(1000/scale)):wholeMs*(scale/1000),seconds=Math.floor(units/scale),fraction=units%scale;return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')+'.'+String(fraction).padStart(dp,'0')}
function faucetRemainingText(ms){return ms<60000?(Math.min(59999,Math.max(0,Math.ceil(ms)))/1000).toFixed(3):time(ms)}
function faucetFinalStep(f){const ms=f?.remainingMs;return f?.unlocked===true&&f.clockRollback!==true&&ms>0&&ms<=5000?String(Math.ceil(ms/1000)):null}
function resetFaucetCooldownTick(){faucetTickSession=null}
root.addEventListener('pagehide',resetFaucetCooldownTick);
function faucetCooldownOwner(){try{if(api.canNotify?.()===false||typeof api.assertCurrent!=='function'||typeof api.faucetUiOwner!=='function')return null;api.assertCurrent();const key=api.faucetUiOwner();return typeof key==='string'&&key?key:null}catch(_){return null}}
function faucetCooldownScope(f){try{if(!faucetCooldownUnlocked()||!f||f.unlocked!==true||!Number.isFinite(f.remainingMs)||f.remainingMs<0||f.clockRollback===true)return null;faucetCooldownPrecision(api.getSettings?.()||{});return faucetCooldownOwner()}catch(_){return null}}
function setFaucetCosmeticAttribute(button,name,value){if(value===null){if(button.hasAttribute(name))button.removeAttribute(name)}else if(button.getAttribute(name)!==value)button.setAttribute(name,value)}
function paintFaucetAppearance(button,f,owner=null){
 const shown=countdownShown();setFaucetCosmeticAttribute(button,'data-faucet-final-step',shown?faucetFinalStep(f):null);
 if(!shown||!faucetCooldownUnlocked()){for(const name of ['data-faucet-cd-ui','data-faucet-cd-band','data-faucet-cd-motion'])setFaucetCosmeticAttribute(button,name,null);return true}
 const valid=owner!==null;
 const ms=f?.remainingMs,ready=valid&&ms===0&&claimable(f),band=!valid||ms===0&&!ready?'neutral':ready?'ready':ms>=180000?'red':ms>=120000?'orange':'green';
 const motion=band!=='neutral'&&!document.hidden&&api.motionEnabled?.()!==false&&!document.body.matches('.reduced-motion,.motion-off');
 setFaucetCosmeticAttribute(button,'data-faucet-cd-ui','26');setFaucetCosmeticAttribute(button,'data-faucet-cd-band',band);setFaucetCosmeticAttribute(button,'data-faucet-cd-motion',String(motion));return valid&&(ms>0||ready);
}
function faucetCooldownTick(button,f,owner){
 // Only consecutive observations of the existing absolute model clock. No queued cues or unlocks.
 if(!owner||document.hidden||!button?.isConnected||button.closest('[hidden],[inert]')){resetFaucetCooldownTick();return}
 try{
  const audio=root.BOAudio,status=audio?.status?.();if(!audio?.sfx||!status?.fxEnabled||!status.unlocked||status.contextState!=='running'||status.muted){resetFaucetCooldownTick();return}
  const now=root.performance.now(),wall=Date.now(),ms=f.remainingMs,deadline=f.effectiveNextClaimAt??f.nextClaimAt,policy=f.pokerCooldownMultiplier;
  if(!Number.isFinite(now)||!Number.isFinite(wall)||!Number.isFinite(deadline)){resetFaucetCooldownTick();return}
  const cycle=JSON.stringify([owner,f.totalClaims,f.lastClaimAt,f.nextClaimAt]),bucket=Math.ceil(ms/1000),observed=progress().faucet.gameSpeedCooldown?.totalObservedMs??0;
  const prev=faucetTickSession;faucetTickSession={button,cycle,now,wall,bucket,deadline,policy,observed};
  if(!prev||prev.button!==button||prev.cycle!==cycle||prev.policy!==policy)return;
  const gap=now-prev.now,wallGap=wall-prev.wall;
  if(gap<0||gap>1500||wallGap<0||Math.abs(wallGap-gap)>150)return;
  // Accept a small advancing native Game Speed observation, not an unrelated deadline jump.
  if(deadline!==prev.deadline&&(deadline>prev.deadline||prev.deadline-deadline>750||observed<=prev.observed))return;
  if(ms===0&&prev.bucket>0&&faucetReadyCue!==cycle&&claimable(f)&&api.faucetAdmissionReady?.()===true){
   faucetReadyCue=cycle;audio.sfx('faucet_ready');
  }else if(ms>0&&prev.bucket-bucket===1)audio.sfx('faucet_tick',{pitch:ms<=10000?7:ms<30000?3:0});
 }catch(_){resetFaucetCooldownTick()}
}

function paintFaucetCaption(button,ready,ms,unlocked){
 // Display only: ms/ready are the existing canonical snapshot, never an admission or clock.
 const locale=globalThis.BOTranslation?.getLocale?.(),copy=locale==='es'?{name:'Grifo',ready:'Grifo listo',unavailable:'Grifo no disponible',locked:'Grifo · Nv25'}:locale==='fr'?{name:'Robinet',ready:'Robinet prêt',unavailable:'Robinet indisponible',locked:'Robinet · Niv25'}:{name:'Faucet',ready:'Faucet ready',unavailable:'Faucet unavailable',locked:'Faucet · Lv25'};
 let dp=null;const countdown=countdownShown();if(countdown&&faucetCooldownUnlocked())try{dp=faucetCooldownPrecision(api.getSettings?.()||{})}catch(_){}
 const text=!unlocked?copy.locked:!Number.isFinite(ms)||ms<0?copy.unavailable:ms>0?(countdown?copy.name+' · '+(ms<60000||dp===null?faucetRemainingText(ms):faucetCooldownTime(ms,dp)):copy.name+' · Cooling down'):ready===true?copy.ready:copy.unavailable;
 button.removeAttribute('data-i18n');button.removeAttribute('data-i18n-params');if(button.textContent!==text)button.textContent=text;
}
let faucetClockBucket=null,faucetClockHidden=null;
/* v19-26·r: the faucet countdown displays whole seconds, but refresh() calls this
   on every paint, so a 60 fps repaint recomputed the same clock sixty times a
   second. Repaint at most four times a second (the same 250 ms rhythm the app's
   other heartbeats use), and immediately whenever page visibility changes or a
   caller asks for a forced refresh. The protected meter keeps its own cadence. */
function refreshClock(force){
 api?.tickFaucetSkill?.();
 const bucket=Math.floor(Date.now()/250);
 if(force===true||bucket!==faucetClockBucket||document.hidden!==faucetClockHidden){
  faucetClockBucket=bucket;faucetClockHidden=document.hidden;
  paintFaucetClock();
 }
 api?.paintProtected?.();
}
let faucetClockPainted=false;
function paintFaucetClock(){
 if(!faucetShown()||api?.faucetPainting?.()===false){
  if(faucetClockPainted){faucetClockPainted=false;resetFaucetCooldownTick();const button=$('#faucet-hud-button');if(button?.hasAttribute('data-faucet-cd-ui'))setFaucetCosmeticAttribute(button,'data-faucet-cd-motion','false');}
  return;
 }
 faucetClockPainted=true;paintFaucetSpeed();
 // A read-only timer can outlive its paused owner. Never invent replacement financial config.
 if(!api||!P()){resetFaucetCooldownTick();return}if(!P().buffs(progress().level).faucet){resetFaucetCooldownTick();paintEmeraldAssist(null);faucetNotice(null);return}let f;try{f=info()}catch(_){paintEmeraldAssist(null);faucetNotice(null);paintFaucetClaim(null);const button=$('#faucet-hud-button');if(button){paintFaucetAppearance(button,null);paintFaucetCaption(button,false,NaN,true)}resetFaucetCooldownTick();return}paintEmeraldAssist(f);faucetNotice(f);if(document.hidden){resetFaucetCooldownTick();const hiddenButton=$('#faucet-hud-button');if(hiddenButton?.hasAttribute('data-faucet-cd-ui'))setFaucetCosmeticAttribute(hiddenButton,'data-faucet-cd-motion','false');return}
 const daily=$('.faucet-activity'),resetAt=Number(daily?.dataset.resetAt);if(daily&&resetAt>0&&Date.now()>=resetAt)daily.outerHTML=faucetActivity(f);
 document.querySelectorAll('.faucet-claim-xp').forEach(el=>{const text=xpNumber(f.awardedXp??f.awardXp??10)+' XP';if(el.textContent!==text)el.textContent=text});const showCountdown=countdownShown();document.querySelectorAll('[data-faucet-cooldown-copy]').forEach(node=>{node.hidden=!showCountdown;if(!showCountdown)return;const el=node.querySelector('.faucet-new-cooldown'),text=time(f.cooldownMs);if(el&&el.textContent!==text)el.textContent=text});
 const ms=f.remainingMs,ready=claimable(f),button=$('#faucet-hud-button'),owner=button&&showCountdown?faucetCooldownScope(f):null;if(button){const displayReady=paintFaucetAppearance(button,f,owner);paintFaucetCaption(button,ready&&displayReady,ms,true);button.dataset.claimable=String(ready);if(ready)_auxSetAttribute(button,"title","aux.levels.ui.1cdb8be03cfb","Open the faucet and solve the claim challenges");else if(ms>0&&!countdownShown())_auxSetAttribute(button,"title","aux.levels.ui.409db68707c2","The Coin Faucet");else if(ms>0)_auxSetAttribute(button,"title","aux.levels.ui.6585a1662410","Next claim in {value1}",{value1:faucetRemainingText(ms)});else _auxSetAttribute(button,"title","aux.levels.ui.ed701c907008","The current balance, save ownership or clock cannot accept a claim.");}
 faucetCooldownTick(button,f,owner);paintFaucetClaim(f);api.paintFaucetShortcut?.(f);
 const busy=api.faucetSkillBusy?.()===true;document.querySelectorAll('#faucet-hud-button,[data-action="open-faucet"],[data-level-action="faucet"],[data-level-action="begin-claim"],[data-tab="faucet"]').forEach(el=>{if(busy){if(!fskFencedControls.has(el))fskFencedControls.set(el,el.disabled);el.disabled=true;}else if(fskFencedControls.has(el)){el.disabled=fskFencedControls.get(el);fskFencedControls.delete(el);}});
}

function clearXpGain(){clearTimeout(xpGainTimer);xpGainTimer=null;xpGain?.remove();xpGain=null;xpGainAmount=0;xpCriticalAmount=0}
// Adaptive, bounded presentation only: a positive .001 payment never displays as0.
function compoundXp(n){if(!Number.isFinite(n)||n===0)return '0';if(Math.abs(n)<.000001)return n.toExponential(3).replace(/\.?(0+)(?=e)/,'');const parts=P().format(Number(n.toPrecision(12)),1).split('.');parts[0]=parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,',');return parts.join('.')}
function gainText(){return xpCriticalAmount>0?_aux('compound.critical.label','CRIT +{xp} XP',{xp:compoundXp(xpCriticalAmount)}):'+'+P().format(xpDisplayValue(xpGainAmount),1)+' XP'}
function syncXpEffects(p){
 const hud=$('#level-hud');
 if(hud!==xpHud||!hud?.isConnected){clearXpGain();xpHud?.querySelector('.xp-shine')?.remove();return}
 const enabled=p.level>=18,track=hud.querySelector('#player-xp-progress');
 const motionOff=typeof api.motionEnabled==='function'?api.motionEnabled()===false:document.body.matches('.reduced-motion,.motion-off');hud.classList.toggle('xp-motion-off',enabled&&motionOff);
 if(!enabled){clearXpGain();track?.querySelector('.xp-shine')?.remove();return}
 if(track&&!track.querySelector('.xp-shine')){const shine=document.createElement('span');shine.className='xp-shine';shine.setAttribute('aria-hidden','true');track.append(shine)}
 if(xpGain&&!xpGain.isConnected)clearXpGain();
 if(xpGain)xpGain.textContent=gainText();
}
// Only a newly awarded result is a gain. Refresh, bank release and historical totals are not events.
function awardXp(result){
 if(!api||!result||typeof result!=='object'||xpAwardsSeen.has(result))return false;
 xpAwardsSeen.add(result);
 if(!Number.isFinite(result.awardedXp)||result.awardedXp<=0||result.duplicate||result.ok===false||progress().level<18||!xpHud?.isConnected||xpHud!==$('#level-hud')||!xpHud.querySelector('#player-xp-fill'))return false;
 refresh();
 // One short-lived label coalesces bursts; the first award's deadline never moves.
 // Precision cleanup is display-only, so 0.1 + 0.2 reads 0.3, never floating-point noise.
 const sum=xpGainAmount+result.awardedXp;
 if(!Number.isFinite(sum))clearXpGain();
 xpGainAmount=xpGain?Number(sum.toPrecision(15)):result.awardedXp;
 if(!xpGain){xpGain=document.createElement('span');xpGain.className='xp-gain-label';xpGain.setAttribute('aria-hidden','true');xpHud.querySelector('.xp-main').append(xpGain);xpGainTimer=setTimeout(clearXpGain,XP_GAIN_LIFETIME)}
 if(result.critical&&result.criticalAwardedXp>0){xpCriticalAmount=Number((xpCriticalAmount+result.criticalAwardedXp).toPrecision(15));xpGain.dataset.critical='true';xpGain.classList.add('ci-critical');xpGain.title=_aux('ci.critProof','Confirmed critical XP only. Ordinary critical hits multiply the entire payment. At Good Pro or higher, a qualifying critical hit can multiply it by another ×10.');}xpGain.dataset.criticalAmount=String(xpCriticalAmount);xpGain.dataset.xpGain=String(xpCriticalAmount>0?xpCriticalAmount:xpGainAmount);xpGain.textContent=gainText();
  return true;
 }
 // Artwork from levels-ui.js. No HUD refresh, audio, reward hook, or save.
 function hideLevelArt(){
  if(!levelArt)return;
  clearTimeout(levelArtTimer);levelArtTimer=null;
  levelArtObserver?.disconnect();levelArtObserver=null;
  document.removeEventListener('pointerdown',dismissLevelArtOnInput,true);
  document.removeEventListener('keydown',dismissLevelArtOnInput,true);
  levelArt.remove();levelArt=null;
 }
 function dismissLevelArtOnInput(event){
  // The same tap still reaches whatever is under the artwork.
  if(event.isTrusted&&(event.type==='pointerdown'?event.isPrimary!==false:event.key==='Escape'))hideLevelArt();
 }
 function showLevelArt(fromLevel,toLevel){
  if(!api||document.hidden||root.BOSurveyRunner?.isMounted?.())return;
  const still=api.motionEnabled?.()===false||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const el=document.createElement('aside');el.id='level-celebration';
  el.className='level-celebration'+(toLevel>=3?' level-celebration-colourful':'');
  el.classList.toggle('levels-motion-static',!!still);
  el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.setAttribute('aria-atomic','true');
  if(still)el.style.animation='none';
  const earned=[];for(let i=fromLevel+1;i<=toLevel;i++)if(_auxNewReward(i))earned.push(rewards(i));
  el.innerHTML='<div class="level-star" aria-hidden="true">✦</div><div class="eyebrow" data-i18n="aux.levels.ui.676c31534af0">'+
    _auxEsc(_aux('aux.levels.ui.676c31534af0','LEVEL UP!'))+'</div><strong>'+_auxInline('aux.levels.ui.1709305c9fa9','Level')+
    ' '+number(toLevel)+'</strong><p>'+escape(earned.join(' · ')||rewards(toLevel))+'</p>';
  for(let i=0;i<20;i++){
   const particle=document.createElement('i');particle.setAttribute('aria-hidden','true');
   if(toLevel>=3){particle.className='level-up-blue-arrows';particle.textContent='↑'}
   particle.style.setProperty('--particle-x',Math.cos(i*Math.PI/10)*(80+i%4*23)+'px');
   particle.style.setProperty('--particle-y',Math.sin(i*Math.PI/10)*90+'px');
   particle.style.setProperty('--particle-hue',String(i*18));particle.style.animationDelay=i%4*.08+'s';
   if(still){particle.style.animation='none';particle.style.transform='translate(var(--particle-x),var(--particle-y))';particle.style.opacity='.55';}
   el.append(particle);
  }
  hideLevelArt();document.body.append(el);levelArt=el;
  document.addEventListener('pointerdown',dismissLevelArtOnInput,{capture:true,passive:true});
  document.addEventListener('keydown',dismissLevelArtOnInput,{capture:true,passive:true});
  // In-place surveys park the body children in a hidden container. Discard,
  // rather than resurrecting the old celebration when the game is unparked.
  if(typeof root.MutationObserver==='function'){
   levelArtObserver=new root.MutationObserver(()=>{if(el.parentNode!==document.body)hideLevelArt();});
   levelArtObserver.observe(document.body,{childList:true});
  }
  levelArtTimer=setTimeout(hideLevelArt,5000);
 }
function init(context){api=context;clearFaucetClaimFx();const hud=$('#level-hud');if(!hud||!P()){clearXpGain();xpHud=null;clearInterval(timer);timer=null;return}if(hud!==xpHud||!hud.querySelector('#player-xp-fill')||!hud.classList.contains('bo-classic-level-hud')){clearXpGain();xpHud?.querySelector('.xp-shine')?.remove();xpHud=hud;hud.classList.add('bo-classic-level-hud');hud.innerHTML=("<button class=\"level-badge\" data-level-action=\"details\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.f846aca8830b","View player levels")+"\"><span id=\"player-level-label\""+" data-i18n=\"aux.levels.ui.b75cf05d6d2a\""+">"+_auxEsc(_aux("aux.levels.ui.b75cf05d6d2a","Level 1"))+"</span></button><div class=\"xp-main\"><button id=\"player-next-reward\" type=\"button\" data-level-action=\"details\"></button><div class=\"xp-caption\"><span class=\"player-xp-counts\" data-view-part=\"xpFraction\"><span id=\"player-xp-fraction\"></span><span id=\"player-xp-remaining\"></span></span><span id=\"player-xp-percent\">0%</span></div><div class=\"xp-track\" id=\"player-xp-progress\" role=\"progressbar\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.d29fee51b77b","Player level experience")+"\" aria-valuemin=\"0\" aria-valuemax=\"100\"><span id=\"player-xp-fill\"></span></div><small id=\"player-xp-cap\"></small><button id=\"player-exp-interest\" data-level-action=\"interest-details\" type=\"button\" hidden></button></div><span class=\"player-coins\" id=\"player-coins\" hidden></span><button class=\"faucet-hud-button\" id=\"faucet-hud-button\" data-level-action=\"faucet\" title=\""+_auxAttribute("title","\"","aux.levels.ui.3460156682cc","Unlocks at player level 25")+"\""+" data-i18n=\"aux.levels.ui.aa868471c09c\""+">"+_auxEsc(_aux("aux.levels.ui.aa868471c09c","Faucet · Lv25"))+"</button><div class=\"faucet-mini\" id=\"faucet-mini\" hidden><button type=\"button\" id=\"faucet-next-reward\" data-level-action=\"faucet-preview\" data-level=\"\" hidden></button><div class=\"faucet-mini-caption\"><button type=\"button\" class=\"faucet-level-link\" id=\"faucet-mini-level\" data-level-action=\"faucet-levels\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.de65f8079d91","Preview faucet levels")+"\"></button><span class=\"faucet-claims-group\"><span class=\"faucet-fraction\" id=\"faucet-mini-fraction\"></span><span class=\"faucet-remaining\" id=\"faucet-mini-remaining\" hidden></span></span><span id=\"faucet-mini-percent\"></span></div><div class=\"faucet-claim-track\" role=\"progressbar\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.eca3457d8873","Faucet claim progress")+"\" id=\"faucet-mini-progress\" aria-valuemin=\"0\" aria-valuemax=\"100\"><span id=\"faucet-mini-fill\"></span></div></div>");}clearInterval(timer);timer=setInterval(refreshClock,200);refresh()}
function refresh(){if(!api||!P()||!$('#level-hud')){clearXpGain();xpHud?.querySelector('.xp-shine')?.remove();return}const p=progress(),v=P().progress(p,xpConfig()),buff=P().buffs(p.level);if(p.level<40)root.BOLevelEnhancements?.clearProgressBars(document);paintInterest(p);paintHudReadout(p,v);paintCapGate(v);paintSummaryReadout(p,v);$('#level-hud').classList.toggle('xp-cap-full',!!(v.maxLevel||v.capped));document.body.classList.toggle('enhanced-ui',!!buff.enhancedUI);$('#level-hud').dataset.level=String(p.level);
  /* Level 18: the enhanced HUD layer. These two calls were lost in the r172
     rewrite, so the class, the bar shine and the +XP label never appeared even
     though every painter below still exists. */
  $('#level-hud').classList.toggle('enhanced-levels-ui',!!buff.enhancedLevelsUI);
  syncXpEffects(p);$('#player-xp-cap').textContent=v.maxLevel||v.capped?_aux("aux.levels.ui.fad78482b16c","Banked XP: {value1} · all XP saved",{value1:(xpNumberParameter(p.xp))}):v.configurationMissing?_aux("aux.levels.ui.943240189d4d","Next XP cost awaiting confirmation · all XP saved"):v.banked>0?_aux("aux.levels.ui.fca7b58aad46","+{value1} XP banked · cap {value2}",{value1:(xpNumberParameter(v.banked)),value2:(numberParameter(v.cap))}):v.capped&&!v.maxLevel?_aux("aux.levels.ui.9218684158d5","Level cap {value1} · clear its Ante requirement",{value1:(numberParameter(v.cap))}):'';$('#player-xp-cap').title=$('#player-xp-cap').textContent;paintNextReward(p);paintXpRemaining(p,v);paintFaucetViews(p);paintRanks();refreshDetails(p,buff);refreshClock()}
function paintXpRemaining(p,v){
 const el=$('#player-xp-remaining');if(!el)return;
 const text=remainingText(v);
 if(el.textContent!==text)el.textContent=text;
 el.title=text;
}
function paintFaucetViews(p){
 const button=$('#faucet-hud-button'),coins=$('#player-coins'),mini=$('#faucet-mini');
 const available=faucetShown()&&P().buffs(p.level).faucet;
 button.hidden=!available;button.disabled=!available;mini.hidden=!available;coins.hidden=!available;
 document.body.classList.toggle('has-faucet',available);
 if(!available){resetFaucetCooldownTick();paintEmeraldAssist(null);faucetNotice(null);return;}
 if(api?.faucetPainting?.()===false)return;
 const f=info();paintFaucetMini(f,true);coins.textContent=faucetCoinNumber(f.coins)+((p.coinsHalf||0)===2?_aux("aux.levels.ui.a178a7fea271"," coin"):_aux("aux.levels.ui.54358ea00495"," coins"));
}
function refreshViews(){paintFaucetSpeed();if(!api||!P()||!$('#faucet-hud-button'))return;paintFaucetViews(progress());paintFaucetClock();}
function interestNote(render=_aux){return render('ci.explanation','One stream starts at 0.01% of unspent XP. The rate falls with real time, including offline time; only eligible visible work earns payments. Interest never increases XP costs.')}
 const ciLocale=()=>root.BOTranslation?.getLocale?.()||document.documentElement.lang||'en-US';
let ciFormatLocale,ciPercentFormat,ciDateFormat,ciTimeFormat;
function ciFormats(){const lang=ciLocale();if(lang===ciFormatLocale)return;ciFormatLocale=lang;ciPercentFormat=new Intl.NumberFormat(lang,{maximumFractionDigits:12});ciTimeFormat=new Intl.NumberFormat(lang,{maximumFractionDigits:3});ciDateFormat=new Intl.DateTimeFormat(lang,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',fractionalSecondDigits:3,timeZoneName:'short'});}
function interestView(s){ciFormats();return {percent:ciPercentFormat.format(s.rateUnits/1e12),interval:ciTimeFormat.format(s.intervalMs),floorAt:s.floorAt===null?'—':ciDateFormat.format(s.floorAt),remaining:s.floorRemainingMs===null?'—':ciTimeFormat.format(s.floorRemainingMs/1000),next:ciTimeFormat.format(s.estimatedRemainingMs),xp:compoundXp(s.rateXp),paid:compoundXp(s.lastAward??0),seq:number(s.seq),oceanic:Number(s.lastOceanic)||0,superCritical:Number(s.lastSuperCritical)||0};}
function interestDetails(){
 const p=progress();if(p.level<20)return;
 const policy=root.BOCompoundInterestPolicy,crit=policy.crit(p.level),s=root.BOApp?.interestStatus?.(),off=s?.off===true;
 const offRow=off?'<dt>'+_auxInline('ci.statusLabel','Status')+'</dt><dd id="ci-off-reason" data-ci-off-reason="true">'+_auxInline('ci.offDetails','Compound Interest is switched off in Settings → Interest and feature power → Feature power (Level 20) → Compound Interest.')+'</dd>':'';
 const offAction=off?'<p class="ci-off-actions"><button type="button" class="btn primary small" data-action="open-power-settings" data-ci-off-open="true">'+_auxInline('ci.offOpen','Open Settings · Feature power')+'</button></p>':'';
 openLevelModal('ci.title','Compound Interest',{},_auxMarkup('<p>'+_auxInline('ci.explanation','One stream starts at 0.01% of unspent XP. The rate falls with real time, including offline time; only eligible visible work earns payments. Interest never increases XP costs.')+'</p><p>'+_auxInline('ci.work','The green bar fills with eligible work. It resets only when XP is confirmed. Global Game Speed helps only during actual overlap, and never below 50 ms.')+'</p>'+(crit.chance?'<p>'+_auxInline(p.level>=12?'ci.critRoyal':'ci.crit',p.level>=12?'A payment has a {chance}% chance of ×{factor}. At tier 12, a qualifying critical hit has a 0.2% chance of another ×10, and a normal payment has a 0.2% chance to be Oceanic ×3.':'A payment has a {chance}% chance of ×{factor}. At Good Pro or higher, a qualifying critical hit also has a 0.1% chance of another ×10.',{chance:Math.round(crit.chance*100),factor:crit.factor})+'</p>':'')+'<dl id="ci-details" class="ci-details">'+offRow+'<dt>'+_auxInline('ci.rate','Live base rate')+'</dt><dd data-ci-leaf="rate"></dd><dt>'+_auxInline('ci.forecast','Next payment · estimate, not earned')+'</dt><dd data-ci-leaf="estimate"></dd><dt>'+_auxInline('ci.floor','Rate floor · local time')+'</dt><dd data-ci-leaf="floor"></dd><dt>'+_auxInline('ci.confirmed','Last confirmed batch')+'</dt><dd data-ci-leaf="paid"></dd></dl>'+offAction));
 refreshInterest();
}
function refreshInterest(){if(api&&P()&&$('#player-exp-interest'))paintInterest(progress());}
function interestColour(rate){const value=Math.min(5,Math.max(0,rate));return {value,phase:value<=1?'base':value<2?'warming':value<5?'greening':'capped',colour:value<=1?mixColour(INTEREST_BASE_COLOUR,INTEREST_BASE_COLOUR,0):value<2?mixColour(INTEREST_BASE_COLOUR,INTEREST_YELLOW,value-1):mixColour(INTEREST_YELLOW,XP_STRONG_GREEN,(value-2)/3)}}
function paintInterest(p){
 const hint=$('#player-exp-interest'),s=root.BOApp?.interestStatus?.();if(!hint)return;hint.hidden=p.level<20||!s;if(hint.hidden)return;
 if(!hint.firstElementChild){const label=document.createElement('span'),track=document.createElement('span'),fill=document.createElement('span'),reef=document.createElement('span');label.className='ci-hud-label';track.className='ci-track';track.setAttribute('role','progressbar');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');fill.className='ci-fill';track.append(fill);reef.className='ci-reef';reef.dataset.ciReef='true';reef.hidden=true;reef.style.cssText='margin-left:6px;font-size:10px;color:#8ff0d8';hint.replaceChildren(label,track,reef);hint.setAttribute('aria-haspopup','dialog');}
 const [label,track]=hint.children,value=Math.floor(s.fill*100),off=s.off===true,paused=off||s.paused||s.blocked||!s.clockValid;
 let reefPct=0;try{const KO=root.BOKrillionOcean;const prof=root.BOApp?.getProfile?.();if(KO&&typeof KO.reefBonusPctFor==='function'&&prof)reefPct=Number(KO.reefBonusPctFor(prof.krillionDive))||0;}catch(_){}
 const reef=hint.querySelector('.ci-reef');
 if(reef){reef.hidden=!(reefPct>0);if(reefPct>0){const mult=((100+reefPct)/100).toFixed(2);reef.textContent=_aux('ci.reefBonus','×{mult} · +{pct}%',{mult,pct:reefPct});reef.dataset.pct=String(reefPct);reef.title=_aux('ci.reefTip','Reefs Are Good bonus: Compound Interest payments +{pct}% while the set is active.',{pct:reefPct});}}
 const text=off?_aux('ci.off','Compound Interest · off in Settings'):s.pending?_aux('ci.pending','Compound Interest · confirming'):(paused?_aux('ci.paused','Compound Interest · paused'):_aux('ci.title','Compound Interest'));
 if(label.textContent!==text)label.textContent=text;
 const attr=(el,n,v)=>{if(el.getAttribute(n)!==String(v))el.setAttribute(n,String(v));};
 attr(track,'aria-label',_aux('ci.cycle','Compound Interest payment progress'));attr(track,'aria-valuenow',value);attr(hint,'title',_aux('ci.inspect','View the live rate, floor date and confirmed XP'));attr(hint,'data-ci-phase',off?'off':s.pending?'pending':paused?'paused':'active');
 const fill=String(s.fill),colour=interestColour(1+4*s.fill).colour;
 if(hint.style.getPropertyValue('--ci-fill')!==fill)hint.style.setProperty('--ci-fill',fill);if(hint.style.getPropertyValue('--xp-interest-colour')!==colour)hint.style.setProperty('--xp-interest-colour',colour);
 const detail=$('#ci-details');if(!detail)return;
 const v=interestView(s);
 const paidValue=s.seq?_aux('ci.paidValue','+{paid} XP · through payment {seq}',v)+(v.oceanic?' · '+_aux('ci.oceanicTag','Oceanic ×3'):'')+(v.superCritical?' · '+_aux('ci.superCriticalTag','Supercrit ×10'):''):_aux('ci.noPayment','No payments confirmed yet.');
 const leaves={rate:_aux('ci.rateValue','{percent}% · base interval {interval} ms',v),estimate:s.blocked||!s.clockValid?_aux('ci.unavailable','Not available while the clock or save is uncertain.'):off?text:s.pending||s.paused?text:_aux('ci.estimate','+{xp} XP in about {next} ms (without a critical hit)',v),floor:s.anchored?_aux('ci.floorValue','{floorAt} · {remaining} s remaining',v):_aux('ci.notAnchored','Not started: waiting for eligible play.'),paid:paidValue};
 for(const [k,v]of Object.entries(leaves)){const node=detail.querySelector('[data-ci-leaf="'+k+'"]');if(node&&node.textContent!==v)node.textContent=v;}
}
const level6Reward='Blind targets 2.5% lower (×0.975), independent of the Level 8 reduction';
const level8Reward='Blind targets another 5% lower (×0.95), independent of Level6 (×0.975); both reductions multiply independently';
const level10DealReward='Optional Level 10 deal (toggle in Settings): +1 hand size, ×1.05 final chips and ×1.01 final Mult, for -$3 at round end while enabled';
const level18PrecisionReward='Settings: XP display precision 0–10 decimal places (default 5), display only';
function level30InterestReward(render=_aux){return interestCadence(30,render);}
function rewardText(text){return root.BOEmerald?.displayText(text,api?.getProgress?.()?.level)??String(text).replace(/\bEmerald\b/g,_aux("aux.levels.ui.22a33b4ef0b3","a green beetle"))}
function _auxNewReward(level){return Number.isInteger(level)&&level>=2&&level<=100}
function expansionReward(level,compact=false,render=_aux){
 const kept={42:['Passive Money sessions last 20 minutes, then 4 minutes cooldown. Existing sessions keep their captured duration.','Passive Money · 20 min / 4 min cooldown'],46:['New survey questionnaires have 40% fewer questions: ceil(original ×0.6), minimum 1, for every provider. Pending quizzes, CAPTCHA, consent, instruction checks and rewards stay intact.','New survey questionnaires: −40% questions'],48:['Emerald moves 50% faster in addition to his own E3 speed: ×1.5, or ×1.8 with E3. Motion preferences still apply.','Emerald movement speed ×1.5'],50:['Cleaner colourful interface, less settings clutter, the Retro Balatro table theme, Pixelify Sans font and the World Map unlock; chosen fonts and reduced motion remain respected.','Cleaner colourful interface + Retro Balatro theme + Pixelify Sans + World Map'],51:['Global Game Speed cooldown drops to 9 minutes and its boost rises to 1.6×.','Global Game Speed: 9-minute cooldown · 1.6× boost']};
 if(level===43||level===44)return null;
 if(kept[level])return render('ci.keep'+level+(compact?'Short':''),kept[level][compact?1:0]);
 const key='expansion.'+(compact?'compact.':'reward.')+level,fallback=root.BOI18nCatalogs?.['en-US']?.[key];return fallback?render(key,fallback):null;
}
function marketLevelReward(level,render=_aux){
 const text=root.BOLevelEnhancements?.text||((en)=>en);
 const desc=level===30?text('Stock Market: BTC, ETH and SOL · 5-minute predictions · 100 game$ cap · dockable quotes','Bolsa: BTC, ETH y SOL · predicciones de 5 minutos · límite de 100 $ ficticios · precios anclables','Bourse : BTC, ETH et SOL · prédictions de 5 minutes · limite de 100 $ fictifs · cours épinglables'):level===40?text('Future XP costs −20%, except reaching Level 50 · Store 3 potions · Five-character faucet CAPTCHA · Richer owner-level progress colours','Costes futuros de XP −20%, excepto llegar al nivel 50 · Guarda 3 pociones · CAPTCHA del grifo de cinco caracteres · Barras con color según su nivel','Coûts futurs d’XP −20%, sauf atteindre le niveau 50 · Garde 3 potions · CAPTCHA du robinet à cinq caractères · Couleurs des barres selon leur niveau'):text('Store 4 potions','Guarda 4 pociones','Garde 4 potions');
 return render===rewardMessageHtml?escape(desc):desc;
 }
 function updatedLevelReward(level,render=_aux){if([30,40,47].includes(level))return marketLevelReward(level,render);const entries={
6:['New runs start with $5 instead of $4','Las partidas nuevas empiezan con $5 en vez de $4','Les nouvelles parties commencent avec $5 au lieu de $4'],
7:['Smart number suffixes: K red · M orange · B yellow · T green','Sufijos numéricos: K rojo · M naranja · B amarillo · T verde','Suffixes numériques : K rouge · M orange · B jaune · T vert'],
8:['Returning to the menu opens Choose a Deck','Volver al menú abre Elegir una baraja','Le retour au menu ouvre Choisir un paquet'],
19:['Bitlabs surveys · All newly opened packs offer one extra option, not an extra pick. Replaces the $1 Boss-special reward.','Encuestas de Bitlabs · Todos los sobres nuevos ofrecen una opción más, no una elección más. Sustituye el premio de $1 por efectos de jefe.','Sondages Bitlabs · Tous les nouveaux paquets proposent une option en plus, pas un choix en plus. Remplace le gain de $1 des effets du Boss.'],
31:['+10% Balatro action XP only · View Abandoned Run gives factual advice from that run','+10% de XP solo por acciones de Balatro · Ver partida abandonada muestra consejos basados en esa partida','+10% d’XP des actions Balatro uniquement · Voir la partie abandonnée donne des conseils fondés sur cette partie'],
34:['Richer statistics, colourful tabs and evidence-based Insights','Más estadísticas, pestañas coloridas y análisis con datos registrados','Statistiques enrichies, onglets colorés et analyses fondées sur les données'],
50:['Another −10% future XP costs; Level40 remains active · Player maximum100 · Games, Strict Poker and Slots','Otro −10% a los costes futuros de XP; se mantiene el nivel40 · Máximo del jugador100 · Juegos, Póquer estricto y Tragaperras','Encore −10% aux coûts futurs d’XP ; le niveau40 reste actif · Maximum du joueur100 · Jeux, Poker strict et Machine à sous']
};const v=entries[level];return v?render('uiC.rewards.updated.'+level,v[0]):null}
function namedRewards(level,render=_aux){const updated=updatedLevelReward(level,render);if(level===19||level===7||level===47)return updated;const expanded=expansionReward(level,false,render),prior=expanded?(level>=45?expanded:(level===43?originalRewards(level,render):legacyNamedRewards(level,render))+' · '+expanded):legacyNamedRewards(level,render);return updated?prior+' · '+updated:prior}
// Frozen late-model primary text is projected only on an exact registered source match.
// Callback fragments are created by this UI; unexpected raw model text is escaped, never interpreted.
function rewardParameters(key,source,params){if(!params||root.BOI18nCatalogs?.['en-US']?.[key]!==source)return params;const result={...params};for(const name of Object.keys(result))if(typeof params[name]==='number')result[name]=root.BOI18nAuthored?.numberParameter?.(params[name])??params[name];return result}
function interestCadence(level,render){const interval=root.BOCompoundInterestPolicy?.interval(level);ciFormats();return interval===null||interval===undefined?'':render('ci.roadmap','Compound Interest base interval: {interval} ms.',{interval:ciTimeFormat.format(interval)});}
function lateRewards(level,render){const fragments=[],key='uiC.rewards.late.'+level,source=root.BOI18nCatalogs?.['en-US']?.[key],tail=root.BOLateLevels?.reward(level,(k,t,p)=>{if(k.startsWith('compound.reward.'))return '';const f=render(k,t,rewardParameters(k,t,p));fragments.push(f);return f;})||'';let primary=tail;for(const f of fragments)primary=primary.replace(f,'');primary=primary.trim();if(level!==80&&primary)fragments.unshift(source===primary?render(key,source):render===_auxInline?escape(primary):primary);if([50,52,54,56,58,60,62].includes(level)){const c=root.BOCompoundInterestPolicy.crit(level);fragments.push(render('ci.crit','A payment has a {chance}% chance of ×{factor}. At Good Pro or higher, a qualifying critical hit also has a 0.1% chance of another ×10.',{chance:Math.round(c.chance*100),factor:c.factor}));}if(level>=80)fragments.push(interestCadence(level,render));return fragments.join(' ');}
function lateReward(level){return lateRewards(level,_aux)}
function lateRewardHtml(level){return lateRewards(level,_auxInline)}
// Bound reward fragments only: no HTML passes through the model name projector.
function rewardMoneyHtml(key,source){let parts;switch(key){case "aux.levels.ui.6251513eba38":parts=[["Unlock Bitlabs Surveys · Earn ","uiC.rewards.money.aux.levels.ui.6251513eba38.0",false],["$1","uiC.rewards.money.aux.levels.ui.6251513eba38.1",true],[" each time an active Boss special effect triggers · one reward per ability activation, not per affected card","uiC.rewards.money.aux.levels.ui.6251513eba38.2",false]];break;case "aux.levels.ui.4c33d5827537":parts=[["+$1","uiC.rewards.money.aux.levels.ui.4c33d5827537.1",true],[" at every cleared-round cashout","uiC.rewards.money.aux.levels.ui.4c33d5827537.2",false]];break;case "aux.levels.ui.b22c96f74381":parts=[["Everything in the run shop costs ","uiC.rewards.money.aux.levels.ui.b22c96f74381.0",false],["$1","uiC.rewards.money.aux.levels.ui.b22c96f74381.1",true],[" less, after existing discounts; floor ","uiC.rewards.money.aux.levels.ui.b22c96f74381.2",false],["$0","uiC.rewards.money.aux.levels.ui.b22c96f74381.3",true],[" · Casino soundtrack unlocked","uiC.rewards.money.aux.levels.ui.b22c96f74381.4",false]];break;case "aux.levels.ui.268db3145f3b":parts=[["+$2","uiC.rewards.money.aux.levels.ui.268db3145f3b.1",true],[" at the end of every cleared round","uiC.rewards.money.aux.levels.ui.268db3145f3b.2",false]];break;case "aux.levels.ui.7d1c4602dc17":parts=[["Passive Money below Coin faucet, matching the Passive XP layout with a yellow glow and $ € £ symbols · ","uiC.rewards.money.aux.levels.ui.7d1c4602dc17.0",false],["+$0.01","uiC.rewards.money.aux.levels.ui.7d1c4602dc17.1",true],[" per observable foreground second into the current-run Bank for 10 minutes, then 5 minutes cooldown · Higher Bank gives a higher-pitched money sound; no offline catch-up","uiC.rewards.money.aux.levels.ui.7d1c4602dc17.2",false]];break;case "uiC.rewards.level10Deal":parts=[["Optional Level 10 deal (toggle in Settings): +1 hand size, ×1.05 final chips and ×1.01 final Mult, for ","uiC.rewards.money.uiC.rewards.level10Deal.0",false],["-$3","uiC.rewards.money.uiC.rewards.level10Deal.1",true],[" at round end while enabled","uiC.rewards.money.uiC.rewards.level10Deal.2",false]];break;case "uiC.rewards.updated.6":parts=[["New runs start with ","uiC.rewards.money.uiC.rewards.updated.6.0",false],["$5","uiC.rewards.money.uiC.rewards.updated.6.1",true],[" instead of ","uiC.rewards.money.uiC.rewards.updated.6.2",false],["$4","uiC.rewards.money.uiC.rewards.updated.6.3",true]];break;case "uiC.rewards.updated.19":parts=[["Bitlabs surveys · All newly opened packs offer one extra option, not an extra pick. Replaces the ","uiC.rewards.money.uiC.rewards.updated.19.0",false],["$1","uiC.rewards.money.uiC.rewards.updated.19.1",true],[" Boss-special reward.","uiC.rewards.money.uiC.rewards.updated.19.2",false]];break;case "uiC.rewards.updated.47":parts=[["Store 4 potions · Stock Market max stake game","uiC.rewards.money.uiC.rewards.updated.47.0",false],["$20","uiC.rewards.money.uiC.rewards.updated.47.1",true],["; predictions accepted from Level40 last60s, old pending deadlines stay unchanged","uiC.rewards.money.uiC.rewards.updated.47.2",false]];break;case "expansion.reward.47":parts=[["Stock Market maximum stake rises to game","uiC.rewards.money.expansion.reward.47.0",false],["$20","uiC.rewards.money.expansion.reward.47.1",true],[", using actual player level. The ten-minute deadline, risks, 1.5× gross return and no-real-money rules are unchanged.","uiC.rewards.money.expansion.reward.47.2",false]];break;default:return null}if(parts.map(part=>part[0]).join('')!==source)return null;const catalog=root.BOI18nCatalogs?.['en-US'];return parts.map(([text,owned,money])=>{if(catalog?.[owned]!==text)return escape(text);const html=_auxInline(owned,text);return money?html.replace(/^<span(?=[ >])/,'<span class="money-amount"'):html}).join('')}
function rewardMessageHtml(key,source,params){const catalog=root.BOI18nCatalogs?.['en-US'];if(key.startsWith('ci.')&&catalog?.[key]===source)return _auxInline(key,source,rewardParameters(key,source,params));if(typeof source!=='string'||catalog?.[key]!==source)return escape(source);const money=rewardMoneyHtml(key,source);if(money!==null)return money;const unknown='uiC.rewards.unknown.'+key,beetle='uiC.rewards.beetle.'+key;if(typeof catalog[unknown]==='string'||typeof catalog[beetle]==='string'){const name=root.BOEmerald?.displayName?.(api.getProgress()?.level)??'a green beetle',variant=name==='???'?unknown:name==='a green beetle'?beetle:name==='Emerald'?key:null;if(!variant||typeof catalog[variant]!=='string')return escape(rewardText(_aux(key,source,params)));key=variant;source=catalog[key]}return _auxInline(key,source,params)}
function rewardWithLeaf(key,source,inner,render){if(render!==rewardMessageHtml)return render(key,source,{value1:inner});const catalog=root.BOI18nCatalogs?.['en-US'];if(catalog?.[key]!==source)return escape(source);const parts=source.split('{value1}');if(parts.length!==2)return escape(source);return parts.map((part,index)=>{const owned='uiC.rewards.'+(index?'after.':'before.')+key;return catalog[owned]===part?rewardMessageHtml(owned,part):escape(part)}).join(inner)}
// Levels 46-49 each keep their earlier reward and gain one more permanent bonus.
const bonusRewards={46:['Shop prices −10%, rounded down, minimum $1: cards, packs, vouchers and rerolls','Precios de tienda un 10 % más bajos, redondeando hacia abajo, mínimo 1 $: cartas, sobres, vales y rerolls','Prix de boutique −10 %, arrondi inférieur, minimum 1 $ : cartes, paquets, bons et rerolls'],
 47:['One extra free shop reroll in every shop, on top of the free reroll you already have','Un reroll gratis más en cada tienda, además del que ya tienes','Un reroll gratuit de plus dans chaque boutique, en plus de celui que vous avez déjà'],
 48:['New runs start with $3 more','Las partidas nuevas empiezan con 3 $ más','Les nouvelles parties commencent avec 3 $ de plus'],
 49:['Boss Blind reward pays $3 more','La recompensa de la ciega de jefe paga 3 $ más','La récompense du Boss paie 3 $ de plus']};
const bonusCompact={46:['Shop −10% (min $1)','Tienda −10 % (mín. 1 $)','Boutique −10 % (min 1 $)'],
 47:['1 extra free reroll per shop','1 reroll gratis más por tienda','1 reroll gratuit de plus par boutique'],
 48:['New runs +$3','Partidas nuevas +3 $','Nouvelles parties +3 $'],
 49:['Boss reward +$3','Recompensa del jefe +3 $','Récompense du Boss +3 $']};
function bonusReward(level,compact,render=_aux){const row=(compact?bonusCompact:bonusRewards)[level];return row?render('uiC.rewards.bonus'+(compact?'Compact':'')+'.'+level,row[0]):null}
function rewardParts(level,render){const late=lateRewards(level,render),bonus=bonusReward(level,false,render),base=namedRewards(level,render)+(late?' · '+late:'');return bonus?base+' · '+bonus:base}
function rewardHtml(level){return level>=56?lateRewardHtml(level):rewardParts(level,rewardMessageHtml)}
function levelRewardHtml(level){return _auxNewReward(level)?rewardHtml(level):_auxInline('aux.levels.noNewUnlock','No new unlock at this level. Earlier rewards stay active.')}
function rewards(level){return rewardText(level>=56?lateReward(level):rewardParts(level,_aux))}
function legacyNamedRewards(level,render=_aux){if(level===34)return render("aux.levels.ui.e445541d4be7","Extra colour shine · static blue, red, gold and green highlights; original colours, readable text and motion settings stay intact");if(level===37)return render("aux.levels.ui.5dae15c973e6","More dramatic Boss music · developing tension, moving harmony and tense rhythms, with a stronger final-boss climax");const prior=originalRewards(level,render);return prior+(level===5?(render('uiC.rewards.companion5'," · Emerald companion: game tips and encouragement")):level===10?render("aux.levels.ui.5e10e5839a2d"," · Emerald progression unlocked: green E1–E10 bar below the photo during a run; fresh full-game wins earned at actual Level10+ advance each stage"):level===33?render("aux.levels.ui.15734bbd0c0d"," · Frenzy unlocked: 500 genuinely scored card triggers activate 15 seconds of rainbow Frenzy and ×1.5 final Mult (166 triggers from Level 35)"):level===35?render("aux.levels.ui.f54a86a01acf"," · Six base Joker slots · Select up to 6 cards to play or discard · Frenzy now needs 166 genuinely scored card triggers · Three Pairs: 100 Chips ×8 Mult, +25 Chips/+2 Mult per level; Pallas · Quad House: 180 Chips ×14 Mult, +35 Chips/+4 Mult per level; Juno · Double-Triple of a Kind: 120 Chips ×10 Mult, +20 Chips/+4 Mult per level; Venus Rock · Six of a Kind: 150 Chips ×10 Mult, +30 Chips/+3 Mult per level; Planet Y"):'')}
function originalRewards(level,render=_aux){if(level===6)return render('uiC.rewards.level6',level6Reward)+' · '+render('emerald.quirk.unlock','From player Level 6, each new Emerald message has a 1 in 6 chance of one text-only quirk, chosen equally from six sounds — including Blackjack. No audio.');if(level===8)return render('uiC.rewards.level8',level8Reward);const map={2:render("aux.levels.ui.92fb25712016","Music unlocked · Change username in Settings → Change username → Confirm"),3:render("aux.levels.ui.cc4d1a7109e9","Interest unlocked · Cleaner game layout: compact stats, grouped Run / Tools controls and more room for cards"),4:render("aux.levels.ui.c3986e8d8c85","Four base Joker slots"),5:render("aux.levels.ui.2ec3a602bafa","Five base Joker slots · Emotional music unlocked: Last Chance"),7:render("aux.levels.ui.80220b003c53","Smart number abbreviations"),9:render("aux.levels.ui.a6831b469325","Manual passive XP · 0.01/sec, 10-minute session, then 5-minute cooldown"),10:rewardWithLeaf("aux.levels.ui.f56e82a7ade0","Moving Mode · save movable-panel layouts · Custom table themes · All levels XP required halved · {value1}",render('uiC.rewards.level10Deal',level10DealReward),render),11:render("aux.levels.ui.1bbfd47eb010","Passive XP increases to 0.025 every second for 10-minute sessions, then a 5-minute cooldown"),12:render("aux.levels.ui.14471419e112","Potions unlocked · hold 2, drink for a 2-minute effect. Boss wins: base 1 in 10 drop chance, capped at 5 in 10."),13:render("aux.levels.ui.7909190c155b","Passive XP sessions last 20 minutes"),14:render("aux.levels.ui.20ad162e567b","Unlock Theorem Reach Surveys · Passive XP cooldown reduced to 4 minutes"),15:render("aux.levels.ui.c9cf9b6a4705","Double XP from now on"),16:render("aux.levels.ui.2ef761428a63","Passive XP sessions last 30 minutes · Base passive XP increases to 0.05/sec (0.1 XP/sec with Level 15 double XP)"),17:render("aux.levels.ui.00991737774c","Permanent +25% luck · listed probabilities ×1.25; stacks with Oops and caps at 100%"),18:rewardWithLeaf("aux.levels.ui.fd983ce532d1","Better Player Levels UI · clearer XP, rewards and completed / locked states · green +XP gain animations and a bouncing white XP-bar shine · {value1}",render('uiC.rewards.level18Precision',level18PrecisionReward),render),19:render("aux.levels.ui.6251513eba38","Unlock Bitlabs Surveys · Earn $1 each time an active Boss special effect triggers · one reward per ability activation, not per affected card"),20:rewardWithLeaf("aux.levels.ui.6ee23633b64b","Future XP costs another40% lower, stacking with Level10 (30% of original costs); no refunds · +1 hand and discard on every Boss · Cleaner UI and smoother buttons · richer colors and soft glows · dollar amounts yellow · Small Blind blue, Big Blind yellow, Boss Blind red · {value1}",interestNote(render),render),21:render("aux.levels.ui.62ea740ddc00","Stock Market · fictional game-dollar predictions using public Binance BTC prices; no real money"),22:render("aux.levels.ui.5ce6478a32d8","Animations20% quicker · +20% manual XP (gameplay, surveys and faucet); not passive, Knowledge or interest"),23:render("aux.levels.ui.4c33d5827537","+$1 at every cleared-round cashout"),24:render("aux.levels.ui.b22c96f74381","Everything in the run shop costs $1 less, after existing discounts; floor $0 · Casino soundtrack unlocked"),25:render("aux.levels.ui.ff12575787c7","Unlock CPX Research Surveys · Coin faucet · base10 XP per successful claim, with manual22, Exp Potion and Exp Jokers (not Level15). Starts at 50% task rate; reach Ante 4 in 1 qualifying run each day for full task rate. Repeated claims reduce the daily claim tier."),26:interestCadence(26,render)+' · '+_aux("faucet.cooldownUi.title","Better UI for the cooldown of the faucet"),27:render("aux.levels.ui.e05cf7cff27b","Two more original soundtracks: Starlight Felt and Copper Groove"),28:render("aux.levels.ui.20bfdc60ebb9","Non-spam in-game faucet-ready notification; no browser permissions"),29:render("aux.levels.ui.4e8ce5229a16","Fourteen decks and three stakes unlock on the main screen"),30:rewardWithLeaf("aux.levels.ui.9cf1b5d5fea3","{value1} · Future XP costs an extra30% lower from 30→31 onward; stacks with Level10 halving and Level20 reduction (21% of original before integer rounding and potions); no refunds · Custom face-card photos (J/Q/K) · Enhanced UI and richer table colors · Upload your own background and card-back images · Customize every text font and color in Settings; reset text without changing photos or panel layouts",level30InterestReward(render),render),31:render("aux.levels.ui.1982d56e4324","Fullscreen and exit controls; OS minimizing remains a device control"),32:render('uiC.rewards.crit',critReward),33:render("aux.levels.ui.0b02333ddd7f","Merge two stored potions, retaining both effects for one 120-second lifetime"),35:render("aux.levels.ui.268db3145f3b","+$2 at the end of every cleared round"),36:render("aux.levels.ui.172c3a8a5b8f","Emerald: tap the photo or progress bar for her own roadmap, with the current level bordered; fresh-win progress and percentage · Auto Speak for 5 minutes, then 1 minute cooldown · George Street Shuffle and Mining by Moonlight licensed recordings; Poker Face opens the exact official Spotify track externally, not offline audio"),38:render("aux.levels.ui.4091e1349b2d","Emerald reflects a stronger emerald-green shine"),39:render("aux.levels.ui.c0955075c2a3","Emerald appears on every screen, including surveys · Exactly “Trick Question!!!” only on a genuine attention-check question"),40:render("aux.levels.ui.7d1c4602dc17","Passive Money below Coin faucet, matching the Passive XP layout with a yellow glow and $ € £ symbols · +$0.01 per observable foreground second into the current-run Bank for 10 minutes, then 5 minutes cooldown · Higher Bank gives a higher-pitched money sound; no offline catch-up"),41:render("aux.levels.ui.67a11fa93b06","Richer textured colours, reflected lights, cleaner interface and extra shine; question ink and survey answer media stay unchanged"),42:render("aux.levels.ui.ec808c9444d1","Passive Money sessions last 20 minutes, then 4 minutes cooldown; existing sessions keep their captured duration"),43:render("aux.levels.ui.d45192c949dd","Permanent +1 hand size; no free immediate draw, extra selection or Joker slot"),44:render("aux.levels.ui.f3e1f6359725","Passive Money sessions last 30 minutes, then 2 minutes 30 seconds cooldown; existing sessions keep their captured duration")};return map[level]||render("aux.levels.ui.5dc809cffa30","Keep building your poker adventure")}
// Immediate next level, not the next milestone. Full conditions reuse the roadmap's reward copy.
 function paintNextReward(p){
  const hint=$('#player-next-reward');if(!hint)return;
  const max=p.level>=playerMax(),next=max?null:p.level+1;
  const compact={2:_aux("aux.levels.ui.d9f1810a3918","Music + change username in Settings"),3:_aux("aux.levels.ui.6b1fa92b6a35","Interest + compact game UI"),4:_aux("aux.levels.ui.5791f579c1e7","4 Joker slots"),5:_aux("aux.levels.ui.096d2e92e9e3","5 Joker slots + emotional music (Last Chance) + Emerald companion"),6:_aux("aux.levels.ui.12a658cf835d","Blind targets -2.5% (×0.975)"),7:_aux("aux.levels.ui.730950f34082","Smart numbers"),8:_aux("aux.levels.ui.fb81ac3081c4","Blind targets -5% (×0.95), independently"),9:_aux("aux.levels.ui.debb96279d19","Passive XP 0.01/s · 10min"),10:_aux("aux.levels.ui.a54b2befae6f","Emerald E1–E10 bar + Moving Mode + themes + half XP costs + optional +1 hand/×1.05 chips/×1.01 Mult/-$3 deal"),11:_aux("aux.levels.ui.8f7bd518e738","Passive XP 0.025/s"),12:_aux("aux.levels.ui.198ffcee7bc5","Potions · 2 slots"),13:_aux("aux.levels.ui.f708d1bea2e1","Passive XP 20min"),14:_aux("aux.levels.ui.4475a5cb8542","Theorem + 4min CD"),15:_aux("aux.levels.ui.c65b6f15b160","Double XP"),16:_aux("aux.levels.ui.a769e5c76ed4","Passive 30min + 0.1 XP/s"),17:_aux("aux.levels.ui.b1704a1d23d3","+25% luck"),18:_aux("aux.levels.ui.4453703fe0ea","XP visuals + clearer UI + 0–10 XP decimals in Settings"),19:_aux("aux.levels.ui.9be062e0c349","Bitlabs +$1/Boss effect"),20:_aux('ci.level20Short','Extra 40% XP discount + Compound Interest + Boss buffs'),21:_aux("nav.market","Stock Market"),22:_aux("aux.levels.ui.104632a1c4e5","20% quicker +20% manual XP"),23:_aux("aux.levels.ui.c2489422f35a","+$1/cleared round"),24:_aux("aux.levels.ui.efd34e43a5b3","Shop $1 cheaper + casino music"),25:_aux("aux.levels.ui.5818946278e1","CPX + coin faucet"),26:interestCadence(26,_aux)+' · '+_aux("faucet.cooldownUi.title","Better UI for the cooldown of the faucet"),27:_aux("aux.levels.ui.f43ee424de83","Two new soundtracks"),28:_aux("aux.levels.ui.4d7c4e971c6f","Faucet-ready notification"),29:_aux("aux.levels.ui.cf11d6466825","Fourteen decks + three stakes"),30:_aux('ci.level30Short','Extra 30% XP discount + enhanced UI + photos and text styling'),31:_aux("aux.levels.ui.9cf46c5c26fa","Fullscreen + exit"),32:_aux('uiC.rewards.crit',critReward),33:_aux("aux.levels.ui.538e3ff7a42a","Frenzy 500/15s + merge potions"),34:_aux("aux.levels.ui.e79b357c15c4","Extra colour shine"),35:_aux("aux.levels.ui.8ee76538ab0d","6 Joker slots + 6-card play/discard + Frenzy166 + four new hands/planets + $2/cleared round"),36:_aux("aux.levels.ui.cb5fa98422b4","Emerald roadmap + win % + Auto Speak5min / CD1min + 2 licensed songs + external Poker Face"),37:_aux("aux.levels.ui.b1b1e610eb3a","More dramatic Boss music"),38:_aux("aux.levels.ui.84d5571acd67","Emerald green reflected shine"),39:_aux("aux.levels.ui.57bceaddab3d","Emerald all screens + genuine Trick Question!!!"),40:_aux("aux.levels.ui.b0d032fc5802","Passive Money $0.01/s · 10min / CD5min"),41:_aux("aux.levels.ui.6a6601e26a25","Richer textures, lights + cleaner shine"),42:_aux("aux.levels.ui.1fe96137a964","Passive Money20min / CD4min"),43:_aux("aux.levels.ui.2d6b07063eac","Permanent +1 hand size"),44:_aux("aux.levels.ui.97b57275ec97","Passive Money30min / CD2min30sec")};
  for(const level of [35,40,42,43,44,45,46,47,48,49,50,51,52,53,54,55])compact[level]=expansionReward(level,true)||compact[level];
  for(const level of [6,7,8,19,30,31,34,40,47,50]){const updated=updatedLevelReward(level);compact[level]=[7,19,47].includes(level)?updated:compact[level]?compact[level]+' · '+updated:updated}
  for(const level of [46,47,48,49]){const bonus=bonusReward(level,true);if(bonus)compact[level]=compact[level]?compact[level]+' · '+bonus:bonus}
  const full=max?_aux("aux.levels.ui.2eb04acd9701","Maximum player level {value1} reached. Earlier rewards stay active.",{value1:(number(playerMax()))}):_aux("aux.levels.ui.1459bc544cb1","Next level {value1}: {value2}",{value1:(number(next)),value2:(levelReward(next))});
  const text=rewardText(max?_aux("aux.levels.ui.8a0a44eccad0","Max level"):_aux("aux.levels.ui.6fec95a016d6","Next {value1}: {value2}",{value1:(number(next)),value2:(compact[next]||(!_auxNewReward(next)?'No new bonus':rewards(next)))}));hint.dataset.nextLevel=max?'':String(next);if(hint.textContent!==text)hint.textContent=text;
  hint.title=full;hint.setAttribute('aria-label',_aux("aux.levels.ui.7010d9137036","{value1} · View Player Levels for full details",{value1:(full)}));api.decorateMoney?.(hint);
 }
/* A theme unlocks at its own level; the stored preference is never rewritten, so a
   retro save opened below 50 falls back to classic and keeps 'retro' in storage. */
function themeUnlocked(theme,level){return !!(P().buffs(level).themes&&level>=(theme.unlockLevel||10))}
function themeFor(preferences){const stored=themes.find(t=>t.id===preferences.theme);return stored||themes[0]}
function applyTheme(preferences){const level=progress().level,chosen=themeFor(preferences),id=themeUnlocked(chosen,level)?chosen.id:'classic';document.body.dataset.theme=id;return id}
function themeLockedLabel(theme){return _aux('aux.levels.ui.cb97acc44c3a','Unlocks at level')+' '+String(theme.unlockLevel||10)}
function themeLabel(theme){const key=_auxKeys[theme.name];return key?_aux(key,theme.name):theme.name}
function themesPanelHTML(preferences){
  const level=progress().level,active=applyTheme(preferences),stored=themeFor(preferences).id;
  const on=_aux('settings.themes.on','On'),off=_aux('settings.themes.off','Off');
  const rows=themes.map(theme=>{const unlocked=themeUnlocked(theme,level),isOn=theme.id===active;
    return '<li class="theme-row'+(isOn?' is-on':'')+(unlocked?'':' is-locked')+'" data-theme-row="'+theme.id+'">'
      +'<span class="theme-row-name">'+escape(themeLabel(theme))+'</span>'
      +'<button type="button" class="theme-toggle" data-theme-toggle="'+theme.id+'" role="switch" aria-checked="'+(isOn?'true':'false')+'"'+(unlocked?'':' disabled')+'>'
      +escape(unlocked?(isOn?on:off):themeLockedLabel(theme))+'</button></li>'}).join('');
  const options=themes.map(theme=>'<option value="'+theme.id+'"'+(theme.id===stored?' selected':'')+'>'+escape(themeLabel(theme))+'</option>').join('');
  return '<section class="settings-themes" aria-labelledby="settings-themes-title"><h3 id="settings-themes-title">'+escape(_aux('settings.themes.title','Themes'))+'</h3>'
    +'<ul class="theme-rows">'+rows+'</ul>'
    +'<select id="theme-select" class="theme-select-hidden" tabindex="-1" aria-hidden="true">'+options+'</select></section>';
}
function themeOptions(preferences){return themesPanelHTML(preferences||{})}
/* One switch at a time. Pressing the active theme turns it off, which is Classic.
   The hidden select is the value the settings sheet already saves, so nothing else
   in the app has to learn a new field. */
function bindThemeRows(){
  if(typeof document==='undefined'||bindThemeRows.done)return;bindThemeRows.done=true;
  document.addEventListener('click',event=>{
    const button=event.target&&event.target.closest?event.target.closest('[data-theme-toggle]'):null;
    if(!button||button.disabled)return;
    const theme=themes.find(t=>t.id===button.dataset.themeToggle);
    if(!theme||!themeUnlocked(theme,progress().level))return;
    const section=button.closest('.settings-themes'),select=document.getElementById('theme-select');
    const next=(select&&select.value===theme.id)||theme.id==='classic'?'classic':theme.id;
    if(select)select.value=next;
    applyTheme({theme:next});
    /* v19-27·a: the row used to repaint only the section, so the next
       refreshProgressPresentation()/reload re-applied the old stored theme.
       Persist the choice immediately through the app's guarded writer. */
    api?.saveTheme?.(next);
    if(section){const holder=document.createElement('div');holder.innerHTML=themesPanelHTML({theme:next});const fresh=holder.firstElementChild;if(fresh)section.replaceWith(fresh);}
  },true);
}
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bindThemeRows,{once:true});else bindThemeRows();}
function graphButton(label=_aux("aux.levels.ui.801a7d03ec92","View separate faucet graph")){if(!faucetShown())return '';const locked=progress().level<25;return '<button class="btn ghost small" data-level-action="faucet-graph"'+(locked?' disabled title="Unlocks at Player Level 25"':'')+'>'+escape(label)+(locked?_auxInline("aux.levels.ui.afbdbe7765f6"," · Level 25"):'')+'</button>'}
function workingDefaultsNote(){const c=xpConfig(),cost25=P().cost(25,c),cost35=P().cost(35,c),f=api.faucetConfig?.().claimRequirements||{},entries=Object.keys(c.costOverrides||{}).map(level=>Number(level)+1).sort((a,b)=>a-b);return ("<p class=\"inline-note\"><b"+" data-i18n=\"aux.levels.ui.c7a86c2c0ce1\""+">"+_auxEsc(_aux("aux.levels.ui.c7a86c2c0ce1","Configured XP requirements:"))+"</b> "+_auxInline("aux.levels.ui.9a7f29b03a8b","player level 25 → 26 currently needs")+" ")+(cost25===null?_auxInline("aux.levels.ui.03626549a59a","TBD"):exactXp(cost25))+_auxInline("aux.levels.ui.30e0c68a2ce9"," XP; level 35 → 36 currently needs ")+(cost35===null?_auxInline("aux.levels.ui.03626549a59a","TBD"):exactXp(cost35))+_auxInline("aux.levels.ui.810fce653994"," XP, including permanent reductions and any active Discount Potion. ")+(entries.length?_auxInline("aux.levels.ui.35c4d275bf62","Final normal entry-cost overrides apply to Levels {value1}, after permanent reductions. Discount Potion still takes another 10% off those normal requirements (rounded up). ",{value1:(entries.map(number).join(', '))}):'')+_auxInline("aux.levels.ui.0f11114f22aa","For other configured transitions from Level 35 onward, growth is ×")+(c.exponentialFactor||'?')+_auxInline("aux.levels.ui.d21bdcf685fc"," per level before integer rounding and permanent reductions; overridden entries do not use this formula. Faucet levels 3 / 14 use ")+(f[3]?number(f[3]):_auxInline("aux.levels.ui.03626549a59a","TBD"))+' / '+(f[14]?number(f[14]):_auxInline("aux.levels.ui.03626549a59a","TBD"))+' claims. '+_auxInline('interest.costNeutral','Interest rate and its actual cap never increase these XP requirements. These balancing defaults can be adjusted in a later update.')+'</p>'}
  // Both surfaces use the selected committed PROFILE. No polling, game-grid
  // rebuilds, layout reads, changes to XP, or writes from the rank widget.
  const rankPainted=new WeakMap();
  // Display only shipped entitlements. Rank alone never advertises an
  // unreleased reward. Beginner is also the effective rank of an old PROFILE.
  const rankRewards=[
   [1,'discard','+1 discard per round'],[2,'hand-size','+1 hand size'],[3,'round-xp','+10 Player XP per played round'],
   [4,'joker-slot','+1 Joker slot'],[5,'joker-collection','20 Jokers revealed in Collection'],[6,'consumable-slot','+1 consumable slot'],[6,'starting-chips','+2 permanent Chips per starting card in a new run'],[7,'super-crit','Super Crit: 0.1% per copy on a card that did not crit, ×6 Mult'],
    [8,'free-reroll','1 free reroll per shop'],[9,'colourful-deck','Unlocks the Colourful Deck'],[9,'unlock-coins','+75 Unlock Coins (one-time)',true],[9,'gold-badge','Gold Badge',true],[9,'start-money','+$2 starting money in every run'],
    [9,'super-crit-bonus','Super Crit chance doubled: 0.2% per copy'],[9,'discard-bonus','+1 more discard per round'],
    [9,'consumable-slot-bonus','+1 more consumable slot'],[9,'boss-reward-bonus','+$3 Boss Blind reward'],
    [9,'joker-sell-bonus','Jokers sell for 25% more'],[9,'golden-profile-frame','Golden profile frame'],
    [10,'round-hand','+1 more hand in every round'],[10,'consumable-slot-bonus-2','Another +1 consumable slot'],[11,'start-hand','+3 levels on the hand you choose, every new run'],[11,'hand-size-bonus','+1 more card in your hand'],
    [11,'joker-slot-11','+1 Joker slot'],[11,'start-money-bonus','+$3 starting money in every run'],[11,'free-reroll-11','+1 free reroll per shop'],[12,'interest-cap','+$5 more Interest cap'],[12,'discard-bonus-2','Another +1 discard per round'],[12,'starting-chips-bonus','+2 more permanent Chips per starting card, every new run'],[12,'card-levels','Card Levels: each card gains 1 XP when it scores (retriggers do not count). Each level gives that card +5% better effects, up to Lv20 (+100%).'],[12,'krillion-shop','Krillion Shop unlocked'],[13,'companion-evolution','Yanmega (3× typing) and SMARAGDOS, as soon as each companion is available'],[13,'free-reroll-bonus','2 more free rerolls per shop'],[14,'boss-skip','Play one Boss Blind per run without its effect'],[15,'greatest-rank','The Greatest rank title on your profile'],[16,'booster-slot','+1 Booster slot per shop'],[17,'very-best-rank','THE VERY BEST rank title on your profile'],[18,'balatrolord-rank','THE BALATROLORD rank title on your profile'],[19,'ultimate-rank','The Ultimate rank title on your profile'],[20,'creator-rank','THE CREATOR OF THE GAME — the final rank title']
   ];
   function earnedRankRows(view){return view?rankRewards.filter(([tier,,,receipt])=>tier<=view.tier&&(!receipt||view.hasGrant)):[];}
   function rankRewardsLabel(){return _aux('uiC.ranks.earned','Earned rank rewards');}
   // B1.15 · the earned list groups by what the reward touches, so nineteen flat
   // chips at level 9 read as four short blocks. Grouping is presentation only:
   // the row table, the tiers, the texts and the ids are untouched.
   const rankRewardGroups=Object.freeze([
    ['hands',['discard','hand-size','discard-bonus','discard-bonus-2','hand-size-bonus','round-hand','free-reroll','free-reroll-11']],
    ['slots',['joker-slot','joker-slot-11','consumable-slot','consumable-slot-bonus','consumable-slot-bonus-2','booster-slot']],
    ['money',['start-money','start-money-bonus','interest-cap','boss-reward-bonus','joker-sell-bonus','unlock-coins']],
    ['special',[]]
   ]);
   const rankRewardGroupLabels=Object.freeze({hands:'Hands, discards & hand size',slots:'Slots',money:'Money',special:'Special'});
   function rankRewardGroupOf(id){
    for(const [group,ids] of rankRewardGroups)if(ids.includes(id))return group;
    return 'special';
   }
   function rankRewardItems(rows){
    const groups=new Map();
    for(const [,id,text] of rows){
     const group=rankRewardGroupOf(id);
     if(!groups.has(group))groups.set(group,[]);
     groups.get(group).push([id,text]);
    }
    return rankRewardGroups.filter(([group])=>groups.has(group)).map(([group])=>
     '<li class="rank-reward-group" data-rank-group="'+group+'"><span class="rank-reward-group-label">'+_auxInline('uiC.ranks.group.'+group,rankRewardGroupLabels[group])+'</span><ul class="rank-reward-group-list" role="list">'+
     groups.get(group).map(([id,text])=>'<li data-rank-reward="'+id+'">'+_auxInline('uiC.ranks.reward.'+id,text)+'</li>').join('')+'</ul></li>').join('');
   }
   const rankRewardSignature=rows=>rows.map(([,id])=>id).join(',');
   function rankRewardsHtml(rows){
    return rows.length?'<ul class="level-rank-rewards" role="list" aria-label="'+_auxEsc(rankRewardsLabel())+'">'+rankRewardItems(rows)+'</ul>':'';
  }
  // Home has no room for an extra fixed row. Only an explicit tap opens the
  // wrapped list; transient open state is never persisted or an XP action.
  let openRankRewards=null;
  function closeRankRewards(focus=false){
   if(!openRankRewards)return;
   const {toggle,list,events}=openRankRewards;openRankRewards=null;events.abort();
   list.hidden=true;toggle.setAttribute('aria-expanded','false');
   if(focus)toggle.focus({preventScroll:true});
  }
  function toggleRankRewards(toggle,list){
   if(openRankRewards){closeRankRewards();return;}
   const events=new AbortController(), options={capture:true,signal:events.signal};
   openRankRewards={toggle,list,events};list.hidden=false;toggle.setAttribute('aria-expanded','true');
   const outside=e=>{if(!toggle.contains(e.target)&&!list.contains(e.target))closeRankRewards();};
   document.addEventListener('pointerdown',outside,options);
   document.addEventListener('focusin',outside,options);
   document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeRankRewards(true);}},options);
  }
   function paintRankRewards(line,rows,mode,locale,old){
    let list=line.querySelector('.level-rank-rewards');
    if(!rows.length){
    if(openRankRewards?.list===list)closeRankRewards();
    list?.remove();line.querySelector('.level-rank-rewards-toggle')?.remove();return;
   }
    const signature=rankRewardSignature(rows);
    if(!list){line.insertAdjacentHTML('beforeend',rankRewardsHtml(rows));list=line.querySelector('.level-rank-rewards');list.dataset.rankSignature=signature;}
    else if(list.dataset.rankSignature!==signature||old&&old.locale!==locale){
     list.setAttribute('aria-label',rankRewardsLabel());list.innerHTML=rankRewardItems(rows);list.dataset.rankSignature=signature;
   }
   if(mode!=='home')return;
   let toggle=line.querySelector('.level-rank-rewards-toggle');
   if(!toggle){
    list.id='rank-home-rewards';list.hidden=true;list.tabIndex=0;
    toggle=document.createElement('button');toggle.type='button';toggle.className='level-rank-rewards-toggle';
    toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',list.id);
    line.insertBefore(toggle,list);toggle.addEventListener('click',()=>toggleRankRewards(toggle,list));
   }else if(old?.locale===locale)return;
   toggle.textContent=_aux('uiC.ranks.rewardsToggle','Rewards');toggle.setAttribute('aria-label',rankRewardsLabel());
   }
  function rankView(){
    const cs=root.BOCloudSave,model=cs?.playerRank,profile=api?.getProfile?.();
    if(!model||!profile||api?.rankHere?.()!==true||!displayAllowed('playerLevel'))return null;
    const {tier,cards}=model.read(profile),hasGrant=tier>=cs.rankCoins.tier&&!!cs.rankCoins.receipt(profile);
    return {rank:model.tiers[tier-1],tier,cards,remaining:model.tiers.length-tier,hasGrant};
  }
  // v19-12 · no spoilers. A rank above the committed tier is never named on any
  // surface: the localized locked word stands in its place. The current and the
  // already-earned ranks keep their real names, and every remaining count is
  // untouched. Both renderers take the same committed view the widget paints.
  function rankLabelKey(view,rank){
   if(!rank)return null;
   const tiers=root.BOCloudSave?.playerRank?.tiers,index=tiers?tiers.indexOf(rank):-1;
   if(view&&index>=0&&index+1>view.tier)return {key:'uiC.ranks.locked',fallback:'Locked'};
   return {key:rank.key,fallback:rank.name};
  }
  function rankLabelHtml(view,rank){const label=rankLabelKey(view,rank);return label?_auxInline(label.key,label.fallback):'—';}
  function rankLabelText(view,rank){const label=rankLabelKey(view,rank);return label?_aux(label.key,label.fallback):'—';}
  // v19-12 · radiant frame. The committed rank view is the only input: tier 10 and
  // up switches one attribute on the document element, written only when it
  // changes, and every effect lives in CSS. No storage, no timer, no polling.
  function paintRankRadiant(view){
   try{
    const el=document.documentElement,want=view&&view.tier>=10?'on':null;
    if(want){if(el.getAttribute('data-rank-radiant')!==want)el.setAttribute('data-rank-radiant',want);}
    else if(el.hasAttribute('data-rank-radiant'))el.removeAttribute('data-rank-radiant');
    // Tier 11 keeps the Radiant bar and swaps the gold accent for the spectrum.
    const prism=view&&view.tier>=11?'on':null;
    if(prism){if(el.getAttribute('data-rank-prism')!==prism)el.setAttribute('data-rank-prism',prism);}
    else if(el.hasAttribute('data-rank-prism'))el.removeAttribute('data-rank-prism');
   }catch(_){}
  }
  const rankHelpTitle=()=>_aux('uiC.ranks.help.title','How ranks work');
   let rankHelp=null;
   function closeRankHelp(focus=false){
    if(!rankHelp)return;
    const {dialog,toggle}=rankHelp;rankHelp=null;toggle.setAttribute('aria-expanded','false');
    if(dialog.open)dialog.close();dialog.remove();if(focus&&toggle.isConnected)toggle.focus({preventScroll:true});
   }
   function paintRankHelp(view,locale){
    if(!rankHelp)return;
    const {dialog,toggle,inLevels,old}=rankHelp,overlay=$('#overlay');
    if(!view||!toggle.isConnected||toggle.hidden||inLevels!==!overlay?.hidden){closeRankHelp();return;}
    const {rank,tier,cards,hasGrant,remaining}=view;
    if(old&&old.tier===tier&&old.cards===cards&&old.hasGrant===hasGrant&&old.locale===locale)return;
    dialog.querySelector('h2').textContent=rankHelpTitle();dialog.querySelector('button').textContent=_aux('uiC.ranks.help.close','Close');
    const number=(n)=>root.BOI18nAuthored?.numberText?.(String(n),{group:true})??String(n);
    dialog.querySelector('.rank-help-content').innerHTML=
     '<h3 class="rank-help-block">'+_auxInline('uiC.ranks.help.yourRank','Your rank')+'</h3>'+
     '<p class="rank-help-now">'+_auxInline('uiC.ranks.help.current','Current rank:')+' <strong>'+rankLabelHtml(view,rank)+'</strong></p>'+
     '<h3 class="rank-help-block">'+_auxInline('uiC.ranks.help.listTitle','Rank list')+'</h3>'+'<ol class="rank-help-list" data-rank-list>'+((root.BOCloudSave?.playerRank?.tiers)||[]).map((t,i)=>'<li class="rank-help-list-item'+(i+1===tier?' rank-help-list-current':'')+'" data-rank-list-item data-tier="'+(i+1)+'"'+(i+1===tier?' data-current="true" aria-current="true"':'')+'><span class="rank-help-list-num">'+(i+1)+'.</span> <span class="rank-help-list-name">'+(i+1<=tier?_auxInline(t.key,t.name):'???')+'</span>'+(i+1===tier?' <span class="rank-help-list-mark">'+_auxInline('uiC.ranks.help.currentMark','(current)')+'</span>':'')+'</li>').join('')+'</ol>'+
     '<h3 class="rank-help-block">'+_auxInline('uiC.ranks.earned','Earned rank rewards')+'</h3>'+rankRewardsHtml(earnedRankRows(view))+
     '<h3 class="rank-help-block">'+_auxInline('uiC.ranks.help.title','How ranks work')+'</h3>'+
     '<h4 class="rank-help-sub">'+_auxInline('uiC.ranks.help.percentage','How the percentage goes up')+'</h4>'+
     '<p>'+_auxInline('uiC.ranks.help.start','Everyone starts at Beginner with 0 scoring cards.')+' '+_auxInline('uiC.ranks.help.score','Each unique physical scoring card in a played hand increases the bar once. Retriggers do not count again. Debuffed, forbidden, held and discarded cards add nothing.')+'</p>'+
     '<h4 class="rank-help-sub">'+_auxInline('uiC.ranks.help.rankUp','How to rank up')+'</h4>'+
     '<p>'+_auxInline('uiC.ranks.help.carry','Fill the bar to rank up. It resets for the new rank, and any extra scoring cards carry over.')+'</p>'+
     '<p>'+_auxInline('uiC.ranks.help.effort','Early ranks take fewer cards. Later ranks take more, and the climb gets steeper.')+'</p>'+
     '<p class="rank-help-next"><strong>'+(rank.required===null?_auxInline('uiC.ranks.maximum','Maximum rank reached'):_auxInline('uiC.ranks.help.distance','Scoring cards to next rank: {distance}',{distance:number(rank.required-cards)}))+'</strong>'+
     (remaining?'<br>'+_auxInline('uiC.ranks.help.remaining','Ranks still locked: {count}',{count:number(remaining)}):'')+'</p>'+
     '<h4 class="rank-help-sub">'+_auxInline('uiC.ranks.help.method','Method')+'</h4><ul class="rank-help-tips">'+[
      ['tipUnique','Count only the unique physical cards that actually score in the played hand.'],
      ['tipFive','Play five-card hands where all five score: Flush, Full House, Straight or Five of a Kind. That’s five progress in one hand.'],
      ['tipSmall','Avoid relying on High Card and Pair: normally only one or two cards score.'],
      ['tipTriggers','Retriggers don’t double-count. A card that scores three times still counts once.'],
      ['tipHeld','Cards held in hand don’t count. Only played cards can count.'],
      ['tipBoss','Debuffed cards don’t count. Check Boss Blind rules and avoid playing cards the boss debuffs.'],
      ['tipCarry','Extra scoring cards carry into the next rank. Overshooting the bar is never wasted.'],
      ['tipFast','Fastest route: use a deck that makes five-card scoring hands reliably. Flushes are easiest to aim for. Don’t settle for a small hand just to play it safe.'],
      ['tipPairBan','Always get the voucher "Ban Pairs". This makes it cleaner and faster to make hands like High Card, Flushes, Straights. The rest don\'t exist if you redeem this voucher...',true]
     ].map(([key,text,important])=>'<li'+(important?' class="rank-help-tip-important" data-important="true"':'')+'>'+(important?'<strong>'+_auxInline('uiC.ranks.help.important','Important:')+'</strong> ':'')+_auxInline('uiC.ranks.help.'+key,text)+'</li>').join('')+'</ul>'+
     '<p class="rank-help-deck">'+_auxInline('uiC.ranks.help.painted','Painted Deck: +2 hand size (+3 when enhanced) gives you more cards to choose from, making it easier to build a full five-card scoring hand each round. The trade-off is one fewer Joker slot.')+'</p>'+
     '<h3>'+_auxInline('uiC.ranks.help.more','More Method tips')+'</h3><ul class="rank-help-tips">'+[
      ['tipSplash','Active Splash Joker puts every played card in the scoring set. Even High Card can count five, if none are debuffed and the hand is allowed.'],
      ['tipDolphin',"Replace Splash with Cheep Cheep and more importantly Dolphin (+1 Card Selection and 1 in 5 chance to level up poker hand) is really worth it — both already have Splash and they're cheap in coins."],
      ['tipHands','Each scoring hand counts separately. More hands per round give you more chances to score cards.'],
      ['tipJokers','Shortcut helps build Straights; Smeared Joker helps build Flushes. Four Fingers lets either hand work with just four cards, but aim for a fifth that actually scores.'],
      ['tipWild','Non-debuffed Wild cards match any suit. Use one to finish a five-card Flush.'],
      ['tipStone','A played Stone card joins the scoring set even outside the poker combination. It still needs an allowed hand and no debuff.'],
      ['tipBlinds','Watch for The Club, The Goad, The Head, The Window and The Plant. Use cards those Boss Blinds don’t debuff.'],
      ['tipDiscard','Keep cards that can score together. Discarding earns no progress.'],
      ['tipOne','A one-card play adds at most one. Aim for five scoring cards rather than playing one just to be safe.']
     ].map(([key,text])=>'<li>'+_auxInline('uiC.ranks.help.'+key,text)+'</li>').join('')+'</ul>';
    rankHelp.old={tier,cards,hasGrant,locale};
   }
   function showRankHelp(toggle){
    const view=rankView();if(!view||rankHelp||!toggle.isConnected)return;
    closeRankRewards();
    const dialog=document.createElement('dialog'),inLevels=!!toggle.closest('#dialog-body');
    dialog.id='rank-help';dialog.className='rank-help-dialog';dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','rank-help-title');
    dialog.innerHTML='<header><h2 id="rank-help-title"></h2><button class="btn ghost small" type="button" autofocus></button></header><div class="rank-help-content"></div>';
    rankHelp={dialog,toggle,inLevels,old:null};document.body.append(dialog);toggle.setAttribute('aria-expanded','true');
    paintRankHelp(view,root.BOTranslation?.getLocale?.());
    dialog.addEventListener('cancel',e=>{e.preventDefault();closeRankHelp(true);});
    dialog.addEventListener('close',()=>{if(rankHelp?.dialog===dialog)closeRankHelp(true);});
    dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeRankHelp(true);}});
    let backdrop=false;dialog.addEventListener('pointerdown',e=>{backdrop=e.target===dialog;});
    dialog.addEventListener('click',e=>{e.stopPropagation();if(e.target.closest('button')||e.target===dialog&&backdrop)closeRankHelp(true);});
    try{dialog.showModal();}catch(_){closeRankHelp(true);}
   }
   root.addEventListener('pagehide',()=>closeRankHelp());
  function rankIdentity(view){const rank=view?.rank;return rank?rankLabelHtml(view,rank)+(view.hasGrant?' <span class="level-rank-badge" role="img" aria-label="'+_auxEsc(_aux('uiC.ranks.reward.gold-badge','Gold Badge'))+'">✦</span>':''):'—';}
   function rankMeter({rank,cards}){
    const max=rank.required,localized=(n,opts)=>root.BOI18nAuthored?.numberText?.(String(n),opts)??String(n);
    const value=max===null?100:Math.max(0,Math.min(100,Math.floor(cards*100/max))),percent=localized(value+'%',{percent:true});
    return {value,percent,spoken:max===null?_aux('uiC.ranks.maximum','Maximum rank reached'):_aux('uiC.ranks.help.progress','Rank progress')};
  }
  // B1.15 · the chip repeats the two lines the help sheet already ships, so the
  // distance and the locked count are readable without opening anything. Both
  // are remaining counts: no tier threshold is ever printed.
  function rankNextText(view){
   const number=n=>root.BOI18nAuthored?.numberText?.(String(n),{group:true})??String(n);
   if(view.rank.required===null)return _aux('uiC.ranks.maximum','Maximum rank reached');
   const parts=[_aux('uiC.ranks.help.distance','Scoring cards to next rank: {distance}',{distance:number(view.rank.required-view.cards)})];
   if(view.remaining)parts.push(_aux('uiC.ranks.help.remaining','Ranks still locked: {count}',{count:number(view.remaining)}));
   return parts.join(' · ');
  }
  function ranksHtml(view=rankView(),earned=true){
    const rank=view?.rank,meter=view?rankMeter(view):{value:0,percent:'',spoken:''};
   const identity=rank?' data-rank-tier="'+rank.id+'"'+(view.tier>=9?' data-rank-frame="gold"':''):'';
    return '<div class="levels-ranks"'+identity+'><span class="level-rank-label">'+_auxInline('uiC.ranks.label','Rank')+'</span><strong class="level-rank-value" role="status" aria-atomic="true">'+rankIdentity(view)+'</strong><div class="level-rank-meter"'+(view?'':' hidden')+'><div class="level-rank-track"><span class="level-rank-percent" aria-hidden="true">'+_auxEsc(meter.percent)+'</span><progress max="100" value="'+meter.value+'" aria-label="'+_auxEsc(meter.spoken)+'" aria-valuetext="'+_auxEsc(meter.percent)+'"></progress></div></div>'+(earned?rankRewardsHtml(earnedRankRows(view)):'')+'</div>';
  }
  function paintRankLine(line,view,mode){
     const rank=view?.rank,cards=view?.cards,hasGrant=view?.hasGrant,locale=root.BOTranslation?.getLocale?.(),old=rankPainted.get(line);
    if(old&&old.rank===rank&&old.cards===cards&&old.hasGrant===hasGrant&&old.locale===locale&&old.mode===mode)return;
    const meter=line.querySelector('.level-rank-meter');
    if(!old||old.rank!==rank||old.hasGrant!==hasGrant||old.locale!==locale){
      line.querySelector('.level-rank-value').innerHTML=rankIdentity(view);
     if(rank)line.dataset.rankTier=rank.id;else delete line.dataset.rankTier;
     if(view&&view.tier>=9)line.dataset.rankFrame='gold';else delete line.dataset.rankFrame;
    }
    let help=line.querySelector('.rank-help-trigger');
    if(view&&!help){help=document.createElement('button');help.type='button';help.className='rank-help-trigger';help.textContent='?';help.setAttribute('aria-haspopup','dialog');help.setAttribute('aria-expanded','false');
     help.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();showRankHelp(help);});line.querySelector('.level-rank-label').append(help);}
    if(help){help.hidden=!view;if(old?.locale!==locale||!help.hasAttribute('aria-label'))help.setAttribute('aria-label',rankHelpTitle());}
   meter.hidden=!view;
   if(view){
    const data=rankMeter(view),percent=meter.querySelector('.level-rank-percent'),bar=meter.querySelector('progress');
    if(bar.value!==data.value)bar.value=data.value;
    if(bar.getAttribute('aria-label')!==data.spoken)bar.setAttribute('aria-label',data.spoken);
    if(bar.getAttribute('aria-valuetext')!==data.percent)bar.setAttribute('aria-valuetext',data.percent);
    if(percent.textContent!==data.percent)percent.textContent=data.percent;
   }
   const onChip=line.parentElement?.id==='rank-hud';
   let next=line.querySelector('.level-rank-next');
   if(view&&onChip){
    if(!next){next=document.createElement('p');next.className='level-rank-next';line.append(next);}
    const text=rankNextText(view);
    if(next.textContent!==text)next.textContent=text;
   }else if(next)next.remove();
    if((mode||old?.mode)&&(!old||old.rank!==rank||old.hasGrant!==hasGrant||old.locale!==locale||old.mode!==mode)){
     paintRankRewards(line,mode?earnedRankRows(view):[],mode,locale,old);
    }
    rankPainted.set(line,{rank,cards,hasGrant,locale,mode});
  }
  // B1.15 · the chip got a third row, and how tall that row is depends on the
  // language (the Spanish and French distance lines wrap). The reserved band is
  // therefore measured from the real chip instead of assumed, so content can
  // never slide under it. Cleared when the chip is hidden.
  let rankBandInputs=null,rankBandViewport=null;
  /* window.innerWidth is not free inside a paint: with the document's style work
     still pending it forces the whole layout, which is exactly the cost this
     cache exists to avoid. Keep the last known viewport instead and refresh it
     from the resize event, where the layout is already settled. */
  try{rankBandViewport=[innerWidth,innerHeight]}catch(_){rankBandViewport=null}
  try{addEventListener('resize',()=>{rankBandViewport=null;rankBandInputs=null},{passive:true})}catch(_){}
  /* A webfont that lands after the first paint changes the chip height without
     changing any of the inputs above, so invalidate once when fonts finish. */
  try{document.fonts?.addEventListener?.('loadingdone',()=>{rankBandInputs=null})}catch(_){}
  /* v19-26·r: this measurement is a forced layout and it used to run on every
     paint. The chip's own painter already memoises on exactly the inputs below
     (rank identity, cards, grant, locale, mode) and returns without writing when
     they match, so the reserved band cannot have moved either. Reading the DOM
     here instead cost 3.7 ms per paint — the read settles the style work the rest
     of the paint leaves pending — so the signature is built from the inputs
     themselves, plus the viewport and the classes that can reflow the chip.
     Unknown input (a thrown getter, a host without BOTranslation) always
     measures. */
  function rankBandSignature(hud,line,view,mode){
   try{
    const rank=view&&view.rank;
    return [rank?rank.id+'|'+rank.name:'none',view?view.tier+'|'+view.cards+'|'+(view.hasGrant?1:0):'',
     mode||'',root.BOTranslation?.getLocale?.()??'',
     rankBandViewport?rankBandViewport.join('x'):'viewport-unknown',
     document.body.className,hud.className,line.className,line.childElementCount].join('\u0001');
   }catch(_){return null}
  }
  function rankBandViewportNow(){if(!rankBandViewport){try{rankBandViewport=[innerWidth,innerHeight]}catch(_){rankBandViewport=[0,0]}}return rankBandViewport}
  function syncRankBand(force,view,mode){
   const hud=$('#rank-hud'),line=hud&&!hud.hidden?hud.querySelector(':scope > .levels-ranks'):null,body=document.body;
   if(!line||!line.querySelector('.level-rank-next')){rankBandInputs=null;body.style.removeProperty('--rank-band');return;}
   rankBandViewportNow();
   const inputs=rankBandSignature(hud,line,view,mode);
   if(force!==true&&inputs!==null&&inputs===rankBandInputs)return;
   rankBandInputs=inputs;
   const height=Math.ceil(line.getBoundingClientRect().height);
   body.style.setProperty('--rank-band',Math.max(68,height+4)+'px');
  }
  function paintRanks(){
   const hud=$('#rank-hud');
   try{
     const modalOpen=!$('#overlay')?.hidden,line=modalOpen?$('#dialog-body > .levels-ranks'):null;
     if(!line&&!hud)return;
     const view=rankView();
     paintRankRadiant(view);
     if(openRankRewards&&(!view||modalOpen))closeRankRewards();
      if(hud){
        const hidden=!view;if(hud.hidden!==hidden){if(hidden)hud.querySelector('.level-rank-up')?.remove();hud.hidden=hidden;}
       if(view){
        const mode=api?.rankRewardsHere?.()===true?'home':'';
        if(!hud.firstElementChild)hud.innerHTML=ranksHtml(view,false);
        paintRankLine(hud.firstElementChild,view,mode);
       }
      }
       if(line)paintRankLine(line,view,'levels');
       paintRankHelp(view,root.BOTranslation?.getLocale?.());
       syncRankBand(false,view,api?.rankRewardsHere?.()===true?'home':'');
    }catch(_){closeRankHelp();if(hud)hud.hidden=true;/* Don't disrupt existing Levels refresh. */}
  }
  let rankBannerTimer=null;
  // B1.15 · a clear, static banner on rank up. It names only the rank that was
  // just earned, never the next one, and it disappears on a timer instead of an
  // animation, so it costs nothing on the iPad.
  function showRankBanner(line,tier){
   const view=rankView();
   if(!view||view.tier!==tier)return;
   line.querySelector('.level-rank-banner')?.remove();
   const banner=document.createElement('p');banner.className='level-rank-banner';banner.setAttribute('role','status');
   banner.textContent=_aux('uiC.ranks.rankUpBanner','Rank up: {rank}',{rank:rankLabelText(view,view.rank)});
   line.append(banner);
   clearTimeout(rankBannerTimer);rankBannerTimer=setTimeout(()=>banner.remove(),6000);
  }
  function celebrateRank(tier){
   // Only the already-published, owned PLAY continuation calls this. Mounts,
   // masking, locale changes and slot exchanges never schedule a cue.
   if(rankView()?.tier!==tier)return;
   paintRanks();
   const line=(!$('#overlay')?.hidden&&$('#dialog-body > .levels-ranks'))||$('#rank-hud:not([hidden]) > .levels-ranks');
   if(!line)return;
   showRankBanner(line,tier);
   if(api.motionEnabled?.()===false)return;
   line.querySelector('.level-rank-up')?.remove();const cue=document.createElement('i');cue.className='level-rank-up';cue.setAttribute('aria-hidden','true');
   cue.addEventListener('animationend',()=>cue.remove(),{once:true});line.append(cue);
  }
// Top-level owned modal descriptor only; ordinary/nested parameters remain opaque in I18n.
  function openLevelModal(key,source,params,html){api.openModal(_aux(key,source,params),html,Object.freeze({kind:'authored-message',key,source,params:Object.freeze({...params})}));if(key==='aux.levels.ui.09867241265e')paintRanks();}
function details(page){detailCostSignature=xpCostSignature();if(P().buffs(progress().level).enhancedLevelsUI){enhancedDetails(page);return}const p=progress(),last=Math.floor((playerMax()-1)/11),unlocked=Math.min(last,Math.floor(p.level/11));roadmapPage=Number.isInteger(page)&&page>=0&&page<=unlocked?page:unlocked;const start=roadmapPage===0?1:roadmapPage*11,end=Math.min(playerMax(),(roadmapPage+1)*11),rows=[];for(let i=start;i<=end;i++){const cost=i===p.level?P().progress(p,xpConfig()).required:P().costForProfile(p,i,xpConfig());rows.push('<article class="level-roadmap-row '+(i<=p.level?'earned':'')+("\"><b>"+_auxInline("aux.levels.ui.1709305c9fa9","Level")+" ")+number(i)+'</b><span>'+rewardHtml(i)+'</span><small>'+ (i===playerMax()?_auxInline("aux.levels.ui.2f99273b1bce","MAX PLAYER LEVEL"):cost===null?_auxInline("aux.levels.ui.17989085ad72","XP to next not supplied yet"):_auxInline("aux.levels.ui.a3e234d42600","{value1} XP to next",{value1:(exactXpParameter(cost))}))+'</small></article>')}const tabs=[];for(let i=0;i<=Math.min(last,unlocked+1);i++){const from=i===0?1:i*11,to=Math.min(playerMax(),(i+1)*11);tabs.push('<button class="btn ghost small '+(i===roadmapPage?'roadmap-active':'')+'" data-level-action="roadmap-page" data-page="'+i+'" '+(i>unlocked?'disabled':'')+'>'+from+'–'+to+(i>unlocked?_auxInline("aux.levels.ui.4b3af8277a9b"," · Level {value1}",{value1:(from)}):'')+'</button>')}openLevelModal("aux.levels.ui.09867241265e","Player levels · {value1}–{value2}",{value1:(start),value2:(end)},_auxMarkup(("<p"+" data-i18n=\"aux.levels.ui.cd3ad306d393\""+">"+_auxEsc(_aux("aux.levels.ui.cd3ad306d393","Your level persists across runs. Rewards apply immediately; XP at a locked cap is banked, not lost."))+"</p>")+workingDefaultsNote()+("<p"+" data-i18n=\"aux.levels.ui.b09426842348\""+">"+_auxEsc(_aux("aux.levels.ui.b09426842348","Base action XP: 1 per actual $1 spent, +3 per shop Joker purchase, +3 per successful Tarot use, +5 per Small/Big Blind skip, and 1 per card played. Small/Big/Boss wins: 3/5/10 × Ante. Positive hand-level gains: 3 XP each. Level15, Exp Potion, active physical Exp Jokers and manual22 multipliers apply to action rewards. Compound interest has no payment ceiling; Knowledge keeps its separate native rules."))+"</p><p>")+escape(capRulesText(p))+("</p><nav class=\"roadmap-pages\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.cea868a23797","Buff pages")+"\">")+tabs.join('')+'</nav><div class="level-roadmap">'+rows.join('')+'</div><div class="sheet-actions">'+graphButton()+'</div>'+ranksHtml()))}
// Level 18 changes only this presentation. Reward eligibility, XP and page gates stay in the model.
function levelReward(level){return _auxNewReward(level)?rewards(level):_aux("aux.levels.noNewUnlock","No new unlock at this level. Earlier rewards stay active.")}
function summaryFractionHtml(p,v){
  return xpNumeratorHtml(p,v)+(v.maxLevel?'':' / '+(v.required===null?'?':_auxInline('uiC.numeric.value','{value}',{value:exactXpParameter(v.required)}))+' XP');
 }
 function summaryProgressSpeech(p,v){
  if(!displayAllowed('xpFraction'))return percentReadout(v.percentText);
  const value3=percentParameter(v.percentText);
  if(v.maxLevel)return _aux('uiC.levels.progressMaximum','MAX LEVEL · {value3}',{value3});
  const value1=xpNumberParameter(v.configurationMissing?p.xp:v.shownXp);
  if(v.configurationMissing)return _aux('uiC.levels.progressMissing','{value1} / ? XP · TBD',{value1});
  return _aux('uiC.levels.progressNumbers','{value1} / {value2} XP · {value3}',{value1,value2:xpNumberParameter(v.required),value3});
 }
 function paintSummaryReadout(p,v){
  const summary=$('#dialog-body .levels-summary');if(!summary||$('#overlay')?.hidden)return;
  const level=levelNumber(p),nodes=summary.querySelectorAll('[data-summary-level]');
  for(const node of nodes)if(node.textContent!==level)node.textContent=level;
  const fraction=summary.querySelector('[data-view-part="xpFraction"]'),percent=summary.querySelector('[data-summary-percent]'),track=summary.querySelector('.levels-progress');
  const show=displayAllowed('xpFraction'),fractionHtml=show?summaryFractionHtml(p,v):'',percentMarkup=percentHtml(v.percentText);
  fraction.hidden=!show;if(fraction.innerHTML!==fractionHtml)fraction.innerHTML=fractionHtml;
  if(percent.innerHTML!==percentMarkup)percent.innerHTML=percentMarkup;
  track.setAttribute('aria-valuenow',String(v.percent));track.setAttribute('aria-valuetext',summaryProgressSpeech(p,v));track.firstElementChild.style.width=v.percent+'%';
 }
 function levelsSummary(p){
  const v=P().progress(p,xpConfig()),level=escape(levelNumber(p)),show=displayAllowed('xpFraction');
 const note=remainingHtml(v)+' · '+(v.maxLevel?_auxInline('uiC.levels.noteMaximum','Maximum player level · {value1} XP saved',{value1:exactXpParameter(p.xp)}):v.configurationMissing?_auxInline('uiC.levels.notePending','Next XP cost awaiting confirmation · all {value1} XP saved',{value1:exactXpParameter(p.xp)}):_auxInline('uiC.levels.noteCurrent','Levels 1–{value1} · no level cap',{value1:numberParameter(playerMax())}));
 return '<div class="levels-summary-head"><div class="levels-emblem" data-summary-level aria-hidden="true">'+level+'</div><div><div class="levels-kicker">'+_auxInline('uiC.levels.yourLevel','Your player level')+'</div><h3>'+_auxInline('aux.levels.ui.1709305c9fa9','Level').replace('data-i18n-inline="true"','style="font:inherit;color:inherit" data-i18n-inline="true"')+' <b style="font:inherit" data-summary-level>'+level+'</b> <span>/ '+number(playerMax())+'</span></h3></div><span class="levels-saved">'+_auxInline('uiC.levels.saved','Saved across runs')+'</span></div><div class="levels-progress-caption"><strong data-view-part="xpFraction"'+(show?'':' hidden')+'>'+(show?summaryFractionHtml(p,v):'')+'</strong><span data-summary-percent>'+percentHtml(v.percentText)+'</span></div><div class="levels-progress" role="progressbar" aria-label="'+_auxAttribute('aria-label','"','aux.levels.ui.d29fee51b77b','Player level experience')+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+v.percent+'" aria-valuetext="'+escape(summaryProgressSpeech(p,v))+'"><span style="width:'+v.percent+'%"></span></div><p class="levels-progress-note">'+note+'</p>'+capGateHtml(v.capGate);
 }
function enhancedDetails(page){
 const p=progress(),last=Math.floor((playerMax()-1)/11),unlocked=Math.min(last,Math.floor(p.level/11));
 roadmapPage=Number.isInteger(page)&&page>=0&&page<=unlocked?page:unlocked;
 const start=roadmapPage===0?1:roadmapPage*11,end=Math.min(playerMax(),(roadmapPage+1)*11),rows=[],tabs=[];
 for(let i=start;i<=end;i++){
  const cost=i===p.level?P().progress(p,xpConfig()).required:P().costForProfile(p,i,xpConfig()),state=i<p.level?'complete':i===p.level?'current':'future',labelKey=state==='complete'?'aux.levels.ui.f4d5add8d779':state==='current'?'aux.levels.ui.f67de536c33b':'common.locked',label=_aux(labelKey,state==='complete'?'✓ Completed':state==='current'?'● Current':'Locked');
  rows.push('<article class="level-roadmap-row levels-card is-'+state+(i<=p.level?' earned':'')+'" data-level="'+i+'"'+(i===p.level?' aria-current="step"':'')+("><div class=\"levels-card-head\"><b>"+_auxInline("aux.levels.ui.1709305c9fa9","Level")+" ")+number(i)+'</b><span class="levels-state" data-i18n="'+labelKey+'">'+label+'</span></div><p class="levels-card-reward">'+levelRewardHtml(i)+'</p><small class="levels-card-cost">'+(i===playerMax()?_auxInline("aux.levels.ui.2f99273b1bce","MAX PLAYER LEVEL"):cost===null?_auxInline("aux.levels.ui.e429cdfa575a","XP to next awaiting confirmation"):_auxInline("aux.levels.ui.a3e234d42600","{value1} XP to next",{value1:(exactXpParameter(cost))}))+'</small></article>');
 }
 for(let i=0;i<=Math.min(last,unlocked+1);i++){
  const from=i===0?1:i*11,to=Math.min(playerMax(),(i+1)*11);
  tabs.push('<button class="btn ghost small '+(i===roadmapPage?'roadmap-active':'')+'" data-level-action="roadmap-page" data-page="'+i+'"'+(i===roadmapPage?' aria-current="page"':'')+' '+(i>unlocked?'disabled':'')+'>'+from+'–'+to+(i>unlocked?_auxInline("aux.levels.ui.4b3af8277a9b"," · Level {value1}",{value1:(from)}):'')+'</button>');
 }
 let next=p.level+1;while(next<=playerMax()&&!_auxNewReward(next))next++;
 const nextReward=next<=playerMax()?("<div class=\"levels-kicker\">"+_auxInline("aux.levels.ui.5e36afe333a9","Next reward · Level")+" ")+number(next)+'</div><p>'+rewardHtml(next)+'</p>':("<div class=\"levels-kicker\""+" data-i18n=\"aux.levels.ui.03c488a3ac4d\""+">"+_auxEsc(_aux("aux.levels.ui.03c488a3ac4d","Next reward"))+"</div><p>")+(p.level===playerMax()?_auxInline("aux.levels.ui.49ceac5284b5","Maximum player level reached."):_auxInline("aux.levels.ui.7a381229ab23","No further rewards specified yet."))+'</p>';
 openLevelModal("aux.levels.ui.09867241265e","Player levels · {value1}–{value2}",{value1:(start),value2:(end)},_auxMarkup('<div class="levels-detail--enhanced" data-level="'+p.level+("\"><section class=\"levels-summary\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.72616f6a4681","Your player level progress")+"\">")+levelsSummary(p)+("</section><div class=\"levels-reward-grid\"><section class=\"levels-reward levels-reward-current\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.5ecca2607c66","Current reward")+"\"><div class=\"levels-kicker\">"+_auxInline("aux.levels.ui.b61f18e76711","✓ Current reward · Level")+" ")+number(p.level)+'</div><p>'+levelRewardHtml(p.level)+("</p></section><section class=\"levels-reward levels-reward-next\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.03c488a3ac4d","Next reward")+"\">")+nextReward+("</section></div><div class=\"levels-section-head\"><h3"+" data-i18n=\"aux.levels.ui.934271c57376\""+">"+_auxEsc(_aux("aux.levels.ui.934271c57376","Reward roadmap"))+"</h3><span>"+_auxInline("aux.levels.ui.b14821319ef8","Levels")+" ")+start+'–'+end+("</span></div><nav class=\"roadmap-pages\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.cea868a23797","Buff pages")+"\">")+tabs.join('')+("</nav><div class=\"level-roadmap\" aria-label=\""+_auxAttribute("aria-label","\"","settings.levelRewards","Player level rewards")+"\">")+rows.join('')+("</div><details class=\"levels-rules\"><summary tabindex=\"0\""+" data-i18n=\"aux.levels.ui.ff309c9c9d62\""+">"+_auxEsc(_aux("aux.levels.ui.ff309c9c9d62","XP, level caps & balancing details"))+"</summary><p"+" data-i18n=\"aux.levels.ui.cd3ad306d393\""+">"+_auxEsc(_aux("aux.levels.ui.cd3ad306d393","Your level persists across runs. Rewards apply immediately; XP at a locked cap is banked, not lost."))+"</p><p"+" data-i18n=\"aux.levels.ui.b09426842348\""+">"+_auxEsc(_aux("aux.levels.ui.b09426842348","Base action XP: 1 per actual $1 spent, +3 per shop Joker purchase, +3 per successful Tarot use, +5 per Small/Big Blind skip, and 1 per card played. Small/Big/Boss wins: 3/5/10 × Ante. Positive hand-level gains: 3 XP each. Level15, Exp Potion, active physical Exp Jokers and manual22 multipliers apply to action rewards. Compound interest has no payment ceiling; Knowledge keeps its separate native rules."))+"</p><p>")+escape(capRulesText(p))+'</p>'+workingDefaultsNote()+'</details><div class="sheet-actions">'+graphButton()+'</div></div>'));
}
function refreshDetails(p,buff){
 if(!$('#dialog-body .level-roadmap,.levels-detail--enhanced')||$('#overlay')?.hidden)return;
 if(detailCostSignature!==xpCostSignature()){
  const sheet=$('.sheet'),top=sheet.scrollTop,focused=document.activeElement,page=focused?.dataset.levelAction==='roadmap-page'?focused.dataset.page:null;
  details(roadmapPage);sheet.scrollTop=top;
  if(page!==null)$('#dialog-body [data-level-action="roadmap-page"][data-page="'+page+'"]')?.focus({preventScroll:true});
 }
}
function faucetPercent(f){return f.maxLevel?100:f.requiredClaims===null?0:Math.min(100,Math.max(0,(f.shownClaims??f.totalClaims)/f.requiredClaims*100))}
function faucetFraction(f){return f.maxLevel?'MAX':_aux('aux.levels.ui.5d9c869b96e6','{value1} / {value2} claims',{value1:number(f.shownClaims??f.totalClaims),value2:f.requiredClaims===null?'?':number(f.requiredClaims)})}
function faucetRemaining(f){const n=f.remainingClaims;return n===null?'':n===1?_aux('aux.levels.ui.c7f5ba548929','{value1} claim to the next level!',{value1:number(n)}):_aux('aux.levels.ui.1c3b822dd71c','{value1} claims to the next level!',{value1:number(n)})}
function faucetPercentText(f){if(!f.maxLevel&&f.requiredClaims===null)return _aux('aux.levels.ui.tbd','TBD');const value=f.level>=6?faucetPercent(f).toFixed(2):String(Math.round(faucetPercent(f)*100)/100);return globalThis.BOI18nAuthored?.numberText?.(value+'%',{percent:true})??value+'%'}
let faucetClaimFx=null,faucetClaimFxRaf=null,faucetClaimFxLayer=null,faucetClaimOrigin=null;
const FAUCET_CLAIM_FX_MS=950;
function faucetClaimAnimationsOff(){if(faucetMotionOff())return true;try{if(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches)return true;}catch(_){}return !!(document.body&&document.body.classList.contains('ko-effects-off'));}
function faucetClaimEase(t){return 1-Math.pow(1-Math.max(0,Math.min(1,t)),3);}
function faucetClaimNow(){return root.performance&&typeof root.performance.now==='function'?root.performance.now():Date.now();}
function faucetClaimOriginFrom(f,el){let rect=null;const target=el||$('#faucet-begin')||document.querySelector('[data-level-action="emerald-claim"]')||document.querySelector('[data-level-action="fsk-confirm"]');if(target&&typeof target.getBoundingClientRect==='function'){const r=target.getBoundingClientRect();if(r.width>0&&r.height>0)rect={left:r.left,top:r.top,width:r.width,height:r.height};}return {old:f,rect};}
function faucetClaimFxValue(){if(!faucetClaimFx)return null;const t=Math.max(0,Math.min(1,(faucetClaimNow()-faucetClaimFx.start)/faucetClaimFx.dur));return faucetClaimFx.from+(faucetClaimFx.to-faucetClaimFx.from)*faucetClaimEase(t);}
function clearFaucetClaimFx(){if(faucetClaimFxRaf!==null){const cancel=root.cancelAnimationFrame||root.clearTimeout;try{cancel(faucetClaimFxRaf);}catch(_){}faucetClaimFxRaf=null;}if(faucetClaimFxLayer){try{faucetClaimFxLayer.remove();}catch(_){}faucetClaimFxLayer=null;}const box=$('#faucet-mini');if(box){box.classList.remove('faucet-claim-animating');delete box.dataset.faucetClaimFx;}faucetClaimFx=null;}
function faucetClaimTarget(){const track=$('#faucet-mini-progress')||$('#faucet-mini');if(!track||typeof track.getBoundingClientRect!=='function')return null;const r=track.getBoundingClientRect();if(!(r.width>0&&r.height>0))return null;return {x:r.left+r.width/2,y:r.top+r.height/2,top:r.top,left:r.left,width:r.width,height:r.height};}
function faucetClaimPaintFill(f){const fill=$('#faucet-mini-fill');if(!fill)return;const pct=faucetClaimFx?faucetClaimFxValue():faucetPercent(f);fill.style.width=pct+'%';const progress=$('#faucet-mini-progress');if(progress)progress.setAttribute('aria-valuenow',String(Math.round(pct*100)/100));}
function queueFaucetClaimFx(result,oldOverride){const newF=(result&&result.faucet)||info();const oldF=oldOverride||(faucetClaimOrigin&&faucetClaimOrigin.old);const oldPct=oldF?faucetPercent(oldF):faucetPercent(newF);const newPct=faucetPercent(newF);const rewardCoins=Number(result?.rewardCoins??(result?.rewardHalf??result?.coinsAwardedHalf??0)/2);const shownCoins=Number.isFinite(rewardCoins)&&rewardCoins>0?rewardCoins:Number(newF.rewardCoins)||0;const claimGain=Math.max(1,(Number(newF.shownClaims??newF.totalClaims)||0)-(Number(oldF?.shownClaims??oldF?.totalClaims)||0));const source=faucetClaimOrigin&&faucetClaimOrigin.rect;const displayAmount=shownCoins>0?shownCoins:claimGain;clearFaucetClaimFx();faucetClaimOrigin=null;
 if(faucetClaimAnimationsOff()){faucetClaimPaintFill(newF);return;}
 const box=$('#faucet-mini'),fill=$('#faucet-mini-fill');if(!box||!fill||typeof root.requestAnimationFrame!=='function'){faucetClaimPaintFill(newF);return;}
 faucetClaimFx={from:oldPct,to:newPct,start:faucetClaimNow(),dur:FAUCET_CLAIM_FX_MS,coins:shownCoins,claimGain};box.classList.add('faucet-claim-animating');box.dataset.faucetClaimFx='running';fill.style.width=oldPct+'%';
 const layer=document.createElement('div');layer.className='faucet-claim-fx';layer.dataset.faucetClaimFx='layer';layer.setAttribute('aria-hidden','true');
 const fly=document.createElement('div');fly.className='faucet-claim-fly';fly.dataset.faucetClaimFly='1';fly.textContent='+'+faucetCoinNumber(displayAmount);fly.dataset.amount=String(displayAmount);fly.dataset.claims=String(claimGain);
 const plus=document.createElement('div');plus.className='faucet-claim-plus';plus.dataset.faucetClaimPlus='1';plus.textContent='+'+faucetCoinNumber(displayAmount);plus.dataset.amount=String(displayAmount);
 layer.appendChild(fly);layer.appendChild(plus);document.body.appendChild(layer);faucetClaimFxLayer=layer;
 const step=()=>{if(!faucetClaimFx)return;const t=Math.max(0,Math.min(1,(faucetClaimNow()-faucetClaimFx.start)/faucetClaimFx.dur));const ease=faucetClaimEase(t);const pct=faucetClaimFx.from+(faucetClaimFx.to-faucetClaimFx.from)*ease;fill.style.width=pct+'%';const progress=$('#faucet-mini-progress');if(progress)progress.setAttribute('aria-valuenow',String(Math.round(pct*100)/100));const target=faucetClaimTarget();const sx=source?source.left+source.width/2:root.innerWidth/2;const sy=source?source.top+source.height/2:root.innerHeight*0.68;const tx=target?target.x:root.innerWidth/2;const ty=target?target.y:64;const fx=sx+(tx-sx)*ease;const fy=sy+(ty-sy)*ease-Math.sin(Math.PI*t)*Math.min(90,Math.max(30,Math.abs(ty-sy)*0.18));fly.style.transform='translate3d('+fx.toFixed(2)+'px,'+fy.toFixed(2)+'px,0) translate(-50%,-50%) scale('+(0.85+0.25*ease).toFixed(3)+')';fly.style.opacity=String(t<0.72?1:Math.max(0,1-(t-0.72)/0.28));
  const appear=Math.max(0,Math.min(1,(t-0.32)/0.18));const fade=1-Math.max(0,Math.min(1,(t-0.62)/0.38));const rise=26*Math.max(0,(t-0.32)/0.68);plus.style.transform='translate3d('+tx.toFixed(2)+'px,'+(ty-rise).toFixed(2)+'px,0) translate(-50%,-50%) scale('+(0.85+0.2*appear).toFixed(3)+')';plus.style.opacity=String(Math.min(appear,fade));
  if(t>=1){clearFaucetClaimFx();faucetClaimPaintFill(newF);return;}faucetClaimFxRaf=root.requestAnimationFrame(step);};
 faucetClaimFxRaf=root.requestAnimationFrame(step);
}
function faucetMotionOff(){return (api.motionEnabled?api.motionEnabled()===false:false)||!!(document.body&&document.body.matches('.reduced-motion,.motion-off'))}
function faucetStyleClasses(f){return [2,3,4,5,6,7].filter(level=>f.level>=level).map(level=>'faucet-style-'+level).join(' ')}
function syncFaucetStyle(box,f){box.dataset.faucetLevel=String(f.level);for(let level=2;level<=7;level++)box.classList.toggle('faucet-style-'+level,f.level>=level);box.classList.toggle('faucet-motion-off',faucetMotionOff())}
function paintFaucetNext(f,unlocked){
 const hint=$('#faucet-next-reward');if(!hint)return;hint.hidden=!unlocked;hint.disabled=!unlocked||f.maxLevel;hint.dataset.level='';
 if(!unlocked){hint.textContent='';hint.title='';hint.removeAttribute('aria-label');return}
 if(f.maxLevel){_auxSetText(hint,"aux.levels.ui.a4ba0d59edbc","Maximum Faucet Level");_auxSetAttribute(hint,"title","aux.levels.ui.4a5664f3b1cc","Maximum Faucet Level {value1} — no next level.",{value1:(f.level)})}
 else{const nextLevel=f.level+1,next={level:nextLevel,baseRewardCoins:(nextLevel+1)/2,baseCooldownMs:(600-10*(nextLevel-1))*1000};hint.dataset.level=String(next.level);_auxSetText(hint,"aux.levels.ui.c41a6b3244cb","Next {value1}: {value2} CPC (Coins Per Claim), {value3} CD",{value1:(next.level),value2:(faucetCoinNumber(next.baseRewardCoins)),value3:(time(next.baseCooldownMs))});_auxSetAttribute(hint,"title","aux.levels.ui.596b3b974e1e","Next Faucet Level {value1}: {value2} Coins Per Claim (CPC), {value3} Cooldown (CD); base values before daily rates and potion effects. Click to preview.",{value1:(next.level),value2:(faucetCoinNumber(next.baseRewardCoins)),value3:(time(next.baseCooldownMs))})}
 hint.setAttribute('aria-label',hint.title);
}
function paintFaucetMini(f,unlocked){const box=$('#faucet-mini');if(!box)return;box.hidden=!unlocked;syncFaucetStyle(box,f);document.querySelectorAll('.faucet-progress-box').forEach(el=>syncFaucetStyle(el,f));paintFaucetNext(f,unlocked);_auxSetText($('#faucet-mini-level'),"aux.levels.ui.6c3a95a5acba","Faucet Lv{value1}",{value1:(number(f.level))});$('#faucet-mini-fraction').textContent=faucetFraction(f);const remaining=$('#faucet-mini-remaining');remaining.textContent=faucetRemaining(f);remaining.hidden=f.remainingClaims===null;$('#faucet-mini-percent').textContent=faucetPercentText(f);faucetClaimPaintFill(f);$('#faucet-mini-fill').style.filter='hue-rotate('+f.level*3+'deg) saturate('+(1+f.level/faucetMax())+')'}
function faucetBar(f,assistance=true){return _auxMarkup('<div class="faucet-progress-box '+faucetStyleClasses(f)+(faucetMotionOff()?' faucet-motion-off':'')+'" data-faucet-level="'+f.level+("\"><div class=\"faucet-mini-caption\"><button type=\"button\" class=\"faucet-level-link\" data-level-action=\"faucet-levels\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.de65f8079d91","Preview faucet levels")+"\">"+_auxInline("aux.levels.ui.236deb54413b","Faucet Level")+" ")+number(f.level)+' / '+number(faucetMax())+'</button><span class="faucet-claims-group"><span class="faucet-fraction">'+faucetFraction(f)+'</span><span class="faucet-remaining"'+(f.remainingClaims===null?' hidden':'')+'>'+faucetRemaining(f)+'</span></span><span>'+faucetPercentText(f)+'</span></div>'+(assistance?emeraldAssistButton(f):'')+'<div class="faucet-claim-track" role="progressbar" aria-label="Faucet claims" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+faucetPercent(f)+'"><span style="width:'+faucetPercent(f)+("%\"></span></div><small"+" data-i18n=\"aux.levels.ui.b756ab87b713\""+">"+_auxEsc(_aux("aux.levels.ui.b756ab87b713","Cumulative successful lifetime claims, not player XP."))+"</small></div>"))}
// Read-only projections use the payout model on a copy, never a claim or a save mutation.
function showFaucetLevels(selected){if(!faucetShown())return false;
 if(!api||!P())return;if(!P().buffs(progress().level).faucet){api.notify?.(_aux("aux.levels.ui.e076b76f44b0","Faucet levels unlock at Player Level 25."));return}
 const p=progress(),now=Date.now(),config=api.faucetConfig?.()||{},f=P().faucetInfo(p,now,config),max=faucetMax();
 const level=selected===undefined?f.level:selected;if(!Number.isSafeInteger(level)||level<1||level>max)return;
 const view=n=>P().faucetInfo({...p,faucet:{...p.faucet,level:n,claims:n===f.level?p.faucet.claims:0}},now,config),chosen=view(level),next=level<max?view(level+1):null;
 const terms=v=>v.maxLevel?_aux("aux.levels.ui.d0a325fac549","Maximum faucet level — no next level or claims requirement."):_aux("aux.levels.ui.5fa9f8c8ad8c","Total successful lifetime claims to reach Faucet Level {value1}: {value2}",{value1:(number(v.level+1)),value2:(v.requiredClaims===null?'awaiting confirmation.':number(v.requiredClaims)+'.')});
 const appearance={2:_aux("aux.levels.ui.c42c5b42a153","Green border around the faucet level; its underline is removed."),3:_aux("aux.levels.ui.b8504ffad742","Bold claims counter."),4:_aux("aux.levels.ui.8ebeb795cd3c","Livelier colours inside the claim bar."),5:_aux("aux.levels.ui.2e02a2bd9d8a","Thin green border around the claim bar."),6:_aux("aux.levels.ui.f099d9a55962","Bold claim percentage shown to 2 decimal places."),7:_aux("aux.levels.ui.b700a48ae3cf","Animated claim bar with a white inner glow and a soft green aura.")};
 const reward=v=>'<p><strong>'+faucetCoinNumber(v.baseRewardCoins)+(" base coins per claim</strong><br>"+_auxInline("aux.levels.ui.098e3b888ae9","Base cooldown:")+" <strong>")+time(v.baseCooldownMs)+'</strong></p><small>'+escape(terms(v))+'</small><small class="faucet-style-unlock">'+escape(appearance[v.level]?_aux("aux.levels.ui.6777107d84ec","Appearance unlock: {value1} Earlier faucet appearance upgrades stay active.",{value1:(appearance[v.level])}):v.level>7?_aux("aux.levels.ui.cdb4d467630f","All Faucet Level 2–7 appearance upgrades stay active."):_aux("aux.levels.ui.54d6f0a1e2ed","Classic Faucet appearance."))+'</small>';
 const options=Array.from({length:max},(_,i)=>{const n=i+1;return '<option value="'+n+'"'+(n===level?' selected':'')+'>Faucet Level '+number(n)+(n===f.level?_auxEsc(_aux("aux.levels.ui.4daf92a6352c"," — Current")):n<f.level?_auxEsc(_aux("aux.levels.ui.43a2324f71a3"," — Completed")):_auxEsc(_aux("aux.levels.ui.c0b5a78edc9c"," — Preview")))+'</option>'}).join('');
 attempt=null;
 api.openModal(_aux("aux.levels.ui.d2bfccadc94e","Faucet Levels"),_auxMarkup('<div id="faucet-level-preview" class="levels-detail--enhanced" data-preview-level="'+level+'" data-current-level="'+f.level+("\"><p class=\"levels-kicker\""+" data-i18n=\"aux.levels.ui.c391355eff8d\""+">"+_auxEsc(_aux("aux.levels.ui.c391355eff8d","Your current faucet progress"))+"</p>")+faucetBar(f,false)+("<p"+" data-i18n=\"aux.levels.ui.28fe3bd5c66b\""+">"+_auxEsc(_aux("aux.levels.ui.28fe3bd5c66b","Preview only — viewing levels does not claim coins, spend anything or unlock rewards. Faucet levels use cumulative successful lifetime claims, not player XP."))+"</p><label class=\"faucet-preview-selector\" for=\"faucet-preview-select\">"+_auxInline("aux.levels.ui.2adf2987ddbc","Preview Faucet Level")+"<select id=\"faucet-preview-select\">")+options+'</select></label><div class="faucet-preview-controls"><button type="button" class="btn" id="faucet-preview-prev" data-level-action="faucet-preview" data-level="'+(level>1?level-1:'')+'"'+(level===1?' disabled':'')+'>← Previous</button><button type="button" class="btn" id="faucet-preview-next" data-level-action="faucet-preview" data-level="'+(level<max?level+1:'')+'"'+(level===max?' disabled':'')+'>Next →</button></div><div class="levels-reward-grid"><section class="levels-reward levels-reward-current" id="faucet-preview-reward" data-level="'+level+'"><span class="levels-kicker">'+(level===f.level?_auxInline("aux.levels.ui.e0d1b68224bf","Current"):level<f.level?_auxInline("aux.levels.ui.22a970d2e5b1","Completed"):_auxInline("aux.levels.ui.f946bbae4a43","Locked reward preview"))+("</span><h3>"+_auxInline("aux.levels.ui.236deb54413b","Faucet Level")+" ")+number(level)+'</h3>'+reward(chosen)+'</section><section class="levels-reward levels-reward-next"><span class="levels-kicker">'+(next?_auxInline("aux.levels.ui.03c488a3ac4d","Next reward"):_auxInline("aux.levels.ui.777774aaf270","Maximum level"))+'</span>'+(next?("<h3>"+_auxInline("aux.levels.ui.236deb54413b","Faucet Level")+" ")+number(next.level)+'</h3>'+reward(next)+'<button type="button" class="btn" data-level-action="faucet-preview" data-level="'+next.level+'">Preview Level '+number(next.level)+' →</button>':("<h3>"+_auxInline("aux.levels.ui.1709305c9fa9","Level")+" ")+number(max)+(" is the cap</h3><p"+" data-i18n=\"aux.levels.ui.1ad70e663a67\""+">"+_auxEsc(_aux("aux.levels.ui.1ad70e663a67","No next faucet level."))+"</p>"))+("</section></div><p class=\"muted\""+" data-i18n=\"aux.levels.ui.b65ec749c8fe\""+">"+_auxEsc(_aux("aux.levels.ui.b65ec749c8fe","Base rewards are before daily task and claim-tier rates. Potions may shorten the cooldown. Your existing claim countdown is unchanged."))+"</p><div class=\"sheet-actions\"><button type=\"button\" class=\"btn\" data-level-action=\"faucet\""+" data-i18n=\"aux.levels.ui.5e4f3834bb03\""+">"+_auxEsc(_aux("aux.levels.ui.5e4f3834bb03","Back to Faucet"))+"</button></div></div>")));
}
function faucetCoinNumber(n){if(!Number.isFinite(n))return '0';const canonical=Number(n).toLocaleString('en-US',{maximumFractionDigits:2,useGrouping:false});return globalThis.BOI18nAuthored?.numberText?.(canonical,{group:true})??canonical}
function faucetActivity(f){const done=!!f.taskComplete,runs=Math.min(f.taskRequired||1,Math.max(0,f.dailyRuns||0)),rate=Number.isFinite(f.effectiveRatePercent)?f.effectiveRatePercent:100,tier=f.claimTierPercent||100,labels=['0–79','80–99','100–119','120–149','150+'],tiers=[100,80,60,40,20],next=tiers[tiers.indexOf(tier)+1],remaining=Number.isFinite(f.remainingAtTier)?f.remainingAtTier:null;return _auxMarkup('<section class="faucet-activity" data-reset-at="'+(f.resetAt||0)+("\" aria-label=\"Daily faucet activity\"><h3"+" data-i18n=\"aux.levels.ui.98fb381df63b\""+">"+_auxEsc(_aux("aux.levels.ui.98fb381df63b","Faucet rate"))+"</h3><strong class=\"faucet-activity-rate\">")+faucetCoinNumber(rate)+'%</strong><div class="faucet-activity-task"><strong>'+(done?_auxInline("aux.levels.ui.4b17470e9b73","✓ Daily task done · full task rate unlocked"):_auxInline("aux.levels.ui.86b49b83c37f","Daily task · reach Ante 4 in 1 qualifying run"))+'</strong><progress aria-label="Today’s Ante 4 runs" value="'+runs+'" max="'+(f.taskRequired||1)+'"></progress><small>'+runs+' / '+(f.taskRequired||1)+_auxInline("aux.levels.ui.8fd073688a97"," qualifying run today. ")+(done?_auxInline("aux.levels.ui.b30c5c5a3325","Daily claim tiers still apply."):_auxInline("aux.levels.ui.b24fb235c8f6","Current task rate: {value1}%. Complete 1 qualifying run for 100%.",{value1:(faucetCoinNumber(f.taskRatePercent??100))}))+("</small></div><p>"+_auxInline("aux.levels.ui.0a0e3e74b3cc","Today:")+" <strong>")+faucetCoinNumber(f.claimsToday||0)+' claims</strong>. '+(remaining!==null&&next?_auxInline("aux.levels.ui.e71a3a73c911","Next {value1} claims at the {value2}% daily tier, then {value3}%.",{value1:(remaining),value2:(tier),value3:(next)}):_auxInline("aux.levels.ui.7135e50f7959","Lowest daily claim tier until midnight."))+("</p><div class=\"faucet-rate-tiers\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.3650da98f969","Daily claim reward tiers")+"\">")+tiers.map((r,i)=>'<div class="faucet-rate-tier '+(r===tier?'is-active':'')+'" data-tier="'+r+'"><strong>'+r+'%</strong><small>'+labels[i]+' claims</small></div>').join('')+'</div><small>Final rate = task rate × daily claim tier. Every successful claim also gives +<span class="faucet-claim-xp">'+xpNumber(f.awardedXp??f.awardXp??10)+(" XP</span>. Only fictional in-game coins—no cash value.</small><div class=\"faucet-activity-stats\"><div class=\"faucet-activity-stat\"><span"+" data-i18n=\"aux.levels.ui.17f157fa29db\""+">"+_auxEsc(_aux("aux.levels.ui.17f157fa29db","Earned today · coins"))+"</span><strong>")+faucetCoinNumber(f.earnedTodayCoins||0)+("</strong></div><div class=\"faucet-activity-stat\"><span"+" data-i18n=\"aux.levels.ui.57da3528bfd5\""+">"+_auxEsc(_aux("aux.levels.ui.57da3528bfd5","Total claims"))+"</span><strong>")+faucetCoinNumber(f.totalClaims||0)+("</strong></div></div><p class=\"faucet-activity-reset\""+" data-i18n=\"aux.levels.ui.54b0e02633c7\""+">"+_auxEsc(_aux("aux.levels.ui.54b0e02633c7","Daily reset: midnight · Atlantic/Canary. Fractional coins are saved, never discarded."))+"</p></section>"))}
function faucetDescription(f,primary=false){return faucetClaimSummary(f,primary)+'<details class="faucet-claim-details"><summary>Claim rules and progress</summary>'+_auxMarkup(faucetActivity(f)+faucetBar(f)+("<p>"+_auxInline("aux.levels.ui.61c5a2eae9e3","Coin balance:")+" ")+faucetCoinNumber(f.coins)+'. '+(f.maxLevel?_auxInline("aux.levels.ui.6fb8cfadc694","Maximum faucet level {value1}. No further tier.",{value1:(number(faucetMax()))}):f.requiredClaims===null?_auxInline("aux.levels.ui.b57b318f00cd","This claim threshold is awaiting confirmation; all claims are saved."):_auxInline("aux.levels.ui.039249035a7e","Successful lifetime claims count cumulatively toward your faucet level; they never reset on a level-up."))+("</p><button class=\"btn ghost small\" data-level-action=\"faucet-graph\""+" data-i18n=\"aux.levels.ui.38c6ef4e75f7\""+">"+_auxEsc(_aux("aux.levels.ui.38c6ef4e75f7","Faucet graph & data"))+"</button><p class=\"build-note\""+" data-i18n=\"aux.levels.ui.67a36b44d237\""+">"+_auxEsc(_aux("aux.levels.ui.67a36b44d237","Coins have no cash value. This local challenge is not secure anti-bot verification."))+"</p>"))+'</details>'}
function surveyPanel(){return root.BOApp?.surveys?.render?.()||''}
function faucetSpeedInfo(){
 const fallback={label:'Global Game Speed',display:'1',valueText:'Global Game Speed ×1',breakdown:'',aria:'Global Game Speed ×1',titleAttr:'Global Game Speed ×1'};
 try{const gs=root.BOGameSpeedPresentation&&typeof root.BOGameSpeedPresentation.globalSpeed==='function'?root.BOGameSpeedPresentation.globalSpeed():null;if(gs&&typeof gs.display==='string'&&typeof gs.label==='string')return gs;}catch(_){}
 return fallback;
}
function faucetSpeedHTML(){
 const gs=faucetSpeedInfo();
 return '<div class="faucet-speed" data-faucet-speed data-speed="'+_auxEsc(gs.display)+'" role="status" aria-live="off" aria-atomic="true" aria-label="'+_auxEsc(gs.aria)+'" title="'+_auxEsc(gs.titleAttr||gs.aria)+'"><span class="faucet-speed-label">'+_auxEsc(gs.label)+'</span><strong class="faucet-speed-value" data-faucet-speed-value>×'+_auxEsc(gs.display)+'</strong></div>';
}
function paintFaucetSpeed(){
 const el=document.querySelector('[data-faucet-speed]');if(!el)return;
 const gs=faucetSpeedInfo();
 const label=el.querySelector('.faucet-speed-label'),value=el.querySelector('[data-faucet-speed-value]');
 if(label&&label.textContent!==gs.label)label.textContent=gs.label;
 const valueText='×'+gs.display;if(value&&value.textContent!==valueText)value.textContent=valueText;
 if(el.dataset.speed!==gs.display)el.dataset.speed=gs.display;
 const aria=gs.aria||gs.valueText||('Global Game Speed ×'+gs.display);
 if(el.getAttribute('aria-label')!==aria)el.setAttribute('aria-label',aria);
 const tip=gs.titleAttr||aria;if(el.title!==tip)el.title=tip;
}
function faucetHTML(){
 if(!P().buffs(progress().level).faucet)return (_auxMarkup("<section class=\"panel faucet-page\"><h2"+" data-i18n=\"aux.levels.ui.fee3df235f87\""+">"+_auxEsc(_aux("aux.levels.ui.fee3df235f87","Coin Faucet"))+"</h2><p"+" data-i18n=\"aux.levels.ui.ced0fe0e51a2\""+">"+_auxEsc(_aux("aux.levels.ui.ced0fe0e51a2","Unlocks at actual player Level 25."))+"</p></section>"));
 const f=info();return _auxMarkup(("<section class=\"panel faucet-page"+(progress().level>=40?' levels-rich-faucet':'')+"\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.fee3df235f87","Coin Faucet")+"\">"+faucetSpeedHTML()+"<div class=\"eyebrow\""+" data-i18n=\"aux.levels.ui.8b4509b0904e\""+">"+_auxEsc(_aux("aux.levels.ui.8b4509b0904e","FREE IN-GAME COINS"))+"</div><h2"+" data-i18n=\"aux.levels.ui.409db68707c2\""+">"+_auxEsc(_aux("aux.levels.ui.409db68707c2","The Coin Faucet"))+"</h2>")+faucetDescription(f,true)+('<div class="sheet-actions"><button class="btn ghost" data-level-action="coin-unlocks"'+" data-i18n=\"aux.levels.ui.b5aa92c60c10\""+">"+_auxEsc(_aux("aux.levels.ui.b5aa92c60c10","Joker unlocks"))+"</button></div></section>"));
}
function showFaucet(){if(!faucetShown()||api?.faucetSkillBusy?.())return false;stopFaucetAttempt();if(api.openFaucet){api.openFaucet();return}api.openModal(_aux("aux.levels.ui.07722d2e5844","Free coin faucet"),_auxMarkup(faucetHTML()))}

let faucetAdmissionPending=false,faucetAdmissionSequence=0,fskAuthorityTicket=null;const faucetAttemptTickets=new WeakMap();
function faucetAuthorityAvailable(){return api?.authorityAvailable?.()===true&&typeof api.reserveFaucetClaim==='function'&&typeof api.checkFaucetTicket==='function'&&typeof api.settleLegacyFaucet==='function';}
function stopFaucetAttempt(){const current=attempt;attempt=null;faucetAdmissionSequence++;if(current){const ticket=faucetAttemptTickets.get(current);if(ticket)void api.cancelFaucetClaim(ticket).catch(error=>{if(error.attempted||error.reloadRequired)api.notify?.('Save outcome uncertain. Reload safely; do not retry.');});}}
function makeClaimAttempt(ticket){api.checkFaucetTicket(ticket,fskSolving?'native-faucet':'legacy-faucet');const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',code=Array.from({length:progress().level>=40?5:6},()=>alphabet[randomInt(alphabet.length)]).join('');attempt={id:++serial,code,kind:'image',a:0,b:0,stage:'captcha'};const current=attempt;faucetAttemptTickets.set(current,ticket);renderCaptcha();return current;}
/* Authority failures are internal bookkeeping. The player gets one honest line,
   never the raw 'Faucet/chat authority: …' string. */
function faucetClaimFailureText(error){
 const text=String(error?.message||error||'');
 if(/Faucet\/chat authority|authority pair|Optional authority|partial authority|unclassified whole native state|stale nonce|stale authority revision|no active authority|no-commit/i.test(text))return 'This claim could not start. Reload once, then try again.';
 return text||'This claim could not start. Reload once, then try again.';
}
function beginClaim(){if(api?.authorityAvailable?.()!==true||typeof api.reserveFaucetClaim!=='function'||typeof api.checkFaucetTicket!=='function'||typeof api.settleLegacyFaucet!=='function'){api.notify?.('This claim could not start. Reload once, then try again.');return;}if(api?.faucetSkillBusy?.()&&!fskSolving)return;const f=info();if(!f.unlocked){showFaucet();return}if(!claimable(f)){showFaucet();api.notify?.('This claim could not start. Reload once, then try again.');return}if(!canMutateProgress())return;faucetClaimOrigin=faucetClaimOriginFrom(f,$('#faucet-begin')||document.querySelector('[data-level-action="emerald-claim"]')||document.querySelector('[data-level-action="fsk-confirm"]'));if(fskSolving){if(!fskAuthorityTicket)return;return makeClaimAttempt(fskAuthorityTicket);}if(faucetAdmissionPending)return;const sequence=++faucetAdmissionSequence,body=$('#dialog-body'),anchor=body?.firstElementChild;faucetAdmissionPending=true;return api.reserveFaucetClaim('legacy-faucet').then(async ticket=>{if(sequence!==faucetAdmissionSequence||document.hidden||body&&body.firstElementChild!==anchor||!canMutateProgress()){await api.cancelFaucetClaim(ticket);return;}return makeClaimAttempt(ticket);}).catch(error=>{api.notify?.(faucetClaimFailureText(error));}).finally(()=>{faucetAdmissionPending=false;});}
let _faucetDisplay=null;
function _rememberFaucetDisplay(current,entries){_faucetDisplay={attempt:current,entries:entries.filter(entry=>entry[0]).map(([node,canonical])=>({node,canonical,last:_auxSource(canonical)}))};}
// Leaf-only re-projection. The strict native guards independently derive current-locale text from canonical sources.
root.BOI18n?.onChange?.(()=>{const view=_faucetDisplay;if(!view||view.attempt!==attempt){_faucetDisplay=null;return;}for(const entry of view.entries){const node=entry.node,current=_auxSource(entry.canonical);if(!node.isConnected||node.children.length||node.textContent!==entry.last&&node.textContent!==current)continue;node.textContent=current;entry.last=current;}});
function renderCaptcha(){if(!attempt)return;const f=info(),math=attempt.kind==='math';api.openModal(_aux("aux.levels.ui.77679184b8a4","Free coins · human check"),_auxMarkup(faucetDescription(f)+'<p>'+(math?_auxInline("aux.levels.ui.d351c16eb8d7","Solve this arithmetic check:"):(attempt.code.length===5?escape(root.BOLevelEnhancements?.text('Type the five characters shown below:','Escribe los cinco caracteres de abajo:','Saisis les cinq caractères ci-dessous :')||'Type the five characters shown below:'):_auxInline("aux.levels.ui.fd6a3f33438a","Type the six characters shown below:")))+'</p>'+(math?'<p class="captcha-math">'+attempt.a+' + '+attempt.b+' = ?</p>':("<canvas id=\"faucet-captcha-canvas\" width=\"300\" height=\"90\" role=\"img\" aria-label=\""+(attempt.code.length===5?escape(root.BOLevelEnhancements?.text('Five character visual challenge','Reto visual de cinco caracteres','Défi visuel de cinq caractères')||'Five character visual challenge'):_auxAttribute("aria-label","\"","aux.levels.ui.de974bcedcfd","Six character visual challenge"))+"\"></canvas>"))+'<label for="faucet-captcha-input">'+(math?_auxInline("aux.levels.ui.b2a3aa602762","Answer"):_auxInline("aux.levels.ui.6fac39e2845b","Characters"))+'</label><input id="faucet-captcha-input" data-faucet-attempt-id="'+attempt.id+("\" autocomplete=\"off\" autocapitalize=\"characters\" spellcheck=\"false\" maxlength=\"12\"><div class=\"sheet-actions\"><button class=\"btn primary\" data-level-action=\"check-captcha\""+" data-i18n=\"common.continue\""+">"+_auxEsc(_aux("common.continue","Continue"))+"</button>")+(!math?("<button class=\"btn ghost\" data-level-action=\"math-captcha\""+" data-i18n=\"aux.levels.ui.27cbff08780c\""+">"+_auxEsc(_aux("aux.levels.ui.27cbff08780c","Use an accessible arithmetic check"))+"</button>"):'')+'</div>'+surveyPanel()));_rememberFaucetDisplay(attempt,[[$('#dialog-title'),'Free coins · human check']]);if(!math){const canvas=$('#faucet-captcha-canvas'),c=canvas?.getContext('2d');if(c){c.fillStyle='#e6e3d7';c.fillRect(0,0,300,90);for(let i=0;i<5;i++){c.strokeStyle=['#8da8ad','#c8a16b','#a9a4bc'][i%3];c.beginPath();c.moveTo(randomInt(90),randomInt(90));c.bezierCurveTo(100,randomInt(90),200,randomInt(90),300,randomInt(90));c.stroke()}c.font='bold 37px monospace';c.textBaseline='middle';for(let i=0;i<attempt.code.length;i++){c.save();c.translate(24+i*45,45+(i%2?4:-4));c.rotate((randomInt(12)-6)*Math.PI/180);c.fillStyle=['#234b58','#544365','#76542c'][i%3];c.fillText(attempt.code[i],0,0);c.restore()}}}$('#faucet-captcha-input')?.focus()}
// One deliberate click drives only this game's own fictional native challenge.
// No timers, retries, external solving or alternate settlement/save path.
function _auxMatches(actual,canonical){return actual===_auxSource(canonical)}
function assistStartAllowed(){const overlay=$('#overlay');return !overlay||overlay.hidden||_auxMatches($('#dialog-title')?.textContent,'Free coin faucet')&&!!$('#dialog-body .faucet-page')}
function assistCurrent(stamp){if(!canMutateProgress())return false;const view=emeraldAssistView(info());return !!view&&view.stamp===stamp}
function assistNativeStep(current,id,stage){
 const overlay=$('#overlay'),body=$('#dialog-body');
 if(attempt!==current||current.id!==id||current.stage!==stage||!overlay||overlay.hidden||!body)return null;
 if(stage==='captcha'){
  const inputs=document.querySelectorAll('#faucet-captcha-input'),input=inputs[0],checks=body.querySelectorAll('[data-level-action="check-captcha"]');
  if(!_auxMatches($('#dialog-title')?.textContent,'Free coins · human check')||inputs.length!==1||input.tagName!=='INPUT'||!body.contains(input)||input.disabled||input.readOnly||input.dataset.faucetAttemptId!==String(id)||checks.length!==1||checks[0].tagName!=='BUTTON'||checks[0].disabled)return null;
  if(current.kind==='image'&&body.querySelectorAll('#faucet-captcha-canvas').length!==1||current.kind==='math'&&body.querySelectorAll('.captcha-math').length!==1)return null;
  return input;
 }
 const answers=document.querySelectorAll('.faucet-answers'),box=answers[0];
 if(!_auxMatches($('#dialog-title')?.textContent,'Free coins · Balatro question')||answers.length!==1||!body.contains(box)||box.dataset.faucetAttemptId!==String(id)||!Array.isArray(current.answers))return null;
 const buttons=box.querySelectorAll('[data-level-action="quiz-answer"]');
 if(buttons.length!==current.answers.length||current.answers.filter(a=>a.correct===true).length!==1||Array.from(buttons).some((button,i)=>button.tagName!=='BUTTON'||button.disabled||button.dataset.choice!==String(i)||!_auxMatches(button.textContent,current.answers[i].text)))return null;
 return box;
}
async function assistFaucet(request,confirmation){
 if(!faucetAuthorityAvailable()||faucetAdmissionPending)return false;
 if(faucetAssisting||!api||!P()||!request||!fskOwnedRequests.has(request))return false;
 if(P().faucetSkillInfo(api.getProfile().faucetSkill).level<5&&!confirmation){
  const view=emeraldAssistView(info());if(!view)return false;
  api.openModal(_aux('fsk.title','Faucet Skill'),'<section id="fsk-confirm-window"><form id="fsk-confirm-form"><label for="fsk-confirm-input">'+escape(_aux('fsk.confirmPrompt','Type exactly: Please Emerald, claim it!!!'))+'</label><input id="fsk-confirm-input" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80"></form></section>');
   const window=$('#fsk-confirm-window'),input=$('#fsk-confirm-input'),button=document.createElement('button');button.type='submit';button.setAttribute('form','fsk-confirm-form');button.className='btn primary';button.dataset.levelAction='fsk-confirm';_auxSetText(button,'fsk.confirmButton','Ask Emerald');fskOwnedControls.add(button);window.prepend(root.BOEmeraldPortrait.create(document,view.petLevel,progress().level,'',api.getPetRankTier?.()));window.append(button);fskConfirmation={request,input,button};input.focus();return true;
 }
 if(confirmation){if(fskConfirmation?.request!==request||fskConfirmation.input.value!==FSK_CONFIRM||!fskConfirmation.input.isConnected)return false;fskConfirmation=null;api.closeModal();}
 let authorityTicket;faucetAdmissionPending=true;try{authorityTicket=await api.reserveFaucetClaim('native-faucet');if(!fskOwnedRequests.has(request)||document.hidden||!assistStartAllowed())throw Error('Original native request changed.');fskAuthorityTicket=authorityTicket;
 const started=api.startFaucetSkill?.(request,confirmation,{solve:solveFaucetSkillChallenge,complete(result){faucetAssisting=false;fskChallenge=null;fskAuthorityTicket=null;queueFaucetClaimFx(result);api.onFaucetClaim?.(result);root.BOAudio?.sfx?.('coin');refresh();},cancel(){if(fskChallenge&&attempt===fskChallenge.attempt)attempt=null;fskChallenge=null;fskAuthorityTicket=null;faucetAssisting=false;}},authorityTicket)===true;
 if(!started){fskAuthorityTicket=null;await api.cancelFaucetClaim(authorityTicket);}if(started){fskOwnedRequests.delete(request);faucetAssisting=true;paintEmeraldAssist(info());}return started;
 }catch(error){fskAuthorityTicket=null;if(authorityTicket)try{await api.cancelFaucetClaim(authorityTicket);}catch(_){}api.notify?.(error.message||'Native claim is safely blocked.');return false;}finally{faucetAdmissionPending=false;}
}
function solveFaucetSkillChallenge(){
 let current;fskSolving=true;
 try{current=beginClaim();if(!current)throw Error('Actual native challenge unavailable.');const issued=Object.freeze({id:current.id,kind:current.kind,code:current.code,a:current.a,b:current.b});fskChallenge={attempt:current,issued,captcha:false,quiz:null,verified:false};
  const input=assistNativeStep(current,current.id,'captcha');if(!input)throw Error('Native CAPTCHA changed.');input.value=issued.kind==='math'?String(issued.a+issued.b):issued.code;
  if(assistNativeStep(current,issued.id,'captcha')!==input)throw Error('Native CAPTCHA node changed.');checkCaptcha();
  if(current.stage==='quiz'){const q=fskChallenge.quiz;if(!q||!assistNativeStep(current,issued.id,'quiz')||!_auxMatches($('#dialog-body > p')?.textContent,q.question)||JSON.stringify(current.answers)!==JSON.stringify(q.answers))throw Error('Issued native quiz changed.');const choice=q.answers.findIndex(a=>a.correct===true);answerQuiz(choice);}
  if(!fskChallenge.verified||!fskChallenge.captcha)throw Error('No native completion proof.');const passedQuiz=!!fskChallenge.quiz,privateWitness=fskChallenge;let used=false;fskChallenge=null;
  return actualLevel=>{if(used||privateWitness.attempt!==current||!privateWitness.verified||actualLevel<56&&!passedQuiz)throw Error('Expired native Faucet proof.');used=true;return {passedCaptcha:true,passedQuiz};};
 }finally{if(attempt===current)attempt=null;fskSolving=false;const title=$('#dialog-title')?.textContent;if(_auxMatches(title,'Free coins · human check')||_auxMatches(title,'Free coins · Balatro question'))api.closeModal();}
}
function fail(){stopFaucetAttempt();api.closeModal();api.notify('Incorrect answer—claim closed. No coins or cooldown used.')}
function checkCaptcha(capturedAnswer){if(!attempt||attempt.stage!=='captcha')return;const answer=(capturedAnswer===undefined?$('#faucet-captcha-input')?.value:capturedAnswer)?.trim().toUpperCase(),expected=attempt.kind==='math'?String(attempt.a+attempt.b):attempt.code;if(answer!==expected){fail();return}if(fskChallenge?.attempt===attempt){const w=fskChallenge.issued;if(!fskSolving||attempt.id!==w.id||attempt.kind!==w.kind||attempt.code!==w.code||attempt.a!==w.a||attempt.b!==w.b)throw Error('Issued native CAPTCHA changed.');fskChallenge.captcha=true;}if(progress().level>=56){attempt.stage='captcha-cleared';finishFaucetClaim(false);return}attempt.stage='quiz';const item=quiz[randomInt(quiz.length)],answers=shuffled(item[1].map((text,i)=>({text,correct:i===item[2]})));attempt.answers=answers;if(fskChallenge?.attempt===attempt)fskChallenge.quiz=Object.freeze({question:item[0],answers:Object.freeze(answers.map(a=>Object.freeze({...a})))});api.openModal(_auxSource('Free coins · Balatro question'),_auxMarkup(faucetClaimSummary(info())+'<p>'+escape(_auxSource(item[0]))+'</p><div class="faucet-answers" data-faucet-attempt-id="'+attempt.id+'">'+answers.map((a,i)=>'<button class="btn ghost" data-level-action="quiz-answer" data-choice="'+i+'">'+escape(_auxSource(a.text))+'</button>').join('')+'</div><p class="build-note" data-i18n="aux.faucet.quiz.oneAnswer">'+escape(_auxSource('One answer. A wrong answer closes the claim.'))+'</p>'));_rememberFaucetDisplay(attempt,[[$('#dialog-title'),'Free coins · Balatro question'],[$('#dialog-body > p'),item[0]],...answers.map((answer,index)=>[$('#dialog-body .faucet-answers [data-choice="'+index+'"]'),answer.text])])}
function canMutateProgress(){try{api.assertCurrent?.();return true}catch(error){api.notify?.(error.message||'Your save changed in another tab. Reload before claiming or spending.');return false}}
// The successful receipt contains the POST-claim daily view, independent of task rate and faucet level.
function faucetSlowdownText(f){
 const claims=f?.claimsToday,next=f?.nextTierAt,remaining=f?.remainingAtTier;
 if(Number.isSafeInteger(claims)&&claims>=150&&next===null&&remaining===null)return _aux("aux.levels.ui.f71536f725bb","No further slowdown today.");
 if(Number.isSafeInteger(claims)&&claims>=0&&Number.isSafeInteger(next)&&next>claims){const left=Number.isSafeInteger(remaining)&&remaining===next-claims?remaining:next-claims;return _aux("aux.levels.ui.65607710b2b5","{value1} {value2} left until slowdown.",{value1:(left),value2:(left===1?'claim':'claims')})}
 return _aux("aux.levels.ui.a222fd281337","Daily slowdown information is unavailable.");
}
function showFaucetThanks(result){const f=result.faucet||info();api.openModal(_aux("aux.levels.ui.5bf081a37031","Thanks for claiming the faucet!"),_auxMarkup(("<section id=\"faucet-claim-thanks\" aria-label=\""+_auxAttribute("aria-label","\"","aux.levels.ui.f3f0c1e36289","Successful faucet claim")+"\"><p id=\"faucet-thanks-slowdown\" role=\"status\">")+escape(faucetSlowdownText(f))+("</p><p id=\"faucet-thanks-payout\">"+_auxInline("common.claimed","Claimed")+" ")+faucetCoinNumber(result.rewardCoins??(result.rewardHalf??result.coinsAwardedHalf??0)/2)+' in-game coins + <strong>'+xpNumber(result.awardedXp??10)+(" XP</strong>!</p><div class=\"sheet-actions\"><button type=\"button\" class=\"btn primary\" data-level-action=\"close-faucet-thanks\""+" data-i18n=\"common.close\""+">"+_auxEsc(_aux("common.close","Close"))+"</button></div></section>")))}
function answerQuiz(choice){if(!canMutateProgress())return;if(!attempt||attempt.stage!=='quiz')return;if(!attempt.answers[choice]?.correct){fail();return}finishFaucetClaim(true)}
async function finishFaucetClaim(quizPassed){if(!canMutateProgress()||!attempt||(quizPassed?attempt.stage!=='quiz':progress().level<56||attempt.stage!=='captcha-cleared'))return;if(fskChallenge?.attempt===attempt){if(!fskSolving||!fskChallenge.captcha||quizPassed&&!fskChallenge.quiz)throw Error('No original issued Faucet proof.');fskChallenge.verified=true;attempt.stage='fsk-verified';attempt=null;return;}const current=attempt,ticket=faucetAttemptTickets.get(current),originalLevel=progress().level;if(!ticket||!faucetAuthorityAvailable())return;current.stage='claimed';attempt=null;let used=false;const proof=actualLevel=>{if(used||current.stage!=='claimed'||actualLevel!==originalLevel||actualLevel<56&&quizPassed!==true)throw Error('The original one-use legacy challenge changed.');used=true;return{passedCaptcha:true,passedQuiz:quizPassed===true};};try{const accepted=await api.settleLegacyFaucet(ticket,proof),result=accepted.result;if(!result?.ok||accepted.committed!==true){faucetClaimOrigin=null;api.closeModal();api.notify(result?.reason||'Claim is not ready.');refresh();return;}try{queueFaucetClaimFx(result);api.onFaucetClaim?.(result);api.closeModal();root.BOAudio?.sfx('coin');api.notify('Claimed '+faucetCoinNumber(result.rewardCoins??(result.rewardHalf??result.coinsAwardedHalf??0)/2)+' in-game coins + '+xpNumber(result.awardedXp??10)+' XP!');refresh();showFaucetThanks(result);api.completeFaucetPublication(ticket);}catch(error){api.faucetPublicationFailed?.(error);throw error;}}catch(error){api.closeModal();api.notify(error.attempted||error.reloadRequired?'Claim outcome uncertain. Reload safely; do not retry.':error.message||'Claim safely stopped.');refresh();}}
function graphRows(){return P().faucetCosts?.(api.faucetConfig?.()||{})||[]}
function showGraph(metric="claims"){if(progress().level<25){api.openModal(_aux("aux.levels.ui.d3c0acb7b298","Faucet graph locked"),_auxMarkup(("<p"+" data-i18n=\"aux.levels.ui.fa6efd2cade1\""+">"+_auxEsc(_aux("aux.levels.ui.fa6efd2cade1","Reach Player Level 25 to unlock the faucet graph."))+"</p>")+graphButton()));return}attempt=null;graphMetric=['claims','coins','cooldown'].includes(metric)?metric:'claims';const graph=root.BOFaucetGraph;if(!graph){api.openModal(_aux("aux.levels.ui.271328204c0f","Faucet graph"),(_auxMarkup("<p"+" data-i18n=\"aux.levels.ui.5e53690d937f\""+">"+_auxEsc(_aux("aux.levels.ui.5e53690d937f","The faucet graph module is missing."))+"</p>")));return}api.openModal(_aux("aux.levels.ui.5e537baf441d","Faucet level graph · not player XP"),_auxMarkup(graph.render({rows:graphRows(),metric:graphMetric,format:number})))}
function showGraphPoint(level){const el=$('#faucet-graph-point');if(el&&root.BOFaucetGraph)el.textContent=root.BOFaucetGraph.pointInfo(graphRows(),level,graphMetric,number)}
function coinUnlocks(){attempt=null;const catalog=api.coinCatalog?.()||[];if(!P().buffs(progress().level).faucet){showFaucet();return}if(!catalog.length){api.openModal(_aux("aux.levels.ui.2a248a424c24","Coin Joker unlocks"),(_auxMarkup("<p"+" data-i18n=\"aux.levels.ui.e5136c252483\""+">"+_auxEsc(_aux("aux.levels.ui.e5136c252483","Your coins are saved. The Joker unlock roster and prices have not been specified yet, so no prices have been invented."))+"</p>")));return}api.openModal(_aux("aux.levels.ui.2a248a424c24","Coin Joker unlocks"),_auxMarkup(("<p>"+_auxInline("aux.levels.ui.e0351221d473","Balance:")+" ")+faucetCoinNumber(info().coins)+' in-game coins.</p><div class="collection-grid">'+catalog.map(x=>{const owned=progress().unlockedJokers.includes(x.id),enough=progress().coinsHalf>=x.priceHalf;return '<article class="collection-entry"><h3>'+escape(x.name||x.id)+'</h3><p>'+escape(x.description||'')+'</p><button class="btn '+(owned?'ghost':'primary')+' small" data-level-action="unlock-joker" data-id="'+escape(x.id)+'" '+(owned||!enough?'disabled':'')+'>'+(owned?_auxInline("aux.levels.ui.3653023a7015","✓ Unlocked"):_auxInline("aux.levels.ui.901472d003c0","Unlock · {value1} coins",{value1:(x.exactPrice?faucetCoinNumber(x.priceHalf/2):number(x.priceHalf/2))}))+("</button><small"+" data-i18n=\"aux.levels.ui.3fc2977c7865\""+">"+_auxEsc(_aux("aux.levels.ui.3fc2977c7865","Permanent unlock; then eligible in shops and packs."))+"</small>")+(x.roundingNote?'<p class="inline-note" data-coin-rounding>'+escape(x.roundingNote)+'</p>':'')+'</article>'}).join('')+'</div>'))}
function unlockJoker(id,origin='modal'){
 if(!canMutateProgress())return;
 const p=progress();if(p!==api.getProfile?.()?.progression)return;
 if(!P().buffs(p.level).faucet){api.notify('Coin Joker unlocks become available at player level 25.');return}
 const catalog=api.coinCatalog?.()||[],item=catalog.find(x=>x.id===id);if(!item)return;
 const r=P().unlockJoker(p,id,item.priceHalf,catalog,xpConfig());
 if(!r.ok){api.notify(r.reason||'Cannot unlock this Joker.');return}
 if(api.save('coin-unlock')!==true)return;
 api.notify((item.name||id)+' permanently unlocked.');api.onCoinUnlock?.(id);if(origin==='modal')coinUnlocks();refresh();
}
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-level-action]');if(!el||el.disabled||!api)return;
 const {levelAction:action,page,metric,level,choice,id}=el.dataset,controlId=el.id,origin=el.closest('#dialog-body')?'modal':'collection';
 if(action==='unlock-joker'&&(event.isTrusted!==true||document.hidden||!root.BONativePlayerXP?.status()))return;
  if(action==='interest-details')return interestDetails();
  if(!['details','next-reward','roadmap-page','faucet-graph','graph-metric','graph-point','faucet-levels','faucet-preview','faucet','emerald-claim','fsk-confirm','begin-claim','check-captcha','math-captcha','quiz-answer','close-faucet-thanks','coin-unlocks','unlock-joker'].includes(action))return;
 if(!faucetShown()&&['faucet','faucet-graph','graph-metric','graph-point','faucet-levels','faucet-preview','begin-claim','emerald-claim','fsk-confirm','check-captcha','math-captcha','quiz-answer'].includes(action))return;
 const authorityAction=['begin-claim','emerald-claim','fsk-confirm'].includes(action);if(authorityAction&&(!faucetAuthorityAvailable()||faucetAdmissionPending||faucetAssisting||api.faucetAdmissionReady?.()!==true)){if(action==='begin-claim'&&!faucetAdmissionPending&&!faucetAssisting)api.notify?.('This claim could not start. Reload once, then try again.');return;}
 const fskAction=action==='emerald-claim'||action==='fsk-confirm',confirmationRecord=fskConfirmation,confirmationText=confirmationRecord?.input.value;
 let fskIntent=null;if(fskAction){event.preventDefault();if(!fskOwnedControls.has(el))return;fskIntent=api.captureFaucetSkillIntent?.(event,el);if(!fskIntent)return;if(action==='emerald-claim')fskOwnedRequests.add(fskIntent);}
 const attemptAction=['check-captcha','math-captcha','quiz-answer'].includes(action),sourceAttempt=attempt,attemptJSON=attemptAction?JSON.stringify(attempt):null,answer=action==='check-captcha'?$('#faucet-captcha-input')?.value:undefined;
 const command=()=>{
  if(attemptAction&&(attempt!==sourceAttempt||JSON.stringify(attempt)!==attemptJSON))return;
  if(action==='details'||action==='next-reward')return details();
  if(action==='roadmap-page')return details(Number(page));
  if(action==='faucet-graph')return showGraph();if(action==='graph-metric')return showGraph(metric);if(action==='graph-point')return showGraphPoint(Number(level));
  if(action==='faucet-levels')return showFaucetLevels();
  if(action==='faucet-preview'){showFaucetLevels(Number(level));const focus=document.getElementById(controlId)||$('#faucet-preview-select');return (focus&&!focus.disabled?focus:$('#faucet-preview-select'))?.focus({preventScroll:true});}
  if(action==='faucet')return showFaucet();if(action==='emerald-claim')return assistFaucet(fskIntent);if(action==='fsk-confirm'){if(confirmationRecord!==fskConfirmation||confirmationText!==FSK_CONFIRM)return false;return assistFaucet(confirmationRecord.request,fskIntent);}if(action==='begin-claim')return beginClaim();if(action==='check-captcha')return checkCaptcha(answer);
  if(action==='math-captcha'&&attempt){attempt.kind='math';attempt.a=2+randomInt(18);attempt.b=2+randomInt(18);return renderCaptcha();}
  if(action==='quiz-answer')return answerQuiz(Number(choice));if(action==='close-faucet-thanks'){if(el.isConnected===false)return;return api.closeModal();}if(action==='coin-unlocks')return coinUnlocks();
  if(action==='unlock-joker'&&root.BONativePlayerXP.current()?.button===el&&!document.hidden&&el.isConnected&&el.getClientRects().length&&!el.matches(':disabled,[aria-disabled="true"]')&&!el.closest('[hidden],[inert]')&&el.dataset.levelAction===action&&el.dataset.id===id)return unlockJoker(id,origin);
 };
 if(authorityAction){const source=()=>root.BONativePlayerXP?root.BONativePlayerXP.handle(event,intent=>({authorityContinuation:true,intent}),{owner:'levels-ui',sourceWindow:root}):{authorityContinuation:true,intent:null};return Promise.resolve(source()).then(receipt=>{if(receipt?.authorityContinuation!==true||!faucetAuthorityAvailable()||api.faucetAdmissionReady?.()!==true)return false;api.verifyFaucetPublication?.(receipt.intent);return command();}).catch(error=>{if(error.attempted||error.reloadRequired)api.faucetPublicationFailed?.(error);api.notify?.(error.message||'Faucet is safely blocked.');return false;});}
 return root.BONativePlayerXP?root.BONativePlayerXP.handle(event,command,{owner:'levels-ui',sourceWindow:root,...(action==='close-faucet-thanks'?{onUnavailable:'continue'}:{})}):command();
});
document.addEventListener('change',event=>{if(event.target.id==='faucet-preview-select'&&event.target.closest('#faucet-level-preview')){showFaucetLevels(Number(event.target.value));$('#faucet-preview-select')?.focus({preventScroll:true})}});
// Locale changes touch current HUD leaves only: never re-enter a modal or an action host.
function paintLocaleLeaves(){
 if(!api||!P()||!$('#level-hud'))return;
 const p=progress(),v=P().progress(p,xpConfig());
  paintInterest(p);paintHudReadout(p,v);paintSummaryReadout(p,v);paintCapGate(v);paintRanks();
 }
 root.BOI18n?.onChange?.(paintLocaleLeaves);
let faucetLifecycleObserver=null;function observeFaucetLifecycle(){if(faucetLifecycleObserver||typeof root.MutationObserver!=='function')return;const overlay=$('#overlay');if(!overlay)return;faucetLifecycleObserver=new root.MutationObserver(()=>{if(!attempt||fskSolving||faucetAssisting||attempt.stage==='claimed')return;const present=attempt.stage==='captcha'?$('#faucet-captcha-input'):$('.faucet-answers');if(overlay.hidden||!present)stopFaucetAttempt();});faucetLifecycleObserver.observe(overlay,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});}observeFaucetLifecycle();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!fskSolving&&!faucetAssisting)stopFaucetAttempt();refreshClock()});
document.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.id==='faucet-captcha-input'){event.preventDefault();checkCaptcha()}});
 root.BOLevelUI={authorityVersion:2,faucetCooldownPrecision,faucetRemainingText,faucetFinalStep,init,refresh,refreshViews,refreshDisplay,refreshInterest,interestView,faucetViewBusy:()=>!!attempt||faucetAdmissionPending||faucetAssisting||fskSolving,awardXp,showLevelArt,hideLevelArt,celebrateRank,applyTheme,themeOptions,themes,details,showFaucet,faucetHTML,coinUnlocks,assistFaucet,_test:{challenge:()=>!faucetAssisting&&attempt?JSON.parse(JSON.stringify(attempt)):null,queueFaucetClaimFx,clearFaucetClaimFx}};
})(window);
