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
          !integer(entry.seq, entry.nextBlind, MAX_SAFE) || !own(p.cursors, id) || entry.seq > p.cursors[id]) {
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
    // Retain unrelated extension data; replace the model's nested data with clean copies.
    Object.keys(draft).forEach(function (key) { put(target, key, draft[key]); });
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
    var duplicate = eventId !== undefined && p.receipts && own(p.receipts, eventId);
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
      if (own(draft.receipts,activation.id)) throw new Error('Compound Interest cost activation ordinal already used.');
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
    var cursor = own(draft.cursors, runId) ? draft.cursors[runId] : 0;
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
      if (originalCostContext) put(draft.cursors, runId, cursor);
    });
    if (processed) put(draft.cursors, runId, cursor);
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
    return {table: table, incompleteRate: rate, potion: potionContext(playerConfig), poker:pokerEffects(playerConfig,now), pokerLevel:pokerLevel, pokerXp:pokerXpMultiplier(playerConfig,now), extraXp:extraRewardMultiplier(Object.assign({},record(config)&&own(config,'extraRewardMultiplier')?config:playerConfig,{sourceKind:'faucet'})), coinSource:coinSourceMultiplier(record(config)&&own(config,'coinSourceMultiplier')?config:playerConfig), playerConfig:playerConfig, playerTable: playerCosts(playerConfig), kart:kart, kartSpeed:kartSpeed};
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
      cooldownMultiplier: effects.cooldownMultiplier, pokerCooldownMultiplier:settings.poker.cooldownMultiplier, committedCooldownMs:committedCooldownMs, effectiveNextClaimAt:effectiveNextClaimAt,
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
    if (!record(options) || options.passedCaptcha !== true || draft.level < 56 && options.passedQuiz !== true) return claimFailure('validation-failed', draft.level >= 56 ? 'The local CAPTCHA must be answered correctly.' : 'Both the local challenge and the Balatro question must be answered correctly.');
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
    var CATALOGUE = Object.freeze([{"name":"Navi the Fairy","species":"Named companion","personality":"Bright; curious; loves pointing out helpful things.","kind":"named"},{"name":"Mothim","species":"Named companion","personality":"Restless; flutters from one bright idea to the next.","kind":"named"},{"name":"Bee","species":"Named companion","personality":"Busy; cheerful; always buzzing with encouragement.","kind":"named"},{"name":"Mantis","species":"Named companion","personality":"Focused; patient; strikes when the moment is right.","kind":"named"},{"name":"Dialga","species":"Named companion","personality":"Ancient; steady; speaks with the weight of time.","kind":"named"},{"name":"Krillion","species":"Named companion","personality":"Proud; protective; a tiny king with a big roar.","kind":"named"},{"name":"Rayquaza","species":"Named companion","personality":"Majestic; calm; watches over the whole sky.","kind":"named"},{"name":"Jade the Dolphin","species":"Named companion","personality":"Playful; clever; loves a good splash and a clever plan.","kind":"named"},{"name":"Dratini","species":"Named companion","personality":"Gentle; shy; grows braver with every round.","kind":"named"},{"name":"Venipede","species":"Named companion","personality":"Tenacious; loyal; charges forward with a big heart.","kind":"named"},{"name":"Corphish","species":"Named companion","personality":"Plucky; scrappy; never backs down from a challenge.","kind":"named"},{"name":"Eelektrik","species":"Named companion","personality":"Energetic; sparky; zaps out ideas with excitement.","kind":"named"},{"name":"Tatsugiri","species":"Named companion","personality":"Sly; dramatic; loves a clever trick and a tasty plan.","kind":"named"},{"name":"Ledyba","species":"Named companion","personality":"Sweet; timid; cheers loudly for its friends.","kind":"named"},{"name":"Nimbus Nib","species":"Cloud-puff fox","personality":"Curious; celebrates small discoveries.","kind":"original"},{"name":"Tumblehalo","species":"Ribbon-tailed sky otter","personality":"Playful; turns mistakes into gentle jokes.","kind":"original"},{"name":"Puddlewing","species":"Kite-winged pufflet","personality":"Adventurous; loves sharing travel stories.","kind":"original"},{"name":"Wispwhistle","species":"Breeze-fluted alpaca","personality":"Patient; enjoys humming cheerful tunes.","kind":"original"},{"name":"Comet Crumb","species":"Pocket-comet tortoise","personality":"Steady; reminds friends to enjoy the journey.","kind":"original"},{"name":"Pip Orchard","species":"Acorn-crowned orchard pony","personality":"Helpful; loves making everyone feel included.","kind":"original"},{"name":"Peachpocket","species":"Peachpod dormouse","personality":"Thoughtful; remembers little acts of kindness.","kind":"original"},{"name":"Berrybutton","species":"Berry-flecked puffquail","personality":"Sociable; starts lighthearted conversations.","kind":"original"},{"name":"Pear Parasol","species":"Umbrella-pear capybara","personality":"Relaxed; always has a calm, friendly thought.","kind":"original"},{"name":"Apricot Antler","species":"Blossom-antlered cloud fawn","personality":"Gentle; notices beautiful everyday details.","kind":"original"},{"name":"Foldle","species":"Origami hedgehog","personality":"Inventive; enjoys simple craft ideas.","kind":"original"},{"name":"Ribbon Rook","species":"Silk-ribbon rook","personality":"Polite; loves giving sincere compliments.","kind":"original"},{"name":"Patch Patter","species":"Quilt-patch tapir","personality":"Comforting; enjoys cosy movie discussions.","kind":"original"},{"name":"Thimbletuff","species":"Thimble-hatted wool puff","personality":"Earnest; finds fun in learning new things.","kind":"original"},{"name":"Buttonboat","species":"Button-shelled pond skimmer","personality":"Easygoing; likes imaginary seaside outings.","kind":"original"},{"name":"Chime Cheeks","species":"Windchime chinchilla","personality":"Cheerful; makes up tiny friendly melodies.","kind":"original"},{"name":"Tempo Tuft","species":"Four-footed drum puff","personality":"Bouncy; loves finding rhythms in daily life.","kind":"original"},{"name":"Lullabell","species":"Bell-flower snail","personality":"Unhurried; offers kind, reassuring remarks.","kind":"original"},{"name":"Maraca Mango","species":"Maraca-tailed fruit lemur","personality":"Expressive; likes lighthearted dance stories.","kind":"original"},{"name":"Piccolo Pebble","species":"Pebble-bodied flute finch","personality":"Observant; shares curious, friendly questions.","kind":"original"},{"name":"Coral Cuddle","species":"Coral-crowned sea huglet","personality":"Affectionate; enjoys talking about friendship.","kind":"original"},{"name":"Bubblebrim","species":"Bubble-sailed sea skater","personality":"Optimistic; finds something fun in rainy days.","kind":"original"},{"name":"Pearl Pancake","species":"Pearl-spotted pancake ray","personality":"Mellow; enjoys silly breakfast debates.","kind":"original"},{"name":"Kelp Kettle","species":"Teapot-shaped kelp seal","personality":"Welcoming; loves imagining friendly tea parties.","kind":"original"},{"name":"Tidaltuft","species":"Star-foam shore pup","personality":"Loyal; cheers on friends without pressure.","kind":"original"},{"name":"Fern Fable","species":"Fern-frilled book badger","personality":"Imaginative; tells gentle woodland tales.","kind":"original"},{"name":"Mossmallow","species":"Moss-cushion wombat","personality":"Peaceful; appreciates quiet, happy moments.","kind":"original"},{"name":"Acorn Atlas","species":"Acorn-backed mini mammoth","personality":"Dependable; likes helping friends explore ideas.","kind":"original"},{"name":"Clover Caper","species":"Clover-eared hop rabbit","personality":"Sprightly; loves playful word puzzles.","kind":"original"},{"name":"Twiggle","species":"Twig-loop mini moose","personality":"Curious; asks thoughtful questions about nature.","kind":"original"},{"name":"Snow Souffle","species":"Snow-souffle ram","personality":"Cosy; enjoys stories about helping neighbours.","kind":"original"},{"name":"Frostfreckle","species":"Cotton-ice penguin","personality":"Witty; shares harmless little jokes.","kind":"original"},{"name":"Mittenmoon","species":"Mitten-foot snow paca","personality":"Considerate; likes finding comfort in simple things.","kind":"original"},{"name":"Flurryfloss","species":"Snowflake-maned cloud pony","personality":"Dreamy; invents cheerful make-believe journeys.","kind":"original"},{"name":"Icicle Ibis","species":"Ice-ribbon ibis","personality":"Graceful; loves discussing music and colours.","kind":"original"},{"name":"Biscuit Bloom","species":"Petal-winged biscuit puff","personality":"Sunny; celebrates everyone's different tastes.","kind":"original"},{"name":"Custard Skipper","species":"Pudding-cloud hop bean","personality":"Energetic; enjoys silly but kind observations.","kind":"original"},{"name":"Toffee Tangle","species":"Toffee-ribbon tumble puff","personality":"Good-humoured; sees new possibilities in mix-ups.","kind":"original"},{"name":"Sprinkle Sprout","species":"Seedpod cupcake chick","personality":"Enthusiastic; enjoys sharing new hobbies.","kind":"original"},{"name":"Marmalade Mallow","species":"Orange-jelly cushion sloth","personality":"Relaxed; finds delight in taking a gentle pace.","kind":"original"},{"name":"Orbit Oat","species":"Oat-shaped moon yak","personality":"Thoughtful; likes asking friendly space questions.","kind":"original"},{"name":"Starlace","species":"Lace-star lantern jelly","personality":"Gentle; makes up hopeful bedtime adventures.","kind":"original"},{"name":"Cosy Cosmos","species":"Pocket-planet panda","personality":"Friendly; loves hearing different points of view.","kind":"original"},{"name":"Moon Mochi","species":"Moon-dimpled mochi hare","personality":"Playful; invents cheerful names for constellations.","kind":"original"},{"name":"Aurora Aster","species":"Aurora-maned star ferret","personality":"Wonder-filled; spots beauty in ordinary places.","kind":"original"},{"name":"Tickletock","species":"Spring-tail toy duckling","personality":"Upbeat; makes gentle jokes about everyday routines.","kind":"original"},{"name":"Whirligig Walt","species":"Walnut-wheeled toy gecko","personality":"Inventive; loves imagining useful little gadgets.","kind":"original"},{"name":"Spool Sprinter","species":"Spool-backed windup stoat","personality":"Resourceful; celebrates practice rather than perfection.","kind":"original"},{"name":"Pocket Parade","species":"Accordion-legged toy terrier","personality":"Sociable; enjoys friendly celebrations of small wins.","kind":"original"},{"name":"Hinge Honey","species":"Wood-ribbon toy swallow","personality":"Patient; likes explaining how simple things work.","kind":"original"},{"name":"Doodle Dew","species":"Pencil-frilled pond doodle","personality":"Creative; enjoys making up colourful stories.","kind":"original"},{"name":"Petal Perch","species":"Flower-seat bud bouncer","personality":"Welcoming; always leaves room for another friend.","kind":"original"},{"name":"Sprig Sonata","species":"Violin-leaf meadow cricket","personality":"Musical; likes comparing cheerful film soundtracks.","kind":"original"},{"name":"Tulip Tumble","species":"Tulip-cup piglet","personality":"Good-natured; laughs kindly at its own silly ideas.","kind":"original"},{"name":"Dandelion Dimple","species":"Dandelion-puff dodo","personality":"Hopeful; loves sharing gentle wishes for tomorrow.","kind":"original"},{"name":"Opal Oolong","species":"Opal-teacup pangolin","personality":"Courteous; enjoys cosy chats about new interests.","kind":"original"},{"name":"Quartz Quibble","species":"Quartz-bubble quokka","personality":"Inquisitive; enjoys friendly, never-mean debates.","kind":"original"},{"name":"Amber Amble","species":"Amber-glow mini bison","personality":"Dependable; offers calm encouragement.","kind":"original"},{"name":"Pebble Praline","species":"Pebble-petal armadillo","personality":"Practical; likes turning big ideas into little steps.","kind":"original"},{"name":"Citrine Cuddle","species":"Citrine-cushion sky squirrel","personality":"Generous; loves sharing interesting discoveries.","kind":"original"},{"name":"Maple Mingle","species":"Maple-winged plush goose","personality":"Sociable; welcomes everyone's favourite stories.","kind":"original"},{"name":"Russet Ruffle","species":"Leaf-frilled mini ostrich","personality":"Lively; enjoys playful language and tongue twisters.","kind":"original"},{"name":"Conker Coo","species":"Conker-capped round pigeon","personality":"Modest; notices when somebody has been helpful.","kind":"original"},{"name":"Pumpkin Purl","species":"Pumpkin-knit turtle","personality":"Cosy; enjoys crafts and cheerful seasonal stories.","kind":"original"},{"name":"Harvest Hush","species":"Hay-cloud mini llama","personality":"Peaceful; enjoys appreciating a good day's effort.","kind":"original"},{"name":"Drizzle Dazzle","species":"Rainbow-bead platypus","personality":"Optimistic; finds fun plans for rainy afternoons.","kind":"original"},{"name":"Brolly Bean","species":"Umbrella-backed puddle chameleon","personality":"Adaptable; likes trying new, friendly ideas.","kind":"original"},{"name":"Mist Meringue","species":"Mist-curl sugar swan","personality":"Graceful; enjoys calm conversations about art.","kind":"original"},{"name":"Raindrop Rollo","species":"Rolling raindrop puff","personality":"Jolly; invents harmless little guessing games.","kind":"original"},{"name":"Rainbow Rusk","species":"Rainbow-toast puffin","personality":"Quirky; loves cheerful breakfast conversation.","kind":"original"},{"name":"Satchel Skim","species":"Story-satchel kangaroo","personality":"Adventurous; shares gentle imaginary travel tales.","kind":"original"},{"name":"Compass Cress","species":"Compass-petal garden roller","personality":"Helpful; enjoys finding kind ways forward.","kind":"original"},{"name":"Postcard Puff","species":"Postcard-winged plush grifflet","personality":"Expressive; loves hearing about happy memories.","kind":"original"},{"name":"Lantern Lilt","species":"Lantern-tailed sky fennec","personality":"Considerate; makes ordinary moments feel special.","kind":"original"},{"name":"Button Breeze","species":"Floating dandelion walrus","personality":"Good-humoured; enjoys funny but gentle observations.","kind":"original"},{"name":"Confetti Cormorant","species":"Confetti-plume mini cormorant","personality":"Festive; celebrates effort without boasting.","kind":"original"},{"name":"Festival Flump","species":"Ribbon-mallow plush boar","personality":"Warm; enjoys making every friend feel welcome.","kind":"original"},{"name":"Jingle Juniper","species":"Juniper-bell ribbon llama","personality":"Musical; likes inventing friendly celebration songs.","kind":"original"},{"name":"Streamer Squeak","species":"Streamer-maned carnival mouse","personality":"Playful; enjoys making up kind comedy scenes.","kind":"original"},{"name":"Tinsel Toot","species":"Tinsel-frilled trumpet newt","personality":"Enthusiastic; loves cheerful musical surprises.","kind":"original"},{"name":"Crayon Cobalt","species":"Crayon-crested colour salamander","personality":"Creative; enjoys imagining new colour combinations.","kind":"original"},{"name":"Puzzle Pippin","species":"Puzzle-poncho raccoon","personality":"Thoughtful; treats puzzles as fun, not a competition.","kind":"original"},{"name":"Velvet Vellum","species":"Velvet-backed storybook hippo","personality":"Imaginative; enjoys friendly stories about teamwork.","kind":"original"},{"name":"Glimmer Gnocchi","species":"Glowing dumpling albatross","personality":"Easygoing; likes sharing playful food ideas.","kind":"original"},{"name":"Wishwhorl","species":"Wish-ribbon spiral floof","personality":"Hopeful; enjoys talking about kind, achievable dreams.","kind":"original"}].map(function (p) {
      var tone = petTone(p);
      return Object.freeze({name:p.name,species:p.species,personality:p.personality,kind:p.kind,tone:tone});
    }));
    var RENTAL_RATE_HUNDREDTHS_PER_MS = 1 / 3000; // 1 coin per 5 minutes = 100 hundredths / 300000 ms
    var DAILY_LIMIT_MS = 8 * 60 * 60 * 1000;
    var RENTAL_VERSION = 1, BUILD_VERSION = 1, CONDUCT_VERSION = 1;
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
    function normalizeRental(value, now, preserveClock) {
      now = Number.isFinite(now) ? Math.floor(now) : Date.now();
      var today = dayKey(now), out = {version: RENTAL_VERSION, active: null, daily: {dayKey: today, usedMs: 0, closed: false}};
      if (isRecord(value)) {
        if (isRecord(value.daily) && value.daily.dayKey === today) {
          out.daily.usedMs = isNonnegInt(value.daily.usedMs) ? Math.min(DAILY_LIMIT_MS, value.daily.usedMs) : 0;
          out.daily.closed = value.daily.closed === true || out.daily.usedMs >= DAILY_LIMIT_MS;
        }
        if (isRecord(value.active) && petByName(value.active.pet) && isTime(value.active.startedAt) && isNonnegInt(value.active.accruedMs)) {
          out.active = {pet: value.active.pet, startedAt: value.active.startedAt, accruedMs: value.active.accruedMs, lastTickAt: preserveClock === true && isTime(value.active.lastTickAt) ? value.active.lastTickAt : null};
        }
      }
      return out;
    }
    function validateRental(value) {
      if (!isRecord(value) || value.version !== RENTAL_VERSION) return false;
      if (!isRecord(value.daily) || typeof value.daily.dayKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.daily.dayKey) ||
          !isNonnegInt(value.daily.usedMs) || value.daily.usedMs > DAILY_LIMIT_MS || typeof value.daily.closed !== 'boolean') return false;
      if (value.active === null) return true;
      if (!isRecord(value.active) || !petByName(value.active.pet) || !isTime(value.active.startedAt) || !isNonnegInt(value.active.accruedMs)) return false;
      if (!(value.active.lastTickAt === null || isTime(value.active.lastTickAt))) return false;
      return true;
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
      if (rental.active) return {ok: false, reason: 'active', rental: rental};
      if (!petByName(petName)) return {ok: false, reason: 'unknown', rental: rental};
      rental.active = {pet: petName, startedAt: Math.floor(now), accruedMs: 0, lastTickAt: Math.floor(now)};
      return {ok: true, rental: rental};
    }
    function tickRental(value, now, visible) {
      now = Math.floor(now);
      var rental = normalizeRental(value, now, true);
      if (!rental.active) return {rental: rental, capReached: false, costHundredths: 0, changed: false};
      if (!visible) {
        if (rental.active.lastTickAt !== null) { rental.active.lastTickAt = null; return {rental: rental, capReached: false, costHundredths: costHundredths(rental.active.accruedMs), changed: true}; }
        return {rental: rental, capReached: false, costHundredths: costHundredths(rental.active.accruedMs), changed: false};
      }
      if (rental.active.lastTickAt === null || now < rental.active.lastTickAt) {
        rental.active.lastTickAt = now;
        return {rental: rental, capReached: false, costHundredths: costHundredths(rental.active.accruedMs), changed: true};
      }
      var delta = now - rental.active.lastTickAt;
      if (delta <= 0) return {rental: rental, capReached: false, costHundredths: costHundredths(rental.active.accruedMs), changed: false};
      var remaining = Math.max(0, DAILY_LIMIT_MS - rental.daily.usedMs);
      var added = Math.min(delta, remaining);
      rental.active.accruedMs += added;
      rental.daily.usedMs += added;
      rental.active.lastTickAt = now;
      var cost = costHundredths(rental.active.accruedMs);
      if (rental.daily.usedMs >= DAILY_LIMIT_MS) {
        rental.daily.usedMs = DAILY_LIMIT_MS;
        rental.daily.closed = true;
        rental.active = null;
        return {rental: rental, capReached: true, costHundredths: cost, changed: true};
      }
      return {rental: rental, capReached: false, costHundredths: cost, changed: added > 0};
    }
    function stopRental(value, now) {
      var rental = normalizeRental(value, now);
      var cost = rental.active ? costHundredths(rental.active.accruedMs) : 0;
      rental.active = null;
      return {rental: rental, costHundredths: cost};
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
    // Original SVG art generator: every pet gets a distinct, deterministic portrait.
    function xmlEscape(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    function hsl(h, s, l) { return 'hsl(' + (((h % 360) + 360) % 360) + ' ' + s + '% ' + l + '%)'; }
    function artFor(petOrName) {
      var pet = typeof petOrName === 'string' ? petByName(petOrName) : petOrName;
      if (!pet) pet = {name: 'Pet', species: '', personality: '', kind: 'original'};
      var h = hashStr(pet.name + '|' + (pet.species || '') + '|' + (pet.personality || ''));
      var hue = h % 360, hue2 = (hue + 42 + ((h >>> 8) % 80)) % 360, hue3 = (hue + 190 + ((h >>> 16) % 60)) % 360;
      var seed = h.toString(16), lower = (pet.name + ' ' + (pet.species || '')).toLowerCase();
      var has = function () { for (var i = 0; i < arguments.length; i++) if (lower.indexOf(arguments[i]) >= 0) return true; return false; };
      var shape = 'critter';
      if (has('fairy','navi')) shape = 'fairy';
      else if (has('moth','mothim','butterfly')) shape = 'moth';
      else if (has('bee','wasp','hornet')) shape = 'bee';
      else if (has('mantis')) shape = 'mantis';
      else if (has('dialga','rayquaza','dratini','dragon','serpent')) shape = 'dragon';
      else if (has('dolphin','whale','fish','tatsugiri','krill','corphish')) shape = 'fish';
      else if (has('venipede','ledyba','bug','beetle','spider')) shape = 'bug';
      else if (has('eelektrik','eel')) shape = 'eel';
      else if (has('bird','owl','pufflet','kite','wing')) shape = 'bird';
      else if (has('fox','otter','alpaca','cat','dog','bunny','rabbit','mouse','hamster','bear','panda','koala','lion','deer','pony','tortoise','turtle','frog','snail','mushroom')) shape = 'critter';
      var base = hsl(hue, 68, 58), light = hsl(hue, 82, 78), dark = hsl(hue, 55, 34), accent = hsl(hue2, 78, 60), glow = hsl(hue3, 85, 70);
      var ink = hsl((hue + 220) % 360, 38, 16), white = '#fffdf7';
      var id = 'p' + seed;
      var bg = '<defs><radialGradient id="' + id + 'bg" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="' + hsl(hue2, 85, 90) + '"/><stop offset="0.62" stop-color="' + hsl(hue, 72, 76) + '"/><stop offset="1" stop-color="' + hsl(hue3, 62, 58) + '"/></radialGradient><linearGradient id="' + id + 'body" x1="0" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="' + light + '"/><stop offset="0.55" stop-color="' + base + '"/><stop offset="1" stop-color="' + dark + '"/></linearGradient><linearGradient id="' + id + 'wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + hsl(hue3, 92, 88) + '"/><stop offset="1" stop-color="' + accent + '"/></linearGradient></defs>';
      var out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" class="pet-svg" role="img" aria-label="' + xmlEscape(pet.name) + ' original portrait" data-pet-seed="' + seed + '">';
      out += '<rect x="0" y="0" width="160" height="160" rx="26" fill="url(#' + id + 'bg)"/>';
      out += '<circle cx="' + (28 + (h % 30)) + '" cy="' + (26 + ((h >>> 6) % 22)) + '" r="' + (3 + (h % 5)) + '" fill="' + white + '" opacity="0.55"/><circle cx="' + (126 - (h % 20)) + '" cy="' + (34 + ((h >>> 11) % 24)) + '" r="' + (2 + ((h >>> 3) % 4)) + '" fill="' + white + '" opacity="0.5"/><path d="M' + (122 - (h % 14)) + ' 22 l3 7 7 3 -7 3 -3 7 -3-7 -7-3 7-3z" fill="' + white + '" opacity="0.75"/>';
      out += '<ellipse cx="80" cy="141" rx="45" ry="9" fill="' + ink + '" opacity="0.18"/>';
      // Back accessories (wings, fins, tails, horns).
      if (shape === 'fairy' || shape === 'moth' || shape === 'bee') {
        var wingY = shape === 'bee' ? 72 : 68;
        out += '<path d="M62 ' + wingY + ' C22 22 10 76 54 92 Z" fill="url(#' + id + 'wing)" opacity="0.92"/><path d="M98 ' + wingY + ' C138 22 150 76 106 92 Z" fill="url(#' + id + 'wing)" opacity="0.92"/>';
        out += '<path d="M62 ' + (wingY + 8) + ' C30 92 28 116 58 108 Z" fill="' + accent + '" opacity="0.75"/><path d="M98 ' + (wingY + 8) + ' C130 92 132 116 102 108 Z" fill="' + accent + '" opacity="0.75"/>';
        if (shape === 'moth') out += '<path d="M52 58 C44 42 38 40 34 44 M108 58 C116 42 122 40 126 44" stroke="' + dark + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
      } else if (shape === 'dragon') {
        out += '<path d="M44 54 L28 28 L58 42 Z" fill="' + accent + '"/><path d="M116 54 L132 28 L102 42 Z" fill="' + accent + '"/>';
        out += '<path d="M128 112 C150 104 154 124 136 132" stroke="' + dark + '" stroke-width="9" fill="none" stroke-linecap="round"/>';
      } else if (shape === 'fish') {
        out += '<path d="M118 86 C140 68 152 74 144 92 C154 108 140 114 118 100 Z" fill="' + accent + '"/><path d="M72 56 C78 36 92 34 96 58 Z" fill="' + accent + '"/>';
      } else if (shape === 'bird') {
        out += '<path d="M42 92 C18 86 18 112 44 112 Z" fill="' + accent + '"/><path d="M118 92 C142 86 142 112 116 112 Z" fill="' + accent + '"/>';
      } else if (shape === 'bug') {
        out += '<path d="M48 58 L36 36 L60 48 Z" fill="' + accent + '"/><path d="M112 58 L124 36 L100 48 Z" fill="' + accent + '"/>';
        if (has('venipede','ledyba')) out += '<path d="M52 42 C46 28 50 24 54 30 M108 42 C114 28 110 24 106 30" stroke="' + dark + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
      } else if (shape === 'eel') {
        out += '<path d="M124 112 C148 120 146 134 126 136" stroke="' + accent + '" stroke-width="10" fill="none" stroke-linecap="round"/>';
      } else {
        // Ears, horns, or a fluffy tail for original critters.
        var ear = (h >>> 4) % 3;
        if (ear === 0) out += '<path d="M48 58 L42 26 L70 46 Z" fill="' + base + '"/><path d="M112 58 L118 26 L90 46 Z" fill="' + base + '"/>';
        else if (ear === 1) out += '<ellipse cx="46" cy="48" rx="13" ry="22" fill="' + base + '" transform="rotate(-24 46 48)"/><ellipse cx="114" cy="48" rx="13" ry="22" fill="' + base + '" transform="rotate(24 114 48)"/>';
        else out += '<path d="M50 62 C40 30 68 34 66 54 M110 62 C120 30 92 34 94 54" fill="none" stroke="' + dark + '" stroke-width="8" stroke-linecap="round"/>';
        out += '<path d="M128 118 C148 112 152 132 134 136" stroke="' + accent + '" stroke-width="9" fill="none" stroke-linecap="round"/>';
      }
      // Body.
      if (shape === 'dragon' || shape === 'eel' || shape === 'fish') {
        out += '<path d="M38 104 C38 66 66 50 84 54 C110 58 126 76 124 104 C122 128 98 136 78 136 C56 136 38 126 38 104 Z" fill="url(#' + id + 'body)"/>';
        out += '<path d="M52 104 C58 86 78 78 94 84" stroke="' + light + '" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.55"/>';
      } else {
        out += '<ellipse cx="80" cy="98" rx="42" ry="40" fill="url(#' + id + 'body)"/>';
        out += '<ellipse cx="80" cy="112" rx="24" ry="22" fill="' + light + '" opacity="0.62"/>';
      }
      // Belly / species pattern.
      if (shape === 'bee') out += '<path d="M56 72 Q80 84 104 72 M54 92 Q80 104 106 92 M58 112 Q80 122 102 112" stroke="' + ink + '" stroke-width="7" fill="none" opacity="0.72"/>';
      else if (shape === 'bug' && has('ledyba')) out += '<circle cx="62" cy="84" r="6" fill="' + ink + '" opacity="0.7"/><circle cx="98" cy="84" r="6" fill="' + ink + '" opacity="0.7"/><circle cx="80" cy="70" r="5" fill="' + ink + '" opacity="0.65"/>';
      else if ((h >>> 9) % 2 === 0) out += '<circle cx="62" cy="116" r="5" fill="' + white + '" opacity="0.38"/><circle cx="96" cy="124" r="4" fill="' + white + '" opacity="0.32"/>';
      else out += '<path d="M56 122 Q80 132 104 122" stroke="' + white + '" stroke-width="5" fill="none" opacity="0.35" stroke-linecap="round"/>';
      // Face.
      var eyeY = 88 + ((h >>> 13) % 5);
      out += '<ellipse cx="64" cy="' + eyeY + '" rx="11" ry="13" fill="' + white + '"/><ellipse cx="96" cy="' + eyeY + '" rx="11" ry="13" fill="' + white + '"/>';
      out += '<circle cx="' + (65 + ((h >>> 2) % 3)) + '" cy="' + (eyeY + 2) + '" r="6" fill="' + ink + '"/><circle cx="' + (97 + ((h >>> 5) % 3)) + '" cy="' + (eyeY + 2) + '" r="6" fill="' + ink + '"/>';
      out += '<circle cx="63" cy="' + (eyeY - 2) + '" r="2" fill="' + white + '"/><circle cx="95" cy="' + (eyeY - 2) + '" r="2" fill="' + white + '"/>';
      out += '<ellipse cx="48" cy="' + (eyeY + 17) + '" rx="8" ry="4" fill="' + accent + '" opacity="0.45"/><ellipse cx="112" cy="' + (eyeY + 17) + '" rx="8" ry="4" fill="' + accent + '" opacity="0.45"/>';
      out += '<path d="M73 ' + (eyeY + 15) + ' Q80 ' + (eyeY + 22) + ' 87 ' + (eyeY + 15) + '" stroke="' + ink + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
      if (shape === 'fish' || shape === 'dragon' || shape === 'eel') out += '<path d="M50 104 Q58 112 66 104 M114 104 Q106 112 98 104" stroke="' + accent + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
      // Signature accessory (crown, gem, leaf, star, or flower).
      var acc = (h >>> 17) % 5;
      if (acc === 0) out += '<path d="M62 40 L68 26 L80 36 L92 26 L98 40 Z" fill="' + accent + '" stroke="' + dark + '" stroke-width="2" stroke-linejoin="round"/>';
      else if (acc === 1) out += '<path d="M80 26 L86 40 L80 54 L74 40 Z" fill="' + glow + '" stroke="' + dark + '" stroke-width="2"/>';
      else if (acc === 2) out += '<path d="M80 24 C94 24 102 34 100 48 C88 48 80 38 80 24 Z" fill="' + accent + '"/><path d="M80 24 L82 44" stroke="' + dark + '" stroke-width="2"/>';
      else if (acc === 3) out += '<path d="M80 22 l4 11 11 4 -11 4 -4 11 -4-11 -11-4 11-4z" fill="' + glow + '" stroke="' + dark + '" stroke-width="1.5"/>';
      else out += '<circle cx="80" cy="34" r="6" fill="' + accent + '"/><circle cx="66" cy="38" r="5" fill="' + glow + '"/><circle cx="94" cy="38" r="5" fill="' + glow + '"/>';
      out += '</svg>';
      return out;
    }
    return Object.freeze({
      CATALOGUE: CATALOGUE, RATE_HUNDREDTHS_PER_MS: RENTAL_RATE_HUNDREDTHS_PER_MS, DAILY_LIMIT_MS: DAILY_LIMIT_MS,
      RENTAL_VERSION: RENTAL_VERSION, BUILD_VERSION: BUILD_VERSION, CONDUCT_VERSION: CONDUCT_VERSION,
      BUILD_TYPES: BUILD_TYPES, TONE_KEYS: TONE_KEYS,
      petByName: petByName, toneFor: petTone, artFor: artFor, hash: hashStr,
      normalizeRental: normalizeRental, validateRental: validateRental, startRental: startRental, tickRental: tickRental,
      stopRental: stopRental, costHundredths: costHundredths, formatCost: formatCost, dailyInfo: dailyInfo,
      chargeRental: chargeRental, formatBalance: formatBalance,
      classifyBuild: classifyBuild, pathFor: pathFor, stepAt: stepAt, validateBuild: validateBuild,
      checkProfanity: checkProfanity, normalizeConduct: normalizeConduct, validateConduct: validateConduct,
      recordOffense: recordOffense, banActive: banActive, banRemaining: banRemaining,
      dayKey: dayKey, nextMidnight: nextMidnight
    });
  })();

  return {validateFaucetSkill:validateFaucetSkill,faucetSkillInfo:faucetSkillInfo,grantFaucetSkill:grantFaucetSkill,MAX_PLAYER_LEVEL: MAX_PLAYER_LEVEL, MAX_FAUCET_LEVEL: MAX_FAUCET_LEVEL, CAP_THRESHOLDS: CAP_THRESHOLDS,
    create: create, normalize: normalize, captureCostContext:captureCostContext, discountSavings:XP.savings, costPolicy:XP.read, validateCostMirror:XP.validateMirror, buffs: buffs, extraRewardMultiplier:extraRewardMultiplier, coinSourceMultiplier:coinSourceMultiplier, jokerXpMultiplier:jokerXpMultiplier, deckXpMultiplier:deckXpMultiplier, modeXpMultiplier:modeXpMultiplier, interestCostMultiplier: interestCostMultiplier, cost: cost, costForProfile:costForProfile, addXp: addXp, addAwardedXp: addAwardedXp, addEarnedXp: addEarnedXp, earnedXpMultiplier: earnedXpMultiplier,
    applyEvents: applyEvents, setGateMode: setGateMode, progress: progress, format: format, applyCooldownPotion: applyCooldownPotion,
    readLevelInterest: readLevelInterest, selectLevelInterest: selectLevelInterest, isInterestChoiceLevel: isInterestChoiceLevel, reverseShaveUnits: reverseShaveUnits, reverseRateUnits: reverseRateUnits,
     faucetCosts: faucetCosts, faucetDay: faucetDay, faucetFromRunEvents:faucetFromRunEvents, faucetInfo: faucetInfo, claimFaucet: claimFaucet, creditPokerClaims:creditPokerClaims, pokerEffects:pokerEffects, pokerCooldownDuration:pokerCooldownDuration, pokerXpMultiplier:pokerXpMultiplier, spendCoinsHalf:spendCoinsHalf,unlockJoker: unlockJoker,coinBalance:coinBalance,Pets:PETS};
}));
