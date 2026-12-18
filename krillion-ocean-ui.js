/* In the Ocean: a krill dive through a shelf of sea prompts a day, with the
   Krillion's permanent level (KP, buffs and the full requirements table).
   This file only draws and clicks.  Every rule (what counts as right, what it
   pays, how often) lives in krillion-ocean.js, and every write goes through
   BOApp.krillionDive, the only thing here allowed to touch the save. */
(function (root) {
  'use strict';
  const build = function () {
    const KO = root.BOKrillionOcean;
    if (!KO) return null;

    const T = {
      'en-US': {
        title: 'In the Ocean', sub: 'A new shelf of prompts every day. The rarer your answer, the deeper you go.',
        close: 'Close', dive: 'Start the dive', resume: 'Keep diving', again: 'Back to the shelf',
        right: 'Right!', wrong: 'Not in these waters.', missed: 'Too slow.',
        answer: 'Your answer', submit: 'Answer',
        xp: 'XP', gems: 'Ocean Gems', best: 'Best depth', today: 'Today',
        depthBonus: 'Depth bonus', total: 'Dive complete', saved: 'Saved to your profile',
        closed: 'All of today\u2019s prompts dived. Come back tomorrow for a new sea.',
        unlimited: 'Free practice · no timer, no XP, no gems',
        unlimitedStart: 'Dive without limits', finished: 'Practice over', shop: 'Krill skins',
        shopTitle: 'Krill skins · pay with Ocean Gems', equipped: 'Wearing it',
        buy: 'Buy', wear: 'Wear', cant: 'not enough gems',
        dived: 'dived', of: 'of', locked: 'missed', noHost: 'The dive is resting. Reload the page and try again.',
        writeFail: 'The sea would not take that answer. Try again.',
        newDay: 'A new day has risen. Today\u2019s sea is on the shelf.',
        timer: 'Time left', krillion: '1 in a Krillion answers',
        rarity: { common: 'Plankton', uncommon: 'Tide', schoolar: 'Scholar', rare: 'Rare', legendary: 'Deep Cut', krillion: '1 in a Krillion' },
        levelTag: 'Krillion Lv {n}', levelLabel: 'Level', kp: 'KP',
        progress: '{a} / {b} KP to Lv {n}', maxLevel: 'Max level', kpTotal: '{n} KP',
        buffs: 'Active buffs',
        buffRate: '+{p}% XP · +{p}% Gems', buffClock: '{n} s clock', buffDepth: 'Depth bonus ×2',
        buffPrompts: '{n} prompts a day', buffPrime: 'Krillion Prime skin free',
        reqTitle: 'Krillion levels · cost and buffs', reqCost: '{n} KP',
        reqBase: '25 s clock · 7 prompts a day', reqHere: 'you are here',
        rateBuff: '+5% XP · +5% Gems', timer27: '27 s clock', depth2: 'Depth bonus ×2',
        prompts8: '8 prompts a day', timer30: '30 s clock', prompts9: '9 prompts a day',
        prime: 'Krillion Prime skin free',
        levelUp: 'Krillion rises to Lv {n}!', unlocked: 'Unlocked: {what}', skinPrime: 'Krillion Prime'
      },
      es: {
        title: 'En el Océano', sub: 'Un estante nuevo de preguntas cada día. Cuanto más rara sea tu respuesta, más hondo llegas.',
        close: 'Cerrar', dive: 'Empezar la inmersión', resume: 'Seguir buceando', again: 'Volver al estante',
        right: '¡Correcto!', wrong: 'No está en estas aguas.', missed: 'Demasiado lento.',
        answer: 'Tu respuesta', submit: 'Responder',
        xp: 'XP', gems: 'Gemas del Océano', best: 'Récord de profundidad', today: 'Hoy',
        depthBonus: 'Bonus por profundidad', total: 'Inmersión completada', saved: 'Guardado en tu perfil',
        closed: 'Has buceado todas las preguntas de hoy. Vuelve mañana a un mar nuevo.',
        unlimited: 'Práctica libre · sin reloj, sin XP, sin gemas',
        unlimitedStart: 'Bucear sin límites', finished: 'Práctica terminada', shop: 'Pieles de krill',
        shopTitle: 'Pieles de krill · paga con Gemas del Océano', equipped: 'Puesto',
        buy: 'Comprar', wear: 'Ponerse', cant: 'no tienes suficientes gemas',
        dived: 'inmersiones', of: 'de', locked: 'fallada', noHost: 'La inmersión está descansando. Recarga la página e inténtalo otra vez.',
        writeFail: 'El mar no aceptó esa respuesta. Inténtalo otra vez.',
        newDay: 'Ha amanecido un día nuevo. El mar de hoy está en el estante.',
        timer: 'Tiempo restante', krillion: 'Respuestas 1 in a Krillion',
        rarity: { common: 'Plankton', uncommon: 'Tide', schoolar: 'Scholar', rare: 'Rare', legendary: 'Deep Cut', krillion: '1 in a Krillion' },
        levelTag: 'Krillion Lv {n}', levelLabel: 'Nivel', kp: 'KP',
        progress: '{a} / {b} KP para Lv {n}', maxLevel: 'Nivel máximo', kpTotal: '{n} KP',
        buffs: 'Ventajas activas',
        buffRate: '+{p}% XP · +{p}% Gemas', buffClock: '{n} s de reloj', buffDepth: 'Bonus de profundidad ×2',
        buffPrompts: '{n} preguntas al día', buffPrime: 'Piel Krillion Prime gratis',
        reqTitle: 'Niveles del Krillion · coste y ventajas', reqCost: '{n} KP',
        reqBase: 'Reloj de 25 s · 7 preguntas al día', reqHere: 'estás aquí',
        rateBuff: '+5% XP · +5% Gemas', timer27: 'Reloj de 27 s', depth2: 'Bonus de profundidad ×2',
        prompts8: '8 preguntas al día', timer30: 'Reloj de 30 s', prompts9: '9 preguntas al día',
        prime: 'Piel Krillion Prime gratis',
        levelUp: '¡Krillion sube a Lv {n}!', unlocked: 'Desbloqueado: {what}', skinPrime: 'Krillion Prime'
      },
      fr: {
        title: 'Dans l’Océan', sub: 'Une nouvelle étagère de questions chaque jour. Plus ta réponse est rare, plus tu descends.',
        close: 'Fermer', dive: 'Commencer la plongée', resume: 'Continuer à plonger', again: 'Retour à l’étagère',
        right: 'Bravo !', wrong: 'Pas dans ces eaux.', missed: 'Trop lent.',
        answer: 'Ta réponse', submit: 'Répondre',
        xp: 'XP', gems: 'Gemmes de l’Océan', best: 'Meilleure profondeur', today: 'Aujourd’hui',
        depthBonus: 'Bonus de profondeur', total: 'Plongée terminée', saved: 'Sauvegardé dans ton profil',
        closed: 'Toutes les questions du jour sont plongées. Reviens demain pour une mer nouvelle.',
        unlimited: 'Entraînement libre · sans chrono, sans XP, sans gemmes',
        unlimitedStart: 'Plonger sans limites', finished: 'Entraînement fini', shop: 'Peaux de krill',
        shopTitle: 'Peaux de krill · paie en Gemmes de l’Océan', equipped: 'Porté',
        buy: 'Acheter', wear: 'Porter', cant: 'pas assez de gemmes',
        dived: 'plongées', of: 'sur', locked: 'ratée', noHost: 'La plongée se repose. Recharge la page et réessaie.',
        writeFail: 'La mer n’a pas pris cette réponse. Réessaie.',
        newDay: 'Un nouveau jour s’est levé. La mer du jour est sur l’étagère.',
        timer: 'Temps restant', krillion: 'Réponses 1 in a Krillion',
        rarity: { common: 'Plankton', uncommon: 'Tide', schoolar: 'Scholar', rare: 'Rare', legendary: 'Deep Cut', krillion: '1 in a Krillion' },
        levelTag: 'Krillion Lv {n}', levelLabel: 'Niveau', kp: 'KP',
        progress: '{a} / {b} KP jusqu’au Lv {n}', maxLevel: 'Niveau max', kpTotal: '{n} KP',
        buffs: 'Bonus actifs',
        buffRate: '+{p}% XP · +{p}% Gemmes', buffClock: '{n} s de chrono', buffDepth: 'Bonus de profondeur ×2',
        buffPrompts: '{n} questions par jour', buffPrime: 'Peau Krillion Prime offerte',
        reqTitle: 'Niveaux du Krillion · coût et bonus', reqCost: '{n} KP',
        reqBase: 'Chrono de 25 s · 7 questions par jour', reqHere: 'tu es ici',
        rateBuff: '+5% XP · +5% Gemmes', timer27: 'Chrono de 27 s', depth2: 'Bonus de profondeur ×2',
        prompts8: '8 questions par jour', timer30: 'Chrono de 30 s', prompts9: '9 questions par jour',
        prime: 'Peau Krillion Prime offerte',
        levelUp: 'Krillion monte au Lv {n} !', unlocked: 'Débloqué : {what}', skinPrime: 'Krillion Prime'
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
    /* One sentence with numbers in it, in the panel's own tongue. */
    const tf = (k, vars) => String(t(k)).replace(/\{(\w+)\}/g, (m, n) => (vars && vars[n] !== undefined ? String(vars[n]) : m));
    /* The rarity name is Dani's, one word in every tongue, and lives in the
       rules table (KO.RARITIES); the panel only falls back to its own copy. */
    const rarityName = (key) => {
      if (KO.RARITIES[key] && KO.RARITIES[key].name) return KO.RARITIES[key].name;
      const pack = T[lang()] || T['en-US'];
      return (pack.rarity && pack.rarity[key]) || T['en-US'].rarity[key] || String(key);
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

    let overlay = null, panel = null, mode = 'shelf', timer = null, ticker = null;
    let current = null, free = false, freeDepth = 0, queue = [], at = 0, feed = null, closing = null, oops = null;
    let clockPrompt = null, clockEnd = 0, clockTotal = KO.TIMER_MS;
    let levelNote = null;

    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text !== undefined) n.textContent = text;
      return n;
    };
    const stopClock = () => {
      if (timer !== null) { clearTimeout(timer); timer = null; }
      if (ticker !== null) { clearInterval(ticker); ticker = null; }
      clockPrompt = null; clockEnd = 0;
    };
    const dispose = () => {
      stopClock();
      if (overlay) { overlay.remove(); overlay = null; panel = null; }
      current = null; feed = null; closing = null; free = false; freeDepth = 0; levelNote = null;
    };
    const onKey = (e) => { if (e.key === 'Escape') dispose(); };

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
          for (let y = 0; y < KO.SPRITE.crown.length; y += 1) {
            const line = KO.SPRITE.crown[y];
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

    function chip(rarity) {
      const node = el('i', 'ko-chip ko-r-' + rarity, rarityName(rarity));
      node.dataset.rarity = rarity;
      return node;
    }

    /* --- the Krillion level: what it pays now and what each level costs --- */
    const skinName = (id) => {
      const sk = KO.skinById(id);
      return sk ? (sk.name[short()] || sk.name.en) : String(id);
    };
    const buffText = (key) => {
      if (key === 'rate') return tf('buffRate', { p: 5 });
      if (key === 'timer27') return tf('buffClock', { n: 27 });
      if (key === 'depth2') return t('buffDepth');
      if (key === 'prompts8') return tf('buffPrompts', { n: 8 });
      if (key === 'timer30') return tf('buffClock', { n: 30 });
      if (key === 'prompts9') return tf('buffPrompts', { n: 9 });
      if (key === 'prime') return t('buffPrime');
      return String(key);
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
    /* The level is permanent: what the krill holds right now, in words. */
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
    /* Every level, its cost in KP and its buff, with the player's place marked:
       the counter towards the next level starts again at 0 on each level-up. */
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

    /* --- the shelf: today's prompts, the gauge, the doors ------------------ */
    function shelfView(body, st, done) {
      const head = el('div', 'ko-head');
      head.appendChild(el('h3', 'ko-title', t('title')));
      head.appendChild(el('p', 'ko-sub', t('sub')));
      body.appendChild(head);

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
        kpfill.style.width = (100 * Math.max(0, Math.min(1, st.next.have / Math.max(1, st.next.span)))).toFixed(1) + '%';
        kpbar.appendChild(kpfill);
        lv.appendChild(kpbar);
      } else {
        lv.appendChild(el('span', 'ko-kp', t('maxLevel') + ' · ' + tf('kpTotal', { n: num(st.kp) })));
      }
      const act = activeBuffs(st);
      if (act.length) lv.appendChild(el('span', 'ko-buffs', t('buffs') + ': ' + act.join(' · ')));
      body.appendChild(lv);

      const krill = el('div', 'ko-krill');
      krill.dataset.ko = 'avatar';
      paintKrill(krill, 5);
      const skin = KO.skinById(st.skins.equipped);
      krill.appendChild(el('span', 'ko-skin', skin ? (skin.name[short()] || skin.name.en) : ''));
      body.appendChild(krill);

      const gauge = el('div', 'ko-gauge');
      gauge.dataset.ko = 'gauge';
      gauge.style.setProperty('--ko-depth', String(Math.max(0, Math.min(1, st.depth / KO.RARITIES.krillion.m))));
      gauge.appendChild(el('b', 'ko-depth', num(st.depth) + ' m'));
      gauge.appendChild(el('span', 'ko-best', t('best') + ' · ' + num(st.lifetime.best) + ' m'));
      body.appendChild(gauge);

      const purse = el('div', 'ko-purse');
      purse.dataset.ko = 'purse';
      purse.appendChild(el('b', 'ko-gem-n', num(st.gems)));
      purse.appendChild(el('span', 'ko-gem-l', t('gems')));
      purse.appendChild(el('span', 'ko-xp', t('today') + ' · ' + num(st.xp) + ' ' + t('xp')));
      body.appendChild(purse);

      const list = el('div', 'ko-shelf');
      list.dataset.ko = 'shelf';
      for (const prompt of st.prompts) {
        const rec = done[prompt.id] || null;
        const row = el('div', 'ko-slot');
        row.dataset.ko = 'slot';
        row.dataset.prompt = prompt.id;
        row.dataset.done = rec ? 'true' : 'false';
        row.dataset.right = rec && rec.correct === true ? 'true' : 'false';
        row.appendChild(chip(prompt.rarity));
        row.appendChild(el('span', 'ko-m', num(KO.RARITIES[prompt.rarity].m) + ' m'));
        row.appendChild(el('span', 'ko-line', KO.label(prompt, short())));
        if (rec) row.appendChild(el('span', 'ko-tick', rec.correct === true ? '+' + num(rec.xp) + ' ' + t('xp') : t('locked')));
        list.appendChild(row);
      }
      body.appendChild(list);

      body.appendChild(el('p', 'ko-count', num(st.answered) + ' ' + t('dived') + ' ' + t('of') + ' ' + num(st.dayPrompts)));

      const actions = el('div', 'ko-actions');
      if (st.remaining > 0) {
        const go = el('button', 'ko-btn ko-primary', st.answered > 0 ? t('resume') : t('dive'));
        go.type = 'button';
        go.dataset.ko = 'start';
        go.addEventListener('click', startDay);
        actions.appendChild(go);
      } else {
        body.appendChild(el('p', 'ko-note', t('closed')));
      }
      const free2 = el('button', 'ko-btn', t('unlimitedStart'));
      free2.type = 'button';
      free2.dataset.ko = 'free';
      free2.addEventListener('click', startFree);
      actions.appendChild(free2);
      const shop2 = el('button', 'ko-btn', t('shop'));
      shop2.type = 'button';
      shop2.dataset.ko = 'shop';
      shop2.addEventListener('click', () => { mode = 'shop'; paint(); });
      actions.appendChild(shop2);
      body.appendChild(actions);
      body.appendChild(el('p', 'ko-note ko-soft', t('unlimited')));
      if (!host()) body.appendChild(el('p', 'ko-note ko-warn', t('noHost')));
      reqView(body, st);
    }

    /* --- one prompt, one clock, one answer -------------------------------- */
    function askView(body) {
      if (!current) { mode = 'shelf'; paint(); return; }
      const wrap = el('div', 'ko-ask');
      wrap.dataset.ko = 'ask';
      wrap.dataset.mode = free ? 'free' : 'daily';
      wrap.dataset.prompt = current.id;
      const st = statusNow();
      const dayCount = st && st.dayPrompts ? st.dayPrompts : KO.DAY_PROMPTS;
      const timerMs = st && st.timerMs ? st.timerMs : KO.TIMER_MS;
      const meta = el('div', 'ko-meta');
      meta.appendChild(chip(current.rarity));
      meta.appendChild(el('span', 'ko-m', num(KO.RARITIES[current.rarity].m) + ' m'));
      if (!free) meta.appendChild(el('span', 'ko-i', num(at) + ' ' + t('of') + ' ' + num(dayCount)));
      if (!free) meta.appendChild(el('span', 'ko-i ko-lv', tf('levelTag', { n: num(st ? st.level : 1) })));
      wrap.appendChild(meta);
      wrap.appendChild(el('p', 'ko-prompt', KO.label(current, short())));

      if (!free) {
        const bar = el('div', 'ko-clock');
        bar.setAttribute('role', 'timer');
        bar.setAttribute('aria-label', t('timer'));
        bar.dataset.ko = 'clock';
        bar.dataset.left = String(Math.round(timerMs / 1000));
        bar.appendChild(el('span', 'ko-clock-fill'));
        wrap.appendChild(bar);
      }

      if (levelNote) {
        const names = (levelNote.unlocked || []).map(skinName);
        const note = el('p', 'ko-note ko-levelup', tf('levelUp', { n: num(levelNote.level) }) + (names.length ? ' · ' + tf('unlocked', { what: names.join(', ') }) : ''));
        note.dataset.ko = 'levelup';
        wrap.appendChild(note);
      }

      if (feed) {
        const line = el('p', 'ko-feed');
        line.dataset.ko = 'feed';
        line.dataset.right = feed.correct === true ? 'true' : 'false';
        line.dataset.rarity = feed.rarity;
        line.textContent = (feed.correct === true ? t('right') : (feed.timedOut ? t('missed') : t('wrong')))
          + ' · ' + rarityName(feed.rarity)
          + (feed.correct === true ? (free ? ' · ' + num(feed.depth || 0) + ' m' : ' · +' + num(feed.xp) + ' ' + t('xp')) : (feed.hint ? ' → ' + feed.hint : ''));
        wrap.appendChild(line);
      }

      const form = document.createElement('form');
      form.className = 'ko-form';
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'ko-input';
      input.name = 'krillion-answer';
      input.autocomplete = 'off';
      input.setAttribute('aria-label', t('answer'));
      input.dataset.ko = 'input';
      const go = el('button', 'ko-btn ko-primary', t('submit'));
      go.type = 'submit';
      go.dataset.ko = 'submit';
      form.appendChild(input);
      form.appendChild(go);
      form.addEventListener('submit', (e) => { e.preventDefault(); submit(input.value); });
      wrap.appendChild(form);

      const out = el('button', 'ko-btn ko-quiet', free ? t('finished') : t('again'));
      out.type = 'button';
      out.dataset.ko = 'leave';
      out.addEventListener('click', () => { stopClock(); current = null; feed = null; levelNote = null; free = false; freeDepth = 0; mode = 'shelf'; paint(); });
      wrap.appendChild(out);
      body.appendChild(wrap);
      setTimeout(() => { try { input.focus(); } catch (_) {} }, 30);
    }

    /* --- the day's totals ------------------------------------------------- */
    function endView(body) {
      const r = closing || {};
      const wrap = el('div', 'ko-end');
      wrap.dataset.ko = 'end';
      const endHead = el('div', 'ko-head');
      endHead.appendChild(el('h3', 'ko-title', t('total')));
      wrap.appendChild(endHead);
      const krill = el('div', 'ko-krill');
      paintKrill(krill, 5);
      wrap.appendChild(krill);
      const rows = [
        [t('today'), '+' + num(Math.max(0, (r.totalXp || 0) - (r.bonus || 0))) + ' ' + t('xp')],
        [t('depthBonus'), '+' + num(r.bonus || 0) + ' ' + t('xp')],
        [t('best'), num(r.bestDepth || 0) + ' m'],
        [t('krillion'), num(r.patch ? r.patch.krillion : 0)],
        [t('gems'), '+' + num(r.gems || 0)],
        [t('levelLabel'), tf('levelTag', { n: num(r.levelAfter || 1) })],
        [t('kp'), tf('kpTotal', { n: num(r.patch ? r.patch.lifetime.kp : 0) })]
      ];
      const list = el('dl', 'ko-totals');
      for (const pair of rows) {
        list.appendChild(el('dt', null, pair[0]));
        list.appendChild(el('dd', null, pair[1]));
      }
      wrap.appendChild(list);
      wrap.appendChild(el('p', 'ko-grand', num(r.totalXp || 0) + ' ' + t('xp')));
      if (r.levelUp) {
        const names = (r.unlocked || []).map(skinName);
        wrap.appendChild(el('p', 'ko-note ko-levelup', tf('levelUp', { n: num(r.levelAfter) }) + (names.length ? ' · ' + tf('unlocked', { what: names.join(', ') }) : '')));
      }
      wrap.appendChild(el('p', 'ko-note ko-soft', t('saved')));
      const back = el('button', 'ko-btn ko-primary', t('again'));
      back.type = 'button';
      back.dataset.ko = 'back';
      back.addEventListener('click', () => { closing = null; feed = null; mode = 'shelf'; paint(); });
      wrap.appendChild(back);
      body.appendChild(wrap);
    }

    /* --- the shop: one krill, many colours -------------------------------- */
    function shopView(body, st) {
      const shopHead = el('div', 'ko-head');
      shopHead.appendChild(el('h3', 'ko-title', t('shopTitle')));
      body.appendChild(shopHead);
      const purse = el('p', 'ko-purse ko-inline');
      purse.dataset.ko = 'purse';
      purse.appendChild(el('b', 'ko-gem-n', num(st.gems)));
      purse.appendChild(el('span', 'ko-gem-l', t('gems')));
      body.appendChild(purse);
      const grid = el('div', 'ko-skins');
      grid.dataset.ko = 'skins';
      for (const skin of KO.SKINS) {
        const owned = st.skins.owned.indexOf(skin.id) >= 0;
        const worn = st.skins.equipped === skin.id;
        const card = el('div', 'ko-skin-card ko-r-' + skin.rarity);
        card.dataset.ko = 'skin';
        card.dataset.skin = skin.id;
        card.dataset.owned = String(owned);
        card.dataset.worn = String(worn);
        card.dataset.price = String(skin.price);
        const box = el('div', 'ko-skin-face');
        paintKrill(box, 3, skin.id);
        card.appendChild(box);
        card.appendChild(el('span', 'ko-skin-name', skin.name[short()] || skin.name.en));
        card.appendChild(chip(skin.rarity));
        if (worn) card.appendChild(el('span', 'ko-skin-state', t('equipped')));
        else if (owned) {
          const wear = el('button', 'ko-btn', t('wear'));
          wear.type = 'button';
          wear.dataset.ko = 'wear';
          wear.dataset.skin = skin.id;
          wear.addEventListener('click', () => act('equip', skin.id));
          card.appendChild(wear);
        } else if (st.gems >= skin.price) {
          const buy = el('button', 'ko-btn ko-primary', t('buy') + ' · ' + num(skin.price));
          buy.type = 'button';
          buy.dataset.ko = 'buy';
          buy.dataset.skin = skin.id;
          buy.addEventListener('click', () => act('buy', skin.id));
          card.appendChild(buy);
        } else {
          card.appendChild(el('span', 'ko-skin-state ko-soft', num(skin.price) + ' · ' + t('cant')));
        }
        grid.appendChild(card);
      }
      body.appendChild(grid);
      const back = el('button', 'ko-btn', t('again'));
      back.type = 'button';
      back.dataset.ko = 'back';
      back.addEventListener('click', () => { mode = 'shelf'; paint(); });
      body.appendChild(back);
    }

    function act(kind, skinId) {
      const h = host();
      if (!h) return;
      try { if (kind === 'buy') h.buy(skinId); else h.equip(skinId); } catch (_) { oops = t('writeFail'); }
      paint();
    }

    /* --- the deeper it goes, the darker and eerier it gets ------------------
       One continuous 0..1 murk over the Krillion's 8000 m: the panel gradient,
       border, backdrop, inset shadow and the two fixed layers (a closing
       vignette and a pair of faint eyes) are all driven from the day's depth.
       Nothing here is measured or per-frame: it repaints only when the panel
       itself repaints, and only the eyes' pseudo-element breathes, and only
       when the player has not asked for reduced motion. */
    const DEEP_STOPS = [
      { at: 0, top: [4, 18, 31], mid: [7, 41, 63], low: [11, 58, 86], bot: [6, 24, 38], line: [47, 110, 168], vig: 0, eye: 0 },
      { at: 0.5, top: [2, 11, 20], mid: [4, 18, 31], low: [6, 32, 46], bot: [2, 10, 18], line: [27, 74, 92], vig: 0.42, eye: 0.28 },
      { at: 1, top: [1, 5, 8], mid: [1, 8, 11], low: [2, 16, 15], bot: [0, 3, 5], line: [13, 48, 56], vig: 0.86, eye: 0.82 }
    ];
    const depthRatio = (d) => Math.max(0, Math.min(1, (Number(d) || 0) / KO.RARITIES.krillion.m));
    const deepMix = (t) => {
      let i = 0;
      while (i < DEEP_STOPS.length - 2 && t > DEEP_STOPS[i + 1].at) i += 1;
      const a = DEEP_STOPS[i], b = DEEP_STOPS[i + 1];
      const u = Math.max(0, Math.min(1, (t - a.at) / (b.at - a.at)));
      const pick = (k) => a[k].map((v, j) => Math.round(v + (b[k][j] - v) * u));
      return { top: pick('top'), mid: pick('mid'), low: pick('low'), bot: pick('bot'), line: pick('line'), vig: a.vig + (b.vig - a.vig) * u, eye: a.eye + (b.eye - a.eye) * u };
    };
    const cssRgb = (c) => 'rgb(' + c.join(',') + ')';
    function applyDepth() {
      if (!overlay || !panel) return;
      const st = statusNow();
      const dayD = st ? st.depth : 0;
      const d = mode === 'end' && closing && typeof closing.depth === 'number' ? closing.depth : free ? Math.max(dayD, freeDepth) : dayD;
      const t = depthRatio(d);
      const c = deepMix(t);
      /* Life and light follow the same 0..1 murk, each on its own ramp, so a
         dive that reaches 5000 m wakes the jellyfish before the angler and
         the abyss keeps the sonar and the squid. No clock, no canvas: only
         custom properties that the stylesheet turns into opacity. */
      const up = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
      const down = (a, b) => 1 - up(a, b);
      const ray = down(0.02, 0.5), fish = down(0.08, 0.42);
      const jelly = Math.min(up(0.18, 0.5), 1 - up(0.78, 0.96));
      const angler = up(0.5, 0.82), squid = up(0.8, 0.96);
      const sonar = up(0.62, 0.92), glow = up(0.55, 0.9);
      const snow = 0.35 + 0.35 * t;
      const whale = 0.5 * Math.min(up(0.12, 0.36), 1 - up(0.55, 0.72));
      const bubble = 0.35 + 0.45 * t;
      overlay.dataset.depth = String(Math.round(d));
      overlay.dataset.murk = t.toFixed(3);
      overlay.classList.toggle('ko-deep', t >= 0.45);
      overlay.classList.toggle('ko-abyss', t >= 0.8);
      overlay.style.setProperty('--ko-vig', c.vig.toFixed(3));
      overlay.style.setProperty('--ko-eye', c.eye.toFixed(3));
      overlay.style.setProperty('--ko-ray', ray.toFixed(3));
      overlay.style.setProperty('--ko-snow', snow.toFixed(3));
      overlay.style.setProperty('--ko-fish', fish.toFixed(3));
      overlay.style.setProperty('--ko-jelly', jelly.toFixed(3));
      overlay.style.setProperty('--ko-angler', angler.toFixed(3));
      overlay.style.setProperty('--ko-squid', squid.toFixed(3));
      overlay.style.setProperty('--ko-glow', glow.toFixed(3));
      overlay.style.setProperty('--ko-sonar', sonar.toFixed(3));
      overlay.style.setProperty('--ko-whale', whale.toFixed(3));
      overlay.style.setProperty('--ko-bubble', bubble.toFixed(3));
      overlay.style.background = 'rgba(' + [Math.round(2 - 2 * t), Math.round(6 - 4 * t), Math.round(14 - 10 * t)].join(',') + ',' + (0.88 + 0.06 * t).toFixed(2) + ')';
      panel.style.background = 'linear-gradient(' + cssRgb(c.top) + ',' + cssRgb(c.mid) + ' 42%,' + cssRgb(c.low) + ' 72%,' + cssRgb(c.bot) + ')';
      panel.style.borderColor = cssRgb(c.line);
      panel.style.boxShadow = '0 16px 50px #000a, inset 0 0 ' + Math.round(28 + 120 * t) + 'px rgba(0,10,7,' + (0.2 + 0.6 * t).toFixed(2) + ')';
    }

    function paint() {
      if (!panel) return;
      const h = host();
      const st = statusNow();
      const shown = st || KO.status(KO.empty(), new Date(), {});
      const done = st ? ledger() : {};
      if (!st && mode !== 'shelf') mode = 'shelf';
      panel.textContent = '';
      const x = el('button', 'ko-x', '×');
      x.type = 'button';
      x.dataset.ko = 'close';
      x.setAttribute('aria-label', t('close'));
      x.addEventListener('click', dispose);
      panel.appendChild(x);
      const body = el('div', 'ko-body');
      panel.appendChild(body);
      if (mode === 'shop') shopView(body, shown);
      else if (mode === 'ask') askView(body);
      else if (mode === 'end') endView(body);
      else shelfView(body, shown, done);
      /* A write the host refused is shown once, in the panel's own words, and
         the slot stays the player's: nothing here fails quietly. */
      if (oops) {
        const warn = el('p', 'ko-note ko-warn', oops);
        body.insertBefore(warn, body.firstChild);
        oops = null;
      }
      applyDepth();
      if (mode === 'ask' && !free) armClock();
    }

    function paintClock() {
      if (!panel) return;
      const bar = panel.querySelector('[data-ko="clock"]');
      if (!bar) return;
      const fill = bar.querySelector('.ko-clock-fill');
      const total = Math.max(1, clockTotal);
      const rest = Math.max(0, clockEnd - Date.now());
      bar.dataset.left = String(Math.ceil(rest / 1000));
      if (fill) fill.style.width = (100 * rest / total).toFixed(2) + '%';
    }

    function armClock() {
      if (!current || free) return;
      /* A repaint of the same prompt (a refused write, say) keeps the clock it
         has: the deadline belongs to the prompt, not to the drawing of it. */
      if (timer !== null && clockPrompt === current.id) { paintClock(); return; }
      stopClock();
      const st = statusNow();
      const left = Math.max(1, st && st.timerMs ? st.timerMs : KO.TIMER_MS);
      clockTotal = left;
      /* The bar is driven by the clock, not by a CSS animation, so it still
         counts down for a player who asked for less motion. */
      clockPrompt = current.id;
      clockEnd = Date.now() + left;
      paintClock();
      timer = setTimeout(timeUp, left);
      ticker = setInterval(paintClock, 250);
    }

    function hintFor(prompt, result) {
      if (!prompt || result.correct === true) return result;
      try {
        const rv = KO.reveal(prompt.id, short());
        return rv ? Object.assign({}, result, { hint: rv.text }) : result;
      } catch (_) { return result; }
    }

    function step(result) {
      stopClock();
      const prompt = current;
      current = null;
      if (result && result.finished) {
        closing = result;
        feed = null;
        mode = 'end';
        paint();
        return;
      }
      levelNote = result && result.levelUp ? { level: result.levelAfter, unlocked: result.unlocked || [] } : null;
      if (levelNote) {
        /* A level-up to 10 or 20 adds a prompt to today's shelf; the shelf is
           the same prefix of the same draw, so appending keeps the queue. */
        const st = statusNow();
        if (st && !free) queue = st.prompts.slice();
      }
      feed = hintFor(prompt, result);
      next();
    }

    function timeUp() {
      stopClock();
      const h = host();
      const prompt = current;
      if (!prompt) return;
      let r = null;
      try { r = h && typeof h.timeout === 'function' ? h.timeout(prompt.id) : null; } catch (_) { r = null; }
      if (!r || !r.ok) { if (r && r.staleDay === true) oops = t('newDay'); mode = 'shelf'; paint(); return; }
      step(r);
    }

    function submit(text) {
      const h = host();
      const prompt = current;
      const value = String(text === null || text === undefined ? '' : text).trim();
      if (!h || !prompt || !value) return;
      let r = null;
      try { r = free ? h.unlimited(prompt.id, value) : h.answer(prompt.id, value); } catch (_) { r = null; }
      if (!r) {
        oops = t('writeFail');
        paint();
        return;
      }
      if (r.ok !== true) {
        if (r.staleDay === true) {
          /* The day turned under the dive: the old shelf is gone, and so is
             this prompt. Show the fresh day instead of grading it wrong. */
          stopClock(); current = null; feed = null; mode = 'shelf'; oops = t('newDay');
          paint();
          return;
        }
        /* The ledger said no: the slot is gone, so move on rather than loop. */
        feed = { correct: false, timedOut: false, xp: 0, rarity: prompt.rarity };
        next();
        return;
      }
      if (free) {
        feed = hintFor(prompt, r);
        if (Number(r.depth) > freeDepth) freeDepth = Number(r.depth) || 0;
        current = null;
        next();
        return;
      }
      step(r);
    }

    function next() {
      stopClock();
      if (current) return;
      let prompt = null;
      while (at < queue.length) { prompt = queue[at]; at += 1; break; }
      if (!prompt) { free = false; freeDepth = 0; mode = 'shelf'; feed = null; paint(); return; }
      current = prompt;
      mode = 'ask';
      paint();
    }

    function startDay() {
      const st = statusNow();
      if (!st) return;
      const done = ledger();
      free = false;
      freeDepth = 0;
      queue = st.prompts.slice();
      at = 0;
      while (at < queue.length && done[queue[at].id]) at += 1;
      feed = null;
      closing = null;
      current = null;
      levelNote = null;
      next();
    }

    function startFree() {
      if (!statusNow()) return;
      free = true;
      freeDepth = 0;
      queue = KO.unlimitedOrder();
      at = 0;
      feed = null;
      closing = null;
      current = null;
      levelNote = null;
      next();
    }

    /* The panel's own stylesheet, next to the panel that uses it, in the same
       house colours as the world map it is opened from. */
    function ensureStyle() {
      if (typeof document === 'undefined' || document.getElementById('krillion-ocean-style')) return;
      const style = document.createElement('style');
      style.id = 'krillion-ocean-style';
      style.textContent = [
        '.ko-overlay{position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;background:rgba(2,6,14,.88);padding:14px}',
        '.ko-panel{position:relative;z-index:3;width:min(560px,100%);max-height:92vh;overflow:auto;padding:14px;border:2px solid #2f6ea8;border-radius:10px;color:#eef6fa;font:14px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;background:linear-gradient(#04121f,#07293f 42%,#0b3a56 72%,#061826);box-shadow:0 16px 50px #000a}',
        '.ko-x{position:absolute;top:8px;right:8px;width:32px;height:32px;border:2px solid #4a6f92;border-radius:8px;background:#0b1c2e;color:#cfe8f7;font-size:18px;line-height:1;cursor:pointer}',
        '.ko-x:hover,.ko-x:focus-visible{border-color:#ffe89a;color:#ffe89a}',
        '.ko-head{margin:0 0 8px;padding-right:38px}',
        '.ko-title{margin:0;font-size:16px;letter-spacing:1px;color:#ffe89a}',
        '.ko-sub{margin:4px 0 0;font-size:12px;color:#9fc4e0}',
        '.ko-krill{display:flex;align-items:center;gap:10px;margin:8px 0}',
        '.ko-avatar{display:block;image-rendering:pixelated;filter:drop-shadow(0 2px 0 #0007)}',
        '.ko-skin{font-size:12px;color:#bfe3f5}',
        '.ko-gauge{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:8px 0;padding:8px 10px;border:2px solid #1d5c86;border-radius:8px;background:linear-gradient(90deg,#062338 0,#0a3a5c calc(var(--ko-depth,0) * 100%),#071a2b 0)}',
        '.ko-depth{font-size:17px;color:#8ff0d8}',
        '.ko-best{font-size:11px;color:#8fb8d4}',
        '.ko-purse{display:flex;align-items:baseline;gap:6px;margin:8px 0;font-size:12px;color:#bfe3f5}',
        '.ko-purse.ko-inline{margin:4px 0 10px}',
        '.ko-gem-n{font-size:17px;color:#7fe7ff}',
        '.ko-purse .ko-xp{margin-left:auto;color:#ffe89a}',
        '.ko-shelf{display:flex;flex-direction:column;gap:6px;margin:10px 0}',
        '.ko-slot{display:grid;grid-template-columns:auto auto 1fr auto;gap:8px;align-items:center;padding:7px 9px;border:2px solid #164a6b;border-radius:8px;background:#061a2b;opacity:.72}',
        '.ko-slot[data-done="true"]{opacity:1;border-color:#2f7ea8}',
        '.ko-slot[data-right="true"]{border-color:#3fbf9a;background:#06241f}',
        '.ko-slot[data-right="false"]{border-color:#8a4a52;background:#22101a}',
        '.ko-m{font-size:11px;color:#8ff0d8;white-space:nowrap}',
        '.ko-line{font-size:12.5px}',
        '.ko-tick{font-size:11px;color:#ffe89a;white-space:nowrap}',
        '.ko-chip{font-style:normal;padding:2px 7px;border-radius:999px;font-size:10.5px;white-space:nowrap;border:1px solid}',
        '.ko-r-common{color:#cfe8f7;border-color:#4a6f92;background:#0d2338}',
        '.ko-r-uncommon{color:#9ff0c8;border-color:#2f8a68;background:#08251c}',
        '.ko-r-schoolar{color:#d9c2ff;border-color:#7a4fc0;background:#1c1033}',
        '.ko-r-rare{color:#8fd2ff;border-color:#2f79b5;background:#062438}',
        '.ko-r-legendary{color:#ffd166;border-color:#a4762a;background:#2b1d06}',
        '.ko-r-krillion{color:#ffe14d;border-color:#ff4fd8;background:#2a0a2c;box-shadow:0 0 0 1px #ff4fd855}',
        '.ko-count{margin:6px 0 0;font-size:11.5px;color:#8fb8d4}',
        '.ko-level{margin:0 0 8px;padding:8px;border:1px solid #2f5f86;border-radius:8px;background:#061c2e}',
        '.ko-level-name{display:block;font-size:14px;color:#ffe89a}',
        '.ko-kp{display:block;margin-top:2px;font-size:12px;color:#9fe8d0}',
        '.ko-kpbar{height:6px;margin-top:4px;border-radius:3px;background:#0b2a40;overflow:hidden}',
        '.ko-kpfill{display:block;height:100%;background:linear-gradient(90deg,#36d6a8,#ffe89a)}',
        '.ko-buffs{display:block;margin-top:4px;font-size:11px;color:#b9d8ee}',
        '.ko-reqs{margin:10px 0 4px;padding:8px;border:1px solid #2f5f86;border-radius:8px;background:#061c2e}',
        '.ko-reqs-title{margin:0 0 6px;font-size:12px;letter-spacing:.5px;color:#ffe89a}',
        '.ko-req{font-size:11px;line-height:1.5;color:#a9c9e2;padding:1px 4px;border-radius:4px}',
        '.ko-req[data-done="true"]{color:#8ff0d8}',
        '.ko-req[data-current="true"]{background:#0d3550;color:#ffe89a;font-weight:bold}',
        '.ko-req[data-next="true"]{border:1px dashed #36d6a8}',
        '.ko-levelup{margin:6px 0;padding:6px 8px;border:1px solid #ffe89a;border-radius:6px;color:#ffe89a;background:#0b2a40}',
        '.ko-note{margin:8px 0 0;font-size:11.5px;color:#9fc4e0}',
        '.ko-note.ko-soft{opacity:.8}',
        '.ko-note.ko-warn{color:#ffc9a0}',
        '.ko-actions,.ko-form{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}',
        '.ko-btn{min-height:40px;padding:9px 14px;border:2px solid #4a6f92;border-radius:8px;background:#0b1c2e;color:#eef6fa;font:inherit;font-size:13px;cursor:pointer}',
        '.ko-btn:hover,.ko-btn:focus-visible{border-color:#ffe89a;color:#ffe89a;outline:none}',
        '.ko-btn.ko-primary{border-color:#ffd166;background:#1b2a12;color:#ffe89a}',
        '.ko-btn.ko-quiet{border-color:#37596f;color:#9fc4e0}',
        '.ko-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
        '.ko-i{font-size:11px;color:#8fb8d4;margin-left:auto}',
        '.ko-prompt{margin:8px 0;font-size:16px;color:#f4fbff}',
        '.ko-clock{height:10px;border:2px solid #1d5c86;border-radius:6px;background:#04121f;overflow:hidden}',
        '.ko-clock-fill{display:block;height:100%;width:100%;background:linear-gradient(90deg,#7fe7ff,#3fbf9a)}',
        '.ko-clock[data-left="5"] .ko-clock-fill,.ko-clock[data-left="4"] .ko-clock-fill,.ko-clock[data-left="3"] .ko-clock-fill,.ko-clock[data-left="2"] .ko-clock-fill,.ko-clock[data-left="1"] .ko-clock-fill,.ko-clock[data-left="0"] .ko-clock-fill{background:linear-gradient(90deg,#ffb14d,#ff6b6b)}',
        '.ko-feed{margin:10px 0 0;font-size:13px;padding:8px 10px;border-radius:8px;border:2px solid #4a6f92;background:#07202f}',
        '.ko-feed[data-right="true"]{border-color:#3fbf9a;background:#06241f;color:#c8f7e6}',
        '.ko-feed[data-right="false"]{border-color:#8a4a52;background:#22101a;color:#ffd7dc}',
        '.ko-input{flex:1;min-width:150px;min-height:40px;padding:8px 10px;border:2px solid #2f6ea8;border-radius:8px;background:#04121f;color:#eef6fa;font:inherit;font-size:15px}',
        '.ko-input:focus-visible{border-color:#ffe89a;outline:none}',
        '.ko-end{padding-top:2px}',
        '.ko-totals{display:grid;grid-template-columns:1fr auto;gap:4px 10px;margin:10px 0;font-size:13px}',
        '.ko-totals dt{color:#9fc4e0}',
        '.ko-totals dd{margin:0;text-align:right;color:#eef6fa}',
        '.ko-grand{margin:6px 0 0;font-size:22px;color:#ffe89a}',
        '.ko-skins{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:10px 0}',
        '.ko-skin-card{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 8px;border:2px solid #164a6b;border-radius:10px;background:#061a2b}',
        '.ko-skin-card[data-worn="true"]{border-color:#ffe89a;background:#0d2338}',
        '.ko-skin-card[data-owned="false"]{opacity:.9}',
        '.ko-skin-face{display:flex;align-items:center;justify-content:center;min-height:56px}',
        '.ko-skin-name{font-size:12px;text-align:center}',
        '.ko-skin-state{font-size:11px;color:#8ff0d8}',
        '.ko-skin-card .ko-btn{width:100%;font-size:12px;min-height:36px}',
        '.ko-vig{position:fixed;inset:0;pointer-events:none;z-index:1;background:radial-gradient(ellipse at 50% 42%,rgba(0,0,0,0) 24%,rgba(0,8,6,var(--ko-vig,0)) 88%)}',
        '.ko-eyes{position:fixed;inset:0;pointer-events:none;z-index:2;opacity:var(--ko-eye,0);background:radial-gradient(circle 3px at 5% 74%,rgba(196,255,214,.95) 0,rgba(196,255,214,0) 70%),radial-gradient(circle 3px at 8.4% 74%,rgba(196,255,214,.95) 0,rgba(196,255,214,0) 70%),radial-gradient(circle 4px at 92% 24%,rgba(150,236,255,.8) 0,rgba(150,236,255,0) 70%),radial-gradient(circle 4px at 95.4% 24%,rgba(150,236,255,.8) 0,rgba(150,236,255,0) 70%)}',
        '.ko-eyes::before{content:\'\';position:absolute;inset:0;background:inherit}',
        '.ko-rays{position:fixed;inset:0;pointer-events:none;z-index:1;opacity:var(--ko-ray,0);background:repeating-linear-gradient(104deg,rgba(180,236,255,0) 0,rgba(180,236,255,0) 6%,rgba(180,236,255,.13) 8%,rgba(180,236,255,0) 11%,rgba(180,236,255,0) 19%)}',
        '.ko-snow{position:fixed;left:0;right:0;top:-100%;height:200%;pointer-events:none;z-index:1;opacity:var(--ko-snow,0);background-image:radial-gradient(circle 1.5px at 12% 18%,rgba(214,246,255,.8) 0,rgba(214,246,255,0) 70%),radial-gradient(circle 1px at 38% 64%,rgba(214,246,255,.6) 0,rgba(214,246,255,0) 70%),radial-gradient(circle 1.5px at 71% 31%,rgba(214,246,255,.7) 0,rgba(214,246,255,0) 70%),radial-gradient(circle 1px at 86% 77%,rgba(214,246,255,.55) 0,rgba(214,246,255,0) 70%),radial-gradient(circle 1px at 54% 88%,rgba(214,246,255,.5) 0,rgba(214,246,255,0) 70%);background-size:100% 50%;background-repeat:repeat}',
        '.ko-life{position:fixed;inset:0;pointer-events:none;z-index:1;overflow:hidden}',
        '.ko-crit{position:absolute;fill:currentColor;stroke:currentColor}',
        '.ko-fish{top:12%;right:6%;width:96px;color:#9fd7e8;opacity:var(--ko-fish,0)}',
        '.ko-jelly{top:20%;left:4%;width:56px;color:#9fe9d8;opacity:var(--ko-jelly,0)}',
        '.ko-angler{bottom:12%;right:4%;width:116px;color:#7fb8c8;opacity:var(--ko-angler,0)}',
        '.ko-squid{bottom:8%;left:5%;width:84px;color:#86b7b0;opacity:var(--ko-squid,0)}',
        '.ko-lure{fill:#c8ffb0;stroke:none}',
        '.ko-whale{left:calc(50% - 150px);top:36%;width:300px;color:#2f6072;opacity:var(--ko-whale,0)}',
        '.ko-bubbles{position:fixed;left:0;right:0;top:0;height:200%;pointer-events:none;z-index:1;opacity:var(--ko-bubble,0);background-image:radial-gradient(circle 2px at 18% 12%,rgba(190,240,255,.55) 0,rgba(190,240,255,0) 70%),radial-gradient(circle 2.5px at 72% 31%,rgba(190,240,255,.4) 0,rgba(190,240,255,0) 70%),radial-gradient(circle 1.5px at 44% 43%,rgba(190,240,255,.5) 0,rgba(190,240,255,0) 70%),radial-gradient(circle 1px at 88% 8%,rgba(190,240,255,.45) 0,rgba(190,240,255,0) 70%);background-size:100% 50%;background-repeat:repeat}',
        '.ko-glow{position:fixed;inset:0;pointer-events:none;z-index:1;opacity:var(--ko-glow,0);background:radial-gradient(circle 4px at 22% 72%,rgba(150,255,196,.7) 0,rgba(150,255,196,0) 70%),radial-gradient(circle 3px at 74% 62%,rgba(150,236,255,.6) 0,rgba(150,236,255,0) 70%),radial-gradient(circle 5px at 88% 84%,rgba(150,255,196,.55) 0,rgba(150,255,196,0) 70%)}',
        '.ko-sonar{position:fixed;inset:0;pointer-events:none;z-index:1;opacity:var(--ko-sonar,0)}',
        '.ko-sonar::before,.ko-sonar::after{content:\'\';position:absolute;left:92%;top:24%;width:42px;height:42px;border:2px solid rgba(150,236,255,.4);border-radius:50%;transform:translate(-50%,-50%)}',
        '@keyframes ko-breathe{0%,100%{opacity:.45}50%{opacity:1}}',
        '@keyframes ko-sway{0%,100%{transform:translateX(-2%)}50%{transform:translateX(2%)}}',
        '@keyframes ko-fall{0%{transform:translateY(0)}100%{transform:translateY(50%)}}',
        '@keyframes ko-swim{0%,100%{transform:translateX(0)}50%{transform:translateX(-14px)}}',
        '@keyframes ko-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}',
        '@keyframes ko-hover{0%,100%{transform:translate(0,0)}50%{transform:translate(-8px,-6px)}}',
        '@keyframes ko-pulse{0%,100%{opacity:.55}50%{opacity:1}}',
        '@keyframes ko-drift{0%,100%{transform:translate(0,0) rotate(0deg)}50%{transform:translate(6px,-8px) rotate(-2deg)}}',
        '@keyframes ko-ping{0%{transform:translate(-50%,-50%) scale(.35);opacity:.75}100%{transform:translate(-50%,-50%) scale(5.5);opacity:0}}',
        '@keyframes ko-cross{0%{transform:translateX(calc(-50vw - 320px))}100%{transform:translateX(calc(50vw + 320px))}}',
        '@keyframes ko-rise{0%{transform:translateY(0)}100%{transform:translateY(-50%)}}',
        '@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off) .ko-eyes::before{animation:ko-breathe 5.5s ease-in-out infinite}}',
        '@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off) .ko-rays{animation:ko-sway 9s ease-in-out infinite}body:not(.reduced-motion):not(.motion-off) .ko-snow{animation:ko-fall 28s linear infinite}body:not(.reduced-motion):not(.motion-off) .ko-fish{animation:ko-swim 8s ease-in-out infinite}body:not(.reduced-motion):not(.motion-off) .ko-jelly{animation:ko-bob 7s ease-in-out infinite}body:not(.reduced-motion):not(.motion-off) .ko-angler{animation:ko-hover 9s ease-in-out infinite}body:not(.reduced-motion):not(.motion-off) .ko-lure{animation:ko-pulse 3s ease-in-out infinite}body:not(.reduced-motion):not(.motion-off) .ko-squid{animation:ko-drift 11s ease-in-out infinite}body:not(.reduced-motion):not(.motion-off) .ko-glow{animation:ko-breathe 6s ease-in-out infinite}body:not(.reduced-motion):not(.motion-off) .ko-sonar::before{animation:ko-ping 5s ease-out infinite}body:not(.reduced-motion):not(.motion-off) .ko-sonar::after{animation:ko-ping 5s ease-out infinite;animation-delay:2.5s}body:not(.reduced-motion):not(.motion-off) .ko-whale{animation:ko-cross 56s linear infinite}body:not(.reduced-motion):not(.motion-off) .ko-bubbles{animation:ko-rise 24s linear infinite}}',
        '.ko-deep .ko-slot{background:#04140f;border-color:#134a44}',
        '.ko-deep .ko-slot[data-right="true"]{background:#052018}',
        '.ko-deep .ko-level,.ko-deep .ko-reqs{background:#03110e;border-color:#134a44}',
        '.ko-deep .ko-gauge{background:linear-gradient(90deg,#03150f 0,#0a3a3c calc(var(--ko-depth,0) * 100%),#03100d 0)}',
        '.ko-abyss .ko-title{color:#d9f2c4}',
        '.ko-abyss .ko-sub{color:#93bda9}',
        '.ko-abyss .ko-prompt{color:#e6f6ea}',
        '.ko-abyss .ko-depth{color:#a6f0c8}',
        '.ko-abyss .ko-note{color:#a9cbb8}',
        '@media (prefers-reduced-motion: reduce){.ko-avatar{filter:none}}'
      ].join('\n');
      (document.head || document.documentElement).appendChild(style);
    }

    function open() {
      if (overlay) { dispose(); return false; }
      if (!statusNow()) return false;
      ensureStyle();
      overlay = el('div', 'ko-overlay');
      overlay.id = 'krillion-dive';
      overlay.addEventListener('click', (e) => { if (e.target === overlay) dispose(); });
      const vig = el('div', 'ko-vig');
      vig.setAttribute('aria-hidden', 'true');
      overlay.appendChild(vig);
      const eyes = el('div', 'ko-eyes');
      eyes.setAttribute('aria-hidden', 'true');
      overlay.appendChild(eyes);
      const rays = el('div', 'ko-rays');
      rays.setAttribute('aria-hidden', 'true');
      overlay.appendChild(rays);
      const snow = el('div', 'ko-snow');
      snow.setAttribute('aria-hidden', 'true');
      overlay.appendChild(snow);
      const life = el('div', 'ko-life');
      life.setAttribute('aria-hidden', 'true');
      life.innerHTML =
        '<svg class="ko-crit ko-fish" viewBox="0 0 60 40" aria-hidden="true">' +
          '<path d="M4 20 C14 8 28 8 38 20 C28 32 14 32 4 20 Z"/><path d="M38 20 L48 12 L48 28 Z"/>' +
          '<path d="M20 20 C24 12 32 12 36 20 C32 28 24 28 20 20 Z" transform="translate(14 -12) scale(.55)"/>' +
          '<path d="M20 20 C24 12 32 12 36 20 C32 28 24 28 20 20 Z" transform="translate(6 22) scale(.45)"/>' +
        '</svg>' +
        '<svg class="ko-crit ko-jelly" viewBox="0 0 60 90" aria-hidden="true">' +
          '<path d="M8 30 C8 10 52 10 52 30 C40 36 20 36 8 30 Z"/>' +
          '<path d="M14 33 q4 14 -2 26 M24 35 q3 16 0 28 M34 35 q-2 16 2 28 M44 33 q-4 14 2 26" fill="none" stroke-width="3" stroke-linecap="round"/>' +
        '</svg>' +
        '<svg class="ko-crit ko-angler" viewBox="0 0 120 80" aria-hidden="true">' +
          '<path d="M12 50 C18 24 56 18 78 36 C88 44 92 52 88 58 C70 68 34 70 16 62 C8 58 8 54 12 50 Z"/>' +
          '<path d="M14 62 L46 54 L42 68 Z" fill="#04140f" stroke="none"/>' +
          '<path d="M84 32 C92 20 98 16 104 14" fill="none" stroke-width="2"/>' +
          '<circle class="ko-lure" cx="105" cy="13" r="5"/>' +
        '</svg>' +
        '<svg class="ko-crit ko-squid" viewBox="0 0 90 130" aria-hidden="true">' +
          '<path d="M45 4 C60 18 62 40 54 58 L36 58 C28 40 30 18 45 4 Z"/>' +
          '<path d="M36 22 L18 30 L36 34 Z M54 22 L72 30 L54 34 Z"/>' +
          '<path d="M38 58 q-6 20 2 36 M44 58 q-2 22 2 38 M50 58 q4 22 -2 38 M56 58 q8 18 2 34" fill="none" stroke-width="3" stroke-linecap="round"/>' +
        '</svg>' +
        '<svg class="ko-crit ko-whale" viewBox="0 0 300 120" aria-hidden="true">' +
          '<path d="M62 64 Q62 34 122 28 Q190 22 240 52 Q254 62 240 72 Q204 94 142 92 Q88 90 64 74 Z"/>' +
          '<path d="M68 64 Q46 62 24 38 Q34 60 18 64 Q34 68 24 90 Q46 66 68 68 Z"/>' +
          '<path d="M150 30 Q160 8 180 12 Q170 22 174 30 Z"/>' +
          '<path d="M158 84 Q146 102 122 104 Q138 94 138 84 Z"/>' +
        '</svg>';
      overlay.appendChild(life);
      const glow = el('div', 'ko-glow');
      glow.setAttribute('aria-hidden', 'true');
      overlay.appendChild(glow);
      const bubbles = el('div', 'ko-bubbles');
      bubbles.setAttribute('aria-hidden', 'true');
      overlay.appendChild(bubbles);
      const sonar = el('div', 'ko-sonar');
      sonar.setAttribute('aria-hidden', 'true');
      overlay.appendChild(sonar);
      panel = el('div', 'ko-panel');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-label', t('title'));
      panel.dataset.ko = 'panel';
      overlay.appendChild(panel);
      document.body.appendChild(overlay);
      mode = 'shelf';
      paint();
      document.addEventListener('keydown', onKey);
      return true;
    }

    return Object.freeze({
      open: open,
      close: dispose,
      isOpen: () => !!overlay,
      inspect: () => {
        const st = statusNow();
        return {
          open: !!overlay, mode: mode, free: free === true,
          prompt: current ? current.id : null, index: at,
          depth: st ? st.depth : 0, gems: st ? st.gems : 0, xp: st ? st.xp : 0,
          remaining: st ? st.remaining : 0,
          level: st ? st.level : 1, kp: st ? st.kp : 0,
          dayPrompts: st ? st.dayPrompts : KO.DAY_PROMPTS, timerMs: st ? st.timerMs : KO.TIMER_MS,
          depthMurk: overlay ? Number(overlay.dataset.murk || 0) : 0
        };
      }
    });
  };
  const made = typeof module === 'object' && module.exports ? null : build();
  if (typeof module === 'object' && module.exports) module.exports = { build: build };
  else root.BOKrillionOceanUI = made;
})(typeof globalThis === 'undefined' ? this : globalThis);
