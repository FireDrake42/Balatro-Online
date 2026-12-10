'use strict';
/* Profile card: device-local avatar + profile screen.
   Deliberately isolated: one dedicated localStorage key that is NOT part of
   PROFILE, RUN, the rank receipts or the cloud backup, so nothing here can
   change the saved-game bytes or the restore sizing model. */
(function () {
  const KEY = 'danis-table.profile-card.v1';
  const MAX_AVATAR = 24576;          // data URL characters
  const SIZE = 128;                  // avatar edge, px
  const QUALITY = 0.72;
  const FLUSH_MS = 60000;            // playtime write cadence (never 1 Hz)

  const TEXT = {
    'en-US': {
      title: 'Profile', change: 'Change picture', remove: 'Remove picture',
      player: 'Player', level: 'Player level', xp: 'XP', rank: 'Rank',
      wins: 'Runs won', hands: 'Hands played', decks: 'Decks won',
      achievements: 'Achievements', since: 'Playing since', played: 'Time played',
      close: 'Close', none: 'No picture yet', refused: 'That picture is too large to store safely. Your saves were not touched.',
      pick: 'Choose a picture', hours: 'h', minutes: 'm', seconds: 's'
    },
    es: {
      title: 'Perfil', change: 'Cambiar foto', remove: 'Quitar foto',
      player: 'Jugador', level: 'Nivel de jugador', xp: 'XP', rank: 'Rango',
      wins: 'Partidas ganadas', hands: 'Manos jugadas', decks: 'Barajas ganadas',
      achievements: 'Logros', since: 'Jugando desde', played: 'Tiempo jugado',
      close: 'Cerrar', none: 'Aún sin foto', refused: 'Esa foto es demasiado grande para guardarla con seguridad. Tus partidas no se han tocado.',
      pick: 'Elegir una foto', hours: 'h', minutes: 'min', seconds: 's'
    },
    fr: {
      title: 'Profil', change: 'Changer la photo', remove: 'Retirer la photo',
      player: 'Joueur', level: 'Niveau de joueur', xp: 'XP', rank: 'Rang',
      wins: 'Parties gagnées', hands: 'Mains jouées', decks: 'Decks gagnés',
      achievements: 'Succès', since: 'Joue depuis', played: 'Temps de jeu',
      close: 'Fermer', none: 'Pas encore de photo', refused: 'Cette photo est trop lourde pour être stockée sans risque. Tes sauvegardes sont intactes.',
      pick: 'Choisir une photo', hours: 'h', minutes: 'min', seconds: 's'
    }
  };
  const t = (k) => {
    const loc = (window.BOApp && BOApp.language && BOApp.language.current && BOApp.language.current()) || 'en-US';
    const table = TEXT[loc] || TEXT['en-US'];
    return table[k] || TEXT['en-US'][k] || k;
  };

  function readCard() {
    let raw;
    try { raw = localStorage.getItem(KEY); } catch (_) { return null; }
    if (raw === null) return null;
    let v;
    try { v = JSON.parse(raw); } catch (_) { return null; }
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    if (v.version !== 1) return null;
    const avatar = v.avatar === null ? null : (typeof v.avatar === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.avatar) && v.avatar.length <= MAX_AVATAR ? v.avatar : undefined);
    if (avatar === undefined) return null;
    const firstSeen = Number.isSafeInteger(v.firstSeen) && v.firstSeen > 0 ? v.firstSeen : null;
    const seconds = Number.isSafeInteger(v.seconds) && v.seconds >= 0 ? v.seconds : 0;
    return { version: 1, avatar, firstSeen, seconds };
  }

  function writeCard(next) {
    const payload = JSON.stringify({ version: 1, avatar: next.avatar, firstSeen: next.firstSeen, seconds: next.seconds });
    const previous = (() => { try { return localStorage.getItem(KEY); } catch (_) { return null; } })();
    try {
      localStorage.setItem(KEY, payload);
      const back = localStorage.getItem(KEY);
      if (back !== payload) throw new Error('readback');
      return true;
    } catch (_) {
      try { if (previous === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, previous); } catch (_) {}
      return false;
    }
  }

  let card = readCard();
  if (!card) {
    card = { version: 1, avatar: null, firstSeen: Date.now(), seconds: 0 };
    // Absent or unreadable: create the baseline silently. A failure here just
    // means the profile card stays read-only for this session.
    writeCard(card);
  }

  // ---- playtime accumulator (batched, visibility aware) ----
  let pending = 0;
  let lastTick = document.visibilityState === 'visible' ? Date.now() : null;
  function accrue() {
    if (lastTick === null) return;
    const now = Date.now();
    const delta = now - lastTick;
    lastTick = now;
    if (delta > 0 && delta < 5 * 60 * 1000) pending += delta;
  }
  function flush() {
    accrue();
    if (pending < 1000) return;
    const add = Math.floor(pending / 1000);
    if (add <= 0) return;
    const next = { ...card, seconds: card.seconds + add };
    if (writeCard(next)) { card = next; pending -= add * 1000; }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { lastTick = Date.now(); }
    else { accrue(); lastTick = null; flush(); }
  });
  window.addEventListener('pagehide', flush);
  setInterval(flush, FLUSH_MS);

  // ---- helpers ----
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  function num(n) { return Number.isFinite(n) ? n.toLocaleString('en-US') : '0'; }
  function duration(total) {
    const s = Math.max(0, Math.floor(total || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return h > 0 ? h + t('hours') + ' ' + m + t('minutes') : m + t('minutes') + ' ' + (s % 60) + t('seconds');
  }
  function dateText(ms) {
    if (!ms) return '—';
    try { return new Date(ms).toLocaleDateString(); } catch (_) { return '—'; }
  }
  function profile() { try { return window.BOApp && BOApp.getProfile ? BOApp.getProfile() : null; } catch (_) { return null; } }
  function username() {
    const badge = document.querySelector('#player-username-badge');
    const text = (badge && badge.textContent || '').trim();
    return text && text !== 'Player' ? text : t('player');
  }
  function rankInfo(p) {
    try {
      const cs = window.BOCloudSave;
      if (!cs || !cs.playerRank || !p) return null;
      const state = cs.playerRank.read(p);
      const tier = cs.playerRank.tiers[state.tier - 1];
      return tier ? { tier: state.tier, name: tier.name, key: tier.key } : null;
    } catch (_) { return null; }
  }

  // ---- avatar chip in the header ----
  let chip = null;
  function paintChip() {
    if (!chip) return;
    chip.replaceChildren();
    if (card.avatar) {
      const img = el('img');
      img.src = card.avatar;
      img.alt = '';
      img.decoding = 'async';
      chip.appendChild(img);
      chip.dataset.hasPicture = 'true';
    } else {
      chip.appendChild(el('span', 'pc-initial', (username().replace(/^@/, '')[0] || '?').toUpperCase()));
      chip.dataset.hasPicture = 'false';
    }
  }
  function mountChip() {
    const badge = document.querySelector('#player-username-badge');
    if (!badge || !badge.parentNode) return false;
    if (chip && chip.isConnected) return true;
    chip = el('button', 'pc-chip');
    chip.type = 'button';
    chip.id = 'profile-card-chip';
    chip.setAttribute('aria-label', t('title'));
    chip.addEventListener('click', openProfile);
    badge.parentNode.insertBefore(chip, badge);
    paintChip();
    return true;
  }
  const mountTimer = setInterval(() => { if (mountChip()) clearInterval(mountTimer); }, 500);

  // ---- profile modal ----
  let overlay = null;
  function row(label, value) {
    const r = el('div', 'pc-row');
    r.appendChild(el('span', 'pc-label', label));
    r.appendChild(el('span', 'pc-value', String(value)));
    return r;
  }
  function closeProfile() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
  }
  function openProfile() {
    if (overlay) { closeProfile(); return; }
    const p = profile() || {};
    const prog = p.progression || {};
    const rank = rankInfo(p);
    const hands = Object.values(p.handCounts || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    const decksWon = Object.values(p.deckWins || {}).filter((v) => Number(v) > 0).length;

    overlay = el('div', 'pc-overlay');
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeProfile(); });
    const panel = el('div', 'pc-panel');
    // Excellent rank and above frame the whole card in gold. Display only:
    // it reads the committed PROFILE, claims nothing and stores nothing.
    if (rank && rank.tier >= 9) panel.dataset.rankFrame = 'gold';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', t('title'));

    const head = el('div', 'pc-head');
    const big = el('div', 'pc-avatar');
    if (card.avatar) { const i = el('img'); i.src = card.avatar; i.alt = ''; big.appendChild(i); }
    else big.appendChild(el('span', 'pc-initial', (username().replace(/^@/, '')[0] || '?').toUpperCase()));
    head.appendChild(big);
    const id = el('div', 'pc-id');
    id.appendChild(el('h2', 'pc-name', username()));
    if (rank) id.appendChild(el('p', 'pc-rank', t('rank') + ': ' + rank.name));
    head.appendChild(id);
    panel.appendChild(head);

    const body = el('div', 'pc-body');
    body.appendChild(row(t('level'), num(prog.level || 1)));
    if (prog.totalXp !== undefined) body.appendChild(row(t('xp'), num(prog.totalXp)));
    body.appendChild(row(t('rank'), rank ? rank.name : '—'));
    body.appendChild(row(t('wins'), num(p.wins || 0)));
    body.appendChild(row(t('hands'), num(hands)));
    body.appendChild(row(t('decks'), num(decksWon)));
    body.appendChild(row(t('achievements'), num((p.achievements || []).length)));
    body.appendChild(row(t('since'), dateText(card.firstSeen)));
    body.appendChild(row(t('played'), duration(card.seconds + Math.floor(pending / 1000))));
    panel.appendChild(body);

    const actions = el('div', 'pc-actions');
    const file = el('input');
    file.type = 'file';
    file.accept = 'image/*';
    file.hidden = true;
    file.addEventListener('change', () => pickFile(file));
    const pick = el('button', 'pc-btn pc-primary', t('change'));
    pick.type = 'button';
    pick.addEventListener('click', () => file.click());
    actions.appendChild(file);
    actions.appendChild(pick);
    if (card.avatar) {
      const rm = el('button', 'pc-btn', t('remove'));
      rm.type = 'button';
      rm.addEventListener('click', () => { const next = { ...card, avatar: null }; if (writeCard(next)) { card = next; paintChip(); openProfile(); closeProfile(); openProfile(); } });
      actions.appendChild(rm);
    }
    const close = el('button', 'pc-btn', t('close'));
    close.type = 'button';
    close.addEventListener('click', closeProfile);
    actions.appendChild(close);
    panel.appendChild(actions);

    const note = el('p', 'pc-note');
    note.id = 'pc-note';
    panel.appendChild(note);

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    close.focus();
    document.addEventListener('keydown', escClose);
  }
  function escClose(e) { if (e.key === 'Escape') { closeProfile(); document.removeEventListener('keydown', escClose); } }

  function pickFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = SIZE; canvas.height = SIZE;
        const ctx = canvas.getContext('2d');
        const scale = Math.max(SIZE / img.width, SIZE / img.height);
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        ctx.drawImage(img, Math.round((SIZE - w) / 2), Math.round((SIZE - h) / 2), w, h);
        let data = canvas.toDataURL('image/jpeg', QUALITY);
        if (data.length > MAX_AVATAR) data = canvas.toDataURL('image/jpeg', 0.5);
        const note = document.getElementById('pc-note');
        if (data.length > MAX_AVATAR) { if (note) note.textContent = t('refused'); return; }
        const next = { ...card, avatar: data };
        if (!writeCard(next)) { if (note) note.textContent = t('refused'); return; }
        card = next; paintChip(); closeProfile(); openProfile();
      };
      img.onerror = () => { const note = document.getElementById('pc-note'); if (note) note.textContent = t('refused'); };
      img.src = String(reader.result);
    };
    reader.onerror = () => { const note = document.getElementById('pc-note'); if (note) note.textContent = t('refused'); };
    reader.readAsDataURL(file);
    input.value = '';
  }

  // ---- styles (kept local so no shared stylesheet changes) ----
  const style = document.createElement('style');
  style.id = 'profile-card-style';
  style.textContent = [
    '#profile-card-chip{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;margin-right:6px;padding:0;border:2px solid #6b5a3e;border-radius:50%;background:#1b1b24;color:#ffd166;font:700 11px/1 ui-monospace,monospace;cursor:pointer;overflow:hidden;vertical-align:middle;image-rendering:pixelated}',
    '#profile-card-chip img{width:100%;height:100%;object-fit:cover;image-rendering:pixelated}',
    '#profile-card-chip:hover{border-color:#ffd166}',
    '.pc-overlay{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(8,8,14,.78);padding:16px}',
    '.pc-panel{width:min(420px,100%);max-height:88vh;overflow:auto;background:#14141d;color:#f2efe6;border:2px solid #6b5a3e;border-radius:10px;padding:16px;font:14px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;box-shadow:0 12px 40px rgba(0,0,0,.6)}',
    '.pc-head{display:flex;gap:12px;align-items:center;margin-bottom:12px}',
    '.pc-avatar{width:64px;height:64px;flex:0 0 64px;border:2px solid #6b5a3e;border-radius:8px;background:#1b1b24;display:flex;align-items:center;justify-content:center;overflow:hidden;image-rendering:pixelated}',
    '.pc-avatar img{width:100%;height:100%;object-fit:cover;image-rendering:pixelated}',
    '.pc-initial{color:#ffd166;font-weight:700;font-size:22px}',
    '.pc-name{margin:0;font-size:18px;color:#ffd166}',
    '.pc-rank{margin:2px 0 0;font-size:12px;color:#9fd6a0}',
    '.pc-body{border-top:1px solid #33334a;border-bottom:1px solid #33334a;padding:8px 0;margin-bottom:12px}',
    '.pc-row{display:flex;justify-content:space-between;gap:12px;padding:3px 0}',
    '.pc-label{color:#a9a6b8}',
    '.pc-value{color:#f2efe6;text-align:right}',
    '.pc-actions{display:flex;gap:8px;flex-wrap:wrap}',
    '.pc-btn{background:#232334;color:#f2efe6;border:2px solid #4a4a68;border-radius:6px;padding:7px 12px;font:inherit;cursor:pointer}',
    '.pc-btn:hover{border-color:#ffd166}',
    '.pc-primary{border-color:#ffd166;color:#ffd166}',
    '.pc-note{min-height:1em;margin:8px 0 0;font-size:12px;color:#ff9d9d}',
    '.pc-panel[data-rank-frame="gold"]{border-color:#d8b83c;box-shadow:0 0 0 2px rgba(216,184,60,.32),0 12px 40px rgba(0,0,0,.6)}',
    '.pc-panel[data-rank-frame="gold"] .pc-avatar{border-color:#d8b83c;box-shadow:0 0 0 2px rgba(216,184,60,.28)}',
    '.pc-panel[data-rank-frame="gold"] .pc-head{border-bottom:1px solid rgba(216,184,60,.35);padding-bottom:10px}'
  ].join('\n');
  document.head.appendChild(style);

  window.BOProfileCard = {
    key: KEY,
    read: () => (card ? { ...card } : null),
    username,
    open: openProfile,
    close: closeProfile,
    _test: { maxAvatar: MAX_AVATAR, size: SIZE, flush }
  };
})();
