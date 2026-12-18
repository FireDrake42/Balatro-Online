/* In the Ocean: Krill Dive, a full-screen pixel-art sea dive.
   The rules (prompts, weirdness, depth, KP, gems) live in krillion-ocean.js;
   this file draws the sea, the HUD, the ruler and the prompt card, and every
   save write goes through BOApp.krillionDive.  The main game's persistent HUD
   is deliberately raised above this overlay (HUD_ABOVE_DIVE) so it stays
   visible and undimmed while the dive fills the screen underneath. */
(function (root) {
  'use strict';
  const build = function () {
    const KO = root.BOKrillionOcean;
    if (!KO) return null;

    /* One-line flip: true = main game HUD above the dive (Dani's choice),
       false = dive covers the whole app and the game HUD sits behind it. */
    const HUD_ABOVE_DIVE = true;
    const DIVE_Z = 2147483100;
    const HUD_Z = 2147483200;
    const MAX_DEPTH = (KO.RARITIES && KO.RARITIES.krillion && KO.RARITIES.krillion.m) || 8000;
    const SINK_MS = 700;
    const MUSIC_MIN = 0.12;
    const CLOCK_SEGMENTS = 12;
    const WORLD_VH = 260;
    const CAMERA_VH = 200;
    const DEPTH_TOP_VH = 35;
    const RULER_PAD = 8;
    const RULER_LABEL_POOL = 14;
    const RULER_TICK_POOL = 26;
    const RULER_SCROLL_AT = 0.68;

    const T = {
      'en-US': {
        title: 'In the Ocean', sub: 'A new shelf of prompts every day. The rarer your answer, the deeper you go.',
        close: 'Close', dive: 'Start the dive', resume: 'Keep diving', again: 'Back to the shelf',
        right: 'Right!', wrong: 'Not in these waters.', missed: 'Too slow.',
        answer: 'Your answer', noAnswer: 'not answered', submit: 'Answer',
        xp: 'XP', gems: 'Ocean Gems', best: 'Best depth', today: 'Today',
        depthBonus: 'Depth bonus', total: 'Dive complete', saved: 'Saved to your profile',
        closed: 'All of today\u2019s prompts dived. Come back tomorrow for a new sea.',
        unlimited: 'Free practice · no timer, no XP, no gems',
        unlimitedStart: 'Dive without limits', finished: 'Practice over', shop: 'Krill skins',
        shopTitle: 'Krill skins · pay with Ocean Gems', equipped: 'Wearing it',
        buy: 'Buy', wear: 'Wear', cant: 'not enough gems',
        errOwned: 'You already own that krill', errGems: 'Not enough Ocean Gems', errNotOwned: 'You have not bought that krill yet', errSkin: 'No such skin',
        dived: 'dived', of: 'of', locked: 'missed', noHost: 'The dive is resting. Reload the page and try again.',
        writeFail: 'The sea would not take that answer. Try again.',
        newDay: 'A new day has risen. Today\u2019s sea is on the shelf.',
        timer: 'Time left', krillion: '1 in a Krillion answers',
        rarity: { common: 'Plankton', uncommon: 'Tide', schoolar: 'Scholar', rare: 'Rare', legendary: 'Deep Cut', krillion: '1 in a Krillion' },
        levelTag: 'Krillion Lv {n}', levelLabel: 'Level', levelShort: 'Lv', kp: 'KP',
        progress: '{a} / {b} KP to Lv {n}', maxLevel: 'Max level', kpTotal: '{n} KP',
        buffs: 'Active buffs',
        buffRate: '+{p}% XP · +{p}% Gems', buffClock: '{n} s clock', buffDepth: 'Depth bonus ×2',
        buffPrompts: '{n} prompts a day', buffPrime: 'Krillion Prime skin free',
        reqTitle: 'Krillion levels · cost and buffs', reqCost: '{n} KP',
        reqBase: '25 s clock · 7 prompts a day', reqHere: 'you are here',
        rateBuff: '+5% XP · +5% Gems', timer27: '27 s clock', depth2: 'Depth bonus ×2',
        prompts8: '8 prompts a day', timer30: '30 s clock', prompts9: '9 prompts a day',
        prime: 'Krillion Prime skin free',
        levelUp: 'Krillion rises to Lv {n}!', unlocked: 'Unlocked: {what}', skinPrime: 'Krillion Prime',
        score: 'SCORE', promptOf: 'PROMPT {a} OF {b}', practiceChip: 'PRACTICE', quit: 'QUIT',
        soundOn: 'Sound on', soundOff: 'Sound off', gear: 'Settings and krill',
        clockStart: 'CLOCK START', clockHint: 'Start the clock when you are ready.',
        pass: 'PASS', diveSubmit: 'DIVE', inputPlaceholder: 'Type one answer…',
        hint: '▼ rarer answers sink deeper ▼',
        weirder: 'the weirder your answer, the deeper you go',
        duplicate: 'Duplicate - not accepted', prevAnswer: 'YOUR PREVIOUS ANSWER',
        summaryTitle: 'Dive complete', summaryPractice: 'Practice complete',
        playAgain: 'PLAY AGAIN', share: 'SHARE', report: 'REPORT',
        shareCopied: 'Summary copied', reportCopied: 'Report copied', shareFailed: 'Could not copy',
        reportTitle: 'Krill Dive report',
        reward: 'Rewards', promptsToday: 'Today\u2019s prompts', ruler: 'Depth ruler',
        endPractice: 'End practice', prompt: 'Prompt',
        diffVeryEasy: 'VERY EASY', diffEasy: 'EASY', diffMedium: 'MEDIUM', diffHard: 'HARD', diffVeryHard: 'VERY HARD', diffKrillion: '1 IN A KRILLION'
      },
      es: {
        title: 'En el Océano', sub: 'Un estante nuevo de preguntas cada día. Cuanto más rara sea tu respuesta, más hondo llegas.',
        close: 'Cerrar', dive: 'Empezar la inmersión', resume: 'Seguir buceando', again: 'Volver al estante',
        right: '¡Correcto!', wrong: 'No está en estas aguas.', missed: 'Demasiado lento.',
        answer: 'Tu respuesta', noAnswer: 'sin responder', submit: 'Responder',
        xp: 'XP', gems: 'Gemas del Océano', best: 'Récord de profundidad', today: 'Hoy',
        depthBonus: 'Bonus por profundidad', total: 'Inmersión completada', saved: 'Guardado en tu perfil',
        closed: 'Has buceado todas las preguntas de hoy. Vuelve mañana a un mar nuevo.',
        unlimited: 'Práctica libre · sin reloj, sin XP, sin gemas',
        unlimitedStart: 'Bucear sin límites', finished: 'Práctica terminada', shop: 'Pieles de krill',
        shopTitle: 'Pieles de krill · paga con Gemas del Océano', equipped: 'Puesto',
        buy: 'Comprar', wear: 'Ponerse', cant: 'no tienes suficientes gemas',
        errOwned: 'Ya tienes ese krill', errGems: 'No tienes suficientes Gemas del Océano', errNotOwned: 'Todavía no has comprado ese krill', errSkin: 'Esa piel no existe',
        dived: 'inmersiones', of: 'de', locked: 'fallada', noHost: 'La inmersión está descansando. Recarga la página e inténtalo otra vez.',
        writeFail: 'El mar no aceptó esa respuesta. Inténtalo otra vez.',
        newDay: 'Ha amanecido un día nuevo. El mar de hoy está en el estante.',
        timer: 'Tiempo restante', krillion: 'Respuestas 1 entre un Krillón',
        rarity: { common: 'Plankton', uncommon: 'Tide', schoolar: 'Scholar', rare: 'Rare', legendary: 'Deep Cut', krillion: '1 in a Krillion' },
        levelTag: 'Krillion Nv {n}', levelLabel: 'Nivel', levelShort: 'Nv', kp: 'KP',
        progress: '{a} / {b} KP para Nv {n}', maxLevel: 'Nivel máximo', kpTotal: '{n} KP',
        buffs: 'Ventajas activas',
        buffRate: '+{p}% XP · +{p}% Gemas', buffClock: '{n} s de reloj', buffDepth: 'Bonus de profundidad ×2',
        buffPrompts: '{n} preguntas al día', buffPrime: 'Piel Krillion Prime gratis',
        reqTitle: 'Niveles del Krillion · coste y ventajas', reqCost: '{n} KP',
        reqBase: 'Reloj de 25 s · 7 preguntas al día', reqHere: 'estás aquí',
        rateBuff: '+5% XP · +5% Gemas', timer27: 'Reloj de 27 s', depth2: 'Bonus de profundidad ×2',
        prompts8: '8 preguntas al día', timer30: 'Reloj de 30 s', prompts9: '9 preguntas al día',
        prime: 'Piel Krillion Prime gratis',
        levelUp: '¡Krillion sube a Nv {n}!', unlocked: 'Desbloqueado: {what}', skinPrime: 'Krillion Prime',
        score: 'PUNTOS', promptOf: 'PREGUNTA {a} DE {b}', practiceChip: 'PRÁCTICA', quit: 'SALIR',
        soundOn: 'Sonido activado', soundOff: 'Sonido desactivado', gear: 'Ajustes y krill',
        clockStart: 'INICIAR RELOJ', clockHint: 'Inicia el reloj cuando quieras.',
        pass: 'PASAR', diveSubmit: 'BUCEAR', inputPlaceholder: 'Escribe una respuesta…',
        hint: '▼ las respuestas más raras bajan más hondo ▼',
        weirder: 'cuanto más rara sea tu respuesta, más hondo llegas',
        duplicate: 'Duplicada: no aceptada', prevAnswer: 'TU RESPUESTA ANTERIOR',
        summaryTitle: 'Inmersión completada', summaryPractice: 'Práctica terminada',
        playAgain: 'JUGAR OTRA VEZ', share: 'COMPARTIR', report: 'INFORME',
        shareCopied: 'Resumen copiado', reportCopied: 'Informe copiado', shareFailed: 'No se pudo copiar',
        reportTitle: 'Informe de inmersión Krill',
        reward: 'Recompensas', promptsToday: 'Preguntas de hoy', ruler: 'Regla de profundidad',
        endPractice: 'Terminar práctica', prompt: 'Pregunta',
        diffVeryEasy: 'MUY FÁCIL', diffEasy: 'FÁCIL', diffMedium: 'MEDIA', diffHard: 'DIFÍCIL', diffVeryHard: 'MUY DIFÍCIL', diffKrillion: '1 ENTRE UN KRILLÓN'
      },
      fr: {
        title: 'Dans l’Océan', sub: 'Une nouvelle étagère de questions chaque jour. Plus ta réponse est rare, plus tu descends.',
        close: 'Fermer', dive: 'Commencer la plongée', resume: 'Continuer à plonger', again: 'Retour à l’étagère',
        right: 'Bravo !', wrong: 'Pas dans ces eaux.', missed: 'Trop lent.',
        answer: 'Ta réponse', noAnswer: 'sans réponse', submit: 'Répondre',
        xp: 'XP', gems: 'Gemmes de l’Océan', best: 'Meilleure profondeur', today: 'Aujourd’hui',
        depthBonus: 'Bonus de profondeur', total: 'Plongée terminée', saved: 'Sauvegardé dans ton profil',
        closed: 'Toutes les questions du jour sont plongées. Reviens demain pour une mer nouvelle.',
        unlimited: 'Entraînement libre · sans chrono, sans XP, sans gemmes',
        unlimitedStart: 'Plonger sans limites', finished: 'Entraînement fini', shop: 'Peaux de krill',
        shopTitle: 'Peaux de krill · paie en Gemmes de l’Océan', equipped: 'Porté',
        buy: 'Acheter', wear: 'Porter', cant: 'pas assez de gemmes',
        errOwned: 'Tu possèdes déjà ce krill', errGems: 'Pas assez de Gemmes de l’Océan', errNotOwned: 'Tu n’as pas encore acheté ce krill', errSkin: 'Cette peau n’existe pas',
        dived: 'plongées', of: 'sur', locked: 'ratée', noHost: 'La plongée se repose. Recharge la page et réessaie.',
        writeFail: 'La mer n’a pas pris cette réponse. Réessaie.',
        newDay: 'Un nouveau jour s’est levé. La mer du jour est sur l’étagère.',
        timer: 'Temps restant', krillion: 'Réponses 1 sur un Krillion',
        rarity: { common: 'Plankton', uncommon: 'Tide', schoolar: 'Scholar', rare: 'Rare', legendary: 'Deep Cut', krillion: '1 in a Krillion' },
        levelTag: 'Krillion Niv. {n}', levelLabel: 'Niveau', levelShort: 'Niv.', kp: 'KP',
        progress: '{a} / {b} KP jusqu’au Niv. {n}', maxLevel: 'Niveau max', kpTotal: '{n} KP',
        buffs: 'Bonus actifs',
        buffRate: '+{p}% XP · +{p}% Gemmes', buffClock: '{n} s de chrono', buffDepth: 'Bonus de profondeur ×2',
        buffPrompts: '{n} questions par jour', buffPrime: 'Peau Krillion Prime offerte',
        reqTitle: 'Niveaux du Krillion · coût et bonus', reqCost: '{n} KP',
        reqBase: 'Chrono de 25 s · 7 questions par jour', reqHere: 'tu es ici',
        rateBuff: '+5% XP · +5% Gemmes', timer27: 'Chrono de 27 s', depth2: 'Bonus de profondeur ×2',
        prompts8: '8 questions par jour', timer30: 'Chrono de 30 s', prompts9: '9 questions par jour',
        prime: 'Peau Krillion Prime offerte',
        levelUp: 'Krillion passe au Niv. {n} !', unlocked: 'Débloqué : {what}', skinPrime: 'Krillion Prime',
        score: 'SCORE', promptOf: 'QUESTION {a} SUR {b}', practiceChip: 'ENTRAÎNEMENT', quit: 'QUITTER',
        soundOn: 'Son activé', soundOff: 'Son désactivé', gear: 'Réglages et krill',
        clockStart: 'DÉMARRER LE CHRONO', clockHint: 'Lance le chrono quand tu veux.',
        pass: 'PASSER', diveSubmit: 'PLONGER', inputPlaceholder: 'Écris une réponse…',
        hint: '▼ plus la réponse est rare, plus tu descends ▼',
        weirder: 'plus ta réponse est étrange, plus tu descends profond',
        duplicate: 'Doublon : refusé', prevAnswer: 'TA RÉPONSE PRÉCÉDENTE',
        summaryTitle: 'Plongée terminée', summaryPractice: 'Entraînement terminé',
        playAgain: 'REJOUER', share: 'PARTAGER', report: 'RAPPORT',
        shareCopied: 'Résumé copié', reportCopied: 'Rapport copié', shareFailed: 'Copie impossible',
        reportTitle: 'Rapport de plongée Krill',
        reward: 'Récompenses', promptsToday: 'Questions du jour', ruler: 'Règle de profondeur',
        endPractice: 'Terminer l’entraînement', prompt: 'Question',
        diffVeryEasy: 'TRÈS FACILE', diffEasy: 'FACILE', diffMedium: 'MOYEN', diffHard: 'DIFFICILE', diffVeryHard: 'TRÈS DIFFICILE', diffKrillion: '1 SUR UN KRILLION'
      }
    };
    const lang = () => {
      const app = root.BOApp;
      const raw = (app && app.language && app.language.current && app.language.current()) || 'en-US';
      return T[raw] ? raw : 'en-US';
    };
    const t = (k) => {
      const pack = T[lang()] || T['en-US'];
      return pack[k] !== undefined ? pack[k] : T['en-US'][k];
    };
    const tf = (k, vars) => String(t(k)).replace(/\{(\w+)\}/g, (m, n) => (vars && vars[n] !== undefined ? String(vars[n]) : m));
    const rarityName = (key) => {
      const pack = T[lang()] || T['en-US'];
      const loc = pack.rarity && pack.rarity[key];
      if (loc) return loc;
      if (KO.RARITIES[key] && KO.RARITIES[key].name) return KO.RARITIES[key].name;
      return String(key);
    };
    const short = () => (lang() === 'es' ? 'es' : lang() === 'fr' ? 'fr' : 'en');
    const num = (v) => {
      const tag = lang() === 'es' ? 'es-ES' : lang() === 'fr' ? 'fr-FR' : 'en-GB';
      const value = Math.round(Number(v) || 0);
      try { return new Intl.NumberFormat(tag).format(value); } catch (_) { return String(value); }
    };
    const host = () => {
      const h = root.BOApp && root.BOApp.krillionDive;
      return h && typeof h.status === 'function' && typeof h.answer === 'function' ? h : null;
    };
    const audio = () => root.BOAudio || null;
    const audioStatus = () => {
      const a = audio();
      if (!a || typeof a.status !== 'function') return null;
      try { return a.status(); } catch (_) { return null; }
    };
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const depthRatio = (d) => clamp((Number(d) || 0) / MAX_DEPTH, 0, 1);
    const depthTop = (d) => (DEPTH_TOP_VH + depthRatio(d) * CAMERA_VH) + 'vh';

    let overlay = null, panel = null, centerEl = null, rulerEl = null, rulerRefs = null, drawerEl = null, toastEl = null, topbarRefs = null, ocean = null;
    let timer = null, ticker = null, sinkTimer = null, toastTimer = null, layoutRaf = null, resizeObserver = null, prevScroll = 0;
    let mode = 'entry', free = false, current = null, queue = [], qpos = 0, promptNo = 1;
    let closing = null, oops = null, levelNote = null, duplicateMsg = null, duplicateSeen = 0;
    let clockStarted = false, clockPrompt = null, clockEnd = 0, clockTotal = KO.TIMER_MS, clockRefs = { clock: null, num: null, segs: [] };
    let accepted = new Set(), runAnswers = [], runDepth = 0, freeDepth = 0, freeCount = 0;
    let sink = null, drawerOpen = false;
    let audioBefore = null, audioChanged = false, diveSoundOn = true, lastMusicScale = null, musicFactor = 1;
    let hudBottomPx = 0, topbarBottomPx = 0;
    let lastShare = '', lastReport = '';
    let currentDepth = 0;

    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text !== undefined) n.textContent = text;
      return n;
    };
    const button = (label, ko, cls, fn) => {
      const b = el('button', 'ko-btn' + (cls ? ' ' + cls : ''), label);
      b.type = 'button';
      if (ko) b.dataset.ko = ko;
      if (fn) b.addEventListener('click', fn);
      return b;
    };
    const stopClock = () => {
      if (timer !== null) { clearTimeout(timer); timer = null; }
      if (ticker !== null) { clearInterval(ticker); ticker = null; }
      clockPrompt = null; clockEnd = 0; clockRefs = { clock: null, num: null, segs: [] };
    };
    const stopSink = () => {
      if (sinkTimer !== null) { clearTimeout(sinkTimer); sinkTimer = null; }
    };
    const showToast = (text) => {
      if (!toastEl || !text) return;
      toastEl.textContent = String(text);
      toastEl.classList.add('ko-show');
      if (toastTimer !== null) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toastTimer = null;
        if (toastEl) toastEl.classList.remove('ko-show');
      }, 1800);
    };
    const motionOK = () => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
      try { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (_) {}
      if (document.body && (document.body.classList.contains('reduced-motion') || document.body.classList.contains('motion-off'))) return false;
      return true;
    };

    function statusNow() {
      const h = host();
      if (!h) return null;
      try { return h.status(); } catch (_) { return null; }
    }
    function ledger() {
      const h = host();
      if (!h || typeof h.ledger !== 'function') return {};
      try { return h.ledger().answered || {}; } catch (_) { return {}; }
    }

    /* --- the krill: one small canvas, painted from the sprite and a palette - */
    function paintKrill(box, cell, skinId) {
      const st = statusNow();
      const id = skinId || (st ? st.skins.equipped : 'krill');
      const palette = KO.paletteFor(id);
      const skin = KO.skinById(id);
      const step = cell || 5;
      const rows = palette.crown ? KO.SPRITE.height + KO.SPRITE.crown.length : KO.SPRITE.height;
      const canvas = document.createElement('canvas');
      canvas.width = KO.SPRITE.width * step;
      canvas.height = rows * step;
      canvas.className = 'ko-avatar';
      canvas.dataset.skin = id;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', skin ? (skin.name[short()] || skin.name.en) : 'krill');
      const ctx = canvas.getContext && canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        const top = palette.crown ? KO.SPRITE.crown.length : 0;
        for (let y = 0; y < KO.SPRITE.rows.length; y += 1) {
          const line = KO.SPRITE.rows[y];
          for (let x = 0; x < line.length; x += 1) {
            const ch = line[x];
            if (ch === '.') continue;
            ctx.fillStyle = palette.colors[ch] || palette.colors['1'];
            ctx.fillRect(x * step, (y + top) * step, step, step);
          }
        }
        if (palette.crown) {
          const at2 = KO.SPRITE.crownAt;
          for (let y = 0; y < palette.crown.length; y += 1) {
            const line = palette.crown[y];
            for (let x = 0; x < line.length; x += 1) {
              if (line[x] !== '8') continue;
              ctx.fillStyle = palette.colors['8'];
              ctx.fillRect((at2[0] + x) * step, (at2[1] + y) * step, step, step);
            }
          }
        }
      }
      box.appendChild(canvas);
      return canvas;
    }

    /* --- pixel-art sprites (one canvas pixel per art pixel, scaled by CSS
       with image-rendering:pixelated).  No per-frame canvas painting. ------- */
    const PAL = {
      island: { '#': '#0b2230', W: '#f4efe2', R: '#c8323c', r: '#8f2732', Y: '#ffe07a', G: '#4fa85a', g: '#2f7c44', b: '#1c3a4a', d: '#102530' },
      boat: { r: '#ff3b4e', R: '#a51f32', m: '#4a2c1a', W: '#f4ead2', w: '#d8c7a2', b: '#7a4b2a', d: '#3a2114' },
      buoy: { r: '#ff3b4e', R: '#a51f32', w: '#f4efe2', m: '#3a2114', d: '#1c2a33' },
      fish: { b: '#5fc8e0', l: '#a8ecf7', d: '#0c2a3a', t: '#3aa4c2' },
      jelly: { j: '#e39bff', l: '#f6d2ff', t: '#b578d8' },
      angler: { b: '#356f82', l: '#6aa9b8', d: '#0a1c26', y: '#ffe07a', Y: '#fff6b8', m: '#2a4a55', t: '#234c5a' },
      squid: { s: '#79b8ac', l: '#a8ddd0', d: '#0c2420' },
      whale: { b: '#2d5c70', l: '#4d8498', d: '#0a1a24' },
      eye: { '#': '#b9ffd0', o: '#39d68a' }
    };
    const SPR = {
      island: [
        '................................................',
        '......................###.......................',
        '.....................#####......................',
        '.....................#####......................',
        '.....................#YYY#......................',
        '.....................#YYY#......................',
        '.....................##R##......................',
        '.....................#WWW#......................',
        '.....................#WWW#......................',
        '.....................#RRR#......................',
        '.....................#WWW#......................',
        '.....................#WWW#......................',
        '.....................#RRR#......................',
        '.....................#WWW#......................',
        '.....................#WWW#......................',
        '.....................##R##......................',
        '...........GGGGGGGGGGGGGGGGGGGGGG...............',
        '.........GGGGGGGGGGGGGGGGGGGGGGGGGG.............',
        '.......rrGGGGGGGGGGGGGGGGGGGGGGGGGGrr...........',
        '.....rrrrrrrGGGGGGGGGGGGGGGGGGGGrrrrrrrr........',
        '...rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr.....',
        '..rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr...',
        '..bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb...',
        '................................................'
      ],
      boat: [
        '..................rr................',
        '..................RR................',
        '..................mm................',
        '..................mm................',
        '..................mm................',
        '..............WWWWmmWWWW............',
        '.............WWWWWmmWWWWW...........',
        '............WWWWWWmmWWWWWW..........',
        '...........WWWWWWWmmWWWWWWW.........',
        '...........WWWWWWWmmWWWWWWW.........',
        '...........WWWWWWWmmWWWWWWW.........',
        '...........WWWWWWWmmWWWWWWW.........',
        '...........WWWWWWWmmWWWWWWW.........',
        '...........WWWWWWWmmWWWWWWW.........',
        '...........WWWWWWWmmWWWWWWW.........',
        '........bbbbbbbbbbbbbbbbbbbb........',
        '.......bbbbbbbbbbbbbbbbbbbbbb.......',
        '.......dddddddddddddddddddddd.......',
        '........dddddddddddddddddddd........',
        '....................................'
      ],
      buoy: [
        '....rr......',
        '...rRRr.....',
        '...rRRr.....',
        '....mm......',
        '...wwww.....',
        '..wwwwww....',
        '..rrrrrr....',
        '..rRRRRr....',
        '..wwwwww....',
        '..rrrrrr....',
        '.rrrrrrrr...',
        '.rRRRRRRr...',
        '.dddddddd...',
        '..dddddd....',
        '............'
      ],
      fish: [
        '....bbbbb.........',
        '..bbbllbbbb.......',
        '.bbbbdbbbbbbb..t..',
        'bbbbbbbbbbbbbbtt..',
        'bbbbbbbbbbbbbbttt.',
        'bbbbbbbbbbbbbbtt..',
        '.bbbbbbbbbbbb..t..',
        '..bbbbbbbbbb......',
        '....bbbbb.........'
      ],
      jelly: [
        '....jjjj......',
        '..jjjjjjjj....',
        '.jjjlljjjjj...',
        '.jjljjjjjjj...',
        '.jjjjjjjjjj...',
        '..jjjjjjjj....',
        '...j.j.j......',
        '...t.t.t......',
        '...t.t..t.....',
        '...t..t.t.....',
        '....t.t.t.....',
        '....t..t......',
        '.....t.t......',
        '.....t........',
        '..............'
      ],
      angler: [
        '...........yy...........',
        '..........yYYy..........',
        '...........y............',
        '..........m.............',
        '....bbbbbbmbbbb.........',
        '..bbbbbbbbbbbbbbb..t....',
        '.bbbbllbbbbbbbbbbbbt....',
        '.bbbbdbbbbbbbbbbbbbt....',
        '.bbbbbbbbbbbbbbbbb.t....',
        '.bbbbbbbbbbbbbbb...t....',
        '..bbbbbbbbbbbbb.........',
        '...bbbbbbbbbbb..........',
        '....bbbbbbbbb...........',
        '........................'
      ],
      squid: [
        '.....ssss.......',
        '....ssssss......',
        '...ssssssss.....',
        '...ssdssdss.....',
        '...ssssssss.....',
        '...ssssssss.....',
        '....ssssss......',
        '.....ssss.......',
        '....ssssss......',
        '...ssssssss.....',
        '...ss.ss.ss.....',
        '...s..s..s......',
        '..s...s...s.....',
        '..s...s...s.....',
        '.s....s....s....',
        '.s....s....s....',
        '......s.....s...',
        '......s.....s...',
        '.......s....s...',
        '............s...',
        '................'
      ],
      whale: [
        '..b....bbbbbbbbbbbbbbbbbbbbbb.........',
        '.bbb.bbbbbbbbbbbbbbbbbbbbbbbbbbb........',
        '..bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb......',
        '...bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.....',
        '....bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb...',
        '.....bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.',
        'bbbbbbdbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        '.bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.',
        '..bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb..',
        '...bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb...',
        '....bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb....',
        '.....bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.....',
        '.......bbbbbbbbbbbbbbbbbbbbbbbbbb.......',
        '........................................'
      ],
      eye: [
        '.##.##.',
        '#######',
        '#######',
        '.##.##.'
      ]
    };

    function pxCanvas(rows, palette, cls) {
      const w = rows.reduce((m, r) => Math.max(m, r.length), 0);
      const h = rows.length;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      if (cls) c.className = cls;
      c.setAttribute('aria-hidden', 'true');
      const ctx = c.getContext && c.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        for (let y = 0; y < rows.length; y += 1) {
          const line = rows[y];
          for (let x = 0; x < line.length; x += 1) {
            const ch = line[x];
            if (ch === '.') continue;
            const col = palette[ch];
            if (!col) continue;
            ctx.fillStyle = col;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      return c;
    }

    function rockCanvas(seed) {
      const w = 28, h = 320;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.className = 'ko-rock';
      c.setAttribute('aria-hidden', 'true');
      const ctx = c.getContext && c.getContext('2d');
      if (!ctx) return c;
      ctx.imageSmoothingEnabled = false;
      let s = seed >>> 0;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      const cols = ['#0c202c', '#102a38', '#163646', '#1c4355', '#245365', '#2e6274', '#0a1a24'];
      for (let y = 0; y < h; y += 1) {
        if (y < 16) continue;
        const t = (y - 16) / (h - 16);
        let edge = 10 + Math.round(4 * Math.sin(y / 15) + 3 * Math.sin(y / 6 + 1) + rnd() * 2);
        if (y > h - 46) edge = Math.max(2, edge - Math.round((y - (h - 46)) / 5));
        for (let x = 0; x < edge; x += 1) {
          let col = cols[Math.floor(rnd() * 5) % 5];
          if (t < 0.07 && rnd() < 0.35) col = '#2f6a5a';
          if (x === edge - 1) col = '#07141c';
          else if (x === edge - 2 && rnd() < 0.5) col = '#3b7288';
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      return c;
    }

    function tileData(kind) {
      const c = document.createElement('canvas');
      c.width = 16; c.height = 16;
      const ctx = c.getContext && c.getContext('2d');
      if (!ctx) return '';
      ctx.imageSmoothingEnabled = false;
      let s = kind === 'snow' ? 12345 : kind === 'bubble' ? 67890 : kind === 'glow' ? 24680 : 13579;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      if (kind === 'dither') {
        for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 4) {
          const on = ((x / 4 + y / 4) % 2) === 0;
          ctx.fillStyle = on ? 'rgba(0,8,14,.10)' : 'rgba(220,250,255,.045)';
          ctx.fillRect(x, y, 4, 4);
        }
      } else if (kind === 'snow') {
        for (let i = 0; i < 26; i += 1) {
          const px = Math.floor(rnd() * 16), py = Math.floor(rnd() * 16);
          ctx.fillStyle = i % 3 ? 'rgba(214,246,255,.72)' : 'rgba(255,255,255,.92)';
          ctx.fillRect(px, py, 1 + (i % 2), 1 + ((i >> 1) % 2));
        }
      } else if (kind === 'bubble') {
        for (let i = 0; i < 10; i += 1) {
          const px = Math.floor(rnd() * 15), py = Math.floor(rnd() * 15);
          const r = 1 + (i % 2);
          ctx.fillStyle = 'rgba(190,236,255,.42)';
          ctx.fillRect(px, py, r + 1, r + 1);
          ctx.fillStyle = 'rgba(255,255,255,.85)';
          ctx.fillRect(px, py, 1, 1);
        }
      } else {
        for (let i = 0; i < 34; i += 1) {
          const px = Math.floor(rnd() * 16), py = Math.floor(rnd() * 16);
          ctx.fillStyle = i % 4 === 0 ? 'rgba(255,224,122,.32)' : 'rgba(143,240,216,.22)';
          ctx.fillRect(px, py, 1 + (i % 2), 1);
        }
      }
      try { return c.toDataURL('image/png'); } catch (_) { return ''; }
    }

    const SEA = [
      { at: 0, bands: [[126, 214, 232], [96, 196, 222], [72, 178, 210], [54, 158, 196], [40, 138, 178], [30, 116, 158], [22, 94, 136], [16, 74, 114]] },
      { at: 0.25, bands: [[72, 170, 204], [56, 154, 192], [44, 138, 178], [34, 120, 162], [26, 102, 144], [20, 84, 124], [15, 66, 104], [11, 50, 84]] },
      { at: 0.5, bands: [[36, 116, 158], [30, 102, 144], [25, 88, 128], [20, 74, 112], [16, 60, 96], [12, 48, 80], [9, 36, 64], [6, 26, 48]] },
      { at: 0.75, bands: [[18, 68, 102], [15, 58, 90], [12, 48, 78], [10, 40, 66], [8, 32, 54], [6, 24, 44], [4, 18, 34], [3, 12, 24]] },
      { at: 1, bands: [[10, 38, 64], [8, 32, 54], [6, 26, 46], [5, 20, 38], [4, 16, 30], [3, 12, 24], [2, 8, 18], [1, 5, 12]] }
    ];
    const seaMix = (ratio) => {
      const r = clamp(ratio, 0, 1);
      let i = 0;
      while (i < SEA.length - 2 && r > SEA[i + 1].at) i += 1;
      const a = SEA[i], b = SEA[i + 1];
      const u = clamp((r - a.at) / (b.at - a.at), 0, 1);
      return a.bands.map((band, j) => band.map((v, k) => Math.round(v + (b.bands[j][k] - v) * u)));
    };

    function buildOcean() {
      const sea = el('div', 'ko-sea');
      sea.setAttribute('aria-hidden', 'true');
      const bands = [];
      for (let i = 0; i < 8; i += 1) {
        const band = el('div', 'ko-band');
        band.dataset.band = String(i);
        sea.appendChild(band);
        bands.push(band);
      }
      const dither = el('div', 'ko-dither');
      const ditherData = tileData('dither');
      if (ditherData) dither.style.backgroundImage = 'url(' + ditherData + ')';
      sea.appendChild(dither);
      overlay.appendChild(sea);

      const world = el('div', 'ko-world');
      world.style.height = WORLD_VH + 'vh';
      const sky = el('div', 'ko-sky');
      sky.setAttribute('aria-hidden', 'true');
      world.appendChild(sky);
      const surface = el('div', 'ko-surface');
      surface.setAttribute('aria-hidden', 'true');
      const island = pxCanvas(SPR.island, PAL.island, 'ko-island');
      const boat = pxCanvas(SPR.boat, PAL.boat, 'ko-boat');
      const buoy = pxCanvas(SPR.buoy, PAL.buoy, 'ko-buoy');
      surface.appendChild(island); surface.appendChild(boat); surface.appendChild(buoy);
      const waterline = el('div', 'ko-waterline');
      waterline.style.backgroundImage = 'url(' + (tileData('bubble') || '') + ')';
      surface.appendChild(waterline);
      world.appendChild(surface);

      const rockL = rockCanvas(11);
      rockL.classList.add('ko-rock-l');
      const rockR = rockCanvas(29);
      rockR.classList.add('ko-rock-r');
      world.appendChild(rockL); world.appendChild(rockR);

      const life = el('div', 'ko-life');
      life.setAttribute('aria-hidden', 'true');
      const critter = (rows, pal, cls, depth, left) => {
        const c = pxCanvas(rows, pal, 'ko-crit ' + cls);
        c.style.top = depthTop(depth);
        c.style.left = left;
        c.dataset.depth = String(depth);
        life.appendChild(c);
        return c;
      };
      critter(SPR.fish, PAL.fish, 'ko-fish', 420, '9%');
      critter(SPR.fish, PAL.fish, 'ko-fish2', 760, '68%');
      critter(SPR.jelly, PAL.jelly, 'ko-jelly', 1250, '7%');
      critter(SPR.jelly, PAL.jelly, 'ko-jelly2', 2400, '76%');
      critter(SPR.whale, PAL.whale, 'ko-whale', 3100, '4%');
      critter(SPR.angler, PAL.angler, 'ko-angler', 4800, '72%');
      critter(SPR.squid, PAL.squid, 'ko-squid', 6300, '8%');
      critter(SPR.jelly, PAL.jelly, 'ko-jelly3', 7200, '78%');
      world.appendChild(life);

      const pills = el('div', 'ko-pills');
      pills.dataset.ko = 'pills';
      overlay.appendChild(world);

      const vig = el('div', 'ko-vig');
      vig.setAttribute('aria-hidden', 'true');
      overlay.appendChild(vig);
      const eyes = el('div', 'ko-eyes');
      eyes.setAttribute('aria-hidden', 'true');
      const eyeL = pxCanvas(SPR.eye, PAL.eye, 'ko-eye ko-eye-l');
      const eyeR = pxCanvas(SPR.eye, PAL.eye, 'ko-eye ko-eye-r');
      eyes.appendChild(eyeL); eyes.appendChild(eyeR);
      overlay.appendChild(eyes);

      const rays = el('div', 'ko-rays');
      rays.setAttribute('aria-hidden', 'true');
      overlay.appendChild(rays);
      const snow = el('div', 'ko-snow');
      snow.setAttribute('aria-hidden', 'true');
      const snowData = tileData('snow');
      if (snowData) snow.style.backgroundImage = 'url(' + snowData + ')';
      overlay.appendChild(snow);
      const bubbles = el('div', 'ko-bubbles');
      bubbles.setAttribute('aria-hidden', 'true');
      const bubbleData = tileData('bubble');
      if (bubbleData) bubbles.style.backgroundImage = 'url(' + bubbleData + ')';
      overlay.appendChild(bubbles);
      const glow = el('div', 'ko-glow');
      glow.setAttribute('aria-hidden', 'true');
      const glowData = tileData('glow');
      if (glowData) glow.style.backgroundImage = 'url(' + glowData + ')';
      overlay.appendChild(glow);
      const sonar = el('div', 'ko-sonar');
      sonar.setAttribute('aria-hidden', 'true');
      overlay.appendChild(sonar);
      overlay.appendChild(pills);

      ocean = { sea, bands, dither, world, sky, surface, island, boat, buoy, rockL, rockR, life, pills, vig, eyes, rays, snow, bubbles, glow, sonar };
    }

    function buildTopbar() {
      const bar = el('div', 'ko-topbar');
      bar.dataset.ko = 'topbar';
      const main = el('div', 'ko-topbar-main');
      const left = el('div', 'ko-top-left');
      const score = el('div', 'ko-chipbox ko-score');
      score.dataset.ko = 'score';
      score.appendChild(el('span', 'ko-chip-label', t('score')));
      const scoreVal = el('b', 'ko-score-value', '0m');
      scoreVal.dataset.ko = 'score-value';
      score.appendChild(scoreVal);
      left.appendChild(score);
      main.appendChild(left);

      const center = el('div', 'ko-top-center');
      const progress = el('div', 'ko-chipbox ko-progress ko-progress-center', tf('promptOf', { a: '1', b: String(KO.DAY_PROMPTS) }));
      progress.dataset.ko = 'progress';
      center.appendChild(progress);
      main.appendChild(center);

      const right = el('div', 'ko-top-right');
      const purse = el('div', 'ko-chipbox ko-purse');
      purse.dataset.ko = 'purse';
      const gemIcon = el('span', 'ko-gem-icon', '◆');
      gemIcon.setAttribute('aria-hidden', 'true');
      purse.appendChild(gemIcon);
      const purseVal = el('b', 'ko-purse-value', '0');
      purseVal.dataset.ko = 'purse-value';
      purse.appendChild(purseVal);
      right.appendChild(purse);
      const sound = el('button', 'ko-btn ko-icon-btn ko-sound');
      sound.type = 'button';
      sound.dataset.ko = 'sound';
      sound.textContent = '♪';
      right.appendChild(sound);
      const quit = el('button', 'ko-btn ko-quit');
      quit.type = 'button';
      quit.dataset.ko = 'quit';
      quit.textContent = t('quit');
      right.appendChild(quit);
      main.appendChild(right);
      bar.appendChild(main);

      const levelRow = el('div', 'ko-level-row');
      levelRow.dataset.ko = 'level-row';
      const lv = el('b', 'ko-lv', 'Lv1');
      lv.dataset.ko = 'lv';
      levelRow.appendChild(lv);
      const barTrack = el('div', 'ko-kpbar');
      barTrack.setAttribute('role', 'progressbar');
      barTrack.setAttribute('aria-valuemin', '0');
      barTrack.setAttribute('aria-valuemax', '20');
      barTrack.setAttribute('aria-valuenow', '0');
      const fill = el('i', 'ko-kpfill');
      fill.dataset.ko = 'kp-fill';
      barTrack.appendChild(fill);
      levelRow.appendChild(barTrack);
      const frac = el('span', 'ko-kpfrac', '0/20 KP');
      frac.dataset.ko = 'kp-fraction';
      levelRow.appendChild(frac);
      bar.appendChild(levelRow);

      topbarRefs = {
        bar, left, score, scoreVal, progress, right, purse, purseVal,
        sound, quit, levelRow, lv, barTrack, fill, frac
      };
      sound.addEventListener('click', () => setDiveSound(!diveSoundOn));
      quit.addEventListener('click', () => dispose());
      return bar;
    }

    function buildRuler() {
      const ruler = el('div', 'ko-ruler');
      ruler.dataset.ko = 'ruler';
      ruler.setAttribute('role', 'img');
      const line = el('div', 'ko-ruler-line');
      ruler.appendChild(line);
      const ticks = [];
      for (let i = 0; i < RULER_TICK_POOL; i += 1) {
        const tick = el('i', 'ko-ruler-tick');
        tick.style.transform = 'translateY(-999px) translateY(-50%)';
        tick.style.visibility = 'hidden';
        ruler.appendChild(tick);
        ticks.push(tick);
      }
      const labels = [];
      for (let i = 0; i < RULER_LABEL_POOL; i += 1) {
        const label = el('span', 'ko-ruler-label', '');
        label.style.transform = 'translateY(-999px) translateY(-50%)';
        label.style.visibility = 'hidden';
        label.dataset.collapsed = 'false';
        ruler.appendChild(label);
        labels.push(label);
      }
      const marker = el('div', 'ko-ruler-marker');
      marker.dataset.ko = 'ruler-marker';
      marker.style.transform = 'translateY(' + RULER_PAD + 'px) translateY(-50%)';
      const flag = el('i', 'ko-ruler-flag');
      flag.setAttribute('aria-hidden', 'true');
      marker.appendChild(flag);
      const chip = el('span', 'ko-ruler-current', '0m');
      chip.dataset.ko = 'ruler-current';
      marker.appendChild(chip);
      ruler.appendChild(marker);
      rulerEl = ruler;
      rulerRefs = { ruler, ticks, labels, marker, chip, step: 0, scroll: 0, ppm: 0, labelStep: 100, height: 0, maxScroll: 0 };
      return ruler;
    }

    function buildStage() {
      panel = el('div', 'ko-panel ko-stage');
      panel.dataset.ko = 'panel';
      panel.appendChild(buildTopbar());
      centerEl = el('div', 'ko-center');
      centerEl.dataset.ko = 'center';
      panel.appendChild(centerEl);
      panel.appendChild(buildRuler());
      const gear = el('button', 'ko-btn ko-gear-btn');
      gear.type = 'button';
      gear.dataset.ko = 'gear';
      gear.textContent = '⚙';
      gear.setAttribute('aria-label', t('gear'));
      gear.addEventListener('click', () => { drawerOpen = !drawerOpen; paint(); });
      panel.appendChild(gear);
      drawerEl = el('div', 'ko-drawer');
      drawerEl.dataset.ko = 'drawer';
      drawerEl.hidden = true;
      panel.appendChild(drawerEl);
      toastEl = el('div', 'ko-toast');
      toastEl.dataset.ko = 'toast';
      toastEl.setAttribute('role', 'status');
      panel.appendChild(toastEl);
      overlay.appendChild(panel);
    }

    /* --- audio: dive owns the music bus gain while it is open --------------- */
    function initAudio() {
      audioBefore = null; audioChanged = false; lastMusicScale = null;
      const a = audio();
      if (!a) { diveSoundOn = false; return; }
      try { if (typeof a.unlock === 'function') a.unlock(); } catch (_) {}
      let s = null;
      try { s = a.status ? a.status() : null; } catch (_) {}
      if (s) {
        const beforeSound = typeof s.fxEnabled === 'boolean' ? s.fxEnabled : (typeof s.sound === 'boolean' ? s.sound : true);
        const beforeMusic = typeof s.musicEnabled === 'boolean' ? s.musicEnabled : (typeof s.music === 'boolean' ? s.music : true);
        audioBefore = { sound: beforeSound, music: beforeMusic };
        diveSoundOn = !s.muted && (beforeSound || beforeMusic);
      } else {
        audioBefore = { sound: true, music: true };
        diveSoundOn = true;
      }
      try { if (typeof a.configure === 'function') a.configure({}); } catch (_) {}
      try { if (s && s.scene && typeof a.setScene === 'function') a.setScene(s.scene); } catch (_) {}
    }
    function setDiveSound(on) {
      diveSoundOn = on === true;
      const a = audio();
      if (a) {
        try { if (typeof a.unlock === 'function') a.unlock(); } catch (_) {}
        try {
          if (typeof a.configure === 'function') {
            a.configure(on ? { sound: true, music: true } : { sound: false, music: false });
            audioChanged = true;
          }
        } catch (_) {}
      }
      paintSound();
      showToast(diveSoundOn ? t('soundOn') : t('soundOff'));
    }
    function paintSound() {
      if (!topbarRefs) return;
      const b = topbarRefs.sound;
      b.dataset.on = diveSoundOn ? 'true' : 'false';
      b.setAttribute('aria-pressed', diveSoundOn ? 'true' : 'false');
      b.setAttribute('aria-label', diveSoundOn ? t('soundOn') : t('soundOff'));
      b.title = diveSoundOn ? t('soundOn') : t('soundOff');
      b.textContent = diveSoundOn ? '♪' : '♪×';
    }
    function restoreAudio() {
      const a = audio();
      if (a) {
        try { if (typeof a.setMusicDepthGain === 'function') a.setMusicDepthGain(1, 0.3); } catch (_) {}
        if (audioChanged && audioBefore && typeof a.configure === 'function') {
          try { a.configure({ sound: audioBefore.sound, music: audioBefore.music }); } catch (_) {}
        }
      }
      audioBefore = null; audioChanged = false; lastMusicScale = null; musicFactor = 1;
    }
    function applyMusic(depth) {
      const factor = (mode === 'end' || mode === 'entry') ? 1 : clamp(1 - (Number(depth) || 0) / MAX_DEPTH, MUSIC_MIN, 1);
      musicFactor = factor;
      const a = audio();
      if (!a || typeof a.setMusicDepthGain !== 'function') return;
      if (lastMusicScale !== null && Math.abs(lastMusicScale - factor) < 0.002) return;
      lastMusicScale = factor;
      try { a.setMusicDepthGain(factor, 0.5); } catch (_) {}
    }

    /* --- depth visuals ------------------------------------------------------ */
    function paintSea(depth) {
      if (!ocean) return;
      const ratio = depthRatio(depth);
      const bands = seaMix(ratio);
      ocean.bands.forEach((band, i) => {
        band.style.backgroundColor = 'rgb(' + bands[i].join(',') + ')';
      });
      ocean.world.style.transform = 'translateY(' + (-ratio * CAMERA_VH).toFixed(2) + 'vh)';
      const up = (a, b) => clamp((ratio - a) / (b - a), 0, 1);
      const down = (a, b) => 1 - up(a, b);
      const ray = down(0.02, 0.5), fish = down(0.06, 0.42);
      const jelly = Math.min(up(0.16, 0.5), 1 - up(0.78, 0.96));
      const angler = up(0.5, 0.82), squid = up(0.78, 0.96);
      const sonar = up(0.62, 0.92), glow = up(0.55, 0.9);
      const snow = 0.35 + 0.35 * ratio;
      const whale = 0.5 * Math.min(up(0.12, 0.25), 1 - up(0.62, 0.75));
      const bubble = 0.35 + 0.45 * ratio;
      overlay.dataset.depth = String(Math.round(depth));
      overlay.dataset.murk = ratio.toFixed(3);
      overlay.style.setProperty('--ko-ray', ray.toFixed(3));
      overlay.style.setProperty('--ko-snow', snow.toFixed(3));
      overlay.style.setProperty('--ko-fish', fish.toFixed(3));
      overlay.style.setProperty('--ko-jelly', jelly.toFixed(3));
      overlay.style.setProperty('--ko-angler', angler.toFixed(3));
      overlay.style.setProperty('--ko-squid', squid.toFixed(3));
      overlay.style.setProperty('--ko-whale', whale.toFixed(3));
      overlay.style.setProperty('--ko-bubble', bubble.toFixed(3));
      overlay.style.setProperty('--ko-glow', glow.toFixed(3));
      overlay.style.setProperty('--ko-sonar', sonar.toFixed(3));
      overlay.style.setProperty('--ko-vig', clamp((ratio - 0.25) * 1.1, 0, 0.86).toFixed(3));
      overlay.style.setProperty('--ko-eye', clamp((ratio - 0.6) * 2.05, 0, 0.82).toFixed(3));
      overlay.classList.toggle('ko-deep', ratio >= 0.45);
      overlay.classList.toggle('ko-abyss', ratio >= 0.8);
    }

    function rulerGeometry(H) {
      const h = Math.max(1, Number(H) || 1);
      const labelStep = h < 80 ? 200 : 100;
      const minStep = labelStep === 200 ? 40 : 34;
      const step = clamp(h / 5.5, minStep, 160);
      const ppm = step / labelStep;
      const pad = RULER_PAD;
      const maxScroll = Math.max(0, pad + MAX_DEPTH * ppm - (h - pad));
      return { h, labelStep, step, ppm, pad, maxScroll };
    }

    function paintRuler(depth) {
      if (!rulerEl || !rulerRefs) return;
      const refs = rulerRefs;
      const d = clamp(Number(depth) || 0, 0, MAX_DEPTH);
      const H = rulerEl.clientHeight || refs.height || 200;
      const g = rulerGeometry(H);
      refs.height = H;
      refs.step = g.step;
      refs.ppm = g.ppm;
      refs.labelStep = g.labelStep;
      refs.maxScroll = g.maxScroll;
      const worldY = g.pad + d * g.ppm;
      const scroll = clamp(worldY - RULER_SCROLL_AT * H, 0, g.maxScroll);
      const markerY = clamp(worldY - scroll, g.pad, Math.max(g.pad, H - g.pad));
      refs.scroll = scroll;
      refs.marker.style.transform = 'translateY(' + markerY.toFixed(2) + 'px) translateY(-50%)';
      refs.chip.textContent = Math.round(d) + 'm';
      rulerEl.setAttribute('aria-label', t('ruler') + ' · ' + Math.round(d) + 'm');
      rulerEl.dataset.depth = String(Math.round(d));
      rulerEl.dataset.step = g.step.toFixed(2);
      rulerEl.dataset.ppm = g.ppm.toFixed(4);
      rulerEl.dataset.labelStep = String(g.labelStep);
      rulerEl.dataset.scroll = scroll.toFixed(2);
      rulerEl.dataset.scrollMax = g.maxScroll.toFixed(2);
      rulerEl.dataset.marker = markerY.toFixed(2);

      /* label chips: a small pool, only those whose centre is inside the window */
      const maxLabelK = Math.floor(MAX_DEPTH / g.labelStep);
      const firstLabelK = Math.max(0, Math.ceil((scroll - g.pad) / g.step));
      const lastLabelK = Math.min(maxLabelK, Math.floor((scroll - g.pad + H) / g.step));
      for (let i = 0; i < refs.labels.length; i += 1) {
        const node = refs.labels[i];
        const k = firstLabelK + i;
        if (k <= lastLabelK) {
          const ld = k * g.labelStep;
          const y = g.pad + k * g.step - scroll;
          node.textContent = ld + 'm';
          node.dataset.depth = String(ld);
          node.style.transform = 'translateY(' + y.toFixed(2) + 'px) translateY(-50%)';
          node.style.visibility = 'visible';
        } else {
          node.textContent = '';
          node.dataset.depth = '';
          node.style.transform = 'translateY(-999px) translateY(-50%)';
          node.style.visibility = 'hidden';
        }
      }

      /* ticks every 50 m, pooled too */
      const tickStep = 50;
      const tickPx = g.ppm * tickStep;
      const maxTickK = Math.floor(MAX_DEPTH / tickStep);
      const firstTickK = Math.max(0, Math.ceil((scroll - g.pad) / tickPx));
      const lastTickK = Math.min(maxTickK, Math.floor((scroll - g.pad + H) / tickPx));
      for (let i = 0; i < refs.ticks.length; i += 1) {
        const node = refs.ticks[i];
        const k = firstTickK + i;
        if (k <= lastTickK) {
          const td = k * tickStep;
          const y = g.pad + k * tickPx - scroll;
          node.className = 'ko-ruler-tick' + (td % 100 === 0 ? ' ko-major' : '');
          node.dataset.depth = String(td);
          node.style.transform = 'translateY(' + y.toFixed(2) + 'px) translateY(-50%)';
          node.style.visibility = 'visible';
        } else {
          node.dataset.depth = '';
          node.style.transform = 'translateY(-999px) translateY(-50%)';
          node.style.visibility = 'hidden';
        }
      }
    }

    function positionPills() {
      if (!ocean || !ocean.pills || !overlay) return;
      let rulerTop = parseFloat(overlay.style.getPropertyValue('--ko-ruler-top')) || 120;
      let rulerH = 200;
      if (rulerEl) {
        const rr = rulerEl.getBoundingClientRect();
        if (rr.height > 0) rulerH = rr.height;
        if (rr.top > 0) rulerTop = rr.top;
      }
      const cur = depthRatio(currentDepth);
      const nodes = Array.prototype.slice.call(ocean.pills.querySelectorAll('[data-ko="pill"],[data-ko="prev-label"]'));
      /* Work in top-edge coordinates. Pills are translateY(-50%) and 16px
         tall; the prev label is 14px tall with no translate. */
      const items = nodes.map((node) => {
        const d = Number(node.dataset.depth || 0);
        const isPrev = node.dataset.ko === 'prev-label';
        const base = rulerTop + (depthRatio(d) - cur) * rulerH;
        return {
          node: node, isPrev: isPrev, latest: node.dataset.latest === 'true',
          y: isPrev ? base + 16 : base - 8,
          h: isPrev ? 14 : 16
        };
      });
      /* The ruler starts 6px below the topbar; keep the latest pill 2px
         below the XP row instead of poking 2px under it. */
      const latest = items.find((x) => x.latest);
      if (latest && latest.y < rulerTop - 4) latest.y = rulerTop - 4;
      const placed = [];
      const overlaps = (y, h) => placed.some((p) => y < p.y + p.h + 2 && y + h + 2 > p.y);
      const vh = (typeof window !== 'undefined' && window.innerHeight) || 800;
      const ordered = items.slice().sort((a, b) => (Number(b.latest) - Number(a.latest)) || (Number(b.isPrev) - Number(a.isPrev)));
      for (const it of ordered) {
        let y = it.y;
        if (it.isPrev && latest) y = latest.y + latest.h + 2;
        let guard = 0;
        while (overlaps(y, it.h) && guard < 30) { y += it.h + 2; guard += 1; }
        it.y = y;
        it.node.style.top = (it.isPrev ? y : y + it.h / 2).toFixed(1) + 'px';
        if (y + it.h > -20 && y < vh + 20) placed.push({ y: y, h: it.h });
      }
    }

    function paintPills() {
      if (!ocean) return;
      const box = ocean.pills;
      if (!box) return;
      box.textContent = '';
      /* At the summary keep only the latest accepted pill: answers at the same
         depth would otherwise stack on one spot and garble their labels. */
      const accepted = runAnswers.filter((ans) => !ans.timedOut && ans.depth > 0);
      const list = mode === 'end' ? accepted.slice(-1) : runAnswers;
      for (const ans of list) {
        if (ans.timedOut || !(ans.depth > 0)) continue;
        const pill = el('div', 'ko-pill');
        pill.dataset.ko = 'pill';
        pill.dataset.depth = String(ans.depth);
        pill.dataset.answer = ans.text || '';
        const blob = el('i', 'ko-pill-blob');
        blob.setAttribute('aria-hidden', 'true');
        pill.appendChild(blob);
        const label = el('span', 'ko-pill-label', ans.text || '');
        pill.appendChild(label);
        if (ans === runAnswers[runAnswers.length - 1]) {
          pill.dataset.latest = 'true';
          const prev = el('span', 'ko-prev-label', t('prevAnswer'));
          prev.dataset.ko = 'prev-label';
          prev.dataset.depth = String(ans.depth);
          box.appendChild(prev);
        }
        box.appendChild(pill);
      }
      positionPills();
    }

    function layout() {
      if (!overlay) return;
      let hudBottom = 0;
      if (HUD_ABOVE_DIVE) {
        for (const sel of ['#level-hud', '.topbar', '#rank-hud']) {
          const node = document.querySelector(sel);
          if (!node) continue;
          if (node.hidden) continue;
          let cs = null;
          try { cs = window.getComputedStyle(node); } catch (_) {}
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) continue;
          const r = node.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) hudBottom = Math.max(hudBottom, r.bottom);
        }
      }
      hudBottomPx = Math.max(0, Math.round(hudBottom));
      overlay.style.setProperty('--ko-hud-bottom', hudBottomPx + 'px');
      const bar = topbarRefs && topbarRefs.bar;
      const br = bar ? bar.getBoundingClientRect() : null;
      topbarBottomPx = br ? Math.max(hudBottomPx, Math.round(br.bottom)) : hudBottomPx;
      const rulerTop = topbarBottomPx + 6;
      overlay.style.setProperty('--ko-ruler-top', rulerTop + 'px');
      const vh = (window && window.innerHeight) || 800;
      overlay.classList.toggle('ko-tight', (vh - topbarBottomPx) <= 400);
      paintRuler(currentDepth);
      positionPills();
    }
    function scheduleLayout() {
      if (layoutRaf !== null) return;
      const raf = root.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
      layoutRaf = raf(() => { layoutRaf = null; layout(); });
    }

    /* --- view builders ------------------------------------------------------ */
    function difficultyFor(prompt) {
      const key = prompt && prompt.rarity;
      if (key === 'common') return 'diffVeryEasy';
      if (key === 'uncommon') return 'diffEasy';
      if (key === 'schoolar') return 'diffMedium';
      if (key === 'rare') return 'diffHard';
      if (key === 'legendary') return 'diffVeryHard';
      return 'diffKrillion';
    }
    const activeBuffs = (st) => {
      const b = st.buffs || {};
      const list = [];
      if (b.xpPct > 0) list.push(tf('buffRate', { p: b.xpPct }));
      if (b.timerMs > KO.TIMER_MS) list.push(tf('buffClock', { n: Math.round(b.timerMs / 1000) }));
      if (b.depthMult > 1) list.push(t('buffDepth'));
      if (b.dayPrompts > KO.DAY_PROMPTS) list.push(tf('buffPrompts', { n: b.dayPrompts }));
      if (b.primeSkin) list.push(t('buffPrime'));
      return list;
    };
    const skinName = (id) => {
      const sk = KO.skinById(id);
      return sk ? (sk.name[short()] || sk.name.en) : String(id);
    };
    const reqBuffText = (key) => {
      if (key === 'rate') return t('rateBuff');
      if (key === 'timer27') return t('timer27');
      if (key === 'depth2') return t('depth2');
      if (key === 'prompts8') return t('prompts8');
      if (key === 'timer30') return t('timer30');
      if (key === 'prompts9') return t('prompts9');
      if (key === 'prime') return t('prime');
      return String(key);
    };
    function reqView(body, st) {
      const wrap = el('div', 'ko-reqs');
      wrap.dataset.ko = 'reqs';
      wrap.appendChild(el('h4', 'ko-reqs-title', t('reqTitle')));
      const list = el('div', 'ko-req-list');
      for (const row of (st.levels || KO.LEVELS)) {
        const line = el('div', 'ko-req');
        line.dataset.ko = 'req';
        line.dataset.level = String(row.level);
        line.dataset.kp = String(row.kp);
        line.dataset.cost = String(row.cost);
        line.dataset.current = row.level === st.level ? 'true' : 'false';
        line.dataset.next = st.next && row.level === st.next.level ? 'true' : 'false';
        line.dataset.done = row.level <= st.level ? 'true' : 'false';
        let text = tf('levelTag', { n: num(row.level) });
        if (row.level === 1) text += ' · ' + t('reqBase');
        else {
          text += ' · ' + tf('reqCost', { n: num(row.cost) });
          const b = (row.buffs || []).map(reqBuffText).join(' · ');
          if (b) text += ' · ' + b;
        }
        if (st.next && row.level === st.next.level) text += ' · ' + num(st.next.have) + ' / ' + num(st.next.span) + ' ' + t('kp');
        if (row.level === st.level) text += ' · ' + t('reqHere');
        line.textContent = text;
        list.appendChild(line);
      }
      wrap.appendChild(list);
      body.appendChild(wrap);
    }
    function entryView(st) {
      const wrap = el('div', 'ko-card ko-entry');
      wrap.dataset.ko = 'entry';
      const head = el('div', 'ko-entry-head');
      const av = el('div', 'ko-avatar-wrap');
      paintKrill(av, 5, st.skins.equipped);
      head.appendChild(av);
      const titles = el('div', 'ko-entry-titles');
      titles.appendChild(el('h3', 'ko-title', t('title')));
      titles.appendChild(el('p', 'ko-sub', t('weirder')));
      head.appendChild(titles);
      wrap.appendChild(head);
      wrap.appendChild(el('p', 'ko-closed', st.remaining > 0 ? num(st.remaining) + ' ' + t('of') + ' ' + num(st.dayPrompts) + ' · ' + t('today') : t('closed')));
      const stats = el('div', 'ko-stats');
      const stat = (label, value) => {
        const d = el('div', 'ko-stat');
        d.appendChild(el('span', 'ko-stat-label', label));
        d.appendChild(el('b', 'ko-stat-value', value));
        stats.appendChild(d);
      };
      stat(t('best'), num(st.depth) + ' m');
      stat(t('today'), num(st.answered) + ' / ' + num(st.dayPrompts));
      stat(t('gems'), num(st.gems));
      stat(t('kp'), num(st.kp));
      wrap.appendChild(stats);
      wrap.appendChild(el('p', 'ko-soft', t('unlimited')));
      const row = el('div', 'ko-row ko-entry-row');
      if (st.remaining > 0) row.appendChild(button(t('resume'), 'resume', 'ko-primary', () => startDay()));
      row.appendChild(button(t('unlimitedStart'), 'free', '', () => startFree()));
      row.appendChild(button(t('shop'), 'open-shop', '', () => { drawerOpen = true; paint(); }));
      wrap.appendChild(row);
      return wrap;
    }
    function askView(st) {
      const wrap = el('div', 'ko-card ko-ask');
      wrap.dataset.ko = 'ask';
      wrap.dataset.prompt = current.id;
      wrap.dataset.rarity = current.rarity;
      wrap.dataset.mode = free ? 'free' : 'daily';
      wrap.dataset.clock = clockStarted ? 'running' : 'idle';
      wrap.dataset.clockStarted = clockStarted ? 'true' : 'false';
      const diff = el('div', 'ko-diff', t(difficultyFor(current)));
      diff.dataset.ko = 'difficulty';
      wrap.appendChild(diff);
      const prompt = el('div', 'ko-prompt', KO.label(current, short()));
      prompt.dataset.ko = 'prompt';
      wrap.appendChild(prompt);
      wrap.appendChild(el('p', 'ko-weirder', t('weirder')));
      wrap.appendChild(el('p', 'ko-hint', t('hint')));
      if (levelNote) wrap.appendChild(el('p', 'ko-levelup', levelNote));
      const err = el('p', 'ko-error', duplicateMsg || '');
      err.dataset.ko = 'duplicate';
      err.setAttribute('role', 'alert');
      if (!duplicateMsg) err.hidden = true;
      wrap.appendChild(err);
      if (!free && !clockStarted) {
        const startWrap = el('div', 'ko-start-wrap');
        const start = button(t('clockStart'), 'clock-start', 'ko-primary ko-start', () => startClock());
        startWrap.appendChild(start);
        startWrap.appendChild(el('p', 'ko-clock-hint', t('clockHint')));
        wrap.appendChild(startWrap);
      } else {
        const row = el('div', 'ko-row ko-input-row');
        if (!free) {
          const clock = el('div', 'ko-clock');
          clock.dataset.ko = 'clock';
          clock.setAttribute('role', 'timer');
          clock.setAttribute('aria-label', t('timer'));
          const segs = [];
          for (let i = 0; i < CLOCK_SEGMENTS; i += 1) {
            const seg = el('i', 'ko-clock-seg');
            seg.style.transform = 'rotate(' + (i * 30) + 'deg) translateY(-18px)';
            clock.appendChild(seg);
            segs.push(seg);
          }
          const numEl = el('b', 'ko-clock-num', String(Math.ceil(KO.TIMER_MS / 1000)));
          clock.appendChild(numEl);
          clockRefs = { clock, num: numEl, segs };
          row.appendChild(clock);
        }
        const input = el('input', 'ko-input');
        input.type = 'text';
        input.dataset.ko = 'input';
        input.placeholder = t('inputPlaceholder');
        input.setAttribute('aria-label', t('answer'));
        input.setAttribute('autocomplete', 'off');
        input.setAttribute('autocapitalize', 'off');
        input.setAttribute('spellcheck', 'false');
        input.addEventListener('input', () => {
          if (duplicateMsg) {
            duplicateMsg = null;
            const e2 = centerEl && centerEl.querySelector('[data-ko="duplicate"]');
            if (e2) { e2.textContent = ''; e2.hidden = true; }
          }
        });
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); submitText(); }
        });
        row.appendChild(input);
        row.appendChild(button(t('pass'), 'pass', '', () => passNow()));
        const dive = button(t('diveSubmit'), 'submit', 'ko-primary ko-dive', () => submitText());
        row.appendChild(dive);
        const form = el('form', 'ko-form');
        form.addEventListener('submit', (e) => { e.preventDefault(); submitText(); });
        form.appendChild(row);
        wrap.appendChild(form);
        if (free) wrap.appendChild(el('p', 'ko-soft ko-free-note', t('unlimited')));
        if (!free && clockStarted) {
          const p = el('p', 'ko-clock-hint', t('clockHint'));
          p.hidden = true;
          wrap.appendChild(p);
        }
      }
      return wrap;
    }
    function summaryRows(st) {
      const rows = [];
      if (free) {
        for (const ans of runAnswers) {
          rows.push({
            promptId: ans.promptId,
            promptText: ans.prompt ? KO.label(ans.prompt, short()) : ans.promptId,
            answerText: ans.timedOut ? t('missed') : (ans.text || '—'),
            depth: ans.depth || 0,
            status: ans.timedOut ? t('missed') : (ans.correct ? t('right') : t('wrong'))
          });
        }
        return rows;
      }
      const led = ledger();
      const prompts = (st && st.prompts) || [];
      const byId = {};
      for (const ans of runAnswers) byId[ans.promptId] = ans;
      for (const p of prompts) {
        const rec = led[p.id];
        const ans = byId[p.id];
        let answerText = '—';
        let status = t('noAnswer');
        let depth = 0;
        if (ans) {
          answerText = ans.timedOut ? t('missed') : (ans.text || '—');
          status = ans.timedOut ? t('missed') : (ans.correct ? t('right') : t('wrong'));
          depth = ans.depth || 0;
        } else if (rec) {
          answerText = rec.correct ? t('right') : t('missed');
          status = rec.correct ? t('right') : t('missed');
          depth = rec.depth || 0;
        }
        rows.push({ promptId: p.id, promptText: KO.label(p, short()), answerText, depth, status });
      }
      return rows;
    }
    function summaryText(st, depth) {
      const lines = [t('title') + ' · ' + t(free ? 'summaryPractice' : 'summaryTitle') + ' · ' + num(depth) + ' m'];
      if (!free && closing) {
        const kp = runAnswers.reduce((a, x) => a + (Number(x.kp) || 0), 0);
        lines.push('+' + num(closing.totalXp || 0) + ' ' + t('xp') + ' · +' + num(kp) + ' ' + t('kp') + ' · +' + num(closing.gems || 0) + ' ' + t('gems'));
      }
      for (const row of summaryRows(st)) lines.push(row.promptText + ' → ' + row.answerText + ' (' + num(row.depth) + ' m)');
      return lines.join('\n');
    }
    function copyText(text, okKey) {
      let copied = false;
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          const p = navigator.clipboard.writeText(text);
          if (p && typeof p.then === 'function') {
            p.then(() => showToast(t(okKey))).catch(() => showToast(t('shareFailed')));
            return;
          }
          copied = true;
        }
      } catch (_) {}
      if (copied) { showToast(t(okKey)); return; }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand && document.execCommand('copy');
        ta.remove();
        showToast(t(ok ? okKey : 'shareFailed'));
      } catch (_) { showToast(t('shareFailed')); }
    }
    function shareSummary(st, depth) {
      const text = summaryText(st, depth);
      lastShare = text;
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          const p = navigator.share({ title: t('title'), text: text });
          if (p && typeof p.catch === 'function') p.catch(() => {});
          return;
        }
      } catch (_) {}
      copyText(text, 'shareCopied');
    }
    function reportSummary(st, depth) {
      const text = t('reportTitle') + '\n' + summaryText(st, depth);
      lastReport = text;
      copyText(text, 'reportCopied');
    }
    function endView(st) {
      const wrap = el('div', 'ko-card ko-end');
      wrap.dataset.ko = 'end';
      const c = closing || {};
      const depth = Number(c.bestDepth != null ? c.bestDepth : (free ? freeDepth : Math.max(runDepth, st ? st.depth || 0 : 0))) || 0;
      wrap.appendChild(el('h3', 'ko-title', free ? t('summaryPractice') : t('summaryTitle')));
      const big = el('div', 'ko-summary-depth', num(depth) + ' m');
      big.dataset.ko = 'summary-depth';
      wrap.appendChild(big);
      const rewards = el('div', 'ko-rewards');
      rewards.dataset.ko = 'rewards';
      if (free) rewards.appendChild(el('span', 'ko-soft', t('unlimited')));
      else {
        const kp = runAnswers.reduce((a, x) => a + (Number(x.kp) || 0), 0);
        rewards.appendChild(el('span', 'ko-reward', '+' + num(c.totalXp || 0) + ' ' + t('xp')));
        rewards.appendChild(el('span', 'ko-reward', '+' + num(kp) + ' ' + t('kp')));
        rewards.appendChild(el('span', 'ko-reward', '+' + num(c.gems || 0) + ' ' + t('gems')));
      }
      wrap.appendChild(rewards);
      if (levelNote) wrap.appendChild(el('p', 'ko-levelup', levelNote));
      const list = el('div', 'ko-summary-list');
      for (const row of summaryRows(st)) {
        const r = el('div', 'ko-summary-row');
        r.dataset.ko = 'summary-row';
        r.dataset.prompt = row.promptId;
        const p = el('span', 'ko-summary-prompt', row.promptText);
        const a = el('span', 'ko-summary-answer', row.answerText);
        const d = el('b', 'ko-summary-meta', num(row.depth) + ' m');
        r.appendChild(p); r.appendChild(el('span', 'ko-summary-arrow', '→')); r.appendChild(a); r.appendChild(d);
        list.appendChild(r);
      }
      wrap.appendChild(list);
      const btns = el('div', 'ko-end-buttons');
      btns.appendChild(button(t('playAgain'), 'play-again', 'ko-primary', () => startFree()));
      btns.appendChild(button(t('share'), 'share', '', () => shareSummary(st, depth)));
      btns.appendChild(button(t('report'), 'report', '', () => reportSummary(st, depth)));
      wrap.appendChild(btns);
      return wrap;
    }
    function renderDrawer(st) {
      if (!drawerEl) return;
      if (!drawerOpen) { drawerEl.hidden = true; drawerEl.textContent = ''; return; }
      const prevScroll = drawerEl.scrollTop;
      drawerEl.hidden = false;
      drawerEl.textContent = '';
      const head = el('div', 'ko-drawer-head');
      head.appendChild(el('h3', 'ko-title', t('title')));
      const close = button('×', 'drawer-close', 'ko-icon-btn', () => { drawerOpen = false; paint(); });
      close.setAttribute('aria-label', t('close'));
      head.appendChild(close);
      drawerEl.appendChild(head);
      const idRow = el('div', 'ko-krill-row');
      const av = el('div', 'ko-avatar-wrap');
      paintKrill(av, 4, st.skins.equipped);
      idRow.appendChild(av);
      const idText = el('div', 'ko-krill-text');
      idText.appendChild(el('b', 'ko-level-name', tf('levelTag', { n: num(st.level) })));
      idText.appendChild(el('span', 'ko-soft', t('gems') + ': ' + num(st.gems) + ' · ' + t('kp') + ': ' + num(st.kp)));
      idRow.appendChild(idText);
      drawerEl.appendChild(idRow);
      const lv = el('div', 'ko-level');
      lv.dataset.ko = 'level';
      lv.dataset.level = String(st.level);
      lv.appendChild(el('b', 'ko-level-name', tf('levelTag', { n: num(st.level) })));
      if (st.next) {
        lv.appendChild(el('span', 'ko-kp', tf('progress', { a: num(st.next.have), b: num(st.next.span), n: num(st.next.level) })));
        const kpbar = el('div', 'ko-kpbar');
        kpbar.setAttribute('role', 'progressbar');
        kpbar.setAttribute('aria-valuemin', '0');
        kpbar.setAttribute('aria-valuemax', String(st.next.span));
        kpbar.setAttribute('aria-valuenow', String(st.next.have));
        const kpfill = el('i', 'ko-kpfill');
        kpfill.style.width = (100 * clamp(st.next.have / Math.max(1, st.next.span), 0, 1)).toFixed(1) + '%';
        kpbar.appendChild(kpfill);
        lv.appendChild(kpbar);
      } else {
        lv.appendChild(el('span', 'ko-kp', t('maxLevel') + ' · ' + tf('kpTotal', { n: num(st.kp) })));
      }
      const buffList = activeBuffs(st);
      if (buffList.length) lv.appendChild(el('span', 'ko-buffs', t('buffs') + ': ' + buffList.join(' · ')));
      drawerEl.appendChild(lv);

      reqView(drawerEl, st);

      const shelf = el('div', 'ko-shelf');
      shelf.dataset.ko = 'shelf';
      shelf.appendChild(el('h4', 'ko-reqs-title', t('promptsToday')));
      const led = ledger();
      for (const p of (st.prompts || [])) {
        const row = el('div', 'ko-slot');
        row.dataset.ko = 'slot';
        row.dataset.prompt = p.id;
        const rec = led[p.id];
        row.dataset.done = rec ? 'true' : 'false';
        row.appendChild(el('span', 'ko-slot-prompt', KO.label(p, short())));
        row.appendChild(el('i', 'ko-chip ko-r-' + p.rarity, rarityName(p.rarity)));
        if (rec) row.appendChild(el('span', 'ko-slot-state', rec.correct ? t('right') : t('missed')));
        shelf.appendChild(row);
      }
      const shelfRow = el('div', 'ko-row');
      if (st.remaining > 0) shelfRow.appendChild(button(t('resume'), 'resume', 'ko-primary', () => { drawerOpen = false; startDay(); }));
      shelfRow.appendChild(button(t('unlimitedStart'), 'free', '', () => { drawerOpen = false; startFree(); }));
      if (free && (mode === 'ask' || mode === 'sink')) shelfRow.appendChild(button(t('endPractice'), 'end-practice', '', () => { stopClock(); stopSink(); closing = { bestDepth: freeDepth }; sink = null; current = null; mode = 'end'; clockStarted = false; drawerOpen = false; paint(); }));
      shelf.appendChild(shelfRow);
      drawerEl.appendChild(shelf);

      const shop = el('div', 'ko-shop');
      shop.appendChild(el('h4', 'ko-reqs-title', t('shopTitle')));
      const grid = el('div', 'ko-skins');
      for (const skin of (KO.SKINS || [])) {
        const owned = st.skins.owned.indexOf(skin.id) >= 0;
        const worn = st.skins.equipped === skin.id;
        const card = el('div', 'ko-skin-card');
        card.dataset.ko = 'skin';
        card.dataset.skin = skin.id;
        card.dataset.owned = owned ? 'true' : 'false';
        card.dataset.worn = worn ? 'true' : 'false';
        const face = el('div', 'ko-skin-face');
        paintKrill(face, 3, skin.id);
        card.appendChild(face);
        card.appendChild(el('div', 'ko-skin-name', skinName(skin.id)));
        if (worn) card.appendChild(el('span', 'ko-skin-state', t('equipped')));
        else if (owned) {
          const wear = button(t('wear'), 'wear', '', () => act('equip', skin.id));
          wear.dataset.skin = skin.id;
          card.appendChild(wear);
        } else if (st.gems >= skin.price) {
          const buy = button(t('buy') + ' · ' + num(skin.price), 'buy', 'ko-primary', () => act('buy', skin.id));
          buy.dataset.skin = skin.id;
          card.appendChild(buy);
        } else {
          card.appendChild(el('span', 'ko-skin-state ko-soft', num(skin.price) + ' · ' + t('cant')));
        }
        grid.appendChild(card);
      }
      shop.appendChild(grid);
      drawerEl.appendChild(shop);
      const back = button(t('close'), 'drawer-close2', '', () => { drawerOpen = false; paint(); });
      drawerEl.appendChild(back);
      drawerEl.scrollTop = prevScroll;
    }
    function act(kind, skinId) {
      const h = host();
      if (!h) return;
      try {
        const r = kind === 'buy' ? h.buy(skinId) : h.equip(skinId);
        if (r && r.ok === false) {
          const reasonKey = { 'no such skin': 'errSkin', 'you already own that krill': 'errOwned', 'not enough Ocean Gems': 'errGems', 'you have not bought that krill yet': 'errNotOwned' }[r.reason];
          oops = reasonKey ? t(reasonKey) : t('writeFail');
          showToast(oops);
        }
      } catch (_) { oops = t('writeFail'); showToast(oops); }
      paint();
    }

    /* --- prompt flow -------------------------------------------------------- */
    function paintTopbar(st, depth) {
      if (!topbarRefs) return;
      const stSafe = st || { level: 1, kp: 0, next: null, gems: 0 };
      topbarRefs.scoreVal.textContent = Math.round(depth) + 'm';
      topbarRefs.score.dataset.depth = String(Math.round(depth));
      if (mode === 'entry') {
        topbarRefs.progress.textContent = stSafe.remaining === 0 ? t('total') : t('today');
      } else if (mode === 'end') {
        topbarRefs.progress.textContent = t('total');
      } else {
        const total = free ? (queue.length || KO.PROMPTS.length) : stSafe.dayPrompts;
        const shown = free ? promptNo : Math.min(total, promptNo);
        topbarRefs.progress.textContent = tf('promptOf', { a: num(shown), b: num(total) });
      }
      topbarRefs.purseVal.textContent = num(stSafe.gems || 0);
      topbarRefs.purse.setAttribute('aria-label', t('gems') + ': ' + num(stSafe.gems || 0));
      paintSound();
      topbarRefs.lv.textContent = t('levelShort') + num(stSafe.level || 1);
      if (stSafe.next) {
        const pct = 100 * clamp(stSafe.next.have / Math.max(1, stSafe.next.span), 0, 1);
        topbarRefs.fill.style.width = pct.toFixed(1) + '%';
        topbarRefs.barTrack.setAttribute('aria-valuemin', '0');
        topbarRefs.barTrack.setAttribute('aria-valuemax', String(stSafe.next.span));
        topbarRefs.barTrack.setAttribute('aria-valuenow', String(stSafe.next.have));
        topbarRefs.barTrack.setAttribute('aria-label', tf('progress', { a: num(stSafe.next.have), b: num(stSafe.next.span), n: num(stSafe.next.level) }));
        topbarRefs.frac.textContent = num(stSafe.next.have) + '/' + num(stSafe.next.span) + ' ' + t('kp');
      } else {
        topbarRefs.fill.style.width = '100%';
        topbarRefs.barTrack.setAttribute('aria-valuemin', '0');
        topbarRefs.barTrack.setAttribute('aria-valuemax', String(Math.max(1, stSafe.kp)));
        topbarRefs.barTrack.setAttribute('aria-valuenow', String(stSafe.kp));
        topbarRefs.barTrack.setAttribute('aria-label', t('maxLevel') + ' · ' + num(stSafe.kp) + ' ' + t('kp'));
        topbarRefs.frac.textContent = num(stSafe.kp) + ' ' + t('kp');
      }
      topbarRefs.levelRow.dataset.level = String(stSafe.level || 1);
      topbarRefs.levelRow.dataset.kp = String(stSafe.kp || 0);
      if (stSafe.next) {
        topbarRefs.levelRow.dataset.have = String(stSafe.next.have);
        topbarRefs.levelRow.dataset.need = String(stSafe.next.span);
      }
    }

    function paintClock() {
      const rest = Math.max(0, clockEnd - Date.now());
      const secs = Math.ceil(rest / 1000);
      if (clockRefs.num) clockRefs.num.textContent = String(secs);
      if (clockRefs.clock) {
        clockRefs.clock.dataset.left = String(secs);
        clockRefs.clock.style.setProperty('--ko-clock', (rest / Math.max(1, clockTotal)).toFixed(3));
      }
      const active = Math.ceil(CLOCK_SEGMENTS * rest / Math.max(1, clockTotal));
      for (let i = 0; i < clockRefs.segs.length; i += 1) {
        if (clockRefs.segs[i]) clockRefs.segs[i].classList.toggle('ko-on', i < active);
      }
    }
    function armClock() {
      stopClock();
      if (!current || free) return;
      const st = statusNow();
      clockPrompt = current.id;
      clockTotal = (st && st.timerMs) || KO.TIMER_MS;
      clockEnd = Date.now() + clockTotal;
      paintClock();
      ticker = setInterval(paintClock, 200);
      timer = setTimeout(() => { timer = null; timeUp(); }, clockTotal);
    }
    function startClock() {
      if (!current || free || clockStarted) return;
      clockStarted = true;
      duplicateMsg = null;
      armClock();
      paint();
      focusInput();
    }
    function focusInput() {
      if (!centerEl) return;
      const input = centerEl.querySelector('[data-ko="input"]');
      if (input && typeof input.focus === 'function') { try { input.focus(); } catch (_) {} }
    }
    function nextDailyPrompt() {
      const st = statusNow();
      if (!st) { mode = 'entry'; current = null; paint(); return; }
      const led = ledger();
      while (qpos < queue.length && led[queue[qpos].id]) qpos += 1;
      if (qpos >= queue.length) {
        const shelf = (st.prompts || []).slice();
        if (shelf.length > queue.length) {
          queue = shelf; qpos = 0;
          while (qpos < queue.length && led[queue[qpos].id]) qpos += 1;
        }
      }
      if (qpos >= queue.length) { mode = 'entry'; current = null; clockStarted = false; stopClock(); paint(); return; }
      current = queue[qpos];
      promptNo = Math.min(st.dayPrompts, (st.answered || 0) + 1);
      clockStarted = false; duplicateMsg = null; oops = null;
      stopClock(); stopSink(); sink = null;
      mode = 'ask';
      paint();
    }
    function nextFreePrompt() {
      if (!statusNow()) { mode = 'entry'; current = null; paint(); return; }
      if (!queue.length || qpos >= queue.length) { queue = KO.unlimitedOrder(); qpos = 0; }
      current = queue[qpos];
      qpos += 1;
      promptNo = freeCount + 1;
      clockStarted = false; duplicateMsg = null; oops = null;
      stopClock(); stopSink(); sink = null;
      mode = 'ask';
      paint();
    }
    function startDay() {
      const st = statusNow();
      if (!st) return;
      free = false; queue = (st.prompts || []).slice(); qpos = 0;
      accepted = new Set(); runAnswers = []; runDepth = st.depth || 0; freeDepth = 0; freeCount = 0;
      closing = null; oops = null; levelNote = null; duplicateMsg = null; clockStarted = false;
      sink = null; stopClock(); stopSink(); drawerOpen = false;
      nextDailyPrompt();
    }
    function startFree() {
      if (!statusNow()) return;
      free = true; freeDepth = 0; freeCount = 0; runDepth = 0;
      queue = KO.unlimitedOrder(); qpos = 0;
      accepted = new Set(); runAnswers = []; closing = null; oops = null; levelNote = null; duplicateMsg = null;
      clockStarted = false; sink = null; stopClock(); stopSink(); drawerOpen = false;
      nextFreePrompt();
    }
    function recordAnswer(r, text, timedOut) {
      const prompt = current;
      const ans = {
        promptId: prompt.id, prompt: prompt, text: text || '', timedOut: timedOut === true,
        correct: r.correct === true, depth: Number(r.depth) || 0, rarity: r.rarity || prompt.rarity,
        weird: r.weird === true, weirdScore: Number(r.weirdScore) || 0, weirdBand: r.weirdBand || null,
        xp: Number(r.xp) || 0, kp: Number(r.kp) || 0, gems: Number(r.gems) || 0, bonus: Number(r.bonus) || 0
      };
      runAnswers.push(ans);
      if (ans.depth > runDepth) runDepth = ans.depth;
      if (free && ans.depth > freeDepth) freeDepth = ans.depth;
      if (!free && ans.depth > runDepth) runDepth = ans.depth;
      return ans;
    }
    function showDuplicate() {
      duplicateSeen += 1;
      duplicateMsg = t('duplicate');
      if (!centerEl) return;
      const e2 = centerEl.querySelector('[data-ko="duplicate"]');
      if (e2) { e2.textContent = duplicateMsg; e2.hidden = false; }
    }
    function submitText() {
      if (!current || mode !== 'ask') return;
      if (!free && !clockStarted) return;
      const input = centerEl && centerEl.querySelector('[data-ko="input"]');
      const raw = input ? input.value : '';
      const text = String(raw == null ? '' : raw).trim();
      if (!text) { focusInput(); return; }
      const key = text.toLowerCase();
      if (accepted.has(key)) { showDuplicate(); focusInput(); return; }
      const id = current.id;
      levelNote = null;
      const h = host();
      if (!h) { showToast(t('noHost')); return; }
      let r = null;
      try { r = free ? h.unlimited(id, text) : h.answer(id, text); } catch (_) { showToast(t('writeFail')); return; }
      if (!r || r.ok === false) {
        if (r && r.staleDay) { showToast(t('newDay')); mode = 'entry'; current = null; paint(); return; }
        showToast(t('writeFail'));
        return;
      }
      if (r.staleDay) { showToast(t('newDay')); mode = 'entry'; current = null; paint(); return; }
      accepted.add(key);
      stopClock();
      const ans = recordAnswer(r, text, false);
      if (free) freeCount += 1;
      if (ans.depth > 0) {
        beginSink(r, ans, false);
      } else {
        finishAnswer(r, false);
      }
    }
    function passNow() {
      if (!current || mode !== 'ask') return;
      if (!free && !clockStarted) return;
      const id = current.id;
      levelNote = null;
      const h = host();
      let r = null;
      stopClock();
      if (free) {
        r = { ok: true, correct: false, depth: 0, rarity: current.rarity, timedOut: true, weird: false, weirdScore: 0, weirdBand: null, xp: 0, kp: 0, gems: 0, bonus: 0 };
      } else {
        if (!h) { showToast(t('noHost')); return; }
        try { r = h.timeout(id); } catch (_) { showToast(t('writeFail')); return; }
        if (!r || r.ok === false) {
          if (r && r.staleDay) { showToast(t('newDay')); mode = 'entry'; current = null; paint(); return; }
          showToast(t('writeFail'));
          return;
        }
        if (r.staleDay) { showToast(t('newDay')); mode = 'entry'; current = null; paint(); return; }
      }
      const ans = recordAnswer(r, '', true);
      if (free) freeCount += 1;
      finishAnswer(r, true);
    }
    function timeUp() {
      if (!current || mode !== 'ask' || free || !clockStarted) return;
      passNow();
    }
    function beginSink(r, ans, timedOut) {
      stopClock();
      mode = 'sink';
      sink = { result: r, answer: ans, targetDepth: free ? freeDepth : Math.max(runDepth, (statusNow() || {}).depth || 0) };
      current = null;
      clockStarted = false; duplicateMsg = null; levelNote = null;
      paint();
      stopSink();
      const delay = motionOK() ? SINK_MS : 0;
      if (delay <= 0) { finishSink(); return; }
      sinkTimer = setTimeout(() => { sinkTimer = null; finishSink(); }, delay);
    }
    function finishSink() {
      if (!overlay || mode !== 'sink') return;
      const r = sink && sink.result;
      sink = null;
      finishAnswer(r, false, true);
    }
    function levelNoteFor(r) {
      if (!r || free) return null;
      const parts = [];
      if (r.levelUp) parts.push(tf('levelUp', { n: num(r.levelAfter || 0) }));
      if (Array.isArray(r.unlocked) && r.unlocked.length) {
        const names = r.unlocked.map((id) => (id === 'krillion' ? t('skinPrime') : skinName(id)));
        parts.push(tf('unlocked', { what: names.join(', ') }));
      }
      return parts.length ? parts.join(' · ') : null;
    }
    function finishAnswer(r, timedOut, afterSink) {
      if (r && !free) levelNote = levelNoteFor(r);
      if (!free && r && r.finished) {
        closing = r;
        mode = 'end';
        current = null;
        clockStarted = false;
        paint();
        return;
      }
      if (free) nextFreePrompt();
      else nextDailyPrompt();
    }

    /* --- paint: only on state changes; the clock ticks touch only the ring -- */
    function depthForPaint(st) {
      if (mode === 'sink' && sink) return sink.targetDepth;
      if (mode === 'end') {
        if (closing && typeof closing.bestDepth === 'number') return closing.bestDepth;
        return free ? freeDepth : Math.max(runDepth, st ? st.depth || 0 : 0);
      }
      if (mode === 'entry') return st ? st.depth || 0 : 0;
      if (free) return freeDepth;
      return Math.max(runDepth, st ? st.depth || 0 : 0);
    }
    function paint() {
      if (!overlay) return;
      const st = statusNow();
      if (!st && mode !== 'entry') { mode = 'entry'; current = null; clockStarted = false; stopClock(); stopSink(); }
      const safe = st || { prompts: [], answered: 0, dayPrompts: KO.DAY_PROMPTS, remaining: 0, depth: 0, gems: 0, xp: 0, level: 1, kp: 0, next: null, levels: KO.LEVELS, buffs: {}, skins: { owned: [], equipped: 'krill' }, timerMs: KO.TIMER_MS };
      const depth = depthForPaint(st || safe);
      currentDepth = depth;
      paintSea(depth);
      paintTopbar(st || safe, depth);
      paintRuler(depth);
      if (centerEl) {
        if (mode === 'sink' && sink) {
          const old = centerEl.querySelector('.ko-card');
          if (old) { old.classList.add('ko-leaving'); old.setAttribute('aria-hidden', 'true'); }
        } else {
          centerEl.textContent = '';
          if (mode === 'entry') centerEl.appendChild(entryView(safe));
          else if (mode === 'ask' && current) centerEl.appendChild(askView(safe));
          else if (mode === 'end') centerEl.appendChild(endView(safe));
          else if (mode === 'ask' && !current) { mode = 'entry'; centerEl.appendChild(entryView(safe)); }
        }
      }
      renderDrawer(st || safe);
      applyMusic(depth);
      layout();
      paintPills();
      if (mode === 'ask' && current && (free || clockStarted)) {
        if (clockStarted) paintClock();
        focusInput();
      }
    }

    /* --- open / close ------------------------------------------------------- */
    function onResize() {
      if (!overlay) return;
      paintSea(currentDepth);
      scheduleLayout();
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        if (drawerOpen) { drawerOpen = false; paint(); }
        else dispose();
      }
    }
    function dispose() {
      stopClock(); stopSink();
      if (toastTimer !== null) { clearTimeout(toastTimer); toastTimer = null; }
      if (layoutRaf !== null) { const cancel = root.cancelAnimationFrame || clearTimeout; try { cancel(layoutRaf); } catch (_) {} layoutRaf = null; }
      if (resizeObserver) { try { resizeObserver.disconnect(); } catch (_) {} resizeObserver = null; }
      if (typeof window !== 'undefined') {
        try { window.removeEventListener('resize', onResize); } catch (_) {}
      }
      if (overlay) {
        try { document.removeEventListener('keydown', onKey); } catch (_) {}
      }
      restoreAudio();
      const had = !!overlay;
      if (overlay) { try { overlay.remove(); } catch (_) {} }
      overlay = null; panel = null; centerEl = null; rulerEl = null; rulerRefs = null; drawerEl = null; toastEl = null; topbarRefs = null; ocean = null;
      current = null; queue = []; qpos = 0; closing = null; oops = null; levelNote = null; duplicateMsg = null; duplicateSeen = 0;
      clockStarted = false; accepted = new Set(); runAnswers = []; runDepth = 0; freeDepth = 0; freeCount = 0; sink = null; drawerOpen = false;
      free = false; mode = 'entry'; promptNo = 1; currentDepth = 0; lastShare = ''; lastReport = '';
      if (document.body) document.body.classList.remove('ko-dive-open');
      try { window.scrollTo(0, prevScroll || 0); } catch (_) {}
      if (had) { try { window.BOWorldMap?.resumeScene?.(); } catch (_) {} }
    }
    function open() {
      if (overlay) { dispose(); return false; }
      if (!statusNow()) return false;
      ensureStyle();
      overlay = el('div', 'ko-overlay');
      overlay.id = 'krillion-dive';
      overlay.dataset.ko = 'overlay';
      overlay.dataset.depth = '0';
      overlay.dataset.murk = '0.000';
      overlay.style.zIndex = String(DIVE_Z);
      overlay.style.setProperty('--ko-hud-bottom', '0px');
      overlay.style.setProperty('--ko-ruler-top', '120px');
      buildOcean();
      buildStage();
      document.body.appendChild(overlay);
      if (HUD_ABOVE_DIVE) document.body.classList.add('ko-dive-open');
      try { window.BOWorldMap?.suspendScene?.(); } catch (_) {}
      try { prevScroll = window.scrollY || 0; window.scrollTo(0, 0); } catch (_) {}
      initAudio();
      mode = 'entry'; free = false; current = null; queue = []; qpos = 0;
      accepted = new Set(); runAnswers = []; runDepth = 0; freeDepth = 0; freeCount = 0; closing = null;
      drawerOpen = false; duplicateMsg = null; duplicateSeen = 0; clockStarted = false;
      document.addEventListener('keydown', onKey);
      if (typeof window !== 'undefined') window.addEventListener('resize', onResize);
      if (typeof ResizeObserver === 'function' && HUD_ABOVE_DIVE) {
        try {
          resizeObserver = new ResizeObserver(() => scheduleLayout());
          for (const sel of ['#level-hud', '.topbar', '#rank-hud']) {
            const node = document.querySelector(sel);
            if (node) resizeObserver.observe(node);
          }
        } catch (_) { resizeObserver = null; }
      }
      paint();
      const st = statusNow();
      if (st && st.remaining > 0) startDay();
      else paint();
      return true;
    }

    return Object.freeze({
      open: open,
      close: dispose,
      isOpen: () => !!overlay,
      inspect: () => {
        const st = statusNow();
        const ast = audioStatus();
        return {
          open: !!overlay, mode: mode, free: free === true,
          prompt: current ? current.id : null, index: qpos,
          depth: st ? st.depth : 0, gems: st ? st.gems : 0, xp: st ? st.xp : 0,
          remaining: st ? st.remaining : 0,
          level: st ? st.level : 1, kp: st ? st.kp : 0,
          dayPrompts: st ? st.dayPrompts : KO.DAY_PROMPTS, timerMs: st ? st.timerMs : KO.TIMER_MS,
          depthMurk: overlay ? Number(overlay.dataset.murk || 0) : 0,
          depthShown: Math.round(currentDepth),
          clockStarted: clockStarted === true,
          clockLeft: clockEnd ? Math.max(0, Math.ceil((clockEnd - Date.now()) / 1000)) : 0,
          duplicate: duplicateMsg ? String(duplicateMsg) : null,
          duplicateSeen: duplicateSeen,
          promptNo: promptNo,
          runDepth: free ? freeDepth : runDepth,
          answers: runAnswers.map((a) => ({ promptId: a.promptId, text: a.text, timedOut: a.timedOut, correct: a.correct, depth: a.depth, rarity: a.rarity, weird: a.weird, weirdScore: a.weirdScore, weirdBand: a.weirdBand })),
          closing: closing ? { finished: closing.finished === true, bestDepth: closing.bestDepth, totalXp: closing.totalXp, gems: closing.gems, levelUp: closing.levelUp === true, levelAfter: closing.levelAfter || null, unlocked: Array.isArray(closing.unlocked) ? closing.unlocked.slice() : [] } : null,
          levelNote: levelNote || null,
          drawerOpen: drawerOpen === true,
          musicFactor: musicFactor,
          musicDepthScale: lastMusicScale,
          audio: ast ? { musicEnabled: ast.musicEnabled, fxEnabled: ast.fxEnabled, muted: ast.muted, musicDepthScale: ast.musicDepthScale, musicBusGain: ast.musicBusGain, scene: ast.scene, playingMusic: ast.playingMusic } : null,
          hudBottom: hudBottomPx, topbarBottom: topbarBottomPx,
          hudAboveDive: HUD_ABOVE_DIVE,
          pills: runAnswers.filter((a) => !a.timedOut && a.depth > 0).length,
          lastShare: lastShare, lastReport: lastReport
        };
      }
    });
  };

  /* --- the pixel-ocean stylesheet ----------------------------------------- */
  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('krillion-ocean-style')) return;
    const style = document.createElement('style');
    style.id = 'krillion-ocean-style';
    style.textContent = [
      /* full screen, safe areas, no modal card or dimmed backdrop */
      'body.ko-dive-open{overflow:hidden!important}',
      /* ·y perf: the home body behind the dive keeps its 100 ms heartbeat and DOM mutations; suspend its paint/layout while the dive is open. HUD/topbar live outside #app. */
      'body.ko-dive-open #app{visibility:hidden!important;content-visibility:hidden!important}',
      '.ko-overlay,.ko-overlay *,.ko-overlay *::before,.ko-overlay *::after{box-sizing:border-box}',
      '.ko-overlay{position:fixed;inset:0;width:100vw;height:100dvh;z-index:2147483100;overflow:hidden;overflow:clip;background:#04121f;color:#eaf7ff;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;touch-action:manipulation;isolation:isolate}',
      '.ko-overlay *{box-sizing:border-box}',
      '.ko-overlay canvas,.ko-dither,.ko-snow,.ko-bubbles,.ko-glow,.ko-waterline{image-rendering:pixelated}',
      /* persistent game HUD above the dive (flip HUD_ABOVE_DIVE in JS) */
      'body.ko-dive-open #level-hud{z-index:2147483200!important}',
      'body.ko-dive-open #rank-hud{z-index:2147483200!important}',
      'body.ko-dive-open .topbar{position:relative;z-index:2147483200!important}',
      'body.ko-dive-open #passive-earnings-stack,body.ko-dive-open .topbar>.passive-xp-button{display:none!important}',
      /* sea: hard pixel bands + dither, never a smooth gradient */
      '.ko-sea{position:absolute;inset:0;z-index:0;overflow:hidden}',
      '.ko-band{position:absolute;left:0;right:0;height:12.5%;transition:background-color .55s linear}',
      '.ko-band:nth-child(1){top:0}.ko-band:nth-child(2){top:12.5%}.ko-band:nth-child(3){top:25%}.ko-band:nth-child(4){top:37.5%}',
      '.ko-band:nth-child(5){top:50%}.ko-band:nth-child(6){top:62.5%}.ko-band:nth-child(7){top:75%}.ko-band:nth-child(8){top:87.5%}',
      '.ko-dither{position:absolute;inset:0;background-size:32px 32px;background-repeat:repeat;pointer-events:none;opacity:.8}',
      /* scrolling world: surface, rocks, creatures, answer pills */
      '.ko-world{position:absolute;left:0;right:0;top:0;z-index:1;transition:transform .7s cubic-bezier(.2,.7,.2,1);will-change:transform;pointer-events:none}',
      '.ko-sky{position:absolute;left:0;right:0;top:0;height:19vh;background:linear-gradient(#8fe3ff 0 28%,#b8f0ff 28% 52%,#e6fbff 52% 68%,#6fd0e8 68% 100%);background-size:100% 100%}',
      '.ko-surface{position:absolute;left:0;right:0;top:0;height:26vh}',
      '.ko-island{position:absolute;left:3vw;bottom:5vh;width:clamp(160px,22vw,250px);height:auto}',
      '.ko-boat{position:absolute;left:42%;bottom:6vh;width:clamp(80px,10vw,130px);height:auto;animation:ko-bob 6s steps(8) infinite alternate}',
      '.ko-buoy{position:absolute;right:20%;bottom:7vh;width:clamp(20px,3vw,34px);height:auto;animation:ko-bob 5s steps(6) infinite alternate}',
      '.ko-waterline{position:absolute;left:0;right:0;top:18vh;height:2vh;background-size:64px 32px;background-repeat:repeat-x;opacity:.9}',
      '.ko-rock{position:absolute;top:0;height:100%;width:auto;z-index:1;pointer-events:none}',
      '.ko-rock-l{left:0}.ko-rock-r{right:0;transform:scaleX(-1)}',
      '.ko-life{position:absolute;inset:0;pointer-events:none;overflow:hidden}',
      '.ko-crit{position:absolute;image-rendering:pixelated;height:auto;transform-origin:center}',
      '.ko-fish{width:clamp(56px,8vw,92px);opacity:var(--ko-fish,0);animation:ko-swim 7s steps(8) infinite alternate}',
      '.ko-fish2{width:clamp(44px,6vw,72px);opacity:var(--ko-fish,0);animation:ko-swim 9s steps(10) infinite alternate-reverse}',
      '.ko-jelly{width:clamp(38px,5vw,60px);opacity:var(--ko-jelly,0);animation:ko-bob 5s steps(6) infinite alternate}',
      '.ko-jelly2{width:clamp(30px,4vw,48px);opacity:var(--ko-jelly,0);animation:ko-bob 6s steps(8) infinite alternate-reverse}',
      '.ko-jelly3{width:clamp(34px,4.5vw,54px);opacity:var(--ko-jelly,0);animation:ko-bob 7s steps(7) infinite alternate}',
      '.ko-angler{width:clamp(82px,11vw,128px);opacity:var(--ko-angler,0);animation:ko-sway 6s steps(8) infinite alternate}',
      '.ko-squid{width:clamp(52px,7vw,86px);opacity:var(--ko-squid,0);animation:ko-sway 8s steps(10) infinite alternate-reverse}',
      '.ko-whale{width:clamp(180px,28vw,340px);opacity:var(--ko-whale,0);animation:ko-cross 26s steps(20) infinite alternate}',
      'body.reduced-motion .ko-whale,body.motion-off .ko-whale{left:4%}',
      'body.reduced-motion .ko-card,body.reduced-motion .ko-pill,body.reduced-motion .ko-prev-label,body.reduced-motion .ko-ruler-marker,body.motion-off .ko-card,body.motion-off .ko-pill,body.motion-off .ko-prev-label,body.motion-off .ko-ruler-marker{transition:none}',
      '@media (prefers-reduced-motion: reduce){.ko-avatar{filter:none}.ko-whale{left:4%}}',
      '@media (prefers-reduced-motion: reduce){.ko-card,.ko-pill,.ko-prev-label,.ko-ruler-marker,.ko-world{transition:none}}',
      'body.reduced-motion .ko-world,body.motion-off .ko-world{transition:none}',
      /* fixed pixel layers */
      '.ko-vig{position:absolute;inset:0;pointer-events:none;z-index:2;background:linear-gradient(to bottom,transparent 0 58%,#00120e33 58% 72%,#00120e77 72% 85%,#00120ebb 85% 94%,#00120ee6 94% 100%);opacity:var(--ko-vig,0)}',
      '.ko-eyes{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:var(--ko-eye,0)}',
      '.ko-eye{position:absolute;width:28px;height:16px;image-rendering:pixelated;animation:ko-breathe 3.2s steps(4) infinite alternate}',
      '.ko-eye-l{left:5%;top:72%}.ko-eye-r{right:6%;top:22%;width:36px;height:20px}',
      '.ko-rays{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:var(--ko-ray,0);background:repeating-linear-gradient(104deg,transparent 0 6%,rgba(190,240,255,.11) 6% 8%,transparent 8% 15%)}',
      '.ko-snow{position:absolute;left:0;right:0;top:-100%;height:200%;pointer-events:none;z-index:2;opacity:var(--ko-snow,0);background-size:128px 128px;background-repeat:repeat;animation:ko-fall 18s linear infinite;will-change:transform}',
      '.ko-bubbles{position:absolute;left:0;right:0;top:0;height:200%;pointer-events:none;z-index:2;opacity:var(--ko-bubble,0);background-size:128px 128px;background-repeat:repeat;animation:ko-rise 14s linear infinite;will-change:transform}',
      '.ko-glow{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:var(--ko-glow,0);background-size:96px 96px;background-repeat:repeat;animation:ko-glow 4s steps(4) infinite alternate}',
      '.ko-sonar{position:absolute;right:4%;bottom:16%;width:18px;height:18px;pointer-events:none;z-index:2;opacity:var(--ko-sonar,0)}',
      '.ko-sonar::before,.ko-sonar::after{content:\'\';position:absolute;left:0;top:0;width:18px;height:18px;border:2px solid #8ff0d8;border-radius:0;animation:ko-ping 3s steps(6) infinite}',
      '.ko-sonar::after{animation-delay:1.5s}',
      /* stage: top bar, ruler, center card, gear, drawer */
      '.ko-panel{position:absolute;inset:0;z-index:3;pointer-events:none}',
      '.ko-topbar{position:absolute;left:0;right:0;top:calc(var(--ko-hud-bottom,0px) + 6px);z-index:5;display:flex;flex-direction:column;gap:3px;padding:0 max(10px,env(safe-area-inset-right)) 0 max(10px,env(safe-area-inset-left));pointer-events:none}',
      '.ko-topbar-main{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:6px;pointer-events:none}',
      '.ko-top-left,.ko-top-right{display:flex;align-items:center;gap:4px;flex-wrap:wrap;pointer-events:auto;min-width:0}',
      '.ko-top-right{justify-content:flex-end}.ko-top-center{display:flex;justify-content:center;pointer-events:auto}',
      '.ko-chipbox{display:inline-flex;align-items:center;gap:4px;padding:3px 6px;border:2px solid #1b4a63;border-radius:4px;background:#041826e6;color:#eaf7ff;font-size:11px;line-height:14px;white-space:nowrap;box-shadow:2px 2px 0 #001018}',
      '.ko-chip-label{color:#8fb8cf;font-size:9px;letter-spacing:1px}',
      '.ko-score-value{font-size:13px;color:#fff}',
      '.ko-progress{font-size:10px;letter-spacing:.5px}',
      '.ko-progress-center{font-size:10px;letter-spacing:.5px}',
      '.ko-gem-icon{color:#8ff0d8;font-size:11px}',
      '.ko-purse-value{font-size:12px;color:#fff}',
      '.ko-btn{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:4px 10px;border:2px solid #2f6ea8;border-radius:4px;background:#082a42;color:#eaf7ff;font:inherit;font-size:11px;font-weight:700;letter-spacing:.5px;cursor:pointer;box-shadow:2px 2px 0 #001018;touch-action:manipulation}',
      '.ko-btn:hover{border-color:#7fe7ff;background:#0b3a58}',
      '.ko-btn:focus-visible{outline:2px solid #ffe89a;outline-offset:2px}',
      '.ko-btn.ko-primary{border-color:#ffb3f2;background:#ff4fd8;color:#21001c;text-shadow:none}',
      '.ko-btn.ko-primary:hover{background:#ff7ae3}',
      '.ko-btn.ko-quit{border-color:#a94a5a;background:#3a1020;color:#ffd7dc}',
      '.ko-btn.ko-icon-btn{min-width:32px;padding:2px 6px;font-size:14px}',
      '.ko-sound[data-on="false"]{opacity:.65}',
      '.ko-overlay{--ko-ruler-w:72px}',
      '.ko-level-row{display:flex;align-items:center;gap:6px;width:100%;font-size:9px;line-height:12px;color:#bfe6f7;pointer-events:none;padding:0 calc(var(--ko-ruler-w,72px) + 8px) 0 2px;min-width:0}',
      '.ko-lv{flex:0 0 auto;color:#ffe89a;font-size:10px;white-space:nowrap}',
      '.ko-kpbar{flex:1 1 auto;min-width:60px;height:7px;border:1px solid #2f6ea8;background:#02131f;overflow:hidden}',
      '.ko-kpfill{display:block;height:100%;width:0;background:#7fe7ff}',
      '.ko-kpfrac{flex:0 0 auto;white-space:nowrap;font-variant-numeric:tabular-nums}',
      /* depth ruler: right edge, ticks every 50 m, labels every 100 m */
      '.ko-ruler{position:absolute;right:max(6px,env(safe-area-inset-right));top:var(--ko-ruler-top,120px);bottom:max(10px,env(safe-area-inset-bottom));width:var(--ko-ruler-w,72px);z-index:4;pointer-events:none;overflow:hidden;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}',
      '.ko-ruler-line{position:absolute;right:8px;top:0;bottom:0;width:2px;background:#9fc4e0;opacity:.8}',
      '.ko-ruler-tick{position:absolute;right:8px;top:0;width:4px;height:1px;background:#9fc4e0;opacity:.55;transform:translateY(-50%)}',
      '.ko-ruler-tick.ko-major{width:7px;opacity:.85}',
      '.ko-ruler-label{position:absolute;right:18px;top:0;transform:translateY(-50%);background:#04121fe6;color:#fff;font-size:clamp(8px,1.2vh,11px);line-height:1.2;padding:1px 5px;border-radius:4px;white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:700;letter-spacing:.2px;pointer-events:none}',
      '.ko-ruler-marker{position:absolute;right:0;top:0;transform:translateY(-50%);display:flex;align-items:center;gap:2px;transition:transform .55s cubic-bezier(.2,.7,.2,1);z-index:2}',
      '.ko-ruler-flag{display:block;width:12px;height:14px;background:#ff4fd8;clip-path:polygon(0 0,100% 50%,0 100%)}',
      '.ko-ruler-current{display:block;background:#04121f;border:2px solid #ff4fd8;color:#ff7adf;font-size:clamp(8px,1.1vh,10px);line-height:1.2;padding:1px 4px;border-radius:4px;white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:700}',
      'body.reduced-motion .ko-ruler-marker,body.motion-off .ko-ruler-marker{transition:none}',
      /* center prompt card */
      '.ko-center{position:absolute;left:max(54px,env(safe-area-inset-left));right:78px;top:var(--ko-ruler-top,120px);bottom:max(10px,env(safe-area-inset-bottom));z-index:4;display:flex;align-items:center;justify-content:center;pointer-events:none;overflow:hidden;overflow:clip}',
      '.ko-card{pointer-events:auto;width:min(620px,100%);max-height:calc(100dvh - var(--ko-ruler-top,120px) - max(12px,env(safe-area-inset-bottom)));overflow:auto;padding:12px 14px;border:3px solid #1b4a63;border-radius:6px;background:#04121fee;color:#eaf7ff;box-shadow:4px 4px 0 #001018;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;transition:opacity .22s ease,transform .22s ease}',
      '.ko-card.ko-leaving{opacity:0;transform:translateY(10px);pointer-events:none}',
      '.ko-tight .ko-card{padding:7px 10px}',
      '.ko-tight .ko-prompt{font-size:clamp(15px,2.4vh,21px);line-height:1.15;margin-bottom:3px}',
      '.ko-tight .ko-weirder,.ko-tight .ko-hint{font-size:9px;margin:2px 0}',
      '.ko-tight .ko-start-wrap{margin-top:4px;gap:2px}',
      '.ko-tight .ko-clock-hint{display:none}',
      '.ko-tight .ko-title{font-size:12px;margin:0 0 2px}',
      '.ko-tight .ko-summary-depth{font-size:34px;line-height:1;margin:0 0 2px}',
      '.ko-tight .ko-rewards{margin:2px 0 3px;gap:4px}',
      '.ko-tight .ko-reward{font-size:9px;padding:1px 4px}',
      '.ko-tight .ko-summary-list{max-height:clamp(56px,18vh,140px);margin:2px 0;gap:2px}',
      '.ko-tight .ko-summary-row{padding:1px 4px;font-size:10px}',
      '.ko-tight .ko-end-buttons{margin-top:3px;gap:5px}',
      '.ko-tight .ko-end-buttons .ko-btn{min-height:28px;padding:3px 10px;font-size:11px}',
      '.ko-title{margin:0 0 4px;font-size:16px;line-height:1.2;color:#fff}',
      '.ko-sub{margin:0 0 6px;font-size:11px;line-height:1.35;color:#bfe6f7}',
      '.ko-diff{font-size:10px;letter-spacing:1.6px;color:#ffe89a;margin:0 0 4px}',
      '.ko-prompt{font-size:clamp(18px,2.8vh,26px);line-height:1.25;margin:0 0 6px;color:#fff;font-weight:700}',
      '.ko-weirder{margin:0 0 3px;font-size:10px;color:#9fc4e0;line-height:1.3}',
      '.ko-hint{margin:0 0 8px;font-size:11px;color:#8ff0d8;line-height:1.3}',
      '.ko-error{margin:4px 0 0;color:#ff6b7d;font-weight:700;font-size:12px;line-height:1.3}',
      '.ko-error[hidden]{display:none}',
      '.ko-levelup{margin:4px 0;color:#ffe89a;font-size:11px;font-weight:700}',
      '.ko-start-wrap{display:flex;flex-direction:column;align-items:center;gap:5px;margin-top:8px}',
      '.ko-start{min-height:44px;padding:8px 18px;font-size:14px;letter-spacing:1px}',
      '.ko-clock-hint{margin:0;font-size:9px;color:#9fc4e0;text-align:center}',
      '.ko-row{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;margin-top:6px}',
      '.ko-form{margin:0}',
      '.ko-input-row{flex-wrap:nowrap}',
      '.ko-clock{position:relative;flex:none;width:46px;height:46px;border:2px solid #1b4a63;border-radius:50%;background:#02131f}',
      '.ko-clock-seg{position:absolute;left:50%;top:50%;width:3px;height:6px;margin-left:-1.5px;margin-top:-3px;background:#234b5f}',
      '.ko-clock-seg.ko-on{background:#ff7ae3}',
      '.ko-clock-num{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;color:#fff;font-variant-numeric:tabular-nums}',
      '.ko-input{flex:1;min-width:80px;min-height:36px;padding:5px 8px;border:2px solid #2f6ea8;border-radius:4px;background:#04121f;color:#eaf7ff;font:inherit;font-size:13px}',
      '.ko-input:focus-visible{border-color:#ffe89a;outline:none}',
      '.ko-input::placeholder{color:#7da7bf;opacity:1}',
      '.ko-soft{font-size:10px;color:#9fc4e0;line-height:1.35}',
      '.ko-entry-head{display:flex;align-items:center;gap:10px;margin-bottom:4px}',
      '.ko-avatar-wrap{display:flex;align-items:center;justify-content:center;flex:none}',
      '.ko-avatar{display:block;image-rendering:pixelated;width:auto;height:auto;max-width:100%}',
      '.ko-entry-titles{min-width:0}',
      '.ko-stats{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}',
      '.ko-stat{display:flex;flex-direction:column;gap:1px;padding:4px 6px;border:2px solid #164a6b;background:#061a2b;min-width:76px}',
      '.ko-stat-label{font-size:8px;color:#9fc4e0;text-transform:uppercase;letter-spacing:.5px}',
      '.ko-stat-value{font-size:12px;color:#fff}',
      '.ko-entry-row{margin-top:6px}',
      /* end summary */
      '.ko-end{width:min(680px,100%)}',
      '.ko-summary-depth{font-size:clamp(30px,7vh,54px);line-height:1.05;font-weight:800;color:#fff;margin:2px 0 4px;font-variant-numeric:tabular-nums}',
      '.ko-rewards{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}',
      '.ko-reward{padding:2px 6px;border:2px solid #1b4a63;background:#061a2b;color:#ffe89a;font-size:11px}',
      '.ko-summary-list{display:flex;flex-direction:column;gap:3px;margin:6px 0;max-height:38vh;overflow:auto}',
      '.ko-summary-row{display:flex;align-items:center;gap:5px;padding:3px 5px;border:1px solid #164a6b;background:#061a2b;font-size:10px;line-height:1.3}',
      '.ko-summary-prompt{flex:1;min-width:0;color:#dff3ff}',
      '.ko-summary-arrow{color:#7da7bf}',
      '.ko-summary-answer{color:#8ff0d8;max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ko-summary-meta{color:#ffe89a;white-space:nowrap}',
      '.ko-end-buttons{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:8px}',
      '.ko-end-buttons .ko-btn{min-height:38px;padding:6px 14px;font-size:12px}',
      /* gear + drawer (folded-away shelf, level, reqs, skins) */
      '.ko-gear-btn{position:absolute;left:max(8px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));z-index:6;pointer-events:auto;width:34px;height:38px;padding:0;font-size:16px;background:#041826e6}',
      '.ko-drawer{position:absolute;left:max(8px,env(safe-area-inset-left));top:var(--ko-ruler-top,120px);bottom:max(10px,env(safe-area-inset-bottom));width:min(430px,calc(100vw - 86px));z-index:7;overflow:auto;pointer-events:auto;background:#04121ff7;border:3px solid #1b4a63;border-radius:6px;padding:8px 10px;color:#eaf7ff;font:11px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;box-shadow:4px 4px 0 #001018}',
      '.ko-drawer[hidden]{display:none}',
      '.ko-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:6px}',
      '.ko-krill-row{display:flex;align-items:center;gap:8px;margin:4px 0}',
      '.ko-krill-text{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.ko-level{display:flex;flex-direction:column;gap:3px;padding:5px 6px;border:2px solid #164a6b;background:#061a2b;margin:5px 0}',
      '.ko-level .ko-kpbar{width:100%;max-width:none}',
      '.ko-level-name{color:#ffe89a;font-size:12px}',
      '.ko-kp{font-size:10px;color:#bfe6f7}',
      '.ko-buffs{font-size:9px;color:#8ff0d8}',
      '.ko-reqs{margin:5px 0}',
      '.ko-reqs-title{margin:4px 0 3px;font-size:11px;color:#ffe89a;letter-spacing:.3px}',
      '.ko-req-list{display:flex;flex-direction:column;gap:2px}',
      '.ko-req{font-size:9px;line-height:1.3;padding:2px 4px;border:1px solid #12364f;background:#041826;color:#bfe6f7}',
      '.ko-req[data-current="true"]{border-color:#ffe89a;color:#fff}',
      '.ko-req[data-done="true"]{opacity:.75}',
      '.ko-shelf{margin:5px 0}',
      '.ko-slot{display:flex;align-items:center;gap:4px;padding:2px 4px;border:1px solid #12364f;background:#041826;margin-bottom:2px;font-size:9px}',
      '.ko-slot[data-done="true"]{opacity:.7}',
      '.ko-slot-prompt{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ko-slot-state{color:#8ff0d8}',
      '.ko-chip{display:inline-block;font-style:normal;font-size:8px;line-height:11px;padding:0 3px;border:1px solid #2f6ea8;border-radius:2px;background:#061a2b;color:#bfe6f7;white-space:nowrap}',
      '.ko-shop{margin:5px 0}',
      '.ko-skins{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:5px;margin:4px 0}',
      '.ko-skin-card{display:flex;flex-direction:column;align-items:center;gap:3px;padding:5px 4px;border:2px solid #164a6b;background:#061a2b}',
      '.ko-skin-card[data-worn="true"]{border-color:#ffe89a;background:#0d2338}',
      '.ko-skin-card[data-owned="false"]{opacity:.9}',
      '.ko-skin-face{display:flex;align-items:center;justify-content:center;min-height:34px}',
      '.ko-skin-name{font-size:9px;text-align:center}',
      '.ko-skin-state{font-size:8px;color:#8ff0d8;text-align:center}',
      '.ko-skin-card .ko-btn{width:100%;font-size:9px;min-height:26px;padding:2px 4px}',
      '.ko-toast{position:absolute;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:8;background:#04121f;border:2px solid #ffe89a;color:#ffe89a;padding:4px 8px;font-size:10px;pointer-events:none;opacity:0;transition:opacity .2s}',
      '.ko-toast.ko-show{opacity:1}',
      'body.reduced-motion .ko-toast,body.motion-off .ko-toast{transition:none}',
      /* answer pills in the water */
      '.ko-pills{position:absolute;inset:0;pointer-events:none;z-index:2}',
      '.ko-pill{position:absolute;left:6%;transform:translateY(-50%);display:flex;align-items:center;gap:4px;transition:top .6s cubic-bezier(.2,.7,.2,1)}',
      '.ko-pill-blob{display:block;width:14px;height:14px;background:#ff4fd8;border:2px solid #ffb3f2;border-radius:0;box-shadow:2px 2px 0 #001018;image-rendering:pixelated}',
      '.ko-pill-label{background:#04121f;color:#fff;border:1px solid #9fc4e0;font-size:10px;line-height:14px;padding:0 4px;white-space:nowrap;max-width:160px;overflow:hidden;text-overflow:ellipsis}',
      '.ko-prev-label{position:absolute;left:6%;transform:none;color:#9fc4e0;font-size:9px;letter-spacing:1px;background:#04121fcc;padding:1px 3px;border:1px solid #1b4a63;white-space:nowrap;transition:top .6s cubic-bezier(.2,.7,.2,1)}',
      /* motion: cheap transform animations only, off for reduced motion/effects off */
      '@keyframes ko-swim{from{transform:translateX(-12px) translateY(-3px)}to{transform:translateX(18px) translateY(3px)}}',
      '@keyframes ko-bob{from{transform:translateY(-6px)}to{transform:translateY(8px)}}',
      '@keyframes ko-sway{from{transform:translateX(-6px) translateY(-4px)}to{transform:translateX(8px) translateY(4px)}}',
      '@keyframes ko-cross{from{transform:translateX(-4vw)}to{transform:translateX(12vw)}}',
      '@keyframes ko-breathe{from{opacity:.65}to{opacity:1}}',
      '@keyframes ko-fall{from{transform:translateY(0)}to{transform:translateY(50%)}}',
      '@keyframes ko-rise{from{transform:translateY(0)}to{transform:translateY(-50%)}}',
      '@keyframes ko-glow{from{opacity:.65}to{opacity:1}}',
      '@keyframes ko-ping{0%{transform:scale(.35);opacity:.85}100%{transform:scale(5.5);opacity:0}}',
      '@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-boat{animation:ko-bob 6s steps(8) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-buoy{animation:ko-bob 5s steps(6) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fish{animation:ko-swim 7s steps(8) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fish2{animation:ko-swim 9s steps(10) infinite alternate-reverse}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-jelly,body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-jelly2,body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-jelly3{animation:ko-bob 6s steps(7) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-angler,body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-squid{animation:ko-sway 7s steps(8) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-whale{animation:ko-cross 26s steps(20) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-eye{animation:ko-breathe 3.2s steps(4) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-snow{animation:ko-fall 18s linear infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-bubbles{animation:ko-rise 14s linear infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-glow{animation:ko-glow 4s steps(4) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-sonar::before,body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-sonar::after{animation:ko-ping 3s steps(6) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-band{transition:background-color .55s linear}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-world{transition:transform .7s cubic-bezier(.2,.7,.2,1)}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-ruler-marker{transition:transform .55s cubic-bezier(.2,.7,.2,1)}}',
      '@media (prefers-reduced-motion: reduce){.ko-world,.ko-ruler-marker,.ko-band{transition:none}.ko-boat,.ko-buoy,.ko-fish,.ko-fish2,.ko-jelly,.ko-jelly2,.ko-jelly3,.ko-angler,.ko-squid,.ko-whale,.ko-eye,.ko-snow,.ko-bubbles,.ko-glow,.ko-sonar::before,.ko-sonar::after{animation:none}.ko-whale{left:4%}}',
      '@media (max-width: 620px){.ko-overlay{--ko-ruler-w:60px}.ko-center{left:max(46px,env(safe-area-inset-left));right:66px}.ko-ruler{width:60px}.ko-ruler-label{right:16px}.ko-topbar-main{grid-template-columns:auto 1fr auto;gap:6px}.ko-chipbox{padding:4px 7px;font-size:10px}.ko-prompt{font-size:17px}}',
      '@media (max-height: 480px){.ko-card{padding:6px 8px}.ko-weirder{display:none}.ko-prompt{font-size:15px}.ko-summary-list{max-height:26vh}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  const made = typeof module === 'object' && module.exports ? null : build();
  if (typeof module === 'object' && module.exports) module.exports = { build: build };
  else root.BOKrillionOceanUI = made;
})(typeof globalThis === 'undefined' ? this : globalThis);
