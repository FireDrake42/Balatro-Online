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
  const BALATRO_PROMPTS = 40;
  const CLASSIC_PROMPTS = 7;
  const SHOP_REROLL_BASE = 5;
  const SHOP_REROLL_STEP = 1;
  const CONSECUTIVE_DIVE_COST = 3;
  const MODES = Object.freeze(['classic', 'balatro', 'unlimited']);
  const TIMER_MS = 25000;
  const VERSION = 1;
  const MAX_LEVEL = 50;
  const MAX_DEPTH = 8000;
  /* Cumulative lifetime KP needed to REACH level 2..50 (level 1 is 0 KP). */
  const KP_THRESHOLDS = Object.freeze([20, 50, 90, 140, 200, 270, 350, 440, 540, 650, 770, 900, 1040, 1200, 1380, 1580, 1800, 2040, 2300, 2600, 2940, 3320, 3750, 4240, 4790, 5410, 6110, 6900, 7800, 8810, 9960, 11250, 12710, 14360, 16230, 18340, 20720, 23410, 26450, 29890, 33780, 38170, 43130, 48740, 55080, 62240, 70330, 79470, 89800]);
  const KP_INTEREST_UNLOCK_LEVEL = 20;
  const KP_INTEREST_RATE = 0.0001;
  const KP_INTEREST_INTERVAL_MS = 1000;
  const AFK_SLEEP_MS = 5 * 60 * 1000;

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
      timerMs: lv >= 15 ? 30000 : (lv >= 3 ? 27000 : TIMER_MS),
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
    if (m === 'balatro') return BALATRO_PROMPTS;
    return buffsFor(level).dayPrompts;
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
    Q('extra2-seaAnimal-1', 'seaAnimal', 'common', 'Name another sea animal (set 1)', 'Nombra otro animal marino (serie 1)', 'Nomme un autre animal marin (série 1)'),
    Q('extra2-seaAnimal-2', 'seaAnimal', 'uncommon', 'Name another sea animal (set 2)', 'Nombra otro animal marino (serie 2)', 'Nomme un autre animal marin (série 2)'),
    Q('extra2-seaAnimal-3', 'seaAnimal', 'rare', 'Name another sea animal (set 3)', 'Nombra otro animal marino (serie 3)', 'Nomme un autre animal marin (série 3)'),
    Q('extra2-seaAnimal-4', 'seaAnimal', 'schoolar', 'Name another sea animal (set 4)', 'Nombra otro animal marino (serie 4)', 'Nomme un autre animal marin (série 4)'),
    Q('extra2-seaAnimal-5', 'seaAnimal', 'common', 'Name another sea animal (set 5)', 'Nombra otro animal marino (serie 5)', 'Nomme un autre animal marin (série 5)'),
    Q('extra2-seaAnimal-6', 'seaAnimal', 'uncommon', 'Name another sea animal (set 6)', 'Nombra otro animal marino (serie 6)', 'Nomme un autre animal marin (série 6)'),
    Q('extra2-seaAnimal-7', 'seaAnimal', 'rare', 'Name another sea animal (set 7)', 'Nombra otro animal marino (serie 7)', 'Nomme un autre animal marin (série 7)'),
    Q('extra2-seaAnimal-8', 'seaAnimal', 'legendary', 'Name another sea animal (set 8)', 'Nombra otro animal marino (serie 8)', 'Nomme un autre animal marin (série 8)'),
    Q('extra2-fishName-1', 'fishName', 'common', 'Name another fish (set 1)', 'Nombra otro pez (serie 1)', 'Nomme un autre poisson (série 1)'),
    Q('extra2-fishName-2', 'fishName', 'uncommon', 'Name another fish (set 2)', 'Nombra otro pez (serie 2)', 'Nomme un autre poisson (série 2)'),
    Q('extra2-fishName-3', 'fishName', 'rare', 'Name another fish (set 3)', 'Nombra otro pez (serie 3)', 'Nomme un autre poisson (série 3)'),
    Q('extra2-fishName-4', 'fishName', 'schoolar', 'Name another fish (set 4)', 'Nombra otro pez (serie 4)', 'Nomme un autre poisson (série 4)'),
    Q('extra2-fishName-5', 'fishName', 'common', 'Name another fish (set 5)', 'Nombra otro pez (serie 5)', 'Nomme un autre poisson (série 5)'),
    Q('extra2-fishName-6', 'fishName', 'uncommon', 'Name another fish (set 6)', 'Nombra otro pez (serie 6)', 'Nomme un autre poisson (série 6)'),
    Q('extra2-fishName-7', 'fishName', 'rare', 'Name another fish (set 7)', 'Nombra otro pez (serie 7)', 'Nomme un autre poisson (série 7)'),
    Q('extra2-fishName-8', 'fishName', 'legendary', 'Name another fish (set 8)', 'Nombra otro pez (serie 8)', 'Nomme un autre poisson (série 8)'),
    Q('extra2-game-1', 'game', 'common', 'Name another game (set 1)', 'Nombra otro juego (serie 1)', 'Nomme un autre jeu (série 1)'),
    Q('extra2-game-2', 'game', 'uncommon', 'Name another game (set 2)', 'Nombra otro juego (serie 2)', 'Nomme un autre jeu (série 2)'),
    Q('extra2-game-3', 'game', 'rare', 'Name another game (set 3)', 'Nombra otro juego (serie 3)', 'Nomme un autre jeu (série 3)'),
    Q('extra2-game-4', 'game', 'schoolar', 'Name another game (set 4)', 'Nombra otro juego (serie 4)', 'Nomme un autre jeu (série 4)'),
    Q('extra2-game-5', 'game', 'common', 'Name another game (set 5)', 'Nombra otro juego (serie 5)', 'Nomme un autre jeu (série 5)'),
    Q('extra2-game-6', 'game', 'uncommon', 'Name another game (set 6)', 'Nombra otro juego (serie 6)', 'Nomme un autre jeu (série 6)'),
    Q('extra2-game-7', 'game', 'rare', 'Name another game (set 7)', 'Nombra otro juego (serie 7)', 'Nomme un autre jeu (série 7)'),
    Q('extra2-game-8', 'game', 'legendary', 'Name another game (set 8)', 'Nombra otro juego (serie 8)', 'Nomme un autre jeu (série 8)'),
    Q('extra2-magnetic-1', 'magnetic', 'common', 'Name another magnetic thing (set 1)', 'Nombra otro cosa magnética (serie 1)', 'Nomme un autre objet magnétique (série 1)'),
    Q('extra2-magnetic-2', 'magnetic', 'uncommon', 'Name another magnetic thing (set 2)', 'Nombra otro cosa magnética (serie 2)', 'Nomme un autre objet magnétique (série 2)'),
    Q('extra2-magnetic-3', 'magnetic', 'rare', 'Name another magnetic thing (set 3)', 'Nombra otro cosa magnética (serie 3)', 'Nomme un autre objet magnétique (série 3)'),
    Q('extra2-magnetic-4', 'magnetic', 'schoolar', 'Name another magnetic thing (set 4)', 'Nombra otro cosa magnética (serie 4)', 'Nomme un autre objet magnétique (série 4)'),
    Q('extra2-magnetic-5', 'magnetic', 'common', 'Name another magnetic thing (set 5)', 'Nombra otro cosa magnética (serie 5)', 'Nomme un autre objet magnétique (série 5)'),
    Q('extra2-magnetic-6', 'magnetic', 'uncommon', 'Name another magnetic thing (set 6)', 'Nombra otro cosa magnética (serie 6)', 'Nomme un autre objet magnétique (série 6)'),
    Q('extra2-magnetic-7', 'magnetic', 'rare', 'Name another magnetic thing (set 7)', 'Nombra otro cosa magnética (serie 7)', 'Nomme un autre objet magnétique (série 7)'),
    Q('extra2-magnetic-8', 'magnetic', 'legendary', 'Name another magnetic thing (set 8)', 'Nombra otro cosa magnética (serie 8)', 'Nomme un autre objet magnétique (série 8)'),
    Q('extra2-titleName-1', 'titleName', 'common', 'Name another title (set 1)', 'Nombra otro título (serie 1)', 'Nomme un autre titre (série 1)'),
    Q('extra2-titleName-2', 'titleName', 'uncommon', 'Name another title (set 2)', 'Nombra otro título (serie 2)', 'Nomme un autre titre (série 2)'),
    Q('extra2-titleName-3', 'titleName', 'rare', 'Name another title (set 3)', 'Nombra otro título (serie 3)', 'Nomme un autre titre (série 3)'),
    Q('extra2-titleName-4', 'titleName', 'schoolar', 'Name another title (set 4)', 'Nombra otro título (serie 4)', 'Nomme un autre titre (série 4)'),
    Q('extra2-titleName-5', 'titleName', 'common', 'Name another title (set 5)', 'Nombra otro título (serie 5)', 'Nomme un autre titre (série 5)'),
    Q('extra2-titleName-6', 'titleName', 'uncommon', 'Name another title (set 6)', 'Nombra otro título (serie 6)', 'Nomme un autre titre (série 6)'),
    Q('extra2-titleName-7', 'titleName', 'rare', 'Name another title (set 7)', 'Nombra otro título (serie 7)', 'Nomme un autre titre (série 7)'),
    Q('extra2-titleName-8', 'titleName', 'legendary', 'Name another title (set 8)', 'Nombra otro título (serie 8)', 'Nomme un autre titre (série 8)'),
    Q('extra2-cardGame-1', 'cardGame', 'common', 'Name another card game (set 1)', 'Nombra otro juego de cartas (serie 1)', 'Nomme un autre jeu de cartes (série 1)'),
    Q('extra2-cardGame-2', 'cardGame', 'uncommon', 'Name another card game (set 2)', 'Nombra otro juego de cartas (serie 2)', 'Nomme un autre jeu de cartes (série 2)'),
    Q('extra2-cardGame-3', 'cardGame', 'rare', 'Name another card game (set 3)', 'Nombra otro juego de cartas (serie 3)', 'Nomme un autre jeu de cartes (série 3)'),
    Q('extra2-cardGame-4', 'cardGame', 'schoolar', 'Name another card game (set 4)', 'Nombra otro juego de cartas (serie 4)', 'Nomme un autre jeu de cartes (série 4)'),
    Q('extra2-cardGame-5', 'cardGame', 'common', 'Name another card game (set 5)', 'Nombra otro juego de cartas (serie 5)', 'Nomme un autre jeu de cartes (série 5)'),
    Q('extra2-cardGame-6', 'cardGame', 'uncommon', 'Name another card game (set 6)', 'Nombra otro juego de cartas (serie 6)', 'Nomme un autre jeu de cartes (série 6)'),
    Q('extra2-cardGame-7', 'cardGame', 'rare', 'Name another card game (set 7)', 'Nombra otro juego de cartas (serie 7)', 'Nomme un autre jeu de cartes (série 7)'),
    Q('extra2-cardGame-8', 'cardGame', 'legendary', 'Name another card game (set 8)', 'Nombra otro juego de cartas (serie 8)', 'Nomme un autre jeu de cartes (série 8)'),
    Q('extra2-hoofed-1', 'hoofed', 'common', 'Name another hoofed animal (set 1)', 'Nombra otro animal con pezuñas (serie 1)', 'Nomme un autre animal à sabots (série 1)'),
    Q('extra2-hoofed-2', 'hoofed', 'uncommon', 'Name another hoofed animal (set 2)', 'Nombra otro animal con pezuñas (serie 2)', 'Nomme un autre animal à sabots (série 2)'),
    Q('extra2-hoofed-3', 'hoofed', 'rare', 'Name another hoofed animal (set 3)', 'Nombra otro animal con pezuñas (serie 3)', 'Nomme un autre animal à sabots (série 3)'),
    Q('extra2-hoofed-4', 'hoofed', 'schoolar', 'Name another hoofed animal (set 4)', 'Nombra otro animal con pezuñas (serie 4)', 'Nomme un autre animal à sabots (série 4)'),
    Q('extra2-hoofed-5', 'hoofed', 'common', 'Name another hoofed animal (set 5)', 'Nombra otro animal con pezuñas (serie 5)', 'Nomme un autre animal à sabots (série 5)'),
    Q('extra2-hoofed-6', 'hoofed', 'uncommon', 'Name another hoofed animal (set 6)', 'Nombra otro animal con pezuñas (serie 6)', 'Nomme un autre animal à sabots (série 6)'),
    Q('extra2-hoofed-7', 'hoofed', 'rare', 'Name another hoofed animal (set 7)', 'Nombra otro animal con pezuñas (serie 7)', 'Nomme un autre animal à sabots (série 7)'),
    Q('extra2-hoofed-8', 'hoofed', 'legendary', 'Name another hoofed animal (set 8)', 'Nombra otro animal con pezuñas (serie 8)', 'Nomme un autre animal à sabots (série 8)'),
    Q('extra2-schoolJob-1', 'schoolJob', 'common', 'Name another school job (set 1)', 'Nombra otro trabajo de escuela (serie 1)', 'Nomme un autre métier d’école (série 1)'),
    Q('extra2-schoolJob-2', 'schoolJob', 'uncommon', 'Name another school job (set 2)', 'Nombra otro trabajo de escuela (serie 2)', 'Nomme un autre métier d’école (série 2)'),
    Q('extra2-schoolJob-3', 'schoolJob', 'rare', 'Name another school job (set 3)', 'Nombra otro trabajo de escuela (serie 3)', 'Nomme un autre métier d’école (série 3)'),
    Q('extra2-schoolJob-4', 'schoolJob', 'schoolar', 'Name another school job (set 4)', 'Nombra otro trabajo de escuela (serie 4)', 'Nomme un autre métier d’école (série 4)'),
    Q('extra2-schoolJob-5', 'schoolJob', 'common', 'Name another school job (set 5)', 'Nombra otro trabajo de escuela (serie 5)', 'Nomme un autre métier d’école (série 5)'),
    Q('extra2-schoolJob-6', 'schoolJob', 'uncommon', 'Name another school job (set 6)', 'Nombra otro trabajo de escuela (serie 6)', 'Nomme un autre métier d’école (série 6)'),
    Q('extra2-schoolJob-7', 'schoolJob', 'rare', 'Name another school job (set 7)', 'Nombra otro trabajo de escuela (serie 7)', 'Nomme un autre métier d’école (série 7)'),
    Q('extra2-schoolJob-8', 'schoolJob', 'legendary', 'Name another school job (set 8)', 'Nombra otro trabajo de escuela (serie 8)', 'Nomme un autre métier d’école (série 8)'),
    Q('extra2-gymExercise-1', 'gymExercise', 'common', 'Name another exercise (set 1)', 'Nombra otro ejercicio (serie 1)', 'Nomme un autre exercice (série 1)'),
    Q('extra2-gymExercise-2', 'gymExercise', 'uncommon', 'Name another exercise (set 2)', 'Nombra otro ejercicio (serie 2)', 'Nomme un autre exercice (série 2)'),
    Q('extra2-gymExercise-3', 'gymExercise', 'rare', 'Name another exercise (set 3)', 'Nombra otro ejercicio (serie 3)', 'Nomme un autre exercice (série 3)'),
    Q('extra2-gymExercise-4', 'gymExercise', 'schoolar', 'Name another exercise (set 4)', 'Nombra otro ejercicio (serie 4)', 'Nomme un autre exercice (série 4)'),
    Q('extra2-gymExercise-5', 'gymExercise', 'common', 'Name another exercise (set 5)', 'Nombra otro ejercicio (serie 5)', 'Nomme un autre exercice (série 5)'),
    Q('extra2-gymExercise-6', 'gymExercise', 'uncommon', 'Name another exercise (set 6)', 'Nombra otro ejercicio (serie 6)', 'Nomme un autre exercice (série 6)'),
    Q('extra2-gymExercise-7', 'gymExercise', 'rare', 'Name another exercise (set 7)', 'Nombra otro ejercicio (serie 7)', 'Nomme un autre exercice (série 7)'),
    Q('extra2-gymExercise-8', 'gymExercise', 'legendary', 'Name another exercise (set 8)', 'Nombra otro ejercicio (serie 8)', 'Nomme un autre exercice (série 8)'),
    Q('extra2-famousJohn-1', 'famousJohn', 'common', 'Name another famous John (set 1)', 'Nombra otro John famoso (serie 1)', 'Nomme un autre John célèbre (série 1)'),
    Q('extra2-famousJohn-2', 'famousJohn', 'uncommon', 'Name another famous John (set 2)', 'Nombra otro John famoso (serie 2)', 'Nomme un autre John célèbre (série 2)'),
    Q('extra2-famousJohn-3', 'famousJohn', 'rare', 'Name another famous John (set 3)', 'Nombra otro John famoso (serie 3)', 'Nomme un autre John célèbre (série 3)'),
    Q('extra2-famousJohn-4', 'famousJohn', 'schoolar', 'Name another famous John (set 4)', 'Nombra otro John famoso (serie 4)', 'Nomme un autre John célèbre (série 4)'),
    Q('extra2-famousJohn-5', 'famousJohn', 'common', 'Name another famous John (set 5)', 'Nombra otro John famoso (serie 5)', 'Nomme un autre John célèbre (série 5)'),
    Q('extra2-famousJohn-6', 'famousJohn', 'uncommon', 'Name another famous John (set 6)', 'Nombra otro John famoso (serie 6)', 'Nomme un autre John célèbre (série 6)'),
    Q('extra2-famousJohn-7', 'famousJohn', 'rare', 'Name another famous John (set 7)', 'Nombra otro John famoso (serie 7)', 'Nomme un autre John célèbre (série 7)'),
    Q('extra2-famousJohn-8', 'famousJohn', 'legendary', 'Name another famous John (set 8)', 'Nombra otro John famoso (serie 8)', 'Nomme un autre John célèbre (série 8)'),
    Q('extra2-famousRobert-1', 'famousRobert', 'common', 'Name another famous Robert (set 1)', 'Nombra otro Robert famoso (serie 1)', 'Nomme un autre Robert célèbre (série 1)'),
    Q('extra2-famousRobert-2', 'famousRobert', 'uncommon', 'Name another famous Robert (set 2)', 'Nombra otro Robert famoso (serie 2)', 'Nomme un autre Robert célèbre (série 2)'),
    Q('extra2-famousRobert-3', 'famousRobert', 'rare', 'Name another famous Robert (set 3)', 'Nombra otro Robert famoso (serie 3)', 'Nomme un autre Robert célèbre (série 3)'),
    Q('extra2-famousRobert-4', 'famousRobert', 'schoolar', 'Name another famous Robert (set 4)', 'Nombra otro Robert famoso (serie 4)', 'Nomme un autre Robert célèbre (série 4)'),
    Q('extra2-famousRobert-5', 'famousRobert', 'common', 'Name another famous Robert (set 5)', 'Nombra otro Robert famoso (serie 5)', 'Nomme un autre Robert célèbre (série 5)'),
    Q('extra2-famousRobert-6', 'famousRobert', 'uncommon', 'Name another famous Robert (set 6)', 'Nombra otro Robert famoso (serie 6)', 'Nomme un autre Robert célèbre (série 6)'),
    Q('extra2-famousRobert-7', 'famousRobert', 'rare', 'Name another famous Robert (set 7)', 'Nombra otro Robert famoso (serie 7)', 'Nomme un autre Robert célèbre (série 7)'),
    Q('extra2-famousRobert-8', 'famousRobert', 'legendary', 'Name another famous Robert (set 8)', 'Nombra otro Robert famoso (serie 8)', 'Nomme un autre Robert célèbre (série 8)'),
    Q('extra2-foodCube-1', 'foodCube', 'common', 'Name another food in a cube (set 1)', 'Nombra otro comida en cubo (serie 1)', 'Nomme un autre aliment en cube (série 1)'),
    Q('extra2-foodCube-2', 'foodCube', 'uncommon', 'Name another food in a cube (set 2)', 'Nombra otro comida en cubo (serie 2)', 'Nomme un autre aliment en cube (série 2)'),
    Q('extra2-foodCube-3', 'foodCube', 'rare', 'Name another food in a cube (set 3)', 'Nombra otro comida en cubo (serie 3)', 'Nomme un autre aliment en cube (série 3)'),
    Q('extra2-foodCube-4', 'foodCube', 'schoolar', 'Name another food in a cube (set 4)', 'Nombra otro comida en cubo (serie 4)', 'Nomme un autre aliment en cube (série 4)'),
    Q('extra2-foodCube-5', 'foodCube', 'common', 'Name another food in a cube (set 5)', 'Nombra otro comida en cubo (serie 5)', 'Nomme un autre aliment en cube (série 5)'),
    Q('extra2-foodCube-6', 'foodCube', 'uncommon', 'Name another food in a cube (set 6)', 'Nombra otro comida en cubo (serie 6)', 'Nomme un autre aliment en cube (série 6)'),
    Q('extra2-foodCube-7', 'foodCube', 'rare', 'Name another food in a cube (set 7)', 'Nombra otro comida en cubo (serie 7)', 'Nomme un autre aliment en cube (série 7)'),
    Q('extra2-foodCube-8', 'foodCube', 'legendary', 'Name another food in a cube (set 8)', 'Nombra otro comida en cubo (serie 8)', 'Nomme un autre aliment en cube (série 8)'),
    Q('extra2-collar-1', 'collar', 'common', 'Name another thing with a collar (set 1)', 'Nombra otro cosa con cuello (serie 1)', 'Nomme un autre chose avec un col (série 1)'),
    Q('extra2-collar-2', 'collar', 'uncommon', 'Name another thing with a collar (set 2)', 'Nombra otro cosa con cuello (serie 2)', 'Nomme un autre chose avec un col (série 2)'),
    Q('extra2-collar-3', 'collar', 'rare', 'Name another thing with a collar (set 3)', 'Nombra otro cosa con cuello (serie 3)', 'Nomme un autre chose avec un col (série 3)'),
    Q('extra2-collar-4', 'collar', 'schoolar', 'Name another thing with a collar (set 4)', 'Nombra otro cosa con cuello (serie 4)', 'Nomme un autre chose avec un col (série 4)'),
    Q('extra2-collar-5', 'collar', 'common', 'Name another thing with a collar (set 5)', 'Nombra otro cosa con cuello (serie 5)', 'Nomme un autre chose avec un col (série 5)'),
    Q('extra2-collar-6', 'collar', 'uncommon', 'Name another thing with a collar (set 6)', 'Nombra otro cosa con cuello (serie 6)', 'Nomme un autre chose avec un col (série 6)'),
    Q('extra2-collar-7', 'collar', 'rare', 'Name another thing with a collar (set 7)', 'Nombra otro cosa con cuello (serie 7)', 'Nomme un autre chose avec un col (série 7)'),
    Q('extra2-collar-8', 'collar', 'legendary', 'Name another thing with a collar (set 8)', 'Nombra otro cosa con cuello (serie 8)', 'Nomme un autre chose avec un col (série 8)'),
    Q('extra2-food-1', 'food', 'common', 'Name another food (set 1)', 'Nombra otro comida (serie 1)', 'Nomme un autre aliment (série 1)'),
    Q('extra2-food-2', 'food', 'uncommon', 'Name another food (set 2)', 'Nombra otro comida (serie 2)', 'Nomme un autre aliment (série 2)'),
    Q('extra2-food-3', 'food', 'rare', 'Name another food (set 3)', 'Nombra otro comida (serie 3)', 'Nomme un autre aliment (série 3)'),
    Q('extra2-food-4', 'food', 'schoolar', 'Name another food (set 4)', 'Nombra otro comida (serie 4)', 'Nomme un autre aliment (série 4)'),
    Q('extra2-food-5', 'food', 'common', 'Name another food (set 5)', 'Nombra otro comida (serie 5)', 'Nomme un autre aliment (série 5)'),
    Q('extra2-food-6', 'food', 'uncommon', 'Name another food (set 6)', 'Nombra otro comida (serie 6)', 'Nomme un autre aliment (série 6)'),
    Q('extra2-food-7', 'food', 'rare', 'Name another food (set 7)', 'Nombra otro comida (serie 7)', 'Nomme un autre aliment (série 7)'),
    Q('extra2-food-8', 'food', 'legendary', 'Name another food (set 8)', 'Nombra otro comida (serie 8)', 'Nomme un autre aliment (série 8)'),
    Q('extra2-countryA-1', 'countryA', 'common', 'Name another country (set 1)', 'Nombra otro país (serie 1)', 'Nomme un autre pays (série 1)'),
    Q('extra2-countryA-2', 'countryA', 'uncommon', 'Name another country (set 2)', 'Nombra otro país (serie 2)', 'Nomme un autre pays (série 2)'),
    Q('extra2-countryA-3', 'countryA', 'rare', 'Name another country (set 3)', 'Nombra otro país (serie 3)', 'Nomme un autre pays (série 3)'),
    Q('extra2-countryA-4', 'countryA', 'schoolar', 'Name another country (set 4)', 'Nombra otro país (serie 4)', 'Nomme un autre pays (série 4)'),
    Q('extra2-countryA-5', 'countryA', 'common', 'Name another country (set 5)', 'Nombra otro país (serie 5)', 'Nomme un autre pays (série 5)'),
    Q('extra2-countryA-6', 'countryA', 'uncommon', 'Name another country (set 6)', 'Nombra otro país (serie 6)', 'Nomme un autre pays (série 6)'),
    Q('extra2-countryA-7', 'countryA', 'rare', 'Name another country (set 7)', 'Nombra otro país (serie 7)', 'Nomme un autre pays (série 7)'),
    Q('extra2-countryA-8', 'countryA', 'legendary', 'Name another country (set 8)', 'Nombra otro país (serie 8)', 'Nomme un autre pays (série 8)'),
    Q('extra2-shapeSides-1', 'shapeSides', 'common', 'Name another shape (set 1)', 'Nombra otro forma (serie 1)', 'Nomme un autre forme (série 1)'),
    Q('extra2-shapeSides-2', 'shapeSides', 'uncommon', 'Name another shape (set 2)', 'Nombra otro forma (serie 2)', 'Nomme un autre forme (série 2)'),
    Q('extra2-shapeSides-3', 'shapeSides', 'rare', 'Name another shape (set 3)', 'Nombra otro forma (serie 3)', 'Nomme un autre forme (série 3)'),
    Q('extra2-shapeSides-4', 'shapeSides', 'schoolar', 'Name another shape (set 4)', 'Nombra otro forma (serie 4)', 'Nomme un autre forme (série 4)'),
    Q('extra2-shapeSides-5', 'shapeSides', 'common', 'Name another shape (set 5)', 'Nombra otro forma (serie 5)', 'Nomme un autre forme (série 5)'),
    Q('extra2-shapeSides-6', 'shapeSides', 'uncommon', 'Name another shape (set 6)', 'Nombra otro forma (serie 6)', 'Nomme un autre forme (série 6)'),
    Q('extra2-shapeSides-7', 'shapeSides', 'rare', 'Name another shape (set 7)', 'Nombra otro forma (serie 7)', 'Nomme un autre forme (série 7)'),
    Q('extra2-shapeSides-8', 'shapeSides', 'legendary', 'Name another shape (set 8)', 'Nombra otro forma (serie 8)', 'Nomme un autre forme (série 8)'),
    Q('extra2-scienceField-1', 'scienceField', 'common', 'Name another science field (set 1)', 'Nombra otro campo de ciencia (serie 1)', 'Nomme un autre domaine scientifique (série 1)'),
    Q('extra2-scienceField-2', 'scienceField', 'uncommon', 'Name another science field (set 2)', 'Nombra otro campo de ciencia (serie 2)', 'Nomme un autre domaine scientifique (série 2)'),
    Q('extra2-scienceField-3', 'scienceField', 'rare', 'Name another science field (set 3)', 'Nombra otro campo de ciencia (serie 3)', 'Nomme un autre domaine scientifique (série 3)'),
    Q('extra2-scienceField-4', 'scienceField', 'schoolar', 'Name another science field (set 4)', 'Nombra otro campo de ciencia (serie 4)', 'Nomme un autre domaine scientifique (série 4)'),
    Q('extra2-scienceField-5', 'scienceField', 'common', 'Name another science field (set 5)', 'Nombra otro campo de ciencia (serie 5)', 'Nomme un autre domaine scientifique (série 5)'),
    Q('extra2-scienceField-6', 'scienceField', 'uncommon', 'Name another science field (set 6)', 'Nombra otro campo de ciencia (serie 6)', 'Nomme un autre domaine scientifique (série 6)'),
    Q('extra2-scienceField-7', 'scienceField', 'rare', 'Name another science field (set 7)', 'Nombra otro campo de ciencia (serie 7)', 'Nomme un autre domaine scientifique (série 7)'),
    Q('extra2-scienceField-8', 'scienceField', 'legendary', 'Name another science field (set 8)', 'Nombra otro campo de ciencia (serie 8)', 'Nomme un autre domaine scientifique (série 8)'),
    Q('extra2-phoneFeature-1', 'phoneFeature', 'common', 'Name another phone feature (set 1)', 'Nombra otro función de teléfono (serie 1)', 'Nomme un autre fonction de téléphone (série 1)'),
    Q('extra2-phoneFeature-2', 'phoneFeature', 'uncommon', 'Name another phone feature (set 2)', 'Nombra otro función de teléfono (serie 2)', 'Nomme un autre fonction de téléphone (série 2)'),
    Q('extra2-phoneFeature-3', 'phoneFeature', 'rare', 'Name another phone feature (set 3)', 'Nombra otro función de teléfono (serie 3)', 'Nomme un autre fonction de téléphone (série 3)'),
    Q('extra2-phoneFeature-4', 'phoneFeature', 'schoolar', 'Name another phone feature (set 4)', 'Nombra otro función de teléfono (serie 4)', 'Nomme un autre fonction de téléphone (série 4)'),
    Q('extra2-phoneFeature-5', 'phoneFeature', 'common', 'Name another phone feature (set 5)', 'Nombra otro función de teléfono (serie 5)', 'Nomme un autre fonction de téléphone (série 5)'),
    Q('extra2-phoneFeature-6', 'phoneFeature', 'uncommon', 'Name another phone feature (set 6)', 'Nombra otro función de teléfono (serie 6)', 'Nomme un autre fonction de téléphone (série 6)'),
    Q('extra2-phoneFeature-7', 'phoneFeature', 'rare', 'Name another phone feature (set 7)', 'Nombra otro función de teléfono (serie 7)', 'Nomme un autre fonction de téléphone (série 7)'),
    Q('extra2-phoneFeature-8', 'phoneFeature', 'legendary', 'Name another phone feature (set 8)', 'Nombra otro función de teléfono (serie 8)', 'Nomme un autre fonction de téléphone (série 8)'),
    Q('extra2-rolls-1', 'rolls', 'common', 'Name another thing that rolls (set 1)', 'Nombra otro cosa que rueda (serie 1)', 'Nomme un autre chose qui roule (série 1)'),
    Q('extra2-rolls-2', 'rolls', 'uncommon', 'Name another thing that rolls (set 2)', 'Nombra otro cosa que rueda (serie 2)', 'Nomme un autre chose qui roule (série 2)'),
    Q('extra2-rolls-3', 'rolls', 'rare', 'Name another thing that rolls (set 3)', 'Nombra otro cosa que rueda (serie 3)', 'Nomme un autre chose qui roule (série 3)'),
    Q('extra2-rolls-4', 'rolls', 'schoolar', 'Name another thing that rolls (set 4)', 'Nombra otro cosa que rueda (serie 4)', 'Nomme un autre chose qui roule (série 4)'),
    Q('extra2-rolls-5', 'rolls', 'common', 'Name another thing that rolls (set 5)', 'Nombra otro cosa que rueda (serie 5)', 'Nomme un autre chose qui roule (série 5)'),
    Q('extra2-rolls-6', 'rolls', 'uncommon', 'Name another thing that rolls (set 6)', 'Nombra otro cosa que rueda (serie 6)', 'Nomme un autre chose qui roule (série 6)'),
    Q('extra2-rolls-7', 'rolls', 'rare', 'Name another thing that rolls (set 7)', 'Nombra otro cosa que rueda (serie 7)', 'Nomme un autre chose qui roule (série 7)'),
    Q('extra2-rolls-8', 'rolls', 'legendary', 'Name another thing that rolls (set 8)', 'Nombra otro cosa que rueda (serie 8)', 'Nomme un autre chose qui roule (série 8)'),
    Q('extra2-tree-1', 'tree', 'common', 'Name another tree (set 1)', 'Nombra otro árbol (serie 1)', 'Nomme un autre arbre (série 1)'),
    Q('extra2-tree-2', 'tree', 'uncommon', 'Name another tree (set 2)', 'Nombra otro árbol (serie 2)', 'Nomme un autre arbre (série 2)'),
    Q('extra2-tree-3', 'tree', 'rare', 'Name another tree (set 3)', 'Nombra otro árbol (serie 3)', 'Nomme un autre arbre (série 3)'),
    Q('extra2-tree-4', 'tree', 'schoolar', 'Name another tree (set 4)', 'Nombra otro árbol (serie 4)', 'Nomme un autre arbre (série 4)'),
    Q('extra2-tree-5', 'tree', 'common', 'Name another tree (set 5)', 'Nombra otro árbol (serie 5)', 'Nomme un autre arbre (série 5)'),
    Q('extra2-tree-6', 'tree', 'uncommon', 'Name another tree (set 6)', 'Nombra otro árbol (serie 6)', 'Nomme un autre arbre (série 6)'),
    Q('extra2-tree-7', 'tree', 'rare', 'Name another tree (set 7)', 'Nombra otro árbol (serie 7)', 'Nomme un autre arbre (série 7)'),
    Q('extra2-tree-8', 'tree', 'legendary', 'Name another tree (set 8)', 'Nombra otro árbol (serie 8)', 'Nomme un autre arbre (série 8)'),
    Q('extra2-drinkCan-1', 'drinkCan', 'common', 'Name another drink in a can (set 1)', 'Nombra otro bebida en lata (serie 1)', 'Nomme un autre boisson en canette (série 1)'),
    Q('extra2-drinkCan-2', 'drinkCan', 'uncommon', 'Name another drink in a can (set 2)', 'Nombra otro bebida en lata (serie 2)', 'Nomme un autre boisson en canette (série 2)'),
    Q('extra2-drinkCan-3', 'drinkCan', 'rare', 'Name another drink in a can (set 3)', 'Nombra otro bebida en lata (serie 3)', 'Nomme un autre boisson en canette (série 3)'),
    Q('extra2-drinkCan-4', 'drinkCan', 'schoolar', 'Name another drink in a can (set 4)', 'Nombra otro bebida en lata (serie 4)', 'Nomme un autre boisson en canette (série 4)'),
    Q('extra2-drinkCan-5', 'drinkCan', 'common', 'Name another drink in a can (set 5)', 'Nombra otro bebida en lata (serie 5)', 'Nomme un autre boisson en canette (série 5)'),
    Q('extra2-drinkCan-6', 'drinkCan', 'uncommon', 'Name another drink in a can (set 6)', 'Nombra otro bebida en lata (serie 6)', 'Nomme un autre boisson en canette (série 6)'),
    Q('extra2-drinkCan-7', 'drinkCan', 'rare', 'Name another drink in a can (set 7)', 'Nombra otro bebida en lata (serie 7)', 'Nomme un autre boisson en canette (série 7)'),
    Q('extra2-drinkCan-8', 'drinkCan', 'legendary', 'Name another drink in a can (set 8)', 'Nombra otro bebida en lata (serie 8)', 'Nomme un autre boisson en canette (série 8)'),
    Q('extra2-oneName-1', 'oneName', 'common', 'Name another one-word name (set 1)', 'Nombra otro nombre de una palabra (serie 1)', 'Nomme un autre nom en un mot (série 1)'),
    Q('extra2-oneName-2', 'oneName', 'uncommon', 'Name another one-word name (set 2)', 'Nombra otro nombre de una palabra (serie 2)', 'Nomme un autre nom en un mot (série 2)'),
    Q('extra2-oneName-3', 'oneName', 'rare', 'Name another one-word name (set 3)', 'Nombra otro nombre de una palabra (serie 3)', 'Nomme un autre nom en un mot (série 3)'),
    Q('extra2-oneName-4', 'oneName', 'schoolar', 'Name another one-word name (set 4)', 'Nombra otro nombre de una palabra (serie 4)', 'Nomme un autre nom en un mot (série 4)'),
    Q('extra2-oneName-5', 'oneName', 'common', 'Name another one-word name (set 5)', 'Nombra otro nombre de una palabra (serie 5)', 'Nomme un autre nom en un mot (série 5)'),
    Q('extra2-oneName-6', 'oneName', 'uncommon', 'Name another one-word name (set 6)', 'Nombra otro nombre de una palabra (serie 6)', 'Nomme un autre nom en un mot (série 6)'),
    Q('extra2-oneName-7', 'oneName', 'rare', 'Name another one-word name (set 7)', 'Nombra otro nombre de una palabra (serie 7)', 'Nomme un autre nom en un mot (série 7)'),
    Q('extra2-oneName-8', 'oneName', 'legendary', 'Name another one-word name (set 8)', 'Nombra otro nombre de una palabra (serie 8)', 'Nomme un autre nom en un mot (série 8)'),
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
  const critFor = (date, promptId, answer, chancePct) => {
    const pct = Number.isFinite(chancePct) ? Math.max(1, Math.min(100, Math.floor(chancePct))) : 1;
    return (hashDate(String(date || '') + String(promptId || '') + String(answer || '')) % 100) < pct;
  };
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
  /* Classic dives walk a bank order: today's shelf first, then the rest of
     the shuffled sea.  Each replay starts at the next prompt so no prompt
     repeats until the whole bank has been dealt. */
  const classicOrder = (key) => {
    const shelf = dayShelf(key, 9);
    const rest = shufflePrompts('krillion-classic|' + String(key)).filter((p) => !shelf.some((s) => s.id === p.id));
    return shelf.concat(rest);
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
  const promptIdSet = () => new Set(PROMPTS.map((p) => p.id));
  const validPromptList = (arr, full) => {
    if (!Array.isArray(arr)) return false;
    if (full && arr.length !== PROMPTS.length) return false;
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
  const buildOrder = (seen, seed) => {
    const ids = promptIdSet();
    let kept = (Array.isArray(seen) ? seen : []).filter((id, i, a) => typeof id === 'string' && ids.has(id) && a.indexOf(id) === i);
    if (kept.length >= PROMPTS.length) kept = [];
    const seenSet = new Set(kept);
    const unseen = PROMPTS.map((p) => p.id).filter((id) => !seenSet.has(id));
    let order = shuffleWithSeed(unseen, seed).concat(kept);
    /* Keep one deep prompt in reach of the first seven, like the day shelf. */
    if (order.length >= 7) {
      const deepId = (id) => RARITIES[PROMPT_BY_ID[id].rarity].order >= 4;
      if (!order.slice(0, 7).some(deepId)) {
        /* Never pull an already-seen prompt into the first seven while any
           unseen prompt is still waiting: repeats only start once every
           prompt in the bank has been served. */
        const at = order.findIndex((id, i) => i >= 7 && deepId(id) && (unseen.length <= 6 || i < unseen.length));
        if (at >= 0) { const tmp = order[6]; order[6] = order[at]; order[at] = tmp; }
      }
    }
    return { order: order, seen: kept };
  };
  const markSeenList = (seen, ids) => {
    const valid = promptIdSet();
    let out = (Array.isArray(seen) ? seen : []).filter((id, i, a) => typeof id === 'string' && valid.has(id) && a.indexOf(id) === i);
    if (out.length >= PROMPTS.length) out = [];
    for (const id of ids) {
      if (!valid.has(id) || out.includes(id)) continue;
      out.push(id);
    }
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
      delete state.abyssCutDive; delete state.lavaSinks; delete state.shopRerolls; delete state.jokerLevels;
      cursor = 0;
      if (seen.length >= PROMPTS.length) seen = [];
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

  /* ---------------------------------------------------- Krillion evolution -- */
  const EVOLUTIONS = Object.freeze([
    Object.freeze({ id: 'base', min: 1, max: 9, name: Object.freeze({ en: 'Reef Krill', es: 'Krill del Arrecife', fr: 'Krill du Récif' }) }),
    Object.freeze({ id: 'big', min: 10, max: 19, name: Object.freeze({ en: 'Growing Krill', es: 'Krill creciente', fr: 'Krill grandissant' }) }),
    Object.freeze({ id: 'crowned', min: 20, max: 29, name: Object.freeze({ en: 'Crowned Krill', es: 'Krill coronado', fr: 'Krill couronné' }) }),
    Object.freeze({ id: 'aura', min: 30, max: 39, name: Object.freeze({ en: 'Aura Krill', es: 'Krill de aura', fr: 'Krill d’aura' }) }),
    Object.freeze({ id: 'glow', min: 40, max: 49, name: Object.freeze({ en: 'Glowing Krill', es: 'Krill resplandeciente', fr: 'Krill rayonnant' }) }),
    Object.freeze({ id: 'abyssal', min: 50, max: 50, name: Object.freeze({ en: 'Abyssal Krill', es: 'Krill abisal', fr: 'Krill abyssal' }) })
  ]);
  const evolutionFor = (level) => {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(level) || 1)));
    const evo = EVOLUTIONS.find((e) => lv >= e.min && lv <= e.max) || EVOLUTIONS[0];
    return Object.freeze({ id: evo.id, stage: EVOLUTIONS.indexOf(evo) + 1, level: lv, min: evo.min, max: evo.max, name: evo.name });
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

  /* ------------------------------------------------------------ the state -- */
  const EMPTY = () => ({ version: VERSION, date: '', answered: {}, xp: 0, gems: 0, depth: 0, answers: 0, correct: 0, krillion: 0, skins: { owned: ['krill'], equipped: 'krill' }, lifetime: { xp: 0, gems: 0, earned: 0, dives: 0, best: 0, kp: 0 }, vouchers: [], jokers: [], shopSeen: [], seen: [], order: [], bucks: 0, accessories: { owned: [], equipped: NONE }, trails: { owned: [], equipped: NONE }, dive: 1, cursor: 0 });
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
      if (typeof life.kpFrac === 'number' && Number.isFinite(life.kpFrac) && life.kpFrac >= 0 && life.kpFrac < 1) out.lifetime.kpFrac = life.kpFrac;
      if (count(life.lastActivity)) out.lifetime.lastActivity = life.lastActivity;
      if (count(life.interestAt)) out.lifetime.interestAt = life.interestAt;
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
    if (validPromptList(raw.seen, false)) {
      for (const id of raw.seen) if (!out.seen.includes(id)) out.seen.push(id);
    }
    if (validPromptList(raw.order, true)) out.order = raw.order.slice();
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
    return out;
  };
  const validate = (raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== VERSION) return false;
    if (raw.date !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(String(raw.date))) return false;
    if (!raw.skins || typeof raw.skins !== 'object' || !Array.isArray(raw.skins.owned) || !raw.skins.owned.includes('krill')) return false;
    if (typeof raw.skins.equipped !== 'string' || !SKIN_BY_ID[raw.skins.equipped]) return false;
    if (!count(raw.gems)) return false;
    if (raw.lifetime && typeof raw.lifetime === 'object' && !Array.isArray(raw.lifetime)) {
      const life = raw.lifetime;
      if (life.kpFrac !== undefined && !(typeof life.kpFrac === 'number' && Number.isFinite(life.kpFrac) && life.kpFrac >= 0 && life.kpFrac < 1)) return false;
      if (life.lastActivity !== undefined && !count(life.lastActivity)) return false;
      if (life.interestAt !== undefined && !count(life.interestAt)) return false;
      if (life.correct !== undefined && !count(life.correct)) return false;
      if (life.bosses !== undefined && !count(life.bosses)) return false;
    }
    if (raw.bucks !== undefined && !halfCount(raw.bucks)) return false;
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
    if (raw.pearly !== undefined) {
      if (!raw.pearly || typeof raw.pearly !== 'object' || Array.isArray(raw.pearly)) return false;
      if (Object.keys(raw.pearly).length !== 2 || !count(raw.pearly.at) || ![1, 1.5, 2, 2.5, 3].includes(raw.pearly.mult)) return false;
    }
    if (raw.lavaSinks !== undefined && !(Number.isSafeInteger(raw.lavaSinks) && raw.lavaSinks >= 0 && raw.lavaSinks <= 1000)) return false;
    if (raw.seen !== undefined && !validPromptList(raw.seen, false)) return false;
    if (raw.order !== undefined && !(Array.isArray(raw.order) && raw.order.length === 0) && !validPromptList(raw.order, true)) return false;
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
      for (const k of ['lastActivity', 'interestAt', 'correct', 'bosses']) if (Object.prototype.hasOwnProperty.call(life, k)) fixed[k] = life[k];
      for (const k of Object.keys(life)) if (!Object.prototype.hasOwnProperty.call(fixed, k)) fixed[k] = life[k];
      current = Object.assign({}, current, { lifetime: fixed });
    }
    if (legacyWallet) current = Object.assign({}, current, { bucks: 0, accessories: { owned: [], equipped: NONE }, trails: { owned: [], equipped: NONE } });
    if (legacyDive) current = Object.assign({}, current, { dive: 1, cursor: 0 });
    if (legacyShop) current = Object.assign({}, current, { vouchers: [], jokers: [], shopSeen: [] });
    if (legacyOrder) current = Object.assign({}, current, { seen: current.seen === undefined ? [] : current.seen, order: current.order === undefined ? [] : current.order });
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
    if (legacy || legacyWallet || legacyDive || legacyShop || legacyPrompts || legacyOrder) {
      const ordered = {};
      const base = EMPTY();
      for (const k of Object.keys(base)) if (Object.prototype.hasOwnProperty.call(current, k)) ordered[k] = current[k];
      for (const k of Object.keys(current)) if (!Object.prototype.hasOwnProperty.call(ordered, k)) ordered[k] = current[k];
      current = ordered;
    }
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
    { id: 'float-toucan', price: 40, name: { en: 'Toucan Float', es: 'Flotador de tucán', fr: 'Bouée toucan' } }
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
    { id: 'aurora', price: 160, name: { en: 'Aurora', es: 'Aurora', fr: 'Aurore' } }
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
    { id: 'icy-set', skin: 'tidepool', accessories: ['float-dragonfly'], trail: 'icy',
      name: { en: 'The Icy Set', es: 'El Set Helado', fr: 'Le Set Glacé' },
      effect: { en: 'While a prompt timer runs, every 2 s elapsed rolls 20% to freeze the clock for 1 s (never in the last second).', es: 'Mientras corre el tiempo de una pregunta, cada 2 s transcurridos tira un 20 % para congelar el reloj 1 s (nunca en el último segundo).', fr: 'Pendant le chrono d’une question, toutes les 2 s écoulées tentent 20 % de geler le chrono 1 s (jamais à la dernière seconde).' } },
    { id: 'og-krillion', skin: 'krill', accessories: ['float-dragon'], trail: 'rainbow',
      name: { en: 'OG Krillion', es: 'OG Krillion', fr: 'OG Krillion' },
      effect: { en: '+20% depth.', es: '+20 % de profundidad.', fr: '+20 % de profondeur.' } },
    { id: 'second-sun', skin: 'sunfish', accessories: ['float-duck'], trail: 'fire',
      name: { en: 'The Second Sun', es: 'El Segundo Sol', fr: 'Le Deuxième Soleil' },
      effect: { en: '+4% crit chance.', es: '+4 % de probabilidad de crítico.', fr: '+4 % de chances de critique.' } },
    { id: 'reefs-are-good', skin: 'coralbell', accessories: ['float-flamingo'], trail: 'petals',
      name: { en: 'Reefs Are Good', es: 'Los Arrecifes Están Bien', fr: 'Les Récifs Sont Bien' },
      effect: { en: 'Each jellyfish passed gives +1% Compound Interest speed (cap +100%).', es: 'Cada medusa superada da +1 % de velocidad a Interés Compuesto (tope +100 %).', fr: 'Chaque méduse dépassée donne +1 % de vitesse à Intérêt composé (plafond +100 %).' } },
    { id: 'abyss-watcher', skin: 'abyss', accessories: ['float-whale', 'float-shark'], trail: 'ink',
      name: { en: 'Abyss Watcher', es: 'Vigía Abisal', fr: 'Veilleur abyssal' },
      effect: { en: 'Reaching 5000 m in a dive cuts Faucet cooldown by 1 min, once per dive.', es: 'Llegar a 5000 m en una inmersión reduce el enfriamiento del Grifo 1 min, una vez por inmersión.', fr: 'Atteindre 5000 m dans une plongée réduit le délai du Robinet de 1 min, une fois par plongée.' } },
    { id: 'up-down', skin: 'glow', accessories: ['float-turtle'], trail: 'dollar',
      name: { en: 'UP-DOWN', es: 'UP-DOWN', fr: 'UP-DOWN' },
      effect: { en: '1 in 20 correct answers go +1–100 m deeper and gain that much XP.', es: '1 de cada 20 respuestas correctas baja +1–100 m más y gana esa misma XP.', fr: '1 bonne réponse sur 20 descend +1–100 m plus bas et gagne autant d’XP.' } },
    { id: 'eeleckriking', skin: 'storm', accessories: ['float-unicorn'], trail: 'lightning',
      name: { en: 'Eeleckriking', es: 'Eeleckriking', fr: 'Électrikrill' },
      effect: { en: '1 in 5 correct answers zap a critter: +15 XP and +2 KP.', es: '1 de cada 5 respuestas correctas electrocutan a una criatura: +15 XP y +2 KP.', fr: '1 bonne réponse sur 5 foudroie une créature : +15 XP et +2 KP.' } },
    { id: 'treasurer', skin: 'pearl', accessories: ['float-swan'], trail: 'snowflakes',
      name: { en: 'Treasurer', es: 'Tesorero', fr: 'Trésorier' },
      effect: { en: '1% of XP payments are Pearly (×3 XP), losing 0.5 per hour down to ×1; a new Pearly resets ×3.', es: 'El 1 % de los pagos de XP son Perlados (×3 XP), que bajan 0,5 por hora hasta ×1; un nuevo Perlado vuelve a ×3.', fr: '1 % des paiements d’XP sont Nacrés (×3 XP), perdant 0,5 par heure jusqu’à ×1 ; un nouveau Nacré remet ×3.' } },
    { id: 'lava-lamp', skin: 'magma', accessories: ['float-dragon'], trail: 'fire',
      name: { en: 'Lava Lamp', es: 'Lámpara de Lava', fr: 'Lampe à lave' },
      effect: { en: 'Every correct sink drains 0.1% water and sometimes cuts Faucet cooldown. Out of water, Faucet cooldown stays 1 h.', es: 'Cada hundimiento correcto drena un 0,1 % de agua y a veces recorta el enfriamiento del Grifo. Sin agua, el enfriamiento del Grifo se queda en 1 h.', fr: 'Chaque plongée réussie draine 0,1 % d’eau et raccourcit parfois le délai du Robinet. Sans eau, le délai du Robinet reste à 1 h.' } },
    { id: 'critting-like-crazy', skin: 'krillion', accessories: ['float-duck'], trail: 'rainbow',
      name: { en: 'Critting like Crazy!!!', es: 'Critting like Crazy!!!', fr: 'Critting like Crazy!!!' },
      effect: { en: 'From :00 to :10 every hour, all crit chances are 10% (Krill Dive and main game).', es: 'De :00 a :10 de cada hora, toda probabilidad de crítico es 10 % (Krill Dive y juego principal).', fr: 'De :00 à :10 chaque heure, toutes les chances de critique sont de 10 % (Krill Dive et jeu principal).' } }
  ]);
  const SET_BY_ID = {};
  for (const st of SETS) SET_BY_ID[st.id] = st;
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
      desc: { en: '1 in a Krillion answers go +5% deeper.', es: 'Las respuestas 1 in a Krillion van +5 % más profundo.', fr: 'Les réponses 1 in a Krillion descendent +5 % plus profond.' } },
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
      desc: { en: 'Answers from 3000 m go +10% deeper.', es: 'Las respuestas desde 3000 m van +10 % más profundo.', fr: 'Les réponses depuis 3000 m descendent +10 % plus profond.' } },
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
  ]);
  const JOKERS = Object.freeze([
    { id: 'seeping-coins', price: SHOP_PRICE, name: { en: 'Seeping Coins', es: 'Seeping Coins', fr: 'Seeping Coins' },
      desc: { en: 'At dive end, +1 main-game coin per 1 km of depth.', es: 'Al final de la inmersión, +1 moneda del juego principal por cada 1 km de profundidad.', fr: 'À la fin de la plongée, +1 pièce du jeu principal par 1 km de profondeur.' } },
    { id: 'rare-is-good', price: SHOP_PRICE, name: { en: 'Rare is good', es: 'Rare is good', fr: 'Rare is good' },
      desc: { en: 'Rare answers go ×1.25 deeper.', es: 'Las respuestas Rare van ×1,25 más profundo.', fr: 'Les réponses Rare descendent ×1,25 plus profond.' } },
    { id: 'once-in-a-lifetime', price: SHOP_PRICE, name: { en: 'Once in a Lifetime', es: 'Once in a Lifetime', fr: 'Once in a Lifetime' },
      desc: { en: 'When a 1 in a Krillion answer occurs: +10000 XP, +100 coins, Faucet cooldown −2 s, +10 gems, +100 Krillibucks.', es: 'Cuando ocurre una respuesta 1 in a Krillion: +10000 XP, +100 monedas, enfriamiento del Grifo −2 s, +10 gemas, +100 Krillibucks.', fr: 'Quand une réponse 1 in a Krillion survient : +10000 XP, +100 pièces, délai du Robinet −2 s, +10 gemmes, +100 Krillibucks.' } },
    { id: 'detailed-ocean', price: SHOP_PRICE, name: { en: 'Detailed Ocean', es: 'Detailed Ocean', fr: 'Detailed Ocean' },
      desc: { en: 'Deeper dives reveal more scene critters.', es: 'Cuanto más profundo, más criaturas de la escena se ven.', fr: 'Plus la plongée est profonde, plus de créatures de la scène apparaissent.' } },
    { id: 'gem-collector', price: 8, name: { en: 'Gem Collector', es: 'Coleccionista de gemas', fr: 'Collectionneur de gemmes' },
      desc: { en: 'At dive end, +2 gems for every correct answer.', es: 'Al final de la inmersión, +2 gemas por cada respuesta correcta.', fr: 'À la fin de la plongée, +2 gemmes par réponse correcte.' } },
    { id: 'lucky-fin', price: 10, name: { en: 'Lucky Fin', es: 'Aleta afortunada', fr: 'Nageoire chanceuse' },
      desc: { en: 'Crit chance +1%.', es: 'Probabilidad de crítico +1 %.', fr: 'Chances de critique +1 %.' } },
    { id: 'deep-diver', price: 12, name: { en: 'Deep Diver', es: 'Buceador profundo', fr: 'Plongeur profond' },
      desc: { en: 'Answers worth 500 m or more go +15% deeper.', es: 'Las respuestas de 500 m o más van +15 % más profundo.', fr: 'Les réponses de 500 m ou plus descendent 15 % plus profond.' } },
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
      desc: { en: 'Answers from 3000 m go +18% deeper.', es: 'Las respuestas desde 3000 m van +18 % más profundo.', fr: 'Les réponses depuis 3000 m descendent +18 % plus profond.' } },
    { id: 'krillion-kraken', price: 20, rarity: 'legendary', fx: { krillionPct: 0.12 }, name: { en: 'Krillion Kraken', es: 'Krillion Kraken', fr: 'Krillion Kraken' },
      desc: { en: '1 in a Krillion answers go +12% deeper.', es: 'Las respuestas 1 in a Krillion van +12 % más profundo.', fr: 'Les réponses 1 in a Krillion descendent +12 % plus profond.' } },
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
      desc: { en: 'Answers from 3000 m go +12% deeper.', es: 'Las respuestas desde 3000 m van +12 % más profundo.', fr: 'Les réponses depuis 3000 m descendent +12 % plus profond.' } },
    { id: 'rare-eel', price: 12, rarity: 'rare', fx: { rarePct: 0.08 }, name: { en: 'Rare Eel', es: 'Rare Eel', fr: 'Rare Eel' },
      desc: { en: 'Rare+ answers go +8% deeper.', es: 'Las respuestas raras o mejores van +8 % más profundo.', fr: 'Les réponses rares ou mieux descendent +8 % plus profond.' } },
    { id: 'krillion-lobster', price: 12, rarity: 'rare', fx: { krillionPct: 0.06 }, name: { en: 'Krillion Lobster', es: 'Krillion Lobster', fr: 'Krillion Lobster' },
      desc: { en: '1 in a Krillion answers go +6% deeper.', es: 'Las respuestas 1 in a Krillion van +6 % más profundo.', fr: 'Les réponses 1 in a Krillion descendent +6 % plus profond.' } },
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
    return chosen.map((offer) => {
      const full = offer.kind === 'joker' && ownedJokers.length >= cap;
      const poor = round2(state.bucks) < offer.price;
      return Object.assign({}, offer, {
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
    return { ok: true, voucherId: id, price: offer.price, patch: next };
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
    return { ok: true, jokerId: id, price: offer.price, patch: next };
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
    const next = normalize(Object.assign({}, state, { bucks: round2(state.bucks - cost), shopRerolls: Math.max(0, Math.floor(Number(state.shopRerolls) || 0)) + 1 }));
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
  /* Passive Krillion XP interest.  Unlocked at level 20: every full second
     awake pays 0.01% of the banked KP, compounded.  KP stays an integer and
     the remainder lives in lifetime.kpFrac.  After five minutes without user
     input the Krillion sleeps and no interest accrues.  Offline/reload
     catch-up is capped at lastActivity + AFK_SLEEP_MS. */
  const accrueInterest = (rawState, now) => {
    const state = normalize(rawState);
    const at = nowMsOf(now);
    const unlocked = interestUnlockedFor(state);
    const base = {
      ok: true, state: state, patch: state, changed: false, accrued: 0, ticks: 0,
      asleep: asleepAt(state, at), unlocked: unlocked, kpFrac: Number(state.lifetime.kpFrac) || 0,
      lastActivity: state.lifetime.lastActivity === undefined ? null : state.lifetime.lastActivity,
      interestAt: state.lifetime.interestAt === undefined ? null : state.lifetime.interestAt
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
    if (capEnd > interestAt) ticks = Math.floor((capEnd - interestAt) / 1000);
    let total = state.lifetime.kp + (Number(state.lifetime.kpFrac) || 0);
    if (ticks > 0) total *= Math.pow(1 + KP_INTEREST_RATE, ticks);
    let newKp = Math.floor(total);
    let newFrac = Number((total - newKp).toFixed(12));
    if (newFrac >= 1) { newKp += 1; newFrac = 0; }
    if (newFrac < 0) newFrac = 0;
    const nextInterestAt = ticks > 0 ? interestAt + ticks * KP_INTEREST_INTERVAL_MS : interestAt;
    const life = Object.assign({}, state.lifetime, {
      kp: newKp, kpFrac: newFrac, lastActivity: last, interestAt: nextInterestAt
    });
    let next = normalize(Object.assign({}, state, { lifetime: life }));
    const newlyAch = withAchievements(state, next);
    if (newlyAch.length) next = normalize(next);
    const changed = JSON.stringify(next) !== JSON.stringify(state);
    return {
      ok: true, state: next, patch: next, changed: changed,
      accrued: newKp - state.lifetime.kp, ticks: ticks, asleep: asleep, unlocked: true,
      kpFrac: newFrac, lastActivity: last, interestAt: nextInterestAt, achievements: newlyAch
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
    const critChancePct = critPctFor(playerLevel);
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
    const effectiveTimerMs = Math.max(1000, timerMs + effectiveFriendBuff.timerMs - timerPenaltyMs);
    const streak = state.streak || 0;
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
    const interestUnlocked = level >= KP_INTEREST_UNLOCK_LEVEL;
    const kpFrac = Number(state.lifetime.kpFrac) || 0;
    const next = nextLevel === null ? null : Object.freeze({
      level: nextLevel, kp: KP_THRESHOLDS[nextLevel - 2],
      need: KP_THRESHOLDS[nextLevel - 2] - kp,
      have: kp - kpFloorFor(level), span: KP_THRESHOLDS[nextLevel - 2] - kpFloorFor(level),
      cost: KP_THRESHOLDS[nextLevel - 2] - kpFloorFor(level)
    });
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
      evolution: evolutionFor(level), streak: streak, streakMult: streakMultFor(streak),
      bossPromptNo: bossPromptNo, bossActive: bossActive, boss: bossFor(level),
      dailyBonusAvailable: state.bonusDate !== today,
      achievements: Object.freeze(Array.isArray(state.achievements) ? state.achievements.slice() : []),
      activeSet: activeSetId,
      activeSetInfo: activeSet ? Object.freeze({ id: activeSet.id, name: label(activeSet.name, options.locale), effect: label(activeSet.effect, options.locale) }) : null,
      reefJellies: reefJellies, reefBonusPct: reefBonusPct,
      pearly: state.pearly ? Object.freeze({ at: state.pearly.at, mult: state.pearly.mult, current: pearlyMultAt(state.pearly, atMs) }) : null,
      lavaSinks: Number.isSafeInteger(state.lavaSinks) ? state.lavaSinks : 0,
      speedMax: SPEED_MAX, speedVoucher: vouchers.includes('speed-tide'), speedJokers: Object.freeze(jokers.filter((id) => id === 'quick-fin' || id === 'snap-jaw')),
      asleep: asleep, interestUnlocked: interestUnlocked, interestRate: KP_INTEREST_RATE,
      kpFrac: kpFrac,
      lastActivity: state.lifetime.lastActivity === undefined ? null : state.lifetime.lastActivity,
      interestAt: state.lifetime.interestAt === undefined ? null : state.lifetime.interestAt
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
        depth: depth, crit: crit, ballast: 1, xp: 0, gems: 0, bonus: 0, bucks: 0, bucksBase: 0, bucksInterest: 0, bucksBalance: state.bucks, answer: typed,
        promptId: promptId, reason: null, state: state
      };
    }
    const staleDay = state.date !== today;
    const hadOrder = validPromptList(state.order, true);
    if (staleDay) {
      /* A save from another day: today's dive starts clean, the shelf carries. */
      state.answered = {}; state.date = today;
      state.xp = 0; state.correct = 0; state.krillion = 0; state.depth = 0; state.answers = 0;
      state.dive = 1; state.cursor = 0;
      state.vouchers = []; state.jokers = []; state.shopSeen = [];
      delete state.abyssCutDive; delete state.lavaSinks; delete state.shopRerolls; delete state.jokerLevels;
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
    const found = answerRarity(prompt.pool, options.locale, typed);
    const timedOut = options.timeout === true;
    /* A listed answer keeps its own tier.  An unlisted answer is no longer a
       miss: its local weirdness score chooses a depth band.  A timeout still
       stays on the surface and banks nothing. */
    const weird = !timedOut && typed && found === null ? weirdness(typed, options.locale) : null;
    const paidRarity = timedOut || !typed ? null : (found || weird.rarity);
    const isCorrect = paidRarity !== null;
    const promptPos = shelfNow.findIndex((p) => p.id === promptId) + 1;
    const event = deepEventFor(today, promptPos, dayCount);
    const boss = promptPos === 7;
    const prevPrompt = promptPos > 1 ? shelfNow[promptPos - 2] : null;
    const prevRec = prevPrompt ? state.answered[prevPrompt.id] : null;
    const oldmapActive = !!(prevRec && prevRec.event && prevRec.event.type === 'oldmap');
    const rewardRarity = oldmapActive && paidRarity ? 'legendary' : paidRarity;
    const baseDepth = paidRarity === null ? 0 : (oldmapActive ? Math.max(RARITIES[paidRarity].m, RARITIES.legendary.m) : (found ? RARITIES[found].m : weird.depth));
    const streakBefore = state.streak || 0;
    const streakAfter = isCorrect ? streakBefore + 1 : 0;
    const streakMult = streakMultFor(streakAfter);
    const vouchers = state.mode === 'classic' ? [] : state.vouchers;
    const jokers = state.mode === 'classic' ? [] : state.jokers;
    const fx = fxFor(state);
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
    const crit = baseDepth > 0 && critFor(today, promptId, typed, critPct);
    let depthMult = 1;
    if (vouchers.includes('planktonic') && paidRarity === 'common') depthMult *= 1.2;
    if (jokers.includes('rare-is-good') && paidRarity === 'rare') depthMult *= 1.25;
    if (jokers.includes('deep-diver') && baseDepth >= 500) depthMult *= 1.15;
    if (vouchers.includes('rank-deep')) depthMult *= rankMult;
    if (boss) depthMult *= 2;
    if (oldmapActive && paidRarity) depthMult *= 2;
    depthMult *= streakMult;
    if (fx.depthPct) depthMult *= 1 + Number(fx.depthPct);
    if (fx.rarePct && (rewardRarity === 'rare' || rewardRarity === 'legendary' || rewardRarity === 'krillion')) depthMult *= 1 + Number(fx.rarePct);
    if (fx.krillionPct && rewardRarity === 'krillion') depthMult *= 1 + Number(fx.krillionPct);
    if (fx.bossPct && boss) depthMult *= 1 + Number(fx.bossPct);
    if (fx.abyssDepthPct && baseDepth >= 3000) depthMult *= 1 + Number(fx.abyssDepthPct);
    if (fx.streakPct && streakAfter > 0) depthMult *= 1 + Number(fx.streakPct);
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
    let zap = false, zapXp = 0, zapKp = 0;
    if (setId === 'eeleckriking' && paidRarity !== null && (hashDate('eeleckriking|' + today + '|' + promptId + '|' + typed) % EELEK_RATE) === 0) {
      zap = true; zapXp = EELEK_XP; zapKp = EELEK_KP;
    }
    /* The level's +5% XP and +5% gems apply here, rounded down, so the player
       is paid exactly what the rules promise at the level they hold. */
    const friendPct = Number(fx.friendPct) || 0;
    let xpMult = 1 + buffs.xpPct / 100 + (friendBuffs.xpPct / 100) * (1 + friendPct) + (Number(fx.xpPct) || 0);
    if (setId === 'reefs-are-good') xpMult += Number(fx.reefXpPct) || 0;
    if (fx.xpBankPct) xpMult += Math.min(0.25, Number(fx.xpBankPct) * Math.floor((Number(state.lifetime.xp) || 0) / 1000));
    const gemMult = 1 + buffs.gemsPct / 100 + (friendBuffs.gemsPct / 100) * (1 + friendPct) + (Number(fx.gemPct) || 0);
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
    const nowMs = nowMsOf(now);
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
    kpEarn += zapKp;
    /* Speed Krillibucks: only a correct answer with a reported clock remaining
       earns them.  The model clamps leftMs to the prompt's base timer; missing
       leftMs (old callers, timeouts, wrong answers) pays 0. */
    const timerBaseMs = buffs.timerMs + Math.round((Number(fx.timerMs) || 0) + (Number(fx.levelBreathMs) || 0) * Math.floor(levelBefore / 10));
    const leftKnown = options.leftMs !== undefined && options.leftMs !== null && Number.isFinite(Number(options.leftMs));
    const leftMs = leftKnown ? Math.max(0, Math.min(timerBaseMs, Number(options.leftMs))) : 0;
    let speedMult = 1 + (Number(fx.speedPct) || 0);
    if (vouchers.includes('speed-tide')) speedMult += 0.5;
    if (jokers.includes('quick-fin')) speedMult *= 2;
    let speedBucks = 0;
    if (paidRarity !== null && leftKnown) {
      speedBucks = SPEED_MAX * (leftMs / timerBaseMs) * speedMult;
      if (jokers.includes('snap-jaw') && leftMs >= timerBaseMs / 2) speedBucks += SPEED_SNAP_BONUS;
      speedBucks = round2(Math.max(0, speedBucks));
    }
    const eventBucks = event && event.type === 'chest' ? 3 + Math.floor(Number(fx.chestBucks) || 0) : 0;
    const eventKp = event && event.type === 'whale' ? 15 + Math.floor(Number(fx.whaleKp) || 0) : 0;
    const eventTimerCutMs = event && event.type === 'urchin' ? Math.max(0, 3000 - Math.floor(Number(fx.urchinCutMs) || 0)) : 0;
    const next = normalize(Object.assign({}, state, { answered: Object.assign({}, state.answered), date: today }));
    const nextRec = { correct: isCorrect, xp: xp, depth: depth, rarity: paidRarity || prompt.rarity };
    if (crit) nextRec.crit = true;
    if (typed) nextRec.text = typed.slice(0, 200);
    if (event) nextRec.event = { type: event.type };
    next.answered[promptId] = nextRec;
    if (validPromptList(next.order, true)) next.seen = markSeenList(next.seen, [promptId]);
    let totalXp = 0, correct = 0, krillion = 0, best = 0, depthSum = 0, answers = 0;
    for (const id of Object.keys(next.answered)) {
      const rec = next.answered[id];
      answers += 1;
      totalXp += rec.xp;
      if (rec.correct !== true) continue;
      correct += 1;
      if (rec.rarity === 'krillion') krillion += 1;
      if (rec.depth > best) best = rec.depth;
      depthSum += rec.depth;
    }
    /* Cumulative depth (all modes except legacy saves): every paid answer
       adds its metres to the dive total.  Rewards tied to depth are capped at
       the 8000 m ruler ceiling so a 40-prompt dive cannot explode them. */
    if (state.mode && state.mode !== 'legacy') best = depthSum;
    const rewardDepth = Math.min(best, MAX_DEPTH);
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
    const gems = Math.floor((Math.floor(rewardDepth * GEM_PER_METRE) + krillion) * gemMult * gemVoucherMult) + gemCollectorGems + planktonPearlGems + Math.floor(Number(fx.gemBankFlat) || 0) * Math.floor(rewardDepth / 1000);
    const kpAfter = kpBefore + kpEarn + eventKp;
    const levelAfter = levelFor(kpAfter);
    const dayCountAfter = dayPromptsFor(next, levelAfter);
    next.answers = answers; next.correct = correct; next.krillion = krillion;
    next.xp = totalXp; next.depth = best; next.gems = state.gems; next.bucks = state.bucks;
    next.lifetime.kp = kpAfter;
    /* The dive closes the moment its last slot fills.  The ledger is the
       answered map under today's date, so replaying the same save answers the
       same prompts and closes once: the reward cannot be taken twice.  A
       level-up to 10 or 20 adds a prompt, so the day is not over yet. */
    const finished = Object.keys(next.answered).length >= dayCountAfter && Object.keys(state.answered).length < dayCountAfter;
    const diveDone = state.dive;
    const patch = Object.assign({}, next, {
      answered: Object.assign({}, next.answered),
      skins: { owned: state.skins.owned.slice(), equipped: state.skins.equipped },
      lifetime: Object.assign({}, state.lifetime)
    });
    patch.lifetime.kp = kpAfter;
    patch.streak = streakAfter;
    if (setId === 'reefs-are-good' && reefPassed > 0) patch.reefJellies = reefJellies;
    if (pearlyNext) patch.pearly = pearlyNext;
    if (abyssCut > 0) patch.abyssCutDive = state.dive;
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
    if (finished) {
      patch.lifetime.xp = state.lifetime.xp + totalXp + bonus;
      patch.lifetime.earned = state.lifetime.earned + onceGems + gems;
      patch.lifetime.gems = state.gems + onceGems + gems;
      patch.lifetime.dives = state.lifetime.dives + 1;
      patch.lifetime.best = Math.max(state.lifetime.best, best);
      patch.gems = patch.lifetime.gems;
    } else if (onceGems) {
      patch.gems = state.gems + onceGems;
      patch.lifetime.gems = state.gems + onceGems;
      patch.lifetime.earned = state.lifetime.earned + onceGems;
    }
    /* Krilli Bucks are paid once, when the daily dive closes: one for every
       full 200 m of the deepest answer, plus interest on the wallet held
       before this payout (1 per full 10, capped at 5).  A critical answer
       already deepened the best, so its ×1.4 depth counts here too. */
    const baseBucks = bucksForDepth(best);
    const interest = interestFor(state.bucks);
    const walletMid = round2(state.bucks + treaoceanBucks + onceBucks + speedBucks);
    const gillsDiv = Number(fx.gillsDiv) === 4 ? 4 : 5;
    const gills = finished && vouchers.includes('interesting-gills') ? Math.floor(walletMid / gillsDiv) + Math.floor(Number(fx.gillsFlat) || 0) : 0;
    const dividendM = Number(fx.dividendDiv) === 400 ? 400 : 500;
    const bucksDividend = finished && vouchers.includes('depth-dividend') ? Math.floor(rewardDepth / dividendM) : 0;
    const flatBucks = Math.max(0, Number(fx.baseBucks) || 0);
    const payout = finished ? round2(baseBucks + interest + gills + bucksDividend + flatBucks) : 0;
    const bonusDateToday = finished && state.bonusDate !== today;
    const bonusBucks = bonusDateToday ? round2(payout * (1 + (Number(fx.dailyBonusPct) || 0))) : 0;
    const totalPayout = payout + bonusBucks;
    const totalBucks = round2(walletMid + eventBucks + totalPayout);
    if (bonusDateToday) patch.bonusDate = today;
    if (finished || treaoceanBucks || onceBucks || eventBucks || speedBucks) {
      patch.bucks = totalBucks;
      next.bucks = totalBucks;
    }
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
      rarity: paidRarity || prompt.rarity, answerRarity: found,
      weird: weird !== null, weirdScore: weird ? weird.score : 0,
      weirdBand: weird ? weird.band : null, listed: found !== null,
      promptRarity: prompt.rarity, depth: depth, crit: crit, ballast: ballast, bestDepth: best, xp: xp,
      gems: (finished ? gems : 0) + onceGems, gemsToday: gems + onceGems, gemsDepth: gems,
      gemsCollector: gemCollectorGems, gemsPlankton: planktonPearlGems, bonus: finished ? bonus : 0,
      bucks: round2((finished ? totalPayout : 0) + treaoceanBucks + onceBucks + eventBucks + speedBucks), bucksBase: baseBucks, bucksInterest: interest, bucksGills: gills, bucksDividend: bucksDividend, bucksBalance: totalBucks,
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
      kp: kpEarn, kpEvent: eventKp, kpTotal: kpAfter, levelBefore: levelBefore, levelAfter: levelAfter,
      levelUp: levelAfter > levelBefore, unlocked: unlocked,
      boss: boss, bossMult: boss ? 2 : 1, streak: streakAfter, streakBefore: streakBefore, streakMult: streakMult,
      event: event ? { type: event.type, name: DEEP_EVENTS[event.type].name, desc: DEEP_EVENTS[event.type].desc } : null,
      eventBucks: eventBucks, eventKp: eventKp, eventTimerCutMs: eventTimerCutMs, oldmap: oldmapActive,
      achievements: newlyAch, friends: friendsFor(levelBefore), friendBuffs: friendBuffs,
      evolution: evolutionFor(levelAfter),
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
    if (state.date !== today) {
      if (hadOrder) {
        let ensured = ensureOrder(state, now).state;
        if (state.streak !== undefined) ensured = normalize(Object.assign({}, ensured, { streak: 0 }));
        return { ok: true, fresh: true, dive: 1, cursor: 0, patch: ensured, state: ensured };
      }
      const patch = Object.assign({}, state, { date: today, dive: 1, cursor: 0, answered: {}, xp: 0, correct: 0, krillion: 0, depth: 0, answers: 0, vouchers: [], jokers: [], shopSeen: [] });
      delete patch.abyssCutDive; delete patch.lavaSinks; delete patch.shopRerolls; delete patch.jokerLevels;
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
        if (seen.length >= PROMPTS.length) seen = [];
        const built = buildOrder(seen, randomSeed());
        order = built.order; seen = built.seen; cursor = 0;
      }
      const shelf = orderShelf(order, cursor, count);
      seen = markSeenList(seen, shelf.map((p) => p.id));
      const patch = Object.assign({}, state, { dive: dive, cursor: cursor, answered: {}, xp: 0, correct: 0, krillion: 0, depth: 0, answers: 0, vouchers: [], jokers: [], shopSeen: [], seen: seen, order: order, bucks: round2(state.bucks - diveCost) });
      delete patch.abyssCutDive; delete patch.lavaSinks; delete patch.shopRerolls; delete patch.jokerLevels; delete patch.jokerLevels;
      if (state.streak !== undefined) patch.streak = 0;
      return { ok: true, fresh: false, dive: dive, cursor: cursor, diveCost: diveCost, patch: normalize(patch), state: normalize(patch) };
    }
    const cursor = (state.cursor + count) % PROMPTS.length;
    const patch = Object.assign({}, state, { dive: dive, cursor: cursor, answered: {}, xp: 0, correct: 0, krillion: 0, depth: 0, answers: 0, vouchers: [], jokers: [], shopSeen: [], bucks: round2(state.bucks - diveCost) });
    delete patch.abyssCutDive; delete patch.lavaSinks; delete patch.shopRerolls; delete patch.jokerLevels;
    if (state.streak !== undefined) patch.streak = 0;
    return { ok: true, fresh: false, dive: dive, cursor: cursor, diveCost: diveCost, patch: patch, state: normalize(patch) };
  };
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
  const buyCosmetic = (rawState, kind, id) => kind === 'accessory' ? buyAccessory(rawState, id) : kind === 'trail' ? buyTrail(rawState, id) : { ok: false, reason: 'no such cosmetic' };
  const equipCosmetic = (rawState, kind, id) => kind === 'accessory' ? equipAccessory(rawState, id) : kind === 'trail' ? equipTrail(rawState, id) : { ok: false, reason: 'no such cosmetic' };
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

  return Object.freeze({
    version: VERSION, DAY_PROMPTS: DAY_PROMPTS, TIMER_MS: TIMER_MS,
    RARITIES: RARITIES, RARITY_KEYS: RARITY_KEYS, PROMPTS: PROMPTS, POOLS: POOLS, SKINS: SKINS, SPRITE: SPRITE,
    ACCESSORIES: ACCESSORIES, TRAILS: TRAILS, ACCESSORY_BY_ID: ACCESSORY_BY_ID, TRAIL_BY_ID: TRAIL_BY_ID,
    SETS: SETS, SET_BY_ID: SET_BY_ID, activeSetFor: activeSetFor, reefBonusPctFor: reefBonusPctFor, pearlyMultAt: pearlyMultAt, icyFreezeFor: icyFreezeFor, critClockActive: critClockActive,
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
    CRIT_CHANCE: CRIT_CHANCE, critFor: critFor, BUCKS_PER_METRE: BUCKS_PER_METRE, MAX_INTEREST: MAX_INTEREST,
    bucksForDepth: bucksForDepth, interestFor: interestFor,
    DEPTH_BONUS_PER_METRE: DEPTH_BONUS_PER_METRE, GEM_PER_METRE: GEM_PER_METRE,
    MAX_LEVEL: MAX_LEVEL, KP_THRESHOLDS: KP_THRESHOLDS, KP_BY_RARITY: KP_BY_RARITY, LEVELS: LEVELS,
    levelFor: levelFor, kpFloorFor: kpFloorFor, buffsFor: buffsFor, dayShelf: dayShelf,
    accrueInterest: accrueInterest, activity: activity,
    KP_INTEREST_UNLOCK_LEVEL: KP_INTEREST_UNLOCK_LEVEL, KP_INTEREST_RATE: KP_INTEREST_RATE, AFK_SLEEP_MS: AFK_SLEEP_MS,
    DEEP_EVENTS: DEEP_EVENTS, DEEP_EVENT_TYPES: DEEP_EVENT_TYPES, deepEventSchedule: deepEventSchedule, deepEventFor: deepEventFor,
    BOSSES: BOSSES, bossFor: bossFor,
    EVOLUTIONS: EVOLUTIONS, evolutionFor: evolutionFor, FRIENDS: FRIENDS, friendsFor: friendsFor, friendProgressFor: friendProgressFor, friendBuffsFor: friendBuffsFor,
    ACHIEVEMENTS: ACHIEVEMENTS, achievementsFor: achievementsFor, achievementProgress: achievementProgress, newAchievements: newAchievements, streakMultFor: streakMultFor,
    diveKey: diveKey, keyForms: keyForms, wordKey: wordKey, dayKey: dayKey,
    promptsForDay: promptsForDay, unlimitedOrder: unlimitedOrder, classicOrder: classicOrder, classicShelf: classicShelf, ensureOrder: ensureOrder, orderShelf: orderShelf, payFor: payFor,
    WEIRD_BANDS: WEIRD_BANDS, weirdness: weirdness,
    poolSize: poolSize, answerRarity: answerRarity, reveal: reveal, PROMPT_BY_ID: PROMPT_BY_ID, VERSION: VERSION, promptById: (id) => PROMPT_BY_ID[id] || null,
    skinById: (id) => SKIN_BY_ID[id] || null, accessoryById: (id) => ACCESSORY_BY_ID[id] || null, trailById: (id) => TRAIL_BY_ID[id] || null, paletteFor: paletteFor,
    normalize: normalize, validate: validate, migrate: migrate, status: status, answer: answer, fail: fail, nextDive: nextDive, buy: buy, equip: equip,
    buyAccessory: buyAccessory, equipAccessory: equipAccessory, buyTrail: buyTrail, equipTrail: equipTrail, buyCosmetic: buyCosmetic, equipCosmetic: equipCosmetic,
    exchange: exchange,
    empty: EMPTY, label: label, LOCALES: LOCALES
  });
});
