'use strict';
/* World map: a navigable planet with goal banners.
   Read-only projection of the real PROFILE. No storage writes, no new keys,
   no change to PROFILE/RUN/settings, and no engine dependency. */
(function () {
  const T = {
    'en-US': {
      open: 'World', title: 'World', close: 'Close', prev: 'Previous', next: 'Next',
      done: 'Complete', of: 'of', goals: 'Goal banners', locked: 'Locked', open_: 'Open'
    },
    es: {
      open: 'Mundo', title: 'Mundo', close: 'Cerrar', prev: 'Anterior', next: 'Siguiente',
      done: 'Completado', of: 'de', goals: 'Banners de objetivos', locked: 'Bloqueado', open_: 'Abierto'
    },
    fr: {
      open: 'Monde', title: 'Monde', close: 'Fermer', prev: 'Précédent', next: 'Suivant',
      done: 'Terminé', of: 'sur', goals: 'Bannières d’objectifs', locked: 'Verrouillé', open_: 'Ouvert'
    }
  };
  const loc = () => (window.BOApp && BOApp.language && BOApp.language.current && BOApp.language.current()) || 'en-US';
  const t = (k) => (T[loc()] || T['en-US'])[k] || T['en-US'][k];

  // Each area: name + three real goals measured from the live PROFILE.
  const AREAS = [
    {
      id: 'meadow', en: 'Green Meadow', es: 'Pradera Verde', fr: 'Prairie Verte', accent: '#6fbf73',
      goals: [
        { en: 'Win 1 run', es: 'Gana 1 partida', fr: 'Gagner 1 partie', have: (p) => p.wins || 0, need: 1 },
        { en: 'Play 25 hands', es: 'Juega 25 manos', fr: 'Jouer 25 mains', have: (p) => hands(p), need: 25 },
        { en: 'Reach Player Level 5', es: 'Alcanza el nivel 5', fr: 'Atteindre le niveau 5', have: (p) => lvl(p), need: 5 }
      ]
    },
    {
      id: 'dunes', en: 'Sunset Dunes', es: 'Dunas del Ocaso', fr: 'Dunes du Couchant', accent: '#e0a860',
      goals: [
        { en: 'Win 5 runs', es: 'Gana 5 partidas', fr: 'Gagner 5 parties', have: (p) => p.wins || 0, need: 5 },
        { en: 'Play 100 hands', es: 'Juega 100 manos', fr: 'Jouer 100 mains', have: (p) => hands(p), need: 100 },
        { en: 'Win with 3 different decks', es: 'Gana con 3 barajas', fr: 'Gagner avec 3 decks', have: (p) => decks(p), need: 3 }
      ]
    },
    {
      id: 'peaks', en: 'Frozen Peaks', es: 'Picos Helados', fr: 'Pics Gelés', accent: '#8fc7e8',
      goals: [
        { en: 'Reach Player Level 15', es: 'Alcanza el nivel 15', fr: 'Atteindre le niveau 15', have: (p) => lvl(p), need: 15 },
        { en: 'Win 10 runs', es: 'Gana 10 partidas', fr: 'Gagner 10 parties', have: (p) => p.wins || 0, need: 10 },
        { en: 'Play 250 hands', es: 'Juega 250 manos', fr: 'Jouer 250 mains', have: (p) => hands(p), need: 250 }
      ]
    },
    {
      id: 'rim', en: 'Volcano Rim', es: 'Borde del Volcán', fr: 'Bord du Volcan', accent: '#e07a5f',
      goals: [
        { en: 'Reach Player Level 25', es: 'Alcanza el nivel 25', fr: 'Atteindre le niveau 25', have: (p) => lvl(p), need: 25 },
        { en: 'Win 20 runs', es: 'Gana 20 partidas', fr: 'Gagner 20 parties', have: (p) => p.wins || 0, need: 20 },
        { en: 'Win with 6 different decks', es: 'Gana con 6 barajas', fr: 'Gagner avec 6 decks', have: (p) => decks(p), need: 6 }
      ]
    },
    {
      id: 'orbit', en: 'Orbit', es: 'Órbita', fr: 'Orbite', accent: '#b79ac9',
      goals: [
        { en: 'Reach Player Rank 9', es: 'Alcanza el rango 9', fr: 'Atteindre le rang 9', have: (p) => rankTier(p), need: 9 },
        { en: 'Win 30 runs', es: 'Gana 30 partidas', fr: 'Gagner 30 parties', have: (p) => p.wins || 0, need: 30 },
        { en: 'Play 500 hands', es: 'Juega 500 manos', fr: 'Jouer 500 mains', have: (p) => hands(p), need: 500 }
      ]
    }
  ];

  const profile = () => { try { return (window.BOApp && BOApp.getProfile && BOApp.getProfile()) || {}; } catch (_) { return {}; } };
  const hands = (p) => Object.values(p.handCounts || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  const decks = (p) => Object.values(p.deckWins || {}).filter((v) => Number(v) > 0).length;
  const lvl = (p) => Number(p.progression && p.progression.level) || 1;
  const rankTier = (p) => { try { const cs = window.BOCloudSave; return cs && cs.playerRank ? cs.playerRank.read(p).tier : 1; } catch (_) { return 1; } };
  const label = (o) => o[loc()] || o.en;

  let overlay = null;
  let current = 0;

  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }

  function areaDone(area, p) { return area.goals.every((g) => g.have(p) >= g.need); }
  function unlocked(index, p) { return index === 0 || areaDone(AREAS[index - 1], p); }

  function close() { if (overlay) { overlay.remove(); overlay = null; document.removeEventListener('keydown', key); } }
  function key(e) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') { current = Math.max(0, current - 1); paint(); }
    else if (e.key === 'ArrowRight') { current = Math.min(AREAS.length - 1, current + 1); paint(); }
  }

  function banner(goal, p, accent) {
    const have = Math.max(0, Math.min(goal.have(p), goal.need));
    const done = have >= goal.need;
    const row = el('div', 'wm-goal');
    row.dataset.done = done ? 'true' : 'false';
    const top = el('div', 'wm-goal-top');
    top.appendChild(el('span', 'wm-goal-name', label(goal)));
    top.appendChild(el('span', 'wm-goal-count', have + ' ' + t('of') + ' ' + goal.need));
    row.appendChild(top);
    const bar = el('div', 'wm-bar');
    const fill = el('div', 'wm-fill');
    fill.style.width = Math.round((have / goal.need) * 100) + '%';
    fill.style.background = accent;
    bar.appendChild(fill);
    row.appendChild(bar);
    if (done) row.appendChild(el('span', 'wm-done', '✔ ' + t('done')));
    return row;
  }

  function paint() {
    if (!overlay) return;
    const p = profile();
    const area = AREAS[current];
    const panel = overlay.querySelector('.wm-panel');
    panel.replaceChildren();

    const head = el('div', 'wm-head');
    head.appendChild(el('h2', 'wm-title', t('title')));
    const idx = el('span', 'wm-index', (current + 1) + ' / ' + AREAS.length);
    head.appendChild(idx);
    panel.appendChild(head);

    const strip = el('div', 'wm-strip');
    AREAS.forEach((a, i) => {
      const b = el('button', 'wm-dot');
      b.type = 'button';
      b.dataset.area = a.id;
      b.dataset.current = String(i === current);
      b.dataset.done = String(areaDone(a, p));
      b.dataset.locked = String(!unlocked(i, p));
      b.style.setProperty('--wm-accent', a.accent);
      b.setAttribute('aria-label', label(a));
      b.addEventListener('click', () => { if (unlocked(i, p)) { current = i; paint(); } });
      strip.appendChild(b);
    });
    panel.appendChild(strip);

    const scene = el('div', 'wm-scene');
    scene.style.setProperty('--wm-accent', area.accent);
    scene.dataset.area = area.id;
    const locked = !unlocked(current, p);
    scene.appendChild(el('h3', 'wm-area', label(area) + (locked ? ' · ' + t('locked') : '')));
    const list = el('div', 'wm-goals');
    for (const g of area.goals) list.appendChild(banner(g, p, area.accent));
    scene.appendChild(list);
    panel.appendChild(scene);

    const actions = el('div', 'wm-actions');
    const prev = el('button', 'wm-btn', '← ' + t('prev'));
    prev.type = 'button';
    prev.disabled = current === 0;
    prev.addEventListener('click', () => { current = Math.max(0, current - 1); paint(); });
    const next = el('button', 'wm-btn', t('next') + ' →');
    next.type = 'button';
    next.disabled = current === AREAS.length - 1;
    next.addEventListener('click', () => { current = Math.min(AREAS.length - 1, current + 1); paint(); });
    const cl = el('button', 'wm-btn wm-primary', t('close'));
    cl.type = 'button';
    cl.addEventListener('click', close);
    actions.appendChild(prev); actions.appendChild(next); actions.appendChild(cl);
    panel.appendChild(actions);
  }

  function open() {
    if (overlay) { close(); return; }
    overlay = el('div', 'wm-overlay');
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    const panel = el('div', 'wm-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', t('title'));
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    paint();
    document.addEventListener('keydown', key);
  }

  function mount() {
    const badge = document.querySelector('#player-username-badge');
    if (!badge || !badge.parentNode || document.querySelector('#world-map-chip')) return !!badge;
    const chip = el('button', 'wm-chip', '🌍');
    chip.type = 'button';
    chip.id = 'world-map-chip';
    chip.setAttribute('aria-label', t('open'));
    chip.addEventListener('click', open);
    badge.parentNode.insertBefore(chip, badge);
    return true;
  }
  // Paint the planet behind the whole app once the document is ready.
  function planet(){ try { document.body.classList.add('bo-planet'); } catch (_) {} }
  if (document.body) planet(); else document.addEventListener('DOMContentLoaded', planet);
  const timer = setInterval(() => { if (mount()) clearInterval(timer); }, 500);

  const style = document.createElement('style');
  style.id = 'world-map-style';
  style.textContent = [
    '#world-map-chip{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;margin-right:6px;padding:0;border:2px solid #6b5a3e;border-radius:50%;background:#1b1b24;font-size:12px;line-height:1;cursor:pointer;vertical-align:middle}',
    '#world-map-chip:hover{border-color:#ffd166}',
    '.wm-overlay{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(4,7,15,.86);padding:14px}',
    '.wm-panel{width:min(520px,100%);max-height:90vh;overflow:auto;border:2px solid #2f6ea8;border-radius:10px;color:#eef6fa;font:14px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;background:radial-gradient(circle at 50% 128%,#2f86d8 0 38%,#1c5ea6 46%,#0d2f5a 58%,#071a33 64%,#071a3300 65%),radial-gradient(circle at 50% 128%,#7fc4ff55 0 42%,#7fc4ff00 47%),linear-gradient(#04070f,#071229 60%,#0a1c3a);box-shadow:0 16px 50px #000a;padding:14px}',
    '.wm-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px}',
    '.wm-title{margin:0;font-size:16px;letter-spacing:1px;color:#ffe89a}',
    '.wm-index{font-size:12px;color:#9fc4e0}',
    '.wm-strip{display:flex;gap:8px;margin-bottom:12px}',
    '.wm-dot{flex:1;height:26px;border:2px solid #4a6f92;border-radius:6px;background:#0b1c2e;cursor:pointer;position:relative}',
    '.wm-dot[data-current="true"]{border-color:#ffe89a;box-shadow:0 0 0 2px #ffe89a44}',
    '.wm-dot[data-done="true"]{background:var(--wm-accent)}',
    '.wm-dot[data-locked="true"]{opacity:.4;cursor:not-allowed}',
    '.wm-scene{background:#0b1626ee;border:2px solid #2f6ea8;border-radius:8px;padding:12px}',
    '.wm-area{margin:0 0 10px;font-size:14px;color:var(--wm-accent)}',
    '.wm-goals{display:grid;gap:8px}',
    '.wm-goal{background:#101f31;border-left:4px solid var(--wm-accent);border-radius:4px;padding:7px 9px}',
    '.wm-goal[data-done="true"]{background:#12301f}',
    '.wm-goal-top{display:flex;justify-content:space-between;gap:10px;font-size:12px}',
    '.wm-goal-name{color:#eef6fa}',
    '.wm-goal-count{color:#9fc4e0;white-space:nowrap}',
    '.wm-bar{height:7px;margin-top:6px;background:#1b2f45;border-radius:4px;overflow:hidden}',
    '.wm-fill{height:100%}',
    '.wm-done{display:inline-block;margin-top:5px;font-size:11px;color:#8ef0a8}',
    '.wm-actions{display:flex;gap:8px;margin-top:12px}',
    '.wm-btn{flex:1;min-height:40px;background:#12283f;color:#eef6fa;border:2px solid #4a6f92;border-radius:6px;font:inherit;cursor:pointer}',
    '.wm-btn:disabled{opacity:.4;cursor:not-allowed}',
    '.wm-btn:hover:not(:disabled){border-color:#ffe89a}',
    '.wm-primary{border-color:#ffe89a;color:#ffe89a}'
  ].join('\n');
  document.head.appendChild(style);

  window.BOWorldMap = { open, close, areas: AREAS.map((a) => a.id), _test: { hands, decks, lvl, rankTier } };
})();
