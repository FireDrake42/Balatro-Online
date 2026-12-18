/* Krillion World · The Ocean -- "In the Ocean" dive.
   Pure data and rules: no DOM, no timers, no storage.  The UI lives in
   world-map-r1.js and the guarded write lives in table-app-r172.js, so this
   file can be driven from node in qa/fp-81-ocean-dive.cjs.

   The rules Dani asked for (addenda 7c-7i, 17-12-2026):
     * seven prompts a day, picked from the date so every device sees the same
       seven without a network;
     * 25 seconds a prompt in the rewarded dive (the UI owns the clock);
     * a prompt's rarity is how deep it sits, and a deeper dive pays more;
     * an answer carries its OWN rarity -- the six of them: Plankton, Tide,
       Scholar, Rare, Deep Cut and 1 in a Krillion -- and that is what sets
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
  const TIMER_MS = 25000;
  const VERSION = 1;
  const MAX_LEVEL = 20;
  /* Cumulative lifetime KP needed to REACH level 2..20 (level 1 is 0 KP). */
  const KP_THRESHOLDS = Object.freeze([20, 50, 90, 140, 200, 270, 350, 440, 540, 650, 770, 900, 1040, 1200, 1380, 1580, 1800, 2040, 2300]);

  /* Depth in metres, the XP and the KP each rarity of ANSWER pays, and the
     name Dani gave it: six rarities, lowest to highest, the same name in all
     three tongues (like Krillion always was). */
  const RARITIES = Object.freeze({
    common:    Object.freeze({ m: 200,  xp: 40,  kp: 1,  order: 1, name: 'Plankton' }),
    uncommon:  Object.freeze({ m: 800,  xp: 90,  kp: 2,  order: 2, name: 'Tide' }),
    schoolar:  Object.freeze({ m: 1300, xp: 130, kp: 3,  order: 3, name: 'Scholar' }),
    rare:      Object.freeze({ m: 2000, xp: 180, kp: 4,  order: 4, name: 'Rare' }),
    legendary: Object.freeze({ m: 5000, xp: 400, kp: 6,  order: 5, name: 'Deep Cut' }),
    krillion:  Object.freeze({ m: 8000, xp: 900, kp: 10, order: 6, name: '1 in a Krillion' })
  });
  const RARITY_KEYS = Object.freeze(Object.keys(RARITIES));
  const KP_BY_RARITY = Object.freeze(RARITY_KEYS.reduce((out, k) => { out[k] = RARITIES[k].kp; return out; }, {}));

  /* ------------------------------------------------------ the Krillion level -- */
  /* Lifetime KP lifts the krill from level 1 to level 20.  Every level above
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
      timerMs: lv >= 15 ? 30000 : (lv >= 3 ? 27000 : TIMER_MS),
      depthMult: lv >= 5 ? 2 : 1,
      dayPrompts: lv >= 20 ? 9 : (lv >= 10 ? 8 : DAY_PROMPTS),
      primeSkin: lv >= 20
    });
  };
  /* What each level costs and what it unlocks, in order, for the requirements. */
  const LEVELS = Object.freeze(Array.from({ length: MAX_LEVEL }, (_, i) => {
    const level = i + 1;
    const buffs = [];
    if (level >= 2) buffs.push('rate');
    if (level === 3) buffs.push('timer27');
    if (level === 5) buffs.push('depth2');
    if (level === 10) buffs.push('prompts8');
    if (level === 15) buffs.push('timer30');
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
    Object.freeze({ key: 'shallow',  min: 0,  max: 14, depth: 50,   rarity: 'common' }),
    Object.freeze({ key: 'ripple',   min: 15, max: 29, depth: 100,  rarity: 'common' }),
    Object.freeze({ key: 'plankton', min: 30, max: 44, depth: 200,  rarity: 'common' }),
    Object.freeze({ key: 'tide',     min: 45, max: 59, depth: 400,  rarity: 'uncommon' }),
    Object.freeze({ key: 'undertow', min: 60, max: 74, depth: 800,  rarity: 'uncommon' }),
    Object.freeze({ key: 'scholar',  min: 75, max: 87, depth: 1300, rarity: 'schoolar' }),
    Object.freeze({ key: 'abyss',    min: 88, max: 100, depth: 2000, rarity: 'rare' })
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
    const unique = new Set(letters).size;
    if (letters.length >= 4) {
      for (const row of WEIRD_KEYBOARD_ROWS) {
        for (let i = 0; i + 4 <= row.length; i += 1) {
          const chunk = row.slice(i, i + 4);
          if (letters.includes(chunk) || letters.includes(chunk.split('').reverse().join(''))) mash = true;
        }
      }
      if (/([a-z])(?!\1)([a-z])\1\2\1\2/.test(letters)) mash = true;
      if (/(?:abcd|bcde|cdef|defg|efgh|fghi|ghij|hijk|ijkl|jklm|klmn|lmno|mnop|nopq|opqr|pqrs|qrst|rstu|stuv|tuvw|uvwx|vwxy|wxyz)/.test(letters)) mash = true;
      if (/(?:0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|3210)/.test(folded)) mash = true;
    }
    const vowels = (letters.match(/[aeiouy]/g) || []).length;
    if (letters.length >= 5 && unique >= 3 && vowels / letters.length < 0.2) mash = true;
    if (mash) score = Math.min(score, 12);
    score = Math.max(0, Math.min(100, Math.round(score)));
    let band = WEIRD_BANDS[WEIRD_BANDS.length - 1];
    for (const b of WEIRD_BANDS) if (score >= b.min && score <= b.max) { band = b; break; }
    return Object.freeze({
      score: score, band: band.key, depth: band.depth, rarity: band.rarity,
      mash: mash === true, common: allCommon === true, locale: loc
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
    oceanFind: P(
      'common:sand;shell;rock;water;weed;seaweed;bottle;pebble;salt;foam||uncommon:pearl;coral;amber;driftwood;anchor;net;bubble||schoolar:current;reef;tide||rare:shipwreck;bioluminescence;trench;hydrothermal vent;pearl oyster;manganese nodule;sea glass;glacier;atoll;abyss||legendary:lost city;atlantis;golden fleece;black pearl;king crab pot||krillion:living fossil;deep scatters;brine pool;whale fall',
      'common:arena;concha;piedra;agua;alga;botella;guijarro;sal;espuma;roca||uncommon:perla;coral;ambar;madera a la deriva;ancla;red;burbuja||schoolar:corriente;arrecife;marea||rare:naufragio;bioluminiscencia;fosa;concha perlera;nodulo de manganeso;cristal de mar;glaciar;atolon;abismo||legendary:ciudad perdida;atlantida;vellocino;perla negra;trampa de centollos||krillion:fosil viviente;salmuera profunda;pozo de salmuera;ballena caida',
      'common:sable;coquillage;pierre;eau;algue;bouteille;galet;sel;ecume;roche||uncommon:perle;corail;ambre;bois flotté;ancre;filet;bulle||schoolar:courant;recif;maree||rare:naufrage;bioluminescence;fosse;bet nacre;concretion de manganese;verre de mer;glacier;atoll;abysse||legendary:cité perdue;atlantide;tison d’or;perle noire;casier a crabes||krillion:fossile vivant;saumure profonde;source de saumure;chute de baleine'),
    colour: P(
      'common:red;blue;green;yellow;black;white;orange;purple;brown;grey;gray;pink||uncommon:teal;turquoise;indigo;crimson;cyan;magenta;gold||schoolar:silver;beige;olive||rare:azure;scarlet;emerald;amber;viridian;cerulean;ochre;vermilion;ultramarine;chartreuse||legendary:viridian deep;abyssal blue;bioluminescent green||krillion:krillion pink',
      'common:rojo;azul;verde;amarillo;negro;blanco;naranja;morado;marron;gris;rosa||uncommon:azul verdoso;turquesa;indigo;carmesi;cián;magenta;dorado||schoolar:plateado;beige;oliva||rare:azure;escarlata;esmeralda;ambar;viridian;ceruleo;ocre;bermellon;ultramar;verde lima||legendary:azul abisal;verde bioluminiscente;azul profundo||krillion:rosa krillion',
      'common:rouge;bleu;vert;jaune;noir;blanc;orange;violet;marron;gris;rose||uncommon:canard;turquoise;indigo;cramoisi;cyan;magenta;or||schoolar:argent;beige;olive||rare:azure;ecarlate;emeraude;ambre;viridien;ceruleen;ocre;vermillon;outremer;chartreuse||legendary:bleu abyssal;vert bioluminescent;bleu profond||krillion:rose krillion'),
    number: P(
      'common:1;2;3;4;5;6;7;8;9;10||uncommon:11;12;13;14;15;16;17||schoolar:18;19;20||rare:seven;twelve;nineteen||legendary:twenty||krillion:zero',
      'common:1;2;3;4;5;6;7;8;9;10||uncommon:11;12;13;14;15;16;17||schoolar:18;19;20||rare:siete;doce;diecinueve||legendary:veinte||krillion:cero',
      'common:1;2;3;4;5;6;7;8;9;10||uncommon:11;12;13;14;15;16;17||schoolar:18;19;20||rare:sept;douze;dix-neuf||legendary:vingt||krillion:zéro'),
    boatName: P(
      'common:boat;ship;ship;canoe;kayak;raft;dinghy;barge;ferry;yacht||uncommon:sailboat;schooner;galleon;cruiser;submarine;catamaran;trawler||schoolar:skiff;coracle;longboat||rare:galleass;trimaran;caravel;clipper;hydrofoil;icebreaker;submersible;hovercraft;tugboat;lifeboat||legendary:titanic;nautilus;ark;golden hind;beagle||krillion:ghost ship;flying dutchman',
      'common:barco;barca;canoa;kayak;balsa;piragua;barcaza;ferry;velero;yate||uncommon:vela;goleta;galen;crucero;submarino;catamaran;palangrero||schoolar:lancha;coracle;chalupa||rare:carabela;cliper;trimaran;rompehielos;sumergible;deslizador;remolcador;salvavidas;bergantin;nao||legendary:titanic;nautilo;arca;golden hind;beagle||krillion:barco fantasma;holandes errante',
      'common:bateau;navire;canoe;kayak;radeau;doris;barge;ferry;yacht||uncommon:voilier;goelette;galion;croiseur;sous-marin;catamaran;chalutier||schoolar:canot;coracle;pirogue||rare:caravelle;clipper;trimaran;brise-glace;submersible;hydroglisseur;remorqueur;bateau de sauvetage;brick;nao||legendary:titanic;nautilus;arche;golden hind;beagle||krillion:vaisseau fantome;vaisseau pirate'),
    seaPlant: P(
      'common:seaweed;kelp;algae;moss;coral;mangrove||uncommon:seagrass;sea lettuce;dulse;spirulina;phytoplankton||schoolar:sea palm;zostera;urchin weed||rare:wakame;kombu;hijiki;agar;sea fennel;salicornia;blade kelp;gulfweed;maerl;sea oak||legendary:giant kelp;posidonia;sea grass meadow||krillion:deep sea coral;black coral',
      'common:alga;kelp;alga verde;musgo;coral;manglar||uncommon:fanerogama;lechuga de mar;dulce;espirulina;fitoplancton||schoolar:palma de mar;zostera;hierba marina||rare:wakame;kombu;hijiki;agar;hinojo de mar;salicornia;laminaria;sargazo;maerl;roble de mar||legendary:kelp gigante;posidonia;pradera marina||krillion:coral de profundidad;coral negro',
      'common:algue;kelp;algue verte;mousse;coral;mangrove||uncommon:herbier;laitue de mer;dulse;spiruline;phytoplancton||schoolar:palmier de mer;zostere;herbe marine||rare:wakame;kombu;hijiki;agar;fenouil de mer;slicorne;laminaire;sargasse;maerl;chene de mer||legendary:kelp geant;posidonie;prairie marine||krillion:coral de profondeur;coral noir'),
    weather: P(
      'common:storm;wind;rain;cloud;fog;sun;breeze;wave;calm; Mist||uncommon:squall;monsoon;typhoon;hurricane;cyclone;drizzle;gale||schoolar:tempest;shower;overcast||rare:maelstrom;williwaw;petrel wind;sea smoke;whitecap;rip current;storm surge;waterspout;lee shore;swell||legendary:perfect calm;hundred year storm;rogue wave||krillion:typhoon eye',
      'common:tormenta;viento;lluvia;nube;niebla;sol;brisa;ola;calma;calina||uncommon:chubasco;monzon;tifon;huracan;ciclon;llovizna;vendaval||schoolar:tempestad;aguacero;nublado||rare:maelstrom;williwaw;humo de mar;crestas blancas;corriente de resaca;marejada;tromba marina;barlovento;olaso;mar de fondo||legendary:calma total;tormenta del siglo;ola gigante||krillion:ojo del tifon',
      'common:tempete;vent;pluie;nuage;brouillard;soleil;brise;vague;calme;brume||uncommon:grain;mousson;typhon;ouragan;cyclone;bruine;averse||schoolar:nuageux;coup de vent;bourrasque||rare:maelstrom;williwaw;fumee de mer;lames blanches;courant de retournement;submersion;tornade;vent arriere;houle;ressac||legendary:calme plat;tempete du siecle;vague scelerate||krillion:oeil du typhon'),
    feeling: P(
      'common:happy;calm;scared;cold;wet;salty;free;tired;curious;hungry||uncommon:peaceful;amazed;nervous;weightless;lonely;excited;breathless||schoolar:small;quiet;brave||rare:sublime;serene;overwhelmed;hypoxic;euphoric;disoriented;awed;solitude;deep joy;patient||legendary:transcendent;profoundly calm||krillion:krillion bliss',
      'common:feliz;calmado;asustado;frio;mojado;salado;libre;cansado;curioso;hambriento||uncommon:en paz;asombrado;nervioso;ingravido;solo;emocionado;sin aliento||schoolar:pequeno;tranquilo;valiente||rare:sublime;sereno;abrumado;hipoxico;euforico;desorientado;embelesado;soledad;alegria profunda;paciente||legendary:trascendente;profundamente en paz||krillion:felicidad krillion',
      'common:heureux;calme;peur;froid;mouillé;sale;libre;fatigue;curieux;faim||uncommon:serein;stupefait;nerveux;apaisant;seul;excite;essouffle||schoolar:petit;silencieux;courageux||rare:sublime;sereine;submerge;hypoxique;euphorique;desoriente;admiration;solitude;joie profonde;patient||legendary:transcendant;profondement calme||krillion:bonheur krillion'),
    swimwear: P(
      'common:goggles;fins;mask;snorkel;swimsuit;trunks;towel;shirt;hat;sandals||uncommon:wetsuit;dry suit;booties;webbed gloves;buoy;flippers;earplugs||schoolar:reef shoes;surf leash;rash guard||rare:dive computer;regulator;BCD;scooter;trimix;rebreather;slate;torch;line;spool||legendary:experimental dive suit||krillion:krillion shell armour',
      'common:gafas;aletas;mascara;snorkel;bañador;short;toalla;camiseta;gorra;sandalias||uncommon:neopreno;traje seco;escarpines;guantes de pala;boya;aletas de buceo;tapones||schoolar:zapatos de arrecife;coleadora;camiseta termica||rare:ordenador de buceo;regulador;chaleco;DPV;trimix;rebreatidor;pizarra;linterna;carrete;linea||legendary:traje de buceo experimental||krillion:armadura de krillion',
      'common:masque;palmes;lunettes;tuba;maillot;short;serviette;combinaison;sandales;pieds palmes||uncommon:combinaison;combinaison seche;chaussons;gants palmes;bouee;pingouins;bouchons||schoolar:chaussons de recif;leash;rash guard||rare:ordinateur de plongee;detecteur;gilet;propulseur;trimix;rebreatheur;ardoise;lampe; moulinet;ligne||legendary:combinaison experimentale||krillion:armure krillion'),
    pokemon: P(
      'common:squirtle;wartortle;blastoise;psyduck;goldeen;magikarp;gyarados;staryu;starmie;seel||uncommon:tentacool;tentacruel;krabby;kingler;horsea;seadra;shellder||schoolar:cloyster;chinchou;lanturn||rare:qwilfish;corsola;remoraid;mantine;barboach;whiscash;corphish;crawdaunt;wailmer;wailord||legendary:suicune;lapras;slowking;raikou;entei||krillion:kyogre;manaphine',
      'common:squirtle;wartortle;blastoise;psyduck;goldeen;magikarp;gyarados;staryu;starmie;seel||uncommon:tentacool;tentacruel;krabby;kingler;horsea;seadra;shellder||schoolar:cloyster;chinchou;lanturn||rare:qwilfish;corsola;remoraid;mantine;barboach;whiscash;corphish;crawdaunt;wailmer;wailord||legendary:suicune;lapras;slowking;raikou;entei||krillion:kyogre;manaphine',
      'common:carapuce;carabaffe;tortank;psykokwak;polisson;magicarpe;leviator;stari;staross;lamantine||uncommon:tentacool;tentacruel;krabby;lockwin;hypotrempe;hypocean;potikha||schoolar:coxyclaude;locookie;lanturn||rare:qwilfish;corayon;remora;demanta;barbicha;barbiche;ecrevisse;colhomard;wailmer;wailord||legendary:suicune;laggron;roigada;raikou;entei||krillion:kyogre;manaphy'),
    bug: P(
      'common:dragonfly;mayfly;mosquito;beetle;bug;fly;ant;bee;moth;spinner||uncommon:caddisfly;water strider;dobsonfly;fishfly;alderfly;stonefly;hellgramite||schoolar:damselfly;midge;boat bug||rare:whirligig;backswimmer;water scorpion;toe biter;predaceous diving beetle;rat-tailed maggot;mosquito fish;water boatman;great diving beetle;gyrinus||legendary:giant water bug;royal water strider||krillion:krillion shrimp louse',
      'common:libelula;efímera;mosquito;escarabajo;bicho;mosca;hormiga;abeja;polilla;mosca||uncommon:triquetra;patinador de agua;sialis;crisopa;falcatula;plecoptero;hellgramite||schoolar:libelula damisela;quironomido;nepo||rare:girino;heteroptera;nepa;chinche;escarabajo buceador;larva de cola de rata;pecille;barco de agua;ditisco;gyrinus||legendary:chinche gigante de agua;patinador real||krillion:piojo de krillion',
      'common:libellule;ephemere;moustique;coléoptère;insecte;mouche;fourmi;abeille;papillon de nuit;mouche||uncommon:trichoptere;patineur;cordule;perle;aphrodile;phrygane;hellgramite||schoolar:agrion;chironome;nephe||rare:gyrin;notonecte;nèpe;scorpion d’eau;dytique;asticot;pou d’eau;punaise d’eau;grand dytique;gyrinus||legendary:bigarrade geante;patineur royal||krillion:pou de krillion'),
    treasure: P(
      'common:gold;coin;gem;ruby;emerald;silver;pearl;ring;crown;cup||uncommon:doubloon;chest;amulet;chalice;idol;map;scepter||schoolar:tiara;statue;lantern||rare:astrolabe;pearl necklace;byzantine coin;golden amphora;coral cameo;ivory chessman;sextant;signet;basin;chandelier||legendary:fountain of youth;golden fleeces;amber room;king ransom||krillion:krillion heart;krillion pearl',
      'common:oro;moneda;gema;rub;esmeralda;plata;perla;anillo;corona;taza||uncommon:doblón;cofre;amuleto;caliz;idolo;mapa;cetro||schoolar:tiara;estatua;linterna||rare:astrolabio;collar de perlas;moneda bizantina;ánfora dorada;cameo de coral;peón de marfil;sextante;sello;cuenco;candelabro||legendary:fuente de la juventud;vellocino;camara ambar;rescate del rey||krillion:corazon krillion;perla krillion',
      'common:or;piece;gemme;rubis;emeraude;argent;perle;bague;couronne;coupe||uncommon:doublon;coffre;amulette;calice;idole;carte;sceptre||schoolar:tiare;statue;lanterne||rare:astrolabe;collier de perles;piece byzantine;amphore d’or;camee de corail;piion d ivoire;sextant;cachet;cuve;chandelier||legendary:fontaine de jouvence;tison d or;chambre d ambre;rancon du roi||krillion:coeur krillion;perle krillion'),
    seaSound: P(
      'common:splash;crash;roar;wave;hiss;pop;bubble;snap;hum;whoosh||uncommon:squawk;groan;shriek;gull cry;slap;gurgle;clang||schoolar:moan;rumble;chime||rare:whale song;dolphin click;snapping shrimp crack;hydrophone ping;abyssal drone;bubble curtain;trench groan;ice calving;storm roar;reef crackle||legendary:the deep song;leviathan call||krillion:krillion chorus',
      'common:salpicadura;golpe;rugido;onda;siseo;pop;burbuja;chasquido;zumbido;silbido||uncommon:grito;quejido;chillido;grito de gaviota;azote;glu glu;clangor||schoolar:gemido;retumbar;cascabel||rare:canto de ballena;clic de delfín;chasquido de alfeia;pitido de hidrófono;zumbido abisal;cortina de burbujas;quejido de la fosa;desprendimiento;rugido de tormenta;crujido de arrecife||legendary:el canto profundo;llamada del leviatan||krillion:coro krillion',
      'common:eclaboussure;clash;rugissement;vague;sifflement;pop;bulle;clic;bourdonnement;whoosh||uncommon:cri;grognement;hurlement;cris de goeland;claquement;glouglou;clang||schoolar:gémissement;grondement;carillon||rare:chant de baleine;clic de dauphin;claquement d alfee;ping d hydrophone;drone abyssal;rideau de bulles;grognement de fosse;velage de glace;rugissement de tempete;craquement de recif||legendary:le chant profond;appel du Léviathan||krillion:choeur krillion'),
    deepWord: P(
      'common:dark;cold;deep;quiet;blue;heavy;wide;salt;pressure;night||uncommon:midnight;abyssal;crushing;freezing;silent;endless;black||schoolar:strange;alien;hollow||rare:hadal;pelagic;aphotic;bioluminescent;brine;snellius;chemosynthesis;subduction;seep;vent field||legendary:the hadal zone;the midnight zone||krillion:krillion trench',
      'common:oscuro;frio;hondo;silencioso;azul;pesado;amplio;sal;presion;noche||uncommon:medianoche;abisal;aplastante;helado;silencioso;infinito;negro||schoolar:extraño;ajeno;hueco||rare:hadal;pelagico;afotico;bioluminiscente;salmuera;snellius;quimiosintesis;subduccion;manantial;campo hidrotermal||legendary:la zona hadal;la zona de medianoche||krillion:fosa krillion',
      'common:sombre;froid;profond;silencieux;bleu;lourd;large;sel;pression;nuit||uncommon:minuit;abyssal;ecrasant;glacial;silencieux;sans fin;noir||schoolar:etrange;alien;creux||rare:hadal;pélagique;aphotique;bioluminescent;saumure;snellius;chimiosynthese;subduction;suintement;champ hydrothermal||legendary:la zone hadale;la zone de minuit||krillion:fosse krillion'),
    islandWord: P(
      'common:island;beach;sand;palm;sun;rock;hill;cave;reef;coast||uncommon:atoll;lagoon;archipelago;peninsula;cove;isthmus;shoreline||schoolar:headland;dune;harbour||rare:fjord;seamount;seiche;seastack;tidal flat;spit;bar;caldera;islet;bayou||legendary:atlantis;avalon;thule;ys;hy tere||krillion:krillion isle',
      'common:isla;playa;arena;palma;sol;roca;colina;cueva;arrecife;costa||uncommon:atolon;laguna;archipielago;peninsula;calita;istmo;linea de costa||schoolar:cabo;duna;puerto||rare:fiordo;monte submarino;seiche;farallon;llanura de marea;flecha;barra;caldera;isleta;bayou||legendary:atlantida;avalon;tule;ys;hy tere||krillion:isla krillion',
      'common:ile;plage;sable;palmier;soleil;roche;colline;grotte;recif;cote||uncommon:atoll;lagon;archipel;peninsule;crique;isthme;littoral||schoolar:cap;dune;port||rare:fjord;mont sous-marin;seiche;aiguille de mer;vasiere;fleche;sabliere;caldera;ilot;bayou||legendary:atlantide;avalon;thule;ys;hy tere||krillion:ile krillion'),
    food: P(
      'common:fish;tuna;salmon;shrimp;crab;cod;rice;bread;lemon;salt||uncommon:lobster;squid;mussel;oyster;calamari;sardine;haddock||schoolar:roe;seaweed;prawn||rare:sea urchin roe;geoduck;abalone;langoustine;turbott;cuttlefish ink;surimi;kelp noodle;fish sauce;octopus salad||legendary:blue fin toro;king crab;perlina||krillion:krillion roe',
      'common:pescado;atun;salmon;gamba;cangrejo;bacalao;arroz;pan;limon;sal||uncommon:bogavante;calamar;mejillon;ostra;calamares;sardina;abadejo||schoolar:huevas;alga;cigala||rare:erizo de mar;geoduck;abalon;cigala;rodaballo;tinta de sepia;surimi;fideos de alga;salsa de pescado;ensalada de pulpo||legendary:toro de atun rojo;centollo;perla||krillion:huevas krillion',
      'common:poisson;thon;saumon;crevette;crabe;cabillaud;riz;pain;citron;sel||uncommon:homard;calamar;moule;huitre;calamars;sardine;eglefin||schoolar:oeufs;algue;gambas||rare:oursin geoduc;ormeau;langoustine;turbot;seiche;surimi;ramen d algue;sauce poisson;salade de poulpe||legendary:toro de thon rouge;tourteau;perle||krillion:oeufs de krillion'),
    action: P(
      'common:swim;dive;float;splash;kick;reach;look;hold;turn;rest||uncommon:glide;tumble;drift;hover;hunt;hide;breathe||schoolar:surf;tangle;surge||rare:echolocate;migrate;bioluminesce;regenerate;filter feed;camouflage;venomize;brood;burrow;molt||legendary:synchronise a pod;whale fall;deep scattering||krillion:krillion swarm',
      'common:nadar;sumergirse;flotar;salpicar;patear;alcanzar;mirar;aguantar;girar;descansar||uncommon:deslizar;voltear;derivar;flotar;cazar;esconder;respirar||schoolar:surcar;enredarse;embestir||rare:ecolocalizar;migrar;bioluminiscencia;regenerar;filtrar;camuflarse;envenenar;incubar;enterrarse;mudar||legendary:sincronizar una manada;ballena caida;dispersion profunda||krillion:enjambre krillion',
      'common:nager;plonger;flotter;eclabousser;donner un coup;atteindre;regarder;tenir;tourner;reposer||uncommon:glisser;basculer;dériver;planer;chasser;cacher;respirer||schoolar:surfer;embreler;subir||rare:echolocaliser;migrer;bioluminescence;regenerer;filtrer;camoufler;empoisonner;couver;creuser;muer||legendary:synchroniser une baleine;chute de baleine;diffusion profonde||krillion:nuage krillion'),
    shape: P(
      'common:round;long;flat;spiral;oval;cone;fan;star;tube;ball||uncommon:crescent;hexagon;ribbon;branch;bell;arrow;heart||schoolar:shell;zigzag;wave||rare:torus;dodecahedron;fractal;helix;paraboloid;crescent moon;sphere;discoid;lens;amoeba||legendary:infinite spiral;perfect sphere||krillion:krillion spiral',
      'common:redondo;largo;plano;espiral;oval;cono;abanico;estrella;tubo;bola||uncommon:creciente;hexagono;cinta;rama;campana;flecha;corazon||schoolar:concha;zigzag;onda||rare:toroide;dodecaedro;fractal;helice;paraboloide;media luna;esfera;discoide;lente;ameba||legendary:espiral infinita;esfera perfecta||krillion:espiral krillion',
      'common:rond;long;plat;spirale;ovale;cone;eventail;etoile;tube;boule||uncommon:croissant;hexagone;ruban;branche;cloche;fleche;coeur||schoolar:coquillage;zigzag;vague||rare: tore;sphere;dodecaedre;fractale;helice;paraboloïde;croissant de lune;sphere;discoide;lentille;amibe||legendary:spirale infinie;sphere parfaite||krillion:spirale krillion'),
    size: P(
      'common:tiny;small;big;huge;large;long;tall;short;wide;thick||uncommon:enormous;gigantic;microscopic;massive;slender;lofty;vast||schoolar:broad;slim;stout||rare:colossal;immense;minute;towering;boundless;lilliputian;herculean;capacious;threadlike;bulky||legendary:leviathan sized;planet wide||krillion:krillion scale',
      'common:minusculo;pequeno;grande;enorme;large;largo;alto;corto;ancho;grueso||uncommon:descomunal;gigantesco;microscopico;masivo;esbelto;elevado;vasto||schoolar:amplio;fino;robusto||rare:colosal;inmenso;diminuto;impresionante;ilimitado;liliputiense;herculeo;capaz;filiforme;voluminoso||legendary:tamano leviatan;ancho del planeta||krillion:escala krillion',
      'common:minuscule;petit;grand;enorme;large;long;haut;court;large;epais||uncommon:monumental;gigantesque;microscopique;massif;mince;haut;vaste||schoolar:large;fine;trapu||rare:colossal;immense;menu;imposant;illimite;lilliputien;heruleen;capace;filamenteux;volumineux||legendary:taille léviathan;largeur de la planete||krillion:echelle krillion')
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
  const poolSize = (poolId, locale) => {
    const p = POOLS[poolId] && POOLS[poolId][LOCALES.includes(locale) ? locale : 'en'];
    if (!p) return 0;
    return RARITY_KEYS.reduce((total, r) => total + p[r].length, 0);
  };
  const answerRarity = (poolId, locale, text) => {
    const pool = POOLS[poolId];
    if (!pool) return null;
    const forms = keyForms(text);
    if (!forms.length) return null;
    /* His own tongue first, then the other two: a Spanish answer at an English
       prompt still proves he knows the animal, and the shelf is the same sea. */
    const order = [LOCALES.includes(locale) ? locale : 'en'].concat(LOCALES.filter((l) => l !== (LOCALES.includes(locale) ? locale : 'en')));
    for (const lang of order) {
      for (const rarity of RARITY_KEYS.slice().reverse()) {
        for (const entry of pool[lang][rarity]) {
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
    const lang = POOLS[prompt.pool][LOCALES.includes(locale) ? locale : 'en'];
    for (const rarity of RARITY_KEYS) if (lang[rarity].length) return { text: lang[rarity][0].raw, rarity: rarity };
    return null;
  };

  /* ------------------------------------------------------------- prompts -- */
  /* A prompt is a question plus the pool that grades it.  Its rarity is where
     it sits on the dive profile, so the deep questions are the valuable ones. */
  const Q = (id, pool, rarity, en, es, fr) => ({ id: id, pool: pool, rarity: rarity, en: en, es: es, fr: fr });
  const PROMPTS = Object.freeze([
    Q('ocean-animal', 'seaAnimal', 'common', 'Name an animal that lives in the ocean', 'Nombra un animal que vive en el océano', 'Nomme un animal qui vit dans l’océan'),
    Q('ocean-animal-deep', 'seaAnimal', 'uncommon', 'Name an ocean animal most people never see', 'Nombra un animal marino que casi nadie ve', 'Nomme un animal marin que presque personne ne voit'),
    Q('ocean-animal-rare', 'seaAnimal', 'rare', 'Name a strange animal that really lives in the sea', 'Nombra un animal raro que vive de verdad en el mar', 'Nomme un animal bizarre qui vit vraiment dans la mer'),
    Q('ocean-animal-legend', 'seaAnimal', 'legendary', 'Name an ocean animal that feels like a legend', 'Nombra un animal marino que parece una leyenda', 'Nomme un animal marin qui semble une légende'),
    Q('ocean-animal-krillion', 'seaAnimal', 'krillion', 'Name the rarest thing you know that swims the deep', 'Nombra lo más raro que conozcas que nade en lo profundo', 'Nomme la chose la plus rare que tu connais et qui nage dans les profondeurs'),
    Q('big-fish', 'fishName', 'common', 'Name a fish you could eat', 'Nombra un pescado que te podrías comer', 'Nomme un poisson que tu pourrais manger'),
    Q('fast-fish', 'fishName', 'uncommon', 'Name a fish famous for being fast', 'Nombra un pez famoso por ser rápido', 'Nomme un poisson connu pour être rapide'),
    Q('weird-fish', 'fishName', 'rare', 'Name a fish that looks like an alien', 'Nombra un pez con aspecto de extraterrestre', 'Nomme un poisson qui ressemble à un extraterrestre'),
    Q('famous-fish', 'fishName', 'legendary', 'Name a fish from a story or a real legend', 'Nombra un pez de una historia o una leyenda real', 'Nomme un poisson d’une histoire ou d’une légende'),
    Q('lost-fish', 'fishName', 'krillion', 'Name a fish that was a fossil before anyone saw one alive', 'Nombra un pez que era fósil antes de que nadie viera uno vivo', 'Nomme un poisson qui était un fossile avant qu’on en voie un vivant'),
    Q('beach-find', 'oceanFind', 'common', 'Name something you can pick up on a beach', 'Nombra algo que puedes recoger en una playa', 'Nomme quelque chose que tu peux ramasser sur une plage'),
    Q('floating-find', 'oceanFind', 'uncommon', 'Name something the sea carries for a long way', 'Nombra algo que el mar lleva muy lejos', 'Nomme quelque chose que la mer porte très loin'),
    Q('deep-find', 'oceanFind', 'rare', 'Name something found only deep under water', 'Nombra algo que solo se encuentra muy bajo el agua', 'Nomme quelque chose qui se trouve seulement tout au fond de l’eau'),
    Q('lost-find', 'oceanFind', 'legendary', 'Name a treasure people still look for at sea', 'Nombra un tesoro que todavía se busca en el mar', 'Nomme un trésor qu’on cherche encore en mer'),
    Q('impossible-find', 'oceanFind', 'krillion', 'Name something impossible you would love to find down there', 'Nombra algo imposible que te encantaría encontrar allí abajo', 'Nomme quelque chose d’impossible que tu adorerais trouver là-dessous'),
    Q('sea-colour', 'colour', 'common', 'Say a colour you see at the sea', 'Di un color que ves en el mar', 'Dis une couleur que tu vois dans la mer'),
    Q('reef-colour', 'colour', 'uncommon', 'Say a colour of a coral reef', 'Di un color de un arrecife de coral', 'Dis une couleur d’un récif corallien'),
    Q('deep-colour', 'colour', 'rare', 'Say a colour you only see deep down', 'Di un color que solo se ve en la profundidad', 'Dis une couleur que tu vois seulement en profondeur'),
    Q('glow-colour', 'colour', 'legendary', 'Say the colour of living light in the sea', 'Di el color de la luz viva del mar', 'Dis la couleur de la lumière vivante de la mer'),
    Q('one-number', 'number', 'common', 'Say a number from 1 to 10', 'Di un número del 1 al 10', 'Dis un nombre de 1 à 10'),
    Q('teen-number', 'number', 'uncommon', 'Say a number from 11 to 20', 'Di un número del 11 al 20', 'Dis un nombre de 11 à 20'),
    Q('lucky-number', 'number', 'rare', 'Say the luckiest number you can think of', 'Di el número más afortunado que se te ocurra', 'Dis le nombre le plus chanceux qui te vient'),
    Q('count-number', 'number', 'legendary', 'Say how many prompts you have answered today, as a number', 'Di cuántas preguntas has respondido hoy, como número', 'Dis combien de questions tu as répondu aujourd’hui, en chiffres'),
    Q('boat-name', 'boatName', 'common', 'Name something that floats and carries people', 'Nombra algo que flota y lleva gente', 'Nomme quelque chose qui flotte et porte des gens'),
    Q('old-boat', 'boatName', 'uncommon', 'Name a ship from the age of sail', 'Nombra un barco de la época de la vela', 'Nomme un navire de l’âge de la voile'),
    Q('deep-boat', 'boatName', 'rare', 'Name a vessel that goes under the water', 'Nombra una nave que se mete bajo el agua', 'Nomme un navire qui passe sous l’eau'),
    Q('famous-boat', 'boatName', 'legendary', 'Name a ship from a famous story', 'Nombra un barco de una historia famosa', 'Nomme un navire d’une histoire célèbre'),
    Q('ghost-boat', 'boatName', 'krillion', 'Name a ship nobody should ever sail again', 'Nombra un barco que nadie debería volver a navegar', 'Nomme un navire que personne ne devrait revoir naviguer'),
    Q('sea-plant', 'seaPlant', 'common', 'Name something green that grows in the sea', 'Nombra algo verde que crece en el mar', 'Nomme quelque chose de vert qui pousse dans la mer'),
    Q('reef-plant', 'seaPlant', 'uncommon', 'Name something that builds a reef', 'Nombra algo que construye un arrecife', 'Nomme quelque chose qui construit un récif'),
    Q('kelp-plant', 'seaPlant', 'rare', 'Name a seaweed a diver could hide behind', 'Nombra un alga detrás de la que un buceador podría esconderse', 'Nomme une algue derrière laquelle un plongeur pourrait se cacher'),
    Q('ancient-plant', 'seaPlant', 'legendary', 'Name a plant that has been in the sea for ages', 'Nombra una planta que lleva siglos en el mar', 'Nomme une plante qui est dans la mer depuis des siècles'),
    Q('sea-weather', 'weather', 'common', 'Name the weather at sea today', 'Nombra el tiempo que hace en el mar hoy', 'Nomme le temps qu’il fait en mer aujourd’hui'),
    Q('bad-weather', 'weather', 'uncommon', 'Name a storm with a famous name shape', 'Nombra una tormenta con nombre de tormenta de verdad', 'Nomme une tempête avec un vrai nom de tempête'),
    Q('wild-weather', 'weather', 'rare', 'Name a sea danger that has swallowed ships', 'Nombra un peligro del mar que se ha tragado barcos', 'Nomme un danger marin qui a avalé des navires'),
    Q('calm-weather', 'weather', 'legendary', 'Name the calmest thing the sea can do', 'Nombra lo más tranquilo que puede hacer el mar', 'Nomme la chose la plus calme que la mer puisse faire'),
    Q('feel-swim', 'feeling', 'common', 'Say how it feels to swim in the sea', 'Di cómo se siente nadar en el mar', 'Dis ce que ça fait de nager dans la mer'),
    Q('feel-deep', 'feeling', 'uncommon', 'Say how a diver feels in the dark water', 'Di cómo se siente un buceador en el agua oscura', 'Dis comment un plongeur se sent dans l’eau sombre'),
    Q('feel-abyss', 'feeling', 'rare', 'Say how you would feel alone in the abyss', 'Di cómo te sentirías solo en el abismo', 'Dis comment tu te sentirais seul dans l’abysse'),
    Q('feel-whale', 'feeling', 'legendary', 'Say how the sea makes you feel, in one deep word', 'Di cómo te hace sentir el mar, en una palabra profunda', 'Dis ce que la mer te fait ressentir, en un mot profond'),
    Q('swim-gear', 'swimwear', 'common', 'Name something you wear to swim', 'Nombra algo que llevas para nadar', 'Nomme quelque chose que tu portes pour nager'),
    Q('diver-gear', 'swimwear', 'uncommon', 'Name something a scuba diver wears', 'Nombra algo que lleva un buceador', 'Nomme quelque chose qu’un plongeur porte'),
    Q('pro-gear', 'swimwear', 'rare', 'Name a tool a deep-sea pro carries', 'Nombra una herramienta que lleva un profesional de las profundidades', 'Nomme un outil qu’un pro de la plongée profonde emporte'),
    Q('one-treasure', 'treasure', 'common', 'Name something a pirate would grab first', 'Nombra lo primero que agarraría un pirata', 'Nomme ce qu’un pirate attraperait en premier'),
    Q('chest-treasure', 'treasure', 'uncommon', 'Name something you would find in a sunken chest', 'Nombra algo que encontrarías en un cofre hundido', 'Nomme quelque chose qu’on trouve dans un coffre coulé'),
    Q('rich-treasure', 'treasure', 'rare', 'Name a treasure only a museum could hold', 'Nombra un tesoro que solo un museo podría guardar', 'Nomme un trésor qu’un musée seul pourrait garder'),
    Q('true-treasure', 'treasure', 'legendary', 'Name the greatest treasure of all the seas', 'Nombra el mayor tesoro de todos los mares', 'Nomme le plus grand trésor de toutes les mers'),
    Q('sea-noise', 'seaSound', 'common', 'Name a sound the sea makes', 'Nombra un sonido que hace el mar', 'Nomme un bruit que la mer fait'),
    Q('reef-noise', 'seaSound', 'uncommon', 'Name a noise you hear on a reef', 'Nombra un ruido que oyes en un arrecife', 'Nomme un bruit que tu entends sur un récif'),
    Q('whale-song', 'seaSound', 'rare', 'Name a sound only the deep makes', 'Nombra un sonido que solo hace la profundidad', 'Nomme un son que seule la profondeur produit'),
    Q('deep-word', 'deepWord', 'common', 'Say one word for what the sea is like', 'Di una palabra sobre cómo es el mar', 'Dis un mot pour décrire la mer'),
    Q('deeper-word', 'deepWord', 'uncommon', 'Say a word for the water far below you', 'Di una palabra para el agua muy por debajo de tus pies', 'Dis un mot pour l’eau très loin sous toi'),
    Q('science-word', 'deepWord', 'rare', 'Say a science word for the deep sea', 'Di una palabra científica sobre el mar profundo', 'Dis un mot scientifique pour la mer profonde'),
    Q('zone-word', 'deepWord', 'legendary', 'Name a layer of the sea by its real name', 'Nombra una capa del mar por su nombre real', 'Nomme une couche de la mer par son vrai nom'),
    Q('island-thing', 'islandWord', 'common', 'Name something that makes an island an island', 'Nombra algo que hace que una isla sea una isla', 'Nomme quelque chose qui fait qu’une île est une île'),
    Q('island-shape', 'islandWord', 'uncommon', 'Name a shape of coast or land in the sea', 'Nombra una forma de costa o tierra en el mar', 'Nomme une forme de côte ou de terre dans la mer'),
    Q('lost-island', 'islandWord', 'legendary', 'Name an island that probably never existed', 'Nombra una isla que probablemente nunca existió', 'Nomme une île qui n’a probablement jamais existé'),
    Q('sea-food', 'food', 'common', 'Name a food that came from the sea', 'Nombra una comida que vino del mar', 'Nomme un aliment qui vient de la mer'),
    Q('fancy-sea-food', 'food', 'uncommon', 'Name a sea food a chef would serve cold', 'Nombra un marisco que un chef serviría frío', 'Nomme un fruit de mer qu’un chef servirait froid'),
    Q('brave-sea-food', 'food', 'rare', 'Name a sea food you need courage to try', 'Nombra un marisco para el que hace falta valor', 'Nomme un fruit de mer qu’il faut du courage pour goûter'),
    Q('sea-action', 'action', 'common', 'Name something you do in the water', 'Nombra algo que haces en el agua', 'Nomme quelque chose que tu fais dans l’eau'),
    Q('animal-action', 'action', 'uncommon', 'Name something an ocean animal does all day', 'Nombra algo que un animal marino hace todo el día', 'Nomme quelque chose qu’un animal marin fait toute la journée'),
    Q('deep-action', 'action', 'rare', 'Name something only deep-sea life can do', 'Nombra algo que solo puede hacer la vida abisal', 'Nomme quelque chose que seule la vie abyssale peut faire'),
    Q('small-big', 'size', 'common', 'Say one word for how big the ocean is', 'Di una palabra sobre lo grande que es el océano', 'Dis un mot pour dire à quel point l’océan est grand'),
    Q('shape-word', 'shape', 'common', 'Name a shape you can see in a shell', 'Nombra una forma que puedes ver en una concha', 'Nomme une forme que tu peux voir dans un coquillage'),
    Q('bug-near-water', 'bug', 'uncommon', 'Name a bug that lives near water', 'Nombra un bicho que vive cerca del agua', 'Nomme un insecte qui vit près de l’eau'),
    Q('pokemon-water', 'pokemon', 'rare', 'Name a water Pokemon', 'Nombra un Pokémon de agua', 'Nomme un Pokémon d’eau'),
    Q('krillion-word', 'treasure', 'krillion', 'Name the rarest treasure a krill could guard', 'Nombra el tesoro más raro que un krill podría guardar', 'Nomme le trésor le plus rare qu’un krill pourrait garder')
  ]);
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
  const critFor = (date, promptId, answer) => (hashDate(String(date || '') + String(promptId || '') + String(answer || '')) % 100) === 0;
  const BUCKS_PER_METRE = 200;
  const MAX_INTEREST = 5;
  const bucksForDepth = (depth) => Math.floor((Number(depth) || 0) / BUCKS_PER_METRE);
  const interestFor = (balance) => Math.min(MAX_INTEREST, Math.floor((Number(balance) || 0) / 10));
  const lcg = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const dayKey = (now) => {
    const d = now instanceof Date ? now : new Date(Number(now) || Date.now());
    const m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  };
  const promptsForDay = (key, count) => {
    const want = Number.isFinite(count) ? Math.max(1, Math.min(PROMPTS.length, Math.floor(count))) : DAY_PROMPTS;
    const rand = lcg(hashDate('krillion-ocean|' + String(key || dayKey(Date.now()))));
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
    return picked;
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
    return shufflePrompts(key);
  };

  /* ------------------------------------------------------------ the state -- */
  const EMPTY = () => ({ version: VERSION, date: '', answered: {}, xp: 0, gems: 0, depth: 0, answers: 0, correct: 0, krillion: 0, skins: { owned: ['krill'], equipped: 'krill' }, lifetime: { xp: 0, gems: 0, earned: 0, dives: 0, best: 0, kp: 0 }, bucks: 0, accessories: { owned: [], equipped: NONE }, trails: { owned: [], equipped: NONE } });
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
        out.answered[id] = outRec;
      }
    }
    /* Today's counters are derived from the ledger and never read, so a save
       cannot claim an XP total it did not earn answer by answer. */
    for (const id of Object.keys(out.answered).sort()) {
      const rec = out.answered[id];
      out.answers += 1;
      out.xp += rec.xp;
      if (rec.correct !== true) continue;
      out.correct += 1;
      if (rec.rarity === 'krillion') out.krillion += 1;
      if (rec.depth > out.depth) out.depth = rec.depth;
    }
    /* Gems are a wallet, so they are read -- but only as a whole number. */
    if (count(raw.gems)) out.gems = raw.gems;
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
      for (const k of ['xp', 'gems', 'earned', 'dives', 'best', 'kp']) if (count(life[k])) out.lifetime[k] = life[k];
    }
    if (count(raw.bucks)) out.bucks = raw.bucks;
    readCosmetic(raw.accessories, ACCESSORY_BY_ID, out.accessories);
    readCosmetic(raw.trails, TRAIL_BY_ID, out.trails);
    return out;
  };
  const validate = (raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== VERSION) return false;
    if (raw.date !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(String(raw.date))) return false;
    if (!raw.skins || typeof raw.skins !== 'object' || !Array.isArray(raw.skins.owned) || !raw.skins.owned.includes('krill')) return false;
    if (typeof raw.skins.equipped !== 'string' || !SKIN_BY_ID[raw.skins.equipped]) return false;
    if (!count(raw.gems)) return false;
    if (raw.bucks !== undefined && !count(raw.bucks)) return false;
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
    /* A record written before the Krillion levels (v19-27·h) has no
       lifetime.kp: it reads as 0 KP and the next write stores the field.
       Nothing else about that record is different, so it validates as it
       stands.  Anything with a broken kp still fails the canonical check. */
    const legacy = raw.lifetime && typeof raw.lifetime === 'object' && !Array.isArray(raw.lifetime) && raw.lifetime.kp === undefined;
    /* A record written before Krilli Bucks (v19-27·ac) has no wallet or
       cosmetics: they read as empty and the next write stores the fields. */
    const legacyWallet = raw.bucks === undefined && raw.accessories === undefined && raw.trails === undefined;
    let current = raw;
    if (legacy) current = Object.assign({}, current, { lifetime: Object.assign({}, current.lifetime, { kp: 0 }) });
    if (legacyWallet) current = Object.assign({}, current, { bucks: 0, accessories: { owned: [], equipped: NONE }, trails: { owned: [], equipped: NONE } });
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
    { id: 'krillion', rarity: 'krillion', price: 900, crown: true, name: { en: 'Krillion Prime', es: 'Krillion Prime', fr: 'Krillion Prime' }, colors: { '1': '#ffe14d', '2': '#c98b00', '3': '#5e3d00', '4': '#fffdf7', '5': '#241600', '6': '#fff3b0', '7': '#ffee9c', '8': '#ff4fd8' } }
  ]);
  const SKIN_BY_ID = {};
  for (const s of SKINS) SKIN_BY_ID[s.id] = s;

  /* -------------------------------------------- Krilli Bucks cosmetics -- */
  /* Accessories sit on the Krillion and trails follow it through the dive.
     Both are bought with Krilli Bucks earned at the end of a daily dive. */
  const ACCESSORIES = Object.freeze([
    { id: 'bow', price: 15, name: { en: 'Bow Tie', es: 'Pajarita', fr: 'Nœud papillon' } },
    { id: 'floaties', price: 20, name: { en: 'Floaties', es: 'Manguitos', fr: 'Brassards' } },
    { id: 'ears', price: 25, name: { en: 'Ears', es: 'Orejas', fr: 'Oreilles' } },
    { id: 'tie', price: 30, name: { en: 'Tie', es: 'Corbata', fr: 'Cravate' } },
    { id: 'hula', price: 35, name: { en: 'Hula Hoop', es: 'Hula Hoop', fr: 'Hula hoop' } },
    { id: 'shades', price: 45, name: { en: 'Shades', es: 'Gafas de sol', fr: 'Lunettes de soleil' } },
    { id: 'wings', price: 60, name: { en: 'Wings', es: 'Alas', fr: 'Ailes' } },
    { id: 'tophat', price: 120, name: { en: 'Top Hat', es: 'Chistera', fr: 'Haut-de-forme' } }
  ]);
  const TRAILS = Object.freeze([
    { id: 'icy', price: 35, name: { en: 'Icy', es: 'Helada', fr: 'Glacée' } },
    { id: 'snowflakes', price: 40, name: { en: 'Snowflakes', es: 'Copos de nieve', fr: 'Flocons' } },
    { id: 'bubbly', price: 40, name: { en: 'Bubbly', es: 'Burbujeante', fr: 'Bulles' } },
    { id: 'venomous', price: 50, name: { en: 'Venomous', es: 'Venenosa', fr: 'Venimeuse' } },
    { id: 'fire', price: 55, name: { en: 'Fire', es: 'Fuego', fr: 'Feu' } },
    { id: 'bat', price: 65, name: { en: 'Bat', es: 'Murciélago', fr: 'Chauve-souris' } },
    { id: 'dollar', price: 80, name: { en: 'Dollar', es: 'Dólar', fr: 'Dollar' } }
  ]);
  const ACCESSORY_BY_ID = {};
  for (const a of ACCESSORIES) ACCESSORY_BY_ID[a.id] = a;
  const TRAIL_BY_ID = {};
  for (const tr of TRAILS) TRAIL_BY_ID[tr.id] = tr;
  const NONE = 'none';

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
  const status = (rawState, now, opts) => {
    const options = opts || {};
    const state = normalize(rawState);
    const today = dayKey(now);
    const fresh = state.date !== today;
    const kp = state.lifetime.kp;
    const level = levelFor(kp);
    const buffs = buffsFor(level);
    const dayCount = buffs.dayPrompts;
    const answered = fresh ? {} : state.answered;
    const done = Object.keys(answered).filter((id) => answered[id].correct === true).length;
    const day = dayShelf(today, options.count || dayCount);
    const remaining = fresh ? dayCount : Math.max(0, dayCount - Object.keys(answered).length);
    const depth = fresh ? 0 : state.depth;
    const nextLevel = level >= MAX_LEVEL ? null : level + 1;
    const next = nextLevel === null ? null : Object.freeze({
      level: nextLevel, kp: KP_THRESHOLDS[nextLevel - 2],
      need: KP_THRESHOLDS[nextLevel - 2] - kp,
      have: kp - kpFloorFor(level), span: KP_THRESHOLDS[nextLevel - 2] - kpFloorFor(level),
      cost: KP_THRESHOLDS[nextLevel - 2] - kpFloorFor(level)
    });
    return Object.freeze({
      version: VERSION, today: today, fresh: fresh === true, prompts: day,
      answered: Object.keys(answered).length, correct: fresh ? 0 : state.correct,
      answeredToday: done, remaining: remaining, left: Math.max(0, dayCount - done),
      xp: fresh ? 0 : state.xp, gems: state.gems, depth: depth,
      krillion: fresh ? 0 : state.krillion,
      kp: kp, level: level, maxLevel: MAX_LEVEL, next: next, levels: LEVELS, buffs: buffs,
      lifetime: Object.assign({}, state.lifetime),
      skins: Object.freeze({ owned: state.skins.owned.slice(), equipped: state.skins.equipped }),
      bucks: state.bucks, bucksInterest: interestFor(state.bucks),
      accessories: Object.freeze({ owned: state.accessories.owned.slice(), equipped: state.accessories.equipped }),
      trails: Object.freeze({ owned: state.trails.owned.slice(), equipped: state.trails.equipped }),
      timerMs: buffs.timerMs, dayPrompts: dayCount
    });
  };
  /* Decide one answer.  Nothing is written here: the caller applies the patch
     through the app's own guarded save. */
  const answer = (rawState, promptId, text, now, opts) => {
    const options = opts || {};
    const unlimited = options.unlimited === true;
    const state = normalize(rawState);
    const today = dayKey(now);
    const prompt = PROMPT_BY_ID[promptId];
    if (!prompt) return { ok: false, reason: 'unknown prompt' };
    const typed = String(text == null ? '' : text).trim();
    /* The clock passing is an answer too: it spends the slot and pays nothing.
       A wrong answer never sets the depth, because only right ones go deeper. */
    if (!typed && options.timeout !== true) return { ok: false, reason: 'write an answer first' };
    if (unlimited) {
      const found = answerRarity(prompt.pool, options.locale, typed);
      const timedOut = options.timeout === true;
      const weird = !timedOut && typed && found === null ? weirdness(typed, options.locale) : null;
      const rarity = timedOut || !typed ? prompt.rarity : (found || weird.rarity);
      const baseDepth = timedOut || !typed ? 0 : (found ? RARITIES[found].m : weird.depth);
      const crit = baseDepth > 0 && critFor(today, promptId, typed);
      const depth = crit ? Math.round(baseDepth * 1.4) : baseDepth;
      return {
        ok: true, unlimited: true, correct: depth > 0, rarity: rarity,
        answerRarity: found, promptRarity: prompt.rarity, timedOut: timedOut,
        weird: weird !== null, weirdScore: weird ? weird.score : 0,
        weirdBand: weird ? weird.band : null, listed: found !== null,
        depth: depth, crit: crit, xp: 0, gems: 0, bonus: 0, bucks: 0, bucksBase: 0, bucksInterest: 0, bucksBalance: state.bucks, answer: typed,
        promptId: promptId, reason: null, state: state
      };
    }
    const staleDay = state.date !== today;
    if (staleDay) {
      /* A save from another day: today's dive starts clean, the shelf carries. */
      state.answered = {}; state.date = today;
      state.xp = 0; state.correct = 0; state.krillion = 0; state.depth = 0; state.answers = 0;
    }
    /* The level the krill holds when the answer is given is the one that pays:
       the KP of this answer cannot lift its own XP or gems. */
    const kpBefore = state.lifetime.kp;
    const levelBefore = levelFor(kpBefore);
    const buffs = buffsFor(levelBefore);
    const dayCount = buffs.dayPrompts;
    /* Only today's shelf is today's dive: a prompt left over from before
       midnight must not spend a slot of the new day's sea. */
    if (!dayShelf(today, dayCount).some((p) => p.id === promptId)) return { ok: false, staleDay: staleDay, reason: "that prompt is not on today's shelf" };
    if (state.answered[promptId]) return { ok: false, reason: 'you already dived this one today' };
    if (Object.keys(state.answered).length >= dayCount) return { ok: false, reason: 'all the prompts a day are the dive' };
    const found = answerRarity(prompt.pool, options.locale, typed);
    const timedOut = options.timeout === true;
    /* A listed answer keeps its own tier.  An unlisted answer is no longer a
       miss: its local weirdness score chooses a depth band.  A timeout still
       stays on the surface and banks nothing. */
    const weird = !timedOut && typed && found === null ? weirdness(typed, options.locale) : null;
    const paidRarity = timedOut || !typed ? null : (found || weird.rarity);
    const baseDepth = paidRarity === null ? 0 : (found ? RARITIES[found].m : weird.depth);
    const crit = baseDepth > 0 && critFor(today, promptId, typed);
    const depth = crit ? Math.round(baseDepth * 1.4) : baseDepth;
    const isCorrect = paidRarity !== null;
    /* The level's +5% XP and +5% gems apply here, rounded down, so the player
       is paid exactly what the rules promise at the level they hold. */
    const xpMult = 1 + buffs.xpPct / 100;
    const gemMult = 1 + buffs.gemsPct / 100;
    const xp = paidRarity === null ? 0 : Math.floor(payFor(paidRarity) * xpMult);
    const kpEarn = paidRarity === null ? 0 : kpForAnswer(paidRarity);
    const next = normalize(Object.assign({}, state, { answered: Object.assign({}, state.answered), date: today }));
    const nextRec = { correct: isCorrect, xp: xp, depth: depth, rarity: paidRarity || prompt.rarity };
    if (crit) nextRec.crit = true;
    next.answered[promptId] = nextRec;
    let totalXp = 0, correct = 0, krillion = 0, best = 0, answers = 0;
    for (const id of Object.keys(next.answered)) {
      const rec = next.answered[id];
      answers += 1;
      totalXp += rec.xp;
      if (rec.correct !== true) continue;
      correct += 1;
      if (rec.rarity === 'krillion') krillion += 1;
      if (rec.depth > best) best = rec.depth;
    }
    const bonus = Math.floor(best * DEPTH_BONUS_PER_METRE * buffs.depthMult);
    const gems = Math.floor((Math.floor(best * GEM_PER_METRE) + krillion) * gemMult);
    const kpAfter = kpBefore + kpEarn;
    const levelAfter = levelFor(kpAfter);
    const dayCountAfter = buffsFor(levelAfter).dayPrompts;
    next.answers = answers; next.correct = correct; next.krillion = krillion;
    next.xp = totalXp; next.depth = best; next.gems = state.gems; next.bucks = state.bucks;
    next.lifetime.kp = kpAfter;
    /* The dive closes the moment its last slot fills.  The ledger is the
       answered map under today's date, so replaying the same save answers the
       same prompts and closes once: the reward cannot be taken twice.  A
       level-up to 10 or 20 adds a prompt, so the day is not over yet. */
    const finished = Object.keys(next.answered).length >= dayCountAfter && Object.keys(state.answered).length < dayCountAfter;
    const patch = Object.assign({}, next, {
      answered: Object.assign({}, next.answered),
      skins: { owned: state.skins.owned.slice(), equipped: state.skins.equipped },
      lifetime: Object.assign({}, state.lifetime)
    });
    patch.lifetime.kp = kpAfter;
    const unlocked = [];
    /* Level 20 gives the Krillion Prime skin for free to a player who does not
       own it yet; owning it earlier still costs its 900 gems. */
    if (levelAfter >= 20 && patch.skins.owned.indexOf('krillion') < 0) {
      patch.skins.owned.push('krillion');
      unlocked.push('krillion');
    }
    if (finished) {
      patch.lifetime.xp = state.lifetime.xp + totalXp + bonus;
      patch.lifetime.earned = state.lifetime.earned + gems;
      patch.lifetime.gems = state.gems + gems;
      patch.lifetime.dives = state.lifetime.dives + 1;
      patch.lifetime.best = Math.max(state.lifetime.best, best);
      patch.gems = patch.lifetime.gems;
    }
    /* Krilli Bucks are paid once, when the daily dive closes: one for every
       full 200 m of the deepest answer, plus interest on the wallet held
       before this payout (1 per full 10, capped at 5).  A critical answer
       already deepened the best, so its ×1.4 depth counts here too. */
    const baseBucks = bucksForDepth(best);
    const interest = interestFor(state.bucks);
    const payout = baseBucks + interest;
    if (finished) {
      patch.bucks = state.bucks + payout;
      next.bucks = patch.bucks;
    }
    return {
      ok: true, correct: isCorrect, timedOut: timedOut,
      rarity: paidRarity || prompt.rarity, answerRarity: found,
      weird: weird !== null, weirdScore: weird ? weird.score : 0,
      weirdBand: weird ? weird.band : null, listed: found !== null,
      promptRarity: prompt.rarity, depth: depth, crit: crit, bestDepth: best, xp: xp,
      gems: finished ? gems : 0, gemsToday: gems, bonus: finished ? bonus : 0,
      bucks: finished ? payout : 0, bucksBase: baseBucks, bucksInterest: interest, bucksBalance: next.bucks,
      totalXp: totalXp + (finished ? bonus : 0), finished: finished, dayPrompts: dayCountAfter,
      kp: kpEarn, kpTotal: kpAfter, levelBefore: levelBefore, levelAfter: levelAfter,
      levelUp: levelAfter > levelBefore, unlocked: unlocked,
      promptId: promptId, answer: typed, patch: patch, state: next
    };
  };
  /* The clock ran out on a prompt: the slot is spent, nothing pays, and the
     dive can still close on whatever else the player got right. */
  const fail = (rawState, promptId, now) => answer(rawState, promptId, '', now, { timeout: true });
  const buy = (rawState, skinId) => {
    const state = normalize(rawState);
    const skin = SKIN_BY_ID[skinId];
    if (!skin) return { ok: false, reason: 'no such skin' };
    if (state.skins.owned.includes(skinId)) return { ok: false, reason: 'you already own that krill' };
    if (state.gems < skin.price) return { ok: false, reason: 'not enough Ocean Gems' };
    const balance = state.gems - skin.price;
    const patch = Object.assign({}, state, {
      gems: balance,
      skins: { owned: state.skins.owned.concat([skinId]), equipped: skinId },
      lifetime: Object.assign({}, state.lifetime, { gems: balance })
    });
    return { ok: true, skinId: skinId, gems: balance, patch: patch };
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
    return { ok: true, accessoryId: accessoryId, itemId: accessoryId, bucks: balance, cost: item.price, patch: patch };
  };
  const equipAccessory = (rawState, accessoryId) => {
    const state = normalize(rawState);
    if (accessoryId !== NONE && !ACCESSORY_BY_ID[accessoryId]) return { ok: false, reason: 'no such accessory' };
    if (accessoryId !== NONE && !state.accessories.owned.includes(accessoryId)) return { ok: false, reason: 'you have not bought that accessory yet' };
    if (state.accessories.equipped === accessoryId) return { ok: true, accessoryId: accessoryId, patch: Object.assign({}, state) };
    return { ok: true, accessoryId: accessoryId, patch: Object.assign({}, state, { accessories: { owned: state.accessories.owned.slice(), equipped: accessoryId } }) };
  };
  const buyTrail = (rawState, trailId) => {
    const state = normalize(rawState);
    const item = TRAIL_BY_ID[trailId];
    if (!item) return { ok: false, reason: 'no such trail' };
    if (state.trails.owned.includes(trailId)) return { ok: false, reason: 'you already own that trail' };
    if (state.bucks < item.price) return { ok: false, reason: 'not enough Krilli Bucks' };
    const balance = state.bucks - item.price;
    const patch = Object.assign({}, state, {
      bucks: balance,
      trails: { owned: state.trails.owned.concat([trailId]), equipped: trailId }
    });
    return { ok: true, trailId: trailId, itemId: trailId, bucks: balance, cost: item.price, patch: patch };
  };
  const equipTrail = (rawState, trailId) => {
    const state = normalize(rawState);
    if (trailId !== NONE && !TRAIL_BY_ID[trailId]) return { ok: false, reason: 'no such trail' };
    if (trailId !== NONE && !state.trails.owned.includes(trailId)) return { ok: false, reason: 'you have not bought that trail yet' };
    if (state.trails.equipped === trailId) return { ok: true, trailId: trailId, patch: Object.assign({}, state) };
    return { ok: true, trailId: trailId, patch: Object.assign({}, state, { trails: { owned: state.trails.owned.slice(), equipped: trailId } }) };
  };
  const buyCosmetic = (rawState, kind, id) => kind === 'accessory' ? buyAccessory(rawState, id) : kind === 'trail' ? buyTrail(rawState, id) : { ok: false, reason: 'no such cosmetic' };
  const equipCosmetic = (rawState, kind, id) => kind === 'accessory' ? equipAccessory(rawState, id) : kind === 'trail' ? equipTrail(rawState, id) : { ok: false, reason: 'no such cosmetic' };

  return Object.freeze({
    version: VERSION, DAY_PROMPTS: DAY_PROMPTS, TIMER_MS: TIMER_MS,
    RARITIES: RARITIES, RARITY_KEYS: RARITY_KEYS, PROMPTS: PROMPTS, POOLS: POOLS, SKINS: SKINS, SPRITE: SPRITE,
    ACCESSORIES: ACCESSORIES, TRAILS: TRAILS, ACCESSORY_BY_ID: ACCESSORY_BY_ID, TRAIL_BY_ID: TRAIL_BY_ID,
    CRIT_CHANCE: CRIT_CHANCE, critFor: critFor, BUCKS_PER_METRE: BUCKS_PER_METRE, MAX_INTEREST: MAX_INTEREST,
    bucksForDepth: bucksForDepth, interestFor: interestFor,
    DEPTH_BONUS_PER_METRE: DEPTH_BONUS_PER_METRE, GEM_PER_METRE: GEM_PER_METRE,
    MAX_LEVEL: MAX_LEVEL, KP_THRESHOLDS: KP_THRESHOLDS, KP_BY_RARITY: KP_BY_RARITY, LEVELS: LEVELS,
    levelFor: levelFor, kpFloorFor: kpFloorFor, buffsFor: buffsFor, dayShelf: dayShelf,
    diveKey: diveKey, keyForms: keyForms, wordKey: wordKey, dayKey: dayKey,
    promptsForDay: promptsForDay, unlimitedOrder: unlimitedOrder, payFor: payFor,
    WEIRD_BANDS: WEIRD_BANDS, weirdness: weirdness,
    poolSize: poolSize, answerRarity: answerRarity, reveal: reveal, PROMPT_BY_ID: PROMPT_BY_ID, VERSION: VERSION, promptById: (id) => PROMPT_BY_ID[id] || null,
    skinById: (id) => SKIN_BY_ID[id] || null, accessoryById: (id) => ACCESSORY_BY_ID[id] || null, trailById: (id) => TRAIL_BY_ID[id] || null, paletteFor: paletteFor,
    normalize: normalize, validate: validate, migrate: migrate, status: status, answer: answer, fail: fail, buy: buy, equip: equip,
    buyAccessory: buyAccessory, equipAccessory: equipAccessory, buyTrail: buyTrail, equipTrail: equipTrail, buyCosmetic: buyCosmetic, equipCosmetic: equipCosmetic,
    empty: EMPTY, label: label, LOCALES: LOCALES
  });
});
