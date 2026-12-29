(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./potions'), require('./emerald-poker-events'), require('./late-level-rules'), require('./xp-cost-policy'), require('./emerald-slots'));
  else root.BOProgress = factory(root.BOPotions, root.BOEmeraldPokerEvents, root.BOLateLevels, root.BOXPCostPolicy, root.BOEmeraldSlots);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (POT, EVENTS, LL, XP, SL) {
  'use strict';

  // Profile-only arithmetic. Callers provide ordered gameplay receipts and time.
  var MAX_PLAYER_LEVEL = 100, MAX_FAUCET_LEVEL = 50;
  // v19-27·a: all whole-Ante level caps removed. Player XP levels freely
  // from 1 to MAX_PLAYER_LEVEL; the empty export stays for old readers.
  var CAP_THRESHOLDS = Object.freeze([]);
  var LEGACY_CAPS = [10, 20, 30, 35, MAX_PLAYER_LEVEL];
  var COSTS = [100, 150, 250, 375, 500, 750, 1000, 1300, 1700, 2500, 3000, 3500, 4000, 4500, 5000, 6200, 7500, 8900, 10000, 15000, 17500, 20000, 22500, 25000];
  var EXTENDED_COSTS = [30000, 35000, 40000, 45000, 60000, 80000, 87500, 90000, 95000];
  // Thresholds are TOTAL successful lifetime claims, never claims spent per tier.
  // Explicit working transition interpretation, not player XP: 30->31 through
  // 39->40 cost 3100..4000; 40->41 through 49->50 use the next ten values.
  // "5.9" means 5.9K in that range. Level 50 is terminal, not a free transition.
  var CLAIM_REQUIREMENTS = [10, 25, null, 50, 75, 100, 200, 350, 500, 750, 1000, 1300, 1400, null, 1500, 1600, 1700, 1800, 1900, 2000, 2100, 2200, 2300, 2400, 2500, 2600, 2700, 2800, 2900, 3100, 3200, 3300, 3400, 3500, 3600, 3700, 3800, 3900, 4000, 4000, 4200, 4400, 4600, 4800, 5000, 5300, 5600, 5900, 6000, null];
  var SUFFIXES = ['K', 'M', 'B', 'T', 'Qa', 'Qi'];
  var MAX_SAFE = Number.MAX_SAFE_INTEGER;
  var own = function (object, key) { return Object.prototype.hasOwnProperty.call(object, key); };
  var record = function (value) { return value !== null && typeof value === 'object' && !Array.isArray(value); };
  var nonnegative = function (value) { return typeof value === 'number' && Number.isFinite(value) && value >= 0; };
  var integer = function (value, min, max) { return Number.isSafeInteger(value) && value >= min && value <= max; };
  var identifier = function (value) { return typeof value === 'string' && value.trim().length > 0; };
  function put(object, key, value) {
    Object.defineProperty(object, key, {value: value, enumerable: true, writable: true, configurable: true});
  }
  // v19-49-hotfix1: bounded ledgers. Foldable receipt ids and old run cursors
  // are kept as compact 64-bit hash proofs instead of repeated strings. Explicit
  // entries always win and remain the recent window; all lookups stay exact.
  var FOLD_RECENT = 64;
  function foldHash(value) {
    var a = 2166136261 >>> 0, b = 2246822507 >>> 0;
    for (var i = 0; i < value.length; i++) {
      var c = value.charCodeAt(i);
      a = Math.imul(a ^ c, 16777619) >>> 0;
      b = Math.imul(b ^ c, 2246822519) >>> 0;
    }
    var pad = function (n) { var t = (n >>> 0).toString(36); return '0000000'.slice(t.length) + t; };
    return pad(a) + pad(b);
  }
  function foldableReceipt(id) {
    return id.indexOf('rank-round:') === 0 || id.indexOf('krillion-dive:') === 0 ||
      id.indexOf('emerald-poker:') === 0 || id.indexOf('emerald-highlow:') === 0;
  }
  function foldHas(fold, hash) {
    return typeof fold === 'string' && fold.length > 0 && (fold + '|').indexOf('|' + hash + '|') !== -1;
  }
  // The last canonical folds this code wrote itself, with their hashes as a set.
  // Only an exactly equal string matches, so nothing unchecked is ever trusted.
  var CANON_FOLDS = [];
  function canonFold(value) {
    if (typeof value !== 'string' || value === '') return null;
    for (var i = 0; i < CANON_FOLDS.length; i++) if (CANON_FOLDS[i].text === value) return CANON_FOLDS[i].set;
    return null;
  }
  function rememberFold(text) {
    if (!text || canonFold(text)) return;
    CANON_FOLDS.unshift({text: text, set: new Set(text.slice(1).split('|'))});
    if (CANON_FOLDS.length > 3) CANON_FOLDS.length = 3;
  }
  function parseHashFold(value, label) {
    if (value === undefined) return [];
    if (typeof value !== 'string' || (value !== '' && !/^(?:\|[0-9a-z]{14})+$/.test(value))) throw new RangeError('Invalid saved ' + label + ' fold.');
    if (value === '') return [];
    return value.slice(1).split('|');
  }
  function parseCursorFold(value, label) {
    if (value === undefined) return {};
    if (typeof value !== 'string' || (value !== '' && !/^(?:\|[0-9a-z]{14}:(?:0|[1-9][0-9]*))+$/.test(value))) throw new RangeError('Invalid saved ' + label + ' fold.');
    var out = {};
    if (value === '') return out;
    value.slice(1).split('|').forEach(function (part) {
      var at = part.indexOf(':'), n = Number(part.slice(at + 1));
      if (!integer(n, 0, MAX_SAFE)) throw new RangeError('Invalid saved ' + label + ' fold.');
      out[part.slice(0, at)] = n;
    });
    return out;
  }
  function formatHashFold(hashes) {
    var list = Object.keys(hashes).sort();
    return list.length ? '|' + list.join('|') : null;
  }
  function formatCursorFold(map) {
    var list = Object.keys(map).sort();
    if (!list.length) return null;
    return '|' + list.map(function (h) { return h + ':' + map[h]; }).join('|');
  }
  function cursorValue(p, id) {
    if (p && record(p.cursors) && own(p.cursors, id)) return p.cursors[id];
    if (p && typeof p.cursorsFold === 'string' && p.cursorsFold) {
      var map = parseCursorFold(p.cursorsFold, 'run cursor');
      var h = foldHash(id);
      if (own(map, h)) return map[h];
    }
    return undefined;
  }
  function receiptHas(p, id) {
    if (p && record(p.receipts) && p.receipts[id] === true) return true;
    return !!(p && foldHas(p.receiptsFold, foldHash(id)));
  }
  function setCursor(p, id, value) {
    if (!record(p.cursors)) p.cursors = {};
    put(p.cursors, id, value);
    if (typeof p.cursorsFold === 'string' && p.cursorsFold) {
      var map = parseCursorFold(p.cursorsFold, 'run cursor');
      delete map[foldHash(id)];
      var formatted = formatCursorFold(map);
      if (formatted) p.cursorsFold = formatted; else delete p.cursorsFold;
    }
  }
  function preservedCursorIds(p) {
    var keep = {};
    if (p && record(p.capProgress) && record(p.capProgress.runs)) Object.keys(p.capProgress.runs).forEach(function (id) { keep[id] = true; });
    var typed = p && record(p.xpDiscountSavings) ? p.xpDiscountSavings : null;
    if (typed) {
      var addId = function (id) {
        var m = typeof id === 'string' ? /^balatro:(.+):([1-9][0-9]*)$/.exec(id) : null;
        if (m) keep[m[1]] = true;
      };
      if (typed.activation && typed.activation.kind === 'balatro') addId(typed.activation.id);
      if (typed.player && Array.isArray(typed.player.transitions)) typed.player.transitions.forEach(function (row) {
        if (row && own(row, 'stakeXp10') && row.source && row.source.kind === 'balatro') addId(row.source.id);
      });
    }
    return keep;
  }
  function compactFold(p) {
    // Reinsert fold fields in one fixed order so normalize is byte-idempotent.
    // Capture all four inputs before deleting anything.
    var explicit = {}, fold = {}, oldFold = p.receiptsFold, known = canonFold(oldFold), foldList = known ? null : parseHashFold(oldFold, 'XP receipt');
    var raw = record(p.receipts) ? p.receipts : {};
    var cur = {}, cmap = {}, cf = parseCursorFold(p.cursorsFold, 'run cursor');
    var rawCur = record(p.cursors) ? p.cursors : {};
    delete p.receipts; delete p.receiptsFold; delete p.cursors; delete p.cursorsFold;
    // Receipts: preserve recent foldable entries and every non-foldable proof.
    var foldable = Object.keys(raw).filter(function (id) { return foldableReceipt(id) && raw[id] === true; });
    var keepRecent = {};
    foldable.slice(Math.max(0, foldable.length - FOLD_RECENT)).forEach(function (id) { keepRecent[id] = true; });
    var drop = [], fresh = [], kept = [];
    Object.keys(raw).forEach(function (id) {
      if (raw[id] !== true) return;
      if (!foldableReceipt(id)) { put(explicit, id, true); drop.push(foldHash(id)); }
    });
    foldable.forEach(function (id) {
      if (keepRecent[id]) { put(explicit, id, true); kept.push(foldHash(id)); }
      else fresh.push(foldHash(id));
    });
    var rf;
    // Nothing leaves or enters an already canonical fold: the same text results.
    if (known && !drop.concat(kept).some(function (h) { return known.has(h); }) && fresh.every(function (h) { return known.has(h); })) rf = oldFold;
    else {
      (foldList || parseHashFold(oldFold, 'XP receipt')).forEach(function (h) { fold[h] = true; });
      drop.forEach(function (h) { delete fold[h]; });
      fresh.forEach(function (h) { fold[h] = true; });
      kept.forEach(function (h) { delete fold[h]; });
      rf = formatHashFold(fold);
      rememberFold(rf);
    }
    if (Object.keys(explicit).length) p.receipts = explicit; else delete p.receipts;
    if (rf) p.receiptsFold = rf; else delete p.receiptsFold;
    // Cursors: preserve protected ids; keep recent 64 others explicit.
    Object.keys(cf).forEach(function (h) { cmap[h] = cf[h]; });
    var keep = preservedCursorIds(p);
    var cursorIds = Object.keys(rawCur).filter(function (id) { return identifier(id) && integer(rawCur[id], 0, MAX_SAFE); });
    var free = cursorIds.filter(function (id) { return !keep[id]; });
    var keepCur = {};
    free.slice(Math.max(0, free.length - FOLD_RECENT)).forEach(function (id) { keepCur[id] = true; });
    cursorIds.forEach(function (id) {
      if (keep[id]) { put(cur, id, rawCur[id]); delete cmap[foldHash(id)]; }
    });
    free.forEach(function (id) {
      if (keepCur[id]) { put(cur, id, rawCur[id]); delete cmap[foldHash(id)]; }
      else cmap[foldHash(id)] = rawCur[id];
    });
    p.cursors = cur;
    var cfs = formatCursorFold(cmap);
    if (cfs) p.cursorsFold = cfs; else delete p.cursorsFold;
  }
  // Cost policy activation can append xpDiscountSavings after capProgress when
  // an earlier zero-XP commit already created capProgress. Normalization assigns
  // the policy first, so keep the live and normalized JSON key order identical.
  function canonicalCostOrder(p) {
    if (!own(p, 'xpDiscountSavings') || !own(p, 'capProgress')) return;
    var discount = p.xpDiscountSavings, cap = p.capProgress;
    var keys = Object.keys(p), ordered = {};
    keys.forEach(function (key) {
      if (key === 'xpDiscountSavings') return;
      if (key === 'capProgress') {
        put(ordered, 'xpDiscountSavings', discount);
        put(ordered, 'capProgress', cap);
      } else put(ordered, key, p[key]);
    });
    keys.forEach(function (key) { delete p[key]; });
    Object.keys(ordered).forEach(function (key) { put(p, key, ordered[key]); });
  }
  // The Faucet record always keeps the exact key order the normalizer rebuilds.
  // An optional receipt added late (observed WAIT, ocean, potion) would otherwise
  // sit last and make an identical live record read as a different saved image.
  var FAUCET_ORDER = ['level','claims','totalClaims','nextClaimAt','lastClaimAt','pokerClaims','gameSpeedCooldown','oceanWait','cooldownPotionReceipts','cooldownPotionApplied','coinRemainderHundredths','earnedLifetimeHundredths','lifetimeEarningsKnown','daily','runQualifications'];
  function canonicalFaucetOrder(f) {
    if (!record(f)) return f;
    var before = Object.keys(f), known = FAUCET_ORDER.filter(function (key) { return own(f, key); });
    var after = known.concat(before.filter(function (key) { return FAUCET_ORDER.indexOf(key) < 0; }));
    if (after.join() === before.join()) return f;
    var values = after.map(function (key) { return f[key]; });
    before.forEach(function (key) { delete f[key]; });
    after.forEach(function (key, i) { put(f, key, values[i]); });
    return f;
  }
  function validLevel(level) {
    if (!integer(level, 1, MAX_PLAYER_LEVEL)) throw new RangeError('Player level must be an integer from 1 to 100.');
    return level;
  }
  function potionContext(config) {
    // Both fields are opt-in: loading this module alone never changes old saves.
    var neutral = {potionId: null, xpMultiplier: 1, xpCostMultiplier: 1, cooldownMultiplier: 1};
    if (!config || !own(config, 'potionState') || !own(config, 'now')) return {effects: neutral, active: null};
    if (!nonnegative(config.now) || config.now > MAX_SAFE) throw new RangeError('Potion configuration time must be a finite safe timestamp.');
    if (!POT) throw new TypeError('The pure potion model is required for potion-aware XP configuration.');
    var state = POT.normalize(config.potionState), now = Math.floor(config.now);
    return {effects: POT.effectsAt(state, now), active: POT.current(state, now)};
  }
  function optionalData(object, key) {
    if (!record(object) || !own(object, key)) return undefined;
    var d = Object.getOwnPropertyDescriptor(object, key);
    if (!d || !d.enumerable || !own(d, 'value')) throw new TypeError('Poker context requires enumerable data fields.');
    return d.value;
  }
  function pokerEffects(config, at) {
    if (!record(config) || !own(config, 'pokerEvents')) return {zeroCooldowns:false,cooldownMultiplier:1,faucetMultiplier:1,scoreMultiplier:1,xpMultiplier:1,xpWindow:null};
    var state=optionalData(config,'pokerEvents'),now=at===undefined?optionalData(config,'now'):at;
    if (!EVENTS || !EVENTS.validate(state)) throw new TypeError('Poker event configuration needs its strict ledger.');
    return EVENTS.effectsAt(state,now);
  }
  function pokerCooldownDuration(duration, config, at) {
    if (!record(config) || !own(config, 'pokerEvents')) return duration;
    if (!EVENTS || typeof EVENTS.cooldownDuration !== 'function') throw new TypeError('The strict Poker cooldown model is required.');
    return EVENTS.cooldownDuration(duration,optionalData(config,'pokerEvents'),at===undefined?optionalData(config,'now'):at);
  }
  function pokerXpMultiplier(config, at) {
    var effects=pokerEffects(config,at);
    if (!record(config) || !own(config,'pokerXpMultiplier')) return effects.xpMultiplier;
    var value=optionalData(config,'pokerXpMultiplier');
    if (value!==1&&value!==2) throw new TypeError('Poker XP snapshot must be exactly 1 or 2.');
    return value;
  }
  function pokerClaims(source) {
    capDataKeys(source,['total','lastSerial','lastRoundId']);
    if (!integer(source.total,100,MAX_SAFE)||source.total%100!==0||!integer(source.lastSerial,source.total/100,MAX_SAFE)||source.lastRoundId!=='poker:'+source.lastSerial) throw new RangeError('Invalid earned Poker faucet progression receipt.');
    return {total:source.total,lastSerial:source.lastSerial,lastRoundId:source.lastRoundId};
  }
  function combinedClaims(f) {
    var total=f.totalClaims+(f.pokerClaims?f.pokerClaims.total:0);
    if (!integer(total,0,MAX_SAFE)) throw new RangeError('Combined faucet claim progression overflow.');
    return total;
  }
  function discountCost(required) {
    if (required === null) return null;
    if (!integer(required, 1, MAX_SAFE)) throw new RangeError('Discounted XP costs require positive safe integer base costs.');
    // Exact ceil(9*n/10), minimum one: avoid .9 floating-point rounding at MAX_SAFE.
    return Math.max(1, Math.floor(required / 10) * 9 + Math.ceil((required % 10) * 9 / 10));
  }
  function copyCooldownReceipts(source) {
    if (!record(source)) throw new RangeError('Invalid saved cooldown potion receipts.');
    var out = {};
    Object.keys(source).forEach(function (uid) {
      if (!identifier(uid) || source[uid] !== true) throw new RangeError('Invalid saved cooldown potion receipt.');
      put(out, uid, true);
    });
    return out;
  }
  function rememberCooldown(f, uid) {
    if (!f.cooldownPotionReceipts) f.cooldownPotionReceipts = {};
    put(f.cooldownPotionReceipts, uid, true);
  }
  function playerCosts(config) {
    if (config !== undefined && !record(config)) throw new TypeError('Player XP configuration must be an object.');
    pokerXpMultiplier(config);deckXpMultiplier(config);modeXpMultiplier(config);if(record(config)&&own(config,'pokerLevel'))optionalData(config,'pokerLevel');
    var table = COSTS.concat([null], EXTENDED_COSTS);
    while (table.length < MAX_PLAYER_LEVEL) table.push(null);
    function supplied(key) { return config && own(config, key) && config[key] !== null && config[key] !== undefined; }
    if (supplied('level25Cost')) {
      if (!integer(config.level25Cost, 1, MAX_SAFE)) throw new RangeError('Configured level 25 XP cost must be a positive safe integer.');
      table[24] = config.level25Cost;
    }
    if (supplied('exponentialBase') && (!nonnegative(config.exponentialBase) || config.exponentialBase === 0)) {
      throw new RangeError('Configured exponential XP base must be a finite positive number.');
    }
    if (supplied('exponentialFactor') && (!nonnegative(config.exponentialFactor) || config.exponentialFactor <= 1)) {
      throw new RangeError('Configured exponential XP factor must be finite and greater than 1.');
    }
    // Neither the missing cost at 25 nor either growth parameter has a default.
    if (supplied('exponentialBase') && supplied('exponentialFactor')) {
      for (var level = 35; level < MAX_PLAYER_LEVEL; level++) {
        var required = Math.ceil(config.exponentialBase * Math.pow(config.exponentialFactor, level - 35));
        if (!nonnegative(required) || required === 0) throw new RangeError('Configured exponential XP cost overflows at level ' + level + '.');
        table[level - 1] = required;
      }
    }
    // Level 10 permanently halves future player-level requirements. Earlier
    // transitions stay unchanged: no retroactive XP refund or earned-level reset.
    // Keep this as the new base so potion savings track only their extra 10%.
    table = table.map(function (required, index) {
      return index >= 9 && required !== null ? Math.ceil(required / 2) : required;
    });
    table = table.map(function(required,index){return index>=19&&required!==null?Math.floor(required/5)*3+Math.ceil(required%5*3/5):required;});
    // Level 30 adds another permanent 30% reduction from 30->31 onward.
    // Preserve prior ceilings: exact ceil(7*n/10), without unsafe 7*n.
    // No refunds for earned levels; potion savings still track only extra 10%.
    table = table.map(function (required, index) {
      return index >= 29 && required !== null ? Math.max(1, Math.floor(required / 10) * 7 + Math.ceil((required % 10) * 7 / 10)) : required;
    });
    // Explicit outgoing n->n+1 prices are FINAL normal requirements: overlay
    // after permanent reductions, before snapshotting the Potion's extra saving.
    // Missing configuration never changes the pure module's historic defaults.
    if (config && own(config, 'costOverrides')) {
      var overrideField = Object.getOwnPropertyDescriptor(config, 'costOverrides');
      if (!own(overrideField, 'value') || !overrideField.enumerable) throw new TypeError('XP cost overrides require an enumerable data field.');
      var overrides = overrideField.value;
      if (!record(overrides) || (Object.getPrototypeOf(overrides) !== Object.prototype && Object.getPrototypeOf(overrides) !== null)) {
        throw new TypeError('XP cost overrides must be a plain outgoing-level map.');
      }
      Reflect.ownKeys(overrides).forEach(function (key) {
        if (typeof key !== 'string' || !/^[1-9][0-9]?$/.test(key)) throw new RangeError('XP cost override levels must be canonical integers from 1 to 99.');
        var entry = Object.getOwnPropertyDescriptor(overrides, key);
        if (!own(entry, 'value') || !entry.enumerable || !integer(entry.value, 1, MAX_SAFE)) {
          throw new RangeError('XP cost overrides require enumerable positive safe integer costs.');
        }
        table[Number(key) - 1] = entry.value;
      });
    }
    // Newly unlocked future transitions only. Keep the Level40 reduction at50+;
    // reaching50 (outgoing49) alone is exempt. Earlier earned levels/totalXP
    // are never reconstructed, reset or refunded. Apply after final old prices.
    table = table.map(function (required, index) {
      if (required === null) return null;
      if (index >= 39 && index !== 48) required = Math.max(1, Math.floor(required / 10) * 8 + Math.ceil((required % 10) * 8 / 10));
      return index >= 49 ? discountCost(required) : required;
    });
    // Confirmed FINAL outgoing50..99 prices override old exponential placeholders,
    // after permanent discounts and before any currently earned Potion saving.
    if (!LL) throw new Error('Keep late-level-rules.js and late-level-costs.js with progression.js.');
    for (var late = 50; late < 100; late++) table[late - 1] = LL.normalCost(late);
    var baseCosts = table.slice(), effects = potionContext(config).effects;
    if (effects.xpCostMultiplier === 0.9) table = table.map(discountCost);
    table.baseCosts = baseCosts;
    // Only the Joker multiplier is contextual; never snapshot the XP bank here.
    table.jokerXpMultiplier = jokerXpMultiplier(config);
    table.costContext = record(config) && own(config, 'costContext') ? optionalData(config, 'costContext') : null;
    table.sourceKind = record(config) && typeof config.sourceKind === 'string' ? config.sourceKind : 'other';
    table.sourceAt = record(config) && own(config, 'now') ? config.now : 0;
    // Historical EI5 receipts replay the exact pre-RCI settlement law.
    table.legacyLevelInterest = config?.legacyLevelInterest === true;
    // The new native stream retires the choice, not its stored history.
    table.liveLevelInterest = !table.legacyLevelInterest && config?.levelInterestPolicy !== 2;
    return table;
  }
  function cost(level, config) { validLevel(level); return playerCosts(config)[level - 1]; }
  // Read-only roadmap quote against the ACTUAL current policy, never a fake Player level.
  function costForProfile(p, level, config) { requireProfile(p); var quoted = cost(level, config), policy = XP.read(p); return quoted === null ? null : XP.price(level, quoted, quoted, policy); }
  function jokerXpMultiplier(config) {
    var m=record(config)&&own(config,'jokerXpMultiplier')?config.jokerXpMultiplier:1;
    if(!nonnegative(m)||m<1||m>MAX_SAFE)throw new TypeError('Joker XP multiplier must be finite, at least one and safe.');
    return m;
  }
  function deckXpMultiplier(config) {
    var m=record(config)&&own(config,'deckXpMultiplier')?optionalData(config,'deckXpMultiplier'):1;
    if(m!==1&&m!==3)throw new RangeError('The deck XP multiplier must be 1 or 3.');
    return m;
  }
  function modeXpMultiplier(config) {
    var m=record(config)&&own(config,'modeXpMultiplier')?optionalData(config,'modeXpMultiplier'):1;
    if(m!==1&&m!==1.5)throw new RangeError('The difficulty mode XP multiplier must be 1 or 1.5.');
    return m;
  }
  function interestCostMultiplier(p, config) {
    requireProfile(p); validLevel(p.level); validateXp(p.xp); jokerXpMultiplier(config);
    // Retained read-only API: earning capped interest never penalizes XP costs.
    return 1;
  }
  function currentCost(p, table) {
    var potion = table[p.level - 1], policy = record(p.xpDiscountSavings) ? p.xpDiscountSavings : null;
    return {required: potion === null ? null : XP.price(p.level, table.baseCosts[p.level - 1], potion, policy), interestCostMultiplier: 1};
  }
  function manualXpMultiplier(level,config) {return level>=22&&(!record(config)||config.xpSource!=='passive')?1.2:1;}
  // An absent/other source is deliberately NOT Balatro: surveys, passive XP,
  // faucet, offers and companion tables retain their independent policies.
  function balatroXpMultiplier(level,config) {return level>=31&&record(config)&&(config.xpSource==='balatro'||config.sourceKind==='balatro')?1.1:1;}
  function extraRewardMultiplier(config) {
    var m=record(config)&&own(config,'extraRewardMultiplier')?optionalData(config,'extraRewardMultiplier'):1;
    if(m!==1&&m!==6)throw new RangeError('The timed extra XP multiplier must be 1 or 6.');
    if(m===1)return 1;
    var kind=record(config)&&own(config,'sourceKind')?optionalData(config,'sourceKind'):null;
    if(typeof kind!=='string'||!/^[a-z][a-z0-9:-]{0,63}$/.test(kind))throw new TypeError('Extra XP requires a canonical sourceKind.');
    // Never boost Emerald Poker (including strict/derived sub-kinds) or either
    // explicitly excluded Triple outcome. Double-seven is intentionally eligible.
    if(/^(?:emerald-poker|poker|strict-poker)(?:$|[-:])/.test(kind)||/^(?:slots[-:])?triple-(?:emerald|seven|7)(?:$|[-:])/.test(kind))return 1;
    return m;
  }
  function coinSourceMultiplier(config) {
    var m=record(config)&&own(config,'coinSourceMultiplier')?optionalData(config,'coinSourceMultiplier'):1;
    if(m!==1&&m!==1.7)throw new RangeError('The timed coin multiplier must be 1 or 1.7.');
    return m;
  }
  // New earned rewards only: never double a stored bank, cost/refund or an
  // already-final capped payment. Evaluate before this award can level up.
  function earnedXpMultiplier(level) {validLevel(level);return level>=52?2:1;}
  function buffs(level) {
    validLevel(level);
    return {
      music: level >= 2, interest: level >= 3,
      jokerBaseSlots: level >= 35 ? 6 : level >= 5 ? 5 : level >= 4 ? 4 : 3,
      selectionLimit: level >= 35 ? 6 : 5, handSizeBonus: level >= 43 ? 1 : 0,
      numberSuffixes: level >= 7, passiveXp: level >= 9, themes: level >= 10, potions: level >= 12, bossDisable: false,
      xpMultiplier: level >= 15 ? 2 : 1, luckMultiplier: level >= 57 ? 1.375 : level >= 17 ? 1.25 : 1,
      enhancedLevelsUI: level >= 18, bossEffectMoney: 0, packOptionBonus: level >= 19 ? 1 : 0,
      runStartingMoneyBonus: level >= 59 ? 6 : level >= 6 ? 1 : 0, balatroXpMultiplier: level >= 31 ? 1.1 : 1,
      potionSlots: level >= 47 ? 4 : level >= 40 ? 3 : 2, stockDurationMs: level >= 40 ? 60000 : 600000,
      richerStats: level >= 34, richerProgress: level >= 40, captchaCharacters: level >= 40 ? 5 : 6,
      bossBonusHands: level >= 20 ? 1 : 0, bossBonusDiscards: level >= 20 ? 1 : 0,
      stockMarket: level >= 21, casinoTrack: level >= 24, moreTracks:level>=27, faucet: level >= 25, faucetNotifications:level>=28,
      animationDurationMultiplier:level>=22?.8:1,manualXpMultiplier:level>=22?1.2:1,roundCashoutBonus:level>=23?1:0,shopDiscount:level>=24?1:0,
      interestRate:level>=100?0:level>=30?.00025:level>=26?.00015:level>=20?.0001:0,interestCap:level>=100?0:level>=43?10:level>=30?5:level>=26?3:level>=20?2:0,interestCapPerSecond:LL.capPerSecond(level),criticalInterestChance:LL.criticalChance(level),fullscreen:level>=31,baseCritChance:level>=53?.02:level>=32?.01:0,potionMerging:level>=33,
      enhancedUI: level >= 30, roundBonusMoney: (level >= 23 ? 1 : 0) + (level >= 35 ? 2 : 0)
    };
  }
  function create() {
    return {
      version: 1, level: 1, xp: 0, totalXp: 0, cap: MAX_PLAYER_LEVEL,
      highestAnteDefeated: 0, bossesWon: 0, gateMode: null, cursors: {}, coinsHalf: 0,
      faucet: {level: 1, claims: 0, totalClaims: 0, nextClaimAt: 0, lastClaimAt: 0,
        earnedLifetimeHundredths: 0, lifetimeEarningsKnown: true},
      unlockedJokers: []
    };
  }
  function capFor(p) {
    // v19-27·a: no level cap; every profile can reach MAX_PLAYER_LEVEL.
    return MAX_PLAYER_LEVEL;
  }
  function nextCapGate(cap) {
    return null;
  }
  function capDataKeys(value, allowed) {
    if (!record(value) || Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) {
      throw new RangeError('Invalid whole-Ante cap ledger object.');
    }
    var keys = Reflect.ownKeys(value);
    if (allowed && keys.length !== allowed.length || keys.some(function (key) {
      var descriptor = Object.getOwnPropertyDescriptor(value, key);
      return typeof key !== 'string' || allowed && allowed.indexOf(key) === -1 || !descriptor.enumerable || !own(descriptor, 'value');
    })) throw new RangeError('Unsupported whole-Ante cap ledger fields.');
    return keys;
  }
  function copyCapProgress(source, p) {
    capDataKeys(source, ['version', 'cap', 'clears', 'runs']);
    var runs = {}, keys = capDataKeys(source.runs);
    // Legacy cap ledgers are accepted and preserved read-only; the next commit
    // migrates them to the uncapped marker. Old caps never gate XP.
    if (source.version !== 1 || LEGACY_CAPS.indexOf(source.cap) === -1 || !integer(source.clears, 0, MAX_SAFE)) {
      throw new RangeError('Invalid saved whole-Ante cap progress.');
    }
    keys.forEach(function (id) {
      var entry = source.runs[id];
      capDataKeys(entry, ['ante', 'nextBlind', 'seq']);
      if (!identifier(id) || !integer(entry.ante, 0, MAX_SAFE) || !integer(entry.nextBlind, 1, 2) ||
          !integer(entry.seq, entry.nextBlind, MAX_SAFE) || cursorValue(p, id) === undefined || entry.seq > cursorValue(p, id)) {
        throw new RangeError('Invalid saved whole-Ante Blind proof or cursor.');
      }
      put(runs, id, {ante: entry.ante, nextBlind: entry.nextBlind, seq: entry.seq});
    });
    return {version: 1, cap: source.cap, clears: source.clears, runs: runs};
  }
  function capGateView(p) {
    return {policy: 'uncapped', cap: MAX_PLAYER_LEVEL, nextCap: null,
      requiredClears: null, clears: 0, remainingClears: 0, active: false, percent: 100};
  }
  function observeCapBlind(p, runId, event) {
    // v19-27·a: caps removed; whole-Ante receipts no longer open any gate.
    return 0;
  }
  function settleXp(p, table, source, stake) {
    p.cap = capFor(p);
    if (source && !record(p.xpDiscountSavings) && p.level >= 60 && XP.activate(p, source.snapshot, source, source.legacyTransitions)) table.costActivated = true;
    while (p.level < MAX_PLAYER_LEVEL) {
      var required = currentCost(p, table).required;
      if (required === null || p.xp < required) break;
      var policy = record(p.xpDiscountSavings) ? p.xpDiscountSavings : null;
      var saving = table.baseCosts[p.level - 1] - table[p.level - 1];
      if (policy) {
        if (!source) break; // Reads/zero/duplicate cannot release discount-only levels.
        XP.append(policy, XP.transition(p.level, table.baseCosts[p.level - 1], table[p.level - 1], required, source, p.xp, p.totalXp, stake));
      } else {
        if (source) source.legacyTransitions.push(XP.transition(p.level, table.baseCosts[p.level - 1], table[p.level - 1], required, source, p.xp, p.totalXp, stake));
        if (saving > 0) {
          var savings = (p.xpDiscountSavings || 0) + saving;
          if (!integer(savings, 0, MAX_SAFE)) throw new RangeError('Discounted XP cost savings overflow.');
          p.xpDiscountSavings = savings;
        }
      }
      var checkInterest = table.liveLevelInterest && own(p, 'levelInterest');
      if (checkInterest && readLevelInterest(p)) delete p.levelInterest;
      p.xp = stake===undefined ? p.xp - required : XP.stakeBalance(p.xp,required,true); p.level++;
      // A stale record for a later level must never reappear after settlement.
      if (checkInterest && readLevelInterest(p)) delete p.levelInterest;
      if (source && !record(p.xpDiscountSavings) && p.level === 60 && XP.activate(p, source.snapshot, source, source.legacyTransitions)) table.costActivated = true;
    }
    p.cap = capFor(p);
  }
  // Optional confirmed foreground WAIT work. No clock, reward or native deadline
  // is stored here; original native/Potion/Royal effects are still derived first.
  function copyFaucetGameSpeedCooldown(source, f) {
    var keys = ['version','revision','claimOrdinal','lastClaimAt','gameSpeedRevision','gameSpeedStartedAt','gameSpeedActiveUntil','windowObservedMs','totalObservedMs','lastObservedUntil'];
    capDataKeys(source, keys);
    var r = {}; keys.forEach(function (key) { r[key] = Object.getOwnPropertyDescriptor(source, key).value; });
    if (r.version !== 1 || !integer(r.revision,1,MAX_SAFE) || !integer(r.claimOrdinal,1,MAX_SAFE) ||
        r.claimOrdinal !== f.totalClaims || r.lastClaimAt !== f.lastClaimAt || !integer(r.lastClaimAt,0,MAX_SAFE) ||
        !integer(r.gameSpeedRevision,1,MAX_SAFE) || !integer(r.gameSpeedStartedAt,0,MAX_SAFE) ||
        !integer(r.gameSpeedActiveUntil,0,MAX_SAFE) || r.gameSpeedActiveUntil-r.gameSpeedStartedAt !== 60000 ||
        !integer(r.windowObservedMs,1,60000) || !integer(r.totalObservedMs,r.windowObservedMs,MAX_SAFE) ||
        !integer(r.lastObservedUntil,0,r.gameSpeedActiveUntil) ||
        r.windowObservedMs > r.lastObservedUntil-Math.max(r.gameSpeedStartedAt,r.lastClaimAt) ||
        r.totalObservedMs > r.lastObservedUntil-r.lastClaimAt) throw new RangeError('Invalid confirmed Faucet observed-WAIT receipt.');
    return r;
  }
  // Ocean claim law: the accepted claim keeps its original reward basis, then a
  // 30 % roll may cost one coin and a second 10.33 % roll another one. The
  // receipt below only records which genuine claim owns the extra real wait, so
  // the read-time Royal/Potion/observed reductions can never eat that 30 s.
  var OCEAN_WAIT_MS = 30000, OCEAN_ROLL_RANGE = 4294967296, OCEAN_ROLL_READS = 8;
  function copyFaucetOceanWait(source, f) {
    // Fail closed WITHOUT bricking an older or edited save: a receipt that is
    // not exactly this claim's genuine record is simply dropped, so the save
    // still loads and no ocean wait is ever granted by forged data.
    var keys = record(source) && Object.getPrototypeOf(source) === Object.prototype ? Object.keys(source) : null;
    if (!keys || keys.length !== 3 || !['lastClaimAt','ordinal','version'].every(function (key) { return keys.indexOf(key) >= 0; })) return null;
    var r = {}; keys.forEach(function (key) { r[key] = Object.getOwnPropertyDescriptor(source, key).value; });
    if (r.version !== 1 || !integer(r.ordinal, 1, MAX_SAFE) || r.ordinal !== f.totalClaims ||
        !integer(r.lastClaimAt, 0, MAX_SAFE) || r.lastClaimAt !== f.lastClaimAt) return null;
    return r;
  }
  // Only the validated world record can open the ocean law; anything else is
  // the neutral world, never a hard rejection of an older save.
  function oceanArea(options) {
    if (!record(options) || !own(options, 'world')) return null;
    var d = Object.getOwnPropertyDescriptor(options, 'world');
    if (!d || !d.enumerable || !own(d, 'value')) return null;
    var w = d.value, keys = record(w) && Object.getPrototypeOf(w) === Object.prototype ? Object.keys(w) : null;
    if (!keys || keys.length !== 3 || !['area','region','version'].every(function (key) { return keys.includes(key); })) return null;
    var version = optionalData(w, 'version'), area = optionalData(w, 'area'), region = optionalData(w, 'region');
    return version === 1 && area === 'ocean' && ['shallows','reef','trench'].includes(region) ? 'ocean' : null;
  }
  // One uniform 0..9999 draw. Real crypto only, rejection-sampled so the roll is
  // exact; a bounded failure refuses the claim BEFORE any write instead of
  // falling back to a biased or predictable source.
  function oceanDraw() {
    var source = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
    if (!source || typeof source.getRandomValues !== 'function') return null;
    var native = source.getRandomValues.bind(source), word = new Uint32Array(1), limit = OCEAN_ROLL_RANGE - OCEAN_ROLL_RANGE % 10000;
    for (var i = 0; i < OCEAN_ROLL_READS; i++) { native(word); if (word[0] < limit) return word[0] % 10000; }
    return null;
  }
  // Level-scoped optional receipt. Unknown/future data remains untouched and
  // has no effect. Rate units are 0.00001 percentage points (no float decay).
  function isInterestChoiceLevel(level) { return integer(level, 20, 99); }
  function readLevelInterest(p) {
    if (!isInterestChoiceLevel(p?.level)) return null;
    var d = Object.getOwnPropertyDescriptor(p, 'levelInterest'), s = d?.value;
    if (!d?.enumerable || !record(s) || ![null, Object.prototype].includes(Object.getPrototypeOf(s))) return null;
    var level = Object.getOwnPropertyDescriptor(s, 'level'), mode = Object.getOwnPropertyDescriptor(s, 'mode'), units = Object.getOwnPropertyDescriptor(s, 'units');
    if (!level?.enumerable || level.value !== p.level || !mode?.enumerable) return null;
    if (mode.value === 'reverse') {
      return Reflect.ownKeys(s).length === 3 && units?.enumerable && integer(units.value, 500, 5000) ? s : null;
    }
    return Reflect.ownKeys(s).length === 2 && ['pending','compound'].includes(mode.value) ? s : null;
  }
  function selectLevelInterest(p, level, mode) {
    if (p?.level !== level || readLevelInterest(p)?.mode !== 'pending' || !['compound','reverse'].includes(mode)) {
      throw new Error('This level’s interest choice is no longer available.');
    }
    p.levelInterest = mode === 'reverse' ? {level: level, mode: mode, units: 5000} : {level: level, mode: mode};
  }
  function reverseShaveUnits(bank) {
    validateXp(bank);
    // The payout still uses all unspent XP. Only bank above the first 1K
    // boosts the shave tier, so a first gain at 1K drops to 0.04999%.
    var excess = Math.max(0, Math.floor(bank) - 1000);
    return Math.min(500, 1 + Math.floor(excess / 1000));
  }
  function interestProgressWithCosts(p, table) {
    var cost = currentCost(p, table).required;
    return cost === null ? null : Math.min(p.xp, cost);
  }
  function reverseRateUnits(p, config) {
    var s = readLevelInterest(p);
    if (s?.mode !== 'reverse') return null;
    return interestProgressWithCosts(p, playerCosts(config)) >= 1000 ? s.units : 5000;
  }
  function normalizeWithCosts(existing, table, deferSettlement) {
    var p = create();
    if (!record(existing)) return p;
    // Only freshly created profiles explicitly know their entire income history.
    // A legacy save lacking this ledger must remain unknown, even at zero claims.
    delete p.faucet.earnedLifetimeHundredths; delete p.faucet.lifetimeEarningsKnown;
    if (integer(existing.level, 1, MAX_PLAYER_LEVEL)) p.level = existing.level;
    p.cap = MAX_PLAYER_LEVEL;
    if (nonnegative(existing.xp)) p.xp = existing.xp;
    if (nonnegative(existing.totalXp)) p.totalXp = existing.totalXp;
    var interest = Object.getOwnPropertyDescriptor(existing, 'levelInterest');
    if (interest?.enumerable && own(interest, 'value')) {
      var selected = readLevelInterest(existing);
      p.levelInterest = selected ? Object.assign({}, selected) : interest.value;
    }
    if (own(existing, 'xpDiscountSavings')) {
      var discount = optionalData(existing, 'xpDiscountSavings');
      if (record(discount)) {
        // Typed lifetime data is authoritative; NEVER take legacy recovery here.
        if (!nonnegative(existing.totalXp) || Object.is(existing.totalXp, -0)) throw new RangeError('Typed cost policy requires a finite saved lifetime totalXp.');
        XP.validate(discount, existing); p.xpDiscountSavings = XP.clone(discount);
      } else {
        if (!integer(discount, 0, MAX_SAFE)) throw new RangeError('Invalid saved discounted XP cost savings.');
        p.xpDiscountSavings = discount;
      }
    }
    if (integer(existing.highestAnteDefeated, 0, MAX_SAFE)) p.highestAnteDefeated = existing.highestAnteDefeated;
    if (integer(existing.bossesWon, 0, MAX_SAFE)) p.bossesWon = existing.bossesWon;
    if (existing.gateMode === 'single-run' || existing.gateMode === 'cumulative') p.gateMode = existing.gateMode;
    if (integer(existing.coinsHalf, -MAX_SAFE, MAX_SAFE) && !Object.is(existing.coinsHalf, -0)) p.coinsHalf = existing.coinsHalf;
    if (record(existing.cursors)) Object.keys(existing.cursors).forEach(function (id) {
      if (identifier(id) && integer(existing.cursors[id], 0, MAX_SAFE)) put(p.cursors, id, existing.cursors[id]);
    });
    if (own(existing, 'cursorsFold')) { parseCursorFold(existing.cursorsFold, 'run cursor'); p.cursorsFold = existing.cursorsFold; }
    // Absence is an optional legacy state, not historic completion evidence.
    if (own(existing, 'capProgress')) {
      var capDescriptor = Object.getOwnPropertyDescriptor(existing, 'capProgress');
      if (!own(capDescriptor, 'value') || !capDescriptor.enumerable) throw new RangeError('Invalid saved whole-Ante cap field.');
      p.capProgress = copyCapProgress(capDescriptor.value, p);
    }
    if (record(existing.receipts)) {
      var receipts = {};
      Object.keys(existing.receipts).forEach(function (id) {
        if (identifier(id) && existing.receipts[id] === true) put(receipts, id, true);
      });
      if (Object.keys(receipts).length) p.receipts = receipts;
    }
    if (own(existing, 'receiptsFold')) { if (!canonFold(existing.receiptsFold)) parseHashFold(existing.receiptsFold, 'XP receipt'); p.receiptsFold = existing.receiptsFold; }
    if (record(existing.faucet)) {
      var f = existing.faucet;
      if (integer(f.level, 1, MAX_FAUCET_LEVEL)) p.faucet.level = f.level;
      if (integer(f.claims, 0, MAX_SAFE)) p.faucet.claims = f.claims;
      if (integer(f.totalClaims, 0, MAX_SAFE)) p.faucet.totalClaims = f.totalClaims;
      p.faucet.totalClaims = Math.max(p.faucet.totalClaims, p.faucet.claims);
      if (own(f,'pokerClaims')) p.faucet.pokerClaims=pokerClaims(optionalData(f,'pokerClaims'));
      combinedClaims(p.faucet);
      if (nonnegative(f.nextClaimAt) && f.nextClaimAt <= MAX_SAFE) p.faucet.nextClaimAt = f.nextClaimAt;
      if (nonnegative(f.lastClaimAt) && f.lastClaimAt <= MAX_SAFE) p.faucet.lastClaimAt = f.lastClaimAt;
      if (own(f,'gameSpeedCooldown')) p.faucet.gameSpeedCooldown = copyFaucetGameSpeedCooldown(optionalData(f,'gameSpeedCooldown'),p.faucet);
      if (own(f,'oceanWait')) { var oceanWait=copyFaucetOceanWait(optionalData(f,'oceanWait'),p.faucet); if (oceanWait) p.faucet.oceanWait = oceanWait; }
      if (own(f, 'cooldownPotionReceipts')) p.faucet.cooldownPotionReceipts = copyCooldownReceipts(f.cooldownPotionReceipts);
      if (own(f, 'cooldownPotionApplied')) {
        if (typeof f.cooldownPotionApplied !== 'boolean') throw new RangeError('Invalid saved faucet cooldown potion flag.');
        p.faucet.cooldownPotionApplied = f.cooldownPotionApplied;
      }
      // New ledgers are optional on legacy saves. Never infer historical income
      // or daily claims from an old wallet, claim count, or highest defeated Ante.
      if (own(f, 'coinRemainderHundredths')) {
        if (!integer(f.coinRemainderHundredths, 0, 49)) throw new RangeError('Invalid saved faucet coin carry.');
        p.faucet.coinRemainderHundredths = f.coinRemainderHundredths;
      }
      if (own(f, 'earnedLifetimeHundredths')) {
        if (!integer(f.earnedLifetimeHundredths, 0, MAX_SAFE)) throw new RangeError('Invalid saved lifetime faucet earnings.');
        p.faucet.earnedLifetimeHundredths = f.earnedLifetimeHundredths;
        p.faucet.lifetimeEarningsKnown = f.lifetimeEarningsKnown === true;
      }
      if (own(f, 'daily')) {
        if (!record(f.daily) || dayNumber(f.daily.dayKey) === null ||
            !integer(f.daily.claims, 0, MAX_SAFE) || !integer(f.daily.earnedHundredths, 0, MAX_SAFE)) {
          throw new RangeError('Invalid saved daily faucet ledger; no daily reset was applied.');
        }
        p.faucet.daily = {dayKey: f.daily.dayKey, claims: f.daily.claims, earnedHundredths: f.daily.earnedHundredths};
      }
      if (own(f, 'runQualifications')) {
        if (!record(f.runQualifications)) throw new RangeError('Invalid saved faucet run qualification ledger.');
        p.faucet.runQualifications = {};
        Object.keys(f.runQualifications).forEach(function (id) {
          if (!identifier(id)) return;
          var receipt = f.runQualifications[id];
          // A damaged receipt remains consumed rather than silently allowing the
          // same run to qualify again after reload, rollback, or a later Ante 3.
          put(p.faucet.runQualifications, id, {
            seq: record(receipt) && integer(receipt.seq, 1, MAX_SAFE) ? receipt.seq : 0,
            dayKey: record(receipt) && integer(receipt.seq, 1, MAX_SAFE) && dayNumber(receipt.dayKey) !== null ? receipt.dayKey : null
          });
        });
      }
    }
    if (Array.isArray(existing.unlockedJokers)) existing.unlockedJokers.forEach(function (id) {
      if (identifier(id) && p.unlockedJokers.indexOf(id) === -1) p.unlockedJokers.push(id);
    });
    if (!deferSettlement && !record(p.xpDiscountSavings)) settleXp(p, table);
    // A finite nonnegative STORED lifetime total (including zero) is authoritative.
    // Repricing/settlement/replays are not income; never reconstruct its history
    // from either old or current costs. Only genuine awards may increase it.
    if (!nonnegative(existing.totalXp)) {
      // Retain the prior recovery policy separately for missing/corrupt totals:
      // known configured costs only, less actual saved Potion transition savings.
      var minimumTotal = p.xp;
      for (var level = 1; level < p.level; level++) if (table.baseCosts[level - 1] !== null) minimumTotal += table.baseCosts[level - 1];
      minimumTotal = Math.max(p.xp, minimumTotal - (p.xpDiscountSavings || 0));
      if (!Number.isFinite(minimumTotal)) throw new RangeError('XP total overflow during profile normalization.');
      p.totalXp = Math.max(p.totalXp, minimumTotal);
    }
    compactFold(p);
    canonicalCostOrder(p);
    return p;
  }
  function normalize(existing, config) { return normalizeWithCosts(existing, playerCosts(config)); }
  function savedLevel(p) { return integer(p.level, 1, MAX_PLAYER_LEVEL) ? p.level : 1; }
  function requireProfile(p) {
    if (!record(p)) throw new TypeError('A mutable progression object is required.');
  }
  function commit(target, draft, offerInterest) {
    // Offer only on newly accepted gameplay, never on a read, legacy replay,
    // or zero/duplicate refresh. In a jump only the final level is offered.
    if (draft.level > savedLevel(target)) {
      if (offerInterest && isInterestChoiceLevel(draft.level)) draft.levelInterest = {level: draft.level, mode: 'pending'};
      else if (!own(draft, 'levelInterest') && Object.getOwnPropertyDescriptor(target, 'levelInterest')?.enumerable) delete target.levelInterest;
    }
    // Persist the zero-credit migration marker on a real model mutation, not a
    // read. Future Boss totals can then never re-activate the old cap policy.
    draft.capProgress = {version: 1, cap: MAX_PLAYER_LEVEL, clears: 0, runs: {}};
    compactFold(draft);
    canonicalCostOrder(draft);
    canonicalFaucetOrder(draft.faucet);
    // Retain unrelated extension data; replace the model's nested data with clean copies.
    // Reinsert model-owned keys in draft order. defineProperty on an existing key
    // does not move it, and a raw legacy object can therefore keep a different
    // JSON key order from the canonical normalized image even with equal values.
    var draftKeys = Object.keys(draft);
    draftKeys.forEach(function (key) { if (own(target, key)) delete target[key]; });
    draftKeys.forEach(function (key) { put(target, key, draft[key]); });
    if (!own(draft, 'receipts') && own(target, 'receipts')) delete target.receipts;
    if (!own(draft, 'receiptsFold') && own(target, 'receiptsFold')) delete target.receiptsFold;
    if (!own(draft, 'cursorsFold') && own(target, 'cursorsFold')) delete target.cursorsFold;
  }
  function percentText(percent) { return String(Number(percent.toFixed(2))) + '%'; }
  function view(p, table) {
    var current = currentCost(p, table), required = current.required, maxLevel = p.level === MAX_PLAYER_LEVEL, capped = p.level >= p.cap;
    var configurationMissing = !maxLevel && required === null;
    var shownXp = maxLevel ? 0 : configurationMissing ? null : Math.min(p.xp, required);
    var percent = maxLevel ? 100 : configurationMissing ? 0 : Number(Math.min(100, Math.max(0, shownXp / required * 100)).toFixed(2));
    return {
      level: p.level, xp: p.xp, required: required, shownXp: shownXp, interestCostMultiplier: current.interestCostMultiplier,
      remainingXp: maxLevel || configurationMissing ? null : Math.max(0, required - p.xp),
      percent: percent, percentText: configurationMissing ? 'TBD' : percentText(percent),
      banked: maxLevel || configurationMissing ? p.xp : capped ? Math.max(0, p.xp - required) : 0,
      heldXp: capped || configurationMissing ? p.xp : 0, cap: p.cap, capped: capped, maxLevel: maxLevel,
      configurationMissing: configurationMissing,
      gateMode: p.gateMode, gatePending: false, capGate: capGateView(p)
    };
  }
  function progress(p, config) {
    var table = playerCosts(config);
    return view(normalizeWithCosts(p, table), table);
  }
  function summary(p, fromLevel, awardedXp, table) {
    var v = view(p, table);
    return {awardedXp: awardedXp, fromLevel: fromLevel, toLevel: p.level, levelsGained: p.level - fromLevel,
      cap: p.cap, banked: v.banked, heldXp: v.heldXp, maxLevel: v.maxLevel, configurationMissing: v.configurationMissing};
  }
  // v19-27·a: old pending cost snapshots may still carry a legacy cap value.
  // Lift it to MAX_PLAYER_LEVEL before validation so old saves keep loading
  // without ever re-imposing a level gate.
  function uncapBefore(before) {
    if (!record(before) || !record(before.progression)) return before;
    var bp = before.progression;
    if (LEGACY_CAPS.indexOf(bp.cap) !== -1 && bp.cap !== MAX_PLAYER_LEVEL) {
      before = Object.assign({}, before, {progression: Object.assign({}, bp, {cap: MAX_PLAYER_LEVEL})});
    }
    return before;
  }
  function capturedCostContext(p, config, table, normalized) {
    var c = table.costContext;
    if (!record(c)) return null;
    XP.data(c);
    var result = {slot: XP.clone(c.slot), at: c.at, snapshot: null};
    if (record(p.xpDiscountSavings)) {
      XP.validate(p.xpDiscountSavings, p);
      if (own(c, 'snapshot') && c.snapshot !== null) throw new Error('Existing cost policy cannot reanchor a source snapshot.');
      if (!own(c, 'snapshot')) {
        var typedBefore = uncapBefore(c.beforeProfile);
        if (!record(typedBefore) || !record(typedBefore.progression)) throw new TypeError('Typed cost source needs its actual original whole PROFILE.');
        ['level','cap','xp','totalXp'].forEach(function(k){if(typedBefore.progression[k]!==p[k])throw new Error('Typed cost source Player beforeimage changed: '+k);});
        if (!XP.equal(typedBefore.progression.xpDiscountSavings,p.xpDiscountSavings)) throw new Error('Typed cost source original policy beforeimage changed.');
        XP.validateProfile(typedBefore);
      }
      return result;
    }
    if (own(c, 'snapshot')) {
      var snap = XP.clone(c.snapshot);
      if (record(snap) && record(snap.player) && record(snap.player.before) && LEGACY_CAPS.indexOf(snap.player.before.cap) !== -1 && snap.player.before.cap !== MAX_PLAYER_LEVEL) {
        snap.player = Object.assign({}, snap.player, {before: Object.assign({}, snap.player.before, {cap: MAX_PLAYER_LEVEL})});
      }
      XP.validateSnapshot(snap, p, table.baseCosts, normalized.totalXp); result.snapshot = snap; return result;
    }
    var before = uncapBefore(c.beforeProfile);
    if (!record(before) || !record(before.progression)) throw new TypeError('Cost activation needs the original whole pre-award PROFILE.');
    ['level','cap','xp'].forEach(function(k){if (before.progression[k] !== p[k]) throw new Error('Cost source Player beforeimage changed: '+k);});
    if (own(before, 'emeraldSlots') && !SL.validate(before.emeraldSlots)) throw new Error('Cost source has an invalid native Slots beforeimage.');
    if (nonnegative(before.progression.totalXp) && before.progression.totalXp !== p.totalXp) throw new Error('Cost source lifetime total beforeimage changed.');
    if (!nonnegative(before.progression.totalXp)) { before = Object.assign({}, before, {progression:Object.assign({}, before.progression)}); delete before.progression.totalXp; }
    result.snapshot = XP.capture(before, table.baseCosts, normalized.totalXp);
    XP.validateSnapshot(result.snapshot, p, table.baseCosts, normalized.totalXp);
    return result;
  }
  function captureCostContext(p, config) {
    requireProfile(p); var table = playerCosts(config);
    return capturedCostContext(p, config, table, normalizeWithCosts(p, table, true));
  }
  function awardSource(p, table, amount, eventId, normalized, kind) {
    if (!(amount > 0)) return null;
    var c = capturedCostContext(p, null, table, normalized);
    if (!c && !record(p.xpDiscountSavings)) return null;
    var sourceKind = kind || table.sourceKind, id = eventId === undefined ? table.costContext?.id : eventId;
    if (id === undefined) id = sourceKind === 'faucet' ? 'faucet:'+(p.faucet.totalClaims+1) : 'award:'+p.totalXp+':'+amount;
    return {kind:sourceKind,id:id,at:c?c.at:table.sourceAt,slot:c?.slot,amount:amount,snapshot:c?.snapshot||null,legacyTransitions:[]};
  }
  function prepareAward(p, table, baseXp, eventId, kind) {
    table.costActivated = false;
    var contextual = baseXp > 0 && (record(table.costContext) || record(p.xpDiscountSavings));
    var draft = normalizeWithCosts(p, table, contextual), source = awardSource(p, table, baseXp, eventId, draft, kind);
    table.costSource = source;
    if (contextual && source) settleXp(draft, table, source);
    return draft;
  }
  function validateXp(baseXp) {
    if (!nonnegative(baseXp)) throw new RangeError('Base XP must be a finite non-negative number.');
  }
  function award(p, baseXp, multiplier, table, stake) {
    var earned = stake===undefined ? baseXp * multiplier : XP.stakeAward(baseXp,multiplier,stake);
    var xp = stake===undefined ? p.xp + earned : XP.stakeBalance(p.xp,earned);
    var totalXp = stake===undefined ? p.totalXp + earned : XP.stakeBalance(p.totalXp,earned);
    if (!nonnegative(earned) || !Number.isFinite(xp) || !Number.isFinite(totalXp)) {
      throw new RangeError('XP overflow; no XP was applied.');
    }
    var beforeXp = p.xp, level = p.level;
    var reverse = earned > 0 && table.liveLevelInterest && readLevelInterest(p)?.mode === 'reverse';
    var decay = reverse && interestProgressWithCosts(p, table) >= 1000;
    p.xp = xp;
    if (earned > 0) { p.totalXp = totalXp; settleXp(p, table, table.costSource, stake); }
    else if (!record(p.xpDiscountSavings)) settleXp(p, table);
    // Crossing 1K starts at the top rate. Each subsequent represented gain
    // (including an actual interest payment) shaves once, on the post-gain bank.
    if (decay && level === p.level && p.xp > beforeXp) {
      var state = p.levelInterest;
      state.units = Math.max(500, state.units - reverseShaveUnits(p.xp));
    }
    if (table.costActivated) {
      p.xpDiscountSavings.activation.amount = earned;
      if(stake!==undefined)p.xpDiscountSavings.activation.stakeXp10 = stake;
    }
    if (record(p.xpDiscountSavings)) XP.validate(p.xpDiscountSavings, p);
    return earned;
  }
  function addXpWithPolicy(p, baseXp, eventId, config, fixedAward) {
    requireProfile(p); validateXp(baseXp);
    if (eventId !== undefined && !identifier(eventId)) throw new TypeError('XP event ID must be a non-empty string.');
    var table = playerCosts(config), fromLevel = savedLevel(p);
    // Eligibility is checked on the actual saved receipt BEFORE any cost activation.
    var duplicate = eventId !== undefined && receiptHas(p, eventId);
    var draft = duplicate ? normalizeWithCosts(p, table) : prepareAward(p, table, baseXp, eventId);
    if (duplicate) {
      // A newly confirmed cost can release old XP, never re-award this receipt.
      commit(p, draft);
      return Object.assign(summary(draft, fromLevel, 0, table), {baseXp: baseXp, duplicate: true});
    }
    var multiplier = fixedAward ? 1 : (draft.level >= 15 ? 2 : 1) * potionContext(config).effects.xpMultiplier * jokerXpMultiplier(config) * manualXpMultiplier(draft.level,config) * balatroXpMultiplier(draft.level,config) * earnedXpMultiplier(draft.level) * pokerXpMultiplier(config) * deckXpMultiplier(config) * modeXpMultiplier(config);
    // Apply a host-confirmed timed reward ONCE, even to already-capped final
    // interest. Legacy callers stay final; source exclusions remain mandatory.
    multiplier *= extraRewardMultiplier(config);
    var earned = award(draft, baseXp, multiplier, table);
    // Cost activation uses the frozen generic award-receipt convention. Reserve
    // just the activating ordinal, not an ever-growing receipt for every cycle.
    if (table.costActivated && config?.levelInterestPolicy===2 && table.sourceKind==='compound-interest' && fixedAward && eventId===undefined) {
      var activation=draft.xpDiscountSavings.activation;
      if (!/^compound-interest:[1-9][0-9]*$/.test(activation.id)||!Number.isSafeInteger(Number(activation.id.slice(18)))) throw new Error('Compound Interest cost activation needs its native payment ordinal.');
      if (!draft.receipts) draft.receipts={};
      if (receiptHas(draft,activation.id)) throw new Error('Compound Interest cost activation ordinal already used.');
      put(draft.receipts,activation.id,true);
    }
    if (eventId !== undefined) {
      if (!draft.receipts) draft.receipts = {};
      put(draft.receipts, eventId, true);
    }
    commit(p, draft, earned > 0 && table.liveLevelInterest);
    return Object.assign(summary(draft, fromLevel, earned, table), {baseXp: baseXp, duplicate: false});
  }
  function addXp(p, baseXp, eventId, config) { return addXpWithPolicy(p, baseXp, eventId, config, false); }
  // Explicit FINAL awards retain normal caps/policies; only the separately
  // supplied, source-checked timed6x hook can multiply that finalized payment.
  function addAwardedXp(p, awardedXp, eventId, config) { return addXpWithPolicy(p, awardedXp, eventId, config, true); }
  // Raw, already-source-scaled earnings such as Hi-Lo/Knowledge get only the
  // new level52 bonus, not the level15/manual/potion multipliers a second time.
  function addEarnedXp(p, rawXp, eventId, config) {
    requireProfile(p);validateXp(rawXp);
    var result=addXpWithPolicy(p,rawXp*earnedXpMultiplier(savedLevel(p))*pokerXpMultiplier(config)*deckXpMultiplier(config)*modeXpMultiplier(config),eventId,config,true);
    result.baseXp=rawXp;return result;
  }
  function validateEvent(event) {
    if (!record(event) || !integer(event.seq, 1, MAX_SAFE)) throw new TypeError('Progression event sequence must be a positive safe integer.');
    validateXp(event.baseXp);
    if(own(event,'stakeXp10'))XP.stakeXp10(optionalData(event,'stakeXp10'));
    if(own(event,'pokerXpMultiplier')) pokerXpMultiplier({pokerXpMultiplier:optionalData(event,'pokerXpMultiplier')});
    if(own(event,'jokerXpMultiplier'))jokerXpMultiplier(event);
    if(own(event,'deckXpMultiplier'))deckXpMultiplier(event);
    if(own(event,'modeXpMultiplier'))modeXpMultiplier(event);
    if(own(event,'dolphin')&&(event.kind!=='hand-play'||own(event,'sagaSix'))||own(event,'sagaSix')&&(event.kind!=='hand-play'||event.cards!==6||optionalData(event,'sagaSix')!==true))throw new TypeError('Invalid Saga selection receipt.');
    if (own(event, 'potionXpMultiplier') && event.potionXpMultiplier !== 1 && event.potionXpMultiplier !== 2) {
      throw new TypeError('Progression potion XP multiplier snapshot must be 1 or 2.');
    }
    var expected;
    if (event.kind === 'shop-spend') {
      if (!nonnegative(event.dollars)) throw new TypeError('Shop XP requires actual non-negative dollars spent.');
      expected = event.dollars;
    } else if (event.kind === 'blind-win') {
      if (!integer(event.ante, 0, MAX_SAFE) || !integer(event.blindIndex, 0, 2)) throw new TypeError('Blind XP requires a valid defeated Ante and Blind index.');
      expected = [3, 5, 10][event.blindIndex] * event.ante;
    } else if (event.kind === 'hand-level') {
      if (!identifier(event.hand) || !integer(event.levels, 0, MAX_SAFE)) throw new TypeError('Hand XP requires a hand and actual non-negative levels gained.');
      expected = 3 * event.levels;
    } else if (event.kind === 'tarot-use') {
      if (!identifier(event.tarotId)) throw new TypeError('Tarot-use XP requires the successfully used Tarot ID.');
      expected = 3;
    } else if (event.kind === 'blind-skip') {
      if (!integer(event.ante, 0, MAX_SAFE) || !integer(event.blindIndex, 0, 1)) throw new TypeError('Skip XP requires an actual Small or Big Blind and its Ante.');
      expected = 5;
    } else if (event.kind === 'hand-play') {
      // Only a freshly admitted physical seventh (Dolphin) emits this marker;
      // its historical receipt also remains valid after Dolphin is sold.
      var seventh=own(event,'dolphin')&&optionalData(event,'dolphin')===true;
      if (own(event,'dolphin') ? !seventh||event.cards!==7 : !integer(event.cards, 1, 6)) throw new TypeError('Played-hand XP requires the actual selected card count (1–6, or 7 with Dolphin).');
      expected = event.cards;
    } else if (event.kind === 'joker-buy') {
      if (!identifier(event.jokerId)) throw new TypeError('Joker-purchase XP requires the acquired shop Joker ID.');
      expected = 3;
    } else if (event.kind === 'study-answer') {
      // One paid receipt per correct Study answer; the streak it was paid at is
      // the whole source, and it is capped at 15 exactly like the engine says.
      if (!integer(event.studyStreak, 1, 1000000)) throw new TypeError('Study XP requires the actual consecutive-correct streak.');
      expected = Math.min(15, 4 + event.studyStreak);
    } else throw new TypeError('Unknown progression event kind; a validated gameplay XP source is required.');
    if (!Number.isFinite(expected) || expected !== event.baseXp) throw new RangeError('Progression event base XP does not match its actual source.');
    return event;
  }
  function applyEvents(p, runId, events, config, now) {
    requireProfile(p);
    if (!identifier(runId)) throw new TypeError('A unique non-empty run ID is required.');
    if (!Array.isArray(events)) throw new TypeError('Progression events must be an array.');
    var ordered = events.map(validateEvent).sort(function (a, b) { return a.seq - b.seq; });
    var table = playerCosts(config), fromLevel = savedLevel(p), originalCostContext = table.costContext;
    var draft = normalizeWithCosts(p, table, !!originalCostContext);
    var active = openRunFaucetDay(draft.faucet, now);
    var cursor = cursorValue(draft, runId); if (cursor === undefined) cursor = 0;
    var earned = 0, baseXp = 0, processed = 0, duplicates = 0, qualifiedRunsAdded = 0, capClearsAdded = 0;
    ordered.forEach(function (event) {
      if (event.seq <= cursor) {
        observeRunFaucet(draft.faucet, runId, event, active, true);
        duplicates++; return;
      }
      if (event.seq !== cursor + 1) throw new RangeError('Missing progression event sequence ' + (cursor + 1) + '; no events applied.');
      // Each accepted run receipt owns its real pre-award candidate; the other
      // domains remain the original whole native beforeimage, never a projection.
      table.costActivated = false;
      if (originalCostContext && own(originalCostContext, 'beforeProfile')) table.costContext = Object.assign({}, originalCostContext, {beforeProfile:Object.assign({}, originalCostContext.beforeProfile, {progression:XP.clone(draft)})});
      table.costSource = awardSource(draft, table, event.baseXp, 'balatro:'+runId+':'+event.seq, draft, 'balatro');
      if (table.costSource) settleXp(draft, table, table.costSource);
      else if (!record(draft.xpDiscountSavings)) settleXp(draft, table);
      // Capture this BEFORE the current Boss receipt can release banked XP.
      var factors = [draft.level >= 15 ? 2 : 1, own(event, 'potionXpMultiplier') ? event.potionXpMultiplier : 1, jokerXpMultiplier(event), manualXpMultiplier(draft.level), balatroXpMultiplier(draft.level,{xpSource:'balatro'}), earnedXpMultiplier(draft.level), pokerXpMultiplier(event), extraRewardMultiplier(Object.assign({},config,{sourceKind:'balatro'})), deckXpMultiplier(event), modeXpMultiplier(event)];
      // A receipt without the snapshot remains legacy even when first applied
      // after the update. Never infer its Stake from this run or from settings.
      var stake = optionalData(event,'stakeXp10');
      // A Small WIN that reaches cap through its own XP is not after-cap proof.
      // Gate opening precedes XP settlement, so existing bank/carry is released
      // by the unchanged cost policy, and never credited to two gates at once.
      capClearsAdded += observeCapBlind(draft, runId, event);
      if (event.kind === 'blind-win' && event.blindIndex === 2) {
        if (!integer(draft.bossesWon + 1, 0, MAX_SAFE)) throw new RangeError('Boss-win counter overflow.');
        draft.bossesWon++;
        draft.highestAnteDefeated = Math.max(draft.highestAnteDefeated, event.ante);
      }
      var gain = award(draft,event.baseXp,stake===undefined?factors.reduce(function(a,b){return a*b;},1):factors,table,stake);
      earned = stake===undefined ? earned + gain : XP.stakeBalance(earned,gain); baseXp += event.baseXp;
      if (!Number.isFinite(earned) || !Number.isFinite(baseXp)) throw new RangeError('Batch XP overflow.');
      qualifiedRunsAdded += observeRunFaucet(draft.faucet, runId, event, active, false);
      cursor = event.seq; processed++;
      // Still only a local draft: the next actual event must see this accepted
      // native cursor, including a just-admitted ALL3 activation, before replay.
      if (originalCostContext) setCursor(draft, runId, cursor);
    });
    if (processed) setCursor(draft, runId, cursor);
    if (!processed && !record(draft.xpDiscountSavings)) settleXp(draft, table);
    // Even an empty/replayed batch can settle a newly configured cost, without
    // moving the cursor or replaying any XP/counter award.
    commit(p, draft, processed > 0 && table.liveLevelInterest);
    return Object.assign(summary(draft, fromLevel, earned, table), {baseXp: baseXp, processed: processed, duplicates: duplicates,
      duplicate: processed === 0 && duplicates > 0, cursor: cursor, runId: runId, qualifiedRunsAdded: qualifiedRunsAdded,
      wholeAntesCompleted: capClearsAdded, capClearsAdded: capClearsAdded});
  }
  function setGateMode(p, mode, config) {
    requireProfile(p);
    if (mode !== null && mode !== 'single-run' && mode !== 'cumulative') throw new TypeError('Gate mode must be null, single-run or cumulative.');
    var table = playerCosts(config), fromLevel = savedLevel(p), draft = normalizeWithCosts(p, table);
    var changed = draft.gateMode !== mode;
    draft.gateMode = mode; settleXp(draft, table); commit(p, draft, changed && table.liveLevelInterest);
    return Object.assign(summary(draft, fromLevel, 0, table), {gateMode: mode});
  }

  function fullNumber(value) {
    var text = String(value);
    if (!/[eE]/.test(text)) return text;
    var parts = text.toLowerCase().split('e'), exponent = Number(parts[1]);
    var negative = parts[0].charAt(0) === '-', mantissa = negative ? parts[0].slice(1) : parts[0];
    var dot = mantissa.indexOf('.'), digits = mantissa.replace('.', '');
    var position = (dot < 0 ? mantissa.length : dot) + exponent;
    var result = position <= 0 ? '0.' + '0'.repeat(-position) + digits : position >= digits.length ? digits + '0'.repeat(position - digits.length) : digits.slice(0, position) + '.' + digits.slice(position);
    return (negative ? '-' : '') + result;
  }
  function scientific(value) {
    var parts = value.toExponential(2).split('e');
    return String(Number(parts[0])) + 'e' + parts[1];
  }
  function format(value, level, options) {
    if (level === undefined) level = 1;
    validLevel(level);
    if (options !== undefined && !record(options)) throw new TypeError('Number-format options must be an object.');
    var decimals = options && options.decimals;
    if (decimals !== undefined && !integer(decimals, 0, 20)) throw new RangeError('Number-format decimals must be an integer from 0 to 20.');
    if (typeof value !== 'number' || !Number.isFinite(value) || value === 0) return '0';
    var magnitude = Math.abs(value);
    if (level < 7 || magnitude < 1000) return fullNumber(decimals === undefined ? value : Number(value.toFixed(decimals)));
    if (magnitude >= 1e21) return scientific(value);
    var index = 0, divisor = 1000;
    while (index < SUFFIXES.length - 1 && magnitude >= divisor * 1000) { index++; divisor *= 1000; }
    var rounded = Number((magnitude / divisor).toPrecision(3));
    if (rounded >= 1000) {
      if (index === SUFFIXES.length - 1) return scientific(value);
      index++; divisor *= 1000; rounded = Number((magnitude / divisor).toPrecision(3));
    }
    return (value < 0 ? '-' : '') + String(rounded) + SUFFIXES[index];
  }

  function requirements(config) {
    if (config !== undefined && !record(config)) throw new TypeError('Faucet configuration must be an object.');
    var table = CLAIM_REQUIREMENTS.slice();
    if (!config || !own(config, 'claimRequirements')) return table;
    var supplied = config.claimRequirements;
    if (!record(supplied)) throw new TypeError('Faucet claim requirements configuration must be an object.');
    Object.keys(supplied).forEach(function (key) {
      var level = Number(key), value = supplied[key];
      if (String(level) !== key || !integer(level, 1, MAX_FAUCET_LEVEL - 1)) throw new RangeError('Faucet claim requirement level must be from 1 to 49; level 50 is terminal.');
      if (value === null && table[level - 1] === null) return;
      if (!integer(value, 1, MAX_SAFE)) throw new RangeError('Faucet claim requirements must be positive integers, not guessed or fractional.');
      if (table[level - 1] !== null && table[level - 1] !== value) throw new RangeError('Specified faucet claim requirements cannot be overridden.');
      table[level - 1] = value;
    });
    return table;
  }
  function faucetCosts(config) {
    return requirements(config).map(function (required, index) {
      var terminal = index + 1 === MAX_FAUCET_LEVEL;
      return {level: index + 1, requiredClaims: required, terminal: terminal, configurationMissing: !terminal && required === null};
    });
  }
  function checkTime(now) {
    if (!nonnegative(now)) throw new RangeError('Claim time must be a finite non-negative timestamp.');
  }
  var DAY_MS = 86400000, MAX_DATE = 8640000000000000, TASK_REQUIRED = 1;
  var dayFormatter = new Intl.DateTimeFormat('en-GB', {timeZone: 'Atlantic/Canary', calendar: 'gregory', numberingSystem: 'latn',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});
  function dayParts(now) {
    var out = {};
    dayFormatter.formatToParts(now).forEach(function (part) { if (part.type !== 'literal') out[part.type] = Number(part.value); });
    return out;
  }
  function keyFromParts(parts) {
    return String(parts.year).padStart(4, '0') + '-' + String(parts.month).padStart(2, '0') + '-' + String(parts.day).padStart(2, '0');
  }
  function dayNumber(key) {
    if (typeof key !== 'string' || !/^\d{4,6}-\d{2}-\d{2}$/.test(key)) return null;
    var parts = key.split('-').map(Number), stamp = Date.UTC(parts[0], parts[1] - 1, parts[2]);
    if (!nonnegative(stamp) || stamp > MAX_DATE) return null;
    var date = new Date(stamp);
    return date.getUTCFullYear() === parts[0] && date.getUTCMonth() + 1 === parts[1] && date.getUTCDate() === parts[2] &&
      keyFromParts({year: parts[0], month: parts[1], day: parts[2]}) === key ? stamp / DAY_MS : null;
  }
  function faucetDay(now) {
    checkTime(now);
    if (now > MAX_DATE) throw new RangeError('Daily clock timestamp overflow.');
    var parts = dayParts(now), nextMidnight = Date.UTC(parts.year, parts.month - 1, parts.day) + DAY_MS;
    var candidate = nextMidnight;
    // Solve the next local midnight using the offset AT that midnight, not
    // today's offset or a fixed 24-hour increment (23/25-hour DST days).
    for (var i = 0; i < 4; i++) {
      if (!nonnegative(candidate) || candidate > MAX_DATE) throw new RangeError('Daily reset timestamp overflow.');
      var local = dayParts(candidate);
      var wall = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
      var corrected = nextMidnight - (wall - Math.floor(candidate / 1000) * 1000);
      if (candidate === corrected) break;
      candidate = corrected;
    }
    if (!integer(candidate, 0, MAX_DATE) || candidate <= now) throw new RangeError('Daily reset timestamp overflow.');
    return {dayKey: keyFromParts(parts), resetAt: candidate};
  }
  function dailyClock(f, clock) {
    var saved = f.daily, currentDay = dayNumber(clock.dayKey), savedDay = saved ? dayNumber(saved.dayKey) : null;
    var rollback = savedDay !== null && currentDay < savedDay;
    var daily = savedDay === null || currentDay > savedDay ? {dayKey: clock.dayKey, claims: 0, earnedHundredths: 0} : saved;
    // The persisted day is a high-water mark. Clock rollback never resets a day
    // or makes a previously completed/decayed day available a second time.
    return {daily: daily, clockRollback: rollback,
      resetAt: rollback ? faucetDay(savedDay * DAY_MS + DAY_MS / 2).resetAt : clock.resetAt};
  }
  function qualifyingRunEvent(event) { return event.kind === 'blind-win' && event.blindIndex === 2 && event.ante === 3; }
  function passedTaskPoint(event) { return qualifyingRunEvent(event) || event.kind === 'blind-win' && event.ante >= 4; }
  function rememberQualification(f, runId, seq, dayKey) {
    if (!f.runQualifications) f.runQualifications = {};
    if (own(f.runQualifications, runId)) return false;
    put(f.runQualifications, runId, {seq: seq, dayKey: dayKey});
    return true;
  }
  function openRunFaucetDay(f, now) {
    var active = now === undefined ? null : dailyClock(f, faucetDay(now));
    if (active) f.daily = active.daily;
    return active;
  }
  function observeRunFaucet(f, runId, event, active, duplicate) {
    // Replayed, untimed, rollback or later-ante receipts are consumed without
    // earning a qualifying day. This is eligibility, not a Faucet claim.
    if (!passedTaskPoint(event)) return 0;
    var day = !duplicate && qualifyingRunEvent(event) && active && !active.clockRollback ? active.daily.dayKey : null;
    return rememberQualification(f, runId, event.seq, day) && day !== null ? 1 : 0;
  }
  function faucetFromRunEvents(f, runId, cursor, events, now) {
    if (!record(f) || !identifier(runId) || !integer(cursor, 0, MAX_SAFE) || !Array.isArray(events)) throw new TypeError('Invalid native RUN Faucet witness.');
    var draft = XP.clone(f);
    if (!events.length) return draft;
    var active = openRunFaucetDay(draft, now);
    for (var event of events.map(validateEvent).sort(function(a,b){return a.seq-b.seq;})) {
      if (event.seq > cursor + 1) throw new RangeError('Missing native RUN Faucet event.');
      observeRunFaucet(draft, runId, event, active, event.seq <= cursor);cursor = Math.max(cursor,event.seq);
    }
    return draft;
  }
  function qualifiedRuns(f, dayKey) {
    var ids = f.runQualifications ? Object.keys(f.runQualifications) : [], runs = 0;
    for (var i = 0; i < ids.length && runs < TASK_REQUIRED; i++) if (f.runQualifications[ids[i]].dayKey === dayKey) runs++;
    return runs;
  }
  function faucetSettings(config, now) {
    pokerXpMultiplier(config,now);if(record(config)&&own(config,'pokerLevel'))optionalData(config,'pokerLevel');
    var kartSpeed=record(config)&&own(config,'kartSpeed')?optionalData(config,'kartSpeed'):null;
    var kart=kartSpeed===null?null:typeof module==='object'&&module.exports?require('./mario-kart-policy-v1'):globalThis.BOMarioKart;
    if(kartSpeed!==null&&kart.speedUnits(kartSpeed)===kart.FACTOR_SCALE)kartSpeed=null;
    var table = requirements(config), rate = config && own(config, 'incompleteDailyRatePercent') ? config.incompleteDailyRatePercent : 50;
    // Confirmed incomplete-task default: 50%. Multiples of ten preserve exact
    // integer hundredths at every half-coin base reward and daily tier.
    if (!integer(rate, 0, 100) || rate % 10 !== 0) throw new RangeError('Incomplete daily rate configuration must be 0..100 percent in steps of 10 for exact hundredths.');
    var playerConfig = config && own(config, 'playerXpConfig') ? config.playerXpConfig : undefined;
    pokerXpMultiplier(playerConfig,now);
    if (config && (own(config, 'potionState') || own(config, 'now'))) {
      if (playerConfig !== undefined && !record(playerConfig)) throw new TypeError('Player XP configuration must be an object.');
      playerConfig = Object.assign({}, playerConfig);
      if (own(config, 'potionState')) playerConfig.potionState = config.potionState;
      if (own(config, 'now')) playerConfig.now = config.now;
    }
    var pokerLevel=record(config)&&own(config,'pokerLevel')?optionalData(config,'pokerLevel'):1;
    if (!integer(pokerLevel,1,40)) throw new RangeError('Poker faucet level must be an integer from 1 to 40.');
    if(record(config)&&own(config,'pokerEvents')||record(playerConfig)&&own(playerConfig,'pokerEvents')) {var ledger=record(config)&&own(config,'pokerEvents')?optionalData(config,'pokerEvents'):optionalData(playerConfig,'pokerEvents');playerConfig=Object.assign({},playerConfig);playerConfig.pokerEvents=ledger;playerConfig.now=now;}
    if(record(config)&&own(config,'pokerXpMultiplier')){playerConfig=Object.assign({},playerConfig);playerConfig.pokerXpMultiplier=optionalData(config,'pokerXpMultiplier');}
    var lavaLampDry=record(config)&&own(config,'lavaLampDry')&&config.lavaLampDry===true;
    return {table: table, incompleteRate: rate, potion: potionContext(playerConfig), poker:pokerEffects(playerConfig,now), pokerLevel:pokerLevel, pokerXp:pokerXpMultiplier(playerConfig,now), extraXp:extraRewardMultiplier(Object.assign({},record(config)&&own(config,'extraRewardMultiplier')?config:playerConfig,{sourceKind:'faucet'})), coinSource:coinSourceMultiplier(record(config)&&own(config,'coinSourceMultiplier')?config:playerConfig), playerConfig:playerConfig, playerTable: playerCosts(playerConfig), kart:kart, kartSpeed:kartSpeed, lavaLampDry:lavaLampDry};
  }
  function claimTier(claims) {
    var limits = [80, 100, 120, 150], rates = [100, 80, 60, 40];
    for (var i = 0; i < limits.length; i++) if (claims < limits[i]) return {percent: rates[i], next: limits[i], remaining: limits[i] - claims};
    return {percent: 20, next: null, remaining: null};
  }
  function coinCarry(f) { return f.coinRemainderHundredths || 0; }
  function coinBalance(p) { return p.coinsHalf / 2 + coinCarry(p.faucet) / 100; }
  function faucetView(p, now, settings) {
    var f = p.faucet, table = settings.table, required = table[f.level - 1], zeroCooldowns=false;
    // Persist only the native/Potion budget. Royal is a read-time reduction from
    // that same original claim anchor, so expiry restores the original wait.
    // The ocean surcharge is real time: it is held outside every reduction below
    // and added back after them, so Royal/Potion/observed work cannot shrink it.
    var oceanWaitMs=own(f,'oceanWait')&&f.oceanWait.ordinal===f.totalClaims&&f.oceanWait.lastClaimAt===f.lastClaimAt?OCEAN_WAIT_MS:0;
    var committedCooldownMs=Math.max(0,f.nextClaimAt-f.lastClaimAt-oceanWaitMs),effectiveNextClaimAt=f.nextClaimAt-oceanWaitMs;
    if(settings.poker.cooldownMultiplier===0.5)effectiveNextClaimAt=effectiveNextClaimAt-committedCooldownMs+pokerCooldownDuration(committedCooldownMs,settings.playerConfig,now);
    var observed = f.gameSpeedCooldown, bonusMs=0;
    if (observed) {
      if (now < observed.lastObservedUntil) throw new RangeError('The confirmed Faucet observation clock moved backwards.');
      bonusMs=Math.floor(observed.totalObservedMs/2);
    }
    // Speed changes the required work, NOT real, native/Potion/Royal, or
    // separately observed cooldown work. Nothing below is a stored deadline.
    var timing=settings.kartSpeed===null?null:settings.kart.faucetThreshold(now,f.lastClaimAt,effectiveNextClaimAt,bonusMs,settings.kartSpeed);
    effectiveNextClaimAt=(timing?timing.effectiveNextClaimAt:effectiveNextClaimAt-bonusMs)+oceanWaitMs;
    var remaining=oceanWaitMs?Math.max(0,effectiveNextClaimAt-now):timing?timing.remainingMs:Math.max(0,effectiveNextClaimAt-now);
    var ready=oceanWaitMs?remaining===0:timing?timing.ready:remaining===0;
    var maxLevel = f.level === MAX_FAUCET_LEVEL, configurationMissing = !maxLevel && required === null;
    // Legacy saves retain their per-tier counter for raw cloud compatibility.
    // Their truthful lifetime total is the progress numerator; queries never migrate it.
    var shownClaims = combinedClaims(f), remainingClaims = maxLevel || configurationMissing ? null : Math.max(0, required - shownClaims);
    var percent = maxLevel ? 100 : configurationMissing ? 0 : Number((Math.min(100, shownClaims / required * 100)).toFixed(2));
    var active = dailyClock(f, faucetDay(now)), daily = active.daily, runs = qualifiedRuns(f, daily.dayKey);
    var complete = runs >= TASK_REQUIRED, taskRate = complete ? 100 : settings.incompleteRate, tier = claimTier(daily.claims);
    // Exact integer rational, ONE final nearest-hundredth ROUND (positive ties up):
    // base half-coins * 50 * task/100 * tier/100 * genuine timed event.
    // Bounded numerator <= 141780000; integer carry remains the native 0..49.
    // Poker level remains accepted metadata for old callers, never a faucet
    // reward multiplier. Only a genuine timed Poker event can multiply it.
    var numerator=(f.level+1)*taskRate*tier.percent*100*settings.poker.faucetMultiplier;
    // Keep exact rational coin accounting: ×1.7 is numerator×17/10 BEFORE
    // the sole positive-half-up hundredth rounding. Never multiply balances.
    var coinNumerator=numerator*(settings.coinSource===1.7?17:10);
    var reward = Math.floor((coinNumerator+100000)/200000), carry = coinCarry(f);
    var trackedEarned = f.earnedLifetimeHundredths || 0;
    var baseCooldownMs = (600 - 10 * (f.level - 1)) * 1000, effects = settings.potion.effects;
    var nativeCooldownMs=baseCooldownMs*effects.cooldownMultiplier,cooldownMs=pokerCooldownDuration(nativeCooldownMs,settings.playerConfig,now);
    if (settings.lavaLampDry) { nativeCooldownMs = 3600000; cooldownMs = 3600000; }
    var awardedXp = 10 * effects.xpMultiplier * jokerXpMultiplier(settings.playerConfig) * manualXpMultiplier(p.level) * earnedXpMultiplier(p.level) * settings.pokerXp * settings.extraXp;
    var lifetimeKnown = own(f, 'earnedLifetimeHundredths') && f.lifetimeEarningsKnown === true;
    return {
      unlocked: p.level >= 25, level: f.level, claims: f.claims, totalClaims: f.totalClaims, actualTotalClaims:f.totalClaims, pokerClaims:f.pokerClaims?f.pokerClaims.total:0, progressionClaims:shownClaims,
      pokerLevel:settings.pokerLevel, pokerFaucetMultiplier:settings.poker.faucetMultiplier, zeroCooldowns:zeroCooldowns,
      requiredClaims: required, shownClaims: shownClaims, remainingClaims: remainingClaims, percent: percent, percentText: configurationMissing ? 'TBD' : percentText(percent),
      coins: coinBalance(p), coinsHalf: p.coinsHalf, coinRemainderHundredths: carry, pendingCoinHundredths: carry,
      baseRewardHalf: f.level + 1, baseRewardCoins: (f.level + 1) / 2,
      // rewardHalf is an accrued-amount compatibility alias, NOT wallet credit.
      rewardHalf: reward / 50, rewardCoins: reward / 100, rewardHundredths: reward,
      coinsAwardedHalf: Math.floor((carry + reward) / 50),
      cooldownMs: cooldownMs, nativeCooldownMs:nativeCooldownMs, baseCooldownMs: baseCooldownMs,
      cooldownMultiplier: effects.cooldownMultiplier, pokerCooldownMultiplier:settings.poker.cooldownMultiplier, committedCooldownMs:committedCooldownMs, effectiveNextClaimAt:effectiveNextClaimAt, lavaLampDry:settings.lavaLampDry===true,
      cooldownPotionApplied: f.cooldownPotionApplied === true,
      awardedXp: awardedXp, awardXp: awardedXp, baseXp: 10, potionXpMultiplier: effects.xpMultiplier,
      nextClaimAt: f.nextClaimAt, lastClaimAt: f.lastClaimAt, remainingMs: remaining,
       ready: p.level >= 25 && ready && !active.clockRollback,
       claimable: p.level>=25 && ready && !active.clockRollback && claimHasCapacity(p,now,reward,awardedXp,nativeCooldownMs,daily), configurationMissing: configurationMissing,
      missingClaimLevels: table.reduce(function (out, requirement, index) { if (requirement === null && index + 1 < MAX_FAUCET_LEVEL) out.push(index + 1); return out; }, []),
      maxLevel: maxLevel, terminal: maxLevel, claimsArePerLevel: false,
      claimsToday: daily.claims, earnedTodayHundredths: daily.earnedHundredths, earnedTodayCoins: daily.earnedHundredths / 100,
      dailyRuns: runs, taskRequired: TASK_REQUIRED, taskComplete: complete, taskRatePercent: taskRate,
      incompleteDailyRatePercent: settings.incompleteRate, claimTierPercent: tier.percent, effectiveRatePercent: taskRate * tier.percent / 100,
      nextTierAt: tier.next, remainingAtTier: tier.remaining, dayKey: daily.dayKey, resetAt: active.resetAt, clockRollback: active.clockRollback,
      earnedLifetimeHundredths: trackedEarned, trackedLifetimeEarnedCoins: trackedEarned / 100,
      earnedLifetimeCoins: lifetimeKnown ? trackedEarned / 100 : null, lifetimeEarningsKnown: lifetimeKnown
    };
  }
  function faucetInfo(p, now, config) {
    checkTime(now);
    var settings = faucetSettings(config,now);
    return faucetView(normalizeWithCosts(p, settings.playerTable), now, settings);
  }
  function failure(code, reason) { return {ok: false, code: code, reason: reason}; }
  function claimFailure(code, reason) { return Object.assign(failure(code, reason), {awardXp: 0, awardedXp: 0}); }
  function canAddClaimXp(value, awardedXp) {
    var next = value + awardedXp;
    // Passive XP is fractional. Permit ordinary floating roundoff, but reject
    // large banks where adding ten becomes zero, eight, sixteen, etc. XP itself
    // remains the existing floating model; coin/carry counters stay integers.
    var tolerance = Math.min(1e-8, Number.EPSILON * Math.max(awardedXp, value, next) * 2);
    return Number.isFinite(next) && next > value && Math.abs((next - value) - awardedXp) <= tolerance;
  }
  function claimHasCapacity(p,now,reward,xp,cooldown,daily) {
    var f=p.faucet,next=now+cooldown,carry=coinCarry(f)+reward;
    return integer(p.coinsHalf+Math.ceil(carry/50),0,MAX_SAFE)&&integer(f.claims+1,0,MAX_SAFE)&&integer(f.totalClaims+1,0,MAX_SAFE)&&integer(daily.claims+1,0,MAX_SAFE)&&integer(daily.earnedHundredths+reward,0,MAX_SAFE)&&integer((f.earnedLifetimeHundredths||0)+reward,0,MAX_SAFE)&&Number.isFinite(next)&&next<=MAX_SAFE&&next>now&&integer(combinedClaims(f)+1,0,MAX_SAFE)&&canAddClaimXp(p.xp,xp)&&canAddClaimXp(p.totalXp,xp);
  }
  function claimFaucet(p, now, options) {
    if (!record(p)) return claimFailure('invalid-profile', 'A progression profile is required.');
    if (!nonnegative(now)) return claimFailure('invalid-time', 'Claim time must be a finite non-negative timestamp.');
    var settings, draft, info;
    try { settings = faucetSettings(options,now); } catch (error) { return claimFailure('invalid-config', error.message); }
    try {
      draft = normalizeWithCosts(p, settings.playerTable);
      info = faucetView(draft, now, settings);
    } catch (error) { return claimFailure(/overflow/i.test(error.message) ? 'overflow' : 'invalid-profile', error.message); }
    if (!info.unlocked) return claimFailure('locked', 'The virtual coin faucet unlocks at player level 25.');
    if (!record(options) || options.passedCaptcha !== true) return claimFailure('validation-failed', 'The local CAPTCHA must be answered correctly.');
    if (info.clockRollback) return claimFailure('clock-rollback', 'The daily clock is earlier than the last saved faucet day.');
    if (!info.ready) return Object.assign(claimFailure('cooldown', 'The faucet cooldown has not finished.'), {remainingMs: info.remainingMs, nextClaimAt: info.nextClaimAt});
    // Ocean claim law. The two rolls are drawn only for a genuine accepted claim
    // in the ocean and only when the original reward can actually pay a coin;
    // they are drawn BEFORE the first write, so a refusal changes nothing.
    var ocean = oceanArea(options) === 'ocean', losses = 0;
    if (ocean && info.rewardHundredths > 0) {
      var first = oceanDraw();
      if (first === null) return claimFailure('entropy', 'Independent ocean entropy is unavailable.');
      if (first < 3000) {
        losses = 1;
        if (info.rewardHundredths - 100 > 0) {
          var second = oceanDraw();
          if (second === null) return claimFailure('entropy', 'Independent ocean entropy is unavailable.');
          if (second < 1033) losses = 2;
        }
      }
    }
    var next = now + info.nativeCooldownMs + (ocean ? OCEAN_WAIT_MS : 0), f = draft.faucet, table = settings.table;
    var reward = Math.max(0, info.rewardHundredths - 100 * losses), carryTotal = coinCarry(f) + reward, creditedHalf = Math.floor(carryTotal / 50);
    var earnedLifetime = (f.earnedLifetimeHundredths || 0) + reward;
    // Reserve safe half-coin capacity for pending carry too; never strand
    // fractional income beyond the wallet's safe-integer boundary.
    if (!integer(draft.coinsHalf + Math.ceil(carryTotal / 50), 0, MAX_SAFE) || !integer(f.claims + 1, 0, MAX_SAFE) ||
        !integer(f.totalClaims + 1, 0, MAX_SAFE) || !integer(info.claimsToday + 1, 0, MAX_SAFE) ||
        !integer(info.earnedTodayHundredths + reward, 0, MAX_SAFE) || !integer(earnedLifetime, 0, MAX_SAFE) ||
        !Number.isFinite(next) || next > MAX_SAFE || next <= now || !integer(combinedClaims(f)+1,0,MAX_SAFE) ||
        !canAddClaimXp(draft.xp, info.awardedXp) || !canAddClaimXp(draft.totalXp, info.awardedXp)) {
      return claimFailure('overflow', 'The coin ledger, XP, earnings, claim counter or timestamp would overflow.');
    }
    var fromLevel = savedLevel(p), earnedXp;
    try {
      draft = prepareAward(p, settings.playerTable, info.awardedXp, 'faucet:'+(draft.faucet.totalClaims+1), 'faucet'); f = draft.faucet;
      earnedXp = award(draft, 10, info.awardedXp/10, settings.playerTable);
    } catch (error) { return claimFailure('overflow', error.message); }
    draft.coinsHalf += creditedHalf; f.coinRemainderHundredths = carryTotal % 50;
    f.daily = {dayKey: info.dayKey, claims: info.claimsToday + 1, earnedHundredths: info.earnedTodayHundredths + reward};
    f.lifetimeEarningsKnown = info.lifetimeEarningsKnown; f.earnedLifetimeHundredths = earnedLifetime;
    delete f.gameSpeedCooldown;
    f.totalClaims++; f.claims = f.totalClaims; f.lastClaimAt = now; f.nextClaimAt = next;
    // One-use receipt: it belongs to THIS claim only, so the next wait keeps the
    // extra 30 s while a later claim without the ocean simply drops it.
    if (ocean) f.oceanWait = {version: 1, ordinal: f.totalClaims, lastClaimAt: now};
    else delete f.oceanWait;
    // Exactly one reduction per WAIT, not one reduction per replacement bottle.
    if (info.cooldownMultiplier === 0.5) f.cooldownPotionApplied = true;
    else delete f.cooldownPotionApplied;
    if (settings.potion.active && POT.hasEffect(settings.potion.active,'cooldown')) rememberCooldown(f, settings.potion.active.uid);
    // Only a successful claim settles earned cumulative thresholds. No startup
    // awards, subtraction or downgrade; unknown thresholds hold, duplicates advance safely.
    while (f.level < MAX_FAUCET_LEVEL && table[f.level - 1] !== null && combinedClaims(f) >= table[f.level - 1]) {
      f.level++;
    }
    commit(p, draft, settings.playerTable.liveLevelInterest);
    var xpSummary = summary(draft, fromLevel, earnedXp, settings.playerTable),nextView=faucetView(draft, now, settings);
    return Object.assign({}, xpSummary, {
      ok: true, awardXp: earnedXp, xpSummary: xpSummary, playerConfigurationMissing: xpSummary.configurationMissing,
      rewardHalf: reward / 50, coinsAwardedHalf: creditedHalf,
      baseRewardHalf: info.baseRewardHalf, baseRewardCoins: info.baseRewardCoins,
      rewardCoins: reward / 100, rewardHundredths: reward, coinsHalf: draft.coinsHalf, coins: coinBalance(draft),
      coinRemainderHundredths: f.coinRemainderHundredths, pendingCoinHundredths: f.coinRemainderHundredths,
      taskRatePercent: info.taskRatePercent, claimTierPercent: info.claimTierPercent, effectiveRatePercent: info.effectiveRatePercent,
      claimedLevel: info.level, level: f.level, claims: f.claims, totalClaims: f.totalClaims,
      cooldownMs: info.cooldownMs, baseCooldownMs: info.baseCooldownMs, cooldownMultiplier: info.cooldownMultiplier,
       committedCooldownMs: info.nativeCooldownMs, nativeCooldownMs:info.nativeCooldownMs, pokerCooldownMultiplier:info.pokerCooldownMultiplier, effectiveNextClaimAt:settings.kartSpeed===null&&!ocean?now+info.cooldownMs:nextView.effectiveNextClaimAt, potionXpMultiplier: info.potionXpMultiplier, nextClaimAt: next, lastClaimAt: now,
       ...(ocean ? {oceanWaitMs: OCEAN_WAIT_MS, oceanLosses: losses} : {}),
       configurationMissing: f.level < MAX_FAUCET_LEVEL && table[f.level - 1] === null,
       faucet: nextView
    });
  }
  function creditPokerClaims(p, receipt, config) {
    try {
      requireProfile(p);var keys=capDataKeys(receipt);
      if ((keys.length!==2&&keys.length!==3)||!keys.includes('roundId')||!keys.includes('serial')||keys.some(function(k){return !['roundId','serial','claimsTotal'].includes(k);})||!integer(receipt.serial,1,MAX_SAFE)||receipt.roundId!=='poker:'+receipt.serial) throw new RangeError('Invalid Royal faucet progression source.');
      var draft=normalize(p,config),f=draft.faucet,prior=f.pokerClaims,previous=prior?prior.total:0,total=previous+100;
      if (!integer(total,100,MAX_SAFE)||receipt.serial<=(prior?prior.lastSerial:0)||own(receipt,'claimsTotal')&&receipt.claimsTotal!==total) throw new RangeError('Stale, mismatched or overflowing Royal faucet progression source.');
      f.pokerClaims=pokerClaims({total:total,lastSerial:receipt.serial,lastRoundId:receipt.roundId});combinedClaims(f);
      var table=requirements(config);while(f.level<MAX_FAUCET_LEVEL&&table[f.level-1]!==null&&combinedClaims(f)>=table[f.level-1]) f.level++;
      commit(p,draft);return {ok:true,creditedClaims:100,pokerClaims:{...f.pokerClaims},actualTotalClaims:f.totalClaims,progressionClaims:combinedClaims(f),level:f.level,configurationMissing:f.level<MAX_FAUCET_LEVEL&&table[f.level-1]===null};
    } catch(error) {return failure('invalid-poker-claims',error.message);}
  }
  function applyCooldownPotion(p, now, potionState) {
    if (!record(p) || !integer(p.level, 1, MAX_PLAYER_LEVEL) || !record(p.faucet) || !integer(p.faucet.level, 1, MAX_FAUCET_LEVEL)) {
      return failure('invalid-profile', 'A valid progression profile with a faucet ledger is required.');
    }
    if (!nonnegative(now) || now > MAX_SAFE) return failure('invalid-time', 'Cooldown time must be a finite safe timestamp.');
    var context;
    try { context = potionContext({potionState: potionState, now: now}); }
    catch (error) { return failure('invalid-potions', error.message); }
    var active = context.active, f = p.faucet, deadline = f.nextClaimAt;
    if (!nonnegative(deadline) || deadline > MAX_SAFE || !nonnegative(f.lastClaimAt) || f.lastClaimAt > MAX_SAFE) {
      return failure('invalid-profile', 'Invalid saved faucet cooldown timestamps.');
    }
    var receipts;
    try { receipts = own(f, 'cooldownPotionReceipts') ? copyCooldownReceipts(f.cooldownPotionReceipts) : {}; }
    catch (error) { return failure('invalid-profile', error.message); }
    var eligible = active && POT.hasEffect(active,'cooldown'), duplicate = !!eligible && own(receipts, active.uid);
    if (own(f, 'cooldownPotionApplied') && typeof f.cooldownPotionApplied !== 'boolean') return failure('invalid-profile', 'Invalid saved faucet cooldown potion flag.');
    var remaining = Math.max(0, deadline - now), applied = !!eligible && !duplicate && remaining > 0 && f.cooldownPotionApplied !== true;
    var next = applied ? now + remaining / 2 : deadline;
    if (!nonnegative(next) || next > MAX_SAFE) return failure('overflow', 'Faucet cooldown deadline overflow.');
    // This helper never normalizes/settles progression, coins, claims or XP.
    if (eligible && !duplicate) {
      put(receipts, active.uid, true);
      p.faucet = Object.assign({}, f, {nextClaimAt: next, cooldownPotionReceipts: receipts});
      if (applied) p.faucet.cooldownPotionApplied = true;
      canonicalFaucetOrder(p.faucet);
    }
    var base = (600 - 10 * (f.level - 1)) * 1000;
    return {ok: true, applied: applied, duplicate: duplicate, nextClaimAt: next, remainingMs: Math.max(0, next - now),
      baseCooldownMs: base, cooldownMs: base * context.effects.cooldownMultiplier,
      cooldownMultiplier: context.effects.cooldownMultiplier, cooldownPotionApplied: applied || f.cooldownPotionApplied === true,
      committedCooldownMs: Math.max(0, next - f.lastClaimAt)};
  }
  function catalogPrices(catalog) {
    var prices = {};
    function entry(id, price) {
      if (!identifier(id) || !integer(price, 0, MAX_SAFE)) throw new TypeError('Catalog IDs and integer half-coin prices must be explicitly configured.');
      if (own(prices, id)) throw new TypeError('Duplicate catalog Joker ID.');
      put(prices, id, price);
    }
    if (catalog === undefined || catalog === null) return prices;
    if (Array.isArray(catalog)) catalog.forEach(function (item) {
      if (!record(item) || !own(item, 'id') || !own(item, 'priceHalf')) throw new TypeError('Catalog entries require id and priceHalf.');
      entry(item.id, item.priceHalf);
    });
    else if (record(catalog)) Object.keys(catalog).forEach(function (id) {
      var item = catalog[id];
      if (typeof item === 'number') entry(id, item);
      else {
        if (!record(item) || !own(item, 'priceHalf') || (own(item, 'id') && item.id !== id)) throw new TypeError('Catalog map entries require a matching ID and priceHalf.');
        entry(id, item.priceHalf);
      }
    });
    else throw new TypeError('An explicit Joker unlock catalog is required.');
    return prices;
  }
  function spendCoinsHalf(p,priceHalf,config){requireProfile(p);if(!Number.isSafeInteger(priceHalf)||priceHalf<0)throw new TypeError('Invalid native coin-half price');const draft=JSON.parse(JSON.stringify(p));if(!Number.isFinite(draft.coinsHalf)||draft.coinsHalf<priceHalf)throw new Error('Insufficient native coins');const after=draft.coinsHalf-priceHalf;if(!Number.isFinite(after)||after<0)throw new Error('Invalid native coin-half debit');draft.coinsHalf=after;return draft;}

  function unlockJoker(p, jokerId, priceHalf, catalog, config) {
    if (!record(p)) return failure('invalid-profile', 'A progression profile is required.');
    if (!identifier(jokerId)) return failure('invalid-joker', 'A configured Joker ID is required.');
    if (!integer(priceHalf, 0, MAX_SAFE)) return failure('invalid-price', 'Price must be a non-negative integer number of half-coins.');
    var prices;
    try { prices = catalogPrices(catalog); } catch (error) { return failure('invalid-catalog', error.message); }
    if (!own(prices, jokerId)) return failure('unconfigured-joker', 'No coin unlock catalog entry is configured for this Joker.');
    if (prices[jokerId] !== priceHalf) return failure('price-mismatch', 'Requested price does not match the configured half-coin price.');
    var draft = normalize(p, config);
    if (draft.unlockedJokers.indexOf(jokerId) !== -1) return failure('already-owned', 'This Joker is already unlocked; no coins were spent.');
    if (draft.coinsHalf < priceHalf) return failure('insufficient-coins', 'Not enough virtual coins.');
    draft.coinsHalf -= priceHalf; draft.unlockedJokers.push(jokerId); commit(p, draft);
    return {ok: true, jokerId: jokerId, priceHalf: priceHalf, coinsHalf: draft.coinsHalf, coins: coinBalance(draft),
      coinRemainderHundredths: coinCarry(draft.faucet), pendingCoinHundredths: coinCarry(draft.faucet)};
  }

  // Optional Emerald Faucet Skill is a separate cumulative receipt, never native Faucet history.
  var FSK_TARGETS = Object.freeze([10,20,31,42,55,70,100,125,200,366,500,750,1000,1100,1200,1380,1587,1826,2100,2415,2778,3195,3675,4227]);
  function validateFaucetSkill(s, nativeTotalClaims) {
    if (s === undefined) return true;
    var keys = ['version','xp','revision','lastClaimOrdinal','lastJobId'];
    if (!record(s) || Object.keys(s).length !== keys.length || !keys.every(function(k){return own(s,k);}) ||
        s.version !== 1 || !Number.isSafeInteger(s.xp) || s.xp < 1 || s.revision !== s.xp ||
        !Number.isSafeInteger(s.lastClaimOrdinal) || s.lastClaimOrdinal < s.xp ||
        typeof s.lastJobId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s.lastJobId)) throw new TypeError('Invalid whole Faucet Skill receipt. Keep the original save.');
    if (arguments.length > 1 && (!Number.isSafeInteger(nativeTotalClaims) || nativeTotalClaims < s.lastClaimOrdinal)) throw new TypeError('Faucet Skill exceeds its native claim ordinal.');
    return true;
  }
  function faucetSkillInfo(s) {
    validateFaucetSkill(s);
    var xp = s === undefined ? 0 : s.xp, level = 1;
    while (level < 25 && xp >= FSK_TARGETS[level-1]) level++;
    var target = level === 25 ? null : FSK_TARGETS[level-1], factor = 100-2*(level-1);
    return {visible:s !== undefined,level:level,xp:xp,revision:s === undefined ? 0 : s.revision,remaining:target === null ? 0 : target-xp,target:target,percent:target === null ? 100 : Math.min(100,xp/target*100),solveMs:50000*factor/100,returnMs:10000*factor/100};
  }
  function grantFaucetSkill(s, receipt) {
    validateFaucetSkill(s);
    var revision = s === undefined ? 0 : s.revision;
    if (!record(receipt) || receipt.expectedRevision !== revision || !Number.isSafeInteger(receipt.claimOrdinal) || receipt.claimOrdinal < 1 ||
        receipt.claimOrdinal !== receipt.expectedOrdinal || revision >= MAX_SAFE ||
        s !== undefined && (receipt.claimOrdinal <= s.lastClaimOrdinal || receipt.jobId === s.lastJobId)) throw new TypeError('Stale or duplicate Faucet Skill claim receipt.');
    var next = {version:1,xp:revision+1,revision:revision+1,lastClaimOrdinal:receipt.claimOrdinal,lastJobId:receipt.jobId};
    validateFaucetSkill(next);return {ok:true,state:next,view:faucetSkillInfo(next)};
  }

  // ── Pets domain: catalogue, original SVG art, rentals, build paths, conduct ──
  var PETS = (function () {
    var TONE_KEYS = Object.freeze(['cheerful','curious','calm','bold','playful','gentle']);
    var TONE_WORDS = [
      ['cheerful', ['cheerful','happy','sunny','bright','bouncy','energetic','sparky','busy','sweet','celebrat','excited','enthusias','encourag','cheers','buzzing']],
      ['curious', ['curious','wonder','question','inquisitive','explor','observ','restless','clever','sly','idea','helpful']],
      ['calm', ['calm','steady','patient','ancient','majestic','gentle','shy','quiet','serene','wise','watch','focused','weight of time','braver']],
      ['bold', ['bold','brave','fierce','proud','protective','tenacious','scrappy','plucky','adventur','charg','strikes','never backs','big roar','big heart']],
      ['playful', ['playful','joke','splash','dramatic','trick','fun','mischief','tease','grins','tasty']],
      ['gentle', ['gentle','kind','soft','timid','loyal','whispers','kindly','loves a good']]
    ];
    function petTone(p) {
      var text = (String(p.personality || '') + ' ' + String(p.name || '')).toLowerCase();
      for (var i = 0; i < TONE_WORDS.length; i++) {
        var words = TONE_WORDS[i][1];
        for (var j = 0; j < words.length; j++) if (text.indexOf(words[j]) >= 0) return TONE_WORDS[i][0];
      }
      return 'curious';
    }
    var PET_ABILITIES = Object.freeze([
      Object.freeze({id:"gem_sniff",effect:"gemDropPct",value:0.5,text:{en:"Gem sniff: +0.5% Gem drop chance per scored card",es:"Olfato de gema: +0,5 % de probabilidad de gema por carta puntuada",fr:"Flair de gemme : +0,5 % de chances de gemme par carte marquée"}}),
      Object.freeze({id:"stone_sniff",effect:"stoneDropPct",value:1,text:{en:"Stone sniff: +1% Stone drop chance per scored card",es:"Olfato de piedra: +1 % de probabilidad de piedra por carta puntuada",fr:"Flair de pierre : +1 % de chances de pierre par carte marquée"}}),
      Object.freeze({id:"cluster_nose",effect:"clusterDropPct",value:0.02,text:{en:"Cluster nose: +0.02% Cluster chance when a Gem drops",es:"Nariz de racimo: +0,02 % de probabilidad de racimo cuando cae una gema",fr:"Nez de grappe : +0,02 % de chances de grappe quand une gemme tombe"}}),
      Object.freeze({id:"study_buddy",effect:"xpPct",value:5,text:{en:"Study buddy: +5% Player XP",es:"Compañero de estudio: +5 % de XP de jugador",fr:"Copain d’étude : +5 % d’XP de joueur"}}),
      Object.freeze({id:"bargain",effect:"shopDiscountPct",value:5,text:{en:"Bargain: 5% off shop prices",es:"Ganga: 5 % de descuento en precios de tienda",fr:"Bonne affaire : 5 % de réduction sur les prix de la boutique"}}),
      Object.freeze({id:"reroll_light",effect:"rerollDiscountPct",value:10,text:{en:"Reroll light: 10% off rerolls",es:"Luz de relanzado: 10 % de descuento al relanzar",fr:"Lumière de relance : 10 % de réduction sur les relances"}}),
      Object.freeze({id:"nest_egg",effect:"startMoney",value:2,text:{en:"Nest egg: +$2 starting money",es:"Nido: +2 $ de dinero inicial",fr:"Nid : +2 $ d’argent de départ"}}),
      Object.freeze({id:"vault",effect:"interestCap",value:1,text:{en:"Vault: +1 interest cap",es:"Cámara: +1 al límite de intereses",fr:"Coffre : +1 au plafond des intérêts"}}),
      Object.freeze({id:"pocket",effect:"consumableSlots",value:1,text:{en:"Pocket: +1 consumable slot",es:"Bolsillo: +1 ranura de consumible",fr:"Poche : +1 emplacement de consommable"}}),
      Object.freeze({id:"royal",effect:"rankFaceBonus",value:1,text:{en:"Royal: +1 Rank card when a scored card is J, Q or K",es:"Real: +1 carta de rango cuando una carta puntuada es J, Q o K",fr:"Royal : +1 carte de rang quand une carte marquée est V, D ou R"}}),
      Object.freeze({id:"ace",effect:"rankAceBonus",value:1,text:{en:"Ace: +1 Rank card when a scored card is an Ace",es:"As: +1 carta de rango cuando una carta puntuada es un as",fr:"As : +1 carte de rang quand une carte marquée est un As"}}),
      Object.freeze({id:"boss",effect:"rankBossBonus",value:1,text:{en:"Boss hunter: +1 Rank card on Boss Blinds",es:"Cazajefes: +1 carta de rango en ciegas jefe",fr:"Chasseur de boss : +1 carte de rang sur les cibles de boss"}})
    ]);
    function abilityFor(name) {
      var n = typeof name === 'string' ? name : (name && typeof name.name === 'string' ? name.name : '');
      if (!n) return null;
      if (n === 'Flutterbyte') return PET_ABILITIES[0];
      return PET_ABILITIES[hashStr(n) % PET_ABILITIES.length];
    }
    var CATALOGUE = Object.freeze([{"name":"Navi the Fairy","species":"Named companion","personality":"Bright; curious; loves pointing out helpful things.","kind":"named"},{"name":"Mothim","species":"Named companion","personality":"Restless; flutters from one bright idea to the next.","kind":"named"},{"name":"Bee","species":"Named companion","personality":"Busy; cheerful; always buzzing with encouragement.","kind":"named"},{"name":"Mantis","species":"Named companion","personality":"Focused; patient; strikes when the moment is right.","kind":"named"},{"name":"Dialga","species":"Named companion","personality":"Ancient; steady; speaks with the weight of time.","kind":"named"},{"name":"Krillion","species":"Named companion","personality":"Proud; protective; a tiny king with a big roar.","kind":"named"},{"name":"Rayquaza","species":"Named companion","personality":"Majestic; calm; watches over the whole sky.","kind":"named"},{"name":"Jade the Dolphin","species":"Named companion","personality":"Playful; clever; loves a good splash and a clever plan.","kind":"named"},{"name":"Dratini","species":"Named companion","personality":"Gentle; shy; grows braver with every round.","kind":"named"},{"name":"Venipede","species":"Named companion","personality":"Tenacious; loyal; charges forward with a big heart.","kind":"named"},{"name":"Corphish","species":"Named companion","personality":"Plucky; scrappy; never backs down from a challenge.","kind":"named"},{"name":"Eelektrik","species":"Named companion","personality":"Energetic; sparky; zaps out ideas with excitement.","kind":"named"},{"name":"Tatsugiri","species":"Named companion","personality":"Sly; dramatic; loves a clever trick and a tasty plan.","kind":"named"},{"name":"Ledyba","species":"Named companion","personality":"Sweet; timid; cheers loudly for its friends.","kind":"named"},{"name":"Nimbus Nib","species":"Cloud-puff fox","personality":"Curious; celebrates small discoveries.","kind":"original"},{"name":"Tumblehalo","species":"Ribbon-tailed sky otter","personality":"Playful; turns mistakes into gentle jokes.","kind":"original"},{"name":"Puddlewing","species":"Kite-winged pufflet","personality":"Adventurous; loves sharing travel stories.","kind":"original"},{"name":"Wispwhistle","species":"Breeze-fluted alpaca","personality":"Patient; enjoys humming cheerful tunes.","kind":"original"},{"name":"Comet Crumb","species":"Pocket-comet tortoise","personality":"Steady; reminds friends to enjoy the journey.","kind":"original"},{"name":"Pip Orchard","species":"Acorn-crowned orchard pony","personality":"Helpful; loves making everyone feel included.","kind":"original"},{"name":"Peachpocket","species":"Peachpod dormouse","personality":"Thoughtful; remembers little acts of kindness.","kind":"original"},{"name":"Berrybutton","species":"Berry-flecked puffquail","personality":"Sociable; starts lighthearted conversations.","kind":"original"},{"name":"Pear Parasol","species":"Umbrella-pear capybara","personality":"Relaxed; always has a calm, friendly thought.","kind":"original"},{"name":"Apricot Antler","species":"Blossom-antlered cloud fawn","personality":"Gentle; notices beautiful everyday details.","kind":"original"},{"name":"Foldle","species":"Origami hedgehog","personality":"Inventive; enjoys simple craft ideas.","kind":"original"},{"name":"Ribbon Rook","species":"Silk-ribbon rook","personality":"Polite; loves giving sincere compliments.","kind":"original"},{"name":"Patch Patter","species":"Quilt-patch tapir","personality":"Comforting; enjoys cosy movie discussions.","kind":"original"},{"name":"Thimbletuff","species":"Thimble-hatted wool puff","personality":"Earnest; finds fun in learning new things.","kind":"original"},{"name":"Buttonboat","species":"Button-shelled pond skimmer","personality":"Easygoing; likes imaginary seaside outings.","kind":"original"},{"name":"Chime Cheeks","species":"Windchime chinchilla","personality":"Cheerful; makes up tiny friendly melodies.","kind":"original"},{"name":"Tempo Tuft","species":"Four-footed drum puff","personality":"Bouncy; loves finding rhythms in daily life.","kind":"original"},{"name":"Lullabell","species":"Bell-flower snail","personality":"Unhurried; offers kind, reassuring remarks.","kind":"original"},{"name":"Maraca Mango","species":"Maraca-tailed fruit lemur","personality":"Expressive; likes lighthearted dance stories.","kind":"original"},{"name":"Piccolo Pebble","species":"Pebble-bodied flute finch","personality":"Observant; shares curious, friendly questions.","kind":"original"},{"name":"Coral Cuddle","species":"Coral-crowned sea huglet","personality":"Affectionate; enjoys talking about friendship.","kind":"original"},{"name":"Bubblebrim","species":"Bubble-sailed sea skater","personality":"Optimistic; finds something fun in rainy days.","kind":"original"},{"name":"Pearl Pancake","species":"Pearl-spotted pancake ray","personality":"Mellow; enjoys silly breakfast debates.","kind":"original"},{"name":"Kelp Kettle","species":"Teapot-shaped kelp seal","personality":"Welcoming; loves imagining friendly tea parties.","kind":"original"},{"name":"Tidaltuft","species":"Star-foam shore pup","personality":"Loyal; cheers on friends without pressure.","kind":"original"},{"name":"Fern Fable","species":"Fern-frilled book badger","personality":"Imaginative; tells gentle woodland tales.","kind":"original"},{"name":"Mossmallow","species":"Moss-cushion wombat","personality":"Peaceful; appreciates quiet, happy moments.","kind":"original"},{"name":"Acorn Atlas","species":"Acorn-backed mini mammoth","personality":"Dependable; likes helping friends explore ideas.","kind":"original"},{"name":"Clover Caper","species":"Clover-eared hop rabbit","personality":"Sprightly; loves playful word puzzles.","kind":"original"},{"name":"Twiggle","species":"Twig-loop mini moose","personality":"Curious; asks thoughtful questions about nature.","kind":"original"},{"name":"Snow Souffle","species":"Snow-souffle ram","personality":"Cosy; enjoys stories about helping neighbours.","kind":"original"},{"name":"Frostfreckle","species":"Cotton-ice penguin","personality":"Witty; shares harmless little jokes.","kind":"original"},{"name":"Mittenmoon","species":"Mitten-foot snow paca","personality":"Considerate; likes finding comfort in simple things.","kind":"original"},{"name":"Flurryfloss","species":"Snowflake-maned cloud pony","personality":"Dreamy; invents cheerful make-believe journeys.","kind":"original"},{"name":"Icicle Ibis","species":"Ice-ribbon ibis","personality":"Graceful; loves discussing music and colours.","kind":"original"},{"name":"Biscuit Bloom","species":"Petal-winged biscuit puff","personality":"Sunny; celebrates everyone's different tastes.","kind":"original"},{"name":"Custard Skipper","species":"Pudding-cloud hop bean","personality":"Energetic; enjoys silly but kind observations.","kind":"original"},{"name":"Toffee Tangle","species":"Toffee-ribbon tumble puff","personality":"Good-humoured; sees new possibilities in mix-ups.","kind":"original"},{"name":"Sprinkle Sprout","species":"Seedpod cupcake chick","personality":"Enthusiastic; enjoys sharing new hobbies.","kind":"original"},{"name":"Marmalade Mallow","species":"Orange-jelly cushion sloth","personality":"Relaxed; finds delight in taking a gentle pace.","kind":"original"},{"name":"Orbit Oat","species":"Oat-shaped moon yak","personality":"Thoughtful; likes asking friendly space questions.","kind":"original"},{"name":"Starlace","species":"Lace-star lantern jelly","personality":"Gentle; makes up hopeful bedtime adventures.","kind":"original"},{"name":"Cosy Cosmos","species":"Pocket-planet panda","personality":"Friendly; loves hearing different points of view.","kind":"original"},{"name":"Moon Mochi","species":"Moon-dimpled mochi hare","personality":"Playful; invents cheerful names for constellations.","kind":"original"},{"name":"Aurora Aster","species":"Aurora-maned star ferret","personality":"Wonder-filled; spots beauty in ordinary places.","kind":"original"},{"name":"Tickletock","species":"Spring-tail toy duckling","personality":"Upbeat; makes gentle jokes about everyday routines.","kind":"original"},{"name":"Whirligig Walt","species":"Walnut-wheeled toy gecko","personality":"Inventive; loves imagining useful little gadgets.","kind":"original"},{"name":"Spool Sprinter","species":"Spool-backed windup stoat","personality":"Resourceful; celebrates practice rather than perfection.","kind":"original"},{"name":"Pocket Parade","species":"Accordion-legged toy terrier","personality":"Sociable; enjoys friendly celebrations of small wins.","kind":"original"},{"name":"Hinge Honey","species":"Wood-ribbon toy swallow","personality":"Patient; likes explaining how simple things work.","kind":"original"},{"name":"Doodle Dew","species":"Pencil-frilled pond doodle","personality":"Creative; enjoys making up colourful stories.","kind":"original"},{"name":"Petal Perch","species":"Flower-seat bud bouncer","personality":"Welcoming; always leaves room for another friend.","kind":"original"},{"name":"Sprig Sonata","species":"Violin-leaf meadow cricket","personality":"Musical; likes comparing cheerful film soundtracks.","kind":"original"},{"name":"Tulip Tumble","species":"Tulip-cup piglet","personality":"Good-natured; laughs kindly at its own silly ideas.","kind":"original"},{"name":"Dandelion Dimple","species":"Dandelion-puff dodo","personality":"Hopeful; loves sharing gentle wishes for tomorrow.","kind":"original"},{"name":"Opal Oolong","species":"Opal-teacup pangolin","personality":"Courteous; enjoys cosy chats about new interests.","kind":"original"},{"name":"Quartz Quibble","species":"Quartz-bubble quokka","personality":"Inquisitive; enjoys friendly, never-mean debates.","kind":"original"},{"name":"Amber Amble","species":"Amber-glow mini bison","personality":"Dependable; offers calm encouragement.","kind":"original"},{"name":"Pebble Praline","species":"Pebble-petal armadillo","personality":"Practical; likes turning big ideas into little steps.","kind":"original"},{"name":"Citrine Cuddle","species":"Citrine-cushion sky squirrel","personality":"Generous; loves sharing interesting discoveries.","kind":"original"},{"name":"Maple Mingle","species":"Maple-winged plush goose","personality":"Sociable; welcomes everyone's favourite stories.","kind":"original"},{"name":"Russet Ruffle","species":"Leaf-frilled mini ostrich","personality":"Lively; enjoys playful language and tongue twisters.","kind":"original"},{"name":"Conker Coo","species":"Conker-capped round pigeon","personality":"Modest; notices when somebody has been helpful.","kind":"original"},{"name":"Pumpkin Purl","species":"Pumpkin-knit turtle","personality":"Cosy; enjoys crafts and cheerful seasonal stories.","kind":"original"},{"name":"Harvest Hush","species":"Hay-cloud mini llama","personality":"Peaceful; enjoys appreciating a good day's effort.","kind":"original"},{"name":"Drizzle Dazzle","species":"Rainbow-bead platypus","personality":"Optimistic; finds fun plans for rainy afternoons.","kind":"original"},{"name":"Brolly Bean","species":"Umbrella-backed puddle chameleon","personality":"Adaptable; likes trying new, friendly ideas.","kind":"original"},{"name":"Mist Meringue","species":"Mist-curl sugar swan","personality":"Graceful; enjoys calm conversations about art.","kind":"original"},{"name":"Raindrop Rollo","species":"Rolling raindrop puff","personality":"Jolly; invents harmless little guessing games.","kind":"original"},{"name":"Rainbow Rusk","species":"Rainbow-toast puffin","personality":"Quirky; loves cheerful breakfast conversation.","kind":"original"},{"name":"Satchel Skim","species":"Story-satchel kangaroo","personality":"Adventurous; shares gentle imaginary travel tales.","kind":"original"},{"name":"Compass Cress","species":"Compass-petal garden roller","personality":"Helpful; enjoys finding kind ways forward.","kind":"original"},{"name":"Postcard Puff","species":"Postcard-winged plush grifflet","personality":"Expressive; loves hearing about happy memories.","kind":"original"},{"name":"Lantern Lilt","species":"Lantern-tailed sky fennec","personality":"Considerate; makes ordinary moments feel special.","kind":"original"},{"name":"Button Breeze","species":"Floating dandelion walrus","personality":"Good-humoured; enjoys funny but gentle observations.","kind":"original"},{"name":"Confetti Cormorant","species":"Confetti-plume mini cormorant","personality":"Festive; celebrates effort without boasting.","kind":"original"},{"name":"Festival Flump","species":"Ribbon-mallow plush boar","personality":"Warm; enjoys making every friend feel welcome.","kind":"original"},{"name":"Jingle Juniper","species":"Juniper-bell ribbon llama","personality":"Musical; likes inventing friendly celebration songs.","kind":"original"},{"name":"Streamer Squeak","species":"Streamer-maned carnival mouse","personality":"Playful; enjoys making up kind comedy scenes.","kind":"original"},{"name":"Tinsel Toot","species":"Tinsel-frilled trumpet newt","personality":"Enthusiastic; loves cheerful musical surprises.","kind":"original"},{"name":"Crayon Cobalt","species":"Crayon-crested colour salamander","personality":"Creative; enjoys imagining new colour combinations.","kind":"original"},{"name":"Puzzle Pippin","species":"Puzzle-poncho raccoon","personality":"Thoughtful; treats puzzles as fun, not a competition.","kind":"original"},{"name":"Velvet Vellum","species":"Velvet-backed storybook hippo","personality":"Imaginative; enjoys friendly stories about teamwork.","kind":"original"},{"name":"Glimmer Gnocchi","species":"Glowing dumpling albatross","personality":"Easygoing; likes sharing playful food ideas.","kind":"original"},{"name":"Wishwhorl","species":"Wish-ribbon spiral floof","personality":"Hopeful; enjoys talking about kind, achievable dreams.","kind":"original"},{"name":"Flutterbyte","species":"Lantern firefly","personality":"Curious; glows brighter every time it helps a friend.","kind":"original"}].map(function (p) {
      var tone = petTone(p);
      return Object.freeze({name:p.name,species:p.species,personality:p.personality,kind:p.kind,tone:tone,ability:abilityFor(p.name)});
    }));
    var RENTAL_RATE_HUNDREDTHS_PER_MS = 1 / 3000; // 1 coin per 5 minutes = 100 hundredths / 300000 ms
    var DAILY_LIMIT_MS = 8 * 60 * 60 * 1000;
    var RENTAL_VERSION = 1, BUILD_VERSION = 1, CONDUCT_VERSION = 1, DEX_VERSION = 1, ACCESSORY_VERSION = 1;
    var MAX_ACTIVE_RENTALS = 2;
    /* Each of the twelve pet abilities has a deterministic Krill Dive effect.
       No pet means no petFx object and the dive formulas stay byte-identical. */
    var PET_DIVE_FX = Object.freeze({
      gem_sniff: Object.freeze({gemPct: 5}),
      stone_sniff: Object.freeze({xpPct: 10}),
      cluster_nose: Object.freeze({depthPct: 10}),
      study_buddy: Object.freeze({kpPerCorrect: 1}),
      bargain: Object.freeze({bucksPerCorrect: 1}),
      reroll_light: Object.freeze({speedPct: 10}),
      nest_egg: Object.freeze({finishBucks: 1}),
      vault: Object.freeze({interestBonus: 1}),
      pocket: Object.freeze({shopBonus: 1}),
      royal: Object.freeze({bossBucks: 1}),
      ace: Object.freeze({critPct: 2}),
      boss: Object.freeze({bossKp: 2})
    });
    var PET_ACCESSORIES = Object.freeze([
      Object.freeze({id: 'bow_tie', price: 10}),
      Object.freeze({id: 'party_hat', price: 12}),
      Object.freeze({id: 'flower', price: 15}),
      Object.freeze({id: 'scarf', price: 18}),
      Object.freeze({id: 'glasses', price: 20}),
      Object.freeze({id: 'wings', price: 35}),
      Object.freeze({id: 'crown', price: 60}),
      Object.freeze({id: 'halo', price: 80})
    ]);
    var DAY_MS = 24 * 60 * 60 * 1000, WEEK_MS = 7 * DAY_MS, MONTH_MS = 30 * DAY_MS;
    var BUILD_TYPES = Object.freeze(['flush','straight','rank-farming','leveling-up','pairs','high-card','economy','other']);
    function petByName(name) {
      for (var i = 0; i < CATALOGUE.length; i++) if (CATALOGUE[i].name === name) return CATALOGUE[i];
      return null;
    }
    function isRecord(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
    function isNonnegInt(v) { return Number.isSafeInteger(v) && v >= 0; }
    function isTime(v) { return Number.isSafeInteger(v) && v >= 0 && v <= MAX_SAFE; }
    function dayKey(now) {
      var d = new Date(now);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function nextMidnight(now) {
      var d = new Date(now);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
    }
    function activeEntry(value, preserveClock) {
      if (!isRecord(value) || !petByName(value.pet) || !isTime(value.startedAt) || !isNonnegInt(value.accruedMs)) return null;
      if (!(value.lastTickAt === null || value.lastTickAt === undefined || isTime(value.lastTickAt))) return null;
      return {pet: value.pet, startedAt: value.startedAt, accruedMs: value.accruedMs,
        lastTickAt: preserveClock === true && isTime(value.lastTickAt) ? value.lastTickAt : null};
    }
    function activeList(value, preserveClock) {
      var out = [], seen = {}, source = [];
      if (!isRecord(value)) return out;
      if (Array.isArray(value.actives)) source = value.actives;
      else if (isRecord(value.active)) source = [value.active]; // v19-71 single-active shape
      for (var i = 0; i < source.length && out.length < MAX_ACTIVE_RENTALS; i++) {
        var entry = activeEntry(source[i], preserveClock);
        if (entry && !seen[entry.pet]) { seen[entry.pet] = true; out.push(entry); }
      }
      return out;
    }
    function rentalShape(rental, actives) {
      var list = Array.isArray(actives) ? actives.slice(0, MAX_ACTIVE_RENTALS) : [];
      rental.active = list.length ? list[0] : null;
      rental.actives = list;
      return rental;
    }
    function normalizeRental(value, now, preserveClock) {
      now = Number.isFinite(now) ? Math.floor(now) : Date.now();
      var today = dayKey(now), out = {version: RENTAL_VERSION, active: null, actives: [], daily: {dayKey: today, usedMs: 0, closed: false}};
      if (isRecord(value)) {
        if (isRecord(value.daily) && value.daily.dayKey === today) {
          out.daily.usedMs = isNonnegInt(value.daily.usedMs) ? Math.min(DAILY_LIMIT_MS, value.daily.usedMs) : 0;
          out.daily.closed = value.daily.closed === true || out.daily.usedMs >= DAILY_LIMIT_MS;
        }
        rentalShape(out, activeList(value, preserveClock));
      }
      return out;
    }
    function validRentalEntry(value) {
      return isRecord(value) && !!petByName(value.pet) && isTime(value.startedAt) && isNonnegInt(value.accruedMs) &&
        (value.lastTickAt === null || isTime(value.lastTickAt));
    }
    function validateRental(value) {
      if (!isRecord(value) || value.version !== RENTAL_VERSION) return false;
      if (!isRecord(value.daily) || typeof value.daily.dayKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.daily.dayKey) ||
          !isNonnegInt(value.daily.usedMs) || value.daily.usedMs > DAILY_LIMIT_MS || typeof value.daily.closed !== 'boolean') return false;
      var list = null;
      if (Object.prototype.hasOwnProperty.call(value, 'actives')) {
        if (!Array.isArray(value.actives) || value.actives.length > MAX_ACTIVE_RENTALS) return false;
        var seen = {};
        for (var i = 0; i < value.actives.length; i++) {
          if (!validRentalEntry(value.actives[i]) || seen[value.actives[i].pet]) return false;
          seen[value.actives[i].pet] = true;
        }
        list = value.actives;
      }
      if (Object.prototype.hasOwnProperty.call(value, 'active')) {
        if (value.active === null) {
          if (list && list.length) return false;
        } else if (!validRentalEntry(value.active)) return false;
      } else if (!list) return false;
      if (list && list.length && Object.prototype.hasOwnProperty.call(value, 'active') && value.active !== null) {
        if (!isRecord(value.active) || value.active.pet !== list[0].pet || value.active.startedAt !== list[0].startedAt) return false;
      }
      return true;
    }
    function abilityFx(rental) {
      if (!isRecord(rental)) return null;
      var daily = rental.daily;
      if (isRecord(daily) && (daily.closed === true || (isNonnegInt(daily.usedMs) && daily.usedMs >= DAILY_LIMIT_MS))) return null;
      var list = activeList(rental, false), out = null;
      for (var i = 0; i < list.length; i++) {
        var a = abilityFor(list[i].pet);
        if (!a) continue;
        if (!out) out = {};
        out[a.effect] = (out[a.effect] || 0) + a.value;
      }
      return out;
    }
    function diveFx(rental) {
      if (!isRecord(rental)) return null;
      var daily = rental.daily;
      if (isRecord(daily) && (daily.closed === true || (isNonnegInt(daily.usedMs) && daily.usedMs >= DAILY_LIMIT_MS))) return null;
      var list = activeList(rental, false), out = null;
      for (var i = 0; i < list.length; i++) {
        var a = abilityFor(list[i].pet);
        if (!a || !PET_DIVE_FX[a.id]) continue;
        if (!out) out = {};
        var fx = PET_DIVE_FX[a.id];
        for (var k in fx) if (Object.prototype.hasOwnProperty.call(fx, k)) out[k] = (out[k] || 0) + fx[k];
      }
      return out;
    }
    function costHundredths(accruedMs) {
      if (!Number.isFinite(accruedMs) || accruedMs <= 0) return 0;
      return Math.max(0, Math.round(accruedMs * RENTAL_RATE_HUNDREDTHS_PER_MS));
    }
    function formatCost(hundredths) {
      var h = Number.isFinite(hundredths) ? Math.round(hundredths) : 0;
      var sign = h < 0 ? '-' : '';
      return sign + (Math.abs(h) / 100).toFixed(2);
    }
    function startRental(value, petName, now) {
      var rental = normalizeRental(value, now);
      if (rental.daily.closed || rental.daily.usedMs >= DAILY_LIMIT_MS) return {ok: false, reason: 'closed', rental: rental};
      if (rental.actives.length >= MAX_ACTIVE_RENTALS) return {ok: false, reason: 'full', rental: rental};
      if (!petByName(petName)) return {ok: false, reason: 'unknown', rental: rental};
      if (rental.actives.some(function (x) { return x.pet === petName; })) return {ok: false, reason: 'already', rental: rental};
      rentalShape(rental, rental.actives.concat([{pet: petName, startedAt: Math.floor(now), accruedMs: 0, lastTickAt: Math.floor(now)}]));
      return {ok: true, rental: rental};
    }
    function rentalCost(rental) {
      var total = 0;
      for (var i = 0; i < rental.actives.length; i++) total += costHundredths(rental.actives[i].accruedMs);
      return total;
    }
    function tickRental(value, now, visible) {
      now = Math.floor(now);
      var rental = normalizeRental(value, now, true);
      if (!rental.actives.length) return {rental: rental, capReached: false, costHundredths: 0, changed: false};
      if (!visible) {
        var cleared = false;
        for (var i = 0; i < rental.actives.length; i++) {
          if (rental.actives[i].lastTickAt !== null) { rental.actives[i].lastTickAt = null; cleared = true; }
        }
        return {rental: rental, capReached: false, costHundredths: rentalCost(rental), changed: cleared};
      }
      var changed = false;
      for (var j = 0; j < rental.actives.length; j++) {
        if (rental.actives[j].lastTickAt === null || now < rental.actives[j].lastTickAt) { rental.actives[j].lastTickAt = now; changed = true; }
      }
      if (!changed) {
        var delta = now - rental.actives[0].lastTickAt;
        if (delta <= 0) return {rental: rental, capReached: false, costHundredths: rentalCost(rental), changed: false};
        var remaining = Math.max(0, DAILY_LIMIT_MS - rental.daily.usedMs);
        /* Two active helpers share the daily pet-time pool, so each active
           pet consumes a fair slice of the remaining pool (2x while both run). */
        var perPet = Math.min(delta, Math.floor(remaining / rental.actives.length));
        if (perPet > 0) {
          for (var k = 0; k < rental.actives.length; k++) {
            rental.actives[k].accruedMs += perPet;
            rental.actives[k].lastTickAt = now;
          }
          rental.daily.usedMs += perPet * rental.actives.length;
        }
        if (rental.daily.usedMs >= DAILY_LIMIT_MS) {
          rental.daily.usedMs = DAILY_LIMIT_MS;
          rental.daily.closed = true;
          var cost = rentalCost(rental);
          rentalShape(rental, []);
          return {rental: rental, capReached: true, costHundredths: cost, changed: true};
        }
        return {rental: rental, capReached: false, costHundredths: rentalCost(rental), changed: perPet > 0};
      }
      return {rental: rental, capReached: false, costHundredths: rentalCost(rental), changed: true};
    }
    function stopRental(value, now, petName) {
      var rental = normalizeRental(value, now), cost = 0, stopped = [];
      var keep = [];
      for (var i = 0; i < rental.actives.length; i++) {
        var item = rental.actives[i];
        if (typeof petName === 'string' && petName && item.pet !== petName) { keep.push(item); continue; }
        cost += costHundredths(item.accruedMs);
        stopped.push(item.pet);
      }
      rentalShape(rental, keep);
      return {rental: rental, costHundredths: cost, stoppedPets: stopped};
    }
    function normalizeDex(value) {
      var out = {version: DEX_VERSION, counts: {}, lastRented: null};
      if (!isRecord(value)) return out;
      if (isRecord(value.counts)) {
        for (var i = 0; i < CATALOGUE.length; i++) {
          var name = CATALOGUE[i].name, n = value.counts[name];
          if (isNonnegInt(n) && n > 0) out.counts[name] = Math.min(1000000000, n);
        }
      }
      if (typeof value.lastRented === 'string' && petByName(value.lastRented)) out.lastRented = value.lastRented;
      return out;
    }
    function validateDex(value) {
      if (!isRecord(value) || value.version !== DEX_VERSION || !isRecord(value.counts)) return false;
      if (!(value.lastRented === null || (typeof value.lastRented === 'string' && !!petByName(value.lastRented)))) return false;
      var keys = Object.keys(value.counts);
      for (var i = 0; i < keys.length; i++) {
        if (!petByName(keys[i]) || !isNonnegInt(value.counts[keys[i]]) || value.counts[keys[i]] > 1000000000) return false;
      }
      return true;
    }
    function recordRental(dex, petName) {
      var next = normalizeDex(dex);
      if (!petByName(petName)) return next;
      next.counts[petName] = Math.min(1000000000, (next.counts[petName] || 0) + 1);
      next.lastRented = petName;
      return next;
    }
    function accessoryFor(id) {
      for (var i = 0; i < PET_ACCESSORIES.length; i++) if (PET_ACCESSORIES[i].id === id) return PET_ACCESSORIES[i];
      return null;
    }
    function normalizeAccessories(value) {
      var out = {version: ACCESSORY_VERSION, owned: [], equipped: {}};
      if (!isRecord(value)) return out;
      var seen = {};
      if (Array.isArray(value.owned)) {
        for (var i = 0; i < value.owned.length; i++) {
          var id = value.owned[i];
          if (typeof id === 'string' && accessoryFor(id) && !seen[id]) { seen[id] = true; out.owned.push(id); }
        }
      }
      if (isRecord(value.equipped)) {
        for (var pet in value.equipped) if (Object.prototype.hasOwnProperty.call(value.equipped, pet)) {
          if (petByName(pet) && seen[value.equipped[pet]]) out.equipped[pet] = value.equipped[pet];
        }
      }
      return out;
    }
    function validateAccessories(value) {
      if (!isRecord(value) || value.version !== ACCESSORY_VERSION || !Array.isArray(value.owned) || !isRecord(value.equipped)) return false;
      var seen = {};
      for (var i = 0; i < value.owned.length; i++) {
        var id = value.owned[i];
        if (typeof id !== 'string' || !accessoryFor(id) || seen[id]) return false;
        seen[id] = true;
      }
      var pets = Object.keys(value.equipped);
      for (var j = 0; j < pets.length; j++) {
        var worn = value.equipped[pets[j]];
        if (!petByName(pets[j]) || typeof worn !== 'string' || !seen[worn]) return false;
      }
      return true;
    }
    function buyAccessory(value, id, bucks) {
      var state = normalizeAccessories(value), item = accessoryFor(id);
      if (!item) return {ok: false, reason: 'unknown', state: state, cost: 0};
      if (state.owned.indexOf(id) >= 0) return {ok: false, reason: 'owned', state: state, cost: 0};
      var balance = Number.isFinite(bucks) && bucks > 0 ? Math.floor(bucks) : 0;
      if (balance < item.price) return {ok: false, reason: 'funds', state: state, cost: item.price};
      state.owned.push(id);
      return {ok: true, state: state, cost: item.price};
    }
    function equipAccessory(value, petName, id) {
      var state = normalizeAccessories(value);
      if (!petByName(petName)) return {ok: false, reason: 'pet', state: state};
      if (id === null || id === undefined || id === '' || id === 'none') { delete state.equipped[petName]; return {ok: true, state: state}; }
      if (!accessoryFor(id)) return {ok: false, reason: 'unknown', state: state};
      if (state.owned.indexOf(id) < 0) return {ok: false, reason: 'unowned', state: state};
      state.equipped[petName] = id;
      return {ok: true, state: state};
    }
    function equippedFor(value, petName) {
      var state = normalizeAccessories(value);
      return state.equipped[petName] || null;
    }
    function accessoryArt(id) {
      if (!accessoryFor(id)) return '';
      var open = '<g class="pet-accessory pet-accessory-' + id + '" data-pet-accessory="' + id + '" aria-hidden="true">';
      if (id === 'party_hat') return open + '<path d="M80 16 L103 48 L57 48 Z" fill="#ff5c8a" stroke="#5b1b3b" stroke-width="3"/><circle cx="80" cy="14" r="5" fill="#ffd166" stroke="#5b1b3b" stroke-width="2"/><path d="M63 44 L97 44" stroke="#ffd166" stroke-width="4"/><circle cx="74" cy="34" r="2.4" fill="#fffdf7"/><circle cx="86" cy="38" r="2.4" fill="#fffdf7"/></g>';
      if (id === 'crown') return open + '<path d="M53 48 L57 24 L71 36 L80 18 L89 36 L103 24 L107 48 Z" fill="#ffd166" stroke="#6b4a00" stroke-width="3"/><rect x="55" y="44" width="50" height="7" rx="3" fill="#ffb703" stroke="#6b4a00" stroke-width="2"/><circle cx="80" cy="32" r="4" fill="#ef476f"/><circle cx="65" cy="38" r="3" fill="#118ab2"/><circle cx="95" cy="38" r="3" fill="#06d6a0"/></g>';
      if (id === 'wings') return open + '<path d="M58 68 C32 48 14 58 18 82 C28 74 40 78 46 90 C34 88 26 96 30 108 C44 98 54 96 66 88 Z" fill="#fffdf7" opacity="0.92" stroke="#5c6b8a" stroke-width="2.5"/><path d="M102 68 C128 48 146 58 142 82 C132 74 120 78 114 90 C126 88 134 96 130 108 C116 98 106 96 94 88 Z" fill="#fffdf7" opacity="0.92" stroke="#5c6b8a" stroke-width="2.5"/><path d="M48 68 C34 62 26 68 24 78 M112 68 C126 62 134 68 136 78" stroke="#9fb3d1" stroke-width="2" fill="none"/></g>';
      if (id === 'bow_tie') return open + '<path d="M80 104 L55 92 L55 116 Z" fill="#e63946" stroke="#5b1b3b" stroke-width="2.5"/><path d="M80 104 L105 92 L105 116 Z" fill="#e63946" stroke="#5b1b3b" stroke-width="2.5"/><circle cx="80" cy="104" r="6" fill="#ff7b86" stroke="#5b1b3b" stroke-width="2.5"/></g>';
      if (id === 'glasses') return open + '<circle cx="66" cy="78" r="13" fill="rgba(210,240,255,0.28)" stroke="#243b53" stroke-width="3.5"/><circle cx="94" cy="78" r="13" fill="rgba(210,240,255,0.28)" stroke="#243b53" stroke-width="3.5"/><path d="M79 78 Q80 74 81 78 M53 76 L44 72 M107 76 L116 72" stroke="#243b53" stroke-width="3.5" fill="none"/></g>';
      if (id === 'flower') return open + '<g transform="translate(48 38)"><circle cx="0" cy="-10" r="8" fill="#ff8fab"/><circle cx="10" cy="-3" r="8" fill="#ffb3c6"/><circle cx="6" cy="9" r="8" fill="#ff8fab"/><circle cx="-6" cy="9" r="8" fill="#ffb3c6"/><circle cx="-10" cy="-3" r="8" fill="#ff8fab"/><circle cx="0" cy="0" r="6" fill="#ffd166" stroke="#8a5a00" stroke-width="2"/></g></g>';
      if (id === 'scarf') return open + '<path d="M48 96 Q80 112 112 96 L110 110 Q80 126 50 110 Z" fill="#2a9d8f" stroke="#14534d" stroke-width="2.5"/><path d="M102 108 L110 134 L98 132 L92 110 Z" fill="#38b2a3" stroke="#14534d" stroke-width="2.5"/><path d="M58 104 L102 104" stroke="#a8e6cf" stroke-width="3" stroke-dasharray="5 4"/></g>';
      if (id === 'halo') return open + '<ellipse cx="80" cy="26" rx="30" ry="9" fill="none" stroke="#ffd166" stroke-width="6"/><ellipse cx="80" cy="26" rx="30" ry="9" fill="none" stroke="#fff3b0" stroke-width="2"/></g>';
      return '';
    }
    function dailyInfo(value, now) {
      var rental = normalizeRental(value, now);
      return {dayKey: rental.daily.dayKey, usedMs: rental.daily.usedMs, remainingMs: Math.max(0, DAILY_LIMIT_MS - rental.daily.usedMs), closed: rental.daily.closed, resetsAt: nextMidnight(now)};
    }
    function chargeRental(progression, cost) {
      if (!isRecord(progression)) throw new TypeError('A progression ledger is required.');
      if (!Number.isSafeInteger(cost) || cost < 0) throw new TypeError('Invalid pet rental cost.');
      var draft = normalize(JSON.parse(JSON.stringify(progression)));
      var carry = (draft.faucet && draft.faucet.coinRemainderHundredths) || 0;
      var total = draft.coinsHalf * 50 + carry;
      var nextTotal = total - cost;
      var nextHalf = Math.floor(nextTotal / 50);
      var nextCarry = nextTotal - nextHalf * 50;
      draft.coinsHalf = nextHalf;
      draft.faucet.coinRemainderHundredths = nextCarry;
      return draft;
    }
    function formatBalance(progression) {
      var p = isRecord(progression) ? progression : {coinsHalf: 0, faucet: {}};
      var balance = (Number.isSafeInteger(p.coinsHalf) ? p.coinsHalf : 0) / 2 + (((p.faucet && p.faucet.coinRemainderHundredths) || 0) / 100);
      var sign = balance < 0 ? '-' : '';
      return sign + '$' + Math.abs(balance).toFixed(2);
    }
    // Build answer classification and step-by-step paths.
    function normalizeAnswer(text) {
      return String(text == null ? '' : text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
    }
    function classifyBuild(text) {
      var s = normalizeAnswer(text);
      if (!s) return 'other';
      if (/\brank[\s-]*farm(?:ing)?\b|\brankfarm(?:ing)?\b|\brank farm(?:ing)? build\b/.test(s)) return 'rank-farming';
      if (/\bflush(?:es)?\b/.test(s)) return 'flush';
      if (/\bstraight(?:s)?\b/.test(s)) return 'straight';
      if (/\blevel(?:l)?ing[\s-]*up\b|\blevel[\s-]*up\b|\bleveling\b|\blevelling\b|\bxp\b|\bexperience\b/.test(s)) return 'leveling-up';
      if (/\bhigh[\s-]*card\b/.test(s)) return 'high-card';
      if (/\beconomy\b|\bmoney\b|\binterest\b|\bcoins?\b|\bbank\b|\bdollars?\b/.test(s)) return 'economy';
      if (/\bpairs?\b|\btwo[\s-]*pairs?\b|\bthree of a kind\b|\bfour of a kind\b|\bfull house\b|\btrips?\b|\bquads?\b/.test(s)) return 'pairs';
      return 'other';
    }
    var RANK_FARMING_PATH = [
      "Choose Painted Deck (+2 Hand Size, -1 Joker Slot.)",
      "Make it a Flush/Straight Run by getting shortcut/smeared joker but normally it would be a flush run.",
      "Get the jokers that make the run continue like not jokers that add cards.",
      "Max out INTEREST ALL THE TIME!!!",
      "Level up Flush/Straight/Full House to at least level 10.",
      "Go on the hunt for Splash.",
      "Once you have splash, change it to a High Card Run. This makes every hand score, so get Deja Vu and The Chariot to make any K (Any suit can be used, but for the chariot only use that suit. Else, use the other ones.) into a Scoring Machine. Afterwards, cryptid and death can be used to copy those. The chariot as well.",
      "Level up High Card to level 10, then try and upgrade High Card and Flush to level 25.",
      "When you see that a flush that isn't possible, immediately start upgrading high card only.",
      "Keep making 5/6 card combinations (make sure that it is a High Card, NOT a pair and keep getting vouchers that are worth it)",
      "Keep going until you eventually lose. Then start again."
    ];
    var BUILD_PATHS = Object.freeze({
      'rank-farming': RANK_FARMING_PATH,
      'flush': [
        "Pick Checkered Deck for a deck that supports Flush.",
        "Hunt for The Tribe to make every Flush score more.",
        "Get Smeared Joker so Hearts and Diamonds count as the same suit.",
        "Use Jupiter to level up Flush.",
        "Use The Sun to turn up to three cards into Hearts.",
        "Keep at least $25 so interest pays every round.",
        "Play your Flush every round and keep leveling it up."
      ],
      'straight': [
        "Pick Checkered Deck or Painted Deck for a flexible start.",
        "Get Shortcut so Straights can have gaps of one rank.",
        "Get Runner to gain Chips every time you play a Straight.",
        "Use Saturn to level up Straight.",
        "Pare down your deck so consecutive ranks show up more often.",
        "Keep at least $25 so interest pays every round.",
        "Play your Straight every round and keep leveling it up."
      ],
      'leveling-up': [
        "Start with XP Deck to earn triple XP.",
        "Beat the blinds to earn XP and level up your player.",
        "Use Jupiter and Saturn to level up your favourite hands.",
        "Keep at least $25 so interest pays every round.",
        "Play the hands you have levelled up most.",
        "Keep going through higher stakes to earn more XP."
      ],
      'pairs': [
        "Pick Checkered Deck or Painted Deck for a flexible start.",
        "Look for Jokers that add Mult or Chips when you play a Pair.",
        "Use Mercury to level up Pair.",
        "Keep your Pair plays consistent and don't chase every hand.",
        "Keep at least $25 so interest pays every round.",
        "Pare down cards that don't help your Pair."
      ],
      'high-card': [
        "Pick Painted Deck for extra Hand Size.",
        "Get Splash so every card scores.",
        "Use Deja Vu and The Chariot to turn a K into a scoring card.",
        "Use Cryptid and Death to copy that card.",
        "Use Pluto to level up High Card.",
        "Play five or six cards as High Card, not a Pair.",
        "Keep at least $25 so interest pays every round."
      ],
      'economy': [
        "Keep at least $25 so interest pays every round.",
        "Don't overspend in the shop; buy only what helps your run.",
        "Use vouchers that lower prices or add value.",
        "Pick up Jokers that earn money each round.",
        "Play safe hands and grow your bank.",
        "Keep going until your bankroll carries the run."
      ],
      'other': [
        "Pick a deck you enjoy and learn its strengths.",
        "Look for Jokers that work together.",
        "Level up one hand you play often with planets.",
        "Keep at least $25 so interest pays every round.",
        "Use vouchers and packs that help your plan.",
        "Keep going and adjust when the shop offers something better."
      ]
    });
    function pathFor(type) { return BUILD_PATHS[type] || BUILD_PATHS.other; }
    function stepAt(type, step) {
      var path = pathFor(type);
      var i = Math.max(0, Math.min(path.length - 1, Number.isInteger(step) ? step : 0));
      return {index: i, total: path.length, text: path[i]};
    }
    function validateBuild(value) {
      if (!isRecord(value) || value.version !== BUILD_VERSION) return false;
      if (typeof value.runId !== 'string' || !value.runId || value.runId.length > 200) return false;
      if (typeof value.answer !== 'string' || value.answer.length < 1 || value.answer.length > 240) return false;
      if (BUILD_TYPES.indexOf(value.type) < 0) return false;
      if (!Number.isSafeInteger(value.step) || value.step < 0 || value.step > 30) return false;
      if (!isTime(value.answeredAt)) return false;
      return true;
    }
    // Moderation: 3 warnings, then 1 day, 1 week, 1 month, forever.
    var PROFANITY = ['fuck','fucks','fucked','fucker','fucking','motherfucker','shit','shits','shitty','bullshit','bitch','bitches','bastard','asshole','dick','dicks','cunt','cunts','damn','crap','piss','whore','slut','nigger','nigga','faggot','retard','twat','wanker','bollocks','arse','prick','pricks','mierda','mierdas','joder','jodido','jodida','puta','puto','putas','putos','cabron','cabrona','cabrones','cono','cojones','gilipollas','hostia','hostias','chingar','chinga','pendejo','pendeja','maricon','maricon','verga','culo','culos','perra','zorra','mamon','mamon','carajo','cagada','cagar','follar','polla','pollas','boludo','boluda','hijueputa','hijoputa','capullo','capulla','merde','merdique','putain','pute','putes','encule','enculer','enculee','connard','connarde','connasse','salope','batard','chier','chie'];
    function normalizeProfanityText(text) {
      var s = String(text == null ? '' : text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return s.replace(/[013457@$]/g, function (ch) { return ({'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','@':'a','$':'s'})[ch]; });
    }
    function checkProfanity(text) {
      var s = normalizeProfanityText(text);
      var tokens = s.split(/[^a-z]+/).filter(Boolean);
      var matches = [];
      for (var i = 0; i < tokens.length; i++) if (PROFANITY.indexOf(tokens[i]) >= 0 && matches.indexOf(tokens[i]) < 0) matches.push(tokens[i]);
      // Also catch spaced/punctuated attempts like "f u c k" or "f.u.c.k".
      var compact = tokens.join('');
      if (!matches.length) {
        for (var j = 0; j < PROFANITY.length; j++) {
          var w = PROFANITY[j];
          if (w.length >= 4 && compact.indexOf(w) >= 0) {
            // Do not flag ordinary words such as "classic" or "assassin" unless a standalone token matches.
            var pieces = s.split(/[^a-z]+/).filter(Boolean);
            var joined = pieces.join('');
            if (joined === w || (joined.length <= w.length + 4 && joined.indexOf(w) >= 0)) { matches.push(w); break; }
          }
        }
      }
      return {clean: matches.length === 0, matches: matches};
    }
    function normalizeConduct(value) {
      var out = {version: CONDUCT_VERSION, warnings: 0, banStage: 0, bannedUntil: 0, forever: false, lastOffenseAt: 0};
      if (isRecord(value)) {
        if (isNonnegInt(value.warnings)) out.warnings = Math.min(3, value.warnings);
        if (isNonnegInt(value.banStage)) out.banStage = Math.min(4, value.banStage);
        if (isTime(value.bannedUntil)) out.bannedUntil = value.bannedUntil;
        out.forever = value.forever === true;
        if (isTime(value.lastOffenseAt)) out.lastOffenseAt = value.lastOffenseAt;
      }
      if (out.forever) out.bannedUntil = 0;
      return out;
    }
    function validateConduct(value) {
      if (!isRecord(value) || value.version !== CONDUCT_VERSION) return false;
      if (!isNonnegInt(value.warnings) || value.warnings > 3) return false;
      if (!isNonnegInt(value.banStage) || value.banStage > 4) return false;
      if (!isTime(value.bannedUntil) || typeof value.forever !== 'boolean' || !isTime(value.lastOffenseAt)) return false;
      if (value.forever && value.bannedUntil !== 0) return false;
      return true;
    }
    function banActive(value, now) {
      var c = normalizeConduct(value);
      return c.forever === true || (c.bannedUntil > 0 && c.bannedUntil > Math.floor(now));
    }
    function banRemaining(value, now) {
      var c = normalizeConduct(value);
      if (c.forever) return Infinity;
      return c.bannedUntil > 0 ? Math.max(0, c.bannedUntil - Math.floor(now)) : 0;
    }
    function recordOffense(value, now) {
      now = Math.floor(now);
      var c = normalizeConduct(value);
      if (banActive(c, now)) return {conduct: c, warning: 0, banned: true, banStage: c.banStage, alreadyBanned: true};
      c.lastOffenseAt = now;
      if (c.warnings < 3) {
        c.warnings += 1;
        return {conduct: c, warning: c.warnings, banned: false, banStage: c.banStage};
      }
      var stage = Math.min(4, c.banStage + 1);
      c.banStage = stage;
      if (stage >= 4) { c.forever = true; c.bannedUntil = 0; }
      else { c.forever = false; c.bannedUntil = now + [0, DAY_MS, WEEK_MS, MONTH_MS][stage]; }
      return {conduct: c, warning: 3, banned: true, banStage: stage};
    }
    // Original SVG art generator: every pet draws its own animal, deterministically.
    function xmlEscape(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    function hsl(h, s, l) { return 'hsl(' + (((h % 360) + 360) % 360) + ' ' + s + '% ' + l + '%)'; }
    function pn(v) { return String(Math.round(v * 10) / 10); }

    // Named companions resolve by name; original pets resolve by their species' animal word.
    var PET_NAMED = { navi: 'fairy', mothim: 'moth', bee: 'bee', mantis: 'mantis', dialga: 'dragon', krillion: 'krill', rayquaza: 'serpent', jade: 'dolphin', dratini: 'serpent', venipede: 'centipede', corphish: 'crayfish', eelektrik: 'eel', tatsugiri: 'fish', ledyba: 'ladybug' };
    var PET_ALIAS = { fox: 'fox', otter: 'otter', pufflet: 'pufflet', alpaca: 'alpaca', tortoise: 'tortoise', pony: 'pony', dormouse: 'dormouse', puffquail: 'quail', capybara: 'capybara', fawn: 'deer', hedgehog: 'hedgehog', rook: 'rook', tapir: 'tapir', puff: 'puff', skimmer: 'skimmer', chinchilla: 'chinchilla', snail: 'snail', lemur: 'lemur', finch: 'finch', huglet: 'huglet', skater: 'skater', ray: 'ray', seal: 'seal', pup: 'pup', badger: 'badger', wombat: 'wombat', mammoth: 'mammoth', rabbit: 'rabbit', moose: 'moose', ram: 'ram', penguin: 'penguin', paca: 'paca', ibis: 'ibis', bean: 'bean', chick: 'chick', sloth: 'sloth', yak: 'yak', jelly: 'jellyfish', panda: 'panda', hare: 'hare', ferret: 'ferret', duckling: 'duck', gecko: 'gecko', stoat: 'stoat', terrier: 'terrier', swallow: 'swallow', doodle: 'doodle', bouncer: 'bouncer', cricket: 'cricket', piglet: 'pig', dodo: 'dodo', pangolin: 'pangolin', quokka: 'quokka', bison: 'bison', armadillo: 'armadillo', squirrel: 'squirrel', goose: 'goose', ostrich: 'ostrich', pigeon: 'pigeon', turtle: 'turtle', platypus: 'platypus', chameleon: 'chameleon', swan: 'swan', puffin: 'puffin', kangaroo: 'kangaroo', roller: 'roller', grifflet: 'griffin', fennec: 'fennec', walrus: 'walrus', cormorant: 'cormorant', boar: 'boar', mouse: 'mouse', newt: 'newt', salamander: 'salamander', raccoon: 'raccoon', hippo: 'hippo', albatross: 'albatross', floof: 'floof', llama: 'llama', firefly: 'firefly' };
    function animalFor(pet) {
      var p = pet || {};
      var nameTokens = String(p.name || '').toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(' ');
      var i;
      if (p.kind === 'named') { for (i = 0; i < nameTokens.length; i += 1) if (PET_NAMED[nameTokens[i]]) return PET_NAMED[nameTokens[i]]; }
      var spTokens = String(p.species || '').toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(' ');
      for (i = spTokens.length - 1; i >= 0; i -= 1) if (PET_ALIAS[spTokens[i]]) return PET_ALIAS[spTokens[i]];
      for (i = 0; i < nameTokens.length; i += 1) if (PET_ALIAS[nameTokens[i]]) return PET_ALIAS[nameTokens[i]];
      for (i = 0; i < nameTokens.length; i += 1) if (PET_NAMED[nameTokens[i]]) return PET_NAMED[nameTokens[i]];
      return 'critter';
    }

    function petEye(P, x, y, rx, ry, look) {
      var dx = ((look >>> 13) % 3) - 1;
      var px = x + dx * rx * 0.18, py = y + ry * 0.08;
      return '<ellipse cx="' + pn(x) + '" cy="' + pn(y) + '" rx="' + pn(rx) + '" ry="' + pn(ry) + '" fill="' + P.white + '"/>' +
        '<circle cx="' + pn(px) + '" cy="' + pn(py) + '" r="' + pn(Math.max(2.2, rx * 0.52)) + '" fill="' + P.ink + '"/>' +
        '<circle cx="' + pn(px - rx * 0.16) + '" cy="' + pn(py - ry * 0.2) + '" r="' + pn(Math.max(1.2, rx * 0.18)) + '" fill="' + P.white + '"/>';
    }
    function petFace(P, h, o) {
      o = o || {};
      var ax = P.ax, ay = P.ay, ar = P.ar;
      var ex = o.ex === undefined ? 0.42 : o.ex, ey = o.ey === undefined ? 0.06 : o.ey;
      var erx = o.erx === undefined ? 0.3 : o.erx, ery = o.ery === undefined ? 0.34 : o.ery;
      var y = ay + ey * ar, rx = Math.max(4, erx * ar), ry = Math.max(5, ery * ar);
      var out = petEye(P, ax - ex * ar, y, rx, ry, h) + petEye(P, ax + ex * ar, y, rx, ry, h);
      if (o.cheeks !== false) {
        out += '<ellipse cx="' + pn(ax - 0.82 * ar) + '" cy="' + pn(y + 0.44 * ar) + '" rx="' + pn(Math.max(2.5, 0.14 * ar)) + '" ry="' + pn(Math.max(2, 0.09 * ar)) + '" fill="' + P.accent + '" opacity="0.55"/>';
        out += '<ellipse cx="' + pn(ax + 0.82 * ar) + '" cy="' + pn(y + 0.44 * ar) + '" rx="' + pn(Math.max(2.5, 0.14 * ar)) + '" ry="' + pn(Math.max(2, 0.09 * ar)) + '" fill="' + P.accent + '" opacity="0.55"/>';
      }
      if (o.mouth !== false) out += '<path d="M' + pn(ax - 0.16 * ar) + ' ' + pn(y + 0.52 * ar) + ' Q' + pn(ax) + ' ' + pn(y + 0.7 * ar) + ' ' + pn(ax + 0.16 * ar) + ' ' + pn(y + 0.52 * ar) + '" stroke="' + P.ink + '" stroke-width="' + pn(Math.max(2, 0.07 * ar)) + '" fill="none" stroke-linecap="round"/>';
      return out;
    }

    // Signature parts, keyed by feature name: [part, draw(P)].
    var PET_FEATURES = {
      'ear:pointy': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.66 * ar) + ' ' + pn(ay - 0.45 * ar) + ' L' + pn(ax - 0.78 * ar) + ' ' + pn(ay - 1.42 * ar) + ' L' + pn(ax - 0.22 * ar) + ' ' + pn(ay - 0.82 * ar) + ' Z" fill="' + P.base + '"/>' +
          '<path d="M' + pn(ax + 0.66 * ar) + ' ' + pn(ay - 0.45 * ar) + ' L' + pn(ax + 0.78 * ar) + ' ' + pn(ay - 1.42 * ar) + ' L' + pn(ax + 0.22 * ar) + ' ' + pn(ay - 0.82 * ar) + ' Z" fill="' + P.base + '"/>'; }],
      'ear:round': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<circle cx="' + pn(ax - 0.72 * ar) + '" cy="' + pn(ay - 0.72 * ar) + '" r="' + pn(0.3 * ar) + '" fill="' + P.base + '"/><circle cx="' + pn(ax - 0.72 * ar) + '" cy="' + pn(ay - 0.72 * ar) + '" r="' + pn(0.15 * ar) + '" fill="' + P.accent + '" opacity="0.5"/>' +
          '<circle cx="' + pn(ax + 0.72 * ar) + '" cy="' + pn(ay - 0.72 * ar) + '" r="' + pn(0.3 * ar) + '" fill="' + P.base + '"/><circle cx="' + pn(ax + 0.72 * ar) + '" cy="' + pn(ay - 0.72 * ar) + '" r="' + pn(0.15 * ar) + '" fill="' + P.accent + '" opacity="0.5"/>'; }],
      'ear:long': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax - 0.42 * ar) + '" cy="' + pn(ay - 1.15 * ar) + '" rx="' + pn(0.2 * ar) + '" ry="' + pn(0.62 * ar) + '" transform="rotate(-12 ' + pn(ax - 0.42 * ar) + ' ' + pn(ay - 1.15 * ar) + ')" fill="' + P.base + '"/>' +
          '<ellipse cx="' + pn(ax - 0.42 * ar) + '" cy="' + pn(ay - 1.12 * ar) + '" rx="' + pn(0.1 * ar) + '" ry="' + pn(0.42 * ar) + '" transform="rotate(-12 ' + pn(ax - 0.42 * ar) + ' ' + pn(ay - 1.12 * ar) + ')" fill="' + P.accent + '" opacity="0.55"/>' +
          '<ellipse cx="' + pn(ax + 0.42 * ar) + '" cy="' + pn(ay - 1.15 * ar) + '" rx="' + pn(0.2 * ar) + '" ry="' + pn(0.62 * ar) + '" transform="rotate(12 ' + pn(ax + 0.42 * ar) + ' ' + pn(ay - 1.15 * ar) + ')" fill="' + P.base + '"/>' +
          '<ellipse cx="' + pn(ax + 0.42 * ar) + '" cy="' + pn(ay - 1.12 * ar) + '" rx="' + pn(0.1 * ar) + '" ry="' + pn(0.42 * ar) + '" transform="rotate(12 ' + pn(ax + 0.42 * ar) + ' ' + pn(ay - 1.12 * ar) + ')" fill="' + P.accent + '" opacity="0.55"/>'; }],
      'ear:big': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<circle cx="' + pn(ax - 0.8 * ar) + '" cy="' + pn(ay - 0.7 * ar) + '" r="' + pn(0.42 * ar) + '" fill="' + P.base + '"/><circle cx="' + pn(ax - 0.8 * ar) + '" cy="' + pn(ay - 0.7 * ar) + '" r="' + pn(0.24 * ar) + '" fill="' + P.accent + '" opacity="0.5"/>' +
          '<circle cx="' + pn(ax + 0.8 * ar) + '" cy="' + pn(ay - 0.7 * ar) + '" r="' + pn(0.42 * ar) + '" fill="' + P.base + '"/><circle cx="' + pn(ax + 0.8 * ar) + '" cy="' + pn(ay - 0.7 * ar) + '" r="' + pn(0.24 * ar) + '" fill="' + P.accent + '" opacity="0.5"/>'; }],
      'ear:huge': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax - 0.85 * ar) + '" cy="' + pn(ay - 0.85 * ar) + '" rx="' + pn(0.34 * ar) + '" ry="' + pn(0.8 * ar) + '" transform="rotate(-24 ' + pn(ax - 0.85 * ar) + ' ' + pn(ay - 0.85 * ar) + ')" fill="' + P.base + '"/>' +
          '<ellipse cx="' + pn(ax - 0.85 * ar) + '" cy="' + pn(ay - 0.8 * ar) + '" rx="' + pn(0.18 * ar) + '" ry="' + pn(0.5 * ar) + '" transform="rotate(-24 ' + pn(ax - 0.85 * ar) + ' ' + pn(ay - 0.8 * ar) + ')" fill="' + P.accent + '" opacity="0.5"/>' +
          '<ellipse cx="' + pn(ax + 0.85 * ar) + '" cy="' + pn(ay - 0.85 * ar) + '" rx="' + pn(0.34 * ar) + '" ry="' + pn(0.8 * ar) + '" transform="rotate(24 ' + pn(ax + 0.85 * ar) + ' ' + pn(ay - 0.85 * ar) + ')" fill="' + P.base + '"/>' +
          '<ellipse cx="' + pn(ax + 0.85 * ar) + '" cy="' + pn(ay - 0.8 * ar) + '" rx="' + pn(0.18 * ar) + '" ry="' + pn(0.5 * ar) + '" transform="rotate(24 ' + pn(ax + 0.85 * ar) + ' ' + pn(ay - 0.8 * ar) + ')" fill="' + P.accent + '" opacity="0.5"/>'; }],
      'ear:tiny': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<circle cx="' + pn(ax - 0.78 * ar) + '" cy="' + pn(ay - 0.66 * ar) + '" r="' + pn(0.15 * ar) + '" fill="' + P.base + '"/><circle cx="' + pn(ax + 0.78 * ar) + '" cy="' + pn(ay - 0.66 * ar) + '" r="' + pn(0.15 * ar) + '" fill="' + P.base + '"/>'; }],
      'ear:small': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<circle cx="' + pn(ax - 0.7 * ar) + '" cy="' + pn(ay - 0.66 * ar) + '" r="' + pn(0.2 * ar) + '" fill="' + P.base + '"/><circle cx="' + pn(ax + 0.7 * ar) + '" cy="' + pn(ay - 0.66 * ar) + '" r="' + pn(0.2 * ar) + '" fill="' + P.base + '"/>'; }],
      'ear:floppy': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax - 0.86 * ar) + '" cy="' + pn(ay - 0.25 * ar) + '" rx="' + pn(0.22 * ar) + '" ry="' + pn(0.42 * ar) + '" transform="rotate(18 ' + pn(ax - 0.86 * ar) + ' ' + pn(ay - 0.25 * ar) + ')" fill="' + P.base + '"/>' +
          '<ellipse cx="' + pn(ax + 0.86 * ar) + '" cy="' + pn(ay - 0.25 * ar) + '" rx="' + pn(0.22 * ar) + '" ry="' + pn(0.42 * ar) + '" transform="rotate(-18 ' + pn(ax + 0.86 * ar) + ' ' + pn(ay - 0.25 * ar) + ')" fill="' + P.base + '"/>'; }],
      'ear:leaf': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.6 * ar) + ' ' + pn(ay - 0.5 * ar) + ' C' + pn(ax - 1.15 * ar) + ' ' + pn(ay - 0.9 * ar) + ' ' + pn(ax - 1.05 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax - 0.55 * ar) + ' ' + pn(ay - 1.25 * ar) + ' Z" fill="' + P.base + '"/>' +
          '<path d="M' + pn(ax + 0.6 * ar) + ' ' + pn(ay - 0.5 * ar) + ' C' + pn(ax + 1.15 * ar) + ' ' + pn(ay - 0.9 * ar) + ' ' + pn(ax + 1.05 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax + 0.55 * ar) + ' ' + pn(ay - 1.25 * ar) + ' Z" fill="' + P.base + '"/>'; }],
      'ear:perky': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.66 * ar) + ' ' + pn(ay - 0.55 * ar) + ' L' + pn(ax - 0.7 * ar) + ' ' + pn(ay - 1.4 * ar) + ' L' + pn(ax - 0.3 * ar) + ' ' + pn(ay - 0.85 * ar) + ' Z" fill="' + P.base + '"/>' +
          '<path d="M' + pn(ax + 0.66 * ar) + ' ' + pn(ay - 0.55 * ar) + ' L' + pn(ax + 0.7 * ar) + ' ' + pn(ay - 1.4 * ar) + ' L' + pn(ax + 0.3 * ar) + ' ' + pn(ay - 0.85 * ar) + ' Z" fill="' + P.base + '"/>'; }],
      'ear:tuft': ['ear', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.66 * ar) + ' ' + pn(ay - 0.45 * ar) + ' L' + pn(ax - 0.78 * ar) + ' ' + pn(ay - 1.42 * ar) + ' L' + pn(ax - 0.22 * ar) + ' ' + pn(ay - 0.82 * ar) + ' Z" fill="' + P.base + '"/>' +
          '<path d="M' + pn(ax + 0.66 * ar) + ' ' + pn(ay - 0.45 * ar) + ' L' + pn(ax + 0.78 * ar) + ' ' + pn(ay - 1.42 * ar) + ' L' + pn(ax + 0.22 * ar) + ' ' + pn(ay - 0.82 * ar) + ' Z" fill="' + P.base + '"/>' +
          '<path d="M' + pn(ax - 0.78 * ar) + ' ' + pn(ay - 1.42 * ar) + ' l' + pn(-0.12 * ar) + ' ' + pn(-0.3 * ar) + ' M' + pn(ax + 0.78 * ar) + ' ' + pn(ay - 1.42 * ar) + ' l' + pn(0.12 * ar) + ' ' + pn(-0.3 * ar) + '" stroke="' + P.dark + '" stroke-width="2.5" stroke-linecap="round" fill="none"/>'; }],
      'antlers': ['antler', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.3 * ar) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax - 0.5 * ar) + ' ' + pn(ay - 1.3 * ar) + ' ' + pn(ax - 0.7 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax - 0.85 * ar) + ' ' + pn(ay - 1.8 * ar) + ' M' + pn(ax - 0.52 * ar) + ' ' + pn(ay - 1.32 * ar) + ' l' + pn(-0.28 * ar) + ' ' + pn(-0.05 * ar) + ' M' + pn(ax - 0.68 * ar) + ' ' + pn(ay - 1.52 * ar) + ' l' + pn(0.05 * ar) + ' ' + pn(-0.3 * ar) + '" stroke="' + P.dark + '" stroke-width="5" stroke-linecap="round" fill="none"/>' +
          '<path d="M' + pn(ax + 0.3 * ar) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax + 0.5 * ar) + ' ' + pn(ay - 1.3 * ar) + ' ' + pn(ax + 0.7 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax + 0.85 * ar) + ' ' + pn(ay - 1.8 * ar) + ' M' + pn(ax + 0.52 * ar) + ' ' + pn(ay - 1.32 * ar) + ' l' + pn(0.28 * ar) + ' ' + pn(-0.05 * ar) + ' M' + pn(ax + 0.68 * ar) + ' ' + pn(ay - 1.52 * ar) + ' l' + pn(-0.05 * ar) + ' ' + pn(-0.3 * ar) + '" stroke="' + P.dark + '" stroke-width="5" stroke-linecap="round" fill="none"/>'; }],
      'antlers:moose': ['antler', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.35 * ar) + ' ' + pn(ay - 0.8 * ar) + ' C' + pn(ax - 1.0 * ar) + ' ' + pn(ay - 1.1 * ar) + ' ' + pn(ax - 1.35 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax - 1.25 * ar) + ' ' + pn(ay - 1.85 * ar) + ' C' + pn(ax - 1.1 * ar) + ' ' + pn(ay - 1.6 * ar) + ' ' + pn(ax - 1.0 * ar) + ' ' + pn(ay - 1.55 * ar) + ' ' + pn(ax - 0.9 * ar) + ' ' + pn(ay - 1.65 * ar) + ' C' + pn(ax - 0.9 * ar) + ' ' + pn(ay - 1.35 * ar) + ' ' + pn(ax - 0.7 * ar) + ' ' + pn(ay - 1.2 * ar) + ' ' + pn(ax - 0.5 * ar) + ' ' + pn(ay - 1.15 * ar) + ' Z" fill="' + P.dark + '"/>' +
          '<path d="M' + pn(ax + 0.35 * ar) + ' ' + pn(ay - 0.8 * ar) + ' C' + pn(ax + 1.0 * ar) + ' ' + pn(ay - 1.1 * ar) + ' ' + pn(ax + 1.35 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax + 1.25 * ar) + ' ' + pn(ay - 1.85 * ar) + ' C' + pn(ax + 1.1 * ar) + ' ' + pn(ay - 1.6 * ar) + ' ' + pn(ax + 1.0 * ar) + ' ' + pn(ay - 1.55 * ar) + ' ' + pn(ax + 0.9 * ar) + ' ' + pn(ay - 1.65 * ar) + ' C' + pn(ax + 0.9 * ar) + ' ' + pn(ay - 1.35 * ar) + ' ' + pn(ax + 0.7 * ar) + ' ' + pn(ay - 1.2 * ar) + ' ' + pn(ax + 0.5 * ar) + ' ' + pn(ay - 1.15 * ar) + ' Z" fill="' + P.dark + '"/>'; }],
      'horn:ram': ['horn', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.7 * ar) + ' ' + pn(ay - 0.65 * ar) + ' C' + pn(ax - 1.35 * ar) + ' ' + pn(ay - 0.9 * ar) + ' ' + pn(ax - 1.3 * ar) + ' ' + pn(ay + 0.1 * ar) + ' ' + pn(ax - 0.82 * ar) + ' ' + pn(ay - 0.02 * ar) + '" stroke="' + P.dark + '" stroke-width="7" fill="none" stroke-linecap="round"/>' +
          '<path d="M' + pn(ax + 0.7 * ar) + ' ' + pn(ay - 0.65 * ar) + ' C' + pn(ax + 1.35 * ar) + ' ' + pn(ay - 0.9 * ar) + ' ' + pn(ax + 1.3 * ar) + ' ' + pn(ay + 0.1 * ar) + ' ' + pn(ax + 0.82 * ar) + ' ' + pn(ay - 0.02 * ar) + '" stroke="' + P.dark + '" stroke-width="7" fill="none" stroke-linecap="round"/>'; }],
      'horn:yak': ['horn', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.5 * ar) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax - 0.8 * ar) + ' ' + pn(ay - 1.4 * ar) + ' ' + pn(ax - 1.05 * ar) + ' ' + pn(ay - 1.55 * ar) + ' ' + pn(ax - 0.95 * ar) + ' ' + pn(ay - 1.85 * ar) + ' M' + pn(ax + 0.5 * ar) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax + 0.8 * ar) + ' ' + pn(ay - 1.4 * ar) + ' ' + pn(ax + 1.05 * ar) + ' ' + pn(ay - 1.55 * ar) + ' ' + pn(ax + 0.95 * ar) + ' ' + pn(ay - 1.85 * ar) + '" stroke="' + P.light + '" stroke-width="6" fill="none" stroke-linecap="round"/>'; }],
      'horn:bison': ['horn', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.5 * ar) + ' ' + pn(ay - 0.8 * ar) + ' C' + pn(ax - 0.95 * ar) + ' ' + pn(ay - 1.0 * ar) + ' ' + pn(ax - 1.05 * ar) + ' ' + pn(ay - 0.55 * ar) + ' ' + pn(ax - 0.78 * ar) + ' ' + pn(ay - 0.4 * ar) + ' M' + pn(ax + 0.5 * ar) + ' ' + pn(ay - 0.8 * ar) + ' C' + pn(ax + 0.95 * ar) + ' ' + pn(ay - 1.0 * ar) + ' ' + pn(ax + 1.05 * ar) + ' ' + pn(ay - 0.55 * ar) + ' ' + pn(ax + 0.78 * ar) + ' ' + pn(ay - 0.4 * ar) + '" stroke="' + P.dark + '" stroke-width="6" fill="none" stroke-linecap="round"/>'; }],
      'tail:bushy': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.75 * brx) + ' ' + pn(by + 0.35 * bry) + ' C' + pn(bx + 1.75 * brx) + ' ' + pn(by - 0.3 * bry) + ' ' + pn(bx + 1.95 * brx) + ' ' + pn(by + 0.85 * bry) + ' ' + pn(bx + 1.0 * brx) + ' ' + pn(by + 0.85 * bry) + ' Z" fill="' + P.accent + '"/>' +
          '<path d="M' + pn(bx + 1.05 * brx) + ' ' + pn(by + 0.45 * bry) + ' C' + pn(bx + 1.5 * brx) + ' ' + pn(by + 0.1 * bry) + ' ' + pn(bx + 1.65 * brx) + ' ' + pn(by + 0.55 * bry) + ' ' + pn(bx + 1.25 * brx) + ' ' + pn(by + 0.65 * bry) + '" stroke="' + P.light + '" stroke-width="4" fill="none" opacity="0.6" stroke-linecap="round"/>'; }],
      'tail:bigcurl': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.7 * brx) + ' ' + pn(by + 0.4 * bry) + ' C' + pn(bx + 1.8 * brx) + ' ' + pn(by - 0.3 * bry) + ' ' + pn(bx + 1.5 * brx) + ' ' + pn(by - 2.0 * bry) + ' ' + pn(bx + 0.35 * brx) + ' ' + pn(by - 1.5 * bry) + ' C' + pn(bx + 0.9 * brx) + ' ' + pn(by - 1.3 * bry) + ' ' + pn(bx + 1.0 * brx) + ' ' + pn(by - 0.8 * bry) + ' ' + pn(bx + 0.9 * brx) + ' ' + pn(by - 0.3 * bry) + '" stroke="' + P.accent + '" stroke-width="' + pn(0.42 * brx) + '" fill="none" stroke-linecap="round"/>' +
          '<path d="M' + pn(bx + 0.8 * brx) + ' ' + pn(by + 0.1 * bry) + ' C' + pn(bx + 1.5 * brx) + ' ' + pn(by - 0.5 * bry) + ' ' + pn(bx + 1.3 * brx) + ' ' + pn(by - 1.4 * bry) + ' ' + pn(bx + 0.55 * brx) + ' ' + pn(by - 1.35 * bry) + '" stroke="' + P.light + '" stroke-width="' + pn(0.16 * brx) + '" fill="none" opacity="0.55" stroke-linecap="round"/>'; }],
      'tail:thick': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.7 * brx) + ' ' + pn(by + 0.5 * bry) + ' C' + pn(bx + 1.7 * brx) + ' ' + pn(by + 0.9 * bry) + ' ' + pn(bx + 1.65 * brx) + ' ' + pn(by + 0.15 * bry) + ' ' + pn(bx + 0.8 * brx) + ' ' + pn(by + 0.2 * bry) + ' Z" fill="' + P.dark + '"/>'; }],
      'tail:thin': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.95 * brx) + ' ' + pn(by + 0.5 * bry) + ' C' + pn(bx + 1.55 * brx) + ' ' + pn(by + 0.3 * bry) + ' ' + pn(bx + 1.55 * brx) + ' ' + pn(by + 1.05 * bry) + ' ' + pn(bx + 1.2 * brx) + ' ' + pn(by + 1.15 * bry) + '" stroke="' + P.dark + '" stroke-width="4" fill="none" stroke-linecap="round"/>'; }],
      'tail:ringed': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        var d = 'M' + pn(bx + 0.9 * brx) + ' ' + pn(by + 0.55 * bry) + ' C' + pn(bx + 1.6 * brx) + ' ' + pn(by + 0.35 * bry) + ' ' + pn(bx + 1.7 * brx) + ' ' + pn(by + 0.95 * bry) + ' ' + pn(bx + 1.15 * brx) + ' ' + pn(by + 1.1 * bry);
        return '<path d="' + d + '" stroke="' + P.accent + '" stroke-width="13" fill="none" stroke-linecap="round"/>' +
          '<path d="M' + pn(bx + 1.2 * brx) + ' ' + pn(by + 0.36 * bry) + ' l' + pn(0.08 * brx) + ' ' + pn(0.34 * bry) + ' M' + pn(bx + 1.42 * brx) + ' ' + pn(by + 0.48 * bry) + ' l' + pn(0.06 * brx) + ' ' + pn(0.36 * bry) + ' M' + pn(bx + 1.56 * brx) + ' ' + pn(by + 0.72 * bry) + ' l' + pn(-0.04 * brx) + ' ' + pn(0.32 * bry) + '" stroke="' + P.ink + '" stroke-width="5" fill="none" opacity="0.75"/>'; }],
      'tail:long': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.8 * brx) + ' ' + pn(by + 0.6 * bry) + ' C' + pn(bx + 1.8 * brx) + ' ' + pn(by + 0.75 * bry) + ' ' + pn(bx + 2.0 * brx) + ' ' + pn(by + 1.15 * bry) + ' ' + pn(bx + 1.6 * brx) + ' ' + pn(by + 1.35 * bry) + '" stroke="' + P.base + '" stroke-width="10" fill="none" stroke-linecap="round"/>' +
          '<circle cx="' + pn(bx + 1.6 * brx) + '" cy="' + pn(by + 1.35 * bry) + '" r="6" fill="' + P.accent + '"/>'; }],
      'tail:plume': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.75 * brx) + ' ' + pn(by + 0.45 * bry) + ' C' + pn(bx + 1.5 * brx) + ' ' + pn(by - 0.4 * bry) + ' ' + pn(bx + 1.9 * brx) + ' ' + pn(by + 0.4 * bry) + ' ' + pn(bx + 1.05 * brx) + ' ' + pn(by + 0.85 * bry) + ' Z" fill="' + P.accent + '"/>' +
          '<path d="M' + pn(bx + 1.05 * brx) + ' ' + pn(by + 0.5 * bry) + ' l' + pn(0.4 * brx) + ' ' + pn(-0.35 * bry) + ' M' + pn(bx + 1.15 * brx) + ' ' + pn(by + 0.62 * bry) + ' l' + pn(0.45 * brx) + ' ' + pn(0.05 * bry) + '" stroke="' + P.dark + '" stroke-width="2.5" fill="none" opacity="0.6"/>'; }],
      'tail:fan': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.7 * brx) + ' ' + pn(by + 0.35 * bry) + ' L' + pn(bx + 1.55 * brx) + ' ' + pn(by - 0.15 * bry) + ' L' + pn(bx + 1.6 * brx) + ' ' + pn(by + 0.4 * bry) + ' L' + pn(bx + 1.45 * brx) + ' ' + pn(by + 0.85 * bry) + ' Z" fill="' + P.accent + '"/>'; }],
      'tail:short': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.85 * brx) + ' ' + pn(by + 0.35 * bry) + ' L' + pn(bx + 1.3 * brx) + ' ' + pn(by + 0.15 * bry) + ' L' + pn(bx + 1.15 * brx) + ' ' + pn(by + 0.65 * bry) + ' Z" fill="' + P.dark + '"/>'; }],
      'tail:tiny': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<circle cx="' + pn(bx + 0.98 * brx) + '" cy="' + pn(by + 0.45 * bry) + '" r="' + pn(0.18 * brx) + '" fill="' + P.dark + '"/>'; }],
      'tail:pom': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<circle cx="' + pn(bx + 0.95 * brx) + '" cy="' + pn(by + 0.55 * bry) + '" r="' + pn(0.28 * brx) + '" fill="' + P.white + '" opacity="0.92"/><circle cx="' + pn(bx + 0.95 * brx) + '" cy="' + pn(by + 0.55 * bry) + '" r="' + pn(0.16 * brx) + '" fill="' + P.light + '"/>'; }],
      'tail:curly': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.9 * brx) + ' ' + pn(by + 0.5 * bry) + ' C' + pn(bx + 1.5 * brx) + ' ' + pn(by + 0.2 * bry) + ' ' + pn(bx + 1.6 * brx) + ' ' + pn(by + 0.8 * bry) + ' ' + pn(bx + 1.2 * brx) + ' ' + pn(by + 0.7 * bry) + ' C' + pn(bx + 1.0 * brx) + ' ' + pn(by + 0.62 * bry) + ' ' + pn(bx + 1.1 * brx) + ' ' + pn(by + 0.45 * bry) + ' ' + pn(bx + 1.25 * brx) + ' ' + pn(by + 0.5 * bry) + '" stroke="' + P.dark + '" stroke-width="4" fill="none" stroke-linecap="round"/>'; }],
      'tail:wag': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.85 * brx) + ' ' + pn(by + 0.45 * bry) + ' C' + pn(bx + 1.3 * brx) + ' ' + pn(by + 0.2 * bry) + ' ' + pn(bx + 1.45 * brx) + ' ' + pn(by - 0.1 * bry) + ' ' + pn(bx + 1.35 * brx) + ' ' + pn(by - 0.3 * bry) + '" stroke="' + P.base + '" stroke-width="8" fill="none" stroke-linecap="round"/>'; }],
      'tail:beaver': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry, cx = bx + 1.2 * brx, cy = by + 0.6 * bry;
        return '<ellipse cx="' + pn(cx) + '" cy="' + pn(cy) + '" rx="' + pn(0.35 * brx) + '" ry="' + pn(0.22 * bry) + '" transform="rotate(18 ' + pn(cx) + ' ' + pn(cy) + ')" fill="' + P.dark + '"/>' +
          '<path d="M' + pn(cx - 8) + ' ' + pn(cy - 3) + ' l' + pn(16) + ' ' + pn(5) + ' M' + pn(cx - 6) + ' ' + pn(cy + 4) + ' l' + pn(13) + ' ' + pn(4) + '" stroke="' + P.ink + '" stroke-width="1.5" opacity="0.5"/>'; }],
      'tail:armor': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.8 * brx) + ' ' + pn(by + 0.45 * bry) + ' C' + pn(bx + 1.8 * brx) + ' ' + pn(by + 0.65 * bry) + ' ' + pn(bx + 1.9 * brx) + ' ' + pn(by + 1.15 * bry) + ' ' + pn(bx + 1.15 * brx) + ' ' + pn(by + 1.05 * bry) + ' Z" fill="' + P.dark + '"/>' +
          '<path d="M' + pn(bx + 1.05 * brx) + ' ' + pn(by + 0.6 * bry) + ' l' + pn(0.05 * brx) + ' ' + pn(0.4 * bry) + ' M' + pn(bx + 1.3 * brx) + ' ' + pn(by + 0.66 * bry) + ' l' + pn(0.05 * brx) + ' ' + pn(0.4 * bry) + ' M' + pn(bx + 1.52 * brx) + ' ' + pn(by + 0.74 * bry) + ' l' + pn(0.02 * brx) + ' ' + pn(0.34 * bry) + '" stroke="' + P.ink + '" stroke-width="2.5" opacity="0.45"/>'; }],
      'tail:forked': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.7 * brx) + ' ' + pn(by + 0.35 * bry) + ' L' + pn(bx + 1.5 * brx) + ' ' + pn(by - 0.05 * bry) + ' L' + pn(bx + 1.15 * brx) + ' ' + pn(by + 0.35 * bry) + ' L' + pn(bx + 1.55 * brx) + ' ' + pn(by + 0.8 * bry) + ' Z" fill="' + P.dark + '"/>'; }],
      'tail:fluke': ['tail', function (P) { var bx = P.bx, by = P.by, bry = P.bry, ty = Math.min(by + bry, 132);
        return '<path d="M' + pn(bx) + ' ' + pn(ty) + ' C' + pn(bx - 16) + ' ' + pn(ty + 12) + ' ' + pn(bx - 26) + ' ' + pn(ty + 8) + ' ' + pn(bx - 16) + ' ' + pn(ty) + ' M' + pn(bx) + ' ' + pn(ty) + ' C' + pn(bx + 16) + ' ' + pn(ty + 12) + ' ' + pn(bx + 26) + ' ' + pn(ty + 8) + ' ' + pn(bx + 16) + ' ' + pn(ty) + '" stroke="' + P.dark + '" stroke-width="8" fill="none" stroke-linecap="round"/>'; }],
      'tail:spring': ['tail', function (P) { var bx = P.bx, by = P.by, bry = P.bry, sy = Math.min(by + bry - 6, 128);
        return '<path d="M' + pn(bx) + ' ' + pn(sy) + ' q9 5 0 10 q-9 5 0 10 q9 5 0 10" stroke="' + P.accent + '" stroke-width="4" fill="none" stroke-linecap="round"/>'; }],
      'tail:ribbon': ['tail', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx + 0.7 * brx) + ' ' + pn(by + 0.55 * bry) + ' C' + pn(bx + 1.4 * brx) + ' ' + pn(by + 0.2 * bry) + ' ' + pn(bx + 1.15 * brx) + ' ' + pn(by + 0.95 * bry) + ' ' + pn(bx + 1.75 * brx) + ' ' + pn(by + 0.85 * bry) + '" stroke="' + P.accent + '" stroke-width="6" fill="none" stroke-linecap="round"/>'; }],
      'wing:fairy': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.55 * ar) + ' ' + pn(ay - 0.35 * ar) + ' C' + pn(ax - 1.9 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax - 2.2 * ar) + ' ' + pn(ay - 0.2 * ar) + ' ' + pn(ax - 0.9 * ar) + ' ' + pn(ay + 0.25 * ar) + ' Z" fill="' + P.wingFill + '" opacity="0.9"/>' +
          '<path d="M' + pn(ax - 0.6 * ar) + ' ' + pn(ay + 0.1 * ar) + ' C' + pn(ax - 1.5 * ar) + ' ' + pn(ay + 0.3 * ar) + ' ' + pn(ax - 1.4 * ar) + ' ' + pn(ay + 1.0 * ar) + ' ' + pn(ax - 0.7 * ar) + ' ' + pn(ay + 0.7 * ar) + ' Z" fill="' + P.wingFill + '" opacity="0.8"/>' +
          '<path d="M' + pn(ax + 0.55 * ar) + ' ' + pn(ay - 0.35 * ar) + ' C' + pn(ax + 1.9 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax + 2.2 * ar) + ' ' + pn(ay - 0.2 * ar) + ' ' + pn(ax + 0.9 * ar) + ' ' + pn(ay + 0.25 * ar) + ' Z" fill="' + P.wingFill + '" opacity="0.9"/>' +
          '<path d="M' + pn(ax + 0.6 * ar) + ' ' + pn(ay + 0.1 * ar) + ' C' + pn(ax + 1.5 * ar) + ' ' + pn(ay + 0.3 * ar) + ' ' + pn(ax + 1.4 * ar) + ' ' + pn(ay + 1.0 * ar) + ' ' + pn(ax + 0.7 * ar) + ' ' + pn(ay + 0.7 * ar) + ' Z" fill="' + P.wingFill + '" opacity="0.8"/>'; }],
      'wing:moth': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.4 * ar) + ' ' + pn(ay - 0.4 * ar) + ' C' + pn(ax - 1.7 * ar) + ' ' + pn(ay - 1.6 * ar) + ' ' + pn(ax - 2.3 * ar) + ' ' + pn(ay - 0.6 * ar) + ' ' + pn(ax - 1.1 * ar) + ' ' + pn(ay + 0.2 * ar) + ' Z" fill="' + P.wingFill + '"/>' +
          '<path d="M' + pn(ax - 0.45 * ar) + ' ' + pn(ay + 0.2 * ar) + ' C' + pn(ax - 1.5 * ar) + ' ' + pn(ay + 0.6 * ar) + ' ' + pn(ax - 1.6 * ar) + ' ' + pn(ay + 1.5 * ar) + ' ' + pn(ax - 0.6 * ar) + ' ' + pn(ay + 0.9 * ar) + ' Z" fill="' + P.wingFill + '" opacity="0.85"/>' +
          '<circle cx="' + pn(ax - 1.3 * ar) + '" cy="' + pn(ay - 0.5 * ar) + '" r="' + pn(0.16 * ar) + '" fill="' + P.glow + '"/>' +
          '<path d="M' + pn(ax + 0.4 * ar) + ' ' + pn(ay - 0.4 * ar) + ' C' + pn(ax + 1.7 * ar) + ' ' + pn(ay - 1.6 * ar) + ' ' + pn(ax + 2.3 * ar) + ' ' + pn(ay - 0.6 * ar) + ' ' + pn(ax + 1.1 * ar) + ' ' + pn(ay + 0.2 * ar) + ' Z" fill="' + P.wingFill + '"/>' +
          '<path d="M' + pn(ax + 0.45 * ar) + ' ' + pn(ay + 0.2 * ar) + ' C' + pn(ax + 1.5 * ar) + ' ' + pn(ay + 0.6 * ar) + ' ' + pn(ax + 1.6 * ar) + ' ' + pn(ay + 1.5 * ar) + ' ' + pn(ax + 0.6 * ar) + ' ' + pn(ay + 0.9 * ar) + ' Z" fill="' + P.wingFill + '" opacity="0.85"/>' +
          '<circle cx="' + pn(ax + 1.3 * ar) + '" cy="' + pn(ay - 0.5 * ar) + '" r="' + pn(0.16 * ar) + '" fill="' + P.glow + '"/>'; }],
      'wing:bee': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax - 0.95 * ar) + '" cy="' + pn(ay - 0.75 * ar) + '" rx="' + pn(0.55 * ar) + '" ry="' + pn(0.28 * ar) + '" transform="rotate(-28 ' + pn(ax - 0.95 * ar) + ' ' + pn(ay - 0.75 * ar) + ')" fill="' + P.wingFill + '" opacity="0.8"/>' +
          '<ellipse cx="' + pn(ax + 0.95 * ar) + '" cy="' + pn(ay - 0.75 * ar) + '" rx="' + pn(0.55 * ar) + '" ry="' + pn(0.28 * ar) + '" transform="rotate(28 ' + pn(ax + 0.95 * ar) + ' ' + pn(ay - 0.75 * ar) + ')" fill="' + P.wingFill + '" opacity="0.8"/>'; }],
      'wing:leaf': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.7 * ar) + ' ' + pn(ay - 0.4 * ar) + ' C' + pn(ax - 1.9 * ar) + ' ' + pn(ay - 1.2 * ar) + ' ' + pn(ax - 1.8 * ar) + ' ' + pn(ay + 0.5 * ar) + ' ' + pn(ax - 0.85 * ar) + ' ' + pn(ay + 0.5 * ar) + ' Z" fill="' + P.accent + '" opacity="0.85"/>' +
          '<path d="M' + pn(ax + 0.7 * ar) + ' ' + pn(ay - 0.4 * ar) + ' C' + pn(ax + 1.9 * ar) + ' ' + pn(ay - 1.2 * ar) + ' ' + pn(ax + 1.8 * ar) + ' ' + pn(ay + 0.5 * ar) + ' ' + pn(ax + 0.85 * ar) + ' ' + pn(ay + 0.5 * ar) + ' Z" fill="' + P.accent + '" opacity="0.85"/>'; }],
      'wing:kite': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.7 * ar) + ' ' + pn(ay - 0.3 * ar) + ' L' + pn(ax - 2.1 * ar) + ' ' + pn(ay - 1.2 * ar) + ' L' + pn(ax - 1.6 * ar) + ' ' + pn(ay + 0.5 * ar) + ' Z" fill="' + P.wingFill + '" stroke="' + P.dark + '" stroke-width="2" stroke-linejoin="round"/>' +
          '<path d="M' + pn(ax + 0.7 * ar) + ' ' + pn(ay - 0.3 * ar) + ' L' + pn(ax + 2.1 * ar) + ' ' + pn(ay - 1.2 * ar) + ' L' + pn(ax + 1.6 * ar) + ' ' + pn(ay + 0.5 * ar) + ' Z" fill="' + P.wingFill + '" stroke="' + P.dark + '" stroke-width="2" stroke-linejoin="round"/>'; }],
      'wing:small': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.95 * ar) + ' ' + pn(ay - 0.05 * ar) + ' C' + pn(ax - 1.6 * ar) + ' ' + pn(ay - 0.35 * ar) + ' ' + pn(ax - 1.55 * ar) + ' ' + pn(ay + 0.5 * ar) + ' ' + pn(ax - 0.9 * ar) + ' ' + pn(ay + 0.4 * ar) + ' Z" fill="' + P.accent + '"/>' +
          '<path d="M' + pn(ax + 0.95 * ar) + ' ' + pn(ay - 0.05 * ar) + ' C' + pn(ax + 1.6 * ar) + ' ' + pn(ay - 0.35 * ar) + ' ' + pn(ax + 1.55 * ar) + ' ' + pn(ay + 0.5 * ar) + ' ' + pn(ax + 0.9 * ar) + ' ' + pn(ay + 0.4 * ar) + ' Z" fill="' + P.accent + '"/>'; }],
      'wing:folded': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.9 * ar) + ' ' + pn(ay - 0.2 * ar) + ' C' + pn(ax - 1.45 * ar) + ' ' + pn(ay - 0.5 * ar) + ' ' + pn(ax - 1.45 * ar) + ' ' + pn(ay + 0.65 * ar) + ' ' + pn(ax - 0.85 * ar) + ' ' + pn(ay + 0.5 * ar) + ' Z" fill="' + P.dark + '" opacity="0.85"/>' +
          '<path d="M' + pn(ax + 0.9 * ar) + ' ' + pn(ay - 0.2 * ar) + ' C' + pn(ax + 1.45 * ar) + ' ' + pn(ay - 0.5 * ar) + ' ' + pn(ax + 1.45 * ar) + ' ' + pn(ay + 0.65 * ar) + ' ' + pn(ax + 0.85 * ar) + ' ' + pn(ay + 0.5 * ar) + ' Z" fill="' + P.dark + '" opacity="0.85"/>' +
          '<path d="M' + pn(ax - 1.05 * ar) + ' ' + pn(ay - 0.05 * ar) + ' l' + pn(0.1 * ar) + ' ' + pn(0.3 * ar) + ' M' + pn(ax - 1.12 * ar) + ' ' + pn(ay + 0.15 * ar) + ' l' + pn(0.1 * ar) + ' ' + pn(0.28 * ar) + ' M' + pn(ax + 1.05 * ar) + ' ' + pn(ay - 0.05 * ar) + ' l' + pn(-0.1 * ar) + ' ' + pn(0.3 * ar) + ' M' + pn(ax + 1.12 * ar) + ' ' + pn(ay + 0.15 * ar) + ' l' + pn(-0.1 * ar) + ' ' + pn(0.28 * ar) + '" stroke="' + P.light + '" stroke-width="2" opacity="0.5"/>'; }],
      'wing:swept': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.65 * ar) + ' ' + pn(ay - 0.4 * ar) + ' C' + pn(ax - 2.2 * ar) + ' ' + pn(ay - 1.6 * ar) + ' ' + pn(ax - 2.0 * ar) + ' ' + pn(ay + 0.15 * ar) + ' ' + pn(ax - 0.75 * ar) + ' ' + pn(ay + 0.2 * ar) + ' Z" fill="' + P.accent + '"/>' +
          '<path d="M' + pn(ax + 0.65 * ar) + ' ' + pn(ay - 0.4 * ar) + ' C' + pn(ax + 2.2 * ar) + ' ' + pn(ay - 1.6 * ar) + ' ' + pn(ax + 2.0 * ar) + ' ' + pn(ay + 0.15 * ar) + ' ' + pn(ax + 0.75 * ar) + ' ' + pn(ay + 0.2 * ar) + ' Z" fill="' + P.accent + '"/>'; }],
      'wing:long': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.7 * ar) + ' ' + pn(ay - 0.3 * ar) + ' C' + pn(ax - 2.7 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax - 2.5 * ar) + ' ' + pn(ay + 0.3 * ar) + ' ' + pn(ax - 0.8 * ar) + ' ' + pn(ay + 0.3 * ar) + ' Z" fill="' + P.wingFill + '"/>' +
          '<path d="M' + pn(ax + 0.7 * ar) + ' ' + pn(ay - 0.3 * ar) + ' C' + pn(ax + 2.7 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax + 2.5 * ar) + ' ' + pn(ay + 0.3 * ar) + ' ' + pn(ax + 0.8 * ar) + ' ' + pn(ay + 0.3 * ar) + ' Z" fill="' + P.wingFill + '"/>'; }],
      'wing:dragonfly': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax - 0.9 * ar) + '" cy="' + pn(ay - 0.5 * ar) + '" rx="' + pn(0.8 * ar) + '" ry="' + pn(0.16 * ar) + '" transform="rotate(-18 ' + pn(ax - 0.9 * ar) + ' ' + pn(ay - 0.5 * ar) + ')" fill="' + P.wingFill + '" stroke="' + P.dark + '" stroke-width="1.5" opacity="0.85"/>' +
          '<ellipse cx="' + pn(ax - 0.85 * ar) + '" cy="' + pn(ay + 0.1 * ar) + '" rx="' + pn(0.7 * ar) + '" ry="' + pn(0.14 * ar) + '" transform="rotate(10 ' + pn(ax - 0.85 * ar) + ' ' + pn(ay + 0.1 * ar) + ')" fill="' + P.wingFill + '" stroke="' + P.dark + '" stroke-width="1.5" opacity="0.85"/>' +
          '<ellipse cx="' + pn(ax + 0.9 * ar) + '" cy="' + pn(ay - 0.5 * ar) + '" rx="' + pn(0.8 * ar) + '" ry="' + pn(0.16 * ar) + '" transform="rotate(18 ' + pn(ax + 0.9 * ar) + ' ' + pn(ay - 0.5 * ar) + ')" fill="' + P.wingFill + '" stroke="' + P.dark + '" stroke-width="1.5" opacity="0.85"/>' +
          '<ellipse cx="' + pn(ax + 0.85 * ar) + '" cy="' + pn(ay + 0.1 * ar) + '" rx="' + pn(0.7 * ar) + '" ry="' + pn(0.14 * ar) + '" transform="rotate(-10 ' + pn(ax + 0.85 * ar) + ' ' + pn(ay + 0.1 * ar) + ')" fill="' + P.wingFill + '" stroke="' + P.dark + '" stroke-width="1.5" opacity="0.85"/>'; }],
      'wing:postcard': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar, cx = ax - 1.5 * ar, cy = ay - 0.65 * ar;
        var card = function (x) { return '<rect x="' + pn(x - 0.58 * ar) + '" y="' + pn(cy - 0.4 * ar) + '" width="' + pn(1.16 * ar) + '" height="' + pn(0.8 * ar) + '" rx="' + pn(0.1 * ar) + '" transform="rotate(' + (x < ax ? -16 : 16) + ' ' + pn(x) + ' ' + pn(cy) + ')" fill="' + P.wingFill + '" stroke="' + P.dark + '" stroke-width="2"/>' +
          '<circle cx="' + pn(x + (x < ax ? -0.3 : 0.3) * ar) + '" cy="' + pn(cy - 0.15 * ar) + '" r="' + pn(0.14 * ar) + '" fill="' + P.glow + '"/>' +
          '<path d="M' + pn(x + (x < ax ? -0.32 : 0.1) * ar) + ' ' + pn(cy + 0.12 * ar) + ' l' + pn(0.44 * ar) + ' 0 M' + pn(x + (x < ax ? -0.32 : 0.1) * ar) + ' ' + pn(cy + 0.26 * ar) + ' l' + pn(0.3 * ar) + ' 0" stroke="' + P.dark + '" stroke-width="1.5" opacity="0.6"/>'; };
        return card(cx) + card(ax + 1.5 * ar); }],
      'wing:bubble': ['wing', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar, r = 0.42 * ar;
        return '<circle cx="' + pn(ax - 1.05 * ar) + '" cy="' + pn(ay - 0.6 * ar) + '" r="' + pn(r) + '" fill="' + P.wingFill + '" opacity="0.75"/>' +
          '<circle cx="' + pn(ax - 1.2 * ar) + '" cy="' + pn(ay - 0.75 * ar) + '" r="' + pn(0.12 * ar) + '" fill="' + P.white + '" opacity="0.7"/>' +
          '<circle cx="' + pn(ax + 1.05 * ar) + '" cy="' + pn(ay - 0.6 * ar) + '" r="' + pn(r) + '" fill="' + P.wingFill + '" opacity="0.75"/>' +
          '<circle cx="' + pn(ax + 1.2 * ar) + '" cy="' + pn(ay - 0.75 * ar) + '" r="' + pn(0.12 * ar) + '" fill="' + P.white + '" opacity="0.7"/>'; }],
      'glow:lantern': ['lantern', function (P) {
        var cx = P.bx, cy = P.by + P.bry * 0.28, rx = P.brx * 0.55, ry = P.bry * 0.38;
        return '<ellipse cx="' + pn(cx) + '" cy="' + pn(cy) + '" rx="' + pn(rx) + '" ry="' + pn(ry) + '" fill="' + P.glow + '" opacity="0.55"/><ellipse cx="' + pn(cx) + '" cy="' + pn(cy) + '" rx="' + pn(rx * 0.45) + '" ry="' + pn(ry * 0.45) + '" fill="' + P.white + '" opacity="0.7"/>';
      }],
      'beak:small': ['beak', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.18 * ar) + ' ' + pn(ay + 0.3 * ar) + ' L' + pn(ax + 0.18 * ar) + ' ' + pn(ay + 0.3 * ar) + ' L' + pn(ax) + ' ' + pn(ay + 0.66 * ar) + ' Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5" stroke-linejoin="round"/>'; }],
      'beak:sharp': ['beak', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.16 * ar) + ' ' + pn(ay + 0.26 * ar) + ' L' + pn(ax + 0.16 * ar) + ' ' + pn(ay + 0.26 * ar) + ' L' + pn(ax + 0.02 * ar) + ' ' + pn(ay + 0.72 * ar) + ' Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5" stroke-linejoin="round"/>'; }],
      'beak:hook': ['beak', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.22 * ar) + ' ' + pn(ay + 0.26 * ar) + ' C' + pn(ax + 0.32 * ar) + ' ' + pn(ay + 0.3 * ar) + ' ' + pn(ax + 0.38 * ar) + ' ' + pn(ay + 0.62 * ar) + ' ' + pn(ax + 0.06 * ar) + ' ' + pn(ay + 0.82 * ar) + ' C' + pn(ax + 0.12 * ar) + ' ' + pn(ay + 0.56 * ar) + ' ' + pn(ax - 0.1 * ar) + ' ' + pn(ay + 0.5 * ar) + ' ' + pn(ax - 0.22 * ar) + ' ' + pn(ay + 0.26 * ar) + ' Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5" stroke-linejoin="round"/>'; }],
      'beak:flat': ['beak', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.44 * ar) + '" rx="' + pn(0.36 * ar) + '" ry="' + pn(0.16 * ar) + '" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5"/>' +
          '<path d="M' + pn(ax - 0.28 * ar) + ' ' + pn(ay + 0.46 * ar) + ' L' + pn(ax + 0.28 * ar) + ' ' + pn(ay + 0.46 * ar) + '" stroke="' + P.dark + '" stroke-width="1.5"/>'; }],
      'beak:long': ['beak', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.12 * ar) + ' ' + pn(ay + 0.24 * ar) + ' C' + pn(ax - 0.16 * ar) + ' ' + pn(ay + 0.8 * ar) + ' ' + pn(ax - 0.5 * ar) + ' ' + pn(ay + 1.3 * ar) + ' ' + pn(ax - 0.95 * ar) + ' ' + pn(ay + 1.35 * ar) + ' C' + pn(ax - 0.48 * ar) + ' ' + pn(ay + 1.1 * ar) + ' ' + pn(ax - 0.34 * ar) + ' ' + pn(ay + 0.6 * ar) + ' ' + pn(ax + 0.12 * ar) + ' ' + pn(ay + 0.3 * ar) + ' Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5" stroke-linejoin="round"/>'; }],
      'beak:pencil': ['beak', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.13 * ar) + ' ' + pn(ay + 0.3 * ar) + ' L' + pn(ax + 0.13 * ar) + ' ' + pn(ay + 0.3 * ar) + ' L' + pn(ax + 0.1 * ar) + ' ' + pn(ay + 1.3 * ar) + ' L' + pn(ax) + ' ' + pn(ay + 1.55 * ar) + ' L' + pn(ax - 0.1 * ar) + ' ' + pn(ay + 1.3 * ar) + ' Z" fill="' + P.glow + '" stroke="' + P.dark + '" stroke-width="1.5" stroke-linejoin="round"/>' +
          '<path d="M' + pn(ax - 0.06 * ar) + ' ' + pn(ay + 1.32 * ar) + ' L' + pn(ax + 0.06 * ar) + ' ' + pn(ay + 1.32 * ar) + ' L' + pn(ax) + ' ' + pn(ay + 1.55 * ar) + ' Z" fill="' + P.ink + '"/>'; }],
      'beak:short': ['beak', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.16 * ar) + ' ' + pn(ay + 0.28 * ar) + ' L' + pn(ax + 0.16 * ar) + ' ' + pn(ay + 0.28 * ar) + ' L' + pn(ax) + ' ' + pn(ay + 0.54 * ar) + ' Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5" stroke-linejoin="round"/>'; }],
      'beak:orange': ['beak', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.2 * ar) + ' ' + pn(ay + 0.26 * ar) + ' L' + pn(ax + 0.2 * ar) + ' ' + pn(ay + 0.26 * ar) + ' L' + pn(ax) + ' ' + pn(ay + 0.7 * ar) + ' Z" fill="#f59a23" stroke="' + P.dark + '" stroke-width="1.5" stroke-linejoin="round"/>'; }],
      'beak:colourful': ['beak', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.24 * ar) + ' ' + pn(ay + 0.24 * ar) + ' L' + pn(ax + 0.24 * ar) + ' ' + pn(ay + 0.24 * ar) + ' L' + pn(ax) + ' ' + pn(ay + 0.84 * ar) + ' Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5" stroke-linejoin="round"/>' +
          '<path d="M' + pn(ax - 0.15 * ar) + ' ' + pn(ay + 0.42 * ar) + ' L' + pn(ax + 0.15 * ar) + ' ' + pn(ay + 0.42 * ar) + '" stroke="#f59a23" stroke-width="3"/>' +
          '<path d="M' + pn(ax - 0.08 * ar) + ' ' + pn(ay + 0.58 * ar) + ' L' + pn(ax + 0.08 * ar) + ' ' + pn(ay + 0.58 * ar) + '" stroke="' + P.glow + '" stroke-width="2.5"/>'; }],
      'snout:point': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.28 * ar) + ' ' + pn(ay + 0.45 * ar) + ' L' + pn(ax + 0.28 * ar) + ' ' + pn(ay + 0.45 * ar) + ' L' + pn(ax) + ' ' + pn(ay + 0.96 * ar) + ' Z" fill="' + P.light + '"/>' +
          '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.5 * ar) + '" rx="' + pn(0.1 * ar) + '" ry="' + pn(0.07 * ar) + '" fill="' + P.ink + '"/>'; }],
      'snout:flat': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.62 * ar) + '" rx="' + pn(0.36 * ar) + '" ry="' + pn(0.22 * ar) + '" fill="' + P.light + '"/>' +
          '<circle cx="' + pn(ax - 0.12 * ar) + '" cy="' + pn(ay + 0.58 * ar) + '" r="' + pn(0.05 * ar) + '" fill="' + P.ink + '"/><circle cx="' + pn(ax + 0.12 * ar) + '" cy="' + pn(ay + 0.58 * ar) + '" r="' + pn(0.05 * ar) + '" fill="' + P.ink + '"/>'; }],
      'snout:square': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<rect x="' + pn(ax - 0.34 * ar) + '" y="' + pn(ay + 0.36 * ar) + '" width="' + pn(0.68 * ar) + '" height="' + pn(0.5 * ar) + '" rx="' + pn(0.18 * ar) + '" fill="' + P.light + '"/>' +
          '<circle cx="' + pn(ax - 0.13 * ar) + '" cy="' + pn(ay + 0.56 * ar) + '" r="' + pn(0.05 * ar) + '" fill="' + P.ink + '"/><circle cx="' + pn(ax + 0.13 * ar) + '" cy="' + pn(ay + 0.56 * ar) + '" r="' + pn(0.05 * ar) + '" fill="' + P.ink + '"/>'; }],
      'snout:tiny': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.5 * ar) + '" rx="' + pn(0.2 * ar) + '" ry="' + pn(0.14 * ar) + '" fill="' + P.light + '"/>' +
          '<circle cx="' + pn(ax) + '" cy="' + pn(ay + 0.45 * ar) + '" r="' + pn(0.07 * ar) + '" fill="' + P.ink + '"/>'; }],
      'snout:dog': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.6 * ar) + '" rx="' + pn(0.32 * ar) + '" ry="' + pn(0.26 * ar) + '" fill="' + P.light + '"/>' +
          '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.48 * ar) + '" rx="' + pn(0.12 * ar) + '" ry="' + pn(0.09 * ar) + '" fill="' + P.ink + '"/>'; }],
      'snout:pig': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.56 * ar) + '" rx="' + pn(0.36 * ar) + '" ry="' + pn(0.28 * ar) + '" fill="' + P.accent + '" opacity="0.75" stroke="' + P.dark + '" stroke-width="1.5"/>' +
          '<ellipse cx="' + pn(ax - 0.12 * ar) + '" cy="' + pn(ay + 0.56 * ar) + '" rx="' + pn(0.06 * ar) + '" ry="' + pn(0.08 * ar) + '" fill="' + P.ink + '"/><ellipse cx="' + pn(ax + 0.12 * ar) + '" cy="' + pn(ay + 0.56 * ar) + '" rx="' + pn(0.06 * ar) + '" ry="' + pn(0.08 * ar) + '" fill="' + P.ink + '"/>'; }],
      'snout:round': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.56 * ar) + '" rx="' + pn(0.3 * ar) + '" ry="' + pn(0.22 * ar) + '" fill="' + P.light + '"/>' +
          '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.48 * ar) + '" rx="' + pn(0.1 * ar) + '" ry="' + pn(0.07 * ar) + '" fill="' + P.ink + '"/>'; }],
      'snout:long': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.2 * ar) + ' ' + pn(ay + 0.36 * ar) + ' L' + pn(ax + 0.2 * ar) + ' ' + pn(ay + 0.36 * ar) + ' L' + pn(ax + 0.08 * ar) + ' ' + pn(ay + 1.1 * ar) + ' L' + pn(ax - 0.08 * ar) + ' ' + pn(ay + 1.1 * ar) + ' Z" fill="' + P.light + '"/>' +
          '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 1.04 * ar) + '" rx="' + pn(0.1 * ar) + '" ry="' + pn(0.06 * ar) + '" fill="' + P.ink + '"/>'; }],
      'snout:huge': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.64 * ar) + '" rx="' + pn(0.55 * ar) + '" ry="' + pn(0.36 * ar) + '" fill="' + P.light + '"/>' +
          '<ellipse cx="' + pn(ax - 0.2 * ar) + '" cy="' + pn(ay + 0.56 * ar) + '" rx="' + pn(0.07 * ar) + '" ry="' + pn(0.05 * ar) + '" fill="' + P.ink + '"/><ellipse cx="' + pn(ax + 0.2 * ar) + '" cy="' + pn(ay + 0.56 * ar) + '" rx="' + pn(0.07 * ar) + '" ry="' + pn(0.05 * ar) + '" fill="' + P.ink + '"/>'; }],
      'snout:big': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.66 * ar) + '" rx="' + pn(0.42 * ar) + '" ry="' + pn(0.28 * ar) + '" fill="' + P.light + '"/>' +
          '<circle cx="' + pn(ax - 0.14 * ar) + '" cy="' + pn(ay + 0.6 * ar) + '" r="' + pn(0.05 * ar) + '" fill="' + P.ink + '"/><circle cx="' + pn(ax + 0.14 * ar) + '" cy="' + pn(ay + 0.6 * ar) + '" r="' + pn(0.05 * ar) + '" fill="' + P.ink + '"/>'; }],
      'snout:dolphin': ['snout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.22 * ar) + ' ' + pn(ay + 0.42 * ar) + ' L' + pn(ax + 0.22 * ar) + ' ' + pn(ay + 0.42 * ar) + ' L' + pn(ax + 0.08 * ar) + ' ' + pn(ay + 1.0 * ar) + ' Q' + pn(ax) + ' ' + pn(ay + 1.12 * ar) + ' ' + pn(ax - 0.08 * ar) + ' ' + pn(ay + 1.0 * ar) + ' Z" fill="' + P.light + '"/>' +
          '<path d="M' + pn(ax - 0.16 * ar) + ' ' + pn(ay + 0.64 * ar) + ' Q' + pn(ax) + ' ' + pn(ay + 0.74 * ar) + ' ' + pn(ax + 0.16 * ar) + ' ' + pn(ay + 0.64 * ar) + '" stroke="' + P.ink + '" stroke-width="2" fill="none" stroke-linecap="round"/>'; }],
      'mask:cheeks': ['mask', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax - 0.5 * ar) + '" cy="' + pn(ay + 0.32 * ar) + '" rx="' + pn(0.32 * ar) + '" ry="' + pn(0.22 * ar) + '" fill="' + P.light + '" opacity="0.75"/>' +
          '<ellipse cx="' + pn(ax + 0.5 * ar) + '" cy="' + pn(ay + 0.32 * ar) + '" rx="' + pn(0.32 * ar) + '" ry="' + pn(0.22 * ar) + '" fill="' + P.light + '" opacity="0.75"/>'; }],
      'mask:eyes': ['mask', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax - 0.42 * ar) + '" cy="' + pn(ay + 0.04 * ar) + '" rx="' + pn(0.32 * ar) + '" ry="' + pn(0.38 * ar) + '" fill="' + P.ink + '" opacity="0.5"/>' +
          '<ellipse cx="' + pn(ax + 0.42 * ar) + '" cy="' + pn(ay + 0.04 * ar) + '" rx="' + pn(0.32 * ar) + '" ry="' + pn(0.38 * ar) + '" fill="' + P.ink + '" opacity="0.5"/>'; }],
      'mask:stripe': ['mask', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.5 * ar) + ' ' + pn(ay - 0.72 * ar) + ' L' + pn(ax - 0.12 * ar) + ' ' + pn(ay - 0.5 * ar) + ' L' + pn(ax - 0.2 * ar) + ' ' + pn(ay + 0.7 * ar) + ' L' + pn(ax - 0.62 * ar) + ' ' + pn(ay + 0.5 * ar) + ' Z" fill="' + P.white + '" opacity="0.85"/>' +
          '<path d="M' + pn(ax + 0.5 * ar) + ' ' + pn(ay - 0.72 * ar) + ' L' + pn(ax + 0.12 * ar) + ' ' + pn(ay - 0.5 * ar) + ' L' + pn(ax + 0.2 * ar) + ' ' + pn(ay + 0.7 * ar) + ' L' + pn(ax + 0.62 * ar) + ' ' + pn(ay + 0.5 * ar) + ' Z" fill="' + P.white + '" opacity="0.85"/>'; }],
      'mask:panda': ['mask', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax - 0.4 * ar) + '" cy="' + pn(ay + 0.04 * ar) + '" rx="' + pn(0.3 * ar) + '" ry="' + pn(0.36 * ar) + '" fill="' + P.ink + '" opacity="0.8"/>' +
          '<ellipse cx="' + pn(ax + 0.4 * ar) + '" cy="' + pn(ay + 0.04 * ar) + '" rx="' + pn(0.3 * ar) + '" ry="' + pn(0.36 * ar) + '" fill="' + P.ink + '" opacity="0.8"/>'; }],
      'mask:bandit': ['mask', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.88 * ar) + ' ' + pn(ay - 0.02 * ar) + ' C' + pn(ax - 0.62 * ar) + ' ' + pn(ay - 0.3 * ar) + ' ' + pn(ax - 0.22 * ar) + ' ' + pn(ay - 0.3 * ar) + ' ' + pn(ax - 0.05 * ar) + ' ' + pn(ay + 0.02 * ar) + ' C' + pn(ax - 0.26 * ar) + ' ' + pn(ay + 0.28 * ar) + ' ' + pn(ax - 0.62 * ar) + ' ' + pn(ay + 0.24 * ar) + ' ' + pn(ax - 0.88 * ar) + ' ' + pn(ay + 0.06 * ar) + ' Z" fill="' + P.ink + '" opacity="0.6"/>' +
          '<path d="M' + pn(ax + 0.88 * ar) + ' ' + pn(ay - 0.02 * ar) + ' C' + pn(ax + 0.62 * ar) + ' ' + pn(ay - 0.3 * ar) + ' ' + pn(ax + 0.22 * ar) + ' ' + pn(ay - 0.3 * ar) + ' ' + pn(ax + 0.05 * ar) + ' ' + pn(ay + 0.02 * ar) + ' C' + pn(ax + 0.26 * ar) + ' ' + pn(ay + 0.28 * ar) + ' ' + pn(ax + 0.62 * ar) + ' ' + pn(ay + 0.24 * ar) + ' ' + pn(ax + 0.88 * ar) + ' ' + pn(ay + 0.06 * ar) + ' Z" fill="' + P.ink + '" opacity="0.6"/>'; }],
      'antennae:thin': ['antennae', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.25 * ar) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax - 0.5 * ar) + ' ' + pn(ay - 1.6 * ar) + ' ' + pn(ax - 0.9 * ar) + ' ' + pn(ay - 1.55 * ar) + ' ' + pn(ax - 1.0 * ar) + ' ' + pn(ay - 1.85 * ar) + ' M' + pn(ax + 0.25 * ar) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax + 0.5 * ar) + ' ' + pn(ay - 1.6 * ar) + ' ' + pn(ax + 0.9 * ar) + ' ' + pn(ay - 1.55 * ar) + ' ' + pn(ax + 1.0 * ar) + ' ' + pn(ay - 1.85 * ar) + '" stroke="' + P.dark + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
          '<circle cx="' + pn(ax - 1.0 * ar) + '" cy="' + pn(ay - 1.85 * ar) + '" r="3" fill="' + P.accent + '"/><circle cx="' + pn(ax + 1.0 * ar) + '" cy="' + pn(ay - 1.85 * ar) + '" r="3" fill="' + P.accent + '"/>'; }],
      'antennae:long': ['antennae', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.25 * ar) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax - 0.6 * ar) + ' ' + pn(ay - 2.0 * ar) + ' ' + pn(ax - 1.2 * ar) + ' ' + pn(ay - 1.9 * ar) + ' ' + pn(ax - 1.35 * ar) + ' ' + pn(ay - 2.3 * ar) + ' M' + pn(ax + 0.25 * ar) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax + 0.6 * ar) + ' ' + pn(ay - 2.0 * ar) + ' ' + pn(ax + 1.2 * ar) + ' ' + pn(ay - 1.9 * ar) + ' ' + pn(ax + 1.35 * ar) + ' ' + pn(ay - 2.3 * ar) + '" stroke="' + P.dark + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
          '<circle cx="' + pn(ax - 1.35 * ar) + '" cy="' + pn(ay - 2.3 * ar) + '" r="3.5" fill="' + P.glow + '"/><circle cx="' + pn(ax + 1.35 * ar) + '" cy="' + pn(ay - 2.3 * ar) + '" r="3.5" fill="' + P.glow + '"/>'; }],
      'antennae:feather': ['antennae', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        var barb = function (x, y, d) { return '<path d="M' + pn(x) + ' ' + pn(y) + ' l' + pn(d) + ' ' + pn(-0.1 * ar) + ' M' + pn(x) + ' ' + pn(y) + ' l' + pn(d) + ' ' + pn(0.1 * ar) + '" stroke="' + P.dark + '" stroke-width="2" fill="none"/>'; };
        return '<path d="M' + pn(ax - 0.25 * ar) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax - 0.5 * ar) + ' ' + pn(ay - 1.7 * ar) + ' ' + pn(ax - 1.0 * ar) + ' ' + pn(ay - 1.6 * ar) + ' ' + pn(ax - 1.15 * ar) + ' ' + pn(ay - 2.0 * ar) + ' M' + pn(ax + 0.25 * ar) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax + 0.5 * ar) + ' ' + pn(ay - 1.7 * ar) + ' ' + pn(ax + 1.0 * ar) + ' ' + pn(ay - 1.6 * ar) + ' ' + pn(ax + 1.15 * ar) + ' ' + pn(ay - 2.0 * ar) + '" stroke="' + P.dark + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
          barb(ax - 0.6 * ar, ay - 1.45 * ar, -0.22 * ar) + barb(ax - 0.78 * ar, ay - 1.6 * ar, -0.2 * ar) + barb(ax - 0.95 * ar, ay - 1.75 * ar, -0.16 * ar) +
          barb(ax + 0.6 * ar, ay - 1.45 * ar, 0.22 * ar) + barb(ax + 0.78 * ar, ay - 1.6 * ar, 0.2 * ar) + barb(ax + 0.95 * ar, ay - 1.75 * ar, 0.16 * ar); }],
      'stripes': ['stripes', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry, s = '';
        var offs = [-0.3, 0.2, 0.7];
        for (var i = 0; i < offs.length; i += 1) s += '<path d="M' + pn(bx - 0.85 * brx) + ' ' + pn(by + offs[i] * bry) + ' Q' + pn(bx) + ' ' + pn(by + (offs[i] + 0.3) * bry) + ' ' + pn(bx + 0.85 * brx) + ' ' + pn(by + offs[i] * bry) + '" stroke="' + P.ink + '" stroke-width="7" fill="none" opacity="0.7" stroke-linecap="round"/>';
        return s; }],
      'spots:ladybug': ['spots', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<circle cx="' + pn(bx - 0.42 * brx) + '" cy="' + pn(by - 0.2 * bry) + '" r="' + pn(0.16 * brx) + '" fill="' + P.ink + '"/><circle cx="' + pn(bx + 0.45 * brx) + '" cy="' + pn(by - 0.05 * bry) + '" r="' + pn(0.15 * brx) + '" fill="' + P.ink + '"/><circle cx="' + pn(bx - 0.15 * brx) + '" cy="' + pn(by + 0.45 * bry) + '" r="' + pn(0.16 * brx) + '" fill="' + P.ink + '"/><circle cx="' + pn(bx + 0.4 * brx) + '" cy="' + pn(by + 0.6 * bry) + '" r="' + pn(0.13 * brx) + '" fill="' + P.ink + '"/>'; }],
      'spots:fawn': ['spots', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<circle cx="' + pn(bx - 0.5 * brx) + '" cy="' + pn(by - 0.3 * bry) + '" r="' + pn(0.1 * brx) + '" fill="' + P.white + '" opacity="0.8"/><circle cx="' + pn(bx + 0.3 * brx) + '" cy="' + pn(by - 0.5 * bry) + '" r="' + pn(0.09 * brx) + '" fill="' + P.white + '" opacity="0.8"/><circle cx="' + pn(bx + 0.55 * brx) + '" cy="' + pn(by + 0.1 * bry) + '" r="' + pn(0.1 * brx) + '" fill="' + P.white + '" opacity="0.8"/><circle cx="' + pn(bx - 0.2 * brx) + '" cy="' + pn(by + 0.2 * bry) + '" r="' + pn(0.08 * brx) + '" fill="' + P.white + '" opacity="0.8"/>'; }],
      'spots:row': ['spots', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<circle cx="' + pn(bx - 0.5 * brx) + '" cy="' + pn(by - 0.45 * bry) + '" r="' + pn(0.12 * brx) + '" fill="' + P.light + '"/><circle cx="' + pn(bx) + '" cy="' + pn(by - 0.55 * bry) + '" r="' + pn(0.12 * brx) + '" fill="' + P.light + '"/><circle cx="' + pn(bx + 0.5 * brx) + '" cy="' + pn(by - 0.45 * bry) + '" r="' + pn(0.12 * brx) + '" fill="' + P.light + '"/>'; }],
      'spots:gecko': ['spots', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<circle cx="' + pn(bx - 0.35 * brx) + '" cy="' + pn(by - 0.15 * bry) + '" r="' + pn(0.1 * brx) + '" fill="' + P.accent + '"/><circle cx="' + pn(bx + 0.35 * brx) + '" cy="' + pn(by + 0.05 * bry) + '" r="' + pn(0.11 * brx) + '" fill="' + P.accent + '"/><circle cx="' + pn(bx - 0.05 * brx) + '" cy="' + pn(by + 0.45 * bry) + '" r="' + pn(0.1 * brx) + '" fill="' + P.accent + '"/><circle cx="' + pn(bx + 0.15 * brx) + '" cy="' + pn(by - 0.45 * bry) + '" r="' + pn(0.09 * brx) + '" fill="' + P.accent + '"/>'; }],
      'spots:newt': ['spots', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<circle cx="' + pn(bx - 0.4 * brx) + '" cy="' + pn(by - 0.15 * bry) + '" r="' + pn(0.12 * brx) + '" fill="' + P.ink + '" opacity="0.55"/><circle cx="' + pn(bx + 0.3 * brx) + '" cy="' + pn(by + 0.15 * bry) + '" r="' + pn(0.12 * brx) + '" fill="' + P.ink + '" opacity="0.55"/><circle cx="' + pn(bx + 0.05 * brx) + '" cy="' + pn(by - 0.5 * bry) + '" r="' + pn(0.09 * brx) + '" fill="' + P.ink + '" opacity="0.55"/>'; }],
      'spots:bright': ['spots', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<circle cx="' + pn(bx - 0.5 * brx) + '" cy="' + pn(by - 0.1 * bry) + '" r="' + pn(0.12 * brx) + '" fill="' + P.glow + '"/><circle cx="' + pn(bx + 0.1 * brx) + '" cy="' + pn(by - 0.4 * bry) + '" r="' + pn(0.11 * brx) + '" fill="' + P.glow + '"/><circle cx="' + pn(bx + 0.5 * brx) + '" cy="' + pn(by + 0.15 * bry) + '" r="' + pn(0.12 * brx) + '" fill="' + P.glow + '"/><circle cx="' + pn(bx - 0.15 * brx) + '" cy="' + pn(by + 0.45 * bry) + '" r="' + pn(0.1 * brx) + '" fill="' + P.glow + '"/>'; }],
      'spots:pig': ['spots', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<circle cx="' + pn(bx - 0.45 * brx) + '" cy="' + pn(by - 0.25 * bry) + '" r="' + pn(0.14 * brx) + '" fill="' + P.dark + '" opacity="0.6"/><circle cx="' + pn(bx + 0.35 * brx) + '" cy="' + pn(by - 0.4 * bry) + '" r="' + pn(0.11 * brx) + '" fill="' + P.dark + '" opacity="0.6"/><circle cx="' + pn(bx + 0.15 * brx) + '" cy="' + pn(by + 0.3 * bry) + '" r="' + pn(0.12 * brx) + '" fill="' + P.dark + '" opacity="0.6"/>'; }],
      'prickles': ['prickles', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar, s = '';
        for (var i = 0; i < 7; i += 1) {
          var a = (-160 + i * 23) * Math.PI / 180, b1 = a - 0.16, b2 = a + 0.16;
          s += '<path d="M' + pn(ax + 0.92 * ar * Math.cos(b1)) + ' ' + pn(ay + 0.92 * ar * Math.sin(b1)) + ' L' + pn(ax + 1.2 * ar * Math.cos(a)) + ' ' + pn(ay + 1.2 * ar * Math.sin(a)) + ' L' + pn(ax + 0.92 * ar * Math.cos(b2)) + ' ' + pn(ay + 0.92 * ar * Math.sin(b2)) + ' Z" fill="' + P.dark + '"/>';
        }
        return s; }],
      'trunk': ['trunk', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax) + ' ' + pn(ay + 0.35 * ar) + ' C' + pn(ax - 0.05 * ar) + ' ' + pn(ay + 0.9 * ar) + ' ' + pn(ax - 0.45 * ar) + ' ' + pn(ay + 1.2 * ar) + ' ' + pn(ax - 0.65 * ar) + ' ' + pn(ay + 1.5 * ar) + ' C' + pn(ax - 0.3 * ar) + ' ' + pn(ay + 1.45 * ar) + ' ' + pn(ax + 0.1 * ar) + ' ' + pn(ay + 1.1 * ar) + ' ' + pn(ax + 0.2 * ar) + ' ' + pn(ay + 0.7 * ar) + ' Z" fill="' + P.light + '" stroke="' + P.dark + '" stroke-width="1.5"/>'; }],
      'tusks': ['tusk', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.3 * ar) + ' ' + pn(ay + 0.55 * ar) + ' C' + pn(ax - 0.5 * ar) + ' ' + pn(ay + 0.9 * ar) + ' ' + pn(ax - 0.42 * ar) + ' ' + pn(ay + 1.15 * ar) + ' ' + pn(ax - 0.22 * ar) + ' ' + pn(ay + 0.85 * ar) + ' Z" fill="' + P.white + '" stroke="' + P.dark + '" stroke-width="1"/>' +
          '<path d="M' + pn(ax + 0.3 * ar) + ' ' + pn(ay + 0.55 * ar) + ' C' + pn(ax + 0.5 * ar) + ' ' + pn(ay + 0.9 * ar) + ' ' + pn(ax + 0.42 * ar) + ' ' + pn(ay + 1.15 * ar) + ' ' + pn(ax + 0.22 * ar) + ' ' + pn(ay + 0.85 * ar) + ' Z" fill="' + P.white + '" stroke="' + P.dark + '" stroke-width="1"/>'; }],
      'whiskers': ['whiskers', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        var d = 'M' + pn(ax - 0.3 * ar) + ' ' + pn(ay + 0.6 * ar) + ' l' + pn(-0.55 * ar) + ' ' + pn(-0.12 * ar) + ' M' + pn(ax - 0.3 * ar) + ' ' + pn(ay + 0.68 * ar) + ' l' + pn(-0.55 * ar) + ' ' + pn(0.02 * ar) + ' M' + pn(ax - 0.3 * ar) + ' ' + pn(ay + 0.76 * ar) + ' l' + pn(-0.5 * ar) + ' ' + pn(0.16 * ar) + ' M' + pn(ax + 0.3 * ar) + ' ' + pn(ay + 0.6 * ar) + ' l' + pn(0.55 * ar) + ' ' + pn(-0.12 * ar) + ' M' + pn(ax + 0.3 * ar) + ' ' + pn(ay + 0.68 * ar) + ' l' + pn(0.55 * ar) + ' ' + pn(0.02 * ar) + ' M' + pn(ax + 0.3 * ar) + ' ' + pn(ay + 0.76 * ar) + ' l' + pn(0.5 * ar) + ' ' + pn(0.16 * ar);
        return '<path d="' + d + '" stroke="' + P.dark + '" stroke-width="2" fill="none" stroke-linecap="round"/>'; }],
      'wool:body': ['wool', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        var pts = [[-0.9, -0.5, 0.35], [-0.35, -0.85, 0.4], [0.3, -0.9, 0.38], [0.9, -0.5, 0.34], [-1.05, 0.1, 0.3], [1.05, 0.1, 0.3]], s = '';
        for (var i = 0; i < pts.length; i += 1) s += '<circle cx="' + pn(bx + pts[i][0] * brx) + '" cy="' + pn(by + pts[i][1] * bry) + '" r="' + pn(pts[i][2] * brx) + '" fill="' + P.light + '" opacity="0.9"/>';
        return s; }],
      'wool:head': ['wool', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<circle cx="' + pn(ax) + '" cy="' + pn(ay - 0.8 * ar) + '" r="' + pn(0.4 * ar) + '" fill="' + P.light + '"/><circle cx="' + pn(ax - 0.42 * ar) + '" cy="' + pn(ay - 0.6 * ar) + '" r="' + pn(0.3 * ar) + '" fill="' + P.light + '"/><circle cx="' + pn(ax + 0.42 * ar) + '" cy="' + pn(ay - 0.6 * ar) + '" r="' + pn(0.3 * ar) + '" fill="' + P.light + '"/>'; }],
      'fur:shaggy': ['fur', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry, s = '';
        for (var i = 0; i < 5; i += 1) { var x = bx + (-0.8 + i * 0.4) * brx; s += '<path d="M' + pn(x - 0.2 * brx) + ' ' + pn(by + 0.75 * bry) + ' L' + pn(x) + ' ' + pn(by + 1.25 * bry) + ' L' + pn(x + 0.2 * brx) + ' ' + pn(by + 0.75 * bry) + ' Z" fill="' + P.dark + '" opacity="0.85"/>'; }
        return s; }],
      'fur:bristle': ['fur', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry, s = '';
        for (var i = 0; i < 6; i += 1) { var x = bx + (-0.75 + i * 0.3) * brx; s += '<path d="M' + pn(x - 0.1 * brx) + ' ' + pn(by - 0.75 * bry) + ' L' + pn(x) + ' ' + pn(by - 1.15 * bry) + ' L' + pn(x + 0.1 * brx) + ' ' + pn(by - 0.75 * bry) + ' Z" fill="' + P.dark + '"/>'; }
        return s; }],
      'mane:neck': ['mane', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax + 0.55 * ar) + ' ' + pn(ay - 0.75 * ar) + ' C' + pn(ax + 1.05 * ar) + ' ' + pn(ay - 0.2 * ar) + ' ' + pn(ax + 0.95 * ar) + ' ' + pn(ay + 0.7 * ar) + ' ' + pn(ax + 0.5 * ar) + ' ' + pn(ay + 1.05 * ar) + '" stroke="' + P.accent + '" stroke-width="' + pn(0.3 * ar) + '" fill="none" stroke-linecap="round"/>' +
          '<path d="M' + pn(ax + 0.8 * ar) + ' ' + pn(ay - 0.3 * ar) + ' l' + pn(0.25 * ar) + ' ' + pn(0.2 * ar) + ' M' + pn(ax + 0.88 * ar) + ' ' + pn(ay + 0.15 * ar) + ' l' + pn(0.25 * ar) + ' ' + pn(0.15 * ar) + ' M' + pn(ax + 0.8 * ar) + ' ' + pn(ay + 0.55 * ar) + ' l' + pn(0.2 * ar) + ' ' + pn(0.2 * ar) + '" stroke="' + P.dark + '" stroke-width="2" opacity="0.5"/>'; }],
      'crest:plume': ['crest', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax) + ' ' + pn(ay - 0.9 * ar) + ' C' + pn(ax - 0.2 * ar) + ' ' + pn(ay - 1.75 * ar) + ' ' + pn(ax + 0.25 * ar) + ' ' + pn(ay - 1.9 * ar) + ' ' + pn(ax + 0.2 * ar) + ' ' + pn(ay - 1.35 * ar) + ' C' + pn(ax + 0.5 * ar) + ' ' + pn(ay - 1.7 * ar) + ' ' + pn(ax + 0.75 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax + 0.4 * ar) + ' ' + pn(ay - 1.05 * ar) + ' Z" fill="' + P.accent + '"/>'; }],
      'crest:small': ['crest', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.1 * ar) + ' ' + pn(ay - 0.9 * ar) + ' L' + pn(ax) + ' ' + pn(ay - 1.35 * ar) + ' L' + pn(ax + 0.15 * ar) + ' ' + pn(ay - 0.9 * ar) + ' Z" fill="' + P.accent + '"/>'; }],
      'crest:casque': ['crest', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.35 * ar) + ' ' + pn(ay - 0.8 * ar) + ' L' + pn(ax) + ' ' + pn(ay - 1.65 * ar) + ' L' + pn(ax + 0.35 * ar) + ' ' + pn(ay - 0.8 * ar) + ' Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5"/>'; }],
      'crest:tuft': ['crest', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax) + ' ' + pn(ay - 0.9 * ar) + ' l' + pn(-0.2 * ar) + ' ' + pn(-0.45 * ar) + ' M' + pn(ax) + ' ' + pn(ay - 0.9 * ar) + ' l' + pn(0.05 * ar) + ' ' + pn(-0.55 * ar) + ' M' + pn(ax) + ' ' + pn(ay - 0.9 * ar) + ' l' + pn(0.3 * ar) + ' ' + pn(-0.4 * ar) + '" stroke="' + P.dark + '" stroke-width="3" fill="none" stroke-linecap="round"/>'; }],
      'tuft:head': ['tuft', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.12 * ar) + ' ' + pn(ay - 0.9 * ar) + ' l' + pn(-0.1 * ar) + ' ' + pn(-0.3 * ar) + ' M' + pn(ax) + ' ' + pn(ay - 0.92 * ar) + ' l' + pn(0.02 * ar) + ' ' + pn(-0.36 * ar) + ' M' + pn(ax + 0.12 * ar) + ' ' + pn(ay - 0.9 * ar) + ' l' + pn(0.12 * ar) + ' ' + pn(-0.28 * ar) + '" stroke="' + P.accent + '" stroke-width="4" fill="none" stroke-linecap="round"/>'; }],
      'fin:dorsal': ['fin', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.1 * ar) + ' ' + pn(ay - 1.0 * ar) + ' C' + pn(ax) + ' ' + pn(ay - 1.55 * ar) + ' ' + pn(ax + 0.35 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax + 0.3 * ar) + ' ' + pn(ay - 0.9 * ar) + ' Z" fill="' + P.dark + '"/>'; }],
      'frill:feather': ['frill', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.85 * ar) + ' ' + pn(ay - 0.2 * ar) + ' C' + pn(ax - 1.5 * ar) + ' ' + pn(ay - 0.8 * ar) + ' ' + pn(ax - 1.6 * ar) + ' ' + pn(ay + 0.4 * ar) + ' ' + pn(ax - 0.9 * ar) + ' ' + pn(ay + 0.45 * ar) + ' Z" fill="' + P.accent + '" opacity="0.85"/>' +
          '<path d="M' + pn(ax + 0.85 * ar) + ' ' + pn(ay - 0.2 * ar) + ' C' + pn(ax + 1.5 * ar) + ' ' + pn(ay - 0.8 * ar) + ' ' + pn(ax + 1.6 * ar) + ' ' + pn(ay + 0.4 * ar) + ' ' + pn(ax + 0.9 * ar) + ' ' + pn(ay + 0.45 * ar) + ' Z" fill="' + P.accent + '" opacity="0.85"/>' +
          '<path d="M' + pn(ax - 1.05 * ar) + ' ' + pn(ay) + ' l' + pn(-0.25 * ar) + ' ' + pn(-0.2 * ar) + ' M' + pn(ax - 1.05 * ar) + ' ' + pn(ay + 0.15 * ar) + ' l' + pn(-0.25 * ar) + ' ' + pn(0.05 * ar) + ' M' + pn(ax + 1.05 * ar) + ' ' + pn(ay) + ' l' + pn(0.25 * ar) + ' ' + pn(-0.2 * ar) + ' M' + pn(ax + 1.05 * ar) + ' ' + pn(ay + 0.15 * ar) + ' l' + pn(0.25 * ar) + ' ' + pn(0.05 * ar) + '" stroke="' + P.dark + '" stroke-width="2" opacity="0.5"/>'; }],
      'frill': ['frill', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.75 * ar) + ' ' + pn(ay + 0.05 * ar) + ' L' + pn(ax - 1.4 * ar) + ' ' + pn(ay - 0.4 * ar) + ' L' + pn(ax - 1.3 * ar) + ' ' + pn(ay + 0.05 * ar) + ' L' + pn(ax - 1.5 * ar) + ' ' + pn(ay + 0.45 * ar) + ' Z" fill="' + P.glow + '" stroke="' + P.dark + '" stroke-width="1.5"/>' +
          '<path d="M' + pn(ax + 0.75 * ar) + ' ' + pn(ay + 0.05 * ar) + ' L' + pn(ax + 1.4 * ar) + ' ' + pn(ay - 0.4 * ar) + ' L' + pn(ax + 1.3 * ar) + ' ' + pn(ay + 0.05 * ar) + ' L' + pn(ax + 1.5 * ar) + ' ' + pn(ay + 0.45 * ar) + ' Z" fill="' + P.glow + '" stroke="' + P.dark + '" stroke-width="1.5"/>'; }],
      'arms': ['arm', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.9 * ar) + ' ' + pn(ay - 0.1 * ar) + ' C' + pn(ax - 1.5 * ar) + ' ' + pn(ay + 0.4 * ar) + ' ' + pn(ax - 1.45 * ar) + ' ' + pn(ay + 1.25 * ar) + ' ' + pn(ax - 1.05 * ar) + ' ' + pn(ay + 1.4 * ar) + ' M' + pn(ax + 0.9 * ar) + ' ' + pn(ay - 0.1 * ar) + ' C' + pn(ax + 1.5 * ar) + ' ' + pn(ay + 0.4 * ar) + ' ' + pn(ax + 1.45 * ar) + ' ' + pn(ay + 1.25 * ar) + ' ' + pn(ax + 1.05 * ar) + ' ' + pn(ay + 1.4 * ar) + '" stroke="' + P.base + '" stroke-width="' + pn(0.3 * ar) + '" fill="none" stroke-linecap="round"/>'; }],
      'claws:raptor': ['claw', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.9 * ar) + ' ' + pn(ay + 0.7 * ar) + ' L' + pn(ax - 1.35 * ar) + ' ' + pn(ay + 0.15 * ar) + ' L' + pn(ax - 0.95 * ar) + ' ' + pn(ay - 0.15 * ar) + ' M' + pn(ax + 0.9 * ar) + ' ' + pn(ay + 0.7 * ar) + ' L' + pn(ax + 1.35 * ar) + ' ' + pn(ay + 0.15 * ar) + ' L' + pn(ax + 0.95 * ar) + ' ' + pn(ay - 0.15 * ar) + '" stroke="' + P.dark + '" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'; }],
      'claws:three': ['claw', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar, x = ax - 1.05 * ar, y = ay + 1.4 * ar, x2 = ax + 1.05 * ar;
        return '<path d="M' + pn(x - 6) + ' ' + pn(y) + ' l-4 6 M' + pn(x) + ' ' + pn(y) + ' l-1 7 M' + pn(x + 6) + ' ' + pn(y) + ' l2 7 M' + pn(x2 + 6) + ' ' + pn(y) + ' l4 6 M' + pn(x2) + ' ' + pn(y) + ' l1 7 M' + pn(x2 - 6) + ' ' + pn(y) + ' l-2 7" stroke="' + P.white + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>'; }],
      'stinger': ['stinger', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.15 * ar) + ' ' + pn(ay + 1.0 * ar) + ' L' + pn(ax) + ' ' + pn(ay + 1.45 * ar) + ' L' + pn(ax + 0.15 * ar) + ' ' + pn(ay + 1.0 * ar) + ' Z" fill="' + P.ink + '"/>'; }],
      'sail': ['sail', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax) + ' ' + pn(ay - 0.85 * ar) + ' C' + pn(ax + 0.4 * ar) + ' ' + pn(ay - 1.9 * ar) + ' ' + pn(ax + 1.5 * ar) + ' ' + pn(ay - 1.75 * ar) + ' ' + pn(ax + 1.25 * ar) + ' ' + pn(ay - 0.6 * ar) + ' Z" fill="' + P.wingFill + '" stroke="' + P.dark + '" stroke-width="2" stroke-linejoin="round"/>' +
          '<path d="M' + pn(ax) + ' ' + pn(ay - 0.85 * ar) + ' L' + pn(ax) + ' ' + pn(ay - 1.6 * ar) + '" stroke="' + P.dark + '" stroke-width="2.5"/>'; }],
      'coral': ['coral', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.4 * ar) + ' ' + pn(ay - 0.8 * ar) + ' l' + pn(-0.15 * ar) + ' ' + pn(-0.5 * ar) + ' M' + pn(ax - 0.4 * ar) + ' ' + pn(ay - 0.8 * ar) + ' l' + pn(-0.5 * ar) + ' ' + pn(-0.25 * ar) + ' M' + pn(ax) + ' ' + pn(ay - 0.95 * ar) + ' l0 ' + pn(-0.6 * ar) + ' M' + pn(ax) + ' ' + pn(ay - 0.95 * ar) + ' l' + pn(0.4 * ar) + ' ' + pn(-0.35 * ar) + ' M' + pn(ax + 0.4 * ar) + ' ' + pn(ay - 0.8 * ar) + ' l' + pn(0.15 * ar) + ' ' + pn(-0.5 * ar) + ' M' + pn(ax + 0.4 * ar) + ' ' + pn(ay - 0.8 * ar) + ' l' + pn(0.5 * ar) + ' ' + pn(-0.25 * ar) + '" stroke="' + P.accent + '" stroke-width="5" fill="none" stroke-linecap="round"/>' +
          '<circle cx="' + pn(ax - 0.55 * ar) + '" cy="' + pn(ay - 1.3 * ar) + '" r="3" fill="' + P.glow + '"/><circle cx="' + pn(ax) + '" cy="' + pn(ay - 1.55 * ar) + '" r="3" fill="' + P.glow + '"/><circle cx="' + pn(ax + 0.55 * ar) + '" cy="' + pn(ay - 1.3 * ar) + '" r="3" fill="' + P.glow + '"/>'; }],
      'sprout': ['sprout', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax) + ' ' + pn(ay - 0.9 * ar) + ' C' + pn(ax - 0.05 * ar) + ' ' + pn(ay - 1.4 * ar) + ' ' + pn(ax - 0.3 * ar) + ' ' + pn(ay - 1.55 * ar) + ' ' + pn(ax - 0.5 * ar) + ' ' + pn(ay - 1.45 * ar) + '" stroke="' + P.accent + '" stroke-width="5" fill="none" stroke-linecap="round"/>' +
          '<path d="M' + pn(ax - 0.5 * ar) + ' ' + pn(ay - 1.45 * ar) + ' C' + pn(ax - 0.9 * ar) + ' ' + pn(ay - 1.8 * ar) + ' ' + pn(ax - 1.05 * ar) + ' ' + pn(ay - 1.5 * ar) + ' ' + pn(ax - 0.55 * ar) + ' ' + pn(ay - 1.3 * ar) + ' Z" fill="' + P.accent + '"/>' +
          '<path d="M' + pn(ax - 0.2 * ar) + ' ' + pn(ay - 1.4 * ar) + ' C' + pn(ax + 0.1 * ar) + ' ' + pn(ay - 1.8 * ar) + ' ' + pn(ax + 0.45 * ar) + ' ' + pn(ay - 1.65 * ar) + ' ' + pn(ax + 0.05 * ar) + ' ' + pn(ay - 1.35 * ar) + ' Z" fill="' + P.light + '"/>'; }],
      'flower:seat': ['flower', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar, cx = ax, cy = Math.min(ay + ar, 128), s = '';
        for (var i = 0; i < 5; i += 1) { var a = (-90 + i * 72) * Math.PI / 180; s += '<circle cx="' + pn(cx + 0.42 * ar * Math.cos(a)) + '" cy="' + pn(cy + 0.42 * ar * Math.sin(a)) + '" r="' + pn(0.26 * ar) + '" fill="' + (i % 2 ? P.glow : P.accent) + '"/>'; }
        return s + '<circle cx="' + pn(cx) + '" cy="' + pn(cy) + '" r="' + pn(0.22 * ar) + '" fill="' + P.white + '"/>'; }],
      'swirl': ['swirl', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.15 * ar) + ' ' + pn(ay) + ' a' + pn(0.15 * ar) + ' ' + pn(0.15 * ar) + ' 0 1 1 ' + pn(0.3 * ar) + ' 0 a' + pn(0.3 * ar) + ' ' + pn(0.3 * ar) + ' 0 1 1 ' + pn(-0.6 * ar) + ' 0 a' + pn(0.45 * ar) + ' ' + pn(0.45 * ar) + ' 0 1 1 ' + pn(0.9 * ar) + ' 0" stroke="' + P.light + '" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.8"/>'; }],
      'wingcover': ['wingcover', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx) + ' ' + pn(by - 0.9 * bry) + ' C' + pn(bx - 0.9 * brx) + ' ' + pn(by - 0.8 * bry) + ' ' + pn(bx - 1.05 * brx) + ' ' + pn(by + 0.2 * bry) + ' ' + pn(bx - 0.7 * brx) + ' ' + pn(by + 0.9 * bry) + ' C' + pn(bx - 0.3 * brx) + ' ' + pn(by + 1.15 * bry) + ' ' + pn(bx - 0.05 * brx) + ' ' + pn(by + 1.15 * bry) + ' ' + pn(bx) + ' ' + pn(by + 1.15 * bry) + ' Z" fill="' + P.dark + '" opacity="0.85"/>' +
          '<path d="M' + pn(bx) + ' ' + pn(by - 0.9 * bry) + ' C' + pn(bx + 0.9 * brx) + ' ' + pn(by - 0.8 * bry) + ' ' + pn(bx + 1.05 * brx) + ' ' + pn(by + 0.2 * bry) + ' ' + pn(bx + 0.7 * brx) + ' ' + pn(by + 0.9 * bry) + ' C' + pn(bx + 0.3 * brx) + ' ' + pn(by + 1.15 * bry) + ' ' + pn(bx + 0.05 * brx) + ' ' + pn(by + 1.15 * bry) + ' ' + pn(bx) + ' ' + pn(by + 1.15 * bry) + ' Z" fill="' + P.dark + '" opacity="0.85"/>' +
          '<path d="M' + pn(bx) + ' ' + pn(by - 0.9 * bry) + ' L' + pn(bx) + ' ' + pn(by + 1.1 * bry) + '" stroke="' + P.ink + '" stroke-width="3" opacity="0.6"/>'; }],
      'legs:stub': ['legs', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry, y = by + 0.95 * bry;
        return '<ellipse cx="' + pn(bx - 0.9 * brx) + '" cy="' + pn(y) + '" rx="' + pn(0.35 * brx) + '" ry="' + pn(0.22 * bry) + '" fill="' + P.dark + '"/><ellipse cx="' + pn(bx + 0.9 * brx) + '" cy="' + pn(y) + '" rx="' + pn(0.35 * brx) + '" ry="' + pn(0.22 * bry) + '" fill="' + P.dark + '"/>' +
          '<ellipse cx="' + pn(bx - 0.45 * brx) + '" cy="' + pn(y + 0.12 * bry) + '" rx="' + pn(0.3 * brx) + '" ry="' + pn(0.2 * bry) + '" fill="' + P.dark + '"/><ellipse cx="' + pn(bx + 0.45 * brx) + '" cy="' + pn(y + 0.12 * bry) + '" rx="' + pn(0.3 * brx) + '" ry="' + pn(0.2 * bry) + '" fill="' + P.dark + '"/>'; }],
      'legs:flipper': ['flipper', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx - 0.75 * brx) + ' ' + pn(by + 0.3 * bry) + ' C' + pn(bx - 1.7 * brx) + ' ' + pn(by + 0.1 * bry) + ' ' + pn(bx - 1.8 * brx) + ' ' + pn(by + 0.7 * bry) + ' ' + pn(bx - 0.8 * brx) + ' ' + pn(by + 0.7 * bry) + ' Z" fill="' + P.accent + '"/>' +
          '<path d="M' + pn(bx + 0.75 * brx) + ' ' + pn(by + 0.3 * bry) + ' C' + pn(bx + 1.7 * brx) + ' ' + pn(by + 0.1 * bry) + ' ' + pn(bx + 1.8 * brx) + ' ' + pn(by + 0.7 * bry) + ' ' + pn(bx + 0.8 * brx) + ' ' + pn(by + 0.7 * bry) + ' Z" fill="' + P.accent + '"/>'; }],
      'legs:long': ['legs', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry, ly = Math.min(by + bry - 8, 126);
        return '<rect x="' + pn(bx - 0.35 * brx - 4) + '" y="' + pn(ly) + '" width="8" height="16" rx="4" fill="' + P.dark + '"/><rect x="' + pn(bx + 0.35 * brx - 4) + '" y="' + pn(ly) + '" width="8" height="16" rx="4" fill="' + P.dark + '"/>' +
          '<ellipse cx="' + pn(bx - 0.35 * brx) + '" cy="' + pn(ly + 16) + '" rx="11" ry="5" fill="' + P.accent + '"/><ellipse cx="' + pn(bx + 0.35 * brx) + '" cy="' + pn(ly + 16) + '" rx="11" ry="5" fill="' + P.accent + '"/>'; }],
      'legs:jump': ['legs', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx - 0.8 * brx) + ' ' + pn(by + 0.1 * bry) + ' L' + pn(bx - 1.6 * brx) + ' ' + pn(by + 0.5 * bry) + ' L' + pn(bx - 1.1 * brx) + ' ' + pn(by + 0.95 * bry) + ' M' + pn(bx + 0.8 * brx) + ' ' + pn(by + 0.1 * bry) + ' L' + pn(bx + 1.6 * brx) + ' ' + pn(by + 0.5 * bry) + ' L' + pn(bx + 1.1 * brx) + ' ' + pn(by + 0.95 * bry) + '" stroke="' + P.dark + '" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'; }],
      'legs:skate': ['legs', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.6 * ar) + ' ' + pn(ay + 0.8 * ar) + ' l' + pn(-0.25 * ar) + ' ' + pn(0.5 * ar) + ' M' + pn(ax - 0.2 * ar) + ' ' + pn(ay + 0.9 * ar) + ' l' + pn(-0.1 * ar) + ' ' + pn(0.45 * ar) + ' M' + pn(ax + 0.2 * ar) + ' ' + pn(ay + 0.9 * ar) + ' l' + pn(0.1 * ar) + ' ' + pn(0.45 * ar) + ' M' + pn(ax + 0.6 * ar) + ' ' + pn(ay + 0.8 * ar) + ' l' + pn(0.25 * ar) + ' ' + pn(0.5 * ar) + '" stroke="' + P.dark + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
          '<circle cx="' + pn(ax - 0.85 * ar) + '" cy="' + pn(ay + 1.32 * ar) + '" r="3.5" fill="' + P.accent + '"/><circle cx="' + pn(ax - 0.3 * ar) + '" cy="' + pn(ay + 1.37 * ar) + '" r="3.5" fill="' + P.accent + '"/><circle cx="' + pn(ax + 0.3 * ar) + '" cy="' + pn(ay + 1.37 * ar) + '" r="3.5" fill="' + P.accent + '"/><circle cx="' + pn(ax + 0.85 * ar) + '" cy="' + pn(ay + 1.32 * ar) + '" r="3.5" fill="' + P.accent + '"/>'; }],
      'feet:big': ['feet', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry, y = by + 0.9 * bry;
        return '<ellipse cx="' + pn(bx - 0.45 * brx) + '" cy="' + pn(y) + '" rx="' + pn(0.32 * brx) + '" ry="' + pn(0.16 * bry) + '" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5"/>' +
          '<ellipse cx="' + pn(bx + 0.45 * brx) + '" cy="' + pn(y) + '" rx="' + pn(0.32 * brx) + '" ry="' + pn(0.16 * bry) + '" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5"/>'; }],
      'feet:web': ['feet', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry, y = Math.min(by + bry - 4, 132);
        return '<path d="M' + pn(bx - 0.35 * brx) + ' ' + pn(y) + ' l' + pn(-0.32 * brx) + ' ' + pn(0.16 * bry) + ' l' + pn(0.34 * brx) + ' ' + pn(0.02 * bry) + ' l' + pn(0.1 * brx) + ' ' + pn(0.1 * bry) + ' l' + pn(0.1 * brx) + ' ' + pn(-0.1 * bry) + ' l' + pn(0.32 * brx) + ' ' + pn(0.04 * bry) + ' Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5" stroke-linejoin="round"/>' +
          '<path d="M' + pn(bx + 0.35 * brx) + ' ' + pn(y) + ' l' + pn(-0.32 * brx) + ' ' + pn(0.16 * bry) + ' l' + pn(0.34 * brx) + ' ' + pn(0.02 * bry) + ' l' + pn(0.1 * brx) + ' ' + pn(0.1 * bry) + ' l' + pn(0.1 * brx) + ' ' + pn(-0.1 * bry) + ' l' + pn(0.32 * brx) + ' ' + pn(0.04 * bry) + ' Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5" stroke-linejoin="round"/>'; }],
      'toes:pads': ['toes', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry, y = by + bry - 2;
        return '<circle cx="' + pn(bx - 0.55 * brx) + '" cy="' + pn(y) + '" r="4.5" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5"/><circle cx="' + pn(bx - 0.35 * brx) + '" cy="' + pn(y + 2) + '" r="4.5" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5"/>' +
          '<circle cx="' + pn(bx + 0.35 * brx) + '" cy="' + pn(y + 2) + '" r="4.5" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5"/><circle cx="' + pn(bx + 0.55 * brx) + '" cy="' + pn(y) + '" r="4.5" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1.5"/>'; }],
      'belly:white': ['belly', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<ellipse cx="' + pn(bx) + '" cy="' + pn(by + 0.35 * bry) + '" rx="' + pn(0.55 * brx) + '" ry="' + pn(0.85 * bry) + '" fill="' + P.white + '" opacity="0.92"/>'; }],
      'belly:patch': ['belly', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<ellipse cx="' + pn(bx) + '" cy="' + pn(by + 0.35 * bry) + '" rx="' + pn(0.5 * brx) + '" ry="' + pn(0.6 * bry) + '" fill="' + P.light + '" opacity="0.7"/>'; }],
      'patch': ['patch', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<rect x="' + pn(bx - 0.75 * brx) + '" y="' + pn(by - 0.35 * bry) + '" width="' + pn(0.5 * brx) + '" height="' + pn(0.5 * bry) + '" rx="' + pn(0.1 * brx) + '" fill="' + P.white + '" opacity="0.55"/>' +
          '<path d="M' + pn(bx - 0.65 * brx) + ' ' + pn(by - 0.2 * bry) + ' l' + pn(0.3 * brx) + ' ' + pn(0.2 * bry) + ' M' + pn(bx - 0.35 * brx) + ' ' + pn(by - 0.2 * bry) + ' l' + pn(-0.3 * brx) + ' ' + pn(0.2 * bry) + '" stroke="' + P.dark + '" stroke-width="2" opacity="0.6"/>'; }],
      'scales': ['scales', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry, s = '';
        for (var r = 0; r < 4; r += 1) for (var c = 0; c < 4; c += 1) {
          var x = bx + (-0.8 + c * 0.4 + (r % 2 ? 0.2 : 0)) * brx, y = by + (-0.6 + r * 0.4) * bry;
          s += '<path d="M' + pn(x) + ' ' + pn(y) + ' q' + pn(0.15 * brx) + ' ' + pn(0.22 * bry) + ' ' + pn(0.3 * brx) + ' 0" stroke="' + P.dark + '" stroke-width="2.5" fill="none" opacity="0.7"/>';
        }
        return s; }],
      'bands': ['bands', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx - 0.9 * brx) + ' ' + pn(by - 0.3 * bry) + ' Q' + pn(bx) + ' ' + pn(by - 0.55 * bry) + ' ' + pn(bx + 0.9 * brx) + ' ' + pn(by - 0.3 * bry) + ' M' + pn(bx - 0.92 * brx) + ' ' + pn(by - 0.02 * bry) + ' Q' + pn(bx) + ' ' + pn(by - 0.27 * bry) + ' ' + pn(bx + 0.92 * brx) + ' ' + pn(by - 0.02 * bry) + ' M' + pn(bx - 0.9 * brx) + ' ' + pn(by + 0.26 * bry) + ' Q' + pn(bx) + ' ' + pn(by + 0.01 * bry) + ' ' + pn(bx + 0.9 * brx) + ' ' + pn(by + 0.26 * bry) + '" stroke="' + P.dark + '" stroke-width="4" fill="none" opacity="0.6"/>'; }],
      'hump': ['hump', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<path d="M' + pn(bx - 0.7 * brx) + ' ' + pn(by - 0.35 * bry) + ' C' + pn(bx - 0.3 * brx) + ' ' + pn(by - 1.2 * bry) + ' ' + pn(bx + 0.5 * brx) + ' ' + pn(by - 1.2 * bry) + ' ' + pn(bx + 0.75 * brx) + ' ' + pn(by - 0.3 * bry) + ' Z" fill="' + P.dark + '" opacity="0.85"/>'; }],
      'fluff:chest': ['fluff', function (P) { var bx = P.bx, by = P.by, brx = P.brx, bry = P.bry;
        return '<circle cx="' + pn(bx) + '" cy="' + pn(by + 0.2 * bry) + '" r="' + pn(0.35 * brx) + '" fill="' + P.light + '" opacity="0.85"/><circle cx="' + pn(bx - 0.3 * brx) + '" cy="' + pn(by + 0.08 * bry) + '" r="' + pn(0.28 * brx) + '" fill="' + P.light + '" opacity="0.85"/><circle cx="' + pn(bx + 0.3 * brx) + '" cy="' + pn(by + 0.08 * bry) + '" r="' + pn(0.28 * brx) + '" fill="' + P.light + '" opacity="0.85"/>'; }],
      'hat:crown': ['hat', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.55 * ar) + ' ' + pn(ay - 0.95 * ar) + ' L' + pn(ax - 0.5 * ar) + ' ' + pn(ay - 1.55 * ar) + ' L' + pn(ax - 0.2 * ar) + ' ' + pn(ay - 1.25 * ar) + ' L' + pn(ax) + ' ' + pn(ay - 1.75 * ar) + ' L' + pn(ax + 0.2 * ar) + ' ' + pn(ay - 1.25 * ar) + ' L' + pn(ax + 0.5 * ar) + ' ' + pn(ay - 1.55 * ar) + ' L' + pn(ax + 0.55 * ar) + ' ' + pn(ay - 0.95 * ar) + ' Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="2" stroke-linejoin="round"/>'; }],
      'hat:star': ['hat', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax) + ' ' + pn(ay - 1.5 * ar) + ' l' + pn(0.15 * ar) + ' ' + pn(0.35 * ar) + ' ' + pn(0.38 * ar) + ' ' + pn(0.05 * ar) + ' -' + pn(0.28 * ar) + ' ' + pn(0.26 * ar) + ' ' + pn(0.08 * ar) + ' ' + pn(0.38 * ar) + ' -' + pn(0.33 * ar) + ' -' + pn(0.2 * ar) + ' -' + pn(0.33 * ar) + ' ' + pn(0.2 * ar) + ' ' + pn(0.08 * ar) + ' -' + pn(0.38 * ar) + ' -' + pn(0.28 * ar) + ' -' + pn(0.26 * ar) + ' ' + pn(0.38 * ar) + ' -' + pn(0.05 * ar) + ' Z" fill="' + P.glow + '" stroke="' + P.dark + '" stroke-width="1.5"/>'; }],
      'nose:big': ['nose', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.44 * ar) + '" rx="' + pn(0.18 * ar) + '" ry="' + pn(0.12 * ar) + '" fill="' + P.ink + '"/><circle cx="' + pn(ax - 0.05 * ar) + '" cy="' + pn(ay + 0.4 * ar) + '" r="' + pn(0.04 * ar) + '" fill="' + P.white + '" opacity="0.7"/>'; }],
      'nose:pink': ['nose', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.46 * ar) + '" rx="' + pn(0.14 * ar) + '" ry="' + pn(0.1 * ar) + '" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="1"/>'; }],
      'smile:big': ['smile', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.35 * ar) + ' ' + pn(ay + 0.42 * ar) + ' Q' + pn(ax) + ' ' + pn(ay + 0.85 * ar) + ' ' + pn(ax + 0.35 * ar) + ' ' + pn(ay + 0.42 * ar) + '" stroke="' + P.ink + '" stroke-width="4" fill="none" stroke-linecap="round"/>'; }],
      'eyes:big': ['eyes', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar, x = 0.5 * ar, r = 0.42 * ar, s = '';
        s += '<circle cx="' + pn(ax - x) + '" cy="' + pn(ay - 0.05 * ar) + '" r="' + pn(r) + '" fill="' + P.white + '"/><circle cx="' + pn(ax - x) + '" cy="' + pn(ay - 0.02 * ar) + '" r="' + pn(0.22 * ar) + '" fill="' + P.ink + '"/><circle cx="' + pn(ax - x - 0.08 * ar) + '" cy="' + pn(ay - 0.12 * ar) + '" r="' + pn(0.07 * ar) + '" fill="' + P.white + '"/>';
        s += '<circle cx="' + pn(ax + x) + '" cy="' + pn(ay - 0.05 * ar) + '" r="' + pn(r) + '" fill="' + P.white + '"/><circle cx="' + pn(ax + x) + '" cy="' + pn(ay - 0.02 * ar) + '" r="' + pn(0.22 * ar) + '" fill="' + P.ink + '"/><circle cx="' + pn(ax + x - 0.08 * ar) + '" cy="' + pn(ay - 0.12 * ar) + '" r="' + pn(0.07 * ar) + '" fill="' + P.white + '"/>';
        return s; }],
      'eyes:turret': ['eyes', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar, x = 0.78 * ar, r = 0.36 * ar;
        return '<circle cx="' + pn(ax - x) + '" cy="' + pn(ay - 0.1 * ar) + '" r="' + pn(r) + '" fill="' + P.light + '" stroke="' + P.dark + '" stroke-width="2"/><circle cx="' + pn(ax - x) + '" cy="' + pn(ay - 0.1 * ar) + '" r="' + pn(0.16 * ar) + '" fill="' + P.ink + '"/><circle cx="' + pn(ax - x - 0.06 * ar) + '" cy="' + pn(ay - 0.18 * ar) + '" r="' + pn(0.05 * ar) + '" fill="' + P.white + '"/>' +
          '<circle cx="' + pn(ax + x) + '" cy="' + pn(ay - 0.1 * ar) + '" r="' + pn(r) + '" fill="' + P.light + '" stroke="' + P.dark + '" stroke-width="2"/><circle cx="' + pn(ax + x) + '" cy="' + pn(ay - 0.1 * ar) + '" r="' + pn(0.16 * ar) + '" fill="' + P.ink + '"/><circle cx="' + pn(ax + x - 0.06 * ar) + '" cy="' + pn(ay - 0.18 * ar) + '" r="' + pn(0.05 * ar) + '" fill="' + P.white + '"/>'; }],
      'beard': ['beard', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.3 * ar) + ' ' + pn(ay + 0.6 * ar) + ' L' + pn(ax - 0.22 * ar) + ' ' + pn(ay + 1.15 * ar) + ' L' + pn(ax) + ' ' + pn(ay + 0.95 * ar) + ' L' + pn(ax + 0.22 * ar) + ' ' + pn(ay + 1.15 * ar) + ' L' + pn(ax + 0.3 * ar) + ' ' + pn(ay + 0.6 * ar) + ' Z" fill="' + P.light + '"/>'; }],
      'tongue': ['tongue', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<path d="M' + pn(ax - 0.1 * ar) + ' ' + pn(ay + 0.82 * ar) + ' Q' + pn(ax) + ' ' + pn(ay + 1.05 * ar) + ' ' + pn(ax + 0.1 * ar) + ' ' + pn(ay + 0.82 * ar) + ' Z" fill="' + P.accent + '"/>'; }],
      'bill:duck': ['bill', function (P) { var ax = P.ax, ay = P.ay, ar = P.ar;
        return '<ellipse cx="' + pn(ax) + '" cy="' + pn(ay + 0.62 * ar) + '" rx="' + pn(0.46 * ar) + '" ry="' + pn(0.2 * ar) + '" fill="' + P.dark + '" stroke="' + P.ink + '" stroke-width="1.5"/>'; }]
    };

    // Body plans: a = [ax, ay, ar, bx, by, brx, bry]; draw returns {back, body, mid, face} with parts.
    var PET_PLANS = {
      round: { a: [80, 98, 42, 80, 98, 42, 42], parts: ['body'], draw: function (P, h) { return {
        body: [['body', '<ellipse cx="80" cy="98" rx="42" ry="40" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="112" rx="24" ry="22" fill="' + P.light + '" opacity="0.62"/><ellipse cx="58" cy="136" rx="12" ry="7" fill="' + P.dark + '"/><ellipse cx="102" cy="136" rx="12" ry="7" fill="' + P.dark + '"/>']],
        face: petFace(P, h) }; } },
      blob: { a: [80, 100, 38, 80, 100, 38, 36], parts: ['body'], draw: function (P, h) { return {
        body: [['body', '<ellipse cx="80" cy="100" rx="38" ry="36" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="112" rx="20" ry="18" fill="' + P.light + '" opacity="0.6"/><ellipse cx="58" cy="134" rx="11" ry="6" fill="' + P.dark + '"/><ellipse cx="102" cy="134" rx="11" ry="6" fill="' + P.dark + '"/>']],
        face: petFace(P, h) }; } },
      quad: { a: [80, 66, 28, 80, 106, 45, 27], parts: ['body', 'head', 'legs'], draw: function (P, h) { return {
        body: [['body', '<ellipse cx="80" cy="106" rx="45" ry="27" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="114" rx="26" ry="14" fill="' + P.light + '" opacity="0.5"/>'],
          ['legs', '<rect x="38" y="116" width="15" height="24" rx="7" fill="' + P.dark + '"/><rect x="107" y="116" width="15" height="24" rx="7" fill="' + P.dark + '"/><rect x="55" y="121" width="16" height="21" rx="8" fill="' + P.dark + '"/><rect x="89" y="121" width="16" height="21" rx="8" fill="' + P.dark + '"/>'],
          ['head', '<circle cx="80" cy="66" r="28" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.02}) }; } },
      bird: { a: [80, 84, 30, 80, 98, 36, 40], parts: ['body', 'wing', 'feet'], draw: function (P, h) { return {
        body: [['body', '<ellipse cx="80" cy="98" rx="36" ry="40" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="110" rx="22" ry="22" fill="' + P.light + '" opacity="0.55"/>'],
          ['wing', '<path d="M46 88 C24 84 24 112 48 112 Z" fill="' + P.accent + '" opacity="0.9"/><path d="M114 88 C136 84 136 112 112 112 Z" fill="' + P.accent + '" opacity="0.9"/>'],
          ['feet', '<path d="M70 136 l-7 8 M70 136 l0 9 M70 136 l7 8 M90 136 l-7 8 M90 136 l0 9 M90 136 l7 8" stroke="' + P.accent + '" stroke-width="3.5" stroke-linecap="round" fill="none"/>']],
        face: petFace(P, h, {ey: -0.05, mouth: false}) }; } },
      fish: { a: [80, 88, 30, 80, 94, 42, 30], parts: ['body', 'tail', 'fin'], draw: function (P, h) { return {
        back: [['tail', '<path d="M116 94 C138 74 152 80 143 97 C154 114 138 120 116 102 Z" fill="' + P.accent + '"/>'],
          ['fin', '<path d="M66 58 C72 36 90 34 95 60 Z" fill="' + P.accent + '"/>']],
        body: [['body', '<path d="M38 96 C38 68 64 54 82 58 C108 62 124 78 122 96 C120 120 98 132 78 132 C54 132 38 120 38 96 Z" fill="' + P.bodyFill + '"/><path d="M46 108 C60 122 96 122 112 106 C98 118 62 118 46 108 Z" fill="' + P.light + '" opacity="0.6"/>']],
        face: petFace(P, h, {ax: 80, ay: 86, ar: 30, ey: 0.02, ex: 0.4}) }; } },
      bug: { a: [80, 62, 22, 80, 102, 26, 32], parts: ['body', 'head', 'legs'], draw: function (P, h) { return {
        back: [['legs', '<path d="M58 92 L34 82 M56 104 L30 104 M58 116 L36 128 M102 92 L126 82 M104 104 L130 104 M102 116 L124 128" stroke="' + P.dark + '" stroke-width="4" stroke-linecap="round" fill="none"/>']],
        body: [['body', '<ellipse cx="80" cy="102" rx="26" ry="32" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="112" rx="14" ry="18" fill="' + P.light + '" opacity="0.5"/>'],
          ['head', '<circle cx="80" cy="62" r="22" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.0, ex: 0.4, erx: 0.3, ery: 0.36}) }; } },
      marine: { a: [80, 84, 28, 80, 98, 34, 44], parts: ['body', 'flipper'], draw: function (P, h) { return {
        body: [['body', '<ellipse cx="80" cy="98" rx="34" ry="44" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="112" rx="19" ry="26" fill="' + P.light + '" opacity="0.62"/>'],
          ['flipper', '<path d="M46 96 C24 102 24 126 50 118 Z" fill="' + P.accent + '"/><path d="M114 96 C136 102 136 126 110 118 Z" fill="' + P.accent + '"/>']],
        face: petFace(P, h, {ey: 0.0, mouth: false}) }; } },
      longneck: { a: [80, 48, 19, 80, 116, 32, 22], parts: ['body', 'neck', 'head', 'legs'], draw: function (P, h) { return {
        body: [['neck', '<rect x="70" y="50" width="20" height="72" rx="10" fill="' + P.bodyFill + '"/>'],
          ['body', '<ellipse cx="80" cy="116" rx="32" ry="22" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="120" rx="18" ry="13" fill="' + P.light + '" opacity="0.55"/>'],
          ['legs', '<rect x="66" y="130" width="8" height="14" rx="4" fill="' + P.dark + '"/><rect x="86" y="130" width="8" height="14" rx="4" fill="' + P.dark + '"/>'],
          ['head', '<circle cx="80" cy="48" r="19" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.0, ex: 0.36, erx: 0.26, ery: 0.3, cheeks: false, mouth: false}) }; } },
      kanga: { a: [80, 56, 22, 80, 100, 28, 34], parts: ['body', 'head', 'feet', 'tail'], draw: function (P, h) { return {
        back: [['tail', '<path d="M104 116 C138 118 142 138 116 142 C128 132 120 126 102 124 Z" fill="' + P.dark + '"/>']],
        body: [['body', '<ellipse cx="80" cy="100" rx="28" ry="34" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="106" rx="16" ry="24" fill="' + P.light + '" opacity="0.6"/>'],
          ['feet', '<ellipse cx="58" cy="136" rx="16" ry="8" fill="' + P.dark + '"/><ellipse cx="102" cy="136" rx="16" ry="8" fill="' + P.dark + '"/>'],
          ['head', '<circle cx="80" cy="56" r="22" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.02, mouth: false}) }; } },
      shelled: { a: [80, 54, 22, 80, 100, 46, 38], parts: ['shell', 'head'], draw: function (P, h) { return {
        back: [['shell', '<path d="M22 122 C22 62 138 62 138 122 Z" fill="' + P.bodyFill + '" stroke="' + P.dark + '" stroke-width="4"/><path d="M52 116 C52 86 68 78 80 78 C92 78 108 86 108 116 Z" fill="' + P.accent + '" opacity="0.45"/><path d="M44 100 L60 84 M116 100 L100 84 M80 78 L80 116" stroke="' + P.dark + '" stroke-width="3" opacity="0.5" fill="none"/>']],
        body: [['head', '<circle cx="80" cy="54" r="22" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.0, mouth: false}) }; } },
      dragon: { a: [80, 84, 32, 80, 100, 44, 38], parts: ['body', 'wing', 'tail', 'crest'], draw: function (P, h) { return {
        back: [['wing', '<path d="M50 70 C10 18 6 82 52 94 Z" fill="' + P.wingFill + '" opacity="0.9"/><path d="M110 70 C150 18 154 82 108 94 Z" fill="' + P.wingFill + '" opacity="0.9"/>'],
          ['tail', '<path d="M126 108 C152 100 156 124 134 134" stroke="' + P.dark + '" stroke-width="9" fill="none" stroke-linecap="round"/>']],
        body: [['body', '<path d="M38 104 C38 66 66 50 84 54 C110 58 126 76 124 104 C122 128 98 136 78 136 C56 136 38 126 38 104 Z" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="112" rx="24" ry="20" fill="' + P.light + '" opacity="0.55"/>'],
          ['crest', '<path d="M62 46 L70 26 L80 38 L90 26 L98 46 Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="2" stroke-linejoin="round"/>']],
        face: petFace(P, h, {ey: 0.1, mouth: false}) }; } },
      serpent: { a: [80, 46, 22, 80, 100, 40, 40], parts: ['body', 'head'], draw: function (P, h) { return {
        body: [['body', '<path d="M80 68 C46 82 114 96 82 112 C64 122 44 128 30 126" stroke="' + P.bodyFill + '" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M80 68 C46 82 114 96 82 112 C64 122 44 128 30 126" stroke="' + P.light + '" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.55"/>'],
          ['head', '<circle cx="80" cy="46" r="22" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.04, mouth: false}) }; } },
      eel: { a: [80, 44, 22, 80, 96, 24, 44], parts: ['body', 'head', 'tail', 'fin'], draw: function (P, h) { return {
        back: [['body', '<path d="M80 48 C52 66 108 84 80 104 C66 116 68 132 82 140" stroke="' + P.bodyFill + '" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M80 48 C52 66 108 84 80 104 C66 116 68 132 82 140" stroke="' + P.light + '" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.5"/>'],
          ['fin', '<path d="M84 60 L104 56 L92 74 Z" fill="' + P.accent + '"/>'],
          ['tail', '<path d="M74 140 L62 152 L80 150 L98 152 L86 140 Z" fill="' + P.accent + '"/>']],
        body: [['head', '<circle cx="80" cy="44" r="22" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.04, mouth: false}) }; } },
      snail: { a: [58, 82, 18, 80, 124, 56, 16], parts: ['shell', 'foot', 'body', 'antennae'], draw: function (P, h) { return {
        back: [['shell', '<circle cx="96" cy="88" r="36" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="3"/><path d="M96 88 m-3 0 a3 3 0 1 1 6 0 a9 9 0 1 1 -16 0 a15 15 0 1 1 28 0 a21 21 0 1 1 -40 0" stroke="' + P.dark + '" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="82" cy="66" r="6" fill="' + P.light + '" opacity="0.8"/>']],
        body: [['foot', '<path d="M22 128 C22 112 48 106 80 106 C112 106 138 112 138 128 C138 142 114 146 80 146 C46 146 22 142 22 128 Z" fill="' + P.bodyFill + '"/>'],
          ['body', '<path d="M50 118 C46 96 54 78 68 72 C84 66 98 78 96 98 C94 108 88 114 80 116 Z" fill="' + P.bodyFill + '"/>'],
          ['antennae', '<path d="M56 76 L44 44 M68 70 L74 38" stroke="' + P.dark + '" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="43" cy="40" r="8" fill="' + P.white + '"/><circle cx="42" cy="41" r="4" fill="' + P.ink + '"/><circle cx="75" cy="34" r="8" fill="' + P.white + '"/><circle cx="76" cy="35" r="4" fill="' + P.ink + '"/>']],
        face: '<path d="M58 96 Q66 102 74 96" stroke="' + P.ink + '" stroke-width="2.5" fill="none" stroke-linecap="round"/><ellipse cx="84" cy="100" rx="4" ry="3" fill="' + P.accent + '" opacity="0.55"/>' }; } },
      ray: { a: [80, 80, 30, 80, 84, 50, 34], parts: ['body', 'wing', 'tail', 'spots'], draw: function (P, h) { return {
        back: [['tail', '<path d="M80 120 C84 136 72 146 60 152" stroke="' + P.dark + '" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="59" cy="153" r="4" fill="' + P.accent + '"/>']],
        body: [['body', '<path d="M80 42 C104 42 132 64 140 86 C144 102 122 106 100 110 L80 126 L60 110 C38 106 16 102 20 86 C28 64 56 42 80 42 Z" fill="' + P.bodyFill + '" stroke="' + P.dark + '" stroke-width="2"/><ellipse cx="80" cy="84" rx="28" ry="20" fill="' + P.light + '" opacity="0.55"/>'],
          ['wing', '<path d="M22 86 C10 90 8 104 26 100 Z" fill="' + P.accent + '"/><path d="M138 86 C150 90 152 104 134 100 Z" fill="' + P.accent + '"/>']],
        mid: [['spots', '<circle cx="58" cy="72" r="4" fill="' + P.white + '" opacity="0.8"/><circle cx="102" cy="72" r="4" fill="' + P.white + '" opacity="0.8"/><circle cx="66" cy="104" r="3.5" fill="' + P.white + '" opacity="0.7"/><circle cx="94" cy="104" r="3.5" fill="' + P.white + '" opacity="0.7"/>']],
        face: petFace(P, h, {ey: 0.0, ex: 0.38}) }; } },
      jelly: { a: [80, 80, 30, 80, 82, 44, 34], parts: ['bell', 'tentacles'], draw: function (P, h) { return {
        back: [['tentacles', '<path d="M56 100 C50 112 62 122 56 136 M68 102 C64 116 74 126 68 140 M80 104 L80 142 M92 102 C96 116 86 126 92 140 M104 100 C110 112 98 122 104 136" stroke="' + P.accent + '" stroke-width="4.5" fill="none" stroke-linecap="round"/>']],
        body: [['bell', '<path d="M32 88 C32 44 128 44 128 88 C128 100 106 104 80 104 C54 104 32 100 32 88 Z" fill="' + P.bodyFill + '" stroke="' + P.dark + '" stroke-width="2"/><path d="M48 80 C56 60 104 60 112 80" stroke="' + P.light + '" stroke-width="5" fill="none" opacity="0.6" stroke-linecap="round"/><ellipse cx="80" cy="94" rx="20" ry="8" fill="' + P.light + '" opacity="0.5"/>']],
        face: petFace(P, h, {ey: 0.0}) }; } },
      krill: { a: [52, 64, 20, 84, 96, 34, 30], parts: ['body', 'head', 'antennae', 'tail', 'legs'], draw: function (P, h) { return {
        back: [['antennae', '<path d="M42 52 C30 34 20 32 12 38 M48 48 C40 28 30 22 22 20" stroke="' + P.dark + '" stroke-width="3" fill="none" stroke-linecap="round"/>'],
          ['tail', '<path d="M104 122 L126 114 L122 132 L134 140 L106 136 Z" fill="' + P.accent + '"/>'],
          ['legs', '<path d="M70 108 l-10 12 M82 112 l-8 14 M94 112 l-6 14 M104 108 l0 14" stroke="' + P.dark + '" stroke-width="3.5" stroke-linecap="round" fill="none"/>']],
        body: [['body', '<path d="M50 62 C84 48 120 62 124 92 C128 118 102 134 74 130 C58 128 46 118 46 102" stroke="' + P.bodyFill + '" stroke-width="26" fill="none" stroke-linecap="round"/><path d="M66 62 C84 58 102 60 116 68 M70 74 C88 70 106 72 118 80 M74 112 C86 118 100 118 110 112" stroke="' + P.dark + '" stroke-width="2" fill="none" opacity="0.5"/>'],
          ['head', '<circle cx="52" cy="62" r="20" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.0, ex: 0.4, erx: 0.28, ery: 0.32, cheeks: false}) }; } },
      crayfish: { a: [80, 72, 24, 80, 102, 28, 34], parts: ['body', 'head', 'claws', 'tail', 'antennae'], draw: function (P, h) { return {
        back: [['claws', '<path d="M46 82 C22 70 10 86 26 96 C14 104 22 118 44 108 Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="2"/><path d="M114 82 C138 70 150 86 134 96 C146 104 138 118 116 108 Z" fill="' + P.accent + '" stroke="' + P.dark + '" stroke-width="2"/>'],
          ['antennae', '<path d="M68 54 C58 30 44 24 34 26 M72 50 C66 26 54 16 44 12 M92 54 C102 30 116 24 126 26 M88 50 C94 26 106 16 116 12" stroke="' + P.dark + '" stroke-width="3" fill="none" stroke-linecap="round"/>'],
          ['tail', '<path d="M70 134 L80 152 L90 134 Z" fill="' + P.accent + '"/>']],
        body: [['body', '<ellipse cx="80" cy="100" rx="28" ry="34" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="112" rx="16" ry="20" fill="' + P.light + '" opacity="0.5"/><path d="M58 88 Q80 96 102 88 M56 104 Q80 112 104 104" stroke="' + P.dark + '" stroke-width="3" fill="none" opacity="0.5"/>'],
          ['head', '<circle cx="80" cy="72" r="24" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.0, mouth: false}) }; } },
      centipede: { a: [80, 70, 22, 80, 110, 42, 32], parts: ['body', 'head', 'legs', 'antennae'], draw: function (P, h) { return {
        back: [['legs', '<path d="M44 126 l-12 10 M50 112 l-14 4 M64 98 l-12 -4 M96 98 l12 -4 M110 112 l14 4 M116 126 l12 10" stroke="' + P.dark + '" stroke-width="4" stroke-linecap="round" fill="none"/>'],
          ['antennae', '<path d="M72 52 C64 32 54 26 46 24 M88 52 C96 32 106 26 114 24" stroke="' + P.dark + '" stroke-width="3" fill="none" stroke-linecap="round"/>']],
        body: [['body', '<path d="M44 130 C44 100 58 88 80 88 C102 88 116 100 116 130" stroke="' + P.bodyFill + '" stroke-width="26" fill="none" stroke-linecap="round"/><path d="M46 120 L64 116 M50 104 L66 104 M60 92 L70 96 M100 92 L90 96 M110 104 L94 104 M114 120 L96 116" stroke="' + P.dark + '" stroke-width="3" fill="none" opacity="0.5"/>'],
          ['head', '<circle cx="80" cy="70" r="22" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.0}) }; } },
      roller: { a: [80, 66, 20, 80, 102, 40, 40], parts: ['body', 'segments', 'head', 'legs', 'antennae'], draw: function (P, h) { return {
        back: [['legs', '<path d="M50 126 l-8 10 M64 136 l-4 10 M96 136 l4 10 M110 126 l8 10" stroke="' + P.dark + '" stroke-width="4" stroke-linecap="round" fill="none"/>'],
          ['antennae', '<path d="M72 48 C66 30 58 24 50 22 M88 48 C94 30 102 24 110 22" stroke="' + P.dark + '" stroke-width="3" fill="none" stroke-linecap="round"/>']],
        body: [['segments', '<path d="M42 100 C58 86 102 86 118 100 M40 116 C60 102 100 102 120 116 M46 130 C64 118 96 118 114 130" stroke="' + P.dark + '" stroke-width="3.5" fill="none" opacity="0.6"/>'],
          ['body', '<circle cx="80" cy="104" r="40" fill="' + P.bodyFill + '" stroke="' + P.dark + '" stroke-width="3"/>'],
          ['head', '<circle cx="80" cy="66" r="20" fill="' + P.bodyFill + '"/>']],
        face: petFace(P, h, {ey: 0.0}) }; } },
      critter: { a: [80, 100, 38, 80, 100, 38, 36], parts: ['body'], draw: function (P, h) { return {
        body: [['body', '<ellipse cx="80" cy="100" rx="38" ry="36" fill="' + P.bodyFill + '"/><ellipse cx="80" cy="112" rx="20" ry="18" fill="' + P.light + '" opacity="0.6"/>']],
        face: petFace(P, h) }; } }
    };

    var PET_SPECS = {
      fairy: { plan: 'blob', back: ['wing:fairy'], mid: [], front: ['hat:crown'] },
      moth: { plan: 'blob', back: ['wing:moth', 'antennae:feather'], mid: [], front: [] },
      bee: { plan: 'blob', back: ['wing:bee'], mid: ['stripes'], front: ['stinger'] },
      mantis: { plan: 'bug', back: ['wing:leaf'], mid: [], front: ['claws:raptor', 'antennae:thin'] },
      dragon: { plan: 'dragon', back: [], mid: [], front: ['snout:big'] },
      krill: { plan: 'krill', back: [], mid: [], front: [] },
      serpent: { plan: 'serpent', back: ['crest:plume'], mid: [], front: ['snout:point'] },
      dolphin: { plan: 'marine', back: ['tail:fluke', 'fin:dorsal'], mid: [], front: ['snout:dolphin'] },
      centipede: { plan: 'centipede', back: [], mid: [], front: [] },
      crayfish: { plan: 'crayfish', back: [], mid: [], front: [] },
      eel: { plan: 'eel', back: [], mid: [], front: ['snout:round'] },
      fish: { plan: 'fish', back: [], mid: ['spots:bright'], front: [] },
      ladybug: { plan: 'bug', back: [], mid: ['wingcover', 'spots:ladybug'], front: [] },
      fox: { plan: 'quad', back: ['ear:pointy', 'tail:bushy'], mid: ['mask:cheeks'], front: ['snout:point'] },
      otter: { plan: 'quad', back: ['ear:round', 'tail:thick'], mid: ['belly:patch'], front: ['snout:round', 'whiskers'] },
      pufflet: { plan: 'bird', back: ['wing:kite', 'tail:fan'], mid: [], front: ['beak:small', 'tuft:head'] },
      alpaca: { plan: 'longneck', back: ['ear:long', 'wool:body'], mid: [], front: ['wool:head', 'snout:flat'] },
      tortoise: { plan: 'shelled', back: ['legs:stub'], mid: [], front: [] },
      pony: { plan: 'quad', back: ['ear:pointy', 'tail:plume'], mid: ['mane:neck'], front: ['snout:flat'] },
      dormouse: { plan: 'round', back: ['ear:big', 'tail:bushy'], mid: [], front: ['snout:tiny', 'whiskers'] },
      quail: { plan: 'bird', back: ['tail:short'], mid: [], front: ['beak:small', 'crest:plume'] },
      capybara: { plan: 'round', back: ['ear:tiny'], mid: [], front: ['snout:square', 'nose:big'] },
      deer: { plan: 'quad', back: ['ear:leaf', 'antlers', 'tail:short'], mid: ['spots:fawn'], front: ['snout:flat'] },
      hedgehog: { plan: 'round', back: ['prickles', 'ear:tiny'], mid: [], front: ['snout:point'] },
      rook: { plan: 'bird', back: ['tail:fan'], mid: [], front: ['beak:hook', 'crest:small'] },
      tapir: { plan: 'quad', back: ['ear:round', 'tail:tiny'], mid: ['patch'], front: ['snout:long'] },
      puff: { plan: 'blob', back: ['ear:tiny', 'tail:pom'], mid: [], front: ['fluff:chest', 'hat:crown'] },
      skimmer: { plan: 'bug', back: ['wing:dragonfly', 'tail:long'], mid: [], front: ['eyes:big'] },
      chinchilla: { plan: 'round', back: ['ear:big', 'tail:bushy'], mid: [], front: ['snout:tiny', 'whiskers', 'fluff:chest'] },
      snail: { plan: 'snail', back: [], mid: [], front: [] },
      lemur: { plan: 'quad', back: ['ear:round', 'tail:ringed'], mid: [], front: ['mask:eyes', 'snout:point'] },
      finch: { plan: 'bird', back: ['wing:small', 'tail:short'], mid: [], front: ['beak:sharp'] },
      huglet: { plan: 'marine', back: ['tail:fluke', 'coral'], mid: [], front: ['snout:round', 'fluff:chest'] },
      skater: { plan: 'blob', back: ['sail', 'wing:bubble'], mid: [], front: ['legs:skate'] },
      ray: { plan: 'ray', back: [], mid: [], front: [] },
      seal: { plan: 'marine', back: ['tail:fluke'], mid: ['belly:patch'], front: ['snout:round', 'whiskers'] },
      pup: { plan: 'quad', back: ['ear:floppy', 'tail:wag'], mid: [], front: ['snout:dog', 'tongue'] },
      badger: { plan: 'quad', back: ['ear:small', 'tail:short'], mid: ['mask:stripe'], front: ['snout:point'] },
      wombat: { plan: 'round', back: ['ear:small'], mid: [], front: ['snout:square', 'nose:big'] },
      mammoth: { plan: 'quad', back: ['ear:big', 'fur:shaggy'], mid: [], front: ['trunk', 'tusks'] },
      rabbit: { plan: 'round', back: ['ear:long', 'tail:pom'], mid: [], front: ['snout:tiny', 'nose:pink'] },
      moose: { plan: 'quad', back: ['ear:leaf', 'antlers:moose'], mid: [], front: ['snout:big'] },
      ram: { plan: 'quad', back: ['ear:small', 'horn:ram', 'wool:body'], mid: [], front: ['snout:flat'] },
      penguin: { plan: 'marine', back: ['tail:short'], mid: ['belly:white'], front: ['beak:flat'] },
      paca: { plan: 'round', back: ['ear:tiny'], mid: ['spots:row'], front: ['snout:square'] },
      ibis: { plan: 'longneck', back: ['tail:short'], mid: [], front: ['beak:long', 'crest:small'] },
      bean: { plan: 'blob', back: ['sprout'], mid: [], front: ['feet:big', 'tail:spring'] },
      chick: { plan: 'bird', back: ['wing:small', 'tail:short'], mid: [], front: ['beak:sharp', 'tuft:head'] },
      sloth: { plan: 'blob', back: ['arms'], mid: [], front: ['mask:eyes', 'claws:three'] },
      yak: { plan: 'quad', back: ['ear:small', 'horn:yak', 'fur:shaggy'], mid: [], front: ['snout:flat'] },
      jellyfish: { plan: 'jelly', back: [], mid: ['spots:fawn'], front: ['hat:star'] },
      panda: { plan: 'round', back: ['ear:round'], mid: ['mask:panda', 'belly:white'], front: ['snout:tiny'] },
      hare: { plan: 'round', back: ['ear:long', 'tail:pom'], mid: [], front: ['snout:tiny', 'nose:pink', 'legs:long'] },
      ferret: { plan: 'quad', back: ['ear:small', 'tail:long'], mid: ['mask:bandit'], front: ['snout:point'] },
      duck: { plan: 'bird', back: ['wing:folded', 'tail:fan'], mid: [], front: ['beak:flat', 'feet:web'] },
      gecko: { plan: 'quad', back: ['ear:tiny', 'tail:long'], mid: ['spots:gecko'], front: ['toes:pads'] },
      stoat: { plan: 'quad', back: ['ear:small', 'tail:long'], mid: [], front: ['snout:point', 'fluff:chest'] },
      terrier: { plan: 'quad', back: ['ear:perky', 'tail:wag'], mid: [], front: ['snout:dog', 'beard'] },
      swallow: { plan: 'bird', back: ['wing:swept', 'tail:forked'], mid: [], front: ['beak:sharp'] },
      doodle: { plan: 'longneck', back: ['tail:short'], mid: ['frill'], front: ['beak:pencil'] },
      bouncer: { plan: 'blob', back: ['tail:spring', 'flower:seat'], mid: [], front: ['feet:big'] },
      cricket: { plan: 'bug', back: ['wing:small', 'legs:jump'], mid: [], front: ['antennae:long'] },
      pig: { plan: 'quad', back: ['ear:floppy', 'tail:curly'], mid: ['spots:pig'], front: ['snout:pig'] },
      dodo: { plan: 'bird', back: ['tail:plume', 'wing:small'], mid: [], front: ['beak:hook', 'feet:big'] },
      pangolin: { plan: 'quad', back: ['tail:armor', 'scales'], mid: [], front: ['snout:long'] },
      quokka: { plan: 'round', back: ['ear:round', 'tail:thin'], mid: [], front: ['smile:big'] },
      bison: { plan: 'quad', back: ['ear:small', 'horn:bison', 'fur:shaggy'], mid: ['hump'], front: ['snout:big'] },
      armadillo: { plan: 'quad', back: ['ear:small', 'tail:armor', 'bands'], mid: [], front: ['snout:long'] },
      squirrel: { plan: 'quad', back: ['ear:tuft', 'tail:bigcurl'], mid: [], front: ['snout:tiny'] },
      goose: { plan: 'longneck', back: ['tail:short'], mid: [], front: ['beak:flat', 'feet:web'] },
      ostrich: { plan: 'longneck', back: ['tail:plume'], mid: [], front: ['beak:flat', 'legs:long'] },
      pigeon: { plan: 'bird', back: ['wing:folded', 'tail:fan'], mid: [], front: ['beak:short'] },
      turtle: { plan: 'shelled', back: ['legs:flipper'], mid: [], front: [] },
      platypus: { plan: 'quad', back: ['tail:beaver'], mid: [], front: ['bill:duck', 'feet:web'] },
      chameleon: { plan: 'quad', back: ['tail:curly', 'crest:casque'], mid: [], front: ['eyes:turret', 'snout:point'] },
      swan: { plan: 'longneck', back: ['wing:folded', 'tail:short'], mid: [], front: ['beak:orange'] },
      puffin: { plan: 'bird', back: ['wing:folded', 'tail:short'], mid: [], front: ['beak:colourful', 'feet:web'] },
      kangaroo: { plan: 'kanga', back: ['ear:long'], mid: [], front: ['snout:dog'] },
      roller: { plan: 'roller', back: [], mid: [], front: [] },
      griffin: { plan: 'quad', back: ['wing:postcard', 'tail:plume', 'ear:tuft'], mid: [], front: ['beak:hook'] },
      fennec: { plan: 'quad', back: ['ear:huge', 'tail:bushy'], mid: ['mask:cheeks'], front: ['snout:point'] },
      walrus: { plan: 'marine', back: ['tail:fluke'], mid: [], front: ['snout:big', 'tusks', 'whiskers'] },
      cormorant: { plan: 'longneck', back: ['wing:folded', 'tail:short'], mid: [], front: ['beak:hook', 'crest:tuft'] },
      boar: { plan: 'quad', back: ['ear:pointy', 'tail:thin'], mid: ['fur:bristle'], front: ['snout:pig', 'tusks'] },
      mouse: { plan: 'round', back: ['ear:big', 'tail:thin'], mid: [], front: ['snout:tiny', 'whiskers', 'nose:pink'] },
      newt: { plan: 'quad', back: ['ear:tiny', 'tail:long'], mid: ['spots:newt'], front: ['snout:round'] },
      salamander: { plan: 'quad', back: ['ear:tiny', 'tail:long', 'frill:feather'], mid: ['spots:bright'], front: ['snout:round'] },
      raccoon: { plan: 'quad', back: ['ear:pointy', 'tail:ringed'], mid: ['mask:bandit'], front: ['snout:point'] },
      hippo: { plan: 'round', back: ['ear:tiny'], mid: [], front: ['snout:huge', 'nose:big'] },
      albatross: { plan: 'bird', back: ['wing:long', 'tail:fan'], mid: [], front: ['beak:hook'] },
      floof: { plan: 'blob', back: ['tail:ribbon', 'swirl'], mid: [], front: ['fluff:chest'] },
      llama: { plan: 'longneck', back: ['ear:long', 'wool:body', 'mane:neck'], mid: [], front: ['wool:head', 'snout:flat'] },
      firefly: { plan: 'bug', back: ['wing:bee'], mid: ['glow:lantern'], front: ['antennae:feather'] },
      critter: { plan: 'critter', back: ['ear:small'], mid: [], front: [] }
    };

    function petSpecFor(pet) {
      var animal = animalFor(pet);
      var spec = PET_SPECS[animal] || PET_SPECS.critter;
      return { animal: PET_SPECS[animal] ? animal : 'critter', spec: spec, plan: PET_PLANS[spec.plan] };
    }
    function anatomyFor(pet) {
      var r = petSpecFor(pet);
      return { animal: r.animal, plan: r.spec.plan, back: r.spec.back.slice(), mid: r.spec.mid.slice(), front: r.spec.front.slice() };
    }
    function partsFor(pet) {
      var r = petSpecFor(pet), out = [], seen = {}, i, k;
      var lists = [r.plan.parts, r.spec.back, r.spec.mid, r.spec.front];
      for (i = 0; i < lists.length; i += 1) {
        for (k = 0; k < lists[i].length; k += 1) {
          var name = i === 0 ? lists[i][k] : (PET_FEATURES[lists[i][k]] ? PET_FEATURES[lists[i][k]][0] : null);
          if (name && !seen[name]) { seen[name] = true; out.push(name); }
        }
      }
      return out;
    }

    // Named companions carry their own signature palette: [hue, accentHue, glowHue, inkHue?].
    var PET_TONE = {
      'Navi the Fairy': [328, 286, 48],
      Mothim: [32, 18, 52],
      Bee: [48, 30, 44, 34],
      Mantis: [122, 88, 52],
      Dialga: [212, 190, 236, 222],
      Krillion: [176, 152, 46],
      Rayquaza: [128, 56, 44, 150],
      'Jade the Dolphin': [196, 168, 46],
      Dratini: [208, 186, 48, 222],
      Venipede: [316, 148, 52],
      Corphish: [12, 32, 48],
      Eelektrik: [224, 50, 46, 230],
      Tatsugiri: [22, 350, 48],
      Ledyba: [4, 42, 50]
    };
    // Finishing emblems for the three named dragons: a steel diamond, ring markings and a fin.
    var PET_EMBLEM = {
      Dialga: function (P) {
        return '<path d="M80 100 l13 15 -13 15 -13 -15 z" fill="' + P.glow + '" stroke="' + P.dark + '" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<path d="M80 106 l7 9 -7 9 -7 -9 z" fill="' + P.white + '" opacity="0.85"/>';
      },
      Rayquaza: function (P) {
        function ring(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + P.accent + '"/><circle cx="' + x + '" cy="' + y + '" r="' + pn(r * 0.45) + '" fill="' + P.dark + '"/>'; }
        return ring(80, 90, 4.6) + ring(64, 104, 4.2) + ring(48, 118, 3.8) + ring(34, 126, 3.2) +
          '<path d="M64 78 C50 86 98 94 84 104" stroke="' + P.glow + '" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.8"/>';
      },
      Dratini: function (P) {
        return '<path d="M74 28 C76 12 88 12 92 30 Z" fill="' + P.white + '" stroke="' + P.dark + '" stroke-width="2" stroke-linejoin="round"/>' +
          '<circle cx="82" cy="31" r="3" fill="' + P.glow + '"/>' +
          '<path d="M80 68 C46 82 114 96 82 112 C64 122 44 128 30 126" stroke="' + P.white + '" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.5"/>';
      }
    };

    function artFor(petOrName, accessoryId) {
      var pet = typeof petOrName === 'string' ? petByName(petOrName) : petOrName;
      if (!pet) pet = { name: 'Pet', species: '', personality: '', kind: 'original' };
      var h = hashStr(pet.name + '|' + (pet.species || '') + '|' + (pet.personality || ''));
      var tone = pet.kind === 'named' && PET_TONE[pet.name] ? PET_TONE[pet.name] : null;
      var hue = tone ? tone[0] : h % 360, hue2 = tone ? tone[1] : (hue + 42 + ((h >>> 8) % 80)) % 360, hue3 = tone ? tone[2] : (hue + 190 + ((h >>> 16) % 60)) % 360;
      var seed = h.toString(16);
      var base = hsl(hue, 68, 58), light = hsl(hue, 82, 78), dark = hsl(hue, 55, 34);
      var accent = hsl(hue2, 78, 60), glow = hsl(hue3, 85, 70), ink = hsl(tone && tone[3] !== undefined ? tone[3] : (hue + 220) % 360, 38, 16), white = '#fffdf7';
      var id = 'p' + seed;
      var resolved = petSpecFor(pet), spec = resolved.spec, plan = resolved.plan, animal = resolved.animal;
      var P = { base: base, light: light, dark: dark, accent: accent, glow: glow, ink: ink, white: white, h: h, id: id,
        bodyFill: 'url(#' + id + 'body)', wingFill: 'url(#' + id + 'wing)',
        ax: plan.a[0], ay: plan.a[1], ar: plan.a[2], bx: plan.a[3], by: plan.a[4], brx: plan.a[5], bry: plan.a[6] };
      var drawn = plan.draw(P, h);
      var parts = [], seenParts = {}, planBack = [], planBody = [], planMid = [], featBack = [], featMid = [], featFront = [], i;
      function mark(name, svg, into) {
        if (!seenParts[name]) { seenParts[name] = true; parts.push(name); }
        into.push('<g data-pet-part="' + name + '">' + svg + '</g>');
      }
      for (i = 0; i < (drawn.back || []).length; i += 1) mark(drawn.back[i][0], drawn.back[i][1], planBack);
      for (i = 0; i < (drawn.body || []).length; i += 1) mark(drawn.body[i][0], drawn.body[i][1], planBody);
      for (i = 0; i < (drawn.mid || []).length; i += 1) mark(drawn.mid[i][0], drawn.mid[i][1], planMid);
      function emit(list, into) {
        for (var k = 0; k < list.length; k += 1) { var entry = PET_FEATURES[list[k]]; if (entry) mark(entry[0], entry[1](P), into); }
      }
      emit(spec.back, featBack);
      emit(spec.mid, featMid);
      emit(spec.front, featFront);
      var out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" class="pet-svg" role="img" aria-label="' + xmlEscape(pet.name) + ' original portrait" data-pet-seed="' + seed + '" data-pet-animal="' + animal + '" data-pet-parts="' + partsFor(pet).join(' ') + '">';
      out += '<defs>';
      out += '<radialGradient id="' + id + 'bg" cx="50%" cy="42%" r="62%"><stop offset="0%" stop-color="' + light + '"/><stop offset="100%" stop-color="' + hsl(hue, 46, 26) + '"/></radialGradient>';
      out += '<linearGradient id="' + id + 'body" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + base + '"/><stop offset="100%" stop-color="' + dark + '"/></linearGradient>';
      out += '<linearGradient id="' + id + 'wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="' + light + '"/><stop offset="100%" stop-color="' + accent + '"/></linearGradient>';
      out += '</defs>';
      out += '<rect x="0" y="0" width="160" height="160" rx="26" fill="url(#' + id + 'bg)"/>';
      out += '<circle cx="' + (30 + (h % 14)) + '" cy="' + (26 + ((h >>> 5) % 10)) + '" r="3" fill="' + white + '" opacity="0.55"/>';
      out += '<circle cx="' + (128 - (h % 12)) + '" cy="' + (34 + ((h >>> 7) % 12)) + '" r="2" fill="' + white + '" opacity="0.45"/>';
      out += '<path d="M' + (126 - (h % 16)) + ' ' + (22 + ((h >>> 9) % 8)) + ' l2 6 6 2 -6 2 -2 6 -2-6 -6-2 6-2 z" fill="' + glow + '" opacity="0.6"/>';
      out += '<ellipse cx="80" cy="141" rx="45" ry="9" fill="' + ink + '" opacity="0.18"/>';
      out += planBack.join('') + featBack.join('') + planBody.join('') + planMid.join('') + featMid.join('') + (drawn.face || '') + featFront.join('');
      if (pet.kind === 'named' && PET_EMBLEM[pet.name]) out += '<g data-pet-part="emblem">' + PET_EMBLEM[pet.name](P) + '</g>';
      if (accessoryId) out += accessoryArt(accessoryId);
      out += '</svg>';
      return out;
    }
    return Object.freeze({
      CATALOGUE: CATALOGUE, ABILITIES: PET_ABILITIES, RATE_HUNDREDTHS_PER_MS: RENTAL_RATE_HUNDREDTHS_PER_MS, DAILY_LIMIT_MS: DAILY_LIMIT_MS,
      RENTAL_VERSION: RENTAL_VERSION, BUILD_VERSION: BUILD_VERSION, CONDUCT_VERSION: CONDUCT_VERSION,
      DEX_VERSION: DEX_VERSION, ACCESSORY_VERSION: ACCESSORY_VERSION, MAX_ACTIVE_RENTALS: MAX_ACTIVE_RENTALS,
      PET_DIVE_FX: PET_DIVE_FX, PET_ACCESSORIES: PET_ACCESSORIES,
      BUILD_TYPES: BUILD_TYPES, TONE_KEYS: TONE_KEYS,
      petByName: petByName, toneFor: petTone, artFor: artFor, animalFor: animalFor, anatomyFor: anatomyFor, partsFor: partsFor, hash: hashStr,
      abilityFor: abilityFor, abilityFx: abilityFx, diveFx: diveFx, accessoryArt: accessoryArt,
      normalizeRental: normalizeRental, validateRental: validateRental, startRental: startRental, tickRental: tickRental,
      stopRental: stopRental, costHundredths: costHundredths, formatCost: formatCost, dailyInfo: dailyInfo,
      chargeRental: chargeRental, formatBalance: formatBalance,
      normalizeDex: normalizeDex, validateDex: validateDex, recordRental: recordRental,
      accessoryFor: accessoryFor, normalizeAccessories: normalizeAccessories, validateAccessories: validateAccessories,
      buyAccessory: buyAccessory, equipAccessory: equipAccessory, equippedFor: equippedFor,
      classifyBuild: classifyBuild, pathFor: pathFor, stepAt: stepAt, validateBuild: validateBuild,
      checkProfanity: checkProfanity, normalizeConduct: normalizeConduct, validateConduct: validateConduct,
      recordOffense: recordOffense, banActive: banActive, banRemaining: banRemaining,
      dayKey: dayKey, nextMidnight: nextMidnight
    });
  })();

  return {foldHash:foldHash,hasReceipt:receiptHas,cursorValue:cursorValue,validateFaucetSkill:validateFaucetSkill,faucetSkillInfo:faucetSkillInfo,grantFaucetSkill:grantFaucetSkill,MAX_PLAYER_LEVEL: MAX_PLAYER_LEVEL, MAX_FAUCET_LEVEL: MAX_FAUCET_LEVEL, CAP_THRESHOLDS: CAP_THRESHOLDS,
    create: create, normalize: normalize, captureCostContext:captureCostContext, discountSavings:XP.savings, costPolicy:XP.read, validateCostMirror:XP.validateMirror, buffs: buffs, extraRewardMultiplier:extraRewardMultiplier, coinSourceMultiplier:coinSourceMultiplier, jokerXpMultiplier:jokerXpMultiplier, deckXpMultiplier:deckXpMultiplier, modeXpMultiplier:modeXpMultiplier, interestCostMultiplier: interestCostMultiplier, cost: cost, costForProfile:costForProfile, addXp: addXp, addAwardedXp: addAwardedXp, addEarnedXp: addEarnedXp, earnedXpMultiplier: earnedXpMultiplier,
    applyEvents: applyEvents, setGateMode: setGateMode, progress: progress, format: format, applyCooldownPotion: applyCooldownPotion,
    readLevelInterest: readLevelInterest, selectLevelInterest: selectLevelInterest, isInterestChoiceLevel: isInterestChoiceLevel, reverseShaveUnits: reverseShaveUnits, reverseRateUnits: reverseRateUnits,
     faucetCosts: faucetCosts, faucetDay: faucetDay, faucetFromRunEvents:faucetFromRunEvents, faucetInfo: faucetInfo, claimFaucet: claimFaucet, canonicalFaucetOrder: canonicalFaucetOrder, creditPokerClaims:creditPokerClaims, pokerEffects:pokerEffects, pokerCooldownDuration:pokerCooldownDuration, pokerXpMultiplier:pokerXpMultiplier, spendCoinsHalf:spendCoinsHalf,unlockJoker: unlockJoker,coinBalance:coinBalance,Pets:PETS};
}));
