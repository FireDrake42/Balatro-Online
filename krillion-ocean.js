/* Krillion World · The Ocean -- "In the Ocean" dive.
   Pure data and rules: no DOM, no timers, no storage.  The UI lives in
   world-map-r1.js and the guarded write lives in table-app-r172.js, so this
   file can be driven from node in qa/fp-81-ocean-dive.cjs.

   The rules Dani asked for (addenda 7c-7i, 17-12-2026):
     * seven prompts a day, picked from the date so every device sees the same
       seven without a network;
     * 25 seconds a prompt in the rewarded dive (the UI owns the clock);
     * a prompt's rarity is how deep it sits, and a deeper dive pays more;
     * an answer carries its OWN rarity -- the six of them: Plankton, Too Clever,
       Schooler, Rare, Deep Cut and One in a Krillion -- and that is what sets
       the XP and the Krill Points;
     * Ocean Gems come from the depth you reached, and buy krill skins;
     * lifetime KP lifts the Krillion from level 1 to level 20, and every
       level pays a little more (+5% XP, +5% gems, and its own gift);
     * Unlimited mode is endless practice with no clock and it pays nothing.
   Nothing here reads or writes a save; `answer` only reports what a write
   would do, and the caller decides. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BOKrillionOcean = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DAY_PROMPTS = 7;
  const BALATRO_PROMPTS = 40;
  const CLASSIC_PROMPTS = 7;
  const SHOP_REROLL_BASE = 5;
  const SHOP_REROLL_STEP = 1;
  const CONSECUTIVE_DIVE_COST = 3;
  const MODES = Object.freeze(['classic', 'balatro', 'unlimited']);
  const TIMER_MS = 25000;
  const VERSION = 1;
  const MAX_LEVEL = 50;
  const MAX_DEPTH = 7000;
  /* Cumulative lifetime KP needed to REACH level 2..50 (level 1 is 0 KP). */
  const KP_THRESHOLDS = Object.freeze([20, 50, 90, 140, 200, 270, 350, 440, 540, 650, 770, 900, 1040, 1200, 1380, 1580, 1800, 2040, 2300, 2600, 2940, 3320, 3750, 4240, 4790, 5410, 6110, 6900, 7800, 8810, 9960, 11250, 12710, 14360, 16230, 18340, 20720, 23410, 26450, 29890, 33780, 38170, 43130, 48740, 55080, 62240, 70330, 79470, 89800]);
  const KP_INTEREST_UNLOCK_LEVEL = 20;
  const AFK_SLEEP_MS = 5 * 60 * 1000;

  /* Depth in metres, the XP and the KP each rarity of ANSWER pays, and the
     name Dani gave it: six rarities, lowest to highest, the same name in all
     three tongues (like Krillion always was).  Ten metres per point: Plankton
     10, Too Clever 15, Schooler 30, Rare 60, Deep Cut 85, One in a Krillion
     100, so a Classic dive of 7 prompts tops out at 7,000 m. */
  const RARITIES = Object.freeze({
    common:    Object.freeze({ m: 100,  xp: 40,  kp: 1,  order: 1, name: 'Plankton' }),
    uncommon:  Object.freeze({ m: 150,  xp: 90,  kp: 2,  order: 2, name: 'Too Clever' }),
    schoolar:  Object.freeze({ m: 300,  xp: 130, kp: 3,  order: 3, name: 'Schooler' }),
    rare:      Object.freeze({ m: 600,  xp: 180, kp: 4,  order: 4, name: 'Rare' }),
    legendary: Object.freeze({ m: 850,  xp: 400, kp: 6,  order: 5, name: 'Deep Cut' }),
    krillion:  Object.freeze({ m: 1000, xp: 900, kp: 10, order: 6, name: 'One in a Krillion' })
  });
  const RARITY_KEYS = Object.freeze(Object.keys(RARITIES));
  const KP_BY_RARITY = Object.freeze(RARITY_KEYS.reduce((out, k) => { out[k] = RARITIES[k].kp; return out; }, {}));

  /* ------------------------------------------------------ the Krillion level -- */
  /* Lifetime KP lifts the krill from level 1 to level 50.  Every level above
     1 adds +5% XP and +5% Ocean Gems (rounded down); levels 3, 5, 10, 15 and
     20 carry their own gift.  The whole table lives here so the panel can show
     every requirement, not only the next one. */
  const levelFor = (kp) => {
    let level = 1;
    for (let i = 0; i < KP_THRESHOLDS.length; i += 1) if (kp >= KP_THRESHOLDS[i]) level = i + 2;
    return level;
  };
  const kpFloorFor = (level) => (level <= 1 ? 0 : KP_THRESHOLDS[Math.min(MAX_LEVEL, level) - 2]);
  const kpForAnswer = (rarityKey) => KP_BY_RARITY[rarityKey] || 0;
  const buffsFor = (level) => {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level) || 1));
    const pct = 5 * (lv - 1);
    return Object.freeze({
      level: lv,
      xpPct: pct, gemsPct: pct,
      timerMs: lv >= 10 ? 30000 : (lv >= 3 ? 27000 : TIMER_MS),
      depthMult: lv >= 5 ? 2 : 1,
      dayPrompts: lv >= 20 ? 9 : (lv >= 10 ? 8 : DAY_PROMPTS),
      primeSkin: lv >= 20
    });
  };
  /* Mode helpers.  Old saves without a mode keep the legacy day length until a
     mode is picked; explicit Classic is 7 prompts, Balatro-styled is 40 and
     Unlimited is the UI's endless air mode. */
  const modeOf = (state) => (state && MODES.includes(state.mode) ? state.mode : 'legacy');
  const dayPromptsFor = (state, level) => {
    const m = modeOf(state);
    if (m === 'classic') return CLASSIC_PROMPTS;
    if (m === 'balatro') {
      /* v19-79 "go deeper": the forty-prompt dive can be extended by ten
         prompts at a time, up to twenty extra, for the same day and dive. */
      const d = state && state.divePack2 && state.divePack2.deeper;
      if (d && d.extra > 0 && d.date === state.date && d.dive === state.dive) return BALATRO_PROMPTS + Math.min(DEEPER_MAX, d.extra);
      return BALATRO_PROMPTS;
    }
    return buffsFor(level).dayPrompts;
  };
  /* What each level costs and what it unlocks, in order, for the requirements. */
  const LEVELS = Object.freeze(Array.from({ length: MAX_LEVEL }, (_, i) => {
    const level = i + 1;
    const buffs = [];
    if (level >= 2) buffs.push('rate');
    if (level === 3) buffs.push('timer27');
    if (level === 5) buffs.push('depth2');
    if (level === 10) buffs.push('timer30', 'prompts8');
    if (level === 20) buffs.push('prompts9', 'prime');
    const cost = level === 1 ? 0 : KP_THRESHOLDS[level - 2] - (level === 2 ? 0 : KP_THRESHOLDS[level - 3]);
    return Object.freeze({ level: level, kp: level === 1 ? 0 : KP_THRESHOLDS[level - 2], cost: cost, buffs: Object.freeze(buffs) });
  }));
  /* The end-of-dive bonus: one XP per ten metres of the deepest prompt you
     answered correctly, so the deep end of the sea is worth the swim. */
  const DEPTH_BONUS_PER_METRE = 0.1;
  /* One gem per hundred metres of that same best depth. */
  const GEM_PER_METRE = 0.01;

  /* ---------------------------------------------------------------- keys -- */
  /* Same spirit as the French study bank: no case, no accents, no fuss about
     the article you lead with, and a plural answers for its singular. */
  const ARTICLES = ['the', 'a', 'an', 'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'le', 'les', 'l', 'des', 'du', 'de', 'del', 'lo'];
  const foldNumber = (s) => s
    .replace(/\bzero\b/g, '0').replace(/\bone\b/g, '1').replace(/\btwo\b/g, '2')
    .replace(/\bthree\b/g, '3').replace(/\bfour\b/g, '4').replace(/\bfive\b/g, '5')
    .replace(/\bsix\b/g, '6').replace(/\bseven\b/g, '7').replace(/\beight\b/g, '8')
    .replace(/\bnine\b/g, '9').replace(/\bten\b/g, '10')
    .replace(/\bzero\b|\bnull\b/g, '0');
  const wordKey = (text) => {
    let s = String(text == null ? '' : text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    /* Letters with no accent to lose but a shape of their own: a player who
       types coelacanth means cœlacanthe. */
    s = s.replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/ł/g, 'l');
    s = s.replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    /* Elision is a space in all three tongues: l'oeil is oeil, d'algue algue. */
    s = s.replace(/([a-z])'([a-z])/g, '$1 $2').replace(/'/g, '');
    s = foldNumber(s).trim();
    const words = s.split(' ').filter(Boolean);
    while (words.length > 1 && ARTICLES.includes(words[0])) words.shift();
    return words.join(' ');
  };
  /* One word, its plausible stems.  -es only loses its 'es' after s/x/ch/sh/z
     (dishes -> dish, boxes -> box), Spanish plurals in -z get their z back
     (peces -> pez), and everything else just loses the s. */
  const stemForms = (word) => {
    const out = [word];
    const push = (w) => { if (w && w.length > 2 && !out.includes(w)) out.push(w); };
    if (word.length > 4 && /ies$/.test(word)) push(word.slice(0, -3) + 'y');
    if (/^(.*(s|x|ch|sh|z))es$/.test(word)) push(word.slice(0, -2));
    if (/es$/.test(word) && word.length > 3) { push(word.slice(0, -1)); push(word.slice(0, -2) + 'z'); }
    else if (word.length > 3 && /s$/.test(word) && !/ss$/.test(word)) push(word.slice(0, -1));
    return out;
  };
  /* Two shapes per answer: the loose key, and the same key with the spaces
     removed so "sea lion", "sea-lion" and "sealion" are one answer.  A phrase
     is also tried with each word in turn brought back to its stem, because
     "estrellas de mar" is as correct as "estrella de mar". */
  const keyForms = (text) => {
    const k = wordKey(text);
    if (!k) return [];
    const words = k.split(' ');
    const out = [];
    const add = (list) => {
      const loose = list.join(' '), tight = list.join('');
      if (!out.includes(loose)) out.push(loose);
      if (!out.includes(tight)) out.push(tight);
    };
    add(words);
    for (let i = 0; i < words.length; i += 1) {
      for (const stem of stemForms(words[i])) {
        if (stem === words[i]) continue;
        add(words.slice(0, i).concat([stem], words.slice(i + 1)));
      }
    }
    return out;
  };
  const diveKey = (text) => wordKey(text);

  /* ------------------------------------------------------------ weirdness -- */
  /* An answer the lists never heard of is not a miss any more.  The weirder
     it is -- rarer letters, stranger pairs, length, digits, symbols, runs --
     the deeper it sinks.  The score is local, deterministic and only depends
     on the answer and the tongue, so a reload always lands on the same depth.
     Common words are politely kept near the surface, and keyboard mash is
     caught before it can pretend to be a deep-sea monster. */
  const WEIRD_BANDS = Object.freeze([
    Object.freeze({ key: 'shallow',  min: 0,  max: 14, depth: 10,   rarity: 'common' }),
    Object.freeze({ key: 'ripple',   min: 15, max: 29, depth: 20,   rarity: 'common' }),
    Object.freeze({ key: 'plankton', min: 30, max: 44, depth: 50,   rarity: 'common' }),
    Object.freeze({ key: 'tide',     min: 45, max: 59, depth: 80,   rarity: 'uncommon' }),
    Object.freeze({ key: 'undertow', min: 60, max: 74, depth: 120,  rarity: 'uncommon' }),
    Object.freeze({ key: 'scholar',  min: 75, max: 87, depth: 180,  rarity: 'schoolar' }),
    Object.freeze({ key: 'abyss',    min: 88, max: 100, depth: 250, rarity: 'rare' })
  ]);
  const WEIRD_COMMON = Object.freeze({
    en: Object.freeze(('a an the and or but if of to in on at by for with from as is are was were be been am do does did have has had i you he she it we they me him her us them my your his its our their this that these those not no yes hi hello hey ok okay test cat dog fish bird tree house home car bus boat ship sea ocean water rock sand shell star sun moon sky cloud rain wind fire earth stone wood glass paper book pen cup plate table chair door window wall floor roof road street city town country world man woman boy girl child people friend family mother father sister brother baby good bad big small long short hot cold old new young fast slow easy hard happy sad angry tired hungry thirsty red blue green yellow black white brown pink purple orange grey gray one two three four five six seven eight nine ten zero banana apple bread milk egg meat rice pasta pizza cake cookie chocolate school class teacher student work job money time day night week month year today tomorrow yesterday here there where when why how what who which all some any many much more most less few little every each other another same different please thanks thank sorry love like want need know think see look go come get make take give say tell ask help play run walk swim jump sit stand sleep eat drink read write sing dance laugh cry smile big small thing stuff stuffs blah bleh hmm um uh oh ah eh yeah yep nope maybe sure fine cool nice great awesome weird strange silly funny random word words answer answers nothing something anything everything nobody somebody anybody everybody').split(/\s+/)),
    es: Object.freeze(('el la los las un una unos unas y o pero si de a en por para con desde como es son era fue ser estar esta estan hay tengo tiene tengo yo tu el ella nosotros ellos me te le nos mi mis su sus este esa esto eso no si hola bueno vale casa perro gato pez pajaro arbol mar agua roca arena concha estrella sol luna cielo nube lluvia viento fuego tierra piedra madera vidrio papel libro boligrafo taza plato mesa silla puerta ventana pared suelo techo camino calle ciudad pueblo pais mundo hombre mujer chico chica nino nina gente amigo familia madre padre hermana hermano bebe bueno malo grande pequeno largo corto caliente frio viejo nuevo joven rapido lento facil dificil feliz triste enfadado cansado hambre sed rojo azul verde amarillo negro blanco marron rosa morado naranja gris uno dos tres cuatro cinco seis siete ocho nueve diez cero platano manzana pan leche huevo carne arroz pasta pizza pastel galleta chocolate escuela clase profesor alumno trabajo dinero tiempo dia noche semana mes ano hoy manana ayer aqui alli donde cuando por que como que quien cual todo alguno mucho poco mas menos cada otro mismo diferente por favor gracias perdon amor gustar querer necesitar saber pensar ver mirar ir venir coger hacer dar decir preguntar ayudar jugar correr caminar nadar saltar sentar estar dormir comer beber leer escribir cantar bailar reir llorar sonreir cosa cosas algo nada todo alguien nadie').split(/\s+/)),
    fr: Object.freeze(('le la les un une des et ou mais si de a en par pour avec depuis comme est sont etait etre avoir je tu il elle nous vous ils elles me te lui nos mes mon ma ton ta son sa ses ce cette ces cela ca non oui bonjour bonsoir salut maison chien chat poisson oiseau arbre mer eau roche sable coquillage etoile soleil lune ciel nuage pluie vent feu terre pierre bois verre papier livre stylo tasse assiette table chaise porte fenetre mur sol toit chemin rue ville village pays monde homme femme garcon fille enfant gens ami famille mere pere soeur frere bebe bon mauvais grand petit long court chaud froid vieux nouveau jeune rapide lent facile difficile heureux triste fache fatigue faim soif rouge bleu vert jaune noir blanc marron rose violet orange gris un deux trois quatre cinq six sept huit neuf dix zero banane pomme pain lait oeuf viande riz pates pizza gateau biscuit chocolat ecole classe professeur eleve travail argent temps jour nuit semaine mois an aujourd hui demain hier ici la ou quand pourquoi comment qui quoi lequel tout quelque beaucoup peu plus moins chaque autre meme different s il vous plait merci pardon amour aimer vouloir besoin savoir penser voir regarder aller venir prendre faire donner dire demander aider jouer courir marcher nager sauter asseoir dormir manger boire lire ecrire chanter danser rire pleurer sourire chose choses quelque chose rien tout quelqu un personne').split(/\s+/))
  });
  const WEIRD_RARE = Object.freeze({
    en: Object.freeze({ q: 5, x: 5, z: 5, j: 4, k: 3.5, v: 3, w: 3, y: 1.5 }),
    es: Object.freeze({ q: 5, k: 4.5, w: 4, x: 4, z: 4, j: 3.5, v: 3, y: 2 }),
    fr: Object.freeze({ q: 5, x: 4.5, z: 4.5, k: 4, w: 4, j: 3.5, v: 3, y: 2 })
  });
  const WEIRD_KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const weirdLocale = (locale) => {
    const raw = String(locale || 'en').toLowerCase();
    return raw === 'es' || raw === 'fr' ? raw : 'en';
  };
  const weirdness = (text, locale) => {
    const loc = weirdLocale(locale);
    const raw = String(text == null ? '' : text).trim().toLowerCase();
    const folded = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/ß/g, 'ss');
    const letters = (folded.match(/[a-z]/g) || []).join('');
    const len = letters.length;
    const words = folded.split(/[^a-z]+/).filter(Boolean);
    const weights = WEIRD_RARE[loc];
    let score = 0;
    let rareScore = 0;
    for (const ch of letters) if (weights[ch]) rareScore += weights[ch];
    score += Math.min(35, rareScore);
    score += Math.min(36, Math.max(0, len - 3) * 3);
    /* Strange neighbours: q without its u, x against a consonant, and any
       pair of rare letters pressed together. */
    let pairScore = 0;
    for (let i = 0; i < letters.length; i += 1) {
      const a = letters[i], b = letters[i + 1] || '';
      if (a === 'q' && b !== 'u') pairScore += 5;
      if (a === 'x' && b && !'aeiouy'.includes(b)) pairScore += 2;
      if (b && weights[a] && weights[b]) pairScore += 3;
    }
    score += Math.min(20, pairScore);
    /* Digits and symbols are sea-glass in the answer: odd, and worth a little. */
    const extras = (folded.match(/[^a-z\s'\-]/g) || []).length;
    score += Math.min(15, extras * 2);
    /* A letter that keeps repeating (or a long run) is strange too. */
    let runScore = 0;
    const runRe = /([a-z])\1{2,}/g;
    let run;
    while ((run = runRe.exec(letters))) runScore += 4 + Math.max(0, run[0].length - 3) * 2;
    score += Math.min(12, runScore);
    /* Common words are the opposite of weird: the list is in the player's
       tongue, so the same string can sink differently in another language. */
    const commonSet = WEIRD_COMMON[loc];
    const commonWords = words.filter((w) => commonSet.includes(w)).length;
    const allCommon = words.length > 0 && commonWords === words.length;
    if (allCommon) score -= 35;
    else if (commonWords) score -= Math.min(30, commonWords * 12);
    /* Keyboard mash guard: rows, staircases, no-vowel consonant soup and
       two-letter loops are kept near the surface instead of rewarded. */
    let mash = false;
    let gibberish = false;
    const unique = new Set(letters).size;
    const yOnly = (letters.match(/y/g) || []).length;
    const plainVowels = (letters.match(/[aeiou]/g) || []).length;
    const vowelCount = plainVowels || (yOnly === 1 ? 1 : 0);
    if (len < 3) gibberish = true;
    if (!plainVowels && yOnly !== 1) gibberish = true;
    if (/[^a-z\s'\-]/.test(folded)) gibberish = true;
    if (len > 0 && vowelCount / len < 0.25) gibberish = true;
    if (/([bcdfghjklmnpqrstvwxz]{4,})/.test(letters)) gibberish = true;
    if (/([a-z])\1{2,}/.test(letters)) gibberish = true;
    if (/([a-z]{2,3})\1+/.test(letters)) gibberish = true;
    if (letters.length >= 4) {
      for (const row of WEIRD_KEYBOARD_ROWS) {
        for (let i = 0; i + 4 <= row.length; i += 1) {
          const chunk = row.slice(i, i + 4);
          if (letters.includes(chunk) || letters.includes(chunk.split('').reverse().join(''))) mash = true;
        }
      }
      if (/([a-z])(?!\1)([a-z])\1\2\1\2/.test(letters)) mash = true;
      if (/(?:abcd|bcde|cdef|defg|efgh|fghi|ghij|hijk|ijkl|jklm|klmn|lmno|mnop|nopq|opqr|pqrs|qrst|rstu|stuv|tuvw|uvwx|vwxy|wxyz)/.test(letters)) mash = true;
    }
    if (/(?:0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|3210)/.test(folded)) mash = true;
    if (mash) { gibberish = true; score = Math.min(score, 12); }
    score = Math.max(0, Math.min(100, Math.round(score)));
    let band = WEIRD_BANDS[WEIRD_BANDS.length - 1];
    for (const b of WEIRD_BANDS) if (score >= b.min && score <= b.max) { band = b; break; }
    return Object.freeze({
      score: score, band: band.key, depth: band.depth, rarity: band.rarity,
      mash: mash === true, gibberish: gibberish === true, common: allCommon === true, locale: loc
    });
  };

  /* --------------------------------------------------------------- pools -- */
  /* Each pool is a set of accepted answers, split by how rare the ANSWER is.
     Semicolons separate answers; a space inside an answer is part of it.
     Every pool carries 15..40 accepted answers in each of the three tongues. */
  const P = (en, es, fr) => ({ en: en, es: es, fr: fr });
  const RAW_POOLS = {
    seaAnimal: P(
      'common:whale;dolphin;shark;fish;crab;lobster;starfish;turtle;seal||uncommon:octopus;jellyfish;seahorse;ray;manta;squid;urchin;anemone||schoolar:walrus;otter;penguin||rare:narwhal;manatee;cuttlefish;barracuda;moray;nautilus; nudibranch;stingray;goosefish||legendary:giant squid;blue whale;orca;leopard seal;oarfish;sunfish||krillion:anglerfish;megalodon;colossal squid;vampire squid;ghost shark',
      'common:ballena;delfin;tiburon;pez;cangrejo;bogavante;estrella de mar;tortuga;foca||uncommon:pulpo;medusa;caballito de mar;raya;manta;calamar;erizo||schoolar:anemona;morsa;nutria||rare:narval;manati;sepia;barracuda;morena;nautilo;nudibranquio;mantarraya;caracol gigante;pez sapo||legendary:calamar gigante;ballena azul;orca;foca leopardo;pez remo;pez luna||krillion:pez rape;megalodon;calamar colosal;calamar vampiro;quimera',
      'common:baleine;dauphin;requin;poisson;crabe;homard;etoile de mer;tortue;phoque;anemone||rare:narval;lamantin;seiche;barracuda;murene;nautile;nudibranque;poisson hachette||uncommon:poulpe;meduse;hippocampe;raie;raie manta;calamar;oursin||schoolar:morse;loutre;manchot||legendary:calmar geant;baleine bleue;orque;leopard de mer;poisson lune;poisson soleil||krillion:baudroie;megalodon;calmar colossal;calmar vampire;chimere'),
    fishName: P(
      'common:tuna;salmon;cod;trout;sardine;anchovy;herring;perch;sole;flounder||uncommon:swordfish;marlin;halibut;snapper;mackerel;anchovy;turbot||schoolar:pollock;bass;gilthead||rare:coelacanth;moonfish;goatfish;dragonfish;scorpionfish;lionfish;mandarinfish;tilefish;remora;angelfish||legendary:sailfish;atlantic bluefin;great white;opah;dorado||krillion:oarfish;frilled shark;gharial;coelacanth',
      'common:atun;salmon;bacalao;trucha;sardina;anchoa;arenque;perca; lenguado;corvina||uncommon:pez espada;pez vela;fletan;pargo;caballa;rodaballo;abadejo||schoolar:lubina;dorada;merluza||rare:celacanto;pez luna;pez cabra;escorfa;pez escorpión;pez leon;pez mandarín;reloj;remora;pez angel||legendary:marlin azul;atun rojo;gran tiburón blanco;jeteador;pez espada negro||krillion:pez remo;tiburón erizado;coho;celacanto',
      'common:thon;saumon;cabillaud;truite;sardine;anchois;hareng;perche;sole;carrelet||uncommon:espadon;marlin;flétan;vivaneau;maquereau;turbot;lieu||schoolar:bar;daurade;merlu||rare:coelacanthe;poisson lune;rouget;poisson perroquet;poisson scorpion;poisson lion;poisson mandarín;chevalier;remora;poisson ange||legendary:marlin bleu;thon rouge;grand requin blanc;lampris;mahe-mahe||krillion:poisson lune oarfish;requin fraise;poisson scie;cœlacanthe'),
    game: P(
      'common:minecraft;roblox;fortnite;chess;checkers;uno;monopoly;bingo;hide and seek||uncommon:tetris;pac-man;among us;rocket league;mario kart;connect four;dominoes;scrabble||schoolar:celeste;hades;stardew valley;hollow knight;portal;slay the spire||rare:elden ring;dark souls;outer wilds;disco elysium;undertale;chrono trigger;zelda||legendary:the witcher 3;breath of the wild;super mario 64;half-life 2||krillion:balatro;krillion quest',
      'common:minecraft;roblox;fortnite;ajedrez;damas;uno;monopoly;bingo;escondite||uncommon:tetris;comecocos;among us;rocket league;mario kart;cuatro en raya;domino;scrabble||schoolar:celeste;hades;stardew valley;hollow knight;portal;slay the spire||rare:elden ring;dark souls;outer wilds;disco elysium;undertale;chrono trigger;zelda||legendary:the witcher 3;breath of the wild;super mario 64;half-life 2||krillion:balatro;krillion quest',
      'common:minecraft;roblox;fortnite;echecs;dames;uno;monopoly;bingo;cache-cache||uncommon:tetris;pac-man;among us;rocket league;mario kart;puissance quatre;dominos;scrabble||schoolar:celeste;hades;stardew valley;hollow knight;portal;slay the spire||rare:elden ring;dark souls;outer wilds;disco elysium;undertale;chrono trigger;zelda||legendary:the witcher 3;breath of the wild;super mario 64;half-life 2||krillion:balatro;krillion quest'),
    magnetic: P(
      'common:fridge magnet;compass;speaker;phone;credit card;door;key;coin;nail;needle||uncommon:magnet;electric motor;hard drive;headphones;microwave;television;generator;lock||schoolar:crane;mri machine;loudspeaker;transformer;relay||rare:maglev train;fusion reactor;mass spectrometer;galvanometer;electromagnet||legendary:quantum levitation;magnetic monopole;fusion tokamak||krillion:krillion magnet',
      'common:iman de nevera;brujula;altavoz;telefono;tarjeta de credito;puerta;llave;moneda;clavo;aguja||uncommon:iman;motor electrico;disco duro;auriculares;microondas;television;generador;cerradura||schoolar:grua;maquina de resonancia;altavoz;transformador;rele||rare:tren magnetico;reactor de fusion;espectrometro de masas;galvanometro;electroiman||legendary:levitacion cuantica;monopolo magnetico;tokamak de fusion||krillion:iman krillion',
      'common:aimant de frigo;boussole;haut-parleur;telephone;carte de credit;porte;cle;piece;clou;aiguille||uncommon:aimant;moteur electrique;disque dur;casque;micro-ondes;television;generateur;serrure||schoolar:grue;irm;haut-parleur;transformateur;relais||rare:train maglev;reacteur a fusion;spectrometre de masse;galvanometre;electroaimant||legendary:levitation quantique;monopole magnetique;tokamak||krillion:aimant krillion'),
    titleName: P(
      'common:mr;mrs;ms;miss;dr;king;queen;prince;princess;lord;lady;captain||uncommon:professor;president;sir;dame;general;colonel;sheriff;mayor;judge||schoolar:chancellor;archbishop;emperor;empress;pharaoh;sultan||rare:archduke;grand vizier;field marshal;prime minister;high priest||legendary:his majesty;her royal highness;your honour||krillion:krillion overlord',
      'common:senor;senora;senorita;don;dona;rey;reina;principe;princesa;capitan;doctor||uncommon:profesor;presidente;sir;dama;general;coronel;sheriff;alcalde;juez||schoolar:canciller;arzobispo;emperador;emperatriz;faraon;sultan||rare:archiduque;gran visir;mariscal de campo;primer ministro;sumo sacerdote||legendary:su majestad;su alteza real;su senoria||krillion:senor krillion',
      'common:monsieur;madame;mademoiselle;docteur;roi;reine;prince;princesse;seigneur;dame;capitaine||uncommon:professeur;president;sir;grand general;colonel;sherif;maire;juge;prefet||schoolar:chancelier;archeveque;empereur;imperatrice;pharaon;sultan||rare:archiduc;grand vizir;marechal;premier ministre;grand pretre||legendary:sa majeste;son altesse royale;votre honneur||krillion:seigneur krillion'),
    cardGame: P(
      'common:poker;blackjack;snap;go fish;war;solitaire;uno;hearts;rummy;crazy eights||uncommon:bridge;spades;euchre;pinochle;canasta;cribbage;whist;old maid||schoolar:tarot;skat;bezique;baccarat;sette e mezzo||rare:contract bridge;durak;belote;mus;truco||legendary:gwent;the game of death||krillion:krillion trumps',
      'common:poker;blackjack;carta;veo veo;guerra;solitario;uno;corazones;rummy;ocho loco||uncommon:bridge;espadas;euchre;pinochle;canasta;cribbage;whist;la vieja||schoolar:tarot;skat;bezique;bacara;sette e mezzo||rare:bridge contrato;durak;belote;mus;truco||legendary:gwent;el juego de la muerte||krillion:triunfos krillion',
      'common:poker;blackjack;bataille;go fish;solitaire;uno;coeur;rami;crazy eights;pouilleux||uncommon:bridge;pique;euchre;pinochle;canasta;cribbage;whist;old maid||schoolar:tarot;skat;bezique;baccara;sette e mezzo||rare:bridge contrat;durak;belote;mus;truco||legendary:gwent;le jeu de la mort||krillion:atouts krillion'),
    hoofed: P(
      'common:horse;cow;sheep;goat;pig;deer;donkey;buffalo;bison;moose||uncommon:elk;reindeer;antelope;gazelle;zebra;giraffe;hippo;rhino;camel;llama||schoolar:alpaca;ibex;chamois;yak;wildebeest;okapi||rare:saiga;markhor;takin;pronghorn;bongo;gerenuk;kudu;musk ox||legendary:giant eland;saola;greater kudu||krillion:krillion unicorn',
      'common:caballo;vaca;oveja;cabra;cerdo;ciervo;burro;bufalo;bisonte;alce||uncommon:ciervo canadiense;reno;antilope;gacela;cebra;jirafa;hipopotamo;rinoceronte;camello;llama||schoolar:alpaca;ibice;rebeco;yak;nu;okapi||rare:saiga;markhor;takin;berrendo;bongo;gerenuk;kudu;buey almizclero||legendary:eland gigante;saola;gran kudu||krillion:unicornio krillion',
      'common:cheval;vache;mouton;chevre;cochon;cerf;ane;buffle;bison;elan||uncommon:wapiti;renne;antilope;gazelle;zebre;girafe;hippopotame;rhinoceros;chameau;lama||schoolar:alpaga;bouquetin;chamois;yak;gnou;okapi||rare:saiga;markhor;takin;pronghorn;bongo;gerenuk;koudou;boeuf musque||legendary:eland geant;saola;grand koudou||krillion:licorne krillion'),
    schoolJob: P(
      'common:teacher;janitor;principal;coach;librarian;nurse;cook;bus driver;student;helper||uncommon:counselor;vice principal;secretary;caretaker;lab assistant;music teacher;art teacher||schoolar:curator;registrar;superintendent;speech therapist;school psychologist||rare:headmaster;provost;inspector;exam board chair||legendary:minister of education;head of state school||krillion:krillion professor',
      'common:profesor;conserje;director;entrenador;bibliotecario;enfermera;cocinero;conductor de autobus;estudiante;ayudante||uncommon:consejero;vicedirector;secretario;bedel;ayudante de laboratorio;profesor de musica;profesor de arte||schoolar:conservador;registrador;superintendente;logopeda;psicologo escolar||rare:rector;preboste;inspector;presidente de tribunal||legendary:ministro de educacion;jefe de escuela publica||krillion:profesor krillion',
      'common:professeur;concierge;directeur;entraineur;bibliothecaire;infirmiere;cuisinier;chauffeur de bus;eleve;aide||uncommon:conseiller;directeur adjoint;secretaire;gardien;assistant de laboratoire;professeur de musique;professeur d art||schoolar:conservateur;greffier;inspecteur d academie;orthophoniste;psychologue scolaire||rare:proviseur;recteur;inspecteur general;president du jury||legendary:ministre de l education;directeur d ecole publique||krillion:professeur krillion'),
    gymExercise: P(
      'common:push-up;pull-up;bench press;curl;shoulder press;plank;dip;row;chest press;shrug||uncommon:bicep curl;tricep extension;lat pulldown;incline press;fly;upright row;face pull;hammer curl||schoolar:overhead press;dumbbell press;cable crossover;preacher curl;arnold press||rare:muscle-up;handstand push-up;weighted dip;front lever;planche||legendary:one-arm pull-up;iron cross||krillion:krillion press',
      'common:flexiones;dominadas;press de banca;curl;press de hombros;plancha;fondos;remo;press de pecho;encogimiento||uncommon:curl de biceps;extension de triceps;jalon al pecho;press inclinado;aperturas;remo al menton;face pull;curl martillo||schoolar:press militar;press con mancuernas;cruce de poleas;curl predicador;press arnold||rare:muscle-up;flexiones a pino;fondos con peso;palanca frontal;plancha||legendary:dominada a una mano;cruz de hierro||krillion:press krillion',
      'common:pompes;tractions;developpe couche;curl;developpe epaules;planche;dips;tirage;developpe poitrine;haussement||uncommon:curl biceps;extension triceps;tirage vertical;developpe incline;ecarte;tirage menton;face pull;curl marteau||schoolar:developpe militaire;developpe halteres;croise aux poulies;curl pupitre;developpe arnold||rare:muscle-up;pompes en poirier;dips lestes;levee de jambe;planche||legendary:traction a un bras;croix de fer||krillion:developpe krillion'),
    famousJohn: P(
      'common:john lennon;john wayne;john travolta;john cena;johnny depp;elton john;john cleese;john legend||uncommon:john mayer;john malkovich;john goodman;john hurt;john candy;john boyega;john krasinski||schoolar:john donne;john milton;john keats;john constable;john cage||rare:john von neumann;john maynard keynes;john bardeen;john b goodenough||legendary:john the baptist;king john;john the apostle||krillion:john krillion',
      'common:john lennon;john wayne;john travolta;john cena;johnny depp;elton john;john cleese;john legend||uncommon:john mayer;john malkovich;john goodman;john hurt;john candy;john boyega;john krasinski||schoolar:john donne;john milton;john keats;john constable;john cage||rare:john von neumann;john maynard keynes;john bardeen;john b goodenough||legendary:juan el bautista;rey juan;juan el apostol||krillion:juan krillion',
      'common:john lennon;john wayne;john travolta;john cena;johnny depp;elton john;john cleese;john legend||uncommon:john mayer;john malkovich;john goodman;john hurt;john candy;john boyega;john krasinski||schoolar:john donne;john milton;john keats;john constable;john cage||rare:john von neumann;john maynard keynes;john bardeen;john b goodenough||legendary:jean le baptiste;roi jean;jean l apotre||krillion:jean krillion'),
    famousRobert: P(
      'common:robert downey jr;robert de niro;robert pattinson;robert redford;bob dylan;bob marley;bob ross;bob saget||uncommon:robert duvall;robert wagner;robert carlyle;bob newhart;bob odenkirk;bob barker;bob hope||schoolar:robert frost;robert burns;robert louis stevenson;robert hooke;robert boyle||rare:robert oppenheimer;robert goddard;robert koch;robert bunsen||legendary:robert the bruce;robert the devil||krillion:robert krillion',
      'common:robert downey jr;robert de niro;robert pattinson;robert redford;bob dylan;bob marley;bob ross;bob saget||uncommon:robert duvall;robert wagner;robert carlyle;bob newhart;bob odenkirk;bob barker;bob hope||schoolar:robert frost;robert burns;robert louis stevenson;robert hooke;robert boyle||rare:robert oppenheimer;robert goddard;robert koch;robert bunsen||legendary:roberto el bruce;roberto el diablo||krillion:roberto krillion',
      'common:robert downey jr;robert de niro;robert pattinson;robert redford;bob dylan;bob marley;bob ross;bob saget||uncommon:robert duvall;robert wagner;robert carlyle;bob newhart;bob odenkirk;bob barker;bob hope||schoolar:robert frost;robert burns;robert louis stevenson;robert hooke;robert boyle||rare:robert oppenheimer;robert goddard;robert koch;robert bunsen||legendary:robert le bruce;robert le diable||krillion:robert krillion'),
    foodCube: P(
      'common:cheese;tofu;potato;carrot;cucumber;watermelon;bread;ham;chicken;apple||uncommon:paneer;halloumi;mango;pineapple;beef;salmon;butter;fudge;polenta||schoolar:turkey;melon;avocado;jicama;daikon;tempeh||rare:wagyu beef;foie gras;tuna sashimi;aged cheddar;black truffle||legendary:gold leaf;royal jelly||krillion:krillion cubes',
      'common:queso;tofu;patata;zanahoria;pepino;sandia;pan;jamon;pollo;manzana||uncommon:paneer;halloumi;mango;pina;ternera;salmon;mantequilla;dulce de leche;polenta||schoolar:pavo;melon;aguacate;jicama;daikon;tempeh||rare:carne wagyu;foie gras;sashimi de atun;cheddar curado;trufa negra||legendary:pan de oro;jalea real||krillion:cubos krillion',
      'common:fromage;tofu;pomme de terre;carotte;concombre;pasteque;pain;jambon;poulet;pomme||uncommon:paneer;halloumi;mangue;ananas;boeuf;saumon;beurre;fudge;polenta||schoolar:dinde;melon;avocat;jicama;daikon;tempeh||rare:boeuf wagyu;foie gras;sashimi de thon;cheddar affine;truffe noire||legendary:feuille d or;gelee royale||krillion:cubes krillion'),
    collar: P(
      'common:shirt;dog;cat;coat;jacket;dress;polo;uniform;suit||uncommon:pet;priest;labrador;parrot;blouse;tuxedo;life jacket||schoolar:clown;robe;clerical collar;ruff;cape||rare:academic gown;judge robe;pet cone;space suit||legendary:armour gorget;royal ruff||krillion:krillion collar',
      'common:camisa;perro;gato;abrigo;chaqueta;vestido;polo;uniforme;traje||uncommon:mascota;sacerdote;labrador;loro;blusa;esmoquin;chaleco salvavidas||schoolar:payaso;toga;alzacuellos;gorguera;capa||rare:toga academica;toga de juez;cono para mascotas;traje espacial||legendary:gorguera de armadura;gorguera real||krillion:collar krillion',
      'common:chemise;chien;chat;manteau;veste;robe;polo;uniforme;costume||uncommon:animal;pretre;labrador;perroquet;blouse;smoking;gilet de sauvetage||schoolar:clown;robe;col romain;fraise;cape||rare:toge universitaire;robe de juge;cone de soin;combinaison spatiale||legendary:gorgerin;fraise royale||krillion:collier krillion'),
    food: P(
      'common:pizza;burger;pasta;rice;bread;apple;banana;cheese;egg;chicken||uncommon:sushi;tacos;curry;ramen;paella;lasagna;noodles;soup;salad;steak||schoolar:risotto;couscous;tikka masala;pho;dumplings;falafel;gnocchi||rare:bouillabaisse;coq au vin;beef wellington;croque en bouche;chocolate souffle||legendary:royal banquet;aged wine steak||krillion:krillion feast',
      'common:pizza;hamburguesa;pasta;arroz;pan;manzana;platano;queso;huevo;pollo||uncommon:sushi;tacos;curry;ramen;paella;lasana;fideos;sopa;ensalada;filete||schoolar:risotto;cuscos;tikka masala;pho;empanadillas;falafel;noquis||rare:bullabesa;coq au vin;solomillo wellington;croque en bouche;souffle de chocolate||legendary:banquete real;filete madurado||krillion:festin krillion',
      'common:pizza;burger;pates;riz;pain;pomme;banane;fromage;oeuf;poulet||uncommon:sushi;tacos;curry;ramen;paella;lasagnes;nouilles;soupe;salade;steak||schoolar:risotto;couscous;tikka masala;pho;raviolis;falafel;gnocchis||rare:bouillabaisse;coq au vin;boeuf wellington;croque en bouche;souffle au chocolat||legendary:banquet royal;steak mature||krillion:festin krillion'),
    countryA: P(
      'common:china;india;canada;australia;russia;argentina;colombia;kenya||uncommon:ethiopia;tanzania;uganda;angola;bolivia;costa rica;guatemala;panama||schoolar:slovakia;slovenia;croatia;serbia;romania;bulgaria;latvia;moldova||rare:equatorial guinea;papua new guinea;micronesia;polynesia;mauritania;mozambique;madagascar;botswana||legendary:antigua and barbuda;bosnia and herzegovina||krillion:krillandia',
      'common:china;india;canada;australia;rusia;argentina;colombia;kenia||uncommon:etiopia;tanzania;uganda;angola;bolivia;costa rica;guatemala;panama||schoolar:eslovaquia;eslovenia;croacia;serbia;rumania;bulgaria;letonia;moldavia||rare:guinea ecuatorial;papua nueva guinea;micronesia;polinesia;mauritania;mozambique;madagascar;botsuana||legendary:antigua y barbuda;bosnia y herzegovina||krillion:krillandia',
      'common:chine;inde;canada;australie;russie;argentine;colombie;kenya||uncommon:ethiopie;tanzanie;ouganda;angola;bolivie;costa rica;guatemala;panama||schoolar:slovaquie;slovenie;croatie;serbie;roumanie;bulgarie;lettonie;moldavie||rare:guinee equatoriale;papouasie nouvelle guinee;micronesie;polynesie;mauritanie;mozambique;madagascar;botswana||legendary:antigua et barbuda;bosnie herzegovine||krillion:krillandie'),
    shapeSides: P(
      'common:square;triangle;rectangle;pentagon;hexagon;diamond;star;rhombus;trapezoid;octagon||uncommon:heptagon;nonagon;decagon;parallelogram;kite;quadrilateral;polygon;cube||schoolar:hendecagon;dodecagon;icosagon;megagon;tetrahedron||rare:myriagon;apeirogon;googolgon;hypercube||legendary:perfect polygon;infinite-sided shape||krillion:krillion prism',
      'common:cuadrado;triangulo;rectangulo;pentagono;hexagono;rombo;estrella;romboide;trapecio;octogono||uncommon:heptagono;nonagono;decagono;paralelogramo;cometa;cuadrilatero;poligono;cubo||schoolar:endecagono;dodecagono;icosagono;megagono;tetraedro||rare:miriagono;apeirogono;gugolagono;hipercubo||legendary:poligono perfecto;forma de infinitos lados||krillion:prisma krillion',
      'common:carre;triangle;rectangle;pentagone;hexagone;losange;etoile;rhombe;trapeze;octogone||uncommon:heptagone;nonagone;decagone;parallelogramme;cerf-volant;quadrilatere;polygone;cube||schoolar:hendecagone;dodecagone;icosagone;megagone;tetraedre||rare:myriagone;apeirogone;gogolgone;hypercube||legendary:polygone parfait;forme a cotes infinis||krillion:prisme krillion'),
    scienceField: P(
      'common:biology;chemistry;physics;math;astronomy;geology;medicine;geography;history;computer science||uncommon:zoology;botany;ecology;genetics;psychology;engineering;archaeology;meteorology||schoolar:astrophysics;biochemistry;neuroscience;microbiology;oceanography;paleontology;quantum physics||rare:epigenetics;cryogenics;cosmology;seismology;mycology;entomology;virology||legendary:theoretical physics;molecular biology||krillion:krillionology',
      'common:biologia;quimica;fisica;matematicas;astronomia;geologia;medicina;geografia;historia;informatica||uncommon:zoologia;botanica;ecologia;genetica;psicologia;ingenieria;arqueologia;meteorologia||schoolar:astrofisica;bioquimica;neurociencia;microbiologia;oceanografia;paleontologia;fisica cuantica||rare:epigenetica;criogenia;cosmologia;sismologia;micologia;entomologia;virologia||legendary:fisica teorica;biologia molecular||krillion:krillologia',
      'common:biologie;chimie;physique;maths;astronomie;geologie;medecine;geographie;histoire;informatique||uncommon:zoologie;botanique;ecologie;genetique;psychologie;ingenierie;archeologie;meteorologie||schoolar:astrophysique;biochimie;neurosciences;microbiologie;oceanographie;paleontologie;physique quantique||rare:epigenetique;cryogenie;cosmologie;sismologie;mycologie;entomologie;virologie||legendary:physique theorique;biologie moleculaire||krillion:krillologie'),
    phoneFeature: P(
      'common:camera;screen;battery;speaker;microphone;button;flashlight;clock;maps;calculator||uncommon:bluetooth;wifi;fingerprint sensor;face unlock;gps;vibration;headphone jack;usb port||schoolar:nfc;gyroscope;accelerometer;barometer;lidar;oled display||rare:satellite messaging;thermal camera;foldable screen;under-display camera||legendary:quantum chip;hologram projector||krillion:krillion sensor',
      'common:camara;pantalla;bateria;altavoz;microfono;boton;linterna;reloj;mapas;calculadora||uncommon:bluetooth;wifi;huella dactilar;desbloqueo facial;gps;vibracion;entrada de auriculares;puerto usb||schoolar:nfc;giroscopio;acelerometro;barometro;lidar;pantalla oled||rare:mensajeria por satelite;camara termica;pantalla plegable;camara bajo pantalla||legendary:chip cuantico;proyector de hologramas||krillion:sensor krillion',
      'common:appareil photo;ecran;batterie;haut-parleur;micro;bouton;lampe torche;horloge;cartes;calculatrice||uncommon:bluetooth;wifi;capteur d empreinte;deverrouillage facial;gps;vibration;prise casque;port usb||schoolar:nfc;gyroscope;accelerometre;barometre;lidar;ecran oled||rare:messagerie satellite;camera thermique;ecran pliable;camera sous ecran||legendary:puce quantique;projecteur d hologrammes||krillion:capteur krillion'),
    rolls: P(
      'common:ball;wheel;marble;rock;coin;tire;carpet;dice;barrel;bottle||uncommon:boulder;log;can;cylinder;snowball;skateboard;bicycle;tank||schoolar:hoop;roller;scroll;ball bearing;wheelchair||rare:thunder egg;rolling pin;steamroller;conveyor belt||legendary:boulder of sisyphus;planet||krillion:krillion ball',
      'common:pelota;rueda;canica;roca;moneda;neumatico;alfombra;dado;barril;botella||uncommon:pedrusco;tronco;lata;cilindro;bola de nieve;monopatin;bicicleta;tanque||schoolar:aro;rodillo;pergamino;rodamiento;silla de ruedas||rare:huevo de trueno;rodillo de cocina;apisonadora;cinta transportadora||legendary:roca de sisifo;planeta||krillion:bola krillion',
      'common:balle;roue;bille;rocher;piece;pneu;tapis;de;tonneau;bouteille||uncommon:rocher;buche;canette;cylindre;boule de neige;skateboard;velo;char||schoolar:cerceau;rouleau;parchemin;roulement;fauteuil roulant||rare:oeuf de tonnerre;rouleau a patisserie;rouleau compresseur;tapis roulant||legendary:rocher de sisyphe;planete||krillion:balle krillion'),
    tree: P(
      'common:oak;pine;apple;maple;birch;willow;palm;cherry;pear;fig||uncommon:cedar;spruce;fir;redwood;sequoia;cypress;beech;ash;elm;poplar||schoolar:baobab;banyan;eucalyptus;jacaranda;magnolia;mangrove;acacia||rare:ginkgo;monkey puzzle tree;dragon blood tree;joshua tree;bristlecone pine||legendary:hyperion;methuselah||krillion:krillion tree',
      'common:roble;pino;manzano;arce;abedul;sauce;palmera;cerezo;peral;higuera||uncommon:cedro;abeto;picea;secuoya;cipres;haya;fresno;olmo;alamo;tejo||schoolar:baobab;banyan;eucalipto;jacaranda;magnolia;mangle;acacia||rare:ginkgo;araucaria;drago;arbol de joshua;pino longevo||legendary:hyperion;matusalen||krillion:arbol krillion',
      'common:chene;pin;pommier;erable;bouleau;saule;palmier;cerisier;poirier;figuier||uncommon:cedre;epicea;sapin;sequoia;cypres;hetre;frene;orme;peuplier;if||schoolar:baobab;banian;eucalyptus;jacaranda;magnolia;paletuvier;acacia||rare:ginkgo;araucaria;arbre du dragon;arbre de josue;pin bristlecone||legendary:hyperion;methuselah||krillion:arbre krillion'),
    drinkCan: P(
      'common:cola;soda;lemonade;beer;iced tea;energy drink;tomato juice;orange soda;ginger ale;root beer||uncommon:sparkling water;cold brew;kombucha;cider;malt drink;cream soda;pineapple juice||schoolar:espresso;tonic water;club soda;ginger beer;mate||rare:barley tea;ramune;kvass;tepache||legendary:vintage champagne;krillion soda||krillion:krillion fizz',
      'common:cola;refresco;limonada;cerveza;te helado;bebida energetica;jugo de tomate;naranjada;ginger ale;root beer||uncommon:agua con gas;cafe frio;kombucha;sidra;bebida de malta;cream soda;jugo de pina||schoolar:espresso;agua tonica;club soda;cerveza de jengibre;mate||rare:te de cebada;ramune;kvass;tepache||legendary:champan vintage;soda krillion||krillion:krillion fizz',
      'common:cola;soda;limonade;biere;the glace;boisson energetique;jus de tomate;orangeade;ginger ale;root beer||uncommon:eau gazeuse;cafe froid;kombucha;cidre;boisson malt;cream soda;jus d ananas||schoolar:espresso;eau tonique;club soda;biere de gingembre;mate||rare:the d orge;ramune;kvass;tepache||legendary:champagne millesime;soda krillion||krillion:krillion fizz'),
    oneName: P(
      'common:madonna;beyonce;rihanna;shakira;adele;cher;sting;bono;eminem;usher||uncommon:zendaya;lorde;seal;pink;tupac;drake;prince;bowie||schoolar:plato;aristotle;socrates;homer;virgil;confucius||rare:mozart;beethoven;michelangelo;raphael;leonardo||legendary:napoleon;cleopatra;charlemagne||krillion:krillion star',
      'common:madonna;beyonce;rihanna;shakira;adele;cher;sting;bono;eminem;usher||uncommon:zendaya;lorde;seal;pink;tupac;drake;prince;bowie||schoolar:platon;aristoteles;socrates;homero;virgilio;confucio||rare:mozart;beethoven;miguel angel;rafael;leonardo||legendary:napoleon;cleopatra;carlomagno||krillion:estrella krillion',
      'common:madonna;beyonce;rihanna;shakira;adele;cher;sting;bono;eminem;usher||uncommon:zendaya;lorde;seal;pink;tupac;drake;prince;bowie||schoolar:platon;aristote;socrate;homere;virgile;confucius||rare:mozart;beethoven;michel-ange;raphael;leonard||legendary:napoleon;cleopatre;charlemagne||krillion:star krillion')
  };

  /* A few answers carry a written accent the matching does not care about but
     a player's eye does.  Keyed by the normalised form, applied at parse. */
  const PRETTY = {
    en: {},
    es: {
      "abalon": "abalón",
      "afotico": "afótico",
      "alegria profunda": "alegría profunda",
      "ambar": "ámbar",
      "anemona": "anémona",
      "anfora dorada": "ánfora dorada",
      "archipielago": "archipiélago",
      "atlantida": "Atlántida",
      "atolon": "atolón",
      "atun": "atún",
      "atun rojo": "atún rojo",
      "ballena caida": "ballena caída",
      "banador": "bañador",
      "bergantin": "bergantín",
      "bermellon": "bermellón",
      "caliz": "cáliz",
      "camara ambar": "cámara ámbar",
      "camiseta termica": "camiseta térmica",
      "canto profundo": "el canto profundo",
      "carmesi": "carmesí",
      "catamaran": "catamarán",
      "ceruleo": "cerúleo",
      "cian": "cián",
      "ciclon": "ciclón",
      "ciudad perdida": "ciudad pérdida",
      "clic de delfin": "clic de delfín",
      "cliper": "clíper",
      "corazon": "corazón",
      "corazon krillion": "corazón krillion",
      "delfin": "delfín",
      "dispersion profunda": "dispersión profunda",
      "doblon": "doblón",
      "dpv": "DPV",
      "efimera": "efímera",
      "euforico": "eufórico",
      "extrano": "extraño",
      "fanerogama": "fanerógama",
      "farallon": "farallón",
      "fletan": "fletán",
      "fosil viviente": "fósil viviente",
      "frio": "frío",
      "gran tiburon blanco": "gran tiburón blanco",
      "helice": "hélice",
      "herculeo": "hercúleo",
      "hexagono": "hexágono",
      "hipoxico": "hipóxico",
      "holandes errante": "holandés errante",
      "huracan": "huracán",
      "idolo": "ídolo",
      "indigo": "índigo",
      "ingravido": "ingrávido",
      "libelula": "libélula",
      "libelula damisela": "libélula damisela",
      "limon": "limón",
      "linea": "línea",
      "linea de costa": "línea de costa",
      "llamada del leviatan": "llamada del leviatán",
      "manati": "manatí",
      "marlin azul": "marlín azul",
      "marron": "marrón",
      "mascara": "máscara",
      "megalodon": "megalodón",
      "mejillon": "mejillón",
      "microscopico": "microscópico",
      "minusculo": "minúsculo",
      "monzon": "monzón",
      "nodulo de manganeso": "nódulo de manganeso",
      "ojo del tifon": "ojo del tifón",
      "pelagico": "pelágico",
      "peninsula": "península",
      "peon de marfil": "peón de marfil",
      "pequeno": "pequeño",
      "pez angel": "pez ángel",
      "pez escorpion": "pez escorpión",
      "pez leon": "pez león",
      "pez mandarin": "pez mandarín",
      "pitido de hidrofono": "pitido de hidrófono",
      "plecoptero": "plecóptero",
      "presion": "presión",
      "quimiosintesis": "quimiosíntesis",
      "quironomido": "quironómido",
      "remora": "rémora",
      "salmon": "salmón",
      "subduccion": "subducción",
      "tamano leviatan": "tamaño leviatán",
      "tiburon": "tiburón",
      "tiburon erizado": "tiburón erizado",
      "tifon": "tifón",
      "titanic": "Titanic",
      "toro de atun rojo": "toro de atún rojo",
      "trimaran": "trimarán",
      "zona de medianoche": "la zona de medianoche",
      "zona hadal": "la zona hadal"
    },
    fr: {
      "0": "zéro",
      "amphore d or": "amphore d’or",
      "anemone": "anémone",
      "appel du leviathan": "appel du Léviathan",
      "atlantide": "Atlantide",
      "bigarrade geante": "bigarrade géante",
      "bois flotte": "bois flotté",
      "bouee": "bouée",
      "brise glace": "brise-glace",
      "calmar geant": "calmar géant",
      "camee de corail": "camée de corail",
      "canoe": "canoë",
      "casier a crabes": "casier à crabes",
      "ceruleen": "céruléen",
      "chambre d ambre": "chambre d’ambre",
      "chant profond": "le chant profond",
      "chaussons de recif": "chaussons de récif",
      "chene de mer": "chêne de mer",
      "chimere": "chimère",
      "chimiosynthese": "chimiosynthèse",
      "choeur krillion": "chœur krillion",
      "cite perdue": "cité perdue",
      "claquement d alfee": "claquement d’alfee",
      "coelacanthe": "cœlacanthe",
      "coeur": "cœur",
      "coeur krillion": "cœur krillion",
      "coleoptere": "coléoptère",
      "combinaison experimentale": "combinaison expérimentale",
      "combinaison seche": "combinaison sèche",
      "concretion de manganese": "concrétion de manganèse",
      "cone": "cône",
      "cote": "côte",
      "craquement de recif": "craquement de récif",
      "cris de goeland": "cris de goéland",
      "demanta": "Démanta",
      "deriver": "dériver",
      "desoriente": "désorienté",
      "detecteur": "détecteur",
      "discoide": "discoïde",
      "dix neuf": "dix-neuf",
      "dodecaedre": "dodécaèdre",
      "ecarlate": "écarlate",
      "echelle krillion": "échelle krillion",
      "echolocaliser": "écholocaliser",
      "eclabousser": "éclabousser",
      "ecrasant": "écrasant",
      "ecrevisse": "écrevisse",
      "ecume": "écume",
      "eglefin": "églefin",
      "emeraude": "émeraude",
      "enorme": "énorme",
      "epais": "épais",
      "ephemere": "éphémère",
      "essouffle": "essoufflé",
      "etoile": "étoile",
      "etoile de mer": "étoile de mer",
      "etrange": "étrange",
      "eventail": "éventail",
      "excite": "excité",
      "fatigue": "fatigué",
      "fleche": "flèche",
      "fletan": "flétan",
      "fumee de mer": "fumée de mer",
      "gemissement": "gémissement",
      "goelette": "goélette",
      "helice": "hélice",
      "huitre": "huître",
      "ile": "île",
      "ile krillion": "île krillion",
      "illimite": "illimité",
      "ilot": "îlot",
      "kelp geant": "kelp géant",
      "largeur de la planete": "largeur de la planète",
      "leopard de mer": "léopard de mer",
      "leviator": "Léviator",
      "maelstrom": "maelström",
      "mahe mahe": "mahe-mahe",
      "maree": "marée",
      "meduse": "méduse",
      "megalodon": "mégalodon",
      "mont sous marin": "mont sous-marin",
      "mouille": "mouillé",
      "murene": "murène",
      "nepe": "nèpe",
      "oeil du typhon": "œil du typhon",
      "oeufs": "œufs",
      "oeufs de krillion": "œufs de krillion",
      "ordinateur de plongee": "ordinateur de plongée",
      "paraboloide": "paraboloïde",
      "pelagique": "pélagique",
      "peninsule": "péninsule",
      "piece": "pièce",
      "piece byzantine": "pièce byzantine",
      "piion d ivoire": "piion d’ivoire",
      "ping d hydrophone": "ping d’hydrophone",
      "pou d eau": "pou d’eau",
      "profondement calme": "profondément calme",
      "punaise d eau": "punaise d’eau",
      "ramen d algue": "ramen d’algue",
      "rancon du roi": "rançon du roi",
      "recif": "récif",
      "regenerer": "régénérer",
      "remora": "rémora",
      "rugissement de tempete": "rugissement de tempête",
      "sabliere": "sablière",
      "scorpion d eau": "scorpion d’eau",
      "sous marin": "sous-marin",
      "sphere": "sphère",
      "sphere parfaite": "sphère parfaite",
      "stupefait": "stupéfait",
      "taille leviathan": "taille léviathan",
      "tempete": "tempête",
      "tempete du siecle": "tempête du siècle",
      "thule": "Thulé",
      "tison d or": "tison d’or",
      "titanic": "Titanic",
      "trichoptere": "trichoptère",
      "vague scelerate": "vague scélérate",
      "vaisseau fantome": "vaisseau fantôme",
      "vasiere": "vasière",
      "velage de glace": "vêlage de glace",
      "vent arriere": "vent arrière",
      "zone de minuit": "la zone de minuit",
      "zone hadale": "la zone hadale",
      "zostere": "zostère"
    }
  };
  /* Pools are parsed once, at load, into {rarity: [answer, ...]} with every
     accepted spelling already keyed.  A malformed tier reads as empty rather
     than throwing, because a bad line must never break the table. */
  const parsePool = (blob, locale) => {
    const out = {};
    const pretty = PRETTY[locale] || {};
    for (const token of RARITY_KEYS) out[token] = [];
    for (const tier of String(blob || '').split('||')) {
      const at = tier.indexOf(':');
      if (at < 0) continue;
      const rarity = tier.slice(0, at).trim();
      if (!Object.prototype.hasOwnProperty.call(out, rarity)) continue;
      const words = tier.slice(at + 1).split(';').map((w) => w.trim()).filter(Boolean);
      for (const raw of words) {
        const key = wordKey(raw);
        if (!key) continue;
        if (out[rarity].some((entry) => entry.key === key)) continue;
        out[rarity].push({ key: key, raw: pretty[key] || raw, keys: keyForms(raw).concat(keyForms(key)) });
      }
    }
    /* One answer, one shelf.  If a word was authored in two tiers it lives in
       the rarest of them, so the grading and the listing never disagree. */
    const seen = [];
    for (const rarity of RARITY_KEYS.slice().reverse()) {
      out[rarity] = out[rarity].filter((entry) => {
        if (seen.includes(entry.key)) return false;
        seen.push(entry.key);
        return true;
      });
    }
    return out;
  };
  /* Parsed once per pool and tongue; the shape is { rarity: [answer] }. */
  const POOLS = {};
  for (const id of Object.keys(RAW_POOLS)) {
    POOLS[id] = {};
    for (const locale of ['en', 'es', 'fr']) POOLS[id][locale] = parsePool(RAW_POOLS[id][locale], locale);
  }
  /* v19-98: ten topics Dani approved, real things only.  One line per answer:
     tier|en=other spellings|es|fr|tags.  A "?" line is a question; its tag says
     which answers really fit it (* = the whole pool), "-" = no such answer in
     that tongue.  The Jokers are the 150 official ones, named as in the game. */
  const TOPIC_DATA = `
@flyingBug
? c *|Name a bug that can fly|Nombra un bicho que pueda volar|Nomme un insecte qui peut voler
? u k|Which beetle can open its wings and fly?|¿Qué escarabajo puede abrir las alas y volar?|Quel coléoptère peut ouvrir ses ailes et voler ?
? r w|Name a flying insect that grows up underwater|Nombra un insecto volador que crece bajo el agua|Nomme un insecte volant qui grandit sous l’eau
? c b|Name a flying insect that can bite or sting you|Nombra un insecto volador que te puede picar|Nomme un insecte volant qui peut te piquer
? u c|Which flying insect lives in a colony with a queen?|¿Qué insecto volador vive en una colonia con reina?|Quel insecte volant vit en colonie avec une reine ?
? l m|Name one exact kind of butterfly or moth|Nombra un tipo concreto de mariposa o polilla|Nomme une espèce précise de papillon
c bee=honeybee=honey bee|abeja=abeja melífera=aveja|abeille=abeille domestique=abeile|b c
c butterfly=buterfly|mariposa|papillon=papillon de jour=papilon|
c fly=housefly=house fly|mosca=mosca común|mouche=mouche domestique|
c mosquito=mosquitoe|mosquito=zancudo|moustique|w b
c ladybug=ladybird=lady bug|mariquita=catarina=vaquita de san antonio|coccinelle=bête à bon dieu=coccinele|k
c wasp=yellowjacket=yellow jacket=paper wasp|avispa=abispa|guêpe=guepe|b c
u moth|polilla=palomilla|papillon de nuit|
u dragonfly=dragon fly|libélula|libellule=libelule|w
u bumblebee=bumble bee|abejorro=avejorro|bourdon|b c
u firefly=lightning bug=fire fly|luciérnaga=luciernaga|luciole=lampyre|k
u hornet=giant hornet|avispón=avispon|frelon=frelon asiatique|b c
u grasshopper=grass hopper|saltamontes|sauterelle=criquet|
u locust|langosta=langosta migratoria|criquet pèlerin=locuste|
u beetle=beatle|escarabajo|scarabée=coléoptère=scarabé|k
u flying ant=winged ant|hormiga voladora=hormiga alada|fourmi volante=fourmi ailée|c
u cicada|cigarra=chicharra|cigale|
u gnat=fungus gnat|mosquito del mantillo=jején|moucheron|
s damselfly=damsel fly|caballito del diablo|demoiselle|w
s mayfly=may fly|efímera=efemera|éphémère=ephemere|w
s horsefly=horse fly|tábano=tabano|taon|b
s midge=biting midge|cínife|cératopogon|w b
s black fly=blackfly|mosca negra=simúlido|mouche noire=simulie|w b
s praying mantis=mantis=preying mantis|mantis=mantis religiosa=santateresa|mante=mante religieuse|
s stag beetle|ciervo volante=escarabajo ciervo|lucane=lucane cerf-volant|k
s dung beetle|escarabajo pelotero|bousier|k
s crane fly=daddy longlegs fly|típula=tipula|tipule|
s hoverfly=hover fly=flower fly|sírfido=mosca de las flores|syrphe|
s termite=winged termite|termita=termita alada|termite=termite ailé|c
s lacewing=green lacewing|crisopa|chrysope|
s stink bug=shield bug|chinche hedionda=chinche verde|punaise=punaise verte|
s cockchafer=may bug=maybug=june bug|escarabajo sanjuanero=melolonta|hanneton|k
r caddisfly=caddis fly|frigánea=tricóptero|phrygane=trichoptère|w
r stonefly=stone fly|plecóptero=perla|perle=plécoptère|w
r alderfly=alder fly|sialis=mosca del aliso|sialis=mouche de l'aulne|w
r tsetse fly=tsetse|mosca tsetsé=tsetse|mouche tsé-tsé=tsetse|b
r robber fly=assassin fly|mosca asesina=asílido|asile=mouche asilide|
r carpenter bee|abeja carpintera|abeille charpentière=xylocope|b
r scorpionfly=scorpion fly|mosca escorpión|mouche scorpion=panorpe|
r rhinoceros beetle=rhino beetle|escarabajo rinoceronte|scarabée rhinocéros|k
r jewel beetle|escarabajo joya=bupréstido|bupreste|k
r click beetle|escarabajo de resorte=elatérido|taupin|k
r longhorn beetle=longhorned beetle|escarabajo longicornio=longicornio|longicorne=capricorne|k
r diving beetle=water beetle=great diving beetle|escarabajo buceador=ditisco|dytique|k w
r monarch=monarch butterfly|mariposa monarca=monarca|monarque=papillon monarque|m
r swallowtail=swallowtail butterfly|macaón=mariposa cola de golondrina|machaon|m
r painted lady|vanesa de los cardos=cardera|belle-dame=vanesse des chardons|m
r peacock butterfly|mariposa pavo real|paon du jour|m
r red admiral|almirante rojo=vulcana=numerada|vulcain|m
r cabbage white=cabbage butterfly|mariposa de la col=blanca de la col|piéride du chou=piéride|m
l blue morpho=morpho|morfo azul=morpho azul=morpho|morpho bleu=morpho|m
l hercules beetle|escarabajo hércules|scarabée hercule=dynaste hercule|k
l goliath beetle|escarabajo goliat|goliath=scarabée goliath|k
l atlas moth|mariposa atlas=polilla atlas|bombyx atlas=papillon atlas|m
l luna moth|polilla luna=mariposa luna|papillon lune|m
l emperor moth|pavón nocturno=pequeño pavón|petit paon de nuit=paon de nuit|m
l hawk moth=hawkmoth=sphinx moth=hummingbird hawk-moth|esfinge=polilla esfinge=esfinge colibrí|sphinx=sphinx colibri=moro-sphinx|m
k death's-head hawkmoth=death head hawk moth=deaths head moth|esfinge de la calavera=polilla de la muerte=mariposa de la muerte|sphinx tête de mort|m
k tarantula hawk=tarantula hawk wasp|avispa caza tarántulas=avispa halcón de las tarántulas|guêpe pepsis=pepsis|b
k birdwing=queen alexandra's birdwing=birdwing butterfly|alas de pájaro=mariposa alas de pájaro de la reina alejandra|ornithoptère=ornithoptère de la reine alexandra|m
@shapeShift
? c *|Name something that changes shape as it grows up|Nombra algo que cambia de forma al crecer|Nomme quelque chose qui change de forme en grandissant
? u p|Which insect turns into a pupa before it is an adult?|¿Qué insecto pasa por pupa antes de ser adulto?|Quel insecte devient une nymphe avant d’être adulte ?
? r s|Name a sea animal whose baby looks nothing like its parents|Nombra un animal marino cuya cría no se parece nada a sus padres|Nomme un animal marin dont le petit ne ressemble pas du tout à ses parents
? u g|Which animal starts life with gills and later breathes air?|¿Qué animal nace con branquias y luego respira aire?|Quel animal naît avec des branchies puis respire à l’air libre ?
? l f|Name a fish whose body really transforms as it grows|Nombra un pez cuyo cuerpo se transforma de verdad al crecer|Nomme un poisson dont le corps se transforme vraiment en grandissant
c butterfly=caterpillar=buterfly|mariposa=oruga|papillon=chenille=papilon|p
c frog=tadpole|rana=renacuajo|grenouille=têtard=grenouile|g
c moth=silkworm=silk moth|polilla=gusano de seda|papillon de nuit=ver à soie|p
c toad|sapo|crapaud|g
c ladybug=ladybird|mariquita=catarina|coccinelle=coccinele|p
c bee=honeybee=bumblebee|abeja=abejorro=aveja|abeille=bourdon=abeile|p
c fly=housefly=maggot=fruit fly|mosca=mosca de la fruta=larva de mosca|mouche=asticot=drosophile|p
c ant|hormiga=ormiga|fourmi|p
c beetle=stag beetle=dung beetle=beatle|escarabajo=ciervo volante|scarabée=coléoptère=lucane|p
c mosquito=mosquitoe|mosquito=zancudo|moustique|p
u wasp=hornet|avispa=avispón|guêpe=frelon|p
u dragonfly=dragon fly|libélula|libellule|g
u jellyfish=jelly fish|medusa|méduse|s
u starfish=sea star|estrella de mar|étoile de mer|s
u crab|cangrejo|crabe|s
u lobster|bogavante=langosta|homard=langouste|s
u shrimp=prawn|gamba=camarón=langostino|crevette|s
u mushroom=toadstool|seta=hongo=champiñón|champignon|
u dandelion=dandylion|diente de león|pissenlit|
u sunflower|girasol|tournesol|
u oak tree=oak=acorn|roble=bellota|chêne=gland|
u fern|helecho|fougère|
s salamander|salamandra|salamandre|g
s newt|tritón=triton|triton|g
s flea|pulga|puce|p
s firefly=lightning bug|luciérnaga|luciole|p
s damselfly|caballito del diablo|demoiselle|g
s mayfly|efímera|éphémère|g
s sea urchin=urchin|erizo de mar|oursin|s
s oyster|ostra|huître=huitre|s
s mussel|mejillón=mejillon|moule|s
s clam|almeja|palourde|s
s coral|coral|corail|s
s eel=european eel|anguila|anguille|f s
s flounder|platija=lenguado europeo|flet|f s
s sole|lenguado|sole|f s
s flatfish=flat fish|pez plano|poisson plat|f s
s halibut|fletán=halibut|flétan|f s
s salmon|salmón|saumon|f
r plaice|solla=platija|plie=carrelet|f s
r turbot|rodaballo|turbot|f s
r lacewing=antlion=ant lion|crisopa=hormiga león|chrysope=fourmilion|p
r caddisfly|frigánea=tricóptero|phrygane=trichoptère|p
r barnacle|percebe=bálano|balane=pouce-pied=bernacle|s
r sea cucumber|pepino de mar|concombre de mer=holothurie|s
r krill|kril=krill|krill|s
r sea snail=limpet|caracol de mar=lapa|escargot de mer=patelle|s
r bullfrog=tree frog|rana toro=rana arborícola|grenouille taureau=rainette|g
l lamprey=sea lamprey|lamprea|lamproie|f s
l conger eel=conger|congrio|congre|f s
l tarpon|tarpón=sábalo real|tarpon|f s
l ocean sunfish=mola mola=sunfish|pez luna=mola mola|poisson-lune=môle=mola mola|f s
l sea squirt=tunicate|ascidia=tunicado|ascidie=tunicier|s
k moray eel=moray|morena|murène|f s
@nightAnimal
? c *|Name an animal that is awake at night|Nombra un animal que está despierto de noche|Nomme un animal qui est éveillé la nuit
? u b|Name a bird that is active in the dark|Nombra un ave que está activa en la oscuridad|Nomme un oiseau actif dans le noir
? r m|Which night animal carries its babies in a pouch?|¿Qué animal nocturno lleva a sus crías en una bolsa?|Quel animal nocturne porte ses petits dans une poche ?
? c h|Name a night animal small enough to sit in your hand|Nombra un animal nocturno que te quepa en la mano|Nomme un animal nocturne qui tient dans ta main
? s a|Name a night animal that lives in the wild in Africa|Nombra un animal nocturno que viva salvaje en África|Nomme un animal nocturne qui vit à l’état sauvage en Afrique
c owl|búho=buho=lechuza|hibou=chouette|b a
c bat|murciélago=murcielago|chauve-souris=chauve souris|h a
c hedgehog=hedge hog|erizo|hérisson=herisson|h a
c raccoon=racoon|mapache|raton laveur|
c mouse=mice=house mouse|ratón=raton|souris|h a
c rat|rata|rat|a
c moth|polilla=palomilla|papillon de nuit|h a
c hamster=hampster|hámster=hamster|hamster|h
u firefly=lightning bug=fireflies|luciérnaga|luciole|h
u badger|tejón=tejon|blaireau|
u fox=red fox|zorro=zorro rojo|renard=renard roux|a
u gecko=geko|gecko=salamanquesa=perenquén|gecko=tarente|h a
u cricket|grillo|grillon|h a
u cockroach=roach|cucaracha|cafard=blatte=cancrelat|h a
u koala|koala|koala|m
u skunk|mofeta=zorrillo|moufette=mouffette|
u leopard|leopardo|léopard|a
u hyena=spotted hyena=hiena|hiena|hyène=hyene|a
u scorpion|escorpión=alacrán|scorpion|h a
u tarantula|tarántula|tarentule=mygale|h a
u beaver|castor|castor|
u toad=common toad|sapo|crapaud|h a
u barn owl|lechuza común=lechuza blanca|effraie=chouette effraie=effraie des clochers|b a
u porcupine=crested porcupine|puercoespín=puerco espín|porc-épic=porc épic|a
s opossum=virginia opossum|zarigüeya=zarigueya=tlacuache|opossum=sarigue|m
s possum=brushtail possum|falangero=pósum|phalanger=possum|m
s wombat|wombat=uombat|wombat|m
s tasmanian devil|demonio de tasmania=diablo de tasmania|diable de tasmanie|m
s sugar glider|petauro del azúcar=petauro|phalanger volant=pétaure|m h
s armadillo|armadillo=tatú|tatou|
s aardvark=ardvark|cerdo hormiguero=oricteropo|oryctérope=oryctérope du cap|a
s hippopotamus=hippo|hipopótamo=hipopotamo|hippopotame|a
s crocodile=nile crocodile|cocodrilo=crocodrilo|crocodile|a
s kiwi=kiwi bird|kiwi|kiwi|b
s chinchilla|chinchilla|chinchilla|
s flying squirrel|ardilla voladora|écureuil volant=polatouche|h
s dormouse|lirón=liron|loir=lérot|h
s fruit bat=flying fox|zorro volador=murciélago de la fruta|roussette=renard volant|a
s vampire bat|vampiro=murciélago vampiro|vampire=chauve-souris vampire|h
s eagle owl|búho real|grand-duc=hibou grand-duc|b
s tawny owl|cárabo=cárabo común|chouette hulotte=hulotte|b
r nightjar|chotacabras|engoulevent|b a h
r bush baby=bushbaby=galago|gálago=galago|galago|a h
r slow loris=loris|loris perezoso=loris|loris lent=loris|
r pangolin|pangolín=pangolin|pangolin|a
r tarsier|tarsero=tarsio|tarsier|h
r ocelot|ocelote|ocelot|
r civet=african civet|civeta|civette|a
r genet|gineta=jineta|genette|a
r jerboa|jerbo|gerboise|h a
r tapir|tapir=danta|tapir|
r platypus|ornitorrinco|ornithorynque|
r night heron|martinete|bihoreau=bihoreau gris|b a
r owl monkey=night monkey|mono nocturno=mico nocturno|singe de nuit=douroucouli|
r stone-curlew=stone curlew=thick-knee|alcaraván|oedicnème|b a
r woodcock|chocha perdiz=becada|bécasse=bécasse des bois|b
l aye-aye=aye aye=ayeaye|aye-aye|aye-aye|a
l kakapo=owl parrot|kakapo=kakapú|kakapo=strigops|b
l frogmouth=tawny frogmouth|podargo|podarge|b
l bilby=greater bilby|bilby=bandicut conejo|bilby=grand bilby|m
l quoll|cuol=quoll|chat marsupial=quoll|m
l kinkajou|kinkajú=kinkajou|kinkajou|
l binturong=bearcat|binturong=manturón|binturong|
k potoo|nictibio=urutaú|ibijau=nyctibius|b
k oilbird|guácharo|guacharo|b
k bettong=potoroo|bettong=potoroo=canguro rata|bettong=potoroo=kangourou-rat|m
k aardwolf|lobo de tierra=proteles|protèle|a
c cat=house cat|gato=gato doméstico|chat=chat domestique|
u lion|león=leon|lion|a
u wolf=wolves=gray wolf=grey wolf|lobo|loup|
u spider|araña=arana|araignée|h a
@balatroJoker
? c *|Name a Joker from Balatro|Nombra un comodín de Balatro|Nomme un joker de Balatro
? u e|Which Balatro Joker can earn you money?|¿Qué comodín de Balatro te puede dar dinero?|Quel joker de Balatro peut te rapporter de l’argent ?
? r r|Which Balatro Joker retriggers cards?|¿Qué comodín de Balatro reactiva cartas?|Quel joker de Balatro redéclenche des cartes ?
? u f|Name a Balatro Joker that you could eat or drink in real life|Nombra un comodín de Balatro que en la vida real se come o se bebe|Nomme un joker de Balatro qui se mange ou se boit dans la vraie vie
? s x|Which Balatro Joker gives XMult?|¿Qué comodín de Balatro da multi con X?|Quel joker de Balatro donne du multi en X ?
? k l|Name one of the five Legendary Jokers|Nombra uno de los cinco comodines legendarios|Nomme un des cinq jokers légendaires
c Joker|Comodín|Joker|
c Riff-Raff=riff raff|Gentuza=La chusma|Racaille|
u Hiker=hicker|Senderista=Excursionista|Randonneur|
c Swashbuckler|Aventurero|Cape et épée|
c Mad Joker=Mad|Comodín demente=demente|Joker fêlé=fêlé|
c Clever Joker=Clever|Comodín astuto=astuto|Joker futé=futé|
u Spare Trousers|Pantalones de repuesto|Pantalon de rechange|
u Madness|Locura|Folie|x
u Erosion|Erosión|Érosion|
l Perkeo=perko=perkio|Perkeo|Perkeo|l
u Mime|Mimo|Mime|r
r Baseball Card=base ball card|Carta de béisbol|Carte de baseball|x
c Greedy Joker=Greedy|Comodín codicioso=codicioso|Joker avide=avide|
c Lusty Joker=Lusty|Comodín lujurioso=lujurioso|Joker lubrique=lubrique|
c Wrathful Joker=Wrathful|Comodín irascible=irascible|Joker furieux=furieux|
c Gluttonous Joker=Gluttonous|Comodín glotón=glotón|Joker glouton=glouton|
c Jolly Joker=Jolly|Comodín contento=contento=Comodín alegre=alegre|Joker joyeux=joyeux|
c Zany Joker=Zany|Comodín chiflado=chiflado|Joker blagueur=blagueur|
c Crazy Joker=Crazy|Comodín loco=loco|Joker déjanté=déjanté|
c Droll Joker=Droll|Comodín gracioso=gracioso|Joker plaisantin=plaisantin|
c Sly Joker=Sly|Comodín artero=artero|Joker rusé=rusé|
c Wily Joker=Wily|Comodín taimado=taimado|Joker habile=habile|
c Devious Joker=Devious|Comodín ladino=ladino|Joker sournois=sournois|
c Crafty Joker=Crafty|Comodín mañoso=mañoso|Joker roublard=roublard|
c Half Joker=Half|Medio comodín|Demi-joker|
u Joker Stencil=Stencil|Plantilla de comodín|Pochoir de joker=Pochoir de|x
u Four Fingers|Cuatro dedos|Quatre doigts|
c Credit Card|Tarjeta de crédito|Carte de crédit|
u Ceremonial Dagger|Daga ceremonial|Dague de cérémonie|
c Banner|Estandarte|Bannière|
c Mystic Summit|Cumbre mística|Sommet mystique|
u Marble Joker=Marble|Comodín de mármol=de mármol|Joker de marbre=de marbre|
u Loyalty Card|Tarjeta de fidelización=Tarjeta de lealtad|Carte de fidélité|x
c 8 Ball=eight ball=8ball|Bola 8|N° 8|
c Misprint|Error de imprenta=Mala impresión|Erreur d'impression|
u Dusk|Atardecer|Crépuscule|r
c Raised Fist|Puño en alto=Puño elevado|Poing levé|
c Chaos the Clown=chaos clown|Caos el payaso|Chaos le clown|
u Fibonacci=fibonnaci=fibonaci|Fibonacci|Fibonacci|
u Steel Joker=Steel|Comodín de acero=de acero|Joker d'acier=d'acier|x
c Scary Face|Cara aterradora|Figures d'effroi|
c Abstract Joker=Abstract|Comodín abstracto=abstracto|Joker abstrait=abstrait|
c Delayed Gratification|Satisfacción retrasada=Satisfacción demorada|Récompense différée|e
u Hack|Comediante|Imposteur|r
u Pareidolia=paredolia|Pareidolia|Paréidolie|
c Gros Michel=gros michael=gross michel|Banano=Gros Michel|Gros Michel|f
c Even Steven|Pares=El par|Pair gagnant|
c Odd Todd|Nones=El impar|Impair pépère|
c Scholar|Erudito|Érudit|
c Business Card|Tarjeta de presentación|Carte de visite|e
c Supernova|Supernova|Supernova|
c Ride the Bus|Al autobús|Tour en bus|
u Space Joker=Space|Comodín espacial=espacial|Joker de l'espace=de l'espace|
c Egg|Huevo|Œuf|e f
u Burglar|Ladrón|Cambrioleur|
u Blackboard|Pizarrón|Tableau noir|x
c Runner|Corredor|Coureur|
c Ice Cream|Helado|Crème glacée|f
r DNA|ADN|ADN|
c Splash|Salpicadura|Plouf|
c Blue Joker=Blue|Comodín azul=azul|Joker bleu=bleu|
u Sixth Sense|Sexto sentido|Sixième sens|
u Constellation|Constelación|Constellation|x
c Faceless Joker=Faceless|Comodín sin cara=sin cara|Joker sans visage=sans visage|e
c Green Joker=Green|Comodín verde=verde|Joker vert=vert|
c Superposition|Superposición|Superposition|
c To Do List|Lista de tareas=Lista de pendientes|Liste des tâches|e
c Cavendish=cavendich|Cavendish|Cavendish|f x
u Card Sharp|Fullero=Carta filosa|Maître des cartes|x
c Red Card|Tarjeta roja=Carta roja|Carton rouge|
c Square Joker=Square|Comodín cuadriculado=cuadriculado=Comodín cuadrado=cuadrado|Joker carré=carré|
u Séance=seance|Espiritismo|Séance|
u Vampire=vampir|Vampiro|Vampire|x
u Shortcut|Atajo|Raccourci|
u Hologram=holo gram|Holograma|Hologramme|x
r Vagabond|Vagabundo|Vagabond|
r Baron|Barón|Baron|x
u Cloud 9|La 9º puerta|Neuvième ciel|e
u Rocket|Cohete|Fusée|e
r Obelisk|Obelisco|Obélisque|x
u Midas Mask|Máscara de Midas|Masque de Midas|
u Luchador|Luchador|Luchador|
c Photograph|Fotografía|Photographie|x
u Gift Card|Carta de regalo|Carte cadeau|e
u Turtle Bean|Habichuela negra=Frijol negro|Haricot noir|f
c Reserved Parking|Estacionamiento reservado|Place réservée|e
c Mail-In Rebate|Reembolso por correo|Remise par courrier|e
u To the Moon=to moon|Hasta la luna=A la luna|Vers les étoiles|e
c Hallucination|Alucinación|Hallucination|
c Fortune Teller|Adivino|Voyant|
c Juggler|Malabarista|Jongleur|
c Drunkard|Borracho|Ivrogne|
u Stone Joker=Stone|Comodín de piedra=de piedra|Joker de pierre=de pierre|
c Golden Joker=Golden|Comodín dorado=dorado|Joker d'or=d'or|e
u Lucky Cat|Gato de la suerte|Porte-bonheur|x
u Bull|Toro|Bull run|
u Diet Cola|Cola sin azucar=Refresco dietético|Cola zéro|f
u Trading Card|Carta de colección|Carte à collectionner|e
u Flash Card|Carta sorpresa|Carte mémoire|
c Popcorn|Palomitas de maíz|Popcorn|f
r Ancient Joker=Ancient|Comodín antiguo=antiguo|Joker antique=antique|x
u Ramen|Ramen|Ramen|f x
c Walkie Talkie=walky talky|Walkie-talkie|Talkie-walkie|
u Seltzer=selzer|Agua con gas=Refresco|Seltz|r f
u Castle|Castillo|Château|
c Smiley Face|Cara sonriente|Figures souriantes|
r Campfire|Fogata|Feu de camp|x
c Golden Ticket|Billete dorado=Boleto dorado|Ticket d'or|e
u Mr. Bones=mister bones=mr bones|Sr. Huesos|Défaucheuse|
u Acrobat|Acróbata|Acrobate|x
u Sock and Buskin=sock & buskin|Tragicomedia=Tragedia y comedia|Tragicomédie|r
u Troubadour|Trovador|Troubadour|
u Certificate|Certificado|Certificat|
u Smeared Joker=Smeared|Comodín borroso=borroso|Joker barbouillé=barbouillé|
u Throwback|Retro|Rappel|x
c Hanging Chad|Papel perforado|Carte de vote|r
u Rough Gem|Gema en bruto|Gemme brute|e
u Bloodstone|Heliotropo|Pierre de sang|x
u Arrowhead|Punta de flecha|Pointe de flèche|
u Onyx Agate|Ágata ónix|Pierre Onyx|
u Glass Joker=Glass|Comodín de vidrio=de vidrio|Joker de verre=de verre|x
u Showman|Jefe de pista=Director de circo|Maître du jeu|
u Flower Pot|Florero|Pot de fleurs|x
r Blueprint=blue print=bluprint|Plano|Modèle|
r Wee Joker=Wee|Comodín pequeño=pequeño|P'tit joker=P'tit|
u Merry Andy|Loco por el circo=Andy el alegre|Andy le gentil|
u Oops! All 6s=oops all sixes=oops all 6=all 6s|Solo seises|Oups ! Que des 6|
u The Idol|El ídolo|L'idole|x
u Seeing Double|Visión doble|Vision double|x
u Matador|Torero=Matador|Matador|e
r Hit the Road|Al camino|Prendre la route|x
r The Duo|El dúo|Le duo|x
r The Trio|El trío|Le trio|x
r The Family|La familia|La famille|x
r The Order|La orden|L'Ordre|x
r The Tribe|La tribu|La tribu|x
r Stuntman|Doble de riesgo|Cascadeur|
r Invisible Joker=Invisible|Comodín invisible=invisible|Joker invisible=invisible|
r Brainstorm=brain storm|Lluvia de ideas|Remue-méninges|
u Satellite|Satélite|Satellite|e
c Shoot the Moon|Disparo a la luna|Objectif lune|
r Driver's License=driver licence=drivers license=driver's licence|Permiso de conducir=Licencia de conducir|Permis de conduire|x
u Cartomancer|Cartomante|Cartomancien|
u Astronomer|Astrónomo|Astronome|
r Burnt Joker=Burnt|Comodín quemado=quemado|Joker calciné=calciné|
u Bootstraps|Botas|Débrouillardise|
l Canio=caino|Canio|Caino|x l
l Triboulet=tribulet|Triboulet|Triboulet|x l
l Yorick=yorik|Yorick|Yorick|x l
l Chicot|Chicot|Chicot|l
@fromEgg
? c *|Name an animal that hatches from an egg|Nombra un animal que sale de un huevo|Nomme un animal qui sort d’un œuf
? k m|Name one of the few mammals that lay eggs|Nombra uno de los pocos mamíferos que ponen huevos|Nomme un des rares mammifères qui pondent des œufs
? u r|Name a reptile that lays eggs|Nombra un reptil que pone huevos|Nomme un reptile qui pond des œufs
? s n|Which bird hatches from an egg but will never fly?|¿Qué ave sale de un huevo pero nunca volará?|Quel oiseau sort d’un œuf mais ne volera jamais ?
? s w|Name a sea animal that starts out as an egg|Nombra un animal del mar que empieza siendo un huevo|Nomme un animal de la mer qui commence dans un œuf
? r x|Name an extinct animal that laid eggs|Nombra un animal extinto que ponía huevos|Nomme un animal disparu qui pondait des œufs
c chicken=chick=hen=rooster=chiken|gallina=pollito=pollo=gallo|poule=poussin=poulet=coq|
c duck=duckling|pato=patito|canard=caneton|
c turtle=tortoise=turtel|tortuga|tortue|r
c snake=python=cobra|serpiente=culebra=pitón=cobra|serpent=python=cobra|r
c frog=tadpole|rana=renacuajo|grenouille=têtard|
c fish|pez=pescado|poisson|w
c dinosaur=dinosuar=dinasaur|dinosaurio|dinosaure|x
c crocodile|cocodrilo=crocodrilo|crocodile|r
c penguin=emperor penguin=pinguin|pingüino=pinguino=pingüino emperador|manchot=manchot empereur=pingouin|n
c spider|araña=arana|araignée|
c butterfly=caterpillar|mariposa=oruga|papillon=chenille|
u ostrich|avestruz|autruche|n
u eagle|águila=aguila|aigle|
u owl|búho=lechuza|hibou=chouette|
u parrot|loro=papagayo|perroquet|
u goose=geese=gosling|ganso=oca|oie=oison|
u turkey|pavo|dinde=dindon|
u pigeon=dove|paloma|pigeon=colombe|
u swan=cygnet|cisne|cygne|
u peacock=peafowl|pavo real|paon|
u flamingo|flamenco|flamant rose=flamant|
u crow=raven|cuervo|corbeau=corneille|
u robin|petirrojo|rouge-gorge|
u seagull=gull|gaviota|mouette=goéland|
u alligator=aligator|caimán=aligátor|alligator=caïman|r
u lizard|lagarto=lagartija|lézard|r
u gecko|gecko=salamanquesa=perenquén|gecko|r
u iguana|iguana|iguane|r
u sea turtle|tortuga marina|tortue de mer=tortue marine|r w
u octopus|pulpo|pieuvre=poulpe|w
u squid|calamar|calamar=calmar|w
u snail|caracol|escargot|
u bee=honeybee|abeja|abeille|
u ant|hormiga|fourmi|
u ladybug=ladybird|mariquita|coccinelle|
u mosquito|mosquito|moustique|
u toad|sapo|crapaud|
u salmon|salmón|saumon|
u t-rex=tyrannosaurus rex=tyrannosaurus=trex=t rex|tiranosaurio=tiranosaurio rex=t-rex=trex|tyrannosaure=t-rex=trex|x
s clownfish=clown fish|pez payaso|poisson-clown|w
s seahorse=sea horse|caballito de mar|hippocampe|w
s cuttlefish|sepia=choco|seiche|w
s crab|cangrejo|crabe|w
s lobster|bogavante=langosta|homard=langouste|w
s starfish=sea star|estrella de mar|étoile de mer|w
s sea urchin|erizo de mar|oursin|w
s tuna|atún|thon|w
s emu|emú=emu|émeu|n
s kiwi|kiwi|kiwi|n
s quail|codorniz|caille|
s hummingbird|colibrí|colibri|
s woodpecker|pájaro carpintero|pic=pivert|
s chameleon=veiled chameleon|camaleón|caméléon|r
s komodo dragon|dragón de komodo=dragón de comodo|dragon de komodo=varan de komodo|r
s dodo|dodo|dodo|n x
r cassowary|casuario|casoar|n
r rhea|ñandú=nandu|nandou|n
r platypus=duck-billed platypus|ornitorrinco|ornithorynque|m
r echidna=spiny anteater|equidna=hormiguero espinoso|échidné|m
r kakapo|kakapo=kakapú|kakapo|n
r pterodactyl=pterosaur=pterodactylus|pterodáctilo=pterosaurio|ptérodactyle=ptérosaure|x
l moa=giant moa|moa=moa gigante|moa=moa géant|n x
l great auk|alca gigante=gran alca|grand pingouin|n x
l nautilus|nautilo=nautilus|nautile|w
l tuatara|tuátara=tuatara|tuatara=hattéria|r
k elephant bird=aepyornis|ave elefante=aepyornis|oiseau-éléphant=æpyornis|n x
k long-beaked echidna|equidna de hocico largo=zagloso|échidné à long bec|m
k short-beaked echidna|equidna de hocico corto=equidna común|échidné à nez court=échidné à bec court|m
u shark=catshark=dogfish|tiburón=tiburon=pintarroja|requin=roussette|w
@smellsBad
? c *|Name something that smells really bad|Nombra algo que huele fatal|Nomme quelque chose qui sent très mauvais
? r f|Name a stinky food that people really eat|Nombra una comida apestosa que la gente come de verdad|Nomme un aliment qui pue et que des gens mangent vraiment
? c b|Which bad smell can come out of a person?|¿Qué mal olor puede salir de una persona?|Quelle mauvaise odeur peut venir d’une personne ?
? l l|Name a real animal or plant that is famous for stinking|Nombra un animal o planta real famoso por apestar|Nomme un animal ou une plante connus pour leur puanteur
? u h|What could be making your house stink?|¿Qué puede estar apestando tu casa?|Qu’est-ce qui peut faire puer ta maison ?
c poop=poo=dung=feces|caca=popó=heces|caca=crotte|b h
c fart=farts=gas|pedo=pedos=gases|pet=prout=gaz|b
c garbage=trash=rubbish=bin=garbage can|basura=cubo de basura=vasura|poubelle=ordures=déchets|h
c dirty socks=smelly socks=socks=old socks|calcetines sucios=calcetines|chaussettes sales=chaussettes|h
c feet=smelly feet=stinky feet=foot|pies=pies sudados=pie|pieds=pieds qui puent=pied|b
c rotten egg=rotten eggs=bad egg|huevo podrido=huevos podridos|œuf pourri=œufs pourris|h
c skunk=skunk spray|mofeta=zorrillo|moufette=mouffette=sconse|l
c sweat=body odor=body odour|sudor=olor corporal|sueur=transpiration=odeur corporelle|b
c vomit=puke=throw up=barf|vómito=vomito|vomi|b h
c toilet=dirty toilet=bathroom|váter sucio=váter=retrete=inodoro=baño|toilettes=toilettes sales=wc|h
c garlic|ajo|ail|f
c onion=onions|cebolla|oignon=ognon|f
c rotten fish=old fish|pescado podrido=pescado pasado|poisson pourri|h
u bad breath=morning breath|mal aliento=halitosis|mauvaise haleine|b
u armpit=armpits|axila=axilas=sobaco|aisselle=aisselles|b
u burp|eructo|rot|b
u pee=urine=cat pee|pis=orina=pis de gato|pipi=urine=pipi de chat|b h
u diaper=dirty diaper=nappy|pañal=pañal sucio|couche=couche sale|h
u litter box=cat litter|arenero=arena del gato=caja de arena|litière=litière du chat|h
u wet dog|perro mojado|chien mouillé|h
u old shoes=smelly shoes=sneakers=shoes|zapatos viejos=zapatillas=zapatos|vieilles chaussures=baskets=chaussures|h
u spoiled milk=sour milk=rotten milk|leche agria=leche cortada=leche podrida|lait caillé=lait tourné|h
u rotten meat=rotten food|carne podrida=comida podrida|viande pourrie=nourriture pourrie|h
u blocked drain=drain=clogged drain|desagüe atascado=desagüe=tubería|évier bouché=canalisation=siphon|h
u mold=mould=mildew=moldy bread|moho=pan mohoso=humedad|moisissure=pain moisi|h
u sewer=sewage|alcantarilla=aguas residuales=cloaca|égout=égouts=eaux usées|
u manure=fertilizer=cow poop|estiércol=abono=boñiga|fumier=engrais=bouse|
u landfill=dump=garbage dump|vertedero=basurero|décharge=déchetterie|
u garbage truck=bin lorry|camión de la basura|camion poubelle=camion-poubelle|
u blue cheese=bleu cheese|queso azul|fromage bleu=bleu|f
u stinky cheese=cheese|queso apestoso=queso|fromage qui pue=fromage|f
u cabbage=boiled cabbage|col=repollo=col hervida|chou=chou bouilli|f
u boiled egg=hard-boiled egg|huevo cocido=huevo duro|œuf dur|f
u stink bug|chinche hedionda=chinche apestosa|punaise=punaise verte|l
s broccoli=brocoli|brócoli=brocoli|brocoli|f
s cauliflower=brussels sprouts|coliflor=coles de bruselas|chou-fleur=choux de bruxelles|f
s ammonia|amoniaco=amoníaco|ammoniac=ammoniaque|
s compost|compost=compostera|compost|h
s swamp=bog|pantano=ciénaga|marais=marécage|
s burnt hair=burning hair|pelo quemado|cheveux brûlés|
s sardines=sardine|sardinas=sardina|sardines=sardine|f
s kimchi|kimchi|kimchi|f
s sauerkraut|chucrut|choucroute|f
s roquefort|roquefort|roquefort|f
s camembert|camembert|camembert|f
s billy goat=goat|macho cabrío=cabra=chivo|bouc=chèvre|l
s ferret|hurón=uron|furet|l
s polecat|turón|putois|l
r durian|durián=durian|durian|f l
r natto|natto|natto|f
r stinky tofu|tofu apestoso=tofu maloliente|tofu puant|f
r limburger=limburger cheese|limburger=queso limburger|limbourg=limburger|f
r munster=munster cheese|munster=queso munster|munster=münster|f
r fish sauce|salsa de pescado|sauce de poisson=nuoc-mam|f
r shrimp paste|pasta de gambas=pasta de camarones|pâte de crevettes|f
r skunk cabbage|col de mofeta=repollo de mofeta|chou puant=symplocarpe fétide|l
r wolverine|glotón=carcayú|glouton=carcajou|l
r ginkgo=ginkgo tree=gingko=ginkgo seeds|ginkgo=ginkgo biloba|ginkgo=ginkgo biloba|l
r hydrogen sulfide=hydrogen sulphide|sulfuro de hidrógeno=ácido sulfhídrico|sulfure d'hydrogène=hydrogène sulfuré|
l rafflesia|raflesia=rafflesia|rafflésie=rafflesia|l
l corpse flower=titan arum=corpse plant|flor cadáver=aro gigante=titan arum|arum titan=fleur cadavre|l
l carrion flower=stapelia|flor de lagarto=estapelia=stapelia|stapélie=stapelia=fleur charogne|l
l dead horse arum|cala mosquera|arum mange-mouches=gouet mange-mouches|l
l lutefisk|lutefisk|lutefisk|f
l époisses=epoisses|époisses|époisses|f
k surströmming=surstromming=fermented herring|surströmming=arenque fermentado|surströmming=hareng fermenté|f
k hákarl=hakarl=fermented shark|hákarl=tiburón fermentado|hákarl=requin fermenté|f
k hoatzin=stinkbird=stink bird|hoacín=hoatzin=pava hedionda|hoazin=hoatzin|l
k striped polecat=zorilla|zorilla|zorille|l
@canPop
? c *|Name something that can pop or explode|Nombra algo que puede reventar o explotar|Nomme quelque chose qui peut éclater ou exploser
? c p|What goes pop at a party?|¿Qué hace pum en una fiesta?|Qu’est-ce qui fait pop dans une fête ?
? r n|Name something in nature that really bursts or explodes|Nombra algo de la naturaleza que estalla de verdad|Nomme quelque chose dans la nature qui éclate ou explose vraiment
? u k|What could burst while you are in the kitchen?|¿Qué puede reventar mientras estás en la cocina?|Qu’est-ce qui peut éclater pendant que tu es en cuisine ?
? u f|What can you pop with just your fingers?|¿Qué puedes explotar solo con los dedos?|Qu’est-ce que tu peux faire éclater avec les doigts ?
c balloon=baloon=ballon|globo|ballon=ballon de baudruche=balon|p f
c bubble=soap bubble=bubbles=buble|burbuja=pompa=pompa de jabón=burbujas|bulle=bulle de savon=bulles|p f
c popcorn=pop corn=popcorn kernel=corn|palomitas=palomitas de maíz=cotufas=maíz|popcorn=pop-corn=maïs|p k
c bomb|bomba|bombe|
c firework=fireworks|fuegos artificiales=fuego artificial=cohete|feu d'artifice=feux d'artifice|p
c volcano=volcanoes=vulcano|volcán=bolcán|volcan|n
c firecracker=banger=firecrackers|petardo=petardos|pétard=pétards|p
c bubble gum=bubblegum=chewing gum=gum|chicle|bubble-gum=chewing-gum|f
c dynamite|dinamita|dynamite|
u tnt|tnt=trinitrotolueno|tnt|
u grenade=granade=hand grenade|granada|grenade|
u bubble wrap|plástico de burbujas=papel burbuja|papier bulle=papier à bulles|f
u pimple=zit=spot|grano=espinilla|bouton=bouton d'acné|f
u water balloon|globo de agua|bombe à eau=ballon d'eau|p f
u tire=tyre=flat tire=car tire|neumático=rueda=llanta=goma|pneu=roue|
u ball=football=soccer ball=beach ball|pelota=balón=pelota de playa|ballon de foot=ballon de plage=balle|
u party popper=confetti popper|cañón de confeti=lanzaconfeti=tubo de confeti|canon à confettis=lance-confettis|p
u champagne=champagne cork=cork=champagne bottle|champán=corcho=corcho de champán=cava|champagne=bouchon de champagne=bouchon|p k
u christmas cracker=cracker|cracker de navidad=petardo de navidad|cracker de noël=papillote de noël|p
u mine=land mine=landmine|mina=mina terrestre|mine=mine antipersonnel|
u missile=rocket|misil|missile=fusée|
u torpedo|torpedo|torpille|
u soda can=soda=coke can=can of soda|lata de refresco=refresco=lata|canette=canette de soda=soda|k
u egg in the microwave=microwaved egg=egg|huevo en el microondas=huevo|œuf au micro-ondes=œuf|k
u pressure cooker|olla a presión=olla exprés|cocotte-minute=autocuiseur|k
u star=dying star|estrella|étoile|n
s supernova=super nova|supernova|supernova|n
s gunpowder=black powder|pólvora=polvora|poudre à canon=poudre noire|
s gas=natural gas=gas leak=propane|gas=butano=fuga de gas|gaz=fuite de gaz=butane|k
s gas tank=fuel tank=gas cylinder=gas bottle|depósito de gasolina=bombona=bombona de butano|réservoir d'essence=bouteille de gaz=bonbonne de gaz|
s spray can=aerosol can=aerosol|aerosol=bote de spray=spray|bombe aérosol=aérosol=spray|
s battery=lithium battery=phone battery|batería=batería de litio=pila|batterie=batterie au lithium=pile|
s blister|ampolla|ampoule=cloque|f
s knuckles=knuckle|nudillos=nudillo|articulations|f
s airbag=air bag|airbag=bolsa de aire|airbag|
s geyser=geiser|géiser=geiser|geyser|n
s chestnut=chestnuts|castaña=castañas|châtaigne=marron=châtaignes|k
s sausage=hot dog|salchicha=perrito caliente|saucisse=hot-dog|k
s potato=potatoes=baked potato|patata=papa=patata asada|pomme de terre=patate|k
s boiler=steam boiler=water heater|caldera=calentador|chaudière=chauffe-eau|
s hydrogen=hydrogen balloon|hidrógeno|hydrogène|
s asteroid=meteor=meteorite|meteorito=asteroide=meteoro|météorite=astéroïde=météore|n
r pop rocks=popping candy|peta zetas=petazetas=caramelos explosivos|sucre pétillant=bonbons pétillants|
r boba=popping boba=bubble tea pearl|perlas explosivas=boba|perles éclatantes=perles de bubble tea|
r nitroglycerin=nitroglycerine|nitroglicerina|nitroglycérine|
r flour=flour dust=dust|harina=polvo de harina|farine=poussière de farine|k
r c4=plastic explosive=semtex|c4=explosivo plástico|c4=plastic=explosif plastique|
r touch-me-not=impatiens=himalayan balsam=jewelweed|impaciencia=balsamina=nometoques|impatiente=balsamine=ne-me-touchez-pas|n f
l squirting cucumber=exploding cucumber|pepinillo del diablo=pepino explosivo|concombre d'âne=momordique=concombre explosif|n
l bombardier beetle|escarabajo bombardero|bombardier=scarabée bombardier=coléoptère bombardier|n
k sandbox tree=dynamite tree|jabillo=árbol dinamita|sablier=arbre dynamite=hura crepitans|n
k exploding ant=exploding ants|hormiga explosiva=hormiga kamikaze|fourmi kamikaze=fourmi explosive|n
@hasKeys
? c *|Name something with keys that is not a door|Nombra algo con teclas o llave que no sea una puerta|Nomme quelque chose avec des touches ou une clé, mais pas une porte
? u i|Which musical instrument has keys?|¿Qué instrumento musical tiene teclas o llaves?|Quel instrument de musique a des touches ou des clés ?
? c t|What do you type on?|¿En qué puedes teclear?|Sur quoi peux-tu taper avec des touches ?
? s l|What can you lock with a key, apart from a door?|¿Qué se puede cerrar con llave, aparte de una puerta?|Que peut-on fermer à clé, à part une porte ?
? u v|Which vehicle can start with a key?|¿Qué vehículo puede arrancar con llave?|Quel véhicule peut démarrer avec une clé ?
? r w|What do you wind up with a little key?|¿A qué le das cuerda con una llavecita?|Que remonte-t-on avec une petite clé ?
c piano=grand piano=pianno|piano=piano de cola|piano=piano à queue|i
c keyboard=key board|teclado|clavier|i t
c computer=pc=computer keyboard=desktop|ordenador=computadora=pc|ordinateur=pc|t
c car=automobile|coche=carro=auto|voiture=auto|v l
c laptop|portátil=laptop=ordenador portátil|ordinateur portable=portable|t
c phone=cell phone=old phone=telephone|teléfono=móvil=celular=telefono|téléphone=portable=telephone|t
c padlock=lock|candado=cerradura|cadenas=serrure|l
u calculator=calculater|calculadora|calculatrice=calculette|t
u typewriter=type writer|máquina de escribir|machine à écrire|t
u motorcycle=motorbike|moto=motocicleta|moto=motocyclette|v
u truck=lorry=van|camión=furgoneta|camion=camionnette|v l
u bus=school bus|autobús=guagua=bus|bus=autobus=car|v
u scooter=moped|scooter=ciclomotor=vespa|scooter=mobylette=vespa|v
u tractor|tractor|tracteur|v
u keychain=key ring=keyring|llavero|porte-clés|
u treasure chest=chest|cofre=cofre del tesoro=baúl|coffre=coffre au trésor=malle|l
u safe=vault|caja fuerte|coffre-fort|l
u locker=school locker|taquilla=casillero|casier=vestiaire|l
u diary=secret diary=journal|diario=diario secreto|journal intime=journal|l
u bike lock=bicycle lock|candado de bici=candado de bicicleta|antivol=antivol de vélo|l
u music box|caja de música|boîte à musique|w
u map=map legend|-|-|
u cash register=till|caja registradora|caisse enregistreuse=caisse|t l
u handcuffs=cuffs|esposas|menottes|l
s organ=pipe organ=church organ|órgano=organo|orgue|i
s accordion=acordion=piano accordion|acordeón=acordeon|accordéon|i
s synthesizer=synth=synthesiser|sintetizador=sinte|synthétiseur=synthé|i
s mailbox=letterbox=post box|buzón=buzon|boîte aux lettres|l
s suitcase=luggage=briefcase|maleta=maletín|valise=mallette|l
s drawer=desk=desk drawer|cajón=escritorio|tiroir=bureau|l
s cabinet=cupboard=wardrobe=filing cabinet|armario=archivador=vitrina|armoire=placard=classeur|l
s jewelry box=jewellery box=cash box|joyero=caja de joyas|boîte à bijoux=coffret à bijoux|l
s boat=speedboat=motorboat|barco=lancha|bateau=bateau à moteur|v
s jet ski=jetski|moto de agua|jet-ski=scooter des mers|v
s clock=wind-up clock=grandfather clock=old clock|reloj=reloj de cuerda=reloj de péndulo|horloge=pendule=réveil|w
s wind-up toy=wind up toy=clockwork toy=toy|juguete de cuerda=juguete|jouet mécanique=jouet à remonter=jouet|w
s locksmith|cerrajero|serrurier|
s forklift=digger=excavator|carretilla elevadora=excavadora|chariot élévateur=pelleteuse|v
s golf cart=go-kart=quad=atv|carrito de golf=kart=quad|voiturette de golf=karting=quad|v
r harpsichord|clavecín=clave=clavicémbalo|clavecin|i
r saxophone=sax|saxofón=saxo|saxophone=saxo|i
r clarinet|clarinete|clarinette|i
r flute|flauta travesera=flauta|flûte traversière=flûte|i
r oboe|oboe|hautbois|i
r bassoon|fagot|basson|i
r music=song=sheet music|-|-|
r encryption=encrypted message|-|-|
r wind-up doll=wind-up robot=automaton|autómata=muñeca de cuerda=robot de cuerda|automate=poupée mécanique=robot mécanique|w
r melodica|melódica=melodica|mélodica=melodica|i
l harmonium|armonio|harmonium|i
l celesta|celesta|célesta|i
l clavichord|clavicordio|clavicorde|i
l keytar|keytar=teclado guitarra|keytar=clavier guitare|i
k hurdy-gurdy=hurdy gurdy|zanfona=zanfoña|vielle à roue=vielle|i
k stenotype=steno machine|estenotipia=estenotipo|sténotype|t
k nyckelharpa|nyckelharpa|nyckelharpa|i
@hauntedHouse
? c *|Name something you would find in a haunted house|Nombra algo que encontrarías en una casa encantada|Nomme quelque chose qu’on trouve dans une maison hantée
? u a|Name a real animal that fits in a haunted house|Nombra un animal real que pega en una casa encantada|Nomme un vrai animal qui va bien dans une maison hantée
? s s|What sound would make you jump in a haunted house?|¿Qué sonido te asustaría en una casa encantada?|Quel bruit te ferait sursauter dans une maison hantée ?
? u r|Which part of a haunted house would you explore last?|¿Qué parte de una casa encantada explorarías la última?|Quelle partie d’une maison hantée explorerais-tu en dernier ?
? r l|What could light your way in a haunted house?|¿Qué te daría luz en una casa encantada?|Qu’est-ce qui pourrait t’éclairer dans une maison hantée ?
? c m|Name a classic monster from scary stories|Nombra un monstruo clásico de los cuentos de miedo|Nomme un monstre classique des histoires qui font peur
c ghost=spirit=gost=phantom=spectre|fantasma=espíritu=espectro|fantôme=esprit=spectre|m
c spider=spiders|araña=arañas|araignée=araignées|a
c cobweb=spider web=spiderweb=cobwebs=web|telaraña=telarañas=tela de araña|toile d'araignée=toiles d'araignée|
c bat=bats|murciélago=murciélagos|chauve-souris=chauves-souris|a
c skeleton=skeletons=skelton=bones|esqueleto=huesos|squelette=os|m
c candle=candles|vela=velas|bougie=chandelle=bougies|l
c zombie=zombies|zombi=zombie|zombie=zombi|m
c vampire=dracula=vampires|vampiro=drácula|vampire=dracula|m
c witch=witches|bruja|sorcière|m
c monster|monstruo|monstre|
c skull=skulls|calavera=cráneo|crâne=tête de mort|
c black cat=cat|gato negro=gato|chat noir=chat|a
c pumpkin=jack-o'-lantern=jack o lantern|calabaza=calabaza de halloween|citrouille=citrouille d'halloween|l
u mummy|momia|momie|m
u werewolf=wolfman|hombre lobo=licántropo|loup-garou|m
u rat=mouse=rats=mice|rata=ratón=ratas|rat=souris=rats|a
u coffin=casket|ataúd=féretro|cercueil|
u attic=loft|ático=desván=buhardilla|grenier|r
u basement=cellar|sótano=bodega|sous-sol=cave|r
u stairs=staircase=creaky stairs|escalera=escaleras|escalier=escaliers|r
u creaky door=creaking door=squeaky door=creak|puerta que chirría=puerta chirriante=crujido=chirrido|porte qui grince=grincement|s
u scream=screaming=screams|grito=gritos|cri=cris=hurlement|s
u footsteps=steps|pasos=pisadas|pas=bruits de pas|s
u graveyard=cemetery|cementerio=camposanto|cimetière|r
u tombstone=gravestone=grave=tomb|lápida=tumba|pierre tombale=tombe|
u mirror=broken mirror|espejo=espejo roto|miroir=miroir brisé|
u creepy doll=doll|muñeca=muñeca siniestra|poupée|
u old painting=painting=portrait=creepy painting|retrato=cuadro=pintura|portrait=tableau=peinture|
u rocking chair|mecedora|fauteuil à bascule=rocking-chair|
u dust|polvo|poussière|
u fog=mist|niebla|brouillard=brume|
u owl|búho=lechuza|hibou=chouette|a
u flashlight=torch light|linterna|lampe torche=lampe de poche|l
u torch|antorcha|torche=flambeau|l
u thunder|trueno=truenos|tonnerre|s
u broken window=window|ventana rota=ventana|fenêtre cassée=fenêtre|
u frankenstein=frankenstein's monster|frankenstein=monstruo de frankenstein|frankenstein=monstre de frankenstein|m
u clown=scary clown|payaso|clown|
s raven=crow|cuervo|corbeau=corneille|a
s lantern=oil lamp=lamp|farol=quinqué=lámpara=lámpara de aceite|lanterne=lampe=lampe à huile|l
s chandelier|lámpara de araña=candelabro de techo|lustre|l
s candelabra=candlestick|candelabro=candelero|candélabre=chandelier|l
s fireplace|chimenea|cheminée|l
s lightning|relámpago=rayo|éclair=foudre|l
s moonlight=moon=full moon|luz de luna=luna=luna llena|clair de lune=lune=pleine lune|l
s grandfather clock=old clock=clock|reloj de pie=reloj de péndulo=reloj|horloge=horloge comtoise=pendule|s
s chains=rattling chains=chain|cadenas=cadena|chaînes=chaîne=bruit de chaînes|s
s evil laugh=laugh=laughter=cackle|risa malvada=risa=carcajada|rire maléfique=rire=ricanement|s
s howl=howling=wolf howl|aullido=aullidos|hurlement de loup=hurlement|s
s whisper=whispers=whispering|susurro=susurros|chuchotement=murmure|s
s wind=howling wind|viento|vent|s
s knock=knocking=bang|golpe=golpes=portazo|coup=coups=claquement de porte|s
s secret passage=hidden door=secret door=secret room|pasadizo secreto=puerta secreta=pasaje secreto|passage secret=porte secrète|r
s trapdoor=trap door|trampilla|trappe|
s hallway=corridor=dark hallway|pasillo=pasillo oscuro|couloir=couloir sombre|r
s library|biblioteca|bibliothèque|r
s bathroom=bedroom=kitchen|baño=dormitorio=cocina|salle de bains=chambre=cuisine|r
s suit of armor=suit of armour=armor=knight armor|armadura|armure|
s cauldron|caldero|chaudron|
s curtains=curtain|cortinas=cortina|rideaux=rideau|
s old book=spell book=book|libro viejo=libro de hechizos=libro|vieux livre=grimoire=livre|
s snake|serpiente|serpent|a
s cockroach=beetle=bug|cucaracha=escarabajo=bicho|cafard=scarabée=insecte|a
s moth|polilla|papillon de nuit|a
s wolf=wolves|lobo|loup|a
r pipe organ=organ=piano|órgano=piano|orgue=piano|s
r dungeon|mazmorra=calabozo|donjon=cachot=oubliettes|r
r crypt=mausoleum|cripta=mausoleo|crypte=mausolée|r
r tower|torre|tour|r
r poltergeist|poltergeist|poltergeist=esprit frappeur|m
r ghoul|gul=necrófago|goule|m
r toad|sapo|crapaud|a
r centipede|ciempiés|mille-pattes=scolopendre|a
r ouija board=ouija|ouija=tabla ouija|ouija=planche ouija|
l gargoyle|gárgola|gargouille|m
l banshee|banshee|banshee|m
l séance=seance|sesión de espiritismo=espiritismo|séance de spiritisme=spiritisme|
k headless horseman|jinete sin cabeza|cavalier sans tête|m
k death watch beetle=deathwatch beetle|escarabajo del reloj de la muerte|horloge de la mort=grosse vrillette|a
@canMelt
? c *|Name something that can melt|Nombra algo que se puede derretir|Nomme quelque chose qui peut fondre
? c f|Which food melts when it gets warm?|¿Qué comida se derrite cuando se calienta?|Quel aliment fond quand il chauffe ?
? r m|Name a metal that people melt|Nombra un metal que la gente funde|Nomme un métal que l’on fait fondre
? u n|What melts when winter ends?|¿Qué se derrite cuando acaba el invierno?|Qu’est-ce qui fond quand l’hiver se termine ?
? s h|What would melt in your warm hand?|¿Qué se derretiría en tu mano caliente?|Qu’est-ce qui fondrait dans ta main chaude ?
c ice=ice cube=ice cubes|hielo=cubito de hielo=yelo|glace=glaçon=glaçons|n h
c snow|nieve|neige|n h
c ice cream=icecream=ice-cream|helado=elado|crème glacée=glace à la vanille|f h
c chocolate=choclate=chocolate bar|chocolate=tableta de chocolate|chocolat=tablette de chocolat|f h
c butter=buter|mantequilla=mantequila|beurre=beure|f h
c cheese=melted cheese|queso=queso fundido|fromage=fromage fondu|f
c candle=wax=candle wax|vela=cera|bougie=cire|
c snowman=snowmen=snow man|muñeco de nieve|bonhomme de neige|n
c popsicle=ice lolly=ice pop|polo=paleta|glace à l'eau=bâtonnet glacé=esquimau|f h
u iceberg=ice berg|iceberg|iceberg|
u glacier|glaciar|glacier|
u icicle=icicles|carámbano|stalactite de glace=glaçon pendant|n h
u snowball=snow ball|bola de nieve|boule de neige|n h
u snowflake|copo de nieve|flocon de neige=flocon|n h
u gold|oro|or|m
u silver|plata|argent|m
u iron|hierro|fer|m
u plastic=plastic bottle|plástico=plastico|plastique=bouteille en plastique|
u crayon=crayons|cera de colores=crayola=ceras|crayon de cire=crayon gras|
u marshmallow=marshmellow=marshmallows|nube=malvavisco=nubes=esponjita|guimauve=chamallow=marshmallow|f
u glass|vidrio=cristal|verre|
u sugar=caramel|azúcar=caramelo|sucre=caramel|f
u hail=hailstone|granizo|grêle=grêlon|h
u mozzarella=cheddar|mozzarella=cheddar|mozzarella=cheddar|f
u margarine|margarina|margarine|f
u ice rink=frozen lake=frozen pond|lago helado=lago congelado=pista de hielo|lac gelé=étang gelé=patinoire|n
u sorbet=sherbet=slushie=frozen yogurt|sorbete=granizado=yogur helado|sorbet=granité=yaourt glacé|f h
s steel|acero|acier|m
s copper|cobre|cuivre|m
s lead|plomo|plomb|m
s tin|estaño=estano|étain|m
s aluminum=aluminium|aluminio|aluminium|m
s bronze|bronce|bronze|m
s brass|latón=laton|laiton|m
s metal|metal|métal|
s rock=stone|roca=piedra|roche=pierre|
s lip balm=lipstick=chapstick|bálsamo labial=pintalabios=cacao de labios|baume à lèvres=rouge à lèvres|h
s coconut oil|aceite de coco|huile de coco|f h
s lard=fat|manteca=manteca de cerdo=grasa|saindoux=graisse|f h
s gelatin=jelly=jello=jell-o|gelatina|gélatine=gelée|f
s igloo|iglú=iglu|igloo|
s ice sculpture=ice castle=ice hotel|escultura de hielo=castillo de hielo|sculpture de glace=château de glace|n
s raclette|raclette|raclette|f
r zinc|zinc=cinc|zinc|m
r nickel|níquel=niquel|nickel|m
r platinum|platino|platine|m
r titanium|titanio|titane|m
r solder|soldadura de estaño=estaño de soldar|brasure=étain à souder|m
r salt|sal|sel|
r sulfur=sulphur|azufre|soufre|
r cocoa butter|manteca de cacao|beurre de cacao|f h
l tungsten=wolfram|tungsteno=wolframio|tungstène|m
l mercury=frozen mercury|mercurio|mercure|
k gallium=galium|galio|gallium|m h
k cesium=caesium|cesio|césium|
`;
  const TOPIC_POOLS = {}, TOPIC_QUESTIONS = [];
  {
    const TIER = { c: 'common', u: 'uncommon', s: 'schoolar', r: 'rare', l: 'legendary', k: 'krillion' };
    let pool = null, id = '', count = 0;
    for (const line of TOPIC_DATA.trim().split('\n')) {
      if (line.charAt(0) === '@') {
        id = line.slice(1); count = 0; pool = TOPIC_POOLS[id] = POOLS[id] = {};
        for (const loc of ['en', 'es', 'fr']) { pool[loc] = {}; for (const r of RARITY_KEYS) pool[loc][r] = []; }
        continue;
      }
      const cells = line.split('|');
      if (line.charAt(0) === '?') {
        const head = cells[0].split(' ');
        TOPIC_QUESTIONS.push({ id: 't98-' + id + '-' + (count += 1), pool: id, rarity: TIER[head[1]], tag: head[2], en: cells[1], es: cells[2], fr: cells[3] });
        continue;
      }
      const tier = TIER[line.charAt(0)], tags = (cells[3] || '').split(' ').filter(Boolean);
      [cells[0].slice(2), cells[1], cells[2]].forEach((cell, at) => {
        if (cell === '-') return;
        const names = cell.split('='), keys = [];
        for (const name of names) for (const k of keyForms(name)) if (!keys.includes(k)) keys.push(k);
        pool[['en', 'es', 'fr'][at]][tier].push({ key: wordKey(names[0]), raw: names[0], keys: keys, tags: tags });
      });
    }
  }
  /* One slip in one long word is still the same answer: a letter missing, extra
     or swapped, or a wrong vowel.  A wrong consonant or first letter is another
     word (carrot is not parrot). */
  const oneSlip = (a, b) => {
    if (Math.abs(a.length - b.length) > 1) return false;
    if (a[0] !== b[0]) return false;
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
    if (a.length === b.length) return (a.length >= 7 && 'aeiouy'.includes(a[i]) && 'aeiouy'.includes(b[i]) && a.slice(i + 1) === b.slice(i + 1)) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    return a.length < b.length ? a.slice(i) === b.slice(i + 1) : a.slice(i + 1) === b.slice(i);
  };
  const slipMatches = (typed, key) => {
    const a = typed.split(' '), b = key.split(' ');
    if (a.length !== b.length) return false;
    const off = a.map((w, i) => i).filter((i) => a[i] !== b[i]);
    return off.length === 1 && a[off[0]].length >= 6 && b[off[0]].length >= 6 && oneSlip(a[off[0]], b[off[0]]);
  };
  const topicKnows = (forms) => Object.keys(TOPIC_POOLS).some((id) => ['en', 'es', 'fr'].some((loc) => RARITY_KEYS.some((r) => TOPIC_POOLS[id][loc][r].some((e) => forms.some((f) => e.keys.includes(f))))));
  /* Topic questions only take a listed answer that fits the question.  Another
     tongue counts too, except its very short words and three false friends: French "pet"
     or Spanish "pies" would pass as English ones.  Joker names are safe at any length. */
  /* Other words that only look like a typo of an answer (sky blue, a kite...). */
  const ODD_WORDS = /^(cerf[ -]volant|celeste|maps|the glace)$/i;
  const topicRarity = (prompt, locale, text) => {
    if (ODD_WORDS.test(String(text == null ? '' : text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim())) return null;
    const forms = keyForms(String(text == null ? '' : text).replace(/^\s*(une|some)\s+/i, '')), pool = TOPIC_POOLS[prompt.pool];
    if (!forms.length) return null;
    const own = LOCALES.includes(locale) ? locale : 'en', order = [own].concat(LOCALES.filter((l) => l !== own));
    const find = (hit) => {
      for (const lang of order) for (const rarity of RARITY_KEYS.slice().reverse()) for (const entry of pool[lang][rarity]) {
        if (prompt.tag !== '*' && !entry.tags.includes(prompt.tag)) continue;
        if (hit(entry, lang)) return rarity;
      }
      return null;
    };
    const exact = find((entry, lang) => forms.some((f) => (lang === own || prompt.pool === 'balatroJoker' || (f.length >= 4 && !['pies', 'cave', 'tour'].includes(f))) && entry.keys.includes(f)));
    if (exact || topicKnows(forms)) return exact;
    return find((entry, lang) => lang === own && entry.keys.some((k) => slipMatches(forms[0], k)));
  };
  const poolSize = (poolId, locale) => {
    const p = POOLS[poolId] && POOLS[poolId][LOCALES.includes(locale) ? locale : 'en'];
    if (!p) return 0;
    return RARITY_KEYS.reduce((total, r) => total + p[r].length, 0);
  };
  /* v19-80: a prompt may carry a filter that narrows its answer pool (starts
     with a letter, ends with two letters, exact length).  The constraint is
     shared by the three tongues, so one clause translates cleanly and every
     language keeps at least one accepted answer. */
  const constraintLetters = (text) => {
    let s = String(text == null ? '' : text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/ł/g, 'l');
    return (s.match(/[a-z]/g) || []).join('');
  };
  const constraintMatches = (filter, text) => {
    if (!filter) return true;
    const w = constraintLetters(text);
    if (!w) return false;
    if (filter.kind === 'start') return w.charAt(0) === filter.value;
    if (filter.kind === 'end') return w.length >= filter.value.length + 2 && w.slice(-filter.value.length) === filter.value;
    if (filter.kind === 'len') return w.length === Number(filter.value);
    return true;
  };
  const answerRarity = (poolOrPrompt, locale, text) => {
    const prompt = poolOrPrompt && typeof poolOrPrompt === 'object' ? poolOrPrompt : null;
    if (prompt && prompt.tag) return topicRarity(prompt, locale, text);
    const poolId = prompt ? prompt.pool : poolOrPrompt;
    const pool = POOLS[poolId];
    if (!pool) return null;
    const filter = prompt && prompt.filter ? prompt.filter : null;
    const forms = keyForms(text);
    if (!forms.length) return null;
    /* His own tongue first, then the other two: a Spanish answer at an English
       prompt still proves he knows the animal, and the shelf is the same sea. */
    const order = [LOCALES.includes(locale) ? locale : 'en'].concat(LOCALES.filter((l) => l !== (LOCALES.includes(locale) ? locale : 'en')));
    for (const lang of order) {
      for (const rarity of RARITY_KEYS.slice().reverse()) {
        for (const entry of pool[lang][rarity]) {
          if (filter && !constraintMatches(filter, entry.raw)) continue;
          for (const f of forms) if (entry.keys.includes(f)) return rarity;
        }
      }
    }
    return null;
  };
  /* A wrong answer shows one thing that would have counted: the shallowest
     accepted answer of the pool, in the tongue being played. */
  const reveal = (promptId, locale) => {
    const prompt = PROMPT_BY_ID[promptId];
    if (!prompt) return null;
    const pool = POOLS[prompt.pool];
    if (!pool) return null;
    const loc = LOCALES.includes(locale) ? locale : 'en';
    const filter = prompt.filter || null;
    const order = [loc].concat(LOCALES.filter((l) => l !== loc));
    for (const lang of order) {
      for (const rarity of RARITY_KEYS) {
        for (const entry of pool[lang][rarity]) {
          if (prompt.tag && prompt.tag !== '*' && !entry.tags.includes(prompt.tag)) continue;
          if (!filter || constraintMatches(filter, entry.raw)) return { text: entry.raw, rarity: rarity };
        }
      }
    }
    return null;
  };

  /* ------------------------------------------------------------- prompts -- */
  /* A prompt is a question plus the pool that grades it.  Its rarity is where
     it sits on the dive profile, so the deep questions are the valuable ones. */
  const Q = (id, pool, rarity, en, es, fr, filter) => ({ id: id, pool: pool, rarity: rarity, en: en, es: es, fr: fr, filter: filter || null });
  const BASE_PROMPTS = Object.freeze([
    Q('ocean-animal', 'seaAnimal', 'common', 'Name an animal that lives in the ocean', 'Nombra un animal que vive en el océano', 'Nomme un animal qui vit dans l’océan'),
    Q('ocean-animal-deep', 'seaAnimal', 'uncommon', 'Name an ocean animal most people never see', 'Nombra un animal marino que casi nadie ve', 'Nomme un animal marin que presque personne ne voit'),
    Q('ocean-animal-rare', 'seaAnimal', 'rare', 'Name a strange animal that really lives in the sea', 'Nombra un animal raro que vive de verdad en el mar', 'Nomme un animal bizarre qui vit vraiment dans la mer'),
    Q('ocean-animal-legend', 'seaAnimal', 'legendary', 'Name an ocean animal that feels like a legend', 'Nombra un animal marino que parece una leyenda', 'Nomme un animal marin qui semble une légende'),
    Q('big-fish', 'fishName', 'common', 'Name a fish you could eat', 'Nombra un pescado que te podrías comer', 'Nomme un poisson que tu pourrais manger'),
    Q('fast-fish', 'fishName', 'uncommon', 'Name a fish famous for being fast', 'Nombra un pez famoso por ser rápido', 'Nomme un poisson connu pour être rapide'),
    Q('weird-fish', 'fishName', 'rare', 'Name a fish that looks like an alien', 'Nombra un pez con aspecto de extraterrestre', 'Nomme un poisson qui ressemble à un extraterrestre'),
    Q('famous-fish', 'fishName', 'legendary', 'Name a fish from a story or a real legend', 'Nombra un pez de una historia o una leyenda real', 'Nomme un poisson d’une histoire ou d’une légende'),
    Q('name-a-game', 'game', 'common', 'Name a game', 'Nombra un juego', 'Nomme un jeu'),
    Q('name-a-video-game', 'game', 'uncommon', 'Name a video game you have played', 'Nombra un videojuego que hayas jugado', 'Nomme un jeu vidéo auquel tu as joué'),
    Q('game-controller-button', 'game', 'rare', 'Name a video game controller button', 'Nombra un botón de un mando de videojuego', 'Nomme un bouton d’une manette de jeu vidéo'),
    Q('thing-magnetic', 'magnetic', 'common', 'Name a thing that can be magnetic', 'Nombra algo que puede ser magnético', 'Nomme une chose qui peut être magnétique'),
    Q('kitchen-magnet', 'magnetic', 'uncommon', 'Name something in a kitchen that uses a magnet', 'Nombra algo de una cocina que use un imán', 'Nomme un objet de cuisine qui utilise un aimant'),
    Q('magnet-machine', 'magnetic', 'schoolar', 'Name a big machine that needs a magnet to work', 'Nombra una máquina grande que necesite un imán', 'Nomme une grande machine qui a besoin d’un aimant'),
    Q('title-before-name', 'titleName', 'common', 'Name a title that goes before a name', 'Nombra un título que va antes de un nombre', 'Nomme un titre qui se met avant un nom'),
    Q('title-famous-person', 'titleName', 'uncommon', 'Name a title a famous person might have', 'Nombra un título que podría tener alguien famoso', 'Nomme un titre qu’une personne célèbre pourrait avoir'),
    Q('title-from-history', 'titleName', 'rare', 'Name a grand title from history', 'Nombra un gran título de la historia', 'Nomme un grand titre de l’histoire'),
    Q('card-game-deck', 'cardGame', 'common', 'Name a card game with a deck', 'Nombra un juego de cartas con baraja', 'Nomme un jeu de cartes avec un jeu de cartes'),
    Q('card-game-table', 'cardGame', 'uncommon', 'Name a card game people play around a table', 'Nombra un juego de cartas para jugar en mesa', 'Nomme un jeu de cartes auquel on joue autour d’une table'),
    Q('card-game-thinking', 'cardGame', 'schoolar', 'Name a card game that needs a lot of thinking', 'Nombra un juego de cartas que exija mucho pensar', 'Nomme un jeu de cartes qui demande beaucoup de réflexion'),
    Q('animal-hooves', 'hoofed', 'common', 'Name an animal with hooves', 'Nombra un animal con pezuñas', 'Nomme un animal avec des sabots'),
    Q('hoofed-farm', 'hoofed', 'uncommon', 'Name a hoofed animal that lives on a farm', 'Nombra un animal con pezuñas que viva en una granja', 'Nomme un animal à sabots qui vit dans une ferme'),
    Q('hoofed-wild', 'hoofed', 'rare', 'Name a wild hoofed animal people rarely see', 'Nombra un animal salvaje con pezuñas que casi nadie ve', 'Nomme un animal sauvage à sabots que l’on voit rarement'),
    Q('school-job', 'schoolJob', 'common', 'Name a job at a school', 'Nombra un trabajo en una escuela', 'Nomme un métier dans une école'),
    Q('school-helper', 'schoolJob', 'uncommon', 'Name someone who helps children at school', 'Nombra a alguien que ayude a los niños en la escuela', 'Nomme une personne qui aide les enfants à l’école'),
    Q('school-boss', 'schoolJob', 'legendary', 'Name the person in charge of a whole school', 'Nombra a la persona que dirige una escuela entera', 'Nomme la personne qui dirige toute une école'),
    Q('gym-upper-body', 'gymExercise', 'common', 'Name an upper-body gym exercise', 'Nombra un ejercicio de gimnasio de tren superior', 'Nomme un exercice de musculation du haut du corps'),
    Q('gym-no-weights', 'gymExercise', 'uncommon', 'Name a gym exercise you can do without weights', 'Nombra un ejercicio de gimnasio sin pesas', 'Nomme un exercice de gym sans poids'),
    Q('gym-hard', 'gymExercise', 'schoolar', 'Name a very hard gym exercise', 'Nombra un ejercicio de gimnasio muy difícil', 'Nomme un exercice de gym très difficile'),
    Q('famous-john', 'famousJohn', 'common', 'Name a famous person called John', 'Nombra una persona famosa llamada John', 'Nomme une personne célèbre appelée John'),
    Q('famous-john-music', 'famousJohn', 'uncommon', 'Name a famous John from music or film', 'Nombra un John famoso de la música o el cine', 'Nomme un John célèbre de la musique ou du cinéma'),
    Q('famous-john-history', 'famousJohn', 'rare', 'Name a famous John from history or science', 'Nombra un John famoso de la historia o la ciencia', 'Nomme un John célèbre de l’histoire ou des sciences'),
    Q('famous-robert', 'famousRobert', 'common', 'Name a famous person named Robert or Bob', 'Nombra una persona famosa llamada Robert o Bob', 'Nomme une personne célèbre appelée Robert ou Bob'),
    Q('famous-bob-music', 'famousRobert', 'uncommon', 'Name a famous Bob from music or comedy', 'Nombra un Bob famoso de la música o la comedia', 'Nomme un Bob célèbre de la musique ou de l’humour'),
    Q('famous-robert-science', 'famousRobert', 'schoolar', 'Name a famous Robert from science or history', 'Nombra un Robert famoso de la ciencia o la historia', 'Nomme un Robert célèbre des sciences ou de l’histoire'),
    Q('food-cut-cubes', 'foodCube', 'common', 'Name a food people cut into cubes', 'Nombra una comida que se corta en cubos', 'Nomme un aliment que l’on coupe en cubes'),
    Q('food-cubes-party', 'foodCube', 'uncommon', 'Name a cheese or meat people cut into cubes for a party', 'Nombra un queso o carne que se corta en cubos para una fiesta', 'Nomme un fromage ou une viande que l’on coupe en cubes pour une fête'),
    Q('food-cubes-fancy', 'foodCube', 'rare', 'Name a fancy food served in little cubes', 'Nombra una comida elegante servida en cubitos', 'Nomme un aliment chic servi en petits cubes'),
    Q('thing-collar', 'collar', 'common', 'Name a thing with a collar', 'Nombra una cosa con cuello', 'Nomme une chose avec un col'),
    Q('animal-collar', 'collar', 'uncommon', 'Name an animal that wears a collar', 'Nombra un animal que lleva collar', 'Nomme un animal qui porte un collier'),
    Q('collar-special', 'collar', 'schoolar', 'Name a collar people wear on special occasions', 'Nombra un cuello que se lleva en ocasiones especiales', 'Nomme un col que l’on porte en grande occasion'),
    Q('name-a-food', 'food', 'common', 'Name a food', 'Nombra una comida', 'Nomme un aliment'),
    Q('food-hot', 'food', 'uncommon', 'Name a food people eat hot', 'Nombra una comida que se come caliente', 'Nomme un aliment que l’on mange chaud'),
    Q('food-royal', 'food', 'legendary', 'Name a dish served at a royal banquet', 'Nombra un plato servido en un banquete real', 'Nomme un plat servi lors d’un banquet royal'),
    Q('country-ends-a', 'countryA', 'common', 'Name a country whose name ends in a', 'Nombra un país cuyo nombre termina en a', 'Nomme un pays dont le nom finit par a'),
    Q('country-ends-a-outside', 'countryA', 'uncommon', 'Name a country ending in a outside Europe', 'Nombra un país que termine en a fuera de Europa', 'Nomme un pays finissant par a hors d’Europe'),
    Q('country-ends-a-small', 'countryA', 'rare', 'Name a small country whose name ends in a', 'Nombra un país pequeño que termine en a', 'Nomme un petit pays dont le nom finit par a'),
    Q('shape-straight-sides', 'shapeSides', 'common', 'Name a shape with straight sides', 'Nombra una forma con lados rectos', 'Nomme une forme avec des côtés droits'),
    Q('shape-many-sides', 'shapeSides', 'uncommon', 'Name a shape with more than six straight sides', 'Nombra una forma con más de seis lados rectos', 'Nomme une forme avec plus de six côtés droits'),
    Q('shape-long-name', 'shapeSides', 'rare', 'Name a polygon with a very long name', 'Nombra un polígono con un nombre muy largo', 'Nomme un polygone au nom très long'),
    Q('science-field', 'scienceField', 'common', 'Name a scientific field', 'Nombra una rama de la ciencia', 'Nomme un domaine scientifique'),
    Q('science-living', 'scienceField', 'uncommon', 'Name a science that studies living things', 'Nombra una ciencia que estudie seres vivos', 'Nomme une science qui étudie le vivant'),
    Q('science-space-mind', 'scienceField', 'schoolar', 'Name a science that studies space or the mind', 'Nombra una ciencia que estudie el espacio o la mente', 'Nomme une science qui étudie l’espace ou l’esprit'),
    Q('smartphone-feature', 'phoneFeature', 'common', 'Name a feature on a smartphone', 'Nombra una función de un móvil', 'Nomme une fonction d’un smartphone'),
    Q('smartphone-sensor', 'phoneFeature', 'uncommon', 'Name a sensor inside a smartphone', 'Nombra un sensor dentro de un móvil', 'Nomme un capteur dans un smartphone'),
    Q('smartphone-future', 'phoneFeature', 'krillion', 'Name a futuristic feature a phone might have', 'Nombra una función futurista que podría tener un móvil', 'Nomme une fonction futuriste qu’un téléphone pourrait avoir'),
    Q('thing-rolls', 'rolls', 'common', 'Name something that rolls', 'Nombra algo que rueda', 'Nomme quelque chose qui roule'),
    Q('thing-rolls-round', 'rolls', 'uncommon', 'Name a round thing that rolls', 'Nombra algo redondo que rueda', 'Nomme une chose ronde qui roule'),
    Q('thing-rolls-huge', 'rolls', 'rare', 'Name a huge thing that rolls', 'Nombra algo enorme que rueda', 'Nomme une chose énorme qui roule'),
    Q('type-of-tree', 'tree', 'common', 'Name a type of tree', 'Nombra un tipo de árbol', 'Nomme un type d’arbre'),
    Q('tree-fruit', 'tree', 'uncommon', 'Name a tree that gives fruit', 'Nombra un árbol que da fruta', 'Nomme un arbre qui donne des fruits'),
    Q('tree-rare', 'tree', 'legendary', 'Name a rare or famous tree', 'Nombra un árbol raro o famoso', 'Nomme un arbre rare ou célèbre'),
    Q('drink-in-can', 'drinkCan', 'common', 'Name a drink served in a can', 'Nombra una bebida que viene en lata', 'Nomme une boisson servie en canette'),
    Q('drink-can-fizzy', 'drinkCan', 'uncommon', 'Name a fizzy drink you can buy in a can', 'Nombra una bebida con gas que se venda en lata', 'Nomme une boisson gazeuse vendue en canette'),
    Q('drink-can-rare', 'drinkCan', 'rare', 'Name an unusual drink sold in a can', 'Nombra una bebida poco común que se venda en lata', 'Nomme une boisson insolite vendue en canette'),
    Q('famous-one-name', 'oneName', 'common', 'Name a famous person with a one-word name', 'Nombra una persona famosa con un solo nombre', 'Nomme une personne célèbre au nom d’un seul mot'),
    Q('famous-one-name-2', 'oneName', 'uncommon', 'Name a celebrity known by one name', 'Nombra una celebridad conocida por un solo nombre', 'Nomme une célébrité connue par un seul nom'),
    Q('famous-one-name-3', 'oneName', 'krillion', 'Name a famous one-word name from long ago', 'Nombra un nombre famoso de una sola palabra de hace mucho', 'Nomme un nom célèbre en un mot d’autrefois'),
    Q('extra-sea-tiny', 'seaAnimal', 'common', 'Name a tiny sea animal', 'Nombra un animal marino diminuto', 'Nomme un tout petit animal marin'),
    Q('extra-sea-glow', 'seaAnimal', 'uncommon', 'Name a sea animal that glows in the dark', 'Nombra un animal marino que brilla en la oscuridad', 'Nomme un animal marin qui brille dans le noir'),
    Q('extra-sea-shell', 'seaAnimal', 'rare', 'Name a sea animal with a shell', 'Nombra un animal marino con concha', 'Nomme un animal marin avec une coquille'),
    Q('extra-fish-color', 'fishName', 'common', 'Name a fish with a bright colour', 'Nombra un pez de color vivo', 'Nomme un poisson de couleur vive'),
    Q('extra-fish-fresh', 'fishName', 'uncommon', 'Name a fish that lives in rivers', 'Nombra un pez que vive en los ríos', 'Nomme un poisson qui vit dans les rivières'),
    Q('extra-game-outdoor', 'game', 'common', 'Name a game you play outside', 'Nombra un juego que se juega fuera', 'Nomme un jeu auquel on joue dehors'),
    Q('extra-game-board', 'game', 'uncommon', 'Name a board game with dice', 'Nombra un juego de mesa con dados', 'Nomme un jeu de société avec des dés'),
    Q('extra-magnet-fridge', 'magnetic', 'common', 'Name something on a fridge that can be magnetic', 'Nombra algo de una nevera que puede ser magnético', 'Nomme une chose sur un frigo qui peut être magnétique'),
    Q('extra-magnet-compass', 'magnetic', 'schoolar', 'Name a tool that uses a magnet to find direction', 'Nombra una herramienta que use un imán para orientarse', 'Nomme un outil qui utilise un aimant pour s’orienter'),
    Q('extra-title-royal', 'titleName', 'common', 'Name a royal title', 'Nombra un título real', 'Nomme un titre royal'),
    Q('extra-title-book', 'titleName', 'rare', 'Name a title that appears in a book', 'Nombra un título que aparece en un libro', 'Nomme un titre qui apparaît dans un livre'),
    Q('extra-cardgame-family', 'cardGame', 'common', 'Name a card game families play together', 'Nombra un juego de cartas para jugar en familia', 'Nomme un jeu de cartes auquel on joue en famille'),
    Q('extra-cardgame-solo', 'cardGame', 'uncommon', 'Name a card game you can play alone', 'Nombra un juego de cartas para jugar solo', 'Nomme un jeu de cartes auquel on peut jouer seul'),
    Q('extra-hoofed-farm', 'hoofed', 'common', 'Name a hoofed animal on a farm', 'Nombra un animal con pezuñas de granja', 'Nomme un animal à sabots d’une ferme'),
    Q('extra-hoofed-wild', 'hoofed', 'uncommon', 'Name a wild hoofed animal', 'Nombra un animal salvaje con pezuñas', 'Nomme un animal sauvage à sabots'),
    Q('extra-job-school', 'schoolJob', 'common', 'Name a job you find in a school', 'Nombra un trabajo que hay en una escuela', 'Nomme un métier que l’on trouve dans une école'),
    Q('extra-job-help', 'schoolJob', 'uncommon', 'Name a job that helps other people', 'Nombra un trabajo que ayuda a otras personas', 'Nomme un métier qui aide les autres'),
    Q('extra-gym-floor', 'gymExercise', 'common', 'Name an exercise you do on the floor', 'Nombra un ejercicio que se hace en el suelo', 'Nomme un exercice que l’on fait au sol'),
    Q('extra-gym-stretch', 'gymExercise', 'uncommon', 'Name a stretch you do before exercise', 'Nombra un estiramiento que se hace antes de entrenar', 'Nomme un étirement que l’on fait avant de s’entraîner'),
    Q('extra-john-actor', 'famousJohn', 'common', 'Name a famous John who acts', 'Nombra un John famoso que actúa', 'Nomme un John célèbre qui joue la comédie'),
    Q('extra-john-singer', 'famousJohn', 'uncommon', 'Name a famous John who sings', 'Nombra un John famoso que canta', 'Nomme un John célèbre qui chante'),
    Q('extra-robert-scientist', 'famousRobert', 'common', 'Name a famous Robert who studies science', 'Nombra un Robert famoso que estudia ciencia', 'Nomme un Robert célèbre qui étudie la science'),
    Q('extra-robert-director', 'famousRobert', 'uncommon', 'Name a famous Robert who directs films', 'Nombra un Robert famoso que dirige películas', 'Nomme un Robert célèbre qui réalise des films'),
    Q('extra-cube-kitchen', 'foodCube', 'common', 'Name a food that comes in a cube', 'Nombra una comida que viene en cubo', 'Nomme un aliment qui se présente en cube'),
    Q('extra-cube-game', 'foodCube', 'uncommon', 'Name a game that uses cubes', 'Nombra un juego que usa cubos', 'Nomme un jeu qui utilise des cubes'),
    Q('extra-collar-shirt', 'collar', 'common', 'Name a shirt with a collar', 'Nombra una camisa con cuello', 'Nomme une chemise avec un col'),
    Q('extra-collar-pet', 'collar', 'uncommon', 'Name an animal that wears a collar around its neck', 'Nombra un animal que lleva collar alrededor del cuello', 'Nomme un animal qui porte un collier autour du cou'),
    Q('extra-food-breakfast', 'food', 'common', 'Name a food people eat for breakfast', 'Nombra una comida que se desayuna', 'Nomme un aliment que l’on mange au petit-déjeuner'),
    Q('extra-food-spicy', 'food', 'uncommon', 'Name a food that can be spicy', 'Nombra una comida que puede ser picante', 'Nomme un aliment qui peut être épicé'),
    Q('extra-country-a', 'countryA', 'common', 'Name a country that starts with A', 'Nombra un país que empieza por A', 'Nomme un pays qui commence par A'),
    Q('extra-country-island', 'countryA', 'uncommon', 'Name an island country', 'Nombra un país isla', 'Nomme un pays insulaire'),
    Q('extra-shape-sides', 'shapeSides', 'common', 'Name a shape with four sides', 'Nombra una forma de cuatro lados', 'Nomme une forme à quatre côtés'),
    Q('extra-shape-round', 'shapeSides', 'uncommon', 'Name a shape that is round', 'Nombra una forma redonda', 'Nomme une forme ronde'),
    Q('extra-science-space', 'scienceField', 'common', 'Name a science about space', 'Nombra una ciencia sobre el espacio', 'Nomme une science de l’espace'),
    Q('extra-science-body', 'scienceField', 'schoolar', 'Name a science about the human body', 'Nombra una ciencia sobre el cuerpo humano', 'Nomme une science du corps humain'),
    Q('extra-phone-tap', 'phoneFeature', 'common', 'Name something you tap on a phone screen', 'Nombra algo que tocas en la pantalla del móvil', 'Nomme une chose que l’on touche sur l’écran d’un téléphone'),
    Q('extra3-seaAnimal-1', 'seaAnimal', 'common', 'Name a sea animal that has fins', 'Nombra un animal marino que tenga aletas', 'Nomme un animal marin qui a des nageoires'),
    Q('extra3-seaAnimal-2', 'seaAnimal', 'uncommon', 'Can you name a sea animal that has fins?', '¿Puedes nombrar un animal marino que tenga aletas?', 'Peux-tu nommer un animal marin qui a des nageoires ?'),
    Q('extra3-seaAnimal-3', 'seaAnimal', 'schoolar', 'Think of a sea animal that has fins.', 'Piensa en un animal marino que tenga aletas.', 'Pense à un animal marin qui a des nageoires.'),
    Q('extra3-seaAnimal-4', 'seaAnimal', 'rare', 'Give me a sea animal that has fins.', 'Dame un animal marino que tenga aletas.', 'Donne-moi un animal marin qui a des nageoires.'),
    Q('extra3-seaAnimal-5', 'seaAnimal', 'legendary', 'Name a sea animal you could find in a rock pool', 'Nombra un animal marino que puedas encontrar en una poza', 'Nomme un animal marin que l’on trouve dans une flaque de rochers'),
    Q('extra3-seaAnimal-6', 'seaAnimal', 'krillion', 'Can you name a sea animal you could find in a rock pool?', '¿Puedes nombrar un animal marino que puedas encontrar en una poza?', 'Peux-tu nommer un animal marin que l’on trouve dans une flaque de rochers ?'),
    Q('extra3-seaAnimal-7', 'seaAnimal', 'common', 'Think of a sea animal you could find in a rock pool.', 'Piensa en un animal marino que puedas encontrar en una poza.', 'Pense à un animal marin que l’on trouve dans une flaque de rochers.'),
    Q('extra3-seaAnimal-8', 'seaAnimal', 'uncommon', 'Give me a sea animal you could find in a rock pool.', 'Dame un animal marino que puedas encontrar en una poza.', 'Donne-moi un animal marin que l’on trouve dans une flaque de rochers.'),
    Q('extra3-seaAnimal-9', 'seaAnimal', 'schoolar', 'Name a sea animal that swims in cold water', 'Nombra un animal marino que nade en aguas frías', 'Nomme un animal marin qui nage dans l’eau froide'),
    Q('extra3-seaAnimal-10', 'seaAnimal', 'rare', 'Can you name a sea animal that swims in cold water?', '¿Puedes nombrar un animal marino que nade en aguas frías?', 'Peux-tu nommer un animal marin qui nage dans l’eau froide ?'),
    Q('extra3-seaAnimal-11', 'seaAnimal', 'legendary', 'Think of a sea animal that swims in cold water.', 'Piensa en un animal marino que nade en aguas frías.', 'Pense à un animal marin qui nage dans l’eau froide.'),
    Q('extra3-seaAnimal-12', 'seaAnimal', 'krillion', 'Give me a sea animal that swims in cold water.', 'Dame un animal marino que nade en aguas frías.', 'Donne-moi un animal marin qui nage dans l’eau froide.'),
    Q('extra3-seaAnimal-13', 'seaAnimal', 'common', 'Name a sea animal that has a hard shell', 'Nombra un animal marino con concha dura', 'Nomme un animal marin avec une coquille dure'),
    Q('extra3-seaAnimal-14', 'seaAnimal', 'uncommon', 'Can you name a sea animal that has a hard shell?', '¿Puedes nombrar un animal marino con concha dura?', 'Peux-tu nommer un animal marin avec une coquille dure ?'),
    Q('extra3-seaAnimal-15', 'seaAnimal', 'schoolar', 'Think of a sea animal that has a hard shell.', 'Piensa en un animal marino con concha dura.', 'Pense à un animal marin avec une coquille dure.'),
    Q('extra3-seaAnimal-16', 'seaAnimal', 'rare', 'Give me a sea animal that has a hard shell.', 'Dame un animal marino con concha dura.', 'Donne-moi un animal marin avec une coquille dure.'),
    Q('extra3-seaAnimal-17', 'seaAnimal', 'legendary', 'Name a sea animal that is bigger than a person', 'Nombra un animal marino más grande que una persona', 'Nomme un animal marin plus grand qu’une personne'),
    Q('extra3-seaAnimal-18', 'seaAnimal', 'krillion', 'Can you name a sea animal that is bigger than a person?', '¿Puedes nombrar un animal marino más grande que una persona?', 'Peux-tu nommer un animal marin plus grand qu’une personne ?'),
    Q('extra3-seaAnimal-19', 'seaAnimal', 'common', 'Think of a sea animal that is bigger than a person.', 'Piensa en un animal marino más grande que una persona.', 'Pense à un animal marin plus grand qu’une personne.'),
    Q('extra3-seaAnimal-20', 'seaAnimal', 'uncommon', 'Give me a sea animal that is bigger than a person.', 'Dame un animal marino más grande que una persona.', 'Donne-moi un animal marin plus grand qu’une personne.'),
    Q('extra3-seaAnimal-21', 'seaAnimal', 'schoolar', 'Name a sea animal that makes a sound', 'Nombra un animal marino que haga ruido', 'Nomme un animal marin qui fait du bruit'),
    Q('extra3-seaAnimal-22', 'seaAnimal', 'rare', 'Can you name a sea animal that makes a sound?', '¿Puedes nombrar un animal marino que haga ruido?', 'Peux-tu nommer un animal marin qui fait du bruit ?'),
    Q('extra3-seaAnimal-23', 'seaAnimal', 'legendary', 'Think of a sea animal that makes a sound.', 'Piensa en un animal marino que haga ruido.', 'Pense à un animal marin qui fait du bruit.'),
    Q('extra3-seaAnimal-24', 'seaAnimal', 'krillion', 'Give me a sea animal that makes a sound.', 'Dame un animal marino que haga ruido.', 'Donne-moi un animal marin qui fait du bruit.'),
    Q('extra3-seaAnimal-25', 'seaAnimal', 'common', 'Name a sea animal that lives near the bottom of the sea', 'Nombra un animal marino que viva cerca del fondo del mar', 'Nomme un animal marin qui vit près du fond de la mer'),
    Q('extra3-seaAnimal-26', 'seaAnimal', 'uncommon', 'Can you name a sea animal that lives near the bottom of the sea?', '¿Puedes nombrar un animal marino que viva cerca del fondo del mar?', 'Peux-tu nommer un animal marin qui vit près du fond de la mer ?'),
    Q('extra3-seaAnimal-27', 'seaAnimal', 'schoolar', 'Think of a sea animal that lives near the bottom of the sea.', 'Piensa en un animal marino que viva cerca del fondo del mar.', 'Pense à un animal marin qui vit près du fond de la mer.'),
    Q('extra3-seaAnimal-28', 'seaAnimal', 'rare', 'Give me a sea animal that lives near the bottom of the sea.', 'Dame un animal marino que viva cerca del fondo del mar.', 'Donne-moi un animal marin qui vit près du fond de la mer.'),
    Q('extra3-seaAnimal-29', 'seaAnimal', 'legendary', 'Name a sea animal that looks cute', 'Nombra un animal marino que parezca adorable', 'Nomme un animal marin qui a l’air mignon'),
    Q('extra3-seaAnimal-30', 'seaAnimal', 'krillion', 'Can you name a sea animal that looks cute?', '¿Puedes nombrar un animal marino que parezca adorable?', 'Peux-tu nommer un animal marin qui a l’air mignon ?'),
    Q('extra3-seaAnimal-31', 'seaAnimal', 'common', 'Think of a sea animal that looks cute.', 'Piensa en un animal marino que parezca adorable.', 'Pense à un animal marin qui a l’air mignon.'),
    Q('extra3-seaAnimal-32', 'seaAnimal', 'uncommon', 'Give me a sea animal that looks cute.', 'Dame un animal marino que parezca adorable.', 'Donne-moi un animal marin qui a l’air mignon.'),
    Q('extra3-fishName-1', 'fishName', 'common', 'Name a fish with stripes', 'Nombra un pez con rayas', 'Nomme un poisson avec des rayures'),
    Q('extra3-fishName-2', 'fishName', 'uncommon', 'Can you name a fish with stripes?', '¿Puedes nombrar un pez con rayas?', 'Peux-tu nommer un poisson avec des rayures ?'),
    Q('extra3-fishName-3', 'fishName', 'schoolar', 'Think of a fish with stripes.', 'Piensa en un pez con rayas.', 'Pense à un poisson avec des rayures.'),
    Q('extra3-fishName-4', 'fishName', 'rare', 'Give me a fish with stripes.', 'Dame un pez con rayas.', 'Donne-moi un poisson avec des rayures.'),
    Q('extra3-fishName-5', 'fishName', 'legendary', 'Name a fish that is smaller than your hand', 'Nombra un pez más pequeño que tu mano', 'Nomme un poisson plus petit que ta main'),
    Q('extra3-fishName-6', 'fishName', 'krillion', 'Can you name a fish that is smaller than your hand?', '¿Puedes nombrar un pez más pequeño que tu mano?', 'Peux-tu nommer un poisson plus petit que ta main ?'),
    Q('extra3-fishName-7', 'fishName', 'common', 'Think of a fish that is smaller than your hand.', 'Piensa en un pez más pequeño que tu mano.', 'Pense à un poisson plus petit que ta main.'),
    Q('extra3-fishName-8', 'fishName', 'uncommon', 'Give me a fish that is smaller than your hand.', 'Dame un pez más pequeño que tu mano.', 'Donne-moi un poisson plus petit que ta main.'),
    Q('extra3-fishName-9', 'fishName', 'schoolar', 'Name a fish people keep in a tank', 'Nombra un pez que la gente tenga en una pecera', 'Nomme un poisson que l’on garde dans un aquarium'),
    Q('extra3-fishName-10', 'fishName', 'rare', 'Can you name a fish people keep in a tank?', '¿Puedes nombrar un pez que la gente tenga en una pecera?', 'Peux-tu nommer un poisson que l’on garde dans un aquarium ?'),
    Q('extra3-fishName-11', 'fishName', 'legendary', 'Think of a fish people keep in a tank.', 'Piensa en un pez que la gente tenga en una pecera.', 'Pense à un poisson que l’on garde dans un aquarium.'),
    Q('extra3-fishName-12', 'fishName', 'krillion', 'Give me a fish people keep in a tank.', 'Dame un pez que la gente tenga en una pecera.', 'Donne-moi un poisson que l’on garde dans un aquarium.'),
    Q('extra3-fishName-13', 'fishName', 'common', 'Name a fish that has sharp teeth', 'Nombra un pez con dientes afilados', 'Nomme un poisson avec des dents pointues'),
    Q('extra3-fishName-14', 'fishName', 'uncommon', 'Can you name a fish that has sharp teeth?', '¿Puedes nombrar un pez con dientes afilados?', 'Peux-tu nommer un poisson avec des dents pointues ?'),
    Q('extra3-fishName-15', 'fishName', 'schoolar', 'Think of a fish that has sharp teeth.', 'Piensa en un pez con dientes afilados.', 'Pense à un poisson avec des dents pointues.'),
    Q('extra3-fishName-16', 'fishName', 'rare', 'Give me a fish that has sharp teeth.', 'Dame un pez con dientes afilados.', 'Donne-moi un poisson avec des dents pointues.'),
    Q('extra3-fishName-17', 'fishName', 'legendary', 'Name a fish that can jump out of the water', 'Nombra un pez que pueda saltar fuera del agua', 'Nomme un poisson qui peut sauter hors de l’eau'),
    Q('extra3-fishName-18', 'fishName', 'krillion', 'Can you name a fish that can jump out of the water?', '¿Puedes nombrar un pez que pueda saltar fuera del agua?', 'Peux-tu nommer un poisson qui peut sauter hors de l’eau ?'),
    Q('extra3-fishName-19', 'fishName', 'common', 'Think of a fish that can jump out of the water.', 'Piensa en un pez que pueda saltar fuera del agua.', 'Pense à un poisson qui peut sauter hors de l’eau.'),
    Q('extra3-fishName-20', 'fishName', 'uncommon', 'Give me a fish that can jump out of the water.', 'Dame un pez que pueda saltar fuera del agua.', 'Donne-moi un poisson qui peut sauter hors de l’eau.'),
    Q('extra3-fishName-21', 'fishName', 'schoolar', 'Name a fish that lives in the deep sea', 'Nombra un pez que viva en el mar profundo', 'Nomme un poisson qui vit dans la mer profonde'),
    Q('extra3-fishName-22', 'fishName', 'rare', 'Can you name a fish that lives in the deep sea?', '¿Puedes nombrar un pez que viva en el mar profundo?', 'Peux-tu nommer un poisson qui vit dans la mer profonde ?'),
    Q('extra3-fishName-23', 'fishName', 'legendary', 'Think of a fish that lives in the deep sea.', 'Piensa en un pez que viva en el mar profundo.', 'Pense à un poisson qui vit dans la mer profonde.'),
    Q('extra3-fishName-24', 'fishName', 'krillion', 'Give me a fish that lives in the deep sea.', 'Dame un pez que viva en el mar profundo.', 'Donne-moi un poisson qui vit dans la mer profonde.'),
    Q('extra3-fishName-25', 'fishName', 'common', 'Name a fish that is sold in a fish shop', 'Nombra un pez que se venda en una pescadería', 'Nomme un poisson que l’on vend chez le poissonnier'),
    Q('extra3-fishName-26', 'fishName', 'uncommon', 'Can you name a fish that is sold in a fish shop?', '¿Puedes nombrar un pez que se venda en una pescadería?', 'Peux-tu nommer un poisson que l’on vend chez le poissonnier ?'),
    Q('extra3-fishName-27', 'fishName', 'schoolar', 'Think of a fish that is sold in a fish shop.', 'Piensa en un pez que se venda en una pescadería.', 'Pense à un poisson que l’on vend chez le poissonnier.'),
    Q('extra3-fishName-28', 'fishName', 'rare', 'Give me a fish that is sold in a fish shop.', 'Dame un pez que se venda en una pescadería.', 'Donne-moi un poisson que l’on vend chez le poissonnier.'),
    Q('extra3-fishName-29', 'fishName', 'legendary', 'Name a fish with a funny name', 'Nombra un pez con un nombre divertido', 'Nomme un poisson au nom amusant'),
    Q('extra3-fishName-30', 'fishName', 'krillion', 'Can you name a fish with a funny name?', '¿Puedes nombrar un pez con un nombre divertido?', 'Peux-tu nommer un poisson au nom amusant ?'),
    Q('extra3-fishName-31', 'fishName', 'common', 'Think of a fish with a funny name.', 'Piensa en un pez con un nombre divertido.', 'Pense à un poisson au nom amusant.'),
    Q('extra3-fishName-32', 'fishName', 'uncommon', 'Give me a fish with a funny name.', 'Dame un pez con un nombre divertido.', 'Donne-moi un poisson au nom amusant.'),
    Q('extra3-game-1', 'game', 'common', 'Name a game with a ball', 'Nombra un juego con pelota', 'Nomme un jeu avec un ballon'),
    Q('extra3-game-2', 'game', 'uncommon', 'Can you name a game with a ball?', '¿Puedes nombrar un juego con pelota?', 'Peux-tu nommer un jeu avec un ballon ?'),
    Q('extra3-game-3', 'game', 'schoolar', 'Think of a game with a ball.', 'Piensa en un juego con pelota.', 'Pense à un jeu avec un ballon.'),
    Q('extra3-game-4', 'game', 'rare', 'Give me a game with a ball.', 'Dame un juego con pelota.', 'Donne-moi un jeu avec un ballon.'),
    Q('extra3-game-5', 'game', 'legendary', 'Name a game with cards', 'Nombra un juego con cartas', 'Nomme un jeu avec des cartes'),
    Q('extra3-game-6', 'game', 'krillion', 'Can you name a game with cards?', '¿Puedes nombrar un juego con cartas?', 'Peux-tu nommer un jeu avec des cartes ?'),
    Q('extra3-game-7', 'game', 'common', 'Think of a game with cards.', 'Piensa en un juego con cartas.', 'Pense à un jeu avec des cartes.'),
    Q('extra3-game-8', 'game', 'uncommon', 'Give me a game with cards.', 'Dame un juego con cartas.', 'Donne-moi un jeu avec des cartes.'),
    Q('extra3-game-9', 'game', 'schoolar', 'Name a game you play with friends', 'Nombra un juego para jugar con amigos', 'Nomme un jeu auquel on joue entre amis'),
    Q('extra3-game-10', 'game', 'rare', 'Can you name a game you play with friends?', '¿Puedes nombrar un juego para jugar con amigos?', 'Peux-tu nommer un jeu auquel on joue entre amis ?'),
    Q('extra3-game-11', 'game', 'legendary', 'Think of a game you play with friends.', 'Piensa en un juego para jugar con amigos.', 'Pense à un jeu auquel on joue entre amis.'),
    Q('extra3-game-12', 'game', 'krillion', 'Give me a game you play with friends.', 'Dame un juego para jugar con amigos.', 'Donne-moi un jeu auquel on joue entre amis.'),
    Q('extra3-game-13', 'game', 'common', 'Name a game that has levels', 'Nombra un juego que tenga niveles', 'Nomme un jeu qui a des niveaux'),
    Q('extra3-game-14', 'game', 'uncommon', 'Can you name a game that has levels?', '¿Puedes nombrar un juego que tenga niveles?', 'Peux-tu nommer un jeu qui a des niveaux ?'),
    Q('extra3-game-15', 'game', 'schoolar', 'Think of a game that has levels.', 'Piensa en un juego que tenga niveles.', 'Pense à un jeu qui a des niveaux.'),
    Q('extra3-game-16', 'game', 'rare', 'Give me a game that has levels.', 'Dame un juego que tenga niveles.', 'Donne-moi un jeu qui a des niveaux.'),
    Q('extra3-game-17', 'game', 'legendary', 'Name a game with a score', 'Nombra un juego que tenga puntuación', 'Nomme un jeu avec un score'),
    Q('extra3-game-18', 'game', 'krillion', 'Can you name a game with a score?', '¿Puedes nombrar un juego que tenga puntuación?', 'Peux-tu nommer un jeu avec un score ?'),
    Q('extra3-game-19', 'game', 'common', 'Think of a game with a score.', 'Piensa en un juego que tenga puntuación.', 'Pense à un jeu avec un score.'),
    Q('extra3-game-20', 'game', 'uncommon', 'Give me a game with a score.', 'Dame un juego que tenga puntuación.', 'Donne-moi un jeu avec un score.'),
    Q('extra3-game-21', 'game', 'schoolar', 'Name a game that needs a screen', 'Nombra un juego que necesite una pantalla', 'Nomme un jeu qui a besoin d’un écran'),
    Q('extra3-game-22', 'game', 'rare', 'Can you name a game that needs a screen?', '¿Puedes nombrar un juego que necesite una pantalla?', 'Peux-tu nommer un jeu qui a besoin d’un écran ?'),
    Q('extra3-game-23', 'game', 'legendary', 'Think of a game that needs a screen.', 'Piensa en un juego que necesite una pantalla.', 'Pense à un jeu qui a besoin d’un écran.'),
    Q('extra3-game-24', 'game', 'krillion', 'Give me a game that needs a screen.', 'Dame un juego que necesite una pantalla.', 'Donne-moi un jeu qui a besoin d’un écran.'),
    Q('extra3-game-25', 'game', 'common', 'Name a game that needs no equipment', 'Nombra un juego que no necesite material', 'Nomme un jeu sans matériel'),
    Q('extra3-game-26', 'game', 'uncommon', 'Can you name a game that needs no equipment?', '¿Puedes nombrar un juego que no necesite material?', 'Peux-tu nommer un jeu sans matériel ?'),
    Q('extra3-game-27', 'game', 'schoolar', 'Think of a game that needs no equipment.', 'Piensa en un juego que no necesite material.', 'Pense à un jeu sans matériel.'),
    Q('extra3-game-28', 'game', 'rare', 'Give me a game that needs no equipment.', 'Dame un juego que no necesite material.', 'Donne-moi un jeu sans matériel.'),
    Q('extra3-game-29', 'game', 'legendary', 'Name a game you can play in a car', 'Nombra un juego que se pueda jugar en un coche', 'Nomme un jeu auquel on peut jouer en voiture'),
    Q('extra3-game-30', 'game', 'krillion', 'Can you name a game you can play in a car?', '¿Puedes nombrar un juego que se pueda jugar en un coche?', 'Peux-tu nommer un jeu auquel on peut jouer en voiture ?'),
    Q('extra3-game-31', 'game', 'common', 'Think of a game you can play in a car.', 'Piensa en un juego que se pueda jugar en un coche.', 'Pense à un jeu auquel on peut jouer en voiture.'),
    Q('extra3-game-32', 'game', 'uncommon', 'Give me a game you can play in a car.', 'Dame un juego que se pueda jugar en un coche.', 'Donne-moi un jeu auquel on peut jouer en voiture.'),
    Q('extra3-magnetic-1', 'magnetic', 'common', 'Name something with a magnet inside it', 'Nombra algo que tenga un imán dentro', 'Nomme une chose qui contient un aimant'),
    Q('extra3-magnetic-2', 'magnetic', 'uncommon', 'Can you name something with a magnet inside it?', '¿Puedes nombrar algo que tenga un imán dentro?', 'Peux-tu nommer une chose qui contient un aimant ?'),
    Q('extra3-magnetic-3', 'magnetic', 'schoolar', 'Think of something with a magnet inside it.', 'Piensa en algo que tenga un imán dentro.', 'Pense à une chose qui contient un aimant.'),
    Q('extra3-magnetic-4', 'magnetic', 'rare', 'Give me something with a magnet inside it.', 'Dame algo que tenga un imán dentro.', 'Donne-moi une chose qui contient un aimant.'),
    Q('extra3-magnetic-5', 'magnetic', 'legendary', 'Name something that sticks to a fridge magnet', 'Nombra algo que se pegue a un imán de nevera', 'Nomme une chose qui colle à un aimant de frigo'),
    Q('extra3-magnetic-6', 'magnetic', 'krillion', 'Can you name something that sticks to a fridge magnet?', '¿Puedes nombrar algo que se pegue a un imán de nevera?', 'Peux-tu nommer une chose qui colle à un aimant de frigo ?'),
    Q('extra3-magnetic-7', 'magnetic', 'common', 'Think of something that sticks to a fridge magnet.', 'Piensa en algo que se pegue a un imán de nevera.', 'Pense à une chose qui colle à un aimant de frigo.'),
    Q('extra3-magnetic-8', 'magnetic', 'uncommon', 'Give me something that sticks to a fridge magnet.', 'Dame algo que se pegue a un imán de nevera.', 'Donne-moi une chose qui colle à un aimant de frigo.'),
    Q('extra3-magnetic-9', 'magnetic', 'schoolar', 'Name a toy that uses a magnet', 'Nombra un juguete que use un imán', 'Nomme un jouet qui utilise un aimant'),
    Q('extra3-magnetic-10', 'magnetic', 'rare', 'Can you name a toy that uses a magnet?', '¿Puedes nombrar un juguete que use un imán?', 'Peux-tu nommer un jouet qui utilise un aimant ?'),
    Q('extra3-magnetic-11', 'magnetic', 'legendary', 'Think of a toy that uses a magnet.', 'Piensa en un juguete que use un imán.', 'Pense à un jouet qui utilise un aimant.'),
    Q('extra3-magnetic-12', 'magnetic', 'krillion', 'Give me a toy that uses a magnet.', 'Dame un juguete que use un imán.', 'Donne-moi un jouet qui utilise un aimant.'),
    Q('extra3-magnetic-13', 'magnetic', 'common', 'Name something a magnet can pick up', 'Nombra algo que un imán pueda levantar', 'Nomme une chose qu’un aimant peut soulever'),
    Q('extra3-magnetic-14', 'magnetic', 'uncommon', 'Can you name something a magnet can pick up?', '¿Puedes nombrar algo que un imán pueda levantar?', 'Peux-tu nommer une chose qu’un aimant peut soulever ?'),
    Q('extra3-magnetic-15', 'magnetic', 'schoolar', 'Think of something a magnet can pick up.', 'Piensa en algo que un imán pueda levantar.', 'Pense à une chose qu’un aimant peut soulever.'),
    Q('extra3-magnetic-16', 'magnetic', 'rare', 'Give me something a magnet can pick up.', 'Dame algo que un imán pueda levantar.', 'Donne-moi une chose qu’un aimant peut soulever.'),
    Q('extra3-magnetic-17', 'magnetic', 'legendary', 'Name a place where you see magnets', 'Nombra un lugar donde se vean imanes', 'Nomme un endroit où l’on voit des aimants'),
    Q('extra3-magnetic-18', 'magnetic', 'krillion', 'Can you name a place where you see magnets?', '¿Puedes nombrar un lugar donde se vean imanes?', 'Peux-tu nommer un endroit où l’on voit des aimants ?'),
    Q('extra3-magnetic-19', 'magnetic', 'common', 'Think of a place where you see magnets.', 'Piensa en un lugar donde se vean imanes.', 'Pense à un endroit où l’on voit des aimants.'),
    Q('extra3-magnetic-20', 'magnetic', 'uncommon', 'Give me a place where you see magnets.', 'Dame un lugar donde se vean imanes.', 'Donne-moi un endroit où l’on voit des aimants.'),
    Q('extra3-magnetic-21', 'magnetic', 'schoolar', 'Name a machine that uses magnets to make power', 'Nombra una máquina que use imanes para crear energía', 'Nomme une machine qui utilise des aimants pour créer de l’énergie'),
    Q('extra3-magnetic-22', 'magnetic', 'rare', 'Can you name a machine that uses magnets to make power?', '¿Puedes nombrar una máquina que use imanes para crear energía?', 'Peux-tu nommer une machine qui utilise des aimants pour créer de l’énergie ?'),
    Q('extra3-magnetic-23', 'magnetic', 'legendary', 'Think of a machine that uses magnets to make power.', 'Piensa en una máquina que use imanes para crear energía.', 'Pense à une machine qui utilise des aimants pour créer de l’énergie.'),
    Q('extra3-magnetic-24', 'magnetic', 'krillion', 'Give me a machine that uses magnets to make power.', 'Dame una máquina que use imanes para crear energía.', 'Donne-moi une machine qui utilise des aimants pour créer de l’énergie.'),
    Q('extra3-magnetic-25', 'magnetic', 'common', 'Name something that has two magnetic poles', 'Nombra algo que tenga dos polos magnéticos', 'Nomme une chose qui a deux pôles magnétiques'),
    Q('extra3-magnetic-26', 'magnetic', 'uncommon', 'Can you name something that has two magnetic poles?', '¿Puedes nombrar algo que tenga dos polos magnéticos?', 'Peux-tu nommer une chose qui a deux pôles magnétiques ?'),
    Q('extra3-magnetic-27', 'magnetic', 'schoolar', 'Think of something that has two magnetic poles.', 'Piensa en algo que tenga dos polos magnéticos.', 'Pense à une chose qui a deux pôles magnétiques.'),
    Q('extra3-magnetic-28', 'magnetic', 'rare', 'Give me something that has two magnetic poles.', 'Dame algo que tenga dos polos magnéticos.', 'Donne-moi une chose qui a deux pôles magnétiques.'),
    Q('extra3-magnetic-29', 'magnetic', 'legendary', 'Name a small object that can be magnetised', 'Nombra un objeto pequeño que se pueda imantar', 'Nomme un petit objet que l’on peut aimanter'),
    Q('extra3-magnetic-30', 'magnetic', 'krillion', 'Can you name a small object that can be magnetised?', '¿Puedes nombrar un objeto pequeño que se pueda imantar?', 'Peux-tu nommer un petit objet que l’on peut aimanter ?'),
    Q('extra3-magnetic-31', 'magnetic', 'common', 'Think of a small object that can be magnetised.', 'Piensa en un objeto pequeño que se pueda imantar.', 'Pense à un petit objet que l’on peut aimanter.'),
    Q('extra3-magnetic-32', 'magnetic', 'uncommon', 'Give me a small object that can be magnetised.', 'Dame un objeto pequeño que se pueda imantar.', 'Donne-moi un petit objet que l’on peut aimanter.'),
    Q('extra3-titleName-1', 'titleName', 'common', 'Name a title for a king or queen', 'Nombra un título para un rey o una reina', 'Nomme un titre pour un roi ou une reine'),
    Q('extra3-titleName-2', 'titleName', 'uncommon', 'Can you name a title for a king or queen?', '¿Puedes nombrar un título para un rey o una reina?', 'Peux-tu nommer un titre pour un roi ou une reine ?'),
    Q('extra3-titleName-3', 'titleName', 'schoolar', 'Think of a title for a king or queen.', 'Piensa en un título para un rey o una reina.', 'Pense à un titre pour un roi ou une reine.'),
    Q('extra3-titleName-4', 'titleName', 'rare', 'Give me a title for a king or queen.', 'Dame un título para un rey o una reina.', 'Donne-moi un titre pour un roi ou une reine.'),
    Q('extra3-titleName-5', 'titleName', 'legendary', 'Name a title for a teacher', 'Nombra un título para un profesor', 'Nomme un titre pour un professeur'),
    Q('extra3-titleName-6', 'titleName', 'krillion', 'Can you name a title for a teacher?', '¿Puedes nombrar un título para un profesor?', 'Peux-tu nommer un titre pour un professeur ?'),
    Q('extra3-titleName-7', 'titleName', 'common', 'Think of a title for a teacher.', 'Piensa en un título para un profesor.', 'Pense à un titre pour un professeur.'),
    Q('extra3-titleName-8', 'titleName', 'uncommon', 'Give me a title for a teacher.', 'Dame un título para un profesor.', 'Donne-moi un titre pour un professeur.'),
    Q('extra3-titleName-9', 'titleName', 'schoolar', 'Name a title used before a doctor\'s name', 'Nombra un título que se usa antes del nombre de un médico', 'Nomme un titre placé avant le nom d’un médecin'),
    Q('extra3-titleName-10', 'titleName', 'rare', 'Can you name a title used before a doctor\'s name?', '¿Puedes nombrar un título que se usa antes del nombre de un médico?', 'Peux-tu nommer un titre placé avant le nom d’un médecin ?'),
    Q('extra3-titleName-11', 'titleName', 'legendary', 'Think of a title used before a doctor\'s name.', 'Piensa en un título que se usa antes del nombre de un médico.', 'Pense à un titre placé avant le nom d’un médecin.'),
    Q('extra3-titleName-12', 'titleName', 'krillion', 'Give me a title used before a doctor\'s name.', 'Dame un título que se usa antes del nombre de un médico.', 'Donne-moi un titre placé avant le nom d’un médecin.'),
    Q('extra3-titleName-13', 'titleName', 'common', 'Name a title in a fairy tale', 'Nombra un título de un cuento de hadas', 'Nomme un titre dans un conte de fées'),
    Q('extra3-titleName-14', 'titleName', 'uncommon', 'Can you name a title in a fairy tale?', '¿Puedes nombrar un título de un cuento de hadas?', 'Peux-tu nommer un titre dans un conte de fées ?'),
    Q('extra3-titleName-15', 'titleName', 'schoolar', 'Think of a title in a fairy tale.', 'Piensa en un título de un cuento de hadas.', 'Pense à un titre dans un conte de fées.'),
    Q('extra3-titleName-16', 'titleName', 'rare', 'Give me a title in a fairy tale.', 'Dame un título de un cuento de hadas.', 'Donne-moi un titre dans un conte de fées.'),
    Q('extra3-titleName-17', 'titleName', 'legendary', 'Name a title a superhero might have', 'Nombra un título que podría tener un superhéroe', 'Nomme un titre qu’un super-héros pourrait avoir'),
    Q('extra3-titleName-18', 'titleName', 'krillion', 'Can you name a title a superhero might have?', '¿Puedes nombrar un título que podría tener un superhéroe?', 'Peux-tu nommer un titre qu’un super-héros pourrait avoir ?'),
    Q('extra3-titleName-19', 'titleName', 'common', 'Think of a title a superhero might have.', 'Piensa en un título que podría tener un superhéroe.', 'Pense à un titre qu’un super-héros pourrait avoir.'),
    Q('extra3-titleName-20', 'titleName', 'uncommon', 'Give me a title a superhero might have.', 'Dame un título que podría tener un superhéroe.', 'Donne-moi un titre qu’un super-héros pourrait avoir.'),
    Q('extra3-titleName-21', 'titleName', 'schoolar', 'Name a title used in a courtroom', 'Nombra un título que se usa en un tribunal', 'Nomme un titre utilisé dans un tribunal'),
    Q('extra3-titleName-22', 'titleName', 'rare', 'Can you name a title used in a courtroom?', '¿Puedes nombrar un título que se usa en un tribunal?', 'Peux-tu nommer un titre utilisé dans un tribunal ?'),
    Q('extra3-titleName-23', 'titleName', 'legendary', 'Think of a title used in a courtroom.', 'Piensa en un título que se usa en un tribunal.', 'Pense à un titre utilisé dans un tribunal.'),
    Q('extra3-titleName-24', 'titleName', 'krillion', 'Give me a title used in a courtroom.', 'Dame un título que se usa en un tribunal.', 'Donne-moi un titre utilisé dans un tribunal.'),
    Q('extra3-titleName-25', 'titleName', 'common', 'Name a title that means a leader', 'Nombra un título que signifique líder', 'Nomme un titre qui désigne un chef'),
    Q('extra3-titleName-26', 'titleName', 'uncommon', 'Can you name a title that means a leader?', '¿Puedes nombrar un título que signifique líder?', 'Peux-tu nommer un titre qui désigne un chef ?'),
    Q('extra3-titleName-27', 'titleName', 'schoolar', 'Think of a title that means a leader.', 'Piensa en un título que signifique líder.', 'Pense à un titre qui désigne un chef.'),
    Q('extra3-titleName-28', 'titleName', 'rare', 'Give me a title that means a leader.', 'Dame un título que signifique líder.', 'Donne-moi un titre qui désigne un chef.'),
    Q('extra3-titleName-29', 'titleName', 'legendary', 'Name a title you would put on a letter', 'Nombra un título que pondrías en una carta', 'Nomme un titre que l’on met sur une lettre'),
    Q('extra3-titleName-30', 'titleName', 'krillion', 'Can you name a title you would put on a letter?', '¿Puedes nombrar un título que pondrías en una carta?', 'Peux-tu nommer un titre que l’on met sur une lettre ?'),
    Q('extra3-titleName-31', 'titleName', 'common', 'Think of a title you would put on a letter.', 'Piensa en un título que pondrías en una carta.', 'Pense à un titre que l’on met sur une lettre.'),
    Q('extra3-titleName-32', 'titleName', 'uncommon', 'Give me a title you would put on a letter.', 'Dame un título que pondrías en una carta.', 'Donne-moi un titre que l’on met sur une lettre.'),
    Q('extra3-cardGame-1', 'cardGame', 'common', 'Name a card game with a trump suit', 'Nombra un juego de cartas con triunfo', 'Nomme un jeu de cartes avec un atout'),
    Q('extra3-cardGame-2', 'cardGame', 'uncommon', 'Can you name a card game with a trump suit?', '¿Puedes nombrar un juego de cartas con triunfo?', 'Peux-tu nommer un jeu de cartes avec un atout ?'),
    Q('extra3-cardGame-3', 'cardGame', 'schoolar', 'Think of a card game with a trump suit.', 'Piensa en un juego de cartas con triunfo.', 'Pense à un jeu de cartes avec un atout.'),
    Q('extra3-cardGame-4', 'cardGame', 'rare', 'Give me a card game with a trump suit.', 'Dame un juego de cartas con triunfo.', 'Donne-moi un jeu de cartes avec un atout.'),
    Q('extra3-cardGame-5', 'cardGame', 'legendary', 'Name a card game with betting', 'Nombra un juego de cartas con apuestas', 'Nomme un jeu de cartes avec des paris'),
    Q('extra3-cardGame-6', 'cardGame', 'krillion', 'Can you name a card game with betting?', '¿Puedes nombrar un juego de cartas con apuestas?', 'Peux-tu nommer un jeu de cartes avec des paris ?'),
    Q('extra3-cardGame-7', 'cardGame', 'common', 'Think of a card game with betting.', 'Piensa en un juego de cartas con apuestas.', 'Pense à un jeu de cartes avec des paris.'),
    Q('extra3-cardGame-8', 'cardGame', 'uncommon', 'Give me a card game with betting.', 'Dame un juego de cartas con apuestas.', 'Donne-moi un jeu de cartes avec des paris.'),
    Q('extra3-cardGame-9', 'cardGame', 'schoolar', 'Name a card game for two players', 'Nombra un juego de cartas para dos jugadores', 'Nomme un jeu de cartes pour deux joueurs'),
    Q('extra3-cardGame-10', 'cardGame', 'rare', 'Can you name a card game for two players?', '¿Puedes nombrar un juego de cartas para dos jugadores?', 'Peux-tu nommer un jeu de cartes pour deux joueurs ?'),
    Q('extra3-cardGame-11', 'cardGame', 'legendary', 'Think of a card game for two players.', 'Piensa en un juego de cartas para dos jugadores.', 'Pense à un jeu de cartes pour deux joueurs.'),
    Q('extra3-cardGame-12', 'cardGame', 'krillion', 'Give me a card game for two players.', 'Dame un juego de cartas para dos jugadores.', 'Donne-moi un jeu de cartes pour deux joueurs.'),
    Q('extra3-cardGame-13', 'cardGame', 'common', 'Name a card game that uses a scorepad', 'Nombra un juego de cartas que use una libreta de puntos', 'Nomme un jeu de cartes avec une feuille de score'),
    Q('extra3-cardGame-14', 'cardGame', 'uncommon', 'Can you name a card game that uses a scorepad?', '¿Puedes nombrar un juego de cartas que use una libreta de puntos?', 'Peux-tu nommer un jeu de cartes avec une feuille de score ?'),
    Q('extra3-cardGame-15', 'cardGame', 'schoolar', 'Think of a card game that uses a scorepad.', 'Piensa en un juego de cartas que use una libreta de puntos.', 'Pense à un jeu de cartes avec une feuille de score.'),
    Q('extra3-cardGame-16', 'cardGame', 'rare', 'Give me a card game that uses a scorepad.', 'Dame un juego de cartas que use una libreta de puntos.', 'Donne-moi un jeu de cartes avec une feuille de score.'),
    Q('extra3-cardGame-17', 'cardGame', 'legendary', 'Name a card game with a wild card', 'Nombra un juego de cartas con comodín', 'Nomme un jeu de cartes avec un joker'),
    Q('extra3-cardGame-18', 'cardGame', 'krillion', 'Can you name a card game with a wild card?', '¿Puedes nombrar un juego de cartas con comodín?', 'Peux-tu nommer un jeu de cartes avec un joker ?'),
    Q('extra3-cardGame-19', 'cardGame', 'common', 'Think of a card game with a wild card.', 'Piensa en un juego de cartas con comodín.', 'Pense à un jeu de cartes avec un joker.'),
    Q('extra3-cardGame-20', 'cardGame', 'uncommon', 'Give me a card game with a wild card.', 'Dame un juego de cartas con comodín.', 'Donne-moi un jeu de cartes avec un joker.'),
    Q('extra3-cardGame-21', 'cardGame', 'schoolar', 'Name a card game with face cards', 'Nombra un juego de cartas con figuras', 'Nomme un jeu de cartes avec des figures'),
    Q('extra3-cardGame-22', 'cardGame', 'rare', 'Can you name a card game with face cards?', '¿Puedes nombrar un juego de cartas con figuras?', 'Peux-tu nommer un jeu de cartes avec des figures ?'),
    Q('extra3-cardGame-23', 'cardGame', 'legendary', 'Think of a card game with face cards.', 'Piensa en un juego de cartas con figuras.', 'Pense à un jeu de cartes avec des figures.'),
    Q('extra3-cardGame-24', 'cardGame', 'krillion', 'Give me a card game with face cards.', 'Dame un juego de cartas con figuras.', 'Donne-moi un jeu de cartes avec des figures.'),
    Q('extra3-cardGame-25', 'cardGame', 'common', 'Name a card game you play with a standard deck', 'Nombra un juego de cartas con una baraja estándar', 'Nomme un jeu de cartes avec un jeu standard'),
    Q('extra3-cardGame-26', 'cardGame', 'uncommon', 'Can you name a card game you play with a standard deck?', '¿Puedes nombrar un juego de cartas con una baraja estándar?', 'Peux-tu nommer un jeu de cartes avec un jeu standard ?'),
    Q('extra3-cardGame-27', 'cardGame', 'schoolar', 'Think of a card game you play with a standard deck.', 'Piensa en un juego de cartas con una baraja estándar.', 'Pense à un jeu de cartes avec un jeu standard.'),
    Q('extra3-cardGame-28', 'cardGame', 'rare', 'Give me a card game you play with a standard deck.', 'Dame un juego de cartas con una baraja estándar.', 'Donne-moi un jeu de cartes avec un jeu standard.'),
    Q('extra3-cardGame-29', 'cardGame', 'legendary', 'Name a card game that is played fast', 'Nombra un juego de cartas que se juegue rápido', 'Nomme un jeu de cartes qui se joue vite'),
    Q('extra3-cardGame-30', 'cardGame', 'krillion', 'Can you name a card game that is played fast?', '¿Puedes nombrar un juego de cartas que se juegue rápido?', 'Peux-tu nommer un jeu de cartes qui se joue vite ?'),
    Q('extra3-cardGame-31', 'cardGame', 'common', 'Think of a card game that is played fast.', 'Piensa en un juego de cartas que se juegue rápido.', 'Pense à un jeu de cartes qui se joue vite.'),
    Q('extra3-cardGame-32', 'cardGame', 'uncommon', 'Give me a card game that is played fast.', 'Dame un juego de cartas que se juegue rápido.', 'Donne-moi un jeu de cartes qui se joue vite.'),
    Q('extra3-hoofed-1', 'hoofed', 'common', 'Name a hoofed animal that lives in the mountains', 'Nombra un animal con pezuñas que viva en las montañas', 'Nomme un animal à sabots qui vit dans les montagnes'),
    Q('extra3-hoofed-2', 'hoofed', 'uncommon', 'Can you name a hoofed animal that lives in the mountains?', '¿Puedes nombrar un animal con pezuñas que viva en las montañas?', 'Peux-tu nommer un animal à sabots qui vit dans les montagnes ?'),
    Q('extra3-hoofed-3', 'hoofed', 'schoolar', 'Think of a hoofed animal that lives in the mountains.', 'Piensa en un animal con pezuñas que viva en las montañas.', 'Pense à un animal à sabots qui vit dans les montagnes.'),
    Q('extra3-hoofed-4', 'hoofed', 'rare', 'Give me a hoofed animal that lives in the mountains.', 'Dame un animal con pezuñas que viva en las montañas.', 'Donne-moi un animal à sabots qui vit dans les montagnes.'),
    Q('extra3-hoofed-5', 'hoofed', 'legendary', 'Name a hoofed animal with horns', 'Nombra un animal con pezuñas y cuernos', 'Nomme un animal à sabots avec des cornes'),
    Q('extra3-hoofed-6', 'hoofed', 'krillion', 'Can you name a hoofed animal with horns?', '¿Puedes nombrar un animal con pezuñas y cuernos?', 'Peux-tu nommer un animal à sabots avec des cornes ?'),
    Q('extra3-hoofed-7', 'hoofed', 'common', 'Think of a hoofed animal with horns.', 'Piensa en un animal con pezuñas y cuernos.', 'Pense à un animal à sabots avec des cornes.'),
    Q('extra3-hoofed-8', 'hoofed', 'uncommon', 'Give me a hoofed animal with horns.', 'Dame un animal con pezuñas y cuernos.', 'Donne-moi un animal à sabots avec des cornes.'),
    Q('extra3-hoofed-9', 'hoofed', 'schoolar', 'Name a hoofed animal with antlers', 'Nombra un animal con pezuñas y astas', 'Nomme un animal à sabots avec des bois'),
    Q('extra3-hoofed-10', 'hoofed', 'rare', 'Can you name a hoofed animal with antlers?', '¿Puedes nombrar un animal con pezuñas y astas?', 'Peux-tu nommer un animal à sabots avec des bois ?'),
    Q('extra3-hoofed-11', 'hoofed', 'legendary', 'Think of a hoofed animal with antlers.', 'Piensa en un animal con pezuñas y astas.', 'Pense à un animal à sabots avec des bois.'),
    Q('extra3-hoofed-12', 'hoofed', 'krillion', 'Give me a hoofed animal with antlers.', 'Dame un animal con pezuñas y astas.', 'Donne-moi un animal à sabots avec des bois.'),
    Q('extra3-hoofed-13', 'hoofed', 'common', 'Name a hoofed animal that runs fast', 'Nombra un animal con pezuñas que corra rápido', 'Nomme un animal à sabots qui court vite'),
    Q('extra3-hoofed-14', 'hoofed', 'uncommon', 'Can you name a hoofed animal that runs fast?', '¿Puedes nombrar un animal con pezuñas que corra rápido?', 'Peux-tu nommer un animal à sabots qui court vite ?'),
    Q('extra3-hoofed-15', 'hoofed', 'schoolar', 'Think of a hoofed animal that runs fast.', 'Piensa en un animal con pezuñas que corra rápido.', 'Pense à un animal à sabots qui court vite.'),
    Q('extra3-hoofed-16', 'hoofed', 'rare', 'Give me a hoofed animal that runs fast.', 'Dame un animal con pezuñas que corra rápido.', 'Donne-moi un animal à sabots qui court vite.'),
    Q('extra3-hoofed-17', 'hoofed', 'legendary', 'Name a hoofed animal that lives in Africa', 'Nombra un animal con pezuñas que viva en África', 'Nomme un animal à sabots qui vit en Afrique'),
    Q('extra3-hoofed-18', 'hoofed', 'krillion', 'Can you name a hoofed animal that lives in Africa?', '¿Puedes nombrar un animal con pezuñas que viva en África?', 'Peux-tu nommer un animal à sabots qui vit en Afrique ?'),
    Q('extra3-hoofed-19', 'hoofed', 'common', 'Think of a hoofed animal that lives in Africa.', 'Piensa en un animal con pezuñas que viva en África.', 'Pense à un animal à sabots qui vit en Afrique.'),
    Q('extra3-hoofed-20', 'hoofed', 'uncommon', 'Give me a hoofed animal that lives in Africa.', 'Dame un animal con pezuñas que viva en África.', 'Donne-moi un animal à sabots qui vit en Afrique.'),
    Q('extra3-hoofed-21', 'hoofed', 'schoolar', 'Name a hoofed animal with stripes', 'Nombra un animal con pezuñas y rayas', 'Nomme un animal à sabots avec des rayures'),
    Q('extra3-hoofed-22', 'hoofed', 'rare', 'Can you name a hoofed animal with stripes?', '¿Puedes nombrar un animal con pezuñas y rayas?', 'Peux-tu nommer un animal à sabots avec des rayures ?'),
    Q('extra3-hoofed-23', 'hoofed', 'legendary', 'Think of a hoofed animal with stripes.', 'Piensa en un animal con pezuñas y rayas.', 'Pense à un animal à sabots avec des rayures.'),
    Q('extra3-hoofed-24', 'hoofed', 'krillion', 'Give me a hoofed animal with stripes.', 'Dame un animal con pezuñas y rayas.', 'Donne-moi un animal à sabots avec des rayures.'),
    Q('extra3-hoofed-25', 'hoofed', 'common', 'Name a hoofed animal that carries heavy loads', 'Nombra un animal con pezuñas que cargue mucho peso', 'Nomme un animal à sabots qui porte de lourdes charges'),
    Q('extra3-hoofed-26', 'hoofed', 'uncommon', 'Can you name a hoofed animal that carries heavy loads?', '¿Puedes nombrar un animal con pezuñas que cargue mucho peso?', 'Peux-tu nommer un animal à sabots qui porte de lourdes charges ?'),
    Q('extra3-hoofed-27', 'hoofed', 'schoolar', 'Think of a hoofed animal that carries heavy loads.', 'Piensa en un animal con pezuñas que cargue mucho peso.', 'Pense à un animal à sabots qui porte de lourdes charges.'),
    Q('extra3-hoofed-28', 'hoofed', 'rare', 'Give me a hoofed animal that carries heavy loads.', 'Dame un animal con pezuñas que cargue mucho peso.', 'Donne-moi un animal à sabots qui porte de lourdes charges.'),
    Q('extra3-hoofed-29', 'hoofed', 'legendary', 'Name a hoofed animal with a beard', 'Nombra un animal con pezuñas y barba', 'Nomme un animal à sabots avec une barbe'),
    Q('extra3-hoofed-30', 'hoofed', 'krillion', 'Can you name a hoofed animal with a beard?', '¿Puedes nombrar un animal con pezuñas y barba?', 'Peux-tu nommer un animal à sabots avec une barbe ?'),
    Q('extra3-hoofed-31', 'hoofed', 'common', 'Think of a hoofed animal with a beard.', 'Piensa en un animal con pezuñas y barba.', 'Pense à un animal à sabots avec une barbe.'),
    Q('extra3-hoofed-32', 'hoofed', 'uncommon', 'Give me a hoofed animal with a beard.', 'Dame un animal con pezuñas y barba.', 'Donne-moi un animal à sabots avec une barbe.'),
    Q('extra3-schoolJob-1', 'schoolJob', 'common', 'Name a person who teaches a subject', 'Nombra a alguien que enseñe una asignatura', 'Nomme une personne qui enseigne une matière'),
    Q('extra3-schoolJob-2', 'schoolJob', 'uncommon', 'Can you name a person who teaches a subject?', '¿Puedes nombrar a alguien que enseñe una asignatura?', 'Peux-tu nommer une personne qui enseigne une matière ?'),
    Q('extra3-schoolJob-3', 'schoolJob', 'schoolar', 'Think of a person who teaches a subject.', 'Piensa en a alguien que enseñe una asignatura.', 'Pense à une personne qui enseigne une matière.'),
    Q('extra3-schoolJob-4', 'schoolJob', 'rare', 'Give me a person who teaches a subject.', 'Dame a alguien que enseñe una asignatura.', 'Donne-moi une personne qui enseigne une matière.'),
    Q('extra3-schoolJob-5', 'schoolJob', 'legendary', 'Name a person who keeps a school clean', 'Nombra a alguien que mantenga limpia una escuela', 'Nomme une personne qui nettoie une école'),
    Q('extra3-schoolJob-6', 'schoolJob', 'krillion', 'Can you name a person who keeps a school clean?', '¿Puedes nombrar a alguien que mantenga limpia una escuela?', 'Peux-tu nommer une personne qui nettoie une école ?'),
    Q('extra3-schoolJob-7', 'schoolJob', 'common', 'Think of a person who keeps a school clean.', 'Piensa en a alguien que mantenga limpia una escuela.', 'Pense à une personne qui nettoie une école.'),
    Q('extra3-schoolJob-8', 'schoolJob', 'uncommon', 'Give me a person who keeps a school clean.', 'Dame a alguien que mantenga limpia una escuela.', 'Donne-moi une personne qui nettoie une école.'),
    Q('extra3-schoolJob-9', 'schoolJob', 'schoolar', 'Name a person who drives a school bus', 'Nombra a alguien que conduzca el autobús escolar', 'Nomme une personne qui conduit le bus scolaire'),
    Q('extra3-schoolJob-10', 'schoolJob', 'rare', 'Can you name a person who drives a school bus?', '¿Puedes nombrar a alguien que conduzca el autobús escolar?', 'Peux-tu nommer une personne qui conduit le bus scolaire ?'),
    Q('extra3-schoolJob-11', 'schoolJob', 'legendary', 'Think of a person who drives a school bus.', 'Piensa en a alguien que conduzca el autobús escolar.', 'Pense à une personne qui conduit le bus scolaire.'),
    Q('extra3-schoolJob-12', 'schoolJob', 'krillion', 'Give me a person who drives a school bus.', 'Dame a alguien que conduzca el autobús escolar.', 'Donne-moi une personne qui conduit le bus scolaire.'),
    Q('extra3-schoolJob-13', 'schoolJob', 'common', 'Name a person who cooks at school', 'Nombra a alguien que cocine en la escuela', 'Nomme une personne qui cuisine à l’école'),
    Q('extra3-schoolJob-14', 'schoolJob', 'uncommon', 'Can you name a person who cooks at school?', '¿Puedes nombrar a alguien que cocine en la escuela?', 'Peux-tu nommer une personne qui cuisine à l’école ?'),
    Q('extra3-schoolJob-15', 'schoolJob', 'schoolar', 'Think of a person who cooks at school.', 'Piensa en a alguien que cocine en la escuela.', 'Pense à une personne qui cuisine à l’école.'),
    Q('extra3-schoolJob-16', 'schoolJob', 'rare', 'Give me a person who cooks at school.', 'Dame a alguien que cocine en la escuela.', 'Donne-moi une personne qui cuisine à l’école.'),
    Q('extra3-schoolJob-17', 'schoolJob', 'legendary', 'Name a person who helps in the school library', 'Nombra a alguien que ayude en la biblioteca escolar', 'Nomme une personne qui aide à la bibliothèque de l’école'),
    Q('extra3-schoolJob-18', 'schoolJob', 'krillion', 'Can you name a person who helps in the school library?', '¿Puedes nombrar a alguien que ayude en la biblioteca escolar?', 'Peux-tu nommer une personne qui aide à la bibliothèque de l’école ?'),
    Q('extra3-schoolJob-19', 'schoolJob', 'common', 'Think of a person who helps in the school library.', 'Piensa en a alguien que ayude en la biblioteca escolar.', 'Pense à une personne qui aide à la bibliothèque de l’école.'),
    Q('extra3-schoolJob-20', 'schoolJob', 'uncommon', 'Give me a person who helps in the school library.', 'Dame a alguien que ayude en la biblioteca escolar.', 'Donne-moi une personne qui aide à la bibliothèque de l’école.'),
    Q('extra3-schoolJob-21', 'schoolJob', 'schoolar', 'Name a person who looks after a school building', 'Nombra a alguien que cuide el edificio de la escuela', 'Nomme une personne qui s’occupe du bâtiment de l’école'),
    Q('extra3-schoolJob-22', 'schoolJob', 'rare', 'Can you name a person who looks after a school building?', '¿Puedes nombrar a alguien que cuide el edificio de la escuela?', 'Peux-tu nommer une personne qui s’occupe du bâtiment de l’école ?'),
    Q('extra3-schoolJob-23', 'schoolJob', 'legendary', 'Think of a person who looks after a school building.', 'Piensa en a alguien que cuide el edificio de la escuela.', 'Pense à une personne qui s’occupe du bâtiment de l’école.'),
    Q('extra3-schoolJob-24', 'schoolJob', 'krillion', 'Give me a person who looks after a school building.', 'Dame a alguien que cuide el edificio de la escuela.', 'Donne-moi une personne qui s’occupe du bâtiment de l’école.'),
    Q('extra3-schoolJob-25', 'schoolJob', 'common', 'Name a person who works in the school office', 'Nombra a alguien que trabaje en la oficina de la escuela', 'Nomme une personne qui travaille au bureau de l’école'),
    Q('extra3-schoolJob-26', 'schoolJob', 'uncommon', 'Can you name a person who works in the school office?', '¿Puedes nombrar a alguien que trabaje en la oficina de la escuela?', 'Peux-tu nommer une personne qui travaille au bureau de l’école ?'),
    Q('extra3-schoolJob-27', 'schoolJob', 'schoolar', 'Think of a person who works in the school office.', 'Piensa en a alguien que trabaje en la oficina de la escuela.', 'Pense à une personne qui travaille au bureau de l’école.'),
    Q('extra3-schoolJob-28', 'schoolJob', 'rare', 'Give me a person who works in the school office.', 'Dame a alguien que trabaje en la oficina de la escuela.', 'Donne-moi une personne qui travaille au bureau de l’école.'),
    Q('extra3-schoolJob-29', 'schoolJob', 'legendary', 'Name a person who coaches a school team', 'Nombra a alguien que entrene a un equipo escolar', 'Nomme une personne qui entraîne une équipe de l’école'),
    Q('extra3-schoolJob-30', 'schoolJob', 'krillion', 'Can you name a person who coaches a school team?', '¿Puedes nombrar a alguien que entrene a un equipo escolar?', 'Peux-tu nommer une personne qui entraîne une équipe de l’école ?'),
    Q('extra3-schoolJob-31', 'schoolJob', 'common', 'Think of a person who coaches a school team.', 'Piensa en a alguien que entrene a un equipo escolar.', 'Pense à une personne qui entraîne une équipe de l’école.'),
    Q('extra3-schoolJob-32', 'schoolJob', 'uncommon', 'Give me a person who coaches a school team.', 'Dame a alguien que entrene a un equipo escolar.', 'Donne-moi une personne qui entraîne une équipe de l’école.'),
    Q('extra3-gymExercise-1', 'gymExercise', 'common', 'Name an exercise for your legs', 'Nombra un ejercicio para las piernas', 'Nomme un exercice pour les jambes'),
    Q('extra3-gymExercise-2', 'gymExercise', 'uncommon', 'Can you name an exercise for your legs?', '¿Puedes nombrar un ejercicio para las piernas?', 'Peux-tu nommer un exercice pour les jambes ?'),
    Q('extra3-gymExercise-3', 'gymExercise', 'schoolar', 'Think of an exercise for your legs.', 'Piensa en un ejercicio para las piernas.', 'Pense à un exercice pour les jambes.'),
    Q('extra3-gymExercise-4', 'gymExercise', 'rare', 'Give me an exercise for your legs.', 'Dame un ejercicio para las piernas.', 'Donne-moi un exercice pour les jambes.'),
    Q('extra3-gymExercise-5', 'gymExercise', 'legendary', 'Name an exercise for your arms', 'Nombra un ejercicio para los brazos', 'Nomme un exercice pour les bras'),
    Q('extra3-gymExercise-6', 'gymExercise', 'krillion', 'Can you name an exercise for your arms?', '¿Puedes nombrar un ejercicio para los brazos?', 'Peux-tu nommer un exercice pour les bras ?'),
    Q('extra3-gymExercise-7', 'gymExercise', 'common', 'Think of an exercise for your arms.', 'Piensa en un ejercicio para los brazos.', 'Pense à un exercice pour les bras.'),
    Q('extra3-gymExercise-8', 'gymExercise', 'uncommon', 'Give me an exercise for your arms.', 'Dame un ejercicio para los brazos.', 'Donne-moi un exercice pour les bras.'),
    Q('extra3-gymExercise-9', 'gymExercise', 'schoolar', 'Name an exercise for your core', 'Nombra un ejercicio para el abdomen', 'Nomme un exercice pour les abdominaux'),
    Q('extra3-gymExercise-10', 'gymExercise', 'rare', 'Can you name an exercise for your core?', '¿Puedes nombrar un ejercicio para el abdomen?', 'Peux-tu nommer un exercice pour les abdominaux ?'),
    Q('extra3-gymExercise-11', 'gymExercise', 'legendary', 'Think of an exercise for your core.', 'Piensa en un ejercicio para el abdomen.', 'Pense à un exercice pour les abdominaux.'),
    Q('extra3-gymExercise-12', 'gymExercise', 'krillion', 'Give me an exercise for your core.', 'Dame un ejercicio para el abdomen.', 'Donne-moi un exercice pour les abdominaux.'),
    Q('extra3-gymExercise-13', 'gymExercise', 'common', 'Name an exercise you can do with a jump rope', 'Nombra un ejercicio que se haga con una cuerda', 'Nomme un exercice que l’on fait avec une corde à sauter'),
    Q('extra3-gymExercise-14', 'gymExercise', 'uncommon', 'Can you name an exercise you can do with a jump rope?', '¿Puedes nombrar un ejercicio que se haga con una cuerda?', 'Peux-tu nommer un exercice que l’on fait avec une corde à sauter ?'),
    Q('extra3-gymExercise-15', 'gymExercise', 'schoolar', 'Think of an exercise you can do with a jump rope.', 'Piensa en un ejercicio que se haga con una cuerda.', 'Pense à un exercice que l’on fait avec une corde à sauter.'),
    Q('extra3-gymExercise-16', 'gymExercise', 'rare', 'Give me an exercise you can do with a jump rope.', 'Dame un ejercicio que se haga con una cuerda.', 'Donne-moi un exercice que l’on fait avec une corde à sauter.'),
    Q('extra3-gymExercise-17', 'gymExercise', 'legendary', 'Name an exercise you do on a machine', 'Nombra un ejercicio que se haga en una máquina', 'Nomme un exercice que l’on fait sur une machine'),
    Q('extra3-gymExercise-18', 'gymExercise', 'krillion', 'Can you name an exercise you do on a machine?', '¿Puedes nombrar un ejercicio que se haga en una máquina?', 'Peux-tu nommer un exercice que l’on fait sur une machine ?'),
    Q('extra3-gymExercise-19', 'gymExercise', 'common', 'Think of an exercise you do on a machine.', 'Piensa en un ejercicio que se haga en una máquina.', 'Pense à un exercice que l’on fait sur une machine.'),
    Q('extra3-gymExercise-20', 'gymExercise', 'uncommon', 'Give me an exercise you do on a machine.', 'Dame un ejercicio que se haga en una máquina.', 'Donne-moi un exercice que l’on fait sur une machine.'),
    Q('extra3-gymExercise-21', 'gymExercise', 'schoolar', 'Name an exercise that uses a barbell', 'Nombra un ejercicio que use una barra con pesas', 'Nomme un exercice avec une barre à poids'),
    Q('extra3-gymExercise-22', 'gymExercise', 'rare', 'Can you name an exercise that uses a barbell?', '¿Puedes nombrar un ejercicio que use una barra con pesas?', 'Peux-tu nommer un exercice avec une barre à poids ?'),
    Q('extra3-gymExercise-23', 'gymExercise', 'legendary', 'Think of an exercise that uses a barbell.', 'Piensa en un ejercicio que use una barra con pesas.', 'Pense à un exercice avec une barre à poids.'),
    Q('extra3-gymExercise-24', 'gymExercise', 'krillion', 'Give me an exercise that uses a barbell.', 'Dame un ejercicio que use una barra con pesas.', 'Donne-moi un exercice avec une barre à poids.'),
    Q('extra3-gymExercise-25', 'gymExercise', 'common', 'Name an exercise that needs a mat', 'Nombra un ejercicio que necesite una esterilla', 'Nomme un exercice qui a besoin d’un tapis'),
    Q('extra3-gymExercise-26', 'gymExercise', 'uncommon', 'Can you name an exercise that needs a mat?', '¿Puedes nombrar un ejercicio que necesite una esterilla?', 'Peux-tu nommer un exercice qui a besoin d’un tapis ?'),
    Q('extra3-gymExercise-27', 'gymExercise', 'schoolar', 'Think of an exercise that needs a mat.', 'Piensa en un ejercicio que necesite una esterilla.', 'Pense à un exercice qui a besoin d’un tapis.'),
    Q('extra3-gymExercise-28', 'gymExercise', 'rare', 'Give me an exercise that needs a mat.', 'Dame un ejercicio que necesite una esterilla.', 'Donne-moi un exercice qui a besoin d’un tapis.'),
    Q('extra3-gymExercise-29', 'gymExercise', 'legendary', 'Name an exercise you can do standing up', 'Nombra un ejercicio que se pueda hacer de pie', 'Nomme un exercice que l’on peut faire debout'),
    Q('extra3-gymExercise-30', 'gymExercise', 'krillion', 'Can you name an exercise you can do standing up?', '¿Puedes nombrar un ejercicio que se pueda hacer de pie?', 'Peux-tu nommer un exercice que l’on peut faire debout ?'),
    Q('extra3-gymExercise-31', 'gymExercise', 'common', 'Think of an exercise you can do standing up.', 'Piensa en un ejercicio que se pueda hacer de pie.', 'Pense à un exercice que l’on peut faire debout.'),
    Q('extra3-gymExercise-32', 'gymExercise', 'uncommon', 'Give me an exercise you can do standing up.', 'Dame un ejercicio que se pueda hacer de pie.', 'Donne-moi un exercice que l’on peut faire debout.'),
    Q('extra3-famousJohn-1', 'famousJohn', 'common', 'Name a famous John from a film', 'Nombra un John famoso de una película', 'Nomme un John célèbre d’un film'),
    Q('extra3-famousJohn-2', 'famousJohn', 'uncommon', 'Can you name a famous John from a film?', '¿Puedes nombrar un John famoso de una película?', 'Peux-tu nommer un John célèbre d’un film ?'),
    Q('extra3-famousJohn-3', 'famousJohn', 'schoolar', 'Think of a famous John from a film.', 'Piensa en un John famoso de una película.', 'Pense à un John célèbre d’un film.'),
    Q('extra3-famousJohn-4', 'famousJohn', 'rare', 'Give me a famous John from a film.', 'Dame un John famoso de una película.', 'Donne-moi un John célèbre d’un film.'),
    Q('extra3-famousJohn-5', 'famousJohn', 'legendary', 'Name a famous John who plays music', 'Nombra un John famoso que haga música', 'Nomme un John célèbre qui fait de la musique'),
    Q('extra3-famousJohn-6', 'famousJohn', 'krillion', 'Can you name a famous John who plays music?', '¿Puedes nombrar un John famoso que haga música?', 'Peux-tu nommer un John célèbre qui fait de la musique ?'),
    Q('extra3-famousJohn-7', 'famousJohn', 'common', 'Think of a famous John who plays music.', 'Piensa en un John famoso que haga música.', 'Pense à un John célèbre qui fait de la musique.'),
    Q('extra3-famousJohn-8', 'famousJohn', 'uncommon', 'Give me a famous John who plays music.', 'Dame un John famoso que haga música.', 'Donne-moi un John célèbre qui fait de la musique.'),
    Q('extra3-famousJohn-9', 'famousJohn', 'schoolar', 'Name a famous John from television', 'Nombra un John famoso de la televisión', 'Nomme un John célèbre de la télévision'),
    Q('extra3-famousJohn-10', 'famousJohn', 'rare', 'Can you name a famous John from television?', '¿Puedes nombrar un John famoso de la televisión?', 'Peux-tu nommer un John célèbre de la télévision ?'),
    Q('extra3-famousJohn-11', 'famousJohn', 'legendary', 'Think of a famous John from television.', 'Piensa en un John famoso de la televisión.', 'Pense à un John célèbre de la télévision.'),
    Q('extra3-famousJohn-12', 'famousJohn', 'krillion', 'Give me a famous John from television.', 'Dame un John famoso de la televisión.', 'Donne-moi un John célèbre de la télévision.'),
    Q('extra3-famousJohn-13', 'famousJohn', 'common', 'Name a famous John who writes books', 'Nombra un John famoso que escriba libros', 'Nomme un John célèbre qui écrit des livres'),
    Q('extra3-famousJohn-14', 'famousJohn', 'uncommon', 'Can you name a famous John who writes books?', '¿Puedes nombrar un John famoso que escriba libros?', 'Peux-tu nommer un John célèbre qui écrit des livres ?'),
    Q('extra3-famousJohn-15', 'famousJohn', 'schoolar', 'Think of a famous John who writes books.', 'Piensa en un John famoso que escriba libros.', 'Pense à un John célèbre qui écrit des livres.'),
    Q('extra3-famousJohn-16', 'famousJohn', 'rare', 'Give me a famous John who writes books.', 'Dame un John famoso que escriba libros.', 'Donne-moi un John célèbre qui écrit des livres.'),
    Q('extra3-famousJohn-17', 'famousJohn', 'legendary', 'Name a famous John from history', 'Nombra un John famoso de la historia', 'Nomme un John célèbre de l’histoire'),
    Q('extra3-famousJohn-18', 'famousJohn', 'krillion', 'Can you name a famous John from history?', '¿Puedes nombrar un John famoso de la historia?', 'Peux-tu nommer un John célèbre de l’histoire ?'),
    Q('extra3-famousJohn-19', 'famousJohn', 'common', 'Think of a famous John from history.', 'Piensa en un John famoso de la historia.', 'Pense à un John célèbre de l’histoire.'),
    Q('extra3-famousJohn-20', 'famousJohn', 'uncommon', 'Give me a famous John from history.', 'Dame un John famoso de la historia.', 'Donne-moi un John célèbre de l’histoire.'),
    Q('extra3-famousJohn-21', 'famousJohn', 'schoolar', 'Name a famous John who is a scientist', 'Nombra un John famoso que sea científico', 'Nomme un John célèbre qui est scientifique'),
    Q('extra3-famousJohn-22', 'famousJohn', 'rare', 'Can you name a famous John who is a scientist?', '¿Puedes nombrar un John famoso que sea científico?', 'Peux-tu nommer un John célèbre qui est scientifique ?'),
    Q('extra3-famousJohn-23', 'famousJohn', 'legendary', 'Think of a famous John who is a scientist.', 'Piensa en un John famoso que sea científico.', 'Pense à un John célèbre qui est scientifique.'),
    Q('extra3-famousJohn-24', 'famousJohn', 'krillion', 'Give me a famous John who is a scientist.', 'Dame un John famoso que sea científico.', 'Donne-moi un John célèbre qui est scientifique.'),
    Q('extra3-famousJohn-25', 'famousJohn', 'common', 'Name a famous John from a video game', 'Nombra un John famoso de un videojuego', 'Nomme un John célèbre d’un jeu vidéo'),
    Q('extra3-famousJohn-26', 'famousJohn', 'uncommon', 'Can you name a famous John from a video game?', '¿Puedes nombrar un John famoso de un videojuego?', 'Peux-tu nommer un John célèbre d’un jeu vidéo ?'),
    Q('extra3-famousJohn-27', 'famousJohn', 'schoolar', 'Think of a famous John from a video game.', 'Piensa en un John famoso de un videojuego.', 'Pense à un John célèbre d’un jeu vidéo.'),
    Q('extra3-famousJohn-28', 'famousJohn', 'rare', 'Give me a famous John from a video game.', 'Dame un John famoso de un videojuego.', 'Donne-moi un John célèbre d’un jeu vidéo.'),
    Q('extra3-famousJohn-29', 'famousJohn', 'legendary', 'Name a famous John from cartoons', 'Nombra un John famoso de dibujos animados', 'Nomme un John célèbre de dessins animés'),
    Q('extra3-famousJohn-30', 'famousJohn', 'krillion', 'Can you name a famous John from cartoons?', '¿Puedes nombrar un John famoso de dibujos animados?', 'Peux-tu nommer un John célèbre de dessins animés ?'),
    Q('extra3-famousJohn-31', 'famousJohn', 'common', 'Think of a famous John from cartoons.', 'Piensa en un John famoso de dibujos animados.', 'Pense à un John célèbre de dessins animés.'),
    Q('extra3-famousJohn-32', 'famousJohn', 'uncommon', 'Give me a famous John from cartoons.', 'Dame un John famoso de dibujos animados.', 'Donne-moi un John célèbre de dessins animés.'),
    Q('extra3-famousRobert-1', 'famousRobert', 'common', 'Name a famous Robert from films', 'Nombra un Robert famoso del cine', 'Nomme un Robert célèbre du cinéma'),
    Q('extra3-famousRobert-2', 'famousRobert', 'uncommon', 'Can you name a famous Robert from films?', '¿Puedes nombrar un Robert famoso del cine?', 'Peux-tu nommer un Robert célèbre du cinéma ?'),
    Q('extra3-famousRobert-3', 'famousRobert', 'schoolar', 'Think of a famous Robert from films.', 'Piensa en un Robert famoso del cine.', 'Pense à un Robert célèbre du cinéma.'),
    Q('extra3-famousRobert-4', 'famousRobert', 'rare', 'Give me a famous Robert from films.', 'Dame un Robert famoso del cine.', 'Donne-moi un Robert célèbre du cinéma.'),
    Q('extra3-famousRobert-5', 'famousRobert', 'legendary', 'Name a famous Robert who makes music', 'Nombra un Robert famoso que haga música', 'Nomme un Robert célèbre qui fait de la musique'),
    Q('extra3-famousRobert-6', 'famousRobert', 'krillion', 'Can you name a famous Robert who makes music?', '¿Puedes nombrar un Robert famoso que haga música?', 'Peux-tu nommer un Robert célèbre qui fait de la musique ?'),
    Q('extra3-famousRobert-7', 'famousRobert', 'common', 'Think of a famous Robert who makes music.', 'Piensa en un Robert famoso que haga música.', 'Pense à un Robert célèbre qui fait de la musique.'),
    Q('extra3-famousRobert-8', 'famousRobert', 'uncommon', 'Give me a famous Robert who makes music.', 'Dame un Robert famoso que haga música.', 'Donne-moi un Robert célèbre qui fait de la musique.'),
    Q('extra3-famousRobert-9', 'famousRobert', 'schoolar', 'Name a famous Robert from history', 'Nombra un Robert famoso de la historia', 'Nomme un Robert célèbre de l’histoire'),
    Q('extra3-famousRobert-10', 'famousRobert', 'rare', 'Can you name a famous Robert from history?', '¿Puedes nombrar un Robert famoso de la historia?', 'Peux-tu nommer un Robert célèbre de l’histoire ?'),
    Q('extra3-famousRobert-11', 'famousRobert', 'legendary', 'Think of a famous Robert from history.', 'Piensa en un Robert famoso de la historia.', 'Pense à un Robert célèbre de l’histoire.'),
    Q('extra3-famousRobert-12', 'famousRobert', 'krillion', 'Give me a famous Robert from history.', 'Dame un Robert famoso de la historia.', 'Donne-moi un Robert célèbre de l’histoire.'),
    Q('extra3-famousRobert-13', 'famousRobert', 'common', 'Name a famous Robert who writes books', 'Nombra un Robert famoso que escriba libros', 'Nomme un Robert célèbre qui écrit des livres'),
    Q('extra3-famousRobert-14', 'famousRobert', 'uncommon', 'Can you name a famous Robert who writes books?', '¿Puedes nombrar un Robert famoso que escriba libros?', 'Peux-tu nommer un Robert célèbre qui écrit des livres ?'),
    Q('extra3-famousRobert-15', 'famousRobert', 'schoolar', 'Think of a famous Robert who writes books.', 'Piensa en un Robert famoso que escriba libros.', 'Pense à un Robert célèbre qui écrit des livres.'),
    Q('extra3-famousRobert-16', 'famousRobert', 'rare', 'Give me a famous Robert who writes books.', 'Dame un Robert famoso que escriba libros.', 'Donne-moi un Robert célèbre qui écrit des livres.'),
    Q('extra3-famousRobert-17', 'famousRobert', 'legendary', 'Name a famous Robert who is a scientist', 'Nombra un Robert famoso que sea científico', 'Nomme un Robert célèbre qui est scientifique'),
    Q('extra3-famousRobert-18', 'famousRobert', 'krillion', 'Can you name a famous Robert who is a scientist?', '¿Puedes nombrar un Robert famoso que sea científico?', 'Peux-tu nommer un Robert célèbre qui est scientifique ?'),
    Q('extra3-famousRobert-19', 'famousRobert', 'common', 'Think of a famous Robert who is a scientist.', 'Piensa en un Robert famoso que sea científico.', 'Pense à un Robert célèbre qui est scientifique.'),
    Q('extra3-famousRobert-20', 'famousRobert', 'uncommon', 'Give me a famous Robert who is a scientist.', 'Dame un Robert famoso que sea científico.', 'Donne-moi un Robert célèbre qui est scientifique.'),
    Q('extra3-famousRobert-21', 'famousRobert', 'schoolar', 'Name a famous Robert from television', 'Nombra un Robert famoso de la televisión', 'Nomme un Robert célèbre de la télévision'),
    Q('extra3-famousRobert-22', 'famousRobert', 'rare', 'Can you name a famous Robert from television?', '¿Puedes nombrar un Robert famoso de la televisión?', 'Peux-tu nommer un Robert célèbre de la télévision ?'),
    Q('extra3-famousRobert-23', 'famousRobert', 'legendary', 'Think of a famous Robert from television.', 'Piensa en un Robert famoso de la televisión.', 'Pense à un Robert célèbre de la télévision.'),
    Q('extra3-famousRobert-24', 'famousRobert', 'krillion', 'Give me a famous Robert from television.', 'Dame un Robert famoso de la televisión.', 'Donne-moi un Robert célèbre de la télévision.'),
    Q('extra3-famousRobert-25', 'famousRobert', 'common', 'Name a famous Robert who is an inventor', 'Nombra un Robert famoso que sea inventor', 'Nomme un Robert célèbre qui est inventeur'),
    Q('extra3-famousRobert-26', 'famousRobert', 'uncommon', 'Can you name a famous Robert who is an inventor?', '¿Puedes nombrar un Robert famoso que sea inventor?', 'Peux-tu nommer un Robert célèbre qui est inventeur ?'),
    Q('extra3-famousRobert-27', 'famousRobert', 'schoolar', 'Think of a famous Robert who is an inventor.', 'Piensa en un Robert famoso que sea inventor.', 'Pense à un Robert célèbre qui est inventeur.'),
    Q('extra3-famousRobert-28', 'famousRobert', 'rare', 'Give me a famous Robert who is an inventor.', 'Dame un Robert famoso que sea inventor.', 'Donne-moi un Robert célèbre qui est inventeur.'),
    Q('extra3-famousRobert-29', 'famousRobert', 'legendary', 'Name a famous Robert from sport', 'Nombra un Robert famoso del deporte', 'Nomme un Robert célèbre du sport'),
    Q('extra3-famousRobert-30', 'famousRobert', 'krillion', 'Can you name a famous Robert from sport?', '¿Puedes nombrar un Robert famoso del deporte?', 'Peux-tu nommer un Robert célèbre du sport ?'),
    Q('extra3-famousRobert-31', 'famousRobert', 'common', 'Think of a famous Robert from sport.', 'Piensa en un Robert famoso del deporte.', 'Pense à un Robert célèbre du sport.'),
    Q('extra3-famousRobert-32', 'famousRobert', 'uncommon', 'Give me a famous Robert from sport.', 'Dame un Robert famoso del deporte.', 'Donne-moi un Robert célèbre du sport.'),
    Q('extra3-foodCube-1', 'foodCube', 'common', 'Name a fruit cut into cubes', 'Nombra una fruta cortada en cubos', 'Nomme un fruit coupé en cubes'),
    Q('extra3-foodCube-2', 'foodCube', 'uncommon', 'Can you name a fruit cut into cubes?', '¿Puedes nombrar una fruta cortada en cubos?', 'Peux-tu nommer un fruit coupé en cubes ?'),
    Q('extra3-foodCube-3', 'foodCube', 'schoolar', 'Think of a fruit cut into cubes.', 'Piensa en una fruta cortada en cubos.', 'Pense à un fruit coupé en cubes.'),
    Q('extra3-foodCube-4', 'foodCube', 'rare', 'Give me a fruit cut into cubes.', 'Dame una fruta cortada en cubos.', 'Donne-moi un fruit coupé en cubes.'),
    Q('extra3-foodCube-5', 'foodCube', 'legendary', 'Name a vegetable cut into cubes', 'Nombra una verdura cortada en cubos', 'Nomme un légume coupé en cubes'),
    Q('extra3-foodCube-6', 'foodCube', 'krillion', 'Can you name a vegetable cut into cubes?', '¿Puedes nombrar una verdura cortada en cubos?', 'Peux-tu nommer un légume coupé en cubes ?'),
    Q('extra3-foodCube-7', 'foodCube', 'common', 'Think of a vegetable cut into cubes.', 'Piensa en una verdura cortada en cubos.', 'Pense à un légume coupé en cubes.'),
    Q('extra3-foodCube-8', 'foodCube', 'uncommon', 'Give me a vegetable cut into cubes.', 'Dame una verdura cortada en cubos.', 'Donne-moi un légume coupé en cubes.'),
    Q('extra3-foodCube-9', 'foodCube', 'schoolar', 'Name a dessert cut into cubes', 'Nombra un postre cortado en cubos', 'Nomme un dessert coupé en cubes'),
    Q('extra3-foodCube-10', 'foodCube', 'rare', 'Can you name a dessert cut into cubes?', '¿Puedes nombrar un postre cortado en cubos?', 'Peux-tu nommer un dessert coupé en cubes ?'),
    Q('extra3-foodCube-11', 'foodCube', 'legendary', 'Think of a dessert cut into cubes.', 'Piensa en un postre cortado en cubos.', 'Pense à un dessert coupé en cubes.'),
    Q('extra3-foodCube-12', 'foodCube', 'krillion', 'Give me a dessert cut into cubes.', 'Dame un postre cortado en cubos.', 'Donne-moi un dessert coupé en cubes.'),
    Q('extra3-foodCube-13', 'foodCube', 'common', 'Name a food that is already cube-shaped', 'Nombra una comida que ya tenga forma de cubo', 'Nomme un aliment déjà en forme de cube'),
    Q('extra3-foodCube-14', 'foodCube', 'uncommon', 'Can you name a food that is already cube-shaped?', '¿Puedes nombrar una comida que ya tenga forma de cubo?', 'Peux-tu nommer un aliment déjà en forme de cube ?'),
    Q('extra3-foodCube-15', 'foodCube', 'schoolar', 'Think of a food that is already cube-shaped.', 'Piensa en una comida que ya tenga forma de cubo.', 'Pense à un aliment déjà en forme de cube.'),
    Q('extra3-foodCube-16', 'foodCube', 'rare', 'Give me a food that is already cube-shaped.', 'Dame una comida que ya tenga forma de cubo.', 'Donne-moi un aliment déjà en forme de cube.'),
    Q('extra3-foodCube-17', 'foodCube', 'legendary', 'Name a food people cube for soup', 'Nombra una comida que se corte en cubos para una sopa', 'Nomme un aliment que l’on coupe en cubes pour la soupe'),
    Q('extra3-foodCube-18', 'foodCube', 'krillion', 'Can you name a food people cube for soup?', '¿Puedes nombrar una comida que se corte en cubos para una sopa?', 'Peux-tu nommer un aliment que l’on coupe en cubes pour la soupe ?'),
    Q('extra3-foodCube-19', 'foodCube', 'common', 'Think of a food people cube for soup.', 'Piensa en una comida que se corte en cubos para una sopa.', 'Pense à un aliment que l’on coupe en cubes pour la soupe.'),
    Q('extra3-foodCube-20', 'foodCube', 'uncommon', 'Give me a food people cube for soup.', 'Dame una comida que se corte en cubos para una sopa.', 'Donne-moi un aliment que l’on coupe en cubes pour la soupe.'),
    Q('extra3-foodCube-21', 'foodCube', 'schoolar', 'Name a meat cut into cubes', 'Nombra una carne cortada en cubos', 'Nomme une viande coupée en cubes'),
    Q('extra3-foodCube-22', 'foodCube', 'rare', 'Can you name a meat cut into cubes?', '¿Puedes nombrar una carne cortada en cubos?', 'Peux-tu nommer une viande coupée en cubes ?'),
    Q('extra3-foodCube-23', 'foodCube', 'legendary', 'Think of a meat cut into cubes.', 'Piensa en una carne cortada en cubos.', 'Pense à une viande coupée en cubes.'),
    Q('extra3-foodCube-24', 'foodCube', 'krillion', 'Give me a meat cut into cubes.', 'Dame una carne cortada en cubos.', 'Donne-moi une viande coupée en cubes.'),
    Q('extra3-foodCube-25', 'foodCube', 'common', 'Name a sweet cut into cubes', 'Nombra un dulce cortado en cubos', 'Nomme un bonbon coupé en cubes'),
    Q('extra3-foodCube-26', 'foodCube', 'uncommon', 'Can you name a sweet cut into cubes?', '¿Puedes nombrar un dulce cortado en cubos?', 'Peux-tu nommer un bonbon coupé en cubes ?'),
    Q('extra3-foodCube-27', 'foodCube', 'schoolar', 'Think of a sweet cut into cubes.', 'Piensa en un dulce cortado en cubos.', 'Pense à un bonbon coupé en cubes.'),
    Q('extra3-foodCube-28', 'foodCube', 'rare', 'Give me a sweet cut into cubes.', 'Dame un dulce cortado en cubos.', 'Donne-moi un bonbon coupé en cubes.'),
    Q('extra3-foodCube-29', 'foodCube', 'legendary', 'Name a food you would cube for a salad', 'Nombra una comida que cortarías en cubos para una ensalada', 'Nomme un aliment que l’on coupe en cubes pour une salade'),
    Q('extra3-foodCube-30', 'foodCube', 'krillion', 'Can you name a food you would cube for a salad?', '¿Puedes nombrar una comida que cortarías en cubos para una ensalada?', 'Peux-tu nommer un aliment que l’on coupe en cubes pour une salade ?'),
    Q('extra3-foodCube-31', 'foodCube', 'common', 'Think of a food you would cube for a salad.', 'Piensa en una comida que cortarías en cubos para una ensalada.', 'Pense à un aliment que l’on coupe en cubes pour une salade.'),
    Q('extra3-foodCube-32', 'foodCube', 'uncommon', 'Give me a food you would cube for a salad.', 'Dame una comida que cortarías en cubos para una ensalada.', 'Donne-moi un aliment que l’on coupe en cubes pour une salade.'),
    Q('extra3-collar-1', 'collar', 'common', 'Name a piece of clothing with a collar', 'Nombra una prenda de ropa con cuello', 'Nomme un vêtement avec un col'),
    Q('extra3-collar-2', 'collar', 'uncommon', 'Can you name a piece of clothing with a collar?', '¿Puedes nombrar una prenda de ropa con cuello?', 'Peux-tu nommer un vêtement avec un col ?'),
    Q('extra3-collar-3', 'collar', 'schoolar', 'Think of a piece of clothing with a collar.', 'Piensa en una prenda de ropa con cuello.', 'Pense à un vêtement avec un col.'),
    Q('extra3-collar-4', 'collar', 'rare', 'Give me a piece of clothing with a collar.', 'Dame una prenda de ropa con cuello.', 'Donne-moi un vêtement avec un col.'),
    Q('extra3-collar-5', 'collar', 'legendary', 'Name an animal with a fluffy collar', 'Nombra un animal con un cuello esponjoso', 'Nomme un animal avec un collier de fourrure'),
    Q('extra3-collar-6', 'collar', 'krillion', 'Can you name an animal with a fluffy collar?', '¿Puedes nombrar un animal con un cuello esponjoso?', 'Peux-tu nommer un animal avec un collier de fourrure ?'),
    Q('extra3-collar-7', 'collar', 'common', 'Think of an animal with a fluffy collar.', 'Piensa en un animal con un cuello esponjoso.', 'Pense à un animal avec un collier de fourrure.'),
    Q('extra3-collar-8', 'collar', 'uncommon', 'Give me an animal with a fluffy collar.', 'Dame un animal con un cuello esponjoso.', 'Donne-moi un animal avec un collier de fourrure.'),
    Q('extra3-collar-9', 'collar', 'schoolar', 'Name a thing with a collar for safety', 'Nombra algo con un cuello por seguridad', 'Nomme une chose avec un collier de sécurité'),
    Q('extra3-collar-10', 'collar', 'rare', 'Can you name a thing with a collar for safety?', '¿Puedes nombrar algo con un cuello por seguridad?', 'Peux-tu nommer une chose avec un collier de sécurité ?'),
    Q('extra3-collar-11', 'collar', 'legendary', 'Think of a thing with a collar for safety.', 'Piensa en algo con un cuello por seguridad.', 'Pense à une chose avec un collier de sécurité.'),
    Q('extra3-collar-12', 'collar', 'krillion', 'Give me a thing with a collar for safety.', 'Dame algo con un cuello por seguridad.', 'Donne-moi une chose avec un collier de sécurité.'),
    Q('extra3-collar-13', 'collar', 'common', 'Name a person who wears a collar to work', 'Nombra una persona que lleve cuello al trabajo', 'Nomme une personne qui porte un col au travail'),
    Q('extra3-collar-14', 'collar', 'uncommon', 'Can you name a person who wears a collar to work?', '¿Puedes nombrar una persona que lleve cuello al trabajo?', 'Peux-tu nommer une personne qui porte un col au travail ?'),
    Q('extra3-collar-15', 'collar', 'schoolar', 'Think of a person who wears a collar to work.', 'Piensa en una persona que lleve cuello al trabajo.', 'Pense à une personne qui porte un col au travail.'),
    Q('extra3-collar-16', 'collar', 'rare', 'Give me a person who wears a collar to work.', 'Dame una persona que lleve cuello al trabajo.', 'Donne-moi une personne qui porte un col au travail.'),
    Q('extra3-collar-17', 'collar', 'legendary', 'Name a collar you wear in winter', 'Nombra un cuello que se lleve en invierno', 'Nomme un col que l’on porte en hiver'),
    Q('extra3-collar-18', 'collar', 'krillion', 'Can you name a collar you wear in winter?', '¿Puedes nombrar un cuello que se lleve en invierno?', 'Peux-tu nommer un col que l’on porte en hiver ?'),
    Q('extra3-collar-19', 'collar', 'common', 'Think of a collar you wear in winter.', 'Piensa en un cuello que se lleve en invierno.', 'Pense à un col que l’on porte en hiver.'),
    Q('extra3-collar-20', 'collar', 'uncommon', 'Give me a collar you wear in winter.', 'Dame un cuello que se lleve en invierno.', 'Donne-moi un col que l’on porte en hiver.'),
    Q('extra3-collar-21', 'collar', 'schoolar', 'Name a collar on a uniform', 'Nombra un cuello de un uniforme', 'Nomme un col d’uniforme'),
    Q('extra3-collar-22', 'collar', 'rare', 'Can you name a collar on a uniform?', '¿Puedes nombrar un cuello de un uniforme?', 'Peux-tu nommer un col d’uniforme ?'),
    Q('extra3-collar-23', 'collar', 'legendary', 'Think of a collar on a uniform.', 'Piensa en un cuello de un uniforme.', 'Pense à un col d’uniforme.'),
    Q('extra3-collar-24', 'collar', 'krillion', 'Give me a collar on a uniform.', 'Dame un cuello de un uniforme.', 'Donne-moi un col d’uniforme.'),
    Q('extra3-collar-25', 'collar', 'common', 'Name a collar you might find in a pet shop', 'Nombra un cuello que puedas encontrar en una tienda de mascotas', 'Nomme un collier que l’on trouve en animalerie'),
    Q('extra3-collar-26', 'collar', 'uncommon', 'Can you name a collar you might find in a pet shop?', '¿Puedes nombrar un cuello que puedas encontrar en una tienda de mascotas?', 'Peux-tu nommer un collier que l’on trouve en animalerie ?'),
    Q('extra3-collar-27', 'collar', 'schoolar', 'Think of a collar you might find in a pet shop.', 'Piensa en un cuello que puedas encontrar en una tienda de mascotas.', 'Pense à un collier que l’on trouve en animalerie.'),
    Q('extra3-collar-28', 'collar', 'rare', 'Give me a collar you might find in a pet shop.', 'Dame un cuello que puedas encontrar en una tienda de mascotas.', 'Donne-moi un collier que l’on trouve en animalerie.'),
    Q('extra3-collar-29', 'collar', 'legendary', 'Name a collar that is part of a costume', 'Nombra un cuello que forme parte de un disfraz', 'Nomme un col qui fait partie d’un costume'),
    Q('extra3-collar-30', 'collar', 'krillion', 'Can you name a collar that is part of a costume?', '¿Puedes nombrar un cuello que forme parte de un disfraz?', 'Peux-tu nommer un col qui fait partie d’un costume ?'),
    Q('extra3-collar-31', 'collar', 'common', 'Think of a collar that is part of a costume.', 'Piensa en un cuello que forme parte de un disfraz.', 'Pense à un col qui fait partie d’un costume.'),
    Q('extra3-collar-32', 'collar', 'uncommon', 'Give me a collar that is part of a costume.', 'Dame un cuello que forme parte de un disfraz.', 'Donne-moi un col qui fait partie d’un costume.'),
    Q('extra3-food-1', 'food', 'common', 'Name a food you eat with a spoon', 'Nombra una comida que se coma con cuchara', 'Nomme un aliment que l’on mange à la cuillère'),
    Q('extra3-food-2', 'food', 'uncommon', 'Can you name a food you eat with a spoon?', '¿Puedes nombrar una comida que se coma con cuchara?', 'Peux-tu nommer un aliment que l’on mange à la cuillère ?'),
    Q('extra3-food-3', 'food', 'schoolar', 'Think of a food you eat with a spoon.', 'Piensa en una comida que se coma con cuchara.', 'Pense à un aliment que l’on mange à la cuillère.'),
    Q('extra3-food-4', 'food', 'rare', 'Give me a food you eat with a spoon.', 'Dame una comida que se coma con cuchara.', 'Donne-moi un aliment que l’on mange à la cuillère.'),
    Q('extra3-food-5', 'food', 'legendary', 'Name a food you eat with your hands', 'Nombra una comida que se coma con las manos', 'Nomme un aliment que l’on mange avec les mains'),
    Q('extra3-food-6', 'food', 'krillion', 'Can you name a food you eat with your hands?', '¿Puedes nombrar una comida que se coma con las manos?', 'Peux-tu nommer un aliment que l’on mange avec les mains ?'),
    Q('extra3-food-7', 'food', 'common', 'Think of a food you eat with your hands.', 'Piensa en una comida que se coma con las manos.', 'Pense à un aliment que l’on mange avec les mains.'),
    Q('extra3-food-8', 'food', 'uncommon', 'Give me a food you eat with your hands.', 'Dame una comida que se coma con las manos.', 'Donne-moi un aliment que l’on mange avec les mains.'),
    Q('extra3-food-9', 'food', 'schoolar', 'Name a food you eat for lunch', 'Nombra una comida que se coma en el almuerzo', 'Nomme un aliment que l’on mange au déjeuner'),
    Q('extra3-food-10', 'food', 'rare', 'Can you name a food you eat for lunch?', '¿Puedes nombrar una comida que se coma en el almuerzo?', 'Peux-tu nommer un aliment que l’on mange au déjeuner ?'),
    Q('extra3-food-11', 'food', 'legendary', 'Think of a food you eat for lunch.', 'Piensa en una comida que se coma en el almuerzo.', 'Pense à un aliment que l’on mange au déjeuner.'),
    Q('extra3-food-12', 'food', 'krillion', 'Give me a food you eat for lunch.', 'Dame una comida que se coma en el almuerzo.', 'Donne-moi un aliment que l’on mange au déjeuner.'),
    Q('extra3-food-13', 'food', 'common', 'Name a food you eat at a party', 'Nombra una comida que se coma en una fiesta', 'Nomme un aliment que l’on mange à une fête'),
    Q('extra3-food-14', 'food', 'uncommon', 'Can you name a food you eat at a party?', '¿Puedes nombrar una comida que se coma en una fiesta?', 'Peux-tu nommer un aliment que l’on mange à une fête ?'),
    Q('extra3-food-15', 'food', 'schoolar', 'Think of a food you eat at a party.', 'Piensa en una comida que se coma en una fiesta.', 'Pense à un aliment que l’on mange à une fête.'),
    Q('extra3-food-16', 'food', 'rare', 'Give me a food you eat at a party.', 'Dame una comida que se coma en una fiesta.', 'Donne-moi un aliment que l’on mange à une fête.'),
    Q('extra3-food-17', 'food', 'legendary', 'Name a food that is yellow', 'Nombra una comida amarilla', 'Nomme un aliment jaune'),
    Q('extra3-food-18', 'food', 'krillion', 'Can you name a food that is yellow?', '¿Puedes nombrar una comida amarilla?', 'Peux-tu nommer un aliment jaune ?'),
    Q('extra3-food-19', 'food', 'common', 'Think of a food that is yellow.', 'Piensa en una comida amarilla.', 'Pense à un aliment jaune.'),
    Q('extra3-food-20', 'food', 'uncommon', 'Give me a food that is yellow.', 'Dame una comida amarilla.', 'Donne-moi un aliment jaune.'),
    Q('extra3-food-21', 'food', 'schoolar', 'Name a food that is sweet', 'Nombra una comida dulce', 'Nomme un aliment sucré'),
    Q('extra3-food-22', 'food', 'rare', 'Can you name a food that is sweet?', '¿Puedes nombrar una comida dulce?', 'Peux-tu nommer un aliment sucré ?'),
    Q('extra3-food-23', 'food', 'legendary', 'Think of a food that is sweet.', 'Piensa en una comida dulce.', 'Pense à un aliment sucré.'),
    Q('extra3-food-24', 'food', 'krillion', 'Give me a food that is sweet.', 'Dame una comida dulce.', 'Donne-moi un aliment sucré.'),
    Q('extra3-food-25', 'food', 'common', 'Name a food that is salty', 'Nombra una comida salada', 'Nomme un aliment salé'),
    Q('extra3-food-26', 'food', 'uncommon', 'Can you name a food that is salty?', '¿Puedes nombrar una comida salada?', 'Peux-tu nommer un aliment salé ?'),
    Q('extra3-food-27', 'food', 'schoolar', 'Think of a food that is salty.', 'Piensa en una comida salada.', 'Pense à un aliment salé.'),
    Q('extra3-food-28', 'food', 'rare', 'Give me a food that is salty.', 'Dame una comida salada.', 'Donne-moi un aliment salé.'),
    Q('extra3-food-29', 'food', 'legendary', 'Name a food you can cook in five minutes', 'Nombra una comida que se pueda cocinar en cinco minutos', 'Nomme un aliment que l’on peut cuisiner en cinq minutes'),
    Q('extra3-food-30', 'food', 'krillion', 'Can you name a food you can cook in five minutes?', '¿Puedes nombrar una comida que se pueda cocinar en cinco minutos?', 'Peux-tu nommer un aliment que l’on peut cuisiner en cinq minutes ?'),
    Q('extra3-food-31', 'food', 'common', 'Think of a food you can cook in five minutes.', 'Piensa en una comida que se pueda cocinar en cinco minutos.', 'Pense à un aliment que l’on peut cuisiner en cinq minutes.'),
    Q('extra3-food-32', 'food', 'uncommon', 'Give me a food you can cook in five minutes.', 'Dame una comida que se pueda cocinar en cinco minutos.', 'Donne-moi un aliment que l’on peut cuisiner en cinq minutes.'),
    Q('extra3-countryA-1', 'countryA', 'common', 'Name a country that ends with the letter a', 'Nombra un país que termine con la letra a', 'Nomme un pays qui finit par la lettre a'),
    Q('extra3-countryA-2', 'countryA', 'uncommon', 'Can you name a country that ends with the letter a?', '¿Puedes nombrar un país que termine con la letra a?', 'Peux-tu nommer un pays qui finit par la lettre a ?'),
    Q('extra3-countryA-3', 'countryA', 'schoolar', 'Think of a country that ends with the letter a.', 'Piensa en un país que termine con la letra a.', 'Pense à un pays qui finit par la lettre a.'),
    Q('extra3-countryA-4', 'countryA', 'rare', 'Give me a country that ends with the letter a.', 'Dame un país que termine con la letra a.', 'Donne-moi un pays qui finit par la lettre a.'),
    Q('extra3-countryA-5', 'countryA', 'legendary', 'Name a country whose capital city ends in a', 'Nombra un país cuya capital termine en a', 'Nomme un pays dont la capitale finit par a'),
    Q('extra3-countryA-6', 'countryA', 'krillion', 'Can you name a country whose capital city ends in a?', '¿Puedes nombrar un país cuya capital termine en a?', 'Peux-tu nommer un pays dont la capitale finit par a ?'),
    Q('extra3-countryA-7', 'countryA', 'common', 'Think of a country whose capital city ends in a.', 'Piensa en un país cuya capital termine en a.', 'Pense à un pays dont la capitale finit par a.'),
    Q('extra3-countryA-8', 'countryA', 'uncommon', 'Give me a country whose capital city ends in a.', 'Dame un país cuya capital termine en a.', 'Donne-moi un pays dont la capitale finit par a.'),
    Q('extra3-countryA-9', 'countryA', 'schoolar', 'Name a country that begins with the letter A', 'Nombra un país que empiece por la letra A', 'Nomme un pays qui commence par la lettre A'),
    Q('extra3-countryA-10', 'countryA', 'rare', 'Can you name a country that begins with the letter A?', '¿Puedes nombrar un país que empiece por la letra A?', 'Peux-tu nommer un pays qui commence par la lettre A ?'),
    Q('extra3-countryA-11', 'countryA', 'legendary', 'Think of a country that begins with the letter A.', 'Piensa en un país que empiece por la letra A.', 'Pense à un pays qui commence par la lettre A.'),
    Q('extra3-countryA-12', 'countryA', 'krillion', 'Give me a country that begins with the letter A.', 'Dame un país que empiece por la letra A.', 'Donne-moi un pays qui commence par la lettre A.'),
    Q('extra3-countryA-13', 'countryA', 'common', 'Name a country with a coastline', 'Nombra un país con costa', 'Nomme un pays avec une côte'),
    Q('extra3-countryA-14', 'countryA', 'uncommon', 'Can you name a country with a coastline?', '¿Puedes nombrar un país con costa?', 'Peux-tu nommer un pays avec une côte ?'),
    Q('extra3-countryA-15', 'countryA', 'schoolar', 'Think of a country with a coastline.', 'Piensa en un país con costa.', 'Pense à un pays avec une côte.'),
    Q('extra3-countryA-16', 'countryA', 'rare', 'Give me a country with a coastline.', 'Dame un país con costa.', 'Donne-moi un pays avec une côte.'),
    Q('extra3-countryA-17', 'countryA', 'legendary', 'Name a country with a desert', 'Nombra un país con desierto', 'Nomme un pays avec un désert'),
    Q('extra3-countryA-18', 'countryA', 'krillion', 'Can you name a country with a desert?', '¿Puedes nombrar un país con desierto?', 'Peux-tu nommer un pays avec un désert ?'),
    Q('extra3-countryA-19', 'countryA', 'common', 'Think of a country with a desert.', 'Piensa en un país con desierto.', 'Pense à un pays avec un désert.'),
    Q('extra3-countryA-20', 'countryA', 'uncommon', 'Give me a country with a desert.', 'Dame un país con desierto.', 'Donne-moi un pays avec un désert.'),
    Q('extra3-countryA-21', 'countryA', 'schoolar', 'Name a country with mountains', 'Nombra un país con montañas', 'Nomme un pays avec des montagnes'),
    Q('extra3-countryA-22', 'countryA', 'rare', 'Can you name a country with mountains?', '¿Puedes nombrar un país con montañas?', 'Peux-tu nommer un pays avec des montagnes ?'),
    Q('extra3-countryA-23', 'countryA', 'legendary', 'Think of a country with mountains.', 'Piensa en un país con montañas.', 'Pense à un pays avec des montagnes.'),
    Q('extra3-countryA-24', 'countryA', 'krillion', 'Give me a country with mountains.', 'Dame un país con montañas.', 'Donne-moi un pays avec des montagnes.'),
    Q('extra3-countryA-25', 'countryA', 'common', 'Name a country in South America', 'Nombra un país de Sudamérica', 'Nomme un pays d’Amérique du Sud'),
    Q('extra3-countryA-26', 'countryA', 'uncommon', 'Can you name a country in South America?', '¿Puedes nombrar un país de Sudamérica?', 'Peux-tu nommer un pays d’Amérique du Sud ?'),
    Q('extra3-countryA-27', 'countryA', 'schoolar', 'Think of a country in South America.', 'Piensa en un país de Sudamérica.', 'Pense à un pays d’Amérique du Sud.'),
    Q('extra3-countryA-28', 'countryA', 'rare', 'Give me a country in South America.', 'Dame un país de Sudamérica.', 'Donne-moi un pays d’Amérique du Sud.'),
    Q('extra3-countryA-29', 'countryA', 'legendary', 'Name a country in Europe', 'Nombra un país de Europa', 'Nomme un pays d’Europe'),
    Q('extra3-countryA-30', 'countryA', 'krillion', 'Can you name a country in Europe?', '¿Puedes nombrar un país de Europa?', 'Peux-tu nommer un pays d’Europe ?'),
    Q('extra3-countryA-31', 'countryA', 'common', 'Think of a country in Europe.', 'Piensa en un país de Europa.', 'Pense à un pays d’Europe.'),
    Q('extra3-countryA-32', 'countryA', 'uncommon', 'Give me a country in Europe.', 'Dame un país de Europa.', 'Donne-moi un pays d’Europe.'),
    Q('extra3-shapeSides-1', 'shapeSides', 'common', 'Name a shape with three sides', 'Nombra una forma de tres lados', 'Nomme une forme à trois côtés'),
    Q('extra3-shapeSides-2', 'shapeSides', 'uncommon', 'Can you name a shape with three sides?', '¿Puedes nombrar una forma de tres lados?', 'Peux-tu nommer une forme à trois côtés ?'),
    Q('extra3-shapeSides-3', 'shapeSides', 'schoolar', 'Think of a shape with three sides.', 'Piensa en una forma de tres lados.', 'Pense à une forme à trois côtés.'),
    Q('extra3-shapeSides-4', 'shapeSides', 'rare', 'Give me a shape with three sides.', 'Dame una forma de tres lados.', 'Donne-moi une forme à trois côtés.'),
    Q('extra3-shapeSides-5', 'shapeSides', 'legendary', 'Name a shape with five sides', 'Nombra una forma de cinco lados', 'Nomme une forme à cinq côtés'),
    Q('extra3-shapeSides-6', 'shapeSides', 'krillion', 'Can you name a shape with five sides?', '¿Puedes nombrar una forma de cinco lados?', 'Peux-tu nommer une forme à cinq côtés ?'),
    Q('extra3-shapeSides-7', 'shapeSides', 'common', 'Think of a shape with five sides.', 'Piensa en una forma de cinco lados.', 'Pense à une forme à cinq côtés.'),
    Q('extra3-shapeSides-8', 'shapeSides', 'uncommon', 'Give me a shape with five sides.', 'Dame una forma de cinco lados.', 'Donne-moi une forme à cinq côtés.'),
    Q('extra3-shapeSides-9', 'shapeSides', 'schoolar', 'Name a shape with six sides', 'Nombra una forma de seis lados', 'Nomme une forme à six côtés'),
    Q('extra3-shapeSides-10', 'shapeSides', 'rare', 'Can you name a shape with six sides?', '¿Puedes nombrar una forma de seis lados?', 'Peux-tu nommer une forme à six côtés ?'),
    Q('extra3-shapeSides-11', 'shapeSides', 'legendary', 'Think of a shape with six sides.', 'Piensa en una forma de seis lados.', 'Pense à une forme à six côtés.'),
    Q('extra3-shapeSides-12', 'shapeSides', 'krillion', 'Give me a shape with six sides.', 'Dame una forma de seis lados.', 'Donne-moi une forme à six côtés.'),
    Q('extra3-shapeSides-13', 'shapeSides', 'common', 'Name a shape with eight sides', 'Nombra una forma de ocho lados', 'Nomme une forme à huit côtés'),
    Q('extra3-shapeSides-14', 'shapeSides', 'uncommon', 'Can you name a shape with eight sides?', '¿Puedes nombrar una forma de ocho lados?', 'Peux-tu nommer une forme à huit côtés ?'),
    Q('extra3-shapeSides-15', 'shapeSides', 'schoolar', 'Think of a shape with eight sides.', 'Piensa en una forma de ocho lados.', 'Pense à une forme à huit côtés.'),
    Q('extra3-shapeSides-16', 'shapeSides', 'rare', 'Give me a shape with eight sides.', 'Dame una forma de ocho lados.', 'Donne-moi une forme à huit côtés.'),
    Q('extra3-shapeSides-17', 'shapeSides', 'legendary', 'Name a shape with no straight sides', 'Nombra una forma sin lados rectos', 'Nomme une forme sans côtés droits'),
    Q('extra3-shapeSides-18', 'shapeSides', 'krillion', 'Can you name a shape with no straight sides?', '¿Puedes nombrar una forma sin lados rectos?', 'Peux-tu nommer une forme sans côtés droits ?'),
    Q('extra3-shapeSides-19', 'shapeSides', 'common', 'Think of a shape with no straight sides.', 'Piensa en una forma sin lados rectos.', 'Pense à une forme sans côtés droits.'),
    Q('extra3-shapeSides-20', 'shapeSides', 'uncommon', 'Give me a shape with no straight sides.', 'Dame una forma sin lados rectos.', 'Donne-moi une forme sans côtés droits.'),
    Q('extra3-shapeSides-21', 'shapeSides', 'schoolar', 'Name a shape you see in a classroom', 'Nombra una forma que veas en un aula', 'Nomme une forme que l’on voit en classe'),
    Q('extra3-shapeSides-22', 'shapeSides', 'rare', 'Can you name a shape you see in a classroom?', '¿Puedes nombrar una forma que veas en un aula?', 'Peux-tu nommer une forme que l’on voit en classe ?'),
    Q('extra3-shapeSides-23', 'shapeSides', 'legendary', 'Think of a shape you see in a classroom.', 'Piensa en una forma que veas en un aula.', 'Pense à une forme que l’on voit en classe.'),
    Q('extra3-shapeSides-24', 'shapeSides', 'krillion', 'Give me a shape you see in a classroom.', 'Dame una forma que veas en un aula.', 'Donne-moi une forme que l’on voit en classe.'),
    Q('extra3-shapeSides-25', 'shapeSides', 'common', 'Name a shape used on a road sign', 'Nombra una forma que se use en una señal de tráfico', 'Nomme une forme utilisée sur un panneau de signalisation'),
    Q('extra3-shapeSides-26', 'shapeSides', 'uncommon', 'Can you name a shape used on a road sign?', '¿Puedes nombrar una forma que se use en una señal de tráfico?', 'Peux-tu nommer une forme utilisée sur un panneau de signalisation ?'),
    Q('extra3-shapeSides-27', 'shapeSides', 'schoolar', 'Think of a shape used on a road sign.', 'Piensa en una forma que se use en una señal de tráfico.', 'Pense à une forme utilisée sur un panneau de signalisation.'),
    Q('extra3-shapeSides-28', 'shapeSides', 'rare', 'Give me a shape used on a road sign.', 'Dame una forma que se use en una señal de tráfico.', 'Donne-moi une forme utilisée sur un panneau de signalisation.'),
    Q('extra3-shapeSides-29', 'shapeSides', 'legendary', 'Name a shape with parallel sides', 'Nombra una forma con lados paralelos', 'Nomme une forme avec des côtés parallèles'),
    Q('extra3-shapeSides-30', 'shapeSides', 'krillion', 'Can you name a shape with parallel sides?', '¿Puedes nombrar una forma con lados paralelos?', 'Peux-tu nommer une forme avec des côtés parallèles ?'),
    Q('extra3-shapeSides-31', 'shapeSides', 'common', 'Think of a shape with parallel sides.', 'Piensa en una forma con lados paralelos.', 'Pense à une forme avec des côtés parallèles.'),
    Q('extra3-shapeSides-32', 'shapeSides', 'uncommon', 'Give me a shape with parallel sides.', 'Dame una forma con lados paralelos.', 'Donne-moi une forme avec des côtés parallèles.'),
    Q('extra3-scienceField-1', 'scienceField', 'common', 'Name a science that studies animals', 'Nombra una ciencia que estudie los animales', 'Nomme une science qui étudie les animaux'),
    Q('extra3-scienceField-2', 'scienceField', 'uncommon', 'Can you name a science that studies animals?', '¿Puedes nombrar una ciencia que estudie los animales?', 'Peux-tu nommer une science qui étudie les animaux ?'),
    Q('extra3-scienceField-3', 'scienceField', 'schoolar', 'Think of a science that studies animals.', 'Piensa en una ciencia que estudie los animales.', 'Pense à une science qui étudie les animaux.'),
    Q('extra3-scienceField-4', 'scienceField', 'rare', 'Give me a science that studies animals.', 'Dame una ciencia que estudie los animales.', 'Donne-moi une science qui étudie les animaux.'),
    Q('extra3-scienceField-5', 'scienceField', 'legendary', 'Name a science that studies plants', 'Nombra una ciencia que estudie las plantas', 'Nomme une science qui étudie les plantes'),
    Q('extra3-scienceField-6', 'scienceField', 'krillion', 'Can you name a science that studies plants?', '¿Puedes nombrar una ciencia que estudie las plantas?', 'Peux-tu nommer une science qui étudie les plantes ?'),
    Q('extra3-scienceField-7', 'scienceField', 'common', 'Think of a science that studies plants.', 'Piensa en una ciencia que estudie las plantas.', 'Pense à une science qui étudie les plantes.'),
    Q('extra3-scienceField-8', 'scienceField', 'uncommon', 'Give me a science that studies plants.', 'Dame una ciencia que estudie las plantas.', 'Donne-moi une science qui étudie les plantes.'),
    Q('extra3-scienceField-9', 'scienceField', 'schoolar', 'Name a science that studies the weather', 'Nombra una ciencia que estudie el clima', 'Nomme une science qui étudie le temps'),
    Q('extra3-scienceField-10', 'scienceField', 'rare', 'Can you name a science that studies the weather?', '¿Puedes nombrar una ciencia que estudie el clima?', 'Peux-tu nommer une science qui étudie le temps ?'),
    Q('extra3-scienceField-11', 'scienceField', 'legendary', 'Think of a science that studies the weather.', 'Piensa en una ciencia que estudie el clima.', 'Pense à une science qui étudie le temps.'),
    Q('extra3-scienceField-12', 'scienceField', 'krillion', 'Give me a science that studies the weather.', 'Dame una ciencia que estudie el clima.', 'Donne-moi une science qui étudie le temps.'),
    Q('extra3-scienceField-13', 'scienceField', 'common', 'Name a science that studies rocks', 'Nombra una ciencia que estudie las rocas', 'Nomme une science qui étudie les roches'),
    Q('extra3-scienceField-14', 'scienceField', 'uncommon', 'Can you name a science that studies rocks?', '¿Puedes nombrar una ciencia que estudie las rocas?', 'Peux-tu nommer une science qui étudie les roches ?'),
    Q('extra3-scienceField-15', 'scienceField', 'schoolar', 'Think of a science that studies rocks.', 'Piensa en una ciencia que estudie las rocas.', 'Pense à une science qui étudie les roches.'),
    Q('extra3-scienceField-16', 'scienceField', 'rare', 'Give me a science that studies rocks.', 'Dame una ciencia que estudie las rocas.', 'Donne-moi une science qui étudie les roches.'),
    Q('extra3-scienceField-17', 'scienceField', 'legendary', 'Name a science that studies numbers', 'Nombra una ciencia que estudie los números', 'Nomme une science qui étudie les nombres'),
    Q('extra3-scienceField-18', 'scienceField', 'krillion', 'Can you name a science that studies numbers?', '¿Puedes nombrar una ciencia que estudie los números?', 'Peux-tu nommer une science qui étudie les nombres ?'),
    Q('extra3-scienceField-19', 'scienceField', 'common', 'Think of a science that studies numbers.', 'Piensa en una ciencia que estudie los números.', 'Pense à une science qui étudie les nombres.'),
    Q('extra3-scienceField-20', 'scienceField', 'uncommon', 'Give me a science that studies numbers.', 'Dame una ciencia que estudie los números.', 'Donne-moi une science qui étudie les nombres.'),
    Q('extra3-scienceField-21', 'scienceField', 'schoolar', 'Name a science that studies the human mind', 'Nombra una ciencia que estudie la mente humana', 'Nomme une science qui étudie l’esprit humain'),
    Q('extra3-scienceField-22', 'scienceField', 'rare', 'Can you name a science that studies the human mind?', '¿Puedes nombrar una ciencia que estudie la mente humana?', 'Peux-tu nommer une science qui étudie l’esprit humain ?'),
    Q('extra3-scienceField-23', 'scienceField', 'legendary', 'Think of a science that studies the human mind.', 'Piensa en una ciencia que estudie la mente humana.', 'Pense à une science qui étudie l’esprit humain.'),
    Q('extra3-scienceField-24', 'scienceField', 'krillion', 'Give me a science that studies the human mind.', 'Dame una ciencia que estudie la mente humana.', 'Donne-moi une science qui étudie l’esprit humain.'),
    Q('extra3-scienceField-25', 'scienceField', 'common', 'Name a science that studies stars', 'Nombra una ciencia que estudie las estrellas', 'Nomme une science qui étudie les étoiles'),
    Q('extra3-scienceField-26', 'scienceField', 'uncommon', 'Can you name a science that studies stars?', '¿Puedes nombrar una ciencia que estudie las estrellas?', 'Peux-tu nommer une science qui étudie les étoiles ?'),
    Q('extra3-scienceField-27', 'scienceField', 'schoolar', 'Think of a science that studies stars.', 'Piensa en una ciencia que estudie las estrellas.', 'Pense à une science qui étudie les étoiles.'),
    Q('extra3-scienceField-28', 'scienceField', 'rare', 'Give me a science that studies stars.', 'Dame una ciencia que estudie las estrellas.', 'Donne-moi une science qui étudie les étoiles.'),
    Q('extra3-scienceField-29', 'scienceField', 'legendary', 'Name a science that studies matter and energy', 'Nombra una ciencia que estudie la materia y la energía', 'Nomme une science qui étudie la matière et l’énergie'),
    Q('extra3-scienceField-30', 'scienceField', 'krillion', 'Can you name a science that studies matter and energy?', '¿Puedes nombrar una ciencia que estudie la materia y la energía?', 'Peux-tu nommer une science qui étudie la matière et l’énergie ?'),
    Q('extra3-scienceField-31', 'scienceField', 'common', 'Think of a science that studies matter and energy.', 'Piensa en una ciencia que estudie la materia y la energía.', 'Pense à une science qui étudie la matière et l’énergie.'),
    Q('extra3-scienceField-32', 'scienceField', 'uncommon', 'Give me a science that studies matter and energy.', 'Dame una ciencia que estudie la materia y la energía.', 'Donne-moi une science qui étudie la matière et l’énergie.'),
    Q('extra3-phoneFeature-1', 'phoneFeature', 'common', 'Name a way to unlock a phone', 'Nombra una forma de desbloquear un móvil', 'Nomme un moyen de déverrouiller un téléphone'),
    Q('extra3-phoneFeature-2', 'phoneFeature', 'uncommon', 'Can you name a way to unlock a phone?', '¿Puedes nombrar una forma de desbloquear un móvil?', 'Peux-tu nommer un moyen de déverrouiller un téléphone ?'),
    Q('extra3-phoneFeature-3', 'phoneFeature', 'schoolar', 'Think of a way to unlock a phone.', 'Piensa en una forma de desbloquear un móvil.', 'Pense à un moyen de déverrouiller un téléphone.'),
    Q('extra3-phoneFeature-4', 'phoneFeature', 'rare', 'Give me a way to unlock a phone.', 'Dame una forma de desbloquear un móvil.', 'Donne-moi un moyen de déverrouiller un téléphone.'),
    Q('extra3-phoneFeature-5', 'phoneFeature', 'legendary', 'Name an app you can use on a phone', 'Nombra una aplicación que se use en un móvil', 'Nomme une application que l’on utilise sur un téléphone'),
    Q('extra3-phoneFeature-6', 'phoneFeature', 'krillion', 'Can you name an app you can use on a phone?', '¿Puedes nombrar una aplicación que se use en un móvil?', 'Peux-tu nommer une application que l’on utilise sur un téléphone ?'),
    Q('extra3-phoneFeature-7', 'phoneFeature', 'common', 'Think of an app you can use on a phone.', 'Piensa en una aplicación que se use en un móvil.', 'Pense à une application que l’on utilise sur un téléphone.'),
    Q('extra3-phoneFeature-8', 'phoneFeature', 'uncommon', 'Give me an app you can use on a phone.', 'Dame una aplicación que se use en un móvil.', 'Donne-moi une application que l’on utilise sur un téléphone.'),
    Q('extra3-phoneFeature-9', 'phoneFeature', 'schoolar', 'Name something a phone can connect to', 'Nombra algo a lo que se pueda conectar un móvil', 'Nomme une chose à laquelle un téléphone peut se connecter'),
    Q('extra3-phoneFeature-10', 'phoneFeature', 'rare', 'Can you name something a phone can connect to?', '¿Puedes nombrar algo a lo que se pueda conectar un móvil?', 'Peux-tu nommer une chose à laquelle un téléphone peut se connecter ?'),
    Q('extra3-phoneFeature-11', 'phoneFeature', 'legendary', 'Think of something a phone can connect to.', 'Piensa en algo a lo que se pueda conectar un móvil.', 'Pense à une chose à laquelle un téléphone peut se connecter.'),
    Q('extra3-phoneFeature-12', 'phoneFeature', 'krillion', 'Give me something a phone can connect to.', 'Dame algo a lo que se pueda conectar un móvil.', 'Donne-moi une chose à laquelle un téléphone peut se connecter.'),
    Q('extra3-phoneFeature-13', 'phoneFeature', 'common', 'Name a part of a phone you can touch', 'Nombra una parte de un móvil que se pueda tocar', 'Nomme une partie d’un téléphone que l’on peut toucher'),
    Q('extra3-phoneFeature-14', 'phoneFeature', 'uncommon', 'Can you name a part of a phone you can touch?', '¿Puedes nombrar una parte de un móvil que se pueda tocar?', 'Peux-tu nommer une partie d’un téléphone que l’on peut toucher ?'),
    Q('extra3-phoneFeature-15', 'phoneFeature', 'schoolar', 'Think of a part of a phone you can touch.', 'Piensa en una parte de un móvil que se pueda tocar.', 'Pense à une partie d’un téléphone que l’on peut toucher.'),
    Q('extra3-phoneFeature-16', 'phoneFeature', 'rare', 'Give me a part of a phone you can touch.', 'Dame una parte de un móvil que se pueda tocar.', 'Donne-moi une partie d’un téléphone que l’on peut toucher.'),
    Q('extra3-phoneFeature-17', 'phoneFeature', 'legendary', 'Name a phone feature used for photos', 'Nombra una función del móvil para hacer fotos', 'Nomme une fonction du téléphone pour les photos'),
    Q('extra3-phoneFeature-18', 'phoneFeature', 'krillion', 'Can you name a phone feature used for photos?', '¿Puedes nombrar una función del móvil para hacer fotos?', 'Peux-tu nommer une fonction du téléphone pour les photos ?'),
    Q('extra3-phoneFeature-19', 'phoneFeature', 'common', 'Think of a phone feature used for photos.', 'Piensa en una función del móvil para hacer fotos.', 'Pense à une fonction du téléphone pour les photos.'),
    Q('extra3-phoneFeature-20', 'phoneFeature', 'uncommon', 'Give me a phone feature used for photos.', 'Dame una función del móvil para hacer fotos.', 'Donne-moi une fonction du téléphone pour les photos.'),
    Q('extra3-phoneFeature-21', 'phoneFeature', 'schoolar', 'Name a phone feature used for messages', 'Nombra una función del móvil para enviar mensajes', 'Nomme une fonction du téléphone pour les messages'),
    Q('extra3-phoneFeature-22', 'phoneFeature', 'rare', 'Can you name a phone feature used for messages?', '¿Puedes nombrar una función del móvil para enviar mensajes?', 'Peux-tu nommer une fonction du téléphone pour les messages ?'),
    Q('extra3-phoneFeature-23', 'phoneFeature', 'legendary', 'Think of a phone feature used for messages.', 'Piensa en una función del móvil para enviar mensajes.', 'Pense à une fonction du téléphone pour les messages.'),
    Q('extra3-phoneFeature-24', 'phoneFeature', 'krillion', 'Give me a phone feature used for messages.', 'Dame una función del móvil para enviar mensajes.', 'Donne-moi une fonction du téléphone pour les messages.'),
    Q('extra3-phoneFeature-25', 'phoneFeature', 'common', 'Name a phone feature that uses sound', 'Nombra una función del móvil que use sonido', 'Nomme une fonction du téléphone qui utilise le son'),
    Q('extra3-phoneFeature-26', 'phoneFeature', 'uncommon', 'Can you name a phone feature that uses sound?', '¿Puedes nombrar una función del móvil que use sonido?', 'Peux-tu nommer une fonction du téléphone qui utilise le son ?'),
    Q('extra3-phoneFeature-27', 'phoneFeature', 'schoolar', 'Think of a phone feature that uses sound.', 'Piensa en una función del móvil que use sonido.', 'Pense à une fonction du téléphone qui utilise le son.'),
    Q('extra3-phoneFeature-28', 'phoneFeature', 'rare', 'Give me a phone feature that uses sound.', 'Dame una función del móvil que use sonido.', 'Donne-moi une fonction du téléphone qui utilise le son.'),
    Q('extra3-phoneFeature-29', 'phoneFeature', 'legendary', 'Name a phone feature that helps you find your way', 'Nombra una función del móvil que ayude a orientarse', 'Nomme une fonction du téléphone qui aide à s’orienter'),
    Q('extra3-phoneFeature-30', 'phoneFeature', 'krillion', 'Can you name a phone feature that helps you find your way?', '¿Puedes nombrar una función del móvil que ayude a orientarse?', 'Peux-tu nommer une fonction du téléphone qui aide à s’orienter ?'),
    Q('extra3-phoneFeature-31', 'phoneFeature', 'common', 'Think of a phone feature that helps you find your way.', 'Piensa en una función del móvil que ayude a orientarse.', 'Pense à une fonction du téléphone qui aide à s’orienter.'),
    Q('extra3-phoneFeature-32', 'phoneFeature', 'uncommon', 'Give me a phone feature that helps you find your way.', 'Dame una función del móvil que ayude a orientarse.', 'Donne-moi une fonction du téléphone qui aide à s’orienter.'),
    Q('extra3-rolls-1', 'rolls', 'common', 'Name a round food that rolls', 'Nombra una comida redonda que ruede', 'Nomme un aliment rond qui roule'),
    Q('extra3-rolls-2', 'rolls', 'uncommon', 'Can you name a round food that rolls?', '¿Puedes nombrar una comida redonda que ruede?', 'Peux-tu nommer un aliment rond qui roule ?'),
    Q('extra3-rolls-3', 'rolls', 'schoolar', 'Think of a round food that rolls.', 'Piensa en una comida redonda que ruede.', 'Pense à un aliment rond qui roule.'),
    Q('extra3-rolls-4', 'rolls', 'rare', 'Give me a round food that rolls.', 'Dame una comida redonda que ruede.', 'Donne-moi un aliment rond qui roule.'),
    Q('extra3-rolls-5', 'rolls', 'legendary', 'Name a toy that rolls', 'Nombra un juguete que ruede', 'Nomme un jouet qui roule'),
    Q('extra3-rolls-6', 'rolls', 'krillion', 'Can you name a toy that rolls?', '¿Puedes nombrar un juguete que ruede?', 'Peux-tu nommer un jouet qui roule ?'),
    Q('extra3-rolls-7', 'rolls', 'common', 'Think of a toy that rolls.', 'Piensa en un juguete que ruede.', 'Pense à un jouet qui roule.'),
    Q('extra3-rolls-8', 'rolls', 'uncommon', 'Give me a toy that rolls.', 'Dame un juguete que ruede.', 'Donne-moi un jouet qui roule.'),
    Q('extra3-rolls-9', 'rolls', 'schoolar', 'Name a wheeled thing that rolls', 'Nombra algo con ruedas que ruede', 'Nomme une chose à roues qui roule'),
    Q('extra3-rolls-10', 'rolls', 'rare', 'Can you name a wheeled thing that rolls?', '¿Puedes nombrar algo con ruedas que ruede?', 'Peux-tu nommer une chose à roues qui roule ?'),
    Q('extra3-rolls-11', 'rolls', 'legendary', 'Think of a wheeled thing that rolls.', 'Piensa en algo con ruedas que ruede.', 'Pense à une chose à roues qui roule.'),
    Q('extra3-rolls-12', 'rolls', 'krillion', 'Give me a wheeled thing that rolls.', 'Dame algo con ruedas que ruede.', 'Donne-moi une chose à roues qui roule.'),
    Q('extra3-rolls-13', 'rolls', 'common', 'Name a sports ball that rolls', 'Nombra una pelota de deporte que ruede', 'Nomme une balle de sport qui roule'),
    Q('extra3-rolls-14', 'rolls', 'uncommon', 'Can you name a sports ball that rolls?', '¿Puedes nombrar una pelota de deporte que ruede?', 'Peux-tu nommer une balle de sport qui roule ?'),
    Q('extra3-rolls-15', 'rolls', 'schoolar', 'Think of a sports ball that rolls.', 'Piensa en una pelota de deporte que ruede.', 'Pense à une balle de sport qui roule.'),
    Q('extra3-rolls-16', 'rolls', 'rare', 'Give me a sports ball that rolls.', 'Dame una pelota de deporte que ruede.', 'Donne-moi une balle de sport qui roule.'),
    Q('extra3-rolls-17', 'rolls', 'legendary', 'Name something that rolls down a hill', 'Nombra algo que ruede por una colina', 'Nomme une chose qui roule en bas d’une colline'),
    Q('extra3-rolls-18', 'rolls', 'krillion', 'Can you name something that rolls down a hill?', '¿Puedes nombrar algo que ruede por una colina?', 'Peux-tu nommer une chose qui roule en bas d’une colline ?'),
    Q('extra3-rolls-19', 'rolls', 'common', 'Think of something that rolls down a hill.', 'Piensa en algo que ruede por una colina.', 'Pense à une chose qui roule en bas d’une colline.'),
    Q('extra3-rolls-20', 'rolls', 'uncommon', 'Give me something that rolls down a hill.', 'Dame algo que ruede por una colina.', 'Donne-moi une chose qui roule en bas d’une colline.'),
    Q('extra3-rolls-21', 'rolls', 'schoolar', 'Name a vehicle part that rolls', 'Nombra una pieza de un vehículo que ruede', 'Nomme une pièce de véhicule qui roule'),
    Q('extra3-rolls-22', 'rolls', 'rare', 'Can you name a vehicle part that rolls?', '¿Puedes nombrar una pieza de un vehículo que ruede?', 'Peux-tu nommer une pièce de véhicule qui roule ?'),
    Q('extra3-rolls-23', 'rolls', 'legendary', 'Think of a vehicle part that rolls.', 'Piensa en una pieza de un vehículo que ruede.', 'Pense à une pièce de véhicule qui roule.'),
    Q('extra3-rolls-24', 'rolls', 'krillion', 'Give me a vehicle part that rolls.', 'Dame una pieza de un vehículo que ruede.', 'Donne-moi une pièce de véhicule qui roule.'),
    Q('extra3-rolls-25', 'rolls', 'common', 'Name a small thing that rolls on a table', 'Nombra algo pequeño que ruede sobre una mesa', 'Nomme un petit objet qui roule sur une table'),
    Q('extra3-rolls-26', 'rolls', 'uncommon', 'Can you name a small thing that rolls on a table?', '¿Puedes nombrar algo pequeño que ruede sobre una mesa?', 'Peux-tu nommer un petit objet qui roule sur une table ?'),
    Q('extra3-rolls-27', 'rolls', 'schoolar', 'Think of a small thing that rolls on a table.', 'Piensa en algo pequeño que ruede sobre una mesa.', 'Pense à un petit objet qui roule sur une table.'),
    Q('extra3-rolls-28', 'rolls', 'rare', 'Give me a small thing that rolls on a table.', 'Dame algo pequeño que ruede sobre una mesa.', 'Donne-moi un petit objet qui roule sur une table.'),
    Q('extra3-rolls-29', 'rolls', 'legendary', 'Name a big thing that rolls on the ground', 'Nombra algo grande que ruede por el suelo', 'Nomme une grande chose qui roule par terre'),
    Q('extra3-rolls-30', 'rolls', 'krillion', 'Can you name a big thing that rolls on the ground?', '¿Puedes nombrar algo grande que ruede por el suelo?', 'Peux-tu nommer une grande chose qui roule par terre ?'),
    Q('extra3-rolls-31', 'rolls', 'common', 'Think of a big thing that rolls on the ground.', 'Piensa en algo grande que ruede por el suelo.', 'Pense à une grande chose qui roule par terre.'),
    Q('extra3-rolls-32', 'rolls', 'uncommon', 'Give me a big thing that rolls on the ground.', 'Dame algo grande que ruede por el suelo.', 'Donne-moi une grande chose qui roule par terre.'),
    Q('extra3-tree-1', 'tree', 'common', 'Name a tree with needles', 'Nombra un árbol con agujas', 'Nomme un arbre avec des aiguilles'),
    Q('extra3-tree-2', 'tree', 'uncommon', 'Can you name a tree with needles?', '¿Puedes nombrar un árbol con agujas?', 'Peux-tu nommer un arbre avec des aiguilles ?'),
    Q('extra3-tree-3', 'tree', 'schoolar', 'Think of a tree with needles.', 'Piensa en un árbol con agujas.', 'Pense à un arbre avec des aiguilles.'),
    Q('extra3-tree-4', 'tree', 'rare', 'Give me a tree with needles.', 'Dame un árbol con agujas.', 'Donne-moi un arbre avec des aiguilles.'),
    Q('extra3-tree-5', 'tree', 'legendary', 'Name a tree with broad leaves', 'Nombra un árbol de hoja ancha', 'Nomme un arbre à larges feuilles'),
    Q('extra3-tree-6', 'tree', 'krillion', 'Can you name a tree with broad leaves?', '¿Puedes nombrar un árbol de hoja ancha?', 'Peux-tu nommer un arbre à larges feuilles ?'),
    Q('extra3-tree-7', 'tree', 'common', 'Think of a tree with broad leaves.', 'Piensa en un árbol de hoja ancha.', 'Pense à un arbre à larges feuilles.'),
    Q('extra3-tree-8', 'tree', 'uncommon', 'Give me a tree with broad leaves.', 'Dame un árbol de hoja ancha.', 'Donne-moi un arbre à larges feuilles.'),
    Q('extra3-tree-9', 'tree', 'schoolar', 'Name a tree that grows in a desert', 'Nombra un árbol que crezca en el desierto', 'Nomme un arbre qui pousse dans un désert'),
    Q('extra3-tree-10', 'tree', 'rare', 'Can you name a tree that grows in a desert?', '¿Puedes nombrar un árbol que crezca en el desierto?', 'Peux-tu nommer un arbre qui pousse dans un désert ?'),
    Q('extra3-tree-11', 'tree', 'legendary', 'Think of a tree that grows in a desert.', 'Piensa en un árbol que crezca en el desierto.', 'Pense à un arbre qui pousse dans un désert.'),
    Q('extra3-tree-12', 'tree', 'krillion', 'Give me a tree that grows in a desert.', 'Dame un árbol que crezca en el desierto.', 'Donne-moi un arbre qui pousse dans un désert.'),
    Q('extra3-tree-13', 'tree', 'common', 'Name a tree that grows near water', 'Nombra un árbol que crezca cerca del agua', 'Nomme un arbre qui pousse près de l’eau'),
    Q('extra3-tree-14', 'tree', 'uncommon', 'Can you name a tree that grows near water?', '¿Puedes nombrar un árbol que crezca cerca del agua?', 'Peux-tu nommer un arbre qui pousse près de l’eau ?'),
    Q('extra3-tree-15', 'tree', 'schoolar', 'Think of a tree that grows near water.', 'Piensa en un árbol que crezca cerca del agua.', 'Pense à un arbre qui pousse près de l’eau.'),
    Q('extra3-tree-16', 'tree', 'rare', 'Give me a tree that grows near water.', 'Dame un árbol que crezca cerca del agua.', 'Donne-moi un arbre qui pousse près de l’eau.'),
    Q('extra3-tree-17', 'tree', 'legendary', 'Name a tree with a very thick trunk', 'Nombra un árbol con un tronco muy grueso', 'Nomme un arbre au tronc très épais'),
    Q('extra3-tree-18', 'tree', 'krillion', 'Can you name a tree with a very thick trunk?', '¿Puedes nombrar un árbol con un tronco muy grueso?', 'Peux-tu nommer un arbre au tronc très épais ?'),
    Q('extra3-tree-19', 'tree', 'common', 'Think of a tree with a very thick trunk.', 'Piensa en un árbol con un tronco muy grueso.', 'Pense à un arbre au tronc très épais.'),
    Q('extra3-tree-20', 'tree', 'uncommon', 'Give me a tree with a very thick trunk.', 'Dame un árbol con un tronco muy grueso.', 'Donne-moi un arbre au tronc très épais.'),
    Q('extra3-tree-21', 'tree', 'schoolar', 'Name a tree that flowers in spring', 'Nombra un árbol que florezca en primavera', 'Nomme un arbre qui fleurit au printemps'),
    Q('extra3-tree-22', 'tree', 'rare', 'Can you name a tree that flowers in spring?', '¿Puedes nombrar un árbol que florezca en primavera?', 'Peux-tu nommer un arbre qui fleurit au printemps ?'),
    Q('extra3-tree-23', 'tree', 'legendary', 'Think of a tree that flowers in spring.', 'Piensa en un árbol que florezca en primavera.', 'Pense à un arbre qui fleurit au printemps.'),
    Q('extra3-tree-24', 'tree', 'krillion', 'Give me a tree that flowers in spring.', 'Dame un árbol que florezca en primavera.', 'Donne-moi un arbre qui fleurit au printemps.'),
    Q('extra3-tree-25', 'tree', 'common', 'Name a tree that loses its leaves in winter', 'Nombra un árbol que pierda sus hojas en invierno', 'Nomme un arbre qui perd ses feuilles en hiver'),
    Q('extra3-tree-26', 'tree', 'uncommon', 'Can you name a tree that loses its leaves in winter?', '¿Puedes nombrar un árbol que pierda sus hojas en invierno?', 'Peux-tu nommer un arbre qui perd ses feuilles en hiver ?'),
    Q('extra3-tree-27', 'tree', 'schoolar', 'Think of a tree that loses its leaves in winter.', 'Piensa en un árbol que pierda sus hojas en invierno.', 'Pense à un arbre qui perd ses feuilles en hiver.'),
    Q('extra3-tree-28', 'tree', 'rare', 'Give me a tree that loses its leaves in winter.', 'Dame un árbol que pierda sus hojas en invierno.', 'Donne-moi un arbre qui perd ses feuilles en hiver.'),
    Q('extra3-tree-29', 'tree', 'legendary', 'Name a tree you might find in a park', 'Nombra un árbol que puedas encontrar en un parque', 'Nomme un arbre que l’on trouve dans un parc'),
    Q('extra3-tree-30', 'tree', 'krillion', 'Can you name a tree you might find in a park?', '¿Puedes nombrar un árbol que puedas encontrar en un parque?', 'Peux-tu nommer un arbre que l’on trouve dans un parc ?'),
    Q('extra3-tree-31', 'tree', 'common', 'Think of a tree you might find in a park.', 'Piensa en un árbol que puedas encontrar en un parque.', 'Pense à un arbre que l’on trouve dans un parc.'),
    Q('extra3-tree-32', 'tree', 'uncommon', 'Give me a tree you might find in a park.', 'Dame un árbol que puedas encontrar en un parque.', 'Donne-moi un arbre que l’on trouve dans un parc.'),
    Q('extra3-drinkCan-1', 'drinkCan', 'common', 'Name a soft drink in a can', 'Nombra un refresco en lata', 'Nomme un soda en canette'),
    Q('extra3-drinkCan-2', 'drinkCan', 'uncommon', 'Can you name a soft drink in a can?', '¿Puedes nombrar un refresco en lata?', 'Peux-tu nommer un soda en canette ?'),
    Q('extra3-drinkCan-3', 'drinkCan', 'schoolar', 'Think of a soft drink in a can.', 'Piensa en un refresco en lata.', 'Pense à un soda en canette.'),
    Q('extra3-drinkCan-4', 'drinkCan', 'rare', 'Give me a soft drink in a can.', 'Dame un refresco en lata.', 'Donne-moi un soda en canette.'),
    Q('extra3-drinkCan-5', 'drinkCan', 'legendary', 'Name a fruit juice sold in a can', 'Nombra un zumo de fruta que se venda en lata', 'Nomme un jus de fruit vendu en canette'),
    Q('extra3-drinkCan-6', 'drinkCan', 'krillion', 'Can you name a fruit juice sold in a can?', '¿Puedes nombrar un zumo de fruta que se venda en lata?', 'Peux-tu nommer un jus de fruit vendu en canette ?'),
    Q('extra3-drinkCan-7', 'drinkCan', 'common', 'Think of a fruit juice sold in a can.', 'Piensa en un zumo de fruta que se venda en lata.', 'Pense à un jus de fruit vendu en canette.'),
    Q('extra3-drinkCan-8', 'drinkCan', 'uncommon', 'Give me a fruit juice sold in a can.', 'Dame un zumo de fruta que se venda en lata.', 'Donne-moi un jus de fruit vendu en canette.'),
    Q('extra3-drinkCan-9', 'drinkCan', 'schoolar', 'Name a canned drink people have at breakfast', 'Nombra una bebida en lata que se tome en el desayuno', 'Nomme une boisson en canette que l’on prend au petit-déjeuner'),
    Q('extra3-drinkCan-10', 'drinkCan', 'rare', 'Can you name a canned drink people have at breakfast?', '¿Puedes nombrar una bebida en lata que se tome en el desayuno?', 'Peux-tu nommer une boisson en canette que l’on prend au petit-déjeuner ?'),
    Q('extra3-drinkCan-11', 'drinkCan', 'legendary', 'Think of a canned drink people have at breakfast.', 'Piensa en una bebida en lata que se tome en el desayuno.', 'Pense à une boisson en canette que l’on prend au petit-déjeuner.'),
    Q('extra3-drinkCan-12', 'drinkCan', 'krillion', 'Give me a canned drink people have at breakfast.', 'Dame una bebida en lata que se tome en el desayuno.', 'Donne-moi une boisson en canette que l’on prend au petit-déjeuner.'),
    Q('extra3-drinkCan-13', 'drinkCan', 'common', 'Name a drink in a can that is sweet', 'Nombra una bebida en lata que sea dulce', 'Nomme une boisson en canette qui est sucrée'),
    Q('extra3-drinkCan-14', 'drinkCan', 'uncommon', 'Can you name a drink in a can that is sweet?', '¿Puedes nombrar una bebida en lata que sea dulce?', 'Peux-tu nommer une boisson en canette qui est sucrée ?'),
    Q('extra3-drinkCan-15', 'drinkCan', 'schoolar', 'Think of a drink in a can that is sweet.', 'Piensa en una bebida en lata que sea dulce.', 'Pense à une boisson en canette qui est sucrée.'),
    Q('extra3-drinkCan-16', 'drinkCan', 'rare', 'Give me a drink in a can that is sweet.', 'Dame una bebida en lata que sea dulce.', 'Donne-moi une boisson en canette qui est sucrée.'),
    Q('extra3-drinkCan-17', 'drinkCan', 'legendary', 'Name a drink in a can that is not fizzy', 'Nombra una bebida en lata que no tenga gas', 'Nomme une boisson en canette qui n’est pas gazeuse'),
    Q('extra3-drinkCan-18', 'drinkCan', 'krillion', 'Can you name a drink in a can that is not fizzy?', '¿Puedes nombrar una bebida en lata que no tenga gas?', 'Peux-tu nommer une boisson en canette qui n’est pas gazeuse ?'),
    Q('extra3-drinkCan-19', 'drinkCan', 'common', 'Think of a drink in a can that is not fizzy.', 'Piensa en una bebida en lata que no tenga gas.', 'Pense à une boisson en canette qui n’est pas gazeuse.'),
    Q('extra3-drinkCan-20', 'drinkCan', 'uncommon', 'Give me a drink in a can that is not fizzy.', 'Dame una bebida en lata que no tenga gas.', 'Donne-moi une boisson en canette qui n’est pas gazeuse.'),
    Q('extra3-drinkCan-21', 'drinkCan', 'schoolar', 'Name an energy drink sold in a can', 'Nombra una bebida energética que se venda en lata', 'Nomme une boisson énergisante vendue en canette'),
    Q('extra3-drinkCan-22', 'drinkCan', 'rare', 'Can you name an energy drink sold in a can?', '¿Puedes nombrar una bebida energética que se venda en lata?', 'Peux-tu nommer une boisson énergisante vendue en canette ?'),
    Q('extra3-drinkCan-23', 'drinkCan', 'legendary', 'Think of an energy drink sold in a can.', 'Piensa en una bebida energética que se venda en lata.', 'Pense à une boisson énergisante vendue en canette.'),
    Q('extra3-drinkCan-24', 'drinkCan', 'krillion', 'Give me an energy drink sold in a can.', 'Dame una bebida energética que se venda en lata.', 'Donne-moi une boisson énergisante vendue en canette.'),
    Q('extra3-drinkCan-25', 'drinkCan', 'common', 'Name a drink in a can with a strong flavour', 'Nombra una bebida en lata con un sabor fuerte', 'Nomme une boisson en canette au goût fort'),
    Q('extra3-drinkCan-26', 'drinkCan', 'uncommon', 'Can you name a drink in a can with a strong flavour?', '¿Puedes nombrar una bebida en lata con un sabor fuerte?', 'Peux-tu nommer une boisson en canette au goût fort ?'),
    Q('extra3-drinkCan-27', 'drinkCan', 'schoolar', 'Think of a drink in a can with a strong flavour.', 'Piensa en una bebida en lata con un sabor fuerte.', 'Pense à une boisson en canette au goût fort.'),
    Q('extra3-drinkCan-28', 'drinkCan', 'rare', 'Give me a drink in a can with a strong flavour.', 'Dame una bebida en lata con un sabor fuerte.', 'Donne-moi une boisson en canette au goût fort.'),
    Q('extra3-drinkCan-29', 'drinkCan', 'legendary', 'Name a drink in a can you would take on a picnic', 'Nombra una bebida en lata que llevarías de picnic', 'Nomme une boisson en canette que l’on emporte en pique-nique'),
    Q('extra3-drinkCan-30', 'drinkCan', 'krillion', 'Can you name a drink in a can you would take on a picnic?', '¿Puedes nombrar una bebida en lata que llevarías de picnic?', 'Peux-tu nommer une boisson en canette que l’on emporte en pique-nique ?'),
    Q('extra3-drinkCan-31', 'drinkCan', 'common', 'Think of a drink in a can you would take on a picnic.', 'Piensa en una bebida en lata que llevarías de picnic.', 'Pense à une boisson en canette que l’on emporte en pique-nique.'),
    Q('extra3-drinkCan-32', 'drinkCan', 'uncommon', 'Give me a drink in a can you would take on a picnic.', 'Dame una bebida en lata que llevarías de picnic.', 'Donne-moi une boisson en canette que l’on emporte en pique-nique.'),
    Q('extra3-oneName-1', 'oneName', 'common', 'Name a singer known by one name', 'Nombra un cantante conocido por un solo nombre', 'Nomme un chanteur connu par un seul nom'),
    Q('extra3-oneName-2', 'oneName', 'uncommon', 'Can you name a singer known by one name?', '¿Puedes nombrar un cantante conocido por un solo nombre?', 'Peux-tu nommer un chanteur connu par un seul nom ?'),
    Q('extra3-oneName-3', 'oneName', 'schoolar', 'Think of a singer known by one name.', 'Piensa en un cantante conocido por un solo nombre.', 'Pense à un chanteur connu par un seul nom.'),
    Q('extra3-oneName-4', 'oneName', 'rare', 'Give me a singer known by one name.', 'Dame un cantante conocido por un solo nombre.', 'Donne-moi un chanteur connu par un seul nom.'),
    Q('extra3-oneName-5', 'oneName', 'legendary', 'Name a football player known by one name', 'Nombra un futbolista conocido por un solo nombre', 'Nomme un footballeur connu par un seul nom'),
    Q('extra3-oneName-6', 'oneName', 'krillion', 'Can you name a football player known by one name?', '¿Puedes nombrar un futbolista conocido por un solo nombre?', 'Peux-tu nommer un footballeur connu par un seul nom ?'),
    Q('extra3-oneName-7', 'oneName', 'common', 'Think of a football player known by one name.', 'Piensa en un futbolista conocido por un solo nombre.', 'Pense à un footballeur connu par un seul nom.'),
    Q('extra3-oneName-8', 'oneName', 'uncommon', 'Give me a football player known by one name.', 'Dame un futbolista conocido por un solo nombre.', 'Donne-moi un footballeur connu par un seul nom.'),
    Q('extra3-oneName-9', 'oneName', 'schoolar', 'Name a historical figure known by one name', 'Nombra un personaje histórico conocido por un solo nombre', 'Nomme un personnage historique connu par un seul nom'),
    Q('extra3-oneName-10', 'oneName', 'rare', 'Can you name a historical figure known by one name?', '¿Puedes nombrar un personaje histórico conocido por un solo nombre?', 'Peux-tu nommer un personnage historique connu par un seul nom ?'),
    Q('extra3-oneName-11', 'oneName', 'legendary', 'Think of a historical figure known by one name.', 'Piensa en un personaje histórico conocido por un solo nombre.', 'Pense à un personnage historique connu par un seul nom.'),
    Q('extra3-oneName-12', 'oneName', 'krillion', 'Give me a historical figure known by one name.', 'Dame un personaje histórico conocido por un solo nombre.', 'Donne-moi un personnage historique connu par un seul nom.'),
    Q('extra3-oneName-13', 'oneName', 'common', 'Name a cartoon character known by one name', 'Nombra un personaje de dibujos animados conocido por un solo nombre', 'Nomme un personnage de dessin animé connu par un seul nom'),
    Q('extra3-oneName-14', 'oneName', 'uncommon', 'Can you name a cartoon character known by one name?', '¿Puedes nombrar un personaje de dibujos animados conocido por un solo nombre?', 'Peux-tu nommer un personnage de dessin animé connu par un seul nom ?'),
    Q('extra3-oneName-15', 'oneName', 'schoolar', 'Think of a cartoon character known by one name.', 'Piensa en un personaje de dibujos animados conocido por un solo nombre.', 'Pense à un personnage de dessin animé connu par un seul nom.'),
    Q('extra3-oneName-16', 'oneName', 'rare', 'Give me a cartoon character known by one name.', 'Dame un personaje de dibujos animados conocido por un solo nombre.', 'Donne-moi un personnage de dessin animé connu par un seul nom.'),
    Q('extra3-oneName-17', 'oneName', 'legendary', 'Name a superhero known by one name', 'Nombra un superhéroe conocido por un solo nombre', 'Nomme un super-héros connu par un seul nom'),
    Q('extra3-oneName-18', 'oneName', 'krillion', 'Can you name a superhero known by one name?', '¿Puedes nombrar un superhéroe conocido por un solo nombre?', 'Peux-tu nommer un super-héros connu par un seul nom ?'),
    Q('extra3-oneName-19', 'oneName', 'common', 'Think of a superhero known by one name.', 'Piensa en un superhéroe conocido por un solo nombre.', 'Pense à un super-héros connu par un seul nom.'),
    Q('extra3-oneName-20', 'oneName', 'uncommon', 'Give me a superhero known by one name.', 'Dame un superhéroe conocido por un solo nombre.', 'Donne-moi un super-héros connu par un seul nom.'),
    Q('extra3-oneName-21', 'oneName', 'schoolar', 'Name a writer known by one name', 'Nombra un escritor conocido por un solo nombre', 'Nomme un écrivain connu par un seul nom'),
    Q('extra3-oneName-22', 'oneName', 'rare', 'Can you name a writer known by one name?', '¿Puedes nombrar un escritor conocido por un solo nombre?', 'Peux-tu nommer un écrivain connu par un seul nom ?'),
    Q('extra3-oneName-23', 'oneName', 'legendary', 'Think of a writer known by one name.', 'Piensa en un escritor conocido por un solo nombre.', 'Pense à un écrivain connu par un seul nom.'),
    Q('extra3-oneName-24', 'oneName', 'krillion', 'Give me a writer known by one name.', 'Dame un escritor conocido por un solo nombre.', 'Donne-moi un écrivain connu par un seul nom.'),
    Q('extra3-oneName-25', 'oneName', 'common', 'Name a model or actor known by one name', 'Nombra un modelo o actor conocido por un solo nombre', 'Nomme un mannequin ou acteur connu par un seul nom'),
    Q('extra3-oneName-26', 'oneName', 'uncommon', 'Can you name a model or actor known by one name?', '¿Puedes nombrar un modelo o actor conocido por un solo nombre?', 'Peux-tu nommer un mannequin ou acteur connu par un seul nom ?'),
    Q('extra3-oneName-27', 'oneName', 'schoolar', 'Think of a model or actor known by one name.', 'Piensa en un modelo o actor conocido por un solo nombre.', 'Pense à un mannequin ou acteur connu par un seul nom.'),
    Q('extra3-oneName-28', 'oneName', 'rare', 'Give me a model or actor known by one name.', 'Dame un modelo o actor conocido por un solo nombre.', 'Donne-moi un mannequin ou acteur connu par un seul nom.'),
    Q('extra3-oneName-29', 'oneName', 'legendary', 'Name a video game character known by one name', 'Nombra un personaje de videojuego conocido por un solo nombre', 'Nomme un personnage de jeu vidéo connu par un seul nom'),
    Q('extra3-oneName-30', 'oneName', 'krillion', 'Can you name a video game character known by one name?', '¿Puedes nombrar un personaje de videojuego conocido por un solo nombre?', 'Peux-tu nommer un personnage de jeu vidéo connu par un seul nom ?'),
    Q('extra3-oneName-31', 'oneName', 'common', 'Think of a video game character known by one name.', 'Piensa en un personaje de videojuego conocido por un solo nombre.', 'Pense à un personnage de jeu vidéo connu par un seul nom.'),
    Q('extra3-oneName-32', 'oneName', 'uncommon', 'Give me a video game character known by one name.', 'Dame un personaje de videojuego conocido por un solo nombre.', 'Donne-moi un personnage de jeu vidéo connu par un seul nom.'),
  ]);
  /* v19-53: 12 localized framing variants per base prompt -> 13 x base bank
     (>= 10,000 prompts).  Base ids stay unchanged so old saves remain valid. */
  const PROMPT_FRAMES = Object.freeze([
    Object.freeze({ en: 'Quick round: ', es: 'Ronda rápida: ', fr: 'Manche rapide : ' }),
    Object.freeze({ en: 'Next prompt: ', es: 'Siguiente pregunta: ', fr: 'Question suivante : ' }),
    Object.freeze({ en: 'Your turn: ', es: 'Tu turno: ', fr: 'À toi : ' }),
    Object.freeze({ en: 'One more: ', es: 'Una más: ', fr: 'Encore une : ' }),
    Object.freeze({ en: 'Think fast: ', es: 'Piensa rápido: ', fr: 'Pense vite : ' }),
    Object.freeze({ en: 'Deep dive: ', es: 'Inmersión profunda: ', fr: 'Plongée profonde : ' }),
    Object.freeze({ en: 'No hints: ', es: 'Sin pistas: ', fr: 'Sans indice : ' }),
    Object.freeze({ en: 'Bonus round: ', es: 'Ronda extra: ', fr: 'Manche bonus : ' }),
    Object.freeze({ en: 'Try this one: ', es: 'Prueba esta: ', fr: 'Essaie celle-ci : ' }),
    Object.freeze({ en: 'Another one: ', es: 'Otra más: ', fr: 'Une autre : ' }),
    Object.freeze({ en: 'Let’s go: ', es: 'Vamos: ', fr: 'C’est parti : ' }),
    Object.freeze({ en: 'Krill challenge: ', es: 'Reto del krill: ', fr: 'Défi du krill : ' }),
  ]);
  /* v19-80: every base question also grows one variant per pool constraint
     (starting letter, two-letter ending, exact length) that is valid in all
     three tongues.  Those variants are genuinely new questions, not framed
     copies: 21,807 of them, on top of the 808 base prompts and their 12
     framed duplicates.  Base and g53-* ids stay unchanged. */
  const CONSTRAINT_LOCALES = ['en', 'es', 'fr'];
  const poolConstraintList = (poolId) => {
    const pool = POOLS[poolId];
    if (!pool) return [];
    const values = { start: {}, end: {}, len: {} };
    for (const kind of ['start', 'end', 'len']) {
      for (const loc of CONSTRAINT_LOCALES) {
        const set = new Set();
        for (const rarity of RARITY_KEYS) {
          for (const entry of pool[loc][rarity]) {
            const w = constraintLetters(entry.raw);
            if (!w) continue;
            if (kind === 'start') set.add(w.charAt(0));
            else if (kind === 'end') { if (w.length >= 4) set.add(w.slice(-2)); }
            else if (w.length >= 2) set.add(String(w.length));
          }
        }
        values[kind][loc] = set;
      }
    }
    const common = (kind) => Array.from(values[kind].en).filter((v) => CONSTRAINT_LOCALES.every((loc) => values[kind][loc].has(v)));
    const out = [];
    for (const value of common('start').sort()) out.push(Object.freeze({ kind: 'start', value: value }));
    for (const value of common('end').sort()) out.push(Object.freeze({ kind: 'end', value: value }));
    for (const value of common('len').sort((a, b) => Number(a) - Number(b))) out.push(Object.freeze({ kind: 'len', value: value }));
    return out;
  };
  const POOL_CONSTRAINTS = {};
  for (const poolId of Object.keys(RAW_POOLS)) POOL_CONSTRAINTS[poolId] = Object.freeze(poolConstraintList(poolId));
  const CONSTRAINT_CLAUSE = {
    start: { en: (v) => ' and starts with the letter ' + v.toUpperCase(), es: (v) => ' y que empiece por la letra ' + v.toUpperCase(), fr: (v) => ' et qui commence par la lettre ' + v.toUpperCase() },
    end: { en: (v) => ' and ends with -' + v.toUpperCase(), es: (v) => ' y que termine en -' + v.toUpperCase(), fr: (v) => ' et qui se termine par -' + v.toUpperCase() },
    len: { en: (v) => ' and has exactly ' + v + ' letters', es: (v) => ' y que tenga exactamente ' + v + ' letras', fr: (v) => ' et qui a exactement ' + v + ' lettres' }
  };
  const CONSTRAINT_TAG = { start: 's', end: 'e', len: 'n' };
  const withConstraint = (text, clause, locale) => {
    const raw = String(text == null ? '' : text).trim();
    const question = /\?$/.test(raw);
    const stem = raw.replace(/[.?!]+$/, '').trim();
    if (locale === 'fr') return stem + clause + (question ? ' ?' : '.');
    return stem + clause + (question ? '?' : '.');
  };
  const GENERATED_PROMPTS = [];
  for (const base of BASE_PROMPTS) {
    const constraints = POOL_CONSTRAINTS[base.pool] || [];
    for (const filter of constraints) {
      const clause = CONSTRAINT_CLAUSE[filter.kind];
      GENERATED_PROMPTS.push(Q(
        'g80-' + CONSTRAINT_TAG[filter.kind] + filter.value + '-' + base.id, base.pool, base.rarity,
        withConstraint(base.en, clause.en(filter.value), 'en'),
        withConstraint(base.es, clause.es(filter.value), 'es'),
        withConstraint(base.fr, clause.fr(filter.value), 'fr'),
        filter
      ));
    }
  }
  /* v19-98: no frames and no letter filters for these; each one is its own question. */
  const TOPIC_PROMPTS = Object.freeze(TOPIC_QUESTIONS.map((q) => Object.assign(Q(q.id, q.pool, q.rarity, q.en, q.es, q.fr), { tag: q.tag })));
  const PROMPTS = Object.freeze(BASE_PROMPTS.concat.apply(BASE_PROMPTS, PROMPT_FRAMES.map((frame, fi) => BASE_PROMPTS.map((base) => Q(
    'g53-' + fi + '-' + base.id, base.pool, base.rarity,
    frame.en + base.en, frame.es + base.es, frame.fr + base.fr
  )))).concat(GENERATED_PROMPTS, TOPIC_PROMPTS));
  const PROMPT_BY_ID = {};
  for (const p of PROMPTS) PROMPT_BY_ID[p.id] = p;

  const LOCALES = ['en', 'es', 'fr'];
  const label = (row, locale) => row[LOCALES.includes(locale) ? locale : 'en'] || row.en;

  /* ------------------------------------------------------------- the day -- */
  /* A tiny deterministic shuffle: the same date always gives the same seven,
     on any device, with no network. */
  const hashDate = (key) => {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < key.length; i += 1) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  };
  /* A critical answer is one in a hundred, fixed by the date, the prompt and
     the exact answer: the same answer can be retried on another device and
     gets the same result, and no roll of a runtime dice is involved. */
  const CRIT_CHANCE = 1 / 100;
  const critFor = (date, promptId, answer, chancePct) => {
    const pct = Number.isFinite(chancePct) ? Math.max(1, Math.min(100, Math.floor(chancePct))) : 1;
    return (hashDate(String(date || '') + String(promptId || '') + String(answer || '')) % 100) < pct;
  };
  const BUCKS_PER_METRE = 200;
  /* v19-53 cashout interest: 1 Krillibuck for every 10 held, capped at 5,
     paid only when a shop milestone opens (like Balatro cashout interest).
     The old per-answer 1/10,000 interest is gone. */
  const INTEREST_DIVISOR = 10;
  const INTEREST_CAP = 5;
  const TREASURE_DEPTHS = Object.freeze([
    Object.freeze({ depth: 1500, bucks: 1 }),
    Object.freeze({ depth: 3000, bucks: 2 }),
    Object.freeze({ depth: 5000, bucks: 3 }),
    Object.freeze({ depth: 6500, bucks: 4 })
  ]);
  const PERFECT_DIVE_BUCKS = 2;
  const bucksForDepth = (depth) => Math.floor((Number(depth) || 0) / BUCKS_PER_METRE);
  const interestFor = (balance) => Math.min(INTEREST_CAP, Math.floor(Math.max(0, Number(balance) || 0) / INTEREST_DIVISOR));
  const lcg = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const dayKey = (now) => {
    const d = now instanceof Date ? now : new Date(Number(now) || Date.now());
    const m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  };
  const dayDrawCache = Object.create(null);
  const promptsForDay = (key, count) => {
    const want = Number.isFinite(count) ? Math.max(1, Math.min(PROMPTS.length, Math.floor(count))) : DAY_PROMPTS;
    const k = String(key || dayKey(Date.now()));
    const cacheKey = k + '|' + want;
    if (dayDrawCache[cacheKey]) return dayDrawCache[cacheKey].slice();
    const rand = lcg(hashDate('krillion-ocean|' + k));
    const bag = PROMPTS.slice();
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const keep = bag[i]; bag[i] = bag[j]; bag[j] = keep;
    }
    /* Never seven shallow prompts: keep the deepest that the shuffle brought,
       then fill with the rest of the draw. */
    const picked = bag.slice(0, want);
    if (!picked.some((p) => RARITIES[p.rarity].order >= 4)) {
      const deep = bag.filter((p) => RARITIES[p.rarity].order >= 4);
      if (deep.length) picked[picked.length - 1] = deep[0];
    }
    dayDrawCache[cacheKey] = picked;
    return picked.slice();
  };
  /* The day's shelf is stable as the krill grows: it is always the first N of
     the same nine-prompt draw (with the deep one kept in reach), so a level-up
     mid-dive only ever appends prompts and never drops one already answered. */
  const dayShelf = (key, count) => {
    const want = Math.max(1, Math.min(PROMPTS.length, Math.floor(count) || DAY_PROMPTS));
    const base = promptsForDay(key, 9);
    /* Keep the deep prompt inside the first seven of the nine-prompt draw, so
       every shelf 7 -> 8 -> 9 is a true prefix of the same order and a
       level-up never rewrites a prompt the player has not answered yet. */
    if (!base.slice(0, 7).some((p) => RARITIES[p.rarity].order >= 4)) {
      const at = base.findIndex((p, i) => i >= 7 && RARITIES[p.rarity].order >= 4);
      if (at >= 0) { const keep = base[6]; base[6] = base[at]; base[at] = keep; }
    }
    return base.slice(0, want);
  };
  /* Unlimited mode walks the whole shelf in a fresh order every session, so
     a long practice session never repeats until it has seen everything.  A
     caller may pass a seed to make a session repeatable; without one the
     session gets its own shuffle. */
  const shufflePrompts = (seedKey) => {
    const rand = lcg(hashDate(String(seedKey)));
    const bag = PROMPTS.slice();
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const keep = bag[i]; bag[i] = bag[j]; bag[j] = keep;
    }
    return bag;
  };
  const unlimitedOrder = (seedKey) => {
    const key = seedKey === undefined || seedKey === null
      ? 'krillion-practice|' + String(Date.now()) + '|' + String(Math.random())
      : 'krillion-practice|' + String(seedKey);
    return topicsFirst(shufflePrompts(key).map((p) => p.id), hashDate(key)).map((id) => PROMPT_BY_ID[id]);
  };
  /* Classic dives walk a bank order: today's shelf first, then the rest of
     the shuffled sea.  Each replay starts at the next prompt so no prompt
     repeats until the whole bank has been dealt. */
  const classicOrderCache = Object.create(null);
  const classicOrder = (key) => {
    const k = String(key);
    if (classicOrderCache[k]) return classicOrderCache[k];
    const shelf = dayShelf(key, 9);
    const rest = shufflePrompts('krillion-classic|' + k).filter((p) => !shelf.some((s) => s.id === p.id));
    const out = shelf.concat(rest);
    classicOrderCache[k] = out;
    return out;
  };
  const classicShelf = (key, cursor, count) => {
    const order = classicOrder(key);
    const want = Math.max(1, Math.min(order.length, Math.floor(count) || DAY_PROMPTS));
    const start = ((Number(cursor) || 0) % order.length + order.length) % order.length;
    const out = [];
    for (let i = 0; i < want; i += 1) out.push(order[(start + i) % order.length]);
    return out;
  };

  /* ------------------------------------------------- persisted dive order -- */
  /* New dives store a random permutation of the whole bank plus the ids that
     have already been served.  The order is written on the first open of a
     day/dive, so it is truly random (not derived from the date) and stable
     across reloads.  Unseen prompts always come before previously seen ones;
     when the whole bank has been served the cycle starts over. */
  const ORDER_WINDOW = 64;
  const SEEN_CAP = 256;
  let promptIdCache = null;
  const promptIdSet = () => {
    if (!promptIdCache) promptIdCache = new Set(PROMPTS.map((p) => p.id));
    return promptIdCache;
  };
  const validPromptList = (arr, full) => {
    if (!Array.isArray(arr)) return false;
    if (full && arr.length < 1) return false;
    if (arr.length > PROMPTS.length) return false;
    const ids = promptIdSet(), seen = new Set();
    for (const id of arr) {
      if (typeof id !== 'string' || !ids.has(id) || seen.has(id)) return false;
      seen.add(id);
    }
    return true;
  };
  const randomSeed = () => {
    try {
      const c = globalThis.crypto;
      if (c && typeof c.getRandomValues === 'function') {
        const a = new Uint32Array(1);
        c.getRandomValues(a);
        return a[0] >>> 0;
      }
    } catch (_) {}
    return Math.floor(Math.random() * 4294967296) >>> 0;
  };
  const shuffleWithSeed = (list, seed) => {
    const rand = lcg(seed >>> 0);
    const bag = list.slice();
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const keep = bag[i]; bag[i] = bag[j]; bag[j] = keep;
    }
    return bag;
  };
  const orderShelf = (order, cursor, count) => {
    if (!validPromptList(order, true)) return [];
    const want = Math.max(1, Math.min(order.length, Math.floor(count) || DAY_PROMPTS));
    const start = ((Number(cursor) || 0) % order.length + order.length) % order.length;
    const out = [];
    for (let i = 0; i < want; i += 1) out.push(PROMPT_BY_ID[order[(start + i) % order.length]]);
    return out;
  };
  const spreadByPool = (list, seed) => {
    if (!list.length) return [];
    const rand = lcg(seed >>> 0);
    const groups = {};
    for (const id of list) {
      const pool = PROMPT_BY_ID[id].pool;
      (groups[pool] || (groups[pool] = [])).push(id);
    }
    const pools = Object.keys(groups);
    for (let i = pools.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const keep = pools[i]; pools[i] = pools[j]; pools[j] = keep;
    }
    for (const pool of pools) {
      const g = groups[pool];
      for (let i = g.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rand() * (i + 1));
        const keep = g[i]; g[i] = g[j]; g[j] = keep;
      }
    }
    const out = [];
    let left = list.length;
    while (left > 0) {
      for (const pool of pools) {
        const g = groups[pool];
        if (g.length) { out.push(g.shift()); left -= 1; }
      }
    }
    return out;
  };
  /* v19-98: a few dozen topic questions would drown among 32,311, so the unseen
     ones take every other place at the front, a different topic each time. */
  const topicsFirst = (list, seed) => {
    const fresh = new Set(list), topics = spreadByPool(TOPIC_PROMPTS.map((p) => p.id).filter((id) => fresh.has(id)), seed);
    if (!topics.length) return list;
    const picked = new Set(topics), rest = list.filter((id) => !picked.has(id)), out = [];
    for (let i = 0; i < topics.length; i += 1) { out.push(topics[i]); if (i < rest.length) out.push(rest[i]); }
    return out.concat(rest.slice(topics.length));
  };
  const buildOrder = (seen, seed) => {
    const ids = promptIdSet();
    let kept = (Array.isArray(seen) ? seen : []).filter((id, i, a) => typeof id === 'string' && ids.has(id) && a.indexOf(id) === i);
    if (kept.length > SEEN_CAP) kept = kept.slice(kept.length - SEEN_CAP);
    const seenSet = new Set(kept);
    const unseen = PROMPTS.map((p) => p.id).filter((id) => !seenSet.has(id));
    /* v19-53: the bank is 10k+, so persist only a bounded window of random
       unseen ids; old 808-id orders still validate and are consumed first. */
    let order = topicsFirst(shuffleWithSeed(unseen, seed), seed).slice(0, ORDER_WINDOW);
    if (order.length < ORDER_WINDOW) {
      const rest = shuffleWithSeed(kept.filter((id) => !order.includes(id)), seed ^ 0x9e3779b9);
      order = order.concat(rest.slice(0, ORDER_WINDOW - order.length));
    }
    /* Keep one deep prompt in reach of the first seven, like the day shelf. */
    if (order.length >= 7) {
      const deepId = (id) => RARITIES[PROMPT_BY_ID[id].rarity].order >= 4;
      if (!order.slice(0, 7).some(deepId)) {
        const deepPool = PROMPTS.filter((p) => !seenSet.has(p.id) && RARITIES[p.rarity].order >= 4 && !order.includes(p.id));
        const pick = deepPool.length ? deepPool[seed % deepPool.length] : null;
        if (pick) order[6] = pick.id;
        else {
          const at = order.findIndex((id, i) => i >= 7 && deepId(id));
          if (at >= 0) { const tmp = order[6]; order[6] = order[at]; order[at] = tmp; }
        }
      }
    }
    return { order: order, seen: kept };
  };
  const markSeenList = (seen, ids) => {
    const valid = promptIdSet();
    let out = (Array.isArray(seen) ? seen : []).filter((id, i, a) => typeof id === 'string' && valid.has(id) && a.indexOf(id) === i);
    for (const id of ids) {
      if (!valid.has(id) || out.includes(id)) continue;
      out.push(id);
    }
    if (out.length > SEEN_CAP) out = out.slice(out.length - SEEN_CAP);
    return out;
  };
  const ensureOrder = (rawState, now, opts) => {
    const options = opts || {};
    const before = normalize(rawState);
    const today = dayKey(now);
    const fresh = before.date !== today;
    let state = normalize(Object.assign({}, before));
    let seen = state.seen.slice();
    let order = state.order.slice();
    let cursor = fresh ? 0 : state.cursor;
    if (fresh) {
      state.date = today; state.answered = {}; state.xp = 0; state.correct = 0; state.krillion = 0;
      state.depth = 0; state.answers = 0; state.dive = 1; state.cursor = 0;
      state.vouchers = []; state.jokers = []; state.shopSeen = [];
      delete state.shieldUsedDive; delete state.abyssCutDive; delete state.lavaSinks; delete state.shopRerolls; delete state.jokerLevels;
      cursor = 0;
      order = [];
    }
    const level = levelFor(state.lifetime.kp);
    const dayCount = dayPromptsFor(state, level);
    if (!validPromptList(order, true) || cursor < 0 || cursor >= order.length) {
      const built = buildOrder(seen, randomSeed());
      order = built.order; seen = built.seen; cursor = 0;
    }
    const count = Math.max(1, Math.min(PROMPTS.length, Math.floor(options.count || dayCount) || dayCount));
    const shelf = orderShelf(order, cursor, count);
    seen = markSeenList(seen, shelf.map((p) => p.id));
    const patch = Object.assign({}, state, {
      date: today, dive: state.dive, cursor: cursor, answered: state.answered,
      xp: state.xp, correct: state.correct, krillion: state.krillion, depth: state.depth, answers: state.answers,
      vouchers: state.vouchers, jokers: state.jokers, shopSeen: state.shopSeen,
      seen: seen, order: order
    });
    const after = normalize(patch);
    return { patch: after, state: after, changed: JSON.stringify(before) !== JSON.stringify(after), fresh: fresh };
  };

  /* ------------------------------------------------------- deep sea events -- */
  /* Between prompts the sea can deal one deterministic event per day.  The
     schedule is a pure hash of the day and prompt position, so it never
     touches the run RNG and replays identically from the same save. */
  const DEEP_EVENT_TYPES = Object.freeze(['chest', 'whale', 'urchin', 'oldmap']);
  const DEEP_EVENTS = Object.freeze({
    chest: Object.freeze({ id: 'chest', name: Object.freeze({ en: 'Sunken Chest', es: 'Cofre hundido', fr: 'Coffre englouti' }), desc: Object.freeze({ en: '+3 Krillibucks', es: '+3 Krillibucks', fr: '+3 Krillibucks' }) }),
    whale: Object.freeze({ id: 'whale', name: Object.freeze({ en: 'Passing Whale', es: 'Ballena al paso', fr: 'Baleine de passage' }), desc: Object.freeze({ en: '+15 KP', es: '+15 KP', fr: '+15 KP' }) }),
    urchin: Object.freeze({ id: 'urchin', name: Object.freeze({ en: 'Urchin', es: 'Erizo', fr: 'Oursin' }), desc: Object.freeze({ en: 'Next timer −3s', es: 'Próximo reloj −3s', fr: 'Prochain chrono −3s' }) }),
    oldmap: Object.freeze({ id: 'oldmap', name: Object.freeze({ en: 'Old Map', es: 'Mapa antiguo', fr: 'Vieille carte' }), desc: Object.freeze({ en: 'Next answer: Legendary ×2 depth', es: 'Próxima respuesta: Legendaria ×2 profundidad', fr: 'Réponse suivante : Légendaire ×2 profondeur' }) })
  });
  const DEEP_EVENT_SPACING = 3;
  const DEEP_EVENT_ROLL = 22;
  const deepEventHash = (text) => {
    let h = 2166136261 >>> 0;
    const s = String(text);
    for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  };
  const deepEventSchedule = (day, total) => {
    const out = [];
    let last = -DEEP_EVENT_SPACING;
    const n = Math.max(0, Math.floor(Number(total) || 0));
    for (let i = 1; i < n; i += 1) {
      if (i - last < DEEP_EVENT_SPACING) continue;
      if (deepEventHash(day + ':deep-event:' + i) % 100 >= DEEP_EVENT_ROLL) continue;
      const type = DEEP_EVENT_TYPES[deepEventHash(day + ':deep-kind:' + i) % DEEP_EVENT_TYPES.length];
      out.push({ index: i, type: type });
      last = i;
    }
    return out;
  };
  const deepEventFor = (day, index, total) => {
    const hit = deepEventSchedule(day, total).find((e) => e.index === index);
    return hit ? { type: hit.type } : null;
  };

  /* -------------------------------------------------------- deep cut bosses -- */
  /* The boss slot is always prompt 7 and always pays x2 depth and x2 KP.  The
     title changes as the Krillion grows, so a level 50 diver meets a different
     warden without changing the rules or any old save. */
  const BOSSES = Object.freeze([
    Object.freeze({ id: 'deep-cut', min: 1, max: 9, name: Object.freeze({ en: 'Deep Cut', es: 'Deep Cut', fr: 'Deep Cut' }) }),
    Object.freeze({ id: 'tide-warden', min: 10, max: 24, name: Object.freeze({ en: 'Tide Warden', es: 'Guardián de la marea', fr: 'Gardien de la marée' }) }),
    Object.freeze({ id: 'abyss-sovereign', min: 25, max: 39, name: Object.freeze({ en: 'Abyss Sovereign', es: 'Soberano del abismo', fr: 'Souverain des abysses' }) }),
    Object.freeze({ id: 'krill-emperor', min: 40, max: 50, name: Object.freeze({ en: 'Krill Emperor', es: 'Emperador Krill', fr: 'Empereur Krill' }) })
  ]);
  const bossFor = (level) => {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
    const b = BOSSES.find((x) => lv >= x.min && lv <= x.max) || BOSSES[0];
    return Object.freeze({ id: b.id, level: lv, min: b.min, max: b.max, name: b.name });
  };

  /* ---------------------------------------------------------- Krill friends -- */
  const FRIENDS = Object.freeze([
    Object.freeze({ id: 'fish', level: 5, xpPct: 2, timerMs: 0, gemsPct: 0, critPct: 0, name: Object.freeze({ en: 'Fish', es: 'Pez', fr: 'Poisson' }), passive: Object.freeze({ en: '+2% XP', es: '+2% XP', fr: '+2% XP' }) }),
    Object.freeze({ id: 'shrimp', level: 10, xpPct: 0, timerMs: 1000, gemsPct: 0, critPct: 0, name: Object.freeze({ en: 'Shrimp', es: 'Camarón', fr: 'Crevette' }), passive: Object.freeze({ en: '+1s timer', es: '+1s reloj', fr: '+1s chrono' }) }),
    Object.freeze({ id: 'crab', level: 15, xpPct: 0, timerMs: 0, gemsPct: 1, critPct: 0, name: Object.freeze({ en: 'Crab', es: 'Cangrejo', fr: 'Crabe' }), passive: Object.freeze({ en: '+1% gems', es: '+1% gemas', fr: '+1% gemmes' }) }),
    Object.freeze({ id: 'jelly', level: 20, xpPct: 0, timerMs: 0, gemsPct: 0, critPct: 1, name: Object.freeze({ en: 'Jelly', es: 'Medusa', fr: 'Méduse' }), passive: Object.freeze({ en: '+1% crit', es: '+1% crítico', fr: '+1% critique' }) }),
    Object.freeze({ id: 'turtle', level: 25, xpPct: 0, timerMs: 0, gemsPct: 0, critPct: 0, name: Object.freeze({ en: 'Turtle', es: 'Tortuga', fr: 'Tortue' }), passive: Object.freeze({ en: 'Swims beside you', es: 'Nada a tu lado', fr: 'Nage à tes côtés' }) })
  ]);
  const friendsFor = (level) => {
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    return FRIENDS.map((f) => Object.freeze({ id: f.id, level: f.level, unlocked: lv >= f.level, xpPct: f.xpPct, timerMs: f.timerMs, gemsPct: f.gemsPct, critPct: f.critPct, name: f.name, passive: f.passive }));
  };
  const FRIEND_PREV = Object.freeze({ fish: 1, shrimp: 5, crab: 10, jelly: 15, turtle: 20 });
  const friendProgressFor = (level) => {
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    return FRIENDS.map((f) => {
      const fromLevel = FRIEND_PREV[f.id] || 1;
      const unlocked = lv >= f.level;
      const span = Math.max(1, f.level - fromLevel);
      const progressPct = unlocked ? 100 : Math.max(0, Math.min(100, Math.round(((lv - fromLevel) / span) * 100)));
      return Object.freeze({ id: f.id, level: f.level, fromLevel: fromLevel, unlocked: unlocked, progressPct: progressPct });
    });
  };
  const friendBuffsFor = (level) => {
    const out = { xpPct: 0, timerMs: 0, gemsPct: 0, critPct: 0 };
    for (const f of FRIENDS) if (Math.max(1, Math.floor(Number(level) || 1)) >= f.level) {
      out.xpPct += f.xpPct; out.timerMs += f.timerMs; out.gemsPct += f.gemsPct; out.critPct += f.critPct;
    }
    return out;
  };

  /* ----------------------------------------------------- Krillion trophies -- */
  const ACHIEVEMENTS = Object.freeze([
    Object.freeze({ id: 'correct-1000', goal: 1000, name: Object.freeze({ en: 'Thousand Answers', es: 'Mil respuestas', fr: 'Mille réponses' }), desc: Object.freeze({ en: '1,000 correct answers', es: '1.000 respuestas correctas', fr: '1 000 bonnes réponses' }) }),
    Object.freeze({ id: 'level-50', goal: 50, name: Object.freeze({ en: 'Level 50', es: 'Nivel 50', fr: 'Niveau 50' }), desc: Object.freeze({ en: 'Reach Krillion Level 50', es: 'Alcanza el nivel 50 de Krillion', fr: 'Atteindre le niveau 50 de Krillion' }) }),
    Object.freeze({ id: 'depth-10000', goal: 10000, name: Object.freeze({ en: 'Ten Kilometres', es: 'Diez kilómetros', fr: 'Dix kilomètres' }), desc: Object.freeze({ en: 'Reach 10,000 m', es: 'Alcanza 10.000 m', fr: 'Atteindre 10 000 m' }) }),
    Object.freeze({ id: 'dives-100', goal: 100, name: Object.freeze({ en: 'Hundred Dives', es: 'Cien inmersiones', fr: 'Cent plongées' }), desc: Object.freeze({ en: 'Complete 100 dives', es: 'Completa 100 inmersiones', fr: 'Terminer 100 plongées' }) }),
    Object.freeze({ id: 'cosmetics-25', goal: 25, name: Object.freeze({ en: 'Fashion Krill', es: 'Krill a la moda', fr: 'Krill à la mode' }), desc: Object.freeze({ en: 'Own 25 cosmetics', es: 'Posee 25 cosméticos', fr: 'Posséder 25 cosmétiques' }) }),
    Object.freeze({ id: 'streak-6', goal: 6, name: Object.freeze({ en: 'Deep Streak', es: 'Racha profunda', fr: 'Série profonde' }), desc: Object.freeze({ en: 'Reach a ×1.5 streak', es: 'Alcanza una racha ×1,5', fr: 'Atteindre une série ×1,5' }) }),
    Object.freeze({ id: 'boss-10', goal: 10, name: Object.freeze({ en: 'Deep Cut Slayer', es: 'Cazador de Deep Cut', fr: 'Pourfendeur de Deep Cut' }), desc: Object.freeze({ en: 'Beat 10 Deep Cut prompts', es: 'Supera 10 preguntas Deep Cut', fr: 'Vaincre 10 questions Deep Cut' }) }),
    Object.freeze({ id: 'bucks-1000', goal: 1000, name: Object.freeze({ en: 'Krillibuck Tycoon', es: 'Magnate del Krillibuck', fr: 'Magnat du Krillibuck' }), desc: Object.freeze({ en: 'Hold 1,000 Krillibucks', es: 'Ten 1.000 Krillibucks', fr: 'Détenir 1 000 Krillibucks' }) })
  ]);
  const ACHIEVEMENT_IDS = Object.freeze(ACHIEVEMENTS.map((a) => a.id));
  const cosmeticCountFor = (state) => {
    const ownedReal = (obj) => (obj && Array.isArray(obj.owned) ? obj.owned.filter((id) => id && id !== NONE).length : 0);
    const skins = state && state.skins && Array.isArray(state.skins.owned) ? state.skins.owned.filter((id) => id && id !== NONE).length : 1;
    const acc = ownedReal(state && state.accessories);
    const trails = ownedReal(state && state.trails);
    return skins + acc + trails;
  };
  const achievementsFor = (rawState) => {
    const state = rawState && typeof rawState === 'object' ? rawState : {};
    const life = state.lifetime && typeof state.lifetime === 'object' ? state.lifetime : {};
    const kp = Number(life.kp) || 0;
    const have = {
      'correct-1000': (Number(life.correct) || 0) >= 1000,
      'level-50': levelFor(kp) >= MAX_LEVEL,
      'depth-10000': (Number(life.best) || 0) >= 10000,
      'dives-100': (Number(life.dives) || 0) >= 100,
      'cosmetics-25': cosmeticCountFor(state) >= 25,
      'streak-6': (Number(state.streak) || 0) >= 6,
      'boss-10': (Number(life.bosses) || 0) >= 10,
      'bucks-1000': (Number(state.bucks) || 0) >= 1000
    };
    return ACHIEVEMENT_IDS.filter((id) => have[id]);
  };
  const newAchievements = (prev, state) => {
    const old = Array.isArray(prev) ? prev : [];
    return achievementsFor(state).filter((id) => old.indexOf(id) < 0);
  };
  const withAchievements = (prev, patch) => {
    const old = prev && Array.isArray(prev.achievements) ? prev.achievements : [];
    const newly = achievementsFor(patch).filter((id) => old.indexOf(id) < 0);
    if (newly.length || (prev && Array.isArray(prev.achievements))) patch.achievements = old.concat(newly);
    return newly;
  };
  const streakMultFor = (streak) => Math.min(1.5, 1 + 0.1 * Math.max(0, (Number(streak) || 0) - 1));
  const achievementProgress = (rawState) => {
    const state = rawState && typeof rawState === 'object' ? rawState : {};
    const life = state.lifetime && typeof state.lifetime === 'object' ? state.lifetime : {};
    const unlocked = achievementsFor(state);
    const values = {
      'correct-1000': Math.max(0, Number(life.correct) || 0),
      'level-50': levelFor(Number(life.kp) || 0),
      'depth-10000': Math.max(0, Number(life.best) || 0),
      'dives-100': Math.max(0, Number(life.dives) || 0),
      'cosmetics-25': cosmeticCountFor(state),
      'streak-6': Math.max(0, Number(state.streak) || 0),
      'boss-10': Math.max(0, Number(life.bosses) || 0),
      'bucks-1000': Math.max(0, Math.floor(Number(state.bucks) || 0))
    };
    return ACHIEVEMENTS.map((a) => {
      const value = values[a.id] || 0;
      const goal = Math.max(1, Number(a.goal) || 1);
      const pct = Math.max(0, Math.min(100, Math.round((value / goal) * 100)));
      return Object.freeze({ id: a.id, value: value, goal: goal, pct: pct, unlocked: unlocked.indexOf(a.id) >= 0 });
    });
  };

  /* ------------------------------------------ v19-63 Krill Dive 2.0 -- */
  /* Everything below is additive: old saves omit these fields, validate as
     legacy records, and read them as defaults on the next write. */
  const SKILL_TIER_COSTS = Object.freeze([20, 32, 48, 72, 100, 128]);
  const SKILL_BRANCHES = Object.freeze([
    Object.freeze({ id: 'depth', name: Object.freeze({ en: 'Depth', es: 'Profundidad', fr: 'Profondeur' }) }),
    Object.freeze({ id: 'fortune', name: Object.freeze({ en: 'Fortune', es: 'Fortuna', fr: 'Fortune' }) }),
    Object.freeze({ id: 'instinct', name: Object.freeze({ en: 'Instinct', es: 'Instinto', fr: 'Instinct' }) }),
    Object.freeze({ id: 'charm', name: Object.freeze({ en: 'Charm', es: 'Encanto', fr: 'Charme' }) })
  ]);
  const SKILL_TIERS = Object.freeze([
    Object.freeze({ tier: 1, cost: SKILL_TIER_COSTS[0], name: Object.freeze({ en: 'Shallows', es: 'Bajíos', fr: 'Hauts-fonds' }) }),
    Object.freeze({ tier: 2, cost: SKILL_TIER_COSTS[1], name: Object.freeze({ en: 'Currents', es: 'Corrientes', fr: 'Courants' }) }),
    Object.freeze({ tier: 3, cost: SKILL_TIER_COSTS[2], name: Object.freeze({ en: 'Twilight', es: 'Crepúsculo', fr: 'Crépuscule' }) }),
    Object.freeze({ tier: 4, cost: SKILL_TIER_COSTS[3], name: Object.freeze({ en: 'Trench', es: 'Fosa', fr: 'Fosse' }) }),
    Object.freeze({ tier: 5, cost: SKILL_TIER_COSTS[4], name: Object.freeze({ en: 'Abyss', es: 'Abismo', fr: 'Abîme' }) }),
    Object.freeze({ tier: 6, cost: SKILL_TIER_COSTS[5], name: Object.freeze({ en: 'Starfall', es: 'Lluvia Estelar', fr: 'Pluie d’étoiles' }) })
  ]);
  const SKILL_COLUMNS = Object.freeze([
    Object.freeze({ branch: 'depth', col: 1, key: 'timerMs', kind: 'ms', theme: Object.freeze({ en: 'Breath', es: 'Aliento', fr: 'Souffle' }), what: Object.freeze({ en: 'timer', es: 'al reloj', fr: 'au chrono' }), values: Object.freeze([250, 500, 750, 1000, 1500, 2000]) }),
    Object.freeze({ branch: 'depth', col: 2, key: 'depthPct', kind: 'pct', theme: Object.freeze({ en: 'Pressure', es: 'Presión', fr: 'Pression' }), what: Object.freeze({ en: 'depth', es: 'de profundidad', fr: 'de profondeur' }), values: Object.freeze([0.01, 0.02, 0.03, 0.04, 0.06, 0.08]) }),
    Object.freeze({ branch: 'depth', col: 3, key: 'bossPct', kind: 'pct', theme: Object.freeze({ en: 'Challenge', es: 'Desafío', fr: 'Défi' }), what: Object.freeze({ en: 'depth on boss prompts', es: 'de profundidad en jefes', fr: 'de profondeur sur les boss' }), values: Object.freeze([0.05, 0.10, 0.15, 0.20, 0.30, 0.40]) }),
    Object.freeze({ branch: 'depth', col: 4, key: 'abyssDepthPct', kind: 'pct', theme: Object.freeze({ en: 'Trench', es: 'Fosa', fr: 'Fosse' }), what: Object.freeze({ en: 'depth on deep answers (600 m+)', es: 'de profundidad en respuestas profundas (600 m+)', fr: 'de profondeur sur les réponses profondes (600 m+)' }), values: Object.freeze([0.02, 0.04, 0.06, 0.08, 0.12, 0.16]) }),
    Object.freeze({ branch: 'depth', col: 5, key: 'commonFlat', kind: 'flat', theme: Object.freeze({ en: 'Plankton', es: 'Plancton', fr: 'Plancton' }), what: Object.freeze({ en: 'metres on Plankton answers', es: 'metros en respuestas Plancton', fr: 'mètres sur les réponses Plancton' }), values: Object.freeze([10, 20, 30, 40, 60, 80]) }),
    Object.freeze({ branch: 'fortune', col: 1, key: 'gemPct', kind: 'pct', theme: Object.freeze({ en: 'Pearls', es: 'Perlas', fr: 'Perles' }), what: Object.freeze({ en: 'gems', es: 'de gemas', fr: 'de gemmes' }), values: Object.freeze([0.02, 0.04, 0.06, 0.08, 0.12, 0.16]) }),
    Object.freeze({ branch: 'fortune', col: 2, key: 'baseBucks', kind: 'flat', theme: Object.freeze({ en: 'Tips', es: 'Propinas', fr: 'Pourboires' }), what: Object.freeze({ en: 'Krilli Bucks at dive end', es: 'Krillibucks al final de la inmersión', fr: 'Krillibucks à la fin de la plongée' }), values: Object.freeze([0.1, 0.2, 0.3, 0.5, 0.75, 1]) }),
    Object.freeze({ branch: 'fortune', col: 3, key: 'chestBucks', kind: 'flat', theme: Object.freeze({ en: 'Chests', es: 'Cofres', fr: 'Coffres' }), what: Object.freeze({ en: 'Bucks from chest events', es: 'Krillibucks de los cofres', fr: 'Krillibucks des coffres' }), values: Object.freeze([1, 2, 3, 4, 5, 6]) }),
    Object.freeze({ branch: 'fortune', col: 4, key: 'coinDrop', kind: 'flat', theme: Object.freeze({ en: 'Coins', es: 'Monedas', fr: 'Pièces' }), what: Object.freeze({ en: 'coins at dive end', es: 'monedas al final de la inmersión', fr: 'pièces à la fin de la plongée' }), values: Object.freeze([1, 2, 3, 4, 5, 6]) }),
    Object.freeze({ branch: 'fortune', col: 5, key: 'dailyBonusPct', kind: 'pct', theme: Object.freeze({ en: 'Bonus', es: 'Bono', fr: 'Bonus' }), what: Object.freeze({ en: 'daily bonus', es: 'de bono diario', fr: 'de bonus quotidien' }), values: Object.freeze([0.05, 0.10, 0.15, 0.20, 0.30, 0.40]) }),
    Object.freeze({ branch: 'instinct', col: 1, key: 'critPct', kind: 'flat', theme: Object.freeze({ en: 'Focus', es: 'Enfoque', fr: 'Concentration' }), what: Object.freeze({ en: 'crit chance', es: 'de probabilidad de crítico', fr: 'de chances de critique' }), values: Object.freeze([1, 2, 3, 4, 5, 6]) }),
    Object.freeze({ branch: 'instinct', col: 2, key: 'critMultAdd', kind: 'flat', theme: Object.freeze({ en: 'Edge', es: 'Filo', fr: 'Tranchant' }), what: Object.freeze({ en: 'to the crit multiplier', es: 'al multiplicador crítico', fr: 'au multiplicateur critique' }), values: Object.freeze([0.05, 0.1, 0.15, 0.2, 0.3, 0.4]) }),
    Object.freeze({ branch: 'instinct', col: 3, key: 'rarePct', kind: 'pct', theme: Object.freeze({ en: 'Rare', es: 'Raro', fr: 'Rare' }), what: Object.freeze({ en: 'depth on rare or better answers', es: 'de profundidad en respuestas raras o mejores', fr: 'de profondeur sur les réponses rares ou mieux' }), values: Object.freeze([0.02, 0.04, 0.06, 0.08, 0.12, 0.16]) }),
    Object.freeze({ branch: 'instinct', col: 4, key: 'krillionPct', kind: 'pct', theme: Object.freeze({ en: 'Krillion', es: 'Krillion', fr: 'Krillion' }), what: Object.freeze({ en: 'depth on Krillion answers', es: 'de profundidad en respuestas Krillion', fr: 'de profondeur sur les réponses Krillion' }), values: Object.freeze([0.03, 0.06, 0.09, 0.12, 0.18, 0.24]) }),
    Object.freeze({ branch: 'instinct', col: 5, key: 'streakPct', kind: 'pct', theme: Object.freeze({ en: 'Combo', es: 'Combo', fr: 'Combo' }), what: Object.freeze({ en: 'depth while a streak is active', es: 'de profundidad con racha activa', fr: 'de profondeur avec une série active' }), values: Object.freeze([0.01, 0.02, 0.03, 0.04, 0.06, 0.08]) }),
    Object.freeze({ branch: 'charm', col: 1, key: 'xpPct', kind: 'pct', theme: Object.freeze({ en: 'Study', es: 'Estudio', fr: 'Étude' }), what: Object.freeze({ en: 'answer XP', es: 'de XP por respuesta', fr: 'd’XP par réponse' }), values: Object.freeze([0.02, 0.04, 0.06, 0.08, 0.12, 0.16]) }),
    Object.freeze({ branch: 'charm', col: 2, key: 'kpFlat', kind: 'flat', theme: Object.freeze({ en: 'Insight', es: 'Intuición', fr: 'Intuition' }), what: Object.freeze({ en: 'KP on every correct answer', es: 'KP por respuesta correcta', fr: 'KP par réponse correcte' }), values: Object.freeze([1, 1, 2, 2, 3, 4]) }),
    Object.freeze({ branch: 'charm', col: 3, key: 'friendPct', kind: 'pct', theme: Object.freeze({ en: 'Friendship', es: 'Amistad', fr: 'Amitié' }), what: Object.freeze({ en: 'friend bonuses', es: 'de bonos de amigos', fr: 'de bonus d’amis' }), values: Object.freeze([0.05, 0.10, 0.15, 0.20, 0.30, 0.40]) }),
    Object.freeze({ branch: 'charm', col: 4, key: 'weirdPct', kind: 'pct', theme: Object.freeze({ en: 'Weird', es: 'Raro', fr: 'Bizarre' }), what: Object.freeze({ en: 'depth on weird answers', es: 'de profundidad en respuestas raras', fr: 'de profondeur sur les réponses bizarres' }), values: Object.freeze([0.02, 0.04, 0.06, 0.08, 0.12, 0.16]) }),
    Object.freeze({ branch: 'charm', col: 5, key: 'speedPct', kind: 'pct', theme: Object.freeze({ en: 'Speed', es: 'Velocidad', fr: 'Vitesse' }), what: Object.freeze({ en: 'speed Krilli Bucks', es: 'de Krillibucks por velocidad', fr: 'de Krillibucks de vitesse' }), values: Object.freeze([0.05, 0.10, 0.15, 0.20, 0.30, 0.40]) })
  ]);
  const fmtSkillValue = (kind, value, locale) => {
    const loc = LOCALES.includes(locale) ? locale : 'en';
    const num = (v) => {
      const s = String(Math.round(v * 100) / 100);
      return loc === 'en' ? s : s.replace('.', ',');
    };
    if (kind === 'pct') return num(value * 100) + (loc === 'en' ? '%' : ' %');
    if (kind === 'ms') return num(value) + ' ms';
    return num(value);
  };
  const skillDesc = (col, value) => {
    const en = '+' + fmtSkillValue(col.kind, value, 'en') + (col.kind === 'ms' ? ' ' : ' ') + col.what.en + '.';
    const es = '+' + fmtSkillValue(col.kind, value, 'es') + ' ' + col.what.es + '.';
    const fr = '+' + fmtSkillValue(col.kind, value, 'fr') + ' ' + col.what.fr + '.';
    return Object.freeze({ en: en, es: es, fr: fr });
  };
  const SKILL_NODES = Object.freeze((() => {
    const out = [];
    for (const branch of SKILL_BRANCHES) {
      for (const tier of SKILL_TIERS) {
        for (const col of SKILL_COLUMNS) {
          if (col.branch !== branch.id) continue;
          const id = branch.id + '-t' + tier.tier + '-c' + col.col;
          const value = col.values[tier.tier - 1];
          out.push(Object.freeze({
            id: id, branch: branch.id, tier: tier.tier, col: col.col, key: col.key, kind: col.kind,
            values: col.values, baseCost: tier.cost, maxLevel: 3,
            name: Object.freeze({
              en: branch.name.en + ' · ' + tier.name.en + ' ' + col.theme.en,
              es: branch.name.es + ' · ' + tier.name.es + ' ' + col.theme.es,
              fr: branch.name.fr + ' · ' + tier.name.fr + ' ' + col.theme.fr
            }),
            desc: skillDesc(col, value)
          }));
        }
      }
    }
    return out;
  })());
  const SKILL_NODE_BY_ID = {};
  for (const node of SKILL_NODES) SKILL_NODE_BY_ID[node.id] = node;
  const skillCost = (nodeId, targetLevel) => {
    const node = SKILL_NODE_BY_ID[nodeId];
    const lv = Number(targetLevel);
    if (!node || !Number.isSafeInteger(lv) || lv < 1 || lv > node.maxLevel) return 0;
    return node.baseCost * (lv === 1 ? 1 : lv === 2 ? 2 : 4);
  };
  const SKILL_MAX_COST = SKILL_NODES.reduce((sum, node) => sum + skillCost(node.id, 1) + skillCost(node.id, 2) + skillCost(node.id, 3), 0);
  const readSkillLevels = (rawSkills) => {
    const levels = {};
    if (!rawSkills || typeof rawSkills !== 'object' || Array.isArray(rawSkills)) return levels;
    if (!rawSkills.levels || typeof rawSkills.levels !== 'object' || Array.isArray(rawSkills.levels)) return levels;
    for (const node of SKILL_NODES) {
      const n = rawSkills.levels[node.id];
      if (Number.isSafeInteger(n) && n >= 1 && n <= node.maxLevel) levels[node.id] = n;
    }
    return levels;
  };
  const skillSpentFor = (levels) => {
    let total = 0;
    for (const node of SKILL_NODES) {
      const lv = levels[node.id];
      if (!lv) continue;
      for (let i = 1; i <= lv; i += 1) total += skillCost(node.id, i);
    }
    return total;
  };
  const skillPrereqMet = (node, levels) => {
    if (node.tier <= 1) return true;
    const prevId = node.branch + '-t' + (node.tier - 1) + '-c' + node.col;
    return (levels[prevId] || 0) >= 1;
  };
  const skillAvailable = (state) => {
    const kp = Math.max(0, Number(state && state.lifetime && state.lifetime.kp) || 0);
    const spent = Math.max(0, Number(state && state.skills && state.skills.spent) || 0);
    return Math.max(0, kp - spent);
  };
  const skillFxFor = (state) => {
    const out = {};
    const levels = state && state.skills && state.skills.levels ? state.skills.levels : {};
    for (const node of SKILL_NODES) {
      const lv = levels[node.id];
      if (!Number.isSafeInteger(lv) || lv < 1) continue;
      const value = node.values[node.tier - 1] * lv;
      out[node.key] = (out[node.key] || 0) + value;
    }
    return out;
  };
  /* Memorizable prompt patterns: classified from the English wording, so the
     tell is visible in every locale; the featured pattern is seeded by date. */
  const PATTERNS = Object.freeze([
    Object.freeze({ id: 'plain', name: Object.freeze({ en: 'Plain Tell', es: 'Señal simple', fr: 'Indice simple' }), tell: Object.freeze({ en: 'Starts with “Name a” or “Name an”', es: 'Empieza por «Name a» o «Name an»', fr: 'Commence par « Name a » ou « Name an »' }), desc: Object.freeze({ en: 'No extra tell: the plain name prompt.', es: 'Sin señal extra: la pregunta simple de nombrar.', fr: 'Aucun indice en plus : la question simple pour nommer.' }) }),
    Object.freeze({ id: 'clause', name: Object.freeze({ en: 'Clause Tell', es: 'Señal de cláusula', fr: 'Indice de proposition' }), tell: Object.freeze({ en: 'Contains “that” or “which”', es: 'Contiene «that» o «which»', fr: 'Contient « that » ou « which »' }), desc: Object.freeze({ en: 'A clause narrows the answer.', es: 'Una cláusula estrecha la respuesta.', fr: 'Une proposition précise la réponse.' }) }),
    Object.freeze({ id: 'with', name: Object.freeze({ en: 'With Tell', es: 'Señal con', fr: 'Indice avec' }), tell: Object.freeze({ en: 'Contains “with”', es: 'Contiene «with»', fr: 'Contient « with »' }), desc: Object.freeze({ en: 'Look for the thing something has.', es: 'Busca lo que algo tiene.', fr: 'Cherche ce que quelque chose possède.' }) }),
    Object.freeze({ id: 'personal', name: Object.freeze({ en: 'Personal Tell', es: 'Señal personal', fr: 'Indice personnel' }), tell: Object.freeze({ en: 'Contains “you”', es: 'Contiene «you»', fr: 'Contient « you »' }), desc: Object.freeze({ en: 'Your own experience is the clue.', es: 'Tu propia experiencia es la pista.', fr: 'Ta propre expérience est l’indice.' }) }),
    Object.freeze({ id: 'origin', name: Object.freeze({ en: 'Origin Tell', es: 'Señal de origen', fr: 'Indice d’origine' }), tell: Object.freeze({ en: 'Contains “from”', es: 'Contiene «from»', fr: 'Contient « from »' }), desc: Object.freeze({ en: 'The answer comes from somewhere.', es: 'La respuesta viene de algún sitio.', fr: 'La réponse vient de quelque part.' }) }),
    Object.freeze({ id: 'hidden', name: Object.freeze({ en: 'Hidden Tell', es: 'Señal oculta', fr: 'Indice caché' }), tell: Object.freeze({ en: 'Contains “never”, “rarely” or “most people”', es: 'Contiene «never», «rarely» o «most people»', fr: 'Contient « never », « rarely » ou « most people »' }), desc: Object.freeze({ en: 'Think of the answer most people miss.', es: 'Piensa en lo que casi nadie ve.', fr: 'Pense à ce que presque personne ne voit.' }) }),
    Object.freeze({ id: 'question', name: Object.freeze({ en: 'Question Tell', es: 'Señal de pregunta', fr: 'Indice de question' }), tell: Object.freeze({ en: 'Ends with “?”', es: 'Termina en «?»', fr: 'Se termine par « ? »' }), desc: Object.freeze({ en: 'A direct question is asked.', es: 'Se hace una pregunta directa.', fr: 'Une question directe est posée.' }) }),
    Object.freeze({ id: 'wild', name: Object.freeze({ en: 'Wild Tell', es: 'Señal salvaje', fr: 'Indice sauvage' }), tell: Object.freeze({ en: 'Any other wording', es: 'Cualquier otra forma', fr: 'Toute autre formulation' }), desc: Object.freeze({ en: 'The catch-all tell.', es: 'La señal comodín.', fr: 'L’indice fourre-tout.' }) })
  ]);
  const PATTERN_BY_ID = {};
  for (const pat of PATTERNS) PATTERN_BY_ID[pat.id] = pat;
  const PATTERN_UNLOCK_DEPTH = 1500;
  const PATTERN_BONUS_DEPTH_PCT = 0.15;
  const PATTERN_BONUS_KP = 1;
  const patternFor = (prompt) => {
    const text = String(prompt && prompt.en || '').toLowerCase();
    let id = 'wild';
    if (text.includes('?')) id = 'question';
    else if (/\b(never|rarely|most people|almost no one|nobody)\b/.test(text)) id = 'hidden';
    else if (/\bfrom\b/.test(text)) id = 'origin';
    else if (/\byou\b/.test(text)) id = 'personal';
    else if (/\bwith\b/.test(text)) id = 'with';
    else if (/\b(that|which)\b/.test(text)) id = 'clause';
    else if (/\bname a\b|\bname an\b/.test(text)) id = 'plain';
    return PATTERN_BY_ID[id];
  };
  const patternOfDay = (day) => PATTERNS[hashDate('krill-pattern|' + String(day || '')) % PATTERNS.length].id;
  const patternUnlocked = (state) => (Number(state && state.lifetime && state.lifetime.best) || 0) >= PATTERN_UNLOCK_DEPTH;
  /* Depth zones: 5 bands, each with a scene, hazard, reward and prompt set. */
  const HAZARDS = Object.freeze([
    Object.freeze({ id: 'ink-cloud', name: Object.freeze({ en: 'Ink Cloud', es: 'Nube de tinta', fr: 'Nuage d’encre' }), desc: Object.freeze({ en: 'Depth −10% in this zone.', es: 'Profundidad −10 % en esta zona.', fr: 'Profondeur −10 % dans cette zone.' }), effect: 'depthPct', value: -0.10 }),
    Object.freeze({ id: 'cold-snap', name: Object.freeze({ en: 'Cold Snap', es: 'Frío súbito', fr: 'Froid glacial' }), desc: Object.freeze({ en: 'Timer −1.5 s in this zone.', es: 'Reloj −1,5 s en esta zona.', fr: 'Chrono −1,5 s dans cette zone.' }), effect: 'timerMs', value: -1500 }),
    Object.freeze({ id: 'current-shear', name: Object.freeze({ en: 'Current Shear', es: 'Cizalla de corriente', fr: 'Cisaillement' }), desc: Object.freeze({ en: 'Streak multiplier −0.1 in this zone.', es: 'Multiplicador de racha −0,1 en esta zona.', fr: 'Multiplicateur de série −0,1 dans cette zone.' }), effect: 'streakAdd', value: -0.10 }),
    Object.freeze({ id: 'pressure-bloom', name: Object.freeze({ en: 'Pressure Bloom', es: 'Flor de presión', fr: 'Flor de pression' }), desc: Object.freeze({ en: 'Gems −15% in this zone.', es: 'Gemas −15 % en esta zona.', fr: 'Gemmes −15 % dans cette zone.' }), effect: 'gemPct', value: -0.15 })
  ]);
  const HAZARD_BY_ID = {};
  for (const h of HAZARDS) HAZARD_BY_ID[h.id] = h;
  const ZONES = Object.freeze([
    Object.freeze({ id: 'sunlit', min: 0, max: 1499, scene: 'reef', hazard: null, pattern: 'plain', reward: Object.freeze({}), prompts: Object.freeze(['ocean-animal', 'big-fish', 'name-a-game']), promptBonus: false,
      name: Object.freeze({ en: 'Sunlit Reef', es: 'Arrecife Soleado', fr: 'Récif ensoleillé' }), desc: Object.freeze({ en: 'Calm water, no hazard, gentle rewards.', es: 'Agua tranquila, sin peligro, recompensas suaves.', fr: 'Eau calme, aucun danger, récompenses douces.' }) }),
    Object.freeze({ id: 'kelp', min: 1500, max: 2999, scene: 'kelp', hazard: 'ink-cloud', pattern: 'clause', reward: Object.freeze({ gemPct: 0.10 }), prompts: Object.freeze(['fast-fish', 'weird-fish', 'card-game-thinking']), promptBonus: true,
      name: Object.freeze({ en: 'Kelp Meridian', es: 'Meridiano de Kelp', fr: 'Méridien des algues' }), desc: Object.freeze({ en: 'Gems +10%, but ink clouds cut depth by 10%.', es: 'Gemas +10 %, pero la tinta recorta la profundidad un 10 %.', fr: 'Gemmes +10 %, mais l’encre coupe la profondeur de 10 %.' }) }),
    Object.freeze({ id: 'ember', min: 3000, max: 4499, scene: 'ember', hazard: 'cold-snap', pattern: 'personal', reward: Object.freeze({ xpPct: 0.10 }), prompts: Object.freeze(['ocean-animal-rare', 'magnet-machine', 'science-living']), promptBonus: true,
      name: Object.freeze({ en: 'Ember Vent', es: 'Chimenea de Brasas', fr: 'Cheminée de braises' }), desc: Object.freeze({ en: 'XP +10%, but the cold cuts 1.5 s off the timer.', es: 'XP +10 %, pero el frío quita 1,5 s al reloj.', fr: 'XP +10 %, mais le froid retire 1,5 s au chrono.' }) }),
    Object.freeze({ id: 'glass', min: 4500, max: 5999, scene: 'glass', hazard: 'current-shear', pattern: 'hidden', reward: Object.freeze({ kpFlat: 1 }), prompts: Object.freeze(['ocean-animal-legend', 'famous-fish', 'title-from-history']), promptBonus: true,
      name: Object.freeze({ en: 'Glass Trench', es: 'Fosa de Cristal', fr: 'Fosse de verre' }), desc: Object.freeze({ en: 'KP +1 per correct answer, but streaks lose 0.1×.', es: 'KP +1 por acierto, pero las rachas pierden 0,1×.', fr: 'KP +1 par bonne réponse, mais les séries perdent 0,1×.' }) }),
    Object.freeze({ id: 'starfall', min: 6000, max: 7000, scene: 'starfall', hazard: 'pressure-bloom', pattern: 'question', reward: Object.freeze({ depthPct: 0.10 }), prompts: Object.freeze(['ocean-animal-deep', 'game-controller-button', 'science-space-mind']), promptBonus: true,
      name: Object.freeze({ en: 'Starfall Abyss', es: 'Abismo Estelar', fr: 'Abîme étoilé' }), desc: Object.freeze({ en: 'Depth +10%, but pressure cuts gems by 15%.', es: 'Profundidad +10 %, pero la presión recorta las gemas un 15 %.', fr: 'Profondeur +10 %, mais la pression coupe les gemmes de 15 %.' }) })
  ]);
  const ZONE_BY_ID = {};
  for (const z of ZONES) ZONE_BY_ID[z.id] = z;
  const zoneFor = (depth) => {
    const d = Math.max(0, Math.min(MAX_DEPTH, Number(depth) || 0));
    for (const z of ZONES) if (d >= z.min && d <= z.max) return z;
    return ZONES[ZONES.length - 1];
  };
  const zoneUnlocked = (state, zone) => zone.id === 'sunlit' || (Number(state && state.lifetime && state.lifetime.best) || 0) >= zone.min;
  const zoneActiveFor = (state, depth) => {
    const zone = zoneFor(depth);
    return zoneUnlocked(state, zone) ? zone : ZONE_BY_ID.sunlit;
  };
  const zonePromptFor = (zoneId, day) => {
    const z = ZONE_BY_ID[zoneId] || ZONE_BY_ID.sunlit;
    const ids = z.prompts.filter((id) => PROMPT_BY_ID[id]);
    if (!ids.length) return null;
    return ids[hashDate('krill-zone|' + z.id + '|' + String(day || '')) % ids.length];
  };
  /* Scenes: four unlocked by depth and two by skill tree nodes. */
  const SCENES = Object.freeze([
    Object.freeze({ id: 'reef', name: Object.freeze({ en: 'Sunlit Reef', es: 'Arrecife Soleado', fr: 'Récif ensoleillé' }), desc: Object.freeze({ en: 'Warm coral water.', es: 'Agua cálida de coral.', fr: 'Eau chaude de corail.' }), unlock: Object.freeze({ kind: 'depth', depth: 0 }) }),
    Object.freeze({ id: 'kelp', name: Object.freeze({ en: 'Kelp Forest', es: 'Bosque de Kelp', fr: 'Forêt d’algues' }), desc: Object.freeze({ en: 'Green light through swaying kelp.', es: 'Luz verde entre algas que se mecen.', fr: 'Lumière verte à travers les algues.' }), unlock: Object.freeze({ kind: 'depth', depth: 1500 }) }),
    Object.freeze({ id: 'ember', name: Object.freeze({ en: 'Ember Vent', es: 'Chimenea de Brasas', fr: 'Cheminée de braises' }), desc: Object.freeze({ en: 'Red glow from a hydrothermal vent.', es: 'Resplandor rojo de una fuente hidrotermal.', fr: 'Lueur rouge d’une source hydrothermale.' }), unlock: Object.freeze({ kind: 'depth', depth: 3000 }) }),
    Object.freeze({ id: 'glass', name: Object.freeze({ en: 'Glass Trench', es: 'Fosa de Cristal', fr: 'Fosse de verre' }), desc: Object.freeze({ en: 'Blue glass walls and silver fish.', es: 'Paredes de cristal azul y peces plateados.', fr: 'Parois de verre bleu et poissons d’argent.' }), unlock: Object.freeze({ kind: 'depth', depth: 4500 }) }),
    Object.freeze({ id: 'starfall', name: Object.freeze({ en: 'Starfall Abyss', es: 'Abismo Estelar', fr: 'Abîme étoilé' }), desc: Object.freeze({ en: 'Falling stars in the deepest dark.', es: 'Estrellas fugaces en la oscuridad más profunda.', fr: 'Étoiles filantes dans l’obscurité profonde.' }), unlock: Object.freeze({ kind: 'depth', depth: 6000 }) }),
    Object.freeze({ id: 'aurora', name: Object.freeze({ en: 'Aurora Veil', es: 'Velo de Aurora', fr: 'Voile d’aurore' }), desc: Object.freeze({ en: 'A skill-tree veil of green and violet light.', es: 'Un velo de luz verde y violeta del árbol de habilidades.', fr: 'Un voile de lumière verte et violette de l’arbre.' }), unlock: Object.freeze({ kind: 'skill', node: 'charm-t6-c5' }) }),
    Object.freeze({ id: 'void-bloom', name: Object.freeze({ en: 'Void Bloom', es: 'Flor del Vacío', fr: 'Fleur du vide' }), desc: Object.freeze({ en: 'A skill-tree garden blooming in the dark.', es: 'Un jardín del árbol de habilidades que florece en la oscuridad.', fr: 'Un jardin de l’arbre qui fleurit dans le noir.' }), unlock: Object.freeze({ kind: 'skill', node: 'depth-t6-c4' }) })
  ]);
  const SCENE_BY_ID = {};
  for (const sc of SCENES) SCENE_BY_ID[sc.id] = sc;
  const sceneUnlocked = (state, id) => {
    const sc = SCENE_BY_ID[id];
    if (!sc) return false;
    if (sc.unlock.kind === 'depth') return (Number(state && state.lifetime && state.lifetime.best) || 0) >= sc.unlock.depth;
    const levels = state && state.skills && state.skills.levels ? state.skills.levels : {};
    return (levels[sc.unlock.node] || 0) >= 1;
  };
  const sceneResolved = (state) => {
    const selected = state && typeof state.scene === 'string' ? state.scene : 'auto';
    if (selected !== 'auto' && sceneUnlocked(state, selected)) return selected;
    return zoneActiveFor(state, Number(state && state.depth) || 0).scene;
  };
  /* Daily streak: one count per completed dive day; rewards are claimed by
     hand so existing dive payouts stay byte-for-byte unchanged. */
  const DAILY_REWARDS = Object.freeze([
    Object.freeze({ day: 1, kp: 1, gems: 0, bucks: 0 }),
    Object.freeze({ day: 2, kp: 2, gems: 0, bucks: 0 }),
    Object.freeze({ day: 3, kp: 3, gems: 1, bucks: 0 }),
    Object.freeze({ day: 5, kp: 5, gems: 2, bucks: 1 }),
    Object.freeze({ day: 7, kp: 8, gems: 3, bucks: 3 }),
    Object.freeze({ day: 14, kp: 15, gems: 8, bucks: 10 }),
    Object.freeze({ day: 21, kp: 22, gems: 12, bucks: 15 }),
    Object.freeze({ day: 30, kp: 30, gems: 20, bucks: 25 })
  ]);
  const dailyRewardForDay = (day) => {
    const d = Math.max(1, Math.floor(Number(day) || 1));
    const fixed = DAILY_REWARDS.find((r) => r.day === d);
    if (fixed) return fixed;
    if (d % 30 === 0 && d > 30) {
      const cycles = Math.floor(d / 30);
      return { day: d, kp: 30 + cycles * 5, gems: 20 + cycles * 5, bucks: 25 + cycles * 5 };
    }
    return null;
  };
  const dailyNextReward = (count) => {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    let nextDay = 0;
    const fixed = DAILY_REWARDS.find((r) => r.day > n);
    if (fixed) nextDay = fixed.day;
    else nextDay = (Math.floor(n / 30) + 1) * 30;
    const row = dailyRewardForDay(nextDay);
    return Object.freeze({ day: row.day, inDays: Math.max(0, row.day - n), kp: row.kp, gems: row.gems, bucks: row.bucks });
  };
  const dailyClaimable = (daily) => {
    const count = Math.max(0, Number(daily && daily.count) || 0);
    const claimed = Array.isArray(daily && daily.claimed) ? daily.claimed : [];
    for (const r of DAILY_REWARDS) if (r.day <= count && !claimed.includes(r.day)) return r;
    if (count >= 60) {
      for (let d = 60; d <= count; d += 30) if (!claimed.includes(d)) return dailyRewardForDay(d);
    }
    return null;
  };
  const dayBefore = (dateStr) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return '';
    const d = new Date(String(dateStr) + 'T00:00:00Z');
    if (!Number.isFinite(d.getTime())) return '';
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  };
  /* ------------------------------------------------------- v19-73 addict -- */
  /* Every rule in the addiction pack is a pure function of the save, the day
     and the prompt id.  No runtime dice: two devices replaying the same day
     get the same milestones, drops, missions and comeback. */
  const ADDICT_VERSION = 1;
  const MILESTONE_STEP = 500;
  const MILESTONE_DEPTHS = Object.freeze([500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000]);
  const MILESTONE_BUCKS = 1;
  const MILESTONE_BONUS_DEPTHS = Object.freeze([1500, 3000, 4500, 6000]);
  const MILESTONE_BONUS_BUCKS = 1;
  const MILESTONE_BONUS_KP = 1;
  const QUICK_LEFT_PCT = 0.5;
  const QUICK_KP = 1;
  const QUICK_MAX_PER_DIVE = 2;
  const LOOT_DEEP_POS = 5;
  const LOOT_DEEP_DEPTH = 1500;
  const LOOT_RATE = 37;
  const JACKPOT_RATE = 1000;
  const LOOT_CHEST_BUCKS = 4;
  const LOOT_GEMS = 4;
  const JACKPOT_BUCKS = 25;
  const JACKPOT_GEMS = 10;
  const JACKPOT_KP = 5;
  const RECORD_BOOST_MS = 600000;
  const RECORD_BOOST_PCT = 0.1;
  const MISSIONS = Object.freeze([
    Object.freeze({
      id: 'dive3', goal: 3, kp: 3, bucks: 3,
      name: Object.freeze({ en: 'Three Dives', es: 'Tres inmersiones', fr: 'Trois plongées' }),
      desc: Object.freeze({ en: 'Complete 3 dives today', es: 'Completa 3 inmersiones hoy', fr: 'Termine 3 plongées aujourd’hui' })
    }),
    Object.freeze({
      id: 'depth2000', goal: 2000, kp: 3, bucks: 4,
      name: Object.freeze({ en: 'Reach 2,000 m', es: 'Llega a 2,000 m', fr: 'Atteins 2 000 m' }),
      desc: Object.freeze({ en: 'Reach 2,000 m in a dive today', es: 'Llega a 2,000 m en una inmersión hoy', fr: 'Atteins 2 000 m en une plongée aujourd’hui' })
    }),
    Object.freeze({
      id: 'streak6', goal: 6, kp: 2, bucks: 5,
      name: Object.freeze({ en: 'Hit a ×1.5 streak', es: 'Logra una racha ×1.5', fr: 'Atteins une série ×1.5' }),
      desc: Object.freeze({ en: 'Reach a ×1.5 combo today', es: 'Alcanza un combo ×1.5 hoy', fr: 'Atteins un combo ×1.5 aujourd’hui' })
    })
  ]);
  const MISSION_BY_ID = {};
  for (const m of MISSIONS) MISSION_BY_ID[m.id] = m;
  const ADDICT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const ADDICT_DIVE_RE = /^\d{4}-\d{2}-\d{2}:\d+$/;
  const ADDICT_INT_MAX = 1000000000;
  const addictInt = (v, max) => Number.isSafeInteger(v) && v >= 0 && v <= (max === undefined ? ADDICT_INT_MAX : max);
  const emptyAddict = () => ({
    version: ADDICT_VERSION,
    today: { date: '', depth: 0, bestStreak: 0, correct: 0, quick: 0 },
    recordDive: '',
    milestones: { date: '', dive: 0, paid: [] },
    missions: { date: '', claimed: [] },
    quick: { date: '', dive: 0, count: 0 },
    comeback: { until: 0, pct: 0, dive: 0 },
    drops: 0,
    jackpots: 0
  });
  /* Old dives have no addict block.  Everything here has a zero default, so
     reading an old record never grants a reward it did not earn. */
  const normalizeAddict = (raw) => {
    const out = emptyAddict();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== ADDICT_VERSION) return out;
    if (raw.today && typeof raw.today === 'object' && !Array.isArray(raw.today)) {
      const t = raw.today;
      if (typeof t.date === 'string' && ADDICT_DATE_RE.test(t.date)) out.today.date = t.date;
      if (addictInt(t.depth)) out.today.depth = t.depth;
      if (addictInt(t.bestStreak)) out.today.bestStreak = t.bestStreak;
      if (addictInt(t.correct)) out.today.correct = t.correct;
      if (addictInt(t.quick)) out.today.quick = t.quick;
    }
    if (typeof raw.recordDive === 'string' && ADDICT_DIVE_RE.test(raw.recordDive)) out.recordDive = raw.recordDive;
    if (raw.milestones && typeof raw.milestones === 'object' && !Array.isArray(raw.milestones)) {
      const m = raw.milestones;
      if (typeof m.date === 'string' && ADDICT_DATE_RE.test(m.date)) out.milestones.date = m.date;
      if (addictInt(m.dive)) out.milestones.dive = m.dive;
      if (Array.isArray(m.paid)) out.milestones.paid = MILESTONE_DEPTHS.filter((d) => m.paid.includes(d));
    }
    if (raw.missions && typeof raw.missions === 'object' && !Array.isArray(raw.missions)) {
      const m = raw.missions;
      if (typeof m.date === 'string' && ADDICT_DATE_RE.test(m.date)) out.missions.date = m.date;
      if (Array.isArray(m.claimed)) out.missions.claimed = MISSIONS.map((x) => x.id).filter((id) => m.claimed.includes(id));
    }
    if (raw.quick && typeof raw.quick === 'object' && !Array.isArray(raw.quick)) {
      const q = raw.quick;
      if (typeof q.date === 'string' && ADDICT_DATE_RE.test(q.date)) out.quick.date = q.date;
      if (addictInt(q.dive)) out.quick.dive = q.dive;
      if (addictInt(q.count, 1000)) out.quick.count = q.count;
    }
    if (raw.comeback && typeof raw.comeback === 'object' && !Array.isArray(raw.comeback)) {
      const c = raw.comeback;
      if (addictInt(c.until, Number.MAX_SAFE_INTEGER)) out.comeback.until = c.until;
      if (typeof c.pct === 'number' && Number.isFinite(c.pct) && c.pct >= 0 && c.pct <= 1) out.comeback.pct = Math.round(c.pct * 1000) / 1000;
      if (addictInt(c.dive)) out.comeback.dive = c.dive;
    }
    if (addictInt(raw.drops)) out.drops = raw.drops;
    if (addictInt(raw.jackpots)) out.jackpots = raw.jackpots;
    return out;
  };
  /* Loot rolls only on a correct deep answer (position 5+, or already 1,500 m
     deep).  The day and the prompt id pick the result, never the run RNG. */
  const lootFor = (day, promptId, promptPos, depth) => {
    const pos = Math.max(0, Math.floor(Number(promptPos) || 0));
    const dep = Math.max(0, Number(depth) || 0);
    if (pos < LOOT_DEEP_POS && dep < LOOT_DEEP_DEPTH) return null;
    const key = String(day || '') + '|' + String(promptId || '');
    if ((hashDate('jackpot|' + key) % JACKPOT_RATE) === 0) {
      return Object.freeze({ type: 'jackpot', bucks: JACKPOT_BUCKS, gems: JACKPOT_GEMS, kp: JACKPOT_KP });
    }
    if ((hashDate('loot|' + key) % LOOT_RATE) === 0) {
      if ((hashDate('lootkind|' + key) % 2) === 0) return Object.freeze({ type: 'chest', bucks: LOOT_CHEST_BUCKS, gems: 0, kp: 0 });
      return Object.freeze({ type: 'gems', bucks: 0, gems: LOOT_GEMS, kp: 0 });
    }
    return null;
  };
  const missionProgressFor = (state, today, fresh, closed) => {
    const base = state.addict.today.date === today ? state.addict.today : null;
    const depth = fresh ? 0 : Math.max(Number(state.depth) || 0, base ? base.depth : 0);
    const streak = fresh ? 0 : Math.max(Number(state.streak) || 0, base ? base.bestStreak : 0);
    const dives = fresh ? 0 : Math.max(0, (Number(state.dive) || 1) - 1 + (closed ? 1 : 0));
    const claimed = state.addict.missions.date === today ? state.addict.missions.claimed : [];
    return MISSIONS.map((m) => {
      const raw = m.id === 'dive3' ? dives : m.id === 'depth2000' ? depth : streak;
      const progress = Math.min(m.goal, raw);
      return Object.freeze({
        id: m.id, goal: m.goal, progress: progress, done: raw >= m.goal,
        claimed: claimed.includes(m.id), reward: Object.freeze({ kp: m.kp, bucks: m.bucks }),
        name: m.name, desc: m.desc
      });
    });
  };
  /* ------------------------------------------------------------ the state -- */
  /* v19-78 keeps the first five Krill Dive ideas in one additive record.
     The rest of the dive ledger is deliberately untouched: old saves read as
     an empty pack and validate through the same legacy migration path. */
  const DIVE_PACK_VERSION = 1;
  const POWERUP_IDS = Object.freeze(['freeze', 'skip', 'double', 'second-chance']);
  const POWERUP_BAG_COST = 5;
  const POWERUP_FREEZE_MS = 10000;
  const CAPSULE_CRAFT_COST = 3;
  const GOLDEN_BUCKS = 25;
  /* The jackpot is a wallet bonus, not another divisor in the old dive
     economy.  Existing depth/KP/gem/interest contracts remain byte-stable. */
  const GOLDEN_GEMS = 0;
  const GOLDEN_KP = 0;
  const emptyPowerupActive = () => ({ id: '', promptId: '' });
  const emptyGolden = () => ({ date: '', dive: 0, amount: 0 });
  const emptyDivePack = () => ({
    version: DIVE_PACK_VERSION,
    wager: { date: '', dive: 0, amount: 0, settled: true },
    powerups: { date: '', dive: 0, owned: [], used: [], active: emptyPowerupActive() },
    capsules: { ready: 0, opened: 0, fragments: 0 },
    golden: emptyGolden()
  });
  const packCount = (v) => Number.isSafeInteger(v) && v >= 0 && v <= 1000000000;
  const packMoney = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1000000 && Math.abs(Math.round(v * 100) - v * 100) < 1e-7;
  const packDate = (v) => typeof v === 'string' && (v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v));
  const normalizeDivePack = (raw) => {
    const out = emptyDivePack();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== DIVE_PACK_VERSION) return out;
    const wager = raw.wager;
    if (wager && typeof wager === 'object' && !Array.isArray(wager)) {
      if (packDate(wager.date)) out.wager.date = wager.date;
      if (packCount(wager.dive)) out.wager.dive = wager.dive;
      if (packMoney(wager.amount)) out.wager.amount = wager.amount;
      out.wager.settled = wager.settled !== false;
      if (!out.wager.date || !out.wager.dive || out.wager.amount <= 0) out.wager.settled = true;
    }
    const powerups = raw.powerups;
    if (powerups && typeof powerups === 'object' && !Array.isArray(powerups)) {
      if (packDate(powerups.date)) out.powerups.date = powerups.date;
      if (packCount(powerups.dive)) out.powerups.dive = powerups.dive;
      if (Array.isArray(powerups.owned)) out.powerups.owned = POWERUP_IDS.filter((id) => powerups.owned.includes(id));
      if (Array.isArray(powerups.used)) out.powerups.used = POWERUP_IDS.filter((id) => powerups.used.includes(id) && out.powerups.owned.includes(id));
      const active = powerups.active;
      if (active && typeof active === 'object' && !Array.isArray(active) && out.powerups.used.includes(active.id) && typeof active.promptId === 'string') {
        out.powerups.active = { id: active.id, promptId: active.promptId.slice(0, 200) };
      }
      if (!out.powerups.date || !out.powerups.dive || out.powerups.owned.length === 0) {
        out.powerups.used = []; out.powerups.active = emptyPowerupActive();
      }
    }
    const capsules = raw.capsules;
    if (capsules && typeof capsules === 'object' && !Array.isArray(capsules)) {
      if (packCount(capsules.ready)) out.capsules.ready = capsules.ready;
      if (packCount(capsules.opened)) out.capsules.opened = capsules.opened;
      if (packCount(capsules.fragments)) out.capsules.fragments = capsules.fragments;
    }
    const golden = raw.golden;
    if (golden && typeof golden === 'object' && !Array.isArray(golden)) {
      if (packDate(golden.date)) out.golden.date = golden.date;
      if (packCount(golden.dive)) out.golden.dive = golden.dive;
      if (packMoney(golden.amount)) out.golden.amount = golden.amount;
      if (!out.golden.date || !out.golden.dive || out.golden.amount <= 0) out.golden = emptyGolden();
    }
    return out;
  };
  /* ------------------------------------------------- v19-79 dive pack 2 -- */
  /* The second half of the Krill Dive ideas lives in its own additive record:
     the v19-78 divePack keeps its exact shape, so every older save validates
     through the same legacy path as before. */
  const DIVE_PACK2_VERSION = 1;
  const DAILY_DEAL_MILESTONE = 5;
  const DAILY_DEAL_PCT = 50;
  const DEEPER_STEP = 10;
  const DEEPER_MAX = 20;
  const DEEPER_BUCKS = 10;
  const PASS_LEVELS = 10;
  const PASS_XP_PER_LEVEL = 10;
  const PASS_XP_PER_ANSWER = 1;
  const PASS_XP_PER_DIVE = 10;
  const PASS_XP_MAX = 1000000;
  const PASS_REWARDS = Object.freeze([
    Object.freeze({ level: 1, bucks: 5, gems: 0, kp: 0, fragments: 0, capsule: 0 }),
    Object.freeze({ level: 2, bucks: 0, gems: 5, kp: 0, fragments: 0, capsule: 0 }),
    Object.freeze({ level: 3, bucks: 0, gems: 0, kp: 3, fragments: 0, capsule: 0 }),
    Object.freeze({ level: 4, bucks: 8, gems: 0, kp: 0, fragments: 0, capsule: 0 }),
    Object.freeze({ level: 5, bucks: 0, gems: 0, kp: 0, fragments: 1, capsule: 0 }),
    Object.freeze({ level: 6, bucks: 0, gems: 8, kp: 0, fragments: 0, capsule: 0 }),
    Object.freeze({ level: 7, bucks: 10, gems: 0, kp: 0, fragments: 0, capsule: 0 }),
    Object.freeze({ level: 8, bucks: 0, gems: 0, kp: 5, fragments: 0, capsule: 0 }),
    Object.freeze({ level: 9, bucks: 0, gems: 0, kp: 0, fragments: 1, capsule: 0 }),
    Object.freeze({ level: 10, bucks: 20, gems: 10, kp: 0, fragments: 0, capsule: 1 })
  ]);
  const MAP_PIECES = 3;
  const MAP_PIECE_MIN_DEPTH = 250;
  const DIG_BUCKS_BASE = 10, DIG_BUCKS_SPAN = 15;
  const DIG_GEMS_BASE = 4, DIG_GEMS_SPAN = 8;
  const DIG_KP_BASE = 2, DIG_KP_SPAN = 4;
  const emptyDeeper = () => ({ date: '', dive: 0, extra: 0, rounds: 0, paid: { xp: 0, gems: 0, payout: 0 } });
  const emptyDivePack2 = () => ({
    version: DIVE_PACK2_VERSION,
    daily: { date: '', bought: 0 },
    pass: { xp: 0, claimed: [] },
    maps: { pieces: 0, digs: 0, lastDig: '' },
    deeper: emptyDeeper()
  });
  const passLevelFor = (xp) => Math.min(PASS_LEVELS, Math.floor(Math.max(0, Number(xp) || 0) / PASS_XP_PER_LEVEL));
  const digRewardFor = (today) => {
    const h = hashDate('treasure-dig|' + String(today || ''));
    return Object.freeze({
      bucks: DIG_BUCKS_BASE + (h % DIG_BUCKS_SPAN),
      gems: DIG_GEMS_BASE + (Math.floor(h / 31) % DIG_GEMS_SPAN),
      kp: DIG_KP_BASE + (Math.floor(h / 997) % DIG_KP_SPAN)
    });
  };
  const normalizeDivePack2 = (raw) => {
    const out = emptyDivePack2();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== DIVE_PACK2_VERSION) return out;
    const daily = raw.daily;
    if (daily && typeof daily === 'object' && !Array.isArray(daily)) {
      if (packDate(daily.date)) out.daily.date = daily.date;
      if (packCount(daily.bought)) out.daily.bought = daily.bought;
    }
    const pass = raw.pass;
    if (pass && typeof pass === 'object' && !Array.isArray(pass)) {
      if (packCount(pass.xp)) out.pass.xp = Math.min(PASS_XP_MAX, pass.xp);
      if (Array.isArray(pass.claimed)) {
        const seen = [];
        for (const lv of pass.claimed) if (Number.isSafeInteger(lv) && lv >= 1 && lv <= PASS_LEVELS && !seen.includes(lv)) seen.push(lv);
        seen.sort((a, b) => a - b);
        out.pass.claimed = seen;
      }
      const reachable = passLevelFor(out.pass.xp);
      out.pass.claimed = out.pass.claimed.filter((lv) => reachable >= lv);
    }
    const maps = raw.maps;
    if (maps && typeof maps === 'object' && !Array.isArray(maps)) {
      if (packCount(maps.pieces)) out.maps.pieces = Math.min(MAP_PIECES, maps.pieces);
      if (packCount(maps.digs)) out.maps.digs = maps.digs;
      if (packDate(maps.lastDig)) out.maps.lastDig = maps.lastDig;
    }
    const deeper = raw.deeper;
    if (deeper && typeof deeper === 'object' && !Array.isArray(deeper)) {
      if (packDate(deeper.date)) out.deeper.date = deeper.date;
      if (packCount(deeper.dive)) out.deeper.dive = deeper.dive;
      if (packCount(deeper.extra)) out.deeper.extra = Math.min(DEEPER_MAX, Math.floor(deeper.extra / DEEPER_STEP) * DEEPER_STEP);
      if (packCount(deeper.rounds)) out.deeper.rounds = deeper.rounds;
      const paid = deeper.paid;
      if (paid && typeof paid === 'object' && !Array.isArray(paid)) {
        if (packMoney(paid.xp)) out.deeper.paid.xp = paid.xp;
        if (packMoney(paid.gems)) out.deeper.paid.gems = paid.gems;
        if (packMoney(paid.payout)) out.deeper.paid.payout = paid.payout;
      }
      if (!out.deeper.date || !out.deeper.dive) out.deeper = emptyDeeper();
    }
    return out;
  };
  const deeperActiveFor = (state, today) => {
    const d = state && state.divePack2 && state.divePack2.deeper;
    if (!d || !(d.extra > 0)) return 0;
    if (d.date !== state.date || d.dive !== state.dive) return 0;
    if (today && state.date !== today) return 0;
    return Math.min(DEEPER_MAX, d.extra);
  };
  const BADGES = Object.freeze([
    Object.freeze({ id: 'first-dive', name: { en: 'First Dive', es: 'Primera inmersión', fr: 'Première plongée' }, desc: { en: 'Finish a dive.', es: 'Termina una inmersión.', fr: 'Termine une plongée.' }, test: (s) => (Number(s.lifetime && s.lifetime.dives) || 0) >= 1 }),
    Object.freeze({ id: 'ten-dives', name: { en: 'Deep Regular', es: 'Habitual del fondo', fr: 'Habitué du fond' }, desc: { en: 'Finish 10 dives.', es: 'Termina 10 inmersiones.', fr: 'Termine 10 plongées.' }, test: (s) => (Number(s.lifetime && s.lifetime.dives) || 0) >= 10 }),
    Object.freeze({ id: 'depth-1000', name: { en: 'Kilometre Club', es: 'Club del kilómetro', fr: 'Club du kilomètre' }, desc: { en: 'Reach 1,000 m best depth.', es: 'Alcanza 1.000 m de récord.', fr: 'Atteins 1 000 m de record.' }, test: (s) => (Number(s.lifetime && s.lifetime.best) || 0) >= 1000 }),
    Object.freeze({ id: 'depth-5000', name: { en: 'Abyss Walker', es: 'Caminante del abismo', fr: 'Marcheur des abysses' }, desc: { en: 'Reach 5,000 m best depth.', es: 'Alcanza 5.000 m de récord.', fr: 'Atteins 5 000 m de record.' }, test: (s) => (Number(s.lifetime && s.lifetime.best) || 0) >= 5000 }),
    Object.freeze({ id: 'level-10', name: { en: 'Rising Krill', es: 'Krill ascendente', fr: 'Krill montant' }, desc: { en: 'Reach Krillion Lv 10.', es: 'Alcanza el nivel 10 de Krillion.', fr: 'Atteins le niveau 10 de Krillion.' }, test: (s) => levelFor(s.lifetime && s.lifetime.kp) >= 10 }),
    Object.freeze({ id: 'krillion-1', name: { en: 'One in a Krillion', es: 'Uno entre un Krillion', fr: 'Un sur un Krillion' }, desc: { en: 'Answer a Krillion prompt.', es: 'Acierta una pregunta Krillion.', fr: 'Réponds à une question Krillion.' }, test: (s) => (Number(s.lifetime && s.lifetime.krillion) || 0) >= 1 }),
    Object.freeze({ id: 'streak-7', name: { en: 'Seven Seas', es: 'Siete mares', fr: 'Sept mers' }, desc: { en: 'Reach a 7-day streak.', es: 'Llega a 7 días seguidos.', fr: 'Atteins 7 jours d’affilée.' }, test: (s) => (Number(s.daily && s.daily.best) || 0) >= 7 }),
    Object.freeze({ id: 'golden', name: { en: 'Golden Touch', es: 'Toque dorado', fr: 'Touche dorée' }, desc: { en: 'Win a jackpot.', es: 'Gana un jackpot.', fr: 'Gagne un jackpot.' }, test: (s) => (Number(s.addict && s.addict.jackpots) || 0) >= 1 }),
    Object.freeze({ id: 'daily-deal', name: { en: 'Bargain Hunter', es: 'Cazador de ofertas', fr: 'Chasseur de bonnes affaires' }, desc: { en: 'Buy a daily deal.', es: 'Compra una oferta del día.', fr: 'Achète une offre du jour.' }, test: (s, p) => (Number(p.daily.bought) || 0) >= 1 }),
    Object.freeze({ id: 'pass-10', name: { en: 'Pass Master', es: 'Maestro del pase', fr: 'Maître du passe' }, desc: { en: 'Complete the Dive Pass.', es: 'Completa el pase de inmersión.', fr: 'Termine le passe de plongée.' }, test: (s, p) => passLevelFor(p.pass.xp) >= PASS_LEVELS }),
    Object.freeze({ id: 'treasure', name: { en: 'Treasure Hunter', es: 'Buscador de tesoros', fr: 'Chasseur de trésors' }, desc: { en: 'Dig up a treasure.', es: 'Excava un tesoro.', fr: 'Déterre un trésor.' }, test: (s, p) => (Number(p.maps.digs) || 0) >= 1 }),
    Object.freeze({ id: 'deeper', name: { en: 'Deeper Still', es: 'Aún más profundo', fr: 'Encore plus profond' }, desc: { en: 'Go deeper after the dive.', es: 'Elige más profundo tras la inmersión.', fr: 'Choisis plus profond après la plongée.' }, test: (s, p) => (Number(p.deeper.rounds) || 0) >= 1 })
  ]);
  const badgeRows = (state, pack2, locale) => {
    const loc = LOCALES.includes(locale) ? locale : 'en';
    return Object.freeze(BADGES.map((b) => {
      let earned = false;
      try { earned = !!b.test(state, pack2); } catch (_) { earned = false; }
      return Object.freeze({ id: b.id, name: label(b.name, loc), desc: label(b.desc, loc), earned: earned });
    }));
  };
  const badgesFor = (rawState, now, locale) => {
    const state = normalize(rawState);
    return badgeRows(state, normalizeDivePack2(state.divePack2), locale);
  };
  const badgeView = (rawState, now, locale) => {
    const rows = badgesFor(rawState, now, locale);
    return Object.freeze({ total: rows.length, earned: rows.filter((r) => r.earned).length, rows: rows });
  };
  const passView = (pack2) => {
    const pass = pack2.pass;
    const level = passLevelFor(pass.xp);
    const nextAt = level >= PASS_LEVELS ? null : (level + 1) * PASS_XP_PER_LEVEL;
    const rewards = PASS_REWARDS.map((r) => Object.freeze({
      level: r.level, bucks: r.bucks, gems: r.gems, kp: r.kp, fragments: r.fragments, capsule: r.capsule,
      claimed: pass.claimed.includes(r.level),
      claimable: level >= r.level && !pass.claimed.includes(r.level)
    }));
    return Object.freeze({
      xp: pass.xp, level: level, maxLevel: PASS_LEVELS, xpPerLevel: PASS_XP_PER_LEVEL, xpPerAnswer: PASS_XP_PER_ANSWER, xpPerDive: PASS_XP_PER_DIVE,
      nextAt: nextAt, nextNeed: nextAt === null ? 0 : nextAt - pass.xp,
      claimed: Object.freeze(pass.claimed.slice()), rewards: Object.freeze(rewards)
    });
  };
  const pack2View = (rawState, now, options) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    const pack2 = normalizeDivePack2(state.divePack2);
    const mapsReady = pack2.maps.pieces >= MAP_PIECES && pack2.maps.lastDig !== today;
    const extra = deeperActiveFor(state, today);
    return Object.freeze({
      daily: Object.freeze({ date: pack2.daily.date, bought: pack2.daily.bought }),
      pass: passView(pack2),
      maps: Object.freeze({
        pieces: pack2.maps.pieces, max: MAP_PIECES, digs: pack2.maps.digs, lastDig: pack2.maps.lastDig,
        ready: mapsReady, dugToday: pack2.maps.lastDig === today,
        reward: mapsReady ? digRewardFor(today) : null
      }),
      badges: (() => { const rows = badgeRows(state, pack2, options && options.locale); return Object.freeze({ total: rows.length, earned: rows.filter((r) => r.earned).length, rows: rows }); })(),
      deeper: Object.freeze({ date: pack2.deeper.date, dive: pack2.deeper.dive, extra: extra, rounds: pack2.deeper.rounds, max: DEEPER_MAX, step: DEEPER_STEP })
    });
  };
  const EMPTY = () => ({ version: VERSION, date: '', answered: {}, xp: 0, gems: 0, depth: 0, answers: 0, correct: 0, krillion: 0, skins: { owned: ['krill'], equipped: 'krill' }, lifetime: { xp: 0, gems: 0, earned: 0, dives: 0, best: 0, kp: 0 }, vouchers: [], jokers: [], shopSeen: [], seen: [], order: [], bucks: 0, accessories: { owned: [], equipped: NONE }, trails: { owned: [], equipped: NONE }, dive: 1, cursor: 0, skills: { version: 1, levels: {}, spent: 0 }, daily: { version: 1, count: 0, lastDay: '', best: 0, claimed: [] }, scene: 'auto', pets: 0, addict: emptyAddict(), divePack: emptyDivePack(), divePack2: emptyDivePack2() });
  const count = (v) => Number.isSafeInteger(v) && v >= 0;
  const readCosmetic = (rawObj, table, outObj) => {
    if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) return;
    if (Array.isArray(rawObj.owned)) {
      const owned = [];
      for (const id of rawObj.owned) if (typeof id === 'string' && table[id] && !owned.includes(id)) owned.push(id);
      outObj.owned = owned;
    }
    if (typeof rawObj.equipped === 'string' && (rawObj.equipped === NONE || (outObj.owned.includes(rawObj.equipped) && table[rawObj.equipped]))) outObj.equipped = rawObj.equipped;
  };
  /* Anything that cannot be read reads as a fresh dive, never as a free one. */
  const normalize = (raw) => {
    const base = EMPTY();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== VERSION) return base;
    const out = base;
    if (typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)) out.date = raw.date;
    /* A day with no date is not a day: answers only count under a date. */
    if (out.date && raw.answered && typeof raw.answered === 'object' && !Array.isArray(raw.answered)) {
      for (const id of Object.keys(raw.answered)) {
        if (!PROMPT_BY_ID[id]) continue;
        const rec = raw.answered[id];
        if (!rec || typeof rec !== 'object') continue;
        if (rec.correct !== true && rec.correct !== false) continue;
        if (!count(rec.xp) || !count(rec.depth) || !RARITIES[rec.rarity]) continue;
        const outRec = { correct: rec.correct === true, xp: rec.xp, depth: rec.depth, rarity: rec.rarity };
        if (rec.crit === true) outRec.crit = true;
        if (rec.interest !== undefined) {
          const iv = rec.interest;
          if (typeof iv !== 'number' || !Number.isFinite(iv) || iv < 0 || Math.abs(Math.round(iv * 100) - iv * 100) > 1e-7) continue;
          outRec.interest = Math.round(iv * 100) / 100;
        }
        if (typeof rec.text === 'string' && rec.text.length > 0 && rec.text.length <= 200) outRec.text = rec.text;
        if (rec.event && typeof rec.event === 'object' && !Array.isArray(rec.event) && DEEP_EVENT_TYPES.includes(rec.event.type)) outRec.event = { type: rec.event.type };
        out.answered[id] = outRec;
      }
    }
    /* Today's counters are derived from the ledger and never read, so a save
       cannot claim an XP total it did not earn answer by answer. */
    let depthSum = 0;
    for (const id of Object.keys(out.answered).sort()) {
      const rec = out.answered[id];
      out.answers += 1;
      out.xp += rec.xp;
      if (rec.correct !== true) continue;
      out.correct += 1;
      if (rec.rarity === 'krillion') out.krillion += 1;
      if (rec.depth > out.depth) out.depth = rec.depth;
      depthSum += rec.depth;
    }
    /* Explicit modes add every paid answer's metres; legacy saves keep the
       historical max-of-one-answer depth so old days read back unchanged. */
    if (MODES.includes(raw.mode) && raw.mode !== 'legacy') out.depth = depthSum;
    /* Gems are a wallet, so they are read -- but only as a whole number. */
    if (count(raw.gems)) out.gems = raw.gems;
    if (count(raw.pets)) out.pets = raw.pets;
    const skins = raw.skins;
    if (skins && typeof skins === 'object' && !Array.isArray(skins)) {
      if (Array.isArray(skins.owned)) {
        const owned = ['krill'];
        for (const id of skins.owned) if (typeof id === 'string' && SKIN_BY_ID[id] && !owned.includes(id)) owned.push(id);
        out.skins.owned = owned;
      }
      if (typeof skins.equipped === 'string' && out.skins.owned.includes(skins.equipped) && SKIN_BY_ID[skins.equipped]) out.skins.equipped = skins.equipped;
    }
    const life = raw.lifetime;
    if (life && typeof life === 'object' && !Array.isArray(life)) {
      for (const k of ['xp', 'gems', 'earned', 'dives', 'best', 'kp', 'kpInterest', 'interestNormal', 'interestCritical', 'interestSuperCritical', 'rerollsDone', 'freeRerollsUsed', 'bestRerollCost', 'powerupsUsed']) if (count(life[k])) out.lifetime[k] = life[k];
      if (life.powerupsUsedById && typeof life.powerupsUsedById === 'object' && !Array.isArray(life.powerupsUsedById)) {
        const usedById = {};
        for (const id of POWERUP_IDS) if (count(life.powerupsUsedById[id])) usedById[id] = life.powerupsUsedById[id];
        if (Object.keys(usedById).length) out.lifetime.powerupsUsedById = usedById;
      }
      if (typeof life.kpFrac === 'number' && Number.isFinite(life.kpFrac) && life.kpFrac >= 0 && life.kpFrac < 1) out.lifetime.kpFrac = life.kpFrac;
      if (count(life.lastActivity)) out.lifetime.lastActivity = life.lastActivity;
      if (typeof life.interestAt === 'number' && Number.isFinite(life.interestAt) && life.interestAt >= 0 && life.interestAt <= Number.MAX_SAFE_INTEGER) out.lifetime.interestAt = life.interestAt;
      if (Number.isInteger(life.interestRng) && life.interestRng >= 1 && life.interestRng <= 0xffffffff) out.lifetime.interestRng = life.interestRng;
      if (count(life.correct)) out.lifetime.correct = life.correct;
      if (count(life.bosses)) out.lifetime.bosses = life.bosses;
    }
    if (Array.isArray(raw.vouchers)) {
      for (const id of raw.vouchers) if (typeof id === 'string' && VOUCHER_BY_ID[id] && !out.vouchers.includes(id)) out.vouchers.push(id);
    }
    if (Array.isArray(raw.jokers)) {
      for (const id of raw.jokers) if (typeof id === 'string' && JOKER_BY_ID[id] && !out.jokers.includes(id)) out.jokers.push(id);
      const cap = maxJokersFor(out);
      if (out.jokers.length > cap) out.jokers.length = cap;
    }
    if (Array.isArray(raw.shopSeen)) {
      for (const m of raw.shopSeen) if (Number.isSafeInteger(m) && m >= 5 && m <= 100 && !out.shopSeen.includes(m)) out.shopSeen.push(m);
      out.shopSeen.sort((a, b) => a - b);
    }
    if (Array.isArray(raw.seen)) {
      const known = promptIdSet();
      for (const id of raw.seen) if (typeof id === 'string' && known.has(id) && !out.seen.includes(id)) out.seen.push(id);
    }
    if (validPromptList(raw.order, true) || (Array.isArray(raw.order) && raw.order.length === 280 && raw.order.every((id) => typeof id === 'string') && new Set(raw.order).size === 280)) out.order = raw.order.slice();
    if (halfCount(raw.bucks)) out.bucks = round2(raw.bucks);
    readCosmetic(raw.accessories, ACCESSORY_BY_ID, out.accessories);
    readCosmetic(raw.trails, TRAIL_BY_ID, out.trails);
    if (Number.isSafeInteger(raw.dive) && raw.dive >= 1) out.dive = raw.dive;
    if (Number.isSafeInteger(raw.cursor) && raw.cursor >= 0 && raw.cursor < PROMPTS.length) out.cursor = raw.cursor;
    if (Number.isSafeInteger(raw.streak) && raw.streak >= 0) out.streak = raw.streak;
    if (typeof raw.bonusDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.bonusDate)) out.bonusDate = raw.bonusDate;
    if (Array.isArray(raw.achievements)) {
      const list = [];
      for (const id of raw.achievements) if (typeof id === 'string' && ACHIEVEMENT_IDS.includes(id) && !list.includes(id)) list.push(id);
      out.achievements = list;
    }
    /* Optional v19-48 set fields.  Old saves simply omit them and stay valid. */
    if (Number.isSafeInteger(raw.reefJellies) && raw.reefJellies >= 0 && raw.reefJellies <= REEF_CAP) out.reefJellies = raw.reefJellies;
    if (Number.isSafeInteger(raw.abyssCutDive) && raw.abyssCutDive >= 1) out.abyssCutDive = raw.abyssCutDive;
    if (Number.isSafeInteger(raw.shieldUsedDive) && raw.shieldUsedDive >= 1) out.shieldUsedDive = raw.shieldUsedDive;
    if (raw.pearly && typeof raw.pearly === 'object' && !Array.isArray(raw.pearly) &&
        count(raw.pearly.at) && [1, 1.5, 2, 2.5, 3].includes(raw.pearly.mult)) out.pearly = { at: raw.pearly.at, mult: raw.pearly.mult };
    if (Number.isSafeInteger(raw.lavaSinks) && raw.lavaSinks >= 0 && raw.lavaSinks <= 1000) out.lavaSinks = raw.lavaSinks;
    /* Optional v19-49 fields. */
    if (MODES.includes(raw.mode)) out.mode = raw.mode;
    if (Number.isSafeInteger(raw.shopRerolls) && raw.shopRerolls >= 0 && raw.shopRerolls <= 999) out.shopRerolls = raw.shopRerolls;
    if (raw.jokerLevels && typeof raw.jokerLevels === 'object' && !Array.isArray(raw.jokerLevels)) {
      const lv = {};
      for (const id of Object.keys(raw.jokerLevels)) {
        if (!JOKER_BY_ID[id]) continue;
        const n = raw.jokerLevels[id];
        if (Number.isSafeInteger(n) && n >= 1 && n <= 5) lv[id] = n;
      }
      if (Object.keys(lv).length) out.jokerLevels = lv;
    }
    /* v19-63 optional fields.  Old saves omit them and keep their defaults. */
    if (raw.skills && typeof raw.skills === 'object' && !Array.isArray(raw.skills)) {
      const levels = readSkillLevels(raw.skills);
      out.skills = { version: 1, levels: levels, spent: skillSpentFor(levels) };
    }
    if (raw.daily && typeof raw.daily === 'object' && !Array.isArray(raw.daily)) {
      const count = Number.isSafeInteger(raw.daily.count) && raw.daily.count >= 0 && raw.daily.count <= 100000 ? raw.daily.count : 0;
      const best = Number.isSafeInteger(raw.daily.best) && raw.daily.best >= 0 && raw.daily.best <= 100000 ? raw.daily.best : 0;
      const lastDay = typeof raw.daily.lastDay === 'string' && (raw.daily.lastDay === '' || /^\d{4}-\d{2}-\d{2}$/.test(raw.daily.lastDay)) ? raw.daily.lastDay : '';
      const claimed = [];
      if (Array.isArray(raw.daily.claimed)) {
        for (const d of raw.daily.claimed) if (Number.isSafeInteger(d) && d >= 1 && !claimed.includes(d)) claimed.push(d);
        claimed.sort((a, b) => a - b);
      }
      out.daily = { version: 1, count: count, lastDay: lastDay, best: best, claimed: claimed };
    }
    if (typeof raw.scene === 'string' && (raw.scene === 'auto' || (SCENE_BY_ID[raw.scene] && sceneUnlocked(out, raw.scene)))) out.scene = raw.scene;
    out.addict = normalizeAddict(raw.addict);
    out.divePack = normalizeDivePack(raw.divePack);
    out.divePack2 = normalizeDivePack2(raw.divePack2);
    return out;
  };
  const validate = (raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== VERSION) return false;
    if (raw.divePack !== undefined && (!raw.divePack || typeof raw.divePack !== 'object' || Array.isArray(raw.divePack))) return false;
    if (raw.divePack2 !== undefined && (!raw.divePack2 || typeof raw.divePack2 !== 'object' || Array.isArray(raw.divePack2))) return false;
    if (raw.date !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(String(raw.date))) return false;
    if (!raw.skins || typeof raw.skins !== 'object' || !Array.isArray(raw.skins.owned) || !raw.skins.owned.includes('krill')) return false;
    if (typeof raw.skins.equipped !== 'string' || !SKIN_BY_ID[raw.skins.equipped]) return false;
    if (!count(raw.gems)) return false;
    if (raw.lifetime && typeof raw.lifetime === 'object' && !Array.isArray(raw.lifetime)) {
      const life = raw.lifetime;
      if (life.kpFrac !== undefined && !(typeof life.kpFrac === 'number' && Number.isFinite(life.kpFrac) && life.kpFrac >= 0 && life.kpFrac < 1)) return false;
      if (life.lastActivity !== undefined && !count(life.lastActivity)) return false;
      if (life.interestAt !== undefined && !(typeof life.interestAt === 'number' && Number.isFinite(life.interestAt) && life.interestAt >= 0 && life.interestAt <= Number.MAX_SAFE_INTEGER)) return false;
      if (life.interestRng !== undefined && !(Number.isInteger(life.interestRng) && life.interestRng >= 1 && life.interestRng <= 0xffffffff)) return false;
      if (life.correct !== undefined && !count(life.correct)) return false;
      if (life.bosses !== undefined && !count(life.bosses)) return false;
      for (const k of ['kpInterest', 'interestNormal', 'interestCritical', 'interestSuperCritical', 'rerollsDone', 'freeRerollsUsed', 'bestRerollCost', 'powerupsUsed']) if (life[k] !== undefined && !count(life[k])) return false;
      if (life.powerupsUsedById !== undefined) {
        if (!life.powerupsUsedById || typeof life.powerupsUsedById !== 'object' || Array.isArray(life.powerupsUsedById)) return false;
        for (const id of Object.keys(life.powerupsUsedById)) if (!POWERUP_IDS.includes(id) || !count(life.powerupsUsedById[id])) return false;
      }
    }
    if (raw.bucks !== undefined && !halfCount(raw.bucks)) return false;
    if (raw.pets !== undefined && !count(raw.pets)) return false;
    if (raw.answered !== undefined) {
      if (!raw.answered || typeof raw.answered !== 'object' || Array.isArray(raw.answered)) return false;
      for (const id of Object.keys(raw.answered)) {
        if (!PROMPT_BY_ID[id]) continue;
        const rec = raw.answered[id];
        if (rec && typeof rec === 'object' && !Array.isArray(rec) && rec.text !== undefined && (typeof rec.text !== 'string' || rec.text.length < 1 || rec.text.length > 200)) return false;
        if (rec && typeof rec === 'object' && !Array.isArray(rec) && rec.event !== undefined) {
          if (!rec.event || typeof rec.event !== 'object' || Array.isArray(rec.event) || !DEEP_EVENT_TYPES.includes(rec.event.type)) return false;
          if (Object.keys(rec.event).length !== 1) return false;
        }
        if (rec && typeof rec === 'object' && !Array.isArray(rec) && rec.interest !== undefined) {
          const iv = rec.interest;
          if (typeof iv !== 'number' || !Number.isFinite(iv) || iv < 0 || Math.abs(Math.round(iv * 100) - iv * 100) > 1e-7) return false;
        }
      }
    }
    if (raw.streak !== undefined && !count(raw.streak)) return false;
    if (raw.bonusDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(raw.bonusDate))) return false;
    if (raw.achievements !== undefined) {
      if (!Array.isArray(raw.achievements)) return false;
      const seenAch = [];
      for (const id of raw.achievements) {
        if (typeof id !== 'string' || !ACHIEVEMENT_IDS.includes(id) || seenAch.includes(id)) return false;
        seenAch.push(id);
      }
    }
    if (raw.reefJellies !== undefined && !(Number.isSafeInteger(raw.reefJellies) && raw.reefJellies >= 0 && raw.reefJellies <= REEF_CAP)) return false;
    if (raw.abyssCutDive !== undefined && !(Number.isSafeInteger(raw.abyssCutDive) && raw.abyssCutDive >= 1)) return false;
    if (raw.shieldUsedDive !== undefined && !(Number.isSafeInteger(raw.shieldUsedDive) && raw.shieldUsedDive >= 1)) return false;
    if (raw.pearly !== undefined) {
      if (!raw.pearly || typeof raw.pearly !== 'object' || Array.isArray(raw.pearly)) return false;
      if (Object.keys(raw.pearly).length !== 2 || !count(raw.pearly.at) || ![1, 1.5, 2, 2.5, 3].includes(raw.pearly.mult)) return false;
    }
    if (raw.lavaSinks !== undefined && !(Number.isSafeInteger(raw.lavaSinks) && raw.lavaSinks >= 0 && raw.lavaSinks <= 1000)) return false;
    const legacyIds = (arr) => Array.isArray(arr) && arr.every((id) => typeof id === 'string') && new Set(arr).size === arr.length;
    if (raw.seen !== undefined && !legacyIds(raw.seen)) return false;
    if (raw.order !== undefined && !(Array.isArray(raw.order) && raw.order.length === 0) && !validPromptList(raw.order, true) && !(legacyIds(raw.order) && raw.order.length === 280)) return false;
    const validShopList = (arr, table, max) => {
      if (!Array.isArray(arr)) return false;
      const seen = [];
      for (const id of arr) {
        if (typeof id !== 'string' || !table[id] || seen.includes(id)) return false;
        seen.push(id);
      }
      return max === undefined || seen.length <= max;
    };
    if (raw.vouchers !== undefined && !validShopList(raw.vouchers, VOUCHER_BY_ID)) return false;
    const rawJokerCap = BASE_MAX_JOKERS + ((Array.isArray(raw.vouchers) && raw.vouchers.includes('black-sea')) ? 1 : 0);
    if (raw.jokers !== undefined && !validShopList(raw.jokers, JOKER_BY_ID, rawJokerCap)) return false;
    if (raw.shopSeen !== undefined) {
      if (!Array.isArray(raw.shopSeen)) return false;
      const seen = [];
      for (const m of raw.shopSeen) {
        if (!Number.isSafeInteger(m) || m < 5 || m > 100 || seen.includes(m)) return false;
        seen.push(m);
      }
    }
    const validCosmetic = (obj, table) => {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj) || !Array.isArray(obj.owned)) return false;
      if (typeof obj.equipped !== 'string') return false;
      if (obj.equipped !== NONE && !(table[obj.equipped] && obj.owned.includes(obj.equipped))) return false;
      const seen = [];
      for (const id of obj.owned) {
        if (typeof id !== 'string' || !table[id] || seen.includes(id)) return false;
        seen.push(id);
      }
      return true;
    };
    if (raw.accessories !== undefined && !validCosmetic(raw.accessories, ACCESSORY_BY_ID)) return false;
    if (raw.trails !== undefined && !validCosmetic(raw.trails, TRAIL_BY_ID)) return false;
    if (raw.mode !== undefined && !MODES.includes(raw.mode)) return false;
    if (raw.shopRerolls !== undefined && !(Number.isSafeInteger(raw.shopRerolls) && raw.shopRerolls >= 0 && raw.shopRerolls <= 999)) return false;
    if (raw.jokerLevels !== undefined) {
      if (!raw.jokerLevels || typeof raw.jokerLevels !== 'object' || Array.isArray(raw.jokerLevels)) return false;
      for (const id of Object.keys(raw.jokerLevels)) {
        if (!JOKER_BY_ID[id]) return false;
        const n = raw.jokerLevels[id];
        if (!(Number.isSafeInteger(n) && n >= 1 && n <= 5)) return false;
      }
    }
    /* v19-63 additive fields: optional for old saves, strict when present. */
    if (raw.skills !== undefined) {
      const sk = raw.skills;
      if (!sk || typeof sk !== 'object' || Array.isArray(sk)) return false;
      if (Object.keys(sk).length !== 3 || sk.version !== 1 || !sk.levels || typeof sk.levels !== 'object' || Array.isArray(sk.levels) || !count(sk.spent)) return false;
      let spentCheck = 0;
      for (const id of Object.keys(sk.levels)) {
        const node = SKILL_NODE_BY_ID[id];
        const lv = sk.levels[id];
        if (!node || !Number.isSafeInteger(lv) || lv < 1 || lv > node.maxLevel) return false;
        if (!skillPrereqMet(node, sk.levels)) return false;
        for (let i = 1; i <= lv; i += 1) spentCheck += skillCost(id, i);
      }
      if (spentCheck !== sk.spent) return false;
      const kpHave = raw.lifetime && typeof raw.lifetime === 'object' ? Number(raw.lifetime.kp) || 0 : 0;
      if (sk.spent > kpHave) return false;
    }
    if (raw.daily !== undefined) {
      const dl = raw.daily;
      if (!dl || typeof dl !== 'object' || Array.isArray(dl)) return false;
      if (Object.keys(dl).length !== 5 || dl.version !== 1) return false;
      if (!(Number.isSafeInteger(dl.count) && dl.count >= 0 && dl.count <= 100000)) return false;
      if (!(Number.isSafeInteger(dl.best) && dl.best >= 0 && dl.best <= 100000 && dl.best >= dl.count)) return false;
      if (typeof dl.lastDay !== 'string' || (dl.lastDay !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(dl.lastDay))) return false;
      if (!Array.isArray(dl.claimed)) return false;
      let prev = 0;
      for (const d of dl.claimed) {
        const valid = (d <= 30 && DAILY_REWARDS.some((r) => r.day === d)) || (d > 30 && d % 30 === 0);
        if (!valid || d > dl.count || d <= prev) return false;
        prev = d;
      }
    }
    if (raw.scene !== undefined) {
      if (typeof raw.scene !== 'string') return false;
      if (raw.scene !== 'auto' && !(SCENE_BY_ID[raw.scene] && sceneUnlocked(raw, raw.scene))) return false;
    }
    if (raw.addict !== undefined && (!raw.addict || typeof raw.addict !== 'object' || Array.isArray(raw.addict))) return false;
    /* A record written before the Krillion levels (v19-27·h) has no
       lifetime.kp: it reads as 0 KP and the next write stores the field.
       Nothing else about that record is different, so it validates as it
       stands.  Anything with a broken kp still fails the canonical check. */
    const legacy = raw.lifetime && typeof raw.lifetime === 'object' && !Array.isArray(raw.lifetime) && raw.lifetime.kp === undefined;
    /* A record written before Krilli Bucks (v19-27·ac) has no wallet or
       cosmetics: they read as empty and the next write stores the fields. */
    const legacyWallet = raw.bucks === undefined && raw.accessories === undefined && raw.trails === undefined;
    /* A record written before Classic replays (v19-30) has no dive counter or
       bank cursor: it reads as dive 1 at the top of the bank and the next
       write stores the fields. */
    const legacyDive = raw.dive === undefined && raw.cursor === undefined;
    /* A record written before The Krillion Shop (v19-35) has no vouchers,
       jokers or shopSeen: they read as empty and the next write stores the
       fields.  Old dives stay valid and keep their existing rewards. */
    const legacyShop = raw.vouchers === undefined && raw.jokers === undefined && raw.shopSeen === undefined;
    /* A record written before persistent random prompt order (v19-36) has no
       seen/order lists: they read as empty and the next write stores them. */
    const legacyOrder = raw.seen === undefined || raw.order === undefined;
    const legacySkills = raw.skills === undefined;
    const legacyDaily = raw.daily === undefined;
    const legacyScene = raw.scene === undefined;
    /* v19-80 added the pet counter; a v19-79 record has no pets and reads as 0. */
    const legacyPets = raw.pets === undefined;
    const legacyAddict = raw.addict === undefined;
    const legacyPack = raw.divePack === undefined;
    const legacyPack2 = raw.divePack2 === undefined;
    /* A record written before the v19-30 prompt bank can still carry answers
       for prompts that no longer exist in PROMPT_BY_ID.  Those old ids are no
       longer part of the bank: drop them, re-derive today's counters from the
       remaining ledger exactly as normalize does, and validate that shape.
       Malformed entries under current ids stay in `answered` and still fail
       the canonical check; every other field stays strict. */
    const legacyPrompts = raw.answered && typeof raw.answered === 'object' && !Array.isArray(raw.answered) &&
      Object.keys(raw.answered).some((id) => !PROMPT_BY_ID[id]);
    if (legacyPrompts) {
      /* Old-bank entries are dropped, but a malformed entry is still a broken
         record: it must fail rather than disappear silently. */
      for (const id of Object.keys(raw.answered)) {
        if (PROMPT_BY_ID[id]) continue;
        const rec = raw.answered[id];
        if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return false;
        if (rec.correct !== true && rec.correct !== false) return false;
        if (!count(rec.xp) || !count(rec.depth) || !RARITIES[rec.rarity]) return false;
      }
    }
    let current = raw;
    if (legacy) {
      /* Keep the canonical nested key order too: an old record with no kp but
         with newer lifetime counters (correct/bosses) must not fail only
         because Object.assign appended kp after them. */
      const life = current.lifetime;
      const fixed = {};
      for (const k of ['xp', 'gems', 'earned', 'dives', 'best']) if (Object.prototype.hasOwnProperty.call(life, k)) fixed[k] = life[k];
      fixed.kp = 0;
      for (const k of ['lastActivity', 'interestAt', 'interestRng', 'correct', 'bosses']) if (Object.prototype.hasOwnProperty.call(life, k)) fixed[k] = life[k];
      for (const k of Object.keys(life)) if (!Object.prototype.hasOwnProperty.call(fixed, k)) fixed[k] = life[k];
      current = Object.assign({}, current, { lifetime: fixed });
    }
    if (legacyWallet) current = Object.assign({}, current, { bucks: 0, accessories: { owned: [], equipped: NONE }, trails: { owned: [], equipped: NONE } });
    if (legacyDive) current = Object.assign({}, current, { dive: 1, cursor: 0 });
    if (legacyShop) current = Object.assign({}, current, { vouchers: [], jokers: [], shopSeen: [] });
    if (legacyOrder) current = Object.assign({}, current, { seen: current.seen === undefined ? [] : current.seen, order: current.order === undefined ? [] : current.order });
    if (legacySkills) current = Object.assign({}, current, { skills: { version: 1, levels: {}, spent: 0 } });
    if (legacyDaily) current = Object.assign({}, current, { daily: { version: 1, count: 0, lastDay: '', best: 0, claimed: [] } });
    if (legacyScene) current = Object.assign({}, current, { scene: 'auto' });
    if (legacyPets) current = Object.assign({}, current, { pets: 0 });
    if (legacyAddict) current = Object.assign({}, current, { addict: emptyAddict() });
    if (legacyPack) current = Object.assign({}, current, { divePack: emptyDivePack() });
    if (legacyPack2) current = Object.assign({}, current, { divePack2: emptyDivePack2() });
    if (legacyPrompts) {
      const kept = {};
      for (const id of Object.keys(current.answered)) if (PROMPT_BY_ID[id]) kept[id] = current.answered[id];
      const derived = normalize(Object.assign({}, current, { answered: kept, answers: 0, xp: 0, correct: 0, krillion: 0, depth: 0 }));
      current = Object.assign({}, current, {
        answered: kept,
        answers: derived.answers, xp: derived.xp, correct: derived.correct,
        krillion: derived.krillion, depth: derived.depth
      });
    }
    /* Legacy records can be missing newer fields, which Object.assign above
       appends at the end.  Put those fields in canonical order before the
       exact-shape comparison so an old dive still validates; any extra field
       stays at the end and still fails the comparison. */
    if (legacy || legacyWallet || legacyDive || legacyShop || legacyPrompts || legacyOrder || legacySkills || legacyDaily || legacyScene || legacyPets || legacyAddict || legacyPack || legacyPack2) {
      const ordered = {};
      const base = EMPTY();
      for (const k of Object.keys(base)) if (Object.prototype.hasOwnProperty.call(current, k)) ordered[k] = current[k];
      for (const k of Object.keys(current)) if (!Object.prototype.hasOwnProperty.call(ordered, k)) ordered[k] = current[k];
      current = ordered;
    }
    if (Array.isArray(current.seen)) current = Object.assign({}, current, { seen: current.seen.filter((id) => typeof id === 'string' && !!PROMPT_BY_ID[id]) });
    const clean = normalize(current);
    return JSON.stringify(clean) === JSON.stringify(current);
  };
  /* Explicit migration: read any old record as the current shape (0 KP). */
  const migrate = (raw) => normalize(raw);

  /* --------------------------------------------------------------- skins -- */
  /* One pixel krill, painted from a character map so a skin is only a palette
     and a flag, never a new drawing.  Nothing vector about it. */
  const SPRITE_ROWS = [
    '......................',
    '..............6..6....',
    '...............66.....',
    '............711111111.',
    '.....77771111144414441',
    '....711111111145414541',
    '...771112222222222211.',
    '....7111111111111111..',
    '.......3..3..3..3.....',
    '......................'
  ];
  const CROWN_ROWS = ['.8.8.8.', '8888888'];
  const SPRITE = Object.freeze({
    width: SPRITE_ROWS.reduce((w, r) => Math.max(w, r.length), 0),
    height: SPRITE_ROWS.length,
    rows: SPRITE_ROWS.slice(),
    crown: CROWN_ROWS.slice(),
    crownAt: [13, 0]
  });

  const SKINS = Object.freeze([
    { id: 'krill', rarity: 'common', price: 0, crown: false, name: { en: 'Reef Krill', es: 'Krill del Arrecife', fr: 'Krill du Récif' }, colors: { '1': '#ff7a52', '2': '#b8431f', '3': '#6d2a12', '4': '#fffdf7', '5': '#1d1410', '6': '#ffd6a8', '7': '#ffc09a', '8': '#ffb066' } },
    { id: 'tidepool', rarity: 'common', price: 40, crown: false, name: { en: 'Tidepool', es: 'Charca', fr: 'Flaque' }, colors: { '1': '#4fd0c2', '2': '#1d8c86', '3': '#10554f', '4': '#fffdf7', '5': '#10241f', '6': '#b7fff2', '7': '#a6f2e4', '8': '#5fe8d8' } },
    { id: 'sunfish', rarity: 'common', price: 40, crown: false, name: { en: 'Sun Midge', es: 'Mosca del Sol', fr: 'Mouche du soleil' }, colors: { '1': '#ffd45c', '2': '#c98a12', '3': '#7a5307', '4': '#fffdf7', '5': '#2a1f04', '6': '#fff0b8', '7': '#ffe59a', '8': '#ffcc4a' } },
    { id: 'coralbell', rarity: 'common', price: 60, crown: false, name: { en: 'Coral Bell', es: 'Campana de Coral', fr: 'Cloche de corail' }, colors: { '1': '#ff8fb8', '2': '#c2446f', '3': '#7a1f40', '4': '#fffdf7', '5': '#22101a', '6': '#ffd0e2', '7': '#ffbdd6', '8': '#ff6fae' } },
    { id: 'abyss', rarity: 'uncommon', price: 110, crown: false, name: { en: 'Abyss Watcher', es: 'Vigía Abisal', fr: 'Veilleur abyssal' }, colors: { '1': '#2f4b7a', '2': '#16264d', '3': '#0b1430', '4': '#dff4ff', '5': '#04080f', '6': '#7fb6ff', '7': '#5b86c9', '8': '#43e0ff' } },
    { id: 'glow', rarity: 'uncommon', price: 140, crown: false, name: { en: 'Glow Plankton', es: 'Plancton Luminiscente', fr: 'Plancton luminescent' }, colors: { '1': '#8effa8', '2': '#2fae5f', '3': '#146033', '4': '#f4fff5', '5': '#06210f', '6': '#d6ffdf', '7': '#bcffcc', '8': '#3dffa0' } },
    { id: 'storm', rarity: 'rare', price: 240, crown: true, name: { en: 'Storm Rider', es: 'Jinete de Tormenta', fr: 'Cavalier d’orage' }, colors: { '1': '#b9a7ff', '2': '#6a4fd0', '3': '#362470', '4': '#fffdf7', '5': '#150e2e', '6': '#e2d8ff', '7': '#cfc0ff', '8': '#ffe066' } },
    { id: 'pearl', rarity: 'rare', price: 280, crown: true, name: { en: 'Pearl Diver', es: 'Buceador de Perlas', fr: 'Plongeur de nacre' }, colors: { '1': '#f6f2e8', '2': '#b8ad9a', '3': '#6f6558', '4': '#ffffff', '5': '#231d16', '6': '#fffaf0', '7': '#fff6e6', '8': '#ffe9a8' } },
    { id: 'magma', rarity: 'legendary', price: 460, crown: true, name: { en: 'Vent Magma', es: 'Magma hidrotermal', fr: 'Magma hydrothermal' }, colors: { '1': '#ff5a2b', '2': '#8f1b06', '3': '#4a0d02', '4': '#fff4d0', '5': '#180700', '6': '#ffb14d', '7': '#ff8a4c', '8': '#ffdd33' } },
    { id: 'krillion', rarity: 'krillion', price: 900, crown: true, name: { en: 'Krillion Prime', es: 'Krillion Prime', fr: 'Krillion Prime' }, colors: { '1': '#ffe14d', '2': '#c98b00', '3': '#5e3d00', '4': '#fffdf7', '5': '#241600', '6': '#fff3b0', '7': '#ffee9c', '8': '#ff4fd8' } },
    { id: 'bug', rarity: 'common', price: 0, crown: false, bugdex: 12, name: { en: 'Bug Krill', es: 'Krill Bicho', fr: 'Krill Insecte' }, colors: { '1': '#7ac13f', '2': '#3f7a1f', '3': '#234a10', '4': '#fffdf7', '5': '#101f08', '6': '#d6ffb8', '7': '#c2f09a', '8': '#ffe066' } }
    ,{ id: 'reindeer', rarity: 'common', price: 75, crown: false, name: { en: 'Reindeer Krillion', es: 'Krillion Reno', fr: 'Krillion Renne' }, colors: { '1': '#b94b3f', '2': '#74251f', '3': '#351311', '4': '#fffdf7', '5': '#1b1110', '6': '#ffe0b8', '7': '#f4c39c', '8': '#f5f2e8' } }
  ]);
  const SKIN_BY_ID = {};
  for (const s of SKINS) SKIN_BY_ID[s.id] = s;

  /* -------------------------------------------- Krilli Bucks cosmetics -- */
  /* Accessories sit on the Krillion and trails follow it through the dive.
     Both are bought with Krilli Bucks earned at the end of a daily dive. */
  const ACCESSORIES = Object.freeze([
    { id: 'bow', price: 15, name: { en: 'Bow Tie', es: 'Pajarita', fr: 'Nœud papillon' } },
    { id: 'floaties', price: 20, name: { en: 'Float', es: 'Flotador', fr: 'Flotteur' } },
    { id: 'ears', price: 25, name: { en: 'Ears', es: 'Orejas', fr: 'Oreilles' } },
    { id: 'tie', price: 30, name: { en: 'Tie', es: 'Corbata', fr: 'Cravate' } },
    { id: 'hula', price: 35, name: { en: 'Hula Hoop', es: 'Hula Hoop', fr: 'Hula hoop' } },
    { id: 'shades', price: 45, name: { en: 'Shades', es: 'Gafas de sol', fr: 'Lunettes de soleil' } },
    { id: 'wings', price: 60, name: { en: 'Wings', es: 'Alas', fr: 'Ailes' } },
    { id: 'tophat', price: 120, name: { en: 'Top Hat', es: 'Chistera', fr: 'Haut-de-forme' } },
    { id: 'scarf', price: 10, name: { en: 'Scarf', es: 'Bufanda', fr: 'Écharpe' } },
    { id: 'flower', price: 18, name: { en: 'Flower', es: 'Flor', fr: 'Fleur' } },
    { id: 'backpack', price: 28, name: { en: 'Backpack', es: 'Mochila', fr: 'Sac à dos' } },
    { id: 'beret', price: 38, name: { en: 'Beret', es: 'Boina', fr: 'Béret' } },
    { id: 'medal', price: 52, name: { en: 'Medal', es: 'Medalla', fr: 'Médaille' } },
    { id: 'cowboy', price: 75, name: { en: 'Cowboy Hat', es: 'Sombrero vaquero', fr: 'Chapeau cowboy' } },
    { id: 'halo', price: 150, name: { en: 'Halo', es: 'Halo', fr: 'Auréole' } },
    { id: 'royal-cape', price: 250, name: { en: 'Royal Cape', es: 'Capa real', fr: 'Cape royale' } },
    { id: 'float-flamingo', price: 42, name: { en: 'Flamingo Float', es: 'Flotador de flamenco', fr: 'Bouée flamant' } },
    { id: 'float-crocodile', price: 70, name: { en: 'Crocodile Float', es: 'Flotador de cocodrilo', fr: 'Bouée crocodile' } },
    { id: 'float-butterfly', price: 36, name: { en: 'Butterfly Float', es: 'Flotador de mariposa', fr: 'Bouée papillon' } },
    { id: 'float-dragonfly', price: 33, name: { en: 'Dragonfly Float', es: 'Flotador de libélula', fr: 'Bouée libellule' } },
    { id: 'float-duck', price: 22, name: { en: 'Duck Float', es: 'Flotador de pato', fr: 'Bouée canard' } },
    { id: 'float-swan', price: 46, name: { en: 'Swan Float', es: 'Flotador de cisne', fr: 'Bouée cygne' } },
    { id: 'float-donut', price: 24, name: { en: 'Donut Float', es: 'Flotador de donut', fr: 'Bouée donut' } },
    { id: 'float-turtle', price: 56, name: { en: 'Turtle Float', es: 'Flotador de tortuga', fr: 'Bouée tortue' } },
    { id: 'float-strawberry', price: 26, name: { en: 'Strawberry Float', es: 'Flotador de fresa', fr: 'Bouée fraise' } },
    { id: 'float-whale', price: 85, name: { en: 'Whale Float', es: 'Flotador de ballena', fr: 'Bouée baleine' } },
    { id: 'float-unicorn', price: 90, name: { en: 'Unicorn Float', es: 'Flotador de unicornio', fr: 'Bouée licorne' } },
    { id: 'float-shark', price: 105, name: { en: 'Shark Float', es: 'Flotador de tiburón', fr: 'Bouée requin' } },
    { id: 'float-mouse', price: 64, name: { en: 'Mouse Float', es: 'Flotador de ratón', fr: 'Bouée souris' } },
    { id: 'float-dragon', price: 115, name: { en: 'Dragon Float', es: 'Flotador de dragón', fr: 'Bouée dragon' } },
    { id: 'float-toucan', price: 40, name: { en: 'Toucan Float', es: 'Flotador de tucán', fr: 'Bouée toucan' } },
    { id: 'top-hat', price: 28, name: { en: 'Top Hat', es: 'Chistera', fr: 'Haut-de-forme' }, desc: { en: 'A tall hat for a deep dive.', es: 'Un sombrero alto para bucear.', fr: 'Un haut chapeau pour plonger.' } },
    { id: 'cozy-scarf', price: 32, name: { en: 'Cozy Scarf', es: 'Bufanda', fr: 'Écharpe' }, desc: { en: 'Warm wool for cold currents.', es: 'Lana caliente para corrientes frías.', fr: 'De la laine chaude pour les courants froids.' } },
    { id: 'monocle', price: 38, name: { en: 'Monocle', es: 'Monóculo', fr: 'Monocle' }, desc: { en: 'A sharp eye on every answer.', es: 'Un ojo atento a cada respuesta.', fr: 'Un œil attentif à chaque réponse.' } },
    { id: 'headphones', price: 36, name: { en: 'Dive Headphones', es: 'Auriculares de buceo', fr: 'Casque de plongée' }, desc: { en: 'Deep-sea sound for the descent.', es: 'Sonido abisal para el descenso.', fr: 'Un son des abysses pour la descente.' } },
    { id: 'lantern', price: 42, name: { en: 'Deep Lantern', es: 'Linterna abisal', fr: 'Lanterne des abysses' }, desc: { en: 'A light for the darkest trench.', es: 'Una luz para la fosa más oscura.', fr: 'Une lumière pour la fosse la plus sombre.' } },
    { id: 'crown', price: 45, name: { en: 'Tiny Crown', es: 'Corona diminuta', fr: 'Petite couronne' }, desc: { en: 'A tiny crown for the Krill ruler.', es: 'Una corona diminuta para el rey Krill.', fr: 'Une petite couronne pour le roi Krill.' } },
    { id: 'hero-cape', price: 55, name: { en: 'Hero Cape', es: 'Capa de héroe', fr: 'Cape de héros' }, desc: { en: 'A cape for the bravest dive.', es: 'Una capa para la inmersión más valiente.', fr: 'Une cape pour la plongée la plus courageuse.' } }
  ]);
  const TRAILS = Object.freeze([
    { id: 'icy', price: 35, name: { en: 'Icy', es: 'Helada', fr: 'Glacée' } },
    { id: 'snowflakes', price: 40, name: { en: 'Snowflakes', es: 'Copos de nieve', fr: 'Flocons' } },
    { id: 'bubbly', price: 40, name: { en: 'Bubbly', es: 'Burbujeante', fr: 'Bulles' } },
    { id: 'venomous', price: 50, name: { en: 'Venomous', es: 'Venenosa', fr: 'Venimeuse' } },
    { id: 'fire', price: 55, name: { en: 'Fire', es: 'Fuego', fr: 'Feu' } },
    { id: 'bat', price: 65, name: { en: 'Bat', es: 'Murciélago', fr: 'Chauve-souris' } },
    { id: 'dollar', price: 80, name: { en: 'Dollar', es: 'Dólar', fr: 'Dollar' } },
    { id: 'rainbow', price: 32, name: { en: 'Rainbow', es: 'Arcoíris', fr: 'Arc-en-ciel' } },
    { id: 'sparkles', price: 48, name: { en: 'Sparkles', es: 'Destellos', fr: 'Étincelles' } },
    { id: 'lightning', price: 72, name: { en: 'Lightning', es: 'Rayo', fr: 'Éclair' } },
    { id: 'petals', price: 95, name: { en: 'Petals', es: 'Pétalos', fr: 'Pétales' } },
    { id: 'ink', price: 125, name: { en: 'Ink', es: 'Tinta', fr: 'Encre' } },
    { id: 'aurora', price: 160, name: { en: 'Aurora', es: 'Aurora', fr: 'Aurore' } },
    { id: 'comet', price: 68, name: { en: 'Comet', es: 'Cometa', fr: 'Comète' }, desc: { en: 'A trail of falling starlight.', es: 'Una estela de luz de estrella.', fr: 'Une traînée de lumière d’étoile.' } },
    { id: 'seafoam', price: 52, name: { en: 'Seafoam', es: 'Espuma de mar', fr: 'Écume de mer' }, desc: { en: 'Bubbles that follow the Krill.', es: 'Burbujas que siguen al Krill.', fr: 'Des bulles qui suivent le Krill.' } },
    { id: 'lava', price: 78, name: { en: 'Lava', es: 'Lava', fr: 'Lave' }, desc: { en: 'A glowing trail from the vent.', es: 'Una estela brillante de la chimenea.', fr: 'Une traînée luisante de la cheminée.' } },
    { id: 'prism', price: 92, name: { en: 'Prism', es: 'Prisma', fr: 'Prisme' }, desc: { en: 'A rainbow trail through glass.', es: 'Una estela arcoíris a través del cristal.', fr: 'Une traînée arc-en-ciel à travers le verre.' } },
    { id: 'stardust', price: 120, name: { en: 'Stardust', es: 'Polvo de estrellas', fr: 'Poussière d’étoiles' }, desc: { en: 'A sparkling trail for starfall.', es: 'Una estela brillante para el abismo estelar.', fr: 'Une traînée scintillante pour l’abîme étoilé.' } },
    { id: 'firefly', price: 0, bugdex: 24, name: { en: 'Firefly', es: 'Luciérnaga', fr: 'Luciole' }, desc: { en: 'A trail of tiny glowing bugs.', es: 'Una estela de bichitos brillantes.', fr: 'Une traînée de petits insectes luisants.' } }
  ]);
  const ACCESSORY_BY_ID = {};
  for (const a of ACCESSORIES) ACCESSORY_BY_ID[a.id] = a;
  const TRAIL_BY_ID = {};
  for (const tr of TRAILS) TRAIL_BY_ID[tr.id] = tr;
  const NONE = 'none';
  /* ------------------------------------------- Krill Dive sets -- */
  /* A set is the equipped skin + accessory + trail triple.  It is derived
     from the existing cosmetic slots, so no new equip storage is needed. */
  const SETS = Object.freeze([
    { id: 'icy-set', skin: 'tidepool', accessories: ['float-dragonfly'], trail: 'icy', aura: '#7fe7ff',
      name: { en: 'The Icy Set', es: 'El Set Helado', fr: 'Le Set Glacé' },
      effect: { en: 'While a prompt timer runs, every 2 s elapsed rolls 20% to freeze the clock for 1 s (never in the last second).', es: 'Mientras corre el tiempo de una pregunta, cada 2 s transcurridos tira un 20 % para congelar el reloj 1 s (nunca en el último segundo).', fr: 'Pendant le chrono d’une question, toutes les 2 s écoulées tentent 20 % de geler le chrono 1 s (jamais à la dernière seconde).' } },
    { id: 'og-krillion', skin: 'krill', accessories: ['float-dragon'], trail: 'rainbow', aura: '#ff4fd8', rainbow: true,
      name: { en: 'OG Krillion', es: 'OG Krillion', fr: 'OG Krillion' },
      effect: { en: '+20% depth.', es: '+20 % de profundidad.', fr: '+20 % de profondeur.' } },
    { id: 'second-sun', skin: 'sunfish', accessories: ['float-duck'], trail: 'fire', aura: '#ff7a00',
      name: { en: 'The Second Sun', es: 'El Segundo Sol', fr: 'Le Deuxième Soleil' },
      effect: { en: '+4% crit chance.', es: '+4 % de probabilidad de crítico.', fr: '+4 % de chances de critique.' } },
    { id: 'reefs-are-good', skin: 'coralbell', accessories: ['float-flamingo'], trail: 'petals', aura: '#2ee6a6',
      name: { en: 'Reefs Are Good', es: 'Los Arrecifes Están Bien', fr: 'Les Récifs Sont Bien' },
      effect: { en: 'Each jellyfish passed gives +1% Compound Interest speed (cap +100%).', es: 'Cada medusa superada da +1 % de velocidad a Interés Compuesto (tope +100 %).', fr: 'Chaque méduse dépassée donne +1 % de vitesse à Intérêt composé (plafond +100 %).' } },
    { id: 'abyss-watcher', skin: 'abyss', accessories: ['float-whale', 'float-shark'], trail: 'ink', aura: '#5b6cff',
      name: { en: 'Abyss Watcher', es: 'Vigía Abisal', fr: 'Veilleur abyssal' },
      effect: { en: 'Reaching 5000 m in a dive cuts Faucet cooldown by 1 min, once per dive.', es: 'Llegar a 5000 m en una inmersión reduce el enfriamiento del Grifo 1 min, una vez por inmersión.', fr: 'Atteindre 5000 m dans une plongée réduit le délai du Robinet de 1 min, une fois par plongée.' } },
    { id: 'up-down', skin: 'glow', accessories: ['float-turtle'], trail: 'dollar', aura: '#ffd23f',
      name: { en: 'UP-DOWN', es: 'UP-DOWN', fr: 'UP-DOWN' },
      effect: { en: '1 in 20 correct answers go +1–100 m deeper and gain that much XP.', es: '1 de cada 20 respuestas correctas baja +1–100 m más y gana esa misma XP.', fr: '1 bonne réponse sur 20 descend +1–100 m plus bas et gagne autant d’XP.' } },
    { id: 'eeleckriking', skin: 'storm', accessories: ['float-unicorn'], trail: 'lightning', aura: '#c6ff00',
      name: { en: 'Eeleckriking', es: 'Eeleckriking', fr: 'Électrikrill' },
      effect: { en: '1 in 5 correct answers zap a critter: +15 XP and +2 KP.', es: '1 de cada 5 respuestas correctas electrocutan a una criatura: +15 XP y +2 KP.', fr: '1 bonne réponse sur 5 foudroie une créature : +15 XP et +2 KP.' } },
    { id: 'treasurer', skin: 'pearl', accessories: ['float-swan'], trail: 'snowflakes', aura: '#f5f0e6',
      name: { en: 'Treasurer', es: 'Tesorero', fr: 'Trésorier' },
      effect: { en: '1% of XP payments are Pearly (×3 XP), losing 0.5 per hour down to ×1; a new Pearly resets ×3.', es: 'El 1 % de los pagos de XP son Perlados (×3 XP), que bajan 0,5 por hora hasta ×1; un nuevo Perlado vuelve a ×3.', fr: '1 % des paiements d’XP sont Nacrés (×3 XP), perdant 0,5 par heure jusqu’à ×1 ; un nouveau Nacré remet ×3.' } },
    { id: 'lava-lamp', skin: 'magma', accessories: ['float-dragon'], trail: 'fire', aura: '#ff3b30',
      name: { en: 'Lava Lamp', es: 'Lámpara de Lava', fr: 'Lampe à lave' },
      effect: { en: 'Every correct sink drains 0.1% water and sometimes cuts Faucet cooldown. Out of water, Faucet cooldown stays 1 h.', es: 'Cada hundimiento correcto drena un 0,1 % de agua y a veces recorta el enfriamiento del Grifo. Sin agua, el enfriamiento del Grifo se queda en 1 h.', fr: 'Chaque plongée réussie draine 0,1 % d’eau et raccourcit parfois le délai du Robinet. Sans eau, le délai du Robinet reste à 1 h.' } },
    { id: 'critting-like-crazy', skin: 'krillion', accessories: ['float-duck'], trail: 'rainbow', aura: '#b14cff',
      name: { en: 'Critting like Crazy!!!', es: 'Critting like Crazy!!!', fr: 'Critting like Crazy!!!' },
      effect: { en: 'From :00 to :10 every hour, all crit chances are 10% (Krill Dive and main game).', es: 'De :00 a :10 de cada hora, toda probabilidad de crítico es 10 % (Krill Dive y juego principal).', fr: 'De :00 à :10 chaque heure, toutes les chances de critique sont de 10 % (Krill Dive et jeu principal).' } }
  ]);
  const SET_BY_ID = {};
  for (const st of SETS) SET_BY_ID[st.id] = st;
  const DEFAULT_AURA = '#5ad1c8';
  const JELLY_DEPTHS = Object.freeze([620, 700, 900, 1500, 3600, 5200]);
  const activeSetFor = (rawState) => {
    const state = normalize(rawState);
    const skin = state.skins.equipped, acc = state.accessories.equipped, trail = state.trails.equipped;
    for (const st of SETS) {
      const accOk = Array.isArray(st.accessories) ? st.accessories.includes(acc) : st.accessories === acc;
      if (st.skin === skin && st.trail === trail && accOk) return st;
    }
    return null;
  };
  const auraFor = (rawState) => {
    const active = activeSetFor(rawState);
    if (!active) return { setId: 'none', color: DEFAULT_AURA, rainbow: false };
    return { setId: active.id, color: active.aura || DEFAULT_AURA, rainbow: active.rainbow === true };
  };
  const reefBonusPctFor = (rawState) => {
    const state = normalize(rawState);
    const active = activeSetFor(state);
    if (!active || active.id !== 'reefs-are-good') return 0;
    return Math.min(100, Math.max(0, Number.isSafeInteger(state.reefJellies) ? state.reefJellies : 0));
  };
  const pearlyMultAt = (pearly, atMs) => {
    if (!pearly || typeof pearly !== 'object') return 1;
    const base = Number(pearly.mult) || 1;
    const hours = Math.max(0, Math.floor((Number(atMs) - Number(pearly.at)) / 3600000));
    return Math.max(1, Math.round((base - 0.5 * hours) * 100) / 100);
  };
  const critClockActive = (now) => {
    const d = now instanceof Date ? now : new Date(now === undefined ? Date.now() : Number(now));
    return d.getMinutes() < 10;
  };
  const icyFreezeFor = (date, promptPos, tick) => {
    const key = 'icy-set|' + String(date || '') + '|' + String(promptPos || 0) + '|' + String(tick || 0);
    return (hashDate(key) % 5) === 0;
  };

  /* ------------------------------------------- The Krillion Shop -- */
  /* Vouchers and Jokers are bought with Krilli Bucks inside the dive and
     last until that dive ends.  Prices and limits are shared by the model
     and the UI; the catalog is deterministic and never random per device. */
  const SHOP_PRICE = 5;
  const SPEED_MAX = 0.5;
  const SPEED_SNAP_BONUS = 0.1;
  const OCEANIC_LEVEL = 50;
  const OCEANIC_RATE = 1000;
  const OCEANIC_MULT = 3;
  const PEARLY_MULT = 3;
  const PEARLY_DECAY = 0.5;
  const PEARLY_RATE = 100;
  const UP_DOWN_RATE = 20;
  const UP_DOWN_MAX_M = 100;
  const EELEK_RATE = 5;
  const EELEK_XP = 15;
  const EELEK_KP = 2;
  const ABYSS_DEPTH = 5000;
  const ABYSS_CUT_MS = 60000;
  const LAVA_CUT_CHANCE = 10;
  const LAVA_CUT_MS = 30000;
  const REEF_CAP = 100;
  const SELL_PRICE = 2.5;
  const BASE_MAX_JOKERS = 4;
  const MAX_JOKERS = BASE_MAX_JOKERS;
  const SHOP_RANK_TIER = 12;
  const RANK_MULT_STEP = 0.01;
  const CRIT_BASE_PCT = 1;
  const CRIT_LEVEL_STEP = 10;
  const RESPIRATION_IDS = Object.freeze(['respiration-1', 'respiration-2', 'respiration-3']);
  const FAUCET_CUT_MS = Object.freeze({ common: 1000, uncommon: 2000, schoolar: 3000, rare: 5000, legendary: 8000, krillion: 12000 });
  const VOUCHERS = Object.freeze([
    { id: 'planktonic', price: SHOP_PRICE, name: { en: 'Planktonic', es: 'Planktonic', fr: 'Planktonic' },
      desc: { en: 'Plankton answers go ×1.2 deeper.', es: 'Las respuestas Plankton van ×1,2 más profundo.', fr: 'Les réponses Plancton descendent ×1,2 plus profond.' } },
    { id: 'rarities-knowledge', price: SHOP_PRICE, name: { en: 'Rarities=Knowledge', es: 'Rarities=Knowledge', fr: 'Rarities=Knowledge' },
      desc: { en: 'Answer XP is multiplied by its rarity order (×1 to ×6).', es: 'La XP de la respuesta se multiplica por su orden de rareza (×1 a ×6).', fr: 'L’XP de la réponse est multipliée par son ordre de rareté (×1 à ×6).' } },
    { id: 'treaocean', price: SHOP_PRICE, name: { en: 'Treaocean', es: 'Treaocean', fr: 'Treaocean' },
      desc: { en: '+0.05 Krillibucks every time you sink.', es: '+0,05 Krillibucks cada vez que te hundes.', fr: '+0,05 Krillibucks chaque fois que tu plonges.' } },
    { id: 'faucet-tishark', price: SHOP_PRICE, name: { en: 'FaUcEt Tishark', es: 'FaUcEt Tishark', fr: 'FaUcEt Tishark' },
      desc: { en: 'Rarer answers shorten the Faucet cooldown more (1–12 s).', es: 'Las respuestas más raras acortan más el enfriamiento del Grifo (1–12 s).', fr: 'Les réponses plus rares raccourcissent davantage le délai du Robinet (1–12 s).' } },
    { id: 'interesting-gills', price: SHOP_PRICE, name: { en: 'Interesting Gills', es: 'Interesting Gills', fr: 'Interesting Gills' },
      desc: { en: 'At dive end, +1 Krillibuck for every 5 you hold.', es: 'Al final de la inmersión, +1 Krillibuck por cada 5 que tengas.', fr: 'À la fin de la plongée, +1 Krillibuck pour chaque 5 que tu possèdes.' } },
    { id: 'rank-deep', price: SHOP_PRICE, name: { en: 'Rank=Deep', es: 'Rank=Deep', fr: 'Rank=Deep' },
      desc: { en: 'Depth ×{rank} at your current rank.', es: 'Profundidad ×{rank} en tu rango actual.', fr: 'Profondeur ×{rank} à ton rang actuel.' } },
    { id: 'level-crittingdeeep', price: SHOP_PRICE, name: { en: 'Level=CrittingDeeep', es: 'Level=CrittingDeeep', fr: 'Level=CrittingDeeep' },
      desc: { en: 'Crit chance rises every 10 player levels. Currently: {crit}%.', es: 'La probabilidad de crítico sube cada 10 niveles de jugador. Actualmente: {crit} %.', fr: 'Les chances de critique montent tous les 10 niveaux de joueur. Actuellement : {crit} %.' } },
    { id: 'faucet-corner', price: SHOP_PRICE, name: { en: 'Faucet Corner', es: 'Faucet Corner', fr: 'Faucet Corner' },
      desc: { en: 'When the Faucet is ready, a Faucet Ready corner button opens it.', es: 'Cuando el Grifo esté listo, un botón Grifo listo en la esquina lo abre.', fr: 'Quand le Robinet est prêt, un bouton Robinet prêt dans le coin l’ouvre.' } },
    { id: 'respiration-1', price: SHOP_PRICE, name: { en: 'Respiration I', es: 'Respiration I', fr: 'Respiration I' },
      desc: { en: 'Timer +5 s.', es: 'Tiempo +5 s.', fr: 'Chrono +5 s.' } },
    { id: 'respiration-2', price: SHOP_PRICE, name: { en: 'Respiration II', es: 'Respiration II', fr: 'Respiration II' },
      desc: { en: 'Timer +5 s.', es: 'Tiempo +5 s.', fr: 'Chrono +5 s.' } },
    { id: 'respiration-3', price: SHOP_PRICE, name: { en: 'Respiration III', es: 'Respiration III', fr: 'Respiration III' },
      desc: { en: 'Timer +5 s.', es: 'Tiempo +5 s.', fr: 'Chrono +5 s.' } },
    { id: 'quick-breath', price: 5, name: { en: 'Quick Breath', es: 'Respiro rápido', fr: 'Souffle rapide' },
      desc: { en: 'Timer +3 s.', es: 'Tiempo +3 s.', fr: 'Chrono +3 s.' } },
    { id: 'plankton-pearls', price: 5, name: { en: 'Plankton Pearls', es: 'Perlas de plancton', fr: 'Perles de plancton' },
      desc: { en: '+1 gem for every Plankton answer.', es: '+1 gema por cada respuesta Plankton.', fr: '+1 gemme pour chaque réponse Plancton.' } },
    { id: 'depth-dividend', price: 8, name: { en: 'Depth Dividend', es: 'Dividendo de profundidad', fr: 'Dividende de profondeur' },
      desc: { en: 'At dive end, +1 Krillibuck for every 500 m of depth.', es: 'Al final de la inmersión, +1 Krillibuck por cada 500 m de profundidad.', fr: 'À la fin de la plongée, +1 Krillibuck pour chaque 500 m de profondeur.' } },
    { id: 'deep-knowledge', price: 10, name: { en: 'Deep Knowledge', es: 'Conocimiento profundo', fr: 'Savoir profond' },
      desc: { en: '+15% XP on every answer.', es: '+15 % de XP en cada respuesta.', fr: '+15 % d’XP à chaque réponse.' } },
    { id: 'gem-polisher', price: 12, name: { en: 'Gem Polisher', es: 'Pulidor de gemas', fr: 'Polisseur de gemmes' },
      desc: { en: 'Gems earned at dive end +25%.', es: 'Gemas ganadas al final de la inmersión +25 %.', fr: 'Gemmes gagnées à la fin de la plongée +25 %.' } },
    { id: 'critical-current', price: 15, name: { en: 'Critical Current', es: 'Corriente crítica', fr: 'Courant critique' },
      desc: { en: 'Critical answers go ×1.6 instead of ×1.4, and crit chance +1%.', es: 'Las respuestas críticas van ×1,6 en vez de ×1,4, y probabilidad de crítico +1 %.', fr: 'Les réponses critiques descendent ×1,6 au lieu de ×1,4, et chances de critique +1 %.' } },
    { id: 'speed-tide', price: 8, name: { en: 'Speed Tide', es: 'Marea Veloz', fr: 'Marée Rapide' },
      desc: { en: 'Speed Krillibucks +50%.', es: 'Krillibucks por velocidad +50 %.', fr: 'Krillibucks de vitesse +50 %.' } },
    { id: 'krilli-reroll-surplus', price: 9, name: { en: 'KrilliRerollSurplus', es: 'KrilliRerollSurplus', fr: 'KrilliRerollSurplus' },
      desc: { en: 'Reroll costs 2 less Krillibucks.', es: 'Repetir cuesta 2 Krillibucks menos.', fr: 'Le relance coûte 2 Krillibucks de moins.' } },
    { id: 'krilli-reroll-gluttening', price: 13, name: { en: 'KrilliRerollGluttening', es: 'KrilliRerollGluttening', fr: 'KrilliRerollGluttening' },
      desc: { en: 'Reroll costs another 2 less Krillibucks.', es: 'Repetir cuesta otros 2 Krillibucks menos.', fr: 'Le relance coûte encore 2 Krillibucks de moins.' } },
    { id: 'clear-surfaces', price: 13, name: { en: 'Clear Surfaces', es: 'Superficies Limpias', fr: 'Surfaces Claires' },
      desc: { en: 'All shop prices −25%.', es: 'Todos los precios de la tienda −25 %.', fr: 'Tous les prix de la boutique −25 %.' } },
    { id: 'inflationated-floaties', price: 20, name: { en: 'Inflationated Floaties', es: 'Flotadores Inflados', fr: 'Bouées Gonflées' },
      desc: { en: 'All shop prices −50%. Stacks multiplicatively with Clear Surfaces.', es: 'Todos los precios de la tienda −50 %. Se acumula multiplicativamente con Superficies Limpias.', fr: 'Tous les prix de la boutique −50 %. Se cumule multiplicativement avec Surfaces Claires.' } },
    { id: 'seablack', price: 5, name: { en: 'SeaBlack', es: 'MarNegro', fr: 'MerNoire' },
      desc: { en: 'Does nothing. It is just very, very black.', es: 'No hace nada. Simplemente es muy, muy negro.', fr: 'Ne fait rien. C’est simplement très, très noir.' } },
    { id: 'black-sea', price: 14, name: { en: 'Black Sea', es: 'Mar Negro', fr: 'Mer Noire' },
      desc: { en: '+1 Joker slot (4 → 5).', es: '+1 espacio de comodín (4 → 5).', fr: '+1 emplacement de joker (4 → 5).' } },
    { id: 'deep-tide', price: 8, fx: { depthPct: 0.1 }, name: { en: 'Deep Tide', es: 'Deep Tide', fr: 'Deep Tide' },
      desc: { en: 'Depth +10%.', es: 'Profundidad +10 %.', fr: 'Profondeur +10 %.' } },
    { id: 'xp-current', price: 8, fx: { xpPct: 0.1 }, name: { en: 'XP Current', es: 'XP Current', fr: 'XP Current' },
      desc: { en: 'Answer XP +10%.', es: 'XP de respuesta +10 %.', fr: 'XP des réponses +10 %.' } },
    { id: 'gem-tide', price: 8, fx: { gemPct: 0.1 }, name: { en: 'Gem Tide', es: 'Gem Tide', fr: 'Gem Tide' },
      desc: { en: 'Gems +10%.', es: 'Gemas +10 %.', fr: 'Gemmes +10 %.' } },
    { id: 'crit-lens', price: 10, fx: { critPct: 2 }, name: { en: 'Crit Lens', es: 'Crit Lens', fr: 'Crit Lens' },
      desc: { en: 'Crit chance +2%.', es: 'Probabilidad de crítico +2 %.', fr: 'Chances de critique +2 %.' } },
    { id: 'timer-plus', price: 8, fx: { timerMs: 2000 }, name: { en: 'Timer Plus', es: 'Timer Plus', fr: 'Timer Plus' },
      desc: { en: 'Timer +2 s.', es: 'Tiempo +2 s.', fr: 'Chrono +2 s.' } },
    { id: 'streak-keep', price: 10, fx: { streakPct: 0.1 }, name: { en: 'Streak Keep', es: 'Streak Keep', fr: 'Streak Keep' },
      desc: { en: 'Streak depth +10%.', es: 'Profundidad de racha +10 %.', fr: 'Profondeur de série +10 %.' } },
    { id: 'buck-float', price: 8, fx: { baseBucks: 0.5 }, name: { en: 'Buck Float', es: 'Buck Float', fr: 'Buck Float' },
      desc: { en: '+0.5 Krillibucks at dive end.', es: '+0.5 Krillibucks al final de la inmersión.', fr: '+0.5 Krillibucks à la fin de la plongée.' } },
    { id: 'speed-surge', price: 10, fx: { speedPct: 0.25 }, name: { en: 'Speed Surge', es: 'Speed Surge', fr: 'Speed Surge' },
      desc: { en: 'Speed Krillibucks +25%.', es: 'Krillibucks por velocidad +25 %.', fr: 'Krillibucks de vitesse +25 %.' } },
    { id: 'market-tide', price: 8, fx: { sellPct: 0.25 }, name: { en: 'Market Tide', es: 'Market Tide', fr: 'Market Tide' },
      desc: { en: 'Selling jokers gives +25% Krillibucks.', es: 'Vender comodines da +25 % Krillibucks.', fr: 'Vendre des jokers donne +25 % Krillibucks.' } },
    { id: 'faucet-stream', price: 10, fx: { faucetCutMs: 1000 }, name: { en: 'Faucet Stream', es: 'Faucet Stream', fr: 'Faucet Stream' },
      desc: { en: 'Faucet cooldown −1 s per correct answer.', es: 'Enfriamiento del Grifo −1 s por respuesta correcta.', fr: 'Délai du Robinet −1 s par bonne réponse.' } },
    { id: 'rarity-hunter', price: 12, fx: { rarePct: 0.1 }, name: { en: 'Rarity Hunter', es: 'Rarity Hunter', fr: 'Rarity Hunter' },
      desc: { en: 'Rare+ answers go +10% deeper.', es: 'Las respuestas raras o mejores van +10 % más profundo.', fr: 'Les réponses rares ou mieux descendent +10 % plus profond.' } },
    { id: 'krillion-luck', price: 12, fx: { krillionPct: 0.05 }, name: { en: 'Krillion Luck', es: 'Krillion Luck', fr: 'Krillion Luck' },
      desc: { en: 'One in a Krillion answers go +5% deeper.', es: 'Las respuestas One in a Krillion van +5 % más profundo.', fr: 'Les réponses One in a Krillion descendent +5 % plus profond.' } },
    { id: 'boss-bane', price: 12, fx: { bossPct: 0.15 }, name: { en: 'Boss Bane', es: 'Boss Bane', fr: 'Boss Bane' },
      desc: { en: 'Boss answers go +15% deeper.', es: 'Las respuestas de jefe van +15 % más profundo.', fr: 'Les réponses de boss descendent +15 % plus profond.' } },
    { id: 'reef-growth', price: 12, fx: { reefXpPct: 0.1 }, name: { en: 'Reef Growth', es: 'Reef Growth', fr: 'Reef Growth' },
      desc: { en: 'Reefs Are Good XP +10%.', es: 'XP de Arrecifes Bonitos +10 %.', fr: 'XP de Beaux Récifs +10 %.' } },
    { id: 'pearly-glow', price: 12, fx: { pearlyAdd: 0.5 }, name: { en: 'Pearly Glow', es: 'Pearly Glow', fr: 'Pearly Glow' },
      desc: { en: 'Pearly multiplier +0.5.', es: 'Multiplicador Perlado +0.5.', fr: 'Multiplicateur Nacré +0.5.' } },
    { id: 'ocean-call', price: 12, fx: { oceanicXpPct: 0.1 }, name: { en: 'Ocean Call', es: 'Ocean Call', fr: 'Ocean Call' },
      desc: { en: 'Oceanic XP +10%.', es: 'XP Oceánico +10 %.', fr: 'XP Océanique +10 %.' } },
    { id: 'interest-gills', price: 10, name: { en: 'Interest Gills', es: 'Agallas de Interés', fr: 'Branchies d’Intérêt' },
      desc: { en: 'Interesting Gills pays +1 Krillibuck for every 4 you hold.', es: 'Interesantes Agallas da +1 Krillibuck por cada 4 que tengas.', fr: 'Branchies Intéressantes donne +1 Krillibuck pour chaque 4 possédés.' } },
    { id: 'dividend-plus', price: 10, name: { en: 'Dividend Plus', es: 'Dividendo Plus', fr: 'Dividende Plus' },
      desc: { en: 'Depth Dividend pays +1 Krillibuck for every 400 m.', es: 'Dividendo de profundidad da +1 Krillibuck por cada 400 m.', fr: 'Dividende de profondeur donne +1 Krillibuck tous les 400 m.' } },
    { id: 'friend-fin', price: 10, fx: { friendPct: 0.1 }, name: { en: 'Friend Fin', es: 'Friend Fin', fr: 'Friend Fin' },
      desc: { en: 'Friend bonuses +10%.', es: 'Bonificaciones de amigos +10 %.', fr: 'Bonus d’amis +10 %.' } },
    { id: 'event-chest', price: 8, fx: { chestBucks: 1 }, name: { en: 'Event Chest', es: 'Event Chest', fr: 'Event Chest' },
      desc: { en: 'Chest event +1 Krillibuck.', es: 'Evento de cofre +1 Krillibuck.', fr: 'Événement coffre +1 Krillibuck.' } },
    { id: 'event-whale', price: 8, fx: { whaleKp: 5 }, name: { en: 'Event Whale', es: 'Event Whale', fr: 'Event Whale' },
      desc: { en: 'Whale event +5 KP.', es: 'Evento de ballena +5 KP.', fr: 'Événement baleine +5 KP.' } },
    { id: 'event-urchin', price: 8, fx: { urchinCutMs: 500 }, name: { en: 'Event Urchin', es: 'Event Urchin', fr: 'Event Urchin' },
      desc: { en: 'Urchin timer cut −500 ms.', es: 'Recorte de tiempo de erizo −500 ms.', fr: 'Coupe de chrono d’oursin −500 ms.' } },
    { id: 'boss-kp', price: 10, fx: { bossKp: 1 }, name: { en: 'Boss KP', es: 'Boss KP', fr: 'Boss KP' },
      desc: { en: 'Boss answers +1 KP.', es: 'Respuestas de jefe +1 KP.', fr: 'Réponses de boss +1 KP.' } },
    { id: 'level-breath', price: 10, fx: { levelBreathMs: 1000 }, name: { en: 'Level Breath', es: 'Level Breath', fr: 'Level Breath' },
      desc: { en: 'Timer +1 s per 10 player levels.', es: 'Tiempo +1 s por cada 10 niveles de jugador.', fr: 'Chrono +1 s par 10 niveaux de joueur.' } },
    { id: 'abyss-diver', price: 12, fx: { abyssDepthPct: 0.1 }, name: { en: 'Abyss Diver', es: 'Abyss Diver', fr: 'Abyss Diver' },
      desc: { en: 'Answers from 600 m go +10% deeper.', es: 'Las respuestas desde 600 m van +10 % más profundo.', fr: 'Les réponses depuis 600 m descendent +10 % plus profond.' } },
    { id: 'shallow-start', price: 8, fx: { commonFlat: 50 }, name: { en: 'Shallow Start', es: 'Shallow Start', fr: 'Shallow Start' },
      desc: { en: 'Common answers +50 m depth.', es: 'Respuestas comunes +50 m de profundidad.', fr: 'Réponses communes +50 m de profondeur.' } },
    { id: 'weird-sense', price: 8, fx: { weirdPct: 0.1 }, name: { en: 'Weird Sense', es: 'Weird Sense', fr: 'Weird Sense' },
      desc: { en: 'Unlisted answers +10% depth.', es: 'Respuestas no listadas +10 % de profundidad.', fr: 'Réponses non listées +10 % de profondeur.' } },
    { id: 'crit-wave', price: 12, fx: { critMultAdd: 0.2 }, name: { en: 'Crit Wave', es: 'Crit Wave', fr: 'Crit Wave' },
      desc: { en: 'Crit multiplier +0.2.', es: 'Multiplicador crítico +0.2.', fr: 'Multiplicateur critique +0.2.' } },
    { id: 'bucks-base', price: 8, fx: { baseBucks: 0.2 }, name: { en: 'Bucks Base', es: 'Bucks Base', fr: 'Bucks Base' },
      desc: { en: '+0.2 Krillibucks at dive end.', es: '+0.2 Krillibucks al final de la inmersión.', fr: '+0.2 Krillibucks à la fin de la plongée.' } },
    { id: 'bucks-bonus', price: 12, fx: { dailyBonusPct: 0.25 }, name: { en: 'Bucks Bonus', es: 'Bucks Bonus', fr: 'Bucks Bonus' },
      desc: { en: 'Daily bonus +25%.', es: 'Bonificación diaria +25 %.', fr: 'Bonus quotidien +25 %.' } },
    { id: 'gills-plus', price: 8, fx: { gillsFlat: 1 }, name: { en: 'Gills Plus', es: 'Gills Plus', fr: 'Gills Plus' },
      desc: { en: '+1 gill Krillibuck at dive end.', es: '+1 Krillibuck de agallas al final.', fr: '+1 Krillibuck de branchies à la fin.' } },
    { id: 'kp-tide', price: 15, fx: { kpFlat: 1 }, name: { en: 'KP Tide', es: 'KP Tide', fr: 'KP Tide' },
      desc: { en: 'Correct answers +1 KP.', es: 'Respuestas correctas +1 KP.', fr: 'Réponses correctes +1 KP.' } },
    { id: 'xp-bank', price: 10, fx: { xpBankPct: 0.05 }, name: { en: 'XP Bank', es: 'XP Bank', fr: 'XP Bank' },
      desc: { en: 'Answer XP +5% per 1000 lifetime XP (cap +25%).', es: 'XP de respuesta +5 % por cada 1000 XP totales (máx. +25 %).', fr: 'XP des réponses +5 % par 1000 XP à vie (max +25 %).' } },
    { id: 'gem-bank', price: 10, fx: { gemBankFlat: 1 }, name: { en: 'Gem Bank', es: 'Gem Bank', fr: 'Gem Bank' },
      desc: { en: '+1 gem per 1000 m of best depth.', es: '+1 gema por cada 1000 m de mejor profundidad.', fr: '+1 gemme par 1000 m de meilleure profondeur.' } },
    { id: 'coin-drop', price: 10, fx: { coinDrop: 1 }, name: { en: 'Coin Drop', es: 'Coin Drop', fr: 'Coin Drop' },
      desc: { en: '+1 main-game coins at dive end.', es: '+1 monedas del juego principal al final de la inmersión.', fr: '+1 pièces du jeu principal à la fin de la plongée.' } },
    { id: 'abyss-compass', price: 16, fx: { abyssDepthPct: 0.08 }, name: { en: 'Abyss Compass', es: 'Brújula abisal', fr: 'Boussole des abysses' },
      desc: { en: 'Answers from 600 m go +8% deeper.', es: 'Las respuestas desde 600 m van +8 % más profundo.', fr: 'Les réponses depuis 600 m descendent +8 % plus profond.' } },
    { id: 'streak-anchor', price: 16, fx: { streakPct: 0.08 }, name: { en: 'Streak Anchor', es: 'Ancla de racha', fr: 'Ancre de série' },
      desc: { en: 'Streak depth +8%.', es: 'Profundidad de racha +8 %.', fr: 'Profondeur de série +8 %.' } },
    { id: 'friend-school', price: 14, fx: { friendPct: 0.15 }, name: { en: 'Friend School', es: 'Banco de amigos', fr: 'Banc d’amis' },
      desc: { en: 'Friend bonuses +15%.', es: 'Bonificaciones de amigos +15 %.', fr: 'Bonus d’amis +15 %.' } },
    { id: 'weird-lens', price: 12, fx: { weirdPct: 0.12 }, name: { en: 'Weird Lens', es: 'Lente rara', fr: 'Lentille bizarre' },
      desc: { en: 'Unlisted answers +12% depth.', es: 'Respuestas no listadas +12 % de profundidad.', fr: 'Réponses non listées +12 % de profondeur.' } },
    { id: 'boss-tide', price: 18, fx: { bossPct: 0.2, bossKp: 1 }, name: { en: 'Boss Tide', es: 'Marea de jefes', fr: 'Marée des boss' },
      desc: { en: 'Boss answers +20% deeper and +1 KP.', es: 'Respuestas de jefe +20 % más profundo y +1 KP.', fr: 'Réponses de boss +20 % plus profond et +1 KP.' } },
    { id: 'plankton-bloom', price: 10, fx: { commonFlat: 60 }, name: { en: 'Plankton Bloom', es: 'Floración de plancton', fr: 'Floraison de plancton' },
      desc: { en: 'Plankton answers +60 m depth.', es: 'Respuestas Plancton +60 m de profundidad.', fr: 'Réponses Plancton +60 m de profondeur.' } },
  ]);
  const JOKERS = Object.freeze([
    { id: 'seeping-coins', price: SHOP_PRICE, name: { en: 'Seeping Coins', es: 'Seeping Coins', fr: 'Seeping Coins' },
      desc: { en: 'At dive end, +1 main-game coin per 1 km of depth.', es: 'Al final de la inmersión, +1 moneda del juego principal por cada 1 km de profundidad.', fr: 'À la fin de la plongée, +1 pièce du jeu principal par 1 km de profondeur.' } },
    { id: 'rare-is-good', price: SHOP_PRICE, name: { en: 'Rare is good', es: 'Rare is good', fr: 'Rare is good' },
      desc: { en: 'Rare answers go ×1.25 deeper.', es: 'Las respuestas Rare van ×1,25 más profundo.', fr: 'Les réponses Rare descendent ×1,25 plus profond.' } },
    { id: 'once-in-a-lifetime', price: SHOP_PRICE, name: { en: 'Once in a Lifetime', es: 'Once in a Lifetime', fr: 'Once in a Lifetime' },
      desc: { en: 'When a One in a Krillion answer occurs: +10000 XP, +100 coins, Faucet cooldown −2 s, +10 gems, +100 Krillibucks.', es: 'Cuando ocurre una respuesta One in a Krillion: +10000 XP, +100 monedas, enfriamiento del Grifo −2 s, +10 gemas, +100 Krillibucks.', fr: 'Quand une réponse One in a Krillion survient : +10000 XP, +100 pièces, délai du Robinet −2 s, +10 gemmes, +100 Krillibucks.' } },
    { id: 'detailed-ocean', price: SHOP_PRICE, name: { en: 'Detailed Ocean', es: 'Detailed Ocean', fr: 'Detailed Ocean' },
      desc: { en: 'Deeper dives reveal more scene critters.', es: 'Cuanto más profundo, más criaturas de la escena se ven.', fr: 'Plus la plongée est profonde, plus de créatures de la scène apparaissent.' } },
    { id: 'gem-collector', price: 8, name: { en: 'Gem Collector', es: 'Coleccionista de gemas', fr: 'Collectionneur de gemmes' },
      desc: { en: 'At dive end, +2 gems for every correct answer.', es: 'Al final de la inmersión, +2 gemas por cada respuesta correcta.', fr: 'À la fin de la plongée, +2 gemmes par réponse correcte.' } },
    { id: 'lucky-fin', price: 10, name: { en: 'Lucky Fin', es: 'Aleta afortunada', fr: 'Nageoire chanceuse' },
      desc: { en: 'Crit chance +1%.', es: 'Probabilidad de crítico +1 %.', fr: 'Chances de critique +1 %.' } },
    { id: 'deep-diver', price: 12, name: { en: 'Deep Diver', es: 'Buceador profundo', fr: 'Plongeur profond' },
      desc: { en: 'Answers worth 150 m or more go +15% deeper.', es: 'Las respuestas de 150 m o más van +15 % más profundo.', fr: 'Les réponses de 150 m ou plus descendent 15 % plus profond.' } },
    { id: 'steady-breath', price: 15, name: { en: 'Steady Breath', es: 'Respiración firme', fr: 'Souffle régulier' },
      desc: { en: 'Each correct answer adds +0.5 s to the timer, with the bonus capped at the dive’s base timer + bonuses.', es: 'Cada respuesta correcta suma +0,5 s al tiempo, con la bonificación limitada al tiempo base de la inmersión + bonificaciones.', fr: 'Chaque réponse correcte ajoute +0,5 s au chrono, avec le bonus plafonné au temps de base de la plongée + bonus.' } },
    { id: 'quick-fin', price: 12, name: { en: 'Quick Fin', es: 'Aleta Rápida', fr: 'Nageoire Vive' },
      desc: { en: 'Speed Krillibucks ×2.', es: 'Krillibucks por velocidad ×2.', fr: 'Krillibucks de vitesse ×2.' } },
    { id: 'snap-jaw', price: 10, name: { en: 'Snap Jaw', es: 'Mandíbula Veloz', fr: 'Mâchoire Vive' },
      desc: { en: 'Answer with at least half the timer left for +0.1 speed Krillibucks.', es: 'Responde con al menos la mitad del tiempo restante para +0,1 Krillibucks de velocidad.', fr: 'Réponds avec au moins la moitié du chrono restant pour +0,1 Krillibuck de vitesse.' } },
    { id: 'tidal-fin', price: 12, rarity: 'rare', fx: { depthPct: 0.12 }, name: { en: 'Tidal Fin', es: 'Tidal Fin', fr: 'Tidal Fin' },
      desc: { en: 'Depth +12%.', es: 'Profundidad +12 %.', fr: 'Profondeur +12 %.' } },
    { id: 'xp-otter', price: 10, rarity: 'uncommon', fx: { xpPct: 0.12 }, name: { en: 'XP Otter', es: 'XP Otter', fr: 'XP Otter' },
      desc: { en: 'Answer XP +12%.', es: 'XP de respuesta +12 %.', fr: 'XP des réponses +12 %.' } },
    { id: 'gem-crab', price: 10, rarity: 'uncommon', fx: { gemPct: 0.15 }, name: { en: 'Gem Crab', es: 'Gem Crab', fr: 'Gem Crab' },
      desc: { en: 'Gems +15%.', es: 'Gemas +15 %.', fr: 'Gemmes +15 %.' } },
    { id: 'crit-eel', price: 12, rarity: 'rare', fx: { critPct: 2 }, name: { en: 'Crit Eel', es: 'Crit Eel', fr: 'Crit Eel' },
      desc: { en: 'Crit chance +2%.', es: 'Probabilidad de crítico +2 %.', fr: 'Chances de critique +2 %.' } },
    { id: 'swift-shrimp', price: 10, rarity: 'uncommon', fx: { speedPct: 0.3 }, name: { en: 'Swift Shrimp', es: 'Swift Shrimp', fr: 'Swift Shrimp' },
      desc: { en: 'Speed Krillibucks +30%.', es: 'Krillibucks por velocidad +30 %.', fr: 'Krillibucks de vitesse +30 %.' } },
    { id: 'calm-turtle', price: 5, rarity: 'common', fx: { timerMs: 1500 }, name: { en: 'Calm Turtle', es: 'Calm Turtle', fr: 'Calm Turtle' },
      desc: { en: 'Timer +1.5 s.', es: 'Tiempo +1.5 s.', fr: 'Chrono +1.5 s.' } },
    { id: 'boss-barracuda', price: 12, rarity: 'rare', fx: { bossPct: 0.2 }, name: { en: 'Boss Barracuda', es: 'Boss Barracuda', fr: 'Boss Barracuda' },
      desc: { en: 'Boss answers go +20% deeper.', es: 'Las respuestas de jefe van +20 % más profundo.', fr: 'Les réponses de boss descendent +20 % plus profond.' } },
    { id: 'abyss-angler', price: 12, rarity: 'rare', fx: { abyssDepthPct: 0.18 }, name: { en: 'Abyss Angler', es: 'Abyss Angler', fr: 'Abyss Angler' },
      desc: { en: 'Answers from 600 m go +18% deeper.', es: 'Las respuestas desde 600 m van +18 % más profundo.', fr: 'Les réponses depuis 600 m descendent +18 % plus profond.' } },
    { id: 'krillion-kraken', price: 20, rarity: 'legendary', fx: { krillionPct: 0.12 }, name: { en: 'Krillion Kraken', es: 'Krillion Kraken', fr: 'Krillion Kraken' },
      desc: { en: 'One in a Krillion answers go +12% deeper.', es: 'Las respuestas One in a Krillion van +12 % más profundo.', fr: 'Les réponses One in a Krillion descendent +12 % plus profond.' } },
    { id: 'rare-ray', price: 10, rarity: 'uncommon', fx: { rarePct: 0.12 }, name: { en: 'Rare Ray', es: 'Rare Ray', fr: 'Rare Ray' },
      desc: { en: 'Rare+ answers go +12% deeper.', es: 'Las respuestas raras o mejores van +12 % más profundo.', fr: 'Les réponses rares ou mieux descendent +12 % plus profond.' } },
    { id: 'weird-worm', price: 5, rarity: 'common', fx: { weirdPct: 0.15 }, name: { en: 'Weird Worm', es: 'Weird Worm', fr: 'Weird Worm' },
      desc: { en: 'Unlisted answers +15% depth.', es: 'Respuestas no listadas +15 % de profundidad.', fr: 'Réponses non listées +15 % de profondeur.' } },
    { id: 'streak-seal', price: 12, rarity: 'rare', fx: { streakPct: 0.12 }, name: { en: 'Streak Seal', es: 'Streak Seal', fr: 'Streak Seal' },
      desc: { en: 'Streak depth +12%.', es: 'Profundidad de racha +12 %.', fr: 'Profondeur de série +12 %.' } },
    { id: 'crit-marlin', price: 20, rarity: 'legendary', fx: { critMultAdd: 0.4 }, name: { en: 'Crit Marlin', es: 'Crit Marlin', fr: 'Crit Marlin' },
      desc: { en: 'Crit multiplier +0.4.', es: 'Multiplicador crítico +0.4.', fr: 'Multiplicateur critique +0.4.' } },
    { id: 'pearly-oyster', price: 20, rarity: 'legendary', fx: { pearlyAdd: 1 }, name: { en: 'Pearly Oyster', es: 'Pearly Oyster', fr: 'Pearly Oyster' },
      desc: { en: 'Pearly multiplier +1.', es: 'Multiplicador Perlado +1.', fr: 'Multiplicateur Nacré +1.' } },
    { id: 'ocean-whale', price: 12, rarity: 'rare', fx: { oceanicXpPct: 0.2 }, name: { en: 'Ocean Whale', es: 'Ocean Whale', fr: 'Ocean Whale' },
      desc: { en: 'Oceanic XP +20%.', es: 'XP Oceánico +20 %.', fr: 'XP Océanique +20 %.' } },
    { id: 'reef-tang', price: 10, rarity: 'uncommon', fx: { reefXpPct: 0.15 }, name: { en: 'Reef Tang', es: 'Reef Tang', fr: 'Reef Tang' },
      desc: { en: 'Reefs Are Good XP +15%.', es: 'XP de Arrecifes Bonitos +15 %.', fr: 'XP de Beaux Récifs +15 %.' } },
    { id: 'coin-clown', price: 10, rarity: 'uncommon', fx: { coinDrop: 2 }, name: { en: 'Coin Clown', es: 'Coin Clown', fr: 'Coin Clown' },
      desc: { en: '+2 main-game coins at dive end.', es: '+2 monedas del juego principal al final de la inmersión.', fr: '+2 pièces du jeu principal à la fin de la plongée.' } },
    { id: 'chest-urchin', price: 5, rarity: 'common', fx: { chestBucks: 1 }, name: { en: 'Chest Urchin', es: 'Chest Urchin', fr: 'Chest Urchin' },
      desc: { en: 'Chest event +1 Krillibuck.', es: 'Evento de cofre +1 Krillibuck.', fr: 'Événement coffre +1 Krillibuck.' } },
    { id: 'whale-song', price: 10, rarity: 'uncommon', fx: { whaleKp: 5 }, name: { en: 'Whale Song', es: 'Whale Song', fr: 'Whale Song' },
      desc: { en: 'Whale event +5 KP.', es: 'Evento de ballena +5 KP.', fr: 'Événement baleine +5 KP.' } },
    { id: 'urchin-shell', price: 5, rarity: 'common', fx: { urchinCutMs: 800 }, name: { en: 'Urchin Shell', es: 'Urchin Shell', fr: 'Urchin Shell' },
      desc: { en: 'Urchin timer cut −800 ms.', es: 'Recorte de tiempo de erizo −800 ms.', fr: 'Coupe de chrono d’oursin −800 ms.' } },
    { id: 'boss-crown', price: 12, rarity: 'rare', fx: { bossKp: 2 }, name: { en: 'Boss Crown', es: 'Boss Crown', fr: 'Boss Crown' },
      desc: { en: 'Boss answers +2 KP.', es: 'Respuestas de jefe +2 KP.', fr: 'Réponses de boss +2 KP.' } },
    { id: 'level-lantern', price: 10, rarity: 'uncommon', fx: { levelBreathMs: 500 }, name: { en: 'Level Lantern', es: 'Level Lantern', fr: 'Level Lantern' },
      desc: { en: 'Timer +0.5 s per 10 player levels.', es: 'Tiempo +0.5 s por cada 10 niveles de jugador.', fr: 'Chrono +0.5 s par 10 niveaux de joueur.' } },
    { id: 'common-clown', price: 5, rarity: 'common', fx: { commonFlat: 40 }, name: { en: 'Common Clown', es: 'Common Clown', fr: 'Common Clown' },
      desc: { en: 'Common answers +40 m depth.', es: 'Respuestas comunes +40 m de profundidad.', fr: 'Réponses communes +40 m de profondeur.' } },
    { id: 'buck-barnacle', price: 5, rarity: 'common', fx: { baseBucks: 0.5 }, name: { en: 'Buck Barnacle', es: 'Buck Barnacle', fr: 'Buck Barnacle' },
      desc: { en: '+0.5 Krillibucks at dive end.', es: '+0.5 Krillibucks al final de la inmersión.', fr: '+0.5 Krillibucks à la fin de la plongée.' } },
    { id: 'daily-dolphin', price: 12, rarity: 'rare', fx: { dailyBonusPct: 0.2 }, name: { en: 'Daily Dolphin', es: 'Daily Dolphin', fr: 'Daily Dolphin' },
      desc: { en: 'Daily bonus +20%.', es: 'Bonificación diaria +20 %.', fr: 'Bonus quotidien +20 %.' } },
    { id: 'gill-goby', price: 10, rarity: 'uncommon', fx: { gillsFlat: 1 }, name: { en: 'Gill Goby', es: 'Gill Goby', fr: 'Gill Goby' },
      desc: { en: '+1 gill Krillibuck at dive end.', es: '+1 Krillibuck de agallas al final.', fr: '+1 Krillibuck de branchies à la fin.' } },
    { id: 'kp-star', price: 20, rarity: 'legendary', fx: { kpFlat: 1 }, name: { en: 'KP Star', es: 'KP Star', fr: 'KP Star' },
      desc: { en: 'Correct answers +1 KP.', es: 'Respuestas correctas +1 KP.', fr: 'Réponses correctes +1 KP.' } },
    { id: 'xp-tide', price: 12, rarity: 'rare', fx: { xpBankPct: 0.05 }, name: { en: 'XP Tide', es: 'XP Tide', fr: 'XP Tide' },
      desc: { en: 'Answer XP +5% per 1000 lifetime XP (cap +25%).', es: 'XP de respuesta +5 % por cada 1000 XP totales (máx. +25 %).', fr: 'XP des réponses +5 % par 1000 XP à vie (max +25 %).' } },
    { id: 'gem-bankfish', price: 10, rarity: 'uncommon', fx: { gemBankFlat: 1 }, name: { en: 'Gem Bankfish', es: 'Gem Bankfish', fr: 'Gem Bankfish' },
      desc: { en: '+1 gem per 1000 m of best depth.', es: '+1 gema por cada 1000 m de mejor profundidad.', fr: '+1 gemme par 1000 m de meilleure profondeur.' } },
    { id: 'faucet-fish', price: 5, rarity: 'common', fx: { faucetCutMs: 1000 }, name: { en: 'Faucet Fish', es: 'Faucet Fish', fr: 'Faucet Fish' },
      desc: { en: 'Faucet cooldown −1 s per correct answer.', es: 'Enfriamiento del Grifo −1 s por respuesta correcta.', fr: 'Délai du Robinet −1 s par bonne réponse.' } },
    { id: 'market-shark', price: 10, rarity: 'uncommon', fx: { sellPct: 0.25 }, name: { en: 'Market Shark', es: 'Market Shark', fr: 'Market Shark' },
      desc: { en: 'Selling jokers gives +25% Krillibucks.', es: 'Vender comodines da +25 % Krillibucks.', fr: 'Vendre des jokers donne +25 % Krillibucks.' } },
    { id: 'friend-otter', price: 12, rarity: 'rare', fx: { friendPct: 0.15 }, name: { en: 'Friend Otter', es: 'Friend Otter', fr: 'Friend Otter' },
      desc: { en: 'Friend bonuses +15%.', es: 'Bonificaciones de amigos +15 %.', fr: 'Bonus d’amis +15 %.' } },
    { id: 'deep-dolphin', price: 10, rarity: 'uncommon', fx: { depthPct: 0.08 }, name: { en: 'Deep Dolphin', es: 'Deep Dolphin', fr: 'Deep Dolphin' },
      desc: { en: 'Depth +8%.', es: 'Profundidad +8 %.', fr: 'Profondeur +8 %.' } },
    { id: 'crit-puffer', price: 10, rarity: 'uncommon', fx: { critPct: 1 }, name: { en: 'Crit Puffer', es: 'Crit Puffer', fr: 'Crit Puffer' },
      desc: { en: 'Crit chance +1%.', es: 'Probabilidad de crítico +1 %.', fr: 'Chances de critique +1 %.' } },
    { id: 'speed-squid', price: 12, rarity: 'rare', fx: { speedPct: 0.4 }, name: { en: 'Speed Squid', es: 'Speed Squid', fr: 'Speed Squid' },
      desc: { en: 'Speed Krillibucks +40%.', es: 'Krillibucks por velocidad +40 %.', fr: 'Krillibucks de vitesse +40 %.' } },
    { id: 'timer-whale', price: 12, rarity: 'rare', fx: { timerMs: 2500 }, name: { en: 'Timer Whale', es: 'Timer Whale', fr: 'Timer Whale' },
      desc: { en: 'Timer +2.5 s.', es: 'Tiempo +2.5 s.', fr: 'Chrono +2.5 s.' } },
    { id: 'xp-clownfish', price: 5, rarity: 'common', fx: { xpPct: 0.08 }, name: { en: 'XP Clownfish', es: 'XP Clownfish', fr: 'XP Clownfish' },
      desc: { en: 'Answer XP +8%.', es: 'XP de respuesta +8 %.', fr: 'XP des réponses +8 %.' } },
    { id: 'gem-urchin', price: 5, rarity: 'common', fx: { gemPct: 0.08 }, name: { en: 'Gem Urchin', es: 'Gem Urchin', fr: 'Gem Urchin' },
      desc: { en: 'Gems +8%.', es: 'Gemas +8 %.', fr: 'Gemmes +8 %.' } },
    { id: 'boss-orca', price: 20, rarity: 'legendary', fx: { bossPct: 0.3 }, name: { en: 'Boss Orca', es: 'Boss Orca', fr: 'Boss Orca' },
      desc: { en: 'Boss answers go +30% deeper.', es: 'Las respuestas de jefe van +30 % más profundo.', fr: 'Les réponses de boss descendent +30 % plus profond.' } },
    { id: 'streak-star', price: 10, rarity: 'uncommon', fx: { streakPct: 0.08 }, name: { en: 'Streak Star', es: 'Streak Star', fr: 'Streak Star' },
      desc: { en: 'Streak depth +8%.', es: 'Profundidad de racha +8 %.', fr: 'Profondeur de série +8 %.' } },
    { id: 'abyss-viper', price: 12, rarity: 'rare', fx: { abyssDepthPct: 0.12 }, name: { en: 'Abyss Viper', es: 'Abyss Viper', fr: 'Abyss Viper' },
      desc: { en: 'Answers from 600 m go +12% deeper.', es: 'Las respuestas desde 600 m van +12 % más profundo.', fr: 'Les réponses depuis 600 m descendent +12 % plus profond.' } },
    { id: 'rare-eel', price: 12, rarity: 'rare', fx: { rarePct: 0.08 }, name: { en: 'Rare Eel', es: 'Rare Eel', fr: 'Rare Eel' },
      desc: { en: 'Rare+ answers go +8% deeper.', es: 'Las respuestas raras o mejores van +8 % más profundo.', fr: 'Les réponses rares ou mieux descendent +8 % plus profond.' } },
    { id: 'krillion-lobster', price: 12, rarity: 'rare', fx: { krillionPct: 0.06 }, name: { en: 'Krillion Lobster', es: 'Krillion Lobster', fr: 'Krillion Lobster' },
      desc: { en: 'One in a Krillion answers go +6% deeper.', es: 'Las respuestas One in a Krillion van +6 % más profundo.', fr: 'Les réponses One in a Krillion descendent +6 % plus profond.' } },
    { id: 'weird-octopus', price: 10, rarity: 'uncommon', fx: { weirdPct: 0.1 }, name: { en: 'Weird Octopus', es: 'Weird Octopus', fr: 'Weird Octopus' },
      desc: { en: 'Unlisted answers +10% depth.', es: 'Respuestas no listadas +10 % de profundidad.', fr: 'Réponses non listées +10 % de profondeur.' } },
    { id: 'crit-ray', price: 10, rarity: 'uncommon', fx: { critMultAdd: 0.2 }, name: { en: 'Crit Ray', es: 'Crit Ray', fr: 'Crit Ray' },
      desc: { en: 'Crit multiplier +0.2.', es: 'Multiplicador crítico +0.2.', fr: 'Multiplicateur critique +0.2.' } },
    { id: 'pearly-shell', price: 12, rarity: 'rare', fx: { pearlyAdd: 0.5 }, name: { en: 'Pearly Shell', es: 'Pearly Shell', fr: 'Pearly Shell' },
      desc: { en: 'Pearly multiplier +0.5.', es: 'Multiplicador Perlado +0.5.', fr: 'Multiplicateur Nacré +0.5.' } },
    { id: 'ocean-turtle', price: 10, rarity: 'uncommon', fx: { oceanicXpPct: 0.1 }, name: { en: 'Ocean Turtle', es: 'Ocean Turtle', fr: 'Ocean Turtle' },
      desc: { en: 'Oceanic XP +10%.', es: 'XP Oceánico +10 %.', fr: 'XP Océanique +10 %.' } },
    { id: 'coin-manta', price: 12, rarity: 'rare', fx: { coinDrop: 4 }, name: { en: 'Coin Manta', es: 'Coin Manta', fr: 'Coin Manta' },
      desc: { en: '+4 main-game coins at dive end.', es: '+4 monedas del juego principal al final de la inmersión.', fr: '+4 pièces du jeu principal à la fin de la plongée.' } },
    { id: 'daily-seal', price: 10, rarity: 'uncommon', fx: { dailyBonusPct: 0.1 }, name: { en: 'Daily Seal', es: 'Daily Seal', fr: 'Daily Seal' },
      desc: { en: 'Daily bonus +10%.', es: 'Bonificación diaria +10 %.', fr: 'Bonus quotidien +10 %.' } },
    { id: 'all-rounder', price: 20, rarity: 'legendary', fx: { depthPct: 0.1, xpPct: 0.1, gemPct: 0.1 }, name: { en: 'All-Rounder', es: 'All-Rounder', fr: 'All-Rounder' },
      desc: { en: 'Depth +10%. Answer XP +10%. Gems +10%.', es: 'Profundidad +10 %. XP de respuesta +10 %. Gemas +10 %.', fr: 'Profondeur +10 %. XP des réponses +10 %. Gemmes +10 %.' } },
  ]);
  const VOUCHER_BY_ID = {};
  for (const v of VOUCHERS) VOUCHER_BY_ID[v.id] = v;
  const JOKER_BY_ID = {};
  for (const j of JOKERS) JOKER_BY_ID[j.id] = j;
  const rankMultFor = (tier) => {
    const t = Math.max(1, Math.floor(Number(tier) || 1));
    return Math.round((1 + (t - 1) * RANK_MULT_STEP) * 100) / 100;
  };
  const critPctFor = (playerLevel) => Math.min(100, CRIT_BASE_PCT + Math.floor(Math.max(0, Number(playerLevel) || 0) / CRIT_LEVEL_STEP));
  const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
  const halfCount = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER / 100 && Math.abs(Math.round(v * 100) - v * 100) < 1e-7;
  const respirationNext = (owned) => {
    for (const id of RESPIRATION_IDS) if (!owned.includes(id)) return id;
    return null;
  };
  const maxJokersFor = (state) => BASE_MAX_JOKERS + ((state && Array.isArray(state.vouchers) && state.vouchers.includes('black-sea')) ? 1 : 0);
  const shopDiscountMult = (state) => {
    const v = state && Array.isArray(state.vouchers) ? state.vouchers : [];
    let mult = 1;
    if (v.includes('clear-surfaces')) mult *= 0.75;
    if (v.includes('inflationated-floaties')) mult *= 0.5;
    return mult;
  };
  const shopPriceFor = (state, base) => {
    const b = Number(base) || 0;
    return Math.max(1, Math.floor(b * shopDiscountMult(state) + 1e-9));
  };
  const rerollCost = (state) => {
    const v = state && Array.isArray(state.vouchers) ? state.vouchers : [];
    const n = Math.max(0, Math.floor(Number(state && state.shopRerolls) || 0));
    let cost = SHOP_REROLL_BASE + n * SHOP_REROLL_STEP;
    if (v.includes('krilli-reroll-surplus')) cost -= 2;
    if (v.includes('krilli-reroll-gluttening')) cost -= 2;
    cost = Math.max(0, cost);
    return Math.max(0, Math.floor(cost * shopDiscountMult(state) + 1e-9));
  };
  const availableVoucherIds = (owned) => {
    const nextRespiration = respirationNext(owned);
    return VOUCHERS.map((v) => v.id).filter((id) => {
      if (owned.includes(id)) return false;
      if (RESPIRATION_IDS.includes(id)) return id === nextRespiration;
      return true;
    });
  };
  const JOKER_RARITIES = Object.freeze({
    common: Object.freeze({ id: 'common', weight: 60, priceMult: 1, color: '#9fb7c7' }),
    uncommon: Object.freeze({ id: 'uncommon', weight: 25, priceMult: 1.35, color: '#5fd18b' }),
    rare: Object.freeze({ id: 'rare', weight: 12, priceMult: 1.8, color: '#67a9ff' }),
    legendary: Object.freeze({ id: 'legendary', weight: 3, priceMult: 2.5, color: '#ffb347' })
  });
  const jokerRarityOf = (row) => (row && JOKER_RARITIES[row.rarity] ? row.rarity : 'common');
  const jokerLevelFor = (state, id) => {
    const n = state && state.jokerLevels && Number(state.jokerLevels[id]);
    return Number.isSafeInteger(n) && n >= 1 && n <= 5 ? n : 1;
  };
  const jokerLevelMult = (level) => 1 + (Math.max(1, Math.min(5, Number(level) || 1)) - 1) * 0.25;
  const voucherFxFor = (state) => {
    const out = {};
    const owned = state && Array.isArray(state.vouchers) ? state.vouchers : [];
    for (const id of owned) {
      const row = VOUCHER_BY_ID[id];
      if (row && row.fx) for (const k of Object.keys(row.fx)) out[k] = (out[k] || 0) + Number(row.fx[k] || 0);
      if (id === 'interest-gills') out.gillsDiv = 4;
      if (id === 'dividend-plus') out.dividendDiv = 400;
    }
    return out;
  };
  const jokerFxFor = (state) => {
    const out = {};
    const owned = state && Array.isArray(state.jokers) ? state.jokers : [];
    for (const id of owned) {
      const row = JOKER_BY_ID[id];
      if (!row || !row.fx) continue;
      const mult = jokerLevelMult(jokerLevelFor(state, id));
      for (const k of Object.keys(row.fx)) out[k] = (out[k] || 0) + Number(row.fx[k] || 0) * mult;
    }
    return out;
  };
  const fxFor = (state) => {
    const out = voucherFxFor(state);
    const j = jokerFxFor(state);
    for (const k of Object.keys(j)) out[k] = (out[k] || 0) + j[k];
    const sk = skillFxFor(state);
    for (const k of Object.keys(sk)) out[k] = (out[k] || 0) + sk[k];
    return out;
  };
  const rarityOrder = (seed, ids) => {
    const rand = lcg(hashDate(seed));
    const pool = ids.slice();
    const out = [];
    while (pool.length) {
      let total = 0;
      for (const id of pool) total += JOKER_RARITIES[jokerRarityOf(JOKER_BY_ID[id])].weight;
      let roll = rand() * total;
      let pick = pool.length - 1;
      for (let i = 0; i < pool.length; i += 1) {
        roll -= JOKER_RARITIES[jokerRarityOf(JOKER_BY_ID[pool[i]])].weight;
        if (roll < 0) { pick = i; break; }
      }
      out.push(pool[pick]);
      pool.splice(pick, 1);
    }
    return out;
  };
  const shopDesc = (row, opts) => {
    const locale = LOCALES.includes(opts && opts.locale) ? opts.locale : 'en';
    const rank = rankMultFor(opts && opts.rankTier).toFixed(2);
    const crit = critPctFor(opts && opts.playerLevel);
    return String(label(row.desc, locale)).replace('{rank}', rank).replace('{crit}', String(crit));
  };
  const shopOffersFor = (rawState, today, milestone, opts) => {
    const state = normalize(rawState);
    const options = opts || {};
    const locale = LOCALES.includes(options.locale) ? options.locale : 'en';
    const ownedVouchers = state.vouchers.slice();
    const ownedJokers = state.jokers.slice();
    const vouchers = availableVoucherIds(ownedVouchers);
    const jokers = JOKERS.map((j) => j.id).filter((id) => !ownedJokers.includes(id));
    const balatroShop = state.mode === 'balatro';
    const rerolls = balatroShop ? Math.max(0, Math.floor(Number(state.shopRerolls) || 0)) : 0;
    const seedBase = 'krillion-shop|' + String(today || '') + '|' + String(state.dive) + '|' + String(milestone || 0);
    const priority = (salt, arr) => {
      const rand = lcg(hashDate(seedBase + '|' + salt));
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rand() * (i + 1));
        const t = out[i]; out[i] = out[j]; out[j] = t;
      }
      return out;
    };
    const voucherOrder = priority('vouchers', VOUCHERS.map((v) => v.id)).filter((id) => vouchers.includes(id));
    const jokerOrder = balatroShop
      ? rarityOrder(seedBase + '|jokers|r' + String(rerolls), JOKERS.map((j) => j.id)).filter((id) => jokers.includes(id))
      : priority('jokers', JOKERS.map((j) => j.id)).filter((id) => jokers.includes(id));
    const jokerRoll = lcg(hashDate(seedBase + '|joker-roll'))();
    const rollJoker = jokerRoll < 0.30;
    const chosen = [];
    const pushOffer = (kind, id) => {
      const row = kind === 'voucher' ? VOUCHER_BY_ID[id] : JOKER_BY_ID[id];
      const base = Number(row.price) || 0;
      const price = shopPriceFor(state, base);
      const offer = { kind: kind, id: id, name: label(row.name, locale), desc: shopDesc(row, options), price: price, basePrice: base, owned: false };
      if (kind === 'joker') {
        offer.rarity = jokerRarityOf(row);
        offer.level = jokerLevelFor(state, id);
        offer.levelMult = jokerLevelMult(offer.level);
      }
      chosen.push(offer);
    };
    if (balatroShop) {
      if (voucherOrder.length > 0) pushOffer('voucher', voucherOrder[0]);
      for (let i = 0; i < 2 && i < jokerOrder.length; i += 1) pushOffer('joker', jokerOrder[i]);
      while (chosen.length < 3 && voucherOrder.length > chosen.filter((o) => o.kind === 'voucher').length) {
        const used = chosen.filter((o) => o.kind === 'voucher').length;
        pushOffer('voucher', voucherOrder[used]);
      }
    } else {
      if (voucherOrder.length > 0) pushOffer('voucher', voucherOrder[0]);
      if (jokerOrder.length > 0) pushOffer('joker', jokerOrder[0]);
      const thirdKind = rollJoker
        ? (jokerOrder.length > 1 ? 'joker' : (voucherOrder.length > 1 ? 'voucher' : ''))
        : (voucherOrder.length > 1 ? 'voucher' : (jokerOrder.length > 1 ? 'joker' : ''));
      if (thirdKind === 'voucher') pushOffer('voucher', voucherOrder[1]);
      else if (thirdKind === 'joker') pushOffer('joker', jokerOrder[1]);
    }
    const cap = maxJokersFor(state);
    /* v19-79 daily offer: the first shop of the day (milestone 5) carries one
       deterministic half-price item.  The index comes from the date alone, so
       every device and every reload shows the same deal. */
    const dailyIndex = milestone === DAILY_DEAL_MILESTONE && chosen.length > 0
      ? (hashDate('daily-offer|' + String(today || '')) % chosen.length)
      : -1;
    return chosen.map((offer, index) => {
      const full = offer.kind === 'joker' && ownedJokers.length >= cap;
      const daily = index === dailyIndex;
      const price = daily ? round2(offer.price * (1 - DAILY_DEAL_PCT / 100)) : offer.price;
      const poor = round2(state.bucks) < price;
      return Object.assign({}, offer, {
        price: price, daily: daily, dailyBase: daily ? offer.price : 0,
        owned: false,
        buyable: !full && !poor,
        reason: full ? 'jokers-full' : poor ? 'not-enough-bucks' : ''
      });
    });
  };
  const shopMilestones = (dayPrompts) => {
    const out = [];
    for (let m = 5; m <= (Number(dayPrompts) || 0); m += 5) out.push(m);
    return out;
  };
  const dailyDealBought = (state, today, offer) => {
    if (!offer || offer.daily !== true) return null;
    const pack2 = normalizeDivePack2(state.divePack2);
    pack2.daily.date = today;
    pack2.daily.bought = Math.min(1000000000, pack2.daily.bought + 1);
    return normalizeDivePack2(pack2);
  };
  const buyVoucher = (rawState, id, now, opts) => {
    const options = opts || {};
    const state = normalize(rawState);
    const today = dayKey(now);
    const fresh = state.date !== today;
    if (fresh) return { ok: false, reason: 'no shop today' };
    if (!VOUCHER_BY_ID[id]) return { ok: false, reason: 'no such voucher' };
    const rankTier = Math.max(1, Math.floor(Number(options.rankTier) || 1));
    if (rankTier < SHOP_RANK_TIER) return { ok: false, reason: 'shop locked' };
    if (state.mode === 'classic') return { ok: false, reason: 'shop locked' };
    if (state.vouchers.includes(id)) return { ok: false, reason: 'already owned' };
    const milestone = shopMilestones(dayPromptsFor(state, levelFor(state.lifetime.kp))).find((m) => Object.keys(state.answered).length === m && !state.shopSeen.includes(m));
    if (!milestone) return { ok: false, reason: 'no shop open' };
    if (RESPIRATION_IDS.includes(id) && respirationNext(state.vouchers) !== id) return { ok: false, reason: 'buy Respiration in order' };
    const offer = shopOffersFor(state, today, milestone, options).find((o) => o.kind === 'voucher' && o.id === id);
    if (!offer) return { ok: false, reason: 'not in this shop' };
    if (round2(state.bucks) < offer.price) return { ok: false, reason: 'not enough Krillibucks' };
    const next = Object.assign({}, state, { vouchers: state.vouchers.concat(id), bucks: round2(state.bucks - offer.price) });
    const dailyPack = dailyDealBought(state, today, offer);
    if (dailyPack) next.divePack2 = dailyPack;
    return { ok: true, voucherId: id, price: offer.price, daily: offer.daily === true, patch: next };
  };
  const buyJoker = (rawState, id, now, opts) => {
    const options = opts || {};
    const state = normalize(rawState);
    const today = dayKey(now);
    if (state.date !== today) return { ok: false, reason: 'no shop today' };
    if (!JOKER_BY_ID[id]) return { ok: false, reason: 'no such joker' };
    const rankTier = Math.max(1, Math.floor(Number(options.rankTier) || 1));
    if (rankTier < SHOP_RANK_TIER) return { ok: false, reason: 'shop locked' };
    if (state.mode === 'classic') return { ok: false, reason: 'shop locked' };
    if (state.jokers.includes(id)) return { ok: false, reason: 'already owned' };
    if (state.jokers.length >= maxJokersFor(state)) return { ok: false, reason: 'jokers full' };
    const milestone = shopMilestones(dayPromptsFor(state, levelFor(state.lifetime.kp))).find((m) => Object.keys(state.answered).length === m && !state.shopSeen.includes(m));
    if (!milestone) return { ok: false, reason: 'no shop open' };
    const offer = shopOffersFor(state, today, milestone, options).find((o) => o.kind === 'joker' && o.id === id);
    if (!offer) return { ok: false, reason: 'not in this shop' };
    if (round2(state.bucks) < offer.price) return { ok: false, reason: 'not enough Krillibucks' };
    const next = Object.assign({}, state, { jokers: state.jokers.concat(id), bucks: round2(state.bucks - offer.price) });
    const dailyPack = dailyDealBought(state, today, offer);
    if (dailyPack) next.divePack2 = dailyPack;
    return { ok: true, jokerId: id, price: offer.price, daily: offer.daily === true, patch: next };
  };
  const sellJoker = (rawState, id, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    if (state.date !== today) return { ok: false, reason: 'no shop today' };
    if (!JOKER_BY_ID[id]) return { ok: false, reason: 'no such joker' };
    const at = state.jokers.indexOf(id);
    if (at < 0) return { ok: false, reason: 'you do not own that joker' };
    const jokers = state.jokers.slice();
    jokers.splice(at, 1);
    const sellPrice = round2(SELL_PRICE * (1 + (Number(fxFor(state).sellPct) || 0)));
    const next = Object.assign({}, state, { jokers: jokers, bucks: round2(state.bucks + sellPrice) });
    return { ok: true, jokerId: id, price: sellPrice, patch: next };
  };
  const continueShop = (rawState, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    if (state.date !== today) return { ok: false, reason: 'no shop today' };
    if (state.mode === 'classic') return { ok: false, reason: 'shop locked' };
    const level = levelFor(state.lifetime.kp);
    const milestone = shopMilestones(dayPromptsFor(state, level)).find((m) => Object.keys(state.answered).length === m && !state.shopSeen.includes(m));
    if (!milestone) return { ok: false, reason: 'no shop open' };
    const seen = state.shopSeen.includes(milestone) ? state.shopSeen.slice() : state.shopSeen.concat(milestone);
    const patchObj = { shopSeen: seen };
    if (state.mode === 'balatro') patchObj.shopRerolls = 0;
    const patch = Object.assign({}, state, patchObj);
    return { ok: true, milestone: milestone, patch: patch, state: normalize(patch) };
  };
  const rerollShop = (rawState, now, opts) => {
    const options = opts || {};
    const state = normalize(rawState);
    const today = dayKey(now);
    if (state.date !== today) return { ok: false, reason: 'no shop today' };
    if (state.mode === 'classic') return { ok: false, reason: 'shop locked' };
    const level = levelFor(state.lifetime.kp);
    const milestone = shopMilestones(dayPromptsFor(state, level)).find((m) => Object.keys(state.answered).length === m && !state.shopSeen.includes(m));
    if (!milestone) return { ok: false, reason: 'no shop open' };
    const cost = rerollCost(state);
    if (round2(state.bucks) < cost) return { ok: false, reason: 'not-enough-bucks', cost: cost };
    const life = Object.assign({}, state.lifetime, {
      rerollsDone: (Number.isSafeInteger(state.lifetime.rerollsDone) ? state.lifetime.rerollsDone : 0) + 1,
      freeRerollsUsed: (Number.isSafeInteger(state.lifetime.freeRerollsUsed) ? state.lifetime.freeRerollsUsed : 0) + (cost === 0 ? 1 : 0),
      bestRerollCost: Math.max(Number.isSafeInteger(state.lifetime.bestRerollCost) ? state.lifetime.bestRerollCost : 0, cost)
    });
    const next = normalize(Object.assign({}, state, { bucks: round2(state.bucks - cost), shopRerolls: Math.max(0, Math.floor(Number(state.shopRerolls) || 0)) + 1, lifetime: life }));
    return { ok: true, cost: cost, state: next, patch: next, offers: shopOffersFor(next, today, milestone, options), rerolls: next.shopRerolls };
  };

  const shopItemName = (kind, id, locale) => {
    const row = (kind === 'joker' ? JOKER_BY_ID : VOUCHER_BY_ID)[id];
    return row ? label(row.name, LOCALES.includes(locale) ? locale : 'en') : '';
  };
  const shopItemDesc = (kind, id, opts) => {
    const row = (kind === 'joker' ? JOKER_BY_ID : VOUCHER_BY_ID)[id];
    return row ? shopDesc(row, opts || {}) : '';
  };

  const paletteFor = (skinId) => {
    const skin = SKIN_BY_ID[skinId] || SKIN_BY_ID.krill;
    return Object.freeze({ id: skin.id, crown: skin.crown === true, colors: Object.freeze(Object.assign({}, skin.colors)) });
  };

  /* ------------------------------------------------------------- the dive -- */
  /* Rules in one place so the browser and the engine test agree:
     * a prompt can only be answered once per day, and only for today;
     * a correct answer pays the XP of the ANSWER's rarity;
     * the deepest correct prompt is what sets gems and the end bonus;
     * an unlimited dive never writes and never pays. */
  const payFor = (answerRarityKey) => (RARITIES[answerRarityKey] ? RARITIES[answerRarityKey].xp : 0);
  const nowMsOf = (now) => {
    if (now instanceof Date) return now.getTime();
    const n = Number(now);
    return Number.isFinite(n) ? n : Date.now();
  };
  const interestUnlockedFor = (state) => levelFor(state.lifetime.kp) >= KP_INTEREST_UNLOCK_LEVEL;
  const asleepAt = (state, at) => {
    const last = Number(state.lifetime.lastActivity);
    return Number.isFinite(last) && last >= 0 && at - last >= AFK_SLEEP_MS;
  };
  /* Live Compound Interest settings supplied by the host from the player's
     own status/policy.  No rate, interval or crit chance is hard-coded here. */
  const interestConfig = (opts) => {
    const src = opts && opts.interest && typeof opts.interest === 'object' ? opts.interest : (opts || {});
    const rateUnits = Math.max(0, Math.floor(Number(src.rateUnits) || 0));
    const intervalRaw = Number(src.intervalMs);
    const intervalMs = Number.isFinite(intervalRaw) && intervalRaw > 0 ? intervalRaw : 0;
    const critChance = Math.max(0, Math.min(1, Number(src.critChance) || 0));
    const critFactorRaw = Number(src.critFactor);
    const critFactor = Number.isFinite(critFactorRaw) && critFactorRaw > 0 ? critFactorRaw : 1;
    const superCritRate = Math.max(0, Math.floor(Number(src.superCritRate) || 0));
    const oceanicRate = Math.max(0, Math.floor(Number(src.oceanicRate) || 0));
    return { rateUnits: rateUnits, intervalMs: intervalMs, critChance: critChance, critFactor: critFactor, superCritRate: superCritRate, oceanicRate: oceanicRate };
  };
  const interestDraw = (seed) => {
    let n = seed >>> 0;
    n ^= n << 13; n ^= n >>> 17; n ^= n << 5;
    return n >>> 0;
  };
  const interestSeed = (life) => {
    let h = (0x9e3779b9 ^ Math.floor(Number(life.lastActivity) || 0) ^ Math.floor(Number(life.interestAt) || 0) ^ Math.floor(Number(life.kp) || 0)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h = (h ^ (h >>> 16)) >>> 0;
    return h || 0x9e3779b9;
  };
  const interestFork = (rng, salt, rate) => {
    if (!(rate > 0)) return false;
    let x = (rng ^ salt) >>> 0;
    for (;;) {
      x = (x + 0x9e3779b9) >>> 0;
      let h = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
      h = (h ^ (h >>> 16)) >>> 0;
      if (h < 4294967000) return h % rate === 0;
    }
  };
  /* Passive Krillion XP interest.  Unlocked at level 20.  It mirrors the
     player's live Compound Interest: same rate per payment, same cadence,
     same critical / supercritical / Oceanic rules, applied to Krillion's own
     KP bank.  KP stays an integer and the remainder lives in lifetime.kpFrac.
     The critical cursor is persisted in lifetime.interestRng so a reload or
     refresh never re-rolls an already-paid tick.  After five minutes without
     user input the Krillion sleeps and no interest accrues.  Offline/reload
     catch-up is capped at lastActivity + AFK_SLEEP_MS. */
  const accrueInterest = (rawState, now, opts) => {
    const state = normalize(rawState);
    const at = nowMsOf(now);
    const cfg = interestConfig(opts);
    const unlocked = interestUnlockedFor(state);
    const base = {
      ok: true, state: state, patch: state, changed: false, accrued: 0, ticks: 0,
      asleep: asleepAt(state, at), unlocked: unlocked, kpFrac: Number(state.lifetime.kpFrac) || 0,
      lastActivity: state.lifetime.lastActivity === undefined ? null : state.lifetime.lastActivity,
      interestAt: state.lifetime.interestAt === undefined ? null : state.lifetime.interestAt,
      rateUnits: cfg.rateUnits, intervalMs: cfg.intervalMs, critChance: cfg.critChance, critFactor: cfg.critFactor,
      superCritRate: cfg.superCritRate, oceanicRate: cfg.oceanicRate,
      critical: false, criticals: 0, superCriticals: 0, oceanics: 0
    };
    if (!unlocked) {
      if (state.lifetime.lastActivity === undefined) {
        const life = Object.assign({}, state.lifetime, { lastActivity: at, interestAt: at });
        const next = normalize(Object.assign({}, state, { lifetime: life }));
        return Object.assign({}, base, {
          state: next, patch: next, changed: JSON.stringify(next) !== JSON.stringify(state),
          asleep: false, lastActivity: at, interestAt: at
        });
      }
      return base;
    }
    const prevLast = Number(state.lifetime.lastActivity);
    let last = Number.isFinite(prevLast) && prevLast >= 0 ? prevLast : at;
    const prevInterest = Number(state.lifetime.interestAt);
    let interestAt = Number.isFinite(prevInterest) && prevInterest >= 0 && prevInterest <= at ? prevInterest : last;
    if (interestAt > at) interestAt = at;
    const asleep = at - last >= AFK_SLEEP_MS;
    const capEnd = Math.min(at, last + AFK_SLEEP_MS);
    let ticks = 0;
    if (cfg.intervalMs > 0 && capEnd > interestAt) ticks = Math.floor((capEnd - interestAt) / cfg.intervalMs);
    const rateFraction = cfg.rateUnits / 1e14;
    let total = state.lifetime.kp + (Number(state.lifetime.kpFrac) || 0);
    const oldRng = state.lifetime.interestRng;
    let rng = Number.isInteger(oldRng) && oldRng >= 1 && oldRng <= 0xffffffff ? oldRng : interestSeed(state.lifetime);
    let rngChanged = false;
    let critCount = 0, superCount = 0, oceanicCount = 0;
    if (ticks > 0 && cfg.rateUnits > 0) {
      for (let i = 0; i < ticks; i += 1) {
        let mult = 1;
        let critical = false, superCritical = false, oceanic = false;
        if (cfg.critChance > 0) {
          rng = interestDraw(rng);
          rngChanged = true;
          critical = rng / 4294967296 < cfg.critChance;
        }
        if (critical) {
          mult *= cfg.critFactor;
          if (cfg.superCritRate > 0 && interestFork(rng, 0x7f4a7c15, cfg.superCritRate)) { superCritical = true; mult *= 10; }
        } else if (cfg.oceanicRate > 0 && interestFork(rng, 0x5bd1e995, cfg.oceanicRate)) {
          oceanic = true; mult *= 3;
        }
        total *= 1 + rateFraction * mult;
        if (critical) critCount += 1;
        if (superCritical) superCount += 1;
        if (oceanic) oceanicCount += 1;
      }
    }
    let newKp = Math.floor(total);
    let newFrac = Number((total - newKp).toFixed(12));
    if (newFrac >= 1) { newKp += 1; newFrac = 0; }
    if (newFrac < 0) newFrac = 0;
    const nextInterestAt = ticks > 0 ? interestAt + ticks * cfg.intervalMs : interestAt;
    const life = Object.assign({}, state.lifetime, {
      kp: newKp, kpFrac: newFrac, lastActivity: last, interestAt: nextInterestAt
    });
    if (ticks > 0 && cfg.rateUnits > 0) {
      life.kpInterest = (Number.isSafeInteger(state.lifetime.kpInterest) ? state.lifetime.kpInterest : 0) + Math.max(0, newKp - state.lifetime.kp);
      life.interestNormal = (Number.isSafeInteger(state.lifetime.interestNormal) ? state.lifetime.interestNormal : 0) + Math.max(0, ticks - critCount);
      life.interestCritical = (Number.isSafeInteger(state.lifetime.interestCritical) ? state.lifetime.interestCritical : 0) + Math.max(0, critCount - superCount);
      life.interestSuperCritical = (Number.isSafeInteger(state.lifetime.interestSuperCritical) ? state.lifetime.interestSuperCritical : 0) + superCount;
    }
    if (rngChanged || (Number.isInteger(oldRng) && oldRng >= 1 && oldRng <= 0xffffffff)) life.interestRng = rng >>> 0 || 1;
    let next = normalize(Object.assign({}, state, { lifetime: life }));
    const newlyAch = withAchievements(state, next);
    if (newlyAch.length) next = normalize(next);
    const changed = JSON.stringify(next) !== JSON.stringify(state);
    return {
      ok: true, state: next, patch: next, changed: changed,
      accrued: newKp - state.lifetime.kp, ticks: ticks, asleep: asleep, unlocked: true,
      kpFrac: newFrac, lastActivity: last, interestAt: nextInterestAt, achievements: newlyAch,
      rateUnits: cfg.rateUnits, intervalMs: cfg.intervalMs, critChance: cfg.critChance, critFactor: cfg.critFactor,
      superCritRate: cfg.superCritRate, oceanicRate: cfg.oceanicRate,
      critical: critCount > 0, criticals: critCount, superCriticals: superCount, oceanics: oceanicCount
    };
  };
  /* Register user activity.  While awake any input restarts the five-minute
     AFK timer; waking from sleep restarts interest from that instant.  Old
     saves without timestamps start their clock now. */
  const activity = (rawState, now) => {
    const state = normalize(rawState);
    const at = nowMsOf(now);
    const prevLast = Number(state.lifetime.lastActivity);
    const hadLast = Number.isFinite(prevLast) && prevLast >= 0;
    const wasAsleep = hadLast && at - prevLast >= AFK_SLEEP_MS;
    const prevInterest = Number(state.lifetime.interestAt);
    let interestAt = Number.isFinite(prevInterest) && prevInterest >= 0 && prevInterest <= at ? prevInterest : at;
    if (!hadLast || wasAsleep || at - interestAt > AFK_SLEEP_MS) interestAt = at;
    const life = Object.assign({}, state.lifetime, { lastActivity: at, interestAt: interestAt });
    const next = normalize(Object.assign({}, state, { lifetime: life }));
    const changed = JSON.stringify(next) !== JSON.stringify(state);
    return { ok: true, patch: next, state: next, changed: changed, wasAsleep: wasAsleep, asleep: false, lastActivity: at, interestAt: interestAt };
  };
  /* ------------------------------------------------------- v19-78 dive pack -- */
  const activePowerupFor = (state, promptId, today) => {
    const p = state && state.divePack && state.divePack.powerups;
    if (!p || !p.active || !p.active.id) return null;
    if (today && p.date !== today) return null;
    if (p.date !== state.date || p.dive !== state.dive) return null;
    if (promptId && p.active.promptId !== promptId) return null;
    return p.active;
  };
  const resetPackForDive = (state, today, dive) => {
    const pack = normalizeDivePack(state.divePack);
    pack.wager = emptyDivePack().wager;
    pack.powerups = { date: today, dive: dive, owned: [], used: [], active: emptyPowerupActive() };
    pack.golden = emptyGolden();
    return pack;
  };
  const resetPack2ForDive = (state) => {
    const pack = normalizeDivePack2(state.divePack2);
    pack.deeper = emptyDeeper();
    return pack;
  };
  const goldenForShelf = (today, shelf) => {
    if (!Array.isArray(shelf) || shelf.length === 0) return null;
    /* A deeper dive extends the same shelf: the golden prompt stays in the
       first forty so it never moves to a prompt the player already answered. */
    const pool = shelf.length > BALATRO_PROMPTS ? shelf.slice(0, BALATRO_PROMPTS) : shelf;
    return pool[hashDate('golden-question|' + today) % pool.length] || null;
  };
  const goldenDiveFor = (today, dive) => hashDate('golden-krill|' + today + '|' + dive) % 40 === 0;
  const goldenFor = (rawState, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    const fresh = state.date !== today;
    const dayCount = dayPromptsFor(state, levelFor(state.lifetime.kp));
    const cursor = fresh ? 0 : state.cursor;
    const shelf = !fresh && validPromptList(state.order, true)
      ? orderShelf(state.order, cursor, dayCount)
      : ((fresh || cursor === 0) ? dayShelf(today, dayCount) : classicShelf(today, cursor, dayCount));
    return goldenForShelf(today, shelf);
  };
  const ghostFor = (rawState, now) => {
    const state = normalize(rawState);
    const fresh = state.date !== dayKey(now);
    const record = Math.max(0, Number(state.lifetime.best) || 0);
    const depth = fresh ? 0 : Math.max(0, Number(state.depth) || 0);
    return Object.freeze({
      record: record, depth: depth, gap: Math.max(0, record - depth),
      ahead: depth > record,
      progress: record > 0 ? Math.max(0, Math.min(1, depth / record)) : (depth > 0 ? 1 : 0)
    });
  };
  const packView = (rawState, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    const fresh = state.date !== today;
    const pack = state.divePack;
    const wagerActive = !fresh && pack.wager.date === today && pack.wager.dive === state.dive && !pack.wager.settled && pack.wager.amount > 0;
    const bagActive = !fresh && pack.powerups.date === today && pack.powerups.dive === state.dive && pack.powerups.owned.length > 0;
    const active = bagActive ? pack.powerups.active : emptyPowerupActive();
    return Object.freeze({
      wager: Object.freeze({
        date: pack.wager.date, dive: pack.wager.dive, amount: pack.wager.amount,
        settled: pack.wager.settled, active: wagerActive,
        potential: wagerActive ? round2(pack.wager.amount * 2) : 0
      }),
      powerups: Object.freeze({
        date: pack.powerups.date, dive: pack.powerups.dive,
        owned: Object.freeze(pack.powerups.owned.slice()), used: Object.freeze(pack.powerups.used.slice()),
        active: Object.freeze({ id: active.id, promptId: active.promptId }),
        bagOpen: bagActive, bagCost: POWERUP_BAG_COST, freezeMs: POWERUP_FREEZE_MS
      }),
      capsules: Object.freeze({
        ready: pack.capsules.ready, opened: pack.capsules.opened, fragments: pack.capsules.fragments, craftCost: CAPSULE_CRAFT_COST,
        next: (() => { const item = capsuleItemFor(state); return item ? Object.freeze({ kind: item.kind, id: item.id, duplicate: ownsCapsuleItem(state, item) }) : null; })()
      }),
      golden: Object.freeze({ date: pack.golden.date, dive: pack.golden.dive, pending: pack.golden.amount })
    });
  };
  const chooseWager = (rawState, amount, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    if (state.date !== today) return { ok: false, reason: 'start the dive first' };
    const dayCount = dayPromptsFor(state, levelFor(state.lifetime.kp));
    const answeredCount = Object.keys(state.answered).length;
    if (answeredCount >= dayCount) return { ok: false, reason: 'start the next dive first' };
    const pack = normalizeDivePack(state.divePack);
    const old = pack.wager;
    const oldActive = old.date === today && old.dive === state.dive && !old.settled && old.amount > 0;
    if (answeredCount > 0 && !oldActive) return { ok: false, reason: 'wager before the first answer' };
    const value = typeof amount === 'number' ? amount : NaN;
    if (value === 0) {
      if (!oldActive || answeredCount > 0) return { ok: false, reason: 'this wager cannot be cancelled' };
      pack.wager = emptyDivePack().wager;
      const next = normalize(Object.assign({}, state, { bucks: round2(state.bucks + old.amount), divePack: pack }));
      return { ok: true, amount: 0, refund: old.amount, patch: next, state: next };
    }
    if (!packMoney(value) || value <= 0) return { ok: false, reason: 'choose a whole-cent wager' };
    if (oldActive) return { ok: false, reason: 'a wager is already active' };
    if (value > state.bucks) return { ok: false, reason: 'not enough Krilli Bucks' };
    pack.wager = { date: today, dive: state.dive, amount: value, settled: false };
    const next = normalize(Object.assign({}, state, { bucks: round2(state.bucks - value), divePack: pack }));
    return { ok: true, amount: value, stake: value, potential: round2(value * 2), patch: next, state: next };
  };
  const openPowerupBag = (rawState, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    if (state.date !== today) return { ok: false, reason: 'start the dive first' };
    const dayCount = dayPromptsFor(state, levelFor(state.lifetime.kp));
    if (Object.keys(state.answered).length >= dayCount) return { ok: false, reason: 'this dive is closed' };
    const old = state.divePack.powerups;
    if (old.date === today && old.dive === state.dive && old.owned.length > 0) return { ok: false, reason: 'the bag is already open' };
    if (state.bucks < POWERUP_BAG_COST) return { ok: false, reason: 'not enough Krilli Bucks' };
    const pack = normalizeDivePack(state.divePack);
    pack.powerups = { date: today, dive: state.dive, owned: POWERUP_IDS.slice(), used: [], active: emptyPowerupActive() };
    const next = normalize(Object.assign({}, state, { bucks: round2(state.bucks - POWERUP_BAG_COST), divePack: pack }));
    return { ok: true, cost: POWERUP_BAG_COST, items: POWERUP_IDS.slice(), patch: next, state: next };
  };
  const usePowerup = (rawState, id, promptId, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    if (!POWERUP_IDS.includes(id)) return { ok: false, reason: 'no such power-up' };
    if (state.date !== today || typeof promptId !== 'string' || !promptId) return { ok: false, reason: 'choose a prompt first' };
    const dayCount = dayPromptsFor(state, levelFor(state.lifetime.kp));
    if (Object.keys(state.answered).length >= dayCount || state.answered[promptId]) return { ok: false, reason: 'that prompt is already spent' };
    const shelf = validPromptList(state.order, true)
      ? orderShelf(state.order, state.cursor, dayCount)
      : ((state.cursor === 0) ? dayShelf(today, dayCount) : classicShelf(today, state.cursor, dayCount));
    if (!shelf.some((prompt) => prompt.id === promptId)) return { ok: false, reason: 'that prompt is not on today\'s shelf' };
    const pack = normalizeDivePack(state.divePack);
    const p = pack.powerups;
    if (p.date !== today || p.dive !== state.dive || !p.owned.includes(id)) return { ok: false, reason: 'open the power-up bag first' };
    if (p.used.includes(id)) return { ok: false, reason: 'that power-up is already used' };
    if (p.active.id) return { ok: false, reason: 'finish the active power-up prompt first' };
    p.used = p.used.concat([id]);
    p.active = { id: id, promptId: promptId };
    pack.powerups = p;
    const usedById = Object.assign({}, state.lifetime.powerupsUsedById || {});
    usedById[id] = (Number.isSafeInteger(usedById[id]) ? usedById[id] : 0) + 1;
    const life = Object.assign({}, state.lifetime, {
      powerupsUsed: (Number.isSafeInteger(state.lifetime.powerupsUsed) ? state.lifetime.powerupsUsed : 0) + 1,
      powerupsUsedById: usedById
    });
    const next = normalize(Object.assign({}, state, { divePack: pack, lifetime: life }));
    return { ok: true, powerup: id, promptId: promptId, patch: next, state: next };
  };
  const skipPrompt = (rawState, promptId, now, opts) => {
    const state = normalize(rawState);
    let active = activePowerupFor(state, promptId, dayKey(now));
    if (!active || active.id !== 'skip') {
      const armed = usePowerup(state, 'skip', promptId, now);
      if (!armed.ok) return armed;
      return answer(armed.patch, promptId, '', now, Object.assign({}, opts || {}, { timeout: true, skip: true }));
    }
    return answer(state, promptId, '', now, Object.assign({}, opts || {}, { timeout: true, skip: true }));
  };
  const capsuleItems = () => [
    ...SKINS.filter((s) => s.id !== 'krill').map((s) => ({ kind: 'skin', id: s.id, name: s.name })),
    ...ACCESSORIES.map((s) => ({ kind: 'accessory', id: s.id, name: s.name })),
    ...TRAILS.map((s) => ({ kind: 'trail', id: s.id, name: s.name }))
  ];
  const ownsCapsuleItem = (state, item) => item.kind === 'skin' ? state.skins.owned.includes(item.id) : item.kind === 'accessory' ? state.accessories.owned.includes(item.id) : state.trails.owned.includes(item.id);
  const capsuleItemFor = (state) => {
    const items = capsuleItems();
    if (!items.length) return null;
    const at = hashDate('capsule|' + state.date + '|' + state.dive + '|' + state.divePack.capsules.opened) % items.length;
    return items[at];
  };
  const withCapsuleItem = (state, item) => {
    const next = Object.assign({}, state);
    if (item.kind === 'skin') next.skins = { owned: state.skins.owned.concat([item.id]), equipped: state.skins.equipped };
    else if (item.kind === 'accessory') next.accessories = { owned: state.accessories.owned.concat([item.id]), equipped: state.accessories.equipped };
    else next.trails = { owned: state.trails.owned.concat([item.id]), equipped: state.trails.equipped };
    return next;
  };
  const openCapsule = (rawState, now) => {
    const state = normalize(rawState);
    const pack = normalizeDivePack(state.divePack);
    if (pack.capsules.ready <= 0) return { ok: false, reason: 'close a dive to earn a capsule' };
    const item = capsuleItemFor(state);
    if (!item) {
      pack.capsules.ready -= 1; pack.capsules.opened += 1; pack.capsules.fragments += 2;
      const fallback = normalize(Object.assign({}, state, { divePack: pack }));
      return { ok: true, capsule: { kind: 'fragments', id: '', duplicate: true, fragments: 2 }, patch: fallback, state: fallback };
    }
    const duplicate = ownsCapsuleItem(state, item);
    pack.capsules.ready -= 1; pack.capsules.opened += 1;
    let nextState = Object.assign({}, state, { divePack: pack });
    if (duplicate) pack.capsules.fragments += 2;
    else nextState = withCapsuleItem(nextState, item);
    const next = normalize(nextState);
    return { ok: true, capsule: { kind: item.kind, id: item.id, duplicate: duplicate, fragments: duplicate ? 2 : 0 }, patch: next, state: next };
  };
  const craftCapsule = (rawState, kind, id) => {
    const state = normalize(rawState);
    const pack = normalizeDivePack(state.divePack);
    if (pack.capsules.fragments < CAPSULE_CRAFT_COST) return { ok: false, reason: 'need three capsule fragments' };
    const items = capsuleItems();
    const item = kind && id ? items.find((x) => x.kind === kind && x.id === id) : items.find((x) => !ownsCapsuleItem(state, x));
    if (!item) return { ok: false, reason: 'no locked cosmetic to craft' };
    if (ownsCapsuleItem(state, item)) return { ok: false, reason: 'you already own that cosmetic' };
    pack.capsules.fragments -= CAPSULE_CRAFT_COST;
    const next = normalize(withCapsuleItem(Object.assign({}, state, { divePack: pack }), item));
    return { ok: true, capsule: { kind: item.kind, id: item.id, crafted: true }, patch: next, state: next };
  };
  /* ------------------------------------------- v19-79 pack 2 actions -- */
  const claimPass = (rawState, level) => {
    const state = normalize(rawState);
    const lv = Number(level);
    if (!(Number.isSafeInteger(lv) && lv >= 1 && lv <= PASS_LEVELS)) return { ok: false, reason: 'no such pass level' };
    const pack2 = normalizeDivePack2(state.divePack2);
    if (pack2.pass.claimed.includes(lv)) return { ok: false, reason: 'already claimed' };
    if (passLevelFor(pack2.pass.xp) < lv) return { ok: false, reason: 'level not reached yet' };
    const reward = PASS_REWARDS[lv - 1];
    const pack = normalizeDivePack(state.divePack);
    if (reward.fragments > 0) pack.capsules.fragments = Math.min(1000000000, pack.capsules.fragments + reward.fragments);
    if (reward.capsule > 0) pack.capsules.ready = Math.min(1000000000, pack.capsules.ready + reward.capsule);
    pack2.pass.claimed = pack2.pass.claimed.concat(lv).sort((a, b) => a - b);
    const gemsAdd = Number(reward.gems) || 0;
    const next = normalize(Object.assign({}, state, {
      bucks: round2(state.bucks + (Number(reward.bucks) || 0)),
      gems: state.gems + gemsAdd,
      lifetime: Object.assign({}, state.lifetime, {
        gems: state.lifetime.gems + gemsAdd,
        earned: state.lifetime.earned + gemsAdd,
        kp: (Number(state.lifetime.kp) || 0) + (Number(reward.kp) || 0)
      }),
      divePack: pack,
      divePack2: pack2
    }));
    return { ok: true, level: lv, reward: Object.freeze({ level: lv, bucks: reward.bucks, gems: reward.gems, kp: reward.kp, fragments: reward.fragments, capsule: reward.capsule }), patch: next, state: next };
  };
  const digTreasure = (rawState, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    const pack2 = normalizeDivePack2(state.divePack2);
    if (pack2.maps.pieces < MAP_PIECES) return { ok: false, reason: 'the map is not complete' };
    if (pack2.maps.lastDig === today) return { ok: false, reason: 'already dug today' };
    const reward = digRewardFor(today);
    pack2.maps.pieces = 0;
    pack2.maps.digs = Math.min(1000000000, pack2.maps.digs + 1);
    pack2.maps.lastDig = today;
    const next = normalize(Object.assign({}, state, {
      bucks: round2(state.bucks + reward.bucks),
      gems: state.gems + reward.gems,
      lifetime: Object.assign({}, state.lifetime, {
        gems: state.lifetime.gems + reward.gems,
        earned: state.lifetime.earned + reward.gems,
        kp: (Number(state.lifetime.kp) || 0) + reward.kp
      }),
      divePack2: pack2
    }));
    return { ok: true, reward: reward, patch: next, state: next };
  };
  const goDeeper = (rawState, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    if (state.date !== today) return { ok: false, reason: 'no dive today' };
    if (modeOf(state) !== 'balatro') return { ok: false, reason: 'only the forty-prompt dive goes deeper' };
    const pack2 = normalizeDivePack2(state.divePack2);
    const deeper = pack2.deeper;
    const extra = deeperActiveFor(state, today);
    if (!(deeper.date === today && deeper.dive === state.dive)) return { ok: false, reason: 'no dive to extend' };
    if (Object.keys(state.answered).length < BALATRO_PROMPTS + extra) return { ok: false, reason: 'the dive is not over yet' };
    if (extra >= DEEPER_MAX) return { ok: false, reason: 'the deepest dive' };
    deeper.extra = extra + DEEPER_STEP;
    deeper.rounds = Math.min(1000000, deeper.rounds + 1);
    const next = normalize(Object.assign({}, state, { divePack2: pack2 }));
    return { ok: true, extra: deeper.extra, rounds: deeper.rounds, patch: next, state: next };
  };

  const status = (rawState, now, opts) => {
    const options = opts || {};
    const state = normalize(rawState);
    const today = dayKey(now);
    const fresh = state.date !== today;
    const kp = state.lifetime.kp;
    const level = levelFor(kp);
    const buffs = buffsFor(level);
    const dayCount = dayPromptsFor(state, level);
    const dive = fresh ? 1 : state.dive;
    const cursor = fresh ? 0 : state.cursor;
    const answered = fresh ? {} : state.answered;
    const done = Object.keys(answered).filter((id) => answered[id].correct === true).length;
    const closed = !fresh && Object.keys(answered).length >= dayCount;
    const hasOrder = !fresh && validPromptList(state.order, true);
    const day = hasOrder
      ? orderShelf(state.order, cursor, options.count || dayCount)
      : ((fresh || cursor === 0)
        ? dayShelf(today, options.count || dayCount)
        : classicShelf(today, cursor, options.count || dayCount));
    const remaining = fresh ? dayCount : Math.max(0, dayCount - Object.keys(answered).length);
    const depth = fresh ? 0 : state.depth;
    const rankTier = Math.max(1, Math.floor(Number(options.rankTier) || 1));
    const playerLevel = Math.max(0, Math.floor(Number(options.playerLevel) || 0));
    const rankMult = rankMultFor(rankTier);
    const shopUnlocked = rankTier >= SHOP_RANK_TIER && modeOf(state) !== 'classic';
    const vouchers = (fresh || state.mode === 'classic') ? [] : state.vouchers.slice();
    const jokers = (fresh || state.mode === 'classic') ? [] : state.jokers.slice();
    const shopSeen = fresh ? [] : state.shopSeen.slice();
    const answeredCount = fresh ? 0 : Object.keys(state.answered).length;
    const milestones = shopMilestones(dayCount);
    const shopMilestone = shopUnlocked ? (milestones.find((m) => answeredCount === m && !shopSeen.includes(m)) || 0) : 0;
    const shopPending = shopMilestone > 0;
    const shopOffers = shopPending ? shopOffersFor(state, today, shopMilestone, options) : [];
    const fx = fresh ? {} : fxFor(state);
    const critChancePct = Math.min(100, critPctFor(playerLevel) + (Number(fx.critPct) || 0));
    const respirationMs = RESPIRATION_IDS.filter((id) => vouchers.includes(id)).length * 5000;
    const quickBreathMs = vouchers.includes('quick-breath') ? 3000 : 0;
    const fxTimerMs = Math.round((Number(fx.timerMs) || 0) + (Number(fx.levelBreathMs) || 0) * Math.floor(level / 10));
    const baseTimerMs = buffs.timerMs + respirationMs + quickBreathMs + fxTimerMs;
    const correctCount = fresh ? 0 : state.correct;
    const steadyBreathMs = jokers.includes('steady-breath')
      ? Math.max(0, Math.min(correctCount * 500, baseTimerMs)) : 0;
    const timerMs = baseTimerMs + steadyBreathMs;
    const friendBuffs = friendBuffsFor(level);
    const friendPct = Number(fx.friendPct) || 0;
    const effectiveFriendBuff = Object.freeze({
      xpPct: friendBuffs.xpPct * (1 + friendPct),
      timerMs: Math.round(friendBuffs.timerMs * (1 + friendPct)),
      gemsPct: friendBuffs.gemsPct * (1 + friendPct),
      critPct: friendBuffs.critPct * (1 + friendPct)
    });
    const friendList = friendsFor(level);
    const lastAnsweredPrompt = answeredCount > 0 ? day[answeredCount - 1] : null;
    const lastAnsweredRec = lastAnsweredPrompt ? answered[lastAnsweredPrompt.id] : null;
    const pendingUrchin = !fresh && !closed && answeredCount > 0 && lastAnsweredRec && lastAnsweredRec.event && lastAnsweredRec.event.type === 'urchin';
    const timerPenaltyMs = pendingUrchin ? 3000 : 0;
    const zone = fresh ? ZONE_BY_ID.sunlit : zoneActiveFor(state, depth);
    const zoneHazard = zone.hazard ? HAZARD_BY_ID[zone.hazard] : null;
    const zoneTimerCutMs = zoneHazard && zoneHazard.effect === 'timerMs' ? Math.abs(zoneHazard.value) : 0;
    const packPowerup = !fresh && !closed ? activePowerupFor(state, null, today) : null;
    const effectiveTimerMs = Math.max(1000, timerMs + effectiveFriendBuff.timerMs - timerPenaltyMs - zoneTimerCutMs + (packPowerup && packPowerup.id === 'freeze' ? POWERUP_FREEZE_MS : 0));
    const streak = state.streak || 0;
    const patternFeatured = patternOfDay(today);
    const patternActive = patternUnlocked(state);
    const zonePromptId = zonePromptFor(zone.id, today);
    const dailyState = state.daily || { version: 1, count: 0, lastDay: '', best: 0, claimed: [] };
    const dailyNext = dailyNextReward(dailyState.count);
    const dailyClaimWindow = dailyState.lastDay === today || dailyState.lastDay === dayBefore(today);
    const dailyClaim = dailyClaimWindow ? dailyClaimable(dailyState) : null;
    const skillSummary = Object.freeze({ levels: Object.freeze(Object.assign({}, state.skills.levels)), spent: state.skills.spent, available: skillAvailable(state), totalNodes: SKILL_NODES.length, maxCost: SKILL_MAX_COST });
    const sceneList = Object.freeze(SCENES.map((sc) => Object.freeze({ id: sc.id, name: sc.name, desc: sc.desc, unlock: sc.unlock, unlocked: sceneUnlocked(state, sc.id), selected: state.scene === sc.id, resolved: sceneResolved(state) === sc.id })));
    const zoneView = Object.freeze({
      id: zone.id, name: zone.name, desc: zone.desc, min: zone.min, max: zone.max,
      active: zoneUnlocked(state, zone), scene: zone.scene, pattern: zone.pattern,
      hazard: zoneHazard ? Object.freeze({ id: zoneHazard.id, name: zoneHazard.name, desc: zoneHazard.desc, effect: zoneHazard.effect, value: zoneHazard.value }) : null,
      reward: zone.reward, promptId: zonePromptId, promptBonus: zone.promptBonus
    });
    const bossPromptNo = 7;
    const bossActive = !fresh && !closed && answeredCount + 1 === bossPromptNo;
    const faucetReady = options.faucetReady === true;
    const activeSet = activeSetFor(state);
    const activeSetId = activeSet ? activeSet.id : null;
    const reefJellies = Number.isSafeInteger(state.reefJellies) ? state.reefJellies : 0;
    const reefBonusPct = activeSetId === 'reefs-are-good' ? Math.min(REEF_CAP, reefJellies) : 0;
    const nextLevel = level >= MAX_LEVEL ? null : level + 1;
    const atMs = nowMsOf(now);
    const asleep = asleepAt(state, atMs);
    const todayBase = state.addict.today.date === today ? state.addict.today : { depth: 0, bestStreak: 0, correct: 0, quick: 0 };
    const todayDepth = Math.max(todayBase.depth, depth);
    const todayStreak = Math.max(todayBase.bestStreak, fresh ? 0 : streak);
    const todayCorrect = Math.max(todayBase.correct, fresh ? 0 : (Number(state.correct) || 0));
    const recordBest = Number(state.lifetime.best) || 0;
    const milestonePaidRaw = state.addict.milestones.date === today && state.addict.milestones.dive === dive ? state.addict.milestones.paid : [];
    const milestonePaid = MILESTONE_DEPTHS.filter((d) => milestonePaidRaw.includes(d));
    const milestoneNext = MILESTONE_DEPTHS.find((d) => d > depth) || null;
    const milestonePrev = MILESTONE_DEPTHS.filter((d) => d <= depth).pop() || 0;
    const milestonePct = milestoneNext ? Math.max(0, Math.min(100, Math.round(100 * (depth - milestonePrev) / (milestoneNext - milestonePrev)))) : 100;
    const milestoneBonus = milestoneNext ? MILESTONE_BONUS_DEPTHS.includes(milestoneNext) : false;
    const comebackRaw = state.addict.comeback;
    const comebackActive = !fresh && comebackRaw.pct > 0 && comebackRaw.until >= atMs && comebackRaw.dive === dive;
    const quickRaw = state.addict.quick;
    const quickUsed = !fresh && quickRaw.date === today && quickRaw.dive === dive ? quickRaw.count : 0;
    const missionRows = missionProgressFor(state, today, fresh, closed);
    const interestUnlocked = level >= KP_INTEREST_UNLOCK_LEVEL;
    const interestCfg = interestConfig(options);
    const kpFrac = Number(state.lifetime.kpFrac) || 0;
    const next = nextLevel === null ? null : Object.freeze({
      level: nextLevel, kp: KP_THRESHOLDS[nextLevel - 2],
      need: KP_THRESHOLDS[nextLevel - 2] - kp,
      have: kp - kpFloorFor(level), span: KP_THRESHOLDS[nextLevel - 2] - kpFloorFor(level),
      cost: KP_THRESHOLDS[nextLevel - 2] - kpFloorFor(level)
    });
    const goldenPrompt = goldenForShelf(today, day);
    const packStatus = packView(state, now);
    const pack2Status = pack2View(state, now, options);
    const deeperAvailable = closed && modeOf(state) === 'balatro'
      && pack2Status.deeper.extra < DEEPER_MAX && pack2Status.deeper.date === today && pack2Status.deeper.dive === state.dive;
    return Object.freeze({
      version: VERSION, today: today, fresh: fresh === true, prompts: day, mode: modeOf(state),
      dive: dive, divesToday: fresh ? 0 : Math.max(0, dive - 1 + (closed ? 1 : 0)), cursor: cursor,
      closed: closed, answered: Object.keys(answered).length, correct: fresh ? 0 : state.correct,
      answeredToday: done, remaining: remaining, left: Math.max(0, dayCount - done),
      xp: fresh ? 0 : state.xp, gems: state.gems, depth: depth,
      krillion: fresh ? 0 : state.krillion,
      kp: kp, level: level, maxLevel: MAX_LEVEL, next: next, levels: LEVELS, buffs: buffs,
      lifetime: Object.assign({}, state.lifetime),
      skins: Object.freeze({ owned: state.skins.owned.slice(), equipped: state.skins.equipped }),
      bucks: state.bucks, bucksInterest: interestFor(state.bucks),
      vouchers: Object.freeze(vouchers), jokers: Object.freeze(jokers), shopSeen: Object.freeze(shopSeen),
      shopUnlocked: shopUnlocked, shopPending: shopPending, shopMilestone: shopMilestone, shopOffers: Object.freeze(shopOffers),
      shopPrices: Object.freeze({ voucher: shopPriceFor(state, SHOP_PRICE), joker: shopPriceFor(state, SHOP_PRICE), sell: SELL_PRICE, maxJokers: maxJokersFor(state), discount: shopDiscountMult(state), reroll: rerollCost(state), rerolls: Math.max(0, Math.floor(Number(state.shopRerolls) || 0)) }),
      rankTier: rankTier, rankMult: rankMult, critChancePct: critChancePct,
      faucetReady: faucetReady, faucetCornerReady: faucetReady && vouchers.includes('faucet-corner'),
      detailedOcean: jokers.includes('detailed-ocean'),
      accessories: Object.freeze({ owned: state.accessories.owned.slice(), equipped: state.accessories.equipped }),
      trails: Object.freeze({ owned: state.trails.owned.slice(), equipped: state.trails.equipped }),
      timerMs: timerMs, respirationMs: respirationMs, quickBreathMs: quickBreathMs,
      baseTimerMs: baseTimerMs, steadyBreathMs: steadyBreathMs, dayPrompts: dayCount,
      effectiveTimerMs: effectiveTimerMs, timerPenaltyMs: timerPenaltyMs,
      friendBuffs: effectiveFriendBuff, friends: Object.freeze(friendList), fx: Object.freeze(fx), jokerLevels: Object.freeze(Object.assign({}, state.jokerLevels || {})),
      streak: streak, streakMult: streakMultFor(streak),
      bossPromptNo: bossPromptNo, bossActive: bossActive, boss: bossFor(level),
      dailyBonusAvailable: state.bonusDate !== today,
      achievements: Object.freeze(Array.isArray(state.achievements) ? state.achievements.slice() : []),
      activeSet: activeSetId,
      activeSetInfo: activeSet ? Object.freeze({ id: activeSet.id, name: label(activeSet.name, options.locale), effect: label(activeSet.effect, options.locale), aura: activeSet.aura || DEFAULT_AURA, rainbow: activeSet.rainbow === true }) : null,
      reefJellies: reefJellies, reefBonusPct: reefBonusPct,
      pearly: state.pearly ? Object.freeze({ at: state.pearly.at, mult: state.pearly.mult, current: pearlyMultAt(state.pearly, atMs) }) : null,
      lavaSinks: Number.isSafeInteger(state.lavaSinks) ? state.lavaSinks : 0,
      shield: fresh ? true : state.shieldUsedDive !== state.dive,
      speedMax: SPEED_MAX, speedVoucher: vouchers.includes('speed-tide'), speedJokers: Object.freeze(jokers.filter((id) => id === 'quick-fin' || id === 'snap-jaw')),
      asleep: asleep, interestUnlocked: interestUnlocked, interestRate: interestCfg.rateUnits / 1e14,
      interestRateUnits: interestCfg.rateUnits, interestIntervalMs: interestCfg.intervalMs,
      interestCritChance: interestCfg.critChance, interestCritFactor: interestCfg.critFactor,
      interestSuperCritRate: interestCfg.superCritRate, interestOceanicRate: interestCfg.oceanicRate,
      interestActive: interestUnlocked && interestCfg.rateUnits > 0 && interestCfg.intervalMs > 0,
      kpFrac: kpFrac,
      lastActivity: state.lifetime.lastActivity === undefined ? null : state.lifetime.lastActivity,
      interestAt: state.lifetime.interestAt === undefined ? null : state.lifetime.interestAt,
      skills: skillSummary,
      zone: zoneView,
      scene: sceneResolved(state), sceneSelected: state.scene, scenes: sceneList,
      patternOfDay: patternFeatured, patternBonusActive: patternActive, patterns: PATTERNS,
      daily: Object.freeze({
        count: dailyState.count, best: dailyState.best, lastDay: dailyState.lastDay,
        claimed: Object.freeze(dailyState.claimed.slice()),
        nextRewardIn: dailyNext.inDays, nextReward: dailyNext,
        claimable: dailyClaim ? Object.freeze({ day: dailyClaim.day, kp: dailyClaim.kp, gems: dailyClaim.gems, bucks: dailyClaim.bucks }) : null
      }),
      record: Object.freeze({ best: recordBest, today: todayDepth, gap: Math.max(0, recordBest - todayDepth) }),
      ghost: ghostFor(state, now),
      divePack: packStatus,
      divePack2: pack2Status,
      deeperAvailable: deeperAvailable,
      golden: goldenPrompt ? Object.freeze({ promptId: goldenPrompt.id, bucks: GOLDEN_BUCKS, gems: GOLDEN_GEMS, kp: GOLDEN_KP, active: !fresh && !closed && !answered[goldenPrompt.id] }) : null,
      pets: state.pets, goldenDive: goldenDiveFor(today, dive), bugdex: Math.max(0, Math.floor(Number(options.bugdex) || 0)),
      today: Object.freeze({ depth: todayDepth, bestStreak: todayStreak, correct: todayCorrect, quick: todayBase.quick || 0 }),
      milestone: Object.freeze({
        step: MILESTONE_STEP, paid: Object.freeze(milestonePaid), next: milestoneNext, prev: milestonePrev, pct: milestonePct,
        nextBucks: milestoneNext ? MILESTONE_BUCKS + (milestoneBonus ? MILESTONE_BONUS_BUCKS : 0) : 0,
        nextKp: milestoneNext && milestoneBonus ? MILESTONE_BONUS_KP : 0
      }),
      missions: Object.freeze(missionRows),
      quick: Object.freeze({ used: quickUsed, max: QUICK_MAX_PER_DIVE, kp: QUICK_KP }),
      comeback: Object.freeze({
        active: comebackActive, pct: comebackActive ? comebackRaw.pct : 0,
        until: comebackActive ? comebackRaw.until : 0,
        remainingMs: comebackActive ? Math.max(0, comebackRaw.until - atMs) : 0,
        dive: comebackRaw.dive
      }),
      addict: Object.freeze({ drops: state.addict.drops, jackpots: state.addict.jackpots })
    });
  };
  /* Decide one answer.  Nothing is written here: the caller applies the patch
     through the app's own guarded save. */
  const answer = (rawState, promptId, text, now, opts) => {
    const options = opts || {};
    const unlimited = options.unlimited === true;
    const state = normalize(rawState);
    const today = dayKey(now);
    const nowMs = nowMsOf(now);
    const prompt = PROMPT_BY_ID[promptId];
    if (!prompt) return { ok: false, reason: 'unknown prompt' };
    const typed = String(text == null ? '' : text).trim();
    /* The clock passing is an answer too: it spends the slot and pays nothing.
       A wrong answer never sets the depth, because only right ones go deeper. */
    if (!typed && options.timeout !== true) return { ok: false, reason: 'write an answer first' };
    if (unlimited) {
      const found = answerRarity(prompt, options.locale, typed);
      const timedOut = options.timeout === true;
      if (prompt.filter && typed && !timedOut && !constraintMatches(prompt.filter, typed)) return { ok: false, reason: 'not accepted', unlimited: true };
      const weird = !timedOut && typed && found === null ? weirdness(typed, options.locale) : null;
      if (weird && (weird.gibberish || prompt.tag)) return { ok: false, reason: 'not accepted', unlimited: true };
      const rarity = timedOut || !typed ? prompt.rarity : (found || weird.rarity);
      const baseDepth = timedOut || !typed ? 0 : (found ? RARITIES[found].m : weird.depth);
      const crit = baseDepth > 0 && critFor(today, promptId, typed);
      const depth = crit ? Math.round(baseDepth * 1.4) : baseDepth;
      return {
        ok: true, unlimited: true, correct: depth > 0, rarity: rarity,
        answerRarity: found, promptRarity: prompt.rarity, timedOut: timedOut,
        weird: weird !== null, weirdScore: weird ? weird.score : 0,
        weirdBand: weird ? weird.band : null, listed: found !== null,
        depth: depth, crit: crit, ballast: 1, xp: 0, gems: 0, bonus: 0, bucks: 0, bucksBase: 0, bucksInterest: 0, interest: 0, cashInterest: 0, bucksBalance: state.bucks, treasureBucks: 0, treasures: [], perfectBucks: 0, answer: typed,
        promptId: promptId, reason: null, state: state
      };
    }
    const staleDay = state.date !== today;
    const comebackBefore = state.addict.comeback;
    const comebackActive = !staleDay && comebackBefore.pct > 0 && comebackBefore.until >= nowMs && comebackBefore.dive === state.dive;
    const hadOrder = validPromptList(state.order, true);
    if (staleDay) {
      /* A save from another day: today's dive starts clean, the shelf carries. */
      state.answered = {}; state.date = today;
      state.xp = 0; state.correct = 0; state.krillion = 0; state.depth = 0; state.answers = 0;
      state.dive = 1; state.cursor = 0;
      state.vouchers = []; state.jokers = []; state.shopSeen = [];
      delete state.shieldUsedDive; delete state.abyssCutDive; delete state.lavaSinks; delete state.shopRerolls; delete state.jokerLevels;
      if (state.streak !== undefined) state.streak = 0;
      if (hadOrder) {
        state.order = [];
        const freshOrder = ensureOrder(state, now, options).state;
        Object.assign(state, freshOrder);
      }
    }
    /* The level the krill holds when the answer is given is the one that pays:
       the KP of this answer cannot lift its own XP or gems. */
    const kpBefore = state.lifetime.kp;
    const levelBefore = levelFor(kpBefore);
    const buffs = buffsFor(levelBefore);
    const friendBuffs = friendBuffsFor(levelBefore);
    const dayCount = dayPromptsFor(state, levelBefore);
    /* Only today's shelf is today's dive: a prompt left over from before
       midnight must not spend a slot of the new day's sea. */
    const shelfNow = validPromptList(state.order, true)
      ? orderShelf(state.order, state.cursor, dayCount)
      : classicShelf(today, state.cursor, dayCount);
    if (!shelfNow.some((p) => p.id === promptId)) return { ok: false, staleDay: staleDay, reason: "that prompt is not on today's shelf" };
    if (state.answered[promptId]) return { ok: false, reason: 'you already dived this one today' };
    if (Object.keys(state.answered).length >= dayCount) return { ok: false, reason: 'all the prompts a day are the dive' };
    const found = answerRarity(prompt, options.locale, typed);
    const packPowerup = activePowerupFor(state, promptId, today);
    const rescuePowerup = !!(packPowerup && packPowerup.id === 'second-chance');
    const skipPowerup = !!(packPowerup && packPowerup.id === 'skip');
    const timedOut = options.timeout === true || options.skip === true || skipPowerup;
    /* A listed answer keeps its own tier.  An unlisted answer is no longer a
       miss: its local weirdness score chooses a depth band.  A timeout still
       stays on the surface and banks nothing. */
    const weird = !timedOut && typed && found === null ? weirdness(typed, options.locale) : null;
    if (weird && (weird.gibberish || prompt.tag) && !rescuePowerup) return { ok: false, reason: 'not accepted', staleDay: staleDay };
    if (prompt.filter && !timedOut && typed && found === null && !constraintMatches(prompt.filter, typed) && !rescuePowerup) return { ok: false, reason: 'not accepted', staleDay: staleDay };
    const paidRarity = timedOut || !typed ? null : (found || (rescuePowerup ? 'common' : (weird ? weird.rarity : null)));
    const isCorrect = paidRarity !== null;
    const promptPos = shelfNow.findIndex((p) => p.id === promptId) + 1;
    const event = deepEventFor(today, promptPos, dayCount);
    const boss = promptPos === 7;
    const prevPrompt = promptPos > 1 ? shelfNow[promptPos - 2] : null;
    const prevRec = prevPrompt ? state.answered[prevPrompt.id] : null;
    const oldmapActive = !!(prevRec && prevRec.event && prevRec.event.type === 'oldmap');
    const rewardRarity = oldmapActive && paidRarity ? 'legendary' : paidRarity;
    const baseDepth = paidRarity === null ? 0 : (oldmapActive ? Math.max(RARITIES[paidRarity].m, RARITIES.legendary.m) : (found ? RARITIES[found].m : (rescuePowerup ? RARITIES.common.m : (weird ? weird.depth : RARITIES.common.m))));
    const streakBefore = state.streak || 0;
    const streakAfter = isCorrect ? streakBefore + 1 : 0;
    const zone = zoneActiveFor(state, state.depth);
    const zoneHazard = zone.hazard ? HAZARD_BY_ID[zone.hazard] : null;
    const pattern = patternFor(prompt);
    const patternFeatured = patternOfDay(today);
    const patternBonus = isCorrect && patternUnlocked(state) && pattern.id === patternFeatured;
    const zonePromptId = zonePromptFor(zone.id, today);
    const zonePromptBonus = isCorrect && zone.promptBonus && zonePromptId === promptId;
    let streakMult = streakMultFor(streakAfter);
    if (zoneHazard && zoneHazard.effect === 'streakAdd') streakMult = Math.max(1, streakMult + zoneHazard.value);
    const vouchers = state.mode === 'classic' ? [] : state.vouchers;
    const jokers = state.mode === 'classic' ? [] : state.jokers;
    const fx = fxFor(state);
    /* v19-72 pet dive bonuses: supplied by the app from active pet rentals.
       Absent (null) keeps every dive formula exactly as it was before pets. */
    const petFx = options.petFx && typeof options.petFx === 'object' && !Array.isArray(options.petFx) ? options.petFx : null;
    const activeSet = activeSetFor(state);
    const setId = activeSet ? activeSet.id : null;
    const rankTier = Math.max(1, Math.floor(Number(options.rankTier) || 1));
    const rankMult = rankMultFor(rankTier);
    let critPct = vouchers.includes('level-crittingdeeep') ? critPctFor(options.playerLevel) : CRIT_BASE_PCT;
    if (vouchers.includes('critical-current')) critPct = Math.min(100, critPct + 1);
    if (jokers.includes('lucky-fin')) critPct = Math.min(100, critPct + 1);
    critPct = Math.min(100, critPct + friendBuffs.critPct);
    if (setId === 'second-sun') critPct = Math.min(100, critPct + 4);
    if (setId === 'critting-like-crazy' && critClockActive(now)) critPct = 10;
    if (fx.critPct) critPct = Math.min(100, critPct + Number(fx.critPct));
    if (petFx && Number(petFx.critPct) > 0) critPct = Math.min(100, critPct + Number(petFx.critPct));
    const crit = baseDepth > 0 && critFor(today, promptId, typed, critPct);
    let depthMult = 1;
    if (packPowerup && packPowerup.id === 'double') depthMult *= 2;
    if (vouchers.includes('planktonic') && paidRarity === 'common') depthMult *= 1.2;
    if (jokers.includes('rare-is-good') && paidRarity === 'rare') depthMult *= 1.25;
    if (jokers.includes('deep-diver') && baseDepth >= 150) depthMult *= 1.15;
    if (vouchers.includes('rank-deep')) depthMult *= rankMult;
    if (boss) depthMult *= 2;
    if (oldmapActive && paidRarity) depthMult *= 2;
    depthMult *= streakMult;
    if (fx.depthPct) depthMult *= 1 + Number(fx.depthPct);
    if (petFx && Number(petFx.depthPct) > 0) depthMult *= 1 + Number(petFx.depthPct) / 100;
    if (fx.rarePct && (rewardRarity === 'rare' || rewardRarity === 'legendary' || rewardRarity === 'krillion')) depthMult *= 1 + Number(fx.rarePct);
    if (fx.krillionPct && rewardRarity === 'krillion') depthMult *= 1 + Number(fx.krillionPct);
    if (fx.bossPct && boss) depthMult *= 1 + Number(fx.bossPct);
    if (fx.abyssDepthPct && baseDepth >= 600) depthMult *= 1 + Number(fx.abyssDepthPct);
    if (fx.streakPct && streakAfter > 0) depthMult *= 1 + Number(fx.streakPct);
    if (comebackActive) depthMult *= 1 + comebackBefore.pct;
    const critMult = (vouchers.includes('critical-current') ? 1.6 : 1.4) + (Number(fx.critMultAdd) || 0);
    /* Krilli Bucks are ballast: every buck on hand lightens the Krillion by
       0.2% of the depth an answer would reach, floored at half depth.  The
       balance is read before this answer's payout, and wrong/timeout answers
       still sink 0 m. */
    const ballast = Math.max(0.5, Math.min(1, 1 - 0.002 * Math.max(0, Number(state.bucks) || 0)));
    let depth = paidRarity === null ? 0 : Math.round(baseDepth * depthMult * ballast * (crit ? critMult : 1));
    if (setId === 'og-krillion' && depth > 0) depth = Math.round(depth * 1.2);
    if (paidRarity === 'common' && fx.commonFlat) depth += Math.round(Number(fx.commonFlat));
    if (depth > 0 && weird && fx.weirdPct) depth = Math.round(depth * (1 + Number(fx.weirdPct)));
    let upDown = false, upDownXp = 0, upDownDepth = 0;
    if (setId === 'up-down' && paidRarity !== null && (hashDate('up-down|' + today + '|' + promptId + '|' + typed) % UP_DOWN_RATE) === 0) {
      upDown = true;
      upDownDepth = 1 + (hashDate('up-down-x|' + today + '|' + promptId + '|' + typed) % UP_DOWN_MAX_M);
      upDownXp = upDownDepth;
      depth += upDownDepth;
    }
    /* v19-63 zone hazard/reward, pattern bonus and zone prompt bonus. */
    if (depth > 0 && zoneHazard && zoneHazard.effect === 'depthPct') depth = Math.round(depth * (1 + zoneHazard.value));
    if (depth > 0 && zone.reward.depthPct) depth = Math.round(depth * (1 + Number(zone.reward.depthPct)));
    if (depth > 0 && patternBonus) depth = Math.round(depth * (1 + PATTERN_BONUS_DEPTH_PCT));
    if (depth > 0 && zonePromptBonus) depth = Math.round(depth * 1.05);
    /* Ten metres per point and 7 prompts make 7,000 m the Classic ceiling;
       bonuses can push an answer deep, never past the ruler. */
    if (state.mode === 'classic' && depth > MAX_DEPTH) depth = MAX_DEPTH;
    /* v19-53: no per-answer dive interest.  Cashout interest is computed
       below, only when this answer opens a shop milestone. */
    let zap = false, zapXp = 0, zapKp = 0;
    if (setId === 'eeleckriking' && paidRarity !== null && (hashDate('eeleckriking|' + today + '|' + promptId + '|' + typed) % EELEK_RATE) === 0) {
      zap = true; zapXp = EELEK_XP; zapKp = EELEK_KP;
    }
    /* The level's +5% XP and +5% gems apply here, rounded down, so the player
       is paid exactly what the rules promise at the level they hold. */
    const friendPct = Number(fx.friendPct) || 0;
    let xpMult = 1 + buffs.xpPct / 100 + (friendBuffs.xpPct / 100) * (1 + friendPct) + (Number(fx.xpPct) || 0);
    if (petFx && Number(petFx.xpPct) > 0) xpMult += Number(petFx.xpPct) / 100;
    if (setId === 'reefs-are-good') xpMult += Number(fx.reefXpPct) || 0;
    if (fx.xpBankPct) xpMult += Math.min(0.25, Number(fx.xpBankPct) * Math.floor((Number(state.lifetime.xp) || 0) / 1000));
    if (zone.reward.xpPct) xpMult += Number(zone.reward.xpPct) || 0;
    let gemMult = 1 + buffs.gemsPct / 100 + (friendBuffs.gemsPct / 100) * (1 + friendPct) + (Number(fx.gemPct) || 0);
    if (petFx && Number(petFx.gemPct) > 0) gemMult += Number(petFx.gemPct) / 100;
    if (zone.reward.gemPct) gemMult += Number(zone.reward.gemPct) || 0;
    if (zoneHazard && zoneHazard.effect === 'gemPct') gemMult = Math.max(0, gemMult + zoneHazard.value);
    const knowledgeMult = vouchers.includes('rarities-knowledge') && rewardRarity ? RARITIES[rewardRarity].order : 1;
    const once = jokers.includes('once-in-a-lifetime') && paidRarity === 'krillion';
    const onceXp = once ? 10000 : 0;
    const onceGems = once ? 10 : 0;
    const onceBucks = once ? 100 : 0;
    const onceCoins = once ? 100 : 0;
    const treaoceanBucks = vouchers.includes('treaocean') && paidRarity !== null ? 0.05 : 0;
    let faucetCutMs = (vouchers.includes('faucet-tishark') && paidRarity ? (FAUCET_CUT_MS[paidRarity] || 0) : 0) + (once ? 2000 : 0) + (paidRarity !== null && fx.faucetCutMs ? Number(fx.faucetCutMs) : 0);
    const voucherXpMult = vouchers.includes('deep-knowledge') ? 1.15 : 1;
    const xpBase = paidRarity === null ? 0 : Math.floor(payFor(rewardRarity) * xpMult * knowledgeMult * voucherXpMult);
    const playerLevel = Math.max(0, Math.floor(Number(options.playerLevel) || 0));
    const oceanUnlocked = playerLevel >= OCEANIC_LEVEL;
    const oceanic = paidRarity !== null && oceanUnlocked && (hashDate('oceanic|' + today + '|' + promptId + '|' + typed) % OCEANIC_RATE) === 0;
    const oceanicMult = oceanic ? OCEANIC_MULT * (1 + (Number(fx.oceanicXpPct) || 0)) : 1;
    let pearly = false, pearlyMult = 1, pearlyNext = null;
    if (setId === 'treasurer' && paidRarity !== null) {
      if ((hashDate('pearly|' + today + '|' + promptId + '|' + typed) % PEARLY_RATE) === 0) {
        pearly = true; pearlyMult = PEARLY_MULT; pearlyNext = { at: nowMs, mult: PEARLY_MULT };
      } else if (state.pearly) pearlyMult = pearlyMultAt(state.pearly, nowMs);
    }
    if (fx.pearlyAdd && (pearly || state.pearly)) pearlyMult += Number(fx.pearlyAdd);
    const xp = Math.floor(xpBase * pearlyMult * oceanicMult) + onceXp + upDownXp + zapXp;
    let kpEarn = paidRarity === null ? 0 : kpForAnswer(rewardRarity);
    if (boss) kpEarn *= 2;
    if (paidRarity !== null && fx.kpFlat) kpEarn += Math.floor(Number(fx.kpFlat));
    if (boss && paidRarity !== null && fx.bossKp) kpEarn += Math.floor(Number(fx.bossKp));
    if (paidRarity !== null && petFx && Number(petFx.kpPerCorrect) > 0) kpEarn += Math.floor(Number(petFx.kpPerCorrect));
    if (boss && paidRarity !== null && petFx && Number(petFx.bossKp) > 0) kpEarn += Math.floor(Number(petFx.bossKp));
    if (paidRarity !== null && zone.reward.kpFlat) kpEarn += Math.floor(Number(zone.reward.kpFlat) || 0);
    if (patternBonus) kpEarn += PATTERN_BONUS_KP;
    if (zonePromptBonus) kpEarn += 1;
    kpEarn += zapKp;
    /* Speed Krillibucks: only a correct answer with a reported clock remaining
       earns them.  The model clamps leftMs to the prompt's base timer; missing
       leftMs (old callers, timeouts, wrong answers) pays 0. */
    let timerBaseMs = buffs.timerMs + Math.round((Number(fx.timerMs) || 0) + (Number(fx.levelBreathMs) || 0) * Math.floor(levelBefore / 10));
    if (packPowerup && packPowerup.id === 'freeze') timerBaseMs += POWERUP_FREEZE_MS;
    if (zoneHazard && zoneHazard.effect === 'timerMs') timerBaseMs = Math.max(1000, timerBaseMs + zoneHazard.value);
    const leftKnown = options.leftMs !== undefined && options.leftMs !== null && Number.isFinite(Number(options.leftMs));
    const leftMs = leftKnown ? Math.max(0, Math.min(timerBaseMs, Number(options.leftMs))) : 0;
    let speedMult = 1 + (Number(fx.speedPct) || 0);
    if (petFx && Number(petFx.speedPct) > 0) speedMult += Number(petFx.speedPct) / 100;
    if (vouchers.includes('speed-tide')) speedMult += 0.5;
    if (jokers.includes('quick-fin')) speedMult *= 2;
    let speedBucks = 0;
    if (paidRarity !== null && leftKnown) {
      speedBucks = SPEED_MAX * (leftMs / timerBaseMs) * speedMult;
      if (jokers.includes('snap-jaw') && leftMs >= timerBaseMs / 2) speedBucks += SPEED_SNAP_BONUS;
      speedBucks = round2(Math.max(0, speedBucks));
    }
    /* v19-73 Quick: a correct answer in the first half of the clock pays
       +1 KP, at most twice per dive.  The existing speed Krillibucks are
       unchanged and remain the only money paid for speed. */
    const quickBefore = state.addict.quick;
    const quickUsedBefore = quickBefore.date === today && quickBefore.dive === state.dive ? quickBefore.count : 0;
    const quick = paidRarity !== null && leftKnown && leftMs >= timerBaseMs * QUICK_LEFT_PCT && quickUsedBefore < QUICK_MAX_PER_DIVE;
    const quickKp = quick ? QUICK_KP : 0;
    kpEarn += quickKp;
    const quickUsedAfter = quickUsedBefore + (quick ? 1 : 0);
    const eventBucks = event && event.type === 'chest' ? 3 + Math.floor(Number(fx.chestBucks) || 0) : 0;
    const petBossBucks = boss && paidRarity !== null && petFx && Number(petFx.bossBucks) > 0 ? Number(petFx.bossBucks) : 0;
    const petCorrectBucks = isCorrect && paidRarity !== null && petFx && Number(petFx.bucksPerCorrect) > 0 ? Number(petFx.bucksPerCorrect) : 0;
    const eventKp = event && event.type === 'whale' ? 15 + Math.floor(Number(fx.whaleKp) || 0) : 0;
    const shieldBefore = state.shieldUsedDive !== state.dive;
    const shieldBlocked = !!(event && event.type === 'urchin' && shieldBefore);
    const eventTimerCutMs = event && event.type === 'urchin' && !shieldBlocked ? Math.max(0, 3000 - Math.floor(Number(fx.urchinCutMs) || 0)) : 0;
    const next = normalize(Object.assign({}, state, { answered: Object.assign({}, state.answered), date: today }));
    const nextRec = { correct: isCorrect, xp: xp, depth: depth, rarity: paidRarity || prompt.rarity };
    if (crit) nextRec.crit = true;
    nextRec.interest = 0;
    if (typed) nextRec.text = typed.slice(0, 200);
    if (event && !shieldBlocked) nextRec.event = { type: event.type };
    next.answered[promptId] = nextRec;
    if (validPromptList(next.order, true)) next.seen = markSeenList(next.seen, [promptId]);
    let totalXp = 0, correct = 0, krillion = 0, best = 0, depthSum = 0, answers = 0, diveInterest = 0;
    for (const id of Object.keys(next.answered)) {
      const rec = next.answered[id];
      answers += 1;
      totalXp += rec.xp;
      diveInterest += Number(rec.interest) || 0;
      if (rec.correct !== true) continue;
      correct += 1;
      if (rec.rarity === 'krillion') krillion += 1;
      if (rec.depth > best) best = rec.depth;
      depthSum += rec.depth;
    }
    /* Cumulative depth (all modes except legacy saves): every paid answer
       adds its metres to the dive total.  Classic cannot pass 7,000 m;
       rewards tied to depth are capped at the ruler ceiling. */
    if (state.mode && state.mode !== 'legacy') best = depthSum;
    if (state.mode === 'classic' && best > MAX_DEPTH) best = MAX_DEPTH;
    const rewardDepth = Math.min(best, MAX_DEPTH);
    /* v19-53 ancient treasure: crossing cumulative best-depth thresholds pays
       once per dive (never retroactively on an old save). */
    const prevBestDepth = Number(state.depth) || 0;
    const treasures = TREASURE_DEPTHS.filter((t) => prevBestDepth < t.depth && best >= t.depth);
    const treasureBucks = treasures.reduce((a, t) => a + t.bucks, 0);
    /* v19-73 depth milestones: every 500 m pays +1 Krillibuck once per dive;
       1,500 / 3,000 / 4,500 / 6,000 m pay one extra buck and +1 KP. */
    const milestoneBefore = state.addict.milestones;
    const milestonePaidBefore = milestoneBefore.date === today && milestoneBefore.dive === state.dive ? milestoneBefore.paid : [];
    const newMilestones = paidRarity === null ? [] : MILESTONE_DEPTHS.filter((d) => prevBestDepth < d && best >= d && !milestonePaidBefore.includes(d));
    const milestoneRowsOut = newMilestones.map((d) => {
      const bonus = MILESTONE_BONUS_DEPTHS.includes(d);
      return { depth: d, bucks: MILESTONE_BUCKS + (bonus ? MILESTONE_BONUS_BUCKS : 0), kp: bonus ? MILESTONE_BONUS_KP : 0 };
    });
    const milestoneBucks = milestoneRowsOut.reduce((a, m) => a + m.bucks, 0);
    const milestoneKp = milestoneRowsOut.reduce((a, m) => a + m.kp, 0);
    kpEarn += milestoneKp;
    const milestonePaidAfter = MILESTONE_DEPTHS.filter((d) => milestonePaidBefore.includes(d) || newMilestones.includes(d));
    /* v19-73 loot: deterministic rare drop on a correct deep answer. */
    const loot = paidRarity !== null ? lootFor(today, promptId, promptPos, best) : null;
    const lootBucks = loot ? loot.bucks : 0;
    const lootGems = loot ? loot.gems : 0;
    const lootKp = loot ? loot.kp : 0;
    if (lootKp) kpEarn += lootKp;
    /* v19-73 records: personal best (lifetime) and today's best. */
    const recordBefore = Number(state.lifetime.best) || 0;
    const recordKey = today + ':' + state.dive;
    const recordBroken = isCorrect && best > recordBefore && state.addict.recordDive !== recordKey;
    const todayRaw = state.addict.today;
    const todayBefore = todayRaw.date === today ? todayRaw : {
      date: today,
      depth: staleDay ? 0 : prevBestDepth,
      bestStreak: staleDay ? 0 : streakBefore,
      correct: staleDay ? 0 : (Number(state.correct) || 0),
      quick: 0
    };
    const todayAfter = {
      date: today,
      depth: Math.max(todayBefore.depth, best),
      bestStreak: Math.max(todayBefore.bestStreak, streakAfter),
      correct: todayBefore.correct + (isCorrect ? 1 : 0),
      quick: todayBefore.quick + (quick ? 1 : 0)
    };
    /* Reefs Are Good: count each distinct jellyfish depth newly passed by
       this dive's best depth, once per critter depth, capped at +100%. */
    let reefPassed = 0;
    let reefJellies = Number.isSafeInteger(state.reefJellies) ? state.reefJellies : 0;
    if (setId === 'reefs-are-good' && paidRarity !== null) {
      const prevBest = state.depth || 0;
      for (const d of JELLY_DEPTHS) if (prevBest < d && best >= d) reefPassed += 1;
      if (reefPassed > 0) reefJellies = Math.min(REEF_CAP, reefJellies + reefPassed);
    }
    let abyssCut = 0;
    if (setId === 'abyss-watcher' && paidRarity !== null && best >= ABYSS_DEPTH && state.abyssCutDive !== state.dive) abyssCut = ABYSS_CUT_MS;
    let lavaCut = 0, lavaSinks = Number.isSafeInteger(state.lavaSinks) ? state.lavaSinks : 0;
    if (setId === 'lava-lamp' && paidRarity !== null) {
      lavaSinks = Math.min(1000, lavaSinks + 1);
      if ((hashDate('lava-lamp|' + today + '|' + promptId + '|' + typed) % LAVA_CUT_CHANCE) === 0) lavaCut = LAVA_CUT_MS;
    }
    const bonus = Math.floor(rewardDepth * DEPTH_BONUS_PER_METRE * buffs.depthMult);
    const gemVoucherMult = vouchers.includes('gem-polisher') ? 1.25 : 1;
    const gemCollectorGems = jokers.includes('gem-collector') ? correct * 2 : 0;
    const planktonPearlGems = vouchers.includes('plankton-pearls')
      ? Object.keys(next.answered).reduce((n, id) => {
        const rec = next.answered[id];
        return n + (rec.correct === true && rec.rarity === 'common' ? 1 : 0);
      }, 0) : 0;
    const goldenPrompt = goldenForShelf(today, shelfNow);
    const goldenHit = !!(isCorrect && goldenPrompt && goldenPrompt.id === promptId);
    const goldenBucks = goldenHit ? GOLDEN_BUCKS : 0;
    const goldenGems = goldenHit ? GOLDEN_GEMS : 0;
    const goldenKp = goldenHit ? GOLDEN_KP : 0;
    let goldenPayout = 0;
    kpEarn += goldenKp;
    const gems = Math.floor((Math.floor(rewardDepth * GEM_PER_METRE) + krillion) * gemMult * gemVoucherMult) + gemCollectorGems + planktonPearlGems + Math.floor(Number(fx.gemBankFlat) || 0) * Math.floor(rewardDepth / 1000) + goldenGems;
    const goldenDive = goldenDiveFor(today, state.dive);
    if (goldenDive) kpEarn *= 2;
    const kpAfter = kpBefore + kpEarn + eventKp * (goldenDive ? 2 : 1);
    const levelAfter = levelFor(kpAfter);
    const dayCountAfter = dayPromptsFor(next, levelAfter);
    next.answers = answers; next.correct = correct; next.krillion = krillion;
    next.xp = totalXp; next.depth = best; next.gems = state.gems; next.bucks = state.bucks;
    next.lifetime.kp = kpAfter;
    if (goldenHit) {
      const goldenPack = normalizeDivePack(next.divePack);
      goldenPack.golden = { date: today, dive: state.dive, amount: round2(goldenPack.golden.amount + goldenBucks) };
      next.divePack = normalizeDivePack(goldenPack);
    }
    /* The dive closes the moment its last slot fills.  The ledger is the
       answered map under today's date, so replaying the same save answers the
       same prompts and closes once: the reward cannot be taken twice.  A
       level-up to 10 or 20 adds a prompt, so the day is not over yet. */
    const finished = Object.keys(next.answered).length >= dayCountAfter && Object.keys(state.answered).length < dayCountAfter;
    /* v19-79 Dive Pass: one point per correct answer and ten for closing a
       dive.  Experience is a lifetime number, claimed separately per level. */
    const passXpGain = (isCorrect ? PASS_XP_PER_ANSWER : 0) + (finished ? PASS_XP_PER_DIVE : 0);
    if (passXpGain > 0) {
      const passPack = normalizeDivePack2(next.divePack2);
      passPack.pass.xp = Math.min(PASS_XP_MAX, passPack.pass.xp + passXpGain);
      next.divePack2 = normalizeDivePack2(passPack);
    }
    /* v19-63 daily streak: count one completed dive day; rewards are claimed
       separately so the classic dive payout numbers stay unchanged. */
    const dailyBefore = state.daily || { version: 1, count: 0, lastDay: '', best: 0, claimed: [] };
    let dailyAfter = dailyBefore;
    if (finished && dailyBefore.lastDay !== today) {
      const consecutive = dailyBefore.lastDay === dayBefore(today);
      const countAfter = consecutive ? Math.min(100000, (dailyBefore.count || 0) + 1) : 1;
      dailyAfter = {
        version: 1, count: countAfter, lastDay: today,
        best: Math.max(Number(dailyBefore.best) || 0, countAfter),
        /* A missed day starts a fresh streak and a fresh reward track. */
        claimed: consecutive && Array.isArray(dailyBefore.claimed) ? dailyBefore.claimed.slice() : []
      };
    }
    /* v19-53 cashout interest: 1 per 10 Krillibucks held (max 5), paid only
       when this answer opens a shop milestone (prompt 5/10/15...).  The
       wallet includes this answer's immediate bucks, before depth payout. */
    const answeredCountAfter = Object.keys(next.answered).length;
    const shopUnlockedNow = rankTier >= SHOP_RANK_TIER && modeOf(next) !== 'classic';
    const shopMilestoneOpened = shopUnlockedNow
      ? (shopMilestones(dayCountAfter).find((m) => m === answeredCountAfter && !next.shopSeen.includes(m)) || 0)
      : 0;
    const walletBeforeInterest = round2(state.bucks + treaoceanBucks + onceBucks + speedBucks + eventBucks + treasureBucks + milestoneBucks + lootBucks);
    const petInterestBucks = shopMilestoneOpened > 0 && petFx && Number(petFx.interestBonus) > 0 ? Number(petFx.interestBonus) : 0;
    const petShopBucks = shopMilestoneOpened > 0 && petFx && Number(petFx.shopBonus) > 0 ? Number(petFx.shopBonus) : 0;
    const cashInterest = (shopMilestoneOpened > 0 ? interestFor(walletBeforeInterest) : 0) + petInterestBucks;
    nextRec.interest = cashInterest;
    const diveInterestTotal = round2(diveInterest + cashInterest);
    const diveDone = state.dive;
    const patch = Object.assign({}, next, {
      answered: Object.assign({}, next.answered),
      skins: { owned: state.skins.owned.slice(), equipped: state.skins.equipped },
      lifetime: Object.assign({}, state.lifetime)
    });
    patch.lifetime.kp = kpAfter;
    patch.streak = streakAfter;
    if (packPowerup) {
      const clearedPack = normalizeDivePack(patch.divePack);
      clearedPack.powerups.active = emptyPowerupActive();
      patch.divePack = normalizeDivePack(clearedPack);
      next.divePack = patch.divePack;
    }
    if (finished) {
      const closingPack = normalizeDivePack(patch.divePack);
      closingPack.capsules.ready = Math.min(1000000000, closingPack.capsules.ready + 1);
      goldenPayout = closingPack.golden.amount;
      if (goldenPayout > 0) closingPack.golden = emptyGolden();
      patch.divePack = normalizeDivePack(closingPack);
      next.divePack = patch.divePack;
    }
    if (dailyAfter !== dailyBefore) patch.daily = dailyAfter;
    if (setId === 'reefs-are-good' && reefPassed > 0) patch.reefJellies = reefJellies;
    if (pearlyNext) patch.pearly = pearlyNext;
    if (abyssCut > 0) patch.abyssCutDive = state.dive;
    if (shieldBlocked) patch.shieldUsedDive = state.dive;
    if (setId === 'lava-lamp' && paidRarity !== null) patch.lavaSinks = lavaSinks;
    faucetCutMs += abyssCut + lavaCut;
    if (state.lifetime.correct !== undefined || isCorrect) patch.lifetime.correct = (state.lifetime.correct || 0) + (isCorrect ? 1 : 0);
    if (boss && isCorrect) patch.lifetime.bosses = (state.lifetime.bosses || 0) + 1;
    const unlocked = [];
    /* Level 20 gives the Krillion Prime skin for free to a player who does not
       own it yet; owning it earlier still costs its 900 gems. */
    if (levelAfter >= 20 && patch.skins.owned.indexOf('krillion') < 0) {
      patch.skins.owned.push('krillion');
      unlocked.push('krillion');
    }
    /* A "go deeper" close pays only what the previous close did not: the
       snapshot in deeper.paid is the cumulative total already credited. */
    const deeperPaid = finished && modeOf(next) === 'balatro' && deeperActiveFor(state, today) > 0
      && patch.divePack2.deeper.date === today && patch.divePack2.deeper.dive === state.dive
      ? { xp: patch.divePack2.deeper.paid.xp, gems: patch.divePack2.deeper.paid.gems, payout: patch.divePack2.deeper.paid.payout }
      : null;
    if (finished) {
      const paidXp = deeperPaid ? Math.min(totalXp + bonus, deeperPaid.xp) : 0;
      const paidGems = deeperPaid ? Math.min(onceGems + gems + lootGems, deeperPaid.gems) : 0;
      patch.lifetime.xp = state.lifetime.xp + totalXp + bonus - paidXp;
      patch.lifetime.earned = state.lifetime.earned + onceGems + gems + lootGems - paidGems;
      patch.lifetime.gems = state.gems + onceGems + gems + lootGems - paidGems;
      patch.lifetime.dives = state.lifetime.dives + (deeperPaid ? 0 : 1);
      patch.lifetime.best = Math.max(state.lifetime.best, best);
      patch.gems = patch.lifetime.gems;
    } else if (onceGems || lootGems || goldenGems) {
      patch.gems = state.gems + onceGems + lootGems + goldenGems;
      patch.lifetime.gems = state.gems + onceGems + lootGems + goldenGems;
      patch.lifetime.earned = state.lifetime.earned + onceGems + lootGems + goldenGems;
    }
    /* Depth bucks are paid once, when the daily dive closes: one for every
       full 200 m of the deepest answer.  Dive interest is different: it was
       already paid into the wallet on each accepted sink, so it is added to
       the running balance here but never paid a second time at the end. */
    const baseBucks = bucksForDepth(best);
    const walletMid = round2(state.bucks + cashInterest + treaoceanBucks + onceBucks + speedBucks + milestoneBucks + lootBucks);
    const gillsDiv = Number(fx.gillsDiv) === 4 ? 4 : 5;
    const gills = finished && vouchers.includes('interesting-gills') ? Math.floor(walletMid / gillsDiv) + Math.floor(Number(fx.gillsFlat) || 0) : 0;
    const dividendM = Number(fx.dividendDiv) === 400 ? 400 : 500;
    const bucksDividend = finished && vouchers.includes('depth-dividend') ? Math.floor(rewardDepth / dividendM) : 0;
    const flatBucks = Math.max(0, Number(fx.baseBucks) || 0);
    const perfectBucks = finished && answers > 0 && correct === answers ? PERFECT_DIVE_BUCKS : 0;
    const petFinishBucks = finished && petFx && Number(petFx.finishBucks) > 0 ? Number(petFx.finishBucks) : 0;
    const payout = finished ? round2(baseBucks + gills + bucksDividend + flatBucks + perfectBucks + petFinishBucks) : 0;
    const deeperDelta = deeperPaid ? round2(Math.max(0, payout - deeperPaid.payout) + DEEPER_BUCKS) : payout;
    const bonusDateToday = finished && state.bonusDate !== today;
    const bonusBucks = bonusDateToday ? round2(payout * (1 + (Number(fx.dailyBonusPct) || 0))) : 0;
    const totalPayout = round2(deeperDelta + bonusBucks);
    let mapPieceFound = 0;
    if (finished) {
      /* v19-79 treasure map piece for a dive that reached 250 m, and the
         deeper snapshot for the next round of the same day. */
      const closingPack2 = normalizeDivePack2(patch.divePack2);
      if (best >= MAP_PIECE_MIN_DEPTH && closingPack2.maps.pieces < MAP_PIECES) {
        closingPack2.maps.pieces += 1;
        mapPieceFound = closingPack2.maps.pieces;
      }
      if (modeOf(next) === 'balatro') {
        const extraNow = deeperActiveFor(state, today);
        const priorRounds = closingPack2.deeper.date === today && closingPack2.deeper.dive === state.dive ? closingPack2.deeper.rounds : 0;
        const paidBase = deeperPaid || { xp: 0, gems: 0, payout: 0 };
        closingPack2.deeper = {
          date: today, dive: state.dive, extra: extraNow, rounds: priorRounds,
          /* The snapshot is what has been credited so far, never less than a
             previous close: a deeper zone can pay fewer gems than the one
             before it, and the player keeps the better total. */
          paid: extraNow >= DEEPER_MAX ? { xp: 0, gems: 0, payout: 0 } : {
            xp: round2(Math.max(paidBase.xp, totalXp + bonus)),
            gems: round2(Math.max(paidBase.gems, onceGems + gems + lootGems)),
            payout: round2(Math.max(paidBase.payout, payout))
          }
        };
      } else {
        closingPack2.deeper = emptyDeeper();
      }
      patch.divePack2 = normalizeDivePack2(closingPack2);
      next.divePack2 = patch.divePack2;
    }
    let totalBucks = round2(walletMid + eventBucks + treasureBucks + totalPayout + petBossBucks + petShopBucks + petCorrectBucks + goldenPayout);
    const petBucks = round2(petFinishBucks + petInterestBucks + petShopBucks + petBossBucks + petCorrectBucks);
    let wagerPayout = 0, wagerWon = false, wagerStake = 0;
    const wagerState = state.divePack.wager;
    const wagerActive = wagerState.date === today && wagerState.dive === state.dive && !wagerState.settled && wagerState.amount > 0;
    if (wagerActive) {
      wagerStake = wagerState.amount;
      if (finished) {
        wagerWon = Object.keys(next.answered).every((id) => next.answered[id].correct === true);
        wagerPayout = wagerWon ? round2(wagerState.amount * 2) : 0;
        const settledPack = normalizeDivePack(patch.divePack);
        settledPack.wager.settled = true;
        patch.divePack = normalizeDivePack(settledPack);
        next.divePack = patch.divePack;
      }
    }
    if (wagerPayout > 0) totalBucks = round2(totalBucks + wagerPayout);
    if (bonusDateToday) patch.bonusDate = today;
    if (finished || treaoceanBucks || onceBucks || eventBucks || speedBucks || treasureBucks > 0 || milestoneBucks > 0 || lootBucks > 0 || cashInterest > 0 || petBucks > 0 || goldenPayout > 0 || wagerPayout > 0) {
      patch.bucks = totalBucks;
      next.bucks = totalBucks;
    }
    /* v19-73 addict state is written on every answer so the HUD, missions,
       records and the comeback boost all agree with the ledger. */
    let comebackAfter = comebackBefore;
    if (finished) {
      if (best < recordBefore && recordBefore > 0) {
        comebackAfter = { until: nowMs + RECORD_BOOST_MS, pct: RECORD_BOOST_PCT, dive: state.dive + 1 };
      } else if (comebackBefore.until || comebackBefore.pct) {
        comebackAfter = { until: 0, pct: 0, dive: 0 };
      }
    }
    const recordDiveAfter = recordBroken ? recordKey : (state.addict.recordDive === recordKey ? state.addict.recordDive : '');
    const addictAfter = Object.assign({}, state.addict, {
      today: todayAfter,
      recordDive: recordDiveAfter,
      milestones: { date: today, dive: state.dive, paid: milestonePaidAfter },
      missions: state.addict.missions.date === today ? state.addict.missions : { date: today, claimed: [] },
      quick: { date: today, dive: state.dive, count: quickUsedAfter },
      comeback: comebackAfter,
      drops: state.addict.drops + (loot ? 1 : 0),
      jackpots: state.addict.jackpots + (loot && loot.type === 'jackpot' ? 1 : 0) + (goldenHit ? 1 : 0)
    });
    patch.addict = addictAfter;
    next.addict = addictAfter;
    const coinDrop = finished ? Math.floor(Number(fx.coinDrop) || 0) : 0;
    const seepingCoins = (finished && jokers.includes('seeping-coins') ? Math.floor(rewardDepth / 1000) : 0) + coinDrop;
    let jokerLevelsOut = null;
    if (state.mode === 'balatro' && jokers.length > 0 && (Object.keys(next.answered).length % 5) === 0) {
      const lv = Object.assign({}, state.jokerLevels || {});
      for (const id of jokers) lv[id] = Math.min(5, (Number(lv[id]) || 1) + 1);
      patch.jokerLevels = lv;
      next.jokerLevels = lv;
      jokerLevelsOut = lv;
    }
    const prevAch = Array.isArray(state.achievements) ? state.achievements : [];
    const newlyAch = achievementsFor(patch).filter((id) => prevAch.indexOf(id) < 0);
    if (newlyAch.length || Array.isArray(state.achievements)) patch.achievements = prevAch.concat(newlyAch);
    return {
      ok: true, correct: isCorrect, timedOut: timedOut,
      skipped: skipPowerup || options.skip === true,
      powerup: packPowerup ? Object.freeze({ id: packPowerup.id, promptId: packPowerup.promptId }) : null,
      golden: Object.freeze({ promptId: goldenPrompt ? goldenPrompt.id : null, hit: goldenHit, bucks: goldenBucks, pending: patch.divePack.golden.amount, paid: goldenPayout, gems: goldenGems, kp: goldenKp }),
      wager: Object.freeze({ active: wagerActive, stake: wagerStake, won: wagerWon, payout: wagerPayout, settled: wagerActive && finished === true }),
      capsuleReady: patch.divePack.capsules.ready,
      passXp: passXpGain, passLevel: passLevelFor(normalizeDivePack2(patch.divePack2).pass.xp), mapPiece: mapPieceFound,
      deeper: Object.freeze({ active: deeperPaid !== null, extra: deeperActiveFor(patch, today), paidBack: deeperPaid ? deeperPaid.payout : 0, bonus: deeperPaid ? DEEPER_BUCKS : 0 }),
      petFx: petFx ? Object.freeze(Object.assign({}, petFx)) : null, petBucks: petBucks,
      rarity: paidRarity || prompt.rarity, answerRarity: found,
      weird: weird !== null, weirdScore: weird ? weird.score : 0,
      weirdBand: weird ? weird.band : null, listed: found !== null,
      promptRarity: prompt.rarity, depth: depth, crit: crit, ballast: ballast, bestDepth: best, xp: xp,
      gems: (finished ? gems : 0) + onceGems + lootGems + (finished ? 0 : goldenGems), gemsToday: gems + onceGems + lootGems, gemsDepth: gems, gemsLoot: lootGems, goldenGems: goldenGems,
      gemsCollector: gemCollectorGems, gemsPlankton: planktonPearlGems, bonus: finished ? bonus : 0,
      bucks: round2((finished ? totalPayout : 0) + treaoceanBucks + onceBucks + eventBucks + speedBucks + treasureBucks + cashInterest + petBossBucks + petShopBucks + petCorrectBucks + milestoneBucks + lootBucks + goldenPayout + wagerPayout), goldenBucks: goldenBucks, goldenPaid: goldenPayout, wagerPayout: wagerPayout, bucksBase: baseBucks, bucksInterest: diveInterestTotal, interest: cashInterest, cashInterest: cashInterest, bucksGills: gills, bucksDividend: bucksDividend, bucksBalance: totalBucks,
      treasureBucks: treasureBucks, treasures: treasures.map((t) => ({ depth: t.depth, bucks: t.bucks })), perfectBucks: perfectBucks,
      milestoneBucks: milestoneBucks, milestoneKp: milestoneKp, milestones: milestoneRowsOut.map((m) => Object.freeze(m)),
      loot: loot ? Object.freeze({ type: loot.type, bucks: loot.bucks, gems: loot.gems, kp: loot.kp }) : null,
      lootBucks: lootBucks, lootGems: lootGems, lootKp: lootKp,
      quick: quick, quickKp: quickKp, quickUsed: quickUsedAfter, quickMax: QUICK_MAX_PER_DIVE,
      recordBroken: recordBroken, recordPrev: recordBefore, recordNow: Math.max(recordBefore, best), todayBest: todayAfter.depth, recordGap: Math.max(0, recordBefore - todayAfter.depth),
      comeback: comebackActive, comebackPct: comebackActive ? comebackBefore.pct : 0,
      comebackNext: comebackAfter.pct > 0 ? Object.freeze({ pct: comebackAfter.pct, until: comebackAfter.until, dive: comebackAfter.dive }) : null,
      speedBucks: speedBucks, speedLeftMs: leftMs, speedMult: speedMult, speedTimerMs: timerBaseMs,
      oceanic: oceanic, oceanicMult: oceanicMult, oceanUnlocked: oceanUnlocked,
      pearly: pearly, pearlyMult: pearlyMult, pearlyState: pearlyNext,
      upDown: upDown, upDownDepth: upDownDepth, upDownXp: upDownXp,
      zap: zap, zapXp: zapXp, zapKp: zapKp,
      setId: setId, reefPassed: reefPassed, reefJellies: reefJellies, reefBonusPct: setId === 'reefs-are-good' ? Math.min(REEF_CAP, reefJellies) : 0,
      abyssCutMs: abyssCut, lavaSinks: lavaSinks, lavaCutMs: lavaCut,
      dailyBonus: bonusDateToday, bonusBucks: bonusBucks,
      treaoceanBucks: treaoceanBucks, once: once, onceXp: onceXp, onceGems: onceGems, onceBucks: onceBucks, onceCoins: onceCoins,
      seepingCoins: seepingCoins, coins: onceCoins + seepingCoins, faucetCutMs: faucetCutMs, critChancePct: critPct, fx: Object.freeze(fx), jokerLevels: jokerLevelsOut,
      totalXp: totalXp + (finished ? bonus : 0), finished: finished, dayPrompts: dayCountAfter,
      goldenDive: goldenDive, kpDiveMult: goldenDive ? 2 : 1,
      kp: kpEarn, kpGolden: goldenKp, kpEvent: eventKp, kpTotal: kpAfter, levelBefore: levelBefore, levelAfter: levelAfter,
      levelUp: levelAfter > levelBefore, unlocked: unlocked,
      boss: boss, bossMult: boss ? 2 : 1, streak: streakAfter, streakBefore: streakBefore, streakMult: streakMult,
      combo: streakAfter, comboMult: streakMult, comboBroken: isCorrect === false && streakBefore >= 3,
      perfect: finished && Object.keys(next.answered).length > 0 && Object.keys(next.answered).every((id) => next.answered[id].correct === true),
      pattern: Object.freeze({ id: pattern.id, name: pattern.name, featured: pattern.id === patternFeatured, bonus: patternBonus }),
      zone: Object.freeze({ id: zone.id, name: zone.name, hazard: zoneHazard ? zoneHazard.id : null, reward: zone.reward, promptBonus: zonePromptBonus }),
      dailyStreak: dailyAfter.count, dailyNextIn: dailyNextReward(dailyAfter.count).inDays,
      scene: sceneResolved(patch),
      event: event ? { type: event.type, name: DEEP_EVENTS[event.type].name, desc: DEEP_EVENTS[event.type].desc } : null,
      shieldBlocked: shieldBlocked, shield: state.shieldUsedDive !== state.dive && !shieldBlocked,
      eventBucks: eventBucks, eventKp: eventKp, eventTimerCutMs: eventTimerCutMs, oldmap: oldmapActive,
      achievements: newlyAch, friends: friendsFor(levelBefore), friendBuffs: friendBuffs,
      dive: diveDone, divesToday: finished ? diveDone : Math.max(0, diveDone - 1),
      promptId: promptId, answer: typed, patch: normalize(patch), state: normalize(patch)
    };
  };
  /* The clock ran out on a prompt: the slot is spent, nothing pays, and the
     dive can still close on whatever else the player got right. */
  const fail = (rawState, promptId, now, opts) => answer(rawState, promptId, '', now, Object.assign({}, opts || {}, { timeout: true }));
  /* Classic is unlimited: once a dive is closed, its paid ledger stays in
     place until the player starts the next dive.  nextDive advances the bank
     cursor without paying anything again. */
  const setMode = (rawState, mode) => {
    if (!MODES.includes(mode)) return { ok: false, reason: 'no such mode' };
    const state = normalize(rawState);
    const patch = Object.assign({}, state, { mode: mode });
    if (mode === 'classic') {
      patch.vouchers = []; patch.jokers = []; patch.shopSeen = [];
      delete patch.shopRerolls; delete patch.jokerLevels;
    } else {
      patch.shopRerolls = 0;
    }
    const next = normalize(patch);
    return { ok: true, mode: mode, patch: next };
  };
  const nextDive = (rawState, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    const hadOrder = validPromptList(state.order, true);
    const abandonedWager = state.divePack.wager.date === today && state.divePack.wager.dive === state.dive && !state.divePack.wager.settled && state.divePack.wager.amount > 0;
    if (state.date !== today) {
      if (hadOrder) {
        let ensured = ensureOrder(state, now).state;
        if (state.streak !== undefined) ensured = normalize(Object.assign({}, ensured, { streak: 0, divePack: resetPackForDive(ensured, today, 1), divePack2: resetPack2ForDive(ensured) }));
        else ensured = normalize(Object.assign({}, ensured, { divePack: resetPackForDive(ensured, today, 1), divePack2: resetPack2ForDive(ensured) }));
        return { ok: true, fresh: true, dive: 1, cursor: 0, patch: ensured, state: ensured };
      }
      const patch = Object.assign({}, state, { date: today, dive: 1, cursor: 0, answered: {}, xp: 0, correct: 0, krillion: 0, depth: 0, answers: 0, vouchers: [], jokers: [], shopSeen: [], divePack: resetPackForDive(state, today, 1), divePack2: resetPack2ForDive(state) });
      delete patch.shieldUsedDive; delete patch.abyssCutDive; delete patch.lavaSinks; delete patch.shopRerolls; delete patch.jokerLevels;
      if (state.streak !== undefined) patch.streak = 0;
      return { ok: true, fresh: true, dive: 1, cursor: 0, patch: patch, state: normalize(patch) };
    }
    const count = dayPromptsFor(state, levelFor(state.lifetime.kp));
    if (Object.keys(state.answered).length < count) {
      return { ok: true, fresh: false, dive: state.dive, cursor: state.cursor, patch: Object.assign({}, state), state: state };
    }
    const dive = state.dive + 1;
    const diveCost = Math.min(CONSECUTIVE_DIVE_COST, Math.max(0, round2(state.bucks)));
    if (hadOrder) {
      let cursor = state.cursor + count;
      let seen = state.seen.slice();
      let order = state.order.slice();
      if (cursor >= order.length) {
        const built = buildOrder(seen, randomSeed());
        order = built.order; seen = built.seen; cursor = 0;
      }
      const shelf = orderShelf(order, cursor, count);
      seen = markSeenList(seen, shelf.map((p) => p.id));
      const patch = Object.assign({}, state, { dive: dive, cursor: cursor, answered: {}, xp: 0, correct: 0, krillion: 0, depth: 0, answers: 0, vouchers: [], jokers: [], shopSeen: [], seen: seen, order: order, bucks: round2(state.bucks - diveCost), divePack: resetPackForDive(state, today, dive), divePack2: resetPack2ForDive(state) });
      delete patch.shieldUsedDive; delete patch.abyssCutDive; delete patch.lavaSinks; delete patch.shopRerolls; delete patch.jokerLevels; delete patch.jokerLevels;
      if (state.streak !== undefined) patch.streak = 0;
      return { ok: true, fresh: false, dive: dive, cursor: cursor, diveCost: diveCost, wagerAbandoned: abandonedWager, patch: normalize(patch), state: normalize(patch) };
    }
    const cursor = (state.cursor + count) % PROMPTS.length;
    const patch = Object.assign({}, state, { dive: dive, cursor: cursor, answered: {}, xp: 0, correct: 0, krillion: 0, depth: 0, answers: 0, vouchers: [], jokers: [], shopSeen: [], bucks: round2(state.bucks - diveCost), divePack: resetPackForDive(state, today, dive), divePack2: resetPack2ForDive(state) });
    delete patch.shieldUsedDive; delete patch.abyssCutDive; delete patch.lavaSinks; delete patch.shopRerolls; delete patch.jokerLevels;
    if (state.streak !== undefined) patch.streak = 0;
    return { ok: true, fresh: false, dive: dive, cursor: cursor, diveCost: diveCost, wagerAbandoned: abandonedWager, patch: patch, state: normalize(patch) };
  };
  const buy = (rawState, skinId, opts) => {
    const state = normalize(rawState);
    const skin = SKIN_BY_ID[skinId];
    if (!skin) return { ok: false, reason: 'no such skin' };
    if (state.skins.owned.includes(skinId)) return { ok: false, reason: 'you already own that krill' };
    if (skin.bugdex && Math.floor(Number(opts && opts.bugdex) || 0) < skin.bugdex) return { ok: false, reason: 'Bugdex ' + skin.bugdex + '/24 required' };
    if (state.gems < skin.price) return { ok: false, reason: 'not enough Ocean Gems' };
    const balance = state.gems - skin.price;
    const patch = Object.assign({}, state, {
      gems: balance,
      skins: { owned: state.skins.owned.concat([skinId]), equipped: skinId },
      lifetime: Object.assign({}, state.lifetime, { gems: balance })
    });
    const newlyAch = withAchievements(state, patch);
    return { ok: true, skinId: skinId, gems: balance, achievements: newlyAch, patch: normalize(patch) };
  };
  const equip = (rawState, skinId) => {
    const state = normalize(rawState);
    if (!SKIN_BY_ID[skinId]) return { ok: false, reason: 'no such skin' };
    if (!state.skins.owned.includes(skinId)) return { ok: false, reason: 'you have not bought that krill yet' };
    if (state.skins.equipped === skinId) return { ok: true, skinId: skinId, patch: Object.assign({}, state) };
    return { ok: true, skinId: skinId, patch: Object.assign({}, state, { skins: { owned: state.skins.owned.slice(), equipped: skinId } }) };
  };
  const buyAccessory = (rawState, accessoryId) => {
    const state = normalize(rawState);
    const item = ACCESSORY_BY_ID[accessoryId];
    if (!item) return { ok: false, reason: 'no such accessory' };
    if (state.accessories.owned.includes(accessoryId)) return { ok: false, reason: 'you already own that accessory' };
    if (state.bucks < item.price) return { ok: false, reason: 'not enough Krilli Bucks' };
    const balance = state.bucks - item.price;
    const patch = Object.assign({}, state, {
      bucks: balance,
      accessories: { owned: state.accessories.owned.concat([accessoryId]), equipped: accessoryId }
    });
    const newlyAch = withAchievements(state, patch);
    return { ok: true, accessoryId: accessoryId, itemId: accessoryId, bucks: balance, cost: item.price, achievements: newlyAch, patch: normalize(patch) };
  };
  const equipAccessory = (rawState, accessoryId) => {
    const state = normalize(rawState);
    if (accessoryId !== NONE && !ACCESSORY_BY_ID[accessoryId]) return { ok: false, reason: 'no such accessory' };
    if (accessoryId !== NONE && !state.accessories.owned.includes(accessoryId)) return { ok: false, reason: 'you have not bought that accessory yet' };
    if (state.accessories.equipped === accessoryId) return { ok: true, accessoryId: accessoryId, patch: Object.assign({}, state) };
    return { ok: true, accessoryId: accessoryId, patch: Object.assign({}, state, { accessories: { owned: state.accessories.owned.slice(), equipped: accessoryId } }) };
  };
  const buyTrail = (rawState, trailId, opts) => {
    const state = normalize(rawState);
    const item = TRAIL_BY_ID[trailId];
    if (!item) return { ok: false, reason: 'no such trail' };
    if (state.trails.owned.includes(trailId)) return { ok: false, reason: 'you already own that trail' };
    if (item.bugdex && Math.floor(Number(opts && opts.bugdex) || 0) < item.bugdex) return { ok: false, reason: 'Bugdex ' + item.bugdex + '/24 required' };
    if (state.bucks < item.price) return { ok: false, reason: 'not enough Krilli Bucks' };
    const balance = state.bucks - item.price;
    const patch = Object.assign({}, state, {
      bucks: balance,
      trails: { owned: state.trails.owned.concat([trailId]), equipped: trailId }
    });
    const newlyAch = withAchievements(state, patch);
    return { ok: true, trailId: trailId, itemId: trailId, bucks: balance, cost: item.price, achievements: newlyAch, patch: normalize(patch) };
  };
  const equipTrail = (rawState, trailId) => {
    const state = normalize(rawState);
    if (trailId !== NONE && !TRAIL_BY_ID[trailId]) return { ok: false, reason: 'no such trail' };
    if (trailId !== NONE && !state.trails.owned.includes(trailId)) return { ok: false, reason: 'you have not bought that trail yet' };
    if (state.trails.equipped === trailId) return { ok: true, trailId: trailId, patch: Object.assign({}, state) };
    return { ok: true, trailId: trailId, patch: Object.assign({}, state, { trails: { owned: state.trails.owned.slice(), equipped: trailId } }) };
  };
  const buyCosmetic = (rawState, kind, id, opts) => kind === 'accessory' ? buyAccessory(rawState, id) : kind === 'trail' ? buyTrail(rawState, id, opts) : { ok: false, reason: 'no such cosmetic' };
  const equipCosmetic = (rawState, kind, id) => kind === 'accessory' ? equipAccessory(rawState, id) : kind === 'trail' ? equipTrail(rawState, id) : { ok: false, reason: 'no such cosmetic' };
  const addBucks = (rawState, amount) => {
    const state = normalize(rawState);
    const delta = round2(Number(amount) || 0);
    if (!(delta > 0)) return { ok: false, reason: 'invalid amount' };
    const patch = normalize(Object.assign({}, state, { bucks: round2(state.bucks + delta) }));
    return { ok: true, bucks: patch.bucks, patch: patch };
  };
  const petKrillion = (rawState) => {
    const state = normalize(rawState);
    const next = Object.assign({}, state, { pets: (Number(state.pets) || 0) + 1 });
    return { ok: true, pets: next.pets, patch: normalize(next) };
  };
  /* Exchange Krillibucks into main-game coins.  40 Krillibucks = 0.1 coins
     (0.0025 coins per buck); only multiples of 4 are accepted so the payout
     lands exactly on cents.  The dive record itself only loses bucks: no new
     fields, XP/ledger untouched. */
  const exchange = (rawState, amount) => {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) return { ok: false, reason: 'invalid amount' };
    const state = normalize(rawState);
    if (amount > state.bucks) return { ok: false, reason: 'not enough Krillibucks' };
    const coins = round2(amount / 100);
    const patch = Object.assign({}, state, { bucks: round2(state.bucks - amount) });
    return { ok: true, patch: patch, coins: coins, bucks: amount };
  };

  /* v19-63 skill tree actions.  KP is only spent, never removed from the
     lifetime bank; respec refunds by clearing spent and levels in one patch. */
  const buySkill = (rawState, nodeId, times) => {
    const state = normalize(rawState);
    const node = SKILL_NODE_BY_ID[nodeId];
    if (!node) return { ok: false, reason: 'no such skill' };
    const count = times === undefined ? 1 : times;
    if (!Number.isSafeInteger(count) || count < 1 || count > node.maxLevel) return { ok: false, reason: 'invalid skill purchase' };
    const levels = Object.assign({}, state.skills.levels);
    let lv = levels[nodeId] || 0;
    let cost = 0;
    for (let i = 0; i < count; i += 1) {
      if (lv >= node.maxLevel) return { ok: false, reason: 'skill is already at maximum level' };
      if (!skillPrereqMet(node, levels)) return { ok: false, reason: 'previous tier in this branch is required' };
      lv += 1;
      cost += skillCost(nodeId, lv);
      levels[nodeId] = lv;
    }
    if (cost > skillAvailable(state)) return { ok: false, reason: 'not enough KP' };
    const patch = normalize(Object.assign({}, state, { skills: { version: 1, levels: levels, spent: state.skills.spent + cost } }));
    return { ok: true, nodeId: nodeId, level: lv, cost: cost, spent: patch.skills.spent, available: skillAvailable(patch), patch: patch };
  };
  const respecSkills = (rawState) => {
    const state = normalize(rawState);
    const refunded = state.skills.spent;
    const patch = normalize(Object.assign({}, state, { skills: { version: 1, levels: {}, spent: 0 }, scene: 'auto' }));
    return { ok: true, refunded: refunded, available: skillAvailable(patch), patch: patch };
  };
  const selectScene = (rawState, sceneId) => {
    const state = normalize(rawState);
    if (sceneId !== 'auto' && !SCENE_BY_ID[sceneId]) return { ok: false, reason: 'no such scene' };
    if (sceneId !== 'auto' && !sceneUnlocked(state, sceneId)) return { ok: false, reason: 'scene is locked' };
    const patch = normalize(Object.assign({}, state, { scene: sceneId }));
    return { ok: true, scene: patch.scene, selected: sceneId, patch: patch };
  };
  const claimDailyStreak = (rawState, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    if (state.daily.lastDay !== today && state.daily.lastDay !== dayBefore(today)) return { ok: false, reason: 'finish a dive today to claim' };
    const reward = dailyClaimable(state.daily);
    if (!reward) return { ok: false, reason: 'no daily reward to claim' };
    const claimed = state.daily.claimed.concat([reward.day]).sort((a, b) => a - b);
    const nextLifetime = Object.assign({}, state.lifetime, {
      kp: (Number(state.lifetime.kp) || 0) + reward.kp,
      gems: (Number(state.lifetime.gems) || 0) + reward.gems
    });
    const patch = normalize(Object.assign({}, state, {
      gems: state.gems + reward.gems,
      bucks: round2(state.bucks + reward.bucks),
      lifetime: nextLifetime,
      daily: { version: 1, count: state.daily.count, lastDay: state.daily.lastDay, best: state.daily.best, claimed: claimed }
    }));
    return { ok: true, day: reward.day, reward: Object.freeze({ day: reward.day, kp: reward.kp, gems: reward.gems, bucks: reward.bucks }), patch: patch };
  };
  const claimMission = (rawState, missionId, now) => {
    const state = normalize(rawState);
    const today = dayKey(now);
    const mission = MISSION_BY_ID[missionId];
    if (!mission) return { ok: false, reason: 'unknown mission' };
    const fresh = state.date !== today;
    const closed = !fresh && Object.keys(state.answered).length >= dayPromptsFor(state, levelFor(state.lifetime.kp));
    const row = missionProgressFor(state, today, fresh, closed).find((r) => r.id === missionId);
    if (!row || !row.done) return { ok: false, reason: 'not complete', missionId: missionId };
    if (row.claimed) return { ok: false, reason: 'already claimed', missionId: missionId };
    const claimedRaw = state.addict.missions.date === today ? state.addict.missions.claimed : [];
    const claimed = MISSIONS.map((m) => m.id).filter((id) => id === missionId || claimedRaw.includes(id));
    const addict = Object.assign({}, state.addict, { missions: { date: today, claimed: claimed } });
    const nextLifetime = Object.assign({}, state.lifetime, { kp: (Number(state.lifetime.kp) || 0) + mission.kp });
    const patch = normalize(Object.assign({}, state, {
      bucks: round2(state.bucks + mission.bucks),
      lifetime: nextLifetime,
      addict: addict
    }));
    return {
      ok: true, missionId: missionId,
      reward: Object.freeze({ kp: mission.kp, bucks: mission.bucks }),
      patch: patch, state: patch
    };
  };

  return Object.freeze({
    version: VERSION, DAY_PROMPTS: DAY_PROMPTS, TIMER_MS: TIMER_MS,
    RARITIES: RARITIES, RARITY_KEYS: RARITY_KEYS, PROMPTS: PROMPTS, POOLS: POOLS, SKINS: SKINS, SPRITE: SPRITE,
    ACCESSORIES: ACCESSORIES, TRAILS: TRAILS, ACCESSORY_BY_ID: ACCESSORY_BY_ID, TRAIL_BY_ID: TRAIL_BY_ID,
    SETS: SETS, SET_BY_ID: SET_BY_ID, DEFAULT_AURA: DEFAULT_AURA, activeSetFor: activeSetFor, auraFor: auraFor, reefBonusPctFor: reefBonusPctFor, pearlyMultAt: pearlyMultAt, icyFreezeFor: icyFreezeFor, critClockActive: critClockActive,
    JELLY_DEPTHS: JELLY_DEPTHS, REEF_CAP: REEF_CAP, SPEED_MAX: SPEED_MAX, OCEANIC_LEVEL: OCEANIC_LEVEL, OCEANIC_RATE: OCEANIC_RATE,
    VOUCHERS: VOUCHERS, JOKERS: JOKERS, VOUCHER_BY_ID: VOUCHER_BY_ID, JOKER_BY_ID: JOKER_BY_ID,
    MODES: MODES, modeOf: modeOf, dayPromptsFor: dayPromptsFor, BASE_MAX_JOKERS: BASE_MAX_JOKERS, maxJokersFor: maxJokersFor,
    JOKER_RARITIES: JOKER_RARITIES, jokerRarityOf: jokerRarityOf, jokerLevelFor: jokerLevelFor, jokerLevelMult: jokerLevelMult,
    voucherFxFor: voucherFxFor, jokerFxFor: jokerFxFor, fxFor: fxFor, rarityOrder: rarityOrder,
    shopPriceFor: shopPriceFor, shopDiscountMult: shopDiscountMult, rerollCost: rerollCost, rerollShop: rerollShop,
    BALATRO_PROMPTS: BALATRO_PROMPTS, CLASSIC_PROMPTS: CLASSIC_PROMPTS, CONSECUTIVE_DIVE_COST: CONSECUTIVE_DIVE_COST,
    SHOP_PRICE: SHOP_PRICE, SELL_PRICE: SELL_PRICE, MAX_JOKERS: MAX_JOKERS, SHOP_RANK_TIER: SHOP_RANK_TIER,
    rankMultFor: rankMultFor, critPctFor: critPctFor, shopMilestones: shopMilestones, shopOffersFor: shopOffersFor,
    buyVoucher: buyVoucher, buyJoker: buyJoker, sellJoker: sellJoker, continueShop: continueShop, rerollShop: rerollShop, setMode: setMode,
    shopItemName: shopItemName, shopItemDesc: shopItemDesc,
    CRIT_CHANCE: CRIT_CHANCE, critFor: critFor, BUCKS_PER_METRE: BUCKS_PER_METRE, INTEREST_DIVISOR: INTEREST_DIVISOR, INTEREST_CAP: INTEREST_CAP, MAX_DEPTH: MAX_DEPTH,
    bucksForDepth: bucksForDepth, interestFor: interestFor, TREASURE_DEPTHS: TREASURE_DEPTHS, PERFECT_DIVE_BUCKS: PERFECT_DIVE_BUCKS, ORDER_WINDOW: ORDER_WINDOW, SEEN_CAP: SEEN_CAP, PROMPT_FRAMES: PROMPT_FRAMES,
    DEPTH_BONUS_PER_METRE: DEPTH_BONUS_PER_METRE, GEM_PER_METRE: GEM_PER_METRE,
    MAX_LEVEL: MAX_LEVEL, KP_THRESHOLDS: KP_THRESHOLDS, KP_BY_RARITY: KP_BY_RARITY, LEVELS: LEVELS,
    levelFor: levelFor, kpFloorFor: kpFloorFor, buffsFor: buffsFor, dayShelf: dayShelf,
    accrueInterest: accrueInterest, activity: activity,
    KP_INTEREST_UNLOCK_LEVEL: KP_INTEREST_UNLOCK_LEVEL, AFK_SLEEP_MS: AFK_SLEEP_MS,
    DEEP_EVENTS: DEEP_EVENTS, DEEP_EVENT_TYPES: DEEP_EVENT_TYPES, deepEventSchedule: deepEventSchedule, deepEventFor: deepEventFor,
    shieldActive: (rawState, now) => { const st = normalize(rawState); if (now !== undefined && st.date !== dayKey(now)) return true; return st.shieldUsedDive !== st.dive; },
    BOSSES: BOSSES, bossFor: bossFor,
    FRIENDS: FRIENDS, friendsFor: friendsFor, friendProgressFor: friendProgressFor, friendBuffsFor: friendBuffsFor,
    ACHIEVEMENTS: ACHIEVEMENTS, achievementsFor: achievementsFor, achievementProgress: achievementProgress, newAchievements: newAchievements, streakMultFor: streakMultFor,
    diveKey: diveKey, keyForms: keyForms, wordKey: wordKey, dayKey: dayKey,
    constraintMatches: constraintMatches, POOL_CONSTRAINTS: POOL_CONSTRAINTS, GENERATED_PROMPTS: GENERATED_PROMPTS,
    promptsForDay: promptsForDay, unlimitedOrder: unlimitedOrder, classicOrder: classicOrder, classicShelf: classicShelf, ensureOrder: ensureOrder, orderShelf: orderShelf, payFor: payFor,
    WEIRD_BANDS: WEIRD_BANDS, weirdness: weirdness,
    poolSize: poolSize, TOPIC_PROMPTS: TOPIC_PROMPTS, answerRarity: answerRarity, reveal: reveal, PROMPT_BY_ID: PROMPT_BY_ID, VERSION: VERSION, promptById: (id) => PROMPT_BY_ID[id] || null,
    skinById: (id) => SKIN_BY_ID[id] || null, accessoryById: (id) => ACCESSORY_BY_ID[id] || null, trailById: (id) => TRAIL_BY_ID[id] || null, paletteFor: paletteFor,
    DIVE_PACK_VERSION: DIVE_PACK_VERSION, POWERUP_IDS: POWERUP_IDS, POWERUP_BAG_COST: POWERUP_BAG_COST, POWERUP_FREEZE_MS: POWERUP_FREEZE_MS,
    CAPSULE_CRAFT_COST: CAPSULE_CRAFT_COST, GOLDEN_BUCKS: GOLDEN_BUCKS, GOLDEN_GEMS: GOLDEN_GEMS, GOLDEN_KP: GOLDEN_KP,
    normalizeDivePack: normalizeDivePack, emptyDivePack: emptyDivePack, packView: packView, ghostFor: ghostFor, goldenFor: goldenFor,
    DIVE_PACK2_VERSION: DIVE_PACK2_VERSION, PASS_LEVELS: PASS_LEVELS, PASS_REWARDS: PASS_REWARDS, PASS_XP_PER_LEVEL: PASS_XP_PER_LEVEL,
    MAP_PIECES: MAP_PIECES, MAP_PIECE_MIN_DEPTH: MAP_PIECE_MIN_DEPTH, DEEPER_STEP: DEEPER_STEP, DEEPER_MAX: DEEPER_MAX, DEEPER_BUCKS: DEEPER_BUCKS,
    DAILY_DEAL_MILESTONE: DAILY_DEAL_MILESTONE, DAILY_DEAL_PCT: DAILY_DEAL_PCT,
    normalizeDivePack2: normalizeDivePack2, emptyDivePack2: emptyDivePack2, pack2View: pack2View, passView: passView, passLevelFor: passLevelFor,
    digRewardFor: digRewardFor, badgesFor: badgesFor, badgeView: badgeView, BADGES: BADGES,
    claimPass: claimPass, digTreasure: digTreasure, goDeeper: goDeeper,
    chooseWager: chooseWager, openPowerupBag: openPowerupBag, usePowerup: usePowerup, skipPrompt: skipPrompt,
    capsuleItems: capsuleItems, openCapsule: openCapsule, craftCapsule: craftCapsule,
    normalize: normalize, validate: validate, migrate: migrate, status: status, answer: answer, fail: fail, nextDive: nextDive, buy: buy, equip: equip,
    buyAccessory: buyAccessory, equipAccessory: equipAccessory, buyTrail: buyTrail, equipTrail: equipTrail, buyCosmetic: buyCosmetic, equipCosmetic: equipCosmetic,
    petKrillion: petKrillion, addBucks: addBucks, goldenDiveFor: goldenDiveFor,
    exchange: exchange,
    SKILL_BRANCHES: SKILL_BRANCHES, SKILL_TIERS: SKILL_TIERS, SKILL_TIER_COSTS: SKILL_TIER_COSTS, SKILL_NODES: SKILL_NODES, SKILL_NODE_BY_ID: SKILL_NODE_BY_ID, SKILL_MAX_COST: SKILL_MAX_COST,
    skillCost: skillCost, skillPrereqMet: skillPrereqMet, skillAvailable: skillAvailable, skillFxFor: skillFxFor, buySkill: buySkill, respecSkills: respecSkills,
    PATTERNS: PATTERNS, PATTERN_BY_ID: PATTERN_BY_ID, patternFor: patternFor, patternOfDay: patternOfDay, PATTERN_UNLOCK_DEPTH: PATTERN_UNLOCK_DEPTH, PATTERN_BONUS_DEPTH_PCT: PATTERN_BONUS_DEPTH_PCT, PATTERN_BONUS_KP: PATTERN_BONUS_KP,
    HAZARDS: HAZARDS, HAZARD_BY_ID: HAZARD_BY_ID, ZONES: ZONES, ZONE_BY_ID: ZONE_BY_ID, zoneFor: zoneFor, zoneActiveFor: zoneActiveFor, zonePromptFor: zonePromptFor,
    SCENES: SCENES, SCENE_BY_ID: SCENE_BY_ID, sceneUnlocked: sceneUnlocked, sceneResolved: sceneResolved, selectScene: selectScene,
    DAILY_REWARDS: DAILY_REWARDS, dailyRewardForDay: dailyRewardForDay, dailyNextReward: dailyNextReward, dailyClaimable: dailyClaimable, claimDailyStreak: claimDailyStreak,
    MISSIONS: MISSIONS, MISSION_BY_ID: MISSION_BY_ID, claimMission: claimMission,
    MILESTONE_STEP: MILESTONE_STEP, MILESTONE_DEPTHS: MILESTONE_DEPTHS, MILESTONE_BONUS_DEPTHS: MILESTONE_BONUS_DEPTHS,
    MILESTONE_BUCKS: MILESTONE_BUCKS, MILESTONE_BONUS_BUCKS: MILESTONE_BONUS_BUCKS, MILESTONE_BONUS_KP: MILESTONE_BONUS_KP,
    QUICK_LEFT_PCT: QUICK_LEFT_PCT, QUICK_KP: QUICK_KP, QUICK_MAX_PER_DIVE: QUICK_MAX_PER_DIVE,
    LOOT_RATE: LOOT_RATE, JACKPOT_RATE: JACKPOT_RATE, RECORD_BOOST_MS: RECORD_BOOST_MS, RECORD_BOOST_PCT: RECORD_BOOST_PCT,
    lootFor: lootFor, normalizeAddict: normalizeAddict,
    empty: EMPTY, label: label, LOCALES: LOCALES
  });
});
