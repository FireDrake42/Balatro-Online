/* In the Ocean: a krill dive through seven sea prompts a day.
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
        title: 'In the Ocean', sub: 'Seven prompts a day. The rarer your answer, the deeper you go.',
        close: 'Close', dive: 'Start the dive', resume: 'Keep diving', again: 'Back to the shelf',
        right: 'Right!', wrong: 'Not in these waters.', missed: 'Too slow.',
        answer: 'Your answer', submit: 'Answer',
        xp: 'XP', gems: 'Ocean Gems', best: 'Best depth', today: 'Today',
        depthBonus: 'Depth bonus', total: 'Dive complete', saved: 'Saved to your profile',
        closed: 'Seven prompts dived. Come back tomorrow for a new sea.',
        unlimited: 'Free practice · no timer, no XP, no gems',
        unlimitedStart: 'Dive without limits', finished: 'Practice over', shop: 'Krill skins',
        shopTitle: 'Krill skins · pay with Ocean Gems', equipped: 'Wearing it',
        buy: 'Buy', wear: 'Wear', cant: 'not enough gems',
        dived: 'dived', of: 'of', locked: 'missed', noHost: 'The dive is resting. Reload the page and try again.',
        writeFail: 'The sea would not take that answer. Try again.',
        newDay: 'A new day has risen. Today\u2019s sea is on the shelf.',
        timer: 'Time left', krillion: 'Krillion answers',
        rarity: { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary', krillion: 'Krillion' }
      },
      es: {
        title: 'En el Océano', sub: 'Siete preguntas al día. Cuanto más rara sea tu respuesta, más hondo llegas.',
        close: 'Cerrar', dive: 'Empezar la inmersión', resume: 'Seguir buceando', again: 'Volver al estante',
        right: '¡Correcto!', wrong: 'No está en estas aguas.', missed: 'Demasiado lento.',
        answer: 'Tu respuesta', submit: 'Responder',
        xp: 'XP', gems: 'Gemas del Océano', best: 'Récord de profundidad', today: 'Hoy',
        depthBonus: 'Bonus por profundidad', total: 'Inmersión completada', saved: 'Guardado en tu perfil',
        closed: 'Has buceado siete preguntas. Vuelve mañana a un mar nuevo.',
        unlimited: 'Práctica libre · sin reloj, sin XP, sin gemas',
        unlimitedStart: 'Bucear sin límites', finished: 'Práctica terminada', shop: 'Pies de krill',
        shopTitle: 'Pies de krill · paga con Gemas del Océano', equipped: 'Puesto',
        buy: 'Comprar', wear: 'Ponerse', cant: 'no tienes suficientes gemas',
        dived: 'buceadas', of: 'de', locked: 'fallada', noHost: 'La inmersión está descansando. Recarga la página e inténtalo otra vez.',
        writeFail: 'El mar no aceptó esa respuesta. Inténtalo otra vez.',
        newDay: 'Ha amanecido un día nuevo. El mar de hoy está en el estante.',
        timer: 'Tiempo restante', krillion: 'Respuestas Krillion',
        rarity: { common: 'Común', uncommon: 'Poco común', rare: 'Raro', legendary: 'Legendario', krillion: 'Krillion' }
      },
      fr: {
        title: 'Dans l’Océan', sub: 'Sept questions par jour. Plus ta réponse est rare, plus tu descends.',
        close: 'Fermer', dive: 'Commencer la plongée', resume: 'Continuer à plonger', again: 'Retour à l’étagère',
        right: 'Bravo !', wrong: 'Pas dans ces eaux.', missed: 'Trop lent.',
        answer: 'Ta réponse', submit: 'Répondre',
        xp: 'XP', gems: 'Gems de l’Océan', best: 'Meilleure profondeur', today: 'Aujourd’hui',
        depthBonus: 'Bonus de profondeur', total: 'Plongée terminée', saved: 'Sauvegardé dans ton profil',
        closed: 'Sept questions plongées. Reviens demain pour une mer nouvelle.',
        unlimited: 'Entraînement libre · sans chrono, sans XP, sans gems',
        unlimitedStart: 'Plonger sans limites', finished: 'Entraînement fini', shop: 'Skins de krill',
        shopTitle: 'Skins de krill · paie avec des Gems de l’Océan', equipped: 'Porté',
        buy: 'Acheter', wear: 'Porter', cant: 'pas assez de gems',
        dived: 'plongées', of: 'sur', locked: 'ratée', noHost: 'La plongée se repose. Recharge la page et réessaie.',
        writeFail: 'La mer n’a pas pris cette réponse. Réessaie.',
        newDay: 'Un nouveau jour s’est levé. La mer du jour est sur l’étagère.',
        timer: 'Temps restant', krillion: 'Réponses Krillion',
        rarity: { common: 'Commun', uncommon: 'Peu commun', rare: 'Rare', legendary: 'Légendaire', krillion: 'Krillion' }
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
    const rarityName = (key) => {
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
    let current = null, free = false, queue = [], at = 0, feed = null, closing = null, oops = null;
    let clockPrompt = null, clockEnd = 0;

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
      current = null; feed = null; closing = null; free = false;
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
    function paintKrill(box, cell) {
      const st = statusNow();
      const palette = KO.paletteFor(st ? st.skins.equipped : 'krill');
      const step = cell || 5;
      const rows = palette.crown ? KO.SPRITE.height + KO.SPRITE.crown.length : KO.SPRITE.height;
      const canvas = document.createElement('canvas');
      canvas.width = KO.SPRITE.width * step;
      canvas.height = rows * step;
      canvas.className = 'ko-avatar';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', 'krill');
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

    /* --- the shelf: today's seven, the gauge, the doors -------------------- */
    function shelfView(body, st, done) {
      const head = el('div', 'ko-head');
      head.appendChild(el('h3', 'ko-title', t('title')));
      head.appendChild(el('p', 'ko-sub', t('sub')));
      body.appendChild(head);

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

      body.appendChild(el('p', 'ko-count', num(st.answered) + ' ' + t('dived') + ' ' + t('of') + ' ' + num(KO.DAY_PROMPTS)));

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
    }

    /* --- one prompt, one clock, one answer -------------------------------- */
    function askView(body) {
      if (!current) { mode = 'shelf'; paint(); return; }
      const wrap = el('div', 'ko-ask');
      wrap.dataset.ko = 'ask';
      wrap.dataset.mode = free ? 'free' : 'daily';
      wrap.dataset.prompt = current.id;
      const meta = el('div', 'ko-meta');
      meta.appendChild(chip(current.rarity));
      meta.appendChild(el('span', 'ko-m', num(KO.RARITIES[current.rarity].m) + ' m'));
      if (!free) meta.appendChild(el('span', 'ko-i', num(at) + ' ' + t('of') + ' ' + num(KO.DAY_PROMPTS)));
      wrap.appendChild(meta);
      wrap.appendChild(el('p', 'ko-prompt', KO.label(current, short())));

      if (!free) {
        const bar = el('div', 'ko-clock');
        bar.setAttribute('role', 'timer');
        bar.setAttribute('aria-label', t('timer'));
        bar.dataset.ko = 'clock';
        bar.dataset.left = String(Math.round(KO.TIMER_MS / 1000));
        bar.appendChild(el('span', 'ko-clock-fill'));
        wrap.appendChild(bar);
      }

      if (feed) {
        const line = el('p', 'ko-feed');
        line.dataset.ko = 'feed';
        line.dataset.right = feed.correct === true ? 'true' : 'false';
        line.dataset.rarity = feed.rarity;
        line.textContent = (feed.correct === true ? t('right') : (feed.timedOut ? t('missed') : t('wrong')))
          + ' · ' + rarityName(feed.rarity)
          + (feed.correct === true ? ' · +' + num(feed.xp) + ' ' + t('xp') : (feed.hint ? ' → ' + feed.hint : ''));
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
      out.addEventListener('click', () => { stopClock(); current = null; feed = null; mode = 'shelf'; paint(); });
      wrap.appendChild(out);
      body.appendChild(wrap);
      setTimeout(() => { try { input.focus(); } catch (_) {} }, 30);
    }

    /* --- the day's totals ------------------------------------------------- */
    function endView(body) {
      const r = closing || {};
      const wrap = el('div', 'ko-end');
      wrap.dataset.ko = 'end';
      wrap.appendChild(el('h3', 'ko-title', t('total')));
      const krill = el('div', 'ko-krill');
      paintKrill(krill, 5);
      wrap.appendChild(krill);
      const rows = [
        [t('today'), '+' + num(Math.max(0, (r.totalXp || 0) - (r.bonus || 0))) + ' ' + t('xp')],
        [t('depthBonus'), '+' + num(r.bonus || 0) + ' ' + t('xp')],
        [t('best'), num(r.bestDepth || 0) + ' m'],
        [t('krillion'), num(r.patch ? r.patch.krillion : 0)],
        [t('gems'), '+' + num(r.gems || 0)]
      ];
      const list = el('dl', 'ko-totals');
      for (const pair of rows) {
        list.appendChild(el('dt', null, pair[0]));
        list.appendChild(el('dd', null, pair[1]));
      }
      wrap.appendChild(list);
      wrap.appendChild(el('p', 'ko-grand', num(r.totalXp || 0) + ' ' + t('xp')));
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
      body.appendChild(el('h3', 'ko-title', t('shopTitle')));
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
        paintKrill(box, 3);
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
      try { if (kind === 'buy') h.buy(skinId); else h.equip(skinId); } catch (_) {}
      paint();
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
      if (mode === 'ask' && !free) armClock();
    }

    function paintClock() {
      if (!panel) return;
      const bar = panel.querySelector('[data-ko="clock"]');
      if (!bar) return;
      const fill = bar.querySelector('.ko-clock-fill');
      const total = Math.max(1, KO.TIMER_MS);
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
      const left = Math.max(1, KO.TIMER_MS);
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
      if (!prompt) { mode = 'shelf'; feed = null; paint(); return; }
      current = prompt;
      mode = 'ask';
      paint();
    }

    function startDay() {
      const st = statusNow();
      if (!st) return;
      const done = ledger();
      free = false;
      queue = st.prompts.slice();
      at = 0;
      while (at < queue.length && done[queue[at].id]) at += 1;
      feed = null;
      closing = null;
      current = null;
      next();
    }

    function startFree() {
      if (!statusNow()) return;
      free = true;
      queue = KO.unlimitedOrder();
      at = 0;
      feed = null;
      closing = null;
      current = null;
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
        '.ko-panel{position:relative;width:min(560px,100%);max-height:92vh;overflow:auto;padding:14px;border:2px solid #2f6ea8;border-radius:10px;color:#eef6fa;font:14px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;background:linear-gradient(#04121f,#07293f 42%,#0b3a56 72%,#061826);box-shadow:0 16px 50px #000a}',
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
        '.ko-r-rare{color:#8fd2ff;border-color:#2f79b5;background:#062438}',
        '.ko-r-legendary{color:#ffd166;border-color:#a4762a;background:#2b1d06}',
        '.ko-r-krillion{color:#ffe14d;border-color:#ff4fd8;background:#2a0a2c;box-shadow:0 0 0 1px #ff4fd855}',
        '.ko-count{margin:6px 0 0;font-size:11.5px;color:#8fb8d4}',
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
          remaining: st ? st.remaining : 0
        };
      }
    });
  };
  const made = typeof module === 'object' && module.exports ? null : build();
  if (typeof module === 'object' && module.exports) module.exports = { build: build };
  else root.BOKrillionOceanUI = made;
})(typeof globalThis === 'undefined' ? this : globalThis);
